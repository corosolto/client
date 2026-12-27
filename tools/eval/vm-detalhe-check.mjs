/* Peças pequenas e silhueta redonda nas cinco armas da prancha (extensão do AUD1).
   DT1 até 2 mil triângulos a mais por arma, nenhuma peça da tabela sem chapa; DT2 a peça encosta na chapa,
   em face virada para qualquer lado, e segue o osso dela; DT3 cano de oito lados arredonda e chapa plana não muda;
   DT4 nenhum tipo de textura novo; DT5 o carregador real entrega a arma modelada, e o celular só as peças;
   DT6 a quina das cinco armas vira mais larga, com gasto fino e em manchas, sem mexer nas outras;
   DT7 a quina da peça pequena é mais estreita que a da arma e não cobre a cabeça do rebite.
     node tools/eval/vm-detalhe-check.mjs [--mutantes]
     node tools/eval/vm-detalhe-check.mjs --censo=<pasta com <arma>.glb>   (refaz vm-detalhe-censo.json) */
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { VM_FABRICA_BYTES } from '../../public/js/data/vmfabrica.js';

const arg = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
const CENSO = new URL('./vm-detalhe-censo.json', import.meta.url), PUB = new URL('../../public/js/', import.meta.url);
const CINCO = ['m4', 'akm', 'mp5', 'pistol', 'revolver38'];
const TETO = 2000;   // brief de 26/12/2026: triângulos a mais por arma
const SAIA_MM = 1.2, ALTO_MM = 3;   // a peça entra 1,2 mm na chapa; a mais alta das pranchas sai menos de 3 mm
const TIPOS_ANTES = { m4: 3, akm: 4, mp5: 3, pistol: 2, revolver38: 3 };   // ladrilhos por arma no kit de 26/12/2026
const url = (rel) => new URL(rel, PUB), marca = (ficha) => createHash('sha256').update(JSON.stringify(ficha)).digest('hex').slice(0, 10);

// Medida no GLB servido: triângulos a mais, peça sem chapa e quanto a caixa da arma cresceu.
async function medir(id, arquivo) {
  const [{ parseGlb }, { modelar }, { eixosDaArma }, { VM_KIT }, { VM_DETALHE }] = await Promise.all(['../../tools/eval/lib/glbchars-node.mjs', 'vm-detalhe.js', 'vm-kit.js', 'data/vmkit.js', 'data/vmdetalhe.js'].map((f) => import(url(f))));
  const { scene } = await parseGlb(await readFile(arquivo)), alvo = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (o.isSkinnedMesh && VM_KIT[id][o.material.name]) alvo.push(o); });
  const conta = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3, soma = (l) => l.reduce((a, b) => a + b, 0), v = new THREE.Vector3();
  const caixa = (o, g) => { const velho = o.geometry, b = new THREE.Box3(); o.geometry = g; for (let i = 0; i < g.attributes.position.count; i += 1) b.expandByPoint(o.applyBoneTransform(i, v.fromBufferAttribute(g.attributes.position, i)).applyMatrix4(o.matrixWorld)); o.geometry = velho; return b; };
  const t0 = alvo.map((o) => o.geometry), { geometrias, soltas, triangulos } = await modelar(scene, alvo, id, eixosDaArma(scene, alvo[0]));
  const juntas = (gs) => gs.reduce((b, g, i) => b.union(caixa(alvo[i], g)), new THREE.Box3()), [a, d] = [juntas(t0), juntas(geometrias)];
  const cresce = Math.max(...['x', 'y', 'z'].flatMap((e) => [a.min[e] - d.min[e], d.max[e] - a.max[e]])) * 1000;
  return { bytes: VM_FABRICA_BYTES[id], tabela: marca(VM_DETALHE[id]), antes: soma(t0.map(conta)), mais: soma(geometrias.map(conta)) - soma(t0.map(conta)), ...triangulos, soltas, cresce: +cresce.toFixed(2) };
}
if (arg('censo')) {
  const linhas = [];
  for (const id of CINCO) linhas.push(`  ${JSON.stringify(id)}: ${JSON.stringify(await medir(id, `${arg('censo')}/${id}.glb`))}`);
  await writeFile(CENSO, `{\n "gerado": "node tools/eval/vm-detalhe-check.mjs --censo=<pasta>",\n "armas": {\n${linhas.join(',\n')}\n }\n}\n`);
}
const censo = JSON.parse(await readFile(CENSO, 'utf8')).armas;

