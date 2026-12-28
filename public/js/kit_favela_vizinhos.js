/* Kit favela, vizinhos: a primeira fila de casas do lado de fora da arena e o muro que fecha a beira dela.
   É cenário: não tem corpo e fica além do limite do jogador. As lajes daqui também recebem caixa d'água e antena de `montaPecas`. */
import * as THREE from 'three';
import { medeCaixa, sorteio } from './kit_favela_base.js';
import { paredeDoKit } from './kit_favela_paredes.js';
import { aberturaDoKit } from './kit_favela_aberturas.js';

const CORES = [0x9a8a6c, 0x858c7a, 0x8f684e, 0x78858a, 0x96907f], ANDAR = 2.85;

/* `lados`: um por beira, { x, z, dx, dz, comprido, muro }. (x, z) é o meio da beira e (dx, dz) aponta para fora. `rua` é a folga até a fila. */
export function vizinhosDoKit({ planta, lados, rua = 5.5, filas = 2, chao = -0.13, semente = 41 }) {
  const r = sorteio(semente), casas = [], muros = [], vaos = [], telhas = [], grupo = new THREE.Group(); grupo.name = 'KF_VIZINHOS';
  for (const { x, z, dx, dz, comprido, muro = true } of lados) {
    const ux = -dz, uz = dx, em = (u, f) => [x + ux * u + dx * f, z + uz * u + dz * f], deitada = Math.abs(dx) > 0.5, caixa = (u, f, y, l, h, p) => { const [cx, cz] = em(u, f); return { x: cx, y: y + h / 2, z: cz, w: deitada ? p : l, h, d: deitada ? l : p }; };
    if (muro) for (let u = -comprido / 2; u < comprido / 2;) { const l = Math.min(comprido / 2 - u, 5 + 5 * r()); muros.push(caixa(u + l / 2, 0.12, chao, l - 0.02, 1.4 + 0.3 * r(), 0.16)); u += l; }
    for (let fila = 0; fila < filas; fila++) for (let u = -comprido / 2 - 6; u < comprido / 2 + 6;) {
      const l = 4.2 + 3.4 * r(), p = 5 + 2 * r(), f = rua + fila * 7.6 + p / 2 + 0.5 * r(), andares = r() < (fila ? 0.5 : 0.12) ? 2 : 1, h = ANDAR * andares + 0.25 + 0.5 * r(), c = caixa(u + l / 2, f, chao, l, h, p); casas.push({ ...c, tipo: r() < 0.8 ? 'tijolo' : 'reboco', cor: CORES[Math.floor(r() * CORES.length)] });
      if (r() < 0.6) telhas.push({ ...c, y: chao + h + 0.05, h: 0.1, w: c.w + 0.5, d: c.d + 0.5 });
      if (!fila) for (let a = 0; a < andares; a++) for (const q of l > 5.4 ? [-0.27, 0.27] : [0]) if (r() < 0.8) vaos.push(caixa(u + l / 2 + q * l, f - p / 2, chao + a * ANDAR + 1.05, 0.9 + 0.5 * r(), 1.05, 0.08));
      u += l + (r() < 0.2 ? 1.4 : 0.05);
    }
  }
  const lote = (nome, lista, material) => { if (!lista.length) return; const m = new THREE.InstancedMesh(medeCaixa(new THREE.BoxGeometry(1, 1, 1)), material, lista.length), pose = new THREE.Matrix4(), cor = new THREE.Color(); lista.forEach((c, k) => { m.setMatrixAt(k, pose.makeScale(c.w, c.h, c.d).setPosition(c.x, c.y, c.z)); if (c.cor) m.setColorAt(k, cor.setHex(c.tipo === 'reboco' ? c.cor : 0xffffff)); }); m.name = nome; m.userData.nonSolidSurface = true; m.castShadow = false; m.receiveShadow = true; grupo.add(m); };
  for (const tipo of ['tijolo', 'reboco']) lote(`KF_VIZINHO_${tipo.toUpperCase()}`, casas.filter((c) => c.tipo === tipo), paredeDoKit(tipo, { cor: 0xffffff, planta }));
  lote('KF_VIZINHO_MURO', muros, paredeDoKit('concreto', { tom: 0.95, planta })); lote('KF_VIZINHO_JANELA', vaos, aberturaDoKit('janela', { grade: 0.3, planta })); lote('KF_VIZINHO_TELHA', telhas, aberturaDoKit('telha', { planta }));
  return grupo;
}
