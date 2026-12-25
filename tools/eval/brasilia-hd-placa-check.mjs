/* Todo material da Praça HD compila na placa de vídeo, nas três horas do dia e também sem WebGL2.
   O `eval:brasilia_hd` lê o texto do shader em node; quem diz se ele compila é o navegador. Em 25/12/2026 a noite sem
   WebGL2 tinha 10 materiais que não compilavam (paredes e janelas pretas) com aquele portão verde.
     PLA1  nenhum programa reprovado, com todo objeto visível desenhado uma vez
     PLA2  os materiais da Praça chegaram à placa: sem eles, "nenhum erro" não prova nada
     PLA3  o caso é o pedido: a hora certa, e WebGL1 quando se tira o WebGL2
     PLA4  de manhã a calçada no sol clareia a parede da frente do Planalto, que está à sombra, também na qualidade baixa.
           Até 25/12/2026 a baixa pulava essa luz: a parede dava 153 no celular e 187 no PC (foto de 1500x1000, manhã)
   Mutantes: --mutante=noite-sem-placa -> PLA1 (o defeito de 25/12), --mutante=pedra-sem-varying -> PLA1 e
   --mutante=fachada-cinza -> PLA4.
   USO: npm run eval:brasilia_hd_placa   (CASOS=noite,noite-webgl1 roda só esses) */
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { subirServe } from './lib/serve-eval.mjs';

const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice(10);
const MUTANTES = {
  'noite-sem-placa': { caso: 'noite-webgl1', rota: /\/js\/map_brasilia_hd_noite\.js/, antes: 'base.onBeforeCompile(s, r);', depois: 'base.onBeforeCompile(s);' },
  'pedra-sem-varying': { caso: 'manha', rota: /\/js\/map_brasilia_hd_chao\.js/, antes: "'#include <common>\\nvarying vec2 vMundo; uniform sampler2D tMancha;", depois: "'#include <common>\\nuniform sampler2D tMancha;" },
  'fachada-cinza': { caso: 'manha-baixa', cai: 'PLA4', rota: /\/js\/map_brasilia_hd_saloes\.js/, antes: 'if (sala.recebe(nome)) o.material', depois: 'if (!simples && sala.recebe(nome)) o.material' },
};
if (MUT && !MUTANTES[MUT]) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }
const pedidos = MUT ? [MUTANTES[MUT].caso] : (process.env.CASOS || 'manha,manha-baixa,tarde,noite,noite-webgl1').split(',');
/* Programas distintos da Praça em 25/12/2026: 77 de manhã e à tarde, 76 à noite, 142 sem WebGL2. O piso é metade do menor. */
const PISO = 38;
/* Tons a mais de verde (0 a 255) na parede em 25/12/2026, neste palco: 33 na baixa e 19 na alta. O mínimo é metade do menor. */
const CALCADA = 9;
/* O shader não muda com o tamanho da imagem, e sem placa de vídeo as texturas do kit levam a maior parte do tempo. */
const MIUDA = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#808080' } }).webp().toBuffer();

