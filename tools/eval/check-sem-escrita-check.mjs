/* check-sem-escrita-check.mjs — rodar o portão não reescreve a árvore nem mede o servidor alheio?
 *
 * `check:fast` rodava `grafite` (tools/gen-graffiti-layout.mjs), que reassa
 * public/js/graffiti_layout.js e não é determinístico (duas rodadas idênticas deram 2769 e
 * 2767 peças, BUG-158); o frescor desse arquivo já é cobrado pelo eval:grafitelayout.
 * `eval:grafite:ar` regravava tools/eval/graffiti_audit.json a cada rodada. E os arnêses de
 * navegador caíam em localhost:8123 sem BASE, que costuma ser o servidor de outra sessão.
 *
 *   CS1  nenhum passo de check:fast/check:deploy roda gerador tools|scripts/gen-*.mjs sem --check;
 *   CS2  nenhum passo deles cai num BASE padrão em :8123, e o total de arnêses com esse
 *        padrão em tools/ e scripts/ não cresce (TETO);
 *   CS3  sem BASE, gerador, censo, auditoria e gl-metrics saem != 0 dizendo "BASE ausente"
 *        e não mudam nada na árvore (git status antes e depois);
 *   CS4  nenhum script de passo do portão grava arquivo versionado por caminho literal
 *        (tools|public|src|docs) fora de `process.env.JSON === '1'`;
 *   CS5  com um decalque a menos no servidor, censo e auditoria de grafite saem 78 mandando rodar
 *        o fetch-decals.sh, e com o acervo inteiro seguem para o navegador;
 *   CS6  nenhuma régua cria módulo temporário `.nome-${process.pid}.js` na árvore: outro portão lista
 *        public/js ao mesmo tempo e cai com ENOENT (02/01/2027, eval:modgraph). Use moduloMutado().
 *
 * Mutações (sai 1 se a mutação PASSAR):
 *   --mutante=gerador      devolve `grafite` ao check:fast
 *   --mutante=base-padrao  devolve o padrão localhost:8123 ao graffiti-census
 *   --mutante=audit-grava  devolve a gravação incondicional do graffiti_audit.json
 *   --mutante=copia-na-arvore  devolve a cópia do placar.js ao lado do original
 *   --mutante=censo-sem-acervo | --mutante=audit-sem-acervo  a régua mede sem conferir o acervo
 *
 *   node tools/eval/check-sem-escrita-check.mjs
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { nomesDoAcervo } from './lib/acervo-de-grafite.mjs';
import { SUITES } from './suites.mjs';

const MUTANTE = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
if (!['', 'gerador', 'base-padrao', 'audit-grava', 'copia-na-arvore', 'censo-sem-acervo', 'audit-sem-acervo'].includes(MUTANTE)) { console.error(`mutante desconhecido: ${MUTANTE}`); process.exit(1); }
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TETO = 73;
const PADRAO = /(\|\||\?\?)\s*['"`]https?:\/\/(localhost|127\.0\.0\.1):8123/;
const COPIA = /['"`/}]\.[\w.-]+-\$\{process\.pid\}(.*\.m?js\b|-\$\{)/;
/* Copiam ferramenta, não o jogo. Só diminui. */
const COPIAM = ['tools/eval/pacote-jogo-check.mjs', 'tools/eval/pos-alvo-check.mjs', 'tools/eval/rig-maos-check.mjs', 'tools/eval/social-serve-check.mjs'];
const SEM_BASE = ['tools/gen-graffiti-layout.mjs', 'tools/eval/graffiti-census.mjs', 'tools/eval/graffiti-audit.mjs', 'tools/eval/gl-metrics.mjs'];

const scripts = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts;
const lerFonte = (rel) => {
  const s = readFileSync(join(ROOT, rel), 'utf8');
  if (MUTANTE === 'audit-grava' && rel === 'tools/eval/graffiti-audit.mjs') {
    const m = s.replace("if (process.env.JSON === '1') writeFileSync('tools/eval/graffiti_audit.json'", "writeFileSync('tools/eval/graffiti_audit.json'");
    if (m === s) { console.error('MUTANTE NAO APLICOU: audit-grava'); process.exit(1); }
    return m;
  }
  if (MUTANTE === 'copia-na-arvore' && rel === 'tools/eval/placar-amigo-check.mjs') {
    const m = s.replace("await moduloMutado('placar.js', placar)", 'await import(`../../public/js/.mut-amigo-${process.pid}.js`)');
    if (m === s) { console.error('MUTANTE NAO APLICOU: copia-na-arvore'); process.exit(1); }
    return m;
  }
  if (MUTANTE !== 'base-padrao' || rel !== 'tools/eval/graffiti-census.mjs') return s;
  const m = s.replace('const BASE = process.env.BASE;', `const BASE = process.env.BASE || 'http://localhost:${8123}';`);
  if (m === s) { console.error('MUTANTE NAO APLICOU: base-padrao'); process.exit(1); }
  return m;
};

