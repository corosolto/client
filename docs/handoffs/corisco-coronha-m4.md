# Corisco/M4: a coronha sai do corpo e a mão de apoio volta ao guarda-mão

A guarda `stockFit` do Tiradentes, portada para o Corisco/M4, zerou as 800 interseções de braço e tronco
com a M4 na postura de reserva e afastou a palma de apoio do guarda-mão (7,56 → 14,11 mm na caminhada da
sonda CPU): a arma empurrada pela coronha põe o guarda-mão fora do alcance das 8 passadas de CCD. O commit
declara 32 passadas (`tpMount.stockIk`) onde liga a guarda, presa ao hash do corpo Studio `f68261d1…`.
**Pendência (Ruben, 02/01): no caminho do jogo, com `porte.glb`, o ajuste sobe a coronha para a mandíbula.**

## Os dois caminhos (régua `tools/eval/corisco-stock-fit.test.mjs`, `eval:corisco-stock-fit`)

- **Reserva** (sem `porte.glb`): caminhada 7,49 / 7,50 mm (controle 7,49 / 7,56; 8 passadas 14,11), zero
  interseção nos 11 estados, punho colado; mutantes `sem-coronha`, `poucas-passadas`, `budget-vaza` escapam.
- **Jogo** (`glbLoad: true` serve o `porte.glb` como o browser): interseções **837 → 311** quadros (parado
  72 → 0, salto 71 → 2, caminhada 80 → 28, corrida 70 → 64); palma de apoio 1–2 mm pior na maioria e
  **21,17 mm no salto (teto canônico 20 mm — CS6 vermelha)**; 8 e 32 passadas dão a mesma pose (CS7).
- Contagem em página (Chrome, porte carregado) bate com a régua: parado 72/72 → 0/72, caminhada 80/80 → 35/80.
- Geometria da coronha (mediana): no parado, +1,6 cm → +7,9 cm acima do ombro, 8 cm abaixo da cabeça.

## Prova visual (mounttest.html, Chrome + SwiftShader)

[jogo-idle](../evidencias/corisco-stock-fit/jogo-idle.jpg), [jogo-walk](../evidencias/corisco-stock-fit/jogo-walk.jpg),
[jogo-aim](../evidencias/corisco-stock-fit/jogo-aim.jpg): controle | depois, à distância de jogo e em close 2×.
[Perfil](../evidencias/corisco-stock-fit/comparativo-side.jpg) e [3/4](../evidencias/corisco-stock-fit/comparativo-tq.jpg)
da caminhada com e sem porte; [recibo](../evidencias/corisco-stock-fit/README.md) com hashes e números.

## Decisão pendente e opções

1. Re-afinar o vetor da coronha para o Corisco no caminho do jogo (sair do peito sem subir à mandíbula) e
   tratar o salto (desligar o ajuste no ar ou reduzir o deslocamento) — exige olho em captura.
2. Não ligar o ajuste no caminho do jogo e aceitar a coronha no peito (837 quadros) como hoje.
3. Fechar o PR sem a guarda. A régua segue medindo os dois caminhos; CS6 fica vermelha até a decisão.

## Verificação

`npm run eval:corisco-stock-fit` (vermelha em CS6 até decidir) e `npm run eval:tpanim3p` (13/13).
Pranchas: `npm run gen:corisco-stock-fit-captura -- <antes.mjs> <controle.mjs>`. Sonda histórica e recibos da
lane ficam fora do repo (LX1 do `lixo-check`): `coro-ops-handoffs/stock-fit-family.VSyujQ/` e o worktree da lane.
