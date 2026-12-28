/* Arma paga em 1ª pessoa sem letreiro, sem corpo branco e sem peça de recarga solta (extensão do AUD1).
   VR1 letreiro some da cor e da aspereza das três granadas, no carregador real do pacote;
   VR2 nenhum corpo de arma com albedo de folha de papel; VR3 pente da tavor sem degradê;
   VR4 clipe emprestado só aparece na recarga.
   Limiares medidos nos GLB servidos (vm-materiais-censo.json) e nas texturas reais:
     node tools/eval/vm-retoque-check.mjs --real=<pasta com <arma>.glb e grenade.glb>   (mede traço antes/depois)
     node tools/eval/vm-retoque-check.mjs --censo=<pasta>                                (refaz o censo) */
import { readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { VM_FABRICA_BYTES } from '../../public/js/data/vmfabrica.js';
import { areaPorMaterial, lerGlb } from './lib/glb-materiais.mjs';

const arg = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
const CENSO = new URL('./vm-materiais-censo.json', import.meta.url);
// Corpo em troca no ramo dos fuzis de precisão: a revisão do GLB muda lá, não aqui.
const EM_TROCA = ['rem700', 'sks', 'g3sg1'];

if (arg('censo')) {
  const armas = {};
  for (const id of Object.keys(VM_FABRICA_BYTES).filter((x) => !EM_TROCA.includes(x))) {
    armas[id] = { bytes: VM_FABRICA_BYTES[id], materiais: areaPorMaterial(lerGlb(await readFile(`${arg('censo')}/${id}.glb`), VM_FABRICA_BYTES[id])) };
  }
  const linhas = Object.entries(armas).map(([id, a]) => `  ${JSON.stringify(id)}: ${JSON.stringify(a)}`).join(',\n');
  await writeFile(CENSO, `{\n "gerado": "node tools/eval/vm-retoque-check.mjs --censo=<pasta>",\n "armas": {\n${linhas}\n }\n}\n`);
}
const censo = JSON.parse(await readFile(CENSO, 'utf8'));

/* Luminância linear do albedo: o maior corpo legítimo é a areia da scar (0,281); os dois
   defeitos eram o pente da m4 (0,434) e o revólver (0,479). O corte fica no vão. */
const BRANCO_MAX = 0.32;
const AREA_MIN = 0.02;
const MUNICAO = /brass|casing|jacket|bullet|primer|ammo/i;
/* Traço = fração de vizinhos na horizontal com salto de luminância acima de 14/255. Medido nas
   texturas reais: letreiro de 9,7% a 41,7% (--real), chapa gasta sem letra até 5,6% (anel da frag,
   raio 230 a 336 do atlas). O corte fica no vão. */
const SALTO = 14;
const TRACO_MAX = 0.075;
// Zonas do letreiro lidas no atlas original de 1024, sem olhar para RETOQUES.
const LETREIROS = {
  CoroSolto_Utility_flash_flashbang_body: [{ caixa: [46, 318, 404, 556] }, { caixa: [50, 670, 404, 1000] }],
  CoroSolto_Utility_he_grenade_m67: [
    { centro: [260, 598], raio: [204, 246], ang: [-100, 25] }, { centro: [924, 488], raio: [352, 396], ang: [105, 262] }, { caixa: [560, 878, 660, 954] }],
  CoroSolto_Utility_smoke_grenade_m18: [{ caixa: [112, 264, 304, 450] }, { caixa: [426, 206, 470, 498] }, { caixa: [760, 96, 882, 164] }],
};
const naZona = (z, x, y) => {
  if (z.caixa) return x >= z.caixa[0] && x < z.caixa[2] && y >= z.caixa[1] && y < z.caixa[3];
  const dx = x - z.centro[0], dy = y - z.centro[1], r = Math.hypot(dx, dy);
  let a = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (a < z.ang[0]) a += 360;
  return r >= z.raio[0] && r < z.raio[1] && a >= z.ang[0] && a <= z.ang[1];
};
function traco({ data, width }, z) {
  let n = 0, salto = 0;
  const L = (i) => 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
  for (let y = 1; y < 1023; y += 1) for (let x = 1; x < 1023; x += 1) {
    if (!naZona(z, x, y) || !naZona(z, x + 1, y)) continue;
    const i = (y * width + x) * 4;
    n += 1;
    if (Math.abs(L(i) - L(i + 4)) > SALTO) salto += 1;
  }
  return salto / n;
}

function telaFalsa() {
  const tela = { width: 0, height: 0 };
  tela.getContext = () => ({
    drawImage: (img) => { tela.data = Uint8ClampedArray.from(img.data); },
    getImageData: () => ({ data: tela.data.slice() }),
    putImageData: ({ data }) => { tela.data = data; },
  });
  return tela;
}
// Chapa lisa com hachura de 2 px só nas zonas do letreiro.
function chapa(nome) {
  const data = new Uint8ClampedArray(1024 * 1024 * 4).fill(60);
  for (const z of LETREIROS[nome] || []) for (let y = 0; y < 1024; y += 1) for (let x = 0; x < 1024; x += 1) {
    if (naZona(z, x, y) && x % 4 < 2) data.fill(190, (y * 1024 + x) * 4, (y * 1024 + x) * 4 + 3);
  }
  return { width: 1024, height: 1024, data };
}
const textura = (image) => Object.assign(new THREE.Texture(), { image });

function pacote(modulo, key, family, pecas) {
  const scene = new THREE.Group(), camera = new THREE.PerspectiveCamera(80, 16 / 9);
  scene.add(camera);
  const meshes = pecas.map(({ nome, material, geometry = new THREE.BoxGeometry() }) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = nome || 'GEO_WEAPON_TESTE';
    scene.add(mesh);
    return mesh;
  });
  modulo.cameraSpacePackage({ scene, animations: [] }, {}, new THREE.Group(), family, key);
  return meshes;
}

