/* A mão em 1ª pessoa pega a arma da fábrica e a granada (extensão do AUD1).
   MA1 a ponta do dedo do gatilho não sai do outro lado do arco; MA2 a mão de apoio não aparece pelos
   rasgos do guarda-mão da G3; MA3 os cinco dedos encostam em cada granada, sem entrar nela;
   MA4 a correção some quando a mão solta a arma e o dedo não estica; MA5 cada granada usa a própria pega;
   MA6 a ponta do dedo aparece abaixo do receptor e não fura o fundo do arco; MA7 os dedos da mão de apoio
   passam por cima do guarda-mão sem tampar a linha da mira; MA8 o polegar da G3 dobra sobre o dedo médio;
   MA9 as pontas dos dedos de apoio deitam sobre a arma em vez de sobrar do lado de fora.
   Tudo passa pelo carregador real, com a pose e a pele medidas nos GLB servidos (vm-mao-censo.json):
     node tools/eval/vm-mao-check.mjs [--mutantes]
     node tools/eval/vm-mao-check.mjs --glb=<pasta>     (mede os pacotes inteiros, sem o censo)
     node tools/eval/vm-mao-check.mjs --censo=<pasta>   (refaz o censo) */
import { readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { VM_FABRICA_BYTES } from '../../public/js/data/vmfabrica.js';

const arg = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
const CENSO = new URL('./vm-mao-censo.json', import.meta.url), PUB = new URL('../../public/js/', import.meta.url);
const { Vector3: V, Quaternion: Q } = THREE;
const PELE = /CoroSolto_FP_(?:Hand|Gloves?)/i;

/* Meia largura do arco do gatilho da m4 no pacote: 7,0 mm de cada lado do plano da mira (malha
   GEO_WEAPON, faixa do gatilho). Antes do conserto as armas mediam de 13,8 a 28,2 mm. */
const ARCO_MM = 7.5;
/* Beirada de baixo dos rasgos do guarda-mão da G3, abaixo da mira (a da g3sg1 fica 25,7 mm mais alta).
   Dedo acima disso (41 e 67 mm) aparecia pelo rasgo em 94 e 90 pixels de 1440 × 960; abaixo, em 1 ou nenhum. */
const RASGO_MM = { g3: -59, g3sg1: -84.7 };
/* Ponta do dedo abaixo da mira: [centro, onde a câmera vê de 43 a 47% dela (36 a 43% rente ao receptor);
   fundo = topo do fundo do arco (142, 121 e 160 mm) mais 3 mm]. Medidas em PEGA-1P.md. */
const ALTURA_MM = { m4: [-128.5, -145], md97: [-128.5, -145], akm: [-110, -124], mp5: [-142.5, -163] };
/* Topo da arma no trecho dos dedos, abaixo da mira (malha, z a menos de 32 mm). A ponta precisa passar dele e
   parar MIRA_MM abaixo da linha da mira. Antes ela ficava de 16 a 27 mm abaixo do topo, escondida atrás da arma. */
const TOPO_MM = { m4: -34, md97: -34, m400: -46, mp5: -17, carbine: -12 };
const MIRA_MM = -3;
// Centro das pontas até o plano da mira, no censo: meio caminho entre a dobrada e a esticada na mesma altura
// (18,6 e 25,3 na m4; 11,3 e 17,3 na m400; 17,5 e 25,0 na mp5; 28,1 e 31,4 na carbine). PEGA-1P.md.
const LADO_MM = { m4: 22, md97: 22, m400: 14.3, mp5: 21.2, carbine: 29.7 };
// Topo do dedo médio no punho (malha), menos meia grossura de dedo: o polegar esticado parava em -134 e -160 mm.
const MEDIO_MM = { g3: -140, g3sg1: -166 };
// Corpo de cada granada medido no pacote, em cm: raio, centro no eixo da peça e meia altura (sem ela = esfera).
const CORPO = { he: { raio: 3.2, centro: -3.4 }, flash: { raio: 2.45, centro: -0.4, meia: 6.8 }, smoke: { raio: 3.2, centro: -0.4, meia: 6.8 } };
// Folga do dedo até a peça, em mm: luva cede até 4,5 (sem aparecer do outro lado) e 3 de vão já lê solto.
const FOLGA_MM = [-4.5, 3];
const DEDOS = ['thumb', 'index', 'middle', 'ring', 'pinky'], LONGOS = DEDOS.slice(1);
const NOS_ARMA = ['hand_r', ...[1, 2, 3].flatMap((j) => [`index_0${j}_r`, `thumb_0${j}_r`]), 'upperarm_l', 'lowerarm_l', 'hand_l', 'thumb_02_l', ...LONGOS.flatMap((d) => [1, 2, 3].map((j) => `${d}_0${j}_l`)),
  ...['SIGHT', 'UP', 'MUZZLE'].map((s) => `SOCKET_FAB_${s}`)];
const NOS_GRANADA = ['hand_r', ...DEDOS.flatMap((d) => [1, 2, 3].map((j) => `${d}_0${j}_r`)), 'UTILITY_HE', 'UTILITY_FLASH', 'UTILITY_SMOKE'];
const COM_PELE = /^((index|thumb)_03_r|(index|middle|ring|pinky)_03_l)$/;

function aplicar(scene, clip, t = 0) {
  for (const trilha of clip.tracks) {
    const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(trilha.name);
    scene.getObjectByName(nodeName)?.[propertyName]?.fromArray?.(trilha.createInterpolant().evaluate(t));
  }
  scene.updateMatrixWorld(true);
}
const clipeDe = (gltf, nome) => gltf.animations.find((a) => new RegExp(`${nome}$`, 'i').test(a.name));
// Pele de cada osso no mundo, pelo osso de maior peso.
function peles(scene, filtro) {
  const saida = {}, eixo = ['getX', 'getY', 'getZ', 'getW'];
  scene.traverse((o) => {
    if (!o.isSkinnedMesh || ![].concat(o.material).some((m) => PELE.test(m.name))) return;
    const { position, skinIndex, skinWeight } = o.geometry.attributes;
    for (let k = 0; k < position.count; k += 1) {
      const dono = eixo.reduce((a, g) => (skinWeight[g](k) > skinWeight[a](k) ? g : a)), nome = o.skeleton.bones[skinIndex[dono](k)].name;
      if (filtro.test(nome)) (saida[nome] ||= []).push(o.applyBoneTransform(k, new V().fromBufferAttribute(position, k)).applyMatrix4(o.matrixWorld));
    }
  });
  return saida;
}
const lerGlb = async (arquivo) => (await import('./lib/glbchars-node.mjs')).parseGlb(await readFile(arquivo));
const n5 = (l) => l.map((x) => +x.toFixed(5));

/* Censo: a cadeia de ossos no quadro 0 do repouso (o que fica acima dela vira uma matriz só) e,
   por osso, os pontos extremos da pele em 26 direções, no espaço do osso. */
async function censoDe(arquivo, nomes, filtro) {
  const gltf = await lerGlb(arquivo), { scene } = gltf, direcoes = [];
  aplicar(scene, clipeDe(gltf, 'idle'));
  const quem = nomes.map((n) => scene.getObjectByName(n)), nos = quem.map((no, i) => {
    let pai = no.parent;
    while (pai && !quem.includes(pai)) pai = pai.parent;
    const m = (pai ? pai.matrixWorld.clone().invert() : new THREE.Matrix4()).multiply(no.matrixWorld), p = new V(), q = new Q(), s = new V();
    m.decompose(p, q, s);
    return [nomes[i], quem.indexOf(pai), n5(p.toArray()), n5(q.toArray()), n5(s.toArray())];
  });
  for (let i = 0; i < 27; i += 1) if (i !== 13) direcoes.push(new V((i % 3) - 1, (Math.floor(i / 3) % 3) - 1, Math.floor(i / 9) - 1));
  const pele = {};
  for (const [nome, pontos] of Object.entries(peles(scene, filtro))) {
    const inv = scene.getObjectByName(nome).matrixWorld.clone().invert(), la = pontos.map((v) => v.applyMatrix4(inv));
    pele[nome] = [...new Set(direcoes.map((d) => la.reduce((a, v) => (v.dot(d) > a.dot(d) ? v : a))))].map((v) => n5(v.toArray()));
  }
  return { nos, pele };
}
if (arg('censo')) {
  const linhas = [];
  for (const [id, bytes] of Object.entries(VM_FABRICA_BYTES)) linhas.push(`  ${JSON.stringify(id)}: ${JSON.stringify({ bytes, ...await censoDe(`${arg('censo')}/${id}.glb`, NOS_ARMA, COM_PELE) })}`);
  linhas.push(`  "grenade": ${JSON.stringify(await censoDe(`${arg('censo')}/grenade.glb`, NOS_GRANADA, /_0[23]_r$/))}`);
  await writeFile(CENSO, `{\n "gerado": "node tools/eval/vm-mao-check.mjs --censo=<pasta>",\n "pacotes": {\n${linhas.join(',\n')}\n }\n}\n`);
}
const censo = JSON.parse(await readFile(CENSO, 'utf8')).pacotes;

// Recarga da régua: a mão inteira sai da arma no meio do clipe e volta.
function clipesDe(nos) {
  const trilhas = (giro) => nos.filter(([n]) => /_[rl]$/.test(n)).flatMap(([n, , p, q]) => {
    const volta = new Q().setFromAxisAngle(new V(0, 0, 1), giro).multiply(new Q(...q)).toArray();
    return [new THREE.QuaternionKeyframeTrack(`${n}.quaternion`, [0, 0.5, 1], [...q, ...volta, ...q]), new THREE.VectorKeyframeTrack(`${n}.position`, [0, 1], [...p, ...p])];
  });
  return ['idle', 'reload_tac', 'throw_start', 'throw_end'].map((nome) => new THREE.AnimationClip(nome, 1, trilhas(nome === 'idle' ? 0 : 1)));
}
function pacoteDoCenso(id) {
  const { nos, pele } = censo[id], scene = new THREE.Group(), feitos = [];
  scene.add(new THREE.PerspectiveCamera(80, 16 / 9));
  for (const [nome, pai, p, q, s] of nos) {
    const no = /^(SOCKET|UTILITY)/.test(nome) ? new THREE.Object3D() : new THREE.Bone();
    no.name = nome; no.position.fromArray(p); no.quaternion.fromArray(q); no.scale.fromArray(s);
    (feitos[pai] || scene).add(no); feitos.push(no);
  }
  scene.updateMatrixWorld(true);
  const ossos = feitos.filter((n) => n.isBone), pos = [], indice = [], peso = [];
  for (const [nome, pontos] of Object.entries(pele)) for (const ponto of pontos) {
    const osso = ossos.findIndex((o) => o.name === nome);
    pos.push(...new V(...ponto).applyMatrix4(ossos[osso].matrixWorld).toArray()); indice.push(osso, 0, 0, 0); peso.push(1, 0, 0, 0);
  }
  const g = new THREE.BufferGeometry(), material = new THREE.MeshStandardMaterial();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(indice, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(peso, 4));
  material.name = 'CoroSolto_FP_Hand';
  const malha = new THREE.SkinnedMesh(g, material);
  malha.name = 'SK_Hand_L'; scene.add(malha); malha.bind(new THREE.Skeleton(ossos));
  return { scene, animations: clipesDe(nos) };
}
const pacote = (id) => (arg('glb') ? lerGlb(`${arg('glb')}/${id}.glb`) : pacoteDoCenso(id));

const lugar = (scene, n) => scene.getObjectByName(n).getWorldPosition(new V());
function eixos(scene) {
  const o = lugar(scene, 'SOCKET_FAB_SIGHT'), y = lugar(scene, 'SOCKET_FAB_UP').sub(o).normalize(), z = lugar(scene, 'SOCKET_FAB_MUZZLE').sub(o).cross(y).normalize();
  return { o, y, z };
}
const vaoDaMira = (scene) => lugar(scene, 'SOCKET_FAB_SIGHT').distanceTo(lugar(scene, 'SOCKET_FAB_MUZZLE'));
const mm = (x) => x.toFixed(1);

async function auditar({ consumidor }) {
  const checks = [], add = (name, ok, detail = '') => checks.push({ name, ok: ok === true, detail });
  const abrir = async (chave, id) => {
    const gltf = globalThis.__glbDaRegua = await pacote(id), crus = gltf.animations;
    gltf.scene.updateMatrixWorld(true);
    const vao = chave === 'grenade' ? 0 : vaoDaMira(gltf.scene), modulo = await consumidor(), vm = new modulo.AuthoredViewModels(new THREE.Group());
    const entry = await vm._loadFamily(chave).catch((e) => { avisos.push(e.message); return null; });
    entry?.mount?.updateMatrixWorld(true);
    return { vm, entry, crus, vao };
  };
  const cru = (gltf, nome) => gltf.find((a) => new RegExp(`${nome}$`, 'i').test(a.name));
  for (const id of Object.keys(VM_FABRICA_BYTES)) {
    if (!arg('glb') && censo[id]?.bytes !== VM_FABRICA_BYTES[id]) { add(`MA1 ${id} medida`, false, 'GLB mudou: refaça com --censo'); continue; }
    const { entry, crus, vao } = await abrir(`fab#${id}`, id);
    if (!entry) { add(`MA1 ${id} carrega`, false, avisos.splice(0).join(' ')); continue; }
    const { scene, clips } = entry;
    aplicar(scene, clips.get('idle'));
    const esc = vaoDaMira(scene) / vao / 1000;   // o pacote já entrou na escala da câmera
    const b = eixos(scene), pele = peles(scene, COM_PELE), ponta = Math.min(...pele.index_03_r.map((v) => v.sub(b.o).dot(b.z))) / esc;
    add(`MA1 ${id} dedo dentro do arco`, ponta >= -ARCO_MM, `ponta a ${mm(-ponta)} mm do plano do gatilho`);
    if (ALTURA_MM[id]) {
      const y = pele.index_03_r.map((v) => v.dot(b.y) / esc), [centro, fundo] = ALTURA_MM[id], meio = (Math.min(...y) + Math.max(...y)) / 2;
      add(`MA6 ${id} ponta do dedo na abertura do arco`, meio <= centro && Math.min(...y) >= fundo, `centro a ${mm(meio)} mm e fundo a ${mm(Math.min(...y))} mm da mira`);
    }
    if (RASGO_MM[id]) {
      const alto = Math.max(...LONGOS.flatMap((d) => pele[`${d}_03_l`]).map((v) => v.sub(b.o)).filter((v) => v.dot(b.z) > 0).map((v) => v.dot(b.y))) / esc;
      add(`MA2 ${id} dedos abaixo do rasgo`, Number.isFinite(alto) && alto <= RASGO_MM[id], `ponta mais alta a ${mm(alto)} mm da mira`);
    }
    if (TOPO_MM[id]) {
      const alto = Math.max(...['middle', 'ring'].flatMap((d) => pele[`${d}_03_l`]).map((v) => v.sub(b.o).dot(b.y))) / esc;
      add(`MA7 ${id} dedos por cima do guarda-mão`, alto >= TOPO_MM[id] + 2 && alto <= MIRA_MM, `ponta a ${mm(alto)} mm da mira, topo da arma a ${TOPO_MM[id]}`);
      const lados = ['middle', 'ring'].map((d) => pele[`${d}_03_l`].reduce((t, v, _, l) => t + v.dot(b.z) / l.length, 0) / esc);   // já descontada a origem
      add(`MA9 ${id} dedos deitados sobre a arma`, (lados[0] + lados[1]) / 2 <= LADO_MM[id], `centro das pontas a ${mm((lados[0] + lados[1]) / 2)} mm do plano da mira`);
    }
    if (MEDIO_MM[id]) {
      const baixo = Math.min(...pele.thumb_03_r.map((v) => v.sub(b.o).dot(b.y))) / esc;
      add(`MA8 ${id} polegar dobrado no punho`, baixo <= MEDIO_MM[id], `ponta a ${mm(baixo)} mm da mira`);
    }
    const recarga = clips.get('reload_tac') || clips.get('reload'), original = cru(crus, recarga?.name || '-');
    if (!recarga || !original) continue;
    const dura = recarga.duration, juntas = ['index_02_r', 'index_03_r', 'hand_l', 'thumb_03_r'].map((n) => [n, recarga, original].map((c) => (typeof c === 'string' ? c : c.tracks.find((t) => t.name === `${n}.quaternion`))));
    if (!arg('glb')) add(`MA4 ${id} mão solta fica com a recarga`, juntas.every(([, a, o]) => new Q(...a.createInterpolant().evaluate(dura / 2)).angleTo(new Q(...o.createInterpolant().evaluate(dura / 2))) < 0.01), 'meio da recarga igual ao pacote');
    const volta = juntas.slice(0, 2).every(([n, a]) => new Q(...a.createInterpolant().evaluate(0)).angleTo(new Q(...clips.get('idle').tracks.find((t) => t.name === `${n}.quaternion`).values)) < 0.02);
    if (!arg('glb')) add(`MA4 ${id} recarga começa na pose de repouso`, volta);
  }
  const { vm, entry } = await abrir('grenade', 'grenade'), usados = new Set();
  if (!entry) { add('MA3 granada carrega', false, avisos.splice(0).join(' ')); return checks; }
  for (const [kind, tipo] of [['frag', 'he'], ['flash', 'flash'], ['smoke', 'smoke']]) {
    vm.held = null;
    vm.holdUtility(kind);
    const { scene, clips } = entry; usados.add(clips);
    aplicar(scene, clips.get('idle'));
    const peca = entry.utilityModels.get(tipo), inv = peca.matrixWorld.clone().invert(), { raio, centro, meia } = CORPO[tipo], pele = peles(scene, /_0[23]_r$/);
    for (const d of DEDOS) {
      const folga = Math.min(...[2, 3].flatMap((j) => pele[`${d}_0${j}_r`]).map((v) => {
        v.applyMatrix4(inv).multiplyScalar(100).y -= centro;   // a peça vem em metros
        return meia ? (Math.abs(v.y) > meia ? 99 : Math.hypot(v.x, v.z)) : v.length();
      })) - raio;
      add(`MA3 ${tipo} ${d} encosta`, folga * 10 >= FOLGA_MM[0] && folga * 10 <= FOLGA_MM[1], `${mm(folga * 10)} mm até a peça`);
    }
    // Outra peça passou pela mão e esta sai sem espera: a pega certa vem junto.
    vm.holdUtility(kind === 'frag' ? 'smoke' : 'frag'); vm.releaseUtility();
    vm.throwUtility(kind, 1);
    add(`MA5 ${tipo} arremessa com a própria pega`, entry.clips === clips);
    vm.utility = null;
  }
  add('MA5 três granadas, três pegas', usados.size === 3, `${usados.size} jogos de clipe`);
  return checks;
}

const ARQUIVOS = ['vm-mao.js', 'data/vmmao.js', 'authoredvm.js'];
const url = (rel) => new URL(rel, PUB);
const fontes = Object.fromEntries(await Promise.all(ARQUIVOS.map(async (f) => [f, await readFile(url(f), 'utf8')])));
let vez = 0;
const comoDado = (codigo) => `data:text/javascript;base64,${Buffer.from(`${codigo}\n// ${vez += 1}`).toString('base64')}`;
const absoluto = (codigo) => codigo.replace(/(from |import\()'([^'?]+)'/g, (tudo, antes, s) => (
  s.startsWith('data:') ? tudo : `${antes}'${s.startsWith('.') ? new URL(s, url('authoredvm.js')).href : import.meta.resolve(s)}'`));
