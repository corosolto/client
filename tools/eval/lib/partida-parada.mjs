/* Para a partida com a arma no lugar. O jogo só posiciona a arma no quadro seguinte à chegada do arquivo:
   parada antes disso, a régua media uma tela sem arma. Roda na página, então não usa nada de fora. */
export function paraComArmaNaMao(alvo) {
  const g = alvo || window.__game; if (g?.__parada) return g.__parada.falta === 0;
  if (g?.state !== 'live') return false;
  const a = g.vm?.authored, e = a?.entry();
  if (a && (e ? a.state() !== 'idle' || e.drawTime < e.drawDuration : a.pending.size > 0)) return false;
  const p = g.__parada = { falta: 2 }, anda = g.update; g.update = function (...x) { if (p.falta > 0) { p.falta--; return anda.apply(this, x); } };
  return false;
}
