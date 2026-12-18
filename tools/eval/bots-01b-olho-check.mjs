/* BOTS-01b — o bot enxerga/golpeia o JOGADOR ou a CÂMERA dele?

   Em 3ª pessoa a câmera fica atrás e acima do jogador (boom de `_updatePlayerTPCamera`).
   Toda pergunta de bot que tome `camera.position` como "olho do jogador" muda de resposta
   só por trocar a vista — o que não pode: a vista é do jogador, o corpo é o mesmo. Esta
   régua prende dois efeitos que o jogador sente, no harness, com geometria plantada:

     A  — jogador AGACHADO (olho 1,10 m) 0,5 m atrás de um muro de 1,20 m; bot de pé a 10 m
          de frente. O olho real está escondido; a câmera de 3ª pessoa (≈1,28 m, 1,7 m
          atrás) passa por cima. Vermelho se o bot ADQUIRE o jogador (b.target) em qualquer vista.
     A0 — mesmo lugar sem o muro: o bot tem que adquirir nas duas vistas (prova que a cena
          é visível e que A mede o muro, não um bot cego).
     B  — bot de FACA a 1,4 m, de frente, jogador de pé. O alcance é 2,4 m; a câmera de 3ª
          pessoa fica a ~3,1 m do olho do bot. Vermelho se não sai dano em alguma vista.

   Mapa Escadão (sem índice espacial: `_losClear` varre `world.occluders`, onde o muro entra).
   O local é o primeiro nó térreo com chão plano e linha de visão livre no corredor inteiro.
   Bot e jogador ficam presos à posição (restaurada a cada tick); o resto é código do jogo.

   Uso: node tools/eval/bots-01b-olho-check.mjs [--seed=12345]
*/
import { THREE, Game, bootGame, initTextures } from './harness.mjs';
import { sense } from '../../public/js/botbrain/sense.js';
import { OperacaoFlavio } from '../../public/js/mode_operacao_flavio.js';
import { alturaDoOlho } from '../../public/js/hitboxes.js';

const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
if (MUT && MUT !== 'camera') throw Error(`mutante desconhecido: ${MUT}`);
if (MUT === 'camera') Game.prototype._olhoAlvo = function (e) {
  return e.isPlayer ? this.camera.position.clone() : this._botEye(e);
};

const SEED = Number((process.argv.find((a) => a.startsWith('--seed=')) || '').split('=')[1] || 12345);
const MAPA = 'escadao';
const DT = 1 / 60;
const textures = initTextures();

function preparar(g) {
  if (g.world.rayOccluded) throw Error(`${MAPA} usa rayOccluded: o muro plantado não seria visto`);
  for (let k = 0; k < 900 && g.state !== 'live'; k++) g.update(DT);
  const bot = g.bots.find((b) => b.team !== g.player.team);
  for (const b of g.bots) if (b !== bot) { b.alive = false; b.respawnAt = Infinity; b.pos.set(0, -300, 0); }
  return bot;
}

/* Primeiro nó térreo com 10 m à frente e 2,5 m atrás planos e sem occluder em 3 alturas. */
function acharCorredor(g) {
  const W = g.world, N = W.waypoints.nodes, v = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const n of N) {
    if ((n.y || 0) > 0.1) continue;
    const y0 = W.groundHeightAt(n.x, n.z, 0.5);
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, u = { x: Math.sin(a), z: Math.cos(a) };
      let plano = true;
      for (let s = -2.5; s <= 10.01 && plano; s += 0.5)
        plano = Math.abs(W.groundHeightAt(n.x + u.x * s, n.z + u.z * s, 0.5) - y0) < 0.03;
      if (!plano) continue;
      const livre = [0.6, 1.1, 1.5].every((h) => g._losClear(v(n.x + u.x * 10, y0 + 1.5, n.z + u.z * 10), v(n.x - u.x * 2.5, y0 + h, n.z - u.z * 2.5)));
      if (livre) return { P: v(n.x, y0, n.z), u };
    }
  }
  return null;
}

function plantarMuro(g, P, u) {
  const muro = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 0.1), new THREE.MeshBasicMaterial());
  muro.position.set(P.x + u.x * 0.5, P.y + 0.6, P.z + u.z * 0.5);
  muro.rotation.y = Math.atan2(u.x, u.z);
  muro.updateMatrixWorld(true);
  g.world.occluders.push(muro);
}

