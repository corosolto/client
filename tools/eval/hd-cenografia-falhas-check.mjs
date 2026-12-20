#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { setImmediate } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const jogo = (arquivo) => new URL(`../../public/js/${arquivo}.js`, import.meta.url).href;
const lajes = jogo('hd_cenografia_lajes');
const corrego = jogo('map_corrego');
const corregoHD = jogo('hd_cenografia_corrego');
const corregoElevado = corrego + '?tabuleiro-elevado';
const corregoHDElevado = corregoHD + '?tabuleiro-elevado';
const vendor = new URL('../../public/vendor/', import.meta.url);

const mutantes = {
  'corrego-sem-contagem': [corregoHD, 'info.medidorErros++;', '', 'HC5 contagem'],
  'raycast-silencioso': [corregoHD, "console.warn('[hd-corrego] falha no raycast', e);", '{}', 'HC5 diagnóstico'],
  'corrego-fallback-hit': [corregoHD, '      return null;', '      return { y: yMax - .6, chave: "" };', 'HC5 fallback'],
  'raycast-sem-recuperacao': [corregoHD, '      return null;', '      alvos.length = 0; return null;', 'HC5 recuperação'],
  'aviso-global': [corregoHD, 'if (info.medidorErros === 1)', 'if (!globalThis.avisouRaycast && (globalThis.avisouRaycast = true))', 'HC5 instância'],
  'lajes-sem-contagem': [lajes, 'info.medidorErros++;', '', 'HC7 contagem'],
  'lajes-raycast-silencioso': [lajes, "console.warn('[hd-lajes] falha no raycast', e);", '{}', 'HC7 aviso'],
  'lajes-aviso-global': [lajes, 'if (info.medidorErros === 1)', 'if (!globalThis.avisouLajes && (globalThis.avisouLajes = true))', 'HC7 instância'],
  'lajes-fallback-nulo': [lajes, '      return col;', '      return null;', 'HC7 fallback'],
  'lajes-sem-recuperacao': [lajes, '      return col;', '      alvos.length = 0; return col;', 'HC7 recuperação'],
  'cupula-sem-montagem': [lajes, 'scene.add(cupula);', '', 'HC6 montagem'],
  'cupula-sem-remocao': [lajes, 'scene.remove(cupula);', '', 'HC6 descarte'],
  'cupula-sem-dispose': [lajes, 'cupula.geometry.dispose(); mat.dispose();', '', 'HC6 descarte'],
  'cupula-ampla': [lajes, "o.name === 'LAJES_SKY_DOME'", '/SKY_DOME/i.test(o.name)', 'HC6 identidade'],
  'catch-vazio': [lajes, /\}\)\.catch\(\(e\) => \{[^}]+\}\);/, '}).catch(() => {});', 'HC1'],
  'folga-zero': [corregoHD, 'FOLGA = 2.6', 'FOLGA = 0', 'HC3 tabuleiro abaixo'],
  'sempre-true': [corregoHD, 'export const folgaPass = (pts) =>', 'export const folgaPass = (pts) => true ||', 'HC3 tabuleiro abaixo'],
  'rampa-zero': [corregoHD, 'PASS.y * (1 - (ax - PASS.x1) / (PASS.x0 - PASS.x1))', '0', 'HC3 rampa abaixo'],
  'limiar-copiado': [corregoHD, 'PASS = PASS_AUTORAL', () => `PASS = { ...PASS_AUTORAL, y: ${PASS.y} }`, 'HC3 tabuleiro elevado'],
  'sem-aviso-tanques': [lajes, 'if (faltando) console.warn(', 'if (false) console.warn(', 'HC4 aviso'],
};
const mutante = process.argv[2]?.match(/^--mutante=(.+)$/)?.[1];
if (process.argv[2] && !Object.hasOwn(mutantes, mutante)) throw new Error('Mutante desconhecido');

const falhas = [];
const ok = (cond, msg) => { if (!cond) falhas.push(msg); };
const fonte = (url) => readFileSync(new URL(url), 'utf8');
function substitui(src, antes, depois) {
  const alterada = src.replace(antes, depois);
  if (alterada === src) throw new Error(`Mutação não aplicada: ${antes}`);
  return alterada;
}

