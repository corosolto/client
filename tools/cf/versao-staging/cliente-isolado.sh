#!/usr/bin/env bash
# Clientes do proxy-api.mjs (wrangler e os scripts de pacote do commit enviado) rodam como um
# usuário sem sudo, sem grupos extras e sem acesso ao proxy. Uso e garantias: README.md ao lado.
#   cria <usuário> <origem>      cria o usuário e copia a árvore (sem node_modules e .git)
#   roda <usuário> -- <comando>  filho do proxy: roda o comando como o usuário, ambiente limpo
#   le <usuário> <caminho>       lê um arquivo da casa do usuário, como ele
#   traz <usuário> <destino> <caminho>...  copia diretórios da obra dele para <destino>
#   encerra <usuário>            mata os processos dele e trava a conta
set -euo pipefail
: "${PROXY_PRIVADO:?}" "${FERRAMENTAS:?}"
falha() { echo "::error::$*" >&2; exit 1; }
[ "$#" -ge 2 ] || falha "uso: cliente-isolado.sh cria|roda|le|traz|encerra <usuário> ..."
ACAO=$1
USUARIO=$2
shift 2
[[ "$USUARIO" =~ ^[a-z][a-z0-9-]{2,30}$ ]] || falha "usuário inválido: $USUARIO"
como() { sudo -u "$USUARIO" -H -- "$@"; }
casa() { getent passwd "$USUARIO" | cut -d: -f6; }
NODE_DIR=$(dirname "$(command -v node)")

if [ ! -d "$PROXY_PRIVADO" ] || [ -L "$PROXY_PRIVADO" ]; then falha "PROXY_PRIVADO não é diretório"; fi
[ "$(stat -c '%u %a' "$PROXY_PRIVADO")" = "$(id -u) 700" ] || falha "$PROXY_PRIVADO precisa ser do runner com modo 700"
[ -z "$(find "$FERRAMENTAS" ! -type l -perm /022 -print -quit)" ] || falha "$FERRAMENTAS tem entrada gravável por grupo ou outros"

# O usuário não lê nada do proxy: nem o diretório dele, nem os arquivos, nem o ambiente dos
# processos que guardam o token (/proc/<pid>/environ).
confere_privado() {
  if como ls -A "$PROXY_PRIVADO" >/dev/null 2>&1; then falha "$USUARIO lista $PROXY_PRIVADO"; fi
  while IFS= read -r -d '' f; do
    if como head -c1 "$f" >/dev/null 2>&1; then falha "$USUARIO lê $f"; fi
  done < <(find "$PROXY_PRIVADO" -mindepth 1 -type f -print0)
  local pid
  for pid in "$@"; do
    if como head -c1 "/proc/$pid/environ" >/dev/null 2>&1; then falha "$USUARIO lê o ambiente do processo $pid"; fi
  done
}

confere_escrita() {
  local alvo w
  for alvo in "$FERRAMENTAS" "$NODE_DIR" "$@"; do
    w=$(como find "$alvo" -writable -print -quit 2>/dev/null || true)
    [ -z "$w" ] || falha "$USUARIO escreve em $w"
  done
  for alvo in "${RUNNER_TEMP:-}" "$HOME" "${GITHUB_ENV:-}" "${GITHUB_PATH:-}" "${GITHUB_OUTPUT:-}" "${GITHUB_STEP_SUMMARY:-}"; do
    if [ -n "$alvo" ] && [ -e "$alvo" ] && como test -w "$alvo"; then falha "$USUARIO escreve em $alvo"; fi
  done
}

mata_processos() {
  sudo pkill -KILL -u "$USUARIO" || true
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    pgrep -u "$USUARIO" >/dev/null || return 0
    sudo pkill -KILL -u "$USUARIO" || true
    sleep 1
  done
  falha "processos de $USUARIO sobreviveram: $(pgrep -u "$USUARIO" | tr '\n' ' ')"
}

