#!/usr/bin/env node
/* Régua do Pódio da semana (telas 62 e 69 de design/treta-pop-2026-10-14) na aba RANKING do hub.
     BASE=http://127.0.0.1:9429 node tools/eval/ui-v3-podio.mjs [--mutantes [--mutante=nome,nome]]
   /api/social é simulado por page.route e o relógio é fixo: a régua mede o cliente, não o backend.
   Nenhum host fora de 127.0.0.1 é tocado. */
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const BASE = process.env.BASE || 'http://127.0.0.1:9429';
const OUT = process.env.OUT || 'tools/eval/out/ui-v3-podio';
const VIEWPORTS = [[1536, 1024], [1600, 900], [1440, 900], [1280, 720], [844, 390]];
const AGORA = '2026-11-28T15:00:00Z';
const SEMANA = { starts_at: '2026-11-23T03:00:00Z', ends_at: '2026-11-30T03:00:00Z', timezone: 'America/Sao_Paulo' };
const FALTA = '1d 12h';

const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/* O 3º não tem personagem: sobe com o retrato do ranking. Pontos decrescentes, com dois "na cola". */
const LINHAS = [
  ['Kogos_Martel', 3932, 4100, 'et', true], ['Malucos_BRA', 2043, 1900, 'bonzo', false], ['JAum', 879, 800, null, false],
  ['dudousxd', 647, 760, 'funkraiz', true], ['nunreasonable', 252, 320, 'dollynho', false], ['rubenmarcus', 240, 252, 'canarinho', true],
  ['Mill_House', 219, 230, 'skatista', false], ['sirdav1d', 157, 160, 'esbirro', false],
  ['nick_de_trinta_e_dois_caracteres', 131, 140, 'punk', false],
  ...Array.from({ length: 21 }, (_, i) => [`fulano_${i + 10}`, 118 - i * 4, 118 - i * 4, null, false]),
];
const JOGADORES = LINHAS.map(([nick, points, career, ch, ver], i) => ({
  id: uid(i + 1), nick, url: `/u/${uid(i + 1)}`, avatar_url: null, last_character: ch, position: i + 1,
  points, career_points: career, kills: points, deaths: 10, kd: 1, matches: 5, account_verified: ver, socials: [],
}));
const EU = JOGADORES[5];
const AMIGOS = [JOGADORES[1], JOGADORES[4], EU].map((p, i) => ({ ...p, position: i + 1 }));

const gRoot = execSync('npm root -g').toString().trim();
const pw = await import(pathToFileURL(`${gRoot}/playwright/index.js`).href);
const chromium = pw.chromium || pw.default?.chromium;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--headless=new', '--mute-audio'],
});

