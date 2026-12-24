// Gate de TRANSIÇÃO do caminho autorado: fila de clipes, troca de arma, granada e o
// split golden (braço×peça) terminam em POSE de idle. O módulo só vive com a chave de
// lançamento ou `?vmauthored=1`; a janela falsa abre o modo de revisão antes do import.
globalThis.window = {
  location: { search: '?vmauthored=1&vmready=deagle,revolver,grenade&vmweapon=deagle,revolver38' },
};
const THREE = await import('three');
const { AuthoredViewModels } = await import('../../public/js/authoredvm.js');
const { readFile } = await import('node:fs/promises');

function fixture(Runtime, golden, semEstado = false) {
  const vm = semEstado ? Object.create(Runtime.prototype) : new Runtime();
  vm.entries = new Map();
  vm.profile = {};
  vm.weapon = 'deagle';
  vm._time = 0;
  vm.adsAmount = 0;
  vm.recoil = { update: () => ({ px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, pivot: [0, 0, 0] }) };
  // Arma assada vira `familia#arma`; a granada é procurada pela família crua.
  for (const [key, weapon, idlePosition] of [['deagle#deagle', 'deagle', 2], ['revolver#revolver38', 'revolver38', -4], ['grenade', 'grenade', -1]]) {
    const mount = new THREE.Group(), bone = new THREE.Bone();
    bone.name = 'hand';
    mount.add(bone);
    mount.visible = weapon === 'deagle';
    const clip = (name, end) => new THREE.AnimationClip(name, 0.2, [
      new THREE.VectorKeyframeTrack('hand.position', [0, 0.2], [idlePosition, 0, 0, end, 0, 0]),
    ]);
    const entry = { key, family: key.split('#')[0], weapon, golden, mount, scene: mount, bone, idlePosition,
      mixer: new THREE.AnimationMixer(mount),
      clips: new Map([['idle', clip('Idle', idlePosition)], ['reload', clip('Reload', 8)],
        ['end', clip('End', 5)], ...['throw_start', 'throw_loop', 'throw_end'].map(name => [name, clip(name, 8)])]),
      queue: [], serial: 0, frame: { x: 0, y: 0, z: 0 }, drawTime: 1, drawDuration: 0.32,
      utilityModels: new Map([['he', new THREE.Group()]]) };
    entry.mixer.addEventListener('finished', event => {
      if (event.action === entry.action) vm._continue(entry);
    });
    vm.entries.set(key, entry);
    vm._idle(entry);
  }
  return vm;
}

// P2: _gait/_gaitEnv ausentes viravam NaN no mount sem o gate perceber — todo
// update é auditado por finitude de position/quaternion/scale (MOVIMENTO-1P).
let naoFinitos = [];
function auditarFinitos(vm) {
  for (const [key, entry] of vm.entries) {
    const alvos = [['position', 'xyz'], ['scale', 'xyz'], ['quaternion', 'xyzw']];
    for (const [prop, eixos] of alvos) for (const eixo of eixos)
      if (!Number.isFinite(entry.mount[prop][eixo])) naoFinitos.push(`${key}.mount.${prop}.${eixo}`);
  }
}
function tick(vm, dt) {
  vm.update(dt);
  auditarFinitos(vm);
}
function advance(vm, frames, observe = () => {}) {
  for (let i = 0; i < frames; i++) {
    observe();
    tick(vm, 0.01);
  }
}

function snapshot(entry) {
  return { action: entry.action.getClip().name, position: entry.bone.position.x,
    queue: entry.queue.length, visible: entry.mount.visible };
}

function idlePose(entry, pose = snapshot(entry)) {
  return pose.action === 'Idle' && Math.abs(pose.position - entry.idlePosition) < 1e-6 && pose.queue === 0;
}