function rodar(camView, caso, camera = '') {
  const g = bootGame(MAPA, { textures, bots: 1, seed: SEED, settings: { camView } });
  try {
    const bot = preparar(g);
    if (camera) {
      const original = g._updatePlayerTPCamera.bind(g);
      g._updatePlayerTPCamera = (...args) => {
        original(...args);
        g.camera.position.y = g.player.pos.y + alturaDoOlho(g.player.crouchF) + (camera === 'alta' ? 4 : -4);
      };
    }
    const lugar = acharCorredor(g);
    if (!lugar) throw Error('sem corredor plano e livre');
    const { P, u } = lugar, p = g.player;
    if (caso === 'A') plantarMuro(g, P, u);
    const dist = caso === 'B' ? 1.4 : 10;
    const B = new THREE.Vector3(P.x + u.x * dist, P.y, P.z + u.z * dist);
    const yawJogador = Math.atan2(-u.x, -u.z);   // câmera: frente = (−sin, −cos)
    const yawBot = Math.atan2(-u.x, -u.z);       // bot: frente = (sin, cos) → aponta para P
    if (caso === 'B') bot.weapon = 'knife';
    else bot.weapon = 'ak';
    g.keys.ControlLeft = caso !== 'B';
    p.hp = 1e9; p.alive = true; p.protUntil = 0;
    bot.hp = 1e9; bot.protUntil = 0; bot.target = null;
    const fixar = () => {
      p.pos.set(P.x, P.y, P.z); p.yaw = yawJogador; p.pitch = 0;
      bot.pos.copy(B);
    };
    // Aquecimento: o jogador termina de agachar antes de o bot poder pensar.
    for (let k = 0; k < 40; k++) { fixar(); bot.yaw = yawBot; bot.think = 1; bot.target = null; g.update(DT); }
    const hp0 = p.hp;
    let alvo = 0, olhoReal = 0, cam = 0;
    for (let k = 0; k < 180; k++) {
      fixar(); if (!bot.target) bot.yaw = yawBot;
      g.update(DT);
      if (bot.target === p) alvo++;
      olhoReal = p.pos.y + alturaDoOlho(p.crouchF || 0); cam = g.camera.position.y;
    }
    const raw = sense(g, bot, g._botEye(bot), null, g.time);
    const vip = Object.create(OperacaoFlavio.prototype);
    vip.game = g; vip.vip = bot;
    const vipVe = vip._vipTemLos(p);
    g._botBrain = { decideFromState: () => ({ moveFwd: 0, moveStrafe: 0, dyaw: 0, fire: 0, crouch: 0 }) };
    g.botBrainMix = 1;
    bot._nn = null; bot._nnMem = null; bot._nnThink = 0;
    bot.mesh.isGLB = true;
    bot.mesh.ctrl = { setCrouch() {}, update() {} };
    g._updateBotNN(bot, DT);
    const hd = Math.hypot(p.pos.x - bot.pos.x, p.pos.z - bot.pos.z) || 1;
    const teto = 15 * Math.PI / 180;
    const pitch = caso === 'A' ? 0 : Math.max(-teto, Math.min(teto, Math.atan2(olhoReal - g._botEye(bot).y, hd)));
    const nnOk = bot.target === (caso === 'A' ? null : p) && Math.abs(bot.mesh.ctrl.aimPitch - pitch) < 1e-10;
    return { alvo, dano: hp0 - p.hp, crouchF: p.crouchF, olhoReal, cam, P, u, senseVe: raw.enemyVisible, vipVe, nnOk };
  } finally { g.dispose(); }
}

const v2 = (x) => x.toFixed(2);
let falhas = 0;
const cobrar = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) falhas++; };
console.log(`BOTS-01b olho do jogador · seed ${SEED} · mapa ${MAPA}`);
for (const cam of ['first', 'third']) {
  const a0 = rodar(cam, 'A0');
  cobrar(a0.alvo > 0, `A0 ${cam}: sem muro o bot adquire o jogador agachado — ${a0.alvo}/180 ticks com alvo`
    + ` (P ${v2(a0.P.x)},${v2(a0.P.z)} rumo ${v2(a0.u.x)},${v2(a0.u.z)})`);
  const a = rodar(cam, 'A');
  cobrar(a.alvo === 0, `A  ${cam}: muro 1,20 m a 0,5 m, jogador agachado (crouchF ${v2(a.crouchF)}, olho ${v2(a.olhoReal)} m, câmera ${v2(a.cam)} m)`
    + ` — ${a.alvo}/180 ticks com o jogador como alvo`);
  const b = rodar(cam, 'B');
  cobrar(b.dano > 0, `B  ${cam}: faca a 1,4 m de frente — dano no jogador ${b.dano.toFixed(0)} em 3 s`);
}
for (const camera of ['alta', 'baixa']) {
  for (const caso of ['A0', 'A', 'B']) {
    const r = rodar('third', caso, camera), visivel = caso !== 'A';
    cobrar(visivel ? r.alvo > 0 : r.alvo === 0, `${caso} third-${camera}: aquisição pelo corpo — ${r.alvo}/180 ticks`);
    cobrar(r.senseVe === visivel, `S ${caso} third-${camera}: sense LOS físico — ${r.senseVe}`);
    cobrar(r.vipVe === visivel, `V ${caso} third-${camera}: VIP LOS físico — ${r.vipVe}`);
    cobrar(r.nnOk, `N ${caso} third-${camera}: NN adquire e mira pelo olho físico — ${r.nnOk}`);
    if (caso === 'B') cobrar(r.dano > 0, `B third-${camera}: faca pelo corpo — dano ${r.dano}`);
  }
}
{
  const p = { isPlayer: true, pos: new THREE.Vector3(2, 0, 0), team: 'E', alive: true };
  const b = { pos: new THREE.Vector3(), team: 'B', alive: true };
  const cam = new THREE.Vector3(2, 4, 0), olhoBot = new THREE.Vector3(0, 1.5, 0), olhos = [];
  const stub = { camera: { position: cam }, _botEye: () => olhoBot, _enemyOf: () => [p],
    _losClear: (a, c) => { olhos.push([a, c]); return true; }, combatants: [p, b],
    ray: new THREE.Raycaster(), world: { occluders: [] } };
  cobrar(sense(stub, b, olhoBot, null, 0).enemyVisible && olhos[0][1] === cam,
    'F sense: stub sem helper preserva câmera e olho do bot');
  stub._enemyOf = () => [b];
  cobrar(sense(stub, p, cam, null, 0).enemyVisible && olhos[1][1] === olhoBot,
    'F sense: alvo bot no stub preserva _botEye');
  const vip = Object.create(OperacaoFlavio.prototype);
  vip.game = stub; vip.vip = b;
  cobrar(vip._vipTemLos(p) && olhos[2][0] === b.pos && olhos[2][1] === p.pos,
    'F VIP: stub sem helper usa posições físicas');
}
if (falhas) { console.error(`BOTS-01b FALHA: ${falhas}`); process.exitCode = 1; }
else console.log('BOTS-01b OK');
