/* A luz de tela (oclusão, sombra de contato, sol na poeira e reflexo) não desenha por cima da fumaça da granada.
   Dono, 24/12/2026: "a smoke fica quadriculada no jogo". Com `depthWrite` ligado os 24 sprites entravam no
   depth como quadrados e o AO escurecia a borda de cada um; sem ele, o AO do muro e do chão de trás aparecia
   na nuvem (o "dá pra ver através" de 15/11/2026). O AO agora perde força onde a fumaça cobre.
     FAO1  dentro da nuvem, ligar e desligar o AO não muda a imagem
     FAO2  sem a nuvem, no mesmo recorte, muda: prova que a medida enxerga o AO
     FAO3  em volta da nuvem, onde ela não aparece, a presença dela não muda a imagem (os quadrados)
     FAO4  a nuvem tem relevo de novelos: não é uma bola lisa
     FAO5  o miolo da textura continua denso: relevo não abre buraco para ver através
     FAO6  os quatro quadros saem na mesma resolução. Em máquina lenta da CI a escada adaptativa descia um degrau no meio:
           960x640 virava 816x544, metade da tela "mudava" e o escreve-depth passava batido (2 de 9 execuções em 24/12/2026)
     FAO7  a mesma cena, desenhada duas vezes sem mexer em nada, sai igual. O `lt=parado:1` da URL era descartado calado e o
           ruído da oclusão andava: 3 a 5 níveis dos 8 do teto eram da medida, e a CI caía com 9 sem ninguém tocar na fumaça (27/12/2026)
   As texturas do mapa saem de uma semente: o granito polido ao lado da nuvem reflete o chão, e a pintura sorteada a cada carga
   levava o FAO3 de 4 a 7 na mesma árvore; com a semente os quadros saem iguais, pixel a pixel (28/12/2026)
   Os mutantes rodam na mesma página, em toda execução: abrir o jogo por software leva mais de 1 min e cada quadro, no máximo
   2,3 s na CI. ao-atravessa -> FAO1, escreve-depth e halo -> FAO3, bola-lisa -> FAO4, veu -> FAO5, degrau-no-meio -> FAO6, ruido-anda -> FAO7.
   USO: npm run eval:fumaca-ao */
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { subirServe } from './lib/serve-eval.mjs';

/* mutante -> cláusula, dono da função viva, função, trecho e troca. O texto trocado é o da função que o jogo está usando. */
const DE_FONTE = {
  'escreve-depth': ['FAO3', 'jogo', '_popSmoke', '- 0.7, transparent: true, opacity: 0, depthWrite: false', '- 0.7, transparent: true, opacity: 0, depthWrite: true'],
  'ao-atravessa': ['FAO1', 'tela', 'render', 'm.uFumacaOp.value[i] = n ? n.op : 0;', 'm.uFumacaOp.value[i] = 0;'],
  halo: ['FAO3', 'tela', 'render', 'n.radius * 0.82', 'n.radius'],
};

const BASE = process.env.BASE || `http://127.0.0.1:${process.env.PORTA || 9447}`;
/* Níveis de 0 a 255 em blocos de 8 px (dilui o grão do pós). Medido em 24/12/2026: certo de 2 a 5, mutantes de 15 a 32,
   AO sem nuvem de 13 a 15. */
