#!/usr/bin/env node
/* ============================================================================
   camadas-check.mjs — UM MÓDULO DO JOGO SÓ IMPORTA QUEM ELE PODE?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O servidor roda a classe `Game` inteira para decidir uma partida, e ela puxa som,
   textura, HUD e página junto. Para separar regra, visual e site (ADR 0009) cada módulo
   tem uma camada em `camadas.json`, e cada camada diz de quem pode importar.
   Medido em 23/12/2026: 268 módulos e 70 furos, 29 deles só no game.js.

   Cláusulas:
     CM1 todo módulo de public/js tem uma camada, e só uma.
     CM2 nenhum furo novo: import de camada proibida, `three/addons` ou global da página
         onde a camada não deixa, e import dinâmico que a régua não consegue ler.
     CM3 furo pago sai de `dividas`. A lista só diminui.
     CM4 nenhum módulo lê o idioma do i18n durante o próprio import: `tr()`/`frase()` chamados
         ou `LANG` lida fora de qualquer função, antes do `montarIdioma` do próprio módulo. Onde
         a porta não montou (/jogo/, arnês) isso vira PT em silêncio (ADR 0009). Nem re-exporta
         o idioma: quem importa de outro módulo ficaria fora desta régua.

   Uso: node tools/eval/camadas-check.mjs [--mutantes] [--anota]
        --anota regrava `dividas` com os furos de hoje. Só para apagar dívida paga:
        o diff mostra se alguma entrou.
   ============================================================================ */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const JS = path.join(RAIZ, 'public/js');
const TABELA = path.join(RAIZ, 'tools/eval/camadas.json');
const PAGINA = new Set(['document', 'window', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage', 'fetch', 'XMLHttpRequest', 'WebSocket', 'AudioContext', 'Image', 'Audio', 'requestAnimationFrame']);

/* `escopo` conta as funções em volta: o que está fora de todas roda durante o import. */
function anda(no, visita, pai = null, campo = '', escopo = 0) {
  if (!no || typeof no !== 'object') return;
  if (Array.isArray(no)) { for (const filho of no) anda(filho, visita, pai, campo, escopo); return; }
  if (!no.type) return;
  visita(no, pai, campo, escopo);
  const dentro = escopo + ESCOPO_DE_FUNCAO.has(no.type);
  for (const [nome, filho] of Object.entries(no)) if (filho && typeof filho === 'object') anda(filho, visita, no, nome, dentro);
}

const ESCOPO_DE_FUNCAO = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'PropertyDefinition', 'MethodDefinition']);
const ehNomeDeCampo = (pai, campo) => !pai.computed && ((pai.type === 'MemberExpression' && campo === 'property')
  || (['Property', 'MethodDefinition', 'PropertyDefinition'].includes(pai.type) && campo === 'key' && !pai.shorthand));
const ehGlobalThis = (no) => no.type === 'Identifier' && ['globalThis', 'self'].includes(no.name);

/* Só o que vem depois do `?` pode variar: é o mesmo módulo, pedido de novo. */
const moduloDe = (fonte) => (fonte.type === 'Literal' ? fonte.value : fonte.type === 'TemplateLiteral' && fonte.quasis[0].value.cooked.match(/^(\.[^?]*\.js)\?/)?.[1]);

/* O que o módulo pede para fora: imports e globais da página. Nome de global conta mesmo
   quando é local: um parâmetro `location` esconderia a `location` do arquivo inteiro.
   CM4 vai junto: o que o módulo lê do i18n fora de qualquer função, e onde ele monta o idioma. */
