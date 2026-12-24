#!/usr/bin/env node
/* RÉGUA DO PREPARO HD DO LAJES — a captura de reflexo não pode compilar programa no meio do Low frio.
   No Low o jogo desenha direto na tela (alvo nulo, CustomToneMapping/SRGB); o cubo de reflexo desenha num
   render target (alvo não nulo, NoToneMapping/LinearSRGB). O three r160 escolhe uma variante de programa
   diferente por alvo (getParameters 20721-20758), e acquireProgram reaproveita só a mesma cacheKey
   (20930-20958, 21136). A captura síncrona dentro de quente.pronto adquire um programa frio por assinatura
   visível e trava o thread principal antes do teto de 4 s (README M1 de 17/12: compileAsync resolve ~1 s
   e a 2ª fase nunca começa antes da revelação).

     LH1  Low frio: a captura de cubo não adquire nenhuma variante de programa sincronamente
     LH2  Low frio: as variantes do alvo são compiladas por compileAsync e a captura continua rodando (12 faces)
     LH3  Medium frio (controle): a captura já nasce no mesmo alvo do compositor e não adquire variante síncrona
     LH4  Low frio: pronto resolve sem teto e a cenografia entra na tela

     LH5–LH6  a última captura inclui os materiais trocados e os objetos adicionados depois
     LH7      o descarte mantém o listener real do Three e as referências até a captura
     LH8–LH10 prazo, cancelamento e restauração do renderer
     LH11     a geração viva captura uma vez ao assentar depois do prazo

   A contagem de variantes é do modelo CPU. O renderer vendorizado roda com GL simulado em LH7.

   Uso:
     node tools/eval/lajes-hd-preparo-check.mjs
     node tools/eval/lajes-hd-preparo-check.mjs --mutar=<nome>
     node tools/eval/lajes-hd-preparo-check.mjs --mutantes */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ARQUIVO = 'public/js/map_lajes_hd.js';
const troca = (t, a, b) => { if (!t.includes(a)) throw new Error('mutante sem âncora: ' + a); return t.replace(a, b); };
const MUTANTES = {
  'sem-preparo': ['LH1', (t) => troca(t, 'if (!renderer.compileAsync) {', 'if (true) {')],
  'compila-na-tela': ['LH1', (t) => troca(t, 'renderer.setRenderTarget(feito[0].rt);', '')],
  'sem-captura': ['LH2', (t) => troca(t, 'if (cobertos && vivo() && cancela === cancelaCaptura) quadro(cobertos);', '')],
  'materiais-reais': ['LH1', (t) => troca(t, 'c.material = Array.isArray(o.material) ? materiais.map((m) => iguais(m, o)) : iguais(o.material, o);', 'for (const m of materiais) iguais(m, o); c.material = o.material;')],
  'sem-cobertura': ['LH1', (t) => troca(t, '(cobertos && !cobertos.has(chaveIgual(m, o))) || ', '')],
  'snapshot-antigo': ['LH5', (t) => troca(t, 'const prep = prepara();', 'const prep = prepAnterior || prepara(); prepAnterior = prep;')
    .replace('let cancela = null, desligado = false;', 'let cancela = null, desligado = false, prepAnterior;')
    .replace('.finally(prep.solta)', '')],
  'listener-compartilhado': ['LH7', (t) => troca(t, 'm, { _listeners: undefined }', 'm')],
  'sem-prazo': ['LH8', (t) => troca(t, 'setTimeout(interrompe, primeiraRevisita)', 'undefined')],
  'sem-captura-tardia': ['LH11', (t) => troca(t, 'setTimeout(interrompe, primeiraRevisita)', 'setTimeout(cancelaCaptura, primeiraRevisita)')],
  'sem-geracao': ['LH9', (t) => troca(t, ' && cancela === cancelaCaptura', '')],
  'sem-vivo': ['LH9', (t) => troca(t, 'cobertos && vivo() &&', 'cobertos &&')],
  'descarte-cedo': ['LH9', (t) => troca(t, 'clearTimeout(prazo);', 'clearTimeout(prazo); prep.solta();').replace('.finally(prep.solta)', '')],
  'sem-restaurar-alvo': ['LH10', (t) => troca(t, 'renderer.setRenderTarget(...alvo);\n        }', '}')],
  'sem-restaurar-visibilidade': ['LH10', (t) => troca(t, 'for (const o of ocultos) o.visible = true;', '')],
  'sem-recuperacao-lajes': ['LH12', (t) => troca(t, 'criaTexturasHD({ recuperaOriginalInicial: true })', 'criaTexturasHD()')],
};
const args = process.argv.slice(2);
const MUTAR = (args.find((a) => a.startsWith('--mutar=')) || '').split('=')[1] || '';
if (MUTAR && !MUTANTES[MUTAR]) { console.error('mutante desconhecido: ' + MUTAR); process.exit(2); }
if (args.includes('--mutantes')) {
  let vivos = 0;
  for (const nome of Object.keys(MUTANTES)) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--mutar=' + nome], { encoding: 'utf8', timeout: 60000 });
    const morto = r.status === 1 && r.stdout.includes('FALHA ' + MUTANTES[nome][0] + ' ·');
    if (!morto) vivos++;
    console.log('  ' + (morto ? 'morto' : 'VIVO ') + ' ' + nome + (morto ? '' : '\n' + r.stdout + r.stderr));
  }
  console.log(vivos ? 'LAJES-HD-PREPARO: ' + vivos + ' mutante(s) sobreviveram' : 'LAJES-HD-PREPARO: ' + Object.keys(MUTANTES).length + ' mutantes mortos');
  process.exit(vivos ? 1 : 0);
}

