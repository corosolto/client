/* Roteiro da recarga do fuzil em 3ª pessoa, no relógio da referência (3,3 s). O jogo (porte3p.js) e o gerador
   do clipe (tools/build-porte-pack.mjs) leem daqui, para a mão do clipe e o pente do jogo andarem juntos. Sem three. */
export const BATIDAS = Object.freeze({ total: 3.3, larga: 0.4, agarra: 1.0, sai: 1.292, fora: 1.56, bolso: 1.95, sobe: 2.52, encaixa: 2.75, solta: 2.84, volta: 3.292 });
export const PUXAO_M = 0.13;   // quanto o pente anda no eixo dele até ficar livre do poço

const rampa = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/* Mão esquerda no instante `r`: `pente` 0 = guarda-mão, 1 = pente; `puxa` em metros no eixo do pente;
   `solto` 1 = fora da arma, no bolso; `naMao` = o pente está na mão, não na arma. */
export function maoNaRecarga(r, o = {}) {
  const B = BATIDAS, ida = r < B.bolso;
  o.pente = ida ? rampa(r, B.larga, B.agarra) : 1 - rampa(r, B.solta, B.volta);
  o.puxa = PUXAO_M * (ida ? rampa(r, B.sai, B.fora) : 1 - rampa(r, B.sobe, B.encaixa));
  o.solto = ida ? rampa(r, B.fora - 0.08, B.bolso) : 1 - rampa(r, B.bolso + 0.1, B.sobe + 0.04);
  o.naMao = r >= B.sai && r < B.encaixa;
  return o;
}
/* Pega do pente por arma, no espaço dela (metros, cano +Z): caixa da malha dele, meio da palma, eixo de saída e
   para onde apontam os dedos e o lado do mínimo (o polegar fica para o receptor). */
export const PEGA_PENTE = Object.freeze({ ak: { caixa: [0.04, 0.195, 0.035], palma: [0.0331, -0.0713, 0.203], eixo: [0, -0.88, 0.475], dedos: [-0.83, 0.41, 0.36], minimo: [-0.25, -0.87, 0.41] } });
/* Olhar durante a recarga, em graus a partir do rosto nivelado: [instante, altura, lado]. A cabeça desce para o pente e volta para a frente. */
const OLHAR = [[0, 0, 0], [0.5, -8, 10], [1.5, -10, 12], [2.0, -14, 14], [2.75, -10, 10], [3.15, 0, 0], [3.3, 0, 0]];
export function olharNaRecarga(r) {
  let i = 1; while (i < OLHAR.length - 1 && OLHAR[i][0] < r) i++;
  const [a, b] = [OLHAR[i - 1], OLHAR[i]], k = rampa(r, a[0], b[0]);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
