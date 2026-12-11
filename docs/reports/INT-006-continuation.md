# INT-006 continuation

Objective: merge client #1557 history into an isolated branch based on staging, validate the merged tree, and open a PR to staging. Producer decides any merge after review and checks.

Base: `89127dd466f699a46e47541b979d5f6ffc9e58eb`. Recovery parent: `1e449d2c6fa23c44b072a4e1ebd384c9b7e73459`. Branch: `phase01/int1557-to-staging`.

A real merge produced 23 conflicts. Resolutions are staged; validation evidence and remaining gaps follow. Staging scoreboards were retained because the recovery measurements were made against a different source tree; no merged-tree visual measurement is claimed. Preserve both ownership guarantees and staging's browser routing and server arguments.

Next: commit the merge with signoff and Agent trailer, run the normal pre-push hook, then open a staging PR if the hook passes. Inspect the selected browser and smoke checks and report what remains unmeasured. No direct staging or main push. No merge or deploy.

Validation so far: Node v22.23.5; `npm ci` exit 0 (284 packages); focused `node --test` for server ownership, session roster and error provenance exit 0 (51/51); `npm run eval:piscina-corners`, `eval:piscina-trim`, `syntax`, `docs:check`, `arch:check` exit 0. `eval:roster-skins` initially failed against an obsolete unequip pattern already in staging; updated its assertion and mutation to the current guarded unequip path, then exit 0 (6 cases and 6 targeted mutants, plus package-script mutants). Production build result is recorded below. The trigger selects portao, smoke and site.

Conflict decisions (a = staging equivalent, b = recovery addition, c = combined; content except where marked add/add):

| File | Decision and reason | Protection |
| --- | --- | --- |
| public/js/main.js | a: same roster code, concise equivalent comment | roster session tests |
| scripts/ci/gatilho.mjs | c: retain staging privacy triggers and include parent guard | workflow guards pending |
| src/lib/error-provenance.mjs | a: same prefix regex, preserve staging explanation | error provenance tests |
| tests/fixtures/serve-eval/filho-dono.mjs | b, add/add: recovery extends fixture scenarios | server ownership tests |
| tests/fixtures/serve-eval/filho-sem-porta.mjs | b, add/add: add stderr fixture | server ownership tests |
| tests/roster-sessao.test.mjs | b, add/add: add async launch regression | roster session tests |
| tests/serve-eval-posse.test.mjs | b, add/add: preserve existing checks and add ownership scenarios | server ownership tests |
| tools/eval/README.md | b: document full announcement and lifecycle | server ownership tests |
| tools/eval/boot-orcamento-check.mjs | c: retain Ego route and use local Playwright for other route | boot gate pending |
| tools/eval/lib/serve-eval.mjs | c, add/add: guard and exact announcement plus staging args | server ownership tests; args caller pending |
| tools/eval/lib/vm-palco.mjs | c: local Playwright and owned server | server ownership tests |
| tools/eval/lobby-flavio-browser-gate.mjs | a: staging async lifecycle retains GPU and Ego support | lobby gate pending |
| tools/eval/lobby-flavio-browser.mjs | c: preserve GPU checks and use local Playwright | lobby gate pending |
| tools/eval/operacao-flavio-browser-gate.mjs | a: preserve staging Ego routing and cleanup | operation gate pending |
| tools/eval/peso-boot.mjs | a: equivalent warmup with concise explanation | boot gate pending |
| tools/eval/roster-skins-check.mjs | c: keep staging locked-card test and recovery causal mutants; adapt unequip assertion | roster skins gate |
| tools/eval/serve.mjs | a: equivalent port probe explanation | server ownership tests |
| tools/eval/suites.mjs | c: preserve staging suite and add recovery Piscina and eye gates | suite checks pending |
| tools/eval/vm-attach-fallback-check.mjs | b: require owned server | server ownership tests |
| tools/eval/vm-maos-time.mjs | b: require owned server | server ownership tests |
| tools/eval/vm-reguas-placar-16x9.json | a: staging inputs differ from recovery measurement | merged-tree measurement pending |
| tools/eval/vm-reguas-placar.json | a: staging inputs differ from recovery measurement | merged-tree measurement pending |
| tools/ops/tests/error-provenance.test.mjs | b: retain staging assertions and add recovery cases | error provenance tests |

Production `npm run build` exited 0 (Astro warned about request headers on prerendered pages). Workflow tests exited 0 (41/41); local Playwright and suite tests exited 0 (83/83); `eval:bot-olho` exited 0; server ownership re-run exited 0 (20/20) including the new staging-args regression. Browser portao, smoke and site preview remain unmeasured; trigger selected all three. No human gameplay or visual acceptance is claimed.

Merge checkpoint `424b6cf740e68b29610580436a30610ba78e2b8f` has the staging and recovery commits as parents. The normal pre-push hook blocked the first push: 120/122 deploy steps passed, with `eval:chao` missing Studio pack manifests (HTTP 404 in the fixture) and `eval:operacao-flavio:browser-gate` timing out at `waitForElapsed`. The full local log is `/tmp/int006-prepush-full.log`. A single isolated browser-gate retry exited 0; `npm run eval:chao` exited 0 when `STUDIO_PACK_ROOT=/Volumes/Zenith/Projects/game/corosolto/csbrasil/local/studio-packs` was supplied, including the afunda mutant. Next: retry the normal hook once with that declared input, then open a PR only if it passes. A successful isolated retry does not make the earlier hook green.
