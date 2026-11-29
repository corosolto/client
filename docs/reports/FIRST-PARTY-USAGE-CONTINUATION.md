# First-party usage handoff

Orca item 137 began at `631923bef03e65e112b759797a8e9146a02083f2` on `staging`. The patch also incorporates the staging update through `b856a6f4c250f761b4754f628f4208c99a0be12c`, which includes the local browser harness boot fix in [#1483](https://github.com/corosolto/client/pull/1483). Acceptance is a first-party script and collector, one anonymous page view per document after a saved browser choice, and a quiet response when collection is disabled or the write fails. Publish from `rubenmarcus:v2/first-party-usage` so the site preview deploy stays disabled. Check CI and Estraga-código on the replacement PR head and hand it to the independent reviewer.

## Provenance

The privacy slice of [#1423](https://github.com/corosolto/client/pull/1423) at `5bb2e93565` supplied the route shape and regression cases. Its local injection and refusal tests came from `7fe1e5e155` and `75500023c4`. The timeout case in `7e5a983228` motivated coverage of sink failure. The emitter and write path were rewritten. The retired-host restriction preserved by the Judge in `c6723c35e9` maps to the exact server-side origin match, with an offline wrong-origin check.

## Deploy gate

[Web Analytics](https://developers.cloudflare.com/web-analytics/faq/) documents beacon-based collection and no custom-event ingestion. The server adapter uses [Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/get-started/) instead. It counts page views independently of the previous dashboard and browser performance metrics.

Collection stays disabled until the site Worker has the exact `USAGE_ORIGIN`, a per-environment dataset binding named `USAGE_EVENTS`, and the `USAGE_EVENTS_LIMIT` [rate limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/). The shared event key sets a budget per edge location without introducing a player identifier. Configure staging and production separately and confirm that automatic beacon injection is disabled before activating the counter.

## Validation

`npm run eval:privacy` exercises the normal frontend loader and the Astro route handlers using a local fake browser transport and fake Worker bindings. It checks missing configuration, retired origin, CSP, invalid event and origin, rate denial, sink exceptions and unexpected responses, storage cleanup, and late and cross-tab withdrawal. The browser sends a single fixed event and omits cookies and referrer. The binding receives the fixed event name only. `npm run eval:cspwasm`, `npm run eval:apis`, `npm run eval:legal`, and `npm run eval:cfborda` pass.

Ego Lite exercised the production privacy control and Astro handlers through an isolated loopback fixture. It observed a single write after saving the choice, a same-origin POST with no cookie or referrer, and no script load or further write after withdrawal and reload.

The first protected push exposed a comment-style violation, a missing local character pack directory in `eval:chao`, and a browser timeout in the operations harness. The patch uses the repository's comment convention. Run the next protected push with the existing local pack root and the updated staging harness before checking the public PR head.
