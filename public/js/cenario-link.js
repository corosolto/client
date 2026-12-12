import { cenarioDaUrl } from './cenarios.js';

// o link de cenário fica só com `?cenario=`: parâmetro de ajuste (`botfair`, `pace`...) não muda a cena
// roda antes dos módulos do jogo: main.js importa este arquivo primeiro
export function limparLinkDoCenario(loc = globalThis.location, hist = globalThis.history) {
  const params = new URLSearchParams(loc?.search || '');
  if (!cenarioDaUrl(params) || typeof hist?.replaceState !== 'function') return false;
  const limpo = `?cenario=${encodeURIComponent(params.get('cenario'))}`;
  if (loc.search === limpo) return false;
  hist.replaceState(hist.state, '', `${loc.pathname || '/'}${limpo}${loc.hash || ''}`);
  return true;
}

limparLinkDoCenario();
