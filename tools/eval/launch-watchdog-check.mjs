/* LAUNCH-WATCHDOG-CHECK — o watchdog de lançamento não acusa nem UI viva nem travamento real.
   ═══════════════════════════════════════════════════════════════════════════════════
   POR QUE EXISTEM ESTES DOIS DEFEITOS (o mesmo laço, medido)

   (1) `partida` (2.0.0-alpha.250, 40 linhas em 13/09 no índice `js_error`):
       "Falha ao abrir partida: tempo limite ao abrir partida" numa sessão que a migalha
       diz ter ABRIDO em 35,9 s e seguido jogando por mais 6 minutos. Dois desvios no
       mesmo laço: `setTimeout` anda com a aba no fundo (o rAF para), e o predicado de
       vivacidade (`state === 'live'`) era usado como predicado de CONCLUSÃO — `countdown`
       e `roundEnd` (4 s a cada rodada) são partida aberta. Renovar por aba oculta (LW1) e
       por rede lenta (#241) resolve; a correção do status (LW2).

   (2) `menu` (#671, regressão da alpha.22, 107 ocorrências em 5 h em produção):
       "Falha ao abrir menu: tempo limite ao abrir menu" com migalha de quem estava
       NAVEGANDO (`clique #hub-map-change`, `#hub-change-character`, `#menu-setup`,
       `#hub-mp`). O watchdog do menu tem 3 s e só desarma em três estados (menu
       escondido, passo `profile`, `#hub-quick` aberto). No hub, abrir JOGAR é SÍNCRONO
       e trocar mapa/personagem/MP é UI que MANTÉM o menu aberto de propósito: o jogador
       que só clicava por mais de 3 s era acusado de travamento. Aqui a prova de
       vivacidade é o INPUT: mexeu nos últimos 3 s, a UI está viva e o watchdog renova
       (LW7). UI PARADA sem input por 3 s ainda falha (LW8) — senão o conserto desarmaria
       o watchdog, que é a armadilha de vacuidade da LW3.

   COMO A RÉGUA MEDE

   Ela não simula um watchdog parecido: EXTRAI o `lancamento` real e os três predicados
   reais (`RÉGUA:launch-watchdog` em index.astro e main.js, `RÉGUA:launch-watchdog menu`
   e `RÉGUA:launch-watchdog entrada` em index.astro) e roda esse código num `vm` com
   relógio falso (`setTimeout` E `Date.now`) e DOM controlável.

   CLÁUSULAS
     LW1  aba oculta durante a carga NÃO gera falha (renova)
     LW2  primeiro quadro com a contagem parada desarma o watchdog
     LW3  travamento DE VERDADE ainda falha -> ANTIVACUIDADE
     LW4  a SESSÃO do relatório de 13/09: 7 min de partida aberta, 0 falhas
     LW5  as quatro regiões marcadas existem nos arquivos (a extração não silenciou)
     LW6  aba que ocultou e VOLTOU volta a poder falhar -> antivacuidade da LW1
     LW7  #671: no hub, quem NAVEGA (input nos últimos 3 s, menu aberto, hub-quick oculto)
          NÃO gera falha de menu
     LW8  #671: no hub, PARADO sem input por 3 s ainda gera a falha de menu
          -> ANTIVACUIDADE da LW7: renovar não é desarmar
     LW9  entrada aceita pelo fallback da splash não cai no watchdog do boot;
          clique sem aceite continua chegando ao watchdog
     LW10 a etapa que abre DEPOIS do teto tira a tela de falha; falha com causa e
          lançamento abandonado continuam com ela na tela
     LW11 arquivo que ainda baixa (pedaços chegando, nenhum terminado) renova; quando
          os pedaços param, a falha vem no teto seguinte
     LW12 o leitor real do Three e o do som contam cada pedaço recebido
     LW13 quem larga o lançamento (menu, queda de rede) não recebe o aviso depois; o
          lançamento velho que termina não desarma o novo, que travado ainda falha

   uso: node tools/eval/launch-watchdog-check.mjs [--mutante=<nome> [--espera-reprovar]]
     sovivo       predicado de partida volta a `state === 'live'` na ordem original -> LW2/LW4
     temporeal    predicado volta a exigir avanço do relógio                -> LW2
     semoculto    tique ignora a aba oculta                                   -> LW1
     semconsumo   latch de ocultação nunca é consumido                        -> LW6
     seminteracao remove a renovação por input do menu                        -> LW7
     semprevivo   o menu renova SEMPRE (rede-lenta incondicional)             -> LW8
     sementrada   entrada aceita continua até o watchdog                      -> LW9
     telafica     a tela de falha não sai quando a etapa abre                  -> LW10
     mascara      toda falha é tratada como teto estourado                     -> LW10
     sempedacos   o predicado volta a olhar só arquivo terminado               -> LW11
     threesurdo   o leitor do Three deixa de contar                            -> LW12
     somsurdo     o som deixa de contar                                       -> LW12
     largasolto   soltar a partida deixa o temporizador andando                -> LW13
     velhodesarma o lançamento velho, ao terminar, desarma o novo              -> LW13

   Em TODAS as mutações, a cláusula antivacuidade correspondente tem que continuar
   VERDE: é ela que impede "consertar" o falso positivo desligando a detecção real.
   ═══════════════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ARGS = process.argv.slice(2);
const MUT = (ARGS.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
const ESPERA = ARGS.includes('--espera-reprovar');
const ASTRO = path.join(RAIZ, 'src/pages/index.astro');
const MAIN = path.join(RAIZ, 'public/js/main.js');

const falhas = [];
const linhas = [];
const ok = (c, t, d) => { linhas.push(`${c} · ${t}\n   ${d}\n   PASSA`); };
const nok = (c, t, d) => { falhas.push(c); linhas.push(`${c} · ${t}\n   ${d}\n   FALHA`); };

/* Região marcada: `/* RÉGUA:<rotulo> início *\/` ... `/* RÉGUA:<rotulo> fim *\/`.
   Marcador explícito e não heurística de chaves — e se o marcador sumir, a LW5 acende em
   vez de a régua passar medindo nada (a armadilha de vacuidade do obb-check:28-31). */
