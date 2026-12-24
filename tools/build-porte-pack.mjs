#!/usr/bin/env node
/* Monta public/models/anims/porte.glb, os clipes de porte do fuzil em 3ª pessoa no esqueleto meshy-28 de
   referência: pernas dos clipes da biblioteca, tronco e braços compostos sobre a prancha (tools/porte-pose.mjs).
   Mesmo caminho do extras.glb (tools/anim-pack.mjs); nenhum FBX passa aqui.
   Uso: node tools/build-porte-pack.mjs --library=<caminho>/library/index.json */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { prune, unpartition } from '@gltf-transform/functions';
import { lerBiblioteca, montarPack, gravarPack, LICENCAS } from './anim-pack.mjs';
import { Boneco, V, Q, arma, gira, media, suave, EIXOS } from './porte-pose.mjs';
import { BATIDAS, PEGA_PENTE, maoNaRecarga, olharNaRecarga } from '../public/js/porte-recarga.js';

const { index, libraryDir, clipsOut } = lerBiblioteca(process.argv,
  'uso: node tools/build-porte-pack.mjs --library=<caminho>/library/index.json');
const FONTES = Object.freeze([
  ['sprint_rifle', 'mixamo/pro-rifle-pack/sprint-forward'],
  ['idle_baixo', 'mixamo/loose/stop-walking-with-rifle'],
  ['idle_mira', 'mixamo/pro-rifle-pack/idle-aiming'],
  ['respiro', 'mixamo/pro-rifle-pack/idle'],
  ['cruzado', 'mixamo/loose/right-cover-sneak-w-rifle'],
  ['recarga', 'mixamo/loose/stop-walking-with-rifle'],
  ['vitrine', 'mixamo/loose/stop-walking-with-rifle'],
]);
const FPS = 30;
const pack = await montarPack({ index, libraryDir, clipsOut, fontes: FONTES,
  validar(nome, meta) {
    const qa = Object.entries(meta.qa || {});
    if (!qa.length || qa.some(([, v]) => v.verdict !== 'pass')) throw new Error(`${nome}: QA de conversão não aprovada`);
  } });
const raiz = pack.doc.getRoot(), buffer = raiz.listBuffers()[0];
const anim = (nome) => raiz.listAnimations().find((a) => a.getName() === nome);
const duracao = (nome) => pack.metas.find((m) => m.nome === nome).meta.duration;
const canais = (nome) => new Map(anim(nome).listChannels().map((c) => {
  const s = c.getSampler(), t = s.getInput().getArray(), v = s.getOutput().getArray(), n = s.getOutput().getElementSize();
  const it = n === 4 ? new THREE.QuaternionLinearInterpolant(t, v, 4, new Float32Array(4)) : new THREE.LinearInterpolant(t, v, 3, new Float32Array(3));
  return [`${c.getTargetNode().getName()}.${c.getTargetPath()}`, (x) => Array.from(it.evaluate(x))];
}));
const CLIPES = Object.fromEntries(FONTES.map(([n]) => [n, canais(n)]));
const boneco = () => new Boneco(pack.doc);
/* Regrava o clipe com uma pose por quadro: `pose(t)` deixa o boneco `b` pronto. */
function grava(nome, b, dur, pose) {
  const N = Math.round(dur * FPS) + 1;
  const tempos = pack.doc.createAccessor(`${nome}_t`).setType('SCALAR').setBuffer(buffer)
    .setArray(Float32Array.from({ length: N }, (_, i) => dur * i / (N - 1)));
  const alvos = anim(nome).listChannels().map((c) => ({ s: c.getSampler(), osso: b.o(c.getTargetNode().getName()), rot: c.getTargetPath() === 'rotation' }))
    .map((a) => ({ ...a, v: new Float32Array(N * (a.rot ? 4 : 3)) }));
  for (let i = 0; i < N; i++) {
    pose(dur * i / (N - 1));
    for (const a of alvos) (a.rot ? a.osso.quaternion : a.osso.position).toArray(a.v, i * (a.rot ? 4 : 3));
  }
  for (const { s, v, rot, osso } of alvos) s.setInput(tempos).setInterpolation('LINEAR')
    .setOutput(pack.doc.createAccessor(`${nome}_${osso.name}_${rot}`).setType(rot ? 'VEC4' : 'VEC3').setBuffer(buffer).setArray(v));
}

