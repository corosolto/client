/* O jogo abre com a luz do mapa pronta, e a placa de vídeo aceita todo programa que o render pede.
     REN1  nenhum programa reprovado pela placa, com WebGL2 e sem ele
     REN2  a luz do céu está assada quando a partida começa, é mais escura embaixo de telhado do que na rua, vale também
           para a câmera da luneta, e a exposição da cena não apaga água e poeira
     REN3  cada peça muda a imagem: a que não muda está desligada
   Mutantes: sem-varying -> REN1 · sem-preparo, telhado-de-vidro, lente-apagada e poeira-apagada -> REN2 · parede-lisa -> REN3.
   USO: npm run eval:render   (CASOS=webgl2 ou CASOS=webgl1 roda só um) */
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { subirServe } from './lib/serve-eval.mjs';

const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice(10);
const LUZ = /\/js\/luz-global\.js/, POS = /\/js\/bloom\.js/, RELEVO = /\/js\/relevo\.js/;
const MUTANTES = {
  'sem-varying': { cai: 'REN1', rota: LUZ, antes: 'float lgEspelho = 0.0; vec4 lgR;', depois: 'float lgEspelho = 0.0;' },
  'sem-preparo': { cai: 'REN2', rota: POS, antes: 'scene.userData.__lg?.avanca(rawRender, camera, true);', depois: '' },
  'telhado-de-vidro': { cai: 'REN2', rota: LUZ, antes: 'v += step( q.z - 0.0006,', depois: 'v += step( - 9.0,' },
  'lente-apagada': { cai: 'REN2', rota: POS, antes: 'lg?.liga(); rawRender(scene, camera); lg?.desliga();', depois: 'rawRender(scene, camera);' },
  'poeira-apagada': { cai: 'REN2', rota: POS, antes: 'cp._water.ganho(lg?.pronto ? 1 / lg.par.exposicao : 1);', depois: '' },
  'parede-lisa': { cai: 'REN3', rota: RELEVO, antes: "RELEVO: '' }; if (t.chao)", depois: '}; if (t.chao)' },
};
if (MUT && !MUTANTES[MUT]) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }
const casos = MUT ? ['webgl2'] : (process.env.CASOS || 'webgl2,webgl1').split(',');
/* Escadão: tem rua ao sol, casa com telhado e céu de foto. */
const MAPA = 'escadao', BASE = process.env.BASE || `http://127.0.0.1:${process.env.PORTA || 9455}`;
const pw = await import(pathToFileURL(`${execSync('npm root -g').toString().trim()}/playwright/index.js`).href);
const servidor = process.env.BASE ? null : await subirServe(new URL(BASE).port, { url: BASE });
const browser = await (pw.chromium || pw.default.chromium).launch({
  executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--headless=new', '--mute-audio', '--enable-unsafe-swiftshader'] });

async function mede(caso) {
  const page = await browser.newPage({ viewport: { width: 480, height: 320 }, bypassCSP: true });
  try {
    /* Em render por software o jogo desliga o pós, e a CI só tem software: o nome da placa vira o de uma GPU. */
    await page.addInitScript((semWebgl2) => {
      for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) { const le = C.prototype.getParameter; C.prototype.getParameter = function (p) { return p === 0x9246 ? 'ANGLE (Apple, Apple M1)' : le.call(this, p); }; }
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
      if (semWebgl2) { const pega = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (tipo, ...r) { return tipo === 'webgl2' ? null : pega.call(this, tipo, ...r); }; }
    }, caso === 'webgl1');
    let aplicou = !MUT;
    if (MUT) await page.route(MUTANTES[MUT].rota, async (r) => {
      const res = await r.fetch(), corpo = await res.text(), { antes, depois } = MUTANTES[MUT];
      if (corpo.split(antes).length !== 2) throw new Error(`mutante ${MUT} não aplicou`);
      aplicou = true; await r.fulfill({ response: res, body: corpo.replace(antes, depois) });
    });
    await page.goto(`${BASE}/?ui=v3&debug=1&oficina=1&auto=P,mst&map=${MAPA}&lang=pt&adaptativa=0`, { waitUntil: 'commit', timeout: 120000 });
    // no instante em que a tela de carregamento sai, que é o primeiro quadro que o jogador vê
    const luz = await (await page.waitForFunction(() => { const g = window.__game, tela = document.getElementById('load-overlay'); if (!g || !tela?.classList.contains('hidden')) return null; return { pronto: !!g.scene.userData.__lg?.pronto }; }, null, { timeout: 480000, polling: 'raf' })).jsonValue();
    await page.waitForFunction(() => { const g = window.__game; if (g?.state !== 'live') return false; g.update = () => {}; return true; }, null, { timeout: 480000, polling: 16 });
    const v = await page.evaluate(async () => {
      const { compositorDe } = await import('./js/bloom.js'), g = window.__game, s = g.scene, c = g.camera, r = g.renderer, gl = r.getContext(), lg = s.userData.__lg, V = c.position.constructor;
      /* Quintal do Escadão: chão ao sol, muro e telhado na mesma vista. */
      c.position.set(-1, 9.22, -30); c.lookAt(0, 4, 0); c.updateMatrixWorld(true); for (let i = 0; i < 6; i++) r.render(s, c);
      const o = { webgl2: r.capabilities.isWebGL2, temLuz: !!lg };
      const ruins = r.info.programs.filter((p) => { p.getUniforms(); return p.diagnostics && !p.diagnostics.runnable; });
      o.programas = r.info.programs.length; o.ruins = ruins.map((p) => `${p.name}: ${[p.diagnostics.fragmentShader.log, p.diagnostics.programLog].filter(Boolean).join(' ').split('\n')[0].slice(0, 140)}`);
      if (!lg) return o;
      const m = g.world;
      /* Embaixo de telhado = laje que passa 1,4 m do ponto para todo lado, para beiral não contar; rua = nada em cima. */
      const chao = (x, z) => m.groundHeight?.(x, z, 50) ?? 0, cobre = (x, y, z) => (m.colliders || []).some((k) => k.minX < x - 1.4 && k.maxX > x + 1.4 && k.minZ < z - 1.4 && k.maxZ > z + 1.4 && k.minY > y + 1.9);
      const dentro = [], fora = [], p = new V(), b = m.bounds;
      for (let x = b.minX + 2; x < b.maxX - 2; x += 1.5) for (let z = b.minZ + 2; z < b.maxZ - 2; z += 1.5) { const y = chao(x, z); p.set(x, y + 1.2, z); (cobre(x, y, z) ? dentro : fora).push(lg.claridadeEm(p)); }
      const meio = (a) => a.reduce((t, k) => t + k, 0) / a.length; o.pontos = [dentro.length, fora.length]; o.dentro = meio(dentro); o.fora = meio(fora);
      /* A mesma vista num alvo, como a luneta faz, com a luz assada e sem ela. */
      const { WebGLRenderTarget } = await import('three'), alvo = new WebGLRenderTarget(96, 64), px = new Uint8Array(96 * 64 * 4);
      const noAlvo = () => { r.setRenderTarget(alvo); r.render(s, c); r.setRenderTarget(null); r.readRenderTargetPixels(alvo, 0, 0, 96, 64, px); let t = 0; for (let i = 0; i < px.length; i += 4) t += px[i + 1]; return t; };
      const com = noAlvo(); s.userData.__lg = undefined; const sem = noAlvo(); s.userData.__lg = lg; alvo.dispose(); o.lente = com / sem;
      o.poeira = (s.userData.softs?.[0]?.uniforms.uGanho.value ?? 0) * lg.par.exposicao;
      const quadro = () => { r.render(s, c); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, q = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, q); return q; };
      const firme = (n = 10) => { let q; for (let i = 0; i < n; i++) q = quadro(); return q; };
      const dif = (x, y) => { let t = 0; for (let i = 0; i < x.length; i += 4) t += Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]); return t / (x.length / 4 * 3); };
      /* O grão muda a cada quadro e é maior que a peça: fica de fora desta medida. */
      const cp = compositorDe(s); cp._composite.uniforms.uLens.value.z = 0; if (cp._aa) cp._aa.uniforms.uAa.value.z = 0; Object.defineProperty(cp, '_time', { get: () => 0, set() {} }); g.vm.root.visible = false;
      firme(20); o.pecas = {}; const troca = (nome, liga, desliga) => { const a = firme(3); desliga(); const d = firme(3); liga(); const z = firme(3); o.pecas[nome] = [+dif(a, d).toFixed(3), +dif(a, z).toFixed(3)]; };
      troca('luz do céu', () => { lg.par.indireto = 1; }, () => { lg.par.indireto = 0; });
      troca('relevo', () => lg.relevo({ mancha: lg.par.mancha, molhado: lg.par.molhado, grao: 0.2, liso: 0.3, fundo: 0.007, onda: 1 }), () => lg.relevo({ mancha: 0, molhado: 0, grao: 0, liso: 0, fundo: 0, onda: 0 }));
      return o;
    });
    if (!aplicou) throw new Error(`mutante ${MUT} não aplicou`);
    const res = [
      ['REN1', !v.ruins.length && v.programas > 10 && v.webgl2 === (caso === 'webgl2'), `${v.ruins.length} de ${v.programas} programas reprovados${v.ruins.length ? `: ${v.ruins.slice(0, 3).join(' | ')}` : ''}`],
    ];
    if (caso === 'webgl1') return [...res, ['REN2', !v.temLuz, 'sem WebGL2 o jogo abre no render antigo']];
    const mudas = Object.entries(v.pecas).filter(([, [d, z]]) => d < 0.03 || d < z * 2);
    return [...res,
      ['REN2', luz.pronto && v.pontos.every((n) => n > 8) && v.dentro < v.fora * 0.75 && v.lente > 1.2 && Math.abs(v.poeira - 1) < 0.01, `assada na abertura: ${luz.pronto ? 'sim' : 'não'}; claridade ${v.dentro?.toFixed(2)} embaixo de telhado e ${v.fora?.toFixed(2)} na rua (${v.pontos.join(' e ')} pontos); luneta ${v.lente?.toFixed(2)}x a cena sem luz assada; poeira ${v.poeira?.toFixed(2)}`],
      ['REN3', !mudas.length, mudas.length ? `não muda a imagem: ${mudas.map(([n, d]) => `${n} (${d.join(' contra ')} de ruído)`).join(', ')}` : Object.entries(v.pecas).map(([n, [d]]) => `${n} ${d}`).join(', ')],
    ];
  } finally { await page.close(); }
}

let sair = 2;
try {
  const caiu = [];
  for (const caso of casos) for (const [id, ok, msg] of await mede(caso)) { console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${id} ${caso} · ${msg}`); if (!ok) caiu.push(id); }
  if (MUT) { sair = caiu.includes(MUTANTES[MUT].cai) ? 0 : 1; console.log(sair ? `mutante ${MUT} passou batido` : `mutante ${MUT} reprovado como devia`); } else sair = caiu.length ? 1 : 0;
} finally { await browser.close(); servidor?.kill(); }
process.exit(sair);
