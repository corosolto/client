#!/usr/bin/env bash
# Bibliotecas e fontes que o Playwright pede para o Chromium, da pasta guardada em cache; o espelho do apt só entra quando
# falta alguma. Na região westcentralus ele entrega 50 kB/s e o passo ia de 21 s a 524 s (28/12/2026).
set -uo pipefail
guarda="${1:?uso: instala-deps-chromium.sh <pasta dos pacotes>}"
mkdir -p "$guarda"

# O próprio Playwright confere, sem rede: sai 0 só quando não falta nada da lista dele.
confere() { npx --no-install playwright install-deps --dry-run chromium; }

# A pasta basta? Decide sem instalar: instalar pela metade deixa o apt travado, ou manda para o cache só o que faltou.
# O ensaio roda sem as listas do apt, para um pacote ausente não passar por baixável; o dpkg --no-act não acusa nada disso.
cobre() {
  local pede nome versao deb
  faltam="$(confere | sed -n 's/^  //p')"
  pede="$(apt-get -s install --no-install-recommends $faltam | sed -n 's/^Inst \([^ ]*\) [^(]*(\([^ ]*\) .*/\1 \2/p')"
  while read -r nome versao; do
    deb="$(compgen -G "$guarda/${nome}_*.deb" | head -1)"
    dpkg --compare-versions "$(dpkg-deb -f "$deb" Version)" ge "${versao:-?}" || { echo "a pasta não tem $nome $versao"; return 1; }
  done <<< "$pede"
  for deb in "$guarda"/*.deb; do dpkg-deb --fsys-tarfile "$deb" > /dev/null || return 1; done
  apt-get -s -y install --no-remove --no-install-recommends -o Dir::State::lists="$(mktemp -d)" -o Dir::Etc::sourcelist=/dev/null \
    -o Dir::Etc::sourceparts=/dev/null -o Dir::Cache::pkgcache= -o Dir::Cache::srcpkgcache= "$guarda"/*.deb > /dev/null
}

if confere; then exit 0; fi
if compgen -G "$guarda/*.deb" > /dev/null; then
  if cobre; then
    sudo dpkg -i "$guarda"/*.deb
    if confere; then echo "pacotes do cache, sem espelho"; exit 0; fi
    echo "::error::a pasta passou no ensaio e o dpkg não instalou tudo"; exit 1
  fi
  echo "::notice::o cache não cobre a lista do Playwright; vai ao espelho"
  rm -f "$guarda"/*.deb
fi

# O prazo, em segundos, é das duas metades juntas.
baixa() {
  local fim=$((SECONDS + $1))
  sudo timeout "$1" apt-get update -qq || return
  faltam="$(confere | sed -n 's/^  //p')"
  sudo timeout $((fim > SECONDS ? fim - SECONDS : 1)) apt-get install -y -qq --download-only --no-install-recommends -o Dir::Cache::archives="$guarda" $faltam
}
motivo() { if [ "$1" = 124 ]; then echo "o espelho não entregou os pacotes do Chromium em $2 s"; else echo "o apt saiu com código $1; a causa está acima"; fi; }
# Fora da região lenta cada metade leva 1 s. A última tentativa tem 10 min: o pior caso visto precisou de 584 s (29/12/2026),
# e lenta é melhor que vermelha.
baixa 20 || {
  echo "::warning::$(motivo $? 20); tenta o seguinte da lista"
  if [ -f "${ESPELHOS:=/etc/apt/apt-mirrors.txt}" ]; then sudo sed -i.antes '/azure\.archive/d' "$ESPELHOS"; fi
  baixa 20 || baixa 600 || { echo "::error::$(motivo $? 600)"; exit 1; }
}
sudo apt-get install -y -qq --no-download --no-install-recommends -o Dir::Cache::archives="$guarda" $faltam
sudo rm -rf "$guarda/partial" "$guarda/lock"
sudo chown -R "$(id -u):$(id -g)" "$guarda"
confere || { echo "::error::o apt não instalou tudo o que o Chromium pede"; exit 1; }
