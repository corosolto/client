/* MULTIPLAYER — navegador de servidores, salas e sessão de rede. Aqui só se escolhe ONDE e
   EM QUE sala; a autoridade é do servidor. Desenho e decisões: docs/MULTIPLAYER.md. */
import { host } from './host.js';
import { CHARACTERS, charWeapon, podeNoLado } from './data/elenco.js';
import { preloadCharacterAssets, GLB_CHARS } from './glbchars.js';
import { preloadMapProps, mapPropIds } from './mapprops.js';
import { preloadMapAmbientLife } from './ambientlife.js';
import { MAPS, ehMapaJavaporcos, resolveMapId, MAPAS_PARADOS, comMapaCarregado, defineSeedHavan } from './maps.js';
import { WEAPON_IDS } from './weapons.js';
import { preloadAuthoredFamilies, authoredBootFamilies } from './authoredvm.js';
import { VERSION } from './version.js';
import { LANG, tr, frase } from './i18n.js';
import { NOS, NO_RE, ordenarNos, melhorNoParaJogar, parseConvite, linkDeConvite, httpDoNo } from './nos.js';
import { mpUrls, sondarNos, listRooms, listMaps, createRoom, salaPorConvite } from './nos-rede.js';
import { NetClient, transitionSlot, decidirPersonagemMp, insistirNaReconexao } from './net.js';
import { montarChatSala } from './chat-painel.js';
import { planoPreload, segundosAteVirada, textoProximo } from './mp-proximo.js';

/* O que a página entrega. `app` tem o que muda durante o uso e o lobby também troca: mapa, modo, time,
   personagem e a partida em curso. */
let app,
  MAPAS_MENU, setMapMode, syncHomeCharacter, personagemLivre, FACTION_NAME, portraitFallbackUrl,
  portraitUrl, nickEl, ui, oficina, cenario, quitToMenu, HUB_ENABLED,
  show, mapPreviewPoster, modoEfetivoAtual, settings, $, TOUCH, startGame, sfx, MOBILE_AUTO,
  POINTER_COARSE, abrirTrocaOnline, limpaContextoPartida, soltarPartida, descartaJogo, baixaPartida;
export function ligaLobbyOnline(pagina) {
  ({
    app,
    MAPAS_MENU, setMapMode, syncHomeCharacter, personagemLivre, FACTION_NAME, portraitFallbackUrl,
    portraitUrl, nickEl, ui, oficina, cenario, quitToMenu,
    HUB_ENABLED, show, mapPreviewPoster, modoEfetivoAtual, settings, $, TOUCH, startGame, sfx,
    MOBILE_AUTO, POINTER_COARSE, abrirTrocaOnline, limpaContextoPartida, soltarPartida, descartaJogo, baixaPartida,
  } = pagina);
  const painel = mpEl('mp-panel');
  if (painel) new MutationObserver(() => { if (painel.classList.contains('hidden')) mpLargarEntrada(); }).observe(painel, { attributeFilter: ['class'] });
}

/* Usa a sessão capturada: uma queda durante o preload zera `mpSessao` (#1383).
   Personagem desconhecido preserva o slot com o fallback. */
export function rosterDoServidor(sessao, lado, charId) {
  const roster = sessao.net.meta.roster || [];
  const meu = sessao.net.yourEnt;
  const def = (r) => ({...(CHARACTERS.find((c) => c.id === r.char) || CHARACTERS[0]), skinId:r.skinId || null,eyewearId:r.eyewearId || null});
  return {
    allyDefs: roster.filter((r) => r.team === lado && r.id !== meu).map(def),
    enemyDefs: roster.filter((r) => r.team !== lado && r.team !== 'J' && !r.objectiveNpc).map(def),
  };
}

/* Sessão de rede em curso. `null` = single-player, e é o estado normal: nada de rede roda
   até alguém entrar numa sala. */
export let mpSessao = null;
/* A sala MP escreve mapa e modo; o SP é do jogador: guarda na entrada, devolve em toda saída.
   Causa e régua: tools/eval/mapa-sp-pos-mp-check.mjs. */
export let escolhaSpAntesDoMp = null;
function mpGuardarEscolhaSp() {
  if (!escolhaSpAntesDoMp) escolhaSpAntesDoMp = {
    map: app.currentMap, mode: app.matchMode, escolhido: app.modoEscolhido,
    char: app.currentChar, team: app.currentTeam, faction: app.currentFaction, enemyFaction: app.currentEnemyFaction,
  };
}
function mpDevolverEscolhaSp() {
  const e = escolhaSpAntesDoMp; escolhaSpAntesDoMp = null;
  if (!e) return;
  app.currentMap = e.map; app.matchMode = e.mode; app.modoEscolhido = e.escolhido;
  app.mapIdx = Math.max(0, MAPAS_MENU.indexOf(app.currentMap));
  setMapMode();
  app.currentChar = e.char; app.currentTeam = e.team; app.currentFaction = e.faction; app.currentEnemyFaction = e.enemyFaction;
  syncHomeCharacter();
}
// O personagem do jogador: dentro do MP é o guardado na entrada (a sala só empresta o corpo).
// Passe travado: pede o mesmo livre que o lobby mostra (personagemLivre), sem apagar a escolha salva.
function personagemEscolhido() {
  const id = escolhaSpAntesDoMp ? escolhaSpAntesDoMp.char : app.currentChar;
  const def = CHARACTERS.find((c) => c.id === id);
  return def ? personagemLivre(def, escolhaSpAntesDoMp?.team || app.currentTeam) : null;
}
let mpNoAtual = null;
let mpConectando = false;   // trava de reentrada do mpEntrar (BUG-88)
/* Cada entrada na sala tem um número. Sair do painel ou reabri-lo vira a página: a entrada velha
   desiste na próxima espera, e outra sala já pode ser escolhida. */
let mpEntrada = 0;
const mpLargarEntrada = () => { mpEntrada += 1; mpConectando = false; };
let mpNos = [];
let mpTimerLista = null;
let mpTicketIdentityUid = null;
let mpIdentityTimer = null;

function mpLimparIdentidade() {
  clearTimeout(mpIdentityTimer);
  mpIdentityTimer = null;
  mpAvisoPersonagem(null);
  for (const id of ['mp-identity-toast', 'mp-identity-pause']) {
    const card = document.getElementById(id);
    if (card) card.hidden = true;
  }
}

function mpMostrarIdentidade(estado) {
  mpLimparIdentidade();
  const espectador = !!estado.espectador || estado.yourEnt == null;
  const roster = Array.isArray(estado.roster) ? estado.roster : [];
  const corpo = espectador ? null : roster.find((r) => r && r.id === estado.yourEnt && r.team === estado.yourTeam);
  const def = corpo ? CHARACTERS.find((c) => c.id === corpo.char) : null;
  // O personagem usado para preload é um fallback técnico; não anunciá-lo como atribuição.
  const nome = espectador ? 'Espectador' : def?.name || 'Personagem não identificado';
  const detalhe = espectador ? 'Aguardando vaga em um time'
    : def ? tr(FACTION_NAME[corpo.team] || corpo.team) : 'O servidor ainda não informou seu personagem';
  for (const id of ['mp-identity-toast', 'mp-identity-pause']) {
    const card = document.getElementById(id);
    if (!card) continue;
    const img = card.querySelector('.mp-identity-portrait');
    card.querySelector('small').textContent = espectador ? 'SUA POSIÇÃO NA PARTIDA' : 'SEU PERSONAGEM NO MULTIPLAYER';
    card.querySelector('strong').textContent = nome;
    card.querySelector('.mp-identity-copy > span').textContent = detalhe;
    img.hidden = !def;
    img.removeAttribute('src');
    if (def) {
      img.onerror = () => {
        if (img.src.includes('/chars-hero/')) img.src = portraitFallbackUrl(def);
        else { img.onerror = null; img.hidden = true; }
      };
      img.src = portraitUrl(def);
    }
    card.hidden = false;
  }
  mpIdentityTimer = setTimeout(() => { const toast = document.getElementById('mp-identity-toast'); if (toast) toast.hidden = true; }, 5000);
}

