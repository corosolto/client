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
if (mutant === 'cross-tab-choice') mutateSource('if(event.key===LEGACY_KEY){', 'if(false){');
if (mutant === 'boot-choice') mutateSource('else reconcileLegacy();', 'else if(false)reconcileLegacy();');
const guard = 'legacyAt<currentAt)return;';
if (mutant === 'tie-grant') mutateSource(guard, guard.replace('<currentAt', '<=currentAt'));
if (mutant === 'tie-unsaved') mutateSource('refusedAt>=standingAt', 'refusedAt>standingAt');
if (mutant === 'undated-boot' || mutant === 'undated-event') {
  const when = mutant === 'undated-boot' ? 'onEvent' : '!onEvent';
  mutateSource(guard, `(${when} ? legacyAt<currentAt : legacyAt && legacyAt<currentAt))return;`);
}
if (mutant === 'older-boot' || mutant === 'older-event') {
  const when = mutant === 'older-boot' ? 'onEvent' : '!onEvent';
  mutateSource(guard, `(${when} ? legacyAt<currentAt : !legacyAt))return;`);
}
const weak = {
  'weak-empty': '!current',
  'weak-undated-v2': "current && !('updatedAt' in current)",
  'weak-invalid-v2': "current && 'updatedAt' in current && !dateOf(current)",
  'weak-undated': "!('updatedAt' in legacy)",
  'weak-invalid': "'updatedAt' in legacy",
  'weak-boot': '!onEvent',
  'weak-event': 'onEvent',
};
if (weak[mutant]) mutateSource(guard, `legacyAt<currentAt || (!legacyAt && ${weak[mutant]}))return;`);
if (mutant === 'weak-unsaved') mutateSource('refusedAt>=standingAt', 'refusedAt && refusedAt>=standingAt');
if (mutant === 'invented-date') mutateSource('...(refusedAt?{updatedAt:refusedAt}:{})', 'updatedAt:refusedAt || new Date().toISOString()');
if (mutant === 'weak-accept-undone') mutateSource('localStorage.setItem(KEY,JSON.stringify(value));', 'if(!dateOf(parseRecord(localStorage.getItem(LEGACY_KEY))))delete value.updatedAt;localStorage.setItem(KEY,JSON.stringify(value));');
if (mutant === 'default-off') mutateSource('return choice()?.analytics!==false;', 'return choice()?.analytics===true;');
if (mutant === 'page-default-on') mutateSource('page?.version===PAGE_VERSION && page.enabled===true', '(!page || page.enabled===true)');
if (mutant === 'later-date-lost') mutateSource('withLock(()=>keepLaterDate(refusal)).catch(()=>{});', '');
if (mutant === 'later-date-event') mutateSource('    keepLaterDate(refusal);\n    localRefusal=false;', '    localRefusal=false;');
if (mutant === 'past-date-kept') mutateSource('legacyAt>new Date().toISOString() && legacyAt>refusalAt(current)', 'legacyAt>refusalAt(current)') || mutateSource('if(at<=new Date().toISOString() || (standing', 'if((standing');
if (mutant === 'earlier-date-kept') mutateSource(' && legacyAt>refusalAt(current)', '') || mutateSource('refusalAt(standing)>=at', 'refusalAt(standing)===at');
if (mutant === 'refuse-again-shortens') mutateSource('if(ahead)value.updatedAt=refusalAt(ahead);', '');
if (mutant === 'v2-only') mutateSource('aheadRefusal(record,clickedAt) || standingRefusal(value)', 'standingRefusal(value)');
if (mutant === 'v2-other-tab') mutateSource('for(const refusal of [telemetry(saved),ownRefusal]){', 'for(const refusal of [window.seenV2=window.seenV2 || telemetry(saved),ownRefusal]){');
if (mutant === 'v2-reload') mutateSource('function aheadRefusal(saved,clickedAt=\'\') {', "function aheadRefusal(saved,clickedAt='') { if(window.__csPrivacy.reloaded)return null;");
if (mutant === 'v2-forever') mutateSource('if(at>limit ||', "if(at>limit || (at>'2090' && localStorage.getItem(LEGACY_KEY)===null) ||");
if (mutant === 'v2-tie') mutateSource(' && at!==lastOwnAt', '');
if (mutant === 'tie-other') mutateSource(' || (clickedAt && at===limit && at!==lastOwnAt)', '');
if (mutant === 'tie-next') mutateSource('if(at>limit ||', "if(at>limit || (at==='2027-01-01T00:00:00.000Z' && clickedAt==='2027-01-01T00:00:00.001Z') ||");
if (mutant === 'tie-reload') mutateSource("lastOwnAt='';", "lastOwnAt=parseRecord(localStorage.getItem(KEY))?.updatedAt || '';");
if (mutant === 'tie-wait') mutateSource('limit=clickedAt && clickedAt<now?clickedAt:now', 'limit=now');
if (mutant === 'tie-before') mutateSource('if(at>limit ||', "if(at>limit || at==='2026-12-31T23:59:59.999Z' ||");
if (mutant === 'tie-after') mutateSource('if(at>limit ||', "if((at>limit && at!=='2027-01-01T00:00:00.001Z') ||");
if (mutant === 'v2-far-year') mutateSource('refusal?.analytics===false?refusalAt(refusal)', 'refusal?.analytics===false?dateOf(refusal)');
if (mutant === 'own-unsaved') mutateSource('telemetry(saved),ownRefusal]', 'telemetry(saved)]');
if (mutant === 'v2-page') mutateSource('aheadRefusal(record,clickedAt) || standingRefusal(telemetry(record))', 'standingRefusal(telemetry(record))');
if (mutant === 'v2-page') mutateSource('if(enabled && record?.analytics===false){pageBlocked=true;notifyPage();return false;}', '');
if (mutant === 'future-own-tab') mutateSource('refusal=analytics?aheadRefusal(record,clickedAt) || standingRefusal(value):null', 'refusal=null');
if (mutant === 'future-page') mutateSource('refusal=enabled?aheadRefusal(record,clickedAt) || standingRefusal(telemetry(record)):null', 'refusal=enabled?aheadRefusal():null');
if (mutant === 'future-unsaved') mutateSource('    keepLaterDate(refusal);\n    localRefusal=false;', '    localRefusal=false;');
if (mutant === 'future-unsaved') mutateSource('analytics!==false)localStorage.setItem(KEY,JSON.stringify(refusal));', 'analytics!==false);');
if (mutant === 'future-forever') mutateSource('if(at<acceptedAt(accepted))return null;', "if(at<acceptedAt(accepted) && at<'2090')return null;");
if (mutant === 'trust-future-accept') mutateSource("return at[0]!=='+' && at<=new Date().toISOString()?at:'';", 'return at;');
if (mutant === 'far-year') mutateSource("return at[0]==='+'?'9999-12-31T23:59:59.999Z':at;", 'return at;');
if (mutant === 'future-ignored') mutateSource('new Date(at).toISOString()===at', 'new Date(at).toISOString()===at && Date.parse(at)<=Date.now()');
if (mutant === 'clears-awpbr_settings') mutateSource("localStorage.removeItem('cs_acq');", "localStorage.removeItem('cs_acq');localStorage.removeItem('awpbr_settings');");
if (mutant === 'refusal-clears-progress') mutateSource('localRefusal=true;knownRefusal=true;pageBlocked=true;\n    clearOptionalStorage();', "localRefusal=true;knownRefusal=true;pageBlocked=true;\n    clearOptionalStorage();localStorage.removeItem('awpbr_settings');");
if (mutant === 'clears-session') mutateSource("sessionStorage.removeItem('cs_session');", "sessionStorage.removeItem('cs_session');sessionStorage.removeItem('essential');");
if (mutant === 'invalid-boot' || mutant === 'invalid-event') {
  const when = mutant === 'invalid-boot' ? 'onEvent' : '!onEvent';
  mutateSource('legacyAt=refusalAt(legacy),', `legacyAt=refusalAt(legacy) || (${when}?'':legacy?.updatedAt || ''),`);
}
if (mutant === 'invalid-v2') mutateSource('currentAt=acceptedAt(current)', "currentAt=acceptedAt(current) || (dateOf(current)?'':current?.updatedAt || '')");
if (mutant === 'loose-date') mutateSource('new Date(at).toISOString()===at', '!Number.isNaN(Date.parse(at))');
if (['undated-boot', 'undated-event', 'older-boot', 'older-event', 'invalid-boot', 'invalid-event', 'weak-boot', 'weak-event'].includes(mutant)) {
  mutateSource('function reconcileLegacy() {', 'function reconcileLegacy(onEvent) {');
  mutateSource('if(event.key===LEGACY_KEY){\n      reconcileLegacy();', 'if(event.key===LEGACY_KEY){\n      reconcileLegacy(true);');
}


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
  if (mutant === 'retry-after-withdrawal') {
    assert(emitter.includes('request.abort();'), 'Mutation must apply');
    emitter = emitter.replace('request.abort();', 'sent = false; request.abort();');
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
  assert.equal(deliveries.length, 1, 'Reconsent must not retry a page view in the same document');
  deliveries[0].resolve();
  await new Promise(setImmediate);
  change(false);
  change(true);
  assert.equal(deliveries.length, 1, 'Settling a withdrawn request must not allow another attempt');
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

async function boot(analytics, { pending = false, usage = script, page = false, host = 'corosolto.com.br', protocol = 'https:', port = '', legacy = null, store: shared = null, clock = null } = {}) {
  const store = shared || new Map([['cs_acq', 'old'], ['cs_ops_last', 'old'], ['cs_anon', 'fixture-identity'], ['awpbr_token', 'fixture-auth']]);
  if (legacy) store.set('cs_privacy', JSON.stringify(legacy));
  else if (analytics != null || page) store.set('cs_privacy_v2', JSON.stringify({ ...(analytics != null ? {version:VERSION,analytics}:{}), ...(page?{pageUsage:{version:'corosolto-page-view-v1',enabled:true}}:{}) }));
  const session = new Map([['cs_session', 'old'], ['cs_invite_landing', 'old'], ['essential', 'fixture']]);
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
    window, document, CustomEvent, AbortController, console, indexedDB:privacyIndexedDB(),setTimeout,clearTimeout,AbortController, ...(clock ? { Date: class extends Date { constructor(...args) { super(...(args.length ? args : [clock.now])); } static now() { return Date.parse(clock.now); } } } : {}), location:{protocol,hostname:host,port},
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

const sameInstant = await boot(null, { clock: { now: '2027-01-01T00:00:00.000Z' } });
await sameInstant.privacy.set(false);
await assert.doesNotReject(sameInstant.privacy.set(true), 'An acceptance in the same millisecond must take effect');
assert.equal(sameInstant.privacy.allowed(), true, 'An acceptance in the same millisecond must take effect');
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

const legacyCutover = await boot(null, { pending: true, legacy: { version: VERSION, analytics: true, updatedAt: '2026-11-30T12:00:00.000Z', pageUsage: { version: 'corosolto-page-view-v1', enabled: true } } });
await new Promise(setImmediate);
assert.equal(legacyCutover.scripts.length, 1, 'Migrated page consent must load the emitter');
legacyCutover.load(legacyCutover.scripts[0]);
assert.equal(legacyCutover.requests.length, 1, 'The migrated document must start the page view');
assert(!legacyCutover.requests[0].options.signal.aborted, 'The consented page view must start pending');
assert.equal(legacyCutover.privacy.allowed(), true, 'The migrated grant must allow telemetry');
assert.equal(legacyCutover.privacy.pageAllowed(), true, 'The migrated grant must allow page views');
legacyCutover.store.set('cs_privacy', JSON.stringify({ version: VERSION, analytics: false, updatedAt: '2026-12-01T12:00:00.000Z' }));
legacyCutover.crossTab('cs_privacy', legacyCutover.store.get('cs_privacy'));
assert.equal(legacyCutover.privacy.allowed(), false, 'A newer legacy choice must disable telemetry');
assert.equal(legacyCutover.privacy.pageAllowed(), false, 'A newer legacy choice must disable page views');
assert(legacyCutover.requests[0].options.signal.aborted, 'A newer legacy choice must abort the pending page view');
await new Promise(setImmediate);
const propagated = JSON.parse(legacyCutover.store.get('cs_privacy_v2'));
assert.equal(propagated.analytics, false, 'The newer legacy choice must be persisted under the v2 key');
assert.equal(propagated.updatedAt, '2026-12-01T12:00:00.000Z', 'The persisted choice must keep the newer timestamp');
assert(!propagated.pageUsage, 'The persisted choice must clear page consent');
legacyCutover.store.set('cs_privacy', JSON.stringify({ version: VERSION, analytics: true, updatedAt: '2026-11-30T18:00:00.000Z' }));
legacyCutover.crossTab('cs_privacy', legacyCutover.store.get('cs_privacy'));
assert.equal(legacyCutover.privacy.allowed(), false, 'An older legacy choice must not revive the newer v2 choice');
assert.equal(legacyCutover.privacy.pageAllowed(), false, 'An older legacy choice must not restore page views');
assert.equal(JSON.parse(legacyCutover.store.get('cs_privacy_v2')).analytics, false, 'An older legacy choice must not rewrite the v2 record');
const reloaded = await boot(null, { store: legacyCutover.store });
assert.equal(reloaded.privacy.allowed(), false, 'A reload must keep the reconciled choice');
assert.equal(reloaded.privacy.pageAllowed(), false, 'A reload must keep page views disabled');
assert.equal(reloaded.scripts.length, 0, 'A reload must not load the emitter');
assert.equal(reloaded.requests.length, 0, 'A reload must not start another page view');
const newerGrant = await boot(true, { page: true });
newerGrant.store.set('cs_privacy_v2', JSON.stringify({ version: 'corosolto-analytics-v2', analytics: true, updatedAt: '2026-12-01T12:00:00.000Z', pageUsage: { version: 'corosolto-page-view-v1', enabled: true } }));
newerGrant.store.set('cs_privacy', JSON.stringify({ version: VERSION, analytics: false, updatedAt: '2026-11-30T12:00:00.000Z' }));
newerGrant.crossTab('cs_privacy', newerGrant.store.get('cs_privacy'));
assert.equal(newerGrant.privacy.allowed(), true, 'An older legacy choice must not override a newer v2 choice');
assert.equal(newerGrant.privacy.pageAllowed(), true, 'An older legacy choice must not disable newer page consent');
assert.equal(JSON.parse(newerGrant.store.get('cs_privacy_v2')).analytics, true, 'An older legacy choice must not rewrite the newer v2 record');
assert(!newerGrant.requests[0].options.signal.aborted, 'An older legacy choice must not abort the granted page view');

const bootedRefusal = await boot(null, { store: (() => { const s = new Map([['cs_acq', 'old'], ['cs_ops_last', 'old'], ['cs_anon', 'fixture-identity'], ['awpbr_token', 'fixture-auth']]); s.set('cs_privacy_v2', JSON.stringify({ version: 'corosolto-analytics-v2', analytics: true, updatedAt: '2026-11-30T12:00:00.000Z', pageUsage: { version: 'corosolto-page-view-v1', enabled: true } })); s.set('cs_privacy', JSON.stringify({ version: VERSION, analytics: false, updatedAt: '2026-12-01T12:00:00.000Z' })); return s; })() });
assert.equal(bootedRefusal.privacy.allowed(), false, 'A newer saved legacy choice must disable telemetry');
assert.equal(bootedRefusal.privacy.pageAllowed(), false, 'A newer saved legacy choice must disable page views');
assert.equal(bootedRefusal.scripts.length, 0, 'A newer saved legacy choice must not load the emitter');
assert(!bootedRefusal.store.has('cs_acq') && !bootedRefusal.store.has('cs_ops_last'), 'A newer saved legacy choice must clear optional storage');
await new Promise(setImmediate);
const reconciledAtBoot = JSON.parse(bootedRefusal.store.get('cs_privacy_v2'));
assert.equal(reconciledAtBoot.analytics, false, 'The reconciled choice must persist under the v2 key');
assert.equal(reconciledAtBoot.updatedAt, '2026-12-01T12:00:00.000Z', 'The reconciled choice must keep the newer timestamp');
assert(!reconciledAtBoot.pageUsage, 'The reconciled choice must clear page consent');
const rebooted = await boot(null, { store: bootedRefusal.store });
assert.equal(rebooted.privacy.allowed(), false, 'A reload must keep the reconciled choice');
assert.equal(rebooted.privacy.pageAllowed(), false, 'A reload must keep page views disabled');
assert.equal(rebooted.requests.length, 0, 'A reload must not start a page view');
const bootedGrant = await boot(null, { store: (() => { const s = new Map(); s.set('cs_privacy_v2', JSON.stringify({ version: 'corosolto-analytics-v2', analytics: true, updatedAt: '2026-12-01T12:00:00.000Z', pageUsage: { version: 'corosolto-page-view-v1', enabled: true } })); s.set('cs_privacy', JSON.stringify({ version: VERSION, analytics: false, updatedAt: '2026-11-30T12:00:00.000Z' })); return s; })() });
assert.equal(bootedGrant.privacy.allowed(), true, 'An older saved legacy choice must not override a newer v2 choice');
assert.equal(bootedGrant.privacy.pageAllowed(), true, 'An older saved legacy choice must not disable newer page consent');
await new Promise(setImmediate);
assert.equal(JSON.parse(bootedGrant.store.get('cs_privacy_v2')).analytics, true, 'An older saved legacy choice must not rewrite the newer v2 record');
assert.equal(bootedGrant.scripts.length, 1, 'A newer v2 page consent must still load the emitter at boot');

const accepted = JSON.stringify({ version: 'corosolto-analytics-v2', analytics: true, updatedAt: '2026-12-01T12:00:00.000Z', pageUsage: { version: 'corosolto-page-view-v1', enabled: true } });
const withRecords = (legacy) => new Map([['cs_privacy_v2', accepted], ['cs_privacy', JSON.stringify({ version: VERSION, analytics: false, ...legacy })]]);
const tied = await boot(null, { store: withRecords({ updatedAt: '2026-12-01T12:00:00.000Z' }) });
assert.equal(tied.privacy.allowed(), false, 'A refusal with the same timestamp must win');
assert.equal(tied.privacy.pageAllowed(), false, 'A refusal with the same timestamp must disable page views');
assert.equal(tied.scripts.length, 0, 'A refusal with the same timestamp must not load the emitter');
await new Promise(setImmediate);
assert.equal(JSON.parse(tied.store.get('cs_privacy_v2')).analytics, false, 'The tied refusal must be persisted under the v2 key');
await tied.privacy.set(true);
assert.equal(tied.privacy.allowed(), true, 'A newer acceptance must take effect after a tie');
tied.crossTab('cs_privacy', tied.store.get('cs_privacy'));
assert.equal(tied.privacy.allowed(), true, 'A repeated record must not undo a newer acceptance');
const tiedReload = await boot(null, { store: tied.store });
assert.equal(tiedReload.privacy.allowed(), true, 'A newer acceptance must survive a reload');
const tiedOpen = await boot(null, { store: new Map([['cs_privacy_v2', accepted]]) });
tiedOpen.store.set('cs_privacy', JSON.stringify({ version: VERSION, analytics: false, updatedAt: '2026-12-01T12:00:00.000Z' }));
tiedOpen.crossTab('cs_privacy', tiedOpen.store.get('cs_privacy'));
assert.equal(tiedOpen.privacy.allowed(), false, 'A refusal with the same timestamp must win in an open tab');

const undatedBoot = await boot(null, { store: withRecords({}) });
assert.equal(undatedBoot.privacy.allowed(), true, 'An undated record must be ignored on boot');
assert.equal(undatedBoot.privacy.pageAllowed(), true, 'An undated record must not change page views on boot');
undatedBoot.crossTab('cs_privacy', undatedBoot.store.get('cs_privacy'));
assert.equal(undatedBoot.privacy.allowed(), true, 'An undated record must be ignored by event');
assert.equal(undatedBoot.privacy.pageAllowed(), true, 'An undated record must not change page views by event');
await new Promise(setImmediate);
assert.equal(undatedBoot.store.get('cs_privacy_v2'), accepted, 'An undated record must not rewrite the v2 record');
assert.equal(undatedBoot.store.get('cs_privacy'), JSON.stringify({ version: VERSION, analytics: false }), 'The old record must never be rewritten');
assert.deepEqual([...undatedBoot.store.keys()].sort(), ['cs_privacy', 'cs_privacy_v2'], 'Reconciling must not create another key');
const future = '2099-01-01T00:00:00.000Z';
const ahead = await boot(null, { store: withRecords({ updatedAt: future }) });
assert.equal(ahead.privacy.allowed(), false, 'A refusal dated in the future must win');
await new Promise(setImmediate);
await assert.rejects(ahead.privacy.set(true), /privacy_refused/, 'A refusal dated in the future must win in the accepting tab, because no acceptance is newer yet');
assert.equal(ahead.privacy.allowed(), false, 'The accepting tab must stay off');
assert.equal(ahead.privacy.choice()?.analytics, false, 'The choice sent to the account must stay refused');
assert.equal(await ahead.privacy.setPageUsage(true), false, 'Page views must not turn on over a refusal');
assert.equal((await boot(null, { store: ahead.store })).privacy.allowed(), false, 'A refusal dated in the future must win again on reload');

const late = JSON.stringify({ version: VERSION, analytics: false, updatedAt: future });
for (const purpose of ['telemetry', 'page']) {
  const open = await boot(null, { store: new Map([...withRecords({ updatedAt: '2020-01-01T00:00:00.000Z' })]) });
  open.store.set('cs_privacy', late);
  if (purpose === 'telemetry') await assert.rejects(open.privacy.set(true), /privacy_refused/, 'A refusal must win before its event arrives');
  else assert.equal(await open.privacy.setPageUsage(true), false, 'A refusal must stop page views before its event arrives');
  assert.equal(open.privacy.allowed(), false, `The tab must turn off: ${purpose}`);
  assert.equal(open.privacy.pageAllowed(), false, `Page views must turn off: ${purpose}`);
  open.store.delete('cs_privacy');
  assert.equal((await boot(null, { store: open.store })).privacy.allowed(), false, `The kept refusal must be saved for the next load: ${purpose}`);
}

const clock = { now: '2099-01-02T00:00:00.000Z' };
const afterTime = await boot(null, { store: ahead.store, clock });
assert.equal(afterTime.privacy.allowed(), false, 'The passing hour alone must not turn measurement on');
await assert.doesNotReject(afterTime.privacy.set(true), 'An acceptance after that hour must take effect');
assert.equal(afterTime.privacy.allowed(), true, 'An acceptance after that hour must take effect');
assert.equal((await boot(null, { store: ahead.store, clock })).privacy.allowed(), true, 'An acceptance after that hour must survive a reload');

const farYear = await boot(null, { store: withRecords({ updatedAt: '+010000-01-01T00:00:00.000Z' }) });
assert.equal(farYear.privacy.allowed(), false, 'A refusal with a far year must win');

{
  const listeners = new EventTarget(), element = () => ({ append() {} });
  let allowed = false;
  let screen = read('public/js/privacy-preferences.js');
  if (mutant === 'screen-stays-on') { const part = 'finally{check.checked=analyticsAllowed();'; assert(screen.includes(part), 'Mutation must apply'); screen = screen.replace(part, 'finally{'); }
  if (mutant === 'unhandled-refusal') { const part = 'try{await onChange(check.checked);}catch{}finally{'; assert(screen.includes(part), 'Mutation must apply'); screen = screen.replace(part, 'try{await onChange(check.checked);}finally{'); }
  const context = vm.createContext({ window: { __csPrivacy: { allowed: () => allowed, pageAllowed: () => false }, addEventListener: listeners.addEventListener.bind(listeners) }, document: { createElement: element, createTextNode: (text) => text } });
  vm.runInContext(screen.replace(/^import .*$/gm, '').replace(/^export /gm, '') + '\nglobalThis.mountPrivacyChoice=mountPrivacyChoice;', context);
  let entry = read('public/js/account-entry.js');
  if (mutant === 'account-told') { const part = 'if(!saved)return;try{'; assert(entry.includes(part), 'Mutation must apply'); entry = entry.replace("say(value?'Não foi possível salvar a escolha neste navegador.':'Medição desligada somente nesta aba; não foi possível salvar a escolha neste navegador.');throw e;}" + part, '}try{'); }
  const callers = [...entry.matchAll(/onChange:(async value=>\{.*?)\}\);$/gm)].map((match) => match[1]);
  assert.equal(entry.match(/setPrivacyChoice\(/g).length, callers.length, 'Every caller must be covered');
  for (const caller of callers) {
    const said = [], sent = [];
    const onChange = vm.runInNewContext(`(${caller})`, { setPrivacyChoice: async () => { throw new Error('privacy_refused'); }, say: (text) => said.push(text), socialApi: async (path, body) => sent.push(body), current: { authenticated: true } });
    const control = context.mountPrivacyChoice(element(), { onChange });
    control.checked = true;
    await assert.doesNotReject(control.onchange(), 'A refused acceptance must not leave a loose error');
    assert.equal(sent.length, 0, 'A refused acceptance must not reach the account');
    assert(!said.some((text) => /Permissão salva/.test(text)), 'The screen must not say measurement is on');
    assert.equal(control.checked, false, 'Every screen must show measurement off');
    assert.equal(control.disabled, false, 'Every screen must stay usable');
  }
  for (const outcome of [async () => null, async () => { throw new Error('privacy_refused'); }]) {
    const check = context.mountPrivacyChoice(element(), { onChange: outcome });
    check.checked = true;
    await check.onchange();
    assert.equal(check.checked, false, 'The screen must show measurement off when an acceptance does not take effect');
  }
  allowed = true;
  const check = context.mountPrivacyChoice(element(), { onChange: async () => ({}) });
  await check.onchange();
  assert.equal(check.checked, true, 'The screen must show an acceptance that took effect');
}

const essentials = { awpbr_token: 'fixture-auth', cs_anon: 'fixture-identity', cs_guest_identity: 'fixture-guest', awpbr_nick: 'fixture-nick', awpbr_settings: '{"fixture":1}', 'csbr-home-character': 'fixture-character', 'csbr-home-side': 'E' };
for (const updatedAt of ['2026-12-01T12:00:00.000Z', future, 'not-a-date', undefined]) for (const way of ['boot', 'event']) {
  const label = `${updatedAt} by ${way}`;
  const store = new Map([...Object.entries(essentials), ['cs_privacy_v2', accepted]]);
  const record = JSON.stringify({ version: VERSION, analytics: false, updatedAt });
  if (way === 'boot') store.set('cs_privacy', record);
  const player = await boot(null, { store });
  if (way === 'event') { store.set('cs_privacy', record); player.crossTab('cs_privacy', record); }
  await new Promise(setImmediate);
  for (const [key, value] of Object.entries(essentials)) assert.equal(store.get(key), value, `A refusal must not change ${key}: ${label}`);
  assert.equal(player.session.get('essential'), 'fixture', `A refusal must not change the game session: ${label}`);
  if (updatedAt === future) {
    await assert.rejects(player.privacy.set(true), /privacy_refused/);
    for (const [key, value] of Object.entries(essentials)) assert.equal(store.get(key), value, `A refused acceptance must not change ${key}`);
    assert.equal(player.session.get('essential'), 'fixture', 'A refused acceptance must not change the game session');
  }
}

for (const updatedAt of ['not-a-date', '', '2027-01-01', '2027-01-01T00:00:00Z', '2027-13-45T00:00:00.000Z', 1830000000000]) {
  const label = JSON.stringify(updatedAt);
  const invalid = await boot(null, { store: withRecords({ updatedAt }) });
  assert.equal(invalid.privacy.allowed(), true, `An invalid date must be ignored on boot: ${label}`);
  assert.equal(invalid.privacy.pageAllowed(), true, `An invalid date must not change page views on boot: ${label}`);
  invalid.crossTab('cs_privacy', invalid.store.get('cs_privacy'));
  assert.equal(invalid.privacy.allowed(), true, `An invalid date must be ignored by event: ${label}`);
  await new Promise(setImmediate);
  assert.equal(invalid.store.get('cs_privacy_v2'), accepted, `An invalid date must not rewrite the v2 record: ${label}`);
  await invalid.privacy.set(true);
  const again = await boot(null, { store: invalid.store });
  assert.equal(again.privacy.allowed(), true, `An invalid date must not undo an acceptance on reload: ${label}`);
  const current = JSON.stringify({ version: 'corosolto-analytics-v2', analytics: true, updatedAt });
  const badV2 = await boot(null, { store: new Map([['cs_privacy_v2', current], ['cs_privacy', JSON.stringify({ version: VERSION, analytics: false, updatedAt: '2026-11-30T12:00:00.000Z' })]]) });
  assert.equal(badV2.privacy.allowed(), false, `A dated refusal must win over an invalid v2 date: ${label}`);
  await new Promise(setImmediate);
  assert.equal(JSON.parse(badV2.store.get('cs_privacy_v2')).analytics, false, `A refusal over an invalid v2 date must be saved: ${label}`);
}
const weakV2 = {
  empty: {},
  'page choice only': { pageUsage: { version: 'corosolto-page-view-v1', enabled: true } },
  'undated acceptance': { version: 'corosolto-analytics-v2', analytics: true, pageUsage: { version: 'corosolto-page-view-v1', enabled: true } },
  'invalid-date acceptance': { version: 'corosolto-analytics-v2', analytics: true, updatedAt: 'not-a-date' },
};
for (const [kind, current] of Object.entries(weakV2)) for (const refusal of [{}, { updatedAt: 'not-a-date' }, { updatedAt: null }]) for (const way of ['boot', 'event']) {
  const label = `${kind}, ${JSON.stringify(refusal)}, ${way}`;
  const record = JSON.stringify({ version: VERSION, analytics: false, ...refusal });
  const store = new Map([...Object.entries(essentials), ['cs_privacy_v2', JSON.stringify(current)]]);
  if (way === 'boot') store.set('cs_privacy', record);
  const player = await boot(null, { store });
  if (way === 'event') { assert.equal(player.privacy.allowed(), true); store.set('cs_privacy', record); player.crossTab('cs_privacy', record); }
  assert.equal(player.privacy.allowed(), false, `Without a valid acceptance the refusal must win: ${label}`);
  assert.equal(player.privacy.pageAllowed(), false, `Without a valid acceptance page views must stay off: ${label}`);
  await new Promise(setImmediate);
  assert.deepEqual(JSON.parse(store.get('cs_privacy_v2')), { version: 'corosolto-analytics-v2', analytics: false }, `The refusal must be saved without an invented date: ${label}`);
  assert.equal((await boot(null, { store: new Map(store) })).privacy.allowed(), false, `The refusal must survive a reload: ${label}`);
  for (const [key, value] of Object.entries(essentials)) assert.equal(store.get(key), value, `A refusal must not change ${key}: ${label}`);
  assert.equal(player.session.get('essential'), 'fixture', `A refusal must not change the game session: ${label}`);
  await player.privacy.set(true);
  player.crossTab('cs_privacy', record);
  assert.equal(player.privacy.allowed(), true, `A later acceptance must hold: ${label}`);
  const reload = await boot(null, { store });
  assert.equal(reload.privacy.allowed(), true, `A later acceptance must survive a reload: ${label}`);
  assert.equal(reload.privacy.pageAllowed(), false, `A later acceptance must not restore page views: ${label}`);
}

for (const updatedAt of ['2099-01-01T00:00:00.000Z', '+010000-01-01T00:00:00.000Z']) for (const refusedAt of ['2026-12-01T12:00:00.000Z', undefined]) {
  const store = new Map([['cs_privacy_v2', JSON.stringify({ version: 'corosolto-analytics-v2', analytics: true, updatedAt })], ['cs_privacy', JSON.stringify({ version: VERSION, analytics: false, updatedAt: refusedAt })]]);
  const wrongClock = await boot(null, { store });
  assert.equal(wrongClock.privacy.allowed(), false, 'A refusal must win over an acceptance dated in the future');
  await new Promise(setImmediate);
  await wrongClock.privacy.set(true);
  assert.equal((await boot(null, { store })).privacy.allowed(), true, 'A new acceptance with the right clock must survive a reload');
}
const moving = { now: '2030-01-01T00:00:00.000Z' };
const movedBack = await boot(null, { store: new Map([['cs_privacy_v2', accepted]]), clock: moving });
movedBack.store.set('cs_privacy', JSON.stringify({ version: VERSION, analytics: false, updatedAt: '2028-01-01T00:00:00.000Z' }));
const pendingAccept = movedBack.privacy.set(true);
moving.now = '2027-01-01T00:00:00.000Z';
await assert.rejects(pendingAccept, /privacy_refused/, 'A clock moved back during the wait must not let the acceptance win');
assert.equal(movedBack.privacy.allowed(), false, 'A clock moved back must keep measurement off');

const refusedV2 = (updatedAt) => JSON.stringify({ version: 'corosolto-analytics-v2', analytics: false, updatedAt });
for (const updatedAt of [future, '+010000-01-01T00:00:00.000Z']) {
  const store = new Map([['cs_privacy_v2', refusedV2(updatedAt)]]);
  const player = await boot(null, { store });
  await assert.rejects(player.privacy.set(true), /privacy_refused/, `A saved refusal dated in the future must win without the old record: ${updatedAt}`);
  assert.equal(player.privacy.allowed(), false, 'The own tab must stay off');
  assert.equal(await player.privacy.setPageUsage(true), false, 'Page views must not turn on over a saved refusal');
  assert.equal(player.privacy.pageAllowed(), false, 'Page views must stay off');
  const reloaded = await boot(null, { store });
  reloaded.privacy.reloaded = true;
  await assert.rejects(reloaded.privacy.set(true), /privacy_refused/, 'A reload must keep the saved refusal');
  assert.equal(store.get('cs_privacy_v2'), refusedV2(updatedAt), 'The saved refusal must not change');
}
const sharedV2 = new Map([['cs_privacy_v2', accepted]]);
const laterTab = await boot(null, { store: sharedV2 });
await laterTab.privacy.set(true);
sharedV2.set('cs_privacy_v2', refusedV2(future));
await assert.rejects(laterTab.privacy.set(true), /privacy_refused/, 'Another tab must re-read the saved refusal');
assert.equal(laterTab.privacy.allowed(), false, 'Another tab must stay off');
const passed = { now: '2099-01-02T00:00:00.000Z' };
const afterSaved = await boot(null, { store: sharedV2, clock: passed });
await assert.doesNotReject(afterSaved.privacy.set(true), 'An acceptance after the saved hour must take effect');
assert.equal((await boot(null, { store: sharedV2, clock: passed })).privacy.allowed(), true, 'That acceptance must survive a reload');

const instant = '2027-01-01T00:00:00.000Z';
{
  const tick = { now: instant };
  const store = new Map([['cs_privacy_v2', accepted]]);
  const refusing = await boot(null, { store, clock: tick }), accepting = await boot(null, { store, clock: tick });
  await refusing.privacy.set(false);
  await assert.rejects(accepting.privacy.set(true), /privacy_refused/, 'Between two tabs the refusal must win in the same millisecond');
  for (const player of [refusing, accepting]) assert.equal(player.privacy.allowed(), false, 'Both tabs must stay off after the tie');
  tick.now = '2027-01-01T00:00:00.001Z';
  await assert.doesNotReject(accepting.privacy.set(true), 'The acceptance must take effect in the next millisecond');
  for (const player of [refusing, accepting]) assert.equal(player.privacy.allowed(), true, 'Both tabs must follow the acceptance in the next millisecond');
}
for (const [offset, refusedAt, wins] of [['-1 ms', '2026-12-31T23:59:59.999Z', false], ['exact', instant, true], ['+1 ms', '2027-01-01T00:00:00.001Z', true]]) {
  for (const where of ['tab already open', 'another tab', 'reload']) {
    const label = `${offset}, ${where}`;
    const tick = { now: instant };
    const store = new Map([['cs_privacy_v2', accepted]]);
    let player = where === 'tab already open' ? await boot(null, { store, clock: tick }) : null;
    store.set('cs_privacy_v2', refusedV2(refusedAt));
    if (where === 'another tab') { await boot(null, { store, clock: tick }); player = await boot(null, { store, clock: tick }); }
    if (where === 'reload') { const own = await boot(null, { store: new Map(), clock: { now: refusedAt } }); await own.privacy.set(false); store.set('cs_privacy_v2', own.store.get('cs_privacy_v2')); player = await boot(null, { store, clock: tick }); }
    assert.equal(await player.privacy.setPageUsage(true), false, `Page views must not turn on over a refusal: ${label}`);
    if (wins) {
      await assert.rejects(player.privacy.set(true), /privacy_refused/, `The refusal must win: ${label}`);
      assert.equal(player.privacy.allowed(), false, `Measurement must stay off: ${label}`);
      tick.now = '2027-01-01T00:00:00.002Z';
    }
    await assert.doesNotReject(player.privacy.set(true), `A newer acceptance must take effect: ${label}`);
    assert.equal(player.privacy.allowed(), true, `A newer acceptance must take effect: ${label}`);
    assert.equal((await boot(null, { store, clock: tick })).privacy.allowed(), true, `A newer acceptance must survive a reload: ${label}`);
  }
}
{
  const tick = { now: instant };
  const store = new Map([['cs_privacy_v2', accepted]]);
  const accepting = await boot(null, { store, clock: tick }), refusing = await boot(null, { store, clock: tick });
  await refusing.privacy.set(false);
  const pendingTie = accepting.privacy.set(true);
  tick.now = '2027-01-01T00:00:00.005Z';
  await assert.rejects(pendingTie, /privacy_refused/, 'A tie must be judged by the date of the acceptance, not by the end of the wait');
  assert.equal(accepting.privacy.allowed(), false, 'The tie must keep measurement off');
  await assert.doesNotReject(accepting.privacy.set(true), 'A later acceptance must take effect after a tie');
  assert.equal(refusing.privacy.allowed(), true, 'Every tab must follow the later acceptance');
}

class FailingMap extends Map { set(key, value) { if (this.failing && key === 'cs_privacy_v2') throw new Error('blocked'); return super.set(key, value); } }
for (const mode of ['saved', 'unsaved', 'superseded']) {
  const screenClock = { now: '2030-01-01T00:00:00.000Z' };
  const store = new FailingMap();
  const screen = await boot(null, { store, clock: screenClock });
  await new Promise(setImmediate);
  store.failing = mode === 'unsaved';
  const refusing = screen.privacy.set(false).catch(() => null);
  if (mode !== 'superseded') await refusing;
  store.failing = false;
  screenClock.now = '2027-01-01T00:00:00.000Z';
  await assert.rejects(screen.privacy.set(true), /privacy_refused/, `A refusal made on this screen with the clock ahead must win: ${mode}`);
  await refusing;
  assert.equal(screen.privacy.allowed(), false, `The screen must stay off: ${mode}`);
  assert.equal(await screen.privacy.setPageUsage(true), false, `Page views must stay off: ${mode}`);
  assert.equal((await boot(null, { store, clock: screenClock })).privacy.allowed(), false, `The refusal must survive a reload: ${mode}`);
  screenClock.now = '2030-01-01T00:00:00.000Z';
  await assert.doesNotReject(screen.privacy.set(true), `An acceptance in the same millisecond must take effect: ${mode}`);
  assert.equal(screen.privacy.allowed(), true, `An acceptance at that hour must take effect: ${mode}`);
}

const openTab = { now: '2030-01-01T00:00:00.000Z' };
const keptOpen = await boot(null, { store: withRecords({ updatedAt: '2026-01-01T00:00:00.000Z' }), clock: openTab });
await keptOpen.privacy.set(true);
openTab.now = '2026-06-01T00:00:00.000Z';
assert.equal(keptOpen.privacy.allowed(), true, 'Accepted limit: an open tab may go on after the clock moves back');
assert.equal((await boot(null, { store: keptOpen.store, clock: openTab })).privacy.allowed(), false, 'The refusal must apply again on reload');

const refusedOld = (updatedAt) => JSON.stringify({ version: VERSION, analytics: false, updatedAt });
for (const way of ['boot', 'event', 'set']) {
  const store = new Map([['cs_privacy_v2', refusedV2('2026-12-01T12:00:00.000Z')]]);
  if (way === 'boot') store.set('cs_privacy', refusedOld(future));
  const tab = await boot(null, { store });
  if (way !== 'boot') store.set('cs_privacy', refusedOld(future));
  if (way === 'event') tab.crossTab('cs_privacy', refusedOld(future));
  if (way === 'set') await assert.rejects(tab.privacy.set(true), /privacy_refused/);
  await new Promise(setImmediate);
  assert.equal(JSON.parse(store.get('cs_privacy_v2')).updatedAt, future, `The later refusal date must be saved by ${way}`);
  store.delete('cs_privacy');
  const other = await boot(null, { store });
  for (const player of [tab, other]) await assert.rejects(player.privacy.set(true), /privacy_refused/, `The refusal must hold after the old record is gone: ${way}`);
  await other.privacy.set(false);
  assert.equal(JSON.parse(store.get('cs_privacy_v2')).updatedAt, future, 'Refusing again must not shorten the refusal');
  assert.equal((await boot(null, { store })).privacy.allowed(), false, 'The refusal must survive a reload');
}
const pastDate = new Map([['cs_privacy_v2', refusedV2('2026-11-01T12:00:00.000Z')], ['cs_privacy', refusedOld('2026-12-01T12:00:00.000Z')]]);
await boot(null, { store: pastDate });
await new Promise(setImmediate);
assert.equal(JSON.parse(pastDate.get('cs_privacy_v2')).updatedAt, '2026-11-01T12:00:00.000Z', 'A past date must not rewrite the saved refusal');
const laterV2 = new Map([['cs_privacy_v2', refusedV2('2099-06-01T00:00:00.000Z')], ['cs_privacy', refusedOld(future)]]);
await boot(null, { store: laterV2 });
await new Promise(setImmediate);
assert.equal(JSON.parse(laterV2.get('cs_privacy_v2')).updatedAt, '2099-06-01T00:00:00.000Z', 'An earlier date must not replace a later one');

for (const legacy of [null, { version: VERSION, analytics: true }]) {
  const never = await boot(null, { legacy });
  await new Promise(setImmediate);
  never.crossTab('cs_privacy', never.store.get('cs_privacy') ?? null);
  for (const visit of [never, await boot(null, { store: never.store })]) {
    assert.equal(visit.privacy.allowed(), true, 'Without a refusal game telemetry must keep its default');
    assert.equal(visit.privacy.pageAllowed(), false, 'Without an acceptance page views must stay off');
    assert.equal(visit.scripts.length, 0, 'Without an acceptance the emitter must not load');
  }
}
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
