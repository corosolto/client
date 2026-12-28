/* ============================================================================
   mode-check.mjs — O MODO ESCOLHIDO É O MODO JOGADO? (alimenta a MOD2)
   ----------------------------------------------------------------------------
   POR QUE EXISTE (defeito relatado pelo dono, com estas palavras)
     "esse mapa está como CAPTURA, mas eu selecionei SINGLE PLAYER — e esse erro
      se repete em outros mapas"
   Causa: `gotoMap` (public/js/main.js) reescrevia `matchMode` a CADA troca de mapa,
   incondicionalmente, com o padrão do mapa. No fluxo do menu o carrossel de mapas vem
   DEPOIS da escolha do modo, então navegar até a Loja H / o Ferro Velho apagava um
   "SINGLE PLAYER" recém-clicado, e navegar até os outros três apagava um "CAPTURE THE
   FLAG". A invariante que existia (MOD1) só confere que `ctfOnly` sumiu do registro de
   mapas — mede o MAPA, e quem forçava o modo era o MENU.

   COMO ELE MEDE (e por que não é regex)
   Um teste que procurasse a string `matchMode =` em `gotoMap` mediria a FORMA do código,
   não o comportamento: bastaria alguém reescrever o mesmo bug com outro nome pra ele ficar
   verde. Aqui o arnês EXECUTA O CÓDIGO DE PRODUÇÃO: recorta do main.js, por casamento de
   chaves, o texto EXATO de
       - o bloco de inicialização de `matchMode` (e da bandeira de escolha, se houver),
       - `openSetup` (o que os itens SINGLE PLAYER / CAPTURE THE FLAG chamam),
       - `gotoMap`   (o que o carrossel de mapas chama),
       - o handler de clique do badge de modo,
       - a EXPRESSÃO que o startGame passa pro Game em `ctf:`,
   e roda isso num sandbox com o resto do menu stubado. Importar o main.js inteiro não é
   opção: ele constrói WebGLRenderer, áudio e bloom na carga.
   Se algum desses trechos deixar de existir com a forma esperada, o arnês FALHA em vez de
   passar — portão verde por ausência de dado é o modo de falha que este projeto já teve.

   OS CASOS: todos os mapas × três modos. Em cada um o jogador faz o que faz de verdade —
   escolhe o modo, navega no carrossel e aperta JOGAR. O que se compara é o par
   `ctf`/`arena` que o Game receberia contra o modo pedido.

   Uso: node tools/eval/mode-check.mjs [--json]
   ============================================================================ */