const mao = (m) => `dobra ${m.dobra.toFixed(0)}° torce ${m.torce.toFixed(0)}° (falta ${(m.falta * 100).toFixed(1)} cm, cotovelo ${m.cotovelo.toArray().map((x) => (x * 100).toFixed(0)).join(',')})`;
const conta = (nome, d, e) => console.log(`${nome}: pulso direito ${mao(d)}; esquerdo ${mao(e)}`);
const COLUNA = ['Spine02', 'Spine01', 'Spine'], CABECA = ['neck', 'Head'], TRONCO = new Set([...COLUNA, ...CABECA]);
// a arma na mão, lida do idle mirando com o cano na regra do jogo (6° para cima, 4° para a esquerda)
const PEGADA = (() => { const b = boneco(); b.poe(CLIPES.idle_mira, 0.5); return b.rot('RightHand').invert().multiply(arma(6, 4)); })();

// rosto nivelado para a frente: a orientação da cabeça no repouso
const CABECA_RETA = boneco().rot('Head');
// `altura` e `lado` em graus (para cima e para a esquerda), `tomba` para o ombro direito
const cabeca = (altura, lado = 0, tomba = 0) => gira(EIXOS.Y, lado).multiply(gira(EIXOS.X, -altura)).multiply(gira(V(0, 0, 1), tomba)).multiply(CABECA_RETA);

/* CORRIDA: passada do sprint, com o quadril numa onda só por passo (o clipe cru sobe 3 cm num quadro) e os pés onde o
   clipe os põe. O tronco guarda uma fração do balanço dele e gira contra as pernas; a arma vai presa ao peito, cano para
   cima, como em aprovadas/mandrake-fuzil-correndo-angulos.png, e chega um pouco depois do corpo: em video/tira-corrida.png
   a boca do cano sobe 9 px por passo e o boné 5. Os braços partem do clipe `cruzado`, o único da biblioteca com o fuzil
   atravessado e o cano para cima (18° de altura, 64° de lado).
   `sobe` e `pesa` em metros, `atraso` em ciclos, ângulos em graus. */
