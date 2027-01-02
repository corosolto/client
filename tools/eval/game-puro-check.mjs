#!/usr/bin/env node
/* ============================================================================
   game-puro-check.mjs — A REGRA JOGA SOZINHA, SEM A TELA?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O corpo, a câmera e as telas de quem joga são peças que `partida-na-tela.js` junta
   ao Game (ADR 0009). O Game puro chama os mesmos momentos por métodos vazios. Momento
   esquecido só quebraria no servidor, que joga sem a tela, e peça que decide regra faria
   o servidor e o navegador jogarem partidas diferentes.

   COMO MEDE: a mesma partida com semente fixa em dois processos, do início ao placar
   final. Num deles o arnês entra na forma pura (`harness.mjs?puro`), a que o servidor usa.

   Cláusulas:
     GP0 a classe da tela monta sem `Object.hasOwn`: o Chromium 89 a 92 tem import map e não a tem (#718).
     GP1 o Game puro joga cada partida até o fim, com abate.
     GP2 nenhuma peça da tela foi carregada nele, nem HUD, câmera ou luneta.
     GP3 a partida é a mesma com e sem a tela, amostrada a cada 0,5 s.
     GP4 o main.js abre a partida com a classe da tela.
     GP5 a rota do rádio desenha anéis só na tela, e lá eles nascem e somem.

   Mutantes: sem-momento (falta um método vazio no Game), regra-puxa-tela (o game.js
   importa uma peça), arnes-com-tela (o arnês ignora o `?puro`), peca-decide (uma peça mexe na vida do jogador) e main-sem-tela
   (o menu abre o Game puro: sem corpo em 3ª pessoa e sem erro nenhum), regra-desenha-anel
   (o Game puro cria os anéis, que ninguém tira da cena) e anel-eterno (a tela não os tira),
   monta-com-hasown (a classe volta a usar `Object.hasOwn`).

   LIMITE: só vê o momento que estas partidas chamam. Captura e pixel são de outras réguas.

   Uso: node tools/eval/game-puro-check.mjs [--mutante=<nome> | --mutantes]
   ============================================================================ */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const JS = new URL('../../public/js/', import.meta.url).href;
const TELA = `${JS}partida-na-tela.js`, ARNES = new URL('./harness.mjs', import.meta.url).href;
const PECAS = [...readFileSync(new URL(TELA), 'utf8').matchAll(/^import .* from '\.\/([\w-]+\.js)';$/gm)].map((m) => m[1]).filter((m) => !['game.js', 'partida-com-mapa.js'].includes(m));
const DA_TELA = [...PECAS, 'partida-na-tela.js', 'hud-partida.js', 'camera3p.js', 'mira-lente.js'], DO_PURO = ['game.js', 'harness.mjs'];
const MUTANTES = {
  'monta-com-hasown': ['GP0', 'partida-na-tela.js', 'Object.prototype.hasOwnProperty.call(Game.prototype, nome)', 'Object.hasOwn(Game.prototype, nome)'],
  'sem-momento': ['GP1', 'game.js', '  _updateCrosshairParallax() {}\n', ''],
  'regra-puxa-tela': ['GP2', 'game.js', "import * as THREE from 'three';\n", "import * as THREE from 'three';\nimport './corpo-3p.js';\n"],
  'arnes-com-tela': ['GP2', 'harness.mjs', "searchParams.has('puro')", "searchParams.has('nunca')"],
  'main-sem-tela': ['GP4', 'main.js', "import('./partida-na-tela.js')", "import('./game.js')"],
  'regra-desenha-anel': ['GP5', 'game.js', '  _desenhaRota() {}\n', '  _desenhaRota(vida) { const g = new THREE.Group(); g.userData.until = this.time + vida; this.scene.add(g); }\n'],
  'anel-eterno': ['GP5', 'efeitos.js', '    this._tickRoutePings();\n', ''],
  'peca-decide': ['GP3', 'corpo-3p.js', '  _updateCrosshairParallax() {\n', '  _updateCrosshairParallax() {\n    this.player.hp -= 0.001;\n'],
};
const opcao = (nome) => (process.argv.find((a) => a.startsWith(`--${nome}=`)) || '').split('=')[1] || '';
const mutante = opcao('mutante'), papel = opcao('papel'), so = opcao('so');
if (mutante && !MUTANTES[mutante]) { console.error(`mutante desconhecido: ${mutante}`); process.exit(2); }

