import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { setImmediate as proximoTurno } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { THREE } from './three-node.mjs';
import { HD_COMPLETO } from '../../public/js/hd_kit.js';

const root = new URL('../../public/js/', import.meta.url);
const mutation = process.argv[2] || '';
const target = process.argv[3] || '';
const recoveryMutants = {
  '--sem-recuperacao': {
    scenario: 'transitória',
    anchor: 'if (!recuperaOriginalInicial || !opts.url512)',
    replacement: 'if (true)',
    failure: 'falha transitória deve pedir o original novamente',
  },
  '--aceita-recuperacao-obsoleta': {
    scenario: 'obsoleta após voltar ao original',
    anchor: 'if (it.viva !== repeticao) it.url = opts.url;',
    replacement: '',
    failure: 'resposta obsoleta não deve substituir o original atual',
  },
};
globalThis.location = { search: '' };
globalThis.window = {};
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
THREE.ImageLoader.prototype.loadAsync = async (url) => ({ url });

async function kitModule(file) {
  let source = await readFile(new URL(file, root), 'utf8');
  if (mutation && file === target) {
    const before = source;
    if (mutation === '--nivel-inerte') source = source.replace('const nivel = (n) => {', 'const nivel = (n) => { return;');
    else if (mutation === '--sem-descarte') source = source.replace(' soltaTexHD();', '');
    else if (Object.hasOwn(recoveryMutants, mutation)) {
      const { anchor, replacement } = recoveryMutants[mutation];
      assert.equal(source.split(anchor).length, 2, `alvo ambíguo ou ausente: ${mutation}`);
      source = source.replace(anchor, replacement);
    }
    else throw new Error(`mutação desconhecida: ${mutation}`);
    assert.notEqual(source, before, `mutação não aplicada em ${file}`);
  }
  if (mutation === '--aceita-recuperacao-obsoleta') {
    let registro = await readFile(new URL('hd_kit.js', root), 'utf8');
    const anchor = 'it.pedido !== pedido || !itens.has(it)';
    assert.equal(registro.split(anchor).length, 2, 'guarda do registro ausente ou ambígua');
    registro = registro.replace(anchor, 'it.alvo !== v || !itens.has(it)');
    registro = registro.replace("'./qualidade-adaptativa.js'", `'${new URL('qualidade-adaptativa.js', root).href}'`);
    const spec = './hd_kit.js';
    assert.equal(source.split(spec).length, 2, 'import do registro ausente ou ambíguo');
    source = source.replace(spec, `data:text/javascript;base64,${Buffer.from(registro).toString('base64')}`);
  }
  source = source.replace(/(from\s+['"])(\.\/[^'"]+)(['"])/g, (_, a, spec, z) => `${a}${new URL(spec, root).href}${z}`);
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}

const fixtures = [
  ['map_sertao_hd.js', 'aplicaSertaoHD', 'sertao-hd-cenografia', { reboco: false, base: false, chao: false, madeira: false, embasamento: false, quinas: false, telhado: false, luz: false, cenografia: false }],
];
for (const [file, method, group, options] of Object.hasOwn(recoveryMutants, mutation) ? [] : fixtures) {
  const kit = await kitModule(file);
  const scene = new THREE.Scene(), holder = new THREE.Group(), mesh = new THREE.Mesh();
  holder.name = group; mesh.castShadow = true; holder.add(mesh); scene.add(holder);
  const texture = kit.pbrTex('hd_sertao/dry_ground_01_cor', true);
  let disposals = 0; texture.addEventListener('dispose', () => disposals++);
  const handle = kit[method](scene, null, options);
  await handle.pronto;
  assert.equal(texture.image?.url, '/img/textures/hd_sertao/dry_ground_01_cor.webp');
  handle.nivel(1); await kit.texAssentadas();
  assert.equal(texture.image?.url, '/img/textures/hd_sertao/dry_ground_01_cor_512.webp');
  assert.equal(mesh.castShadow, false);
  handle.nivel(3); await kit.texAssentadas();
  assert.equal(texture.image?.url, '/img/textures/hd_sertao/dry_ground_01_cor.webp');
  assert.equal(mesh.castShadow, true);
  const before = disposals; handle.desliga();
  assert.ok(disposals > before, `${file}: desliga não descartou a textura`);
  console.log(`HD6 comportamento: ${file} alterna níveis e libera a textura`);
}

if (!mutation) for (const file of ['map_sertao_hd.js']) for (const mutant of ['--nivel-inerte', '--sem-descarte']) {
  const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url), mutant, file], { encoding: 'utf8' });
  assert.equal(run.status, 1, `${mutant} em ${file} não foi detectado`);
  assert.match(run.stderr, /AssertionError/, `${mutant} em ${file} falhou fora da verificação`);
  console.log(`HD6 mutação detectada: ${file} ${mutant}`);
}

