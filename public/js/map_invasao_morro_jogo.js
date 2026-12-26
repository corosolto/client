/* Invasão do Morro: o que muda a partida (nascer, bandeira, rota, arma). Tudo na planta reta de map_invasao_morro_planta.js. */
import { LAJE, noTerreno } from './map_invasao_morro_planta.js';

const ponto = (x, y) => { const [X, Z] = noTerreno(x, y); return { x: X, z: Z }; };
/* `olha` é o ponto para onde a vaga abre; `yaw` 0 mira -Z. `rota` é a subida que o robô prefere saindo dali. */
const vaga = (x, y, rota, olha) => { const p = ponto(x, y), q = ponto(...olha); return Object.freeze({ ...p, yaw: Math.atan2(p.x - q.x, p.z - q.z), rota }); };

/* Uma lista de vagas por lado: outro time entra como mais uma chave. */
const NA_RUA = [27.2, -43], NO_BECO = [-22, -43.3], RUA_ALTA = [-27.5, 43.5], BECO_ALTO = [22, 43.5];
export const NASCIMENTOS = Object.freeze({
  E: [[-2.5, 'escadaria', NA_RUA], [-7, 'becos', NO_BECO], [5.5, 'rua', NA_RUA], [2, 'escadaria', NA_RUA]].map(([x, rota, olha]) => vaga(x, -57.8, rota, olha)),
  B: [[2.5, 'escadaria', BECO_ALTO], [7.5, 'becos', RUA_ALTA], [-7.5, 'rua', BECO_ALTO], [-2.5, 'escadaria', RUA_ALTA]].map(([x, rota, olha]) => vaga(x, 58.2, rota, olha)),
});
export const BANDEIRAS = Object.freeze([
  ['BAR', -19.5, -29.5], ['MOTO', 15.2, -27.5], ['QUADRA', 7.5, -4.7], ['LAJE', -15.2, 26], ['CAIXA', 19.5, 29.5],
].map(([id, x, y]) => Object.freeze({ id, label: id, ...ponto(x, y) })));

/* [x, y] ou [x, y, z] onde há dois pisos no mesmo ponto. Da polícia para o morro, com 0,5 m de folga (malha-fina.mjs). */
export const TRACADOS = Object.freeze({
  escadaria: [[0, -56], [-6.8, -51.8], [-6.4, -46.3], [-2.9, -42.3], [-0.2, -33.7], [2.2, -31.6], [2.9, -8.8], [2.1, -8], [-4.9, -0.4], [-3.7, 8.6], [-3, 18.4], [-1.9, 21.4], [-1.8, 32.8], [1.1, 35.7], [6.3, 50.1], [7.2, 51.3], [7, 52.9], [5.5, 55], [0, 60.2]],
  rua: [[0, -56], [18.6, -43.6], [24.7, -42.8], [27.2, -11], [25.8, -5.1], [18.8, 0.4, 8.1], [11.1, 4.6], [5.5, 4.5], [-22.7, 6.2], [-24.5, 8.3], [-27.3, 44.4], [-20.9, 49.7], [-7.4, 53.3], [-5.5, 55], [0, 60.2]],
  becos: [[0, -56], [-6.8, -51.8], [-12.6, -44.3], [-21.3, -42.7], [-21.8, -35.4], [-23.9, -12.5], [-22.8, -11.4], [-22, -11.4], [-20.3, -13.2], [-7.7, -15.3, 11.8], [-6.4, -16.3, 11.8], [12.2, -14.1, 11.8], [17.1, -15.3, 11.8], [17.8, -14, 11.8], [17.8, -1.6, 11.8], [18.9, 10.4, 11.8], [21, 13.3, 11.8], [22.1, 41.8], [21, 42.9], [16.3, 45.5], [14.5, 47.9], [7.4, 53.3], [5.5, 55], [0, 60.2]],
});
/* Passagens de uma rota para outra e chegada às bandeiras: só ajudam a malha dos robôs. */
const RAMAIS = [
  [[-22.2, -43], [1.2, -47.1], [24, -46.1], [27, -43]],
  [[-21.8, -33.8], [-19.5, -29.5], [-13.8, -27.8], [-9.4, -27.9], [-5.4, -32], [2.2, -32]],
  [[2.2, -32], [13.8, -29.3], [18.5, -26.4], [18.8, -22.4], [25.9, -21.5], [27.4, -19.8]],
  [[-23.7, -10.9], [-18.4, -7.7], [-18, -7.4], [6.6, -5.2], [15.4, 1.9], [17.2, 3.9, 8.6]],
  [[13.6, 11.1], [13.9, 17.5], [16, 16.7], [16.3, 12.7], [18.8, 12]],
  [[-27.5, 20.4], [-16.8, 22.5], [-15.2, 26], [-11, 30.3], [-7.4, 30.3], [-6.6, 29.4], [-4.3, 21.1]],
  [[-1.8, 32], [5.8, 31.8], [9.4, 28], [19.4, 27.2], [21.2, 22.1]],
  [[-27.5, 42.8], [-23.5, 47.9], [-20.5, 49.7], [-14.2, 49.4], [5.5, 45.8], [9.7, 48], [14.5, 47.9], [16.7, 45.1], [22.2, 43]],
];
const noJogo = (l) => l.map(([x, y, z]) => { const p = noTerreno(x, y); return z === undefined ? p : [...p, z]; });
export const ROTAS = Object.freeze(Object.fromEntries(Object.entries(TRACADOS).map(([id, l]) => [id, noJogo(l)])));
export const TRILHAS = Object.freeze([...Object.values(ROTAS), ...RAMAIS.map(noJogo)]);