let fonte = fs.readFileSync(path.join(RAIZ, ARQUIVO), 'utf8') + '\nexport { reflexos, tex, CONJ, soltaTexHD };';
if (MUTAR) fonte = MUTANTES[MUTAR][1](fonte);
const urlKit = 'data:text/javascript;base64,' + Buffer.from(fonte.replace(/(from\s+['"])(\.\/[^'"]+)(['"])/g, (_, a, spec, z) => a + pathToFileURL(path.join(RAIZ, 'public/js', spec)).href + z)).toString('base64');

globalThis.location = { search: '?hd=1', href: 'http://sim/?hd=1' };
globalThis.window = globalThis;
globalThis.requestIdleCallback = (f) => setTimeout(() => f({ didTimeout: false, timeRemaining: () => 8 }), 0);
globalThis.cancelIdleCallback = (id) => clearTimeout(id);
const { THREE, bootGame, initTextures } = await import('./harness.mjs');
THREE.ImageLoader.prototype.loadAsync = async (url) => ({ url, width: 4, height: 4, decode: async () => {} });
const { aplicaLajesHD, reflexos, tex, CONJ, soltaTexHD } = await import(urlKit);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function bancada(medium) {
  const rtComposer = medium ? new THREE.WebGLRenderTarget(8, 8) : null;
  let atual = null, face = 0, mip = 0;
  const props = new Map(), programas = new Map();
  const stats = { async: 0, asyncAlvo: 0, syncCubo: [], syncTela: [], syncOver: [], cubo: 0, cuboMateriais: 0 };
  const alvoClasse = (rt) => (rt === null ? 'tela' : rt.isWebGLCubeRenderTarget ? 'cubo' : 'rt');
  const mapa = (t) => (t ? (t.uuid || t.source?.uuid || t.name || 'tex') : '');
  const assinatura = (m) => {
    const ck = typeof m.customProgramCacheKey === 'function' ? m.customProgramCacheKey() : '';
    if (!m.shaderID && m.vertexShader && m.fragmentShader) return [m.type, m.vertexShader, m.fragmentShader, ck].join('|');
    return [m.type, ck, mapa(m.map), mapa(m.normalMap), mapa(m.roughnessMap), mapa(m.bumpMap), m.transparent, m.side,
      m.vertexColors, m.alphaTest > 0, m.metalness, m.roughness, m.envMap ? mapa(m.envMap) : ''].join('|');
  };
  const chave = (m, rt) => {
    const tone = m.toneMapped === false ? THREE.NoToneMapping : (rt === null ? fake.toneMapping : THREE.NoToneMapping);
    const cs = rt === null ? fake.outputColorSpace : (rt?.isXRRenderTarget ? rt.texture.colorSpace : THREE.LinearSRGBColorSpace);
    return assinatura(m) + '#' + tone + '|' + cs;
  };
  const materialProps = (m) => { let e = props.get(m); if (!e) { e = { currentProgram: null }; props.set(m, e); } return e; };
  const anotaSync = (m, rt, origem) => {
    const alvo = alvoClasse(rt), reg = { nome: m.name || m.type, alvo };
    if (origem === 'override') stats.syncOver.push(reg);
    else if (alvo === 'cubo') stats.syncCubo.push(reg);
    else stats.syncTela.push(reg);
  };
  const preparaMat = (m, rt, origem) => {
    const e = materialProps(m), k = chave(m, rt);
    let p = programas.get(k);
    if (p && origem !== 'async' && !p.pronto) { p.pronto = true; anotaSync(m, rt, origem); }
    if (!p) {
      p = { k, pronto: false };
      programas.set(k, p);
      if (origem === 'async') { stats.async++; if (rt !== null) stats.asyncAlvo++; setTimeout(() => { p.pronto = true; }, 25); }
      else { p.pronto = true; anotaSync(m, rt, origem); }
    }
    e.currentProgram = p;
    return p;
  };
  const matsDe = (o) => (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []);
  const banco = { aoAlvoCubo: null, esperaCubo: null, objetosCubo: new Set(), falhaCubo: false };
  const fake = {
    toneMapping: medium ? THREE.NoToneMapping : THREE.CustomToneMapping,
    outputColorSpace: THREE.SRGBColorSpace,
    shadowMap: { enabled: medium, autoUpdate: true },
    xr: { enabled: false },
    coordinateSystem: THREE.WebGLCoordinateSystem,
    properties: { get: materialProps },
    getRenderTarget: () => atual,
    getActiveCubeFace: () => face,
    getActiveMipmapLevel: () => mip,
    setRenderTarget: (rt, f = 0, mm = 0) => { atual = rt || null; face = f; mip = mm; },
    getClearColor: (c) => c,
    getClearAlpha: () => 1,
    setClearColor: () => {},
    clear: () => {},
    compileAsync: (cena) => {
      if (!medium && atual?.isWebGLCubeRenderTarget && banco.aoAlvoCubo) { const f = banco.aoAlvoCubo; banco.aoAlvoCubo = null; setTimeout(f, 5); }
      const rt = atual, materiais = new Set();
      const esperaCubo = rt?.isWebGLCubeRenderTarget && banco.esperaCubo;
      cena.traverse((o) => { for (const m of matsDe(o)) { preparaMat(m, rt, 'async'); materiais.add(m); } });
      return new Promise((ok) => {
        const espera = () => {
          for (const m of materiais) { const p = materialProps(m).currentProgram; if (p?.pronto) materiais.delete(m); }
          if (!materiais.size) ok(cena); else setTimeout(espera, 1);
        };
        setTimeout(espera, 1);
      }).then(() => esperaCubo || cena);
    },
    render: (cena, camera) => {
      if (cena.isScene === true && typeof cena.onBeforeRender === 'function') cena.onBeforeRender(fake, cena, camera, atual);
      if (typeof cena.updateMatrixWorld === 'function') cena.updateMatrixWorld();
      const ehCubo = !!atual?.isWebGLCubeRenderTarget;
      if (ehCubo) {
        stats.cubo++;
        if (face === 0) banco.objetosCubo = new Set();
        if (banco.falhaCubo) throw new Error('render interrompido');
      }
      const andar = (o) => {
        if (!o.visible) return;
        const renderavel = o.isMesh || o.isInstancedMesh || o.isLine || o.isPoints || o.isSprite;
        if (renderavel && o.geometry) {
          const mats = cena.overrideMaterial ? [cena.overrideMaterial] : matsDe(o);
          for (const m of mats) {
            preparaMat(m, atual, cena.overrideMaterial ? 'override' : 'render');
            if (ehCubo) { stats.cuboMateriais++; banco.objetosCubo.add(o); }
          }
        }
        for (const c of o.children || []) andar(c);
      };
      andar(cena);
    },
  };
  return { fake, stats, rtComposer, banco };
}

