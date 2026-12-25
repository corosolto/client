/* A lente mostra o que o tiro acerta, sem mudar a precisão de quem mira?
   Partida de verdade em Node; a arma é um osso de mentira com os sockets da ficha, e quem a leva ao olho é o AuthoredViewModels do jogo.
   Referência medida em docs/MIRA-NA-LENTE.md (vídeo de 1920x1080 a 60 quadros por segundo).
   ML1 o que está no centro do retículo é o que o tiro acerta: alvo a 30 e a 60 m, com a câmera parada, girando e em recuo, em 1ª e 3ª pessoa.
   ML2 a lente amplia o mesmo que a máscara de antes, em 3:2, 16:9 e celular, e o mundo em volta abre no máximo 10%.
   ML3 a subida leva de 0,25 a 0,35 s (0,30 na referência), chega ao centro da tela e a descida é mais curta.
   ML4 precisão, dispersão, coice e sensibilidade com a luneta aberta são os de `?lente=0`, quadro a quadro.
   ML5 em nenhum quadro falta referência de mira: ou a cruz, ou a lente aberta.
   ML6 depois do tiro de ferrolho a lente fica de 0,1 a 0,25 s para o coice aparecer, e baixa.
   ML7 o desenho da lente custa pouco: até 512 px, sem redesenhar sombra, só com a luneta no olho, e devolve o renderer como achou.
   ML8 a ótica de cada arma está onde a malha diz (precisa dos GLB privados; sem eles, avisa).
   ML9 `?lente=0`, arma sem ótica no modelo e módulo que não desceu ficam com a máscara de tela cheia, e o boot não baixa a lente.
   Uso: node --no-warnings tools/eval/mira-lente-check.mjs [--mutante=nome] [--self-test] [--tabela] */
import fs from 'node:fs'; import { registerHooks } from 'node:module'; import { spawnSync } from 'node:child_process';

