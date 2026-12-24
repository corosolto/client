/* O HUD de uma partida. Quem lança o jogo o entrega ao Game; o servidor não entrega nenhum. */
import { Radar } from './radar.js';
import { ListaDeAbates } from './lista-abates.js';
import { MenuDeArmas } from './menu-armas.js';
import { FaixaDeBandeiras } from './faixa-bandeiras.js';
import { StatusHud } from './status-hud.js';
import { Placar } from './placar.js';
import { ArcoDeDano } from './arco-dano.js';
import { RadioNaTela } from './radio-na-tela.js';
import { ControlesDeToque } from './controles-toque.js';

export const montaHud = ({ el, sfx, movel }) => ({
  radar: new Radar(el.radar?.getContext('2d') ?? null, movel),
  abates: new ListaDeAbates(el.killfeed),
  armas: new MenuDeArmas(el.weaponHud),
  bandeiras: new FaixaDeBandeiras(el.ctfHud),
  status: new StatusHud(el),
  placar: new Placar(el),
  dano: new ArcoDeDano(el, sfx),
  radio: new RadioNaTela(el.radioLog),
  toque: new ControlesDeToque(),
});
