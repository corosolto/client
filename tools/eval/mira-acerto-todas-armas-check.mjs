#!/usr/bin/env node
/* Erro entre o retículo exibido e o raio real do tiro, por arma e condição.
   Sem --gate mede e lista, não reprova. --gate=luneta-3p reprova (sai 1) quando o centro da
   luneta e o eixo do 1º tiro divergem, só nas armas com luneta e só no desvio sistemático.
   Procedência do limiar (esta régua, praca_poderes, 1440×960, seed 20261129, 29/11/2026):
   1ª pessoa com luneta = 0,0000° em 144 de 144 células (8 armas × 6 movimentos × 3 distâncias);
   3ª pessoa/ombro com luneta = 1,03°–1,66° (até 148,2 cm a 50 m). A única folga que a 1ª pessoa
   deixa é o arredondamento de 4 casas da tabela, então a margem é 0,001° (0,09 cm a 50 m).
   Mutação: --gate=luneta-3p --mutante=desvio-yaw --cams=first tem de sair 1.
   Engate: o tiro que sai no quadro em que a luneta engata (clique logo após engatar; gatilho já
   segurado nas automáticas) parte do olho e obedece ao mesmo teto angular. Procedência da folga
   de origem: a 1ª pessoa da mesma execução mede 0,0000 m em 13 de 13 células de engate; a margem
   é o arredondamento de 4 casas (0,0001 m). Antes do conserto: 1,7323 m (third), 0,9209 m (shoulder).
   O traçante é comparado pela distância ao olho: a 1ª pessoa mede 1,5000 m em 13 de 13 células
   (a direção varia ~2 cm com a fase do viewmodel, a distância não); no boom media 1,33 m e 1,21 m.
   Mutação: --gate=luneta-3p --mutante=origem-boom --cams=third tem de sair 1.
   Fora da 1ª pessoa o viewmodel não aparece em nenhum quadro do engate (antes da vista efetiva
   eram 0 quadros; com ela, 3 de 12) e escolher uma dança solta a luneta e devolve o corpo. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bootGame, initTextures, seedRandom, THREE } from './harness.mjs';
import { entradaCombatente } from '../../public/js/hitboxes.js';

const { WEAPONS, aberturaCone, perfilArma, vistaEfetiva } = await import('../../public/js/game.js');

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const opcao = (nome, padrao = '') => process.argv.find(a => a.startsWith(`--${nome}=`))?.slice(nome.length + 3) || padrao;
const lista = (nome, padrao) => (opcao(nome) ? opcao(nome).split(',') : padrao);

const MUTANTE = opcao('mutante');
const MUTANTE_GRAUS = Number(opcao('mutante-graus', '1'));
if (MUTANTE && !['desvio-yaw', 'origem-boom'].includes(MUTANTE)) throw new Error(`mutante desconhecido: ${MUTANTE}`);
const GATE = opcao('gate');
if (GATE && GATE !== 'luneta-3p') throw new Error(`gate desconhecido: ${GATE}`);
const GATE_MARGEM_GRAUS = 0.001;
const GATE_MARGEM_ORIGEM_M = 0.0001;
const N = Number(opcao('n', GATE ? '1' : '16'));
const SEED = Number(opcao('seed', '20261129'));
const MAPA = opcao('mapa', 'praca_poderes');
const [ASP_W, ASP_H] = opcao('aspecto', '3:2').split(':').map(Number);
const ARMAS = lista('armas', Object.keys(WEAPONS).filter(w => WEAPONS[w].mag && (!GATE || WEAPONS[w].scope)));
const CAMS = lista('cams', ['first', 'third', 'shoulder']);
const MIRAS = lista('miras', GATE ? ['mira'] : ['quadril', 'mira']);
const MOVS = lista('movs', ['parado', 'agachado', 'andando', 'correndo', 'strafe', 'pulo']);
const SAIDA = path.resolve(AQUI, 'out', opcao('out', `mira-acerto${GATE ? `-gate-${GATE}` : ''}${MUTANTE ? `-mutante-${MUTANTE}` : ''}.json`));
const BASE_JSON = path.resolve(AQUI, 'out', opcao('base', 'mira-acerto.json'));

const DT = 1 / 60;
const DISTANCIAS = [10, 25, 50];
const TORSO_RAIO = 0.225;
const TIROS_RAJADA = 5;
const TECLAS = {
  parado: [], agachado: ['ControlLeft'], andando: ['KeyW', 'ShiftLeft'],
  correndo: ['KeyW'], strafe: ['KeyD'], pulo: ['KeyW'],
};
const R2D = 180 / Math.PI;
const V3 = THREE.Vector3;

globalThis.innerHeight = 960;
globalThis.innerWidth = Math.round(960 * ASP_W / ASP_H);

const g = bootGame(MAPA, { textures: initTextures(), bots: 0, seed: SEED });
g.onResize();
g.state = 'live';
const p = g.player;
const cam = g.camera;
const ORIGEM = p.pos.clone();
const YAW0 = p.yaw;
const FRENTE = new V3(-Math.sin(YAW0), 0, -Math.cos(YAW0));
const DIREITA = new V3(Math.cos(YAW0), 0, -Math.sin(YAW0));

const paredes = {};
for (const D of DISTANCIAS) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  m.name = `MIRA03_PAREDE_${D}`;
  m.position.copy(ORIGEM).addScaledVector(FRENTE, D);
  m.lookAt(ORIGEM.x, m.position.y, ORIGEM.z);
  m.updateMatrixWorld(true);
  paredes[D] = m;
}
g.world.occluders = [paredes[DISTANCIAS.at(-1)]];
g.world.camBlockers = [];

const noPlano = (origem, dir, D) => {
  const t = (D - origem.clone().sub(ORIGEM).dot(FRENTE)) / dir.dot(FRENTE);
  return t > 0 ? origem.clone().addScaledVector(dir, t) : null;
};
const delta = (a, b) => ({ dx: a.clone().sub(b).dot(DIREITA), dy: a.y - b.y });
const modulo = d => Math.hypot(d.dx, d.dy);

function reticulo() {
  const cruz = g.el.crosshair.style;
  const luneta = g.el.scope.classList.contains('on');
  if (cruz.display === 'none' || cruz.visibility === 'hidden') {
    return luneta ? { x: 0, y: 0, tipo: 'luneta' } : { x: 0, y: 0, tipo: 'oculto' };
  }
  return { x: parseFloat(cruz.left) / 50 - 1, y: 1 - parseFloat(cruz.top) / 50, tipo: 'cruz' };
}

/* O retículo é fotografado no fim do quadro: é o que está na tela quando o gatilho é lido.
   Em 3ª pessoa a cruz depende da profundidade da cena, então cada distância tem a sua. */
