#!/usr/bin/env node
import assert from 'node:assert/strict';
import { useEgo } from './lib/browser-routing.mjs';
import { classifyGpuEnvironment, linuxGpuEvidence } from './lib/gpu-profile.mjs';
import { lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { abrirOperacaoEgo } from './operacao-flavio-ego.mjs';

const option = (name, fallback) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=').slice(1).join('=') || fallback;
const base = option('base', 'http://127.0.0.1:9326');
const out = option('out', 'artifacts/operacao-flavio');
const ego = process.platform !== 'linux' && (globalThis.operacaoEgo != null || useEgo(process.platform, process.env));

class EnvironmentUnavailable extends Error {}

const supportedPlatform = (platform) => platform === 'darwin' || platform === 'linux';
const instanceOfSafe = (value, type) => {
  try { return value instanceof type; } catch { return false; }
};
const isNativeAssertion = (error) => instanceOfSafe(error, assert.AssertionError);
const exitCodeFor = (error) => (isNativeAssertion(error) ? 1 : 2);
const physicalOutDirectory = (stats) => Boolean(stats && stats.isDirectory() && !stats.isSymbolicLink());
const freshOutState = (stats, entries) => physicalOutDirectory(stats) && Array.isArray(entries) && entries.length === 0;
const sameOutIdentity = (stats, identity) => physicalOutDirectory(stats)
  && stats.dev === identity?.dev && stats.ino === identity?.ino;
let outReservation = null;
const reserveOut = () => {
  let stats;
  try { stats = lstatSync(out); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    mkdirSync(out, { recursive: true });
    stats = lstatSync(out);
  }
  const entries = physicalOutDirectory(stats) ? readdirSync(out) : null;
  if (!freshOutState(stats, entries)) {
    throw new Error(`stage=out reason=out_not_fresh: ${out} deve ser diretorio fisico novo ou vazio do supervisor`);
  }
  outReservation = { dev: stats.dev, ino: stats.ino };
};
const requireOwnedOut = () => {
  if (!outReservation || !sameOutIdentity(lstatSync(out), outReservation)) {
    throw new Error('stage=out reason=out_identity_changed: diretorio nao reservado ou substituido');
  }
};
const runWithCleanup = async (primary, cleanup, afterCleanup = () => {}) => {
  let hasPrimaryError = false, primaryError, hasCleanupFailure = false, cleanupErrors = [];
  try { await primary(); } catch (error) { hasPrimaryError = true; primaryError = error; }
  try { await cleanup(); } catch (error) {
    hasCleanupFailure = true;
    cleanupErrors = Array.isArray(error) ? error : [error];
  }
  if (!hasPrimaryError) {
    try { await afterCleanup(); } catch (error) { hasPrimaryError = true; primaryError = error; }
  }
  const exitCode = hasCleanupFailure ? 2 : (hasPrimaryError ? exitCodeFor(primaryError) : 0);
  return { hasPrimaryError, primaryError, hasCleanupFailure, cleanupErrors, exitCode };
};
const closeResources = async (context, browser) => {
  const closeErrors = [];
  try { await context?.close(); } catch (error) { closeErrors.push(error); }
  try { await browser?.close(); } catch (error) { closeErrors.push(error); }
  if (closeErrors.length) throw closeErrors;
};
const describeThrowable = (error) => {
  const field = (name) => { try { return error?.[name]; } catch { return undefined; } };
  const text = (value) => { try { return String(value); } catch { return '[valor sem representacao textual]'; } };
  const name = field('name'), message = field('message'), stack = field('stack');
  return {
    kind: isNativeAssertion(error) ? 'feature_assert'
      : instanceOfSafe(error, EnvironmentUnavailable) ? 'environment_unavailable' : 'infra',
    type: error === null ? 'null' : typeof error,
    name: typeof name === 'string' ? name : null,
    message: typeof message === 'string' ? message : text(error),
    stack: typeof stack === 'string' ? stack : null,
  };
};
const describeFailure = (outcome) => ({
  hasPrimaryError: outcome.hasPrimaryError,
  primary: outcome.hasPrimaryError ? describeThrowable(outcome.primaryError) : null,
  hasCleanupFailure: outcome.hasCleanupFailure,
  cleanups: outcome.cleanupErrors.map(describeThrowable),
});
const terminalFailureJSON = (outcome, receipt, exitCode) => JSON.stringify({
  ...describeFailure(outcome), receipt, exitCode,
}, null, 2);
const verifyBrowserEvents = (errors, failed) => {
  assert.deepEqual(errors, [], `erros no browser: ${errors.join(' | ')}`);
  const privateFailed = failed.filter(([, url]) => /private-assets\/viewmodels/.test(url));
  assert.deepEqual(privateFailed, [], `assets privados do viewmodel falharam: ${JSON.stringify(privateFailed)}`);
  const featureFailed = failed.filter(([, url]) => /operacao_flavio|operacao_decola|senador\\.glb/.test(url));
  assert.deepEqual(featureFailed, [], `assets da operação falharam: ${JSON.stringify(featureFailed)}`);
};

if (process.argv.includes('--selftest-env')) {
  const failures = [];
  let cases = 0;
  const check = (condition, label) => { cases++; if (!condition) failures.push(label); };
  const gpu = (...args) => classifyGpuEnvironment(...(args.length === 4 && args[0] === 'linux' ? [...args, { vendorId: 4098, deviceId: 5710 }] : args));
  check(gpu('darwin', 'Apple M4 Pro (Metal)', true).ok, 'darwin+apple+webgl2 deve ser aceito');
  check(!gpu('darwin', null, true).ok, 'gpu ausente deve ser EnvironmentUnavailable');
  check(!gpu('darwin', 'SwiftShader (software)', true).ok, 'gpu software deve ser EnvironmentUnavailable');
  check(!gpu('darwin', 'Metal via SwiftShader software', true).ok, 'software precede perfil na classificacao');
  check(!gpu('darwin', 'ANGLE (NVIDIA GeForce RTX)', true).ok, 'gpu nao Apple deve ser EnvironmentUnavailable');
  check(!gpu('darwin', 'Apple M4 Pro', false).ok, 'sem WebGL2 deve ser EnvironmentUnavailable');
  check(gpu('linux', 'ANGLE (AMD, AMD Radeon Graphics (radeonsi, raphael_mendocino, LLVM 19.1.7), OpenGL 4.6)', true, 'enabled').ok, 'linux Radeon com WebGL2 acelerado deve ser aceito');
  check(!gpu('linux', 'AMD Radeon Graphics', false, 'enabled').ok, 'linux sem WebGL2 deve falhar');
  check(!gpu('linux', null, true, 'enabled').ok, 'linux sem renderer medido deve falhar');
  check(!gpu('linux', 'AMD Radeon Graphics', true, 'disabled_software').ok, 'linux sem aceleracao deve falhar');
  check(!gpu('linux', 'AMD Radeon Graphics SwiftShader', true, 'enabled').ok, 'linux SwiftShader deve falhar');
  check(!gpu('linux', 'AMD Radeon Graphics llvmpipe', true, 'enabled').ok, 'linux llvmpipe deve falhar');
  check(!gpu('linux', 'AMD Radeon Graphics softpipe', true, 'enabled').ok, 'linux softpipe deve falhar');
  check(!gpu('linux', 'Apple M4 Pro', true, 'enabled').ok, 'linux sem Radeon deve falhar');
  check(gpu('linux', 'ANGLE (AMD, Vulkan 1.3.0 (RADV RAPHAEL_MENDOCINO) (0x0000164E)), radv)', true, 'enabled', { vendorId: 4098, deviceId: 5710 }).ok, 'RADV medido deve ser aceito');
  check(!gpu('linux', 'AMD Radeon Graphics', true, 'enabled', null).ok, 'dispositivo ausente deve falhar');
  check(!gpu('linux', 'AMD Radeon Graphics', true, 'enabled', { vendorId: 65535, deviceId: 5710 }).ok, 'vendor incorreto deve falhar');
  check(!gpu('linux', 'AMD Radeon Graphics', true, 'enabled', { vendorId: 4098 }).ok, 'device ausente deve falhar');
  check(!gpu('linux', 'AMD Radeon Graphics', true, undefined, { vendorId: 4098, deviceId: 5710 }).ok, 'status ausente deve falhar');
  check(!gpu('linux', 'Unknown GPU', true, 'enabled', { vendorId: 4098, deviceId: 5710 }).ok, 'renderer desconhecido deve falhar');
  check(!gpu('linux', 'AMD Radeon lavapipe', true, 'enabled', { vendorId: 4098, deviceId: 5710 }).ok, 'lavapipe deve falhar');
  check(!gpu('linux', 'AMD Radeon Graphics', true, 'enabled', { vendorId: 4098, deviceId: 0 }).ok, 'device zero deve falhar');
  check(!gpu('win32', 'Apple M4 Pro', true).ok, 'windows deve ser EnvironmentUnavailable');
  check(exitCodeFor(new assert.AssertionError({ message: 'mapa' })) === 1, 'assert nativa deve sair 1');
  check(exitCodeFor(Object.assign(new Error('forjada'), { name: 'AssertionError' })) === 2, 'nome forjado deve sair 2');
  check(exitCodeFor(new EnvironmentUnavailable('env')) === 2, 'indisponibilidade deve sair 2');
  check(exitCodeFor(new Error('chrome nao instalado')) === 2, 'infra deve sair 2');
  check(exitCodeFor(null) === 2, 'null lancado deve sair 2');
  check(exitCodeFor('boom') === 2, 'string lancada deve sair 2');
  check(exitCodeFor({ name: 'AssertionError', message: 'forjado' }) === 2, 'objeto plain com nome forjado deve sair 2');
  const native = new assert.AssertionError({ message: 'mapa' });
  const closeContext = new Error('context.close falhou');
  const closeBrowser = new Error('browser.close falhou');
  const combined = await runWithCleanup(() => { throw native; }, () => { throw [closeContext, closeBrowser]; });
  check(combined.exitCode === 2 && combined.primaryError === native && combined.cleanupErrors.length === 2
    && combined.cleanupErrors[0] === closeContext && combined.cleanupErrors[1] === closeBrowser,
  'cleanup failure exige exit 2 mantendo primary nativa e ambos closes independentes');
  const cleanRun = await runWithCleanup(() => {}, () => {});
  check(cleanRun.exitCode === 0 && cleanRun.hasPrimaryError === false && cleanRun.hasCleanupFailure === false
    && cleanRun.cleanupErrors.length === 0, 'sucesso limpo deve sair 0');
  const infraRun = await runWithCleanup(() => { throw new Error('launch falhou'); }, () => {});
  check(infraRun.exitCode === 2 && infraRun.primaryError.message === 'launch falhou', 'infra sem cleanup failure deve sair 2');
  const acquired = { closed: false };
  const setupRun = await runWithCleanup(
    () => { acquired.created = true; throw new Error('newPage falhou'); },
    () => { acquired.closed = true; },
  );
  check(setupRun.exitCode === 2 && acquired.created && acquired.closed, 'falha de setup apos aquisicao deve disparar cleanup');
  for (const value of [null, undefined, false, 0, '']) {
    const caught = await runWithCleanup(() => { throw value; }, () => {});
    check(caught.exitCode === 2 && caught.hasPrimaryError && Object.is(caught.primaryError, value)
      && caught.hasCleanupFailure === false && caught.cleanupErrors.length === 0,
    `throwable falsy ${describeThrowable(value).type}/${describeThrowable(value).message} deve permanecer infra2 no adapter real`);
  }
  const forged = { name: 'AssertionError', message: 'forjada no adapter' };
  const forgedRun = await runWithCleanup(() => { throw forged; }, () => {});
  check(forgedRun.exitCode === 2 && forgedRun.hasPrimaryError && forgedRun.primaryError === forged,
    'nome forjado deve permanecer infra2 no adapter real');
  const nativeRun = await runWithCleanup(() => { throw native; }, () => {});
  check(nativeRun.exitCode === 1 && nativeRun.hasPrimaryError && nativeRun.primaryError === native,
    'assert nativa sem cleanup failure deve permanecer1 no adapter real');
  const lateErrors = [], lateOrder = [];
  const lateRun = await runWithCleanup(
    () => { lateOrder.push('coleta'); },
    () => closeResources({ close: async () => { lateOrder.push('context'); lateErrors.push('erro tardio no close'); } },
      { close: async () => { lateOrder.push('browser'); } }),
    () => { lateOrder.push('veredito'); verifyBrowserEvents(lateErrors, []); },
  );
  check(lateRun.exitCode === 1 && lateRun.hasPrimaryError && isNativeAssertion(lateRun.primaryError)
    && JSON.stringify(lateOrder) === JSON.stringify(['coleta', 'context', 'browser', 'veredito']),
  'erro tardio deve falhar pelo verificador real somente apos ambos closes');
  const closeOrder = [], lateAndCloseErrors = [];
  const closeRun = await runWithCleanup(
    () => {},
    () => closeResources({ close: async () => { closeOrder.push('context'); lateAndCloseErrors.push('tardio'); throw closeContext; } },
      { close: async () => { closeOrder.push('browser'); throw closeBrowser; } }),
    () => verifyBrowserEvents(lateAndCloseErrors, []),
  );
  check(closeRun.exitCode === 2 && closeRun.hasPrimaryError && isNativeAssertion(closeRun.primaryError)
    && closeRun.hasCleanupFailure && closeRun.cleanupErrors[0] === closeContext && closeRun.cleanupErrors[1] === closeBrowser
    && JSON.stringify(closeOrder) === JSON.stringify(['context', 'browser']),
  'ambos closes reais tentados, ambos erros retidos e cleanup2 prevalece sobre assert tardia');
  const falsyClose = await runWithCleanup(() => {}, () => closeResources({ close: async () => { throw null; } }, null));
  check(falsyClose.exitCode === 2 && falsyClose.hasCleanupFailure && falsyClose.cleanupErrors.length === 1
    && falsyClose.cleanupErrors[0] === null, 'erro falsy de close permanece cleanup2');
  // Fixtures de metadados exercem os mesmos predicados da reserva; nao criam diretorios.
  const stats = (directory, symlink, dev = 1, ino = 2) => ({ isDirectory: () => directory, isSymbolicLink: () => symlink, dev, ino });
  check(freshOutState(stats(true, false), []), 'diretorio fisico vazio pode ser reservado');
  check(!freshOutState(stats(true, false), ['01-terminal.png']), 'captura antiga sem receipt deve ser recusada');
  check(!freshOutState(stats(true, false), ['receipt.json']), 'receipt antigo deve ser recusado');
  check(!freshOutState(stats(true, true), []), 'diretorio symlink deve ser recusado');
  check(!freshOutState(stats(false, false), []), 'arquivo regular nao e diretorio de captura');
  check(sameOutIdentity(stats(true, false), { dev: 1, ino: 2 }), 'identidade fisica reservada deve conferir');
  check(!sameOutIdentity(stats(true, false, 1, 3), { dev: 1, ino: 2 }), 'troca de inode invalida ownership');
  const checkUnknownThrowable = async (value, label, reads = null) => {
    const closed = [];
    let valid = false;
    try {
      const caught = await runWithCleanup(() => { throw value; }, () => closeResources(
        { close: async () => { closed.push('context'); } }, { close: async () => { closed.push('browser'); } },
      ));
      const before = reads ? { ...reads } : null;
      const encoded = JSON.parse(terminalFailureJSON(caught, { written: false, reason: 'fixture_cpu_sem_io' }, caught.exitCode));
      const description = encoded.primary;
      valid = caught.hasPrimaryError && Object.is(caught.primaryError, value) && caught.exitCode === 2
        && caught.hasCleanupFailure === false && JSON.stringify(closed) === JSON.stringify(['context', 'browser'])
        && encoded.hasPrimaryError === true && encoded.exitCode === 2 && Number.isFinite(encoded.exitCode)
        && description && description.kind === 'infra' && typeof description.type === 'string'
        && (description.name === null || typeof description.name === 'string')
        && typeof description.message === 'string' && (description.stack === null || typeof description.stack === 'string')
        && (!reads || ['name', 'message', 'stack'].every((key) => reads[key] - before[key] === 1));
    } catch { valid = false; }
    check(valid, label);
  };
  const revoked = Proxy.revocable({}, {});
  revoked.revoke();
  await checkUnknownThrowable(revoked.proxy, 'Proxy revogado permanece infra2 com cleanup e terminal serializavel');
  await checkUnknownThrowable(new Proxy({}, { getPrototypeOf() { throw new Error('fixture getPrototypeOf'); } }),
    'getPrototypeOf lancador permanece infra2 com cleanup e terminal serializavel');
  for (const variant of ['cyclic', 'bigint']) {
    const reads = { name: 0, message: 0, stack: 0 };
    const value = {};
    value.self = value;
    for (const key of Object.keys(reads)) Object.defineProperty(value, key, { get() {
      reads[key]++;
      return reads[key] % 2 ? `fixture ${key}` : variant === 'cyclic' ? value : 42n;
    } });
    await checkUnknownThrowable(value, `getters alternantes ${variant}: uma leitura/campo e terminal primitivo`, reads);
  }
  if (failures.length) { console.error(JSON.stringify({ selftest: 'env', cases, failures })); process.exit(1); }
  console.log(JSON.stringify({ selftest: 'env', ok: true, cases }));
  process.exit(0);
}

let browser = null, context = null, closed = false, observedGpu = null, stage = 'setup';
let egoBrowser = null;
let receiptData = null;
const errors = [], failed = [], glbs = [];
const escortTrace = [], rushTrace = [], exposedTrace = [];
let escortStart = null, rushBefore = null, exposedBefore = null;
const boardingTrace = {};
const writeReceipt = (value) => {
  requireOwnedOut();
  writeFileSync(`${out}/receipt.json`, `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx' });
};
const writeFailureReceipt = (outcome) => {
  if (!outReservation) return { written: false, reason: 'out_not_reserved' };
  try {
    writeReceipt({
      generatedAt: new Date().toISOString(),
      failure: {
        ...describeFailure(outcome), stage, platform: process.platform,
        actualGPU: observedGpu, testExecuted: false, exitCode: outcome.exitCode,
      },
      escortStart, escortTrace, rushBefore, rushTrace, exposedBefore, exposedTrace, boardingTrace, errors, failed,
    });
    return { written: true };
  } catch (error) { return { written: false, error: describeThrowable(error) }; }
};
const cleanup = async () => {
  if (closed) return;
  try {
    if (egoBrowser) await egoBrowser.close();
    else await closeResources(context, browser);
  } finally { closed = true; }
};
const primary = async () => {
  reserveOut();
  if (!supportedPlatform(process.platform)) {
    throw new EnvironmentUnavailable(`stage=platform platform=${process.platform} reason=platform_not_supported`);
  }
  stage = 'browser';
  let page;
  if (ego) {
    if (!globalThis.operacaoEgo) throw new EnvironmentUnavailable('Execute o portão Operação com o launcher oficial');
    egoBrowser = await abrirOperacaoEgo(globalThis.operacaoEgo, { base, errors, failed, glbs });
    page = egoBrowser.page;
  } else {
    const { chromium } = await import('playwright');
    browser = await chromium.launch(process.platform === 'linux'
      ? { channel: 'chromium', headless: true, args: ['--mute-audio', '--enable-gpu', '--use-angle=vulkan'] }
      : { channel: 'chrome', headless: true, args: ['--mute-audio'] });
    context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    page = await context.newPage();
    await page.route(/\.astro\/eval-vite|dev-toolbar/, (route) => route.fulfill({
      contentType: 'text/javascript',
      body: 'export default {};',
    }));
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400) failed.push([response.status(), response.url()]);
      if (response.status() === 200 && response.url().includes('.glb')) glbs.push(response.url());
    });
  }

const views = [
  { id: '01-terminal', camera: [-24, 5.8, -50], target: [-3, 1.4, -27], description: 'fachada, portal, balcões e assentos do terminal sem trilha no chão' },
  { id: '02-seguranca', camera: [0, 1.8, -24], target: [0, 1.35, 3], description: 'scanners Mint, guaritas e coberturas do controle de acesso' },
  { id: '03-hangar', camera: [-10, 4.2, 17], target: [4, 2.2, 39], description: 'equipamentos de manutenção, carga e eixo protegido do hangar' },
  { id: '04-apron', camera: [27, 5.2, 61], target: [0, 2.2, 55], description: 'avião nivelado, balizamento, escada e equipamentos detalhados do pátio' },
];

  if (process.platform === 'linux' && browser) {
    stage = 'profile';
    const evidence = await linuxGpuEvidence(browser, page);
    const profile = classifyGpuEnvironment('linux', evidence.gpu, evidence.webgl2, evidence.acceleration, evidence.device);
    if (!profile.ok) throw new EnvironmentUnavailable(`stage=${profile.stage} reason=${profile.reason} evidence=${JSON.stringify(evidence)}`);
  }

  await page.addInitScript(() => {
    localStorage.setItem('awpbr_settings', JSON.stringify({ quality: 'med', allyBots: 3, enemyBots: 4, bots: 4, vol: 0, speech: false }));
  });
  stage = 'page';
  // Zero Um escolhido vira o próprio VIP (operacao-flavio-vip-jogador-check); este cenário
  // mede o VIP bot autônomo, então o jogador entra no B com outro personagem.
  await page.goto(`${base}/?debug=1&auto=B,deputado&map=operacao_flavio&perfilauto=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__game?.state === 'live', null, { timeout: 180000 });
  await page.waitForTimeout(3200);
  await page.addStyleTag({ content: '#crash-overlay,astro-dev-toolbar{display:none!important}' });

  const runtime = await page.evaluate((processPlatformLinux) => {
    const g = window.__game;
    const vip = g.bots.find((bot) => bot._objectiveNpc === 'flavio');
    const gl = g.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const mintNames = [
      'terminal_fachada', 'terminal_portal', 'balcao_recepcao', 'assentos_aeroporto',
      'scanner_bagagem', 'carro_servico', 'energia_solo', 'torre_iluminacao',
      'barreiras_aeroporto', 'estacao_manutencao', 'containers_carga', 'jardineira',
    ];
    const pointBlocked = (x, z, inflate = 0.46) => g.world.colliders.some((c) => (
      x > c.minX - inflate && x < c.maxX + inflate
      && z > c.minZ - inflate && z < c.maxZ + inflate
      && c.minY < 1.8 && c.maxY > 0.1
    ));
    const blockedRouteSamples = [];
    for (let i = 0; i < g.world.escortPath.length - 1; i++) {
      const a = g.world.escortPath[i], b = g.world.escortPath[i + 1];
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.15);
      for (let step = 0; step <= steps; step++) {
        const t = step / steps;
        if (pointBlocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) {
          blockedRouteSamples.push(i);
          break;
        }
      }
    }
    const weapon = g.player.weapon;
    const visibility = g._vmVisibility || {};
    const authoredEntry = g.vm.authored?.entry?.(weapon);
    return {
      map: g._mapId,
      mode: g.world.mode,
      ctf: g.ctf,
      state: g.state,
      objective: !!g.objective,
      checkpoints: g.world.escortPath?.length || 0,
      vip: vip ? { char: vip.def?.id, name: vip.name, weapon: vip.weapon, primary: vip.primary, secondary: vip.secondary, meshWeapon: vip._meshWeapon, team: vip.team } : null,
      plane: g.world.objectivePlane ? {
        clearance: g.world.objectivePlane.userData.groundClearance,
        groundY: g.world.objectivePlane.userData.groundY,
        height: g.world.objectivePlane.userData.placedHeight,
      } : null,
      signs: g.world.root.children.filter((object) => object.name.startsWith('placa-')).map((object) => object.name),
      mintProps: mintNames.filter((name) => g.world.root.getObjectByName(name)),
      mintPropInstances: g.world.root.children.filter((object) => mintNames.includes(object.name)).length,
      routeMeshCount: g.world.root.children.filter((object) => object.name === 'rota-operacao-flavio').length,
      checkpointRings: (() => { let n = 0; g.scene.traverse((o) => { if (o.name === 'marca-checkpoint-escolta') n++; }); return n; })(),
      // Escada subível (piso no pé e no topo, sem caixa sólida), zona de embarque automático e anel do avião.
      stairs: (() => {
        const [pe, topo] = g.world.escortPath.slice(-2), zona = g.world.escortBoardingZone;
        return { pe: g.world.groundHeightAt(pe.x, pe.z), topo: g.world.groundHeightAt(topo.x, topo.z), solida: g.world.colliders.some((c) => c.id === 'escada_embarque'),
          zona: zona ? { pe: zona.pe.x === pe.x && zona.pe.z === pe.z, raio: zona.raio } : null, anel: g.world.aircraftRing?.length || 0 };
      })(),
      // Seta ▼ da placa: ponta opaca no centro da base do canvas, cantos vazios e base larga acima.
      boardingLabel: (() => {
        const placa = g.world.root.getObjectByName('placa-embarque-flavio');
        const img = placa?.material?.map?.image;
        if (!img?.getContext) return null;
        const ctx = img.getContext('2d'), w = img.width, h = img.height;
        const alfa = (x, y) => ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data[3];
        return {
          visible: placa.visible, occluder: g.world.occluders.includes(placa), center: [placa.center.x, placa.center.y],
          position: placa.position.toArray(), tipOpaque: alfa(w / 2, h - 6) > 200,
          tipCornersClear: alfa(w * 0.2, h - 6) === 0 && alfa(w * 0.8, h - 6) === 0,
          baseWide: alfa(w * 0.36, h * 0.66) > 200 && alfa(w * 0.64, h * 0.66) > 200,
        };
      })(),
      vm: {
        mode: g.camView,
        root: Boolean(g.vm.root?.visible),
        authored: Boolean(visibility.authored),
        fallback: Boolean(visibility.fallback),
        legacyVisible: Boolean(g.vm.models?.[weapon]?.visible),
        authoredVisible: Boolean(authoredEntry?.mount?.visible),
      },
      nodes: g.world.waypoints.nodes.length,
      colliders: g.world.colliders.length,
      occluders: g.world.occluders.length,
      blockedCheckpoints: (g.world.escortPath || []).flatMap((point, index) => (
        pointBlocked(point.x, point.z) ? [index] : []
      )),
      blockedRouteSamples: [...new Set(blockedRouteSamples)],
      disconnectedRouteSegments: (g.world.escortPath || []).slice(1).flatMap((point, index) => {
        const from = g.world.nearestWaypoint(g.world.escortPath[index].x, g.world.escortPath[index].z);
        const to = g.world.nearestWaypoint(point.x, point.z);
        return from !== to && g.world.findPath(from, to).length <= 1 ? [index] : [];
      }),
      gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (processPlatformLinux ? null : g.renderer.__csWebgl),
      webgl2: g.renderer.capabilities.isWebGL2,
      modeLabel: document.getElementById('map-mode')?.textContent,
      objectiveLabel: document.getElementById('escort-objective')?.textContent,
    };
  }, process.platform === 'linux');
  stage = 'profile';
  observedGpu = runtime.gpu ?? null;
  const evidence = process.platform === 'linux' && browser ? await linuxGpuEvidence(browser, page) : null;
  const profile = classifyGpuEnvironment(process.platform, runtime.gpu, runtime.webgl2, evidence?.acceleration, evidence?.device);
  if (evidence && (!evidence.webgl2 || evidence.gpu !== runtime.gpu)) throw new EnvironmentUnavailable(`stage=gpu reason=page_evidence_mismatch evidence=${JSON.stringify(evidence)}`);
  if (!profile.ok) {
    throw new EnvironmentUnavailable(`stage=${profile.stage} platform=${process.platform} reason=${profile.reason} evidence=${JSON.stringify(evidence)}: ambiente fora do perfil suportado, nao e falha do mapa`);
  }
  runtime.gpuEvidence = evidence;
  stage = 'feature';
  assert.equal(runtime.map, 'operacao_flavio');
  assert.equal(runtime.mode, 'escort');
  assert.equal(runtime.ctf, false);
  assert.equal(runtime.objective, true);
  assert.equal(runtime.checkpoints, 14);
  assert.ok(runtime.stairs.pe === 0 && runtime.stairs.topo > 1.4 && !runtime.stairs.solida, `escada não subível: ${JSON.stringify(runtime.stairs)}`);
  assert.ok(runtime.stairs.zona?.pe && runtime.stairs.zona.raio >= 0.75 && runtime.stairs.anel >= 8, `zona de embarque/anel do avião ausentes: ${JSON.stringify(runtime.stairs)}`);
  assert.deepEqual(runtime.vip && {
    char: runtime.vip.char,
    weapon: runtime.vip.weapon,
    primary: runtime.vip.primary,
    secondary: runtime.vip.secondary,
    meshWeapon: runtime.vip.meshWeapon,
    team: runtime.vip.team,
  }, { char: 'senador', weapon: 'pistol', primary: null, secondary: 'pistol', meshWeapon: 'pistol', team: 'B' });
  assert.ok(Math.abs(runtime.plane?.clearance || 0) <= 0.01, `avião fora do solo: ${runtime.plane?.clearance}`);
  assert.ok(runtime.plane?.groundY >= 0.07, `avião sem folga do pátio: ${runtime.plane?.groundY}`);
  assert.ok(runtime.plane?.height > 1, `altura inválida do avião: ${runtime.plane?.height}`);
  assert.deepEqual(runtime.signs.sort(), ['placa-embarque', 'placa-embarque-flavio', 'placa-hangar', 'placa-rota-patio']);
  assert.equal(runtime.checkpointRings, 0, 'anéis de checkpoint voltaram ao piso');
  const placa = runtime.boardingLabel;
  assert.ok(placa?.visible && !placa.occluder && placa.center[1] === 0, `placa de embarque ausente ou sólida: ${JSON.stringify(placa)}`);
  assert.ok(placa.tipOpaque && placa.tipCornersClear && placa.baseWide, `seta da placa não aponta para baixo: ${JSON.stringify(placa)}`);
  assert.equal(runtime.mintProps.length, 12);
  assert.ok(runtime.mintPropInstances >= 37, `poucos props detalhados no mapa: ${runtime.mintPropInstances}`);
  assert.equal(runtime.routeMeshCount, 0, 'a trilha amarela da escolta continua desenhada no chão');
  assert.equal(runtime.vm.mode, 'first');
  assert.ok(runtime.vm.root && (runtime.vm.legacyVisible || runtime.vm.authoredVisible),
    `arma de primeira pessoa invisível: ${JSON.stringify(runtime.vm)}`);
  assert.ok(runtime.nodes >= 500);
  assert.ok(runtime.colliders >= 50);
  assert.ok(runtime.occluders >= 50);
  assert.deepEqual(runtime.blockedCheckpoints, [], `checkpoints dentro de colisores: ${runtime.blockedCheckpoints.join(', ')}`);
  assert.deepEqual(runtime.blockedRouteSamples, [], `rota física atravessa colisores: ${runtime.blockedRouteSamples.join(', ')}`);
  assert.deepEqual(runtime.disconnectedRouteSegments, [], `trechos sem navegação: ${runtime.disconnectedRouteSegments.join(', ')}`);
  assert.match(runtime.objectiveLabel || '', /OPERAÇÃO FLÁVIO/);
  for (const file of [
    'aviao_executivo.glb', 'trator_bagagem.glb', 'carrinho_ferramentas.glb', 'arco_seguranca.glb', 'escada_embarque.glb',
    'terminal_fachada.glb', 'terminal_portal.glb', 'balcao_recepcao.glb', 'assentos_aeroporto.glb',
    'scanner_bagagem.glb', 'carro_servico.glb', 'energia_solo.glb', 'torre_iluminacao.glb',
    'barreiras_aeroporto.glb', 'estacao_manutencao.glb', 'containers_carga.glb', 'jardineira.glb', 'senador.glb',
    // Laterais (playtest 08/11): ônibus do acervo comum e caixote derivado da operação.
    'props/bus.glb', 'caixote_carga.glb',
  ]) {
    assert.ok(glbs.some((url) => url.includes(file)), `${file} não carregou por HTTP 200`);
  }
  // Em render lento o loop descarta tempo real acima do teto; meça cada janela no relógio do jogo.
  const waitForSim = (target) => page.waitForFunction(
    (t) => window.__game?.time >= t, target, { timeout: 12000 },
  );
  escortStart = await page.evaluate(() => {
    const g = window.__game;
    g.player.pos.set(-40, g.world.groundHeightAt(-40, -55), -55);
    let side = -1;
    for (const bot of g.bots) {
      if (bot.team !== 'E') continue;
      bot.pos.set(40 * side, g.world.groundHeightAt(40 * side, 54), 54);
      bot.target = null;
      bot.path = null;
      side *= -1;
    }
    return { simTime: g.time, wallMs: performance.now() };
  });

  for (let second = 0; second < 8; second++) {
    await waitForSim(escortStart.simTime + second + 1);
    escortTrace.push(await page.evaluate(() => {
      const g = window.__game;
      const vip = g.objective.vip;
      const guardDistances = g.bots
        .filter((bot) => bot !== vip && bot.team === 'B' && bot.alive)
        .map((bot) => Math.hypot(bot.pos.x - vip.pos.x, bot.pos.z - vip.pos.z))
        .sort((a, b) => a - b);
      const overlaps = g.world.colliders.filter((c) => (
        vip.pos.x > c.minX - 0.46 && vip.pos.x < c.maxX + 0.46
        && vip.pos.z > c.minZ - 0.46 && vip.pos.z < c.maxZ + 0.46
        && c.minY < 1.8 && c.maxY > 0.1
      )).length;
      return {
        simTime: g.time, wallMs: performance.now(),
        paused: g.paused, state: g.state, visibility: document.visibilityState,
        x: vip.pos.x, z: vip.pos.z,
        checkpoint: g.objective.state.checkpoint,
        escortCount: g.objective.state.escortCount,
        guardDistances,
        overlaps,
        weapon: vip.weapon,
        meshWeapon: vip._meshWeapon,
      };
    }));
  }
  const firstEscort = escortTrace[0], lastEscort = escortTrace.at(-1);
  assert.ok(Math.hypot(lastEscort.x - firstEscort.x, lastEscort.z - firstEscort.z) > 7, 'Flávio não avançou com escolta autônoma');
  assert.ok(lastEscort.checkpoint > firstEscort.checkpoint, 'Flávio não alcançou o próximo checkpoint');
  assert.ok(escortTrace.every((sample) => sample.escortCount >= 2
    && sample.guardDistances.filter((distance) => distance <= 6.1).length >= 2),
  `bots abandonaram a formação protetora: ${JSON.stringify(escortTrace)}`);
  assert.ok(escortTrace.every((sample) => sample.overlaps === 0),
    `Flávio atravessou um colisor: ${JSON.stringify(escortTrace)}`);
  assert.ok(escortTrace.every((sample) => sample.weapon === 'pistol' && sample.meshWeapon === 'pistol'), 'Flávio manteve a pistola visível durante a escolta');

  // Playtest 06/11: com 2+ guardas colados a ameaça vista a 8 m NÃO para o comboio (rush);
  // Flávio só se abriga exposto (atacante no raio de contestação ou escolta curta).
  const ameacaEm = (dx, dz) => page.evaluate(({ dx, dz }) => {
    const g = window.__game;
    const vip = g.objective.vip;
    const threat = g.bots.find((bot) => bot.team === 'E');
    // O timer de mira não congela a navegação de objetivo; use corpos sem input local.
    for (const bot of g.bots) if (bot.team === 'E') {
      if (!g.online && !bot._netInput) bot._remote = true;
      else throw new Error('A ameaça roteirizada exige corpos offline sem input');
    }
    threat.alive = true; threat.hp = 1000; threat.protUntil = Infinity;
    const x = vip.pos.x + dx, z = vip.pos.z + dz;
    threat.pos.set(x, g.world.groundHeightAt(x, z), z);
    threat.nextShotAt = Infinity; threat.reloadUntil = Infinity;
    for (const bot of g.bots) if (bot.team === 'E' && bot !== threat) bot.pos.set(38, 0, 54);
    return { simTime:g.time, checkpoint: g.objective.state.checkpoint, x: vip.pos.x, z: vip.pos.z, threat: { x: threat.pos.x, z: threat.pos.z } };
  }, { dx, dz });
  const amostraEscolta = () => page.evaluate(() => {
    const g = window.__game;
    const vip = g.objective.vip;
    return {
      simTime:g.time, wallMs:performance.now(),
      coverTarget:g.objective._vipAbrigo, routeIndex:g.objective._vipRoute?.index ?? null,
      stuckFor:g.objective._vipStuckFor ?? 0,
      checkpoint: g.objective.state.checkpoint,
      x: vip.pos.x, z: vip.pos.z,
      threatened: g.objective.state.threatened,
      contested: g.objective.state.contested,
      nearestEnemyM: Math.min(...g.bots.filter(bot => bot.alive && bot.team === 'E')
        .map(bot => Math.hypot(bot.pos.x - vip.pos.x, bot.pos.z - vip.pos.z))),
      inCover: g.objective.state.inCover,
      crouched: Boolean(vip.mesh?.ctrl?.crouch),
      hud: document.getElementById('escort-objective')?.textContent || '',
      guardsInside: g.bots.filter((bot) => bot !== vip && bot.team === 'B' && bot.alive
        && Math.hypot(bot.pos.x - vip.pos.x, bot.pos.z - vip.pos.z) <= 6.1).length,
    };
  });
  const fixarAmeaca = (dx, dz) => page.evaluate(({ dx, dz }) => {
    const g = window.__game, threat = g.bots.find((bot) => bot.team === 'E');
    const vip = g.objective.vip;
    const x = vip.pos.x + dx, z = vip.pos.z + dz;
    threat.pos.set(x, g.world.groundHeightAt(x, z), z);
  }, { dx, dz });

  // Sustenta a ameaça lateral a 8 m sem deixar que a rota a leve para a contestação.
  rushBefore = await ameacaEm(8, 0);
  for (let slice = 0; slice < 8; slice++) {
    await fixarAmeaca(8, 0);
    await waitForSim(rushBefore.simTime + slice + 1);
    rushTrace.push(await amostraEscolta());
  }
  const rushAfter = rushTrace.at(-1);
  assert.ok(rushTrace.every(sample => !sample.contested && sample.nearestEnemyM > 4),
    `ameaça lateral entrou na contestação: ${JSON.stringify(rushTrace)}`);
  assert.ok(rushTrace.some((sample) => sample.threatened), `ameaça a 8 m não foi vista: ${JSON.stringify(rushTrace)}`);
  assert.ok(Math.hypot(rushAfter.x - rushBefore.x, rushAfter.z - rushBefore.z) > 3,
    `Flávio parou sob ameaça vista mesmo escoltado (rush): ${JSON.stringify({ rushBefore, rushTrace })}`);
  assert.ok(rushTrace.every((sample) => sample.guardsInside >= 2), `guardas largaram Flávio no rush: ${JSON.stringify(rushTrace)}`);
  assert.ok(rushTrace.every((sample) => !/ESCOLT|COBERTURA|CONTESTAD/.test(sample.hud)),
    `HUD entrega a tática da escolta: ${JSON.stringify(rushTrace.map((sample) => sample.hud))}`);

  // Ameaça lateral a 3 m: o VIP entra em contestação sem fugir além da memória de exposição antes do abrigo.
  exposedBefore = await ameacaEm(3, 0);
  await waitForSim(exposedBefore.simTime + 0.05);
  exposedTrace.push(await amostraEscolta());
  for (let slice = 0; slice < 10; slice++) {
    await waitForSim(exposedBefore.simTime + (slice + 1) * 0.5);
    exposedTrace.push(await amostraEscolta());
  }
  assert.ok(exposedTrace[0].contested && exposedTrace.every(sample => sample.nearestEnemyM < 10),
    `ameaça de exposição escapou da janela: ${JSON.stringify(exposedTrace)}`);
  assert.ok(exposedTrace.some((sample) => sample.threatened && sample.inCover && sample.crouched),
    `Flávio exposto não buscou cobertura: ${JSON.stringify({ exposedBefore, exposedTrace })}`);
  assert.ok(exposedTrace.every((sample) => sample.checkpoint === exposedBefore.checkpoint),
    `Flávio exposto seguiu a rota em vez de se abrigar: ${JSON.stringify({ exposedBefore, exposedTrace })}`);
  assert.ok(exposedTrace.some((sample) => sample.guardsInside >= 2), `guardas não protegeram Flávio exposto: ${JSON.stringify(exposedTrace)}`);
  await page.evaluate(() => {
    const g = window.__game;
    for (const bot of g.bots) if (bot.team === 'E') {
      bot._remote = false;
      bot.think = 0;
      bot.protUntil = 0; bot.hp = 100; bot.pos.set(bot.pos.x < 0 ? -38 : 38, 0, 54);
      bot.target = null; bot.path = null;
    }
  });

  for (const view of views) {
    await page.evaluate(({ camera, target }) => {
      const g = window.__game;
      g.paused = true;
      g.camera.position.set(...camera);
      g.camera.lookAt(...target);
      g.renderer.render(g.scene, g.camera);
    }, view);
    requireOwnedOut();
    await page.screenshot({ path: `${out}/${view.id}.png` });
  }

  await page.evaluate(() => {
    const g = window.__game;
    g.paused = false;
    g.state = 'live';
    g.objective.vip.hp = 0;
    g.objective.vip.alive = false;
  });
  await page.waitForTimeout(1000);
  const death = await page.evaluate(() => {
    const g = window.__game;
    return {
      state: g.state,
      winner: g.objective?.cinematic?.winner,
      announced: g.objective?.deathAnnounced,
      result: g._resultado,
      hud: document.getElementById('escort-objective')?.textContent || '',
    };
  });
  assert.equal(death.state, 'roundEnd');
  assert.equal(death.winner, 'E');
  assert.equal(death.announced, true);
  assert.equal(death.result?.titulo, 'FLÁVIO FOI MORTO');
  assert.match(death.result?.sub || '', /escolta fracassou/i);
  assert.match(death.hud, /FLÁVIO FOI MORTO · ESCOLTA FRACASSOU/);
  requireOwnedOut();
  await page.screenshot({ path: `${out}/05-morte-flavio.png` });

  await page.evaluate(() => {
    const g = window.__game;
    g._startRound();
    g.state = 'live';
    g.paused = false;
    g._endRound('B');
  });
  const sampleBoardingPlane = () => page.evaluate(() => {
    const g = window.__game;
    const cinematic = g.objective?.cinematic;
    const owner = cinematic?.owner || g.objective;
    const boarding = owner?._boarding;
    const session = owner?._boardingSession;
    const boardPlane = cinematic && boarding?.session && boarding.stage?.visible && session === cinematic && boarding.plane
      ? boarding.plane
      : g.world.objectivePlane;
    boardPlane.updateWorldMatrix(true, false);
    return {
      active: !!cinematic,
      winner: cinematic?.winner,
      duration: g.stateUntil - cinematic?.startedAt,
      result: g._resultado,
      hud: g.objective?.hud?.textContent || '',
      elapsed: owner?._elapsedCinematic(),
      planeZ: boardPlane.getWorldPosition(boardPlane.position.clone()).z,
      activeIsBoardingPlane: boardPlane === boarding?.plane,
      labelVisible: g.world.root.getObjectByName('placa-embarque-flavio')?.visible,
    };
  });
  const waitForElapsed = (target) => page.waitForFunction((t) => {
    const owner = window.__game?.objective?.cinematic?.owner || window.__game?.objective;
    const elapsed = owner?._elapsedCinematic();
    return !!owner?.cinematic && Number.isFinite(elapsed) && elapsed >= t && elapsed < 9;
  }, target, { timeout: 9000 });
  await waitForElapsed(1.0);
  const preDoorA = await sampleBoardingPlane();
  boardingTrace.preDoorA = preDoorA;
  await waitForElapsed(6.1);
  const preDoorB = await sampleBoardingPlane();
  boardingTrace.preDoorB = preDoorB;
  requireOwnedOut();
  await page.screenshot({ path: `${out}/06-cinematica-vitoria-porta.png` });
  await waitForElapsed(7.4);
  const taxi = await sampleBoardingPlane();
  boardingTrace.taxi = taxi;
  requireOwnedOut();
  await page.screenshot({ path: `${out}/06-cinematica-vitoria.png` });
  assert.ok(preDoorA.planeZ === 55 && preDoorB.planeZ === 55, `FB_PRE_DOOR avião de embarque deve permanecer em z=55 antes da porta (A ${preDoorA.planeZ}, B ${preDoorB.planeZ})`);
  assert.equal(preDoorA.planeZ, preDoorB.planeZ, `avião de embarque deve ficar imóvel antes do fechamento da porta (${preDoorA.planeZ} vs ${preDoorB.planeZ})`);
  assert.ok(taxi.planeZ > 55, `FB_TAXI_ADVANCE avião deve avançar além de z=55 após o início do táxi em 6.8s (z ${taxi.planeZ})`);
  // A captura pelo compositor pode terminar depois do fim da cinemática; o táxi já foi observado vivo.
  const cinematic = { ...taxi, samples: boardingTrace };
  assert.equal(cinematic.active, true);
  assert.equal(cinematic.winner, 'B');
  assert.ok(cinematic.duration >= 8.9, `FB_DURATION duração da cinemática deve ser >= 8.9 (dur ${cinematic.duration})`);
  assert.ok(cinematic.planeZ > 55);
  assert.equal(cinematic.result?.titulo, 'FLÁVIO FUGIU PROS EUA');
  assert.equal(cinematic.hud, 'FLÁVIO FUGIU PROS EUA');
  // A placa fica no mundo; com o palco da cinemática no ar ela some para não boiar sobre o táxi.
  assert.ok(!preDoorB.activeIsBoardingPlane || preDoorB.labelVisible === false, `FB_LABEL_HIDDEN placa visível durante o embarque: ${JSON.stringify(preDoorB)}`);

  receiptData = {
    generatedAt: new Date().toISOString(), base, runtime, escortTrace,
    rushBefore, rushTrace, exposedBefore, exposedTrace, death, cinematic, views, errors, failed, glbs,
  };
};
// Eventos finais e recibo terminal somente depois das duas tentativas de close.
let outcome = await runWithCleanup(primary, cleanup, () => verifyBrowserEvents(errors, failed));
if (!outcome.hasPrimaryError && !outcome.hasCleanupFailure) {
  try {
    if (!receiptData) throw new Error('stage=receipt reason=missing_collected_data');
    writeReceipt(receiptData);
    console.log(JSON.stringify(receiptData, null, 2));
  } catch (error) {
    outcome = { ...outcome, hasPrimaryError: true, primaryError: error, exitCode: exitCodeFor(error) };
  }
}
if (outcome.hasPrimaryError || outcome.hasCleanupFailure) {
  const receipt = writeFailureReceipt(outcome);
  const exitCode = receipt.error ? 2 : outcome.exitCode;
  console.error(terminalFailureJSON(outcome, receipt, exitCode));
  process.exit(exitCode);
}