/* Arma sintética: caixa de 60 × 12 cm com faces nos dois sentidos de enrolamento e um cano de oito lados,
   em dois ossos. A mira fica na origem. */
function armaFalsa(materiais) {
  const scene = new THREE.Group(), raiz = new THREE.Bone(), osso = new THREE.Bone();
  scene.add(new THREE.PerspectiveCamera(80, 16 / 9), raiz); raiz.add(osso);
  for (const [n, p] of [['MUZZLE', [0.4, 0, 0]], ['SIGHT', [0, 0, 0]], ['UP', [0, 0.05, 0]]]) { const s = new THREE.Object3D(); s.name = `SOCKET_FAB_${n}`; s.position.set(...p); raiz.add(s); }
  const caixa = new THREE.BoxGeometry(0.7, 0.14, 0.03, 7, 3, 1).translate(0, -0.07, 0), cano = new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8, 1).rotateZ(Math.PI / 2).translate(0.5, -0.02, 0);
  const pecas = materiais.map((nome, i) => {
    const g = (i === 1 ? cano : caixa).clone(), n = g.attributes.position.count;
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
    const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial());
    m.name = `GEO_WEAPON_${i}`; m.material.name = nome; scene.add(m); m.bind(new THREE.Skeleton([raiz, osso]));
    return m;
  });
  scene.updateMatrixWorld(true);
  return { scene, pecas };
}

