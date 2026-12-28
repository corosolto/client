/* Lista de abates do HUD. Recebe quem matou, quem morreu e as cores do lado; não conhece o Game. */
import { escapeClanName } from './clan-label.js';
import { tr } from './i18n.js';
import { iconeAbate, iconeCaveira } from './icones-arma.js';

const MAX_LINHAS = 6;
const DURA_MS = 4600;

export class ListaDeAbates {
  constructor(el) { this.el = el; }
  mostra({ autor, vitima, arma, cabeca, corDoTime, tintaDoTime }) {
    const linha = document.createElement('div');
    linha.className = 'kf-row' + (autor && autor.isPlayer ? ' me-atk' : '') + (vitima.isPlayer ? ' me-vic' : '');
    // Fundo na cor cheia do time e texto na tinta pálida: cor cheia sobre ela mesma dava 3,2:1 (ui-check, UI1).
    const chip = (quem) => `<span class="kf-n${quem.isPlayer ? ' kf-voce' : ''}" style="background:${corDoTime(quem.team)}2e;color:${tintaDoTime(quem.team)}">${quem.isPlayer ? tr('VOCÊ') : escapeClanName(quem.name)}</span>`;
    linha.innerHTML = autor && autor !== vitima
      ? `${chip(autor)}${cabeca ? iconeCaveira() : ''}${iconeAbate(arma)}${chip(vitima)}`
      : `${chip(vitima)}<span class="kf-w">tropeçou na treta</span>`;
    this.el.prepend(linha);
    setTimeout(() => linha.remove(), DURA_MS);
    while (this.el.children.length > MAX_LINHAS) this.el.lastChild.remove();
  }
}
