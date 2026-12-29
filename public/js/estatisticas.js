/* Estatística local da partida solo, com ou sem site. XP e nível saem dela. */
const STATS_KEY = 'awpbr_stats';

export function loadStats() {
  return Object.assign({ matches: 0, wins: 0, kills: 0, deaths: 0, headshots: 0, bestStreak: 0 },
    JSON.parse(localStorage.getItem(STATS_KEY) || '{}'));
}
// 2.000 XP por nível: kill 100 · headshot 25 · vitória 500 · partida 50.
export function playerXp(st) { return st.kills * 100 + st.headshots * 25 + st.wins * 500 + st.matches * 50; }
const nivel = (st) => Math.floor(playerXp(st) / 2000) + 1;

/* Soma a partida e devolve o nível novo quando ele sobe. */
export function somaPartida(s) {
  const st = loadStats(), antes = nivel(st);
  st.matches++; if (s.won) st.wins++;
  st.kills += s.kills; st.deaths += s.deaths; st.headshots += s.headshots;
  st.playSeconds = (st.playSeconds || 0) + (s.seconds || 0);
  st.rounds = (st.rounds || 0) + s.roundsP + s.roundsB;
  st.bestStreak = Math.max(st.bestStreak, s.bestStreak);
  localStorage.setItem(STATS_KEY, JSON.stringify(st));
  return nivel(st) > antes ? nivel(st) : 0;
}
