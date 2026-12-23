/* O HUD de uma partida. Quem lança o jogo o entrega ao Game; o servidor não entrega nenhum. */
import { Radar } from './radar.js';
import { ListaDeAbates } from './lista-abates.js';
import { MenuDeArmas } from './menu-armas.js';
import { FaixaDeBandeiras } from './faixa-bandeiras.js';
import { StatusHud } from './status-hud.js';
import { Placar } from './placar.js';

export const montaHud = ({ el, movel }) => ({
  radar: new Radar(el.radar?.getContext('2d') ?? null, movel),
  abates: new ListaDeAbates(el.killfeed),
  armas: new MenuDeArmas(el.weaponHud),
  bandeiras: new FaixaDeBandeiras(el.ctfHud),
  status: new StatusHud(el),
  placar: new Placar(el),
});
