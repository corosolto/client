/* Fileira de armas do HUD: um slot por arma e granada que o jogador carrega. Não conhece o Game. */
import { WEAPONS } from './data/weapons.js';
import { NOME_DA_GRANADA } from './data/granadas.js';
import { iconeArma } from './icones-arma.js';

function slotsDo(jogador, comFlash) {
  const slots = [];
  if (jogador.primary) slots.push({ key: 1, weapon: jogador.primary });
  slots.push({ key: 2, weapon: jogador.secondary || 'pistol' });
  slots.push({ key: 3, weapon: 'knife' });
  if (jogador.smokes > 0) slots.push({ key: 4, kind: 'smoke', name: NOME_DA_GRANADA.smoke, count: jogador.smokes });
  if (jogador.frags > 0) slots.push({ key: 5, kind: 'frag', name: NOME_DA_GRANADA.frag, count: jogador.frags });
  if (jogador.flashes > 0 && comFlash) slots.push({ key: 6, kind: 'flash', name: NOME_DA_GRANADA.flash, count: jogador.flashes });
  return slots;
}

function cria(marca, classe, texto = '') {
  const el = document.createElement(marca);
  el.className = classe;
  if (texto) el.textContent = texto;
  return el;
}

function criaSlot(slot) {
  const weapon = slot.weapon && WEAPONS[slot.weapon];
  const el = cria('div', 'weapon-slot'), icone = cria('span', 'weapon-icon'), quantia = cria('span', 'weapon-amount');
  const arte = cria('img', 'weapon-mask'), reserva = cria('span', 'weapon-fallback');
  el.dataset.slot = slot.key;
  arte.alt = '';
  arte.dataset.weapon = slot.weapon || slot.kind;
  arte.onload = () => icone.classList.remove('art-failed');
  arte.onerror = () => icone.classList.add('art-failed');
  arte.src = `/img/${slot.weapon ? `weapons/${slot.weapon}` : `granadas/${slot.kind}`}.webp`;
  reserva.innerHTML = iconeArma(slot.kind || weapon?.short);
  icone.appendChild(arte);
  icone.appendChild(reserva);
  const nome = slot.name || weapon?.name || slot.weapon?.toUpperCase() || '';
  for (const parte of [cria('span', 'weapon-key', String(slot.key)), icone, cria('span', 'weapon-label', nome), quantia]) el.appendChild(parte);
  return { el, quantia };
}

export class MenuDeArmas {
  constructor(el) {
    this.el = el;
    this.assinatura = '';
    this.prontos = new Map();
  }
  // Cada slot é criado uma vez: refazer a <img> apaga o ícone por um quadro.
  _slot(slot) {
    const quem = `${slot.key}:${slot.weapon || slot.kind}`;
    if (!this.prontos.has(quem)) this.prontos.set(quem, criaSlot(slot));
    return this.prontos.get(quem);
  }
  mostra({ jogador: p, comFlash, semFim }) {
    const hud = this.el;
    if (!hud) return;
    const slots = slotsDo(p, comFlash);
    const assinatura = slots.map((slot) => {
      const ammo = slot.weapon && p.ammo?.[slot.weapon];
      return [slot.key, slot.weapon || slot.kind, ammo?.mag ?? '', ammo?.res ?? '', slot.count ?? '', slot.weapon === p.weapon, slot.kind === p.nade].join(':');
    }).join('|');
    if (assinatura === this.assinatura && !hud.classList.contains('hidden')) return;
    this.assinatura = assinatura;
    let armaAcesa = false;
    const fileira = slots.map((slot) => {
      const { el, quantia } = this._slot(slot);
      // Com a granada equipada o slot aceso é o dela: a arma fica guardada.
      const active = p.nade ? slot.kind === p.nade : (slot.weapon === p.weapon && !armaAcesa);
      if (active) armaAcesa = true;
      const ammo = slot.weapon && p.ammo?.[slot.weapon];
      // '∞' e não o número: reserva que volta a cheia toda recarga lê-se como contador travado.
      const res = semFim ? '∞' : ammo?.res;
      el.className = `weapon-slot${active ? ' on' : ''}`;
      quantia.textContent = slot.count != null ? `×${slot.count}` : (slot.weapon === 'knife' ? '' : (ammo ? `${ammo.mag}/${res}` : ''));
      return el;
    });
    for (const el of [...hud.children]) if (!fileira.includes(el)) el.remove();
    fileira.forEach((el, i) => { if (hud.children[i] !== el) hud.insertBefore(el, hud.children[i] || null); });
    if (hud.classList.contains('hidden')) hud.classList.remove('hidden');
  }
}