const TETO = 8, IGUAL = 1, PISO = 10, RELEVO = 10, DENSO = 0.85;
const TEXTURAS = { 'bola-lisa': ['FAO4', 'i < 46', 'i < 0'], veu: ['FAO5', '230,230,230,0.86', '230,230,230,0.3'] };
const PINTAM = /\/js\/(textures|map_brasilia)\.js/;
const BLOCO = 8, L = 960 / BLOCO, A = 640 / BLOCO;
const pw = await import(pathToFileURL(`${execSync('npm root -g').toString().trim()}/playwright/index.js`).href);
const servidor = process.env.BASE ? null : await subirServe(new URL(BASE).port, { url: BASE });
const browser = await (pw.chromium || pw.default.chromium).launch({
  executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--headless=new', '--mute-audio'] });
let sair = 2;
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 640 }, bypassCSP: true });
  /* Em render por software o jogo desliga o pós, e a CI só tem software: o nome da placa vira o de uma GPU. */
  await page.addInitScript(() => {
    const le = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (p) { return p === 0x9246 ? 'ANGLE (Apple, Apple M1)' : le.call(this, p); };
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
    window.__semeado = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    // trecho do mapa que já troca o Math.random pela própria semente continua com a dele
    const solto = Math.random, sorteia = window.__semeado(7); window.__pinta = () => (Math.random === solto ? sorteia() : Math.random());
  });
  const semeadas = new Set();
  await page.route(PINTAM, async (r) => {
    const res = await r.fetch(), corpo = await res.text();
    if (corpo.includes('Math.random()')) semeadas.add(new URL(r.request().url()).pathname);
    await r.fulfill({ response: res, body: corpo.replaceAll('Math.random()', 'window.__pinta()') });
  });
  // cada quadro é medido sozinho: o acumulado e o olho trariam para ele a imagem do estado anterior
  await page.goto(`${BASE}/?ui=v3&debug=1&auto=E,esquerdomacho&map=praca_poderes&lang=pt&ao=1&adaptativa=0&olho=0&taa=0&lt=parado:1`, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => window.__game?.state === 'live', null, { timeout: 180000 });
  if (semeadas.size !== 2) throw new Error(`textura do mapa fora da semente: só ${[...semeadas].join(', ') || 'nenhuma'}`);
  /* Nuvem semeada a 7 m do jogador, partida parada no quadro em que ela já abriu. */
  const recorte = await page.evaluate(async () => {
    const g = window.__game, V = g.camera.position.constructor;
    for (const b of g.bots) { b.alive = false; if (b.mesh) b.mesh.visible = false; }
    g.vmScene.visible = false;
    g.update = () => {};
    const olho = new V(-8.9, 1.62, 61.7), pos = new V(-8.9, 0, 68.7);
    g.camera.position.copy(olho); g.camera.lookAt(pos.clone().setY(1.62)); g.camera.updateMatrixWorld();
    const estoura = g.time; g.time += 3;
    window.__nuvem = () => {
      for (const s of g._smokes.splice(0)) g.scene.remove(s.group);
      const sorteio = Math.random, agora = g.time; Math.random = window.__semeado(7); g.time = estoura;
      g._popSmoke(pos); Math.random = sorteio; g.time = agora; g._updateGrenades(0);
    };
    window.__nuvem();
    const n = g._smokes[0];
    const tela = (p) => { const q = p.clone().project(g.camera); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; };
    const [cx, cy] = tela(n.center), [, cima] = tela(n.center.clone().setY(n.center.y + 2));
    return { cx, cy, r: Math.abs(cy - cima), op: n.sprites[0].material.opacity };
  });
  /* O grão do filme também anda com o relógio do pós: parado, ele é o mesmo em todo quadro e some na subtração. */
  await page.evaluate(async () => { const { compositorDe } = await import('./js/bloom.js'); Object.defineProperty(compositorDe(window.__game.scene), '_time', { get: () => 0, set() {} }); });
  /* Lê o canvas do jogo no mesmo turno do render: sem HUD por cima e sem quadro de outra hora. */
  let larguras = [];
  let agora = 'base';
  const quadro = async (ssao, nuvem) => {
    const url = await page.evaluate(async ([ssao, nuvem]) => {
      const { ajustaPos } = await import('./js/bloom.js'), g = window.__game, n = g._smokes[0];
      ajustaPos({ ssao }); n.group.visible = nuvem; n.op = nuvem ? 1 : 0;
      g.renderer.render(g.scene, g.camera);
      return g.renderer.domElement.toDataURL('image/png');
    }, [ssao, nuvem]);
    const png = Buffer.from(url.split(',')[1], 'base64');
    larguras.push((await sharp(png).metadata()).width);
    if (process.env.FOTOS) writeFileSync(`${process.env.FOTOS}-${agora}-ao${+ssao}-nuvem${+nuvem}.png`, png);
    return sharp(png).removeAlpha().greyscale().resize(L, A, { fit: 'fill', kernel: 'cubic' }).raw().toBuffer();
  };
  const pinta = (preto) => page.evaluate((preto) => { for (const { material: m, userData: u } of window.__game._smokes[0].sprites) { u.corDaRegua ||= m.color.clone(); if (preto) m.color.setRGB(0, 0, 0); else m.color.copy(u.corDaRegua); } }, preto);
  /* Densidade: menor opacidade da textura até 60% do raio. */
  const troca = (mut) => page.evaluate(async (mut) => {
    const THREE = await import('three'), g = window.__game;
    let fonte = g._makeSmokeTex.toString();
    if (mut) { if (fonte.split(mut[1]).length !== 2) throw new Error(`mutante de textura não aplicou: ${mut[1]}`); fonte = fonte.replace(mut[1], mut[2]); }
    const tex = new Function('THREE', `return function ${fonte}`)(THREE).call(g);
    if (mut) for (const sp of g._smokes[0].sprites) sp.material.map = tex;
    const c = tex.image, S = c.width, d = c.getContext('2d').getImageData(0, 0, S, S).data; let menor = 255;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (Math.hypot(x - S / 2, y - S / 2) < S * 0.3) menor = Math.min(menor, d[(y * S + x) * 4 + 3]);
    return menor / 255;
  }, mut);
  const relevo = (img) => { const v = [...img].filter((_, i) => miolo(i % L, Math.floor(i / L))).sort((a, b) => a - b); return v[Math.floor(v.length * .95)] - v[Math.floor(v.length * .05)]; };
  const maior = (a, b, dentro) => a.reduce((m, v, i) => (dentro(i % L, Math.floor(i / L), i) ? Math.max(m, Math.abs(v - b[i])) : m), 0);
  const miolo = (x, y) => Math.max(Math.abs((x + .5) * BLOCO - recorte.cx), Math.abs((y + .5) * BLOCO - recorte.cy)) < recorte.r;
  /* A medida inteira, sete cláusulas. `noMeio` roda entre o segundo e o terceiro quadro. */
  const mede = async (nome, noMeio) => {
    agora = nome; larguras = [];
    const comTudo = await quadro(true, true), semAo = await quadro(false, true);
    await noMeio?.();
    const soAo = await quadro(true, false), nada = await quadro(false, false), umaSo = larguras.every((l) => l === larguras[0]);
    const deNovo = await quadro(true, false);
    await pinta(true); const preta = await quadro(false, true); await pinta(false);
    const nuvem = maior(comTudo, semAo, miolo), limpo = maior(soAo, nada, miolo), sozinha = maior(soAo, deNovo, () => true);
    /* Fora da nuvem = nenhum vizinho em 24 px tem fumaça. Quem diz onde há fumaça é ela mesma, pintada de preto: comparar com
       a cena vazia dependia das manchas do concreto, sorteadas ao carregar, e a mesma árvore dava de 3 a 10 níveis no FAO3. */
    const temNuvem = (x, y) => x >= 0 && y >= 0 && x < L && y < A && Math.abs(semAo[y * L + x] - preta[y * L + x]) > 2;
    const longe = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (temNuvem(x + dx, y + dy)) return false; return true; };
    const fora = maior(comTudo, soAo, longe), denso = await troca(null), alto = relevo(semAo);
    return { quadros: [comTudo, semAo, soAo, nada, preta], linhas: [
      ['FAO1', nuvem <= TETO, `o AO muda a nuvem em até ${nuvem} níveis (teto ${TETO})`],
      ['FAO2', limpo >= PISO, `sem a nuvem o AO muda o recorte em até ${limpo} níveis (piso ${PISO})`],
      ['FAO3', fora <= TETO, `onde a nuvem não aparece ela muda a imagem em até ${fora} níveis (teto ${TETO})`],
      ['FAO4', alto >= RELEVO, `relevo de ${alto} níveis no miolo da nuvem (piso ${RELEVO})`],
      ['FAO5', denso >= DENSO, `opacidade mínima do miolo da textura ${denso.toFixed(2)} (piso ${DENSO})`],
      ['FAO6', umaSo, `largura dos quatro quadros: ${larguras.slice(0, 4).join(', ')} px`],
      ['FAO7', sozinha <= IGUAL, `a cena parada muda sozinha em até ${sozinha} níveis (teto ${IGUAL})`],
    ] };
  };
  const base = await mede('base'), caiu = [];
  const diz = (id, ok, msg) => { if (!ok) caiu.push(id); console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${msg}`); };
  for (const [id, ok, msg] of base.linhas) diz(id, ok, `${id} · ${msg}`);
  const mutante = (nome, id, { linhas }) => {
    const [, passou, msg] = linhas.find(([c]) => c === id);
    diz(`${id}~${nome}`, !passou, `mutante ${nome} · ${msg} -> ${passou ? 'passou batido' : 'reprovado como devia'}`);
  };

  /* Troca o texto da função viva. `chamadas` prova que o jogo passou pelo texto trocado, e não pelo original. */
  const poe = (mut) => page.evaluate(async ([, dono, nome, antes, depois]) => {
    const THREE = await import('three'), { compositorDe } = await import('./js/bloom.js'), g = window.__game;
    const alvo = dono === 'jogo' ? g : compositorDe(g.scene)._tela, fonte = alvo[nome].toString();
    if (Object.hasOwn(alvo, nome)) throw new Error(`${nome} já estava trocada`);
    if (fonte.split(antes).length !== 2) throw new Error(`mutante não aplicou em ${nome}: ${antes}`);
    const f = new Function('THREE', '_p', 'FUMACAS', `return function ${fonte.replace(antes, depois)}`)(THREE, new THREE.Vector3(), alvo.meia?.uniforms.uFumacaOp.value.length);
    window.__mutada = { alvo, nome, chamadas: 0 };
    alvo[nome] = function (...a) { window.__mutada.chamadas++; return f.apply(this, a); };
    if (dono === 'jogo') window.__nuvem();
  }, mut);
  const tira = () => page.evaluate(() => { const { alvo, nome, chamadas } = window.__mutada; delete alvo[nome]; window.__nuvem(); return chamadas; });
  for (const [nome, mut] of Object.entries(DE_FONTE)) {
    await poe(mut); const medida = await mede(nome);
    if (!await tira()) throw new Error(`mutante ${nome} não aplicou: o jogo não chamou ${mut[2]}`);
    mutante(nome, mut[0], medida);
  }
  const limpa = await mede('depois'), resto = Math.max(...limpa.quadros.map((q, i) => maior(q, base.quadros[i], () => true)));
  diz('RESTO', resto <= IGUAL, `sem os mutantes a cena volta ao que era: muda até ${resto} níveis (teto ${IGUAL})`);

  const parado = (v) => page.evaluate(async (v) => { const { compositorDe } = await import('./js/bloom.js'), { par } = compositorDe(window.__game.scene)._tela; if (par.parado === v) throw new Error('mutante ruido-anda não aplicou'); par.parado = v; }, v);
  await parado(0); const anda = maior(await quadro(true, false), await quadro(true, false), () => true); await parado(1);
  diz('FAO7~ruido-anda', anda > IGUAL, `mutante ruido-anda · a cena parada muda ${anda} níveis -> ${anda > IGUAL ? 'reprovado como devia' : 'passou batido'}`);
  for (const [nome, mut] of Object.entries(TEXTURAS)) {
    const d = await troca(mut), r = relevo(await quadro(false, true)), pegou = mut[0] === 'FAO4' ? r < RELEVO : d < DENSO;
    diz(`${mut[0]}~${nome}`, pegou, `mutante ${nome} · relevo ${r}, opacidade ${d.toFixed(2)} -> ${pegou ? 'reprovado como devia' : 'passou batido'}`);
  }
  // por último: a troca de degrau recria os alvos do pós, e nada mais é medido depois dela
  await page.evaluate(() => window.__nuvem());
  mutante('degrau-no-meio', 'FAO6', await mede('degrau-no-meio', () => page.evaluate(async () => { const { DEGRAUS } = await import('./js/qualidade-adaptativa.js'); window.__escada.aplicaDegrau(DEGRAUS.findIndex((d) => d.dpr < 1)); })));
  sair = caiu.length ? 1 : 0;
} finally { await browser.close(); servidor?.kill(); }
process.exit(sair);
