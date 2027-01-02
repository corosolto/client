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

function anda(no, visita, pai = null, campo = '') {
  if (!no || typeof no !== 'object') return;
  if (Array.isArray(no)) { for (const filho of no) anda(filho, visita, pai, campo); return; }
  if (!no.type) return;
  visita(no, pai, campo);
  for (const [nome, filho] of Object.entries(no)) if (filho && typeof filho === 'object') anda(filho, visita, no, nome);
}

const ehNomeDeCampo = (pai, campo) => !pai.computed && ((pai.type === 'MemberExpression' && campo === 'property')
  || (['Property', 'MethodDefinition', 'PropertyDefinition'].includes(pai.type) && campo === 'key' && !pai.shorthand));
const ehGlobalThis = (no) => no.type === 'Identifier' && ['globalThis', 'self'].includes(no.name);

/* Só o que vem depois do `?` pode variar: é o mesmo módulo, pedido de novo. */
const moduloDe = (fonte) => (fonte.type === 'Literal' ? fonte.value : fonte.type === 'TemplateLiteral' && fonte.quasis[0].value.cooked.match(/^(\.[^?]*\.js)\?/)?.[1]);

/* O que o módulo pede para fora: imports e globais da página. Nome de global conta mesmo
   quando é local: um parâmetro `location` esconderia a `location` do arquivo inteiro. */
function pedidos(nome, fonte) {
  const imports = new Set(), pagina = new Set();
  anda(parse(fonte, { ecmaVersion: 'latest', sourceType: 'module' }), (no, pai, campo) => {
    if (no.type === 'ImportExpression') imports.add(moduloDe(no.source) || `(${fonte.slice(no.source.start, no.source.end)})`);
    else if (/^(Import|ExportNamed|ExportAll)Declaration$/.test(no.type) && no.source) imports.add(no.source.value);
    else if (no.type === 'MemberExpression' && ehGlobalThis(no.object) && !no.computed) { if (PAGINA.has(no.property.name)) pagina.add(no.property.name); }
    else if (no.type !== 'Identifier' || ehNomeDeCampo(pai, campo)) return;
    else if (PAGINA.has(no.name)) pagina.add(no.name);
    else if (no.name === 'globalThis' && !(pai.type === 'MemberExpression' && campo === 'object' && !pai.computed)) pagina.add(no.name);
  });
  const resolve = (alvo) => (alvo.startsWith('.') ? path.posix.join(path.posix.dirname(nome), alvo) : alvo);
  return { imports: [...imports].map(resolve), pagina: [...pagina] };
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
