/* Servidor sem Astro nem rewrite de rota: o pacote fica exclusivamente no prefixo pedido. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function jogoEstatico({ prefixo = '/portal/pacote/', porta = 0, noLocal = false } = {}) {
  const raiz = fileURLToPath(new URL('../../../public/', import.meta.url));
  const tipos = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.ico': 'image/x-icon' };
  const faltam = new Set();
  const servidor = createServer(async (req, res) => {
    const caminho = decodeURIComponent(new URL(req.url, 'http://local').pathname);
    const arquivo = resolve(raiz, `.${sep}${caminho.slice(prefixo.length)}${caminho.endsWith('/') ? 'index.html' : ''}`);
    if (!caminho.startsWith(prefixo) || !arquivo.startsWith(raiz)) { faltam.add(caminho); res.writeHead(404).end(); return; }
    try {
      let corpo = await readFile(arquivo);
      if (noLocal && arquivo.endsWith(`${sep}jogo${sep}index.html`)) corpo = corpo.toString().replace('<head>', `<head><meta name="cs-local-game" content="http://127.0.0.1:${servidor.address().port}">`);
      res.writeHead(200, { 'content-type': tipos[extname(arquivo)] || 'application/octet-stream' }).end(corpo);
    }
    catch { faltam.add(caminho); res.writeHead(404).end(); }
  });
  await new Promise((ok) => servidor.listen(porta, '127.0.0.1', ok));
  return { base: `http://127.0.0.1:${servidor.address().port}${prefixo}`, faltam, fechar: () => new Promise((ok) => servidor.close(ok)) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { base } = await jogoEstatico({ porta: Number(process.argv[2] || 8138) });
  console.log(`jogo estático -> ${base}jogo/`);
}
