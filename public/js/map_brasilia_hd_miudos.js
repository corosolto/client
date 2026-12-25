/* Uso e desgaste da Praça HD: pintura de rua, sujeira de chão e objetos pequenos. Nada aqui tem colisão. */
import * as THREE from 'three';

const METADE = Math.PI / 2;
const sorte = (x, z, k = 0) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
const VIA = { z0: -55, z1: -48, meio: -51.5 }, FAIXA_PEDESTRE = -3, LATERAIS = [-66, 66];

/* Cada marca: [nome, x, z, giro, tamanho]. A posição sai da tabela do mapa, então muro que muda de lugar leva a sujeira junto. */
export function marcasDaPraca(lugares, livre, arvores) {
  const por = Object.fromEntries(lugares.map((l) => [l.id, l])), saida = [], poe = (nome, x, z, ang = 0, e = 1) => saida.push([nome, x, z, ang, e]), um = (lista, x, z, k) => lista[Math.floor(sorte(x, z, k) * lista.length)];
  for (let x = -118; x < 118; x += 8) if (Math.abs(x + 2 - FAIXA_PEDESTRE) > 6) poe('faixa-tracejada', x + 2, VIA.meio);
  for (const x of LATERAIS) for (let z = -196; z < 196; z += 8) if (z + 2 < VIA.z0 - 3 || z + 2 > VIA.z1 + 3) poe('faixa-tracejada', x, z + 2, METADE);
  for (let x = -58; x < 58; x += 5) if (Math.abs(x + 2.5 - FAIXA_PEDESTRE) > 5) for (const z of [VIA.z0 + 0.35, VIA.z1 - 0.35]) poe('faixa-continua', x + 2.5, z);
  for (let z = VIA.z0 + 0.6; z < VIA.z1 - 0.3; z += 0.95) poe('zebra', FAIXA_PEDESTRE, z);
  for (const [s, z] of [[-1, VIA.meio + 1.75], [1, VIA.meio - 1.75]]) poe('retencao', FAIXA_PEDESTRE + s * 3.1, z, METADE);
  for (let k = 0; k < 16; k++) { const x = (sorte(k, 5.1) * 2 - 1) * 56; poe(um(['pneu-1', 'pneu-2', 'pneu-3', 'oleo-3', 'trinca-1'], k, 2.2), x, VIA.meio + (sorte(k, 7.7) < 0.5 ? -1.7 : 1.7) + sorte(k, 1.3) - 0.5, (sorte(k, 9.4) - 0.5) * 0.16); }
  for (const c of por.onibus.colisores) { const x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2; poe('oleo-1', x + 4.6, z + 0.2); poe('oleo-4', x + 3.2, z - 0.4, 1.1); poe('pneu-1', c.x0 - 3, z - 0.8); poe('pneu-1', c.x0 - 3, z + 0.8); }

  for (const c of [...por['muro-granito'].colisores, ...por.barreira.colisores]) {
    const deitado = c.x1 - c.x0 > c.z1 - c.z0, comp = deitado ? c.x1 - c.x0 : c.z1 - c.z0, mx = (c.x0 + c.x1) / 2, mz = (c.z0 + c.z1) / 2, fora = (deitado ? c.z1 - c.z0 : c.x1 - c.x0) / 2 + 0.16;
    for (const s of [-1, 1]) for (let d = -comp / 2 + 1.2; d < comp / 2 - 0.4; d += 2.3) {
      if (sorte(mx + d, mz, s) < 0.12) continue;
      const nome = um(['sujeira-junta-1', 'sujeira-junta-2', 'sujeira-junta-3', 'sujeira-junta-3', 'folhas-3'], mx + d, mz, s + 3);
      if (deitado) poe(nome, mx + d, mz + s * fora, s < 0 ? Math.PI : 0, 1.45); else poe(nome, mx + s * fora, mz + d, s < 0 ? -METADE : METADE, 1.45);
    }
    const s = sorte(mx, mz, 6) < 0.5 ? -1 : 1, d = (sorte(mx, mz, 7) - 0.5) * comp * 0.6;
    if (deitado) poe(um(['escorrido-1', 'escorrido-2', 'escorrido-3'], mx, mz, 8), mx + d, mz + s * (fora + 1), METADE, 1.5); else poe(um(['escorrido-1', 'escorrido-2'], mx, mz, 8), mx + s * (fora + 1), mz + d, 0, 1.5);
  }

  const PEQUENAS = /chiclete|bitucas/, SOLTAS = [['trinca-1', 6], ['trinca-2', 7], ['trinca-3', 7], ['chiclete-1', 16], ['chiclete-2', 14], ['bitucas-1', 14], ['bitucas-2', 12], ['oleo-2', 5], ['oleo-4', 6], ['escorrido-3', 7]];
  SOLTAS.forEach(([nome, quantas], n) => { for (let k = 0, foi = 0; foi < quantas && k < quantas * 6; k++) { const x = (sorte(k, n, 1) * 2 - 1) * 57, z = (sorte(k, n, 2) * 2 - 1) * 72; if (!livre(x, z, 1.1)) continue; poe(nome, x, z, sorte(k, n, 3) * Math.PI * 2, PEQUENAS.test(nome) ? 1.2 : 1.4 + 0.9 * sorte(k, n, 5)); foi++; } });
  arvores.forEach((a, k) => { for (let j = 0; j < 3; j++) { const g = sorte(a.x, a.z, j) * Math.PI * 2, r = 1.2 + 2.6 * sorte(a.x, a.z, j + 5); poe(k % 4 === 1 ? 'petalas-ipe' : um(['folhas-1', 'folhas-2', 'folhas-3'], a.x, a.z, j + 9), a.x + Math.cos(g) * r, a.z + Math.sin(g) * r, g, 1.4); } });
  return saida;
}