async function obterMpTicket(action, no = mpNoAtual) {
  /* Um ?mp= pode apontar a staging ou a um nó oficial. Só o nó de teste selecionado
     dispensa ticket público; trocar para BR/US/EU na lista exige ticket normalmente. */
  const localMp = new URLSearchParams(location.search).get('mp') || '';
  if (localMp && no?.id === 'url' && !NOS.some((oficial) => oficial.url === no.url)) return '';
  const node = String(no?.ticketNode || no?.id || '').toLowerCase();
  if (!NO_RE.test(node)) return '';   // forma do id em nos.js; 'br2' é nó, não erro de digitação
  const url = host.api.url('/api/mp-ticket');
  const uid = host.identidade.anonId();
  const token = host.identidade.token();
  if (!url || !uid || token == null) throw new Error('host: ticket multiplayer requer API e identidade');
  const nick = (nickEl.value || '').trim();
  if (nick && mpTicketIdentityUid !== uid) {
    const reg = await host.ranking.registrar({ nick });
    if (reg?.ok) {
      mpTicketIdentityUid = uid;
      if (reg.nick) app.registeredNick = reg.nick;
    }
  }
  const sessionId = host.identidade.sessaoId();
  if (!sessionId) throw new Error('host: ticket multiplayer requer ID de sessão');
  const r = await fetch(url, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ node, action, anonId: uid, sessionId, token }),
  });
  if (!r.ok) throw new Error(`ticket_${r.status}`);
  const body = await r.json();
  if (!body.ticket) throw new Error('ticket_ausente');
  return body.ticket;
}

const mpEl = (id) => document.getElementById(id);
// Treta Pop (tp/servidores.js) desenha a mesma lista; o último estado fica para quem liga depois.
const tpMp = (tipo, detail) => { if (document.documentElement.dataset.ui !== 'v3') return; (window.__tpMp ||= {})[tipo] = detail; document.dispatchEvent(new CustomEvent(tipo, { detail })); };
function mpErro(msg, comRetry = false) {
  const e = mpEl('mp-erro'); if (!e) return;
  e.hidden = !msg; e.textContent = msg || '';
  e.classList.toggle('mp-erro--entrada', typeof comRetry === 'function');   // a v3 só mostra o botão que repete a entrada
  /* erro com saída, não beco: quando a falha é de rede o botão TENTAR DE NOVO refaz a
     sondagem inteira — sem ele a única saída era VOLTAR e entrar de novo no painel. */
  if (msg && comRetry) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mp-retry'; b.textContent = 'TENTAR DE NOVO';
    b.onclick = () => { ui.click(); if (typeof comRetry === 'function') comRetry(); else abrirMultiplayer(); };
    e.appendChild(b);
  }
}

/* Nó que ainda serve mapa PARADO é nó por atualizar (o pin CLIENT_REF do backend).
   Recusa em vez de trocar o mapa: substituir dessincroniza do servidor. */
function noServeMapaParado(id, net) {
  if (oficina || !MAPAS_PARADOS.has(resolveMapId(id))) return false;
  try { net?.close?.(); } catch { /* fechar é cortesia; a recusa vale de qualquer jeito */ }
  mpSessao?.chat?.destruir();
  mpSessao = null;
  mpDevolverEscolhaSp();
  mpErro(`Este servidor sorteou "${MAPS[resolveMapId(id)]?.name || id}", que saiu do jogo para retrabalho. `
    + 'O nó ainda não foi atualizado — escolha outra sala ou outra região.', true);
  return true;
}
/* Chip de estado da conexão (#mp-estado). Um lugar só e sempre visível: "medindo",
   "online em tal região", "conectando na sala" e "fora do ar" são estados diferentes
   e a tela antiga não distinguia nenhum deles de "travou". */
function mpEstado(s, txt) {
  const e = mpEl('mp-estado'); if (!e) return;
  e.dataset.s = s; e.textContent = txt;
}
// Faixas de ping: o limiar não é gosto — acima de ~120 ms o tiro passa a depender de
// lag compensation pra tudo, e é aí que começa o "morri atrás da parede".
const mpQualidade = (ms) => (ms == null ? 'ruim' : ms <= 60 ? 'bom' : ms <= 120 ? 'medio' : 'ruim');

export async function abrirMultiplayer() {
  if (cenario && app.game?.cenario) { quitToMenu(); return; }
  mpLargarEntrada();
  if (HUB_ENABLED) mpEl('mp-panel').classList.remove('hidden');
  else show('mp-panel');
  mpErro('');
  mpMontarFormulario();
  mpEstado('sondando', 'MEDINDO O PING…');
  const nos = mpEl('mp-nos');
  if (nos) nos.innerHTML = '<div class="mp-vazio">medindo o ping dos servidores…</div>';
  mpEl('mp-salas').innerHTML = '';
  tpMp('tp-mp-nos', { nos: [], medindo: true });
  mpNos = await sondarNos(NOS);
  // o servidor do jogador tem que ser o PRIMEIRO da lista, não o do dono (regra em nos.js)
  mpNos = ordenarNos(mpNos);
  const local = new URLSearchParams(location.search).get('mp');
  if (local) {
    // ?mp=1 é a máquina local; ?mp=host:porta é um servidor apontado à mão (não confundir os dois).
    const u = mpUrls(local);
    const nome = local === '1' ? 'LOCAL (desenvolvimento)' : `SERVIDOR DA URL · ${local}`;
    const sonda = await sondarNos([{ id: 'url', nome, url: u.ws }]);
    mpNos.unshift(sonda[0]);
  }
  mpDesenharNos();
  const primeiro = mpNos.find((n) => n.online) || mpNos[0];
  if (primeiro && primeiro.online) mpSelecionarNo(primeiro);
  else {
    mpEstado('erro', 'SERVIDORES FORA DO AR');
    mpErro('Nenhum servidor respondeu. Pode ser a sua conexão, ou os servidores estão fora do ar.', true);
    if (primeiro) mpSelecionarNo(primeiro);
  }
}

/* Bandeiras REAIS (dono, 31/08: "seria legal se fossem as REAIS, é só baixar e por"):
   WebP local dos SVGs oficiais do Commons — procedência em public/img/flags/FONTE.md. */
const MP_BANDEIRAS = {
  br: { img: 'br', pais: 'Brasil' },
};
function mpCartaoNoHTML(n) {
  const q = n.online ? mpQualidade(n.ping) : 'ruim';
  const ping = n.online ? `${n.ping} ms` : 'fora do ar';
  /* medidor de sinal: 3 barras (bom) / 2 (médio) / 1 (ruim) — o número em ms é exato,
     as barras são a leitura de longe, mesma faixa do limiar do mpQualidade */
  const acesas = q === 'bom' ? 3 : q === 'medio' ? 2 : 1;
  const barras = [1, 2, 3].map((i) => `<i class="${i <= acesas ? 'on' : ''}"></i>`).join('');
  const band = MP_BANDEIRAS[n.id];
  const flag = band
    ? `<img class="mp-flag" src="/img/flags/${band.img}.webp" width="30" height="20" alt="${band.pais}">`
    : '<span class="mp-flag" aria-hidden="true"></span>';   // nó fora do mapa (ex.: ?mp=1 local)
  return flag
    + `<span class="mp-no-info"><span class="mp-no-nome">${n.nome}</span>`
    + `<span class="mp-no-sub">${n.jogadores} jogando · ${n.salas} sala(s)</span></span>`
    + `<span class="mp-sinal" data-q="${q}" aria-hidden="true">${barras}</span>`
    + `<span class="mp-ping" data-q="${q}">${ping}</span>`;
}

/* Mapas da sala escolhidos a dedo. A grade sai do `/maps` DO NÓ, não do catálogo local — o
   servidor simula uma versão fixada do jogo (docs/MULTIPLAYER.md, "Pool de mapas"). */
