/* HB1–HB6 — o jogo no navegador, com o host do site e sem host nenhum (docs/adr/0010-host.md).
     HB1 site: `/` e uma rota do hub abrem com o host do site e um único endereço de host.js
     HB2 sem host, com /api/* e terceiros bloqueados, a partida solo abre, joga, termina e mostra o
         resultado, sem erro de página e sem pedir nenhuma rota de /api nem de terceiro
     HB3 host-site.js que não baixa: a partida abre do mesmo jeito, sem medição
     HB4 recusa de privacidade: a partida inteira não manda nada por navegador
     HB5 a lista offline do service worker leva os módulos do host
     HB6 permitida, uma partida terminada e a revanche abandonada mandam cada sinal na rota, na ordem
         e com o vínculo certos (lib/sinais-da-partida.mjs); sem qualquer um deles a gravação reprova
   Mutantes: --mutante=fetch-direto (HB2) | jogo-parado (HB2) | sem-host (HB1) | sem-consentimento (HB4) | saida-muda (HB6) | rota-cortada (HB1)
   Outros: --so=HB2,HB3   --base=<url>   --semente=<n>   --quadro=<ms> (segura cada quadro da partida, como runner sem placa)
           --grava=<arquivo> (chamadas do HB6 e o commit que a página declara, para comparar versões) */
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { chromium } from 'playwright';
import { subirServe } from './lib/serve-eval.mjs';
import { portaInterna } from './lib/porta-interna.mjs';
import { julgaSinais, mutacoesVivas, nomeDoSinal } from './lib/sinais-da-partida.mjs';

const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=');
const mut = arg('mutante');
if (mut && !['fetch-direto', 'jogo-parado', 'sem-host', 'sem-consentimento', 'saida-muda', 'rota-cortada'].includes(mut)) { console.error(`mutante desconhecido: ${mut}`); process.exit(2); }
const SO = arg('so') ? arg('so').split(',') : ({ 'fetch-direto': ['HB2'], 'jogo-parado': ['HB2'], 'sem-host': ['HB1'], 'sem-consentimento': ['HB4'], 'saida-muda': ['HB6'], 'rota-cortada': ['HB1'] })[mut] || null;
const GRAVA = arg('grava'), SEMENTE = Number(arg('semente') || 7), QUADRO = Number(arg('quadro') || 0);
/* Cada quadro simula no máximo PASSO_TETO passos de 0,05 s (main.js): em máquina lenta o jogo anda menos que a parede. */
const CORRE_S = 0.5, TETO_CORRE_MS = 20_000;

const ANONIMAS = new Set(['telemetry', 'match', 'funnel', 'perf', 'pick', 'acquisition', 'presence', 'train-frames']);
const LINHA_HOST = /<script type="module" src="\/js\/host-site\.js[^>]*><\/script>/;
const LINHA_CONTAGEM = /<script type="module" async src="\/js\/contagem\.js[^>]*><\/script>/;   // contador da página do site, fora do jogo
const LINHA_COMUNIDADE = /<script type="module" src="\/js\/community\.js[^>]*><\/script>/;   // src/components/Community.astro: a página do site, não o jogo

const falhas = [];
const cobra = (id, ok, msg) => { if (!ok) falhas.push(`${id} ${msg}`); console.log(`  ${ok ? 'ok  ' : 'FALHA'} ${id} ${msg}`); };
const porta = arg('base') ? 0 : await portaInterna();
const base = arg('base') || `http://127.0.0.1:${porta}`;
const servidor = porta ? await subirServe(porta, { url: `${base}/` }) : null;
let navegador, rotaQuebrou = () => {};
const erroDaRota = (caminho, e) => new Error(`a régua não conseguiu servir ${caminho}: ${e.message.trim().replace(/\s*\n\s*/g, ' | ')}\n       fim do stderr do servidor: ${servidor?.stderr().trim().split('\n').slice(-8).join('\n       ') || 'vazio'}`);

const troca = (texto, de, para) => {
  const novo = texto.replace(de, para);
  if (novo === texto) throw new Error(`fixture não aplicou: ${String(de).slice(0, 60)}`);
  return novo;
};