let foto = null;
function fotografar() {
  cam.updateMatrixWorld(true);
  const camPos = cam.getWorldPosition(new V3());
  const cruz = g.el.crosshair.style;
  const visivel = cruz.display !== 'none' && cruz.visibility !== 'hidden';
  foto = { camPos, porD: {}, fov: cam.fov, cruzPx: visivel ? parseFloat(cruz['--ch']) : null };
  let unico = null;
  for (const D of DISTANCIAS) {
    if (g.camView !== 'first') {
      g.world.occluders = [paredes[D]];
      g._updateCrosshairParallax();
    } else if (unico) { foto.porD[D] = unico; continue; }
    const r = reticulo();
    unico = { tipo: r.tipo, dir: new V3(r.x, r.y, 0.5).unproject(cam).sub(camPos).normalize() };
    foto.porD[D] = unico;
  }
}

let raios = null;
const consultar = g._consultarTiro.bind(g);
g._consultarTiro = (atirador, origem, dir, wid) => {
  if (raios && atirador === p) raios.push({ origem: origem.clone(), dir: dir.clone(), olho: g._eyeWorld.clone() });
  return consultar(atirador, origem, dir, wid);
};
if (MUTANTE === 'desvio-yaw') {
  const hitscan = g._fireHitscan.bind(g);
  const eixoY = new V3(0, 1, 0);
  g._fireHitscan = (atirador, origem, dir, ...resto) =>
    hitscan(atirador, origem, atirador === p ? dir.clone().applyAxisAngle(eixoY, -MUTANTE_GRAUS / R2D) : dir, ...resto);
}

/* Refaz o defeito do engate: a câmera fica no boom até o quadro seguinte e a origem a segue. */
if (MUTANTE === 'origem-boom') {
  const engatar = g._scope.bind(g);
  g._scope = (on, silent) => {
    const pos = cam.position.clone(), giro = cam.quaternion.clone();
    engatar(on, silent);
    cam.position.copy(pos); cam.quaternion.copy(giro);
  };
  g._aimOrigin = out => (vistaEfetiva(p, g.camView) === 'first' ? cam.getWorldPosition(out) : out.copy(g._eyeWorld));
}
let tracos = null;
const origemTracer = g._origemTracerJogador.bind(g);
g._origemTracerJogador = (from, dir) => {
  const origem = origemTracer(from, dir);
  if (tracos) tracos.push(origem.clone().sub(g._eyeWorld));
  return origem;
};

let tiros = [];
let semSorteio = false;
const gatilho = g._tryShoot.bind(g);
g._tryShoot = (continuo) => {
  const antes = {
    foto, scoped: p.scoped, sp: Math.hypot(p.vel.x, p.vel.z), crouchF: p.crouchF,
    grounded: p.grounded, adsF: Math.min(1, Math.max(0, g._aimF || 0)), arma: p.weapon,
  };
  const sorteio = Math.random;
  if (semSorteio) Math.random = () => 0;
  raios = [];
  try { gatilho(continuo); } finally { Math.random = sorteio; }
  const disparo = raios;
  raios = null;
  if (disparo.length) tiros.push(medir(antes, disparo));
};

function medir(antes, disparo) {
  const W = WEAPONS[antes.arma];
  const cone = aberturaCone({ crouchF: antes.crouchF, sp: antes.sp, grounded: antes.grounded,
    adsF: antes.adsF, bloom: g.bloom, scoped: antes.scoped }, W);
  const tiro = {
    noAr: !antes.grounded, sp: antes.sp, coneMeioGraus: cone * 0.5 * R2D, porD: {}, cruzPx: antes.foto.cruzPx,
    dirs: disparo.map(r => r.dir),
    origemOlhoM: Math.max(...disparo.map(r => r.origem.distanceTo(r.olho))),
    conePx: Math.tan(cone * 0.5) / Math.tan(antes.foto.fov / 2 / R2D) * innerHeight / 2,
  };
  for (const D of DISTANCIAS) {
    const ret = antes.foto.porD[D];
    const alvo = noPlano(antes.foto.camPos, ret.dir, D);
    const pes = new V3(alvo.x, alvo.y - 0.775, alvo.z);
    const balas = disparo.map(r => {
      const ponto = noPlano(r.origem, r.dir, D);
      return {
        ...delta(ponto, alvo),
        graus: ponto.clone().sub(antes.foto.camPos).angleTo(ret.dir) * R2D,
        hitbox: entradaCombatente(r.origem, r.dir, pes, 0, null) !== null,
      };
    });
    tiro.porD[D] = { reticulo: ret.tipo, balas };
  }
  return tiro;
}