const [alvo, antes, depois] = mutantes[mutante] ?? [];
const elevar = .4;
function fonteDoCenario(url) {
  const src = fonte(url);
  return url === alvo ? substitui(src, antes, depois) : src;
}

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three') return next(new URL('three.module.js', vendor).href, context);
    if (specifier.startsWith('three/addons/')) return next(new URL(specifier.slice(6), vendor).href, context);
    if (specifier === './map_corrego.js' && context.parentURL === corregoHDElevado) return next(corregoElevado, context);
    return next(specifier, context);
  },
  load(url, context, next) {
    const original = url === corregoHDElevado ? corregoHD : url;
    if (url === corregoElevado) {
      const declaracao = /(export const PASS = Object\.freeze\(\{[^}]*?\by: )([\d.]+)/;
      const source = substitui(fonte(corrego), declaracao, (_, campo, y) => campo + (Number(y) + elevar));
      return { format: 'module', source, shortCircuit: true };
    }
    if (original === corregoHD) return { format: 'module', source: fonteDoCenario(original) + '\nexport { medidor };', shortCircuit: true };
    if (original === alvo) return { format: 'module', source: fonteDoCenario(original), shortCircuit: true };
    return next(url, context);
  },
});

function hc1CatchSemRegistro() {
  for (const url of [lajes, corregoHD, jogo('hd_detalhes_lajes'), jogo('hd_kit')]) {
    const linhas = fonteDoCenario(url).split('\n');
    linhas.forEach((linha, i) => {
      const onde = `HC1 ${new URL(url).pathname.split('/').at(-1)}:${i + 1}`;
      ok(!/\.catch\(\s*\(\s*\)\s*=>\s*\{\s*\}\s*\)/.test(linha), `${onde}: catch vazio`);
      if (/\.catch\(\s*\(?\s*e\s*\)?\s*=>\s*\{/.test(linha)) {
        const bloco = linhas.slice(i, i + 6).join('\n');
        ok(/console\.(warn|error|log)|telemetr|\b(aviso|relata|reporta|notifica)\s*\(/.test(bloco), `${onde}: catch sem aviso`);
        ok(/\/\/.*(n[aã]o fatal|segue|degrada|opcional|n[aã]o trava|continua)/i.test(bloco), `${onde}: falta justificar a recuperação`);
      }
    });
  }
}

globalThis.location = new URL('http://localhost/');
const { PASS } = await import(corrego);
const { folgaPass } = await import(corregoHD);
const { PASS: elevada } = await import(corregoElevado);
const { folgaPass: folgaElevada } = await import(corregoHDElevado);

hc1CatchSemRegistro();
ok(Object.isFrozen(PASS), 'HC2: planta da travessia é imutável');
ok(elevada.y === PASS.y + elevar, 'HC2: a variante elevou o tabuleiro na planta');

// docs/hd-kit/corrego.md#fios fixa a folga. O ponto médio da rampa em map_corrego.js fica a meia altura.
const folgaMinima = 2.6;
const margem = elevar / 2;
const ponto = (x, y, z = PASS.z) => ({ x, y, z });
const noLimiar = PASS.y + folgaMinima;
const cabo = [ponto(0, noLimiar + margem)];
ok(folgaPass([ponto(0, noLimiar)]), 'HC3 tabuleiro no limiar: aceita a folga mínima');
ok(!folgaPass([ponto(0, noLimiar - margem)]), 'HC3 tabuleiro abaixo: rejeita folga insuficiente');
ok(folgaPass(cabo), 'HC3 tabuleiro original: aceita o cabo de controle');
ok(!folgaElevada(cabo), 'HC3 tabuleiro elevado: rejeita o mesmo cabo após elevar a planta');
ok(folgaElevada([ponto(0, cabo[0].y + elevar)]), 'HC3 tabuleiro elevado: aceita o cabo elevado junto com a planta');

const meioRampa = (PASS.x1 + PASS.x0) / 2;
const limiarRampa = PASS.y / 2 + folgaMinima;
for (const x of [-meioRampa, meioRampa]) {
  ok(!folgaPass([ponto(x, limiarRampa - margem)]), `HC3 rampa abaixo (x=${x}): rejeita folga insuficiente`);
  ok(folgaPass([ponto(x, limiarRampa + margem)]), `HC3 rampa acima (x=${x}): aceita folga suficiente`);
}
const fora = ponto(0, PASS.y, PASS.z + PASS.meiaL * 3);
ok(folgaPass([fora]), 'HC3 fora da travessia: aceita cabo baixo');
ok(!folgaPass([fora, ponto(0, noLimiar - margem)]), 'HC3 cabo misto: um ponto baixo na travessia reprova o cabo');

async function hc4Tanques() {
  const THREE = await import('three');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { PropBatch, registerPropTemplate } = await import(jogo('mapprops'));
  const { cenografiaLajes } = await import(lajes);
  const carregado = 'caixa_dagua_azul';
  const ausente = 'caixa_dagua_preta';
  const modelo = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  const scene = new THREE.Scene();
  const mundo = { colliders: [{ minX: -16, maxX: 16, minZ: -16, maxZ: 16, minY: 0, maxY: 6 }] };
  const avisos = [], pedidos = [], tentativas = [];
  const { warn } = console;
  const { load } = GLTFLoader.prototype;
  const { add } = PropBatch.prototype;
  let ceno;
  try {
    registerPropTemplate(carregado, modelo);
    GLTFLoader.prototype.load = (url, _onLoad, _onProgress, onError) => {
      pedidos.push(url);
      queueMicrotask(() => onError(new Error('GLB indisponível')));
    };
    PropBatch.prototype.add = function (id, pose) {
      const aceito = add.call(this, id, pose);
      tentativas.push({ id, aceito });
      return aceito;
    };
    console.warn = (...args) => avisos.push(args);
    ceno = cenografiaLajes(scene, { mundo, morro: false, fios: false, fachada: false, caixas: false, props: false, vasos: false });
    await setImmediate();

    const recusados = tentativas.filter(({ id, aceito }) => id === ausente && aceito === false);
    ok(pedidos.length === 1 && new URL(pedidos[0], location).pathname.endsWith(`/${ausente}.glb`), 'HC4 pré-carga: só o GLB ausente falhou');
    ok(recusados.length > 0, 'HC4 lote: PropBatch.add devolveu false para o GLB ausente');
    const avisosHD = avisos.filter(([msg]) => msg.startsWith('[hd-lajes]'));
    ok(avisosHD.length === 1 && avisosHD[0][0].includes(`${recusados.length} caixa(s) d'água não entraram no lote`),
      'HC4 aviso: Lajes registra as caixas recusadas pelo lote');
    const telhados = scene.getObjectByName('hd-telhados');
    const tanques = scene.getObjectByName('hd-tanques');
    ok(telhados?.isMesh && tanques?.children.some((o) => o.userData.mapPropId === carregado),
      'HC4 degradação: o telhado e o tanque disponível entram na cena');
  } finally {
    console.warn = warn;
    GLTFLoader.prototype.load = load;
    PropBatch.prototype.add = add;
    ceno?.desliga();
    registerPropTemplate(carregado, null);
    modelo.geometry.dispose();
    modelo.material.dispose();
  }
}

await hc4Tanques();
const THREE = await import('three');
const { cenografiaCorrego, medidor } = await import(corregoHD);
const { cenografiaLajes, ceuLajes } = await import(lajes);
const cena = new THREE.Scene();
const piso = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2), new THREE.MeshBasicMaterial());
cena.add(piso); cena.updateMatrixWorld(true);
const medir = medidor(cena, { medidorErros: 0 });
ok(medir(0, 0, 4, -4)?.y === .5, 'HC5 nominal: raio encontra a superfície');
const avisosRaio = [], warnOriginal = console.warn, raycastOriginal = piso.raycast;
piso.raycast = () => { throw new Error('falha injetada'); };
try {
  console.warn = (...args) => avisosRaio.push(args);
  for (let i = 0; i < 10; i++) ok(medir(0, 0, 4, -4) === null, 'HC5 fallback: falha retorna null');
  ok(avisosRaio.length === 1 && avisosRaio[0].some((arg) => arg instanceof Error && arg.message === 'falha injetada'), 'HC5 diagnóstico: falha registrada uma vez com causa');
  const medirOutro = medidor(cena, { medidorErros: 0 });
  ok(medirOutro(0, 0, 4, -4) === null && avisosRaio.length === 2, 'HC5 instância: cada medidor registra a primeira falha');
} finally { console.warn = warnOriginal; piso.raycast = raycastOriginal; }
ok(medir(0, 0, 4, -4)?.y === .5, 'HC5 recuperação: o medidor volta a acertar após a falha');

function constroi(fabrica, opts, largura, x, altura, primeiras) {
  const scene = new THREE.Scene();
  const geo = new THREE.BoxGeometry(largura, 1, 36);
  const teto = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  teto.position.set(x, altura - .5, 0);
  scene.add(teto);
  scene.updateMatrixWorld(true);
  geo.computeBoundingSphere();
  const posicao = geo.getAttribute('position');
  const { raycast } = teto;
  const avisos = [], { warn } = console;
  let raios = 0, erros = 0, acertos = 0, ceno;
  teto.raycast = (raio, hits) => {
    const inicial = raios++ < 2;
    if (inicial && primeiras === 'sem-hit') return;
    if (inicial && primeiras === 'sem-posicao') geo.deleteAttribute('position');
    try {
      const antes = hits.length;
      raycast.call(teto, raio, hits);
      if (hits.length > antes) acertos++;
    } catch (e) {
      erros++;
      throw e;
    } finally {
      if (!geo.hasAttribute('position')) geo.setAttribute('position', posicao);
    }
  };
  try {
    console.warn = (...args) => avisos.push(args);
    ceno = fabrica(scene, opts);
    const pos = ceno.grupo.getObjectByName('hd-telhados')?.geometry.getAttribute('position');
    return { info: ceno.info, vertices: pos?.array, avisos, erros, acertos };
  } finally {
    console.warn = warn;
    ceno?.desliga();
    geo.dispose();
    teto.material.dispose();
  }
}

const colisor = (x, z, lado) => ({ minX: x - lado, maxX: x + lado, minZ: z - lado, maxZ: z + lado, minY: 0, maxY: 6 });
const optsCorrego = {
  mundo: { colliders: [-8, 0, 8].map((z) => colisor(12, z, 2)) },
  telhados: false, postes: false, fachadas: false, palafitas: false, canal: false, margem: false,
  guias: false, varais: false, roupas: false, sacos: false, toldos: false, comercio: false,
  portoes: false, becos: false, skyline: false,
};
const corregoFalho = constroi(cenografiaCorrego, optsCorrego, 6, 12, 6.25, 'sem-posicao');
const corregoSemHit = constroi(cenografiaCorrego, optsCorrego, 6, 12, 6.25, 'sem-hit');
ok(corregoFalho.erros === 2 && corregoFalho.info.medidorErros === corregoFalho.erros
  && corregoSemHit.info.medidorErros === 0,
  `HC5 contagem: Córrego publicou ${corregoFalho.info.medidorErros} para ${corregoFalho.erros} exceções e ${corregoSemHit.info.medidorErros} sem exceção`);
ok(corregoFalho.info.lajes === corregoSemHit.info.lajes && corregoFalho.info.lajes === 1,
  'HC5 build: ignora as duas lajes sem leitura e monta a laje após o reparo');
ok(corregoFalho.avisos.length === 1 && corregoFalho.avisos[0][0].startsWith('[hd-corrego]')
  && corregoFalho.avisos[0][1] instanceof TypeError && corregoSemHit.avisos.length === 0,
  'HC5 diagnóstico: o build do Córrego avisa uma vez com a causa e não avisa quando o raio só não acerta');

const { registerPropTemplate } = await import(jogo('mapprops'));
const tanques = ['caixa_dagua_azul', 'caixa_dagua_preta'];
const tanque = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
try {
  for (const id of tanques) registerPropTemplate(id, tanque);
  const opts = { mundo: { colliders: [colisor(0, 0, 16)] }, morro: false, fios: false,
    fachada: false, caixas: false, props: false, vasos: false };
  const falho = constroi(cenografiaLajes, opts, 36, 0, 7, 'sem-posicao');
  const semHit = constroi(cenografiaLajes, opts, 36, 0, 7, 'sem-hit');
  const nominal = constroi(cenografiaLajes, opts, 36, 0, 7);
  ok(falho.erros === 2 && falho.info.medidorErros === falho.erros && semHit.info.medidorErros === 0
    && nominal.info.medidorErros === 0,
    `HC7 contagem: Lajes publicou ${falho.info.medidorErros} para ${falho.erros} exceções e ${semHit.info.medidorErros} sem exceção`);
  ok(falho.avisos.length === 1 && falho.avisos[0][0].startsWith('[hd-lajes]')
    && falho.avisos[0][1] instanceof TypeError && semHit.avisos.length === 0 && nominal.avisos.length === 0,
    `HC7 aviso: Lajes registrou ${falho.avisos.length} avisos para ${falho.erros} exceções`);
  const outroFalho = constroi(cenografiaLajes, opts, 36, 0, 7, 'sem-posicao');
  ok(outroFalho.erros === 2 && outroFalho.info.medidorErros === outroFalho.erros
    && outroFalho.avisos.length === 1 && outroFalho.avisos[0][0].startsWith('[hd-lajes]')
    && outroFalho.avisos[0][1] instanceof TypeError,
    'HC7 instância: cada build falho de Lajes emite seu próprio aviso com a causa');
  ok(falho.acertos > 0 && falho.acertos === semHit.acertos, 'HC7 recuperação: os raios seguintes voltam a acertar a malha');
  ok(falho.vertices?.length > 0 && isDeepStrictEqual(falho.vertices, semHit.vertices)
    && !isDeepStrictEqual(semHit.vertices, nominal.vertices),
    'HC7 fallback: os telhados usam a altura do colisor nas duas falhas e a da malha nos acertos');
  await setImmediate();
} finally {
  for (const id of tanques) registerPropTemplate(id, null);
  tanque.geometry.dispose();
  tanque.material.dispose();
}

// Contrato do export ceuLajes, sem chamador no jogo.
const legado = new THREE.Mesh(), alternativo = new THREE.Mesh(), oculto = new THREE.Mesh();
legado.name = oculto.name = 'LAJES_SKY_DOME'; alternativo.name = 'LAJES_SKY_DOME_ALT'; oculto.visible = false;
cena.add(legado, alternativo, oculto);
const descarta = ceuLajes(cena, new THREE.Vector3(1, 1, 0), {});
ok(!legado.visible && alternativo.visible && !oculto.visible, 'HC6 identidade: somente cúpula legada visível é ocultada');
const cupula = cena.getObjectByName('hd-ceu');
ok(cupula?.isMesh === true, 'HC6 montagem: cúpula anexada à cena');
const descartados = new Set();
cupula?.geometry.addEventListener('dispose', () => descartados.add('geometria'));
cupula?.material.addEventListener('dispose', () => descartados.add('material'));
descarta();
ok(!cena.getObjectByName('hd-ceu') && descartados.size === 2, 'HC6 descarte: cúpula removida e recursos descartados');
ok(legado.visible && alternativo.visible && !oculto.visible, 'HC6 descarte: visibilidade original restaurada');

if (falhas.length) {
  console.error(falhas.join('\n'));
  process.exitCode = 1;
} else if (mutante) {
  console.error(`Mutante não detectado: ${mutante}`);
  process.exitCode = 2;
} else {
  for (const [nome, [, , , clausula]] of Object.entries(mutantes)) {
    const resultado = spawnSync(process.execPath, [fileURLToPath(import.meta.url), `--mutante=${nome}`], { encoding: 'utf8' });
    if (resultado.status !== 1 || !resultado.stderr.split('\n').some((linha) => linha.startsWith(clausula))) {
      throw new Error(`Mutante ${nome}: esperava reprovação em ${clausula}\n${resultado.stderr ?? resultado.error}`);
    }
    console.log(`MORDE ${nome} — ${clausula}`);
  }
  console.log('OK — hd-cenografia-falhas-check');
}
