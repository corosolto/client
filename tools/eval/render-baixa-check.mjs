/* A qualidade baixa, que é a que o celular escolhe sozinho, recebe a luz do mapa.
   Em 25/12/2026 o render novo só trocava o céu ali: sem pós não havia luz assada, sombra nem relevo, e a névoa, somada
   depois da curva de tom, virava branco na Quebrada.
     RBX1  abre sem pós, sem programa reprovado, com a luz assada e a exposição medida antes da partida
     RBX2  o sol faz sombra: tirar a sombra parada clareia o chão, e a troca de degrau não a descarta
     RBX3  a névoa fechada tem a cor do horizonte do céu, sem estourar
     RBX4  a claridade fica perto da do render completo na mesma vista
     RBX5  a arma aparece por cima do mundo, na mesma luz
     RBX6  nada é compilado duas vezes: a foto do sol e a medida da exposição usam os programas da tela, e o cenário do menu os da partida
   Mutantes: sem-luz, sombra-vazia e sombra-descartada -> RBX2 · nevoa-crua -> RBX3 · ceu-cru -> RBX3 ·
   sem-olho -> RBX4 · arma-crua -> RBX5 · dois-alvos e menu-sem-sombra -> RBX6.
   USO: node tools/eval/render-baixa-check.mjs [--mutante=<nome> | --mutantes [--lote=1/2]] */
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { subirServe } from './lib/serve-eval.mjs';

