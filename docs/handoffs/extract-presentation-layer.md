# Match frame presentation

- `Game.update` advances the simulation, then calls `_apresentarQuadro(dt)` only when rendering. The pure game implements that hook as a no-op.
- `partida-na-tela.js` installs `QuadroDaPartida` for the browser and the visual harness. Objective presentation still runs in the [simulation loop](extract-game-loop.md) on every step.
- `mapquality.js` now applies visibility cuts to the batches on the world root. `mapprops.js` still exports the original API.
- `soundscape.js` is the audio player in `view` under [ADR 0009](../adr/0009-camadas-do-jogo.md). Maps supply the sound configuration and the audio pack can override it.
- Run `npm run eval:passosim -- --base=06cf9b8840` for the browser clocks, step deltas, render counts and call order with and without post-processing.
- Both `--mutar=inverte-hud-radar` and `--mutar=antes-do-portao` must fail when passed to `eval:passosim`.
- Run `eval:game-puro`, `eval:camadas`, `eval:simclock`, `eval:operacao-duration` and `eval:hd-degrau` for simulation, dependencies, objectives and loading.
- For pixel comparison, freeze the bot updates and clock in a live match, then alternate the base and current update methods on the same frame with zero delta. Compare the full viewport including the HUD, radar and weapon on `piscina_treta` and `praca_poderes` with `bloom=0`.
- The individual HUD and radar methods remain on the game. Remote weapon synchronization is a separate slice.
- The standalone `eval:ambience` reports the same AM7 fauna budget failure on the base and the extraction. Its real match hook checks pass. The limits are unchanged.
