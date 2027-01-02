#!/usr/bin/env bash
set -Eeuo pipefail
INJECTED_MONGO="${UKSF_VERIFY_MONGO:-}" INJECTED_TOKEN_KEY="${UKSF_VERIFY_TOKEN_KEY:-}"
unset UKSF_VERIFY_MONGO UKSF_VERIFY_TOKEN_KEY

SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WEB_DIR="$(cd "${UKSF_WEB_DIR:-$(git -C "$SCRIPTS" rev-parse --show-toplevel)}" && pwd -P)"
VERIFY_HOME="${UKSF_VERIFY_HOME:-$HOME/.uksf-verify}"
mkdir -p "$VERIFY_HOME"
VERIFY_HOME="$(cd "$VERIFY_HOME" && pwd -P)"
if [[ "$(uname -s)" == Linux && -z "${XDG_RUNTIME_DIR:-}" ]]; then
  export XDG_RUNTIME_DIR="$VERIFY_HOME/xdg-runtime"
  mkdir -p -m 700 "$XDG_RUNTIME_DIR"
  [[ -d "$XDG_RUNTIME_DIR" && ! -L "$XDG_RUNTIME_DIR" && -O "$XDG_RUNTIME_DIR" ]] || { echo "refusing: $XDG_RUNTIME_DIR is not a directory this user owns" >&2; exit 1; }
  chmod 700 "$XDG_RUNTIME_DIR"
fi
LOCK="${TMPDIR:-/tmp}/uksf-verify.lock"
API_PORT=5500
WEB_PORT=4200

source "$SCRIPTS/uksf-verify-lib.sh"
source "$SCRIPTS/uksf-verify-dotnet.sh"
source "$SCRIPTS/uksf-verify-memory.sh"
prepend_path "$HOME/.bun/bin"
dotnet_env "${1:-}"

