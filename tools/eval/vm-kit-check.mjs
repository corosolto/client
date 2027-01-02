/* Kit de materiais das onze armas pagas sem textura (extensão do AUD1).
   KM1 a tabela cobre o corpo inteiro e os ladrilhos existem; KM2 memória de textura por arma na mão;
   KM3 cano de oito lados fica redondo, canto de 90° continua vivo e só a quina para fora gasta;
   KM4 encontro de peças escurece e face aberta não; KM5 o trecho entra no shader real do three;
   KM6 o carregador real aplica o kit na arma da fábrica, com o ladrilho leve na qualidade baixa;
   KM7 o preparo cede a vez só depois da fatia de tempo: esperar a cada passo segurou a m4 por 6,6 s;
   KM8 a limpeza de cor (vm-retoque.js) não pinta por cima da peça que já tem kit;
   KM9 o metal não devolve o azul do céu e o brilho fica no topo; metal neutro e madeira marrom escura.
     node tools/eval/vm-kit-check.mjs [--mutantes]
     node tools/eval/vm-kit-check.mjs --censo=<pasta com <arma>.glb>   (refaz vm-kit-censo.json) */
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { VM_FABRICA_BYTES } from '../../public/js/data/vmfabrica.js';

const arg = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
const CENSO = new URL('./vm-kit-censo.json', import.meta.url), PUB = new URL('../../public/', import.meta.url);
const ONZE = ['m4', 'md97', 'm400', 'akm', 'm92', 'g3', 'g3sg1', 'mp5', 'pistol', 'revolver38', 'scar'];
const EM_TROCA = ['g3sg1'];   // corpo novo a caminho no ramo dos fuzis de precisão
// Zênite do reflexo do jogo, linear (_buildEnv em montagem-da-arma.js): quase cinco vezes mais azul que vermelho.
const CEU = [0.075, 0.16, 0.36];
const MUNICAO = /brass|casing|jacket|bullet|primer|municiador/i;

// Malhas da arma sem textura: nome do material, parte dos triângulos e caixa no eixo do cano.
async function censoDe(arquivo) {
  const { parseGlb } = await import('./lib/glbchars-node.mjs'), { VM_KIT } = await import('../../public/js/data/vmkit.js');
  const { eixosDaArma } = await import('../../public/js/vm-kit.js');
  const { scene } = await parseGlb(await readFile(arquivo)), soma = {}, caixa = new THREE.Box3(), v = new THREE.Vector3(), malhas = [];
  scene.traverse((o) => { if (o.isSkinnedMesh && /WEAPON/.test(`${o.name} ${o.parent.name}`) && !o.material.map && !MUNICAO.test(o.material.name)) malhas.push(o); });
  const base = eixosDaArma(scene, malhas[0]), tabela = Object.assign({}, ...Object.values(VM_KIT));
  for (const { geometry: g, material: { name } } of malhas) {
    soma[name] = (soma[name] || 0) + g.index.count / 3;
    if (tabela[name]) for (let i = 0; i < g.attributes.position.count; i += 1) caixa.expandByPoint(v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(base));
  }
  const total = Object.values(soma).reduce((x, y) => x + y, 0);
  return { materiais: Object.entries(soma).map(([nome, t]) => [nome, +(t / total).toFixed(3)]), caixa: caixa.getSize(v).toArray().map((x) => +x.toFixed(3)) };
}
if (arg('censo')) {
  const linhas = [];
  for (const id of ONZE) linhas.push(`  ${JSON.stringify(id)}: ${JSON.stringify({ bytes: VM_FABRICA_BYTES[id], ...await censoDe(`${arg('censo')}/${id}.glb`) })}`);
  await writeFile(CENSO, `{\n "gerado": "node tools/eval/vm-kit-check.mjs --censo=<pasta>",\n "armas": {\n${linhas.join(',\n')}\n }\n}\n`);
}
const censo = JSON.parse(await readFile(CENSO, 'utf8'));