let mpMapasDoNo = [];
let mpMapasEscolhidos = new Set();

/* Operação Flávio (escolta) só roda em rounds com 2+ por time — o servidor recusa
   CTF/X1, e a grade não pode deixar marcado o que a sala criada vai derrubar. */
const mpMapaCompativel = (id) => MAPS[id]?.objectiveMode !== 'escort'
  || (mpEl('mp-modo')?.value !== 'ctf' && +(mpEl('mp-teamsize')?.value || 5) >= 2);

function mpPintarMapas() {
  const grade = mpEl('mp-mapas-grade'), conta = mpEl('mp-mapas-conta');
  if (!grade || !conta) return;
  const ctf = mpEl('mp-modo') && mpEl('mp-modo').value === 'ctf';
  for (const id of [...mpMapasEscolhidos]) if (!mpMapaCompativel(id)) mpMapasEscolhidos.delete(id);
  grade.innerHTML = mpMapasDoNo.map((id) => {
    const on = mpMapasEscolhidos.has(id);
    const travado = !mpMapaCompativel(id);
    return `<button class="mp-mapa${on ? ' on' : ''}" type="button" data-id="${id}"${travado ? ' disabled' : ''} aria-pressed="${on}" title="${travado ? 'Operação Flávio exige rounds e pelo menos 2 por time' : MAPS[id].name}">`
      + `<img class="mp-mapa-img" loading="lazy" decoding="async" src="${mapPreviewPoster(id, VERSION)}" alt="">`
      // o crachá CAPTURA só informa quando o modo É captura; senão é ruído em quase todo cartão
      + (ctf && MAPS[id].ctfMode ? '<span class="mp-mapa-ctf">CAPTURA</span>' : '')
      + `<span class="mp-mapa-nome">${MAPS[id].name}</span></button>`;
  }).join('');
  grade.querySelectorAll('.mp-mapa').forEach((b) => {
    b.onmouseenter = () => ui.hover();
    b.onclick = () => {
      ui.click();
      const id = b.dataset.id;
      if (mpMapasEscolhidos.has(id)) mpMapasEscolhidos.delete(id); else mpMapasEscolhidos.add(id);
      mpPintarMapas();
    };
  });
  const n = mpMapasEscolhidos.size;
  const fora = MAPAS_MENU.filter((id) => !mpMapasDoNo.includes(id)).length;
  const flavioTravado = mpMapasDoNo.some((id) => !mpMapaCompativel(id));
  conta.textContent = (!mpMapasDoNo.length ? 'esse servidor não respondeu a lista de mapas'
    : n === 0 ? 'marque pelo menos um mapa'
      : n === 1 ? 'só 1 mapa: a sala não gira, joga sempre nele'
        : `${n} mapas na fila, sorteados a cada partida`)
    + (fora ? ` · ${fora} do jogo ainda não estão neste servidor` : '')
    + (flavioTravado ? ' · Operação Flávio exige rounds e pelo menos 2 por time' : '');
}

function mpNoPermitePvp(no) {
  return !!no && no.nodeMode !== 'horde' && no.roomCreation !== false;
}

async function mpCarregarMapasDoNo() {
  if (!mpNoAtual) return;
  // Mapa PARADO não entra na grade do multiplayer nem se o nó ainda o servir: fora da
  // oficina ele não existe para o jogador, e um nó desatualizado não pode reintroduzi-lo.
  try { mpMapasDoNo = (await listMaps(mpNoAtual.http)).filter((id) => MAPS[id] && MAPAS_MENU.includes(id) && MAPS[id].objectiveMode !== 'horde'); }
  catch { mpMapasDoNo = []; }
  // mapa que o nó não tem não pode continuar marcado de uma seleção feita noutra região
  for (const id of [...mpMapasEscolhidos]) if (!mpMapasDoNo.includes(id)) mpMapasEscolhidos.delete(id);
  mpPintarMapas();
}

function mpSincronizarMapas() {
  const rot = mpEl('mp-rotacao'), caixa = mpEl('mp-mapas');
  if (!rot || !caixa) return;
  const aDedo = rot.value === 'escolher';
  caixa.hidden = !aDedo;
  if (!aDedo) return;
  if (mpMapasDoNo.length) mpPintarMapas(); else mpCarregarMapasDoNo();
}

function mpDesenharNos() {
  const box = mpEl('mp-nos'); if (!box) return;
  box.innerHTML = '';
  for (const n of mpNos) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mp-no'; b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(mpNoAtual && mpNoAtual.id === n.id));
    b.dataset.online = n.online ? '1' : '0';
    b.innerHTML = mpCartaoNoHTML(n);
    b.onclick = () => { ui.click(); mpSelecionarNo(n); };
    box.appendChild(b);
  }
  tpMp('tp-mp-nos', { nos: mpNos, atual: mpNoAtual });
}

function mpSelecionarNo(no) {
  mpNoAtual = no;
  mpMapasDoNo = [];              // cada nó tem o catálogo DELE; recarrega ao abrir a grade
  mpSincronizarMapas();
  if (no.online) mpEstado('on', `ONLINE · ${no.nome.split('·')[0].trim()} · ${no.ping} ms`);
  mpDesenharNos();
  mpAtualizarSalas();
  // a lista se refaz sozinha: lotação muda o tempo todo e uma lista velha manda o jogador
  // pra uma sala que já encheu.
  clearInterval(mpTimerLista);
  mpTimerLista = setInterval(() => { if (!document.getElementById('mp-panel').classList.contains('hidden')) mpAtualizarSalas(); }, 5000);
}