const media = v => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);
const arred = (x, c = 3) => Number(x.toFixed(c));

function quadro() {
  g.timeLeft = 1e6;
  g.update(DT, false);
  p.pos.x = ORIGEM.x; p.pos.z = ORIGEM.z;
  fotografar();
}

function preparar(arma, camView, seed) {
  seedRandom(seed);
  for (const k of Object.keys(g.keys)) g.keys[k] = false;
  g.mouseDown0 = false;
  p.alive = true; p.hp = 100;
  p.pos.copy(ORIGEM); p.vel.set(0, 0, 0); p.yaw = YAW0; p.pitch = 0;
  p.crouchF = 0; p.grounded = true; p.landDip = 0;
  if (p.weapon !== arma) g._switchWeapon(arma);
  if (p.weapon !== arma) throw new Error(`não consegui equipar ${arma}`);
  p.ammo[arma] = { mag: WEAPONS[arma].mag, res: WEAPONS[arma].reserve };
  p.nextShotAt = 0; p.drawUntil = 0; p.reloadUntil = 0; p.sprayI = 0; p.lastShotAt = -9;
  if (p._rec) Object.assign(p._rec, { y: 0, ty: 0, x: 0, tx: 0, sh: 0, last: -9 });
  g.bloom = 0; g._punchF = 0;
  g._scope(false, true);
  cam.fov = 70; cam.zoom = 1; cam.updateProjectionMatrix();
  g._fovFrom = undefined; g._tpAdsF = 0;
  if (g.camView !== camView) g.setCamView(camView);
  tiros = [];
}

function ensaio({ arma, camView, mira, mov, seed, modo = 'rajada', eixo = false }) {
  preparar(arma, camView, seed);
  semSorteio = eixo;
  const W = WEAPONS[arma];
  const quer = modo === 'transicao' ? 1 : (mov === 'pulo' || modo === 'deriva' ? 1 : TIROS_RAJADA);
  for (const k of TECLAS[mov]) g.keys[k] = true;
  if (mira === 'mira' && modo !== 'transicao') g._scope(true, true);
  for (let i = 0; i < 30; i++) quadro();
  if (mov === 'pulo') {
    g.keys.Space = true;
    for (let i = 0; i < 60 && p.grounded; i++) quadro();
    for (let i = 0; i < 6; i++) quadro();
  }
  if (modo === 'transicao') { g._scope(true, true); quadro(); quadro(); }
  const miraAntes = cam.getWorldDirection(new V3());
  const segura = perfilArma(arma).segurar;
  g.mouseDown0 = true;
  g._tryShoot();
  let chute = 0;
  const limite = Math.ceil((quer * W.rate + 2) / DT);
  for (let i = 0; i < limite && tiros.length < quer; i++) {
    if (mira === 'mira' && !p.scoped) g._scope(true, true);
    quadro();
    if (!segura && tiros.length < quer && g.time >= p.nextShotAt) g._tryShoot();
  }
  g.mouseDown0 = false;
  if (modo === 'deriva') {
    for (let i = 0; i < 120; i++) {
      quadro();
      chute = Math.max(chute, cam.getWorldDirection(new V3()).angleTo(miraAntes) * R2D);
    }
    return { tiros, chute, deriva: cam.getWorldDirection(new V3()).angleTo(miraAntes) * R2D };
  }
  if (tiros.length < quer) throw new Error(`${arma}/${camView}/${mira}/${mov}: ${tiros.length} de ${quer} tiros`);
  return { tiros };
}

/* Tiro no quadro do engate, sorteio zerado. 'clique' engata e dispara antes do quadro seguinte;
   'segurando' engata com o gatilho já preso e o disparo sai do auto-fire do quadro seguinte. */
const FORMAS_ENGATE = arma => (perfilArma(arma).segurar ? ['clique', 'segurando'] : ['clique']);
function ensaioEngate(arma, camView, forma) {
  preparar(arma, camView, SEED);
  semSorteio = true;
  for (let i = 0; i < 30; i++) quadro();
  tracos = [];
  g.mouseDown0 = true;
  if (forma === 'clique') { g._scope(true, true); g._tryShoot(); }
  else {
    p.nextShotAt = 0;
    g._scope(true, true);
    for (let i = 0; i < 6 && !tiros.length; i++) quadro();
  }
  g.mouseDown0 = false;
  const tiro = tiros[0] || null;
  quadro();
  const traco = tracos[0] || null;
  tracos = null;
  if (!tiro) return null;
  const row = { arma, cam: camView, forma, origemOlhoM: arred(tiro.origemOlhoM, 4),
    tracoOlho: traco ? traco.toArray().map(x => arred(x, 4)) : null, tracoOlhoM: traco ? arred(traco.length(), 4) : null, porD: {} };
  for (const D of DISTANCIAS) {
    const b = tiro.porD[D].balas[0];
    row.porD[D] = { reticulo: tiro.porD[D].reticulo, sistGraus: arred(b.graus, 4), sistCm: arred(modulo(b) * 100, 2) };
  }
  return row;
}

/* Um caractere por quadro: V = viewmodel desenhado. O 1º é o quadro assentado antes do engate. */
const QUADROS_ENGATE = 12;
function ensaioViewmodel(arma, camView) {
  preparar(arma, camView, SEED);
  for (let i = 0; i < 30; i++) quadro();
  let fita = g.vm.root.visible ? 'V' : '.';
  g._scope(true, true);
  for (let i = 0; i < QUADROS_ENGATE; i++) { quadro(); fita += g.vm.root.visible ? 'V' : '.'; }
  return { arma, cam: camView, fita, visiveis: fita.split('V').length - 1 };
}

