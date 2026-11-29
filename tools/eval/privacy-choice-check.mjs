import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import vm from 'node:vm';

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const ORIGIN = 'https://usage-fixture.invalid';
const SCRIPT = '/api/usage-script.js';
const COLLECT = '/api/usage-event';
const EVENT = '{"event":"page_view"}';
const VERSION = 'corosolto-analytics-v1';
const PRIVATE_FIXTURE = 'provider-fixture-private';
const providerMarker = /cloudflare|__cfBeacon|cdn-cgi|https?:\/\//i;
const mutant = process.argv.find((arg) => arg.startsWith('--mutant='))?.slice(9);
const requireSafeText = (text, label) => {
  assert(!providerMarker.test(text) && !text.includes(PRIVATE_FIXTURE), label);
};

let source = read('public/js/privacy-runtime.js');
requireSafeText(source, 'The privacy runtime must use first-party resources');
if (mutant === 'ignore-refusal') source = source.replace('choice()?.analytics !== true', 'false');
if (mutant === 'keep-optional-storage-on-refusal') source = source.replace('if(!analytics)clearOptionalStorage();', '');
if (mutant === 'injects-third-party') source = source.replace(SCRIPT, 'https://outside.invalid/script.js');
if (mutant === 'sem-opt-in') source = source.replace("window.addEventListener('cs-privacy-change', enableUsage);", '');
if (mutant === 'duplica-pendente') source = source.replace('if (usageScript ||', 'if (false ||');

const stub = new URL('data:text/javascript,export const env = new Proxy({}, { get: (_, key) => globalThis.__privacyFixtureBinding?.[key] });').href;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cloudflare:workers') return { url: stub, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
const { GET } = await import('../../src/pages/api/usage-script.js.ts');
const { POST } = await import('../../src/pages/api/usage-event.ts');
hooks.deregister();
const setBinding = (value) => { globalThis.__privacyFixtureBinding = value; };

const written = [];
const limitKeys = [];
const transport = { writeDataPoint(point) { written.push(point); } };
const rate = { async limit({ key }) { limitKeys.push(key); return { success: true }; } };
const configured = { USAGE_ORIGIN: ORIGIN, USAGE_EVENTS: transport, USAGE_EVENTS_LIMIT: rate };
const getScript = (origin = ORIGIN) => GET({ request: new Request(origin + SCRIPT) });
const collect = (body = EVENT, { origin = ORIGIN, contentType = 'application/json', query = '' } = {}) => POST({
  request: new Request(ORIGIN + COLLECT + query, {
    method: 'POST', headers: { origin, 'content-type': contentType }, body,
  }),
});

async function assertNeutral(response) {
  assert.equal(response.status, 204, 'Collector must acknowledge with an empty 204');
  assert.deepEqual([...response.headers], [['cache-control', 'no-store']]);
  assert.equal(await response.text(), '', 'Collector response must be empty');
}

setBinding({});
assert.equal(await (await getScript()).text(), '', 'No binding must serve a neutral script');
await assertNeutral(await collect());
setBinding({ ...configured, USAGE_EVENTS_LIMIT: undefined });
assert.equal(await (await getScript()).text(), '', 'A write binding needs a rate limit binding');
await assertNeutral(await collect());
assert.equal(written.length, 0, 'Missing configuration must disable writes');

setBinding(configured);
const scriptResponse = await getScript();
assert.equal(scriptResponse.status, 200);
assert.equal(scriptResponse.headers.get('content-type'), 'application/javascript; charset=utf-8');
assert.equal(scriptResponse.headers.get('cache-control'), 'no-store');
assert.equal(scriptResponse.headers.get('cross-origin-resource-policy'), 'same-origin');
assert.equal(scriptResponse.headers.get('x-content-type-options'), 'nosniff');
const script = await scriptResponse.text();
assert(script.length > 0, 'Configured binding must serve the local emitter');
requireSafeText(script, 'The emitted script must only carry first-party code and settings');
requireSafeText(JSON.stringify([...scriptResponse.headers]), 'Script headers carry server-only data');
assert.equal(await (await getScript('https://retired-fixture.invalid')).text(), '', 'Other origins must stay disabled');

