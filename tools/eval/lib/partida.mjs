/* Partida headless com o sorteio das REGRAS semeado à parte do Math.random do visual,
   transcrita quadro a quadro. Fonte única de quem compara partidas. */
import { createHash } from 'node:crypto';
import * as arnes from '../harness.mjs';
import { ligaTela } from './tela.mjs';
import { jogadorPorToque, ligaToque } from './toque.mjs';

/* A base pode ser de antes do hud-partida.js, quando o Game montava o próprio HUD. */
const { Game, PCHAR, montaHud, renderer, seedRandom, sfx } = arnes;

const DT = 1 / 60;

export const CENARIOS = Object.freeze([
  Object.freeze({ nome: 'rodadas', mapId: 'praca_poderes' }),
  Object.freeze({ nome: 'ctf', mapId: 'praca_poderes', ctf: true }),
  Object.freeze({ nome: 'javaporcos', mapId: 'invasao_javaporcos' }),
  Object.freeze({ nome: 'flavio', mapId: 'operacao_flavio' }),
  Object.freeze({ nome: 'jogador', mapId: 'praca_poderes', jogador: true, segundos: 130 }),
  Object.freeze({ nome: 'toque', mapId: 'praca_poderes', toque: true, segundos: 90 }),
]);

export function sorteioComSemente(semente) {
  let s = semente >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/* Sem mãos no teclado o jogador fica parado e metade do game.js não roda (tiro, recarga,
   troca, granada, fim de rodada). Este entra pelos mesmos tratadores de tecla e mouse. */
const TECLAS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'KeyR', 'KeyQ', 'KeyE', 'KeyI'];
const MOVIMENTOS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'ShiftLeft', 'Space'];
/* O Game sem tela não tem teclado nem mouse: a mesma ordem vai direto à regra. */
function maosSemTela(g) {
  const ordem = g._comandosDoToque();
  const faz = { Digit1: 'primary', Digit2: 'secondary', Digit3: 'knife', Digit4: 'smoke', Digit5: 'frag', Digit6: 'flash' };
  return {
    _kd({ code }) {
      g.keys[code] = true;
      if (!g._acceptInput()) return;
      if (faz[code]) ordem.arma(faz[code]);
      const ultima = g.player.lastInv;
      if (code === 'KeyQ' && ultima && ultima !== g.player.weapon) g._switchWeapon(ultima);
      if (code === 'KeyR') ordem.recarrega();
      if (code === 'KeyE') ordem.pega();
      if (code === 'KeyI') g._inspectWeapon();
    },
    _ku({ code }) { g.keys[code] = false; },
    _md({ button }) {
      if (!g._acceptInput()) return;
      if (button) ordem.mira(); else { g.mouseDown0 = true; g._tryShoot(); }
    },
    _mu({ button }) { if (button) ordem.paraDeMirar(); else ordem.paraDeAtirar(); },
  };
}
function jogadorRoteirizado(game, fluxo) {
  const maos = game._kd ? game : maosSemTela(game);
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
      for (const code of segurando) maos._ku(tecla(code));
      segurando = ['KeyW', escolhe(MOVIMENTOS), escolhe(MOVIMENTOS)];
      for (const code of segurando) maos._kd(tecla(code));
    }
    if (quadro % 90 === 30) { maos._kd(tecla(escolhe(TECLAS))); }
    if (quadro % 60 === 10) maos._md({ button: fluxo() < 0.8 ? 0 : 2 });
    if (quadro % 60 === 40) { maos._mu({ button: 0 }); maos._mu({ button: 2 }); }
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

/* `embrulha` recebe o fluxo da regra e devolve o que o Game vai usar: é por onde os mutantes entram.
   Com `tela`, devolve também o que o HUD mostrou: `agora` é o quadro da amostra e `entreAmostras` resume os outros.
   `aoCriar` recebe o Game antes do start e `aoQuadro` depois de cada update. */
export function jogarPartida({ mapId, ctf = false, jogador = false, toque = false, segundos: duracao }, {
  textures, tela = false, regra = 7, visual = 1, segundos = 40, embrulha = (fluxo) => fluxo, aoEvento = null, aoCriar = null, aoQuadro = null,
}) {
  let sorteios = 0;
  const pagina = tela ? ligaTela() : null, dedos = toque ? ligaToque() : null;
  const fluxo = embrulha(sorteioComSemente(regra));
  seedRandom(visual);
  const game = new Game({
    renderer, textures, sfx, montaHud, settings: { bots: 4, quality: 'low', difficulty: 'normal', sens: 1 },
    playerCharId: PCHAR, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B', nickname: 'SIM',
    mapId, ctf, mobile: toque, testMode: true, onQuit() {}, onMatchEnd() {},
    sorteio: () => { sorteios += 1; return fluxo(); }, aoEvento,
  });
  aoCriar?.(game);
  game._ensureDolly = () => {};
  game.start ? game.start() : game._startRound();
  /* Sem renderer ninguém atualiza as matrizes, e a linha de visão mediria tudo na origem (ver harness). */
  game.scene.updateMatrixWorld(true);
  game.world.root.updateMatrixWorld(true);
  const quadros = [], telas = [];
  let vistas = createHash('sha256');
  const maos = sorteioComSemente(regra + 1000);
  const joga = jogador ? jogadorRoteirizado(game, maos) : toque ? jogadorPorToque(game, maos) : null;
  const passos = Math.round((duracao ?? segundos) / DT);
  for (let i = 0; i < passos; i += 1) {
    joga?.(i);
    game.update(DT);
    aoQuadro?.(game, i);
    const vista = pagina?.quadro();
    if (vista) vistas.update(vista);
    if (i % 30 !== 0) continue;
    quadros.push(quadro(game));
    if (vista) { telas.push(`{"agora":${vista},"entreAmostras":"${vistas.digest('hex').slice(0, 16)}"}`); vistas = createHash('sha256'); }
  }
  const abates = game.combatants.reduce((total, c) => total + c.kills, 0);
  game.dispose?.();
  dedos?.desliga();
  pagina?.desliga();
  const resumo = (lista) => createHash('sha256').update(lista.join('\n')).digest('hex').slice(0, 16);
  return { quadros, telas, sorteios, abates, hash: resumo(quadros), hashTela: resumo(telas) };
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
export function primeiraDivergencia(a, b, lista = 'quadros') {
  const i = a[lista].findIndex((q, indice) => q !== b[lista][indice]);
  if (i < 0) return a[lista].length === b[lista].length ? null : 'uma partida tem mais quadros que a outra';
  if (!b[lista][i]) return `aos ${(i * 0.5).toFixed(1)} s: a segunda partida acabou antes`;
  return `aos ${(i * 0.5).toFixed(1)} s: ${ondeMuda(JSON.parse(a[lista][i]), JSON.parse(b[lista][i]))}`;
}
