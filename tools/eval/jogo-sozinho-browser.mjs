/* JB1–JB4: o jogo abre sem o site, só com os arquivos de public/, e uma partida solo vai até o fim no Chrome.
     JB1 a página abre no menu, com as telas no lugar
     JB2 cliques de verdade levam do menu à partida; o jogador anda, a rodada acaba e o resultado aparece
     JB3 nenhum erro de página e nenhum arquivo do pacote que falte
     JB4 nada é pedido a outro endereço, fora o que PLATAFORMA declara, com o caminho
     JB5 sem uma tela, ou sem o main.js, aparece o aviso; "tentar de novo" abre o jogo
   Mutantes: --mutante=sem-hud (JB1) | main-antes-das-telas (JB1) | arquivo-que-falta (JB3) | chama-fora (JB4) |
             backend-fora-da-lista (JB4) | sem-aviso (JB5)
   Outros: --foto=<pasta>  --medida=<arquivo.json> (tudo que a partida baixou, com tamanho) */
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=');
const MUT = arg('mutante'), FOTO = arg('foto');
if (MUT && !['sem-hud', 'main-antes-das-telas', 'arquivo-que-falta', 'chama-fora', 'backend-fora-da-lista', 'sem-aviso'].includes(MUT)) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }
const PUBLICO = fileURLToPath(new URL('../../public/', import.meta.url));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.ico': 'image/x-icon' };

/* O que o main.js ainda pede à plataforma com o host vazio. A lista só encolhe, a cada PR do host. */
const BACKEND = 'csbrasil-backend-hupd3weo5q-rj.a.run.app';
const PLATAFORMA = new Set(['/api/social', '/api/map-plays', '/api/presence', '/api/online', '/api/passe', '/api/telemetry', '/api/perf', `${BACKEND}/api/acquisition`, `${BACKEND}/api/pick`, `${BACKEND}/api/match`]);
/* Áudio, armas privadas e decalques sem licença ficam fora do git, e os packs vêm da origem do Studio. */
const semOsDeFora = (caminhos) => {
  const doRepo = caminhos.filter((c) => !c.startsWith('/packs/'));
  const { stdout } = spawnSync('git', ['check-ignore', '--no-index', '--stdin'], { cwd: PUBLICO, input: doRepo.map((c) => `.${c}`).join('\n'), encoding: 'utf8' });
  const ignorados = new Set(stdout.split('\n').map((c) => c.slice(1)));
  return doRepo.filter((c) => !ignorados.has(c));
};

