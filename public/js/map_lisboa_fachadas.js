/* Casario pombalino: cada prédio da planta vira casas, cada casa vira parede, cantaria, vãos, sacadas e telhado. */
import * as THREE from 'three';
import { VAOS } from './map_lisboa_vaos.js';

/* Metros por repetição da textura. */
export const LADRILHO = { lioz: 2.2, reboco: 3.4, rustico: 2.6, paralelo: 2.2, telha: 2.4, 'azulejo-azul': 2.24, 'azulejo-verde': 2.24, 'azulejo-flor': 2.24, calcada: 1.6, grade: 1, cantaria: 3.4, lona: 1, ferro: 1 };
const CLARO = [1, 1, 1];
export const linear = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };

/* Junta tudo que tem o mesmo material no mesmo setor do mapa em uma malha só. */
export function pincel() {
  const baldes = new Map();
  const balde = (mat, setor) => { const k = `${setor}|${mat}`; if (!baldes.has(k)) baldes.set(k, { mat, setor, pos: [], nor: [], uv: [], cor: [] }); return baldes.get(k); };
  const ab = new THREE.Vector3(), ac = new THREE.Vector3();
  const self = {
    setor: 'centro', baldes,
    /* `p`: quatro cantos em sentido anti-horário vistos de fora; `uv`: quatro pares; `cor`: uma ou quatro cores. */
    quad(mat, p, uv, cor = CLARO, nor = null) {
      const b = balde(mat, self.setor), cores = Array.isArray(cor[0]) ? cor : [cor, cor, cor, cor];
      if (!nor) { ab.set(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]); ac.set(p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]); if (ab.lengthSq() < 1e-9) ab.set(p[2][0] - p[3][0], p[2][1] - p[3][1], p[2][2] - p[3][2]); ab.cross(ac).normalize(); }
      for (const k of [0, 1, 2, 0, 2, 3]) { b.pos.push(...p[k]); b.uv.push(...uv[k]); b.cor.push(...cores[k]); if (nor) b.nor.push(...(Array.isArray(nor[0]) ? nor[k] : nor)); else b.nor.push(ab.x, ab.y, ab.z); }
    },
    plano(mat, x0, x1, z0, z1, y, cor, m = LADRILHO[mat] || 1) { self.quad(mat, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [[x0 / m, z1 / m], [x1 / m, z1 / m], [x1 / m, z0 / m], [x0 / m, z0 / m]], cor); },
    caixa(mat, x0, x1, y0, y1, z0, z1, cor, m = LADRILHO[mat] || 1) {
      for (const f of [face([x0, z1], [x1, z1]), face([x1, z1], [x1, z0]), face([x1, z0], [x0, z0]), face([x0, z0], [x0, z1])]) self.pano(mat, f, 0, f.w, y0, y1, 0, cor, m);
      self.plano(mat, x0, x1, z0, z1, y1, cor, m);
      self.quad(mat, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [[x0 / m, z0 / m], [x1 / m, z0 / m], [x1 / m, z1 / m], [x0 / m, z1 / m]], cor);
    },
    pano(mat, f, u0, u1, y0, y1, d = 0, cor = CLARO, m = LADRILHO[mat] || 1) { self.quad(mat, [f.p(u0, y0, d), f.p(u1, y0, d), f.p(u1, y1, d), f.p(u0, y1, d)], [[u0 / m, -y0 / m], [u1 / m, -y0 / m], [u1 / m, -y1 / m], [u0 / m, -y1 / m]], cor); },
    /* Saliência de fachada sem as costas; `lados`: esquerda, direita, topo e base que alguém consegue ver. */
    relevo(mat, f, u0, u1, y0, y1, d0, d1, cor = CLARO, lados = 'edtb', m = LADRILHO[mat] || 1) {
      self.pano(mat, f, u0, u1, y0, y1, d1, cor, m);
      const uv = (a, b, c, e) => [[a / m, -c / m], [b / m, -c / m], [b / m, -e / m], [a / m, -e / m]];
      if (lados.includes('e')) self.quad(mat, [f.p(u0, y0, d0), f.p(u0, y0, d1), f.p(u0, y1, d1), f.p(u0, y1, d0)], uv(d0, d1, y0, y1), cor);
      if (lados.includes('d')) self.quad(mat, [f.p(u1, y0, d1), f.p(u1, y0, d0), f.p(u1, y1, d0), f.p(u1, y1, d1)], uv(d1, d0, y0, y1), cor);
      if (lados.includes('t')) self.quad(mat, [f.p(u0, y1, d1), f.p(u1, y1, d1), f.p(u1, y1, d0), f.p(u0, y1, d0)], uv(u0, u1, d1, d0), cor);
      if (lados.includes('b')) self.quad(mat, [f.p(u0, y0, d0), f.p(u1, y0, d0), f.p(u1, y0, d1), f.p(u0, y0, d1)], uv(u0, u1, d0, d1), cor.map((c) => c * 0.62));
    },
    malhas(material, aoCriar) {
      return [...baldes.values()].map((b) => {
        const g = new THREE.BufferGeometry();
        for (const [nome, lista, n] of [['position', b.pos, 3], ['normal', b.nor, 3], ['uv', b.uv, 2], ['color', b.cor, 3]]) g.setAttribute(nome, new THREE.BufferAttribute(new Float32Array(lista), n));
        const m = new THREE.Mesh(g, material(b.mat)); m.name = `lisboa-${b.setor}-${b.mat}`; m.userData.mat = b.mat; aoCriar(m); return m;
      });
    },
  };
  return self;
}

