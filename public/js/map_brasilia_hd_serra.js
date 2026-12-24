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

/* A mata do fundo fica fora do mapa de sombra: cada copa pinta a sua no chão, para o lado e no comprimento que o sol manda. */
const COPA = { raio: 5.6, meio: 5.2, espessura: 5 }, LADO = 32;
export function sombraDaMata(arvores, fitas, sol, forca) {
  const px = new Uint8Array(LADO * LADO * 4);
  for (let k = 0; k < LADO * LADO; k++) {
    const x = (k % LADO + 0.5) / LADO * 2 - 1, y = (Math.floor(k / LADO) + 0.5) / LADO * 2 - 1, d = Math.hypot(x, y) + 0.22 * (sorte(k, 3) - 0.5) * Math.hypot(x, y);
    px[k * 4 + 3] = 255 * Math.min(1, Math.max(0, (1 - d) / 0.45));
  }
  const mapa = new THREE.DataTexture(px, LADO, LADO); mapa.magFilter = THREE.LinearFilter; mapa.minFilter = THREE.LinearMipmapLinearFilter; mapa.generateMipmaps = true; mapa.needsUpdate = true;
  const chao = Math.hypot(sol.x, sol.z), queda = Math.min(3, chao / sol.y), rumo = Math.atan2(-sol.x, -sol.z), dx = -sol.x / chao, dz = -sol.z / chao;
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat = new THREE.MeshBasicMaterial({ name: 'hd-sombra-da-mata', color: 0x000000, map: mapa, transparent: true, opacity: forca, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const m = new THREE.InstancedMesh(geo, mat, arvores.length + fitas.length), molde = new THREE.Object3D(); m.name = 'hd-sombra-da-mata'; m.userData.nonSolidSurface = true;
  arvores.forEach((p, k) => {
    const longe = COPA.meio * p.ey * queda; molde.position.set(p.x + dx * longe, 0.05, p.z + dz * longe); molde.rotation.set(0, rumo, 0);
    molde.scale.set(COPA.raio * p.ex, 1, COPA.raio * p.ex + COPA.espessura * p.ey * queda / 2); molde.updateMatrix(); m.setMatrixAt(k, molde.matrix);
  });
  fitas.forEach((p, k) => { molde.position.set(p.x, 0.05, p.z); molde.rotation.set(0, p.ang, 0); molde.scale.set(24, 1, 7); molde.updateMatrix(); m.setMatrixAt(arvores.length + k, molde.matrix); });
  m.computeBoundingSphere();
  return { malha: m, desfaz() { m.removeFromParent(); geo.dispose(); mat.dispose(); mapa.dispose(); m.dispose(); } };
}
