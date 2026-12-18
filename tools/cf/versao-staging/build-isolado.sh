#!/usr/bin/env bash
# Build do commit enviado como usuário sem sudo, sem token e sem escrita nas ferramentas, numa
# cópia da árvore; o runner só traz dist/ de volta e confere que as ferramentas não mudaram.
set -euo pipefail
: "${FERRAMENTAS:?}" "${HASH_FERRAMENTAS:?}"
ORIGEM=${OBRA_ORIGEM:-${GITHUB_WORKSPACE:?}}
USUARIO=${USUARIO_BUILD:-construtor}
UNIDADE="csb-build-isolado-$USUARIO"
AQUI=$(cd "$(dirname "$0")" && pwd)
falha() { echo "::error::$*" >&2; exit 1; }
como() { sudo -u "$USUARIO" -H -- "$@"; }

[ -f "$ORIGEM/package-lock.json" ] || falha "$ORIGEM não é o checkout do commit enviado"
[ ! -e "$ORIGEM/dist" ] || falha "$ORIGEM/dist já existe antes do build"
if id "$USUARIO" >/dev/null 2>&1; then falha "usuário $USUARIO já existe"; fi
sudo useradd --create-home --user-group --shell /bin/bash "$USUARIO"
CASA=$(getent passwd "$USUARIO" | cut -d: -f6)
OBRA="$CASA/obra"
[ "$(id -nG "$USUARIO")" = "$USUARIO" ] || falha "$USUARIO está em outros grupos: $(id -nG "$USUARIO")"
for f in /etc/cron.deny /etc/at.deny; do echo "$USUARIO" | sudo tee -a "$f" >/dev/null; done

if como sudo -n true >/dev/null 2>&1; then falha "$USUARIO consegue usar sudo"; fi
NODE_DIR=$(dirname "$(command -v node)")
for alvo in "$FERRAMENTAS" "$ORIGEM" "$NODE_DIR"; do
  w=$(como find "$alvo" -writable -print -quit 2>/dev/null || true)
  [ -z "$w" ] || falha "$USUARIO escreve em $w"
done
for alvo in "${RUNNER_TEMP:-}" "$HOME" "${GITHUB_ENV:-}" "${GITHUB_PATH:-}" "${GITHUB_OUTPUT:-}" "${GITHUB_STEP_SUMMARY:-}"; do
  if [ -n "$alvo" ] && [ -e "$alvo" ] && como test -w "$alvo"; then falha "$USUARIO escreve em $alvo"; fi
done
echo "$USUARIO: sem sudo, sem escrita nas ferramentas, no checkout, no node nem nos arquivos do runner"

sudo install -d -o "$USUARIO" -g "$USUARIO" -m 700 "$OBRA"
tar -C "$ORIGEM" --exclude=./node_modules --exclude=./dist -cf - . | como tar -C "$OBRA" -xf -

AMBIENTE=(--setenv=HOME="$CASA" --setenv=PATH="$NODE_DIR:/usr/local/bin:/usr/bin:/bin" --setenv=CI=true)
for v in AUDIO_PACK_URL AUDIO_PACK_SHA256 CS_BUILD_SHA; do
  if [ -n "${!v:-}" ]; then AMBIENTE+=(--setenv="$v=${!v}"); fi
done
set +e
sudo systemd-run --quiet --wait --pipe --collect --unit="$UNIDADE" \
  --uid="$USUARIO" --gid="$USUARIO" --working-directory="$OBRA" \
  -p NoNewPrivileges=yes -p PrivateTmp=yes -p RuntimeMaxSec=1500 \
  "${AMBIENTE[@]}" -- /bin/bash -c 'set -euo pipefail; npm ci --no-audit --no-fund; npm run build:cf' </dev/null
RC=$?
set -e

sudo systemctl kill --signal=SIGKILL "$UNIDADE" >/dev/null 2>&1 || true
for _ in 1 2 3 4 5 6 7 8 9 10; do
  sudo pkill -KILL -u "$USUARIO" || true
  pgrep -u "$USUARIO" >/dev/null || break
  sleep 1
done
if pgrep -u "$USUARIO" >/dev/null; then falha "processos de $USUARIO sobreviveram: $(pgrep -u "$USUARIO" | tr '\n' ' ')"; fi
sudo usermod --lock --expiredate 1 --shell /usr/sbin/nologin "$USUARIO"
sudo crontab -r -u "$USUARIO" >/dev/null 2>&1 || true
echo "$USUARIO: nenhum processo vivo, conta travada"
[ "$RC" = 0 ] || falha "build saiu com $RC"

sudo test -f "$OBRA/dist/server/entry.mjs" || falha "build sem dist/server/entry.mjs"
estranho=$(sudo find "$OBRA/dist" \( \( ! -type f ! -type d \) -o \( -type f -links +1 \) \) -print -quit)
[ -z "$estranho" ] || falha "dist/ aceita só diretório e arquivo comum sem hard link; recusado: $estranho"
sudo tar -C "$OBRA" -cf - dist | tar -C "$ORIGEM" --no-same-owner --no-same-permissions -xf -
[ -z "$(find "$ORIGEM/dist" ! -type f ! -type d -print -quit)" ] || falha "cópia de dist/ trouxe entrada estranha"

atual=$(bash "$AQUI/hash-ferramentas.sh" "$FERRAMENTAS")
[ "$atual" = "$HASH_FERRAMENTAS" ] || falha "árvore de ferramentas mudou durante o build ($HASH_FERRAMENTAS -> $atual)"
echo "dist/ trazida de volta; ferramentas iguais ao hash $atual"