/* O harness não monta o controlador do corpo; o dublê só guarda qual dança está tocando. */
function ensaioDanca(arma, camView, comLuneta) {
  preparar(arma, camView, SEED);
  g._ensurePlayerTP();
  const tp = g.playerTP, ctrl = tp.ctrl;
  let tocando = null;
  tp.ctrl = { emote: id => { tocando = id; }, emoteAtual: () => tocando, pararEmote: () => { tocando = null; }, update() {} };
  if (comLuneta === true) g._scope(true, true);
  for (let i = 0; i < 30; i++) quadro();
  g._emoteCamK = 0;
  g._emotePick('passinho');
  const scopedNoPick = p.scoped;
  // 'depois': a luneta engata com a dança já tocando (a ordem que o _emotePick não vê).
  if (comLuneta === 'depois') { for (let i = 0; i < 5; i++) quadro(); g._scope(true, true); }
  for (let i = 0; i < 90; i++) quadro();
  const row = { arma, cam: camView, luneta: comLuneta, dancando: g._emoteAtual, scopedNoPick, scoped: p.scoped,
    corpoVisivel: tp.group.visible, camOlhoM: arred(cam.getWorldPosition(new V3()).distanceTo(g._eyeWorld), 4) };
  g._emoteStop();
  tp.ctrl = ctrl;
  return row;
}

/* Fração de um disco uniforme (raio do cone, centro no desvio sistemático) que cai fora do torso. */
function fracaoFora(sist, raioCone, pellets) {
  if (raioCone < 1e-9) return modulo(sist) > TORSO_RAIO ? 1 : 0;
  const K = 900;
  let fora = 0;
  for (let i = 0; i < K; i++) {
    const r = raioCone * Math.sqrt((i + 0.5) / K), a = i * 2.399963229728653;
    if (Math.hypot(sist.dx + r * Math.cos(a), sist.dy + r * Math.sin(a)) > TORSO_RAIO) fora++;
  }
  return (fora / K) ** pellets;
}


function linha(chave, indice, amostrasEixo, amostras) {
  const pellets = WEAPONS[chave.arma].pellets || 1;
  const eixo = amostrasEixo[0];
  const cone = media(amostras.map(t => t.coneMeioGraus));
  const row = {
    ...chave, tiro: indice, n: amostras.length,
    noAr: arred(media(amostras.map(t => +t.noAr)), 2), velocidade: arred(media(amostras.map(t => t.sp)), 2),
    coneMeioGraus: arred(cone, 4), conePx: arred(media(amostras.map(t => t.conePx)), 1),
    cruzPx: amostras[0].cruzPx === null ? null : arred(media(amostras.map(t => t.cruzPx ?? 0)), 1), porD: {},
  };
  for (const D of DISTANCIAS) {
    const e = eixo.porD[D].balas[0];
    const porTiro = amostras.map(t => t.porD[D].balas);
    const cm = porTiro.map(bs => media(bs.map(modulo)) * 100);
    const graus = porTiro.map(bs => media(bs.map(b => b.graus)));
    row.porD[D] = {
      reticulo: eixo.porD[D].reticulo,
      sistGraus: arred(e.graus, 4), sistCm: arred(modulo(e) * 100, 2),
      sistDxCm: arred(e.dx * 100, 2), sistDyCm: arred(e.dy * 100, 2),
      mediaGraus: arred(media(graus), 4), maxGraus: arred(Math.max(...graus), 4),
      mediaCm: arred(media(cm), 1), maxCm: arred(Math.max(...cm), 1),
      raioConeCm: arred(D * Math.tan(cone / R2D) * 100, 1),
      erraTorsoMedido: arred(media(porTiro.map(bs => +bs.every(b => modulo(b) > TORSO_RAIO))), 3),
      erraHitboxMedido: arred(media(porTiro.map(bs => +bs.every(b => !b.hitbox))), 3),
      erraTorsoNominal: arred(fracaoFora(e, D * Math.tan(cone / R2D), pellets), 3),
    };
  }
  return row;
}

const linhas = [];
const engates = [];
const viewmodels = [];
const dancas = [];
const recuo = [];
let foraDoCone = 0;
let piorResiduo = 0;
function conferirCone(eixoTiros, amostras) {
  const e = eixoTiros[0].dirs[0];
  for (const serie of amostras) for (const dir of serie[0].dirs) {
    const residuo = dir.angleTo(e) * R2D;
    if (residuo > serie[0].coneMeioGraus + 1e-3) { foraDoCone++; piorResiduo = Math.max(piorResiduo, residuo - serie[0].coneMeioGraus); }
  }
}

