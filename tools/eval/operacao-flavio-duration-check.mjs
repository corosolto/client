import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { Game, PCHAR, initTextures, montaHud, renderer, sfx, seedRandom } from './harness.mjs';
import { OperacaoFlavio } from '../../public/js/mode_operacao_flavio.js';
import { copiaDoJogo } from './lib/codigo-do-jogo.mjs';

const mutant = process.argv.find(arg => arg.startsWith('--mutante='))?.split('=')[1] || null;
const mutations = {
  'final-cortado': ['this.stateUntil = this.time + (objectiveResult?.duration || 4.5);', 'this.stateUntil = this.time + 4.5;'],
  'final-fixo': ['this.stateUntil = this.time + (objectiveResult?.duration || 4.5);', 'this.stateUntil = this.time + 9;'],
  'normal-cortado': ['this.stateUntil = this.time + (objectiveResult?.duration || 4);', 'this.stateUntil = this.time + 4;'],
};
const TIMEOUT_ESCOLTA = ["game._endRound(game.objective.state?.winner || 'E')", "game._endRound('E')"];
let GameDoTimeout = Game;
if (mutant === 'timeout-fixo') {
  const importar = copiaDoJogo([TIMEOUT_ESCOLTA], ['loop-partida.js']);
  ({ Game: GameDoTimeout } = await importar('partida-na-tela.js'));
  console.log('Mutação aplicada: ' + mutant);
} else if (mutant) {
  assert.ok(Object.hasOwn(mutations, mutant), 'mutante conhecido');
  const [before, after] = mutations[mutant], source = Game.prototype._endRound.toString();
  assert.equal(source.split(before).length - 1, 1, 'mutação tem alvo real único');
  Game.prototype._endRound = runInNewContext('({' + source.replace(before, after) + '})._endRound', { PACE: false, avisa: () => {} });
  console.log('Mutação aplicada: ' + mutant);
}
const failures = [];
let cases = 0;
for (const final of [false, true]) for (const winner of ['E', 'B']) {
  for (const kind of ['flavio', 'legacy', 'empty']) {
    cases++;
    const expected = kind === 'flavio' ? 9 : final ? 4.5 : 4;
    let startedAt = null;
    const state = {}, scope = { state, vip: { alive: true }, deathAnnounced: false };
    const game = {
      roundKills: { E: 0, B: 0 }, roundsWon: { E: 0, B: 0 }, ctf: false,
      time: 123, player: { scoped: true }, playerTeam: 'E', killsToWin: Infinity,
      el: { scope: { classList: { remove() {} } } },
      _radioUi() {}, _showScoreboard() {}, _ensureDolly() {}, _resultadoDaRodada() {},
      _roundWinnerVoice() {}, _voiceKey() { return ''; }, _teamName(team) { return team; },
      _fimDaPartida() { return final; }, sfx: { roundSound() { return true; } },
    };
    game.objective = kind === 'legacy' ? null : {
      roundResult(team) { return kind === 'empty' ? {} : OperacaoFlavio.prototype.roundResult.call(scope, team); },
      startCinematic() { startedAt = game.stateUntil; },
    };
    const clause = `${kind} ${final ? 'final' : 'intermediária'} ${winner}`;
    try {
      Game.prototype._endRound.call(game, winner);
      assert.equal(game.state, 'roundEnd');
      assert.equal(game.stateUntil - game.time, expected, 'duração do estado de rodada');
      if (kind === 'flavio') {
        assert.equal(startedAt - game.time, 9, 'apresentação inicia com contrato de nove segundos');
        assert.equal(state.winner, winner, 'vencedor continua autoritativo');
      }
      console.log('✓ ' + clause);
    } catch (error) {
      failures.push({ clause, type: error.name, message: error.message });
      console.error('✗ ' + clause + ': ' + error.name + ': ' + error.message.split('\n')[0]);
    }
  }
}
{
  cases++;
  const clause = 'timeout usa o veredito do objetivo';
  let jogo;
  try {
    seedRandom(4103);
    jogo = new GameDoTimeout({
      renderer, textures: initTextures(renderer), sfx, montaHud,
      settings: { bots: 2, quality: 'low', difficulty: 'normal', sens: 1 },
      playerCharId: PCHAR, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B', nickname: 'DURATION',
      mapId: 'operacao_flavio', testMode: true, dedicated: true, onQuit() {}, onMatchEnd() {},
    });
    jogo._startRound();
    jogo.state = 'live';
    jogo.timeLeft = .01;
    jogo.objective.update = () => { jogo.objective.state.winner = 'B'; };
    jogo.update(.02, false, .05);
    assert.equal(jogo.timeLeft, -.01, 'relógio da escolta esgota pelo passo de simulação');
    assert.equal(jogo.state, 'roundEnd');
    assert.equal(jogo.roundsWon.B, 1, 'veredito do objetivo vence no timeout');
    console.log('✓ ' + clause);
  } catch (error) {
    failures.push({ clause, type: error.name, message: error.message });
    console.error('✗ ' + clause + ': ' + error.name + ': ' + error.message.split('\n')[0]);
  } finally {
    jogo?.dispose();
  }
}
console.log(JSON.stringify({ mutant, cases, failed: failures }));
if (failures.length) process.exitCode = 1;