function pedidos(nome, fonte) {
  const imports = new Set(), pagina = new Set(), leituras = [], reexportacoes = [];
  const arvore = parse(fonte, { ecmaVersion: 'latest', sourceType: 'module' });
  const resolve = (alvo) => (alvo.startsWith('.') ? path.posix.join(path.posix.dirname(nome), alvo) : alvo);
  const funcoes = new Set(), valores = new Set(), espacos = new Set(), montagens = new Set();
  for (const no of arvore.body) {
    if (no.type !== 'ImportDeclaration' || resolve(no.source.value) !== 'i18n.js') continue;
    for (const s of no.specifiers) {
      if (s.type === 'ImportNamespaceSpecifier') espacos.add(s.local.name);
      else if (s.imported.name === 'tr' || s.imported.name === 'frase') funcoes.add(s.local.name);
      else if (s.imported.name === 'LANG') valores.add(s.local.name);
      else if (s.imported.name === 'montarIdioma') montagens.add(s.local.name);
    }
  }
  const leIdioma = montagens.size || funcoes.size || valores.size || espacos.size;
  let montadoEm = Infinity;
  anda(arvore, (no, pai, campo, escopo) => {
    if (no.type === 'ImportExpression') imports.add(moduloDe(no.source) || `(${fonte.slice(no.source.start, no.source.end)})`);
    else if (/^(Import|ExportNamed|ExportAll)Declaration$/.test(no.type) && no.source) imports.add(no.source.value);
    else if (no.type === 'MemberExpression' && ehGlobalThis(no.object) && !no.computed) { if (PAGINA.has(no.property.name)) pagina.add(no.property.name); }
    // Re-exportar o idioma por outro módulo esconderia de CM4 quem o lê: importe de i18n.js.
    if (no.type === 'ExportNamedDeclaration' && no.source && resolve(no.source.value) === 'i18n.js' && no.specifiers.some((s) => ['tr', 'frase', 'LANG'].includes(s.local.name))) reexportacoes.push(no.specifiers.filter((s) => ['tr', 'frase', 'LANG'].includes(s.local.name)).map((s) => s.local.name).join(', '));
    else if (no.type === 'ExportAllDeclaration' && no.source && resolve(no.source.value) === 'i18n.js') reexportacoes.push('*');
    if (leIdioma && !escopo) {
      if (no.type === 'ExpressionStatement' && no.expression.type === 'CallExpression' && no.expression.callee.type === 'Identifier' && montagens.has(no.expression.callee.name)) montadoEm = Math.min(montadoEm, no.start);
      const soNome = (pai && ehNomeDeCampo(pai, campo)) || campo === 'label' || pai?.type === 'ImportSpecifier' || pai?.type === 'ExportSpecifier';
      if (!soNome) {
        if (no.type === 'CallExpression' && no.callee.type === 'Identifier' && funcoes.has(no.callee.name)) leituras.push([no.start, `${no.callee.name}()`]);
        else if (no.type === 'Identifier' && valores.has(no.name)) leituras.push([no.start, no.name]);
        else if (no.type === 'MemberExpression' && !no.computed && no.object.type === 'Identifier' && espacos.has(no.object.name) && ['tr', 'frase', 'LANG'].includes(no.property.name)) leituras.push([no.start, `${no.object.name}.${no.property.name}`]);
      }
    }
    if (no.type !== 'Identifier' || ehNomeDeCampo(pai, campo)) return;
    if (PAGINA.has(no.name)) pagina.add(no.name);
    else if (no.name === 'globalThis' && !(pai.type === 'MemberExpression' && campo === 'object' && !pai.computed)) pagina.add(no.name);
  });
  return { imports: [...imports].map(resolve), pagina: [...pagina], idiomaNoTopo: leituras.filter(([inicio]) => inicio < montadoEm).map(([, oQue]) => oQue), reexportacoes };
}

function mede(fontes, tabela) {
  const camadaDe = new Map(), falhas = [], furos = {};
  for (const [camada, { modulos }] of Object.entries(tabela.camadas)) {
    for (const modulo of modulos) {
      if (camadaDe.has(modulo)) falhas.push(`CM1 ${modulo} está em ${camadaDe.get(modulo)} e em ${camada}: deixe em uma só`);
      if (!fontes.has(modulo)) falhas.push(`CM1 ${modulo} está em ${camada} e não existe mais: tire de tools/eval/camadas.json`);
      camadaDe.set(modulo, camada);
    }
  }
  for (const [nome, fonte] of fontes) {
    const camada = camadaDe.get(nome);
    if (!camada) { falhas.push(`CM1 ${nome} não tem camada: ponha em tools/eval/camadas.json (como escolher: docs/adr/0009-camadas-do-jogo.md)`); continue; }
    const { importa, pagina } = tabela.camadas[camada];
    const pede = pedidos(nome, fonte);
    const achados = [];
    for (const alvo of pede.imports) {
      if (alvo.startsWith('(')) achados.push(`import dinâmico ${alvo}`);
      else if (camadaDe.has(alvo)) { if (camadaDe.get(alvo) !== camada && !importa.includes(camadaDe.get(alvo))) achados.push(`${camadaDe.get(alvo)}: ${alvo}`); }
      else if (!pagina && alvo !== 'three') achados.push(`fora do jogo: ${alvo}`);
    }
    if (!pagina) for (const global of pede.pagina) achados.push(`página: ${global}`);
    if (achados.length) furos[nome] = achados.sort();
    for (const leitura of pede.idiomaNoTopo) falhas.push(`CM4 ${nome} lê ${leitura} durante o import, antes do seu montarIdioma: onde a porta não montou (/jogo/, arnês) o texto vira PT em silêncio`);
    for (const nomes of pede.reexportacoes) falhas.push(`CM4 ${nome} re-exporta ${nomes} do i18n.js: importe de i18n.js, senão o CM4 não vê quem lê o idioma no import`);
  }
  for (const nome of new Set([...Object.keys(furos), ...Object.keys(tabela.dividas)])) {
    const hoje = furos[nome] || [], aceito = tabela.dividas[nome] || [];
    for (const furo of hoje) if (!aceito.includes(furo)) falhas.push(`CM2 ${nome} (${camadaDe.get(nome)}) não pode usar "${furo}": receba isso de quem chama, ou mova o trecho para a camada certa`);
    for (const furo of aceito) if (!hoje.includes(furo)) falhas.push(`CM3 ${nome} não usa mais "${furo}": rode com --anota para tirar da lista`);
  }
  return { falhas, furos };
}

