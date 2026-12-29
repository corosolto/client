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
   LP2 · arquivo de public/js fora do grafo de imports dos scripts em páginas
         Astro e HTML e que escreve estado de jogo (hp, pos de entidade por
         método, eixo ou atribuição, __game, __escada).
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
import { parse as parseAstro } from '@astrojs/compiler-rs';
import { parse } from 'acorn';
import { parseHTML } from 'linkedom';
import { ALVOS as PODADOS } from '../../scripts/prune-dist.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/* Marcado e legítimo: precisa de motivo, e LP3 confere que o jogo ainda o importa. */
export const PRODUTO = {
  'public/js/vmlab.js': 'tabela de poses do modo ?vmlab=1, importada por game.js; só dados, coberta por eval:vmlabhud',
  'public/js/passe-debug.js': 'predicado de QA lido por host-loja.js; só lê location, não escreve estado; coberto por eval:passe-debug',
};

/* Substring, como o pedido (*lab*, *debug*, *cheat*, *dev*); `label` e `device` não são marca.
 * Medido nos 263 módulos de 28/11/2026: só clan-label.js colidia. */
const NOME_LAB = /lab(?!el)|debug|cheat|dev(?!ice)/i;
const CABECALHO_LAB = /só desenvolvimento|não entra em commit de produto|development only|dev[- ]only/i;
const METODO_POS = /^(?:set|copy|add|sub|lerp|multiply|apply)\w*$/;
const HTML_LOCAL = new Set(PODADOS.filter((alvo) => alvo.endsWith('.html'))
  .map((alvo) => alvo.replace(/^(?:dist\/client|\.vercel\/output\/static)\//, 'public/')));

function arquivos(dir, extensoes, saida = []) {
  for (const e of readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) arquivos(rel, extensoes, saida);
    else if (extensoes.some((x) => e.name.endsWith(x))) saida.push(rel);
  }
  return saida;
}

export function carregar() {
  const fontes = new Map();
  for (const rel of [
    ...arquivos('public/js', ['.js', '.mjs']),
    ...arquivos('public', ['.html']),
    ...arquivos('src', ['.astro']),
  ]) fontes.set(rel, readFileSync(path.join(RAIZ, rel), 'utf8'));
  return fontes;
}

const marcado = (rel, texto) => NOME_LAB.test(path.basename(rel, path.extname(rel)))
  || CABECALHO_LAB.test(texto.split('\n').slice(0, 5).join('\n'));

function especificador(no) {
  if (no?.type === 'Literal' && typeof no.value === 'string') return no.value;
  if (no?.type === 'TemplateLiteral') {
    const inicio = no.quasis[0].value.cooked;
    if (!no.expressions.length || /[?#]/.test(inicio)) return inicio;
  }
  return null;
}

function visitar(no, fn, pais = []) {
  fn(no, pais);
  pais.push(no);
  for (const valor of Object.values(no)) {
    if (Array.isArray(valor)) {
      for (const filho of valor) if (filho?.type) visitar(filho, fn, pais);
    } else if (valor?.type) visitar(valor, fn, pais);
  }
  pais.pop();
}

function membro(no) {
  if (no?.type !== 'MemberExpression') return '';
  return no.computed ? especificador(no.property) || '' : no.property.name || '';
}

function escritaDeEstado(texto) {
  let escrita;
  visitar(parse(texto, { ecmaVersion: 'latest', sourceType: 'module' }), (no) => {
    const alvo = no.type === 'AssignmentExpression' ? no.left : no.type === 'UpdateExpression' ? no.argument : null;
    const propriedade = membro(alvo);
    if (propriedade === 'hp' || propriedade === 'pos') escrita ??= propriedade;
    if (membro(alvo?.object) === 'pos' && /^[xyz]$/.test(propriedade)) escrita ??= `pos.${propriedade}`;
    if (no.type === 'CallExpression' && membro(no.callee.object) === 'pos' && METODO_POS.test(membro(no.callee))) {
      escrita ??= `pos.${membro(no.callee)}()`;
    }
    if (no.type === 'MemberExpression' && no.object.name === 'window' && ['__game', '__escada'].includes(membro(no))) {
      escrita ??= `window.${membro(no)}`;
    }
  });
  return escrita;
}

/* O kit HD indexa uma tabela literal pelo mapa e importa um campo da tupla.
 * Só os valores do campo que o import() lê entram no grafo. */
function importDaTabela(origem, pais) {
  const { object, property, computed } = origem;
  if (!computed || object.type !== 'Identifier' || !Number.isInteger(property.value)) return [];
  for (const bloco of pais.toReversed()) {
    if (!Array.isArray(bloco.body)) continue;
    const declaracao = bloco.body
      .filter((no) => no.type === 'VariableDeclaration' && no.kind === 'const' && no.start < origem.start)
      .flatMap((no) => no.declarations)
      .find((no) => no.id.type === 'Identifier' && no.id.name === object.name);
    if (!declaracao) continue;
    const init = declaracao.init;
    if (init?.type !== 'MemberExpression' || init.object.type !== 'ObjectExpression') return [];
    return init.object.properties.flatMap((entrada) => entrada.value?.type === 'ArrayExpression'
      ? [especificador(entrada.value.elements[property.value])]
      : []);
  }
  return [];
}

function referenciasJs(ast) {
  const refs = [];
  visitar(ast, (no, pais) => {
    if (no.type === 'ImportDeclaration' || no.type === 'ExportNamedDeclaration' || no.type === 'ExportAllDeclaration') {
      refs.push(especificador(no.source));
    } else if (no.type === 'ImportExpression') {
      refs.push(especificador(no.source));
      if (no.source.type === 'MemberExpression') refs.push(...importDaTabela(no.source, pais));
    } else if (no.type === 'NewExpression' && ['Worker', 'SharedWorker'].includes(no.callee.name)) {
      const alvo = no.arguments[0];
      const spec = especificador(alvo);
      if (spec?.startsWith('/')) refs.push(spec);
      if (alvo?.type === 'NewExpression' && alvo.callee.name === 'URL') {
        const base = alvo.arguments[1];
        if (base?.object?.type === 'MetaProperty' && base.object.meta.name === 'import' && base.property.name === 'url') {
          refs.push(especificador(alvo.arguments[0]));
        }
      }
    }
  });
  return refs.filter(Boolean);
}

const scriptJs = (tipo) => ['', 'module', 'text/javascript', 'application/javascript'].includes(tipo?.trim().toLowerCase() ?? '');
const tagAstro = (no) => no?.openingElement?.name?.name;

function referenciasAstro(rel, texto) {
  const { ast, diagnostics } = parseAstro(texto);
  if (diagnostics.length) throw new Error(rel + ': ' + diagnostics.map((d) => d.message).join(', '));
  const scripts = [];
  const componentes = [];
  const tags = new Set();
  const frontmatter = ast.frontmatter?.program?.body ?? [];
  const constantes = new Map(frontmatter
    .filter((no) => no.type === 'VariableDeclaration' && no.kind === 'const')
    .flatMap((no) => no.declarations.filter(({ id }) => id.type === 'Identifier')
      .map(({ id, init }) => [id.name, especificador(init)])));
  for (const raiz of ast.body) {
    visitar(raiz, (no, pais) => {
      const tag = tagAstro(no);
      if (!tag || pais.some((pai) => tagAstro(pai) === 'template')) return;
      tags.add(tag);
      if (tag !== 'script') return;
      const attrs = new Map(no.openingElement.attributes
        .filter((attr) => attr.type === 'JSXAttribute')
        .map(({ name, value }) => [name.name, value?.type === 'JSXExpressionContainer' ? value.expression : value]));
      if (!scriptJs(especificador(attrs.get('type')))) return;
      if (attrs.has('src')) {
        const src = attrs.get('src');
        scripts.push(src?.type === 'Identifier' ? constantes.get(src.name) : especificador(src));
      } else {
        for (const filho of no.children) {
          if (filho.type === 'AstroScript' && filho.program) scripts.push(...referenciasJs(filho.program));
        }
      }
    });
  }
  for (const no of frontmatter) {
    if (no.type === 'ImportDeclaration' && no.importKind !== 'type' && /^\..+\.astro$/.test(no.source.value)
        && no.specifiers.some(({ local }) => tags.has(local.name))) {
      componentes.push(path.posix.join(path.posix.dirname(rel), no.source.value));
    }
  }
  return { scripts: scripts.filter(Boolean), componentes };
}

function referenciasPagina(rel, texto) {
  if (rel.endsWith('.astro')) return referenciasAstro(rel, texto);
  const { document } = parseHTML(texto);
  const scripts = [];
  for (const script of document.querySelectorAll('script')) {
    if (script.closest('template')) continue;
    const tipo = script.getAttribute('type')?.trim().toLowerCase() || '';
    if (!scriptJs(tipo)) continue;
    const src = script.getAttribute('src');
    if (src !== null) {
      scripts.push(src);
    } else {
      try {
        const ast = parse(script.textContent, { ecmaVersion: 'latest', sourceType: tipo === 'module' ? 'module' : 'script' });
        scripts.push(...referenciasJs(ast));
      } catch (erro) {
        throw new Error(rel + ': script inline: ' + erro.message, { cause: erro });
      }
    }
  }
  return { scripts: scripts.filter(Boolean), componentes: [] };
}

function alvos(rel, referencias, modulos) {
  const achados = [];
  for (const bruto of referencias) {
    const [spec] = bruto.split(/[?#]/, 1);
    if (!spec || spec.startsWith('//')) continue;
    let caminho;
    if (spec.startsWith('/')) caminho = path.posix.join('public', spec);
    else if (rel.startsWith('public/') && (spec.startsWith('.') || rel.endsWith('.html'))) {
      caminho = path.posix.join(path.posix.dirname(rel), spec);
    }
    if (caminho !== rel && modulos.has(caminho)) achados.push(caminho);
  }
  return achados;
}

/* Alcançável a partir do que o site serve: páginas de src/ e HTML de public/. Dois módulos
 * de bancada que só se importam entre si continuam órfãos. */
function alcancaveis(fontes) {
  const modulos = new Set([...fontes.keys()].filter((rel) => rel.startsWith('public/js/') && /\.m?js$/.test(rel)));
  const fila = [];
  const paginas = new Set([...fontes.keys()].filter((rel) =>
    (rel.startsWith('public/') && rel.endsWith('.html') && !HTML_LOCAL.has(rel))
    || (rel.startsWith('src/pages/') && rel.endsWith('.astro'))));
  for (const rel of paginas) {
    const { scripts, componentes } = referenciasPagina(rel, fontes.get(rel));
    fila.push(...alvos(rel, scripts, modulos));
    for (const componente of componentes) if (fontes.has(componente)) paginas.add(componente);
  }
  const vistos = new Set(fila);
  while (fila.length) {
    const atual = fila.pop();
    const ast = parse(fontes.get(atual), { ecmaVersion: 'latest', sourceType: 'module' });
    for (const proximo of alvos(atual, referenciasJs(ast), modulos)) {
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
      const escrita = escritaDeEstado(texto);
      if (escrita) falhas.push(`LP2 ${rel}: fora do grafo de imports do jogo e escreve estado de jogo (${escrita})`);
    }
  }
  for (const [rel, motivo] of Object.entries(produto)) {
    const texto = fontes.get(rel);
    if (typeof motivo !== 'string' || !motivo.trim()) falhas.push(`LP3 ${rel}: justificativa vazia na allowlist`);
    else if (texto == null) falhas.push(`LP3 ${rel}: allowlist aponta para arquivo que não existe`);
    else if (!marcado(rel, texto)) falhas.push(`LP3 ${rel}: sem marca de laboratório; tire da allowlist`);
    else if (!importados.has(rel)) falhas.push(`LP3 ${rel}: allowlist diz produto, mas está fora do grafo de imports do jogo`);
  }
  return falhas;
}

const ESCRITA_FOCAL = 'export const ajusta = (estado) => { estado.hp += 1; };\n';
const SCRIPT_FOCAL = '<script type="module" src="/js/captura.js"></script>';

const MUTANTES = {
  'hd-lab': ['LP1',
    (f) => f.set('public/js/hd_lab.js', '// Só desenvolvimento\nexport const captura = true;\n'),
    (f) => f.set('public/js/hd_lab.js', 'export const captura = true;\n'),
    (f) => f.set('public/js/captura.js', '// Só desenvolvimento\nexport const captura = true;\n'),
  ],
  'orfao-hp': ['LP2', ...[
    'b.hp = 1;', 'b["hp"] += 1;', 'b.hp++;',
  ].map((escrita) => (f) => f.set('public/js/sub/vendor/captura.mjs', `export function ajusta(b) { ${escrita} }\n`))],
  'orfao-pos': ['LP2', ...[
    'b.pos.x = 400;', 'b.pos.z += 1;', 'b.pos.y++;', 'b.pos.copy(alvo);', 'b.pos = alvo;',
  ].map((escrita) => (f) => f.set('public/js/captura.js', `export function leva(b, alvo) { ${escrita} }\n`))],
  'orfao-citado': ['LP2', ...[
    "// ver captura.js\nconst dica = 'captura.js';",
    "const exemplo = \"import './captura.js'\";",
    "const dica = './captura.js';",
  ].map((texto) => (f) => {
    f.set('public/js/captura.js', 'export function escreve(estado) { estado.hp = 1; }\n');
    f.set('public/js/main.js', `${texto}\n${f.get('public/js/main.js')}`);
  }), (f) => {
    f.set('public/js/captura.js', ESCRITA_FOCAL);
    f.set('public/dev.html', SCRIPT_FOCAL);
  }, (f) => {
    f.set('public/js/captura.js', ESCRITA_FOCAL);
    f.set('src/components/Captura.astro', [
      '---', "const src: string = '/js/captura.js';", '---',
      '<script is:inline type="module" src={src}></script>',
    ].join('\n'));
    const rel = 'src/pages/captura.astro';
    const pagina = "---\nimport Captura from '../components/Captura.astro';\n---\n";
    f.set(rel, pagina + '<Captura />');
    if (!alcancaveis(f).has('public/js/captura.js')) throw new Error('controle: script do componente renderizado ficou fora do grafo');
    f.set(rel, pagina);
  }, (f) => {
    f.set('public/js/captura.js', ESCRITA_FOCAL);
    f.set('src/pages/captura.astro', `<template>${SCRIPT_FOCAL}</template>`);
  }],
  'orfao-em-par': ['LP2', (f) => {
    f.set('public/js/captura.js', 'export function liga(g) { g.player.hp = 1e9; }\n');
    f.set('public/js/captura_ui.js', "import { liga } from './captura.js';\nexport const abre = liga;\n");
  }],
  'allowlist-comentada': ['LP3', (f) => f.set('public/js/host-loja.js',
    f.get('public/js/host-loja.js').replace(/^import .*passe-debug\.js.*$/m, '// import removido: passe-debug.js'))],
  'allowlist-orfa': ['LP3',
    (f) => f.set('public/js/host-loja.js', f.get('public/js/host-loja.js').replaceAll('passe-debug.js', 'passe-qa.js')),
    (f) => f.delete('public/js/passe-debug.js'),
    (f, produto) => { produto['public/js/passe-debug.js'] = '  '; },
    (f, produto) => { produto['public/js/main.js'] = 'Teste de entrada sem marca de laboratório'; },
  ],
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
      const produto = { ...PRODUTO };
      aplica(mutadas, produto);
      const novas = auditar(mutadas, produto).filter((falha) => !antes.includes(falha) && falha.startsWith(clausula));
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