async function medir(medium) {
  const b = bancada(medium);
  const g = bootGame('lajes', { textures: initTextures(), bots: 0, seed: 12345 });
  globalThis.__game = g;
  const { scene, camera } = g;
  // Quadros antes do kit: os materiais do mapa base já têm o programa da tela (ou do compositor no Medium).
  if (medium) b.fake.setRenderTarget(b.rtComposer);
  for (let i = 0; i < 2; i++) b.fake.render(scene, camera);
  b.fake.setRenderTarget(null);
  const antes = { asyncAlvo: b.stats.asyncAlvo };
  b.stats.syncCubo.length = 0; b.stats.syncTela.length = 0; b.stats.syncOver.length = 0;
  b.stats.cubo = 0; b.stats.cuboMateriais = 0;

  if (!medium) b.banco.aoAlvoCubo = () => { const mat = new THREE.MeshStandardMaterial({ name: 'tardio', roughness: 1 }); mat.customProgramCacheKey = () => 'tardio-unico';
    const m = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .2), mat); m.position.set(500, 500, 500); scene.add(m); };
  const handle = aplicaLajesHD(scene, b.fake, { nivel: 3 });
  const timer = setInterval(() => {
    if (medium) b.fake.setRenderTarget(b.rtComposer);
    b.fake.render(scene, camera);
    b.fake.setRenderTarget(null);
  }, 5);
  let estado = 'teto';
  try {
    estado = await Promise.race([handle.pronto.then(() => 'pronto'), sleep(3000).then(() => 'teto')]);
    await sleep(80);
  } finally {
    clearInterval(timer);
  }
  const res = {
    estado,
    syncCubo: [...b.stats.syncCubo],
    syncTela: b.stats.syncTela.length,
    syncOver: b.stats.syncOver.length,
    asyncAlvo: b.stats.asyncAlvo - antes.asyncAlvo,
    cubo: b.stats.cubo,
    cuboMateriais: b.stats.cuboMateriais,
    cenografia: handle.cenografia?.grupo?.visible === true && handle.cenografia?.grupo?.parent === scene,
  };
  try { handle.desliga(); } catch (e) { res.desligaErro = e.message; }
  return res;
}


