# Mode browser dependencies

- `portas-modos-na-tela.js` supplies page, loader, stride and boarding dependencies to the browser game. The pure game does not import it.
- `map_invasao_javaporcos.js` loads the browser preload lazily; `loading3d.js` uses the same adapter for its preview.
- Constructors accept the port explicitly or through `game.portasModos`. A port with `estrito` rejects missing browser dependencies.
- `npm run eval:camadas` checks the two modules without debt exceptions and injects each forbidden dependency independently.
- `eval:camadas`, `eval:game-puro`, `eval:javaporcos`, `eval:javaporcosloading`, `eval:javaporcosperf`, `eval:operacao-flavio`, `eval:operacao-flavio-online`, `eval:operacao-flavio-integracao` and `eval:operacao-boarding` passed locally. The spectator mutation targets the injected page port.
- A clean-context review found no actionable defects; browser behavior still needs independent verification.
- `check:fast` was interrupted when concurrent full runs were restricted. Before interruption it reported failures in emote presentation, posture, map quality, the absent audio manifest, graffiti signatures, decal ink, map surfaces and the Córrego contract. The graffiti inputs and map-quality violation match HEAD.
- Local proof setup: install verified Studio packs under `.proof/packs`; expose the installed Playwright through `.proof/prefix/lib/node_modules`; start `tools/eval/serve.mjs` and set `BASE` to its loopback URL. Do not target production.
- `eval:javaporcospassada` and `eval:javaporcosidentidade` need a browser run against `BASE`; preserve the browser lock and record platform-only skips.
- This adapter is temporary until the match assembly slice provides a shared construction point. Preserve lazy loading and the pure-game boundary when integrating it.
- Architecture review: wait for #1959 to reach staging before bringing staging into this branch once; the next push is held. Apply the revised PR body after synchronization, using `Owner: rubenmarcus` without a mention.
- Against base `607caa0d6`, the map-quality, audio-manifest, graffiti-layout, decal-ink, map-surface and Córrego checks reproduce locally; emote and posture baseline browser results remain unverified.
- The current CI run was cancelled. Confirm completed Javaporcos and Flávio browser jobs for HUD, Space-key skip and boarding on the final head. The existing browser scripts do not dispatch Space; add and validate that coverage before claiming it.
