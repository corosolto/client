#!/usr/bin/env bash
set -uo pipefail

lock=$1
timeout=$2
shift 2
exec {browser_fd}>>"$lock" || exit 1
flock -E 75 -w "$timeout" "$browser_fd"
status=$?
case "$status" in
  0) exec "$@" ;;
  75) printf 'pre-push: tempo de espera da trava do navegador esgotado (%s s)\n' "$timeout" >&2 ;;
  *) printf 'pre-push: não foi possível adquirir a trava do navegador (flock %s)\n' "$status" >&2 ;;
esac
exit 1