const L = 'js/mira-lente.js', JOGO = 'js/game.js', DADOS = 'js/data/oticas.js', VM = 'js/authoredvm.js';
const MUTANTES = {
  'lente-no-cano': ['ML1', L, 'c.quaternion.copy(camera.quaternion);', 'c.quaternion.copy(camera.quaternion); c.rotateX(-0.004);'],
  'reticulo-no-vidro': ['ML1', L, 'vec2 uv = .5 + p * escala,', 'vec2 uv = .5 + (p - centro) * escala,'],
  'zoom-curto': ['ML2', L, 'u.escala.value = 0.5 / meia;', 'u.escala.value = 0.4 / meia;'],
  'mundo-amplia': ['ML2', L, 'const FOV_MUNDO = 66;', 'const FOV_MUNDO = 22;'],
  'subida-seca': ['ML3', L, 'const SOBE_S = 0.3,', 'const SOBE_S = 0.11,'],
  'salto-na-volta': ['ML3', L, 'this.sobe = quer; this.t = quer ? 1 - Math.cbrt(1 - this.f) : 0.5 - Math.sin(Math.asin(1 - 2 * this.f) / 3);', 'this.sobe = quer;'],
  'fora-do-olho': ['ML3', VM, 'const alvo = lente || (', 'const alvo = ('],
  'precisao-pela-lente': ['ML4', JOGO, 'const z1 = zMundo;', 'const z1 = this._zoomFov(p.weapon);'],
  'cone-espera-a-arma': ['ML4', JOGO, 'adsF, bloom: this.bloom, scoped: p.scoped }', 'adsF, bloom: this.bloom, scoped: this._lente?.ligada ? this._lente.f === 1 : p.scoped }'],
  'giro-de-quadril': ['ML4', JOGO, '(this._zoomFov(this.player.weapon) - this.camera.fov) * l.f', '0'],
  'sem-cruz': ['ML5', JOGO, 'this._lente?.aberta > 0.88', 'this.player.scoped'],
  'baixa-no-tiro': ['ML6', JOGO, 'this._lente?.segura(this.time);', ''],
  'sem-coice': ['ML6', L, 'ads.off[2] = COICE[2] * coice;', ''],
  'coice-seco': ['ML6', L, 'Math.max(coice, this.batida * Math.exp(-dt / COICE_TAU))', 'coice'],
  'redesenha-sombra': ['ML7', L, 'sm.autoUpdate = sm.needsUpdate = false;', ''],
  'sempre-ligada': ['ML7', L, 'if (this.aberta <= 0) return;', ''],
  'otica-torta': ['ML8', DADOS, 'awp: { olho: [1.64, -0.98, -2.35]', 'awp: { olho: [0.4, -0.98, -2.35]'],
  'vidro-na-frente': ['ML8', DADOS, 'olho: [1.1, 0, -0.8]', 'olho: [1.1, 0, 0.2]'],
  'inventa-otica': ['ML9', DADOS, '  awp: {', '  mosin: { olho: [0, 0, 0], alvo: [0, 0, 20], raio: 1.5, fora: 2 },\n  awp: {'],
  'lente-no-boot': ['ML9', 'js/main.js', "await import('./mira-lente.js').then((m) => m.MiraLente)", 'MiraLente'],
  'chave-morta': ['ML9', L, "get('lente') !== '0'", "get('lente') !== '9'"],
};
const nome = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10), troca = MUTANTES[nome];
if (nome && !troca) { console.error(`mutante desconhecido: ${nome}`); process.exit(2); }
if (process.argv.includes('--self-test')) {
  let ruins = 0;
  for (const [a, quer, regra] of [[[], 0], ...Object.entries(MUTANTES).map(([n, [r]]) => [[`--mutante=${n}`], 1, r])]) {
    const r = spawnSync(process.execPath, ['--no-warnings', process.argv[1], ...a], { encoding: 'utf8', env: process.env });
    const semGlb = regra === 'ML8' && /^-- ML8/m.test(r.stdout), certo = semGlb || (r.status === quer && (!regra || new RegExp(`^XX ${regra} `, 'm').test(r.stdout)));
    if (!certo) ruins++; console.log(`${certo ? 'ok' : 'XX'} ${(a[0] || 'normal').padEnd(32)} saiu ${r.status}${regra ? `, tem de morder ${regra}` : ''}${semGlb ? ' (sem GLB, não medido)' : ''}`);
    if (!certo) console.log(r.stdout.slice(-1200), r.stderr.slice(-600));
  }
  process.exit(ruins ? 1 : 0);
}
let encaixou = !troca, menu = fs.readFileSync('public/js/main.js', 'utf8');
if (troca?.[1] === 'js/main.js') { encaixou = menu.split(troca[2]).length === 2; menu = menu.replace(troca[2], troca[3]); }
if (troca) registerHooks({ load(url, ctx, next) { const r = next(url, ctx); if (!url.split('?')[0].endsWith(`/public/${troca[1]}`)) return r;
  const txt = Buffer.from(r.source).toString(); if (txt.split(troca[2]).length !== 2) { console.error(`mutante ${nome} não encaixa`); process.exit(2); } encaixou = true; return { ...r, source: txt.replace(troca[2], () => troca[3]) }; } });

const { THREE, bootGame, initTextures } = await import('./harness.mjs');
const { AuthoredViewModels } = await import('../../public/js/authoredvm.js'), { OTICAS } = await import('../../public/js/data/oticas.js');
if (!encaixou) { console.error('mutante não encaixa'); process.exit(2); }
const DT = 1 / 60, G = 180 / Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), n = (x, k = 1) => x.toFixed(k).replace('.', ',');
const reprova = [], regra = (r, ok, txt) => { console.log(`${ok ? 'ok' : 'XX'} ${r} ${txt}`); if (!ok) reprova.push(r); };
const { MiraLente } = await import('../../public/js/mira-lente.js');
const texturas = initTextures(), TELAS = { '3:2': [1500, 1000], '16:9': [1920, 1080], celular: [844, 390], 'celular em pé': [390, 844] };

