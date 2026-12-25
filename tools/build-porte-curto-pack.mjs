#!/usr/bin/env node
/* Monta public/models/anims/porte-curto.glb: camadas do quadril para cima para pistola, faca e granada em 3ª pessoa, no
   esqueleto meshy-28. As poses são compostas sobre as pranchas aprovadas (tools/porte-pose.mjs); pernas e tronco da corrida
   vêm de porte.glb. Uso: node tools/build-porte-curto-pack.mjs --library=<caminho>/library/index.json */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { prune, unpartition } from '@gltf-transform/functions';
import { lerBiblioteca, montarPack, gravarPack, LICENCAS } from './anim-pack.mjs';
import { Boneco, V, Q, arma, gira, suave, EIXOS } from './porte-pose.mjs';
import { ARREMESSO, BATIDAS_CURTA, GOLPE_S, PEGAS, PUXAO_CURTO_M, ROSTO, rostoNaRecarga } from '../public/js/porte-curto-dados.js';
import { maoNaRecarga } from '../public/js/porte-recarga.js';

const lib = lerBiblioteca(process.argv, 'uso: node tools/build-porte-curto-pack.mjs --library=<caminho>/library/index.json');
const PISTOLA = 'mixamo/pistol-handgun-locomotion-pack/pistol-idle', FACA = 'mixamo/loose/knife-idle', RESPIRO = 'mixamo/pro-rifle-pack/idle';
const FONTES = [['pistola_baixo', PISTOLA], ['pistola_mira', PISTOLA], ['pistola_corre', PISTOLA], ['pistola_recarga', PISTOLA],
  ['faca_baixo', FACA], ['faca_golpe', FACA], ['faca_corre', FACA], ['solto_corre', FACA], ['granada_baixo', FACA], ['granada_arremesso', FACA], ['respiro', RESPIRO]];
const pack = await montarPack({ ...lib, fontes: FONTES, validar(nome, meta) {
  const qa = Object.entries(meta.qa || {});
  if (!qa.length || qa.some(([, v]) => v.verdict !== 'pass')) throw new Error(`${nome}: QA de conversão não aprovada`);
} });
const raiz = pack.doc.getRoot(), buffer = raiz.listBuffers()[0], anim = (nome, r = raiz) => r.listAnimations().find((a) => a.getName() === nome);
const canais = (a) => new Map(a.listChannels().map((c) => {
  const s = c.getSampler(), t = s.getInput().getArray(), v = s.getOutput().getArray(), n = s.getOutput().getElementSize();
  const it = n === 4 ? new THREE.QuaternionLinearInterpolant(t, v, 4, new Float32Array(4)) : new THREE.LinearInterpolant(t, v, 3, new Float32Array(3));
  return [`${c.getTargetNode().getName()}.${c.getTargetPath()}`, (x) => Array.from(it.evaluate(x))];
}));
const CLIPES = Object.fromEntries([['pistola', 'pistola_baixo'], ['faca', 'faca_baixo'], ['respiro', 'respiro']].map(([k, n]) => [k, canais(anim(n))]));
const porte = (await new NodeIO().read('public/models/anims/porte.glb')).getRoot(), SPRINT = canais(anim('sprint_rifle', porte)), PARADO = canais(anim('idle_baixo', porte));
const durDe = (a) => Math.max(...a.listSamplers().map((s) => s.getInput().getArray().at(-1))), SPRINT_S = durDe(anim('sprint_rifle', porte)), RESPIRO_S = durDe(anim('respiro'));
const boneco = () => new Boneco(pack.doc), COLUNA = ['Spine02', 'Spine01', 'Spine'], CABECA_RETA = boneco().rot('Head');
const BRACOS = ['Left', 'Right'].flatMap((l) => ['Shoulder', 'Arm', 'ForeArm', 'Hand'].map((o) => l + o)), TRONCO = ['Hips', ...COLUNA, 'neck', 'Head'];
const FPS = 15;   // as poses são contínuas e lentas; o jogo interpola