function regiao(arquivo, rotulo) {
  const src = fs.readFileSync(arquivo, 'utf8');
  const ini = src.indexOf(`RÉGUA:${rotulo} início`);
  const fim = src.indexOf(`RÉGUA:${rotulo} fim`);
  if (ini < 0 || fim < 0 || fim <= ini) return null;
  const dep = src.indexOf('*/', ini);
  return src.slice(src.indexOf('\n', dep) + 1, src.lastIndexOf('\n', fim));
}

const SRC_LANC = regiao(ASTRO, 'launch-watchdog');
const SRC_PRED = regiao(MAIN, 'launch-watchdog');
const SRC_MENU = regiao(ASTRO, 'launch-watchdog menu');
const SRC_ENTRY = regiao(ASTRO, 'launch-watchdog entrada');
const SRC_PEDACOS = regiao(MAIN, 'launch-watchdog pedaços');

if (!SRC_LANC || !SRC_PRED || !SRC_MENU || !SRC_ENTRY || !SRC_PEDACOS) {
  nok('LW5', 'as cinco regiões marcadas existem nos arquivos',
    `index.astro(lanç) ${SRC_LANC ? 'ok' : 'SEM MARCADOR'}   main.js ${SRC_PRED ? 'ok' : 'SEM MARCADOR'}   index.astro(menu) ${SRC_MENU ? 'ok' : 'SEM MARCADOR'}   index.astro(entrada) ${SRC_ENTRY ? 'ok' : 'SEM MARCADOR'}   main.js(pedaços) ${SRC_PEDACOS ? 'ok' : 'SEM MARCADOR'}`);
  console.log(`\n${linhas.join('\n\n')}\n`);
  console.log('LW1–LW4 · não medidas: sem a região marcada a régua não lê o código de produção');
  console.log('\nREPROVA (launch-watchdog-check)');
  process.exit(1);
}
ok('LW5', 'as cinco regiões marcadas existem nos arquivos',
  `index.astro(lanç) ${SRC_LANC.split('\n').length} linhas   main.js ${SRC_PRED.split('\n').length} linhas   index.astro(menu) ${SRC_MENU.split('\n').length} linhas   index.astro(entrada) ${SRC_ENTRY.split('\n').length} linhas   main.js(pedaços) ${SRC_PEDACOS.split('\n').length} linhas`);

