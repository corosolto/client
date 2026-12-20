# Kit HD pelo degrau da qualidade adaptativa

A qualidade adaptativa escolhe o nível visual dos mapas com kit HD. A política de ativação
de cada mapa está na tabela `kitHD` de [main.js](../../public/js/main.js). Sertão, Lajes e
Córrego entram como `so-com-flag`.

## quem recebe

- `?hd=0` desliga o kit. `?hd=1` força o nível completo, inclusive em máquinas com perfil contido ou em modo compatibilidade.
- Sem flag, modo compatibilidade, perfil contido e mapas marcados `so-com-flag` usam o mapa base.
- Nos mapas liberados para ativação automática, [`nivelHD`](../../public/js/hd_kit.js) lê o campo
  `hd` de [`DEGRAUS`](../../public/js/qualidade-adaptativa.js). O nível completo usa as texturas
  originais. A descida usa as derivadas disponíveis, reduz a anisotropia e, no perfil só cor,
  substitui normal e rugosidade por imagens planas e desliga as sombras da cenografia. O degrau
  sem kit volta ao mapa base.

## quando carrega

O spec de 28/11/2026 pedia a carga depois do `live`. Medido, isso abria a partida no mapa base e trocava para o kit
com ela rodando; o dono recusou no mesmo dia ("não dá pra aceitar um gráfico ruim"). A regra que vale: no desktop, com medição de folga no aquecimento, o primeiro quadro que o jogador vê já é HD. A preparação respeita o teto de boot.

- O gancho de `main.js` solta a carga (`hdCtl.solta()`) logo depois de `new Game`, com a cena do mapa pronta e a tela
  de carregamento ainda opaca. O `import()` não disputa mais com o preload: os modelos já chegaram.
- Depois de `hdPronto()` assentar o kit, a primeira janela de medição usa os quadros reais do jogo atrás da tela opaca. A query de GPU mede a renderização quando disponível. O intervalo dos quadros alimenta a decisão quando a query não produz uma amostra representativa.
- O orçamento e as margens vêm de `EscadaAdaptativa`. Medição ausente, falta de folga ou `HD_TETO_MS` vencido descartam o kit antes da revelação, exceto com `?hd=1`: a flag retém o kit mesmo com o teto vencido e o aplica se a carga concluir depois da revelação. O mapa base volta a renderizar ainda sob a tela de carregamento.
- O launch-watchdog na etapa `partida` conclui no primeiro `update()` da partida, que acontece antes dessa
  espera: a espera do kit não conta para ele.
- Falha de import ou de aplicação vira `console.error('[kit-hd] falha', mapa, URL do import, erro)`, que a página
  encaminha ao `js_error`, e não prende a revelação (#1490).

## troca no meio da partida

`aplicaDegrau` chama `hdCtl.ajusta()`, que chama `nivel(n)` no objeto devolvido pelo kit (`window.__kitHD`).

- O auxiliar `pbrTex` de [`criaTexturasHD`](../../public/js/map_sertao_hd.js) inscreve as texturas no registro do kit. Na troca, a
  textura recebe `dispose()` (solta a memória de vídeo) e a imagem nova entra no mesmo objeto: nenhum material é
  recompilado.
- No perfil só cor, normal e rugosidade continuam ligadas ao material e passam a apontar para imagens planas. Tirar o mapa do
  material recompilaria o programa no meio da partida.
- Na seleção automática, a revelação fixa o teto HD da partida. Uma descida baixa esse teto, inclusive até zero. A escada pode recuperar outros efeitos, mas o HD só volta em um novo lançamento.
- Ao recuar para o mapa base ou sair da partida, o kit roda `desliga()` e esvazia seu registro.
- No aquecimento de [Lajes](../../public/js/map_lajes_hd.js), a cena mantém os materiais anteriores durante a compilação assíncrona.

## texturas 512

O [inventário de fontes](../../scripts/hd-512-inventory.json) define quais texturas recebem
uma derivada. `npm run hd:512` usa Sharp para gravar a versão de meia resolução como
`<nome>_512.webp` ao lado da fonte. `pbr_cobblestone` fica fora desse inventário. As derivadas
são versionadas com o [manifesto público](../../public/img/hd-512/manifest.json) e o
[registro de proveniência](../../scripts/hd-512-source-hashes.json). Regere esses arquivos
quando alterar uma fonte declarada.

`npm run hd:512:check` valida a árvore do checkout sem regravá-la. Ele confere o inventário
contra o disco, as dimensões das derivadas, o manifesto e os hashes das fontes e das
derivadas. Em `pr-fast`, o job `reguas-e-site-b` roda essa checagem e a régua do kit como
etapas obrigatórias do agregador `build`. [Workflow](../../.github/workflows/ci.yml)

## régua

`npm run eval:hd-degrau` executa a [régua e seus mutantes](../../tools/eval/hd-degrau-check.mjs),
a [verificação de ciclo de vida](../../tools/eval/hd-kit-lifecycle-check.mjs) e os testes de
[frescor](../../tests/hd-512-freshness.test.mjs) e
[diagnóstico](../../tests/hd-kit-diagnostic.test.mjs).

| Cláusula | O que mede |
|---|---|
| HD1 | Seleção do nível por flag, perfil e degrau. |
| HD2 | Import após a liberação da carga, espera com teto e recuperação de falha. |
| HD3 | Retirada do kit e liberação das texturas no degrau sem HD. |
| HD4 | Troca de texturas, imagens planas no perfil só cor e reenvio agendado para texturas sem derivada. |
| HD5 | Integração no lançamento e na saída, tabela de kits, política de ativação e registro de falhas. |
| HD6 | Contrato dos kits e presença das derivadas. |
| HD7 | Relógio na espera offline, comportamento online e diagnóstico de teto vencido. |
| HD8 | Decisão pela amostra no aquecimento e teto que só desce após a revelação. |
| HD9 | Retenção com `?hd=1` no teto e aplicação quando a carga termina depois da revelação. |

HD3 e HD4 exercitam o registro e o controle em Node com um kit simulado. O uso de memória
de vídeo de cada kit é medido no navegador com `renderer.info.memory.textures`.

O getter `EscadaAdaptativa.comFolga` está sem consumidores. A decisão de revelação é feita
com a amostra de lançamento em [`controleHD.revela`](../../public/js/hd_kit.js).

## contagem

A espera do kit acontece com a partida já iniciada atrás da tela de carregamento. Medido em 28/11/2026, isso comia
cerca de 1 s da contagem: o tempo de jogo na revelação era 1,1 a 1,6 s com kit, contra 0,3 a 0,4 s sem kit.

- No solo e nas partidas com bots, e só quando o mapa tem kit e o nível é maior que zero, `hdSegura` liga antes de iniciar a carga do kit. Até a revelação, o laço de
  `main.js` chama `game.update(0, true)`, que desenha com a contagem parada.
- No multiplayer o relógio é do servidor e nada muda.
- O launch-watchdog reconhece o primeiro quadro por `_rafFrames`, mesmo com o relógio em zero.
- Teto vencido vira `console.warn('[kit-hd] teto', mapa, ms, degrau)` e `console.error('kit-hd-teto', mapa, degrau)`:
  o segundo vai ao `js_error`, sem o tempo, para a mensagem ser a mesma em toda ocorrência.
