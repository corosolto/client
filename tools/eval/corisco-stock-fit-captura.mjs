// Captura antes/depois do Corisco/M4 no mounttest.html (corpo 3P real, weapon:true, mesmo servidor,
// mesmo quadro da caminhada). "antes" e "controle" trocam SÓ o módulo glbchars.js pela rota do Playwright;
// o disco não muda. "sem-porte" bloqueia models/anims/porte.glb: é a postura de reserva que a régua CPU
// mede (no Node o porte.glb nunca carrega) e onde a mão de apoio fica atrás do guarda-mão com 8 passadas.
// Registra o SHA-256 do glbchars.js servido, do corpo Studio e da M4 que a página carregou, o residual da
// palma de apoio ao alvo do IK no quadro capturado, e monta os recortes comparativos (docs/evidencias).
// Os quadros inteiros ficam em tools/eval/out/ (ignorado pelo git).
// uso: STUDIO_PACK_ROOT=… CHROME_BIN=… npm run gen:corisco-stock-fit-captura -- <antes.mjs> <controle.mjs> [pasta]
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { subirServe } from './lib/serve-eval.mjs';

const [antes, controle, saida = 'docs/evidencias/corisco-stock-fit'] = process.argv.slice(2);
if (!antes || !controle) throw new Error('uso: <antes.mjs> <controle.mjs> [pasta]');
const QUADROS_DIR = 'tools/eval/out/corisco-stock-fit-captura';
const PORTA = process.env.PORTA || '9327';
const BASE = `http://127.0.0.1:${PORTA}`;
const QUADROS = Number(process.env.QUADROS || 40);
const VISTAS = (process.env.VISTAS || 'side,tq').split(',');
// recorte (x, y, w, h) em torno de arma, mãos e coronha, por vista, no quadro de 1100×1100
const RECORTE = { side: { x: 220, y: 360, w: 420, h: 200 }, tq: { x: 300, y: 340, w: 360, h: 230 } };
const sha = (b) => createHash('sha256').update(b).digest('hex');
mkdirSync(saida, { recursive: true });
mkdirSync(QUADROS_DIR, { recursive: true });
const gRoot = execSync('npm root -g').toString().trim();
const pw = await import(pathToFileURL(`${gRoot}/playwright/index.js`).href);
const chromium = pw.chromium || pw.default?.chromium;
const servidor = await subirServe(PORTA, { url: BASE });
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--headless=new', '--mute-audio'] });
const receipt = {};
const quadros = {};
try {
  for (const porte of ['com-porte', 'sem-porte']) {
    for (const [nome, modulo] of [['controle', controle], ['antes', antes], ['depois', null]]) {
      const ctx = await browser.newContext({ viewport: { width: 1100, height: 1100 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const hashes = {};
      page.on('response', async (res) => {
        const u = new URL(res.url());
        if (u.pathname === '/js/glbchars.js' || /\/packs\/character\/corisco\/0\.2\.0\/model\/.*\.glb$/.test(u.pathname) || u.pathname === '/models/weapons/m4.glb' || u.pathname === '/models/anims/porte.glb') {
          try { hashes[u.pathname] = `${res.status()} ${sha(Buffer.from(await res.body()))}`; } catch { /* corpo já consumido */ }
        }
      });
      if (modulo) await page.route(/\/js\/glbchars\.js(\?.*)?$/, (r) => r.fulfill({ contentType: 'text/javascript', body: readFileSync(modulo, 'utf8') }));
      if (porte === 'sem-porte') await page.route(/\/models\/anims\/porte\.glb(\?.*)?$/, (r) => r.fulfill({ status: 404, body: '' }));
      for (const vista of VISTAS) {
        await page.goto(`${BASE}/mounttest.html?char=corisco&w=m4&view=${vista}&play=walk&manual=1`, { waitUntil: 'load' });
        await page.waitForFunction(() => window.MOUNT_READY, null, { timeout: 120000 });
        const estado = await page.evaluate((n) => {
          for (let i = 0; i < n; i++) window.STEP(1 / 60);
          window.RENDER();
          const c = window.MOUNT_CTRL, ik = c.ikL;
          const palma = ik.end.localToWorld(ik.endOffset.clone()), alvo = ik.gun.localToWorld(ik.fore.clone());
          return { stockFit: c.tpMount?.stockFit ?? null, stockIk: c.tpMount?.stockIk ?? null, portePronto: c.porte?.pronto ?? null,
            estado: c.curName ?? null, tempo: c.cur?.time ?? null, arma: c.weaponId ?? null, lod: c.lod ?? null,
            residualMm: +(palma.distanceTo(alvo) * 1000).toFixed(2) };
        }, QUADROS);
        const chave = `${nome}-${porte}-${vista}`;
        const arquivo = `${QUADROS_DIR}/${chave}.png`;
        await page.screenshot({ path: arquivo });
        quadros[chave] = arquivo;
        receipt[chave] = { ...estado, hashes, quadros: QUADROS, png: sha(readFileSync(arquivo)) };
        console.log(chave, JSON.stringify(estado));
      }
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  servidor.kill?.();
}
// Recortes ampliados 3×: uma linha por modo (controle | antes | depois), rótulo em cima de cada quadro.
const rotulo = (texto, w) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="28"><rect width="100%" height="100%" fill="#111"/><text x="8" y="19" font-family="monospace" font-size="15" fill="#9fe">${texto}</text></svg>`);
for (const vista of VISTAS) {
  const { x, y, w, h } = RECORTE[vista], W = w * 3, H = h * 3;
  const linhas = [];
  for (const porte of ['com-porte', 'sem-porte']) {
    const celulas = [];
    for (const [k, nome] of ['controle', 'antes', 'depois'].entries()) {
      const chave = `${nome}-${porte}-${vista}`, r = receipt[chave], esquerda = k * (W + 8);
      const img = await sharp(quadros[chave]).extract({ left: x, top: y, width: w, height: h }).resize(W, H, { kernel: 'nearest' }).png().toBuffer();
      celulas.push({ input: img, top: 28, left: esquerda });
      celulas.push({ input: rotulo(`${nome} · ${porte} · palma→alvo ${r.residualMm} mm · stockFit ${r.stockFit}`, W), top: 0, left: esquerda });
    }
    linhas.push({ input: await sharp({ create: { width: 3 * W + 16, height: H + 28, channels: 3, background: '#111' } }).composite(celulas).png().toBuffer(), top: linhas.length * (H + 28 + 12), left: 0 });
  }
  await sharp({ create: { width: 3 * W + 16, height: linhas.length * (H + 28 + 12), channels: 3, background: '#111' } }).composite(linhas).jpeg({ quality: 92 }).toFile(`${saida}/comparativo-${vista}.jpg`);
}
writeFileSync(`${saida}/captura.json`, JSON.stringify(receipt, null, 2));
console.log('capturas ->', saida);
