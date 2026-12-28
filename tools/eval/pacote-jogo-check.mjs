#!/usr/bin/env node
/* A entrega do jogo tem identidade (docs/pacote-do-jogo.md).
   PAC1 o mesmo commit gera os mesmos bytes, em qualquer ordem de leitura.
   PAC2 um byte trocado em qualquer arquivo muda o manifesto e o lock acusa; repositório estranho também.
   PAC3 SIM_HASH velho no version.js não sai como pacote nem confere; o carimbado sai.
   PAC4 entra tudo que o jogo publica e o servidor simula; bancada fica fora.
   PAC5 catalogo.json é o que os módulos executados dizem.
   PAC6 os bytes são os do commit (fim de linha convertido reprova) e as duas versões são a mesma.
   PAC7 ensaio não confere, não grava lock e sai em outra pasta; manifesto novo não fica com lock velho.
   Uso: node tools/eval/pacote-jogo-check.mjs [--mutantes] */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CATALOGO, montaCatalogo, textoDoCatalogo } from '../../scripts/catalogo-jogo.mjs';

const GERADOR = 'scripts/pacote-jogo.mjs';
const ALVOS_DE_BYTE = ['public/js/game.js', 'tools/eval/harness.mjs', CATALOGO];
const { arvoreDoCommit } = await import('../../scripts/pacote-jogo.mjs');
const arvore = arvoreDoCommit();
const catalogoExecutado = textoDoCatalogo(await montaCatalogo());

