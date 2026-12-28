/* SELEÇÃO DE MAPA: cartaz e carrossel do setup, tela cheia de mapas e as opções da partida (modo, armas, bots, rounds).
   O main.js entrega o estado em `ligaMapasDoMenu`; `app` tem o que os dois lados trocam. */
import { host } from './host.js';
import { VERSION } from './version.js';
import { tr, frase } from './i18n.js';
import { MAPS, MAPAS_PARADOS, ehMapaJavaporcos, resolveMapId } from './maps.js';
import { MAP_DATA, CAT_DESC, catsDe, autorDe, oficialDe } from './mapcat.js';
import { sanitizeRounds, ROUNDS_CUSTOM_MAX } from './escolhas-da-partida.js';
import { equipeJavaporcos } from './javaporcos_equipe.js';
import { sincronizarOpcoesJavaporcos } from './javaporcos_opcoes.js';
import { createMapPreview, VIDEO_MAPS } from './map_preview.js';
import { bindMapPreview, stopMapPreviews } from './amazonia_map_preview.js';
import { bindMapPreviews, stopMapPreview } from './escadao_preview.js';

const $ = (id) => document.getElementById(id);
let app, MAPAS_MENU, HUB_ENABLED, settings, saveSettings, sfx, ui, show, menuSetup, mapPreviewPoster, hubNavigate, openHubMap,
  setSetupStep, loadMenuBackdrop, homeWall, modoObjetivoAtual, rotuloObjetivoAtual, resumoObjetivoAtual, modoEfetivoAtual, modeLabel;
