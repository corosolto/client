#!/usr/bin/env node
/* A entrega do jogo tem identidade (docs/pacote-do-jogo.md).
   PAC1 o mesmo commit gera os mesmos bytes, em qualquer ordem de leitura.
   PAC2 um byte trocado em qualquer arquivo muda o manifesto e o lock acusa.
   PAC3 SIM_HASH velho no version.js não sai como pacote; o carimbado sai.
   PAC4 entra tudo que o jogo publica e o servidor simula; bancada fica fora.
   PAC5 catalogo.json é o que os módulos executados dizem.
   Uso: node tools/eval/pacote-jogo-check.mjs [--mutantes] */
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { CATALOGO, montaCatalogo, textoDoCatalogo } from '../../scripts/catalogo-jogo.mjs';

const GERADOR = 'scripts/pacote-jogo.mjs';
const rastreados = execFileSync('git', ['ls-files', '-z', '--', 'public'], { encoding: 'utf8', maxBuffer: 64 << 20 }).split('\0').filter(Boolean);
const ALVOS_DE_BYTE = ['public/js/game.js', 'tools/eval/harness.mjs', CATALOGO];
const catalogoExecutado = textoDoCatalogo(await montaCatalogo());

function mede(P, { catalogo = readFileSync(CATALOGO, 'utf8'), caminhos = P.arquivosDoPacote() } = {}) {
  const falhas = [];
  const cobra = (clausula, ok, texto) => { if (!ok) falhas.push(`${clausula} ${texto}`); };
  // PAC1 e PAC2 não dependem do tamanho da lista: o código basta e poupa ler os modelos a cada mutante.
  const amostra = caminhos.filter((c) => /^(public\/(js|jogo)|tools)\//.test(c));
  const base = { versao: '0.0.0', commit: 'a'.repeat(40), simHash: 'b'.repeat(16), caminhos: amostra };
  const manifesto = P.montaManifesto(base);
  const lock = P.montaLock(manifesto, 'dono/jogo');

  cobra('PAC1', P.montaManifesto({ ...base, caminhos: [...amostra].reverse() }) === manifesto, 'a ordem de leitura mudou o manifesto');
  for (const alvo of ALVOS_DE_BYTE.filter((c) => amostra.includes(c))) {
    const trocado = readFileSync(alvo); trocado[trocado.length >> 1] ^= 1;
    const outro = P.montaLock(P.montaManifesto({ ...base, ler: (c) => (c === alvo ? trocado : readFileSync(c)) }), 'dono/jogo');
    cobra('PAC2', P.diferencasDoLock(lock, outro).some((d) => d.startsWith('manifesto')), `um byte trocado em ${alvo} passou`);
  }
  cobra('PAC2', P.diferencasDoLock(lock, lock).length === 0, 'o lock não confere com ele mesmo');
  const versionJs = (hash) => `export const VERSION = '0.0.0';\nexport const SIM_HASH = '${hash}';\n`;
  cobra('PAC3', P.erroDeSimHash('novo', versionJs('velho')) !== '', 'SIM_HASH velho foi aceito');
  cobra('PAC3', P.erroDeSimHash('novo', versionJs('novo')) === '', 'SIM_HASH certo foi recusado');

  const tem = new Set(caminhos);
  const bancadas = rastreados.filter((c) => !tem.has(c));
  cobra('PAC4', bancadas.length <= 3 && bancadas.every((c) => /dev\.html$|ui-v3-kit\.html$|reticle-pu\.png$/.test(c)), `ficou fora do pacote: ${bancadas.slice(0, 5).join(', ')}`);
  cobra('PAC4', !tem.has('public/dev.html'), 'bancada local entrou no pacote');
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
    'lock não olha o manifesto': ['PAC2', "campo !== 'repo' &&", "campo !== 'repo' && campo !== 'manifesto' &&"],
    'SIM_HASH velho passa': ['PAC3', 'gravado === calculado', 'gravado'],
    'servidor sem harness': ['PAC4', "...simHash('--list').split('\\n'),", ''],
    'bancada publicada': ['PAC4', '&& !BANCADAS.has(c)', ''],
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
