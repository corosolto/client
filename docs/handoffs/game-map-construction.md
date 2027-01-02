# Map construction at match startup

- The browser and simulations compose Game through [comMapa](../../public/js/partida-com-mapa.js). Map loading still completes before construction.
- The [rule](../../public/js/game.js) takes the resolved mapId, nomeDoMapa and either mundoPronto or monta(scene, texturas). A supplied world takes priority and its root joins the match scene.
- The builder sets the dedicated graffiti flag immediately before build. The radar reads the supplied name.
- The [static raycast index](../../public/js/static_raycast_index.js) belongs to core. Lajes keeps its own occlusion query.
- [Backend draft](https://github.com/corosolto/backend/pull/281) builds on a cache miss and hands the world to Game on both paths. Keep the draft open. Merging main deploys the API.
- The pinned backend client predates mundoPronto. Retire the draft’s compatibility adapter when that pin advances.
- Check Loja H cache invalidation separately. Reusing car geometry across different seeds predates this extraction.
- Run `npm run eval:camadas`, `npm run eval:game-puro` and `npm run eval:mundo-pronto` including their mutants.
- Compare recordings with `npm run eval:partida-contra -- --base=cd4fb9153d` and repeat with `--mapas=lajes,amazonia --segundos=80`.
- Exit 78 reports incomplete line coverage. The missing-world error is exercised by mundo-pronto and raycast ranges and disposal by [stressLajesRaycast](../../tools/eval/lajes-raycast-stress.mjs).
- Later slices should move limparTexturas, the last authoredvm dependency, with ground grenades. The flag and crest work should take the remaining document access.
