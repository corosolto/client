/* Pegadas e roteiro da pistola, da faca e da granada em 3ª pessoa. O jogo (porte-curto.js, porte-granada.js) e o gerador
   dos clipes (tools/build-porte-curto-pack.mjs) leem daqui. Sem three. */
/* Punho e giro da mão no espaço da arma (cm, cano ou lâmina +Z, +X à esquerda do corpo), medidos na malha do mandrake. */
export const PEGAS = Object.freeze({
  pistol: { direita: { punho: [-0.47, 0.6, -10.75], giro: [0.41, 0.41, 0.58, 0.58] }, apoio: { punho: [8.74, -0.63, -3.88], giro: [0.68, -0.54, -0.45, 0.18] },
    pente: { punho: [11.3, -11.4, -1.2], giro: [0.7, -0.7, -0.12, -0.06], eixo: [0, -0.966, -0.26], caixa: [-0.065, 0.036, 0.03, -0.05] } },
  knife: { direita: { punho: [-2.26, 8.13, -1.24], giro: [0.7071, 0, 0.7071, 0] } },
  granada: { direita: { punho: [-3.52, 0.9, -8.13], giro: [0.5, 0.5, 0.5, 0.5] } },
});
/* Recarga da pistola no relógio do clipe (1,6 s, a da pistola no jogo): os mesmos marcos de BATIDAS do fuzil. */
export const BATIDAS_CURTA = Object.freeze({ total: 1.6, larga: 0.12, agarra: 0.32, sai: 0.36, cai: 0.52, fora: 0.5, bolso: 0.74, sobe: 1.08, encaixa: 1.24, solta: 1.3, volta: 1.5 });
/* O pente tem 15 cm; o golpe dura o mesmo que a facada que ele substitui; a granada sai na fração `releaseAt` de authoredvm.js. */
export const PUXAO_CURTO_M = 0.15;
export const GOLPE_S = 0.65;
export const ARREMESSO = Object.freeze({ total: 1.05, solta: 0.58 });
/* Só no corpo de quem joga: [RightArm, RightForeArm] em graus nos eixos do corpo, para a arma sair de trás das costas (PC5). */
export const PROPRIO = { pistol: { baixo: [[-4, -7, 0], [-43, -9, -36]], mira: [[-20, 1, -30], [38, -9, 12]], recarga: [[-10, -36, 7], [-1, -2, -29]] }, knife: { baixo: [[4, -27, -14], [2, 13, -3]], golpe: [[0, -65, 0], [0, 0, 0]] }, granada: { baixo: [[-8, -10, 17], [-4, -12, 13]], corre: [[-6, 3, -4], [6, 5, -12]] } };
export const COICE = Object.freeze({ graus: 9, volta: 0.16 });   // quanto o tiro ergue a pistola e em quantos segundos ela volta
/* Rosto em graus a partir do nivelado: altura, e na recarga também o lado. Quem baixa para ver o pente é a cabeça. */
export const ROSTO = Object.freeze({ baixo: -4, mira: -2, granada: -6 });
const OLHAR = [[0, ROSTO.baixo, 0], [0.26, -12, 8], [0.5, -15, 10], [0.74, -18, 12], [1.12, -14, 9], [1.32, -12, 8], [1.6, ROSTO.baixo, 0]];
export function rostoNaRecarga(r) {
  let i = 1; while (i < OLHAR.length - 1 && OLHAR[i][0] < r) i++;
  const [a, b] = [OLHAR[i - 1], OLHAR[i]], x = Math.max(0, Math.min(1, (r - a[0]) / (b[0] - a[0]))), k = x * x * (3 - 2 * x);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
