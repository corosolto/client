#!/usr/bin/env node
/* O HUD do celular cabe na tela? Pedido do dono em 25/12/2026: "o hud no mobile tá muito poluído".
   Partida viva em três aparelhos deitados, com o pior caso ligado: cinco bandeiras e uma em disputa, abates, rádio, compra, chat e
   todas as armas. Naquele dia o $ cobria o placar no iPhone SE, "Agachar" ficava sob as armas e a pistola aparecia duas vezes.
     HC1  nenhuma peça cobre outra
     HC2  o que fica aceso o tempo todo ocupa pouco da tela (o número sai da soma das caixas pintadas)
     HC3  nada em volta da mira, nem aviso de rodada
     HC4  botão de ação é ícone, com nome para leitor de tela e pelo menos 44 px
     HC5  a figura da arma na mão aparece uma vez só
     HC6  a tabela de pontos fica sozinha: cabem oito por time com o nome legível, sem botão por cima nem dica de teclado
   USO: node tools/eval/hud-celular-check.mjs [--mutantes]   Cada mutante desfaz uma regra do hud.css servido; `palavra-no-botao` escreve a palavra no botão. */
import { mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { subirServe } from './lib/serve-eval.mjs';

const EXTERNA = process.env.BASE, PORTA = process.env.PORTA || '9326', BASE = EXTERNA || `http://127.0.0.1:${PORTA}`;
const OUT = 'tools/eval/out/hud-celular', COMUT = process.argv.includes('--mutantes');
const APARELHOS = [['iPhone 14 Pro', 734, 343], ['Galaxy A25', 780, 360], ['iPhone SE', 568, 320]];
// Medido em 25/12/2026 neste palco. Antes: 29,9%, 26,7% e 39,4% da tela. Depois: 21,4%, 18,6% e 28,7%. O teto dá 5% de folga ao depois.
const TETO = { 'iPhone 14 Pro': 0.225, 'Galaxy A25': 0.195, 'iPhone SE': 0.302 };
const V3 = ':root[data-ui="v3"] ';
const MUTANTES = {
  'dinheiro-no-placar': ['HC1', `${V3}#touch-ui .touch-compra{left:calc(88px + var(--sl));right:auto;top:calc(42px + var(--st));`, `${V3}#touch-ui .touch-compra{`],
  'radar-grande': ['HC2', 'width:76px;height:76px;', 'width:112px;height:112px;'],
  'nomes-de-volta': ['HC1', `${V3}#ctf-hud .cf-nome,`, ''],
  'aviso-na-mira': ['HC3', `${V3}#round-banner{top:calc(58px + var(--st))}`, ''],
  'botao-pequeno': ['HC4', 'bottom:calc(112px + var(--sb));width:44px;height:44px}\n  .tp-toque-pula', 'bottom:calc(112px + var(--sb));width:36px;height:36px}\n  .tp-toque-pula'],
  'palavra-no-botao': ['HC4', null],
  'arma-repetida': ['HC5', `${V3}#ammo-weapon-art,`, ''],
  'botao-na-tabela': ['HC6', `${V3}body:has(#hud.sb-on) #touch-ui>:not(.tp-toque-placar):not(.touch-pause):not(#chat-toque)`, `${V3}.nada`],
  'placar-na-tabela': ['HC6', `${V3}#hud.sb-on>:not(#scoreboard),`, ''],
  'linha-alta': ['HC6', '.sb-col tbody tr{min-height:28px}', '.sb-col tbody tr{min-height:42px}'],
  'dica-de-teclado': ['HC6', `${V3}#scoreboard .sb-foot,`, ''],
};

const pw = await import(pathToFileURL(`${execSync('npm root -g').toString().trim()}/playwright/index.js`).href);
const chromium = pw.chromium || pw.default?.chromium, devices = pw.devices || pw.default?.devices;
const servidor = EXTERNA ? null : await subirServe(PORTA, { url: BASE });
const nav = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--headless=new', '--mute-audio'] });
let falhas = 0;
try {
  mkdirSync(OUT, { recursive: true });
  const ctx = await nav.newContext({ ...devices['Pixel 5'], viewport: { width: 734, height: 343 }, screen: { width: 734, height: 343 }, deviceScaleFactor: 2 }), pg = await ctx.newPage();
  await pg.route(/dev-toolbar\/entrypoint/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'export default {}' }));
  await pg.goto(`${BASE}/?debug=1&auto=E,esquerdomacho&map=praca_poderes&lang=pt`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await pg.waitForFunction(() => window.__game?.state === 'live' && document.querySelector('#touch-ui[data-tp]'), null, { timeout: 180000 });
  await pg.waitForTimeout(1500);

  /* O palco usa as peças do próprio HUD e para o jogo, para a medida não depender de quem morreu naquele segundo. */
  await pg.evaluate(() => {
    const g = window.__game; g.update = () => {}; clearTimeout(g._bannerT); clearTimeout(g._bannerT2); document.getElementById('crash-overlay')?.remove(); document.getElementById('vm-debug-badge')?.remove();
    const cor = (t) => (t === 'E' ? '#ff5a4d' : '#3f66ff');
    g.hud.bandeiras.mostra({ bandeiras: [['PALMAS', 'E'], ['ÁGUA', 'B'], ['LÚCIO COSTA', 'E', 'B', 0.5], ['CHÁ', null], ['JARDIM', 'B']].map(([label, owner, capTeam, prog]) => ({ label, owner, capTeam, prog })), capturas: { E: 2, B: 3 }, corDoTime: cor });
    const gente = g.combatants.slice(0, 2); for (let i = 0; i < 4; i++) { const l = document.createElement('div'); l.className = 'kf-row'; l.textContent = `${gente[0].name || 'Zumbi'} ▸ ${gente[1].name || 'Rasta'}`; g.el.killfeed.append(l); }
    const radio = document.getElementById('radio-log'); for (let i = 0; i < 3; i++) { const l = document.createElement('div'); l.className = 'radio-line'; l.textContent = 'RÁDIO Dama da Mandioca: inimigo!'; radio.append(l); }
    for (const b of document.querySelectorAll('.touch-wep,.touch-compra')) b.classList.remove('hidden');
    document.getElementById('chat-toque')?.removeAttribute('hidden');
    const aviso = document.getElementById('round-banner'); document.getElementById('banner-title').textContent = 'BANDEIRA DECISIVA'; document.getElementById('banner-sub').textContent = 'TIME E a 1 de levar a rodada';
    aviso.classList.remove('hidden'); aviso.classList.add('show');
  });
  await pg.waitForTimeout(1500);   // o aviso entra animado

  const medir = () => pg.evaluate(() => {
    const ve = (e) => e && e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const caixa = (e) => { let b = e.getBoundingClientRect(); if (e.id.startsWith('banner-')) { const r = document.createRange(); r.selectNodeContents(e); b = r.getBoundingClientRect(); } return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
    const peca = (nome, sel, passa = false) => [...document.querySelectorAll(sel)].filter(ve).map((e, i, a) => ({ nome: a.length > 1 ? `${nome} ${i + 1}` : nome, passa, ...caixa(e) })).filter((c) => c.r - c.l > 1 && c.b - c.t > 1);
    const pecas = [...peca('radar', '#radar'), ...peca('vida', '#hp-num,#hp-bar,.tp-hud-vida-rotulo'), ...peca('dinheiro', '.touch-compra'), ...peca('placar', '#score-e,#hud-mid,#score-b'), ...peca('bandeira', '#ctf-hud > span:not(.cf-sep)'),
      ...peca('legenda', '#rounds-row'), ...peca('atirar', '.touch-fire'), ...peca('mirar', '.touch-ads'), ...peca('pular', '.tp-toque-pula'), ...peca('recarregar', '.touch-reload'), ...peca('agachar', '.touch-crouch'),
      ...peca('câmera', '.tp-toque-camera'), ...peca('ping', '.tp-toque-ping'), ...peca('pausa', '.touch-pause'), ...peca('chat', '#chat-toque'), ...peca('arma', '.touch-wep'), ...peca('munição', '#ammo'), ...peca('figura da arma', '#ammo-weapon-art'),
      ...peca('abate', '.kf-row', true), ...peca('rádio', '.radio-line', true), ...peca('aviso', '#banner-title', true), ...peca('aviso menor', '#banner-sub', true)];
    const toca = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1, grupo = (n) => n.replace(/ \d+$/, '');
    const cobre = []; pecas.forEach((a, i) => pecas.slice(i + 1).forEach((b) => { if (toca(a, b) && !(grupo(a.nome) === 'aviso' && grupo(b.nome) === 'aviso menor')) cobre.push(`${a.nome} × ${b.nome}`); }));
    const P = 2, L = Math.ceil(innerWidth / P), grade = new Uint8Array(L * Math.ceil(innerHeight / P)); let cheias = 0;
    for (const c of pecas) if (!c.passa) for (let y = Math.max(0, Math.floor(c.t / P)); y < Math.min(innerHeight, c.b) / P; y++) for (let x = Math.max(0, Math.floor(c.l / P)); x < Math.min(innerWidth, c.r) / P; x++) if (!grade[y * L + x]) { grade[y * L + x] = 1; cheias++; }
    const miolo = { l: innerWidth * 0.34, r: innerWidth * 0.66, t: innerHeight * 0.34, b: innerHeight * 0.66 };
    const botoes = [...document.querySelectorAll('.touch-fire,.touch-ads,.tp-toque-pula,.touch-reload,.touch-crouch,.tp-toque-camera,.tp-toque-ping')].filter(ve);
    const ruins = botoes.filter((b) => { const c = caixa(b); return !b.querySelector('svg')?.checkVisibility() || /\p{L}{2,}/u.test(b.textContent) || !b.getAttribute('aria-label') || c.r - c.l < 44 || c.b - c.t < 44; }).map((b) => b.getAttribute('aria-label') || b.className);
    const ativa = document.querySelector('.touch-wep[data-tp-ativa] img')?.getAttribute('src');
    return { cobre, ocupa: cheias / grade.length, aviso: pecas.some((c) => c.nome === 'aviso'), miolo: pecas.filter((c) => toca(c, miolo)).map((c) => c.nome), ruins, botoes: botoes.length,
      ativa, figuras: [...document.querySelectorAll('#hud img,#touch-ui img')].filter((i) => ve(i) && ativa && i.src.endsWith(ativa.split('/').pop())).length };
  });
  /* Oito por time é a maior partida; os corpos do palco se repetem, com um nome comprido. */
  const medirTabela = () => pg.evaluate(async () => {
    const g = window.__game, q = g._quadroDoPlacar(), corpos = ['E', 'B'].flatMap((team) => Array.from({ length: 8 }, (_, i) => ({ team, name: i ? `Jogador ${i}` : 'Hipster Alternativo', kills: 12 + i, deaths: i, captures: i % 3, isPlayer: team === 'E' && i === 2, def: g.combatants[i % g.combatants.length].def })));
    g.hud.placar.preenche({ ...q, ctf: true, resultado: null, corpos }); g.hud.placar.mostra(true); await new Promise((r) => setTimeout(r, 300));
    const ve = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), caixa = (e) => e.getBoundingClientRect(), toca = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const linhas = [...document.querySelectorAll('#scoreboard tbody tr')], topo = [...document.querySelectorAll('#scoreboard h3 .sb-score>b,#scoreboard h3 .sb-clock')], tabela = [...linhas, ...topo].map(caixa);
    const outros = [...document.querySelectorAll('#touch-ui *,#hud>:not(#scoreboard),#hud>:not(#scoreboard) *')].filter((e) => ve(e) && !e.matches('.tp-toque-placar,.tp-toque-placar *') && (e.textContent.trim() || e.querySelector('img,svg') || e.matches('button,img,svg,.touch-joy')));
    const r = { linhas: linhas.length, fora: linhas.filter((l) => { const c = caixa(l); return c.bottom > innerHeight || c.top < 0 || c.right > innerWidth; }).length, porCima: [...new Set(outros.filter((e) => tabela.some((c) => toca(caixa(e), c))).map((e) => e.id || String(e.className.baseVal ?? e.className).split(' ')[0]))],
      nome: Math.min(...linhas.map((l) => { const c = l.firstElementChild, i = c.querySelector('img'); return caixa(c).right - (i ? caixa(i).right : caixa(c).left); })), dica: ve(document.querySelector('#scoreboard .sb-foot')) };
    return r;
  }), fechaTabela = () => pg.evaluate(() => window.__game.hud.placar.mostra(false));
  const julga = async (fotos) => {
    const caiu = new Map(), diz = (id, ok, msg) => { if (!ok) caiu.set(id, [...(caiu.get(id) || []), msg]); return `${ok ? 'ok ' : 'NÃO'} ${id} ${msg}`; }, linhas = [];
    for (const [nome, width, height] of APARELHOS) {
      await pg.setViewportSize({ width, height }); await pg.waitForTimeout(900); const m = await medir();
      if (fotos) await pg.screenshot({ path: `${OUT}/${nome.replace(/ /g, '-').toLowerCase()}.png` });
      linhas.push(diz('HC1', !m.cobre.length, `${nome}: ${m.cobre.length ? m.cobre.join(', ') : 'nada se cobre'}`), diz('HC2', m.ocupa <= TETO[nome], `${nome}: ${(m.ocupa * 100).toFixed(1)}% da tela (teto ${(TETO[nome] * 100).toFixed(1)}%)`),
        diz('HC3', m.aviso && !m.miolo.length, `${nome}: ${m.aviso ? `em volta da mira ${m.miolo.join(', ') || 'livre'}` : 'o aviso de rodada não apareceu no palco'}`), diz('HC4', m.botoes === 7 && !m.ruins.length, `${nome}: ${m.botoes} botões${m.ruins.length ? `, com defeito: ${m.ruins.join(', ')}` : ''}`),
        diz('HC5', m.figuras === 1, `${nome}: figura da arma na mão ${m.figuras} vez(es)`));
      const t = await medirTabela(); if (fotos) await pg.screenshot({ path: `${OUT}/${nome.replace(/ /g, '-').toLowerCase()}-tabela.png` }); await fechaTabela();
      linhas.push(diz('HC6', t.linhas === 16 && !t.fora && !t.porCima.length && t.nome >= 70 && !t.dica, `${nome}: ${t.linhas - t.fora} de ${t.linhas} linhas na tela, ${Math.round(t.nome)} px para o nome${t.porCima.length ? `, por cima: ${t.porCima.slice(0, 6).join(', ')}` : ''}${t.dica ? ', dica de teclado acesa' : ''}`));
    }
    return { caiu, linhas };
  };

  const base = await julga(true); console.log(base.linhas.join('\n')); falhas += base.caiu.size;
  if (COMUT && !falhas) {
    const css = await pg.evaluate(async () => { const l = [...document.querySelectorAll('link[rel=stylesheet]')].find((x) => /\/css\/tp\/hud\.css/.test(x.href)); l.disabled = true; const s = document.createElement('style'); s.id = 'hud-mutado'; l.after(s); return (s.textContent = await (await fetch(l.href)).text()); });
    for (const [nome, [regra, de, para]] of Object.entries(MUTANTES)) {
      if (de !== null && css.split(de).length !== 2) throw new Error(`mutante ${nome}: trecho ausente ou repetido no hud.css`);
      await pg.evaluate(([t, palavra]) => { document.getElementById('hud-mutado').textContent = t; const b = document.querySelector('.touch-ads'); b.querySelector('.palavra')?.remove(); if (palavra) b.insertAdjacentHTML('beforeend', '<span class="palavra">MIRA</span>'); }, [de === null ? css : css.replace(de, para), de === null]);
      const { caiu } = await julga(false), mordeu = caiu.has(regra); if (!mordeu) falhas++;
      console.log(`${mordeu ? 'MORDE' : 'CEGO '} ${nome} -> ${regra}: ${(caiu.get(regra) || [...caiu.keys()])[0] || 'nada caiu'}`);
    }
  }
  await ctx.close();
} finally { await nav.close(); servidor?.kill?.(); }
console.log(falhas ? `REPROVADO (${falhas})` : 'HUD do celular: aprovado');
process.exit(falhas ? 1 : 0);
