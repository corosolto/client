// Roda o TretaStage real no Node: three e mixer reais, renderer e loader de textura falsos.
// Mede o que o palco toca, não o texto do palco.
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {readGLB} from './tp-mount-probe.mjs';

const PALCO = new URL('../../public/js/treta-stage.js', import.meta.url).href;
// three vem do vendor, como no navegador (importmap); não depende de node_modules
const VENDOR = new URL('../../public/vendor/', import.meta.url);
const THREE_URL = new URL('three.module.js', VENDOR).href;
const GLTF_URL = new URL('addons/loaders/GLTFLoader.js', VENDOR).href;

// three do palco: tudo real, menos o que precisa de GPU; o render falso atualiza as matrizes
// como o real e conta as malhas visíveis da cena que recebeu
const threeFalso = `export * from ${JSON.stringify(THREE_URL)};
export class WebGLRenderer { constructor(){ this.domElement={pai:null,setAttribute(){},remove(){ if(this.pai)this.pai.filhos=this.pai.filhos.filter((x)=>x!==this); this.pai=null; },toDataURL(){return '';}}; this.info={render:{triangles:0,calls:0}}; }
 setPixelRatio(){} setSize(){} setAnimationLoop(f){ this.loop=f; } render(scene){ this.quadros=(this.quadros||0)+1; if(scene.matrixWorldAutoUpdate!==false)scene.updateMatrixWorld(); let m=0; scene.traverseVisible((o)=>{ if(o.isMesh)m++; }); this.malhas=m; } dispose(){} forceContextLoss(){} }
export class PMREMGenerator { fromEquirectangular(){ return {texture:null,dispose(){}}; } dispose(){} }`;
// GLTFLoader real sobre o GLB sem texturas (imagem precisa de DOM)
const loaderFalso = `import {GLTFLoader as Real} from ${JSON.stringify(GLTF_URL)};
export class GLTFLoader { loadAsync(path){ const porta=globalThis.__portaCarga; const b=globalThis.__glbSemTextura(path); return Promise.resolve(porta).then(()=>new Promise((ok,erro)=>new Real().parse(b,'',ok,erro))); } }`;

let fontePalco = null;
registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL === PALCO && specifier === 'three') return {url: 'data:text/javascript,' + encodeURIComponent(threeFalso), shortCircuit: true};
    if (context.parentURL === PALCO && specifier === 'three/addons/loaders/GLTFLoader.js') return {url: 'data:text/javascript,' + encodeURIComponent(loaderFalso), shortCircuit: true};
    if (specifier === 'three') return {url: THREE_URL, shortCircuit: true};
    if (specifier.startsWith('three/addons/')) return {url: new URL(specifier.slice('three/'.length), VENDOR).href, shortCircuit: true};
    return next(specifier, context);
  },
  load(url, context, next) {
    return url === PALCO && fontePalco ? {format: 'module', source: fontePalco, shortCircuit: true} : next(url, context);
  },
});

globalThis.__glbSemTextura = (path) => {
  const {json, bin} = readGLB(`public${path}`);
  delete json.images; delete json.textures; delete json.samplers;
  for (const m of json.materials || []) {
    for (const k of Object.keys(m)) if (k.endsWith('Texture')) delete m[k];
    for (const k of Object.keys(m.pbrMetallicRoughness || {})) if (k.endsWith('Texture')) delete m.pbrMetallicRoughness[k];
  }
  for (const k of ['extensionsUsed', 'extensionsRequired']) if (json[k]) json[k] = json[k].filter((e) => e !== 'EXT_texture_webp');
  let txt = Buffer.from(JSON.stringify(json));
  txt = Buffer.concat([txt, Buffer.alloc((4 - (txt.length % 4)) % 4, 0x20)]);
  const binPad = bin ? Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]) : Buffer.alloc(0);
  const out = Buffer.alloc(12 + 8 + txt.length + (bin ? 8 + binPad.length : 0));
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(txt.length, 12); out.writeUInt32LE(0x4e4f534a, 16); txt.copy(out, 20);
  if (bin) { const o = 20 + txt.length; out.writeUInt32LE(binPad.length, o); out.writeUInt32LE(0x004e4942, o + 4); binPad.copy(out, o + 8); }
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.length);
};

// prefers-reduced-motion responde pela preferência simulada, nas duas formas da consulta
let reduzir = false;
globalThis.matchMedia = (q) => ({matches: /prefers-reduced-motion:\s*reduce/.test(q) ? reduzir : /prefers-reduced-motion:\s*no-preference/.test(q) ? !reduzir : false});
globalThis.devicePixelRatio ??= 1;
globalThis.ResizeObserver ??= class { observe() {} disconnect() {} };
globalThis.document ??= {hidden: false};

// tempo controlado: o Clock do three lê performance.now a cada getDelta
let agora = 0;
Object.defineProperty(performance, 'now', {value: () => agora, configurable: true, writable: true});

