export function criarObjetivoBeco(game) {
  const { aviso, encontro } = game.world.pontos;
  const state = { fase: 'aviso', winner: null };
  const hint = document.createElement('div');
  hint.id = 'beco-objetivo';
  Object.assign(hint.style, { position: 'absolute', top: '108px', left: '50%', transform: 'translateX(-50%)',
    background: '#182b2e', color: '#fff', padding: '7px 12px', borderRadius: '4px', pointerEvents: 'none' });
  game.el.hud.appendChild(hint);
  const title = () => state.winner === game.playerTeam ? 'ENCONTRO CONFIRMADO' : 'TEMPO ESGOTADO';
  const refresh = () => {
    hint.textContent = state.fase === 'aviso' ? 'E · Ativar o aviso do mercado'
      : state.fase === 'encontro' ? 'E · Confirmar o ponto de encontro na saída leste' : title();
  };
  function canInteract() {
    if (game.state !== 'live' || !game.player.alive || state.fase === 'resultado') return false;
    const goal = state.fase === 'aviso' ? aviso : encontro;
    const p = game.player.pos;
    return Math.hypot(p.x - goal.x, p.y - goal.y, p.z - goal.z) <= .85;
  }
  function finish(winner) {
    state.fase = 'resultado';
    state.winner = winner;
    refresh();
    game._endRound(winner);
  }
  return {
    state,
    prepareRound() { state.fase = 'aviso'; state.winner = null; refresh(); },
    roundIntro: () => 'Ative o aviso do mercado e confirme o ponto de encontro',
    roundResult: () => ({ title: title(), detail: state.winner === game.playerTeam
      ? 'Aviso ativado e ponto de encontro confirmado.' : 'A confirmação ficou pendente.' }),
    fraseDoFim: title,
    canInteract,
    onPlayerLand() {
      const p = game.player;
      if (game.state !== 'live' || Number.isFinite(game.world.navGroundHeightAt(p.pos.x, p.pos.z))) return;
      const { x, y, z, yaw, pitch } = game.cenario;
      game._releaseInput();
      p.pos.set(x, y, z);
      p.vel.set(0, 0, 0);
      p.yaw = yaw;
      p.pitch = pitch;
      p.jumpBufferedUntil = 0;
      p.landDip = 0;
    },
    interagir() {
      if (!canInteract()) return false;
      if (state.fase === 'aviso') { state.fase = 'encontro'; refresh(); }
      else if (state.fase === 'encontro') finish(game.playerTeam);
      return true;
    },
    update(dt) {
      game.timeLeft -= dt;
      if (game.timeLeft <= 0) finish(game.playerTeam === 'E' ? 'B' : 'E');
    },
    updateBot() { return false; },
    botDestination(b) {
      if (b.team !== game.playerTeam) return null;
      return { x: encontro.x, z: encontro.z, centerX: encontro.x, centerZ: encontro.z,
        leash: 2.5, slotRadius: .65, repath: 1.5 };
    },
    startCinematic() {},
    updatePresentation() {},
    dispose() { hint.remove(); },
  };
}
