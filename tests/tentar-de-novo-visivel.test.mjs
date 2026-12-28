// O TENTAR DE NOVO que repete a entrada na sala aparece na v3. O aviso é o do lobby-online.js e as regras, as do servidores.css.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseHTML } from 'linkedom';

const ler = (nome) => readFileSync(new URL(`../public/${nome}`, import.meta.url), 'utf8');
const CSS = ler('css/tp/servidores.css'), LOBBY = ler('js/lobby-online.js');
const inicio = LOBBY.indexOf('function mpErro('), MP_ERRO = LOBBY.slice(inicio, LOBBY.indexOf('\n}\n', inicio) + 3);
const troca = (fonte, de, para) => { assert.equal(fonte.split(de).length, 2, `mutante encaixa: ${de}`); return fonte.replace(de, para); };

function aparece(avisos, { fora = '', css = CSS, lobby = MP_ERRO } = {}) {
  const { document } = parseHTML(`<html data-ui="v3"><body><div id="mp-panel"><div class="tp-srv" data-fora="${fora}"><div id="mp-erro" hidden></div></div></div></body></html>`);
  const mpErro = new Function('document', 'mpEl', 'ui', 'abrirMultiplayer', `${lobby}\nreturn mpErro;`)(document, (id) => document.getElementById(id), {}, () => {});
  avisos.forEach((a) => mpErro(...a));
  const escondem = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /display:none/.test(m[2])).map((m) => m[1].trim());
  const visivel = (no) => { for (let n = no; n && n !== document.body; n = n.parentElement) if (n.hidden || escondem.some((s) => n.matches(s))) return false; return !!no; };
  return { aviso: visivel(document.getElementById('mp-erro')), botao: visivel(document.querySelector('.mp-retry')) };
}
const ENTRADA = ['Não deu para baixar a partida.', () => {}], LISTA = ['Nenhum servidor respondeu.', true];

test('o botão que repete a entrada aparece, com servidores no ar ou com todos fora', () => {
  for (const fora of ['', 'parte', 'todos']) assert.deepEqual(aparece([ENTRADA], { fora }), { aviso: true, botao: true }, fora);
});

test('o aviso da lista segue como era: sem botão, e calado quando todos estão fora', () => {
  assert.deepEqual(aparece([LISTA]), { aviso: true, botao: false });
  assert.deepEqual(aparece([ENTRADA, LISTA], { fora: 'todos' }), { aviso: false, botao: false });
});

test('os mutantes são vistos', () => {
  const botaoEscondido = troca(CSS, '#mp-erro:not(.mp-erro--entrada) .mp-retry{display:none}', '#mp-erro .mp-retry{display:none}');
  assert.equal(aparece([ENTRADA], { css: botaoEscondido }).botao, false);
  const avisoEscondido = troca(CSS, '#mp-erro:not(.mp-erro--entrada){display:none}', '#mp-erro{display:none}');
  assert.equal(aparece([ENTRADA], { css: avisoEscondido, fora: 'todos' }).aviso, false);
  const semMarca = troca(MP_ERRO, "typeof comRetry === 'function');", 'false);');
  assert.equal(aparece([ENTRADA], { lobby: semMarca }).botao, false);
});
