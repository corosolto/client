import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { proxyApiRequest } from '../../../src/lib/api-proxy.mjs';

let source = readFileSync('public/js/main.js', 'utf8');
let queueSource = existsSync('public/js/result-queue.js') ? readFileSync('public/js/result-queue.js', 'utf8') : '';
const mutations = {
  'admission-loss': ['else schedule();', 'else { admissions = []; schedule(); }'],
  'invalidation-authority': ['storage.removeItem(RESULT_QUEUE_KEY); memoryOnly = true; return false;', 'storage.removeItem(RESULT_QUEUE_KEY); memoryOnly = true; return true;'],
  'bootstrap-read': ['restoreNeeded = !restore();', 'restore();'],
  'admission-history': ["if (history.some(x => x.id === item.payload.matchId)) return false;\n      const existing", 'if (false) return false;\n      const existing'],
  'history-merge': ['[...history, ...restoredHistory]', '[...restoredHistory]'],
  'unsaved-admission': ['if (!item.inFlight && !admissions.some(x => x.payload.matchId === item.payload.matchId)) admissions.push(item);', ''],
  dedupe: ['pending.some(x => x.payload.matchId === payload.matchId) || history.some(x => x.id === payload.matchId)', 'false'],
  flight: ['if (busy) return;', 'if (false) return;'],
  delay: ['Math.max(MIN_RETRY_MS, delay)', '0'],
  expiry: ['now() - item.created < retentionMs', 'true'],
  capacity: ['(reconciled ? pending.length + admissions.filter(x => !pending.includes(x)).length : admissions.length) >= limit', 'false'],
  'cache-reconcile': ['restoreNeeded = true;', 'restoreNeeded = false;'],
  'cache-generation': ['if (activeGeneration !== generation) return;', ''],
  'cache-finally': ['if (activeGeneration === generation) { busy = false; save(); schedule(); }', '{ busy = false; save(); schedule(); }'],
  checkpoint: ['if (!save()) {', 'if ((save(), false)) {'],
  invalidation: ['catch { return false; }', 'catch { return true; }'],
  uncertain: ["const uncertain = !reply || ['submit_unconfirmed', 'upstream_unavailable'].includes(reply.error)\n          || (reply.status === 503 && !safe503);", 'const uncertain = false;'],
  'unknown-503': ["['submit_cooldown', 'rate_limit_unavailable',\n          'identity_unavailable', 'submit_unavailable', 'not_configured'].includes(reply.error)", 'true'],
};
const endEvent = "document.dispatchEvent(new CustomEvent('cs-match-end', { detail: { mode: mpSessao ? 'multiplayer' : 'singleplayer' } }));";
const lifecycleMutations = {
  'body-read': ["if (path === '/api/submit-match' && r.status !== 429) throw error;", ''],
  departure: ["addEventListener('beforeunload', (e) => {", "addEventListener('beforeunload', (e) => {\n  const pl = partialPayload(); if (pl) { submitted = true; submitGlobal(pl); }"],
  bfcache: ['if (e.persisted) { resultQueue.suspend(); return; }', 'if (false) { resultQueue.suspend(); return; }'],
  'cache-suspend': ['resultQueue.suspend();', ''],
  'missing-departure': ["addEventListener('pagehide', (e) => {", "addEventListener('unused-pagehide', (e) => {"],
  'rematch-state': [`submitted = true;\n  ${endEvent}`, `${endEvent}\n  submitted = true;`],
};
const mutant = process.env.RESULT_QUEUE_MUTANT;
if (mutant && mutant !== 'proxy') {
  if (lifecycleMutations[mutant]) {
    const [before, after] = lifecycleMutations[mutant];
    assert.ok(source.includes(before), `mutation did not apply: ${mutant}`);
    source = source.replace(before, after);
  } else if (mutant === 'match-id') {
    assert.ok(source.includes('matchId: resultMatchId,'));
    source = source.replace('matchId: resultMatchId,', 'matchId: _matchEventId,');
  } else {
    assert.ok(mutations[mutant], `unknown mutant ${mutant}`);
    const [before, after] = mutations[mutant];
    assert.ok(queueSource.includes(before), `mutation did not apply: ${mutant}`);
    queueSource = queueSource.replace(before, after);
  }
  console.log(`MUTATION_APPLIED:${mutant}`);
}
const queueModule = queueSource ? await import(`data:text/javascript;base64,${Buffer.from(queueSource).toString('base64')}`) : {};
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
function clock(start = Date.UTC(2026, 11, 8)) {
  let time = start, id = 0;
  const timers = new Map();
  return {
    now: () => time,
    setTimeout: (fn, delay) => { timers.set(++id, { fn, at: time + delay }); return id; },
    clearTimeout: id => timers.delete(id),
    async advance(ms) {
      const end = time + ms;
      for (let guard = 0; guard < 1000; guard++) {
        await flush();
        const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > end) { time = end; await flush(); return; }
        time = next[1].at; timers.delete(next[0]); next[1].fn();
      }
      throw new Error('retry loop');
    },
  };
}
function storage() {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
}
function mainHarness({ lifecycle = false, onMatchEnd = () => {}, store = storage(), start, initialResponses = [] } = {}) {
  const c = clock(start), calls = [], responses = [...initialResponses], notes = [];
  const listeners = new Map(), telemetry = [], matchEvents = [];
  const addEventListener = (name, fn) => {
    if (!listeners.has(name)) listeners.set(name, []);
    listeners.get(name).push(fn);
  };
  let active = 0, peak = 0;
  const context = vm.createContext({ ...queueModule, AbortSignal: { timeout(ms) {
      const controller = new AbortController();
      c.setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), ms);
      return controller.signal;
    } }, localStorage: store, sessionStorage: store,
    addEventListener, document: { hidden: false, addEventListener,
      dispatchEvent: event => onMatchEnd(event, context) },
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    game: { state: 'live', time: 120, player: { kills: 1, deaths: 0, headshots: 0 },
      roundsWon: { E: 1, B: 0 }, mk: { best: 1 }, playerTeam: 'E', playerCharId: 'test' },
    _matchEventId: 'active', submitted: false, testMode: false, registeredNick: 'test', nickEl: { value: 'test' },
    currentMap: 'test', currentChar: 'test', currentFaction: 'E', mpSessao: null,
    getAnonId: () => 'uid', modoEfetivoAtual: () => 'abate', activeModeId: () => 'abate',
    sendTelemetry: () => telemetry.push('sent'), sendMatchEvent: kind => matchEvents.push(kind),
    _funnel() {}, _tipoDaPartida() {}, contagem: { partidaTerminada() {} }, telemetryGameContext: {},
    STATS_KEY: 'stats', renderPlayerPlate() {}, showLevelUp() {},
    createResultQueue: options => queueModule.createResultQueue({ now: c.now,
      setTimer: c.setTimeout, clearTimer: c.clearTimeout, ...options }),
    Date: class extends Date { static now = c.now; }, setTimeout: c.setTimeout, clearTimeout: c.clearTimeout,
    rankingBloqueado: '', apiUrl: p => p, submitNote: msg => notes.push(msg), clientUuid: () => 'legacy-id',
    fetch: async (path, init) => {
      active++; peak = Math.max(peak, active);
      calls.push({ payload: JSON.parse(init.body), at: c.now(), options: init });
      const response = responses.shift() || new Response('{}');
      try { return await (typeof response === 'function' ? response(init) : response); } finally { active--; }
    },
  });
  vm.runInContext(source.slice(source.indexOf('const TOKEN_KEY ='), source.indexOf('function submitNote(')) +
    source.slice(source.indexOf('function traduErroSubmit('), source.indexOf('// stats parciais quando')) +
    source.slice(source.indexOf(lifecycle ? 'function emPartida()' : 'const PENDING_KEY ='),
      source.indexOf('/* ---------------- local stats')), context);
  if (lifecycle) vm.runInContext(
    source.slice(source.indexOf('function loadStats()'), source.indexOf('/* ---------------- player plate')) +
    source.slice(source.indexOf('function playerXp('), source.indexOf('function showLevelUp(')), context);
  const dispatch = (name, options = {}) => {
    const event = { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...options };
    for (const fn of listeners.get(name) || []) fn(event);
    return event;
  };
  return { c, calls, responses, notes, context, telemetry, matchEvents, dispatch, peak: () => peak };
}

