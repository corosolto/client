/* O vidro dos props não pode custar a cena inteira de novo.
   Material com `transmission` manda o three redesenhar tudo que é opaco num alvo extra, em todo quadro e com programa próprio:
   em 25/12/2026 eram 43 dos 149 programas da Loja, e os carros do acervo traziam isso nos vidros e nas lanternas.
   VSP1 modelo que chega pelo carregador do mapa, com transmissão no GLB, não deixa material com transmissão nem na cópia nem no lote.
   VSP2 o vidro continua vidro: transparente, opacidade até 0,75, e a do acervo não muda quando já é de vidro.
   VSP3 a régua mede o acervo de verdade: há GLB com transmissão nele.
   Uso: node --no-warnings tools/eval/vidro-sem-passe-check.mjs [--mutante=nome] [--self-test] */
import fs from 'node:fs'; import { registerHooks } from 'node:module'; import { spawnSync } from 'node:child_process';

const MUTANTES = {
  'com-passe': ['VSP1', 'm.transmission = 0;', ''],
  'fora-do-carregador': ['VSP1', 'guarda(id, g.scene);', '_base.set(id, g.scene);'],
  'vidro-tapado': ['VSP2', 'if (m.opacity > 0.75) m.opacity = 0.4;', ''],
  'vidro-refeito': ['VSP2', 'if (m.opacity > 0.75) m.opacity = 0.4;', 'm.opacity = 0.4;'],
};
const nome = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10), troca = MUTANTES[nome];
if (nome && !troca) { console.error(`mutante desconhecido: ${nome}`); process.exit(2); }
if (process.argv.includes('--self-test')) {
  let ruins = 0;
  for (const [a, quer, regra] of [[[], 0], ...Object.entries(MUTANTES).map(([n, [r]]) => [[`--mutante=${n}`], 1, r])]) {
    const r = spawnSync(process.execPath, ['--no-warnings', process.argv[1], ...a], { encoding: 'utf8' }), certo = r.status === quer && (!regra || new RegExp(`^XX ${regra} `, 'm').test(r.stdout));
    if (!certo) ruins++; console.log(`${certo ? 'ok' : 'XX'} ${(a[0] || 'normal').padEnd(30)} saiu ${r.status}${regra ? `, tem de morder ${regra}` : ''}`); if (!certo) console.log(r.stdout, r.stderr.slice(-600));
  }
  process.exit(ruins ? 1 : 0);
}
let encaixou = !troca;
registerHooks({ load(url, ctx, segue) {
  const r = segue(url, ctx); if (!troca || !url.includes('/public/js/mapprops.js')) return r;
  const s = String(r.source); encaixou = s.split(troca[1]).length === 2; return { ...r, source: s.replace(troca[1], troca[2]) };
} });

const DIR = 'public/models/props', acervo = [];
for (const f of fs.readdirSync(DIR).filter((n) => n.endsWith('.glb'))) {
  const b = fs.readFileSync(`${DIR}/${f}`); if (b.readUInt32LE(0) !== 0x46546C67) continue;
  const mats = (JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()).materials || []).filter((m) => m.extensions?.KHR_materials_transmission);
  if (mats.length) acervo.push([f.slice(0, -4), mats]);
}
// o mesmo material do acervo num triângulo sem textura: é o que o Node consegue abrir
const glb = (mats) => {
  const materials = mats.map((m) => ({ name: m.name, alphaMode: m.alphaMode, pbrMetallicRoughness: { baseColorFactor: m.pbrMetallicRoughness?.baseColorFactor }, extensions: { KHR_materials_transmission: { transmissionFactor: m.extensions.KHR_materials_transmission.transmissionFactor } } }));
  const bin = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer);
  const js = { asset: { version: '2.0' }, extensionsUsed: ['KHR_materials_transmission'], materials, buffers: [{ byteLength: 36 }], bufferViews: [{ buffer: 0, byteLength: 36 }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
    meshes: materials.map((_, i) => ({ primitives: [{ attributes: { POSITION: 0 }, material: i }] })), nodes: materials.map((_, i) => ({ mesh: i })), scenes: [{ nodes: materials.map((_, i) => i) }], scene: 0 };
  let t = JSON.stringify(js); t = t.padEnd(Math.ceil(Buffer.byteLength(t) / 4) * 4 + (t.length - Buffer.byteLength(t))); const j = Buffer.from(t), h = Buffer.alloc(20), c = Buffer.alloc(8);
  h.writeUInt32LE(0x46546C67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + bin.length, 8); h.writeUInt32LE(j.length, 12); h.writeUInt32LE(0x4E4F534A, 16); c.writeUInt32LE(bin.length, 0); c.writeUInt32LE(0x004E4942, 4);
  return Buffer.concat([h, j, c, bin]);
};
globalThis.self = globalThis; globalThis.ProgressEvent ??= class { constructor(t, o) { Object.assign(this, { type: t }, o); } };
globalThis.Request = class { constructor(url) { this.url = String(url); } };
const pedidos = new Map(acervo.map(([id, m]) => [`props/${id}.glb`, glb(m)]));
globalThis.fetch = async (r) => { const k = [...pedidos.keys()].find((x) => r.url.includes(x)); return k ? new Response(pedidos.get(k), { status: 200 }) : new Response('', { status: 404 }); };

const THREE = await import('three'), P = await import('../../public/js/mapprops.js');
await P.preloadMapProps(acervo.map(([id]) => id), { required: true });
let falha = !encaixou; if (!encaixou) console.log('XX MUTANTE não encaixou');
const diz = (id, ok, msg) => { if (!ok) falha = true; console.log(`${ok ? 'ok' : 'XX'} ${id} ${msg}`); };
const deCena = (raiz) => { const s = []; raiz.traverse((o) => { if (o.isMesh) s.push(...[o.material].flat()); }); return s; };
let passe = [], tapado = [], mudou = [], vistos = 0;
for (const [id, mats] of acervo) {
  const lote = new P.PropBatch(), raiz = new THREE.Group(); lote.add(id, {}); lote.build(raiz);
  for (const [onde, saiu] of [['cópia', deCena(P.placeProp(id))], ['lote', deCena(raiz)]]) for (const m of saiu) {
    vistos++; const era = mats.find((x) => x.name === m.name)?.pbrMetallicRoughness?.baseColorFactor?.[3] ?? 1;
    if (m.transmission > 0) passe.push(`${id}/${m.name} (${onde})`);
    if (!m.transparent || m.opacity > 0.75) tapado.push(`${id}/${m.name} ${m.opacity}`);
    if (era <= 0.75 && Math.abs(m.opacity - era) > 1e-6) mudou.push(`${id}/${m.name} ${era} -> ${m.opacity}`);
  }
}
const lista = (l) => (l.length ? `${l.length}, ex.: ${l.slice(0, 3).join('; ')}` : 'nenhum');
diz('VSP1', !passe.length, `material que redesenha a cena: ${lista(passe)} (de ${vistos} vistos). Conserto: todo modelo entra por \`guarda\`, em mapprops.js`);
diz('VSP2', !tapado.length && !mudou.length, `vidro tapado: ${lista(tapado)} · opacidade do acervo trocada: ${lista(mudou)}`);
diz('VSP3', acervo.length >= 1 && vistos >= acervo.length * 2, `${acervo.length} modelos do acervo trazem transmissão no arquivo`);
process.exit(falha ? 1 : 0);