/* Mutantes reescrevem o arquivo servido; cada um prova que aplicou. */
const MUTANTES = {
  'padrao-geral': ['/js/tp/podio.js', (t) => t.replace("let aba = 'semana'", "let aba = 'geral'"), 'PD1'],
  'fundo-chapado': ['/js/tp/podio.js', (t) => t.replace('const TOLERANCIA_FUNDO = 12;', 'const TOLERANCIA_FUNDO = -1;'), 'PD2'],
  'lista-do-primeiro': ['/js/tp/podio.js', (t) => t.replace('encherLista(jogadores.slice(3), jogadores[2], euId)', 'encherLista(jogadores.slice(0), null, euId)'), 'PD3'],
  'contagem-fixa': ['/js/tp/podio.js', (t) => t.replace('? faltaAte(semana.ends_at) :', "? '9d 9h' :"), 'PD4'],
  'alvo-errado': ['/js/tp/podio.js', (t) => t.replace('return i > 0 ? lista[i - 1] : null;', 'return i > 0 ? lista[0] : null;'), 'PD5'],
  'regra-do-desenho': ['/js/tp/podio.js', (t) => t.replace('Abate solo vale 0,5 ponto; em multiplayer vale 2 quando', 'Abate vale 1 ponto e abate em multiplayer vale 2 quando'), 'PD6'],
  'dois-limas': ['/js/tp/podio.js', (t) => t.replace("no('button', 'tp-podio__entrar',", "no('button', 'tp-btn tp-btn--primario tp-podio__entrar',"), 'PD7'],
  'faixa-fora-da-tela': ['/css/tp/podio.css', (t) => t.replaceAll('"eu eu" var(--pd-faixa) /', '"eu eu" calc(var(--pd-faixa) + 1200px) /'), 'PD8'],
  'lista-por-cima': ['/css/tp/podio.css', (t) => t.replace('minmax(0,690fr) minmax(0,770fr)}', 'minmax(0,690fr) minmax(0,770fr)}\n.tp-podio__quadro{margin-left:-200px}'), 'PD8'],
  'amigos-global': ['/js/tp/podio.js', (t) => t.replace("rotulo: 'AMIGOS', scope: 'friends'", "rotulo: 'AMIGOS', scope: 'global'"), 'PD9'],
  'geral-com-contagem': ['/js/tp/podio.js', (t) => t.replace("const falta = ABAS[aba].period === 'week' && semana?.starts_at", 'const falta = semana?.starts_at'), 'PD9'],
  'pontos-inventados': ['/js/tp/podio.js', (t) => t.replace("eu.dataset.estado = own ? 'no-quadro' : 'fora';\n    if (!dados) return;\n    if (!own) {", "eu.dataset.estado = own ? 'no-quadro' : 'fora';\n    if (!dados) return;\n    if (!own) { euCorpo.append('Faltam 12 pontos');"), 'PD10'],
  'tabela-velha': ['/css/tp/podio.css', (t) => t.replace(':root[data-ui="v3"] #hub-ranking:has(#tp-podio)>:not(#tp-podio){display:none}', ''), 'PD11'],
  'vizinho-chutado': ['/js/tp/podio.js', (t) => t.replace('await buscar(aba, Math.max(0, pos - 2))', 'await buscar(aba, 0)'), 'PD12'],
  'sem-tr': ['/js/i18n.js', (t) => t.replace("'Pódio da semana': 'Podium of the week',", ''), 'PD13'],
};

async function contexto(mutante, [largura, altura], variante = 'logado', lang = 'pt') {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, hasTouch: altura < 500 });
  const pedidos = [];
  await ctx.addInitScript(([agora, idioma]) => {
    try { localStorage.setItem('awpbr_nick', 'rubenmarcus'); localStorage.setItem('cs_treta_intro', '1'); localStorage.setItem('cs_lang', idioma); } catch { /* sem storage */ }
    const fixo = Date.parse(agora);
    Date.now = () => fixo;
  }, [AGORA, lang]);
  await ctx.route((u) => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), (rt) => rt.abort());
  await ctx.route(/\/api\/social-auth/, (rt) => rt.fulfill({ json: variante === 'visitante'
    ? { authenticated: false, providers: [] }
    : { authenticated: true, profile: { id: EU.id, nick: EU.nick, handle: 'rubenmarcus' }, providers: [] } }));
  await ctx.route(/\/api\/social(?:\?|$)/, (rt) => {
    const u = new URL(rt.request().url());
    if (u.searchParams.get('action') !== 'ranking') return rt.fulfill({ status: 401, json: { error: 'not_authenticated' } });
    pedidos.push(u.search);
    const amigos = u.searchParams.get('scope') === 'friends', off = Number(u.searchParams.get('offset') || 0);
    if (variante === 'longe' && off) {
      const vizinhos = [{ ...JOGADORES[29], id: uid(900), nick: 'vizinho_de_cima', position: 411, points: 9 }, { ...EU, position: 412, points: 3 }];
      return rt.fulfill({ json: { players: off === 410 ? vizinhos : JOGADORES.slice(off, off + 25), own: { ...EU, position: 412, points: 3 }, total: 500, week: SEMANA } });
    }
    const lista = amigos ? AMIGOS : JOGADORES;
    const own = variante === 'visitante' ? null : variante === 'longe' ? { ...EU, position: 412, points: 3 } : amigos ? AMIGOS[2] : EU;
    const semEu = variante === 'longe' ? lista.filter((p) => p.id !== EU.id) : lista;
    return rt.fulfill({ json: { players: semEu.slice(off, off + 25), own, total: variante === 'longe' ? 500 : lista.length, week: SEMANA } });
  });
  const m = MUTANTES[mutante];
  if (m) {
    await ctx.route((u) => u.pathname === m[0], async (rt) => {
      const res = await rt.fetch().catch(() => rt.fetch());
      const antes = await res.text();
      const depois = m[1](antes);
      if (depois === antes) throw new Error(`mutante ${mutante} não aplicou em ${m[0]}`);
      await rt.fulfill({ response: res, body: depois });
    });
  }
  return { ctx, pedidos };
}

