// Captura antes/depois do Corisco/M4 no mounttest.html (corpo 3P real, weapon:true, mesmo servidor,
// mesmo quadro). "antes" e "controle" trocam SÓ o módulo glbchars.js pela rota do Playwright; o disco
// não muda. Dois conjuntos:
//   · caminhada, com e sem porte.glb (a postura de reserva é a que a régua media antes; no Node o porte.glb
//     nunca carrega) — controle | antes (8 passadas) | depois (32), recortes 3× de arma, mãos e coronha;
//   · JOGO (com porte.glb, o caminho que vai para o jogador): parado, caminhada e mirando para cima
//     (aimPitch 0,65, como corpo-3p passa o pitch), controle | depois, à distância de jogo e em close da
//     coronha/no ombro, com a contagem em página dos quadros em que a M4 cruza braço ou tronco.
// Registra o SHA-256 do glbchars.js servido, do corpo Studio, da M4 e do porte.glb que a página carregou.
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
// close do ombro/coronha/mandíbula na vista 3/4
// close do ombro/coronha/mandíbula na vista 3/4; no salto o corpo sobe no quadro e a arma vai para outro lugar: recorte da arma, mãos e mandíbula
const OMBRO = { x: 430, y: 300, w: 300, h: 300 };
const SALTO = { x: 170, y: 60, w: 320, h: 230 };
// estados do caminho do jogo: [nome, play do arnês, andar, pitch]
const JOGO = [['idle', 'idle', 0, 0, null, null], ['walk', 'walk', 1, 0, null, null], ['aim', 'idle', 0, 0.65, null, null], ['jump', 'idle', 0, 0, 'salto', 9]];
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
const jogo = {};
const quadros = {};
// Amostragem em página da régua (tools/eval/corisco-stock-fit.test.mjs): vértices de pele de braços e tronco
// dentro do prop por paridade de 6 raios; palma de apoio → triângulos do guarda-mão.
const AMOSTRADOR = `
import * as THREE from 'three';
window.__csf = (c, passos, mover, aoQuadro) => {
  const prop = c.ikL.gun, raiz = c.group, v = () => new THREE.Vector3(), vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const dirs = [vec(1, .217, .339), vec(.163, 1, .271), vec(.383, .193, 1)].map((d) => d.normalize()).flatMap((d) => [d, d.clone().negate()]);
  const ray = new THREE.Ray(), hit = v(), point = v(), local = v(), inverse = new THREE.Matrix4(), triangle = new THREE.Triangle(), closest = v(), palma = v();
  function arvore(faces) {
    const bounds = new THREE.Box3(); for (const tri of faces) for (const pt of tri) bounds.expandByPoint(pt);
    if (faces.length <= 18) return { bounds, faces };
    const size = bounds.getSize(v()), axis = size.x > size.y ? (size.x > size.z ? 'x' : 'z') : (size.y > size.z ? 'y' : 'z');
    faces.sort((a, b) => (a[0][axis] + a[1][axis] + a[2][axis]) - (b[0][axis] + b[1][axis] + b[2][axis]));
    const m = faces.length >> 1; return { bounds, left: arvore(faces.slice(0, m)), right: arvore(faces.slice(m)) };
  }
  function cruza(node, dists) {
    if (!ray.intersectsBox(node.bounds)) return;
    if (node.faces) { for (const tri of node.faces) if (ray.intersectTriangle(...tri, false, hit)) dists.push(hit.distanceTo(local)); }
    else { cruza(node.left, dists); cruza(node.right, dists); }
  }
  function superficie(node, p, fore, best = Infinity) {
    if (node.bounds.max.z < fore - .10 || node.bounds.min.z > fore + .10 || node.bounds.clampPoint(p, closest).distanceToSquared(p) >= best) return best;
    if (!node.faces) return superficie(node.right, p, fore, superficie(node.left, p, fore, best));
    for (const face of node.faces) { if (Math.abs((face[0].z + face[1].z + face[2].z) / 3 - fore) > .10) continue; triangle.set(...face).closestPointToPoint(p, closest); best = Math.min(best, closest.distanceToSquared(p)); }
    return best;
  }
  raiz.updateMatrixWorld(true); inverse.copy(prop.matrixWorld).invert();
  const tris = [];
  prop.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, a = g.attributes.position, i = g.index, m = new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld);
    const pts = Array.from({ length: a.count }, (_, n) => v().fromBufferAttribute(a, n).applyMatrix4(m));
    for (let n = 0; n < (i?.count ?? a.count); n += 3) tris.push([0, 1, 2].map((k) => pts[i ? i.getX(n + k) : n + k])); });
  const bvh = arvore(tris.slice()), reach = new THREE.Box3(); for (const tri of tris) for (const pt of tri) reach.expandByPoint(pt);
  const amostras = [];
  raiz.traverse((o) => { if (!o.isSkinnedMesh) return; const { skinIndex: si, skinWeight: sw } = o.geometry.attributes, bones = o.skeleton.bones;
    for (let i = 0; i < si.count; i++) { const bw = {}; for (const k of ['getX', 'getY', 'getZ', 'getW']) bw[bones[si[k](i)]?.name] = sw[k](i);
      const mid = Object.entries(bw).reduce((s, [name, n]) => s + (/^(Hips|Spine\\d*|Neck|Head|RightShoulder|LeftShoulder)$/.test(name) ? n : 0), 0);
      if (mid >= .65) amostras.push({ o, i, lado: 'Torso', osso: null });
      for (const lado of ['Left', 'Right']) for (const regiao of ['ForeArm', 'Arm']) {
        const osso = bones.find((x) => x.name.toLowerCase() === (lado + (regiao === 'Arm' ? 'Arm' : 'ForeArm')).toLowerCase());
        const fim = bones.find((x) => x.name.toLowerCase() === (lado + (regiao === 'Arm' ? 'ForeArm' : 'Hand')).toLowerCase());
        if (!osso || !fim || (bw[osso.name] || 0) < .5 || (bw[lado + 'Hand'] || 0) > .1) continue;
        amostras.push({ o, i, lado, osso, fim }); } } });
  const contato = new Set(), tronco = new Set(), braco = new Set(), apoio = [];
  for (let f = 0; f < passos; f++) {
    if (aoQuadro) aoQuadro(f, c);
    c.update(1 / 60, mover, false, mover ? 1 : 0, false, 0); raiz.updateMatrixWorld(true); inverse.copy(prop.matrixWorld).invert();
    if (!c._upperName && c._drawT <= 0 && c.reloadK <= .05) {
      const { end, endOffset, fore } = c.ikL; palma.copy(end.localToWorld(endOffset.clone())).applyMatrix4(inverse);
      const sq = superficie(bvh, palma, fore.z); if (Number.isFinite(sq)) apoio.push(Math.sqrt(sq) * prop.getWorldScale(v()).x * 1000);
    }
    for (const s of amostras) {
      s.o.getVertexPosition(s.i, point).applyMatrix4(s.o.matrixWorld);
      if (s.osso) { const a = s.osso.getWorldPosition(v()), axis = s.fim.getWorldPosition(v()).sub(a), along = point.clone().sub(a).dot(axis) / axis.lengthSq(); if (along < .08 || along > .84) continue; }
      local.copy(point).applyMatrix4(inverse); if (!reach.containsPoint(local)) continue;
      const dentro = dirs.every((d) => { ray.set(local, d); const ds = []; cruza(bvh, ds); ds.sort((x, y) => x - y); return ds.filter((t, i) => !i || t - ds[i - 1] > 1e-5).length % 2; });
      if (dentro) { contato.add(f); (s.lado === 'Torso' ? tronco : braco).add(f); }
    }
  }
  const st = (a) => a.length ? [a.toSorted((x, y) => x - y)[Math.ceil(.95 * a.length) - 1], Math.max(...a)].map((x) => +x.toFixed(2)) : null;
  return { quadros: passos, comContato: contato.size, tronco: tronco.size, braco: braco.size, apoioMm: st(apoio) };
};`;

