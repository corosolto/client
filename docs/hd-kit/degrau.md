# Kit HD pelo degrau da qualidade adaptativa

Vale para todo mapa com kit HD (`map_*_hd.js`). **Estado desta etapa:** só o Sertão tem kit na tabela e ele está marcado `so-com-flag`: o HD continua só com `?hd=1`, como antes. A escada e o controle já estão no jogo; novos mapas entram na tabela como `so-com-flag` até o dono liberar o padrão. O dono pediu o HD ligado sem `?hd=1`, com a condição de não piorar o
desempenho de ninguém (spec de 28/11/2026): o nível do kit segue o degrau que a escada adaptativa mede por tempo de
quadro (`public/js/qualidade-adaptativa.js`), e não um palpite sobre o aparelho.

## quem recebe

| Degrau | campo `hd` | O que o kit mostra |
|---|---|---|
| `cheio`, `dpr-` | 3 | completo: texturas 1024, anisotropia 8 |
| `sem-ao`, `dpr--` | 2 | texturas 512, anisotropia 2 |
| `sem-aa`, `sombra-` | 1 | só a cor (512): normal e rugosidade viram uma textura 1 × 1, e a cenografia não projeta sombra |
| `minimo`, `sobrevivencia` | 0 | mapa base: o kit é desligado e as texturas dele são descartadas |

- `?hd=0` desliga em qualquer aparelho. `?hd=1` força o completo e ignora a escada (QA).
- Modo compatibilidade (`COMPAT_MODE`: WebGL1 ou renderizador de software) fica sem HD; só `?hd=1` liga.
- Aparelho de toque (`POINTER_COARSE`) e máquina fraca (`detectaHwFraco`) preservam o perfil contido e ficam no mapa base. A flag de QA continua disponível.
- Mapa marcado `so-com-flag` na tabela `kitHD` de `main.js` fica fora do padrão: só `?hd=1` liga. O Sertão usa a marca
  hoje; kit novo entra assim até o dono liberar.
- A decisão é a função pura `nivelHD` de `public/js/hd_kit.js`.

## quando carrega

O spec de 28/11/2026 pedia a carga depois do `live`. Medido, isso abria a partida no mapa base e trocava para o kit
com ela rodando; o dono recusou no mesmo dia ("não dá pra aceitar um gráfico ruim"). A regra que vale: no desktop, com medição de folga no aquecimento, o primeiro quadro que o jogador vê já é HD. A preparação respeita o teto de boot.

- O gancho de `main.js` solta a carga (`hdCtl.solta()`) logo depois de `new Game`, com a cena do mapa pronta e a tela
  de carregamento ainda opaca. O `import()` não disputa mais com o preload: os modelos já chegaram.
- Depois de `hdPronto()` assentar o kit, a primeira janela de medição usa os quadros reais do jogo atrás da tela opaca. A query de GPU mede a renderização quando disponível. O intervalo dos quadros alimenta a decisão quando a query não produz uma amostra representativa.
- O orçamento e as margens vêm de `EscadaAdaptativa`. Medição ausente, falta de folga ou `HD_TETO_MS` vencido descartam o kit antes da revelação, exceto com `?hd=1`: a flag retém o kit mesmo com o teto vencido e o aplica se a carga concluir depois da revelação. O mapa base volta a renderizar ainda sob a tela de carregamento.
- O launch-watchdog (60 s, etapa `partida`) conclui no primeiro `update()` da partida, que acontece antes dessa
  espera: a espera do kit não conta para ele.
- Falha de import ou de aplicação vira `console.error('[kit-hd] falha', mapa, URL do import, erro)`, que a página
  encaminha ao `js_error`, e não prende a revelação (#1490).

## troca no meio da partida

`aplicaDegrau` chama `hdCtl.ajusta()`, que chama `nivel(n)` no objeto devolvido pelo kit (`window.__kitHD`).

- As texturas de arquivo passam por `pbrTex` (`map_sertao_hd.js`) e ficam no registro do kit (`registroTexHD`). Na troca, a
  textura recebe `dispose()` (solta a memória de vídeo) e a imagem nova entra no mesmo objeto: nenhum material é
  recompilado.
- No nível 1 a normal e a rugosidade continuam ligadas ao material, mas apontam para uma imagem 1 × 1. Tirar o mapa do
  material recompilaria o programa no meio da partida.
- A revelação fixa o teto HD da partida. Uma descida baixa esse teto, inclusive até zero. A escada pode recuperar outros efeitos, mas o HD só volta em um novo lançamento.
- No nível zero ou na saída da partida, o kit roda `desliga()` e esvazia seu registro.
- A aplicação do kit no meio da partida não pode prender o quadro na compilação de shader: cada kit compila em paralelo e desenha com o material antigo até os programas ficarem prontos.

## texturas 512

`npm run hd:512` gera `<nome>_512.webp` ao lado de cada `<nome>.webp` de `public/img/textures/hd_*`, com `sharp`. Os
arquivos são versionados; `npm run hd:512:check` reprova se faltar algum ou se o tamanho não for a metade.
Nesta etapa os `_512.webp` ainda não estão no repositório (binários sem autorização de registro): a régua só cobra a
512 ao lado depois que `hd:512` gerar o manifesto, e o nível 2 nunca é pedido enquanto todo kit é `so-com-flag`.

## régua

`npm run eval:hd-degrau` (`tools/eval/hd-degrau-check.mjs`), cláusulas HD1 a HD6 com um mutante por cláusula. As
cláusulas HD3 e HD4 exercitam o registro e o controle de verdade com um kit de mentira, em node: elas não provam que
cada textura de cada kit passa pelo registro. Essa parte é medida no navegador (`renderer.info.memory.textures`).

## contagem

A espera do kit acontece com a partida já iniciada atrás da tela de carregamento. Medido em 28/11/2026, isso comia
cerca de 1 s da contagem: o tempo de jogo na revelação era 1,1 a 1,6 s com kit, contra 0,3 a 0,4 s sem kit.

- No solo e nas partidas com bots, e só quando o mapa tem kit e o nível é maior que zero, `hdSegura` liga antes de iniciar a carga do kit. Até a revelação, o laço de
  `main.js` chama `game.update(0, true)`, que desenha com a contagem parada.
- No multiplayer o relógio é do servidor e nada muda.
- O launch-watchdog reconhece o primeiro quadro por `_rafFrames`, mesmo com o relógio em zero.
- Teto vencido vira `console.warn('[kit-hd] teto', mapa, ms, degrau)` e `console.error('kit-hd-teto', mapa, degrau)`:
  o segundo vai ao `js_error`, sem o tempo, para a mensagem ser a mesma em toda ocorrência.
