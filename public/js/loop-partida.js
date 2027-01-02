import { frase } from './i18n.js';

const PASSO_TETO = 4;

export function avancarQuadro(dtReal, atualizar) {
  let resto = dtReal;
  for (let n = 0; n < PASSO_TETO && resto > 1e-6; n++) {
    const passo = Math.min(0.05, resto);
    resto -= passo;
    const ultimo = resto <= 1e-6 || n === PASSO_TETO - 1;
    // #295: o último passo desenha e entrega ao objetivo o tempo que a física descartou.
    atualizar(passo, ultimo, passo + (ultimo ? resto : 0));
  }
}

export function avancarPartida(game, dt, dtObjetivo) {
  // Escalar dt aqui afeta física, tiro e rede (BUG-142).
  game.time += dt;
  if (game.online) game._mp?.applySnapshot();
  if (game.online) {
    // O servidor é o único árbitro da rodada online.
  } else if (game.state === 'countdown' && game.time >= game.stateUntil) {
    game.state = 'live';
    game._banner(frase('valendo'), 'A treta está liberada');
  } else if (game.state === 'live') {
    if (game.objective) {
      game.objective.update(dt, dtObjetivo);
      if (game.world.mode === 'escort' && game.state === 'live') {
        game.timeLeft -= dt;
        if (game.timeLeft <= 0) game._endRound(game.objective.state?.winner || 'E');
      }
    } else if (game.ctf) {
      game._updateCTF(dt);
      game.ctfMatchLeft -= dt;
      // _updateCTF pode fechar a rodada neste passo.
      if (game.state === 'live' && (game._roundOverPedido || game.ctfMatchLeft <= 0)) {
        game._roundOverPedido = false;
        game._endRound();
      }
    } else {
      game.timeLeft -= dt;
      if (game.timeLeft <= 0) game._endRound();
    }
  } else if (game.state === 'roundEnd' && game.time >= game.stateUntil) {
    if (game._fimDaPartida()) game._endMatch();
    else game._startRound();
  }
  if (!game.dedicated) game._updatePlayer(dt);
  else if (game.vm && game.vm.root) game.vm.root.visible = false;
  if (game._recorder && game._recordEnabled) {
    game._recorder.tick(dt);
    if (game._recorder.count >= 300) game._flushTraining();
  }
  for (const b of game.bots) game._updateBot(b, dt);
  game.objective?.updatePresentation(dt);
  if (game.espectando()) game._mp.cameraEspectador();
  game._updatePickups();
  game._updateFx(dt);
  game._updateDoors(dt);
  game._updateGrenades(dt);
}