up() {
  local api_dir run dir sdk_major
  api_dir="$(cd "${UKSF_API_DIR:-$HOME/Workspace/uksf/api}" && pwd -P)"
  run="v$(date -u +%Y%m%d%H%M%S)-$(openssl rand -hex 8)"
  dir="$(run_dir "$run")"
  mkdir "$LOCK" 2>/dev/null || { echo "refusing: another verify run holds $LOCK ($(cat "$LOCK/run" 2>/dev/null)); run '$0 down' with its UKSF_VERIFY_HOME ($(cat "$LOCK/home" 2>/dev/null))" >&2; exit 1; }
  trap "abandon_up $(printf %q "$run") $(printf %q "$dir")" ERR
  echo "$run" > "$LOCK/run"
  echo "$VERIFY_HOME" > "$LOCK/home"
  memory_preflight
  for port in $API_PORT $WEB_PORT; do
    [[ -z "$(listener "$port")" ]] || { echo "refusing: port $port is in use by pid $(listener "$port"); this skill drives only instances it starts" >&2; false; }
  done
  if env | grep -qiE '^(appSettings|connectionStrings|Kestrel|ASPNETCORE_URLS)'; then
    echo "refusing: an environment variable overrides API configuration; unset it" >&2
    false
  fi
  if tr -d '[:space:]' <<<"${UKSF_FEATURE_OFF:-}" | tr '[:lower:]' '[:upper:]' | grep -qE '(^|,)NOTIFICATIONS(,|$)'; then
    echo "refusing: UKSF_FEATURE_OFF contains NOTIFICATIONS, which overrides UKSF_FEATURE_ON; unset it" >&2
    false
  fi
  node "$SCRIPTS/check-web-deps.mjs" "$WEB_DIR"
  mkdir -p "$dir/email" "$dir/evidence" "$dir/drivers"
  started_at "$$" > "$dir/drivers/$$"
  [[ -s "$dir/drivers/$$" ]] || { echo "refusing: could not read this process's start time for its startup lease" >&2; false; }
  touch "$dir/owned"
  echo "$api_dir" > "$dir/api-dir"
  echo "$run" > "$VERIFY_HOME/current"
  trap "fail_up $(printf %q "$run")" ERR
  (umask 077; INJECTED_MONGO="$INJECTED_MONGO" INJECTED_TOKEN_KEY="$INJECTED_TOKEN_KEY" jq \
    '($ENV.INJECTED_MONGO) as $db | ($ENV.INJECTED_TOKEN_KEY) as $key | (if $db == "" then . else .appSettings.connectionStrings.database = $db end) | (if $key == "" then . else .appSettings.secrets.tokenKey = $key end)' \
    "$api_dir/UKSF.Api/appsettings.Development.json" > "$dir/settings.json")
  settings_hash "$api_dir" > "$dir/api-settings"
  source_id "$api_dir" > "$dir/api-source"
  source_id "$WEB_DIR" > "$dir/web-source"

  echo "building the API at $(git -C "$api_dir" rev-parse --short HEAD) (source tree $(cut -c1-12 "$dir/api-source"))"
  sdk_major="$(pin_api_sdk "$api_dir/UKSF.Api/UKSF.Api.csproj" "$dir")"
  select_dotnet "$sdk_major" "$dir"
  (cd "$dir" && dotnet build "$api_dir/UKSF.Api/UKSF.Api.csproj" -c Debug -o "$dir/api-bin" --disable-build-servers -v quiet -nologo > "$dir/api-build.log" 2>&1)

  (
    [[ -z $INJECTED_MONGO ]] || export appSettings__connectionStrings__database="$INJECTED_MONGO"
    [[ -z $INJECTED_TOKEN_KEY ]] || export appSettings__secrets__tokenKey="$INJECTED_TOKEN_KEY"
    ASPNETCORE_ENVIRONMENT=Development UKSF_VERIFY_MODE=1 UKSF_FEATURE_ON=NOTIFICATIONS UKSF_VERIFY_EMAIL_DIR="$dir/email" \
      DOTNET_gcServer="${DOTNET_gcServer:-0}" DOTNET_GCHeapHardLimit="${DOTNET_GCHeapHardLimit:-$API_HEAP_LIMIT}" \
      exec nohup "$dir/api-bin/UKSF.Api" --contentRoot "$api_dir/UKSF.Api" > "$dir/api.log" 2>&1
  ) &
  echo $! > "$dir/api.pid"
  started_at "$(cat "$dir/api.pid")" > "$dir/api.started"

  cd "$WEB_DIR"
  NODE_OPTIONS="$(heap_node_options)" nohup python3 -c 'import os, sys; os.setsid(); os.execvp(sys.argv[1], sys.argv[1:])' \
    node node_modules/@angular/cli/bin/ng.js serve --port "$WEB_PORT" --watch=false > "$dir/web.log" 2>&1 &
  echo $! > "$dir/web.pgid"
  started_at "$(cat "$dir/web.pgid")" > "$dir/web.started"
  cd - >/dev/null

  wait_for 120 "the API to start" api_started "$dir"
  wait_for 240 "the web dev server" web_ready
  trap - ERR
  rm -f "$dir/drivers/$$"
  echo "run $run is up: api pid $(cat "$dir/api.pid"), web process group $(cat "$dir/web.pgid"), evidence in $dir/evidence"
}

check() {
  local label="$1"
  shift
  if "$@" >/dev/null 2>&1; then echo "PASS $label"; else echo "FAIL $label"; failures=$((failures + 1)); fi
}

no_discord() {
  ! grep -qiE 'Discord connecting|Discord logged in' "$1/api.log"
}

connections_ok() {
  local remotes="$1" mongo_ips="$2" mongo_port="$3" remote host port
  while read -r remote; do
    [[ -z "$remote" ]] && continue
    host="${remote%:*}"
    port="${remote##*:}"
    host="${host#[}"
    host="${host%]}"
    if [[ "$host" == "127.0.0.1" || "$host" == "::1" ]]; then
      [[ "$port" == "$API_PORT" || "$port" == "$WEB_PORT" ]] || return 1
    else
      grep -qx "$host" <<< "$mongo_ips" && [[ "$port" == "$mongo_port" ]] || return 1
    fi
  done <<< "$remotes"
}

