/* Silhuetas do HUD: arma, granada e caveira. Só devolve HTML; não conhece o Game nem a página. */
import { WEAPONS } from './data/weapons.js';

export function iconeCaveira() {
  const d = 'M7 .8C4 .8 1.8 3 1.8 5.9c0 1.6.8 3 2 3.8v2.5h1.5v-1.6h1.1v1.6h1.2v-1.6h1.1v1.6h1.5V9.7c1.2-.8 2-2.2 2-3.8C13.2 3 11 .8 7 .8z'
    + 'M4.9 7.5c-.8 0-1.5-.6-1.5-1.4S4.1 4.7 4.9 4.7s1.5.6 1.5 1.4-.6 1.4-1.5 1.4z'
    + 'M9.1 7.5c-.8 0-1.5-.6-1.5-1.4S8.3 4.7 9.1 4.7s1.5.6 1.5 1.4-.7 1.4-1.5 1.4z';
  return `<svg class="kf-ic kf-skull" viewBox="0 0 14 13" width="18" height="17"><path d="${d}" fill="currentColor" fill-rule="evenodd"/></svg>`;
}

/* Recebe o `short` da arma (AWP, AK, DE…). A silhueta webp é a arte; o SVG cobre quando ela falha. */
export function iconeAbate(short) {
  if (String(short).toUpperCase() === 'PRESA') return '<svg class="kf-ic" role="img" aria-label="Ataque de javaporco" viewBox="0 0 24 14" width="34" height="20"><path fill="currentColor" d="M2 2c0 7 3 11 8 10C5 10 5 6 6 3L2 2zm20 0c0 7-3 11-8 10 5-2 5-6 4-9l4-1z"/></svg>';
  const id = Object.entries(WEAPONS).find(([, weapon]) => weapon.short === short)?.[0];
  const arte = id ? `weapons/${id}` : String(short).toUpperCase() === 'FRAG' ? 'granadas/frag' : '';
  const fallback = iconeArma(short);
  if (!arte) return fallback;
  return `<span class="kf-weapon-2d"><i class="kf-weapon-mask" style="--weapon-mask:url('/img/${arte}.webp')"></i><span class="kf-fallback">${fallback}</span></span>`;
}

