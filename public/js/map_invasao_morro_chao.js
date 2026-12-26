/* Invasão do Morro: em que altura se pisa e o que segura o corpo, tirados das tabelas da planta. */
import { PISOS, LAJES, VAOS, ESCADAS, RUA, RUA_MEIA, CASAS, BLOCOS, CILINDROS, MURETAS, OBJETOS, noTerreno, naPlanta, giroEm } from './map_invasao_morro_planta.js';

const FOLGA = 0.05, SOBE = 0.55, LADO = 4, TELHA = 0.16;
/* [comprimento, largura, altura] de cada objeto. */
export const MEDIDAS = {
  bus: [11, 2.5, 3.1], blindado: [6.2, 2.5, 2.75], carro: [4.1, 1.7, 1.4], kombi: [4.4, 1.8, 1.95], jersey: [2.6, 0.6, 1], muro: [3.2, 0.25, 1.95], tijolos: [2.2, 1.1, 1.15], areia: [2.6, 0.9, 1.05],
  cacamba: [3, 1.7, 1.35], banca: [2.4, 1.6, 2.4], freezer: [1.5, 0.8, 1], sinuca: [2.4, 1.4, 0.95], tanque: [1.5, 1.5, 1.27], churrasco: [1.2, 0.8, 1.1], sofa: [2.1, 0.9, 0.9], tambor: [1.3, 0.7, 0.95],
  mesa: [1, 1, 0.75], moto: [1.9, 0.7, 1.05], caixote: [1.2, 1.2, 1.2], som: [2.6, 1, 2.2], piscina: [3, 3, 0.6], pneus: [1.2, 1.2, 1], betoneira: [1.6, 1.2, 1.5], tapume: [4, 0.16, 2.3],
};
/* Topo plano em que dá para subir; o resto (moto, areia, piscina) não vira degrau. */
const COM_TOPO = new Set(['tijolos', 'caixote', 'freezer', 'sinuca', 'cacamba', 'tanque', 'jersey', 'mesa']);

export const topoDaCasa = ([, , topo, , z1]) => z1 + (topo === 'telhado' ? TELHA : 0);
export const alturaNaEscada = ([, x0, x1, y0, y1, z0, z1, eixo], x, y) => { const t = eixo === 'x' ? (x - x0) / (x1 - x0) : (y - y0) / (y1 - y0); return z0 + (z1 - z0) * Math.max(0, Math.min(1, t)); };
/* Ponto mais perto do eixo da rua: [distância, altura]. */
const naRua = (x, y) => {
  let perto = Infinity, z = 0;
  for (let i = 0; i + 1 < RUA.length; i++) {
    const [ax, ay, az] = RUA[i], [bx, by, bz] = RUA[i + 1], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), d = (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2;
    if (d < perto) { perto = d; z = az + (bz - az) * t; }
  }
  return [Math.sqrt(perto), z];
};
const dentroDe = (p, x, y) => {
  let d = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d;
  return d;
};

/* `caminho` separa piso de rota (nó de robô) de telhado e tampo de objeto, onde só se chega pulando. */
function superficies() {
  const l = [], poe = (x0, x1, y0, y1, caminho, z) => l.push({ x0: x0 - FOLGA, x1: x1 + FOLGA, y0: y0 - FOLGA, y1: y1 + FOLGA, caminho, z });
  for (const [, x0, x1, y0, y1, z] of PISOS) poe(x0, x1, y0, y1, 2, () => z);
  for (const [, x0, x1, y0, y1, z] of LAJES) poe(x0, x1, y0, y1, 2, () => z);
  for (const e of ESCADAS) poe(e[1], e[2], e[3], e[4], 2, (x, y) => alturaNaEscada(e, x, y));
  const xs = RUA.map((p) => p[0]), ys = RUA.map((p) => p[1]);
  poe(Math.min(...xs) - RUA_MEIA, Math.max(...xs) + RUA_MEIA, Math.min(...ys) - RUA_MEIA, Math.max(...ys) + RUA_MEIA, 2, (x, y) => { const [d, z] = naRua(x, y); return d <= RUA_MEIA + FOLGA ? z : null; });
  for (const c of CASAS) { const p = c[5], a = p.filter((_, i) => !(i % 2)), b = p.filter((_, i) => i % 2), z = topoDaCasa(c); poe(Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b), 1, (x, y) => (dentroDe(p, x, y) ? z : null)); }
  return l;
}

