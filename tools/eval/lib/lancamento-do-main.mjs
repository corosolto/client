// O lançamento de verdade do main.js e a entrada na sala do lobby-online.js, com import(), rede e tela na mão da régua.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ler = (nome) => readFileSync(new URL(`../../../public/js/${nome}`, import.meta.url), 'utf8');
const MAIN = ler('main.js');
export const LOBBY = ler('lobby-online.js');
const trecho = (fonte, de, ate, inclui = false) => {
  const i = fonte.indexOf(de), f = fonte.indexOf(ate, i + de.length);
  assert.ok(i > 0 && f > i, `trecho encontrado: ${de}`);
  return fonte.slice(i, inclui ? f + ate.length : f);
};

export const espera = () => new Promise((ok) => { setImmediate(ok); });

export const mutante = (de, para) => Object.assign((t) => t.replace(de, para), { nome: de });
/* Do fim do cenário do menu até a busca antecipada, com cenário, rede e imagem soltos à mão pela régua. */
export function abertura({ celular }, muda = (t) => t) {
  const fonte = muda(MAIN), ordem = [], solta = {}, imagens = [];
  if (muda.nome && fonte === MAIN) throw new Error(`o mutante não encaixa: ${muda.nome}`);
  const segura = (nome) => new Promise((ok) => { solta[nome] = ok; });
  const nada = () => {}, estilo = { setProperty: nada }, no = { style: estilo };
  const cenario = celular ? Promise.resolve() : segura('cenario');
  const ctx = vm.createContext({
    MOBILE_AUTO: celular, menuBackdropSettled: cenario, moduleSequencingReady: cenario, VERSION: '1', console: { warn: nada },
    _splashSetReady: () => ordem.push('splash'), importa: (arquivo) => { ordem.push(arquivo); return segura(arquivo); },
    fetch: () => segura('lista'), $: () => no, document: { querySelector: () => no },
    getComputedStyle: (_no, parte) => ({ display: parte === '::after' ? 'none' : 'block', backgroundImage: 'linear-gradient(red, blue), url("/img/papel.webp")' }),
    Image: class { set src(url) { imagens.push(this); this.url = url; } },
    WALLS: ['/img/a.webp'], LOADING_WALLS: ['/img/b.webp'], _wallVisit: 0, _wallK: 0, applySplashWallpaper: nada, refreshWallpapers: nada,
  });
  vm.runInContext([
    trecho(fonte, 'let _partidaDescendo = null;', '\n/* RÉGUA:boot-module-sequencing início'),
    trecho(fonte, 'const papeisSorteados = ', 'then(adiantaPartida);', true),
  ].join('\n').replaceAll("import('./", "importa('./"), ctx);
  return { ordem, solta, imagens };
}

const CONTEUDO = { './partida-na-tela.js': 'Game', './hud-partida.js': 'montaHud', './netgame.js': 'makeNetcode' };

