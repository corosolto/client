#!/usr/bin/env node
/* A pegada do mandrake no lobby com `?porte=` ligado: a mesma do jogo, com as mãos fechadas.
   POR QUE EXISTE (24/12/2026): o Ruben testou a prévia com a chave e escreveu que "a empunhadura continua errada": o porte
   novo só valia dentro da partida, e a vitrine (`opts.preview`) seguia com a palma esquerda aberta por baixo da AK. Medido
   com esta régua no jogo de antes: ponta de dedo a 6,7 cm da arma na esquerda e 11,1 na direita, e a arma a 19° da pegada do jogo.
     LG1  toda ponta de dedo a no máximo 3 cm da arma (o corte de PT4 em porte-3p-check.mjs).
     LG2  o polegar fica do outro lado: na esquerda ele está à esquerda do guarda-mão e os dedos à direita; na direita ele
          passa por trás do punho para o lado esquerdo.
     LG3  indicador direito fora do gatilho, a 2 cm ou mais (o corte de PT12).
     LG4  a arma na mão gira no máximo 3° em relação ao jogo (o corte de PT1).
     LG5  a arma não encolhe na tela: na câmera do lobby (ensurePreview e pvSetChar em public/js/main.js) ela aparece com ao menos os
          pixels de hoje, e o cano aponta para cima, como no print do Ruben (coronha em (370,590), boca em (850,435): 18°, com
          metade dele de folga para cada lado.
     LG6  nada salta: 0,5 cm entre dois quadros (o corte de LP1), já no primeiro quadro desenhado.
     LG7  a mão do gatilho fecha no punho: a dobra dos três dedos passa no máximo 2,4 cm da quina da frente dele e o indicador
          dobra até 15° (os cortes e a prancha de PT36 e PT37). Na etapa 5 passava 3,5 cm.
   uso: node tools/eval/lobby-pegada-check.mjs [--mutante=<nome>] [--self-test] */
