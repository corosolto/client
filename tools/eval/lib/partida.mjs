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
]);

export function sorteioComSemente(semente) {
  let s = semente >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

const corpo = (c) => [c.def?.id, c.team, c.pos.x, c.pos.y, c.pos.z, c.yaw, c.hp, c.alive, c.weapon, c.kills, c.deaths];

/* `embrulha` recebe o fluxo da regra e devolve o que o Game vai usar: é por onde os mutantes entram. */
export function jogarPartida({ mapId, ctf = false }, {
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
  const passos = Math.round(segundos / DT);
  for (let i = 0; i < passos; i += 1) {
    game.update(DT);
    if (i % 30 === 0) quadros.push(JSON.stringify([game.state, game.round, game.score, game.combatants.map(corpo)]));
  }
  const abates = game.combatants.reduce((total, c) => total + c.kills, 0);
  game.dispose?.();
  return { quadros, sorteios, abates, hash: createHash('sha256').update(quadros.join('\n')).digest('hex').slice(0, 16) };
}

/* Primeiro ponto em que duas transcrições divergem, já em português de quem vai consertar. */
export function primeiraDivergencia(a, b) {
  const i = a.quadros.findIndex((quadro, indice) => quadro !== b.quadros[indice]);
  if (i < 0) return a.quadros.length === b.quadros.length ? null : 'uma partida tem mais quadros que a outra';
  const [ea, ra, pa, ca] = JSON.parse(a.quadros[i]);
  const [eb, rb, pb, cb] = JSON.parse(b.quadros[i] ?? '[null,null,null,[]]');
  const quem = ca.findIndex((c, indice) => JSON.stringify(c) !== JSON.stringify(cb[indice]));
  const detalhe = quem < 0
    ? `estado ${JSON.stringify([ea, ra, pa])} × ${JSON.stringify([eb, rb, pb])}`
    : `${ca[quem][0]} ${JSON.stringify(ca[quem].slice(2))} × ${JSON.stringify(cb[quem]?.slice(2))}`;
  return `aos ${(i * 0.5).toFixed(1)} s: ${detalhe}`;
}
