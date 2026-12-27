/* Colisão, altura do chão e malha de rotas para mapa descrito em tabelas de retângulos (metros, +X leste, -Z norte). */
import { gradeColisores, candidatosColisao } from './collider_grid.js';

const RAIO_ROTA = 0.44;
const DEGRAU = 0.3;
const PASSO_GRADE = 4.2;

/* Caixa girada em torno do próprio `cx, cz`, na mesma convenção de `rotation.y`. */
export function colisor({ x0, x1, y0, y1, z0, z1, giro, dono }) {
  const base = { minX: x0, maxX: x1, minY: y0, maxY: y1, minZ: z0, maxZ: z1, dono };
  if (!giro?.ang) return base;
  const cos = Math.cos(giro.ang), sin = Math.sin(giro.ang), hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
  const lx = (x0 + x1) / 2 - giro.cx, lz = (z0 + z1) / 2 - giro.cz;
  const cx = giro.cx + lx * cos + lz * sin, cz = giro.cz - lx * sin + lz * cos;
  const ax = Math.abs(hx * cos) + Math.abs(hz * sin), az = Math.abs(hx * sin) + Math.abs(hz * cos);
  return { ...base, minX: cx - ax, maxX: cx + ax, minZ: cz - az, maxZ: cz + az, ry: giro.ang, cos, sin, cx, cz, hx, hz };
}

/* `pisos`: { x0, x1, z0, z1, y } ou rampa { eixo, de: [pos, y], ate: [pos, y] }. Vale o mais alto. */
export function campoDePiso(pisos) {
  const LADO = 4, celulas = new Map(), chave = (i, k) => i * 1000 + k;
  for (const p of pisos) for (let i = Math.floor(p.x0 / LADO); i <= Math.floor(p.x1 / LADO); i++) for (let k = Math.floor(p.z0 / LADO); k <= Math.floor(p.z1 / LADO); k++) {
    const c = chave(i, k); if (!celulas.has(c)) celulas.set(c, []); celulas.get(c).push(p);
  }
  return (x, z) => {
    let alto = 0;
    for (const p of celulas.get(chave(Math.floor(x / LADO), Math.floor(z / LADO))) || []) {
      if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      if (!p.eixo) { alto = Math.max(alto, p.y); continue; }
      const [a, ya] = p.de, [b, yb] = p.ate, t = ((p.eixo === 'x' ? x : z) - a) / (b - a);
      alto = Math.max(alto, ya + (yb - ya) * Math.max(0, Math.min(1, t)));
    }
    return alto;
  };
}

/* `pontos`: [{x, z}] que precisam de nó próprio, o primeiro é a raiz. `rotas`: listas de [x, z].
   `pisosEm(x, z)`: alturas de caminho num ponto, para mapa com um piso passando sobre o outro. `passo`: malha dos nós; `junto`: distância mínima entre dois.
   `encarece(nodes)` devolve (j, de) => fator >= 1 do custo de entrar no nó j para quem saiu de `de`. */
