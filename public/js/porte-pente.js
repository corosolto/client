/* Pente do fuzil fora da arma na 3ª pessoa. O GLB é uma malha só, mas o pente é uma ilha solta dentro dela:
   a separação acontece uma vez por arma, com dois índices novos sobre os mesmos vértices. Onde ele está fundido no corpo, `corta` corta a malha no topo da caixa. */
import * as THREE from 'three';

const SOLDA_M = 1e-4, FOLGA_M = 0.002, ENTRA_M = 0.022, LE = ['getX', 'getY', 'getZ', 'getW'];   // ENTRA_M: quanto o pente entra no receptor acima da caixa
const _geos = new WeakMap(), _juntas = new WeakMap();   // geometria inteira → { sem, pente }

/* Triângulos das ilhas que cabem na `caixa` do pente ([z inicial, z final, topo em y, até onde ele tem de descer, piso em y], metros no espaço da arma). */
function separa(geo, naArma, [z0, z1, topo, fundo = topo - ENTRA_M, piso = -Infinity], corta) {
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
  const ePente = (c) => c.min.z > z0 - FOLGA_M && c.max.z < z1 + FOLGA_M && c.max.y < topo + ENTRA_M && c.min.y < fundo && c.min.y > piso;
  const sem = [], so = [], novos = [];   // `novos`: vértices do corte, [de, para, quanto]
  const pe = (i) => p.fromBufferAttribute(P, i).applyMatrix4(naArma);
  const parte = (t) => {   // o triângulo que passa da caixa para o receptor é cortado em `topo`
    const h = t.map((i) => pe(i).y), z = t.map((i) => pe(i).z), baixo = [], alto = [], cabe = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (topo - h[i]) / (h[j] - h[i]);
      if (h[i] < topo) { baixo.push(t[i]); cabe.push(z[i]); } else alto.push(t[i]);
      if ((h[i] < topo) !== (h[j] < topo)) { const q = P.count + novos.length; novos.push([t[i], t[j], k]); baixo.push(q); alto.push(q); cabe.push(z[i] + (z[j] - z[i]) * k); }
    }
    if (!baixo.length || cabe.some((x) => x < z0 || x > z1)) return sem.push(...t);
    for (const [l, para] of [[baixo, so], [alto, sem]]) for (let i = 2; i < l.length; i++) para.push(l[0], l[i - 1], l[i]);
  };
  for (let i = 0; i < n; i += 3) { const t = [v(i), v(i + 1), v(i + 2)]; if (ePente(caixas.get(raiz(id[t[0]])))) so.push(...t); else if (corta) parte(t); else sem.push(...t); }
  if (!so.length || !sem.length) return null;
  const A = { ...geo.attributes };
  if (novos.length) for (const a in A) { const o = A[a], k = o.itemSize, l = []; for (let i = 0; i < o.count; i++) for (let c = 0; c < k; c++) l.push(o[LE[c]](i)); for (const [de, para, q] of novos) for (let c = 0; c < k; c++) l.push(l[de * k + c] + (l[para * k + c] - l[de * k + c]) * q); A[a] = new THREE.Float32BufferAttribute(l, k); }
  const com = (lista) => { const g = new THREE.BufferGeometry(); for (const a in A) g.setAttribute(a, A[a]); g.setIndex(lista); g.boundingSphere = geo.boundingSphere; return g; };
  return { sem: com(sem), pente: com(so) };
}

// o pente feito em weapons.js é um grupo de caixas: vira uma malha só, no lugar delas
function junta(grupo) {
  const malhas = grupo.children.filter((o) => o.isMesh); if (malhas.length < 2) return malhas[0];
  const chave = malhas[0].geometry; let g = _juntas.get(chave);
  if (!g) { const I = [], A = {}; let base = 0; g = new THREE.BufferGeometry();
    for (const m of malhas) { m.updateMatrix(); const k = m.geometry.clone().applyMatrix4(m.matrix); for (let i = 0; i < k.index.count; i++) I.push(base + k.index.getX(i)); base += k.attributes.position.count; for (const a of Object.keys(k.attributes)) (A[a] ||= { n: k.attributes[a].itemSize, l: [] }).l.push(...k.attributes[a].array); }
    for (const a in A) g.setAttribute(a, new THREE.Float32BufferAttribute(A[a].l, A[a].n)); g.setIndex(I); g.computeBoundingSphere(); _juntas.set(chave, g); }
  const um = new THREE.Mesh(g, malhas[0].material); um.castShadow = malhas[0].castShadow; um.userData = { ...malhas[0].userData }; um.raycast = malhas[0].raycast; grupo.remove(...malhas); grupo.add(um); return um;
}

const G = 9.8, QUEDA_MS = 4.4, FICA_S = 3, SOME_S = 0.4;   // m/s²; velocidade ao largar; segundos no chão até sumir
const NO_BOLSO = [0, 0, 13];   // cm no osso da mão: leva o pente novo para dentro do quadril enquanto ele não saiu do bolso
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), CIMA = new THREE.Vector3(0, 1, 0);