function audit(Runtime, semEstado = false) {
  naoFinitos = [];
  const checks = [];
  {
    const vm = fixture(Runtime, true, semEstado), entry = vm.entry(), magazine = new THREE.Bone();
    magazine.name = 'replacement'; entry.scene.add(magazine);
    const geometry = new THREE.BoxGeometry(1, 1, 1), count = geometry.attributes.position.count;
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
    const weights = new Float32Array(count * 4); for (let i = 0; i < count; i++) weights[i * 4] = 1;
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial());
    entry.scene.add(mesh); mesh.bind(new THREE.Skeleton([magazine])); entry.weaponMeshes = [mesh];
    entry.clips.get('idle').tracks.push(new THREE.VectorKeyframeTrack('replacement.scale', [0, 0.2], [0,0,0,0,0,0]));
    entry.clips.get('reload').tracks.push(new THREE.VectorKeyframeTrack('replacement.scale', [0, 0.2], [1,1,1,1,1,1]));
    entry.mixer.stopAllAction(); entry.mixer.uncacheAction(entry.clips.get('idle'));
    const cycles = [];
    const bound = (8 - entry.idlePosition) / 0.2 * 0.00002 * 2;
    for (let cycle = 0; cycle < 10; cycle++) {
      vm._play(entry, 'reload'); advance(vm, 19); tick(vm, 0.00999);
      const before = entry.bone.position.x;
      tick(vm, 0.00002);
      const jump = Math.abs(entry.bone.position.x - before);
      let weightError = 0, magazineError = 0;
      const observeBlend = () => {
        const armsWeight = entry.mixer._actions.filter(action => action.isScheduled()
          && action.getClip().tracks.some(track => track.name === 'hand.position'))
          .reduce((sum, action) => sum + action.getEffectiveWeight(), 0);
        weightError = Math.max(weightError, Math.abs(armsWeight - 1));
        magazineError = Math.max(magazineError, ...magazine.scale.toArray().map(Math.abs));
      };
      observeBlend(); advance(vm, 17, observeBlend); observeBlend();
      cycles.push({ cycle, jump, weightError, magazineError, pose: snapshot(entry),
        cachedActions: entry.mixer._actions.length, splitClips: entry.splitClips?.size ?? 0 });
    }
    checks.push({ name: 'golden-idle-magazine-does-not-reappear',
      ok: cycles.every(cycle => cycle.magazineError === 0),
      maxScale: Math.max(...cycles.map(cycle => cycle.magazineError)) });
    checks.push({ name: 'golden-split-arms-continuity',
      ok: cycles.every(cycle => cycle.jump <= bound),
      jump: Math.max(...cycles.map(cycle => cycle.jump)), bound });
    checks.push({ name: 'golden-split-arms-return-to-idle',
      ok: cycles.every(cycle => idlePose(entry, cycle.pose)), poses: cycles.map(cycle => cycle.pose) });
    checks.push({ name: 'golden-split-arms-unit-weight',
      ok: cycles.every(cycle => cycle.weightError < 1e-6),
      error: Math.max(...cycles.map(cycle => cycle.weightError)) });
    checks.push({ name: 'golden-split-repeated-cycle-cache',
      ok: cycles.every(cycle => cycle.cachedActions === cycles[0].cachedActions
        && cycle.splitClips === cycles[0].splitClips),
      cycles: cycles.map(({ cycle, cachedActions, splitClips }) => ({ cycle, cachedActions, splitClips })) });
    geometry.dispose(); mesh.material.dispose();
  }
  for (const golden of [true, false]) {
    const vm = fixture(Runtime, golden, semEstado), entry = vm.entry();
    vm._play(entry, 'reload');
    advance(vm, 19);
    tick(vm, 0.00999);
    const before = entry.bone.position.x;
    tick(vm, 0.00002);
    const jump = Math.abs(entry.bone.position.x - before);
    const bound = (8 - entry.idlePosition) / 0.2 * 0.00002 * 2;
    checks.push({ name: `${golden ? 'golden' : 'private'}-idle-continuity`, ok: jump <= bound, jump, bound });
  }
  for (const golden of [true, false]) for (const mode of ['visible', 'hidden', 'utility']) {
    const vm = fixture(Runtime, golden, semEstado), entry = vm.entry();
    entry.mount.visible = mode !== 'hidden';
    vm._sequence(entry, ['reload', 'end'], 0.4);
    if (mode === 'utility') vm.utility = { entry, elapsed: 0, releaseAt: 10, duration: 20 };
    const visited = new Set();
    advance(vm, 100, () => visited.add(entry.action.getClip().name));
    checks.push({ name: `${golden ? 'golden' : 'private'}-${mode}`, ok:
      visited.has('End') && idlePose(entry), ...snapshot(entry), visited: [...visited] });
  }
  for (const golden of [true, false]) {
    for (const frames of [10, 20, 30, 40, 43, 48]) {
      const vm = fixture(Runtime, golden, semEstado), original = vm.entry(), other = vm.entries.get('revolver#revolver38');
      vm._sequence(original, ['reload', 'end'], 0.4);
      advance(vm, frames);
      const before = snapshot(original), switched = vm.setWeapon('revolver38'), hidden = snapshot(original);
      advance(vm, 30);
      const selected = snapshot(other), returned = vm.setWeapon('deagle');
      advance(vm, 30);
      checks.push({ name: `${golden ? 'golden' : 'private'}-switch-return-${frames * 10}ms`,
        ok: switched && returned && idlePose(original, hidden) && !hidden.visible
          && idlePose(other, selected) && selected.visible && idlePose(original) && original.mount.visible,
        before, hidden, selected, returned: snapshot(original) });
    }
    const vm = fixture(Runtime, golden, semEstado), original = vm.entry(), grenade = vm.entries.get('grenade');
    vm._sequence(original, ['reload', 'end'], 0.4);
    advance(vm, 43);
    let releases = 0, completions = 0, switched = false, visibleAtRelease = false;
    vm.onReady = () => { completions++; };
    const started = vm.throwUtility('frag', 0.7, () => {
      releases++;
      switched = vm.setWeapon('revolver38');
      visibleAtRelease = grenade.mount.visible && !vm.entry().mount.visible;
    });
    const visited = new Set();
    advance(vm, 100, () => visited.add(grenade.action.getClip().name));
    const selected = vm.entry();
    checks.push({ name: `${golden ? 'golden' : 'private'}-throw-release-switch-finish`,
      ok: started && switched && releases === 1 && completions === 1 && visibleAtRelease
        && ['throw_start', 'throw_loop', 'throw_end'].every(name => visited.has(name))
        && vm.utility === null && vm.weapon === 'revolver38' && selected.mount.visible
        && idlePose(selected) && idlePose(grenade) && !grenade.mount.visible,
      releases, completions, visibleAtRelease, visited: [...visited],
      selected: snapshot(selected), grenade: snapshot(grenade) });
  }
  {
    // Granada na espera: a direita do `idle`, a esquerda de onde o arremesso parte, sem salto ao lançar.
    const vm = fixture(Runtime, false, semEstado), grenade = vm.entries.get('grenade');
    const osso = (nome, pai) => { const o = new THREE.Bone(); o.name = nome; pai.add(o); return o; };
    const esquerda = osso('hand_l', osso('clavicle_l', grenade.scene)), direita = osso('hand_r', grenade.scene);
    const trilha = (nome, ...x) => new THREE.VectorKeyframeTrack(`${nome}.position`, x.map((_, i) => i * 0.1), x.flatMap(v => [v, 0, 0]));
    grenade.clips.get('idle').tracks.push(trilha('hand_l', 9, 9), trilha('hand_r', 3, 3));
    grenade.clips.get('throw_start').tracks.push(trilha('hand_l', 0, 4, 9), trilha('hand_r', 0, 1, 3));
    grenade.mixer.stopAllAction(); for (const clip of grenade.clips.values()) grenade.mixer.uncacheClip(clip);
    const pose = () => [esquerda.position.x, direita.position.x], perto = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.05);
    vm.holdUtility('frag'); tick(vm, 0.01);
    const naMao = pose();
    vm.throwUtility('frag', 0.7);
    let anterior = naMao, menorEsquerda = naMao[0], salto = 0;
    const observa = () => { const [e, d] = pose(); menorEsquerda = Math.min(menorEsquerda, e); salto = Math.max(salto, Math.abs(d - anterior[1])); anterior = [e, d]; };
    advance(vm, 10, observa); observa();
    advance(vm, 100);
    checks.push({ name: 'granada-espera-sem-braco-esticado', ok: perto(naMao, [4, 3]) && perto(pose(), [4, 3]), naMao, depois: pose() });
    checks.push({ name: 'granada-arremesso-parte-da-espera', ok: menorEsquerda > naMao[0] - 0.05 && salto < 0.5, menorEsquerda, salto });
  }
  checks.push({ name: 'mounts-finitos', ok: naoFinitos.length === 0,
    violacoes: [...new Set(naoFinitos)].slice(0, 6), total: naoFinitos.length });
  return { ok: checks.every(c => c.ok), checks };
}