const passos = new Set();
for (const portao of ['check:fast', 'check:deploy']) {
  const cmd = scripts[portao];
  const suite = portao.slice('check:'.length);
  const partes = cmd.trim().split(/\s+/);
  if (partes.slice(0, 3).join(' ') !== `node tools/eval/runner.mjs --suite=${suite}`) {
    console.error(`${portao} não usa a suite ${suite} do tools/eval/runner.mjs; não sei ler os passos`);
    process.exit(1);
  }
  const extras = partes.slice(3);
  if (extras.some((extra) => !/^eval:[\w:-]+$/.test(extra) || !scripts[extra])) {
    console.error(`${portao} cita um passo extra que não é eval:* definido; não sei ler os passos`);
    process.exit(1);
  }
  for (const p of [...SUITES[suite], ...extras]) passos.add(p);
}
if (MUTANTE === 'gerador') passos.add('grafite');
const geradores = [], comPadrao = [], gravadores = [];
const JSON_1 = /process\.env\.JSON === '1'/;
for (const p of passos) {
  const cmd = scripts[p];
  if (cmd === undefined) { geradores.push(`${p} (script inexistente)`); continue; }
  if (/(^|\s)node\s+(tools|scripts)\/(\S*\/)?gen-[\w-]+\.mjs/.test(cmd) && !/--check\b/.test(cmd)) geradores.push(`${p}: ${cmd}`);
  for (const [, arq] of cmd.matchAll(/node\s+(\S+\.mjs)/g)) {
    let fonte;
    try { fonte = lerFonte(arq); } catch { continue; }
    if (PADRAO.test(fonte)) comPadrao.push(`${p} (${arq})`);
    const linhas = fonte.split('\n');
    linhas.forEach((l, i) => {
      if (!/writeFileSync\(\s*['"`](tools|public|src|docs)\//.test(l)) return;
      const anterior = linhas.slice(0, i).reverse().find((x) => x.trim()) || '';
      if (!JSON_1.test(l) && !(JSON_1.test(anterior) && /\{\s*$/.test(anterior))) gravadores.push(`${arq}:${i + 1}`);
    });
  }
}

const varrer = (dir, out = []) => {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (n !== 'node_modules') varrer(p, out); } else if (/\.(mjs|js)$/.test(n)) out.push(relative(ROOT, p));
  }
  return out;
};
const arneses = [...varrer(join(ROOT, 'tools')), ...varrer(join(ROOT, 'scripts'))], comPadraoTotal = arneses.filter((f) => PADRAO.test(lerFonte(f)));
const copiam = arneses.filter((f) => /^tools\/eval\/(?!check-sem-escrita)/.test(f) && COPIA.test(lerFonte(f)));
const copiaNova = copiam.filter((f) => !COPIAM.includes(f)), copiaPaga = COPIAM.filter((f) => !copiam.includes(f));

const estado = () => execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: ROOT, encoding: 'utf8' });
const antes = estado();
const rodadas = SEM_BASE.map((f) => {
  const env = { ...process.env }; delete env.BASE;
  const r = spawnSync(process.execPath, [f], { cwd: ROOT, env, encoding: 'utf8', timeout: 60000 });
  return { f, ok: r.status !== 0 && /BASE ausente/.test(r.stderr || ''), status: r.status };
});
const mudou = estado() !== antes;

