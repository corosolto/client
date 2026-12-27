#!/usr/bin/env node
/* ============================================================================
   placar-amigo-check.mjs — O PLACAR SABE A QUEM PEDIR AMIZADE?
   ----------------------------------------------------------------------------
   O CASO (lane glm/amigos): o dono quer +AMIGO em qualquer momento em que o
   placar esteja aberto (TAB, fim de round e fim de partida). O nó publica o pid
   de cada GENTE no roster (PR backend glm/placar-pid); esta régua trava o lado
   do cliente:

   C1 netgame aceita row.pid só quando é UUID de gente e limpa o id de corpos
      reaproveitados por bot;
   C2 o placar renderiza o botão SÓ na Treta Pop, para combatante online, com pid,
      que não é você e ainda não recebeu pedido nesta sessão;
   C3 o clique chama /api/social {action:'request', target:pid} com credencial
      same-origin e traduz os erros conhecidos (sessão, limite, sem conta);
   C4 a delegação é ligada ao montar o placar (uma vez por elemento);
   C5 pedido enviado some do placar também nas partidas seguintes: o elemento é o mesmo a
      visita inteira, mas cada partida cria o seu `Placar`.

   C6 cabeçalho e linha têm as mesmas colunas com o ping escondido: em 25/12/2026 só a linha
      o escondia, e no Captura as bandeiras de cada um apareciam embaixo de PING.

   MUTAÇÕES: `sem-botao`, `sem-pid`, `clique-mudo`, `vaza-legado`,
   `pid-sem-validacao`, `esquece-pedido` e `ping-no-cabecalho`.

   Uso: node tools/eval/placar-amigo-check.mjs [--mutante=...]
   ============================================================================ */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const mutante = process.argv.find(a => a.startsWith('--mutante='))?.split('=')[1] || '';
const game = readFileSync('public/js/game.js', 'utf8');
let placar = readFileSync('public/js/placar.js', 'utf8');
let netgame = readFileSync('public/js/netgame.js', 'utf8');

if (mutante === 'sem-botao') placar = placar.replace('${botaoAmigo(c, q.online)}', '');
else if (mutante === 'sem-pid') netgame = netgame.replace("return !entity?.bot && PLAYER_ID.test(row?.pid || '') ? row.pid : '';", "return '';");
else if (mutante === 'clique-mudo') placar = placar.replace("body: JSON.stringify({ action: 'request', target: pid })", "body: JSON.stringify({ action: 'state', target: pid })");
else if (mutante === 'vaza-legado') placar = placar.replace("document.documentElement.dataset.ui !== 'v3' || ", '');
else if (mutante === 'pid-sem-validacao') netgame = netgame.replace("!entity?.bot && PLAYER_ID.test(row?.pid || '') ? row.pid : ''", "row?.pid || ''");
else if (mutante === 'esquece-pedido') placar = placar.replace('    this.hud = hud;\n', '    this.hud = hud;\n    amigosPedidos = new Set();\n').replace('const amigosPedidos', 'let amigosPedidos');
else if (mutante === 'ping-no-cabecalho') placar = placar.replace('<span class="sb-ping">PING', '<span>PING');
else if (mutante) throw new Error(`mutante desconhecido: ${mutante}`);

const falhas = [];
const exige = (cond, msg) => { if (!cond) falhas.push(msg); };

