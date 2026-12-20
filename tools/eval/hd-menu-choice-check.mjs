import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bootGame, initTextures } from './harness.mjs';
import { MAPS, mapaDaSessao, mapasDoMenu, resolveMapId } from '../../public/js/maps.js';
import { controleHD, HD_COMPLETO, nivelHD } from '../../public/js/hd_kit.js';

const main = readFileSync(new URL('../../public/js/main.js', import.meta.url), 'utf8');
const mutante = process.argv.includes('--mutar=sem-id-no-registro');

function extrai(padrao, trecho) {
  const match = main.match(padrao);
  assert.ok(match, `Trecho de main.js não encontrado: ${trecho}`);
  return match[1];
}

const entradaMenu = extrai(/^(const MAPAS_MENU = [^\n]+\nlet currentMap = [^\n]+)$/m, 'entrada do menu');
const carrossel = extrai(/function gotoMap\(i, updateRoute = true\) \{\n([\s\S]*?)\n  settings\.map =/, 'carrossel');
const captura = extrai(/^  const mapaLancamento = ([^,]+),/m, 'captura do mapa');
const argumento = extrai(/game = new Game\(\{[\s\S]*?\bmapId: ([^,]+),/, 'argumento de Game');
const flag = extrai(/^(const HD_Q = [^\n]+)$/m, 'flag HD');
const politica = extrai(/^(function nivelHDAgora\(\) \{[^\n]+\})$/m, 'política HD');
const registro = extrai(/^(  const kitHD = \{[\s\S]*?^  hdSoComFlag = [^\n]+)$/m, 'registro HD');
if (mutante) assert.ok(registro.includes('[game._mapId]'), 'Âncora do mutante ausente');

const seleciona = new Function('mapaDaSessao', 'mapasDoMenu', 'resolveMapId', 'settings', 'id', `
  const oficina = false, urlMap = null;
  ${entradaMenu}
  let mapIdx;
  const i = MAPAS_MENU.indexOf(id);
  if (i < 0) throw new Error('Mapa ausente do menu normal: ' + id);
  ${carrossel}
  const mapaLancamento = ${captura};
  return ${argumento};
`);

const decide = new Function('game', 'location', 'nivelHD', `
  const COMPAT_MODE = false, hdContido = false, escada = { degrau: 0 };
  let hdSoComFlag;
  ${flag}
  ${mutante ? registro.replace('[game._mapId]', '[undefined]') : registro}
  ${politica}
  return { kitHD, nivelHDAgora };
`);

const id = 'corrego';
const caminho = './map_corrego_hd.js';
const exportacao = 'aplicaCorregoHD';
const mapId = seleciona(mapaDaSessao, mapasDoMenu, resolveMapId, { map: 'praca_poderes', mapPinned: true }, id);
const game = bootGame(mapId, {
  textures: initTextures(), ctf: !!MAPS[mapId].ctfMode, settings: { allyBots: 0, enemyBots: 0 },
});

try {
  assert.equal(game._mapId, id, 'O Game deve nascer com o ID selecionado no carrossel');
  const casos = [];
  for (const search of ['', '?hd=1']) {
    const { kitHD, nivelHDAgora } = decide(game, { search }, nivelHD);
    const imports = [], aplicacoes = [];
    const simulacao = () => ({ pronto: Promise.resolve() });
    const controle = controleHD({
      kit: kitHD,
      nivel: nivelHDAgora,
      importa: async (url) => {
        imports.push(url);
        return { [exportacao]: simulacao };
      },
      aplica: (fn, nivel) => {
        aplicacoes.push({ fn, nivel });
        return fn?.();
      },
    });
    controle.solta();
    const resultado = await controle.pronto(undefined, () => {});
    console.log(JSON.stringify({
      search, mapId: game._mapId, kit: kitHD ?? null,
      nivel: nivelHDAgora(), imports, aplicacoes: aplicacoes.length, resultado,
    }));
    casos.push({ kitHD, nivel: nivelHDAgora(), imports, aplicacoes, simulacao, resultado });
  }
  const [normal, forcado] = casos;
  assert.deepEqual(normal.imports, []);
  assert.deepEqual(normal.aplicacoes, []);
  assert.equal(normal.resultado, 'sem-kit');
  assert.deepEqual(forcado.imports, [caminho], 'HD-MENU: o ID selecionado deve acionar o kit do Córrego com ?hd=1');
  assert.deepEqual(forcado.aplicacoes, [{ fn: forcado.simulacao, nivel: HD_COMPLETO }]);
  assert.equal(forcado.resultado, 'pronto');
  assert.deepEqual(normal.kitHD && [normal.kitHD[0], normal.kitHD[1]], [caminho, exportacao],
    'HD-MENU: o ID selecionado deve resolver o registro mesmo com HD inativo');
  assert.equal(normal.nivel, 0);
  assert.equal(forcado.nivel, HD_COMPLETO);
} finally {
  game.dispose();
}
