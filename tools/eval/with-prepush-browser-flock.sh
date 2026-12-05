#!/usr/bin/env bash
set -uo pipefail

lock=$1
timeout=$2
shift 2
owns_parent_lock() {
  local owner=${CSBRASIL_BROWSER_LOCK_OWNER:-} fd=${CSBRASIL_BROWSER_LOCK_FD:-}
  local pid=$PPID entry state
  [[ "$owner" =~ ^[0-9]+$ && "$fd" =~ ^[0-9]+$ ]] || return 1
  while [ "$pid" -gt 1 ]; do
    if [ "$pid" = "$owner" ]; then
      [ "/proc/$pid/fd/$fd" -ef "$lock" ] &&
        awk '$1 == "lock:" && $3 == "FLOCK" && $5 == "WRITE" { held = 1 } END { exit !held }' "/proc/$pid/fdinfo/$fd" 2>/dev/null
      return $?
    fi
    IFS= read -r entry < "/proc/$pid/stat" || return 1
    read -r state pid _ <<< "${entry##*) }"
  done
  return 1
}

if owns_parent_lock; then exec "$@"; fi
exec {browser_fd}>>"$lock" || exit 1
flock -E 75 -w "$timeout" "$browser_fd"
status=$?
case "$status" in
  0)
    export CSBRASIL_BROWSER_LOCK_OWNER=$$ CSBRASIL_BROWSER_LOCK_FD=$browser_fd
    exec "$@"
    ;;
  75) printf 'tempo de espera da trava do navegador esgotado (%s s)\n' "$timeout" >&2 ;;
  *) printf 'não foi possível adquirir a trava do navegador (flock %s)\n' "$status" >&2 ;;
esac
exit 1