/* Face vertical de `a` até `b` (x, z), da esquerda para a direita de quem olha de fora. */
export function face(a, b) {
  const w = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / w, uz = (b[1] - a[1]) / w, nx = -uz, nz = ux;
  return { w, ux, uz, nx, nz, p: (u, y, d = 0) => [a[0] + ux * u + nx * d, y, a[1] + uz * u + nz * d], trecho: (u0, u1) => face([a[0] + ux * u0, a[1] + uz * u0], [a[0] + ux * u1, a[1] + uz * u1]) };
}
const FACES = { L: (e) => face([e.x1, e.z1], [e.x1, e.z0]), O: (e) => face([e.x0, e.z0], [e.x0, e.z1]), S: (e) => face([e.x0, e.z1], [e.x1, e.z1]), N: (e) => face([e.x1, e.z0], [e.x0, e.z0]) };

export const semente = (texto) => { let h = 2166136261; for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };

const CORES = {
  praca: [0xf6efdc, 0xf3e3b8, 0xefe8da, 0xf0d9a0, 0xf5ead0, 0xf2dcc8],
  beco: [0xe8b95a, 0xe59c86, 0xf3ead8, 0x9fc0d2, 0xd97f62, 0xf0d28a, 0xb8cfb4, 0xf4efe4],
};
const AZULEJOS = ['azulejo-azul', 'azulejo-verde', 'azulejo-flor'];
const LOJAS = { praca: ['cafe', 'porta', 'farmacia', 'livraria', 'portaverde', 'pasteis', 'retrosaria', 'ginjinha', 'portaazul', 'loucas', 'bacalhau', 'mercearia'], beco: ['portaazul', 'fechada', 'ginjinha', 'porta', 'mercearia', 'portaverde', 'loucas', 'fechada', 'bacalhau', 'portaazul', 'retrosaria', 'porta', 'pasteis'] };
const PORTAS = new Set(['porta', 'portaverde', 'portaazul']);
const LONAS = [[0x9e2b25, 0xf4ecd8], [0x1f5a3c, 0xf4ecd8], [0xc98a1b, 0xf6efdc], [0x24507a, 0xf4ecd8]];

/* Parede com pé encardido e sombra debaixo da cornija, na cor do vértice. */
function parede(t, mat, f, u0, u1, y0, y1, tinta, { pe = true, topo = true } = {}) {
  const cor = (k, frio = 1) => [tinta[0] * k, tinta[1] * k * (frio + (1 - frio) * 0.5), tinta[2] * k * frio], faixas = [[y0, pe ? 0.7 : 1, pe ? 0.93 : 1]];
  if (pe && y1 - y0 > 2.4) faixas.push([y0 + 0.5, 0.86, 0.97], [y0 + 1.9, 1, 1]);
  if (topo && y1 - y0 > 1.6) faixas.push([y1 - 0.75, 1, 1], [y1, 0.7, 1]); else faixas.push([y1, 1, 1]);
  const m = LADRILHO[mat];
  for (let k = 0; k + 1 < faixas.length; k++) {
    const [a, ka, fa] = faixas[k], [b, kb, fb] = faixas[k + 1], ca = cor(ka, fa), cb = cor(kb, fb);
    t.quad(mat, [f.p(u0, a), f.p(u1, a), f.p(u1, b), f.p(u0, b)], [[u0 / m, -a / m], [u1 / m, -a / m], [u1 / m, -b / m], [u0 / m, -b / m]], [ca, ca, cb, cb]);
  }
}

