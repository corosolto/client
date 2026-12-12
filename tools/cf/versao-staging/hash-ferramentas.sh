#!/usr/bin/env bash
# Impressão digital da árvore: caminho, tipo, modo, dono e alvo de link de cada entrada, mais o conteúdo.
set -euo pipefail
cd "$1"
{
  find . -printf '%y %m %u %p -> %l\n' | LC_ALL=C sort
  find . -type f -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum --
} | sha256sum | cut -d' ' -f1
