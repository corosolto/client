# Dollynho em terceira pessoa

A luva livre cobria o rosto e os dedos da outra mão passavam retos pela pistola.
O modelo não tem juntas de dedos. O commit `7a679a3fe6` dobra as luvas por alvos
de forma e posiciona o cabo na palma. A mão de apoio da P90 acompanha o repouso
e cede a rotação ao clipe de recarga. As outras armas mantêm a malha original.

## Prova visual em CPU

- [Pistola](../evidencias/dollynho/pistol.jpg) e [P90](../evidencias/dollynho/p90.jpg)
  com [recibo de partida](../evidencias/dollynho/partida.json).
  Chrome headless com SwiftShader no VPS, na piscina, em B0. A adaptação do
  condutor v6 fixa o zoom em 1 e compara a matriz de projeção além do FOV 50.
  A base e o candidato usaram o mesmo cenário, com APIs offline. Alguns
  arquivos de áudio e decalques locais faltaram. O modelo e as armas carregaram.
  A/A e ABBA passaram. As pranchas usam old3 e new1.
- [Seleção antes e depois](../evidencias/dollynho/preview.jpg) e
  [recibo](../evidencias/dollynho/preview.json) com o GLB da staging.
  O commit `d5e8f27d5e` mantém a orientação da P90 de partida também na seleção.
  O parâmetro assetcheck=1 ativa a prévia 3D no renderizador de software.
- [Controle R3 e R4](../evidencias/dollynho/lobby.jpg) e
  [recibo de lobby](../evidencias/dollynho/lobby.json) no cliente fixado.
  A/A repetiu o controle e ABBA variou a saturação do R4. O R3 usa o braço A.
  A restauração em disco e HTTP passou após cada sessão. Esses candidatos de cor
  ficaram fora do produto. Metal continua **aguardando M4**.

## Verificação

A régua roda ao fim de `npm run eval:tppistola-giro`. Para testar falhas, execute
`node tools/eval/dollynho-grip.test.mjs` com `--open`, `--offset` ou `--support`.
Cada mutação deve falhar. A prova de partida usa poses congeladas. Caminhada
e recarga são verificadas em Node com o controlador e os clipes reais.

No [PR #1947](https://github.com/corosolto/client/pull/1947), a régua passou a
exigir a falha específica de cada mutação. Os alvos da luva ficaram explícitos.
Os deltas de posição e normal das mãos permaneceram idênticos aos das capturas.
A prova cobre a pegada, sem atestar contato individual com gatilho ou pente.
No VPS, postura do elenco e câmera de dança (EP5) falharam igualmente na base
e no candidato. A verificação isolada de postura do Dollynho passou.