async function abrirPagina(page, modulo, porte) {
  const hashes = {};
  page.on('response', async (res) => {
    const u = new URL(res.url());
    if (u.pathname === '/js/glbchars.js' || /\/packs\/character\/corisco\/0\.2\.0\/model\/.*\.glb$/.test(u.pathname) || u.pathname === '/models/weapons/m4.glb' || u.pathname === '/models/anims/porte.glb') {
      try { hashes[u.pathname] = `${res.status()} ${sha(Buffer.from(await res.body()))}`; } catch { /* corpo já consumido */ }
    }
  });
  if (modulo) await page.route(/\/js\/glbchars\.js(\?.*)?$/, (r) => r.fulfill({ contentType: 'text/javascript', body: readFileSync(modulo, 'utf8') }));
  if (porte === 'sem-porte') await page.route(/\/models\/anims\/porte\.glb(\?.*)?$/, (r) => r.fulfill({ status: 404, body: '' }));
  return hashes;
}
async function preparar(page, vista, play, porte) {
  await page.goto(`${BASE}/mounttest.html?char=corisco&w=m4&view=${vista}&play=${play}&manual=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.MOUNT_READY, null, { timeout: 120000 });
  await page.addScriptTag({ type: 'module', content: AMOSTRADOR });
  await page.waitForFunction(() => typeof window.__csf === 'function', null, { timeout: 30000 });
  // o porte assenta de forma assíncrona como no jogo; espera antes do primeiro quadro medido
  if (porte === 'com-porte') await page.waitForFunction(() => window.MOUNT_CTRL?.porte?.pronto === true, null, { timeout: 30000 });
}
const lerEstado = (page) => page.evaluate(() => {
  const c = window.MOUNT_CTRL, ik = c.ikL;
  const palma = ik.end.localToWorld(ik.endOffset.clone()), alvo = ik.gun.localToWorld(ik.fore.clone());
  return { stockFit: c.tpMount?.stockFit ?? null, stockIk: c.tpMount?.stockIk ?? null, portePronto: c.porte?.pronto ?? null,
    estado: c.curName ?? null, tempo: c.cur?.time ?? null, arma: c.weaponId ?? null, lod: c.lod ?? null,
    residualMm: +(palma.distanceTo(alvo) * 1000).toFixed(2) };
});

try {
  // ── caminhada, com e sem porte: controle | antes | depois ────────────────────────────────────────
  for (const porte of ['com-porte', 'sem-porte']) {
    for (const [nome, modulo] of [['controle', controle], ['antes', antes], ['depois', null]]) {
      const ctx = await browser.newContext({ viewport: { width: 1100, height: 1100 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const hashes = await abrirPagina(page, modulo, porte);
      for (const vista of VISTAS) {
        await preparar(page, vista, 'walk', porte);
        await page.evaluate((n) => { for (let i = 0; i < n; i++) window.STEP(1 / 60); window.RENDER(); }, QUADROS);
        const estado = await lerEstado(page);
        const chave = `${nome}-${porte}-${vista}`, arquivo = `${QUADROS_DIR}/${chave}.png`;
        await page.screenshot({ path: arquivo });
        quadros[chave] = arquivo;
        receipt[chave] = { ...estado, hashes, quadros: QUADROS, png: sha(readFileSync(arquivo)) };
        console.log(chave, JSON.stringify(estado));
      }
      await ctx.close();
    }
  }
  // ── caminho do JOGO (com porte.glb): controle | depois, à distância de jogo e em close ────────────
  for (const [nome, modulo] of [['controle', controle], ['depois', null]]) {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 1100 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const hashes = await abrirPagina(page, modulo, 'com-porte');
    for (const [estadoNome, play, mover, pitch, salto, fotoEm] of JOGO) {
      await preparar(page, 'tq', play, 'com-porte');
      const medido = await page.evaluate(({ mover, pitch, n, salto }) => {
        const c = window.MOUNT_CTRL;
        if (pitch) c.aimPitch = pitch;
        for (let i = 0; i < 60; i++) window.STEP(1 / 60);
        const aoQuadro = salto ? (f, ctrl) => { if (f === 0) ctrl.setAr(true); if (f === 40) ctrl.setAr(false); } : null;
        const m = window.__csf(c, n, mover, aoQuadro);
        window.RENDER();
        return m;
      }, { mover, pitch, n: mover ? 80 : 72, salto });
      if (fotoEm != null) {
        // a foto do salto vai no quadro de maior afastamento da mão de apoio, não no pouso
        await preparar(page, 'tq', play, 'com-porte');
        await page.evaluate(({ fotoEm }) => { const c = window.MOUNT_CTRL; c.setAr(true); for (let i = 0; i <= fotoEm; i++) window.STEP(1 / 60); window.RENDER(); }, { fotoEm });
      }
      const estado = await lerEstado(page);
      const chave = `jogo-${estadoNome}-${nome}`, arquivo = `${QUADROS_DIR}/${chave}.png`;
      await page.screenshot({ path: arquivo });
      quadros[chave] = arquivo;
      jogo[`${estadoNome}-${nome}`] = { ...estado, ...medido, hashes, png: sha(readFileSync(arquivo)) };
      console.log(chave, JSON.stringify({ ...estado, ...medido }));
    }
    await ctx.close();
  }
  receipt.jogo = jogo;
} finally {
  await browser.close();
  servidor.kill?.();
}
// Recortes ampliados 3×: uma linha por modo (controle | antes | depois), rótulo em cima de cada quadro.
const rotulo = (texto, w, h = 28, tamanho = 15) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#111"/><text x="8" y="${h - 9}" font-family="monospace" font-size="${tamanho}" fill="#9fe">${texto}</text></svg>`);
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
// Caminho do jogo: por estado, uma linha à distância de jogo (controle | depois) e uma em close do ombro.
for (const [estadoNome] of JOGO) {
  const c = jogo[`${estadoNome}-controle`], d = jogo[`${estadoNome}-depois`];
  const resumo = (r) => `${r.comContato}/${r.quadros} quadros com a M4 em braço/tronco (tronco ${r.tronco}, braço ${r.braco}) · apoio p95/máx ${r.apoioMm?.join(' / ') ?? '-'} mm`;
  const salto = estadoNome === 'jump';
  const recorte = salto ? SALTO : OMBRO, escala = salto ? 1.6 : 2;
  const inteiro = 540, closeW = Math.round(recorte.w * escala), closeH = Math.round(recorte.h * escala);
  const celulas = [];
  for (const [k, r] of [c, d].entries()) {
    const esquerda = k * (inteiro + 8);
    const cheio = await sharp(quadros[`jogo-${estadoNome}-${k ? 'depois' : 'controle'}`]).resize(inteiro, inteiro).png().toBuffer();
    celulas.push({ input: cheio, top: 28, left: esquerda });
    celulas.push({ input: rotulo(`${k ? 'depois' : 'controle'} · ${estadoNome}${estadoNome === 'aim' ? ' (aimPitch 0,65)' : salto ? ' (salto pelo caminho do jogador; foto no quadro 9, o pior)' : ''} · ${resumo(r)}`, inteiro, 28, 13), top: 0, left: esquerda });
    const close = await sharp(quadros[`jogo-${estadoNome}-${k ? 'depois' : 'controle'}`]).extract({ left: recorte.x, top: recorte.y, width: recorte.w, height: recorte.h })
      .resize(closeW, closeH, salto ? { kernel: 'lanczos3' } : { kernel: 'nearest' }).png().toBuffer();
    celulas.push({ input: close, top: 28 + inteiro + 12 + 28, left: esquerda + Math.round((inteiro - closeW) / 2) });
    celulas.push({ input: rotulo(salto ? `close: arma, mãos, coronha e mandíbula (${escala}×)` : `close: coronha, ombro e mandíbula (${escala}×)`, closeW), top: 28 + inteiro + 12, left: esquerda + Math.round((inteiro - closeW) / 2) });
  }
  const LARG = 2 * inteiro + 8, ALT = 2 * 28 + inteiro + 12 + 28 + closeH + 12;
  await sharp({ create: { width: LARG, height: ALT, channels: 3, background: '#111' } }).composite(celulas).jpeg({ quality: 92 }).toFile(`${saida}/jogo-${estadoNome}.jpg`);
}
writeFileSync(`${saida}/captura.json`, JSON.stringify(receipt, null, 2));
console.log('capturas ->', saida);
