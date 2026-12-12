import { buscaLimpaDoCenario } from './cenarios.js';

// o link de cenário fica só com `?cenario=` e `jogo=1`: parâmetro de ajuste (`botfair`, `pace`...) não muda a cena
// roda antes dos módulos do jogo: main.js importa este arquivo primeiro
export function limparLinkDoCenario(loc = globalThis.location, hist = globalThis.history) {
  const limpo = buscaLimpaDoCenario(loc?.search || '');
  if (!limpo || typeof hist?.replaceState !== 'function' || loc.search === limpo) return false;
  hist.replaceState(hist.state, '', `${loc.pathname || '/'}${limpo}${loc.hash || ''}`);
  return true;
}

limparLinkDoCenario();
