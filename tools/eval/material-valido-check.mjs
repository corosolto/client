/* Toda malha dos mapas tem um Material de verdade. O three pula em silêncio a malha cujo "material" é outra coisa.
   Em 25/12/2026 a Piscina entregava a textura no lugar do material em 11 placas, e nenhuma aparecia no jogo.
     MAT1  nenhum `mesh.material` (ou item da lista) fora de THREE.Material
     MAT2  o mapa montou de verdade: sem malha nenhuma, "nenhum erro" não prova nada
     MAT3  toda malha opaca que recebe luz usa material físico: o Lambert não reflete nada, e cinco mapas eram inteiros assim.
           Ficam de fora folha, vidro e tinta (transparente ou recortado), cartaz colado e a silhueta sem névoa do horizonte
   Mutantes: textura-crua -> MAT1 (o `addPlane` da Piscina repassa a textura, como antes do conserto) · piscina-fosca -> MAT3.
   USO: npm run eval:material-valido */
import { register } from 'node:module';

const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice(10);
const MUTANTES = {
  'textura-crua': ['MAT1', 'arte.isTexture ? lam({ map: arte, side: THREE.DoubleSide }) : arte', 'arte'],
  'piscina-fosca': ['MAT3', 'new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...opts })', 'new THREE.MeshLambertMaterial(opts)'],
};
if (MUT && !MUTANTES[MUT]) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }
if (MUT) register(`data:text/javascript,${encodeURIComponent(`export async function load(url, contexto, segue) {
  const r = await segue(url, contexto); if (!/\\/map_piscina\\.js/.test(url)) return r;
  const [, antes, depois] = ${JSON.stringify(MUTANTES[MUT])}, fonte = String(r.source);
  if (fonte.split(antes).length !== 2) throw new Error('mutante ${MUT} não aplicou');
  return { ...r, source: fonte.replace(antes, () => depois) };
}`)}`);
const { THREE, MAPS, MAP_IDS, carregaMapa, initTextures, seedRandom } = await import('./harness.mjs');
const T = initTextures(), caiu = [];
for (const id of MAP_IDS) {
  await carregaMapa(id); seedRandom(12345);
  const cena = new THREE.Scene(); MAPS[id].build(cena, T);
  const malhas = []; cena.traverse((o) => { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) malhas.push(o); });
  const ruins = malhas.filter((o) => [o.material].flat().some((m) => !m?.isMaterial));
  if (!malhas.length) caiu.push(`MAT2 ${id}: o mapa não montou malha nenhuma`);
  for (const o of ruins.slice(0, 4)) caiu.push(`MAT1 ${id}: ${o.geometry?.type} em ${o.position.toArray().map((v) => +v.toFixed(1)).join(', ')} recebeu ${[o.material].flat()[0]?.constructor?.name}`);
  const foscos = malhas.filter((o) => !o.name.startsWith('decal:') && [o.material].flat().some((m) => (m?.isMeshLambertMaterial || m?.isMeshPhongMaterial) && !m.transparent && !m.alphaTest && m.fog !== false));
  if (foscos.length) caiu.push(`MAT3 ${id}: ${foscos.length} de ${malhas.length} malhas sem material físico (ex.: ${foscos[0].name || foscos[0].geometry?.type} em ${foscos[0].position.toArray().map((v) => +v.toFixed(1)).join(', ')})`);
  if (ruins.length > 4) caiu.push(`MAT1 ${id}: mais ${ruins.length - 4}`);
}
for (const f of caiu) console.log(`  FALHA ${f}`);
if (MUT) { const sentiu = caiu.some((f) => f.startsWith(`${MUTANTES[MUT][0]} piscina_treta:`)); console.log(sentiu ? `mutante ${MUT} reprovado como devia` : `mutante ${MUT} passou batido`); process.exit(sentiu ? 0 : 1); }
if (!caiu.length) console.log(`  ok   MAT1 MAT2 MAT3 · ${MAP_IDS.length} mapas, toda malha com material de verdade e, se é opaca, físico`);
process.exit(caiu.length ? 1 : 0);
