---
id: reguas
title: Catálogo dos scripts e réguas
sidebar_label: Catálogo de réguas
---

# Catálogo dos scripts e réguas

Gerado por `node tools/gen-reguas.mjs`. Edite as fontes, nunca esta página nem `tools/eval/registry.json`.

A classificação lê os jobs dos workflows (sem rótulos e comentários), as listas exportadas de `suites.mjs`, o `HOOK`, `ci-navegador.json`, hooks e `scripts/ci`. Segue chamadas entre scripts e o ciclo pre/post do npm. Uma citação por executor não prova que o passo mediu, passou ou é obrigatório.

Referências conservadoras vêm dos arquivos de texto versionados (incluindo docs, skills e testes) e dos arquivos novos não ignorados. Saídas deste catálogo, notas migradas e handoffs ficam fora da busca para não criarem uso circular. O registro inclui o snapshot de `progress/KNOWN-BUGS.md` com commit e SHA-256; ele é evidência histórica, não uma consulta ao estado atual do progress.

Precedência: cabeçalho documental → portão → captura → eval com chamada explícita de mutação → referência/ciclo npm → sem referência. `morto` significa candidato a investigação ou cabeçalho documental. Ausência de referência não autoriza apagar; mutantes precisam ser executados e o progress atual consultado antes de E4. `one-off` agrupa entradas manuais referenciadas e não comprova que sejam descartáveis.

{/* BEGIN:GERADO:registro_reguas */}

Scripts no package.json: **1143**. Comandos executáveis: **950**. Cabeçalhos documentais: **193**. Arquivos locais examinados: **3191**.

| Classe | Entradas |
|---|---:|
| portao-ci | 569 |
| regua-regra | 82 |
| captura | 25 |
| one-off | 259 |
| morto | 208 |

## Evals fora dos executores

**289** entradas. Esta lista é derivada dos executores atuais; não é lista de remoção.

