/* BOTS-01 — o bot olha (ou atira) pro céu?

   Régua focal no harness Node, semente e rota FIXAS. Mede por bot e por tick:
   estado da IA, alvo (id/posição), yaw, pitch de mira que o JOGO escreve no corpo
   (`ctrl.aimPitch`, game.js `_updateBot`/`_updateBotNN`) e a direção de cada tiro
   (`_dispararBot`). Amostras diagnósticas limitadas viram JSONL em --log; o placar mede todos os ticks.

   CORPO DE BOT COMO EM PRODUÇÃO. No browser o bot é GLB e o ramo `isGLB` é quem calcula o
   pitch da cabeça e quem deixa o bot agachar (`_posturaBot`: crouchF só com isGLB). O
   harness não carrega GLB, então cada bot recebe um controlador mínimo (`ctrlMedidor`) que
   só GUARDA o que o jogo escreve. Nenhuma linha de IA é trocada.

   LIMIAR DE "CÉU" — vem da geometria, não de gosto:
     hd  = distância horizontal bot→alvo; Δh = olho REAL do alvo − olho do bot
           (bot: `_botEye`; jogador: pé + `alturaDoOlho(crouchF)`, a mesma conta do
           `_miraTiroBot`, que é onde o dano do jogador é resolvido).
     θgeo  = atan2(Δh, hd)            — olho no olho.
     θtopo = atan2(Δh + 0,30 m, hd)   — topo plausível: a mira pode estar em qualquer
           ponto da faixa cabeça/pescoço do alvo (±0,30 m em torno do olho; a caixa de
           cabeça mais alta do elenco fica abaixo disso, hitboxes.js).
     MIRA 'céu'  = aimPitch > min(15°, θtopo) + 0,5°  com alvo (15° = BOT_AIM_PITCH, o
                   teto do próprio jogo; 0,5° é folga numérica); sem alvo, aimPitch > 0,5°
                   (o jogo manda 0 = horizonte).
     TIRO 'céu'  = pitch do tiro > θtopo(origem do tiro) + 0,8·aimErr + 0,5°
                   (0,8·aimErr é o maior desvio vertical sorteável: oy = gauss∈[-1,1]·0,8·aimErr).
   Controle geométrico: um par de bots com desnível real (laje/escada, |Δy| ≥ 2 m) tem que
   mirar para CIMA quem está embaixo e para BAIXO quem está em cima, ambos sem 'céu'.

   Cenários por mapa (Lajes = telhado 3,1 m; Escadão = degraus até 7,6 m):
     · controle   — par de bots com desnível, resto fora de jogo.
     · first      — partida 6×6, jogador invulnerável na rota fixa (spawn → nó mais alto →
                    nó térreo mais longe → volta), 1ª pessoa, olhando para o inimigo mais
                    próximo à vista (como um jogador olha).
     · third      — idêntico ao first com câmera de 3ª pessoa. Única diferença.

   ACHADO (seed 12345, antes da correção): só `third` acendia, 100% com alvo = jogador —
   a cabeça do bot mirava `camera.position` (boom de 3ª pessoa, até 1,27 m acima do olho),
   até 9,3° acima da geometria e encostando no teto de 15°. A correção (`Game._olhoAlvo`)
   usa o olho real do jogador; régua irmã: tools/eval/bots-01b-olho-check.mjs.

   Uso: node tools/eval/bots-01-ceu-check.mjs [--seed=12345] [--segundos=60] [--log=/tmp/bots-01-ceu]
*/
import fs from 'node:fs';
import path from 'node:path';
import { THREE, Game, bootGame, initTextures } from './harness.mjs';
import { alturaDoOlho } from '../../public/js/hitboxes.js';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const MUT = arg('mutante', '');
if (MUT && MUT !== 'camera') throw Error(`mutante desconhecido: ${MUT}`);
if (MUT === 'camera') Game.prototype._olhoAlvo = function (e) {
  return e.isPlayer ? this.camera.position.clone() : this._botEye(e);
};
const SEED = Number(arg('seed', '12345'));
const SEGUNDOS = Number(arg('segundos', '60'));
const LOGDIR = arg('log', '/tmp/bots-01-ceu');
const MAPAS = ['lajes', 'escadao'];
const DT = 1 / 60;
const DEG = 180 / Math.PI;
const TETO = 15 / DEG;            // BOT_AIM_PITCH (game.js)
const FAIXA_CABECA = 0.30;
const FOLGA = 0.5 / DEG;
fs.mkdirSync(LOGDIR, { recursive: true });
const textures = initTextures();

