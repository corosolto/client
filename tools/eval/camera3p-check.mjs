/* A câmera de 3ª pessoa põe o corpo onde o Fortnite põe, sem mudar o tiro?
   As faixas saíram de 22 quadros públicos de 1280×720; pixel, quadro e endereço estão em
   _artifacts/arma-na-mao-etapa5-20261224/medidas/fortnite/MEDIDAS.md e resumidos em docs/CAMERA-3P.md.
   Medidas em % da altura da tela, porque o jogo abre em 3:2 e em 16:9 com o mesmo campo de visão vertical, e com o
   olhar 8° para baixo, que põe o horizonte a 36% como nos quadros.
   TC1 do quadril, parado, andando, correndo e atirando: corpo com 51% a 60%, topo da cabeça a 41% a 49%, cabeça a 13% a 22% da
       cruz, tornozelo dentro da tela.
   TC2 mirando: topo a 23% a 37%, cabeça a 35% a 59% da cruz, corpo saindo da tela entre o peito e o joelho.
   TC3 a cruz nunca fica atrás do corpo nem da arma: 6,2% livres com o alvo a 12 m; a cruz inteira (14 px de 720, public/style.css)
       com alvo a 3 m, de olhos no chão e com parede encostada no ombro, dos dois lados; o lobisomem, o corpo mais largo, entra no de 3 m.
   TC4 em quatro mapas do jogo a câmera não atravessa parede, pano nem chão, e o plano de corte entra na parede em no máximo 1 caso em mil.
   TC5 correndo e virando nesses mapas ela não vai e volta em menos de 100 ms mais que metade das vezes de hoje.
   TC6 o tiro é o mesmo com ela e com `?camera3p=0`: olho, direção, campo de visão do jogo, precisão e munição, quadro a quadro.
   TC7 a cruz cai onde o tiro bate e o vão da mira aberta mostra o cone de verdade; a cápsula sai de
       perto da arma, e não colada na lente; na tela o campo de visão é o de docs/CAMERA-3P.md.
   TC8 ela nasce ligada e `?camera3p=0` volta à antiga; com ela, 1ª pessoa e ombro ficam como hoje, e o zoom volta a 1 ao sair.
   TC9 com luneta a câmera vai ao olho, em third e shoulder, e volta ao soltar; sem luneta a mira fecha em 0,11 s sem passar do ponto; degrau não vira solavanco.
   Uso: node --no-warnings tools/eval/camera3p-check.mjs [--hoje] [--mutante=nome] [--self-test] */
import { readFileSync } from 'node:fs'; import { registerHooks } from 'node:module';
import { retrato } from './lib/porte-retrato.mjs';

