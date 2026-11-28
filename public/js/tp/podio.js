/* Treta Pop · 62 Pódio da semana (aba RANKING do hub). Régua: tools/eval/ui-v3-podio.mjs. */
import { tr, LANG } from '../i18n.js';
import { apiUrl } from '../apibase.js';
import { rankingAvatar, playerProfilePath } from '../ranking-player.js';
import { CAREER_RANKS, careerRank, careerRankTitle } from '../career-rank.js';
import { accountVerifiedBadge } from '../account-verified.js';
import { recorteUrl } from '../data/retratos.js';

/* CLÃ fica fora: /api/social?action=ranking só tem escopo global e friends. */
const ABAS = {
  amigos: { rotulo: 'AMIGOS', scope: 'friends', period: 'week' },
  semana: { rotulo: 'SEMANA', scope: 'global', period: 'week' },
  geral: { rotulo: 'GERAL', scope: 'global', period: 'all' },
};
const PAGINA = 25;
/* "na cola": diferença de até 10% dos pontos de quem persegue, a regra que separa as linhas do 62-podio.html. */
const NA_COLA = 0.1;
const PONTOS_ABATE_MP = 2;
const DIVISAS = ['M3 11l4-3 4 3', 'M3 7.8l4-3 4 3', 'M3 4.6l4-3 4 3'];

const EN = LANG === 'en';
const $ = (id) => document.getElementById(id);
const num = (n) => Number(n).toLocaleString(EN ? 'en-US' : 'pt-BR');
const ordinal = (n) => (EN ? `#${num(n)}` : `${num(n)}º`);
const ehGuest = () => ($('hub-account-login')?.dataset.state || 'guest') === 'guest';

function no(tag, cls = '', texto = '') {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (texto) e.textContent = texto;
  return e;
}

const rota = (aba, offset = 0) => `/api/social?action=ranking&scope=${ABAS[aba].scope}&period=${ABAS[aba].period}&mode=all&game_type=all&team=all${offset ? `&offset=${offset}` : ''}`;

