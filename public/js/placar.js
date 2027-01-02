/* Placar da partida (TAB, fim de rodada e fim de partida). Recebe a partida em dados; não conhece o Game. */
import { urlDoBrasao } from './brasoes_versao.js';
import { escapeClanName } from './clan-label.js';
import { tr } from './i18n.js';

const PLAYER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ERRO_AMIGO = { session_expired: 'ENTRE NA CONTA', rate_limited: 'CALMA…', blocked: 'INDISPONÍVEL', not_found: 'SEM CONTA', self_action: 'VOCÊ :-)' };

// Da visita inteira: o clique é ligado uma vez no elemento, e cada partida cria um Placar.
const amigosPedidos = new Set();

const brasao = (lado) => `<img class="sb-crest" src="/${urlDoBrasao(lado.toLowerCase())}" alt="">`;

function botaoAmigo(c, online) {
  if (document.documentElement.dataset.ui !== 'v3' || !online || c.isPlayer || !c._playerId || amigosPedidos.has(c._playerId)) return '';
  return `<button class="sb-amigo" data-amigo="${c._playerId}">${tr('+AMIGO')}</button>`;
}

async function pedirAmizade(botao) {
  const pid = botao.dataset.amigo;
  botao.disabled = true; botao.textContent = '…';
  try {
    const r = await fetch('/api/social', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'request', target: pid }), signal: AbortSignal.timeout(12000) });
    const out = await r.json().catch(() => ({}));
    if (r.ok) {
      amigosPedidos.add(pid);
      botao.textContent = tr('PEDIDO ENVIADO');
      return;
    }
    botao.textContent = tr(ERRO_AMIGO[out.error] || 'NÃO DEU');
  } catch { botao.textContent = tr('SEM REDE'); }
  setTimeout(() => { botao.disabled = false; }, 4000);
}

function cabecalho(q) {
  const segundos = Math.max(0, Math.ceil(q.resta));
  const relogio = q.arena ? tr('VIRA-CASACA') : `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
  const andamento = q.arena ? `${tr('CONVERSÕES')}: ${q.conversoes}` : `RODADA ${q.rodada}/${q.rodadas}`;
  return (q.resultado ? `<span class="sb-result">${q.resultado.titulo}</span><span class="sb-result-sub">${q.resultado.sub}</span>` : '')
    + `<span class="sb-clock">${andamento} · <em>${relogio}</em></span>`
    + `<span class="sb-score"><b class="tp">${brasao('E')}<span class="sb-team-name">${q.nomes.E}</span><strong class="sb-score-num">${q.pontos.E}</strong></b>`
    + `<span class="sb-vs">VS</span><b class="tb"><strong class="sb-score-num">${q.pontos.B}</strong><span class="sb-team-name">${q.nomes.B}</span>${brasao('B')}</b></span>`;
}

function linha(c, i, q) {
  const score = Math.max(0, c.kills * 100 + (c.captures || 0) * 250 - c.deaths * 20);
  const ping = 12 + ((c.kills * 7 + c.deaths * 3 + i * 5) % 18);
  const pid = (c.isPlayer || c._netBot === false) && PLAYER_ID.test(c._playerId || '') ? c._playerId : '';
  const avatar = pid || (/^[\w-]+$/.test(c.def?.id || '') ? c.def.id : '');
  return `<tr data-player-id="${pid}" data-av-kind="${pid ? 'player' : 'character'}" data-av="${avatar}"${c.isPlayer ? ' class="me"' : ''}>
            <td class="sb-n">${escapeClanName(c.name, c.clanTag)}${c.isPlayer ? ' ★' : ''}${botaoAmigo(c, q.online)}</td><td>${c.kills}</td><td>${c.deaths}</td><td class="sb-points">${score}</td><td class="sb-ping">${ping}</td>${q.ctf ? `<td>${c.captures || 0}</td>` : ''}</tr>`;
}

// O brasão é o mesmo arquivo da bandeira do Captura, escolhido pela letra do lado.
function coluna(lado, q) {
  // No Captura a ordem é por bandeiras e depois abates; nos outros modos, só abates.
  const ordem = q.ctf ? (a, b) => (b.captures || 0) - (a.captures || 0) || b.kills - a.kills : (a, b) => b.kills - a.kills;
  const linhas = q.corpos.filter((c) => c.team === lado && !c._objectiveNpc).sort(ordem).map((c, i) => linha(c, i, q)).join('');
  return `<div class="sb-col ${lado === 'E' ? 'tp' : 'tb'}${q.ctf ? ' ctf' : ''}">
          <div class="sb-chead"><span class="sb-team">${brasao(lado)}<b>${tr('JOGADOR')}</b></span><span>K</span><span>D</span><span>SCORE</span><span class="sb-ping">PING</span>${q.ctf ? '<span class="sb-cap">CAP.</span>' : ''}</div>
          <table><thead><tr><th>${tr('JOGADOR')}</th><th>K</th><th>D</th><th>SCORE</th><th class="sb-ping">PING</th>${q.ctf ? '<th>CAP.</th>' : ''}</tr></thead>
          <tbody>${linhas}</tbody></table></div>`;
}

export class Placar {
  constructor({ scoreboard, sbCols, hud }) {
    this.painel = scoreboard;
    this.colunas = sbCols;
    this.hud = hud;
  }
  preenche(q) {
    document.querySelector('#scoreboard h3').innerHTML = cabecalho(q);
    this.colunas.innerHTML = coluna('E', q) + coluna('B', q);
    if (this.colunas._amigoLigado) return;
    this.colunas._amigoLigado = true;
    this.colunas.addEventListener('click', (ev) => {
      const botao = ev.target.closest('button.sb-amigo');
      if (botao) pedirAmizade(botao);
    });
  }
  // `sb-on` esconde o #round-banner, que tem a mesma altura do painel (style.css).
  mostra(visivel) {
    this.painel.classList.toggle('hidden', !visivel);
    this.hud.classList.toggle('sb-on', !!visivel);
  }
}
