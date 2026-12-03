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
const MUT = {
  'jogador-preso': ['const armaChegou = !weaponChanged && !this._tpDead && armaReservaTrocavel(this.playerTP, w);', 'const armaChegou = false;', 'jogador'],
  'sync-preso': ['if (armaChegou && !(bot.alive && bot.mesh?.group?.visible && armaReservaTrocavel(bot.mesh, weapon))) return false;', 'if (armaChegou) return false;', 'bot'],
  'sem-quadro': ['    this._trocarArmasReserva();\n', '', 'bot'],
  'todo-quadro': ['return corpo.armaReserva && !(', 'return !(', 'remontagem'],
  'saque-falso': ['    if (!armaChegou) {\n      if (oldGroup)', '    {\n      if (oldGroup)', 'saque'],
  'corta-recarga': ['c._reloadDur > 0 || ', '', 'recarga', ["(c._upperName && c._upperName !== 'knife_idle')", 'false']],
  'troca-morto': ['bot.alive && bot.mesh?.group?.visible', 'true', 'morto'],
  'troca-morto-jogador': ['!weaponChanged && !this._tpDead && armaReserva', '!weaponChanged && armaReserva', 'morto', ['c.dead || ', '']],
  'rajada-de-corpos': ['&& this._syncRemoteWeapon(b, b.weapon)) return;', ') this._syncRemoteWeapon(b, b.weapon);', 'por quadro'],
  'rebaixa-corpo': ['(armaChegou ? null : buildCharacter(veste))', 'buildCharacter(veste)', 'rebaixado'],
};
const mutant = process.argv.find((x) => x.startsWith('--mutante='))?.split('=')[1] || '';
assert.ok(!mutant || MUT[mutant], `mutante desconhecido: ${mutant}`);
if (process.argv.includes('--self-test')) {
  for (const kind of ['', ...Object.keys(MUT)]) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...(kind ? [`--mutante=${kind}`] : [])], { cwd: root, encoding: 'utf8' });
    if (!kind) assert.equal(r.status, 0, r.stderr.slice(-1500));
    else assert.ok(r.status === 1 && r.stderr.includes(`[${MUT[kind][2]}]`), `${kind}: esperado [${MUT[kind][2]}], saiu ${r.status}\n${r.stderr.slice(-1500)}`);
    console.log(kind ? `MUTANTE ${kind} REPROVADO` : r.stdout.trim().split('\n').at(-1));
  }
  process.exit(0);
}
if (mutant) registerHooks({ load(url, ctx, next) {
  const out = next(url, ctx);
  if (url.split('?')[0] !== pathToFileURL(path.join(root, 'public/js/game.js')).href) return out;
  let source = typeof out.source === 'string' ? out.source : Buffer.from(out.source).toString();
  const [a, b, , extra] = MUT[mutant];
  for (const [de, para] of extra ? [[a, b], extra] : [[a, b]]) {
    if (source.split(de).length !== 2) { console.error(`MUTANTE NÃO APLICADO: ${de}`); process.exit(3); }
    source = source.replace(de, () => para);
  }
  return { ...out, source };
} });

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
GLTFLoader.prototype.load = function (url, done, _p, fail) {
  pedidos.push(String(url));
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'EXT_texture_webp', async loadTexture() { return new H.THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1); } }));
  Promise.resolve().then(async () => {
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
for (let i = 0; i < 90; i++) { sp.update(1 / 60); mp._trocarArmasReserva?.(); await 0; }
const spyDraw = Object.getPrototypeOf(bot.mesh.ctrl), drawOrig = spyDraw.draw;
let saques = 0;
spyDraw.draw = function (...a) { saques++; return drawOrig.apply(this, a); };

const atores = { jogador: () => sp.playerTP, bot: () => bot.mesh, remoto: () => remoto.mesh };
async function quadros(n, weapon) {
  const trocas = { jogador: 0, bot: 0, remoto: 0 };
  let antes = Object.fromEntries(Object.entries(atores).map(([k, f]) => [k, f()]));
  for (let i = 0; i < n; i++) {
    sp.player.hp = bot.hp = 100; sp.player.alive = bot.alive = true;
    sp.update(1 / 60);
    if (i % 3 === 0) { net.snap = snap(weapon); mp._mp.applySnapshot(); }
    mp.update(1 / 60);
    if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0));
    const agora = Object.fromEntries(Object.entries(atores).map(([k, f]) => [k, f()]));
    for (const k in trocas) if (agora[k] !== antes[k]) trocas[k]++;
    antes = agora;
  }
  return trocas;
}