const CORRIDA = { balanco: 0.2, ergue: 14, cano: [19, 60, 10], punho: V(-0.03, -0.15, 0.18), apoio: V(0.022, 0.026, 0.20),
  sobe: 0.024, giro: 14, tomba: 3.5, aceno: 2.5, segue: 0.5, atraso: 0.1, pesa: 0.014 };
{
  const b = boneco(), dur = duracao('sprint_rifle'), medias = {}, amostras = Object.fromEntries([...TRONCO].map((o) => [o, []])), N = 32, quadril = [], pes = [];
  for (let i = 0; i < N; i++) { b.poe(CLIPES.sprint_rifle, dur * i / N); for (const o of TRONCO) amostras[o].push(b.rot(o)); quadril.push(b.pos('Hips')); pes.push(b.pos('LeftFoot').z - b.pos('RightFoot').z); }
  for (const o of TRONCO) medias[o] = media(amostras[o]);
  // fase da onda de `h` ciclos por passada, em ciclos: onde ela é máxima
  const fase = (l, h) => { let c = 0, s = 0; l.forEach((v, i) => { const w = 2 * Math.PI * h * i / N; c += v * Math.cos(w); s += v * Math.sin(w); }); return Math.atan2(s, c) / (2 * Math.PI); };
  const onda = (t, h, f) => Math.cos(2 * Math.PI * (h * t / dur - f));
  const alto = quadril.reduce((a, p) => a + p.y, 0) / N, fSobe = fase(quadril.map((p) => p.y), 2), fPasso = fase(pes, 1);
  const alvo = Object.fromEntries([...COLUNA.map((o, i) => [o, (i + 1) / 3]), ['neck', 1], ['Head', 0.5]].map(([o, k]) => [o, gira(EIXOS.X, -CORRIDA.ergue * k).multiply(medias[o])]));
  const peCerto = { falta: 0 }, V_REF = pack.metas.find((m) => m.nome === 'sprint_rifle').meta.speed;
  // no apoio o pé do clipe cru anda mais devagar que o chão e escorrega: aqui ele acompanha a velocidade do catálogo
  const pisa = Object.fromEntries(['Left', 'Right'].map((l) => {
    const p = []; for (let i = 0; i < N; i++) { b.poe(CLIPES.sprint_rifle, dur * i / N); p.push(b.pos(`${l}ToeBase`)); }
    const chao = Math.min(...p.map((v) => v.y)), peso = p.map((v) => 1 - suave((v.y - chao - 0.01) / 0.05)), volta = (i) => (i + 2 * N) % N, cruza = p.findIndex((v, i) => peso[i] > 0.9 && v.z >= 0 && p[volta(i + 1)].z < 0);
    const dz = p.map((v, i) => { let d = i - cruza; if (d > N / 2) d -= N; if (d < -N / 2) d += N; return peso[i] * (p[cruza].z - V_REF * dur * d / N - v.z); });
    return [l, (t) => { const x = t / dur * N, i = Math.floor(x); return dz[volta(i)] + (dz[volta(i + 1)] - dz[volta(i)]) * (x - i); }];
  }));
  const corpo = (t) => {
    b.poe(CLIPES.sprint_rifle, t); const pe = ['Left', 'Right'].map((l) => [l, b.pos(`${l}Foot`).add(V(0, 0, pisa[l](t))), b.rot(`${l}Foot`)]), h = b.o('Hips'), p = b.pos('Hips');
    p.y = alto + CORRIDA.sobe * onda(t, 2, fSobe); h.position.copy(h.parent.worldToLocal(p)); h.updateMatrixWorld(true);
    for (const [l, onde, rot] of pe) peCerto.falta = Math.max(peCerto.falta, b.perna(l, onde, rot));
    // ombro direito à frente com o pé esquerdo à frente; o aceno do tronco vem depois do quadril
    const g = CORRIDA.giro * onda(t, 1, fPasso), z = CORRIDA.tomba * onda(t, 1, fPasso + 0.25), x = CORRIDA.aceno * onda(t, 2, fSobe + 0.35);
    for (const [i, o] of [...COLUNA, 'neck', 'Head'].entries()) { const k = i < 3 ? (i + 1) / 3 : i === 3 ? 0.5 : 0, solto = alvo[o].clone().multiply(medias[o].clone().invert().multiply(b.rot(o))).slerp(alvo[o], 1 - CORRIDA.balanco);
      b.orienta(o, gira(EIXOS.Y, g * k).multiply(gira(V(0, 0, 1), z * k)).multiply(gira(EIXOS.X, x * (i < 4 ? k : -0.6))).multiply(solto)); }
    return g;
  };
  const S = boneco(); S.poe(CLIPES.cruzado, 0.28);
  for (const o of COLUNA) S.orienta(o, alvo[o]);   // o corpo do `cruzado` no peito médio da corrida; ombros e braços vêm dele
  const q = arma(...CORRIDA.cano), d = S.direita(q, S.pos('Spine').add(CORRIDA.punho), PEGADA), e = S.esquerda(CORRIDA.apoio, maoNaGuarda(20));
  conta('corrida', d, e);
  const braços = ['Left', 'Right'].flatMap((l) => ['Shoulder', 'Arm', 'ForeArm', 'Hand'].map((o) => l + o)).map((o) => [o, S.o(o).quaternion.clone()]);
  let meio = 0; for (let i = 0; i < N; i++) { corpo(dur * i / N); meio += b.pos('Spine').y / N; }
  grava('sprint_rifle', b, dur, (t) => {
    t %= dur; const antes = corpo((t - CORRIDA.atraso * dur + dur) % dur), vira = corpo(t);
    for (const [o, r] of braços) b.o(o).quaternion.copy(r); b.raiz.updateMatrixWorld(true);
    const peito = b.pos('Spine'), passo = CORRIDA.pesa * onda(t, 2, fSobe + CORRIDA.atraso * 2 + 0.12);
    b.direita(gira(EIXOS.Y, antes * CORRIDA.segue * 0.4).multiply(q), peito.add(CORRIDA.punho.clone().applyAxisAngle(EIXOS.Y, antes * CORRIDA.segue * Math.PI / 180)).add(V(0, passo, 0)), PEGADA, { vira });
    b.esquerda(CORRIDA.apoio, maoNaGuarda(20), { vira });
  });
  console.log(`  corrida: quadril ${(alto * 100).toFixed(1)} ± ${CORRIDA.sobe * 100} cm, perna falta ${(peCerto.falta * 100).toFixed(1)} cm`);
}
// dedos por baixo do guarda-mão, atravessados, `cruza`° para a frente: a mesma base de MAO_NA_GUARDA no jogo
function maoNaGuarda(cruza) {
  return gira(EIXOS.Y, cruza).multiply(Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0))));
}

