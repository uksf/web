#!/usr/bin/env bash

DOTNET_SETTINGS=(DOTNET_ROOT PATH DOTNET_CLI_HOME NUGET_PACKAGES NUGET_FALLBACK_PACKAGES XDG_RUNTIME_DIR
  DOTNET_SKIP_FIRST_TIME_EXPERIENCE DOTNET_NOLOGO DOTNET_GENERATE_ASPNET_CERTIFICATE)

prepend_path() {
  local rest=":$PATH:"
  while [[ "$rest" == *":$1:"* ]]; do rest="${rest/":$1:"/:}"; done
  rest="${rest#:}"
  rest="${rest%:}"
  export PATH="$1${rest:+:$rest}"
}

use_dotnet() {
  export DOTNET_ROOT="$1"
  prepend_path "$1"
}

active_run_dotnet_root() {
  local run
  run="$(cat "$VERIFY_HOME/current" 2>/dev/null)" && [[ -n "$run" ]] || return 0
  [[ "$(cat "$LOCK/run" 2>/dev/null)" == "$run" && "$(cat "$LOCK/home" 2>/dev/null)" == "$VERIFY_HOME" ]] || return 0
  cat "$(run_dir "$run")/dotnet-root" 2>/dev/null || true
}

dotnet_env() {
  local shared_packages="${NUGET_PACKAGES:-$HOME/.nuget/packages}" selected=""
  export DOTNET_CLI_HOME="$VERIFY_HOME/dotnet-home" NUGET_PACKAGES="$VERIFY_HOME/nuget-packages"
  export DOTNET_SKIP_FIRST_TIME_EXPERIENCE=1 DOTNET_NOLOGO=1 DOTNET_GENERATE_ASPNET_CERTIFICATE=false
  mkdir -p "$DOTNET_CLI_HOME" "$NUGET_PACKAGES"
  if [[ -d "$shared_packages" && "$shared_packages" != "$NUGET_PACKAGES" ]]; then
    export NUGET_FALLBACK_PACKAGES="${NUGET_FALLBACK_PACKAGES:+$NUGET_FALLBACK_PACKAGES;}$shared_packages"
  fi
  EXPLICIT_DOTNET_ROOT="${DOTNET_ROOT:-}"
  if [[ -d "$EXPLICIT_DOTNET_ROOT" ]]; then EXPLICIT_DOTNET_ROOT="$(cd "$EXPLICIT_DOTNET_ROOT" && pwd -P)"; fi
  [[ "$1" == up ]] || selected="$(active_run_dotnet_root)"
  [[ -n "$selected" && -x "$selected/dotnet" ]] || selected="$HOME/.dotnet"
  use_dotnet "${EXPLICIT_DOTNET_ROOT:-$selected}"
}

print_dotnet_env() {
  local name
  for name in "${DOTNET_SETTINGS[@]}"; do
    [[ -z "${!name:-}" ]] || printf 'export %s=%q\n' "$name" "${!name}"
  done
}

pin_api_sdk() {
  local major mentions
  mentions="$({ grep -oE 'TargetFramework|<!--|Condition' "$1" 2>/dev/null || true; } | wc -l | tr -d ' ')"
  major="$(sed -n 's|^[[:space:]]*<TargetFramework>net\([0-9][0-9]*\)\.[0-9]*</TargetFramework>[[:space:]]*$|\1|p' "$1" 2>/dev/null || true)"
  [[ $mentions == 2 && $major =~ ^[0-9]+$ ]] || { echo "refusing: $1 must exist and name TargetFramework once, as one plain <TargetFramework>netN.M</TargetFramework> line, with no comment, no Condition anywhere in the file, and no TargetFrameworks list" >&2; return 1; }
  printf '{"sdk":{"version":"%s.0.100","rollForward":"latestFeature"}}\n' "$major" > "$2/global.json" || { echo "refusing: could not write the .NET $major SDK pin to $2/global.json" >&2; return 1; }
  echo "$major"
}

meets_pin() {
  [[ -x "$1/dotnet" ]] && (cd "$2" && "$1/dotnet" --version) </dev/null >/dev/null 2>&1
}

installed_dotnet_roots() {
  local executable
  echo "$HOME/.dotnet"
  while read -r executable; do
    dirname "$(readlink -f "$executable")"
  done < <(type -ap dotnet || true)
  echo "$VERIFY_HOME/dotnet"
  echo "$VERIFY_HOME/dotnet/net$1"
}

provision_sdk() {
  local major="$1" dir="$2" target="$VERIFY_HOME/dotnet/net$1" partial="$2/dotnet-partial" log="$2/dotnet-install.log"
  [[ ! -e "$target" && ! -L "$target" ]] || { echo "refusing: $target exists but has no working .NET $major SDK; move it away to let up install one" >&2; return 1; }
  echo "installing the .NET $major SDK into $target"
  mkdir "$partial" || return 1
  curl -fsSL -m 60 -o "$dir/dotnet-install.sh" https://dot.net/v1/dotnet-install.sh 2> "$log" &&
    bash "$dir/dotnet-install.sh" --channel "$major.0" --install-dir "$partial" --no-path >> "$log" 2>&1 &&
    meets_pin "$partial" "$dir" &&
    mkdir -p "$VERIFY_HOME/dotnet" &&
    mv "$partial" "$target" && return 0
  echo "refusing: no installed .NET $major SDK, and installing one into $target failed: $(tail -n 3 "$log" 2>/dev/null) (full log: $log)" >&2
  rm -rf "$partial"
  return 1
}

select_dotnet() {
  local major="$1" dir="$2" candidate root=""
  if [[ -n "$EXPLICIT_DOTNET_ROOT" ]]; then
    meets_pin "$EXPLICIT_DOTNET_ROOT" "$dir" || { echo "refusing: no .NET $major SDK under DOTNET_ROOT=$EXPLICIT_DOTNET_ROOT, which the API's net$major.x target needs; unset DOTNET_ROOT to let up find or install one" >&2; return 1; }
    root="$EXPLICIT_DOTNET_ROOT"
  else
    while read -r candidate; do
      if meets_pin "$candidate" "$dir"; then root="$candidate"; break; fi
    done < <(installed_dotnet_roots "$major")
  fi
  if [[ -z "$root" ]]; then
    provision_sdk "$major" "$dir" || return 1
    root="$VERIFY_HOME/dotnet/net$major"
  fi
  use_dotnet "$root"
  echo "$root" > "$dir/dotnet-root"
}