import { readFileSync, writeSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { codigoDaPagina } from './lib/codigo-da-pagina.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const ARGS = process.argv.slice(2);
const MUTANTE = ARGS.find((a) => a.startsWith('--mutante='))?.slice(10) || '';
const DRIVER = ARGS.includes('--mutantes'), META = ARGS.includes('--selftest');
const JSON_OUT = ARGS.includes('--json');
const known = ['--json', '--mutantes', '--selftest', '--mutante=sem-backdrop', '--mutante=arena-no-construtor', '--mutante=mapa-sem-app', '--mutante=ligacao-sem-app'];
if (new Set(ARGS).size !== ARGS.length || ARGS.some((a) => !known.includes(a))
    || ((DRIVER || META) && ARGS.length !== 1)
    || (!DRIVER && !META && ARGS.length > (MUTANTE ? 2 : 1))) {
  console.error('uso: mode-check [--json] [--mutante=sem-backdrop] | --mutantes | --selftest'); process.exit(2);
}
if (['arena-no-construtor', 'mapa-sem-app', 'ligacao-sem-app'].includes(MUTANTE) && (!JSON_OUT || process.env.MODECHECK_DRIVER_PROV !== MUTANTE)) {
  console.error(`setup: ${MUTANTE} exige o driver`); process.exit(2);
}
let SRC = codigoDaPagina();
if (MUTANTE === 'arena-no-construtor') {
  const anchor = 'game = new Game({';
  if (SRC.split(anchor).length !== 2) throw new Error('setup: newGame não único');
  const obj = bloco(SRC, anchor), matches = [...obj.matchAll(/\barena:\s*[^,]+,/g)];
  if (matches.length !== 1) throw new Error('setup: campo arena do newGame não único');
  const offset = SRC.indexOf(anchor) + matches[0].index, field = matches[0][0];
  const before = SRC;
  SRC = SRC.slice(0, offset) + 'arena: false,' + SRC.slice(offset + field.length);
  if (SRC === before) throw new Error('setup: arena-no-construtor não aplicado');
  writeSync(2, 'MODECHECK_APPLIED:arena-no-construtor\n');
}
/* A escolha de mapa e modo roda como no jogo: módulo estrito que só alcança o estado da página por `app`. */
let MODULO = readFileSync(path.join(ROOT, 'public', 'js', 'mapas-menu.js'), 'utf8');
const SEM_APP = {
  'mapa-sem-app': ['app.currentMap = resolveMapId(', 'currentMap = resolveMapId('],
  'ligacao-sem-app': ['  ({\n    app, MAPAS_MENU,', '  ({\n    MAPAS_MENU,'],
}[MUTANTE];
if (SEM_APP) {
  if (MODULO.split(SEM_APP[0]).length !== 2) throw new Error(`setup: ${MUTANTE} não aplicado`);
  MODULO = MODULO.replace(...SEM_APP);
  writeSync(2, `MODECHECK_APPLIED:${MUTANTE}\n`);
}
const MAPSRC = readFileSync(path.join(ROOT, 'public', 'js', 'maps.js'), 'utf8');

/* ---- recorte por casamento de chaves (não por regex de linha inteira) ---- */
function bloco(fonte, ancora, abre = '{', fecha = '}') {
  const i = fonte.indexOf(ancora);
  if (i < 0) throw new Error(`âncora não encontrada no main.js: ${ancora}`);
  let j = fonte.indexOf(abre, i), n = 0;
  if (j < 0) throw new Error(`abre-chaves não encontrado após: ${ancora}`);
  for (let k = j; k < fonte.length; k++) {
    if (fonte[k] === abre) n++;
    else if (fonte[k] === fecha) { n--; if (n === 0) return fonte.slice(i, k + 1); }
  }
  throw new Error(`chaves desbalanceadas após: ${ancora}`);
}

// Inicialização: `matchMode` e seu contrato terminam imediatamente antes de `menuSetup`.
// A fronteira nomeada preserva helpers multilinha de modos objetivos sem capturar o menu inteiro.
function blocoInicial() {
  const linhas = SRC.split('\n');
  const i = linhas.findIndex((l) => /^let matchMode\s*=/.test(l));
  const fim = linhas.findIndex((l, k) => k > i && /^const menuSetup\b/.test(l));
  if (i < 0 || fim < 0) throw new Error('não achei o bloco `matchMode` → `menuSetup` no topo do main.js');
  return linhas.slice(i, fim).join('\n');
}

const INIT = blocoInicial();
const OPEN_SETUP = bloco(SRC, 'const openSetup = (mode, title, act) =>');
if (!/^let modoEscolhido = .*$/m.test(INIT)) {
  throw new Error('não achei `let modoEscolhido =` no bloco inicial do main.js');
}
const PAGINA = bloco(SRC, 'ligaMapasDoMenu({').slice('ligaMapasDoMenu('.length);
const IMPORTADOS = [...MODULO.matchAll(/^import \{([^}]*)\} from .*$/gm)].flatMap((m) => m[1].split(',').map((nome) => nome.trim()));
const CORPO_DO_MODULO = MODULO.replace(/^import .*$/gm, '').replace(/^export /gm, '');
// a expressão que vai pro Game: ancorada no objeto REAL `game = new Game({` do main.js
// (RED da crítica: o primeiro `arena:` solto era o __tpElenco, não o Game). Fail-closed:
// âncora única + cada propriedade exatamente 1x dentro do objeto recortado por chaves.
const NEWGAME_ANCORA = 'game = new Game({';
{
  const n = SRC.split(NEWGAME_ANCORA).length - 1;
  if (n !== 1) throw new Error(`âncora \`${NEWGAME_ANCORA}\` não é única no main.js (${n}x)`);
}
const NEWGAME = bloco(SRC, NEWGAME_ANCORA);
const prop = (nome) => {
  const m = [...NEWGAME.matchAll(new RegExp(`\\b${nome}:\\s*([^,]+),`, 'g'))];
  if (m.length !== 1) throw new Error(`esperava exatamente 1 \`${nome}:\` no objeto new Game, achei ${m.length}`);
  return m[0][1];
};
const CTF_EXPR = prop('ctf');
const ARENA_EXPR = prop('arena');
const contrato = (pattern, name, equivalente = '') => {
  const expression = SRC.match(pattern)?.[1];
  if (!expression) throw new Error('consumidor de modo ausente: '+name);
  return equivalente || expression;
};
const CONTRATOS = {
  evento: contrato(/map: currentMap, mode: ([^\n,]+),/, 'evento', 'modoEfetivoAtual()'),
  // o mapa do início e do analytics é o capturado no lançamento (ou o atual fora do módulo), nunca outro
  inicio: contrato(/host\.medicao\.partidaComecou\(\{\n[^\n]*\n\s+mapa: \(typeof mapaLancamento !== 'undefined' \? mapaLancamento : currentMap\),\n\s+modo: ([^\n,]+),/, 'início'),
  elenco: contrato(/online: !!sessao, tamanho: tamanhoTime \|\| 0, ctf: ([^\n,]+),/, 'elenco'),
  sala: contrato(/const ctf = (modoEfetivoAtual\(\) === 'ctf');/, 'sala'),
  confirmacao: contrato(/\['MODO', (.+)\],/, 'confirmação',
    "modoObjetivoAtual() ? 'OPERAÇÃO FLÁVIO' : (matchMode === 'ctf' ? 'CAPTURE A BANDEIRA' : 'VIRA-CASACA')"),
  analytics: contrato(/name: 'game_start', data: \{ team, character: charId, map: (?:currentMap|mapaLancamento), mode: ([^\n}]+) \}/, 'analytics', 'modoEfetivoAtual()'),
};

/* ---- registro de mapas: isola MAPS para não confundir outros registros do mesmo arquivo ---- */
const MAPS_REGISTRY = bloco(MAPSRC, 'export const MAPS =');
const MAP_IDS = [...MAPS_REGISTRY.matchAll(/^\s{2}(\w+):\s*\{/gm)].map((m) => m[1]);
const MAPS = Object.fromEntries(MAP_IDS.map((id) => {
  const corpo = bloco(MAPS_REGISTRY, `  ${id}:`);
  return [id, {
    name: id,
    ctfMode: /ctfMode:\s*true/.test(corpo),
    objectiveMode: corpo.match(/objectiveMode:\s*['"]([^'"]+)['"]/)?.[1],
  }];
}));
const DEFAULT_MAP = (MAPSRC.match(/export const DEFAULT_MAP = '(\w+)'/) || [])[1] || MAP_IDS[0];

/* ---- sandbox: o menu de verdade, com tudo que não é modo virando no-op ---- */
function novoMenu(mapaInicial) {
  const noop = () => {};
  // gotoMap também atualiza o backdrop assíncrono do menu. O sandbox precisa manter
  // essa dependência como Promise resolvida; `--mutante=sem-backdrop` a remove e prova
  // que a execução real (não só a forma do fonte) continua sendo exercitada.
  const loadMenuBackdrop = process.argv.includes('--mutante=sem-backdrop')
    ? undefined : () => Promise.resolve();
  const corpo = `
    let currentMap = ${JSON.stringify(mapaInicial)};
    const sessao = null;
    let setupTitle = 'SINGLE PLAYER';
    ${INIT}
    const { gotoMap, setMapMode, badge, idx } = ligaModulo(${PAGINA});
    ${OPEN_SETUP}
    return {
      // o modo que o Game receberia — expressões literais do startGame
      jogar: () => (${ARENA_EXPR}) ? 'arena' : ((${CTF_EXPR}) ? 'ctf' : 'rounds'),
      contratos: () => { const mapaLancamento = currentMap, modoLancamento = matchMode; const modoEfetivoLancamento = MAPS[mapaLancamento]?.objectiveMode ? 'rounds' : modoLancamento; return ({${Object.entries(CONTRATOS).map(([key, expression]) => JSON.stringify(key)+': ('+expression+')').join(',')}}); },
      modo: () => matchMode,
      mapa: () => currentMap,
      idx, openSetup, gotoMap, badge,
    };`;
  /* O resto da página e do DOM responde a tudo sem fazer nada; o módulo roda inteiro, estrito, ligado pela linha real. */
  const nada = new Proxy(noop, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? [][Symbol.iterator] : k === 'then' ? undefined : nada), apply: () => nada, set: () => true });
  const nos = new Map(), cliques = {};
  const no = (id) => nos.get(id) || nos.set(id, new Proxy({ dataset: {}, style: nada, addEventListener: (tipo, fn) => { if (tipo === 'click') cliques[id] = fn; } }, { get: (alvo, k) => (k in alvo ? alvo[k] : nada[k]) })).get(id);
  const documento = { getElementById: no, querySelector: no, querySelectorAll: () => [], createElement: () => no('novo'), addEventListener: noop, documentElement: { dataset: {} } };
  const resolveMapId = (id) => (MAPS[id] ? id : DEFAULT_MAP);
  const usados = { MAPS, resolveMapId, MAPAS_PARADOS: new Set(), MAP_DATA: {}, CAT_DESC: {}, VIDEO_MAPS: new Set(), ROUNDS_CUSTOM_MAX: 15, ehMapaJavaporcos: () => false, sanitizeRounds: (n) => n, tr: (x) => x, frase: (x) => x, catsDe: () => [] };
  const ligaModulo = (pagina) => {
    const globais = { document: documento, window: { __CS_LANG_READY__: { then: () => ({ then: () => ({ catch: noop }) }) } }, addEventListener: noop, requestAnimationFrame: noop };
    const nomes = [...IMPORTADOS, ...Object.keys(globais)];
    const modulo = new Function(...nomes, `'use strict';\n${CORPO_DO_MODULO}\nreturn { ligaMapasDoMenu, gotoMap, setMapMode, idx: () => mapIdx };`)(...nomes.map((nome) => globais[nome] ?? usados[nome] ?? nada));
    modulo.ligaMapasDoMenu(pagina);
    return { ...modulo, badge: () => cliques['map-mode']() };
  };
  const daPagina = { ligaModulo, MAPS, MAP_IDS, MAPAS_MENU: MAP_IDS, DEFAULT_MAP, resolveMapId, settings: { map: mapaInicial }, saveSettings: noop, tr: usados.tr, matchRounds: () => 1, HOME_WALL: '', HOME_WALL_3X2: '', $: no, ui: nada, sfx: nada, show: noop, HUB_ENABLED: false,
    setSetupStep: noop, markCurrent: noop, menuSetup: no('menu-setup'), applySetupWall: noop, loadMenuBackdrop, hubNavigate: noop, openHubMap: noop, mapPreviewPoster: () => '' };
  return new Function(...Object.keys(daPagina), corpo)(...Object.values(daPagina));
}

