// Confere uma P1 gerada contra o que a skill qualidade-personagem §10 dá em número, e grava as
// derivadas que se olham (§0.1 silhueta, §0.2 20 m, grade de cabeças).
//
// Uso:
//   node tools/personagens/blueprint-check.mjs <ficha.json> --traco <p1-traco.png> [--cor <p1-cor.png>] [--out <dir>]
//
// Sai 0 quando passa, 1 quando reprova, 2 em erro de uso. O que não é medível por imagem
// (olhos, queixo, ombro, cintura, virilha, joelho; mesmas peças do mesmo lado) sai como NÃO MEDIDO.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dentroDe, exige, gravar20m, gravarGradeDeCabecas, gravarSilhueta, iou, IOU_COR_MIN, lerMascara, medirTurnaround } from './blueprint.mjs';

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
const fichaPath = argv.find((a) => a.endsWith('.json'));
const traco = arg('traco');
if (!fichaPath || !traco) { console.error('uso: blueprint-check.mjs <ficha.json> --traco <png> [--cor <png>] [--out <dir>]'); process.exit(2); }
const ficha = JSON.parse(readFileSync(fichaPath, 'utf8'));
let out;
try { exige(ficha); out = arg('out') || dentroDe('/tmp/blueprint-check', ficha.id); } catch (e) { console.error(`ERRO: ${e.message}`); process.exit(2); }
mkdirSync(out, { recursive: true });

const mTraco = await lerMascara(traco);
const medida = medirTurnaround(mTraco);
const falhas = [...medida.falhas];
const pct = (v) => `${(v * 100).toFixed(1)} %`;
console.log(`${ficha.id} · P1 traço ${mTraco.w}×${mTraco.h} · vistas ${medida.vistas.length}`);
console.log(`  erro entre vistas: topo ${pct(medida.erros.topo)} · chão ${pct(medida.erros.chao)} · altura ${pct(medida.erros.altura)}`);

await gravarSilhueta(mTraco, join(out, 'silhueta.png'));
if (medida.vistas.length) {
  await gravar20m(traco, medida.vistas[0], join(out, '20m.png'));
  await gravarGradeDeCabecas(traco, medida, ficha.blueprint.cabecas, join(out, 'grade-cabecas.png'));
}

const cor = arg('cor');
if (cor) {
  const mCor = await lerMascara(cor, { w: mTraco.w, h: mTraco.h });
  const v = iou(mTraco, mCor);
  console.log(`  silhueta cor × traço: IoU ${v.toFixed(3)} (corte ${IOU_COR_MIN})`);
  if (v < IOU_COR_MIN) falhas.push(`cor redesenhou o traço: IoU ${v.toFixed(3)} < ${IOU_COR_MIN} (skill §10.3)`);
  await gravarSilhueta(mCor, join(out, 'silhueta-cor.png'));
  if (medida.vistas.length) await gravar20m(cor, medida.vistas[0], join(out, '20m-cor.png'));
}

console.log(`  NÃO MEDIDO (olhar em ${out}): grade-cabecas.png — a cabeça ocupa uma das ${ficha.blueprint.cabecas} faixas? silhueta.png e 20m.png — dá para dizer quem é e para onde olha? Mesmas peças do mesmo lado nas três vistas?`);
for (const f of falhas) console.log(`  REPROVA: ${f}`);
console.log(falhas.length ? 'BLUEPRINT VERMELHO' : 'BLUEPRINT VERDE (parte medida)');
process.exit(falhas.length ? 1 : 0);
