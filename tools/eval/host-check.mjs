/* HC1–HC8 — o contrato entre o jogo e quem o hospeda (docs/adr/0010-host.md).
     HC1 o host vazio responde a tudo, e nome fora do contrato é erro na abertura
     HC2 todo `host.seção.método` usado no jogo existe no contrato, e o menu resolve a rotação na chamada
     HC3 o host-site.js executado com os módulos reais troca todo método do contrato, e cada método que
         grava dado do jogador faz o seu pedido: o que fica com a resposta vazia vira silêncio no site
     HC4 a página carrega host-site.js antes do main.js, os dois em ordem de documento, e só o
         import map fala o endereço do host.js (dois endereços = dois contratos, o jogo fica vazio);
         tela que só abre por clique fica fora do fecho estático da abertura inteira, módulo embutido incluso
     HC5 rotas do hub e perfil usam a mesma página
     HC6 o host do site, rodando em Node, manda cada sinal de uma partida terminada e da revanche
         abandonada: rota, evento, ordem e vínculo (lib/sinais-da-partida.mjs)
     HC7 a tela do ranking diz que está carregando até baixar, e só acusa falha quando o módulo falha
     HC8 o lobby só usa partes que o host vazio tem, e o site entrega todas elas
   Mutantes: --mutante=sem-linha | ordem-trocada | host-async | host-direto | metodo-inventado |
     metodo-esquecido | vazia-<seção>, uma por seção do contrato | calada-<gravação>, uma por linha de GRAVA |
     registrar-indefinido | registrar-local | partida-sem-token | foto-sem-token | conta-vazia-no-fim | loja-vazia-no-fim | ranking-esquecido |
     ranking-na-abertura | escolha-na-abertura | ranking-pelo-site | ranking-pela-raiz | ranking-embutido | ranking-sem-espera | ranking-falha-muda | loja-esquecida | secao-esquecida | aceita-tudo |
     aceita-herdado | aceita-indefinido | instala-pela-metade | oferece-tudo | oferece-nada | parte-inventada |
     parte-esquecida | hasown-na-secao | hasown-no-metodo | id-reusado | rotacao-capturada |
     um `sem-…` por sinal da partida. Sem argumento roda a régua e todos eles. */
