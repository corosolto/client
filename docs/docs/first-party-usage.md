# First-party usage measurement

The site serves its optional page-view script and collector from its own origin. A page view is sent only after the separate page-view choice is explicitly enabled in the browser. The collector accepts a fixed event and returns an empty response when collection is disabled or a write fails.

The browser stores consent in `cs_privacy_v2` in localStorage. The first load seeds that record from `cs_privacy` and checks for a legacy refusal again before committing it. The new runtime leaves the old key intact. After migration, a dated refusal saved there also applies in updated tabs, unless they hold a newer choice; at equal times, the refusal applies. A refusal saved there without a valid date applies only while updated tabs hold no acceptance with a valid date. A refusal dated in the future applies in every updated tab until an acceptance is made after that time. An acceptance dated in the future does not override a refusal. An acceptance saved there never changes the choice in updated tabs. IndexedDB serializes migration and consent writes across updated tabs. Each document can attempt one page view. A withdrawal aborts a pending request, and explicit reconsent can enable page views in subsequent documents.

The Worker uses [Cloudflare Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/get-started/) for page-view counts. Configure each permitted production origin independently:

- Set `USAGE_ORIGIN` to the exact canonical HTTPS site origin (`https://corosolto.com.br` or `https://www.corosolto.com.br`). Other origins remain disabled, including staging and preview.
- Bind the environment's dataset as `USAGE_EVENTS`.
- Configure the `USAGE_EVENTS_LIMIT` [rate limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).
- Disable automatic analytics beacon injection before enabling the counter.

Collection remains disabled if any required binding is missing or the normalized request origin does not match. The default HTTPS port normalizes to the canonical origin; non-default ports remain disabled, and the configuration must use the canonical origin without an explicit port. The rate limiter uses a shared event key per edge location; the recorded event contains no player identifier.

Run `npm run eval:privacy` to validate the loader, collector, consent, withdrawal, and disabled-collection behavior.