let vez = 0;
async function carregar(modulo, material) {
  const scene = new THREE.Group();
  scene.add(new THREE.Mesh(new THREE.BufferGeometry(), material));
  globalThis.__glbDaRegua = { scene, animations: [] };
  vez += 1;
  await modulo.loadFamilyGltf(`regua${vez}#x`);
}

async function auditar(modulo, imagens = null) {
  const checks = [];
  const add = (name, ok, detail = '') => checks.push({ name, ok: ok === true, detail });
  for (const [nome, zonas] of Object.entries(LETREIROS)) {
    const real = imagens?.[nome];
    const material = new THREE.MeshStandardMaterial({ map: textura(real?.map || chapa(nome)), roughnessMap: textura(real?.mr || chapa(nome)) });
    material.name = nome;
    const antes = zonas.map((z) => traco(material.map.image, z));
    await carregar(modulo, material);
    zonas.forEach((z, i) => {
      const [cor, asp] = [material.map, material.roughnessMap].map((t) => traco(t.image, z));
      add(`VR1 ${nome.replace('CoroSolto_Utility_', '')} zona ${i + 1}`, antes[i] > TRACO_MAX && cor <= TRACO_MAX && (Boolean(real) || asp <= TRACO_MAX),
        `traço ${(antes[i] * 100).toFixed(1)}% → ${(cor * 100).toFixed(1)}% (aspereza ${(asp * 100).toFixed(1)}%)`);
    });
  }
  for (const [id, { bytes, materiais }] of Object.entries(censo.armas)) {
    if (bytes !== VM_FABRICA_BYTES[id]) { add(`VR2 ${id} medida`, false, 'GLB mudou: refaça o censo com --censo'); continue; }
    const vivos = materiais.filter((m) => m.area >= AREA_MIN && !m.textura && !MUNICAO.test(m.nome));
    const pecas = vivos.map((m) => {
      const material = new THREE.MeshStandardMaterial({ color: new THREE.Color(...m.cor), roughness: m.rug, metalness: m.metal });
      material.name = m.nome;
      return { material };
    });
    if (pecas.length) pacote(modulo, `fab#${id}`, 'ar', pecas);
    const luz = pecas.map(({ material: { color: c, name } }) => ({ name, y: 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b }));
    const pior = luz.sort((a, b) => b.y - a.y)[0];
    add(`VR2 ${id} sem corpo branco`, !pior || pior.y <= BRANCO_MAX, pior ? `${pior.name} ${pior.y.toFixed(3)}` : 'só textura');
  }
  {
    const nome = 'CoroSolto_MP_tavor Material', image = { width: 1024, height: 1024, data: new Uint8ClampedArray(1024 * 1024 * 4) };
    for (let y = 0; y < 1024; y += 1) image.data.fill(y < 600 ? 79 : 119, y * 4096, (y + 1) * 4096);
    const material = new THREE.MeshStandardMaterial({ map: textura(image) });
    material.name = nome;
    const geometry = new THREE.PlaneGeometry(1, 1);
    geometry.attributes.uv.array.set([0.72, 0.35, 0.8, 0.35, 0.72, 0.85, 0.8, 0.85]);
    geometry.attributes.normal.array.set([0.6, 0, 0.8, -0.6, 0, 0.8, 0.6, 0, 0.8, -0.6, 0, 0.8]);
    await carregar(modulo, material);
    pacote(modulo, 'fab#tavor', 'ar', [{ material, geometry }]);
    const ler = (y) => material.map.image.data[(y * 1024 + 780) * 4];
    // 23/255 é a variação (p10 a p90) dentro do pente na prancha de alvo da tavor; a textura servida varia 40 (79 a 119).
    add('VR3 pente da tavor sem degradê de cor', Math.abs(ler(880) - ler(340)) <= 23, `${ler(340)} → ${ler(880)}`);
    add('VR3 pente da tavor com face plana', Array.from({ length: 4 }, (_, i) => geometry.attributes.normal.getZ(i)).every((z) => z > 0.999));
  }
  for (const id of ['carbine', 'sks']) {
    const mesh = (nome) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); m.material.name = nome; return m; };
    const corpo = mesh('CoroSolto_MP_carbine Material'), clipe = mesh('CoroSolto_M_Kar98K_Clip'), root = new THREE.Group();
    const clip = (nome) => new THREE.AnimationClip(nome, 1, []);
    const entry = { key: `fab#${id}`, family: 'bolt', weaponMeshes: [corpo, clipe], queue: [], serial: 0, action: null,
      mixer: new THREE.AnimationMixer(root), clips: new Map(['idle', 'reload_tactical', 'reload_empty', 'reload_start', 'reload_loop', 'reload_end'].map((n) => [n, clip(n)])) };
    const vm = new modulo.AuthoredViewModels(new THREE.Group());
    vm.entry = () => entry;
    vm._idle(entry);
    const repouso = clipe.visible;
    vm.reload(id, 2);
    const recarga = clipe.visible;
    vm._idle(entry);
    add(`VR4 ${id}: clipe só na recarga`, !repouso && recarga && !clipe.visible && corpo.visible, `${repouso}/${recarga}/${clipe.visible}`);
  }
  return checks;
}

