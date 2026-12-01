import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import vm from 'node:vm';
import { privacyIndexedDB } from "./lib/privacy-indexeddb-fixture.mjs";

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const ORIGIN = 'https://corosolto.com.br';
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
if (mutant === 'ignore-refusal') source = source.replace('!pageAllowed() ||', 'false ||');
if (mutant === 'keep-optional-storage-on-refusal') source = source.replace('clearOptionalStorage();}', '}');
if (mutant === 'injects-third-party') source = source.replace(SCRIPT, 'https://outside.invalid/script.js');
if (mutant === 'sem-opt-in') source = source.replace("window.addEventListener('cs-page-usage-change', enableUsage);", '');
if (mutant === 'duplica-pendente') source = source.replace('if (usageScript ||', 'if (false ||');

const mutateSource = (before, after) => { assert(source.includes(before), 'Mutation must apply'); source = source.replace(before, after); };
if (mutant === 'origin-client') mutateSource("location.protocol !== 'https:' || location.port || !['corosolto.com.br','www.corosolto.com.br'].includes(location.hostname)", 'false');
if (mutant === 'v2-refusal') mutateSource("record?.analytics!==false && page?.version===PAGE_VERSION", "true && page?.version===PAGE_VERSION");
if (mutant === 'cross-tab') mutateSource('if(event.key!==KEY && event.key!==null)return;', 'if(event.key!==null)return;');
if (mutant === 'cross-reconsent') mutateSource("if(!localRefusal && !localPageRefusal && record?.analytics!==false && record?.pageUsage?.version===PAGE_VERSION && record.pageUsage.enabled===true)pageBlocked=false;", "if(false)pageBlocked=false;");
if (mutant === 'v2-telemetry') mutateSource("['corosolto-analytics-v1',VERSION].includes(value?.version)", "value?.version==='corosolto-analytics-v1'");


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
{
  const listeners = new EventTarget();
  const deliveries = [];
  let allowed = true;
  const window = {
    __csPrivacy: { pageAllowed: () => allowed },
    addEventListener: listeners.addEventListener.bind(listeners),
  };
  const change = value => {
    allowed = value;
    listeners.dispatchEvent(new Event('cs-page-usage-change'));
  };
  let emitter = script;
  if (mutant === 'drop-withdraw-retry') {
    assert(emitter.includes('sent = false;\n        request.abort();'), 'Mutation must apply');
    emitter = emitter.replace('sent = false;\n        request.abort();', 'request.abort();');
  }
  if (mutant === 'detach-new-request') {
    assert(emitter.includes('if (pending === request) pending = null;'), 'Mutation must apply');
    emitter = emitter.replace('if (pending === request) pending = null;', 'pending = null;');
  }
  vm.runInNewContext(emitter, {
    window, AbortController,
    fetch(_path, { signal }) {
      return new Promise(resolve => deliveries.push({ signal, resolve }));
    },
  });
  change(false);
  assert(deliveries[0].signal.aborted, 'Withdrawal must abort the pending page view');
  change(true);
  assert.equal(deliveries.length, 2, 'Explicit reconsent must retry an aborted page view');
  deliveries[0].resolve();
  await new Promise(setImmediate);
  change(false);
  assert(deliveries[1].signal.aborted, 'Completion of the old request must not detach the new controller');
  change(true);
  assert.equal(deliveries.length, 3);
  deliveries[2].resolve();
  await new Promise(setImmediate);
  change(false);
  change(true);
  assert.equal(deliveries.length, 3, 'A completed page view must count only once per document');
}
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
for (const origin of ['https://staging.corosolto.com.br', 'https://preview.corosolto.com.br', 'https://csbrasil.online', 'https://other.invalid', 'https://corosolto.com.br:8443', 'https://corosolto.com.br:444', 'http://corosolto.com.br', 'http://localhost']) {
  setBinding({ ...configured, USAGE_ORIGIN: origin });
  assert.equal(await (await getScript(origin)).text(), '', 'A configured noncanonical origin must serve a neutral script');
  const response = await POST({request:new Request(origin + COLLECT, {method:'POST',headers:{origin,'content-type':'application/json'},body:EVENT})});
  await assertNeutral(response);
}
assert.equal(written.length, 1, 'A noncanonical origin must never write');
setBinding(configured);
assert((await (await getScript('https://corosolto.com.br:443')).text()).length > 0, 'The explicit default HTTPS port normalizes to the canonical origin');
await assertNeutral(await POST({request:new Request('https://corosolto.com.br:443' + COLLECT, {method:'POST',headers:{origin:ORIGIN,'content-type':'application/json'},body:EVENT})}));
assert.equal(written.length, 2, 'The normalized canonical origin must allow the fixed event');
setBinding({ ...configured, USAGE_ORIGIN:'https://corosolto.com.br:443' });
assert.equal(await (await getScript()).text(), '', 'Configuration must use the exact canonical origin format');
setBinding({ ...configured, USAGE_ORIGIN:'https://www.corosolto.com.br' });
assert((await (await getScript('https://www.corosolto.com.br')).text()).length > 0, 'The www canonical origin must be enabled when configured');
setBinding({ ...configured, USAGE_ORIGIN:'https://www.corosolto.com.br' });
assert.equal(await (await getScript()).text(), '', 'A canonical origin must exactly match its configuration');
setBinding(configured);
written.length = 0;

