import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { classificar, verificarCobertura, referencias, excluido } from '../tools/eval/script-registry.mjs';
import { comandosDaFonte, comandosShell, scriptsInvocados } from '../tools/eval/script-invocations.mjs';
import { scriptsComNotas } from '../tools/eval/script-notes.mjs';

test('script novo sem classificação reprova, inclusive comentário', () => {
  assert.match(verificarCobertura({ novo: 'true', '//nota': 'texto' }, {}).join('\n'), /novo.*sem classificação/);
  assert.match(verificarCobertura({ '//nota': 'texto' }, {}).join('\n'), /\/\/nota.*sem classificação/);
});

test('classificação inválida e entrada órfã reprovam', () => {
  assert.match(verificarCobertura({ x: 'true' }, { x: { classe: 'qualquer' }, sobra: { classe: 'one-off' } }).join('\n'), /classe inválida/);
  assert.match(verificarCobertura({}, { sobra: { classe: 'one-off' } }).join('\n'), /sobra.*não existe/);
});

test('executores reais, referência documental e mutante impedem falso morto', () => {
  assert.equal(classificar('eval:x', 'node x.mjs', ['suite:fast'], []), 'portao-ci');
  assert.equal(classificar('capture:x', 'node x.mjs', [], []), 'captura');
  assert.equal(classificar('eval:x', 'node x.mjs --mutantes', [], []), 'regua-regra');
  assert.equal(classificar('eval:x', 'node x.mjs', [], ['AGENTS.md:1']), 'one-off');
  assert.equal(classificar('eval:x', 'node x.mjs', [], []), 'morto');
  assert.equal(classificar('//eval:x', 'motivo', [], []), 'morto');
});

test('busca por nome respeita fronteira e não confunde variante com uso', () => {
  const nomes = ['eval:x', 'eval:x:prova', 'build'];
  assert.deepEqual(referencias('npm run eval:x:prova; rebuild; eval:xyz', nomes), ['eval:x:prova']);
  assert.deepEqual(referencias('"eval:x" `build`', nomes), ['eval:x', 'build']);
});

test('saída compilada do catálogo nunca vira evidência', () => {
  for (const f of ['public/docs/assets/js/reguas.abc.js', 'docs/build/reguas.html', 'docs/.docusaurus/routes.js']) assert.equal(excluido(f), true, f);
  assert.equal(excluido('docs/docs/quality-gates.md'), false);
});

test('executor exige invocação: texto e comentário não executam scripts', () => {
  const scripts = { media: 'node gen.mjs', 'eval:x': 'node check.mjs', 'mut:x': 'node mutation.mjs', pai: 'npm run eval:x' };
  assert.deepEqual(scriptsInvocados(comandosShell('echo "media; npm run eval:x"\n# npm run media'), scripts), []);
  assert.deepEqual(scriptsInvocados(comandosShell('A=x npm run --silent eval:x && node mutation.mjs'), scripts).sort(), ['eval:x', 'mut:x']);
  assert.deepEqual(scriptsInvocados(comandosShell('node check.mjs --mutantes'), scripts), []);
  assert.deepEqual(scriptsInvocados(comandosShell('node check.mjs'), scripts, { diretos: false }), []);
  const js = "const texto = 'npm run media'; spawnSync('npm', ['run', 'eval:x']);";
  assert.deepEqual(scriptsInvocados(comandosDaFonte('x.mjs', js), scripts), ['eval:x']);
});

test('notas migradas rejeitam duplicação, comandos e texto inválido', () => {
  assert.deepEqual(scriptsComNotas({ x: 'true' }, { '//x': 'explicação' }), { x: 'true', '//x': 'explicação' });
  assert.throws(() => scriptsComNotas({ '//x': 'velho' }, { '//x': 'novo' }), /duplicado/);
  for (const notas of [{ x: 'true' }, { '//x': null }, [], null]) assert.throws(() => scriptsComNotas({}, notas), /só cabeçalhos/);
});

test('prova semântica e auditor contam os mesmos cabeçalhos mesclados', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'script-notes-proof-')), pasta = join(raiz, 'tools/eval');
  try {
    mkdirSync(pasta, { recursive: true });
    for (const arquivo of ['script-notes.mjs', 'mutantes-anunciados-check.mjs', 'mutante-semantico-proof.mjs']) copyFileSync(new URL(`../tools/eval/${arquivo}`, import.meta.url), join(pasta, arquivo));
    writeFileSync(join(raiz, 'package.json'), JSON.stringify({ type: 'module', scripts: {
      '//eval:compat': 'Mutante: real.', 'eval:compat': 'node tools/eval/compat.mjs --mutante=real',
    } }));
    writeFileSync(join(pasta, 'script-notes.json'), JSON.stringify({ '//eval:catalog': 'Cabeçalho comum.' }));
    writeFileSync(join(pasta, 'env-runtime-check.mjs'), "provaMutantes(import.meta.url, {\n'le-segredo': /x/,\n'inlina-sentinela': /y/\n});\n");
    const r = spawnSync(process.execPath, [join(pasta, 'mutante-semantico-proof.mjs'), 'mutantes-anunciados', '--mutante=anuncia-fantasma'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /PASS mutante-semantico/);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('camadas real recusa script adicionado ao package sem registro', () => {
  const arquivo = new URL('../package.json', import.meta.url), antes = readFileSync(arquivo, 'utf8');
  try {
    const pacote = JSON.parse(antes);
    assert.equal(Object.hasOwn(pacote.scripts, 'zz:registry-proof'), false);
    pacote.scripts['zz:registry-proof'] = 'true';
    writeFileSync(arquivo, `${JSON.stringify(pacote, null, 2)}\n`);
    const r = spawnSync(process.execPath, ['tools/eval/camadas-check.mjs'], { encoding: 'utf8' });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /CM4 zz:registry-proof sem classificação/);
  } finally { writeFileSync(arquivo, antes); }
});