/* Guarda o pitch E a geometria no INSTANTE em que o jogo escreve: medir depois do tick
   inteiro misturava o alvo já atualizado (bots vêm depois na ordem) com a mira antiga. */
function ctrlMedidor(g, b) {
  const nada = () => {};
  return {
    __medidor: true, lod: 0, headBone: null, model: null, emoteAtual: null, _aim: NaN, snap: null,
    get aimPitch() { return this._aim; },
    set aimPitch(v) {
      this._aim = v;
      const e = b.target;
      this.snap = { eye: g._botEye(b), alvo: e || null, te: e ? olhoReal(g, e) : null,
        cam: e?.isPlayer ? g.camera.position.clone() : null };
    },
    zerar() { this._aim = NaN; this.snap = null; },
    update: nada, die: nada, revive: nada, setCrouch: nada, setAr: nada, setMantle: nada, shoot: nada,
    reload: nada, cancelReload: nada, ceremony: nada, draw: nada, grenade: nada, pararEmote: nada,
  };
}
function vestirMedidor(g) {
  for (const b of g.bots) if (!b.mesh.ctrl?.__medidor) { b.mesh.isGLB = true; b.mesh.ctrl = ctrlMedidor(g, b); }
}
const idBot = (g, e) => (e?.isPlayer ? 'jogador' : e ? `${g.bots.indexOf(e)}:${e.def?.id || '?'}` : null);
function olhoReal(g, e) {
  return e.isPlayer ? new THREE.Vector3(e.pos.x, e.pos.y + alturaDoOlho(e.crouchF || 0), e.pos.z) : g._botEye(e);
}
function estado(g, b) {
  if (b._nn) return 'nn';
  if (!b.target) return 'roam';
  if (b._losLost) return 'perdido';
  if (g.time < (b.reactAt || 0)) return 'reacao';
  if (g.time < (b.focusUntil || 0)) return 'foco';
  return 'combate';
}
const r2 = (v) => Math.round(v * 100) / 100;
const v3 = (v) => [r2(v.x), r2(v.y), r2(v.z)];

/* Tiro: o único funil de bala dos dois cérebros (roteiro e NN) é `_dispararBot`. */
function grampearTiros(g, tiros) {
  const original = g._dispararBot.bind(g);
  g._dispararBot = (b, from, dir, ...resto) => {
    tiros.push({ b, from: from.clone(), dir: dir.clone(), alvo: b.target, aimErr: b._nn ? 0.02 + 0.03 / Math.max(0.4, b.skill || 1) : (b.aimErr || 0) });
    return original(b, from, dir, ...resto);
  };
}

function novoPlacar() { return { porEstado: {}, ceuMira: [], ceuTiro: [], acima: 0, abaixo: 0, acimaOk: 0, abaixoOk: 0, tiros: 0, maxPitch: -Infinity, alvoJogador: 0, refCam: [], ceuPorAlvo: { jogador: 0, bot: 0, nenhum: 0 } }; }
function conta(pl, st, campo) { (pl.porEstado[st] ||= { ticks: 0, ceuMira: 0, tiros: 0, ceuTiro: 0 })[campo]++; }
const clampTeto = (a) => Math.max(-TETO, Math.min(TETO, a));