const finalStats = { won: true, kills: 9, deaths: 2, headshots: 2, bestStreak: 4,
  roundsP: 3, roundsB: 1, seconds: 500, team: 'E', character: 'test' };

test('real lifecycle: cancelled departures preserve the match and submit only its final statistics', async () => {
  for (const response of [new Response('{}'), new Response('{}', { status: 403 }),
    new Response('{"error":"submit_unconfirmed"}', { status: 503 })]) {
    const h = mainHarness({ lifecycle: true });
    h.responses.push(response);
    for (let attempt = 0; attempt < 3; attempt++) {
      assert.equal(h.dispatch('beforeunload').defaultPrevented, true);
      await flush();
      assert.equal(h.calls.length, 0, 'cancelled departure must not consume the match ID');
      assert.equal(h.context.submitted, false);
      assert.equal(h.context._matchEventId, 'active');
      assert.equal(h.telemetry.length, 0);
      assert.equal(h.matchEvents.length, 0);
    }
    Object.assign(h.context.game.player, { kills: 9, deaths: 2 });
    h.context.game.time = 500;
    await h.context.recordMatchStats(finalStats);
    await h.context.recordMatchStats(finalStats);
    await flush(); await h.c.advance(60000);
    assert.equal(h.calls.length, 1, 'double callback must not replay even refused or unconfirmed results');
    assert.equal(h.calls[0].payload.matchId, 'active');
    assert.equal(h.calls[0].payload.kills, 9);
    assert.equal(h.calls[0].payload.won, true);
    assert.equal(h.calls[0].payload.seconds, 500);
  }
});

test('real lifecycle: cancelled departure cannot replace the final result with an accepted or refused partial', async t => {
  for (const [label, status, body] of [['accepted', 200, '{}'], ['refused', 403, '{}'],
    ['unconfirmed', 503, '{"error":"submit_unconfirmed"}']]) {
    await t.test(label, async () => {
      const h = mainHarness({ lifecycle: true });
      h.responses.push(new Response(body, { status }));
      h.dispatch('beforeunload');
      await flush();
      await h.context.recordMatchStats(finalStats);
      await flush(); await h.c.advance(60000);
      assert.equal(h.calls.length, 1);
      assert.equal(h.calls[0].payload.matchId, 'active');
      assert.equal(h.calls[0].payload.kills, 9, 'the completed match must replace no earlier cancelled-exit snapshot');
      assert.equal(h.calls[0].payload.won, true);
    });
  }
});

test('real lifecycle: effective departure submits a single partial through the keepalive queue', async () => {
  const h = mainHarness({ lifecycle: true });
  assert.equal(h.dispatch('beforeunload').defaultPrevented, true);
  h.dispatch('pagehide', { persisted: false });
  h.dispatch('pagehide', { persisted: false });
  await flush();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].payload.matchId, 'active');
  assert.equal(h.calls[0].payload.kills, 1);
  assert.equal(h.calls[0].payload.won, false);
  assert.equal(h.calls[0].options.keepalive, true);
  assert.equal(h.calls[0].options.credentials, 'omit');
  assert.equal(h.context.submitted, true);
});

test('real lifecycle: bfcache and backgrounding preserve the live match until its final result', async () => {
  const h = mainHarness({ lifecycle: true });
  h.context.document.hidden = true;
  h.dispatch('visibilitychange');
  h.dispatch('pagehide', { persisted: true });
  await flush();
  assert.equal(h.calls.length, 0);
  assert.equal(h.context.submitted, false);
  assert.equal(h.telemetry.length, 0);
  assert.equal(h.matchEvents.length, 0);
  h.dispatch('pageshow', { persisted: true });
  h.context.document.hidden = false;
  h.dispatch('visibilitychange');
  await h.context.recordMatchStats(finalStats);
  h.dispatch('pagehide', { persisted: false });
  await flush();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].payload.kills, 9);
  assert.equal(h.calls[0].payload.won, true);
});

test('real lifecycle: a restored cached match can still be abandoned once', async () => {
  const h = mainHarness({ lifecycle: true });
  h.dispatch('pagehide', { persisted: true });
  h.dispatch('pageshow', { persisted: true });
  Object.assign(h.context.game.player, { kills: 4 });
  h.dispatch('pagehide', { persisted: false });
  await flush();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].payload.kills, 4);
  assert.equal(h.calls[0].payload.won, false);
});

test('real lifecycle: bfcache restoration reads a newer document before any retry or save', async t => {
  const store = storage(), a = mainHarness({ lifecycle: true, store });
  a.responses.push(response503('{"error":"submit_unavailable"}'));
  a.context.submitGlobal({ matchId: 'finished-by-b' });
  await flush();
  a.dispatch('pagehide', { persisted: true });
  const b = mainHarness({ lifecycle: true, store, start: a.c.now() + 60000 });
  await flush();
  assert.deepEqual(b.calls.map(x => x.payload.matchId), ['finished-by-b']);
  b.responses.push(new Response('{}', { status: 429, headers: { 'Retry-After': '5' } }));
  b.context.submitGlobal({ matchId: 'newer-pending' });
  await flush();
  const newer = store.getItem(queueModule.RESULT_QUEUE_KEY);
  assert.ok(JSON.parse(newer).history.some(x => x.id === 'finished-by-b'));
  assert.equal(JSON.parse(newer).pending[0].payload.matchId, 'newer-pending');
  b.dispatch('pagehide', { persisted: true });
  a.context.retryPending();
  await a.c.advance(60000);
  assert.equal(a.calls.length, 1, 'cached timer/drain must stay suspended before pageshow');
  assert.equal(store.getItem(queueModule.RESULT_QUEUE_KEY), newer, 'cached page must not overwrite the newer record');
  a.dispatch('pageshow', { persisted: true });
  a.context.retryPending();
  a.context.submitGlobal({ matchId: 'finished-by-b' });
  await flush();
  await a.c.advance(4999);
  assert.equal(a.calls.length, 1, 'restored page must honor the newer pending deadline');
  await a.c.advance(1);
  assert.deepEqual(a.calls.map(x => x.payload.matchId), ['finished-by-b', 'newer-pending']);
  assert.equal(JSON.parse(store.getItem(queueModule.RESULT_QUEUE_KEY)).pending.length, 0);
  assert.ok(JSON.parse(store.getItem(queueModule.RESULT_QUEUE_KEY)).history.some(x => x.id === 'finished-by-b'));
  assert.equal(a.context._matchEventId, 'active');
  assert.equal(a.context.submitted, false);
  assert.equal(a.telemetry.length, 0);
  t.diagnostic(JSON.stringify({ aPosts: a.calls.map(x => x.payload.matchId),
    bPosts: b.calls.map(x => x.payload.matchId), newerRecordPreserved: true }));
});