const avisos = [];
THREE.TextureLoader.prototype.load = () => {};
async function montar(troca = {}) {
  const fonte = (f) => troca[f] || fontes[f];
  const mao = comoDado(absoluto(fonte('vm-mao.js').replace("'./data/vmmao.js'", `'${comoDado(fonte('data/vmmao.js'))}'`)));
  const carregador = comoDado('export class GLTFLoader { setMeshoptDecoder() {} loadAsync() { return Promise.resolve(globalThis.__glbDaRegua); } }');
  const codigo = absoluto(fonte('authoredvm.js').replace('if (NODE_RUNTIME || AUTHORED_KILLED) return null;', '').replace("'./vm-mao.js'", `'${mao}'`).replace("'three/addons/loaders/GLTFLoader.js'", `'${carregador}'`));
  return { consumidor: () => import(comoDado(codigo)) };
}

const { warn, info, log } = console;
console.info = console.log = () => {};
console.warn = (...a) => avisos.push(a.map((x) => x?.message || x).join(' '));
const checks = await auditar(await montar());
const result = { ok: checks.every((c) => c.ok), scope: arg('glb') ? 'pacotes servidos inteiros' : 'censo dos GLB servidos + consumidor real', checks };
if (process.argv.includes('--mutantes')) {
  const M = {
    'arma-sem-correcao': ['authoredvm.js', "MAO_ON && bruta === 'fab'", 'false'],
    'granada-sem-correcao': ['authoredvm.js', "MAO_ON && family === 'grenade'", 'false'],
    'uma-pega-para-as-tres': ['authoredvm.js', "entry.pegas?.[kind === 'frag' ? 'he' : kind]", 'entry.pegas?.he'],
    'dedo-atravessa': ['data/vmmao.js', 'PONTA_ALEM = 0.007', 'PONTA_ALEM = 0.014'],
    'dedo-abre-para-dentro': ['vm-mao.js', 'setFromAxisAngle(base.y, -giro)', 'setFromAxisAngle(base.y, giro)'],
    'dedo-rente-ao-receptor': ['vm-mao.js', ', -queda * GRAU)', ', 0)'],
    'dedo-fura-o-arco': ['vm-mao.js', ', -queda * GRAU)', ', -3 * queda * GRAU)'],
    'apoio-de-lado': ['data/vmmao.js', '  m4: [-30, 0.012, 0.005],\n', ''],
    'dedos-esticados': ['data/vmmao.js', '  m4: [0, 50],\n', ''],
    'dobra-ao-contrario': ['vm-mao.js', 'setFromAxisAngle(eixo, graus * GRAU)', 'setFromAxisAngle(eixo, -graus * GRAU)'],
    'dobra-de-dedo-errado': ['vm-mao.js', "[1, 2, 3].map((j) => scene.getObjectByName(`${dedo}_0${j}_l`))", "[1, 2, 3].map((j) => scene.getObjectByName(`${dedo}_0${j}_r`))"],
    'apoio-tampa-a-mira': ['data/vmmao.js', 'carbine: [-23, 0.010,', 'carbine: [-23, 0.03,'],
    'polegar-esticado': ['data/vmmao.js', 'POLEGAR = Object.freeze({ g3: DOBRADO, ', 'POLEGAR = Object.freeze({ '],
    'apoio-esquecido': ['data/vmmao.js', '  g3sg1: [15, -0.003, -0.008],\n', ''],
    'apoio-ao-contrario': ['vm-mao.js', 'graus * GRAU), antes', '-graus * GRAU), antes'],
    'peca-ao-longo-dos-dedos': ['vm-mao.js', 'model.quaternion.fromArray(peca.q).normalize();', ''],
    'peca-fora-da-palma': ['vm-mao.js', 'model.position.fromArray(peca.p);', ''],
    'correcao-presa-na-recarga': ['vm-mao.js', 'return 1 - THREE.MathUtils.smoothstep(longe, PLENO, NULO);', 'return 1;'],
    'recarga-sem-correcao': ['vm-mao.js', 'return 1 - THREE.MathUtils.smoothstep(longe, PLENO, NULO);', 'return clip === idle ? 1 : 0;'],
    'arremesso-com-a-pega-anterior': ['authoredvm.js', '    this._pegar(entry, kind);\n    const names', '    const names'],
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