/* Uma amostra por bot vivo cujo pitch o jogo escreveu NESTE tick (NaN = ramo não rodou). */
function medirTick(g, tick, pl, tiros, log, cenario) {
  for (let i = 0; i < g.bots.length; i++) {
    const b = g.bots[i];
    const aim = b.mesh.ctrl?.aimPitch, snap = b.mesh.ctrl?.snap;
    if (!b.alive || !Number.isFinite(aim) || !snap) continue;
    const st = estado(g, b), e = snap.alvo;
    conta(pl, st, 'ticks');
    pl.maxPitch = Math.max(pl.maxPitch, aim);
    const eye = snap.eye;
    let geo = 0, topo = 0, hd = null, dH = null, refY = null;
    if (e) {
      const te = snap.te;
      hd = Math.hypot(te.x - eye.x, te.z - eye.z) || 1;
      dH = te.y - eye.y;
      geo = Math.atan2(dH, hd); topo = Math.atan2(dH + FAIXA_CABECA, hd);
      if (e.isPlayer) { pl.alvoJogador++; refY = snap.cam.y - te.y; }
    }
    // Teto do jogo dos dois lados: abaixo de −15° o clamp deixa a mira MENOS inclinada que a
    // geometria, o que não é céu.
    const limite = e ? clampTeto(topo) + FOLGA : FOLGA;
    const ceu = aim > limite;
    const excesso = aim - clampTeto(geo);
    if (e && dH > 1) { pl.acima++; if (!ceu && aim > 0) pl.acimaOk++; }
    if (e && dH < -1) { pl.abaixo++; if (!ceu && aim < 0) pl.abaixoOk++; }
    const amostra = { cenario, tick, bot: idBot(g, b), team: b.team, estado: st, pos: v3(b.pos), yaw: r2(b.yaw * DEG),
      pitch: r2(aim * DEG), alvo: idBot(g, e), alvoPos: e ? v3(e.pos) : null, hd: hd && r2(hd), dH: dH && r2(dH),
      geo: r2(geo * DEG), limite: r2(limite * DEG), excesso: r2(excesso * DEG), refCamMenosOlho: refY && r2(refY), ceu };
    if (ceu) {
      conta(pl, st, 'ceuMira'); pl.ceuMira.push(amostra);
      pl.ceuPorAlvo[e?.isPlayer ? 'jogador' : e ? 'bot' : 'nenhum']++;
    }
    if (refY !== null) pl.refCam.push(refY);
    if (log.length < 20 && (ceu || tick % 600 === 0)) log.push(JSON.stringify(amostra));
  }
  for (const s of tiros) {
    const b = s.b, e = s.alvo, st = estado(g, b);
    pl.tiros++; conta(pl, st, 'tiros');
    const pitch = Math.asin(Math.max(-1, Math.min(1, s.dir.y)));
    let limite = Infinity, geo = null;
    if (e) {
      const te = olhoReal(g, e), hd = Math.hypot(te.x - s.from.x, te.z - s.from.z) || 1;
      geo = Math.atan2(te.y - s.from.y, hd);
      limite = Math.atan2(te.y + FAIXA_CABECA - s.from.y, hd) + 0.8 * s.aimErr + FOLGA;
    }
    const ceu = pitch > limite;
    const amostra = { cenario, tick, tiro: true, bot: idBot(g, b), estado: st, alvo: idBot(g, e), de: v3(s.from),
      dir: [r2(s.dir.x), r2(s.dir.y), r2(s.dir.z)], pitch: r2(pitch * DEG), geo: geo === null ? null : r2(geo * DEG),
      limite: Number.isFinite(limite) ? r2(limite * DEG) : null, aimErr: r2(s.aimErr * DEG), ceu };
    if (ceu) { conta(pl, st, 'ceuTiro'); pl.ceuTiro.push(amostra); }
    if (log.length < 20) log.push(JSON.stringify(amostra));
  }
  tiros.length = 0;
}