async function boot(analytics, { pending = false, usage = script, page = false, host = 'corosolto.com.br', protocol = 'https:', port = '' } = {}) {
  const store = new Map([['cs_acq', 'old'], ['cs_ops_last', 'old'], ['cs_anon', 'fixture-identity'], ['awpbr_token', 'fixture-auth']]);
  if (analytics != null || page) store.set('cs_privacy_v2', JSON.stringify({ ...(analytics != null ? {version:VERSION,analytics}:{}), ...(page?{pageUsage:{version:'corosolto-page-view-v1',enabled:true}}:{}) }));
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
    window, document, CustomEvent, AbortController, console, indexedDB:privacyIndexedDB(),setTimeout,clearTimeout,AbortController, location:{protocol,hostname:host,port},
    localStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) },
    sessionStorage: { removeItem: (key) => session.delete(key) },
    fetch(path, options) {
      requests.push({ path, options });
      jobs.push(() => options.signal?.aborted ? null : collect(options.body));
      return new Promise(()=>{});
    },
  });
  function load(element) {
    assert.equal(element.src, SCRIPT);
    assert.notEqual(element.type, 'module', 'An early module invalidates the Firefox import map');
    if (element.loaded) return;
    element.loaded = true;
    if (mutant === 'sem-parada-retirada') usage = usage.replace('request.abort();', '');
    if (mutant === 'late-load' && usage) { assert(usage.includes('window.__csPrivacy?.pageAllowed() !== true'), 'Mutation must apply'); usage = usage.replace('window.__csPrivacy?.pageAllowed() !== true', 'false'); }
    vm.runInContext(usage, runtime);
    element.dispatchEvent(new Event('load'));
  }
  const flush = () => Promise.all(jobs.splice(0).map((job) => job()));
  const crossTab = (key = 'cs_privacy_v2', newValue = store.get(key) ?? null) => listeners.dispatchEvent(Object.assign(new Event('storage'), { key, newValue }));
  vm.runInContext(source, runtime);
  return { privacy: window.__csPrivacy, store, session, requests, scripts, load, flush, crossTab };
}

const fresh = await boot();
assert.equal(fresh.privacy.allowed(), true, 'Game telemetry keeps the existing default');
assert.equal(fresh.privacy.choice(), null);
assert.equal(fresh.scripts.length, 0, 'Page view must wait for recorded consent');
fresh.store.set('cs_privacy_v2', 'broken');
fresh.crossTab();
assert.equal(fresh.scripts.length, 0, 'Malformed preference must never grant page-view consent');
fresh.store.set('cs_privacy_v2', JSON.stringify({ version: 'fixture-old', analytics: true }));
fresh.crossTab();
assert.equal(fresh.scripts.length, 0, 'Old preferences must never grant page-view consent');
await fresh.privacy.set(true);
assert.equal(fresh.scripts.length, 0, 'Telemetry choice must not grant page-view consent');
await fresh.privacy.setPageUsage(true);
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
await fresh.privacy.set(true);
assert.equal(fresh.requests.length, 1, 'A document can emit only one event');
await fresh.privacy.set(false);
assert(!JSON.parse(fresh.store.get('cs_privacy_v2')).pageUsage, 'Telemetry refusal must clear page consent');
assert.equal(fresh.privacy.allowed(), false, 'A v2 refusal must remain refused for telemetry');
assert(!fresh.store.has('cs_acq') && !fresh.store.has('cs_ops_last'), 'Withdrawal purges optional storage');
assert(!fresh.session.has('cs_session') && !fresh.session.has('cs_invite_landing'));
assert.equal(fresh.store.get('cs_anon'), 'fixture-identity');
assert.equal(fresh.store.get('awpbr_token'), 'fixture-auth');
await fresh.privacy.set(true);
assert.equal(fresh.privacy.pageAllowed(), false, 'Re-enabling telemetry must not restore page consent');
assert.equal(fresh.requests.length, 1, 'Reconsent must not replay completed events');

