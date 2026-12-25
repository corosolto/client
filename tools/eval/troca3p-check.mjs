/* Trocar de arma em 3ª pessoa: a mão guarda a velha, saca a nova e o corpo não pula? Game, Netcode e corpos reais em Node, sem browser.
   Uso: node tools/eval/troca3p-check.mjs [--self-test | --mutante=nome | --caso=mandrake]
   Cláusulas:
   - TR1 a arma velha some e a nova aparece com a mão direita no lugar de cada uma. Os lugares são dois quadros do clipe `draw_rifle` de extras.glb
     (captura de quem pega o fuzil nas costas): a 0,11 da duração a mão passa pelo quadril, a 0,28 ela pega a arma. Corte: metade da distância
     entre os dois lugares no mesmo corpo, para a mão estar em um e não no outro.
   - TR2 nada salta: mão, cotovelo, cabeça e pé mudam de velocidade em até 12 cm por quadro, o corte e a conta de PC6 (porte-curto-check.mjs).
     Antes da troca nova, de 18 a 93 cm em nove trocas, em mandrake, padati e lobisomem. Barbudo está aqui pela
     clavícula rolada dos políticos e das skins, e o caminhoneiro porque só tem porte na
     arma longa.
   - TR3 arma à vista está na mão: a origem dela fica a até 1 cm de onde fica na pose parada, e o giro em relação à mão, a até 5°.
   - TR4 quando o jogo libera o tiro (`drawUntil`), a arma nova já está na pose: as duas mãos a até 1 cm do que fazem nos 2 s seguintes e o cano a até 3° (PT1).
   - TR5 a arma nova só sobe: depois que ela aparece, a mão direita não se afasta mais de 1 cm da pose parada.
   - TR6 a passada continua: correndo, o ciclo da perna anda na troca o que anda sem ela, com folga de 5% do ciclo.
   - TR7 mudar de ideia no meio (arma 2, arma 1 em 100 ms) não salta (TR2) e termina na pose da arma 1 (TR4).
   - TR8 quem vê outro jogador trocar vê o mesmo: TR1, TR2 e TR5 no corpo remoto, pelo snapshot, a 20 Hz.
   - TR9 granada (mandrake): sai do quadril e volta para ele, e a arma vai ao lugar dela, pelo mesmo corte de TR1 e TR2; também quando quem segura a
     granada pede outra arma, ou acabou de jogar (a 0,17 s; antes disso o que corre é o próprio arremesso, 19 cm sem troca nenhuma).
     A última granada, jogada, não reaparece na mão. Quem guarda a granada e atira tem a arma na mão em até 0,11 s, o tempo de antes desta troca.
   - TR10 trocar no meio da recarga, a 0,33, 0,75 e 1,17 s dela, não salta (TR2). Antes, a mão que levava o pente pulava 44 cm em um quadro.
     A recarga do barbudo ainda é o clipe cru, com a clavícula do esqueleto padrão: muda 16,6 cm (66,7 com o lugar do clipe) e tem corte próprio, 17,
     para não piorar. */
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const GLB = 'glbchars.js', TROCA = 'troca3p.js', JOGO = 'game.js', REDE = 'netgame.js', GRANADA = 'porte-granada.js', G = 180 / Math.PI, DT = 1 / 60;
const MUTANTES = {
  'troca-seca': ['TR1', JOGO, "this.playerTP.ctrl?.guardaArma?.(perfilArma(w).saque)) return;", 'false) return;'],
  'tudo-nas-costas': ['TR1', TROCA, 'ONE_HANDED.has(c.weaponId) ? coldre : costas', 'costas'],
  'nova-antes-da-hora': ['TR1', TROCA, 'this._some(s.t < s.alcanca)', 'this._some(false)'],
  'nasce-parado': ['TR2', TROCA, '{ q.copy(de); if (braco)', '{ if (braco)'],
  'clavicula-do-clipe': ['TR2', TROCA, 'this.lugar = lugaresDe(ctrl.model);', 'this.lugar = LUGAR;', 'barbudo'],
  'braco-fecha-seco': ['TR2', GLB, 'if (velho.bracos?.mexeu) this.bracos ??= new _porte.Bracos(this); ', '', 'caminhoneiro'],
  'arma-no-ar': ['TR3', TROCA, 'if (m && !this.ctrl.emotando) m.visible = !sim;', 'if (m && !this.ctrl.emotando) { m.visible = !sim; if (sim) this.ctrl.group.attach(m); }'],
  'saque-lento': ['TR4', TROCA, 'saque * (1 - GUARDA - ALCANCA)', 'saque'],
  'mao-recua': ['TR5', TROCA, 'alcance = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t);', 'alcance = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) - 0.3 * Math.sin(Math.PI * t) ** 2 * (t < 0.5);', 'padati'],
  'passada-zera': ['TR6', TROCA, 's.fase !== null && c._legsMoving', 'false'],
  'desiste-seco': ['TR7', TROCA, 'this._volta(this, this.dur, 0); this.k = 0;', 'this.k = 0;'],
  'rede-so-no-snapshot': ['TR8', REDE, 'if (b._meshWeapon && b._meshWeapon !== b.weapon) game._syncRemoteWeapon?.(b, b.weapon);', ''],
  'rede-gira-o-corpo': ['TR8', JOGO, 'next.group.rotation.copy(oldGroup.rotation);', 'next.group.quaternion.copy(oldGroup.quaternion);', 'lobisomem'],
  'corpo-nao-assenta': ['TR2', TROCA, 'if (s?.nasce && s.t < s.alcanca) this._assenta(s);', ''],
  'granada-na-frente': ['TR9', GRANADA, 'suave(Math.min(this.k, 1 - this.k) / GUARDA)', '0'],
  'granada-some-no-ar': ['TR9', GRANADA, 'if (tipo) this.volta = tipo;', 'this.volta = tipo;'],
  'granada-nao-espera': ['TR9', TROCA, '!(this.guardou = g.k <= 0.5)', '!(this.guardou = true)'],
  'granada-fantasma': ['TR9', GRANADA, 'this.volta = null; j.t', 'j.t'],
  'tiro-espera': ['TR9', GRANADA, 'c.shooting && !quer ? 3 * dt : dt', 'dt'],
  'recarga-na-clavicula-do-clipe': ['TR10', TROCA, 'this.lugar = lugaresDe(ctrl.model);', 'this.lugar = LUGAR;', 'barbudo'],
  'recarga-corta': ['TR10', GLB, '(this.troca ??= new _Troca(this)).amacia(0.2);', ';'],
};
const nome = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10); if (nome !== undefined && !MUTANTES[nome]) { console.error(`mutante desconhecido: ${nome}`); process.exit(2); }
if (process.argv.includes('--self-test')) {
  let ruins = 0;
  for (const [n, m] of [['normal'], ...Object.entries(MUTANTES)]) { const r = spawnSync(process.execPath, ['--no-warnings', process.argv[1], ...(m ? [`--mutante=${n}`, `--caso=${m[4] || 'mandrake'}`] : [])], { encoding: 'utf8' }), certo = r.status === (m ? 1 : 0) && (!m || new RegExp(`XX ${m[0]} `).test(r.stdout));
    if (!certo) { ruins++; console.log(r.stdout.slice(-1200), r.stderr.slice(-800)); } console.log(m ? `${certo ? 'ok' : 'XX'} --mutante=${n} saiu ${r.status}, tem de morder ${m[0]}` : r.stdout.trimEnd()); }
  process.exit(ruins ? 1 : 0);
}
const arq = (u) => path.resolve('public', String(u).split('?')[0].replace(/^\//, '')), busca = async (u) => (fs.existsSync(arq(u)) ? new Response(fs.readFileSync(arq(u))) : new Response('', { status: 404 }));
Object.defineProperty(globalThis, 'fetch', { configurable: true, get: () => busca, set() {} });
const H = await import('./harness.mjs'), { THREE, CHARACTERS } = H, { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
GLTFLoader.prototype.load = function (u, ok, _, err) { const l = new GLTFLoader(); l.register(() => ({ name: 'EXT_texture_webp', async loadTexture() { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; } }));
  Promise.resolve().then(async () => { const b = fs.readFileSync(arq(u)); ok(await l.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')); }).catch((e) => err?.(e)); };
const { copiaDoJogo } = await import('./lib/codigo-do-jogo.mjs'), jogoDe = copiaDoJogo(nome ? [MUTANTES[nome].slice(2, 4)] : [], [GLB, REDE, ...[TROCA, GRANADA].filter((m) => fs.existsSync(arq(`js/${m}`)))]);
const GC = await jogoDe(GLB), { Game, perfilArma } = await jogoDe(JOGO), { makeNetcode } = await jogoDe(REDE), { ONE_HANDED } = await import('../../public/js/weapons.js');
const extras = await new Promise((ok, err) => new GLTFLoader().load('models/anims/extras.glb', ok, null, err)), gesto = extras.animations.find((a) => a.name === 'draw_rifle');

const OSSOS = ['RightHand', 'LeftHand', 'RightForeArm', 'LeftForeArm', 'Head', 'RightFoot', 'LeftFoot'], BRACO = ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'], V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const vez = () => new Promise((r) => setImmediate(r)), ossosDe = (m) => { const l = new Map(); m.traverse((o) => { if (o.isBone && !l.has(o.name)) l.set(o.name, o); }); return l; };
const escala = (o) => 100 * V().setFromMatrixScale(o.matrixWorld).x;
/* onde a mão direita fica no peito com o braço do clipe na fração `f`, em cm */
function lugar(ossos, f) { let m = new THREE.Matrix4(); const k = escala(ossos.get('RightShoulder').parent);
  for (const n of BRACO) { const b = ossos.get(n), q = gesto.tracks.find((t) => t.name === `${n}.quaternion`).createInterpolant().evaluate(f * gesto.duration); m = m.multiply(new THREE.Matrix4().compose(b.position, Q().fromArray(q), b.scale)); } return V().setFromMatrixPosition(m).multiplyScalar(k); }
const maoNoPeito = (ossos) => { const p = ossos.get('RightShoulder').parent; return p.worldToLocal(ossos.get('RightHand').getWorldPosition(V())).multiplyScalar(escala(p)); };

/* Um quadro do corpo: ossos e arma no referencial do grupo, em cm. */
function le(mesh, arma) { const g = mesh.group; g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), ossos = ossosDe(g), c = mesh.ctrl, mount = c.tpMount?.mount; let gun; mount?.traverse((o) => { if (/^arma-(glb|caixa)$/.test(o.name) && !gun) gun = o; });
  const mao = ossos.get('RightHand'), a = c.cur?.getClip().duration ? c.cur.time / c.cur.getClip().duration : 0;
  let granada = false; mao.traverse((x) => { if (/^granada-/.test(x.name) && x.visible) granada = true; });
  return { arma: granada ? 'granada' : arma, ve: granada || (!!gun && mount.visible), fase: a, braco: ['RightArm', 'RightForeArm', 'RightHand'].map((n) => ossos.get(n).getWorldPosition(V())).reduce((s, p, i, t) => s + (i ? 100 * p.distanceTo(t[i - 1]) : 0), 0), noPeito: maoNoPeito(ossos), lugar: { costas: lugar(ossos, 0.28), coldre: lugar(ossos, 0.11) }, o: Object.fromEntries(OSSOS.map((n) => [n, ossos.get(n).getWorldPosition(V()).applyMatrix4(inv).multiplyScalar(100)])),
    naMao: gun ? { p: mao.worldToLocal(gun.getWorldPosition(V())).multiplyScalar(escala(mao)), q: mao.getWorldQuaternion(Q()).invert().multiply(gun.getWorldQuaternion(Q())), cano: V().set(0, 0, 1).transformDirection(gun.matrixWorld).applyQuaternion(g.getWorldQuaternion(Q()).invert()) } : null }; }

/* A troca vista por quem joga: `teclas` é [quadro, arma]. Devolve os quadros desde o primeiro aperto e quando o tiro libera. */
async function jogador(jogo, velha, teclas, vel, depois) {
  const p = jogo.player, quadro = () => { p.vel.set(-Math.sin(p.yaw) * vel, 0, -Math.cos(p.yaw) * vel); jogo.time += DT; jogo._updatePlayerTP(DT, vel, 1.6); };
  jogo._switchWeapon(velha); quadro(); jogo.playerTP.ctrl._requestExtras(); while (!jogo.playerTP.ctrl._extrasReady) await new Promise((r) => setTimeout(r, 5)); for (let i = 0; i < 150; i++) { quadro(); await vez(); }
  const antes = []; for (let i = 0; i < 40; i++) { quadro(); antes.push(le(jogo.playerTP, jogo._tpWeapon)); } const l = antes.slice(-3); let livre = 0;
  for (let i = Math.min(0, ...teclas.map(([q]) => q)); i < depois; i++) { for (const [q, w] of teclas) if (q === i) { if (w === 'recarga') { p.ammo[p.weapon].mag = 1; jogo._startReload(); } else if (/^(frag|flash|smoke)$/.test(w)) { p[`${w}s`] = 2; jogo._equipNade(w); } else if (w === 'guarda') jogo._unequipNade(); else if (w === 'tiro') jogo.playerTP.ctrl.shoot(); else if (w === 'joga') { p[`${p.nade}s`] = 1; p.nadeBusyUntil = p._nextNade = 0; jogo._throwNade(p.nade, `${p.nade}s`); } else { jogo._switchWeapon(w); livre = i + (p.drawUntil - jogo.time) / DT; } } quadro(); if (i === -3) l.length = 0; if (i >= -3) l.push(le(jogo.playerTP, jogo._tpWeapon)); await vez(); }
  return { l, livre: Math.ceil(livre - 1e-6) + 3, antes }; }

const linhas = [], falhas = [], pior = {}, regra = (n, ok, txt) => { linhas.push(`${ok ? 'ok' : 'XX'} ${n} ${txt}`); if (!ok) falhas.push(n); }, anota = (n, v, onde) => { if (!(v <= (pior[n]?.[0] ?? -1))) pior[n] = [v, onde]; };
const salto = (l, de = 2) => { let m = [0]; for (let i = de; i < l.length; i++) for (const n of OSSOS) { const d = l[i].o[n].clone().addScaledVector(l[i - 1].o[n], -2).add(l[i - 2].o[n]).length(); if (d > m[0]) m = [d, `${n} no quadro ${i - 3}`]; } if (process.argv.includes('--serie') && m[0] > 12) l.forEach((x, i) => console.log(i - 3, x.arma, x.ve, OSSOS.slice(0, 2).map((n) => x.o[n].toArray().map((v) => v.toFixed(0)).join(' ')).join(' | '))); return m; };
const onde = (w) => (w === 'granada' || ONE_HANDED.has(w) ? 'coldre' : 'costas');
function naMao(l, velha, nova, txt, sufixo = '') { const some = l.findLastIndex((x) => x.arma === velha && x.ve), chega = l.findIndex((x, i) => i > some && x.arma === nova && x.ve), folga = (x) => x.lugar.costas.distanceTo(x.lugar.coldre) / 2;
  if (some < 0 || chega < 0) { anota(`TR1${sufixo}`, Infinity, `${txt}: a troca não aconteceu`); return -1; }
  for (const [i, w, q] of [[some, velha, 'some'], [chega, nova, 'aparece']]) anota(`TR1${sufixo}`, l[i].noPeito.distanceTo(l[i].lugar[onde(w)]) / folga(l[i]), `${txt}: a mão a ${l[i].noPeito.distanceTo(l[i].lugar[onde(w)]).toFixed(1)} cm do lugar quando a ${w} ${q}`);
  return chega; }
function sobe(l, chega, livre, txt, sufixo = '') { const fim = l[livre]; let m = Infinity; for (let i = chega; i <= livre; i++) { const d = l[i].o.RightHand.distanceTo(fim.o.RightHand); anota(`TR5${sufixo}`, d - m, `${txt}: a mão recua ${(d - m).toFixed(1)} cm`); m = Math.min(m, d); } }
function pronta(l, livre, txt, n = 'TR4') { const x = l[livre], resto = l.slice(livre + 15); for (const o of ['RightHand', 'LeftHand']) { const f = Math.min(...resto.map((y) => y.o[o].distanceTo(x.o[o]))); anota(n, f, `${txt}: ${o} a ${f.toFixed(1)} cm da pose parada quando o tiro libera`); }
  anota(`${n}c`, x.naMao.cano.angleTo(resto.at(-1).naMao.cano) * G, `${txt}: cano a ${(x.naMao.cano.angleTo(resto.at(-1).naMao.cano) * G).toFixed(1)}° da pose parada`); }

const CASOS = { mandrake: [['ak', 'pistol'], ['pistol', 'ak'], ['ak', 'knife'], ['knife', 'ak'], ['awp', 'pistol'], ['mp5', 'ak']], padati: [['ak', 'pistol'], ['pistol', 'ak']], lobisomem: [['ak', 'knife'], ['knife', 'awp']], barbudo: [['ak', 'knife']], caminhoneiro: [['ak', 'knife']] }, so = process.argv.find((a) => a.startsWith('--caso='))?.slice(7);
for (const [id, trocas] of Object.entries(CASOS)) { if (so && so !== id) continue;
  await GC.preloadCharacterAssets([id], { weapons: [...new Set(trocas.flat())] }); await GC.carregaTroca?.(); H.seedRandom(12345); const def = CHARACTERS.find((x) => x.id === id);
  const jogo = new Game({ renderer: H.renderer, textures: H.initTextures(), sfx: H.sfx, settings: { bots: 1, allyBots: 0, enemyBots: 1, quality: 'low', difficulty: 'normal', sens: 1 }, playerCharId: id, playerTeam: 'E', playerFaction: def.team, enemyFaction: 'B', nickname: 'SIM', mapId: 'posto_treta', testMode: true, matchRoster: { allyDefs: [], enemyDefs: [def] }, onQuit() {}, onMatchEnd() {} });
  jogo._ensureDolly = () => {}; jogo.start(); jogo.state = 'live'; jogo.camView = 'third'; jogo._pickupAllowed = () => true;
  for (const [a, b] of trocas) for (const vel of [0, 5.35]) { const txt = `${id} ${a}→${b}${vel ? ' correndo' : ''}`, { l, livre, antes } = await jogador(jogo, a, [[0, b]], vel, vel ? 70 : 170), chega = naMao(l, a, b, txt), s = salto(l); anota('TR2', s[0], `${txt}: ${s[1]}`);
    if (!vel) { const fim = l.at(-1); for (const x of l) if (x.ve && x.arma === b) { anota('TR3', x.naMao.p.distanceTo(fim.naMao.p), `${txt}: ${x.naMao.p.distanceTo(fim.naMao.p).toFixed(1)} cm`); anota('TR3g', x.naMao.q.angleTo(fim.naMao.q) * G, `${txt}: ${(x.naMao.q.angleTo(fim.naMao.q) * G).toFixed(1)}°`); }
      if (chega > 0) sobe(l, chega, livre, txt); pronta(l, livre, txt); }
    else { const passo = (x, y) => ((y.fase - x.fase) % 1 + 1) % 1, ritmo = [passo(antes.at(-4), antes.at(-3)), passo(l.at(-2), l.at(-1))]; for (let i = 3; i < l.length; i++) { const p = passo(l[i - 1], l[i]), d = Math.max(Math.min(...ritmo) - p, p - Math.max(...ritmo)); anota('TR6', d, `${txt}: a passada pula ${(100 * d).toFixed(1)}% do ciclo no quadro ${i - 3}`); } } }
  { const [a, b] = trocas[0], txt = `${id} ${a}→${b}→${a}`, { l, livre } = await jogador(jogo, a, [[0, b], [6, a]], 0, 170), s = salto(l); anota('TR7', s[0], `${txt}: ${s[1]}`); pronta(l, livre, txt, 'TR7p'); }
  for (const a of ['ak', 'pistol']) if (id === 'mandrake') { const outra = a === 'ak' ? 'pistol' : 'ak';
    for (const [t, de, para] of [[[[0, 'frag']], a, 'granada'], [[[-60, 'frag'], [0, 'guarda']], 'granada', a], [[[-60, 'frag'], [0, outra]], 'granada', outra]]) { const txt = `${id} com ${a} ${de}→${para}`, { l } = await jogador(jogo, a, t, 0, 60); if (process.argv.includes('--serie')) l.forEach((x, i) => console.log(txt, i - 3, x.arma, x.ve, ...['costas', 'coldre'].map((k) => x.noPeito.distanceTo(x.lugar[k]).toFixed(0)))); naMao(l, de, para, txt, 'g'); const s = salto(l); anota('TR2g', s[0], `${txt}: ${s[1]}`); }
    for (const q of [10, 25]) { const { l } = await jogador(jogo, a, [[-60, 'frag'], [-q, 'joga'], [0, outra]], 0, 90), s = salto(l); anota('TR2g', s[0], `${id} com ${a}, joga a granada e pede a ${outra}: ${s[1]}`); }
    for (const t of [[[0, 'joga']], [[0, 'joga'], [10, outra]]]) { const { l } = await jogador(jogo, a, [[-60, 'frag'], ...t], 0, 120); anota('TR9v', l.slice(4).filter((x) => x.arma === 'granada').length, `${id} com ${a}: a granada jogada aparece na mão em ${l.slice(4).filter((x) => x.arma === 'granada').length} quadros`); }
    { const { l } = await jogador(jogo, a, [[-60, 'frag'], [0, 'guarda'], [1, 'tiro']], 0, 60), i = l.findIndex((x, n) => n > 3 && x.arma === a && x.ve) - 4; anota('TR9t', i < 0 ? Infinity : i * DT, `${id}: guarda a granada e atira, a ${a} está na mão ${(i * DT).toFixed(2)} s depois`); } }
  for (const [a, b] of trocas) if (a !== 'knife') { const txt = `${id} ${a} recarregando→${b}`; for (const q of [20, 45, 70]) { const { l } = await jogador(jogo, a, [[-q, 'recarga'], [0, b]], 0, 60); const s = salto(l); anota(id === 'barbudo' ? 'TR2b' : 'TR2c', s[0], `${txt}: ${s[1]}`); } }
  /* o mesmo corpo como jogador remoto */
  const mp = makeNetcode(jogo, { meta: { snapshotHz: 20, events: true }, events: [], yourEnt: 1, startPing() {}, stopPing() {}, sendInput: () => 0 }), bot = jogo.bots[0]; clearInterval(mp._nsTimer); mp._nsTimer = null; let agora = 1000, tick = 0; mp._now = () => agora; mp._netMap.set(2, bot); bot._remote = 2; bot.alive = true;
  for (const [a, b] of trocas) { const txt = `${id} remoto ${a}→${b}`, manda = (w) => { mp.net.snap = { tick: ++tick, t: agora / 1000, state: 'live', ents: [{ id: 2, name: 'R', team: 'B', bot: false, alive: true, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, hp: 100, weapon: w, k: 0, d: 0, reloadIn: 0 }] }; mp.applySnapshot(); };
    const l = []; for (let i = -150; i < 150; i++) { agora += DT * 1000; if (i % 3 === 0) manda(i < 0 ? a : b); jogo.camera.position.set(bot.pos.x + 3, 1.6, bot.pos.z); mp.updateRemoteBot(bot, DT); if (i >= -3) l.push(le(bot.mesh, bot._meshWeapon)); await vez(); }
    const chega = naMao(l, a, b, txt, 'r'), s = salto(l); anota('TR2r', s[0], `${txt}: ${s[1]}`); if (chega > 0) sobe(l, chega, 3 + Math.ceil(perfilArma(b).saque / DT) + 3, txt, 'r'); }
  mp.dispose(); jogo.dispose(); }
if (process.argv.includes('--mede')) console.log(JSON.stringify(pior, null, 1));
const P = (n) => pior[n] || [Infinity, 'sem medida'], n1 = (x) => x.toFixed(1);
regra('TR1', P('TR1')[0] <= 1, `${P('TR1')[1]} (até metade da distância entre os dois lugares)`);
regra('TR2', P('TR2')[0] <= 12, `maior mudança de velocidade ${n1(P('TR2')[0])} cm por quadro, ${P('TR2')[1]} (≤12)`);
regra('TR3', P('TR3')[0] <= 1 && P('TR3g')[0] <= 5, `arma à vista fora da mão: ${P('TR3')[1]} (≤1) e ${P('TR3g')[1]} (≤5)`);
regra('TR4', P('TR4')[0] <= 1 && P('TR4c')[0] <= 3, `${P('TR4')[1]} (≤1); ${P('TR4c')[1]} (≤3)`);
regra('TR5', P('TR5')[0] <= 1, `${P('TR5')[1]} (≤1)`);
regra('TR6', P('TR6')[0] <= 0.05, `${P('TR6')[1]} (≤5)`);
regra('TR7', P('TR7')[0] <= 12 && P('TR7p')[0] <= 1 && P('TR7pc')[0] <= 3, `maior mudança ${n1(P('TR7')[0])} cm por quadro, ${P('TR7')[1]} (≤12); ${P('TR7p')[1]} (≤1); ${P('TR7pc')[1]} (≤3)`);
regra('TR8', P('TR1r')[0] <= 1 && P('TR2r')[0] <= 12 && P('TR5r')[0] <= 1, `${P('TR1r')[1]}; maior mudança ${n1(P('TR2r')[0])} cm por quadro, ${P('TR2r')[1]} (≤12); ${P('TR5r')[1]} (≤1)`);
if (!so || pior.TR1g) regra('TR9', P('TR1g')[0] <= 1 && P('TR2g')[0] <= 12 && P('TR9v')[0] === 0 && P('TR9t')[0] <= 0.11, `${P('TR1g')[1]}; maior mudança ${n1(P('TR2g')[0])} cm por quadro, ${P('TR2g')[1]} (≤12); ${P('TR9v')[1]} (0); ${P('TR9t')[1]} (≤0,11)`);
{ const l = [['TR2c', 12], ['TR2b', 17]].filter(([n]) => !so || pior[n]); regra('TR10', l.length > 0 && l.every(([n, corte]) => P(n)[0] <= corte), l.map(([n, corte]) => `maior mudança ${n1(P(n)[0])} cm por quadro, ${P(n)[1]} (≤${corte})`).join('; ')); }
console.log(linhas.join('\n')); console.log(falhas.length ? `REPROVADO: ${falhas.join(' ')}` : 'APROVADO'); process.exit(falhas.length ? 1 : 0);
