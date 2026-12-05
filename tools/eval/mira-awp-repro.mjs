#!/usr/bin/env node
/* MIRA-01/02: partida real, sniper, alvo parado. O controle awp-scope-check mede só
   aberturaCone; os vereditos de dano abaixo vêm de _tryShoot → _fireHitscan → _damage. */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { WEAPONS } from '../../public/js/data/weapons.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const option = (name, fallback = '') => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) || fallback;
const PORTA = option('porta', '9461');
const BASE_EXTERNA = option('base', process.env.BASE || '');
const BASE = BASE_EXTERNA || `http://127.0.0.1:${PORTA}`;
const MUTANTE = option('mutante');
if (MUTANTE && MUTANTE !== 'sem-dano') throw new Error(`mutante desconhecido: ${MUTANTE}`);
const ARMA = option('arma', 'awp');
if (!['awp', 'mosin'].includes(ARMA)) throw new Error(`arma não suportada: ${ARMA}`);
const DISTANCIA = Number(option('distancia', '46'));
if (!Number.isFinite(DISTANCIA) || DISTANCIA < 5 || DISTANCIA > 100) throw new Error(`distância inválida: ${option('distancia')}`);
const ERRO_VISIVEL_M = Math.min(4, DISTANCIA / 6);
const TAREFA = ARMA === 'awp' ? 'MIRA-01' : 'MIRA-02';
const PERSONAGEM = ARMA === 'awp' ? 'mariabonita' : 'bandeirante';
const ARTIFACT_STEM = ARMA === 'awp' ? 'mira-01-awp' : `mira-02-mosin-${DISTANCIA}m`;
const CONTROL_ID = TAREFA.replace('-', '');
const PAREDE_ID = `${CONTROL_ID}_PAREDE`;
const COBERTURA_ID = `${CONTROL_ID}_COBERTURA`;
const OUT_ARG = option('out');
const OUT = path.resolve(ROOT, OUT_ARG || `artifacts/${ARTIFACT_STEM}${MUTANTE ? `-mutante-${MUTANTE}` : ''}`);
const SEED = 20261128;
const VIEWPORT = { width: 1440, height: 960 };
const GIT_HEAD = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
const PACKAGE_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const DECISION_MODULES = ['public/js/game.js', 'public/js/hitboxes.js', 'public/js/ballistics.js', 'public/js/data/weapons.js'];
mkdirSync(OUT, { recursive: true });

const receipt = {
  id: TAREFA, status: 'running', seed: SEED, base: BASE, mutante: MUTANTE || null,
  gitHead: GIT_HEAD,
  controleUnitario: { comando: 'node tools/eval/awp-scope-check.mjs', provaDano: false },
  cenario: {
    mapa: 'praca_poderes', arma: ARMA, personagem: PERSONAGEM, camera: 'first',
    jogador: null, alvo: null, pontoMira: null, distanciaPlano: DISTANCIA,
    alvoParado: true, erroVisivelMetros: ERRO_VISIVEL_M, esperado: {
      'entrada|estavel|rescopo': 'raio atinge o corpo, _damage executa e HP cai para zero',
      'erro-visivel': `alvo exposto e no quadro, tiro a ${ERRO_VISIVEL_M} m dele não causa dano`,
      'parede|cobertura': 'primeiro impacto é a geometria de controle e HP não muda',
    },
  },
  fontes: {}, shots: [], screenshots: [], errors: [], warnings: [], video: null,
};
for (const file of DECISION_MODULES) {
  receipt.fontes[file] = createHash('sha256').update(readFileSync(path.join(ROOT, file))).digest('hex');
}

let servidor = null, browser = null, context = null, page = null, video = null, failure = null;
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));
async function screenshot(nome) {
  if (!page) return;
  const file = `${nome}.png`;
  await page.screenshot({ path: path.join(OUT, file) });
  receipt.screenshots.push(file);
}