const disabled = await boot(true, { usage: '', page: true });
assert.equal(disabled.scripts.length, 1, 'A saved choice can request the neutral script');
assert.equal(disabled.requests.length, 0, 'A neutral script must not start collection');

const oldAllowed = await boot(true);
assert.equal(oldAllowed.scripts.length, 0, 'Legacy affirmative telemetry choice must not grant page-view consent');
for (const host of ['staging.corosolto.com.br', 'preview.corosolto.com.br', 'csbrasil.online', 'other.invalid', 'localhost']) {
  const wrong = await boot(true, { page: true, host });
  assert.equal(wrong.scripts.length, 0, 'Noncanonical host must not load the emitter');
}
for (const options of [{protocol:'http:'},{port:'8443'}]) {
  const wrong = await boot(true, { page: true, ...options });
  assert.equal(wrong.scripts.length, 0, 'HTTP and nonstandard ports must not load the emitter');
}
const v1Refusal = await boot(false, {page:true});
assert.equal(v1Refusal.scripts.length, 0, 'A v1 refusal must remain effective');
assert.equal(v1Refusal.privacy.pageAllowed(),false, 'A v1 refusal must disable page consent');
const crossRefusal = await boot(true, { page: true, pending: true });
crossRefusal.store.set('cs_privacy_v2', JSON.stringify({ version: 'corosolto-analytics-v2', analytics: false }));
crossRefusal.crossTab();
assert.equal(crossRefusal.privacy.allowed(), false, 'A v2 refusal must remain refused for telemetry');
assert.equal(crossRefusal.privacy.pageAllowed(),false, 'A v2 refusal must disable page consent');
crossRefusal.load(crossRefusal.scripts[0]);
assert.equal(crossRefusal.requests.length, 0, 'A late emitter must respect a v2 refusal');
crossRefusal.store.set('cs_privacy_v2', JSON.stringify({ version: 'corosolto-analytics-v2', analytics: true }));
crossRefusal.crossTab();
assert.equal(crossRefusal.requests.length, 0, 'Changing telemetry after refusal must not revive page consent');
const crossRemoval = await boot(true, { page: true });
crossRemoval.store.delete('cs_privacy_v2');
crossRemoval.crossTab();
assert.equal(crossRemoval.privacy.pageAllowed(),false, 'Removing telemetry preference must disable page consent');
assert(crossRemoval.requests[0].options.signal.aborted, 'Removing telemetry preference aborts a pending page view');
const crossPageRemoval = await boot(true, { page: true });
crossPageRemoval.store.set('cs_privacy_v2', JSON.stringify({version:VERSION,analytics:true}));
crossPageRemoval.crossTab();
assert(crossPageRemoval.requests[0].options.signal.aborted, 'Cross-tab page consent removal aborts a pending page view');
const crossReconsent = await boot(false, { page: true });
await crossReconsent.privacy.setPageUsage(true);
crossReconsent.store.set('cs_privacy_v2', JSON.stringify({version:VERSION,analytics:true}));
crossReconsent.crossTab();
assert.equal(crossReconsent.scripts.length,0,'Telemetry reconsent alone must not restore page views');
const explicitPageChoice=JSON.stringify({version:VERSION,analytics:true,pageUsage:{version:'corosolto-page-view-v1',enabled:true}});
crossReconsent.store.set('cs_privacy_v2', explicitPageChoice);
crossReconsent.crossTab('cs_privacy_v2', explicitPageChoice);
assert.equal(crossReconsent.scripts.length,1,'A verified explicit page choice in another tab must activate the loader');

const denied = await boot(false);
assert.equal(denied.privacy.allowed(), false);
assert.equal(denied.scripts.length, 0, 'Stored refusal must block the emitter');
const pending = await boot(null, { pending: true });
await pending.privacy.setPageUsage(true);
await pending.privacy.setPageUsage(false);
await pending.privacy.setPageUsage(true);
assert.equal(pending.scripts.length, 1, 'A pending script must be reused');
await pending.privacy.setPageUsage(false);
pending.load(pending.scripts[0]);
assert.equal(pending.requests.length, 0, 'A late script must observe a newer refusal');
await pending.privacy.setPageUsage(true);
assert.equal(pending.requests.length, 1, 'Consent after late load starts the emitter');
pending.store.set('cs_privacy_v2', JSON.stringify({ version: VERSION, analytics: false }));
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

if (process.argv.includes('--browser')) await import('./privacy-browser-check.mjs');
