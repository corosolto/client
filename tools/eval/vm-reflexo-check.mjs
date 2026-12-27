/* Metal neutro na AK-47, que tem textura própria e fica fora do kit. Carrega o GLB aprovado pelo carregador real.
   RX1 a tabela cobre toda peça da arma e nenhuma mão; RX2 o reflexo não devolve o azul do céu;
   RX3 o aço escurece até a faixa da prancha e a madeira não muda; RX4 malha e boca do cano são as aprovadas;
   RX5 nenhuma textura a mais; RX6 o material é descartado com a arma.
     node tools/eval/vm-reflexo-check.mjs [--mutantes] */
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { isVmResource } from '../../public/js/vmownership.js';
import { parseGlb } from './lib/glbchars-node.mjs';

const PUB = new URL('../../public/', import.meta.url), url = (rel) => new URL(`js/${rel}`, PUB);
const GLB = await readFile(new URL('models/viewmodels/coro/ak-hires.glb', PUB));
const CEU = [0.075, 0.16, 0.36];   // zênite do reflexo do jogo, linear (_buildEnv em game.js)
const MAO = /hand|glove|sleeve/i;
const fontes = Object.fromEntries(await Promise.all(['vm-reflexo.js', 'data/vmkit.js', 'authoredvm.js'].map(async (f) => [f, await readFile(url(f), 'utf8')])));
let vez = 0;
const comoDado = (codigo) => `data:text/javascript;base64,${Buffer.from(`${codigo}\n// ${vez += 1}`).toString('base64')}`;
const absoluto = (codigo) => codigo.replace(/(from |import\()'([^'?]+)'/g, (tudo, antes, s) => (
  s.startsWith('data:') ? tudo : `${antes}'${s.startsWith('.') ? new URL(s, url('authoredvm.js')).href : import.meta.resolve(s)}'`));
const malhas = (raiz) => { const l = []; raiz.traverse((o) => { if (o.isMesh) l.push(o); }); return l; };

async function montar(troca = {}) {
  const fonte = (f) => troca[f] || fontes[f], dado = comoDado(fonte('data/vmkit.js'));
  const reflexo = comoDado(absoluto(fonte('vm-reflexo.js').replace("'./data/vmkit.js'", `'${dado}'`)));
  const carregador = comoDado('export class GLTFLoader { setMeshoptDecoder() {} loadAsync() { return Promise.resolve(globalThis.__glbDaRegua); } }');
  const consumidor = await import(comoDado(absoluto(fonte('authoredvm.js').replace('if (NODE_RUNTIME || AUTHORED_KILLED) return null;', '')
    .replace("'./vm-reflexo.js'", `'${reflexo}'`).replace("'three/addons/loaders/GLTFLoader.js'", `'${carregador}'`))));
  return { dado: await import(dado), consumidor };
}

