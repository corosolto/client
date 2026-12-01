/* O pacote que leva o gatilho leva a mira que o jogador tinha no gatilho.
   AWP e Mosin soltam a luneta dentro do `_tryShoot`, no mousedown, antes de o input do quadro
   ser montado; o pacote com `shoot` saía com `ads:false` (QA: 24 de 24 tiros de luneta).
   Game real + Netcode real, rede falsa que grava o `sendInput`; gatilho pelos handlers `_md`/`_mu`.
   Só o contrato do pacote reprova. A tabela do cone é medição impressa, sem limiar.
   Como o nó lê o pacote (cópia de referência do backend, commit ca881c5):
     game/room.js:14         importa ADS_RAMPA_S do game.js do cliente (public/js/game.js, 0,11 s)
     game/room.js:994-999    `_adsF` anda `cmd.dt / ADS_RAMPA_S` rumo a `cmd.ads`; `scoped = !!cmd.ads`
     game/room.js:1039-1045  arma sem `segurar` só atira na BORDA: 1º comando com `shoot` após um sem
     game/room.js:1073-1078  cone = coneDoDisparo({ adsF, scoped, ... }), a função do cliente
   `aberturaCone` devolve o diâmetro em tangente: meio-cone = atan(abertura / 2). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, initTextures, renderer, sfx, PCHAR, seedRandom } from '../tools/eval/harness.mjs';

const { makeNetcode } = await import('../public/js/netgame.js');
const { WEAPONS, aberturaCone, ADS_RAMPA_S, perfilArma } = await import('../public/js/game.js');

const DT = 1 / 60;
const TEX = initTextures();
const BOTAO = { gatilho: 0, mira: 2 };

function fakeNet() {
  return {
    yourEnt: 1, yourTeam: 'E', espectador: false,
    meta: { room: 'r1', map: 'praca_poderes', ctf: false, teamSize: 5, maxPlayers: 10, snapshotHz: 30, protocolVersion: 5 },
    snap: null, prev: null, enviados: [], events: [], seq: 0,
    startPing() {}, stopPing() {},
    computeStats() { return { hz: 30, kbps: 1, gapMax: 33, sinceLast: 10, ents: 10, tick: 1, ping: 30 }; },
    sendInput(i) { this.enviados.push(i); return ++this.seq; },
    pedirTime() {}, espectar() {},
  };
}

function snapshot(arma) {
  const ents = [];
  for (let i = 0; i < 10; i++) {
    const id = i + 1, meu = id === 1;
    ents.push({
      id, name: meu ? 'EU' : `BOT${id}`, team: i < 5 ? 'E' : 'B', bot: meu ? 0 : 1,
      x: i * 2, y: 0, z: 10 + i, yaw: 0.5, pitch: 0, hp: 100, alive: true,
      weapon: meu ? arma : 'ak', fire: 0, voice: 0, k: 0, d: 0, respawnIn: 0,
      ...(meu ? { ackSeq: 0, mag: 10, res: 60, reloadIn: 0, primary: arma, secondary: 'pistol' } : {}),
    });
  }
  return { type: 'snapshot', room: 'r1', tick: 1, t: 100, state: 'live', owner: null, players: 1, spectators: 0,
    livre: { E: 4, B: 5 }, timeLeft: 77, roundNum: 1, scoreE: 0, scoreB: 0, ents };
}

function partida(arma) {
  seedRandom(20261201);
  const net = fakeNet();
  const g = new Game({
    renderer, textures: TEX, sfx,
    settings: { bots: 5, quality: 'low', difficulty: 'normal', sens: 1 },
    playerCharId: PCHAR, playerTeam: 'E', playerFaction: 'F', enemyFaction: 'C',
    nickname: 'EU', mapId: 'praca_poderes', testMode: true,
    onQuit() {}, onMatchEnd() {}, mpFactory: makeNetcode, net,
  });
  g._ensureDolly = () => {};
  g.start ? g.start() : g._startRound();
  net.snap = snapshot(arma);
  g._mp.applySnapshot();
  g.state = 'live'; g.player.alive = true;
  const quadro = () => { g.update(DT, false); return net.enviados.at(-1); };
  const quadros = (n) => { for (let i = 0; i < n; i++) quadro(); };
  const aperta = (botao) => g._md({ button: botao, target: null });
  const solta = (botao) => g._mu({ button: botao, target: null });
  quadros(60);
  assert.equal(g.player.weapon, arma, `o nó deu ${arma}`);
  return { g, net, p: g.player, quadro, quadros, aperta, solta, fim: () => { g._mp?.dispose(); g.dispose(); } };
}

/* Mira, assenta, aperta o gatilho e devolve o pacote do quadro do gatilho e o seguinte. */
function tiro(arma, { mira }) {
  const j = partida(arma);
  try {
    if (mira) { j.aperta(BOTAO.mira); j.quadros(30); }
    const miravaNoGatilho = j.p.scoped;
    const balasAntes = j.p.ammo[arma].mag;
    j.aperta(BOTAO.gatilho);
    const doGatilho = j.quadro();
    const seguinte = j.quadro();
    j.solta(BOTAO.gatilho);
    return { miravaNoGatilho, atirou: balasAntes - j.p.ammo[arma].mag >= 1, miraDepois: j.p.scoped, doGatilho, seguinte };
  } finally { j.fim(); }
}