export function chaoDoMorro() {
  const celulas = new Map(), chave = (i, k) => (i + 500) * 1000 + k + 500;
  const guarda = (s) => { for (let i = Math.floor(s.x0 / LADO); i <= Math.floor(s.x1 / LADO); i++) for (let k = Math.floor(s.y0 / LADO); k <= Math.floor(s.y1 / LADO); k++) { const c = chave(i, k); if (!celulas.has(c)) celulas.set(c, []); celulas.get(c).push(s); } };
  superficies().forEach(guarda);
  /* Sem `yRef`, a superfície de cima; com ele, a mais alta que um passo alcança, ou a de baixo de todas. */
  const alturaNaPlanta = (x, y, yRef) => {
    const teto = yRef === undefined ? Infinity : yRef + SOBE; let alto = -Infinity, baixo = Infinity;
    for (const s of celulas.get(chave(Math.floor(x / LADO), Math.floor(y / LADO))) || []) {
      if (x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1 || (!s.caminho && yRef === undefined)) continue;
      const z = s.z(x, y);
      if (z === null) continue;
      if (z <= teto && z > alto) alto = z;
      if (z < baixo) baixo = z;
    }
    return alto > -Infinity ? alto : baixo < Infinity ? baixo : 0;
  };
  /* Alturas de caminho num ponto do jogo, da mais baixa para a mais alta, sem telhado, objeto nem o que ficou dentro de casa. */
  const pisosEm = (X, Z) => {
    const [x, y] = naPlanta(X, Z), zs = []; let casa = -Infinity;
    for (const s of celulas.get(chave(Math.floor(x / LADO), Math.floor(y / LADO))) || []) {
      if (!s.caminho || x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) continue;
      const z = s.z(x, y);
      if (z === null) continue;
      if (s.caminho === 2) zs.push(z); else casa = z;
    }
    return zs.sort((a, b) => a - b).filter((z, i) => z > casa - 0.01 && (i + 1 === zs.length || zs[i + 1] - z > 2));
  };
  const groundHeightAt = (X, Z, yRef) => { const [x, y] = naPlanta(X, Z); return alturaNaPlanta(x, y, yRef); };
  return { groundHeightAt, pisosEm, alturaNaPlanta, guarda };
}

/* Caixa girada do jogo com centro no ponto da planta. */
function caixa(cx, cz, ry, hx, hz, minY, maxY, dono) {
  const cos = Math.cos(ry), sin = Math.sin(ry), ax = Math.abs(hx * cos) + Math.abs(hz * sin), az = Math.abs(hx * sin) + Math.abs(hz * cos);
  return { minX: cx - ax, maxX: cx + ax, minY, maxY, minZ: cz - az, maxZ: cz + az, ry: ry || 1e-6, cos, sin, cx, cz, hx, hz, dono };
}
/* Parede reta entre dois pontos da planta, repartida para acompanhar a curva; `para` empurra a espessura para dentro da casa. */
function parede(l, x0, y0, x1, y1, esp, minY, maxY, dono, para = 0) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8));
  for (let i = 0; i < n; i++) {
    const [ax, az] = noTerreno(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n), [bx, bz] = noTerreno(x0 + (x1 - x0) * (i + 1) / n, y0 + (y1 - y0) * (i + 1) / n), w = Math.hypot(bx - ax, bz - az), ry = Math.atan2(az - bz, bx - ax), nx = Math.sin(ry) * para, nz = Math.cos(ry) * para;
    l.push(caixa((ax + bx) / 2 + nx, (az + bz) / 2 + nz, ry, w / 2, esp / 2, minY, maxY, dono));
  }
}
const ESPESSA = 0.4, BASE = -1;
/* Contorno em sentido anti-horário na planta: o lado de dentro fica à esquerda de quem anda. */
function contorno(l, p, minY, maxY, dono) {
  let area = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) area += p[j] * p[i + 1] - p[i] * p[j + 1];
  for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; parede(l, p[i], p[i + 1], p[j], p[j + 1], ESPESSA, minY, maxY, dono, area > 0 ? -ESPESSA / 2 : ESPESSA / 2); }
}