const inicio = Date.now();
for (const arma of ARMAS) {
  for (const camView of CAMS) for (const mira of MIRAS) for (const mov of MOVS) {
    const chave = { arma, cam: camView, mira, mov, modo: 'rajada' };
    const eixo = ensaio({ arma, camView, mira, mov, seed: SEED, eixo: true }).tiros;
    const series = [];
    for (let s = 0; s < N; s++) series.push(ensaio({ arma, camView, mira, mov, seed: SEED + 1 + s }).tiros);
    conferirCone(eixo, series);
    for (const i of [0, TIROS_RAJADA - 1]) {
      if (!eixo[i]) continue;
      linhas.push(linha(chave, i + 1, [eixo[i]], series.map(t => t[i])));
    }
  }
  if (CAMS.includes('first') && MIRAS.includes('mira')) {
    const chave = { arma, cam: 'first', mira: 'mira+33ms', mov: 'parado', modo: 'transicao' };
    const arg = { arma, camView: 'first', mira: 'mira', mov: 'parado', modo: 'transicao' };
    const eixo = ensaio({ ...arg, seed: SEED, eixo: true }).tiros;
    const series = [];
    for (let s = 0; s < N; s++) series.push(ensaio({ ...arg, seed: SEED + 1 + s }).tiros);
    linhas.push(linha(chave, 1, [eixo[0]], series.map(t => t[0])));
  }
  if (CAMS.includes('first')) for (const mira of MIRAS) {
    const r = [];
    for (let s = 0; s < N; s++) r.push(ensaio({ arma, camView: 'first', mira, mov: 'parado', seed: SEED + 1 + s, modo: 'deriva' }));
    recuo.push({ arma, mira, chuteMaxGraus: arred(Math.max(...r.map(x => x.chute)), 3),
      derivaMediaGraus: arred(media(r.map(x => x.deriva)), 3), derivaMaxGraus: arred(Math.max(...r.map(x => x.deriva)), 3) });
  }
}
const CAMS_ENGATE = ['first', ...CAMS.filter(c => c !== 'first')];
for (const arma of ARMAS.filter(w => WEAPONS[w].scope)) for (const camView of CAMS_ENGATE) for (const forma of FORMAS_ENGATE(arma)) {
  const row = ensaioEngate(arma, camView, forma);
  if (row) engates.push(row);
}
for (const arma of ARMAS.filter(w => WEAPONS[w].scope)) {
  for (const camView of CAMS_ENGATE) viewmodels.push(ensaioViewmodel(arma, camView));
  for (const camView of CAMS_ENGATE.slice(1)) for (const comLuneta of [false, true, 'depois']) dancas.push(ensaioDanca(arma, camView, comLuneta));
}
g.dispose?.();

const primeiro = linhas.filter(l => l.tiro === 1);
const sistematicos = linhas.filter(l => DISTANCIAS.some(D => l.porD[D].sistCm >= 1))
  .map(l => ({ arma: l.arma, cam: l.cam, mira: l.mira, mov: l.mov, tiro: l.tiro, reticulo: l.porD[25].reticulo,
    ...Object.fromEntries(DISTANCIAS.map(D => [`cm${D}`, l.porD[D].sistCm])), graus25: l.porD[25].sistGraus }));
const errosPrimeiroTiro = [];
for (const l of primeiro) for (const D of DISTANCIAS) {
  const d = l.porD[D];
  if (d.erraTorsoNominal > 0 || d.erraTorsoMedido > 0) errosPrimeiroTiro.push({
    arma: l.arma, cam: l.cam, mira: l.mira, mov: l.mov, distancia: D, erraTorsoNominal: d.erraTorsoNominal,
    erraTorsoMedido: d.erraTorsoMedido, erraHitboxMedido: d.erraHitboxMedido, sistCm: d.sistCm, raioConeCm: d.raioConeCm,
    causa: d.sistCm > TORSO_RAIO * 100 ? 'sistematico' : 'cone',
  });
}
const sistMedioGraus = arred(media(primeiro.map(l => l.porD[25].sistGraus)), 4);
const resumo = {
  linhas: linhas.length, sistMedioGraus25: sistMedioGraus,
  sistMaxGraus25: arred(Math.max(...linhas.map(l => l.porD[25].sistGraus)), 4),
  raiosForaDoConeNominal: foraDoCone, piorExcessoGraus: arred(piorResiduo, 4),
};

/* Portão luneta-3p: 1ª pessoa presa ao valor medido; 3ª/ombro presos à 1ª pessoa da mesma execução.
   Célula esperada que não mediu luneta reprova: sem inventário a régua passaria por vacuidade. */
