import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { dentroDe, iou, IOU_COR_MIN, lerMascara, medirTurnaround, montarPrancha, PRANCHAS } from './blueprint.mjs';

const ficha = (id) => JSON.parse(readFileSync(new URL(`./fichas/${id}.json`, import.meta.url), 'utf8'));
const IDS = ['tiradentes', 'corisco'];

// Boneco de traço: contorno fechado com miolo branco, como a P1 de verdade.
const boneco = (x, topo, chao, { largura = 120, cheio = false } = {}) =>
  `<rect x="${x}" y="${topo}" width="${largura}" height="${chao - topo}" rx="30" fill="${cheio ? '#3355aa' : '#ffffff'}" stroke="#141414" stroke-width="6"/>`;
const folha = (figuras) => sharp(Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="#ffffff"/>${figuras.join('')}</svg>`,
)).png().toBuffer();
const tres = (ajuste = {}) => [100, 390, 680].map((x, i) => boneco(x, 60 + (ajuste.topo?.[i] || 0), 540 + (ajuste.chao?.[i] || 0), ajuste.opcoes?.[i]));
const medir = async (figuras) => medirTurnaround(await lerMascara(await folha(figuras)));

test('folha boa: três vistas na mesma escala passam', async () => {
  const m = await medir(tres());
  assert.equal(m.vistas.length, 3);
  assert.deepEqual(m.falhas, []);
});

test('mutante: vista 10 % mais baixa reprova na altura', async () => {
  const m = await medir(tres({ topo: [0, 48, 0] }));
  assert.ok(m.falhas.some((f) => f.startsWith('topo')), m.falhas.join(' | '));
  assert.ok(m.falhas.some((f) => f.startsWith('altura')));
});

test('mutante: pés fora da linha de chão reprovam', async () => {
  const m = await medir(tres({ topo: [0, 0, -30], chao: [0, 0, -30] }));
  assert.ok(m.falhas.some((f) => f.startsWith('chao')), m.falhas.join(' | '));
});

test('mutante: duas vistas ou vistas encostadas reprovam na contagem', async () => {
  assert.ok((await medir(tres().slice(0, 2))).falhas.some((f) => f.startsWith('vistas')));
  const colada = [boneco(100, 60, 540), boneco(214, 60, 540), boneco(680, 60, 540)];
  assert.ok((await medir(colada)).falhas.some((f) => f.startsWith('vistas')));
});

test('diferença de 1 % entre vistas fica dentro do teto de 2 %', async () => {
  assert.deepEqual((await medir(tres({ topo: [0, 5, 0] }))).falhas, []);
});

test('cor por dentro do traço mantém a silhueta; cor que engorda a figura reprova', async () => {
  const traco = await lerMascara(await folha(tres()));
  const pintada = await lerMascara(await folha(tres({ opcoes: [{ cheio: true }, { cheio: true }, { cheio: true }] })));
  assert.ok(iou(traco, pintada) >= IOU_COR_MIN);
  const gorda = await lerMascara(await folha([100, 390, 680].map((x) => boneco(x - 8, 60, 540, { largura: 136, cheio: true }))));
  assert.ok(iou(traco, gorda) < IOU_COR_MIN, `IoU ${iou(traco, gorda)}`);
});

test('toda prancha das duas fichas monta, sem arma e sem texto na P1', () => {
  for (const id of IDS) {
    const f = ficha(id);
    for (const p of PRANCHAS.filter((p) => p !== 'item')) {
      const { prompt, id: nome } = montarPrancha(f, p);
      assert.match(nome, new RegExp(`^${id}-bp-`));
      assert.ok(prompt.length > 200);
    }
    for (const item of f.blueprint.itensFixos) assert.match(montarPrancha(f, 'item', { item: item.id }).prompt, /Item sheet/);
    const p1 = montarPrancha(f, 'p1-traco').prompt;
    assert.match(p1, /NO weapon/);
    assert.match(p1, /NO text/);
    assert.match(p1, /exactly 5\.5 heads tall/);
    assert.match(p1, /NOT a portrait or likeness of any real person/);
  }
});

test('ficha fora de 5–6 cabeças, sem aceno com fonte ou sem bloco blueprint é recusada', () => {
  const f = ficha('corisco');
  assert.throws(() => montarPrancha({ ...f, blueprint: { ...f.blueprint, cabecas: 7.5 } }, 'p1-traco'), /fora de 5–6/);
  assert.doesNotThrow(() => montarPrancha({ ...f, blueprint: { ...f.blueprint, cabecas: 7.5, decisaoProporcao: 'registrada' } }, 'p1-traco'));
  assert.throws(() => montarPrancha({ ...f, blueprint: { ...f.blueprint, acenoBrasileiro: { oque: 'x' } } }, 'p1-traco'), /sem fonte/);
  assert.throws(() => montarPrancha({ ...f, blueprint: undefined }, 'p1-traco'), /falta blueprint/);
  assert.throws(() => montarPrancha(f, 'item', { item: 'fuzil' }), /--item/);
});

const CLI = fileURLToPath(new URL('./gen-blueprint.mjs', import.meta.url));
const FICHA = fileURLToPath(new URL('./fichas/corisco.json', import.meta.url));
const gerar = (env, cwd) => spawnSync(process.execPath, [CLI, FICHA, '--prancha', 'p1-traco', '--gerar', '--n', '1'], { cwd, env: { ...process.env, ...env }, encoding: 'utf8' });

test('--gerar acha o gerador de qualquer diretório e grava o recibo do que saiu', () => {
  const dir = mkdtempSync(join(tmpdir(), 'blueprint-gerar-'));
  const stub = join(dir, 'gen-image-stub.mjs');
  writeFileSync(stub, `import { mkdirSync, writeFileSync } from 'node:fs';
const a = process.argv; const id = a[a.indexOf('--id') + 1];
mkdirSync('/tmp/gen-image', { recursive: true });
writeFileSync('/tmp/gen-image/' + id + '-v1.png', a[a.indexOf('--prompt') + 1]);
`);
  const saida = '/tmp/gen-image/corisco-bp-p1-traco-v1.png';
  const recibo = '/tmp/gen-image/corisco-bp-p1-traco.recibo.json';
  try {
    const r = gerar({ CSBRASIL_GEN_IMAGE: stub }, dir);
    assert.equal(r.status, 0, r.stderr);
    const j = JSON.parse(readFileSync(recibo, 'utf8'));
    assert.equal(j.personagem, 'corisco');
    assert.equal(j.saidas.length, 1);
    assert.equal(j.saidas[0].arquivo, saida);
    assert.match(j.saidas[0].sha256, /^[0-9a-f]{64}$/);
    assert.equal(readFileSync(saida, 'utf8'), j.prompt);
  } finally {
    for (const f of [saida, recibo]) rmSync(f, { force: true });
    rmSync(dir, { recursive: true, force: true });
  }
});

test('--gerar sem o gerador no lugar para antes de gastar, com o caminho na mensagem', () => {
  const r = gerar({ CSBRASIL_GEN_IMAGE: '/nao/existe/gen-image.mjs' }, tmpdir());
  assert.equal(r.status, 2);
  assert.match(r.stderr, /gerador ausente em \/nao\/existe\/gen-image\.mjs/);
});

const CHECK = fileURLToPath(new URL('./blueprint-check.mjs', import.meta.url));
const IDS_HOSTIS = (marca) => [`../${marca}`, `/tmp/${marca}`, `ok/../../${marca}`, `${marca}.x`, 'Corisco', ''];

test('id de ficha ou de item fora de [a-z0-9-] é recusado antes de virar caminho', () => {
  const f = ficha('corisco');
  for (const id of IDS_HOSTIS('fuga')) {
    assert.throws(() => montarPrancha({ ...f, id }, 'p1-traco'), /id inválido/, `ficha ${JSON.stringify(id)}`);
    const itens = [{ ...f.blueprint.itensFixos[0], id }];
    assert.throws(() => montarPrancha({ ...f, blueprint: { ...f.blueprint, itensFixos: itens } }, 'p1-traco'), /id inválido/, `item ${JSON.stringify(id)}`);
  }
  assert.throws(() => dentroDe('/tmp/gen-image', '../fora.json'), /fora de/);
  assert.throws(() => dentroDe('/tmp/gen-image', '/etc/fora.json'), /fora de/);
  assert.equal(dentroDe('/tmp/gen-image', 'corisco-bp-p1-traco.recibo.json'), '/tmp/gen-image/corisco-bp-p1-traco.recibo.json');
});

test('blueprint-check não grava fora do destino com id em ../ ou absoluto', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'blueprint-check-'));
  const marca = `blueprint-fuga-${process.pid}-check`;
  const fora = [join(tmpdir(), marca), join('/tmp', marca), join('/tmp/blueprint-check/tmp', marca)];
  const p1 = join(dir, 'p1.png');
  writeFileSync(p1, await folha(tres()));
  try {
    for (const id of IDS_HOSTIS(marca).slice(0, 2)) {
      const fichaHostil = join(dir, 'hostil.json');
      writeFileSync(fichaHostil, JSON.stringify({ ...ficha('corisco'), id }));
      const r = spawnSync(process.execPath, [CHECK, fichaHostil, '--traco', p1], { cwd: dir, encoding: 'utf8' });
      assert.equal(r.status, 2, `${id}: ${r.stdout}${r.stderr}`);
      assert.match(r.stderr, /id inválido/);
      for (const f of fora) assert.equal(existsSync(f), false, `${id} gravou em ${f}`);
    }
  } finally {
    for (const f of [dir, ...fora]) rmSync(f, { recursive: true, force: true });
  }
});

test('gen-blueprint não chama o gerador nem grava recibo fora do destino com id em ../ ou absoluto', () => {
  const dir = mkdtempSync(join(tmpdir(), 'blueprint-gerar-'));
  const marca = `blueprint-fuga-${process.pid}-gerar`;
  const chamado = join(dir, 'gerador-chamado');
  const stub = join(dir, 'gen-image-stub.mjs');
  writeFileSync(stub, `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(chamado)}, 'x');\n`);
  const fora = [join('/tmp', `${marca}-bp-p1-traco.recibo.json`), join('/tmp/gen-image/tmp', `${marca}-bp-p1-traco.recibo.json`)];
  try {
    for (const id of IDS_HOSTIS(marca).slice(0, 2)) {
      const fichaHostil = join(dir, 'hostil.json');
      writeFileSync(fichaHostil, JSON.stringify({ ...ficha('corisco'), id }));
      const r = spawnSync(process.execPath, [CLI, fichaHostil, '--prancha', 'p1-traco', '--gerar', '--n', '1'], { cwd: dir, env: { ...process.env, CSBRASIL_GEN_IMAGE: stub }, encoding: 'utf8' });
      assert.equal(r.status, 2, `${id}: ${r.stdout}${r.stderr}`);
      assert.match(r.stderr, /id inválido/);
      assert.equal(existsSync(chamado), false, `${id} chegou ao gerador`);
      for (const f of fora) assert.equal(existsSync(f), false, `${id} gravou em ${f}`);
    }
  } finally {
    for (const f of [dir, ...fora]) rmSync(f, { recursive: true, force: true });
  }
});

test('camada de cima só gera com a P1 de traço aprovada: recibo assinado, mesmo SHA e régua verde', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'blueprint-aprovacao-'));
  const chamado = join(dir, 'gerador-chamado');
  const stub = join(dir, 'gen-image-stub.mjs');
  writeFileSync(stub, `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(chamado)}, 'x');\n`);
  const boa = join(dir, 'p1-boa.png'), outra = join(dir, 'p1-outra.png'), ruim = join(dir, 'p1-duas-vistas.png');
  writeFileSync(boa, await folha(tres()));
  writeFileSync(outra, await folha(tres({ topo: [0, 5, 0] })));
  writeFileSync(ruim, await folha(tres().slice(0, 2)));
  const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
  const recibo = join(dir, 'p1-traco.recibo.json');
  const grava = (r) => writeFileSync(recibo, JSON.stringify({ personagem: 'corisco', prancha: 'corisco-bp-p1-traco', aprovadoPor: 'Ruben', saidas: [{ arquivo: boa, sha256: sha(boa) }], ...r }));
  const roda = (ref, extra = ['--recibo', recibo]) => spawnSync(process.execPath, [CLI, FICHA, '--prancha', 'p1-cor', '--gerar', '--n', '1', '--ref', ref, ...extra], { cwd: dir, env: { ...process.env, CSBRASIL_GEN_IMAGE: stub }, encoding: 'utf8' });
  const recusa = (r, motivo) => {
    assert.equal(r.status, 2, `${motivo}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, motivo);
    assert.equal(existsSync(chamado), false, `${motivo}: chegou ao gerador`);
  };
  try {
    recusa(roda(boa, ['--recibo', join(dir, 'nao-existe.json')]), /recibo da P1 de traço ausente/);
    grava({ aprovadoPor: null });
    recusa(roda(boa), /sem aprovadoPor/);
    grava({ aprovadoPor: '   ' });
    recusa(roda(boa), /sem aprovadoPor/);
    grava({ personagem: 'tiradentes' });
    recusa(roda(boa), /é de outra prancha/);
    grava({});
    recusa(roda(outra), /não é saída do recibo/);
    grava({ saidas: [{ arquivo: ruim, sha256: sha(ruim) }] });
    recusa(roda(ruim), /reprova na régua/);
    grava({});
    const ok = roda(boa);
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(existsSync(chamado), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync('/tmp/gen-image/corisco-bp-p1-cor.recibo.json', { force: true });
  }
});