test('real lifecycle: a pre-cache POST completion cannot overwrite a newer document after restoration', async () => {
  const store = storage();
  let release;
  const a = mainHarness({ lifecycle: true, store });
  a.responses.push(new Promise(resolve => { release = resolve; }));
  a.context.submitGlobal({ matchId: 'interrupted-a' });
  await flush();
  a.dispatch('pagehide', { persisted: true });
  const b = mainHarness({ store });
  b.context.submitGlobal({ matchId: 'finished-b' });
  await flush();
  const newer = store.getItem(queueModule.RESULT_QUEUE_KEY);
  assert.equal(b.calls.length, 1);
  assert.ok(JSON.parse(newer).history.some(x => x.id === 'interrupted-a'));
  a.dispatch('pageshow', { persisted: true });
  release(new Response('{}'));
  await flush();
  assert.equal(store.getItem(queueModule.RESULT_QUEUE_KEY), newer);
  a.context.submitGlobal({ matchId: 'finished-b' });
  a.context.retryPending();
  await a.c.advance(60000);
  assert.equal(a.calls.length, 1);
  assert.ok(JSON.parse(store.getItem(queueModule.RESULT_QUEUE_KEY)).history.some(x => x.id === 'finished-b'));
});

test('real lifecycle: unreadable storage after bfcache blocks stale retries and saves until reconciliation', async () => {
  const backing = storage();
  let unreadable = false;
  const store = { ...backing, getItem(key) {
    if (unreadable && key === queueModule.RESULT_QUEUE_KEY) throw Error('temporarily unreadable');
    return backing.getItem(key);
  } };
  const a = mainHarness({ lifecycle: true, store });
  a.responses.push(response503('{"error":"submit_unavailable"}'));
  a.context.submitGlobal({ matchId: 'finished-by-b' }); await flush();
  a.dispatch('pagehide', { persisted: true });
  const b = mainHarness({ lifecycle: true, store, start: a.c.now() + 60000 });
  await flush();
  b.dispatch('pagehide', { persisted: true });
  const newer = backing.getItem(queueModule.RESULT_QUEUE_KEY);
  assert.ok(JSON.parse(newer).history.some(x => x.id === 'finished-by-b'));
  unreadable = true;
  a.dispatch('pageshow', { persisted: true });
  a.context.retryPending();
  assert.equal(a.context.submitGlobal({ matchId: 'other' }).queued, true);
  await a.c.advance(60000);
  assert.equal(a.calls.length, 1);
  assert.equal(backing.getItem(queueModule.RESULT_QUEUE_KEY), newer);
  unreadable = false;
  await a.c.advance(1000);
  a.context.submitGlobal({ matchId: 'finished-by-b' });
  await flush();
  assert.deepEqual(a.calls.map(x => x.payload.matchId), ['finished-by-b', 'other']);
  assert.equal(a.calls.length + b.calls.length, 3, 'the safe retry and the retained new admission must each POST once');
  assert.ok(JSON.parse(backing.getItem(queueModule.RESULT_QUEUE_KEY)).history.some(x => x.id === 'finished-by-b'));
});

test('R3: final results during blocked restoration survive recovery without repeating local stats', async t => {
  const backing = storage();
  let unreadable = false;
  const store = { ...backing, getItem(key) {
    if (unreadable && key === queueModule.RESULT_QUEUE_KEY) throw Error('read unavailable');
    return backing.getItem(key);
  } };
  const a = mainHarness({ lifecycle: true, store });
  a.dispatch('pagehide', { persisted: true });
  const b = mainHarness({ store });
  b.context.submitGlobal({ matchId: 'finished-b' }); await flush();
  b.responses.push(response503('{"error":"submit_unconfirmed"}'));
  b.context.submitGlobal({ matchId: 'ambiguous-b' }); await flush();
  const newer = backing.getItem(queueModule.RESULT_QUEUE_KEY);
  unreadable = true;
  a.dispatch('pageshow', { persisted: true });
  await a.context.recordMatchStats(finalStats);
  a.context._matchEventId = 'second-final'; a.context.submitted = false;
  await a.context.recordMatchStats({ ...finalStats, kills: 12 });
  a.context.submitGlobal({ matchId: 'active', kills: 99 });
  await a.c.advance(3000);
  assert.equal(a.calls.length, 0, 'unread state cannot authorize a POST');
  assert.equal(backing.getItem(queueModule.RESULT_QUEUE_KEY), newer, 'unread state cannot authorize a save');
  assert.equal(JSON.parse(backing.getItem('stats')).matches, 2);
  assert.equal(a.telemetry.length, 2); assert.equal(a.matchEvents.length, 2);
  unreadable = false;
  await a.c.advance(1000);
  assert.deepEqual(a.calls.map(x => [x.payload.matchId, x.payload.kills]), [['active', 9], ['second-final', 12]],
    'both consumed final payloads must be delivered once, in order');
  assert.equal(JSON.parse(backing.getItem('stats')).matches, 2, 'transport recovery must not rerun recordMatchStats');
  assert.equal(a.telemetry.length, 2); assert.equal(a.matchEvents.length, 2);
  const saved = JSON.parse(backing.getItem(queueModule.RESULT_QUEUE_KEY));
  for (const id of ['finished-b', 'ambiguous-b', 'active', 'second-final'])
    assert.ok(saved.history.some(x => x.id === id));
  t.diagnostic(JSON.stringify({ posts: a.calls.map(x => x.payload.matchId), localMatches: 2, statsEvents: a.matchEvents.length }));
});