async function abrirRanking(page) {
  await page.goto(`${BASE}/?home=hub`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('#hub-ui:not([hidden])', { timeout: 120000 });
  for (let i = 0; i < 120 && await page.$('#boot-splash'); i++) {
    await page.evaluate(() => document.getElementById('boot-splash')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    await page.waitForTimeout(400);
  }
  await page.evaluate(() => {
    const fechar = () => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); };
    fechar();
    new MutationObserver(fechar).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
    document.querySelector('astro-dev-toolbar')?.remove();
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => (document.querySelector('[data-tp-aba="ranking"]') || document.querySelector('[data-hub-tab="ranking"]'))?.click());
  await page.waitForSelector('#tp-podio[data-estado]', { timeout: 30000 });
  await page.waitForTimeout(1200);
}

const medir = () => {
  const raiz = document.getElementById('tp-podio');
  const vis = (e) => {
    if (!e) return false;
    const b = e.getBoundingClientRect(), c = getComputedStyle(e);
    return b.width > 0 && b.height > 0 && c.visibility !== 'hidden' && c.display !== 'none';
  };
  const caixa = (e) => { if (!vis(e)) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom }; };
  const q = (s) => raiz.querySelector(s);
  const texto = (s) => (q(s)?.textContent || '').replace(/\s+/g, ' ').trim();
  const lugares = [1, 2, 3].map((n) => {
    const e = q(`.tp-podio__lugar[data-lugar="${n}"]`), tela = e?.querySelector('.tp-podio__figura canvas');
    let canto = null, miolo = null;
    if (tela) { const c = tela.getContext('2d'); canto = c.getImageData(2, 2, 1, 1).data[3]; miolo = c.getImageData(tela.width >> 1, tela.height >> 1, 1, 1).data[3]; }
    return { nick: e?.querySelector('.tp-podio__nick')?.textContent || '', num: e?.querySelector('.tp-podio__num')?.textContent || '',
      pts: e?.querySelector('.tp-podio__pts')?.firstChild?.textContent || '', href: e?.getAttribute('href') || '', canto, miolo,
      rosto: Boolean(e?.querySelector('.tp-podio__figura--rosto')), bloco: caixa(e?.querySelector('.tp-podio__bloco')) };
  });
  const linhas = [...raiz.querySelectorAll('.tp-podio__linha')].map((l) => ({
    pos: l.querySelector('.tp-podio__pos')?.textContent || '', nick: l.querySelector('.tp-podio__nick')?.textContent || '',
    eu: l.classList.contains('tp-podio__linha--eu'), atras: (l.querySelector('.tp-podio__atras')?.textContent || '').trim(),
    cola: Boolean(l.querySelector('.tp-podio__atras--cola')),
  }));
  const primarios = [...document.querySelectorAll('#main-menu .tp-btn--primario')].filter(vis);
  return {
    aba: raiz.querySelector('.tp-podio__abas [aria-pressed="true"]')?.dataset.aba || '', abas: [...raiz.querySelectorAll('.tp-podio__abas button')].map((b) => b.dataset.aba),
    titulo: texto('.tp-podio__titulo'), zera: vis(q('.tp-podio__zera')) ? texto('.tp-podio__zera') : '', zeraNum: vis(q('.tp-podio__zera')) ? texto('.tp-podio__zera b') : '',
    lugares, linhas, regra: texto('.tp-podio__regra'), eu: texto('.tp-podio__eu-corpo'), frase: texto('.tp-podio__frase'), quem: texto('.tp-podio__alvo-quem'),
    euPos: texto('.tp-podio__eu-pos'), prox: texto('.tp-podio__prox'), barra: q('.tp-podio__barra i')?.style.width || '',
    primarios: primarios.map((b) => b.textContent.trim()), jogar: caixa(q('.tp-podio__jogar')),
    velha: vis(document.getElementById('hub-rank-global')),
    caixas: { raiz: caixa(raiz), topo: caixa(q('.tp-podio__topo')), titulo: caixa(q('.tp-podio__titulo')), abas: caixa(q('.tp-podio__abas')), zera: caixa(q('.tp-podio__zera')),
      palco: caixa(q('.tp-podio__palco')), quadro: caixa(q('.tp-podio__quadro')), lista: caixa(q('.tp-podio__lista')), faixa: caixa(q('.tp-podio__eu')), euCorpo: caixa(q('.tp-podio__eu-corpo')),
      alvo: caixa(q('.tp-podio__alvo-texto')), euId: caixa(q('.tp-podio__eu-id')), proxima: caixa(q('.tp-podio__prox')) },
    tela: { w: innerWidth, h: innerHeight, rolaX: document.documentElement.scrollWidth > innerWidth + 1 },
    hubTab: document.getElementById('main-menu')?.dataset.hubTab,
  };
};