/* LW9 — só o gesto que o handler capture pode aceitar agora escapa do watchdog. O estado
   armado não mascara clique antes do failsafe, e a intenção pendente não mascara um
   clique posterior caso finishBoot continue travado. */
{
  const guardaEntrada = "if (window.__CS_BOOT_FALLBACK_ARMED__ && pronto) return;";
  const ocorrencias = SRC_ENTRY.split(guardaEntrada).length - 1;
  if (MUT === 'sementrada' && ocorrencias !== 1) {
    console.error(`LW9 mutante não aplicou: guarda encontrada ${ocorrencias}×`);
    process.exit(2);
  }
  const srcEntry = MUT === 'sementrada' ? SRC_ENTRY.replace(guardaEntrada, 'if (false) return;') : SRC_ENTRY;
  const roda = (armed, pronto) => vm.runInNewContext(`(() => {\n${srcEntry}\nreturn 'watchdog';\n})()`, {
    pronto,
    window: { __CS_BOOT_FALLBACK_ARMED__: armed },
  });
  const aceitaAgora = roda(true, true);
  const cedoDemais = roda(true, false);
  const posterior = roda(false, true);
  const d = `armado+pronto ${aceitaAgora === undefined ? 'suprimido' : 'watchdog'}   armado+cedo ${cedoDemais}   clique posterior ${posterior}`;
  if (aceitaAgora === undefined && cedoDemais === 'watchdog' && posterior === 'watchdog') {
    ok('LW9', 'só o gesto aceito pela splash deixa de virar falha de boot', d);
  } else {
    nok('LW9', 'só o gesto aceito pela splash deixa de virar falha de boot', d);
  }
}

/* ---------------------------------------------------------------- o banco de testes */
/* Relógio falso em `setTimeout` E em `Date.now`: as cláusulas LW7/LW8 medem RENOVAÇÃO por
   input RECENTE, e input recente é uma diferença de tempo — com o relógio real a régua
   mentiria para os dois lados. `Date` mínimo: só `now` é chamado pelas regiões. */
