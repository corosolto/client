#!/usr/bin/env node
/* Retículo visível × ponto de impacto no browser real, 1ª e 3ª pessoa. Mede e fotografa; não reprova.
   Rodar só por tools/eval/with-browser-lock.sh. O sorteio do cone é zerado no disparo (eixo do cone),
   como em mira-acerto-todas-armas-check.mjs. */
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const opcao = (nome, padrao) => process.argv.find(a => a.startsWith(`--${nome}=`))?.slice(nome.length + 3) || padrao;
const MAPA = opcao('mapa', 'praca_poderes');
const DISTANCIAS = opcao('distancias', '25,50').split(',').map(Number);
const SAIDA = path.resolve(RAIZ, opcao('out', 'tools/eval/out/mira-luneta-3p'));
const W = 1536, H = 1024;
const CASOS = [
  { cam: 'first', arma: 'awp', luneta: true },
  { cam: 'first', arma: 'ak', luneta: false },
  { cam: 'third', arma: 'awp', luneta: true },
  { cam: 'third', arma: 'ak', luneta: false },
];
const dorme = ms => new Promise(ok => setTimeout(ok, ms));

async function portaLivre() {
  for (let porta = 9400; porta < 9500; porta++) {
    const livre = await new Promise(ok => {
      const s = net.createServer();
      s.once('error', () => ok(false));
      s.listen(porta, '127.0.0.1', () => s.close(() => ok(true)));
    });
    if (livre) return porta;
  }
  throw new Error('nenhuma porta livre em 9400–9499');
}

/* Roda na página. Usa as classes do three que o jogo já carregou: importar o vendor de novo criaria
   uma segunda instância. */
