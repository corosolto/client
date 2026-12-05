#!/usr/bin/env bash
set -uo pipefail

lock_v2=${CSBRASIL_PREPUSH_V2_LOCK:-/tmp/csbrasil-prepush-v2.lock}
lock_dir=${CSBRASIL_PREPUSH_SLOT_DIR:-/tmp/csbrasil-prepush-slots-v3}
wait_seconds=${CSBRASIL_PREPUSH_WAIT_SECONDS:-2400}
[[ "$wait_seconds" =~ ^[0-9]+$ ]] && [ "$wait_seconds" -gt 0 ] && [ "$wait_seconds" -le 14400 ] || exit 2
[ "$#" -gt 0 ] || exit 2
if [ -n "${BASE:-}${PORTA:-}${EGO_TASK_SPACE:-}" ]; then
  echo 'pre-push: BASE, PORTA e EGO_TASK_SPACE não podem ser usados com slots' >&2
  exit 1
fi
mkdir -m 700 -p -- "$lock_dir" || exit 1
[ -d "$lock_dir" ] && [ ! -L "$lock_dir" ] && [ -O "$lock_dir" ] || exit 1
lock_mode=$(stat -Lc '%a' "$lock_dir") || exit 1
(( (8#$lock_mode & 022) == 0 )) || exit 1

open_lock() {
  local path=$1 fd
  if [ -L "$path" ] || { [ -e "$path" ] && [ ! -f "$path" ]; }; then
    printf 'pre-push: arquivo de trava inválido: %s\n' "$path" >&2
    return 1
  fi
  exec {fd}>>"$path" || return 1
  if [ -L "$path" ] || [ ! "/proc/$$/fd/$fd" -ef "$path" ]; then
    exec {fd}>&-
    printf 'pre-push: arquivo de trava mudou: %s\n' "$path" >&2
    return 1
  fi
  printf -v "$2" '%s' "$fd"
}
root=$(git rev-parse --show-toplevel) || exit 1
root=$(cd "$root" && pwd -P) || exit 1
for writable in node_modules dist .astro .vercel artifacts artifacts/prepush tools tools/eval tools/eval/out tools/eval/out/runner-latest.json public public/wasm public/wasm/resvg.wasm public/img public/img/social-card public/js public/js/data public/js/data/assetver.js; do
  [ ! -L "$root/$writable" ] || { echo "pre-push: diretório compartilhado por symlink: $writable" >&2; exit 1; }
done
checkout_key=$(stat -Lc '%d-%i' "$root") || exit 1
deadline=$((SECONDS + wait_seconds))
remaining() { local n=$((deadline - SECONDS)); [ "$n" -gt 0 ] || return 1; printf '%s' "$n"; }
open_lock "$lock_dir/checkout-$checkout_key.lock" checkout_fd || exit 1
flock -w "$(remaining)" "$checkout_fd" || exit 1
slot=0
while [ "$slot" -eq 0 ]; do
  for candidate in 1 2 3; do
    open_lock "$lock_dir/slot-$candidate.lock" candidate_fd || exit 1
    if flock -n "$candidate_fd"; then slot=$candidate; slot_fd=$candidate_fd; break; fi
    exec {candidate_fd}>&-
  done
  [ "$slot" -ne 0 ] && break
  remaining >/dev/null || exit 1
  sleep 0.1
done
open_lock "$lock_v2" v2_fd || exit 1
flock -s -w "$(remaining)" "$v2_fd" || exit 1
run_dir=$(mktemp -d "$lock_dir/run-$slot-XXXXXXXX") || exit 1
cleanup() { rm -rf -- "$run_dir"; }
trap cleanup EXIT
mkdir -p "$root/artifacts/prepush" || exit 1
proof_parent=$(cd "$root/artifacts/prepush" && pwd -P) || exit 1
[ "$proof_parent" = "$root/artifacts/prepush" ] || exit 1
proof_dir="$proof_parent/${run_dir##*/}"
mkdir -m 700 "$proof_dir" || exit 1
child=
child_start=
script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P) || exit 1
terminate() {
  trap '' TERM INT
  if [ -n "$child" ]; then
    [ -n "$child_start" ] || child_start=$(python3 "$script_dir/prepush-signal-owned.py" identify "$child" "$$" 2>/dev/null || true)
    [ -z "$child_start" ] || python3 "$script_dir/prepush-signal-owned.py" terminate "$child" "$$" "$child_start" 2>/dev/null || true
    wait "$child" 2>/dev/null || true
  fi
  exit 124
}
trap terminate TERM INT
export CSBRASIL_PREPUSH_RUN_ID=${run_dir##*/}
export CSBRASIL_PREPUSH_SLOT=$slot
export CSBRASIL_BROWSER_LOCK=/tmp/csbr-browser.lock
export CSBRASIL_PREPUSH_VM_PORT=$((29177 + slot))
export CSBRASIL_PREPUSH_TP_PORT=$((29326 + slot))
export CSBRASIL_PREPUSH_LOBBY_PORT=$((29428 + slot))
export TMPDIR=$run_dir
export npm_config_cache="$run_dir/npm-cache"
if [ -z "${PLAYWRIGHT_BROWSERS_PATH:-}" ]; then
  browser_cache=${XDG_CACHE_HOME:-${HOME:+$HOME/.cache}}
  [ -n "$browser_cache" ] || exit 1
  export PLAYWRIGHT_BROWSERS_PATH="$browser_cache/ms-playwright"
fi
export XDG_CACHE_HOME="$run_dir/xdg-cache"
export XDG_CONFIG_HOME="$run_dir/xdg-config"
export XDG_DATA_HOME="$run_dir/xdg-data"
export XDG_STATE_HOME="$run_dir/xdg-state"
export CSBRASIL_PREPUSH_PROOF_DIR=$proof_dir
if [ -n "${BOOT_PROOF_DIR:-}" ]; then export BOOT_PROOF_DIR="$proof_dir/boot"; fi
supervisor=$script_dir/prepush-process-supervisor.py
setsid bash -c 'ready=$1; shift; : > "$ready"; exec "$@"' prepush "$run_dir/child-ready" python3 "$supervisor" "$@" <&0 &
child=$!
child_start=$(python3 "$script_dir/prepush-signal-owned.py" identify "$child" "$$" 2>/dev/null || true)
while [ ! -e "$run_dir/child-ready" ]; do
  if ! kill -0 "$child" 2>/dev/null; then wait "$child"; exit "$?"; fi
  sleep 0.01
done
( while kill -0 -- "-$child" 2>/dev/null; do sleep 0.1; done ) &
watcher=$!
wait "$child"
status=$?
wait "$watcher"
exit "$status"
