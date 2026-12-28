/* Kit favela, corda de rua: varal de uma parede à outra e cordão de lâmpada entre dois mastros de laje.
   Recebe as ferramentas de `montaPecas` (`extra`), então toda ponta já nasce presa em malha visível. */
import * as THREE from 'three';
import { ALTURA_LIVRE } from './kit_favela_leitura.js';
import { varal } from './kit_favela_varal.js';

const TINTAS = [0xffe9c2, 0xffd9a0, 0xe9f0ff, 0xffd2b8, 0xf2ffdf];

/* `locais`: [x, z, rumo x, rumo z] no meio da viela. Procura as duas paredes na altura em que a roupa ainda deixa passar por baixo. */
export function varaisDeRua({ F, fios, S, leve }, locais, { chao = 0, larga = 5 } = {}) {
  let feitos = 0;
  for (const [x, z, dx, dz] of locais) for (const [alto, desvio] of [3.9, 3.6, 3.35, 3.15].flatMap((h) => [0, 0.8, -0.8, 1.6, -1.6].map((d) => [h, d]))) {
    const p = [x + dz * desvio, chao + alto, z + dx * desvio], a = S.bate(p, [dx, 0, dz], larga), b = S.bate(p, [-dx, 0, -dz], larga); if (!a || !b) continue;
    const L = Math.hypot(a[0] - b[0], a[2] - b[2]), sobra = alto - 0.055 * L - ALTURA_LIVRE - 0.08; if (L < 2 || L > larga * 1.5 || sobra < 0.42 || !S.livre(a, b)) continue;
    varal(F, fios, F.gancho(...a, -dx, -dz), F.gancho(...b, dx, dz), { leve, paus: false, maior: sobra }); feitos++; break;
  }
  return feitos;
}

/* `cordoes`: [[x, z], [x, z]] sobre laje. O mastro sobe até `alto` metros do chão, ou 90 cm acima da laje mais alta que isso; sem laje no ponto, procura a mais perto. A corda leva uma lâmpada a cada passo. */
export function cordoesDeLuz({ F, fios, S, leve }, cordoes, { alto = 6.6, barriga = 1.1, passo = 1.9 } = {}) {
  const lampadas = [], laje = ([x, z]) => { for (const d of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) { const y = S.cai(x, z + d, 14, 12); if (y !== null && y > 2.4) return [x, y, z + d, Math.max(0.9, alto - y)]; } return null; };
  for (const [p, q] of cordoes) {
    const A = laje(p), B = laje(q); if (!A || !B) continue; const a = F.mastro(...A), b = F.mastro(...B); fios.fio(a, b, barriga, 0.009, 0.03);
    const n = Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]) / passo);
    for (let k = 1; k < n; k++) { const t = k / n, y = a[1] + (b[1] - a[1]) * t - barriga * 4 * t * (1 - t), x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; F.tinta(0x2a2722).torno([[0.012, -0.03], [0.03, -0.10], [0.03, -0.02], [0, 0]], 6, F.em(x, y, z)); lampadas.push([x, y - 0.19, z]); }
  }
  if (!lampadas.length) return [];
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, leve ? 6 : 10, leve ? 5 : 8), new THREE.MeshBasicMaterial({ name: 'kf-lampada', color: 0xffffff }), lampadas.length), pose = new THREE.Matrix4(), cor = new THREE.Color();
  lampadas.forEach((p, k) => { m.setMatrixAt(k, pose.makeScale(1, 1.25, 1).setPosition(...p)); m.setColorAt(k, cor.setHex(TINTAS[k % TINTAS.length])); });
  m.name = 'KF_LAMPADAS'; m.userData.nonSolidSurface = m.userData.kfEnfeite = true; return [m];
}