try {
  if (!BASE_EXTERNA) {
    servidor = spawn(process.execPath, ['tools/eval/serve.mjs', PORTA], { cwd: ROOT, stdio: 'ignore' });
    let pronto = false;
    for (let i = 0; i < 480 && !pronto; i++) {
      try { pronto = (await fetch(BASE)).ok; } catch { /* boot do Astro */ }
      if (!pronto) await espera(500);
    }
    if (!pronto) throw new Error(`servidor não respondeu em ${BASE}`);
  }

  browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
    args: ['--mute-audio', ...(process.env.SWIFTSHADER === '1'
      ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [])],
  });
  context = await browser.newContext({
    viewport: VIEWPORT, deviceScaleFactor: 1,
    recordVideo: { dir: path.join(OUT, 'video'), size: VIEWPORT },
  });
  page = await context.newPage();
  video = page.video();
  page.on('pageerror', error => receipt.errors.push(error.message));
  await page.addInitScript(({ seed, tarefa }) => {
    let estado = seed >>> 0;
    const reiniciar = () => { estado = seed >>> 0; };
    Math.random = () => {
      estado ^= estado << 13; estado >>>= 0;
      estado ^= estado >> 17; estado >>>= 0;
      estado ^= estado << 5; estado >>>= 0;
      return estado / 4294967296;
    };
    window.__MIRA01_RESEED__ = reiniciar;
    localStorage.setItem('awpbr_nick', tarefa);
    localStorage.setItem('awpbr_settings', JSON.stringify({ quality: 'low', vol: 0, speech: false }));
  }, { seed: SEED, tarefa: TAREFA });

  const query = `debug=1&economia=0&auto=E,${PERSONAGEM}&map=praca_poderes&vmweapon=${ARMA}&perfilauto=0&armaslazy=0&blood=0`;
  receipt.url = `${BASE}/?${query}`;
  await page.goto(receipt.url, { waitUntil: 'domcontentloaded', timeout: 180_000 });
  await page.waitForFunction(() => window.__game?.state === 'live', null, { timeout: 300_000 });
  await page.addStyleTag({ content: 'astro-dev-toolbar{display:none!important}' });
  receipt.build = await page.evaluate(() => window.__CS_BUILD || null);
  const manifestSha = receipt.build?.sha || null;
  const envManifest = ['CS_BUILD_SHA', 'VERCEL_GIT_COMMIT_SHA', 'GITHUB_SHA']
    .find(name => process.env[name] && process.env[name] === manifestSha) || null;
  const modulos = {};
  receipt.identidade = {
    headReal: GIT_HEAD,
    headObtidoPor: 'git rev-parse HEAD',
    manifesto: receipt.build,
    manifestoConfereHead: manifestSha === GIT_HEAD,
    versaoManifestoConferePackage: receipt.build?.version === PACKAGE_VERSION,
    origemManifesto: envManifest || (manifestSha ? 'não encontrada nas variáveis de SHA herdadas' : 'manifesto sem SHA'),
    modulos,
    escopo: 'A decisão é atribuída ao HEAD somente nos quatro módulos com bytes locais/servidos iguais; demais módulos, cenas e assets não são certificados.',
  };
  for (const file of DECISION_MODULES) {
    const url = `${BASE}/${file.slice('public/'.length)}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`não consegui conferir ${file}: HTTP ${response.status}`);
    const servidoSha256 = createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex');
    modulos[file] = {
      url, localSha256: receipt.fontes[file], servidoSha256,
      servidoConfereCheckout: servidoSha256 === receipt.fontes[file],
    };
  }
  receipt.identidade.todosModulosDecisaoConferem = DECISION_MODULES.every(file => modulos[file].servidoConfereCheckout);
  if (manifestSha !== GIT_HEAD) receipt.warnings.push(
    `__CS_BUILD.sha=${manifestSha || 'ausente'} diverge do HEAD ${GIT_HEAD}; `
    + (envManifest ? `o Astro herdou ${envManifest}` : 'origem do SHA não confirmada')
    + '; o rótulo do manifesto é uma limitação, não prova de identidade');
  if (receipt.build?.version !== PACKAGE_VERSION) receipt.warnings.push(
    `__CS_BUILD.version=${receipt.build?.version || 'ausente'} diverge do package.json ${PACKAGE_VERSION}; versão do manifesto não certifica a página`);
  const divergentes = DECISION_MODULES.filter(file => !modulos[file].servidoConfereCheckout);
  assert.deepEqual(divergentes, [],
    `módulos servidos divergem do checkout; resultado não atribuível ao HEAD: ${divergentes.join(', ')}`);

  const fixture = await page.evaluate(async ({ mutante, seed, arma, distancia, mag, reserva }) => {
    const THREE = await import('three');
    const g = window.__game;
    const target = g.bots.find(b => b.team !== g.player.team);
    if (!target) throw new Error('partida sem bot adversário para a reprodução');
    if (g.online || g.camView !== 'first') throw new Error('a régua exige partida local em primeira pessoa');

    g.killsToWin = Infinity;
    g.timeLeft = 1e6;
    g._updateBot = () => {};
    for (const b of g.bots) {
      b._idle = true;
      if (b !== target) b.mesh.group.visible = false;
    }
    const p = g.player;
    p.alive = true; p.hp = 100; p.protUntil = 0; p.vel.set(0, 0, 0);
    p.crouchF = 0; p.grounded = true; p.nextShotAt = 0; p.drawUntil = 0;
    p.reloadUntil = 0; p.nade = null; p.nadeBusyUntil = 0;
    if (p.weapon !== arma) g._switchWeapon(arma);
    g._scope(false, true);

    const state = window.__MIRA01__ = {
      g, target, rows: [], active: null, preparedExposure: null, wall: null,
      playerPos: null, targetPos: null, targetPoint: null, busca: null,
    };
    const vetor = v => v ? [v.x, v.y, v.z] : null;
    const resumoParede = hit => hit ? {
      distancia: hit.distance, ponto: vetor(hit.point), nome: hit.object.name || null,
      tipo: hit.object.type, superficie: g._surfaceOf(hit.object),
    } : null;
    const resumoHit = hit => hit ? {
      distancia: hit.dist, ponto: vetor(hit.point), alvo: hit.ent === target,
      zona: hit.ent ? (hit.head ? 'cabeca' : 'corpo') : null,
      primeiroObstaculo: hit.object ? resumoParede({ ...hit, distance: hit.dist }) : null,
      damageMul: hit.damageMul ?? null,
      atravessou: resumoParede(hit.atravessou),
    } : null;
    const busca = state.busca = { tentativas: 0, colisoes: 0, bloqueios: 0, selecao: null };
    const direcoes = [[0, -1], [1, 0], [-1, 0], [0, 1], [Math.SQRT1_2, -Math.SQRT1_2],
      [Math.SQRT1_2, Math.SQRT1_2], [-Math.SQRT1_2, Math.SQRT1_2], [-Math.SQRT1_2, -Math.SQRT1_2]];
    const semColisao = pos => {
      const conferido = pos.clone();
      g._collide(conferido, .38);
      return conferido.distanceTo(pos) < .02;
    };
    procura: for (const z of [46, 0, -46, 23, -23]) for (const x of [-36, -18, 0, 18, 36]) {
      for (const [dx, dz] of direcoes) {
        const from = new THREE.Vector3(x, g.world.groundHeightAt(x, z), z);
        const tx = x + dx * distancia, tz = z + dz * distancia;
        if (Math.abs(tx) > 50 || Math.abs(tz) > 58) continue;
        const to = new THREE.Vector3(tx, g.world.groundHeightAt(tx, tz), tz);
        busca.tentativas++;
        if (!semColisao(from) || !semColisao(to)) { busca.colisoes++; continue; }
        p.pos.copy(from);
        target.pos.copy(to); target.alive = true; target.protUntil = 0; target._idle = false;
        target.hp = 100; target.armor = 0; target.helmet = false; target.yaw = 0;
        const aim = to.clone().add(new THREE.Vector3(0, 1, 0));
        const eye = from.clone().add(new THREE.Vector3(0, 1.62, 0));
        const hit = g._consultarTiro(p, eye, aim.clone().sub(eye).normalize(), arma);
        if (hit?.ent !== target || hit.head || hit.atravessou) { busca.bloqueios++; continue; }
        state.playerPos = from; state.targetPos = to; state.targetPoint = aim;
        busca.selecao = { jogador: vetor(from), alvo: vetor(to), pontoMira: vetor(aim), direcao: [dx, 0, dz] };
        break procura;
      }
    }
    if (!state.playerPos) throw new Error(`nenhuma linha de ${distancia} m livre: ${JSON.stringify(busca)}`);
    const estadoTela = () => {
      g.camera.updateMatrixWorld(true);
      const ret = g.el.crosshair.getBoundingClientRect();
      const x = ret.left + ret.width / 2, y = ret.top + ret.height / 2;
      const alvoNdc = state.targetPoint.clone().project(g.camera);
      return {
        tick: g.time, performanceMs: performance.now(), arma: p.weapon,
        municao: p.ammo[arma]?.mag ?? null,
        camera: {
          posicao: vetor(g.camera.position), quaternion: g.camera.quaternion.toArray(),
          direcao: vetor(g.camera.getWorldDirection(new THREE.Vector3())),
          fov: g.camera.fov, zoom: g.camera.zoom, aspect: g.camera.aspect,
        },
        reticulo: {
          x, y, ndc: [x / innerWidth * 2 - 1, 1 - y / innerHeight * 2],
          display: g.el.crosshair.style.display || null,
          visibility: g.el.crosshair.style.visibility || null,
          gap: g.el.crosshair.style.getPropertyValue('--ch') || null,
        },
        luneta: {
          scoped: p.scoped, aimF: g._aimF ?? 0, mascara: g._scopeMask ?? 0,
          overlay: g.el.scope.classList.contains('on'), opacity: g.el.scope.style.opacity || null,
        },
        jogador: { posicao: vetor(p.pos), yaw: p.yaw, pitch: p.pitch, recoilP: p.recoilP || 0 },
        alvo: {
          posicao: vetor(target.pos), hp: target.hp, vivo: target.alive,
          ndc: vetor(alvoNdc), noQuadro: Math.abs(alvoNdc.x) <= 1 && Math.abs(alvoNdc.y) <= 1 && alvoNdc.z >= -1 && alvoNdc.z <= 1,
          distancia: g.camera.position.distanceTo(state.targetPoint),
        },
      };
    };
    const mirar = (offset = 0) => {
      const forward = state.targetPos.clone().sub(state.playerPos).setY(0).normalize();
      const right = new THREE.Vector3(-forward.z, 0, forward.x);
      const aim = state.targetPoint.clone().addScaledVector(right, offset);
      const dir = aim.clone().sub(p.pos.clone().add(new THREE.Vector3(0, 1.62, 0))).normalize();
      p.yaw = Math.atan2(-dir.x, -dir.z);
      p.pitch = Math.asin(dir.y);
      g.camera.position.copy(p.pos).add(new THREE.Vector3(0, 1.62, 0));
      g.camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
      g.camera.updateMatrixWorld(true);
      state.aimPoint = aim;
    };
    const preparar = (offset = 0) => {
      p.pos.copy(state.playerPos);
      target.pos.copy(state.targetPos);
      target.hp = 100; target.alive = true; target.protUntil = 0; target.respawnAt = 0;
      target.deadT = 0; target._killT = undefined; target.target = null; target._idle = false;
      target.armor = 0; target.helmet = false; target.yaw = 0;
      target.mesh.group.visible = true;
      target.mesh.group.position.copy(target.pos);
      target.mesh.group.rotation.set(0, 0, 0);
      target.mesh.ctrl?.revive?.();
      p.alive = true; p.hp = 100; p.protUntil = 0; p.vel.set(0, 0, 0);
      p.crouchF = 0; p.grounded = true; p.drawUntil = 0; p.reloadUntil = 0;
      p.nade = null; p.nadeBusyUntil = 0;
      p.ammo[arma] = { mag, res: reserva };
      g._scope(false, true);
      mirar(offset);
      g.scene.updateMatrixWorld(true);
      const from = g._aimOrigin(new THREE.Vector3());
      const dir = state.targetPoint.clone().sub(from).normalize();
      state.preparedExposure = resumoHit(state.originalConsultar.call(g, p, from, dir, arma));
      return state.preparedExposure;
    };
    const evento = (type, button) => g.renderer.domElement.dispatchEvent(new MouseEvent(type, {
      bubbles: true, cancelable: true, button, buttons: type === 'mousedown' ? (button === 2 ? 2 : 1) : 0,
    }));
    const alternarLuneta = () => { evento('mousedown', 2); evento('mouseup', 2); };
    const disparar = (id, { entrar = false } = {}) => {
      if (['entrada', 'estavel', 'rescopo', 'erro-visivel'].includes(id)
        && state.preparedExposure?.alvo !== true) {
        throw new Error(`${id}: preparedExposure.alvo não é true; tiro cancelado`);
      }
      const row = { id, seed, exposure: state.preparedExposure, dano: [] };
      state.rows.push(row); state.active = row;
      if (entrar) alternarLuneta();
      window.__MIRA01_RESEED__();
      evento('mousedown', 0); evento('mouseup', 0);
      state.active = null;
      row.hpDepois = target.hp;
      return row;
    };
    const adicionarParede = async (altura, nome) => {
      if (state.wall) {
        g.world.root.remove(state.wall);
        g.world.occluders.splice(g.world.occluders.indexOf(state.wall), 1);
        state.wall.geometry.dispose(); state.wall.material.dispose();
      }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(6, altura, 0.3),
        new THREE.MeshBasicMaterial({ color: 0x808080 }));
      wall.name = nome; wall.userData.surf = 'concreto';
      const meio = state.playerPos.clone().lerp(state.targetPos, .5);
      const direcao = state.targetPos.clone().sub(state.playerPos).setY(0).normalize();
      wall.position.set(meio.x, g.world.groundHeightAt(meio.x, meio.z) + altura / 2, meio.z);
      wall.rotation.y = Math.atan2(direcao.x, direcao.z);
      g.world.root.add(wall); g.world.occluders.push(wall);
      g.world.root.updateMatrixWorld(true);
      state.wall = wall;
    };
    Object.assign(state, { preparar, mirar, alternarLuneta, disparar, adicionarParede, estadoTela });

    const originalTry = g._tryShoot;
    g._tryShoot = function (...args) {
      const row = state.active;
      if (row) row.pre = estadoTela();
      try { return originalTry.apply(this, args); }
      finally { if (row) { row.post = estadoTela(); row.hpDepois = target.hp; } }
    };
    const originalConsultar = state.originalConsultar = g._consultarTiro;
    g._consultarTiro = function (shooter, from, dir, wid) {
      const hit = originalConsultar.call(this, shooter, from, dir, wid);
      if (state.active) {
        state.active.raio = {
          origem: vetor(from), direcao: vetor(dir), alcance: this.ray.far,
          distanciaAteMira: from.distanceTo(state.aimPoint),
          hit: resumoHit(hit),
          paredeMaisProxima: resumoParede(this.ray.intersectObjects(this.world.occluders, false)[0]),
        };
      }
      return hit;
    };
    const originalFire = g._fireHitscan;
    g._fireHitscan = function (...args) {
      const end = originalFire.apply(this, args);
      if (state.active) state.active.fimDoRaio = vetor(end);
      return end;
    };
    const originalDamage = g._damage;
    g._damage = function (ent, dmg, attacker, weap, head, point, fracCabeca) {
      const antes = ent.hp;
      if (mutante !== 'sem-dano') originalDamage.call(this, ent, dmg, attacker, weap, head, point, fracCabeca);
      if (state.active) state.active.dano.push({
        alvo: ent === target, dano: dmg, hpAntes: antes, hpDepois: ent.hp,
        arma: weap, zona: head ? 'cabeca' : 'corpo', ponto: vetor(point), fracCabeca,
      });
    };
    const exposure = preparar();
    return {
      jogador: vetor(state.playerPos), alvo: vetor(state.targetPos), pontoMira: vetor(state.targetPoint),
      busca, exposure,
    };
  }, {
    mutante: MUTANTE, seed: SEED, arma: ARMA, distancia: DISTANCIA,
    mag: WEAPONS[ARMA].mag, reserva: WEAPONS[ARMA].reserve,
  });
  receipt.fixture = fixture;
  Object.assign(receipt.cenario, {
    jogador: fixture.jogador, alvo: fixture.alvo, pontoMira: fixture.pontoMira,
  });
  assert.equal(fixture.exposure?.alvo, true,
    `setup inicial não tem alvo exposto: ${JSON.stringify(fixture.exposure)}`);

  async function proximoTiro() {
    await page.waitForFunction(() => {
      const g = window.__game;
      return g.time >= g.player.nextShotAt + 0.02 && !g.player.scoped && g.camera.fov >= 69.95;
    }, null, { timeout: 15_000 });
  }
  async function preparar(offset = 0, esperado = 'alvo') {
    const exposure = await page.evaluate(offset => window.__MIRA01__.preparar(offset), offset);
    if (esperado === 'alvo') assert.equal(exposure?.alvo, true,
      `alvo precisa estar exposto antes do disparo: ${JSON.stringify(exposure)}`);
    else assert.equal(exposure?.primeiroObstaculo?.nome, esperado,
      `controle ${esperado} não cobre o centro antes do disparo: ${JSON.stringify(exposure)}`);
  }
  async function atirar(id, entrar = false) {
    await page.evaluate(({ id, entrar }) => window.__MIRA01__.disparar(id, { entrar }), { id, entrar });
    await page.waitForTimeout(140);
    await screenshot(`${receipt.shots.length + 1}-${id}-depois`);
    receipt.shots = await page.evaluate(() => window.__MIRA01__.rows);
  }
  async function lunetaEstavel() {
    await page.evaluate(() => window.__MIRA01__.alternarLuneta());
    await page.waitForFunction(() => {
      const g = window.__game;
      return g.player.scoped && g._aimF >= 0.999 && g._scopeMask >= 0.999;
    }, null, { timeout: 5_000 });
  }

  await screenshot('00-antes-da-luneta');
  await atirar('entrada', true);

  await proximoTiro();
  await preparar();
  await lunetaEstavel();
  await screenshot('02-luneta-estavel-antes');
  await atirar('estavel');

  await proximoTiro();
  await preparar();
  await atirar('rescopo', true);

  await proximoTiro();
  await preparar(ERRO_VISIVEL_M);
  await lunetaEstavel();
  await screenshot('04-erro-visivel-antes');
  await atirar('erro-visivel');

  await proximoTiro();
  await page.evaluate(nome => window.__MIRA01__.adicionarParede(3.2, nome), PAREDE_ID);
  await preparar(0, PAREDE_ID);
  await lunetaEstavel();
  await screenshot('05-parede-antes');
  await atirar('parede');

  await proximoTiro();
  await page.evaluate(nome => window.__MIRA01__.adicionarParede(1.5, nome), COBERTURA_ID);
  await preparar(0, COBERTURA_ID);
  await lunetaEstavel();
  await screenshot('06-cobertura-antes');
  await atirar('cobertura');

  assert.equal(receipt.errors.length, 0, `erros JS: ${receipt.errors.join(' | ')}`);
  assert.equal(receipt.shots.length, 6, 'seis disparos precisam passar pelo gatilho');
  for (const row of receipt.shots) {
    assert(row.pre && row.post && row.raio && row.fimDoRaio, `${row.id}: caminho de tiro incompleto`);
    assert.equal(row.seed, SEED, `${row.id}: seed divergente`);
    assert.equal(row.pre.municao - row.post.municao, 1, `${row.id}: gatilho não consumiu uma bala`);
    for (const valor of [row.pre.tick, row.pre.alvo.distancia, row.raio.distanciaAteMira,
      ...row.pre.reticulo.ndc, ...row.raio.origem, ...row.raio.direcao, ...row.fimDoRaio]) {
      assert(Number.isFinite(valor), `${row.id}: medição não finita no recibo`);
    }
  }
  const porId = Object.fromEntries(receipt.shots.map(row => [row.id, row]));
  for (const id of ['entrada', 'estavel', 'rescopo']) {
    const row = porId[id];
    assert(row.pre && row.raio && row.post, `${id}: disparo não passou pelo caminho instrumentado`);
    assert.equal(row.pre.arma, ARMA, `${id}: arma errada`);
    assert.equal(row.pre.luneta.scoped, true, `${id}: luneta não engatou no gatilho`);
    assert.equal(row.pre.municao - row.post.municao, 1, `${id}: gatilho não consumiu munição`);
    assert.equal(row.raio.hit?.alvo, true, `${id}: raio não atingiu o alvo exposto`);
    assert.equal(row.raio.hit?.zona, 'corpo', `${id}: controle deveria atingir o corpo`);
    assert.equal(row.dano.length, 1, `${id}: _damage não executou exatamente uma vez`);
    assert.equal(row.dano[0].alvo, true, `${id}: dano caiu em outra entidade`);
    assert(row.dano[0].dano > 0 && row.dano[0].hpDepois < row.dano[0].hpAntes, `${id}: dano sem queda de HP`);
    assert.equal(row.dano[0].dano, WEAPONS[ARMA].dmg, `${id}: dano diverge da tabela da arma`);
    assert.equal(row.dano[0].arma, WEAPONS[ARMA].short, `${id}: feedback de dano identifica outra arma`);
    assert.equal(row.post.alvo.hp, 0, `${id}: ${WEAPONS[ARMA].short} no corpo do alvo sem armadura deveria abater`);
  }
  assert(porId.entrada.pre.luneta.aimF < 0.05, 'entrada precisa medir o frame de transição, não a luneta estável');
  assert(porId.estavel.pre.luneta.aimF >= 0.999 && porId.estavel.pre.luneta.mascara >= 0.999, 'estavel não assentou');
  assert.equal(porId.estavel.post.luneta.scoped, false, `tiro de ${WEAPONS[ARMA].short} deveria descopar antes do re-scope`);
  assert(porId.rescopo.pre.luneta.aimF < 0.05, 'rescopo não mediu a reentrada imediata');

  for (const id of ['erro-visivel', 'parede', 'cobertura']) {
    const row = porId[id];
    assert.equal(row.dano.length, 0, `${id}: controle causou dano indevido`);
    assert.equal(row.post.alvo.hp, row.pre.alvo.hp, `${id}: HP mudou no controle`);
  }
  assert.equal(porId['erro-visivel'].exposure?.alvo, true, 'erro-visivel: alvo não estava exposto');
  assert.equal(porId['erro-visivel'].pre.alvo.noQuadro, true, 'erro-visivel: alvo saiu do quadro');
  assert.equal(porId['erro-visivel'].raio.hit?.alvo || false, false, 'erro-visivel: o raio deslocado ainda atingiu');
  for (const id of ['parede', 'cobertura']) {
    assert.equal(porId[id].exposure?.primeiroObstaculo?.nome, `${CONTROL_ID}_${id.toUpperCase()}`, `${id}: fixture não cobre o centro do alvo`);
    assert.equal(porId[id].raio.hit?.primeiroObstaculo?.nome, `${CONTROL_ID}_${id.toUpperCase()}`, `${id}: tiro ignorou a geometria`);
  }
} catch (error) {
  failure = error;
  receipt.failure = error.stack || String(error);
  if (page) await screenshot('erro').catch(() => {});
} finally {
  if (page) receipt.shots = await page.evaluate(() => window.__MIRA01__?.rows || []).catch(() => receipt.shots);
  if (context) await context.close().catch(() => {});
  if (video) {
    const destino = path.join(OUT, `${ARTIFACT_STEM}.webm`);
    await video.saveAs(destino).catch(error => receipt.errors.push(`vídeo: ${error.message}`));
    receipt.video = `${ARTIFACT_STEM}.webm`;
  }
  if (browser) await browser.close().catch(() => {});
  servidor?.kill();
}

// Só o oráculo de dano prova o mutante sem-dano; boot, fixture ou timeout quebrados não são detecção.
const mordeu = !!failure && / dano sem queda de HP$/.test(failure.message || '');
receipt.status = MUTANTE
  ? (mordeu ? 'mutante-detectado' : failure ? 'mutante-nao-medido' : 'mutante-sobreviveu')
  : (failure ? 'failed' : 'passed');
writeFileSync(path.join(OUT, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
if (MUTANTE) {
  if (!failure) throw new Error(`mutante ${MUTANTE} passou: a régua não morde`);
  if (!mordeu) throw new Error(`mutante ${MUTANTE} não foi medido: a régua quebrou antes do oráculo de dano\n${failure.message}`);
  console.log(`${TAREFA} mutante ${MUTANTE} detectado; recibo em ${path.join(OUT, 'receipt.json')}`);
} else if (failure) {
  console.error(`${TAREFA} FALHOU; recibo em ${path.join(OUT, 'receipt.json')}\n${failure.message}`);
  process.exitCode = 1;
} else {
  console.log(`${TAREFA} VERDE: 6 disparos reais; recibo e clipe em ${OUT}`);
}