// O consumidor real, com a função interna exposta e o módulo de retoque trocável pelo mutante.
const url = (rel) => new URL(`../../public/js/${rel}`, import.meta.url);
const fontes = { 'vm-retoque.js': await readFile(url('vm-retoque.js'), 'utf8'), 'authoredvm.js': await readFile(url('authoredvm.js'), 'utf8') };
const comoDado = (codigo) => `data:text/javascript;base64,${Buffer.from(codigo).toString('base64')}`;
const absoluto = (codigo) => codigo.replace(/(from |import\()'([^'?]+)'/g, (tudo, antes, s) => (
  s.startsWith('data:') ? tudo : `${antes}'${s.startsWith('.') ? new URL(s, url('authoredvm.js')).href : import.meta.resolve(s)}'`));
async function montar(troca = {}) {
  const retoque = comoDado(absoluto(troca['vm-retoque.js'] || fontes['vm-retoque.js']));
  const consumidor = `${troca['authoredvm.js'] || fontes['authoredvm.js']}\nexport { cameraSpacePackage, loadFamilyGltf };\n`;
  const carregador = comoDado('export class GLTFLoader { setMeshoptDecoder() {} loadAsync() { return Promise.resolve(globalThis.__glbDaRegua); } }');
  return import(comoDado(absoluto(consumidor.replace("'./vm-retoque.js'", `'${retoque}'`).replace("'three/addons/loaders/GLTFLoader.js'", `'${carregador}'`))));
}

