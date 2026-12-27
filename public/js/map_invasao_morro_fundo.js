/* Invasão do Morro: o que se vê e não se pisa. Encosta com casario atrás e dos lados, cidade baixa, praia, mar e serra. */
import * as THREE from 'three';
import { noTerreno } from './map_invasao_morro_planta.js';
import { COR, semente } from './map_invasao_morro_volumes.js';

const LADO = 34, SUL = -62, NORTE = 62, ALTO = 17.6, PE = SUL + 20;
const encosta = (x, y) => {
  const g = y > NORTE ? ALTO + (y - NORTE) * 0.62 : y < PE ? 0 : ALTO * Math.min(1, (y - PE) / (NORTE - 20 - PE)), fora = Math.max(0, Math.abs(x) - LADO - 5);
  return g + fora * (y > PE ? 0.3 : 0) * Math.min(1, Math.max(0, (y - PE) / 25)) - 1.4;
};
const CORES = ['tijolo', 'tijolo', 'tijolo', 'azul', 'amarelo', 'verde', 'rosa', 'creme', 'laranja', 'cinza'], DE_BAIXO = ['claro', 'creme', 'cinza', 'concreto', 'amarelo', 'rosa'];

/* Parede clara com quatro janelas; o tampo da caixa cai no canto liso. */
function janelas() {
  const N = 32, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x % 16, v = y % 16, vao = u >= 5 && u < 11 && v >= 5 && v < 11, moldura = u >= 4 && u < 12 && v >= 4 && v < 12, k = vao ? 42 : moldura ? 205 : 255, i = (y * N + x) * 4;
    d[i] = k; d[i + 1] = vao ? 48 : k; d[i + 2] = vao ? 56 : k; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
/* Caixa de 1 m com a base no zero, sem fundo; `uv` do tampo num ponto só. */
function caixote() {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), n = g.attributes.normal, uv = g.attributes.uv, pos = [], nor = [], q = [];
  for (let i = 0; i < n.count; i++) { if (n.getY(i) < -0.5) continue; const topo = n.getY(i) > 0.5; pos.push(g.attributes.position.getX(i), g.attributes.position.getY(i) + 0.5, g.attributes.position.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); q.push(topo ? 0.02 : uv.getX(i), topo ? 0.02 : uv.getY(i)); }
  g.dispose();
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2));
  return o;
}
function lista() {
  const R = semente(77), u = (a, b) => a + (b - a) * R(), um = (l) => l[Math.floor(R() * l.length)], casas = [], arvores = [];
  const casa = (x, y, z, w, d, h, cor, giro = 0) => { const [X, Z] = noTerreno(x, y); casas.push({ X, Y: z - 3, Z, w, d, h: h + 3, cor, giro }); };
  for (let y = NORTE + 10; y < NORTE + 100; y += 6.4) for (let x = -120 + u(0, 5); x < 120; x += u(5.6, 8.2)) {
    if (R() < 0.93 - 0.25 * ((y - NORTE) / 100)) casa(x, y + u(-2.2, 2.2), encosta(x, y), u(4.4, 8), u(4.5, 6.5), um([3, 4.2, 5.8, 5.8, 7.2, 8.6]), um(CORES), u(-0.28, 0.28)); else { const [X, Z] = noTerreno(x, y); arvores.push({ X, Y: encosta(x, y) + 3.4, Z, r: u(2.4, 3.6) }); }
  }
  for (const lado of [-1, 1]) for (let x = LADO + 11; x < LADO + 75; x += 7.4) for (let y = PE + 4; y < NORTE + 8; y += u(6, 8.6)) if (R() < 0.9) casa(lado * x + u(-1, 1), y, encosta(x, y), u(5, 7.5), u(5, 6.5), um([3, 4.4, 5.8, 5.8, 7]), um(CORES), u(-0.28, 0.28));
  for (const lado of [-1, 1]) for (let x = LADO + 10; x < 174; x += 9) for (const y of [PE + 4, SUL - 10]) casa(lado * x, y + u(-1, 1), 0, 8.4, 8, um([3.2, 6, 6, 9]), um(CORES));
  for (let j = 0; j < 8; j++) for (let x = -200 + u(0, 10); x < 200;) { const w = u(9, 16); casa(x, SUL - 22 - j * 15, 0, w, u(8, 11), Math.abs(x) < 70 ? u(4, 8.5) : u(6, 24), um(DE_BAIXO)); x += w + u(2, 7); }
  return { casas, arvores };
}
function malhaDe(quads) {
  const g = new THREE.BufferGeometry(), pos = [], cor = [];
  for (const [p, c] of quads) for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); cor.push(...c); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.computeVertexNormals();
  return g;
}

