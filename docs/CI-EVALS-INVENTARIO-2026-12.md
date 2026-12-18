# Inventário de evals — 2026-12-01

Entrega do item "Inventariar evals e candidatos a enxugar": tabela auditável de cada alias `eval:*` do `package.json` com suítes, referências no `ci.yml`, duração amostrada e última reprovação observada. **Nenhum check foi removido neste PR**; candidatos abaixo são propostas de corte futuro, cada um exigindo confirmação de contrato equivalente e chamadores antes de qualquer remoção.

- Revisão base: staging [`b856a6f4c2`](https://github.com/corosolto/client/commit/b856a6f4c250f761b4754f628f4208c99a0be12c) (alias/suítes/referências/durações); worktree desta entrega parte de `c2035c7472a`.
- Janela de observação: **2026-11-01 a 2026-12-01** (30 dias).
- Durações: manifesto de duração do [run 46153682229](https://github.com/corosolto/client/actions/runs/46153682229) (10 amostras por alias).

## Método

1. Alias/suítes/referências: leitura do `package.json` e do `.github/workflows/ci.yml` na revisão base (tabela herdada do inventário estático).
2. Reprovações por run: todos os runs **vermelhos** dos workflows que executam evals na janela (`pr-fast` 226, `portao-browser` 217, `gauntlet-captura` 38, `smoke-web` 32, `pr-gates` 9 — 522 runs); para cada um, o log dos steps com falha (`gh run view --log-failed`) foi reduzido ao último comando `node tools/eval/*.mjs` da cadeia (a cadeia `&&` para no eval reprovado), ao nome do step com falha e às linhas `✗`. O alias foi atribuído quando o script mapeado ou o nome do step identificava o eval sem ambiguidade.
3. Reprovações por commit: `git log --since=2026-11-01` filtrado por mensagens de **correção** citando `eval:` (fix/restaura/nega o mutante). Commits que apenas declaram o eval em suíte ou baseline não contam como reprovação.

## Resumo

| Métrica | Valor |
| --- | --- |
| Aliases `eval:*` no `package.json` | 727 |
| Em alguma suíte | 358 |
| Com referência explícita no `ci.yml` | 158 |
| Com amostra de duração no manifesto | 52 |
| Última reprovação atribuível (run vermelho) | 18 |
| Última reprovação atribuível (commit de correção) | 3 |
| Sem evidência de reprovação na janela | 706 |
| Sem suíte, sem referência e sem duração (órfãos) | 320 |
| Runs vermelhos analisados | 522 |
| Runs vermelhos sem atribuição (falha fora de eval: build/dco/gate, ou log expirado) | 474 |

Limitações:

- Runs com log expirado aparecem como "Desconhecido", nunca como verdes.
- A maior parte dos runs vermelhos da janela falhou fora de evals (portão `Todo job do pr-fast verde`, `build`, DCO, classify/automerge) — não alimentam a coluna de reprovação.
- Linhas de `ci.yml` citadas por mais de um alias (L127 com 15, L359 com 9, L1058 com 8, L922 com 8, L806 com 7) são **pistas de duplicidade** (steps explícitos pós-agregador), não duplicidade confirmada: exigem conferência de contrato equivalente e condições iguais antes de propor corte.
- Falta de evidência de reprovação ≠ eval verde: só as 358 suítes garantem execução; alias sem suíte e sem run observado é "sem evidência de execução".

## Candidatos a enxugar (proposta; nenhum corte neste PR)

Critério do produtor: 30 dias observados sem falha + duplicidade ou cobertura demonstrada. Com a janela atual:

1. **Órfãos (320 aliases)** — sem suíte, sem referência no `ci.yml` e sem amostra de duração: sem evidência de execução no CI na janela. Antes de remover, confirmar que não há chamador fora do CI (portões ad hoc, pre-push, scripts locais). Precedentes de limpeza: `8ede5dd8d15` (removeu 157 scripts órfãos) e `9d27ea06954` (lote 2). Lista completa no fim do documento.
2. **Verdes com suíte ativa (340)** — mantidos: a suíte executa e a ausência de falha é o estado desejado, não sinal de corte.
3. **Pistas de duplicidade no `ci.yml`** — L127, L359, L1058, L922, L806: conferir contrato equivalente entre os aliases que compartilham o step antes de qualquer proposta.

## Últimas reprovações com prova

| Alias | Última reprovação | Prova |
| --- | --- | --- |
| eval:tpbackpedal | 2026-11-01 | [run 41335610690](https://github.com/corosolto/client/actions/runs/41335610690) · ✗ deps Praça props |
| eval:mapcontrato | 2026-11-01 | [run 41259804070](https://github.com/corosolto/client/actions/runs/41259804070) |
| eval:versaoorigem | 2026-11-02 | [run 41369581036](https://github.com/corosolto/client/actions/runs/41369581036) |
| eval:map-fauna-curated | 2026-11-03 | [run 41584802425](https://github.com/corosolto/client/actions/runs/41584802425) |
| eval:vm-placar | 2026-11-05 | [run 41998507926](https://github.com/corosolto/client/actions/runs/41998507926) |
| eval:vm-maos-mobile-desktop | 2026-11-09 | [run 42543741896](https://github.com/corosolto/client/actions/runs/42543741896) |
| eval:vm-autorado-vivo | 2026-11-09 | [run 42543741896](https://github.com/corosolto/client/actions/runs/42543741896) |
| eval:netrate | 2026-11-09 | [run 42579690240](https://github.com/corosolto/client/actions/runs/42579690240) · ✗ NR1/NR2/NR3 |
| eval:soundscape-contract | 2026-11-09 | [run 42580952308](https://github.com/corosolto/client/actions/runs/42580952308) |
| eval:boot | 2026-11-09 | [run 42580952229](https://github.com/corosolto/client/actions/runs/42580952229) · ✗ BOOT0 |
| eval:amazonia | 2026-11-09 | [run 42584339688](https://github.com/corosolto/client/actions/runs/42584339688) · ✗ NR1 |
| eval:lixo | 2026-11-09 | [run 42601497503](https://github.com/corosolto/client/actions/runs/42601497503) · ✗ LX2 |
| eval:portaogatilho | 2026-11-09 | [run 42686734039](https://github.com/corosolto/client/actions/runs/42686734039) · ✗ PG3 |
| eval:bots-perf:browser | 2026-11-09 | [run 42705095369](https://github.com/corosolto/client/actions/runs/42705095369) · ✗ GPU não representativa |
| eval:select | 2026-11-09 | commits d10367f4729, a48c04773db, 122615b3afa (fix animações/veto) |
| eval:armas | 2026-11-10 | [run 42923125894](https://github.com/corosolto/client/actions/runs/42923125894) |
| eval:toquecontroles | 2026-11-10 | [run 42923179461](https://github.com/corosolto/client/actions/runs/42923179461) |
| eval:melee-vm | 2026-11-11 | [run 42933419339](https://github.com/corosolto/client/actions/runs/42933419339) · ✗ CHR6 |
| eval:grafite:ar | 2026-11-11 | [run 42933419265](https://github.com/corosolto/client/actions/runs/42933419265) |
| eval:dispose | 2026-11-12 | commit d69f5601c64 (fix: não negava o mutante) |
| eval:cfborda | 2026-11-15 | commit 70e8d6d08b2 (fix: mutantes do MA1) |

## Tabela completa (727 aliases)

| Eval | Suítes | Nº de suítes | Referências em ci.yml | Segundos no manifesto | Amostras | Última reprovação |
| --- | --- | --- | --- | ---: | ---: | --- |
| `eval:abateshud` | fast | 1 | — | — | — | Desconhecido |
| `eval:account-modal` | — | 0 | — | — | — | Desconhecido |
| `eval:ads1p-linha` | — | 0 | — | — | — | Desconhecido |
| `eval:ads1p-public` | fast, deploy, vm | 3 | [806](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L806) | 4.242 | 10 | Desconhecido |
| `eval:ads1p-runtime-public` | — | 0 | [806](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L806) | 0.944 | 10 | Desconhecido |
| `eval:akmangagpu` | — | 0 | — | — | — | Desconhecido |
| `eval:amazonia` | fast | 1 | [343](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L343) | — | — | [run 42584339688](https://github.com/corosolto/client/actions/runs/42584339688) · 2026-11-09 · pr-fast |
| `eval:amazonia-8x8` | — | 0 | — | — | — | Desconhecido |
| `eval:amazonia-rota` | — | 0 | — | — | — | Desconhecido |
| `eval:ambience` | — | 0 | — | — | — | Desconhecido |
| `eval:ambience-registry` | — | 0 | — | — | — | Desconhecido |
| `eval:analytics` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:apis` | deploy, network | 2 | [197](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L197) | — | — | Desconhecido |
| `eval:arena-mode` | fast | 1 | [185](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L185) | — | — | Desconhecido |
| `eval:arma-orientacao` | — | 0 | — | — | — | Desconhecido |
| `eval:armadura` | fast | 1 | [806](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L806) | 18.739 | 10 | Desconhecido |
| `eval:armas` | — | 0 | — | — | — | [run 42923125894](https://github.com/corosolto/client/actions/runs/42923125894) · 2026-11-10 · portao-browser |
| `eval:asset-integrity` | — | 0 | — | — | — | Desconhecido |
| `eval:asset-pago-resil` | fast, vm | 2 | — | — | — | Desconhecido |
| `eval:assetfetch` | deploy | 1 | — | — | — | Desconhecido |
| `eval:assetinventory` | — | 0 | [300](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L300) | — | — | Desconhecido |
| `eval:assetrev` | fast | 1 | — | — | — | Desconhecido |
| `eval:atacadao` | fast | 1 | — | — | — | Desconhecido |
| `eval:atacadao-browser` | — | 0 | — | — | — | Desconhecido |
| `eval:atacadao-browser:compare` | — | 0 | — | — | — | Desconhecido |
| `eval:audio-pack-character-voice` | — | 0 | — | — | — | Desconhecido |
| `eval:audioalcance` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:audioannouncer` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:audiocapacidade` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:audioenvelope` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:audioespacial` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:audioeventos` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:audiofablocal` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:audiofurollback` | fast, deploy, audio | 3 | — | — | — | Desconhecido |
| `eval:audiomarcas` | fast, audio | 2 | [151](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L151) | — | — | Desconhecido |
| `eval:audioprivate` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:audioproc` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:audioruntimeassets` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:audiounlock` | — | 0 | — | — | — | Desconhecido |
| `eval:audiovoicemix` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:authored-capture` | — | 0 | — | — | — | Desconhecido |
| `eval:authored-draw-timing` | — | 0 | — | — | — | Desconhecido |
| `eval:authored-game-ctx` | — | 0 | — | — | — | Desconhecido |
| `eval:authored-locomotion` | fast, deploy, vm | 3 | [1058](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1058) | 2.748 | 10 | Desconhecido |
| `eval:authored-transition` | — | 0 | — | — | — | Desconhecido |
| `eval:authored-vm` | — | 0 | — | — | — | Desconhecido |
| `eval:autoReload` | fast | 1 | — | — | — | Desconhecido |
| `eval:autofix` | fast, deploy, core | 3 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:awpscope` | fast, vm | 2 | — | — | — | Desconhecido |
| `eval:backendhints` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:ballistics-falloff` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:boca-cano` | fast, vm | 2 | — | — | — | Desconhecido |
| `eval:boot` | — | 0 | — | — | — | [run 42580952229](https://github.com/corosolto/client/actions/runs/42580952229) · 2026-11-09 · portao-browser |
| `eval:bootmutantverdict` | fast | 1 | — | — | — | Desconhecido |
| `eval:bootorcamento` | deploy | 1 | — | — | — | Desconhecido |
| `eval:bot-combat-loop` | deploy | 1 | — | — | — | Desconhecido |
| `eval:bot-crouch-geometry` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:bot-moving-loops` | — | 0 | — | — | — | Desconhecido |
| `eval:bot-pellets` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:bot-shot-direction` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:botfaca` | fast | 1 | — | — | — | Desconhecido |
| `eval:bots` | — | 0 | — | — | — | Desconhecido |
| `eval:bots-perf` | — | 0 | [947](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L947) | 8.023 | 10 | Desconhecido |
| `eval:bots-perf:browser` | — | 0 | — | — | — | [run 42705095369](https://github.com/corosolto/client/actions/runs/42705095369) · 2026-11-09 · portao-browser |
| `eval:botsentidos` | fast | 1 | — | — | — | Desconhecido |
| `eval:botsim-golden` | fast | 1 | — | — | — | Desconhecido |
| `eval:brasao-versao` | fast, deploy, ui | 3 | [427](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L427) | — | — | Desconhecido |
| `eval:build` | — | 0 | — | — | — | Desconhecido |
| `eval:cabeca-malha` | — | 0 | — | — | — | Desconhecido |
| `eval:calango-quadruped` | fast | 1 | — | — | — | Desconhecido |
| `eval:camera-grip` | — | 0 | — | — | — | Desconhecido |
| `eval:cameraoclusao` | fast | 1 | [810](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L810) | — | — | Desconhecido |
| `eval:campinho-browser` | — | 0 | — | — | — | Desconhecido |
| `eval:campinho-integration` | fast | 1 | — | — | — | Desconhecido |
| `eval:campo-contract` | fast | 1 | — | — | — | Desconhecido |
| `eval:campo-uv` | fast, deploy | 2 | [1008](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1008) | 136.058 | 10 | Desconhecido |
| `eval:campomorro-molde` | fast | 1 | — | — | — | Desconhecido |
| `eval:capturecodex` | fast | 1 | [242](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L242) | — | — | Desconhecido |
| `eval:capturecontroles` | — | 0 | — | — | — | Desconhecido |
| `eval:cena` | — | 0 | — | — | — | Desconhecido |
| `eval:cfallowlist` | — | 0 | [261](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L261) | — | — | Desconhecido |
| `eval:cfborda` | fast | 1 | [264](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L264) | — | — | commit 70e8d6d08b2 2026-11-15 fix(cf): spell out eval:cfborda mutants for the MA1 announcement check |
| `eval:cfparidade` | — | 0 | — | — | — | Desconhecido |
| `eval:chao` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:char-thumbnail` | — | 0 | — | — | — | Desconhecido |
| `eval:character-game-evidence` | — | 0 | — | — | — | Desconhecido |
| `eval:character-normal-quality` | fast, deploy, vm | 3 | [1058](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1058) | 0.366 | 10 | Desconhecido |
| `eval:character-normal-weld` | — | 0 | — | — | — | Desconhecido |
| `eval:character-owned` | — | 0 | [922](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L922) | 4.188 | 10 | Desconhecido |
| `eval:character-preview-media` | — | 0 | [215](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L215) | — | — | Desconhecido |
| `eval:character-voice` | — | 0 | — | — | — | Desconhecido |
| `eval:characterkit` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:charhard` | — | 0 | — | — | — | Desconhecido |
| `eval:charpbr` | — | 0 | — | — | — | Desconhecido |
| `eval:charplastico` | — | 0 | — | — | — | Desconhecido |
| `eval:charvideoframe` | — | 0 | — | — | — | Desconhecido |
| `eval:charvoice` | fast, deploy, audio | 3 | — | — | — | Desconhecido |
| `eval:chat` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:chat-mp` | — | 0 | — | — | — | Desconhecido |
| `eval:check-sem-escrita` | fast, deploy, core | 3 | — | — | — | Desconhecido |
| `eval:cinematic-ui` | — | 0 | — | — | — | Desconhecido |
| `eval:cla-ssr` | — | 0 | — | — | — | Desconhecido |
| `eval:clans-sessao` | fast, deploy, network | 3 | — | — | — | Desconhecido |
| `eval:client-snapshot-negotiation` | — | 0 | — | — | — | Desconhecido |
| `eval:client-ticket-fallback` | — | 0 | — | — | — | Desconhecido |
| `eval:comentario` | fast, deploy, core | 3 | — | — | — | Desconhecido |
| `eval:community-header` | — | 0 | — | — | — | Desconhecido |
| `eval:community-inbox` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:compartilhar` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:compartilhar-browser` | — | 0 | — | — | — | Desconhecido |
| `eval:construtor-input` | — | 0 | — | — | — | Desconhecido |
| `eval:contagem` | — | 0 | — | — | — | Desconhecido |
| `eval:contagens-pr` | fast, deploy, core | 3 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:convidaamigos` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:corrego-contract` | fast | 1 | — | — | — | Desconhecido |
| `eval:corrego-graffiti-mount` | fast | 1 | — | — | — | Desconhecido |
| `eval:corrego-ponte` | — | 0 | — | — | — | Desconhecido |
| `eval:corrego-superficie` | fast | 1 | — | — | — | Desconhecido |
| `eval:corrego-water` | fast | 1 | — | — | — | Desconhecido |
| `eval:cs16` | — | 0 | — | — | — | Desconhecido |
| `eval:cspwasm` | — | 0 | — | — | — | Desconhecido |
| `eval:ctfhud` | fast | 1 | — | — | — | Desconhecido |
| `eval:ctflabels` | fast | 1 | [969](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L969) | 18.187 | 10 | Desconhecido |
| `eval:ctfround` | fast | 1 | — | — | — | Desconhecido |
| `eval:ctfwin` | fast | 1 | — | — | — | Desconhecido |
| `eval:ctrlw` | — | 0 | — | — | — | Desconhecido |
| `eval:ctrlwlifecycle` | — | 0 | [121](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L121) | — | — | Desconhecido |
| `eval:dautelemetria` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:death-camera-consistency` | fast, deploy, vm | 3 | [1058](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1058) | 77.821 | 10 | Desconhecido |
| `eval:deathcam` | — | 0 | — | — | — | Desconhecido |
| `eval:decal-ink` | fast | 1 | — | — | — | Desconhecido |
| `eval:deploygate` | fast, deploy, core | 3 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:deps` | — | 0 | [421](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L421) | — | — | Desconhecido |
| `eval:devport` | — | 0 | — | — | — | Desconhecido |
| `eval:dificuldade` | fast | 1 | — | — | — | Desconhecido |
| `eval:dispose` | deploy | 1 | — | — | — | commit d69f5601c64 2026-11-12 fix(eval): eval:dispose não nega o mutante que já sai 0 quando detectado |
| `eval:dmgdir` | fast | 1 | — | — | — | Desconhecido |
| `eval:docs-hreflang` | — | 0 | [416](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L416) | — | — | Desconhecido |
| `eval:docsautoria` | fast, deploy, core | 3 | — | — | — | Desconhecido |
| `eval:drop` | — | 0 | [236](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L236) | — | — | Desconhecido |
| `eval:duel-metrics` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:economia` | fast | 1 | [800](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L800) | — | — | Desconhecido |
| `eval:economia-jogo` | fast | 1 | [803](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L803) | — | — | Desconhecido |
| `eval:edgecache` | fast, deploy, network | 3 | — | — | — | Desconhecido |
| `eval:emotepartida` | fast | 1 | — | — | — | Desconhecido |
| `eval:emotes` | fast | 1 | — | — | — | Desconhecido |
| `eval:emotes-mocap` | fast | 1 | [1091](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1091) | — | — | Desconhecido |
| `eval:emotes-roster` | — | 0 | [1091](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1091) | — | — | Desconhecido |
| `eval:entrada` | — | 0 | — | — | — | Desconhecido |
| `eval:envruntime` | fast | 1 | [258](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L258) | — | — | Desconhecido |
| `eval:error-console` | fast, deploy, core | 3 | [200](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L200) | — | — | Desconhecido |
| `eval:escadao-browser` | — | 0 | — | — | — | Desconhecido |
| `eval:escadao-casa-central` | fast | 1 | — | — | — | Desconhecido |
| `eval:escadao-casas-conflito` | fast | 1 | — | — | — | Desconhecido |
| `eval:escadao-conflict-home` | fast | 1 | — | — | — | Desconhecido |
| `eval:escadao-contract` | — | 0 | — | — | — | Desconhecido |
| `eval:escadao-descent` | fast | 1 | [346](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L346) | — | — | Desconhecido |
| `eval:escadao-details` | fast | 1 | [346](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L346) | — | — | Desconhecido |
| `eval:escadao-facade` | — | 0 | — | — | — | Desconhecido |
| `eval:escadao-graph` | — | 0 | [346](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L346) | — | — | Desconhecido |
| `eval:escadao-home` | fast | 1 | [346](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L346) | — | — | Desconhecido |
| `eval:escadao-menu` | — | 0 | — | — | — | Desconhecido |
| `eval:escadao-mirante-abrigo` | fast | 1 | — | — | — | Desconhecido |
| `eval:escadao-preview` | — | 0 | — | — | — | Desconhecido |
| `eval:escadao-ring` | — | 0 | — | — | — | Desconhecido |
| `eval:escadao-rota` | — | 0 | — | — | — | Desconhecido |
| `eval:escadao-runtime` | — | 0 | — | — | — | Desconhecido |
| `eval:escadao-spawn-egress` | fast | 1 | — | — | — | Desconhecido |
| `eval:escadao-structure` | fast | 1 | [346](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L346) | — | — | Desconhecido |
| `eval:escala` | — | 0 | [370](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L370) | — | — | Desconhecido |
| `eval:escala-casario` | — | 0 | — | — | — | Desconhecido |
| `eval:escala-favela` | — | 0 | — | — | — | Desconhecido |
| `eval:estados3p` | fast | 1 | — | — | — | Desconhecido |
| `eval:estadosassados` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:external-surface-binding` | fast | 1 | — | — | — | Desconhecido |
| `eval:eyewear-fit` | — | 0 | — | — | — | Desconhecido |
| `eval:faca-porte` | — | 0 | — | — | — | Desconhecido |
| `eval:faccao` | fast | 1 | — | — | — | Desconhecido |
| `eval:ferro-balcao` | fast, deploy | 2 | [1069](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1069) | 97.118 | 10 | Desconhecido |
| `eval:ferro-browser` | — | 0 | — | — | — | Desconhecido |
| `eval:ferro-estrutura` | — | 0 | — | — | — | Desconhecido |
| `eval:ferro-graffiti-quality` | fast | 1 | — | — | — | Desconhecido |
| `eval:firing-cadence` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:fixture` | fast, deploy, core | 3 | — | — | — | Desconhecido |
| `eval:flashbang` | fast, deploy | 2 | [806](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L806) | 5.255 | 10 | Desconhecido |
| `eval:fora-do-ar` | fast | 1 | [230](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L230) | — | — | Desconhecido |
| `eval:formatomelhorde` | fast | 1 | [185](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L185) | — | — | Desconhecido |
| `eval:fragrestock` | fast | 1 | — | — | — | Desconhecido |
| `eval:funillobby` | — | 0 | — | — | — | Desconhecido |
| `eval:fxFlash` | fast | 1 | — | — | — | Desconhecido |
| `eval:game-pages` | — | 0 | [509](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L509) | — | — | Desconhecido |
| `eval:gauntlet-rodizio` | fast | 1 | — | — | — | Desconhecido |
| `eval:geoheaders` | — | 0 | — | — | — | Desconhecido |
| `eval:geoproxy` | fast, deploy, network | 3 | — | — | — | Desconhecido |
| `eval:glbpeso` | fast, vm | 2 | — | — | — | Desconhecido |
| `eval:gltf-validator` | — | 0 | — | — | — | Desconhecido |
| `eval:golden-barrel` | — | 0 | — | — | — | Desconhecido |
| `eval:golden-skin-selection` | — | 0 | — | — | — | Desconhecido |
| `eval:goldsrc` | — | 0 | — | — | — | Desconhecido |
| `eval:grafite` | fast | 1 | — | — | — | Desconhecido |
| `eval:grafite-area-audit` | fast | 1 | — | — | — | Desconhecido |
| `eval:grafite-art-inventory` | fast | 1 | — | — | — | Desconhecido |
| `eval:grafite-atual` | — | 0 | — | — | — | Desconhecido |
| `eval:grafite-atual:prova` | fast, deploy | 2 | [1022](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1022) | 0.512 | 10 | Desconhecido |
| `eval:grafite-curation` | fast, deploy | 2 | [1022](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1022) | 15.362 | 10 | Desconhecido |
| `eval:grafite-editorial` | fast | 1 | — | — | — | Desconhecido |
| `eval:grafite-fiel` | — | 0 | — | — | — | Desconhecido |
| `eval:grafite-mural-alpha` | fast | 1 | — | — | — | Desconhecido |
| `eval:grafite-support` | fast | 1 | — | — | — | Desconhecido |
| `eval:grafite-support-browser` | — | 0 | — | — | — | Desconhecido |
| `eval:grafite:ar` | fast | 1 | — | — | — | [run 42933419265](https://github.com/corosolto/client/actions/runs/42933419265) · 2026-11-11 · portao-browser |
| `eval:grafitelayout` | fast | 1 | — | — | — | Desconhecido |
| `eval:granada-porte` | — | 0 | — | — | — | Desconhecido |
| `eval:granada-recarga-morte` | — | 0 | — | — | — | Desconhecido |
| `eval:green-cover-pattern` | fast | 1 | — | — | — | Desconhecido |
| `eval:headshot-hitbox` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:home-faq-maps` | — | 0 | — | — | — | Desconhecido |
| `eval:hub-about-links` | — | 0 | — | — | — | Desconhecido |
| `eval:hub-factions` | — | 0 | — | — | — | Desconhecido |
| `eval:hub-identity` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:hub-loja` | — | 0 | [245](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L245) | — | — | Desconhecido |
| `eval:hub-profile-links` | — | 0 | — | — | — | Desconhecido |
| `eval:hurtfx` | fast | 1 | — | — | — | Desconhecido |
| `eval:ibl-vm` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:inspect-lado` | — | 0 | — | — | — | Desconhecido |
| `eval:invariants` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcos` | — | 0 | [179](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L179) | — | — | Desconhecido |
| `eval:javaporcos-client-room` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:javaporcos:browser` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcosaudio` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcoscidadeacessivel` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcoscidadeinterface` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcosdirecao` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcosidentidade` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcosintencao` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcosinteriores` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcosintro` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcosloading` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcoslojas` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcosnetpersonagem` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcospassada` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcospasto` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcosperf` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcosreal` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcossim` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcostresmapas` | — | 0 | — | — | — | Desconhecido |
| `eval:javaporcoswall` | — | 0 | — | — | — | Desconhecido |
| `eval:jsonld` | — | 0 | — | — | — | Desconhecido |
| `eval:kick` | — | 0 | — | — | — | Desconhecido |
| `eval:killstreak` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:knife-skin-markings` | fast, deploy, vm | 3 | [1058](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1058) | 3.108 | 10 | Desconhecido |
| `eval:lajes-airspace` | fast | 1 | [359](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L359) | — | — | Desconhecido |
| `eval:lajes-ambiencia` | fast, audio | 2 | [359](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L359) | — | — | Desconhecido |
| `eval:lajes-antitrap` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-authored` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-bots` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-browser` | — | 0 | — | — | — | Desconhecido |
| `eval:lajes-cache` | fast | 1 | [359](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L359) | — | — | Desconhecido |
| `eval:lajes-circuito` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-ctf-surface` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-game` | fast | 1 | [359](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L359) | — | — | Desconhecido |
| `eval:lajes-gap` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-identidade` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-layout` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-nav` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-raycast` | — | 0 | — | — | — | Desconhecido |
| `eval:lajes-roof-overlap` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-rooftop` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-ruas` | fast | 1 | [359](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L359) | — | — | Desconhecido |
| `eval:lajes-santos` | fast | 1 | [359](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L359) | — | — | Desconhecido |
| `eval:lajes-soundscape` | fast, audio | 2 | [359](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L359) | — | — | Desconhecido |
| `eval:lajes-spatial` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-spawn-space` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-vertical` | fast | 1 | — | — | — | Desconhecido |
| `eval:lajes-visual` | fast | 1 | [359](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L359) | — | — | Desconhecido |
| `eval:landing-impact` | — | 0 | [980](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L980) | 19.885 | 10 | Desconhecido |
| `eval:landmark` | — | 0 | — | — | — | Desconhecido |
| `eval:launchrace` | fast | 1 | — | — | — | Desconhecido |
| `eval:launchwatchdog` | fast | 1 | — | — | — | Desconhecido |
| `eval:legal` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:lixo` | fast | 1 | [252](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L252) | — | — | [run 42601497503](https://github.com/corosolto/client/actions/runs/42601497503) · 2026-11-09 · pr-fast |
| `eval:loadingwall` | — | 0 | — | — | — | Desconhecido |
| `eval:lobbyarmamao` | — | 0 | — | — | — | Desconhecido |
| `eval:login-prompt` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:loja-h` | — | 0 | — | — | — | Desconhecido |
| `eval:look` | — | 0 | — | — | — | Desconhecido |
| `eval:lookbinding` | — | 0 | [990](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L990) | — | — | Desconhecido |
| `eval:manga-tampa` | — | 0 | — | — | — | Desconhecido |
| `eval:mansao` | fast | 1 | — | — | — | Desconhecido |
| `eval:mansao-garden` | — | 0 | — | — | — | Desconhecido |
| `eval:mansao-ocean` | — | 0 | — | — | — | Desconhecido |
| `eval:mansao-water` | — | 0 | — | — | — | Desconhecido |
| `eval:mantle` | — | 0 | — | — | — | Desconhecido |
| `eval:mantle-fluidez` | — | 0 | [980](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L980) | 11.04 | 10 | Desconhecido |
| `eval:mantle-mutants` | — | 0 | — | — | — | Desconhecido |
| `eval:mantle-network` | — | 0 | [980](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L980) | 12.751 | 10 | Desconhecido |
| `eval:map-evidence` | — | 0 | — | — | — | Desconhecido |
| `eval:map-fauna-curated` | — | 0 | [356](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L356) | — | — | [run 41584802425](https://github.com/corosolto/client/actions/runs/41584802425) · 2026-11-03 · pr-fast |
| `eval:map-fauna-curated:runtime` | — | 0 | — | — | — | Desconhecido |
| `eval:map-local-fabrication` | fast, maps | 2 | — | — | — | Desconhecido |
| `eval:map-local-floor-finish` | fast, maps | 2 | — | — | — | Desconhecido |
| `eval:map-material-finish` | fast, deploy | 2 | [1033](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1033) | 113.913 | 10 | Desconhecido |
| `eval:map-new` | — | 0 | — | — | — | Desconhecido |
| `eval:map-sampler` | fast | 1 | — | — | — | Desconhecido |
| `eval:map-source` | — | 0 | — | — | — | Desconhecido |
| `eval:map-surface-allocation` | fast, maps | 2 | — | — | — | Desconhecido |
| `eval:map-surface-upgrade` | fast | 1 | — | — | — | Desconhecido |
| `eval:map-texture-upgrade` | fast | 1 | — | — | — | Desconhecido |
| `eval:mapa-sp-pos-mp` | fast, maps | 2 | — | — | — | Desconhecido |
| `eval:mapanovo` | — | 0 | — | — | — | Desconhecido |
| `eval:mapas-paginas` | — | 0 | — | — | — | Desconhecido |
| `eval:mapasobdemanda` | fast, maps | 2 | — | — | — | Desconhecido |
| `eval:mapasparados` | fast, deploy, maps | 3 | — | — | — | Desconhecido |
| `eval:mapcontrato` | fast, maps | 2 | [278](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L278) | — | — | [run 41259804070](https://github.com/corosolto/client/actions/runs/41259804070) · 2026-11-01 · pr-fast |
| `eval:mapid` | fast, maps | 2 | — | — | — | Desconhecido |
| `eval:mapjson` | fast, maps | 2 | [188](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L188) | — | — | Desconhecido |
| `eval:mapjsonboot` | — | 0 | [188](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L188) | — | — | Desconhecido |
| `eval:mappreview` | fast | 1 | [359](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L359) | — | — | Desconhecido |
| `eval:mappreview:browser` | — | 0 | — | — | — | Desconhecido |
| `eval:maprotate` | fast, maps | 2 | — | — | — | Desconhecido |
| `eval:maptex` | — | 0 | — | — | — | Desconhecido |
| `eval:mapview` | — | 0 | — | — | — | Desconhecido |
| `eval:maqfraca` | fast | 1 | — | — | — | Desconhecido |
| `eval:mat` | — | 0 | — | — | — | Desconhecido |
| `eval:match-pickups` | fast, deploy | 2 | [1022](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1022) | 55.922 | 10 | Desconhecido |
| `eval:matchoptions` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:medianet` | fast, deploy, core | 3 | — | — | — | Desconhecido |
| `eval:melee-vm` | — | 0 | [843](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L843) | — | — | [run 42933419339](https://github.com/corosolto/client/actions/runs/42933419339) · 2026-11-11 · pr-fast |
| `eval:menumusicreview` | fast, audio | 2 | — | — | — | Desconhecido |
| `eval:menuprops` | — | 0 | [158](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L158) | — | — | Desconhecido |
| `eval:menuwallboot` | — | 0 | — | — | — | Desconhecido |
| `eval:mergequeue` | fast | 1 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:meshoptvm` | fast, vm | 2 | — | — | — | Desconhecido |
| `eval:mira-alinhada` | — | 0 | — | — | — | Desconhecido |
| `eval:mira-public` | — | 0 | — | — | — | Desconhecido |
| `eval:mitico` | — | 0 | — | — | — | Desconhecido |
| `eval:miticos-lobisomem` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:mode-announcements` | fast | 1 | [969](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L969) | 1.365 | 10 | Desconhecido |
| `eval:modgraph` | fast, deploy, core | 3 | [191](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L191) | — | — | Desconhecido |
| `eval:modoarmamp` | fast | 1 | — | — | — | Desconhecido |
| `eval:morteestavel` | — | 0 | — | — | — | Desconhecido |
| `eval:motoca-visual` | — | 0 | — | — | — | Desconhecido |
| `eval:movimento` | fast | 1 | — | — | — | Desconhecido |
| `eval:movimento-fluidez` | fast, deploy | 2 | [806](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L806), [980](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L980) | 4.528 | 20 | Desconhecido |
| `eval:mp-cor-lado` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:mp-paridade` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:mp-proximo` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:mp-rotulo-lado` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:mp-tracer-origin` | deploy, network | 2 | — | — | — | Desconhecido |
| `eval:mp-voz-personagem` | — | 0 | — | — | — | Desconhecido |
| `eval:mpRoomOptions` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:mprecuo` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:mutantes-anunciados` | fast, deploy, core | 3 | — | — | — | Desconhecido |
| `eval:mutate` | — | 0 | — | — | — | Desconhecido |
| `eval:mutcega` | fast, deploy, core | 3 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:net-flash-disable` | fast, deploy, network | 3 | [1022](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1022) | 8.575 | 10 | Desconhecido |
| `eval:netcode` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:netcodec-v8` | — | 0 | — | — | — | Desconhecido |
| `eval:netcodecbin` | fast, network | 2 | [148](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L148) | — | — | Desconhecido |
| `eval:netrate` | — | 0 | [145](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L145) | — | — | [run 42579690240](https://github.com/corosolto/client/actions/runs/42579690240) · 2026-11-09 · pr-fast |
| `eval:nick` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:nick32-cards` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:nick32-layout` | — | 0 | — | — | — | Desconhecido |
| `eval:noescolha` | fast | 1 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:normal-only-fit-equivalence` | fast, deploy, vm | 3 | [1058](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1058) | 0.208 | 10 | Desconhecido |
| `eval:nosgemeos` | deploy, network | 2 | — | — | — | Desconhecido |
| `eval:objective-codec-contract` | fast | 1 | [922](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L922) | 0.605 | 10 | Desconhecido |
| `eval:obras` | fast | 1 | — | — | — | Desconhecido |
| `eval:obras-browser` | — | 0 | — | — | — | Desconhecido |
| `eval:occluders` | — | 0 | — | — | — | Desconhecido |
| `eval:ociosoteto` | fast | 1 | — | — | — | Desconhecido |
| `eval:og` | — | 0 | — | — | — | Desconhecido |
| `eval:ombro` | fast | 1 | — | — | — | Desconhecido |
| `eval:online` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:operacao-boarding` | fast | 1 | [922](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L922) | 19.466 | 10 | Desconhecido |
| `eval:operacao-clock` | fast | 1 | [922](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L922) | 25.965 | 10 | Desconhecido |
| `eval:operacao-duration` | fast | 1 | [922](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L922) | 1.768 | 10 | Desconhecido |
| `eval:operacao-flavio` | fast | 1 | — | — | — | Desconhecido |
| `eval:operacao-flavio-collider` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio-collider-1` | — | 0 | [549](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L549) | 17.904 | 10 | Desconhecido |
| `eval:operacao-flavio-collider-2` | — | 0 | [725](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L725) | 16.041 | 10 | Desconhecido |
| `eval:operacao-flavio-collider-3` | — | 0 | [775](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L775) | 19.236 | 10 | Desconhecido |
| `eval:operacao-flavio-collider-4` | — | 0 | [652](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L652) | 16.813 | 10 | Desconhecido |
| `eval:operacao-flavio-comportamento` | — | 0 | [947](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L947) | 129.412 | 10 | Desconhecido |
| `eval:operacao-flavio-core` | — | 0 | [922](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L922) | 1.64 | 10 | Desconhecido |
| `eval:operacao-flavio-cover` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio-defense` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio-doors` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio-escolta` | — | 0 | [900](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L900) | 213.489 | 10 | Desconhecido |
| `eval:operacao-flavio-formation` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio-integracao` | — | 0 | [911](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L911) | 87.106 | 10 | Desconhecido |
| `eval:operacao-flavio-menu` | — | 0 | [969](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L969) | 0.243 | 10 | Desconhecido |
| `eval:operacao-flavio-online` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio-pernas` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio-pickup` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio-roles` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio-room-form` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio-vaga` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio-vip-jogador` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio:browser` | — | 0 | — | — | — | Desconhecido |
| `eval:operacao-flavio:browser-gate` | deploy, browser | 2 | — | — | — | Desconhecido |
| `eval:operacao-npc` | fast | 1 | [922](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L922) | 12.258 | 10 | Desconhecido |
| `eval:operacao-online` | — | 0 | [958](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L958) | 90.226 | 10 | Desconhecido |
| `eval:operacao-reset` | fast | 1 | [922](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L922) | 34.332 | 10 | Desconhecido |
| `eval:origmaps` | — | 0 | — | — | — | Desconhecido |
| `eval:packpublish` | fast | 1 | [227](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L227) | — | — | Desconhecido |
| `eval:parque` | fast | 1 | — | — | — | Desconhecido |
| `eval:parque-browser` | — | 0 | — | — | — | Desconhecido |
| `eval:parquecanopy` | fast | 1 | — | — | — | Desconhecido |
| `eval:parquemadureira` | — | 0 | — | — | — | Desconhecido |
| `eval:parquevida` | fast | 1 | — | — | — | Desconhecido |
| `eval:parquewheel` | fast | 1 | — | — | — | Desconhecido |
| `eval:passe` | fast | 1 | [304](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L304) | — | — | Desconhecido |
| `eval:passe-debug` | — | 0 | — | — | — | Desconhecido |
| `eval:passe:browser` | — | 0 | — | — | — | Desconhecido |
| `eval:passosim` | fast | 1 | — | — | — | Desconhecido |
| `eval:pause` | fast | 1 | — | — | — | Desconhecido |
| `eval:pegada` | fast | 1 | — | — | — | Desconhecido |
| `eval:penetration` | — | 0 | — | — | — | Desconhecido |
| `eval:penetration-geometry` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:penitenciaria` | fast | 1 | — | — | — | Desconhecido |
| `eval:penitenciariafacade` | fast | 1 | — | — | — | Desconhecido |
| `eval:penitenciariapickup` | fast | 1 | — | — | — | Desconhecido |
| `eval:penitenciariavida` | fast | 1 | — | — | — | Desconhecido |
| `eval:perfcampo` | fast | 1 | — | — | — | Desconhecido |
| `eval:perfil-abas` | — | 0 | — | — | — | Desconhecido |
| `eval:perfilmobile` | fast | 1 | — | — | — | Desconhecido |
| `eval:perfilmobile:browser` | — | 0 | — | — | — | Desconhecido |
| `eval:personagem-escolhido` | fast | 1 | — | — | — | Desconhecido |
| `eval:pesos-braco-perna` | fast | 1 | [379](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L379) | — | — | Desconhecido |
| `eval:pichacao-parede` | fast | 1 | [340](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L340) | — | — | Desconhecido |
| `eval:pickuparma` | fast | 1 | — | — | — | Desconhecido |
| `eval:pilot-grip` | — | 0 | — | — | — | Desconhecido |
| `eval:pilot-system` | — | 0 | — | — | — | Desconhecido |
| `eval:pintura-fabrica` | fast | 1 | — | — | — | Desconhecido |
| `eval:piscina-graffiti-batch` | fast | 1 | [1022](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1022) | 42.308 | 10 | Desconhecido |
| `eval:piscina-trim` | fast, deploy, maps | 3 | — | — | — | Desconhecido |
| `eval:pistolacadencia` | fast | 1 | — | — | — | Desconhecido |
| `eval:placaramigo` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:pool-lado` | fast | 1 | — | — | — | Desconhecido |
| `eval:portalembed` | fast | 1 | [270](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L270) | — | — | Desconhecido |
| `eval:portaogatilho` | fast, deploy, core | 3 | [118](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L118) | — | — | [run 42686734039](https://github.com/corosolto/client/actions/runs/42686734039) · 2026-11-09 · pr-fast |
| `eval:portaointeiro` | fast, deploy, core | 3 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:porte-braco:browser` | — | 0 | — | — | — | Desconhecido |
| `eval:pos-alvo` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:pos-cena` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:posters` | fast, deploy, core | 3 | — | — | — | Desconhecido |
| `eval:posto-board-support` | fast, deploy, vm | 3 | [806](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L806) | 4.212 | 10 | Desconhecido |
| `eval:postura` | fast | 1 | — | — | — | Desconhecido |
| `eval:preload` | fast, deploy | 2 | [185](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L185) | — | — | Desconhecido |
| `eval:presenca-conta` | — | 0 | — | — | — | Desconhecido |
| `eval:preview-grip-phase` | fast, deploy, vm | 3 | [806](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L806) | 8.742 | 10 | Desconhecido |
| `eval:privacy` | fast, network | 2 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:prodcrash` | fast | 1 | — | — | — | Desconhecido |
| `eval:profile-character` | — | 0 | — | — | — | Desconhecido |
| `eval:prop-graffiti-wall` | fast | 1 | — | — | — | Desconhecido |
| `eval:props-acervo` | — | 0 | — | — | — | Desconhecido |
| `eval:propsuv1` | — | 0 | — | — | — | Desconhecido |
| `eval:prune` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:pwa-install` | — | 0 | — | — | — | Desconhecido |
| `eval:qamobile` | fast | 1 | — | — | — | Desconhecido |
| `eval:qualadapt` | fast | 1 | — | — | — | Desconhecido |
| `eval:qualmapas` | fast | 1 | — | — | — | Desconhecido |
| `eval:ranking-home-status` | fast, deploy, ui | 3 | — | — | — | Desconhecido |
| `eval:ranking-home-status:mutants` | — | 0 | — | — | — | Desconhecido |
| `eval:ranking-presentation` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:ratchet` | — | 0 | — | — | — | Desconhecido |
| `eval:recoil-contract` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:rede3p` | fast | 1 | [148](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L148) | — | — | Desconhecido |
| `eval:redesign` | fast, deploy, ui | 3 | — | — | — | Desconhecido |
| `eval:regen` | fast | 1 | — | — | — | Desconhecido |
| `eval:release` | fast | 1 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:remotos3p` | — | 0 | — | — | — | Desconhecido |
| `eval:replaycam` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:respawn-dom` | — | 0 | — | — | — | Desconhecido |
| `eval:resultado-arte` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:retratohero` | fast, ui | 2 | [218](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L218) | — | — | Desconhecido |
| `eval:rig-census` | fast | 1 | [376](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L376) | — | — | Desconhecido |
| `eval:rigmaos` | fast | 1 | [221](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L221) | — | — | Desconhecido |
| `eval:roster-skins` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:rotas` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:rotas-browser` | — | 0 | — | — | — | Desconhecido |
| `eval:roundmunicao` | fast | 1 | — | — | — | Desconhecido |
| `eval:screenquery` | fast, deploy, ui | 3 | — | — | — | Desconhecido |
| `eval:screenquery:browser` | — | 0 | — | — | — | Desconhecido |
| `eval:scrollarma` | fast | 1 | — | — | — | Desconhecido |
| `eval:select` | — | 0 | — | — | — | commit d10367f4729 2026-11-09 fix(animacoes): restaura o idle atual de mandrake, pagodeiro (veto eval:select) |
| `eval:select:mutate` | — | 0 | — | — | — | Desconhecido |
| `eval:seo` | — | 0 | — | — | — | Desconhecido |
| `eval:seo:mutate` | — | 0 | — | — | — | Desconhecido |
| `eval:sertao` | fast | 1 | [363](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L363) | — | — | Desconhecido |
| `eval:sertao-contrast` | — | 0 | — | — | — | Desconhecido |
| `eval:sertao-distant-birds` | fast | 1 | — | — | — | Desconhecido |
| `eval:sertao-fauna` | fast | 1 | — | — | — | Desconhecido |
| `eval:sertao-flora` | — | 0 | — | — | — | Desconhecido |
| `eval:sertao-horizon` | fast | 1 | — | — | — | Desconhecido |
| `eval:sertao-integration` | fast | 1 | [366](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L366) | — | — | Desconhecido |
| `eval:sertao-interiors` | fast | 1 | — | — | — | Desconhecido |
| `eval:sertao-livestock` | fast | 1 | [365](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L365) | — | — | Desconhecido |
| `eval:sertao-livestock-runtime` | — | 0 | — | — | — | Desconhecido |
| `eval:sertao-occlusion` | fast | 1 | — | — | — | Desconhecido |
| `eval:sertao-sky-lifecycle` | fast | 1 | [367](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L367) | — | — | Desconhecido |
| `eval:sertao-spatial` | fast | 1 | — | — | — | Desconhecido |
| `eval:sertao-wagon` | fast | 1 | — | — | — | Desconhecido |
| `eval:serve` | — | 0 | — | — | — | Desconhecido |
| `eval:servertraffic` | fast | 1 | — | — | — | Desconhecido |
| `eval:shaderbudget` | fast, deploy | 2 | [382](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L382) | — | — | Desconhecido |
| `eval:shaderlog` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:shared-shot` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:shareorigin` | fast | 1 | — | — | — | Desconhecido |
| `eval:shot-brasilia-quality` | fast | 1 | — | — | — | Desconhecido |
| `eval:shot-final-pose` | fast, deploy | 2 | [1058](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1058) | 6.663 | 10 | Desconhecido |
| `eval:shot-map-contract` | fast | 1 | — | — | — | Desconhecido |
| `eval:shot-occlusion` | fast | 1 | — | — | — | Desconhecido |
| `eval:shot-quality-inventory` | fast | 1 | — | — | — | Desconhecido |
| `eval:shot-visible-surface` | fast | 1 | — | — | — | Desconhecido |
| `eval:simclock` | fast | 1 | — | — | — | Desconhecido |
| `eval:site` | — | 0 | — | — | — | Desconhecido |
| `eval:site-catalog` | — | 0 | — | — | — | Desconhecido |
| `eval:sitemap` | — | 0 | — | — | — | Desconhecido |
| `eval:sitemap-higiene` | — | 0 | [388](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L388) | — | — | Desconhecido |
| `eval:sitemap-paginacao` | — | 0 | [385](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L385) | — | — | Desconhecido |
| `eval:skin-cobertura` | — | 0 | — | — | — | Desconhecido |
| `eval:skin-profile-flow` | fast, deploy, vm | 3 | [1058](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1058) | 8.443 | 10 | Desconhecido |
| `eval:skins` | — | 0 | — | — | — | Desconhecido |
| `eval:skylife` | fast | 1 | — | — | — | Desconhecido |
| `eval:slice-abilities` | — | 0 | — | — | — | Desconhecido |
| `eval:smoke` | fast | 1 | — | — | — | Desconhecido |
| `eval:smoke-network` | — | 0 | [142](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L142) | — | — | Desconhecido |
| `eval:social-boot-guest` | deploy, ui, network | 3 | — | — | — | Desconhecido |
| `eval:social-profile` | — | 0 | — | — | — | Desconhecido |
| `eval:social-profile-route` | — | 0 | — | — | — | Desconhecido |
| `eval:social-serve` | — | 0 | — | — | — | Desconhecido |
| `eval:softparticles` | — | 0 | — | — | — | Desconhecido |
| `eval:sonda` | fast, deploy, core | 3 | — | — | — | Desconhecido |
| `eval:sondafilho` | fast, deploy, core | 3 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:soundscape-contract` | — | 0 | [1126](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1126) | — | — | [run 42580952308](https://github.com/corosolto/client/actions/runs/42580952308) · 2026-11-09 · pr-fast |
| `eval:spawn` | fast | 1 | — | — | — | Desconhecido |
| `eval:spawnface` | — | 0 | — | — | — | Desconhecido |
| `eval:ssr` | — | 0 | — | — | — | Desconhecido |
| `eval:studiochar` | fast | 1 | [224](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L224) | — | — | Desconhecido |
| `eval:studiochar:browser` | — | 0 | — | — | — | Desconhecido |
| `eval:studiopack` | — | 0 | [154](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L154) | — | — | Desconhecido |
| `eval:submitguard` | — | 0 | — | — | — | Desconhecido |
| `eval:switchteam` | fast | 1 | — | — | — | Desconhecido |
| `eval:tags` | — | 0 | — | — | — | Desconhecido |
| `eval:telemetria-coorte` | fast, network | 2 | — | — | — | Desconhecido |
| `eval:telemetrytransport` | — | 0 | — | — | — | Desconhecido |
| `eval:texel` | — | 0 | — | — | — | Desconhecido |
| `eval:texture-quality-sampler` | fast | 1 | — | — | — | Desconhecido |
| `eval:tiro-mp` | — | 0 | — | — | — | Desconhecido |
| `eval:toquecontroles` | fast | 1 | — | — | — | [run 42923179461](https://github.com/corosolto/client/actions/runs/42923179461) · 2026-11-10 · portao-browser |
| `eval:tp-cosmetic-source` | fast, deploy, vm | 3 | [750](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L750) | 116.916 | 10 | Desconhecido |
| `eval:tp-drip-source` | fast, deploy, vm | 3 | [750](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L750) | 64.338 | 10 | Desconhecido |
| `eval:tp-glove-manifest` | — | 0 | — | — | — | Desconhecido |
| `eval:tp-glove-origin` | fast, deploy, vm | 3 | [750](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L750) | 193.444 | 10 | Desconhecido |
| `eval:tp-identity` | fast, deploy, vm | 3 | [677](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L677) | 329.836 | 10 | Desconhecido |
| `eval:tp-world-contract` | fast, deploy, vm | 3 | [1058](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1058) | 8.439 | 10 | Desconhecido |
| `eval:tpanim3p` | fast, vm | 2 | — | — | — | Desconhecido |
| `eval:tpbackpedal` | fast, deploy, vm | 3 | — | — | — | [run 41335610690](https://github.com/corosolto/client/actions/runs/41335610690) · 2026-11-01 · pr-fast |
| `eval:tphandownership` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:tpjumpownership` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:tplocalshot` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:tprajada` | fast, vm | 2 | — | — | — | Desconhecido |
| `eval:tpreloadpaired` | — | 0 | [969](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L969) | 19.401 | 10 | Desconhecido |
| `eval:tracer3p` | fast, vm | 2 | — | — | — | Desconhecido |
| `eval:transport-stream` | fast, deploy, network | 3 | [176](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L176) | — | — | Desconhecido |
| `eval:treta-classic` | — | 0 | — | — | — | Desconhecido |
| `eval:treta-coins` | — | 0 | [209](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L209) | — | — | Desconhecido |
| `eval:treta-equip-route` | deploy, ui | 2 | — | — | — | Desconhecido |
| `eval:treta-eyewear` | deploy, ui | 2 | — | — | — | Desconhecido |
| `eval:treta-fila` | — | 0 | [206](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L206) | — | — | Desconhecido |
| `eval:treta-manifest-ready` | — | 0 | [212](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L212) | — | — | Desconhecido |
| `eval:treta-nomes` | — | 0 | [239](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L239) | — | — | Desconhecido |
| `eval:treta-rewards` | — | 0 | — | — | — | Desconhecido |
| `eval:treta-skins` | — | 0 | — | — | — | Desconhecido |
| `eval:treta-video` | — | 0 | [373](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L373) | — | — | Desconhecido |
| `eval:treta-video-hover` | — | 0 | — | — | — | Desconhecido |
| `eval:treta-vitrine` | — | 0 | — | — | — | Desconhecido |
| `eval:troca-personagem` | fast | 1 | — | — | — | Desconhecido |
| `eval:trocaarmamp` | fast | 1 | — | — | — | Desconhecido |
| `eval:ui` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-chat` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:ui-v3` | fast, ui | 2 | — | — | — | Desconhecido |
| `eval:ui-v3:browser` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-v3:carregamento` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-v3:hud` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-v3:lobby` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-v3:lobby-flavio` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-v3:lobby-flavio:gate` | deploy, browser | 2 | — | — | — | Desconhecido |
| `eval:ui-v3:loja` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-v3:modos` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-v3:perfil` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-v3:resultado` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-v3:servidores` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-v3:social` | — | 0 | — | — | — | Desconhecido |
| `eval:ui-v3:splash` | — | 0 | — | — | — | Desconhecido |
| `eval:unique-player` | — | 0 | — | — | — | Desconhecido |
| `eval:upa-mint` | fast | 1 | — | — | — | Desconhecido |
| `eval:upa-return` | fast | 1 | — | — | — | Desconhecido |
| `eval:upa-structure` | fast | 1 | — | — | — | Desconhecido |
| `eval:urban-catalog-coverage` | — | 0 | — | — | — | Desconhecido |
| `eval:urban-catalog-fit` | — | 0 | — | — | — | Desconhecido |
| `eval:urlassinada` | fast | 1 | [132](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L132) | — | — | Desconhecido |
| `eval:uuid` | — | 0 | [203](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L203) | — | — | Desconhecido |
| `eval:velhooeste` | fast | 1 | [364](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L364) | — | — | Desconhecido |
| `eval:vercelignore` | — | 0 | [255](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L255) | — | — | Desconhecido |
| `eval:versaoorigem` | fast | 1 | [182](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L182) | — | — | [run 41369581036](https://github.com/corosolto/client/actions/runs/41369581036) · 2026-11-02 · pr-fast |
| `eval:visual-map-contracts` | fast, deploy | 2 | [1080](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L1080) | 61.931 | 10 | Desconhecido |
| `eval:vm` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-ads` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-attach` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-attach-legado` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-autorado-vivo` | — | 0 | — | — | — | [run 42543741896](https://github.com/corosolto/client/actions/runs/42543741896) · 2026-11-09 · portao-browser |
| `eval:vm-bancada` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-cache` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-camera` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-camera-modes` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-carregador` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-carregador-repete` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-catalog` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-ciclo` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-cobertura` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-consistencia` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-dmr-assets` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-dmr-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-dmr-tools` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-enquadramento-idle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-enquadramento-placar` | fast, vm | 2 | — | — | — | Desconhecido |
| `eval:vm-foundation` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-frame` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-funil-luva` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-identity` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-launch` | fast, vm | 2 | [846](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L846) | — | — | Desconhecido |
| `eval:vm-lmg-final` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-lmg-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-manga-oca` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-manga-tela` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-manga-tela-fabrica` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-maos` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-maos-armas` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-maos-armas-catalogo` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-maos-mobile-desktop` | — | 0 | — | — | — | [run 42543741896](https://github.com/corosolto/client/actions/runs/42543741896) · 2026-11-09 · portao-browser |
| `eval:vm-maos-time` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-mira` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-mira-golden` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-mira-janela` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-moving-shoulder` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-moving-target` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-moving-third` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-orientacao` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-p90-final` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-p90-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-parallax` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-parallax-far` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-pegada-k` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-pente-na-mao` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-pistol-deagle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-pistol-deagle-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-pistol-pt38` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-pistol-pt38-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-pistol-revolver` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-pistol-revolver-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-pistola-ref` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-placar` | fast, vm | 2 | [859](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L859) | — | — | [run 41998507926](https://github.com/corosolto/client/actions/runs/41998507926) · 2026-11-05 · pr-fast |
| `eval:vm-precision-assets` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-precision-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-precision-tools` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-precision-visual` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-presence` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:vm-recoil-tracking` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rede` | — | 0 | [267](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L267) | — | — | Desconhecido |
| `eval:vm-reguas` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-akm` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-akm-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-awp` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-awp-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-carbine` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-carbine-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-famas` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-famas-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-g3` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-g3-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-m4` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-m4-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-m400` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-m400-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-m92` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-m92-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-md97` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-md97-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-scar` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-scar-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-tavor` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rifle-tavor-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-rig` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-serving` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-serving-config` | deploy, vm | 2 | — | — | — | Desconhecido |
| `eval:vm-serving-prod` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-shotgun-final` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-shotgun-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-smg-mp5` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-smg-mp5-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-smg-uzi` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-smg-uzi-lifecycle` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-target-tracking` | — | 0 | — | — | — | Desconhecido |
| `eval:vm-teto` | fast, vm | 2 | — | — | — | Desconhecido |
| `eval:vm-troca-sem-legado` | deploy, browser | 2 | — | — | — | Desconhecido |
| `eval:vminspect` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:vmlabhud` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:vmrecoil` | — | 0 | — | — | — | Desconhecido |
| `eval:weapon-matrix` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:weapon-passe` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:weapon-preview-video` | — | 0 | — | — | — | Desconhecido |
| `eval:weapon-profiles` | fast, deploy, vm | 3 | — | — | — | Desconhecido |
| `eval:weapon-skin-body` | — | 0 | — | — | — | Desconhecido |
| `eval:webgl` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:webglguard` | fast, deploy | 2 | — | — | — | Desconhecido |
| `eval:wfcheckout` | fast, deploy, core | 3 | [136](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L136) | — | — | Desconhecido |
| `eval:wfconcurrency` | fast, deploy, core | 3 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:wflocal` | fast, deploy, core | 3 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:wfpurge` | fast | 1 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:wfsecret` | fast, deploy, core | 3 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:wftimeout` | fast, deploy, core | 3 | [127](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L127) | — | — | Desconhecido |
| `eval:wind` | — | 0 | — | — | — | Desconhecido |
| `eval:workflowguards` | fast, deploy, core | 3 | [294](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L294) | — | — | Desconhecido |
| `eval:xpixel` | fast | 1 | [233](https://github.com/corosolto/client/blob/b856a6f4c250f761b4754f628f4208c99a0be12c/.github/workflows/ci.yml#L233) | — | — | Desconhecido |


## Órfãos sem evidência de execução (320)

| Alias | Alias | Alias | Alias |
| --- | --- | --- | --- |
| `eval:account-modal` | `eval:ads1p-linha` | `eval:akmangagpu` | `eval:amazonia-8x8`
| `eval:amazonia-rota` | `eval:ambience` | `eval:ambience-registry` | `eval:arma-orientacao`
| `eval:armas` | `eval:asset-integrity` | `eval:atacadao-browser` | `eval:atacadao-browser:compare`
| `eval:audio-pack-character-voice` | `eval:audiounlock` | `eval:authored-capture` | `eval:authored-draw-timing`
| `eval:authored-game-ctx` | `eval:authored-transition` | `eval:authored-vm` | `eval:boot`
| `eval:bot-moving-loops` | `eval:bots` | `eval:bots-perf:browser` | `eval:build`
| `eval:cabeca-malha` | `eval:camera-grip` | `eval:campinho-browser` | `eval:capturecontroles`
| `eval:cena` | `eval:cfparidade` | `eval:char-thumbnail` | `eval:character-game-evidence`
| `eval:character-normal-weld` | `eval:character-voice` | `eval:charhard` | `eval:charpbr`
| `eval:charplastico` | `eval:charvideoframe` | `eval:chat-mp` | `eval:cinematic-ui`
| `eval:cla-ssr` | `eval:client-snapshot-negotiation` | `eval:client-ticket-fallback` | `eval:community-header`
| `eval:compartilhar-browser` | `eval:construtor-input` | `eval:contagem` | `eval:corrego-ponte`
| `eval:cs16` | `eval:cspwasm` | `eval:ctrlw` | `eval:deathcam`
| `eval:devport` | `eval:entrada` | `eval:escadao-browser` | `eval:escadao-contract`
| `eval:escadao-facade` | `eval:escadao-menu` | `eval:escadao-preview` | `eval:escadao-ring`
| `eval:escadao-rota` | `eval:escadao-runtime` | `eval:escala-casario` | `eval:escala-favela`
| `eval:eyewear-fit` | `eval:faca-porte` | `eval:ferro-browser` | `eval:ferro-estrutura`
| `eval:funillobby` | `eval:geoheaders` | `eval:gltf-validator` | `eval:golden-barrel`
| `eval:golden-skin-selection` | `eval:goldsrc` | `eval:grafite-atual` | `eval:grafite-fiel`
| `eval:grafite-support-browser` | `eval:granada-porte` | `eval:granada-recarga-morte` | `eval:home-faq-maps`
| `eval:hub-about-links` | `eval:hub-factions` | `eval:hub-profile-links` | `eval:inspect-lado`
| `eval:invariants` | `eval:javaporcos:browser` | `eval:javaporcosaudio` | `eval:javaporcoscidadeacessivel`
| `eval:javaporcoscidadeinterface` | `eval:javaporcosdirecao` | `eval:javaporcosidentidade` | `eval:javaporcosintencao`
| `eval:javaporcosinteriores` | `eval:javaporcosintro` | `eval:javaporcosloading` | `eval:javaporcoslojas`
| `eval:javaporcosnetpersonagem` | `eval:javaporcospassada` | `eval:javaporcospasto` | `eval:javaporcosperf`
| `eval:javaporcosreal` | `eval:javaporcossim` | `eval:javaporcostresmapas` | `eval:javaporcoswall`
| `eval:jsonld` | `eval:kick` | `eval:lajes-browser` | `eval:lajes-raycast`
| `eval:landmark` | `eval:loadingwall` | `eval:lobbyarmamao` | `eval:loja-h`
| `eval:look` | `eval:manga-tampa` | `eval:mansao-garden` | `eval:mansao-ocean`
| `eval:mansao-water` | `eval:mantle` | `eval:mantle-mutants` | `eval:map-evidence`
| `eval:map-fauna-curated:runtime` | `eval:map-new` | `eval:map-source` | `eval:mapanovo`
| `eval:mapas-paginas` | `eval:mappreview:browser` | `eval:maptex` | `eval:mapview`
| `eval:mat` | `eval:menuwallboot` | `eval:mira-alinhada` | `eval:mira-public`
| `eval:mitico` | `eval:morteestavel` | `eval:motoca-visual` | `eval:mp-voz-personagem`
| `eval:mutate` | `eval:netcodec-v8` | `eval:nick32-layout` | `eval:obras-browser`
| `eval:occluders` | `eval:og` | `eval:operacao-flavio-collider` | `eval:operacao-flavio-cover`
| `eval:operacao-flavio-defense` | `eval:operacao-flavio-doors` | `eval:operacao-flavio-formation` | `eval:operacao-flavio-online`
| `eval:operacao-flavio-pernas` | `eval:operacao-flavio-pickup` | `eval:operacao-flavio-roles` | `eval:operacao-flavio-room-form`
| `eval:operacao-flavio-vaga` | `eval:operacao-flavio-vip-jogador` | `eval:operacao-flavio:browser` | `eval:origmaps`
| `eval:parque-browser` | `eval:parquemadureira` | `eval:passe-debug` | `eval:passe:browser`
| `eval:penetration` | `eval:perfil-abas` | `eval:perfilmobile:browser` | `eval:pilot-grip`
| `eval:pilot-system` | `eval:porte-braco:browser` | `eval:presenca-conta` | `eval:profile-character`
| `eval:props-acervo` | `eval:propsuv1` | `eval:pwa-install` | `eval:ranking-home-status:mutants`
| `eval:ratchet` | `eval:remotos3p` | `eval:respawn-dom` | `eval:rotas-browser`
| `eval:screenquery:browser` | `eval:select` | `eval:select:mutate` | `eval:seo`
| `eval:seo:mutate` | `eval:sertao-contrast` | `eval:sertao-flora` | `eval:sertao-livestock-runtime`
| `eval:serve` | `eval:site` | `eval:site-catalog` | `eval:sitemap`
| `eval:skin-cobertura` | `eval:skins` | `eval:slice-abilities` | `eval:social-profile`
| `eval:social-profile-route` | `eval:social-serve` | `eval:softparticles` | `eval:spawnface`
| `eval:ssr` | `eval:studiochar:browser` | `eval:submitguard` | `eval:tags`
| `eval:telemetrytransport` | `eval:texel` | `eval:tiro-mp` | `eval:tp-glove-manifest`
| `eval:treta-classic` | `eval:treta-rewards` | `eval:treta-skins` | `eval:treta-video-hover`
| `eval:treta-vitrine` | `eval:ui` | `eval:ui-v3:browser` | `eval:ui-v3:carregamento`
| `eval:ui-v3:hud` | `eval:ui-v3:lobby` | `eval:ui-v3:lobby-flavio` | `eval:ui-v3:loja`
| `eval:ui-v3:modos` | `eval:ui-v3:perfil` | `eval:ui-v3:resultado` | `eval:ui-v3:servidores`
| `eval:ui-v3:social` | `eval:ui-v3:splash` | `eval:unique-player` | `eval:urban-catalog-coverage`
| `eval:urban-catalog-fit` | `eval:vm` | `eval:vm-ads` | `eval:vm-attach`
| `eval:vm-attach-legado` | `eval:vm-autorado-vivo` | `eval:vm-bancada` | `eval:vm-cache`
| `eval:vm-camera` | `eval:vm-camera-modes` | `eval:vm-carregador` | `eval:vm-carregador-repete`
| `eval:vm-catalog` | `eval:vm-ciclo` | `eval:vm-cobertura` | `eval:vm-consistencia`
| `eval:vm-dmr-assets` | `eval:vm-dmr-lifecycle` | `eval:vm-dmr-tools` | `eval:vm-enquadramento-idle`
| `eval:vm-foundation` | `eval:vm-frame` | `eval:vm-funil-luva` | `eval:vm-identity`
| `eval:vm-lmg-final` | `eval:vm-lmg-lifecycle` | `eval:vm-manga-oca` | `eval:vm-manga-tela`
| `eval:vm-manga-tela-fabrica` | `eval:vm-maos` | `eval:vm-maos-armas` | `eval:vm-maos-armas-catalogo`
| `eval:vm-maos-mobile-desktop` | `eval:vm-maos-time` | `eval:vm-mira` | `eval:vm-mira-golden`
| `eval:vm-mira-janela` | `eval:vm-moving-shoulder` | `eval:vm-moving-target` | `eval:vm-moving-third`
| `eval:vm-orientacao` | `eval:vm-p90-final` | `eval:vm-p90-lifecycle` | `eval:vm-parallax`
| `eval:vm-parallax-far` | `eval:vm-pegada-k` | `eval:vm-pente-na-mao` | `eval:vm-pistol-deagle`
| `eval:vm-pistol-deagle-lifecycle` | `eval:vm-pistol-pt38` | `eval:vm-pistol-pt38-lifecycle` | `eval:vm-pistol-revolver`
| `eval:vm-pistol-revolver-lifecycle` | `eval:vm-pistola-ref` | `eval:vm-precision-assets` | `eval:vm-precision-lifecycle`
| `eval:vm-precision-tools` | `eval:vm-precision-visual` | `eval:vm-recoil-tracking` | `eval:vm-reguas`
| `eval:vm-rifle-akm` | `eval:vm-rifle-akm-lifecycle` | `eval:vm-rifle-awp` | `eval:vm-rifle-awp-lifecycle`
| `eval:vm-rifle-carbine` | `eval:vm-rifle-carbine-lifecycle` | `eval:vm-rifle-famas` | `eval:vm-rifle-famas-lifecycle`
| `eval:vm-rifle-g3` | `eval:vm-rifle-g3-lifecycle` | `eval:vm-rifle-m4` | `eval:vm-rifle-m4-lifecycle`
| `eval:vm-rifle-m400` | `eval:vm-rifle-m400-lifecycle` | `eval:vm-rifle-m92` | `eval:vm-rifle-m92-lifecycle`
| `eval:vm-rifle-md97` | `eval:vm-rifle-md97-lifecycle` | `eval:vm-rifle-scar` | `eval:vm-rifle-scar-lifecycle`
| `eval:vm-rifle-tavor` | `eval:vm-rifle-tavor-lifecycle` | `eval:vm-rig` | `eval:vm-serving`
| `eval:vm-serving-prod` | `eval:vm-shotgun-final` | `eval:vm-shotgun-lifecycle` | `eval:vm-smg-mp5`
| `eval:vm-smg-mp5-lifecycle` | `eval:vm-smg-uzi` | `eval:vm-smg-uzi-lifecycle` | `eval:vm-target-tracking`
| `eval:vmrecoil` | `eval:weapon-preview-video` | `eval:weapon-skin-body` | `eval:wind`
