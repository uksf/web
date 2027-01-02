#!/usr/bin/env bash

API_HEAP_LIMIT=0x30000000
WEB_HEAP_MB=1024
STACK_MIN_MB=3072

heap_node_options() {
  printf '%s\n' "--max-old-space-size=$WEB_HEAP_MB${NODE_OPTIONS:+ $NODE_OPTIONS}"
}

memory_high_files() {
  local root="$1" membership="$2" group
  group="$(sed -n 's/^0:://p' "$membership" 2>/dev/null || true)"
  group="${group%/}"
  while [[ -n "$group" ]]; do
    echo "$root$group/memory.high"
    group="${group%/*}"
  done
  echo "$root/memory.high"
}

memory_preflight() {
  local root="${1:-${UKSF_VERIFY_CGROUP_ROOT:-/sys/fs/cgroup}}" membership="${2:-/proc/self/cgroup}"
  local minimum=$((STACK_MIN_MB * 1024 * 1024)) tightest="" source="" file limit
  while read -r file; do
    [[ -e "$file" ]] || continue
    limit="$(cat "$file")" || { echo "refusing: cannot read the memory limit in $file" >&2; return 1; }
    [[ "$limit" != max ]] || continue
    [[ "$limit" =~ ^[0-9]+$ ]] || { echo "refusing: $file holds '$limit', which is not a memory limit" >&2; return 1; }
    if [[ -z "$tightest" ]] || ((limit < tightest)); then
      tightest="$limit"
      source="$file"
    fi
  done < <(memory_high_files "$root" "$membership")
  if [[ -z "$tightest" ]]; then
    echo "memory preflight: no memory.high limit applies"
  elif ((tightest < minimum)); then
    echo "refusing: memory.high is $tightest bytes ($((tightest / 1024 / 1024)) MiB) in $source, and the API, the web server and Chrome need at least $STACK_MIN_MB MiB. Below that the kernel slows them down until page loads time out. Raise memory.high for this session to $STACK_MIN_MB MiB or more, or run on a host without the limit" >&2
    return 1
  else
    echo "memory preflight: memory.high is $((tightest / 1024 / 1024)) MiB in $source, at or above the $STACK_MIN_MB MiB the stack needs"
  fi
}