for (const [body, options] of [
  ['{"event":"match"}', {}],
  ['{"event":"page_view","path":"/profile"}', {}],
  [EVENT, { origin: 'https://other-fixture.invalid' }],
  [EVENT, { contentType: 'text/plain' }],
  [EVENT, { query: '?path=fixture' }],
]) await assertNeutral(await collect(body, options));
assert.equal(written.length, 0, 'Only the admitted event and origin may reach the binding');
assert.deepEqual(limitKeys, ['page_view', 'page_view'], 'Malformed bodies must consume the aggregate rate budget');
limitKeys.length = 0;
await assertNeutral(await collect());
assert.deepEqual(written, [{ blobs: ['page_view'] }]);
assert.deepEqual(limitKeys, ['page_view'], 'The limiter key must be aggregate');
setBinding({ ...configured, USAGE_EVENTS_LIMIT: { async limit() { return { success: false }; } } });
await assertNeutral(await collect());
assert.equal(written.length, 1, 'A denied rate budget must suppress writes');
for (const writeDataPoint of [
  () => { throw new Error(PRIVATE_FIXTURE); },
  () => new Response(PRIVATE_FIXTURE, { status: 302, headers: { location: 'https://provider-fixture.invalid', 'x-fixture': PRIVATE_FIXTURE } }),
]) {
  setBinding({ ...configured, USAGE_EVENTS: { writeDataPoint } });
  assert.equal(await (await getScript()).text(), script, 'Script bytes must be independent of transport');
  await assertNeutral(await collect());
}
setBinding(configured);
written.length = 0;

async function boot(analytics, { pending = false, usage = script } = {}) {
  const store = new Map([['cs_acq', 'old'], ['cs_ops_last', 'old'], ['cs_anon', 'fixture-identity'], ['awpbr_token', 'fixture-auth']]);
  if (analytics != null) store.set('cs_privacy', JSON.stringify({ version: VERSION, analytics }));
  const session = new Map([['cs_session', 'old'], ['cs_invite_landing', 'old']]);
  const listeners = new EventTarget();
  const scripts = [];
  const requests = [];
  const jobs = [];
  const window = {
    addEventListener: listeners.addEventListener.bind(listeners),
    dispatchEvent: listeners.dispatchEvent.bind(listeners),
  };
  const document = {
    createElement: () => new EventTarget(),
    head: { appendChild(element) { scripts.push(element); if (!pending) load(element); } },
  };
  const runtime = vm.createContext({
    window, document, CustomEvent, AbortController, console,
    localStorage: { getItem: (key) => store.get(key), setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) },
    sessionStorage: { removeItem: (key) => session.delete(key) },
    fetch(path, options) {
      requests.push({ path, options });
      jobs.push(() => options.signal?.aborted ? null : collect(options.body));
      return Promise.resolve();
    },
  });
  function load(element) {
    assert.equal(element.src, SCRIPT);
    assert.notEqual(element.type, 'module', 'An early module invalidates the Firefox import map');
    if (element.loaded) return;
    element.loaded = true;
    if (mutant === 'sem-parada-retirada') usage = usage.replace('pending?.abort();', '');
    vm.runInContext(usage, runtime);
    element.dispatchEvent(new Event('load'));
  }
  const flush = () => Promise.all(jobs.splice(0).map((job) => job()));
  const crossTab = () => listeners.dispatchEvent(Object.assign(new Event('storage'), { key: 'cs_privacy' }));
  vm.runInContext(source, runtime);
  return { privacy: window.__csPrivacy, store, session, requests, scripts, load, flush, crossTab };
}