import { escolheMutante, monta, medidas, maoDoGatilho, placar, G } from './lib/porte-corpo.mjs';
import { retrato, ARMA } from './lib/porte-retrato.mjs';
const GLB = 'js/glbchars.js', PORTE = 'js/porte3p.js', MAOS = 'js/porte-maos.js';
const mutante = escolheMutante({
  'vitrine-de-fora': ['LG1', GLB, 'if (comPorte && ctrl.tpMount', 'if (comPorte && !opts.preview && ctrl.tpMount'],
  'esquerda-aberta': ['LG1', PORTE, "this._forma('mao_Left', fecha * (1 - noPente));", "this._forma('mao_Left', 0);"],
  'polegar-junto': ['LG2', MAOS, 'poseDedao: [62, 30, -22, 14, -14]', 'poseDedao: [-60, 0, 0, 0, 0]'],
  'dedo-no-gatilho': ['LG3', PORTE, "this._forma('gatilho', this.k);", "this._forma('gatilho', 1);"],
  'pulso-de-antes': ['LG4', PORTE, "nome === this.baixa || (nome === 'run'", "(nome === 'run'"],
  'cano-na-camera': ['LG5', PORTE, "vitrine ? 'vitrine' : 'idle_baixo'", "vitrine ? 'idle_baixo' : 'idle_baixo'"],
  'mao-adiante': ['LG7', PORTE, '(-2.824, 9.694, 2.912)', '(-2.824, 7.9, 2.912)'],
  'nasce-de-outra-pose': ['LG6', GLB, "if (ids.some(temPorte)) await Promise.all([carregaPorte(), ids.includes('mandrake') ? fontesDoCurto() : fontesDoPorte()]).catch(() => {});", ''],
});
const { regra, fecha } = placar(), CHAVE = '?porte=1234';
const vit = await monta(CHAVE, { preview: true, mutante }), v = medidas(vit), jogo = medidas(await monta(CHAVE, { mutante })), hoje = await monta('?porte=0', { preview: true, mutante }), h = medidas(hoje);
v.anda(150); jogo.anda(150); h.anda(150);
const GUARDA = v.regiao((p) => p.y > 4.5 && p.z > 19 && p.z < 31), PUNHO = v.regiao((p) => p.y < 4.4 && p.z > -10.5 && p.z < -3), GATILHO = v.regiao((p) => p.x > 0.5 && p.x < 1.2 && p.y > 1.4 && p.y < 3.6 && p.z > -2.2 && p.z < -0.9);
const longe = (lado, nuvem, l = v.PONTAS[lado].slice(+(lado === 'Right'), 4)) => Math.max(...l.map((i) => v.perto(v.naArma(i), nuvem)));
{ const e = longe('Left', GUARDA), d = longe('Right', PUNHO); regra('LG1', e <= 3 && d <= 3, `ponta de dedo mais longe da arma: esquerda ${e.toFixed(1)} cm, direita ${d.toFixed(1)} cm (≤3)`); }
{ const meio = (l) => (Math.min(...l) + Math.max(...l)) / 2, eixo = meio(GUARDA.map((p) => p.x)), x = (i) => v.naArma(i).x - eixo, pol = x(v.PONTAS.Left[4]), falange = Math.max(...v.mao('Left').filter(([, p]) => p.y > 13 && p.y < 15).map(([i]) => x(i))), d = x(v.PONTAS.Right[4]);
  regra('LG2', pol > 0 && falange < 0 && d > 0, `do meio do guarda-mão, o polegar esquerdo está ${pol.toFixed(1)} cm para a esquerda e as falanges dos outros dedos ao menos ${(-falange).toFixed(1)} para a direita; o polegar direito, ${d.toFixed(1)} para a esquerda (>0)`); }
{ const d = v.perto(v.naArma(v.PONTAS.Right[0]), GATILHO); regra('LG3', d >= 2, `indicador a ${d.toFixed(1)} cm do gatilho (≥2)`); }
{ const a = v.naMao().angleTo(jogo.naMao()) * G; regra('LG4', a <= 3, `a arma na mão está a ${a.toFixed(1)}° da pegada do jogo (≤3)`); }
{ const { THREE, c } = vit, cam = new THREE.PerspectiveCamera(34, 1, 0.1, 20); cam.position.set(0, 1.3, 3.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.4); cam.lookAt(0, 0.92, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  const px = (m, ctrl) => retrato({ THREE, grupo: ctrl.group, arma: m.gun, cam, W: 600, H: 600 }).visto(ARMA), a = px(v, c), b = px(h, hoje.c); regra('LG5', a >= b && v.sobe() >= 9 && v.sobe() <= 27, `na câmera do lobby a arma aparece em ${a} px (hoje ${b}) e o cano sobe ${v.sobe().toFixed(0)}° (9 a 27)`); }
{ const m = await monta(CHAVE, { preview: true, mutante, espera: false }), k = medidas(m), olha = ['LeftHand', 'RightHand', 'LeftForeArm', 'RightForeArm'], antes = new Map(); let salto = 0, onde = 0;
  for (let i = 0; i < 420; i++) { k.anda(1); if (i === 60) await new Promise((r) => setTimeout(r, 400)); for (const n of olha) { const p = k.lugar(n); if (antes.has(n)) { const d = p.distanceTo(antes.get(n)) * 100; if (d > salto) { salto = d; onde = i; } } antes.set(n, p); } }
  regra('LG6', salto <= 0.5 && m.c.porte?.pronto === true, `o maior salto entre dois quadros é ${salto.toFixed(2)} cm, no quadro ${onde} (≤0,5)`); }
{ const { dobras, indicador } = maoDoGatilho(v, PUNHO), m = dobras.reduce((a, b) => a + b) / 3; regra('LG7', m <= 2.4 && indicador <= 15, `a dobra dos três dedos passa ${m.toFixed(1)} cm da quina da frente do punho (prancha 1,3, corte 2,4) e o indicador dobra ${indicador.toFixed(0)}° (≤15°)`); }
fecha();