async function auditar({ detalhe, dado, kit, vmkit, consumidor }) {
  const checks = [], add = (name, ok, detail = '') => checks.push({ name, ok: ok === true, detail }), { VM_DETALHE } = dado;
  add('DT1 as cinco armas da prancha', Object.keys(VM_DETALHE).join() === CINCO.join(), Object.keys(VM_DETALHE).join());
  for (const id of CINCO) {
    const c = censo[id], tipos = new Set(Object.values(vmkit.VM_KIT[id]).map(([t]) => t)).size;
    if (c?.bytes !== VM_FABRICA_BYTES[id] || c.tabela !== marca(VM_DETALHE[id] ?? null)) { add(`DT1 ${id} medida`, false, 'GLB ou tabela mudou: refaça com --censo'); continue; }
    add(`DT1 ${id} no orçamento`, c.mais > 0 && c.mais <= TETO && dado.VM_DETALHE_TETO <= TETO, `${c.antes} + ${c.mais} triângulos (${c.pecas} em peças)`);
    add(`DT2 ${id} peças na chapa`, c.soltas === 0 && c.cresce <= ALTO_MM, `${c.soltas} soltas, caixa cresce ${c.cresce} mm`);
    add(`DT4 ${id} sem textura nova`, tipos <= TIPOS_ANTES[id], `${tipos} ladrilhos`);
    add(`DT6 ${id} quina larga, gasto fino e em manchas`, VM_DETALHE[id].quina[0] > vmkit.VM_KIT_QUINA[0] && VM_DETALHE[id].quina[1] <= vmkit.VM_KIT_QUINA[1] && VM_DETALHE[id].quina[2] === 1, VM_DETALHE[id].quina.join(' / '));
  }
  {
    const { pecas } = armaFalsa(['a', 'b']), malha = pecas[0].geometry.toNonIndexed().attributes.position.array;
    for (const [lado, eixos, sinal] of [['esquerdo', [[0, 0, -1], [1, 0, 0], [0, 1, 0]], 15], ['direito', [[0, 0, 1], [1, 0, 0], [0, 1, 0]], 15], ['de cima', [[0, 1, 0], [1, 0, 0], [0, 0, 1]], 0]]) {
      const achados = [[0.02, 0.003], [0.101, -0.004], [-0.23, 0.009]].map(([u, v]) => detalhe.assentar([{ P: malha }], eixos, u, lado === 'de cima' ? v : v - 0.07));
      add(`DT2 acha a chapa do lado ${lado}`, achados.every((a) => a && Math.abs(a.alto * 1000 - sinal) < 0.01), achados.map((a) => (a ? (a.alto * 1000).toFixed(2) : 'nada')).join(' '));
    }
    for (const tipo of ['rebite', 'pino', 'bucha', 'parafuso', 'caixa']) {
      const p = detalhe.pecaDeDetalhe({ tipo, r: 0.004, h: 0.0012, w: 0.01, a: 0.004, canto: 0.001 }), z = p.map((x) => x[2] * 1000);
      const deitados = Array.from({ length: p.length / 3 }, (_, t) => p.slice(t * 3, t * 3 + 3)).filter(([a, b, c]) => a[2] > 0.0011 && b[2] > 0.0011 && c[2] > 0.0011 && (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0).length;
      add(`DT2 ${tipo}: saia, altura e face para fora`, Math.abs(Math.min(...z) + SAIA_MM) < 1e-6 && Math.max(...z) <= 1.2 + 1e-6 && Math.max(...z) > 0.95 && deitados === 0, `${Math.min(...z).toFixed(2)} a ${Math.max(...z).toFixed(2)} mm, ${p.length / 3} triângulos`);
    }
    const cano = { P: Array.from(pecas[1].geometry.toNonIndexed().attributes.position.array) }, plana = { P: Array.from(malha) };
    for (const m of [cano, plana]) { const n = m.P.length / 3; Object.assign(m, { S: Array(n * 4).fill(0), W: Array(n * 4).fill(1), U: Array(n * 2).fill(0) }); }
    const cruas = [cano, plana].map((m) => m.P.length / 9), gasto = await detalhe.arredondar([cano, plana], [-0.4, 0.1, -0.2], 400, Math.cos(52 * Math.PI / 180));
    const raio = (P) => Math.min(...Array.from({ length: P.length / 9 }, (_, t) => t * 9).flatMap((o) => [0, 3, 6].map((e) => { const f = (e + 3) % 9; return [Math.abs((P[o + e] + P[o + f]) / 2 - 0.5), Math.hypot((P[o + e + 1] + P[o + f + 1]) / 2 + 0.02, (P[o + e + 2] + P[o + f + 2]) / 2), Math.hypot(P[o + e + 1] + 0.02, P[o + e + 2]), Math.hypot(P[o + f + 1] + 0.02, P[o + f + 2])]; })).filter(([x, , a, b]) => x < 0.15 && a > 0.011 && b > 0.011).map(([, r]) => r));
    const antes = raio(Array.from(pecas[1].geometry.toNonIndexed().attributes.position.array)), depois = raio(cano.P);
    // Meia faceta: 11,09 mm com oito lados e 11,77 com dezesseis; o corte pede três quartos do caminho.
    add('DT3 cano de oito lados arredonda', antes < 0.0111 && depois > 0.0116, `meia faceta a ${(antes * 1000).toFixed(2)} → ${(depois * 1000).toFixed(2)} mm de 12`);
    add('DT3 chapa plana e canto reto não mudam', plana.P.length / 9 === cruas[1], `${cruas[1]} → ${plana.P.length / 9} triângulos`);
    add('DT3 respeita o orçamento', gasto <= 400 && cano.P.length / 9 - cruas[0] === gasto, `${gasto} de 400`);
  }
  {
    const { scene, pecas } = armaFalsa(VM_DETALHE.akm.pecas.slice(0, 1).map((p) => p.material)), base = kit.eixosDaArma(scene, pecas[0]);
    const { geometrias: [g] } = await detalhe.modelar(scene, pecas, 'akm', base), n = g.attributes.position.count, inicio = g.userData.miudas;
    const larga = Math.max(...VM_DETALHE.akm.pecas.map((p) => p.r)) * 1000;
    const borda = async (geometria) => (await kit.prepararMalha(geometria, base)).attributes.kitBorda.array, com = await borda(g);
    g.userData.miudas = n;
    const sem = await borda(g), razao = [];
    for (let i = inicio * 4; i < com.length; i += 1) if (i % 4 < 3 && sem[i] > 0 && com[i] < 60000) razao.push(com[i] / sem[i]);
    const faixa = VM_DETALHE.akm.quina[1] * 2.25 / Math.min(...razao);   // 2,25: mancha mais larga do shader
    add('DT7 gasto do rebite não cobre a cabeça', inicio > 0 && inicio < n && razao.length > 0 && faixa < 0.15 * larga && com.slice(0, inicio * 4).every((x, i) => x === sem[i]), `faixa de ${faixa.toFixed(2)} mm em ${larga.toFixed(1)} mm de raio`);
  }
  for (const nivel of ['high', 'low']) {
    globalThis.localStorage = { getItem: (k) => (k === 'awpbr_settings' ? JSON.stringify({ quality: nivel }) : null) };
    const nomes = [...new Set(VM_DETALHE.m4.pecas.map((p) => p.material))], { scene, pecas } = armaFalsa(nomes), antes = pecas.reduce((s, m) => s + m.geometry.index.count / 3, 0);
    globalThis.__glbDaRegua = { scene, animations: [] };
    const pai = new THREE.Group(), modulo = await consumidor();
    await new modulo.AuthoredViewModels(pai)._loadFamily('fab#m4').catch((e) => { avisos.push(e.message); });
    const saida = [], v = new THREE.Vector3();
    pai.traverse((o) => { if (o.isSkinnedMesh) saida.push(o); });
    const mais = saida.reduce((s, m) => s + m.geometry.attributes.position.count / 3, 0) - antes;
    const fora = saida.flatMap((m) => Array.from({ length: m.geometry.attributes.position.count }, (_, i) => i).filter((i) => { v.fromBufferAttribute(m.geometry.attributes.position, i); return Math.abs(v.z) * 1000 > 15 + ALTO_MM || m.geometry.attributes.skinIndex.getX(i) !== 1; })).length;
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
    try { saida[0]?.material.onBeforeCompile(shader); } catch (e) { avisos.push(e.message); }
    const pecasTri = VM_DETALHE.m4.pecas.reduce((s, p) => s + (detalhe.pecaDeDetalhe(p).length / 3) * p.lados.length, 0);
    add(`DT5 consumidor real, qualidade ${nivel}`, mais >= pecasTri && mais <= TETO && (nivel === 'high' || mais === pecasTri), `${mais} triângulos a mais, ${pecasTri} em peças ${avisos.splice(0).join(' ')}`);
    add(`DT5 peças no osso e junto da chapa, qualidade ${nivel}`, saida.length === nomes.length && fora === 0, `${fora} cantos fora`);
    add(`DT6 quina da arma chega ao shader, qualidade ${nivel}`, shader.uniforms.kitQuina?.value.x === VM_DETALHE.m4.quina[0]);
  }
  const outra = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  kit.materialDoKit(new THREE.MeshStandardMaterial(), ['aluminio', 0], new THREE.Matrix4(), {}).onBeforeCompile(outra);
  add('DT6 arma fora da lista mantém a quina do kit', outra.uniforms.kitQuina.value.toArray().join() === '0.8,0.6,0', outra.uniforms.kitQuina.value.toArray().join());
  return checks;
}

const ARQUIVOS = ['vm-detalhe.js', 'data/vmdetalhe.js', 'vm-kit.js', 'data/vmkit.js', 'authoredvm.js'];
const fontes = Object.fromEntries(await Promise.all(ARQUIVOS.map(async (f) => [f, await readFile(url(f), 'utf8')])));
let vez = 0;
const comoDado = (codigo) => `data:text/javascript;base64,${Buffer.from(`${codigo}\n// ${vez += 1}`).toString('base64')}`;
const absoluto = (codigo) => codigo.replace(/(from |import\()'([^'?]+)'/g, (tudo, antes, s) => (
  s.startsWith('data:') ? tudo : `${antes}'${s.startsWith('.') ? new URL(s, url('authoredvm.js')).href : import.meta.resolve(s)}'`));