// Teto por arma na mão, do brief de construção das armas de 25/12/2026. Textura com mipmap custa 4/3 de RGBA.
const TETO = { alta: 6 * 1048576, baixa: 1.5 * 1048576 };
const PARTE_MIN = 0.02;   // abaixo disso é mola ou marcador de menos de 2% dos triângulos
const BASE = new THREE.Matrix4();

function prisma(lados, raio = 0.01, L = 0.1) {
  const g = new THREE.CylinderGeometry(raio, raio, L, lados, 1).toNonIndexed();
  g.rotateZ(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}
const maiorDobra = (g) => {   // pior ângulo entre a normal do canto e a direção radial, só na lateral
  const p = g.attributes.position, n = g.attributes.normal;
  let pior = 0;
  for (let i = 0; i < p.count; i += 1) {
    if (Math.abs(n.getX(i)) > 0.7) continue;
    const r = Math.hypot(p.getY(i), p.getZ(i));
    pior = Math.max(pior, Math.acos(Math.min(1, (p.getY(i) * n.getY(i) + p.getZ(i) * n.getZ(i)) / r)) * 180 / Math.PI);
  }
  return pior;
};
const triangulos = (lista) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lista.flat(2), 3)); return g; };

function armaFalsa(id, tabela) {
  const scene = new THREE.Group(), osso = new THREE.Bone(), camera = new THREE.PerspectiveCamera(80, 16 / 9);
  scene.add(camera, osso);
  for (const [n, p] of [['MUZZLE', [0.3, 0.03, 0]], ['SIGHT', [0, 0.05, 0]], ['UP', [0, 0.1, 0]]]) { const s = new THREE.Object3D(); s.name = `SOCKET_FAB_${n}`; s.position.set(...p); osso.add(s); }
  const pecas = Object.keys(tabela).map((nome, i) => {
    const g = new THREE.BoxGeometry(0.1, 0.02, 0.02).translate(i * 0.05, 0, 0), n = g.attributes.position.count;
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(n * 4), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
    const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true }));
    m.name = `GEO_WEAPON_${id}_${i}`; m.material.name = nome;
    scene.add(m);
    m.bind(new THREE.Skeleton([osso]));
    return m;
  });
  return { scene, pecas };
}