const CAM = 'js/camera3p.js', JOGO = 'js/game.js', CORPO = 'js/corpo-3p.js', MAO = 'js/arma-na-mao.js';
const MUTANTES = {
  'corpo-perto': ['TC1', CAM, 'QUADRIL = { atras: 2.75,', 'QUADRIL = { atras: 1.7,'],
  'corpo-no-meio': ['TC1', CAM, 'lado: 0.74, alto: -0.15', 'lado: 0.28, alto: -0.15'],
  'campo-de-hoje': ['TC7', JOGO, "this.camera3p?.aproxima(this, 1 + PUNCH_ZOOM * Math.min(1, this._punchF || 0));", ''],
  'jogo-sem-camera': ['TC8', 'js/main.js', 'montaHud, camera3p,', 'montaHud,'],
  'mira-nao-chega': ['TC2', CAM, 'const MIRA = { atras: 1.5, lado: 0.74, alto: -0.27, fov: 44 };', 'const MIRA = QUADRIL;'],
  'braco-na-cruz': ['TC3', CAM, 'BAIXO_LADO = 0.4', 'BAIXO_LADO = 0'],
  'corpo-largo': ['TC3', CAM, 'LARGO = { lobisomem: 0.22,', 'LARGO = { lobisomem: 0,'],
  'cabeca-na-cruz': ['TC3', CAM, 'SEM_LADO_ALTO = 0.36', 'SEM_LADO_ALTO = -0.15'],
  'ombro-na-parede': ['TC4', CAM, 'this.segue(this.lado, this.livre(g, this.pivo, this.dir, lado, 3), lado, dt)', 'lado'],
  'atravessa-atras': ['TC4', CAM, 'this.segue(this.atras, this.livre(g, this.pivo, this.dir, atras), atras, dt)', 'atras'],
  'dentro-do-chao': ['TC4', CAM, 'if (!enterra(d)) continue;', 'continue;'],
  'volta-seca': ['TC5', CAM, 'Math.min(VOLTA_MAX * dt, (livre - eixo.ate) * chega(VOLTA, dt))', 'livre - eixo.ate'],
  'olho-na-camera': ['TC6', JOGO, "return this.camView === 'first' ? this.camera.getWorldPosition(out) : out.copy(this._eyeWorld);", 'return this.camera.getWorldPosition(out);'],
  'mexe-no-fov': ['TC6', CAM, 'cam.zoom = z; cam.updateProjectionMatrix();', 'cam.fov /= z; cam.updateProjectionMatrix();'],
  'vao-de-hoje': ['TC7', MAO, ' * (this.camera3p?.base ?? 1) * innerHeight', ' * innerHeight'],
  'capsula-na-lente': ['TC7', 'js/efeitos.js', 'this.camera3p?.capsula(this, c.m.position);', ''],
  'ligada-sempre': ['TC8', CAM, "get('camera3p') === '0'", "get('camera3p') === '9'"],
  'nasce-desligada': ['TC8', CAM, "get('camera3p') === '0'", "get('camera3p') !== '2'"],
  'zoom-fica': ['TC8', CAM, "if (g.camView !== 'third') { if (this.base === 1) return; this.base = 1; }", ''],
  'luneta-no-ombro': ['TC9', CAM, 'WEAPONS[p.weapon]?.scope ? k : 0', '0'],
  'ombro-sem-luneta': ['TC9', CORPO, 'shoulder && WEAPONS[p.weapon]?.scope ? 1 - ads * ads * (3 - 2 * ads) : 1', '1'],
  'corpo-na-luneta': ['TC9', CORPO, 'Math.min(boomLen, this._tpBoomClear ?? boomLen)', '(this._tpBoomClear ?? boomLen)'],
  'degrau-seco': ['TC9', CAM, 'DEGRAU = 14', 'DEGRAU = 1e4'],
};
// a troca de texto entra antes do jogo ser carregado, e a bancada de porte já o carrega
const troca = MUTANTES[process.argv.find((a) => a.startsWith('--mutante='))?.slice(10)];
if (troca) registerHooks({ load(url, ctx, next) { const r = next(url, ctx); if (!url.endsWith(`/public/${troca[1]}`)) return r;
  const txt = Buffer.from(r.source).toString(); if (txt.split(troca[2]).length !== 2) { console.error('mutante não encaixa'); process.exit(2); } return { ...r, source: txt.replace(troca[2], troca[3]) }; } });
const { monta, medidas, escolheMutante, placar, DT, G } = await import('./lib/porte-corpo.mjs');
const mutante = escolheMutante(MUTANTES), vale = (n) => !mutante || mutante[0] === n, HOJE = process.argv.includes('--hoje');
const { THREE, Game, bootGame, initTextures, seedRandom } = await import('./harness.mjs'), { Camera3P } = await import('../../public/js/camera3p.js');
const fonte = (arq) => { const txt = readFileSync(`public/${arq}`, 'utf8'); return troca?.[1] === arq ? txt.replace(troca[2], troca[3]) : txt; };
const { regra, fecha } = placar(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), P = Game.prototype, n1 = (x) => x.toFixed(1).replace('.', ',');
const nova = () => (HOJE ? null : new Camera3P()), CIMA = V(0, 1, 0), CRUZ = 14 / 7.2;

