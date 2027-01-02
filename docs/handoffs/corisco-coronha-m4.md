# Corisco/M4: a coronha sai do corpo e a mão de apoio volta ao guarda-mão

A guarda `stockFit` do Tiradentes, portada para o Corisco/M4, zerou as 800 interseções de braço e tronco
com a M4 na postura de reserva e afastou a palma de apoio do guarda-mão (7,56 → 14,11 mm na caminhada da
sonda CPU): a arma empurrada pela coronha põe o guarda-mão fora do alcance das 8 passadas de CCD. Por isso
32 passadas (`tpMount.stockIk`) **só na postura de reserva** (`!porte.pronto`), onde a medição mostra o
ganho; no caminho do jogo 8 e 32 dão a mesma pose. **Pendência (Ruben, 02/01): no jogo, com `porte.glb`,
o ajuste sobe a coronha para a mandíbula e atrasa a mão de apoio no salto.**

## Os dois caminhos (régua `tools/eval/corisco-stock-fit.test.mjs`, `eval:corisco-stock-fit`)

- **Reserva** (sem `porte.glb`): caminhada 7,49 / 7,50 mm (controle 7,49 / 7,56; 8 passadas 14,11), zero
  interseção nos 11 estados, punho colado; mutantes `sem-coronha`, `poucas-passadas`, `budget-vaza` e `coronha-dobrada` escapam.
- **Jogo** (`glbLoad: true` serve o `porte.glb` como o browser): interseções **837 → 311** quadros (parado
  72 → 0, salto 71 → 2, caminhada 80 → 28, corrida 70 → 64); palma de apoio 1–2 mm pior na maioria e
  **21,17 mm no salto (teto canônico 20 mm — CS6 vermelha até a decisão)**; o orçamento não é lido (CS7).
- Contagem em página (Chrome, porte carregado) bate com a régua: parado 72/72 → 0/72, caminhada 80/80 →
  35/80, salto 71/72 → 2/72 com apoio 7,58 → 21,17 mm. Corpo determinístico: passo fixo, sem semente.
- Geometria da coronha (mediana): no parado, +1,6 cm → +7,9 cm acima do ombro, 8 cm abaixo da cabeça.

## Prova visual (mounttest.html, Chrome + SwiftShader)

[jogo-idle](../evidencias/corisco-stock-fit/jogo-idle.jpg), [jogo-walk](../evidencias/corisco-stock-fit/jogo-walk.jpg),
[jogo-aim](../evidencias/corisco-stock-fit/jogo-aim.jpg), [jogo-jump](../evidencias/corisco-stock-fit/jogo-jump.jpg):
controle | depois, à distância de jogo e em close. [Perfil](../evidencias/corisco-stock-fit/comparativo-side.jpg) e
[3/4](../evidencias/corisco-stock-fit/comparativo-tq.jpg) da caminhada com e sem porte; [recibo](../evidencias/corisco-stock-fit/README.md).

## Dívida e decisão

- **Exceção por personagem/arma** (`coriscoM4` + `stockIk`, mesma forma do `tiradentesCarbine`): necessária
  para não mudar o Tiradentes sem medição; generalizar só com régua medindo cada par.
- Decisão do dono: (a) re-afinar o vetor da coronha para o Corisco no jogo e tratar o salto (sem deslocamento
  no ar, ou menor), com olho em captura; (b) não ligar o ajuste no jogo e aceitar a coronha no peito (837
  quadros); (c) fechar sem a guarda. CS6 fica vermelha até lá.

## Verificação

`npm run eval:corisco-stock-fit` (CS6 vermelha até decidir) e `npm run eval:tpanim3p` (13/13).
Pranchas: `npm run gen:corisco-stock-fit-captura -- <antes.mjs> <controle.mjs>`. Sonda histórica e recibos da
lane ficam fora do repo (LX1 do `lixo-check`): `coro-ops-handoffs/stock-fit-family.VSyujQ/` e o worktree da lane.
