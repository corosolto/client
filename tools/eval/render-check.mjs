/* O pipeline de render desenha o mundo em toda qualidade, com a luz pronta antes da partida.
   Em 25/12/2026 o quadro acumulado gravava no alvo cuja profundidade ele lia: sem as amostras de borda (tela densa,
   celular, degrau 2 em diante) a placa descartava o desenho e o mundo ficava preto, com a arma certa e zero erro no console.
     REN1  nenhum programa reprovado pela placa, com WebGL2 e sem ele
     REN2  a luz do céu está assada quando a partida começa, é mais escura embaixo de telhado do que na rua, vale também
           para a câmera da luneta, e a exposição da cena não apaga água e poeira
     REN3  cada peça muda a imagem: a que não muda está desligada. Onde a poça reflete parede, o céu sai: a claridade cai
           a 0,74 da poça sem reflexo de tela; somando os dois ela fica em 0,90 (Escadão, 25/12). A água ondula, e o
           reflexo cobre a faixa no pé da parede: vista de lado, ela escapava do raio e sobrava um fio de céu ali
     REN4  todo degrau da escada, em tela comum e densa, desenha a mesma claridade do degrau cheio, sem queixa da placa,
           e com o jogador colado na parede a arma continua na frente dela
     REN5  girando a câmera, o cenário borra e o personagem não
     REN6  com a luneta no olho a arma sai de foco, e o que se vê pela lente e em volta não muda
     REN7  linha escura de 1 ponto contra céu claro e neutro, na borda do quadro, sai sem cor: vermelho e azul ficam a até 6
           de 255 do verde. Em 27/12 fio e antena saíam roxos na Quebrada: a lente desviava o vermelho e o azul
   Mutantes: sem-varying -> REN1 · sem-preparo, telhado-de-vidro, lente-apagada e poeira-apagada -> REN2 · parede-lisa,
   sem-contato, ceu-na-poca, agua-parada e base-solta -> REN3 · grava-onde-le e arma-na-parede -> REN4 · borra-gente -> REN5 ·
   sem-foco, lente-borrada e profundidade-solta -> REN6 · franja-antiga -> REN7.
   O mutante mede só a regra que ele derruba. USO: npm run eval:render (medição e mutantes; CASOS=webgl2 roda um caso só)
   node tools/eval/render-check.mjs [--mutante=<nome> | --mutantes [--lote=1/4]] */
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { subirServe } from './lib/serve-eval.mjs';