/* O mandrake filmado pelas funções do jogo, num chão liso. */
const corpo = async (id, busca) => { const m = await monta(busca, { arma: 'ak', id }); return [m, medidas(m)]; }, mandrake = await corpo('mandrake', '?porte=1234'), H = 720;
function filma(aspecto, [m, k] = mandrake, id = 'mandrake') {
  const g = { playerTP: { group: m.c.group, ctrl: m.c, selfMeshes: [] }, camera: new THREE.PerspectiveCamera(70, aspecto, 0.08, 400), camView: 'third', world: { groundHeightAt: () => 0, occluders: [] }, ray: new THREE.Raycaster(), bots: [],
    _tpEul: new THREE.Euler(), _tpFwd: V(), _tpRight: V(), _tpOrbitYaw: 0, _tpOrbitPitch: 0, _tpShoulderSide: 1, _eyeWorld: V(0, 1.62, 0), _ensurePlayerTP() {}, _updatePlayerTPCamera: P._updatePlayerTPCamera, camera3p: nova(),
    player: { weapon: 'ak', pos: V(), vel: V(), yaw: Math.PI, pitch: -8 / G, crouchF: 0, grounded: true, alive: true, scoped: false, def: { id } } };
  g.anda = (n, vel = 0) => { for (let i = 0; i < n; i++) { g.player.vel.set(0, 0, vel); P._updatePlayerTP.call(g, DT, vel, 1.62); const d = (g.player.scoped ? 66 : 70) - g.camera.fov; g.camera.fov += Math.sign(d) * Math.min(Math.abs(d), 4 * DT / 0.11); g.camera.updateProjectionMatrix(); g.camera3p?.aproxima(g, 1); m.c.group.updateMatrixWorld(true); } g.camera.updateMatrixWorld(true); };
  g.px = (q) => { const s = q.clone().project(g.camera); return [(s.x + 1) / 2 * H * aspecto, (1 - s.y) / 2 * H]; };
  g.quadro = () => { let topo = [0, 1e9], pe = -1e9; for (let i = 0; i < k.corpo.geometry.attributes.position.count; i += 2) { const s = g.px(k.mundo(i)); if (s[1] < topo[1]) topo = s; pe = Math.max(pe, s[1]); } const y = (o) => g.px(k.lugar(o))[1] / H * 100;
    return { topo: topo[1] / H * 100, alto: (pe - topo[1]) / H * 100, cruz: (H * aspecto / 2 - topo[0]) / H * 100, tornozelo: Math.max(y('LeftFoot'), y('RightFoot')), peito: y('Spine02'), joelho: Math.min(y('LeftLeg'), y('RightLeg')) }; };
  // % da altura entre a cruz de um alvo a `d` metros e o pixel mais perto do corpo ou da arma
  g.livre = (d) => { const W = Math.round(H * aspecto), r = retrato({ THREE, grupo: m.c.group, arma: k.gun, cam: g.camera, W, H }), [cx, cy] = g.px(V(0, 0, -1).applyEuler(new THREE.Euler(g.player.pitch, g.player.yaw, 0, 'YXZ')).multiplyScalar(d).add(g._eyeWorld)); let perto = 1e9; r.quem.forEach((v, i) => { if (v) perto = Math.min(perto, Math.hypot(i % W + 0.5 - cx, Math.floor(i / W) + 0.5 - cy)); }); return perto / H * 100; };
  return g;
}
const faixa = (l, f) => { const v = l.map(f); return `${n1(Math.min(...v))} a ${n1(Math.max(...v))}`; }, dentro = (l, f, a, b) => l.every((q) => f(q) >= a && f(q) <= b);

