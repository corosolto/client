import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { abrirDestino, dentroDe, escreverDentro, iou, IOU_COR_MIN, lerMascara, medirTurnaround, montarPrancha, PRANCHAS } from './blueprint.mjs';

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

test('a P3 não pede boca fechada nas colunas de dor e vitória (#1520)', () => {
  for (const id of IDS) {
    const p3 = montarPrancha(ficha(id), 'p3-expressoes').prompt;
    assert.match(p3, /hurt \(one eye shut, mouth open\)/);
    assert.match(p3, /victory \(wide grin\)/);
    assert.doesNotMatch(p3, /closed mouth/i, 'regra de boca fechada sem escopo contradiz dor e vitória');
    assert.match(p3, /closed with a defined shape only in the neutral column/);
    assert.match(montarPrancha(ficha(id), 'p1-traco').prompt, /closed mouth with a defined shape/);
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
const CHECK = fileURLToPath(new URL('./blueprint-check.mjs', import.meta.url));
const FICHA = fileURLToPath(new URL('./fichas/corisco.json', import.meta.url));
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

// Cada teste trabalha num diretório próprio (TMPDIR incluído) e só apaga esse diretório.
function palco(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'blueprint-teste-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const p = { dir, raw: join(dir, 'cru'), out: join(dir, 'saida'), chamado: join(dir, 'gerador-chamado'), stub: join(dir, 'gen-image-stub.mjs') };
  mkdirSync(p.raw);
  // Mesmo escritor do gen-image do Studio: RAW_DIR constante no fonte, nome pelo --id, -vN só com --n > 1.
  p.geradorCom = (linhaRawDir) => writeFileSync(p.stub, `import { mkdirSync, writeFileSync } from 'node:fs';
const a = process.argv; const de = (n) => a[a.indexOf('--' + n) + 1];
${linhaRawDir}
const ID = de('id'); const N = Number(de('n'));
writeFileSync(${JSON.stringify(p.chamado)}, 'x');
mkdirSync(RAW_DIR, { recursive: true });
for (let i = 1; i <= N; i++) writeFileSync(RAW_DIR + '/' + ID + (N > 1 ? '-v' + i : '') + '.png', de('prompt'));
`);
  p.geradorCom(`const RAW_DIR = '${p.raw}';`);
  p.env = { ...process.env, CSBRASIL_GEN_IMAGE: p.stub, TMPDIR: dir };
  const roda = (script) => (args, fichaPath = FICHA) => spawnSync(process.execPath, [script, fichaPath, ...args], { cwd: dir, env: p.env, encoding: 'utf8' });
  p.gerar = roda(CLI);
  p.conferir = roda(CHECK);
  p.fichaCom = (id) => { const f = join(dir, 'ficha-de-teste.json'); writeFileSync(f, JSON.stringify({ ...ficha('corisco'), id })); return f; };
  return p;
}
const P1 = ['--prancha', 'p1-traco', '--gerar', '--n', '1'];

test('--gerar grava o recibo e a cópia do que saiu só no --out pedido', (t) => {
  const p = palco(t);
  const r = p.gerar([...P1, '--out', p.out]);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(readFileSync(join(p.out, 'corisco-bp-p1-traco.recibo.json'), 'utf8'));
  assert.equal(j.personagem, 'corisco');
  assert.deepEqual(j.saidas.map((s) => s.arquivo), [join(p.out, 'corisco-bp-p1-traco.png')]);
  assert.equal(j.saidas[0].sha256, sha(j.saidas[0].arquivo));
  assert.equal(readFileSync(j.saidas[0].arquivo, 'utf8'), j.prompt);
  assert.deepEqual(readdirSync(p.out).sort(), ['corisco-bp-p1-traco.png', 'corisco-bp-p1-traco.recibo.json']);
});

test('sem --out o destino é um diretório novo e próprio da execução', (t) => {
  const p = palco(t);
  const a = p.gerar(P1), b = p.gerar(P1);
  assert.equal(a.status, 0, a.stderr);
  assert.equal(b.status, 0, b.stderr);
  const recibo = (r) => /^recibo: (\S+)/m.exec(r.stdout)[1];
  assert.notEqual(dirname(recibo(a)), dirname(recibo(b)));
  for (const r of [a, b]) {
    assert.equal(dirname(dirname(recibo(r))), p.dir);
    assert.match(basename(dirname(recibo(r))), /^blueprint-corisco-/);
    assert.equal(JSON.parse(readFileSync(recibo(r), 'utf8')).prancha, 'corisco-bp-p1-traco');
  }
});

test('recibo que já existe sobrevive: nada é sobrescrito, apagado nem gasto', (t) => {
  const p = palco(t);
  mkdirSync(p.out);
  const real = join(p.out, 'corisco-bp-p1-traco.recibo.json');
  writeFileSync(real, '{"aprovadoPor":"Ruben","custo":"trabalho de verdade"}\n');
  const antes = sha(real);
  const r = p.gerar([...P1, '--out', p.out]);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /já tem saída/);
  assert.equal(sha(real), antes);
  assert.equal(existsSync(p.chamado), false);
  assert.deepEqual(readdirSync(p.out), ['corisco-bp-p1-traco.recibo.json']);
});

test('a suíte não aponta para os diretórios fixos de trabalho', () => {
  const fonte = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  for (const fixo of ['gen-image', 'blueprint-check']) assert.equal(fonte.includes(`/tmp/${fixo}`), false, fixo);
});

test('--gerar sem o gerador no lugar para antes de gastar, com o caminho na mensagem', (t) => {
  const p = palco(t);
  p.env.CSBRASIL_GEN_IMAGE = '/nao/existe/gen-image.mjs';
  const r = p.gerar([...P1, '--out', p.out]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /gerador ausente em \/nao\/existe\/gen-image\.mjs/);
  assert.equal(existsSync(p.out), false);
});

const IDS_HOSTIS = (marca) => [`../${marca}`, `/tmp/${marca}`, `ok/../../${marca}`, `${marca}.x`, 'Corisco', ''];

test('id de ficha ou de item fora de [a-z0-9-] é recusado antes de virar caminho', () => {
  const f = ficha('corisco');
  for (const id of IDS_HOSTIS('fuga')) {
    assert.throws(() => montarPrancha({ ...f, id }, 'p1-traco'), /id inválido/, `ficha ${JSON.stringify(id)}`);
    const itens = [{ ...f.blueprint.itensFixos[0], id }];
    assert.throws(() => montarPrancha({ ...f, blueprint: { ...f.blueprint, itensFixos: itens } }, 'p1-traco'), /id inválido/, `item ${JSON.stringify(id)}`);
  }
  assert.throws(() => dentroDe('/destino/de/teste', '../fora.json'), /fora de/);
  assert.throws(() => dentroDe('/destino/de/teste', '/etc/fora.json'), /fora de/);
  assert.equal(dentroDe('/destino/de/teste', 'corisco-bp-p1-traco.recibo.json'), '/destino/de/teste/corisco-bp-p1-traco.recibo.json');
});

test('id em ../ ou absoluto não grava nada, nem dentro nem fora do destino', async (t) => {
  const p = palco(t);
  const p1 = join(p.dir, 'p1.png');
  writeFileSync(p1, await folha(tres()));
  const marca = `blueprint-fuga-${basename(p.dir)}`;
  const antes = readdirSync(p.dir).sort();
  for (const id of IDS_HOSTIS(marca).slice(0, 2)) {
    const hostil = p.fichaCom(id);
    for (const r of [p.conferir(['--traco', p1, '--out', p.out], hostil), p.conferir(['--traco', p1], hostil), p.gerar([...P1, '--out', p.out], hostil), p.gerar(P1, hostil)]) {
      assert.equal(r.status, 2, `${id}: ${r.stdout}${r.stderr}`);
      assert.match(r.stderr, /id inválido/);
    }
    assert.equal(existsSync(p.chamado), false, `${id} chegou ao gerador`);
    assert.equal(existsSync(join(dirname(p.dir), marca)), false, `${id} gravou ao lado do destino`);
    assert.equal(existsSync(join('/tmp', marca)), false, `${id} gravou no caminho absoluto`);
    assert.deepEqual(readdirSync(p.dir).filter((n) => n !== 'ficha-de-teste.json').sort(), antes);
  }
});

test('camada de cima só gera com a P1 de traço aprovada: recibo assinado, mesmo SHA e régua verde', async (t) => {
  const p = palco(t);
  const boa = join(p.dir, 'p1-boa.png'), outra = join(p.dir, 'p1-outra.png'), ruim = join(p.dir, 'p1-duas-vistas.png');
  writeFileSync(boa, await folha(tres()));
  writeFileSync(outra, await folha(tres({ topo: [0, 5, 0] })));
  writeFileSync(ruim, await folha(tres().slice(0, 2)));
  const recibo = join(p.dir, 'p1-traco.recibo.json');
  const grava = (r) => writeFileSync(recibo, JSON.stringify({ personagem: 'corisco', prancha: 'corisco-bp-p1-traco', aprovadoPor: 'Ruben', saidas: [{ arquivo: boa, sha256: sha(boa) }], ...r }));
  const roda = (ref, extra = ['--recibo', recibo]) => p.gerar(['--prancha', 'p1-cor', '--gerar', '--n', '1', '--out', p.out, '--ref', ref, ...extra]);
  const recusa = (r, motivo) => {
    assert.equal(r.status, 2, `${motivo}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, motivo);
    assert.equal(existsSync(p.chamado), false, `${motivo}: chegou ao gerador`);
    assert.equal(existsSync(p.out), false, `${motivo}: criou o destino`);
  };
  recusa(roda(boa, []), /exige --recibo/);
  recusa(roda(boa, ['--recibo', join(p.dir, 'nao-existe.json')]), /recibo da P1 de traço ausente/);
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
  assert.equal(existsSync(p.chamado), true);
  assert.deepEqual(readdirSync(p.out).sort(), ['corisco-bp-p1-cor.png', 'corisco-bp-p1-cor.recibo.json']);
});

test('blueprint-check sem --out grava num diretório novo e próprio da execução', async (t) => {
  const p = palco(t);
  const p1 = join(p.dir, 'p1.png');
  writeFileSync(p1, await folha(tres()));
  const a = p.conferir(['--traco', p1]), b = p.conferir(['--traco', p1]);
  const destino = (r) => /^derivadas em (\S+)/m.exec(r.stdout)?.[1];
  for (const r of [a, b]) {
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(dirname(destino(r)), p.dir);
    assert.match(basename(destino(r)), /^blueprint-check-corisco-/);
    assert.deepEqual(readdirSync(destino(r)).sort(), ['20m.png', 'grade-cabecas.png', 'silhueta.png']);
  }
  assert.notEqual(destino(a), destino(b));
});

test('cor de outro tamanho: 20m-cor recorta a mesma vista que a cor do tamanho do traço', async (t) => {
  const p = palco(t);
  const p1 = join(p.dir, 'p1.png');
  writeFileSync(p1, await folha(tres()));
  const cores = ['#c02020', '#20a020', '#2020c0'];
  const pintada = await folha(tres({ opcoes: cores.map(() => ({ cheio: true })) }).map((f, i) => f.replace('#3355aa', cores[i])));
  const recorte = async (w, h) => {
    const cor = join(p.dir, `cor-${w}.png`), out = join(p.dir, `saida-${w}`);
    writeFileSync(cor, await sharp(pintada).resize(w, h, { fit: 'fill' }).png().toBuffer());
    const r = p.conferir(['--traco', p1, '--cor', cor, '--out', out]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return sharp(join(out, '20m-cor.png')).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  };
  const ref = await recorte(900, 600);
  for (const [w, h] of [[450, 300], [613, 409], [1800, 1200]]) {
    const r = await recorte(w, h);
    assert.equal(r.info.height, ref.info.height);
    assert.ok(Math.abs(r.info.width - ref.info.width) <= 8, `${w}: largura ${r.info.width}, esperada ${ref.info.width}`);
    const centro = ({ data, info }) => [...data.subarray(((info.height >> 1) * info.width + (info.width >> 1)) * info.channels).subarray(0, 3)];
    assert.deepEqual(centro(r), [0xc0, 0x20, 0x20], `${w}: o recorte não é da primeira vista`);
    for (const [lado, x] of [['esquerda', 0], ['direita', r.info.width - 1]]) {
      const k = ((r.info.height >> 1) * r.info.width + x) * r.info.channels;
      assert.ok(r.data[k + 1] < 160, `${w}: borda ${lado} do recorte não é o contorno da vista`);
    }
  }
});

test('destino que é link simbólico, ou que passa por um, é recusado sem gravar nem gastar', async (t) => {
  const p = palco(t);
  const p1 = join(p.dir, 'p1.png');
  writeFileSync(p1, await folha(tres()));
  const vitima = join(p.dir, 'vitima');
  mkdirSync(join(vitima, 'sub'), { recursive: true });
  const atalho = join(p.dir, 'atalho');
  symlinkSync(vitima, atalho);
  for (const out of [atalho, join(atalho, 'sub'), join(atalho, 'novo')]) {
    for (const r of [p.conferir(['--traco', p1, '--out', out]), p.gerar([...P1, '--out', out])]) {
      assert.equal(r.status, 2, `${out}: ${r.stdout}${r.stderr}`);
      assert.match(r.stderr, /link simbólico/);
    }
  }
  assert.equal(existsSync(p.chamado), false);
  assert.deepEqual(readdirSync(vitima), ['sub']);
  assert.deepEqual(readdirSync(join(vitima, 'sub')), []);
});

test('link simbólico no lugar de um arquivo de saída não é seguido', async (t) => {
  const p = palco(t);
  const p1 = join(p.dir, 'p1.png');
  writeFileSync(p1, await folha(tres()));
  const vitima = join(p.dir, 'vitima.txt');
  writeFileSync(vitima, 'trabalho de verdade');
  const ausente = join(p.dir, 'nao-deve-nascer.txt');

  const outCheck = join(p.dir, 'saida-check');
  mkdirSync(outCheck);
  symlinkSync(vitima, join(outCheck, 'silhueta.png'));
  const c = p.conferir(['--traco', p1, '--out', outCheck]);
  assert.equal(c.status, 2, c.stdout + c.stderr);
  assert.match(c.stderr, /link simbólico/);
  assert.equal(readFileSync(vitima, 'utf8'), 'trabalho de verdade');
  assert.equal(lstatSync(join(outCheck, 'silhueta.png')).isSymbolicLink(), true);

  for (const [nome, alvo] of [['corisco-bp-p1-traco.recibo.json', ausente], ['corisco-bp-p1-traco.png', vitima]]) {
    const out = join(p.dir, `saida-${nome}`);
    mkdirSync(out);
    symlinkSync(alvo, join(out, nome));
    const g = p.gerar([...P1, '--out', out]);
    assert.equal(g.status, 2, `${nome}: ${g.stdout}${g.stderr}`);
    assert.match(g.stderr, /já tem saída/);
    assert.equal(existsSync(p.chamado), false, `${nome}: gastou antes de recusar`);
    assert.deepEqual(readdirSync(out), [nome]);
  }
  assert.equal(readFileSync(vitima, 'utf8'), 'trabalho de verdade');
  assert.equal(existsSync(ausente), false);
});

test('escreverDentro só grava arquivo regular direto no destino, sem seguir link', (t) => {
  const p = palco(t);
  mkdirSync(p.out);
  const vitima = join(p.dir, 'vitima.txt');
  writeFileSync(vitima, 'intacto');
  symlinkSync(vitima, join(p.out, 'link.png'));
  assert.throws(() => escreverDentro(p.out, 'link.png', 'x', { sobrescreve: true }), /link simbólico/);
  assert.throws(() => escreverDentro(p.out, '../fora.png', 'x'), /fora de/);
  assert.throws(() => escreverDentro(p.out, 'sub/dentro.png', 'x'), /direto no destino/);
  assert.equal(escreverDentro(p.out, 'a.png', 'um'), join(p.out, 'a.png'));
  assert.throws(() => escreverDentro(p.out, 'a.png', 'dois'), /já existe/);
  assert.equal(readFileSync(escreverDentro(p.out, 'a.png', 'dois', { sobrescreve: true }), 'utf8'), 'dois');
  assert.equal(readFileSync(vitima, 'utf8'), 'intacto');
  assert.throws(() => abrirDestino(join(p.out, 'link.png', 'x')), /link simbólico/);
  assert.equal(dirname(abrirDestino(undefined, 'blueprint-unidade-', p.dir)), p.dir);
});

test('o cru de outra execução sobrevive: cada execução usa nomes só dela no diretório do gerador', (t) => {
  const p = palco(t);
  const alheios = ['corisco-bp-p1-traco.png', 'corisco-bp-p1-traco-v1.png', 'corisco-bp-p1-traco-v2.png'];
  for (const n of alheios) writeFileSync(join(p.raw, n), `cru de outra execução: ${n}`);
  const a = p.gerar([...P1, '--out', join(p.dir, 'a')]);
  const b = p.gerar(['--prancha', 'p1-traco', '--gerar', '--n', '2', '--out', join(p.dir, 'b')]);
  assert.equal(a.status, 0, a.stderr);
  assert.equal(b.status, 0, b.stderr);
  for (const n of alheios) assert.equal(readFileSync(join(p.raw, n), 'utf8'), `cru de outra execução: ${n}`);
  assert.deepEqual(readdirSync(p.raw).sort(), alheios.slice().sort());
  assert.deepEqual(readdirSync(join(p.dir, 'a')).sort(), ['corisco-bp-p1-traco.png', 'corisco-bp-p1-traco.recibo.json']);
  assert.deepEqual(readdirSync(join(p.dir, 'b')).sort(), ['corisco-bp-p1-traco-v1.png', 'corisco-bp-p1-traco-v2.png', 'corisco-bp-p1-traco.recibo.json']);
});

test('diretório que o gerador declara é conferido antes de gastar: link, escrita aberta ou sem pai recusam', (t) => {
  const p = palco(t);
  const outro = join(p.dir, 'outro');
  mkdirSync(outro);
  symlinkSync(outro, join(p.dir, 'cru-link'));
  const aberto = join(p.dir, 'cru-aberto');
  mkdirSync(aberto);
  chmodSync(aberto, 0o777);
  for (const [cru, motivo] of [[join(p.dir, 'cru-link'), /link simbólico/], [aberto, /escrita de outros/], [join(p.dir, 'nao', 'existe'), /diretório do gerador/]]) {
    p.geradorCom(`const RAW_DIR = '${cru}';`);
    const r = p.gerar([...P1, '--out', p.out]);
    assert.equal(r.status, 2, `${cru}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, motivo);
    assert.equal(existsSync(p.chamado), false, `${cru}: gastou antes de recusar`);
    assert.equal(existsSync(p.out), false);
  }
  assert.deepEqual(readdirSync(outro), []);
});

test('nenhuma opção desvia a conferência do diretório em que o gerador escreve de fato', (t) => {
  const p = palco(t);
  const aberto = join(p.dir, 'cru-aberto');
  mkdirSync(aberto);
  chmodSync(aberto, 0o777);
  p.geradorCom(`const RAW_DIR = '${aberto}';`);
  p.env.CSBRASIL_GEN_IMAGE_RAW = p.raw;
  const porEnv = p.gerar([...P1, '--out', p.out]);
  assert.equal(porEnv.status, 2, porEnv.stdout + porEnv.stderr);
  assert.match(porEnv.stderr, /escrita de outros/);
  const porFlag = p.gerar([...P1, '--out', p.out, '--cru', p.raw]);
  assert.equal(porFlag.status, 2, porFlag.stdout + porFlag.stderr);
  assert.match(porFlag.stderr, /--cru não existe/);
  assert.equal(existsSync(p.chamado), false, 'gastou com o diretório real sem conferir');
  assert.equal(existsSync(p.out), false);
  assert.deepEqual(readdirSync(aberto), []);
});

test('gerador que não declara RAW_DIR absoluto e literal não é chamado', (t) => {
  const p = palco(t);
  for (const linha of ['const RAW_DIR = process.env.RAW || "/tmp/x";', "const RAW_DIR = 'cru-relativo';", `const RAW_DIR = '${p.raw}';\nconst RAW_DIR = '${p.raw}-outro';`]) {
    p.geradorCom(linha);
    const r = p.gerar([...P1, '--out', p.out]);
    assert.equal(r.status, 2, `${linha}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /RAW_DIR/);
    assert.equal(existsSync(p.chamado), false);
  }
});

test('--out reutilizado não trunca arquivo ligado por link físico: a entrada é trocada, o inode alheio fica', async (t) => {
  const p = palco(t);
  const p1 = join(p.dir, 'p1.png');
  writeFileSync(p1, await folha(tres()));
  const vitima = join(p.dir, 'vitima.txt');
  writeFileSync(vitima, 'trabalho de verdade');
  mkdirSync(p.out);
  linkSync(vitima, join(p.out, 'silhueta.png'));
  assert.equal(lstatSync(vitima).nlink, 2);
  const r = p.conferir(['--traco', p1, '--out', p.out]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(readFileSync(vitima, 'utf8'), 'trabalho de verdade');
  assert.equal(lstatSync(vitima).nlink, 1);
  assert.notEqual(lstatSync(join(p.out, 'silhueta.png')).ino, lstatSync(vitima).ino);
  assert.deepEqual(readdirSync(p.out).sort(), ['20m.png', 'grade-cabecas.png', 'silhueta.png']);
  assert.equal((await sharp(join(p.out, 'silhueta.png')).metadata()).format, 'png');

  const ligado = join(p.out, 'ligado.png');
  linkSync(vitima, ligado);
  escreverDentro(p.out, 'ligado.png', 'novo', { sobrescreve: true });
  assert.equal(readFileSync(vitima, 'utf8'), 'trabalho de verdade');
  assert.equal(readFileSync(ligado, 'utf8'), 'novo');
  assert.deepEqual(readdirSync(p.out).filter((n) => n.includes('.tmp')), []);
});
