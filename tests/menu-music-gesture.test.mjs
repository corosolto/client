import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MENU_MUSIC_ACTIVE_IDS as active } from '../public/js/menu-music-selection.js';
import { criaMusicaDoMenu } from '../public/js/musica-menu.js';

const real = { setInterval, clearInterval, setTimeout };
function boot({ enabled = true, ready = false, query = '' } = {}) {
  const audios = [], intervals = new Map(), picked = [], settings = { menuMusic: enabled }; let nextTimer = 0, finishManifest;
  const button = { setAttribute() {}, getAttribute() { return ''; }, onclick: null };
  class Audio {
    constructor(src) { this.src = src; this.paused = true; this.plays = 0; this.pauses = 0; this.listeners = new Map(); audios.push(this); }
    play() { this.plays++; this.paused = false; return Promise.resolve(); }
    pause() { this.pauses++; this.paused = true; }
    addEventListener(key, fn) { this.listeners.set(key, fn); }
  }
  Object.assign(globalThis, {
    Audio, window: { dispatchEvent() {} }, location: { search: query }, document: { getElementById: id => id === 'hub-music-toggle' ? button : null },
    fetch: () => { throw new Error('the menu music must reuse the manifest already loaded'); },
    setInterval(fn) { const id = ++nextTimer; intervals.set(id, fn); return id; }, clearInterval: id => intervals.delete(id),
  });
  const api = criaMusicaDoMenu({
    ajustes: settings, salvaAjustes() {}, versao: 'fixture', pronta: Promise.resolve(),
    catalogo: () => new Promise(resolve => { finishManifest = data => resolve(data.menuMusic); }), splashPronta: () => ready, escolheu: id => picked.push(id),
  });
  api.montaBotao();
  const tick = () => new Promise(resolve => setImmediate(resolve));
  return { api, settings, audios, button, intervals, picked, manifest: async data => { await tick(); finishManifest(data); await tick(); } };
}
test.after(() => Object.assign(globalThis, real));
test('desktop normal boot does not construct or fetch menu audio before entry', () => {
  const r = boot(); assert.equal(r.audios.length, 0); assert.equal(r.api.armada, false);
});
test('central start refuses unarmed normal callers', () => {
  const r = boot(); r.api.toca(); assert.equal(r.audios.length, 0);
});
test('manifest catalogue arriving before a gesture cannot start audio', async () => {
  const r = boot(); await r.manifest({ menuMusic: [...active].reverse().map(id => 'audio/menu-music/' + id + '.mp3') });
  assert.equal(r.audios.length, 0); assert.deepEqual(Array.from(r.api.faixas), [...active].reverse().map(id => '/audio/menu-music/' + id + '.mp3'));
});
test('input while splash is loading does not arm or fetch music', () => {
  const r = boot(); r.api.gesto(); assert.equal(r.api.armada, false); assert.equal(r.audios.length, 0);
});
test('first ready gesture actively starts one approved track without muted preplay', () => {
  const r = boot({ ready: true }); r.api.gesto(); assert.equal(r.api.armada, true); assert.equal(r.audios.length, 1); assert.equal(r.audios[0].plays, 1); assert.equal(r.audios[0].muted, false);
  assert.ok(active.some(id => r.audios[0].src === '/audio/menu-music/' + id + '.mp3')); r.api.gesto(); assert.equal(r.audios.length, 1); assert.equal(r.audios[0].plays, 1);
});
test('splash entry capture starts music and bubbling cannot create a second player', () => {
  const r = boot({ ready: true }); r.api.entra(); r.api.gesto();
  assert.equal(r.audios.length, 1); assert.equal(r.audios[0].plays, 1); assert.equal(r.audios[0].volume, .3);
});
test('disabled setting prevents startup and entry music, explicit enable plays', () => {
  const r = boot({ ready: true, enabled: false }); r.api.toca(); r.api.entra(); assert.equal(r.audios.length, 0);
  r.button.onclick(); assert.equal(r.settings.menuMusic, true); assert.equal(r.audios.length, 1); assert.equal(r.audios[0].plays, 1);
  r.button.onclick(); assert.equal(r.settings.menuMusic, false); assert.equal(r.audios[0].paused, true); assert.equal(r.audios[0].muted, true);
});
test('explicit music enable is sufficient user intent even without prior pointer event', () => {
  const r = boot({ enabled: false }); r.button.onclick(); assert.equal(r.api.armada, true); assert.equal(r.audios.length, 1); assert.equal(r.audios[0].plays, 1);
});
test('manifest that changes the catalogue swaps the playing track once', async () => {
  const r = boot({ ready: true }); r.api.entra(); const old = r.audios[0];
  await r.manifest({ menuMusic: [...active].reverse().map(id => 'audio/menu-music/' + id + '.mp3') });
  assert.equal(old.pauses, 1); assert.equal(r.audios.length, 2); assert.equal(r.audios[1].plays, 1); r.api.toca(); assert.equal(r.audios.length, 2);
});
test('manifest with the same catalogue does not interrupt the playing track', async () => {
  const r = boot({ ready: true }); r.api.entra();
  await r.manifest({ menuMusic: active.map(id => 'audio/menu-music/' + id + '.mp3') });
  assert.equal(r.audios.length, 1); assert.equal(r.audios[0].pauses, 0);
});
test('returning to the menu only plays after the player has entered once', () => {
  const r = boot({ ready: true }); r.api.volta(); assert.equal(r.audios.length, 0);
  r.api.entra(); r.api.para(); r.api.volta(); assert.equal(r.audios.length, 1); assert.equal(r.audios[0].plays, 2); assert.equal(r.audios[0].volume, .3);
});
test('interface sounds lower the track and never raise a muted one', () => {
  const r = boot({ ready: true }); r.api.abaixa(.5, 0); r.api.entra(); r.api.abaixa(.5, 0); assert.equal(r.audios[0].volume, .15);
  r.button.onclick(); r.audios[0].volume = 0; r.api.abaixa(.5, 0); assert.equal(r.audios[0].volume, 0);
});
test('review lab can explicitly start its selected track and does not emit normal pick telemetry', () => {
  const r = boot({ query: '?menumusiclab=1&menutrack=m07' }); r.api.toca(); assert.equal(r.audios.length, 1); assert.equal(r.audios[0].src, '/audio/menu-music/m07.mp3?review=fixture'); assert.equal(r.audios[0].plays, 1); assert.equal(r.picked.length, 0);
});
test('menu stop retains fade and eventually pauses the existing audio', () => {
  const r = boot({ ready: true }); r.api.entra(); const audio = r.audios[0]; r.api.para();
  for (let i = 0; i < 10; i++) for (const fn of [...r.intervals.values()]) fn(); assert.equal(audio.paused, true); assert.equal(r.audios.length, 1);
});