/* Uma arma de fábrica sem malha: mount, osso torto e os três pontos da ficha. */
function arma(g, id) {
  const a = new AuthoredViewModels(g.vm.root, null, {}), mount = new THREE.Group(), osso = new THREE.Object3D(), p = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); osso.add(o); return o; };
  osso.rotation.set(0.3, -0.5, 0.2); mount.add(osso); g.vm.root.add(mount);
  const entry = { key: 'fab#fixo', family: 'sniper', mount, frame: { x: 0.21, y: -0.05, z: -0.45, rotDeg: [1.69, 4, 6.19] }, queue: [], state: 'idle', action: null, drawTime: 1, drawDuration: 0, weaponMeshes: [], handMeshes: [], cameraFov: 44, cameraAspect: 16 / 9,
    mint: { active: osso, fabrica: true, weaponId: id, wraps: new Map() }, mixer: { update() {} }, clips: new Map(),
    sockets: { sight: p(0, 0.05, 0), muzzle: p(0, 0.05, 0.4), up: p(0, 0.15, 0) } };
  Object.assign(a, { weapon: id, entry: () => entry, active: () => true, setWeapon() { return true; }, shoot() {}, reload() {}, draw() {}, muzzleVm: () => null, muzzleWorld: () => null, _stepEntry() {} });
  g.vm.authored = a; return entry;
}
/* `desenhos` guarda o que chega ao renderer: alvo, câmera e sombra na hora de cada chamada. */
function partida({ busca = '', visao = 'first', id = 'awp', tela = '3:2' } = {}) {
  [globalThis.innerWidth, globalThis.innerHeight] = TELAS[tela]; Object.assign(globalThis.window ?? {}, { innerWidth, innerHeight }); globalThis.location.search = busca;
  const g = bootGame('posto_treta', { textures: texturas, bots: 0, settings: { camView: visao, quality: 'high' } });
  for (let i = 0; i < 900 && g.state !== 'live'; i++) g.update(DT); for (const b of g.bots) { b.alive = false; b.respawnAt = Infinity; b.pos.set(0, -300, 0); }
  g.camera.aspect = innerWidth / innerHeight; g.vmCamera.aspect = g.camera.aspect; g.onResize?.();
  const r = { alvo: null, desenhos: [], shadowMap: { autoUpdate: true, needsUpdate: false }, outputColorSpace: 'srgb' };
  g.renderer = { ...r, __postPatched: true, getPixelRatio: () => 1, getRenderTarget: () => r.alvo, setRenderTarget: (a) => { r.alvo = a; }, clearDepth() {}, info: { render: {}, memory: {} },
    render(cena, cam) { cena.updateMatrixWorld(true); cam.updateMatrixWorld(true); if (r.alvo) r.desenhos.push({ alvo: r.alvo, cam: cam.clone(), sombra: this.shadowMap.autoUpdate || this.shadowMap.needsUpdate }); } };
  g.r = r; const p = g.player; p.weapon = id; p.primary = id; p.ammo[id] ??= { mag: 5, res: 30 }; p.ammo[id].mag = 5; p.reloadUntil = 0; p.drawUntil = 0; p.nextShotAt = 0;
  g.entrada = arma(g, id); g.keys = {}; const no = g.world.waypoints.nodes[40]; p.pos.set(no.x, g.world.groundHeightAt(no.x, no.z, 0.5), no.z); p.vel.set(0, 0, 0); p.yaw = 1; p.pitch = 0.05;
  g.anda = (q, cada) => { for (let i = 0; i < q; i++) { p.hp = 1e9; cada?.(i); g.update(DT, true); } }; g.anda(20); return g;
}
const frag = (() => { let f; const g = { scene: { userData: {} }, settings: { quality: 'high' }, vmScene: new THREE.Scene() }, l = new MiraLente(g); l.monta({ __postPatched: true, outputColorSpace: 'srgb', getPixelRatio: () => 1 }); f = l.vidro.material.fragmentShader; l.dispose(); return f; })();
const preso = /uv = \.5 \+ p \* escala/.test(frag);   // a amostra da lente parte do centro da tela, não do centro do vidro
/* Em pixels da lente (512 no diâmetro do alvo): onde o ponto do mundo aparece contra o retículo, que mora no centro da tela. */
const erroPx = (g, ponto) => { const d = g.r.desenhos.at(-1), u = g._lente.vidro.material.uniforms, q = ponto.clone().project(d.cam), lado = d.alvo.width / 2;
  const c = preso ? [0, 0] : [u.centro.value.x, u.centro.value.y].map((x) => x * u.escala.value * 2); return Math.hypot(q.x + c[0], q.y + c[1]) * lado; };
