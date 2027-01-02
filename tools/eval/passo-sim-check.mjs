/* RÉGUA DO PASSO DE SIMULAÇÃO — o que pode e o que não pode rodar num passo que NÃO desenha.

   O laço do navegador fatia um frame longo em até 4 passos de ≤ 50 ms e **só o último desenha**
   (`public/js/loop-partida.js`, PASSO_TETO). O comentário que criou esse desenho diz para o que ele
   serve: não multiplicar o custo de GPU em FPS baixo. Só que o corte protege apenas o render —
   tudo que acontece ANTES do `if (!render) return` roda de novo a cada passo.

   Aí mora um custo que ninguém vê: a 5 FPS, o quadro real leva 200 ms, o laço executa os 4
   passos, e o radar redesenha um Canvas2D de 150×150 QUATRO VEZES para um único quadro exibido
   — com dois gradientes radiais novos por chamada e `shadowBlur` sobre até 15 blips. Desenhar
   pixel que ninguém vai ver é o oposto do que o teto de passos foi criado para fazer, e o preço
   sobe justamente na máquina que já está no limite.

   Esta régua cobra a fronteira: o que é DESENHO fica depois do gate; o que é ESTADO fica antes.

   Uso: node tools/eval/passo-sim-check.mjs
        node tools/eval/passo-sim-check.mjs --base=origin/staging
        node tools/eval/passo-sim-check.mjs --mutar=inverte-hud-radar
        node tools/eval/passo-sim-check.mjs --mutar=antes-do-portao   # devolve o estado anterior
        node tools/eval/passo-sim-check.mjs --mutar=sem-render-teto
        node tools/eval/passo-sim-check.mjs --mutar=sem-relogio-objetivo
*/
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game, initTextures, montaHud, renderer, sfx, PCHAR, seedRandom } from './harness.mjs';
import { avancarQuadro } from '../../public/js/loop-partida.js';
import { Game as Regra } from '../../public/js/game.js';
import { copiaDoJogo } from './lib/codigo-do-jogo.mjs';

const MUTAR = (process.argv.slice(2).find((a) => a.startsWith('--mutar=')) || '').split('=')[1] || '';

let ok = 0, falhas = 0;
const cobra = (c, m) => { if (c) { ok++; console.log(`  ok   ${m}`); } else { falhas++; console.log(`  FALHA ${m}`); } };

let quadro = avancarQuadro;
if (MUTAR === 'sem-render-teto') {
  const loopSrc = readFileSync(new URL('../../public/js/loop-partida.js', import.meta.url), 'utf8');
  const teto = loopSrc.match(/^const PASSO_TETO = \d+;/m)?.[0];
  const original = avancarQuadro.toString();
  const alterado = original.replace('resto <= 1e-6 || n === PASSO_TETO - 1', 'resto <= 1e-6');
  if (!teto || alterado === original) throw new Error('Mutação sem-render-teto não aplicada');
  quadro = new Function(teto + '\nreturn (' + alterado + ');')();
  console.log('\n  [MUTANTE: sem-render-teto] — a régua TEM que reprovar');
}
const casos = [
  [0, []], [1e-7, []], [0.016, [0.016]], [0.05, [0.05]],
  [0.1, [0.05, 0.05]], [0.12, [0.05, 0.05, 0.02]],
  [0.2, [0.05, 0.05, 0.05, 0.05]],
  [0.201, [0.05, 0.05, 0.05, 0.05]],
  [0.3, [0.05, 0.05, 0.05, 0.05]],
  [0.8, [0.05, 0.05, 0.05, 0.05]], [1, [0.05, 0.05, 0.05, 0.05]],
];
console.log('\n· laço de produção: desenho no último passo, inclusive ao esgotar o teto');
let passosNoTeto = 0;
quadro(0.8, () => { passosNoTeto++; });
cobra(passosNoTeto === 4, `PASSO5 · orçamento físico original de quatro passos (${passosNoTeto})`);
for (const [dt, esperado] of casos) {
  const chamadas = [];
  quadro(dt, (passo, render) => chamadas.push({ passo, render }));
  const renders = chamadas.filter((c) => c.render).length;
  cobra(chamadas.length === esperado.length && chamadas.every((c, i) => Math.abs(c.passo - esperado[i]) < 1e-12),
    `PASSO6 · dt=${dt}s mantém os passos físicos [${chamadas.map((c) => c.passo.toFixed(3)).join(', ')}]`);
  cobra(renders === (esperado.length ? 1 : 0) && (!esperado.length || chamadas.at(-1).render === true),
    `PASSO7 · dt=${dt}s desenha só no último passo (${renders} render)`);
}

