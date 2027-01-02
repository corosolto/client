/* Invasão do Morro: o que se vê e não se pisa. Encosta com casario atrás e dos lados, cidade baixa, praia, mar e serra. */
import * as THREE from 'three';
import { noTerreno } from './map_invasao_morro_planta.js';
import { COR, semente } from './map_invasao_morro_volumes.js';
import { medeCaixa } from './kit_favela_base.js';
import { peleDaCasa, peleDaTerra, serraDaBaia } from './map_invasao_morro_longe.js';

const LADO = 34, SUL = -62, NORTE = 62, ALTO = 17.6, PE = SUL + 20;
const encosta = (x, y) => {
  const g = y > NORTE ? ALTO + (y - NORTE) * 0.62 : y < PE ? 0 : ALTO * Math.min(1, (y - PE) / (NORTE - 20 - PE)), fora = Math.max(0, Math.abs(x) - LADO - 5);
  return g + fora * (y > PE ? 0.3 : 0) * Math.min(1, Math.max(0, (y - PE) / 25)) - 1.4;
};
const CORES = ['tijolo', 'tijolo', 'tijolo', 'azul', 'amarelo', 'verde', 'rosa', 'creme', 'laranja', 'cinza'], DE_BAIXO = ['claro', 'creme', 'cinza', 'concreto', 'amarelo', 'rosa'];

/* Caixa de 1 m com a base no zero, sem fundo. */
function caixote() {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), n = g.attributes.normal, pos = [], nor = [];
  for (let i = 0; i < n.count; i++) { if (n.getY(i) < -0.5) continue; pos.push(g.attributes.position.getX(i), g.attributes.position.getY(i) + 0.5, g.attributes.position.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
  g.dispose();
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return medeCaixa(o);
}
/* Tira as faces viradas para baixo: de longe e de cima ninguém as vê. */
function semBase(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, fica = [];
  for (let i = 0; i < p.count; i += 3) if ((n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3 > -0.45) fica.push(i, i + 1, i + 2);
  const o = new THREE.BufferGeometry(); for (const [nome, a] of [['position', p], ['normal', n]]) o.setAttribute(nome, new THREE.Float32BufferAttribute(fica.flatMap((i) => [a.getX(i), a.getY(i), a.getZ(i)]), 3));
  if (g !== geo) g.dispose(); geo.dispose(); return o;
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
  /* Puxadinho na laje e caixa d'água: sorteio à parte, para não mexer no lugar das casas. */
  const S = semente(41), tanques = [], altos = [];
  for (const c of casas) {
    const perto = Math.hypot(c.X, c.Z) < 135, topo = c.Y + c.h, k = S(), i = S() < 0.5 ? -1 : 1, j = S() < 0.5 ? -1 : 1, w = c.w * (0.42 + 0.2 * S()), d = c.d * (0.42 + 0.2 * S()), em = (u, v) => ({ X: c.X + u * Math.cos(c.giro) + v * Math.sin(c.giro), Z: c.Z - u * Math.sin(c.giro) + v * Math.cos(c.giro) });
    if (!perto) continue; if (k < 0.34) altos.push({ ...c, ...em(i * (c.w - w) / 2, j * (c.d - d) / 2), Y: topo, w, d, h: 2.3 + 0.5 * S(), cor: S() < 0.4 ? 'tijolo' : c.cor }); if (k > 0.24 && k < 0.48) tanques.push({ ...em(-i * c.w * 0.27, -j * c.d * 0.27), Y: topo });
  }
  return { casas: [...casas, ...altos], arvores, tanques };
}
function malhaDe(quads) {
  const g = new THREE.BufferGeometry(), pos = [], cor = [];
  for (const [p, c] of quads) for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); cor.push(...c); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.computeVertexNormals();
  return g;
}

/* Devolve [malhas, recursos]. Seis desenhos ao todo: relevo, serra, casario, casario do oeste, copas e caixas d'água. */
export function ergueFundo(planta) {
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
  const relevo = new THREE.Mesh(medeCaixa(malhaDe(quads)), peleDaTerra(planta)); relevo.name = 'invasao-longe-relevo'; relevo.receiveShadow = false;

  /* Casas do lado oeste em malha própria: ali entra o terceiro time, e ela sai inteira. */
  const daReserva = (c) => c.X > -58 && c.X < -29 && c.Z > -4 && c.Z < 48;
  const { casas, arvores, tanques } = lista(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), EIXO = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), esc = new THREE.Vector3(), cor = new THREE.Color();
  const cubo = caixote(), parede = peleDaCasa(planta);
  const [casario, oeste] = [['invasao-longe-casario', casas.filter((c) => !daReserva(c))], ['invasao-longe-casario-oeste', casas.filter(daReserva)]].map(([nome, l]) => {
    const m = new THREE.InstancedMesh(cubo, parede, l.length); m.name = nome;
    l.forEach((c, i) => { m.setMatrixAt(i, M.compose(pos.set(c.X, c.Y, c.Z), q.setFromAxisAngle(EIXO, c.giro), esc.set(c.w, c.h, c.d))); m.setColorAt(i, cor.setRGB(...COR[c.cor])); }); return m;
  });
  const copas = new THREE.InstancedMesh(semBase(new THREE.IcosahedronGeometry(1, 1)), new THREE.MeshStandardMaterial({ color: new THREE.Color(...COR.folha), roughness: 1 }), arvores.length); copas.name = 'invasao-longe-copas';
  arvores.forEach((a, i) => copas.setMatrixAt(i, M.compose(pos.set(a.X, a.Y, a.Z), q.identity(), esc.set(a.r, a.r * 0.9, a.r))));
  const azuis = new THREE.InstancedMesh(semBase(new THREE.CylinderGeometry(0.75, 0.62, 1.1, 6, 1)), new THREE.MeshStandardMaterial({ color: new THREE.Color(...COR.caixadagua), roughness: 0.6 }), tanques.length); azuis.name = 'invasao-longe-tanques';
  tanques.forEach((c, i) => azuis.setMatrixAt(i, M.compose(pos.set(c.X, c.Y + 0.5, c.Z), q.identity(), esc.setScalar(1 + 0.02 * (i % 12)))));
  const serra = serraDaBaia(planta);
  for (const m of [casario, oeste, copas, azuis]) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
  const malhas = [relevo, serra, casario, oeste, copas, azuis];
  return [malhas, [...new Set(malhas.flatMap((m) => [m.geometry, m.material])), casario, oeste, copas, azuis]];
}
