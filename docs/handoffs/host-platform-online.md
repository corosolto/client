# Platform capabilities in the game host

- The site supplies API routing, asset retry, client identity, media rotation and sharing through `usarHost`. Strict registration reports any missing method before installing the site host.
- Standalone play keeps static wallpapers and loads its audio files directly. The result card hides its share button and the lobby can copy the invite code when the host has no public invite origin.
- Public multiplayer tickets need API routing and client identity from the host. A directly configured local node still follows the existing ticket bypass for that node.
- Run `npm run eval:camadas` for the layer contract and the import mutants. Each reintroduced import must report its own CM2 violation. Run `npm run eval:host` and `npm run eval:game-puro` for host and simulation coverage.
- Run `node tools/eval/convite-origem-check.mjs` and `node tools/eval/client-ticket-fallback-check.mjs` to verify host-supplied invite links and the ticket endpoint and identity through reconnect.
