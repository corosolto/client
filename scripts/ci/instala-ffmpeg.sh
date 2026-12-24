#!/usr/bin/env bash
# ffmpeg e ffprobe pelo apt; sem apt, só o ffprobe, do npm. Em 24/12/2026 as máquinas da região westcentralus não
# alcançavam o espelho do apt: repetir não ajuda. O ffmpeg do npm é o 4.1, velho demais para o filtro do inventário de
# áudio, que já sabe rodar sem ele.
set -uo pipefail

if sudo timeout 90 apt-get update -qq && sudo timeout 90 apt-get install -y -qq --no-install-recommends ffmpeg; then exit 0; fi
echo "::warning::apt não respondeu; o ffprobe vem do npm e o ffmpeg fica de fora"

set -e
destino="${RUNNER_TEMP:?}/ffprobe-npm"
mkdir -p "$destino"
npm install --prefix "$destino" --no-save --no-audit --no-fund --ignore-scripts @ffprobe-installer/linux-x64@5.2.0
cd "$destino/node_modules/@ffprobe-installer/linux-x64"
echo '576c21674291ec1948d507ea8ab0d78eb6621a0be8c6f1a6db0f50c5fcb1e0f9  ffprobe' | sha256sum -c -
chmod +x ffprobe
echo "$PWD" >> "$GITHUB_PATH"