const fresh = await boot();
assert.equal(fresh.privacy.allowed(), true, 'Game telemetry keeps the existing default');
assert.equal(fresh.privacy.choice(), null);
assert.equal(fresh.scripts.length, 0, 'Page view must wait for recorded consent');
fresh.store.set('cs_privacy', 'broken');
fresh.crossTab();
assert.equal(fresh.scripts.length, 0, 'Malformed preference must never grant page-view consent');
fresh.store.set('cs_privacy', JSON.stringify({ version: 'fixture-old', analytics: true }));
fresh.crossTab();
assert.equal(fresh.scripts.length, 0, 'Old preferences must never grant page-view consent');
fresh.privacy.set(true);
assert.equal(fresh.scripts.length, 1);
assert.equal(fresh.requests.length, 1);
const [{ path, options }] = fresh.requests;
assert.equal(path, COLLECT);
assert.equal(options.body, EVENT);
assert.equal(options.method, 'POST');
assert.equal(options.headers['content-type'], 'application/json');
assert.equal(options.mode, 'same-origin');
assert.equal(options.credentials, 'omit');
assert.equal(options.redirect, 'error');
assert.equal(options.referrer, '');
assert.equal(options.referrerPolicy, 'strict-origin');
for (const result of await fresh.flush()) await assertNeutral(result);
fresh.privacy.set(true);
assert.equal(fresh.requests.length, 1, 'A document can emit only one event');
fresh.privacy.set(false);
assert.equal(fresh.privacy.allowed(), false);
assert(!fresh.store.has('cs_acq') && !fresh.store.has('cs_ops_last'), 'Withdrawal purges optional storage');
assert(!fresh.session.has('cs_session') && !fresh.session.has('cs_invite_landing'));
assert.equal(fresh.store.get('cs_anon'), 'fixture-identity');
assert.equal(fresh.store.get('awpbr_token'), 'fixture-auth');
fresh.privacy.set(true);
assert.equal(fresh.requests.length, 1, 'Reconsent must not replay completed events');

const disabled = await boot(true, { usage: '' });
assert.equal(disabled.scripts.length, 1, 'A saved choice can request the neutral script');
assert.equal(disabled.requests.length, 0, 'A neutral script must not start collection');

const denied = await boot(false);
assert.equal(denied.privacy.allowed(), false);
assert.equal(denied.scripts.length, 0, 'Stored refusal must block the emitter');
const pending = await boot(null, { pending: true });
pending.privacy.set(true);
pending.privacy.set(false);
pending.privacy.set(true);
assert.equal(pending.scripts.length, 1, 'A pending script must be reused');
pending.privacy.set(false);
pending.load(pending.scripts[0]);
assert.equal(pending.requests.length, 0, 'A late script must observe a newer refusal');
pending.privacy.set(true);
assert.equal(pending.requests.length, 1, 'Consent after late load starts the emitter');
pending.store.set('cs_privacy', JSON.stringify({ version: VERSION, analytics: false }));
pending.crossTab();
assert(pending.requests[0].options.signal.aborted, 'Cross-tab withdrawal must abort pending delivery');
assert.deepEqual(await pending.flush(), [null]);
assert.equal(written.length, 1, 'Only the consented, completed event was written');
delete globalThis.__privacyFixtureBinding;

const csp = JSON.parse(read('borda.json')).headers
  .flatMap(({ headers }) => headers)
  .find(({ key }) => key.toLowerCase() === 'content-security-policy').value;
const scriptSrc = csp.split(';').find((value) => value.trim().startsWith('script-src '));
assert(scriptSrc.includes("'self'"));
assert(!providerMarker.test(scriptSrc), 'Script policy must remove the old analytics source');

const privacyNotice = read('src/pages/privacidade.astro');
assert(!/cloudflare/i.test(privacyNotice), 'Public privacy notice must describe the processor without naming infrastructure');

const main=read('public/js/main.js');
for(const name of ['sendTelemetry','sendGameStarted','_pick','_picks','_pingPresenca','_funnel','_sendAcquisition','_sendPerf','_perfFinish','sendMatchEvent','sendTrainingFrames']){const start=main.indexOf(`function ${name}(`);assert(start>=0,name);const body=main.slice(start,main.indexOf('\n}',start));assert(body.includes('analyticsAllowed()'),`${name} must gate before collecting`);}
const index=read('src/pages/index.astro');assert(index.indexOf('/js/privacy-runtime.js')<index.indexOf('function reporta('));assert(/function reporta[\s\S]*?if \(!window\.__csPrivacy\?\.allowed\(\)\) return null/.test(index));assert(!index.includes("_s1.src = '/_vercel/insights/script.js'"),'No unconditional third-party tracker');
console.log('PASS first-party usage, neutral binding failures, CSP, consent, withdrawal and storage');