const BASE = process.env.BASE || `http://127.0.0.1:${process.env.PORTA || 9453}`;
const pw = await import(pathToFileURL(`${execSync('npm root -g').toString().trim()}/playwright/index.js`).href);
const servidor = process.env.BASE ? null : await subirServe(new URL(BASE).port, { url: BASE });
const browser = await (pw.chromium || pw.default.chromium).launch({
  executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--headless=new', '--mute-audio', '--enable-unsafe-swiftshader'] });

async function mede(caso) {
  const [hora, jeito] = caso.split('-'), page = await browser.newPage({ viewport: { width: 480, height: 320 }, bypassCSP: true });
  try {
    /* Em render por software o jogo desliga o pós, e a CI só tem software: o nome da placa vira o de uma GPU. */
    await page.addInitScript((semWebgl2) => {
      for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) { const le = C.prototype.getParameter; C.prototype.getParameter = function (p) { return p === 0x9246 ? 'ANGLE (Apple, Apple M1)' : le.call(this, p); }; }
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
      if (semWebgl2) { const pega = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (tipo, ...r) { return tipo === 'webgl2' ? null : pega.call(this, tipo, ...r); }; }
    }, jeito === 'webgl1');
    if (jeito === 'baixa') await page.addInitScript(() => localStorage.setItem('awpbr_settings', JSON.stringify({ quality: 'low' })));
    await page.route(/brasilia-hd\/kit\/[^?]*\.(cor|normal|orm)\.webp/, (r) => r.fulfill({ contentType: 'image/webp', body: MIUDA }));
    let aplicou = !MUT;
    if (MUT) await page.route(MUTANTES[MUT].rota, async (r) => {
      const res = await r.fetch(), corpo = await res.text(), { antes, depois } = MUTANTES[MUT];
      if (corpo.split(antes).length !== 2) throw new Error(`mutante ${MUT} não aplicou`);
      aplicou = true; await r.fulfill({ response: res, body: corpo.replace(antes, depois) });
    });
    await page.goto(`${BASE}/?ui=v3&debug=1&oficina=1&auto=P,mst&map=praca_poderes_hd&hora=${hora}&lang=pt&adaptativa=0`, { waitUntil: 'commit', timeout: 120000 });
    await page.waitForFunction(() => window.__game?.state === 'live', null, { timeout: 480000 });
    const v = await page.evaluate(async () => {
      const { LOOK, horasDoMapa, defineHora } = await import('./js/look.js'), g = window.__game, id = 'praca_poderes_hd', usada = LOOK[id], soltos = [];
      g.update = () => {}; g.scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; soltos.push(o); } });
      g.renderer.shadowMap.needsUpdate = true; g.renderer.render(g.scene, g.camera); for (const o of soltos) o.frustumCulled = true;
      const todos = g.renderer.info.programs, ruins = todos.filter((p) => { p.getUniforms(); return p.diagnostics && !p.diagnostics.runnable; });
      const texto = (p) => [p.diagnostics.fragmentShader.log, p.diagnostics.vertexShader.log, p.diagnostics.programLog].filter(Boolean).join(' ').split('\n')[0].slice(0, 160);
      /* A parede redonda da frente do Planalto, vista da praça: quanto ela perde quando a luz que vem da calçada some. */
      const gl = g.renderer.getContext(), luzes = new Set(), px = new Uint8Array(8 * 24 * 4), c = g.camera;
      for (const b of g.bots || []) if (b.mesh?.group) b.mesh.group.visible = false; if (g.vm?.root) g.vm.root.visible = false;
      c.position.set(20, 1.62, -40); c.up.set(0, 1, 0); c.lookAt(-6, 5, -82); c.updateMatrixWorld(true);
      const parede = () => { for (let i = 0; i < 3; i++) g.renderer.render(g.scene, c); const e = gl.drawingBufferWidth / 480; gl.readPixels(Math.round(318 * e), Math.round((320 - 172) * e), 8, 24, gl.RGBA, gl.UNSIGNED_BYTE, px); let t = 0; for (let i = 1; i < px.length; i += 4) t += px[i]; return t / (px.length / 4); };
      const com = parede(); g.scene.traverse((o) => { for (const m of [].concat(o.material || [])) { const u = m && g.renderer.properties.get(m).uniforms?.uCalcada; if (u) luzes.add(u); } });
      for (const u of luzes) u.value = u.value.clone().set(0, 0, 0); const sem = parede();
      return { com, sem, hora: horasDoMapa(id).find((h) => { defineHora(id, 0, h); return LOOK[id] === usada; }), webgl2: g.renderer.capabilities.isWebGL2, praca: todos.filter((p) => /hd-/.test(p.cacheKey)).length, todos: todos.length, ruins: ruins.map((p) => `${(p.cacheKey.match(/hd-[\w+-]+/) || [p.name])[0]}: ${texto(p)}`) };
    });
    if (!aplicou) throw new Error(`mutante ${MUT} não aplicou`);
    return [
      ['PLA1', !v.ruins.length, `${v.ruins.length} de ${v.todos} programas reprovados pela placa${v.ruins.length ? `\n         ${v.ruins.slice(0, 6).join('\n         ')}` : ''}`],
      ['PLA2', v.praca >= PISO, `${v.praca} programas da Praça (piso ${PISO})`],
      ['PLA3', v.hora === hora && v.webgl2 === (jeito !== 'webgl1'), `hora ${v.hora}, WebGL${v.webgl2 ? 2 : 1}`],
      ...(hora === 'manha' ? [['PLA4', v.com - v.sem >= CALCADA, `parede do Planalto ${v.com.toFixed(0)} com a luz da calçada e ${v.sem.toFixed(0)} sem ela (mínimo ${CALCADA} a mais)`]] : []),
    ];
  } finally { await page.close(); }
}

let sair = 2;
try {
  const caiu = [];
  for (const caso of pedidos) for (const [id, ok, msg] of await mede(caso)) { console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${id} ${caso} · ${msg}`); if (!ok) caiu.push(id); }
  if (MUT) { sair = caiu.length && caiu.every((id) => id === (MUTANTES[MUT].cai || 'PLA1')) ? 0 : 1; console.log(sair ? `mutante ${MUT} passou batido` : `mutante ${MUT} reprovado como devia`); } else sair = caiu.length ? 1 : 0;
} finally { await browser.close(); servidor?.kill(); }
process.exit(sair);