if (vale('TC1') || vale('TC2') || vale('TC3')) {
  const quadril = [], mira = [], longe = [], perto = [], [m] = mandrake;
  for (const a of [16 / 9, 3 / 2]) { const g = filma(a), v = (l) => { l.push(g.quadro()); if (vale('TC3')) { longe.push(g.livre(12)); perto.push(g.livre(3)); } };
    g.anda(120); v(quadril); for (const vel of [1.3, 5.35]) { g.anda(90, vel); for (let i = 0; i < 4; i++) { g.anda(8, vel); v(quadril); } } g.anda(120); m.c.shoot(); g.anda(8); v(quadril); g.anda(120); g.player.scoped = true; g.anda(40); v(mira); for (let i = 0; i < 4; i++) { g.anda(i ? 9 : 60, 1.3); v(mira); } g.player.scoped = false; g.anda(60); }
  if (vale('TC1')) regra('TC1', dentro(quadril, (q) => q.alto, 51, 60) && dentro(quadril, (q) => q.topo, 41, 49) && dentro(quadril, (q) => q.cruz, 13, 22.2) && dentro(quadril, (q) => q.tornozelo, 0, 100), `do quadril, em 16:9 e 3:2: corpo com ${faixa(quadril, (q) => q.alto)}% da altura (51 a 60), topo da cabeça a ${faixa(quadril, (q) => q.topo)}% (41 a 49), cabeça a ${faixa(quadril, (q) => q.cruz)}% da cruz (13 a 22,2), tornozelo a ${faixa(quadril, (q) => q.tornozelo)}% (≤100)`);
  if (vale('TC2')) regra('TC2', dentro(mira, (q) => q.topo, 22.9, 37.3) && dentro(mira, (q) => q.cruz, 35, 59.1) && dentro(mira, (q) => q.peito, 0, 100) && dentro(mira, (q) => q.joelho, 100, 999), `mirando: topo a ${faixa(mira, (q) => q.topo)}% (22,9 a 37,3), cabeça a ${faixa(mira, (q) => q.cruz)}% da cruz (35 a 59,1), peito a ${faixa(mira, (q) => q.peito)}% (≤100) e joelho a ${faixa(mira, (q) => q.joelho)}% (≥100)`);
  if (vale('TC3')) { const chao = [], parede = [], g = filma(1.5); g.anda(60);
    for (const grau of [-60, -45, -30, -15, 20, 45]) { g.player.pitch = grau / G; g.anda(60); chao.push(g.livre(grau < 0 ? 1.62 / Math.sin(-grau / G) : 12)); } g.player.pitch = -8 / G;
    // o corpo olha para +Z: o ombro direito fica em −X
    for (const lado of [1, -1]) for (const x of [0.4, 0.55, 0.75]) for (const mirando of [false, true]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4, 40)); p.position.set(-lado * (x + 0.1), 2, 0); p.updateMatrixWorld(true); g.world.occluders = [p]; g._tpShoulderSide = lado; g.camera3p?.zera(); g._tpBoomClear = undefined; g.player.scoped = mirando; g.anda(60); parede.push(g.livre(12)); }
    { const g = filma(1.5, await corpo('lobisomem', '?porte=0'), 'lobisomem'); g.anda(100); perto.push(g.livre(3)); }
    regra('TC3', Math.min(...longe) >= 6.2 && Math.min(...perto, ...chao, ...parede) >= CRUZ, `livre em volta da cruz: ${n1(Math.min(...longe))}% com alvo a 12 m (≥6,2); ${n1(Math.min(...perto))}% a 3 m, ${n1(Math.min(...chao))}% olhando de 60° para baixo a 45° para cima, ${n1(Math.min(...parede))}% com parede no ombro (≥${n1(CRUZ)})`); }
}

/* O jogo de verdade, sem bots, num mapa. */
const texturas = initTextures(), partida = (mapa, visao = 'third', busca = '') => { globalThis.location.search = busca; const g = bootGame(mapa, { textures: texturas, bots: 0, settings: { camView: visao } }); globalThis.location.search = '';
  for (let i = 0; i < 900 && g.state !== 'live'; i++) g.update(DT); for (const b of g.bots) { b.alive = false; b.respawnAt = Infinity; b.pos.set(0, -300, 0); } g.keys = {}; return g; };