/* Sem isto quase todo robô sobe pela escadaria. Na base manda a vaga; no trecho comum, a posição do nó; fora das rotas, a
   mais perto, porque vizinhos puxando para lados opostos prendem o robô no vaivém. */
const SUBIDAS = Object.keys(TRACADOS), PERTO = 3, CUSTO = 2.2, DA_VAGA = 5;
const ateTraco = ([ax, az], [bx, bz], n) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((n.x - ax) * dx + (n.z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(n.x - ax - dx * t, n.z - az - dz * t); };
export function repartePorRota(nodes) {
  const longe = nodes.map((n) => SUBIDAS.map((id) => Math.min(...ROTAS[id].slice(1).map((b, i) => ateTraco(ROTAS[id][i], b, n) + ((b[2] === LAJE) !== (Math.abs(n.y - LAJE) < 0.2) ? 8 : 0))))), vagas = Object.values(NASCIMENTOS).flat();
  const mascara = longe.map((l) => l.reduce((m, d, k) => (d < PERTO ? m | 1 << k : m), 0));
  const quer = nodes.map((n, i) => {
    const v = vagas.map((q) => [Math.hypot(n.x - q.x, n.z - q.z), q]).sort((a, b) => a[0] - b[0])[0]; if (v[0] < DA_VAGA) return 1 << SUBIDAS.indexOf(v[1].rota);
    const l = [1, 2, 4].filter((b) => mascara[i] & b); return l.length ? l[Math.abs(Math.round(n.x * 3 + n.z * 7)) % l.length] : 1 << longe[i].indexOf(Math.min(...longe[i]));
  });
  return (j, de) => (!mascara[j] || mascara[j] & quer[de] ? 1 : CUSTO);
}

/* [rota, arma, x, y, z?] */
export const ARMAS = Object.freeze([
  ['escadaria', 'm4', -6.2, -46.6], ['escadaria', 'shotgun', -7.2, -28], ['escadaria', 'ak', 4.8, -25.4], ['escadaria', 'deagle', -0.6, -8.6], ['escadaria', 'mp5', -11, 2.2], ['escadaria', 'famas', -5.6, 23.2], ['escadaria', 'uzi', 6.6, 26.6], ['escadaria', 'scar', 3.2, 45.6],
  ['rua', 'awp', 23.6, -47.6], ['rua', 'ak', 22, -25.2], ['rua', 'md97', 25.4, -10.8], ['rua', 'lmg', 11, 6.4], ['rua', 'm4', -12.8, 2.4], ['rua', 'svd', -23.4, 21.4], ['rua', 'shotgun', -25.2, 29.6], ['rua', 'carbine', -29, 47.6],
  ['becos', 'mosin', -24.4, -48.6], ['becos', 'revolver38', -21.6, -27.6], ['becos', 'p90', -20.2, -7.8], ['becos', 'm92', -9, -15.6, 11.8], ['becos', 'sks', 13, -13.4, 11.8], ['becos', 'pistol', 17.6, 15.2, 11.8], ['becos', 'mp5', 21.2, 24.4], ['becos', 'awp', 22.4, 47.4],
].map(([rota, arma, x, y, z]) => Object.freeze({ rota, arma, ...ponto(x, y), y: z })));