function portaoLuneta() {
  const falhas = [];
  const celulas = { first: [], fora: [] };
  for (const arma of ARMAS.filter(w => WEAPONS[w].scope)) for (const camView of CAMS) for (const mov of MOVS) {
    const l = primeiro.find(x => x.arma === arma && x.cam === camView && x.mira === 'mira' && x.mov === mov);
    for (const D of DISTANCIAS) {
      const d = l?.porD[D];
      if (!d || d.reticulo !== 'luneta') { falhas.push(`${arma}/${camView}/${mov}@${D} m: sem luneta medida (${d?.reticulo ?? 'linha ausente'})`); continue; }
      celulas[camView === 'first' ? 'first' : 'fora'].push({ id: `${arma}/${camView}/${mov}@${D} m`, graus: d.sistGraus, cm: d.sistCm });
    }
  }
  const pior = v => v.reduce((a, b) => (b.graus > a.graus ? b : a), { id: '—', graus: 0, cm: 0 });
  const pior1p = pior(celulas.first), piorFora = pior(celulas.fora);
  if (!celulas.first.length && !celulas.fora.length) falhas.push('nenhuma célula de luneta medida');
  const teto = pior1p.graus + GATE_MARGEM_GRAUS;
  const ruins1p = celulas.first.filter(c => c.graus > GATE_MARGEM_GRAUS);
  const ruinsFora = celulas.fora.filter(c => c.graus > teto);
  if (ruins1p.length) falhas.push(`1ª pessoa: ${ruins1p.length} de ${celulas.first.length} células acima de ${GATE_MARGEM_GRAUS}° — pior ${pior1p.id} ${pior1p.graus}° (${pior1p.cm} cm)`);
  if (ruinsFora.length) falhas.push(`3ª pessoa/ombro: ${ruinsFora.length} de ${celulas.fora.length} células acima de ${teto.toFixed(4)}° — pior ${piorFora.id} ${piorFora.graus}° (${piorFora.cm} cm)`);
  const engate = portaoEngate(teto, falhas);
  for (const v of viewmodels.filter(x => x.cam !== 'first' && x.visiveis)) falhas.push(`viewmodel ${v.arma}/${v.cam}: braços de 1ª pessoa em ${v.visiveis} de ${v.fita.length} quadros (${v.fita})`);
  for (const d of dancas.filter(x => x.luneta === 'depois'))
    if (d.dancando && d.scoped) falhas.push(`dança ${d.arma}/${d.cam}: luneta engatada no meio da dança (corpo ${d.corpoVisivel ? 'visível' : 'oculto'})`);
  for (const d of dancas.filter(x => x.luneta === true)) {
    const ref = dancas.find(x => x.arma === d.arma && x.cam === d.cam && !x.luneta);
    const id = `dança ${d.arma}/${d.cam}`;
    if (d.dancando !== 'passinho' || ref.dancando !== 'passinho') { falhas.push(`${id}: a dança não começou`); continue; }
    if (d.scoped) falhas.push(`${id}: a luneta continuou engatada`);
    if (!d.corpoVisivel) falhas.push(`${id}: corpo oculto durante a dança`);
    if (Math.abs(d.camOlhoM - ref.camOlhoM) > GATE_MARGEM_ORIGEM_M) falhas.push(`${id}: câmera a ${d.camOlhoM} m do olho; sem luneta fica a ${ref.camOlhoM} m`);
  }
  return { nome: GATE, margemGraus: GATE_MARGEM_GRAUS, celulas1p: celulas.first.length, celulasFora: celulas.fora.length,
    pior1p, piorFora, tetoForaGraus: arred(teto, 4), engate, falhas, verde: falhas.length === 0 };
}
/* Engate: a 1ª pessoa da mesma execução é a referência de origem e de traçante, célula a célula. */
function portaoEngate(tetoGraus, falhas) {
  const ref = new Map();
  let origem1p = 0, celulas = 0, piorOrigem = { id: '—', m: 0 }, piorGraus = { id: '—', graus: 0 }, piorTraco = { id: '—', m: 0 };
  for (const arma of ARMAS.filter(w => WEAPONS[w].scope)) for (const forma of FORMAS_ENGATE(arma)) {
    const e = engates.find(x => x.arma === arma && x.cam === 'first' && x.forma === forma);
    if (!e) { falhas.push(`engate ${arma}/first/${forma}: sem tiro medido`); continue; }
    ref.set(`${arma}|${forma}`, e);
    origem1p = Math.max(origem1p, e.origemOlhoM);
    const graus = Math.max(...DISTANCIAS.map(D => e.porD[D].sistGraus));
    if (graus > GATE_MARGEM_GRAUS) falhas.push(`engate ${arma}/first/${forma}: retículo × raio ${graus}° acima de ${GATE_MARGEM_GRAUS}°`);
  }
  const tetoOrigem = origem1p + GATE_MARGEM_ORIGEM_M;
  for (const arma of ARMAS.filter(w => WEAPONS[w].scope)) for (const camView of CAMS_ENGATE.slice(1)) for (const forma of FORMAS_ENGATE(arma)) {
    const id = `${arma}/${camView}/${forma}`;
    const e = engates.find(x => x.arma === arma && x.cam === camView && x.forma === forma);
    const r = ref.get(`${arma}|${forma}`);
    if (!e || !r) { falhas.push(`engate ${id}: sem tiro medido`); continue; }
    celulas++;
    const graus = Math.max(...DISTANCIAS.map(D => e.porD[D].sistGraus));
    const traco = e.tracoOlhoM !== null && r.tracoOlhoM !== null ? arred(Math.abs(e.tracoOlhoM - r.tracoOlhoM), 4) : null;
    if (e.origemOlhoM > piorOrigem.m) piorOrigem = { id, m: e.origemOlhoM };
    if (graus > piorGraus.graus) piorGraus = { id, graus };
    if (traco !== null && traco > piorTraco.m) piorTraco = { id, m: traco };
    if (e.origemOlhoM > tetoOrigem) falhas.push(`engate ${id}: origem do raio a ${e.origemOlhoM} m do olho (teto ${tetoOrigem.toFixed(4)} m)`);
    if (graus > tetoGraus) falhas.push(`engate ${id}: retículo × raio ${graus}° acima de ${tetoGraus.toFixed(4)}°`);
    if (traco === null) falhas.push(`engate ${id}: sem traçante medido`);
    else if (traco > GATE_MARGEM_ORIGEM_M) falhas.push(`engate ${id}: traçante nasce a ${e.tracoOlhoM} m do olho; na 1ª pessoa, a ${r.tracoOlhoM} m`);
  }
  return { celulas, origem1pM: origem1p, tetoOrigemM: arred(tetoOrigem, 4), piorOrigem, piorGraus, piorTraco };
}
const portao = GATE ? portaoLuneta() : null;

const pad = (s, n) => String(s).padEnd(n);
const num = (x, n, c = 1) => x.toFixed(c).padStart(n);
const pct = x => `${Math.round(x * 100)}%`.padStart(5);
const rotulo = l => `${pad(l.arma, 11)}${pad(l.cam, 9)}${pad(l.mira, 10)}${pad(l.mov, 9)}`;

console.log(`\nMIRA-03 · retículo × raio do tiro · mapa ${MAPA} · ${globalThis.innerWidth}×${globalThis.innerHeight} · N=${N} · seed ${SEED}${MUTANTE ? ` · MUTANTE ${MUTANTE} ${MUTANTE_GRAUS}°` : ''}`);
console.log(`${ARMAS.length} armas · ${linhas.length} linhas · ${((Date.now() - inicio) / 1000).toFixed(0)} s`);