async function auditar({ dado, consumidor }) {
  const checks = [], add = (name, ok, detail = '') => checks.push({ name, ok: ok === true, detail });
  const cru = await parseGlb(GLB), pai = new THREE.Group(), vm = new consumidor.AuthoredViewModels(pai);
  globalThis.__glbDaRegua = cru;
  const entry = await vm._loadFamily('gold#ak'), antes = malhas(cru.scene), depois = malhas(entry.scene);
  const par = antes.map((o) => [o, depois.find((d) => d.name === o.name)]), arma = par.filter(([o]) => !MAO.test(o.material.name)), mao = par.filter(([o]) => MAO.test(o.material.name));
  const ficha = dado.VM_REFLEXO.ak || { materiais: [], aco: [1, 0] }, [tom] = ficha.aco;
  add('RX1 toda peça da arma corrigida', arma.length > 0 && arma.every(([, d]) => d.material.userData.vmReflexo), `${arma.filter(([, d]) => d.material.userData.vmReflexo).length}/${arma.length}`);
  add('RX1 mão intacta', mao.length > 0 && mao.every(([, d]) => !d.material.userData.vmReflexo), `${mao.length} malhas`);
  const shaderDe = (m) => { const s = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(s); return s; };
  const s = shaderDe(arma[0][1].material), luz = s.uniforms.reflexoLuz?.value.toArray() || [1, 1, 1, 1], cinza = CEU[0] * 0.2126 + CEU[1] * 0.7152 + CEU[2] * 0.0722;
  const devolve = CEU.map((c) => cinza + (c - cinza) * luz[0]), azul = devolve[2] / devolve[0];
  add('RX2 reflexo do céu quase neutro', azul <= 1.5 && s.fragmentShader.includes('indirectSpecular = reflexoCor(reflectedLight.indirectSpecular, reflexoLuz.x)'), `azul sobre vermelho ${(CEU[2] / CEU[0]).toFixed(1)} → ${azul.toFixed(2)}`);
  const cor = arma.filter(([o]) => !o.material.map).map(([, d]) => d.material.color.getHex()), azulada = cor.filter((c) => (c & 255) > (c >> 16));
  add('RX2 peça sem textura de cor neutra', cor.length > 0 && !azulada.length, cor.map((c) => `#${c.toString(16)}`).join(' '));
  add('RX3 aço escurece, madeira não', tom <= TOM && s.fragmentShader.includes('mix(1.0, reflexoAco.x, reflexoMetal)'), `tom do metal ${tom}`);
  add('RX4 malha aprovada', arma.every(([o, d]) => d.geometry === o.geometry), `${arma.length} malhas do GLB, sem cópia`);
  add('RX4 boca do cano no lugar', entry.sockets?.boca?.name === 'SOCKET_GOLD_BARREL', entry.sockets?.boca?.name);
  add('RX6 material sai da memória com a arma', arma.every(([, d]) => isVmResource(d.material)), 'marcado como próprio em vmownership.js');
  const texturas = (l) => new Set(l.flatMap(([, d]) => ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'].map((k) => d.material[k]?.uuid)).filter(Boolean)).size, base = texturas(arma.map(([o]) => [o, o]));
  add('RX5 nenhuma textura a mais', texturas(arma) === base && !Object.values(s.uniforms).some((u) => u.value?.isTexture), `${base} do modelo`);
  return checks;
}
const TOM = 0.6;

const { warn, info, log } = console;
console.info = console.log = console.warn = () => {};
const checks = await auditar(await montar());
const result = { ok: checks.every((c) => c.ok), scope: 'GLB aprovado + carregador real; não mede pixel', checks };
if (process.argv.includes('--mutantes')) {
  const M = {
    'reflexo-azul': ['data/vmkit.js', 'VM_KIT_LUZ = Object.freeze([0.15,', 'VM_KIT_LUZ = Object.freeze([1,'],
    'ceu-inteiro-no-shader': ['vm-reflexo.js', 'reflexoCor(reflectedLight.indirectSpecular, reflexoLuz.x)', 'reflectedLight.indirectSpecular'],
    'arma-fora-da-tabela': ['data/vmkit.js', '  ak: Object.freeze({\n    materiais', '  akm: Object.freeze({\n    materiais'],
    'ferrolho-esquecido': ['data/vmkit.js', "'assault_ak Material', 'CoroSolto_AK_Bolt'", "'assault_ak Material'"],
    'ferrolho-azul': ['data/vmkit.js', 'CoroSolto_AK_Bolt: 0x2b2a28', 'CoroSolto_AK_Bolt: 0x24292f'],
    'luva-junto': ['data/vmkit.js', "'CoroSolto_AK_Bolt'],", "'CoroSolto_AK_Bolt', 'CoroSolto_FP_Gloves'],"],
    'aco-espelhado': ['data/vmkit.js', 'aco: [0.5,', 'aco: [1,'],
    'madeira-escura-junto': ['vm-reflexo.js', 'mix(1.0, reflexoAco.x, reflexoMetal)', 'reflexoAco.x'],
    'consumidor-desligado': ['authoredvm.js', 'if (KIT_ON && golden) {', 'if (false) {'],
    'material-que-vaza': ['vm-reflexo.js', 'ownVmResource(material.clone())', 'material.clone()'],
    'malha-trocada': ['vm-reflexo.js', '    n += 1;', '    o.geometry = o.geometry.clone();\n    n += 1;'],
  };
  result.mutations = [];
  for (const [name, [arquivo, antes, depois]] of Object.entries(M)) {
    if (fontes[arquivo].split(antes).length !== 2) throw new Error(`mutante não aplicado uma única vez: ${name}`);
    const r = await montar({ [arquivo]: fontes[arquivo].replace(antes, depois) }).then(auditar).catch((e) => [{ name: `erro: ${e.message}`, ok: false }]);
    result.mutations.push({ name, detected: r.some((c) => !c.ok), failed: r.filter((c) => !c.ok).map((c) => c.name) });
  }
  result.ok &&= result.mutations.length > 0 && result.mutations.every((m) => m.detected);
}
Object.assign(console, { warn, info, log });
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
