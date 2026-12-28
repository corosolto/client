/* ============================================================================
   ctfhud-check.mjs — A FAIXA DE BANDEIRAS SÓ APARECE EM CTF?
   ----------------------------------------------------------------------------
   POR QUE EXISTE (defeito relatado pelo dono, com estas palavras)
     "ainda tem bug, alguns mapas como round mostram as bandeiras no ui, mesmo sem
      ter a captura, e vice-versa"

   CAUSA RAIZ (KNOWN-BUGS.md BUG-01)
   `#ctf-hud` nasce com `hidden` no index.astro, e `_updateCtfHud()` fazia
   `classList.remove('hidden')` sem consultar o modo. Como não existia UM ÚNICO
   `add('hidden')` para esse elemento em todo o repo — nem no `dispose()`, que esconde
   outros 12 — a faixa ficava na tela para sempre depois da primeira partida de CTF.
   Jogar CTF, voltar ao menu e abrir uma partida de rounds SEM recarregar a página
   mostrava as bandeiras da partida anterior, com o HTML congelado.

   COMO ELE MEDE (e por que não é regex)
   Procurar `add('hidden')` no texto mediria a FORMA do código: bastaria alguém escrever
   o mesmo bug com outro nome pra ficar verde — e este projeto já teve um mutante que
   passava 20/22 justamente porque a régua lia a declaração e não o uso.
   Aqui o arnês chama o `_updateCtfHud` do Game de verdade com a `FaixaDeBandeiras` de
   verdade, contra um elemento de mentira que registra classes e innerHTML.

   O `dispose()` mexe em document/window e em 12 elementos, então dele o arnês só exige
   que o corpo chame `hud.bandeiras.esconde()`. É estrutural, e está anotado como tal.

   MUTAÇÃO (regra da casa: régua que não morde não existe)
     node tools/eval/ctfhud-check.mjs --mutate
   remove a guarda de modo de uma cópia do game.js e exige que o teste FIQUE VERMELHO. Se a
   mutação passar, o arnês sai 1 denunciando a si mesmo.

   O relógio tem o mesmo vício: o `urgente` do último minuto do Captura ficava aceso na partida
   seguinte, porque só o próprio Captura o apagava. `--mutate=relogio` devolve esse defeito.

   Uso: node tools/eval/ctfhud-check.mjs [--mutate | --mutate=relogio] [--json]
   ============================================================================ */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FaixaDeBandeiras } from '../../public/js/faixa-bandeiras.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const SRC = readFileSync(path.join(ROOT, 'public', 'js', 'game.js'), 'utf8');
const MUTATE = process.argv.includes('--mutate');
const MUTA_RELOGIO = process.argv.includes('--mutate=relogio');
const JSON_OUT = process.argv.includes('--json');

/* A MUTAÇÃO: apaga a guarda de modo, que é a correção inteira. Se o teste continuar
   verde depois disso, a régua está cega. */
const GUARDA = 'if (!this.ctf || !this.ctfPts.length) { this.hud.bandeiras.esconde(); return; }';
async function jogo() {
  const { Game } = await import('./harness.mjs');
  if (!MUTATE) return Game;
  if (SRC.split(GUARDA).length !== 2) {
    console.error('✗ MUTAÇÃO IMPOSSÍVEL: a guarda de modo não está mais no formato esperado.');
    console.error('  Se você reescreveu _updateCtfHud, ajuste GUARDA junto.');
    process.exit(1);
  }
  const copia = path.join(ROOT, 'public', 'js', `.mut-ctfhud-${process.pid}.js`);
  writeFileSync(copia, SRC.replace(GUARDA, ''));
  try { return (await import(pathToFileURL(copia).href)).Game; } finally { rmSync(copia, { force: true }); }
}
const Game = await jogo();

const RELOGIO = "marca(roundTime, 'urgente', q.modo === 'captura' && q.resta <= CTF_CLOCK_SHOW);";
async function statusHud() {
  const arquivo = path.join(ROOT, 'public', 'js', 'status-hud.js');
  if (!MUTA_RELOGIO) return (await import(pathToFileURL(arquivo).href)).StatusHud;
  const fonte = readFileSync(arquivo, 'utf8');
  if (fonte.split(RELOGIO).length !== 2) { console.error('✗ MUTAÇÃO IMPOSSÍVEL: o apagar do `urgente` mudou de forma; ajuste RELOGIO junto.'); process.exit(1); }
  const copia = path.join(ROOT, 'public', 'js', `.mut-relogio-${process.pid}.js`);
  writeFileSync(copia, fonte.replace(RELOGIO, `if (q.modo === 'captura') ${RELOGIO}`));
  try { return (await import(pathToFileURL(copia).href)).StatusHud; } finally { rmSync(copia, { force: true }); }
}
const StatusHud = await statusHud();

