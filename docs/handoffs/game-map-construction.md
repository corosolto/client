# Map construction at match startup

- The browser and simulations compose Game through [comMapa](../../public/js/partida-com-mapa.js). Map loading still completes before construction.
- The [rule](../../public/js/game.js) takes the resolved mapId, nomeDoMapa and either mundoPronto or monta(scene, texturas). A supplied world takes priority and its root joins the match scene.
- The builder sets the dedicated graffiti flag immediately before build. The radar reads the supplied name.
- The [static raycast index](../../public/js/static_raycast_index.js) belongs to core. Lajes keeps its own occlusion query.
- [Backend draft #281](https://github.com/corosolto/backend/pull/281) predates [launch #280](https://github.com/corosolto/backend/pull/280). Keep it unmerged. The replacement must preserve the launch event checks and omit the legacy adapter.
- Coordinate the server rollout with this client slice. Room must build on a cache miss and pass mundoPronto on both paths before the server embeds this client.
- Run `npm run eval:camadas`, `npm run eval:game-puro` and `npm run eval:mundo-pronto` including their mutants.
- Compare recordings with `npm run eval:partida-contra -- --base=cd4fb9153d` and repeat with `--mapas=lajes,amazonia --segundos=80`.
- Exit 78 reports incomplete line coverage. The missing-world error is exercised by mundo-pronto and raycast ranges and disposal by [stressLajesRaycast](../../tools/eval/lajes-raycast-stress.mjs).
- Later slices should move limparTexturas, the last authoredvm dependency, with ground grenades. The flag and crest work should take the remaining document access.

## Lane backlog after launch — Loja H

- Open a separate backend PR after launch. The cache keeps the first world's car geometry while the room announces a new `mapSeed` on reuse.
- In the architecture team's comparison, starting with the second match in the same process, 136 of 331 shot-blocking surfaces differed from what the player saw.
- Store the seed alongside the world in the cache and announce that seed whenever the room reuses the world.
- Add a regression test that opens two Loja H matches in one process, verifies cache reuse and compares the seed announced for each match with the seed used to build its world.