async function buscar(aba, offset = 0) {
  const r = await fetch(apiUrl(rota(aba, offset)), { credentials: 'same-origin', signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(`ranking_${r.status}`);
  const d = await r.json();
  if (d?.disabled) throw new Error('ranking_desligado');
  if (!Array.isArray(d?.players)) throw new Error('ranking_indisponivel');
  return d;
}

export function faltaAte(fim, agora = Date.now()) {
  const ms = new Date(fim).getTime() - agora;
  if (!(ms > 0)) return '';
  const min = Math.floor(ms / 60000), d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`;
}

function quandoZera(semana) {
  try {
    const partes = new Intl.DateTimeFormat(EN ? 'en-US' : 'pt-BR', { timeZone: semana.timezone, weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(semana.ends_at));
    const parte = (t) => partes.find((p) => p.type === t)?.value || '';
    const dia = parte('weekday').replace('-feira', ''), hora = `${parte('hour')}:${parte('minute')}`;
    if (!dia) return '';
    if (EN) return hora === '00:00' ? `Resets ${dia} at midnight.` : `Resets ${dia} at ${hora}.`;
    return hora === '00:00' ? `Zera ${dia} à meia-noite.` : `Zera ${dia} às ${hora}.`;
  } catch { return ''; }
}

const pontosDeCarreira = (p) => (Object.hasOwn(p, 'career_points') ? p.career_points : null);

function patente(pontos) {
  const rank = careerRank(pontos);
  if (!rank) return null;
  const e = no('span', 'tp-podio__pat');
  e.dataset.tier = rank.tier;
  e.title = careerRankTitle(pontos);
  e.innerHTML = `<svg viewBox="0 0 14 14" aria-hidden="true">${DIVISAS.slice(0, rank.marks).map((d) => `<path d="${d}"/>`).join('')}</svg>`;
  e.append(no('span', '', tr(rank.label)));
  return e;
}

function nomeCom(p, tag = 'span', cls = '') {
  const e = no(tag, cls);
  e.append(no('span', 'tp-podio__nick', p.nick || '—'));
  const selo = accountVerifiedBadge(p.account_verified);
  if (selo) e.append(selo);
  return e;
}

/* Os recortes de /img/chars têm fundo chapado (cinza do estúdio ou preto): sai o que encosta na borda
   com a cor do canto. Por dentro nada é tocado, senão roupa e arma escuras furariam junto. */
const TOLERANCIA_FUNDO = 12;
export function tirarFundo(img) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const tela = document.createElement('canvas');
  tela.width = w; tela.height = h;
  const ctx = tela.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const dados = ctx.getImageData(0, 0, w, h), px = dados.data;
  const [r, g, b] = [px[4 * (w + 1)], px[4 * (w + 1) + 1], px[4 * (w + 1) + 2]];
  const fila = [];
  const semear = (i) => {
    if (!px[4 * i + 3] || Math.abs(px[4 * i] - r) + Math.abs(px[4 * i + 1] - g) + Math.abs(px[4 * i + 2] - b) > TOLERANCIA_FUNDO) return;
    px[4 * i + 3] = 0; fila.push(i);
  };
  for (let x = 0; x < w; x++) { semear(x); semear((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { semear(y * w); semear(y * w + w - 1); }
  while (fila.length) {
    const i = fila.pop(), x = i % w;
    if (x > 0) semear(i - 1);
    if (x < w - 1) semear(i + 1);
    if (i >= w) semear(i - w);
    if (i < w * (h - 1)) semear(i + w);
  }
  ctx.putImageData(dados, 0, 0);
  return tela;
}

/* Corpo inteiro só de quem tem recorte do personagem em disco; os outros sobem com o retrato do ranking. */
function figura(p) {
  const recorte = recorteUrl(p.last_character);
  const e = no('span', recorte ? 'tp-podio__figura' : 'tp-podio__figura tp-podio__figura--rosto');
  const rosto = () => { e.className = 'tp-podio__figura tp-podio__figura--rosto'; e.replaceChildren(rankingAvatar(p, { size: 160 })); };
  if (!recorte) { rosto(); return e; }
  const img = new Image();
  img.decoding = 'async';
  img.onerror = rosto;
  img.onload = () => { try { e.replaceChildren(tirarFundo(img)); } catch { rosto(); } };
  img.src = recorte;
  return e;
}

function lugar(p, i) {
  const perfil = p && playerProfilePath(p);
  const e = no(perfil ? 'a' : 'div', 'tp-podio__lugar');
  e.dataset.lugar = String(i + 1);
  if (!p) { e.dataset.vago = ''; e.append(no('span', 'tp-podio__bloco')); return e; }
  if (perfil) e.href = perfil;
  const bloco = no('span', 'tp-podio__bloco'), quem = no('span', 'tp-podio__quem');
  const n = no('span', 'tp-podio__num', num(p.position ?? i + 1));
  n.append(no('i'));
  const pontos = no('span', 'tp-num tp-podio__pts', num(p.points ?? 0));
  pontos.append(no('small', '', ` ${tr('pontos')}`));
  quem.append(nomeCom(p, 'b'));
  const pat = patente(pontosDeCarreira(p));
  if (pat) quem.append(pat);
  quem.append(pontos);
  bloco.append(n, quem);
  e.append(figura(p), bloco);
  return e;
}

function distancia(p, acima) {
  const e = no('span', 'tp-num tp-podio__atras');
  const falta = acima ? Number(acima.points) - Number(p.points) : NaN;
  if (!Number.isFinite(falta) || falta < 0) return e;
  if (falta === 0) { e.textContent = tr('empatado'); return e; }
  if (falta <= Number(p.points) * NA_COLA) { e.classList.add('tp-podio__atras--cola'); e.append(no('small', '', tr('na cola'))); }
  e.append(num(falta));
  return e;
}

function linha(p, acima, euId) {
  const perfil = playerProfilePath(p);
  const e = no(perfil ? 'a' : 'div', 'tp-podio__linha tp-podio__cols');
  if (perfil) e.href = perfil;
  if (euId && p.id === euId) e.classList.add('tp-podio__linha--eu');
  e.append(no('span', 'tp-podio__pos', num(p.position)), rankingAvatar(p, { size: 34 }), nomeCom(p, 'span', 'tp-podio__quem-linha'),
    patente(pontosDeCarreira(p)) || no('span'), no('span', 'tp-num tp-podio__pts', num(p.points ?? 0)), distancia(p, acima));
  return e;
}

/* Quem está logo acima: na página carregada ou numa página pedida pela posição; nada é estimado. */
async function alvoDe(own, jogadores, aba) {
  const pos = Number(own.position);
  if (!(pos > 1)) return null;
  const acimaDe = (lista) => { const i = lista.findIndex((p) => p.id === own.id); return i > 0 ? lista[i - 1] : null; };
  const naTela = acimaDe(jogadores);
  if (naTela) return naTela;
  try { return acimaDe((await buscar(aba, Math.max(0, pos - 2))).players); } catch { return null; }
}

function fraseDoAlvo(own, alvo) {
  const e = no('span', 'tp-podio__alvo');
  if (Number(own.position) === 1) { e.append(no('b', 'tp-podio__frase', tr('Você lidera o pódio.'))); return e; }
  if (!alvo) return e;
  const falta = Number(alvo.points) - Number(own.points || 0), pos = Number(alvo.position);
  const frase = no('b', 'tp-podio__frase'), quem = no('span', 'tp-podio__alvo-quem', `${alvo.nick || '—'}${EN ? ', ' : ', o '}#${num(pos)}`);
  if (falta > 0) {
    const n = no('span', 'tp-num tp-podio__falta', num(falta));
    const [antes, depois] = EN ? ['', falta === 1 ? ' point to pass ' : ' points to pass '] : [falta === 1 ? 'Falta ' : 'Faltam ', falta === 1 ? ' ponto pra passar ' : ' pontos pra passar '];
    frase.append(antes, n, depois, quem);
  } else frase.append(EN ? 'Tied with ' : 'Empatado com ', quem);
  const abates = Math.floor(Math.max(0, falta) / PONTOS_ABATE_MP) + 1;
  const sub = EN
    ? `${num(abates)} multiplayer ${abates === 1 ? 'kill' : 'kills'} and ${ordinal(pos)} place is yours.`
    : `${num(abates)} ${abates === 1 ? 'abate' : 'abates'} em multiplayer e o ${ordinal(pos)} lugar é seu.`;
  const rosto = rankingAvatar(alvo, { size: 40 });
  rosto.classList.add('tp-podio__alvo-rosto');
  const texto = no('span', 'tp-podio__alvo-texto');
  texto.append(frase, no('span', 'tp-podio__sub', sub));
  e.append(rosto, texto);
  return e;
}

function proximaPatente(pontos) {
  const rank = careerRank(pontos);
  if (!rank) return null;
  const prox = CAREER_RANKS[CAREER_RANKS.indexOf(rank) + 1];
  const e = no('span', 'tp-podio__prox'), topo = no('span', 'tp-podio__prox-topo');
  if (!prox) { topo.append(no('span', '', tr('Patente máxima')), patente(pontos)); e.append(topo); return e; }
  const barra = no('span', 'tp-podio__barra'), cheio = no('i'), falta = no('span', 'tp-podio__prox-falta');
  const feito = (Number(pontos) - rank.minPoints) / (prox.minPoints - rank.minPoints);
  cheio.style.width = `${Math.round(Math.min(1, Math.max(0, feito)) * 100)}%`;
  barra.dataset.tier = prox.tier;
  barra.append(cheio);
  barra.setAttribute('role', 'img');
  barra.setAttribute('aria-label', careerRankTitle(pontos));
  topo.append(no('span', '', tr('Próxima patente')), patente(prox.minPoints));
  falta.append(EN ? '' : 'faltam ', no('b', 'tp-num', num(prox.minPoints - Number(pontos))), EN ? ' points to go' : ' pontos');
  e.append(topo, barra, falta);
  return e;
}

const irJogar = () => (document.querySelector('[data-tp-aba="jogar"]') || document.querySelector('[data-hub-tab="jogar"]'))?.click();

export function ligar() {
  const painel = $('hub-ranking');
  if (!painel || $('tp-podio')) return;
  const raiz = no('section', 'tp-podio');
  raiz.id = 'tp-podio';
  raiz.setAttribute('aria-label', tr('Pódio da semana'));

  const topo = no('header', 'tp-podio__topo');
  const voltar = no('button', 'tp-podio__voltar', '◀');
  voltar.type = 'button'; voltar.setAttribute('aria-label', tr('Voltar')); voltar.onclick = irJogar;
  const titulo = no('h2', 'tp-disp tp-podio__titulo'), tituloTexto = no('span', 'tp-ital');
  titulo.append(tituloTexto);
  const abas = no('div', 'tp-podio__abas');
  abas.setAttribute('role', 'group'); abas.setAttribute('aria-label', tr('Recorte do pódio'));
  const zera = no('p', 'tp-podio__zera');
  topo.append(voltar, titulo, abas, zera);
  const compartilhar = $('hub-rank-share');
  if (compartilhar) { compartilhar.textContent = tr('COMPARTILHAR'); topo.append(compartilhar); }

  const palco = no('div', 'tp-podio__palco');
  const quadro = no('div', 'tp-podio__quadro'), cab = no('div', 'tp-podio__cab tp-podio__cols'), lista = no('div', 'tp-podio__lista');
  for (const rotulo of ['Pos', '', 'Jogador', 'Patente', 'Pontos', 'Atrás do de cima']) cab.append(no('span', '', rotulo && tr(rotulo)));
  cab.setAttribute('aria-hidden', 'true');
  const aviso = no('p', 'tp-podio__aviso');
  aviso.setAttribute('role', 'status');
  const regra = no('p', 'tp-podio__regra');
  quadro.append(cab, lista, aviso, regra);

  const eu = no('footer', 'tp-podio__eu'), euCorpo = no('div', 'tp-podio__eu-corpo');
  const jogar = no('button', 'tp-btn tp-btn--primario tp-podio__jogar', tr('JOGAR AGORA'));
  jogar.type = 'button'; jogar.onclick = irJogar;
  eu.append(euCorpo, jogar);
  raiz.append(topo, palco, quadro, eu);
  painel.append(raiz);

  let aba = 'semana', pedido = 0, semana = null, relogio = null, vigia = null;

  const pintarZera = () => {
    const falta = ABAS[aba].period === 'week' && semana?.starts_at && semana?.ends_at && semana?.timezone ? faltaAte(semana.ends_at) : '';
    zera.replaceChildren();
    zera.hidden = !falta;
    if (!falta) return;
    const b = no('b', 'tp-num', falta);
    zera.append(no('span', 'tp-podio__zera-longo', `${quandoZera(semana)} ${tr('Faltam')} `), no('span', 'tp-podio__zera-curto', `${tr('zera em')} `), b,
      no('span', 'tp-podio__zera-longo', '.'));
  };

  const pintarAbas = () => {
    abas.replaceChildren();
    for (const [id, def] of Object.entries(ABAS)) {
      const b = no('button', '', tr(def.rotulo));
      b.type = 'button'; b.dataset.aba = id; b.setAttribute('aria-pressed', String(id === aba));
      b.onclick = () => { if (id !== aba) { aba = id; void carregar(true); } };
      abas.append(b);
    }
    tituloTexto.textContent = tr(ABAS[aba].period === 'week' ? 'Pódio da semana' : 'Pódio geral');
    raiz.dataset.aba = aba;
  };

  const pintarRegra = () => {
    const completo = no('a', '', tr('K/D, filtros e 30 dias no ranking completo ▸'));
    completo.href = '/comunidade/ranking';
    regra.replaceChildren(`${tr('Abate solo vale 0,5 ponto; em multiplayer vale 2 quando o servidor confirma contas distintas juntas na rodada.')} ${
      ABAS[aba].period === 'week' ? `${tr('Quem não joga na semana sai do quadro.')} ` : ''}`, completo);
  };

  const pintarEu = async (dados, meu) => {
    const own = dados?.own && Number.isFinite(Number(dados.own.position)) ? dados.own : null;
    euCorpo.replaceChildren();
    eu.dataset.estado = own ? 'no-quadro' : 'fora';
    if (!dados) return;
    if (!own) {
      if (!ehGuest()) { euCorpo.append(no('span', 'tp-podio__fora', tr(ABAS[aba].period === 'week' ? 'Você ainda não pontuou nesta semana.' : 'Você ainda não pontuou no placar.'))); return; }
      const entrar = no('button', 'tp-podio__entrar', tr('ENTRE PRA APARECER NO PLACAR ▸'));
      entrar.type = 'button'; entrar.onclick = () => $('hub-account-login')?.click();
      euCorpo.append(entrar);
      return;
    }
    const id = no('span', 'tp-podio__eu-id'), sob = no('span', 'tp-podio__eu-sob');
    const pat = patente(pontosDeCarreira(own));
    if (pat) sob.append(pat);
    sob.append(no('span', 'tp-num tp-podio__eu-pts', num(own.points ?? 0)));
    id.append(nomeCom(own, 'b'), sob);
    const rosto = rankingAvatar(own, { size: 48 });
    rosto.classList.add('tp-podio__eu-rosto');
    euCorpo.append(no('span', 'tp-disp tp-podio__eu-pos', ordinal(own.position)), rosto, id);
    const alvo = await alvoDe(own, dados.players, aba);
    if (meu !== pedido) return;
    euCorpo.append(fraseDoAlvo(own, alvo));
    const prox = proximaPatente(pontosDeCarreira(own));
    if (prox) euCorpo.append(prox);
  };

  const encherLista = (jogadores, acima, euId) => {
    for (const p of jogadores) { lista.append(linha(p, acima, euId)); acima = p; }
    return acima;
  };

  const pintar = (dados, meu) => {
    const jogadores = dados.players, euId = dados.own?.id || null;
    palco.replaceChildren(...[0, 1, 2].map((i) => lugar(jogadores[i] || null, i)));
    lista.replaceChildren();
    vigia?.disconnect();
    let ultimo = encherLista(jogadores.slice(3), jogadores[2], euId), carregados = jogadores.length;
    raiz.dataset.estado = jogadores.length ? 'pronto' : 'vazio';
    aviso.textContent = jogadores.length ? '' : tr(ABAS[aba].scope === 'friends' ? 'Nenhum amigo pontuou nesta semana ainda.' : ABAS[aba].period === 'week' ? 'Ninguém pontuou nesta semana ainda.' : 'Ainda não há jogadores no ranking.');
    if (jogadores.length === PAGINA && Number(dados.total) > carregados) {
      const mais = no('button', 'tp-podio__mais', tr('CARREGAR MAIS'));
      mais.type = 'button';
      let ocupado = false;
      const proxima = async () => {
        if (ocupado || meu !== pedido) return;
        ocupado = true; mais.disabled = true; mais.textContent = tr('CARREGANDO…');
        const pagina = await buscar(aba, carregados).catch(() => null);
        if (meu !== pedido) return;
        if (!pagina) { ocupado = false; mais.disabled = false; mais.textContent = tr('TENTAR DE NOVO'); return; }
        mais.remove();
        ultimo = encherLista(pagina.players, ultimo, euId);
        carregados += pagina.players.length;
        if (pagina.players.length < PAGINA || carregados >= Number(dados.total)) { vigia?.disconnect(); return; }
        lista.append(mais);
        ocupado = false; mais.disabled = false; mais.textContent = tr('CARREGAR MAIS');
      };
      mais.onclick = proxima;
      lista.append(mais);
      if (typeof IntersectionObserver === 'function') {
        vigia = new IntersectionObserver((entradas) => { if (entradas.some((x) => x.isIntersecting)) void proxima(); }, { root: lista });
        vigia.observe(mais);
      }
    }
    void pintarEu(dados, meu);
  };

  async function carregar(troca = false) {
    const meu = ++pedido;
    pintarAbas(); pintarRegra(); pintarZera();
    raiz.classList.toggle('tp-podio--trocando', troca);
    const saida = troca ? new Promise((r) => setTimeout(r, 180)) : null;
    try {
      if (ABAS[aba].scope === 'friends' && ehGuest()) throw new Error('amigos_sem_conta');
      const dados = await buscar(aba);
      await saida;
      if (meu !== pedido) return;
      semana = dados.week || null;
      pintarZera();
      pintar(dados, meu);
    } catch (erro) {
      await saida;
      if (meu !== pedido) return;
      vigia?.disconnect();
      palco.replaceChildren(); lista.replaceChildren();
      raiz.dataset.estado = 'erro';
      aviso.textContent = tr(erro?.message === 'amigos_sem_conta' ? 'Entre na conta pra ver o pódio dos seus amigos.'
        : erro?.message === 'ranking_desligado' ? 'O ranking global está desligado por enquanto.' : 'Ranking indisponível no momento. Tente de novo.');
      void pintarEu(null, meu);
    }
    raiz.classList.remove('tp-podio--trocando');
    delete raiz.dataset.entra;
    void raiz.offsetWidth;
    raiz.dataset.entra = '';
  }

  const aoMostrar = () => {
    clearInterval(relogio);
    relogio = null;
    if (painel.hidden) { pedido++; return; }
    relogio = setInterval(pintarZera, 30000);
    void carregar();
  };
  new MutationObserver(aoMostrar).observe(painel, { attributes: true, attributeFilter: ['hidden'] });
  const login = $('hub-account-login');
  if (login) new MutationObserver(() => { if (!painel.hidden) void carregar(); }).observe(login, { attributes: true, attributeFilter: ['data-state'] });
  pintarAbas(); pintarRegra();
  aoMostrar();
}
