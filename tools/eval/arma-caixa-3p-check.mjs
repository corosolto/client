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
  'todo-quadro': ['return corpo.armaReserva && !(', 'return !(', 'remontagem', 'matriz'],
  'saque-falso': ['    else {\n      if (oldGroup)', '    {\n      if (oldGroup)', 'saque', 'matriz'],
  'saque-perdido': ['para._drawRequested = de._drawRequested;', '', 'saque-pendente', 'pacote'],
  'granada-perdida': ['if (de._grenadePending) para._grenadePending', 'if (false) para._grenadePending', 'granada-pendente', 'pacote'],
  'granada-sem-relogio': ['fim: de._grenadePending.fim + relogio', 'fim: de._grenadePending.fim', 'granada-pendente', 'pacote'],
  'pacote-nao-pedido': ['    if (para._drawRequested || para._grenadePending) para._requestExtras();\n'.slice(2), '', 'saque-pendente', 'pacote'],
  'saque-bloqueia': ['c._drawT > 0\n', 'c._drawT > 0 || c._drawRequested\n', 'presa', 'pacote'],
  'granada-bloqueia': ['c._drawT > 0\n', 'c._drawT > 0 || c._grenadePending\n', 'presa', 'pacote'],
  'dano-perdido': ["'_flinchT', '_flinchDur', '_flinchDir', '_flinchF'", '', 'dano', 'pacote'],
  'corta-saque': ['c._drawT > 0\n', 'false\n', 'corta-saque', 'estados'],
  'corta-saque-longo': ["(c._upperName && c._upperName !== 'knife_idle')", 'false', 'corta-saque-longo', 'estados'],
  'corta-emote': ['c.emotando || ', '', 'emote', 'estados'],
  'corta-vitoria': ["c.curName === 'victory'", 'false', 'cerimonia', 'estados'],
  'corta-derrota': ["c.curName === 'defeat'", 'false', 'cerimonia', 'estados'],
  'corta-cerimonia-pendente': ['c._ceremonyPending != null', 'false', 'cerimonia-pendente', 'estados'],
  'corta-recarga': ['c._reloadDur > 0 || ', '', 'recarga', 'estados', ["(c._upperName && c._upperName !== 'knife_idle')", 'false']],
  'tiro-perdido': ['if (de.shooting) {', 'if (false) {', 'tiro', 'estados'],
  'tiro-recomeca': ["para.cur.time = de.cur.time;", ';', 'tiro', 'estados'],
  'pulo-perdido': ['if (de.jumping) para.jump();', 'if (false) para.jump();', 'pulo', 'estados', ["else if (de.cur === de.actions.jump) para._to('jump');", '']],
  'troca-morto': ['bot.alive && bot.mesh?.group?.visible', 'bot.mesh?.group?.visible', 'morto', 'corpo', ['c.dead || ', '']],
  'troca-morto-jogador': ['!weaponChanged && !this._tpDead && armaReserva', '!weaponChanged && armaReserva', 'morto', 'corpo', ['c.dead || ', '']],
  'troca-escondido': ['bot.alive && bot.mesh?.group?.visible', 'bot.alive', 'escondido', 'corpo'],
  'sem-dono': ['    next.group.traverse((o) => { o.userData.botOwner = bot; });\n', '', 'dono', 'corpo'],
  'bot-velho-na-cena': ['      this.scene.remove(oldGroup);\n', '', 'cena', 'corpo'],
  'jogador-velho-na-cena': ['      this.scene.remove(this.playerTP.group);\n', '', 'cena', 'corpo'],
  'caixa-vazada-bot': ['    descartarArmaReserva(old);\n', '', 'descarte', 'corpo'],
  'caixa-vazada-jogador': ['      descartarArmaReserva(anterior);\n', '', 'descarte', 'corpo'],
  'descarte-demais': ["corpo.group.getObjectByName('arma-caixa')?.traverse", 'corpo.group.traverse', 'descarte', 'corpo'],
  'rebaixa-corpo': ['(armaChegou ? null : buildCharacter(veste))', 'buildCharacter(veste)', 'rebaixado', 'corpo'],
  'rajada-de-corpos': ['&& this._syncRemoteWeapon(b, b.weapon)) { this._refezCorpo = false; return; }', ') this._syncRemoteWeapon(b, b.weapon);', 'por quadro', 'orcamento'],
  'jogador-soma': ['    if (refez) return;\n', '', 'por quadro', 'orcamento'],
  'dedicado-troca': ['    if (this.dedicated) return;\n    const refez', '    const refez', 'dedicado', 'orcamento'],
};
const mutant = process.argv.find((x) => x.startsWith('--mutante='))?.split('=')[1] || '';
assert.ok(!mutant || MUT[mutant], `mutante desconhecido: ${mutant}`);
if (process.argv.includes('--self-test')) {
  for (const kind of ['', ...Object.keys(MUT)]) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...(kind ? [`--mutante=${kind}`] : [])], { cwd: root, encoding: 'utf8' });
    if (!kind) assert.equal(r.status, 0, r.stderr.slice(-1500) + r.stdout.slice(-300));
    else assert.ok(r.status === 1 && r.stderr.includes(`[${MUT[kind][2]}]`), `${kind}: esperado [${MUT[kind][2]}], saiu ${r.status}\n${r.stderr.slice(-1500)}`);
    console.log(kind ? `MUTANTE ${kind} REPROVADO` : r.stdout.trim().split('\n').at(-1));
  }
  process.exit(0);
}
if (mutant) registerHooks({ load(url, ctx, next) {
  const out = next(url, ctx);
  if (url.split('?')[0] !== pathToFileURL(path.join(root, 'public/js/game.js')).href) return out;
  let source = typeof out.source === 'string' ? out.source : Buffer.from(out.source).toString();
  const [a, b, , , extra] = MUT[mutant];
  for (const [de, para] of extra ? [[a, b], extra] : [[a, b]]) {
    if (source.split(de).length !== 2) { console.error(`MUTANTE NÃO APLICADO: ${de}`); process.exit(3); }
    source = source.replace(de, () => para);
  }
  return { ...out, source };
} });