function instalar() {
  const g = window.__game, p = g.player;
  const V3 = g.camera.position.constructor, M4 = g.camera.matrixWorld.constructor;
  const m = window.__mira = { pino: null, armado: false, tiro: null };

  g._updateBot = () => {};
  for (const b of g.bots) { b.pos.set(9000, -500, 9000); b.mesh.group.position.set(9000, -500, 9000); b.mesh.group.visible = false; }

  const atualizar = g.update.bind(g);
  g.update = (dt, render) => {
    g.timeLeft = 1e6; p.hp = 1e9; p.alive = true;
    if (m.pino) { p.pos.x = m.pino.x; p.pos.z = m.pino.z; p.yaw = m.pino.yaw; p.pitch = 0; p.vel.x = 0; p.vel.z = 0; }
    return atualizar(dt, render);
  };

  const raio = (origem, dir, longe = 400) => {
    g.ray.set(origem, dir); g.ray.far = longe;
    const h = g.ray.intersectObjects(g.world.occluders, false)[0];
    if (!h) return null;
    const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : null;
    if (n && n.dot(dir) > 0) n.negate();
    return { ponto: h.point.clone(), dist: h.distance, n, obj: h.object };
  };

  m.reticulo = () => {
    const caixa = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; };
    const luneta = g.el.scope, cruz = g.el.crosshair;
    const eL = getComputedStyle(luneta), eC = getComputedStyle(cruz);
    const lunetaVisivel = luneta.classList.contains('on') && eL.display !== 'none' && parseFloat(eL.opacity) > 0.5;
    const cruzVisivel = eC.display !== 'none' && eC.visibility !== 'hidden' && parseFloat(eC.opacity) > 0.05;
    const horizontal = caixa(luneta.querySelector('.scope-line.h')), vertical = caixa(luneta.querySelector('.scope-line.v'));
    const circulo = caixa(luneta.querySelector('.scope-circle'));
    const centroLuneta = { x: vertical.cx, y: horizontal.cy };
    const centroCruz = { x: caixa(cruz).cx, y: caixa(cruz).cy };
    const tipo = lunetaVisivel ? 'luneta' : cruzVisivel ? 'cruz' : 'oculto';
    return {
      tipo, px: tipo === 'luneta' ? centroLuneta : tipo === 'cruz' ? centroCruz : null,
      luneta: { visivel: lunetaVisivel, classeOn: luneta.classList.contains('on'), display: eL.display, opacity: parseFloat(eL.opacity), circulo, centroLinhas: centroLuneta },
      cruz: { visivel: cruzVisivel, display: eC.display, visibility: eC.visibility, left: cruz.style.left, top: cruz.style.top, centro: centroCruz },
      centroTela: { x: innerWidth / 2, y: innerHeight / 2 },
      canvas: caixa(g.renderer.domElement),
    };
  };

  const consultar = g._consultarTiro.bind(g);
  g._consultarTiro = (atirador, origem, dir, wid) => {
    if (!m.armado || atirador !== p) return consultar(atirador, origem, dir, wid);
    m.armado = false;
    const cam = g.camera;
    const vista = cam.matrixWorldInverse.clone(), proj = cam.projectionMatrix.clone();
    const mundo = cam.matrixWorld.clone(), projInv = cam.projectionMatrixInverse.clone();
    const camPos = new V3().setFromMatrixPosition(mundo);
    const ret = m.reticulo();
    const emPx = v => { const q = v.clone().applyMatrix4(vista).applyMatrix4(proj); return { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight }; };
    let alvo = null;
    if (ret.px) {
      const ndc = new V3(ret.px.x / innerWidth * 2 - 1, 1 - ret.px.y / innerHeight * 2, 0.5);
      const dirRet = ndc.applyMatrix4(projInv).applyMatrix4(mundo).sub(camPos).normalize();
      alvo = raio(camPos, dirRet);
    }
    const o = origem.clone(), d = dir.clone();
    const hit = consultar(atirador, origem, dir, wid);
    const ponto = hit?.point ? hit.point.clone() : null;
    const lado = new V3(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
    m.tiro = {
      camView: g.camView, arma: p.weapon, scoped: p.scoped, fov: cam.fov, reticulo: ret,
      camPos: camPos.toArray(), origem: o.toArray(), dir: d.toArray(), olho: g._eyeWorld.toArray(),
      acertouAtor: !!hit?.ent, impacto: ponto?.toArray() || null, distOrigemImpacto: ponto ? ponto.distanceTo(o) : null,
      impactoPx: ponto ? emPx(ponto) : null,
      alvoReticulo: alvo ? alvo.ponto.toArray() : null, distCamAlvo: alvo ? alvo.dist : null,
      erroCm: ponto && alvo ? ponto.distanceTo(alvo.ponto) * 100 : null,
      erroLateralCm: ponto && alvo ? ponto.clone().sub(alvo.ponto).dot(lado) * 100 : null,
      erroVerticalCm: ponto && alvo ? (ponto.y - alvo.ponto.y) * 100 : null,
      deltaPx: ponto && ret.px ? { dx: emPx(ponto).x - ret.px.x, dy: emPx(ponto).y - ret.px.y } : null,
    };
    return hit;
  };

  const gatilho = g._tryShoot.bind(g);
  g._tryShoot = (continuo) => {
    if (!m.armado) return m.tiro ? undefined : gatilho(continuo);
    const sorteio = Math.random;
    Math.random = () => 0;
    try { return gatilho(continuo); } finally {
      Math.random = sorteio; g.mouseDown0 = false;
      const furo = g.decals.at(-1);
      if (m.tiro && furo) m.tiro.furo = furo.position.toArray();
    }
  };

  /* Parede real do mapa, plana numa janela em torno do eixo e vista de frente a D metros. Sem nenhuma,
     ergue um painel visível na cena (marcado `sintetica` no JSON). */
  m.acharParede = (D, THREE) => {
    const y0 = p.pos.y, B = g.world.bounds, achados = [], livres = [];
    const motivos = { semHit: 0, curto: 0, inclinada: 0, obliqua: 0, colisao: 0, naoPlana: 0 };
    const meiaLargura = 0.6 + 0.04 * D;
    const livreDeColisao = pe => { const sonda = pe.clone(); g._collide(sonda, 0.38); return sonda.distanceTo(pe) <= 0.001; };
    const plana = (W0, n) => {
      const lado = new V3(n.z, 0, -n.x), menosN = n.clone().negate();
      const pe = W0.clone().addScaledVector(n, D); pe.y = y0;
      if (!livreDeColisao(pe)) { motivos.colisao++; return false; }
      for (const dl of [-1, -0.5, 0, 0.5, 1]) for (const dh of [0.8, 1.5, 2.0, 2.5]) {
        const h = raio(new V3(pe.x + lado.x * dl * meiaLargura, y0 + dh, pe.z + lado.z * dl * meiaLargura), menosN);
        if (!h || Math.abs(h.dist - D) > 0.03) { motivos.naoPlana++; return false; }
      }
      return true;
    };
    for (let x = B.minX + 2; x <= B.maxX - 2; x += 2) for (let z = B.minZ + 2; z <= B.maxZ - 2; z += 2) {
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, dir = new V3(-Math.sin(a), 0, -Math.cos(a));
        const origem = new V3(x, y0 + 1.5, z), h = raio(origem, dir);
        if (!h || h.dist > D + 12) {
          const pe = new V3(x, y0, z);
          const lado = new V3(-dir.z, 0, dir.x);
          if (k % 2 === 0 && livreDeColisao(pe) && [-1, -0.5, 0, 0.5, 1].every(dl => [1.0, 1.5, 2.2, 3].every(dh => {
            const q = raio(new V3(x + lado.x * dl * meiaLargura, y0 + dh, z + lado.z * dl * meiaLargura), dir); return !q || q.dist > D + 6;
          })))
            livres.push({ pe, dir, folga: h ? h.dist : 400 });
        }
        if (!h || !h.n) { motivos.semHit++; continue; }
        if (h.dist < D + 1.5 || h.dist > 140) { motivos.curto++; continue; }
        if (Math.abs(h.n.y) > 0.02) { motivos.inclinada++; continue; }
        if (h.n.dot(dir) > -0.9995) { motivos.obliqua++; continue; }
        const n = h.n.clone().setY(0).normalize();
        if (plana(h.ponto, n)) achados.push({ W: h.ponto, n, nome: h.obj.name || h.obj.type, livre: h.dist });
      }
    }
    if (achados.length) {
      achados.sort((a, b) => b.livre - a.livre);
      const e = achados[0];
      return { parede: 'mapa', objeto: e.nome, candidatos: achados.length, janelaM: [meiaLargura * 2, 1.7], ponto: e.W.toArray(), normal: e.n.toArray(),
        pos: { x: e.W.x + e.n.x * D, y: y0, z: e.W.z + e.n.z * D }, yaw: Math.atan2(e.n.x, e.n.z) };
    }
    if (!livres.length) return { falhou: true, motivos };
    /* Fachada sem oclusor esconderia o painel e o furo: o vão também precisa estar livre de malha visual. */
    g.ray.camera = g.camera;
    const semVisual = ({ pe, dir }) => [[0, 1.5], [-1, 0.5], [1, 0.5], [-1, 3], [1, 3]].every(([dl, dh]) => {
      g.ray.set(new V3(pe.x - dir.z * dl * meiaLargura, y0 + dh, pe.z + dir.x * dl * meiaLargura), dir); g.ray.far = D + 0.5;
      return g.ray.intersectObject(g.world.root, true).length === 0;
    });
    livres.sort((a, b) => b.folga - a.folga);
    const vao = livres.find(semVisual);
    if (!vao) return { falhou: true, motivos, vaosSemOclusor: livres.length };
    const { pe, dir } = vao;
    /* Caixa SEM rotação: o furo do jogo usa a normal da face em espaço local do oclusor. */
    const centro = pe.clone().addScaledVector(dir, D); centro.y = y0 + 4;
    const emX = Math.abs(dir.x) > 0.5;
    const painel = new THREE.Mesh(new THREE.BoxGeometry(emX ? 0.2 : 14, 8, emX ? 14 : 0.2), new THREE.MeshLambertMaterial({ color: 0xb9b4a8 }));
    painel.name = 'MIRA03_PAINEL'; painel.position.copy(centro).addScaledVector(dir, 0.1);
    g.scene.add(painel); painel.updateMatrixWorld(true);
    g.world.occluders.push(painel);
    return { parede: 'sintetica', objeto: painel.name, motivosSemParedeReal: motivos, ponto: centro.toArray(), normal: dir.clone().negate().toArray(),
      pos: { x: pe.x, y: y0, z: pe.z }, yaw: Math.atan2(-dir.x, -dir.z) };
  };
  m.tirarPainel = () => {
    const painel = g.scene.getObjectByName('MIRA03_PAINEL');
    if (!painel) return;
    g.scene.remove(painel); g.world.occluders.splice(g.world.occluders.indexOf(painel), 1);
  };

  m.colocar = (pos, yaw) => {
    p.pos.set(pos.x, pos.y, pos.z); p.vel.set(0, 0, 0); p.yaw = yaw; p.pitch = 0; p.crouchF = 0;
    m.pino = { x: pos.x, z: pos.z, yaw };
  };
  m.limparFuros = () => { for (const d of g.decals) g.scene.remove(d); g.decals.length = 0; };
  m.equipar = (arma) => {
    g._scope(false, true);
    if (p.weapon !== arma) g._switchWeapon(arma);
    if (p.weapon !== arma) throw new Error(`não consegui equipar ${arma}`);
    p.ammo[arma].mag = Math.max(p.ammo[arma].mag, 5);
    p.reloadUntil = 0;
  };
  m.estado = () => ({ camView: g.camView, arma: p.weapon, scoped: p.scoped, fov: g.camera.fov, state: g.state,
    pos: p.pos.toArray(), yaw: p.yaw, pitch: p.pitch, pronto: g.time >= (p.drawUntil || 0) && g.time >= (p.nextShotAt || 0),
    lunetaOpacity: parseFloat(getComputedStyle(g.el.scope).opacity), lunetaOn: g.el.scope.classList.contains('on'), furos: g.decals.length });
  m.distParede = () => raio(new V3(p.pos.x, p.pos.y + 1.5, p.pos.z), new V3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)))?.dist ?? null;
  return { mapa: g._mapId, bots: g.bots.length, armas: Object.keys(p.ammo), limites: g.world.bounds, oclusores: g.world.occluders.length,
    webgl: g.renderer.__csWebgl || null };
}

