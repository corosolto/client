/* HU4: telas reais recarregam no servidor estático, sem fallback para o site.
   HU5: revanche, outro mapa e lobby funcionam depois do resultado. --foto=<pasta> guarda a prova. */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { jogoEstatico } from './lib/jogo-estatico.mjs';
import { provaMutantes } from './lib/prova-mutantes.mjs';

provaMutantes(import.meta.url, { 'login-css': /^✗ HU4 .*somente o jogo/, 'sem-ajustes': /^✗ HU6 / });

const arg = (k) => process.argv.find((s) => s.startsWith(`--${k}=`))?.slice(k.length + 3);
const pasta = arg('foto');
const mutante = arg('mutante');
if (mutante && !['login-css', 'sem-ajustes'].includes(mutante)) throw new Error(`mutante desconhecido: ${mutante}`);
if (pasta) mkdirSync(pasta, { recursive: true });
const navegador = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined, args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const erros = [], falhas = [], capturas = [], pedidos = [], arquivosAusentes = {};
const cobra = async (id, fn) => { try { await fn(); console.log(`✓ ${id}`); } catch (e) { falhas.push(id); console.error(`✗ ${id}: ${e.message}`); } };
const foto = async (p, nome) => { if (pasta) { const caminho = `${pasta}/${nome}.png`; await p.screenshot({ path: caminho }); capturas.push(caminho); } };
async function contexto() {
  const c = await navegador.newContext({ viewport: { width: 1200, height: 800 } });
  await c.addInitScript(() => {
    localStorage.setItem('cs_lang', 'pt');
    localStorage.setItem('cs_aviso_software', 'ok');
    localStorage.setItem('cs-javaporcos-cidade-anuncio-v1', '1');
    localStorage.setItem('csbr-mode-ann-seen', '["operacao_flavio"]');
    document.addEventListener('DOMContentLoaded', () => document.querySelector('.hub-header')?.append(document.getElementById('hub-account-login')));
    localStorage.setItem('awpbr_settings', JSON.stringify({ map: 'piscina_treta', mapPinned: true, rounds: 1, bots: 1, allyBots: 0, enemyBots: 1, quality: 'low', vol: 0 }));
    localStorage.setItem('cs_privacy_v2', JSON.stringify({ version: 'corosolto-analytics-v2', analytics: false, updatedAt: new Date(0).toISOString() }));
  });
  return c;
}
const pronto = (p) => p.waitForFunction(() => window.__CS_MAIN_READY__ === true, null, { timeout: 90_000 });
async function entrar(p) {
  await pronto(p);
  if (await p.locator('#boot-splash').isVisible()) {
    await p.waitForFunction(() => !document.getElementById('splash-enter')?.classList.contains('hidden'), null, { timeout: 60_000 });
    await p.keyboard.press('Enter');
    await p.locator('#boot-splash').waitFor({ state: 'detached', timeout: 30_000 });
  }
  await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
}
try {
  for (const prefixo of mutante ? ['/'] : ['/', '/portal/pacote/']) {
    const servidor = await jogoEstatico({ prefixo, noLocal: true });
    const c = await contexto(), p = await c.newPage();
    await c.route('**/*', (rota) => {
      const url = new URL(rota.request().url());
      return /^https?:/.test(url.protocol) && url.origin !== new URL(servidor.base).origin ? rota.abort() : rota.continue();
    });
    const caminho = new URL(`${servidor.base}jogo/`).pathname;
    if (mutante) await p.route('**/js/tp/lobby.js', async (rota) => {
      const r = await rota.fetch(), antes = await r.text(), depois = mutante === 'login-css' ? antes.replace(" e.classList.add('hidden');", '')
        : antes.replace("{ id: 'ajustes', rotulo: 'AJUSTES', compacto: host.oferece('telas'), ir: () => $('hub-settings')?.click() },", '');
      assert.notEqual(antes, depois, `mutante ${mutante} não encaixa`);
      await rota.fulfill({ response: r, body: depois });
    });
    p.on('pageerror', (e) => erros.push(e.message));
    p.on('request', (r) => { const u = new URL(r.url()); if (/^https?:/.test(u.protocol) && (u.origin !== new URL(servidor.base).origin || u.pathname.startsWith('/api/'))) pedidos.push(u.href); });
    try {
      await p.goto(`${servidor.base}jogo/`, { waitUntil: 'domcontentloaded' });
      await entrar(p);
      await cobra(`HU4 ${prefixo} somente o jogo`, async () => {
        assert.deepEqual(await p.locator('.tp-lobby-abas [data-tp-aba]').evaluateAll((es) => es.map((e) => e.dataset.tpAba)), ['jogar']);
        for (const s of ['#hub-account-login', '#tp-lobby-amigos', '#tp-lobby-quests', '#tp-lobby-skins', '#tp-lobby-online-amigos']) assert.equal(await p.locator(s).isVisible(), false, s);
        await foto(p, `${prefixo === '/' ? 'raiz' : 'subpasta'}-lobby`);
      });
      if (mutante === 'login-css') continue;
      await cobra(`HU6 ${prefixo} ajustes no celular deitado`, async () => {
        await p.setViewportSize({ width: 844, height: 390 });
        await p.locator('#tp-lobby-mais').click();
        const ajustes = p.locator('[data-tp-mais="ajustes"]');
        assert.equal(await ajustes.isVisible(), true);
        await ajustes.click();
        await p.locator('#settings-panel').waitFor({ state: 'visible', timeout: 30_000 });
        await p.reload({ waitUntil: 'domcontentloaded' });
        await pronto(p);
        await p.locator('#settings-panel').waitFor({ state: 'visible', timeout: 30_000 });
        assert.equal(new URL(p.url()).pathname, caminho);
        await foto(p, `${prefixo === '/' ? 'raiz' : 'subpasta'}-ajustes-deitado`);
      });
      await p.setViewportSize({ width: 1200, height: 800 });
      if (mutante) continue;
      for (const secao of ['loja', 'ranking', 'comunidade', 'sobre', 'feedback', 'apoie']) await cobra(`HU4 ${prefixo} acesso indisponível ${secao}`, async () => {
        await p.goto(`${servidor.base}jogo/?secao=${secao}`);
        await entrar(p);
        assert.equal(await p.locator('#main-menu').getAttribute('data-hub-tab'), 'jogar');
        assert.equal(await p.locator('#hub-play').isVisible(), true);
        assert.equal(new URL(p.url()).pathname, caminho);
      });
      for (const [nome, botao, visivel] of [
        ['ajustes', '#hub-settings', '#settings-panel'],
        ['mapas', '.tp-lobby-partida', '#hub-map-modal'],
        ['personagens', '#hub-change-character', '#hub-roster-modal'],
      ]) await cobra(`HU4 ${prefixo} recarga ${nome}`, async () => {
        if (nome !== 'ajustes') { await p.goto(`${servidor.base}jogo/`); await entrar(p); }
        await p.locator(botao).click();
        await p.locator(visivel).waitFor({ state: 'visible', timeout: 60_000 });
        assert.equal(new URL(p.url()).pathname, caminho);
        await p.reload({ waitUntil: 'domcontentloaded' });
        await pronto(p);
        await p.locator(visivel).waitFor({ state: 'visible', timeout: 60_000 });
        assert.equal(new URL(p.url()).pathname, caminho);
        await foto(p, `${prefixo === '/' ? 'raiz' : 'subpasta'}-${nome}`);
      });
      for (const [janela, seletor] of [['perfil', '.pane-profile'], ['confirmar', '#hub-quick']]) await cobra(`HU4 ${prefixo} recarga ${janela}`, async () => {
        await p.goto(`${servidor.base}jogo/?secao=jogar&janela=${janela}`, { waitUntil: 'domcontentloaded' });
        await pronto(p);
        await p.locator(seletor).waitFor({ state: 'visible', timeout: 60_000 });
        await p.reload({ waitUntil: 'domcontentloaded' });
        await pronto(p);
        await p.locator(seletor).waitFor({ state: 'visible', timeout: 60_000 });
        assert.equal(new URL(p.url()).pathname, caminho);
      });
      for (const tipo of ['publico', 'privado']) await cobra(`HU4 ${prefixo} recarga multiplayer ${tipo}`, async () => {
        await p.goto(`${servidor.base}jogo/?secao=jogar&partida=multiplayer&servidor=${tipo}`, { waitUntil: 'domcontentloaded' });
        await pronto(p);
        await p.locator('#mp-panel').waitFor({ state: 'visible', timeout: 60_000 });
        await p.reload({ waitUntil: 'domcontentloaded' });
        await pronto(p);
        await p.locator('#mp-panel').waitFor({ state: 'visible', timeout: 60_000 });
        assert.equal(new URL(p.url()).pathname, caminho);
        assert.equal(await p.locator('#main-menu').getAttribute('data-hub-mp-tab'), tipo === 'privado' ? 'private' : 'public');
      });
      for (const acao of ['lobby', 'outro', 'jogar']) await cobra(`HU5 ${prefixo} resultado ${acao}`, async () => {
        await p.goto(`${servidor.base}jogo/?tela=vitoria&char=professor`);
        await pronto(p);
        await p.locator('.tp-res').waitFor({ state: 'visible', timeout: 60_000 });
        if (acao !== 'jogar') await p.evaluate(() => { const url = new URL(location.href); url.searchParams.set('sala', 'BR-7K3M'); history.replaceState(null, '', url); });
        await foto(p, `${prefixo === '/' ? 'raiz' : 'subpasta'}-resultado`);
        await p.locator(`.tp-res__${acao}`).click();
        if (acao === 'jogar') await p.waitForFunction(() => window.__game?.state === 'live', null, { timeout: 120_000 });
        else {
          await pronto(p);
          await p.locator(acao === 'outro' ? '#hub-map-modal' : '#main-menu').waitFor({ state: 'visible', timeout: 60_000 });
          assert.equal(new URL(p.url()).searchParams.has('tela'), false);
          assert.equal(new URL(p.url()).searchParams.has('sala'), false);
        }
        assert.equal(new URL(p.url()).pathname, caminho);
        if (acao === 'jogar') {
          await p.evaluate(() => window.__game.setPaused(true));
          await p.locator('#pause-menu').waitFor({ state: 'visible', timeout: 10_000 });
          assert.equal(await p.locator('#btn-pause-community').isVisible(), false);
        }
        await p.reload({ waitUntil: 'domcontentloaded' });
        await pronto(p);
      });
    } finally { arquivosAusentes[prefixo] = [...servidor.faltam].sort(); await c.close(); await servidor.fechar(); }
  }
  await cobra('HU4 nenhum erro de página ou pedido ao site', async () => { assert.deepEqual(erros, []); assert.deepEqual(pedidos, []); });
} catch (e) {
  falhas.push('HU4 execução'); console.error(`✗ HU4 execução: ${e.message}`);
} finally {
  await navegador.close();
  if (pasta) writeFileSync(`${pasta}/browser.json`, JSON.stringify({ falhas, erros, pedidos, capturas, arquivosAusentes }, null, 2));
}
process.exitCode = falhas.length ? 1 : 0;
