# Corisco/M4 — prova visual da coronha e da mão de apoio

Duas pranchas de `mounttest.html` (corpo 3P real, `weapon: true`), mesmo servidor, mesmo quadro da
caminhada (40 × 1/60 s, clipe em 0,794 s); só o `glbchars.js` muda, pela rota do Playwright. Cada prancha
tem duas linhas — com `porte.glb` (caminho normal do jogo) e sem (postura de reserva, o que a régua CPU
mede: no Node o `porte.glb` nunca carrega) — e três colunas: controle sem o ajuste de coronha | antes
(guarda + 8 passadas de CCD) | depois (guarda + 32 passadas). Recortes 3× em torno de arma, mãos e coronha.

- `comparativo-side.jpg` — perfil. `comparativo-tq.jpg` — três quartos.
- `captura.json` — SHA-256 do `glbchars.js` servido em cada célula (`9c51cf…` controle, `5a11fc…` antes,
  `9823a4b7…` depois — o mesmo SHA do `public/js/glbchars.js` deste commit), do corpo Studio `f68261d1…` e da M4
  `e0904b47…` que a página carregou, e o residual palma→alvo do IK no quadro capturado.

O que se vê (olhado nas duas pranchas):

| célula | residual palma→alvo | mão de apoio |
|---|---|---|
| controle · com porte | 0,87 mm | no guarda-mão |
| antes · com porte | 2,03 mm | a 2 mm do guarda-mão |
| depois · com porte | 2,03 mm | **idêntico ao antes** (0 de 3,63 M pixels diferem) |
| controle · sem porte | 4,27 mm | no guarda-mão |
| antes · sem porte | 23,17 mm | aberta no ar, longe do guarda-mão |
| depois · sem porte | 1,17 mm | no guarda-mão |

Com os clipes do porte, 8 passadas já convergem e as 32 não mudam a pose; a regressão medida pela sonda
(14,11 mm) e o efeito da correção (7,50 mm) vivem na postura de reserva. A ponta da coronha lê como
assentada no ombro em todas as células: as pranchas não provam nem refutam as interseções — a contagem
de zero quadros da régua é a autoridade.

Reprodução: `npm run gen:corisco-stock-fit-captura -- <antes.mjs> <controle.mjs>` com `STUDIO_PACK_ROOT` e
`CHROME_BIN`; os quadros inteiros vão para `tools/eval/out/`. A sonda histórica, seus JSONs e o handoff da
lane ficam fora do repo (LX1 de `tools/eval/lixo-check.mjs`): `coro-ops-handoffs/stock-fit-family.VSyujQ/`
e o worktree da lane. Números completos: corpo do PR #1948 e `docs/handoffs/corisco-coronha-m4.md`.
