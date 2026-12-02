export async function setupScene({ visual, requireGpu, remote, probeRenderer = false }) {
  const THREE = await import('three');
  const G = await import('/js/glbchars.js');
  const C = await import('/js/characters.js');
  const W = await import('/js/weapons.js');
  const A = await import('/js/armadura-visual.js');
  const { characterRelease } = await import('/js/data/content-releases.js');
  const scene = new THREE.Scene();
  const net = remote
    ? (await import('/js/netgame.js')).makeNetcode({ state: 'live', camera: { position: new THREE.Vector3() } }, { startPing() {} })
    : null;
  let renderer, rendererName, camera;
  if (visual || probeRenderer) {
    renderer = new THREE.WebGLRenderer({ antialias: visual, preserveDrawingBuffer: visual });
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    rendererName = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    if (requireGpu && (!/AMD|RADV/i.test(rendererName) || /swiftshader|llvmpipe|software/i.test(rendererName))) {
      throw Error('GPU AMD/RADV indisponível: ' + rendererName);
    }
  }
  if (visual) {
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
  const measure = (c, gun, weapon, kit, bones) => {
    const bone = (name) => bones.get(name);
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
    const left = pos(c.ikL?.end ?? bone('LeftHand'), c.ikL?.endOffset);
    const leftHipBone = pos(bone('LeftUpLeg')), rightHipBone = pos(bone('RightUpLeg'));
    const leftAxis = leftHipBone && rightHipBone ? leftHipBone.sub(rightHipBone).setY(0).normalize() : null;
    const wristOnLeft = left && hips && leftAxis?.lengthSq() ? left.clone().sub(hips).dot(leftAxis) : null;
    const chest = pos(bone('Spine02') ?? bone('Spine2') ?? bone('Spine01') ?? bone('Spine1') ?? bone('Spine'));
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
      wristOnLeft,
      leftChest: dist(left, chest),
      leftHeightToGrip: left ? left.y - gripPosition.y : null,
      kitSocketDistance: kit ? pieces.map((node, i) => node && (i ? head : hips) ? point(node).distanceToPoint(i ? head : hips) : null) : [],
      weaponForward: c.group.worldToLocal(gripPosition).z,
      weaponHeadClearance: head ? head.y - gripPosition.y : null,
      position: c.group.position.toArray(),
      head, feet: feet.map(foot => foot && c.group.worldToLocal(foot)), kit: kit ? pieces.map(node => node?.name ?? null) : [],
      kitWeaponAabbOverlap: kit ? pieces.map(node => node ? overlap(box, point(node)) : null) : [],
    };
  };
  const headAboveCrown = (skins, helmet) => {
    const inverse = helmet.matrixWorld.clone().invert();
    const toHelmet = mesh => new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
    const v = new THREE.Vector3();
    const shell = [];
    const bothFaces = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const box = new THREE.Box3();
    helmet.traverse(mesh => {
      if (!mesh.isMesh) return;
      const proxy = new THREE.Mesh(mesh.geometry, bothFaces);
      proxy.matrixWorld.copy(toHelmet(mesh));
      box.union(new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position')).applyMatrix4(proxy.matrixWorld));
      shell.push(proxy);
    });
    const samples = new Map();
    const size = box.getSize(new THREE.Vector3());
    for (const mesh of skins) {
      const headIndex = mesh.skeleton.bones.findIndex(bone => bone.name === 'Head');
      if (headIndex < 0 || !size.x || !size.z) continue;
      const indices = mesh.geometry.getAttribute('skinIndex');
      const weights = mesh.geometry.getAttribute('skinWeight');
      const transform = toHelmet(mesh);
      const joint = ['getX', 'getY', 'getZ', 'getW'];
      for (let i = 0; i < indices.count; i++) {
        if (!joint.some(access => indices[access](i) === headIndex && weights[access](i) > 0.5)) continue;
        mesh.getVertexPosition(i, v).applyMatrix4(transform);
        if (v.x < box.min.x || v.x > box.max.x || v.z < box.min.z || v.z > box.max.z) continue;
        const key = [Math.floor(12 * (v.x - box.min.x) / size.x), Math.floor(12 * (v.z - box.min.z) / size.z)].join(',');
        if (!samples.has(key) || v.y > samples.get(key).y) samples.set(key, v.clone());
      }
    }
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    let delta = -Infinity, paired = 0, above = 0;
    for (const sample of samples.values()) {
      ray.set(v.set(sample.x, box.max.y + size.y, sample.z), down);
      const hit = ray.intersectObjects(shell, false)[0];
      if (!hit) continue;
      const gap = sample.y - hit.point.y;
      paired++;
      if (gap > 0) above++;
      delta = Math.max(delta, gap);
    }
    bothFaces.dispose();
    return paired ? { maxGap: delta * helmet.getWorldScale(v).y, paired, above } : null;
  };
  const vestMeasurements = new WeakMap();
  const measureVestFit = (vest, skins) => {
    const body = skins.find(mesh => mesh.skeleton.bones.some(bone => bone.name === 'Head'));
    if (!vest?.visible || !body) return null;
    const geometry = body.geometry;
    const inverse = vest.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    const p = new THREE.Vector3();
    vest.traverse(mesh => {
      if (!mesh.isMesh) return;
      const transform = mesh.matrixWorld.clone().premultiply(inverse), positions = mesh.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) box.expandByPoint(p.fromBufferAttribute(positions, i).applyMatrix4(transform));
    });
    if (box.isEmpty()) return null;

    // KIT1/KIT2 from tp3-kit-run1h-check.mjs use the gear anchor's bind space.
    const { position, skinIndex, skinWeight } = geometry.attributes;
    const names = body.skeleton.bones.map(bone => bone.name);
    const channels = ['getX', 'getY', 'getZ', 'getW'];
    const weight = (i, namesPattern) => channels.reduce((sum, channel) =>
      sum + (namesPattern.test(names[skinIndex[channel](i)]) ? skinWeight[channel](i) : 0), 0);
    geometry.computeBoundingBox();
    const height = geometry.boundingBox.max.y - geometry.boundingBox.min.y;
    const fit = vestMeasurements.get(geometry);
    const shouldMeasureFit = !fit;
    const z = [];
    let shoulderSum = 0, shoulderCount = 0, deformedSamples = 0, outsideDepth = 0;
    const toVest = inverse.multiply(body.matrixWorld);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      if (shouldMeasureFit && weight(i, /^(Left|Right)Shoulder$/) > 0.5) {
        shoulderSum += p.y;
        shoulderCount++;
      }
      if (weight(i, /shoulder|arm|hand/i) >= 0.3) continue;
      if (shouldMeasureFit && p.y >= box.min.y && p.y <= box.max.y) z.push(p.z);
      body.getVertexPosition(i, p).applyMatrix4(toVest);
      if (p.y < box.min.y || p.y > box.max.y) continue;
      deformedSamples++;
      if (p.z < box.min.z || p.z > box.max.z) outsideDepth++;
    }
    z.sort((a, b) => a - b);
    const depth = z.length ? z[Math.floor(0.98 * (z.length - 1))] - z[Math.floor(0.02 * (z.length - 1))] : 0;
    const kit1 = depth > 0 ? (box.max.z - box.min.z) / depth : null;
    const kit2 = shoulderCount && height > 0 ? (box.max.y - (shoulderSum / shoulderCount - 0.04 * height)) / height : null;
    const result = fit ?? { kit1, kit2, sampledTorsoVertices: z.length, shoulderVertices: shoulderCount };
    if (shouldMeasureFit) vestMeasurements.set(geometry, result);
    return { ...result, deformedSamples, outsideDepth, outsideDepthFraction: deformedSamples ? outsideDepth / deformedSamples : null };
  };
  const getRig = (actor) => {
    const bones = new Map(), skins = [];
    actor.group.traverse(node => {
      if (node.isBone) bones.set(node.name, node);
      if (node.isSkinnedMesh) skins.push(node);
    });
    return { bones, skins };
  };
  const rigDetails = (ctrl, bones, skins) => ({
    bones: bones.size, skeletons: new Set(skins.map(mesh => mesh.skeleton)).size,
    independentSupport: ctrl.oneHanded ? null : !!ctrl.ikL,
  });
  const checkSentinels = (id, weapon, state, kit, c, skins, sample, checks) => {
    const confirmedLowHand = ['lobisomem', 'mandrake'].includes(id) && weapon === 'pistol' && state === 'idle' && !kit;
    if (confirmedLowHand) {
      if (sample.wristOnLeft === null) checks.add('free-hand-sentinel-unmeasured');
      else if (sample.wristOnLeft <= 0) checks.add('free-hand-crosses-hips-sentinel');
    }
    const sentinel = {};
    if (kit && state === 'idle') {
      const vest = c.model.getObjectByName('colete-mint');
      sentinel.vest = measureVestFit(vest, skins);
      if (sentinel.vest?.kit1 == null || sentinel.vest.kit2 == null) checks.add('vest-fit-unmeasured');
      if (sentinel.vest?.kit1 < 1) checks.add('KIT1-vest-depth');
      if (sentinel.vest?.kit2 < 0) checks.add('KIT2-vest-height');
      if (id === 'lobisomem') {
        const helmet = c.model.getObjectByName('capacete-mint');
        sentinel.headAboveCrown = helmet?.visible ? headAboveCrown(skins, helmet) : null;
        if (sentinel.headAboveCrown === null) checks.add('helmet-sentinel-unmeasured');
        else if (sentinel.headAboveCrown.maxGap > 0) checks.add('head-above-helmet-sentinel');
      }
    }
    return sentinel;
  };
  window.charGauntlet3pSampleMatch = ({ id, weapon, kit }) => {
    const g = window.__game, player = g.player, actor = g.playerTP;
    if (g._mapId !== 'piscina_treta' || player.def?.id !== id || !player.alive || player.weapon !== weapon) {
      throw Error('estado da partida diverge da fixture');
    }
    if (!actor?.isGLB || !actor.ctrl?.tpMount) throw Error('partida sem rig GLB 3P');
    if ((!!player.armor !== kit) || (!!player.helmet !== kit)) throw Error('kit da partida diverge da fixture');
    const gun = actor.ctrl.tpMount.mount.children[0];
    if (gun?.name !== 'arma-glb') throw Error('partida sem GLB de arma');
    const { bones, skins } = getRig(actor);
    const metrics = measure(actor.ctrl, gun, weapon, kit, bones);
    const checks = new Set();
    const sentinel = checkSentinels(id, weapon, 'idle', kit, actor.ctrl, skins, metrics, checks);
    if (!/^idle(?:1h)?$/.test(metrics.clip)) checks.add('unexpected-locomotion-clip');
    return { metrics, sentinel, failures: [...checks], rig: rigDetails(actor.ctrl, bones, skins), armor: player.armor, helmet: player.helmet, map: g._mapId };
  };
  const facing = (bones) => {
    const toes = ['RightFoot', 'RightToeBase', 'LeftFoot', 'LeftToeBase'];
    if (toes.every(name => bones.has(name))) {
      const forward = pos(bones.get('RightToeBase')).sub(pos(bones.get('RightFoot')))
        .add(pos(bones.get('LeftToeBase')).sub(pos(bones.get('LeftFoot')))).setY(0);
      if (forward.lengthSq()) return { pair: toes, forward: forward.normalize() };
    }
    const pair = [['RightUpLeg', 'LeftUpLeg'], ['RightArm', 'LeftArm']]
      .find(names => names.every(name => bones.has(name)));
    if (!pair) return null;
    const right = pos(bones.get(pair[0])).sub(pos(bones.get(pair[1])));
    right.y = 0;
    if (!right.lengthSq()) return null;
    return { pair, forward: new THREE.Vector3(0, 1, 0).cross(right).normalize() };
  };
  const cameraOffset = (forward, yaw, distance, height) =>
    forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiplyScalar(distance).setY(height);
  const shot = (yaw, close, c, forward) => {
    const center = close ? pos(c.tpMount.mount) : c.group.position.clone().add(new THREE.Vector3(0, 0.86, 0));
    camera.position.copy(center).add(cameraOffset(forward, yaw, close ? 1.15 : 3.45, 0.22));
    camera.lookAt(center);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png').split(',')[1];
  };
  const gripView = (actor, gun, skins, forward) => {
    const target = pos(gun);
    const center = point(gun).getCenter(new THREE.Vector3());
    const mount = pos(actor.ctrl.tpMount.mount);
    const ray = new THREE.Raycaster();
    let best;
    for (const yaw of [-Math.PI / 3, -Math.PI / 6, 0, Math.PI / 3, -Math.PI / 2, Math.PI / 2]) {
      const eye = mount.clone().add(cameraOffset(forward, yaw, 1.15, 0.22));
      const blocked = [target, center].filter(p => {
        const direction = p.clone().sub(eye);
        ray.far = direction.length();
        ray.set(eye, direction.normalize());
        return ray.intersectObjects(skins, false).length > 0;
      }).length;
      if (!best || blocked < best.blocked) best = { yaw, blocked };
    }
    return best;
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
    const release = characterRelease(id);
    try {
      await G.preloadCharacterAssets([id], { weapons: [weapon] });
    } catch (error) {
      return { asset: release, assetError: { code: error.code ?? null, message: error.message } };
    }
    const pack = G.studioCharacterProvenance(id);
    const asset = pack ? { kind: 'studio', version: pack.version, manifestUrl: release.manifestUrl,
      manifestSha256: pack.manifestSha256, modelSha256: pack.modelSha256, runtimeVerified: true } : { kind: 'legacy' };
    if (!G.hasModel(id)) throw Error('asset de personagem indisponível');
    const actor = G.buildCharacterModel(def, { weaponId: weapon });
    if (!actor?.ctrl?.tpMount) throw Error('rig sem mount 3P');
    previous = actor;
    const c = actor.ctrl;
    const { bones, skins } = getRig(actor);
    const gun = c.tpMount.mount.children[0];
    if (gun?.name !== 'arma-glb') throw Error('asset da arma indisponível (fallback)');
    scene.add(actor.group);
    actor.group.updateMatrixWorld(true);
    const template = G.getCharTemplate(id);
    template.updateMatrixWorld(true);
    const facingReference = facing(getRig({ group: template }).bones);
    if (visual && !facingReference) throw Error('rig sem referência lateral para orientar câmera');
    const forward = facingReference?.forward;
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
      const sample = measure(c, gun, weapon, kit, bones);
      metrics.push(sample);
      if (visual && moving) frames.push(shot(-Math.PI / 4, false, c, forward));
    }
    if (mutant === 'drop-kit' && kit) {
      c.model.getObjectByName('capacete-mint')?.removeFromParent();
      c.model.getObjectByName('capacete-provisorio')?.removeFromParent();
      metrics.push(measure(c, gun, weapon, kit, bones));
    }
    const last = metrics.at(-1);
    if (kit && !last.kit.every(name => name?.endsWith('-mint'))) checks.add('kit-asset-missing');
    if (moving && new Set(metrics.map(m => JSON.stringify(m.feet))).size <= 1) checks.add('feet-frozen');
    if (net && moving && new Set(metrics.map(m => JSON.stringify(m.position))).size <= 1) checks.add('remote-position-frozen');
    if (last.oneHanded !== W.ONE_HANDED.has(weapon)) checks.add('wrong-weapon-class');
    const requiresOneHandRun = state === 'run' && last.oneHanded && c.actions.idle1h && c.bodyId !== 'esquerdomacho';
    if (requiresOneHandRun ? last.clip !== 'run1h' : !expected[state].test(last.clip)) checks.add('unexpected-locomotion-clip');
    if (!last.clip || !last.actions.length) checks.add('no-active-body-animation');
    if (!last.head || last.feet.some(foot => !foot)) checks.add('missing-pose-anchors');
    if (weapon === 'knife' && state === 'idle' && last.upper !== 'knife_idle') checks.add('knife-idle-overlay-missing');
    const review = [];
    const sentinel = checkSentinels(id, weapon, state, kit, c, skins, last, checks);
    // Same predicates and exceptions as PS1/PS4 in postura-check.mjs (idle, no kit).
    if (state === 'idle' && !kit) {
      if (last.oneHanded && last.leftHip !== null && last.leftChest !== null
        && last.leftHip < last.leftChest && last.leftHeightToGrip < 0) review.push('free-hand-low');
      if (last.rightWeaponAabbDistance > (last.oneHanded ? 0.09 : 0.02)) review.push('PS1-palm-outside-weapon');
      const mascot = ['dollynho', 'gotinha', 'et', 'canarinho'].includes(id);
      if (last.oneHanded && !mascot && last.leftWeaponAabbDistance < 0.05 && last.leftWeaponAabbDistance !== null) review.push('PS4-free-hand-near-weapon');
    }
    const grip = visual ? gripView(actor, gun, skins, forward) : null;
    if (grip?.blocked === 2) review.push('grip-view-occluded');
    return {
      asset, camera: visual ? { rigReference: facingReference.pair, forward: forward.toArray(), grip } : null,
      review, sentinel, metrics: visual ? metrics : [metrics[0], metrics[Math.floor(metrics.length / 2)], last], failures: [...checks], rig: rigDetails(c, bones, skins),
      stills: visual ? {
        front: shot(0, false, c, forward), threeQuarter: shot(-Math.PI / 4, false, c, forward), rear: shot(Math.PI, false, c, forward),
        side: shot(Math.PI / 2, false, c, forward), grip: shot(grip.yaw, true, c, forward),
      } : {},
      frames,
    };
  };
  return {
    roster: C.CHARACTERS.map(({ id }) => ({ id, declaredModel: G.GLB_CHARS.has(id) })),
    weapons: W.WEAPON_IDS, renderer: rendererName || (visual || probeRenderer ? 'debug-info-unavailable' : 'no-webgl-context'),
  };
}