/* elemento de mentira: registra o que o código de produção faz com ele */
const fakeEl = () => {
  const cls = new Set(['hidden']);
  return {
    innerHTML: '',
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) },
    get hidden() { return cls.has('hidden'); },
  };
};

/* `this` mínimo: só o que o método toca. Qualquer coisa a mais que ele passe a usar
   quebra aqui — de propósito: é o aviso de que a régua envelheceu. */
function run({ ctf, pts }) {
  const el = fakeEl();
  Game.prototype._updateCtfHud.call({
    ctf,
    ctfPts: Array.from({ length: pts }, (_, i) => ({ id: 'p' + i, label: 'BANDEIRA ' + i, owner: null, prog: 0, capTeam: null })),
    ctfCaps: { E: 0, B: 0 },
    hud: { bandeiras: new FaixaDeBandeiras(el) },
    _teamColor: () => '#fff',
  });
  return el;
}

const casos = [
  { nome: 'rounds (sem bandeiras)  -> faixa ESCONDIDA', arg: { ctf: false, pts: 0 }, espera: true },
  { nome: 'rounds em mapa de CTF   -> faixa ESCONDIDA', arg: { ctf: false, pts: 4 }, espera: true },
  { nome: 'CTF com 4 bandeiras     -> faixa VISÍVEL',   arg: { ctf: true, pts: 4 }, espera: false },
  { nome: 'CTF sem bandeira no mapa-> faixa ESCONDIDA', arg: { ctf: true, pts: 0 }, espera: true },
];

const res = [];
for (const c of casos) {
  let el, erro = null;
  try { el = run(c.arg); } catch (e) { erro = e.message; }
  const ok = !erro && el.hidden === c.espera && (!el.hidden || el.innerHTML === '');
  res.push({ nome: c.nome, ok, erro, escondida: el?.hidden, html: el?.innerHTML?.length ?? 0 });
}

// dispose(): estrutural e assumido como tal — ver cabeçalho
const disposeSrc = (() => {
  const i = SRC.indexOf('\n  dispose() {');
  return i < 0 ? '' : SRC.slice(i, i + 2500);
})();
const disposeOk = /hud\.bandeiras\.esconde\(\)/.test(disposeSrc);
res.push({ nome: 'dispose() esconde a faixa ao sair da partida (estrutural)', ok: disposeOk });

const rodada = { rodada: 1, rodadas: 3, vencidas: { E: 0, B: 0 }, siglas: { E: 'E', B: 'B' }, uiV3: true };
const seguintes = [
  ['rodadas', { modo: 'rodadas', resta: 90, ...rodada }],
  ['ondas', { modo: 'ondas', decorrido: 5, onda: 1 }],
  ['arena', { modo: 'arena', conversoes: 0, populacao: { E: 4, B: 4 } }],
];
for (const [modo, quadro] of seguintes) {
  const cls = new Set();
  const el = { roundsRow: { textContent: '' }, roundTime: { textContent: '', classList: { contains: (c) => cls.has(c), add: (c) => cls.add(c), remove: (c) => cls.delete(c), toggle: (c, v) => (v ? cls.add(c) : cls.delete(c)) } } };
  const status = new StatusHud(el);
  status.relogio({ modo: 'captura', resta: 20, capturas: { E: 1, B: 0 }, alvo: 3, ...rodada });
  const acendeu = cls.has('urgente');
  status.relogio(quadro);
  res.push({ nome: `fim de Captura, depois ${modo} -> relógio sem alerta`, ok: acendeu && !cls.has('urgente') });
}

const falhas = res.filter(r => !r.ok);

if (JSON_OUT) { console.log(JSON.stringify({ mutate: MUTATE, res }, null, 1)); }
else {
  console.log(MUTATE || MUTA_RELOGIO ? 'CTFHUD (MUTANTE — o esperado é FALHAR)\n' : 'CTFHUD\n');
  for (const r of res) console.log(` ${r.ok ? '✓' : '✗'} ${r.nome}${r.erro ? '  ERRO: ' + r.erro : ''}`);
}

if (MUTATE || MUTA_RELOGIO) {
  if (falhas.length) {
    console.log(`\n✓ a régua MORDE: a mutação derrubou ${falhas.length} caso(s).`);
    process.exit(0);
  }
  console.error('\n✗ RÉGUA CEGA: apagar a guarda de modo não derrubou nenhum caso.');
  process.exit(1);
}

console.log(`\n${falhas.length ? '✗' : '✓'} CTFHUD ${res.length - falhas.length}/${res.length} casos`);
process.exit(falhas.length ? 1 : 0);