const tiro = (g, sorte = 0) => { let dir; const f = g._fireHitscan, sp = Math.random; g._fireHitscan = (quem, de, d) => { dir ??= [de.clone(), d.clone()]; }; Math.random = () => sorte; g.player.ammo[g.player.weapon].mag = 5; g.player.nextShotAt = 0; g._tryShoot(); Math.random = sp; g._fireHitscan = f; return dir; };

{ const l = [];
  for (const visao of ['first', 'third']) for (const caso of ['parado', 'girando', 'recuo']) { const g = partida({ visao }), p = g.player; g._scope(true, true); g.anda(40);
    if (caso === 'girando') g.anda(12, () => { p.yaw += 0.02; p.pitch += 0.008; }); if (caso === 'recuo') { tiro(g); g._scope(true, true); g.anda(3); }
    const antes = g.r.desenhos.length, W = g._zoomFov, cam = g.r.desenhos.at(-1), [de, dir] = tiro(g); for (const m of [30, 60]) l.push([`${visao} ${caso} ${m} m`, cam && antes ? erroPx(g, de.clone().addScaledVector(dir, m)) : NaN]); g.dispose(); }
  const pior = l.reduce((a, b) => (b[1] > a[1] || Number.isNaN(b[1]) ? b : a)); if (process.argv.includes('--tabela')) console.table(l);
  regra('ML1', l.every(([, e]) => e <= 1.5), `o tiro cai a ${n(pior[1], 2)} px de lente do retículo no pior caso (${pior[0]}; ≤1,5 de 512)`); }

{ const l = [], mundo = [];
  for (const tela of Object.keys(TELAS)) for (const id of ['awp', 'svd']) { const g = partida({ tela, id }); g._scope(true, true); g.anda(40); const d = g.r.desenhos.at(-1), u = g._lente.vidro.material.uniforms, t = (f) => Math.tan(f / G / 2);
    l.push([tela, id, (t(d.cam.fov) / (0.5 / u.escala.value)) / t(g._zoomFov(id)), u.raio.value * innerHeight / Math.min(innerWidth, innerHeight), d.cam.aspect]); mundo.push(t(70) / t(g.camera.fov)); g.dispose(); }
  const erro = Math.max(...l.map((x) => Math.abs(x[2] - 1))), cel = Math.min(...l.filter((x) => /cel/.test(x[0])).map((x) => x[3])), mesa = l.filter((x) => !/cel/.test(x[0])).map((x) => x[3]);
  if (process.argv.includes('--tabela')) console.table(l);
  regra('ML2', erro <= 0.01 && Math.max(...mundo) <= 1.1 && Math.min(...mundo) >= 1 && cel >= 0.55 && Math.min(...mesa) >= 0.38, `a lente amplia o de antes com ${n(erro * 100, 2)}% de erro (≤1), o mundo abre ${n((Math.max(...mundo) - 1) * 100)}% (≤10) e a lente ocupa ${n(Math.min(...mesa) * 100, 0)}% do menor lado da tela (referência 40, corte 38) e ${n(cel * 100, 0)}% no celular (≥55, a máscara de hoje tem 62)`); }

