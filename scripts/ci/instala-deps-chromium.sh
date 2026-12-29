#!/usr/bin/env bash
# Bibliotecas e fontes que o Playwright pede para o Chromium, da pasta guardada em cache; o espelho do apt só entra quando
# falta alguma. Na região westcentralus ele entrega 50 kB/s e o passo ia de 21 s a 524 s (28/12/2026).
set -uo pipefail
guarda="${1:?uso: instala-deps-chromium.sh <pasta dos pacotes>}"
mkdir -p "$guarda"

# O próprio Playwright confere, sem rede: sai 0 só quando não falta nada da lista dele.
confere() { npx --no-install playwright install-deps --dry-run chromium; }

if confere; then exit 0; fi
if compgen -G "$guarda/*.deb" > /dev/null; then
  sudo dpkg -i --refuse-downgrade "$guarda"/*.deb
  if confere; then echo "pacotes do cache, sem espelho"; exit 0; fi
  echo "::notice::o cache não cobre a lista do Playwright; vai ao espelho"
  rm -f "$guarda"/*.deb
fi

# O prazo, em segundos, é das duas metades juntas.
baixa() {
  local fim=$((SECONDS + $1))
  sudo timeout "$1" apt-get update -qq || return 1
  faltam="$(confere | sed -n 's/^  //p')"
  sudo timeout $((fim > SECONDS ? fim - SECONDS : 1)) apt-get install -y -qq --download-only --no-install-recommends -o Dir::Cache::archives="$guarda" $faltam
}
# Fora da região lenta cada metade leva 1 s. A última tentativa tem 10 min: o pior caso visto precisou de 584 s (29/12/2026),
# e lenta é melhor que vermelha.
if ! baixa 20; then
  echo "::warning::espelho lento; tenta o seguinte da lista"
  if [ -f "${ESPELHOS:=/etc/apt/apt-mirrors.txt}" ]; then sudo sed -i.antes '/azure\.archive/d' "$ESPELHOS"; fi
  baixa 20 || baixa 600 || { echo "::error::nenhum espelho entregou os pacotes do Chromium em 10 min"; exit 1; }
fi
sudo apt-get install -y -qq --no-download --no-install-recommends -o Dir::Cache::archives="$guarda" $faltam
sudo rm -rf "$guarda/partial" "$guarda/lock"
sudo chown -R "$(id -u):$(id -g)" "$guarda"
confere || { echo "::error::o apt não instalou tudo o que o Chromium pede"; exit 1; }
