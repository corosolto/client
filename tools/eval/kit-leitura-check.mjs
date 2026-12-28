/* ============================================================================
   kit-leitura-check.mjs: O INIMIGO APARECE COM O KIT FAVELA TANTO QUANTO SEM
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O juiz cego de 27/12/2026 disse que em 6 pares a foto mais bonita era também
   onde um inimigo some: vão sob casa e pé de fachada na contraluz
   (_artifacts/favela-juiz-20261227/DEFEITOS-DO-NOVO.md).

   COMO MEDE: abre o jogo no navegador, põe os mesmos quatro personagens nesses
   pontos, um por vez, e fotografa com e sem cada um. Onde o pixel mudou, mede a
   distância de cor (CIELAB) entre o personagem e o fundo que ele tapa.

   L0 a primeira passada abre sem o kit e a segunda com ele: iguais, passariam sem medir nada.
   L1 a média com o kit alcança a do mapa de hoje, com 0,5 de folga. O olho só começa a
      notar diferença perto de 2,3 nesta escala, e a régua repete a medida com 0,1 de variação
      (três rodadas em 28/12/2026). Antes da pose fixa o mesmo código ia de 25,1 a 28,1.
   L2 os cinco piores pontos com o kit guardam, na média, 85% dos cinco piores de hoje.
      São cinco porque um ponto só depende demais do personagem que caiu nele.

   Precisa de navegador com placa: não entra na suíte, roda à mão antes de mexer na
   luz ou na parede do kit. Os mutantes mexem na luz do jogo aberto, nunca na conta.
   Mutantes: luz-antiga (só na Quebrada: no Escadão a luz de antes já alcançava o mapa de hoje,
   31,1 e 30,9), lavada, noite, sem-kit.
   Uso: node tools/eval/kit-leitura-check.mjs --mapa=quebrada --qualidade=low [--mutante=<nome>]
   ============================================================================ */
import { chromium } from 'playwright';
import sharp from 'sharp';
import { subirServe } from './lib/serve-eval.mjs';

