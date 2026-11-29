#!/usr/bin/env node
/* ============================================================================
   lab-publico-check.mjs: NADA DE LABORATÓRIO EM public/js
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   public/ é servido inteiro: qualquer navegador importa /js/<arquivo>.js. A
   bancada de captura HD (hd_lab.js) ficou ali e o revisor do lote #1476 mostrou
   que `(await import('/js/hd_lab.js')).liga()` punha HP 1e9 e teleportava bots.
   Gate no cliente não é gate; ferramenta de desenvolvimento mora fora de public/.

   LP1 · arquivo de public/js com marca de laboratório (nome com lab, debug,
         cheat ou dev; ou cabeçalho "só desenvolvimento" / "não entra em commit
         de produto") fora da allowlist PRODUTO.
   LP2 · arquivo de public/js fora do grafo de imports que parte das páginas
         (src/ e HTML de public/) e que escreve estado de jogo (hp, pos de entidade por método, eixo ou
         atribuição, __game, __escada).
   LP3 · entrada da allowlist que sumiu, perdeu a marca ou saiu do grafo de
         imports: a justificativa não vale mais. Menção em comentário ou
         string não é import.

   Uso: node tools/eval/lab-publico-check.mjs
        node tools/eval/lab-publico-check.mjs --mutante=hd-lab|orfao-hp|orfao-pos|orfao-citado|orfao-em-par|allowlist-orfa|allowlist-comentada
          (o mutante sai 0 quando a cláusula esperada reprova)
   ============================================================================ */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/* Marcado e legítimo: precisa de motivo, e LP3 confere que o jogo ainda o importa. */
export const PRODUTO = {
  'public/js/vmlab.js': 'tabela de poses do modo ?vmlab=1, importada por game.js; só dados, coberta por eval:vmlabhud',
  'public/js/passe-debug.js': 'predicado de QA lido por main.js; só lê location, não escreve estado; coberto por eval:passe-debug',
};

/* Substring, como o pedido (*lab*, *debug*, *cheat*, *dev*); `label` e `device` não são marca.
 * Medido nos 263 módulos de 28/11/2026: só clan-label.js colidia. */
const NOME_LAB = /lab(?!el)|debug|cheat|dev(?!ice)/i;
const CABECALHO_LAB = /só desenvolvimento|não entra em commit de produto|development only|dev[- ]only/i;
const ESCRITA_DE_ESTADO = [
  /\.hp\s*=(?!=)/, /window\.__game\b/, /window\.__escada\b/,
  /\bpos\.(?:set\w*|copy|add\w*|sub\w*|lerp\w*|multiply\w*|apply\w*)\s*\(/,
  /\bpos\.[xyz]\s*(?:[-+*/%]|\*\*)?=(?!=)/, /\bpos\.[xyz]\s*(?:\+\+|--)/,
  /\.pos\s*=(?![=>])/,
];

function arquivos(dir, extensoes, saida = []) {
  let entradas;
  try { entradas = readdirSync(path.join(RAIZ, dir), { withFileTypes: true }); } catch { return saida; }
  for (const e of entradas) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) { if (e.name !== 'vendor' && e.name !== 'node_modules') arquivos(rel, extensoes, saida); }
    else if (extensoes.some((x) => e.name.endsWith(x))) saida.push(rel);
  }
  return saida;
}

export function carregar() {
  const fontes = new Map();
  for (const rel of [
    ...arquivos('public', ['.js', '.mjs', '.html']),
    ...arquivos('src', ['.astro', '.ts', '.js', '.mjs']),
  ]) fontes.set(rel, readFileSync(path.join(RAIZ, rel), 'utf8'));
  return fontes;
}

const marcado = (rel, texto) => NOME_LAB.test(path.basename(rel, path.extname(rel)))
  || CABECALHO_LAB.test(texto.split('\n').slice(0, 5).join('\n'));

const semComentario = (texto) => texto
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[\s;{}(),])\/\/[^\n]*/g, '$1')
  .replace(/<!--[\s\S]*?-->/g, '');