console.log('\n[A] DESVIO SISTEMÁTICO (retículo × eixo do cone, sorteio zerado) — pior caso por câmera e retículo');
const grupos = new Map();
for (const l of linhas) {
  const k = `${l.cam}|${l.porD[25].reticulo}|${l.mira}`;
  const atual = grupos.get(k);
  if (!atual || l.porD[50].sistCm > atual.porD[50].sistCm) grupos.set(k, l);
}
console.log(`${pad('câmera', 9)}${pad('retículo', 9)}${pad('mira', 10)}  graus@25   cm@10   cm@25   cm@50  dx@50   dy@50  pior caso`);
for (const [k, l] of [...grupos].sort()) {
  const [c, r, m] = k.split('|');
  console.log(`${pad(c, 9)}${pad(r, 9)}${pad(m, 10)}${num(l.porD[25].sistGraus, 9, 3)}${num(l.porD[10].sistCm, 8)}${num(l.porD[25].sistCm, 8)}${num(l.porD[50].sistCm, 8)}${num(l.porD[50].sistDxCm, 7)}${num(l.porD[50].sistDyCm, 8)}  ${l.arma}/${l.mov}/tiro${l.tiro}`);
}

console.log('\n[B] 1ª PESSOA, PARADO — por arma (graus e cm = erro total médio; erra = fração nominal fora de um torso de 0,45 m)');
console.log(`${pad('arma', 11)}${pad('mira', 10)}tiro  cone½°  média°   máx°   cm@10  cm@25  cm@50   erra@10 erra@25 erra@50`);
for (const l of linhas.filter(x => x.cam === 'first' && x.mov === 'parado')) {
  console.log(`${pad(l.arma, 11)}${pad(l.mira, 10)}${pad(l.tiro, 4)}${num(l.coneMeioGraus, 8, 3)}${num(l.porD[25].mediaGraus, 8, 3)}${num(l.porD[25].maxGraus, 7, 3)}`
    + `${num(l.porD[10].mediaCm, 8)}${num(l.porD[25].mediaCm, 7)}${num(l.porD[50].mediaCm, 7)}   ${pct(l.porD[10].erraTorsoNominal)}   ${pct(l.porD[25].erraTorsoNominal)}   ${pct(l.porD[50].erraTorsoNominal)}`);
}

console.log('\n[C] 15 PIORES LINHAS DO 1º TIRO (erro total médio a 25 m)');
console.log(`${pad('arma', 11)}${pad('câmera', 9)}${pad('mira', 10)}${pad('mov', 9)} cone½°  média°   máx°  sist°   cm@10  cm@25  cm@50  erra@25`);
for (const l of [...primeiro].sort((a, b) => b.porD[25].mediaCm - a.porD[25].mediaCm).slice(0, 15)) {
  console.log(`${rotulo(l)}${num(l.coneMeioGraus, 7, 3)}${num(l.porD[25].mediaGraus, 8, 3)}${num(l.porD[25].maxGraus, 7, 3)}${num(l.porD[25].sistGraus, 7, 3)}`
    + `${num(l.porD[10].mediaCm, 8)}${num(l.porD[25].mediaCm, 7)}${num(l.porD[50].mediaCm, 7)}   ${pct(l.porD[25].erraTorsoNominal)}`);
}

console.log('\n[D] 1º TIRO COM A MIRA CENTRADA NO TORSO QUE ERRA — 1ª pessoa, % nominal a 10/25/50 m (· = nunca erra)');
const colunas = MIRAS.flatMap(m => MOVS.map(v => [m, v]));
console.log(pad('arma', 11) + colunas.map(([m, v]) => pad(`${m[0]}:${v.slice(0, 6)}`, 13)).join(''));
for (const arma of ARMAS) {
  const celulas = colunas.map(([m, v]) => {
    const l = primeiro.find(x => x.arma === arma && x.cam === 'first' && x.mira === m && x.mov === v);
    if (!l) return pad('', 13);
    return pad(DISTANCIAS.map(D => (l.porD[D].erraTorsoNominal ? Math.round(l.porD[D].erraTorsoNominal * 100) : '·')).join('/'), 13);
  });
  console.log(pad(arma, 11) + celulas.join(''));
}
const porCausa = c => errosPrimeiroTiro.filter(e => e.causa === c);
console.log(`total de casos (arma × câmera × mira × movimento × distância): ${errosPrimeiroTiro.length} — ${porCausa('sistematico').length} por desvio sistemático, ${porCausa('cone').length} só pelo cone`);
const sempre = porCausa('sistematico');
if (sempre.length) {
  console.log('casos em que o desvio SISTEMÁTICO sozinho já passa da borda do torso (22,5 cm):');
  const vistos = new Map();
  for (const e of sempre) {
    const k = `${e.cam}|${e.mira}|${e.distancia}`;
    const a = vistos.get(k) || { n: 0, min: Infinity, max: 0, armas: new Set() };
    a.n++; a.min = Math.min(a.min, e.sistCm); a.max = Math.max(a.max, e.sistCm); a.armas.add(e.arma);
    vistos.set(k, a);
  }
  for (const [k, a] of [...vistos].sort()) console.log(`  ${pad(k.replaceAll('|', ' '), 26)} ${a.n} casos · ${a.min.toFixed(0)}–${a.max.toFixed(0)} cm · ${[...a.armas].join(',')}`);
}

console.log('\n[E] RECUO DE CÂMERA APÓS 1 TIRO (1ª pessoa, parado): pico e deriva que fica na mira 2 s depois');
console.log(`${pad('arma', 11)}${pad('mira', 10)} pico°  deriva média°  deriva máx°`);
for (const r of recuo) console.log(`${pad(r.arma, 11)}${pad(r.mira, 10)}${num(r.chuteMaxGraus, 6, 2)}${num(r.derivaMediaGraus, 13, 2)}${num(r.derivaMaxGraus, 13, 2)}`);