function vao(t, f, tipo, u, y, alto, { moldura = 0.17, verga = false, cor = CLARO } = {}) {
  const v = VAOS[tipo], w = alto * v.aspecto / 2;
  t.quad('vaos', [f.p(u - w, y, 0.035), f.p(u + w, y, 0.035), f.p(u + w, y + alto, 0.035), f.p(u - w, y + alto, 0.035)], [[v.u0, v.v1], [v.u1, v.v1], [v.u1, v.v0], [v.u0, v.v0]], cor);
  if (!moldura) return w;
  t.relevo('lioz', f, u - w - moldura, u - w + 0.02, y, y + alto, 0, 0.13, CLARO, 'ed'); t.relevo('lioz', f, u + w - 0.02, u + w + moldura, y, y + alto, 0, 0.13, CLARO, 'ed');
  t.relevo('lioz', f, u - w - moldura, u + w + moldura, y + alto - 0.02, y + alto + moldura * 1.2, 0, 0.15, CLARO, 'edb');
  if (verga) t.relevo('lioz', f, u - w - moldura - 0.1, u + w + moldura + 0.1, y + alto + moldura * 1.2, y + alto + moldura * 1.2 + 0.12, 0, 0.3, CLARO, 'edb');
  return w;
}

function sacada(t, f, u0, u1, y, sai = 0.62) {
  t.relevo('lioz', f, u0, u1, y - 0.16, y, 0, sai);
  for (const u of [u0 + 0.18, u1 - 0.36]) t.relevo('lioz', f, u, u + 0.18, y - 0.46, y - 0.16, 0, sai * 0.55, CLARO, 'edb');
  const d = sai - 0.05, alto = 1.02, barra = (p0, p1, w) => t.quad('grade', [[...p0], [...p1], [p1[0], y + alto, p1[2]], [p0[0], y + alto, p0[2]]], [[0, 1], [w, 1], [w, 0], [0, 0]]);
  barra(f.p(u0 + 0.04, y, d), f.p(u1 - 0.04, y, d), Math.max(1, Math.round(u1 - u0))); barra(f.p(u0 + 0.04, y, 0), f.p(u0 + 0.04, y, d), sai); barra(f.p(u1 - 0.04, y, d), f.p(u1 - 0.04, y, 0), sai);
}