/* Devolve [malhas, recursos]. Quatro desenhos ao todo: relevo, casario, casario do oeste e copas. */
export function ergueFundo() {
  const quads = [], P = (x, y, z) => { const [X, Z] = noTerreno(x, y); return [X, z, Z]; }, L = 8;
  for (let i = -20; i < 20; i++) for (let k = 0; PE + k * L < NORTE + 104; k++) {
    const x = i * L, y = PE + k * L;
    if (Math.abs(x + L / 2) < LADO - 3 && y + L / 2 < NORTE + 3) continue;
    quads.push([[[x, y], [x + L, y], [x + L, y + L], [x, y + L]].map(([a, b]) => P(a, b, encosta(a, b))), COR.mato]);
  }
  const chapa = (x0, x1, y0, y1, z, cor) => quads.push([[[x0, z, -y0], [x1, z, -y0], [x1, z, -y1], [x0, z, -y1]], cor]);
  chapa(-260, 260, SUL - 150, PE, -0.06, COR.asfalto); chapa(-380, 380, SUL - 178, SUL - 150, -0.2, COR.areiapraia); chapa(-420, 420, SUL - 420, SUL - 178, -0.8, COR.mar);
  /* A câmera corta em 400 m e o céu tem chão de cerrado: esta cortina leva o mar até a linha do horizonte. */
  quads.push([[[-420, -1, 330], [420, -1, 330], [420, 19, 330], [-420, 19, 330]].reverse(), [0.17, 0.32, 0.44]]);
  /* Serra do outro lado da água, dentro do alcance da câmera. */
  const domo = (x, y, r, h, cor) => { const N = 18, an = [[1, 0], [0.93, 0.25], [0.82, 0.48], [0.64, 0.7], [0.42, 0.87], [0.2, 0.97], [0.02, 1]], v = (k, i) => { const t = i / N * Math.PI * 2, q = r * an[k][0] * (1 + 0.1 * Math.sin(3 * t + k) + 0.06 * Math.sin(7 * t)); return [x + q * Math.cos(t), -3 + h * an[k][1], -(y + q * Math.sin(t) * 0.8)]; }; for (let k = 0; k + 1 < an.length; k++) for (let i = 0; i < N; i++) quads.push([[v(k, i), v(k, i + 1), v(k + 1, i + 1), v(k + 1, i)], cor]); };
  for (const [x, y, r, h] of [[-150, -286, 40, 46], [-96, -300, 30, 26], [-196, -262, 44, 34], [136, -290, 46, 36], [190, -262, 38, 52], [20, -312, 60, 15]]) { domo(x, y, r, h, COR.granito); domo(x + r * 0.5, y + 8, r * 0.9, h * 0.36, COR.folha); }
  const relevo = new THREE.Mesh(malhaDe(quads), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); relevo.name = 'invasao-longe-relevo'; relevo.receiveShadow = false;

  /* Casas do lado oeste em malha própria: ali entra o terceiro time, e ela sai inteira. */
  const daReserva = (c) => c.X > -58 && c.X < -29 && c.Z > -4 && c.Z < 48;
  const { casas, arvores } = lista(), mapa = janelas(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), EIXO = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), esc = new THREE.Vector3(), cor = new THREE.Color();
  const cubo = caixote(), parede = new THREE.MeshStandardMaterial({ map: mapa, roughness: 0.95 });
  const [casario, oeste] = [['invasao-longe-casario', casas.filter((c) => !daReserva(c))], ['invasao-longe-casario-oeste', casas.filter(daReserva)]].map(([nome, l]) => {
    const m = new THREE.InstancedMesh(cubo, parede, l.length); m.name = nome;
    l.forEach((c, i) => { m.setMatrixAt(i, M.compose(pos.set(c.X, c.Y, c.Z), q.setFromAxisAngle(EIXO, c.giro), esc.set(c.w, c.h, c.d))); m.setColorAt(i, cor.setRGB(...COR[c.cor])); }); return m;
  });
  const copas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: new THREE.Color(...COR.folha), roughness: 1 }), arvores.length); copas.name = 'invasao-longe-copas';
  arvores.forEach((a, i) => copas.setMatrixAt(i, M.compose(pos.set(a.X, a.Y, a.Z), q.identity(), esc.set(a.r, a.r * 0.9, a.r))));
  for (const m of [casario, oeste, copas]) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
  const malhas = [relevo, casario, oeste, copas];
  return [malhas, [mapa, ...new Set(malhas.flatMap((m) => [m.geometry, m.material])), casario, oeste, copas]];
}
