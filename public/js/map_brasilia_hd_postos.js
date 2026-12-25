/* Onde cada peça pronta fica, lido da tabela do mapa: colisor e desenho nunca discordam da posição. */
const GRAU = Math.PI / 180, METADE = Math.PI / 2;
const miolo = (c) => ({ x: (c.x0 + c.x1) / 2, z: (c.z0 + c.z1) / 2, larg: c.x1 - c.x0, fundo: c.z1 - c.z0, ang: c.giro?.ang || 0 });
/* Sorteio fixo pela posição: a mesma árvore em toda partida e em todo cliente. */
const sorte = (x, z, k = 0) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

/* Fileira de módulos de `passo` metros ao longo do lado maior, esticados para fechar a conta sem sobra. */
function fileira(c, passo, extra = {}) {
  const m = miolo(c), deitado = m.fundo > m.larg, comp = Math.max(m.larg, m.fundo), n = Math.max(1, Math.round(comp / passo)), ang = m.ang + (deitado ? METADE : 0), mod = comp / n;
  return Array.from({ length: n }, (_, k) => { const d = -comp / 2 + mod * (k + 0.5); return { x: m.x + Math.cos(ang) * d, z: m.z - Math.sin(ang) * d, ang, ex: mod / passo, ...extra }; });
}

const UNICAS = ['stf', 'planalto', 'congresso', 'casa-cha', 'espaco-lucio-costa', 'pombal', 'museu-cidade', 'panteao', 'pira', 'mastro'];

const REPETIDAS = {
  barreira: (l) => l.colisores.flatMap((c) => fileira(c, 3.2)),
  banco: (l) => l.pisos.flatMap((c) => fileira(c, 6)),
  canteiro: (l) => l.colisores.filter((c) => c.y0 < 0.1).map((c) => { const m = miolo(c); const [larg, fundo] = [m.larg, m.fundo].sort((a, b) => b - a); return { x: m.x, z: m.z, ang: m.fundo > m.larg ? METADE : 0, ex: larg / 8, ez: fundo / 2.4 }; }),
  guarita: (l) => l.colisores.map((c) => { const m = miolo(c); return { x: m.x, z: m.z, ang: m.x < 0 ? 0 : Math.PI }; }),
  barraca: (l) => l.volumes.filter((v) => v.forma === 'cilindro').map((v) => ({ x: v.x, z: v.z, ang: v.giro.ang - 45 * GRAU })),
  onibus: (l) => l.colisores.map((c) => { const m = miolo(c); return { x: m.x, z: m.z, ang: m.ang }; }),
  luminaria: (l) => l.colisores.filter((c) => c.y1 > 5).map((c) => { const m = miolo(c); return { x: m.x, z: m.z, ang: m.x < 0 ? 0 : Math.PI }; }),
};

export function postosDasPecas(lugares) {
  const por = Object.fromEntries(lugares.map((l) => [l.id, l])), saida = {};
  for (const id of UNICAS) saida[id] = [{ x: por[id].origem[0], z: por[id].origem[2] }];
  saida.espera = [{ x: por.justica.origem[0], y: 0.8, z: por.justica.origem[2] }];
  saida.operarios = [{ x: por.candangos.origem[0], y: -0.1, z: por.candangos.origem[2] }];
  for (const [id, faz] of Object.entries(REPETIDAS)) saida[id] = faz(por[id]);
  return saida;
}

/* Nenhuma palmeira fica a prumo: até 2 graus na praça, para o tronco seguir no colisor, e 3 no gramado. */
const tomba = (x, z, graus) => { const a = sorte(x, z, 7) * Math.PI * 2, t = graus * GRAU * Math.sqrt(sorte(x, z, 8)); return { tx: Math.cos(a) * t, tz: Math.sin(a) * t }; };

export function postosDasArvores(lugares) {
  const por = Object.fromEntries(lugares.map((l) => [l.id, l])), saida = { 'palmeira-imperial': [], 'arvore-cerrado': [], 'arvore-cerrado-b': [] };
  for (const v of por['palmeira-imperial'].volumes) if (v.forma === 'cilindro') { const e = v.y1 / 14.4; saida['palmeira-imperial'].push({ x: v.x, z: v.z, ang: sorte(v.x, v.z) * Math.PI * 2, ex: 0.94 + 0.12 * sorte(v.x, v.z, 1), ey: e, ez: 0.94 + 0.12 * sorte(v.x, v.z, 1), ...tomba(v.x, v.z, 2) }); }
  for (const v of por['arvore-cerrado'].volumes) if (v.forma === 'cilindro') { const e = 0.92 + 0.22 * sorte(v.x, v.z, 2); saida[sorte(v.x, v.z, 3) < 0.5 ? 'arvore-cerrado' : 'arvore-cerrado-b'].push({ x: v.x, z: v.z, ang: sorte(v.x, v.z) * Math.PI * 2, ex: e, ey: e, ez: e }); }
  return saida;
}

