/* Invasão do Morro: fio, varal, antena, ferragem de espera, ar-condicionado, medidor e cano, com as peças do kit favela.
   A peça só entra onde a planta tem parede ou laje para ela; `eval:invasao_morro` (M18 e M19) confere apoio e altura livre. */
import { Fiacao, Fundicao } from './kit_favela_topo.js';
import { varal } from './kit_favela_varal.js';
import { VARAIS } from './map_invasao_morro_planta.js';
import { TRACADOS } from './map_invasao_morro_jogo.js';

const ALTO_DO_PAU = 1.62, ABA = 0.3, CORPO = 0x8f8c84, VISOR = 0x23282b;

const PASSOS = Object.values(TRACADOS).flatMap((l) => l.slice(1).flatMap(([x, y], i) => [0, 0.25, 0.5, 0.75].map((k) => [l[i][0] + (x - l[i][0]) * k, l[i][1] + (y - l[i][1]) * k])));
/* Fica com `n` pontos, dos mais perto de uma subida para os mais longe, com `longe` metros entre um e outro. */
function espalha(lista, n, longe) {
  const da = new Map(lista.map((q) => [q, Math.min(...PASSOS.map(([x, y]) => Math.hypot(q.x - x, q.y - y)))])), ficam = [];
  for (const q of [...lista].sort((a, b) => da.get(a) - da.get(b))) if (ficam.length < n && ficam.every((f) => Math.hypot(f.x - q.x, f.y - q.y) > longe)) ficam.push(q);
  return ficam;
}

/* Dois relógios de luz lado a lado, com o cano que desce da rede. */
function medidor(F, [x, y, z], nx, nz) {
  const ry = F.face(nx, nz), em = (u, f) => [x + nz * u + nx * f, z - nx * u + nz * f]; F.registra('medidor', x, y, z, 0.36, [[x, y + 0.18, z]]);
  for (const u of [-0.15, 0.15]) { const [a, b] = em(u, 0.055), [c, d] = em(u, 0.115); F.tinta(CORPO, F.varia(0.2)).caixa(a, y, b, 0.25, 0.36, 0.11, ry); F.tinta(VISOR).caixa(c, y + 0.17, d, 0.14, 0.12, 0.012, ry); }
  F.tinta(CORPO, 0.6).torno([[0.022, 0], [0.022, 1.1]], 5, F.em(x + nx * 0.03, y + 0.34, z + nz * 0.03));
}

/* `vagas`: pontos de parede que `ergueMorro` deixou livres; `lajes`: tampos de casa sem telha, com os cantos. */
export function miudezas(t, { vagas, lajes, topos, ligados }) {
  const F = new Fundicao(812), fios = new Fiacao(815), chega = ([x, y, z], d) => t.ponto(x + d, y, z);
  for (const [i, j] of ligados) for (const d of [-0.4, 0, 0.4]) { const a = chega(topos[i], d), b = chega(topos[j], d); fios.fio(a, b, 0.03 * Math.hypot(a[0] - b[0], a[2] - b[2]) * (1 + 0.3 * Math.abs(d)), 0.012, 0.02); }

  for (const v of espalha(vagas.ar, 9, 10)) F.arCondicionado(...v.p, v.nx, v.nz);
  for (const v of espalha(vagas.porta, 9, 10)) medidor(F, v.p, v.nx, v.nz);
  for (const v of espalha(vagas.quina, 5, 16)) F.cano(v.p[0], v.p[1], v.topo, v.p[2], v.nx, v.nz);

  espalha(lajes, 10, 8).forEach((l, k) => {
    const canto = (i, e) => t.ponto(l.x + (l.cantos[i][0] - l.x) * e, l.y + (l.cantos[i][1] - l.y) * e, l.z);
    if (k === 1) varal(F, fios, canto(0, 0.74), canto(1, 0.74), { alto: ALTO_DO_PAU, leve: true });
    else if (k % 4 === 3) F.parabolica(...canto(2, 0.7), k); else F.antena(...canto(2, 0.7), 1.7 + 0.3 * (k % 3));
    F.ferragem(...t.ponto(...l.tocos[3 - (k % 2) * 3]), 0.7);
  });
  /* De parede a parede: o pau do kit vira a mão de ferro que segura a corda. */
  for (const [, x0, y0, x1, y1, z] of VARAIS) varal(F, fios, t.ponto(x0, y0, z - ABA), t.ponto(x1, y1, z - ABA), { alto: ABA, leve: true });
  return [F.malha('invasao-miudos'), fios.malha('invasao-fios')];
}
