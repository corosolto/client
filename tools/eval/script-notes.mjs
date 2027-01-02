import { readFileSync } from 'node:fs';

export function lerNotasScripts() {
  return JSON.parse(readFileSync(new URL('./script-notes.json', import.meta.url), 'utf8'));
}

export function scriptsComNotas(scripts, notas = lerNotasScripts()) {
  if (!notas || Array.isArray(notas) || typeof notas !== 'object'
    || Object.entries(notas).some(([nome, texto]) => !nome.startsWith('//') || typeof texto !== 'string')) {
    throw new Error('tools/eval/script-notes.json: só cabeçalhos // com texto');
  }
  for (const nome of Object.keys(notas)) if (Object.hasOwn(scripts, nome)) throw new Error(`${nome}: cabeçalho duplicado no package.json e no catálogo`);
  return { ...scripts, ...notas };
}