const secao = mutant ? MUT[mutant][3] : '';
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
GLTFLoader.prototype.load = function (url, done, _p, fail) {
  pedidos.push(String(url));
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'EXT_texture_webp', async loadTexture() { return new H.THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1); } }));
  Promise.resolve(String(url).includes('anims/extras.glb') ? pacote : null).then(async () => {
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
  let antes = Object.fromEntries(Object.entries(atores).map(([k, f]) => [k, f()]));
  for (let i = 0; i < n; i++) {
    sp.player.hp = bot.hp = 100; sp.player.alive = bot.alive = true;
    sp.update(1 / 60);
    if (weapon) {
      if (i % 3 === 0) { net.snap = snap(weapon); mp._mp.applySnapshot(); }
      mp.update(1 / 60);
    }
    if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0));
    const agora = Object.fromEntries(Object.entries(atores).map(([k, f]) => [k, f()]));
    for (const k in trocas) if (agora[k] !== antes[k]) trocas[k]++;
    antes = agora;
  }
  return trocas;
}


// Jogador e bot com a caixa na mão, parados e sem saque em curso.
async function naCaixa(id = 'revolver38', espera = 90) {
  bot.mesh.group.visible = true;
  W.unloadWeaponModel(id);
  for (const a of [...new Set(['ak', id])]) { sp.player.weapon = a; sp._ensurePlayerTP(); sp._syncRemoteWeapon(bot, a); }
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
  prende(b.ctrl); prende(j.ctrl);
  await chega(id); await quadros(n);
  falha(tag, bot.mesh === b && sp.playerTP === j, 'a troca cortou a animação');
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
  await chega();
  bot.alive = false; sp._trocarArmasReserva?.(); falha('morto', bot.mesh === b, 'corpo morto do bot foi refeito');
  bot.alive = true;
  sp._tpDead = true; j.ctrl.die(); sp._ensurePlayerTP(); falha('morto', sp.playerTP === j, 'corpo morto do jogador foi refeito');
  sp._tpRevive(); await quadros(30); falha('morto', trocou(), 'não trocou depois de renascer');

  [b, j] = await naCaixa(); await chega();
  b.group.visible = false; sp._trocarArmasReserva?.(); falha('escondido', bot.mesh === b, 'corpo escondido foi refeito');
  b.group.visible = true;
  const soltas = new Map();
  for (const corpo of [b, j]) for (const o of geometrias(corpo)) o.geometry.addEventListener('dispose', () => soltas.set(o, true));
  const daCaixa = [b, j].map((x) => geometrias({ group: x.group.getObjectByName('arma-caixa') }));
  const doCorpo = [b, j].flatMap(geometrias).filter((o) => !daCaixa.flat().includes(o));
  await quadros(3); falha('cena', trocou(), 'não trocou');
  for (const velho of [b, j]) falha('cena', !velho.group.parent, 'corpo antigo ficou na cena');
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
  assert.ok(corpos().every((x) => arma(x) === 'arma-caixa'), 'montagem inicial deveria cair na caixa');
  for (let i = 0; i < 90; i++) g.update(1 / 60);
  await chega('mp5');
  g.dedicated = true; g._trocarArmasReserva?.();
  falha('dedicado', corpos().every((x) => arma(x) === 'arma-caixa'), 'servidor dedicado refez corpo');
  g.dedicated = false;
  let antes = corpos(), fim = 0;
  for (let i = 1; i <= 12; i++) {
    g.update(1 / 60);
    const agora = corpos(), n = agora.filter((x, k) => x !== antes[k]).length;
    falha('por quadro', n <= 1, `quadro ${i}: ${n} corpos refeitos`);
    antes = agora; if (!fim && agora.every((x) => arma(x) === 'arma-glb')) fim = i;
  }
  falha('por quadro', fim === 5, `5 corpos trocados em ${fim} quadros`);
}

const reprovas = [];
let medidas = 0;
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
console.log('ARMA-CAIXA-3P VERDE');
process.exit(0);
