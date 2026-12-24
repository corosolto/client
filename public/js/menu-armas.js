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

export class MenuDeArmas {
  constructor(el) {
    this.el = el;
    this.assinatura = '';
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
    hud.innerHTML = slots.map((slot) => {
      const weapon = slot.weapon && WEAPONS[slot.weapon];
      // Com a granada equipada o slot aceso é o dela: a arma fica guardada.
      const active = p.nade ? slot.kind === p.nade : (slot.weapon === p.weapon && !armaAcesa);
      if (active) armaAcesa = true;
      const ammo = slot.weapon && p.ammo?.[slot.weapon];
      // '∞' e não o número: reserva que volta a cheia toda recarga lê-se como contador travado.
      const res = semFim ? '∞' : ammo?.res;
      const amount = slot.count != null ? `×${slot.count}` : (slot.weapon === 'knife' ? '' : (ammo ? `${ammo.mag}/${res}` : ''));
      const icon = iconeArma(slot.kind || weapon?.short);
      const arte = slot.weapon ? `weapons/${slot.weapon}` : `granadas/${slot.kind}`;
      const icon2d = `<img class="weapon-mask" data-weapon="${slot.weapon || slot.kind}" src="/img/${arte}.webp" alt=""><span class="weapon-fallback">${icon}</span>`;
      const name = slot.name || weapon?.name || slot.weapon?.toUpperCase() || '';
      return `<div class="weapon-slot${active ? ' on' : ''}" data-slot="${slot.key}"><span class="weapon-key">${slot.key}</span><span class="weapon-icon">${icon2d}</span><span class="weapon-label">${name}</span><span class="weapon-amount">${amount}</span></div>`;
    }).join('');
    for (const img of hud.querySelectorAll('img.weapon-mask')) {
      const weapon = img.dataset.weapon;
      img.onload = () => { if (img.dataset.weapon === weapon) img.parentElement?.classList.remove('art-failed'); };
      img.onerror = () => { if (img.dataset.weapon === weapon) img.parentElement?.classList.add('art-failed'); };
    }
    if (hud.classList.contains('hidden')) hud.classList.remove('hidden');
  }
}
