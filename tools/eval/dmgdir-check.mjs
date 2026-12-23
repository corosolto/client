/* ============================================================================
   dmgdir-check.mjs — O ARCO DE DANO NA TELA APONTA PRO ATACANTE, NÃO PRO OPOSTO?
   ----------------------------------------------------------------------------
   POR QUE EXISTE (defeito relatado pelo dono, com estas palavras)
     "O jogo está mostrando o dano recebido (e o texto do dano) em uma posição 180 graus
      além da esperada. Ou seja, se eu tomo na frente, aparece que eu tomei nas costas."

   CAUSA RAIZ — dois indicadores, uma dupla implementação, só uma corrigida.
   `_noteHit()` (o painel de texto "MORTO POR" / "veio DA SUA FRENTE") já tem a correção
   de sinal: `atan2(p.pos.x - by.pos.x, p.pos.z - by.pos.z) - p.yaw` (game.js, comentário
   em "atan2(-dx,-dz), não atan2(dx,dz)..."). Mas o indicador que o jogador vê PRIMEIRO —
   o arco vermelho na borda da tela, `_dmgArc()` — reimplementa o MESMO cálculo com a
   ORDEM DOS OPERANDOS TROCADA: `atan2(attacker.pos.x - ent.pos.x, attacker.pos.z -
   ent.pos.z) - ent.yaw`. Trocar a ordem do subtraendo nega o vetor, e negar um vetor
   soma π ao ângulo em `atan2` — exatamente os 180° que o dono está vendo. `_dmgArc` só é
   chamado com `ent === this.player` (game.js, `_damage`: `if (attacker && attacker.pos)
   this._dmgArc(attacker, ent, dmg)` dentro do `if (ent.isPlayer)`), então todo tiro que o
   JOGADOR HUMANO leva desenha o arco no lado espelhado.

   POR QUE O CONSERTO ANTERIOR (linha ~4358-4363) NÃO RESOLVEU
   Aquele trecho é o `_noteHit`, e já estava certo antes desta rodada — corrige o painel
   de morte, não o arco. São dois lugares com a mesma conta; só um tinha o sinal certo.

   COMO ELE MEDE (e por que não é regex)
   Roda o `ArcoDeDano` de arco-dano.js contra um DOM de mentira. Injeta um
   atacante em cada uma das 4 direções cardeais ao redor da vítima, em VÁRIOS yaws da
   vítima (não só yaw=0 — um mutante que "acerta por acidente" só no eixo canônico não
   pode passar), e lê o ângulo real do `transform: rotate(...)` que o método escreveu no
   elemento do arco. 0 rad = topo da tela = atacante na frente (é o que o próprio
   comentário do método promete: "0 rad = atacante bem à frente = arco no topo da tela").

   MUTAÇÃO (regra da casa: régua que não morde não existe)
     node tools/eval/dmgdir-check.mjs --mutante=ordem-trocada
   reintroduz a ordem de operandos do defeito original (attacker - ent em vez de
   ent - attacker) e exige que as cláusulas de FRENTE/COSTAS fiquem vermelhas.

   O TIQUE (23/12/2026): o arco sai com o ângulo negado e o som saía sem negar, então o
   tiro da direita tocava no ouvido esquerdo desde julho. A régua não ouvia: passava um
   áudio nulo. Agora lê o `pan` de cada caso, e --mutante=tique-espelhado tem de reprovar.

   Uso: node tools/eval/dmgdir-check.mjs [--mutante=ordem-trocada|tique-espelhado] [--json]
   ============================================================================ */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const FONTE = path.join(ROOT, 'public', 'js', 'arco-dano.js');
const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
const JSON_OUT = process.argv.includes('--json');

/* A MUTAÇÃO: devolve a ordem de operandos ao estado do defeito original. Se a régua
   continuar verde depois disso, ela está cega pro próprio bug que existe pra pegar. */
const MUTANTES = {
  'ordem-trocada': ['Math.atan2(vitima.pos.x - atacante.pos.x, vitima.pos.z - atacante.pos.z)', 'Math.atan2(atacante.pos.x - vitima.pos.x, atacante.pos.z - vitima.pos.z)', 'arco'],
  'tique-espelhado': ['Math.sin(-angulo)', 'Math.sin(angulo)', 'tique'],
};
const [CERTO, TROCADO, ALVO] = MUTANTES[MUT] || [];
if (MUT && !CERTO) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }
async function modulo() {
  if (!MUT) return import(pathToFileURL(FONTE).href);
  const src = readFileSync(FONTE, 'utf8');
  if (src.split(CERTO).length !== 2) {
    console.error('✗ MUTAÇÃO IMPOSSÍVEL: a conta certa não está mais no formato esperado.');
    console.error('  Se você reescreveu o cálculo em arco-dano.js, ajuste CERTO junto.');
    process.exit(1);
  }
  const copia = FONTE.replace('arco-dano.js', `.mut-arco-${process.pid}.js`);
  writeFileSync(copia, src.replace(CERTO, TROCADO));
  try { return await import(pathToFileURL(copia).href); } finally { rmSync(copia, { force: true }); }
}
const { ArcoDeDano } = await modulo();