async function mpAtualizarSalas() {
  const box = mpEl('mp-salas'); if (!box || !mpNoAtual) return;
  let salas;
  try { salas = await listRooms(mpNoAtual.http); }
  catch { box.innerHTML = '<div class="mp-vazio">não deu pra falar com esse servidor.</div>'; tpMp('tp-mp-salas', { erro: true, no: mpNoAtual }); return; }
  if (!salas.length) { box.innerHTML = '<div class="mp-vazio">nenhuma sala aberta. crie a sua abaixo.</div>'; tpMp('tp-mp-salas', { salas, no: mpNoAtual }); return; }
  // oficiais primeiro, depois as mais cheias (sala com gente é sala boa de entrar)
  salas.sort((a, b) => (b.oficial - a.oficial) || (b.players - a.players));
  box.innerHTML = '';
  for (const r of salas) {
    const div = document.createElement('div');
    div.className = 'mp-sala';
    /* sem emoji (regra do redesign): PRIVADA e espectador viram texto/tag */
    const tags = (r.oficial ? '<span class="mp-tag" data-t="oficial">OFICIAL</span>' : '')
      + (r.private ? '<span class="mp-tag" data-t="privada">PRIVADA</span>' : '')
      + (r.ctf ? '<span class="mp-tag">CTF</span>' : '')
      + (r.mode === 'horde' ? '<span class="mp-tag">JAVAPORCOS · 4–8</span>' : '');
    /* lotação como BARRA além do número: sala meio cheia e sala lotada se distinguem
       de longe, sem ler fração nenhuma */
    const frac = r.max ? Math.min(1, r.players / r.max) : 0;
    div.innerHTML =
      `<div class="mp-sala-top"><div class="mp-sala-nome">${r.name}${tags}</div>`
      + `<div class="mp-lot"><span class="mp-lot-bar"><i style="width:${Math.round(frac * 100)}%"></i></span>`
      + `<b>${r.players}</b>/${r.max}${r.spectators ? `<span class="mp-lot-spec">+${r.spectators} assistindo</span>` : ''}</div></div>`
      + `<div class="mp-sala-sub">${r.mapNome || MAPS[r.map]?.name || r.map} · ${r.cooperative ? 'DEFENSORES × JAVAPORCOS' : `${FACTION_NAME.E} × ${FACTION_NAME.B}`}`
      + (r.cooperative && r.waitingForPlayers ? ` · aguardando ${Math.max(0,4-r.players)} defensor(es)` : '')
      + (Array.isArray(r.mapas) && r.mapas.length
        ? ` · ${r.mapas.length === 1 ? 'mapa fixo' : `${r.mapas.length} mapas na fila`}` : '')
      + '</div>'
      + `<div class="mp-acoes"></div>`;
    const acoes = div.querySelector('.mp-acoes');
    /* UM BOTÃO POR LADO, e não um "ENTRAR" que balanceia sozinho: o jogador quer escolher com
       quem joga, e a facção é metade da graça do jogo. O número é a vaga daquele lado — lado
       cheio apaga em vez de sumir, senão a sala parece ter menos opção do que tem. */
    for (const lado of r.cooperative ? ['E'] : ['E', 'B']) {
      const livres = (r.livre && r.livre[lado]) || 0;
      const b = document.createElement('button');
      b.className = 'mp-entrar'; b.type = 'button';
      b.dataset.lado = lado;
      b.textContent = `${r.cooperative ? 'DEFENDER A CIDADE' : FACTION_NAME[lado]} ${livres}`;
      b.title = livres ? `Entrar no ${FACTION_NAME[lado]} (${livres} vaga(s))` : 'Esse time está cheio';
      b.disabled = !livres;
      b.onclick = () => { ui.click(); mpEntrar(r, lado); };
      acoes.appendChild(b);
    }
    const assistir = document.createElement('button');
    assistir.className = 'mp-assistir'; assistir.type = 'button'; assistir.textContent = 'ASSISTIR';
    assistir.title = 'Entrar como espectador — dá pra ir pro time depois, quando abrir vaga';
    assistir.onclick = () => { ui.click(); mpEntrar(r, 'spec'); };
    const convite = document.createElement('button');
    convite.className = 'mp-convite-chip'; convite.type = 'button'; convite.textContent = r.convite || 'CONVITE';
    convite.title = linkDeConvite(r.convite) ? 'Copiar o link de convite desta sala' : 'Copiar o código de convite desta sala';
    convite.onclick = () => { ui.click(); mpCopiarConvite(r.convite, convite); };
    acoes.append(assistir, convite);
    box.appendChild(div);
  }
  tpMp('tp-mp-salas', { salas, no: mpNoAtual });
}

/* Copia o link e CONFIRMA na própria etiqueta. Botão de copiar sem retorno visual é o caso
   clássico de a pessoa clicar três vezes sem saber se funcionou. */
async function mpCopiarConvite(convite, botao) {
  if (!convite) return;
  const link = linkDeConvite(convite) || convite;
  const antes = botao ? botao.textContent : '';
  try { await navigator.clipboard.writeText(link); if (botao) botao.textContent = 'COPIADO!'; }
  catch { if (botao) botao.textContent = convite; mpErro(`Copie à mão: ${link}`); }
  if (botao) setTimeout(() => { botao.textContent = antes; }, 1600);
}

/* MODAL "SALA CRIADA" (dono, 31/08): o convite nasce aqui e se copia ANTES de entrar.
   Fechar (ESC/clique fora) não desfaz a criação — a lista é atualizada pra provar. */
function mpModalSalaCriada(sala, senha = '') {
  const m = mpEl('mp-modal');
  if (!m || !sala.convite) return mpEntrar(sala, 'auto', senha);   // sem modal ou sem código, o fluxo antigo vale
  mpEl('mp-modal-convite').textContent = sala.convite;
  /* a sala só por convite NÃO está na lista (o nó a esconde): a nota não pode prometer "na lista" */
  const nota = m.querySelector('.mp-modal-nota');
  if (nota) nota.textContent = tr(sala.private && sala.senha === false
    ? 'ESC ou clique fora só fecham este aviso - a sala continua criada. Ela não aparece na lista: só entra quem tem o código.'
    : 'ESC ou clique fora só fecham este aviso - a sala continua criada, na lista.');
  const lot = mpEl('mp-modal-lot');
  if (lot) lot.textContent = `${sala.players | 0}/${sala.max || 10} na sala · ${sala.name || 'SALA'}`;
  const fecha = () => {
    m.classList.add('hidden');
    removeEventListener('keydown', escFecha, true);
    mpAtualizarSalas();   // a sala nova aparece na lista = prova de que fechar não cancelou
  };
  const escFecha = (e) => {
    if (e.key !== 'Escape' || m.classList.contains('hidden')) return;
    e.preventDefault(); e.stopPropagation(); ui.back(); fecha();
  };
  /* capture=true: o ESC do modal tem de vencer os outros atalhos de ESC do menu */
  addEventListener('keydown', escFecha, true);
  m.onpointerdown = (e) => { if (!e.target.closest('.mp-modal-card')) { ui.back(); fecha(); } };
  const rotula = (b, txt) => { const antes = b.textContent; b.textContent = txt; setTimeout(() => { b.textContent = antes; }, 1600); };
  const codigo = mpEl('mp-modal-copiar-codigo');
  if (codigo) codigo.onclick = async () => {
    ui.click();
    try { await navigator.clipboard.writeText(sala.convite); rotula(codigo, 'COPIADO!'); }
    catch { mpErro(`Copie à mão: ${sala.convite}`); fecha(); }
  };
  const link = mpEl('mp-modal-copiar-link');
  const url = linkDeConvite(sala.convite);
  if (link) {
    link.classList.toggle('hidden', !url);
    link.onclick = url ? async () => {
      ui.click();
      try { await navigator.clipboard.writeText(url); rotula(link, 'COPIADO!'); }
      catch { mpErro(`Copie à mão: ${url}`); fecha(); }
    } : null;
  }
  /* WhatsApp: `wa.me/?text=` abre o app no celular e o WhatsApp Web no computador, com a
     mensagem pronta e o link dentro — sem pedir número, a pessoa escolhe o grupo lá. */
  host.social.compartilharSala(mpEl('mp-modal-compartilhar'), { convite: sala.convite, url });
  const zap = mpEl('mp-modal-zap');
  if (zap) {
    zap.classList.toggle('hidden', !url);
    if (url) zap.href = `https://wa.me/?text=${encodeURIComponent(frase('conviteZap', url))}`;
    zap.onclick = () => ui.click();
  }
  const entrar = mpEl('mp-modal-entrar');
  if (entrar) entrar.onclick = () => { ui.click(); fecha(); mpEntrar(sala, 'auto', senha); };
  m.classList.remove('hidden');
  entrar?.focus();
}
window.__mpModalSala = mpModalSalaCriada;   // sonda/captura, mesmo precedente do __mpConvite

/* Entrada por LINK (?sala=BR-7K3M). É o caminho de quem recebeu o convite no zap: abre o jogo
   já dentro da sala, sem passar pela lista. Sala privada ainda pede senha — o link diz ONDE é
   a sala, não que você tem permissão. */
async function mpEntrarPorConvite(txt) {
  const alvo = parseConvite(txt);
  show('mp-panel'); mpMontarFormulario();
  if (!alvo) return mpErro(`Convite inválido: "${txt}". O formato é REGIÃO-CÓDIGO, tipo BR-7K3M.`);
  mpEstado('conectando', `PROCURANDO ${alvo.convite}…`);
  const http = httpDoNo(alvo.no);
  mpNoAtual = { ...alvo.no, http, ticketNode: alvo.no.id };
  let sala;
  try { sala = await salaPorConvite(http, alvo.codigo); }
  catch (e) {
    await abrirMultiplayer();
    return mpErro(String(e && e.message || '').includes('http_429')
      ? 'Calma aí: muitas tentativas seguidas. Espere um minuto antes de abrir outro convite.'
      : 'Não deu pra procurar a sala agora. Tente novamente em instantes.');
  }
  if (!sala) { await abrirMultiplayer(); return mpErro(`A sala ${alvo.convite} não existe mais. Escolha outra abaixo.`); }
  mpEntrar(sala, 'auto');
}
window.__mpConvite = mpEntrarPorConvite;

