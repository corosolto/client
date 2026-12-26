/* Roteiro da recarga do fuzil em 3ª pessoa, no relógio da referência (3,3 s). O jogo (porte3p.js) e o gerador
   do clipe (tools/build-porte-pack.mjs) leem daqui, para a mão do clipe e o pente do jogo andarem juntos. Sem three. */
export const BATIDAS = Object.freeze({ total: 3.3, larga: 0.62, agarra: 0.96, sai: 1.292, cai: 1.31, fora: 1.6, bolso: 1.95, sobe: 2.52, encaixa: 2.75, solta: 2.86, volta: 3.16 });
export const PUXAO_M = 0.13;   // quanto o pente anda no eixo dele até ficar livre do poço

const rampa = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/* Mão esquerda no instante `r`: `pente` 0 = guarda-mão, 1 = pente; `puxa` em metros no eixo do pente;
   `solto` 1 = fora da arma, no bolso; `vazia` = a arma está sem pente; `naMao` = há um pente na mão (o velho até `cai`, o novo
   desde o bolso); `aberta` 1 = mão aberta depois de largar o velho; `dentro` 1 = o novo ainda está enfiado no bolso. */
export function maoNaRecarga(r, o = {}, B = BATIDAS, puxao = PUXAO_M) {
  const ida = r < B.bolso;
  o.pente = ida ? rampa(r, B.larga, B.agarra) : 1 - rampa(r, B.solta, B.volta);
  o.puxa = puxao * (ida ? rampa(r, B.sai, B.fora) : 1 - rampa(r, B.sobe, B.encaixa));
  o.solto = ida ? rampa(r, B.fora - 0.08, B.bolso) : 1 - rampa(r, B.bolso + 0.1, B.sobe + 0.04);
  o.vazia = r >= B.sai && r < B.encaixa;
  o.naMao = o.vazia && (r < B.cai || r >= B.bolso);
  o.aberta = rampa(r, B.cai - 0.03, B.cai + 0.08) * (1 - rampa(r, B.bolso - 0.2, B.bolso));
  o.dentro = r < B.bolso ? 0 : 1 - rampa(r, B.bolso, B.bolso + 0.25);
  return o;
}
/* Pega do pente por arma, no espaço dela (metros, cano +Z): caixa da malha dele, meio da palma, eixo de saída e
   para onde apontam os dedos e o lado do mínimo (o polegar fica para o receptor). */
export const PEGA_PENTE = Object.freeze({ ak: { caixa: [0.04, 0.195, 0.035], palma: [0.0451, -0.0295, 0.1505], eixo: [0, -0.88, 0.475], dedos: [-0.944, 0.207, -0.256], minimo: [-0.311, -0.819, 0.483] } });
/* Quanto o quadril baixa na recarga parada, em cm: [instante, cm]. O joelho dobra e o corpo pesa quando o pente sai e quando encaixa. */
const PESO = [[0, 1.3], [1.24, 1.3], [1.38, 1.9], [1.62, 1.3], [2.7, 1.3], [2.8, 2], [3.05, 1.3], [3.3, 1.3]];
export function pesoNaRecarga(r) {
  let i = 1; while (i < PESO.length - 1 && PESO[i][0] < r) i++;
  const [a, b] = [PESO[i - 1], PESO[i]]; return a[1] + (b[1] - a[1]) * rampa(r, a[0], b[0]);
}
/* Olhar durante a recarga, em graus a partir do rosto nivelado: [instante, altura, lado]. A cabeça desce para o pente e volta para a frente. */
const OLHAR = [[0, 0, 0], [0.45, -18, 12], [1.5, -20, 14], [1.95, -24, 18], [2.75, -20, 12], [3.1, -4, 2], [3.3, 0, 0]];
export function olharNaRecarga(r) {
  let i = 1; while (i < OLHAR.length - 1 && OLHAR[i][0] < r) i++;
  const [a, b] = [OLHAR[i - 1], OLHAR[i]], k = rampa(r, a[0], b[0]);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