// Só status semântico da fonte realmente transformada vale como mutante detectado.
function veredito(r, mutante = '') {
  if (r.error || r.signal || r.status !== (mutante ? 1 : 0)) return false;
  const stderr = r.stderr || '';
  if (/TypeError|ReferenceError|SyntaxError|setup:/.test(stderr)) return false;
  const markers = stderr.split('\n').filter((s) => s.startsWith('MODECHECK_APPLIED:'));
  if (mutante ? (markers.length !== 1 || markers[0] !== 'MODECHECK_APPLIED:' + mutante) : markers.length !== 0) return false;
  const records = stderr.split('\n').filter((s) => s.startsWith('MODECHECK_RESULT:'));
  if (records.length !== 1) return false;
  let d; try { d = JSON.parse(records[0].slice('MODECHECK_RESULT:'.length)); } catch { return false; }
  return d.tool === 'mode-check' && d.clausula === 'MOD2' && d.mutante === mutante && Number.isInteger(d.total) && d.total > 0
    && (mutante ? (d.erro === 'ContractViolation' && Number.isInteger(d.falhas) && d.falhas > 0 && d.falhas <= d.total
      && d.falhasArena === d.falhas && d.falhasOutros === 0)
      : (d.erro === null && d.falhas === 0 && d.falhasArena === 0 && d.falhasOutros === 0));
}
function metaDriver() {
  const nome = 'arena-no-construtor';
  const record = { tool: 'mode-check', clausula: 'MOD2', mutante: nome, erro: 'ContractViolation', total: 180, falhas: 36, falhasArena: 36, falhasOutros: 0 };
  const stderr = (d) => `MODECHECK_APPLIED:${nome}\nMODECHECK_RESULT:${JSON.stringify(d)}\n`;
  const ok = { status: 1, signal: null, error: null, stderr: stderr(record) };
  const exige = (p, msg) => { if (!p) throw new Error('metadriver: ' + msg); };
  exige(veredito(ok, nome), 'controle válido recusado');
  const bad = [
    { ...ok, error: new Error('spawn') }, { ...ok, signal: 'SIGTERM' },
    ...[0, 2, null].map((status) => ({ ...ok, status })),
    { ...ok, stderr: ok.stderr.split('\n').slice(1).join('\n') },
    { ...ok, stderr: ok.stderr + `MODECHECK_APPLIED:${nome}\n` },
    { ...ok, stderr: `MODECHECK_APPLIED:${nome}\n` },
    { ...ok, stderr: ok.stderr + `MODECHECK_RESULT:${JSON.stringify(record)}\n` },
    ...[{ tool: 'outro' }, { clausula: 'outra' }, { mutante: 'outro' }, { erro: 'TypeError' },
      { falhas: 0 }, { falhasArena: 0 }, { falhasOutros: 1 }].map((x) => ({ ...ok, stderr: stderr({ ...record, ...x }) })),
    { ...ok, stderr: ok.stderr + 'TypeError: setup\n' },
  ];
  bad.forEach((r, i) => exige(!veredito(r, nome), 'falso positivo aceito ' + i));
  const base = { status: 0, signal: null, error: null, stderr: 'MODECHECK_RESULT:' + JSON.stringify({ ...record, mutante: '', erro: null, falhas: 0, falhasArena: 0 }) + '\n' };
  exige(veredito(base), 'baseline válida recusada');
  for (const r of [{ ...base, status: 1 }, { ...base, signal: 'SIGKILL' }, { ...base, error: new Error('spawn') },
    { ...base, stderr: 'MODECHECK_APPLIED:arena-no-construtor\n' + base.stderr }]) exige(!veredito(r), 'baseline falsa aceita');
}
if (DRIVER || META) {
  metaDriver();
  if (DRIVER) {
    const roda = (mutante = '') => {
      const env = { ...process.env }; delete env.MODECHECK_DRIVER_PROV;
      const args = [fileURLToPath(import.meta.url), '--json'];
      if (mutante) { env.MODECHECK_DRIVER_PROV = mutante; args.push('--mutante=' + mutante); }
      return spawnSync(process.execPath, args, { env, encoding: 'utf8', timeout: 120000, maxBuffer: 2 * 1024 * 1024 });
    };
    for (const nome of ['', 'arena-no-construtor']) {
      const r = roda(nome);
      if (!veredito(r, nome)) { console.error('mode driver inválido:', nome || 'baseline', r.status, r.signal, (r.stderr || '').slice(-1000)); process.exit(2); }
    }
    for (const [nome, erro] of [['mapa-sem-app', 'ReferenceError: currentMap is not defined'], ['ligacao-sem-app', "TypeError: Cannot read properties of undefined (reading 'currentMap')"]]) {
      const semApp = roda(nome);   // aqui a quebra é o veredito: é a que o jogador veria
      if (semApp.status !== 1 || !semApp.stderr.startsWith(`MODECHECK_APPLIED:${nome}\n`) || !semApp.stderr.includes(erro)) {
        console.error('mode driver inválido:', nome, semApp.status, semApp.signal, (semApp.stderr || '').slice(-1000)); process.exit(2);
      }
    }
  }
  console.log('MODECHECK driver: baseline0 + arena-no-construtor MOD2/arena + mapa-sem-app ReferenceError + ligacao-sem-app TypeError + metadriver PASS');
  process.exit(0);
}