const helperStart = netgame.indexOf('function rosterPlayerId(');
const helperEnd = netgame.indexOf('\n}', helperStart) + 2;
exige(helperStart >= 0 && helperEnd > helperStart, 'C1: falta o resolvedor de pid do roster');
if (helperStart >= 0 && helperEnd > helperStart) {
  const resolver = new Function('PLAYER_ID', `${netgame.slice(helperStart, helperEnd)}; return rosterPlayerId;`)(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  const pid = 'c026ab03-2aa8-4775-979c-fcb1414fa50b';
  exige(resolver({bot:0},{pid}) === pid, 'C1: gente com UUID válido perde o pid');
  exige(resolver({bot:1},{pid}) === '', 'C1: bot herdou pid humano');
  exige(resolver({bot:0},{pid:'invalido'}) === '', 'C1: pid inválido atravessou');
}
exige(/\$\{botaoAmigo\(c, q\.online\)\}/.test(placar) && /online: this\.online/.test(game), 'C2: célula do nome sem o botão');
exige(/document\.documentElement\.dataset\.ui !== 'v3' \|\| !online \|\| c\.isPlayer \|\| !c\._playerId/.test(placar), 'C2: botão sem guarda da Treta Pop, online, não-você e pid');
exige(/amigosPedidos\.has\(c\._playerId\)/.test(placar), 'C2: sem memo de pedido já enviado na sessão');
exige(/fetch\('\/api\/social'[\s\S]{0,260}action: 'request', target: pid/.test(placar), 'C3: clique não pede amizade pelo pid');
exige(/credentials: 'same-origin'/.test(placar), 'C3: pedido sem credencial de sessão');
exige(/session_expired/.test(placar), 'C3: sem tradução para quem não está logado');
exige(/this\.colunas\.addEventListener\('click'/.test(placar), 'C4: delegação de clique não é ligada ao montar o placar');
exige(/closest\('button\.sb-amigo'\)/.test(placar), 'C4: delegação não filtra o botão certo');
exige(/:root\[data-ui=v3\] #scoreboard \.sb-amigo/.test(readFileSync('public/style.css', 'utf8')), 'C2: estilo do botão não está isolado na Treta Pop');

/* C5 roda o módulo: três partidas no mesmo elemento, com o pedido feito na segunda. */
{
  const copia = `public/js/.mut-amigo-${process.pid}.js`;
  writeFileSync(copia, placar);
  const { Placar } = await import(pathToFileURL(copia).href).finally(() => rmSync(copia, { force: true }));
  const pid = 'c026ab03-2aa8-4775-979c-fcb1414fa50b', cliques = [], pedidos = [];
  const colunas = { innerHTML: '', addEventListener: (_, f) => cliques.push(f) };
  globalThis.document = { documentElement: { dataset: { ui: 'v3' } }, querySelector: () => ({}) };
  globalThis.fetch = async (_, { body }) => { pedidos.push(JSON.parse(body).target); return { ok: true, json: async () => ({}) }; };
  const partida = () => {
    new Placar({ sbCols: colunas }).preenche({ online: true, resta: 9, rodada: 1, rodadas: 3, pontos: { E: 0, B: 0 }, nomes: { E: 'E', B: 'B' },
      corpos: [{ team: 'B', name: 'Ana', kills: 1, deaths: 0, _netBot: false, _playerId: pid }] });
    return colunas.innerHTML.includes('sb-amigo');
  };
  const antes = partida() && partida();
  const botao = { dataset: { amigo: pid } };
  for (const clique of cliques) clique({ target: { closest: () => botao } });
  await new Promise((r) => setTimeout(r));
  exige(antes && pedidos.length === 1, `C5: o clique deveria mandar 1 pedido, mandou ${pedidos.length}`);
  exige(!partida(), 'C5: o botão volta na partida seguinte, depois do pedido enviado');

  new Placar({ sbCols: colunas }).preenche({ ctf: true, resta: 9, rodada: 1, rodadas: 3, pontos: { E: 0, B: 0 }, nomes: { E: 'E', B: 'B' }, corpos: [{ team: 'B', name: 'Ana', kills: 1, deaths: 0, captures: 2 }] });
  const time = colunas.innerHTML.split('<div class="sb-col ').pop(), acha = (re) => time.match(re)?.[1] || '';
  const conta = (html, tag) => [...html.matchAll(new RegExp(`<${tag}(?: class="([^"]*)")?>`, 'g'))].filter((m) => m[1] !== 'sb-ping').length;
  const titulos = conta(acha(/<div class="sb-chead">(.*?)<\/div>/), 'span'), leitor = conta(acha(/<thead>(.*?)<\/thead>/), 'th'), celulas = conta(acha(/<tbody>([^]*?)<\/tbody>/), 'td');
  exige(celulas === 5 && titulos === celulas && leitor === celulas, `C6: sem o ping, ${titulos} títulos e ${leitor} para leitor de tela sobre ${celulas} células`);
}

if (mutante) {
  const mapa = { 'sem-botao': 'C2', 'sem-pid': 'C1', 'clique-mudo': 'C3', 'vaza-legado': 'C2', 'pid-sem-validacao': 'C1', 'esquece-pedido': 'C5', 'ping-no-cabecalho': 'C6' };
  const morde = falhas.some(f => f.startsWith(mapa[mutante]));
  console.log(morde ? `mutante ${mutante} reprovado como devia.` : `MUTAÇÃO PASSOU — ${mutante} não foi sentido.`);
  process.exit(morde ? 0 : 1);
}
if (falhas.length) {
  console.error('placar com amizade reprovado:');
  for (const f of falhas) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('placar confere: pid de gente validado, legado intacto, botão com filtros, pedido com sessão, delegação ligada e colunas alinhadas.');