function banco({ oculta = false, predicado = SRC_PRED, mutante = MUT } = {}) {
  let agora = 0;
  let seq = 0;
  const timers = new Map();
  const falhasVistas = [];
  const jogo = { state: 'boot', time: 0, _rafFrames: 0 };
  const estado = { oculto: oculta, lstat: { loaded: 0, pedacos: 0 }, ouvintes: [], elementos: {}, dataset: {} };
  const classes = new Set(['hidden']);
  estado.elementos['launch-error'] = { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) } };

  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    setTimeout(fn, ms) { const id = ++seq; timers.set(id, { t: agora + (ms || 0), fn }); return id; },
    clearTimeout(id) { timers.delete(id); },
    Error,
    String,
    Date: { now: () => agora },
    document: {
      get visibilityState() { return estado.oculto ? 'hidden' : 'visible'; },
      get hidden() { return estado.oculto; },
      documentElement: { dataset: estado.dataset },
      getElementById: (id) => estado.elementos[id] || null,
      addEventListener(tipo, fn) { estado.ouvintes.push({ tipo, fn }); },
    },
    /* stubs do coletor: o que a régua mede é SE o fail acontece, não o que ele envia */
    reporta(kind, msg, source) { falhasVistas.push({ kind, msg, source }); return { fp: 'x', corpo: '{}' }; },
    mostraFalha() { classes.delete('hidden'); },
    consoleErroNativo: null,
    relatorioFalha: null,
    migalha() {},
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  Object.defineProperty(sandbox, '__game', { get: () => (jogo.state === null ? null : jogo) });

  const ctx = vm.createContext(sandbox);
  let fonteLanc = SRC_LANC;
  const troca = (fonte, de, para) => {
    if (fonte.split(de).length !== 2) { console.error(`mutante ${mutante} não aplicou`); process.exit(2); }
    return fonte.replace(de, para);
  };
  if (mutante === 'telafica') fonteLanc = troca(fonteLanc, "if (tela) tela.classList.add('hidden');", '');
  if (mutante === 'mascara') fonteLanc = troca(fonteLanc, "source === 'launch-watchdog' ? etapa : null", 'etapa');
  if (mutante === 'velhodesarma') fonteLanc = troca(fonteLanc, 'if (abriu === false) return;', 'if (abriu === false) this.expirou = null;');
  if (mutante === 'semoculto') {
    /* MUTANTE: devolve o defeito (1) — o tique deixa de perguntar pela aba oculta. */
    fonteLanc = fonteLanc.replace(/if \(self\.ocultou[^\n]*\n/, '\n');
  }
  if (mutante === 'semconsumo') {
    /* MUTANTE: mantém a renovação por aba oculta, mas NUNCA consome o latch — era este o
       furo que a LW1 sozinha deixava passar (uma troca de aba desarmava o watchdog para o
       resto da sessão). */
    fonteLanc = fonteLanc.replace(/this\.ocultou = document\.visibilityState === 'hidden';\n/, '\n');
  }
  vm.runInContext(`${fonteLanc}\nwindow.__gameLaunch = lancamento;`, ctx);

  /* O predicado do MENU entra pelo mesmo vm e arma o watchdog de 3 s de verdade. */
  let fonteMenu = SRC_MENU;
  if (mutante === 'seminteracao') {
    /* MUTANTE: volta ao predicado anterior — sem a linha de renovação por input, quem
       só navega no hub estoura o teto de 3 s. É o defeito da #671 literal. */
    fonteMenu = fonteMenu.replace(/if \(lancamento\.ultimaInteracao[^\n]*\n/, '\n');
  }
  if (mutante === 'semprevivo') {
    /* MUTANTE: "renova sempre" — o modo preguiçoso de matar o falso positivo: mata também
       a detecção de menu TRAVADO. A LW8 existe para morder isto. */
    fonteMenu = fonteMenu.replace(/if \(lancamento\.ultimaInteracao[^\n]*\n/, "if (true) return 'rede-lenta';\n");
  }
  vm.runInContext(fonteMenu, ctx);

  let fontePred = predicado;
  if (mutante === 'temporeal') {
    fontePred = fontePred.replace('if (g?._rafFrames > 0 && !g._disposed) return true;', 'if (g && g.time > 0) return true;');
  }
  if (mutante === 'sempedacos') fontePred = troca(fontePred, 'const chegou = _lstat.loaded + _lstat.pedacos;', 'const chegou = _lstat.loaded;');
  if (mutante === 'sovivo') {
    /* MUTANTE: devolve o defeito (2) TAL E QUAL ele era em alpha.250 — tira a prova de
       quadro e devolve a vivacidade no fim, NA ORDEM ORIGINAL. Mutante que reordena não é
       o defeito: é outro bug. */
    fontePred = fontePred.replace(/ {4}if \(g\?\._rafFrames > 0 && !g\._disposed\) return true;\n/, '')
      .replace(/ {4}return false;\n/, "    return !!(g && g.state === 'live');\n");
  }
  /* o parâmetro se chama `_lstat` de propósito: a região extraída do main.js lê
     `_lstat.loaded` e tem de continuar lendo o mesmo nome, sem reescrita. */
  vm.runInContext(`window.__arma = function(_lstat){\n${fontePred}\n};`, ctx);

  const corre = (ms) => {
    const alvo = agora + ms;
    for (;;) {
      let prox = null;
      for (const [id, t] of timers) if (t.t <= alvo && (!prox || t.t < prox[1].t)) prox = [id, t];
      if (!prox) break;
      timers.delete(prox[0]);
      agora = prox[1].t;
      prox[1].fn();
    }
    agora = alvo;
  };

  return {
    sandbox: ctx,
    arma() { sandbox.__arma(estado.lstat); },
    /* DOM do menu: `#main-menu` presente e VISÍVEL, `#hub-quick` oculto. É exatamente o
       estado de quem está dentro do hub sem o compositor de confirmação aberto (#671). */
    montaHub() {
      estado.dataset.homeUi = 'hub';
      estado.elementos['main-menu'] = { hidden: false, classList: { contains: () => false }, dataset: {} };
      estado.elementos['menu-setup'] = { hidden: false, classList: { contains: () => true }, dataset: { step: 'match' } };
      estado.elementos['hub-quick'] = { hidden: true, classList: { contains: () => false }, dataset: {} };
    },
    /* input do jogador: os ouvintes de pointerdown/keydown/click que o watchdog registrou
       viram carimbo de tempo no relógio falso. */
    interage() { for (const o of estado.ouvintes) if (o.tipo === 'pointerdown' || o.tipo === 'keydown' || o.tipo === 'click') o.fn(); },
    ocultar(v) {
      estado.oculto = v;
      for (const o of estado.ouvintes) if (o.tipo === 'visibilitychange') o.fn();
    },
    quadro(dt = 0.016) { jogo.time += dt; jogo._rafFrames++; },
    estadoDoJogo(s) { jogo.state = s; },
    carrega(n) { estado.lstat.loaded += n; },
    recebe(n = 1) { estado.lstat.pedacos += n; },
    falhaDeVerdade() { sandbox.__gameLaunch.fail(new Error('peça quebrada'), 'main.js:startGame'); },
    pronta(abriu) { sandbox.__gameLaunch.ready('partida', abriu); },
    telaDeFalha: () => !classes.has('hidden'),
    avanca: corre,
    falhas: falhasVistas,
    ativo: () => sandbox.__gameLaunch.ativo,
  };
}

/* LW1 — aba oculta durante a carga. O cenário literal do defeito: o jogador clica em
   jogar, troca de aba, o rAF para (zero quadro, `state` travado em `countdown`) e o
   `setTimeout` de 60 s dispara de todo jeito. */
{
  const b = banco();
  b.arma();
  b.estadoDoJogo('countdown');   // game.start() já rodou; nenhum quadro ainda
  b.ocultar(true);
  b.avanca(180_000);             // três tetos de 60 s com a aba no fundo
  const d = `quadros 0   estado countdown   aba oculta 180 s   falhas ${b.falhas.length}`;
  if (b.falhas.length === 0) ok('LW1', 'aba oculta durante a carga não gera falha de lançamento', d);
  else nok('LW1', 'aba oculta durante a carga não gera falha de lançamento', `${d}   <- "${b.falhas[0].msg}"`);
}

/* LW2 — o mapa desenha durante a espera do kit HD com a contagem parada.
   O quadro tem de desarmar o watchdog mesmo com time = 0. */
{
  const b = banco();
  b.arma();
  b.estadoDoJogo('countdown');
  b.quadro(0);
  b.avanca(60_000);
  b.estadoDoJogo('roundEnd');                    // fim de rodada: 4 s fora de 'live'
  b.avanca(60_000);
  const d = `primeiro quadro com time = 0   falhas ${b.falhas.length}`;
  if (b.falhas.length === 0 && !b.ativo()) ok('LW2', 'o primeiro quadro desarma o watchdog com contagem parada', d);
  else nok('LW2', 'o primeiro quadro desarma o watchdog com contagem parada', d);
}

/* LW3 — ANTIVACUIDADE. Travamento de verdade: aba visível, nenhum quadro, nenhum
   progresso de carga. Esta cláusula tem que ficar VERDE inclusive nos mutantes: é ela
   que impede "consertar" o falso positivo desarmando o watchdog. */
{
  const b = banco();
  b.arma();
  b.estadoDoJogo(null);          // nem __game nasceu
  b.avanca(61_000);
  const d = `aba visível   quadros 0   progresso 0   falhas ${b.falhas.length}`;
  const certa = b.falhas.length === 1 && /tempo limite ao abrir partida/.test(b.falhas[0].msg);
  if (certa) ok('LW3', 'travamento real ainda falha (antivacuidade)', d);
  else nok('LW3', 'travamento real ainda falha (antivacuidade)', `${d}   esperado 1 com "tempo limite ao abrir partida"`);
}

/* LW4 — a SESSÃO INTEIRA do relatório de produção, não um instante dela. Sete minutos de
   MP em `rounds`, com o jogador jogando (quadros andando), GLB pingando de vez em quando
   (cada um renova o watchdog pela cláusula de rede lenta) e as rodadas girando
   countdown -> live -> roundEnd. O `ready()` NÃO é chamado aqui de propósito — no
   relatório real o lançamento seguia armado sete minutos depois do clique em `#mp-quick`. */
{
  const b = banco();
  b.arma();
  b.estadoDoJogo('countdown');
  for (let min = 0; min < 7; min++) {
    for (let i = 0; i < 60; i++) b.quadro();        // o jogador está jogando
    const ultimo = min === 6;
    b.estadoDoJogo(ultimo ? 'roundEnd' : 'live');
    if (!ultimo) b.carrega(2);                      // asset chegando: renova
    b.avanca(60_000);
  }
  const d = `7 min jogando   6 renovações por asset   7º tique em roundEnd   falhas ${b.falhas.length}`;
  if (b.falhas.length === 0) ok('LW4', 'sete minutos de partida aberta não geram nenhuma falha de lançamento', d);
  else nok('LW4', 'sete minutos de partida aberta não geram nenhuma falha de lançamento', `${d}   <- "${b.falhas[0].msg}"`);
}

/* LW6 — ANTIVACUIDADE DA LW1, e ela pegou um furo real durante este próprio conserto. A
   renovação por aba oculta é de graça UMA VEZ POR EPISÓDIO, não de graça para sempre: sem
   consumir o latch no `begin`, uma única troca de aba na sessão desarmava o watchdog pelo
   resto dela — e a LW1 ficaria verde exatamente do mesmo jeito. */
{
  const b = banco();
  b.arma();
  b.estadoDoJogo('countdown');
  b.ocultar(true);
  b.avanca(60_000);              // tique 1: aba oculta -> renova
  b.ocultar(false);              // o jogador voltou para a aba
  b.avanca(180_000);
  const d = `oculta 60 s, volta, 180 s à frente sem um quadro   falhas ${b.falhas.length}`;
  const certa = b.falhas.length === 1 && /tempo limite ao abrir partida/.test(b.falhas[0].msg);
  if (certa) ok('LW6', 'aba que ocultou e VOLTOU volta a poder falhar (antivacuidade da LW1)', d);
  else nok('LW6', 'aba que ocultou e VOLTOU volta a poder falhar (antivacuidade da LW1)', `${d}   esperado 1`);
}

/* LW7 — #671. O cenário LITERAL da migalha de produção: hub ligado, menu aberto, hub-quick
   oculto, e o jogador NAVEGANDO (troca de mapa/personagem/MP) — cada clique a menos de 3 s
   do tique. Antes: nenhuma das três condições de desarme acontecia e o watchdog accusava
   "tempo limite ao abrir menu" em quem estava usando o menu. Aqui: 10 tetos de 3 s com
   input recente = 0 falhas. */
{
  const b = banco();
  b.montaHub();
  b.interage();                  // o clique no JOGAR arma o watchdog
  for (let volta = 0; volta < 10; volta++) {
    b.avanca(2_900);             // navega (2,9 s depois do clique anterior: input recente)
    b.interage();
  }
  b.avanca(2_900);
  const d = `hub   menu aberto   hub-quick oculto   10 tiques de 3 s com input a cada 2,9 s   falhas ${b.falhas.length}`;
  if (b.falhas.length === 0) ok('LW7', 'no hub, navegar (input recente) não gera falha de menu (#671)', d);
  else nok('LW7', 'no hub, navegar (input recente) não gera falha de menu (#671)', `${d}   <- "${b.falhas[0].msg}"`);
}

/* LW8 — ANTIVACUIDADE DA LW7. Menu PARADO: hub ligado, menu aberto, hub-quick oculto e o
   jogador sem mexer em nada por mais de 3 s. Isso É travamento (a UI não respondeu ao
   clique) e tem que continuar falhando — senão "renovar por input" é só desarmar com
   outro nome. */
{
  const b = banco();
  b.montaHub();
  b.interage();                  // clique no JOGAR arma o watchdog; depois, silêncio
  b.avanca(4_000);
  const d = `hub   menu aberto   hub-quick oculto   4 s SEM input   falhas ${b.falhas.length}`;
  const certa = b.falhas.length === 1 && /tempo limite ao abrir menu/.test(b.falhas[0].msg);
  if (certa) ok('LW8', 'no hub, menu parado sem input ainda falha (antivacuidade da LW7)', d);
  else nok('LW8', 'no hub, menu parado sem input ainda falha (antivacuidade da LW7)', `${d}   esperado 1 com "tempo limite ao abrir menu"`);
}

/* LW10 — a partida abriu aos 142 s com a tela de falha por cima (27/12). */
{
  const abre = (antes, abriu) => { const b = banco(); b.arma(); b.estadoDoJogo(null); antes(b); const acesa = b.telaDeFalha(); b.pronta(abriu); return [acesa, b.telaDeFalha()]; };
  const tarde = abre((b) => b.avanca(61_000), true);
  const quebrada = abre((b) => b.falhaDeVerdade(), true);
  const abandonada = abre((b) => b.avanca(61_000), false);
  const depois = abre((b) => { b.avanca(61_000); b.falhaDeVerdade(); }, true);
  const d = `[na falha, depois do ready] abriu tarde ${tarde}   falha com causa ${quebrada}   abandonada ${abandonada}   teto e depois causa ${depois}`;
  const certa = String([tarde, quebrada, abandonada, depois]) === 'true,false,true,true,true,true,true,true';
  (certa ? ok : nok)('LW10', 'a tela de falha sai quando a partida abre tarde, e só nesse caso', d);
}

/* LW11 — um GLB grande a 48 KB/s passa do teto sem terminar nada. */
{
  const b = banco();
  b.arma(); b.estadoDoJogo(null);
  for (let s = 0; s < 180; s += 5) { b.recebe(); b.avanca(5_000); }
  const baixando = b.falhas.length;
  b.avanca(121_000);
  const d = `180 s recebendo pedaços, nenhum arquivo terminado: falhas ${baixando}   mais 121 s sem nada: falhas ${b.falhas.length}`;
  (baixando === 0 && b.falhas.length === 1 ? ok : nok)('LW11', 'arquivo que ainda baixa renova, e download parado falha', d);
}

/* LW12 — a contagem é feita pelo FileLoader vendorizado e pela classe Sfx de verdade, com o corpo aberto. */
{
  const THREE = await import('../../public/vendor/three.module.js');
  globalThis.location ||= { search: '' };
  const { Sfx } = await import('../../public/js/audio.js');
  globalThis.ProgressEvent ||= class { constructor(tipo, dados) { Object.assign(this, dados, { type: tipo }); } };
  const lstat = { loaded: 0, pedacos: 0 }, sfx = Object.create(Sfx.prototype);
  const fonte = MUT === 'threesurdo' ? SRC_PEDACOS.replace('_lstat.pedacos++; anda', 'anda') : MUT === 'somsurdo' ? SRC_PEDACOS.replace(/sfx\.aoReceber = .*/, '') : SRC_PEDACOS;
  if (['threesurdo', 'somsurdo'].includes(MUT) && fonte === SRC_PEDACOS) { console.error(`mutante ${MUT} não aplicou`); process.exit(2); }
  const original = THREE.FileLoader.prototype.load, fetchAntes = globalThis.fetch;
  new Function('THREE', '_lstat', 'sfx', fonte)(THREE, lstat, sfx);
  const corpo = () => { let fila; const fluxo = new ReadableStream({ start(c) { fila = c; } }); return { fluxo, manda: async (n) => { fila.enqueue(new Uint8Array(n)); await new Promise((r) => setTimeout(r, 15)); }, fecha: () => fila.close() }; };
  let glb, som, aberto, chamou = 0, bytes = 0, bytesSom = 0;
  try {
    glb = corpo(); globalThis.fetch = async () => new Response(glb.fluxo);
    const pronto = new Promise((r, x) => new THREE.FileLoader().setResponseType('arraybuffer').load('http://x/a.glb', r, () => { chamou += 1; }, x));
    await glb.manda(10); await glb.manda(20); aberto = lstat.pedacos;
    glb.fecha(); bytes = (await pronto).byteLength;
    som = corpo(); const antes = lstat.pedacos, lido = sfx._corpo(new Response(som.fluxo));
    await som.manda(30); aberto = [aberto, lstat.pedacos - antes];
    som.fecha(); bytesSom = (await lido).byteLength;
  } finally { THREE.FileLoader.prototype.load = original; globalThis.fetch = fetchAntes; }
  const usa = /decodeAudioData\(await this\._corpo\(res\)\)/.test(fs.readFileSync(path.join(RAIZ, 'public/js/audio.js'), 'utf8'));
  const d = `com o corpo aberto: GLB ${aberto[0]} pedaços, som ${aberto[1]}   quem chamou recebeu ${chamou}   bytes ${bytes}/30 e ${bytesSom}/30   tiro usa o leitor ${usa}`;
  (aberto[0] === 2 && aberto[1] === 1 && chamou === 2 && bytes === 30 && bytesSom === 30 && usa ? ok : nok)('LW12', 'cada pedaço recebido conta antes de o arquivo terminar', d);
}

/* LW13 — o `startGame`, a saída pelo menu e a queda de rede de verdade; só a carga fica na mão da régua. */
{
  const main = fs.readFileSync(MAIN, 'utf8'), lobby = fs.readFileSync(path.join(RAIZ, 'public/js/lobby-online.js'), 'utf8');
  const funcao = (fonte, nome) => {
    const i = fonte.indexOf(`function ${nome}(`), f = fonte.indexOf('\n}\n', i);
    if (i < 0 || f < 0) throw new Error(`LW13 não achou ${nome}`);
    return fonte.slice(i, f + 3);
  };
  const cena = async (historia) => {
    const b = banco(), cargas = [], s = b.sandbox;
    let solta = regiao(MAIN, 'launch-race');
    if (MUT === 'largasolto') solta = solta.replace(/\n[^\n]*abandona[^\n]*/, '');
    if (MUT === 'largasolto' && solta === regiao(MAIN, 'launch-race')) { console.error('mutante largasolto não aplicou'); process.exit(2); }
    b.estadoDoJogo(null);
    Object.assign(s, {
      AbortController, game: null, cenario: null, switchMode: false, mpSessao: null, telemetryGameContext: {}, _lstat: { loaded: 0, pedacos: 0 }, currentMap: 'x',
      app: { game: null }, hdPartida: { descarta() {} }, sfx: { stopRound() {} }, hideLoading() {}, show() {}, mpEncerrarSessao() {}, clearTelemetryGameContext() {}, sendTelemetry() {}, sendMatchEvent() {},
      mpDevolverEscolhaSp() {}, mpLimparIdentidade() {}, mpFecharBarraSpec() {}, mpTentarReconectar() {}, mpPararContagemProximo() {}, mpReconectando: false,
      _startGame: () => new Promise((chega, cai) => { cargas.push({ chega, cai }); }),
    });
    vm.runInContext([solta, `async ${funcao(main, 'startGame')}`, funcao(main, 'quitToMenu'), funcao(lobby, 'mpDesconectou')].join('\n'), s);
    await historia({ ...b, cargas, joga: () => { void s.startGame('E', 'a', 'B'); }, sai: () => s.quitToMenu(), cai: () => { s.mpSessao = {}; s.mpDesconectou(); }, respira: () => new Promise((r) => setImmediate(r)) });
    return b.falhas.map((f) => f.msg);
  };
  const casos = {
    'sair durante a espera': [0, async (c) => { c.joga(); c.avanca(5_000); c.sai(); c.avanca(120_000); }],
    'queda de rede durante a espera': [0, async (c) => { c.joga(); c.avanca(5_000); c.cai(); c.avanca(120_000); }],
    'sair e lançar de novo, e o novo trava': [1, async (c) => { c.joga(); c.avanca(5_000); c.sai(); c.joga(); c.cargas[0].chega(); await c.respira(); c.avanca(120_000); }],
    'sair e lançar de novo, e o novo abre': [0, async (c) => { c.joga(); c.avanca(5_000); c.sai(); c.joga(); c.cargas[0].chega(); await c.respira(); c.avanca(30_000); c.cargas[1].chega(); await c.respira(); c.avanca(120_000); }],
    'sem sair, travado': [1, async (c) => { c.joga(); c.avanca(120_000); }],
    'a carga quebra': [1, async (c) => { c.joga(); c.cargas[0].cai(new Error('peça quebrada')); await c.respira(); c.avanca(120_000); }],
  };
  const placar = [];
  let certa = true;
  for (const [nome, [quantas, historia]] of Object.entries(casos)) {
    const vistas = await cena(historia);
    const bate = vistas.length === quantas && vistas.every((m) => m.startsWith('Falha ao abrir partida: '));
    certa &&= bate;
    placar.push(`${bate ? '✓' : '✗'} ${nome}: ${vistas.length} de ${quantas}${bate ? '' : ` [${vistas.join(' | ')}]`}`);
  }
  (certa ? ok : nok)('LW13', 'lançamento largado não avisa depois, e o novo continua vigiado', placar.join('\n   '));
}

console.log(`\n${linhas.join('\n\n')}\n`);
if (MUT) console.log(`mutante aplicado: --mutante=${MUT}\n`);
console.log(falhas.length === 0
  ? 'PASSA (launch-watchdog-check) — 13/13 cláusulas'
  : `REPROVA (launch-watchdog-check) — ${falhas.join(', ')}`);
if (ESPERA) {
  const alvo = { sementrada: 'LW9', temporeal: 'LW2', telafica: 'LW10', mascara: 'LW10', sempedacos: 'LW11', threesurdo: 'LW12', somsurdo: 'LW12', largasolto: 'LW13', velhodesarma: 'LW13' }[MUT] || '';
  const mordeu = alvo && falhas.length === 1 && falhas[0] === alvo;
  console.log(`${mordeu ? 'MORDE' : 'CEGO '} ${alvo || 'mutante sem alvo'} (${MUT || 'ausente'})`);
  process.exit(mordeu ? 0 : 1);
}
process.exit(falhas.length === 0 ? 0 : 1);