const PARTIDAS = [
  { nome: 'mata-mata', mapId: 'praca_poderes', jogador: true, segundos: 112 },
  { nome: 'captura', mapId: 'praca_poderes', ctf: true, segundos: 70 },
  { nome: 'javaporcos', mapId: 'invasao_javaporcos', segundos: 40, semFim: true },
  { nome: 'flavio', mapId: 'operacao_flavio', segundos: 40, semFim: true },
  { nome: 'rádio', mapId: 'ferro_velho', segundos: 12, semFim: true, radio: true },
];
const CHAMADAS = 3, ENTRE_CHAMADAS = 240;

if (papel) {
  const carregadas = new Set(), [, alvo, antes, depois] = MUTANTES[mutante] || [];
  let trocou = !alvo || (papel === 'puro' && !DO_PURO.includes(alvo));
  registerHooks({
    resolve(pedido, contexto, proximo) {
      const r = proximo(pedido, contexto);
      return papel === 'puro' && r.url === ARNES ? { ...r, url: `${ARNES}?puro` } : r;
    },
    load(url, contexto, proximo) {
      const limpa = url.split('?')[0];
      const nome = limpa === ARNES ? 'harness.mjs' : limpa.startsWith(JS) ? limpa.slice(JS.length) : '';
      if (DA_TELA.includes(nome)) carregadas.add(nome);
      if (nome !== alvo) return proximo(url, contexto);
      const texto = readFileSync(new URL(limpa), 'utf8');
      if (texto.split(antes).length !== 2) throw new Error(`o mutante ${mutante} não encaixa em ${alvo}`);
      trocou = true;
      return { format: 'module', source: texto.replace(antes, () => depois), shortCircuit: true };
    },
  });
  console.log = console.info = console.warn = () => {};
  if (papel === 'monta') {
    delete Object.hasOwn;
    const r = await import('./harness.mjs').then(({ Game }) => ({ juntou: Object.getOwnPropertyNames(Game.prototype).length - 1 }), (e) => ({ erro: String(e) }));
    process.stdout.write(`${JSON.stringify({ ...r, trocou })}\n`);
    process.exit(0);
  }
  const { initTextures } = await import('./harness.mjs');
  const { jogarPartida } = await import('./lib/partida.mjs');
  let resultado, fim = '', nasceram = 0, aneis = 0;
  const partida = PARTIDAS.find((p) => p.nome === so);
  const naCena = (g) => g.scene.children.filter((o) => o.userData.until !== undefined).length;
  try {
    const r = jogarPartida(partida, {
      textures: initTextures(),
      aoCriar: (g) => { g._roundsMax = 1; g.ctfMatchLeft = Math.min(g.ctfMatchLeft, 60); },
      aoQuadro: (g, i) => {
        fim = g.state;
        if (!partida.radio) return;
        aneis = naCena(g);
        if (i % ENTRE_CHAMADAS !== 0 || i >= CHAMADAS * ENTRE_CHAMADAS) return;
        g.radioOpen = 'z';
        g._radioPick(1);
        nasceram += naCena(g) - aneis;
      },
    });
    resultado = { fim, hash: r.hash, abates: r.abates, nasceram, aneis };
  } catch (erro) { resultado = { erro: String(erro.stack || erro).split('\n').slice(0, 3).join(' ') }; }
  process.stdout.write(`${JSON.stringify({ ...resultado, carregadas: [...carregadas], trocou })}\n`);
  process.exit(0);
}

const DE_CADA_VEZ = 4;
let abertos = 0;
const espera = [];
async function roda(qual, partida, nome) {
  if (abertos >= DE_CADA_VEZ) await new Promise((ok) => { espera.push(ok); });
  abertos += 1;
  try {
    return await new Promise((ok, falha) => {
      const p = spawn(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), `--papel=${qual}`, `--so=${partida}`, ...(nome ? [`--mutante=${nome}`] : [])], { stdio: ['ignore', 'pipe', 'inherit'] });
      let saida = '';
      p.stdout.on('data', (d) => { saida += d; });
      p.on('close', (codigo) => { try { ok(JSON.parse(saida.trim().split('\n').pop())); } catch { falha(new Error(`${partida}: a partida ${qual} não devolveu resultado (saída ${codigo})`)); } });
    });
  } finally { abertos -= 1; espera.shift()?.(); }
}