const mapa = 'map_sertao_hd.js';
const piso = 'hd_lajes/piso_normal';
const original = `/img/textures/${piso}.webp`;
const menor = `/img/textures/${piso}_512.webp`;
async function verificaTexturas(criaTexturasHD, modo, verifica) {
  const pedidos = [];
  const carrega = THREE.ImageLoader.prototype.loadAsync;
  const agendaQuadro = globalThis.requestAnimationFrame;
  const quadros = [];
  async function drenaQuadros() {
    await proximoTurno();
    while (quadros.length) {
      quadros.shift()();
      await proximoTurno();
    }
  }
  const kit = modo === 'padrão' ? criaTexturasHD() : criaTexturasHD({ recuperaOriginalInicial: true });
  THREE.ImageLoader.prototype.loadAsync = (url) => new Promise((resolve, reject) => {
    pedidos.push({
      url,
      falha: () => reject(new Error('falha de carga simulada')),
      entrega() {
        const imagem = { url };
        resolve(imagem);
        return imagem;
      },
    });
  });
  globalThis.requestAnimationFrame = (fn) => quadros.push(fn);
  try {
    if (modo === '512') kit.nivelTexHD(2);
    const textura = kit.pbrTex(piso);
    const urls = () => pedidos.map(({ url }) => url);
    assert.deepEqual(urls(), [modo === '512' ? menor : original]);
    let pronto = false;
    kit.texAssentadas().then(() => { pronto = true; });
    await verifica({ kit, textura, pedidos, urls, pronto: () => pronto, drenaQuadros });
    console.log(`HD6 recuperação inicial: ${modo}`);
  } finally {
    kit.soltaTexHD();
    THREE.ImageLoader.prototype.loadAsync = carrega;
    globalThis.requestAnimationFrame = agendaQuadro;
  }
}

const cenarios = {
  async 'transitória'({ textura, pedidos, urls, pronto, drenaQuadros }) {
    pedidos[0].falha();
    await drenaQuadros();
    assert.deepEqual(urls(), [original, original], recoveryMutants['--sem-recuperacao'].failure);
    assert.ok(pronto(), 'a carga inicial deve assentar enquanto a recuperação está pendente');
    assert.equal(textura.image, null);
    const imagem = pedidos[1].entrega();
    await drenaQuadros();
    assert.equal(textura.image, imagem);
    assert.deepEqual(urls(), [original, original]);
  },
  async persistente({ textura, pedidos, urls, drenaQuadros }) {
    pedidos[0].falha();
    await drenaQuadros();
    assert.deepEqual(urls(), [original, original]);
    pedidos[1].falha();
    await drenaQuadros();
    assert.deepEqual(urls(), [original, original], 'falha persistente deve parar após uma repetição');
    assert.equal(textura.image, null);
  },
  async 'cancelada antes da recuperação'({ kit, textura, pedidos, urls, drenaQuadros }) {
    pedidos[0].falha();
    kit.soltaTexHD();
    await drenaQuadros();
    assert.deepEqual(urls(), [original]);
    assert.equal(textura.image, null);
  },
  async 'cancelada com recuperação em voo'({ kit, textura, pedidos, urls, drenaQuadros }) {
    pedidos[0].falha();
    await drenaQuadros();
    assert.deepEqual(urls(), [original, original]);
    kit.soltaTexHD();
    pedidos[1].entrega();
    await drenaQuadros();
    assert.equal(textura.image, null);
    assert.deepEqual(urls(), [original, original]);
  },
  async 'obsoleta após voltar ao original'({ kit, textura, pedidos, urls, drenaQuadros }) {
    pedidos[0].falha();
    await drenaQuadros();
    assert.deepEqual(urls(), [original, original]);
    kit.nivelTexHD(2);
    assert.deepEqual(urls(), [original, original, menor]);
    const imagem512 = pedidos[2].entrega();
    await drenaQuadros();
    assert.equal(textura.image, imagem512);
    kit.nivelTexHD(HD_COMPLETO);
    assert.deepEqual(urls(), [original, original, menor, original]);
    const imagemAtual = pedidos[3].entrega();
    await drenaQuadros();
    assert.equal(textura.image, imagemAtual);
    pedidos[1].entrega();
    await drenaQuadros();
    assert.equal(textura.image, imagemAtual, recoveryMutants['--aceita-recuperacao-obsoleta'].failure);
  },
};

async function semRepeticao({ textura, pedidos, urls, pronto, drenaQuadros }) {
  const [{ url }] = pedidos;
  pedidos[0].falha();
  await drenaQuadros();
  assert.ok(pronto());
  assert.deepEqual(urls(), [url]);
  assert.equal(textura.image, null);
}

if (!mutation || Object.hasOwn(recoveryMutants, mutation)) {
  const { criaTexturasHD } = await kitModule(mapa);
  const casos = {
    ...cenarios,
    '512': semRepeticao,
    padrão: semRepeticao,
  };
  const selecionados = mutation ? [recoveryMutants[mutation].scenario] : Object.keys(casos);
  for (const modo of selecionados) await verificaTexturas(criaTexturasHD, modo, casos[modo]);
}

if (!mutation) for (const [mutant, { failure }] of Object.entries(recoveryMutants)) {
  const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url), mutant, mapa], { encoding: 'utf8' });
  assert.equal(run.status, 1, `${mutant} não foi detectado`);
  assert.ok(run.stderr.includes(`AssertionError [ERR_ASSERTION]: ${failure}`),
    `${mutant} falhou fora da verificação: ${run.stderr}`);
  console.log(`HD6 mutação detectada: ${mapa} ${mutant}`);
}