const opcao = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3) || '';
const TELA = /\/js\/luz-de-tela\.js/, LUZ = /\/js\/luz-global\.js/, POS = /\/js\/bloom\.js/, RELEVO = /\/js\/relevo\.js/;
const MUTANTES = {
  'sem-varying': { cai: 'REN1', rota: LUZ, antes: 'float lgEspelho = 0.0; vec4 lgR;', depois: 'float lgEspelho = 0.0;' },
  'sem-preparo': { cai: 'REN2', rota: POS, antes: 'scene.userData.__lg?.avanca(rawRender, camera, true);', depois: '' },
  'telhado-de-vidro': { cai: 'REN2', rota: LUZ, antes: 'v += step( q.z - 0.0006,', depois: 'v += step( - 9.0,' },
  'lente-apagada': { cai: 'REN2', rota: POS, antes: 'lg?.liga(); rawRender(scene, camera); lg?.desliga();', depois: 'rawRender(scene, camera);' },
  'poeira-apagada': { cai: 'REN2', rota: POS, antes: 'cp._water.ganho(lg?.pronto ? 1 / lg.par.exposicao : 1);', depois: '' },
  'parede-lisa': { cai: 'REN3', peca: 'relevo', rota: RELEVO, antes: "RELEVO: '' }; if (t.chao)", depois: '}; if (t.chao)' },
  'sem-contato': { cai: 'REN3', peca: 'contato', rota: TELA, antes: 'c *= mix( 1.0, m.g, uForca.y', depois: 'c *= mix( 1.0, 1.0, uForca.y' },
  'ceu-na-poca': { cai: 'REN3', peca: 'poça', rota: TELA, antes: 'c = uCeu > 0.0 ?', depois: 'c = uCeu > 1e9 ?' },
  'agua-parada': { cai: 'REN3', peca: 'água', rota: TELA, antes: 'ondula( p, n, g ) );', depois: 'n );' },
  'base-solta': { cai: 'REN3', peca: 'base', rota: TELA, antes: '( fino || frente )', depois: 'fino' },
  'grava-onde-le': { cai: 'REN4', peca: 'escada', rota: TELA, antes: 'this.needsSwap = le.depthTexture === this.base.tFundo.value;', depois: 'this.needsSwap = le.depthTexture !== this.base.tFundo.value;' },
  'arma-na-parede': { cai: 'REN4', peca: 'arma', rota: POS, antes: 'renderer.setRenderTarget(a[2]); naMao(...a);', depois: 'naMao(...a);' },
  'borra-gente': { cai: 'REN5', rota: TELA, antes: ['if ( px > 1.5 && eu.a > 0.25 ) {', 'float w = step( 0.25, v.a ); c +='], depois: ['if ( px > 1.5 ) {', 'float w = 1.0; c +='] },
  'sem-foco': { cai: 'REN6', rota: POS, antes: 'if ( uFoco.w > 0.001 ) col = desfoca( col );', depois: '' },
  'profundidade-solta': { cai: 'REN6', rota: POS, antes: 'rt.dispose();   //', depois: '//' },
  'lente-borrada': { cai: 'REN6', rota: POS, antes: 'float foraDaLente( vec2 uv ) { return', depois: 'float foraDaLente( vec2 uv ) { return 1.0; return' },
  'franja-antiga': { cai: 'REN7', rota: POS, antes: 'vec3 hdr = max( texture2D( tDiffuse, vUv ).rgb, vec3( 0.0 ) );', depois: 'vec2 desvio = d * 0.0016 * r2; vec3 hdr = max( vec3( texture2D( tDiffuse, vUv + desvio ).r, texture2D( tDiffuse, vUv ).g, texture2D( tDiffuse, vUv - desvio ).b ), vec3( 0.0 ) );' },
};
/* `--mutante=a` roda um, `--mutantes` roda todos e `--lote=2/4` a segunda de quatro partes. Nenhum pedido = a medição. */
const UM = opcao('mutante'), [lote, lotes] = (opcao('lote') || '1/1').split('/').map(Number);
if (UM && !MUTANTES[UM]) { console.error(`mutante desconhecido: ${UM}`); process.exit(2); }
if (!(lote >= 1 && lote <= lotes)) { console.error(`lote inválido: ${opcao('lote')}`); process.exit(2); }
const rodadas = UM ? [UM] : process.argv.includes('--mutantes') ? Object.keys(MUTANTES).filter((_, i) => i % lotes === lote - 1) : [''];
/* Escadão: tem rua ao sol, casa com telhado e céu de foto. */
const MAPA = 'escadao', BASE = process.env.BASE || `http://127.0.0.1:${process.env.PORTA || 9455}`;
const pw = await import(pathToFileURL(`${execSync('npm root -g').toString().trim()}/playwright/index.js`).href);
const servidor = process.env.BASE ? null : await subirServe(new URL(BASE).port, { url: BASE });
const browser = await (pw.chromium || pw.default.chromium).launch({
  executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--headless=new', '--mute-audio', '--enable-unsafe-swiftshader'] });

async function mede(caso, MUT = '') {
  const so = MUT ? { cai: MUTANTES[MUT].cai, peca: MUTANTES[MUT].peca } : null;
  const page = await browser.newPage({ viewport: { width: 480, height: 320 }, bypassCSP: true }), queixas = [];
  page.on('console', (m) => { if (/GL_INVALID|Feedback loop/.test(m.text())) queixas.push(m.text().slice(0, 140)); });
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
      const trocas = [].concat(antes).map((a, i) => [a, [].concat(depois)[i]]); let body = corpo;
      if (process.env.CONTROLE) { aplicou = true; await r.fulfill({ response: res, body }); return; }   // sem a troca, todo mutante tem de passar batido
      for (const [a, d] of trocas) { if (body.split(a).length !== 2) throw new Error(`mutante ${MUT} não aplicou`); body = body.replace(a, d); }
      aplicou = true; await r.fulfill({ response: res, body });
    });
    await page.goto(`${BASE}/?ui=v3&debug=1&oficina=1&auto=P,mst&map=${MAPA}&lang=pt&adaptativa=0`, { waitUntil: 'commit', timeout: 120000 });
    // no instante em que a tela de carregamento sai, que é o primeiro quadro que o jogador vê
    const luz = await (await page.waitForFunction(() => { const g = window.__game, tela = document.getElementById('load-overlay'); if (!g || !tela?.classList.contains('hidden')) return null; return { pronto: !!g.scene.userData.__lg?.pronto }; }, null, { timeout: 480000, polling: 'raf' })).jsonValue();
    await page.waitForFunction(() => { const g = window.__game; if (g?.state !== 'live') return false; g.update = () => {}; return true; }, null, { timeout: 480000, polling: 16 });
    const v = await page.evaluate(async (so) => {
      const quer = (regra, peca) => !so || (so.cai === regra && (!so.peca || !peca || so.peca === peca));
      const { ajustaPos, compositorDe } = await import('./js/bloom.js'), { DEGRAUS } = await import('./js/qualidade-adaptativa.js');
      const g = window.__game, s = g.scene, c = g.camera, r = g.renderer, gl = r.getContext(), lg = s.userData.__lg, V = c.position.constructor;
      const boneco = (g.bots || []).find((b) => b.mesh?.group)?.mesh.group; for (const b of g.bots || []) if (b.mesh?.group && b.mesh.group !== boneco) b.mesh.group.visible = false;
      /* Quintal do Escadão, a mesma vista das fotos de comparação: chão ao sol, muro, telhado e um personagem a 6 m. */
      const olha = (giro = 0) => { c.position.set(-1, 9.22, -30); c.up.set(0, 1, 0); c.lookAt(0, 4, 0); c.rotateY(giro); c.updateMatrixWorld(true); };
      olha(); if (boneco) { boneco.visible = true; boneco.position.set(0.8, 7.6, -24.5); boneco.updateMatrixWorld(true); }
      const quadro = () => { r.render(s, c); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return { W, H, b }; };
      const firme = (n = 10) => { let q; for (let i = 0; i < n; i++) q = quadro(); return q; };
      const media = ({ b, W, H }) => { let t = 0, n = 0; for (let i = (H >> 1) * W * 4; i < b.length; i += 28) { t += b[i + 1]; n++; } return t / n; };
      const dif = (a, b) => { let t = 0; for (let i = 0; i < a.b.length; i += 4) t += Math.abs(a.b[i] - b.b[i]) + Math.abs(a.b[i + 1] - b.b[i + 1]) + Math.abs(a.b[i + 2] - b.b[i + 2]); return t / (a.b.length / 4 * 3); };
      const o = { webgl2: r.capabilities.isWebGL2, temLuz: !!lg, pos: !!compositorDe(s), degraus: {} }, dpr = r.getPixelRatio(), cheio = DEGRAUS[0];
      const aplica = (d, base) => { r.setPixelRatio(base * d.dpr); ajustaPos({ msaa: d.msaa, ssao: d.ssao, aa: d.aa, charmask: d.charmask, temporal: d.temporal }); };
      if (quer('REN4', 'escada')) for (const base of [1, 2]) for (const d of DEGRAUS) { aplica(d, base); o.degraus[`${d.nome} ×${base}`] = +media(firme(6)).toFixed(1); }
      /* O passe final do próprio jogo, com uma grade de linhas escuras no lugar da cena: só o que ele pinta por conta própria aparece. */
      const lente = compositorDe(s)?._composite;
      if (quer('REN7') && lente) {
        const { DataTexture, LinearFilter, WebGLRenderTarget } = await import('three'), L = 1536, A = 1024, cena = new Uint8Array(L * A * 4).fill(230), linha = (x, y) => x % 32 === 9 || y % 32 === 9; for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) if (linha(x, y)) cena.fill(6, (y * L + x) * 4, (y * L + x) * 4 + 3);
        const foto = new DataTexture(cena, L, A), alvo = new WebGLRenderTarget(L, A), u = lente.uniforms, antes = [u.uTom.value.x, u.uOlho.value, u.uLens.value.z], tela = lente.renderToScreen, px = new Uint8Array(L * A * 4); foto.minFilter = foto.magFilter = LinearFilter; foto.needsUpdate = true;
        u.uTom.value.x = u.uOlho.value = u.uLens.value.z = 0; lente.renderToScreen = false; lente.render(r, alvo, { texture: foto }); r.readRenderTargetPixels(alvo, 0, 0, L, A, px); [u.uTom.value.x, u.uOlho.value, u.uLens.value.z] = antes; lente.renderToScreen = tela; r.setRenderTarget(null); foto.dispose(); alvo.dispose();
        let cor = 0, claro = 0, escuro = 255; for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) { if (x > L * 0.1 && x < L * 0.9 && y > A * 0.1 && y < A * 0.9) continue; const i = (y * L + x) * 4; cor = Math.max(cor, Math.abs(px[i] - px[i + 1]), Math.abs(px[i + 2] - px[i + 1])); claro = Math.max(claro, px[i + 1]); escuro = Math.min(escuro, px[i + 1]); }
        o.franja = { cor, claro, escuro };
      }
      if (so?.cai === 'REN7') return { ...o, arma: {}, ruins: [], programas: 0 };
      /* Colado na parede: a arma tem de cobrir os mesmos pontos em todo degrau. */
      const { Raycaster } = await import('three'), raio = new Raycaster(c.position.clone(), c.getWorldDirection(new V()), 0.1, 60), muro = raio.intersectObjects(g.world.occluders, true)[0];
      c.position.copy(muro.point).addScaledVector(raio.ray.direction, -0.22); c.updateMatrixWorld(true); o.arma = {};
      if (quer('REN4', 'arma')) for (const d of DEGRAUS) { aplica(d, 1); g.vm.root.visible = false; const sem = firme(3); g.vm.root.visible = true; const com = firme(3); let n = 0; for (let i = 0; i < com.b.length; i += 4) if (Math.abs(com.b[i] - sem.b[i]) + Math.abs(com.b[i + 1] - sem.b[i + 1]) + Math.abs(com.b[i + 2] - sem.b[i + 2]) > 40) n++; o.arma[d.nome] = +(n / (com.W * com.H) * 100).toFixed(1); }
      olha();
      aplica(cheio, 1); r.setPixelRatio(dpr); o.cheio = +media(firme()).toFixed(1);
      const ruins = r.info.programs.filter((p) => { p.getUniforms(); return p.diagnostics && !p.diagnostics.runnable; });
      o.programas = r.info.programs.length; o.ruins = ruins.map((p) => `${p.name}: ${[p.diagnostics.fragmentShader.log, p.diagnostics.programLog].filter(Boolean).join(' ').split('\n')[0].slice(0, 140)}`);
      if (!lg || so?.cai === 'REN1' || so?.cai === 'REN4') return o;
      const cp = compositorDe(s), lt = cp._tela, qa = cp._taa, m = g.world;
      /* Embaixo de telhado = laje que passa 1,4 m do ponto para todo lado, para beiral não contar; rua = nada em cima. */
      const chao = (x, z) => m.groundHeight?.(x, z, 50) ?? 0, cobre = (x, y, z) => (m.colliders || []).some((k) => k.minX < x - 1.4 && k.maxX > x + 1.4 && k.minZ < z - 1.4 && k.maxZ > z + 1.4 && k.minY > y + 1.9);
      const dentro = [], fora = [], p = new V(), b = m.bounds;
      if (quer('REN2')) for (let x = b.minX + 2; x < b.maxX - 2; x += 1.5) for (let z = b.minZ + 2; z < b.maxZ - 2; z += 1.5) { const y = chao(x, z); p.set(x, y + 1.2, z); (cobre(x, y, z) ? dentro : fora).push(lg.claridadeEm(p)); }
      const meio = (a) => a.reduce((t, k) => t + k, 0) / a.length; o.pontos = [dentro.length, fora.length]; o.dentro = meio(dentro); o.fora = meio(fora);
      /* A mesma vista num alvo, como a luneta faz, com a luz assada e sem ela. */
      const { WebGLRenderTarget } = await import('three'), alvo = new WebGLRenderTarget(96, 64), px = new Uint8Array(96 * 64 * 4);
      const noAlvo = () => { r.setRenderTarget(alvo); r.render(s, c); r.setRenderTarget(null); r.readRenderTargetPixels(alvo, 0, 0, 96, 64, px); let t = 0; for (let i = 0; i < px.length; i += 4) t += px[i + 1]; return t; };
      if (quer('REN2')) { const com = noAlvo(); s.userData.__lg = undefined; const sem = noAlvo(); s.userData.__lg = lg; alvo.dispose(); o.lente = com / sem; }
      o.poeira = (s.userData.softs?.[0]?.uniforms.uGanho.value ?? 0) * lg.par.exposicao;
      /* Tremor do quadro acumulado, grão e olho mudam a cada quadro e são maiores que a peça: ficam de fora desta medida. */
      ajustaPos({ temporal: false }); lt.par.parado = 1; cp._aa.uniforms.uAa.value.z = 0; Object.defineProperty(cp, '_time', { get: () => 0, set() {} }); lg.par.claro = 0; g.vm.root.visible = false; lg.sombra = ((f) => (l) => f.call(lg, l, 0, true))(lg.sombra);
      if (so?.cai === 'REN2') return o;
      firme(quer('REN3') ? 20 : 4); o.pecas = {}; const troca = (nome, liga, desliga) => { if (!quer('REN3', nome)) return; const a = firme(3); desliga(); const d = firme(3); liga(); const z = firme(3); o.pecas[nome] = [+dif(a, d).toFixed(3), +dif(a, z).toFixed(3)]; };
      const num = (alvo, k) => { const antes = alvo[k]; return [() => { alvo[k] = antes; }, () => { alvo[k] = 0; }]; };
      troca('luz do céu', () => { lg.par.indireto = 1; }, () => { lg.par.indireto = 0; }); troca('oclusão', ...num(lt.par, 'ao')); troca('contato', ...num(lt.par, 'contato')); troca('poeira', ...num(lt.par, 'ar')); troca('penumbra', ...num(lg.par, 'penumbra')); troca('reflexo', ...num(lt.par, 'espelho'));
      troca('relevo', () => lg.relevo({ mancha: lg.par.mancha, molhado: lg.par.molhado, grao: 0.2, liso: 0.3, fundo: 0.007, onda: 1 }), () => lg.relevo({ mancha: 0, molhado: 0, grao: 0, liso: 0, fundo: 0, onda: 0 }));
      /* Na poça a parede entra no lugar do céu: onde o reflexo mexe, a imagem escurece. Somar os dois deixa a poça clara. */
      if (quer('REN3', 'poça')) { const poca = firme(3); lt.par.espelho = 0; const seca = firme(3); lt.par.espelho = 1; let a1 = 0, a0 = 0, np = 0;
      for (let i = 0; i < poca.b.length; i += 4) if (Math.abs(poca.b[i + 2] - seca.b[i + 2]) > 6) { a1 += poca.b[i + 2]; a0 += seca.b[i + 2]; np++; } o.poca = [np, +(a1 / a0).toFixed(3)]; }
      /* De perto, na base do portão que a poça reflete: a água ondula, e o reflexo chega até o pé da parede. */
      if (quer('REN3', 'água') || quer('REN3', 'base')) { raio.setFromCamera({ x: 0.84, y: -0.2 }, c); raio.far = 60; const pe = raio.intersectObjects(g.world.occluders, true)[0]?.point; const fov = c.fov; c.fov = 16; c.updateProjectionMatrix(); c.lookAt(pe); c.updateMatrixWorld(true);
      const onda = lt.aplica.uniforms.uOnda.value, ondaDe = onda.clone(); troca('água', () => onda.copy(ondaDe), () => onda.set(0, 0));
      if (quer('REN3', 'base')) { const cola = firme(3); lt.par.espelho = 0; const solta = firme(3); lt.par.espelho = 1; let achou = 0, faixa = 0;
      for (let x = cola.W * 0.36 | 0; x < cola.W * 0.64; x++) for (let k = 2; k < 12; k++) { const y = Math.round(cola.H * (1 - 0.456 - (x / cola.W - 0.323) * 0.415) - k), i = (y * cola.W + x) * 4; faixa++; if (Math.abs(cola.b[i] - solta.b[i]) + Math.abs(cola.b[i + 1] - solta.b[i + 1]) + Math.abs(cola.b[i + 2] - solta.b[i + 2]) > 8) achou++; }
      o.base = +(achou / faixa).toFixed(2); }
      c.fov = fov; c.updateProjectionMatrix(); olha(); }
      /* Energia de borda na caixa do personagem e no cenário ao lado, com e sem borrão, no meio de um giro de câmera. */
      if (so?.cai === 'REN3' || !boneco) return o;
      ajustaPos({ temporal: true });
      const gira = (forca) => { qa.par.borrao = forca; qa.i = 0; qa.tem = false; for (let i = 0; i < 6; i++) { olha(-0.12 + i * 0.024); quadro(); } olha(0.024); qa.t = performance.now() - 16.7; return quadro(); };
      /* Quem é personagem sai da diferença entre a vista com ele e sem ele: roupa e corpo mudam a cada partida. */
      const difere = (a, b, i) => Math.abs(a.b[i] - b.b[i]) + Math.abs(a.b[i + 1] - b.b[i + 1]) + Math.abs(a.b[i + 2] - b.b[i + 2]) > 30;
      ajustaPos({ temporal: false }); olha(0.024); const comEle = firme(4); boneco.visible = false; const semEle = firme(4); boneco.visible = true; ajustaPos({ temporal: true });
      const dele = (i, W) => [-8, -4, 0, 4, 8, W * 4, -W * 4].every((d) => difere(comEle, semEle, i + d));
      const borda = ({ b: q, W, H }, vale) => { let t = 0, n = 0; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 3; x++) { const i = (y * W + x) * 4; if (vale(i, x, y, W)) { t += Math.abs(q[i + 1] - q[i + 5]); n++; } } return n > 60 ? t / n : NaN; };
      const W = comEle.W, H = comEle.H, gente = (i) => dele(i, W), cenario = (i, x, y) => x > W * 0.15 && x < W * 0.4 && y > H * 0.35 && y < H * 0.6;
      /* Parte dos pontos do personagem que o borrão não tocou; a arma na mão dele não é personagem e pode borrar. */
      if (quer('REN5')) { const nitido = gira(0), borrado = gira(0.9); let parado = 0, todo = 0; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 3; x++) { const i = (y * W + x) * 4; if (!gente(i)) continue; todo++; if (Math.max(...[0, 1, 2].map((k) => Math.abs(nitido.b[i + k] - borrado.b[i + k]))) < 5) parado++; }
      o.giro = { gente: todo > 60 ? +(parado / todo).toFixed(2) : 0, cenario: +(borda(borrado, cenario) / borda(nitido, cenario)).toFixed(2) }; }
      if (so?.cai === 'REN5') return o;
      /* A lente de mentira fica em cima da arma: metade da arma cai dentro do círculo e tem de continuar nítida. */
      ajustaPos({ temporal: false }); olha(); g.vm.root.visible = false; const semArma = firme(4); g.vm.root.visible = true; firme(2);
      const naTela = (q) => { let n = 0, sx = 0, sy = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (Math.abs(q.b[i] - semArma.b[i]) + Math.abs(q.b[i + 1] - semArma.b[i + 1]) + Math.abs(q.b[i + 2] - semArma.b[i + 2]) > 40) { n++; sx += x; sy += y; } } return [n, sx / n, sy / n]; };
      const firma = firme(4), [nArma, ax, ay] = naTela(firma), arco = 0.25, centro = { x: (ax / W * 2 - 1) * W / H, y: ay / H * 2 - 1 };
      s.userData.mira = { f: 1, lente: { material: { uniforms: { centro: { value: centro }, raio: { value: arco } } } } }; const mole = firme(4); s.userData.mira = null;
      const soma = { arma: [0, 0], lente: [0, 0], longe: 0 }; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = (y * W + x) * 4, d = Math.hypot((x / W * 2 - 1) * W / H - centro.x, y / H * 2 - 1 - centro.y), e = (q) => Math.abs(q.b[i + 1] - q.b[i + 5]) + Math.abs(q.b[i + 1] - q.b[i + W * 4 + 1]);
        if (d < arco - 0.03) { soma.lente[0] += e(firma); soma.lente[1] += e(mole); } else if (d > arco + 0.03 && Math.abs(firma.b[i] - semArma.b[i]) + Math.abs(firma.b[i + 2] - semArma.b[i + 2]) > 40) { soma.arma[0] += e(firma); soma.arma[1] += e(mole); } if (y > H * 0.75 && x < W / 2) soma.longe = Math.max(soma.longe, Math.abs(firma.b[i + 1] - mole.b[i + 1])); }
      o.foco = { n: nArma, arma: +(soma.arma[1] / soma.arma[0]).toFixed(2), lente: +(soma.lente[1] / soma.lente[0]).toFixed(2), longe: soma.longe };
      return o;
    }, so);
    if (!aplicou) throw new Error(`mutante ${MUT} não aplicou`);
    const some = !v.pos ? [] : Object.entries(v.arma).filter(([, n]) => n < v.arma.cheio * 0.8 || n < 1), fora = Object.entries(v.degraus).filter(([, m]) => m < v.cheio * 0.7 || m > v.cheio * 1.4), res = [
      ['REN4', v.cheio > 20 && !fora.length && !some.length && !queixas.length, `claridade ${v.cheio}; ${fora.length ? `fora: ${fora.map(([n, m]) => `${n} ${m}`).join(', ')}` : `${Object.keys(v.degraus).length} combinações iguais`}; ${some.length ? `arma some na parede: ${some.map(([n, m]) => `${n} ${m}%`).join(', ')}` : v.pos ? `arma na frente da parede em ${v.arma.cheio}% da tela` : 'sem pós, a arma é desenhada à parte'}${queixas.length ? `; a placa reclamou: ${queixas[0]}` : ''}`],
      ['REN1', !v.ruins.length && v.programas > 10 && v.webgl2 === (caso === 'webgl2'), `${v.ruins.length} de ${v.programas} programas reprovados${v.ruins.length ? `: ${v.ruins.slice(0, 3).join(' | ')}` : ''}`],
    ];
    if (caso === 'webgl1') return [...res, ['REN2', !v.temLuz, 'sem WebGL2 o jogo abre no render antigo']];
    if (caso === 'webgl2') res.push(['REN7', !!v.franja && v.franja.cor <= 6 && v.franja.claro - v.franja.escuro > 100, v.franja ? `linha escura na borda do quadro a ${v.franja.cor} de 255 do cinza, com ${v.franja.claro} no céu e ${v.franja.escuro} na linha` : 'sem o passe final']);
    if (['REN1', 'REN4', 'REN7'].includes(so?.cai)) return res.filter(([id]) => id === so.cai);
    const mediu = (peca) => !so || !so.peca || so.peca === peca, mudas = Object.entries(v.pecas || {}).filter(([, [d, z]]) => d < 0.03 || d < z * 2);
    return [...res,
      ['REN2', luz.pronto && v.pontos.every((n) => n > 8) && v.dentro < v.fora * 0.75 && v.lente > 1.2 && Math.abs(v.poeira - 1) < 0.01, `assada na abertura: ${luz.pronto ? 'sim' : 'não'}; claridade ${v.dentro?.toFixed(2)} embaixo de telhado e ${v.fora?.toFixed(2)} na rua (${v.pontos.join(' e ')} pontos); luneta ${v.lente?.toFixed(2)}x a cena sem luz assada; poeira ${v.poeira?.toFixed(2)}`],
      ['REN3', !mudas.length && (!mediu('poça') || (v.poca?.[0] > 800 && v.poca[1] < 0.77)) && (!mediu('base') || v.base > 0.8), mudas.length ? `não muda a imagem: ${mudas.map(([n, d]) => `${n} (${d.join(' contra ')} de ruído)`).join(', ')}` : `${Object.entries(v.pecas || {}).map(([n, [d]]) => `${n} ${d}`).join(', ')}${v.poca ? `; poça ${v.poca}` : ''}${v.base ? `; o reflexo cobre ${v.base} da faixa no pé da parede` : ''}`],
      ['REN5', !!v.giro && v.giro.gente > 0.7 && v.giro.cenario < 0.88, v.giro ? `no giro, personagem intacto em ${v.giro.gente} dos pontos; nitidez do cenário ${v.giro.cenario}` : 'nenhum personagem na cena'],
      ['REN6', !!v.foco && v.foco.n > 800 && v.foco.arma < 0.8 && Math.abs(v.foco.lente - 1) < 0.05 && v.foco.longe < 8, `nitidez com a luneta no olho: arma ${v.foco?.arma}, dentro da lente ${v.foco?.lente}; cenário mudou ${v.foco?.longe} de 255`],
    ].filter(([id]) => !so || id === so.cai);
  } finally { await page.close(); }
}

let sair = 2;
try {
  let ruim = 0;
  for (const MUT of rodadas) {
    const caiu = [];
    for (const caso of MUT ? ['webgl2'] : (process.env.CASOS || 'webgl2,webgl1').split(',')) for (const [id, ok, msg] of await mede(caso, MUT)) { console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${id} ${caso} · ${msg}`); if (!ok) caiu.push(id); }
    const bom = MUT ? caiu.includes(MUTANTES[MUT].cai) : !caiu.length; if (!bom) ruim++;
    if (MUT) console.log(`mutante ${MUT} ${bom ? 'reprovado como devia' : 'passou batido'}`);
  }
  sair = ruim ? 1 : 0;
} finally { await browser.close(); servidor?.kill(); }
process.exit(sair);
