/* HC1–HC7 — o contrato entre o jogo e quem o hospeda (docs/adr/0010-host.md).
     HC1 o host vazio responde a tudo, e nome fora do contrato é erro na abertura
     HC2 todo `host.seção.método` usado no jogo existe no contrato
     HC3 o host do site preenche o contrato inteiro, e o host-site.js executado entrega cada seção:
         método esquecido ou seção vazia vira silêncio no site
     HC4 a página carrega host-site.js antes do main.js, os dois em ordem de documento, e só o
         import map fala o endereço do host.js (dois endereços = dois contratos, o jogo fica vazio);
         tela que só abre por clique fica fora do fecho estático da abertura inteira
     HC5 rotas do hub e perfil usam a mesma página
     HC6 o host do site, rodando em Node, manda cada sinal de uma partida terminada e da revanche
         abandonada: rota, evento, ordem e vínculo (lib/sinais-da-partida.mjs)
     HC7 a tela do ranking diz que está carregando até baixar, e só acusa falha quando o módulo falha
   Mutantes: --mutante=sem-linha | ordem-trocada | host-async | host-direto | metodo-inventado |
     metodo-esquecido | vazia-<seção>, uma por seção do contrato | ranking-esquecido | ranking-na-abertura |
     ranking-pelo-site | ranking-sem-espera | ranking-falha-muda | loja-esquecida | secao-esquecida | aceita-tudo |
     aceita-herdado | aceita-indefinido | instala-pela-metade | oferece-tudo | oferece-nada | id-reusado |
     um `sem-…` por sinal da partida. Sem argumento roda a régua e todos eles. */