/* Os dois bosques do gramado do Congresso, do outro lado da via: ninguém chega neles, e a rua do norte passa no meio. */
export function postosDasPalmeirasDoGramado() {
  const saida = [];
  for (let i = 0; i < 6; i++) for (const z0 of [36, 42, 60, 66, 72, 78]) for (const s of [-1, 1]) {
    const x = -77 - i * 5.8 + (sorte(i, z0, s) - 0.5) * 1.6, z = s * z0 + (sorte(i, z0, s + 5) - 0.5) * 1.6, e = 0.78 + 0.34 * sorte(x, z, 6), g = 0.88 + 0.2 * sorte(x, z, 9);
    saida.push({ x, z, y: 0, ang: sorte(x, z) * Math.PI * 2, ex: g, ey: e, ez: g, ...tomba(x, z, 3) });
  }
  return saida;
}

/* Mata em volta da praça, fora da área de jogo: tapa a emenda entre o terreno e o céu. */
const CLAREIRAS = [[-104, 104, -128, 128], [-190, -100, -88, 88], [-260, -190, -42, 42]];
export function postosDoHorizonte(quantas = 175, alcance = 205, folga = 7.5) {
  const saida = { 'arvore-mata-a': [], 'arvore-mata-b': [] }, postos = [];
  for (let k = 0; postos.length < quantas && k < quantas * 60; k++) {
    const x = (sorte(k, 3.7) * 2 - 1) * alcance, z = (sorte(k, 9.1, 1) * 2 - 1) * alcance;
    const bando = Math.sin(x * 0.043 + 1.7) + Math.sin(z * 0.051 + x * 0.017) + Math.sin((x - z) * 0.029 + 0.6);
    if (bando < 0.22 || CLAREIRAS.some(([a, b, c, d]) => x > a && x < b && z > c && z < d) || postos.some((p) => Math.hypot(p.x - x, p.z - z) < folga)) continue;
    const e = 0.6 + 0.62 * sorte(x, z, 2) ** 1.4, p = { x, z, y: -0.1, ang: sorte(x, z) * Math.PI * 2, ex: e, ey: e * (0.86 + 0.3 * sorte(x, z, 4)), ez: e };
    postos.push(p); saida[sorte(x, z, 3) < 0.55 ? 'arvore-mata-a' : 'arvore-mata-b'].push(p);
  }
  return saida;
}

/* As árvores da mata mais perto da praça viram árvore de verdade, das mesmas do canteiro, esticadas para o porte delas. */
export function primeiraFila(mata, quantas = 36) {
  const beira = (p) => Math.hypot(Math.max(0, Math.abs(p.x) - 104), Math.max(0, Math.abs(p.z) - 128)), todas = Object.values(mata).flat().sort((a, b) => beira(a) - beira(b)), fila = new Set(todas.slice(0, quantas)), saida = { 'arvore-cerrado': [], 'arvore-cerrado-b': [] };
  for (const id of Object.keys(mata)) mata[id] = mata[id].filter((p) => !fila.has(p));
  for (const p of fila) { const largo = p.ex * (1.3 + 0.35 * sorte(p.x, p.z, 5)); saida[sorte(p.x, p.z, 6) < 0.5 ? 'arvore-cerrado' : 'arvore-cerrado-b'].push({ ...p, ex: largo, ey: p.ey * (1.3 + 0.5 * sorte(p.x, p.z, 7)), ez: largo }); }
  return saida;
}

/* Fita de mata fechada no fundo, em módulos de 40 m. O oeste fica aberto no eixo da Esplanada. */
export function postosDoCinturao(X = 228, Z = 228, PASSO = 38) {
  const saida = [], poe = (x, z, ang) => { const s = sorte(x, z), e = 0.98 + 0.5 * sorte(x, z, 1); saida.push({ x: x + (s - 0.5) * 3, z: z + (sorte(x, z, 2) - 0.5) * 3, y: -0.3, ang: ang + (s < 0.5 ? Math.PI : 0) + (s - 0.5) * 0.12, ex: 1.03, ey: e, ez: 1 }); };
  for (let x = -X; x <= X; x += PASSO) for (const z of [-Z, Z]) poe(x, z, 0);
  for (let z = -Z + PASSO / 2; z < Z; z += PASSO) for (const x of [-X, X]) if (x > 0 || Math.abs(z) > 58) poe(x, z, METADE);
  return saida;
}

/* Toda cerca viva da planta, alta ou baixa, menos o pano do mastro, que usa a mesma cor. */
export const caixasDeSebe = (lugares) => lugares.flatMap((l) => l.volumes.filter((v) => l.id !== 'mastro' && v.mat === 'sebe'));