/* Pé de tudo o que barra o vento no chão da praça: [ax, az, bx, bz, nx, nz], com a normal para o lado do piso. */
export function beirasDoVento(lugares) {
  const por = Object.fromEntries(lugares.map((l) => [l.id, l])), baixo = (c) => (c.y0 ?? 0) < 0.1 && !c.giro;
  const caixas = [...por['muro-granito'].colisores, ...por.barreira.colisores, ...por.canteiro.colisores, ...por.sebes.colisores, ...por.guarita.colisores, ...por.jardins.volumes.filter((v) => v.y1 > 0.04)].filter(baixo);
  return caixas.flatMap(({ x0, x1, z0, z1 }) => [[x0, z0, x1, z0, 0, -1], [x0, z1, x1, z1, 0, 1], [x0, z0, x0, z1, -1, 0], [x1, z0, x1, z1, 1, 0]]);
}

/* O sol forte lava a marca clara: a transparência do atlas sobe na curva, sem mexer nas bordas. */
export function forcaDaMarca(mat) {
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a = pow(diffuseColor.a, 0.6);'); };
  mat.customProgramCacheKey = () => 'hd-marca';
}

/* Todas num desenho só: dois triângulos por marca, um dedo acima do piso. */
export function malhaDeMarcas(marcas, recortes, alturaEm) {
  const n = marcas.length, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = new Uint32Array(n * 6);
  marcas.forEach(([nome, x, z, ang, e], k) => {
    const [u0, v0, u1, v1, larg, fundo] = recortes[nome], c = Math.cos(ang), s = Math.sin(ang), y = alturaEm(x, z) + 0.012;
    [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]].forEach(([a, b, u, v], i) => {
      const dx = a * larg * e / 2, dz = b * fundo * e / 2;
      pos.set([x + dx * c + dz * s, y, z - dx * s + dz * c], k * 12 + i * 3); nor.set([0, 1, 0], k * 12 + i * 3); uv.set([u, v], k * 8 + i * 2);
    });
    idx.set([0, 2, 1, 0, 3, 2].map((i) => i + k * 4), k * 6);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

/* Objeto alto só entra encostado em peça que já segura o jogador, ou fora da área de jogo: ninguém atravessa grade no meio da praça. */
export function postosDosMiudos(lugares) {
  const por = Object.fromEntries(lugares.map((l) => [l.id, l])), saida = { grade: [], balizador: [], lixeira: [], cone: [], placa: [], bueiro: [], tampa: [], bicicleta: [], caixas: [], cadeira: [] };
  const poe = (id, x, z, ang = 0, y = 0) => saida[id].push({ x, y, z, ang });
  for (const c of por.luminaria.colisores.filter((c) => c.y1 > 5)) { const x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2; if (Math.abs(x) < 50) poe('lixeira', x - Math.sign(x) * 0.42, z, x < 0 ? METADE : -METADE); }
  for (const v of por.barraca.volumes.filter((v) => v.forma === 'cilindro')) { const g = v.giro.ang - Math.PI / 4, c = Math.cos(g), s = Math.sin(g), em = (dx, dz) => [v.x + dx * c + dz * s, v.z - dx * s + dz * c]; const [ax, az] = em(0.35, -0.35), [bx, bz] = em(-0.95, -0.9); poe('cadeira', ax, az, g + 0.5); poe('caixas', bx, bz, g + 0.2); }
  for (const c of por.onibus.colisores) for (const [dx, dz] of [[-1.1, -0.3], [-1.6, 1.2], [-1.5, 2.6]]) poe('cone', c.x0 + dx, c.z0 + dz, sorte(dx, dz) * 6);
  for (const c of por.guarita.colisores) { const x = (c.x0 + c.x1) / 2, fora = Math.sign(x); if (c.z0 < 0) poe('bicicleta', x, c.z0 - 0.42, x < 0 ? 0 : Math.PI); poe('placa', x + fora * 17.4, (c.z0 + c.z1) / 2, fora * METADE); }
  for (const s of [-1, 1]) { for (let k = 0; k < 9; k++) { poe('grade', s * 60.35, -36 + k * 2.12, METADE + (sorte(k, s) - 0.5) * 0.12); poe('grade', s * 60.35, 26 + k * 2.12, METADE + (sorte(k, s, 4) - 0.5) * 0.12); } for (let k = 0; k < 14; k++) poe('balizador', s * 60.4, -8 + k * 2.4); }
  for (const [x, z] of [[-41, -50.2], [9, -53.1], [38, -49.9], [-66.9, -20], [67.2, 31], [-24, 12], [17, -37], [27, 6], [-8, 41]]) poe('tampa', x, z, sorte(x, z) * 6);
  for (const x of [-46, -20, 14, 44]) poe('bueiro', x, VIA.z1 - 0.32);
  for (const z of [-30, 10, 50]) for (const s of [-1, 1]) poe('bueiro', s * 61.9, z, METADE);
  return saida;
}