import { readFileSync, readdirSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { runInNewContext } from 'node:vm';
import { parse } from 'acorn';
import { moduleCacheManifest } from '../../scripts/module-cache.mjs';
import { hostEmNode } from './lib/host-em-node.mjs';
import { julgaSinais } from './lib/sinais-da-partida.mjs';
import { STORE_GLOVES } from '../../public/js/data/glove-skin-definitions.js';

const ler = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const mut = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
const LINHA_HOST = "<script type=\"module\" src={`/js/host-site.js?v=${V}-${JS_REV}`} is:inline></script>\n";
const ANCORA_DEPOIS = '<script type="module" src={`/js/gameplay-recorder.js';
const LUVA = STORE_GLOVES.find((l) => l.ready);
const DO_JOGADOR = { uid: 'navegador', token: 'token-guardado' };
/* O que grava ou consulta dado do jogador no servidor: método, como a régua chama, rota e o que o pedido tem de levar. */
const GRAVA = {
  registro: ['ranking', 'registrar', ({ ranking }) => ranking.registrar({ nick: 'fulano', redes: { x: 'fulano' }, saveSocials: true, clearSocials: true }), 'register', { ...DO_JOGADOR, nick: 'fulano', socials: { x: 'fulano' }, saveSocials: true, clearSocials: true }],
  foto: ['ranking', 'enviarFoto', ({ ranking }) => ranking.enviarFoto('fulano', 'imagem'), 'avatar', { ...DO_JOGADOR, nick: 'fulano', image: 'imagem' }],
  cla: ['ranking', 'cla', ({ ranking }) => ranking.cla(), 'clans', { ...DO_JOGADOR, action: 'me' }],
  fim: ['ranking', 'partidaTerminou', ({ ranking }) => ranking.partidaTerminou({ kills: 7 }), 'submit-match', { ...DO_JOGADOR, kills: 7 }],
  saida: ['ranking', 'partidaAbandonada', ({ ranking }) => ranking.partidaAbandonada({ kills: 5 }), 'submit-match', { ...DO_JOGADOR, kills: 5 }],
  'aba-fechada': ['ranking', 'partidaAbandonada', ({ ranking }) => ranking.partidaAbandonada({ kills: 4 }, { fechando: true }), 'submit-match', { ...DO_JOGADOR, kills: 4 }],
  reenvio: ['ranking', 'reenviar', ({ ranking }, { guardado }) => { guardado.set('awpbr_pending_submit', '{"kills":3}'); return ranking.reenviar(); }, 'submit-match', { kills: 3 }],
  batida: ['ranking', 'ligar', ({ ranking }, { relogio }) => { const antes = relogio.length; ranking.ligar({ game: {}, registeredNick: 'fulano', testMode: false }); return relogio[antes]?.(); }, 'heartbeat', { ...DO_JOGADOR, nick: 'fulano' }],
  presenca: ['conta', 'presente', ({ conta }) => conta.presente(), 'social', { action: 'presence', uid: 'navegador' }],
  opiniao: ['conta', 'enviarOpiniao', ({ conta }) => conta.enviarOpiniao({ message: 'oi' }), 'feedback', { message: 'oi' }],
  entrada: ['conta', 'iniciar', ({ conta }) => conta.iniciar({ aoAbrir() {}, aoTrocar() {} }), 'social-auth', null],
  'dia-do-passe': ['passe', 'iniciar', ({ passe }) => passe.iniciar({ aoMudar() {} }), 'passe', null],
  equipar: ['loja', 'equipar', async ({ loja }) => { await loja.iniciar({ aoEquipar() {}, aoMudar() {} }); return loja.equipar(LUVA.id); }, 'treta', { action: 'equip', skinId: LUVA.id }],
  desequipar: ['loja', 'desequipar', ({ loja }) => loja.desequipar(), 'treta', { action: 'unequip' }],
};
const LINHA_SITE = ler('public/js/host-site.js').match(/^usarHost\(.*$/m)[0];
const MUTANTES = {
  'sem-linha': ['pagina', LINHA_HOST, ''],
  'ordem-trocada': ['pagina', LINHA_HOST, '', ANCORA_DEPOIS, LINHA_HOST + ANCORA_DEPOIS],
  'host-async': ['pagina', '<script type="module" src={`/js/host-site.js', '<script type="module" async src={`/js/host-site.js'],
  'host-direto': ['pagina', LINHA_HOST, `<script type="module" src="/js/host.js" is:inline></script>\n${LINHA_HOST}`],
  'metodo-inventado': ['main', "host.medicao.marco('splash_ready');", "host.medicao.marcou('splash_ready');"],
  'rotacao-capturada': ['main', 'const startVisibleRotation = (...args) => host.midia.girar(...args);', 'const startVisibleRotation = host.midia.girar.bind(host.midia);'],
  'metodo-esquecido': ['medicao', '  partidaFechada: sendTelemetry,\n', ''],
  'registrar-indefinido': ['ranking', '  registrar,\n', '  registrar: undefined,\n'],
  'registrar-local': ['ranking', '  registrar,\n', '  registrar: async ({ nick }) => ({ ok: true, nick, local: true }),\n'],
  'partida-sem-token': ['ranking', '({ uid: getAnonId(), token: getToken(), ...partida })', '({ uid: getAnonId(), ...partida })'],
  'foto-sem-token': ['ranking', 'nick, token: getToken(), image: imagem', 'nick, image: imagem'],
  'conta-vazia-no-fim': ['conta', "import { api }", "import { HOST_VAZIO } from './host.js';\nimport { api }", "enviarOpiniao: (opiniao) => api('/api/feedback', opiniao),\n", "enviarOpiniao: (opiniao) => api('/api/feedback', opiniao),\n  ...HOST_VAZIO.conta,\n"],
  'loja-vazia-no-fim': ['loja', "import { passeDebugAtivo }", "import { HOST_VAZIO } from './host.js';\nimport { passeDebugAtivo }", '  desequipar: desequiparTretaSkin,\n', '  desequipar: desequiparTretaSkin,\n  ...HOST_VAZIO.loja,\n'],
  'ranking-esquecido': ['ranking', '  reenviar: retryPending,\n', ''],
  'ranking-na-abertura': ['ranking', "import { getAnonId }", "import './host-ranking-tela.js';\nimport { getAnonId }"],
  'ranking-pelo-site': ['site', "import { usarHost }", "import './host-ranking-tela.js';\nimport { usarHost }"],
  'ranking-pela-raiz': ['main', "import { host } from './host.js';", "import '/js/host-ranking-tela.js?v=1';\nimport { host } from './host.js';"],
  'ranking-embutido': ['pagina', LINHA_HOST, `<script type="module" is:inline>\nimport './js/host-ranking-tela.js';\n</script>\n${LINHA_HOST}`],
  'ranking-sem-espera': ['ranking', '  espera(caixa);\n', ''],
  'ranking-falha-muda': ['ranking', '.catch(semTela(caixa))', ''],
  'escolha-na-abertura': ['main', "import { catsDe } from './mapcat.js';", "import { catsDe } from './mapcat.js';\nimport './escolha-personagem.js';"],
  'loja-esquecida': ['loja', '  oculos: equippedTretaEyewear,\n', ''],
  'secao-esquecida': ['site', 'medicao, ranking,', 'medicao,'],
  'oferece-tudo': ['host', 'return oferecidas.has(qual);', 'return true;'],
  'oferece-nada': ['host', '    oferecidas.add(qual);\n', ''],
  'parte-inventada': ['menu', 'doSite.placar.montar();', 'doSite.placar.desenhar();'],
  'parte-esquecida': ['site', '        pronto: () => esperarPasse(passe),\n', ''],
  'aceita-tudo': ['host', 'if (!Object.prototype.hasOwnProperty.call(HOST_VAZIO[qual], metodo)) throw', 'if (false) throw'],
  'aceita-herdado': ['host', 'if (!Object.prototype.hasOwnProperty.call(HOST_VAZIO[qual], metodo)) throw', 'if (!(metodo in HOST_VAZIO[qual])) throw'],
  'aceita-indefinido': ['host', "if (typeof fn !== 'function') throw", 'if (false) throw'],
  'hasown-na-secao': ['host', 'Object.prototype.hasOwnProperty.call(HOST_VAZIO, qual)', 'Object.hasOwn(HOST_VAZIO, qual)'],
  'hasown-no-metodo': ['host', 'Object.prototype.hasOwnProperty.call(HOST_VAZIO[qual], metodo)', 'Object.hasOwn(HOST_VAZIO[qual], metodo)'],
  'instala-pela-metade': ['host', '    for (const [metodo, fn] of', '    host[qual] = secao({ ...HOST_VAZIO[qual], ...metodos });\n    for (const [metodo, fn] of'],
  'sem-lote-de-escolhas': ['medicao', '  escolhasDaPartida: _picks,', '  escolhasDaPartida() {},'],
  'sem-funil-inicio': ['medicao', "    _funnel('match_start', _tipoDaPartida());\n", ''],
  'sem-telemetria-inicio': ['medicao', '    if (!continua) sendGameStarted();\n', ''],
  'sem-contagem-inicio': ['medicao', "    if (!continua) contagem.partidaIniciada({ map: mapa, mode: modo, game: online ? 'mp' : 'sp' });\n", ''],
  'sem-telemetria-fim': ['medicao', '    sendTelemetry();\n    sendMatchEvent(venceu', '    sendMatchEvent(venceu'],
  'sem-partida-fim': ['medicao', "    sendMatchEvent(venceu ? 'won' : 'lost');\n", ''],
  'sem-funil-fim': ['medicao', "    _funnel('match_end', _tipoDaPartida());\n", ''],
  'sem-contagem-fim': ['medicao', "    contagem.partidaTerminada({ map: mapa, mode: modo, game: online ? 'mp' : 'sp' });\n", ''],
  'sem-telemetria-saida': ['medicao', '  partidaFechada: sendTelemetry,', '  partidaFechada() {},'],
  'sem-partida-saida': ['medicao', "    sendMatchEvent('quit');\n", ''],
  'sem-funil-saida': ['medicao', "    if (contaNoFunil) _funnel('quit', _tipoDaPartida());\n", ''],
  'sem-revanche-na-telemetria': ['medicao', '    telemetrySent = false;', '    telemetrySent = _matchEventSent;'],
  'inicio-invertido': ['medicao', "    _funnel('match_start', _tipoDaPartida());\n", '', '    if (!continua) sendGameStarted();\n', "    if (!continua) sendGameStarted();\n    _funnel('match_start', _tipoDaPartida());\n"],
  'id-reusado': ['medicao', '    _matchEventId = clientUuid();', '    _matchEventId ||= clientUuid();'],
};
for (const [, secao] of ler('public/js/host.js').split('export const HOST_VAZIO')[1].matchAll(/^ {2}(\w+): secao\(/gm)) {
  MUTANTES[`vazia-${secao}`] = ['site', 'import { usarHost }', 'import { usarHost, HOST_VAZIO }', LINHA_SITE, LINHA_SITE.replace(new RegExp(`\\b${secao}\\b(?=[, ])`), `${secao}: HOST_VAZIO.${secao}`)];
}
for (const [nome, [secao, metodo]] of Object.entries(GRAVA)) {
  MUTANTES[`calada-${nome}`] = ['site', LINHA_SITE, LINHA_SITE.replace(new RegExp(`\\b${secao}\\b(?=[, ])`), `${secao}: { ...${secao}, async ${metodo}() { return null; } }`)];
}
MUTANTES['calada-aba-fechada'] = ['ranking', "    if (fechando) sendJsonKeepalive('/api/submit-match', comIdentidade(partida));\n    else void", '    if (!fechando) void'];
if (mut && !MUTANTES[mut]) { console.error(`mutante desconhecido: ${mut}`); process.exit(2); }
const fontes = {
  pagina: ler('src/pages/index.astro'), main: ler('public/js/main.js'), lobby: ler('public/js/lobby-online.js'), menu: ler('public/js/tp/lobby.js'),
  medicao: ler('public/js/host-medicao.js'), ranking: ler('public/js/host-ranking.js'),
  conta: ler('public/js/host-conta.js'), loja: ler('public/js/host-loja.js'), host: ler('public/js/host.js'), site: ler('public/js/host-site.js'),
};
if (mut) {
  const [alvo, ...trocas] = MUTANTES[mut];
  for (let i = 0; i < trocas.length; i += 2) {
    if (fontes[alvo].split(trocas[i]).length !== 2) { console.error(`MUTANTE ${mut} NAO APLICOU`); process.exit(2); }
    fontes[alvo] = fontes[alvo].replace(trocas[i], () => trocas[i + 1]);
  }
}

/* host-ranking.js com a rede e o `import()` da tela na mão da régua. */
const rankingEmNode = (texto) => import(`data:text/javascript;base64,${Buffer.from(texto
  .replace(/^import '\.\/host-ranking-tela\.js';$/m, '')
  .replace(/^import .*client-id\.js';$/m, "const getAnonId = () => 'navegador';").replace(/^import .*host-api\.js';$/m, 'const api = async () => null, getToken = () => null, sendJsonKeepalive = () => {};')
  .replace("import('./host-ranking-tela.js')", 'globalThis.__telaDoRanking()')).toString('base64')}`);
const falhas = [], avisa = console.warn;
const cobra = (id, ok, msg) => { if (!ok) falhas.push(`${id} ${msg}`); };
const enderecoDoHost = `data:text/javascript;base64,${Buffer.from(fontes.host).toString('base64')}`;
const { HOST_VAZIO, host, usarHost } = await import(enderecoDoHost);
const secoes = Object.entries(HOST_VAZIO).filter(([, v]) => typeof v === 'object');

for (const [nome, metodos] of secoes) for (const [metodo, fn] of Object.entries(metodos)) {
  let erro = null;
  try { fn(); } catch (e) { erro = e; }
  cobra('HC1', typeof fn === 'function' && !erro, `host vazio: ${nome}.${metodo} não responde neutro (${erro?.message || typeof fn})`);
}
const recusa = (x) => { try { usarHost(x); return false; } catch { return true; } };
cobra('HC1', recusa({ nome: 'x', inventada: {} }), 'usarHost aceitou seção fora do contrato');
cobra('HC1', recusa({ nome: 'x', medicao: { inventado() {} } }), 'usarHost aceitou método fora do contrato');
cobra('HC1', recusa({ nome: 'x', medicao: { toString() {} } }), 'usarHost aceitou método herdado de Object como se fosse do contrato');
cobra('HC1', recusa({ nome: 'x', medicao: { contou: undefined } }), 'usarHost aceitou método sem função: a falha só apareceria no meio da partida');
cobra('HC1', recusa({ nome: 'x', medicao: { marco: () => 'meio', inventado() {} } }) && host.medicao.marco() === undefined && host.nome === 'vazio', 'usarHost recusou mas deixou parte instalada');
cobra('HC1', secoes.every(([qual]) => host.oferece(qual) === false), 'o host vazio diz que oferece alguma seção');
usarHost({ nome: 'teste', medicao: { marco: () => 'meu' } });
cobra('HC1', host.nome === 'teste' && host.medicao.marco() === 'meu' && host.medicao.contou() === undefined, 'usarHost não troca só o que a plataforma preencheu');
cobra('HC1', secoes.every(([qual]) => host.oferece(qual) === (qual === 'medicao')), 'host.oferece não diz exatamente o que a plataforma entregou');
cobra('HC1', (() => { try { host.oferece('inventada'); return false; } catch { return true; } })(), 'host.oferece aceitou seção fora do contrato');

{
  const completo = Object.fromEntries(secoes);
  const parcial = { ...completo, api: { url: () => 'https://api.exemplo.test' } };
  let aviso = '';
  try { usarHost({ nome: 'estrito', ...parcial }, { estrito: true }); } catch (e) { aviso = e.message; }
  cobra('HC1', aviso.includes('api.buscarComRetry') && host.nome === 'teste' && !host.oferece('api'),
    'modo estrito deve nomear a capacidade ausente e preservar o host anterior');
}

{ // Chromium 89–92 abre o jogo sem Object.hasOwn (eval:boot B9, #718)
  const original = Object.getOwnPropertyDescriptor(Object, 'hasOwn');
  const erro = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
  delete Object.hasOwn;
  try {
    const antigo = await import(`${enderecoDoHost}#sem-hasown`);
    const inventada = erro(() => antigo.usarHost({ nome: 'x', inventada: {} })), inventado = erro(() => antigo.usarHost({ nome: 'x', medicao: { inventado() {} } }));
    const valida = erro(() => antigo.usarHost({ nome: 'antigo', medicao: { marco: () => 'meu' } }));
    cobra('HC1', !valida && antigo.host.medicao.marco() === 'meu', `sem Object.hasOwn o usarHost não liga o host: ${valida}`);
    cobra('HC1', inventada.startsWith('host: seção') && inventado.startsWith('host: medicao.inventado'), `sem Object.hasOwn a recusa não diz o que está fora do contrato: ${inventada} | ${inventado}`);
  } finally { Object.defineProperty(Object, 'hasOwn', original); }
}

const arquivosDoJogo = ['', 'tp/'].flatMap((pasta) => readdirSync(new URL(`../../public/js/${pasta}`, import.meta.url)).filter((f) => f.endsWith('.js') && !f.startsWith('host')).map((f) => pasta + f));
let usos = 0;
for (const arquivo of arquivosDoJogo) {
  const texto = arquivo === 'main.js' ? fontes.main : arquivo === 'lobby-online.js' ? fontes.lobby : ler(`public/js/${arquivo}`);
  if (!/from '\.\.?\/host\.js'/.test(texto)) continue;
  for (const [, secao, metodo] of texto.matchAll(/\bhost\.(\w+)\.(\w+)/g)) {
    usos++;
    cobra('HC2', typeof HOST_VAZIO[secao]?.[metodo] === 'function', `${arquivo} usa host.${secao}.${metodo}, que não está no contrato`);
  }
}
cobra('HC2', usos > 0, 'nenhum uso de host encontrado: a régua não sabe medir');

{
  const linha = fontes.main.match(/^const startVisibleRotation = .+;$/m)?.[0];
  const hostDaProva = { ...HOST_VAZIO };
  const iniciar = linha && runInNewContext(`${linha}\nstartVisibleRotation;`, { host: hostDaProva });
  const avancar = () => {}, visivel = () => true, parar = () => {};
  hostDaProva.midia = {
    girar(passo, quando) {
      if (this === hostDaProva.midia && passo === avancar && quando === visivel) return parar;
    },
  };
  cobra('HC2', iniciar?.(avancar, visivel) === parar, 'main.js deve consultar a rotação do host na chamada');
}

const loja = { authenticated: true, accountId: 'conta', wallet: { balance: 0 }, inventory: [{ skin_id: LUVA.id }], catalog: [{ id: LUVA.id, slot: 'glove', model_path: LUVA.model, available: true }] };
const partes = { 'host.js': fontes.host, 'host-medicao.js': fontes.medicao, 'host-ranking.js': fontes.ranking, 'host-conta.js': fontes.conta, 'host-loja.js': fontes.loja, 'host-site.js': fontes.site };
const abreSite = (opcoes) => hostEmNode({ fontes: partes, ...opcoes }).catch((erro) => { cobra('HC3', false, `host-site.js não executa: ${erro.message}`); return null; });
const daLoja = await abreSite({ pagina: true, cofre: { awpbr_token: DO_JOGADOR.token }, responde: (rota) => (rota === 'treta' ? loja : rota === 'register' ? { ok: true, nick: 'fulano' } : {}) });
if (daLoja) {
  for (const [secao, metodos] of secoes) {
    const mudos = Object.keys(metodos).filter((metodo) => typeof daLoja.host[secao][metodo] !== 'function' || daLoja.host[secao][metodo] === daLoja.HOST_VAZIO[secao][metodo]);
    cobra('HC3', mudos.length === 0, `host-site.js executado deixa ${secao} com a resposta do host vazio: ${mudos.join(', ')}`);
  }
  for (const [secao, metodo, chama, rota, leva] of Object.values(GRAVA)) {
    const antes = daLoja.chamadas.length;
    let resposta;
    try { resposta = await chama(daLoja.host, daLoja); } catch (erro) { cobra('HC3', false, `${secao}.${metodo} quebrou: ${erro.message}`); }
    await new Promise((ok) => { setImmediate(ok); });
    const pedidos = daLoja.chamadas.slice(antes).filter((c) => c.rota === rota && (leva ? Object.entries(leva).every(([campo, valor]) => isDeepStrictEqual(c.corpo?.[campo], valor)) : c.corpo === null));
    cobra('HC3', pedidos.length === 1, `${secao}.${metodo} fez ${pedidos.length} pedido(s) a /api/${rota} com ${JSON.stringify(leva)} (esperado 1)`);
    if (metodo === 'registrar') cobra('HC3', resposta?.ok === true && !resposta.local, `ranking.registrar do site devolveu ${JSON.stringify(resposta)}, e não a resposta do servidor`);
  }
}

const scripts = [...fontes.pagina.matchAll(/<script\b[^>]*?src=(?:\{`|")([^`"?]+)[^>]*>/g)].map((m) => ({ tag: m[0], src: m[1] }));
const acha = (src) => scripts.map((s, i) => ({ ...s, i })).filter((s) => s.src === src);
const [doHost, doMain] = [acha('/js/host-site.js'), acha('/js/main.js')];
cobra('HC4', doHost.length === 1 && doMain.length === 1, `a página carrega host-site.js ${doHost.length}x e main.js ${doMain.length}x (esperado 1 e 1): sem o host a medição do site some calada`);
if (doHost.length === 1 && doMain.length === 1) {
  cobra('HC4', doHost[0].i < doMain[0].i, 'host-site.js carrega depois do main.js: a abertura inteira sai com o host vazio');
  for (const s of [doHost[0], doMain[0]]) cobra('HC4', /type="module"/.test(s.tag) && !/\basync\b/.test(s.tag), `${s.src} perdeu a ordem de documento (type="module" sem async)`);
  cobra('HC4', doHost[0].tag.includes('?v=${V}-${JS_REV}`'), 'host-site.js não usa a mesma versão do import map');
}
{
  const texto = (nome) => ({ 'main.js': fontes.main, 'host-site.js': fontes.site, 'host-ranking.js': fontes.ranking })[nome] ?? ler(`public/js/${nome}`);
  /* Endereço do pedido como o navegador resolve, a partir do módulo ou da página. */
  const estaticos = (fonte, base) => parse(fonte, { ecmaVersion: 'latest', sourceType: 'module' }).body.map((no) => no.source?.value)
    .filter((v) => /^[./]/.test(v || '')).map((v) => new URL(v, `http://jogo${base}`).pathname).filter((v) => v.startsWith('/js/')).map((v) => v.slice(4));
  const embutidos = [...fontes.pagina.matchAll(/<script\b[^>]*>/g)].filter(([tag]) => !/\bsrc=/.test(tag) && (/type="module"/.test(tag) || !/\btype=|\bis:inline/.test(tag)))
    .flatMap((m) => estaticos(fontes.pagina.slice(m.index + m[0].length, fontes.pagina.indexOf('</script>', m.index)), '/'));
  // O que a página carrega, mais o que a abertura importa sozinha: a splash, o menu e as partes de tp/ que o host traz.
  const daAbertura = [fontes.main, fontes.site].flatMap((t) => [...t.matchAll(/import\('\.\/((?:tp\/[\w-]+|splash-v3)\.js)'\)/g)].map((m) => m[1]));
  const veioDe = new Map([...scripts.filter((s) => /type="module"/.test(s.tag)).map((s) => s.src.replace('/js/', '')), 'community.js', ...daAbertura].map((nome) => [nome, null]));
  for (const nome of embutidos) if (!veioDe.has(nome)) veioDe.set(nome, 'módulo embutido na página');
  for (const nome of veioDe.keys()) for (const filho of estaticos(texto(nome), `/js/${nome}`)) if (!veioDe.has(filho)) veioDe.set(filho, nome);
  const caminho = (nome) => (nome ? [...caminho(veioDe.get(nome)), nome] : []);
  cobra('HC4', veioDe.has('host-medicao.js') && veioDe.has('tp/lobby.js'), 'o fecho da abertura não achou o host nem o menu: a régua não sabe medir');
  for (const nome of ['host-ranking-tela.js', 'escolha-personagem.js']) cobra('HC4', !veioDe.has(nome), `${nome} só abre por clique e desce na abertura: ${caminho(nome).join(' > ')}`);
}
cobra('HC4', acha('/js/host.js').length === 0, 'a página carrega host.js por conta própria: outro endereço é outro contrato');
cobra('HC4', /MODULOS\.map\(\(m\) => \[`\.\/js\/\$\{m\}`, `\.\/js\/\$\{m\}\?v=\$\{V\}-\$\{JS_REV\}`\]\)/.test(fontes.pagina), 'o import map não cobre todos os módulos com a mesma versão');
const { modules } = moduleCacheManifest(fileURLToPath(new URL('../../public/js', import.meta.url)));
for (const m of ['host.js', 'host-site.js', 'host-medicao.js', 'host-ranking.js', 'host-conta.js', 'host-loja.js', 'host-api.js']) cobra('HC4', modules.includes(m), `${m} fora do import map`);
for (const [arquivo, texto] of [['main.js', fontes.main], ['host-site.js', fontes.site]]) cobra('HC4', /from '\.\/host\.js'/.test(texto), `${arquivo} não importa './host.js' pelo import map`);

{
  const vazio = await HOST_VAZIO.telas.doLobby();
  const usadas = [...fontes.menu.matchAll(/\bdoSite\.(\w+)\.(\w+)/g)];
  cobra('HC8', usadas.length > 0, 'nenhum uso das partes do lobby encontrado: a régua não sabe medir');
  for (const [, parte, nome] of usadas) cobra('HC8', typeof vazio[parte]?.[nome] === 'function', `o lobby usa ${parte}.${nome}, que o host vazio não tem`);
  const doLobby = fontes.site.slice(fontes.site.indexOf('async doLobby()'));
  for (const [parte, partes] of Object.entries(vazio)) {
    const objeto = doLobby.match(new RegExp(`\\n      ${parte}: \\{([\\s\\S]*?)\\},?\\n(?=      \\w|    \\})`))?.[1] || '';
    for (const nome of Object.keys(partes)) cobra('HC8', new RegExp(`(?:^|[\\s,])${nome}[:(]`).test(objeto), `host-site.js não entrega ${parte}.${nome} ao lobby`);
  }
}

cobra('HC5', /import Hub from '\.\/index\.astro';/.test(ler('src/pages/[...hub].astro')), 'rotas do hub deixaram de usar index.astro');
cobra('HC5', /import Hub from '\.\.\/index\.astro';/.test(ler('src/pages/u/[...path].astro')), 'página de perfil deixou de usar index.astro');

{
  const partida = (tempo) => ({ time: tempo, _mapId: 'piscina_treta', roundsWon: { E: 1, B: 0 }, player: { kills: 1 }, bots: [{}], playerTeam: 'E' });
  const estado = { testMode: false, TOUCH: false, currentMap: 'piscina_treta', currentChar: 'x', currentFaction: 'E', settings: {}, registeredNick: '', trainingEnabled: () => false, game: null };
  const site = await abreSite();
  const { medicao } = (site || { host }).host, solo = { mapa: 'piscina_treta', modo: 'rounds', online: false };
  medicao.ligar(estado);
  for (const fim of ['terminou', 'abandonou']) {
    medicao.partidaAbrindo({ continua: false, contexto: { gameType: 'single_player' } });
    medicao.escolhasDaPartida([{ kind: 'mapa', key: solo.mapa }]);
    estado.game = partida(9);
    medicao.partidaComecou({ continua: false, ...solo });
    if (fim === 'terminou') medicao.partidaTerminou({ venceu: true, ...solo });
    else { medicao.partidaFechada(); medicao.partidaAbandonada(); }
  }
  if (site) for (const erro of julgaSinais(site.chamadas, ['terminou', 'abandonou'])) cobra('HC6', false, erro);
}

console.warn = () => {};   // o aviso de falha do ranking é esperado aqui
for (const metodo of ['mostrar', 'mostrarNoHub']) {
  const { ranking } = await rankingEmNode(fontes.ranking);
  const texto = (caixa) => `${caixa.innerHTML || ''}${caixa.textContent || ''}`;
  for (const fim of ['baixa', 'falha']) {
    const caixa = { textContent: 'Ranking global indisponível no momento.' };
    let solta, desenhou = 0;
    globalThis.__telaDoRanking = () => new Promise((ok, erro) => { solta = fim === 'baixa'
      ? () => ok({ mostraRanking: () => { desenhou++; }, mostraRankingNoHub: () => { desenhou++; } })
      : () => erro(new Error('sem rede')); });
    const pronto = Promise.resolve(ranking[metodo](caixa, {})).catch(() => {});
    cobra('HC7', /carregando/i.test(texto(caixa)) && !/indispon/i.test(texto(caixa)), `ranking.${metodo}: enquanto a tela baixa a caixa diz "${texto(caixa)}"`);
    solta(); await pronto;
    if (fim === 'baixa') cobra('HC7', desenhou === 1, `ranking.${metodo}: a tela baixou e não desenhou`);
    else cobra('HC7', /indispon/i.test(caixa.textContent), `ranking.${metodo}: o módulo falhou e a caixa diz "${caixa.textContent}"`);
  }
}
console.warn = avisa;

if (falhas.length) {
  console.error(`host${mut ? ` [mutante ${mut}]` : ''}: ${falhas.length} FALHA(S)`);
  for (const f of falhas) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`host: HC1–HC8 verde (${secoes.length} seções, ${secoes.reduce((n, [, m]) => n + Object.keys(m).length, 0)} métodos, ${usos} usos no jogo)`);
if (!mut) {
  const fila = Object.keys(MUTANTES), vivos = [];
  const roda = (nome) => new Promise((ok) => execFile(process.execPath, [fileURLToPath(import.meta.url), `--mutante=${nome}`], (erro, _, stderr) => ok({ status: erro?.code ?? 0, stderr })));
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let nome = fila.shift(); nome; nome = fila.shift()) {
      const { status, stderr } = await roda(nome);
      const morto = status === 1 && stderr.startsWith(`host [mutante ${nome}]:`);   // quebrar a sintaxe não conta como reprovar
      if (!morto) vivos.push(nome);
      console.log(`  ${morto ? 'morto' : 'VIVO '} ${nome} ${(stderr.match(/✗ (.{0,110})/) || ['', `saída ${status}`])[1]}`);
    }
  }));
  if (vivos.length) process.exit(1);
}