test('R4: bootstrap read failure preserves unknown bytes, history and retry deadline', async t => {
  for (const failWrites of [false, true]) await t.test(`writes fail: ${failWrites}`, async () => {
    const backing = storage(), c = clock(), sent = [], events = [];
    const original = JSON.stringify({ pending: [{ payload: { matchId: 'authentic' }, created: c.now(),
      next: c.now() + 60000, attempts: 1 }], history: [{ id: 'completed', until: c.now() + 100000 }] });
    backing.setItem(queueModule.RESULT_QUEUE_KEY, original);
    let unreadable = true, writesDenied = failWrites, writes = 0, removals = 0;
    const store = { getItem(key) { if (unreadable) throw Error('read unavailable'); return backing.getItem(key); },
      setItem(key, value) { writes++; if (writesDenied) throw Error('quota'); backing.setItem(key, value); },
      removeItem(key) { removals++; backing.removeItem(key); } };
    const q = queueModule.createResultQueue({ storage: store, now: c.now, setTimer: c.setTimeout,
      clearTimer: c.clearTimeout, notify: e => events.push(e), send: async p => { sent.push(p.matchId); return { status: 200 }; } });
    assert.equal(backing.getItem(queueModule.RESULT_QUEUE_KEY), original, 'bootstrap must preserve the unread snapshot');
    assert.equal(writes, 0); assert.equal(removals, 0);
    await c.advance(1000);
    assert.equal(backing.getItem(queueModule.RESULT_QUEUE_KEY), original);
    unreadable = false;
    await c.advance(1000);
    assert.equal(q.enqueue({ matchId: 'completed' }).duplicate, true);
    writesDenied = false;
    await c.advance(57999); assert.deepEqual(sent, []);
    await c.advance(1); assert.deepEqual(sent, ['authentic']);
    assert.ok(events.some(x => x.reason === 'storage_unavailable'));
  });
});

test('reconciliation deduplicates deferred IDs against newer pending, completed and interrupted POST facts', async () => {
  const backing = storage(), c = clock(), sent = [], events = [];
  let unreadable = true;
  const store = { ...backing, getItem(key) { if (unreadable) throw Error('read unavailable'); return backing.getItem(key); } };
  const q = queueModule.createResultQueue({ storage: store, now: c.now, setTimer: c.setTimeout,
    clearTimer: c.clearTimeout, notify: e => events.push(e), send: async p => { sent.push(p); return { status: 200 }; } });
  for (const matchId of ['completed', 'interrupted', 'resumed', 'new-one', 'new-two']) {
    const payload = { matchId, kills: 7 };
    assert.equal(q.enqueue(payload).queued, true);
    payload.kills = 99;
    assert.equal(q.enqueue(payload).duplicate, true);
  }
  backing.setItem(queueModule.RESULT_QUEUE_KEY, JSON.stringify({ pending: [
    { payload: { matchId: 'interrupted' }, created: c.now(), next: c.now(), attempts: 0, inFlight: true },
    { payload: { matchId: 'resumed', kills: 3 }, created: c.now(), next: c.now() + 5000, attempts: 1 },
  ], history: [{ id: 'completed', until: c.now() + 60000 }] }));
  unreadable = false;
  await c.advance(4999); assert.deepEqual(sent, []);
  await c.advance(1);
  assert.deepEqual(sent.map(x => [x.matchId, x.kills]), [['resumed', 3], ['new-one', 7], ['new-two', 7]]);
  assert.equal(events.filter(x => x.reason === 'unconfirmed').length, 1);
  assert.equal(q.enqueue({ matchId: 'interrupted' }).duplicate, true);
  q.suspend(); await q.resume(); await c.advance(60000);
  assert.equal(sent.length, 3);
});

test('deferred admission is bounded and waits for space in the authentic FIFO', async () => {
  const backing = storage(), c = clock(), sent = [], events = [];
  let unreadable = true;
  const q = queueModule.createResultQueue({ storage: { ...backing, getItem(key) {
    if (unreadable) throw Error('read unavailable'); return backing.getItem(key);
  } }, limit: 2, now: c.now, setTimer: c.setTimeout, clearTimer: c.clearTimeout,
  notify: e => events.push(e), send: async p => { sent.push(p.matchId); return { status: 200 }; } });
  assert.equal(q.enqueue({ matchId: 'new-one' }).queued, true);
  assert.equal(q.enqueue({ matchId: 'new-two' }).queued, true);
  assert.equal(q.enqueue({ matchId: 'overflow' }).error, 'queue_full');
  backing.setItem(queueModule.RESULT_QUEUE_KEY, JSON.stringify({ pending: ['old-one', 'old-two'].map(matchId => ({
    payload: { matchId }, created: c.now(), next: c.now() + 5000, attempts: 1 })), history: [] }));
  unreadable = false;
  await c.advance(4999); assert.deepEqual(sent, []);
  await c.advance(1);
  assert.deepEqual(sent, ['old-one', 'old-two', 'new-one', 'new-two']);
  assert.equal(events.filter(x => x.reason === 'queue_full').length, 1);
});

test('unwritten local admissions survive another cache cycle and write recovery before consecutive deliveries', async () => {
  const backing = storage();
  let unreadable = false, unwritable = false;
  const store = { getItem(key) { if (unreadable && key === queueModule.RESULT_QUEUE_KEY) throw Error('read unavailable'); return backing.getItem(key); },
    setItem(key, value) { if (unwritable && key === queueModule.RESULT_QUEUE_KEY) throw Error('quota'); backing.setItem(key, value); },
    removeItem(key) { if (unwritable) throw Error('invalidation denied'); backing.removeItem(key); } };
  const a = mainHarness({ lifecycle: true, store });
  a.dispatch('pagehide', { persisted: true });
  unreadable = true;
  a.dispatch('pageshow', { persisted: true });
  await a.context.recordMatchStats(finalStats);
  a.context._matchEventId = 'second-final'; a.context.submitted = false;
  await a.context.recordMatchStats({ ...finalStats, kills: 12 });
  unreadable = false; unwritable = true;
  await a.c.advance(1000);
  assert.equal(a.calls.length, 0);
  a.dispatch('pagehide', { persisted: true });
  unwritable = false;
  const b = mainHarness({ store });
  b.context.submitGlobal({ matchId: 'finished-b' }); await flush();
  a.dispatch('pageshow', { persisted: true });
  await a.c.advance(1000);
  assert.deepEqual(a.calls.map(x => x.payload.matchId), ['active', 'second-final']);
  const saved = JSON.parse(backing.getItem(queueModule.RESULT_QUEUE_KEY));
  for (const id of ['active', 'second-final', 'finished-b']) assert.ok(saved.history.some(x => x.id === id));
  assert.ok(a.notes.some(x => x.includes('armazenamento seguro')));
});

test('blocked restoration retains an effective departure partial until storage recovery', async () => {
  const backing = storage(); let unreadable = false;
  const store = { ...backing, getItem(key) {
    if (unreadable && key === queueModule.RESULT_QUEUE_KEY) throw Error('read unavailable');
    return backing.getItem(key);
  } };
  const h = mainHarness({ lifecycle: true, store });
  h.dispatch('pagehide', { persisted: true }); unreadable = true;
  h.dispatch('pageshow', { persisted: true });
  h.dispatch('pagehide', { persisted: false });
  await h.c.advance(1000); assert.equal(h.calls.length, 0);
  unreadable = false; await h.c.advance(1000);
  assert.deepEqual(h.calls.map(x => [x.payload.matchId, x.payload.won]), [['active', false]]);
  assert.equal(h.context.submitted, true);
});

