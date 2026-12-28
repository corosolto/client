/* Dá identidade à entrega do jogo: jogo.json lista cada arquivo com bytes e SHA-256.
   O mesmo commit gera sempre os mesmos bytes, então quem consome não precisa baixar o jogo.json:
   traz o commit, roda --confere e compara. Formato: docs/pacote-do-jogo.md.

     node scripts/pacote-jogo.mjs [--saida=dist/jogo]       jogo.json, catalogo.json e jogo.lock.json
     node scripts/pacote-jogo.mjs --confere=<lock>          sai 1 se esta árvore não é a do lock
     node scripts/pacote-jogo.mjs --ensaio                  aceita SIM_HASH velho; grava em dist/jogo-ensaio, sem lock */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOGO } from './catalogo-jogo.mjs';
import { ALVOS } from './prune-dist.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const sha256 = (dados) => createHash('sha256').update(dados).digest('hex');
const git = (...args) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 << 20 });
const simHash = (...args) => execFileSync(process.execPath, [path.join(RAIZ, 'scripts/sim-hash.mjs'), ...args], { cwd: RAIZ, encoding: 'utf8' }).trim();

/* O repositório muda de nome na separação do site: o mesmo commit vale pelos dois. */
const REPOS = ['corosolto/client', 'corosolto/game'];

/* Página solta na raiz de public/ é bancada: o site abre por src/ e o jogo sozinho por public/jogo/. */
const PODADOS = new Set(ALVOS.filter((a) => a.startsWith('dist/client/')).map((a) => a.replace('dist/client/', 'public/')));
export const ehBancada = (caminho) => PODADOS.has(caminho) || /^public\/[^/]+\.html$/.test(caminho);

export const arvoreDoCommit = () => new Map(git('ls-tree', '-r', '-z', 'HEAD').split('\0').filter(Boolean)
  .map((linha) => { const [dados, caminho] = linha.split('\t'); return [caminho, dados.split(' ')[2]]; }));

/* O que entra: tudo que o commit guarda em public/, menos bancada, mais o que o servidor simula fora dele. */
export const arquivosDoPacote = (arvore = arvoreDoCommit()) => [...new Set([
  ...[...arvore.keys()].filter((c) => c.startsWith('public/') && !ehBancada(c)),
  ...simHash('--list').split('\n'),
])].sort();

/* Compara com o blob, e não com git status: checkout que troca fim de linha aparece limpo no status. */
export function leitorDoCommit(arvore, ler = (c) => readFileSync(path.join(RAIZ, c))) {
  const diferentes = [];
  return { diferentes, ler: (caminho) => {
    const dados = ler(caminho);
    const blob = createHash('sha1').update(`blob ${dados.length}\0`).update(dados).digest('hex');
    if (blob !== arvore.get(caminho)) diferentes.push(caminho);
    return dados;
  } };
}

export function montaManifesto({ versao, commit, simHash: hash, caminhos, ler }) {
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

export function erroDeVersao(versao, versionJs) {
  const noJogo = versionJs.match(/^export const VERSION = '([^']*)';$/m)?.[1];
  return noJogo === versao ? '' : `package.json diz ${versao} e public/js/version.js diz ${noJogo}`;
}

export const montaLock = (manifesto, repo) => {
  const { commit, versao, simHash: hash } = JSON.parse(manifesto);
  return { repo, commit, versao, simHash: hash, manifesto: sha256(manifesto) };
};
export const diferencasDoLock = (lock, atual) => Object.keys(atual)
  .filter((campo) => (campo === 'repo' ? !REPOS.includes(lock.repo) : lock[campo] !== atual[campo]))
  .map((campo) => `${campo}: o lock tem ${lock[campo]}, esta árvore tem ${atual[campo]}`);

export function decide(args, erroDeHash) {
  const estranho = args.find((a) => !/^--(ensaio|saida=.+|confere=.+)$/.test(a));
  if (estranho) throw new Error(`não conheço a opção ${estranho}`);
  const opcao = (nome) => args.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
  const ensaio = args.includes('--ensaio'), confere = opcao('confere');
  if (ensaio && confere) throw new Error('ensaio não confere lock: rode --confere sem --ensaio');
  if (erroDeHash && !ensaio) throw new Error(erroDeHash);
  return { confere, comLock: !ensaio, saida: path.resolve(opcao('saida') || path.join(RAIZ, ensaio ? 'dist/jogo-ensaio' : 'dist/jogo')) };
}

/* O lock velho sai antes de tudo e o novo entra por último: parar no meio nunca deixa par trocado. */
export function grava(saida, manifesto, catalogo, lock) {
  mkdirSync(saida, { recursive: true });
  rmSync(path.join(saida, 'jogo.lock.json'), { force: true });
  writeFileSync(path.join(saida, 'jogo.json'), manifesto);
  writeFileSync(path.join(saida, 'catalogo.json'), catalogo);
  if (lock) writeFileSync(path.join(saida, 'jogo.lock.json'), `${JSON.stringify(lock, null, 2)}\n`);
}

function principal() {
  const arvore = arvoreDoCommit();
  const { ler, diferentes } = leitorDoCommit(arvore);
  const cobraBytes = () => {
    if (diferentes.length) throw new Error(`${diferentes.length} arquivo(s) não têm os bytes do commit. É mudança sem commit ou checkout que troca fim de linha (core.autocrlf):\n${diferentes.slice(0, 10).join('\n')}`);
  };
  // Antes do hash: com fim de linha trocado ele também muda, e o erro culparia o release.
  for (const caminho of simHash('--list').split('\n')) ler(caminho);
  const versionJs = String(ler('public/js/version.js'));
  const pkg = JSON.parse(ler('package.json'));
  cobraBytes();
  const hash = simHash();
  const { confere, comLock, saida } = decide(process.argv.slice(2), erroDeSimHash(hash, versionJs));
  const soltos = git('ls-files', '--others', '--exclude-standard', '--', 'public').trim();
  if (soltos) throw new Error(`há arquivo fora do git em public/:\n${soltos}`);

  const erro = erroDeVersao(pkg.version, versionJs);
  if (erro) throw new Error(erro);
  const manifesto = montaManifesto({ versao: pkg.version, commit: git('rev-parse', 'HEAD').trim(), simHash: hash, caminhos: arquivosDoPacote(arvore), ler });
  cobraBytes();
  const lock = montaLock(manifesto, pkg.repository.url.match(/github\.com\/(.+?)(?:\.git)?$/)[1]);
  const { arquivos } = JSON.parse(manifesto);
  const resumo = `${lock.versao} · ${lock.commit.slice(0, 9)} · simulação ${hash} · ${arquivos.length} arquivos, ${(arquivos.reduce((s, a) => s + a.bytes, 0) / 1048576).toFixed(1)} MB · manifesto ${lock.manifesto.slice(0, 12)}`;

  if (confere) {
    const diferencas = diferencasDoLock(JSON.parse(readFileSync(confere, 'utf8')), lock);
    if (diferencas.length) throw new Error(`esta árvore não é a do lock:\n${diferencas.join('\n')}`);
    console.log(`confere: ${resumo}`);
    return;
  }
  grava(saida, manifesto, ler(CATALOGO), comLock && lock);
  console.log(`${comLock ? '' : 'ENSAIO, sem lock\n'}${resumo}\n${saida}`);
}

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  try { principal(); } catch (e) { console.error(`pacote-jogo: ${e.message}`); process.exit(1); }
}