// Rewarded solo uses the same authoritative simulation and signed identity as MP.
// Local practice remains accessible from JOGAR.
let tretaSoloStarting = false;
document.addEventListener('cs-treta-multiplayer', (e) => {
  if (e.cancelable && mpConectando) { e.preventDefault(); return; }   // servidor que voltou não tira quem está entrando
  document.querySelector('[data-hub-tab="jogar"]')?.click();
  void abrirMultiplayer();
});
document.addEventListener('cs-treta-solo', async () => {
  if (mpConectando || tretaSoloStarting) return;
  tretaSoloStarting = true;
  show('mp-panel');
  mpEstado('conectando', 'PREPARANDO SUA PARTIDA SOLO…');
  try {
    if (ehMapaJavaporcos(app.currentMap)) return mpErro('Javaporcos tem partida cooperativa na lista de salas. Para treinar sozinho, use JOGAR.');
    mpNos = ordenarNos(await sondarNos(NOS));
    const no = mpNos.find(n => n.online && n.soloVerified && mpNoPermitePvp(n));
    if (!no) return mpErro('Nenhum servidor de partidas solo premiadas está disponível agora. Você pode jogar no menu JOGAR.');
    mpSelecionarNo(no);
    const ticket = await obterMpTicket('create');
    const senha = host.identidade.uuid();
    if (!senha) throw new Error('host: partida solo premiada requer gerador de ID');
    const ctf = modoEfetivoAtual() === 'ctf';
    const sala = await createRoom(no.http, {
      name: 'SOLO TRETA$', solo: true, private: true, password: senha,
      mapId: app.currentMap, mapas: [app.currentMap], ctf, mode: ctf ? 'ctf' : 'rounds',
      teamSize: Math.max(2, settings.bots || 4), creatorNick: (nickEl.value || '').trim(),
    }, ticket);
    await mpEntrar({...sala, id: sala.room || sala.id}, 'E', senha);
  } catch { mpErro('Não deu para abrir a partida solo agora. Tente novamente em instantes.'); }
  finally { tretaSoloStarting = false; }
});

function mpMontarFormulario() {
  const priv = mpEl('mp-privada'), wrap = mpEl('mp-senha-wrap');
  if (priv && wrap) priv.onchange = () => { wrap.hidden = !priv.checked; };
  const rot = mpEl('mp-rotacao');
  if (rot && !rot._ok) {
    rot._ok = true;
    rot.onchange = () => { ui.click(); mpSincronizarMapas(); };
    mpEl('mp-modo').addEventListener('change', () => mpSincronizarMapas());   // o crachá CAPTURA e o travamento do Flávio dependem do modo
    mpEl('mp-teamsize').addEventListener('change', () => mpSincronizarMapas());   // Flávio exige rounds com 2+ por time
    mpEl('mp-mapas-todos').onclick = () => { ui.click(); mpMapasEscolhidos = new Set(mpMapasDoNo.filter(mpMapaCompativel)); mpPintarMapas(); };
    mpEl('mp-mapas-limpar').onclick = () => { ui.click(); mpMapasEscolhidos.clear(); mpPintarMapas(); };
  }
  mpSincronizarMapas();
  const criar = mpEl('mp-criar');
  if (criar) criar.onclick = async () => {
    ui.click(); mpErro('');
    if (!mpNoAtual) return mpErro('Escolha um servidor primeiro.');
    if (!mpNoPermitePvp(mpNoAtual)) return mpErro('Este servidor não cria salas PvP. Escolha outro servidor.');
    const privada = mpEl('mp-privada').checked;
    const senha = mpEl('mp-senha').value.trim();
    if (privada && !senha) return mpErro('Sala privada precisa de senha.');
    const aDedo = mpEl('mp-rotacao').value === 'escolher';
    const escolhidos = [...mpMapasEscolhidos];
    if (aDedo && (!escolhidos.length || escolhidos.some((id) => !mpMapasDoNo.includes(id) || !MAPS[id] || MAPS[id].objectiveMode === 'horde'))) return mpErro('Escolha pelo menos um mapa disponível para sua sala.');
    if (aDedo && escolhidos.some((id) => !mpMapaCompativel(id)))
      return mpErro('Operação Flávio exige rounds e pelo menos 2 por time. Ajuste modo/tamanho ou desmarque o mapa.');
    const ctf = mpEl('mp-modo').value === 'ctf';
    try {
      const ticket = await obterMpTicket('create');
      const sala = await createRoom(mpNoAtual.http, {
        name: mpEl('mp-nome').value.trim(),
        // com a lista a dedo a rotação vira só o plano B do servidor (lista inválida = recorte)
        rotacao: aDedo ? 'todos' : mpEl('mp-rotacao').value,
        ...(aDedo ? { mapas: escolhidos, mapId: escolhidos[0] } : {}),
        ctf, mode: ctf ? 'ctf' : 'rounds', private: privada, password: senha, maxPlayers: 10,
        teamSize: +mpEl('mp-teamsize').value || 5,   // teamSize do criador: 1 = X1 sem bots (backend #29, relato 21/09)
        creatorNick: ($('nick-input').value || '').trim() || null,
      }, ticket);
      let cheia = { ...sala, id: sala.room || sala.id };
      /* o convite pode não vir no POST — a lista é a fonte que já o carrega; busca a sala
         recém-criada lá antes de mostrar o modal, que existe PARA o copy do código */
      if (!cheia.convite) {
        try {
          const daLista = (await listRooms(mpNoAtual.http)).find((r) => r.id === cheia.id);
          if (daLista) cheia = { ...daLista, ...cheia, convite: daLista.convite };
        } catch { /* sem lista, o modal mostra a sala sem código */ }
      }
      mpModalSalaCriada(cheia, senha);
    } catch (err) {
      mpErro(err && err.message === 'http_429'
        ? 'Esse servidor está no limite de salas. Tente outra região.'
        : 'Não deu pra criar a sala. Tente de novo.');
    }
  };
  /* JOGAR COM AMIGOS: sala privada SEM senha (o código é a chave, backend#62) com o padrão de
     quem não quer configurar nada, direto no modal do convite. Escolher fica no MAIS OPÇÕES. */
  const amigos = mpEl('mp-amigos');
  if (amigos) amigos.onclick = async () => {
    ui.click(); mpErro('');
    if (amigos.disabled) return;
    if (!mpNoAtual) return mpErro(tr('Escolha um servidor primeiro.'));
    /* nó sem `salaConvite` listaria a sala com o código e abriria pelo id: só nó que anuncia;
       nenhum = o formulário, que exige senha */
    const no = mpNoAtual.salaConvite && mpNoPermitePvp(mpNoAtual) ? mpNoAtual : mpNos.find((n) => n.online && n.salaConvite && mpNoPermitePvp(n));
    if (!no) {
      const criar = mpEl('mp-panel').querySelector('.mp-criar');
      if (criar) criar.open = true;
      return mpErro(tr('Este servidor ainda não cria sala só com convite. Use MAIS OPÇÕES e crie com senha.'));
    }
    if (no !== mpNoAtual) mpSelecionarNo(no);
    const nick = ($('nick-input').value || '').trim();
    amigos.disabled = true;   // dois cliques não criam duas salas
    try {
      const ticket = await obterMpTicket('create');
      const sala = await createRoom(mpNoAtual.http, {
        // vazio = o nó dá nome ("SALA R7"); o tamanho de time fica no padrão do servidor
        name: nick ? `SALA DE ${nick}`.toUpperCase().slice(0, 24) : '',
        rotacao: 'todos',
        ctf: false, mode: 'rounds', private: true, password: '', maxPlayers: 10,
        creatorNick: nick || null,
      }, ticket);
      mpModalSalaCriada({ ...sala, id: sala.room || sala.id });
    } catch (err) {
      mpErro(err && err.message === 'http_429'
        ? tr('Esse servidor está no limite de salas. Tente outra região.')
        : tr('Não deu pra criar a sala. Tente de novo.'));
    } finally {
      amigos.disabled = false;
    }
  };
  const at = mpEl('mp-atualizar'); if (at) at.onclick = () => { ui.click(); mpAtualizarSalas(); };
  const back = mpEl('mp-back'); if (back) back.onclick = () => { ui.click(); clearInterval(mpTimerLista); show('main-menu'); };
  /* JOGO RÁPIDO: a melhor sala aberta do nó de menor ping — oficiais primeiro, depois as
     mais cheias (mesmo critério da lista). Sem sala com vaga, CRIA uma pública padrão:
     "rápido" que devolve "não achei nada" não é rápido, é beco. */
  const quick = mpEl('mp-quick');
  if (quick) quick.onclick = async () => {
    ui.click(); mpErro('');
    if (!mpNoAtual || !mpNoAtual.online) return mpErro('Nenhum servidor online agora.');
    // Quem clica em QUICK PLAY não quer o menor ping, quer gente: sonda de novo (a lotação da
    // lista pode ter minutos) e vai para o nó onde há alguém, até o teto de 150 ms.
    mpEstado('conectando', 'PROCURANDO GENTE…');
    try { mpNos = ordenarNos(await sondarNos(NOS)); mpDesenharNos(); } catch { /* segue com a lista que tem */ }
    const alvo = melhorNoParaJogar(mpNos.filter(mpNoPermitePvp));
    if (!alvo) return mpErro('Nenhum servidor de salas PvP está disponível agora.');
    if (alvo.id !== mpNoAtual.id) mpSelecionarNo(alvo); else mpNoAtual = alvo;
    mpEstado('conectando', 'PROCURANDO SALA…');
    let salas = [];
    try { salas = await listRooms(mpNoAtual.http); } catch { /* lista fora = cria sala */ }
    const aberta = salas
      .filter((r) => !r.private && r.mode !== 'horde' && r.cooperative !== true && MAPS[r.mapId || r.map]?.objectiveMode !== 'horde' && ((r.livre?.E || 0) + (r.livre?.B || 0)) > 0)
      .sort((a, b) => (b.oficial - a.oficial) || (b.players - a.players))[0];
    if (aberta) return mpEntrar(aberta, 'auto');
    try {
      const ticket = await obterMpTicket('create');
      const sala = await createRoom(mpNoAtual.http, {
        name: 'TRETA RÁPIDA', rotacao: 'todos',
        ctf: false, mode: 'rounds', private: false, password: '', maxPlayers: 10,
        creatorNick: ($('nick-input').value || '').trim() || null,
      }, ticket);
      mpEntrar({ ...sala, id: sala.room || sala.id }, 'auto');
    } catch {
      mpEstado('on', `ONLINE · ${mpNoAtual.nome.split('·')[0].trim()} · ${mpNoAtual.ping} ms`);
      mpErro('Não deu pra entrar agora. Tente uma sala da lista.');
    }
  };
  /* entrada por CÓDIGO (BR-7K3M): o caminho de quem recebeu convite fora do link */
  const form = mpEl('mp-convite-form');
  if (form && !form._ok) {
    form._ok = true;
    form.onsubmit = (e) => {
      e.preventDefault(); ui.click();
      const txt = (mpEl('mp-convite-in')?.value || '').trim();
      if (!txt) return mpErro('Digite o código do convite (formato REGIÃO-CÓDIGO, tipo BR-7K3M).');
      mpEntrarPorConvite(txt);
    };
  }
}

