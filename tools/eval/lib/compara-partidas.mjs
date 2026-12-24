/* Joga as MESMAS partidas semeadas em duas árvores do jogo e diz se o resultado é idêntico,
   e que linhas mudadas, tiradas ou postas, não rodaram inteiras (essas ficam idênticas de graça). */
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tokenizer } from 'acorn';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ = path.resolve(AQUI, '../../..');
export const PARTES_DA_ARVORE = Object.freeze(['public/js', 'public/vendor', 'tools/eval/harness.mjs', 'tools/eval/three-node.mjs', 'tools/eval/lib']);
const INSTRUMENTO = ['partida.mjs', 'partida-arvore.mjs', 'tela.mjs', 'toque.mjs'];

/* As duas árvores são medidas com o mesmo instrumento, ainda que a base não o tenha. */
export function instalaInstrumento(arvore) {
  const lib = path.join(arvore, 'tools/eval/lib');
  mkdirSync(lib, { recursive: true });
  for (const arquivo of INSTRUMENTO) cpSync(path.join(AQUI, arquivo), path.join(lib, arquivo));
  const pacotes = path.join(arvore, 'node_modules');   // o toque.mjs usa o linkedom
  if (!existsSync(pacotes)) symlinkSync(path.join(RAIZ, 'node_modules'), pacotes);
}

export function copiaArvore(destino, origem = RAIZ) {
  for (const parte of PARTES_DA_ARVORE) cpSync(path.join(origem, parte), path.join(destino, parte), { recursive: true });
  instalaInstrumento(destino);
}

function joga(arvore, pedido, pasta) {
  mkdirSync(pasta, { recursive: true });
  const saida = path.join(pasta, 'partidas.json');
  const env = { ...process.env, NODE_V8_COVERAGE: path.join(pasta, 'cobertura') };
  return new Promise((resolve, reject) => {
    const filho = spawn(process.execPath, [path.join(arvore, 'tools/eval/lib/partida-arvore.mjs'), JSON.stringify({ ...pedido, saida })],
      { cwd: arvore, env, stdio: ['ignore', 'ignore', 'pipe'] });
    let erro = '';
    filho.stderr.on('data', (dado) => { erro += dado; });
    filho.on('error', reject);
    filho.on('close', (codigo) => {
      if (codigo !== 0 || !existsSync(saida)) return reject(new Error(`a partida não rodou em ${arvore} (saída ${codigo}):\n${erro.slice(-2000)}`));
      return resolve(JSON.parse(readFileSync(saida, 'utf8')));
    });
  });
}

/* Linhas que o diff tirou da base e pôs no lado novo: { antes: { 'js/game.js': [12, …] }, depois: { … } }. */
export function linhasMudadas(antes, depois) {
  const mudadas = { antes: {}, depois: {} };
  for (const parte of ['public/js', 'public/vendor']) {
    const r = spawnSync('git', ['diff', '--no-index', '--no-color', '--no-ext-diff', '--no-renames', '-U0', path.join(antes, parte), path.join(depois, parte)],
      { encoding: 'utf8', maxBuffer: 1 << 28 });
    if (r.status > 1 || r.error) throw new Error(`git diff --no-index falhou: ${r.stderr || r.error}`);
    const atual = { antes: null, depois: null };
    for (const linha of r.stdout.split('\n')) {
      const lado = linha.startsWith('--- ') ? 'antes' : linha.startsWith('+++ ') ? 'depois' : null;
      if (lado) {
        const nome = linha.split('/public/').pop();
        atual[lado] = linha.includes('/public/') && /\.m?js$/.test(nome) ? (mudadas[lado][nome] = []) : null;
      } else if (linha.startsWith('@@')) {
        for (const [qual, sinal] of [['antes', '-'], ['depois', '\\+']]) {
          const [, inicio, total = '1'] = new RegExp(`${sinal}(\\d+)(?:,(\\d+))?`).exec(linha);
          for (let n = 0; n < Number(total); n += 1) atual[qual]?.push(Number(inicio) + n);
        }
      }
    }
  }
  return mudadas;
}