export function navegacao({ colliders, groundHeightAt, limites, pontos, rotas, pisosEm, passo = PASSO_GRADE, junto = 1, encarece }) {
  const ALCANCE_ARESTA = passo * 1.45;
  const grade = gradeColisores(colliders);
  const cabe = (x, z, y) => {
    if (x < limites.minX + RAIO_ROTA || x > limites.maxX - RAIO_ROTA || z < limites.minZ + RAIO_ROTA || z > limites.maxZ - RAIO_ROTA) return false;
    const n = candidatosColisao(grade, x, z, RAIO_ROTA);
    for (let k = 0; k < n; k++) {
      const c = colliders[grade.ids[k]];
      if (y + 1.5 <= c.minY || y + 0.3 >= c.maxY) continue;
      let dx, dz;
      if (c.ry) {
        const wx = x - c.cx, wz = z - c.cz;
        dx = Math.max(0, Math.abs(wx * c.cos - wz * c.sin) - c.hx); dz = Math.max(0, Math.abs(wx * c.sin + wz * c.cos) - c.hz);
      } else { dx = Math.max(c.minX - x, 0, x - c.maxX); dz = Math.max(c.minZ - z, 0, z - c.maxZ); }
      if (dx * dx + dz * dz < RAIO_ROTA * RAIO_ROTA) return false;
    }
    return true;
  };
  const passa = (a, b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25));
    let y = a.y;
    for (let k = 1; k <= n; k++) {
      const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n, h = pisosEm ? groundHeightAt(x, z, y) : groundHeightAt(x, z);
      if (Math.abs(h - y) > DEGRAU || !cabe(x, z, h)) return false;
      y = h;
    }
    return !pisosEm || Math.abs(y - b.y) <= DEGRAU;
  };

  let nodes = [];
  const novo = (x, z) => { for (const y of pisosEm ? pisosEm(x, z) : [groundHeightAt(x, z)]) if (cabe(x, z, y) && !nodes.some((n) => (n.x - x) ** 2 + (n.z - z) ** 2 < junto * junto && Math.abs(n.y - y) < 2)) nodes.push({ x, z, y }); };
  for (const p of pontos) novo(p.x, p.z);
  for (const rota of rotas) rota.forEach(([x, z], k) => {
    const [ax, az] = rota[k - 1] || [x, z], trechos = Math.max(1, Math.ceil(Math.hypot(x - ax, z - az) / passo));
    for (let t = 1; t <= trechos; t++) novo(ax + (x - ax) * t / trechos, az + (z - az) * t / trechos);
  });
  for (let x = limites.minX + 1.2; x < limites.maxX; x += passo) for (let z = limites.minZ + 1; z < limites.maxZ; z += passo) novo(x, z);

  const celula = new Map(), chave = (i, k) => i * 1000 + k, em = (v) => Math.floor(v / ALCANCE_ARESTA);
  nodes.forEach((n, i) => { const k = chave(em(n.x), em(n.z)); if (!celula.has(k)) celula.set(k, []); celula.get(k).push(i); });
  let adj = nodes.map(() => []);
  nodes.forEach((n, i) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of celula.get(chave(em(n.x) + a, em(n.z) + b)) || [])
      if (j > i && (n.x - nodes[j].x) ** 2 + (n.z - nodes[j].z) ** 2 <= ALCANCE_ARESTA ** 2 && passa(n, nodes[j]) && passa(nodes[j], n)) { adj[i].push(j); adj[j].push(i); }
  });

  /* Só fica o que a raiz alcança: nó ilhado vira destino impossível para o bot. */
  const novoIndice = new Int32Array(nodes.length).fill(-1), fila = [0];
  novoIndice[0] = 0;
  for (let k = 0; k < fila.length; k++) for (const j of adj[fila[k]]) if (novoIndice[j] < 0) { novoIndice[j] = fila.length; fila.push(j); }
  adj = fila.map((i) => adj[i].map((j) => novoIndice[j])); nodes = fila.map((i) => nodes[i]);

  const D = (a, b) => Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
  const nearestWaypoint = (x, z, y) => {
    let melhor = 0, custo = Infinity;
    nodes.forEach((n, i) => { const c = (n.x - x) ** 2 + (n.z - z) ** 2 + (Number.isFinite(y) ? 9 * (n.y - y) ** 2 : 0); if (c < custo) { custo = c; melhor = i; } });
    return melhor;
  };
  const fator = encarece?.(nodes);
  const findPath = (de, para) => {
    if (de === para) return [para];
    const g = new Float32Array(nodes.length).fill(Infinity), antes = new Int32Array(nodes.length).fill(-1), feito = new Uint8Array(nodes.length);
    const monte = [[D(de, para), de]];
    const sobe = (item) => { let k = monte.push(item) - 1; while (k) { const p = (k - 1) >> 1; if (monte[p][0] <= item[0]) break; monte[k] = monte[p]; k = p; } monte[k] = item; };
    const desce = () => {
      const topo = monte[0], item = monte.pop();
      if (!monte.length) return topo;
      let k = 0;
      for (;;) { let f = 2 * k + 1; if (f >= monte.length) break; if (f + 1 < monte.length && monte[f + 1][0] < monte[f][0]) f++; if (monte[f][0] >= item[0]) break; monte[k] = monte[f]; k = f; }
      monte[k] = item;
      return topo;
    };
    g[de] = 0;
    while (monte.length) {
      const atual = desce()[1];
      if (atual === para) { const cam = [atual]; for (let c = antes[atual]; c !== -1; c = antes[c]) cam.push(c); return cam.reverse(); }
      if (feito[atual]) continue;
      feito[atual] = 1;
      for (const j of adj[atual]) { const t = g[atual] + D(atual, j) * (fator ? fator(j, de) : 1); if (t < g[j]) { g[j] = t; antes[j] = atual; sobe([t + D(j, para), j]); } }
    }
    return [de];
  };
  return { waypoints: { nodes, adj }, nearestWaypoint, findPath };
}
