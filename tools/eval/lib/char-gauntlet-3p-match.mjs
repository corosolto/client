import { setupScene } from './char-gauntlet-3p-scene.mjs';

export async function collectMatch(browser, base, input, sha, renderer) {
  const { id, weapon, kit } = input;
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  try {
    const page = await context.newPage();
    await page.route(/\/api\/passe(?:\?|$)/, route => route.fulfill({ json: {
      season: 'sessao-da-treta-s1', authenticated: true, xp: 0, level: 2,
      claimed: [], claimable: [], daily: [], weekly: [],
      unlocked: { characters: [id], weapon_skins: [] }, invites: { count: 0, cap: 0, xp: 0 },
    } }));
    await page.addInitScript(() => {
      window.__passePronto = import('/js/passe.js').then(m => m.carregarPasse()).catch(() => null);
    });
    const url = new URL('/', base);
    url.search = new URLSearchParams({ debug: '1', auto: 'E,' + id, map: 'piscina_treta', perfilauto: '0',
      ...(kit ? { colete: '100', capacete: '1' } : {}) });
    if (input.mutant === 'old-stance') url.searchParams.set('postura3p', '0');
    await page.goto(url.href, { timeout: 120000, waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__game?.state === 'live', null, { timeout: 150000 });
    const served = await page.evaluate(async (weapon) => {
      const { preloadWeapons } = await import('/js/weapons.js');
      await preloadWeapons([weapon]);
      const game = window.__game, gl = game.renderer.getContext();
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      game.player.pos.set(13, 0, 0);
      game.player.vel.set(0, 0, 0);
      game.player.protUntil = 1e9;
      game.setCamView('third');
      game._switchWeapon(weapon);
      setInterval(() => {
        for (const smoke of game._smokes || []) game.scene.remove(smoke.group);
        if (game._smokes) game._smokes.length = 0;
        if (game._cegoJ) game._limparCegueira();
      }, 100);
      return { sha: window.__CS_BUILD?.sha, renderer: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL) };
    }, weapon);
    if (served.sha !== sha || served.renderer !== renderer) throw Error('partida com SHA ou renderer divergente');
    await page.getByText('OK', { exact: true }).click({ timeout: 1500 }).catch(() => {});
    await page.evaluate(setupScene, { visual: false, requireGpu: false, remote: false });
    await page.waitForFunction(({ weapon, kit }) => {
      const game = window.__game, actor = game.playerTP;
      return game.player.weapon === weapon && actor?.ctrl?.weaponId === weapon
        && (!kit || ['colete-mint', 'capacete-mint'].every(name => actor.ctrl.model.getObjectByName(name)?.visible));
    }, { weapon, kit }, { timeout: 20000 });
    const stills = {};
    for (const [view, yaw] of [['rear', 0], ['side', Math.PI / 2], ['front', Math.PI]]) {
      await page.evaluate(yaw => {
        window.__game._tpOrbitYaw = yaw;
        window.__game._tpOrbitPitch = 0;
      }, yaw);
      await page.waitForTimeout(500);
      await page.evaluate(input => window.charGauntlet3pSampleMatch(input), input);
      stills[view] = (await page.screenshot()).toString('base64');
    }
    const result = await page.evaluate(input => window.charGauntlet3pSampleMatch(input), input);
    return { ...result, metrics: [result.metrics], stills, frames: [], review: [] };
  } finally {
    await context.close();
  }
}