mkdirSync(SAIDA, { recursive: true });
const raizGlobal = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
const playwright = await import(pathToFileURL(path.join(raizGlobal, 'playwright/index.js')).href);
const chromium = playwright.chromium || playwright.default?.chromium;

const porta = await portaLivre();
const base = `http://127.0.0.1:${porta}`;
const servidor = spawn(process.execPath, ['tools/eval/serve.mjs', String(porta)], { cwd: RAIZ, stdio: ['ignore', 'ignore', 'inherit'] });
let servidorMorreu = false;
servidor.once('exit', () => { servidorMorreu = true; });
let browser;
try {
  const prazo = Date.now() + 180000;
  let pronto = false;
  while (Date.now() < prazo && !pronto) {
    if (servidorMorreu) throw new Error('tools/eval/serve.mjs saiu antes de responder');
    try { pronto = (await fetch(`${base}/`, { signal: AbortSignal.timeout(170000) })).ok; } catch { await dorme(1000); }
  }
  if (!pronto) throw new Error('servidor local não respondeu em 180 s');
  console.log(`servidor: ${base}`);

  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
  const contexto = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await contexto.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  await page.addInitScript(mapa => localStorage.setItem('awpbr_settings',
    JSON.stringify({ quality: 'med', vol: 0, speech: false, menuMusic: false, camView: 'first', map: mapa })), MAPA);
  await page.goto(`${base}/?debug=1&auto=E&map=${MAPA}&perfilauto=0`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__game?.state === 'live', null, { timeout: 240000 });
  await page.mouse.move(W / 2, H / 2);
  await page.waitForTimeout(1500);
  const info = await page.evaluate(instalar);
  if (info.mapa !== MAPA) throw new Error(`mapa errado: ${info.mapa}`);
  console.log('partida ao vivo', JSON.stringify(info));

  const cenas = {};
  const estado = () => page.evaluate(() => window.__mira.estado());
  const ate = async (cond, ms) => { const fim = Date.now() + ms; let e; do { e = await estado(); if (cond(e)) return e; await page.waitForTimeout(80); } while (Date.now() < fim); return null; };
  const entradas = {};
  const ligarLuneta = async (rotulo, fotoDoEngate = null) => {
    await page.mouse.click(W / 2, H / 2, { button: 'right' });
    entradas[rotulo] = 'mouse';
    if (fotoDoEngate) await page.screenshot({ path: path.join(SAIDA, fotoDoEngate) });
    if (!await ate(e => e.scoped, 600)) { await page.evaluate(() => window.__game._scope(true)); entradas[rotulo] = 'direta'; }
    if (!await ate(e => e.scoped && e.lunetaOn && e.lunetaOpacity >= 0.99, 3000)) throw new Error(`${rotulo}: luneta não abriu`);
  };

  const resultados = [];
  for (const D of DISTANCIAS) {
    const cena = cenas[D] = await page.evaluate(async d => { window.__mira.tirarPainel(); return window.__mira.acharParede(d, await import('three')); }, D);
    if (cena.falhou) throw new Error(`${D} m: sem parede nem vão livre em ${MAPA}: ${JSON.stringify(cena)}`);
    console.log(`cena ${D} m`, JSON.stringify(cena));
    await page.evaluate(([pos, yaw]) => window.__mira.colocar(pos, yaw), [cena.pos, cena.yaw]);
    await page.waitForTimeout(800);
    for (const caso of CASOS) {
      const nome = `${D}m-${caso.cam}-${caso.arma}`;
      entradas[`${nome}/camera`] = 'tecla N';
      for (let i = 0; i < 3 && (await estado()).camView !== caso.cam; i++) { await page.keyboard.press('KeyN'); await page.waitForTimeout(150); }
      if ((await estado()).camView !== caso.cam) { await page.evaluate(c => window.__game.setCamView(c), caso.cam); entradas[`${nome}/camera`] = 'direta'; }
      await page.evaluate(arma => { window.__mira.limparFuros(); window.__mira.equipar(arma); }, caso.arma);
      if (!await ate(e => e.pronto, 4000)) throw new Error(`${nome}: arma não ficou pronta`);
      if (caso.luneta) await ligarLuneta(`${nome}/luneta`, `${nome}-engate.png`);
      await page.waitForTimeout(1200);
      const antes = await estado();
      const distancia = await page.evaluate(() => window.__mira.distParede());
      const reticuloAntes = await page.evaluate(() => window.__mira.reticulo());
      await page.screenshot({ path: path.join(SAIDA, `${nome}-antes.png`) });

      await page.evaluate(() => { window.__mira.tiro = null; window.__mira.armado = true; });
      await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up();
      entradas[`${nome}/tiro`] = 'mouse';
      const disparou = async ms => { const fim = Date.now() + ms; do { const t = await page.evaluate(() => window.__mira.tiro); if (t) return t; await page.waitForTimeout(50); } while (Date.now() < fim); return null; };
      let tiro = await disparou(1500);
      if (!tiro) { await page.evaluate(() => window.__game._tryShoot()); entradas[`${nome}/tiro`] = 'direta'; tiro = await disparou(1500); }
      if (!tiro) throw new Error(`${nome}: o tiro não saiu`);

      await page.waitForTimeout(500);
      /* A luneta que cai sozinha no tiro (AWP) devolve a câmera escolhida: fotografa essa volta. */
      const solta = caso.luneta && !(await estado()).scoped ? await estado() : null;
      if (solta) await page.screenshot({ path: path.join(SAIDA, `${nome}-solta.png`) });
      if (caso.luneta && !(await estado()).scoped) await ligarLuneta(`${nome}/luneta-depois`);
      await page.waitForTimeout(1500);
      const depois = await estado();
      await page.screenshot({ path: path.join(SAIDA, `${nome}-depois.png`) });
      await page.evaluate(() => window.__game._scope(false, true));

      const r = { caso: nome, camera: caso.cam, arma: caso.arma, miraPedida: caso.luneta ? 'luneta' : 'quadril', distanciaParedeM: distancia, parede: cena.parede,
        antes, reticuloAntes, tiro, solta, depois, fotos: [...(caso.luneta ? [`${nome}-engate.png`] : []), `${nome}-antes.png`, ...(solta ? [`${nome}-solta.png`] : []), `${nome}-depois.png`] };
      resultados.push(r);
      const f = (x, c = 1) => (x == null ? '—' : x.toFixed(c));
      console.log(`${nome.padEnd(18)} parede ${f(distancia, 2)} m · retículo ${tiro.reticulo.tipo} (luneta ${tiro.reticulo.luneta.visivel ? 'SIM' : 'não'})`
        + ` px ${f(tiro.reticulo.px?.x)},${f(tiro.reticulo.px?.y)} · impacto px ${f(tiro.impactoPx?.x)},${f(tiro.impactoPx?.y)}`
        + ` · Δ ${f(tiro.deltaPx?.dx)},${f(tiro.deltaPx?.dy)} px · erro ${f(tiro.erroCm)} cm (lateral ${f(tiro.erroLateralCm)}, vertical ${f(tiro.erroVerticalCm)})`);
    }
  }
  writeFileSync(path.join(SAIDA, 'resultado.json'), JSON.stringify({
    id: 'MIRA-03-browser', gerado: new Date().toISOString(), mapa: MAPA, viewport: [W, H], sorteioZerado: true,
    info, cenas, entradas, erros, resultados,
  }, null, 1));
  console.log(`JSON: ${path.join(SAIDA, 'resultado.json')}`);
  if (erros.length) console.log(`pageerror (${erros.length}): ${erros.slice(0, 3).join(' | ')}`);
} finally {
  await browser?.close();
  servidor.kill('SIGTERM');
}
