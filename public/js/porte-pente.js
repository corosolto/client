/* Pente do fuzil fora da arma na 3ª pessoa. O GLB é uma malha só, mas o pente é uma ilha solta dentro dela:
   a separação acontece uma vez por arma, com dois índices novos sobre os mesmos vértices. */
import * as THREE from 'three';

const SOLDA_M = 1e-4, FOLGA_M = 0.002, ENTRA_M = 0.022;   // ENTRA_M: quanto o pente entra no receptor acima da caixa
const _geos = new WeakMap();   // geometria inteira → { sem, pente }

/* Triângulos das ilhas que cabem na `caixa` do pente ([z inicial, z final, topo em y], metros no espaço da arma). */
function separa(geo, naArma, [z0, z1, topo]) {
  const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, v = (i) => (I ? I.getX(i) : i);
  const p = new THREE.Vector3(), solda = new Map(), id = new Uint32Array(P.count), pai = [], caixas = new Map();
  const raiz = (x) => { while (pai[x] !== x) { pai[x] = pai[pai[x]]; x = pai[x]; } return x; };
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i).applyMatrix4(naArma);
    const k = `${Math.round(p.x / SOLDA_M)},${Math.round(p.y / SOLDA_M)},${Math.round(p.z / SOLDA_M)}`;
    if (!solda.has(k)) { solda.set(k, pai.length); pai.push(pai.length); }
    id[i] = solda.get(k);
  }
  for (let i = 0; i < n; i += 3) for (let k = 1; k < 3; k++) pai[raiz(id[v(i + k)])] = raiz(id[v(i)]);
  for (let i = 0; i < n; i++) {
    const r = raiz(id[v(i)]);
    if (!caixas.has(r)) caixas.set(r, new THREE.Box3());
    caixas.get(r).expandByPoint(p.fromBufferAttribute(P, v(i)).applyMatrix4(naArma));
  }
  const ePente = (c) => c.min.z > z0 - FOLGA_M && c.max.z < z1 + FOLGA_M && c.max.y < topo + ENTRA_M && c.min.y < topo - ENTRA_M;
  const sem = [], so = [];
  for (let i = 0; i < n; i += 3) (ePente(caixas.get(raiz(id[v(i)]))) ? so : sem).push(v(i), v(i + 1), v(i + 2));
  if (!so.length || !sem.length) return null;
  const com = (lista) => { const g = new THREE.BufferGeometry(); for (const a of Object.keys(geo.attributes)) g.setAttribute(a, geo.attributes[a]); g.setIndex(lista); g.boundingSphere = geo.boundingSphere; return g; };
  return { sem: com(sem), pente: com(so) };
}

export class PenteSolto {
  /* `gun`: o grupo do weaponModel já montado; `mao`: osso da mão esquerda. null quando a arma não tem pente solto. */
  static de(gun, mao, caixa) {
    let malha = null;
    gun.updateWorldMatrix(true, true);
    gun.traverse((o) => { if (o.isMesh && !malha) malha = o; });
    if (!malha || !caixa) return null;
    if (!_geos.has(malha.geometry)) {
      const metros = gun.matrixWorld.clone().invert().multiply(malha.matrixWorld).premultiply(new THREE.Matrix4().makeScale(gun.scale.x, gun.scale.y, gun.scale.z));
      _geos.set(malha.geometry, separa(malha.geometry, metros, caixa));
    }
    const g = _geos.get(malha.geometry);
    return g ? new PenteSolto(gun, malha, mao, g) : null;
  }
  constructor(gun, malha, mao, geos) {
    this.gun = gun; this.malha = malha; this.inteira = malha.geometry; this.sem = geos.sem;
    this.pente = new THREE.Mesh(geos.pente, malha.material);
    this.pente.name = 'pente-solto'; this.pente.visible = false; this.pente.frustumCulled = false; this.pente.castShadow = malha.castShadow;
    this.pente.matrixAutoUpdate = false;
    mao.add(this.pente);
    this.fora = false;
  }
  /* `maoNaArma(alvo)`: escreve em `alvo` a matriz de mundo da mão quando ela pega o pente ainda no poço. */
  poe(fora, maoNaArma) {
    if (fora === this.fora) return;
    this.fora = fora; this.pente.visible = fora; this.malha.geometry = fora ? this.sem : this.inteira;
    if (!fora) return;
    this.pente.material = this.malha.material;
    this.malha.updateWorldMatrix(true, false);
    maoNaArma(this.pente.matrix).invert().multiply(this.malha.matrixWorld);
  }
}