/* ---- modos explícitos × mapas ---- */
const casos = [];
for (const alvo of MAP_IDS) {
  for (const escolha of ['rounds', 'ctf', 'arena']) {
    // o jogador começa no mapa padrão (é o que o menu abre) e ESCOLHE o modo no item
    const m = novoMenu(DEFAULT_MAP);
    m.openSetup(escolha, escolha === 'arena' ? 'VIRA-CASACA' : (escolha === 'ctf' ? 'CAPTURE THE FLAG' : 'SINGLE PLAYER'), escolha);
    // ...depois navega no carrossel até o mapa que quer, uma seta por vez (como no jogo)
    const destino = MAP_IDS.indexOf(alvo);
    for (let i = 0; i < MAP_IDS.length; i++) { if (m.idx() === destino) break; m.gotoMap(m.idx() + 1); }
    const jogado = m.jogar();
    const esperado = MAPS[alvo].objectiveMode ? 'rounds' : escolha;
    casos.push({ mapa: alvo, escolhido: escolha, jogado, ok: jogado === esperado, via: 'carrossel' });
  }
}
/* caso extra: alternar no badge DEPOIS de já estar no mapa também tem que valer, e navegar
   em seguida não pode desfazer (o badge é a outra porta de entrada da escolha). */
for (const alvo of MAP_IDS) {
  const m = novoMenu(DEFAULT_MAP);
  m.openSetup(null, 'ESCOLHER MAPA', 'mapa');          // entrou SEM escolher: o padrão do mapa vale
  const destino = MAP_IDS.indexOf(alvo);
  for (let i = 0; i < MAP_IDS.length; i++) { if (m.idx() === destino) break; m.gotoMap(m.idx() + 1); }
  const antes = m.modo();
  m.badge();                                            // avança no ciclo rounds → ctf → arena
  const ordem = ['rounds', 'ctf', 'arena'];
  const escolha = ordem[(ordem.indexOf(antes) + 1) % ordem.length];
  m.gotoMap(m.idx() + 1); m.gotoMap(m.idx() - 1);       // vai e volta no carrossel
  const jogado = m.jogar();
  const esperado = MAPS[alvo].objectiveMode ? 'rounds' : escolha;
  casos.push({ mapa: alvo, escolhido: escolha, jogado, ok: jogado === esperado, via: 'badge+carrossel' });
}
/* caso extra: SEM escolha nenhuma, o padrão do mapa TEM que continuar valendo (senão o
   conserto teria matado o `ctfMode`, que é comportamento pedido pelo dono). */
