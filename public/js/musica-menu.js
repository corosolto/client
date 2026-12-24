import { MENU_MUSIC_ACTIVE_IDS } from './menu-music-selection.js';
import { tr } from './i18n.js';

// Use só faixa CC0 ou licenciada: o build é público.
const VOLUME = 0.3;
const idDaFaixa = (url) => url.match(/([^/]+)\.\w+$/)?.[1] || 'desconhecida';

/* Música das telas de menu: uma faixa aleatória por visita, dona do player, do botão e do
   laboratório `?menumusiclab=1`. Nada toca nem baixa antes do primeiro gesto (`entra`/`gesto`). */
export function criaMusicaDoMenu({ ajustes, salvaAjustes, versao, pronta, splashPronta, escolheu }) {
  const busca = new URLSearchParams(location.search);
  const revisao = busca.get('menumusiclab') === '1';
  const pedida = /^m(\d{2})$/.exec(busca.get('menutrack') || '');
  let naRevisao = pedida ? Math.max(0, Number(pedida[1]) - 1) : 0;
  // A curadoria é nominal: remover uma faixa não desloca as demais. O laboratório vê o catálogo todo.
  const faixas = revisao
    ? Array.from({ length: 26 }, (_, i) => `/audio/menu-music/m${String(i + 1).padStart(2, '0')}.mp3`)
    : MENU_MUSIC_ACTIVE_IDS.map((id) => `/audio/menu-music/${id}.mp3`);
  let musica = null, armada = false, fade = null, trocou = false;
  const ligada = () => ajustes.menuMusic !== false;
  const semFade = () => { if (fade) { clearInterval(fade); fade = null; } };
  const botao = () => document.getElementById('hub-music-toggle');

  void pronta.then(() => fetch(`/audio/manifest.json?v=${versao}`)
    .then((resposta) => (resposta.ok ? resposta.json() : null))
    .then((manifesto) => {
      if (revisao) return;
      const ativas = new Set(MENU_MUSIC_ACTIVE_IDS);
      const lista = manifesto && Array.isArray(manifesto.menuMusic)
        ? manifesto.menuMusic.filter((url) => ativas.has(idDaFaixa(url))) : null;
      if (!lista || !lista.length) return;
      const novas = lista.map((u) => (u.startsWith('/') ? u : `/${u}`));
      if (novas.join('|') === faixas.join('|')) return;
      faixas.splice(0, faixas.length, ...novas);
      trocou = true;
      // Manifesto depois do primeiro gesto: troca uma única vez, da faixa padrão para a curada.
      if (armada && musica) toca();
    })).catch(() => {});

  function garante() {
    if (musica && !trocou) return musica;
    if (musica) { musica.pause(); musica = null; }
    trocou = false;
    const url = faixas[revisao ? Math.max(0, Math.min(faixas.length - 1, naRevisao)) : (Math.random() * faixas.length) | 0];
    // O laboratório pode trocar o arquivo mantendo o mesmo mNN; o sufixo evita o MP3 antigo do cache.
    musica = new Audio(revisao ? `${url}?review=${encodeURIComponent(versao)}` : url);
    // O rótulo vem do nome do arquivo: o índice muda quando uma faixa sai da lista.
    if (!revisao) escolheu(idDaFaixa(url));
    musica.loop = true; musica.volume = VOLUME;
    musica.addEventListener('canplaythrough', () => { window.__csMusicaPronta = true; window.dispatchEvent(new Event('cs-musica-pronta')); }, { once: true });
    window.__mm = musica;
    return musica;
  }

  function toca() {
    if (!ligada()) return;
    if (!armada && !revisao) return;
    const m = garante();
    semFade();
    m.muted = false; m.volume = VOLUME;
    if (armada) { m.play().catch(() => {}); return; }
    // Laboratório sem gesto: tenta com som e, se o navegador recusar, toca muda até o primeiro gesto.
    const p = m.play();
    if (p) p.then(() => { armada = true; if (!ligada()) m.pause(); }, () => {
      if (ligada() && m.paused) { m.muted = true; m.play().catch(() => {}); }
    });
    if (!m._cpHook) { m._cpHook = 1; m.addEventListener('canplay', () => { if (ligada() && musica === m && m.paused) m.play().catch(() => {}); }); }
  }

  function para() {
    if (!musica) return;
    if (fade) clearInterval(fade);
    fade = setInterval(() => {
      musica.volume = Math.max(0, musica.volume - 0.05);
      if (musica.volume <= 0.001) { semFade(); musica.pause(); }
    }, 40);
  }

  function gesto() {
    if (armada || (!splashPronta() && !revisao)) return;
    armada = true;
    if (!ligada()) return;
    const m = garante();
    semFade();
    m.muted = false;
    let v = 0.02; m.volume = v;
    m.play().catch(() => {});
    fade = setInterval(() => { v += 0.04; m.volume = Math.min(VOLUME, v); if (v >= VOLUME) semFade(); }, 40);
  }

  function sincronizaBotao() {
    const b = botao();
    if (!b) return;
    b.setAttribute('aria-pressed', String(ligada()));
    b.setAttribute('aria-label', tr(ligada() ? 'Desligar música do menu' : 'Ligar música do menu'));
    b.title = b.getAttribute('aria-label');
  }

  function montaBotao() {
    const b = botao();
    if (b) b.onclick = () => {
      ajustes.menuMusic = !ligada();
      salvaAjustes();
      sincronizaBotao();
      if (ligada()) { armada = true; toca(); return; }
      semFade();
      if (musica) { musica.pause(); musica.muted = true; }
    };
    sincronizaBotao();
  }

  // O veredito da curadoria fica só no localStorage: dá para ouvir no menu real sem apagar MP3.
  function montaRevisao() {
    if (!revisao || document.getElementById('menu-music-review')) return;
    const host = document.getElementById('main-menu');
    if (!host) return;
    const key = 'csbr-menu-music-review-v1';
    let verdicts = {};
    try { verdicts = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { verdicts = {}; }
    const lab = document.createElement('aside');
    lab.id = 'menu-music-review';
    lab.setAttribute('aria-label', 'Revisão das músicas do menu');
    lab.innerHTML = `
      <span class="mmr-kicker">CURADORIA LOCAL</span>
      <strong id="mmr-track">FAIXA</strong>
      <span id="mmr-progress"></span>
      <div class="mmr-row">
        <button id="mmr-prev" type="button" title="Faixa anterior">‹ ANTERIOR</button>
        <button id="mmr-restart" type="button" title="Ouvir esta faixa desde o início">REOUVIR</button>
        <button id="mmr-next" type="button" title="Próxima faixa">PRÓXIMA ›</button>
      </div>
      <div class="mmr-row mmr-verdicts">
        <button id="mmr-keep" type="button">MANTER</button>
        <button id="mmr-reject" type="button">REMOVER</button>
        <button id="mmr-clear" type="button">LIMPAR</button>
      </div>
      <span class="mmr-catalog-title">CATÁLOGO · CLIQUE PARA OUVIR</span>
      <div id="mmr-list" class="mmr-list" aria-label="Lista das músicas do menu"></div>
      <button id="mmr-copy" class="mmr-copy" type="button">COPIAR RESULTADO</button>`;
    host.appendChild(lab);

    const byId = (id) => document.getElementById(id);
    const normalizeIndex = (i) => (i + faixas.length) % faixas.length;
    const currentId = () => idDaFaixa(faixas[naRevisao]);
    const catalog = byId('mmr-list');
    catalog.innerHTML = faixas.map((url, index) => {
      const id = idDaFaixa(url);
      return `<button type="button" class="mmr-list-item" data-track-index="${index}" data-track-id="${id}" title="Ouvir ${id.toUpperCase()}"><span>${id.toUpperCase()}</span><b aria-hidden="true">?</b></button>`;
    }).join('');
    const sync = () => {
      const id = currentId();
      const atuais = faixas.map(idDaFaixa).map((track) => verdicts[track]);
      const keep = atuais.filter((v) => v === 'manter').length;
      const reject = atuais.filter((v) => v === 'remover').length;
      byId('mmr-track').textContent = `${id.toUpperCase()} · ${naRevisao + 1}/${faixas.length}`;
      byId('mmr-progress').textContent = `MANTER ${keep} · REMOVER ${reject} · PENDENTES ${faixas.length - keep - reject}`;
      lab.dataset.verdict = verdicts[id] || 'pendente';
      for (const item of catalog.querySelectorAll('[data-track-index]')) {
        const verdict = verdicts[item.dataset.trackId] || 'pendente';
        item.dataset.verdict = verdict;
        item.classList.toggle('current', Number(item.dataset.trackIndex) === naRevisao);
        item.querySelector('b').textContent = verdict === 'manter' ? '✓' : verdict === 'remover' ? '×' : '?';
      }
    };
    const play = (index, restart = false) => {
      naRevisao = normalizeIndex(index);
      trocou = true;
      const m = garante();
      if (restart) m.currentTime = 0;
      armada = true; m.muted = false; m.volume = VOLUME;
      m.play().catch(() => {});
      const url = new URL(location.href);
      url.searchParams.set('menutrack', currentId());
      history.replaceState(null, '', url);
      sync();
    };
    const mark = (verdict) => {
      const id = currentId();
      if (verdict) verdicts[id] = verdict; else delete verdicts[id];
      localStorage.setItem(key, JSON.stringify(verdicts));
      sync();
      if (verdict) play(naRevisao + 1);
    };
    byId('mmr-prev').onclick = () => play(naRevisao - 1);
    byId('mmr-next').onclick = () => play(naRevisao + 1);
    byId('mmr-restart').onclick = () => play(naRevisao, true);
    byId('mmr-keep').onclick = () => mark('manter');
    byId('mmr-reject').onclick = () => mark('remover');
    byId('mmr-clear').onclick = () => mark(null);
    for (const item of catalog.querySelectorAll('[data-track-index]')) {
      item.onclick = () => play(Number(item.dataset.trackIndex));
    }
    byId('mmr-copy').onclick = async () => {
      const list = (v) => faixas.map(idDaFaixa).filter((id) => verdicts[id] === v);
      const text = `MANTER: ${list('manter').join(', ') || '(nenhuma)'}\nREMOVER: ${list('remover').join(', ') || '(nenhuma)'}`;
      try { await navigator.clipboard.writeText(text); byId('mmr-copy').textContent = 'COPIADO'; }
      catch { prompt('Copie o resultado:', text); }
    };
    sync();
  }

  return {
    revisao, toca, para, gesto, sincronizaBotao, montaBotao, montaRevisao,
    entra() { armada = true; semFade(); toca(); },
    volta() { if (armada) toca(); },
    // Clique e efeito do menu abaixam a trilha por um instante.
    abaixa(quanto, segura) {
      if (!musica || musica.paused || musica.muted || fade) return;
      musica.volume = VOLUME * quanto;
      setTimeout(() => { if (musica && !fade && !musica.paused) musica.volume = VOLUME; }, segura * 1000 + 220);
    },
    get armada() { return armada; }, get faixas() { return [...faixas]; }, get atual() { return musica; },
  };
}