/* `muda` estraga o main.js; `lobby` estraga o lobby-online.js. `sockets` guarda cada sessão aberta. */
export function lancador(muda = (t) => t, lobby = (t) => t) {
  const fonte = muda(MAIN), sala = lobby(LOBBY);
  if (muda.nome && fonte === MAIN) throw new Error(`o mutante não encaixa: ${muda.nome}`);
  if (lobby.nome && sala === LOBBY) throw new Error(`o mutante não encaixa: ${lobby.nome}`);
  const lancamento = trecho(fonte, 'async function _startGame(', '\n  const modoEfetivoLancamento');
  const nascimento = trecho(fonte, '  const { Game, montaHud, makeNetcode } = await baixaPartida();', '/* RÉGUA:launch-race nascimento fim */', true);
  const pedidos = [], nascidas = [], telas = [], modais = [], sockets = [], avisos = [], prontos = [];
  const importa = (arquivo) => new Promise((ok, falha) => { pedidos.push({ arquivo, ok, falha }); });
  const nada = () => {};
  const painel = { hidden: false, classes: new Set(), classList: { contains: (c) => painel.classes.has(c) } };
  const ctx = vm.createContext({
    importa, console: { log: nada, warn: nada, error: nada }, AbortController, URLSearchParams, setTimeout, clearInterval,
    game: null, cenario: null, currentMap: 'praca_poderes', matchMode: 'rounds', mpSessao: null, telemetryGameContext: {},
    MAPS: { praca_poderes: {}, ferro_velho: {} }, matchRounds: () => 5, sanitizeRounds: Number, _lstat: { loaded: 0, pedacos: 0, phase: null },
    ehMapaJavaporcos: () => false, testMode: true, continuaPartida: false, navOnly: false, params: new URLSearchParams(),
    settings: {}, settingsDaPartida: {}, renderer: null, textures: null, sfx: { stopRound: nada }, camera3p: null, miraLente: null,
    playerSkinId: null, playerEyewearId: null, playerGloveId: null, playerWeaponSkins: {}, playerKnifeSkinId: null, side: 'E', faction: 'E', enemyFac: 'B',
    $: () => ({ value: '' }), TOUCH: false, matchRoster: null, matchWeapons: null, economia: false,
    recordMatchStats: nada, trainingEnabled: () => false, sendTrainingFrames: nada, location: { search: '' },
    hideLoading: () => telas.push('sem carregamento'), clearTelemetryGameContext: nada, mpEncerrarSessao: nada,
    show: (id) => { telas.push(id); painel.classes[id === 'mp-panel' ? 'delete' : 'add']('hidden'); },
    document: { pointerLockElement: null, fullscreenElement: null, getElementById: () => painel },
    __gameLaunch: { begin: nada, ready: nada, fail: (erro) => modais.push(erro.message) },
    // o que o lobby usa em volta da entrada
    CHARACTERS: [{ id: 'a', team: 'E' }], contagem: { entrouNoMp: nada }, mpTimerLista: 0, tr: (t) => t, frase: (t) => t,
    mpNoAtual: { nome: 'Teste', ping: 1, online: true, url: 'wss://teste/ws' }, mpErro: (texto, denovo) => avisos.push({ texto, denovo }), mpEstado: nada, mpEl: () => painel,
    obterMpTicket: async () => 'ticket', montarChatSala: () => null, noServeMapaParado: () => false, sendTelemetry: nada, sendMatchEvent: nada,
    mpGuardarEscolhaSp: nada, mpDevolverEscolhaSp: nada, mpPararContagemProximo: nada, mpFecharBarraSpec: nada, mpLimparIdentidade: nada,
    mpAtualizarBarraSpec: nada, mpMostrarIdentidade: nada, mpPedirPersonagemPreferido: nada, transitionSlot: nada, mpPreCarregarProximo: nada,
    abrirMultiplayer: async () => {}, insistirNaReconexao: async ({ entrar }) => { await entrar(); return 'na-sala'; },
    NetClient: class {
      constructor() { this.meta = { roster: [], roundsMax: 5 }; this.yourEnt = 1; sockets.push(this); }
      async connect() { return { map: 'praca_poderes', partida: 1, yourTeam: 'E', yourEnt: 1, faccaoE: 'E', faccaoB: 'B', roster: [] }; }
      avisarPronto(partida) { prontos.push(partida); }
      close() { this.fechado = true; }
    },
  });
  ctx.window = ctx;
  ctx.app = Object.defineProperties({}, Object.fromEntries([['game', 'game'], ['currentMap', 'currentMap'], ['matchMode', 'matchMode']]
    .map(([nome, global]) => [nome, { get: () => ctx[global], set: (v) => { ctx[global] = v; } }])));
  vm.runInContext([
    trecho(fonte, '/* RÉGUA:launch-race início', '/* RÉGUA:launch-race fim */', true),
    trecho(fonte, 'let _partidaDescendo = null;', '\nif (MOBILE_AUTO)'),
    trecho(fonte, 'async function startGame(', 'async function _startGame('),
    `${lancamento}\n  const sessao = online ? mpSessao : null;\n${nascimento}\n}`,
    trecho(fonte, 'function quitToMenu() {', '\n}\n', true),
    'let mpConectando = false, mpReconectando = false;',
    trecho(sala, 'async function mpEntrar(', '/* PRÓXIMO MAPA NO PLACAR'),
    trecho(sala, 'async function mpMontarPartida(', '\n}\n', true),
    trecho(sala, 'function mpDesconectou() {', '/* Barra do espectador'),
    trecho(sala, 'function mpEncerrarSessao() {', '\n}\n', true),
    'Object.assign(window, { startGame, quitToMenu, adiantaPartida, mpEntrar });',
  ].join('\n').replaceAll("import('./", "importa('./"), ctx);
  class Game { constructor(o) { this.mapa = o.mapId; this.online = !!o.net; this.recebeu = o; nascidas.push(o.mapId); } dispose() {} }
  const valor = { Game, montaHud: () => 'hud', makeNetcode: () => 'rede' };
  const chega = () => pedidos.splice(0).forEach((p) => p.ok({ [CONTEUDO[p.arquivo]]: valor[CONTEUDO[p.arquivo]] }));
  const cai = () => pedidos.splice(0).forEach((p) => p.falha(new TypeError('Failed to fetch dynamically imported module')));
  return { ctx, pedidos, nascidas, telas, modais, sockets, avisos, prontos, valor, chega, cai };
}
