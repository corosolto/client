/* ESCOLHA DO TIME E DO PERSONAGEM: cards dos times, elenco do lado, ficha e voz de quem foi escolhido.
   O main.js entrega o estado em `ligaEscolhaDoPersonagem`; `app` tem o que os dois lados trocam. */
import { VERSION } from './version.js';
import { tr, frase } from './i18n.js';
import { CHARACTERS, charWeapon, podeNoLado } from './data/elenco.js';
import { preloadCharacterAssets, buildCharacterModel, hasModel, GLB_CHARS } from './glbchars.js';
import { pvSetChar, pvSetVideo, pvStopVideo, staticPreviews, previewUsesStills, snapThumb, portraitUrl } from './previa-personagem.js';

const $ = (id) => document.getElementById(id);
let app, sfx, sfxReady, ui, show, hideLoading, navOnly, FACTION_NAME, personagemTravado, nivelDoPersonagem, ICONE_CADEADO_PASSE;
/* A mesma tela serve escolha do time e, no fluxo antigo, do adversário. */
export function setTeamStep(step, myFaction) {
  const ts = $('team-select'); if (ts) ts.dataset.step = step;
  const st = $('team-step'), tt = $('team-title'), hint = $('team-hint');
  if (step === 'enemy') {
    if (st) st.textContent = tr('PASSO 4 · O ADVERSÁRIO');
    if (tt) tt.textContent = tr('QUEM VAI LEVAR O CORO?');
    if (hint) hint.textContent = frase('escolhaAdversario', tr(FACTION_NAME[myFaction] || 'o seu time'));
  } else {
    if (st) st.textContent = tr('PASSO 2 · O SEU TIME');
    if (tt) tt.textContent = tr('ESCOLHA SEU TIME');
    if (hint) hint.textContent = tr('Toda partida é Time E contra Time B.');
  }
}
// Miniatura 3D parada e sem arma, desenhada pelo renderizador da prévia.
function glbThumb(def) {
  if (previewUsesStills()) return portraitUrl(def);
  if (!hasModel(def.id)) return null;
  const m = buildCharacterModel(def, { weapon: false });
  if (!m) return null;
  m.group.rotation.y = 0.5;
  for (let i = 0; i < 42; i++) m.mixer.update(1 / 60);   // assenta na pose parada
  return snapThumb(m.group, portraitUrl(def));
}
/* Previews 3D dos dois times: quatro personagens disponíveis por lado, cacheados
   uma vez por visita. Grupos do catálogo não ganham cards nesta tela. */
const teamPreviewsDone = new Set();
const teamPreviewsPending = new Set();
export function ensureTeamPreviews() {
  for (const [btn, lado] of [['btn-team-e', 'E'], ['btn-team-b', 'B']]) {
    const box = document.querySelector(`#${btn} .team-chars`);
    if (!box || !(box.checkVisibility?.() ?? box.getClientRects().length > 0)) continue;
    if (teamPreviewsDone.has(lado) || teamPreviewsPending.has(lado)) continue;
    const chars = CHARACTERS.filter(c => podeNoLado(c, lado) && GLB_CHARS.has(c.id) && !personagemTravado(c)).slice(0, 4);
    if (!chars.length) continue;
    teamPreviewsPending.add(lado);
    box.innerHTML = chars.map(() => '<span class="tc-slot"></span>').join('');
    const slots = [...box.children];
    const ready = previewUsesStills() ? Promise.resolve() : preloadCharacterAssets(chars.map(c => c.id));
    ready.then(() => {
      chars.forEach((c, i) => {
        const url = glbThumb(c);
        if (url && slots[i]) slots[i].innerHTML = `<img src="${url}" alt="${c.name}" title="${c.name}">`;
      });
      teamPreviewsDone.add(lado);
    }).catch(() => {}).finally(() => teamPreviewsPending.delete(lado));
  }
}
export function pickTeam(faction) {
  const lado = faction === 'E' || faction === 'B' ? faction : null;
  /* Time ou grupo sem elenco disponível não abre lista vazia. */
  if (!CHARACTERS.some(c => lado ? podeNoLado(c, lado) : c.team === faction)) { ui.back(); return; }
  app.currentTeam = lado || app.currentTeam;
  app.currentFaction = app.currentTeam;
  // estado de seleção persistente nos cards: ao voltar do personagem, a tela diz qual é o SEU lado
  for (const f of ['e', 'b']) {
    const b = $('btn-team-' + f);
    if (b) b.setAttribute('aria-pressed', String(f.toUpperCase() === faction));
  }
  const chars = CHARACTERS.filter(c => (lado ? podeNoLado(c, lado) : c.team === faction));
  hideLoading();
  const list = $('char-list');
  list.innerHTML = '';
  let firstRow = null, firstChar = null;
  for (const c of chars) {
    const row = document.createElement('button');
    row.className = 'char-row';
    const thumb0 = `/img/chars/avatars/${c.id}.webp?v=${VERSION}`;
    row.type = 'button'; row.setAttribute('role', 'option'); row.setAttribute('aria-selected', 'false'); row.title = c.name;
    row.innerHTML = `<img src="${thumb0}" alt="${c.name}" loading="lazy"><span>${c.name}</span>`;
    if (personagemTravado(c)) {
      row.classList.add('char-row--travado'); row.setAttribute('aria-disabled', 'true');
      const trava = document.createElement('b'); trava.className = 'hub-roster-trava';
      trava.dataset.passeNivel = String(nivelDoPersonagem(c) || '');
      trava.innerHTML = ICONE_CADEADO_PASSE; trava.append(frase('passeTravado', nivelDoPersonagem(c) || '?'));
      row.append(trava);
    }
    row.onmouseenter = () => {
      ui.hover();
      if (navOnly || previewUsesStills() || !GLB_CHARS.has(c.id) || hasModel(c.id) || personagemTravado(c)) return;
      void preloadCharacterAssets([c.id], { weapons: [] }).catch(() => {});
    };
    row.onkeydown = (e) => {
      const rows = [...list.children];
      const k = rows.indexOf(row);
      let n = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (k + 1) % rows.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (k - 1 + rows.length) % rows.length;
      if (n < 0) return;
      e.preventDefault(); rows[n].focus(); rows[n].click();
    };
    row.onclick = () => {
      if (personagemTravado(c)) { $('char-info-blurb').textContent = frase('passeTravadoAviso', c.name, nivelDoPersonagem(c) || '?'); return; }
      selectCharacterFromAvatar(c, row, chars);
    };
    list.appendChild(row);
    if (!firstRow && !personagemTravado(c)) { firstRow = row; firstChar = c; }
  }
  show('char-select');
  if (firstRow) selectChar(firstChar, firstRow);
}
/* Ficha do personagem na seleção: raridade e atributos saem da arma inicial e de um hash do id.
   É só apresentação: vida e velocidade reais são iguais para todo mundo. */