const MAPAS = ['lajes', 'escadao', 'mansao', 'piscina_treta'];
if (vale('TC4') || vale('TC5')) {
  let casos = 0, fura = 0, chao = 0, corte = [0, 0]; const vaivem = [0, 0];
  for (const mapa of MAPAS) for (const novo of [0, 1]) { if (novo === 0 && !vale('TC5') && !vale('TC4')) continue;
    const g = partida(mapa), p = g.player, R = new THREE.Raycaster(), occ = g.world.occluders, nos = g.world.waypoints.nodes; g.camera3p = novo ? nova() : null;
    const bate = (a, b) => { const d = b.clone().sub(a), l = d.length(); if (l < 1e-4) return false; R.set(a, d.multiplyScalar(1 / l)); R.far = l; if (R.intersectObjects(occ, true).length) return true; for (const c of g.world.camBlockers || []) { const q = R.ray.intersectBox(c, V()); if (q && q.distanceTo(a) < l && !c.containsPoint(a)) return true; } return false; };
    const poe = (no) => { p.pos.set(no.x, g.world.groundHeightAt(no.x, no.z, (no.y || 0) + 0.5), no.z); p.vel.set(0, 0, 0); g.camera3p?.zera(); g._tpBoomClear = undefined; g._tpBoomBlockedGrace = 0; g._eyeWorld.set(p.pos.x, p.pos.y + 1.62, p.pos.z); };
    if (vale('TC4')) for (let i = 0; i < nos.length; i += Math.max(1, Math.floor(nos.length / 40))) { poe(nos[i]); const olho = g._eyeWorld.clone();
      // nó dentro de um móvel não é lugar de jogador: algo corta o corpo, ou os raios saem sem bater e voltam batendo
      const pe = olho.clone().setY(p.pos.y + 0.3); if (bate(pe, olho) || bate(olho, pe)) continue;
      let preso = 0; for (let a = 0; a < 8; a++) { const f = olho.clone().add(V(3, 0, 0).applyAxisAngle(CIMA, a * Math.PI / 4)); if (!bate(olho, f) && bate(f, olho)) preso++; } if (preso >= 4) continue;
      for (let y = 0; y < 8; y++) for (const grau of [-20, 0, 28]) { poe(nos[i]); p.yaw = y * Math.PI / 4; p.pitch = grau / G; g._updatePlayerTPCamera(DT, 1.62); const cam = g.camera; Object.assign(cam, { fov: 70, aspect: 1.5, zoom: 1 }); g.camera3p?.aproxima(g, 1); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
        const cantos = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => V(a, b, -1).unproject(cam)); if (cantos.some((q) => bate(cam.position, q) || bate(q, cam.position))) corte[novo]++; if (!novo) continue; casos++;
        const passos = g.camera3p ? [olho, g.camera3p.pivo, cam.position] : [olho, cam.position]; if (passos.some((q, j) => j && (bate(passos[j - 1], q) || bate(q, passos[j - 1])))) fura++; if (cam.position.y < g.world.groundHeightAt(cam.position.x, cam.position.z, cam.position.y) + 0.05) chao++; } }
    if (vale('TC5')) { let s = 7; const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let t = 0; t < 8; t++) { poe(nos[Math.floor(sorte() * nos.length)]); p.yaw = sorte() * 6.28; let ate = 0, giro = 0, z0 = null, sai = null;
        for (let i = 0; i < 480; i++) { if (i >= ate) { ate = i + 20 + sorte() * 50; giro = sorte() < 0.3 ? 0 : (sorte() - 0.5) * 8; g.keys = { KeyW: sorte() < 0.7, KeyA: sorte() < 0.4, KeyD: sorte() < 0.3 }; } p.yaw += giro * DT; p.pitch = -8 / G; p.hp = 1e9; g.update(DT);
          const z = g.camera.position.clone().sub(p.pos).applyAxisAngle(CIMA, -p.yaw).z, d = z0 === null || i < 5 ? 0 : z - z0; z0 = z;
          if (d > 0.004) { sai ??= { n: 0, m: 0 }; sai.n++; sai.m += d; } else if (d < -0.004) { if (sai && sai.n <= 6 && sai.m > 0.02 && d < -0.02) vaivem[novo]++; sai = null; } } } }
    g.dispose(); }
  if (vale('TC4')) regra('TC4', !fura && !chao && corte[1] <= casos / 1000, `em ${MAPAS.join(', ')}: ${casos} lugares e direções, ${fura} atravessando parede ou pano (0), ${chao} dentro do chão (0), plano de corte na parede em ${corte[1]} (≤${n1(casos / 1000)}; hoje ${corte[0]})`);
  if (vale('TC5')) regra('TC5', vaivem[1] <= vaivem[0] / 2, `correndo e virando nesses mapas, a câmera foi e voltou em menos de 100 ms ${vaivem[1]} vezes (hoje ${vaivem[0]}; no máximo a metade)`);
}

