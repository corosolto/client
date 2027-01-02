/* HU1: ofertas do host governam cada acesso, inclusive com host parcial.
   HU2: ida, recarga e saída de cenário conservam a página estática e sua subpasta.
   Sem limiar visual: o contrato é presença/ausência e igualdade de URL (ADR 0010). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';
import { hostEmNode } from './lib/host-em-node.mjs';
import { provaMutantes } from './lib/prova-mutantes.mjs';

const bruto = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const LOBBY = 'public/js/tp/lobby.js', ROTAS = 'public/js/rotas.js', CENARIOS = 'public/js/cenarios.js', RESULTADO = 'public/js/tp/resultado.js', ABRE = 'public/jogo/abre.js';
const mutantes = {};
for (const [secao, oferta] of Object.entries({ loja: 'loja', ranking: 'ranking', comunidade: 'social', sobre: 'telas', feedback: 'telas', apoie: 'telas' })) {
  mutantes[`entrada-${secao}`] = [ABRE, `${secao}: '${oferta}'`, `${secao}: null`, 'HU2'];
}
for (const linha of bruto(LOBBY).split('\n')) {
  const m = linha.match(/\{ id: '([^']+)', oferta: '([^']+)'/);
  if (m) mutantes[`${linha.includes('compacto:') || /fino:|sobre|feedback|apoie/.test(linha) ? 'mais' : 'aba'}-${m[1]}`] = [LOBBY, linha, linha.replace(`oferta: '${m[2]}', `, ''), 'HU1'];
}
for (const seletor of ['#hub-account-login', '#hub-shop', '#hub-ranking', '#btn-ranking', '#hub-community', '#hub-social-resume', '#btn-pause-community', ...['loja', 'ranking', 'comunidade'].map((s) => `.hub-tabs [data-hub-tab="${s}"]`)]) {
  mutantes[`acesso-${seletor}`] = [LOBBY, `'${seletor}'`, "'[data-mutante]'", 'HU1'];
}
Object.assign(mutantes, {
  'amigos-cabecalho': [LOBBY, "if (host.oferece('social')) header.appendChild(amigos);", 'header.appendChild(amigos);', 'HU1'],
  'amigos-painel': [LOBBY, "if (host.oferece('social')) dir.appendChild(painel);", 'dir.appendChild(painel);', 'HU1'],
  quests: [LOBBY, "if (!host.oferece('loja')) return null;", '', 'HU1'],
  skins: [LOBBY, "if (!host.oferece('loja')) return;", '', 'HU1'],
  novidades: [LOBBY, "if (!host.oferece('telas')) { play.appendChild(esq); return; }", '', 'HU1'],
  'login-quests': [LOBBY, "host.oferece('conta') && ", '', 'HU1'],
  'rota-do-site': [ROTAS, 'const estatico = paginaDoJogo(atual.pathname);', 'const estatico = false;', 'HU2'],
  'recarga-sem-query': [ROTAS, "u.pathname !== '/' && !paginaDoJogo(u.pathname)", "u.pathname !== '/'", 'HU2'],
  'cenario-na-raiz': [CENARIOS, "if (!paginaDoJogo(url.pathname)) url.pathname = '/';", "url.pathname = '/';", 'HU2'],
  'resultado-lobby': [RESULTADO, "if (paginaDoJogo(location.pathname)) { voltarAoJogo(); return; }", '', 'HU3'],
  'resultado-mapa': [RESULTADO, "if (paginaDoJogo(location.pathname)) { voltarAoJogo('mapas'); return; }", '', 'HU3'],
  'resultado-revanche': [RESULTADO, "jogar.addEventListener('click', () => $('btn-again')?.click());", '', 'HU3'],
  'sem-ajustes-no-mais': [LOBBY, "{ id: 'ajustes', rotulo: 'AJUSTES', compacto: host.oferece('telas'), ir: () => $('hub-settings')?.click() },", '', 'HU1'],
  'resultado-reentra-sala': [RESULTADO, "    saida.searchParams.delete('sala');\n", '', 'HU3'],
  'secao-sem-host': [ABRE, "if (oferta && !host.oferece(oferta)) {", 'if (false) {', 'HU2'],
  'guardas-tardias': [LOBBY, '  ocultarAcessosSemHost();', '', 'HU1'],
});
provaMutantes(import.meta.url, Object.fromEntries(Object.entries(mutantes).map(([nome, [, , , id]]) => [nome, new RegExp(`^✗ ${id} `)])));
const mutante = process.argv.find((s) => s.startsWith('--mutante='))?.slice(10);
if (mutante && !mutantes[mutante]) throw new Error(`mutante desconhecido: ${mutante}`);
const le = (p) => {
  const texto = bruto(p), [alvo, antes, depois] = mutantes[mutante] || [];
  if (p !== alvo) return texto;
  assert.equal(texto.split(antes).length, 2, `mutante não encaixa: ${mutante}`);
  return texto.replace(antes, depois);
};
const modulo = (s) => import(`data:text/javascript;base64,${Buffer.from(s).toString('base64')}`);
const { HOST_VAZIO } = await modulo(le('public/js/host.js'));
const R = await modulo(le('public/js/rotas.js'));
const C = await modulo(le('public/js/cenarios.js').replace("'./rotas.js'", `'data:text/javascript;base64,${Buffer.from(le('public/js/rotas.js')).toString('base64')}'`));
const falhas = [];
const cobra = (id, fn) => { try { fn(); console.log(`✓ ${id}`); } catch (e) { falhas.push(id); console.error(`✗ ${id}: ${e.message}`); } };
const superficies = {
  ranking: ['[data-tp-aba="ranking"]', '[data-tp-mais="ranking"]', '#hub-ranking', '.hub-tabs [data-hub-tab="ranking"]'],
  loja: ['[data-tp-aba="loja"]', '[data-tp-aba="armario"]', '#tp-lobby-quests', '#tp-lobby-skins', '#hub-shop', '.hub-tabs [data-hub-tab="loja"]'],
  social: ['[data-tp-aba="cla"]', '[data-tp-mais="cla"]', '[data-tp-mais="amigos"]', '#tp-lobby-amigos', '#tp-lobby-online-amigos', '#hub-community', '.hub-tabs [data-hub-tab="comunidade"]', '#btn-pause-community'],
  conta: ['#hub-account-login'],
  passe: ['[data-tp-aba="passe"]'],
  telas: ['[data-tp-mais="sobre"]', '[data-tp-mais="feedback"]', '[data-tp-mais="apoie"]', '[data-tp-mais="privacidade"]', '[data-tp-mais="termos"]', '[data-tp-mais="excluir"]', '[data-tp-mais="docs"]', '[data-tp-mais="mapa"]', '#tp-lobby-novidades'],
};
function lobby(ofertas, guest = false, home = 'hub') {
  const { document } = parseHTML(le('public/jogo/index.html'));
  for (const t of document.querySelectorAll('template[data-tela]')) t.outerHTML = le(`public/jogo/telas/${t.dataset.tela}.html`);
  document.documentElement.dataset.homeUi = home;
  const header = document.querySelector('.hub-header');
  header.append(document.getElementById('hub-account-login'));
  header.insertAdjacentHTML('beforeend', '<nav class="hub-tabs"><button data-hub-tab="jogar"></button><button data-hub-tab="loja"></button><button data-hub-tab="ranking"></button><button data-hub-tab="comunidade"></button></nav>');
  header.append(document.getElementById('btn-ranking'), document.getElementById('hub-social-resume'));
  header.append(document.getElementById('btn-pause-community'));
  document.getElementById('hub-social-resume').hidden = false;
  header.insertAdjacentHTML('beforeend', '<div id="treta-quests"><div data-quest="jogar"><h4>Jogar</h4><strong>T$ 1</strong><small>0 / 1</small></div></div>');
  // Os painéis ficam expostos na fixture: a ocultação do HTML estático não pode passar pela guarda.
  for (const id of ['hub-shop', 'hub-community', 'hub-ranking']) header.append(document.getElementById(id));
  document.getElementById('hub-account-login').dataset.state = guest ? 'guest' : 'account';
  const ctx = vm.createContext({
    document, host: { ...HOST_VAZIO, oferece: (s) => ofertas.includes(s) },
    tr: (s) => s, frase: (s) => s, LANG: 'pt', VERSION: 'fixture',
    wallpaperJavaporcos: () => '', RESUMO_ONDAS: '', anunciarJavaporcos() {}, montarPainelFlavio: () => null,
    window: {}, innerWidth: 1200, innerHeight: 800, location: { search: '?auto=E,' },
    localStorage: { getItem: () => null }, matchMedia: () => ({ matches: false, addEventListener() {} }),
    getComputedStyle: () => ({ display: 'block', getPropertyValue: () => '' }),
    addEventListener() {}, setTimeout() {}, setInterval() {}, requestAnimationFrame() {},
    MutationObserver: class { observe() {} disconnect() {} }, URLSearchParams, console,
  });
  vm.runInContext(le(LOBBY).replace(/^import .*;\n/gm, '').replace('export function ligar', 'function ligar'), ctx);
  ctx.ligar({ ...awaitLobby, passe: { ...awaitLobby.passe, estado: () => ({ claimable: [] }) }, vitrine: { skins: () => ({ itens: [{ id: 'pack-dourado', name: 'Pack', poster: 'fixture.webp' }] }), abrir() {} } });
  const mais = document.getElementById('tp-lobby-mais-menu');
  if (mais) mais.hidden = false;
  return document;
}
const awaitLobby = await HOST_VAZIO.telas.doLobby();
const presente = (d, s) => [...d.querySelectorAll(s)].some((e) => !e.closest('[hidden]'));
const secoes = Object.keys(superficies);
cobra('HU1 ajustes continuam no menu sem host', () => assert(presente(lobby([]), '#tp-lobby-mais') && presente(lobby([]), '[data-tp-mais="ajustes"]')));
cobra('HU1 pausa sem social no menu legado', () => assert.equal(presente(lobby([], false, 'legacy'), '#btn-pause-community'), false));
const site = await hostEmNode();
for (const s of secoes) cobra(`HU1 site oferece ${s}`, () => assert.equal(site.host.oferece(s), true));
for (const ofertas of [[], secoes, ...secoes.map((s) => secoes.filter((x) => x !== s))]) {
  let d;
  try { d = lobby(ofertas); } catch (e) { cobra('HU1 montagem', () => { throw e; }); continue; }
  for (const [secao, seletores] of Object.entries(superficies)) for (const s of seletores) {
    cobra(`HU1 ${ofertas.includes(secao) ? 'com' : 'sem'} ${secao} ${s}`, () => assert.equal(presente(d, s), ofertas.includes(secao)));
  }
  cobra('HU1 o jogo continua disponível', () => assert(presente(d, '[data-tp-aba="jogar"]') && presente(d, '#hub-settings')));
}
for (const ofertas of [secoes, secoes.filter((s) => s !== 'conta')]) {
  const d = lobby(ofertas, true);
  cobra(`HU1 login nas quests ${ofertas.includes('conta')}`, () => assert.equal([...d.querySelectorAll('#tp-lobby-quests button')].some((e) => e.textContent.includes('ENTRE PARA')), ofertas.includes('conta')));
}
for (const [secao, s] of [['ranking', '#btn-ranking'], ['social', '#hub-social-resume']]) {
  cobra(`HU1 acesso legado ${s}`, () => assert.equal(presente(lobby([]), s), false));
}
for (const caminho of ['/jogo/', '/jogo/index.html', '/portal/pacote/jogo/', '/portal/pacote/jogo/index.html']) {
  const base = `https://jogo.test${caminho}?map=piscina_treta&personagem=bonzo&ref=prova#volta`;
  for (const estado of [{}, { secao: 'jogar', partida: 'multiplayer', servidor: 'privado' }, { secao: 'jogar', janela: 'mapas' }, { secao: 'jogar', janela: 'personagens' }, { secao: 'jogar', janela: 'perfil' }, { secao: 'jogar', janela: 'confirmar' }, { janela: 'configuracoes' }]) {
    cobra(`HU2 ${caminho} ${JSON.stringify(estado)}`, () => {
      const url = R.urlDoEstado(estado, base);
      assert.equal(url.pathname, caminho);
      assert.deepEqual(R.estadoDaUrl(url), estado);
      for (const k of ['map', 'personagem', 'ref']) assert.equal(url.searchParams.get(k), new URL(base).searchParams.get(k));
      assert.equal(url.hash, '#volta');
    });
  }
  cobra(`HU2 saída de cenário ${caminho}`, () => {
    const entrada = new URL(base);
    for (const [k, v] of Object.entries({ cenario: 'piscina-vestiario-canto', auto: 'E,', tela: 'vitoria', janela: 'mapas' })) entrada.searchParams.set(k, v);
    const url = new URL(C.urlDeSaidaDoCenario(entrada.href));
    assert.equal(url.pathname, caminho);
    for (const k of ['cenario', 'auto', 'tela', ...R.CHAVES_DE_TELA]) assert.equal(url.searchParams.has(k), false);
  });
}
for (const rota of R.ROTAS_HUB) cobra(`HU2 site ${rota.caminho}`, () => assert.equal(R.urlDoEstado(rota.estado, 'https://site.test/').pathname, rota.caminho));
for (const [secao, oferta] of Object.entries({ loja: 'loja', ranking: 'ranking', comunidade: 'social', sobre: 'telas', feedback: 'telas', apoie: 'telas' })) {
  for (const oferecida of [false, true]) cobra(`HU2 entrada ${secao} oferecida=${oferecida}`, () => {
    let url = new URL(`https://jogo.test/portal/pacote/jogo/?secao=${secao}&social=friends&map=piscina_treta&personagem=professor`);
    vm.runInNewContext(le(ABRE).split('Promise.all(')[0].replace(/^import .*;\n/gm, ''), {
      URL, CHAVES_DE_TELA: R.CHAVES_DE_TELA, host: { oferece: (s) => s === oferta && oferecida },
      location: url, history: { replaceState: (_, __, nova) => { url = new URL(nova); } },
    });
    assert.equal(url.pathname, '/portal/pacote/jogo/');
    assert.equal(url.searchParams.get('secao'), oferecida ? secao : null);
    for (const k of ['map', 'personagem']) assert(url.searchParams.has(k));
  });
}
for (const caminho of ['/', '/jogo/', '/portal/pacote/jogo/index.html']) {
  for (const acao of ['jogar', 'outro', 'lobby']) cobra(`HU3 ${caminho} ${acao}`, () => {
    const { document, HTMLElement } = parseHTML(`<html><body>${bruto('public/jogo/telas/fim.html')}<button id="hub-map-change"></button></body></html>`);
    HTMLElement.prototype.focus = () => {};
    const fim = document.getElementById('match-end'), observadores = [], cliques = [];
    for (const id of ['btn-again', 'btn-menu', 'hub-map-change']) document.getElementById(id).addEventListener('click', () => cliques.push(id));
    let destino;
    const location = { href: `https://jogo.test${caminho}?cenario=piscina-vestiario-canto&auto=E,&tela=vitoria&sala=BR-7K3M&map=piscina_treta`, pathname: caminho, assign: (u) => { destino = u; } };
    const ctx = vm.createContext({
      document, location, URL, window: { __game: { state: 'matchEnd', player: { kills: 1, deaths: 0 }, playerTeam: 'E', roundsWon: { E: 1, B: 0 } } },
      host: HOST_VAZIO, tr: (s) => s, timesComTerritorio: () => null,
      ...R, ...C, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, addEventListener() {},
      getComputedStyle: () => ({ getPropertyValue: () => '0' }), setTimeout: (fn) => fn(),
      MutationObserver: class { constructor(fn) { observadores.push(fn); } observe() {} },
    });
    vm.runInContext(le(RESULTADO).replace(/^import .*;\n/gm, '').replace('export function ligar', 'function ligar'), ctx);
    ctx.ligar();
    fim.className = 'screen win';
    for (const fn of observadores) fn();
    document.querySelector(`.tp-res__${acao}`).click();
    if (acao === 'jogar') { assert.deepEqual(cliques, ['btn-again']); return; }
    if (caminho === '/') { assert.deepEqual(cliques, acao === 'outro' ? ['btn-menu', 'hub-map-change'] : ['btn-menu']); assert.equal(destino, undefined); return; }
    assert(destino, 'o resultado não navegou');
    assert.equal(destino.pathname, caminho);
    assert.equal(destino.searchParams.get('map'), 'piscina_treta');
    for (const k of ['cenario', 'auto', 'tela', 'sala']) assert.equal(destino.searchParams.has(k), false);
    assert.deepEqual(R.estadoDaUrl(destino), { secao: 'jogar', ...(acao === 'outro' ? { janela: 'mapas' } : {}) });
  });
}
process.exitCode = falhas.length ? 1 : 0;