{ const g = partida(), u = () => g._lente.vidro.material.uniforms, fs = [], rs = [0]; g._scope(true, true); let sobe = 0; while (g._lente.f < 1 && sobe < 120) { g.anda(1); sobe++; fs.push(g._lente.f); rs.push(g._lente.ads.rotDeg[2]); } g.anda(30);
  const c = u().centro.value.length(), sinal = g.scene.userData.mira, cheio = sinal.f === 1 && sinal.lente === g._lente.vidro; g._scope(false, true); let desce = 0; while (g._lente.f > 0 && desce < 120) { g.anda(1); desce++; } const zero = g.scene.userData.mira.f === 0; g.anda(1);
  const passos = fs.map((f, i) => f - (fs[i - 1] || 0)), freia = passos.at(-1) < passos[0] / 4;
  const cheioF = Math.max(...passos), cheioR = Math.max(...rs.map((r, i) => Math.abs(r - (rs[i - 1] ?? 0)))); let salto = 0; for (const n of [3, 6, 9, 12]) { g.anda(40); let f = g._lente.f, r = g._lente.ads.rotDeg[2]; const ve = () => { g.anda(1); salto = Math.max(salto, Math.abs(g._lente.f - f) / cheioF, Math.abs(g._lente.ads.rotDeg[2] - r) / cheioR); f = g._lente.f; r = g._lente.ads.rotDeg[2]; }; g._scope(true, true); for (let i = 0; i < n; i++) ve(); g._scope(false, true); for (let i = 0; i < 5; i++) ve(); g._scope(true, true); for (let i = 0; i < 5; i++) ve(); g._scope(false, true); }
  g.anda(40);
  regra('ML3', sobe * DT >= 0.25 && sobe * DT <= 0.35 && desce < sobe && c <= 0.03 && freia && salto <= 1.1 && cheio && zero && !sinal.lente, `a arma chega ao olho em ${n(sobe * DT, 2)} s (0,25 a 0,35), freando no fim: ${freia ? 'sim' : 'não'}, desce em ${n(desce * DT, 2)} s, e a lente para a ${n(c * 50, 2)}% da tela do centro (≤1,5); soltando e apertando no meio, o maior passo é ${n(salto, 2)} do maior da subida inteira (≤1,1); userData.mira ${cheio && zero && !sinal.lente ? 'acompanha' : 'não acompanha'}`); g.dispose(); }

{ const roda = (busca) => { const g = partida({ busca }), p = g.player, l = [], giro = []; let bala = [0, 0, 0]; g.anda(5);
    for (let i = 0; i < 240; i++) { if (i === 10 || i === 130) g._scope(true, true); if (i === 14 || i === 60) bala = tiro(g, 0.7)[1].toArray(); if (i === 100) g._scope(false, true); g.keys = { KeyW: i > 160 && i < 200 }; g.anda(1); l.push([p.scoped, g._aimF, g.bloom, p.recoilP || 0, p.pitch, p.yaw, ...p.pos.toArray(), ...bala].map(Number)); giro.push(p.scoped && g._aimF === 1 && (i > 40 && i < 60 || i > 155) ? g._escalaMira(0.28) : 0); }
    g.dispose(); return [l, giro]; }, [a, ga] = roda(''), [b, gb] = roda('?lente=0');
  const dif = Math.max(...a.map((x, i) => Math.max(...x.map((y, k) => Math.abs(y - b[i][k]))))), gd = Math.max(...ga.map((x, i) => Math.abs(x - gb[i])));
  regra('ML4', dif < 1e-6 && gd < 1e-6 && ga.some((x) => x > 0), `com e sem a lente, mira, direção da bala, coice, olhar e posição diferem no máximo ${dif.toExponential(1)} em 240 quadros, e a sensibilidade com a luneta aberta ${gd.toExponential(1)} (≤1e-6)`); }

{ let cego = 0, q = 0; const g = partida(); const ve = () => { q++; if (g.el.crosshair.style.display === 'none' && !(g._lente.aberta > 0.8)) cego++; };
  for (const passo of [() => g._scope(true, true), () => tiro(g), () => g._scope(true, true), () => g._scope(false, true)]) { passo(); for (let i = 0; i < 45; i++) { g.anda(1); ve(); } }
  regra('ML5', cego === 0, `${cego} de ${q} quadros sem cruz e sem lente aberta, subindo, atirando e baixando (0)`); g.dispose(); }