console.log('\n[F] CRUZ × CONE, 1ª pessoa, 1º tiro: abertura da cruz na tela (px do centro ao traço) / raio real do cone (px); — = cruz oculta pela luneta');
const colF = [['quadril', 'parado'], ['quadril', 'correndo'], ['mira', 'parado'], ['mira', 'correndo']].filter(([m, v]) => MIRAS.includes(m) && MOVS.includes(v));
console.log(pad('arma', 11) + colF.map(([m, v]) => pad(`${m}:${v}`, 18)).join(''));
for (const arma of ARMAS) {
  console.log(pad(arma, 11) + colF.map(([m, v]) => {
    const l = primeiro.find(x => x.arma === arma && x.cam === 'first' && x.mira === m && x.mov === v);
    return pad(l ? `${l.cruzPx === null ? '—' : l.cruzPx.toFixed(1)} / ${l.conePx.toFixed(1)}` : '', 18);
  }).join(''));
}

console.log('\n[G] ENGATE DA LUNETA: tiro no quadro em que ela engata (origem do raio − olho; retículo visível × raio; traçante − olho)');
console.log(`${pad('arma', 11)}${pad('câmera', 9)}${pad('forma', 11)}origem m  retículo  graus@10 graus@25 graus@50  traçante−olho (x, y, z) m`);
for (const e of engates) {
  console.log(`${pad(e.arma, 11)}${pad(e.cam, 9)}${pad(e.forma, 11)}${num(e.origemOlhoM, 8, 4)}  ${pad(e.porD[25].reticulo, 9)}`
    + `${DISTANCIAS.map(D => num(e.porD[D].sistGraus, 9, 4)).join('')}  ${e.tracoOlho ? e.tracoOlho.join(', ') : '—'}`);
}

console.log('\n[H] VIEWMODEL NO ENGATE (V = desenhado; 1º quadro é antes de engatar) e DANÇA COM LUNETA');
for (const v of viewmodels) console.log(`${pad(v.arma, 11)}${pad(v.cam, 9)}${v.fita}`);
for (const d of dancas) console.log(`${pad(d.arma, 11)}${pad(d.cam, 9)}${pad(d.luneta === 'depois' ? 'depois' : d.luneta ? 'luneta' : 'quadril', 9)}dança ${d.dancando} · scoped ${d.scoped} · corpo ${d.corpoVisivel ? 'visível' : 'oculto'} · câmera−olho ${d.camOlhoM} m`);

console.log(`\ninstrumento: ${foraDoCone} raios do 1º tiro fora do cone nominal (pior excesso ${resumo.piorExcessoGraus}°) · sistemático médio do 1º tiro a 25 m: ${sistMedioGraus}°`);

mkdirSync(path.dirname(SAIDA), { recursive: true });
writeFileSync(SAIDA, JSON.stringify({
  id: 'MIRA-03', gerado: new Date().toISOString(), mapa: MAPA, viewport: [globalThis.innerWidth, globalThis.innerHeight],
  n: N, seed: SEED, mutante: MUTANTE ? { nome: MUTANTE, graus: MUTANTE_GRAUS } : null, torsoRaioM: TORSO_RAIO,
  resumo, portao, sistematicos, errosPrimeiroTiro, recuo, linhas, engates, viewmodels, dancas,
}, null, 1));
console.log(`JSON: ${path.relative(process.cwd(), SAIDA)}`);

if (MUTANTE && !GATE) {
  let base = null;
  try { base = JSON.parse(readFileSync(BASE_JSON, 'utf8')); } catch { /* sem base: só o número absoluto */ }
  const antes = base?.resumo?.sistMedioGraus25;
  const subiu = sistMedioGraus - (antes ?? 0);
  const mordeu = Math.abs(subiu - MUTANTE_GRAUS) <= MUTANTE_GRAUS * 0.1;
  console.log(`mutante ${MUTANTE}: sistemático médio ${antes ?? '(sem base)'}° → ${sistMedioGraus}° (Δ ${subiu.toFixed(4)}°, injetado ${MUTANTE_GRAUS}°) — ${mordeu ? 'MORDEU' : 'NÃO MORDEU'}`);
  process.exitCode = mordeu ? 1 : 0;
}

if (portao) {
  console.log(`\nPORTÃO ${GATE} · margem ${GATE_MARGEM_GRAUS}° · 1ª pessoa: ${portao.celulas1p} células, pior ${portao.pior1p.graus}° (${portao.pior1p.id})`
    + ` · 3ª/ombro: ${portao.celulasFora} células, pior ${portao.piorFora.graus}° = ${portao.piorFora.cm} cm (${portao.piorFora.id}), teto ${portao.tetoForaGraus}°`);
  console.log(`  engate: ${portao.engate.celulas} células fora da 1ª pessoa · origem 1ª pessoa ${portao.engate.origem1pM} m, teto ${portao.engate.tetoOrigemM} m, pior ${portao.engate.piorOrigem.m} m (${portao.engate.piorOrigem.id})`
    + ` · retículo × raio pior ${portao.engate.piorGraus.graus}° (${portao.engate.piorGraus.id}) · distância traçante−olho × 1ª pessoa: pior diferença ${portao.engate.piorTraco.m} m (${portao.engate.piorTraco.id})`);
  for (const f of portao.falhas.slice(0, 12)) console.log(`  ✗ ${f}`);
  if (portao.falhas.length > 12) console.log(`  … e mais ${portao.falhas.length - 12}`);
  console.log(portao.verde ? `PORTÃO ${GATE}: VERDE` : `PORTÃO ${GATE}: VERMELHO`);
  process.exitCode = portao.verde ? 0 : 1;
}
