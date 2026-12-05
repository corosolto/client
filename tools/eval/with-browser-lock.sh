#!/bin/sh
set -eu

lock=/tmp/csbr-browser.lock
timeout=${CSBRASIL_BROWSER_LOCK_WAIT_SECONDS:-720}
[ "$#" -gt 0 ] || { printf '%s\n' 'uso: with-browser-lock.sh <comando...>' >&2; exit 2; }
case "$timeout" in
  ''|*[!0-9]*) timeout=0 ;;
esac
if [ "${#timeout}" -gt 4 ] || [ "$timeout" -lt 1 ] || [ "$timeout" -gt 2400 ]; then
  printf '%s\n' 'with-browser-lock: CSBRASIL_BROWSER_LOCK_WAIT_SECONDS deve estar entre 1 e 2400' >&2
  exit 2
fi
if command -v flock >/dev/null 2>&1; then
  exec bash "$(dirname -- "$0")/with-prepush-browser-flock.sh" "$lock" "$timeout" "$@"
fi
if [ "$(uname -s)" = Darwin ] && command -v lockf >/dev/null 2>&1; then
  exec lockf -k -t "$timeout" "$lock" "$@"
fi
printf '%s\n' 'with-browser-lock: flock indisponível' >&2
exit 1