test('quota invalidation retains safely refused unsent results across another document in the same tab', async () => {
  const backing = storage(); let failWrites = false, release;
  const store = { ...backing, setItem(key, value) {
    if (failWrites && key === queueModule.RESULT_QUEUE_KEY) throw Error('quota');
    backing.setItem(key, value);
  } };
  const a = mainHarness({ lifecycle: true, store, initialResponses: [new Promise(resolve => { release = resolve; })] });
  a.context.submitGlobal({ matchId: 'safe-refusal' }); await flush();
  failWrites = true;
  release(new Response('{}', { status: 429, headers: { 'Retry-After': '60' } })); await flush();
  assert.equal(backing.getItem(queueModule.RESULT_QUEUE_KEY), null);
  a.dispatch('pagehide', { persisted: true }); failWrites = false;
  const b = mainHarness({ store }); b.context.submitGlobal({ matchId: 'finished-b' }); await flush();
  a.dispatch('pageshow', { persisted: true });
  await a.c.advance(59999); assert.equal(a.calls.length, 1);
  await a.c.advance(1);
  assert.deepEqual(a.calls.map(x => x.payload.matchId), ['safe-refusal', 'safe-refusal']);
  assert.ok(JSON.parse(backing.getItem(queueModule.RESULT_QUEUE_KEY)).history.some(x => x.id === 'finished-b'));
});

test('unwritten terminal history wins over an older replayable snapshot after a failed save', async () => {
  const backing = storage(); let failWrites = false, release;
  const store = { getItem: backing.getItem, setItem(key, value) {
    if (failWrites && key === queueModule.RESULT_QUEUE_KEY) throw Error('quota');
    backing.setItem(key, value);
  }, removeItem() { throw Error('invalidation denied'); } };
  const a = mainHarness({ lifecycle: true, store, initialResponses: [new Promise(resolve => { release = resolve; })] });
  a.context.submitGlobal({ matchId: 'terminal' }); await flush();
  failWrites = true; release(response503('{"error":"submit_unconfirmed"}')); await flush();
  a.dispatch('pagehide', { persisted: true });
  failWrites = false;
  backing.setItem(queueModule.RESULT_QUEUE_KEY, JSON.stringify({ pending: [{ payload: { matchId: 'terminal' },
    created: a.c.now(), next: a.c.now(), attempts: 0 }], history: [{ id: 'finished-b', until: a.c.now() + 60000 }] }));
  a.dispatch('pageshow', { persisted: true }); await a.c.advance(1000);
  assert.equal(a.calls.length, 1, 'a locally known terminal fact cannot be forgotten after write failure');
  assert.equal(a.context.submitGlobal({ matchId: 'terminal' }).duplicate, true);
  const saved = JSON.parse(backing.getItem(queueModule.RESULT_QUEUE_KEY));
  assert.ok(saved.history.some(x => x.id === 'terminal')); assert.ok(saved.history.some(x => x.id === 'finished-b'));
});

test('real lifecycle: a late pre-cache callback cannot release a restored drain single-flight guard', async () => {
  const store = storage();
  let releaseOld, releaseNew;
  const a = mainHarness({ lifecycle: true, store });
  a.responses.push(new Promise(resolve => { releaseOld = resolve; }));
  a.context.submitGlobal({ matchId: 'old-flight' }); await flush();
  a.dispatch('pagehide', { persisted: true });
  const b = mainHarness({ lifecycle: true, store });
  b.responses.push(new Response('{}', { status: 429, headers: { 'Retry-After': '1' } }));
  b.context.submitGlobal({ matchId: 'new-flight' }); await flush();
  b.dispatch('pagehide', { persisted: true });
  a.responses.push(new Promise(resolve => { releaseNew = resolve; }));
  a.dispatch('pageshow', { persisted: true });
  await a.c.advance(1000);
  assert.deepEqual(a.calls.map(x => x.payload.matchId), ['old-flight', 'new-flight']);
  releaseOld(new Response('{}')); await flush();
  const saved = JSON.parse(store.getItem(queueModule.RESULT_QUEUE_KEY));
  assert.equal(saved.pending[0].payload.matchId, 'new-flight');
  assert.equal(saved.pending[0].inFlight, true);
  a.context.retryPending(); a.context.retryPending(); await flush();
  assert.deepEqual(a.calls.map(x => x.payload.matchId), ['old-flight', 'new-flight']);
  releaseNew(new Response('{}')); await flush();
  assert.equal(JSON.parse(store.getItem(queueModule.RESULT_QUEUE_KEY)).pending.length, 0);
  assert.ok(JSON.parse(store.getItem(queueModule.RESULT_QUEUE_KEY)).history.some(x => x.id === 'new-flight'));
});

test('real lifecycle: removal by another document is authoritative over a cached durable queue', async () => {
  const backing = storage();
  let failWrites = false;
  const store = { ...backing, setItem(key, value) {
    if (failWrites && key === queueModule.RESULT_QUEUE_KEY) throw Error('quota');
    backing.setItem(key, value);
  } };
  const a = mainHarness({ lifecycle: true, store });
  a.responses.push(response503('{"error":"submit_unavailable"}'));
  a.context.submitGlobal({ matchId: 'removed-by-b' }); await flush();
  a.dispatch('pagehide', { persisted: true });
  failWrites = true;
  const b = mainHarness({ lifecycle: true, store, start: a.c.now() + 60000 });
  await flush();
  b.dispatch('pagehide', { persisted: true });
  assert.equal(b.calls.length, 0, 'B must also await a durable checkpoint');
  assert.equal(backing.getItem(queueModule.RESULT_QUEUE_KEY), null);
  failWrites = false;
  a.dispatch('pageshow', { persisted: true });
  a.context.retryPending();
  await a.c.advance(60000);
  assert.equal(a.calls.length, 1);
  assert.equal(JSON.parse(backing.getItem(queueModule.RESULT_QUEUE_KEY)).pending.length, 0);
  b.dispatch('pageshow', { persisted: true });
  await b.c.advance(1000);
  assert.equal(b.calls.length, 1, 'B retains the unsent result until its own storage recovery');
  assert.equal(a.calls.length, 1);
});