/* Toldo de lona: cai em barriga, tem barra em meia-lua por listra, lados fechados e armação de ferro. */
function toldo(t, f, u, largo, y, [a, b], sai = 1.35, cai = 0.5) {
  const n = Math.max(4, Math.round(largo / 0.36)), ca = linear(a), cb = linear(b), passos = 3, recorte = 4, e0 = u - largo / 2, e1 = u + largo / 2;
  const lona = (s) => [y - cai * s - 0.07 * Math.sin(Math.PI * s), 0.06 + (sai - 0.06) * s], uv = [[0, 1], [1, 1], [1, 0], [0, 0]];
  for (let k = 0; k < n; k++) {
    const u0 = e0 + largo * k / n, u1 = u0 + largo / n, c = k % 2 ? cb : ca, tom = (v) => c.map((x) => x * v);
    for (let j = 0; j < passos; j++) { const [ya, da] = lona(j / passos), [yb, db] = lona((j + 1) / passos), luz = [0.95, 1, 0.92][j]; t.quad('lona', [f.p(u0, yb, db), f.p(u1, yb, db), f.p(u1, ya, da), f.p(u0, ya, da)], uv, tom(luz)); }
    for (let j = 0; j < recorte; j++) { const ua = u0 + (u1 - u0) * j / recorte, ub = u0 + (u1 - u0) * (j + 1) / recorte, barra = (q) => y - cai - 0.14 - 0.1 * Math.sin(Math.PI * q / recorte); t.quad('lona', [f.p(ua, barra(j), sai), f.p(ub, barra(j + 1), sai), f.p(ub, y - cai, sai), f.p(ua, y - cai, sai)], uv, [tom(0.72), tom(0.72), tom(0.86), tom(0.86)]); }
  }
  for (const e of [e0, e1]) {
    const ponta = e === e0 || n % 2 ? ca : cb;
    for (let j = 0; j < passos; j++) { const [ya, da] = lona(j / passos), [yb, db] = lona((j + 1) / passos); t.quad('lona', [f.p(e, y - cai, da), f.p(e, y - cai, db), f.p(e, yb, db), f.p(e, ya, da)], uv, ponta.map((v) => v * 0.8), [-f.ux, 0, -f.uz]); }
    for (let j = 0; j < 8; j++) { const d = (q) => 0.06 + (sai - 0.06) * q / 8, barra = (q) => y - cai - 0.14 - 0.1 * Math.sin(Math.PI * (q - (j & ~3)) / 4); t.quad('lona', [f.p(e, barra(j), d(j)), f.p(e, barra(j + 1), d(j + 1)), f.p(e, y - cai, d(j + 1)), f.p(e, y - cai, d(j))], uv, ponta.map((v) => v * 0.74), [-f.ux, 0, -f.uz]); }
    const dentro = e === e0 ? e + 0.03 : e - 0.06; t.relevo('ferro', f, dentro, dentro + 0.03, y - cai - 0.03, y - cai, 0, sai);
  }
  t.relevo('ferro', f, e0, e1, y - cai - 0.03, y - cai + 0.01, sai - 0.05, sai - 0.02);
}

const TERREO = 4.12, ANDAR = 3.72;

/* Uma casa vista por uma face: térreo rusticado com lojas, andares nobres e cornija. */
function fachadaDaCasa(t, f, casa, estilo, y0, topo, sorte) {
  const { w } = f, { tinta, azul } = casa, base = y0 + TERREO, andares = Math.max(1, Math.round((topo - base) / ANDAR)), passo = (topo - base) / andares, liso = estilo === 'passagem';
  const vaos = Math.max(1, Math.round((w - 0.9) / (estilo === 'praca' ? 3.1 : 2.9))), folga = (w - 0.9) / vaos, centro = (k) => 0.45 + folga * (k + 0.5);
  parede(t, 'rustico', f, 0, w, y0, base, estilo === 'praca' ? CLARO : [0.96, 0.95, 0.93]);
  if (w < 1.2) { parede(t, 'reboco', f, 0, w, base, topo, tinta, { pe: false }); return; }
  parede(t, azul || 'reboco', f, 0, w, base, topo, azul ? CLARO : tinta, { pe: false });
  t.relevo('lioz', f, 0, w, base - 0.02, base + 0.24, 0, 0.16, CLARO, 'b');
  for (const [a, b] of [[0, 0.42], [w - 0.42, w]]) t.relevo('lioz', f, a, b, base + 0.24, topo - 0.42, 0, 0.08, CLARO, 'ed');
  t.relevo('lioz', f, 0, w, topo - 0.42, topo - 0.16, 0, 0.2, CLARO, 'b'); t.relevo('lioz', f, 0, w, topo - 0.16, topo + 0.08, 0, 0.46, CLARO, 'edb');

  const lojas = LOJAS[estilo === 'praca' ? 'praca' : 'beco'], rua = `${t.setor}|${Math.round(f.nx)}|${Math.round(f.nz)}`, ja = (t.lojas ||= new Map()), inicio = ja.get(rua) ?? Math.floor(semente(rua)() * lojas.length); ja.set(rua, inicio + vaos);
  for (let k = 0; k < vaos && !liso; k++) {
    const tipo = lojas[(inicio + k) % lojas.length], alto = PORTAS.has(tipo) ? 2.9 : 3.05, meio = vao(t, f, tipo, centro(k), y0 + 0.02, alto, { moldura: 0.2 });
    if (!PORTAS.has(tipo) && tipo !== 'fechada' && sorte() < (estilo === 'praca' ? 0.6 : 0.3)) toldo(t, f, centro(k), meio * 2 + 0.5, y0 + 3.62, LONAS[Math.floor(sorte() * LONAS.length)]);
  }
  const corrida = estilo === 'praca' && sorte() < 0.4;
  for (let a = 0; a < andares; a++) {
    const y = base + passo * a, nobre = a === 0 && !liso, alto = nobre ? 2.55 : a === andares - 1 ? 1.75 : 2.15;
    if (a && a < andares) t.relevo('lioz', f, 0.42, w - 0.42, y - 0.08, y + 0.12, 0, 0.09, CLARO, 'tb');
    for (let k = 0; k < vaos; k++) {
      const comSacada = nobre || (!liso && a === 1 && (k + a) % 2 === casa.par), piso = comSacada ? y + 0.42 : y + 0.95;
      const meio = vao(t, f, comSacada ? 'sacada' : 'guilhotina', centro(k), piso, comSacada ? Math.max(alto, 2.4) : alto, { verga: nobre });
      if (comSacada && !(corrida && nobre)) sacada(t, f, centro(k) - meio - 0.42, centro(k) + meio + 0.42, piso);
      else if (!comSacada) t.relevo('lioz', f, centro(k) - meio - 0.24, centro(k) + meio + 0.24, piso - 0.13, piso + 0.02, 0, 0.2, CLARO, 'edb');
    }
    if (corrida && nobre) sacada(t, f, centro(0) - 1.2, centro(vaos - 1) + 1.2, y + 0.42);
  }
}