/* PARADO: um quadro só (o fim da parada) nos pés e no quadril; o tronco abre um pouco para a frente e a arma desce na
   diagonal de aprovadas/mandrake-fuzil-parado-angulos.png. Congelado vira estátua: a respiração do idle do mesmo
   pacote entra por cima, só do quadril para cima, sem mexer nos pés. */
const QUADRO_BAIXO_S = 2.1, PARADO = { peito: [-26, 3], cano: [-37, 46, 4], punho: [-7, -18, 18], apoio: CORRIDA.apoio };
const RESPIRA = /^(Spine|Spine01|Spine02|neck|Head|LeftShoulder|RightShoulder)$/;
// `lado`: para onde o peito aponta (o do clipe aponta 40° para a direita do corpo); `frente`: quanto ele inclina; `cai`: quanto o ombro esquerdo desce
const postura = (b, [lado, frente, cai = 0]) => { b.poe(CLIPES.idle_baixo, QUADRO_BAIXO_S); const volta = gira(V(0, 0, 1), -cai).multiply(gira(EIXOS.Y, lado + 40)).multiply(gira(EIXOS.X, frente)); for (const [i, o] of COLUNA.entries()) b.orienta(o, Q().slerp(volta, (i + 1) / 3).multiply(b.rot(o))); b.orienta('neck', b.rot('neck')); b.orienta('Head', CABECA_RETA); };
const punhoEm = (b, cm) => b.pos('Spine').add(V(...cm).multiplyScalar(0.01));
const respira = (nome, { peito, cano, punho, apoio }, rosto = CABECA_RETA) => {
  const b = boneco(), q = Q(), q0 = Q();
  postura(b, peito); b.orienta('Head', rosto);
  conta(nome, b.direita(arma(...cano), punhoEm(b, punho), PEGADA, { abre: 0.08 }), b.esquerda(apoio, maoNaGuarda(20), { abre: 0.06 }));
  const pose = new Map([...b.ossos].map(([n, o]) => [n, o.quaternion.clone()]));
  grava(nome, b, duracao('respiro'), (t) => {
    for (const [n, r] of pose) b.o(n).quaternion.copy(r);
    for (const [chave, le] of CLIPES.respiro) { const [o, canal] = chave.split('.'); if (canal === 'rotation' && RESPIRA.test(o)) b.o(o).quaternion.multiply(q0.fromArray(le(0)).invert().multiply(q.fromArray(le(t)))).normalize(); }
  });
};
respira('idle_baixo', PARADO);
/* VITRINE: o parado do lobby, com o fuzil atravessado no peito e o cano para cima, na diagonal que a tela já mostrava. */
const VITRINE = { peito: [-26, 2], cano: [15, 57, 0], punho: [-2, -18.5, 21], apoio: CORRIDA.apoio };
respira('vitrine', VITRINE, cabeca(0, 4));

/* MIRA: o corpo é o do idle mirando; a cabeça desce sobre a coronha e a arma sobe até a alça ficar na frente do olho
   direito, como em aprovadas/mandrake-fuzil-mirando-angulos.png (olho 13 px acima da linha da mira, 20 cm atrás da alça).
   `olho` no osso da cabeça com o rosto nivelado, `alvo` no espaço da arma, em cm. */
const MIRA = { cano: 0, peito: [[-50, 2], [-46, 4], [-42, 6]], pescoco: [26, 4], cabeca: [-8, 4, 8], olho: V(-3.2, 8, 9), alvo: V(4, 15.4, -8.4), clavicula: 4 };
{
  const b = boneco(), q = arma(MIRA.cano, 4), q0 = Q(), q1 = Q();
  b.poe(CLIPES.idle_mira, 0.5);
  // tronco de frente para o alvo: o do clipe fica 54° de lado e, visto de frente, tomba 12° para a direita
  { const solto = boneco(); COLUNA.forEach((o, i) => { const [lado, frente] = MIRA.peito[i]; b.orienta(o, gira(EIXOS.X, frente).multiply(gira(EIXOS.Y, lado)).multiply(solto.rot(o))); }); }
  b.orienta('neck', gira(EIXOS.X, MIRA.pescoco[0]).multiply(gira(V(0, 0, 1), MIRA.pescoco[1])).multiply(b.rot('neck')));
  const reta = cabeca(...MIRA.cabeca); b.orienta('Head', reta);
  b.orienta('RightShoulder', gira(V(0, 0, 1), -MIRA.clavicula).multiply(b.rot('RightShoulder')));
  const olho = b.pos('Head').add(MIRA.olho.clone().multiplyScalar(0.01).applyQuaternion(reta.clone().multiply(CABECA_RETA.clone().invert())));
  const punho = olho.sub(MIRA.alvo.clone().multiplyScalar(0.01).applyQuaternion(q));
  const d = b.direita(q, punho, PEGADA, { abre: 0.12, alto: 1 });
  conta('mira', d, b.esquerda(CORRIDA.apoio, maoNaGuarda(20), { abre: 0.02 }));
  console.log('  ombro direito na arma (cm):', b.pos('RightArm').sub(b.gun.p).applyQuaternion(q.clone().invert()).multiplyScalar(100).toArray().map((x) => x.toFixed(1)).join(' '));
  const pose = new Map([...b.ossos].map(([n, o]) => [n, o.quaternion.clone()]));
  grava('idle_mira', b, duracao('respiro'), (t) => {
    for (const [n, r] of pose) b.o(n).quaternion.copy(r);
    for (const o of COLUNA) { const le = CLIPES.respiro.get(`${o}.rotation`); if (le) b.o(o).quaternion.multiply(q0.fromArray(le(0)).invert().multiply(q1.fromArray(le(t)))).normalize(); }
  });
}

