/* As duas telas de ranking global: o painel do menu e a aba do hub. */
import { rankingTable, playerProfilePath, rankingAvatar } from './ranking-player.js';
import { accountVerifiedBadge } from './account-verified.js';
import { careerRankBadge } from './career-rank.js';
import { api } from './host-api.js';
import { tr } from './i18n.js';

const RANKING_PAGINA = 25;   // página do servidor: api/social.ts chama social_ranking com p_limit=25

export async function mostraRankingNoHub(global, { abrirPerfil }) {
  /* A linha inteira leva ao perfil: role+tabindex no <tr> porque <a> não embrulha linha de
     tabela, e aninhar link dentro de link quebra o teclado e o leitor de tela. */
  const linhaDoJogador = (p, i) => {
    const linha = document.createElement('tr');
    const perfil = playerProfilePath(p) || '';
    const posicao = document.createElement('td'); posicao.textContent = `#${p.position ?? i + 1}`;
    const quem = document.createElement('td');
    const dupla = document.createElement('div'); dupla.className = 'ranking-player';
    const dados = document.createElement('div');
    const nome = document.createElement(perfil ? 'a' : 'span');
    nome.className = 'hub-rank-nick'; nome.textContent = p.nick || '—';
    if (perfil) { nome.href = perfil; nome.setAttribute('tabindex', '-1'); }
    dados.append(nome);
    const selo = accountVerifiedBadge(p.account_verified); if (selo) dados.append(selo);
    const patente = careerRankBadge(p.career_points ?? p.points); if (patente) dados.append(patente);
    dupla.append(rankingAvatar(p, { size: 36 }), dados); quem.append(dupla);
    linha.append(posicao, quem);
    for (const valor of [p.points, p.kills, p.kd, p.matches]) {
      const cel = document.createElement('td'); cel.textContent = valor == null ? '—' : String(valor); linha.append(cel);
    }
    if (!perfil) return linha;
    linha.setAttribute('role', 'link'); linha.setAttribute('tabindex', '0');
    linha.dataset.href = perfil;
    linha.setAttribute('aria-label', `${tr('Ver perfil de')} ${p.nick || ''}`.trim());
    // Sem recarregar o jogo: o perfil é tela do hub. Só cai em location.assign sem o hub.
    const irAoPerfil = () => { if (!abrirPerfil(perfil)) location.assign(perfil); };
    linha.onclick = (e) => { if (!e.target?.closest?.('a')) irAoPerfil(); };
    linha.onkeydown = (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); irAoPerfil(); };
    return linha;
  };
  global.textContent = 'Carregando o ranking global…';
  /* Fonte verificada (22/10): /api/social?action=ranking é a única que filtra ranking_exclusion;
     /api/leaderboard devolve pontos de carreira/legado e mostrava quem foi excluído. */
  const data = await api('/api/social?action=ranking&scope=global&period=all&mode=all&game_type=all&team=all');
  if (data?.disabled) {
    global.textContent = 'O ranking global está desligado enquanto a pontuação competitiva não for validada pelo servidor.';
    return;
  }
  if (!Array.isArray(data?.players)) { global.textContent = 'Ranking global indisponível no momento.'; return; }
  if (!data.players.length) { global.textContent = 'Ainda não há jogadores no ranking.'; return; }
  const tabela = document.createElement('table'); tabela.className = 'social-table';
  const cabeca = document.createElement('thead'); const linhaCabeca = document.createElement('tr');
  for (const rotulo of ['POS.', 'JOGADOR', 'PONTOS', 'KILLS', 'K/D', 'PARTIDAS']) {
    const th = document.createElement('th'); th.textContent = tr(rotulo); linhaCabeca.append(th);
  }
  cabeca.append(linhaCabeca); tabela.append(cabeca);
  const corpo = document.createElement('tbody');
  for (const [i, p] of data.players.entries()) corpo.append(linhaDoJogador(p, i));
  tabela.append(corpo);
  global.replaceChildren();
  if (data.own) global.append(Object.assign(document.createElement('p'), { className: 'hub-rank-own', textContent: `Sua posição: #${data.own.position} · ${data.own.points} pontos.` }));
  global.append(tabela);
  /* Rolagem infinita: o servidor serve 25 por página (p_limit fixo em api/social.ts), então a
     próxima página é pedida por offset. O botão é o mecanismo REAL — o observador só o aciona
     quando ele aparece na tela, e sem IntersectionObserver (ou sem mouse) ele continua clicável. */
  if (data.players.length < RANKING_PAGINA) return;
  const mais = document.createElement('button');
  mais.type = 'button'; mais.id = 'hub-rank-mais'; mais.className = 'hub-rank-profile';
  mais.textContent = tr('CARREGAR MAIS');
  let carregando = false, observador = null;
  const encerrar = () => { observador?.disconnect(); mais.remove(); };
  const proximaPagina = async () => {
    if (carregando) return;
    carregando = true; mais.disabled = true; mais.textContent = tr('CARREGANDO…');
    const pagina = await api(`/api/social?action=ranking&scope=global&period=all&mode=all&game_type=all&team=all&offset=${corpo.children.length}`);
    const vieram = Array.isArray(pagina?.players) ? pagina.players : null;
    if (!vieram) { mais.disabled = false; carregando = false; mais.textContent = tr('TENTAR DE NOVO'); return; }
    for (const [i, p] of vieram.entries()) corpo.append(linhaDoJogador(p, corpo.children.length + i));
    if (vieram.length < RANKING_PAGINA) { encerrar(); return; }
    carregando = false; mais.disabled = false; mais.textContent = tr('CARREGAR MAIS');
  };
  mais.onclick = proximaPagina;
  global.append(mais);
  if (typeof IntersectionObserver !== 'function') return;
  observador = new IntersectionObserver((entradas) => { if (entradas.some((e) => e.isIntersecting)) void proximaPagina(); });
  observador.observe(mais);
}
export async function mostraRanking(box, { nick }) {
  box.innerHTML = '<h3>RANKING GLOBAL</h3><div class="rg-off">carregando…</div>';
  const data = await api('/api/leaderboard');
  /* `disabled` é escolha, `indisponível` é defeito — e o jogador lê a diferença.
     A flag mora só no servidor (src/lib/site.ts, RANKING_ON); aqui a gente só
     reage à resposta, pra não existirem duas fontes de verdade que divergem. */
  if (data && data.disabled) {
    box.innerHTML = '<h3>RANKING GLOBAL</h3>' +
      '<div class="rg-off">desligado por enquanto. Seus stats deste navegador continuam contando, ali em cima.</div>' +
      '<div class="rg-links"><a href="/mapa" target="_blank" style="color:var(--cs)">MAPA AO VIVO ↗</a></div>';
    return;
  }
  if (!Array.isArray(data?.players)) {
    box.innerHTML = '<h3>RANKING GLOBAL</h3><div class="rg-off">indisponível no momento</div>';
    return;
  }
  box.innerHTML = '<h3>RANKING GLOBAL (top 10)</h3>';
  if(data.players.length){const wrap=document.createElement('div');wrap.className='social-table-wrap';wrap.appendChild(rankingTable(data.players.slice(0,10),{nick}));box.appendChild(wrap);}
  else {const empty=document.createElement('p');empty.textContent='Ainda vazio — seja o primeiro!';box.appendChild(empty);}
  const links=document.createElement('div');links.className='rg-links';
  const own=data.players.find(p=>p.nick===nick);
  for(const [label,href] of [['RANKING COMPLETO ↗','/ranking'],...(nick?[['MEU PERFIL ↗',playerProfilePath(own || {}) || `/u/${encodeURIComponent(nick)}`]]:[]),['MAPA AO VIVO ↗','/mapa']]){const a=document.createElement('a');a.textContent=label;a.href=href;a.target='_blank';a.rel='noopener noreferrer';links.appendChild(a);}
  box.appendChild(links);
}