/* Mansarda: `recua` diz em que lados o telhado inclina; lado colado em outro prédio sobe reto. */
function telhado(t, x0, x1, z0, z1, y, recua, sorte, faces) {
  const beira = 0.42, r = (lado, m) => (recua.has(lado) ? m : 0), anel = (m, h) => ({ x0: x0 + r('O', m), x1: x1 - r('L', m), z0: z0 + r('N', m), z1: z1 - r('S', m), y: y + h });
  const largo = Math.min(x1 - x0, z1 - z0), cume = largo / 2 - 0.05, aneis = [anel(-beira, 0.02), anel(0.95, 2.35), anel(Math.min(cume, 5.2), 4.4)], m = LADRILHO.telha, tom = 0.86 + sorte() * 0.24, cor = [tom, tom * (0.95 + sorte() * 0.07), tom * (0.9 + sorte() * 0.1)];
  for (let k = 0; k < 2; k++) {
    const a = aneis[k], b = aneis[k + 1], q = (p0, p1, p2, p3, u0, u1) => { const alto = Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]); t.quad('telha', [p0, p1, p2, p3], [[u0 / m, 0], [u1 / m, 0], [u1 / m, -alto / m], [u0 / m, -alto / m]], cor); };
    q([a.x0, a.y, a.z1], [a.x1, a.y, a.z1], [b.x1, b.y, b.z1], [b.x0, b.y, b.z1], a.x0, a.x1); q([a.x1, a.y, a.z0], [a.x0, a.y, a.z0], [b.x0, b.y, b.z0], [b.x1, b.y, b.z0], -a.x1, -a.x0);
    q([a.x1, a.y, a.z1], [a.x1, a.y, a.z0], [b.x1, b.y, b.z0], [b.x1, b.y, b.z1], -a.z1, -a.z0); q([a.x0, a.y, a.z0], [a.x0, a.y, a.z1], [b.x0, b.y, b.z1], [b.x0, b.y, b.z0], a.z0, a.z1);
  }
  const c = aneis[2]; t.plano('telha', c.x0, c.x1, c.z0, c.z1, c.y, cor);
  for (const f of faces) {
    const n = Math.max(1, Math.round(f.w / 5.6));
    for (let k = 0; k < n; k++) {
      const u = f.w * (k + 0.5) / n, y0 = y + 0.4;
      t.relevo('reboco', f, u - 0.72, u + 0.72, y0, y0 + 1.72, -1.6, -0.12, CLARO); vao(t, { ...f, p: (a, b, d) => f.p(a, b, d - 0.12) }, 'guilhotina', u, y0 + 0.2, 1.32, { moldura: 0.12 });
      for (const s of [-1, 1]) { const p = [f.p(u + s * 0.9, y0 + 1.66, 0.06), f.p(u, y0 + 2.2, 0.06), f.p(u, y0 + 2.2, -1.9), f.p(u + s * 0.9, y0 + 1.66, -1.9)]; t.quad('telha', s < 0 ? p : [p[1], p[0], p[3], p[2]], [[0, 0], [0.5, 0], [0.5, 0.9], [0, 0.9]], cor); }
      t.quad('reboco', [f.p(u - 0.8, y0 + 1.7, -0.1), f.p(u + 0.8, y0 + 1.7, -0.1), f.p(u, y0 + 2.18, -0.1), f.p(u, y0 + 2.18, -0.1)], [[0, 0], [0.5, 0], [0.25, 0.2], [0.25, 0.2]]);
    }
  }
  if (x1 - x0 > 5 && z1 - z0 > 5) { const cx = x0 + (x1 - x0) * (0.3 + sorte() * 0.4), cz = z0 + (z1 - z0) * (0.3 + sorte() * 0.4); t.caixa('reboco', cx - 0.45, cx + 0.45, y + 2.4, y + 5.6, cz - 0.7, cz + 0.7, [0.86, 0.82, 0.76]); t.caixa('telha', cx - 0.55, cx + 0.55, y + 5.6, y + 5.75, cz - 0.8, cz + 0.8, cor); }
}