{ const g = partida(); g._scope(true, true); g.anda(40); tiro(g); let fica = 0, alto = 0; const c0 = g._lente.vidro.material.uniforms.centro.value.y, r0 = g._lente.vidro.material.uniforms.raio.value; let coice = 0, dura = 0;
  while (g._lente.f === 1 && fica < 120) { g.anda(1); fica++; const u = g._lente.vidro.material.uniforms; coice = Math.max(coice, u.raio.value / r0 - 1); if (u.raio.value > r0 * 1.03) dura++; alto = Math.max(alto, u.centro.value.y - c0); } g.anda(30);
  regra('ML6', fica * DT >= 0.1 && fica * DT <= 0.25 && g._lente.f === 0 && coice >= 0.08 && coice <= 0.25 && dura >= 3 && dura <= 9, `a lente fica ${n(fica * DT, 2)} s no olho depois do tiro (0,1 a 0,25), chega ${n(coice * 100, 0)}% mais perto no coice (8 a 25, referência 13 a 19) por ${dura} quadros (3 a 9, referência 5) e ${g._lente.f === 0 ? 'baixa' : 'não baixa'}`); g.dispose(); }

{ const g = partida(); g.r.desenhos.length = 0; g.anda(20); const parado = g.r.desenhos.length; g.renderer.shadowMap.needsUpdate = true; g._scope(true, true); let abertos = 0; for (let i = 0; i < 40; i++) { g.anda(1); if (g._lente.aberta > 0) abertos++; } const d = [...g.r.desenhos], sm = g.renderer.shadowMap; g._scope(false, true); g.anda(20); g.r.desenhos.length = 0; g.anda(20); const baixou = g.r.desenhos.length;
  regra('ML7', !parado && !baixou && d.length > 5 && d.length === abertos && d.every((x) => x.alvo.width <= 512 && x.alvo.height <= 512 && !x.sombra) && g.r.alvo === null && sm.autoUpdate && sm.needsUpdate, `${parado} desenhos da lente no quadril e ${baixou} depois de baixar (0); mirando, ${d.length} em 40 quadros e aberta em ${abertos}, a ${Math.max(...d.map((x) => x.alvo.width))} px (≤512), ${d.filter((x) => x.sombra).length} com sombra (0), e o renderer volta ${g.r.alvo === null && sm.autoUpdate && sm.needsUpdate ? 'como estava' : 'diferente'}`); g.dispose(); }