const avisos = [];
THREE.TextureLoader.prototype.load = () => {};
async function montar(troca = {}) {
  const fonte = (f) => troca[f] || fontes[f], dado = comoDado(fonte('data/vmdetalhe.js')), vmkit = comoDado(fonte('data/vmkit.js'));
  const detalhe = comoDado(absoluto(fonte('vm-detalhe.js').replace("'./data/vmdetalhe.js'", `'${dado}'`)));
  const kit = comoDado(absoluto(fonte('vm-kit.js').replace("'./data/vmdetalhe.js'", `'${dado}'`).replace("'./vm-detalhe.js'", `'${detalhe}'`).replace("'./data/vmkit.js'", `'${vmkit}'`)));
  const carregador = comoDado('export class GLTFLoader { setMeshoptDecoder() {} loadAsync() { return Promise.resolve(globalThis.__glbDaRegua); } }');
  const consumidor = () => import(comoDado(absoluto(fonte('authoredvm.js').replace('if (NODE_RUNTIME || AUTHORED_KILLED) return null;', '').replace("'./vm-kit.js'", `'${kit}'`).replace("'three/addons/loaders/GLTFLoader.js'", `'${carregador}'`))));
  return { detalhe: await import(detalhe), dado: await import(dado), kit: await import(kit), vmkit: await import(vmkit), consumidor };
}