/* Um desenho por arma reconhecível e um por classe para o resto. A mira aponta para a direita. */
export function iconeArma(short) {
  const s = (short || '').toUpperCase();
  const F = 'fill="currentColor"';
  const I = {
    // AWP: coronha + corpo + scope alto + cano longo + mag
    awp: `<path ${F} d="M0 6l6-1v3.2L2 10.2H0z"/><rect ${F} x="6" y="4" width="8.5" height="3"/><rect ${F} x="14.5" y="4.6" width="9" height="1.3"/><rect ${F} x="8" y="1.7" width="6" height="1.9"/><rect ${F} x="9.6" y="3.6" width="1" height="0.8"/><rect ${F} x="9.4" y="7" width="2.2" height="3.2"/><rect ${F} x="6.4" y="7" width="1.5" height="2.8"/>`,
    // AK/AKM/M92: mag CURVA inconfundível + tubo de gás
    ak: `<path ${F} d="M0 5.6l6-0.6v3.4l-4.6 1.2-1.4-1z"/><rect ${F} x="6" y="4" width="9" height="2.8"/><rect ${F} x="15" y="4.4" width="8" height="1.2"/><rect ${F} x="15" y="3.3" width="5" height="0.9"/><path ${F} d="M9.2 6.8h3.2c0 2.2-0.9 3.6-2.8 4.4l-1.4-1.5c1.1-0.6 1.6-1.5 1.6-2.9z"/><rect ${F} x="6.6" y="6.8" width="1.5" height="2.8"/>`,
    // M4: carry handle + mag reta levemente inclinada + coronha reta
    m4: `<rect ${F} x="1" y="4.6" width="4.5" height="3.4"/><rect ${F} x="5.5" y="4.2" width="7" height="2.6"/><rect ${F} x="12.5" y="4.2" width="3.5" height="2.2"/><rect ${F} x="16" y="4.6" width="7" height="1.1"/><rect ${F} x="6.5" y="2.6" width="5" height="1.2"/><rect ${F} x="19.6" y="3.2" width="0.9" height="1.4"/><path ${F} d="M8.6 6.8h2.2l0.6 4-2 0.4z"/><rect ${F} x="6" y="6.8" width="1.4" height="3"/>`,
    // MP5: compacta, mag curva fina, coronha esquelética, focinho curto
    mp5: `<rect ${F} x="0.5" y="5" width="4.5" height="1.6"/><rect ${F} x="5" y="4" width="8.5" height="3"/><rect ${F} x="13.5" y="4.8" width="6.5" height="1.1"/><rect ${F} x="18.6" y="4.2" width="1.8" height="2"/><path ${F} d="M8.6 7h2.4c0 2-0.7 3.2-2.2 4l-1.2-1.3c0.9-0.5 1.3-1.3 1.3-2.7z"/><rect ${F} x="5.4" y="7" width="1.5" height="3"/>`,
    // P90: caixote bullpup arredondado com trilho em cima
    p90: `<path ${F} d="M3 5h13a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H3z"/><rect ${F} x="18" y="6" width="3" height="1.4"/><rect ${F} x="7" y="3.4" width="8" height="1.4"/><rect ${F} x="1.4" y="6" width="2" height="4"/><rect ${F} x="6" y="9" width="1.6" height="2.6"/>`,
    // UZI: corpo pequeno, mag LONGA saindo do grip
    uzi: `<rect ${F} x="2.5" y="5" width="3.5" height="1.1"/><rect ${F} x="6" y="4" width="9" height="3"/><rect ${F} x="15" y="4.8" width="5.5" height="1.2"/><rect ${F} x="9.6" y="7" width="2" height="5.6"/><rect ${F} x="12.8" y="7" width="1.4" height="2.2"/>`,
    // DEAGLE: pistola parruda, slide grosso
    deagle: `<rect ${F} x="7" y="3.4" width="12" height="2.8"/><rect ${F} x="19" y="4" width="2" height="1.6"/><rect ${F} x="7" y="6.2" width="8" height="1.4"/><path ${F} d="M8 7.6h3.6l-0.6 5.2H7.6z"/><rect ${F} x="6.4" y="3.8" width="1" height="1.2"/>`,
    // pistola comum (PT-38): slide fino
    pistol: `<rect ${F} x="8" y="4" width="10.5" height="2"/><rect ${F} x="18.5" y="4.4" width="1.6" height="1.2"/><rect ${F} x="8" y="6" width="7.5" height="1.2"/><path ${F} d="M8.6 7.2h3l-0.7 4.6H8.1z"/>`,
    // revólver .38: tambor redondo
    revolver: `<rect ${F} x="11" y="4.2" width="8.5" height="1.8"/><circle ${F} cx="9.6" cy="5.7" r="2.3"/><rect ${F} x="6" y="4.4" width="3" height="2.2"/><rect ${F} x="5.2" y="4" width="1.2" height="1"/><path ${F} d="M6.4 6.8h2.8l-1.4 4.6H5.4z"/>`,
    // faca: lâmina clip-point + guarda + cabo
    knife: `<path ${F} d="M5 5.2l14-1 2.5 0.8-2.5 1.4-14 0.2z"/><rect ${F} x="4.2" y="3.8" width="1" height="3.6"/><rect ${F} x="0.6" y="4.6" width="3.6" height="1.8"/>`,
    // escopeta M3: cano grosso + tubo + pump
    shotgun: `<path ${F} d="M0 5.4l3.5-0.4v3.4l-2.9 1.6z"/><rect ${F} x="3.5" y="4.4" width="5" height="3"/><rect ${F} x="8.5" y="4" width="14" height="1.8"/><rect ${F} x="8.5" y="6.1" width="11.5" height="1.1"/><rect ${F} x="12" y="5.6" width="4.5" height="2.2"/>`,
    // mosin/rem700: ferrolho — cano fino longo + bolt + coronha de madeira
    bolt: `<path ${F} d="M0 5.4l4-0.4v3l-3 2z"/><rect ${F} x="4" y="4.2" width="7" height="2.6"/><rect ${F} x="11" y="4.4" width="12" height="1.2"/><circle ${F} cx="10.6" cy="3.2" r="1"/><rect ${F} x="9.8" y="3.4" width="2" height="0.8"/><rect ${F} x="5" y="6.8" width="1.6" height="2.6"/>`,
    // DMR (SVD/G3SG1/SKS): longa + scope + mag fina
    dmr: `<path ${F} d="M0 5l6-0.4v3.8l-5.2 1z"/><rect ${F} x="6" y="4.2" width="7.5" height="2.6"/><rect ${F} x="13.5" y="4.4" width="9.5" height="1.1"/><rect ${F} x="7" y="2.2" width="5.5" height="1.6"/><rect ${F} x="9" y="6.8" width="1.8" height="3.4"/><rect ${F} x="6.4" y="6.8" width="1.4" height="2.6"/>`,
    // LMG: corpo + caixa de munição embaixo
    lmg: `<rect ${F} x="1" y="4.8" width="4" height="3"/><rect ${F} x="5" y="4" width="9" height="3.2"/><rect ${F} x="14" y="4.6" width="9" height="1.4"/><rect ${F} x="7.5" y="7.2" width="4" height="4.4"/>`,
    // bullpup (TAVOR/FAMAS): mag ATRÁS do grip
    bullpup: `<rect ${F} x="2" y="4.8" width="3" height="3.2"/><rect ${F} x="5" y="4.2" width="11" height="3"/><rect ${F} x="16" y="4.8" width="7" height="1.1"/><rect ${F} x="10.5" y="7.2" width="2.2" height="3.6"/><rect ${F} x="7" y="7.2" width="1.5" height="2.8"/>`,
    // granadas: a de mão é redonda com alça; a de fumaça é lata com faixa e baforada; a de luz é lata furada com raios
    frag: `<circle ${F} cx="11" cy="8.8" r="4.6"/><rect ${F} x="9.5" y="1.6" width="3" height="3"/><path ${F} d="M12.5 1.6l3.4 1.2 1 4.4-1.2.3-1-3.6-2.2-.8z"/>`,
    smoke: `<path ${F} fill-rule="evenodd" d="M7 3.6h6v10H7zM7 7.4h6v1.6H7z"/><rect ${F} x="8.4" y="1" width="3.2" height="2.2"/><circle ${F} cx="16.4" cy="4.6" r="1.7"/><circle ${F} cx="19.2" cy="3.4" r="2.2"/><circle ${F} cx="19" cy="6.2" r="1.6"/>`,
    flash: `<path ${F} fill-rule="evenodd" d="M9 3.6h6v10H9zM10.4 5.4h1.2v1.2h-1.2zM12.6 5.4h1.2v1.2h-1.2zM10.4 8h1.2v1.2h-1.2zM12.6 8h1.2v1.2h-1.2zM10.4 10.6h1.2v1.2h-1.2zM12.6 10.6h1.2v1.2h-1.2z"/><rect ${F} x="10.4" y="1" width="3.2" height="2.2"/><path ${F} d="M2.6 3l4 2-.5 1zM2 8h4.6v1.1H2zM21.4 3l-4 2 .5 1zM22 8h-4.6v1.1H22z"/>`,
    // fallback por classe
    sniper: `<path ${F} d="M0 5.4l4.5-0.4v3l-3.4 2z"/><rect ${F} x="4.5" y="4.2" width="8" height="2.6"/><rect ${F} x="12.5" y="4.5" width="10.5" height="1.2"/><rect ${F} x="6.5" y="2" width="5.5" height="1.7"/><rect ${F} x="7.4" y="6.8" width="1.8" height="3"/><rect ${F} x="5" y="6.8" width="1.4" height="2.6"/>`,
    rifle: `<path ${F} d="M0 5.6l5.5-0.6v3.4l-4.2 1.2-1.3-1z"/><rect ${F} x="5.5" y="4.2" width="9" height="2.6"/><rect ${F} x="14.5" y="4.5" width="8.5" height="1.2"/><rect ${F} x="8.4" y="6.8" width="2" height="3.6"/><rect ${F} x="6" y="6.8" width="1.5" height="2.8"/>`,
  };
  // ordem importa: os mais específicos primeiro
  const key = s === 'AWP' ? 'awp'
    : /^(AK|AKM|M92)$/.test(s) ? 'ak'
    : s === 'M4' ? 'm4'
    : s === 'MP5' ? 'mp5'
    : s === 'P90' ? 'p90'
    : s === 'UZI' ? 'uzi'
    : s === 'DE' ? 'deagle'
    : s === 'PT-38' ? 'pistol'
    : s === '.38' ? 'revolver'
    : /FACA|KNIFE/.test(s) ? 'knife'
    : /M3|SHOT/.test(s) ? 'shotgun'
    : /MOSIN|REM/.test(s) ? 'bolt'
    : /SVD|G3SG1|SKS/.test(s) ? 'dmr'
    : s === 'LMG' ? 'lmg'
    : /TAVOR|FAMAS/.test(s) ? 'bullpup'
    : /^(SMOKE|FLASH)$/.test(s) ? s.toLowerCase()
    : /FRAG|NADE|GRANADA/.test(s) ? 'frag'
    : /M400|SNIPER/.test(s) ? 'sniper'
    : /DE|PT|\.38|PIST/.test(s) ? 'pistol'
    : 'rifle';
  return `<svg class="kf-ic" viewBox="0 0 24 14" width="34" height="20">${I[key]}</svg>`;
}