/* RECARGA: a arma fica na diagonal de aprovadas/mandrake-fuzil-recarregando-angulos.png, com o rosto livre, e leva
   um tranco quando o pente sai e outro quando encaixa. Quadros-chave no relógio da referência: cano (altura, lado,
   rolo) e punho em relação ao peito, em cm. */
const ARMA_RECARGA = [
  [0, PARADO.cano, PARADO.punho], [0.45, [-12.5, 65, -3], [-6, -14, 20]], [1.0, [-15.5, 67, 1], [-6, -14, 20]], [1.24, [-13.5, 67, 3], [-6, -13.5, 20]],
  [1.38, [-18.5, 68, -1], [-6, -15.5, 20.5]], [1.62, [-16.5, 67, 3], [-6, -14.5, 20]], [2.45, [-17.5, 67, 5], [-6, -14.5, 20]], [2.7, [-18.5, 67, 4], [-6, -14.5, 20]],
  [2.8, [-11.5, 67, 0], [-6, -12.5, 20]], [3.0, [-17.5, 64, -5], [-6, -14, 20]], [3.3, PARADO.cano, PARADO.punho],
];
// peito na recarga: vira para a arma sem se inclinar, e o ombro esquerdo desce quando a mão vai ao bolso; quem baixa é a cabeça (PT29)
const PEITO_RECARGA = [
  [0, [...PARADO.peito, 0]], [0.45, [-19, 6, 1]], [1.0, [-12, 6, 2]], [1.95, [0, 6, 2]], [2.13, [-14, 6, 2]], [2.75, [-12, 6, 2]], [2.85, [-19, 4, 1]], [3.3, [...PARADO.peito, 0]],
];
const CLAVICULA_RECARGA = 8;   // graus
// a mão no bolso (metros no corpo) e já fora dele, na frente do quadril: em 2125 ms a referência mostra a mão e o pente ali
const BOLSO = [[0, [0.17, 0.84, 0.13]], [1.97, [0.17, 0.84, 0.13]], [2.13, [0.17, 0.87, 0.33]], [3.3, [0.17, 0.87, 0.33]]], MAO_BOLSO = [[-0.1, -0.86, 0.5], [-0.95, 0.1, -0.05]], PENTE_NA_FRENTE = { dedos: [-0.9, -0.1, 0.35], minimo: [0, -0.92, 0.38] };
const chaves = (tab, t) => { let i = 1; while (i < tab.length - 1 && tab[i][0] < t) i++; const [a, b] = [tab[i - 1], tab[i]], k = suave((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => v.map((x, n) => x + (b[j + 1][n] - x) * k)); };
// mão com os dedos (+Y do osso) e a palma (+Z) nas direções dadas
const maoCom = (dedos, palma) => { const y = V(...dedos).normalize(), x = y.clone().cross(V(...palma)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
{
  const b = boneco(), pega = PEGA_PENTE.ak, minimo = V(...pega.minimo).normalize(), eixo = V(...pega.eixo).normalize(), m = {};
  const dedos = V(...pega.dedos).addScaledVector(minimo, -V(...pega.dedos).dot(minimo)).normalize();
  const naGuarda = maoNaGuarda(20), noPente = maoCom(dedos.toArray(), minimo.clone().cross(dedos).toArray()), noBolso = maoCom(...MAO_BOLSO), naFrente = maoCom(PENTE_NA_FRENTE.dedos, V(...PENTE_NA_FRENTE.minimo).cross(V(...PENTE_NA_FRENTE.dedos)).toArray());
  const pior = { d: 0, e: 0 };
  grava('recarga', b, BATIDAS.total, (t) => {
    const [cano, punho] = chaves(ARMA_RECARGA, t), olhar = olharNaRecarga(t);
    postura(b, chaves(PEITO_RECARGA, t)[0]);
    b.orienta('neck', gira(EIXOS.X, -olhar[0] * 0.3).multiply(gira(EIXOS.Y, olhar[1] * 0.5)).multiply(b.rot('neck')));
    b.orienta('Head', cabeca(...olhar));
    // ombros baixos: com o braço direito cruzado eles subiam até o pescoço sumir
    const baixa = CLAVICULA_RECARGA * suave(t / 0.45) * suave((BATIDAS.total - t) / 0.45);
    for (const [o, s] of [['RightShoulder', 1], ['LeftShoulder', -1]]) b.orienta(o, gira(V(0, 0, 1), s * baixa).multiply(b.rot(o)));
    const d = b.direita(arma(...cano), punhoEm(b, punho), PEGADA, { abre: 0.08 });
    maoNaRecarga(t, m);
    const ponto = V(...CORRIDA.apoio.toArray()).lerp(V(...pega.palma).addScaledVector(eixo, m.puxa), m.pente), inv = b.gun.q.clone().invert();
    ponto.lerp(V(...chaves(BOLSO, t)[0]).sub(b.gun.p).applyQuaternion(inv), m.solto);
    const giro = naGuarda.clone().slerp(noPente, m.pente).slerp(inv.multiply(noBolso.clone().slerp(naFrente, suave((t - 1.95) / 0.18))), m.solto);
    const e = b.esquerda(ponto, giro, { abre: 0.09, fecha: 4 });
    pior.d = Math.max(pior.d, d.dobra); pior.e = Math.max(pior.e, e.dobra);
    if (Math.abs(t * FPS % 10) < 0.01) conta(`recarga ${t.toFixed(2)}`, d, e);
  });
}
for (const n of ['respiro', 'cruzado']) anim(n).dispose();
await pack.doc.transform(prune(), unpartition());
const saida = path.resolve('public/models/anims/porte.glb');
const nomes = await gravarPack(pack, saida, ['sprint_rifle', 'idle_baixo', 'idle_mira', 'recarga', 'vitrine']);
const bytes = fs.statSync(saida).size;
fs.writeFileSync('public/models/anims/porte.SOURCES.md', `# SOURCES — models/anims/porte.glb\n\n`
  + `Clipes de porte do fuzil em 3ª pessoa no esqueleto meshy-28 (${bytes} bytes, ${nomes.length} clipes). `
  + `Gerado por \`node tools/build-porte-pack.mjs --library=<biblioteca>/index.json\`; os GLBs intermediários e FBX não são redistribuídos. `
  + `O jogo adapta cada clipe ao corpo no primeiro uso.\n\n## Catálogo\n\n| Clipe no pack | ID do catálogo | O que vem dele |\n|---|---|---|\n`
  + `| sprint_rifle | mixamo/pro-rifle-pack/sprint-forward | pernas, quadril e o balanço reduzido do tronco |\n`
  + `| sprint_rifle | mixamo/loose/right-cover-sneak-w-rifle | de onde partem ombros e braços, com o fuzil atravessado |\n`
  + `| idle_baixo, recarga, vitrine | mixamo/loose/stop-walking-with-rifle, quadro de ${QUADRO_BAIXO_S} s | pés, quadril e tronco |\n`
  + `| idle_baixo, idle_mira, vitrine | mixamo/pro-rifle-pack/idle | respiração do tronco |\n`
  + `| idle_mira | mixamo/pro-rifle-pack/idle-aiming | corpo mirando e a pegada da mão direita |\n\n`
  + `Braços, cabeça e a posição da arma são compostos em \`tools/porte-pose.mjs\` sobre as pranchas aprovadas.\n\n` + LICENCAS.split('\n').filter((l) => !l.includes('ual/*')).join('\n'));
console.log(`PORTE-PACK ✓ ${nomes.join(', ')}, ${bytes} bytes`);
