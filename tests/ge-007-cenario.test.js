import { test } from 'node:test';
import assert from 'node:assert/strict';

const H = await import('../tools/eval/harness.mjs');
const { cenarioDaUrl, aplicarCenarioVida } = await import('../public/js/game.js');

test('scenario lookup recognizes only the named URL parameter', () => {
  assert.equal(cenarioDaUrl(''), null);
  assert.equal(cenarioDaUrl('?cenario=unknown'), null);
  assert.equal(cenarioDaUrl('?cenario=toString'), null);
  const scenario = cenarioDaUrl('?cenario=piscina-vestiario-canto');
  assert.equal(scenario.map, 'piscina_treta');
  assert.equal(scenario.character, 'esquerdomacho');
  assert.equal(scenario.team, 'E');
});

test('real round and respawn restore the scenario loadout', () => {
  const game = H.bootGame('piscina_treta', { textures: H.initTextures(), bots: 1, playerCharId: 'esquerdomacho' });
  game.cenario = cenarioDaUrl('?cenario=piscina-vestiario-canto');
  for (const reset of [() => game._startRound(), () => game._respawnPlayer()]) {
    game.player.pos.set(1, 0, 1);
    game.player.ammo.ak = { mag: 0, res: 0 };
    game.setCamView('third');
    reset();
    assert.deepEqual(game.player.pos.toArray(), [-12, 0, -21.5]);
    assert.equal(game.camView, 'first');
    assert.equal(game.player.weapon, 'ak');
    assert.deepEqual(game.player.ammo.ak, { mag: 30, res: 90 });
  }
  game.dispose();
});

test('scenario life restores point, first-person camera and full AK', () => {
  const scenario = cenarioDaUrl('?cenario=piscina-vestiario-canto');
  const player = { pos: { set(x,y,z) { Object.assign(this,{x,y,z}); } }, ammo: {} };
  const game = { player, settings: { camView: 'third' }, setCamView(view) { this.camView = view; this.settings.camView = view; } };
  aplicarCenarioVida(game, scenario);
  assert.deepEqual([player.pos.x,player.pos.y,player.pos.z,player.yaw,player.pitch], [-12,0,-21.5,Math.PI,-0.03]);
  assert.equal(game.camView, 'first');
  assert.equal(player.weapon, 'ak');
  assert.equal(player.primary, 'ak');
  assert.ok(player.ammo.ak.mag > 0 && player.ammo.ak.res > 0);
});

test('invite takes precedence over the scenario', () => {
  assert.equal(cenarioDaUrl('?sala=ABC&cenario=piscina-vestiario-canto'), null);
});

test('scenario lookup works without Object.hasOwn', async () => {
  const original = Object.hasOwn;
  try {
    Object.hasOwn = undefined;
    const module = await import('../public/js/game.js?ge007-no-hasown');
    assert.equal(module.cenarioDaUrl('?cenario=piscina-vestiario-canto').map, 'piscina_treta');
    assert.equal(module.cenarioDaUrl('?cenario=toString'), null);
  } finally { Object.hasOwn = original; }
});

test('pending splash gesture skips announcements for a scenario', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const body = source.match(/function dismissSplash\(e\) \{([\s\S]*?)\n\}\n\/\* RÉGUA:boot-splash-dismiss fim/)[1];
  let imports = 0;
  const splash = { dataset: {csEntradaPendente: '1'}, classList: { contains: () => false, add() {} }, remove() {} };
  const fn = new Function('document', 'cenario', 'onImport', `let e, _splashReady = true, _entradaEm, musicArmed, musicFade; const inspectionScreen = false, testMode = false, params = new URLSearchParams(); const loadingStage = {hide(){}}; const dockLoadingCharacter = () => {}; const window = {}; const contagem = {evento(){}}; const marcoFunil = () => {}; const _lobbyEntrou = () => {}; const focusMenu = () => {}; const startMenuMusic = () => {}; const mapasDoMenu = () => []; const setTimeout = () => 1; function dismissSplash(e) { ${body.replace("import('./mode-announcements.js')", 'onImport()')} } const entradaPendente = document.getElementById('boot-splash'); if (entradaPendente?.dataset.csEntradaPendente) { delete entradaPendente.dataset.csEntradaPendente; dismissSplash(); }`);
  fn({getElementById: () => splash}, {}, () => { imports++; return Promise.resolve({}); });
  assert.equal(imports, 0);
});