let mapPreview = null, mapIdx = 0;
export const apontaMapa = (indice) => { mapIdx = indice; };
const mapNameEl = $('map-name');
const mapThumb = $('map-thumb');
const mapPreviewHost = $('map-preview');
let mapCardPreviews = [];
function setMapThumb() {
  if (!mapThumb) return;
  mapPreview?.setMap(app.currentMap);
  mapThumb.style.opacity = '0';
  mapThumb.src = mapPreviewPoster(app.currentMap, VERSION);
  bindMapPreview(mapThumb.parentElement, app.currentMap);
  mapThumb.alt = MAPS[app.currentMap].name;
}
// Fonte única dos rótulos: a ficha do cartaz e o seletor dizem a mesma coisa.
export const WPN_MODE_LABEL = { all: 'TODAS', pistols: 'SÓ PISTOLAS', knife: 'SÓ FACA', awp: 'SÓ AWP' };
export function matchRounds() {
  if (ehMapaJavaporcos(app.currentMap)) return 1;
  if (!modoObjetivoAtual() && app.matchMode === 'arena') return 1;
  const modo = modoEfetivoAtual();   // objetivo ativo = rounds (não herda ctfRounds por preferência escondida)
  const fallback = modo === 'ctf' ? 3 : 5;
  return sanitizeRounds(modo === 'ctf' ? settings.ctfRounds : settings.rounds) || fallback;
}
const hubSels = [];
function syncHubSels() { for (const s of hubSels) s.sync(); }
// Ficha da partida impressa sobre a arte do mapa (modo, formato, armas).
function setMapMeta() {
  sfx.setGameMode(ehMapaJavaporcos(app.currentMap) ? 'horde' : '');
  const el = $('map-meta'); if (!el) return;
  const modo = modoObjetivoAtual() ? resumoObjetivoAtual()
    : app.matchMode === 'arena' ? `${tr('VIRA-CASACA')} · ${tr('PARTIDA ÚNICA')}`
    : frase(app.matchMode === 'ctf' ? 'ctfMelhorDeN' : 'melhorDeN', matchRounds());
  el.textContent = ehMapaJavaporcos(app.currentMap)
    ? `${modo} · ${equipeJavaporcos(settings).javaporcos.defensores} DEFENSORES (VOCÊ + BOTS) × JAVAPORCOS`
    : frase('resumoPartida', modo, 1 + settings.allyBots, settings.enemyBots, tr(WPN_MODE_LABEL[settings.wpnMode || 'all'] || 'TODAS'));
  syncHubSels();
}
// Rótulo do modo e pontinhos de posição: onde o jogador está e quantos mapas existem.
export function setMapMode() {
  const objetivo = modoObjetivoAtual();
  const m = $('map-mode');
  if (m) {
    m.textContent = objetivo ? rotuloObjetivoAtual() : modeLabel();
    m.dataset.mode = objetivo || (app.matchMode === 'arena' ? 'arena' : app.matchMode);
    m.disabled = !!objetivo;
  }
  const d = $('map-dots');
  if (d) d.innerHTML = MAPAS_MENU.map((_, i) => `<i class="${i === mapIdx ? 'on' : ''}"></i>`).join('');
  if (HUB_ENABLED) {
    $('hub-mode-rounds').setAttribute('aria-pressed', String(!objetivo && app.matchMode === 'rounds'));
    $('hub-mode-ctf').setAttribute('aria-pressed', String(!objetivo && app.matchMode === 'ctf'));
    $('hub-mode-rounds').disabled = !!objetivo;
    $('hub-mode-ctf').disabled = !!objetivo;
    $('hub-mode-rounds').querySelector('small').textContent = objetivo ? rotuloObjetivoAtual() : `MELHOR DE ${settings.rounds || 5}`;
    $('hub-mode-ctf').querySelector('small').textContent = objetivo ? 'INDISPONÍVEL NESTE MAPA' : `MELHOR DE ${settings.ctfRounds || 3}`;
    $('hub-rounds-value').textContent = !objetivo && app.matchMode === 'arena' ? tr('ÚNICA') : String(matchRounds());
    $('hub-mode-arena').setAttribute('aria-pressed', String(!objetivo && app.matchMode === 'arena'));
    $('hub-mode-arena').disabled = !!objetivo;
    $('hub-rounds').disabled = !!objetivo || app.matchMode === 'arena';
  }
  setMapMeta();
}
// O mapa só define o modo inicial; a escolha explícita do jogador fica ao trocar de mapa.
function selectMatchMode(mode, sound = true) {
  if (modoObjetivoAtual() || !['rounds', 'ctf', 'arena'].includes(mode)) return;
  app.matchMode = mode;
  app.modoEscolhido = true;
  app.setupTitle = mode === 'arena' ? 'VIRA-CASACA' : (mode === 'ctf' ? 'CAPTURE THE FLAG' : 'MATA-MATA');
  if (sound) ui.click();
  setMapMode();
  setSetupStep('match');
  renderMapScreen();
}
export function gotoMap(i, updateRoute = true) {
  mapIdx = (i + MAPAS_MENU.length) % MAPAS_MENU.length;
  app.currentMap = resolveMapId(MAPAS_MENU[mapIdx]);
  settings.map = app.currentMap; settings.mapPinned = true; saveSettings();   // escolha explícita sai da rotação
  mapNameEl.textContent = MAPS[app.currentMap].name;
  setMapThumb();
  // Mapas objetivos só substituem o modo efetivo enquanto estão ativos. A escolha explícita
  // fica preservada para o jogador reencontrá-la ao voltar a um mapa de rounds/CTF.
  if (!modoObjetivoAtual() && !app.modoEscolhido) app.matchMode = MAPS[app.currentMap].ctfMode ? 'ctf' : 'rounds';
  setMapMode();
  void loadMenuBackdrop();
  renderMapScreen();   // se a tela cheia estiver aberta, ela acompanha o carrossel
  if (updateRoute) hubNavigate({ map: app.currentMap });
}
function stepMap(dir, ids = MAPAS_MENU) {
  const pool = ids.length ? ids : MAPAS_MENU;
  const nextId = pool[(Math.max(0, pool.indexOf(app.currentMap)) + dir + pool.length) % pool.length];
  ui.click(); gotoMap(MAPAS_MENU.indexOf(nextId));
}
/* ---------------- tela de mapas ---------------- */
export const MAP_DESC = {
  amazonia: 'Comunidade ribeirinha: palafitas com interiores, janelas de cobertura e travessias sobre o igarapé.',
  praca_poderes: 'O coração do poder vira arena: rampas do Planalto, espelho d\'água e linhas de tiro longas entre os ministérios.',
  piscina_treta: 'Salão fechado, eco de tiro e briga de faca no raso. Quem controla a borda controla o round.',
  loja_h: 'Estacionamento de megastore: corredores de vaga, mezanino de sniper e a estátua te olhando atirar.',
  ferro_velho: 'Um ferro velho gigantesco onde tudo pode ser arma e toda sombra pode esconder um traira.',
  quebrada: 'Rua de baile: muros baixos, beco cego e o paredão marcando o compasso do round.',
  posto_treta: 'Posto de combustível na beira da BR: loja de conveniência, bombas de cobertura e treta no fluorescente.',
  atacadao_treta: 'Galpão de atacado em guerra: gôndolas apertadas, caixas de cobertura e o estacionamento disputado carrinho por carrinho.',
  campomorro: 'Campo de várzea cercado pelo morro: oito becos, arquibancada com torcida e galpão do baile.',
  parque_treta: 'Um parque de diversões em guerra de confete: carrossel no centro, roda-gigante, castelo colorido e três rotas de ataque.',
  velho_oeste: 'Duelo na cidade empoeirada: saloon, banco, carroças e tumbleweeds cruzando três rotas entre casas de madeira.',
  distrito_rural: 'Defenda fazendas e depósitos de ração. Entre nos celeiros e procure abrigo nas coberturas.',
  vila_da_mata: 'Defenda uma vila de casas portuguesas. Explore a praça, os sobrados e as ruelas da encosta.',
  invasao_javaporcos: 'Dispute a cidade contra bandos que saem da mata por seis frentes. Retome setores, explore o pasto e mantenha seu time vivo. Escolha defesa contra a horda ou três times em disputa.',
  operacao_flavio: 'Escolte Flávio pelo escritório, corredor de segurança e hangar até o avião antes que o aeroporto seja bloqueado.',
  penitenciaria: 'Rebelião no pátio: celas abertas, concreto gasto, guaritas e barricadas policiais entre três rotas de confronto.',
  upa_24h: 'Pronto-socorro lotado: salas de verdade, corredor em cruz e treta no fluorescente — 100% interno.',
  obras_prefeitura: 'Canteiro de obra eterna: terreno ondulado, buracos de escavação, tapumes e a treta do desvio de verba.',
};
let mapCategory = 'TODOS';
// Chega tarde, por rede, ou nunca: a tela abre sem o número e redesenha quando ele vem.
let mapPlays = {};
const playsDe = (id) => mapPlays[id] || 0;
function visibleMapIds() {
  /* TODOS = o acervo inteiro, ordenado do mais jogado pro menos (empate: ordem do catálogo,
     que é estável — `sort` sem desempate deixava a lista dançar entre renders).
     OFICIAIS e COMUNIDADE são recortes por categoria e mantêm a ordem do catálogo. */
  if (mapCategory === 'TODOS') {
    return MAPAS_MENU.slice().sort((a, b) => playsDe(b) - playsDe(a) || MAPAS_MENU.indexOf(a) - MAPAS_MENU.indexOf(b));
  }
  if (mapCategory === 'OFICIAIS') return MAPAS_MENU.filter((id) => !catsDe(id).includes('COMUNIDADE'));
  return MAPAS_MENU.filter((id) => catsDe(id).includes(mapCategory));
}
export function renderMapScreen() {
  stopMapPreviews();
  stopMapPreview();
  const img = $('ms-bg-img'); if (!img) return;
  /* O mapa em foco manda na aba: se não pertence à aba atual, troca pra aba que o contém.
     Trocas manuais de aba já re-ancoram o mapa antes, então isto não briga com elas. */
  if (!visibleMapIds().includes(app.currentMap)) {
    mapCategory = catsDe(app.currentMap).includes('COMUNIDADE') ? 'COMUNIDADE' : 'OFICIAIS';
  }
  const continuar = $('ms-continue')?.querySelector('span');
  if (continuar) continuar.textContent = frase('continuarSetup');
  img.decoding = 'async';   // decode fora da thread principal — não trava a UI da tela de mapas
  img.src = mapPreviewPoster(app.currentMap, VERSION);
  /* O palco é o MESMO wallpaper do menu principal, não esta preview: a foto do mapa em
     foco já está no card selecionado, e em tela cheia ela brigava com a grade. O `src`
     acima continua sendo escrito porque é dele que a sonda de tela lê o mapa em foco. */
  const palco = document.querySelector('#map-screen .ms-bg');
  if (palco) { const [parede, parede3x2] = homeWall(); palco.style.setProperty('--wall', parede); palco.style.setProperty('--wall-3x2', parede3x2); }
  $('ms-name').textContent = MAPS[app.currentMap].name;
  // separadores da ficha em verde (referência 04): texto continua o mesmo do cartaz
  $('ms-meta').innerHTML = ($('map-meta').textContent || '').split('·').join('<span class="ms-sep">·</span>');
  $('ms-desc').textContent = tr(MAP_DESC[app.currentMap] || '');
  syncMapOptions();
  const cats = catsDe(app.currentMap);
  const catEl = $('ms-cat');
  catEl.innerHTML = cats.map((c) => `<span data-cat="${c}">${tr(c)}</span>`).join('<span class="ms-sep">·</span>');
  const byline = $('ms-byline');
  /* Crachá EM OBRAS: sem ele o mapa parado fica indistinguível do jogável na oficina. */
  const parado = MAPAS_PARADOS.has(app.currentMap);
  if (byline) byline.innerHTML = `${tr('por')} <strong>${autorDe(app.currentMap)}</strong> · ${MAP_DATA[app.currentMap] || ''}` +
    (oficialDe(app.currentMap) ? ` <span class="ms-badge-oficial">${tr('OFICIAL')}</span>` : ` <span class="ms-badge-comunidade">${tr('COMUNIDADE')}</span>`) +
    (parado ? ` <span class="ms-badge-parado">${tr('EM OBRAS')}</span>` : '');
  const desc = $('ms-cat-desc');
  if (desc) desc.textContent = CAT_DESC[mapCategory] ? tr(CAT_DESC[mapCategory]) : '';
  $('ms-count').textContent = `${tr('MAPA')} ${MAPAS_MENU.indexOf(app.currentMap) + 1} ${tr('DE')} ${MAPAS_MENU.length}`;
  /* Estatística de partidas: só aparece quando o número EXISTE. Escrever "0 PARTIDAS"
     num mapa que ninguém mediu é afirmar o que não se sabe — sem o contador, o crachá some. */
  const plays = $('ms-plays');
  if (plays) {
    const n = playsDe(app.currentMap);
    plays.hidden = !n;
    plays.textContent = n ? `${n.toLocaleString('pt-BR')} ${tr(n === 1 ? 'PARTIDA' : 'PARTIDAS')}` : '';
  }
  const shown = visibleMapIds();
  mapCardPreviews.forEach(preview => preview.dispose());
  mapCardPreviews = [];
  $('ms-strip').style.setProperty('--map-count', shown.length);
  $('ms-strip').innerHTML = shown.map((id) =>
      `<button class="ms-thumb${id === app.currentMap ? ' on' : ''}" data-id="${id}" aria-pressed="${id === app.currentMap}" type="button">` +
      `<span class="ms-thumb-media"><img class="ms-thumb-img" loading="lazy" decoding="async" src="${mapPreviewPoster(id, VERSION)}" alt=""></span>` +
      `<span class="ms-thumb-copy"><span class="ms-thumb-name">${MAPS[id].name}</span>` +
      `<span class="ms-thumb-sub"><span class="ms-thumb-cat" data-cat="${catsDe(id)[0]}">${catsDe(id).map((c) => tr(c)).join('·')}</span>` +
      (playsDe(id) ? `<span class="ms-thumb-plays">${playsDe(id).toLocaleString('pt-BR')}</span>` : '') +
      `</span></span>` +
      `${id === app.currentMap ? '<i class="ms-diamond" aria-hidden="true"></i>' : ''}</button>`).join('');
  document.querySelectorAll('.ms-tab').forEach((tab) => {
    const on = tab.dataset.cat === mapCategory;
    tab.classList.toggle('on', on);
    tab.setAttribute('aria-selected', on);
  });
  // A tira é uma grid que mostra TODOS os mapas de uma vez (sem scroll nem página). Os "dots"
  // de paginação eram falsos — marcavam páginas que não existem. Removidos.
  $('ms-dashes').innerHTML = '';
  $('ms-strip').querySelectorAll('.ms-thumb').forEach(b => {
    const stopOtherPreview = () => b.dataset.id === 'escadao' ? stopMapPreviews() : stopMapPreview();
    b.addEventListener('pointerenter', stopOtherPreview);
    b.addEventListener('focusin', stopOtherPreview);
    bindMapPreview(b, b.dataset.id);
    b.onclick = () => { ui.click(); gotoMap(MAPAS_MENU.indexOf(b.dataset.id)); };
    b.onmouseenter = () => ui.hover();
    if (VIDEO_MAPS.has(b.dataset.id)) mapCardPreviews.push(createMapPreview(b, {
      id: b.dataset.id, version: VERSION, media: b.querySelector('.ms-thumb-media'),
    }));
  });
  bindMapPreviews($('ms-strip'));
  requestAnimationFrame(() => $('ms-strip').querySelector('.ms-thumb.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }));
}
// Renders reais de /img/weapons no seletor de armas.
const _wpnImg = (id) => `<img class="dd-ico" src="/img/weapons/${id}.webp" alt="" width="44" height="17" loading="lazy">`;
const WPN_ICONS = {
  all: `<span class="dd-ico-all">${_wpnImg('ak')}${_wpnImg('pistol')}</span>`,
  pistols: _wpnImg('pistol'),
  knife: _wpnImg('knife'),
  awp: _wpnImg('awp'),
};
const WPN_MODES = Object.entries(WPN_MODE_LABEL).map(([id, label]) => ({ id, label }));
const wpnDdBtn = $('wpn-dd-btn'), wpnDdList = $('wpn-dd-list'), wpnDdLabel = $('wpn-dd-label');
function wpnLabel(id) {
  const m = WPN_MODES.find(m => m.id === id);
  wpnDdLabel.innerHTML = `<span class="dd-cur">${WPN_ICONS[id]}<span>${tr(m ? m.label : id)}</span></span>`;
}
// Três listas soltas na mesma faixa: cada botão fecha as irmãs antes de abrir a sua.
const FECHAR_DDS = (menosBtn) => {
  for (const [b, l] of [[wpnDdBtn, wpnDdList], [allyDdBtn, allyDdList], [enemyDdBtn, enemyDdList]]) {
    if (b !== menosBtn) { l?.classList.add('hidden'); b?.classList.remove('open'); }
  }
};
// Bots do seu lado (0 = SOLO) e bots inimigos, separados.
const allyDdBtn = $('ally-dd-btn'), allyDdList = $('ally-dd-list'), allyDdLabel = $('ally-dd-label');
const enemyDdBtn = $('enemy-dd-btn'), enemyDdList = $('enemy-dd-list'), enemyDdLabel = $('enemy-dd-label');
const botsLabel = (n) => (n === 0 ? tr('SOLO') : `${n} BOT${n > 1 ? 'S' : ''}`);
const ddFormato = (btn, list, labelEl, aplicar) => {
  if (!(btn && list && labelEl)) return;
  labelEl.innerHTML = `<span class="dd-cur"><span>${botsLabel(aplicar.get())}</span></span>`;
  list.innerHTML = aplicar.range.map(n =>
    `<button class="dd-item" data-n="${n}" type="button"><span>${botsLabel(n)}</span></button>`).join('');
  btn.onclick = e => { e.stopPropagation(); FECHAR_DDS(btn); list.classList.toggle('hidden'); btn.classList.toggle('open'); };
  document.addEventListener('click', () => { list.classList.add('hidden'); btn.classList.remove('open'); });
  list.querySelectorAll('.dd-item').forEach(b => b.onclick = () => {
    aplicar.set(+b.dataset.n); saveSettings();
    labelEl.innerHTML = `<span class="dd-cur"><span>${botsLabel(aplicar.get())}</span></span>`;
    setMapMeta(); syncMapOptions(); sfx.uiClick();
  });
};
const msWpnMode = $('ms-wpn-mode'), msAlly = $('ms-ally-bots'), msEnemy = $('ms-enemy-bots'), msRounds = $('ms-rounds');
function syncMapOptions() {
  const horda = ehMapaJavaporcos(app.currentMap);
  sincronizarOpcoesJavaporcos($('ms-match-options'), horda, settings, () => {saveSettings(); setMapMeta();});
  if (msRounds?.parentElement) msRounds.parentElement.hidden = horda;
  if (msEnemy?.parentElement) msEnemy.parentElement.hidden = horda;
  if (msAlly?.parentElement) msAlly.parentElement.hidden = horda;
  if (msWpnMode) msWpnMode.value = settings.wpnMode || 'all';
  if (msAlly) msAlly.value = String(settings.allyBots);
  if (msEnemy) msEnemy.value = String(settings.enemyBots);
  if (msRounds) msRounds.value = String(matchRounds());
}
const diffSel = $('diff-select');
/* Home: cada opção da partida é um select na cara do card de ROUNDS, que delega aos controles de sempre.
   Régua: tools/eval/home-selects-browser.mjs. */
function montarHubSels() {
  const host = $('hub-sels');
  if (!host) return;
  const fechar = (menos) => { for (const s of hubSels) if (s !== menos) s.abrir(false); };
  const montar = (id, rotulo, opcoes, atual, escolher) => {
    const box = document.createElement('div'); box.className = 'hub-sel'; box.id = `hub-sel-${id}`;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'hub-sel-btn';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = `<small>${tr(rotulo)}</small><strong></strong>`;
    const lista = document.createElement('div'); lista.className = 'hub-sel-list'; lista.hidden = true; lista.id = `hub-sel-${id}-lista`; btn.setAttribute('aria-controls', lista.id);
    lista.setAttribute('role', 'listbox'); lista.setAttribute('aria-label', tr(rotulo));
    box.append(btn, lista); host.appendChild(box);
    const sel = {
      sync() {
        const horda = ehMapaJavaporcos(app.currentMap);
        box.hidden = horda && (id === 'inimigos' || id === 'rounds');
        btn.disabled = horda && id === 'modo';
        btn.querySelector('small').textContent = tr(horda && id === 'time' ? 'DEFENSORES' : rotulo);
        lista.setAttribute('aria-label', tr(horda && id === 'time' ? 'DEFENSORES' : rotulo));
        if (box.hidden || btn.disabled) sel.abrir(false);
        const v = atual(), op = opcoes().find((o) => o.v === v);
        btn.querySelector('strong').textContent = op ? op.t : v;
      },
      abrir(on) {
        lista.hidden = !on; btn.setAttribute('aria-expanded', String(on));
        if (!on) return;
        const v = atual();
        lista.replaceChildren(...opcoes().map((o) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'hub-sel-opt';
          b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(o.v === v)); b.dataset.v = o.v;
          if (o.img) { const im = document.createElement('img'); im.src = o.img; im.alt = ''; im.loading = 'lazy'; b.appendChild(im); }
          b.append(o.t);
          b.onclick = (e) => { e.stopPropagation(); sel.abrir(false); if (o.v !== atual()) escolher(o.v); else ui.click(); btn.focus(); };
          return b;
        }));
        /* A lista sai do #menu-setup (que rola e cortava) e mora no body, presa ao botão;
           no celular vira folha na base da tela. */
        if (lista.parentElement !== document.body) document.body.appendChild(lista);
        const r = btn.getBoundingClientRect(), folha = matchMedia('(max-width: 760px)').matches;
        lista.classList.toggle('folha', folha);
        lista.style.minWidth = `${r.width}px`;
        lista.style.bottom = `${Math.round(innerHeight - r.top + 4)}px`;
        lista.style.left = `${Math.round(Math.max(14, Math.min(r.left, innerWidth - 14 - Math.max(r.width, lista.offsetWidth))))}px`;
        (lista.querySelector('[aria-selected="true"]') || lista.firstChild)?.focus();
      },
    };
    btn.onclick = (e) => { e.stopPropagation(); fechar(sel); ui.click(); sel.abrir(lista.hidden); };
    // Foco que sai para outro elemento fecha; relatedTarget nulo é clique, e o clique fora já fecha.
    const sair = (e) => { const a = e.relatedTarget; if (!lista.hidden && a && !box.contains(a) && !lista.contains(a)) sel.abrir(false); };
    box.addEventListener('focusout', sair); lista.addEventListener('focusout', sair);
    lista.onkeydown = box.onkeydown = (e) => {
      if (e.key === 'Escape' && !lista.hidden) { e.preventDefault(); e.stopPropagation(); sel.abrir(false); btn.focus(); return; }
      if (lista.hidden || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      e.preventDefault();
      const ops = [...lista.children], i = ops.indexOf(document.activeElement);
      ops[(i + (e.key === 'ArrowDown' ? 1 : -1) + ops.length) % ops.length]?.focus();
    };
    hubSels.push(sel);
  };
  const faixa = (de, ate, rot) => Array.from({ length: ate - de + 1 }, (_, k) => ({ v: String(de + k), t: rot(de + k) }));
  montar('mapa', 'MAPA', () => MAPAS_MENU.map((id) => ({ v: id, t: MAPS[id].name, img: mapPreviewPoster(id, VERSION) })),
    () => app.currentMap, (v) => { ui.click(); gotoMap(MAPAS_MENU.indexOf(v)); });
  montar('modo', 'MODO', () => modoObjetivoAtual()
    ? [{ v: ehMapaJavaporcos(app.currentMap) ? 'horde' : 'rounds', t: ehMapaJavaporcos(app.currentMap) ? 'CAÇA AO JAVAPORCO' : tr('ESCOLTA') }]
    : [{ v: 'rounds', t: tr('MATA-MATA') }, { v: 'ctf', t: tr('CAPTURA') }, { v: 'arena', t: tr('VIRA-CASACA') }],
    () => ehMapaJavaporcos(app.currentMap) ? 'horde' : modoEfetivoAtual(),
    (v) => { if (!modoObjetivoAtual()) $(`hub-mode-${v}`)?.click(); });
  montar('armas', 'ARMAS', () => WPN_MODES.map((m) => ({ v: m.id, t: tr(m.label) })),
    () => settings.wpnMode || 'all', (v) => { msWpnMode.value = v; msWpnMode.onchange(); });
  montar('time', 'SEU TIME', () => ehMapaJavaporcos(app.currentMap) ? faixa(4,8,n=>`${n} · VOCÊ + BOTS`) : faixa(0, 7, botsLabel),
    () => String(ehMapaJavaporcos(app.currentMap) ? equipeJavaporcos(settings).javaporcos.defensores : settings.allyBots), (v) => {
      if (ehMapaJavaporcos(app.currentMap)) {
        settings.javaporcos = {...settings.javaporcos,defensores:Number(v)};
        saveSettings(); syncMapOptions(); setMapMeta(); ui.click();
      } else { msAlly.value = v; msAlly.onchange(); }
    });
  montar('inimigos', 'INIMIGOS', () => faixa(1, 8, botsLabel), () => String(settings.enemyBots), (v) => { msEnemy.value = v; msEnemy.onchange(); });
  montar('rounds', 'ROUNDS', () => faixa(1, ROUNDS_CUSTOM_MAX, String), () => String(matchRounds()), (v) => { msRounds.value = v; msRounds.onchange(); });
  document.addEventListener('click', () => fechar(null));
  addEventListener('resize', () => fechar(null));
  menuSetup.addEventListener('scroll', () => fechar(null), { passive: true });
  syncHubSels();
}

/* Liga os controles da tela de mapas. O main.js chama uma vez, no ponto em que esse código rodava. */
export function ligaMapasDoMenu(pagina) {
  ({
    app, MAPAS_MENU, HUB_ENABLED, settings, saveSettings, sfx, ui, show, menuSetup, mapPreviewPoster, hubNavigate, openHubMap,
    setSetupStep, loadMenuBackdrop, homeWall, modoObjetivoAtual, rotuloObjetivoAtual, resumoObjetivoAtual, modoEfetivoAtual, modeLabel,
  } = pagina);
  mapPreview = mapPreviewHost ? createMapPreview(mapPreviewHost, {
    id: app.currentMap, version: VERSION, isActive: () => $('menu-setup').classList.contains('open'),
  }) : null;
  if (mapThumb) {
    mapThumb.decoding = 'async';   // decode fora da thread principal
    mapThumb.onload = () => { mapThumb.style.opacity = '1'; };
    mapThumb.onerror = () => { mapThumb.style.opacity = '0'; };   // sem captura ainda → some limpo
  }
  {
    const mm = $('map-mode');
    if (mm) mm.addEventListener('click', () => {
      if (modoObjetivoAtual()) return;
      const modos = ['rounds', 'ctf', 'arena'];
      selectMatchMode(modos[(modos.indexOf(app.matchMode) + 1) % modos.length]);
    });
  }
  if (HUB_ENABLED) {
    $('hub-mode-rounds').onclick = () => selectMatchMode('rounds');
    $('hub-mode-ctf').onclick = () => selectMatchMode('ctf');
    $('hub-mode-arena').onclick = () => selectMatchMode('arena');
    $('hub-rounds').onclick = () => {
      /* ciclo pelos ÍMPARES de 1–15 (o "melhor de N" usual); os pares ficam pro select da
         tela de mapa. Do valor atual, salta pro próximo ímpar MAIOR (valor par vindo do
         select não volta pro 1 à toa) e fecha a volta em 1. */
      const atual = matchRounds();
      const next = [1, 3, 5, 7, 9, 11, 13, 15].find((n) => n > atual) ?? 1;
      settings[modoEfetivoAtual() === 'ctf' ? 'ctfRounds' : 'rounds'] = next;
      saveSettings(); ui.click(); setMapMode(); renderMapScreen();
    };
  }
  mapIdx = Math.max(0, MAPAS_MENU.indexOf(app.currentMap));
  mapNameEl.textContent = MAPS[app.currentMap].name;
  setMapThumb();
  setMapMode();
  $('map-prev').onclick = () => stepMap(-1);
  $('map-next').onclick = () => stepMap(1);
  [$('map-prev'), $('map-next')].forEach(b => b && (b.onmouseenter = () => ui.hover()));

  void window.__CS_LANG_READY__.then(() => host.mapas.partidasPorMapa())
    .then((partidas) => {
      if (!partidas || typeof partidas !== 'object') return;
      mapPlays = partidas;
      if (!$('map-screen')?.classList.contains('hidden')) renderMapScreen();
    })
    .catch(() => { /* a tela fica sem a estatística, e é só isso */ });
  mapPreviewHost.title = HUB_ENABLED ? 'Trocar mapa' : tr('Ver mapa em tela cheia');
  mapPreviewHost.onclick = () => {
    ui.click();
    if (HUB_ENABLED) openHubMap();
    else { renderMapScreen(); show('map-screen'); }
  };
  $('ms-back').onclick = () => { ui.back(); show('main-menu'); };
  $('ms-prev').onclick = () => stepMap(-1, visibleMapIds());
  $('ms-next').onclick = () => stepMap(1, visibleMapIds());
  document.querySelectorAll('.ms-tab').forEach((tab) => {
    tab.onclick = () => {
      ui.click(); mapCategory = tab.dataset.cat || 'TODOS';
      const first = visibleMapIds()[0];
      if (first && !visibleMapIds().includes(app.currentMap)) gotoMap(MAPAS_MENU.indexOf(first));
      else renderMapScreen();
    };
  });
  // CONTINUAR = o JOGAR de sempre: perfil se falta nick, facção se não.
  $('ms-continue').onclick = () => { show('main-menu'); $('btn-jogar').click(); };
  // ← → trocam de mapa com a tela cheia aberta (ESC fecha: ver o ESC do menu).
  addEventListener('keydown', (e) => {
    if ($('map-screen').classList.contains('hidden')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepMap(-1, visibleMapIds()); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepMap(1, visibleMapIds()); }
  });
  wpnDdList.innerHTML = WPN_MODES.map(m =>
    `<button class="dd-item" data-id="${m.id}" type="button">${WPN_ICONS[m.id]}<span>${tr(m.label)}</span></button>`).join('');
  wpnLabel(settings.wpnMode || 'all');
  wpnDdBtn.onclick = e => { e.stopPropagation(); FECHAR_DDS(wpnDdBtn); wpnDdList.classList.toggle('hidden'); wpnDdBtn.classList.toggle('open'); };
  document.addEventListener('click', () => { for (const [b, l] of [[wpnDdBtn, wpnDdList], [allyDdBtn, allyDdList], [enemyDdBtn, enemyDdList]]) { l?.classList.add('hidden'); b?.classList.remove('open'); } });
  wpnDdList.querySelectorAll('.dd-item').forEach(b => b.onclick = () => {
    settings.wpnMode = b.dataset.id; saveSettings();
    wpnLabel(settings.wpnMode); setMapMeta(); sfx.uiClick();
  });
  ddFormato(allyDdBtn, allyDdList, allyDdLabel, {
    range: [0, 1, 2, 3, 4, 5, 6, 7],
    get: () => settings.allyBots, set: (n) => { settings.allyBots = n; },
  });
  ddFormato(enemyDdBtn, enemyDdList, enemyDdLabel, {
    range: [1, 2, 3, 4, 5, 6, 7, 8],
    get: () => settings.enemyBots, set: (n) => { settings.enemyBots = n; },
  });
  // As opções nascem aqui, como as da dificuldade; o valor salvo manda.
  if (msRounds) for (let n = 1; n <= ROUNDS_CUSTOM_MAX; n++) { const o = document.createElement('option'); o.value = String(n); o.textContent = String(n); msRounds.appendChild(o); }
  if (msAlly) for (let n = 0; n <= 7; n++) { const o = document.createElement('option'); o.value = String(n); o.textContent = botsLabel(n); msAlly.appendChild(o); }
  if (msEnemy) for (let n = 1; n <= 8; n++) { const o = document.createElement('option'); o.value = String(n); o.textContent = botsLabel(n); msEnemy.appendChild(o); }
  if (msWpnMode) msWpnMode.onchange = () => {
    settings.wpnMode = msWpnMode.value; saveSettings(); wpnLabel(settings.wpnMode); setMapMeta(); renderMapScreen(); sfx.uiClick();
  };
  if (msAlly) msAlly.onchange = () => {
    settings.allyBots = Math.max(0, Math.min(7, msAlly.value | 0)); saveSettings();
    allyDdLabel.innerHTML = `<span class="dd-cur"><span>${botsLabel(settings.allyBots)}</span></span>`;
    setMapMeta(); renderMapScreen(); sfx.uiClick();
  };
  if (msEnemy) msEnemy.onchange = () => {
    settings.enemyBots = Math.max(1, Math.min(8, msEnemy.value | 0)); saveSettings();
    enemyDdLabel.innerHTML = `<span class="dd-cur"><span>${botsLabel(settings.enemyBots)}</span></span>`;
    setMapMeta(); renderMapScreen(); sfx.uiClick();
  };
  if (msRounds) msRounds.onchange = () => {
    if (!modoObjetivoAtual() && app.matchMode === 'arena') { msRounds.value = '1'; return; }
    settings[modoEfetivoAtual() === 'ctf' ? 'ctfRounds' : 'rounds'] = sanitizeRounds(msRounds.value) || (modoEfetivoAtual() === 'ctf' ? 3 : 5);
    saveSettings(); setMapMeta(); setMapMode(); renderMapScreen(); sfx.uiClick();   // setMapMode: o chip de ROUNDS do setup acompanha o select
  };
  syncMapOptions();
  if (HUB_ENABLED) montarHubSels();
  // Treta Pop (public/js/tp/modos.js) lê o estado e troca o mapa pela mesma máquina do menu.
  if (document.documentElement.dataset.ui === 'v3') window.__tpModos = {
    mapas: () => MAPAS_MENU.map((id) => ({ id, nome: MAPS[id].name, poster: mapPreviewPoster(id, VERSION), cats: catsDe(id), data: MAP_DATA[id] || '', desc: tr(MAP_DESC[id] || ''), parado: MAPAS_PARADOS.has(id), horda: ehMapaJavaporcos(id) })),
    estado: () => ({ mapa: app.currentMap, modo: modoEfetivoAtual(), objetivo: modoObjetivoAtual(), armas: settings.wpnMode || 'all', aliados: settings.allyBots, inimigos: settings.enemyBots, rounds: matchRounds(), dificuldade: settings.difficulty || 'normal', escalados: [...settings.pinnedChars], javaporcos: {...settings.javaporcos} }),
    opcoesJavaporcos: (host, mudou) => sincronizarOpcoesJavaporcos(host, ehMapaJavaporcos(app.currentMap), settings, () => { saveSettings(); syncMapOptions(); setMapMeta(); mudou?.(); }),
    irMapa: (id) => { if (MAPAS_MENU.includes(id)) gotoMap(MAPAS_MENU.indexOf(id)); },
  };
  if (diffSel) {
    [['easy', 'FÁCIL'], ['normal', 'NORMAL'], ['hard', 'DIFÍCIL'], ['insane', 'INSANO']].forEach(([v, l]) => { const o = document.createElement('option'); o.value = v; o.textContent = l; diffSel.appendChild(o); });
    diffSel.value = settings.difficulty || 'normal';
    diffSel.onchange = () => { settings.difficulty = diffSel.value; saveSettings(); sfx.uiClick(); };
  }
}