/* ---------- rota fixa do jogador: nó do spawn → nó mais alto → nó mais longe → volta ---------- */
function rotaFixa(g) {
  const W = g.world, N = W.waypoints.nodes, p = g.player;
  const ini = W.nearestWaypoint(p.pos.x, p.pos.z, p.pos.y);
  let alto = 0; for (let i = 1; i < N.length; i++) if ((N[i].y || 0) > (N[alto].y || 0)) alto = i;
  let longe = ini, dl = -1;
  for (let i = 0; i < N.length; i++) { const d = Math.hypot(N[i].x - N[ini].x, N[i].z - N[ini].z); if ((N[i].y || 0) < 0.3 && d > dl) { dl = d; longe = i; } }
  const pontos = [];
  for (const [a, c] of [[ini, alto], [alto, longe], [longe, ini]]) {
    const cam = W.findPath(a, c) || [];
    for (const q of cam) { const n = typeof q === 'number' ? N[q] : q; pontos.push({ x: n.x, y: n.y || 0, z: n.z }); }
  }
  return pontos;
}
function andarRota(g, rota, estadoRota, dt) {
  const p = g.player;
  if (rota.length < 2) return { dx: 0, dz: -1 };
  let restante = 3.5 * dt;
  while (restante > 0) {
    const a = rota[estadoRota.i % rota.length], c = rota[(estadoRota.i + 1) % rota.length];
    const seg = Math.hypot(c.x - a.x, c.z - a.z, c.y - a.y);
    if (seg < 1e-3) { estadoRota.i++; estadoRota.t = 0; continue; }
    const falta = seg * (1 - estadoRota.t);
    if (restante >= falta) { restante -= falta; estadoRota.i++; estadoRota.t = 0; }
    else { estadoRota.t += restante / seg; restante = 0; }
  }
  const a = rota[estadoRota.i % rota.length], c = rota[(estadoRota.i + 1) % rota.length], t = estadoRota.t;
  const x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t, yRef = a.y + (c.y - a.y) * t;
  p.pos.set(x, g.world.groundHeightAt(x, z, yRef + 0.5), z);
  p.vel?.set?.(0, 0, 0);
  return { dx: c.x - a.x, dz: c.z - a.z };
}
/* O jogador OLHA para o inimigo mais próximo à vista; sem ninguém, para onde anda. */
function olharJogador(g, rumo) {
  const p = g.player, eye = olhoReal(g, p);
  let best = null, bd = 45;
  for (const b of g.bots) {
    if (!b.alive || b.team === p.team) continue;
    const d = b.pos.distanceTo(p.pos);
    if (d < bd && g._losClear(eye, g._botEye(b))) { bd = d; best = b; }
  }
  if (best) {
    const t = g._botEye(best), dx = t.x - eye.x, dz = t.z - eye.z;
    p.yaw = Math.atan2(-dx, -dz);
    p.pitch = Math.max(-1.45, Math.min(1.45, Math.atan2(t.y - 0.3 - eye.y, Math.hypot(dx, dz))));
  } else { p.yaw = Math.atan2(-rumo.dx, -rumo.dz); p.pitch = 0; }
}

function partida(mapa, camView) {
  const cenario = `${mapa}/${camView}`;
  const g = bootGame(mapa, { textures, bots: 6, seed: SEED, settings: { camView } });
  try {
    vestirMedidor(g);
    const pl = novoPlacar(), tiros = [], log = [];
    grampearTiros(g, tiros);
    const p = g.player; p.hp = 1e9; p.alive = true;
    const rota = rotaFixa(g), er = { i: 0, t: 0 };
    let live = 0;
    for (let tick = 0; tick < Math.round(SEGUNDOS / DT); tick++) {
      vestirMedidor(g);
      for (const b of g.bots) b.mesh.ctrl.zerar();
      if (p.alive) { const rumo = andarRota(g, rota, er, DT); olharJogador(g, rumo); p.hp = 1e9; }
      g.update(DT);
      if (g.state === 'live') live++;
      medirTick(g, tick, pl, tiros, log, cenario);
    }
    fs.writeFileSync(path.join(LOGDIR, `${mapa}-${camView}.jsonl`), log.join('\n') + '\n');
    return { cenario, pl, live, rota: rota.length };
  } finally { g.dispose(); }
}

