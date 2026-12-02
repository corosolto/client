export async function setupScene({ visual, requireGpu, remote }) {
  const THREE = await import('three');
  const G = await import('/js/glbchars.js');
  const C = await import('/js/characters.js');
  const W = await import('/js/weapons.js');
  const A = await import('/js/armadura-visual.js');
  const scene = new THREE.Scene();
  const net = remote
    ? (await import('/js/netgame.js')).makeNetcode({ state: 'live', camera: { position: new THREE.Vector3() } }, { startPing() {} })
    : null;
  let renderer, rendererName, camera;
  if (visual) {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    rendererName = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    if (requireGpu && (!/AMD|RADV/i.test(rendererName) || /swiftshader|llvmpipe|software/i.test(rendererName))) {
      throw Error('GPU AMD/RADV indisponível: ' + rendererName);
    }
    renderer.setSize(720, 480);
    scene.background = new THREE.Color(0x282e37);
    scene.add(new THREE.HemisphereLight(0xe4eeff, 0x7d6d5f, 2));
    const key = new THREE.DirectionalLight(0xffeed9, 2);
    key.position.set(1, 4, 3);
    scene.add(key, new THREE.GridHelper(6, 12, 0x637286, 0x454e5a));
    camera = new THREE.PerspectiveCamera(38, 720 / 480, 0.05, 25);
  }
  const pos = (bone, offset = new THREE.Vector3()) => bone?.localToWorld(offset.clone());
  const dist = (a, b) => a && b ? a.distanceTo(b) : null;
  const point = (object) => new THREE.Box3().setFromObject(object);
  const direction = (bone, local = new THREE.Vector3(0, 0, 1)) =>
    local.applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()));
  const overlap = (a, b) => {
    const size = a.clone().intersect(b).getSize(new THREE.Vector3());
    return size.x * size.y * size.z;
  };
  const measure = (c, gun, weapon, kit) => {
    const bone = (name) => c.corpo.get(name);
    const hand = c.tpMount.handBone;
    const hips = pos(bone('Hips'));
    const head = pos(c.headBone);
    const feet = [pos(bone('LeftFoot')), pos(bone('RightFoot'))];
    const { grip, fore } = W.gripPoints(weapon);
    const box = point(gun);
    const pieces = ['colete', 'capacete'].map(name => ['mint', 'provisorio']
      .map(kind => c.model.getObjectByName(name + '-' + kind)).find(node => node?.visible));
    const axis = direction(gun);
    const torso = c.torso?.spines?.[0];
    const forearm = pos(c.tpMount.rFore);
    const shoulder = pos(c.tpMount.rArm);
    const elbow = forearm && shoulder && pos(hand)
      ? shoulder.clone().sub(forearm).angleTo(pos(hand).sub(forearm)) : null;
    const left = pos(bone('LeftHand'), c.ikL?.endOffset);
    const gripPosition = pos(gun, grip);
    return {
      clip: c.curName, upper: c._upperName ?? null,
      actions: [...Object.values(c.actions), ...c._upperActions.values()].filter(a => a.isRunning() && a.getEffectiveWeight() > 0)
        .map(a => ({ clip: a.getClip().name, weight: a.getEffectiveWeight(), time: a.time })),
      oneHanded: c.oneHanded, carryBlend: c._porte1hK,
      barrelDotForward: axis.dot(direction(c.group, new THREE.Vector3(0, 0, 1))),
      barrelElevation: Math.asin(Math.max(-1, Math.min(1, axis.y))),
      elbow, headTorsoDot: c.headBone && torso ? direction(c.headBone).dot(direction(torso)) : null,
      rightGrip: dist(pos(hand, c.tpMount.palmLocal || undefined), pos(gun, grip)),
      rightWeaponAabbDistance: box.distanceToPoint(pos(hand, c.tpMount.palmLocal || undefined)),
      rightGripAnchor: c.tpMount.palmLocal ? 'palm' : 'wrist',
      leftGrip: fore ? dist(left, pos(gun, fore)) : null,
      leftGripAnchor: !fore ? 'single-handed' : c.ikL?.endOffset ? 'palm' : 'wrist',
      leftWeaponAabbDistance: left ? box.distanceToPoint(left) : null,
      leftHip: dist(left, hips),
      kitSocketDistance: kit ? pieces.map((node, i) => node && (i ? head : hips) ? point(node).distanceToPoint(i ? head : hips) : null) : [],
      weaponForward: c.group.worldToLocal(gripPosition).z,
      weaponHeadClearance: head ? head.y - gripPosition.y : null,
      position: c.group.position.toArray(),
      head, feet: feet.map(foot => foot && c.group.worldToLocal(foot)), kit: kit ? pieces.map(node => node?.name ?? null) : [],
      kitWeaponAabbOverlap: kit ? pieces.map(node => node ? overlap(box, point(node)) : null) : [],
    };
  };
  const shot = (yaw, close, c) => {
    const center = close ? pos(c.tpMount.mount) : c.group.position.clone().add(new THREE.Vector3(0, 0.86, 0));
    const distance = close ? 1.15 : 3.15;
    camera.position.copy(center).add(new THREE.Vector3(Math.sin(yaw) * distance, 0.22, Math.cos(yaw) * distance));
    camera.lookAt(center);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png').split(',')[1];
  };
  const poses = {
    idle: [0, 0, false, 0], walk: [1, 1, false, 0], run: [1, 6, false, 0],
    strafe: [1, 3, false, 3], back: [1, 1, true, 0], crouch: [0, 0, false, 0],
  };
  const expected = { idle: /^idle(?:1h)?$/, walk: /^walk(?:1h)?$/, run: /^run$/, strafe: /^strafe_right/, back: /^walk_back/, crouch: /^crouch$/ };
  let previous;
  window.charGauntlet3p = async ({ id, weapon, state, kit, mutant }) => {
    const def = C.byId(id);
    if (previous) scene.remove(previous.group);
    await G.preloadCharacterAssets([id], { weapons: [weapon] });
    if (!G.hasModel(id)) throw Error('asset de personagem indisponível');
    const actor = G.buildCharacterModel(def, { weaponId: weapon });
    if (!actor?.ctrl?.tpMount) throw Error('rig sem mount 3P');
    previous = actor;
    const c = actor.ctrl;
    const gun = c.tpMount.mount.children[0];
    if (gun?.name !== 'arma-glb') throw Error('asset da arma indisponível (fallback)');
    scene.add(actor.group);
    const [moving, speed, back, lateral] = poses[state];
    c.setCrouch(state === 'crouch');
    const remoteActor = net && {
      mesh: actor, pos: new THREE.Vector3(), alive: true, _netBot: false,
      _netCrouch: state === 'crouch', _netSpd: speed,
      _bufAt: [0, 1000], _bufX: [0, -lateral], _bufY: [0, 0],
      _bufZ: [0, back ? -speed : speed - Math.abs(lateral)], _bufYaw: [-Math.PI, -Math.PI],
    };
    c._requestExtras();
    const deadline = performance.now() + 5000;
    while (!c._extrasReady && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 20));
    if (!c._extrasReady) throw Error('clipes extras indisponíveis');
    if (kit) {
      const deadline = performance.now() + 5000;
      do {
        A.vestirArmadura(c.model, { colete: true, capacete: true });
        if (['colete-mint', 'capacete-mint'].every(name => c.model.getObjectByName(name)?.visible)) break;
        await new Promise(resolve => setTimeout(resolve, 30));
      } while (performance.now() < deadline);
    }
    const checks = new Set();
    const frames = [];
    const metrics = [];
    for (let frame = 0; frame < 60; frame++) {
      if (mutant !== 'frozen' || !moving || frame === 0) {
        if (net) {
          net._relogioAgora = () => net.interpAtrasoMs + (frame + 1) * 1000 / 60;
          net.updateRemoteBot(remoteActor, 1 / 60);
        } else c.update(1 / 60, moving, false, speed, back, lateral);
      }
      actor.group.updateMatrixWorld(true);
      if (frame % 4 !== 3) continue;
      const sample = measure(c, gun, weapon, kit);
      metrics.push(sample);
      if (visual && moving) frames.push(shot(-Math.PI / 4, false, c));
    }
    if (mutant === 'drop-kit' && kit) {
      c.model.getObjectByName('capacete-mint')?.removeFromParent();
      c.model.getObjectByName('capacete-provisorio')?.removeFromParent();
      metrics.push(measure(c, gun, weapon, kit));
    }
    const last = metrics.at(-1);
    if (kit && !last.kit.every(name => name?.endsWith('-mint'))) checks.add('kit-asset-missing');
    if (moving && new Set(metrics.map(m => JSON.stringify(m.feet))).size <= 1) checks.add('feet-frozen');
    if (net && moving && new Set(metrics.map(m => JSON.stringify(m.position))).size <= 1) checks.add('remote-position-frozen');
    if (last.oneHanded !== W.ONE_HANDED.has(weapon)) checks.add('wrong-weapon-class');
    if (!expected[state].test(last.clip)) checks.add('unexpected-locomotion-clip');
    if (!last.clip || !last.actions.length) checks.add('no-active-body-animation');
    if (!last.head || last.feet.some(foot => !foot)) checks.add('missing-pose-anchors');
    if (weapon === 'knife' && state === 'idle' && last.upper !== 'knife_idle') checks.add('knife-idle-overlay-missing');
    const review = [];
    // Same predicates and exceptions as PS1/PS4 in postura-check.mjs (idle, no kit).
    if (state === 'idle' && !kit) {
      if (last.rightWeaponAabbDistance > (last.oneHanded ? 0.09 : 0.02)) review.push('PS1-palm-outside-weapon');
      const mascot = ['dollynho', 'gotinha', 'et', 'canarinho'].includes(id);
      if (last.oneHanded && !mascot && last.leftWeaponAabbDistance < 0.05 && last.leftWeaponAabbDistance !== null) review.push('PS4-free-hand-near-weapon');
    }
    return {
      review, metrics: visual ? metrics : [metrics[0], metrics[Math.floor(metrics.length / 2)], last], failures: [...checks], rig: { bones: c.corpo.size, independentSupport: !!c.ikL },
      stills: visual ? {
        front: shot(0, false, c), threeQuarter: shot(-Math.PI / 4, false, c), rear: shot(Math.PI, false, c),
        side: shot(Math.PI / 2, false, c), grip: shot(-Math.PI / 4, true, c),
      } : {},
      frames,
    };
  };
  return {
    roster: C.CHARACTERS.map(({ id }) => ({ id, declaredModel: G.GLB_CHARS.has(id) })),
    weapons: W.WEAPON_IDS, renderer: rendererName || null,
  };
}