/* Abre o socket e SÓ ENTÃO começa a partida. A ordem importa: o welcome traz o mapa, as
   facções e o modo que o servidor está rodando — é ele que manda, não o que estava
   escolhido no menu. Começar antes seria carregar o mapa errado e trocar na cara do jogador. */
async function mpEntrar(sala, team = 'auto', senha = '') {
  if (cenario && app.game?.cenario) { quitToMenu(); return; }
  if (mpConectando) return;   // dois cliques em ENTRAR não podem abrir dois sockets
  mpErro('');
  const nick = ($('nick-input').value || '').trim();
  /* sala só por convite (`senha: false`, backend#62): entra pelo CÓDIGO, sem senha; pelo id o
     nó responde que ela não existe. Nó antigo não manda `senha` e a privada segue pedindo. */
  const soConvite = sala.private && sala.senha === false && !!sala.codigo;
  if (sala.private && !soConvite && !senha) {
    senha = (prompt('Essa sala é privada. Senha:') || '').trim();
    if (!senha) return;
  }
  mpEstado('conectando', `CONECTANDO · ${sala.name || sala.convite || 'SALA'}…`);
  mpConectando = true;
  const minha = ++mpEntrada, largada = () => minha !== mpEntrada;
  // Autorização inicial, renovação e sessão pertencem ao mesmo nó, mesmo se a lista mudar.
  const no = mpNoAtual;
  /* A sala só abre com o código da partida aqui: o nó conta com o `pronto` de quem entrou.
     Régua: tests/sala-espera-partida.test.mjs. */
  try { await baixaPartida(); }
  catch {
    if (largada()) return;
    mpConectando = false;
    if (no.online) mpEstado('on', `ONLINE · ${no.nome.split('·')[0].trim()} · ${no.ping} ms`);
    else mpEstado('erro', 'SALA NÃO ABERTA');   // convite: o nó ainda não foi sondado
    return mpErro('Não deu para baixar a partida. Tente novamente.', () => { mpNoAtual = no; mpEntrar(sala, team, senha); });
  }
  if (largada()) return;
  let ticket;
  try { ticket = await obterMpTicket('connect', no); }
  catch {
    if (largada()) return;
    mpConectando = false;
    return mpErro('Não deu para autorizar a conexão. Tente novamente.');
  }
  if (largada()) return;
  const net = new NetClient(no.url.replace(/\/ws.*$/, '') + '/ws', {
    nome: nick || null, room: sala.id, codigo: soConvite ? sala.codigo : null, pw: senha, team, ticket,
    refreshTicket: () => obterMpTicket('connect', no),
    csha: String(window.__CS_BUILD?.sha || ''),   // mp_session grava o build do navegador (backend#22)
  });
  /* Espera COM feedback: o connect pode levar segundos numa região longe, e tela parada sem
     mensagem lê como "cliquei e não aconteceu nada" (BUG-88). O prazo é do net.connect(). */
  mpErro(`Conectando na sala ${sala.name || sala.id}…`);
  let welcome;
  try { welcome = await net.connect(); }
  catch (err) {
    if (largada()) return;
    mpConectando = false;
    const m = String(err && err.message || '');
    if (mpNoAtual.online) mpEstado('on', `ONLINE · ${mpNoAtual.nome.split('·')[0].trim()} · ${mpNoAtual.ping} ms`);
    else mpEstado('erro', 'SERVIDORES FORA DO AR');
    if (m.includes('versao_incompativel')) {
      // Nó simulando outra versão do jogo (incidente da frota, 11/09). Recarregar resolve
      // quando é cache do jogador; quando é o nó, a mensagem diz as duas versões.
      const d = err?.detalhe || {};
      return mpErro(`Este servidor roda outra versão do jogo (nó ${d.no || '?'} · você ${d.jogo || '?'}). `
        + 'Recarregue a página; se continuar, escolha outra região.', true);
    }
    return mpErro(m.includes('bad_password') ? 'Senha errada.'
      : m.includes('room_full') ? 'Sala cheia.'
      : m.includes('room_not_found') ? 'Essa sala não existe mais.'
      : m.includes('muitas_tentativas') ? 'Muitas tentativas seguidas. Espere um minuto e tente de novo.'
      : m.includes('protocolo_incompativel') ? 'Este servidor fala uma versão antiga do jogo. Recarregue a página; se continuar, escolha outra região.'
      : m.includes('timeout') ? 'O servidor demorou demais pra responder. Tente de novo ou escolha outra região.'
      : 'Não deu pra conectar nesse servidor.');
  }
  if (largada()) { net.close(); return; }
  mpConectando = false;
  mpErro('');
  mpEstado('on', `NA SALA · ${sala.name || sala.convite || ''}`);
  clearInterval(mpTimerLista);
  mpSessao = { net, sala, no };
  // chat de sala (#686): inerte sem welcome.chat; vive na sessão, não no Game, então sobrevive à troca de mapa
  mpSessao.chat = montarChatSala({ net, obterJogo: () => app.game, tr, frase, convite: sala.convite || sala.id || '', toque: TOUCH });
  /* O SERVIDOR dita o cenário. `currentMap`/`matchMode` são as variáveis que o startGame lê.
     Nó desatualizado ainda sorteia mapa PARADO: recusar é a única saída honesta — trocar o
     mapa por conta própria dessincroniza do servidor. Contrato: docs/maps/MAPAS-PARADOS.md. */
  if (noServeMapaParado(welcome.map, net)) return;
  mpGuardarEscolhaSp();
  if (MAPS[welcome.map]) app.currentMap = welcome.map;
  app.matchMode = welcome.ctf ? 'ctf' : 'rounds';
  app.modoEscolhido = true;
  host.medicao.entrouNaSala({ map: app.currentMap, mode: app.matchMode });
  net.onClose = () => mpDesconectou();
  net.onSlot = async (m) => {
    if (mpSessao?.net === net) mpSessao.chat?.aoMudarSlot(m);
    await transitionSlot(m, net.meta, {
      team: app.currentTeam, faction: app.currentFaction, enemyFaction: app.currentEnemyFaction, char: app.currentChar,
    }, (id) => CHARACTERS.some((c) => c.id === id), async (next) => {
      app.currentTeam = next.team; app.currentFaction = next.faction;
      app.currentEnemyFaction = next.enemyFaction; app.currentChar = next.char;
      mpAtualizarBarraSpec(m);
      if (mpSessao?.net === net) await startGame(app.currentTeam, app.currentChar, app.currentEnemyFaction, true);
      if (mpSessao?.net === net && net.yourEnt === m.yourEnt && app.game?.online) {
        mpMostrarIdentidade({ ...net.meta, ...m });
        mpPedirPersonagemPreferido(net, m.motivo);
      }
    });
  };
  net.onPersonagem = (m) => {
    if (m.ent !== net.yourEnt) return;
    app.currentChar = m.char;
    if (mpSessao?.net === net && app.game?.online) mpMostrarIdentidade({
      ...net.meta, yourEnt: net.yourEnt, yourTeam: net.yourTeam, espectador: net.espectador,
    });
  };
  // Próximo mapa anunciado no início do placar: pré-carrega enquanto o placar está na tela.
  net.onProximo = (m) => {
    if (mpSessao?.net !== net) return;
    // erro síncrono aqui não pode subir: no WebTransport ele derrubaria o laço de leitura
    try { mpPreCarregarProximo(m); } catch (e) { console.warn('[mp] próximo mapa falhou (a virada carrega):', e && e.message); }
  };
  // Nova partida no servidor (mapa girou): mesmo conteúdo do welcome, remonta por cima.
  // Sem isto o cliente ficava no mapa velho com ids mortos — BUG-112 (KNOWN-BUGS.md).
  net.onPartida = async (m) => {
    if (mpSessao?.net !== net) return;
    // o nó segura o round 1 até o `pronto` (teto de 10 s lá): ele sai por qualquer caminho
    try {
      mpPararContagemProximo();
      mpSessao.chat?.aoMudarMeta(net.meta);
      if (noServeMapaParado(m.map, net)) return;
      mpGuardarEscolhaSp();
      if (MAPS[m.map]) app.currentMap = m.map;
      app.matchMode = m.ctf ? 'ctf' : 'rounds';
      await mpMontarPartida(net, m);
    } finally { if (mpSessao?.net === net) net.avisarPronto(m.partida); }
  };
  await mpMontarPartida(net, welcome);
}