async function medeTroca() {
  const b = bancada(false);
  const g = bootGame('lajes', { textures: initTextures(), bots: 0, seed: 12345 });
  globalThis.__game = g;
  const { scene, camera } = g;
  b.fake.render(scene, camera);
  const kit = aplicaLajesHD(scene, b.fake, { nivel: 3, cenografia: false });
  let solta;
  b.banco.esperaCubo = new Promise((ok) => { solta = ok; });
  b.fake.render(scene, camera);
  const antes = new Map();
  scene.traverseVisible((o) => { if (o.material) antes.set(o, o.material); });
  const antiga = kit.reflexos.captura();
  await kit.pronto;
  const trocados = [];
  scene.traverseVisible((o) => { if (antes.has(o) && antes.get(o) !== o.material) trocados.push(o); });
  const tardio = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ name: 'entrada-tardia' }));
  scene.add(tardio);
  b.fake.render(scene, camera);
  b.banco.esperaCubo = null;
  const nova = kit.reflexos.captura();
  await sleep(40);
  solta();
  await Promise.all([antiga, nova]);
  const ausentes = trocados.filter((o) => !b.banco.objetosCubo.has(o)).length;
  const tardioCapturado = b.banco.objetosCubo.has(tardio);
  kit.desliga();
  return { trocados: trocados.length, ausentes, tardioCapturado, sync: b.stats.syncCubo.length };
}