/* --------- DOM stub mínimo: só o que o arco toca --------- */
function mkEl() {
  const el = {
    style: {}, id: '', children: [],
    appendChild(c) { this.children.push(c); return c; },
    remove() {}, querySelectorAll() { return []; },
  };
  return el;
}
globalThis.document = { createElement: () => mkEl(), body: mkEl() };
/* Áudio de mentira que guarda só o lado em que o tique tocou. */
function audioDeMentira() {
  const ouvido = { pan: null };
  const parametro = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const no = (extra) => ({ connect() {}, start() {}, stop() {}, frequency: parametro(), gain: parametro(), ...extra });
  const pan = {}; Object.defineProperty(pan, 'value', { set(v) { ouvido.pan = v; } });
  ouvido.sfx = { ctx: { currentTime: 0, destination: no(), createOscillator: () => no(), createGain: () => no(), createStereoPanner: () => no({ pan }) } };
  return ouvido;
}
globalThis.innerWidth = 1008; globalThis.innerHeight = 655;

/** ângulo do rotate(...) escrito no elemento do arco, normalizado em (-π, π] */
function arcAngle(arco) {
  const it = arco.arcos[0];
  const m = /rotate\(([-0-9.]+)rad\)/.exec(it.el.style.transform);
  if (!m) throw new Error('transform sem rotate(): ' + it.el.style.transform);
  let a = parseFloat(m[1]);
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a <= -Math.PI) a += 2 * Math.PI;
  return a;
}

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d);
}

const TOL = 0.01; // rad
const YAWS = [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7, -2.1, 2.9];
const D = 6;

/* Direções canônicas em relação ao OLHAR da vítima (forward = (-sin yaw, -cos yaw),
   right = (cos yaw, -sin yaw) — a mesma convenção que _updatePlayer já usa pro
   movimento, comentário "camera: forward = (-sin, -cos), right = (cos, -sin)"). */
const DIRS = [
  { nome: 'FRENTE', esperado: 0, off: (yaw) => ({ x: -Math.sin(yaw) * D, z: -Math.cos(yaw) * D }) },
  { nome: 'COSTAS', esperado: Math.PI, off: (yaw) => ({ x: Math.sin(yaw) * D, z: Math.cos(yaw) * D }) },
  { nome: 'DIREITA', esperado: Math.PI / 2, off: (yaw) => ({ x: Math.cos(yaw) * D, z: -Math.sin(yaw) * D }) },
  { nome: 'ESQUERDA', esperado: -Math.PI / 2, off: (yaw) => ({ x: -Math.cos(yaw) * D, z: Math.sin(yaw) * D }) },
];

const falhas = [];
const linhas = [];

for (const yaw of YAWS) {
  for (const dir of DIRS) {
    const ouvido = audioDeMentira();
    const arco = new ArcoDeDano({}, ouvido.sfx);
    const off = dir.off(yaw);
    const ent = { pos: { x: 0, y: 1, z: 0 }, yaw };
    const attacker = { pos: { x: off.x, y: 1, z: off.z }, name: 'BOT_TESTE' };
    arco.mostra(attacker, ent, 24);
    const got = arcAngle(arco);
    const diff = angDiff(got, dir.esperado);
    const ok = diff < TOL;
    if (!ok) falhas.push(`DMGDIR yaw=${yaw.toFixed(2)} ${dir.nome}: esperado rotate=${dir.esperado.toFixed(3)}rad, veio ${got.toFixed(3)}rad (diff ${diff.toFixed(3)})`);
    const lado = Math.sin(dir.esperado) * 0.9;
    if (ouvido.pan === null || Math.abs(ouvido.pan - lado) > 0.06) falhas.push(`TIQUE yaw=${yaw.toFixed(2)} ${dir.nome}: o som tinha de sair em ${lado.toFixed(1)} (−1 esquerda, 1 direita) e saiu em ${ouvido.pan?.toFixed(2) ?? 'nada'}`);
    linhas.push(`yaw=${yaw.toFixed(2).padStart(6)}  ${dir.nome.padEnd(8)} esperado=${dir.esperado.toFixed(3).padStart(7)}  veio=${got.toFixed(3).padStart(7)}  ${ok ? 'ok' : 'FALHA'}`);
  }
}

if (JSON_OUT) {
  console.log(JSON.stringify({ mutante: MUT || null, falhas, total: linhas.length }, null, 1));
} else {
  console.log(MUT ? `DMGDIR-CHECK (MUTANTE=${MUT} — o esperado é FALHAR)\n` : 'DMGDIR-CHECK — arco de dano aponta pro atacante?\n');
  for (const l of linhas) console.log('  ' + l);
}

if (MUT) {
  const mordidas = falhas.filter((f) => f.startsWith(ALVO === 'tique' ? 'TIQUE' : 'DMGDIR'));
  if (mordidas.length) {
    console.log(`\n✓ a régua MORDE: a mutação derrubou ${mordidas.length}/${linhas.length} caso(s) do ${ALVO}.`);
    process.exit(0);
  }
  console.error('\n✗ RÉGUA CEGA: a mutação não derrubou nenhum caso.');
  process.exit(1);
}

console.log(`\n${falhas.length ? `✗ DMGDIR ${falhas.length} falha(s)` : '✓ DMGDIR'} em ${linhas.length} casos, arco e som`);
if (falhas.length) { console.log('\nVERMELHA:'); for (const f of falhas) console.log('  ✗ ' + f); }
process.exit(falhas.length ? 1 : 0);
