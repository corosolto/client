# Corisco/M4 — prova visual da coronha e da mão de apoio

`mounttest.html` (corpo 3P real, `weapon: true`), mesmo servidor, só o `glbchars.js` muda pela rota do
Playwright. Dois conjuntos, porque o corpo tem duas posturas: no jogo normal os clipes do porte
(`porte.glb`) carregam e o Porte3P re-avalia braço, tronco e arma; quando o pacote falha ou ainda não
chegou, fica a postura de reserva — a única que o Node media até 02/01. `captura.json` traz o SHA-256 do
`glbchars.js` servido em cada célula (controle = `staging` sem a guarda; depois = o `public/js/glbchars.js`
deste commit), do corpo Studio `f68261d1…`, da M4 `e0904b47…` e do `porte.glb`, além das contagens em
página (a mesma amostragem da régua: vértices de pele de braços e tronco dentro da M4 por paridade de raios;
palma de apoio → triângulos do guarda-mão).

## Caminho do jogo (`jogo-idle.jpg`, `jogo-walk.jpg`, `jogo-aim.jpg`, `jogo-jump.jpg` — controle | depois, à distância de jogo e em close da coronha/ombro/mandíbula)

Contado **em página no Chrome com `porte.glb` carregado**, 72–80 quadros por estado, passo fixo de 1/60 s
(sem semente: o controlador é determinístico), salto pelo caminho do jogador (`setAr(true)` → `setAr(false)`
no quadro 40, como `corpo-3p.js`). A régua em Node, com o porte servido do disco, dá os mesmos números.

| estado | M4 em braço/tronco, controle → depois | palma de apoio p95/máx (mm), controle → depois | ponta da coronha (mediana) |
|---|---|---|---|
| parado | 72/72 → **0/72** (tronco) | 7,34 / 7,35 → 7,33 / 7,33 | ombro +1,6 cm → **+7,9 cm acima do ombro, 8 cm abaixo da cabeça** (na mandíbula) |
| caminhada | 80/80 → 35/80 (tronco) | 7,66 / 7,66 → 8,48 / 8,48 | −2,3 cm → +3,9 cm acima do ombro; 7,6 → 22,5 cm lateral (sai do peito) |
| mira (aimPitch 0,65) | 72/72 → 0/72 | 7,34 / 7,35 → 7,33 / 7,33 | como parado |
| salto (jogador) | 71/72 → 2/72 | 7,57 / 7,58 → **18,24 / 21,17** (a mão fica atrás do guarda-mão nos ~25 primeiros quadros no ar) | — |
| corrida (só régua) | 70 → 64 (braço direito atrás da pega) | 7,49 → 8,44 | — |
| total, 11 estados (só régua) | **837 → 311** | — | — |

O que se vê: o ajuste tira a coronha do peito no parado e na mira (72 → 0) e corta cerca de um terço dos
quadros em caminhada/agachado/tiro/lateral/costas, mas **sobe a ponta da coronha para a mandíbula**, não
resolve a corrida (braço direito atrás da pega) e **deixa a mão de apoio até 21 mm atrás do guarda-mão no
começo do salto** (fora do teto canônico de 20 mm — CS6 da régua, vermelha de propósito). Com o porte
carregado, 8 e 32 passadas dão a mesma pose; por isso **o orçamento de 32 passadas só vale na postura de
reserva** (`!porte.pronto`), onde a medição mostra o ganho de 14,11 → 7,50 mm.

## Caminhada com e sem `porte.glb` (`comparativo-side.jpg`, `comparativo-tq.jpg`)

Duas linhas (com porte = caminho normal; sem porte = postura de reserva, o que a sonda CPU media) × três
colunas (controle | antes: guarda + 8 passadas | depois: guarda + 32). Recortes 3× de arma, mãos e coronha.
Residual palma→alvo do IK no quadro capturado: com porte 0,87 / 2,03 / 2,03 mm (antes = depois); sem porte
4,27 / **23,17** / 1,17 mm — é na reserva que a regressão de 14 mm existia e onde as 32 passadas atuam.

Reprodução: `npm run gen:corisco-stock-fit-captura -- <antes.mjs> <controle.mjs>` com `STUDIO_PACK_ROOT` e
`CHROME_BIN`; quadros inteiros em `tools/eval/out/`. Números completos e decisão pendente: PR #1948 e
`docs/handoffs/corisco-coronha-m4.md`.