const ATTR_BY_WPN = {
  awp: [2, 2, 5], mosin: [2, 2, 5], deagle: [2, 3, 4], revolver38: [2, 3, 4], pistol: [2, 4, 3],
  ak: [3, 3, 3], m4: [3, 3, 4], md97: [3, 3, 3], scar: [3, 3, 4],
  mp5: [2, 4, 3], uzi: [2, 5, 2], p90: [2, 4, 2], shotgun: [4, 3, 1], lmg: [5, 1, 2],
};
/* Especialidade: flavor derivado da arma inicial (mesma fonte dos atributos).
   É o "papel" do personagem na tela de seleção, estilo agente de Valorant. */
const SPEC_BY_WPN = {
  awp: ['FRANCO-ATIRADOR', 'Um tiro, uma história. Domina as linhas longas do mapa.'],
  mosin: ['FRANCO-ATIRADOR', 'Ferrolho de guerra: lento, mas cada bala conta uma lenda.'],
  deagle: ['DUELISTA', 'Canhão de mão. Recompensa mira fria e pavio curto.'],
  revolver38: ['DUELISTA', 'Seis tiros de pura confiança. Não precisa de mais.'],
  pistol: ['CORINGA', 'Leve e rápido: ganha no giro, na economia e na esperteza.'],
  ak: ['SOLDADO', 'Dano bruto por bala. Controla o recuo, controla a treta.'],
  m4: ['SOLDADO', 'Precisão consistente em qualquer distância.'],
  md97: ['SOLDADO', 'O fuzil da pátria: equilibrado em tudo, ruim em nada.'],
  scar: ['SOLDADO', 'Pesada e estável — tiroteio longo é com ela mesma.'],
  mp5: ['BATEDOR', 'Mobilidade e cadência: entra, resolve, sai.'],
  uzi: ['BATEDOR', 'A mais rápida do pedaço: o mapa inteiro é dela.'],
  p90: ['BATEDOR', '50 balas de pressão constante no corredor.'],
  shotgun: ['QUEBRA-PORTA', 'De perto não tem conversa. Nem round pro outro lado.'],
  lmg: ['PAREDE', 'Fogo de supressão: segura o corredor sozinho.'],
};
const RARITIES = [['COMUM', 'var(--ink-300)'], ['RARO', 'var(--sys)'], ['ÉPICO', '#b47aff'], ['LENDÁRIO', 'var(--br-faixa)']];
function renderCharAttrs(c) {
  let h = 0; for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const wpn = charWeapon(c.id);
  const [vida, velo, prec] = ATTR_BY_WPN[wpn] || [3, 3, 3];
  const meme = 1 + (h % 5);
  const r = h % 10, tier = r < 5 ? 0 : r < 8 ? 1 : r < 9 ? 2 : 3;   // 50% comum / 30% raro / 10% épico / 10% lendário
  const rEl = $('char-rarity');
  rEl.textContent = tr(RARITIES[tier][0]);
  rEl.style.color = RARITIES[tier][1];
  const [specName, specDesc] = SPEC_BY_WPN[wpn] || ['SOLDADO', 'Equilíbrio em tudo.'];
  $('char-spec-name').textContent = tr(specName);
  $('char-spec-desc').textContent = tr(specDesc);
  $('char-attrs').innerHTML = [['VIDA', vida], ['VELOCIDADE', velo], ['PRECISÃO', prec], ['MEME', meme]]
    .map(([l, v]) => `<div class="attr"><span>${tr(l)}</span><div class="attr-bar"><i style="width:${v * 20}%"></i></div><b>${v}</b></div>`).join('');
}
export function selectChar(c, row) {
  app.selChar = c;
  // aria-selected além da classe: estado de seleção legível por teclado/leitor de tela
  document.querySelectorAll('.char-row').forEach(r => { r.classList.remove('sel'); r.setAttribute('aria-selected', 'false'); });
  row.classList.add('sel'); row.setAttribute('aria-selected', 'true');
  pvSetChar(c);
  if (staticPreviews) pvSetVideo(c); else pvStopVideo();
  // Grupo editorial do personagem; Time E/Time B já foi escolhido na etapa anterior.
  const tagEl = $('char-faction-tag');
  const nGrupo = CHARACTERS.filter(x => x.team === c.team).length;
  if (tagEl) tagEl.innerHTML = `<span class="cft-fac">${tr(FACTION_NAME[c.team] || '')}</span>`
    + `<span class="cft-sep"> · </span><span class="cft-count">${nGrupo} ${tr('PERSONAGENS')}</span>`;
  $('char-info-name').textContent = c.name;
  $('char-info-blurb').textContent = tr(c.blurb);
  renderCharAttrs(c);
  sfxReady.then(() => {
    if (app.selChar?.id === c.id) sfx.characterVoice(c.id, 'select', { fallbackFaction: c.team, interrupt: true });
  });
}

