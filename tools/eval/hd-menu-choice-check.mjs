import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bootGame, initTextures } from './harness.mjs';
import { MAPS, mapaDaSessao, mapasDoMenu, resolveMapId } from '../../public/js/maps.js';
import { controleHD, HD_COMPLETO, nivelHD } from '../../public/js/hd_kit.js';

const main = readFileSync(new URL('../../public/js/main.js', import.meta.url), 'utf8');
const mutante = process.argv.find((arg) => arg.startsWith('--mutar='))?.slice('--mutar='.length);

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
const montagem = extrai(/^(  window\.__game = game;\n(?=  \/\* RÉGUA:launch-race nascimento fim)[\s\S]*?)^  \/\* Resto das armas/m, 'montagem HD');
const mensagens = {
  kit: 'HD-MENU: o controlador deve receber o kit do mapa selecionado',
  solta: 'HD-MENU: o lançamento deve liberar a carga do kit',
  importa: 'HD-MENU: o importador deve pedir o módulo do mapa selecionado',
  padrao: 'HD-MENU: o mapa deve abrir em HD sem query string',
  desliga: 'HD-MENU: ?hd=0 deve manter o mapa base',
};
const mutantes = new Map([
  ['sem-id-no-registro', ['[game._mapId]', '[undefined]', mensagens.kit]],
  ['lajes-ausente', ["lajes: ['./map_lajes_hd.js', 'aplicaLajesHD', {}],", '', mensagens.kit]],
  ['lajes-volta-a-flag', ["lajes: ['./map_lajes_hd.js', 'aplicaLajesHD', {}],",
    "lajes: ['./map_lajes_hd.js', 'aplicaLajesHD', {}, 'so-com-flag'],", mensagens.padrao]],
  ['lajes-modulo-errado', ["lajes: ['./map_lajes_hd.js'", "lajes: ['./map_corrego_hd.js'", mensagens.kit]],
  ['kit-nulo', ['kit: kitHD, importa:', 'kit: null, importa:', mensagens.kit]],
  ['sem-solta', ['  hdCtl.solta();\n', '', mensagens.solta]],
  ['importa-errado', ['import(kitHD[0])', 'import(kitHD[1])', mensagens.importa]],
]);

function substituiUmaVez(fonte, original, substituto) {
  assert.equal(fonte.split(original).length, 2, `Esperada uma âncora na montagem HD: ${original}`);
  return fonte.replace(original, substituto);
}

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

function compilaMontagem(nome) {
  let fonte = montagem;
  if (nome !== undefined) {
    assert.ok(mutantes.has(nome), `Mutante desconhecido: ${nome}`);
    const [original, substituto] = mutantes.get(nome);
    fonte = substituiUmaVez(fonte, original, substituto);
  }
  fonte = substituiUmaVez(fonte, 'import(', 'importaSimulado(');
  return new Function('game', 'window', 'location', 'nivelHD', 'controleHD', 'importaSimulado', `
    const COMPAT_MODE = false, ADAPTATIVA = false, hdContido = false, escada = { degrau: 0 };
    const meuLancamento = 1, lancamentoPerdeu = (n) => n !== 1;
    let hdSoComFlag, hdCtl, hdSegura;
    ${flag}
    ${politica}
    ${fonte}
    return { hdCtl, hdSegura, nivel: nivelHDAgora() };
  `);
}

async function verificaMapa(id, caminho, exportacao) {
const mapId = seleciona(mapaDaSessao, mapasDoMenu, resolveMapId, { map: 'praca_poderes', mapPinned: true }, id);
const game = bootGame(mapId, {
  textures: initTextures(), ctf: !!MAPS[mapId].ctfMode, settings: { allyBots: 0, enemyBots: 0 },
});

async function verifica(nome) {
  const monta = compilaMontagem(nome);
  const casos = [];
  for (const search of ['', '?hd=1', '?hd=0']) {
    const imports = [], aplicacoes = [];
    const janela = { __kitHD: null };
    const handle = { pronto: Promise.resolve() };
    const simulacao = (scene, renderer, opcoes) => {
      aplicacoes.push({ scene, renderer, opcoes });
      return handle;
    };
    let kit;
    const criaControle = (config) => {
      kit = config.kit;
      return controleHD(config);
    };
    const importaSimulado = async (url) => {
      imports.push(url);
      return url === caminho ? { [exportacao]: simulacao } : {};
    };
    const { hdCtl, hdSegura, nivel } = monta(game, janela, { search }, nivelHD, criaControle, importaSimulado);
    const resultado = await hdCtl.pronto(undefined, () => {});
    console.log(JSON.stringify({
      search, mapId: game._mapId, kit: kit ?? null, nivel, hdSegura, imports,
      aplicacoes: aplicacoes.length, resultado,
    }));
    assert.deepEqual(kit?.slice(0, 2), [caminho, exportacao], mensagens.kit);
    casos.push({ nivel, hdSegura, imports, aplicacoes, resultado, publicado: janela.__kitHD, handle });
  }
  const [normal, forcado, desligado] = casos;
  assert.equal(normal.nivel, HD_COMPLETO, mensagens.padrao);
  for (const caso of [normal, forcado]) {
    assert.equal(caso.nivel, HD_COMPLETO);
    assert.equal(caso.hdSegura, true);
    assert.equal(caso.imports.length, 1, mensagens.solta);
    assert.deepEqual(caso.imports, [caminho], mensagens.importa);
    assert.equal(caso.aplicacoes.length, 1);
    const [{ scene, renderer, opcoes }] = caso.aplicacoes;
    assert.equal(scene, game.scene);
    assert.equal(renderer, game.renderer);
    assert.deepEqual(opcoes, { nivel: HD_COMPLETO });
    assert.equal(caso.publicado, caso.handle);
    assert.equal(caso.resultado, 'pronto');
  }
  assert.equal(desligado.nivel, 0, mensagens.desliga);
  assert.equal(desligado.hdSegura, false);
  assert.deepEqual(desligado.imports, []);
  assert.equal(desligado.publicado, null);
}

try {
  assert.equal(game._mapId, id, 'O Game deve nascer com o ID selecionado no carrossel');
  await verifica(mutante);
  if (process.argv.includes('--mutantes')) {
    for (const [nome, [, , mensagem]] of mutantes) {
      if (nome.startsWith('lajes-') && id !== 'lajes') continue;
      await assert.rejects(verifica(nome), (erro) =>
        erro.code === 'ERR_ASSERTION' && erro.message.split('\n')[0] === mensagem, nome);
      console.log(`Mutante rejeitado (${nome}): ${mensagem}`);
    }
  }
} finally {
  game.dispose();
}

}

await verificaMapa('velho_oeste', './map_sertao_hd.js', 'aplicaSertaoHD');
await verificaMapa('corrego', './map_corrego_hd.js', 'aplicaCorregoHD');
await verificaMapa('lajes', './map_lajes_hd.js', 'aplicaLajesHD');
