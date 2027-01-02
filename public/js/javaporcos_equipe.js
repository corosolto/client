/* `busca` é a query da página, passada por quem monta a partida (main.js): ?boarsteer=0 desliga a direção fluida (A/B do dono). */
export function equipeJavaporcos(settings, busca = '') {
  const raw = Number(settings.javaporcos?.defensores ?? (1 + (settings.allyBots || 0)));
  const total = Math.max(4, Math.min(8, Number.isFinite(raw) ? Math.round(raw) : 4));
  const tres = settings.javaporcos?.times === 3;
  const aliados = tres ? Math.ceil(total / 2) : total;
  return {...settings, allyBots: aliados - 1, enemyBots: tres ? total - aliados : 0,
    javaporcos: {...settings.javaporcos, defensores: total, direcaoFluida: new URLSearchParams(busca).get('boarsteer') !== '0'}};
}