const cruza = (a, b) => a && b && a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1;
const dentro = (a, tela) => a && a.x >= -1 && a.y >= -1 && a.r <= tela.w + 1 && a.b <= tela.h + 1;
const temPedido = (pedidos, scope, period, offset = null) => pedidos.some((s) => {
  const p = new URLSearchParams(s);
  return p.get('scope') === scope && p.get('period') === period && (offset === null ? !p.get('offset') : p.get('offset') === String(offset));
});

async function rodar(mutante = '') {
  const falhas = [];
  const cobra = (id, ok, msg) => { if (!ok) falhas.push(`${id}: ${msg}`); };
  const so = mutante ? MUTANTES[mutante][2] : null;
  const quer = (...ids) => !so || ids.includes(so);

  if (quer('PD1', 'PD2', 'PD3', 'PD4', 'PD5', 'PD6', 'PD7', 'PD8', 'PD9', 'PD11')) {
    for (const vp of mutante ? [VIEWPORTS[0], VIEWPORTS[4]] : VIEWPORTS) {
      const { ctx, pedidos } = await contexto(mutante, vp);
      const page = await ctx.newPage();
      await abrirRanking(page);
      const m = await page.evaluate(medir), rot = `${vp[0]}x${vp[1]}`, celular = vp[1] < 561;
      if (!mutante) { mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: `${OUT}/${rot}.png` }); }
      cobra('PD1', m.aba === 'semana' && m.abas.join() === 'amigos,semana,geral', `${rot}: aba padrão ${m.aba}, abas ${m.abas}`);
      cobra('PD1', temPedido(pedidos, 'global', 'week'), `${rot}: o pódio não pediu scope=global&period=week`);
      for (const [i, l] of m.lugares.entries()) {
        const p = JOGADORES[i];
        cobra('PD2', l.nick === p.nick && l.num === String(i + 1) && l.pts.trim() === p.points.toLocaleString('pt-BR') && l.href === p.url,
          `${rot}: lugar ${i + 1} mostra ${JSON.stringify([l.nick, l.num, l.pts, l.href])}, payload ${JSON.stringify([p.nick, p.points, p.url])}`);
      }
      cobra('PD2', m.lugares[0].canto === 0 && m.lugares[0].miolo === 255, `${rot}: recorte do 1º com alfa ${m.lugares[0].canto} no canto e ${m.lugares[0].miolo} no miolo (esperado 0 e 255)`);
      cobra('PD2', m.lugares[2].rosto && m.lugares[2].canto === null, `${rot}: 3º sem personagem devia subir com o retrato do ranking`);
      cobra('PD3', m.linhas.length === 22 && m.linhas[0].pos === '4' && m.linhas[0].nick === JOGADORES[3].nick, `${rot}: lista com ${m.linhas.length} linhas, começa em #${m.linhas[0]?.pos} ${m.linhas[0]?.nick}`);
      cobra('PD3', m.linhas.filter((l) => l.eu).length === 1 && m.linhas.find((l) => l.eu)?.nick === EU.nick, `${rot}: linha do jogador não está marcada`);
      if (!celular) cobra('PD3', m.linhas[0].atras === '232' && !m.linhas[0].cola && m.linhas[2].cola && m.linhas[2].atras.endsWith('12'), `${rot}: distância do 4º "${m.linhas[0].atras}", do 6º "${m.linhas[2].atras}"`);
      cobra('PD4', m.zeraNum === FALTA, `${rot}: contagem "${m.zeraNum}", a janela do servidor dá ${FALTA}`);
      if (!celular) cobra('PD4', m.zera.includes('Zera segunda à meia-noite.'), `${rot}: texto da contagem "${m.zera}"`);
      cobra('PD5', m.frase.startsWith('Faltam 12 pontos pra passar') && m.quem === 'nunreasonable, o #5', `${rot}: faixa diz "${m.frase}" / "${m.quem}"`);
      cobra('PD5', m.euPos === '6º', `${rot}: posição na faixa "${m.euPos}"`);
      if (!celular) cobra('PD5', m.prox.includes('Tenente') && m.prox.includes('148') && m.barra === '26%', `${rot}: próxima patente "${m.prox}" barra ${m.barra} (252 de carreira: 52 de 200 = 26%, faltam 148)`);
      if (!celular) cobra('PD6', m.regra.includes('solo vale 0,5 ponto') && m.regra.includes('multiplayer vale 2') && !m.regra.includes('vale 1 ponto'), `${rot}: regra "${m.regra}"`);
      cobra('PD7', m.primarios.length === 1 && m.primarios[0] === 'JOGAR AGORA', `${rot}: primários visíveis ${JSON.stringify(m.primarios)}`);
      cobra('PD7', dentro(m.jogar, m.tela), `${rot}: JOGAR AGORA fora da tela ${JSON.stringify(m.jogar)}`);
      const c = m.caixas;
      cobra('PD8', !m.tela.rolaX && dentro(c.raiz, m.tela) && dentro(c.faixa, m.tela), `${rot}: pódio ou faixa fora da tela ${JSON.stringify([c.raiz, c.faixa])}`);
      cobra('PD8', Boolean(c.palco) && m.lugares.every((l) => l.bloco && l.bloco.x >= c.palco.x - 1 && l.bloco.r <= c.palco.r + 1 && l.bloco.b <= c.palco.b + 1), `${rot}: bloco do pódio fora do palco`);
      cobra('PD8', m.lugares.every((l) => !cruza(l.bloco, c.quadro)), `${rot}: lista por cima do bloco do pódio`);
      cobra('PD8', !cruza(c.titulo, c.abas) && !cruza(c.abas, c.zera) && !cruza(c.titulo, c.zera), `${rot}: título, abas e contagem se sobrepõem`);
      cobra('PD8', !cruza(c.faixa, c.quadro) && !cruza(c.faixa, c.palco) && !cruza(c.alvo, c.euId) && !cruza(c.alvo, c.proxima) && !cruza(c.euCorpo, m.jogar), `${rot}: faixa do jogador sobreposta`);
      cobra('PD8', c.lista && c.lista.b - c.lista.y >= (celular ? 3 : 5) * 40, `${rot}: lista com ${c.lista ? Math.round(c.lista.b - c.lista.y) : 0} px de altura`);
      cobra('PD11', !m.velha, `${rot}: a tabela antiga continua visível atrás do pódio`);
      if (vp === VIEWPORTS[0] && quer('PD9')) {
        await page.click('#tp-podio [data-aba="amigos"]');
        await page.waitForTimeout(1500);
        const a = await page.evaluate(medir);
        cobra('PD9', temPedido(pedidos, 'friends', 'week') && a.lugares[0].nick === AMIGOS[0].nick && a.zeraNum === FALTA, `AMIGOS: pedidos ${pedidos.slice(-2)}, 1º ${a.lugares[0].nick}`);
        await page.click('#tp-podio [data-aba="geral"]');
        await page.waitForTimeout(1500);
        const g = await page.evaluate(medir);
        cobra('PD9', temPedido(pedidos, 'global', 'all') && g.titulo === 'Pódio geral' && g.zera === '' && !g.regra.includes('semana'), `GERAL: título "${g.titulo}", contagem "${g.zera}", regra "${g.regra}"`);
        await page.click('#tp-podio .tp-podio__jogar');
        await page.waitForTimeout(600);
        cobra('PD7', (await page.evaluate(medir)).hubTab === 'jogar', 'JOGAR AGORA não levou ao lobby');
      }
      await ctx.close();
    }
  }
  if (quer('PD7', 'PD10')) {
    const { ctx } = await contexto(mutante, VIEWPORTS[0], 'visitante');
    const page = await ctx.newPage();
    await abrirRanking(page);
    const m = await page.evaluate(medir);
    cobra('PD10', !/\d/.test(m.eu) && m.eu.includes('ENTRE PRA APARECER NO PLACAR'), `visitante: faixa "${m.eu}" (sem conta não há número a mostrar)`);
    cobra('PD7', m.primarios.length === 1 && m.primarios[0] === 'JOGAR AGORA', `visitante: primários visíveis ${JSON.stringify(m.primarios)}`);
    await ctx.close();
  }
  if (quer('PD12')) {
    const { ctx, pedidos } = await contexto(mutante, VIEWPORTS[0], 'longe');
    const page = await ctx.newPage();
    await abrirRanking(page);
    const m = await page.evaluate(medir);
    cobra('PD12', temPedido(pedidos, 'global', 'week', 410) && m.euPos === '412º' && m.frase.startsWith('Faltam 6 pontos pra passar') && m.quem === 'vizinho_de_cima, o #411',
      `fora da 1ª página: pedidos ${JSON.stringify(pedidos)}, faixa "${m.euPos}" "${m.frase}" "${m.quem}"`);
    await ctx.close();
  }
  if (quer('PD13')) {
    const { ctx } = await contexto(mutante, VIEWPORTS[0], 'logado', 'en');
    const page = await ctx.newPage();
    await abrirRanking(page);
    const m = await page.evaluate(medir);
    cobra('PD13', m.titulo === 'Podium of the week' && m.primarios[0] === 'PLAY NOW' && m.frase.startsWith('12 points to pass'), `EN: título "${m.titulo}", CTA "${m.primarios[0]}", faixa "${m.frase}"`);
    await ctx.close();
  }
  return falhas;
}

let sair = 0;
try {
  if (process.argv.includes('--mutantes')) {
    const um = process.argv.find((x) => x.startsWith('--mutante='))?.slice(10);
    for (const [nome, [, , clausula]] of Object.entries(MUTANTES)) {
      if (um && !um.split(',').includes(nome)) continue;
      const falhas = await rodar(nome);
      const mordeu = falhas.some((f) => f.startsWith(`${clausula}:`));
      console.log(`${mordeu ? 'ok  ' : 'CEGA'} mutante ${nome} → ${clausula}${mordeu ? '' : ` (falhas: ${JSON.stringify(falhas)})`}`);
      if (!mordeu) sair = 1;
    }
  } else {
    const falhas = await rodar();
    for (const f of falhas) console.log(`FALHA ${f}`);
    console.log(falhas.length ? `ui-v3-podio VERMELHA: ${falhas.length} falha(s)` : `ui-v3-podio verde: 13 cláusulas em ${VIEWPORTS.length} telas, capturas em ${OUT}`);
    if (falhas.length) sair = 1;
  }
} finally { await browser.close(); }
process.exit(sair);
