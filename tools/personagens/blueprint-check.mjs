// Confere uma P1 gerada contra o que a skill qualidade-personagem §10 dá em número, e grava as
// derivadas que se olham (§0.1 silhueta, §0.2 20 m, grade de cabeças).
//
// Uso:
//   node tools/personagens/blueprint-check.mjs <ficha.json> --traco <p1-traco.png> [--cor <p1-cor.png>] [--out <dir>]
//   Sem --out as derivadas vão para um diretório novo desta execução, impresso na saída.
//
// Sai 0 quando passa, 1 quando reprova, 2 em erro de uso. O que não é medível por imagem
// (olhos, queixo, ombro, cintura, virilha, joelho; mesmas peças do mesmo lado) sai como NÃO MEDIDO.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { abrirDestino, conferirDestino, escalarVista, escreverDentro, exige, iou, IOU_COR_MIN, lerMascara, medirTurnaround, png20m, pngGradeDeCabecas, pngSilhueta } from './blueprint.mjs';

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
const fichaPath = argv.find((a) => a.endsWith('.json'));
const traco = arg('traco');
if (!fichaPath || !traco) { console.error('uso: blueprint-check.mjs <ficha.json> --traco <png> [--cor <png>] [--out <dir>]'); process.exit(2); }
const ficha = JSON.parse(readFileSync(fichaPath, 'utf8'));
const recusa = (e) => { console.error(`ERRO: ${e.message}`); process.exit(2); };
try { exige(ficha); if (arg('out')) conferirDestino(arg('out')); } catch (e) { recusa(e); }

const mTraco = await lerMascara(traco);
const medida = medirTurnaround(mTraco);
const falhas = [...medida.falhas];
const pct = (v) => `${(v * 100).toFixed(1)} %`;
console.log(`${ficha.id} · P1 traço ${mTraco.w}×${mTraco.h} · vistas ${medida.vistas.length}`);
console.log(`  erro entre vistas: topo ${pct(medida.erros.topo)} · chão ${pct(medida.erros.chao)} · altura ${pct(medida.erros.altura)}`);

const derivadas = [['silhueta.png', await pngSilhueta(mTraco)]];
if (medida.vistas.length) {
  derivadas.push(['20m.png', await png20m(traco, medida.vistas[0])]);
  derivadas.push(['grade-cabecas.png', await pngGradeDeCabecas(traco, medida, ficha.blueprint.cabecas)]);
}

const cor = arg('cor');
if (cor) {
  const mCor = await lerMascara(cor, { w: mTraco.w, h: mTraco.h });
  const v = iou(mTraco, mCor);
  console.log(`  silhueta cor × traço: IoU ${v.toFixed(3)} (corte ${IOU_COR_MIN})`);
  if (v < IOU_COR_MIN) falhas.push(`cor redesenhou o traço: IoU ${v.toFixed(3)} < ${IOU_COR_MIN} (skill §10.3)`);
  derivadas.push(['silhueta-cor.png', await pngSilhueta(mCor)]);
  if (medida.vistas.length) {
    const { width: w, height: h } = await sharp(cor).metadata();
    derivadas.push(['20m-cor.png', await png20m(cor, escalarVista(medida.vistas[0], mTraco, { w, h }))]);
  }
}

let out;
try {
  out = abrirDestino(arg('out'), `blueprint-check-${ficha.id}-`);
  for (const [nome, png] of derivadas) escreverDentro(out, nome, png, { sobrescreve: true });
} catch (e) { recusa(e); }
console.log(`derivadas em ${out}`);
console.log(`  NÃO MEDIDO (olhar em ${out}): grade-cabecas.png — a cabeça ocupa uma das ${ficha.blueprint.cabecas} faixas? silhueta.png e 20m.png — dá para dizer quem é e para onde olha? Mesmas peças do mesmo lado nas três vistas?`);
for (const f of falhas) console.log(`  REPROVA: ${f}`);
console.log(falhas.length ? 'BLUEPRINT VERMELHO' : 'BLUEPRINT VERDE (parte medida)');
process.exit(falhas.length ? 1 : 0);