// host novo por palco: guarda o que o palco anexa e o canvas sai com remove(), como no DOM
const novoHost = () => ({filhos: [], append(...n) { for (const x of n) { x.remove?.(); x.pai = this; this.filhos.push(x); } },
  replaceChildren(...n) { for (const x of this.filhos) x.pai = null; this.filhos = []; this.append(...n); }, set textContent(v) { this.replaceChildren(); },
  getBoundingClientRect: () => ({width: 400, height: 400}), dispatchEvent() {}});

// fonte: texto alternativo do treta-stage.js (mutantes); o módulo fica em cache, então só uma carga por processo
let carregado = false;
export async function carregarPalco(fonte = null) {
  if (carregado) throw new Error('carregarPalco: palco já avaliado neste processo; uma fonte nova seria ignorada');
  carregado = true;
  fontePalco = fonte;
  return (await import(PALCO)).TretaStage;
}

// Carrega o modelo como a loja carrega e roda o laço que o palco registrou, com passo fixo.
// Mede só depois de `aquecer` s (revelação e uma volta inteira de clipe já passaram), na `janela`:
// nós cuja matriz de mundo (relativa ao modelo) muda, quadros por passo e malhas visíveis.
export async function medirPalco(TretaStage, model, opcoes = {}, {aquecer = 6, janela = 2, reduzido = false, ocultoNaCarga = false, reaberto = false} = {}) {
  reduzir = reduzido;
  const host = novoHost();
  // reaberto: a loja fecha e reabre a vitrine durante a carga no mesmo host (replaceChildren),
  // e descarta o palco antigo quando a carga dele termina; o medido é o novo.
  // 'antigo-por-ultimo' segura a carga antiga até a nova terminar
  let antigo = null, cargaAntiga = null, soltar = null;
  if (reaberto === 'antigo-por-ultimo') globalThis.__portaCarga = new Promise((ok) => { soltar = ok; });
  if (reaberto) { antigo = new TretaStage(host, opcoes); cargaAntiga = antigo.load(model); host.replaceChildren(); }
  globalThis.__portaCarga = null;
  const stage = new TretaStage(host, opcoes);
  // ocultoNaCarga: a aba fica oculta enquanto o GLB carrega e volta antes da medição
  document.hidden = ocultoNaCarga;
  await stage.load(model);
  document.hidden = false;
  if (antigo) { soltar?.(); await cargaAntiga; antigo.dispose(); }
  // palco que não montou o modelo: nada desenhado, para a checagem reprovar com a causa
  if (!stage.model) { stage.dispose(); return {clipes: [], ossos: 0, ossosMexeram: 0, nosMexeram: 0, quadros: 0, passos: 0, malhas: 0, giro: 0, canvasNoHost: false}; }
  const passo = 1 / 30;
  // o relógio do palco é o real; o harness só avança o performance.now que ele lê
  const tique = () => { agora += passo * 1000; stage.renderer.loop(); };
  const asset = stage.model.children[0].children[0];
  const nos = [];
  asset.traverse((o) => { if (o !== asset) nos.push(o); });
  for (let i = 0; i < Math.round(aquecer / passo); i++) tique();
  // o que o renderer desenha: matrixWorld do nó no referencial do modelo (o giro da vitrine não conta)
  const relativa = (o) => { const m = asset.matrixWorld.clone().invert().multiply(o.matrixWorld), p = o.position.clone(), q = o.quaternion.clone(), e = o.scale.clone(); m.decompose(p, q, e); return [q, p]; };
  const inicio = nos.map(relativa);
  // giro: rotação do modelo inteiro no mundo, que o referencial relativo descarta
  const q0 = asset.getWorldQuaternion(asset.quaternion.clone());
  let giro = 0;
  const mexeu = new Set();
  const passos = Math.round(janela / passo), quadros0 = stage.renderer.quadros || 0;
  let malhas = Infinity;
  for (let i = 0; i < passos; i++) {
    tique();
    malhas = Math.min(malhas, stage.renderer.malhas ?? 0);
    giro = Math.max(giro, asset.getWorldQuaternion(q0.clone()).angleTo(q0));
    nos.forEach((o, k) => { const [q, p] = relativa(o); if (q.angleTo(inicio[k][0]) > 0.01 || p.distanceTo(inicio[k][1]) > 1e-3) mexeu.add(o); });
  }
  const tocando = stage.mixers.flatMap((m) => m._actions.filter((a) => a.isRunning()).map((a) => a.getClip()));
  const ossos = nos.filter((o) => o.isBone);
  const resultado = {clipes: tocando.map((c) => `${c.name}:${c.duration.toFixed(2)}s`), ossos: ossos.length, ossosMexeram: ossos.filter((o) => mexeu.has(o)).length, nosMexeram: mexeu.size, quadros: (stage.renderer.quadros || 0) - quadros0, passos, malhas, giro, canvasNoHost: host.filhos.includes(stage.renderer.domElement)};
  stage.dispose();
  return resultado;
}