if (vale('TC6') || vale('TC7')) {
  const roda = (busca) => { const g = partida('posto_treta', 'third', busca), p = g.player, l = []; if (HOJE) g.camera3p = null; const no = g.world.waypoints.nodes[40]; p.pos.set(no.x, g.world.groundHeightAt(no.x, no.z, 0.5), no.z); p.yaw = 1; g.time = 100; seedRandom(7); p.weapon = 'ak'; p.ammo.ak = { mag: 30, res: 90 }; const tiro = g._fireHitscan; g._fireHitscan = function (...a) { l.push(['tiro', ...a[1].toArray(), ...a[2].toArray()]); return tiro.apply(this, a); }; const cospe = g._ejectCasing; const campo = { quadril: [], mira: [] }; let desvio = 0, medidos = 0, capsula = 0; g._ejectCasing = function () { cospe.call(this); if (this._casings.length) capsula = Math.max(capsula, this._casings.at(-1).m.position.distanceTo(this._eyeWorld)); };
    for (let i = 0; i < 420; i++) { g.keys = { KeyW: i % 200 < 80, KeyD: i % 90 < 30, ControlLeft: i > 330 }; p.yaw += Math.sin(i / 25) * 0.02; p.pitch = Math.sin(i / 60) * 0.25; p.hp = 1e9; p.scoped = i > 150 && i < 260; g.mouseDown0 = i % 100 > 70; g.update(DT);
      l.push([...p.pos.toArray(), p.yaw, p.pitch, g.camera.fov, g._aimF, g.bloom, p.recoilP || 0, p.ammo.ak.mag, ...g._eyeWorld.toArray()]);
      (p.scoped ? (g._aimF === 1 ? campo.mira : []) : g._aimF === 0 ? campo.quadril : []).push(2 * Math.atan(1 / g.camera.projectionMatrix.elements[5]) * G); const x = g.el.crosshair.style; if (x.visibility === 'hidden') continue; const alvo = V(0, 0, -1).applyEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ')); g.ray.set(g._eyeWorld, alvo); g.ray.far = 200; const b = g.ray.intersectObjects(g.world.occluders, false)[0], q = V((parseFloat(x.left) / 50) - 1, 1 - parseFloat(x.top) / 50, 0.5).unproject(g.camera).sub(g.camera.position).normalize();
      // se a câmera vê o ponto que o tiro acerta, a cruz tem de estar nele
      if (b) { const v = b.point.clone().sub(g.camera.position), d = v.length(); v.normalize(); g.ray.set(g.camera.position, v); g.ray.far = d - 0.05; if (!g.ray.intersectObjects(g.world.occluders, false).length) { medidos++; desvio = Math.max(desvio, v.angleTo(q) * G); } }
      if (g.el.crosshair.classList.contains('prec')) { const ch = parseFloat(x['--ch']), f = g.camera.projectionMatrix.elements[5] / (g.camera.zoom || 1) * (g.camera3p?.base ?? 1); (l.vaos ||= []).push([ch, f]); } }
    g.dispose(); return { l, campo, desvio, medidos, capsula, vaos: l.vaos || [], camera: !!g.camera3p }; };
  const a = roda('?camera3p=0'), b = roda(''), igual = a.l.length === b.l.length && a.l.every((x, i) => x.length === b.l[i].length && x.every((y, j) => y === b.l[i][j])), tiros = a.l.filter((x) => x[0] === 'tiro').length;
  if (vale('TC6')) regra('TC6', igual && tiros >= 10, `${a.l.length - tiros} quadros e ${tiros} tiros com a câmera nova e com a antiga: ${igual ? 'iguais' : 'diferentes'} em lugar, direção, campo de visão, precisão, recuo e munição`);
  if (vale('TC7')) { const r = b.vaos.map(([ch, f], i) => [ch, a.vaos[i][0] * f / a.vaos[i][1]]).filter(([ch, quer]) => ch > 2.05 && ch < 25.9 && quer < 25.9), erro = Math.max(0, ...r.map(([ch, quer]) => Math.abs(ch - quer)));
    regra('TC7', b.camera && b.medidos > 100 && b.desvio <= 0.1 && r.length > 10 && erro <= 0.15 && b.capsula <= 0.7 && dentro(b.campo.quadril, (x) => x, 54, 56) && dentro(b.campo.mira, (x) => x, 43, 45), `a cruz fica a ${b.desvio.toFixed(2)}° do ponto que o tiro acerta em ${b.medidos} quadros (≤0,1) e o vão da mira aberta difere ${erro.toFixed(2)} px do cone em ${r.length} (≤0,15); a cápsula nasce a ${b.capsula.toFixed(2)} m do olho (≤0,7; hoje ${a.capsula.toFixed(2)}); campo de visão do quadril ${faixa(b.campo.quadril, (x) => x)}° e mirando ${faixa(b.campo.mira, (x) => x)}° (55 e 44, ±1; hoje ${faixa(a.campo.quadril, (x) => x)} e ${faixa(a.campo.mira, (x) => x)})`); }
}

