/* Partida headless com o sorteio das REGRAS semeado à parte do Math.random do visual,
   transcrita quadro a quadro. Fonte única de quem compara partidas. */
import { createHash } from 'node:crypto';
import { Game, PCHAR, renderer, seedRandom, sfx } from '../harness.mjs';

const DT = 1 / 60;

export const CENARIOS = Object.freeze([
  Object.freeze({ nome: 'rodadas', mapId: 'praca_poderes' }),
  Object.freeze({ nome: 'ctf', mapId: 'praca_poderes', ctf: true }),
  Object.freeze({ nome: 'javaporcos', mapId: 'invasao_javaporcos' }),
  Object.freeze({ nome: 'flavio', mapId: 'operacao_flavio' }),
  Object.freeze({ nome: 'jogador', mapId: 'praca_poderes', jogador: true, segundos: 130 }),
]);

export function sorteioComSemente(semente) {
  let s = semente >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/* Sem mãos no teclado o jogador fica parado e metade do game.js não roda (tiro, recarga,
   troca, granada, fim de rodada). Este entra pelos mesmos tratadores de tecla e mouse. */
const TECLAS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'KeyR', 'KeyQ', 'KeyE', 'KeyI'];
const MOVIMENTOS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'ShiftLeft', 'Space'];
function jogadorRoteirizado(game, fluxo) {
  const tecla = (code) => ({ code, preventDefault() {} });
  const escolhe = (lista) => lista[(fluxo() * lista.length) | 0];
  let segurando = [];
  return (quadro) => {
    const p = game.player;
    const alvo = game.combatants.filter((c) => c.alive && c.team !== p.team)
      .sort((a, b) => a.pos.distanceToSquared(p.pos) - b.pos.distanceToSquared(p.pos))[0];
    if (alvo) {
      const dx = alvo.pos.x - p.pos.x, dy = alvo.pos.y - p.pos.y, dz = alvo.pos.z - p.pos.z;
      p.yaw = Math.atan2(-dx, -dz);
      p.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    }
    if (quadro % 45 === 0) {
      for (const code of segurando) game._ku(tecla(code));
      segurando = ['KeyW', escolhe(MOVIMENTOS), escolhe(MOVIMENTOS)];
      for (const code of segurando) game._kd(tecla(code));
    }
    if (quadro % 90 === 30) { game._kd(tecla(escolhe(TECLAS))); }
    if (quadro % 60 === 10) game._md({ button: fluxo() < 0.8 ? 0 : 2 });
    if (quadro % 60 === 40) { game._mu({ button: 0 }); game._mu({ button: 2 }); }
  };
}

/* Tudo o que a regra decide e o jogador sofre. Campo que não está aqui pode mudar sem ninguém ver. */
const corpo = (c) => ({
  quem: c.def?.id, time: c.team, x: c.pos.x, y: c.pos.y, z: c.pos.z, giro: c.yaw, vida: c.hp, colete: c.armor, vivo: c.alive,
  arma: c.weapon, pente: c.mag ?? c.ammo?.[c.weapon]?.mag, abates: c.kills, mortes: c.deaths,
});
const placar = (g) => ({
  rodada: g.roundNum, vitorias: g.roundsWon, abates: g.roundKills, capturas: g.roundCaps, abatesFechados: g.matchKills, capturasTotal: g.ctfCaps,
  bandeiras: g.ctfPts?.map((p) => [p.owner, p.prog]), objetivo: g.objective?.state,
});
const chao = (g) => ({ armas: g.drops.map((d) => [d.weapon, d.x, d.z]), granadas: g._grenades.map((n) => [n.kind, ...n.mesh.position.toArray()]) });
const quadro = (g) => JSON.stringify({ estado: g.state, placar: placar(g), corpos: g.combatants.map(corpo), chao: chao(g) });

/* `embrulha` recebe o fluxo da regra e devolve o que o Game vai usar: é por onde os mutantes entram. */
export function jogarPartida({ mapId, ctf = false, jogador = false, segundos: duracao }, {
  textures, regra = 7, visual = 1, segundos = 40, embrulha = (fluxo) => fluxo,
}) {
  let sorteios = 0;
  const fluxo = embrulha(sorteioComSemente(regra));
  seedRandom(visual);
  const game = new Game({
    renderer, textures, sfx, settings: { bots: 4, quality: 'low', difficulty: 'normal', sens: 1 },
    playerCharId: PCHAR, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B', nickname: 'SIM',
    mapId, ctf, testMode: true, onQuit() {}, onMatchEnd() {},
    sorteio: () => { sorteios += 1; return fluxo(); },
  });
  game._ensureDolly = () => {};
  game.start ? game.start() : game._startRound();
  /* Sem renderer ninguém atualiza as matrizes, e a linha de visão mediria tudo na origem (ver harness). */
  game.scene.updateMatrixWorld(true);
  game.world.root.updateMatrixWorld(true);
  const quadros = [];
  const joga = jogador ? jogadorRoteirizado(game, sorteioComSemente(regra + 1000)) : null;
  const passos = Math.round((duracao ?? segundos) / DT);
  for (let i = 0; i < passos; i += 1) {
    joga?.(i);
    game.update(DT);
    if (i % 30 === 0) quadros.push(quadro(game));
  }
  const abates = game.combatants.reduce((total, c) => total + c.kills, 0);
  game.dispose?.();
  return { quadros, sorteios, abates, hash: createHash('sha256').update(quadros.join('\n')).digest('hex').slice(0, 16) };
}

function ondeMuda(a, b, caminho = '') {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return Object.is(a, b) ? null : `${caminho} ${JSON.stringify(a)} × ${JSON.stringify(b)}`;
  for (const chave of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const achado = ondeMuda(a[chave], b[chave], caminho ? `${caminho}.${chave}` : chave);
    if (achado) return achado;
  }
  return null;
}

/* Primeiro ponto em que duas transcrições divergem, já em português de quem vai consertar. */
export function primeiraDivergencia(a, b) {
  const i = a.quadros.findIndex((q, indice) => q !== b.quadros[indice]);
  if (i < 0) return a.quadros.length === b.quadros.length ? null : 'uma partida tem mais quadros que a outra';
  if (!b.quadros[i]) return `aos ${(i * 0.5).toFixed(1)} s: a segunda partida acabou antes`;
  return `aos ${(i * 0.5).toFixed(1)} s: ${ondeMuda(JSON.parse(a.quadros[i]), JSON.parse(b.quadros[i]))}`;
}