const DIRETA = /\/js\/luz-direta\.js/, LUZ = /\/js\/luz-global\.js/, POS = /\/js\/bloom\.js/, SOMBRA = /\/js\/mapquality\.js/;
const MUTANTES = {
  'sem-luz': { cai: 'RBX2', rota: DIRETA, antes: 'lg.liga(); try {', depois: 'try {' },
  'sombra-vazia': { cai: 'RBX2', rota: LUZ, antes: 'this._semGente(() => sm.render([l], this.scene, camera));', depois: '' },
  'sombra-descartada': { cai: 'RBX2', rota: SOMBRA, antes: ' || sun.userData.sombraFixa', depois: '' },
  'nevoa-crua': { cai: 'RBX3', rota: POS, antes: 'owfC = toneMapping( owfC );', depois: '' },
  'ceu-cru': { cai: 'RBX3', rota: POS, antes: 'if ( uTomD.w > 0.0 || backgroundIntensity > 1.05 )', depois: 'if ( uTomD.w > 9.0 )' },
  'sem-olho': { cai: 'RBX4', rota: DIRETA, antes: 'p.exposicao * (lg.olho || 1)', depois: 'p.exposicao' },
  'arma-crua': { cai: 'RBX5', rota: DIRETA, antes: 'lg.naMao(atual.camera);', depois: 'lg.naMao(null);' },
  'dois-alvos': { cai: 'RBX6', rota: LUZ, antes: 'rt.isXRRenderTarget = true;', depois: '' },
  'menu-sem-sombra': { cai: 'RBX6', rota: DIRETA, antes: 'sm.enabled = true; sm.autoUpdate = false;', depois: 'sm.autoUpdate = false;' },
};
const opcao = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.split('=')[1] || '';
const UM = opcao('mutante'), [lote, lotes] = (opcao('lote') || '1/1').split('/').map(Number);
if (UM && !MUTANTES[UM]) { console.error(`mutante desconhecido: ${UM}`); process.exit(2); }
if (!(lote >= 1 && lote <= lotes)) { console.error(`lote inválido: ${opcao('lote')}`); process.exit(2); }
const rodadas = UM ? [UM] : process.argv.includes('--mutantes') ? Object.keys(MUTANTES).filter((_, i) => i % lotes === lote - 1) : [''];
const MAPA = 'quebrada', BASE = process.env.BASE || `http://127.0.0.1:${process.env.PORTA || 9456}`;
const pw = await import(pathToFileURL(`${execSync('npm root -g').toString().trim()}/playwright/index.js`).href);
const servidor = process.env.BASE ? null : await subirServe(new URL(BASE).port, { url: BASE });
const browser = await (pw.chromium || pw.default.chromium).launch({
  executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--headless=new', '--mute-audio', '--enable-unsafe-swiftshader'] });

async function mede(qualidade, MUT = '') {
  const page = await browser.newPage({ viewport: { width: 480, height: 320 }, bypassCSP: true }), queixas = [];
  page.on('console', (m) => { if (/GL_INVALID|Feedback loop/.test(m.text())) queixas.push(m.text().slice(0, 140)); });
  try {
    /* A CI só tem render por software, que o jogo manda para o modo de compatibilidade: o nome da placa vira o de uma GPU. */
    await page.addInitScript((quality) => {
      const le = WebGL2RenderingContext.prototype.getParameter; WebGL2RenderingContext.prototype.getParameter = function (p) { return p === 0x9246 ? 'ANGLE (Apple, Apple M1)' : le.call(this, p); };
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
      localStorage.setItem('awpbr_settings', JSON.stringify({ quality })); localStorage.setItem('cs_quality_auto', 'manual');
    }, qualidade);
    let aplicou = !MUT;
    if (MUT) await page.route(MUTANTES[MUT].rota, async (r) => {
      const res = await r.fetch(), corpo = await res.text(), { antes, depois } = MUTANTES[MUT]; aplicou = true;
      if (process.env.CONTROLE) { await r.fulfill({ response: res, body: corpo }); return; }   // sem a troca, todo mutante tem de passar batido
      if (corpo.split(antes).length !== 2) throw new Error(`mutante ${MUT} não aplicou`);
      await r.fulfill({ response: res, body: corpo.replace(antes, depois) });
    });
    await page.goto(`${BASE}/?ui=v3&debug=1&auto=P,mst&map=${MAPA}&lang=pt&adaptativa=0`, { waitUntil: 'commit', timeout: 120000 });
    const abriu = await (await page.waitForFunction(() => { const g = window.__game, tela = document.getElementById('load-overlay'), lg = g?.scene.userData.__lg; return g && tela?.classList.contains('hidden') ? { pronto: !!lg?.pronto, olho: lg?.olho ?? 0 } : null; }, null, { timeout: 480000, polling: 'raf' })).jsonValue();
    await page.waitForFunction(() => { const g = window.__game; if (g?.state !== 'live') return false; g.update = () => {}; return true; }, null, { timeout: 480000, polling: 16 });
    const v = await page.evaluate(async () => {
      const { compositorDe } = await import('./js/bloom.js'), g = window.__game, s = g.scene, c = g.camera, r = g.renderer, gl = r.getContext(), lg = s.userData.__lg;
      for (const b of g.bots || []) if (b.mesh?.group) b.mesh.group.visible = false;
      /* A rua da Quebrada das fotos de comparação: chão com sol e sombra, muro e o horizonte ao fundo. */
      const olha = (alto) => { c.position.set(-22, 1.62, -42.7); c.up.set(0, 1, 0); c.lookAt(0, alto, -8); c.updateMatrixWorld(true); };
      const tela = () => { const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return { W, H, b }; };
      const mundo = (n = 1) => { let q; for (let i = 0; i < n; i++) { r.render(s, c); q = tela(); } return q; };
      const cor = ({ b, W, H }, y0, y1) => { const t = [0, 0, 0]; let n = 0; for (let y = Math.floor(H * y0); y < H * y1; y++) for (let x = 0; x < W; x += 2) { const i = (y * W + x) * 4; for (let k = 0; k < 3; k++) t[k] += b[i + k]; n++; } return t.map((k) => +(k / n).toFixed(1)); };
      const verde = (q) => cor(q, 0, 0.45)[1], pos = !!compositorDe(s); g.vm.root.visible = false; olha(2.4);
      const cheio = mundo(pos ? 40 : 2), o = { pos, claro: verde(cheio) }; if (pos) return o;
      const ruins = r.info.programs.filter((p) => { p.getUniforms(); return p.diagnostics && !p.diagnostics.runnable; }); o.programas = r.info.programs.length; o.ruins = ruins.map((p) => `${p.name}: ${p.diagnostics.fragmentShader.log.split('\n')[0].slice(0, 140)}`);
      /* `srgb-linear` na chave = programa feito para um alvo que não é a tela. */
      const fisicos = () => r.info.programs.filter((p) => p.cacheKey.startsWith('physical')); o.dobro = fisicos().filter((p) => p.cacheKey.includes('srgb-linear')).length;
      const T = await import('three'), menu = new T.Scene(), dia = new T.DirectionalLight(0xffffff, 1), caixa = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial()); dia.castShadow = true; caixa.frustumCulled = false; menu.add(dia, caixa);
      await r.preparaCena(menu, c); const antes = fisicos().length; r.render(menu, c); o.menu = fisicos().length - antes; r.liberaPosDaCena(menu);
      if (!lg?.fixa) return o;
      const sol = g.world.sun;
      window.__escada.aplicaDegrau(6); r.setPixelRatio(0.75); o.depois = verde(mundo(2)); window.__escada.aplicaDegrau(0); r.setPixelRatio(0.75);
      /* Sem sombra = profundidade de tudo no fundo do alcance da luz. */
      const folga = sol.shadow.bias; sol.shadow.bias = -9; o.semSombra = verde(mundo(2)); sol.shadow.bias = folga;
      const dens = lg.antes?.d; if (dens) { olha(1.62); lg.antes.d = 9; o.nevoa = cor(mundo(2), 0.42, 0.48); lg.antes.d = dens; const some = []; s.traverse((k) => { if (k.isMesh && k.visible) { some.push(k); k.visible = false; } }); o.ceu = cor(mundo(2), 0.5, 0.56); for (const k of some) k.visible = true; }
      olha(2.4); mundo(); g.vm.root.visible = true; r.autoClear = false; r.clearDepth(); r.render(g.vmScene, g.vmCamera); r.autoClear = true; const com = tela(), sem = cheio; let n = 0, l = 0;
      for (let i = 0; i < com.b.length; i += 4) if (Math.abs(com.b[i] - sem.b[i]) + Math.abs(com.b[i + 1] - sem.b[i + 1]) + Math.abs(com.b[i + 2] - sem.b[i + 2]) > 40) { n++; l += com.b[i + 1]; } o.arma = [+(n / (com.W * com.H) * 100).toFixed(1), +(l / n).toFixed(1)];
      return o;
    });
    if (!aplicou) throw new Error(`mutante ${MUT} não aplicou`);
    return { ...v, ...abriu, queixas };
  } finally { await page.close(); }
}

let sair = 2;
try {
  let ruim = 0; const completo = await mede('med');
  for (const MUT of rodadas) {
    const v = await mede('low', MUT), longe = v.nevoa ? Math.max(...v.nevoa.map((k, i) => Math.abs(k - v.ceu[i]))) : 999, razao = v.claro / completo.claro, res = [
      ['RBX1', !v.pos && v.pronto && v.olho >= 0.8 && v.olho <= 2.41 && !v.ruins?.length && !v.queixas.length, `luz pronta na abertura: ${v.pronto ? 'sim' : 'não'}; exposição medida ${v.olho?.toFixed(2)}; ${v.ruins?.length ?? '?'} de ${v.programas} programas reprovados${v.ruins?.[0] ? `: ${v.ruins[0]}` : ''}${v.queixas[0] ? `; a placa reclamou: ${v.queixas[0]}` : ''}`],
      ['RBX2', v.semSombra > v.claro * 1.12 && Math.abs(v.depois / v.claro - 1) < 0.04, `chão ${v.claro} com sombra, ${v.semSombra} sem ela, ${v.depois} depois da troca de degrau`],
      ['RBX3', longe < 40 && Math.max(...(v.nevoa || [255])) < 250, `névoa ${v.nevoa} e horizonte ${v.ceu} (${longe.toFixed(0)} de diferença)`],
      ['RBX4', razao > 0.75 && razao < 1.33, `claridade ${razao.toFixed(2)} da do render completo (${v.claro} e ${completo.claro})`],
      ['RBX5', v.arma?.[0] > 1 && v.arma[1] > 40, `arma em ${v.arma?.[0]}% da tela, claridade ${v.arma?.[1]}`],
      ['RBX6', v.dobro === 0 && v.menu === 0, `${v.dobro} materiais compilados para outro alvo; ${v.menu} compilados de novo ao desenhar o menu`],
    ];
    for (const [id, ok, msg] of res) console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${id} · ${msg}`);
    const caiu = res.filter(([, ok]) => !ok).map(([id]) => id), bom = MUT ? caiu.includes(MUTANTES[MUT].cai) : !caiu.length; if (!bom) ruim++;
    if (MUT) console.log(`mutante ${MUT} ${bom ? 'reprovado como devia' : 'passou batido'}`);
  }
  sair = ruim ? 1 : 0;
} finally { await browser.close(); servidor?.kill(); }
process.exit(sair);