/* ---------- controle geométrico: par com desnível real e linha de visão ---------- */
function controle(mapa) {
  const cenario = `${mapa}/controle`;
  const g = bootGame(mapa, { textures, bots: 6, seed: SEED });
  try {
    vestirMedidor(g);
    // O round abre com congelamento de compra: a IA só mira com `state === 'live'`.
    for (let k = 0; k < 900 && g.state !== 'live'; k++) g.update(DT);
    const W = g.world, N = W.waypoints.nodes;
    let par = null;
    for (let i = 0; i < N.length && !par; i++) for (let j = 0; j < N.length; j++) {
      const lo = N[i], hi = N[j], dy = (hi.y || 0) - (lo.y || 0), hd = Math.hypot(hi.x - lo.x, hi.z - lo.z);
      if (dy < 2 || hd < 5 || hd > 15) continue;
      const a = new THREE.Vector3(lo.x, (lo.y || 0) + 1.5, lo.z), c = new THREE.Vector3(hi.x, (hi.y || 0) + 1.5, hi.z);
      if (g._losClear(a, c) && g._losClear(c, a)) { par = [i, j]; break; }
    }
    if (!par) return { cenario, erro: 'sem par com desnível ≥ 2 m e visão' };
    const baixo = g.bots.find((b) => b.team === 'E'), alto = g.bots.find((b) => b.team === 'B');
    for (const b of g.bots) if (b !== baixo && b !== alto) { b.alive = false; b.respawnAt = Infinity; b.pos.set(0, -300, 0); }
    g.player.pos.set(0, -400, 0); g.player.hp = 1e9; g.player.alive = true;
    const [nl, nh] = par.map((k) => N[k]);
    baixo.pos.set(nl.x, nl.y || 0, nl.z); alto.pos.set(nh.x, nh.y || 0, nh.z);
    baixo.yaw = Math.atan2(nh.x - nl.x, nh.z - nl.z); alto.yaw = baixo.yaw + Math.PI;
    for (const b of [baixo, alto]) { b.hp = 1e9; b.protUntil = 0; b.think = 0; b.target = null; }
    const pl = novoPlacar(), tiros = [], log = [];
    grampearTiros(g, tiros);
    const pitches = { baixo: [], alto: [] };
    for (let tick = 0; tick < 90; tick++) {
      for (const b of g.bots) b.mesh.ctrl.zerar();
      baixo.hp = alto.hp = 1e9;
      g.update(DT);
      medirTick(g, tick, pl, tiros, log, cenario);
      const sb = baixo.mesh.ctrl.snap, sa = alto.mesh.ctrl.snap;
      if (sb?.alvo === alto && Number.isFinite(baixo.mesh.ctrl.aimPitch)) pitches.baixo.push(baixo.mesh.ctrl.aimPitch);
      if (sa?.alvo === baixo && Number.isFinite(alto.mesh.ctrl.aimPitch)) pitches.alto.push(alto.mesh.ctrl.aimPitch);
    }
    fs.writeFileSync(path.join(LOGDIR, `${mapa}-controle.jsonl`), log.join('\n') + '\n');
    const med = (a) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN;
    const ok = pitches.baixo.length >= 20 && pitches.alto.length >= 20 && med(pitches.baixo) > 0 && med(pitches.alto) < 0
      && pl.ceuMira.length === 0 && pl.ceuTiro.length === 0;
    return { cenario, pl, ok, par, dy: (nh.y || 0) - (nl.y || 0), hd: Math.hypot(nh.x - nl.x, nh.z - nl.z),
      baixo: { n: pitches.baixo.length, med: med(pitches.baixo) }, alto: { n: pitches.alto.length, med: med(pitches.alto) } };
  } finally { g.dispose(); }
}