const { warn, info, log } = console;
console.info = console.log = () => {};
console.warn = (...a) => avisos.push(a.map((x) => x?.message || x).join(' '));
const checks = await auditar(await montar());
const result = { ok: checks.every((c) => c.ok), scope: 'arma sintética + consumidor real + censo dos GLB servidos', checks };
if (process.argv.includes('--mutantes')) {
  const M = {
    'orcamento-estourado': ['data/vmdetalhe.js', 'VM_DETALHE_TETO = 2000', 'VM_DETALHE_TETO = 4000'],
    'tabela-sem-medir': ['data/vmdetalhe.js', 'pino(ALU, [140.1, -86.2], 4.7, 1.3, DOIS), ', ''],
    'chapa-virada-ignorada': ['vm-detalhe.js', 'Math.min(wa * soma, wb * soma, wc * soma) < 0', 'Math.min(wa, wb, wc) * Math.sign(soma) < 0'],
    'peca-no-osso-errado': ['vm-detalhe.js', 'x.S.push(de.S[chao.canto * 4 + i]);', 'x.S.push(0);'],
    'peca-flutua': ['vm-detalhe.js', '(chao.alto + cz)', '(chao.alto + 0.004 + cz)'],
    'peca-sem-saia': ['vm-detalhe.js', 'f < 0 ? -FUNDO', 'f < 0 ? 0'],
    'chapa-plana-estufa': ['vm-detalhe.js', 'if (erro > ERRO_MIN &&', 'if (erro >= 0 &&'],
    'cano-facetado': ['vm-detalhe.js', 'erro < ERRO_MAX', 'erro < 1e-5'],
    'celular-com-tudo': ['vm-detalhe.js', 'const redondos = leve ? 0 : await', 'const redondos = await'],
    'textura-a-mais': ['data/vmkit.js', "CoroSolto_M_Polymer_Furniture: ['madeira', 0x46301f]", "CoroSolto_M_Polymer_Furniture: ['madeira', 0x46301f], x: ['aluminio', 0]"],
    'kit-sem-modelagem': ['vm-kit.js', 'obra?.geometrias[i] || m.geometry', 'm.geometry'],
    'quina-presa-no-padrao': ['vm-kit.js', ', VM_DETALHE[weaponId]?.quina)', ')'],
    'gasto-grosso': ['data/vmdetalhe.js', 'QUINA = Object.freeze([1.4, 0.5, 1])', 'QUINA = Object.freeze([2, 1.3, 1])'],
    'rebite-com-quina-da-arma': ['vm-kit.js', '(c < miudas ? 1 : MIUDA)', '1'],
    'arma-com-quina-do-rebite': ['vm-kit.js', '(c < miudas ? 1 : MIUDA)', 'MIUDA'],
    'quina-larga-em-todas': ['data/vmkit.js', '[0.8, 0.6, 0]', '[1.9, 0.9, 1]'],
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