/* Um servidor que só entrega decalque, menos o que falta. O navegador é /usr/bin/false: chegar nele já responde. */
const nomes = nomesDoAcervo(), falta = nomes.find((nome) => !nome.startsWith('or-'));
let inteiro = false;
const servidor = http.createServer((req, res) => {
  const nome = decodeURIComponent(req.url.split('/').at(-1)), tem = nomes.includes(nome) && (inteiro || nome !== falta);
  res.writeHead(tem ? 200 : 404, { 'content-type': tem ? 'image/png' : 'text/plain' }).end();
});
await new Promise((pronto) => servidor.listen(0, '127.0.0.1', pronto));
const caixa = mkdtempSync(join(tmpdir(), 'cs5-')), acervo = [];
const roda = (arquivo) => new Promise((fim) => {
  const filho = spawn(process.execPath, [arquivo], { cwd: ROOT, timeout: 30000, env: { ...process.env, BASE: `http://127.0.0.1:${servidor.address().port}`, CHROME_BIN: '/usr/bin/false', EGO_TASK_SPACE: '' } });
  let saida = '';
  filho.stdout.on('data', (d) => { saida += d; }); filho.stderr.on('data', (d) => { saida += d; });
  filho.on('close', (status) => fim({ status, saida }));
});
for (const [arq, mutante] of [['graffiti-census', 'censo-sem-acervo'], ['graffiti-audit', 'audit-sem-acervo']]) {
  let arquivo = join(ROOT, `tools/eval/${arq}.mjs`);
  if (MUTANTE === mutante) {
    const fonte = readFileSync(arquivo, 'utf8'), semConferir = fonte.replace('await exigeAcervo(BASE);\n', '');
    if (semConferir === fonte) { console.error(`MUTANTE NAO APLICOU: ${mutante}`); process.exit(1); }
    arquivo = join(caixa, `${arq}.mjs`);
    writeFileSync(arquivo, semConferir.replace(/from '\.\//g, `from '${pathToFileURL(join(ROOT, 'tools/eval')).href}/`));
  }
  inteiro = false; const sem = await roda(arquivo);
  inteiro = true; const com = await roda(arquivo);
  acervo.push({ arq, ok: sem.status === 78 && sem.saida.includes(falta) && sem.saida.includes('bash scripts/fetch-decals.sh') && com.status !== 78 && /playwright/i.test(com.saida), sem: sem.status, com: com.status });
}
servidor.close(); rmSync(caixa, { recursive: true, force: true });

const res = [
  ['CS1', 'nenhum passo do portão roda gerador sem --check', geradores.length === 0,
    geradores.length ? `${geradores.join('; ')} — gerador reescreve a árvore a cada check; use o modo --check ou tire do portão` : `${passos.size} passos lidos`],
  ['CS2', 'nenhum passo do portão cai em localhost:8123, e o padrão não cresce', comPadrao.length === 0 && comPadraoTotal.length <= TETO,
    `${comPadrao.length ? `no portão: ${comPadrao.join(', ')} — exija BASE explícito; ` : ''}${comPadraoTotal.length} arnêses com padrão :8123 (teto ${TETO})`
      + (comPadraoTotal.length < TETO ? ` — baixe TETO para ${comPadraoTotal.length}` : '')],
  ['CS3', 'sem BASE os arnêses de grafite e gl-metrics param com "BASE ausente" sem escrever', rodadas.every((r) => r.ok) && !mudou,
    rodadas.map((r) => `${r.f.split('/').pop()}=${r.status}${r.ok ? '' : ' (sem a mensagem)'}`).join(', ') + (mudou ? ' — a árvore mudou' : '')],
  ['CS4', 'nenhum passo do portão grava arquivo versionado sem JSON=1', gravadores.length === 0,
    gravadores.length ? `${gravadores.join(', ')} — guarde a gravação com process.env.JSON === '1', como o graffiti-census` : 'só com JSON=1'],
  ['CS5', 'sem o acervo inteiro as réguas de grafite não medem e mandam baixar', acervo.every((r) => r.ok),
    acervo.map((r) => `${r.arq}: um a menos sai ${r.sem}, inteiro sai ${r.com}${r.ok ? '' : ' (esperado 78 com a ordem, e o navegador)'}`).join('; ')],
  ['CS6', 'nenhuma régua cria módulo temporário na árvore', copiaNova.length === 0 && copiaPaga.length === 0,
    copiaNova.length ? `${copiaNova.join(', ')} — carregue a fonte trocada com moduloMutado() de tools/eval/lib/codigo-do-jogo.mjs`
      : copiaPaga.length ? `${copiaPaga.join(', ')} não copia mais: tire de COPIAM` : `${COPIAM.length} copiam ferramenta, nenhuma o jogo`],
];
const falhou = res.some(([, , ok]) => !ok);
for (const [id, desc, ok, evid] of res) console.log(`${ok ? '✓' : '✗'} ${id}  ${desc} — ${evid}`);
if (MUTANTE) {
  console.log(falhou ? `✓ mutante ${MUTANTE} ficou vermelho em ${res.filter(([, , ok]) => !ok).map(([id]) => id).join(', ')}` : `✗ mutante ${MUTANTE} PASSOU — régua cega`);
  process.exit(falhou ? 0 : 1);
}
process.exit(falhou ? 1 : 0);
