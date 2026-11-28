# Kit HD pelo degrau da qualidade adaptativa

Vale para todo mapa com kit HD (`map_*_hd.js`). O dono pediu o HD ligado sem `?hd=1`, com a condição de não piorar o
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
- Celular nasce no degrau `minimo` (`PERFIL_MOBILE.degrauInicial`), então nasce no mapa base e só recebe o kit se a
  escada subir. Não há teste de aparelho no gancho.
- Máquina fraca (`detectaHwFraco`) nasce no degrau `cheio`, mas contida: sem HD até a escada medir folga pelo tempo de
  `SOBE_APOS_S` (`EscadaAdaptativa.comFolga`). Com `?adaptativa=0` a escada não mede, e a máquina fraca fica sem HD.
- A decisão é a função pura `nivelHD` de `public/js/hd_kit.js`.

## quando carrega

O módulo do kit não é importado no boot nem no launch. O gancho de `main.js` espera `game.state === 'live'` e um
momento ocioso (`requestIdleCallback` com teto de 5 s), no mesmo padrão do `armaslazy`. O `import()` disputava com o
boot, e os tempos esgotados do boot-watchdog e do launch-watchdog aparecem no `js_error` de produção. Falha de import
vira `console.warn('[kit-hd]', mapa, erro)`.

## troca no meio da partida

`aplicaDegrau` chama `hdCtl.ajusta()`, que chama `nivel(n)` no objeto devolvido pelo kit (`window.__kitHD`).

- As texturas de arquivo passam por `pbrTex` (`map_sertao_hd.js`) e ficam num registro (`registroTexHD`). Na troca, a
  textura recebe `dispose()` (solta a memória de vídeo) e a imagem nova entra no mesmo objeto: nenhum material é
  recompilado.
- No nível 1 a normal e a rugosidade continuam ligadas ao material, mas apontam para uma imagem 1 × 1. Tirar o mapa do
  material recompilaria o programa no meio da partida.
- Ao subir, as 1024 são baixadas de novo (cache HTTP) e reenviadas.
- No nível 0 o kit roda `desliga()` e o registro é esvaziado. Se a escada subir depois, o kit é aplicado de novo.

## texturas 512

`npm run hd:512` gera `<nome>_512.webp` ao lado de cada `<nome>.webp` de `public/img/textures/hd_*`, com `sharp`. Os
arquivos são versionados; `npm run hd:512:check` reprova se faltar algum ou se o tamanho não for a metade.

## régua

`npm run eval:hd-degrau` (`tools/eval/hd-degrau-check.mjs`), cláusulas HD1 a HD6 com um mutante por cláusula. As
cláusulas HD3 e HD4 exercitam o registro e o controle de verdade com um kit de mentira, em node: elas não provam que
cada textura de cada kit passa pelo registro. Essa parte é medida no navegador (`renderer.info.memory.textures`).
