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
  'sem-preparo': (t) => troca(t, 'const eu = ++pedido, prep = prepara();', 'const eu = ++pedido, prep = { pronto: Promise.resolve(), solta() {} };'),
  'compila-na-tela': (t) => troca(t, 'renderer.setRenderTarget(feito[0].rt); p = renderer.compileAsync(lote, cam, scene);', 'p = renderer.compileAsync(lote, cam, scene);'),
  'sem-captura': (t) => troca(t, 'if (vivo() && eu === pedido) quadro(prep.cobertos);', 'if (false) quadro(prep.cobertos);'),
  'materiais-reais': (t) => troca(t, 'c.material = Array.isArray(o.material) ? o.material.map((m) => (m ? iguais(m, o) : m)) : iguais(o.material, o);', 'c.material = o.material;'),
  'sem-cobertura': (t) => troca(t, '(cobertos && !cobertos.has(chaveIgual(m, o))) || ', ''),
};
const CLAUSULAS = {
  'sem-preparo': 'LH2',
  'compila-na-tela': 'LH2',
  'sem-captura': 'LH2',
  'materiais-reais': 'LH5',
  'sem-cobertura': 'LH1',
};
const args = process.argv.slice(2);
const MUTAR = (args.find((a) => a.startsWith('--mutar=')) || '').split('=')[1] || '';
if (MUTAR && !MUTANTES[MUTAR]) { console.error('mutante desconhecido: ' + MUTAR); process.exit(2); }
if (args.includes('--mutantes')) {
  let vivos = 0;
  for (const nome of Object.keys(MUTANTES)) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--mutar=' + nome], { encoding: 'utf8', timeout: 60000 });
    const morto = r.status === 1 && r.stdout.includes(`FALHA ${CLAUSULAS[nome]} ·`);
    if (!morto) vivos++;
    console.log('  ' + (morto ? 'morto' : 'VIVO ') + ' ' + nome + (morto ? '' : '\n' + r.stdout + r.stderr));
  }
  console.log(vivos ? 'LAJES-HD-PREPARO: ' + vivos + ' mutante(s) sobreviveram' : 'LAJES-HD-PREPARO: ' + Object.keys(MUTANTES).length + ' mutantes mortos');
  process.exit(vivos ? 1 : 0);
}

let fonte = fs.readFileSync(path.join(RAIZ, ARQUIVO), 'utf8');
if (MUTAR) fonte = MUTANTES[MUTAR](fonte);
const urlKit = 'data:text/javascript;base64,' + Buffer.from(fonte.replace(/(from\s+['"])(\.\/[^'"]+)(['"])/g, (_, a, spec, z) => a + pathToFileURL(path.join(RAIZ, 'public/js', spec)).href + z)).toString('base64');