const reprovas = [];
let medidas = 0;
for (const id of W.WEAPON_IDS) {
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
console.log(`${medidas - reprovas.length}/${medidas} corretas (26 armas × jogador, bot, remoto)`);
assert.deepEqual(reprovas, [], reprovas.slice(0, 8).join('\n'));

// Recarga e morte esperam; a arma aparece logo depois.
async function naCaixa(id) {
  await quadros(60, 'ak');
  W.unloadWeaponModel(id); sp.player.weapon = id; sp._syncRemoteWeapon(bot, id); await quadros(90, 'ak');
  assert.equal(arma(bot.mesh), 'arma-caixa'); assert.equal(arma(sp.playerTP), 'arma-caixa');
}
await naCaixa('revolver38');
const rb = bot.mesh, rp = sp.playerTP;
rb.ctrl.reload(0.5); rp.ctrl.reload(0.5);
await W.preloadWeapons(['revolver38']);
await quadros(5, 'ak');
falha('recarga', bot.mesh === rb && sp.playerTP === rp, 'a troca cortou a recarga');
await quadros(120, 'ak');
falha('recarga', arma(bot.mesh) === 'arma-glb' && arma(sp.playerTP) === 'arma-glb', 'não trocou depois da recarga');
sp.player.weapon = 'ak'; sp._syncRemoteWeapon(bot, 'ak'); await naCaixa('revolver38');
const mb = bot.mesh, mj = sp.playerTP;
await W.preloadWeapons(['revolver38']);
bot.alive = false; sp._trocarArmasReserva?.(); falha('morto', bot.mesh === mb, 'corpo morto do bot foi refeito');
sp._tpDead = true; mj.ctrl.die(); sp._ensurePlayerTP(); falha('morto', sp.playerTP === mj, 'corpo morto do jogador foi refeito');
bot.alive = true; sp._tpRevive(); await quadros(30, 'ak');
falha('morto', arma(bot.mesh) === 'arma-glb' && arma(sp.playerTP) === 'arma-glb', 'não trocou depois de renascer');

// Corpo indisponível: não cai para o boneco de caixas.
sp._syncRemoteWeapon(bot, 'ak'); await quadros(60, 'ak'); W.unloadWeaponModel('revolver38'); sp._syncRemoteWeapon(bot, 'revolver38'); await quadros(90, 'ak');
await W.preloadWeapons(['revolver38']);
const defBot = bot.def; bot.def = { ...defBot, id: 'sem-glb' }; sp._defNoLado = (d) => d;
sp._trocarArmasReserva?.();
falha('rebaixado', bot.mesh?.isGLB, 'corpo GLB rebaixado');
delete sp._defNoLado; bot.def = defBot;

W.unloadWeaponModel('mp5');
const varios = partida(['mp5', 'mp5', 'mp5', 'mp5']);
assert.equal(varios.bots.filter((b) => arma(b.mesh) === 'arma-caixa').length, 4, 'montagem inicial deveria cair na caixa');
await W.preloadWeapons(['mp5']);
const nGlb = () => varios.bots.filter((b) => arma(b.mesh) === 'arma-glb').length;
for (let i = 1; i <= 4; i++) { varios.update(1 / 60); falha('por quadro', nGlb() === i, `quadro ${i}: ${nGlb()} corpos refeitos`); }
console.log('ARMA-CAIXA-3P VERDE');
process.exit(0);
