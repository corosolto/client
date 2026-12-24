/* Fumaça, granada e flash tinham o mesmo desenho no HUD. Dono, 23/12/2026: "as granadas precisam de
   ícones mais reconhecíveis". Cada uma mostra o render do modelo dela, e o SVG de reserva também difere. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { iconeArma } from '../public/js/icones-arma.js';

const PASTA = new URL('../public/js/', import.meta.url);
const FONTE = readFileSync(new URL('menu-armas.js', PASTA), 'utf8');
const TIPOS = ['smoke', 'frag', 'flash'];

async function artes(fonte) {
  const js = fonte.replace(/from '\.\//g, `from '${PASTA.href}`);
  const { MenuDeArmas } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  const cria = () => ({ dataset: {}, children: [], classList: { contains: () => false, add() {}, remove() {} },
    appendChild(filho) { this.children.push(filho); }, insertBefore(filho) { this.children.push(filho); } });
  globalThis.document = { createElement: cria };
  const el = cria();
  new MenuDeArmas(el).mostra({ jogador: { secondary: 'pistol', weapon: 'pistol', smokes: 5, frags: 1, flashes: 2 }, comFlash: true, semFim: false });
  const fotoDo = (n) => el.children.find((slot) => slot.dataset.slot === n)?.children.flatMap((parte) => parte.children).find((filho) => filho.src)?.src;
  return [4, 5, 6].map(fotoDo);
}
const confere = (srcs) => new Set(srcs).size === 3 && srcs.every((src) => src && existsSync(new URL(`../public${src}`, import.meta.url)));

test('cada granada do HUD tem uma arte própria que existe', async () => {
  const srcs = await artes(FONTE);
  assert.ok(confere(srcs), srcs.join(' '));
});

test('a mesma arte nas três reprova', async () => {
  const mutante = FONTE.replace('`granadas/${slot.kind}`', "'granadas/frag'");
  assert.notEqual(mutante, FONTE);
  assert.equal(confere(await artes(mutante)), false);
});

test('o SVG de reserva difere entre as três, e a de mão segue a dos nomes antigos', () => {
  assert.equal(new Set(TIPOS.map(iconeArma)).size, 3);
  assert.equal(iconeArma('NADE'), iconeArma('frag'));
});