test('real persistence: failed checkpoint and invalidation block POST before a readable snapshot can replay', async t => {
  const backing = storage();
  let fail = true, failedWrites = 0, failedRemovals = 0, release;
  const store = { getItem: backing.getItem, setItem(key, value) {
    if (fail && key === queueModule.RESULT_QUEUE_KEY && JSON.parse(value).pending.some(x => x.inFlight)) {
      failedWrites++; throw Error('quota at checkpoint');
    }
    backing.setItem(key, value);
  }, removeItem() { failedRemovals++; throw Error('cannot invalidate'); } };
  const a = mainHarness({ store, initialResponses: [new Promise(() => {})] });
  a.context.submitGlobal({ matchId: 'checkpoint' });
  await flush();
  const saved = JSON.parse(backing.getItem(queueModule.RESULT_QUEUE_KEY));
  assert.equal(saved.pending[0].payload.matchId, 'checkpoint');
  assert.ok(!saved.pending[0].inFlight, 'old replayable snapshot must actually exist');
  const postsBeforeReload = a.calls.length;
  a.context.retryPending();
  await a.c.advance(999);
  const postsAfterRetry = a.calls.length;
  fail = false;
  const b = mainHarness({ store, start: a.c.now() + 1000,
    initialResponses: [new Promise(resolve => { release = resolve; })] });
  await flush();
  assert.equal(b.calls.length, 1);
  assert.equal(JSON.parse(backing.getItem(queueModule.RESULT_QUEUE_KEY)).pending[0].inFlight, true);
  const reloaded = mainHarness({ store, start: b.c.now() });
  await reloaded.c.advance(60000);
  assert.equal(reloaded.calls.length, 0, 'reload during the actual POST must not replay it');
  assert.ok(reloaded.notes.some(x => x.includes('sem confirmação')));
  t.diagnostic(JSON.stringify({ failedWrites, failedRemovals, aPosts: a.calls.length,
    bPosts: b.calls.length, reloadPosts: reloaded.calls.length,
    totalPosts: a.calls.length + b.calls.length + reloaded.calls.length }));
  assert.equal(a.calls.length + b.calls.length + reloaded.calls.length, 1, 'checkpoint failure and reload must allow only one actual POST');
  assert.equal(postsBeforeReload, 0, 'must not POST after failed checkpoint and invalidation');
  assert.equal(postsAfterRetry, 0);
  assert.ok(failedWrites > 0);
  assert.ok(failedRemovals > 0);
  release(new Response('{}')); await flush();
});

test('real persistence: invalidation alone cannot authorize POST without a durable inFlight checkpoint', async () => {
  const backing = storage();
  let removals = 0, release, failWrites = true;
  const store = { getItem: backing.getItem, removeItem(key) { removals++; backing.removeItem(key); },
    setItem(key, value) {
      if (failWrites && key === queueModule.RESULT_QUEUE_KEY && JSON.parse(value).pending.some(x => x.inFlight))
        throw Error('quota at checkpoint');
      backing.setItem(key, value);
    } };
  const a = mainHarness({ store, initialResponses: [new Promise(resolve => { release = resolve; })] });
  a.context.submitGlobal({ matchId: 'memory' }); await flush();
  assert.equal(a.calls.length, 0, 'successful removal is not a durable inFlight checkpoint');
  assert.ok(removals > 0);
  await a.c.advance(999); assert.equal(a.calls.length, 0);
  failWrites = false; await a.c.advance(1);
  assert.equal(a.calls.length, 1);
  assert.equal(JSON.parse(backing.getItem(queueModule.RESULT_QUEUE_KEY)).pending[0].inFlight, true);
  const reloaded = mainHarness({ store });
  await reloaded.c.advance(60000);
  assert.equal(reloaded.calls.length, 0);
  release(new Response('{}')); await flush();
});

test('real persistence: a blocked checkpoint retries only after a bounded delay and storage recovery', async () => {
  const backing = storage();
  let denied = true;
  const store = { getItem: backing.getItem, setItem(key, value) {
    if (denied) throw Error('denied');
    backing.setItem(key, value);
  }, removeItem() { throw Error('denied'); } };
  const h = mainHarness({ store });
  h.context.submitGlobal({ matchId: 'blocked' });
  await h.c.advance(999);
  assert.equal(h.calls.length, 0);
  denied = false;
  await h.c.advance(1);
  assert.equal(h.calls.length, 1);
  assert.ok(h.notes.some(x => x.includes('ranking')));
});

test('real lifecycle: final result races with departure while a POST is in flight', async () => {
  const h = mainHarness({ lifecycle: true });
  let release;
  h.responses.push(new Promise(resolve => { release = resolve; }));
  const first = h.context.recordMatchStats(finalStats);
  const second = h.context.recordMatchStats(finalStats);
  h.dispatch('beforeunload');
  h.dispatch('pagehide', { persisted: false });
  await flush();
  assert.equal(h.calls.length, 1);
  release(new Response('{}'));
  await Promise.all([first, second]); await flush();
  h.dispatch('pagehide', { persisted: false });
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].payload.won, true);
  assert.equal(h.peak(), 1);
});

test('real lifecycle: departure inside a synchronous end listener cannot consume the final result ID', async () => {
  const h = mainHarness({ lifecycle: true, onMatchEnd() {
    h.dispatch('beforeunload');
    h.dispatch('pagehide', { persisted: false });
  } });
  await h.context.recordMatchStats(finalStats);
  await flush();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].payload.matchId, 'active');
  assert.equal(h.calls[0].payload.kills, 9);
  assert.equal(h.calls[0].payload.won, true);
});

test('real lifecycle: synchronous rematch does not inherit the previous match submission flag', async () => {
  const h = mainHarness({ lifecycle: true, onMatchEnd(_event, context) {
    context._matchEventId = 'rematch'; context.submitted = false;
    context.game = { ...context.game, player: { kills: 3, deaths: 1 } };
  } });
  await h.context.recordMatchStats(finalStats);
  h.dispatch('beforeunload');
  h.dispatch('pagehide', { persisted: false });
  await flush();
  assert.deepEqual(h.calls.map(x => x.payload.matchId), ['active', 'rematch']);
  assert.deepEqual(h.calls.map(x => x.payload.kills), [9, 3]);
});

test('real main: three results survive 503 / 429, FIFO, dedupe and single flight', async () => {
  const h = mainHarness();
  h.responses.push(new Response('{"error":"submit_unavailable"}', { status: 503, headers: { 'Retry-After': '2' } }),
    new Response('{}', { status: 429, headers: { 'Retry-After': new Date(h.c.now() + 5000).toUTCString() } }));
  for (const matchId of ['a', 'b', 'c', 'a']) h.context.submitGlobal({ matchId });
  h.context.retryPending(); h.context.retryPending();
  await flush();
  assert.deepEqual(h.calls.map(x => x.payload.matchId), ['a']);
  await h.c.advance(1999); assert.equal(h.calls.length, 1);
  await h.c.advance(1); assert.equal(h.calls.length, 2);
  await h.c.advance(2999); assert.equal(h.calls.length, 2);
  await h.c.advance(1);
  assert.deepEqual(h.calls.map(x => x.payload.matchId), ['a', 'a', 'a', 'b', 'c']);
  assert.equal(h.peak(), 1);
  h.context.submitGlobal({ matchId: 'a' }); await flush(); assert.equal(h.calls.length, 5);
});

function fixture(options = {}) {
  const c = clock(), events = [], sent = [], store = storage();
  const q = queueModule.createResultQueue({ now: c.now, setTimer: c.setTimeout, clearTimer: c.clearTimeout,
    storage: store, notify: e => events.push(e), send: async p => { sent.push(p); return { status: 200 }; }, ...options });
  return { c, events, sent, store, q };
}

