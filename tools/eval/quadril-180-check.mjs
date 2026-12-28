#!/usr/bin/env node
/* quadril-180-check.mjs — O CORPO QUE PASSA POR ±180° FICA TORTO?

   POR QUE EXISTE (24/12/2026): o atraso de quadril guardava o rumo antigo sem dar a volta. Ao cruzar
   170° → −170°, o quadril ficava 35° para o lado e o cano da AK 39° fora do rumo, até o corpo voltar.
   O AN9 da tp-anim3p-check.mjs gira 2 rad a partir de um rumo só, longe do ±180°, e não via.

   O QUE MEDE, em node, com buildCharacterModel e GLBs reais: o mesmo roteiro de giro, em corpos
   novos, com rumos iniciais diferentes. O rumo do mapa não pode mudar a pose do corpo, então não há
   limiar escolhido: os quadros têm de ser iguais aos do rumo 0°, a menos do arredondamento.
     QD1 QUADRIL  ctrl.yawLag igual quadro a quadro
     QD2 CANO     ângulo do cano para o rumo do corpo igual quadro a quadro
     QD3 VIVO     o quadril ainda atrasa no giro e alcança depois (limiares do AN9)

   MUTANTES: rumo-sem-volta (as três, é o código de antes) e quadril-colado (QD3).
   uso: node tools/eval/quadril-180-check.mjs [--mutante=<nome>]      Corpos do Studio pedem STUDIO_PACK_ROOT. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCharacterRuntime } from './character-model-node.mjs';
import { characterAssets } from './character-assets-node.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const nome = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10) || '';
const DT = 1 / 60, G = 180 / Math.PI, volta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const CORPOS = ['mandrake', 'padati', 'lobisomem', 'hipster'];
/* [rumo inicial, como o jogo escreve o ângulo]: o jogador local acumula, o respawn e a rede escrevem em ±180°. */
const RUMOS = [[170, 'em ±180°'], [-170, 'em ±180°'], [170, 'acumulado'], [530, 'em ±180°']];
/* [graus de giro, quadros]: degrau para um lado, volta, giro contínuo de uma volta inteira, parado 3 s. */
const ROTEIRO = [[30, 60], [-60, 60], [115, 20], ...Array.from({ length: 90 }, () => [4, 1]), [0, 180]];
const ARREDONDAMENTO_GRAUS = 1e-3;

const MUTANTES = {
  'rumo-sem-volta': { quer: ['QD1', 'QD2', 'QD3'], de: 'const lag = Math.max(-teto, Math.min(teto, resta));',
    para: 'this._yawAntigo = (this._yawAntigo ?? yaw) + excesso + d * Math.min(1, dt * 3.2); const lag = Math.max(-teto, Math.min(teto, yaw - this._yawAntigo));' },
  'quadril-colado': { quer: ['QD3'], de: 'const lag = Math.max(-teto, Math.min(teto, resta));', para: 'const lag = 0;' },
};
if (nome && !MUTANTES[nome]) throw new Error(`mutante desconhecido: ${nome}; há ${Object.keys(MUTANTES).join(', ')}`);

let fonte = fs.readFileSync(path.join(root, 'public/js/glbchars.js'), 'utf8');
if (nome) {
  const { de, para } = MUTANTES[nome];
  if (fonte.split(de).length !== 2) throw new Error(`MUTANTE NÃO APLICOU: ${de}`);
  fonte = fonte.replace(de, para);
}
const { GLTFLoader } = await import(pathToFileURL(path.join(root, 'public/vendor/addons/loaders/GLTFLoader.js')));
GLTFLoader.prototype.load = () => {};
const rt = await createCharacterRuntime(root, fonte);
rt.G.setWeaponModel('ak', (await rt.load('models/weapons/ak.glb')).scene);
const assets = await characterAssets(root, rt, process.env.STUDIO_PACK_ROOT);

function girar(id, inicio, escrita, anda) {
  const { ctrl: c, group: g } = rt.G.buildCharacterModel({ ...rt.CHARACTERS.find((x) => x.id === id) }, { weaponId: 'ak' });
  if (!c?.ikL?.gun) throw new Error(`${id}: corpo sem controlador ou sem arma, nada a medir`);
  c.aimPitch = 0;
  const cano = new rt.THREE.Vector3(), quadros = [];
  let rumo = inicio / G;
  const passo = (n) => { for (let i = 0; i < n; i++) {
    g.rotation.y = escrita === 'acumulado' ? rumo : volta(rumo);
    c.update(DT, anda, !anda, anda * 4.1, false, 0);
    g.updateMatrixWorld(true);
    cano.set(0, 0, 1).transformDirection(c.ikL.gun.matrixWorld);
    quadros.push({ quadril: c.yawLag * G, cano: volta(Math.atan2(cano.x, cano.z) - g.rotation.y) * G });
  } };
  passo(30);
  for (const [graus, n] of ROTEIRO) { rumo += graus / G; passo(n); }
  if (quadros.some((q) => !Number.isFinite(q.quadril) || !Number.isFinite(q.cano))) throw new Error(`${id}: ângulo não finito`);
  return quadros;
}

const falhas = [];
const cobra = (id, ok, texto) => { if (!ok) falhas.push(id); console.log(`${ok ? '✓' : '✗'} ${id} · ${texto}`); };
for (const id of CORPOS) {
  await assets.seed(id, null);
  for (const anda of [0, 1]) {
    const base = girar(id, 0, 'em ±180°', anda), caso = `${id} ${anda ? 'correndo' : 'parado'}`;
    for (const [inicio, escrita] of RUMOS) {
      const outro = girar(id, inicio, escrita, anda), pior = (k) => Math.max(...outro.map((q, i) => Math.abs(q[k] - base[i][k])));
      for (const [regua, k] of [['QD1', 'quadril'], ['QD2', 'cano']]) {
        cobra(regua, pior(k) <= ARREDONDAMENTO_GRAUS, `${caso}, saindo de ${inicio}° ${escrita}: ${k} difere ${pior(k).toFixed(3)}° do mesmo giro saindo de 0°; no fim está em ${outro.at(-1)[k].toFixed(1)}° (era ${base.at(-1)[k].toFixed(1)}°)`);
      }
    }
    const maximo = Math.max(...base.map((q) => Math.abs(q.quadril))) / G, fim = Math.abs(base.at(-1).quadril) / G;
    cobra('QD3', maximo >= 0.25 && fim <= 0.08, `${caso}: quadril atrasa ${maximo.toFixed(2)} rad no giro e termina a ${fim.toFixed(3)} rad`);
  }
}
rt.cleanup();
const caiu = [...new Set(falhas)];
if (nome) {
  const { quer } = MUTANTES[nome], certo = quer.length === caiu.length && quer.every((q) => caiu.includes(q));
  console.log(certo ? `MUTANTE ${nome} REPROVADO em ${caiu.join(', ')}` : `RÉGUA CEGA: ${nome} devia cair em ${quer.join(', ')} e caiu em ${caiu.join(', ') || 'nada'}`);
  process.exit(certo ? 0 : 1);
}
if (caiu.length) console.error('QUADRIL 180 VERMELHO: o atraso de quadril (CharController.update, public/js/glbchars.js) depende do rumo do mapa. O corpo fica torto depois de cruzar ±180°.');
else console.log(`QUADRIL 180 VERDE: ${CORPOS.length} corpos × ${RUMOS.length} rumos`);
process.exit(caiu.length ? 1 : 0);