function selectCharacterFromAvatar(c, row, roster) {
  ui.click();
  selectChar(c, row);
  void sfxReady.then(() => {
    if (app.selChar?.id === c.id) sfx.characterSelectVoice(c.id, c.team, roster.map((entry) => entry.id));
  });
}

export function ligaEscolhaDoPersonagem(pagina) {
  ({ app, sfx, sfxReady, ui, show, hideLoading, navOnly, FACTION_NAME, personagemTravado, nivelDoPersonagem, ICONE_CADEADO_PASSE } = pagina);
  // Setas do filmstrip: movem a SELEÇÃO (não só o scroll) e garantem a linha visível.
  const stripStep = (dir) => {
    const rows = [...document.querySelectorAll('.char-row')];
    if (!rows.length) return;
    const i = Math.max(0, rows.findIndex(r => r.classList.contains('sel')));
    const next = rows[(i + dir + rows.length) % rows.length];
    next.click();
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  $('strip-up').onclick = () => { ui.click(); stripStep(-1); };
  $('strip-down').onclick = () => { ui.click(); stripStep(1); };
  // Contador de personagens disponíveis nos dois cards de time.
  for (const f of ['e', 'b']) {
    const lado = f.toUpperCase();
    const n = CHARACTERS.filter(c => podeNoLado(c, lado)).length;
    const card = $('btn-team-' + f);
    if (!card) continue;
    const chip = document.createElement('span');
    chip.className = 'team-count';
    chip.textContent = `${n} ${tr('PERSONAGENS')}`;
    if (!n) chip.textContent = tr('INDISPONÍVEL');
    card.appendChild(chip);
    /* PRONTIDÃO = TER ELENCO, não `dataset.ready` (atributo que o index.astro da main não
       escreve): com ele o card nascia desabilitado para sempre — BUG-179 em KNOWN-BUGS. */
    card.setAttribute('aria-disabled', String(!(n > 0)));
    card.addEventListener('focus', () => card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }
  /* O dossiê lateral antigo saiu com o redesign; ficaram só as chamadas seguras. */
  for (const [id, direction] of [['team-prev', -1], ['team-next', 1]]) {
    const button = $(id);
    if (!button) continue;
    button.onclick = () => {
      ui.click();
      const rail = document.querySelector('.team-row');
      rail?.scrollBy({ top: direction * Math.max(92, rail.clientHeight * .56), behavior: 'smooth' });
    };
  }
  $('btn-team-e').onclick = () => { sfx.uiClick(); pickTeam('E'); };
  $('btn-team-b').onclick = () => { sfx.uiClick(); pickTeam('B'); };
}