import { readFileSync, readdirSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { posix } from 'node:path';
import { parse } from 'acorn';
import { moduleCacheManifest } from '../../scripts/module-cache.mjs';
import { hostEmNode } from './lib/host-em-node.mjs';
import { julgaSinais } from './lib/sinais-da-partida.mjs';

const ler = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const mut = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
const LINHA_HOST = "<script type=\"module\" src={`/js/host-site.js?v=${V}-${JS_REV}`} is:inline></script>\n";
const ANCORA_DEPOIS = '<script type="module" src={`/js/gameplay-recorder.js';
const LINHA_SITE = ler('public/js/host-site.js').match(/^usarHost\(.*$/m)[0];
const MUTANTES = {
  'sem-linha': ['pagina', LINHA_HOST, ''],
  'ordem-trocada': ['pagina', LINHA_HOST, '', ANCORA_DEPOIS, LINHA_HOST + ANCORA_DEPOIS],
  'host-async': ['pagina', '<script type="module" src={`/js/host-site.js', '<script type="module" async src={`/js/host-site.js'],
  'host-direto': ['pagina', LINHA_HOST, `<script type="module" src="/js/host.js" is:inline></script>\n${LINHA_HOST}`],
  'metodo-inventado': ['main', "host.medicao.marco('splash_ready');", "host.medicao.marcou('splash_ready');"],
  'metodo-esquecido': ['medicao', '  partidaFechada: sendTelemetry,\n', ''],
  'ranking-esquecido': ['ranking', '  reenviar: retryPending,\n', ''],
  'ranking-na-abertura': ['ranking', "import { getAnonId }", "import './host-ranking-tela.js';\nimport { getAnonId }"],
  'ranking-pelo-site': ['site', "import { usarHost }", "import './host-ranking-tela.js';\nimport { usarHost }"],
  'ranking-sem-espera': ['ranking', '  espera(caixa);\n', ''],
  'ranking-falha-muda': ['ranking', '.catch(semTela(caixa))', ''],
  'loja-esquecida': ['loja', '  oculos: equippedTretaEyewear,\n', ''],
  'secao-esquecida': ['site', 'medicao, ranking,', 'medicao,'],
  'oferece-tudo': ['host', 'return oferecidas.has(qual);', 'return true;'],
  'oferece-nada': ['host', '    oferecidas.add(qual);\n', ''],
  'aceita-tudo': ['host', 'if (!Object.hasOwn(HOST_VAZIO[qual], metodo)) throw', 'if (false) throw'],
  'aceita-herdado': ['host', 'if (!Object.hasOwn(HOST_VAZIO[qual], metodo)) throw', 'if (!(metodo in HOST_VAZIO[qual])) throw'],
  'aceita-indefinido': ['host', "if (typeof fn !== 'function') throw", 'if (false) throw'],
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
for (const [, secao] of ler('public/js/host.js').matchAll(/^ {2}(\w+): secao\(/gm)) {
  MUTANTES[`vazia-${secao}`] = ['site', 'import { usarHost }', 'import { usarHost, HOST_VAZIO }', LINHA_SITE, LINHA_SITE.replace(new RegExp(`\\b${secao}\\b(?=[, ])`), `${secao}: HOST_VAZIO.${secao}`)];
}
if (mut && !MUTANTES[mut]) { console.error(`mutante desconhecido: ${mut}`); process.exit(2); }
const fontes = {
  pagina: ler('src/pages/index.astro'), main: ler('public/js/main.js'), lobby: ler('public/js/lobby-online.js'),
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
const { HOST_VAZIO, host, usarHost } = await import(`data:text/javascript;base64,${Buffer.from(fontes.host).toString('base64')}`);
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

const arquivosDoJogo = readdirSync(new URL('../../public/js/', import.meta.url)).filter((f) => f.endsWith('.js') && !f.startsWith('host'));
let usos = 0;
for (const arquivo of arquivosDoJogo) {
  const texto = arquivo === 'main.js' ? fontes.main : arquivo === 'lobby-online.js' ? fontes.lobby : ler(`public/js/${arquivo}`);
  if (!/from '\.\/host\.js'/.test(texto)) continue;
  for (const [, secao, metodo] of texto.matchAll(/\bhost\.(\w+)\.(\w+)/g)) {
    usos++;
    cobra('HC2', typeof HOST_VAZIO[secao]?.[metodo] === 'function', `${arquivo} usa host.${secao}.${metodo}, que não está no contrato`);
  }
}
cobra('HC2', usos > 0, 'nenhum uso de host encontrado: a régua não sabe medir');

const ARQUIVO = { social: 'conta', passe: 'loja', telas: 'site' };
for (const [secao, metodos] of secoes) {
  const arquivo = ARQUIVO[secao] || secao, fonte = fontes[arquivo] || '', inicio = fonte.indexOf(`export const ${secao} = {`);
  const objeto = inicio < 0 ? '' : fonte.slice(inicio, fonte.indexOf('\n};', inicio));
  const preenchidos = new Set([...objeto.matchAll(/^ {2}(?:async )?(\w+)(?=[,:(])/gm)].map((m) => m[1]));
  for (const metodo of Object.keys(metodos)) cobra('HC3', preenchidos.has(metodo), `host-${arquivo}.js não preenche ${secao}.${metodo}`);
  cobra('HC3', new RegExp(`usarHost\\(\\{ nome: 'site',[^}]*\\b${secao}\\b[^}]*\\}\\);`).test(fontes.site), `host-site.js não entrega ${secao} ao host`);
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
  const estaticos = (nome) => parse(texto(nome), { ecmaVersion: 'latest', sourceType: 'module' }).body.map((no) => no.source?.value).filter((v) => v?.startsWith('.'));
  // O que a página carrega, mais o que a abertura importa sozinha: a splash, o menu e as partes de tp/ que o host traz.
  const daAbertura = [fontes.main, fontes.site].flatMap((t) => [...t.matchAll(/import\('\.\/((?:tp\/[\w-]+|splash-v3)\.js)'\)/g)].map((m) => m[1]));
  const veioDe = new Map([...scripts.filter((s) => /type="module"/.test(s.tag)).map((s) => s.src.replace('/js/', '')), 'community.js', ...daAbertura].map((nome) => [nome, null]));
  for (const nome of veioDe.keys()) for (const pedido of estaticos(nome)) {
    const filho = posix.join(posix.dirname(nome), pedido);
    if (!veioDe.has(filho)) veioDe.set(filho, nome);
  }
  const caminho = (nome) => (nome ? [...caminho(veioDe.get(nome)), nome] : []);
  cobra('HC4', veioDe.has('host-medicao.js') && veioDe.has('tp/lobby.js'), 'o fecho da abertura não achou o host nem o menu: a régua não sabe medir');
  for (const nome of ['host-ranking-tela.js']) cobra('HC4', !veioDe.has(nome), `${nome} só abre por clique e desce na abertura: ${caminho(nome).join(' > ')}`);
}
cobra('HC4', acha('/js/host.js').length === 0, 'a página carrega host.js por conta própria: outro endereço é outro contrato');
cobra('HC4', /MODULOS\.map\(\(m\) => \[`\.\/js\/\$\{m\}`, `\.\/js\/\$\{m\}\?v=\$\{V\}-\$\{JS_REV\}`\]\)/.test(fontes.pagina), 'o import map não cobre todos os módulos com a mesma versão');
const { modules } = moduleCacheManifest(fileURLToPath(new URL('../../public/js', import.meta.url)));
for (const m of ['host.js', 'host-site.js', 'host-medicao.js', 'host-ranking.js', 'host-conta.js', 'host-loja.js', 'host-api.js']) cobra('HC4', modules.includes(m), `${m} fora do import map`);
for (const [arquivo, texto] of [['main.js', fontes.main], ['host-site.js', fontes.site]]) cobra('HC4', /from '\.\/host\.js'/.test(texto), `${arquivo} não importa './host.js' pelo import map`);

cobra('HC5', /import Hub from '\.\/index\.astro';/.test(ler('src/pages/[...hub].astro')), 'rotas do hub deixaram de usar index.astro');
cobra('HC5', /import Hub from '\.\.\/index\.astro';/.test(ler('src/pages/u/[...path].astro')), 'página de perfil deixou de usar index.astro');

{
  const partida = (tempo) => ({ time: tempo, _mapId: 'piscina_treta', roundsWon: { E: 1, B: 0 }, player: { kills: 1 }, bots: [{}], playerTeam: 'E' });
  const estado = { testMode: false, TOUCH: false, currentMap: 'piscina_treta', currentChar: 'x', currentFaction: 'E', settings: {}, registeredNick: '', trainingEnabled: () => false, game: null };
  const site = await hostEmNode({ fontes: { 'host.js': fontes.host, 'host-medicao.js': fontes.medicao, 'host-site.js': fontes.site } });
  for (const [secao, metodos] of secoes) {
    const mudos = Object.keys(metodos).filter((metodo) => site.host[secao][metodo] === site.HOST_VAZIO[secao][metodo]);
    cobra('HC3', mudos.length === 0, `host-site.js executado deixa ${secao} com a resposta do host vazio: ${mudos.join(', ')}`);
  }
  const { medicao } = site.host, solo = { mapa: 'piscina_treta', modo: 'rounds', online: false };
  medicao.ligar(estado);
  for (const fim of ['terminou', 'abandonou']) {
    medicao.partidaAbrindo({ continua: false, contexto: { gameType: 'single_player' } });
    medicao.escolhasDaPartida([{ kind: 'mapa', key: solo.mapa }]);
    estado.game = partida(9);
    medicao.partidaComecou({ continua: false, ...solo });
    if (fim === 'terminou') medicao.partidaTerminou({ venceu: true, ...solo });
    else { medicao.partidaFechada(); medicao.partidaAbandonada(); }
  }
  for (const erro of julgaSinais(site.chamadas, ['terminou', 'abandonou'])) cobra('HC6', false, erro);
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
console.log(`host: HC1–HC7 verde (${secoes.length} seções, ${secoes.reduce((n, [, m]) => n + Object.keys(m).length, 0)} métodos, ${usos} usos no jogo)`);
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
