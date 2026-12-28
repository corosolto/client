/* Kit favela, topo e fachada: caixa d'água, antena, ferragem de espera, telhado, varal, ar-condicionado, poste e fio.
   Tudo enfeite sem corpo: quem posiciona respeita ALTURA_LIVRE (kit_favela_leitura.js), porque estas peças não param bala. */
import * as THREE from 'three';
import { sorteio } from './kit_favela_base.js';

const CIMENTO = 0x8d8578, FERRO = 0x4a382c, ACO = 0x8b8d8c, AZUL = [0x2b5a86, 0x274f78, 0x3a6a92, 0x3b5c78], BRANCO = 0xc9c4b6, MADEIRA = 0x6d553d;

/* Junta tudo numa malha só, com cor por vértice: mil peças, um desenho. */
export class Fundicao {
  constructor(semente = 7) { this.pos = []; this.nor = []; this.cor = []; this.pecas = []; this.sorte = sorteio(semente); this.c = new THREE.Color(); this.m = new THREE.Matrix4(); }
  /* `apoios`: pontos em que a peça encosta em laje ou parede. É o que `eval:kit_apoio` confere contra a malha visível. */
  registra(nome, x, y, z, alto = 0, apoios = [[x, y, z]]) { this.pecas.push({ nome, x, y, z, alto, apoios }); }
  tinta(hex, ganho = 1) { this.c.setHex(hex).multiplyScalar(ganho); return this; }
  varia(q = 0.12) { return 1 - q + 2 * q * this.sorte(); }
  tri(a, b, d, na, nb = na, nd = na) { for (const [p, n] of [[a, na], [b, nb], [d, nd]]) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.cor.push(this.c.r, this.c.g, this.c.b); } }
  quad(a, b, d, e, n) { n ||= new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize(); this.tri(a, b, d, n); this.tri(a, d, e, n); return this; }
  /* (x, y, z) é o centro da base; ry gira em pé e rx, rz deitam. */
  caixa(x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
    this.m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
    const v = Array.from({ length: 8 }, (_, i) => new THREE.Vector3(((i & 1) - 0.5) * w, ((i >> 1) & 1) * h, (((i >> 2) & 1) - 0.5) * d).applyMatrix4(this.m));
    for (const [a, b, c, e] of [[0, 2, 3, 1], [5, 7, 6, 4], [4, 6, 2, 0], [1, 3, 7, 5], [2, 6, 7, 3], [4, 0, 1, 5]]) this.quad(v[a], v[b], v[c], v[e]);
    return this;
  }
  /* Perfil [[raio, altura], ...] girado em volta de um eixo; `base` deita a peça quando vem uma matriz. */
  torno(perfil, lados, base) {
    const p = (k, i) => { const a = i / lados * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * perfil[k][0], perfil[k][1], Math.sin(a) * perfil[k][0]).applyMatrix4(base); };
    for (let k = 0; k < perfil.length - 1; k++) {
      const dr = perfil[k + 1][0] - perfil[k][0], dy = perfil[k + 1][1] - perfil[k][1], n = (i) => { const a = i / lados * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * dy, -dr, Math.sin(a) * dy).normalize().transformDirection(base); };
      for (let i = 0; i < lados; i++) { const a = p(k, i), b = p(k + 1, i), c = p(k + 1, i + 1), d = p(k, i + 1), n0 = n(i), n1 = n(i + 1); this.tri(a, b, c, n0, n0, n1); this.tri(a, c, d, n0, n1, n1); }
    }
    return this;
  }
  em(x, y, z) { return new THREE.Matrix4().makeTranslation(x, y, z); }

  caixaDagua(x, y, z, s = 1) {
    const cor = AZUL[Math.floor(this.sorte() * AZUL.length)], g = this.varia(0.15); this.registra('caixa-dagua', x, y, z, 1.3 * s);
    this.tinta(CIMENTO, 0.8).caixa(x, y, z, 1.25 * s, 0.12, 1.25 * s, this.sorte());
    this.tinta(cor, g).torno([[0, 0], [0.50, 0.0], [0.535, 0.22], [0.56, 0.23], [0.575, 0.45], [0.60, 0.46], [0.62, 0.70], [0.67, 0.72], [0.67, 0.78]].map(([r, h]) => [r * s, h * s]), 18, this.em(x, y + 0.12, z));
    this.tinta(cor, g * 1.12).torno([[0.68, 0.78], [0.69, 0.84], [0.45, 0.93], [0.14, 0.97], [0.13, 1.02], [0, 1.02]].map(([r, h]) => [r * s, h * s]), 18, this.em(x, y + 0.12, z));
    return this;
  }
  antena(x, y, z, alto = 2.2) {
    const a = this.sorte() * 3.14, cx = Math.cos(a), sx = Math.sin(a); this.registra('antena', x, y, z, alto); this.tinta(ACO, 0.7).caixa(x, y, z, 0.035, alto, 0.035);
    this.caixa(x, y + alto - 0.12, z, 1.25, 0.028, 0.028, a);
    for (let k = 0; k < 7; k++) { const t = (k / 6 - 0.5) * 1.15; this.caixa(x + cx * t, y + alto - 0.11, z - sx * t, 0.018, 0.018, 0.75 - k * 0.07, a); }
    return this;
  }
  parabolica(x, y, z, rumo = 0) {
    this.registra('parabolica', x, y, z, 1.1); this.tinta(ACO, 0.55).caixa(x, y, z, 0.05, 0.75, 0.05);
    const base = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.95, rumo, 0, 'YXZ')).setPosition(x, y + 0.75, z);
    this.tinta(BRANCO, this.varia()).torno([[0, 0], [0.22, 0.03], [0.40, 0.10], [0.52, 0.18]], 14, base).torno([[0.52, 0.18], [0.40, 0.115], [0.22, 0.045], [0, 0.015]], 14, base);
    return this;
  }
  ferragem(x, y, z, alto = 0.75) {
    this.registra('ferragem', x, y, z, alto); this.tinta(CIMENTO, this.varia()).caixa(x, y, z, 0.2, 0.14 + 0.2 * this.sorte(), 0.2); this.tinta(FERRO, 0.9);
    for (const i of [-1, 1]) for (const j of [-1, 1]) this.caixa(x + i * 0.065, y + 0.1, z + j * 0.065, 0.014, alto * (0.75 + 0.35 * this.sorte()), 0.014, 0, (this.sorte() - 0.5) * 0.28, (this.sorte() - 0.5) * 0.28);
    return this;
  }
  /* Telha ondulada de verdade na borda, sobre caibro e quatro paus. `cai` é quanto a água de fora fica mais baixa. */
  telhado(x, y, z, w, d, alto = 1.9, cai = 0.35, passo = 0.0885) {
    const pes = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * (w / 2 - 0.15), y, z + j * (d / 2 - 0.15), j]); this.registra('telhado', x, y, z, alto, pes.map((p) => p.slice(0, 3))); this.tinta(MADEIRA, this.varia());
    for (const [a, b, c, j] of pes) this.caixa(a, b, c, 0.09, alto - (j > 0 ? cai : 0), 0.09);
    for (const i of [-1, 0, 1]) this.caixa(x + i * (w / 2 - 0.15), y + alto - cai / 2 - 0.05, z, 0.07, 0.1, d, 0, Math.atan2(cai, d));
    const n = Math.ceil(w / passo), g = this.varia(0.18), P = (k, s, dy = 0) => new THREE.Vector3(x - w / 2 + k * passo, y + alto + 0.07 + (k % 2 ? 0.026 : -0.026) + dy - (s > 0 ? cai + 0.04 : -0.04), z + s * (d / 2 + 0.18));
    for (let k = 0; k < n; k++) { this.tinta(0x8a867c, g * (k % 2 ? 0.86 : 1.04)); this.quad(P(k, 1), P(k + 1, 1), P(k + 1, -1), P(k, -1)); this.tinta(0x8a867c, g * 0.5); this.quad(P(k, -1, -0.012), P(k + 1, -1, -0.012), P(k + 1, 1, -0.012), P(k, 1, -0.012)); }
    return this;
  }
  /* Peças de fachada recebem o ponto da parede e a normal dela (nx, nz). */
  face(nx, nz) { return Math.atan2(nx, nz); }
  arCondicionado(x, y, z, nx, nz) {
    const ry = this.face(nx, nz), em = (f) => [x + nx * f, z + nz * f]; this.registra('ar', x + nx * 0.2, y, z + nz * 0.2, 0.55, [[x, y + 0.26, z]]); const [cx, cz] = em(0.22), [fx, fz] = em(0.385);
    this.tinta(BRANCO, this.varia(0.2)).caixa(cx, y, cz, 0.78, 0.52, 0.32, ry); this.tinta(0x3a3a38).caixa(cx, y - 0.05, cz, 0.7, 0.04, 0.34, ry);
    this.tinta(0x55544f).caixa(fx, y + 0.05, fz, 0.44, 0.42, 0.012, ry); this.tinta(0x24231f);
    for (let k = 0; k < 6; k++) this.caixa(em(0.394)[0], y + 0.08 + k * 0.065, em(0.394)[1], 0.42, 0.028, 0.008, ry);
    return this;
  }
  peitoril(x, y, z, nx, nz, w) { const f = 0.075; this.registra('peitoril', x + nx * f, y - 0.06, z + nz * f, 0.06, [[x, y - 0.1, z]]); this.tinta(CIMENTO, this.varia()).caixa(x + nx * f, y - 0.06, z + nz * f, w + 0.2, 0.06, 0.2, this.face(nx, nz)); return this; }
  toldo(x, y, z, nx, nz, w, cor = 0x9a917c) {
    const tx = nz, tz = -nx, m = w / 2 - 0.06; this.registra('toldo', x + nx * 0.35, y, z + nz * 0.35, 0.35, [-m, m].flatMap((u) => [0.34, -0.1].map((h) => [x + tx * u, y + h, z + tz * u]))); const P = (u, f, h) => new THREE.Vector3(x + tx * u + nx * f, y + h, z + tz * u + nz * f), n = Math.max(4, Math.round(w / 0.16)), g = this.varia();
    for (let k = 0; k < n; k++) { const a = -w / 2 + k * w / n, b = a + w / n; this.tinta(cor, g * (k % 2 ? 0.72 : 1.05)); for (const s of [1, -1]) { const [p, q] = s > 0 ? [a, b] : [b, a]; this.quad(P(p, 0, 0.34), P(p, 0.75, 0), P(q, 0.75, 0), P(q, 0, 0.34)).quad(P(p, 0.75, 0), P(p, 0.77, -0.13 - 0.03 * (k % 2)), P(q, 0.77, -0.13 - 0.03 * (k % 2)), P(q, 0.75, 0)); } }
    /* Mão-francesa nas duas pontas: sem ela a aba parece pendurada no ar. */
    this.tinta(0x77726a); for (const u of [-m, m]) this.caixa(x + tx * u, y - 0.1, z + tz * u, 0.022, 0.62, 0.022, this.face(nx, nz), Math.atan2(0.6, 0.14));
    return this;
  }
  cano(x, y0, y1, z, nx, nz, cor = 0xa9a496) { const f = 0.05; this.registra('cano', x + nx * f, y0, z + nz * f, y1 - y0, [[x, y0 + 0.2, z], [x, y1 - 0.2, z]]); this.tinta(cor, this.varia(0.15)); this.torno([[0.045, 0], [0.045, y1 - y0]], 7, this.em(x + nx * f, y0, z + nz * f)); for (let y = y0 + 0.9; y < y1; y += 1.6) this.torno([[0.045, 0], [0.058, 0.01], [0.058, 0.07], [0.045, 0.08]], 7, this.em(x + nx * f, y, z + nz * f)); return this; }
  /* Resto de fiada sem reboco na beira da laje, cada bloco numa altura. */
  fiada(x, y, z, comprido, emX, pousa = () => true) {
    const n = Math.floor(comprido / 0.33), pe = []; let alto = 1; this.registra('fiada', x, y, z, 0.54, pe);
    for (let k = 0; k < n; k++) { if (this.sorte() < 0.35 && k) alto = Math.floor(this.sorte() * 3); const c = -comprido / 2 + (k + 0.5) * 0.33, chao = alto && pousa(x + (emX ? c : 0), z + (emX ? 0 : c)); for (let h = 0; chao && h < alto; h++) { const u = -comprido / 2 + (k + 0.5 + (h % 2) * 0.2) * 0.33; if (!h) pe.push([x + (emX ? u : 0), y, z + (emX ? 0 : u)]); this.tinta(0xb8653f, this.varia(0.2)).caixa(x + (emX ? u : 0), y + h * 0.18, z + (emX ? 0 : u), emX ? 0.318 : 0.13, 0.168, emX ? 0.13 : 0.318); } }
    if (!pe.length) this.pecas.pop(); return this;
  }
  poste(x, y, z, alto, transformador = true) {
    const ry = this.sorte() * 0.5, pinos = []; this.registra('poste', x, y, z, alto); this.tinta(0x958d80, this.varia()).torno([[0.15, 0], [0.10, alto], [0, alto]], 8, this.em(x, y, z)); this.tinta(MADEIRA, 0.8);
    for (const h of [0.25, 0.85]) { this.caixa(x, y + alto - h, z, 1.5, 0.09, 0.09, ry); this.tinta(0xb9b2a2); for (const u of [-0.65, -0.3, 0.3, 0.65]) { const p = [x + Math.cos(ry) * u, y + alto - h + 0.09, z - Math.sin(ry) * u]; this.torno([[0.02, 0], [0.045, 0.05], [0.03, 0.09], [0, 0.12]], 6, this.em(...p)); pinos.push([p[0], p[1] + 0.09, p[2]]); } this.tinta(MADEIRA, 0.8); }
    if (transformador) { this.tinta(0x7f8683, this.varia()).torno([[0, 0], [0.22, 0], [0.24, 0.05], [0.24, 0.62], [0.2, 0.7], [0, 0.72]], 12, this.em(x + 0.34, y + alto - 1.95, z)); this.tinta(0x6b6a64).caixa(x - 0.2, y + alto - 2.5, z, 0.24, 0.34, 0.16, ry); }
    return pinos;
  }
  /* Meia cruzeta em poste que o mapa já tem: os braços e as roldanas ficam todos do lado (nx, nz), longe da casa. `meia` é meia largura do poste. */
  cruzeta(x, y, z, nx, nz, meia = 0.12, transformador = false) {
    const ry = Math.atan2(-nz, nx), pinos = []; this.registra('cruzeta', x, y, z, 0.7, [[x + nx * meia, y + 0.045, z + nz * meia], [x + nx * meia, y - 0.555, z + nz * meia]]);
    for (const h of [0, -0.6]) { this.tinta(MADEIRA, this.varia()).caixa(x + nx * (meia + 0.55), y + h, z + nz * (meia + 0.55), 1.2, 0.09, 0.09, ry); this.tinta(FERRO).caixa(x + nx * (meia + 0.24), y + h - 0.3, z + nz * (meia + 0.24), 0.03, 0.55, 0.03, ry, 0, -0.95); this.tinta(0xb9b2a2); for (const u of [0.3, 0.6, 0.9, 1.08]) { const p = [x + nx * (meia + u), y + h + 0.09, z + nz * (meia + u)]; this.torno([[0.02, 0], [0.045, 0.05], [0.03, 0.09], [0, 0.12]], 6, this.em(...p)); pinos.push([p[0], p[1] + 0.09, p[2]]); } }
    if (transformador) { const f = meia + 0.27; this.registra('trafo', x + nx * f, y - 1.75, z + nz * f, 0.72, [[x + nx * meia, y - 1.4, z + nz * meia]]); this.tinta(0x7f8683, this.varia()).torno([[0, 0], [0.22, 0], [0.24, 0.05], [0.24, 0.62], [0.2, 0.7], [0, 0.72]], 12, this.em(x + nx * f, y - 1.75, z + nz * f)); this.tinta(FERRO).caixa(x + nx * (meia + 0.05), y - 1.45, z + nz * (meia + 0.05), 0.12, 0.1, 0.16, ry); }
    return pinos;
  }
  /* Cano fincado na laje para segurar corda ou fio. Devolve a ponta. */
  mastro(x, y, z, alto) { this.registra('mastro', x, y, z, alto); this.tinta(CIMENTO, 0.85).caixa(x, y, z, 0.3, 0.16, 0.3); this.tinta(ACO, 0.6).torno([[0.035, 0], [0.028, alto], [0, alto + 0.02]], 7, this.em(x, y, z)); return [x, y + alto - 0.08, z]; }
  /* Olhal na parede: chapa e gancho, onde a corda amarra. */
  gancho(x, y, z, nx, nz) { const ry = this.face(nx, nz); this.registra('gancho', x + nx * 0.05, y, z + nz * 0.05, 0.1, [[x, y, z]]); this.tinta(FERRO).caixa(x + nx * 0.008, y - 0.06, z + nz * 0.008, 0.08, 0.12, 0.016, ry).caixa(x + nx * 0.045, y - 0.01, z + nz * 0.045, 0.018, 0.018, 0.09, ry); return [x + nx * 0.08, y, z + nz * 0.08]; }
  /* Braço de ferro na parede com quatro roldanas; `braco` é quanto ele avança. Devolve onde o fio prende; com `so` só calcula, para quem ainda vai ver se o fio passa. */
  suporte(x, y, z, nx, nz, braco = 0.2, so = false) {
    const ry = this.face(nx, nz), px = x + nx * braco, pz = z + nz * braco, alturas = [0.06, 0.21, 0.36, 0.51], pinos = alturas.map((h) => [px + nx * 0.035, y + h + 0.04, pz + nz * 0.035]); if (so) return pinos; this.registra('suporte', px, y, pz, 0.6, [[x, y + 0.3, z]]);
    this.tinta(FERRO).caixa(x + nx * 0.012, y - 0.05, z + nz * 0.012, 0.09, 0.7, 0.024, ry).caixa(x + nx * braco / 2, y + 0.28, z + nz * braco / 2, 0.035, 0.035, braco, ry).caixa(px, y, pz, 0.03, 0.6, 0.03, ry);
    this.tinta(0xb9b2a2); for (const h of alturas) this.torno([[0.02, 0], [0.042, 0.02], [0.03, 0.04], [0.042, 0.06], [0.02, 0.08]], 6, this.em(px, y + h, pz)); return pinos;
  }
  malha(nome, material) {
    const g = new THREE.BufferGeometry(); for (const [k, l] of [['position', this.pos], ['normal', this.nor], ['color', this.cor]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, 3));
    const m = new THREE.Mesh(g, material || new THREE.MeshStandardMaterial({ name: 'kf-pecas', vertexColors: true, roughness: 0.82, metalness: 0 }));
    m.name = nome; m.castShadow = m.receiveShadow = true; m.userData.nonSolidSurface = true; m.userData.pecas = this.pecas; return m;
  }
}

