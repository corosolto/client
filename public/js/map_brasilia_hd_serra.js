/* A serra atrás da mata, em dois planos de silhueta. A cor sai do céu da hora: longe, a terra tem a cor do ar. */
import * as THREE from 'three';

const PLANOS = [{ raio: 268, alto: 19, varia: 9, semente: 1.3, ar: 0.62 }, { raio: 262, alto: 14.5, varia: 7, semente: 7.9, ar: 0.42 }], LADOS = 180;
const crista = (a, s) => 0.5 + 0.28 * Math.sin(a * 3 + s) + 0.16 * Math.sin(a * 7 + s * 2.1) + 0.06 * Math.sin(a * 19 + s * 3.7);

export function serraAoFundo({ horizonte, zenite, forcaCeu = 1 }) {
  const grupo = new THREE.Group(), perto = new THREE.Color(horizonte).multiplyScalar(forcaCeu), alto = new THREE.Color(zenite).multiplyScalar(forcaCeu), lixo = [];
  grupo.name = 'hd-serra';
  for (const { raio, alto: h, varia, semente, ar } of PLANOS) {
    const pos = [], idx = [];
    for (let k = 0; k <= LADOS; k++) {
      const a = k / LADOS * Math.PI * 2, x = Math.cos(a) * raio, z = Math.sin(a) * raio;
      pos.push(x, -2, z, x, h - varia + varia * 2 * crista(a, semente), z);
      if (k < LADOS) { const i = k * 2; idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ name: 'hd-serra', side: THREE.DoubleSide, fog: false }); mat.color.copy(alto).lerp(perto, ar);
    const m = new THREE.Mesh(geo, mat); m.name = 'hd-serra'; m.userData.nonSolidSurface = true; grupo.add(m); lixo.push(geo, mat);
  }
  return { grupo, desfaz() { grupo.removeFromParent(); for (const x of lixo) x.dispose(); } };
}
