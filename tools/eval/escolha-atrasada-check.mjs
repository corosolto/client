/* EA1–EA8 — a tela de personagem baixa depois da abertura, e o jogador não fica parado esperando.
   Roda o main.js e o escolha-personagem.js REAIS num DOM do linkedom; jogo, sessão online e `import()` na mão da régua.
     EA1 com a tela baixada, M abre a seleção em solo e online, e VOLTAR retoma
     EA2 resposta atrasada não abre nada depois de retomar, sair, trocar de tela, de partida ou de sessão, ou acabar a
         partida; o pedido seguinte abre
     EA3 sem rede, a troca se desfaz, a tela de origem fica e o aviso tenta de novo; nenhuma rejeição solta
     EA4 dois cliques em JOGAR abrem a tela uma vez
     EA5 endereço que falhou não é pedido de novo: o navegador pode guardar a falha
     EA6 a tela desce antes do clique quando a splash sai, com fade ou removida (rota direta)
     EA7 "A arena não abriu" não cobre download em curso nem o aviso de falha, e aparece se o prazo acabar
     EA8 a resposta, boa ou ruim, só vale no lugar de onde saiu o clique: painel, passo, aba e rede do hub, e
         partida que o servidor ainda não encerrou
   Mutantes: --mutante=retomar-nao-encerra | outra-tela-nao-encerra | partida-ignorada | sessao-ignorada |
     fim-ignorado | troca-nao-se-desfaz | falha-nao-desfaz | falha-solta | sem-aviso | clique-dobrado | so-com-fade | mesma-url |
     painel-ignorado | passo-ignorado | aba-ignorada | rede-ignorada | servidor-ignorado | vigia-segue-na-falha |
     vigia-segue-no-sucesso | vigia-segue-no-cancelamento | download-conta-como-parado | download-sem-prazo | vigia-sem-foto |
     aviso-na-linha | aviso-fora-da-tela.
   Sem argumento roda a régua e todos eles. */
import { readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';
import { paginaDoJogo } from './lib/pagina-do-jogo.mjs';
import { carregarModuloComRetry } from '../../public/js/module-retry.js';

const ler = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const mut = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
const MUTANTES = {
  'retomar-nao-encerra': ['confirmables.push(() => { if (!game?.paused) encerraPedidoDeEscolha(); });', ''],
  'outra-tela-nao-encerra': ['function show(id) {\n  encerraPedidoDeEscolha();\n', 'function show(id) {\n'],
  'partida-ignorada': ['[game, mpSessao, menuSetup', '[mpSessao, menuSetup'],
  'sessao-ignorada': ['[game, mpSessao, menuSetup', '[game, menuSetup'],
  'fim-ignorado': ['[game?.state, mpSessao?.net?.snap?.state]', '[mpSessao?.net?.snap?.state]'],
  'servidor-ignorado': ['[game?.state, mpSessao?.net?.snap?.state]', '[game?.state]'],
  'painel-ignorado': [" menuSetup.classList.contains('open'), menuSetup.dataset.step,", ' menuSetup.dataset.step,'],
  'passo-ignorado': [" menuSetup.classList.contains('open'), menuSetup.dataset.step,", " menuSetup.classList.contains('open'),"],
  'aba-ignorada': [", $('main-menu').dataset.hubTab", ''],
  'rede-ignorada': [", $('main-menu').dataset.hubNet", ''],
  'vigia-segue-na-falha': ["switchMode = false; window.__gameLaunch?.ready('menu'); avisaEscolhaFalhou();", 'switchMode = false; avisaEscolhaFalhou();'],
  'vigia-segue-no-sucesso': ["  show('team-select');\n  window.__gameLaunch?.ready('menu');\n", "  show('team-select');\n"],
  'vigia-segue-no-cancelamento': ["pedidoDeEscolha = null; switchMode = false; window.__gameLaunch?.ready('menu');", 'pedidoDeEscolha = null; switchMode = false;'],
  'download-conta-como-parado': ["Date.now() - inicio < ESCOLHA_PRAZO_MS && 'rede-lenta'", 'false'],
  'download-sem-prazo': ["Date.now() - inicio < ESCOLHA_PRAZO_MS && 'rede-lenta'", "'rede-lenta'"],
  'vigia-sem-foto': ['!pedido.vale() ||', 'pedido !== pedidoDeEscolha ||'],
  'troca-nao-se-desfaz': ['  pedidoDeEscolha = null; switchMode = false;', '  pedidoDeEscolha = null;'],
  'falha-solta': ["    console.warn('[escolha]', erro);\n", '    throw erro;\n'],
  'falha-nao-desfaz': ["{ switchMode = false; window.__gameLaunch", '{ window.__gameLaunch'],
  'sem-aviso': ["ready('menu'); avisaEscolhaFalhou(); }", "ready('menu'); }"],
  'aviso-na-linha': ["$('btn-jogar').parentElement.after(aviso)", "$('btn-jogar').after(aviso)"],
  'aviso-fora-da-tela': ["  aviso.scrollIntoView({ block: 'nearest' });\n", ''],
  'clique-dobrado': ['    if (pedido !== pedidoDeEscolha) return false;\n', ''],
  'so-com-fade': [' vigia.observe(sp.parentNode, { childList: true });', ''],
  'mesma-url': ['`./escolha-personagem.js?retry=${Date.now()}`', "'./escolha-personagem.js'"],
};
if (mut && !MUTANTES[mut]) { console.error(`mutante desconhecido: ${mut}`); process.exit(2); }
let main = ler('public/js/main.js');
if (mut) {
  const [de, para] = MUTANTES[mut];
  if (main.split(de).length !== 2) { console.error(`MUTANTE ${mut} NAO APLICOU`); process.exit(2); }
  main = main.replace(de, () => para);
}

const trecho = (inicio, fim) => {
  const i = main.indexOf(inicio), j = main.indexOf(fim, i);
  if (i < 0 || j < 0 || main.indexOf(inicio, i + 1) >= 0) { console.error(`âncora sumiu ou repetiu: ${inicio}`); process.exit(2); }
  return main.slice(i, j);
};
const PAGINA = [
  trecho('const screens = [', '\nconst $ = id'),
  trecho('function quitToMenu() {', '\n/* ---------------- presença da CONTA'),
  trecho("$('btn-jogar').onclick = async", '\nlet restoreHubRoute'),
  trecho("$('team-back').onclick", '// A tela tem somente os dois times'),
  trecho('const adiantaTelas = ', "window.addEventListener('pointerdown', menuMusica.gesto)"),
].join('\n').replace(/\bimport\(/g, '__baixa(');
const LIGA_PAUSA = main.match(/^ {2}(game\.onPauseChange = .*)$/m)[1];
/* O painel do menu antigo e o vigia da página, como estão no jogo. */
const MENU = [trecho("let setupTitle = 'MATA-MATA';", '\nfunction openModeMap'), trecho('function closeSetup(back) {', '\n/* ---------------- menu wiring')].join('\n');
const HTML = paginaDoJogo();
const doHtml = (inicio, fim) => { const i = HTML.indexOf(inicio), j = HTML.indexOf(fim, i); if (i < 0 || j < 0) { console.error(`âncora sumiu do HTML: ${inicio}`); process.exit(2); } return HTML.slice(i, j); };
const LINHA_DO_JOGAR = `${doHtml('<div class="cs-setup-row">', '</div>')}</div>`;
const VIGIA = `${doHtml('var lancamento = {', '/* RÉGUA:launch-watchdog fim */')}
  window.__gameLaunch = lancamento;
  var __apertaJogar = function () { ${doHtml("lancamento.begin('menu', 3000", '/* RÉGUA:launch-watchdog menu fim */')} };`;
const TELA = ler('public/js/escolha-personagem.js').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const TELAS = ['main-menu', 'map-screen', 'team-select', 'char-select', 'settings-panel', 'howto-panel', 'ranking-panel', 'mp-panel', 'feedback-panel', 'support-panel', 'pause-menu', 'match-end'];
const BOTOES = ['btn-jogar', 'btn-team-e', 'btn-team-b', 'strip-up', 'strip-down', 'team-back', 'char-back', 'char-confirm', 'btn-resume', 'btn-pause-settings', 'btn-pause-controls', 'btn-restart', 'btn-quit', 'btn-again', 'btn-menu', 'hub-social-resume', 'setup-back', 'btn-profile', 'profile-back', 'profile-feedback'];
const TEXTOS = ['char-rarity', 'char-spec-name', 'char-spec-desc', 'char-attrs', 'char-info-name', 'char-info-blurb'];
const ELENCO = [{ id: 'ana', name: 'Ana', team: 'E', blurb: '' }, { id: 'beto', name: 'Beto', team: 'B', blurb: '' }];

function abrePagina({ online = false, emPartida = true } = {}) {
  const { document, Event } = parseHTML(`<!doctype html><html><body><div id="boot-splash"></div>
    ${TELAS.map((id) => `<div id="${id}" class="hidden">${id === 'pause-menu' ? '<div class="pause-actions"></div>' : ''}</div>`).join('')}
    <div id="char-list"></div>${TEXTOS.map((id) => `<p id="${id}"></p>`).join('')}
    ${BOTOES.map((id) => `<button id="${id}"></button>`).join('')}</body></html>`);
  const menu = document.getElementById('main-menu'), feitos = Object.fromEntries(['menu-setup', 'wallpaper', 'launch-error'].map((id) => [id, Object.assign(document.createElement('div'), { id })]));
  Object.assign(menu.dataset, { hubTab: 'jogar', hubNet: 'sp' }); menu.append(feitos['menu-setup'], feitos.wallpaper); document.body.append(feitos['launch-error']);
  feitos['menu-setup'].className = 'cs-setup open'; feitos['menu-setup'].dataset.step = 'match'; feitos['launch-error'].className = 'hidden';
  for (const id of ['setup-back', 'btn-jogar']) document.getElementById(id)?.remove();
  feitos['menu-setup'].insertAdjacentHTML('beforeend', LINHA_DO_JOGAR);
  const rolou = [], criar = document.createElement.bind(document);
  document.createElement = (tag) => Object.assign(criar(tag), { scrollIntoView() { if (this.isConnected) rolou.push(this.id); } });
  const pedidos = [], aberturas = [], vigias = [], teclas = [], relogio = [], nada = () => {}; let agora = 1e6;
  const vizinho = new Proxy(nada, { get: (_, nome) => (nome === Symbol.toPrimitive ? () => '' : nome === 'then' ? undefined : vizinho), apply: () => undefined });
  const partida = () => ({
    state: 'live', paused: false, player: { team: 'E' }, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B', playerCharId: 'ana', trocas: 0,
    setPaused(v) { this.paused = v; document.getElementById('pause-menu').classList.toggle('hidden', !v); this.onPauseChange?.(v); },
    resume() { this.setPaused(false); }, _factionOf: (lado) => lado, _switchTeam() { this.trocas++; }, dispose: nada, _requestLock: nada,
  });
  const ctx = vm.createContext({
    console: { ...console, warn: nada }, document, location: { href: 'http://jogo/' }, performance, URL,
    setTimeout: (fn, ms) => relogio.push({ em: agora + ms, fn }), clearTimeout: (n) => { if (n) relogio[n - 1].fn = null; }, Date: { now: () => agora },
    $: (id) => document.getElementById(id), addEventListener: (tipo, fn) => { if (tipo === 'keydown') teclas.push(fn); },
    reporta: () => ({}), mostraFalha: () => document.getElementById('launch-error').classList.remove('hidden'), consoleErroNativo: null, nickEl: { focus: nada }, csItems: [], matchMode: 'rounds', modoEscolhido: false,
    HUB_ENABLED: false, screensVistas: aberturas, tr: (t) => t, frase: (t) => t, VERSION: 'teste',
    sfx: vizinho, ui: vizinho, menuMusica: vizinho, host: vizinho, sfxReady: { then: nada }, factionArtReady: Promise.resolve(), localStorage: { setItem: nada },
    MutationObserver: class { constructor(aviso) { this.aviso = aviso; } observe(alvo, o) { vigias.push({ alvo, o, aviso: this.aviso }); } disconnect() {} },
    CHARACTERS: ELENCO, podeNoLado: (c, lado) => c.team === lado, charWeapon: () => 'ak', GLB_CHARS: new Set(), hasModel: () => false, previewUsesStills: () => true, staticPreviews: false,
    FACTION_NAME: {}, ICONE_CADEADO_PASSE: '', personagemTravado: () => false, nivelDoPersonagem: () => null, personagemLivre: (c) => c, ladoValido: (_, lado) => lado,
    carregarModuloComRetry, confirmGate: () => 'confirma', CONFIRM_MAX_MS: 1, cenario: null, navOnly: false, howtoReturn: '', submitted: false,
    __baixa: (url) => new Promise((ok, erro) => pedidos.push({ url, ok: () => ok(ctx.__tela), falha: () => erro(new TypeError(`Failed to fetch dynamically imported module: ${url}`)) })),
    ...Object.fromEntries(['returnPreviewToSelection', 'stopMapPreviews', 'clearCompactPreviews', 'stopHiddenPreview', 'pvStopVideo', 'pvSetChar', 'pvSetVideo', 'stopMapPreview', 'applyHomeWall', 'focusMenu', 'syncHomeCharacter', 'abrirMultiplayer',
      'hideLoading', 'mpEncerrarSessao', 'limpaContextoPartida', 'abreAjustes', 'startGame', 'partialPayload', 'markCurrent', 'setEnemyPickMode', 'activeModeId', 'urlDeSaidaDoCenario', 'setMapMode', 'applySetupWall', 'hubNavigate', 'preloadCharacterAssets', 'portraitUrl', 'snapThumb', 'buildCharacterModel'].map((nome) => [nome, nada])),
  });
  ctx.window = ctx; document.visibilityState = 'visible';
  vm.runInContext(VIGIA, ctx);
  ctx.abreAjustes = () => vm.runInContext("show('settings-panel')", ctx);
  vm.runInContext(`var game = null, mpSessao = null, escolhaSpAntesDoMp = null, currentTeam = 'E', currentFaction = 'E', currentEnemyFaction = 'B', currentChar = 'ana', selChar = null;
    function descartaJogo() { game?.dispose(); }
    function soltarPartida() { game = null; }
    var __tela = (() => { ${TELA}\nreturn { setTeamStep, pickTeam, selectChar, ensureTeamPreviews, ligaEscolhaDoPersonagem }; })();
    const menuSetup = $('menu-setup');
    ${MENU}
    ${PAGINA}
    var __show = show; show = (id) => { if (id) screensVistas.push(id); return __show(id); };
    var __estado = () => ({ switchMode, currentTeam });
    var __entra = (nova, sessao) => { game = nova; mpSessao = sessao; ${LIGA_PAUSA}; armSwitchHook(); show(null); };`, ctx);
  const sessao = () => ({ net: { aceitaPersonagem: () => true, pedirPersonagem: nada } });
  const entra = () => ctx.__entra(partida(), online ? sessao() : null);
  if (emPartida) entra(); else ctx.show('main-menu');
  aberturas.length = 0;
  const visivel = (id) => !document.getElementById(id).classList.contains('hidden');
  return {
    ctx, pedidos, aberturas, visivel, entra, sessao, estado: () => ctx.__estado(),
    menu, lugar: () => [menu.dataset.hubTab, menu.dataset.hubNet, feitos['menu-setup'].classList.contains('open'), feitos['menu-setup'].dataset.step].join('/'),
    M: () => ctx.game.onRequestSwitch(), clica: (id) => document.getElementById(id).onclick(),
    jogar: () => { ctx.__apertaJogar(); document.getElementById('btn-jogar').onclick(); },
    esc: () => teclas.forEach((fn) => fn({ key: 'Escape', preventDefault: nada })),
    clicaFora: () => document.getElementById('wallpaper').dispatchEvent(new Event('pointerdown', { bubbles: true })),
    passa: (ms) => { const ate = agora + ms; for (;;) { const p = relogio.filter((x) => x.fn && x.em <= ate).sort((a, b) => a.em - b.em)[0]; if (!p) break; agora = p.em; const fn = p.fn; p.fn = null; fn(); } agora = ate; },
    erroGeral: () => visivel('launch-error'),
    aviso: () => document.getElementById('escolha-falhou'), rolou,
    baixou: async () => { await folga(); pedidos.splice(0).forEach((p) => p.ok()); await folga(); },
    caiu: async () => { for (let i = 0; i < 3; i++) { await folga(); pedidos.splice(0).forEach((p) => p.falha()); await new Promise((ok) => { setTimeout(ok, 400); }); } await folga(); },
    splash: (como) => {
      const sp = document.getElementById('boot-splash'), pai = sp.parentNode;
      if (como === 'fade') sp.classList.add('gone'); else sp.remove();
      for (const v of vigias) if (como === 'fade' ? v.alvo === sp && v.o.attributes : v.alvo === pai && v.o.childList) v.aviso([]);
    },
  };
}
const folga = async () => { for (let i = 0; i < 4; i++) await new Promise((ok) => { setImmediate(ok); }); };

const falhas = [], soltas = [];
process.on('unhandledRejection', (erro) => soltas.push(erro.message));
const cobra = (id, ok, msg) => { if (!ok) falhas.push(`${id} ${msg}`); };
const casos = [];
for (const online of [false, true]) {
  const onde = online ? 'online' : 'solo', modo = online ? 'mp' : true;
  casos.push(async () => {
    const p = abrePagina({ online });
    p.M(); await p.baixou();
    cobra('EA1', p.visivel('char-select') && p.ctx.game.paused && p.estado().switchMode === modo, `${onde}: M não abriu a seleção com a partida pausada (telas ${p.aberturas}, troca ${p.estado().switchMode})`);
    p.clica('char-back');
    cobra('EA1', !p.visivel('char-select') && !p.ctx.game.paused && p.estado().switchMode === false, `${onde}: VOLTAR não retomou`);
  });
  const encerra = {
    'retomar pelo botão': (p) => p.clica('btn-resume'),
    'retomar por fora do botão': (p) => p.ctx.game.setPaused(false),
    'retomar e pausar de novo': (p) => { p.ctx.game.setPaused(false); p.ctx.game.setPaused(true); },
    'abrir as configurações': (p) => p.clica('btn-pause-settings'),
    'sair para o menu': (p) => p.ctx.quitToMenu(),
    'recomeçar a partida': (p) => p.entra(),
    'trocar de partida sem trocar de tela': (p) => { p.ctx.game = { ...p.ctx.game }; },
    'acabar a partida': (p) => { p.ctx.game.state = 'matchEnd'; },
    ...(online && { 'trocar de sessão': (p) => { p.ctx.mpSessao = p.sessao(); } }),
  };
  for (const [como, faz] of Object.entries(encerra)) casos.push(async () => {
    const p = abrePagina({ online });
    p.M(); await folga(); faz(p); const antes = p.estado().currentTeam;
    const pausada = p.ctx.game?.paused; await p.baixou();
    const e = p.estado();
    cobra('EA2', !p.aberturas.includes('char-select') && e.switchMode === false && e.currentTeam === antes && p.ctx.game?.paused === pausada, `${onde}, ${como}: a resposta atrasada abriu ${p.aberturas.join(' > ') || 'nada'}, troca ${e.switchMode}, lado ${antes}→${e.currentTeam}`);
    if (como === 'sair para o menu') { cobra('EA2', p.visivel('main-menu'), `${onde}: sair não deixou o menu`); return; }
    p.entra(); p.aberturas.length = 0; p.M(); await p.baixou();
    cobra('EA2', p.aberturas.join() === 'char-select' && p.estado().switchMode === modo, `${onde}, depois de ${como}: o pedido seguinte abriu ${p.aberturas.join(' > ') || 'nada'}`);
  });
  casos.push(async () => {
    const p = abrePagina({ online });
    p.M(); await p.caiu();
    cobra('EA3', p.estado().switchMode === false && p.visivel('pause-menu') && p.aberturas.length === 0, `${onde}: a falha deixou troca ${p.estado().switchMode} e telas ${p.aberturas.join(' > ') || 'nenhuma'}`);
    cobra('EA3', p.aviso()?.closest('#pause-menu'), `${onde}: a pausa não avisa que a tela não baixou`);
    p.aviso()?.onclick(); await p.baixou();
    cobra('EA3', p.visivel('char-select') && p.estado().switchMode === modo && !p.aviso(), `${onde}: tentar de novo não abriu a seleção`);
  }, async () => {
    const p = abrePagina({ online });
    p.M(); await p.caiu(); p.clica('btn-resume');
    cobra('EA3', !p.aviso() && !p.ctx.game.paused, `${onde}: retomar depois da falha deixou o aviso`);
    p.M(); await p.baixou();
    cobra('EA3', p.visivel('char-select'), `${onde}: M depois da falha não abriu`);
  });
}
casos.push(async () => {
  const p = abrePagina({ emPartida: false });
  p.clica('btn-jogar'); await p.caiu();
  cobra('EA3', p.visivel('main-menu') && p.aberturas.length === 0 && p.aviso()?.closest('#main-menu'), `JOGAR sem rede: telas ${p.aberturas.join(' > ') || 'nenhuma'}, aviso ${Boolean(p.aviso())}`);
  cobra('EA3', p.rolou.join() === 'escolha-falhou', 'JOGAR sem rede: em tela baixa o aviso nasce abaixo da dobra e a página não rola até ele');
  cobra('EA3', p.aviso() && !p.aviso().closest('.cs-setup-row'), 'JOGAR sem rede: o aviso entrou na linha de VOLTAR e JOGAR e espreme os dois');
  p.aviso()?.onclick(); await p.baixou();
  cobra('EA3', p.visivel('team-select') && !p.aviso(), 'JOGAR: tentar de novo não abriu os times');
}, async () => {
  const p = abrePagina({ emPartida: false });
  p.clica('btn-jogar'); p.clica('btn-jogar'); await p.baixou();
  cobra('EA4', p.aberturas.join() === 'team-select', `dois cliques em JOGAR abriram ${p.aberturas.join(' > ') || 'nada'}`);
}, async () => {
  const p = abrePagina({ emPartida: false });
  p.clica('btn-jogar'); await folga(); p.ctx.show('settings-panel'); p.aberturas.length = 0; await p.baixou();
  cobra('EA2', p.aberturas.length === 0, `JOGAR e depois configurações: a resposta atrasada abriu ${p.aberturas}`);
}, ...['fade', 'removida'].map((como) => async () => {
  const p = abrePagina({ emPartida: false });
  p.splash(como); await folga();
  cobra('EA6', p.pedidos.length === 1, `splash ${como}: ${p.pedidos.length} pedido(s) da tela antes do clique (esperado 1)`);
}), async () => {
  const p = abrePagina(); const urls = [];
  p.M(); await folga(); urls.push(...p.pedidos.map((x) => x.url)); p.pedidos.splice(0).forEach((x) => x.falha());
  await new Promise((ok) => { setTimeout(ok, 400); }); urls.push(...p.pedidos.map((x) => x.url));
  cobra('EA5', new Set(urls).size === 2, `depois da falha pediu ${urls.join(' e ')}`);
  await p.baixou();
  cobra('EA5', p.visivel('char-select'), 'a segunda tentativa baixou e a seleção não abriu');
});
/* EA7: o vigia de 3 s da página, com o relógio na mão. */
casos.push(async () => {
  const p = abrePagina({ emPartida: false });
  p.jogar(); await p.caiu(); p.passa(9000);
  cobra('EA7', p.aviso() && !p.erroGeral(), 'JOGAR sem rede: o erro geral cobriu o aviso de tentar de novo');
  p.aviso()?.onclick(); p.passa(9000);
  cobra('EA7', !p.erroGeral(), 'tentar de novo com rede lenta: o erro geral apareceu com o download andando');
  await p.baixou(); cobra('EA7', p.visivel('team-select'), 'tentar de novo não abriu os times');
}, async () => {
  const p = abrePagina({ emPartida: false });
  p.jogar(); await folga(); p.passa(5000);
  cobra('EA7', !p.erroGeral(), 'rede lenta, 5 s parado: o erro geral apareceu com o download andando');
  await p.baixou(); p.passa(9000); cobra('EA7', p.visivel('team-select') && !p.erroGeral(), 'rede lenta: a resposta não abriu os times');
}, async () => {
  const p = abrePagina({ emPartida: false });
  p.jogar(); await folga(); p.passa(70000);
  cobra('EA7', p.erroGeral(), 'download que nunca termina: nada avisou em 70 s');
  await p.caiu(); cobra('EA7', p.aviso() && !p.erroGeral(), 'a rede caiu depois do prazo: o erro geral ficou por cima do aviso');
}, async () => {
  const p = abrePagina({ emPartida: false });
  p.jogar(); await folga(); p.passa(70000); await p.baixou();
  cobra('EA7', p.visivel('team-select') && !p.erroGeral(), 'a resposta chegou depois do prazo: os times abriram por baixo do erro geral');
}, async () => {
  const p = abrePagina({ emPartida: false });
  p.jogar(); await folga(); p.passa(70000); p.ctx.show('settings-panel');
  cobra('EA7', !p.erroGeral(), 'desistiu depois do prazo: o erro geral ficou na tela');
}, async () => {
  const p = abrePagina({ emPartida: false });
  p.jogar(); await folga(); p.clica('setup-back'); p.passa(70000);
  cobra('EA7', !p.erroGeral(), 'desistiu e ficou no menu: o erro geral cobrou um download que ninguém espera');
});
/* EA8: mudou de lugar sem trocar de tela. */
for (const [como, faz] of Object.entries({
  'voltar': (p) => p.clica('setup-back'),
  'abrir o perfil': (p) => p.clica('btn-profile'),
  'Esc': (p) => p.esc(),
  'clicar fora do painel': (p) => p.clicaFora(),
  'trocar a aba do hub': (p) => { p.menu.dataset.hubTab = 'ranking'; },
  'trocar a rede do hub': (p) => { p.menu.dataset.hubNet = 'mp'; },
})) for (const fim of ['baixou', 'caiu']) casos.push(async () => {
  const p = abrePagina({ emPartida: false });
  p.jogar(); await folga(); faz(p); const onde = p.lugar(); await p[fim]();
  cobra('EA8', p.aberturas.length === 0 && !p.aviso() && p.lugar() === onde, `JOGAR, ${como}, resposta que ${fim}: abriu ${p.aberturas.join(' > ') || 'nada'}, aviso ${Boolean(p.aviso())}, lugar ${onde}→${p.lugar()}`);
});
for (const fim of ['baixou', 'caiu']) casos.push(async () => {
  const p = abrePagina({ online: true });
  p.M(); await folga(); p.ctx.mpSessao.net.snap = { state: 'matchEnd' }; await p[fim]();
  cobra('EA8', p.aberturas.length === 0 && !p.aviso() && p.estado().switchMode === false && p.ctx.game.state === 'live', `online, fim avisado pelo servidor com a pausa aberta, resposta que ${fim}: abriu ${p.aberturas.join(' > ') || 'nada'}, aviso ${Boolean(p.aviso())}, troca ${p.estado().switchMode}`);
}, async () => {
  const p = abrePagina({ online: true });
  p.M(); await folga(); p.ctx.game.state = 'roundEnd'; p.ctx.mpSessao.net.snap = { state: 'countdown' }; await p.baixou();
  cobra('EA8', p.visivel('char-select'), 'online, a rodada virou durante o download: a seleção pedida não abriu');
});
await Promise.all(casos.map((caso) => caso().catch((erro) => falhas.push(`EA0 caso quebrou: ${erro.stack.split('\n').slice(0, 2).join(' ')}`))));
await folga();
cobra('EA3', soltas.length === 0, `${soltas.length} rejeição(ões) sem tratamento: ${soltas[0]}`);

if (falhas.length) {
  console.error(`escolha-atrasada${mut ? ` [mutante ${mut}]` : ''}: ${falhas.length} FALHA(S)`);
  for (const f of falhas) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`escolha-atrasada: EA1–EA8 verde (${casos.length} casos)`);
if (!mut) {
  const roda = (nome) => new Promise((ok) => { execFile(process.execPath, [fileURLToPath(import.meta.url), `--mutante=${nome}`], (erro, _, stderr) => ok({ nome, status: erro?.code ?? 0, stderr })); });
  const vivos = [];
  for (const { nome, status, stderr } of await Promise.all(Object.keys(MUTANTES).map(roda))) {
    const morto = status === 1 && stderr.startsWith(`escolha-atrasada [mutante ${nome}]:`) && !stderr.includes('EA0');
    if (!morto) vivos.push(nome);
    console.log(`  ${morto ? 'morto' : 'VIVO '} ${nome} ${(stderr.match(/✗ (.{0,150})/) || ['', `saída ${status}`])[1]}`);
  }
  if (vivos.length) process.exit(1);
}
