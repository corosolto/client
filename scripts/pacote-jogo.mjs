/* Dá identidade à entrega do jogo: jogo.json lista cada arquivo com bytes e SHA-256.
   O mesmo commit gera sempre os mesmos bytes, então quem consome não precisa baixar o jogo.json:
   traz o commit, roda --confere e compara. Formato: docs/pacote-do-jogo.md.

     node scripts/pacote-jogo.mjs [--saida=dist/jogo]       jogo.json, catalogo.json e jogo.lock.json
     node scripts/pacote-jogo.mjs --confere=<lock>          sai 1 se esta árvore não é a do lock
     node scripts/pacote-jogo.mjs --ensaio                  aceita SIM_HASH velho; não grava lock */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOGO } from './catalogo-jogo.mjs';
import { ALVOS } from './prune-dist.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const sha256 = (dados) => createHash('sha256').update(dados).digest('hex');
const git = (...args) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 << 20 });
const simHash = (...args) => execFileSync(process.execPath, [path.join(RAIZ, 'scripts/sim-hash.mjs'), ...args], { cwd: RAIZ, encoding: 'utf8' }).trim();

const BANCADAS = new Set(ALVOS.filter((a) => a.startsWith('dist/client/')).map((a) => a.replace('dist/client/', 'public/')));

/* O que entra: tudo que o git guarda em public/, menos bancada, mais o que o servidor simula fora dele. */
export const arquivosDoPacote = () => [...new Set([
  ...git('ls-files', '-z', '--', 'public').split('\0').filter((c) => c && !BANCADAS.has(c)),
  ...simHash('--list').split('\n'),
])].sort();

export function montaManifesto({ versao, commit, simHash: hash, caminhos, ler = (c) => readFileSync(path.join(RAIZ, c)) }) {
  const arquivos = [...caminhos].sort().map((caminho) => {
    const dados = ler(caminho);
    return { caminho, bytes: dados.length, sha256: sha256(dados) };
  });
  return `${JSON.stringify({ contrato: 1, versao, commit, simHash: hash, arquivos }, null, 1)}\n`;
}

/* O navegador anuncia o SIM_HASH de version.js: se ele não for o da árvore, o servidor aceita ou recusa errado. */
export function erroDeSimHash(calculado, versionJs) {
  const gravado = versionJs.match(/^export const SIM_HASH = '([^']*)';$/m)?.[1];
  return gravado === calculado ? '' : `SIM_HASH de public/js/version.js é ${gravado}, o da árvore é ${calculado}. Só commit de release sai como pacote`;
}

export const montaLock = (manifesto, repo) => {
  const { commit, versao, simHash: hash } = JSON.parse(manifesto);
  return { repo, commit, versao, simHash: hash, manifesto: sha256(manifesto) };
};
export const diferencasDoLock = (lock, atual) => Object.keys(atual)
  .filter((campo) => campo !== 'repo' && lock[campo] !== atual[campo])
  .map((campo) => `${campo}: o lock tem ${lock[campo]}, esta árvore tem ${atual[campo]}`);

function principal() {
  const opcao = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
  const ensaio = process.argv.includes('--ensaio');
  const pkg = JSON.parse(readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
  const caminhos = arquivosDoPacote();
  const sujos = git('status', '--porcelain', '--', 'public', ...caminhos.filter((c) => !c.startsWith('public/'))).trim();
  if (sujos) throw new Error(`há mudança sem commit no que vai no pacote:\n${sujos}`);
  const hash = simHash();
  const erro = erroDeSimHash(hash, readFileSync(path.join(RAIZ, 'public/js/version.js'), 'utf8'));
  if (erro && !ensaio) throw new Error(erro);

  const manifesto = montaManifesto({ versao: pkg.version, commit: git('rev-parse', 'HEAD').trim(), simHash: hash, caminhos });
  const lock = montaLock(manifesto, pkg.repository.url.match(/github\.com\/(.+?)(?:\.git)?$/)[1]);
  const { arquivos } = JSON.parse(manifesto);
  const resumo = `${lock.versao} · ${lock.commit.slice(0, 9)} · simulação ${hash} · ${arquivos.length} arquivos, ${(arquivos.reduce((s, a) => s + a.bytes, 0) / 1048576).toFixed(1)} MB · manifesto ${lock.manifesto.slice(0, 12)}`;

  const confere = opcao('confere');
  if (confere) {
    const diferencas = diferencasDoLock(JSON.parse(readFileSync(confere, 'utf8')), lock);
    if (diferencas.length) throw new Error(`esta árvore não é a do lock:\n${diferencas.join('\n')}`);
    console.log(`confere: ${resumo}`);
    return;
  }
  const saida = path.resolve(opcao('saida') || path.join(RAIZ, 'dist/jogo'));
  mkdirSync(saida, { recursive: true });
  writeFileSync(path.join(saida, 'jogo.json'), manifesto);
  copyFileSync(path.join(RAIZ, CATALOGO), path.join(saida, 'catalogo.json'));
  if (!erro) writeFileSync(path.join(saida, 'jogo.lock.json'), `${JSON.stringify(lock, null, 2)}\n`);
  console.log(`${erro ? `ENSAIO, sem lock (${erro})\n` : ''}${resumo}\n${saida}`);
}

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  try { principal(); } catch (e) { console.error(`pacote-jogo: ${e.message}`); process.exit(1); }
}
