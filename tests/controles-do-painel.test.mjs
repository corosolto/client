/* A lista de teclas saiu do HUD em 23/12/2026 e mora só em COMO JOGAR (pausa > CONTROLES). O painel
   estava sem E, B, F, N, T, Y e U: tecla que o jogo lê e o painel não diz ninguém descobre. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { codigoDoJogo } from '../tools/eval/lib/codigo-do-jogo.mjs';
import { paginaDoJogo } from '../tools/eval/lib/pagina-do-jogo.mjs';

const le = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');
const ROTULO = { Comma: ',', Period: '.', Tab: 'TAB', Escape: 'ESC', Space: 'ESPAÇO' };
const DE_QA = new Set(['BracketLeft', 'BracketRight']);   // ciclo de armas do laboratório

const LEITURA = /\be\.code === '(\w+)'|\bthis\.keys\.(\w+)/g;   // a tecla do instante e a que fica apertada
const teclasLidas = () => new Set([...[codigoDoJogo(), le('public/js/tp/hud.js')].join('\n').matchAll(LEITURA)]
  .map((m) => m[1] || m[2]).filter((c) => !DE_QA.has(c))
  .map((c) => ROTULO[c] || c.replace(/^(Key|Digit)/, '').replace(/^(\w+)(Left|Right)$/, (_, nome) => (nome === 'Control' ? 'CTRL' : nome.toUpperCase()))));
const teclasDoPainel = (pagina) => {
  const grade = /<div class="howto-grid howto-keys">([\s\S]*?)<\/div>/.exec(pagina)[1];
  const celas = [...grade.matchAll(/<span>([^<]*)<\/span>/g)].map((m) => m[1]);
  return new Set(celas.filter((_, i) => i % 2 === 0).flatMap((c) => c.split(/ (?:\/|\+|ou) | /)));
};
const faltam = (pagina) => { const ditas = teclasDoPainel(pagina); return [...teclasLidas()].filter((t) => !ditas.has(t)); };
const PAGINA = paginaDoJogo();

test('o painel de controles diz toda tecla que a partida lê', () => {
  assert.ok(teclasLidas().size > 20, `só ${teclasLidas().size} teclas lidas: a busca quebrou`);
  assert.deepEqual(faltam(PAGINA), []);
});

test('tirar uma linha do painel reprova', () => {
  const sem = PAGINA.replace('<span>E</span><span>Pegar arma do chão</span>', '');
  assert.notEqual(sem, PAGINA);
  assert.deepEqual(faltam(sem), ['E']);
  const parado = PAGINA.replace('<span>W A S D</span><span>Mover</span>', '');
  assert.notEqual(parado, PAGINA);
  assert.deepEqual(faltam(parado).sort(), ['A', 'D', 'S', 'W']);
});

test('toda linha do painel tem tradução', () => {
  const i18n = le('public/js/i18n.js');
  const grade = /<div class="howto-grid howto-keys">([\s\S]*?)<\/div>/.exec(PAGINA)[1];
  const textos = [...grade.matchAll(/<span>([^<]*)<\/span>/g)].map((m) => m[1]).filter((_, i) => i % 2);
  assert.deepEqual(textos.filter((t) => !i18n.includes(`'${t}': '`)), []);
});
