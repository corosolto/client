# Match loop extraction

- `public/js/loop-partida.js` owns browser frame subdivision and the order of systems within a simulation step. Its layer is `core` under ADR 0009.
- `Game.update(dt, render, dtObjetivo)` remains the entry point for the browser, the dedicated server and the harness. It guards paused and disposed games and presents the frame when requested.
- The browser keeps its existing step cap, draws only on the last step and passes discarded physics time to the objective clock. The dedicated server continues to supply its own delta.
- Run `npm run eval:passosim`, `npm run eval:simclock` and `npm run eval:camadas` to verify the loop. The Flávio duration and HD reveal checks cover the objective and loading boundaries.
- Run `npm run eval:passosim -- --base=cb706184e7` to compare physics time, objective time, step deltas and render count with the original browser branch and `Game.update`. The two clocks intentionally diverge on a capped frame.
- The Flávio timeout mutants load a mutated production module and enter through `Game.update`. The netcode spectator check observes viewmodel visibility after a real update.
- Measure `game.js` with `git cat-file -s <ref>:public/js/game.js`.
- Next slice can move presentation after the render gate into its own layer. Preserve the order of HUD, radar, world rendering, overlays and ambience, and keep map imports out of the simulation module.
