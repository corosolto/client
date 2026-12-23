#!/usr/bin/env node
/* PROVA (23/12/2026): monta public/models/anims/porte.glb, os clipes de porte do fuzil em 3ª pessoa no
   esqueleto meshy-28 de referência. Mesmo caminho do extras.glb (tools/anim-pack.mjs); nenhum FBX passa aqui.
   Uso: node tools/build-porte-pack.mjs --library=<caminho>/library/index.json */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { prune, unpartition } from '@gltf-transform/functions';
import { lerBiblioteca, montarPack, gravarPack, LICENCAS } from './anim-pack.mjs';

const { index, libraryDir, clipsOut } = lerBiblioteca(process.argv,
  'uso: node tools/build-porte-pack.mjs --library=<caminho>/library/index.json');
const FONTES = Object.freeze([
  ['sprint_rifle', 'mixamo/pro-rifle-pack/sprint-forward'],
  ['idle_baixo', 'mixamo/loose/stop-walking-with-rifle'],
  ['idle_mira', 'mixamo/pro-rifle-pack/idle-aiming'],
  ['respiro', 'mixamo/pro-rifle-pack/idle'],
]);
/* O parado de cano baixo é um quadro só (o fim da parada), escolhido na referência de pose. Congelado vira
   estátua: a respiração do idle do mesmo pacote entra por cima, só do quadril para cima, sem mexer nos pés. */
const QUADRO_BAIXO_S = 2.1;
const RESPIRA = /^(Spine|Spine01|Spine02|neck|Head|LeftShoulder|RightShoulder)$/;

const pack = await montarPack({ index, libraryDir, clipsOut, fontes: FONTES,
  validar(nome, meta) {
    const qa = Object.entries(meta.qa || {});
    if (!qa.length || qa.some(([, v]) => v.verdict !== 'pass')) throw new Error(`${nome}: QA de conversão não aprovada`);
  } });
const raiz = pack.doc.getRoot();
const anim = (nome) => raiz.listAnimations().find((a) => a.getName() === nome);
const canais = (a) => new Map(a.listChannels().map((c) => [`${c.getTargetNode().getName()}.${c.getTargetPath()}`, c.getSampler()]));
const amostra = (s, t) => {
  const tempos = s.getInput().getArray(), v = s.getOutput().getArray(), n = s.getOutput().getElementSize();
  let i = 0;
  while (i < tempos.length - 2 && tempos[i + 1] <= t) i++;
  const j = Math.min(i + 1, tempos.length - 1), k = j === i ? 0 : Math.min(1, Math.max(0, (t - tempos[i]) / (tempos[j] - tempos[i])));
  const a = Array.from(v.slice(i * n, i * n + n)), b = Array.from(v.slice(j * n, j * n + n));
  if (n === 4) return new THREE.Quaternion().fromArray(a).slerp(new THREE.Quaternion().fromArray(b), k);
  return new THREE.Vector3().fromArray(a).lerp(new THREE.Vector3().fromArray(b), k);
};
const respiro = canais(anim('respiro')), baixo = canais(anim('idle_baixo')), dur = pack.metas.find((m) => m.nome === 'respiro').meta.duration;
const buffer = raiz.listBuffers()[0], N = Math.round(dur * 30) + 1;
const tempos = pack.doc.createAccessor('idle_baixo_t').setType('SCALAR').setBuffer(buffer)
  .setArray(Float32Array.from({ length: N }, (_, i) => dur * i / (N - 1)));
for (const [chave, s] of baixo) {
  const pose = amostra(s, QUADRO_BAIXO_S), n = s.getOutput().getElementSize(), saida = new Float32Array(N * n);
  const vivo = n === 4 && RESPIRA.test(chave.split('.')[0]) ? respiro.get(chave) : null, q0 = vivo && amostra(vivo, 0).invert();
  for (let i = 0; i < N; i++) {
    const v = vivo ? pose.clone().multiply(q0.clone().multiply(amostra(vivo, dur * i / (N - 1)))).normalize() : pose;
    v.toArray(saida, i * n);
  }
  s.setInput(tempos).setInterpolation('LINEAR')
    .setOutput(pack.doc.createAccessor(`idle_baixo_${chave}`).setType(n === 4 ? 'VEC4' : 'VEC3').setBuffer(buffer).setArray(saida));
}
anim('respiro').dispose();
await pack.doc.transform(prune(), unpartition());
const saida = path.resolve('public/models/anims/porte.glb');
const nomes = await gravarPack(pack, saida, ['sprint_rifle', 'idle_baixo', 'idle_mira']);
const bytes = fs.statSync(saida).size;
fs.writeFileSync('public/models/anims/porte.SOURCES.md', `# SOURCES — models/anims/porte.glb\n\n`
  + `PROVA. Clipes de porte do fuzil em 3ª pessoa no esqueleto meshy-28 (${bytes} bytes, ${nomes.length} clipes). `
  + `Gerado por \`node tools/build-porte-pack.mjs --library=<biblioteca>/index.json\`; os GLBs intermediários e FBX não são redistribuídos. `
  + `O jogo adapta cada clipe ao corpo no primeiro uso.\n\n## Catálogo\n\n| Clipe no pack | ID do catálogo | Uso |\n|---|---|---|\n`
  + `| sprint_rifle | mixamo/pro-rifle-pack/sprint-forward | corrida, laço de 0,5 s |\n`
  + `| idle_baixo | mixamo/loose/stop-walking-with-rifle, quadro de ${QUADRO_BAIXO_S} s | parado com cano baixo |\n`
  + `| idle_baixo (respiração) | mixamo/pro-rifle-pack/idle | variação do tronco por cima do quadro parado |\n`
  + `| idle_mira | mixamo/pro-rifle-pack/idle-aiming | parado mirando |\n\n` + LICENCAS.split('\n').filter((l) => !l.includes('ual/*')).join('\n'));
console.log(`PORTE-PACK ✓ ${nomes.join(', ')}, ${bytes} bytes`);
