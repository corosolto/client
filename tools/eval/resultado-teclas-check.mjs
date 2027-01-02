#!/usr/bin/env node
/* Teclado na tela de fim de partida, com tecla de verdade no navegador. Em 02/01/2027, quem pulava no fim da partida online
   saía da sala: o Espaço clicava no Lobby, que recebe foco sozinho.
     TC1  Espaço não clica no botão que ganhou foco sozinho, nem com a tecla já apertada quando a tela abre
     TC2  Enter continua clicando nele
     TC3  Espaço clica no botão que a pessoa escolheu com Tab
   USO: node tools/eval/resultado-teclas-check.mjs [--mutantes]   Serve public/ direto do disco: sem jogo, sem rede. */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { provaMutantes } from './lib/prova-mutantes.mjs';

provaMutantes(import.meta.url, { 'espaco-clica': /^✗ TC1/, 'toda-tecla': /^✗ TC2/, 'todo-botao': /^✗ TC3/ });
const MUTANTES = {
  'espaco-clica': ["'autoFoco' in alvo.dataset) e.preventDefault()", "'autoFoco' in alvo.dataset) {}"],
  'toda-tecla': ["if (e.key === ' ' && raiz.contains(alvo)", 'if (raiz.contains(alvo)'],
  'todo-botao': [" && 'autoFoco' in alvo.dataset) e.preventDefault()", ') e.preventDefault()'],
};
const mutante = process.argv.find((a) => a.startsWith('--mutante='))?.split('=')[1];
const PUBLICO = new URL('../../public', import.meta.url), BASE = 'http://placar.test';
const TIPO = { '.js': 'text/javascript', '.css': 'text/css' };
const PAGINA = `<!doctype html><div id="match-end" class="hidden"><button id="btn-again"></button><button id="btn-menu"></button><p id="match-next"></p></div>
<script type="module">import { ligar } from '/js/tp/resultado.js'; ligar(); window.pronta = true;</script>`;

const serve = (rota) => {
  const { pathname, origin } = new URL(rota.request().url());
  if (origin !== BASE) return rota.abort();
  if (pathname === '/') return rota.fulfill({ contentType: 'text/html', body: PAGINA });
  let corpo;
  try { corpo = readFileSync(new URL(PUBLICO.href + pathname)); } catch { return rota.fulfill({ status: 404, body: '' }); }
  if (mutante && pathname === '/js/tp/resultado.js') {
    const [de, para] = MUTANTES[mutante], fonte = corpo.toString();
    if (!fonte.includes(de)) { console.log(`mutante ${mutante} não aplicou`); process.exit(2); }
    corpo = fonte.replace(de, para);
  }
  return rota.fulfill({ contentType: TIPO[extname(pathname)] || 'application/octet-stream', body: corpo });
};

const pw = await import(pathToFileURL(`${execSync('npm root -g').toString().trim()}/playwright/index.js`).href);
const motor = process.env.NAVEGADOR === 'firefox' ? 'firefox' : 'chromium';
const nav = await (pw[motor] || pw.default[motor]).launch(motor === 'firefox' ? {} : { executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
let falhas = 0;
const cobra = (id, ok, msg) => { if (!ok) falhas += 1; console.log(`${ok ? '✓' : '✗'} ${id}  ${msg}`); };
try {
  const page = await nav.newPage();
  await page.route('**/*', serve);
  /* Abre a tela como o jogo abre; devolve quantas vezes cada botão do jogo foi clicado. */
  const abre = async (online, antes = async () => {}) => {
    await page.goto(BASE);
    await page.waitForFunction(() => window.pronta);
    await antes();
    await page.evaluate((online) => {
      window.cliques = { lobby: 0, jogar: 0 };
      document.getElementById('btn-menu').onclick = () => { window.cliques.lobby += 1; };
      document.getElementById('btn-again').onclick = () => { window.cliques.jogar += 1; };
      document.getElementById('btn-again').classList.toggle('hidden', online);
      window.__game = { state: 'matchEnd', online, playerTeam: 'E', player: { kills: 3, deaths: 1, headshots: 1 }, roundsWon: { E: 3, B: 1 }, time: 90 };
      document.getElementById('match-end').className = 'win';
    }, online);
    const alvo = online ? 'tp-res__lobby' : 'tp-res__jogar';
    await page.waitForFunction((alvo) => document.activeElement?.classList.contains(alvo), alvo, { timeout: 5000 });
  };
  const cliques = () => page.evaluate(() => window.cliques);

  for (const [online, botao] of [[true, 'lobby'], [false, 'jogar']]) {
    const modo = online ? 'online' : 'sozinho';
    await abre(online);
    await page.keyboard.press('Space');
    const solto = (await cliques())[botao];
    await abre(online, () => page.keyboard.down('Space'));
    await page.keyboard.down('Space');
    await page.keyboard.up('Space');
    const segurando = (await cliques())[botao];
    cobra('TC1', !solto && !segurando, `${modo}: Espaço clicou ${solto} vez(es) no ${botao}; já apertado quando a tela abriu, ${segurando}`);
    await abre(online);
    await page.keyboard.press('Enter');
    const enter = (await cliques())[botao];
    cobra('TC2', enter === 1, `${modo}: Enter clicou ${enter} vez(es) no ${botao}, o certo é 1`);
    await abre(online);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Space');
    const escolhido = (await cliques())[botao];
    cobra('TC3', escolhido === 1, `${modo}: Espaço depois de voltar com Tab clicou ${escolhido} vez(es) no ${botao}, o certo é 1`);
  }
} finally { await nav.close(); }
process.exit(falhas ? 1 : 0);