export function corposDoMorro({ alturaNaPlanta, guarda }) {
  const l = [];
  for (const c of CASAS) contorno(l, c[5], c[3], topoDaCasa(c), 'casa');
  for (const [, x0, x1, y0, y1, z0, z1, cor, corpo] of BLOCOS) {
    if (!corpo || z0 - alturaNaPlanta((x0 + x1) / 2, (y0 + y1) / 2, 30) > 5.5) continue;
    const dx = x1 - x0, dy = y1 - y0, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    if (Math.min(dx, dy) > 1) contorno(l, [x0, y0, x1, y0, x1, y1, x0, y1], z0, z1, cor);
    else if (dx >= dy) parede(l, x0, my, x1, my, dy, z0, z1, cor); else parede(l, mx, y0, mx, y1, dx, z0, z1, cor);
  }
  for (const k of VAOS) { const [, x0, x1, y0, y1, z] = LAJES[k]; parede(l, (x0 + x1) / 2, y0, (x0 + x1) / 2, y1, x1 - x0, z - 0.25, z, 'laje'); }
  for (const [, x, y, z, r, alto] of CILINDROS) if (z < 20) { const [cx, cz] = noTerreno(x, y); l.push(caixa(cx, cz, giroEm(x, y), r * 0.9, r * 0.9, z + BASE, z + alto, 'pilar')); }
  for (const [, x0, y0, x1, y1, z, h] of MURETAS) parede(l, x0, y0, x1, y1, 0.18, z - 0.3, z + h, 'mureta');
  for (const e of ESCADAS) {
    const [, x0, x1, y0, y1, , , eixo] = e, emX = eixo === 'x', n = 6;
    for (const lado of [0, 1]) for (let i = 0; i < n; i++) {
      const v = (t) => (emX ? [x0 + (x1 - x0) * t, lado ? y1 - 0.08 : y0 + 0.08] : [lado ? x1 - 0.08 : x0 + 0.08, y0 + (y1 - y0) * t]), a = v(i / n), b = v((i + 1) / n);
      parede(l, ...a, ...b, 0.2, BASE, alturaNaEscada(e, ...b) + 0.75, 'guarda');
    }
  }
  for (const [tipo, , x, y, graus, z] of OBJETOS) {
    const [w, d, alto] = MEDIDAS[tipo], piso = z ?? alturaNaPlanta(x, y), [cx, cz] = noTerreno(x, y), ry = giroEm(x, y, graus);
    /* Caixas cruzadas acompanham o redondo da piscina. */
    const giros = tipo === 'piscina' ? [0, 1, 2, 3] : [0], k = tipo === 'piscina' ? [Math.cos(Math.PI / 8), Math.sin(Math.PI / 8)] : [1, 1];
    for (const q of giros) l.push(caixa(cx, cz, ry + q * Math.PI / 4, w / 2 * k[0], d / 2 * k[1], piso - 0.9, piso + alto, tipo));
    if (COM_TOPO.has(tipo)) {
      const c = Math.cos(graus * Math.PI / 180), s = Math.sin(graus * Math.PI / 180), r = Math.hypot(w, d) / 2;
      guarda({ x0: x - r, x1: x + r, y0: y - r, y1: y + r, caminho: 0, z: (a, b) => (Math.abs((a - x) * c + (b - y) * s) <= w / 2 && Math.abs((b - y) * c - (a - x) * s) <= d / 2 ? piso + alto : null) });
    }
  }
  return l;
}