for (const arma of ['awp', 'mosin']) {
  test(`${arma} de luneta: o pacote do gatilho leva ads, o seguinte não`, () => {
    const r = tiro(arma, { mira: true });
    assert.equal(r.miravaNoGatilho, true, 'a luneta estava engatada no gatilho');
    assert.equal(r.atirou, true, 'o tiro local saiu');
    assert.equal(r.miraDepois, false, 'o ferrolho soltou a luneta');
    assert.equal(r.doGatilho.shoot, true, 'o pacote do quadro leva o gatilho');
    assert.equal(r.doGatilho.ads, true, `${arma}: pacote com shoot saiu com ads=${r.doGatilho.ads}`);
    assert.equal(r.seguinte.ads, false, 'a luneta caiu: o pacote seguinte não mira');
  });

  test(`${arma} sem luneta: o pacote do gatilho não leva ads`, () => {
    const r = tiro(arma, { mira: false });
    assert.equal(r.atirou, true);
    assert.equal(r.doGatilho.shoot, true);
    assert.equal(r.doGatilho.ads, false);
    assert.equal(r.seguinte.ads, false);
  });
}

test('ak do quadril: ads false', () => {
  const r = tiro('ak', { mira: false });
  assert.equal(r.atirou, true);
  assert.equal(r.doGatilho.shoot, true);
  assert.equal(r.doGatilho.ads, false);
});

test('ak na alça de mira: ads true no gatilho e depois', () => {
  const r = tiro('ak', { mira: true });
  assert.equal(r.atirou, true);
  assert.equal(r.doGatilho.shoot, true);
  assert.equal(r.doGatilho.ads, true);
  assert.equal(r.seguinte.ads, true);
});

test('g3sg1 mantém a luneta: ads true no gatilho e depois', () => {
  const r = tiro('g3sg1', { mira: true });
  assert.equal(r.atirou, true);
  assert.equal(r.miraDepois, true);
  assert.equal(r.doGatilho.shoot, true);
  assert.equal(r.doGatilho.ads, true);
  assert.equal(r.seguinte.ads, true);
});

/* A mira do tiro vale para UM pacote com gatilho. Nada abaixo pode herdá-la. */
function depoisDoTiroDeLuneta(arma, entre) {
  const j = partida(arma);
  try {
    j.aperta(BOTAO.mira); j.quadros(30);
    j.aperta(BOTAO.gatilho);
    assert.equal(j.p.scoped, false, 'o tiro de luneta saiu e a luneta caiu');
    return entre(j);
  } finally { j.fim(); }
}