test('leaving a scenario restores the ordinary session', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const quit = source.match(/function quitToMenu\(\) \{([\s\S]*?)\n\}\n\n\/\* ---------------- presença/)[1];
  assert.match(quit, /encerrarCenario\s*\(/, 'quit must end scenario overrides');
  const restore = source.match(/function encerrarCenario\(\) \{([\s\S]*?)\n\}/)[1];
  const run = new Function('coarse', 'weak', `let desligamentos = 0, tons = 0; let selecaoAntesCenario = null, LEAN = false, staticPreviews = false, desligarPost = () => desligamentos++; const applyNoPostTone = () => tons++; const ASSET_CHECK = false; let cenario = {}, AUTO_PROFILE, MOBILE_AUTO, WEAK_HW, AUTO_LOW, ADAPTATIVA, dprBase; const window = {__escada: {}}, location = {search: ''}, COMPAT_MODE = false, QUALITY_WAS_MANUAL = false, POINTER_COARSE = coarse, SOFTWARE = false, qualidadeAntesCenario = 'high', settings = {quality:'med'}, qualEl = {disabled:true}, AUTO_QUALITY_KEY = 'auto', PERFIL_MOBILE = {chaveDegrau:'step'}, localStorage = {setItem(){},getItem(){return '4'}}, renderer = {shadowMap:{}}, menuScene = {}, escada = {}, detectaHwFraco = () => weak, perfilInicial = ({degrauSalvo}) => Number(degrauSalvo), ajustarAnisotropia = () => {}, aplicaDegrau = () => {}; ${restore}; return {cenario, AUTO_PROFILE, MOBILE_AUTO, ADAPTATIVA, settings, qualEl, escada, LEAN, staticPreviews, desligamentos, tons};`);
  const state = run(true, false);
  assert.equal(state.cenario, null);
  assert.equal(state.AUTO_PROFILE, true);
  assert.equal(state.MOBILE_AUTO, true);
  assert.equal(state.LEAN, true);
  assert.equal(state.staticPreviews, true);
  assert.equal(state.ADAPTATIVA, true);
  assert.equal(state.settings.quality, 'low');
  assert.equal(state.desligamentos, 1);
  assert.equal(state.tons, 1);
  assert.equal(run(false, false).desligamentos, 0);
  assert.equal(state.qualEl.disabled, false);
  assert.equal(state.escada.degrau, 4);
  const desktop = run(false, true);
  assert.equal(desktop.LEAN, true);
  assert.equal(desktop.staticPreviews, true);
  assert.match(source, /if \(!LEAN\) loadingStage\.show/);
  assert.match(source, /return staticPreviews \|\| pvCompact/);
  const gameSource = await readFile(new URL('../public/js/game.js', import.meta.url), 'utf8');
  assert.doesNotMatch(gameSource, /this\.cenario\s*=.*cenarioDaUrl\(location\.search\)/, 'later games must not reread the scenario URL');
});

test('scenario launch binds map, mode and scenario across awaits', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const launch = source.slice(source.indexOf('async function startGame('), source.indexOf('function quitToMenu('));
  assert.match(launch, /const mapaLancamento = currentMap, modoLancamento = matchMode, cenarioLancamento =/);
  assert.match(launch, /comMapaCarregado\(mapaLancamento/);
  assert.match(launch, /mapId: .*mapaLancamento/);
  assert.match(launch, /cenario: sessao.*cenarioLancamento/);
  assert.match(launch, /modoLancamento.*=== 'ctf'/);
});

