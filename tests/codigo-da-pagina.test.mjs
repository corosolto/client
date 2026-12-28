import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { codigoDaPagina } from '../tools/eval/lib/codigo-da-pagina.mjs';

const ler = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');
const MAIN = 'public/js/main.js', MAPAS = 'public/js/mapas-menu.js';

test('o código da página passa inteiro', () => assert.match(codigoDaPagina(), /^function gotoMap\(/m));

for (const [nome, arquivo, de, para, motivo] of [
  ['mapa gravado sem app.', MAPAS, 'app.currentMap = resolveMapId(', 'currentMap = resolveMapId(', /mapas-menu\.js:\d+ usa currentMap sem app\./],
  ['modo gravado sem app.', MAPAS, 'app.modoEscolhido = true', 'modoEscolhido = true', /mapas-menu\.js:\d+ usa modoEscolhido sem app\./],
  ['partida lida sem app. nos ajustes', 'public/js/ajustes.js', 'app.game', 'game', /ajustes\.js:\d+ usa game sem app\./],
  ['personagem gravado sem app.', 'public/js/escolha-personagem.js', 'app.selChar = c', 'selChar = c', /escolha-personagem\.js:\d+ usa selChar sem app\./],
  ['ligação dos mapas sem app', MAPAS, '  ({\n    app, ', '  ({\n    ', /mapas-menu\.js usa app e ligaMapasDoMenu não o recebe/],
  ['ligação dos ajustes sem app', 'public/js/ajustes.js', ', app } = pagina;', ' } = pagina;', /ajustes\.js usa app e ligaAjustes não o recebe/],
  ['ligação da escolha sem app', 'public/js/escolha-personagem.js', '({ app, sfx,', '({ sfx,', /escolha-personagem\.js usa app e ligaEscolhaDoPersonagem não o recebe/],
  ['página sem gravador do mapa', MAIN, 'set currentMap(v) { currentMap = v; },', '', /grava app\.currentMap e o main\.js não entrega/],
  ['página entrega partida nula', MAIN, 'app: { get game() { return game; }', 'app: { get game() { return null; }', /lê app\.game e o main\.js não entrega/],
  ['página entrega outro estado', MAIN, 'get selChar() { return selChar; }', 'get selChar() { return currentTeam; }', /lê app\.selChar e o main\.js não entrega/],
]) test(`mutante reprova: ${nome}`, () => {
  assert.ok(ler(arquivo).includes(de), 'âncora do mutante sumiu');
  assert.throws(() => codigoDaPagina((rel) => (rel === arquivo ? ler(rel).replace(de, () => para) : ler(rel))), motivo);
});
