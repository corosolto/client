#!/usr/bin/env node
// Peso da arma em 1ª pessoa: girar a câmera tem de atrasar o cano em torno do punho.
// Procedência da faixa, geometria e histórico: docs/visual-consistency/PESO-1P.md.
import { readFile } from 'node:fs/promises';

const QS = '?vmauthored=1&vmready=ak,deagle&vmweapon=ak,deagle';
globalThis.window = { location: { search: QS } };
const THREE = await import('three');
const RIG_URL = new URL('../../public/js/springs.js', import.meta.url);
const VM_URL = new URL('../../public/js/authoredvm.js', import.meta.url);
const FONTES = { rig: await readFile(RIG_URL, 'utf8'), vm: await readFile(VM_URL, 'utf8') };

const absolutiza = (fonte, base) => fonte.replace(/from '([^']+)'/g, (_, spec) =>
  `from '${spec.startsWith('.') ? new URL(spec, base).href : import.meta.resolve(spec)}'`);
const importa = (fonte, base) =>
  import(`data:text/javascript;base64,${Buffer.from(absolutiza(fonte, base)).toString('base64')}`);

// Boca e mão direita da AK golden, em repouso, no espaço da câmera do viewmodel.
const BOCA = new THREE.Vector3(0.308, -0.155, -2.238);
const PUNHO = new THREE.Vector3(0.80, -0.68, -0.66);
const CAMERA = new THREE.PerspectiveCamera(58, 1.5, 0.01, 10);
CAMERA.updateMatrixWorld(true);
// Fração da LARGURA da tela: piso e teto saem do vídeo de referência (PESO-1P.md).
const PISO = 0.03, TETO = 0.07;
const GIRO = { graus: 80, duracao: 0.35 };

function monta(Runtime, weapon) {
  const vm = new Runtime();
  const mount = new THREE.Group(), bone = new THREE.Bone();
  bone.name = 'hand';
  mount.add(bone);
  const clip = new THREE.AnimationClip('Idle', 0.2, [new THREE.VectorKeyframeTrack('hand.position', [0, 0.2], [0, 0, 0, 0, 0, 0])]);
  const golden = weapon === 'ak', key = golden ? 'gold#ak' : 'deagle#deagle';
  const entry = { key, golden, family: weapon, weapon, mount, scene: mount, bone, mixer: new THREE.AnimationMixer(mount),
    clips: new Map([['idle', clip]]), queue: [], serial: 0, frame: { x: 0, y: 0, z: 0 },
    drawTime: 1, drawDuration: 0.32, state: 'idle', stateUntil: 0, shootCycle: 0 };
  vm.entries = new Map([[key, entry]]);
  vm.entry = () => entry;
  vm.weapon = weapon;
  vm._time = 0;
  vm.recoil = { update: () => ({ px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, pivot: [0, 0, 0] }) };
  vm._idle = () => true;
  return { vm, mount };
}

const suave = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// Uma corrida com o rig real; `semSway` isola o peso do balanço que já existia.
function corre({ Runtime, Rig }, { weapon = 'ak', fps = 60, miraEm = Infinity, eixo = 'yaw', segundos = 2 } = {}) {
  const { vm, mount } = monta(Runtime, weapon);
  const rig = new Rig({ bobGain: 0 });
  const dt = 1 / fps, serie = [];
  let antes = 0;
  for (let i = 0; i < segundos * fps; i += 1) {
    const t = (i + 1) * dt;
    const agora = -(GIRO.graus * Math.PI / 180) * suave((t - 0.1) / GIRO.duracao);
    const delta = eixo ? agora - antes : 0, ads = t >= miraEm ? 1 : 0;
    antes = agora;
    rig.setAds(ads === 1);
    rig.update(dt, { speed: 0, grounded: true, lookDX: eixo === 'yaw' ? delta : 0, lookDY: eixo === 'pitch' ? delta : 0 });
    vm.setAim(weapon, ads);
    const soPeso = { ...rig, swayX: { value: 0 }, swayY: { value: 0 }, swayR: { value: 0 } };
    vm.update(dt, { sway: soPeso, speed: 0, grounded: true, moving: false, stepPhase: 0 });
    mount.updateMatrixWorld(true);
    const boca = BOCA.clone().applyMatrix4(mount.matrixWorld).project(CAMERA);
    const repouso = BOCA.clone().project(CAMERA);
    serie.push({ t, x: (boca.x - repouso.x) / 2, y: (boca.y - repouso.y) / 2 / CAMERA.aspect,
      punho: PUNHO.clone().applyMatrix4(mount.matrixWorld).distanceTo(PUNHO),
      pose: [...mount.position.toArray(), mount.rotation.x, mount.rotation.y, mount.rotation.z] });
  }
  return serie;
}

const pico = (serie, k) => serie.reduce((m, q) => (Math.abs(q[k]) > Math.abs(m) ? q[k] : m), 0);
const pct = (v) => `${(v * 100).toFixed(2)}%`;