test('clique solto antes do quadro: sem gatilho no pacote, sem ads, e o clique seguinte não herda', () => {
  depoisDoTiroDeLuneta('awp', (j) => {
    j.solta(BOTAO.gatilho);
    const semGatilho = j.quadro();
    assert.equal(semGatilho.shoot, false);
    assert.equal(semGatilho.ads, false, 'sem gatilho no pacote não há mira a declarar');
    j.aperta(BOTAO.gatilho);
    const herdado = j.quadro();
    assert.equal(herdado.shoot, true);
    assert.equal(herdado.ads, false, 'o clique seguinte, sem luneta, não herda a mira do anterior');
  });
});

test('gatilho segurado: só o primeiro pacote leva a mira do tiro', () => {
  depoisDoTiroDeLuneta('awp', (j) => {
    assert.equal(j.quadro().ads, true);
    for (let i = 0; i < 5; i++) {
      const pacote = j.quadro();
      assert.equal(pacote.shoot, true);
      assert.equal(pacote.ads, false, `pacote ${i + 2} com o gatilho segurado`);
    }
  });
});

test('troca de arma antes do quadro: o pacote da outra arma não leva ads', () => {
  depoisDoTiroDeLuneta('awp', (j) => {
    j.g._kd({ code: 'Digit2', preventDefault() {}, target: null });
    assert.equal(j.p.weapon, 'pistol');
    const pacote = j.quadro();
    assert.equal(pacote.weapon, 'pistol');
    assert.equal(pacote.shoot, true);
    assert.equal(pacote.ads, false);
  });
});

test('pausa antes do quadro: o clique da volta não herda a mira', () => {
  depoisDoTiroDeLuneta('awp', (j) => {
    j.g.setPaused(true);
    j.g.setPaused(false);
    j.aperta(BOTAO.gatilho);
    const pacote = j.quadro();
    assert.equal(pacote.shoot, true);
    assert.equal(pacote.ads, false);
  });
});

test('morte antes do quadro: a vida seguinte não herda a mira', () => {
  depoisDoTiroDeLuneta('awp', (j) => {
    j.g._damage(j.p, 999, j.g.bots.find(b => b.team !== j.p.team) || null);
    assert.equal(j.p.alive, false, 'o jogador morreu');
    j.p.alive = true; j.p.hp = 100; j.g.state = 'live';
    j.aperta(BOTAO.gatilho);
    const pacote = j.quadro();
    assert.equal(pacote.shoot, true);
    assert.equal(pacote.ads, false);
  });
});

test('medição: o cone que o nó sorteia a partir do pacote, hoje e com o bit certo', () => {
  const parado = { crouchF: 0, sp: 0, grounded: true, bloom: 0 };
  const graus = (abertura) => Math.atan(abertura / 2) * 180 / Math.PI;
  const cm = (abertura, metros) => abertura / 2 * metros * 100;
  const linha = (rotulo, abertura) => `    ${rotulo.padEnd(34)} ${graus(abertura).toFixed(4)}°   ${cm(abertura, 25).toFixed(1)} cm a 25 m   ${cm(abertura, 50).toFixed(1)} cm a 50 m`;
  console.log(`\n  meio-cone parado, em pé, no chão · rampa ${ADS_RAMPA_S} s (game/room.js:14, :994-999)`);
  for (const arma of ['awp', 'mosin']) {
    const W = WEAPONS[arma];
    assert.equal(perfilArma(arma).segurar, false, `${arma} atira na borda do gatilho`);
    console.log(`  ${arma} · spreadHip ${W.spreadHip} · spreadScope ${W.spreadScope ?? W.spreadHip * 0.35}`);
    console.log(linha('quadril (referência)', aberturaCone({ ...parado, adsF: 0, scoped: false }, W)));
    for (const ms of [16, 33]) {
      const adsF = 1 - (ms / 1000) / ADS_RAMPA_S;
      console.log(linha(`ads=false, dt ${ms} ms (adsF ${adsF.toFixed(3)})`, aberturaCone({ ...parado, adsF, scoped: false }, W)));
    }
    console.log(linha('ads=true (luneta engatada)', aberturaCone({ ...parado, adsF: 1, scoped: true }, W)));
  }
});
