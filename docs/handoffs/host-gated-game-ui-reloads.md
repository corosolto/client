# Host-gated standalone UI and reloads

- Base: lane A, PR #1954 (`t3/host-platform-online-decoupling`). Open the delivery PR to `staging` only after that PR merges, then merge the updated base without rewriting history.
- Scheduling: the release freeze ended, but lane B waits for orchestration to confirm #1954 in `staging` and assign its test slot. Until then, only lightweight tests; no push, PR or `check:fast`. No merge.
- Contract and routing decisions: [ADR 0010](../adr/0010-host.md) and [ADR 0008](../adr/0008-rotas-fixas.md).
- The site keeps its full host. Standalone navigation, lobby panels and pause shortcuts require the corresponding offer. Static entry rejects unavailable section queries before loading the menu.
- Static screen URLs retain `/jogo/` or its prefixed/index.html form. Result Lobby and Other map reload that page with scenario launch parameters removed; Again uses the existing launch handler.
- `game.js`, `main.js` and `/api/unique` are untouched.
- Reproduce contract, every access mutant and URL round trips: `npm run eval:host`.
- Reproduce static reloads, real game launch, result actions and CSS visibility: `node tools/eval/host-ui-browser.mjs --foto=artifacts/host-ui/capturas`; CSS mutant: append `--mutantes` without `--foto`.
- Additional checks: `npm run eval:camadas`, `npm run eval:game-puro`, `npm run eval:jogo-sozinho`, `npm run eval:rotas`, `npm run eval:shaderbudget`, `npm run docs:check`, `npm run build`.
- Before/failure logs, targeted results and screenshots are local under `artifacts/host-ui/`; the new checks reproduce them without external site routes.
- The adversarial review found the pause community shortcut, unavailable deep links and CSS overriding login's hidden attribute. Each now has a failing control and a correction.
- Separate limitation: strict prefix-only hosting still exposes existing absolute image/font paths. The screenshot records missing artwork; route reload success does not certify complete asset relocation.
- Broad local gates are not certified green; the fast run was stopped to release the lane B slot. Reinstall Studio pins with `node scripts/fetch-studio-packs.mjs "$PWD/artifacts/host-ui/studio-packs"`; `STUDIO_PACK_ROOT="$PWD/artifacts/host-ui/studio-packs" node tools/eval/studio-character-check.mjs` now passes. The host UI, layer and documentation checks also pass.
- Before the next scheduled battery, source `artifacts/host-ui/local-env.sh`: it selects this worktree's Studio library, Chromium and npm prefix with the local Playwright link required by legacy checks. Start any eval server with that environment and a loopback API.
- PR check names must be read from actual runs: `portao-core`, `portao-render`, `chat-desktop`. Do not count skips as executed checks; read the latest bot review body and close all review conversations before handoff. Do not merge.