async function medeListener() {
  const canvas = { width: 8, height: 8, style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {} };
  let enumId = 0;
  // Exercita a inscrição e a remoção reais do renderer r160. Só as chamadas GL são simuladas.
  const gl = new Proxy({
    canvas, getContextAttributes: () => ({}), getExtension: () => ({}),
    getShaderPrecisionFormat: () => ({ precision: 23 }),
    getParameter: (key) => key === gl.VERSION ? 'WebGL 1.0' : key === gl.SCISSOR_BOX || key === gl.VIEWPORT ? [0, 0, 8, 8] : 8,
    createTexture: () => ({}), createShader: () => ({}), createProgram: () => ({}),
    getProgramParameter: () => true,
  }, {
    get(target, key) {
      if (!(key in target)) target[key] = /^[A-Z0-9_]+$/.test(key) ? ++enumId : () => {};
      return target[key];
    },
  });
  const real = new THREE.WebGLRenderer({ canvas, context: gl });
  const scene = new THREE.Scene();
  const material = new THREE.MeshBasicMaterial();
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), material));
  real.compile(scene, new THREE.PerspectiveCamera());
  const listener = material._listeners.dispose.find((fn) => fn.name === 'onMaterialDispose');
  const { fake } = bancada(false);
  let temporario;
  let referenciasNaCaptura;
  fake.compileAsync = (lote, camera, alvo) => {
    temporario = lote.children[0].material;
    return real.compileAsync(lote, camera, alvo);
  };
  fake.render = () => { referenciasNaCaptura = temporario && real.properties.get(temporario).programs?.size; };
  fake.properties = real.properties;
  const cubos = reflexos(scene, fake, { hdCuboA: {}, hdCuboB: {} }, () => true, () => false);
  await cubos.captura();
  const preservado = !!listener && material.hasEventListener('dispose', listener);
  material.dispose();
  const liberado = real.properties.get(material).programs === undefined;
  cubos.desliga();
  return { preservado, liberado, referenciasNaCaptura, temporarioLiberado: !!temporario && real.properties.get(temporario).programs === undefined };
}

