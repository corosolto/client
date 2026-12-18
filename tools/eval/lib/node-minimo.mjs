/* Importado pelo efeito: aborta o eval antes de medir quando o `node` do PATH não
 * tem `fetch` global. Falha fechada; pular o passo esconderia a régua. */
const NODE_MINIMO = 20;

export function problemaDoNode({ versao, temFetch, binario }) {
  const maior = Number.parseInt(String(versao).split('.')[0], 10);
  if (maior >= NODE_MINIMO && temFetch) return null;
  const motivo = maior >= NODE_MINIMO ? 'não tem fetch global' : `é anterior ao ${NODE_MINIMO}`;
  return `eval abortado: Node ${versao} (${binario}) ${motivo}. `
    + 'Use o node do Homebrew: /opt/homebrew/bin/node '
    + '(ponha /opt/homebrew/bin antes de /usr/local/bin no PATH).';
}

const problema = problemaDoNode({
  versao: process.versions.node,
  temFetch: typeof fetch === 'function',
  binario: process.execPath,
});
if (problema) {
  console.error(problema);
  process.exit(1);
}