const fontes = new Map(readdirSync(JS, { recursive: true }).map((f) => f.split(path.sep).join('/')).filter((f) => f.endsWith('.js')).sort()
  .map((f) => [f, readFileSync(path.join(JS, f), 'utf8')]));
const tabela = JSON.parse(readFileSync(TABELA, 'utf8'));

if (process.argv.includes('--anota')) {
  tabela.dividas = mede(fontes, { ...tabela, dividas: {} }).furos;
  writeFileSync(TABELA, `${JSON.stringify(tabela, null, 2)}\n`);
}
const { falhas, furos } = mede(fontes, tabela);

if (process.argv.includes('--modos-sem-furos')) {
  const nomes = ['mode_javaporcos.js', 'mode_operacao_flavio.js'];
  const semDividas = { ...tabela, dividas: Object.fromEntries(Object.entries(tabela.dividas).filter(([nome]) => !nomes.includes(nome))) };
  const falhasModos = mede(fontes, semDividas).falhas.filter((falha) => nomes.some((nome) => falha.includes(nome)));
  for (const falha of falhasModos) console.log(`  ✗ ${falha}`);
  if (falhasModos.length) process.exit(1);
  const mutantes = [
    ['mode_javaporcos.js', "import 'three/addons/loaders/GLTFLoader.js';", 'fora do jogo: three/addons/loaders/GLTFLoader.js'],
    ['mode_javaporcos.js', 'void document;', 'página: document'],
    ['mode_javaporcos.js', 'void window;', 'página: window'],
    ['mode_javaporcos.js', "import './javaporcos_passada.js';", 'view: javaporcos_passada.js'],
    ['mode_operacao_flavio.js', 'void document;', 'página: document'],
    ['mode_operacao_flavio.js', 'void window;', 'página: window'],
    ['mode_operacao_flavio.js', "import './flavio-boarding.js';", 'view: flavio-boarding.js'],
  ];
  for (const [nome, injecao, furo] of mutantes) {
    const alteradas = new Map(fontes).set(nome, `${fontes.get(nome)}\n${injecao}\n`);
    if (!mede(alteradas, semDividas).furos[nome]?.includes(furo)) {
      console.error(`  ✗ mutante não detectado: ${nome} ${furo}`);
      process.exitCode = 1;
    } else console.log(`  ✓ mutante detectado: ${nome} ${furo}`);
  }
  process.exit(process.exitCode || 0);
}