function julga({ nome, semFim, radio }, puro, tela) {
  const falhas = [];
  if (puro.erro) falhas.push(`GP1 ${nome}: o Game puro quebrou: ${puro.erro}`);
  else if ((!puro.abates && !radio) || (!semFim && puro.fim !== 'matchEnd')) falhas.push(`GP1 ${nome}: parou em "${puro.fim}" com ${puro.abates} abates`);
  if (tela.erro) falhas.push(`GP3 ${nome}: a partida com tela quebrou: ${tela.erro}`);
  else if (!puro.erro && puro.hash !== tela.hash) falhas.push(`GP3 ${nome}: com a tela a partida é outra (${puro.hash} × ${tela.hash})`);
  if (puro.carregadas.length) falhas.push(`GP2 ${nome}: o Game puro carregou ${puro.carregadas.join(', ')}`);
  if (tela.carregadas.length !== DA_TELA.length) falhas.push(`GP2 ${nome}: a tela carregou ${tela.carregadas.length} de ${DA_TELA.length} módulos, então a comparação não mede nada`);
  if (radio && (puro.nasceram || puro.aneis)) falhas.push(`GP5 ${nome}: o Game puro desenhou ${puro.nasceram} rotas e terminou com ${puro.aneis} na cena`);
  if (radio && (tela.nasceram !== CHAMADAS || tela.aneis)) falhas.push(`GP5 ${nome}: a tela desenhou ${tela.nasceram} de ${CHAMADAS} rotas e terminou com ${tela.aneis} na cena`);
  return falhas;
}

const montaSemHasOwn = ({ erro, juntou }) => (juntou > 0 ? [] : [`GP0 sem Object.hasOwn a classe da tela não monta: ${erro || 'nenhuma peça entrou'}`]);
const abreComTela = (main) => (main.includes(MUTANTES['main-sem-tela'][2]) ? [] : ['GP4 o main.js não abre a partida com partida-na-tela.js']);
const MAIN = readFileSync(new URL('main.js', JS), 'utf8');
const falhas = [...abreComTela(MAIN), ...montaSemHasOwn(await roda('monta'))], pedidos = mutante ? [mutante] : process.argv.includes('--mutantes') ? Object.keys(MUTANTES) : [];
const jogos = await Promise.all(PARTIDAS.map((p) => Promise.all([roda('puro', p.nome), roda('tela', p.nome)])));
PARTIDAS.forEach((p, i) => {
  falhas.push(...julga(p, ...jogos[i]));
  const [puro] = jogos[i];
  if (!puro.erro) console.log(`  ${p.nome}: ${puro.abates} abates, fim ${puro.fim}, ${puro.hash}`);
});
// o mutante só precisa provar que a cláusula morde: uma partida basta
await Promise.all(pedidos.map(async (nome) => {
  if (nome === 'main-sem-tela') {
    if (abreComTela(MAIN.replace(MUTANTES[nome][2], MUTANTES[nome][3])).length) console.log(`  mutante "${nome}": GP4 acendeu`);
    else falhas.push(`mutante "${nome}" não acendeu GP4: régua cega`);
    return;
  }
  if (nome === 'monta-com-hasown') {
    const m = await roda('monta', '', nome);
    if (m.trocou && /hasOwn/.test(m.erro)) console.log(`  mutante "${nome}": GP0 acendeu`);
    else falhas.push(`mutante "${nome}" não acendeu GP0: régua cega`);
    return;
  }
  const [clausula, alvo] = MUTANTES[nome], i = DO_PURO.includes(alvo) ? 0 : 1;
  const qual = clausula === 'GP5' ? PARTIDAS.findIndex((p) => p.radio) : 0, partida = PARTIDAS[qual];
  const mudado = await roda(i ? 'tela' : 'puro', partida.nome, nome), par = [...jogos[qual]];
  par[i] = mudado;
  if (!mudado.trocou) falhas.push(`mutante ${nome} não aplicou`);
  else if (julga(partida, ...par).some((f) => f.startsWith(clausula))) console.log(`  mutante "${nome}": ${clausula} acendeu`);
  else falhas.push(`mutante "${nome}" não acendeu ${clausula}: régua cega`);
}));
for (const f of falhas) console.log(`  \x1b[31m✗\x1b[0m ${f}`);
if (falhas.length) process.exit(1);
console.log(`  \x1b[32m✓\x1b[0m o Game puro joga ${PARTIDAS.length} partidas sem ${DA_TELA.join(', ')}, iguais às da tela`);