async function mundo({ comHost = true, hostCai = false, bloqueia = false, consentido = true, mexeMain = (s) => s, mexeMedicao = null } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: 1200, height: 800 } });
  await contexto.addInitScript((ok) => {
    localStorage.setItem('cs_lang', 'pt');
    localStorage.setItem('cs_privacy_v2', JSON.stringify({ version: 'corosolto-analytics-v2', analytics: ok, updatedAt: new Date(0).toISOString() }));
    if (!localStorage.getItem('awpbr_settings')) localStorage.setItem('awpbr_settings', JSON.stringify({ map: 'piscina_treta', mapPinned: true, rounds: 1, bots: 1, allyBots: 0, enemyBots: 1, quality: 'low', vol: 0 }));
  }, consentido);
  const pedidos = [], chamadas = [], erros = [], js = [];
  /* A rede não garante ordem de chegada: a ordem dos eventos é a das chamadas dentro da página. */
  await contexto.exposeBinding('__anota', (_, rota, corpo) => { let c = corpo; try { c = JSON.parse(corpo || 'null'); } catch { /* corpo que não é JSON */ } chamadas.push({ rota, corpo: c }); });
  if (QUADRO) await contexto.addInitScript((ms) => {
    const original = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => original((t) => (window.__game?.state === undefined ? f(t) : setTimeout(() => f(performance.now()), ms)));
  }, QUADRO);
  await contexto.addInitScript((semente) => {
    let s = semente;
    Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const original = window.fetch;
    window.fetch = function (alvo, op) {
      const rota = new URL(alvo?.url || alvo, location.href).pathname;
      if (rota.startsWith('/api/')) window.__anota(rota.slice(5), typeof op?.body === 'string' ? op.body : null);
      return original.apply(this, arguments);
    };
  }, SEMENTE);
  const serve = async (rota) => {
    const pedido = rota.request(), url = new URL(pedido.url());
    const nossa = url.origin === base;
    if (url.pathname.startsWith('/api/')) {
      let corpo = null;
      try { corpo = JSON.parse(pedido.postData() || 'null'); } catch { corpo = pedido.postData(); }
      pedidos.push({ rota: url.pathname.slice(5), corpo });
      return bloqueia ? rota.abort() : rota.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{"ok":true,"stored":true}' });
    }
    if (url.protocol.startsWith('http') && !nossa) { pedidos.push({ rota: `terceiro:${url.host}`, corpo: null }); return rota.abort(); }
    if (url.pathname.startsWith('/js/')) js.push(url.pathname + url.search);
    if (hostCai && url.pathname === '/js/host-site.js') return rota.abort();
    if (pedido.resourceType() === 'document' && !comHost) {
      const r = await rota.fetch();
      return rota.fulfill({ response: r, body: [LINHA_HOST, LINHA_CONTAGEM, LINHA_COMUNIDADE].reduce((html, linha) => troca(html, linha, ''), await r.text()) });
    }
    if (url.pathname === '/js/main.js') {
      const r = await rota.fetch(mut === 'rota-cortada' ? { url: 'http://127.0.0.1:1/' } : {});
      // `?auto` abre a partida sem clicar no menu; aqui ele vale fora da sessão de teste, que não mede nada.
      return rota.fulfill({ response: r, body: mexeMain(troca(await r.text(), "testMode && params.get('auto')", "params.get('auto')")) });
    }
    if (mexeMedicao && url.pathname === '/js/host-medicao.js') { const r = await rota.fetch(); return rota.fulfill({ response: r, body: mexeMedicao(await r.text()) }); }
    return rota.continue();
  };
  await contexto.route('**/*', (rota) => serve(rota).catch((e) => rotaQuebrou(erroDaRota(new URL(rota.request().url()).pathname, e))));
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => erros.push(e.message.split('\n')[0]));
  return { contexto, pagina, chamadas, erros, js, rotas: () => [...new Set(pedidos.map((p) => p.rota))].sort() };
}
const vivo = (m) => m.pagina.waitForFunction(() => window.__game?.state === 'live', null, { timeout: 90_000 });
const nomeDoHost = (m) => m.pagina.evaluate(async () => (await import('/js/host.js')).host.nome);
async function jogaAteOFim(m) {
  await vivo(m);
  const antes = await m.pagina.evaluate(() => ({ t: window.__game.time, x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
  await m.pagina.keyboard.down('KeyW');
  const correu = await m.pagina.waitForFunction(([t, s]) => window.__game.time - t > s, [antes.t, CORRE_S], { timeout: TETO_CORRE_MS }).then(() => true, () => false);
  await m.pagina.keyboard.up('KeyW');
  const depois = await m.pagina.evaluate(() => ({ t: window.__game.time, x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
  if (!correu) throw new Error(`com W segurado, o relógio do jogo andou ${(depois.t - antes.t).toFixed(1)} s em ${TETO_CORRE_MS / 1000} s de parede`);
  await m.pagina.evaluate(() => { window.__game.timeLeft = 0; });   // o relógio da rodada zera; o resto é o jogo
  await m.pagina.waitForFunction(() => !document.getElementById('match-end').classList.contains('hidden'), null, { timeout: 40_000 });
  return { andou: Math.hypot(depois.x - antes.x, depois.z - antes.z), correu: depois.t - antes.t,
    titulo: await m.pagina.evaluate(() => document.getElementById('match-title').textContent) };
}

const casos = {
  async HB1() {
    for (const rota of ['/', '/jogar/multiplayer']) {
      const m = await mundo({ comHost: mut !== 'sem-host' });
      await m.pagina.goto(base + rota, { waitUntil: 'domcontentloaded' });
      await m.pagina.waitForFunction(() => window.__CS_MAIN_READY__ === true, null, { timeout: 60_000 });
      const nome = await nomeDoHost(m);
      const enderecos = [...new Set(m.js.filter((u) => u.startsWith('/js/host.js')))];
      cobra('HB1', nome === 'site' && enderecos.length === 1 && m.erros.length === 0, `${rota} abre com o host "${nome}", ${enderecos.length} endereço de host.js, ${m.erros.length} erro(s) ${m.erros.join(' | ')}`);
      if (rota === '/') {
        const sw = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
        const ctx = vm.createContext({ self: { location: new URL(`${base}/sw.js?v=teste`), addEventListener() {} }, URL, Set, Promise, caches: {}, fetch() {} });
        vm.runInContext(`${sw}\nthis.shellResources = shellResources;`, ctx);
        const offline = [...ctx.shellResources(await (await fetch(base)).text())].map((u) => new URL(u).pathname + new URL(u).search);
        for (const nomeJs of ['host.js', 'host-site.js', 'host-medicao.js', 'host-ranking.js', 'host-conta.js', 'host-loja.js', 'host-api.js']) {
          const guardados = [...new Set(offline.filter((u) => u.startsWith(`/js/${nomeJs}?`)))], pedido = m.js.find((u) => u.startsWith(`/js/${nomeJs}`));
          cobra('HB5', guardados.length === 1 && guardados[0] === pedido, `offline guarda ${nomeJs} no endereço que a página pede (${guardados.length} endereço)`);
        }
      }
      await m.contexto.close();
    }
  },
  async HB2() {
    const m = await mundo({ comHost: false, bloqueia: true,
      mexeMain: (s) => (mut === 'fetch-direto' ? troca(s, "host.medicao.contou('game_loaded');", "host.medicao.contou('game_loaded'); fetch('/api/telemetry', { method: 'POST', body: '{}' }).catch(() => {});")
        : mut === 'jogo-parado' ? troca(s, 'game.update(passo, ultimo,', "if (game.state !== 'live') game.update(passo, ultimo,") : s) });
    await m.pagina.goto(`${base}/?auto=E,`, { waitUntil: 'domcontentloaded' });
    const fim = await jogaAteOFim(m);
    if (arg('foto')) await m.pagina.screenshot({ path: arg('foto') });
    cobra('HB2', await nomeDoHost(m) === 'vazio', 'a página sem a linha do host roda com o host vazio');
    cobra('HB2', fim.correu > CORRE_S && fim.andou > 0.3 && /VITÓRIA|DERROTA|EMPATE/.test(fim.titulo), `partida solo sem host: andou ${fim.andou.toFixed(1)} m em ${fim.correu.toFixed(1)} s e mostrou "${fim.titulo}"`);
    cobra('HB2', m.erros.length === 0, `erros de página: ${m.erros.length} ${m.erros.join(' | ')}`);
    cobra('HB2', m.rotas().length === 0, `rotas pedidas sem host: ${m.rotas().join(', ') || 'nenhuma'}`);
    await m.contexto.close();
  },
  async HB3() {
    const m = await mundo({ hostCai: true });
    await m.pagina.goto(`${base}/?auto=E,`, { waitUntil: 'domcontentloaded' });
    await vivo(m);
    const medidas = m.rotas().filter((r) => ANONIMAS.has(r));
    cobra('HB3', await nomeDoHost(m) === 'vazio' && m.erros.length === 0 && medidas.length === 0, `host-site.js fora do ar: partida abriu, ${m.erros.length} erro(s), medição ${medidas.join(', ') || 'nenhuma'}`);
    await m.contexto.close();
  },
  async HB4() {
    const m = await mundo({ consentido: false, mexeMedicao: mut === 'sem-consentimento' ? (s) => s.replaceAll('if (!analyticsAllowed()) return;', '') : null });
    await m.pagina.goto(`${base}/?auto=E,`, { waitUntil: 'domcontentloaded' });
    await jogaAteOFim(m);
    const medidas = m.rotas().filter((r) => ANONIMAS.has(r));
    cobra('HB4', await nomeDoHost(m) === 'site' && medidas.length === 0, `recusa vale para a partida inteira: medição por navegador ${medidas.join(', ') || 'nenhuma'}`);
    await m.contexto.close();
  },
  async HB6() {
    const m = await mundo({ mexeMain: (s) => (mut === 'saida-muda' ? troca(s, '      host.medicao.partidaAbandonada();\n', '') : s) });
    await m.pagina.goto(`${base}/?auto=E,&utm_source=regua`, { waitUntil: 'domcontentloaded' });
    await jogaAteOFim(m);
    const commit = await m.pagina.evaluate(() => { window.__terminada = window.__game; return window.__CS_BUILD?.sha || null; });
    await m.pagina.evaluate(() => document.getElementById('btn-again').click());
    await m.pagina.waitForFunction(() => window.__game !== window.__terminada && window.__game?.state === 'live', null, { timeout: 90_000 });
    await m.pagina.waitForTimeout(GRAVA ? 6000 : 1500);   // gravando, espera também a medida de desempenho
    for (let i = 0; i < 2; i++) { await m.pagina.evaluate(() => document.getElementById('btn-quit').click()); await m.pagina.waitForTimeout(900); }
    await m.pagina.goto('about:blank');
    if (GRAVA) writeFileSync(GRAVA, JSON.stringify({ commit, semente: SEMENTE, chamadas: m.chamadas }, null, 1));
    const partidas = ['terminou', 'abandonou'], erros = julgaSinais(m.chamadas, partidas);
    cobra('HB6', erros.length === 0, erros.join(' | ') || `partida e revanche: ${m.chamadas.map(nomeDoSinal).filter((n) => n.includes('/')).join(' › ')}`);
    if (!erros.length) { const { total, vivas } = mutacoesVivas(m.chamadas, partidas); cobra('HB6', total > 0 && !vivas.length, `${total} sinais: tirar, repetir, adiantar ou desvincular qualquer um reprova ${vivas.join(' | ')}`); }
    await m.contexto.close();
  },
};

try {
  navegador = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined,
    args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--disable-blink-features=AutomationControlled'] });
  for (const [id, roda] of Object.entries(casos)) {
    if (SO && !SO.includes(id)) continue;
    const t0 = Date.now();
    try { await Promise.race([roda(), new Promise((_, reprova) => { rotaQuebrou = reprova; })]); } catch (e) {
      const onde = await navegador.contexts().at(-1)?.pages()[0]?.evaluate(() => { const g = window.__game; return g ? JSON.stringify({ estado: g.state, rodada: g.roundNum, de: g.roundsMax, ctf: !!g.ctf, pausa: g.paused, t: Math.round(g.time), falta: Math.round(g.timeLeft) }) : document.getElementById('load-title')?.textContent; }).catch(() => '?');
      cobra(id, false, `não terminou: ${e.message.startsWith('a régua não') ? e.message : e.message.split('\n')[0]} (${onde})`);
      await navegador.contexts().at(-1)?.close();
    }
    console.log(`       ${id} ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
} finally { await navegador?.close(); servidor?.kill(); }
console.log(falhas.length ? `REPROVADO (${falhas.length})\n${falhas.join('\n')}` : 'APROVADO');
process.exit(falhas.length ? 1 : 0);