const SETOR = (e) => (e.x1 <= -20 ? 'oeste' : e.x0 >= 20 ? 'leste' : e.z0 < 0 ? 'norte' : 'sul');

export function ergueCasario(t, predios) {
  for (const e of predios) {
    t.setor = SETOR(e);
    const sorte = semente(e.id), emZ = e.z1 - e.z0 >= e.x1 - e.x0, [a, b] = emZ ? [e.z0, e.z1] : [e.x0, e.x1], cortes = [a];
    while (b - cortes.at(-1) > 15) cortes.push(cortes.at(-1) + 8.6 + Math.round(sorte() * 3) * 1.45);
    cortes.push(b);
    let ultima = -1;
    for (let k = 0; k + 1 < cortes.length; k++) {
      const c = emZ ? { ...e, z0: cortes[k], z1: cortes[k + 1] } : { ...e, x0: cortes[k], x1: cortes[k + 1] }, doBeco = Object.values(e.faces).every((f) => f.estilo !== 'praca'), pontaA = k === 0, pontaB = k + 2 === cortes.length;
      const topo = e.alto + (Math.round(sorte() * 2) - 1) * 0.9, visiveis = [], recua = new Set(emZ ? ['L', 'O'] : ['N', 'S']);
      if (pontaA) recua.add(emZ ? 'N' : 'O'); if (pontaB) recua.add(emZ ? 'S' : 'L');
      for (const [lado, { y, estilo }] of Object.entries(e.faces)) {
        const f = FACES[lado](c), dePonta = emZ ? 'NS'.includes(lado) : 'LO'.includes(lado);
        if (dePonta && !((lado === 'N' || lado === 'O') ? pontaA : pontaB)) continue;
        const paleta = CORES[estilo === 'praca' ? 'praca' : 'beco']; let i = Math.floor(sorte() * paleta.length); if (i === ultima) i = (i + 1) % paleta.length; ultima = i;
        const azul = sorte() < (estilo === 'praca' ? 0.22 : estilo === 'beco' ? 0.55 : 0.4) ? AZULEJOS[Math.floor(sorte() * 3)] : null;
        fachadaDaCasa(t, f, { tinta: linear(paleta[i]), azul, par: k % 2 }, estilo, y, topo, sorte); if (estilo !== 'passagem') visiveis.push(f);
      }
      /* Parede-meia: aparece onde a casa vizinha é mais baixa. */
      for (const lado of emZ ? 'NS' : 'LO') { const f = FACES[lado](c); t.pano('reboco', f, 0, f.w, e.alto - 1.2, topo + 0.02, -0.02, linear(doBeco ? 0xd9c7a8 : 0xe6dac2)); }
      telhado(t, c.x0, c.x1, c.z0, c.z1, topo, recua, sorte, visiveis);
    }
  }
}