const TEX = initTextures();
function novaPartida(Classe) {
  seedRandom(4242);
  const partida = new Classe({
    renderer, textures: TEX, sfx, montaHud,
    settings: { bots: 5, quality: 'low', difficulty: 'normal', sens: 1 },
    playerCharId: PCHAR, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B',
    nickname: 'REGUA', mapId: 'praca_poderes', ctf: false, testMode: true,
    onQuit() {}, onMatchEnd() {},
  });
  partida._ensureDolly = () => {};
  partida.start ? partida.start() : partida._startRound();
  partida.scene.updateMatrixWorld(true); partida.world.root.updateMatrixWorld(true);
  return partida;
}
const game = novaPartida(Game);

/* CONTADORES. Envolve os dois métodos e o contexto 2d do radar; o stub de canvas do harness já
   é um Proxy de no-ops, então contar chamada nele é de graça e não muda o que o jogo faz. */
const conta = { radar: 0, hud: 0, desenho: 0 };
const OPS_DE_DESENHO = new Set([
  'clearRect', 'fillRect', 'drawImage', 'stroke', 'fill', 'fillText', 'strokeText',
  'createRadialGradient', 'createLinearGradient', 'arc', 'rect', 'beginPath',
]);
const radar0 = game._updateRadar.bind(game);
game._updateRadar = () => { conta.radar++; return radar0(); };
const hud0 = game._updateHud.bind(game);
game._updateHud = () => { conta.hud++; return hud0(); };
if (game.hud.radar.ctx) {
  const ctx0 = game.hud.radar.ctx;
  game.hud.radar.ctx = new Proxy(ctx0, {
    get(t, k) {
      const v = Reflect.get(t, k);
      if (typeof v === 'function' && OPS_DE_DESENHO.has(k)) {
        return (...a) => { conta.desenho++; return v.apply(t, a); };
      }
      return v;
    },
    set(t, k, v) { return Reflect.set(t, k, v); },
  });
}

/* MUTANTE: reproduz o estado anterior POR FORA do jogo — chama HUD e radar em todo passo, como
   fazia quando as duas linhas ficavam acima do `if (!render) return`. Sem gancho em produção. */
if (MUTAR === 'antes-do-portao') {
  const update0 = game.update.bind(game);
  game.update = (dt, render, dtObjetivo) => {
    if (!render) { game._updateHud(); game._updateRadar(); }
    return update0(dt, render, dtObjetivo);
  };
  console.log('\n  [MUTANTE: antes-do-portao] — a régua TEM que reprovar');
}

const zera = () => { conta.radar = 0; conta.hud = 0; conta.desenho = 0; };
const DT = 0.05;   // o passo máximo do laço do navegador

// aquece: o primeiro quadro monta cache (a planta do radar é um offscreen memoizado)
game.update(DT, true);
zera();

// A fronteira dentro do Game também precisa preservar três passos sem desenho e um com desenho.
game.update(DT, false);
game.update(DT, false);
game.update(DT, false);
const semDesenho = { radar: conta.radar, hud: conta.hud, desenho: conta.desenho };
game.update(DT, true);
const total = { radar: conta.radar, hud: conta.hud, desenho: conta.desenho };

console.log('\n· o que roda num passo que NÃO desenha (3 passos + 1 com desenho)');
console.log(`  radar: ${semDesenho.radar} chamadas sem desenho, ${total.radar} no total`);
console.log(`  hud:   ${semDesenho.hud} chamadas sem desenho, ${total.hud} no total`);
console.log(`  ops de canvas: ${semDesenho.desenho} sem desenho, ${total.desenho} no total\n`);

cobra(semDesenho.radar === 0,
  `PASSO1 · o radar não redesenha em passo sem render (${semDesenho.radar} chamadas em 3 passos)`);
cobra(semDesenho.desenho === 0,
  `PASSO2 · nenhuma operação de Canvas2D em passo sem render (${semDesenho.desenho} operações)`);
cobra(semDesenho.hud === 0,
  `PASSO3 · o HUD não é reescrito em passo sem render (${semDesenho.hud} chamadas em 3 passos)`);
/* A contraprova: o quadro que DESENHA tem que continuar desenhando. Uma régua que só cobra
   "não faça" é satisfeita apagando a função. */
cobra(total.radar >= 1 && total.desenho > 0,
  `PASSO4 · o quadro que desenha continua desenhando (${total.radar} radar, ${total.desenho} ops)`);