for (const alvo of MAP_IDS) {
  const m = novoMenu(DEFAULT_MAP);
  m.openSetup(null, 'ESCOLHER MAPA', 'mapa');
  const destino = MAP_IDS.indexOf(alvo);
  for (let i = 0; i < MAP_IDS.length; i++) { if (m.idx() === destino) break; m.gotoMap(m.idx() + 1); }
  const esperado = MAPS[alvo].ctfMode ? 'ctf' : 'rounds';
  const jogado = m.jogar();
  casos.push({ mapa: alvo, escolhido: esperado, jogado, ok: jogado === esperado, via: 'padrao-do-mapa' });
}

for (const alvo of MAP_IDS) {
  const m = novoMenu(DEFAULT_MAP);
  m.openSetup('ctf', 'CAPTURE THE FLAG', 'ctf');
  m.gotoMap(MAP_IDS.indexOf(alvo));
  const values = m.contratos(), expected = MAPS[alvo].objectiveMode ? 'rounds' : 'ctf';
  for (const key of ['evento', 'inicio', 'analytics', 'elenco', 'sala', 'confirmacao']) {
    const value = values[key];
    const ok = key === 'confirmacao'
      ? (MAPS[alvo].objectiveMode ? /ESCOLTA|OPERAÇÃO FLÁVIO/.test(value) : value === 'CAPTURE A BANDEIRA')
      : (typeof value === 'boolean' ? value === (expected === 'ctf') : value === expected);
    casos.push({ mapa: alvo, escolhido: expected, jogado: String(value), ok, via: key });
  }
  m.gotoMap(MAP_IDS.indexOf(DEFAULT_MAP));
  casos.push({ mapa: alvo, escolhido: 'ctf', jogado: m.modo(), ok: m.modo() === 'ctf', via: 'preferencia' });
}
const falhas = casos.filter((c) => !c.ok);
writeSync(2, 'MODECHECK_RESULT:' + JSON.stringify({ tool: 'mode-check', clausula: 'MOD2', mutante: MUTANTE, erro: falhas.length ? 'ContractViolation' : null, total: casos.length, falhas: falhas.length, falhasArena: falhas.filter((c) => c.escolhido === 'arena').length, falhasOutros: falhas.filter((c) => c.escolhido !== 'arena').length }) + '\n');
const saida = { gerado: new Date().toISOString(), total: casos.length, falhas: falhas.length, casos };
if (JSON_OUT) console.log(JSON.stringify(saida, null, 1));
else {
  for (const c of casos)
    console.log(`${c.ok ? 'ok  ' : 'FALHA'} ${c.mapa.padEnd(15)} ${c.via.padEnd(16)} escolhido ${c.escolhido.padEnd(7)} jogado ${c.jogado}`);
}
console.log(`MODECHECK ${casos.length - falhas.length}/${casos.length} casos com o modo escolhido == modo jogado` +
  (falhas.length ? ` | FALHAS: ${falhas.map((f) => `${f.mapa}/${f.via} pediu ${f.escolhido} jogou ${f.jogado}`).join(', ')}` : ''));
process.exitCode = falhas.length ? 1 : 0;