globalThis.document = { createElement: telaFalsa };
let imagens = null;
if (arg('real')) {
  const { default: sharp } = await import('sharp');
  const glb = lerGlb(await readFile(`${arg('real')}/grenade.glb`));
  imagens = {};
  for (const m of glb.json.materials.filter((x) => LETREIROS[x.name])) {
    const abrir = async (t) => {
      const { data, info } = await sharp(glb.imagem(t.index)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      return { width: info.width, height: info.height, data: new Uint8ClampedArray(data) };
    };
    imagens[m.name] = { map: await abrir(m.pbrMetallicRoughness.baseColorTexture), mr: await abrir(m.pbrMetallicRoughness.metallicRoughnessTexture) };
  }
}
const checks = await auditar(await montar(), imagens);
const result = { ok: checks.every((c) => c.ok), scope: imagens ? 'texturas reais da granada' : 'chapa sintética + consumidor real', emTroca: EM_TROCA, checks };

if (process.argv.includes('--mutantes')) {
  const M = {
    'letreiro-da-flash-volta': ['vm-retoque.js', 'y: [296, 1012] }', 'y: [562, 664] }'],
    'anel-da-frag-parado': ['vm-retoque.js', 'fator: 4 / 3', 'fator: 1'],
    'aspereza-esquecida': ['vm-retoque.js', "['roughnessMap', ops.filter((o) => o.so !== 'map')]", ''],
    'pente-da-m4-branco': ['vm-retoque.js', 'color: 0x5a5955', 'color: 0xafb1ab'],
    'revolver-branco': ['vm-retoque.js', 'color: 0x746f68', 'color: 0xb7b7b7'],
    'pente-da-tavor-em-degrade': ['vm-retoque.js', 'ganho: 0.22', 'ganho: 1'],
    'clipe-sempre-visivel': ['vm-retoque.js', 'mesh.visible = mostra', 'mesh.visible = true'],
    'consumidor-sem-limpeza': ['authoredvm.js', 'if (fabrica) limparMaterial(material, weaponId);', ''],
    'carregador-sem-limpeza': ['authoredvm.js', 'await limparTexturas(gltf.scene);', ''],
    'consumidor-sem-face-plana': ['authoredvm.js', 'aplainarFaces(object);', ''],
    'recarga-sem-clipe': ['authoredvm.js', 'mostrarPecaDeRecarga(entry, tocou);', ''],
  };
  result.mutations = [];
  for (const [name, [arquivo, antes, depois]] of Object.entries(M)) {
    if (fontes[arquivo].split(antes).length !== 2) throw new Error(`mutante não aplicado uma única vez: ${name}`);
    const r = await auditar(await montar({ [arquivo]: fontes[arquivo].replace(antes, depois) }));
    result.mutations.push({ name, detected: r.some((c) => !c.ok), failed: r.filter((c) => !c.ok).map((c) => c.name) });
  }
  result.ok &&= result.mutations.every((m) => m.detected);
}
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