| Script | Motivo para preservar ou investigar | Evidência |
|---|---|---|
| `eval:account-modal` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:76 |
| `eval:ads1p-linha` | Comando contém chamada explícita de mutação; preservar para revisão. | CHANGELOG.md:4696 |
| `eval:akmangagpu` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:80 |
| `eval:amazonia-8x8` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:808 |
| `eval:amazonia-rota` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:809 |
| `eval:ambience` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:809 |
| `eval:ambience-registry` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:809 |
| `eval:arma-orientacao` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:809 |
| `eval:asset-integrity` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:810 |
| `eval:atacadao-browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:810 |
| `eval:atacadao-browser:compare` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:810 |
| `eval:audio-pack-character-voice` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:100 |
| `eval:audiounlock` | Comando contém chamada explícita de mutação; preservar para revisão. | CHANGELOG.md:112 |
| `eval:authored-capture` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:115 |
| `eval:authored-draw-timing` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:116 |
| `eval:authored-game-ctx` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:117 |
| `eval:authored-transition` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:119 |
| `eval:authored-vm` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:120 |
| `eval:authored-weight` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/visual-consistency/PESO-1P.md:47 |
| `eval:baked-manifest` | Comando contém chamada explícita de mutação; preservar para revisão. | --mutante=sem-manifest |
| `eval:bot-moving-loops` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:132 |
| `eval:bots` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:136 |
| `eval:bots-perf:browser` | Comando contém chamada explícita de mutação; preservar para revisão. | CHANGELOG.md:132 |
| `eval:build` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:142 |
| `eval:camera-grip` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:145 |
| `eval:campinho-browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:147 |
| `eval:capturecontroles` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:153 |
| `eval:cena` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:154 |
| `eval:cfparidade` | Comando contém chamada explícita de mutação; preservar para revisão. | CHANGELOG.md:67 |
| `eval:char-thumbnail` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:159 |
| `eval:character-game-evidence` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:160 |
| `eval:character-normal-weld` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:162 |
| `eval:character-voice` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:165 |
| `eval:charhard` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:167 |
| `eval:charpbr` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:168 |
| `eval:charplastico` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:169 |
| `eval:chat-mp` | Referenciado fora dos executores catalogados; preservar. | CHANGELOG.md:6975 |
| `eval:chupa-support-contact` | Referenciado fora dos executores catalogados; preservar. | docs/reports/ART-002-CONTINUITY.md:103 |
| `eval:cinematic-ui` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:175 |
| `eval:community-header` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:181 |
| `eval:compartilhar-browser` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:184 |
| `eval:construtor-input` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:185 |
| `eval:contagem` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:186 |
| `eval:corrego-ponte` | Referenciado fora dos executores catalogados; preservar. | CHANGELOG.md:6772 |
| `eval:cs16` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:194 |
| `eval:cspwasm` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:195 |
| `eval:ctrlw` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:200 |
| `eval:deathcam` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:204 |
| `eval:devport` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:208 |
| `eval:escadao-browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:226 |
| `eval:escadao-contract` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:230 |
| `eval:escadao-facade` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:233 |
| `eval:escadao-menu` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:236 |
| `eval:escadao-preview` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:238 |
| `eval:escadao-ring` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:239 |
| `eval:escadao-rota` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:240 |
| `eval:escadao-runtime` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:241 |
| `eval:escala-casario` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:245 |
| `eval:escala-favela` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:246 |
| `eval:escala-lajes` | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. | Nenhuma referência encontrada |
| `eval:faca-porte` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:251 |
| `eval:ferro-browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:254 |
| `eval:ferro-estrutura` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:255 |
| `eval:funillobby` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:263 |
| `eval:ge-007-spawn` | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. | Nenhuma referência encontrada |
| `eval:geoheaders` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:267 |
| `eval:gltf-validator` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:270 |
| `eval:golden-barrel` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:271 |
| `eval:golden-skin-selection` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:272 |
| `eval:goldsrc` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:273 |
| `eval:grafite` | Referenciado fora dos executores catalogados; preservar. | .github/workflows/portao-browser.yml:9 |
| `eval:grafite-fiel` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:281 |
| `eval:grafite-support-browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:284 |
| `eval:granada-porte` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:287 |
| `eval:granada-recarga-morte` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:288 |
| `eval:home-faq-maps` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:291 |
| `eval:hub-about-links` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:292 |
| `eval:hub-factions` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:293 |
| `eval:hub-profile-links` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:296 |
| `eval:inspect-lado` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:299 |
| `eval:javaporcos:browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:303 |
| `eval:javaporcosaudio` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:304 |
| `eval:javaporcoscidadeacessivel` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:305 |
| `eval:javaporcoscidadeinterface` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:306 |
| `eval:javaporcosdirecao` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:307 |
| `eval:javaporcosidentidade` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:308 |
| `eval:javaporcosintencao` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:309 |
| `eval:javaporcosinteriores` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:310 |
| `eval:javaporcosintro` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:311 |
| `eval:javaporcosloading` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:312 |
| `eval:javaporcoslojas` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:313 |
| `eval:javaporcosnetpersonagem` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:314 |
| `eval:javaporcospassada` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:315 |
| `eval:javaporcospasto` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:316 |
| `eval:javaporcosperf` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:317 |
| `eval:javaporcosreal` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:318 |
| `eval:javaporcossim` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:319 |
| `eval:javaporcostresmapas` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:320 |
| `eval:javaporcoswall` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:321 |
| `eval:jsonld` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:322 |
| `eval:kick` | Referenciado fora dos executores catalogados; preservar. | CONTRIBUTING.md:162 |
| `eval:kit_leitura` | Referenciado fora dos executores catalogados; preservar. | docs/maps/kit-favela.md:71 |
| `eval:lajes-browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:331 |
| `eval:lajes-raycast` | Referenciado fora dos executores catalogados; preservar. | .github/workflows/ci.yml:440 |
| `eval:landmark` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:351 |
| `eval:loadingwall` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:356 |
| `eval:loja-h` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:359 |
| `eval:manga-tampa` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:362 |
| `eval:mansao-garden` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:364 |
| `eval:mansao-ocean` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:365 |
| `eval:mansao-water` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:366 |
| `eval:mantle` | Referenciado fora dos executores catalogados; preservar. | docs/ANIM-3P.md:101 |
| `eval:mantle-mutants` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:369 |
| `eval:map-evidence` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:371 |
| `eval:map-new` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:377 |
| `eval:map-source` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:379 |
| `eval:mapanovo` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:384 |
| `eval:mapas-paginas` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:385 |
| `eval:mappreview:browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:393 |
| `eval:maptex` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:395 |
| `eval:mapview` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:396 |
| `eval:mat` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:398 |
| `eval:menuwallboot` | Referenciado fora dos executores catalogados; preservar. | CHANGELOG.md:6046 |
| `eval:mira-alinhada` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:408 |
| `eval:mitico` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:410 |
| `eval:morteestavel` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:415 |
| `eval:motoca-visual` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:416 |
| `eval:mp-voz-personagem` | Comando contém chamada explícita de mutação; preservar para revisão. | CHANGELOG.md:113 |
| `eval:mutate` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:428 |
| `eval:navmesh:todos` | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. | Nenhuma referência encontrada |
| `eval:nick32-layout` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:437 |
| `eval:obras-browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:443 |
| `eval:occluders` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:444 |
| `eval:og` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:446 |
| `eval:operacao-flavio:browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:474 |
| `eval:origmaps` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:479 |
| `eval:parque-browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:482 |
| `eval:parquemadureira` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:484 |
| `eval:passe:browser` | Referenciado fora dos executores catalogados; preservar. | .github/workflows/portao-browser.yml:23 |
| `eval:penetration` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:493 |
| `eval:pilot-grip` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:507 |
| `eval:pilot-system` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:508 |
| `eval:porte-braco:browser` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/ANIM-3P.md:187 |
| `eval:presenca-conta` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:525 |
| `eval:profile-character` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:529 |
| `eval:props-acervo` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:531 |
| `eval:propsuv1` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:532 |
| `eval:pwa-install` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:534 |
| `eval:ranking-home-status:mutants` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:539 |
| `eval:ratchet` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:541 |
| `eval:render` | Referenciado fora dos executores catalogados; preservar. | .github/workflows/portao-browser.yml:483 |
| `eval:rotas-browser` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:556 |
| `eval:screenquery:browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:559 |
| `eval:select:mutate` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:562 |
| `eval:selectmount` | Referenciado fora dos executores catalogados; preservar. | tools/eval/baked-state-vetos.mjs:52 |
| `eval:seo` | Referenciado fora dos executores catalogados; preservar. | CHANGELOG.md:41 |
| `eval:sertao-contrast` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:566 |
| `eval:sertao-flora` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:569 |
| `eval:sitemap` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:594 |
| `eval:skin-cobertura` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:597 |
| `eval:skins` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:599 |
| `eval:slice-abilities` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:601 |
| `eval:social-profile` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:605 |
| `eval:social-profile-route` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:606 |
| `eval:social-serve` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:607 |
| `eval:softparticles` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:608 |
| `eval:spawnface` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:613 |
| `eval:ssr` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:614 |
| `eval:studiochar:browser` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:616 |
| `eval:submitguard` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:618 |
| `eval:tags` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:620 |
| `eval:telemetrytransport` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:622 |
| `eval:texel` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:623 |
| `eval:tiro-mp` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:625 |
| `eval:torso-template-cache` | Comando contém chamada explícita de mutação; preservar para revisão. | --mutante=por-id |
| `eval:treta-classic` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:642 |
| `eval:treta-rewards` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:649 |
| `eval:treta-skins` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:650 |
| `eval:treta-video-hover` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:652 |
| `eval:treta-vitrine` | Comando contém chamada explícita de mutação; preservar para revisão. | .github/workflows/portao-browser.yml:728 |
| `eval:ui` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:656 |
| `eval:ui-v3:browser` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:659 |
| `eval:ui-v3:carregamento` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:660 |
| `eval:ui-v3:hud` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:661 |
| `eval:ui-v3:lobby` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:662 |
| `eval:ui-v3:lobby-flavio` | Comando contém chamada explícita de mutação; preservar para revisão. | CHANGELOG.md:42 |
| `eval:ui-v3:loja` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:665 |
| `eval:ui-v3:modos` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:666 |
| `eval:ui-v3:perfil` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:667 |
| `eval:ui-v3:resultado` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:668 |
| `eval:ui-v3:servidores` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:669 |
| `eval:ui-v3:social` | Comando contém chamada explícita de mutação; preservar para revisão. | CHANGELOG.md:42 |
| `eval:ui-v3:splash` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:671 |
| `eval:unique-player` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:672 |
| `eval:urban-catalog-coverage` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:676 |
| `eval:urban-catalog-fit` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:677 |
| `eval:vm-ads` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:685 |
| `eval:vm-attach` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:686 |
| `eval:vm-attach-legado` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:687 |
| `eval:vm-autorado-vivo` | Referenciado fora dos executores catalogados; preservar. | .claude/skills/vm-critico-visual/SKILL.md:27 |
| `eval:vm-bancada` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:689 |
| `eval:vm-cache` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:690 |
| `eval:vm-camera` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:691 |
| `eval:vm-camera-modes` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:692 |
| `eval:vm-carregador` | Referenciado fora dos executores catalogados; preservar. | .claude/agents/critico-visual-vm.md:69 |
| `eval:vm-carregador-repete` | Comando contém chamada explícita de mutação; preservar para revisão. | .claude/skills/fabrica-armas/SKILL.md:83 |
| `eval:vm-catalog` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:695 |
| `eval:vm-ciclo` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:696 |
| `eval:vm-cobertura` | Referenciado fora dos executores catalogados; preservar. | .claude/agents/critico-visual-vm.md:68 |
| `eval:vm-consistencia` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:698 |
| `eval:vm-dmr-assets` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:699 |
| `eval:vm-dmr-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:700 |
| `eval:vm-dmr-tools` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:701 |
| `eval:vm-enquadramento-idle` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:702 |
| `eval:vm-foundation` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:704 |
| `eval:vm-frame` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:705 |
| `eval:vm-funil-luva` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:706 |
| `eval:vm-identity` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:707 |
| `eval:vm-lmg-final` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:709 |
| `eval:vm-lmg-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:710 |
| `eval:vm-manga-oca` | Referenciado fora dos executores catalogados; preservar. | .claude/skills/fabrica-armas/SKILL.md:81 |
| `eval:vm-manga-tela` | Comando contém chamada explícita de mutação; preservar para revisão. | .claude/skills/fabrica-armas/SKILL.md:81 |
| `eval:vm-manga-tela-fabrica` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:713 |
| `eval:vm-maos` | Referenciado fora dos executores catalogados; preservar. | .claude/agents/critico-visual-vm.md:69 |
| `eval:vm-maos-armas-catalogo` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:716 |
| `eval:vm-maos-time` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:718 |
| `eval:vm-mira` | Referenciado fora dos executores catalogados; preservar. | .claude/agents/critico-visual-vm.md:68 |
| `eval:vm-mira-golden` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:720 |
| `eval:vm-mira-janela` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:721 |
| `eval:vm-moving-shoulder` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:722 |
| `eval:vm-moving-target` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:723 |
| `eval:vm-moving-third` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:724 |
| `eval:vm-orientacao` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:725 |
| `eval:vm-p90-final` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:726 |
| `eval:vm-p90-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:727 |
| `eval:vm-parallax` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:728 |
| `eval:vm-parallax-far` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:729 |
| `eval:vm-pegada-k` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:730 |
| `eval:vm-pente-na-mao` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:731 |
| `eval:vm-pistol-deagle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:732 |
| `eval:vm-pistol-deagle-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:733 |
| `eval:vm-pistol-pt38` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:734 |
| `eval:vm-pistol-pt38-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:735 |
| `eval:vm-pistol-revolver` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:736 |
| `eval:vm-pistol-revolver-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:737 |
| `eval:vm-pistola-ref` | Referenciado fora dos executores catalogados; preservar. | .claude/agents/critico-visual-vm.md:68 |
| `eval:vm-precision-assets` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:740 |
| `eval:vm-precision-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:741 |
| `eval:vm-precision-tools` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:742 |
| `eval:vm-precision-visual` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:743 |
| `eval:vm-recoil-tracking` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:745 |
| `eval:vm-reguas` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:747 |
| `eval:vm-reload-prop-snap` | Comando contém chamada explícita de mutação; preservar para revisão. | package.json#check:vm |
| `eval:vm-rifle-akm` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:748 |
| `eval:vm-rifle-akm-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:749 |
| `eval:vm-rifle-awp` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:750 |
| `eval:vm-rifle-awp-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:751 |
| `eval:vm-rifle-carbine` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:752 |
| `eval:vm-rifle-carbine-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:753 |
| `eval:vm-rifle-famas` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:754 |
| `eval:vm-rifle-famas-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:755 |
| `eval:vm-rifle-g3` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:756 |
| `eval:vm-rifle-g3-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:757 |
| `eval:vm-rifle-m4` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:758 |
| `eval:vm-rifle-m4-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:759 |
| `eval:vm-rifle-m400` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:760 |
| `eval:vm-rifle-m400-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:761 |
| `eval:vm-rifle-m92` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:762 |
| `eval:vm-rifle-m92-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:763 |
| `eval:vm-rifle-md97` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:764 |
| `eval:vm-rifle-md97-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:765 |
| `eval:vm-rifle-scar` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:766 |
| `eval:vm-rifle-scar-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:767 |
| `eval:vm-rifle-tavor` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:768 |
| `eval:vm-rifle-tavor-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:769 |
| `eval:vm-rig` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:770 |
| `eval:vm-serving` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:771 |
| `eval:vm-serving-prod` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:773 |
| `eval:vm-shotgun-final` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:774 |
| `eval:vm-shotgun-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:775 |
| `eval:vm-smg-mp5` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:776 |
| `eval:vm-smg-mp5-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:777 |
| `eval:vm-smg-uzi` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:778 |
| `eval:vm-smg-uzi-lifecycle` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:779 |
| `eval:vm-target-tracking` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:780 |
| `eval:vmrecoil` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:785 |
| `eval:weapon-preview-video` | Comando contém chamada explícita de mutação; preservar para revisão. | docs/CI-EVALS-INVENTARIO-2026-12.md:788 |
| `eval:weapon-skin-body` | Comando contém chamada explícita de mutação; preservar para revisão. | .claude/skills/fabrica-armas/SKILL.md:57 |
| `eval:wind` | Referenciado fora dos executores catalogados; preservar. | docs/CI-EVALS-INVENTARIO-2026-12.md:799 |

## Inventário completo

| Script | Classe | Executor ou referência |
|---|---|---|
| `// ranking` | morto | Relato de Ruben: fotos, perfis e times no placar; renderers reais e mutantes. |
| `// ranking-home` | morto | Relato: status SSR contradizia o ranking carregado; 38 estados dos renderers reais, sem browser/rede. |
| `//bot:invasao_morro` | morto | Partidas de robôs iguais na Invasão do Morro: vitória e abates por base com margem, posse das bandeiras, uso das rotas e robô parado. Demora minutos; não entra em portão. |
| `//build:cf` | morto | Spike Cloudflare Workers (docs/runbooks/MIGRACAO-CLOUDFLARE.md): gera _headers/_redirects de borda.json e builda com o adapter Cloudflare fixo; deploy com &#96;npx wrangler deploy&#96;. |
| `//cabecas:prancha` | morto | Desenha a hitbox de cabeça sobre o corpo, para olhar depois de &#96;npm run cabecas&#96; (BASE com o servidor de eval); a régua é eval:headshot-hitbox. |
| `//capture:urban-catalog-fit` | morto | Browser único na porta 9475: 88 corpos frente/3/4, galeria das 34 famílias e 13 cards permission-needed sem arte. |
| `//cf:paridade` | morto | Fase 1 da migração Cloudflare: compara status e headers do spike em workers.dev com a produção; manual, &#96;npm run cf:paridade -- --alvo &#60;url&#62;&#96;. |
| `//check:juncao` | morto | Depois de cada merge: os passos node rápidos do pr-fast, sem mutantes, na staging como ela ficou (tools/eval/juncao.mjs). Roda no Mac e no juncao-staging.yml; só avisa. |
| `//check:visual:browser` | morto | Contratos públicos em Chromium: lobby completo e mira1P da AK. Exige BASE e Playwright instalado; não integra o fast Node. |
| `//check:visual:private` | morto | QA local de release com catálogo privado autorizado de pistol/deagle. Não executado em PR público/fork. |
| `//eval:ads1p-runtime-public` | morto | Consumidor de runtime do ADS 1P na AK pública (GLB público, sem ativos privados): nominal mais mutante consumidor, ambos têm de passar. |
| `//eval:apilocal` | morto | 29/12/2026: um teste local cadastrou um jogador na API de produção, porque o [vars] do wrangler.toml vencia a variável do teste. Sobe o astro dev com um registrador no lugar da produção: sem variável fala com o loopback, a variável vence o arquivo, e gravação para fora é recusada no servidor. Mutantes: destino-producao, variavel-ignorada, recusa-retirada, cookie-na-leitura, saida-crua, saida-global, navegador-direto, rede-privada-fora, destino-na-rede e publicado-embrulhado. |
| `//eval:arma-orientacao` | morto | AO1-AO2: com o rot da CFG aplicado, a boca de cada uma das 26 armas é mais fina que a coronha e fica na metade dianteira — pega arma montada de costas. Mutante inverte-m4. |
| `//eval:authored-draw-timing` | morto | Saque respeita timing gameplay no clipe e arco; Game/GLB reais, .33 bloqueado e .35 pronto para tiro. AK/non-gameplay e fallback preservados; mutantes causais sem aceite visual. |
| `//eval:authored-locomotion` | morto | LOCOMOTION 1P (docs/visual-consistency/MOVIMENTO-1P.md): gait Lissajous 1:2 causal no stepPhase do passo, ADS com zero exato, envelope exp(-dt/bobStopTau) na parada, pacote mão+arma rígido e granada/troca em porte sem offset congelado. AUD1C no invariants. 27 checks + 14 mutantes. |
| `//eval:authored-transition` | morto | Fila de clipes, troca de arma, granada e split golden do caminho autorado terminam em pose Idle real; mounts-finitos pega fixture sem estado (NaN, não crash). A granada na espera não estica o braço esquerdo e o arremesso parte dela sem salto. AUD1B no invariants. |
| `//eval:authored-transition:poses` | morto | As poses da eval:authored-transition sem GLB, para ter dono no CI: o passo de contratos visuais de personagens. |
| `//eval:authored-weight` | morto | PESO 1P (docs/visual-consistency/PESO-1P.md): a AK atrasa no giro em torno do punho, reage ao pulo e ao pouso, e zera na mira cheia. Sem isto a arma parece colada na tela. |
| `//eval:boca-cano` | morto | BC1-BC4 (Gustavo, 28/10): clarão e traçante nascem a ≤3 cm da boca da arma do corpo em 3ª pessoa, nos bots e nos remotos, e no mesmo pixel (≤2 px) da boca do viewmodel em 1ª pessoa. Mutantes antigo (?bocacano=0), centro-arma e sem-norm. |
| `//eval:bordaperto` | morto | A borda do personagem: até 5 m tem a cor da luz do lugar e não a da facção, sem sumir e acompanhando a pintura; de 10 m em diante mantém a luz de antes e a cor da facção, em alta e baixa; até 10 m só acende no contorno, não em dobra fina nem em face plana. Resolve as contas do shader que applyCharFX entrega ao three. Dezessete mutantes, entre eles a borda de antes. |
| `//eval:bot-moving-loops` | morto | Diagnóstico BUG-89: fixtures distinguem círculo em movimento de giro parado, ida e volta e reta; simulação real requer SIM_MOVING_LOOPS=1 npm run eval:bots |
| `//eval:bots-perf` | morto | Travamento com &#62;4 bots: LOS do VIP memorizada, grade de colisores e índice de occluders cobrados por contagem na Flávio (7×7), com hash de partida idêntico com e sem cada correção. Três mutantes devem reprovar. |
| `//eval:bots-perf:browser` | morto | Chrome com GPU, Flávio com 12 bots e CPU 4×: p95 do quadro e consultas de programa do three por quadro. Mutantes ia-antiga e render-antigo devem reprovar. Precisa de GPU; fora do check:fast. |
| `//eval:bracocolete` | morto | O braço do mandrake não entra no tronco nem no colete: malha com pele, em centímetros e em área, com cada classe de arma, parado, andando, correndo, agachado, mirando, recarregando, no golpe, na granada e na troca. O ombro não murcha, a mão não sai da arma e o cotovelo não salta. |
| `//eval:brasilia_hd` | morto | Planta A da Praça dos Três Poderes HD em cinza: cada peça no lugar e no giro da maquete (tools/eval/brasilia-hd-maquete.json, refeito por brasilia-hd-maquete.mjs), navegação entre bases e bandeiras, comprimento das três rotas, bases sem visada, passeio nas escadas e na trincheira, chão das cavas igual ao desenho, maior visada livre, armas por rota, colisor com face desenhada, orçamento de desenho, parte do caminho até as bandeiras fora da rota do centro, linhas livres acima de 120 m, mastros sob o teto, remendos de shader aplicados, pedra das peças sem textura esticada e placa reta na cuia do Congresso, cinco bandeiras fora do eixo da praça, anel de captura livre, duas entradas por bandeira, nomes que cabem no celular, hora do dia sorteada igual para a sala inteira, luz elétrica na hora sem sol, vidro da base transparente para quem nasce, material de peça presente no kit, vista da praça para os prédios sem cerca de muros rua sem cobertura solta, mata do fundo sem furo no horizonte, céu atrasado que não troca o reflexo da partida, morros sempre atrás da mata, cerca viva em cima do colisor dela, grama e broto rentes ao chão e à cerca e luz do céu assada com a praça de hoje e materiais da praça montada sem remendo dobrado nas três horas e calçada de pedra com giro próprio em cada pano e sombra com terra em volta de toda base pousada na calçada, asfalto até a guia, soleira na trincheira, anel de captura fora do buraco e barreira sem dobra riscada. Mutantes: lugar-deslocado, giro-trocado, escada-fechada, nascer-preso, rota-esticada, bandeira-deslocada, nascer-exposto, degrau-alto, cava-tapada, visada-aberta, menos-armas, pegada-gorda, malha-solta, bandeiras-no-eixo, muros-no-chao, mastro-inteiro, three-trocado, relevo-avesso, nevoa-no-biombo, laje-riscada, pedra-esticada, placa-torta, bandeira-no-pombal, bandeira-a-menos, bandeira-no-canteiro, salao-fechado, nomes-compridos, hora-por-cliente, noite-apagada, barreira-no-breu, poste-laranja, laje-de-barro, biombo-avesso, material-renomeado, textura-perdida, muros-em-fila, canteiros-em-fila, muro-na-rua, cinturao-aberto, ceu-atrasado, serra-parada, sebe-esquecida, luz-velha, broto-comprido, falha-trocada, tapete-curto, luz-dobrada, copa-avessa, palmeira-torta, tronco-a-prumo, tronco-reto, carta-parada, mata-apagada, leque-igual, leque-miudo, pedra-grande, junta-larga, desenho-apagado, base-limpa, contato-no-buraco, guia-solta, escada-sem-soleira, anel-no-buraco, contorno-no-buraco, dobra-riscada, mesa-sem-corpo, mesa-no-anel, moita-reta, pombo-no-muro, pombo-manso, poca-na-cava, palmeira-no-breu. |
| `//eval:brasilia_hd_placa` | morto | Abre a Praça HD no navegador, desenha tudo uma vez e pergunta à placa se cada programa compila: manhã, tarde, noite e noite sem WebGL2 (PLA1), com piso de programas da Praça (PLA2), a hora e a versão do WebGL conferidas (PLA3) e a luz da calçada na fachada, também na baixa (PLA4). O eval:brasilia_hd lê o texto do shader em node e não vê erro de compilação: a noite sem WebGL2 tinha 10 materiais pretos com ele verde. CASOS=manha,noite escolhe os casos. Mutantes: noite-sem-placa, pedra-sem-varying, fachada-cinza. |
| `//eval:camera3p` | morto | Com ?camera3p=2, a câmera de 3ª pessoa põe o corpo onde o Fortnite põe (faixas medidas em 22 quadros públicos), não atravessa parede nem chão, não vai e volta, deixa a cruz livre e em cima do ponto que o tiro acerta, e não muda o tiro. Sem a chave nada muda. Mutantes na própria régua. 2 min em node. |
| `//eval:cfborda` | morto | Borda Cloudflare: cache stale e preenchimento frio serializados, dona do preenchimento segura a operação com waitUntil e quem espera nunca lê a Response de outra requisição (régua no workerd via wrangler dev), viewmodel R2 validado por SHA-256 antes de ETag/304, bootstrap não destrutivo, promoção serializada, cancelada por push mais novo e bloqueada para SHA obsoleto, rotas de cutover com propriedade e trava, áudio privado e deploy somente por push protegido. O runner exige exit 1 exato de cada mutante. Mutantes: sem-strip, vm-sem-etag, vm-304-antes-r2, vm-sem-sha, apex-301, apex-sem-worker-first, assets-sem-fallback, assets-intercepta-post, cache-ignora-etag, cache-sem-contadores, cache-sem-stale, cache-revalida-condicional, cache-preenche-condicional, cache-sem-single-flight, cache-sem-fill-flight, cache-aceita-legado, cache-dona-sem-waituntil, previa-sem-site, site-antes-do-bucket, espera-le-resposta-da-dona, staging-dispatch-arbitrario, prod-dispatch-arbitrario, prod-sem-candidato, prod-sem-preview-url, prod-promove-por-tag, prod-percentual-com-simbolo, preview-sem-provisionamento, preview-base-arbitraria, staging-sem-bootstrap, prod-sem-bootstrap, preview-sem-bootstrap, staging-mantem-obsoleto, prod-mantem-obsoleto, staging-sem-head-guard, prod-sem-head-guard, prod-gate-head-message, prod-bootstrap-comentado, prod-job-if-false, prod-verifica-condicional, prod-verifica-continua-erro, prod-verifica-decoy. |
| `//eval:chao` | morto | CHR7: nenhuma malha atravessa o chao na pose assentada (idle/crouch/death). Catraca por personagem em chao_check.json — o teto de pe (CHR3) so olhava os PES, e por isso proerd/canarinho/lobisomem enterravam 75/75/45 cm de corpo na morte sem nada acusar (BUG-148). Mutante: afunda. |
| `//eval:character-normal-quality` | morto | Normais dos quatro personagens revisados: fingerprint completo e continuidade dos grupos; contrato em docs/visual-consistency/NORMAIS-PERSONAGENS.md. |
| `//eval:checkoutleitura` | morto | dco, ratchet, os três decide e o classify só leem o que o &#96;sparse-checkout&#96; deles traz: roda os comandos de cada job na árvore dele e anota o que procuram. Mutantes: le-fora-em-python, le-fora-em-node, lista-pasta-fora, lista-curta, filtro-sem-lista-de-reguas, npm-sem-arvore, sem-lista, le-fora-no-shell, script-sem-medida e ausente-calado. |
| `//eval:chromiumdeps` | morto | O Chromium do CI vem do cache e só vai ao espelho do apt quando falta pacote: em 28/12/2026 o espelho lento levou o passo de 21 s a 524 s. Roda o script com apt de mentira; CD1 a CD10, 22 mutantes. |
| `//eval:cla-ssr` | morto | ADR 0008: /clans/&#60;id&#62; sai do servidor com tag, nome, descrição, canonical e JSON-LD do clã, sem levar a sessão ao backend. Precisa de npm run build antes. |
| `//eval:client-snapshot-negotiation` | morto | v9 preferida, fallback v8, dez mutantes de negociação e ticket de nonce único no fallback WT→WS. |
| `//eval:community-inbox` | morto | Central da conta (missões, avisos, mensagens) no community.js real: contadores, rascunho/idempotência do envio, leitura só dos ids recebidos e a DM escondida com a flag do servidor desligada. Mutantes: feature-off-entry, unsafe-text, dead-actions, retry-new-key, account-keeps-draft, stale-conversation-response, typing-during-send, failure-keeps-disabled, rerender-keeps-input-enabled, read-all-rows, ignore-message-badge, refresh-engole-render, portao-mudo. |
| `//eval:compartilhar` | morto | ADR 0008: botão único de compartilhar (Web Share ou cópia) e os 6 pontos ligados à URL certa, com mutantes. |
| `//eval:compartilhar-browser` | morto | Fim de partida e ranking no hub de verdade: Web Share no celular, cópia no computador. Precisa de BASE com tools/eval/serve.mjs. |
| `//eval:construtor-input` | morto | regressão de grade sem limite e Backspace apagando objetos enquanto se edita texto |
| `//eval:duel-metrics` | morto | BOT4 mede dano efetivo desde HP cheio; rajada final separada e mutantes impedem regressão do estimador. |
| `//eval:emotes-mocap` | morto | Emotes de captura (capoeira, breakdance, gestos): pack único lazy, clipe de corpo inteiro retargetado por corpo, cápsula, arma guardada, cancelamento, laço/uma vez, LOD, ressincronia de rede e ids v9 só acrescentados, driver com clipe na partida e no lobby, texto público sem travessão; oito mutantes causais. |
| `//eval:emotes-roster` | morto | Os 8 emotes de captura nos 74 corpos e 25 skins aprovadas pelo runtime real com skinning na CPU: chão, flutuação, cápsula e estica contra o assado por corpo; cinco mutantes causais. |
| `//eval:envruntime` | morto | Achado 1 do spike CF: import.meta.env.&#60;segredo&#62; é inlinado no bundle SSR e wrangler secret put nunca chega nele. ER1 proíbe a leitura em src/ (use src/lib/env-runtime.ts); ER2 (--com-build local com sentinelas, ou --varre no build do CI com env SENTINEL_*) reprova valor inlinado no artefato. Mutantes: le-segredo e inlina-sentinela. |
| `//eval:estados3p` | morto | Pack único lazy e estados extras 3P: strafe 8-way, recarga com pernas livres, hits por direção, flinch procedural quando o clipe de hit não toca, saque autoral com fallback procedural, granada pedida antes do pack, faca, vitória que segura parado e LOD; call sites medidos no Game real e strafe do bot do single-player com o sinal do jogador local; vinte mutantes causais. |
| `//eval:estadosassados` | morto | Troca por ESTADO nos 74 BODIES (regra do dono, 09/11): substitui quando não há reprovação nova no QA do Studio, nenhum check que já reprovava piora &#62; 10% e stretch [rig] não conta. Prova a decisão de cada estado, o veto de runtime idêntico ao catálogo canônico (régua existente e medição do lado ruim dela), o hash do arquivo publicado, o pé MEDIDO no clipe skinado, as refs de velocidade do manifest no glbchars e os keyframes do pack mesclado contra cada fonte coberta pelo QA. Mutantes pe-afundado, ref-global, regra-ruido, veto-forjado, veto-duplicado, veto-rig-duplicado e mesclado-adulterado. |
| `//eval:faca-porte` | morto | FP1-FP4: a faca tem porte de LÂMINA em 3ª pessoa (ponta ≥25° acima do porte de cano), vale no jogo e não só na vitrine. Evidência: tools/eval/asset-evidence/faca-3p-20261021/faca-3p-ab.png. Mutante lamina-como-cano. |
| `//eval:fora-do-ar` | morto | Facção do passe: registro extensível, pack fixado por SHA, arte e preferência persistente; mutantes removem facção/avatar, restauram lista fixa e descartam seleção. |
| `//eval:fumaca-ao` | morto | A SSAO não desenha os quadrados dos sprites nem o que está atrás da fumaça da granada (dono, 24/12/2026: 'a smoke fica quadriculada no jogo'). Navegador, uma sessão só: os sete mutantes rodam na mesma página, em toda execução. |
| `//eval:game-pages` | morto | Contrato do HTML de todas as páginas do lobby e cobertura AEO, com mutações que quebram canonical, shell e índice. |
| `//eval:ge-007-cenario` | morto | O link de cenário entra, reinicia e sai como prometido. Ficou sem dono no CI e vermelho desde 24/12/2026, quando o lobby saiu do main.js. |
| `//eval:golden-barrel` | morto | Boca física da AK separada da mira; contrato causal no CI e --asset para o GLB real, sem aceite artístico. |
| `//eval:golden-skin-selection` | morto | Pintura equipada em gold#pistol/ak no _loadFamily/Game reais: body nominal único, irmãs, mãos excluídas, poses/IBMs/matrizes/clips/câmera e AK sem pintura preservados. Sem pintura a PT-38 resolve gold#pistol no lançamento: o Game ativa a entrada pública (mount, mãos, clipes, sem legado) e o ADS real move o mount (sockets medidos, foco abaixo da cruz, volta ao quadril). Nominal e sete mutantes causais; não é aceite de pixels/decalque. |
| `//eval:grafite-fiel` | morto | Assar o mesmo mapa duas vezes dá o mesmo grafite (#1109): G1 duas rodadas do gerador com checkpoint novo dão o layout byte a byte; G2 com um GLB derrubado o bake cancela e lista a falta, em vez de gravar outro layout. Precisa de BASE e navegador, como o gerador, por isso fica fora do check:fast. Mutantes: engole-falta. |
| `//eval:granada-porte` | morto | GP1-GP5: granada equipada tem precedência sobre a faca no viewmodel (o arremesso com a faca na mão acontecia fora de tela) e o lançamento curto do botão direito cai a menos de 65% do alcance do cheio. Mutantes faca-na-frente e forca-ignorada. |
| `//eval:granada-recarga-morte` | morto | GRM1-GRM5 (relatos do dono, 26/10/2026): arremesso em voo tranca o gatilho (a arma disparava POR CIMA da animação da granada), granada no meio da recarga CANCELA a recarga em vez de deixá-la correr escondida, morrer recarregando/arremessando para tudo na hora (nada de animação terminando na base nem granada nascendo no spawn) e a recarga serve SÓ a arma que recarregou (a pistola enchia o pente da AK). Mutantes sem-gate-arremesso, recarga-sobrevive, morte-nao-para, recarga-global. |
| `//eval:home-faq-maps` | morto | A resposta de mapas do FAQ da home (PT, EN e JSON-LD) diz quantos são e nomeia todos os mapas da vitrine /mapas. BASE obrigatório. |
| `//eval:hookorcamento` | morto | O hook de push cabe em 2 min: a soma dos tempos medidos do HOOK (suites.mjs) fica no orçamento, nenhum diff acrescenta passo que o CI roda, e o que saiu do hook continua com dono no CI. |
| `//eval:hub-about-links` | morto | Clica cada link do SOBRE O JOGO e do rodapé do hub, e os links de dentro da Privacidade e do Excluir dados embutidos: tudo fica no lobby, outra origem abre em nova aba, mailto sem aba. Mutantes revertem site-links.js. BASE obrigatório. |
| `//eval:hub-factions` | morto | A grade de grupos do SOBRE O JOGO lista exatamente os grupos com personagem em characters.js e cabe em 390, 780 e 1536 px. BASE obrigatório. |
| `//eval:hub-profile-links` | morto | Perfil de jogador clicado dentro do lobby (ranking, link ?perfil=) abre na COMUNIDADE do hub, sem sair do jogo. APIs simuladas. BASE obrigatório. |
| `//eval:inspect-lado` | morto | IL1-IL4: a inspeção (tecla I) vira a arma de lado em 1ª pessoa mesmo sem clipe no pack, sem jogá-la pra fora do quadro. Evidência: tools/eval/asset-evidence/skin-inspect-20261021/inspect-ak-ouro.jpg. Mutante giro-fraco. |
| `//eval:invasao_morro` | morto | Invasão do Morro: malha dos robôs, bases sem visada, nenhuma linha de tiro acima de 85 m, tempo das três rotas e da QUADRA, armas no chão e por rota, colisor com face desenhada, chão igual ao desenho, degrau e rampa, corpo andando as três rotas nos dois sentidos, anel de captura livre, nomes que cabem no celular, peso, nenhum lugar sem volta, quanto do mapa vê cada base, mapa parado na oficina, as três subidas usadas, quem nasce com 8 m livres no olhar e nenhum número quebrado no desenho. Mutantes: nascer-preso, aresta-entre-pisos, beco-fechado, nascer-exposto, visada-aberta, bases-perto, bandeira-puxada, menos-armas, pegada-gorda, parede-sumida, chao-afundado, degrau-alto, muro-na-escada, bandeira-no-muro, nomes-compridos, malha-pesada, fosso, braco-no-telhado, sem-tapume, solto-no-jogo, so-o-mais-curto, nascer-virado, cor-quebrada. |
| `//eval:javaporcos` | morto | Horda da invasão: tamanho de onda e teto de vivos, fúria (abate, onda e relógio) com teto, raio de agressão e manada, comida antes do setor, corpo colado no groundHeightAt, pata no chão com pivô torto do GLB, rumo, contorno de muro, desistência de alvo inalcançável, som no abate e o DOMÍNIO (setor tomado/retomado, derrota em 75%, 3 frentes com rota, beco da onda 3, onda que vira no relógio, HUD com mini-mapa, controle no snapshot). 32 cláusulas, 25 mutantes. |
| `//eval:javaporcos-client-room` | morto | Callbacks reais de salas: PvP separado da horda, seleção e modo explícitos; nominal e dez controles causais, com INFRA fechada. |
| `//eval:javaporcosaudio` | morto | Vozes gravadas do javaporco (rosnado, carga, morte, horda e fuçar) no Sfx: duração na faixa, variação entre chamadas, teto de vozes simultâneas e ganho mestre. Mutantes: voz-muda, voz-clonada, teto-ignorado, ruido-estourado. |
| `//eval:javaporcoscidadeacessivel` | morto | Cidade real: subida/descida da torre, três linhas de tiro, quatro casas com percurso completo, armas distribuídas e UV de madeira e proteção das bordas; seis mutantes. |
| `//eval:javaporcoscidadeinterface` | morto | Cidade exclusiva, silêncio político, elenco solo4–8 e abates/avatar da horda no coop; três mutantes reais. |
| `//eval:javaporcosdirecao` | morto | Condução curva com obstáculos, flancos, espaçamento e apoios no deslocamento real; mutantes isolados. |
| `//eval:javaporcosintencao` | morto | Lixo antes da perseguição, entradas variadas, golpe visível, armas distribuídas e salto sobre coberturas. Três mutantes devem falhar somente na cláusula esperada. |
| `//eval:javaporcosinteriores` | morto | Sobrados acessíveis, teto físico e mercearia aberta. Mutantes de porta, piso, teto, alimento, escada vazada, lateral e vizinha invasora. |
| `//eval:javaporcosloading` | morto | Javaporco no palco de loading e retrato próprio no card Treta Pop, sem trocar as facções dos outros mapas. Mutante: humano. |
| `//eval:javaporcoslojas` | morto | Lojas reais: saque alcançável, dois estados visuais e contribuição ao domínio. Mutantes: loja-muda, loja-intacta, saque-sem-dominio, porta-fora, revirado-sem-oclusao e atravessa-porta. |
| `//eval:javaporcosnetpersonagem` | morto | Eventos e roster J preservam modelo NPC sem bloquear cosméticos humanos. |
| `//eval:javaporcosreal` | morto | Decodifica as gravações reais no navegador e mede o mix offline; BASE obrigatório. Mutantes: sintetico, sem-gravacao e cliente-mudo. |
| `//eval:javaporcossim` | morto | Partida inteira da invasão no jogo real com bots: domínio por onda, bichos por frente, % que entra por beco e fúria aos 2/10 min. Instrumento do A/B, não régua. |
| `//eval:javaporcostresmapas` | morto | Três ambientes com layouts físicos distintos e os contratos da horda. Mutantes: layout-copiado, sem-horda, via-obstruida, silo-transparente, spawn-desnivelado e terreno-deslocado. |
| `//eval:jobsnavegador` | morto | O PR para o staging roda só os jobs do portao-browser e do smoke-web que o diff alcança (scripts/ci/jobs-navegador.mjs). A régua prova quem pula e quem roda por tipo de arquivo, que a dúvida roda todos e que o agregador só aceita o pulo nomeado, com mutantes, node puro. |
| `//eval:juncao` | morto | Prova que a rodada da junção escolhe o passo novo, não fica verde sem medir todos, lista os merges desde a última verde e tem permissão mínima. |
| `//eval:lab-publico` | morto | LP1-LP3: nenhum laboratório em public/js (marca de dev fora da allowlist, órfão que escreve estado de jogo, allowlist vencida). Nasceu do achado do lote #1476: hd_lab.js era importável em produção. |
| `//eval:lajes-bots` | morto | bots do lajes: aresta andável em toda camada, origem de rota na camada certa e bot simulado pisando no térreo (dono, 26/08/2026) |
| `//eval:lajes-browser` | morto | GLBs reais, fotos3:2 e percurso opcional por _updatePlayer; servidor exclusivo requerido |
| `//eval:lajes-cache` | morto | Reuso de geometrias do entorno de Lajes preserva buffers, RNG e mundo em duas builds; descarte unico e sem vazamento entre builds |
| `//eval:lajes-ctf-surface` | morto | pintura CTF plana e apoiada nas lajes; preserva raio de captura |
| `//eval:lajes-nav` | morto | corpo real em todos os nós e arestas: pontas em sólido também reprovam |
| `//eval:lajes-vertical` | morto | cima × baixo do lajes: rota térrea + rota superior por par spawn↔bandeira, praça no meio com cover, e becos visíveis das lajes (dono, 25/08/2026) |
| `//eval:landing-impact` | morto | LND1 a LND7: _updatePlayer despacha impacto normalizado, áudio escala, partículas legíveis nascem na lâmina d'água e a troca de qualidade não mantém draw call nem contamina cache. |
| `//eval:lisboa_rossio` | morto | Rossio de Lisboa: navegação entre bases e bandeiras, bases sem visada, linhas livres acima de 120 m, distância das duas bases até as bandeiras, armas no chão e por rota, colisor com face desenhada, chão igual ao desenho, escadas andáveis, anel de captura livre, nomes que cabem no celular, orçamento de malhas e triângulos com as peças vestidas, procedência de todo arquivo gerado, onda da calçada no shader e parede sem furo. Mutantes: nascer-preso, arco-fechado, nascer-exposto, visada-aberta, bandeira-puxada, menos-armas, pegada-gorda, chao-afundado, degrau-alto, bandeira-no-quiosque, nomes-compridos, peca-pesada, tudo-denso, credito-apagado, modelo-perdido, material-novo, three-trocado, onda-esticada, parede-furada. |
| `//eval:lixo` | morto | LX1-LX6: PR não ADICIONA diário em plans/progress/prompts/content/references/asset-evidence, arquivo de raiz fora da allowlist, régua órfã em tools/eval, doc histórico (CONTINUATION/HANDOFF/STATUS/data/rodada) nem asset em public/img&#124;video&#124;models que nenhum código pede, nem arquivo em public/ que o .gitignore ignora. Base: merge-base origin/main (FILA_BASE no CI). --mutate prova as 6 cláusulas num clone de rascunho. |
| `//eval:lobbypegada` | morto | Com ?porte=1234, o mandrake do lobby segura a AK como no jogo: dedos fechados, polegar do outro lado, indicador fora do gatilho, arma na mesma pegada, sem encolher na tela e sem trocar de pose na frente de quem olha. Mutantes na própria régua. 7 s em node. |
| `//eval:lobbypisca` | morto | A pose da vitrine do lobby não salta entre dois quadros seguidos, a 60 e a 120 Hz, em 7 corpos e 3 armas. A lobbyarmamao olha a cada 0,5 s e não via o defeito de um quadro só. Mutantes braco-solto e apoio-solto. 10 s em node. |
| `//eval:look` | morto | Névoa da cor do horizonte: em todo mapa com visual próprio, e em cada hora do dia, a névoa que o jogo desenha tem a cor do céu na linha do horizonte (diferença até 8). Sem Python lê o valor assado em look-horizonte.json. Mutantes: fog, ceu, costura, ceu-ausente, ceu-forte. |
| `//eval:lookbinding` | morto | Confere céu, fog, sol e hemi do builder real contra LOOK.penitenciaria; mutante corrego troca a chave de applyLook apenas em memória. |
| `//eval:lotes-do-diff` | morto | O PR para o staging roda só os passos do pr-fast que o diff alcança (tools/eval/lotes-do-diff.mjs). A régua prova o mapa de dependências, que a dúvida roda tudo, que a lista não vaza e que o PR do staging para a main nunca pula nada. |
| `//eval:manga-tampa` | morto | MT1–MT8: fechamento e integridade da manga quantizada, incluindo normais sem colapso. Mutantes sem-tampa, tampa-crua e normal-int16; método em docs/visual-consistency/MANGA-NORMAIS.md. |
| `//eval:mantle-fluidez` | morto | MF1 a MF5: Espaço + frente atravessa beirada aprovada em 18 a 28 quadros, sobe antes de avançar, limita deslocamento por quadro, pousa no apoio seguro e encerra o estado no chão. Mutante teleporte. |
| `//eval:mantle-network` | morto | MN1 a MN3: respawn limpa travessia antiga, ack desloca a base absoluta e snapshot remoto anima progresso interpolado. |
| `//eval:map-fauna-curated` | morto | Acervo Mint usado no mapa: binding, textura, rig e preload mobile; mutantes recusam fallback e fauna removida. |
| `//eval:mapas-paginas` | morto | ADR 0008: uma página por arena em /mapas/&#60;id&#62; com head, og:image da arena, botão que abre o jogo nela e entrada no sitemap. Precisa de npm run build antes. |
| `//eval:match-pickups` | morto | Armas grátis no chão só no Javaporcos (mapa comum nasce sem pickups); nele o filtro por modo de armas permanece; mutantes de whitelist, strip e filtro. |
| `//eval:material-valido` | morto | Monta todos os mapas e cobra um Material de verdade em cada malha (MAT1), com o mapa montado (MAT2) e material físico em toda peça opaca (MAT3). O three pula calado a malha que recebeu outra coisa: as 11 placas da Piscina nunca apareceram. |
| `//eval:metaldocorpo` | morto | Metal e rugosidade do arquivo valem só no corpo com a marca csPbr no material do GLB: sem a marca, material e shader saem iguais aos de hoje; com ela, o arquivo manda e o metal reflete ao menos a luz ambiente, com ou sem céu no mapa. Mutantes: ignora-arquivo, vale-para-todos, matiz-vence, metal-preto, ceu-tinge, so-sem-ceu, programa-trocado. |
| `//eval:miralente` | morto | Mirando com luneta só a lente amplia: o tiro cai no retículo a 30 e a 60 m, o aumento e a precisão são os de ?lente=0, a arma chega ao olho no tempo da referência, a cruz e a lente nunca somem juntas, a lente não redesenha sombra, e a ótica de cada arma está onde a malha diz (com os GLB privados). Mira de ferro sobe no mesmo tempo, para na pose de antes e não tapa a tela no caminho (a AK do catálogo público, e as da fábrica com os GLB privados). Mutantes na própria régua. Cerca de 2 min em node. |
| `//eval:morteestavel` | morto | Controlador real com AnimationMixer real: o viés direcional de morte não acumula rotação após clamp e reinicia ao reviver. Mutante: acumula. |
| `//eval:movimento-fluidez` | morto | MVF1 a MVF3: 90% da velocidade em 0,14 a 0,24 s, soltar dissipa 90% em 0,16 a 0,28 s e contra-strafe estabiliza em até 0,13 s. Mutante acel-dura restaura 92 m/s². |
| `//eval:mp-reconexao` | morto | Volta ao servidor depois da queda: a sala certa, o prazo, a tentativa única e quem fica com a culpa. A cadeia roda também os nove defeitos plantados e exige que cada um reprove. |
| `//eval:mprecuo` | morto | lane 1, 13/10: Netcode.updateRemoteBot passava back=false e o remoto recuando tocava run para frente (moonwalk). Mede bot e humano remoto com yaw qualquer. Mutante: semrecuo |
| `//eval:mutantes-anunciados` | morto | Achado na #1132: o cabeçalho de comentário de um script eval prometia uma lista nomeada de mutações e o próprio script rodava só parte dela (e uma mutação executada nem estava citada). Compara os dois lados do package.json inteiro e reprova qualquer mutante anunciado que não roda ou executado que não foi anunciado. Mutantes: anuncia-fantasma e executa-fantasma. |
| `//eval:mutantes-do-diff` | morto | O PR só refaz a prova (os mutantes) da régua que o diff alcança: arquivo, import, fonte citado, pasta varrida ou comando. A régua em si roda sempre, e o PR do staging para a main roda todos os mutantes. MD1 escolha, MD2 runner, MD3 CI; 8 mutantes. |
| `//eval:navmesh` | morto | grafo de navegacao: nenhum waypoint orfao (NM1), todo par com rota (NM2), todo waypoint alcancavel a pe e nenhum bolsao andavel fora da malha (NM3/NM4 no ferro_velho); mutantes orfao/grade/poda/aresta e --self-test |
| `//eval:navmesh:todos` | morto | o mesmo gate nos 18 mapas registrados que usam a regra STEP*STEP*2.4; NM3/NM4 sao medidos e nao exigidos fora do ferro_velho |
| `//eval:netcodec-v8` | morto | Javaporcos usa wire v8 distinto; preserva bytes antigos, mantém o default canônico atual e recusa JSON com perda. |
| `//eval:normaislisas` | morto | Corpo do elenco sem cara de caco: arestas dobradas até 90° com os dois lados da normal a mais de 20° ficam abaixo de 1% (corpos nascidos lisos medem 0,0%; os em cacos mediam de 4,6% a 46,8%), e cada arquivo é a própria saída de smooth-normals.mjs --crease 120. Contrato em docs/visual-consistency/NORMAIS-PERSONAGENS.md. Mutantes: caco, tudo-liso. |
| `//eval:operacao-flavio-pernas` | morto | Bots em deslocamento no Flávio tocam locomoção: Game real em operacao_flavio com GLBs/mixer/extras reais; peso efetivo, fase do clipe e giro da coxa por metro na marcha, na rodada, em reta com lateral de ruído (com e sem pack) e no LOD 2. Mutantes reset-no-par, peso-velho e to-reinicia. |
| `//eval:passe` | morto | Passe Sessão da Treta: o servidor decide XP, resgate e o que destrava; o client só manda &#123;action:'claim', level&#125;, visitante não resgata, personagem do passe fica travado até o inventário do servidor (trechos reais de main.js executados num vm, inclusive a escalação de bots da partida) e o anúncio sai uma vez por versão, esperando outro diálogo fechar em vez de desistir; o funil (modal_view, open) só sai com consentimento de medição. Fim de partida liquida de novo duas vezes (forçado, sem reaproveitar o pedido em voo), as novidades (nível, boas-vindas do nível 10, missão) saem do diff com a memória da conta+temporada, RESGATAR TUDO resgata um nível por vez, respeitando o rate limit, e tp/passe-festa.js executado prova que a troca de conta descarta celebração, level-up e avisos da conta anterior. Mutantes: xp-do-cliente, claim-sem-conta, personagem-travado-selecionavel, trava-local, partida-sem-trava, livre-ignora-trava, sorteio-com-travado, confirma-sem-trava, mp-pede-travado, lobby-sem-trava, sorteio-reserva-travado, passe-modal-repete, anuncio-fora-da-temporada, claim-duplo, claim-de-outra-conta, mock-pre-temporada, mock-resgate-pre-temporada, analytics-sem-consentimento, modal-sem-evento, tela-sem-evento, anuncio-desiste, bot-travado-fixado, forcado-devolve-voo, pedido-velho-sobrescreve, forcado-apaga-status, diff-sem-nivel, missao-repete, memoria-sem-conta, nivel-visto-cedo, resgatar-tudo-paralelo, resgatar-tudo-sem-limite, partida-sem-forcar, partida-uma-vez, festa-vaza-conta, festa-guarda-fila, novidade-de-outra-conta, esquecer-cedo e festa-aberta-fica. |
| `//eval:passe:browser` | morto | Passe no lobby real com o /api/passe do mock (passe-mock.mjs): anúncio uma vez, também depois do anúncio da Operação Flávio na mesma visita, tela desktop e celular deitado com o pôster real das skins de arma, resgate, convite de login do visitante (o bônus de cadastro atrasado não reabre atrás dele) e cadeado no seletor, com o ＋ recusando escalar o travado como bot; funil modal_view/open só com consentimento. Conta no nível 10 com 10 resgatáveis: celebração de boas-vindas uma vez, grade 5×3 sem rolagem lateral, prévia 3D com dispose, aviso de missão uma vez, RESGATAR TUDO em sequência (tela e celebração), selo da aba e '+N XP do passe' no resultado com a 2ª liquidação. --mutantes prova que o anúncio repetido, o seletor sem trava, o resgate sem conta, o funil sem consentimento, o anúncio com prazo, o chip ＋ sumindo no travado, a skin sem pôster, o anúncio que desiste, o bot travado escalado, o convite de cadastro que volta, a celebração ausente, o resgate em paralelo, o selo parado, a prévia sem dispose, a trilha de volta à rolagem lateral, a missão repetida e o pós-partida sem a 2ª liquidação ou sem o bloco reprovam. Precisa de BASE (serve.mjs) e um navegador por vez. |
| `//eval:perfil-abas` | morto | ADR 0008: /u/&#60;perfil&#62;/&#60;aba&#62; com canonical, robots, abas, conteúdo e JSON-LD próprios, no handler SSR do build. Precisa de npm run build antes. |
| `//eval:pesos-braco-perna` | morto | Manga não segue a perna: todo GLB de personagem/skin com 0 vértice de braço pesado em UpLeg/Leg, legados no teto congelado (tools/eval/pesos-braco-perna-tetos.json); 6 mutantes. |
| `//eval:pintura-fabrica` | morto | PF1-PF6: a PT-38 pintada na rota da fábrica (X18) pinta só o grupo da arma, nunca a rig das mãos; o padrão vai ao espaço da malha TP da loja (sem cor chapada) e símbolo/letreiro nascem no osso Arma, na lateral da arma; trocar de pintura não empilha marcas; SVG de marca com width/height (sem isso o WebGL recusa o upload e a marca some). Evidência no jogo: corpo do PR #1315. Mutantes pintura-na-mao, sem-referencia e svg-sem-tamanho. |
| `//eval:piscina-graffiti-batch` | morto | A Piscina finaliza a geometria antes do grafite: lote estático antes da passada, costura Float32, exclusão só de pintura e paridade de colisão, tiro e spawn. O lote dos props autorais (batchAuthoredProps) leva a permissão de pintura do grupo que substitui (#1109). O controlador exige nominal e lote-sem-permissao com aplicação positiva nos quatro lotes e failset exato; CLI e infraestrutura não contam como detecção. |
| `//eval:portalembed` | morto | Wrappers de portal (tools/portal/*) embedam o site: frame-ancestors do borda.json cobre cada ancestral, iframe no site com UTM e pointer-lock. 4 mutantes. |
| `//eval:portecurto` | morto | Com ?porte=1234, o mandrake segura a pistola com as duas mãos parado, andando e mirando, corre com a esquerda fechada do lado dela, troca o pente na recarga, segura a faca pelo cabo com a outra mão em guarda e, com a granada equipada, mostra a granada no lugar da arma até o jogo criar a do arremesso. Roda todos os mutantes. 2 min em node. |
| `//eval:porteelenco` | morto | Cada personagem e skin de ELENCO (porte3p.js) mira com a AK na postura do mandrake: coronha no ombro na medida do braço, rosto na arma sem focinho dentro dela, as duas mãos na arma, recarga sem girar, arma baixa por fora da barriga e braço fora do tronco. Roda no CI, por causa do tempo. Quem está fora da lista fica como antes. |
| `//eval:portelongas` | morto | O mandrake mira com cada arma longa como na prancha aprovada: olho na linha de visada, rosto na arma sem a luneta entrar nele, coronha no ombro e as duas mãos na arma, parado, andando, agachado, recarregando e no corpo de outro jogador. Na recarga, a mão esquerda tira o carregador daquela arma, e ele sai inteiro. A tabela de punhos bate com os GLBs do jogo. |
| `//eval:posters` | morto | Proporção dos posters e montagem manual real em Praça/Posto: identidade, suporte e sobreposição, mais5mutantes causais; docs/visual-consistency/POSTERS-MANUAIS.md. |
| `//eval:postura` | morto | Contrato de postura e movimento de quem segura arma: mão na arma, arma à frente e abaixo da cabeça, apoio livre, cotovelo humano, sem tremor correndo; Canarinho com cauda proporcional; dívida registrada encolhe, exceção declarada; mutantes provam as cláusulas. |
| `//eval:preparo` | morto | A partida inteira compila em paralelo atrás da tela de carregamento: cena, arma e passes de tela, com espera pela placa, prazo e sem prender o alvo quando algo falha (PRE1 a PRE5). |
| `//eval:profile-character` | morto | perfil público fica legível sem arena; personagem vem da projeção autorizada e catálogo real, sem fallback inventado |
| `//eval:rede3p` | morto | Snapshot v9 até o rig real: crouch, recarga por borda e prazo monotônico, dança e ordenação; treze mutantes causais. |
| `//eval:reloadclips` | morto | Contrato de recarga da família inteira: todo personagem fixado tem de trazer reload_rifle E reload_pistol no pacote do Studio, com o inventário inteiro conferido e cobertura completa exigida no CI (self-test com os mutantes registrados). |
| `//eval:remotos3p` | morto | Snapshot e eventos animam inclinação, dano, morte e saque remotos; quatro mutantes comprovam as entradas. |
| `//eval:render` | morto | Abre o Escadão no navegador e cobra que a placa aceite todo programa do render, com e sem WebGL2 (REN1), e que a luz do céu já esteja assada quando a partida aparece, mais escura embaixo de telhado do que na rua (REN2). REN7 cobra linha escura sem cor na borda do quadro. |
| `//eval:retratohero` | morto | Retrato hero só para ids com arquivo (ops-diag #1231). Mutantes: hero-fantasma, helper-cego e consumidor-cru. |
| `//eval:rig-census` | morto | Deformação de skin nunca piora: censo CPU (5 poses sintéticas + clipes em 8 instantes) dos 74 corpos + 26 skins, tetos congelados por sha (tools/eval/rig-census-tetos.json, só descem), GLB novo no estrito 3,5×/2,5×, legado acima do estrito no próprio teto; 6 mutantes. |
| `//eval:rotas` | morto | ADR 0008: cada tela do hub tem rota fixa; ida e volta da tabela, link antigo, 301 do borda.json, abas da comunidade e &#60;base href&#62;. Os mutantes provam que cada item morde. |
| `//eval:rotas-browser` | morto | Deep-link, link antigo e voltar do navegador no hub de verdade. Precisa de BASE com tools/eval/serve.mjs numa porta própria. |
| `//eval:servertraffic` | morto | Classificação de user-agent da contagem de borda (src/lib/server-traffic.mjs): bots de busca/IA/preview/automação fora, navegador interno de app (app/tiktok, app/instagram…) nomeado e continuando como browser. Nunca esteve em script desde a #988. |
| `//eval:shareorigin` | morto | Links publicados usam corosol.to para compartilhar, enquanto canonical, OG e sitemap permanecem no host www; mutantes cobrem origem e SEO. |
| `//eval:shot-final-pose` | morto | Emissão FP após pose/câmera finais com SkinnedMesh; cobre fila DOM/rede, pooling, destino balístico e mutações causais. Não certifica arte. Serviço visual: docs/visual-consistency/SHOT-FINAL-POSE.md. |
| `//eval:skin-cobertura` | morto | SC1-SC6: a pintura equipada alcança a arma inteira (corpo, pente, ferrolho e peça separada pelo splitParts) em 1ª pessoa e o corpo de 3ª pessoa nasce com ela. Evidência: tools/eval/asset-evidence/skin-inspect-20261021/skin-3p-ab.jpg. Mutantes so-o-corpo e marca-em-tudo. |
| `//eval:smoke` | morto | BUG-185+186+187 (29/09): o tiro não solta fumaça (só clarão sutil (≤15% da tela)+faísca+tracer legível, nascendo à frente da câmera), impacto de bala sem poeira e a granada FAZ smoke — domo cinza acima do chão, opaco, que bloqueia visão, FOG1 ≤ céu. Mutantes: fumaca, sem-fx, sem-tracer, sem-nuvem, transparente, acima-do-ceu, enterrada, tracer-fantasma, fumaca-no-impacto, clarao-grande |
| `//eval:tp-cosmetic-source` | morto | Corpo efetivo e origem declarada das luvas; contrato em docs/visual-consistency/TP-COSMETIC-SOURCE.md. |
| `//eval:tp-drip-source` | morto | Fábrica Drip opt-in em memória: seleção explícita, atributos e bind preservados;7mutantes causais, controle de reindexação e2nominais. Não ativa variante distribuída nem aprova visual. |
| `//eval:tp-glove-origin` | morto | Handle da origem efetiva do corpo TP, cache isolado e variante única; contrato em docs/visual-consistency/TP-GLOVE-ORIGIN.md. Não aprova arte ou fit. |
| `//eval:tp-identity` | morto | Arma do bot e luva própria no corpo TP, GLBs reais em CPU; barreira fria, pacote completo, transientes e máscara preservados, mutantes causais e infra sem crédito. Sem aceite de raster. |
| `//eval:tpbackpedal` | morto | Sentido de recuo local no controlador real, preservando autoridade e poses fora do recuo; mutantes no-back, wrong-sign e player. |
| `//eval:tpcotovelo` | morto | O cotovelo em 3ª pessoa aponta para baixo e para fora, dobra para o lado do clipe, não salta entre quadros, a palma chega ao alvo e a arma não treme correndo, nos corpos de referência e nas skins com gripProfile. Mutantes: polo-invertido, dobra-torcida, treme, alcance-ignorado, ik-mudo, alvo-do-idle, quique-cru, clamp-de-uma-vez, poucas-passadas |
| `//eval:tpguardamao` | morto | A palma de apoio em 3ª pessoa cai sob o guarda-mão de cada arma longa, longe do carregador, e a tabela gerada bate com a malha. Mutantes: formula-antiga, pente, unidade, cano, longe, excecao-por-skin |
| `//eval:tpjumpownership` | morto | Ownership de salto interrompido e retorno com guards reais; CPU sem aprovação de pose, física ou Gamewire. |
| `//eval:tplocalshot` | morto | Evento local de tiro TP, fase original, retorno parado e expiração no Game/controlador reais; prova CPU limitada sem aceite de arte. |
| `//eval:tppistola-giro` | morto | Braço da pistola não gira sozinho parado (restauração antes do mixer) e o saque não passa dos 17,2° do desenho. A restauração tem prova própria em --verificar-mutante. Mutante: guarda-girado |
| `//eval:tpporte` | morto | Com ?porte=1234, o mandrake com AK segura a arma como nas pranchas aprovadas: arma presa na mão, cano parado, correndo e recarregando, olho na mira, dedo no gatilho, pente na mão e tiro sem atraso; sem a chave, com pistola e em quem está fora de ELENCO nada muda. Roda a régua, o jogo sem a chave e todos os mutantes. 40 s em node. |
| `//eval:tpquadril180` | morto | O mesmo giro dá a mesma pose em qualquer rumo do mapa: quadril e cano quadro a quadro iguais saindo de 0°, ±170° e 530°, com o ângulo acumulado ou em ±180°, e o quadril ainda atrasa e alcança. Mutantes rumo-sem-volta e quadril-colado. 4 s em node. |
| `//eval:tprajada` | morto | lane 1, 13/10: rajada 3P (SP e Netcode.updateRemoteBot) reiniciava o fadeIn do shoot a cada tiro e o mixer completava com a bind (peso 0,28, mão L a 30 cm). Mutante: fade |
| `//eval:tprajada:salto` | morto | TPR5a, com a awp, tem que passar e reprovar sem a restauração dos braços antes do mixer (o salto do IK). Na ak o salto não chega ao teto de 2 cm |
| `//eval:tpreloadpaired` | morto | Regressão CPU da recarga pareada: GLBs e AnimationMixer reais, sem render. |
| `//eval:transport-stream` | morto | Enquadramento e limite do stream WebTransport com mutante de regressao; nao mede rede real. |
| `//eval:treta-vitrine` | morto | Vitrine SKINS NOVAS na aba JOGAR com a API da loja simulada. Precisa de BASE com tools/eval/serve.mjs numa porta própria. |
| `//eval:troca3p` | morto | Trocar de arma em 3ª pessoa: a mão guarda a velha no lugar dela, sai dali com a nova e nada salta, em quem joga e em quem vê, parado, correndo, com granada, no meio da recarga e mudando de ideia; a arma nova está pronta quando o tiro libera. Game, Netcode e corpos reais. Roda todos os mutantes. 1 min em node. |
| `//eval:ui-v3` | morto | Treta Pop (UI v3): tokens, fontes, padrão sem query, rollback ?ui=legacy e componentes contra o pacote design/treta-pop-2026-10-14; --mutantes prova que cada cláusula morde. |
| `//eval:ui-v3:carregamento` | morto | Carregamento VS Treta Pop (telas 04, 14, 20) no Chrome com a partida real e os GLBs presos: forma por tamanho de time, elenco sorteado, barra única do LoadingManager, 4 telas, PT e EN, vagas online; --mutantes prova cada cláusula. |
| `//eval:ui-v3:hud` | morto | HUD Treta Pop (telas 05, 13 e 21) numa partida viva no Chrome: retratos vivo/morto, placar, vida, munição tabular, killfeed com headshot, dicas que somem, chat com abas e menu no nome, placar sem ping inventado, toque com alvos de 44 px; --mutantes prova cada cláusula. |
| `//eval:ui-v3:lobby` | morto | Lobby Treta Pop (telas 02, 18 e 26) no Chrome: abas sem PASSE, ajustes com rótulo, JOGAR direto sem o Pronto pra treta, personagem no centro, party e quests honestas, PT e EN, 4 telas, gire o celular e rollback ?ui=legacy; --mutantes prova cada cláusula. |
| `//eval:ui-v3:lobby-flavio` | morto | Painel da Operação Flávio no lobby medido no Chrome em 6 telas: primeiro painel, acima da caça ao Javaporco, sem cobrir nada e com a arte carregada; Quests e Novidades de skins embaixo de Amigos online sem entrar na partida (sem a coluna da direita, Quests fica na esquerda); história com arte e sem rolagem, Escape devolve o foco, JOGAR entra no operacao_flavio; --mutantes prova cada cláusula. Arte: npm run gen:lobby-flavio-arte (GPU). |
| `//eval:ui-v3:modos` | morto | Modo e mapa Treta Pop (telas 03 e 19) no Chrome: tela cheia, modo e mapa mudam a partida de verdade, busca, favoritos, NOVO com data real, aleatório, passos e segmentos, um primário, JOGAR, 4 telas, alvos de 44 px, PT e EN, rollback ?ui=legacy e o ＋ da escalação fora do nome; --mutantes prova cada cláusula. |
| `//eval:ui-v3:perfil` | morto | Perfil e carreira Treta Pop (telas 10 e 11) no Chrome com APIs simuladas: cartão, edição ao lado com prévia ao vivo e settings sem chute, um lima por tela, números iguais aos do backend, partidas e patente, clã e convite, PT e EN, 4 telas e toque de 44 px; ?ui=legacy mantém a tela anterior. |
| `//eval:ui-v3:splash` | morto | Splash Treta Pop (tela 01) no Chrome: arte em cover no primeiro quadro sem JS, etapas iguais aos sinais reais, JOGAR/ENTER, PT e EN, 4 telas e logo inteiro nas 6 artes; --mutantes prova cada cláusula. |
| `//eval:urlassinada` | morto | Alerta #17: link pré-assinado de CDN (task record do Tripo/Meshy com Key-Pair-Id, X-Amz-Signature ou X-Goog-Signature na query) não entra em arquivo versionado, de qualquer tamanho, nem no worktree nem no índice; o erro cita só arquivo:linha, nunca a URL. Mutantes: url-assinada, url-assinada-grande e url-assinada-indice. |
| `//eval:vidrosempasse` | morto | Vidro de prop do mapa não traz &#96;transmission&#96; do GLB para o jogo: o three redesenharia toda a cena opaca em todo quadro. O vidro continua transparente e com a opacidade do acervo. Roda com quatro mutantes. |
| `//eval:vm-carregador-repete` | morto | R1 da fila K: a amostra do carregador sai igual com e sem render entre o passo e a medida (bindMatrixInverse velho); mutante pose-velha |
| `//eval:vm-enquadramento-idle` | morto | dono 10/11 (#1298/#1315): pistola pintada pequena, longe e vista por trás. FP parado no jogo real, 26 armas sem pintura + pistol/ak/m4/scar pintadas, em 16:9 e 3:2: arma dentro da tela com margem (longas saem só por baixo/direita), tamanho são, braço não domina a pistola, e a pintada com o centro, a área (±20%) e o eixo do cano (≤15°) da referência sem pintura (fuzis: AK golden aprovada). Local (navegador + catálogo pago); --assar grava o placar. Mutantes: pistola-longe, pistola-girada, fuzil-fora |
| `//eval:vm-enquadramento-placar` | morto | CI do eval:vm-enquadramento-idle: placar assado medido sobre o vmconfig/GLBs atuais, cobrindo 16:9 e 3:2 × 26 armas + 4 pintadas, toda célula re-julgada VERDE. Hash também cobre PISTOLS, CFG.len e a pintura de cada célula. Mutantes: goldframe-antigo, len-do-molde, outra-pintura, sem-pistola-pintada, celula-duplicada, pistola-longe |
| `//eval:vm-launch` | morto | chave tudo-ou-nada do viewmodel: VM_LAUNCH só com as 26 armas + granada ready, e o runtime não ativa pela metade (dono, 23/09/2026) |
| `//eval:vm-manga-oca` | morto | ponta da manga K nunca no quadro, em todo clipe e no arco de saque (crítico cego r2, 23/09/2026); mutantes sem-extensao e extensao-curta ficam vermelhos |
| `//eval:vm-maos-armas` | morto | mãos do time iguais em toda arma (BUG-85, #1128): as 26 armas de WEAPON_IDS em cada rota servida (padrão e com pintura) e a faca, GLB real; identidade por facção e rig de mão da linha (A golden, K fábrica, L faca); a pistola pintada fica no X18 da fábrica, sem dívida declarada. Sem catálogo privado as rotas fab# saem NÃO MEDIDAS; eval:vm-maos-armas-catalogo as exige. O controlador exige nominal e cada caso de HAND_CASES, com recibos de aplicação e failset exato; erros de CLI/I/O/infra não contam como detecção. |
| `//eval:vm-maos-time` | morto | mãos por time em todo viewmodel (26 armas, faca K e L, granada, AK golden) × facção jogável, no jogo real: atlas do time e a mesma cor de luva/manga em todas as armas; escala do motivo na tela golden × AK K (±15%, sonda); mutantes golden-sem-time, faca-time-errado, atlas-trocado |
| `//eval:vm-orientacao` | morto | malha da arma de trás para frente (ICP girado 180°: sks/mosin/svd/m400, crítico cego L3–L5 23/09/2026); mutante original = catálogo Codex fica vermelho |
| `//eval:vm-pente-na-mao` | morto | carregador/clipe visível na mão durante a recarga, no jogo real, com piso medido na AK golden (VM-FIX-MAGS) |
| `//eval:vm-placar` | morto | PORTÃO DA #679: o alvo fica visível ao mirar em TODO o catálogo (26 armas) em 3:2 E 16:9. As réguas de imagem (vm-reguas) precisam do catálogo privado e de navegador, então o CI cobra o placar assado: P1 medido sobre as entradas atuais (tocar pose/fov/limiar sem remedir = vermelho nos dois aspectos), P2 vermelho com dono, P3 vermelho novo ou piorado com VM_LAUNCH. Mutantes: placar-velho, sem-dono, chave-ligada, celula-nova, pose-defeituosa (devolve a receita de foco do ADS sem o off[1]=-0,08) e quadro-pistola (goldFrame da PT-38 fora do placar) |
| `//eval:vm-rede` | morto | Fixture do viewmodel publicado no portão de armas (CI 17/11: 500, ECONNRESET e timeout em rajada): 5xx, conexão cortada e timeout voltam com espera exponencial e teto; 404 e bytes/sha256 fora do manifesto reprovam na 1ª ida; concorrência limitada; erro final lista cada tentativa. Mutantes: sem-retry, retenta-404, retenta-bytes-errados, sem-checar-bytes, sem-limite. |
| `//eval:vm-relevo-luva` | morto | LUVA 1P (docs/visual-consistency/LUVA-1P.md): a cor do time não apaga costura, painéis e pregas da luva da fábrica. Sem isto a mão vira massa lisa. |
| `//eval:vm-reload-prop-snap` | morto | Pente e cartucho da SKS (e a cinta da LMG) voltavam à pose de bind no último quadro da recarga e cruzavam a tela no fade para o idle. |
| `//eval:vm-serving-prod` | morto | entrega privada do viewmodel em produção: publicado (dist ou --url=) bate com o manifesto por SHA-256, cabeçalhos e vínculo com VM_BYTES; docs/reports/VM-ENTREGA-PRODUCAO.md |
| `//eval:vm-teto` | morto | dono 30/09: em monitor grande a arma crescia sem limite. Acima de 1920 px de largura ela para de crescer, ancorada no canto; ADS e telas menores intactos. Mutante: sem-teto |
| `//eval:vm-troca-sem-legado` | morto | Playtest 06/11: a 1ª troca para a secundária ia ao legado antes do autorado. O jogo monta oculto o pacote da primária e da secundária (prime); navegador real com catálogo local. Mutante sem-prime (?vmprime=0) mostra o legado. |
| `//eval:weapon-passe` | morto | PAS1-PAS8: recompensas fora da loja e orçamento; textura de corpo dentro de PATTERN_TEXTURE_BUDGET; posse e equipamento; pintura M4/SCAR; LAM0-LAM4: faca do passe com lâmina de aço original, pintura só no cabo/guarda e marcas só gravadas na lâmina (1P e 3P). Mutantes causais, incl. lamina-envelopada, marcas-no-cabo e letreiro-branco. |
| `//eval:weapon-preview-video` | morto | PV1-PV8: 40 skins de AK/pistola têm WEBM VP9 960x540 próprio; a loja troca a fonte por item/pack e o mutante compartilhado precisa reprovar. |
| `//eval:weapon-skin-body` | morto | WB1: toda imagem pintada fica dentro da silhueta renderizada do corpo da arma nas duas laterais; o mutante extravasar amplia os planos 2,4x e precisa reprovar. |
| `//eval:wfcheckout` | morto | Job que só lê histórico ou poucos arquivos faz checkout leve. Mutantes: checkout-pesado, registro-orfao, merge-sem-blob e steam-source-default. |
| `//eval:wfpurge` | morto | Purge da Cloudflare no prod-watch é best-effort (token sem zona não derruba o probe). Mutantes: parse-cru, sem-continue e purge-mudo. |
| `//eval:xpixel` | morto | Código-base do pixel do X insere o &#60;script&#62; do uwt.js (ops-diag #1231: insertBefore recebia a função twq). Mutante: insere-funcao. |
| `//gen:brasilia-ceu` | morto | Assa a luz do céu e o rebote da Praça HD em kit/ceu-assado.webp, com as peças do disco, sem navegador. Refazer quando a C30 de eval:brasilia_hd reprovar. Cerca de 2 min com 10 núcleos. |
| `//gen:pack-media` | morto | Avatar, hero, recorte e vídeo de seleção dos personagens de pack Studio, renderizados no charvideo.html (BASE com /packs/ servido). Resultado: tools/eval/char-result-stills.mjs. |
| `//mut:mantle` | morto | MNT2 recusa teto de 0,60 m e MNT3 detecta ilha sintética aberta sem a trava de território. |
| `//studio:pack` | morto | Verify and install immutable Studio packs locally; installation never enables runtime loading. |
| `anims` | one-off | .claude/skills/fabrica-personagens/SKILL.md:86; CHANGELOG.md:2562; demais no registro (31 no total) |
| `anims:check` | portao-ci | tools/eval/suites.mjs#HOOK; tools/eval/suites.mjs#core; demais no registro (18 no total) |
| `anims:merge` | one-off | tools/eval/baked-states-check.mjs:281; tools/import-baked-states.mjs:7; demais no registro (4 no total) |
| `anims:merge:check` | portao-ci | tools/eval/suites.mjs#HOOK; tools/eval/suites.mjs#core; demais no registro (15 no total) |
| `arch` | portao-ci | .github/workflows/autofix.yml#autofix; .claude/skills/bug-hunt/SKILL.md:191; demais no registro (63 no total) |
| `arch:check` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#HOOK; demais no registro (59 no total) |
| `arch:check:release` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:502; demais no registro (6 no total) |
| `arch:release` | one-off | tools/eval/contagens-pr-check.mjs:169; tools/eval/contagens-pr-check.mjs:85; demais no registro (3 no total) |
| `assert:assets` | one-off | CHANGELOG.md:272; CHANGELOG.md:61; demais no registro (29 no total) |
| `assets:inventory` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `assets:inventory:check` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `audio` | one-off | .claude/skills/graphify/SKILL.md:160; .claude/skills/graphify/SKILL.md:162; demais no registro (957 no total) |
| `audio:ab` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `audio:boom:guns` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `audio:check` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (29 no total) |
| `audio:firearms:cc0` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `audio:game:local` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `audio:inventario` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `audio:inventario:autoteste` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `audio:shortlist` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `audio:shortlist:autoteste` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (4 no total) |
| `bot:brain:check` | one-off | docs/docs/botbrain.md:21; docs/docs/botbrain.md:44; demais no registro (6 no total) |
| `bot:invasao_morro` | one-off | docs/maps/invasao-do-morro.md:83 |
| `bot:record` | one-off | docs/docs/botbrain.md:42; docs/i18n/en/docusaurus-plugin-content-docs/current/botbrain.md:44 |
| `bot:train` | one-off | docs/docs/botbrain.md:43; docs/i18n/en/docusaurus-plugin-content-docs/current/botbrain.md:45 |
| `brasoes:versao` | one-off | tools/eval/brasao-versao-check.mjs:107; tools/gen-brasoes-versao.mjs:37 |
| `build` | portao-ci | .github/workflows/ci.yml#setup; .github/workflows/gauntlet-captura.yml#captura; demais no registro (1102 no total) |
| `build:cf` | portao-ci | .github/workflows/cf-preview.yml#preview; .github/workflows/cf-prod-deploy.yml#deploy; demais no registro (32 no total) |
| `cabecas` | one-off | .claude/skills/fabrica-personagens/SKILL.md:88; public/js/data/cabecas-hitbox.js:1; demais no registro (15 no total) |
| `cabecas:prancha` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `capture:escadaopreview` | captura | Comando de captura; execução manual. |
| `capture:mansaopreview` | captura | Comando de captura; execução manual. |
| `capture:map-evidence` | captura | Comando de captura; execução manual. |
| `capture:urban-catalog-fit` | captura | docs/visual-consistency/NORMAIS-PERSONAGENS.md:100; tools/eval/urban-catalog-fit-matrix.mjs:278; demais no registro (3 no total) |
| `capture:vm-arsenal-video` | captura | Comando de captura; execução manual. |
| `capture:vm-dmr` | captura | Comando de captura; execução manual. |
| `capture:vm-lmg-final` | captura | Comando de captura; execução manual. |
| `capture:vm-p90-final` | captura | Comando de captura; execução manual. |
| `capture:vm-pistol-deagle` | captura | Comando de captura; execução manual. |
| `capture:vm-pistol-revolver` | captura | Comando de captura; execução manual. |
| `capture:vm-precision` | captura | Comando de captura; execução manual. |
| `capture:vm-rifle-akm` | captura | Comando de captura; execução manual. |
| `capture:vm-rifle-awp` | captura | Comando de captura; execução manual. |
| `capture:vm-rifle-carbine` | captura | Comando de captura; execução manual. |
| `capture:vm-rifle-famas` | captura | Comando de captura; execução manual. |
| `capture:vm-rifle-g3` | captura | Comando de captura; execução manual. |
| `capture:vm-rifle-m4` | captura | Comando de captura; execução manual. |
| `capture:vm-rifle-m400` | captura | Comando de captura; execução manual. |
| `capture:vm-rifle-m92` | captura | Comando de captura; execução manual. |
| `capture:vm-rifle-md97` | captura | Comando de captura; execução manual. |
| `capture:vm-rifle-scar` | captura | Comando de captura; execução manual. |
| `capture:vm-rifle-tavor` | captura | Comando de captura; execução manual. |
| `capture:vm-shotgun-final` | captura | Comando de captura; execução manual. |
| `capture:vm-smg-mp5` | captura | Comando de captura; execução manual. |
| `capture:vm-smg-uzi` | captura | Comando de captura; execução manual. |
| `cf:paridade` | one-off | docs/runbooks/MIGRACAO-CLOUDFLARE.md:276 |
| `changelog:check` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (7 no total) |
| `check:borda` | portao-ci | package.json#build:cf; CHANGELOG.md:66; demais no registro (8 no total) |
| `check:deploy` | one-off | .github/workflows/ci.yml:506; CHANGELOG.md:108; demais no registro (83 no total) |
| `check:fast` | portao-ci | .github/workflows/csbrasil-bot-build-fix.yml#propose; .claude/skills/bug-hunt/SKILL.md:268; demais no registro (279 no total) |
| `check:juncao` | portao-ci | .github/workflows/juncao-staging.yml#juncao; .github/workflows/juncao-staging.yml:56; demais no registro (9 no total) |
| `check:prepush` | portao-ci | .githooks/pre-push; .githooks/pre-push:116; demais no registro (12 no total) |
| `check:seo` | one-off | .claude/skills/bug-hunt/SKILL.md:270; .claude/skills/bug-hunt/references/gabaritos.md:104; demais no registro (10 no total) |
| `check:visual:browser` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `check:visual:private` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `check:vm` | one-off | CHANGELOG.md:4268; docs/viewmodels/pistola-pintada-fabrica.md:72; demais no registro (19 no total) |
| `check:web` | one-off | docs/reports/VISUAL-RELEASE-CONTINUATION-20261031.md:619; docs/reports/VISUAL-RELEASE-CONTINUATION-20261031.md:632; demais no registro (4 no total) |
| `cleanup:vm-precision` | one-off | tools/viewmodels/prepare_precision_preview.mjs:39; tools/viewmodels/prepare_precision_preview.mjs:83 |
| `context:check` | one-off | docs/docs/instrumentacao-ai.md:200 |
| `copy-wasm` | portao-ci | package.json#build; package.json#dev; demais no registro (7 no total) |
| `dev` | portao-ci | .github/workflows/smoke-web.yml#chat-desktop; .github/workflows/smoke-web.yml#smoke; demais no registro (227 no total) |
| `docs` | portao-ci | .github/workflows/autofix.yml#autofix; .claude/skills/gauntlet-fps/SKILL.md:29; demais no registro (1219 no total) |
| `docs:check` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#HOOK; demais no registro (89 no total) |
| `docs:check:autoria` | portao-ci | .github/workflows/ci.yml#autoria-na-main; .github/workflows/ci.yml:1385; demais no registro (3 no total) |
| `docs:check:release` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:499; demais no registro (7 no total) |
| `docs:release` | portao-ci | .github/workflows/release.yml#bump-tag-release; tools/eval/contagens-pr-check.mjs:169; demais no registro (4 no total) |
| `eval:abateshud` | portao-ci | tools/eval/suites.mjs#fast; CHANGELOG.md:278; demais no registro (8 no total) |
| `eval:account-modal` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:76; docs/CI-EVALS-INVENTARIO-2026-12.md:808 |
| `eval:ads1p-linha` | regua-regra | CHANGELOG.md:4696; docs/CI-EVALS-INVENTARIO-2026-12.md:77; demais no registro (4 no total) |
| `eval:ads1p-public` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; tools/eval/suites.mjs#deploy; demais no registro (13 no total) |
| `eval:ads1p-runtime-public` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; .github/workflows/ci.yml:921; demais no registro (5 no total) |
| `eval:akmangagpu` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:80; docs/CI-EVALS-INVENTARIO-2026-12.md:808; demais no registro (4 no total) |
| `eval:amazonia` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (11 no total) |
| `eval:amazonia-8x8` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:808; docs/CI-EVALS-INVENTARIO-2026-12.md:82 |
| `eval:amazonia-rota` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:809; docs/CI-EVALS-INVENTARIO-2026-12.md:83 |
| `eval:ambience` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:809; docs/CI-EVALS-INVENTARIO-2026-12.md:84; demais no registro (8 no total) |
| `eval:ambience-registry` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:809; docs/CI-EVALS-INVENTARIO-2026-12.md:85; demais no registro (4 no total) |
| `eval:analytics` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (5 no total) |
| `eval:apilocal` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (5 no total) |
| `eval:apis` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; package.json#check:borda; demais no registro (13 no total) |
| `eval:arena-mode` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:arma-orientacao` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:809; docs/CI-EVALS-INVENTARIO-2026-12.md:89; demais no registro (3 no total) |
| `eval:armadura` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:armas` | portao-ci | .github/workflows/portao-browser.yml#portao-armas; scripts/ci/gatilho.mjs#portao; demais no registro (12 no total) |
| `eval:art-002` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:asset-integrity` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:810; docs/CI-EVALS-INVENTARIO-2026-12.md:92; demais no registro (8 no total) |
| `eval:asset-pago-resil` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (5 no total) |
| `eval:assetfetch` | portao-ci | package.json#check:borda; tools/eval/suites.mjs#deploy; demais no registro (8 no total) |
| `eval:assetinventory` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; .github/workflows/ci.yml:388; demais no registro (5 no total) |
| `eval:assetrev` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:96; demais no registro (8 no total) |
| `eval:atacadao` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:97; demais no registro (4 no total) |
| `eval:atacadao-browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:810; docs/CI-EVALS-INVENTARIO-2026-12.md:98 |
| `eval:atacadao-browser:compare` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:810; docs/CI-EVALS-INVENTARIO-2026-12.md:99 |
| `eval:audio-pack-character-voice` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:100; docs/CI-EVALS-INVENTARIO-2026-12.md:811 |
| `eval:audioalcance` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (11 no total) |
| `eval:audioannouncer` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:audiocapacidade` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:audioenvelope` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:audioespacial` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:audioeventos` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (5 no total) |
| `eval:audiofablocal` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:audiofurollback` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#deploy; demais no registro (9 no total) |
| `eval:audiomarcas` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#audio; demais no registro (7 no total) |
| `eval:audioprivate` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:audioproc` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (13 no total) |
| `eval:audioruntimeassets` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:audiotakes` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (5 no total) |
| `eval:audiounlock` | regua-regra | CHANGELOG.md:112; docs/CI-EVALS-INVENTARIO-2026-12.md:113; demais no registro (3 no total) |
| `eval:audiovoicemix` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:authored-capture` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:115; docs/CI-EVALS-INVENTARIO-2026-12.md:811; demais no registro (3 no total) |
| `eval:authored-draw-timing` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:116; docs/CI-EVALS-INVENTARIO-2026-12.md:811; demais no registro (4 no total) |
| `eval:authored-game-ctx` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:117; docs/CI-EVALS-INVENTARIO-2026-12.md:812; demais no registro (3 no total) |
| `eval:authored-locomotion` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#deploy; demais no registro (21 no total) |
| `eval:authored-transition` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:119; docs/CI-EVALS-INVENTARIO-2026-12.md:812; demais no registro (6 no total) |
| `eval:authored-transition:poses` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:authored-vm` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:120; docs/CI-EVALS-INVENTARIO-2026-12.md:812; demais no registro (6 no total) |
| `eval:authored-weight` | regua-regra | docs/visual-consistency/PESO-1P.md:47; package.json#check:vm |
| `eval:autoReload` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:121; demais no registro (4 no total) |
| `eval:autofix` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (15 no total) |
| `eval:awpscope` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (5 no total) |
| `eval:backendhints` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (8 no total) |
| `eval:baked-manifest` | regua-regra | Comando contém chamada explícita de mutação; preservar para revisão. |
| `eval:ballistics-falloff` | portao-ci | package.json#check:borda; tools/eval/suites.mjs#deploy; demais no registro (12 no total) |
| `eval:blueprint` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:390; demais no registro (4 no total) |
| `eval:boca-cano` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (11 no total) |
| `eval:boot` | portao-ci | .github/workflows/portao-browser.yml#portao-core; scripts/ci/gatilho.mjs#portao; demais no registro (43 no total) |
| `eval:boot-sem-partida` | portao-ci | tools/eval/suites.mjs#fast; public/js/main.js:423; demais no registro (4 no total) |
| `eval:bootmutantverdict` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (5 no total) |
| `eval:bootorcamento` | portao-ci | tools/eval/suites.mjs#browser; tools/eval/suites.mjs#deploy; demais no registro (19 no total) |
| `eval:bordaperto` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:414; demais no registro (5 no total) |
| `eval:bot-ceu` | portao-ci | tools/eval/suites.mjs#deploy; tests/fixtures/eval-suites-baseline.json:565; demais no registro (7 no total) |
| `eval:bot-combat-loop` | portao-ci | tools/eval/suites.mjs#deploy; docs/CI-EVALS-INVENTARIO-2026-12.md:130; demais no registro (5 no total) |
| `eval:bot-crouch-geometry` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:bot-moving-loops` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:132; docs/CI-EVALS-INVENTARIO-2026-12.md:813; demais no registro (3 no total) |
| `eval:bot-olho` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:bot-pellets` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:bot-shot-direction` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:botfaca` | portao-ci | tools/eval/suites.mjs#fast; CHANGELOG.md:294; demais no registro (7 no total) |
| `eval:bots` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:136; docs/CI-EVALS-INVENTARIO-2026-12.md:813; demais no registro (6 no total) |
| `eval:bots-perf` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; .github/workflows/ci.yml:1064; demais no registro (7 no total) |
| `eval:bots-perf:browser` | regua-regra | CHANGELOG.md:132; docs/CI-EVALS-INVENTARIO-2026-12.md:138; demais no registro (4 no total) |
| `eval:botsentidos` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:139; demais no registro (4 no total) |
| `eval:botsim-golden` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:140; demais no registro (6 no total) |
| `eval:bracocolete` | portao-ci | tools/eval/suites.mjs#fast; docs/ANIM-3P.md:289; demais no registro (8 no total) |
| `eval:brasao-versao` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#deploy; demais no registro (12 no total) |
| `eval:brasilia_hd` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (16 no total) |
| `eval:brasilia_hd_placa` | portao-ci | .github/workflows/portao-browser.yml#portao-praca; scripts/ci/gatilho.mjs#portao; demais no registro (7 no total) |
| `eval:build` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:142; docs/CI-EVALS-INVENTARIO-2026-12.md:813; demais no registro (3 no total) |
| `eval:calango-quadruped` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:144; demais no registro (4 no total) |
| `eval:camadas` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (17 no total) |
| `eval:camera-grip` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:145; docs/CI-EVALS-INVENTARIO-2026-12.md:814 |
| `eval:camera3p` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-b; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:cameraoclusao` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:campinho-browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:147; docs/CI-EVALS-INVENTARIO-2026-12.md:814 |
| `eval:campinho-integration` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:148; demais no registro (4 no total) |
| `eval:campo-contract` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:149; demais no registro (5 no total) |
| `eval:campo-uv` | portao-ci | .github/workflows/ci.yml#contratos-visuais-mapas; tools/eval/suites.mjs#deploy; demais no registro (13 no total) |
| `eval:campomorro-molde` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:151; demais no registro (5 no total) |
| `eval:capturecodex` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:capturecontroles` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:153; docs/CI-EVALS-INVENTARIO-2026-12.md:814 |
| `eval:cena` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:154; docs/CI-EVALS-INVENTARIO-2026-12.md:815; demais no registro (11 no total) |
| `eval:cfallowlist` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; .github/workflows/ci.yml:343; demais no registro (3 no total) |
| `eval:cfborda` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (14 no total) |
| `eval:cfparidade` | regua-regra | CHANGELOG.md:67; docs/CI-EVALS-INVENTARIO-2026-12.md:157; demais no registro (7 no total) |
| `eval:chao` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (19 no total) |
| `eval:char-thumbnail` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:159; docs/CI-EVALS-INVENTARIO-2026-12.md:815; demais no registro (5 no total) |
| `eval:character-game-evidence` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:160; docs/CI-EVALS-INVENTARIO-2026-12.md:815; demais no registro (3 no total) |
| `eval:character-normal-quality` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#deploy; demais no registro (19 no total) |
| `eval:character-normal-weld` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:162; docs/CI-EVALS-INVENTARIO-2026-12.md:816 |
| `eval:character-owned` | portao-ci | .github/workflows/ci.yml#operacao-flavio; .github/workflows/ci.yml:1038; demais no registro (4 no total) |
| `eval:character-preview-media` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:263; demais no registro (3 no total) |
| `eval:character-voice` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:165; docs/CI-EVALS-INVENTARIO-2026-12.md:816 |
| `eval:characterkit` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (13 no total) |
| `eval:charhard` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:167; docs/CI-EVALS-INVENTARIO-2026-12.md:816; demais no registro (5 no total) |
| `eval:charpbr` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:168; docs/CI-EVALS-INVENTARIO-2026-12.md:816 |
| `eval:charplastico` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:169; docs/CI-EVALS-INVENTARIO-2026-12.md:817 |
| `eval:charvideoframe` | portao-ci | package.json#eval:fora-do-ar; docs/CI-EVALS-INVENTARIO-2026-12.md:170; demais no registro (4 no total) |
| `eval:charvoice` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#deploy; demais no registro (13 no total) |
| `eval:chat` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (22 no total) |
| `eval:chat-mp` | one-off | CHANGELOG.md:6975; CHANGELOG.md:7036; demais no registro (7 no total) |
| `eval:check-sem-escrita` | portao-ci | tools/eval/suites.mjs#HOOK; tools/eval/suites.mjs#core; demais no registro (11 no total) |
| `eval:checkoutleitura` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#core; demais no registro (8 no total) |
| `eval:chromiumdeps` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:382; demais no registro (3 no total) |
| `eval:chupa-support-contact` | one-off | docs/reports/ART-002-CONTINUITY.md:103; docs/reports/ART-002-CONTINUITY.md:75; demais no registro (4 no total) |
| `eval:ci-sem-dono` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:cinematic-ui` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:175; docs/CI-EVALS-INVENTARIO-2026-12.md:817; demais no registro (3 no total) |
| `eval:cla-ssr` | portao-ci | .github/workflows/ci.yml#mapas-e-site; docs/CI-EVALS-INVENTARIO-2026-12.md:176; demais no registro (3 no total) |
| `eval:clans-sessao` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:client-snapshot-negotiation` | portao-ci | package.json#eval:netcodecbin; docs/CI-EVALS-INVENTARIO-2026-12.md:178; demais no registro (6 no total) |
| `eval:client-ticket-fallback` | portao-ci | package.json#eval:client-snapshot-negotiation; docs/CI-EVALS-INVENTARIO-2026-12.md:179; demais no registro (5 no total) |
| `eval:codigo-da-pagina` | portao-ci | tools/eval/suites.mjs#core; tools/eval/suites.mjs#fast; demais no registro (5 no total) |
| `eval:comentario` | portao-ci | tools/eval/suites.mjs#HOOK; tools/eval/suites.mjs#core; demais no registro (18 no total) |
| `eval:community-header` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:181; docs/CI-EVALS-INVENTARIO-2026-12.md:818 |
| `eval:community-inbox` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (7 no total) |
| `eval:compartilhar` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (5 no total) |
| `eval:compartilhar-browser` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:184; docs/CI-EVALS-INVENTARIO-2026-12.md:819 |
| `eval:construtor-input` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:185; docs/CI-EVALS-INVENTARIO-2026-12.md:819; demais no registro (6 no total) |
| `eval:contagem` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:186; docs/CI-EVALS-INVENTARIO-2026-12.md:819 |
| `eval:contagens-pr` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#core; demais no registro (14 no total) |
| `eval:convidaamigos` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (6 no total) |
| `eval:corrego-contract` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:189; demais no registro (8 no total) |
| `eval:corrego-graffiti-mount` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:190; demais no registro (4 no total) |
| `eval:corrego-ponte` | one-off | CHANGELOG.md:6772; CHANGELOG.md:7114; demais no registro (5 no total) |
| `eval:corrego-superficie` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:192; demais no registro (6 no total) |
| `eval:corrego-water` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:193; demais no registro (5 no total) |
| `eval:cs16` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:194; docs/CI-EVALS-INVENTARIO-2026-12.md:820 |
| `eval:cspwasm` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:195; docs/CI-EVALS-INVENTARIO-2026-12.md:820 |
| `eval:ctfbandeira` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:ctfhud` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:196; demais no registro (6 no total) |
| `eval:ctflabels` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; tools/eval/suites.mjs#fast; demais no registro (11 no total) |
| `eval:ctfround` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:198; demais no registro (7 no total) |
| `eval:ctfwin` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:199; demais no registro (8 no total) |
| `eval:ctrlw` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:200; docs/CI-EVALS-INVENTARIO-2026-12.md:820; demais no registro (4 no total) |
| `eval:ctrlwlifecycle` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:166; demais no registro (3 no total) |
| `eval:dautelemetria` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (5 no total) |
| `eval:death-camera-consistency` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#deploy; demais no registro (16 no total) |
| `eval:deathcam` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:204; docs/CI-EVALS-INVENTARIO-2026-12.md:820 |
| `eval:decal-ink` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:205; demais no registro (7 no total) |
| `eval:deploygate` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (14 no total) |
| `eval:deps` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:510; demais no registro (6 no total) |
| `eval:devport` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:208; docs/CI-EVALS-INVENTARIO-2026-12.md:821; demais no registro (4 no total) |
| `eval:dificuldade` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:209; demais no registro (4 no total) |
| `eval:dispose` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#jogo; demais no registro (10 no total) |
| `eval:dmgdir` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:211; demais no registro (5 no total) |
| `eval:docs-hreflang` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:505; demais no registro (3 no total) |
| `eval:docsautoria` | portao-ci | tools/eval/suites.mjs#HOOK; tools/eval/suites.mjs#core; demais no registro (12 no total) |
| `eval:drop` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; .github/workflows/ci.yml:312; demais no registro (3 no total) |
| `eval:duel-metrics` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:economia` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:economia-dedicada` | portao-ci | tools/eval/suites.mjs#fast; docs/ECONOMIA-PARTIDA.md:162; demais no registro (5 no total) |
| `eval:economia-jogo` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; tools/eval/suites.mjs#fast; demais no registro (13 no total) |
| `eval:edgecache` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (13 no total) |
| `eval:emotepartida` | portao-ci | scripts/ci/gatilho.mjs#portao; tools/eval/ci-navegador.json; demais no registro (12 no total) |
| `eval:emotes` | portao-ci | scripts/ci/gatilho.mjs#portao; tools/eval/ci-navegador.json; demais no registro (12 no total) |
| `eval:emotes-mocap` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-b; tools/eval/suites.mjs#fast; demais no registro (14 no total) |
| `eval:emotes-roster` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-b; .github/workflows/ci.yml:1233; demais no registro (8 no total) |
| `eval:entrada` | portao-ci | .github/workflows/portao-browser.yml#portao-controles; scripts/ci/gatilho.mjs#portao; demais no registro (8 no total) |
| `eval:envruntime` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:error-console` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (16 no total) |
| `eval:escadao-browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:226; docs/CI-EVALS-INVENTARIO-2026-12.md:821 |
| `eval:escadao-casa-central` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:227; demais no registro (5 no total) |
| `eval:escadao-casas-conflito` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:228; demais no registro (4 no total) |
| `eval:escadao-conflict-home` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:229; demais no registro (4 no total) |
| `eval:escadao-contract` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:230; docs/CI-EVALS-INVENTARIO-2026-12.md:821; demais no registro (3 no total) |
| `eval:escadao-descent` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:escadao-details` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:escadao-facade` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:233; docs/CI-EVALS-INVENTARIO-2026-12.md:822 |
| `eval:escadao-graph` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:435; demais no registro (4 no total) |
| `eval:escadao-home` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:escadao-menu` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:236; docs/CI-EVALS-INVENTARIO-2026-12.md:822 |
| `eval:escadao-mirante-abrigo` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:237; demais no registro (4 no total) |
| `eval:escadao-preview` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:238; docs/CI-EVALS-INVENTARIO-2026-12.md:822 |
| `eval:escadao-ring` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:239; docs/CI-EVALS-INVENTARIO-2026-12.md:822 |
| `eval:escadao-rota` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:240; docs/CI-EVALS-INVENTARIO-2026-12.md:823 |
| `eval:escadao-runtime` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:241; docs/CI-EVALS-INVENTARIO-2026-12.md:823 |
| `eval:escadao-spawn-egress` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:242; demais no registro (4 no total) |
| `eval:escadao-structure` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:escadao_hd` | portao-ci | tools/eval/suites.mjs#fast; docs/maps/kit-favela.md:77; demais no registro (6 no total) |
| `eval:escala` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:459; demais no registro (3 no total) |
| `eval:escala-casario` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:245; docs/CI-EVALS-INVENTARIO-2026-12.md:823; demais no registro (6 no total) |
| `eval:escala-favela` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:246; docs/CI-EVALS-INVENTARIO-2026-12.md:823; demais no registro (5 no total) |
| `eval:escala-lajes` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `eval:escolha-atrasada` | portao-ci | tools/eval/suites.mjs#core; tools/eval/suites.mjs#fast; demais no registro (5 no total) |
| `eval:estados3p` | portao-ci | tools/eval/suites.mjs#fast; CHANGELOG.md:32; demais no registro (15 no total) |
| `eval:estadosassados` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:eventos-partida` | portao-ci | .github/workflows/ci.yml#equipamento-tp-corpo; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:external-surface-binding` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:249; demais no registro (7 no total) |
| `eval:eyewear-fit` | portao-ci | package.json#eval:treta-eyewear; docs/CI-EVALS-INVENTARIO-2026-12.md:250; demais no registro (4 no total) |
| `eval:faca-porte` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:251; docs/CI-EVALS-INVENTARIO-2026-12.md:824; demais no registro (3 no total) |
| `eval:faccao` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:252; demais no registro (5 no total) |
| `eval:ferro-balcao` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#deploy; demais no registro (13 no total) |
| `eval:ferro-browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:254; docs/CI-EVALS-INVENTARIO-2026-12.md:824 |
| `eval:ferro-estrutura` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:255; docs/CI-EVALS-INVENTARIO-2026-12.md:824 |
| `eval:ferro-graffiti-quality` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:256; demais no registro (5 no total) |
| `eval:firing-cadence` | portao-ci | package.json#check:borda; tools/eval/suites.mjs#deploy; demais no registro (12 no total) |
| `eval:fixture` | portao-ci | tools/eval/suites.mjs#HOOK; tools/eval/suites.mjs#core; demais no registro (13 no total) |
| `eval:flashbang` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; tools/eval/suites.mjs#deploy; demais no registro (11 no total) |
| `eval:fora-do-ar` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:formatomelhorde` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:fragrestock` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:262; demais no registro (5 no total) |
| `eval:fumaca-ao` | portao-ci | scripts/ci/gatilho.mjs#portao; tools/eval/ci-navegador.json; demais no registro (7 no total) |
| `eval:funillobby` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:263; docs/CI-EVALS-INVENTARIO-2026-12.md:825 |
| `eval:fxFlash` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:264; demais no registro (6 no total) |
| `eval:game-pages` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:598; demais no registro (5 no total) |
| `eval:game-puro` | portao-ci | .github/workflows/ci.yml#equipamento-tp-corpo; tools/eval/suites.mjs#fast; demais no registro (5 no total) |
| `eval:gauntlet-rodizio` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:266; demais no registro (4 no total) |
| `eval:ge-007-cenario` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:384; demais no registro (4 no total) |
| `eval:ge-007-spawn` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `eval:geoheaders` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:267; docs/CI-EVALS-INVENTARIO-2026-12.md:825 |
| `eval:geoproxy` | portao-ci | package.json#check:borda; tools/eval/suites.mjs#deploy; demais no registro (12 no total) |
| `eval:glbpeso` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (8 no total) |
| `eval:gltf-validator` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:270; docs/CI-EVALS-INVENTARIO-2026-12.md:825; demais no registro (9 no total) |
| `eval:golden-barrel` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:271; docs/CI-EVALS-INVENTARIO-2026-12.md:825 |
| `eval:golden-skin-selection` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:272; docs/CI-EVALS-INVENTARIO-2026-12.md:826; demais no registro (4 no total) |
| `eval:goldsrc` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:273; docs/CI-EVALS-INVENTARIO-2026-12.md:826; demais no registro (3 no total) |
| `eval:grafite` | one-off | .github/workflows/portao-browser.yml:9; CHANGELOG.md:9655; demais no registro (18 no total) |
| `eval:grafite-area-audit` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:275; demais no registro (4 no total) |
| `eval:grafite-art-inventory` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:276; demais no registro (4 no total) |
| `eval:grafite-atual` | portao-ci | .github/workflows/portao-browser.yml#portao-core; scripts/ci/gatilho.mjs#portao; demais no registro (12 no total) |
| `eval:grafite-atual:prova` | portao-ci | .github/workflows/ci.yml#contratos-visuais-mapas; tools/eval/suites.mjs#deploy; demais no registro (13 no total) |
| `eval:grafite-curation` | portao-ci | .github/workflows/ci.yml#contratos-visuais-mapas; tools/eval/suites.mjs#deploy; demais no registro (14 no total) |
| `eval:grafite-editorial` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:280; demais no registro (8 no total) |
| `eval:grafite-fiel` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:281; docs/CI-EVALS-INVENTARIO-2026-12.md:826; demais no registro (7 no total) |
| `eval:grafite-mural-alpha` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:282; demais no registro (4 no total) |
| `eval:grafite-support` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:283; demais no registro (4 no total) |
| `eval:grafite-support-browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:284; docs/CI-EVALS-INVENTARIO-2026-12.md:827 |
| `eval:grafite:ar` | portao-ci | .github/workflows/portao-browser.yml#portao-core; scripts/ci/gatilho.mjs#portao; demais no registro (19 no total) |
| `eval:grafitelayout` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:286; demais no registro (8 no total) |
| `eval:granada-porte` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:287; docs/CI-EVALS-INVENTARIO-2026-12.md:827; demais no registro (3 no total) |
| `eval:granada-recarga-morte` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:288; docs/CI-EVALS-INVENTARIO-2026-12.md:827; demais no registro (3 no total) |
| `eval:green-cover-pattern` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:289; demais no registro (4 no total) |
| `eval:hd-degrau` | portao-ci | tools/eval/suites.mjs#fast; docs/hd-kit/degrau.md:59; demais no registro (5 no total) |
| `eval:hdcenografiafalhas` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:220; demais no registro (3 no total) |
| `eval:headshot-hitbox` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (12 no total) |
| `eval:home-faq-maps` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:291; docs/CI-EVALS-INVENTARIO-2026-12.md:827 |
| `eval:hookorcamento` | portao-ci | tools/eval/suites.mjs#fast; docs/quality-gates.md:167; demais no registro (6 no total) |
| `eval:host` | portao-ci | tools/eval/suites.mjs#core; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:host:browser` | portao-ci | tools/eval/suites.mjs#browser; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:hub-about-links` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:292; docs/CI-EVALS-INVENTARIO-2026-12.md:828 |
| `eval:hub-factions` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:293; docs/CI-EVALS-INVENTARIO-2026-12.md:828 |
| `eval:hub-identity` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (5 no total) |
| `eval:hub-loja` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; .github/workflows/ci.yml:321; demais no registro (3 no total) |
| `eval:hub-profile-links` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:296; docs/CI-EVALS-INVENTARIO-2026-12.md:828 |
| `eval:hud-partida` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:431; demais no registro (3 no total) |
| `eval:hudcelular` | portao-ci | .github/workflows/portao-browser.yml#portao-controles; scripts/ci/gatilho.mjs#portao; demais no registro (6 no total) |
| `eval:hurtfx` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:297; demais no registro (4 no total) |
| `eval:i18n-pagina` | portao-ci | tools/eval/suites.mjs#fast; public/js/i18n.js:868; demais no registro (4 no total) |
| `eval:ibl-vm` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:inspect-lado` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:299; docs/CI-EVALS-INVENTARIO-2026-12.md:828; demais no registro (3 no total) |
| `eval:invariants` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-b; .github/workflows/ci.yml#economia-ak-hud; demais no registro (21 no total) |
| `eval:invasao_morro` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (13 no total) |
| `eval:javaporcos` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:224; demais no registro (7 no total) |
| `eval:javaporcos-client-room` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:javaporcos:browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:303; docs/CI-EVALS-INVENTARIO-2026-12.md:829 |
| `eval:javaporcosaudio` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:304; docs/CI-EVALS-INVENTARIO-2026-12.md:829 |
| `eval:javaporcoscidadeacessivel` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:305; docs/CI-EVALS-INVENTARIO-2026-12.md:829; demais no registro (3 no total) |
| `eval:javaporcoscidadeinterface` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:306; docs/CI-EVALS-INVENTARIO-2026-12.md:830; demais no registro (3 no total) |
| `eval:javaporcosdirecao` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:307; docs/CI-EVALS-INVENTARIO-2026-12.md:830; demais no registro (3 no total) |
| `eval:javaporcosidentidade` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:308; docs/CI-EVALS-INVENTARIO-2026-12.md:830; demais no registro (3 no total) |
| `eval:javaporcosintencao` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:309; docs/CI-EVALS-INVENTARIO-2026-12.md:830 |
| `eval:javaporcosinteriores` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:310; docs/CI-EVALS-INVENTARIO-2026-12.md:831 |
| `eval:javaporcosintro` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:311; docs/CI-EVALS-INVENTARIO-2026-12.md:831; demais no registro (4 no total) |
| `eval:javaporcosloading` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:312; docs/CI-EVALS-INVENTARIO-2026-12.md:831 |
| `eval:javaporcoslojas` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:313; docs/CI-EVALS-INVENTARIO-2026-12.md:831 |
| `eval:javaporcosnetpersonagem` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:314; docs/CI-EVALS-INVENTARIO-2026-12.md:832; demais no registro (3 no total) |
| `eval:javaporcospassada` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:315; docs/CI-EVALS-INVENTARIO-2026-12.md:832; demais no registro (3 no total) |
| `eval:javaporcospasto` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:316; docs/CI-EVALS-INVENTARIO-2026-12.md:832; demais no registro (3 no total) |
| `eval:javaporcosperf` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:317; docs/CI-EVALS-INVENTARIO-2026-12.md:832; demais no registro (5 no total) |
| `eval:javaporcosreal` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:318; docs/CI-EVALS-INVENTARIO-2026-12.md:833; demais no registro (3 no total) |
| `eval:javaporcossim` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:319; docs/CI-EVALS-INVENTARIO-2026-12.md:833; demais no registro (3 no total) |
| `eval:javaporcostresmapas` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:320; docs/CI-EVALS-INVENTARIO-2026-12.md:833 |
| `eval:javaporcoswall` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:321; docs/CI-EVALS-INVENTARIO-2026-12.md:833; demais no registro (3 no total) |
| `eval:jobsnavegador` | portao-ci | tools/eval/suites.mjs#fast; docs/docs/quality-gates.md:479; demais no registro (5 no total) |
| `eval:jogo-sozinho` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:421; demais no registro (3 no total) |
| `eval:jogo-sozinho:browser` | portao-ci | tools/eval/suites.mjs#browser; tools/eval/suites.mjs#fast; demais no registro (5 no total) |
| `eval:jsonld` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:322; docs/CI-EVALS-INVENTARIO-2026-12.md:834; demais no registro (3 no total) |
| `eval:juncao` | portao-ci | tools/eval/suites.mjs#fast; docs/docs/quality-gates.md:496; demais no registro (6 no total) |
| `eval:kick` | one-off | CONTRIBUTING.md:162; docs/CI-EVALS-INVENTARIO-2026-12.md:323; demais no registro (3 no total) |
| `eval:killstreak` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (11 no total) |
| `eval:kit_apoio` | portao-ci | tools/eval/suites.mjs#fast; docs/maps/kit-favela.md:61; demais no registro (8 no total) |
| `eval:kit_leitura` | one-off | docs/maps/kit-favela.md:71 |
| `eval:knife-skin-markings` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#deploy; demais no registro (15 no total) |
| `eval:lab-publico` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:lajes-airspace` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:lajes-ambiencia` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#audio; demais no registro (7 no total) |
| `eval:lajes-antitrap` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:328; demais no registro (6 no total) |
| `eval:lajes-authored` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:329; demais no registro (5 no total) |
| `eval:lajes-bots` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:330; demais no registro (6 no total) |
| `eval:lajes-browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:331; docs/CI-EVALS-INVENTARIO-2026-12.md:834 |
| `eval:lajes-cache` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:lajes-circuito` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:333; demais no registro (6 no total) |
| `eval:lajes-ctf-surface` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:334; demais no registro (4 no total) |
| `eval:lajes-game` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:lajes-gap` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:336; demais no registro (5 no total) |
| `eval:lajes-identidade` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:337; demais no registro (4 no total) |
| `eval:lajes-layout` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:338; demais no registro (4 no total) |
| `eval:lajes-nav` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:339; demais no registro (4 no total) |
| `eval:lajes-raycast` | one-off | .github/workflows/ci.yml:440; docs/CI-EVALS-INVENTARIO-2026-12.md:340; demais no registro (4 no total) |
| `eval:lajes-roof-overlap` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:341; demais no registro (4 no total) |
| `eval:lajes-rooftop` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:342; demais no registro (4 no total) |
| `eval:lajes-ruas` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:lajes-santos` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:lajes-soundscape` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#audio; demais no registro (7 no total) |
| `eval:lajes-spatial` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:346; demais no registro (5 no total) |
| `eval:lajes-spawn-space` | portao-ci | tools/eval/suites.mjs#fast; .github/workflows/ci.yml:440; demais no registro (5 no total) |
| `eval:lajes-vertical` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:348; demais no registro (4 no total) |
| `eval:lajes-visual` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:landing-impact` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; .github/workflows/ci.yml:1097; demais no registro (4 no total) |
| `eval:landmark` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:351; docs/CI-EVALS-INVENTARIO-2026-12.md:835 |
| `eval:launchrace` | portao-ci | tools/eval/suites.mjs#fast; CHANGELOG.md:8236; demais no registro (8 no total) |
| `eval:launchwatchdog` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:353; demais no registro (12 no total) |
| `eval:legal` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (5 no total) |
| `eval:lisboa_rossio` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (12 no total) |
| `eval:lixo` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (15 no total) |
| `eval:loadingwall` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:356; docs/CI-EVALS-INVENTARIO-2026-12.md:835; demais no registro (3 no total) |
| `eval:lobbyarmamao` | portao-ci | .github/workflows/portao-browser.yml#portao-armas; scripts/ci/gatilho.mjs#portao; demais no registro (8 no total) |
| `eval:lobbypegada` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:lobbypisca` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:login-prompt` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (5 no total) |
| `eval:loja-h` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:359; docs/CI-EVALS-INVENTARIO-2026-12.md:835 |
| `eval:look` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#maps; demais no registro (14 no total) |
| `eval:lookbinding` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; .github/workflows/ci.yml:1107; demais no registro (3 no total) |
| `eval:lotes-do-diff` | portao-ci | tools/eval/suites.mjs#fast; docs/docs/quality-gates.md:460; demais no registro (7 no total) |
| `eval:manga-tampa` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:362; docs/CI-EVALS-INVENTARIO-2026-12.md:836; demais no registro (4 no total) |
| `eval:mansao` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:363; demais no registro (12 no total) |
| `eval:mansao-garden` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:364; docs/CI-EVALS-INVENTARIO-2026-12.md:836 |
| `eval:mansao-ocean` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:365; docs/CI-EVALS-INVENTARIO-2026-12.md:836 |
| `eval:mansao-water` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:366; docs/CI-EVALS-INVENTARIO-2026-12.md:837 |
| `eval:mantle` | one-off | docs/ANIM-3P.md:101; docs/CI-EVALS-INVENTARIO-2026-12.md:367; demais no registro (4 no total) |
| `eval:mantle-fluidez` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; .github/workflows/ci.yml:1097; demais no registro (7 no total) |
| `eval:mantle-mutants` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:369; docs/CI-EVALS-INVENTARIO-2026-12.md:837 |
| `eval:mantle-network` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; .github/workflows/ci.yml:1097; demais no registro (6 no total) |
| `eval:map-evidence` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:371; docs/CI-EVALS-INVENTARIO-2026-12.md:837; demais no registro (3 no total) |
| `eval:map-fauna-curated` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:445; demais no registro (6 no total) |
| `eval:map-fauna-curated:runtime` | portao-ci | .github/workflows/portao-browser.yml#portao-fauna; scripts/ci/gatilho.mjs#portao; demais no registro (6 no total) |
| `eval:map-local-fabrication` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#maps; demais no registro (8 no total) |
| `eval:map-local-floor-finish` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#maps; demais no registro (6 no total) |
| `eval:map-material-finish` | portao-ci | .github/workflows/ci.yml#contratos-visuais-mapas; tools/eval/suites.mjs#deploy; demais no registro (16 no total) |
| `eval:map-new` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:377; docs/CI-EVALS-INVENTARIO-2026-12.md:838; demais no registro (3 no total) |
| `eval:map-sampler` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:378; demais no registro (6 no total) |
| `eval:map-source` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:379; docs/CI-EVALS-INVENTARIO-2026-12.md:838 |
| `eval:map-surface-allocation` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#maps; demais no registro (6 no total) |
| `eval:map-surface-upgrade` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:381; demais no registro (7 no total) |
| `eval:map-texture-upgrade` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:382; demais no registro (4 no total) |
| `eval:mapa-sp-pos-mp` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#maps; demais no registro (6 no total) |
| `eval:mapanovo` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:384; docs/CI-EVALS-INVENTARIO-2026-12.md:838 |
| `eval:mapas-paginas` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:385; docs/CI-EVALS-INVENTARIO-2026-12.md:839 |
| `eval:mapasobdemanda` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#maps; demais no registro (8 no total) |
| `eval:mapasparados` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:mapcontrato` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (25 no total) |
| `eval:mapid` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#maps; demais no registro (18 no total) |
| `eval:mapjson` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (27 no total) |
| `eval:mapjsonboot` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:233; demais no registro (15 no total) |
| `eval:mappreview` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:mappreview:browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:393; docs/CI-EVALS-INVENTARIO-2026-12.md:839 |
| `eval:maprotate` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#maps; demais no registro (7 no total) |
| `eval:maptex` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:395; docs/CI-EVALS-INVENTARIO-2026-12.md:839 |
| `eval:mapview` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:396; docs/CI-EVALS-INVENTARIO-2026-12.md:839 |
| `eval:maqfraca` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:397; demais no registro (4 no total) |
| `eval:mat` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:398; docs/CI-EVALS-INVENTARIO-2026-12.md:840; demais no registro (6 no total) |
| `eval:match-pickups` | portao-ci | .github/workflows/ci.yml#contratos-visuais-mapas; tools/eval/suites.mjs#deploy; demais no registro (14 no total) |
| `eval:matchoptions` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (8 no total) |
| `eval:material-valido` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#maps; demais no registro (7 no total) |
| `eval:medianet` | portao-ci | tools/eval/suites.mjs#HOOK; tools/eval/suites.mjs#core; demais no registro (14 no total) |
| `eval:melee-vm` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; .github/workflows/ci.yml:958; demais no registro (10 no total) |
| `eval:menumusicreview` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (5 no total) |
| `eval:menuprops` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:203; demais no registro (3 no total) |
| `eval:menuwallboot` | one-off | CHANGELOG.md:6046; docs/CI-EVALS-INVENTARIO-2026-12.md:405; demais no registro (3 no total) |
| `eval:mergequeue` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:meshoptvm` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (6 no total) |
| `eval:metaldocorpo` | portao-ci | tools/eval/suites.mjs#fast; .claude/skills/fabrica-personagens/SKILL.md:97; demais no registro (5 no total) |
| `eval:mira-alinhada` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:408; docs/CI-EVALS-INVENTARIO-2026-12.md:840; demais no registro (3 no total) |
| `eval:mira-public` | portao-ci | .github/workflows/portao-browser.yml#portao-armas; scripts/ci/gatilho.mjs#portao; demais no registro (7 no total) |
| `eval:miralente` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:mitico` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:410; docs/CI-EVALS-INVENTARIO-2026-12.md:841; demais no registro (3 no total) |
| `eval:miticos-lobisomem` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (11 no total) |
| `eval:mode-announcements` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:modgraph` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (16 no total) |
| `eval:modoarmamp` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:414; demais no registro (4 no total) |
| `eval:momentos-da-tela` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:433; demais no registro (3 no total) |
| `eval:morteestavel` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:415; docs/CI-EVALS-INVENTARIO-2026-12.md:841 |
| `eval:motoca-visual` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:416; docs/CI-EVALS-INVENTARIO-2026-12.md:841; demais no registro (3 no total) |
| `eval:movimento` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:417; demais no registro (7 no total) |
| `eval:movimento-fluidez` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; .github/workflows/ci.yml#operacao-flavio-e-mantle; demais no registro (17 no total) |
| `eval:mp-cor-lado` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (5 no total) |
| `eval:mp-paridade` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (7 no total) |
| `eval:mp-proximo` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (5 no total) |
| `eval:mp-reconexao` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (4 no total) |
| `eval:mp-rotulo-lado` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (5 no total) |
| `eval:mp-tracer-origin` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#jogo; demais no registro (6 no total) |
| `eval:mp-voz-personagem` | regua-regra | CHANGELOG.md:113; CHANGELOG.md:127; demais no registro (4 no total) |
| `eval:mpRoomOptions` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (8 no total) |
| `eval:mprecuo` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (6 no total) |
| `eval:mundo-pronto` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:435; demais no registro (3 no total) |
| `eval:mutantes-anunciados` | portao-ci | tools/eval/suites.mjs#HOOK; tools/eval/suites.mjs#core; demais no registro (14 no total) |
| `eval:mutantes-do-diff` | portao-ci | tools/eval/suites.mjs#fast; docs/docs/quality-gates.md:438; demais no registro (6 no total) |
| `eval:mutate` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:428; docs/CI-EVALS-INVENTARIO-2026-12.md:842; demais no registro (3 no total) |
| `eval:mutcega` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (16 no total) |
| `eval:navmesh` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:navmesh:todos` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `eval:net-flash-disable` | portao-ci | .github/workflows/ci.yml#contratos-visuais-mapas; tools/eval/suites.mjs#deploy; demais no registro (15 no total) |
| `eval:netcode` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (34 no total) |
| `eval:netcodec-v8` | portao-ci | package.json#eval:netcodecbin; docs/CI-EVALS-INVENTARIO-2026-12.md:432; demais no registro (4 no total) |
| `eval:netcodecbin` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (15 no total) |
| `eval:netrate` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:190; demais no registro (4 no total) |
| `eval:nick` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (6 no total) |
| `eval:nick32-cards` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (5 no total) |
| `eval:nick32-layout` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:437; docs/CI-EVALS-INVENTARIO-2026-12.md:842 |
| `eval:noescolha` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:normaislisas` | portao-ci | tools/eval/suites.mjs#fast; docs/visual-consistency/NORMAIS-PERSONAGENS.md:95; demais no registro (5 no total) |
| `eval:normal-only-fit-equivalence` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#deploy; demais no registro (14 no total) |
| `eval:nosgemeos` | portao-ci | package.json#check:borda; tools/eval/suites.mjs#deploy; demais no registro (8 no total) |
| `eval:objective-codec-contract` | portao-ci | .github/workflows/ci.yml#operacao-flavio; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:obras` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:442; demais no registro (4 no total) |
| `eval:obras-browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:443; docs/CI-EVALS-INVENTARIO-2026-12.md:842 |
| `eval:occluders` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:444; docs/CI-EVALS-INVENTARIO-2026-12.md:843; demais no registro (7 no total) |
| `eval:ociosoteto` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:445; demais no registro (4 no total) |
| `eval:og` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:446; docs/CI-EVALS-INVENTARIO-2026-12.md:843 |
| `eval:ombro` | portao-ci | tools/eval/suites.mjs#fast; .claude/skills/fabrica-personagens/SKILL.md:92; demais no registro (6 no total) |
| `eval:online` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (5 no total) |
| `eval:operacao-boarding` | portao-ci | .github/workflows/ci.yml#operacao-flavio; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:operacao-clock` | portao-ci | .github/workflows/ci.yml#operacao-flavio; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:operacao-duration` | portao-ci | .github/workflows/ci.yml#operacao-flavio; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:operacao-flavio` | portao-ci | tools/eval/suites.mjs#fast; CHANGELOG.md:133; demais no registro (18 no total) |
| `eval:operacao-flavio-collider` | portao-ci | package.json#eval:operacao-flavio; docs/CI-EVALS-INVENTARIO-2026-12.md:453; demais no registro (6 no total) |
| `eval:operacao-flavio-collider-1` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:638; demais no registro (5 no total) |
| `eval:operacao-flavio-collider-2` | portao-ci | .github/workflows/ci.yml#equipamento-tp-corpo; .github/workflows/ci.yml:838; demais no registro (5 no total) |
| `eval:operacao-flavio-collider-3` | portao-ci | .github/workflows/ci.yml#equipamento-tp-origem; .github/workflows/ci.yml:889; demais no registro (5 no total) |
| `eval:operacao-flavio-collider-4` | portao-ci | .github/workflows/ci.yml#invariantes-mapas; .github/workflows/ci.yml:742; demais no registro (5 no total) |
| `eval:operacao-flavio-comportamento` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; package.json#eval:operacao-flavio; demais no registro (9 no total) |
| `eval:operacao-flavio-core` | portao-ci | .github/workflows/ci.yml#operacao-flavio; package.json#eval:operacao-flavio; demais no registro (8 no total) |
| `eval:operacao-flavio-cover` | portao-ci | package.json#eval:operacao-flavio-comportamento; docs/CI-EVALS-INVENTARIO-2026-12.md:460; demais no registro (4 no total) |
| `eval:operacao-flavio-defense` | portao-ci | package.json#eval:operacao-flavio-room-form; docs/CI-EVALS-INVENTARIO-2026-12.md:461; demais no registro (4 no total) |
| `eval:operacao-flavio-doors` | portao-ci | package.json#eval:operacao-flavio-formation; docs/CI-EVALS-INVENTARIO-2026-12.md:462; demais no registro (4 no total) |
| `eval:operacao-flavio-escolta` | portao-ci | .github/workflows/ci.yml#operacao-flavio; package.json#eval:operacao-flavio; demais no registro (10 no total) |
| `eval:operacao-flavio-formation` | portao-ci | package.json#eval:operacao-flavio-defense; docs/CI-EVALS-INVENTARIO-2026-12.md:464; demais no registro (4 no total) |
| `eval:operacao-flavio-integracao` | portao-ci | .github/workflows/ci.yml#operacao-flavio; package.json#eval:operacao-flavio; demais no registro (9 no total) |
| `eval:operacao-flavio-menu` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; package.json#eval:operacao-flavio; demais no registro (9 no total) |
| `eval:operacao-flavio-online` | portao-ci | package.json#eval:operacao-online; docs/CI-EVALS-INVENTARIO-2026-12.md:467; demais no registro (5 no total) |
| `eval:operacao-flavio-pernas` | portao-ci | package.json#eval:operacao-flavio-escolta; CHANGELOG.md:97; demais no registro (5 no total) |
| `eval:operacao-flavio-pickup` | portao-ci | package.json#eval:operacao-flavio-escolta; CHANGELOG.md:133; demais no registro (5 no total) |
| `eval:operacao-flavio-roles` | portao-ci | package.json#eval:operacao-flavio-comportamento; docs/CI-EVALS-INVENTARIO-2026-12.md:470; demais no registro (4 no total) |
| `eval:operacao-flavio-room-form` | portao-ci | package.json#eval:operacao-flavio-integracao; docs/CI-EVALS-INVENTARIO-2026-12.md:471; demais no registro (5 no total) |
| `eval:operacao-flavio-vaga` | portao-ci | package.json#eval:operacao-flavio-escolta; CHANGELOG.md:90; demais no registro (6 no total) |
| `eval:operacao-flavio-vip-jogador` | portao-ci | package.json#eval:operacao-flavio-escolta; docs/CI-EVALS-INVENTARIO-2026-12.md:473; demais no registro (4 no total) |
| `eval:operacao-flavio:browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:474; docs/CI-EVALS-INVENTARIO-2026-12.md:846 |
| `eval:operacao-flavio:browser-gate` | portao-ci | tools/eval/suites.mjs#browser; tools/eval/suites.mjs#deploy; demais no registro (15 no total) |
| `eval:operacao-npc` | portao-ci | .github/workflows/ci.yml#operacao-flavio; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:operacao-online` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; package.json#eval:operacao-flavio; demais no registro (16 no total) |
| `eval:operacao-reset` | portao-ci | .github/workflows/ci.yml#operacao-flavio; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:origmaps` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:479; docs/CI-EVALS-INVENTARIO-2026-12.md:846 |
| `eval:packpublish` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:pacote` | portao-ci | tools/eval/suites.mjs#fast; docs/pacote-do-jogo.md:60; demais no registro (4 no total) |
| `eval:parque` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:481; demais no registro (4 no total) |
| `eval:parque-browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:482; docs/CI-EVALS-INVENTARIO-2026-12.md:847 |
| `eval:parquecanopy` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:483; demais no registro (4 no total) |
| `eval:parquemadureira` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:484; docs/CI-EVALS-INVENTARIO-2026-12.md:847 |
| `eval:parquevida` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:485; demais no registro (4 no total) |
| `eval:parquewheel` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:486; demais no registro (8 no total) |
| `eval:partida-contra` | portao-ci | .github/workflows/ci.yml#equipamento-tp-corpo; .github/workflows/ci.yml:811; demais no registro (4 no total) |
| `eval:partida-contra:prova` | portao-ci | .github/workflows/ci.yml#equipamento-tp-corpo; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:partida-independente` | portao-ci | .github/workflows/ci.yml#equipamento-tp-corpo; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:passe` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (13 no total) |
| `eval:passe-debug` | portao-ci | package.json#eval:fora-do-ar; docs/CI-EVALS-INVENTARIO-2026-12.md:488; demais no registro (5 no total) |
| `eval:passe:browser` | one-off | .github/workflows/portao-browser.yml:23; CHANGELOG.md:31; demais no registro (7 no total) |
| `eval:passe:browser:medicao` | portao-ci | .github/workflows/portao-browser.yml#portao-passe; scripts/ci/gatilho.mjs#portao; demais no registro (5 no total) |
| `eval:passe:browser:mutantes` | portao-ci | .github/workflows/portao-browser.yml#portao-passe; scripts/ci/gatilho.mjs#portao; demais no registro (6 no total) |
| `eval:passosim` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:490; demais no registro (4 no total) |
| `eval:pause` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:491; demais no registro (6 no total) |
| `eval:pegada` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:492; demais no registro (8 no total) |
| `eval:penetration` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:493; docs/CI-EVALS-INVENTARIO-2026-12.md:848 |
| `eval:penetration-geometry` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:penitenciaria` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:495; demais no registro (4 no total) |
| `eval:penitenciariafacade` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:496; demais no registro (4 no total) |
| `eval:penitenciariapickup` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:497; demais no registro (5 no total) |
| `eval:penitenciariavida` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:498; demais no registro (4 no total) |
| `eval:perfcampo` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:499; demais no registro (4 no total) |
| `eval:perfil-abas` | portao-ci | .github/workflows/ci.yml#mapas-e-site; docs/CI-EVALS-INVENTARIO-2026-12.md:500; demais no registro (3 no total) |
| `eval:perfilmobile` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:501; demais no registro (5 no total) |
| `eval:perfilmobile:browser` | portao-ci | .github/workflows/portao-browser.yml#portao-controles; scripts/ci/gatilho.mjs#portao; demais no registro (8 no total) |
| `eval:personagem-escolhido` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:503; demais no registro (4 no total) |
| `eval:pesos-braco-perna` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:pichacao-parede` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:pickuparma` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:506; demais no registro (8 no total) |
| `eval:pilot-grip` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:507; docs/CI-EVALS-INVENTARIO-2026-12.md:848; demais no registro (4 no total) |
| `eval:pilot-system` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:508; docs/CI-EVALS-INVENTARIO-2026-12.md:849; demais no registro (5 no total) |
| `eval:pintura-fabrica` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:509; demais no registro (7 no total) |
| `eval:piscina-corners` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#deploy; demais no registro (14 no total) |
| `eval:piscina-graffiti-batch` | portao-ci | .github/workflows/ci.yml#contratos-visuais-mapas; tools/eval/suites.mjs#fast; demais no registro (11 no total) |
| `eval:piscina-trim` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (12 no total) |
| `eval:pistolacadencia` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:512; demais no registro (5 no total) |
| `eval:placaramigo` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (6 no total) |
| `eval:pool-lado` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:514; demais no registro (6 no total) |
| `eval:portalembed` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (12 no total) |
| `eval:portaogatilho` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#core; demais no registro (20 no total) |
| `eval:portaointeiro` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (19 no total) |
| `eval:porte-braco:browser` | regua-regra | docs/ANIM-3P.md:187; docs/CI-EVALS-INVENTARIO-2026-12.md:518; demais no registro (3 no total) |
| `eval:portecurto` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-b; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:porteelenco` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:413; demais no registro (7 no total) |
| `eval:portelongas` | portao-ci | tools/eval/suites.mjs#fast; docs/ANIM-3P.md:284; demais no registro (8 no total) |
| `eval:pos-alvo` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:pos-cena` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:posters` | portao-ci | tools/eval/suites.mjs#core; tools/eval/suites.mjs#deploy; demais no registro (10 no total) |
| `eval:posto-board-support` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; tools/eval/suites.mjs#deploy; demais no registro (12 no total) |
| `eval:postura` | portao-ci | scripts/ci/gatilho.mjs#portao; tools/eval/ci-navegador.json; demais no registro (14 no total) |
| `eval:preload` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#deploy; demais no registro (11 no total) |
| `eval:preparo` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:presenca-conta` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:525; docs/CI-EVALS-INVENTARIO-2026-12.md:849 |
| `eval:preview-grip-phase` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; tools/eval/suites.mjs#deploy; demais no registro (14 no total) |
| `eval:privacy` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (12 no total) |
| `eval:prodcrash` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:528; demais no registro (5 no total) |
| `eval:profile-character` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:529; docs/CI-EVALS-INVENTARIO-2026-12.md:849; demais no registro (3 no total) |
| `eval:prop-graffiti-wall` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:530; demais no registro (4 no total) |
| `eval:props-acervo` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:531; docs/CI-EVALS-INVENTARIO-2026-12.md:850; demais no registro (3 no total) |
| `eval:propsuv1` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:532; docs/CI-EVALS-INVENTARIO-2026-12.md:850; demais no registro (3 no total) |
| `eval:prune` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:pwa-install` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:534; docs/CI-EVALS-INVENTARIO-2026-12.md:850 |
| `eval:qamobile` | portao-ci | scripts/ci/gatilho.mjs#portao; tools/eval/ci-navegador.json; demais no registro (10 no total) |
| `eval:qualadapt` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:536; demais no registro (4 no total) |
| `eval:qualmapas` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:537; demais no registro (5 no total) |
| `eval:quebrada_hd` | portao-ci | tools/eval/suites.mjs#fast; docs/maps/kit-favela.md:77; demais no registro (5 no total) |
| `eval:ranking-home-status` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:ranking-home-status:mutants` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:539; docs/CI-EVALS-INVENTARIO-2026-12.md:850 |
| `eval:ranking-presentation` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (5 no total) |
| `eval:ratchet` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:541; docs/CI-EVALS-INVENTARIO-2026-12.md:851; demais no registro (3 no total) |
| `eval:recoil-contract` | portao-ci | package.json#check:borda; tools/eval/suites.mjs#deploy; demais no registro (12 no total) |
| `eval:rede3p` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (14 no total) |
| `eval:redesign` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (23 no total) |
| `eval:regen` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:545; demais no registro (7 no total) |
| `eval:release` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (14 no total) |
| `eval:reloadclips` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-b; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:remotos3p` | portao-ci | package.json#eval:tpanim3p; CHANGELOG.md:32; demais no registro (7 no total) |
| `eval:render` | one-off | .github/workflows/portao-browser.yml:483; tools/eval/render-check.mjs:19 |
| `eval:render:baixa:mutantes` | portao-ci | .github/workflows/portao-browser.yml#portao-render; scripts/ci/gatilho.mjs#portao; demais no registro (5 no total) |
| `eval:render:medicao` | portao-ci | .github/workflows/portao-browser.yml#portao-render; scripts/ci/gatilho.mjs#portao; demais no registro (5 no total) |
| `eval:render:mutantes` | portao-ci | .github/workflows/portao-browser.yml#portao-render; scripts/ci/gatilho.mjs#portao; demais no registro (5 no total) |
| `eval:replaycam` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (12 no total) |
| `eval:respawn-dom` | portao-ci | package.json#eval:death-camera-consistency; docs/CI-EVALS-INVENTARIO-2026-12.md:549; demais no registro (4 no total) |
| `eval:resultado-arte` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (6 no total) |
| `eval:retratohero` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:rig-census` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (149 no total) |
| `eval:rigmaos` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (18 no total) |
| `eval:roster-skins` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (6 no total) |
| `eval:rotas` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (6 no total) |
| `eval:rotas-browser` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:556; docs/CI-EVALS-INVENTARIO-2026-12.md:851 |
| `eval:roundmunicao` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:557; demais no registro (5 no total) |
| `eval:screenquery` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:screenquery:browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:559; docs/CI-EVALS-INVENTARIO-2026-12.md:852 |
| `eval:scrollarma` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:560; demais no registro (4 no total) |
| `eval:select` | portao-ci | .github/workflows/portao-browser.yml#portao-controles; scripts/ci/gatilho.mjs#portao; demais no registro (75 no total) |
| `eval:select:mutate` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:562; docs/CI-EVALS-INVENTARIO-2026-12.md:852; demais no registro (4 no total) |
| `eval:selectmount` | one-off | tools/eval/baked-state-vetos.mjs:52; tools/eval/baked-state-vetos.mjs:53; demais no registro (4 no total) |
| `eval:sem-hasown` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:438; demais no registro (3 no total) |
| `eval:seo` | one-off | CHANGELOG.md:41; docs/CI-EVALS-INVENTARIO-2026-12.md:563; demais no registro (3 no total) |
| `eval:seo:mutate` | portao-ci | .github/workflows/ci.yml#mapas-e-site; docs/CI-EVALS-INVENTARIO-2026-12.md:564; demais no registro (3 no total) |
| `eval:sertao` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:sertao-contrast` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:566; docs/CI-EVALS-INVENTARIO-2026-12.md:853 |
| `eval:sertao-distant-birds` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:567; demais no registro (4 no total) |
| `eval:sertao-fauna` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:568; demais no registro (5 no total) |
| `eval:sertao-flora` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:569; docs/CI-EVALS-INVENTARIO-2026-12.md:853 |
| `eval:sertao-horizon` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:570; demais no registro (4 no total) |
| `eval:sertao-integration` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:sertao-interiors` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:572; demais no registro (4 no total) |
| `eval:sertao-livestock` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:sertao-livestock-runtime` | portao-ci | .github/workflows/portao-browser.yml#sertao; scripts/ci/gatilho.mjs#portao; demais no registro (8 no total) |
| `eval:sertao-occlusion` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:575; demais no registro (4 no total) |
| `eval:sertao-sky-lifecycle` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:sertao-spatial` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:577; demais no registro (4 no total) |
| `eval:sertao-wagon` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:578; demais no registro (4 no total) |
| `eval:serve` | portao-ci | .github/workflows/portao-browser.yml#portao-armas; .github/workflows/portao-browser.yml#portao-controles; demais no registro (60 no total) |
| `eval:servertraffic` | portao-ci | tools/eval/suites.mjs#fast; CHANGELOG.md:3597; demais no registro (8 no total) |
| `eval:shaderbudget` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#deploy; demais no registro (19 no total) |
| `eval:shaderlog` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (11 no total) |
| `eval:shared-shot` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:shareorigin` | portao-ci | tools/eval/suites.mjs#fast; CHANGELOG.md:124; demais no registro (9 no total) |
| `eval:shot-brasilia-quality` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:585; demais no registro (4 no total) |
| `eval:shot-final-pose` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#deploy; demais no registro (14 no total) |
| `eval:shot-map-contract` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:587; demais no registro (4 no total) |
| `eval:shot-occlusion` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:588; demais no registro (4 no total) |
| `eval:shot-quality-inventory` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:589; demais no registro (6 no total) |
| `eval:shot-visible-surface` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:590; demais no registro (4 no total) |
| `eval:simclock` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:591; demais no registro (5 no total) |
| `eval:site` | portao-ci | .github/workflows/ci.yml#mapas-e-site; docs/CI-EVALS-INVENTARIO-2026-12.md:592; demais no registro (14 no total) |
| `eval:site-catalog` | portao-ci | package.json#eval:fora-do-ar; docs/CI-EVALS-INVENTARIO-2026-12.md:593; demais no registro (4 no total) |
| `eval:sitemap` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:594; docs/CI-EVALS-INVENTARIO-2026-12.md:854 |
| `eval:sitemap-higiene` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:477; demais no registro (3 no total) |
| `eval:sitemap-paginacao` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:474; demais no registro (3 no total) |
| `eval:skin-cobertura` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:597; docs/CI-EVALS-INVENTARIO-2026-12.md:855; demais no registro (3 no total) |
| `eval:skin-profile-flow` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#deploy; demais no registro (13 no total) |
| `eval:skins` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:599; docs/CI-EVALS-INVENTARIO-2026-12.md:855 |
| `eval:skylife` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:600; demais no registro (5 no total) |
| `eval:slice-abilities` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:601; docs/CI-EVALS-INVENTARIO-2026-12.md:855 |
| `eval:smoke` | portao-ci | tools/eval/suites.mjs#fast; CHANGELOG.md:7010; demais no registro (11 no total) |
| `eval:smoke-network` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:187; demais no registro (3 no total) |
| `eval:social-boot-guest` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#jogo; demais no registro (8 no total) |
| `eval:social-profile` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:605; docs/CI-EVALS-INVENTARIO-2026-12.md:855; demais no registro (5 no total) |
| `eval:social-profile-route` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:606; docs/CI-EVALS-INVENTARIO-2026-12.md:856 |
| `eval:social-serve` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:607; docs/CI-EVALS-INVENTARIO-2026-12.md:856; demais no registro (3 no total) |
| `eval:softparticles` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:608; docs/CI-EVALS-INVENTARIO-2026-12.md:856 |
| `eval:sonda` | portao-ci | tools/eval/suites.mjs#core; tools/eval/suites.mjs#deploy; demais no registro (11 no total) |
| `eval:sondafilho` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#core; demais no registro (23 no total) |
| `eval:soundscape-contract` | portao-ci | .github/workflows/ci.yml#soundscape; .github/workflows/ci.yml:1275; demais no registro (8 no total) |
| `eval:spawn` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:612; demais no registro (12 no total) |
| `eval:spawnface` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:613; docs/CI-EVALS-INVENTARIO-2026-12.md:856 |
| `eval:ssr` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:614; docs/CI-EVALS-INVENTARIO-2026-12.md:857; demais no registro (12 no total) |
| `eval:studiochar` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:studiochar:browser` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:616; docs/CI-EVALS-INVENTARIO-2026-12.md:857; demais no registro (3 no total) |
| `eval:studiopack` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:199; demais no registro (5 no total) |
| `eval:submitguard` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:618; docs/CI-EVALS-INVENTARIO-2026-12.md:857; demais no registro (4 no total) |
| `eval:switchteam` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:619; demais no registro (8 no total) |
| `eval:tags` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:620; docs/CI-EVALS-INVENTARIO-2026-12.md:857 |
| `eval:telemetria-coorte` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#network; demais no registro (5 no total) |
| `eval:telemetrytransport` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:622; docs/CI-EVALS-INVENTARIO-2026-12.md:858; demais no registro (3 no total) |
| `eval:texel` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:623; docs/CI-EVALS-INVENTARIO-2026-12.md:858 |
| `eval:texture-quality-sampler` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:624; demais no registro (6 no total) |
| `eval:tiro-mp` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:625; docs/CI-EVALS-INVENTARIO-2026-12.md:858 |
| `eval:toquecontroles` | portao-ci | .github/workflows/portao-browser.yml#portao-controles; scripts/ci/gatilho.mjs#portao; demais no registro (12 no total) |
| `eval:torso-template-cache` | regua-regra | Comando contém chamada explícita de mutação; preservar para revisão. |
| `eval:tp-cosmetic-source` | portao-ci | .github/workflows/ci.yml#equipamento-tp-origem; tools/eval/suites.mjs#deploy; demais no registro (17 no total) |
| `eval:tp-drip-source` | portao-ci | .github/workflows/ci.yml#equipamento-tp-origem; tools/eval/suites.mjs#deploy; demais no registro (14 no total) |
| `eval:tp-glove-manifest` | portao-ci | package.json#eval:tp-identity; docs/CI-EVALS-INVENTARIO-2026-12.md:629; demais no registro (4 no total) |
| `eval:tp-glove-origin` | portao-ci | .github/workflows/ci.yml#equipamento-tp-origem; tools/eval/suites.mjs#deploy; demais no registro (16 no total) |
| `eval:tp-identity` | portao-ci | .github/workflows/ci.yml#equipamento-tp-corpo; tools/eval/suites.mjs#deploy; demais no registro (18 no total) |
| `eval:tp-world-contract` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#deploy; demais no registro (23 no total) |
| `eval:tpanim3p` | portao-ci | scripts/ci/gatilho.mjs#portao; tools/eval/ci-navegador.json; demais no registro (69 no total) |
| `eval:tpbackpedal` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (13 no total) |
| `eval:tpcotovelo` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#fast; demais no registro (14 no total) |
| `eval:tpguardamao` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:tphandownership` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:tpjumpownership` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (11 no total) |
| `eval:tplocalshot` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:tppistola-giro` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:tpporte` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:tpquadril180` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:tprajada` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (14 no total) |
| `eval:tprajada:salto` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-a; tools/eval/suites.mjs#fast; demais no registro (6 no total) |
| `eval:tpreloadpaired` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; .github/workflows/ci.yml:1086; demais no registro (5 no total) |
| `eval:tracer3p` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (5 no total) |
| `eval:transport-stream` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#deploy; demais no registro (11 no total) |
| `eval:treta-classic` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:642; docs/CI-EVALS-INVENTARIO-2026-12.md:859; demais no registro (3 no total) |
| `eval:treta-coins` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:257; demais no registro (3 no total) |
| `eval:treta-equip-route` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#jogo; demais no registro (6 no total) |
| `eval:treta-eyewear` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#jogo; demais no registro (6 no total) |
| `eval:treta-fila` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:254; demais no registro (3 no total) |
| `eval:treta-manifest-ready` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:260; demais no registro (3 no total) |
| `eval:treta-nomes` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; .github/workflows/ci.yml:315; demais no registro (3 no total) |
| `eval:treta-rewards` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:649; docs/CI-EVALS-INVENTARIO-2026-12.md:859; demais no registro (3 no total) |
| `eval:treta-skins` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:650; docs/CI-EVALS-INVENTARIO-2026-12.md:859; demais no registro (3 no total) |
| `eval:treta-video` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:462; demais no registro (5 no total) |
| `eval:treta-video-hover` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:652; docs/CI-EVALS-INVENTARIO-2026-12.md:859; demais no registro (3 no total) |
| `eval:treta-vitrine` | regua-regra | .github/workflows/portao-browser.yml:728; docs/CI-EVALS-INVENTARIO-2026-12.md:653; demais no registro (3 no total) |
| `eval:troca-personagem` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:654; demais no registro (4 no total) |
| `eval:troca3p` | portao-ci | tools/eval/suites.mjs#fast; docs/ANIM-3P.md:253; demais no registro (7 no total) |
| `eval:trocaarmamp` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:655; demais no registro (4 no total) |
| `eval:ui` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:656; docs/CI-EVALS-INVENTARIO-2026-12.md:860; demais no registro (4 no total) |
| `eval:ui-chat` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (9 no total) |
| `eval:ui-v3` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#ui; demais no registro (5 no total) |
| `eval:ui-v3:browser` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:659; docs/CI-EVALS-INVENTARIO-2026-12.md:860 |
| `eval:ui-v3:carregamento` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:660; docs/CI-EVALS-INVENTARIO-2026-12.md:860 |
| `eval:ui-v3:hud` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:661; docs/CI-EVALS-INVENTARIO-2026-12.md:861 |
| `eval:ui-v3:lobby` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:662; docs/CI-EVALS-INVENTARIO-2026-12.md:861 |
| `eval:ui-v3:lobby-flavio` | regua-regra | CHANGELOG.md:42; CHANGELOG.md:74; demais no registro (6 no total) |
| `eval:ui-v3:lobby-flavio:gate` | portao-ci | scripts/ci/gatilho.mjs#portao; tools/eval/ci-navegador.json; demais no registro (9 no total) |
| `eval:ui-v3:loja` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:665; docs/CI-EVALS-INVENTARIO-2026-12.md:861 |
| `eval:ui-v3:modos` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:666; docs/CI-EVALS-INVENTARIO-2026-12.md:862 |
| `eval:ui-v3:perfil` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:667; docs/CI-EVALS-INVENTARIO-2026-12.md:862 |
| `eval:ui-v3:resultado` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:668; docs/CI-EVALS-INVENTARIO-2026-12.md:862 |
| `eval:ui-v3:servidores` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:669; docs/CI-EVALS-INVENTARIO-2026-12.md:862 |
| `eval:ui-v3:social` | regua-regra | CHANGELOG.md:42; docs/CI-EVALS-INVENTARIO-2026-12.md:670; demais no registro (3 no total) |
| `eval:ui-v3:splash` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:671; docs/CI-EVALS-INVENTARIO-2026-12.md:863 |
| `eval:unique-player` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:672; docs/CI-EVALS-INVENTARIO-2026-12.md:863 |
| `eval:upa-mint` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:673; demais no registro (4 no total) |
| `eval:upa-return` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:674; demais no registro (4 no total) |
| `eval:upa-structure` | portao-ci | tools/eval/suites.mjs#fast; docs/CI-EVALS-INVENTARIO-2026-12.md:675; demais no registro (4 no total) |
| `eval:urban-catalog-coverage` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:676; docs/CI-EVALS-INVENTARIO-2026-12.md:863 |
| `eval:urban-catalog-fit` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:677; docs/CI-EVALS-INVENTARIO-2026-12.md:864 |
| `eval:urlassinada` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (8 no total) |
| `eval:uuid` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; .github/workflows/ci.yml:251; demais no registro (4 no total) |
| `eval:velhooeste` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:vercelignore` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; .github/workflows/ci.yml:334; demais no registro (8 no total) |
| `eval:versaoorigem` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `eval:vidrosempasse` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#maps; demais no registro (6 no total) |
| `eval:visual-map-contracts` | portao-ci | .github/workflows/ci.yml#contratos-visuais-personagens-b; tools/eval/suites.mjs#deploy; demais no registro (14 no total) |
| `eval:vm` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; .claude/skills/bug-hunt/SKILL.md:279; demais no registro (35 no total) |
| `eval:vm-ads` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:685; docs/CI-EVALS-INVENTARIO-2026-12.md:864; demais no registro (11 no total) |
| `eval:vm-attach` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:686; docs/CI-EVALS-INVENTARIO-2026-12.md:864; demais no registro (3 no total) |
| `eval:vm-attach-legado` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:687; docs/CI-EVALS-INVENTARIO-2026-12.md:865; demais no registro (3 no total) |
| `eval:vm-autorado-vivo` | one-off | .claude/skills/vm-critico-visual/SKILL.md:27; docs/CI-EVALS-INVENTARIO-2026-12.md:55; demais no registro (5 no total) |
| `eval:vm-bancada` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:689; docs/CI-EVALS-INVENTARIO-2026-12.md:865 |
| `eval:vm-cache` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:690; docs/CI-EVALS-INVENTARIO-2026-12.md:865; demais no registro (5 no total) |
| `eval:vm-camera` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:691; docs/CI-EVALS-INVENTARIO-2026-12.md:866; demais no registro (3 no total) |
| `eval:vm-camera-modes` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:692; docs/CI-EVALS-INVENTARIO-2026-12.md:866 |
| `eval:vm-carregador` | one-off | .claude/agents/critico-visual-vm.md:69; docs/CI-EVALS-INVENTARIO-2026-12.md:693; demais no registro (10 no total) |
| `eval:vm-carregador-repete` | regua-regra | .claude/skills/fabrica-armas/SKILL.md:83; docs/CI-EVALS-INVENTARIO-2026-12.md:694; demais no registro (3 no total) |
| `eval:vm-catalog` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:695; docs/CI-EVALS-INVENTARIO-2026-12.md:867; demais no registro (3 no total) |
| `eval:vm-ciclo` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:696; docs/CI-EVALS-INVENTARIO-2026-12.md:867 |
| `eval:vm-cobertura` | one-off | .claude/agents/critico-visual-vm.md:68; docs/CI-EVALS-INVENTARIO-2026-12.md:697; demais no registro (8 no total) |
| `eval:vm-consistencia` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:698; docs/CI-EVALS-INVENTARIO-2026-12.md:867; demais no registro (4 no total) |
| `eval:vm-detalhe` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (6 no total) |
| `eval:vm-dmr-assets` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:699; docs/CI-EVALS-INVENTARIO-2026-12.md:868 |
| `eval:vm-dmr-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:700; docs/CI-EVALS-INVENTARIO-2026-12.md:868 |
| `eval:vm-dmr-tools` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:701; docs/CI-EVALS-INVENTARIO-2026-12.md:868 |
| `eval:vm-enquadramento-idle` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:702; docs/CI-EVALS-INVENTARIO-2026-12.md:868; demais no registro (6 no total) |
| `eval:vm-enquadramento-placar` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (10 no total) |
| `eval:vm-foundation` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:704; docs/CI-EVALS-INVENTARIO-2026-12.md:869 |
| `eval:vm-frame` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:705; docs/CI-EVALS-INVENTARIO-2026-12.md:869; demais no registro (4 no total) |
| `eval:vm-funil-luva` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:706; docs/CI-EVALS-INVENTARIO-2026-12.md:869; demais no registro (3 no total) |
| `eval:vm-identity` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:707; docs/CI-EVALS-INVENTARIO-2026-12.md:869; demais no registro (6 no total) |
| `eval:vm-kit` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (7 no total) |
| `eval:vm-launch` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; tools/eval/suites.mjs#fast; demais no registro (17 no total) |
| `eval:vm-lmg-final` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:709; docs/CI-EVALS-INVENTARIO-2026-12.md:870; demais no registro (6 no total) |
| `eval:vm-lmg-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:710; docs/CI-EVALS-INVENTARIO-2026-12.md:870 |
| `eval:vm-luz-mao` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (6 no total) |
| `eval:vm-manga-oca` | one-off | .claude/skills/fabrica-armas/SKILL.md:81; docs/CI-EVALS-INVENTARIO-2026-12.md:711; demais no registro (6 no total) |
| `eval:vm-manga-tela` | regua-regra | .claude/skills/fabrica-armas/SKILL.md:81; docs/CI-EVALS-INVENTARIO-2026-12.md:712; demais no registro (5 no total) |
| `eval:vm-manga-tela-fabrica` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:713; docs/CI-EVALS-INVENTARIO-2026-12.md:871 |
| `eval:vm-mao` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (6 no total) |
| `eval:vm-maos` | one-off | .claude/agents/critico-visual-vm.md:69; docs/CI-EVALS-INVENTARIO-2026-12.md:714; demais no registro (8 no total) |
| `eval:vm-maos-armas` | portao-ci | package.json#eval:melee-vm; docs/CI-EVALS-INVENTARIO-2026-12.md:715; demais no registro (10 no total) |
| `eval:vm-maos-armas-catalogo` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:716; docs/CI-EVALS-INVENTARIO-2026-12.md:871 |
| `eval:vm-maos-mobile-desktop` | portao-ci | scripts/ci/gatilho.mjs#portao; .github/workflows/portao-browser.yml:320; demais no registro (9 no total) |
| `eval:vm-maos-time` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:718; docs/CI-EVALS-INVENTARIO-2026-12.md:872 |
| `eval:vm-mira` | one-off | .claude/agents/critico-visual-vm.md:68; CHANGELOG.md:4698; demais no registro (11 no total) |
| `eval:vm-mira-golden` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:720; docs/CI-EVALS-INVENTARIO-2026-12.md:872; demais no registro (3 no total) |
| `eval:vm-mira-janela` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:721; docs/CI-EVALS-INVENTARIO-2026-12.md:873 |
| `eval:vm-moving-shoulder` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:722; docs/CI-EVALS-INVENTARIO-2026-12.md:873; demais no registro (3 no total) |
| `eval:vm-moving-target` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:723; docs/CI-EVALS-INVENTARIO-2026-12.md:873; demais no registro (3 no total) |
| `eval:vm-moving-third` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:724; docs/CI-EVALS-INVENTARIO-2026-12.md:873; demais no registro (3 no total) |
| `eval:vm-orientacao` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:725; docs/CI-EVALS-INVENTARIO-2026-12.md:874; demais no registro (4 no total) |
| `eval:vm-p90-final` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:726; docs/CI-EVALS-INVENTARIO-2026-12.md:874 |
| `eval:vm-p90-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:727; docs/CI-EVALS-INVENTARIO-2026-12.md:874 |
| `eval:vm-parallax` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:728; docs/CI-EVALS-INVENTARIO-2026-12.md:874; demais no registro (3 no total) |
| `eval:vm-parallax-far` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:729; docs/CI-EVALS-INVENTARIO-2026-12.md:875; demais no registro (3 no total) |
| `eval:vm-pegada-k` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:730; docs/CI-EVALS-INVENTARIO-2026-12.md:875; demais no registro (3 no total) |
| `eval:vm-pente-na-mao` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:731; docs/CI-EVALS-INVENTARIO-2026-12.md:875 |
| `eval:vm-pistol-deagle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:732; docs/CI-EVALS-INVENTARIO-2026-12.md:875 |
| `eval:vm-pistol-deagle-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:733; docs/CI-EVALS-INVENTARIO-2026-12.md:876 |
| `eval:vm-pistol-pt38` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:734; docs/CI-EVALS-INVENTARIO-2026-12.md:876 |
| `eval:vm-pistol-pt38-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:735; docs/CI-EVALS-INVENTARIO-2026-12.md:876 |
| `eval:vm-pistol-revolver` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:736; docs/CI-EVALS-INVENTARIO-2026-12.md:876; demais no registro (4 no total) |
| `eval:vm-pistol-revolver-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:737; docs/CI-EVALS-INVENTARIO-2026-12.md:877 |
| `eval:vm-pistola-ref` | one-off | .claude/agents/critico-visual-vm.md:68; docs/CI-EVALS-INVENTARIO-2026-12.md:738; demais no registro (8 no total) |
| `eval:vm-placar` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; tools/eval/suites.mjs#fast; demais no registro (20 no total) |
| `eval:vm-precision-assets` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:740; docs/CI-EVALS-INVENTARIO-2026-12.md:877 |
| `eval:vm-precision-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:741; docs/CI-EVALS-INVENTARIO-2026-12.md:877 |
| `eval:vm-precision-tools` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:742; docs/CI-EVALS-INVENTARIO-2026-12.md:878 |
| `eval:vm-precision-visual` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:743; docs/CI-EVALS-INVENTARIO-2026-12.md:878 |
| `eval:vm-presence` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:vm-recoil-tracking` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:745; docs/CI-EVALS-INVENTARIO-2026-12.md:878; demais no registro (3 no total) |
| `eval:vm-rede` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; .github/workflows/ci.yml:349; demais no registro (4 no total) |
| `eval:vm-reguas` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:747; docs/CI-EVALS-INVENTARIO-2026-12.md:878; demais no registro (7 no total) |
| `eval:vm-relevo-luva` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (6 no total) |
| `eval:vm-reload-prop-snap` | regua-regra | package.json#check:vm |
| `eval:vm-retoque` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (5 no total) |
| `eval:vm-rifle-akm` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:748; docs/CI-EVALS-INVENTARIO-2026-12.md:879 |
| `eval:vm-rifle-akm-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:749; docs/CI-EVALS-INVENTARIO-2026-12.md:879 |
| `eval:vm-rifle-awp` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:750; docs/CI-EVALS-INVENTARIO-2026-12.md:879 |
| `eval:vm-rifle-awp-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:751; docs/CI-EVALS-INVENTARIO-2026-12.md:879 |
| `eval:vm-rifle-carbine` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:752; docs/CI-EVALS-INVENTARIO-2026-12.md:880 |
| `eval:vm-rifle-carbine-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:753; docs/CI-EVALS-INVENTARIO-2026-12.md:880 |
| `eval:vm-rifle-famas` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:754; docs/CI-EVALS-INVENTARIO-2026-12.md:880 |
| `eval:vm-rifle-famas-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:755; docs/CI-EVALS-INVENTARIO-2026-12.md:880 |
| `eval:vm-rifle-g3` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:756; docs/CI-EVALS-INVENTARIO-2026-12.md:881 |
| `eval:vm-rifle-g3-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:757; docs/CI-EVALS-INVENTARIO-2026-12.md:881 |
| `eval:vm-rifle-m4` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:758; docs/CI-EVALS-INVENTARIO-2026-12.md:881 |
| `eval:vm-rifle-m4-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:759; docs/CI-EVALS-INVENTARIO-2026-12.md:881 |
| `eval:vm-rifle-m400` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:760; docs/CI-EVALS-INVENTARIO-2026-12.md:882 |
| `eval:vm-rifle-m400-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:761; docs/CI-EVALS-INVENTARIO-2026-12.md:882 |
| `eval:vm-rifle-m92` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:762; docs/CI-EVALS-INVENTARIO-2026-12.md:882 |
| `eval:vm-rifle-m92-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:763; docs/CI-EVALS-INVENTARIO-2026-12.md:882 |
| `eval:vm-rifle-md97` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:764; docs/CI-EVALS-INVENTARIO-2026-12.md:883 |
| `eval:vm-rifle-md97-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:765; docs/CI-EVALS-INVENTARIO-2026-12.md:883 |
| `eval:vm-rifle-scar` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:766; docs/CI-EVALS-INVENTARIO-2026-12.md:883 |
| `eval:vm-rifle-scar-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:767; docs/CI-EVALS-INVENTARIO-2026-12.md:883 |
| `eval:vm-rifle-tavor` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:768; docs/CI-EVALS-INVENTARIO-2026-12.md:884 |
| `eval:vm-rifle-tavor-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:769; docs/CI-EVALS-INVENTARIO-2026-12.md:884 |
| `eval:vm-rig` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:770; docs/CI-EVALS-INVENTARIO-2026-12.md:884; demais no registro (5 no total) |
| `eval:vm-serving` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:771; docs/CI-EVALS-INVENTARIO-2026-12.md:884; demais no registro (4 no total) |
| `eval:vm-serving-config` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#jogo; demais no registro (6 no total) |
| `eval:vm-serving-prod` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:773; docs/CI-EVALS-INVENTARIO-2026-12.md:885; demais no registro (4 no total) |
| `eval:vm-shotgun-final` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:774; docs/CI-EVALS-INVENTARIO-2026-12.md:885 |
| `eval:vm-shotgun-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:775; docs/CI-EVALS-INVENTARIO-2026-12.md:885 |
| `eval:vm-smg-mp5` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:776; docs/CI-EVALS-INVENTARIO-2026-12.md:885 |
| `eval:vm-smg-mp5-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:777; docs/CI-EVALS-INVENTARIO-2026-12.md:886 |
| `eval:vm-smg-uzi` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:778; docs/CI-EVALS-INVENTARIO-2026-12.md:886 |
| `eval:vm-smg-uzi-lifecycle` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:779; docs/CI-EVALS-INVENTARIO-2026-12.md:886 |
| `eval:vm-target-tracking` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:780; docs/CI-EVALS-INVENTARIO-2026-12.md:886; demais no registro (3 no total) |
| `eval:vm-teto` | portao-ci | tools/eval/suites.mjs#fast; tools/eval/suites.mjs#vm; demais no registro (7 no total) |
| `eval:vm-troca-sem-legado` | portao-ci | .github/workflows/portao-browser.yml#portao-core; scripts/ci/gatilho.mjs#portao; demais no registro (11 no total) |
| `eval:vminspect` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:vmlabhud` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (11 no total) |
| `eval:vmrecoil` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:785; docs/CI-EVALS-INVENTARIO-2026-12.md:887; demais no registro (3 no total) |
| `eval:weapon-matrix` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (11 no total) |
| `eval:weapon-passe` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (12 no total) |
| `eval:weapon-preview-video` | regua-regra | docs/CI-EVALS-INVENTARIO-2026-12.md:788; docs/CI-EVALS-INVENTARIO-2026-12.md:887 |
| `eval:weapon-profiles` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:weapon-skin-body` | regua-regra | .claude/skills/fabrica-armas/SKILL.md:57; docs/CI-EVALS-INVENTARIO-2026-12.md:790; demais no registro (5 no total) |
| `eval:webgl` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (10 no total) |
| `eval:webglguard` | portao-ci | tools/eval/suites.mjs#deploy; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:wfcheckout` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (15 no total) |
| `eval:wfconcurrency` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (14 no total) |
| `eval:wflocal` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (15 no total) |
| `eval:wfpurge` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#fast; demais no registro (9 no total) |
| `eval:wfsecret` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (17 no total) |
| `eval:wftimeout` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; tools/eval/suites.mjs#HOOK; demais no registro (14 no total) |
| `eval:wind` | one-off | docs/CI-EVALS-INVENTARIO-2026-12.md:799; docs/CI-EVALS-INVENTARIO-2026-12.md:887; demais no registro (3 no total) |
| `eval:workflowguards` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#core; demais no registro (14 no total) |
| `eval:xpixel` | portao-ci | .github/workflows/ci.yml#reguas-e-site-b; tools/eval/suites.mjs#fast; demais no registro (7 no total) |
| `evidencia:pesos-lula` | one-off | tools/eval/pesos-lula-capture.mjs:13 |
| `feet` | one-off | .claude/skills/fabrica-personagens/SKILL.md:86; CHANGELOG.md:872; demais no registro (224 no total) |
| `feet:check` | portao-ci | tools/eval/suites.mjs#audio; tools/eval/suites.mjs#fast; demais no registro (11 no total) |
| `fetch-audio` | one-off | CHANGELOG.md:3846; CHANGELOG.md:3848; demais no registro (11 no total) |
| `fetch-viewmodels` | portao-ci | .github/workflows/cf-prod-deploy.yml#deploy; .github/workflows/cf-staging-deploy.yml#deploy; demais no registro (5 no total) |
| `gen:assetrev` | portao-ci | package.json#build; docs/visual-consistency/NORMAIS-PERSONAGENS.md:100; demais no registro (8 no total) |
| `gen:brasilia-ceu` | one-off | public/models/brasilia-hd/FONTE.md:21; tools/eval/README.md:120; demais no registro (4 no total) |
| `gen:catalogo` | one-off | docs/pacote-do-jogo.md:60; scripts/catalogo-jogo.mjs:37; demais no registro (7 no total) |
| `gen:lobby-flavio-arte` | one-off | CHANGELOG.md:42; docs/maps/operacao-decola.md:112 |
| `gen:pack-media` | one-off | tools/eval/char-native-audit.json:5 |
| `grafite` | one-off | .claude/skills/regua/SKILL.md:125; .claude/skills/regua/SKILL.md:22; demais no registro (218 no total) |
| `hd:512` | one-off | docs/hd-kit/degrau.md:52; docs/hd-kit/degrau.md:55; demais no registro (4 no total) |
| `hd:512:check` | one-off | docs/hd-kit/degrau.md:53 |
| `media` | one-off | .claude/skills/graphify/references/update.md:66; .codex/skills/graphify/references/update.md:66; demais no registro (436 no total) |
| `media:check` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#HOOK; demais no registro (16 no total) |
| `menuwalls` | one-off | tools/gen-menu-wallpapers.mjs:64; tools/gen-menu-wallpapers.mjs:70; demais no registro (3 no total) |
| `menuwalls:check` | portao-ci | tools/eval/suites.mjs#HOOK; tools/eval/suites.mjs#core; demais no registro (12 no total) |
| `mut:cameraoclusao` | portao-ci | .github/workflows/ci.yml#economia-ak-hud |
| `mut:flashbang` | portao-ci | .github/workflows/ci.yml#economia-ak-hud; tools/eval/suites.mjs#deploy; demais no registro (12 no total) |
| `mut:formatomelhorde` | one-off | tools/eval/README.md:141 |
| `mut:fragrestock` | one-off | tools/eval/README.md:140 |
| `mut:mantle` | portao-ci | .github/workflows/ci.yml#operacao-flavio-e-mantle; .github/workflows/ci.yml:1097; demais no registro (11 no total) |
| `mut:pistolacadencia` | one-off | tools/eval/README.md:139 |
| `mut:roundmunicao` | one-off | tools/eval/README.md:130 |
| `ops:aquecer` | one-off | CHANGELOG.md:283; docs/runbooks/operacao-autonoma.md:21; demais no registro (4 no total) |
| `ops:diag` | one-off | AGENTS.md:161; CHANGELOG.md:280; demais no registro (14 no total) |
| `ops:diag:local` | one-off | docs/runbooks/operacao-autonoma.md:16 |
| `ops:selftest` | portao-ci | tools/eval/suites.mjs#fast; .github/workflows/portao-browser.yml:747; demais no registro (10 no total) |
| `ops:test` | portao-ci | tools/eval/suites.mjs#fast; .github/workflows/vigia-cron-deploy.yml:56; demais no registro (16 no total) |
| `pacote` | one-off | .claude/skills/fabrica-armas/SKILL.md:94; .claude/skills/faction-pipeline/SKILL.md:76; demais no registro (689 no total) |
| `prepare` | one-off | CHANGELOG.md:1690; CHANGELOG.md:3072; demais no registro (53 no total) |
| `preview` | one-off | .claude/skills/bug-hunt/references/reguas.md:24; .claude/skills/faction-pipeline/SKILL.md:3; demais no registro (570 no total) |
| `preview:vm-precision` | one-off | tools/eval/viewmodel-precision-capture.mjs:3 |
| `prod:coherence` | one-off | docs/runbooks/operacao-autonoma.md:103; docs/runbooks/operacao-autonoma.md:80; demais no registro (6 no total) |
| `publish:packs` | one-off | CHANGELOG.md:36; docs/studio-character-release.md:21 |
| `release` | one-off | .claude/skills/csbrasil/SKILL.md:90; .claude/skills/faction-pipeline/SKILL.md:24; demais no registro (775 no total) |
| `setup` | one-off | .githooks/commit-msg:16; .githooks/pre-push:119; demais no registro (217 no total) |
| `skills:check` | one-off | .claude/skills/csbrasil/SKILL.md:15; AGENTS.md:155; demais no registro (4 no total) |
| `skills:sync` | one-off | .claude/skills/csbrasil/SKILL.md:15; AGENTS.md:155; demais no registro (4 no total) |
| `smoke:prod` | one-off | docs/quality-gates.md:242; docs/quality-gates.md:250; demais no registro (7 no total) |
| `spec` | one-off | .claude/skills/csbrasil/SKILL.md:112; .claude/skills/csbrasil/SKILL.md:20; demais no registro (353 no total) |
| `spec:check` | one-off | AGENTS.md:151; docs/visual-consistency/CONTINUATION.md:358; demais no registro (3 no total) |
| `strip:decalbg` | one-off | CHANGELOG.md:61; docs/runbooks/MIGRACAO-CLOUDFLARE.md:13; demais no registro (3 no total) |
| `studio:pack:install` | one-off | docs/studio-pack-integration.md:28 |
| `studio:pack:verify` | one-off | docs/studio-pack-integration.md:14; docs/studio-pack-integration.md:20 |
| `syntax` | portao-ci | .github/workflows/ci.yml#reguas-e-site-a; package.json#check:borda; demais no registro (71 no total) |
| `travessao:check` | portao-ci | .github/workflows/ci.yml#mapas-e-site; tools/eval/suites.mjs#HOOK; demais no registro (18 no total) |
| `verify:skills` | portao-ci | .github/workflows/ci.yml#mapas-e-site; .github/workflows/ci.yml:524; demais no registro (10 no total) |
| `vm:goldenver` | one-off | tools/eval/vm-cache-golden.mjs:63; tools/viewmodels/gen-goldenver.mjs:12 |
| `vm:publicar` | morto | Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção. |
| `voices` | one-off | CHANGELOG.md:127; CHANGELOG.md:2709; demais no registro (8 no total) |
| `walls:check` | portao-ci | tools/eval/suites.mjs#fast; tests/fixtures/eval-suites-baseline.json:143; demais no registro (3 no total) |

{/* END:GERADO:registro_reguas */}
