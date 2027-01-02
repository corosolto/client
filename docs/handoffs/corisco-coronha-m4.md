# Corisco/M4: a coronha sai do corpo e a mão de apoio volta ao guarda-mão

A guarda `stockFit` do Tiradentes, portada para o Corisco/M4, zerou as 800 interseções de braço
e tronco com a M4 e afastou a palma de apoio do guarda-mão: 7,56 → 14,11 mm na caminhada da sonda
CPU. Causa: a arma empurrada para frente pela coronha põe o guarda-mão fora do alcance das 8
passadas de CCD. O commit declara 32 passadas (`tpMount.stockIk`) no mesmo ponto que liga a guarda,
presa ao hash do corpo Studio `f68261d1…`. Tiradentes e os demais pares não mudam.

## Números (sonda de estoque da lane, Node 22, base `cb706184e7`)

Caminhada 7,49 / 7,50 mm (controle 7,49 / 7,56; 8 passadas: 13,90 / 14,11), zero quadros com
interseção nos 15 estados (controle: 800); salto pelo caminho do jogador (`setAr`) 7,50 / 7,67 mm;
costas 14,04 / 15,14 (controle 8,06); tiro 8,32 / 8,34 (7,41). Hash do corpo mutado restaura os 800;
Tiradentes/carbina, Corisco/carbina e Vlad/G3SG1 idênticos às baselines. Tabela completa no PR #1948.
Régua: `tools/eval/corisco-stock-fit.test.mjs` (`eval:corisco-stock-fit`, suite fast), com os mutantes
`sem-coronha`, `poucas-passadas` e `budget-vaza` (orçamento vazando para o Tiradentes) escapando; reproduz
a sonda bit a bit nos 11 estados que cobre e confere que o Tiradentes/carbina não muda.

## Prova visual (mounttest.html, Chrome + SwiftShader, quadro 40 da caminhada)

[Recorte de perfil](../evidencias/corisco-stock-fit/comparativo-side.jpg) e
[3/4](../evidencias/corisco-stock-fit/comparativo-tq.jpg), com [recibo](../evidencias/corisco-stock-fit/README.md):
controle | antes | depois, com e sem `porte.glb`.
- Com `porte.glb` (caminho normal): antes e depois **pixel-idênticos**; com os clipes do porte, 8
  passadas já convergem (resíduo 2,03 mm; controle 0,87). A correção não muda essa pose.
- Sem `porte.glb` (postura de reserva, o que a sonda CPU mede): a mão fica 23 mm atrás do guarda-mão
  no antes e encosta no depois (1,17 mm). É onde a regressão existe.

## Pendências

- Costas: o guarda-mão fica fora do alcance do braço em 63/80 quadros; mais passadas não resolvem; olho no jogo.
- Tiro 7,41 → 8,34 mm. Custo: p95 da chamada de IK 0,05 → 0,18 ms por corpo Corisco/M4 em LOD0.
- Tiradentes/carbina já rodava sem convergir na base (caminhada 37,9 mm): pré-existente, não tocado.
- A/B jogável no M4 no mapa `quebrada` (caminhada, corrida, troca, tiro, recarga, costas) segue com o titular.

## Verificação

`npm run eval:corisco-stock-fit` e `npm run eval:tpanim3p` (13/13). Mutantes da régua: trocar o hash
esperado do corpo ou `stockIk = 32` por `8`. Pranchas: `npm run gen:corisco-stock-fit-captura -- <antes.mjs>
<controle.mjs>`. Sonda histórica e recibos da lane ficam fora do repo (LX1 do `lixo-check`):
`coro-ops-handoffs/stock-fit-family.VSyujQ/` e o worktree `client-proof-67/t3-91d274ff…`.
