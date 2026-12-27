/* A cabeça de cada corpo do elenco na pose em que ele é alvo, com o glbchars.js real em Node.
   A pose é AK na mão, mirando, parado e olhando no nível: é a do duelo, e desde o porte de 24/12
   ela põe a cabeça 14 a 23 cm à frente do idle sem arma, que era a pose da tabela de outubro. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../harness.mjs';
import { createCharacterRuntime } from '../character-model-node.mjs';
import { characterAssets } from '../character-assets-node.mjs';
import { ajustar, peleDaCabeca, silhuetas } from './cabeca-malha.mjs';

const { GLTFLoader } = await import('../../../public/vendor/addons/loaders/GLTFLoader.js');   // depois do harness, que aponta `three` para o vendor
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const EIXOS = ['y', 'f', 'l', 'rx', 'ry', 'rz'];
/* O corpo respira ±1 cm nessa pose: a medida é a média de FASES instantes de um ciclo inteiro do
   clipe, depois de ASSENTA quadros (o fade de entrada termina antes de 1 s). O maior e o menor
   saem: o `idle` compartilhado vira a cabeça 20° por um quadro em t = 2,40 s (et, esbirro, gotinha). */
const ARMA = 'ak', ASSENTA = 40, FASES = 9, DT = 1 / 30;

const troca = (texto, de, para) => {
  if (texto.split(de).length !== 2) throw new Error(`glbchars.js mudou, ajuste cabeca-corpo.mjs: ${de}`);
  return texto.replace(de, para);
};

/** { medidas: { id: { y, f, l, rx, ry, rz, queixo, topo, frente, lado } }, semPack: [ids] } */
export async function medeElenco({ packRoot = process.env.STUDIO_PACK_ROOT } = {}) {
  const pes = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/models/anims/foot-offsets.json'), 'utf8')).offsets;
  let fonte = fs.readFileSync(path.join(ROOT, 'public/js/glbchars.js'), 'utf8');
  fonte = troca(fonte, 'let _footOff = null;', `let _footOff = ${JSON.stringify(pes)};`);
  fonte = troca(fonte, "if (qp.get('feet') !== '0') {", 'if (false) {');
  const rt = await createCharacterRuntime(ROOT, fonte);
  GLTFLoader.prototype.load = (url, ok, _, erro) => { rt.load(url.replace(/\?.*/, '').replace(/^\//, '')).then(ok, erro); };
  rt.G.setWeaponModel(ARMA, (await rt.load(`models/weapons/${ARMA}.glb`)).scene);
  const assets = await characterAssets(ROOT, rt, packRoot);
  const { CHARACTER_RELEASES } = await import('../../../public/js/data/content-releases.js');
  const medidas = {}, semPack = [];
  for (const def of rt.CHARACTERS.filter((c) => rt.G.GLB_CHARS.has(c.id)).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (CHARACTER_RELEASES[def.id] && !packRoot) { semPack.push(def.id); continue; }
    await assets.seed(def.id);
    // QUAIS vértices são cabeça sai do idle sem arma; ONDE eles estão, da pose de duelo.
    const solto = rt.G.buildCharacterModel(def, { weapon: false });
    solto.ctrl.aimPitch = 0;
    for (let i = 0; i < 10; i++) solto.ctrl.update(DT, 0, false, 0);
    const pele = peleDaCabeca(rt.THREE, solto);
    const m = rt.G.buildCharacterModel(def, { weaponId: ARMA }), { ctrl } = m;
    for (let i = 0; i < 500 && ctrl.porte && !ctrl.porte.pronto && !ctrl.porte.erro; i++) await new Promise((r) => setTimeout(r, 10));
    if (ctrl.porte && !ctrl.porte.pronto) throw ctrl.porte.erro || new Error(`${def.id}: o porte não ficou pronto`);
    ctrl.aimPitch = 0;
    const anda = (s) => { for (let r = s; r > 1e-9; r -= DT) ctrl.update(Math.min(r, DT), 0, true, 0); };
    anda(ASSENTA * DT);
    const passo = ctrl.cur.getClip().duration / FASES, fases = [];
    for (let k = 0; k < FASES; k++) {
      anda(passo);
      const r = silhuetas(rt.THREE, m, pele);
      fases.push({ ...r, ...ajustar(r) });
    }
    const media = Object.fromEntries(EIXOS.map((k) => {
      const v = fases.map((x) => x[k]).sort((a, b) => a - b).slice(1, -1);
      return [k, +(v.reduce((s, x) => s + x, 0) / v.length).toFixed(3)];
    }));
    // As cláusulas de raio precisam de uma silhueta: a do instante mais perto da média.
    const longe = (x) => EIXOS.reduce((s, k) => s + (x[k] - media[k]) ** 2, 0);
    const { queixo, topo, frente, lado } = fases.reduce((a, b) => (longe(b) < longe(a) ? b : a));
    medidas[def.id] = { ...media, queixo, topo, frente, lado };
  }
  return { medidas, semPack };
}