async function medeEncerramento() {
  const { fake, stats, banco } = bancada(false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const malha = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const oculta = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  scene.add(malha, oculta);
  oculta.visible = false;
  fake.render(scene, camera);
  oculta.visible = true;

  const agendadas = [];
  const u = { hdCuboA: {}, hdCuboB: {} };
  const timer = globalThis.setTimeout;
  let cubos;
  let vivo = true;
  try {
    globalThis.setTimeout = (f) => { agendadas.push(f); };
    cubos = reflexos(scene, fake, u, () => vivo, () => false);
  } finally {
    globalThis.setTimeout = timer;
  }

  const jobs = [];
  const compileAsync = fake.compileAsync;
  fake.compileAsync = (grupo, ...args) => {
    const job = { descartes: 0 };
    grupo.traverse((o) => o.material?.addEventListener('dispose', () => job.descartes++));
    jobs.push(job);
    return compileAsync(grupo, ...args);
  };
  const alvo = new THREE.WebGLRenderTarget(8, 8);
  fake.setRenderTarget(alvo, 3, 2);
  fake.xr.enabled = true;
  const alvoIntacto = () => fake.getRenderTarget() === alvo && fake.getActiveCubeFace() === 3 && fake.getActiveMipmapLevel() === 2;
  let solta;
  banco.esperaCubo = new Promise((ok) => { solta = ok; });
  const pendente = cubos.captura();
  const preparoRestaurou = alvoIntacto();
  const resultado = await Promise.race([pendente.then(() => 'encerrou'), sleep(1500).then(() => 'pendente')]);
  const expirou = resultado === 'encerrou' && stats.cubo === 0;
  const vivoNoPrazo = jobs[0]?.descartes === 0;
  banco.esperaCubo = null;
  await agendadas.at(-1)();
  const recuperou = jobs.length === 2 && stats.cubo === 12 && banco.objetosCubo.has(malha);
  solta();
  await pendente;
  await sleep(0);
  const descartouAoAssentar = jobs[0]?.descartes === 1 && stats.cubo === 12;

  banco.esperaCubo = new Promise((ok) => { solta = ok; });
  const tardia = cubos.captura();
  const antesTardia = stats.cubo;
  const prazoLiberou = await Promise.race([tardia.then(() => true), sleep(1500).then(() => false)]);
  const antesDoPoll = stats.cubo === antesTardia && jobs.at(-1)?.descartes === 0;
  solta();
  await tardia;
  await sleep(0);
  const capturouTarde = stats.cubo === antesTardia + 12 && !!u.hdCuboA.value && !!u.hdCuboB.value;
  const descartouTarde = jobs.at(-1)?.descartes === 1;

  banco.falhaCubo = true;
  await cubos.captura();
  const renderRestaurou = alvoIntacto() && fake.xr.enabled && malha.visible && oculta.visible && !u.hdCuboA.value && !u.hdCuboB.value;
  banco.falhaCubo = false;

  banco.esperaCubo = new Promise((ok) => { solta = ok; });
  const antes = stats.cubo;
  const morta = cubos.captura();
  await Promise.race([morta, sleep(1500)]);
  vivo = false;
  solta();
  await morta;
  await sleep(0);
  const morreu = stats.cubo === antes && jobs.at(-1)?.descartes === 1;
  vivo = true;

  banco.esperaCubo = new Promise((ok) => { solta = ok; });
  const ultima = cubos.captura();
  cubos.desliga();
  const parada = await Promise.race([ultima.then(() => true), sleep(80).then(() => false)]);
  const vivoNoDesliga = jobs.at(-1)?.descartes === 0;
  solta();
  await ultima;
  await sleep(40);
  await cubos.captura();
  const desligou = parada && vivoNoDesliga && jobs.at(-1)?.descartes === 1 && stats.cubo === antes && !u.hdCuboA.value && !u.hdCuboB.value;
  return { expirou, recuperou, vivoNoPrazo, descartouAoAssentar, morreu, desligou, preparoRestaurou, renderRestaurou,
    prazoLiberou, antesDoPoll, capturouTarde, descartouTarde };
}

console.log('\n· preparo HD do Lajes no frio' + (MUTAR ? '  [MUTANTE: ' + MUTAR + '] — a régua TEM que reprovar' : ''));
let ok = 0, falhas = 0;
const cobra = (c, m, ev = '') => { if (c) { ok++; console.log('  ok   ' + m + (ev ? ' — ' + ev : '')); } else { falhas++; console.log('  FALHA ' + m + (ev ? ' — ' + ev : '')); } };

const carregaOriginal = THREE.ImageLoader.prototype.loadAsync;
const pedidos = [];
THREE.ImageLoader.prototype.loadAsync = (url) => new Promise((resolve, reject) => pedidos.push({ url, resolve, reject }));
try {
  const textura = tex(CONJ.piso.normal);
  pedidos[0].reject(new Error('falha inicial simulada'));
  await sleep(30);
  const repetiu = pedidos.length === 2 && pedidos.every(({ url }) => url === CONJ.piso.normal[0]);
  if (repetiu) pedidos[1].resolve({ url: pedidos[1].url });
  await sleep(30);
  cobra(repetiu && textura.image?.url === CONJ.piso.normal[0], 'LH12 · Lajes recupera o original após falha inicial', 'pedidos=' + pedidos.map(({ url }) => url).join(', ') + ' imagem=' + (textura.image?.url || 'ausente'));
} finally {
  soltaTexHD();
  THREE.ImageLoader.prototype.loadAsync = carregaOriginal;
}

const low = await medir(false);
const med = await medir(true);
console.log('  low:', JSON.stringify({ estado: low.estado, cuboSync: low.syncCubo.length, telaSync: low.syncTela, syncOver: low.syncOver, asyncAlvo: low.asyncAlvo, cubo: low.cubo, mats: low.cuboMateriais, cen: low.cenografia }));
console.log('  med:', JSON.stringify({ estado: med.estado, cuboSync: med.syncCubo.length, telaSync: med.syncTela, syncOver: med.syncOver, asyncAlvo: med.asyncAlvo, cubo: med.cubo, mats: med.cuboMateriais, cen: med.cenografia }));

cobra(low.syncCubo.length === 0, 'LH1 · Low frio: captura de cubo sem programa síncrono', low.syncCubo.length ? low.syncCubo.length + ' variante(s) síncrona(s): ' + low.syncCubo.slice(0, 6).map((x) => x.nome).join(', ') : '0 síncronos');
cobra(low.asyncAlvo > 0 && low.cubo >= 12 && low.cuboMateriais > 0, 'LH2 · Low frio: alvo compilado por compileAsync e captura rodando', 'asyncAlvo=' + low.asyncAlvo + ' facesCubo=' + low.cubo);
cobra(med.syncCubo.length === 0 && med.cubo >= 12, 'LH3 · Medium frio (controle): captura no mesmo alvo do compositor', 'sincronos=' + med.syncCubo.length + ' facesCubo=' + med.cubo);
cobra(low.estado === 'pronto' && low.cenografia === true, 'LH4 · Low frio: pronto resolve antes do teto e cenografia entra na cena', 'estado=' + low.estado + ' cen=' + low.cenografia);

const trocaLajes = await medeTroca();
cobra(trocaLajes.trocados > 0 && trocaLajes.ausentes === 0, 'LH5 · materiais trocados entram no cubo', JSON.stringify(trocaLajes));
cobra(trocaLajes.tardioCapturado && trocaLajes.sync === 0, 'LH6 · próxima captura inclui objeto tardio sem compilação síncrona', JSON.stringify(trocaLajes));
const listener = await medeListener();
cobra(listener.preservado && listener.liberado && listener.referenciasNaCaptura > 0 && listener.temporarioLiberado, 'LH7 · descarte temporário preserva listener do renderer r160', JSON.stringify(listener));

const fim = await medeEncerramento();
cobra(fim.expirou && fim.recuperou, 'LH8 · captura expira e próxima revisita prepara outro lote', JSON.stringify(fim));
cobra(fim.vivoNoPrazo && fim.descartouAoAssentar && fim.morreu && fim.desligou, 'LH9 · geração substituída ou morta descarta sem renderizar', JSON.stringify(fim));
cobra(fim.preparoRestaurou && fim.renderRestaurou, 'LH10 · falha de render restaura alvo, face, mip, XR e visibilidade', JSON.stringify(fim));
cobra(fim.prazoLiberou && fim.antesDoPoll && fim.capturouTarde && fim.descartouTarde, 'LH11 · geração viva captura uma vez depois do prazo', JSON.stringify(fim));

console.log('\n' + (falhas ? 'LAJES-HD-PREPARO: ' + falhas + ' falha(s), ' + ok + ' ok' : 'LAJES-HD-PREPARO: ' + ok + ' ok'));
process.exit(falhas ? 1 : 0);