/* Regrava o clipe só com a rotação dos `ossos`: `pose(t)` deixa o boneco pronto em cada quadro. */
function grava(nome, b, dur, ossos, pose, fps = FPS) {
  const N = Math.round(dur * fps) + 1, a = anim(nome), alvos = [];
  for (const c of a.listChannels()) { const n = c.getTargetNode().getName(); if (c.getTargetPath() === 'rotation' && ossos.includes(n)) alvos.push({ s: c.getSampler(), osso: b.o(n), v: new Float32Array(N * 4) }); else { c.getSampler().dispose(); c.dispose(); } }
  if (alvos.length !== ossos.length) throw new Error(`${nome}: faltam ossos`);
  const tempos = pack.doc.createAccessor(`${nome}_t`).setType('SCALAR').setBuffer(buffer).setArray(Float32Array.from({ length: N }, (_, i) => dur * i / (N - 1)));
  for (let i = 0; i < N; i++) { pose(dur * i / (N - 1)); for (const { osso, v } of alvos) osso.quaternion.toArray(v, i * 4); }
  for (const { s, v, osso } of alvos) s.setInput(tempos).setInterpolation('LINEAR').setOutput(pack.doc.createAccessor(`${nome}_${osso.name}`).setType('VEC4').setBuffer(buffer).setArray(v));
}

