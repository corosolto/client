/* CARTÃO DO JOGADOR: nick, foto, redes, nível e estatística deste navegador. O que é global vem de `host.ranking`. */
import { host } from './host.js';
import { CHARACTERS } from './data/elenco.js';
import { VERSION } from './version.js';
import { tr } from './i18n.js';
import { loadStats, playerXp } from './estatisticas.js';

export const NICK_KEY = 'awpbr_nick';
const SOCIAL_KEY = 'awpbr_social';
const SOCIAL_NET_KEY = 'awpbr_social_net'; // legado (migração pro multi-redes)
const PLAYER_AVATAR_KEY = 'awpbr_player_avatar';

export function ligaCartaoDoJogador({ $, nickEl, sfx, ui, show, app, testMode, HUB_ENABLED, saveSettings, setSetupStep, hubNavigate }) {
  function sanitizeHandle(v) { return v.replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, ''); }
  function extractFromUrl(v) {
    const m = v.match(/(?:x\.com|twitter\.com|github\.com|instagram\.com|tiktok\.com\/@|youtube\.com\/@|linkedin\.com\/in)\/?@?([A-Za-z0-9._-]+)/i);
    return m ? m[1] : null;
  }

  /* ---------------- multi-redes sociais (até 3, sem login) ---------------- */
  const SOCIALS_KEY = 'awpbr_socials';
  const SOCIALS_CLEAR_KEY = 'awpbr_socials_clear_pending';
  const SOCIALS_CONFIRMED_KEY = 'awpbr_socials_confirmed';
  const NETS = [['x', 'X / Twitter'], ['github', 'GitHub'], ['instagram', 'Instagram'],
    ['linkedin', 'LinkedIn'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['site', 'Site próprio']];
  let socials = [];
  let confirmedSocials = [];
  try { confirmedSocials = JSON.parse(localStorage.getItem(SOCIALS_CONFIRMED_KEY) || '[]'); } catch {}
  if (!Array.isArray(confirmedSocials)) confirmedSocials = [];
  let socialsClearRequested = confirmedSocials.length > 0 && localStorage.getItem(SOCIALS_CLEAR_KEY) === '1';
  const storedSocials = localStorage.getItem(SOCIALS_KEY);
  try { socials = JSON.parse(storedSocials || '[]'); } catch {}
  // migração do campo único antigo
  if (storedSocials === null) {
    const oldNet = localStorage.getItem(SOCIAL_NET_KEY), oldHandle = localStorage.getItem(SOCIAL_KEY);
    if (oldNet && oldHandle) socials = [{ net: oldNet, handle: oldHandle }];
    localStorage.setItem(SOCIALS_KEY, JSON.stringify(socials));
  }
  localStorage.removeItem(SOCIAL_NET_KEY);
  localStorage.removeItem(SOCIAL_KEY);
  function removedSavedSocial(s) { return Boolean(s?.handle && confirmedSocials.length > 0); }
  function saveSocials(clearRequested = false) {
    localStorage.setItem(SOCIALS_KEY, JSON.stringify(socials));
    socialsClearRequested ||= clearRequested && confirmedSocials.length > 0;
    if (socialsClearRequested) localStorage.setItem(SOCIALS_CLEAR_KEY, '1');
    updateAvatarVisibility();
  }
  function updateAvatarVisibility() {
    const nick = app.registeredNick || nickEl.value || '';
    $('avatar-row').classList.toggle('hidden', !nick.trim());
  }
  function renderSocials() {
    const list = $('social-list');
    list.innerHTML = '';
    socials.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'pc-row social-item';
      row.innerHTML =
        `<select>${NETS.map(([v, l]) => `<option value="${v}"${v === s.net ? ' selected' : ''}>${l}</option>`).join('')}</select>` +
        `<input maxlength="40" placeholder="usuário" value="${String(s.handle).replace(/"/g, '&quot;')}">` +
        `<button class="social-del" title="remover" type="button">✕</button>`;
      const sel = row.querySelector('select'), inp = row.querySelector('input'), del = row.querySelector('.social-del');
      sel.onchange = () => { s.net = sel.value; saveSocials(); };
      inp.oninput = () => {
        const hadHandle = Boolean(s.handle);
        let v = extractFromUrl(inp.value) || inp.value;
        v = sanitizeHandle(v);
        if (v !== inp.value) inp.value = v;
        s.handle = v; saveSocials(hadHandle && !v && confirmedSocials.length > 0);
      };
      del.onclick = () => { const [removed] = socials.splice(i, 1); saveSocials(removedSavedSocial(removed)); renderSocials(); };
      list.appendChild(row);
    });
    $('social-add').classList.toggle('hidden', socials.length >= 3);
  }
  $('social-add').onclick = () => { socials.push({ net: 'x', handle: '' }); saveSocials(); renderSocials(); };

  /* ---------------- avatar upload (UID seleciona; token autentica) ---------------- */
  function fallbackPlayerAvatar(seed) {
    let h = 2166136261;
    for (const ch of `${host.ranking.semente()}|${seed || ''}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const character = CHARACTERS[h % CHARACTERS.length] || CHARACTERS[0];
    return `/img/chars/avatars/${character.id}.webp?v=${VERSION}`;
  }
  function applyPlayerAvatar(el, seed) {
    if (!el) return;
    let custom = '';
    try { custom = localStorage.getItem(PLAYER_AVATAR_KEY) || ''; } catch {}
    el.style.backgroundImage = `url("${custom || fallbackPlayerAvatar(seed)}")`;
    el.textContent = '';
  }
  $('avatar-btn').onclick = () => $('avatar-file').click();
  $('avatar-file').onchange = async e => {
    const f = e.target.files[0];
    let nick = app.registeredNick || (nickEl.value || '').trim();
    if (!f || !nick) return;
    $('avatar-note').textContent = 'enviando…';
    try {
      if (!app.registeredNick) {
        const reg = await host.ranking.registrar({ nick, redes: socials.filter(s => s.handle) });
        if (!reg || reg.error) throw new Error(reg?.message || reg?.error || 'cadastro indisponível');
        app.registeredNick = typeof reg.nick === 'string' && reg.nick ? reg.nick : nick;
        nick = app.registeredNick;
      }
      const bmp = await createImageBitmap(f);
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d');
      const s = Math.min(bmp.width, bmp.height);
      x.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 128, 128);
      const dataUrl = c.toDataURL('image/png');
      const res = await host.ranking.enviarFoto(nick, dataUrl);
      if (res && res.ok && res.url) {
        localStorage.setItem(PLAYER_AVATAR_KEY, res.url);
        renderPlayerPlate();
        $('avatar-note').textContent = 'foto atualizada! ✓';
      } else $('avatar-note').textContent = 'falhou: ' + (res?.message || res?.error || 'sem conexão');
    } catch (error) { $('avatar-note').textContent = `falhou: ${error?.message || 'tente outra imagem'}`; }
    e.target.value = '';
  };


  /* ---------------- player plate (card do jogador no menu principal) ----------------
     Nível/XP derivados dos MESMOS stats locais do ranking — uma fonte só de verdade.
     2.000 XP por nível: kill 100 · headshot 25 · vitória 500 · partida 50. */
  function showLevelUp(level) {
    document.querySelector('[data-level-up]')?.remove();
    const popup = document.createElement('div');
    popup.className = 'level-up-popup';
    popup.dataset.levelUp = String(level);
    popup.setAttribute('role', 'status');
    popup.setAttribute('aria-live', 'polite');
    const title = document.createElement('strong');
    title.textContent = `${tr('NÍVEL')} ${level}`;
    popup.append(title, document.createTextNode(tr('Novo nível alcançado')));
    document.body.append(popup);
    sfx.levelUp();
    setTimeout(() => { if (popup.isConnected) popup.remove(); }, 6000);
  }
  function renderPlayerPlate() {
    const el = $('player-plate'); if (!el) return;
    const st = loadStats();
    const xp = playerXp(st);
    const level = Math.floor(xp / 2000) + 1;
    const into = xp % 2000;
    const nick = (nickEl.value || '').trim();
    applyPlayerAvatar($('pp-avatar'), nick);
    $('pp-nick').textContent = nick || tr('SEM NICK');
    if (HUB_ENABLED) {
      applyPlayerAvatar($('hub-avatar'), nick);
      $('hub-nick').textContent = nick || tr('SEM NICK');
    }
    $('pp-level').textContent = `${tr('NÍVEL')} ${level}`;
    $('xp-fill').style.width = (into / 20) + '%';
    $('xp-num').textContent = `${into.toLocaleString('pt-BR')} / 2.000 XP`;
    el.dataset.empty = nick ? '0' : '1';
    espelhaBarraMenu();
  }

  /* A barra inferior do menu MOSTRA a escolha da partida; quem a MUDA continua sendo
     o setup. Espelhar em vez de duplicar o controle: dois lugares editando o mesmo
     estado é como se perde a sincronia entre eles. Se o setup ainda não montou, o
     traço fica — é o mesmo placeholder que o #map-name usa antes de escolher. */
  function espelhaBarraMenu() {
    const sub = $('pp-sub');
    if (sub) {
      const s = (typeof socialList !== 'undefined' && socialList && socialList[0]) ? socialList[0] : null;
      sub.textContent = s ? `@${s.handle} · EDITAR PERFIL` : 'EDITAR PERFIL';
    }
    const armas = $('mf-armas-val'), mapa = $('mf-mapa-val');
    const caret = '<span class="caret" aria-hidden="true">▼</span>';
    if (armas) {
      const v = ($('wpn-dd-label') || {}).textContent;
      armas.innerHTML = `${(v || 'TODAS').trim()} ${caret}`;
    }
    if (mapa) {
      const v = ($('map-name') || {}).textContent;
      mapa.innerHTML = `${(v || '—').trim()} ${caret}`;
    }
  }


  $('profile-ok').onclick = async () => {
    ui.click();
    const nick = nickEl.value.trim();
    const note = $('profile-save-note');
    if (!nick) {
      note.textContent = 'Escolha um nick para salvar o perfil.';
      nickEl.focus();
      return;
    }
    const button = $('profile-ok');
    button.disabled = true;
    note.textContent = 'Salvando perfil…';
    try {
      if (!testMode) {
        const selectedSocials = socials.filter(s => s.handle).map(s => ({ net: s.net, handle: s.handle }));
        const submittedSocials = JSON.stringify(selectedSocials);
        const submittedClear = socialsClearRequested;
        const reg = await host.ranking.registrar({
          nick, redes: selectedSocials,
          saveSocials: true,
          clearSocials: selectedSocials.length === 0 && submittedClear,
        });
        if (!reg?.ok) {
          note.textContent = reg?.message || 'Não foi possível salvar o perfil agora. Tente de novo.';
          return;
        }
        // Só a resposta do servidor pode tornar um rascunho elegível para remoção
        // remota. Um 503 ou um registro local nunca deve criar nem apagar clearSocials.
        const noServidor = !reg.local;
        if (noServidor && (selectedSocials.length || submittedClear)) {
          confirmedSocials = selectedSocials;
          localStorage.setItem(SOCIALS_CONFIRMED_KEY, submittedSocials);
        }
        const socialsChanged = JSON.stringify(socials.filter(s => s.handle).map(s => ({ net: s.net, handle: s.handle }))) !== submittedSocials || socialsClearRequested !== submittedClear;
        if (noServidor && socialsChanged) {
          // A resposta gravou o snapshot anterior. Se a edição atual ficou vazia,
          // o próximo salvamento deve substituir esse snapshot mesmo após recarga.
          socialsClearRequested = confirmedSocials.length > 0 && !socials.some(s => s.handle);
          if (socialsClearRequested) localStorage.setItem(SOCIALS_CLEAR_KEY, '1');
          else localStorage.removeItem(SOCIALS_CLEAR_KEY);
        }
        if (nickEl.value.trim() !== nick || socialsChanged) {
          note.textContent = 'O perfil mudou durante o salvamento. Salve novamente.';
          return;
        }
        app.registeredNick = reg.nick || nick;
        nickEl.value = app.registeredNick;
        localStorage.setItem(NICK_KEY, app.registeredNick);
        if (noServidor) {
          socialsClearRequested = false;
          localStorage.removeItem(SOCIALS_CLEAR_KEY);
        }
        updateAvatarVisibility();
        renderPlayerPlate();
        if (app.registeredNick !== nick) {
          note.textContent = `Este perfil já usa o nick ${app.registeredNick}. As redes foram salvas; o nick não pode ser alterado aqui.`;
          return;
        }
      }
      saveSettings();
      note.textContent = '';
      setSetupStep('match');
      hubNavigate({ janela: null });
    } catch {
      note.textContent = 'Não foi possível salvar o perfil agora. Tente de novo.';
    } finally {
      button.disabled = false;
    }
  };

  function showRanking() {
    const st = loadStats();
    const kd = st.deaths ? (st.kills / st.deaths).toFixed(2) : st.kills.toFixed(2);
    const fmt = (s) => { const m = Math.round(s / 60); return m < 60 ? `${m}min` : m < 1440 ? `${Math.floor(m / 60)}h ${m % 60}min` : `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`; };
    const secs = st.playSeconds || 0;
    const tempo = secs > 0 ? fmt(secs)
      : (st.rounds || 0) > 0 ? `~${fmt(st.rounds * 99)}`
      : st.matches > 0 ? `~${fmt(st.matches * 297)}` : '0min';
    const nick = (nickEl.value || 'VOCÊ').trim();
    const social = socials.find(s => s.handle);
    $('rank-local').innerHTML =
      `<div style="grid-column:1/-1;text-align:center;color:var(--cs);font-size:18px">${nick}` +
      (social ? ` · <span style="color:#8a8064;font-size:12px">${social.net}/${social.handle.replace(/</g, '&lt;')}</span>` : '') + `</div>` +
      `<div><b>${st.matches}</b>partidas</div><div><b>${st.wins > 0 ? st.wins : "—"}</b>vitórias</div><div><b>${kd}</b>K/D</div><div><b>${tempo}</b>arena</div>` +
      `<div><b>${st.kills}</b>kills</div><div><b>${st.deaths}</b>mortes</div><div><b>${st.headshots}</b>headshots</div><div><b>${st.rounds || 0}</b>rounds</div>`;
    show('ranking-panel');
    $('rank-global').textContent = '';
    void host.ranking.mostrar($('rank-global'), { nick });
  }
  function renderHubRanking() {
    const stats = loadStats();
    /* Conta logada JÁ TEM nick: o convite é só para quem joga sem nick nenhum (dono, 24/10). */
    $('hub-rank-profile').hidden = Boolean(app.registeredNick || app.contaNick);
    const cards = $('hub-rank-local');
    cards.replaceChildren();
    for (const [label, value] of [
      ['KILLS', stats.kills], ['MORTES', stats.deaths], ['VITÓRIAS', stats.wins], ['PARTIDAS', stats.matches],
    ]) {
      const card = document.createElement('div');
      const number = document.createElement('b'); number.textContent = String(value);
      card.append(number, document.createTextNode(label)); cards.appendChild(card);
    }
    const global = $('hub-rank-global');
    global.textContent = 'Ranking global indisponível no momento.';
    return host.ranking.mostrarNoHub(global, { abrirPerfil: (href) => app.abrirPerfil(href) });
  }

  return {
    renderPlayerPlate, updateAvatarVisibility, renderSocials, showLevelUp, showRanking, renderHubRanking,
    redes: () => socials.filter(s => s.handle),
  };
}
