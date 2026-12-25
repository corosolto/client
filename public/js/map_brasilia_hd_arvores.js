/* Árvores em três níveis de detalhe: o nível sai da distância até a câmera, e cada nível é uma InstancedMesh. */
import * as THREE from 'three';

const PERTO = 24, MEDIO = 58, FOLGA = 3, ANDOU = 1.5;

export function bosque(cenasPorNivel, kit, postos, nome, perto = PERTO) {
  const grupo = new THREE.Group(), obj = new THREE.Object3D(), lixo = [], onde = new THREE.Vector3(1e9, 0, 0), agora = new THREE.Vector3();
  grupo.name = `hd-bosque-${nome}`;
  const matrizes = postos.map((p) => { obj.position.set(p.x, p.y || 0, p.z); obj.rotation.set(p.tx || 0, p.ang, p.tz || 0); obj.scale.set(p.ex, p.ey, p.ez); obj.updateMatrix(); return obj.matrix.clone(); }), nivelDe = postos.map(() => 2);
  const niveis = cenasPorNivel.map((cena, nivel) => {
    const malhas = []; cena.updateMatrixWorld(true);
    cena.traverse((o) => { if (!o.isMesh) return;
      const mat = kit.material(o.material.name, !!o.geometry.attributes.color), m = new THREE.InstancedMesh(o.geometry, mat, postos.length); if (mat.userData.sombra) m.customDepthMaterial = mat.userData.sombra;
      m.name = `hd-${nome}-${nivel}-${o.material.name}`; m.castShadow = m.receiveShadow = nivel < 2 && o.material.name !== 'mata-solta'; m.frustumCulled = false; m.userData.base = o.matrixWorld.clone(); m.userData.nonSolidSurface = true; m.count = 0;
      malhas.push(m); grupo.add(m); lixo.push(m, o.geometry); });
    return malhas;
  });
  const junta = new THREE.Matrix4();
  function reparte(olho) {
    if (agora.set(olho.x, 0, olho.z).distanceToSquared(onde) < ANDOU * ANDOU) return;
    onde.copy(agora); const n = [0, 0, 0];
    postos.forEach((p, k) => {
      const d = Math.hypot(p.x - olho.x, p.z - olho.z), antes = nivelDe[k], limite = (l, corte) => corte + (antes <= l ? FOLGA : 0);
      const nivel = perto && d < limite(0, perto) ? 0 : d < limite(1, MEDIO) ? 1 : 2; nivelDe[k] = nivel;
      for (const m of niveis[nivel]) m.setMatrixAt(n[nivel], junta.multiplyMatrices(matrizes[k], m.userData.base));
      n[nivel]++;
    });
    niveis.forEach((malhas, l) => { for (const m of malhas) { m.count = n[l]; m.visible = n[l] > 0; m.instanceMatrix.needsUpdate = true; } });
  }
  return { grupo, reparte, desfaz() { grupo.removeFromParent(); for (const x of lixo) x.dispose(); } };
}