zera();
const tempo0 = game.time, frames0 = game._rafFrames || 0;
const main = readFileSync(new URL('../../public/js/main.js', import.meta.url), 'utf8');
const ramoDoNavegador = (fonte) => fonte.match(/^  if \(game && !game\.preparando && !csOpen[^\n]*[\s\S]*?(?= else if \(!game\))/m)?.[0];
const adaptadorDe = (fonte) => fonte.match(/^function atualizarPartida\([^\n]*\) \{[\s\S]*?^\}/m)?.[0];
let adaptador = adaptadorDe(main);
const ramo = ramoDoNavegador(main);
if (!adaptador || !ramo) throw new Error('Ramo de partida do navegador não encontrado');
if (MUTAR === 'sem-relogio-objetivo') {
  const alterado = adaptador.replace('game.update(dt, render, dtObjetivo);', 'game.update(dt, render, dt);');
  if (alterado === adaptador) throw new Error('Mutação sem-relogio-objetivo não aplicada');
  adaptador = alterado;
}
const quadroDoNavegador = new Function('game', 'dtReal', 'avancarQuadro', 'csOpen', 'hdPartida', adaptador + '\n' + ramo);
const avancarNoNavegador = (dt) => quadroDoNavegador(game, dt, quadro, false, { segura: false });
avancarNoNavegador(0.3);
cobra(Math.abs(game.time - tempo0 - 0.2) < 1e-12,
  `PASSO8 · frame de 300ms simula só os 200ms originais (${(game.time - tempo0).toFixed(3)}s)`);
cobra(game._rafFrames - frames0 === 1 && conta.hud === 1 && conta.radar === 1 && conta.desenho > 0,
  `PASSO9 · laço real desenha um quadro/HUD/radar em 300ms (${game._rafFrames - frames0} quadro, ${conta.hud} HUD, ${conta.radar} radar)`);

const deltasObjetivo = [];
game.state = 'live';
game.objective = {
  update(dt, dtOnda = dt) { deltasObjetivo.push(dtOnda); },
  updateBot() { return true; },
  updatePresentation() {},
};
avancarNoNavegador(0.8);
const esperadoObjetivo = [0.05, 0.05, 0.05, 0.65];
cobra(deltasObjetivo.length === esperadoObjetivo.length
  && deltasObjetivo.every((dt, i) => Math.abs(dt - esperadoObjetivo[i]) < 1e-12),
  `PASSO10 · o objetivo recebe os 800 ms reais com o excedente no último passo (${deltasObjetivo.join(', ')}s)`);
game.setPaused(true);
avancarNoNavegador(0.8);
cobra(deltasObjetivo.length === 4, 'PASSO11 · quadro em pausa não avança o objetivo');

function ordemDoQuadro(Classe, pos, render = true) {
  const ordem = [];
  const marca = (nome) => () => { ordem.push(nome); };
  const g = Object.create(Classe.prototype);
  const nada = () => {};
  const comTempo = (nome) => (dt, alvo) => {
    assert.equal(dt, DT, nome + ' recebe o passo físico');
    if (nome === 'mapa') assert.equal(alvo, 4 * DT);
    if (nome === 'ambiente' || nome === 'som') assert.equal(alvo, g.player.pos);
    ordem.push(nome);
  };
  const som = {};
  Object.assign(g, {
    time: 3 * DT, state: 'countdown', stateUntil: 1, bots: [], espectando: () => false,
    _updatePlayer: nada, _updatePickups: nada, _updateFx: nada, _updateDoors: nada, _updateGrenades: marca('granadas'),
    camera: { position: { x: 0, z: 0 } }, player: { pos: {} }, scene: {}, vmScene: {}, vmCamera: {},
    _mapId: 'teste', sfx: pos ? { pack: { mapSoundscapes: { teste: som } } } : {},
    world: {
      root: { userData: { get __cortes() { ordem.push('cortes'); return []; } } },
      ambience: { update: comTempo('ambiente') }, sound: pos ? {} : som, update: comTempo('mapa'),
    },
    _updateHud: marca('HUD'), _updateRadar: marca('radar'), _sincronizarArmaduraVisual: marca('armadura'),
    el: { lockHint: { classList: { toggle: marca('ponteiro') } }, crosshair: { style: { set display(v) { ordem.push('mira=' + v); } } } },
    testMode: true, _zoomFov: nada, _lente: { aberta: 1, desenha: marca('lente') },
    renderer: {
      __postPatched: pos, clearDepth: marca('profundidade'),
      set autoClear(v) { ordem.push('autoClear=' + v); },
      render(cena, camera) {
        assert.equal(camera, cena === g.scene ? g.camera : g.vmCamera);
        ordem.push(cena === g.scene ? 'mundo' : cena === g.vmScene ? 'arma' : '?');
      },
    },
    _flashCapturar: true, _tickCegueiraJogador: marca('flash'), _capturarRetida: marca('captura'),
    _tickDolly: comTempo('Dolly'),
  });
  let audio;
  Object.defineProperty(g, 'soundscape', {
    get: () => audio,
    set(v) {
      assert.equal(v.state.config, som);
      ordem.push('criarSom');
      audio = v;
      audio.update = comTempo('som');
    },
  });
  Object.defineProperty(g, '_rafFrames', { set(v) { ordem.push('quadro=' + v); } });
  g.update(DT, render, esperadoObjetivo.at(-1));
  return ordem;
}

let Tela = Game;
if (MUTAR === 'inverte-hud-radar') {
  const importar = copiaDoJogo([['this._updateHud();\n    this._updateRadar();', 'this._updateRadar();\n    this._updateHud();']]);
  ({ Game: Tela } = await importar('partida-na-tela.js'));
}
const ordens = [false, true].map((pos) => ordemDoQuadro(Tela, pos));
for (const [i, ordem] of ordens.entries()) {
  const esperado = ['granadas', 'cortes', 'HUD', 'radar', 'armadura', 'ponteiro', 'quadro=1', 'lente', 'mira=none', 'mundo',
    ...(i ? [] : ['autoClear=false', 'profundidade', 'arma', 'autoClear=true']),
    'flash', 'captura', 'Dolly', 'ambiente', 'criarSom', 'som', 'mapa'];
  cobra(ordem.join() === esperado.join(), `PASSO12 · ${i ? 'com' : 'sem'} pós: ${ordem.join(' → ')}`);
}
cobra(ordemDoQuadro(Tela, false, false).join() === 'granadas', 'PASSO13 · passo sem render não apresenta o quadro');
cobra(ordemDoQuadro(Regra, false).join() === 'granadas', 'PASSO14 · Game puro não apresenta o quadro');

const base = process.argv.find((arg) => arg.startsWith('--base='))?.slice(7);
if (base) {
  const { execFileSync } = await import('node:child_process');
  const { criarHorda, passoHorda } = await import('../../public/js/mode_javaporcos.js');
  const original = (file) => execFileSync('git', ['show', `${base}:public/js/${file}`], { encoding: 'utf8' });
  const mainOriginal = original('main.js');
  const ramoOriginal = ramoDoNavegador(mainOriginal);
  const adaptadorOriginal = adaptadorDe(mainOriginal);
  const inicio = adaptadorOriginal || mainOriginal.match(/^const PASSO_TETO = \d+;/m)?.[0];
  assert.ok(ramoOriginal && inicio, 'ramo do navegador na base');
  const quadroOriginal = new Function('game', 'dtReal', 'avancarQuadro', 'csOpen', 'hdPartida', inicio + '\n' + ramoOriginal);
  const arquivos = ['game.js', 'partida-na-tela.js', 'mapquality.js', 'mapprops.js'];
  if (original('partida-na-tela.js').includes('./quadro-da-partida.js')) arquivos.push('quadro-da-partida.js');
  if (adaptadorOriginal) arquivos.push('loop-partida.js');
  const importarOriginal = copiaDoJogo(arquivos.map((nome) => [
    readFileSync(new URL('../../public/js/' + nome, import.meta.url), 'utf8'), original(nome),
  ]), ['loop-partida.js', 'mapquality.js', 'mapprops.js']);
  const loopOriginal = adaptadorOriginal ? (await importarOriginal('loop-partida.js')).avancarQuadro : null;
  const { Game: GameOriginal } = await importarOriginal('partida-na-tela.js');
  assert.deepEqual(ordens, [false, true].map((pos) => ordemDoQuadro(GameOriginal, pos)), 'A/B preserva a ordem de apresentação');
  const medir = (Classe, avancar, loop) => {
    const partida = novaPartida(Classe);
    try {
      partida.state = 'live';
      const state = criarHorda();
      const passos = [];
      partida.objective = {
        state,
        update(dt, dtObjetivo) {
          passos.push({ dt, dtObjetivo });
          passoHorda(state, dt, dtObjetivo);
        },
        updateBot: () => true,
        updatePresentation() {},
      };
      return casos.map(([dtReal]) => {
        const tempo = partida.time, relogio = state.clock, frames = partida._rafFrames || 0;
        avancar(partida, dtReal, loop, false, { segura: false });
        return { dtReal, fisica: partida.time - tempo, objetivo: state.clock - relogio,
          renders: (partida._rafFrames || 0) - frames, passos: passos.splice(0) };
      });
    } finally { partida.dispose(); }
  };
  const antes = medir(GameOriginal, quadroOriginal, loopOriginal), depois = medir(Game, quadroDoNavegador, quadro);
  assert.deepEqual(depois, antes, 'A/B preserva os deltas de física e objetivo e o número de renders');
  for (const { dtReal, fisica, objetivo, renders, passos } of depois) {
    console.log(`A/B ${dtReal}s · física ${fisica.toFixed(7)}s · objetivo ${objetivo.toFixed(7)}s · ${renders} render · deltas [${passos.map(({ dtObjetivo }) => Number(dtObjetivo.toFixed(7))).join(', ')}]s`);
  }
}

console.log(`\n${falhas ? 'REPROVADO' : 'APROVADO'} — ${ok} ok, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