owned() {
  local run dir
  run="$(current_run)"
  dir="$(run_dir "$run")"
  [[ -z "${1:-}" || "$1" == "$run" ]] || { echo "run $1 is not the active run $run" >&2; return 1; }
  [[ "$(cat "$LOCK/run" 2>/dev/null)" == "$run" && "$(cat "$LOCK/home" 2>/dev/null)" == "$VERIFY_HOME" ]] || { echo "the lock does not belong to run $run in $VERIFY_HOME" >&2; return 1; }
  [[ ! -e "$dir/teardown" ]] || { echo "run $run is being torn down" >&2; return 1; }
  [[ "$(settings_hash "$(cat "$dir/api-dir")")" == "$(cat "$dir/api-settings")" ]] || { echo "the API settings file changed since up" >&2; return 1; }
  [[ "$(listener $API_PORT)" == "$(cat "$dir/api.pid")" ]] && running "$(cat "$dir/api.pid")" "$(cat "$dir/api.started")" || { echo "port $API_PORT is not held by run $run's API" >&2; return 1; }
  running "$(cat "$dir/web.pgid")" "$(cat "$dir/web.started")" || { echo "run $run's web server is gone" >&2; return 1; }
  [[ "$(ps -o pgid= -p "$(listener $WEB_PORT)" 2>/dev/null | tr -d ' ')" == "$(cat "$dir/web.pgid")" ]] || { echo "port $WEB_PORT is not held by run $run's web server" >&2; return 1; }
}

doctor() {
  local run dir api_pid
  run="$(current_run)"
  dir="$(run_dir "$run")"
  api_pid="$(cat "$dir/api.pid")"
  failures=0
  echo "run $run"
  check "this run owns the lock, both ports, its recorded processes, and unchanged API settings" owned "$run"
  check "the web process group serves $WEB_DIR" test "$(cwd_of "$(listener $WEB_PORT)")" = "$WEB_DIR"
  local api_now web_now
  api_now="$(source_id "$(cat "$dir/api-dir")")" || api_now="hashing failed"
  web_now="$(source_id "$WEB_DIR")" || web_now="hashing failed"
  check "API source is unchanged since up" test "$api_now" = "$(cat "$dir/api-source")"
  check "web source is unchanged since up" test "$web_now" = "$(cat "$dir/web-source")"
  check "verify mode skipped migrations" grep -q "verify mode: database migrations are not run" "$dir/api.log"
  check "verify mode skipped integrations" grep -q "verify mode: Teamspeak, Discord, the scheduler and queued builds are not started" "$dir/api.log"
  check "discord never connected" no_discord "$dir"
  local unauthenticated
  unauthenticated="$(http_status "http://localhost:$API_PORT/accounts")"
  echo "API answered unauthenticated GET /accounts with: ${unauthenticated:-nothing}"
  check "unauthenticated GET /accounts is rejected with 401" test "$unauthenticated" = "401"
  local described reported expected mongo_ips mongo_port remotes
  described="$(data "$dir" doctor || true)"
  reported="$(sed -n 's/^verify mode: database \(.*\)$/\1/p' "$dir/api.log" | head -1)"
  expected="$(sed -n 's/^database=\([^ ]*\) server=\([^ ]*\) .*/\1 at \2/p' <<< "$described")"
  echo "API reports database: ${reported:-nothing}; expected: ${expected:-unknown}"
  check "the API's own database is devLocal on the expected server" test -n "$reported" -a "$reported" = "$expected"
  check "web dev server answers 200" web_ready
  mongo_ips="$(sed -n 's/.* ips=\([^ ]*\).*/\1/p' <<< "$described" | tr ',' '\n')"
  mongo_port="${expected##*:}"
  remotes="$(lsof -nP -a -p "$api_pid" -iTCP -sTCP:ESTABLISHED 2>/dev/null | awk 'NR > 1 {split($9, ends, "->"); print ends[2]}' | sort -u || true)"
  echo "API connections now: ${remotes:-none}"
  check "every API connection in this snapshot is the Mongo server and port, or this run's ports" connections_ok "$remotes" "$mongo_ips" "$mongo_port"
  [[ $failures -eq 0 ]] && echo "doctor: healthy" || { echo "doctor: $failures check(s) failed"; return 1; }
}

