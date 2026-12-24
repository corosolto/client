/* A serra atrás da mata, em dois planos de silhueta. A cor sai do céu da hora: longe, a terra tem a cor do ar. */
import * as THREE from 'three';

/* `ar`: quanto da cor do horizonte entra; `luz`: quanto a mata escurece o plano; `verde`: quanto dela ainda se vê; `bruma`: ar no pé. */
const PLANOS = [
  { alto: 13.4, varia: 4, copa: 0.4, semente: 1.3, ar: 0.3, luz: 0.8, verde: 0, bruma: 0.35 },
  { alto: 10.2, varia: 2.8, copa: 1, semente: 7.9, ar: 0.24, luz: 0.42, verde: 0.45, bruma: 0 },
];
const RAIO = 300, LADOS = 900, MATA = new THREE.Color(0.95, 1.08, 0.72);
const crista = (a, s) => 0.5 + 0.28 * Math.sin(a * 3 + s) + 0.16 * Math.sin(a * 7 + s * 2.1) + 0.06 * Math.sin(a * 19 + s * 3.7);
const sorte = (k, s) => { const v = Math.sin(k * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/* Sorteio contínuo ao longo da volta, `n` vezes, que fecha no começo. */
const onda = (t, n, s) => { const p = t * n, k = Math.floor(p), f = p - k, g = f * f * (3 - 2 * f); return sorte(k % n, s) * (1 - g) + sorte((k + 1) % n, s) * g; };

export function serraAoFundo({ horizonte, zenite, forcaCeu = 1 }) {
  const grupo = new THREE.Group(), perto = new THREE.Color(horizonte).multiplyScalar(forcaCeu), alto = new THREE.Color(zenite).multiplyScalar(forcaCeu), lixo = [], tom = new THREE.Color();
  grupo.name = 'hd-serra';
  for (const { alto: h, varia, copa, semente, ar, luz, verde, bruma } of PLANOS) {
    const pos = [], cor = [], idx = [], mata = alto.clone().lerp(perto, ar), nevoa = mata.clone().lerp(perto, bruma);
    mata.multiply(tom.setRGB(1, 1, 1).lerp(MATA, verde)).multiplyScalar(luz); nevoa.multiplyScalar(bruma ? (1 + luz) / 2 : luz);
    for (let k = 0; k <= LADOS; k++) {
      const t = k / LADOS, a = t * Math.PI * 2, x = Math.cos(a) * RAIO, z = Math.sin(a) * RAIO, topo = h - varia + varia * 2 * crista(a, semente) + copa * (onda(t, 450, semente) + 0.6 * onda(t, 150, semente + 2) - 0.8);
      const claro = 0.86 + 0.28 * onda(t, 60, semente + 5);
      for (const [y, m] of [[-2, 0], [topo * 0.45, 0.55], [topo, 1]]) { pos.push(x, y, z); tom.copy(nevoa).lerp(mata, m).multiplyScalar(m ? claro : 1); cor.push(tom.r, tom.g, tom.b); }
      if (k < LADOS) for (const i of [k * 3, k * 3 + 1]) idx.push(i, i + 1, i + 3, i + 3, i + 1, i + 4);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ name: 'hd-serra', side: THREE.DoubleSide, fog: false, vertexColors: true, depthTest: false, depthWrite: false });
    const m = new THREE.Mesh(geo, mat); m.name = 'hd-serra'; m.userData.nonSolidSurface = true; grupo.add(m); lixo.push(geo, mat);
    /* Vai com a câmera e é desenhada antes de tudo: parada no mapa, ela tapava as árvores dos cantos. */
    m.frustumCulled = false; m.renderOrder = -1000 + grupo.children.length;
    m.onBeforeRender = (_r, _c, camera) => { m.position.set(camera.matrixWorld.elements[12], 0, camera.matrixWorld.elements[14]); m.updateMatrixWorld(); };
  }
  return { grupo, desfaz() { grupo.removeFromParent(); for (const x of lixo) x.dispose(); } };
}