test('bounded queue rejects newest; expiry and permanent refusal signal and advance', async () => {
  const f = fixture({ send: async () => ({ status: 503, error: 'submit_unavailable', retryAfter: '100' }), limit: 2, retentionMs: 3000 });
  assert.equal(f.q.enqueue({ matchId: 'a' }).queued, true);
  f.q.enqueue({ matchId: 'b' });
  assert.equal(f.q.enqueue({ matchId: 'c' }).error, 'queue_full');
  await f.c.advance(3000);
  assert.deepEqual(f.events.map(e => e.reason), ['queue_full', 'expired', 'expired']);
  const g = fixture({ send: async p => { g.sent.push(p); return { status: p.matchId === 'a' ? 400 : 200 }; } });
  g.q.enqueue({ matchId: 'a' }); g.q.enqueue({ matchId: 'b' }); await flush();
  assert.deepEqual(g.sent.map(p => p.matchId), ['a', 'b']);
  assert.equal(g.events[0].reason, 'rejected');
});

test('backoff is bounded and zero/past/invalid Retry-After cannot spin', async () => {
  for (const retryAfter of [null, '0', '-1', 'invalid', 'Mon, 01 Jan 2001 00:00:00 GMT']) {
    const calls = [];
    const f = fixture({ send: async () => { calls.push(f.c.now()); return { status: 503, error: 'submit_unavailable', retryAfter }; } });
    f.q.enqueue({ matchId: 'a' }); await flush();
    await f.c.advance(999); assert.equal(calls.length, 1);
    await f.c.advance(1); assert.equal(calls.length, 2);
    if (retryAfter == null || retryAfter === 'invalid' || retryAfter === '-1') {
      await f.c.advance(1999); assert.equal(calls.length, 2);
      await f.c.advance(1); assert.equal(calls.length, 3);
      await f.c.advance(600000);
      assert.ok(calls.slice(1).every((t, i) => t - calls[i] <= 60000));
    }
  }
});

test('unconfirmed write or lost reply never replays automatically', async () => {
  for (const reply of [null, { status: 503, error: 'submit_unconfirmed' },
    { status: 503, error: 'upstream_unavailable' }]) {
    const f = fixture({ send: async p => { f.sent.push(p); return reply; } });
    f.q.enqueue({ matchId: 'a' }); await flush(); await f.c.advance(60000);
    assert.equal(f.sent.length, 1); assert.equal(f.events[0].reason, 'unconfirmed');
  }
});

test('real proxy lost reply remains unconfirmed through main and does not replay', async () => {
  const h = mainHarness();
  h.responses.push(await proxyApiRequest(new Request('https://client.invalid/api/submit-match',
    { method: 'POST', body: '{}' }), 'https://backend.invalid/api/submit-match', '203.0.113.9',
    async () => { throw Error('reply lost after commit'); }));
  h.context.submitGlobal({ matchId: 'uncertain' });
  h.context.submitGlobal({ matchId: 'next' });
  await flush(); await h.c.advance(60000);
  assert.deepEqual(h.calls.map(x => x.payload.matchId), ['uncertain', 'next']);
  assert.ok(h.notes.some(note => note.includes('sem confirmação')));
});

const response503 = body => new Response(body, { status: 503, headers: { 'Retry-After': '60' } });
const uncertainResponses = [
  ['json throws after headers', () => ({ status: 503, ok: false,
    headers: new Headers({ 'Retry-After': '60' }), json: async () => { throw Error('body read failed'); } })],
  ['upstream stream rejects after headers', async () => proxyApiRequest(
    new Request('https://client.invalid/api/submit-match', { method: 'POST', body: '{}' }),
    'https://backend.invalid/api/submit-match', '203.0.113.9', async () => {
      let pulls = 0;
      return response503(new ReadableStream({ pull(controller) {
        if (++pulls === 1) controller.enqueue(new TextEncoder().encode('{"error":"submit_unconfirmed"'));
        else controller.error(Error('connection lost after headers'));
      } }));
    })],
  ['empty body', () => response503('')],
  ['malformed JSON', () => response503('{"error":')],
  ['valid JSON null', () => response503('null')],
  ['missing error', () => response503('{}')],
  ['unknown error', () => response503('{"error":"unknown_outcome"}')],
  ['submit_unconfirmed', () => response503('{"error":"submit_unconfirmed"}')],
  ['upstream_unavailable', () => response503('{"error":"upstream_unavailable"}')],
];

test('ambiguous 503 matrix: actual POST counts, warning, repeated callback, deadline and reload', async t => {
  for (const [label, response] of uncertainResponses) await t.test(label, async st => {
    const h = mainHarness({ lifecycle: true });
    h.context._matchEventId = 'uncertain';
    h.context.registeredNick = 'private-nick';
    h.context.getAnonId = () => 'private-uid';
    h.context.localStorage.setItem('awpbr_token', 'private-token');
    h.responses.push(await response());
    await h.context.recordMatchStats(finalStats);
    await h.context.recordMatchStats(finalStats);
    h.context.submitGlobal({ matchId: 'next' });
    await flush();
    await h.c.advance(60001);
    assert.deepEqual(h.calls.map(x => x.payload.matchId), ['uncertain', 'next'], 'uncertain POST must not replay beyond Retry-After');
    assert.equal(h.notes.length, 1, 'one uncertainty warning per result');
    assert.ok(h.notes[0].includes('sem confirmação'));
    assert.ok(!/private-|uncertain/.test(h.notes[0]), 'warning must not disclose player data or identifier');
    await h.context.recordMatchStats(finalStats);
    await flush();
    assert.equal(h.calls.length, 2);
    const restored = mainHarness({ store: h.context.sessionStorage, start: h.c.now() });
    restored.context.submitGlobal({ matchId: 'uncertain' });
    restored.context.retryPending();
    await restored.c.advance(queueModule.RESULT_RETENTION_MS - 60002);
    assert.equal(restored.calls.length, 0, 'reload must preserve the uncertainty tombstone through retention');
    assert.equal(restored.notes.length, 0, 'reload must not warn again for a completed uncertainty');
    st.diagnostic(JSON.stringify({ resultPosts: h.calls.filter(x => x.payload.matchId === 'uncertain').length,
      nextPosts: h.calls.filter(x => x.payload.matchId === 'next').length,
      warnings: h.notes.length, reloadPosts: restored.calls.length,
      elapsedMs: restored.c.now() - h.calls[0].at }));
  });
});

test('submit response decoder preserves failed body reads as uncertainty', async () => {
  for (const [label, response] of uncertainResponses.slice(0, 4)) {
    const h = mainHarness();
    h.responses.push(await response());
    assert.equal(await h.context.api('/api/submit-match', { matchId: 'decode' }), null, label);
  }
  const h = mainHarness();
  h.responses.push(new Response('', { status: 503 }));
  assert.equal((await h.context.api('/api/other', {})).status, 503, 'other API routes retain existing decoding fallback');
});