case "$ACAO" in
  cria)
    ORIGEM=${1:?origem}
    if id "$USUARIO" >/dev/null 2>&1; then falha "usuário $USUARIO já existe"; fi
    sudo useradd --create-home --user-group --shell /usr/sbin/nologin "$USUARIO"
    CASA=$(casa)
    [ "$(id -nG "$USUARIO")" = "$USUARIO" ] || falha "$USUARIO está em outros grupos: $(id -nG "$USUARIO")"
    for f in /etc/cron.deny /etc/at.deny; do echo "$USUARIO" | sudo tee -a "$f" >/dev/null; done
    if como sudo -n true >/dev/null 2>&1; then falha "$USUARIO consegue usar sudo"; fi
    confere_escrita "$ORIGEM"
    confere_privado
    sudo install -d -o "$USUARIO" -g "$USUARIO" -m 700 "$CASA/obra" "$CASA/saida"
    tar -C "$ORIGEM" --exclude=./node_modules --exclude=./.git -cf - . | como tar -C "$CASA/obra" -xf -
    echo "$USUARIO: sem sudo, sem grupos extras, sem leitura do proxy nem escrita nas ferramentas e no runner"
    ;;
  roda)
    if [ "${1:-}" != -- ] || [ "$#" -lt 2 ]; then falha "uso: cliente-isolado.sh roda <usuário> -- <comando...>"; fi
    shift
    PROXY_PID=$PPID
    grep -qa 'proxy-api\.mjs' "/proc/$PROXY_PID/cmdline" || falha "roda só como filho do proxy-api.mjs"
    PASSO_PID=$(ps -o ppid= -p "$PROXY_PID" | tr -d ' ')
    confere_privado "$PROXY_PID" "$PASSO_PID"
    CASA=$(casa)
    if [ -z "$CASA" ] || ! como test -d "$CASA/obra"; then falha "$USUARIO sem obra; rode cria antes"; fi
    CAMINHO="$FERRAMENTAS/tools/cf/versao-staging/bin:$NODE_DIR:/usr/local/bin:/usr/bin:/bin"
    EXE=$(PATH="$CAMINHO" command -v -- "$1") || falha "comando não encontrado: $1"
    shift
    # Ambiente só desta lista, num arquivo do runner (600) que o systemd lê como root.
    umask 077
    AMBIENTE=$(mktemp "$PROXY_PRIVADO/ambiente.XXXXXX")
    trap 'rm -f -- "$AMBIENTE"' EXIT
    escreve() {
      [[ "$2" =~ ^[A-Za-z0-9._:/@=+,-]*$ ]] || falha "valor de $1 fora do formato aceito no ambiente"
      printf '%s=%s\n' "$1" "$2" >> "$AMBIENTE"
    }
    escreve HOME "$CASA"
    escreve PATH "$CAMINHO"
    escreve CI true
    escreve WRANGLER_SEND_METRICS false
    escreve WRANGLER_OUTPUT_FILE_PATH "$CASA/saida/wrangler.ndjson"
    for v in CLOUDFLARE_API_BASE_URL CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID; do escreve "$v" "${!v:?}"; done
    for v in AUDIO_PACK_URL AUDIO_PACK_SHA256 VM_R2_BUCKET VM_REQUIRED; do
      if [ -n "${!v:-}" ]; then escreve "$v" "${!v}"; fi
    done
    set +e
    sudo systemd-run --quiet --wait --pipe --collect --unit="csb-cliente-$USUARIO-$$" \
      --uid="$USUARIO" --gid="$USUARIO" --working-directory="$CASA/obra" \
      -p NoNewPrivileges=yes -p PrivateTmp=yes -p RuntimeMaxSec=1500 \
      -p ProtectSystem=strict -p ProtectHome=read-only -p ReadWritePaths="$CASA" \
      -p EnvironmentFile="$AMBIENTE" -- "$EXE" "$@" </dev/null
    RC=$?
    set -e
    sudo systemctl kill --signal=SIGKILL "csb-cliente-$USUARIO-$$" >/dev/null 2>&1 || true
    mata_processos
    exit "$RC"
    ;;
  le)
    REL=${1:?caminho}
    [[ "$REL" =~ ^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$ && ! "$REL" =~ (^|/)\.\.(/|$) ]] || falha "caminho inválido: $REL"
    como head -c 4194304 -- "$(casa)/$REL"
    ;;
  traz)
    DESTINO=${1:?destino}
    shift
    if pgrep -u "$USUARIO" >/dev/null; then falha "$USUARIO ainda tem processos"; fi
    OBRA="$(casa)/obra"
    for REL in "$@"; do
      [[ "$REL" =~ ^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$ && ! "$REL" =~ (^|/)\.\.(/|$) ]] || falha "caminho inválido: $REL"
      como test -d "$OBRA/$REL" || falha "$REL não existe na obra de $USUARIO"
      estranho=$(como find "$OBRA/$REL" \( \( ! -type f ! -type d \) -o \( -type f -links +1 \) \) -print -quit)
      [ -z "$estranho" ] || falha "$REL aceita só diretório e arquivo comum sem hard link; recusado: $estranho"
      como tar -C "$OBRA" -cf - "$REL" | tar -C "$DESTINO" --no-same-owner --no-same-permissions -xf -
      [ -z "$(find "$DESTINO/$REL" ! -type f ! -type d -print -quit)" ] || falha "cópia de $REL trouxe entrada estranha"
      echo "$REL trazido da obra de $USUARIO"
    done
    ;;
  encerra)
    mata_processos
    sudo usermod --lock --expiredate 1 --shell /usr/sbin/nologin "$USUARIO"
    sudo crontab -r -u "$USUARIO" >/dev/null 2>&1 || true
    echo "$USUARIO: nenhum processo vivo, conta travada"
    ;;
  *) falha "ação desconhecida: $ACAO" ;;
esac
