/* Invasão do Morro: junta face por face em uma malha por tipo e faixa do morro, com as medidas que o kit favela lê.
   Cada face leva o lugar dela na parede, o piso na frente e a matéria; quem desenha é kit_favela_costura.js. */
import * as THREE from 'three';
import { noTerreno } from './map_invasao_morro_planta.js';
import { MATERIA } from './kit_favela_costura.js';

const FAIXAS = [[-42, 'avenida'], [-18.4, 'baixo'], [18.4, 'quadra'], [35.6, 'vista'], [Infinity, 'alto']], SEM_PE = -99, MEIA_MAX = 4.5;
/* A cadeia do shader despacha por id: matéria fora de MATERIA viraria outra em silêncio. */
const DECLARADAS = new Set(Object.values(MATERIA));
/* `solido` para tiro e faz sombra; `chao` não faz sombra; `enfeite` só faz sombra; `detalhe` nem uma coisa nem outra. */
export const TIPOS = Object.freeze({ solido: [true, true], chao: [true, false], enfeite: [false, true], detalhe: [false, false] });

export const tom = (c, k) => Object.assign([c[0] * k, c[1] * k, c[2] * k], { m: c.m });
export const sorteDe = (x, y) => Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;

export function pincel() {
  const baldes = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const self = {
    faixa: 'quadra', sorte: 0.37,
    naFaixa(y) { self.faixa = FAIXAS.find(([ate]) => y < ate)[1]; return self; },
    ponto(x, y, z) { const [X, Z] = noTerreno(x, y); return [X, z, Z]; },
    /* Três ou quatro cantos em sentido anti-horário vistos de fora. `f`: a face inteira de que este pedaço faz parte.
       `u` metros de cada canto ao longo dela, `w` largura, `base` e `topo` alturas, `v` e `d` o mesmo que `u` e `w` na outra direção de um piso, `pe` piso na frente, `m` matéria, `sorte` de 0 a 1, `n` normal por canto, para o que é redondo. */
    quad(tipo, p, cor, f = {}) {
      const k = `${self.faixa}-${tipo}`; if (!baldes.has(k)) baldes.set(k, { nome: k, tipo, pos: [], nor: [], cor: [], face: [], fio: [], idx: [] });
      const o = baldes.get(k), n = p.length, q = p[3] || p[2], v0 = o.pos.length / 3;
      a.set(p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]); b.set(q[0] - p[1][0], q[1] - p[1][1], q[2] - p[1][2]); a.cross(b).normalize();
      const deitada = Math.abs(a.y) > 0.6, r = Math.hypot(a.x, a.z) || 1, tx = deitada ? 1 : a.z / r, tz = deitada ? 0 : -a.x / r, corre = p.map((c) => c[0] * tx + c[2] * tz), sobe = p.map((c) => (deitada ? c[2] : c[1]));
      const c0 = Math.min(...corre), w = f.w ?? Math.max(...corre) - c0, base = f.base ?? Math.min(...sobe), topo = f.topo ?? Math.max(...sobe), hy = f.v ? f.d / 2 : deitada ? (topo - base) / 2 : Math.min(MEIA_MAX, (topo - base) / 2), m = f.m ?? cor.m ?? MATERIA.liso, s = f.sorte ?? self.sorte;
      if (!DECLARADAS.has(m)) throw new Error(`matéria ${m} fora de MATERIA (face ${tipo})`);
      for (let i = 0; i < n; i++) {
        o.pos.push(...p[i]); o.nor.push(...(f.n ? f.n[i] : [a.x, a.y, a.z])); o.cor.push(cor[0], cor[1], cor[2]);
        o.face.push((f.u ? f.u[i] : corre[i] - c0) - w / 2, f.v ? f.v[i] - hy : hy - (topo - sobe[i]), w / 2, hy); o.fio.push(corre[i], Array.isArray(f.pe) ? f.pe[i] : f.pe ?? SEM_PE, s, m);
      }
      o.idx.push(v0, v0 + 1, v0 + 2); if (n === 4) o.idx.push(v0, v0 + 2, v0 + 3);
    },
    /* Tampo de `p` [x, y, ...] em leque, com altura fixa ou por ponto. */
    tampo(tipo, p, z, cor, paraBaixo = false, f = {}) {
      const alt = typeof z === 'function' ? z : () => z, v = (i) => self.ponto(p[i * 2], p[i * 2 + 1], alt(p[i * 2], p[i * 2 + 1])), t = THREE.ShapeUtils.triangulateShape(Array.from({ length: p.length / 2 }, (_, i) => new THREE.Vector2(p[i * 2], p[i * 2 + 1])), []);
      const area = (i, j, k) => (p[j * 2] - p[i * 2]) * (p[k * 2 + 1] - p[i * 2 + 1]) - (p[k * 2] - p[i * 2]) * (p[j * 2 + 1] - p[i * 2 + 1]);
      for (const [i, j, k] of t) self.quad(tipo, ((area(i, j, k) > 0) !== paraBaixo ? [i, j, k] : [i, k, j]).map(v), cor, f);
    },
    prisma(tipo, p, z0, z1, cor, { topo = true, base = false, corTopo = cor, pe } = {}) {
      const area = p.reduce((s, _, i) => (i % 2 ? s : s + p[i] * p[(i + 3) % p.length] - p[(i + 2) % p.length] * p[i + 1]), 0), alt = typeof z1 === 'function' ? z1 : () => z1, sorte = sorteDe(p[0], p[1]);
      for (let i = 0; i < p.length; i += 2) {
        const j = (i + 2) % p.length, [x0, y0, x1, y1] = area > 0 ? [p[i], p[i + 1], p[j], p[j + 1]] : [p[j], p[j + 1], p[i], p[i + 1]], w = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(w / 8)), plano = typeof z1 !== 'function', chao = typeof pe === 'function' ? pe((x0 + x1) / 2 + (y1 - y0) / w * 0.4, (y0 + y1) / 2 - (x1 - x0) / w * 0.4) : pe;
        for (let k = 0; k < n; k++) { const q = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t], c = q(k / n), d = q((k + 1) / n), u0 = w * k / n, u1 = w * (k + 1) / n; self.quad(tipo, [self.ponto(...c, z0), self.ponto(...d, z0), self.ponto(...d, alt(...d)), self.ponto(...c, alt(...c))], cor, { u: [u0, u1, u1, u0], w, base: plano ? z0 : undefined, topo: plano ? z1 : undefined, pe: chao, sorte }); }
      }
      if (topo) self.tampo(tipo, p, z1, corTopo, false, { sorte });
      if (base) self.tampo(tipo, p, z0, tom(cor, 0.7), true, { sorte });
    },
    caixa(tipo, x0, x1, y0, y1, z0, z1, cor, extra) { self.prisma(tipo, [x0, y0, x1, y0, x1, y1, x0, y1], z0, z1, cor, extra); },
    cilindro(tipo, x, y, z, r, alto, cor, { r2 = r, lados = 12, topo = true, base = false, redondo = false } = {}) {
      const [cx, cz] = noTerreno(x, y), v = (i, q, h) => { const t = i / lados * Math.PI * 2; return [cx + Math.cos(t) * q, h, cz - Math.sin(t) * q]; }, w = Math.PI * 2 * r, sorte = sorteDe(x, y);
      const lisa = (i) => { const a = i / lados * Math.PI * 2, l = Math.hypot(alto, r - r2); return [Math.cos(a) * alto / l, (r - r2) / l, -Math.sin(a) * alto / l]; };
      for (let i = 0; i < lados; i++) {
        const u0 = w * i / lados, u1 = w * (i + 1) / lados;
        self.quad(tipo, [v(i, r, z), v(i + 1, r, z), v(i + 1, r2, z + alto), v(i, r2, z + alto)], cor, { u: [u0, u1, u1, u0], w, sorte, n: redondo ? [lisa(i), lisa(i + 1), lisa(i + 1), lisa(i)] : undefined });
        if (topo) self.quad(tipo, [[cx, z + alto, cz], v(i, r2, z + alto), v(i + 1, r2, z + alto)], cor, { sorte });
        if (base) self.quad(tipo, [[cx, z, cz], v(i + 1, r, z), v(i, r, z)], tom(cor, 0.7), { sorte });
      }
    },
    malhas(material, aoCriar) {
      return [...baldes.values()].map((o) => {
        const g = new THREE.BufferGeometry();
        for (const [nome, lista, n] of [['position', o.pos, 3], ['normal', o.nor, 3], ['color', o.cor, 3], ['kfFace', o.face, 4], ['kfFio', o.fio, 4]]) g.setAttribute(nome, new THREE.BufferAttribute(new Float32Array(lista), n));
        g.setIndex(o.idx); g.computeBoundingSphere();
        const m = new THREE.Mesh(g, material); m.name = `invasao-${o.nome}`; m.userData.tipo = o.tipo; aoCriar(m); return m;
      });
    },
  };
  return self;
}