/* Quantas vezes o V8 passou por cada posição. A faixa de dentro vale mais que a de fora. */
function vezesPorPosicao(fonte, funcoes) {
  const vezes = new Uint32Array(fonte.length);
  const faixas = funcoes.flatMap((f) => f.ranges).sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);
  for (const { startOffset, endOffset, count } of faixas) vezes.fill(count, startOffset, endOffset);
  return vezes;
}

/* Uma linha só conta como jogada se TODO o código dela rodou: `if (x) { … }` numa linha só
   passa pelo `if` sem entrar no corpo. Pontuação e comentário não são código. */
export function linhasParadas(arvore, mudadas, pastaCobertura) {
  const relatorios = existsSync(pastaCobertura) ? readdirSync(pastaCobertura).filter((f) => f.endsWith('.json')) : [];
  if (!relatorios.length) throw new Error('o node não gravou cobertura: sem ela não dá para saber se a mudança rodou');
  const scripts = relatorios.flatMap((f) => JSON.parse(readFileSync(path.join(pastaCobertura, f), 'utf8')).result);
  const paradas = [];
  for (const [nome, linhas] of Object.entries(mudadas)) {
    if (!linhas.length) continue;
    const arquivo = path.join(arvore, 'public', nome);
    const fonte = readFileSync(arquivo, 'utf8');
    const url = pathToFileURL(realpathSync(arquivo)).href;   // o V8 grava o caminho real; /tmp no Mac é symlink
    const passagens = scripts.filter((script) => script.url === url).map((script) => vezesPorPosicao(fonte, script.functions));
    const procuradas = new Set(linhas);
    const semRodar = new Set();
    for (const { type, start, loc } of tokenizer(fonte, { ecmaVersion: 'latest', sourceType: 'module', locations: true })) {
      if (!(type.label === 'name' || type.keyword || ['num', 'string', 'regexp', 'template'].includes(type.label))) continue;
      for (let n = loc.start.line; n <= loc.end.line; n += 1) {
        if (procuradas.has(n) && !passagens.some((vezes) => vezes[start] > 0)) semRodar.add(n);
      }
    }
    const textos = fonte.split('\n');
    for (const n of linhas) if (semRodar.has(n)) paradas.push({ arquivo: `public/${nome}`, linha: n, texto: textos[n - 1].trim().slice(0, 100) });
  }
  return paradas;
}

/* Sem `sorteio` no Game, cada partida da base é outra: diferença ali não acusa ninguém. */
export function veredito(antes, depois) {
  if (!antes.sorteios) return 'base-sem-sorteio';
  if (antes.hash !== depois.hash) return 'partida-mudou';
  if (antes.hashTela !== depois.hashTela) return 'tela-mudou';
  return antes.abates ? 'identica' : 'sem-abate';
}

export async function comparaPartidas({ antes, depois, cenarios, segundos, sementes, pasta }) {
  const pedido = { cenarios, segundos, sementes };
  // Espera as duas: quem chama apaga a pasta, e a que sobrou ainda estaria gravando nela.
  const [a, b] = (await Promise.allSettled([
    joga(antes, pedido, path.join(pasta, 'antes')),
    joga(depois, pedido, path.join(pasta, 'depois')),
  ])).map((jogada) => { if (jogada.status === 'rejected') throw jogada.reason; return jogada.value; });
  const mudadas = linhasMudadas(antes, depois);
  const paradas = [
    ...linhasParadas(antes, mudadas.antes, path.join(pasta, 'antes/cobertura')).map((p) => ({ ...p, lado: 'antes' })),
    ...linhasParadas(depois, mudadas.depois, path.join(pasta, 'depois/cobertura')).map((p) => ({ ...p, lado: 'depois' })),
  ];
  for (const lado of ['antes', 'depois']) rmSync(path.join(pasta, lado, 'cobertura'), { recursive: true, force: true });
  return { pares: a.map((antesDele, i) => ({ nome: antesDele.nome, antes: antesDele, depois: b[i] })), mudadas, paradas };
}