const result = audit(AuthoredViewModels);
if (process.argv.includes('--mutantes')) {
  const url = new URL('../../public/js/authoredvm.js', import.meta.url);
  const source = await readFile(url, 'utf8');
  const mutations = [
    ['pecas-rigidas-com-fade', 'if (blend && entry.weaponMeshes?.length) {', 'if (false) {'],
    ['split-arms-sem-fade-in', 'arms.play().fadeIn(fade);', 'arms.play();'],
    ['split-outgoing-sem-fade-out', 'held.play().fadeOut(fade);', 'held.play();'],
    ['idle-sem-blend', 'const blend = fade > 0 && previous && previous !== action;', 'const blend = false;'],
    ['transicao-dentro-do-mixer', 'if (entry.updatingMixer) {', 'if (false) {'],
    ['fila-preservada-na-troca', 'if (!visible && entry.mount.visible) this._idle(entry);', ''],
    ['release-repetido', 'utility.released = true;', 'utility.released = false;'],
    ['arma-oculta-apos-granada', "if (!this.held) {\n          const weaponEntry = this.entry();\n          if (weaponEntry) weaponEntry.mount.visible = true;\n        }", "if (!this.held) {\n          const weaponEntry = this.entry();\n        }"],
    ['espera-do-pacote', "entry.espera || entry.clips.get('idle')", "entry.clips.get('idle')"],
    ['arremesso-do-zero', 'action.time = inicio;', ''],
    ['arremesso-sem-mescla', 'inicio: ESPERA_NO_ARREMESSO, fade: 0.1', 'inicio: ESPERA_NO_ARREMESSO, fade: 0'],
  ];
  result.mutations = [];
  for (const [name, before, after] of mutations) {
    if (source.split(before).length !== 2) throw new Error(`Mutação ambígua: ${name}`);
    const code = source.replace(before, after).replace(/from '([^']+)'/g, (_, specifier) =>
      `from '${specifier.startsWith('.') ? new URL(specifier, url).href : import.meta.resolve(specifier)}'`);
    const mutated = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
    const check = audit(mutated.AuthoredViewModels);
    result.mutations.push({ name, detected: !check.ok, failed: check.checks.filter(c => !c.ok).map(c => c.name) });
    result.ok &&= !check.ok;
  }
  const quebrado = audit(AuthoredViewModels, true);
  result.mutations.push({ name: 'fixture-sem-estado', detected: !quebrado.ok,
    failed: quebrado.checks.filter(c => !c.ok).map(c => c.name) });
  result.ok &&= !quebrado.ok;
}
console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exitCode = 1;
