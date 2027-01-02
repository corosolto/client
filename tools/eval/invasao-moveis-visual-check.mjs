import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { chromium } from 'playwright';

// Referência: f8bb32211a5276a789bfec618c3bf51df8e32a45:docs/provas/invasao-moveis-1885/patio-tijolos.jpg, pixel (410,420), recorte (520,385)-(750,455).
const mutant = process.argv.find(a => a.startsWith('--mutante='))?.slice(10), output = process.argv.includes('--fotos');
if (mutant && !['escuro', 'liso'].includes(mutant)) throw Error(`mutante desconhecido: ${mutant}`);
const root = path.resolve('public'), types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
const server = createServer(async (req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname), file = path.resolve(root, `.${name}`);
  if (!file.startsWith(`${root}${path.sep}`)) { res.writeHead(403).end(); return; }
  try { const data = await readFile(file); res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(data); }
  catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launch({ ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}), headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push(m.text()); });
  page.on('response', r => { if (r.url().startsWith(`http://127.0.0.1:${server.address().port}/`) && r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
  page.on('requestfailed', r => { if (r.url().startsWith(`http://127.0.0.1:${server.address().port}/`) && !r.url().endsWith('/favicon.ico')) errors.push(`${r.failure()?.errorText} ${r.url()}`); });
  let applied = !mutant;
  if (mutant) await page.route('**/js/kit_favela_objeto.js*', async route => {
    const response = await route.fetch(), source = await response.text();
    const changes = mutant === 'liso' ? [["pilha: 'diffuseColor.rgb = kfPilha(kf, diffuseColor.rgb);'", "pilha: 'diffuseColor.rgb = vec3(0.35, 0.12, 0.05);'"]] : [['boca = step(KF_DEITA ? 0.82 : 0.88, s)', 'boca = step(KF_DEITA ? 0.45 : 0.68, s)'], ['cos(b.y * 6.2831853 / 0.055)', 'cos(b.y * 6.2831853 / 0.021)'], ['kfAltura = -0.0004 * sulco - 0.006 * junta', 'kfAltura = -0.002 * sulco - 0.006 * junta'], ['(1.0 - 0.08 * sulco)', '(1.0 - 0.26 * sulco)'], ['(1.0 - 0.43 * junta) * (1.0 - 0.55 * furo)', '(1.0 - 0.72 * junta) * (1.0 - 0.88 * furo)']];
    let changed = source;
    for (const [current, broken] of changes) { if (changed.split(current).length !== 2) throw Error('mutante escuro não aplicou'); changed = changed.replace(current, broken); }
    applied = true; await route.fulfill({ response, body: changed });
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/mapview.html?map=invasao_morro&capture=1&hud=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.MAPEVAL?.ready === true, null, { timeout: 120000 });
  if (await page.evaluate(() => window.__mapId) !== 'invasao_morro') throw Error('mapa carregado incorreto');
  await page.waitForLoadState('networkidle', { timeout: 120000 });
  await page.waitForTimeout(3000);
  await page.evaluate(async () => {
    const { noTerreno } = await import('./js/map_invasao_morro_planta.js'), pos = ([x,y,h]) => { const [X,Z] = noTerreno(x,y); return [X,h,Z]; };
    window.MAPEVAL.view(pos([19.2,29.3,14.85]), pos([16.4,26.2,13.7]));
  });
  const target = await page.evaluate(async () => {
    const THREE = await import('three'), { MATERIA } = await import('./js/kit_favela_costura.js');
    const ray = new THREE.Raycaster(); window.__scene.updateMatrixWorld(true); window.MAPEVAL.cam.updateMatrixWorld(true);
    ray.setFromCamera(new THREE.Vector2(600 / 1200 * 2 - 1, 1 - 420 / 800 * 2), window.MAPEVAL.cam);
    const hit = ray.intersectObjects(window.__scene.children, true)[0], geometry = hit?.object.geometry, attr = geometry?.getAttribute('kfFio');
    const vertex = hit && geometry.index ? geometry.index.getX(hit.faceIndex * 3) : hit?.faceIndex * 3;
    return { mesh: hit?.object.name, material: attr && Number.isInteger(vertex) ? attr.getW(vertex) : null, expected: MATERIA.pilha };
  });
  if (target.material !== target.expected) throw Error(`recorte não aponta para a pilha: ${JSON.stringify(target)}`);
  const shot = await page.screenshot({ timeout: 120000 });
  if (!applied || errors.length) throw Error(`captura inválida; mutação=${applied}, erros=${errors.join('; ')}`);
  if (output) { await mkdir('node_modules/.cache/invasao-moveis-visual', { recursive: true }); await page.screenshot({ path: `node_modules/.cache/invasao-moveis-visual/${mutant === 'escuro' ? 'mutante' : mutant || 'atual'}.png` }); }
  const ref = await sharp('tools/eval/fixtures/invasao-moveis-tijolos-ref.png').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const candidate = await sharp(shot).extract({ left: 520, top: 385, width: 230, height: 70 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (ref.info.width !== 350 || ref.info.height !== 75 || ref.info.channels !== 3 || candidate.info.channels !== 3) throw Error('dimensões da prova incorretas');
  const lum = (d, i) => 0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2], threshold = lum(ref.data, (40*350+10)*3);
  let original = 0, current = 0, redRef = 0, redCurrent = 0, edgeRef = 0, edgeCurrent = 0;
  const maskRef = Buffer.alloc(230*70*3), maskCurrent = Buffer.alloc(230*70*3);
  for (let y=0; y<70; y++) for (let x=0; x<230; x++) {
    const i = ((y+5)*350+x+120)*3, j = (y*230+x)*3;
    const darkRef = lum(ref.data, i) <= threshold, darkCurrent = lum(candidate.data, j) <= threshold;
    original += darkRef; current += darkCurrent;
    redRef += ref.data[i] > ref.data[i+1] && ref.data[i+1] > ref.data[i+2];
    redCurrent += candidate.data[j] > candidate.data[j+1] && candidate.data[j+1] > candidate.data[j+2];
    if (x < 229) { edgeRef += Math.abs(lum(ref.data, i) - lum(ref.data, i+3)); edgeCurrent += Math.abs(lum(candidate.data, j) - lum(candidate.data, j+3)); }
    maskRef.fill(darkRef ? 255 : 0, j, j+3); maskCurrent.fill(darkCurrent ? 255 : 0, j, j+3);
  }
  if (output) for (const [name, data] of [['referencia', maskRef], [mutant ? 'mutante' : 'atual', maskCurrent]]) await sharp(data, { raw: { width: 230, height: 70, channels: 3 } }).png().toFile(`node_modules/.cache/invasao-moveis-visual/mascara-${name}.png`);
  const darkFail = current > original, redFail = redCurrent < redRef - original, detailFail = edgeCurrent < edgeRef;
  console.log(`${darkFail ? 'FALHA' : 'OK'} tijolos-escuros: referência=${original}, atual=${current}, amostras=${230*70}, pixel de corte=${threshold.toFixed(3)}`);
  console.log(`${redFail ? 'FALHA' : 'OK'} tijolos-presentes: mínimo derivado=${redRef-original}, atual=${redCurrent}`);
  console.log(`${detailFail ? 'FALHA' : 'OK'} tijolos-detalhe: contraste referência=${edgeRef.toFixed(1)}, atual=${edgeCurrent.toFixed(1)}`);
  if (mutant === 'escuro' ? !darkFail : mutant === 'liso' ? !detailFail : (darkFail || redFail || detailFail)) process.exitCode = 1;
} finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