/* Fio em fita virada para a câmera: largura real de perto e um pixel e meio de longe, para não virar pontilhado. */
export class Fiacao {
  constructor(semente = 11) { this.pos = []; this.rumo = []; this.lado = []; this.cor = []; this.idx = []; this.sorte = sorteio(semente); this.menor = Infinity; this.pontas = []; }
  fio(a, b, barriga = 0.4, raio = 0.011, tom = 0.03) {
    const n = 12, A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), base = this.pos.length / 3, pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = A.clone().lerp(B, t); p.y -= barriga * 4 * t * (1 - t); return p; });
    this.pontas.push([[...a], [...b]]);
    for (let i = 0; i <= n; i++) { const p = pts[i], q = pts[Math.min(n, i + 1)].clone().sub(pts[Math.max(0, i - 1)]); this.menor = Math.min(this.menor, p.y); for (const s of [-1, 1]) { this.pos.push(p.x, p.y, p.z); this.rumo.push(q.x, q.y, q.z); this.lado.push(s * raio); this.cor.push(tom, tom * 0.97, tom * 0.94); } if (i) { const k = base + i * 2; this.idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    return this;
  }
  /* Feixe: cada fio sai de um pino de `A` e chega no pino de mesmo número de `B`; só a barriga muda. */
  feixe(A, B, n = 4, barriga = 0.5) { for (let k = 0; k < n; k++) this.fio(A[k % A.length], B[k % B.length], barriga * (0.75 + this.sorte() * 0.5), 0.006 + 0.005 * this.sorte(), 0.02 + 0.03 * this.sorte()); return this; }
  malha(nome) {
    const g = new THREE.BufferGeometry(), tela = { value: new THREE.Vector2(1536, 1024) }; for (const [k, l, t] of [['position', this.pos, 3], ['rumo', this.rumo, 3], ['lado', this.lado, 1], ['color', this.cor, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, t)); g.setIndex(this.idx);
    const mat = new THREE.MeshBasicMaterial({ name: 'kf-fios', vertexColors: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      s.uniforms.kfTela = tela; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rumo; attribute float lado; uniform vec2 kfTela;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 c = gl_Position, d = projectionMatrix * modelViewMatrix * vec4(transformed + rumo * 0.1, 1.0); vec2 t = (d.xy / max(d.w, 0.05) - c.xy / max(c.w, 0.05)) * kfTela; float n = length(t); t = n > 1e-5 ? t / n : vec2(1.0, 0.0);
        float px = max(0.65, abs(lado) * projectionMatrix[1][1] * kfTela.y * 0.5 / max(c.w, 0.05)); gl_Position.xy += vec2(-t.y, t.x) * sign(lado) * px * 2.0 / kfTela * c.w; }`);
    };
    mat.customProgramCacheKey = () => 'kf-fios';
    const m = new THREE.Mesh(g, mat); m.name = nome; m.userData.nonSolidSurface = true; m.userData.menorAltura = this.menor; m.userData.pontas = this.pontas; m.castShadow = false; m.onBeforeRender = (r) => r.getDrawingBufferSize(tela.value); return m;
  }
}

/* Água que escorre do peitoril: um pano escuro por janela, colado na parede, mais forte em cima e nas pontas. */
export function escorridos(vaos, { semente = 9, nome = 'kf-escorridos' } = {}) {
  const L = 64, A = 64, r = sorteio(semente), d = new Uint8Array(L * A * 4), fio = Array.from({ length: L }, (_, i) => { const u = Math.abs(i / (L - 1) - 0.5) * 2; return (0.25 + 0.75 * r()) * (0.35 + 0.65 * u ** 3) * Math.min(1, (1 - u) * 9); }), ate = fio.map(() => 0.35 + 0.65 * r());
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) { const t = 1 - y / (A - 1), k = (y * L + x) * 4, v = ((fio[Math.max(0, x - 1)] + 2 * fio[x] + fio[Math.min(L - 1, x + 1)]) / 4) * Math.max(0, 1 - t / ate[x]) ** 1.3; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.min(255, v * 290); }
  const mapa = new THREE.DataTexture(d, L, A, THREE.RGBAFormat); mapa.magFilter = THREE.LinearFilter; mapa.minFilter = THREE.LinearMipmapLinearFilter; mapa.generateMipmaps = true; mapa.needsUpdate = true;
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ name: 'kf-escorrido', color: 0x1c1712, map: mapa, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), vaos.length), p = new THREE.Object3D();
  vaos.forEach((v, k) => { const alto = 0.7 + 0.9 * r(), f = v.rente ?? 0.012; p.position.set(v.x + v.nx * f, v.y0 - 0.06 - alto / 2, v.z + v.nz * f); p.rotation.set(0, Math.atan2(v.nx, v.nz), 0); p.scale.set((v.larg + 0.14) * (r() < 0.5 ? -1 : 1), alto, 1); p.updateMatrix(); m.setMatrixAt(k, p.matrix); });
  m.material.side = THREE.DoubleSide; m.name = nome; m.userData.nonSolidSurface = true; m.castShadow = false; return m;
}