async function auditar({ kit, dado, consumidor, pedidos }) {
  const checks = [], add = (name, ok, detail = '') => checks.push({ name, ok: ok === true, detail });
  const { VM_KIT, VM_KIT_TIPOS } = dado;
  add('KM1 as onze armas têm kit', ONZE.every((id) => VM_KIT[id]) && Object.keys(VM_KIT).length === ONZE.length, Object.keys(VM_KIT).join(','));
  for (const id of ONZE) {
    const c = censo.armas[id], t = VM_KIT[id] || {};
    if (!EM_TROCA.includes(id) && c.bytes !== VM_FABRICA_BYTES[id]) { add(`KM1 ${id} medida`, false, 'GLB mudou: refaça com --censo'); continue; }
    const fora = c.materiais.filter(([nome, parte]) => parte >= PARTE_MIN && !t[nome]).map(([nome]) => nome);
    const sobra = Object.keys(t).filter((nome) => !c.materiais.some(([m]) => m === nome));
    const tipos = [...new Set(Object.values(t).map(([tipo]) => tipo))];
    const falta = tipos.flatMap((x) => ['', '-256'].map((s) => `models/vm-kit/${x}${s}.webp`)).filter((a) => !existsSync(new URL(a, PUB)));
    add(`KM1 ${id} coberta`, !fora.length && !sobra.length && !falta.length && tipos.every((x) => VM_KIT_TIPOS[x]), [...fora, ...sobra, ...falta].join(' ') || `${tipos.length} materiais`);
    const cel = kit.CEL, volume = c.caixa.reduce((v, x) => v * Math.ceil((x + 6 * cel) / cel), 1);
    const alta = (tipos.length * 512 * 512 * 16) / 3 + volume, baixa = (tipos.length * 256 * 256 * 16) / 3;   // na baixa o volume não sobe para a placa
    add(`KM2 ${id} memória`, alta <= TETO.alta && baixa <= TETO.baixa, `${(alta / 1048576).toFixed(2)} MB alta, ${(baixa / 1048576).toFixed(2)} MB baixa`);
  }
  {
    const cru = prisma(8), novo = await kit.prepararMalha(cru, BASE);
    add('KM3 cano de oito lados fica redondo', maiorDobra(cru) > 20 && maiorDobra(novo) < 1, `${maiorDobra(cru).toFixed(1)}° → ${maiorDobra(novo).toFixed(1)}°`);
    const caixa = await kit.prepararMalha(new THREE.BoxGeometry(0.1, 0.02, 0.02).toNonIndexed(), BASE), n = caixa.attributes.normal;
    add('KM3 canto de 90° continua vivo', Array.from({ length: n.count }, (_, i) => Math.max(...[n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs))).every((v) => v > 0.999));
    // Face de 20 mm: a diagonal não é quina e o canto oposto está a 20 mm da aresta.
    const b = caixa.attributes.kitBorda.array, topo = Array.from(b).filter((v, i) => i % 4 < 3 && v > 0 && v < 60000).map((v) => v * 0.02);
    add('KM3 distância à quina em milímetro', caixa.userData.kit.quinas === 12 && topo.length > 0 && topo.every((d) => Math.abs(d - 20) < 0.1 || Math.abs(d - 100) < 0.1), `${caixa.userData.kit.quinas} quinas, ${[...new Set(topo.map((d) => d.toFixed(1)))].join('/')}`);
    const chao = [[0, 0, 0], [0, 0, 0.1], [0.1, 0, 0]], parede = [[0, 0, 0.1], [0, 0, 0], [0, 0.1, 0]];
    add('KM3 canto para dentro não gasta', (await kit.prepararMalha(triangulos([chao, parede]), BASE)).userData.kit.quinas === 0);
    const u = (await kit.prepararMalha(prisma(8), BASE)).attributes, reta = Array.from({ length: u.position.count }, (_, i) => i).filter((i) => Math.abs(u.normal.getX(i)) < 0.1);
    add('KM3 grão corre no cano', reta.every((i) => Math.abs(u.kitUv.getX(i) - u.position.getX(i)) < 1e-6));
  }
  {
    const P = (g) => Float32Array.from(g.toNonIndexed().attributes.position.array);
    const { tex, min, tamanho } = await kit.volumeDeContato([P(new THREE.BoxGeometry(0.1, 0.02, 0.06)), P(new THREE.BoxGeometry(0.02, 0.06, 0.06).translate(0.03, 0.04, 0))]);
    const { data, width: w, height: h, depth: d } = tex.image;
    const ler = (x, y, z) => { const [i, j, k] = [x, y, z].map((v, c) => Math.floor(((v - min.getComponent(c)) / tamanho.getComponent(c)) * [w, h, d][c])); return data[k * w * h + j * w + i] / 255; };
    const encontro = ler(0.016, 0.014, 0), aberta = ler(-0.03, 0.022, 0);
    add('KM4 encontro cheio, face aberta vazia', encontro > 0.15 && aberta < 0.03, `${encontro.toFixed(2)} contra ${aberta.toFixed(2)}`);
  }
  {
    // Parede de pé sobre um chão: o canto do chão junto à parede escurece, o canto longe não.
    const chao = await kit.prepararMalha(triangulos([[[0, 0, 0], [0, 0, 0.1], [0.1, 0, 0]]]), BASE), parede = await kit.prepararMalha(triangulos([[[-0.004, 0, 0.1], [-0.004, 0, 0], [-0.004, 0.1, 0]]]), BASE);
    kit.assarContato(chao, await kit.volumeDeContato([chao, parede].map((g) => g.userData.kit.P)));
    const w = (i) => chao.attributes.kitBorda.getW(i) / 50000;
    add('KM4 na baixa o contato vem assado no canto', w(0) > 0.1 && w(2) < 0.05, `${w(0).toFixed(2)} contra ${w(2).toFixed(2)}`);
    const leve = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
    try { kit.materialDoKit(new THREE.MeshStandardMaterial(), ['aluminio', 0], BASE, {}, true).onBeforeCompile(leve); } catch { /* KM5 abaixo acusa */ }
    // Pré-processador mínimo: sobra só o que o celular compila.
    const vivo = leve.fragmentShader.replace(/#ifndef KIT_LEVE[\s\S]*?#endif/g, '').replace(/#ifdef KIT_LEVE([\s\S]*?)(?:#else[\s\S]*?)?#endif/g, '$1');
    const amostras = vivo.match(/texture(?:2D)?\(kit\w+/g) || [];
    add('KM5 na baixa uma amostra por pixel e nenhuma 3D', leve.fragmentShader.startsWith('#define KIT_LEVE') && amostras.length === 1 && !/sampler3D|dFdx\(vKitUv/.test(vivo) && !leve.uniforms.kitContato, amostras.join(' '));
  }
  {
    const base = new THREE.MeshStandardMaterial({ vertexColors: true });
    base.name = 'x';
    let erro = '', m, shader;
    try {
      m = kit.materialDoKit(base, ['aluminio', 0x302f2c], BASE, { tex: null, min: null, tamanho: null }, false);
      shader = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
      m.onBeforeCompile(shader);
    } catch (e) { erro = e.message; }
    const pede = [...new Set([...`${shader?.vertexShader}${shader?.fragmentShader}`.matchAll(/uniform \S+ (kit\w+);/g)].map((x) => x[1]))];
    add('KM5 trecho entra no shader do three', !erro && pede.length >= 8 && pede.every((n) => shader.uniforms[n]), erro || pede.join(' '));
    for (const alvo of ['roughnessFactor = clamp(', 'metalnessFactor = mix(', 'normal = normalize(normal + kitGrao', 'indirectDiffuse *= kitAO', 'diffuseColor.rgb = mix(']) add(`KM5 ${alvo.split(' ')[0]} usa o kit`, Boolean(shader?.fragmentShader.includes(alvo)));
    const gl1 = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
    try { m.onBeforeCompile(gl1, { capabilities: { isWebGL2: false } }); } catch (e) { erro = e.message; }
    add('KM5 sem WebGL2 a alta usa o caminho sem textura 3D', gl1.fragmentShader.startsWith('#define KIT_LEVE') && !gl1.uniforms.kitContato && !shader?.fragmentShader.startsWith('#define KIT_LEVE'), erro);
    add('KM5 malha sem COLOR_0 não pinta de preto', m?.vertexColors === false && base.vertexColors === true);
  }
  {
    const { scene, pecas } = armaFalsa('mp5', dado.VM_KIT.mp5), originais = pecas.map((o) => [o, o.geometry, o.material]), chaves = [];
    for (const leve of [false, true]) {
      for (const [o, g, m] of originais) { o.geometry = g; o.material = m; }
      await kit.aplicarKit(scene, 'mp5', leve);
      chaves.push(pecas[0].material.customProgramCacheKey());
    }
    add('KM6 trocar a qualidade no menu troca o material', chaves.join() === 'vm-kit,vm-kit-leve', chaves.join());
  }
  for (const [quality, sufixo] of [['high', ''], ['low', '-256']]) {
    globalThis.localStorage = { getItem: (k) => (k === 'awpbr_settings' ? JSON.stringify({ quality }) : null) };
    const id = 'mp5', { scene, pecas } = armaFalsa(id, dado.VM_KIT[id]);
    globalThis.__glbDaRegua = { scene, animations: [] };
    const modulo = await consumidor(), pai = new THREE.Group(), vm = new modulo.AuthoredViewModels(pai);
    pedidos.length = 0;
    await vm._loadFamily(`fab#${id}`).catch((e) => { avisos.push(e.message); });
    const saida = [];
    pai.traverse((o) => { if (o.isSkinnedMesh) saida.push(o); });
    const usam = saida.filter((o) => o.geometry.attributes.kitBorda && o.material.onBeforeCompile.toString().includes('kitLadrilho') && o.geometry.attributes.kitBorda.getW(0) < 60000);
    const certos = pedidos.length > 0 && pedidos.every((u) => u.includes(`${sufixo}.webp`) && (sufixo || !u.includes('-256')));
    add(`KM6 consumidor real, qualidade ${quality}`, usam.length === pecas.length && certos, `${usam.length}/${pecas.length} peças, ${pedidos.map((u) => u.split('/').pop()).join(' ')} ${avisos.splice(0).join(' ')}`);
  }
  // As duas armas em que o kit e a limpeza mexem na mesma peça: pente da m4 e corpo do revólver.
  for (const [id, nome] of [['m4', 'CoroSolto_mag'], ['revolver38', 'CoroSolto_chrome']]) {
    const { scene } = armaFalsa(id, dado.VM_KIT[id]), [tipo, cor] = dado.VM_KIT[id][nome], t = VM_KIT_TIPOS[tipo], pai = new THREE.Group();
    globalThis.__glbDaRegua = { scene, animations: [] };
    const modulo = await consumidor();
    await new modulo.AuthoredViewModels(pai)._loadFamily(`fab#${id}`).catch((e) => { avisos.push(e.message); });
    let m;
    pai.traverse((o) => { if (o.material?.name === nome) m = o.material; });
    const limpa = modulo.CORES[id]?.[nome];
    add(`KM8 ${id}: a limpeza não passa por cima do kit`, Boolean(limpa) && limpa.color !== cor && m?.color.getHex() === cor && m.roughness === t.rug && m.metalness === t.metal,
      `${nome} #${m?.color.getHexString()} aspereza ${m?.roughness} metal ${m?.metalness}`);
  }
  const canais = (cor) => [cor >> 16, (cor >> 8) & 255, cor & 255];
  {
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
    try { kit.materialDoKit(new THREE.MeshStandardMaterial(), ['aluminio', 0], BASE, {}).onBeforeCompile(shader); } catch { /* KM5 acusa */ }
    const [ceu, lado, topo] = shader.uniforms.kitLuz?.value.toArray() || [1, 1, 1], cinza = CEU[0] * 0.2126 + CEU[1] * 0.7152 + CEU[2] * 0.0722;
    const devolve = CEU.map((c) => cinza + (c - cinza) * ceu), azul = devolve[2] / devolve[0];
    add('KM9 reflexo do céu quase neutro', azul <= 1.5 && shader.fragmentShader.includes('indirectSpecular = kitCor(reflectedLight.indirectSpecular, kitLuz.x) * kitTopo'), `azul sobre vermelho ${(CEU[2] / CEU[0]).toFixed(1)} → ${azul.toFixed(2)}`);
    add('KM9 brilho no topo, não na lateral', topo >= 2 * lado && shader.fragmentShader.includes('mix(kitLuz.y, kitLuz.z, smoothstep('), `${lado} na lateral, ${topo} no topo`);
    const tinto = ONZE.flatMap((id) => Object.entries(VM_KIT[id] || {}).filter(([, [tipo, cor]]) => VM_KIT_TIPOS[tipo]?.metal > 0 && (Math.max(...canais(cor)) - Math.min(...canais(cor)) > 15 || canais(cor)[2] > canais(cor)[0] + 9)).map(([nome]) => `${id} ${nome}`));
    add('KM9 metal de cor neutra', tinto.length === 0, tinto.join(' '));
    const [r, g, b] = canais(VM_KIT.akm.CoroSolto_M_Polymer_Furniture[1]);
    add('KM9 akm em marrom escuro', r > g && g > b && r <= 0x50 && g >= r * 0.6, `#${VM_KIT.akm.CoroSolto_M_Polymer_Furniture[1].toString(16)}`);
  }
  {
    const { now } = performance, { setTimeout: marca } = globalThis;
    const esperas = async (passo) => {
      let relogio = 1e6, n = 0;
      performance.now = () => (relogio += passo); globalThis.setTimeout = (f, ms) => { n += 1; return marca(f, ms); };
      try { await kit.prepararMalha(prisma(8), BASE); } finally { performance.now = now; globalThis.setTimeout = marca; }
      return n;
    };
    const parado = await esperas(0), corrido = await esperas(15);
    add('KM7 cede a vez por tempo gasto', parado <= 1 && corrido > 3, `${parado} espera com o relógio parado, ${corrido} com passos de 15 ms`);
  }
  return checks;
}

const url = (rel) => new URL(`js/${rel}`, PUB);
const fontes = Object.fromEntries(await Promise.all(['vm-kit.js', 'data/vmkit.js', 'authoredvm.js', 'vm-retoque.js'].map(async (f) => [f, await readFile(url(f), 'utf8')])));
let vez = 0;
const comoDado = (codigo) => `data:text/javascript;base64,${Buffer.from(`${codigo}\n// ${vez += 1}`).toString('base64')}`;
const absoluto = (codigo) => codigo.replace(/(from |import\()'([^'?]+)'/g, (tudo, antes, s) => (
  s.startsWith('data:') ? tudo : `${antes}'${s.startsWith('.') ? new URL(s, url('authoredvm.js')).href : import.meta.resolve(s)}'`));
const pedidos = [], avisos = [];
THREE.TextureLoader.prototype.load = (u) => { pedidos.push(u); };
async function montar(troca = {}) {
  const fonte = (f) => troca[f] || fontes[f];
  const dado = comoDado(fonte('data/vmkit.js')), kitUrl = () => comoDado(absoluto(`${fonte('vm-kit.js').replace("'./data/vmkit.js'", `'${dado}'`)}\nexport { CEL };`));
  const carregador = comoDado('export class GLTFLoader { setMeshoptDecoder() {} loadAsync() { return Promise.resolve(globalThis.__glbDaRegua); } }');
  return { kit: await import(kitUrl()), dado: await import(dado), pedidos,
    consumidor: () => import(comoDado(absoluto(`${fonte('authoredvm.js')}\nexport { CORES } from './vm-retoque.js';\n`.replaceAll("'./vm-retoque.js'", `'${comoDado(absoluto(fonte('vm-retoque.js')))}'`).replace('if (NODE_RUNTIME || AUTHORED_KILLED) return null;', '').replace("'./vm-kit.js'", `'${kitUrl()}'`).replace("'three/addons/loaders/GLTFLoader.js'", `'${carregador}'`)))) };
}

const { warn, info, log } = console;
console.info = console.log = () => {};
console.warn = (...a) => avisos.push(a.map((x) => x?.message || x).join(' '));
const checks = await auditar(await montar());
const result = { ok: checks.every((c) => c.ok), scope: 'malha sintética + consumidor real + censo dos GLB servidos', emTroca: EM_TROCA, checks };
if (process.argv.includes('--mutantes')) {
  const M = {
    'arma-sem-kit': ['data/vmkit.js', '  m92: AK,\n', ''],
    'material-esquecido': ['data/vmkit.js', 'CoroSolto_finish_secondary: [', 'CoroSolto_finish_segunda: ['],
    'tipo-sem-ladrilho': ['data/vmkit.js', "CoroSolto_wood_walnut: ['madeira'", "CoroSolto_wood_walnut: ['mogno'"],
    'material-a-mais-na-memoria': ['data/vmkit.js', "Material 6': ['aco-fosfatizado', 0x353432", "Material 6': ['aluminio', 0x353432"],
    'celula-fina-demais': ['vm-kit.js', 'CEL = 0.004', 'CEL = 0.0025'],
    'baixa-com-shader-cheio': ['vm-kit.js', "(simples ? '#define KIT_LEVE\\n' : '')", "''"],
    'baixa-sem-contato': ['vm-kit.js', 'ler(o, 0.017) * 0.55) * 50000', 'ler(o, 0.017) * 0.55) * 0'],
    'cano-facetado': ['vm-kit.js', 'Math.cos((48', 'Math.cos((30'],
    'canto-derretido': ['vm-kit.js', 'Math.cos((48', 'Math.cos((95'],
    'gasto-no-vao': ['vm-kit.js', 'if (!fora) continue;', ''],
    'distancia-errada': ['vm-kit.js', '(area[s] / L) * 5e4', '(area[s] / L) * 2e4'],
    'grao-atravessado': ['vm-kit.js', 'ax > ay && ax > az ? z : x;', 'ax > ay && ax > az ? z : y;'],
    'volume-vazio': ['vm-kit.js', '+ x] = 255;', '+ x] = 0;'],
    'sombra-desligada': ['vm-kit.js', 'indirectDiffuse *= kitAO', 'indirectDiffuse *= 1.0'],
    'relevo-desligado': ['vm-kit.js', 'normal = normalize(normal + kitGrao', 'normal = normalize(0.0 * normal + kitGrao'],
    'webgl1-com-textura-3d': ['vm-kit.js', ' || renderer?.capabilities.isWebGL2 === false', ''],
    'contato-sem-assar': ['vm-kit.js', '      assarContato(g, contato);', ''],
    'arma-preta': ['vm-kit.js', 'novo.vertexColors = false;', ''],
    'trecho-fora-do-lugar': ['vm-kit.js', "'#include <aomap_fragment>', FRAG_LUZ", "'#include <aomap_fragmento>', FRAG_LUZ"],
    'espera-a-cada-passo': ['vm-kit.js', 'if (performance.now() - vez < FATIA) return;', ''],
    'preparo-de-uma-vez': ['vm-kit.js', 'FATIA = 12;', 'FATIA = 5e9;'],
    'qualidade-presa': ['vm-kit.js', 'PRONTAS = leve ? BAIXA : ALTA;', 'PRONTAS = ALTA;'],
    'limpeza-por-cima-do-kit': ['vm-retoque.js', 'const cor = material?.userData?.vmKit ? null : ', 'const cor = '],
    'metal-azul': ['data/vmkit.js', 'VM_KIT_LUZ = Object.freeze([0.15,', 'VM_KIT_LUZ = Object.freeze([1,'],
    'ceu-inteiro-no-shader': ['vm-kit.js', 'kitCor(reflectedLight.indirectSpecular, kitLuz.x) * kitTopo', 'reflectedLight.indirectSpecular * kitTopo'],
    'brilho-igual-em-tudo': ['data/vmkit.js', '0.15, 0.9, 1.9,', '0.15, 1.2, 1.2,'],
    'aco-pintado-de-azul': ['data/vmkit.js', "Material 1': ['aco-acetinado', 0x383736]", "Material 1': ['aco-acetinado', 0x232831]"],
    'akm-terracota': ['data/vmkit.js', "['madeira', 0x46301f]", "['madeira', 0x6d3c2a]"],
    'consumidor-sem-kit': ['authoredvm.js', "if (KIT_ON && bruta === 'fab')", 'if (false)'],
    'baixa-com-ladrilho-grande': ['authoredvm.js', "quality === 'low'; } catch { return false; } };\n// Mão direita", "quality === 'lo'; } catch { return false; } };\n// Mão direita"],
  };
  result.mutations = [];
  for (const [name, [arquivo, antes, depois]] of Object.entries(M)) {
    if (fontes[arquivo].split(antes).length !== 2) throw new Error(`mutante não aplicado uma única vez: ${name}`);
    const r = await montar({ [arquivo]: fontes[arquivo].replace(antes, depois) }).then(auditar).catch((e) => [{ name: `erro: ${e.message}`, ok: false }]);
    result.mutations.push({ name, detected: r.some((c) => !c.ok), failed: r.filter((c) => !c.ok).map((c) => c.name) });
  }
  result.ok &&= result.mutations.every((m) => m.detected);
}
Object.assign(console, { warn, info, log });
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
