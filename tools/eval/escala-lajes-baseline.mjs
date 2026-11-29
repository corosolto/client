import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const baseline = {
  staging: 'b856a6f4c250f761b4754f628f4208c99a0be12c',
  fontes: {
    mapa: '2f9276457a9933ff11060da957ea812ce197094ac801e63a6e0dc7f7bb60780d',
    arquitetura: 'a4daf5e1ea25a3a6434dbe8a9ff017d6cb2119fc831d0cf10fd3282bfc562f16',
  },
  passosEstimados: [3.02, 0.30, 2.70],
  casas: [
    [-9, -4.5, 7.6, 7, 3.1], [-9, -11, 7.6, 6, 3.1], [-9, -17, 7.6, 6, 3.1],
    [-9, 4.5, 7.6, 7, 3.1], [-9, 11, 7.6, 6, 3.1], [-9, 17, 7.6, 6, 3.1],
    [9, -4.5, 7.6, 7, 3.1], [9, -11, 7.6, 6, 3.1], [9, -17, 7.6, 6, 3.1],
    [9, 4.5, 7.6, 7, 3.1], [9, 11, 7.6, 6, 3.1], [9, 17, 7.6, 6, 3.1],
    [-17.85, -4.5, 6, 7, 6.12], [-17.875, -11, 6, 6, 9.12], [-17.9, -17, 6, 6, 6.12],
    [-17.85, 4.5, 6, 7, 6.12], [-17.875, 11, 6, 6, 9.12], [-17.9, 17, 6, 6, 6.12],
    [17.85, -4.5, 6, 7, 6.12], [17.875, -11, 6, 6, 9.12], [17.9, -17, 6, 6, 6.12],
    [17.85, 4.5, 6, 7, 6.12], [17.875, 11, 6, 6, 9.12], [17.9, 17, 6, 6, 6.12],
    [-3.1, -11.375, 4.2, 5.75, 6.12], [-3.1, -17.125, 4.2, 5.75, 6.42],
    [-3.1, 11.375, 4.2, 5.75, 6.12], [-3.1, 17.125, 4.2, 5.75, 6.42],
    [3.1, -11.375, 4.2, 5.75, 6.12], [3.1, -17.125, 4.2, 5.75, 6.42],
    [3.1, 11.375, 4.2, 5.75, 6.12], [3.1, 17.125, 4.2, 5.75, 6.42],
  ],
};

const chave = (xs) => xs.map((n) => Number(n.toFixed(6))).join(',');

export function fontesAtuais() {
  const hash = (path) => createHash('sha256').update(readFileSync(new URL(path, import.meta.url))).digest('hex');
  return { mapa: hash('../../public/js/map_lajes_authored.js'), arquitetura: hash('../../public/js/lajes_houses.js') };
}

export function comparaBaseline(casas, fontes) {
  if (fontes.mapa !== baseline.fontes.mapa || fontes.arquitetura !== baseline.fontes.arquitetura)
    return { ok: false, motivo: 'fontes do mapa diferem do staging documentado' };
  const esperado = new Map(baseline.casas.map(([x, z, w, d, h]) => [chave([x, z, w, d, 0]), h]));
  if (casas.length !== esperado.size) return { ok: false, motivo: 'inventário de casas mudou' };
  for (const c of casas) {
    const id = chave([(c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2, c.maxX - c.minX, c.maxZ - c.minZ, c.minY]);
    const altura = c.maxY - c.minY, anterior = esperado.get(id);
    if (anterior == null || !Number.isFinite(altura)) return { ok: false, motivo: `casa inesperada ou duplicada: ${id}` };
    const valida = anterior === 3.1 ? altura >= 2.7 - 1e-9 && altura <= 3.1 + 1e-9 : Math.abs(altura - anterior) <= 1e-9;
    if (!valida) return { ok: false, motivo: `altura divergiu do baseline: ${id} (${altura})` };
    esperado.delete(id);
  }
  return { ok: esperado.size === 0, motivo: esperado.size ? 'casa ausente' : 'objetos e fontes correspondem ao staging' };
}
