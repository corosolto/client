/* JB1–JB4: o jogo abre sem o site, só com os arquivos de public/, e uma partida solo vai até o fim no Chrome.
     JB1 a página abre no menu, com as telas no lugar
     JB2 cliques de verdade levam do menu à partida; o jogador anda, a rodada acaba e o resultado aparece
     JB3 nenhum erro de página e nenhum arquivo do pacote que falte
     JB4 nada é pedido a outro endereço nem às rotas /api do site
     JB5 sem uma tela, ou sem o main.js, aparece o aviso; "tentar de novo" abre o jogo
   Mutantes: --mutante=sem-hud (JB1) | main-antes-das-telas (JB1) | tecla-morta (JB2) | arquivo-que-falta (JB3) | chama-fora (JB4) |
             chama-api (JB4) | sem-aviso (JB5)
   Outros: --foto=<pasta>  --medida=<arquivo.json> (tudo que a partida baixou, com tamanho) */
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=');
const MUT = arg('mutante'), FOTO = arg('foto');
if (MUT && !['sem-hud', 'main-antes-das-telas', 'tecla-morta', 'arquivo-que-falta', 'chama-fora', 'chama-api', 'sem-aviso'].includes(MUT)) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }
const PUBLICO = fileURLToPath(new URL('../../public/', import.meta.url));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.ico': 'image/x-icon' };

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
/* Quanto a abertura levou, e por que parou: sem isso, máquina ocupada e jogo quebrado dão a mesma mensagem. */
const abre = async (p, prazo, t = Date.now()) => {
  const erro = await p.waitForFunction(() => window.__CS_MAIN_READY__ === true, null, { timeout: prazo }).then(() => null, (e) => e.message.split('\n')[0]);
  return { ok: !erro, texto: `${!erro} em ${((Date.now() - t) / 1000).toFixed(1)} s${erro ? ` (${erro})` : ''}` };
};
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
    if (MUT === 'tecla-morta' && url.pathname === '/js/game.js') {
      const r = await rota.fetch(), corpo = await r.text(), frente = '- (this.keys.KeyW ? 1 : 0)';
      if (corpo.split(frente).length !== 2) { console.error('mutante tecla-morta não aplicou'); process.exit(2); }
      return rota.fulfill({ response: r, body: corpo.replace(frente, '- 0') });
    }
    if (MUT === 'arquivo-que-falta' && url.pathname === '/jogo/abre.js') { const r = await rota.fetch(); return rota.fulfill({ response: r, body: `fetch('js/nao-existe.js');\n${await r.text()}` }); }
    if (MUT === 'chama-fora' && url.pathname === '/jogo/abre.js') { const r = await rota.fetch(); return rota.fulfill({ response: r, body: `fetch('https://example.com/').catch(() => {});\n${await r.text()}` }); }
    if (MUT === 'chama-api' && url.pathname === '/jogo/abre.js') { const r = await rota.fetch(); return rota.fulfill({ response: r, body: `fetch('/api/online').catch(() => {});\n${await r.text()}` }); }
    if (MUT === 'sem-aviso' && url.pathname === '/jogo/abre.js') { const r = await rota.fetch(); return rota.fulfill({ response: r, body: (await r.text()).replace('.catch(avisa)', '') }); }
    return rota.continue();
  });
  if (!MUT || MUT === 'sem-aviso') for (const [nome, alvo] of [['tela que falta', '/jogo/telas/hud.html'], ['main.js que falta', '/js/main.js']]) {
    const p = await contexto.newPage();
    await p.route(`${base}${alvo}`, (rota) => rota.fulfill({ status: 404, body: '' }), { times: 1 });
    await p.goto(`${base}/jogo/`, { waitUntil: 'domcontentloaded' });
    const avisou = await p.locator('#nao-abriu').waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false);
    if (FOTO) { mkdirSync(FOTO, { recursive: true }); await p.screenshot({ path: join(FOTO, `aviso-${alvo.split('/').pop()}.png`) }); }
    let volta = { ok: false, texto: 'false, sem aviso para clicar' };
    if (avisou) {
      const t = Date.now();   // o clique às vezes já espera a página nova
      await p.locator('#nao-abriu a').click();
      volta = await abre(p, 60_000, t);
    }
    cobra('JB5', avisou && volta.ok && await p.locator('#nao-abriu').isHidden(), `${nome}: aviso ${avisou}, "tentar de novo" abriu ${volta.texto}`);
    await p.close();
  }
  if (MUT === 'sem-aviso') throw new Error('mutante só mede o aviso');
  faltam.clear();
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => erros.push(e.message.split('\n')[0]));
  const foto = async (nome) => { if (FOTO) { mkdirSync(FOTO, { recursive: true }); await pagina.screenshot({ path: join(FOTO, `${nome}.png`) }); } };

  await pagina.goto(`${base}/jogo/`, { waitUntil: 'domcontentloaded' });
  const { ok: abriu, texto: abertura } = await abre(pagina, MUT ? 20_000 : 60_000);
  const sobrou = await pagina.locator('template[data-tela]').count();
  cobra('JB1', abriu && sobrou === 0, `menu aberto: ${abertura}; telas sem lugar: ${sobrou}${erros.length ? `; ${erros[0]}` : ''}`);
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
    if (!['arquivo-que-falta', 'chama-fora', 'chama-api'].includes(MUT)) {
      await pagina.locator('#btn-jogar').click();
      await pagina.waitForFunction(() => window.__game?.state === 'live', null, { timeout: 120_000 });
      /* Só conta o que ele anda vivo e na mesma vida: quem morre renasce longe, sem tecla nenhuma.
         O prazo é quase o triplo do pior tempo medido: 10,8 s, em 4 CPUs sem placa e com a máquina ocupada (29/12/2026). */
      const anda = () => {
        const { state, player: { alive, pos } } = window.__game, m = (window.__andou ||= { metros: 0 });
        if (state !== 'live' || !alive) { m.de = null; return false; }
        m.de ||= { x: pos.x, z: pos.z };
        m.metros = Math.hypot(pos.x - m.de.x, pos.z - m.de.z);
        return m.metros > 0.3;
      };
      const t = Date.now();
      await pagina.keyboard.down('KeyW');
      const andou = await pagina.waitForFunction(anda, null, { timeout: 30_000 }).then(() => true, () => false), levou = (Date.now() - t) / 1000;
      await pagina.keyboard.up('KeyW');
      const metros = await pagina.evaluate(() => window.__andou.metros);
      await foto('partida');
      await pagina.evaluate(() => { window.__game.timeLeft = 0; });   // só o relógio da rodada zera; o fim é o do jogo
      const acabou = await pagina.locator('#match-end').waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false);
      const titulo = (await pagina.locator('#match-title').textContent()).trim();
      await pagina.waitForTimeout(1200); await foto('fim');
      cobra('JB2', andou && acabou && /VITÓRIA|DERROTA|EMPATE/.test(titulo), `andou ${metros.toFixed(1)} m em ${levou.toFixed(1)} s; resultado: ${acabou ? titulo : 'não apareceu'}`);
      if (arg('medida')) writeFileSync(arg('medida'), JSON.stringify({ menu: Object.fromEntries(ate), partida: Object.fromEntries(baixados) }, null, 1));
    }
    const ausentes = semOsDeFora([...faltam]), pedidos = [...fora, ...api];
    cobra('JB3', erros.length === 0 && ausentes.length === 0, `erros: ${erros.join(' | ') || 'nenhum'}; arquivos que faltam: ${ausentes.slice(0, 12).join(', ') || 'nenhum'}`);
    cobra('JB4', pedidos.length === 0, `pedidos à plataforma ou a outro endereço: ${pedidos.join(', ') || 'nenhum'}`);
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