function mede(P, { catalogo = readFileSync(CATALOGO, 'utf8'), caminhos = P.arquivosDoPacote(arvore) } = {}) {
  const falhas = [];
  const cobra = (clausula, ok, texto) => { if (!ok) falhas.push(`${clausula} ${texto}`); };
  // PAC1 e PAC2 não dependem do tamanho da lista: o código basta e poupa ler os modelos a cada mutante.
  const amostra = caminhos.filter((c) => /^(public\/(js|jogo)|tools)\//.test(c));
  const base = { versao: '0.0.0', commit: 'a'.repeat(40), simHash: 'b'.repeat(16), caminhos: amostra, ler: (c) => readFileSync(c) };
  const manifesto = P.montaManifesto(base);
  const lock = P.montaLock(manifesto, 'corosolto/client');

  cobra('PAC1', P.montaManifesto({ ...base, caminhos: [...amostra].reverse() }) === manifesto, 'a ordem de leitura mudou o manifesto');
  for (const alvo of ALVOS_DE_BYTE.filter((c) => amostra.includes(c))) {
    const trocado = readFileSync(alvo); trocado[trocado.length >> 1] ^= 1;
    const outro = P.montaLock(P.montaManifesto({ ...base, ler: (c) => (c === alvo ? trocado : readFileSync(c)) }), 'corosolto/client');
    cobra('PAC2', P.diferencasDoLock(lock, outro).some((d) => d.startsWith('manifesto')), `um byte trocado em ${alvo} passou`);
  }
  cobra('PAC2', P.diferencasDoLock(lock, lock).length === 0, 'o lock não confere com ele mesmo');
  cobra('PAC2', P.diferencasDoLock({ ...lock, repo: 'corosolto/game' }, lock).length === 0, 'o nome novo do repositório foi recusado');
  for (const repo of ['outro/repo', undefined]) cobra('PAC2', P.diferencasDoLock({ ...lock, repo }, lock).length === 1, `lock de ${repo} foi aceito`);
  const recusa = (...args) => { try { P.decide(...args); return false; } catch { return true; } };
  const versionJs = (hash) => `export const VERSION = '0.0.0';\nexport const SIM_HASH = '${hash}';\n`;
  cobra('PAC3', P.erroDeSimHash('novo', versionJs('velho')) !== '', 'SIM_HASH velho foi aceito');
  cobra('PAC3', P.erroDeSimHash('novo', versionJs('novo')) === '', 'SIM_HASH certo foi recusado');

  cobra('PAC3', recusa([], 'hash velho') && recusa(['--confere=x'], 'hash velho'), 'pacote ou conferência aceitou SIM_HASH velho');

  const leitor = (trocado) => {
    const l = P.leitorDoCommit(arvore, (c) => (c === trocado ? Buffer.from(readFileSync(c, 'utf8').replace(/\r?\n/g, '\r\n')) : readFileSync(c)));
    ['public/robots.txt', 'public/js/game.js', 'package.json'].forEach(l.ler);
    return l.diferentes.join();
  };
  cobra('PAC6', leitor('public/js/game.js') === 'public/js/game.js', 'fim de linha convertido passou como byte do commit');
  cobra('PAC6', P.erroDeVersao('0.0.1', versionJs('x')) !== '', 'package.json e version.js com versões diferentes passaram');
  cobra('PAC6', P.erroDeVersao('0.0.0', versionJs('x')) === '', 'versões iguais foram recusadas');

  cobra('PAC7', recusa(['--ensaio', '--confere=x'], ''), 'ensaio conferiu um lock');
  cobra('PAC7', recusa(['--confere'], ''), 'opção desconhecida gerou pacote calada');
  const ensaio = P.decide(['--ensaio'], ''), oficial = P.decide([], '');
  cobra('PAC7', !ensaio.comLock && oficial.comLock, 'ensaio com hash em dia gravaria lock');
  cobra('PAC7', ensaio.saida !== oficial.saida, 'ensaio grava por cima do pacote');
  const pasta = mkdtempSync(path.join(tmpdir(), 'pacote-jogo-'));
  try {
    P.grava(pasta, manifesto, '{}', lock);
    cobra('PAC7', existsSync(path.join(pasta, 'jogo.lock.json')), 'o pacote saiu sem lock');
    P.grava(pasta, manifesto, '{}', null);
    cobra('PAC7', !existsSync(path.join(pasta, 'jogo.lock.json')), 'manifesto novo ficou com lock velho');
  } finally { rmSync(pasta, { recursive: true, force: true }); }

  const tem = new Set(caminhos);
  const fora = [...arvore.keys()].filter((c) => c.startsWith('public/') && !tem.has(c));
  const estranhos = fora.filter((c) => !/^public\/[\w-]+\.html$|^public\/img\/reticle-pu\.png$/.test(c));
  cobra('PAC4', estranhos.length === 0, `ficou fora do pacote: ${estranhos.slice(0, 5).join(', ')}`);
  for (const c of ['public/dev.html', 'public/eval.html']) cobra('PAC4', !tem.has(c), `bancada ${c} entrou no pacote`);
  for (const c of [CATALOGO, 'public/js/game.js', 'tools/eval/harness.mjs']) cobra('PAC4', tem.has(c), `${c} não entrou`);
  cobra('PAC5', catalogo === catalogoExecutado, `${CATALOGO} desatualizado: rode npm run gen:catalogo`);
  return { falhas, caminhos };
}

const são = await import('../../scripts/pacote-jogo.mjs');
const { falhas, caminhos } = mede(são);

if (process.argv.includes('--mutantes')) {
  const fonte = readFileSync(GERADOR, 'utf8');
  const MUTANTES = {
    'ordem de leitura vaza': ['PAC1', '[...caminhos].sort()', '[...caminhos]'],
    'manifesto sem conteúdo': ['PAC2', 'sha256: sha256(dados)', 'sha256: sha256(caminho)'],
    'lock não olha o manifesto': ['PAC2', 'lock[campo] !== atual[campo])', "campo !== 'manifesto' && lock[campo] !== atual[campo])"],
    'lock de qualquer repositório': ['PAC2', '!REPOS.includes(lock.repo)', 'false'],
    'conferência com hash velho': ['PAC3', 'erroDeHash && !ensaio', 'erroDeHash && !ensaio && !confere'],
    'SIM_HASH velho passa': ['PAC3', 'gravado === calculado', 'gravado'],
    'servidor sem harness': ['PAC4', "...simHash('--list').split('\\n'),", ''],
    'bancada publicada': ['PAC4', '&& !ehBancada(c)', ''],
    'pasta inteira fora': ['PAC4', '&& !ehBancada(c)', "&& !ehBancada(c) && !c.startsWith('public/fonts/')"],
    'bytes do disco': ['PAC6', 'blob !== arvore.get(caminho)', 'false'],
    'versões soltas': ['PAC6', 'noJogo === versao', 'noJogo'],
    'ensaio confere': ['PAC7', 'ensaio && confere', 'false'],
    'ensaio com lock': ['PAC7', 'comLock: !ensaio', 'comLock: !erroDeHash'],
    'ensaio na pasta do pacote': ['PAC7', "'dist/jogo-ensaio'", "'dist/jogo'"],
    'lock velho sobrevive': ['PAC7', "rmSync(path.join(saida, 'jogo.lock.json'), { force: true });", ''],
  };
  for (const [nome, [clausula, de, para]] of Object.entries(MUTANTES)) {
    if (!fonte.includes(de)) { falhas.push(`mutante "${nome}" não aplicou`); continue; }
    const arquivo = `scripts/.pacote-mutante-${process.pid}-${nome.replace(/\W+/g, '-')}.mjs`;
    writeFileSync(arquivo, fonte.replace(de, para));
    try {
      const acesas = mede(await import(`../../${arquivo}`), clausula === 'PAC4' ? {} : { caminhos }).falhas;
      if (acesas.some((f) => f.startsWith(clausula))) console.log(`  mutante "${nome}": ${clausula} acendeu`);
      else falhas.push(`mutante "${nome}" não acendeu ${clausula}: régua cega`);
    } finally { rmSync(arquivo, { force: true }); }
  }
  const velho = mede(são, { caminhos, catalogo: catalogoExecutado.replace('"dano":400', '"dano":401') });
  if (velho.falhas.some((f) => f.startsWith('PAC5'))) console.log('  mutante "catálogo velho": PAC5 acendeu');
  else falhas.push('mutante "catálogo velho" não acendeu PAC5: régua cega');
}
for (const falha of falhas) console.log(`  \x1b[31m✗\x1b[0m ${falha}`);
if (!falhas.length) console.log(`  \x1b[32m✓\x1b[0m pacote do jogo: ${caminhos.length} arquivos com SHA-256, catálogo em dia`);
process.exit(falhas.length ? 1 : 0);