test('body timeout after 503 headers never replays before or after its deadline and reload', async () => {
  const h = mainHarness();
  h.responses.push(init => response503(new ReadableStream({ start(controller) {
    init.signal.addEventListener('abort', () => controller.error(init.signal.reason), { once: true });
  } })));
  h.context.submitGlobal({ matchId: 'timeout' });
  h.context.submitGlobal({ matchId: 'next' });
  await flush();
  await h.c.advance(14999);
  assert.deepEqual(h.calls.map(x => x.payload.matchId), ['timeout']);
  h.context.retryPending(); await flush();
  assert.equal(h.calls.length, 1);
  await h.c.advance(1);
  await h.c.advance(60001);
  assert.deepEqual(h.calls.map(x => x.payload.matchId), ['timeout', 'next']);
  assert.equal(h.notes.length, 1);
  assert.ok(h.notes[0].includes('sem confirmação'));
  const restored = mainHarness({ store: h.context.sessionStorage, start: h.c.now() });
  restored.context.submitGlobal({ matchId: 'timeout' });
  await restored.c.advance(queueModule.RESULT_RETENTION_MS - 75002);
  assert.equal(restored.calls.length, 0);
});

test('authenticated precommit 503 codes and 429 retain exact Retry-After deadlines across reload', async t => {
  const safeCodes = ['submit_cooldown', 'rate_limit_unavailable', 'identity_unavailable', 'submit_unavailable', 'not_configured'];
  for (const error of safeCodes) await t.test(error, async () => {
    const h = mainHarness();
    h.responses.push(response503(JSON.stringify({ error })));
    h.context.submitGlobal({ matchId: 'safe' });
    h.context.submitGlobal({ matchId: 'next' });
    await flush();
    assert.equal(h.calls.length, 1);
    assert.equal(h.notes.length, 0);
    const restored = mainHarness({ store: h.context.sessionStorage, start: h.c.now() });
    restored.context.submitGlobal({ matchId: 'safe' });
    await restored.c.advance(59999);
    assert.equal(restored.calls.length, 0, 'must wait until persisted retry deadline');
    await restored.c.advance(1);
    assert.deepEqual(restored.calls.map(x => x.payload.matchId), ['safe', 'next']);
    assert.equal(restored.notes.length, 0);
  });
  for (const body of ['{}', '', 'null', '{']) await t.test(`429 body ${JSON.stringify(body)}`, async () => {
    const h = mainHarness();
    h.responses.push(new Response(body, { status: 429, headers: { 'Retry-After': '60' } }));
    h.context.submitGlobal({ matchId: 'limited' });
    await flush();
    await h.c.advance(59999); assert.equal(h.calls.length, 1);
    await h.c.advance(1); assert.equal(h.calls.length, 2);
    assert.equal(h.notes.length, 0);
  });
});

test('queue treats unknown 503 outcomes as unconfirmed even without the main wrapper', async () => {
  for (const reply of [{ status: 503 }, { status: 503, error: 'unknown_outcome' }]) {
    const f = fixture({ send: async p => { f.sent.push(p); return reply; } });
    f.q.enqueue({ matchId: 'uncertain' });
    f.q.enqueue({ matchId: 'uncertain' });
    await f.c.advance(queueModule.RESULT_RETENTION_MS - 1);
    assert.equal(f.sent.length, 1);
    assert.deepEqual(f.events.map(e => e.reason), ['unconfirmed']);
    const restored = fixture({ storage: f.store });
    restored.q.enqueue({ matchId: 'uncertain' });
    await restored.c.advance(queueModule.RESULT_RETENTION_MS - 1);
    assert.equal(restored.sent.length, 0);
  }
});

test('reload honors persisted retry deadline, dedupe and interrupted POST', async () => {
  const f = fixture({ send: async () => ({ status: 429, retryAfter: '10' }) });
  f.q.enqueue({ matchId: 'a' }); await flush();
  const g = fixture({ storage: f.store });
  g.q.drain(); await flush(); assert.equal(g.sent.length, 0);
  assert.equal(g.q.enqueue({ matchId: 'a' }).duplicate, true);
  await g.c.advance(9999); assert.equal(g.sent.length, 0);
  await g.c.advance(1); assert.equal(g.sent.length, 1);
  const h = fixture({ storage: f.store });
  assert.equal(h.q.enqueue({ matchId: 'a' }).duplicate, true);

  const inflight = fixture({ send: () => new Promise(() => {}) });
  inflight.q.enqueue({ matchId: 'x' });
  const resumed = fixture({ storage: inflight.store });
  resumed.q.drain(); await flush();
  assert.equal(resumed.sent.length, 0);
  assert.equal(resumed.events[0].reason, 'unconfirmed');
});

test('payload snapshot is immutable and storage errors retain an unsent in-memory queue', async () => {
  let release, denied = true;
  const f = fixture({ send: p => { f.sent.push(p); return new Promise(r => { release = r; }); },
    storage: { getItem() { return null; }, setItem() { if (denied) throw Error('quota'); }, removeItem() {} } });
  const payload = { matchId: 'a', kills: 1 };
  f.q.enqueue(payload); payload.kills = 99;
  f.q.enqueue({ matchId: 'b' }); f.q.drain();
  assert.equal(f.sent.length, 0);
  denied = false; await f.c.advance(1000);
  assert.equal(f.sent.length, 1); assert.equal(f.sent[0].kills, 1);
  release({ status: 200 }); await flush(); assert.equal(f.sent[1].matchId, 'b');
  release({ status: 200 }); await flush();
  assert.ok(f.events.some(e => e.reason === 'storage_unavailable'));
});

test('huge Retry-After expires without overflowing a browser timer', async () => {
  const f = fixture({ send: async p => { f.sent.push(p); return { status: 503, error: 'submit_unavailable', retryAfter: '999999999' }; } });
  f.q.enqueue({ matchId: 'a' }); await f.c.advance(queueModule.RESULT_RETENTION_MS);
  assert.equal(f.sent.length, 1); assert.equal(f.events.at(-1).reason, 'expired');
});

test('real result callback snapshots match ID before a synchronous rematch listener', async () => {
  const payloads = [];
  const context = vm.createContext({ _matchEventId: 'finished',
    document: { dispatchEvent() { context._matchEventId = 'rematch'; } }, CustomEvent: class {},
    mpSessao: null, submitted: false, sendTelemetry() {}, sendMatchEvent() {}, _funnel() {}, _tipoDaPartida() {},
    contagem: { partidaTerminada() {} }, game: {}, currentMap: 'test', activeModeId() {},
    telemetryGameContext: {}, loadStats: () => ({ matches: 0, wins: 0, kills: 0, deaths: 0, headshots: 0, bestStreak: 0 }),
    playerXp: () => 0, localStorage: storage(), STATS_KEY: 'stats', registeredNick: 'test', testMode: false,
    getAnonId: () => 'uid', getToken: () => 'token', currentFaction: 'E', modoEfetivoAtual: () => 'abate',
    submitGlobal: p => { payloads.push(p); return { queued: true }; }, renderPlayerPlate() {},
  });
  vm.runInContext(source.slice(source.indexOf('async function recordMatchStats('),
    source.indexOf('/* ---------------- player plate')), context);
  const stats = { kills: 1, deaths: 0, headshots: 0, bestStreak: 1, roundsP: 1, roundsB: 0 };
  await context.recordMatchStats(stats);
  await context.recordMatchStats(stats);
  assert.deepEqual(payloads.map(p => p.matchId), ['finished', 'rematch']);
});