const arg = (n, d = '') => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1] || d, mapa = arg('mapa', 'quebrada'), qualidade = arg('qualidade', 'low'), mutante = arg('mutante'), LUZ = { 'luz-antiga': { exposicao: 0.62 }, lavada: { contraste: 0.8 }, noite: { exposicao: 0.08 } }, MORDE = { 'luz-antiga': 'L1', lavada: 'L1', noite: 'L2', 'sem-kit': 'L0' };
if (mutante && !MORDE[mutante]) throw new Error(`mutante desconhecido: ${mutante}`);
/* Câmera das vistas do juiz e, em pixel de 1440 x 960, onde o personagem pisa. */
const PONTOS = {
  escadao: [[[-16, 1.62, 23.2], [-11, 2.12, 14.54], [[950, 600], [1050, 600], [1150, 600], [300, 630]]], [[-9, 1.62, 20], [-11.59, 2.12, 10.34], [[1050, 700], [1200, 700], [1350, 700]]], [[16.5, 1.62, 29], [9.43, 2.12, 21.93], [[700, 760], [1000, 760], [1300, 760], [1370, 610]]], [[12.5, 4.14, 5], [4.31, 4.64, 10.74], [[900, 740]]], [[10, 9.18, -13], [7.41, 9.68, -22.66], [[360, 600]]], [[16.5, 9.18, -19.33], [9.43, 9.68, -26.4], [[550, 645]]]],
  quebrada: [[[4.6, 1.62, -31.4], [7.19, 2.12, -41.06], [[740, 700], [900, 700], [1050, 700], [1200, 700], [1330, 700]]], [[-2.2, 1.62, -31.4], [7.8, 2.12, -31.4], [[820, 645], [960, 645], [1100, 645], [1250, 645], [1380, 645]]], [[1.29, 1.62, 26], [3.88, 2.12, 16.34], [[1120, 730], [1250, 730], [1380, 730]]], [[1.2, 1.62, 36.6], [11.2, 2.12, 36.6], [[520, 580], [650, 580], [780, 580]]], [[-15.8, 1.62, 29.8], [-6.14, 2.12, 27.21], [[250, 545], [450, 545], [700, 545], [980, 545]]]],
}[mapa];
if (!PONTOS) throw new Error(`sem pontos para o mapa ${mapa}`);
const ELENCO = ['barbudo', 'capitao', 'dama', 'professor', 'senador', 'ministro', 'deputado', 'esquerdomacho', 'sindicato', 'doutora', 'mistico', 'caminhoneiro', 'sertanejo', 'coach', 'bombado', 'mandrake', 'raul', 'oakley', 'criarj', 'punk', 'emo', 'clubber', 'rapper', 'bonzo', 'jozo', 'padati', 'titica', 'lampiao', 'lobisomem', 'saci', 'zumbi'];
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, raiz = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const lab = (r, g, b) => { r = lin(r); g = lin(g); b = lin(b); const X = raiz((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), Y = raiz(0.2126 * r + 0.7152 * g + 0.0722 * b), Z = raiz((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };

const porta = +arg('porta', '8397'), srv = await subirServe(porta), nav = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--headless=new', '--use-angle=metal', '--enable-gpu', '--mute-audio', '--ignore-gpu-blocklist'] });
async function mede(busca) {
  const pg = await nav.newPage({ viewport: { width: 1536, height: 1024 } });
  await pg.addInitScript(([q, elenco]) => { localStorage.setItem('awpbr_settings', JSON.stringify({ quality: q, wpnMode: 'awp', allyBots: 3, enemyBots: 4, pinnedChars: elenco })); let a = 12345; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, [qualidade, ELENCO]);
  await pg.goto(`http://127.0.0.1:${porta}/?debug=1&auto=P,mst&adaptativa=0&map=${mapa}${busca}`, { waitUntil: 'domcontentloaded', timeout: 90000 }); await pg.waitForFunction(() => window.__game?.state === 'live', null, { timeout: 240000 });
  await pg.addStyleTag({ content: 'body > *:not(canvas):not(:has(canvas)){visibility:hidden!important} #hud{display:none!important}' }); await pg.waitForTimeout(4000);
  await pg.evaluate(async (luz) => {
    const { compositorDe } = await import('./js/bloom.js'), g = window.__game, some = (o) => Object.defineProperty(o, 'visible', { get: () => false, set() {}, configurable: true }); some(g.vm.root); if (luz) Object.assign(g.scene.userData.__lg.par, luz);
    for (const b of g.bots) if (b._mark?.halo) some(b._mark.halo); const v = g.bots.filter((b) => b.mesh?.group).sort((x, y) => (x.def.id < y.def.id ? -1 : 1)); v.slice(4).forEach((b) => some(b.mesh.group));
    /* Mesma pose em toda rodada: de pé, parado, na mesma fase do clipe. */
    for (const { mesh: { ctrl: c } } of v.slice(0, 4)) { c.crouch = c._ar = c.shooting = c.jumping = false; c.lod = 0; c._landT = 0; for (let i = 0; i < 120; i++) c.update(1 / 60, 0, false); if (c.cur) c.cur.time = 0.5; c.update(0, 0, false); }
    /* Em alta a exposição segue o quadro: assenta sem ninguém e fica parada enquanto os quatro posam. */
    window.__olho = (solto) => { const o = compositorDe(g.scene)?._olho; if (o) o.par.segundos = solto ? 0.01 : 1e9; };
    window.__b = v.slice(0, 4).map((b) => b.mesh.group); window.__v = 0; window.__b.forEach((o, i) => Object.defineProperty(o, 'visible', { get: () => window.__v === i + 1, set() {}, configurable: true })); g.player.hp = 1e9;
    g.update = () => { const c = window.__c; if (c) { g.camera.position.set(...c.pos); g.camera.up.set(0, 1, 0); g.camera.lookAt(...c.alvo); g.camera.updateMatrixWorld(true); if (c.onde) for (const o of window.__b) { o.position.set(...c.onde); o.rotation.y = Math.atan2(c.pos[0] - c.onde[0], c.pos[2] - c.onde[2]); } } g.renderer.render(g.scene, g.camera); };
  }, busca && LUZ[mutante]);
  const cores = [], vestido = await pg.evaluate(() => !!window.__game.world.kitHD);
  for (const [pos, alvo, pixels] of PONTOS) {
    await pg.evaluate((c) => { window.__c = c; window.__game.player.pos.set(c.pos[0], c.pos[1] - 1.62, c.pos[2]); }, { pos, alvo }); await pg.waitForTimeout(900);
    for (const [u, w] of pixels) {
      /* Anda pelo raio do pixel até o chão ou a parede: o pé fica no último ponto livre. */
      const q = await pg.evaluate(([u, w, c0]) => {
        const g = window.__game, c = g.camera, m = g.world, V = c.position.constructor, d = new V(u / 720 - 1, 1 - w / 480, 0.5).unproject(c).sub(c.position).normalize(), p = new V(); let pe = null;
        for (let t = 0; t < 45; t += 0.1) { p.copy(c.position).addScaledVector(d, t); const y = m.groundHeightAt(p.x, p.z, p.y); if (p.y <= y + 0.02 || m.colliders.some((k) => p.x > k.minX - 0.35 && p.x < k.maxX + 0.35 && p.z > k.minZ - 0.35 && p.z < k.maxZ + 0.35 && p.y > k.minY && p.y < k.maxY)) break; if (t > 2.5) pe = [p.x, y, p.z]; }
        if (!pe) return null; window.__c = { ...c0, onde: pe }; const a = new V(pe[0], pe[1] + 1.85, pe[2]).project(c), b = new V(...pe).project(c); return { x: (a.x + 1) * 768, y0: (1 - a.y) * 512, y1: (1 - b.y) * 512 };
      }, [u, w, { pos, alvo }]);
      if (!q) continue; const h = q.y1 - q.y0, x = Math.max(0, Math.round(q.x - h * 0.4)), y = Math.max(0, Math.round(q.y0 - h * 0.05)), clip = { x, y, width: Math.min(1536 - x, Math.max(8, Math.round(h * 0.8))), height: Math.min(1024 - y, Math.max(8, Math.round(h * 1.1))) };
      const tira = async (k) => { await pg.evaluate((k) => { window.__v = k; window.__olho(k < 0); }, k); await pg.waitForTimeout(170); return sharp(await pg.screenshot({ type: 'png', clip })).removeAlpha().raw().toBuffer(); }, fundo = (await tira(-1), await tira(0));
      for (const k of [1, 2, 3, 4]) { const c = await tira(k); let n = 0, soma = 0; for (let i = 0; i < c.length; i += 3) { if (Math.abs(c[i] - fundo[i]) + Math.abs(c[i + 1] - fundo[i + 1]) + Math.abs(c[i + 2] - fundo[i + 2]) < 6) continue; const B = lab(fundo[i], fundo[i + 1], fundo[i + 2]); n++; soma += Math.hypot(...lab(c[i], c[i + 1], c[i + 2]).map((v, j) => v - B[j])); } if (n > 60) cores.push(soma / n); }
    }
  }
  await pg.close(); return { vestido, n: cores.length, media: cores.reduce((a, b) => a + b, 0) / cores.length, pior: cores.sort((a, b) => a - b).slice(0, 5).reduce((a, b) => a + b, 0) / 5 };
}
const erros = []; let hoje, kit; try { hoje = await mede(''); kit = await mede(mutante === 'sem-kit' ? '' : '&hd=1'); } finally { await nav.close(); srv.kill?.(); }
const conta = `${mapa} ${qualidade}: média ${hoje.media.toFixed(1)} hoje e ${kit.media.toFixed(1)} com o kit, cinco piores ${hoje.pior.toFixed(1)} e ${kit.pior.toFixed(1)}, ${kit.n} medidas`;
if (hoje.vestido || !kit.vestido) erros.push(`L0 kit ${hoje.vestido ? 'ligado' : 'desligado'} na primeira passada e ${kit.vestido ? 'ligado' : 'desligado'} na segunda`); if (Math.min(hoje.n, kit.n) < 40) erros.push(`L1 só ${hoje.n} e ${kit.n} medidas`); if (kit.media < hoje.media - 0.5) erros.push(`L1 ${conta}`); if (kit.pior < 0.85 * hoje.pior) erros.push(`L2 ${conta}`);
if (mutante) { const dente = erros.find((e) => e.startsWith(MORDE[mutante])); if (!dente) { console.error(`KIT-LEITURA: o mutante ${mutante} passou pela ${MORDE[mutante]}: ${conta}`); process.exit(1); } console.log(`KIT-LEITURA: mutante ${mutante} mordido: ${dente}`); process.exit(0); }
if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log(`KIT-LEITURA PASS: ${conta}`); process.exit(0);