/* PRÓXIMO MAPA NO PLACAR: os mesmos carregadores essenciais do _startGame, em segundo
   plano, com os ids anunciados pelo nó; o perfil móvel adia fauna e armas não equipadas. A tela de fim mostra nome e contagem; VOLTAR AO MENU segue ao lado. */
let mpContagemProximo = null;
function mpPararContagemProximo() {
  clearInterval(mpContagemProximo); mpContagemProximo = null;
  // partida seguinte sem `proximo` (nó antigo) não pode herdar o nome do mapa de agora
  const rotulo = $('match-next');
  if (rotulo) rotulo.textContent = tr('PRÓXIMO MAPA CARREGANDO…');
}
function mpPreCarregarProximo(m) {
  const plano = planoPreload(m, { maps: MAPS, glbChars: GLB_CHARS, weaponIds: WEAPON_IDS });
  if (!plano) return;
  const nome = tr(m.mapNome || MAPS[plano.mapId].name || plano.mapId);
  const rotulo = $('match-next');
  const pinta = () => { if (rotulo) rotulo.textContent = textoProximo(nome, segundosAteVirada(m), LANG); };
  mpPararContagemProximo();
  pinta();
  mpContagemProximo = setInterval(pinta, 250);
  const armas = [...new Set([charWeapon(app.currentChar), ...plano.weapons])].filter(Boolean);
  const mapaReady = plano.mapId === 'loja_h' && plano.seed != null
    ? defineSeedHavan(plano.seed)
    : comMapaCarregado(plano.mapId, (mapa) => mapa);
  Promise.all([
    plano.chars.length ? preloadCharacterAssets(plano.chars, { weapons: armas }) : null,
    sfx.preloadWeaponSamples(armas),
    ehMapaJavaporcos(plano.mapId) ? sfx.preloadJavaporcos().catch(e => console.warn('JAV-AUDIO: preload falhou', e)) : null,
    mapaReady.then((mapa) => preloadMapProps(mapPropIds(mapa))),
    mapaReady.then((mapa) => preloadMapAmbientLife(mapa, { mobileAuto: MOBILE_AUTO })),
    mapaReady.then((mapa) => mapa.preload ? mapa.preload() : null),
    preloadAuthoredFamilies(authoredBootFamilies(POINTER_COARSE ? [] : armas)),
  ]).catch((e) => console.warn('[mp] pré-carga do próximo mapa falhou (a virada carrega):', e && e.message));
}

/* Monta (ou remonta) a partida a partir de um welcome/partida: lado, facções e personagem
   são do CORPO que o servidor deu; espectador usa qualquer um da facção (preload não vazio). */
async function mpMontarPartida(net, m) {
  // o lado do jogador vem do servidor; a facção também (a sala LIVRE sorteia)
  const lado = m.yourTeam === 'B' ? 'B' : 'E';
  const faccaoMinha = lado === 'B' ? m.faccaoB : m.faccaoE;
  const faccaoDele = lado === 'B' ? m.faccaoE : m.faccaoB;
  const meuNoRoster = (m.roster || []).find((r) => r.id === m.yourEnt);
  const personagem = (meuNoRoster && CHARACTERS.some((c) => c.id === meuNoRoster.char) ? meuNoRoster.char : null)
    || (CHARACTERS.find((c) => c.team === faccaoMinha) || CHARACTERS[0]).id;
  await startGame(lado, personagem, faccaoDele, true);
  if (mpSessao?.net === net && net.yourEnt === m.yourEnt && app.game?.online) {
    mpAtualizarBarraSpec(m);
    mpMostrarIdentidade(m);
    mpPedirPersonagemPreferido(net);
  }
}

/* O personagem escolhido vale no multiplayer: o servidor troca o corpo herdado do bot.
   Fora do lado, avisa e oferece a troca (docs/adr/0007-personagem-escolhido.md). */