live_drivers() {
  local lease
  for lease in "$1"/drivers/*; do
    [[ -f "$lease" ]] || continue
    running "$(basename "$lease")" "$(cat "$lease")" && echo "$(basename "$lease")"
  done
}

no_live_drivers() {
  [[ -z "$(live_drivers "$1")" ]]
}

api_stopped() {
  ! running "$1" "$2"
}

stop_api() {
  local dir="$1" pid started
  [[ -f "$dir/api.pid" ]] || return 0
  pid="$(cat "$dir/api.pid")"
  started="$(cat "$dir/api.started")"
  same_process "$pid" "$started" || return 0
  kill -TERM "$pid"
  wait_for 30 "the API to stop" api_stopped "$pid" "$started" && return 0
  same_process "$pid" "$started" && kill -KILL "$pid"
  wait_for 10 "the API to die" api_stopped "$pid" "$started"
}

live_group_members() {
  ps -axo pid=,pgid=,stat= | awk -v g="$1" '$2 == g && $3 !~ /^Z/ {print $1}' | tr '\n' ' '
}

group_gone() {
  [[ -z "$(live_group_members "$1")" ]]
}

stop_web() {
  local dir="$1" group started
  [[ -f "$dir/web.pgid" ]] || return 0
  group="$(cat "$dir/web.pgid")"
  started="$(cat "$dir/web.started")"
  if same_process "$group" "$started"; then
    kill -TERM -- "-$group"
    wait_for 30 "the web server to stop" group_gone "$group" && return 0
    same_process "$group" "$started" && kill -KILL -- "-$group"
    wait_for 10 "the web server to die" group_gone "$group" && return 0
  fi
  group_gone "$group" && return 0
  echo "process group $group still has members ($(live_group_members "$group")) whose leader is gone, so they cannot be proven ours; stop them, then run down again" >&2
  return 1
}

down() {
  trap - ERR
  local run dir
  run="$(cat "$VERIFY_HOME/current" 2>/dev/null || true)"
  [[ -n "$run" ]] || { echo "no verify run is active in $VERIFY_HOME" >&2; return 1; }
  dir="$(run_dir "$run")"
  if [[ "$(cat "$LOCK/run" 2>/dev/null)" != "$run" || "$(cat "$LOCK/home" 2>/dev/null)" != "$VERIFY_HOME" ]]; then
    echo "refusing: the lock belongs to run $(cat "$LOCK/run" 2>/dev/null) in $(cat "$LOCK/home" 2>/dev/null), not $run in $VERIFY_HOME" >&2
    return 1
  fi
  mkdir "$dir/teardown" 2>/dev/null || { echo "refusing: another down is tearing run $run down" >&2; return 1; }
  trap "rmdir '$dir/teardown' 2>/dev/null || true" EXIT
  if ! wait_for 300 "running drivers to finish" no_live_drivers "$dir"; then
    echo "refusing: drivers $(live_drivers "$dir" | tr '\n' ' ')are still running; stop them, then run down again" >&2
    return 1
  fi
  stop_api "$dir" || return 1
  stop_web "$dir" || return 1
  local kinds status=0
  kinds="$(sort -u "$dir/owned" | tr '\n' ' ')" || { echo "the run's ownership manifest is unreadable" >&2; return 1; }
  [[ -z "$kinds" ]] || { cleanup_records "$dir" "$run" --dry-run $kinds > "$dir/evidence/cleanup-dry-run.json" && cat "$dir/evidence/cleanup-dry-run.json" && cleanup_records "$dir" "$run" $kinds > "$dir/evidence/cleanup.json"; } || status=$?
  (( status == 0 )) || { echo "processes stopped, but cleanup of $kinds failed ($(cat "$dir/evidence/cleanup.json" 2>/dev/null)); run down again to retry" >&2; return $(( status == 7 ? 7 : 1 )); }
  [[ -n "$kinds" ]] || echo '{"cleanup":"no records were created"}' > "$dir/evidence/cleanup.json"
  cat "$dir/evidence/cleanup.json"
  echo
  rm -rf "$dir/api-bin" "$dir/teardown" "$dir/settings.json"
  rm -f "$dir/api.pid" "$dir/api.started" "$dir/web.pgid" "$dir/web.started" "$VERIFY_HOME/current"
  [[ "$(cat "$LOCK/run" 2>/dev/null)" == "$run" ]] && rm -rf "$LOCK"
  echo "run $run is down; evidence kept in $dir/evidence"
}

case "${1:-}" in
  up) up ;;
  doctor) doctor ;;
  down) down ;;
  owned) owned "${2:-}" ;;
  run-id) current_run ;;
  dotnet-env) print_dotnet_env ;;
  preflight) memory_preflight ;;
  dir) run="$(current_run)" && run_dir "$run" ;;
  *) echo "usage: $0 up|doctor|down|owned [run-id]|run-id|dir|dotnet-env|preflight" >&2; exit 2 ;;
esac