const cm = (l) => V(...l).multiplyScalar(0.01);
// mão com os dedos (+Y do osso) e a palma (+Z) nas direções dadas
const maoCom = (dedos, palma) => { const y = V(...dedos).normalize(), x = y.clone().cross(V(...palma)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
/* Corpo de base: quadril do parado, tronco reto virado `lado`° para a esquerda e inclinado `frente`°, rosto nivelado.
   Os braços partem do clipe da biblioteca, que já traz o ombro no lugar. */
function corpo(b, bracos, { peito: [lado, frente, tomba = 0], rosto: [altura, vira, cai = 0], ombros: [od, oe] = [0, 0] }) {
  b.poe(PARADO, 0); b.poe(bracos, 0, (o) => BRACOS.includes(o));
  const reta = boneco();
  COLUNA.forEach((o, i) => { const k = (i + 1) / 3; b.orienta(o, gira(EIXOS.Y, lado * (0.4 + 0.6 * k)).multiply(gira(V(0, 0, 1), tomba * k)).multiply(gira(EIXOS.X, frente * k)).multiply(reta.rot(o))); });
  const olha = (k) => gira(EIXOS.Y, vira * k).multiply(gira(EIXOS.X, -altura * k)).multiply(gira(V(0, 0, 1), cai * k));
  b.orienta('neck', gira(EIXOS.Y, lado * 0.4 * (1 - 0.5)).multiply(olha(0.5)).multiply(gira(EIXOS.X, frente * 0.6)).multiply(reta.rot('neck')));
  b.orienta('Head', olha(1).multiply(CABECA_RETA));
  b.orienta('RightShoulder', gira(V(0, 0, 1), -od).multiply(b.rot('RightShoulder'))); b.orienta('LeftShoulder', gira(V(0, 0, 1), oe).multiply(b.rot('LeftShoulder')));
}
const peito = (b, l) => b.pos('Spine').add(cm(l));
const pior = {}, nota = (nome, lado, r) => { const p = pior[`${nome} ${lado}`] ||= { dobra: 0, falta: -9, giro: [999, -999] }; p.giro = [Math.min(p.giro[0], r.giro), Math.max(p.giro[1], r.giro)]; p.dobra = Math.max(p.dobra, r.dobra); p.falta = Math.max(p.falta, r.falta * 100); };
/* Um braço: preso à arma (`arma` = [altura, lado, rolo] do cano) ou solto (`dedos`, `palma`), com o punho ou a origem da arma `em` cm do peito. */
function braco(nome, b, lado, d, pega) {
  const r = d.arma ? b.segura(arma(...d.arma), peito(b, d.em), pega.direita, d.op) : b.braco(lado, peito(b, d.em), maoCom(d.dedos, d.palma), d.op);
  nota(nome, lado, r); return r;
}
// `k`: quanto da respiração passa; mirando ela não pode balançar o cano
const respira = (b, pose, t, k = 1) => { for (const [n, r] of pose) b.o(n).quaternion.copy(r); for (const o of COLUNA) { const le = CLIPES.respiro.get(`${o}.rotation`); if (le) b.o(o).quaternion.multiply(Q().slerp(Q().fromArray(le(0)).invert().multiply(Q().fromArray(le(t))), k)).normalize(); } b.raiz.updateMatrixWorld(true); };
const guarda = (b) => new Map([...b.ossos].map(([n, o]) => [n, o.quaternion.clone()]));
/* Pistola parada nas duas mãos, com a respiração do idle por cima, sem mexer nos braços. */
function parada(nome, clipe, p, pega, folego = 1) {
  const b = boneco(); corpo(b, clipe, p); braco(nome, b, 'Right', p.D, pega); nota(nome, 'Left', b.naArma('Left', pega.apoio, p.opE));
  const pose = guarda(b); grava(nome, b, RESPIRO_S, [...TRONCO, ...BRACOS], (t) => respira(b, pose, t, folego));
}

/* PISTOLA (aprovadas/mandrake-pistola-*.png). Parado e andando: as duas mãos na altura da cintura, cano para o chão à frente.
   Mirando: braços quase esticados, alça na altura do olho. */
const P = PEGAS.pistol;
const FORA = [15, 60];   // graus: cotovelo para baixo e para fora, do lado do colete como nas pranchas
const BAIXO = { peito: [-8, 3], rosto: [ROSTO.baixo, 0], D: { arma: [-45, 35, 0], em: [-4, -36, 35], op: { abre: 0.07, setor: FORA } }, opE: { abre: 0.07, setor: FORA } };
const MIRA = { peito: [-15, 5], rosto: [ROSTO.mira, 0, 3], ombros: [8, 8], D: { arma: [0, 0, -6], em: [-5, 7.5, 50], op: { abre: 0.07, alto: 1, setor: [60, 80] } }, opE: { abre: 0.05, alto: 1, setor: [60, 85] } };
parada('pistola_baixo', CLIPES.pistola, BAIXO, P);
parada('pistola_mira', CLIPES.pistola, MIRA, P, 0.3);

/* CORRIDA: braços por cima do sprint de porte.glb, na fase dele: a mão vai à frente com o pé do outro lado. `s` 1 = à frente. */
const PASSO = (() => { const b = boneco(), N = 32; let c = 0, s = 0; for (let i = 0; i < N; i++) { b.poe(SPRINT, SPRINT_S * i / N); const v = b.pos('LeftFoot').z - b.pos('RightFoot').z, w = 2 * Math.PI * i / N; c += v * Math.cos(w); s += v * Math.sin(w); } return Math.atan2(s, c) / (2 * Math.PI); })();
const vai = (t, esquerda) => (esquerda ? -1 : 1) * Math.cos(2 * Math.PI * (t / SPRINT_S - PASSO - 0.04));
const mistura = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
/* Punho solto que bombeia: atrás na altura do bolso, à frente na altura do peito. */
const SOLTO = { tras: { em: [27, -25, -14], dedos: [-0.05, -0.3, 0.95] }, frente: { em: [14, -3, 27], dedos: [-0.35, 0.8, 0.5] } };
function bombeia(nome, b, lado, s, k = 1) {
  const m = lado === 'Left' ? 1 : -1, x = 0.5 + 0.5 * s * k, em = mistura(SOLTO.tras.em, SOLTO.frente.em, x), dedos = mistura(SOLTO.tras.dedos, SOLTO.frente.dedos, x);
  braco(nome, b, lado, { em: [em[0] * m, em[1] - 5 * Math.sin(Math.PI * x), em[2]], dedos: [dedos[0] * m, dedos[1], dedos[2]], palma: [-m, 0, 0.1], op: { abre: 0.1, alto: 1 } });
}
{
  const b = boneco();
  grava('pistola_corre', b, SPRINT_S, BRACOS, (t) => {
    b.poe(SPRINT, t % SPRINT_S); const s = vai(t, false);
    braco('pistola_corre', b, 'Right', { arma: [-24 + 5 * s, 42, -8], em: [-16 + s, -26 + 1.5 * s, 20 + 3 * s], op: { abre: 0.13 } }, P); bombeia('pistola_corre', b, 'Left', vai(t, true));
  }, 30);
  grava('solto_corre', b, SPRINT_S, BRACOS, (t) => { b.poe(SPRINT, t % SPRINT_S); bombeia('solto_corre', b, 'Right', vai(t, false), 0.9); bombeia('solto_corre', b, 'Left', vai(t, true)); }, 30);
}

const entre = (tab, t) => { let i = 1; while (i < tab.length - 1 && tab[i][0] < t) i++; const [a, b] = [tab[i - 1], tab[i]]; return [a[1], b[1], suave((t - a[0]) / (b[0] - a[0]))]; };
const mist = (a, b, k) => Object.fromEntries(Object.keys(a).map((n) => [n, mistura(a[n], b[n], k)]));

/* RECARGA (aprovadas/mandrake-pistola-recarregando.png): a pistola sobe para perto do rosto com o cano para cima; a mão esquerda
   puxa o pente, vai à cintura, volta com outro e encaixa. */
const R0 = { peito: [-8, 3, 0], arma: BAIXO.D.arma, em: BAIXO.D.em };
const R1 = { peito: [-6, 3, 0], arma: [40, 25, -5], em: [-6, -3, 34] };
const RECARGA = [[0, R0], [0.26, R1], [0.36, { ...R1, em: [-6, -1.5, 34] }], [0.5, R1], [0.74, { ...R1, peito: [0, 3, 2] }], [1.12, R1], [1.24, { ...R1, em: [-6, -4, 34] }], [1.32, { ...R1, em: [-6, -1, 34] }], [1.6, R0]];
const CINTURA = V(0.17, 0.86, 0.12), MAO_CINTURA = maoCom([-0.1, -0.85, 0.5], [-0.95, 0.1, -0.05]);
{
  const b = boneco(), m = {}, eixo = V(...P.pente.eixo).normalize();
  grava('pistola_recarga', b, BATIDAS_CURTA.total, [...TRONCO, ...BRACOS], (t) => {
    const p = mist(...entre(RECARGA, t)); corpo(b, CLIPES.pistola, { ...p, rosto: rostoNaRecarga(t) }); braco('pistola_recarga', b, 'Right', { arma: p.arma, em: p.em, op: { abre: 0.08, setor: FORA } }, P);
    maoNaRecarga(t, m, BATIDAS_CURTA, PUXAO_CURTO_M);
    const { q, p: o } = b.gun, onde = cm(P.apoio.punho).lerp(cm(P.pente.punho).addScaledVector(eixo, m.puxa), m.pente).applyQuaternion(q).add(o).lerp(CINTURA, m.solto);
    const giro = q.clone().multiply(Q().set(...P.apoio.giro).normalize().slerp(Q().set(...P.pente.giro).normalize(), m.pente)).slerp(MAO_CINTURA, m.solto);
    nota('pistola_recarga', 'Left', b.braco('Left', onde, giro, { abre: 0.09, fecha: 3, setor: FORA }));
  }, 30);
}

/* Pose de mão pelo punho, em cm do peito: presa ao objeto (`arma` = altura, lado e rolo dele) ou solta (`dedos`, `palma`). */
const punho = (em, giro, pega = null) => ({ em, q: pega ? arma(...giro).multiply(Q().set(...pega.direita.giro).normalize()) : maoCom(...giro) });
/* Quadros-chave de corpo inteiro acima do quadril: [instante, { peito, rosto, D, E }]. */
function roteiro(nome, clipe, dur, tab, opD, opE) {
  const b = boneco(), q = Q();
  grava(nome, b, dur, [...TRONCO, ...BRACOS], (t) => {
    const [x, y, k] = entre(tab, t); corpo(b, clipe, { peito: mistura(x.peito, y.peito, k), rosto: mistura(x.rosto, y.rosto, k) });
    for (const [lado, n, o] of [['Right', 'D', opD], ['Left', 'E', opE]]) nota(nome, lado, b.braco(lado, peito(b, mistura(x[n].em, y[n].em, k)), q.copy(x[n].q).slerp(y[n].q, k), o));
  }, 30);
}
function parado(nome, clipe, x, opD, opE) {
  const b = boneco(); corpo(b, clipe, x); nota(nome, 'Right', b.braco('Right', peito(b, x.D.em), x.D.q, opD)); nota(nome, 'Left', b.braco('Left', peito(b, x.E.em), x.E.q, opE));
  const pose = guarda(b); grava(nome, b, RESPIRO_S, [...TRONCO, ...BRACOS], (t) => respira(b, pose, t));
}

/* FACA (aprovadas/mandrake-faca-*.png): lâmina para cima e para a frente na altura da barriga, a outra mão em guarda perto do peito.
   No golpe o braço cruza à frente na altura do ombro e a esquerda recolhe para a barriga; correndo a lâmina fica para a frente. */
const F = PEGAS.knife, op = { abre: 0.1 }, BARRIGA = punho([11, -22, 17], [[-0.95, 0.25, 0.15], [-0.1, 0, -1]]);
const F0 = { peito: [-14, 6, 0], rosto: [-3, 0, 0], D: punho([-13, -22, 20], [42, 24, 40], F), E: punho([20, -1, 26], [[-0.2, 0.93, 0.3], [-0.75, -0.1, 0.65]]) };
parado('faca_baixo', CLIPES.faca, F0, { abre: 0.08 }, op);
roteiro('faca_golpe', CLIPES.faca, GOLPE_S, [[0, F0], [0.11, { ...F0, peito: [-34, 4, 0], D: punho([-29, -3, 8], [40, 0, 10], F) }], [0.23, { ...F0, peito: [20, 9, 0], D: punho([-4, 9, 42], [14, 30, -70], F), E: BARRIGA }],
  [0.34, { ...F0, peito: [26, 9, 0], D: punho([9, 8, 40], [14, 52, -70], F), E: BARRIGA }], [GOLPE_S, F0]], { abre: 0.14, alto: 0.6 }, op);
{
  const b = boneco(), tras = punho([-27, -24, -12], [5, 5, 30], F), frente = punho([-16, -14, 24], [60, 10, 60], F);
  grava('faca_corre', b, SPRINT_S, BRACOS, (t) => { b.poe(SPRINT, t % SPRINT_S); const x = 0.5 + 0.5 * vai(t, false); nota('faca_corre', 'Right', b.braco('Right', peito(b, mistura(tras.em, frente.em, x)).add(cm([0, -4 * Math.sin(Math.PI * x), 0])), tras.q.clone().slerp(frente.q, x), { abre: 0.1, alto: 1 })); bombeia('faca_corre', b, 'Left', vai(t, true)); }, 30);
}

/* GRANADA (sem prancha): na mão direita na altura do peito, com a esquerda no pino. No arremesso a mão vai atrás da cabeça e
   solta à frente dela, no instante em que o jogo cria a granada. */
const N = PEGAS.granada, S = ARREMESSO.total * ARREMESSO.solta, APONTA = punho([15, 6, 38], [[-0.1, 0.35, 0.95], [-0.6, -0.8, 0]]), RECOLHE = punho([18, -16, 20], [[-0.3, 0.6, 0.7], [-0.9, -0.2, 0.2]]);
const G0 = { peito: [-10, 4, 0], rosto: [ROSTO.granada, 0, 0], D: punho([-16, -15, 19], [18, -10, 8], N), E: punho([14, -8, 27], [[-0.9, 0.2, 0.2], [-0.15, -0.5, -0.8]]) };
parado('granada_baixo', CLIPES.faca, G0, { ...op, setor: FORA }, op);
roteiro('granada_arremesso', CLIPES.faca, ARREMESSO.total, [[0, G0], [0.14, { ...G0, E: punho([22, -8, 25], [[-0.6, 0.5, 0.4], [-0.6, -0.3, -0.6]]) }],
  [0.42, { ...G0, peito: [-40, -4, 0], D: punho([-30, 14, -10], [[0.25, 0.85, -0.45], [0.35, 0.4, 0.85]]), E: APONTA }], [S, { ...G0, peito: [6, 8, 0], D: punho([-14, 24, 30], [[0.15, 0.6, 0.8], [0.1, -0.8, 0.6]]), E: RECOLHE }],
  [S + 0.14, { ...G0, peito: [20, 14, 0], D: punho([2, -6, 38], [[0.35, -0.6, 0.72], [0.2, -0.75, -0.6]]), E: RECOLHE }], [ARREMESSO.total, G0]], { abre: 0.14, alto: 0.3, setor: [FORA[0], 150] }, op);

for (const [k, { dobra, falta, giro }] of Object.entries(pior)) console.log(`${k.padEnd(24)} pulso até ${dobra.toFixed(0)}°, cotovelo ${giro.map((x) => x.toFixed(0)).join(' a ')}°, braço falta ${falta.toFixed(1)} cm`);
{ const b = boneco(); b.poe(PARADO, 0); console.log('referência (cm):', ['Spine', 'RightArm', 'RightForeArm', 'RightHand', 'Head', 'LeftArm'].map((o) => `${o} ${b.pos(o).toArray().map((x) => (x * 100).toFixed(0))}`).join(' | ')); }
anim('respiro').dispose();
await pack.doc.transform(prune(), unpartition());
const saida = path.resolve('public/models/anims/porte-curto.glb'), feitos = FONTES.map(([n]) => n).filter((n) => n !== 'respiro');
await gravarPack(pack, saida, feitos);
const bytes = fs.statSync(saida).size;
fs.writeFileSync('public/models/anims/porte-curto.SOURCES.md', `# SOURCES — models/anims/porte-curto.glb\n\n`
  + `Camadas do quadril para cima para pistola, faca e granada em 3ª pessoa, no esqueleto meshy-28 (${bytes} bytes, ${feitos.length} clipes). `
  + `Gerado por \`node tools/build-porte-curto-pack.mjs --library=<biblioteca>/index.json\`; os GLBs intermediários e FBX não são redistribuídos.\n\n`
  + `## Catálogo\n\n| Clipe no pack | ID do catálogo | O que vem dele |\n|---|---|---|\n`
  + `| pistola_baixo, pistola_mira, pistola_corre, pistola_recarga | ${PISTOLA} | de onde partem os ombros e braços |\n`
  + `| faca_baixo, faca_corre, faca_golpe, solto_corre, granada_baixo, granada_arremesso | ${FACA} | de onde partem os ombros e braços |\n`
  + `| pistola_baixo, pistola_mira, faca_baixo, granada_baixo | ${RESPIRO} | respiração do tronco |\n`
  + `| pistola_corre, faca_corre, solto_corre | porte.glb, sprint_rifle | tronco e fase da passada |\n\n`
  + `Tronco, braços e a posição da arma são compostos em \`tools/porte-pose.mjs\` sobre as pranchas aprovadas.\n\n` + LICENCAS.split('\n').filter((l) => !l.includes('ual/*')).join('\n'));
console.log(`PORTE-CURTO ✓ ${feitos.join(', ')}, ${bytes} bytes`);