function audita(codigo) {
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail });
  const giro = corre(codigo);
  const px = pico(giro, 'x');
  check('giro-atrasa-o-cano', Number.isFinite(px) && px <= -PISO && px >= -TETO,
    `girar ${GIRO.graus}° à direita em ${GIRO.duracao}s levou a boca a ${pct(px)} da largura; esperado de -${pct(TETO)} a -${pct(PISO)} (fica para trás). Zero = o peso não chegou ao mount`);
  const olhar = corre(codigo, { eixo: 'pitch' });
  const py = pico(olhar, 'y');
  check('olhar-atrasa-o-cano', Number.isFinite(py) && Math.abs(py) >= PISO && Math.abs(py) <= TETO,
    `olhar na vertical levou a boca a ${pct(py)}; esperado módulo entre ${pct(PISO)} e ${pct(TETO)}`);
  const volta = Math.max(...giro.filter((q) => q.t > 1.6).map((q) => Math.abs(q.x)));
  check('volta-ao-repouso', volta < 0.002, `1,15 s depois do giro a boca ainda está a ${pct(volta)} do repouso (teto 0,20%)`);
  const solto = Math.max(...giro.map((q) => q.punho));
  check('punho-e-o-pivo', solto < 1e-9, `a mão direita andou ${solto.toExponential(2)}: o peso tem de girar em torno do punho, senão a arma sai do lugar`);
  // Mira no meio do giro: a mola ainda está carregada e mesmo assim não pode chegar à alça.
  const mirou = corre(codigo, { miraEm: 0.3 }).filter((q) => q.t >= 0.3);
  const calmo = corre(codigo, { miraEm: 0.3, eixo: '' }).filter((q) => q.t >= 0.3);
  check('mira-cheia-zero', mirou.every((q, i) => q.pose.every((v, k) => v === calmo[i].pose[k])),
    'mirar no meio do giro tem de dar a pose bit a bit de quem nunca girou — o peso está deslocando a mira');
  const lento = pico(corre(codigo, { fps: 30 }), 'x'), rapido = pico(corre(codigo, { fps: 144 }), 'x');
  check('independe-do-fps', Math.abs(lento - rapido) <= Math.abs(rapido) * 0.1 && rapido !== 0,
    `30 fps=${pct(lento)} e 144 fps=${pct(rapido)}: diferença acima de 10%`);
  const outra = corre(codigo, { weapon: 'deagle' });
  check('so-arma-com-peso', outra.every((q) => q.punho === 0),
    'a deagle não está em `PUNHO_1P` e se moveu mesmo assim');
  return { ok: checks.every((c) => c.ok), checks };
}

const carrega = async (rig, vm) => ({ Runtime: (await importa(vm, VM_URL)).AuthoredViewModels, Rig: (await importa(rig, RIG_URL)).ViewModelRig });
const result = audita(await carrega(FONTES.rig, FONTES.vm));

globalThis.window = { location: { search: `${QS}&vmpeso=0` } };
const desligado = corre(await carrega(FONTES.rig, `${FONTES.vm}\n// vmpeso=0`));
const killSwitch = desligado.every((q) => q.punho === 0 && q.x === 0);
result.checks.push({ name: 'kill-switch-vmpeso', ok: killSwitch, detail: '?vmpeso=0 tem de devolver a arma sem peso' });
result.ok &&= killSwitch;
globalThis.window = { location: { search: QS } };

if (process.argv.includes('--mutantes')) {
  const mutacoes = [
    ['peso-mudo', 'vm', 'if (VM_PESO && punho) {', 'if (false && punho) {', 'giro-atrasa-o-cano'],
    ['peso-sem-ads', 'vm', '_pesoEuler.set((sway?.lagPitch?.value || 0) * hip, (sway?.lagYaw?.value || 0) * hip, 0)', '_pesoEuler.set((sway?.lagPitch?.value || 0), (sway?.lagYaw?.value || 0), 0)', 'mira-cheia-zero'],
    ['pivo-na-camera', 'vm', '_pivot.fromArray(punho)', '_pivot.set(0, 0, 0)', 'punho-e-o-pivo'],
    ['cano-na-frente', 'rig', 'this.lagYaw.target = -', 'this.lagYaw.target = ', 'giro-atrasa-o-cano'],
    ['mola-travada', 'rig', 'this.lagYaw.step(dt);', '', 'giro-atrasa-o-cano'],
    ['giro-por-quadro', 'rig', 'atraso(look * rate)', 'atraso(look * 60)', 'independe-do-fps'],
  ];
  result.mutations = [];
  for (const [name, alvo, de, para, esperado] of mutacoes) {
    if (FONTES[alvo].split(de).length !== 2) throw new Error(`MUTAÇÃO NÃO APLICOU: ${name}`);
    const fonte = { ...FONTES, [alvo]: FONTES[alvo].replace(de, () => para) };
    const failed = audita(await carrega(fonte.rig, fonte.vm)).checks.filter((c) => !c.ok).map((c) => c.name);
    result.mutations.push({ name, detected: failed.includes(esperado), failed });
    result.ok &&= failed.includes(esperado);
  }
}
console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exitCode = 1;