const fmt = (x) => (Number.isFinite(x) ? (x * DEG).toFixed(1) + '°' : '—');
function relatorio(r) {
  const pl = r.pl;
  const est = Object.entries(pl.porEstado).map(([k, v]) => `${k} ${v.ceuMira}/${v.ticks} mira · ${v.ceuTiro}/${v.tiros} tiro`).join(' | ');
  console.log(`  ${r.cenario}: céu mira ${pl.ceuMira.length} · céu tiro ${pl.ceuTiro.length} · tiros ${pl.tiros} · pitch máx ${fmt(pl.maxPitch)}`
    + ` · alvo acima ${pl.acimaOk}/${pl.acima} ok · abaixo ${pl.abaixoOk}/${pl.abaixo} ok · ticks c/ alvo jogador ${pl.alvoJogador}`);
  console.log(`      por estado (céu/ticks): ${est}`);
  if (pl.refCam.length) {
    const s = [...pl.refCam].sort((a, b) => a - b);
    console.log(`      referência do jogador usada pelo bot (camera.y − olho real): mediana ${s[s.length >> 1].toFixed(2)} m · máx ${s[s.length - 1].toFixed(2)} m`);
  }
  if (pl.ceuMira.length) {
    const ex = pl.ceuMira.reduce((m, a) => (a.excesso > m.excesso ? a : m));
    const exc = pl.ceuMira.map((a) => a.excesso).sort((a, b) => a - b);
    console.log(`      céu por alvo: jogador ${pl.ceuPorAlvo.jogador} · bot ${pl.ceuPorAlvo.bot} · sem alvo ${pl.ceuPorAlvo.nenhum}`
      + ` · excesso sobre a geometria: mediana ${exc[exc.length >> 1].toFixed(1)}° · máx ${exc[exc.length - 1].toFixed(1)}°`);
    console.log(`      exemplo (maior excesso): ${JSON.stringify(ex)}`);
  }
  if (pl.ceuTiro.length) console.log(`      exemplo tiro: ${JSON.stringify(pl.ceuTiro[0])}`);
}

console.log(`BOTS-01 céu · seed ${SEED} · ${SEGUNDOS} s · mapas ${MAPAS.join(', ')} · log ${LOGDIR}`);
let falhas = 0;
for (const mapa of MAPAS) {
  const c = controle(mapa);
  if (c.erro) { console.log(`✗ ${c.cenario}: ${c.erro}`); falhas++; }
  else {
    console.log(`${c.ok ? '✓' : '✗'} ${c.cenario}: par nós ${c.par.join('→')} Δy ${c.dy.toFixed(2)} m hd ${c.hd.toFixed(1)} m`
      + ` · embaixo mira ${fmt(c.baixo.med)} (${c.baixo.n} ticks) · em cima mira ${fmt(c.alto.med)} (${c.alto.n} ticks)`);
    relatorio(c);
    if (!c.ok) falhas++;
  }
  for (const cam of ['first', 'third']) {
    const r = partida(mapa, cam);
    // Em `third` o defeito só aparece com o JOGADOR como alvo: sem cobertura não há medida.
    const cobertura = cam !== 'third' || r.pl.alvoJogador >= 20;
    const ok = r.pl.ceuMira.length === 0 && r.pl.ceuTiro.length === 0 && cobertura;
    console.log(`${ok ? '✓' : '✗'} ${r.cenario}: ${r.live} ticks live · rota ${r.rota} pontos`
      + (cam === 'third' ? ` · ticks c/ alvo jogador ${r.pl.alvoJogador} (mín 20)` : ''));
    relatorio(r);
    if (!ok) falhas++;
  }
}
if (falhas) { console.error(`BOTS-01 CÉU FALHA: ${falhas} cenário(s)`); process.exitCode = 1; }
else console.log('BOTS-01 CÉU OK');