if (process.argv.includes('--mutantes')) {
  const com = (nome, muda) => new Map(fontes).set(nome, muda(fontes.get(nome) ?? ''));
  const MUTANTES = {
    'módulo sem camada': ['CM1', com('novo_de_prova.js', () => 'export const a = 1;\n')],
    ...Object.fromEntries(['maps.js', 'graffiti_pass.js', 'lajes_raycast_index.js'].map((arquivo) => [
      `Game importa ${arquivo}`, ['CM2', com('game.js', (f) => `import './${arquivo}';\n${f}`)],
    ])),
    'regra importa HUD': ['CM2', com('ballistics.js', (f) => `import './tp/hud.js';\n${f}`)],
    'regra importa HUD só quando roda': ['CM2', com('ballistics.js', (f) => `${f}\nexport const p = () => import('./tp/hud.js');\n`)],
    'regra reexporta visual': ['CM2', com('ballistics.js', (f) => `${f}\nexport { characters } from './characters.js';\n`)],
    'regra lê a página': ['CM2', com('ballistics.js', (f) => `${f}\nexport const p = () => document.title;\n`)],
    'regra lê a página por globalThis': ['CM2', com('ballistics.js', (f) => `${f}\nexport const p = () => globalThis.location?.search;\n`)],
    'regra renomeia a global da página': ['CM2', com('ballistics.js', (f) => `${f}\nconst { document: d } = globalThis;\nexport const p = () => d.title;\n`)],
    'regra guarda o globalThis': ['CM2', com('ballistics.js', (f) => `${f}\nconst g = globalThis;\nexport const p = () => g.document.title;\n`)],
    'parâmetro local esconde a global': ['CM2', com('ballistics.js', (f) => `${f}\nexport const p = (location) => location.x;\nexport const q = () => location.href;\n`)],
    'regra monta o nome do import': ['CM2', com('ballistics.js', (f) => `${f}\nexport const p = (x) => import('./' + x);\n`)],
    'regra importa HUD com endereço de nova tentativa': ['CM2', com('ballistics.js', (f) => `${f}\nexport const p = () => import(\`./hud-partida.js?retry=\${Date.now()}\`);\n`)],
    'dívida paga continua na lista': ['CM3', com('compra-partida.js', (f) => f.replace(/document/g, 'folha'))],
    // os 8 furos de página pagos em 01/02 (i18n, javaporcos_direcao, shot_surfaces, pack-origin): se um voltar, é CM2
    'i18n volta a ler o document': ['CM2', com('i18n.js', (f) => `${f}\nexport const p = () => document.title;\n`)],
    'i18n volta a ler o localStorage': ['CM2', com('i18n.js', (f) => `${f}\nexport const p = () => localStorage.getItem('cs_lang');\n`)],
    'i18n volta a ler a location': ['CM2', com('i18n.js', (f) => `${f}\nexport const p = () => location.search;\n`)],
    'i18n volta a ler o navigator': ['CM2', com('i18n.js', (f) => `${f}\nexport const p = () => navigator.language;\n`)],
    'i18n volta a ler o window': ['CM2', com('i18n.js', (f) => `${f}\nexport const p = () => window.__GEO_LANG__;\n`)],
    'javaporcos_direcao volta a ler a location': ['CM2', com('javaporcos_direcao.js', (f) => `export const D = new URLSearchParams(globalThis.location?.search || '');\n${f}`)],
    'shot_surfaces volta a ler a location': ['CM2', com('shot_surfaces.js', (f) => `const I = new URLSearchParams(globalThis.location?.search || '').get('occindex');\n${f}`)],
    'pack-origin volta a ler a location': ['CM2', com('data/pack-origin.js', (f) => `${f}\nexport const p = (loc = globalThis.location) => loc?.search;\n`)],
    // CM4: o idioma lido durante o import volta a ser PT em silêncio onde a porta não montou
    'módulo lê tr no topo': ['CM4', com('placar.js', (f) => `const X = tr('JOGAR');\n${f}`)],
    'módulo lê LANG no topo': ['CM4', com('tp/loja.js', (f) => `const X = LANG === 'en';\n${f}`)],
    'módulo lê o i18n por namespace no topo': ['CM4', com('placar.js', (f) => `import * as I from './i18n.js';\nconst X = I.tr('JOGAR');\n${f}`)],
    'main lê tr antes de montar o idioma': ['CM4', com('main.js', (f) => f.replace('// O i18n não lê a página (ADR 0009)', "tr('JOGAR');\n// O i18n não lê a página (ADR 0009)"))],
    'módulo re-exporta o idioma': ['CM4', com('placar.js', (f) => `${f}\nexport { LANG } from './i18n.js';\n`)],
  };
  for (const [nome, [clausula, arvore]] of Object.entries(MUTANTES)) {
    const novas = mede(arvore, tabela).falhas.filter((f) => !falhas.includes(f));
    if (novas.some((f) => f.startsWith(clausula))) console.log(`  mutante "${nome}": ${clausula} acendeu`);
    else falhas.push(`mutante "${nome}" não acendeu ${clausula}: régua cega`);
  }
  const IMPORTS_ONLINE_PAGOS = [
    ['audio.js', './apibase.js'],
    ['javaporcos_intro.js', './media-rotation.js'],
    ['lobby-online.js', './apibase.js'],
    ['lobby-online.js', './client-id.js'],
    ['lobby-online.js', './host-api.js'],
    ['main.js', './media-rotation.js'],
    ['nos.js', './compartilhar.js'],
    ['tp/resultado.js', '../compartilhar.js'],
  ];
  for (const [nome, alvo] of IMPORTS_ONLINE_PAGOS) {
    const mutante = com(nome, (fonte) => `import '${alvo}';\n${fonte}`);
    const esperado = `CM2 ${nome} (`;
    const furo = `"online: ${path.posix.basename(alvo)}"`;
    const novas = mede(mutante, tabela).falhas.filter((f) => !falhas.includes(f));
    if (novas.some((f) => f.startsWith(esperado) && f.includes(furo))) console.log(`  mutante "${nome} importa ${alvo}": CM2 acendeu`);
    else falhas.push(`mutante "${nome} importa ${alvo}" não acendeu CM2: régua cega`);
  }
}
for (const falha of falhas) console.log(`  \x1b[31m✗\x1b[0m ${falha}`);
if (falhas.length) process.exit(1);
const total = Object.values(furos).reduce((soma, lista) => soma + lista.length, 0);
console.log(`  \x1b[32m✓\x1b[0m ${fontes.size} módulos em ${Object.keys(tabela.camadas).length} camadas, nenhum furo novo; ${total} furos antigos em ${Object.keys(furos).length} módulos (game.js: ${furos['game.js']?.length ?? 0})`);