{ const pasta = 'public/private-assets/viewmodels/fabrica', faltam = Object.keys(OTICAS).filter((w) => !fs.existsSync(`${pasta}/${w}-fabrica.glb`));
  if (faltam.length === Object.keys(OTICAS).length) console.log('-- ML8 sem os GLB privados da fábrica: não medido');
  else { const { parseGlb } = await import('./lib/glbchars-node.mjs'), l = [];
    for (const [w, o] of Object.entries(OTICAS)) { if (faltam.includes(w)) continue; const g = await parseGlb(fs.readFileSync(`${pasta}/${w}-fabrica.glb`)), s = g.scene, m = new THREE.AnimationMixer(s); m.clipAction(g.animations.find((a) => a.name === 'idle')).play(); m.update(0); s.updateMatrixWorld(true);
      const P = (q) => s.getObjectByName(`SOCKET_FAB_${q}`).getWorldPosition(V()), S0 = P('SIGHT'), f = P('MUZZLE').sub(S0).normalize(), up = P('UP').sub(S0); up.addScaledVector(f, -up.dot(f)).normalize(); const x = V().crossVectors(f, up);
      const T = []; s.traverse((k) => { if (!k.isMesh || /FP_/.test(k.name) || /FP_/.test(k.material?.name)) return; k.skeleton?.update(); const { position: pos } = k.geometry.attributes, ix = k.geometry.index, vs = [];
        for (let i = 0; i < pos.count; i++) { const v = k.getVertexPosition(i, V()).applyMatrix4(k.matrixWorld).sub(S0); vs.push(V(v.dot(x) * 100, v.dot(up) * 100, v.dot(f) * 100)); }
        for (let i = 0; i < (ix ? ix.count : pos.count); i += 3) T.push([0, 1, 2].map((j) => vs[ix ? ix.getX(i + j) : i + j])); });
      // Raios do olho: nada tapa a lente nem a borracha redonda (embaixo, k 12, ela encosta na culatra), e o vidro do modelo fica logo atrás.
      const olho = V(...o.olho), eixo = V(...o.alvo).sub(olho).normalize(), vidro = olho.clone().addScaledVector(eixo, o.raio * 0.12), relevo = o.raio / (0.46 * Math.tan(27.25 / G)), pupila = olho.clone().addScaledVector(eixo, -relevo);
      const toca = (de, dir) => { const raio = new THREE.Ray(de, dir), q = V(); return T.reduce((m, t) => (raio.intersectTriangle(...t, false, q) ? Math.min(m, q.distanceTo(de)) : m), Infinity); };
      let tapa = 0, longe = 0, quina = 0; const borda = [];
      for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, lado = V(Math.cos(a), Math.sin(a), 0); for (const m of [0, 0.5, 0.9, 0.97]) { const ate = vidro.clone().addScaledVector(lado, m * o.raio), dir = ate.clone().sub(pupila), d = dir.length(), t = toca(pupila, dir.normalize()); if (t < d) tapa++; if (m < 0.9 && t > d + 1.2) longe++; }
        for (const m of [1.05, (1 + o.fora / o.raio) / 2]) { const ate = olho.clone().addScaledVector(eixo, -0.08 * o.raio).addScaledVector(lado, m * o.raio), dir = ate.sub(pupila), d = dir.length(), t = toca(pupila, dir.normalize()); if (k !== 12 && t < d && t > d - 1.5) quina++; }
        const z0 = toca(vidro, eixo); let m = 0.2; while (m < 4 && Math.abs(toca(vidro.clone().addScaledVector(lado, m), eixo) - z0) < 0.35) m += 0.1; borda.push(m); }
      const meio = [0, 4].map((k) => (borda[k] - borda[k + 8]) / 2), sobra = Math.max(...borda) - o.fora;
      l.push([w, tapa, longe, Math.hypot(...meio), sobra, quina]); }
    if (process.argv.includes('--tabela')) console.table(l); const ruim = l.filter(([, a, b, d, s, q]) => a || b || q || d > 0.35 || s > 0);
    regra('ML8', !ruim.length, `${l.length} óticas conferidas na malha, ${ruim.length ? 'com defeito' : 'nada na frente da lente nem da borracha'}, a mais torta a ${n(Math.max(...l.map((x) => x[3])), 2)} cm do meio do vidro (≤0,35)${ruim.length ? `; fora: ${ruim.map((x) => x.join('/')).join(', ')}` : ''}`); } }

{ const mascara = (o) => { const g = partida(o); g._scope(true, true); g.anda(30); const r = g.el.scope.classList.contains('on') && Math.round(g.camera.fov) === g._zoomFov(o.id || 'awp') && !g.r.desenhos.length; g.dispose(); return r; };
  const antiga = mascara({ busca: '?lente=0' }), mosin = mascara({ id: 'mosin' }), nova = mascara({}), depois = menu.includes("await import('./mira-lente.js')") && !fs.readdirSync('public/js').some((f) => f.endsWith('.js') && /^import[^;]*['"]\.\/mira-lente\.js['"]/m.test(fs.readFileSync(`public/js/${f}`, 'utf8')));
  regra('ML9', antiga && mosin && !nova && depois, `máscara de tela cheia: com ?lente=0 ${antiga ? 'sim' : 'não'}, na Mosin (sem ótica no modelo) ${mosin ? 'sim' : 'não'}, na AWP ${nova ? 'sim' : 'não'}; a lente desce com ${depois ? 'a partida' : 'o boot'}`); }

console.log(reprova.length ? `REPROVADO: ${[...new Set(reprova)].join(', ')}` : 'APROVADO'); process.exit(reprova.length ? 1 : 0);