function mpPedirPersonagemPreferido(net, motivo = null) {
  const escolhido = personagemEscolhido();
  const d = decidirPersonagemMp({
    escolhido, atual: app.currentChar, lado: net.yourTeam, espectador: net.espectador,
    aceita: net.aceitaPersonagem(), podeNoLado,
  });
  mpAvisoPersonagem(null);
  if (d.acao === 'pedir') net.pedirPersonagem(d.id);
  else if (d.acao === 'avisar-servidor') mpAvisoPersonagem(`${escolhido.name}: este servidor ainda não troca o personagem.`);
  else if (d.acao === 'avisar-lado') {
    const nomeLado = (l) => FACTION_NAME[l] || 'TIME';
    const cheio = motivo === 'lado_cheio' ? ` O ${nomeLado(d.outroLado)} está cheio agora.` : '';
    mpAvisoPersonagem(`${escolhido.name} não joga no ${nomeLado(net.yourTeam)}.${cheio}`, {
      ir: `IR PARA O ${nomeLado(d.outroLado)}`,
      onIr: () => { ui.click(); net.pedirTime(d.outroLado); app.game?.resume(); },
    });
  }
}
function mpAvisoPersonagem(texto, oferta = null) {
  for (const id of ['mp-identity-toast', 'mp-identity-pause']) {
    const el = document.querySelector(`#${id} .mp-identity-aviso`);
    if (el) { el.textContent = (texto || '') + (oferta && id === 'mp-identity-toast' ? ' ESC para trocar.' : ''); el.hidden = !texto; }
  }
  const acoes = $('mp-personagem-acoes');
  if (!acoes) return;
  acoes.hidden = !oferta;
  if (!oferta) return;
  $('mp-personagem-ir').textContent = oferta.ir;
  $('mp-personagem-ir').onclick = oferta.onIr;
  $('mp-personagem-outro').onclick = () => { ui.click(); if (mpSessao) abrirTrocaOnline(); };
  if (texto) {
    const toast = $('mp-identity-toast');
    if (toast) { toast.hidden = false; clearTimeout(mpIdentityTimer); mpIdentityTimer = setTimeout(() => { toast.hidden = true; }, 9000); }
  }
}

/* Queda de conexão: o servidor reserva o slot por 45 s e o cliente tenta
 * reconectar antes de mostrar a opção de entrar novamente. */
let mpReconectando = false;
function mpDesconectou() {
  if (!mpSessao) return;
  if (mpReconectando) return;   // desconectou DURANTE tentativa de reconexão — o loop cuida
  const sessao = mpSessao;
  const { sala, no } = sessao;
  const team = sessao.net?._lastTeam || 'auto';
  /* A instância local termina aqui mesmo quando o servidor preserva o slot para reconexão.
   * Conta este trecho antes de descartar o jogo; uma reconexão cria a próxima sessão local. */
  try { host.medicao.partidaFechada(); } catch { /* diagnóstico não bloqueia a reconexão */ }
  mpPararContagemProximo();
  sessao.chat?.destruir();
  mpSessao = null;
  mpDevolverEscolhaSp();
  limpaContextoPartida();
  mpFecharBarraSpec();
  try { descartaJogo(); } catch { /* já foi */ }
  soltarPartida();
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* sem lock */ }
  show('mp-panel');
  mpTentarReconectar(sala, no, team);
}

async function mpTentarReconectar(sala, no, team) {
  mpReconectando = true;
  const fim = await insistirNaReconexao({
    aviso: (tentativa) => mpEstado('conectando', `RECONNECTING · tentativa ${tentativa}…`),
    desistiu: () => !document.getElementById('mp-panel') || document.getElementById('mp-panel').classList.contains('hidden'),
    naSala: () => !!mpSessao,
    entrando: () => mpConectando,
    entrar: () => { mpNoAtual = no; return mpEntrar(sala, team); },
  });
  mpReconectando = false;
  if (fim !== 'prazo') return;
  /* saiu de todas — agora sim o quit de telemetria e a mensagem honesta */
  try { host.medicao.partidaFechada(); host.medicao.partidaAbandonada({ contaNoFunil: false }); } catch { /* diagnóstico não bloqueia */ }
  abrirMultiplayer().then(() => mpErro('A conexão com o servidor caiu. Entre de novo.'));
}

/* Barra do espectador: quem está assistindo tem que saber que está assistindo, de quem é a
   visão, e como entrar em campo quando abrir vaga. Sem ela o modo espectador é
   indistinguível de "o jogo travou olhando pro outro". */
function mpAtualizarBarraSpec(estado) {
  if (!mpSessao) return;
  const espectando = !!(estado && estado.espectador);
  let bar = document.getElementById('mp-spec-bar');
  if (!espectando) { mpFecharBarraSpec(); return; }
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'mp-spec-bar';
    bar.innerHTML = '<span>ASSISTINDO <b id="mp-spec-quem">—</b></span>'
      + '<button id="mp-spec-prev" type="button">◂ ANTERIOR</button>'
      + '<button id="mp-spec-next" type="button">PRÓXIMO ▸</button>'
      + '<button id="mp-spec-e" type="button">ENTRAR NO TIME E</button>'
      + '<button id="mp-spec-b" type="button">ENTRAR NO TIME B</button>'
      + '<button id="mp-spec-sair" type="button">SAIR</button>';
    document.body.appendChild(bar);
    bar.querySelector('#mp-spec-prev').onclick = () => window.__game?._mp?.trocarAlvo(-1);
    bar.querySelector('#mp-spec-next').onclick = () => window.__game?._mp?.trocarAlvo(1);
    bar.querySelector('#mp-spec-e').onclick = () => mpSessao?.net.pedirTime('E');
    bar.querySelector('#mp-spec-b').onclick = () => mpSessao?.net.pedirTime('B');
    bar.querySelector('#mp-spec-sair').onclick = () => { mpSair(); };
    /* Atualiza a lotação dos botões pelo SNAPSHOT (é o servidor que diz se há vaga). Um botão
       "ENTRAR" que está sempre aceso e não faz nada é pior que um botão apagado. */
    bar._timer = setInterval(() => {
      const mp = window.__game?._mp;
      const vagas = mp?.vagas;
      const quem = document.getElementById('mp-spec-quem');
      if (quem) quem.textContent = mp?.nomeAlvo || '—';
      const be = document.getElementById('mp-spec-e'), bb = document.getElementById('mp-spec-b');
      const meta = mpSessao?.net?.meta || {};
      const nomeE = meta.nomeE || 'ESQUERDA', nomeB = meta.nomeB || 'DIREITA';
      if (be) { be.disabled = !(vagas && vagas.E > 0); be.textContent = `ENTRAR: ${nomeE}${vagas ? ` (${vagas.E})` : ''}`; }
      if (bb) { bb.disabled = !(vagas && vagas.B > 0); bb.textContent = `ENTRAR: ${nomeB}${vagas ? ` (${vagas.B})` : ''}`; }
    }, 400);
  }
}
function mpFecharBarraSpec() {
  const bar = document.getElementById('mp-spec-bar');
  if (bar) { clearInterval(bar._timer); bar.remove(); }
}
export function mpEncerrarSessao() {
  const s = mpSessao; mpSessao = null;
  mpDevolverEscolhaSp();
  mpLimparIdentidade();
  s?.chat?.destruir();
  mpFecharBarraSpec();
  try { s?.net.close(); } catch { /* já fechado */ }
}
/* Sair da partida online. Fecha o socket ANTES de derrubar o jogo: o servidor precisa
   liberar o corpo (senão fica um manequim segurando vaga até o heartbeat derrubar). */
function mpSair() {
  try { if (app.game) { host.medicao.partidaFechada(); host.medicao.partidaAbandonada({ contaNoFunil: false }); } } catch { /* diagnóstico não bloqueia a saída */ }
  mpEncerrarSessao();
  limpaContextoPartida();
  try { descartaJogo(); } catch { /* já foi */ }
  soltarPartida();
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* sem lock */ }
  show('main-menu');
}