export class PenteSolto {
  /* `gun`: o grupo do weaponModel já montado; `mao`: osso da mão esquerda. null quando a arma não tem pente solto. */
  static de(gun, mao, caixa, corpo, corta = false) {
    const solto = gun.getObjectByName('mag'); let malha = solto ? junta(solto) : null;
    gun.updateWorldMatrix(true, true);
    gun.traverse((o) => { if (o.isMesh && !malha) malha = o; });
    if (!malha || !caixa) return null;
    if (!_geos.has(malha.geometry)) {
      const metros = gun.matrixWorld.clone().invert().multiply(malha.matrixWorld).premultiply(new THREE.Matrix4().makeScale(gun.scale.x, gun.scale.y, gun.scale.z));
      _geos.set(malha.geometry, solto ? { sem: new THREE.BufferGeometry().copy(malha.geometry).setIndex([]), pente: malha.geometry } : separa(malha.geometry, metros, caixa, corta));
    }
    const g = _geos.get(malha.geometry);
    return g ? new PenteSolto(gun, malha, mao, g, corpo) : null;
  }
  constructor(gun, malha, mao, geos, corpo) {
    this.gun = gun; this.malha = malha; this.corpo = corpo; this.inteira = malha.geometry; this.sem = geos.sem;
    const cria = (nome, pai) => { const m = new THREE.Mesh(geos.pente, malha.material); m.name = nome; m.visible = false; m.frustumCulled = false; m.castShadow = malha.castShadow; m.matrixAutoUpdate = false; m.raycast = () => {}; pai.add(m); return m; };
    this.pente = cria('pente-solto', mao);
    this.caido = cria('pente-caido', corpo);
    // o que caiu é do mundo: `matrix` guarda a pose de mundo e o corpo que anda não o arrasta
    this.caido.updateMatrixWorld = this.caido.updateWorldMatrix = function () { this.matrixWorld.copy(this.matrix); };
    this.vazia = false; this._pega = new THREE.Vector3(); this._bolso = new THREE.Vector3(...NO_BOLSO).divideScalar(100 * mao.getWorldScale(_v).x);
    const usados = new THREE.Box3(), P = geos.pente.attributes.position, I = geos.pente.index; for (let i = 0; i < I.count; i++) usados.expandByPoint(_v.fromBufferAttribute(P, I.getX(i)));
    this.meio = usados.getCenter(new THREE.Vector3());
    this.fino = new THREE.Vector3(1, 0, 0).transformDirection(gun.matrixWorld).transformDirection(_m.copy(malha.matrixWorld).invert());   // lado chato do pente, no espaço da malha
  }
  /* `vazia`: arma sem pente; `naMao`: há um na mão; `maoNaArma(alvo)` escreve em `alvo` a matriz de mundo da mão quando
     ela pega o pente ainda no poço; `dentro` (0 a 1) enfia o novo no bolso. */
  poe(vazia, naMao, maoNaArma, dentro = 0) {
    const { pente } = this, saiu = vazia && !this.vazia;
    if (vazia !== this.vazia) { this.vazia = vazia; this.malha.geometry = vazia ? this.sem : this.inteira; }
    if ((naMao || saiu) && !pente.visible) {
      pente.material = this.malha.material; this.malha.updateWorldMatrix(true, false);
      maoNaArma(pente.matrix).invert().multiply(this.malha.matrixWorld); this._pega.setFromMatrixPosition(pente.matrix);
    }
    if ((pente.visible || saiu) && !naMao && vazia) this._larga();   // com poucos quadros por segundo ele sai e cai no mesmo quadro
    pente.visible = naMao;
    if (naMao) pente.matrix.setPosition(_v.copy(this._pega).addScaledVector(this._bolso, dentro));
  }

  _larga() {
    const { pente, caido } = this; pente.updateWorldMatrix(true, false);
    const de = pente.matrixWorld.clone(), p = this.meio.clone().applyMatrix4(de), a = this.fino.clone().transformDirection(de), chao = this.corpo.getWorldPosition(_v).y + 0.016, h = Math.max(0, p.y - chao);
    const cai = (Math.sqrt(QUEDA_MS * QUEDA_MS + 2 * G * h) - QUEDA_MS) / G, vai = new THREE.Vector3(0.25, 0, 0.35).applyQuaternion(this.corpo.getWorldQuaternion(_q));
    this.queda = { de, p, chao, h, cai, vai, t: 0, deita: new THREE.Quaternion().setFromUnitVectors(a, CIMA.clone().multiplyScalar(a.y < 0 ? -1 : 1)) };
    caido.material = pente.material; caido.visible = true; this.passa(0);
  }

  /* Queda do pente velho: chega ao chão já deitado, quica uma vez, fica uns segundos e afunda. */
  passa(dt) {
    const q = this.queda; if (!q) return;
    q.t += dt; const { t } = q, k = q.cai > 0 ? Math.min(1, t / q.cai) : 1, depois = t - q.cai;
    if (depois > FICA_S) { this.queda = null; this.caido.visible = false; return; }
    const y = depois < 0 ? q.p.y - QUEDA_MS * t - G * t * t / 2 : q.chao + 0.03 * Math.abs(Math.sin(depois * 22)) * Math.max(0, 1 - depois / 0.14) - 0.05 * Math.max(0, (depois - FICA_S + SOME_S) / SOME_S);
    const anda = Math.min(t, q.cai) + 0.12 * (1 - Math.exp(-Math.max(0, depois) / 0.12));
    this.caido.matrix.makeTranslation(-q.p.x, -q.p.y, -q.p.z).multiply(q.de);
    this.caido.matrix.premultiply(_m.makeRotationFromQuaternion(_q.identity().slerp(q.deita, k))).premultiply(_m.makeTranslation(q.p.x + q.vai.x * anda, y, q.p.z + q.vai.z * anda));
  }
}