test('scenario saves and restores menu selections', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  assert.match(source, /selecaoAntesCenario \?\?= \{[\s\S]*?currentMap[\s\S]*?matchMode[\s\S]*?currentChar/);
  const restore = source.match(/function encerrarCenario\(\) \{([\s\S]*?)\n\}/)[1];
  assert.match(restore, /currentMap = selecaoAntesCenario.currentMap/);
  assert.match(restore, /currentChar = selecaoAntesCenario.currentChar/);
  assert.match(restore, /matchMode = selecaoAntesCenario.matchMode/);
});

test('launch race fixture supports the scenario hint lookup', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const fixture = await readFile(new URL('../tools/eval/launch-race-check.mjs', import.meta.url), 'utf8');
  const documentLiteral = fixture.match(/document: (\{ pointerLockElement: null[^\n]*\}),/)[1];
  const document = new Function(`return (${documentLiteral})`)();
  const hint = source.match(/  document\.getElementById\('cenario-dica'\)\?\.remove\(\);[\s\S]*?\n  \}/)[0];
  assert.doesNotThrow(() => new Function('document', 'game', hint)(document, { cenario: null }));
});

test('scenario settings keep live preferences and isolate forced values', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const expression = source.match(/: cenarioLancamento \? (.*)\n    : ehMapaJavaporcos/)[1];
  const settings = { sens: 1, invertY: false, quality: 'low', fxFlash: 'off', camView: 'third', wpnMode: 'primary', allyBots: 2, enemyBots: 3, difficulty: 'hard', pinnedChars: ['x'] };
  const match = new Function('settings', `return ${expression}`)(settings);
  settings.sens = 2; settings.invertY = true;
  assert.equal(match.sens, 2); assert.equal(match.invertY, true);
  match.sens = 1.5; assert.equal(settings.sens, 1.5);
  for (const [key, value] of Object.entries({quality:'med', fxFlash:'normal', camView:'first', wpnMode:'all', allyBots:0, enemyBots:1, difficulty:'easy'})) {
    settings[key] = 'changed'; assert.equal(match[key], value);
  }
  // Game writes a forced key (camera toggle): it stays in the match and never reaches saved settings.
  settings.camView = 'third'; match.camView = 'shoulder';
  assert.equal(match.camView, 'shoulder'); assert.equal(settings.camView, 'third');
  match.pinnedChars.push('y'); assert.deepEqual(settings.pinnedChars, ['x']);
});

test('scenario exit disables postprocessing for restored low quality', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  assert.match(source, /desligarPost\s*=\s*enableLightBloom/);
  assert.match(source, /desligarPost\s*=\s*enableStylize/);
  const restore = source.match(/function encerrarCenario\(\) \{([\s\S]*?)\n\}/)[1];
  assert.match(restore, /desligarPost\?\.\(\)/);
  assert.match(restore, /applyNoPostTone\(renderer\)/);
});

test('scenario launch uses captured effective mode in roster and counter', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const launch = source.slice(source.indexOf('async function _startGame('), source.indexOf('function quitToMenu('));
  assert.match(launch, /const modoEfetivoLancamento = MAPS\[mapaLancamento\]\?\.objectiveMode \? 'rounds' : modoLancamento/);
  assert.match(launch, /ctf: modoEfetivoLancamento === 'ctf'/);
  assert.match(launch, /mode: \(typeof modoEfetivoLancamento !== 'undefined' \? modoEfetivoLancamento : modoEfetivoAtual\(\)\)/);
});

test('scenario round count lives in the scenario entry', async () => {
  assert.equal(cenarioDaUrl('?cenario=piscina-vestiario-canto').rounds, 5);
  const { readFile } = await import('node:fs/promises');
  const game = await readFile(new URL('../public/js/game.js', import.meta.url), 'utf8');
  const main = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  assert.match(game, /if \(this\.cenario\) this\._roundsMax = this\.cenario\.rounds;/);
  assert.match(main, /cenarioLancamento \? cenarioLancamento\.rounds : matchRounds\(\)/);
});
