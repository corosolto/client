/* Troca a peça leve pela densa quando a câmera chega perto. A leve continua na cena, escondida: é nela que o tiro bate. */
import * as THREE from 'three';

export const FOLGA = 2, ANDOU = 1;
const MIUDAS = new Set(['candeeiro', 'vasos', 'poste', 'castanhas', 'esplanada', 'pipa', 'caixote']);
const LONGE = { fonte: 42, quiosque: 19, morris: 16, arvore: 13, 'arvore-b': 13 };
export const alcanceDe = (id) => LONGE[id] ?? (MIUDAS.has(id) ? 11 : 16);

export function trocaPorDistancia() {
  const pares = [], onde = new THREE.Vector3(1e9, 0, 0), agora = new THREE.Vector3(), junta = new THREE.Matrix4();
  return {
    /* `leves`: uma Mesh por posto, ou InstancedMesh com todos; `densas`: InstancedMesh com lugar para todos. */
    acrescenta(id, postos, leves, densas) {
      const todas = (lista) => lista.map((m) => { m.frustumCulled = false; return { m, matrizes: postos.map((_, k) => { m.getMatrixAt(k, junta); return junta.clone(); }) }; });
      const juntas = leves.filter((m) => m.isInstancedMesh), soltas = leves.filter((m) => !m.isInstancedMesh);
      pares.push({ alcance: alcanceDe(id), postos, soltas, juntas: todas(juntas), densas: todas(densas), perto: postos.map(() => false) }); onde.x = 1e9;
    },
    reparte(olho) {
      if (agora.set(olho.x, 0, olho.z).distanceToSquared(onde) < ANDOU * ANDOU) return;
      onde.copy(agora);
      for (const par of pares) {
        par.postos.forEach((p, k) => { par.perto[k] = Math.hypot(p.x - olho.x, p.z - olho.z) < par.alcance + (par.perto[k] ? FOLGA : 0); });
        par.soltas.forEach((m, k) => { m.visible = !par.perto[k % par.postos.length]; });
        for (const [lista, quer] of [[par.densas, true], [par.juntas, false]]) for (const { m, matrizes } of lista) {
          let n = 0; par.perto.forEach((v, k) => { if (v === quer) m.setMatrixAt(n++, matrizes[k]); });
          m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true;
        }
      }
    },
  };
}