const baixados = new Map(), faltam = new Set(), api = new Set();
const servidor = createServer((pedido, resposta) => {
  const caminho = decodeURIComponent(new URL(pedido.url, 'http://x').pathname);
  const alvo = join(PUBLICO, normalize(caminho).replace(/^(\.\.[/\\])+/, ''), caminho.endsWith('/') ? 'index.html' : '');
  let tamanho = -1;
  try { const s = statSync(alvo); if (s.isFile() && alvo.startsWith(PUBLICO)) tamanho = s.size; } catch { /* não existe */ }
  if (tamanho < 0) {
    (caminho.startsWith('/api/') ? api : faltam).add(caminho);
    resposta.writeHead(404).end(); return;
  }
  baixados.set(alvo.slice(PUBLICO.length), tamanho);
  resposta.writeHead(200, { 'content-type': TIPOS[extname(alvo)] || 'application/octet-stream', 'content-length': tamanho });
  if (pedido.method === 'HEAD') resposta.end(); else createReadStream(alvo).pipe(resposta);
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${servidor.address().port}`;

const falhas = [];
const cobra = (id, ok, msg) => { if (!ok) falhas.push(id); console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${id} ${msg}`); };
let navegador;
try {
  navegador = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined,
    args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 853 } });
  /* Partida de uma rodada, um contra um: acaba logo, pelo mesmo caminho das outras. */
  await contexto.addInitScript(() => {
    localStorage.setItem('cs_lang', 'pt');
    if (!localStorage.getItem('awpbr_settings')) localStorage.setItem('awpbr_settings', JSON.stringify({ map: 'piscina_treta', mapPinned: true, rounds: 1, bots: 1, allyBots: 0, enemyBots: 1, quality: 'low', vol: 0 }));
  });
  const fora = new Set(), erros = [];
  await contexto.route('**/*', async (rota) => {
    const url = new URL(rota.request().url());
    if (url.protocol.startsWith('http') && url.origin !== base) { fora.add(url.host + url.pathname); return rota.abort(); }
    if (MUT === 'sem-hud' && url.pathname === '/jogo/telas/hud.html') return rota.fulfill({ status: 404, body: '' });
    if (MUT === 'main-antes-das-telas' && url.pathname === '/jogo/abre.js') return rota.fulfill({ contentType: 'text/javascript', body: "import('../js/main.js');" });
    if (MUT === 'arquivo-que-falta' && url.pathname === '/jogo/abre.js') { const r = await rota.fetch(); return rota.fulfill({ response: r, body: `fetch('js/nao-existe.js');\n${await r.text()}` }); }
    if (MUT === 'chama-fora' && url.pathname === '/jogo/abre.js') { const r = await rota.fetch(); return rota.fulfill({ response: r, body: `fetch('https://example.com/').catch(() => {});\n${await r.text()}` }); }
    if (MUT === 'backend-fora-da-lista' && url.pathname === '/jogo/abre.js') { const r = await rota.fetch(); return rota.fulfill({ response: r, body: `fetch('https://${BACKEND}/fora-da-lista').catch(() => {});\n${await r.text()}` }); }
    if (MUT === 'sem-aviso' && url.pathname === '/jogo/abre.js') { const r = await rota.fetch(); return rota.fulfill({ response: r, body: (await r.text()).replace('.catch(avisa)', '') }); }
    return rota.continue();
  });
  if (!MUT || MUT === 'sem-aviso') for (const [nome, alvo] of [['tela que falta', '/jogo/telas/hud.html'], ['main.js que falta', '/js/main.js']]) {
    const p = await contexto.newPage();
    await p.route(`${base}${alvo}`, (rota) => rota.fulfill({ status: 404, body: '' }), { times: 1 });
    await p.goto(`${base}/jogo/`, { waitUntil: 'domcontentloaded' });
    const avisou = await p.locator('#nao-abriu').waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false);
    if (FOTO) { mkdirSync(FOTO, { recursive: true }); await p.screenshot({ path: join(FOTO, `aviso-${alvo.split('/').pop()}.png`) }); }
    let voltou = false;
    if (avisou) {
      await p.locator('#nao-abriu a').click();
      voltou = await p.waitForFunction(() => window.__CS_MAIN_READY__ === true, null, { timeout: 60_000 }).then(() => true, () => false);
    }
    cobra('JB5', avisou && voltou && await p.locator('#nao-abriu').isHidden(), `${nome}: aviso ${avisou}, "tentar de novo" abriu ${voltou}`);
    await p.close();
  }
  if (MUT === 'sem-aviso') throw new Error('mutante só mede o aviso');
  faltam.clear();
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => erros.push(e.message.split('\n')[0]));
  const foto = async (nome) => { if (FOTO) { mkdirSync(FOTO, { recursive: true }); await pagina.screenshot({ path: join(FOTO, `${nome}.png`) }); } };

  await pagina.goto(`${base}/jogo/`, { waitUntil: 'domcontentloaded' });
  const abriu = await pagina.waitForFunction(() => window.__CS_MAIN_READY__ === true, null, { timeout: MUT ? 20_000 : 60_000 }).then(() => true, () => false);
  const sobrou = await pagina.locator('template[data-tela]').count();
  cobra('JB1', abriu && sobrou === 0, `menu aberto: ${abriu}; telas sem lugar: ${sobrou}${erros.length ? `; ${erros[0]}` : ''}`);
  if (abriu) {
    await pagina.waitForFunction(() => !document.getElementById('splash-enter').classList.contains('hidden'), null, { timeout: 40_000 });
    await foto('entrada');
    await pagina.keyboard.press('Enter');
    await pagina.locator('#boot-splash').waitFor({ state: 'detached', timeout: 40_000 });
    for (let i = 0; i < 8; i++) {   // anúncios de abertura: o jogador os fecha com Escape
      await pagina.waitForTimeout(500);
      if (await pagina.locator('dialog[open]').count()) await pagina.keyboard.press('Escape');
    }
    await foto('menu');
    const ate = new Map(baixados);
    if (!['arquivo-que-falta', 'chama-fora', 'backend-fora-da-lista'].includes(MUT)) {
      await pagina.locator('#btn-jogar').click();
      await pagina.waitForFunction(() => window.__game?.state === 'live', null, { timeout: 120_000 });
      const lugar = () => pagina.evaluate(() => ({ x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
      const antes = await lugar();
      await pagina.keyboard.down('KeyW'); await pagina.waitForTimeout(1500); await pagina.keyboard.up('KeyW');
      const depois = await lugar(), andou = Math.hypot(depois.x - antes.x, depois.z - antes.z);
      await foto('partida');
      await pagina.evaluate(() => { window.__game.timeLeft = 0; });   // só o relógio da rodada zera; o fim é o do jogo
      const acabou = await pagina.locator('#match-end').waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false);
      const titulo = (await pagina.locator('#match-title').textContent()).trim();
      await pagina.waitForTimeout(1200); await foto('fim');
      cobra('JB2', andou > 0.3 && acabou && /VITÓRIA|DERROTA|EMPATE/.test(titulo), `andou ${andou.toFixed(1)} m; resultado: ${acabou ? titulo : 'não apareceu'}`);
      if (arg('medida')) writeFileSync(arg('medida'), JSON.stringify({ menu: Object.fromEntries(ate), partida: Object.fromEntries(baixados) }, null, 1));
    }
    const ausentes = semOsDeFora([...faltam]), pedidos = [...fora, ...api], estranhos = pedidos.filter((x) => !PLATAFORMA.has(x));
    cobra('JB3', erros.length === 0 && ausentes.length === 0, `erros: ${erros.join(' | ') || 'nenhum'}; arquivos que faltam: ${ausentes.slice(0, 12).join(', ') || 'nenhum'}`);
    cobra('JB4', estranhos.length === 0, `endereços estranhos: ${estranhos.join(', ') || 'nenhum'}; da plataforma: ${pedidos.length - estranhos.length} (${pedidos.filter((x) => PLATAFORMA.has(x)).join(', ')})`);
    console.log(`        endereço no fim: ${await pagina.evaluate(() => location.pathname + location.search)}; ${baixados.size} arquivos, ${([...baixados.values()].reduce((a, b) => a + b, 0) / 1e6).toFixed(1)} MB`);
  }
} catch (e) {
  cobra('JB2', false, `parou no meio: ${e.message.split('\n')[0]}`);
  const pagina = navegador?.contexts().at(-1)?.pages()[0];
  if (pagina && FOTO) await pagina.screenshot({ path: join(FOTO, 'parou.png') }).catch(() => {});
  console.log(`        abertos: ${await pagina?.evaluate(() => [...document.querySelectorAll('dialog[open], .screen:not(.hidden)')].map((x) => x.id).join(', ')).catch(() => '?')}; faltam: ${[...faltam].slice(0, 12).join(', ')}`);
} finally { await navegador?.close(); servidor.close(); servidor.closeAllConnections?.(); }
console.log(falhas.length ? `REPROVADO (${falhas.length})` : 'APROVADO');
process.exit(falhas.length ? 1 : 0);