if (vale('TC8')) {
  const cria = (busca) => { globalThis.location.search = busca; const g = partida('posto_treta', 'first', busca), tem = !!g.camera3p; g.dispose(); return tem; }, chaves = ['', '?camera3p=0', '?porte=0', '?camera3p=2'].map(cria);
  const passa = /montaHud, camera3p,/.test(fonte('js/main.js')) && /const camera3p = await import\('\.\/camera3p\.js'\)/.test(fonte('js/main.js'));
  const trilha = (busca) => { const g = partida('posto_treta', 'third', busca), p = g.player, l = []; for (let i = 0; i < 20; i++) g.update(DT); for (const modo of ['first', 'shoulder']) { g.setCamView(modo); for (let i = 0; i < 60; i++) { p.yaw += 0.03; p.scoped = i > 30; p.hp = 1e9; g.update(DT); if (i) l.push([...g.camera.position.toArray(), ...g.camera.quaternion.toArray(), g.camera.zoom, g.camera.fov]); } p.scoped = false; g.setCamView('third'); for (let i = 0; i < 20; i++) g.update(DT); } g.dispose(); return l; };
  const a = trilha('?camera3p=0'), b = trilha(''), igual = a.every((x, i) => x.every((y, j) => Math.abs(y - b[i][j]) < 1e-12));
  regra('TC8', String(chaves) === 'true,false,true,true' && passa && igual, `a câmera nova existe sem chave/=0/com porte=0/=2: ${chaves.map((x) => (x ? 'sim' : 'não')).join('/')} (sim/não/sim/sim); a abertura da partida ${passa ? 'entrega' : 'não entrega'} a câmera ao jogo; 1ª pessoa e ombro com ela: ${igual ? 'iguais à antiga' : 'diferentes da antiga'}`);
}

if (vale('TC9')) {
  // a mira abre num engasgo de 150 ms, maior que ela: o pior caso de quem esconde o corpo aos poucos
  const olhos = V(0, 1.62, 0), lunetas = ['third', 'shoulder'].map((modo) => { const g = filma(1.5), longe = () => g.camera.position.distanceTo(olhos) * 100; g.camView = modo; g.player.weapon = 'awp'; g.anda(60); const antes = longe(); g.player.scoped = true; P._updatePlayerTP.call(g, 0.15, 0, 1.62); g.anda(20); const r = [longe(), g.camera.zoom, !!g.playerTP.selfOccluded]; g.player.scoped = false; g.anda(20); return [...r, !g.playerTP.selfOccluded && Math.abs(longe() - antes) <= 1]; });
  const g = filma(1.5); g.anda(60);
  const dist = () => g.camera.position.distanceTo(g._eyeWorld), d = [dist()]; g.player.scoped = true; for (let i = 0; i < 20; i++) { g.anda(1); d.push(dist()); } const fim = d.at(-1), fecha11 = d.findIndex((x) => Math.abs(x - fim) < 0.01) * DT, volta = Math.max(...d.slice(1).map((x, i) => x - d[i])); g.player.scoped = false; g.anda(60);
  // o degrau do jogo sobe num quadro só (STEP_H, public/js/game.js)
  let y = g.camera.position.y, tranco = 0; g.player.pos.y = 0.3; g._eyeWorld.y = 1.92; for (let i = 0; i < 30; i++) { g.anda(1); tranco = Math.max(tranco, Math.abs(g.camera.position.y - y)); y = g.camera.position.y; } g.player.pos.y = 0;
  regra('TC9', lunetas.every(([d, zoom, some, volta]) => d <= 1 && Math.abs(zoom - 1) < 1e-3 && some && volta) && fecha11 <= 0.11 + 2 * DT && volta <= 0.002 && tranco <= 0.1, `com luneta, nos modos third e shoulder, a câmera fica a ${lunetas.map((l) => n1(l[0])).join(' e ')} cm do olho (≤1), o zoom em ${lunetas.map((l) => l[1].toFixed(2)).join(' e ')} (1), o próprio corpo ${lunetas.map((l) => (l[2] ? 'some' : 'tapa a tela')).join(' e ')}, e ao soltar ela ${lunetas.map((l) => (l[3] ? 'volta' : 'não volta')).join(' e ')}; a mira fecha em ${fecha11.toFixed(2)} s (≤0,14) e volta ${(volta * 100).toFixed(1)} cm no caminho (≤0,2); um degrau de 30 cm move a câmera ${n1(tranco * 100)} cm no pior quadro (≤10)`);
}
fecha();