globalThis.location = { search: '?hd=1', href: 'http://sim/?hd=1' };
globalThis.window = globalThis;
globalThis.requestIdleCallback = (f) => setTimeout(() => f({ didTimeout: false, timeRemaining: () => 8 }), 0);
globalThis.cancelIdleCallback = (id) => clearTimeout(id);
const { THREE, bootGame, initTextures } = await import('./harness.mjs');
THREE.ImageLoader.prototype.loadAsync = async (url) => ({ url, width: 4, height: 4, decode: async () => {} });
const { aplicaLajesHD } = await import(urlKit);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function bancada(medium) {
  const rtComposer = medium ? new THREE.WebGLRenderTarget(8, 8) : null;
  let atual = null, face = 0, mip = 0;
  const props = new Map(), programas = new Map();
  const materiaisNaCena = new Set();
  const stats = { async: 0, asyncAlvo: 0, syncCubo: [], syncTela: [], syncOver: [], cubo: 0, cuboMateriais: 0, reaisCompiladosNoCubo: 0 };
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
  const banco = { aoAlvoCubo: null };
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
      cena.traverse((o) => {
        for (const m of matsDe(o)) {
          if (rt?.isWebGLCubeRenderTarget && materiaisNaCena.has(m)) stats.reaisCompiladosNoCubo++;
          preparaMat(m, rt, 'async');
          materiais.add(m);
        }
      });
      return new Promise((ok) => {
        const espera = () => {
          for (const m of materiais) { const p = materialProps(m).currentProgram; if (p?.pronto) materiais.delete(m); }
          if (!materiais.size) ok(cena); else setTimeout(espera, 1);
        };
        setTimeout(espera, 1);
      });
    },
    render: (cena, camera) => {
      if (cena.isScene === true && typeof cena.onBeforeRender === 'function') cena.onBeforeRender(fake, cena, camera, atual);
      if (typeof cena.updateMatrixWorld === 'function') cena.updateMatrixWorld();
      const ehCubo = !!atual?.isWebGLCubeRenderTarget;
      if (ehCubo) stats.cubo++;
      const andar = (o) => {
        if (!o.visible) return;
        const renderavel = o.isMesh || o.isInstancedMesh || o.isLine || o.isPoints || o.isSprite;
        if (renderavel && o.geometry) {
          const mats = cena.overrideMaterial ? [cena.overrideMaterial] : matsDe(o);
          for (const m of mats) {
            preparaMat(m, atual, cena.overrideMaterial ? 'override' : 'render');
            if (ehCubo) stats.cuboMateriais++;
            else if (!cena.overrideMaterial) materiaisNaCena.add(m);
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
    reaisCompiladosNoCubo: b.stats.reaisCompiladosNoCubo,
    cenografia: handle.cenografia?.grupo?.visible === true && handle.cenografia?.grupo?.parent === scene,
  };
  try { handle.desliga(); } catch (e) { res.desligaErro = e.message; }
  return res;
}

console.log('\n· preparo HD do Lajes no frio' + (MUTAR ? '  [MUTANTE: ' + MUTAR + '] — a régua TEM que reprovar' : ''));
let ok = 0, falhas = 0;
const cobra = (c, m, ev = '') => { if (c) { ok++; console.log('  ok   ' + m + (ev ? ' — ' + ev : '')); } else { falhas++; console.log('  FALHA ' + m + (ev ? ' — ' + ev : '')); } };

const low = await medir(false);
const med = await medir(true);
console.log('  low:', JSON.stringify({ estado: low.estado, cuboSync: low.syncCubo.length, telaSync: low.syncTela, syncOver: low.syncOver, asyncAlvo: low.asyncAlvo, cubo: low.cubo, mats: low.cuboMateriais, cen: low.cenografia }));
console.log('  med:', JSON.stringify({ estado: med.estado, cuboSync: med.syncCubo.length, telaSync: med.syncTela, syncOver: med.syncOver, asyncAlvo: med.asyncAlvo, cubo: med.cubo, mats: med.cuboMateriais, cen: med.cenografia }));

cobra(low.syncCubo.length === 0, 'LH1 · Low frio: captura de cubo sem programa síncrono', low.syncCubo.length ? low.syncCubo.length + ' variante(s) síncrona(s): ' + low.syncCubo.slice(0, 6).map((x) => x.nome).join(', ') : '0 síncronos');
cobra(low.asyncAlvo > 0 && low.cubo >= 12 && low.cuboMateriais > 0, 'LH2 · Low frio: alvo compilado por compileAsync e captura rodando', 'asyncAlvo=' + low.asyncAlvo + ' facesCubo=' + low.cubo);
cobra(med.syncCubo.length === 0 && med.cubo >= 12, 'LH3 · Medium frio (controle): captura no mesmo alvo do compositor', 'sincronos=' + med.syncCubo.length + ' facesCubo=' + med.cubo);
cobra(low.estado === 'pronto' && low.cenografia === true, 'LH4 · Low frio: pronto resolve antes do teto e cenografia entra na cena', 'estado=' + low.estado + ' cen=' + low.cenografia);

cobra(low.reaisCompiladosNoCubo === 0, 'LH5 · o preparo do cubo compila cópias sem alterar os materiais da cena',
  `materiais reais compilados no cubo=${low.reaisCompiladosNoCubo}`);

console.log('\n' + (falhas ? 'LAJES-HD-PREPARO: ' + falhas + ' falha(s), ' + ok + ' ok' : 'LAJES-HD-PREPARO: ' + ok + ' ok'));
process.exit(falhas ? 1 : 0);
