import { readFileSync } from 'node:fs';

/* Os passos que lotes-do-diff.mjs tirou deste PR. Sem lista ou com lista ilegível, nenhum: roda tudo. */
export function lerFora(caminho) {
  if (!caminho) return new Set();
  try {
    const { completo, fora } = JSON.parse(readFileSync(caminho, 'utf8'));
    if (completo === false && Array.isArray(fora) && fora.every((nome) => typeof nome === 'string')) return new Set(fora);
    if (completo === true) return new Set();
  } catch { /* cai no aviso */ }
  console.error(`lista de lotes ilegível em ${caminho}; todos os passos rodam`);
  return new Set();
}