const REFERENCIAS = [
  /\b(?:import|export)\b[^'"`;]*?\bfrom\s*(['"`])([^'"`\n]+)\1/g,
  /\bimport\s*(['"`])([^'"`\n]+)\1/g,
  /\bimport\s*\(\s*(['"`])([^'"`\n]+)\1/g,
  /\bnew\s+(?:URL|Worker|SharedWorker)\s*\(\s*(['"`])([^'"`\n]+)\1/g,
  /\bsrc\s*=\s*\{?\s*(['"`])([^'"`\n]+)\1/g,
];

/* main.js carrega os mapas HD por tabela (`['./map_sertao_hd.js', ...]` + import(variável)). Um literal
 * só vale como import se for um especificador inteiro (./x.js, ../x.js, /js/x.js) num módulo que
 * tem import() não literal; nome solto em string ou comentário nunca vale. */
const IMPORT_INDIRETO = /\bimport\s*\(\s*[^'"`\s)]/;
const ESPECIFICADOR_LITERAL = /(['"`])((?:\.{1,2}\/|\/js\/)[\w./-]+\.m?js)\1/g;

/* Só import, export-from, import(), new URL/Worker e <script src> contam. Um trecho `${...}`
 * vira curinga dentro do nome: é assim que o jogo carrega mapas e personagens por id. */
function alvos(rel, texto, modulos) {
  const achados = new Set();
  const limpo = semComentario(texto);
  for (const padrao of REFERENCIAS) {
    for (const [, , bruto] of limpo.matchAll(padrao)) {
      const spec = bruto.split('?')[0].split('#')[0];
      let caminho;
      if (spec.startsWith('/')) caminho = `public${spec}`;
      else if (spec.startsWith('.') && rel.startsWith('public/')) caminho = path.posix.join(path.posix.dirname(rel), spec);
      else continue;
      if (!caminho.includes('${')) { if (modulos.has(caminho)) achados.add(caminho); continue; }
      const forma = new RegExp(`^${caminho.split(/\$\{[^}]*\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]+')}$`);
      for (const modulo of modulos) if (forma.test(modulo)) achados.add(modulo);
    }
  }
  if (IMPORT_INDIRETO.test(limpo)) {
    for (const [, , spec] of limpo.matchAll(ESPECIFICADOR_LITERAL)) {
      const caminho = spec.startsWith('/') ? `public${spec}` : path.posix.join(path.posix.dirname(rel), spec);
      if (rel.startsWith('public/') && modulos.has(caminho)) achados.add(caminho);
    }
  }
  achados.delete(rel);
  return achados;
}

/* Alcançável a partir do que o site serve: páginas de src/ e HTML de public/. Dois módulos
 * de bancada que só se importam entre si continuam órfãos. */
function alcancaveis(fontes) {
  const modulos = new Set([...fontes.keys()].filter((rel) => rel.startsWith('public/') && /\.m?js$/.test(rel)));
  const fila = [];
  for (const [rel, texto] of fontes) if (!modulos.has(rel)) fila.push(...alvos(rel, texto, modulos));
  const vistos = new Set(fila);
  while (fila.length) {
    const atual = fila.pop();
    for (const proximo of alvos(atual, fontes.get(atual), modulos)) {
      if (!vistos.has(proximo)) { vistos.add(proximo); fila.push(proximo); }
    }
  }
  return vistos;
}

export function auditar(fontes, produto = PRODUTO) {
  const falhas = [];
  const importados = alcancaveis(fontes);
  const modulos = [...fontes.keys()].filter((rel) => rel.startsWith('public/js/') && /\.m?js$/.test(rel));
  if (!modulos.length) falhas.push('LP0 nenhum módulo em public/js: a régua não mediu nada');
  if (!importados.has('public/js/main.js')) falhas.push('LP0 main.js fora do grafo: as entradas do site não foram lidas');
  for (const rel of modulos) {
    const texto = fontes.get(rel);
    if (marcado(rel, texto) && !(rel in produto)) {
      falhas.push(`LP1 ${rel}: marca de laboratório em public/js; mova para tools/lab/ ou justifique em PRODUTO`);
    }
    if (!importados.has(rel)) {
      const escrita = ESCRITA_DE_ESTADO.find((padrao) => padrao.test(texto));
      if (escrita) falhas.push(`LP2 ${rel}: fora do grafo de imports do jogo e escreve estado de jogo (${escrita.source})`);
    }
  }
  for (const rel of Object.keys(produto)) {
    const texto = fontes.get(rel);
    if (texto == null) falhas.push(`LP3 ${rel}: allowlist aponta para arquivo que não existe`);
    else if (!marcado(rel, texto)) falhas.push(`LP3 ${rel}: sem marca de laboratório; tire da allowlist`);
    else if (!importados.has(rel)) falhas.push(`LP3 ${rel}: allowlist diz produto, mas está fora do grafo de imports do jogo`);
  }
  return falhas;
}

const MUTANTES = {
  'hd-lab': ['LP1', (f) => f.set('public/js/hd_lab.js',
    "// Bancada (só desenvolvimento; não entra em commit de produto).\nexport function liga() { window.__game.player.hp = 1e9; }\n")],
  'orfao-hp': ['LP2', (f) => f.set('public/js/captura.js',
    'export function liga(g) { g.bots.forEach((b) => { b.hp = 1e9; }); }\n')],
  'orfao-pos': ['LP2', ...[
    'b.pos.x = 400;', 'b.pos.z += 1;', 'b.pos.y++;', 'b.pos.copy(alvo);', 'b.pos = alvo;',
  ].map((escrita) => (f) => f.set('public/js/captura.js', `export function leva(b, alvo) { ${escrita} }\n`))],
  'orfao-citado': ['LP2', (f) => {
    f.set('public/js/captura.js', 'export function liga(g) { g.player.hp = 1e9; }\n');
    f.set('public/js/main.js', `// ver captura.js\nconst dica = 'captura.js';\n${f.get('public/js/main.js')}`);
  }],
  'orfao-em-par': ['LP2', (f) => {
    f.set('public/js/captura.js', 'export function liga(g) { g.player.hp = 1e9; }\n');
    f.set('public/js/captura_ui.js', "import { liga } from './captura.js';\nexport const abre = liga;\n");
  }],
  'allowlist-comentada': ['LP3', (f) => f.set('public/js/main.js',
    f.get('public/js/main.js').replace(/^import .*passe-debug\.js.*$/m, '// import removido: passe-debug.js'))],
  'allowlist-orfa': ['LP3', (f) => f.set('public/js/main.js',
    f.get('public/js/main.js').replaceAll('passe-debug.js', 'passe-qa.js'))],
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const nomeMutante = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice('--mutante='.length);
  const fontes = carregar();
  if (nomeMutante) {
    const mutante = MUTANTES[nomeMutante];
    if (!mutante) { console.error(`mutante desconhecido: ${nomeMutante}`); process.exit(2); }
    const [clausula, ...variantes] = mutante;
    const antes = auditar(fontes);
    let exemplo;
    for (const [i, aplica] of variantes.entries()) {
      const mutadas = new Map(fontes);
      aplica(mutadas);
      const novas = auditar(mutadas).filter((falha) => !antes.includes(falha) && falha.startsWith(clausula));
      if (!novas.length) {
        console.error(`MUTAÇÃO PASSOU: ${nomeMutante} (variante ${i + 1}/${variantes.length}) não reprovou ${clausula}`);
        process.exit(1);
      }
      exemplo ??= novas[0];
    }
    console.log(`${clausula} mutante ${nomeMutante} reprovado em ${variantes.length} variante(s): ${exemplo}`);
    process.exit(0);
  }
  const falhas = auditar(fontes);
  for (const falha of falhas) console.error(`✗ ${falha}`);
  if (falhas.length) process.exit(1);
  const modulos = [...fontes.keys()].filter((rel) => rel.startsWith('public/js/') && /\.m?js$/.test(rel));
  const noGrafo = alcancaveis(fontes);
  const fora = modulos.filter((rel) => !noGrafo.has(rel)).length;
  console.log(`✓ LP1-LP3 ${modulos.length} módulos em public/js (${fora} fora do grafo de imports, nenhum escreve estado): nenhum laboratório publicado; allowlist ${Object.keys(PRODUTO).length} com motivo`);
}
