#!/usr/bin/env node
/* #1530: arma que chega tarde troca a caixa na mão do jogador, do bot e do remoto (Game e GLBs reais).
   Não prova pixels nem rede real; a demora é o cache de armas esvaziado antes da montagem. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// Mutante: [trecho, troca, etiqueta, seção, trecho extra]. Cada mutante roda só a seção que o reprova.
const MUT = {
  'jogador-preso': ['const armaChegou = !weaponChanged && !this._tpDead && armaReservaTrocavel(this.playerTP, w);', 'const armaChegou = false;', 'jogador', 'matriz'],
  'sync-preso': ['if (armaChegou && !(bot.alive && bot.mesh?.group?.visible && armaReservaTrocavel(bot.mesh, weapon))) return false;', 'if (armaChegou) return false;', 'bot', 'matriz'],
  'sem-quadro': ['    this._trocarArmasReserva();\n', '', 'bot', 'matriz'],
  'todo-quadro': ['return corpo.armaReserva && !(', 'return !(', 'remontagem', 'matriz', ["if (gunObj?.name !== 'arma-caixa' || !gunObj.parent) return false;", 'if (!gunObj.parent) return false;', 'glbchars.js']],
  'saque-falso': ['      bot.mesh.armaReserva = false;', '      bot.mesh.armaReserva = false; bot.mesh.ctrl.draw();', 'saque', 'matriz'],
  'saque-perdido': ['      gunObj = next;', '      gunObj = next; ctrl._drawRequested = false;', 'saque-pendente', 'pacote', null, 'glbchars.js'],
  'granada-perdida': ['      gunObj = next;', '      gunObj = next; ctrl._grenadePending = null;', 'granada-pendente', 'pacote', null, 'glbchars.js'],
  'granada-sem-relogio': ['      gunObj = next;', '      gunObj = next; if (ctrl._grenadePending) ctrl._grenadePending.fim += 1;', 'granada-pendente', 'pacote', null, 'glbchars.js'],
  'pacote-nao-pedido': ['if (this._drawRequested) { this._drawRequested = false; this.draw(); }', 'if (false) { this._drawRequested = false; this.draw(); }', 'saque-pendente', 'pacote', null, 'glbchars.js'],
  'saque-bloqueia': ['c._drawT > 0\n', 'c._drawT > 0 || c._drawRequested\n', 'presa', 'pacote'],
  'granada-bloqueia': ['c._drawT > 0\n', 'c._drawT > 0 || c._grenadePending\n', 'presa', 'pacote'],
  'dano-perdido': ['      gunObj = next;', '      gunObj = next; ctrl._flinchDur = 0;', 'dano', 'pacote', null, 'glbchars.js'],
  'corta-saque': ['c._drawT > 0\n', 'false\n', 'corta-saque', 'estados'],
  'corta-saque-longo': ["(c._upperName && c._upperName !== 'knife_idle')", 'false', 'corta-saque-longo', 'estados'],
  'corta-emote': ['c.emotando || ', '', 'emote', 'estados'],
  'corta-vitoria': ["c.curName === 'victory'", 'false', 'cerimonia', 'estados'],
  'corta-derrota': ["c.curName === 'defeat'", 'false', 'cerimonia', 'estados'],
  'corta-cerimonia-pendente': ['c._ceremonyPending != null', 'false', 'cerimonia-pendente', 'estados'],
  'corta-recarga': ['c._reloadDur > 0 || ', '', 'recarga', 'estados', ["(c._upperName && c._upperName !== 'knife_idle')", 'false']],
  'tiro-perdido': ['      gunObj = next;', '      gunObj = next; ctrl.shooting = false;', 'tiro', 'estados', null, 'glbchars.js'],
  'tiro-recomeca': ['      gunObj = next;', '      gunObj = next; ctrl.actions.shoot.time = 0;', 'tiro', 'estados', null, 'glbchars.js'],
  'pulo-perdido': ['      gunObj = next;', '      gunObj = next; ctrl.jumping = false;', 'pulo', 'estados', null, 'glbchars.js'],
  'troca-morto': ['bot.alive && bot.mesh?.group?.visible', 'bot.mesh?.group?.visible', 'morto', 'corpo', ['c.dead || ', '']],
  'troca-morto-jogador': ['!weaponChanged && !this._tpDead && armaReserva', '!weaponChanged && armaReserva', 'morto', 'corpo', ['c.dead || ', '']],
  'troca-escondido': ['bot.alive && bot.mesh?.group?.visible', 'bot.alive', 'escondido', 'corpo'],
  'sem-dono': ["      bot.mesh.group.getObjectByName('arma-glb').traverse(o => { o.userData.botOwner = bot; });\n", '', 'dono', 'corpo'],
  'bot-velho-na-cena': ['      previous.removeFromParent();', "      if (def.id !== 'capitao') previous.removeFromParent();", 'cena', 'corpo', null, 'glbchars.js'],
  'jogador-velho-na-cena': ['      previous.removeFromParent();', "      if (def.id !== 'esquerdomacho') previous.removeFromParent();", 'cena', 'corpo', null, 'glbchars.js'],
  'caixa-vazada-bot': ['      previous.traverse(o => o.geometry?.dispose());', "      if (def.id !== 'capitao') previous.traverse(o => o.geometry?.dispose());", 'descarte', 'corpo', null, 'glbchars.js'],
  'caixa-vazada-jogador': ['      previous.traverse(o => o.geometry?.dispose());', "      if (def.id !== 'esquerdomacho') previous.traverse(o => o.geometry?.dispose());", 'descarte', 'corpo', null, 'glbchars.js'],
  'descarte-demais': ['      previous.traverse(o => o.geometry?.dispose());', '      group.traverse(o => o.geometry?.dispose());', 'descarte', 'corpo', null, 'glbchars.js'],
  'rebaixa-corpo': ['    if (armaChegou) {\n      if (!bot.mesh.upgradeWeapon?.()) return false;', "    if (armaChegou && bot.def.id !== 'sem-glb') {\n      if (!bot.mesh.upgradeWeapon?.()) return false;", 'rebaixado', 'corpo', ["(armaChegou ? null : buildCharacter(veste))", 'buildCharacter(veste)']],
  'rajada-de-corpos': ['&& this._syncRemoteWeapon(b, b.weapon)) { this._refezCorpo = false; return; }', ') this._syncRemoteWeapon(b, b.weapon);', 'por quadro', 'orcamento'],
  'jogador-soma': ['    if (refez) return;\n', '', 'por quadro', 'orcamento'],
  'dedicado-troca': ['    if (this.dedicated) return;\n    const refez', '    const refez', 'dedicado', 'orcamento'],
  'cache-sem-cena': ['  if (!template?.isObject3D) return null;', '  if (!template?.isObject3D) return template;', 'cache-invalido', 'cache',
    ["export function hasWeapon(id) { return weaponTemplate(id) !== null; }", "export function hasWeapon(id) { return _cache.has(MODEL_ALIAS[id] || id); }", 'weapons.js'], 'weapons.js'],
  'cache-sem-malha': ['  return usable ? template : null;', '  return template;', 'cache-invalido', 'cache', null, 'weapons.js'],
  'cache-apos-prova': ['      if (!next) return false;', "      if (!next) { gunObj.removeFromParent(); return false; }", 'cache-invalido', 'cache',
    null, 'glbchars.js'],
  'crouch-reinicia': ['      gunObj = next;', "      gunObj = next; ctrl.crouch = false; ctrl._to('idle'); ctrl.update(0, 0, false);", 'pose-imediata', 'pose', null, 'glbchars.js'],
  'fase-reinicia': ['      gunObj = next;', '      gunObj = next; ctrl.cur.time = 0;', 'pose-imediata', 'pose', null, 'glbchars.js'],
  'peso-reinicia': ['      gunObj = next;', '      gunObj = next; ctrl.cur.weight = 0;', 'pose-imediata', 'pose', null, 'glbchars.js'],
  'material-descartado': ['      previous.removeFromParent();', '      previous.removeFromParent(); model.traverse(o => o.material?.dispose());', 'vida-compartilhada', 'vida', null, 'glbchars.js'],
  'esqueleto-descartado': ['      previous.removeFromParent();', '      previous.removeFromParent(); model.traverse(o => o.skeleton?.dispose());', 'vida-compartilhada', 'vida', null, 'glbchars.js'],
  'ik-desligado': ['      if (ctrl.ikL) ctrl.ikL.gun = next;', '', 'acoplamento', 'acoplamento', null, 'glbchars.js'],
  'recarga-desligada': ['      if (ctrl.torso?.gun === previous) ctrl.torso.gun = next;', '', 'acoplamento', 'acoplamento', null, 'glbchars.js'],
  'emote-desligado': ['      if (ctrl._armaNos) ctrl._armaNos = ctrl._armaNos.map(o => o === previous ? next : o);', '', 'acoplamento', 'acoplamento', null, 'glbchars.js'],
  'autooclusao-perdida': ['if (tp.selfOccluded) o.visible = false;', '', 'autooclusao', 'acoplamento'],
  'pintura-perdida': ["const next = weaponModel(opts.weaponId || 'awp', opts.weaponSkinId ?? undefined);", "const next = weaponModel(opts.weaponId || 'awp', null);", 'cosmeticos', 'ciclo', null, 'glbchars.js'],
  'arma-errada': ["const next = weaponModel(opts.weaponId || 'awp', opts.weaponSkinId ?? undefined);", "const next = weaponModel('ak', opts.weaponSkinId ?? undefined);", 'cosmeticos', 'ciclo', null, 'glbchars.js'],
};
const mutant = process.argv.find((x) => x.startsWith('--mutante='))?.split('=')[1] || '';
assert.ok(!mutant || MUT[mutant], `mutante desconhecido: ${mutant}`);
if (process.argv.includes('--self-test')) {
  for (const kind of ['', ...Object.keys(MUT)]) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...(kind ? [`--mutante=${kind}`] : [])], { cwd: root, encoding: 'utf8' });
    if (!kind) assert.equal(r.status, 0, r.stderr.slice(-1500) + r.stdout.slice(-300));
    else assert.ok(r.status === 1 && r.stderr.includes(`[${MUT[kind][2]}]`), `${kind}: esperado [${MUT[kind][2]}], saiu ${r.status}\n${r.stderr.slice(-1500)}`);
    console.log(kind ? `MUTANTE ${kind} REPROVADO` : r.stdout.trim());
  }
  const restored = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--secao=cache'], { cwd: root, encoding: 'utf8' });
  assert.equal(restored.status, 0, restored.stderr.slice(-1500));
  console.log('RESTAURADO: cache inválido estável e GLB real nos três atores');
  if (process.env.STUDIO_PACK_ROOT) {
    const palm = spawnSync(process.execPath, [path.join(root, 'tools/eval/palma-tardia-3p-check.mjs'), '--self-test'], { cwd: root, encoding: 'utf8' });
    assert.equal(palm.status, 0, palm.stdout + palm.stderr);
    console.log(palm.stdout.trim());
  } else console.log('PALMA REAL NÃO MEDIDA: configure STUDIO_PACK_ROOT e execute palma-tardia-3p-check.mjs --self-test');
  process.exit(0);
}
if (mutant) registerHooks({ load(url, ctx, next) {
  const out = next(url, ctx);
  const jsRoot = pathToFileURL(path.join(root, 'public/js/')).href;
  if (!url.startsWith(jsRoot)) return out;
  const file = url.slice(jsRoot.length).split('?')[0];
  const [a, b, , , extra, target = 'game.js'] = MUT[mutant];
  const patches = [[a, b, target], ...(extra ? [extra] : [])].filter(p => (p[2] || 'game.js') === file);
  if (!patches.length) return out;
  let source = typeof out.source === 'string' ? out.source : Buffer.from(out.source).toString();
  for (const [de, para] of patches) {
    if (source.split(de).length !== 2) { console.error(`MUTANTE NÃO APLICADO: ${url}: ${source.split(de).length - 1} alvos: ${de}`); process.exit(3); }
    source = source.replace(de, () => para);
  }
  return { ...out, source };
} });

const secao = mutant ? MUT[mutant][3] : process.argv.find(x => x.startsWith('--secao='))?.split('=')[1] || '';
const roda = (nome) => !secao || secao === nome;
let soltarPacote;
const pacote = new Promise((r) => { soltarPacote = r; });
const pedidos = [];
const assetPath = (url) => path.resolve(root, 'public', new URL(String(url), 'http://fixture/').pathname.replace(/^\//, ''));
const localFetch = async (url) => {
  pedidos.push(String(url));
  const f = assetPath(url);
  return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response('', { status: 404 });
};
Object.defineProperty(globalThis, 'fetch', { configurable: true, get: () => localFetch, set() {} });
const H = await import('./harness.mjs');
const { GLTFLoader } = await import('../../public/vendor/addons/loaders/GLTFLoader.js');
let weaponLoadKind = '';
GLTFLoader.prototype.load = function (url, done, _p, fail) {
  pedidos.push(String(url));
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'EXT_texture_webp', async loadTexture() { return new H.THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1); } }));
  Promise.resolve(String(url).includes('anims/extras.glb') ? pacote : null).then(async () => {
    if (weaponLoadKind && String(url).includes('weapons/revolver38.glb')) {
      if (weaponLoadKind === 'http') throw new Error('fixture HTTP 404');
      done(await loader.parseAsync(weaponLoadKind === 'parse' ? 'invalid glTF' : JSON.stringify({ asset: { version: '2.0' } }), ''));
      return;
    }
    const b = fs.readFileSync(assetPath(url));
    done(await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''));
  }).catch((e) => fail?.(e));
};
const G = await import('../../public/js/glbchars.js');
const W = await import('../../public/js/weapons.js');
const { makeNetcode } = await import('../../public/js/netgame.js');
const def = (id) => H.CHARACTERS.find((x) => x.id === id);
await G.preloadCharacterAssets(['esquerdomacho', 'capitao'], { weapons: [] });
assert.ok(G.hasModel('esquerdomacho') && G.hasModel('capitao'), 'corpos GLB ausentes');
await W.preloadWeapons(['pistol', 'ak']);
assert.equal(W.WEAPON_IDS.length, 26, 'o catálogo deixou de ter 26 armas');

const bots = (n) => Array.from({ length: n }, () => def('capitao'));
function partida(armas, net = null) {
  H.seedRandom(4242);
  const g = new H.Game({ renderer: H.renderer, textures: H.initTextures(), sfx: H.sfx,
    settings: { bots: armas.length, allyBots: 0, enemyBots: armas.length, quality: 'low', difficulty: 'normal', sens: 1 },
    playerCharId: 'esquerdomacho', playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B', nickname: 'SIM', mapId: 'piscina_treta', testMode: true,
    matchRoster: { allyDefs: [], enemyDefs: bots(armas.length) }, matchWeapons: armas, onQuit() {}, onMatchEnd() {},
    ...(net ? { mpFactory: makeNetcode, net } : {}) });
  g._ensureDolly = () => {};
  g.killsToWin = Infinity; g.start(); g.state = 'live'; g.stateUntil = Infinity; g.timeLeft = 9999;
  g.camView = 'third'; g.settings.camView = 'third'; g.world.pickups = []; g.drops = [];
  // IA parada: a cena mede a malha, não o combate.
  if (!net) g._updateBot = (b, dt) => { if (b.alive) { b.mesh.group.visible = true; b.mesh.ctrl?.update(dt, 0, false); } };
  return g;
}
const arma = (corpo) => (corpo?.group.getObjectByName('arma-glb') || corpo?.group.getObjectByName('arma-caixa'))?.name;
const falha = (tag, ok, msg) => assert.ok(ok, `[${tag}] ${msg}`);
let tick = 0;
const snap = (weapon) => ({ type: 'snapshot', room: 'r', tick: ++tick, t: tick / 20, state: 'live', owner: null, players: 2, spectators: 0,
  livre: { E: 0, B: 0 }, timeLeft: 99, roundNum: 1, scoreE: 0, scoreB: 0,
  ents: [[1, 'E', 'esquerdomacho', 0], [2, 'B', 'capitao', 0]].map(([id, team, char, bot], i) => ({ id, name: char, team, bot, char, x: i * 4, y: 0, z: 10, yaw: 0.5, pitch: 0,
    hp: 100, alive: true, weapon, fire: 0, voice: 0, k: 0, d: 0, respawnIn: 0 })) });
const net = { yourEnt: 1, yourTeam: 'E', espectador: false, snap: null, prev: null, events: [], seq: 0,
  meta: { room: 'r', map: 'piscina_treta', ctf: false, teamSize: 1, maxPlayers: 2, snapshotHz: 20, protocolVersion: 4,
    roster: [{ id: 1, char: 'esquerdomacho', team: 'E', weapon: 'ak' }, { id: 2, char: 'capitao', team: 'B', weapon: 'ak' }] },
  startPing() {}, stopPing() {}, sendInput() { return ++this.seq; }, pedirTime() {}, espectar() {},
  computeStats: () => ({ hz: 20, kbps: 1, gapMax: 50, sinceLast: 10, ents: 2, tick, ping: 30 }) };
const sp = partida(['ak']), mp = partida(['ak'], net);
net.snap = snap('ak'); mp._mp.applySnapshot();
const remoto = mp._mp._netMap.get(2), bot = sp.bots[0];
assert.ok(remoto && remoto !== mp.player && remoto._remote && remoto.mesh.isGLB, 'fixture sem corpo remoto GLB');
const spyDraw = Object.getPrototypeOf(bot.mesh.ctrl), drawOrig = spyDraw.draw;
let saques = 0;
spyDraw.draw = function (...a) { saques++; return drawOrig.apply(this, a); };

const atores = { jogador: () => sp.playerTP, bot: () => bot.mesh, remoto: () => remoto.mesh };
async function quadros(n, weapon = null) {
  const trocas = { jogador: 0, bot: 0, remoto: 0 };
  let antes = Object.fromEntries(Object.entries(atores).map(([k, f]) => [k, gun(f())]));
  for (let i = 0; i < n; i++) {
    sp.player.hp = bot.hp = 100; sp.player.alive = bot.alive = true;
    sp.update(1 / 60);
    if (weapon) {
      if (i % 3 === 0) { net.snap = snap(weapon); mp._mp.applySnapshot(); }
      mp.update(1 / 60);
    }
    if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0));
    const agora = Object.fromEntries(Object.entries(atores).map(([k, f]) => [k, gun(f())]));
    for (const k in trocas) if (agora[k] !== antes[k]) trocas[k]++;
    antes = agora;
  }
  return trocas;
}


// Jogador e bot com a caixa na mão, parados e sem saque em curso.
async function naCaixa(id = 'revolver38', espera = 90) {
  bot.mesh.group.visible = true;
  W.unloadWeaponModel(id);
  for (const a of [id === 'ak' ? 'pistol' : 'ak', id]) { sp.player.weapon = a; sp._ensurePlayerTP(); sp._syncRemoteWeapon(bot, a); }
  await quadros(espera);
  assert.equal(arma(bot.mesh), 'arma-caixa'); assert.equal(arma(sp.playerTP), 'arma-caixa');
  return [bot.mesh, sp.playerTP];
}
const chega = (id = 'revolver38') => W.preloadWeapons([id]);
const trocou = () => arma(bot.mesh) === 'arma-glb' && arma(sp.playerTP) === 'arma-glb';

async function testaPacote() {
  // Pacote de animação preso: o saque e a granada pedidos têm de sobreviver e a caixa não pode travar.
  let [b, j] = await naCaixa('awp', 30);
  b.ctrl.draw(); b.ctrl.flinch({ x: 1, z: 0 }, 0.5);
  j.ctrl._drawRequested = false; j.ctrl.grenade(6);
  assert.ok(b.ctrl._drawRequested && j.ctrl._grenadePending && b.ctrl._flinchDur > 0, 'fixture sem pedidos pendentes');
  const restava = j.ctrl._grenadePending.fim - j.ctrl.mixer.time;
  await chega('awp'); await quadros(3);
  falha('presa', trocou(), 'caixa presa esperando pacote');
  falha('dano', bot.mesh.ctrl._flinchDur > 0 && bot.mesh.ctrl._flinchT > 0, 'reação a dano perdida');
  const g = sp.playerTP.ctrl._grenadePending;
  falha('granada-pendente', g && Math.abs(g.fim - sp.playerTP.ctrl.mixer.time - (restava - 3 / 60)) < 0.02, 'granada pendente perdida ou fora do relógio');
  falha('saque-pendente', bot.mesh.ctrl._drawRequested, 'saque pendente perdido');
  soltarPacote();
  for (let i = 0; i < 100 && !bot.mesh.ctrl._extrasReady; i++) await new Promise((r) => setTimeout(r, 10));
  falha('saque-pendente', bot.mesh.ctrl._upperName === 'holster_rifle', `saque não tocou: ${bot.mesh.ctrl._upperName}`);
  for (let i = 0; i < 100 && !sp.playerTP.ctrl._extrasReady; i++) await new Promise((r) => setTimeout(r, 10));
  falha('granada-pendente', sp.playerTP.ctrl._upperName === 'grenade_throw', `granada não tocou: ${sp.playerTP.ctrl._upperName}`);
}

async function espera(tag, id, prende, solta, n) {
  const [b, j] = await naCaixa(id);
  const armas = [b, j].map(gun);
  prende(b.ctrl); prende(j.ctrl);
  await chega(id); await quadros(n);
  falha(tag, bot.mesh === b && sp.playerTP === j && gun(b) === armas[0] && gun(j) === armas[1], 'a troca cortou a animação');
  solta?.(b.ctrl); solta?.(j.ctrl);
  await quadros(120);
  falha(tag, trocou(), 'não trocou depois');
}
async function testaEstados() {
  await espera('recarga', 'revolver38', (c) => c.reload(0.5), null, 5);
  await espera('corta-saque', 'revolver38', (c) => c.draw(), null, 10);
  await espera('corta-saque-longo', 'awp', (c) => { c._requestExtras(); assert.ok(c._playUpper('holster_rifle', 0.45), 'pacote ausente'); }, null, 15);
  await espera('emote', 'revolver38', (c) => c.emote('x'), (c) => c.pararEmote(), 60);
  for (const vitoria of [true, false]) await espera('cerimonia', 'revolver38', (c) => { c.ceremony(vitoria); assert.equal(c.curName, vitoria ? 'victory' : 'defeat'); }, (c) => c.revive(), 420);
  await espera('cerimonia-pendente', 'revolver38', (c) => { c._ceremonyPending = true; }, (c) => c.revive(), 60);
  let [b] = await naCaixa();
  await chega(); await quadros(0); b.ctrl.shoot(); const s0 = b.ctrl._shootUntil - b.ctrl.mixer.time, t0 = b.ctrl.actions.shoot.time;
  b.ctrl.update(0.05, 0, false); const tv = b.ctrl.actions.shoot.time;
  assert.ok(sp._syncRemoteWeapon(bot, 'revolver38'));
  let c = bot.mesh.ctrl;
  falha('tiro', c.shooting && c.curName === 'shoot' && tv > t0 && Math.abs(c.actions.shoot.time - tv) < 1e-6 && Math.abs(c._shootUntil - c.mixer.time - (s0 - 0.05)) < 1e-6, 'tiro perdido ou reiniciado');
  [b] = await naCaixa();
  await chega(); b.ctrl.jump(); b.ctrl.update(0.1, 0, false); const pj = b.ctrl.actions.jump.time;
  assert.ok(b.ctrl.jumping && sp._syncRemoteWeapon(bot, 'revolver38'));
  c = bot.mesh.ctrl;
  falha('pulo', c.jumping && pj > 0 && Math.abs(c.actions.jump.time - pj) < 1e-6, 'pulo perdido ou reiniciado');
}

const geometrias = (corpo) => { const out = []; corpo.group.traverse((o) => o.geometry && out.push(o)); return out; };
async function testaCorpo() {
  let [b, j] = await naCaixa();
  let armasAntes = [b, j].map(gun);
  await chega();
  bot.alive = false; sp._trocarArmasReserva?.(); falha('morto', bot.mesh === b && gun(b) === armasAntes[0], 'arma do bot morto foi trocada');
  bot.alive = true;
  sp._tpDead = true; j.ctrl.die(); sp._ensurePlayerTP(); falha('morto', sp.playerTP === j && gun(j) === armasAntes[1], 'arma do jogador morto foi trocada');
  sp._tpRevive(); await quadros(30); falha('morto', trocou(), 'não trocou depois de renascer');

  [b, j] = await naCaixa(); await chega();
  armasAntes = [b, j].map(gun);
  b.group.visible = false; sp._trocarArmasReserva?.(); falha('escondido', bot.mesh === b && gun(b) === armasAntes[0], 'arma do corpo escondido foi trocada');
  b.group.visible = true;
  const soltas = new Map();
  for (const corpo of [b, j]) for (const o of geometrias(corpo)) o.geometry.addEventListener('dispose', () => soltas.set(o, true));
  const velhas = [b, j].map(gun);
  const daCaixa = velhas.map(group => geometrias({ group }));
  const doCorpo = [b, j].flatMap(geometrias).filter((o) => !daCaixa.flat().includes(o));
  await quadros(3); falha('cena', trocou(), 'não trocou');
  for (const velha of velhas) falha('cena', !velha.parent, 'arma antiga ficou na cena');
  falha('cena', bot.mesh === b && sp.playerTP === j, 'troca de arma retirou corpo vivo');
  for (const novo of [bot.mesh, sp.playerTP]) falha('cena', novo.group.parent === sp.scene, 'corpo novo fora da cena');
  let donos = 0, nos = 0; bot.mesh.group.traverse((o) => { nos++; if (o.userData.botOwner === bot) donos++; });
  falha('dono', donos === nos, `botOwner em ${donos}/${nos} nós`);
  falha('descarte', daCaixa.every((l) => l.length && l.every((o) => soltas.has(o))), 'caixa não descartada');
  falha('descarte', !doCorpo.some((o) => soltas.has(o)), 'geometria compartilhada descartada');

  await naCaixa(); await chega();
  const defBot = bot.def; bot.def = { ...defBot, id: 'sem-glb' }; sp._defNoLado = (d) => d;
  sp._trocarArmasReserva?.(); sp._trocarArmasReserva?.();
  falha('rebaixado', bot.mesh?.isGLB, 'corpo GLB rebaixado');
  delete sp._defNoLado; bot.def = defBot;
}

async function testaOrcamento() {
  W.unloadWeaponModel('mp5');
  const g = partida(['mp5', 'mp5', 'mp5', 'mp5']);
  g.player.weapon = 'mp5'; g._ensurePlayerTP();
  const corpos = () => [g.playerTP, ...g.bots.map((b) => b.mesh)];
  const armas = () => corpos().map(gun);
  assert.ok(corpos().every((x) => arma(x) === 'arma-caixa'), 'montagem inicial deveria cair na caixa');
  for (let i = 0; i < 90; i++) g.update(1 / 60);
  await chega('mp5');
  g.dedicated = true; g._trocarArmasReserva?.();
  falha('dedicado', corpos().every((x) => arma(x) === 'arma-caixa'), 'servidor dedicado refez corpo');
  g.dedicated = false;
  let antes = armas(), fim = 0;
  for (let i = 1; i <= 12; i++) {
    g.update(1 / 60);
    const agora = armas(), n = agora.filter((x, k) => x !== antes[k]).length;
    falha('por quadro', n <= 1, `quadro ${i}: ${n} corpos refeitos`);
    antes = agora; if (!fim && agora.every(x => x.name === 'arma-glb')) fim = i;
  }
  falha('por quadro', fim === 5, `5 corpos trocados em ${fim} quadros`);
}

const reprovas = [];
let medidas = 0;
async function caixaDosTres(id = 'revolver38') {
  await naCaixa(id);
  for (const weapon of [id === 'ak' ? 'pistol' : 'ak', id]) { net.snap = snap(weapon); mp._mp.applySnapshot(); }
  await quadros(90, id);
  for (const f of Object.values(atores)) assert.equal(arma(f()), 'arma-caixa');
}
function atualizarTres(id) {
  sp._ensurePlayerTP();
  sp._syncRemoteWeapon(bot, id);
  net.snap = snap(id); mp._mp.applySnapshot();
  mp._trocarArmasReserva();
}
const gun = c => c?.group.getObjectByName('arma-glb') || c?.group.getObjectByName('arma-caixa');
const recursos = c => {
  const out = new Set();
  c.group.traverse(o => {
    for (const x of [o.geometry, o.skeleton, o.customDepthMaterial, ...(Array.isArray(o.material) ? o.material : [o.material])]) {
      if (x) { out.add(x); if (x.map) out.add(x.map); }
    }
  });
  return out;
};
async function testaCacheInvalido() {
  for (const invalid of [null, undefined, new H.THREE.Group()]) {
    await caixaDosTres();
    const antes = Object.values(atores).map(f => f()), armas = antes.map(gun);
    W.setWeaponModel('revolver38', invalid);
    falha('cache-invalido', !W.hasWeapon('revolver38'), 'entrada sem malha utilizável declarada disponível');
    for (const f of Object.values(atores)) falha('cache-invalido', !f().upgradeWeapon(), 'primitive aceitou cache inválido');
    let clones = 0;
    const materialClone = H.THREE.Material.prototype.clone, skeletonClone = H.THREE.Skeleton.prototype.clone;
    H.THREE.Material.prototype.clone = function (...a) { clones++; return materialClone.apply(this, a); };
    H.THREE.Skeleton.prototype.clone = function (...a) { clones++; return skeletonClone.apply(this, a); };
    const p0 = pedidos.length;
    try { await quadros(12, 'revolver38'); }
    finally { H.THREE.Material.prototype.clone = materialClone; H.THREE.Skeleton.prototype.clone = skeletonClone; }
    falha('cache-invalido', Object.values(atores).every((f, i) => f() === antes[i] && gun(f()) === armas[i]) && clones === 0,
      `${String(invalid)}: corpo/arma mudou ou houve ${clones} clones sem template utilizável`);
    falha('cache-invalido', pedidos.length === p0, 'cache inválido disparou carga por quadro');
    W.unloadWeaponModel('revolver38'); await chega();
    atualizarTres('revolver38');
    const novas = Object.values(atores).map(f => gun(f()));
    falha('cache-valido', novas.every((x, i) => x !== armas[i] && x?.name === 'arma-glb' && x.userData.weaponSource === 'revolver38'), 'GLB real não substituiu a caixa');
    await quadros(12, 'revolver38');
    falha('cache-valido', Object.values(atores).every((f, i) => gun(f()) === novas[i]), 'upgrade repetido sem nova transição');
  }
  for (const kind of ['http', 'parse', 'sem-cena']) {
    await caixaDosTres();
    weaponLoadKind = kind;
    try { await chega(); } finally { weaponLoadKind = ''; }
    falha('cache-invalido', !W.hasWeapon('revolver38'), `${kind}: carga sem modelo disponível`);
    const antes = Object.values(atores).map(f => f()), armas = antes.map(gun), p0 = pedidos.length;
    await quadros(12, 'revolver38');
    falha('cache-invalido', Object.values(atores).every((f, i) => f() === antes[i] && gun(f()) === armas[i]) && pedidos.length === p0, `${kind}: fallback/carga instável`);
    W.unloadWeaponModel('revolver38'); await chega(); atualizarTres('revolver38');
    falha('cache-valido', Object.values(atores).every(f => arma(f()) === 'arma-glb'), `${kind}: não recuperou com GLB real`);
  }
  W.unloadWeaponModel('mp5'); W.unloadWeaponModel('m4');
  const g = partida(['mp5', 'm4']); g.player.weapon = 'mp5'; g._ensurePlayerTP();
  W.setWeaponModel('mp5', null);
  const primeiros = [g.playerTP, g.bots[0].mesh], armas = primeiros.map(gun);
  for (let i = 0; i < 90; i++) g.update(1 / 60);
  await chega('m4'); g.update(1 / 60);
  falha('cache-invalido', arma(g.bots[1].mesh) === 'arma-glb' && primeiros.every((c, i) => gun(c) === armas[i]), 'cache inválido consumiu a vaga do bot posterior');
  console.log('CACHE: null, undefined, grupo vazio, HTTP, parse e glTF sem cena estáveis; GLB real recupera os três atores');
}
function pose(c) {
  c.group.updateMatrixWorld(true);
  const bones = [];
  c.group.traverse(o => { if (o.isBone) bones.push([o, [...o.position, ...o.quaternion, ...o.scale], o.matrixWorld.elements.slice()]); });
  return { ctrl: c.ctrl, mixer: c.mixer, time: c.mixer.time, current: c.ctrl.cur,
    actions: Object.values(c.ctrl.actions).map(a => [a, a.time, a.weight, a.getEffectiveWeight(), a.enabled, a.paused, a.timeScale]),
    bones, head: c.parts.head, headMatrix: c.parts.head.matrixWorld.elements.slice() };
}
function mesmaPose(before, c, tag) {
  const after = pose(c);
  falha(tag, after.ctrl === before.ctrl && after.mixer === before.mixer && after.current === before.current && after.time === before.time, 'controlador/mixer/fase substituído');
  falha(tag, after.actions.length === before.actions.length && after.actions.every((a, i) => a.every((v, j) => Object.is(v, before.actions[i][j]))), 'fase/pesos de ação mudaram');
  falha(tag, after.bones.length === before.bones.length && after.bones.every(([bone, local, world], i) =>
    bone === before.bones[i][0] && local.every((v, j) => v === before.bones[i][1][j]) && world.every((v, j) => v === before.bones[i][2][j])), 'ossos avaliados mudaram imediatamente');
  assert.deepEqual(after.headMatrix, before.headMatrix, `[${tag}] proxy da cabeça mudou imediatamente`);
  assert.equal(after.head, before.head, `[${tag}] proxy substituído`);
}
async function testaPose() {
  for (const [crouch, moving, speed, back, lateral, frames] of [
    [true, 0, 0, false, 0, 60], [true, 1, 0.8, false, 0, 60],
    [false, 1, 1, false, 0, 60], [false, 1, 3, false, 0, 60],
    [false, 1, 1, true, 0, 60], [false, 1, 1, false, 1, 60], [true, 1, 0.8, false, 0, 2],
  ]) {
    await caixaDosTres();
    for (const f of Object.values(atores)) {
      const c = f().ctrl; c.crouch = crouch;
      for (let i = 0; i < frames; i++) c.update(1 / 60, moving, false, speed, back, lateral);
      assert.equal(c.crouch, crouch);
      if (crouch) assert.equal(c.curName, moving ? 'crouchwalk' : 'crouch');
      assert.ok(c.cur.time > 0);
    }
    const antes = Object.values(atores).map(f => pose(f()));
    await chega(); atualizarTres('revolver38');
    for (const [i, f] of Object.values(atores).entries()) mesmaPose(antes[i], f(), 'pose-imediata');
  }
  console.log('POSE: controlador, fase, pesos, ossos e cabeça idênticos na troca em crouch, crouchwalk, walk/run, back/strafe e fade');
}
async function testaVida() {
  await caixaDosTres();
  await G.preloadGloveAssets(['esquerdomacho', 'capitao']);
  const gloves = [];
  for (const f of Object.values(atores)) {
    const { added } = f().setGloveSkin('luvas-tropicalente');
    assert.ok(added.length, 'fixture sem luvas reais'); gloves.push(...added);
  }
  const antes = Object.values(atores).map(f => f()), caixas = antes.map(gun);
  const conjuntos = antes.map(recursos), alheio = G.buildCharacterModel(def('capitao'), { weaponId: 'ak' });
  const foreign = recursos(alheio), disposed = new Map(), skeletons = new Set();
  for (const r of new Set([...conjuntos.flatMap(s => [...s]), ...foreign])) {
    if (r.isSkeleton) skeletons.add(r);
    if (r.addEventListener) r.addEventListener('dispose', () => disposed.set(r, (disposed.get(r) || 0) + 1));
  }
  // Skeleton.dispose não emite evento: sua boneTexture é o recurso liberado pelo Three.
  for (const c of [...antes, alheio]) c.group.traverse(o => {
    if (o.skeleton && !skeletons.has(o.skeleton)) {
      skeletons.add(o.skeleton); o.skeleton.computeBoneTexture();
      const t = o.skeleton.boneTexture;
      t.addEventListener('dispose', () => disposed.set(t, (disposed.get(t) || 0) + 1));
    }
  });
  const privadas = caixas.map(c => { const s = new Set(); c.traverse(o => { if (o.geometry) s.add(o.geometry); }); return s; });
  await chega(); atualizarTres('revolver38');
  for (const [i, f] of Object.values(atores).entries()) {
    falha('vida-corpo', f() === antes[i] && f().ctrl === antes[i].ctrl && f().group.parent, 'chegada de arma retirou corpo/controlador proprietário');
    const agora = recursos(f());
    for (const r of conjuntos[i]) {
      if (privadas[i].has(r)) falha('vida-caixa', disposed.get(r) === 1 && !agora.has(r), 'geometria própria da caixa não liberada exatamente uma vez');
      else falha('vida-compartilhada', !disposed.has(r), 'recurso do corpo/material/textura compartilhado liberado');
    }
  }
  falha('vida-compartilhada', [...foreign].every(r => !disposed.has(r)) && [...skeletons].every(s => s.boneTexture), 'outro ator/template/esqueleto invalidado');
  falha('vida-compartilhada', gloves.every(o => o.parent && !disposed.has(o.material) && o.skeleton.boneTexture), 'luvas proprietárias retiradas/descartadas');
  atualizarTres('revolver38');
  falha('vida-caixa', privadas.every(s => [...s].every(r => disposed.get(r) === 1)), 'caixa descartada novamente');
  console.log(`VIDA: ${privadas.reduce((n, s) => n + s.size, 0)} geometrias de caixa liberadas uma vez; ${skeletons.size} esqueletos e luvas retidos; corpo/material/textura/depth e ator alheio preservados`);
}
async function testaAcoplamento() {
  await caixaDosTres('ak');
  for (const f of Object.values(atores)) {
    const c = f().ctrl;
    c.emote('x'); c.update(1 / 60, 0, false);
    c.pararEmote(); for (let i = 0; i < 60; i++) c.update(1 / 60, 0, false);
    assert.ok(c._armaNos?.includes(gun(f())), 'fixture sem referências de emote');
  }
  const tp = sp.playerTP;
  tp.selfOccluded = true; for (const item of tp.selfMeshes) item.object.visible = false;
  await chega('ak'); atualizarTres('ak');
  for (const f of Object.values(atores)) {
    const c = f().ctrl, weapon = gun(f());
    falha('acoplamento', c.ikL?.gun === weapon && c.torso?.gun === weapon && c._armaNos.includes(weapon), 'IK/recarga/emote ficou ligado à arma retirada');
    c.emote('x'); c.update(1 / 60, 0, false);
    falha('acoplamento', !weapon.visible, 'emote não escondeu arma nova');
    c.pararEmote(); for (let i = 0; i < 60; i++) c.update(1 / 60, 0, false);
    falha('acoplamento', weapon.visible, 'arma não voltou depois do emote');
    c.reload(0.5); c.update(0.1, 1, false, 1);
    falha('acoplamento', c._reloadDur > 0 && c.torso.gun.parent, 'recarga aponta para arma solta');
  }
  const meshes = geometrias({ group: gun(tp) }).filter(o => o.isMesh);
  falha('autooclusao', meshes.every(o => !o.visible && tp.selfMeshes.some(item => item.object === o)), 'arma nova apareceu dentro da câmera ou ficou fora da lista de visibilidade');
  const members = new Set(); tp.group.traverse(o => members.add(o));
  falha('autooclusao', tp.selfMeshes.every(item => members.has(item.object)), 'lista de visibilidade reteve arma descartada');
}
async function testaCiclo() {
  sp.playerWeaponSkins = { m4: 'ondas-cariocas' };
  await caixaDosTres('m4');
  await G.preloadCosmeticAssets(['bolsonaro-drip']);
  net.onPersonagem({ ent: 2, char: 'capitao', skinId: 'bolsonaro-drip' });
  await new Promise(r => setImmediate(r));
  await quadros(90, 'm4');
  const atuais = Object.values(atores).map(f => f()), materiais = atuais.map(c => {
    const body = recursos(c);
    for (const r of recursos({ group: gun(c) })) body.delete(r);
    return body;
  });
  assert.equal(remoto.mesh.skinId, 'bolsonaro-drip', 'fixture sem skin real');
  await chega('m4'); atualizarTres('m4');
  falha('cosmeticos', gun(sp.playerTP).userData.weaponSkin === 'ondas-cariocas', 'pintura equipada perdeu-se na chegada');
  falha('cosmeticos', Object.values(atores).every((f, i) => f() === atuais[i] && gun(f()).userData.weaponRequested === 'm4'), 'arma solicitada/corpo/skin substituído');
  for (const [i, f] of Object.values(atores).entries()) {
    const now = recursos(f());
    falha('cosmeticos', [...materiais[i]].filter(r => r.isMaterial || r.boneMatrices).every(r => now.has(r)), 'material ou esqueleto do corpo equipado substituído');
  }
  // Uma troca lógica e uma geração de personagem vencem o download anterior.
  await caixaDosTres();
  sp.player.weapon = 'ak'; sp._ensurePlayerTP(); sp._syncRemoteWeapon(bot, 'ak');
  net.snap = snap('ak'); mp._mp.applySnapshot();
  const armas = Object.values(atores).map(f => gun(f()));
  await chega(); await quadros(12, 'ak');
  falha('geracao', Object.values(atores).every((f, i) => gun(f()) === armas[i] && gun(f()).userData.weaponRequested === 'ak'), 'download antigo substituiu escolha atual');
  await caixaDosTres();
  const velhos = Object.values(atores).map(f => f());
  sp._trocarPersonagem(sp.player, def('capitao')); sp._ensurePlayerTP();
  sp._trocarPersonagem(bot, def('esquerdomacho'));
  net.onPersonagem({ ent: 2, char: 'esquerdomacho' });
  await quadros(90, 'revolver38');
  const novos = Object.values(atores).map(f => f());
  assert.ok(novos.every((c, i) => c !== velhos[i]), 'fixture sem nova geração');
  await chega(); atualizarTres('revolver38');
  falha('geracao', Object.values(atores).every((f, i) => f() === novos[i] && arma(f()) === 'arma-glb') && velhos.every(c => !c.group.parent && arma(c) === 'arma-caixa'), 'cache chegou ao ator antigo');
  net.onSlot({ yourTeam: 'E' }); net.snap = snap('revolver38'); mp._mp.applySnapshot();
  const atual = mp._mp._netMap.get(2);
  falha('geracao', atual && atual.mesh.group.parent === mp.scene && arma(atual.mesh) === 'arma-glb', 'remapeamento remoto perdeu a arma');
  W.unloadWeaponModel('mp5');
  const g = partida(['mp5']); g.player.weapon = 'mp5'; g._ensurePlayerTP();
  const tp = g.playerTP, b = g.bots[0].mesh, old = [gun(tp), gun(b)];
  g.dispose(); await chega('mp5'); g.update(1 / 60); g._ensurePlayerTP();
  falha('dispose', g._disposed && g.playerTP === tp && g.bots[0].mesh === b && gun(tp) === old[0] && gun(b) === old[1], 'Game descartado remontou personagem/arma');
  console.log('CICLO: pintura/skin reais, troca lógica, geração atual, remapeamento remoto e Game.dispose preservados');
}
async function matriz() {
  for (const id of mutant ? ['awp'] : W.WEAPON_IDS) {
    const outra = id === 'pistol' ? 'ak' : 'pistol';
    // Parte de outra arma já certa para a montagem acontecer com o cache de `id` vazio.
    await W.preloadWeapons([outra]);
    sp.player.weapon = outra; sp._syncRemoteWeapon(bot, outra); await quadros(90, outra);
    W.unloadWeaponModel(id);
    sp.player.weapon = id; sp._syncRemoteWeapon(bot, id); await quadros(90, id);
    for (const [k, f] of Object.entries(atores)) assert.equal(arma(f()), 'arma-caixa', `${id}/${k}: fixture deveria nascer na caixa`);
    const p0 = pedidos.filter((u) => u.includes('models/weapons/')).length;
    const quieto = await quadros(40, id);
    falha('remontagem', Object.values(quieto).every((x) => x === 0), `${id}: recriou sem asset novo ${JSON.stringify(quieto)}`);
    falha('carga', pedidos.filter((u) => u.includes('models/weapons/')).length === p0, `${id}: pediu modelo sozinho`);
    await W.preloadWeapons([id]);
    assert.ok(W.hasWeapon(id), `${id}: GLB real não carregou`);
    saques = 0;
    const chegou = await quadros(60, id);
    for (const [k, f] of Object.entries(atores)) {
      medidas++;
      if (arma(f()) !== 'arma-glb') reprovas.push(`[${k}] ${id}: segue ${arma(f())}`);
    }
    falha('remontagem', Object.values(chegou).every((x) => x <= 1), `${id}: ${JSON.stringify(chegou)}`);
    falha('saque', saques === 0, `${id}: ${saques} saque(s) sem troca de arma`);
    const depois = await quadros(40, id);
    falha('remontagem', Object.values(depois).every((x) => x === 0), `${id}: arma certa recriada ${JSON.stringify(depois)}`);
  }
  console.log(`${medidas - reprovas.length}/${medidas} corretas (${mutant ? 1 : 26} armas × jogador, bot, remoto)`);
  assert.deepEqual(reprovas, [], reprovas.slice(0, 8).join('\n'));
}

if (roda('pacote')) await testaPacote();
else soltarPacote();
soltarPacote();
await quadros(90);
if (roda('matriz')) await matriz();
if (roda('estados')) await testaEstados();
if (roda('corpo')) await testaCorpo();
if (roda('orcamento')) await testaOrcamento();
if (roda('cache')) await testaCacheInvalido();
if (roda('pose')) await testaPose();
if (roda('vida')) await testaVida();
if (roda('acoplamento')) await testaAcoplamento();
if (roda('ciclo')) await testaCiclo();
console.log('ARMA-CAIXA-3P VERDE');
process.exit(0);
