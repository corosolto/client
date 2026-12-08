# Retrying ranking results

Issue: https://github.com/corosolto/client/issues/1491

Ranking results previously shared a single overwritten pending slot. The result
queue now owns every submission, including partial results on departure. The
payload captures the match identifier before dispatching callbacks that can
start a rematch. Retries reuse that snapshot.

`beforeunload` only requests confirmation during a live match. A cancelled close
or reload must leave both the match and its result identifier open. A non-persisted
`pagehide` submits the partial result through the same keepalive queue. A page
entering the back-forward cache keeps the live match without submitting a partial;
restoring it continues that match. Backgrounding or minimizing does not submit a
ranking result. Abrupt termination without `pagehide` can still lose a partial.
The cached document suspends queue timers and fences callbacks from its previous
drain. On restoration it reads the current session-storage record before sending
or saving: another document in the same tab may have completed those results or
added newer pending results. A failed restoration read blocks draining until it
can reconcile; it does not authorize using the cached snapshot. The same read barrier
applies at bootstrap, before any save or invalidation of an unknown record. While
blocked, the queue retains bounded, immutable local admissions and retries the read.
After recovery it merges them behind the authentic pending results, honoring retry
deadlines and completed or interrupted-POST identifiers. Recovery only retries
transport; it does not repeat local match statistics or match-end events.
Unwritten admissions remain in the document across another cache cycle. Failed
writes also retain unsent items locally; a later snapshot cannot erase those items
unless it supplies a matching pending result or terminal fact. Local terminal
history is reconciled with persisted history so a failed terminal save cannot
turn a known outcome back into a sendable result.

The FIFO is scoped to a browser tab and stored in session storage. Reloading the
tab preserves pending results, retry deadlines and bounded deduplication history;
closing it ends retention. Storage failures emit a ranking warning. A POST requires
a saved `inFlight` marker. Successful removal of an older persisted snapshot
invalidates that copy but does not authorize a POST. When the checkpoint cannot
be saved, the result stays unsent and waits for storage recovery. The in-memory
queue can lose results on navigation. This deliberately does not claim cross-tab exclusion or offline delivery
after a tab is closed. The legacy local-storage pending slot is migrated once.

Queue capacity and retention are policy choices exported from
`public/js/result-queue.js`, along with the storage key. They bound memory and
stale ranking submissions rather than represent measured gameplay thresholds.
On overflow, the newest result is refused. Admissions made before an unknown FIFO
can be read have their own bounded memory buffer; after reconciliation they wait
for FIFO capacity. Those admissions become durable as space is available and a
save succeeds. Navigation that destroys the document can lose that buffer. Expired and permanently refused results
emit a reason through the queue's notification callback, mapped to the existing
ranking warning in `main.js`; neither blocks the next result. Completed identifiers
are retained only within the bounded history and retention window.

Only one POST is active per queue. HTTP 429 and the legacy `submit_cooldown`
error retain the head. HTTP 503 retains it only for `submit_cooldown`,
`rate_limit_unavailable`, `identity_unavailable`, `submit_unavailable` or
`not_configured`: these refusals precede the ranking write in backend PR 259 at commit
`2566ac3e2cf95450758235bd6bde77a27a263f2f` (`api/submit-match.ts` and
`api/_lib/supabase.ts`). Numeric and HTTP-date `Retry-After` values
take precedence over capped exponential backoff; a minimum delay prevents a zero
or past deadline from spinning. Results expire even if the server's deadline is
later than retention. The same-origin proxy forwards `Retry-After` unchanged.

There is no backend idempotency guarantee: backend PR 259 explicitly distinguishes
`submit_unconfirmed` from a pre-write refusal. An unconfirmed write, proxy
`upstream_unavailable` response, network failure,
timeout or POST interrupted by reload is therefore signaled and never automatically
replayed. A submit response whose body cannot be consumed or decoded is also
unconfirmed, except HTTP 429, whose status proves refusal. A 503 with empty,
malformed, null, missing or unknown error data supplies no pre-write evidence and
must not authorize replay. `Retry-After` alone does not prove a safe refusal. This
trades possible ranking loss for avoiding a duplicated score. The client match identifier alone cannot make a server write idempotent. Ordinary
non-transient responses are final and let the next result proceed.

`node tools/eval/result-queue-check.mjs` exercises the real main submission wrapper,
proxy and queue with controlled time, including rematch callbacks, reloads,
uncertain writes, overflow and expiry. It also requires behavioral mutations to
fail. It runs under `eval:apis`. No live ranking writes or browser captures are
needed for these transport assertions.
