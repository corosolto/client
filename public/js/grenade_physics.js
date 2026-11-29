import { Box3 } from 'three';

const RADIUS = 0.1;
const surfaces = new WeakMap();

function floorSlabs(world) {
  let slabs = surfaces.get(world);
  if (slabs) return slabs;
  world.root.updateMatrixWorld(true);
  slabs = world.occluders.filter(o => o.userData.lajesPlatform || o.userData.lajesBridge).map(o => {
    const b = new Box3().setFromObject(o);
    return { minX: b.min.x, minY: b.min.y, minZ: b.min.z, maxX: b.max.x, maxY: b.max.y, maxZ: b.max.z };
  });
  surfaces.set(world, slabs);
  return slabs;
}

function hitBox(start, delta, c) {
  let x = start.x, z = start.z, dx = delta.x, dz = delta.z;
  let minX = c.minX, maxX = c.maxX, minZ = c.minZ, maxZ = c.maxZ;
  if (c.ry) {
    const wx = x - c.cx, wz = z - c.cz;
    x = wx * c.cos - wz * c.sin; z = wx * c.sin + wz * c.cos;
    dx = delta.x * c.cos - delta.z * c.sin; dz = delta.x * c.sin + delta.z * c.cos;
    minX = -c.hx; maxX = c.hx; minZ = -c.hz; maxZ = c.hz;
  }
  const origins = [x, start.y, z], steps = [dx, delta.y, dz];
  const lows = [minX - RADIUS, c.minY - RADIUS, minZ - RADIUS];
  const highs = [maxX + RADIUS, c.maxY + RADIUS, maxZ + RADIUS];
  let enter = -Infinity, exit = Infinity, axis = -1, sign = 0;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(steps[i]) < 1e-10) {
      if (origins[i] < lows[i] || origins[i] > highs[i]) return null;
      continue;
    }
    let a = (lows[i] - origins[i]) / steps[i], b = (highs[i] - origins[i]) / steps[i];
    let s = -1;
    if (a > b) { [a, b] = [b, a]; s = 1; }
    if (a > enter) { enter = a; axis = i; sign = s; }
    exit = Math.min(exit, b);
    if (enter > exit) return null;
  }
  let penetration = 0;
  if (enter < 0 && exit >= 0) {
    if (x >= minX && x <= maxX && start.y >= c.minY && start.y <= c.maxY && z >= minZ && z <= maxZ) return null;
    let nearest = Infinity;
    for (let i = 0; i < 3; i++) {
      if (origins[i] <= lows[i] || origins[i] >= highs[i]) return null;
      const low = origins[i] - lows[i], high = highs[i] - origins[i];
      if (low < nearest) { nearest = low; axis = i; sign = -1; }
      if (high < nearest) { nearest = high; axis = i; sign = 1; }
    }
    if (steps[axis] * sign >= -1e-10) return null;
    penetration = nearest;
    enter = 0;
  }
  if (enter < 0 || enter > 1 || axis < 0) return null;
  const normal = { x: 0, y: 0, z: 0 };
  if (axis === 1) normal.y = sign;
  else if (!c.ry) normal[axis === 0 ? 'x' : 'z'] = sign;
  else if (axis === 0) { normal.x = sign * c.cos; normal.z = -sign * c.sin; }
  else { normal.x = sign * c.sin; normal.z = sign * c.cos; }
  return { t: enter, normal, penetration };
}

export function moveGrenade(world, position, velocity, dt) {
  let remaining = dt, floorImpact = 0;
  for (let iteration = 0; iteration < 4 && remaining > 1e-7; iteration++) {
    const delta = { x: velocity.x * remaining, y: velocity.y * remaining, z: velocity.z * remaining };
    let hit = null;
    for (const c of [...world.colliders, ...floorSlabs(world)]) {
      const candidate = hitBox(position, delta, c);
      if (candidate && (!hit || candidate.t < hit.t)) hit = candidate;
    }
    if (world.bounds) for (const axis of ['x', 'z']) {
      const low = world.bounds[axis === 'x' ? 'minX' : 'minZ'] + RADIUS;
      const high = world.bounds[axis === 'x' ? 'maxX' : 'maxZ'] - RADIUS;
      const end = position[axis] + delta[axis];
      if ((delta[axis] < 0 && end < low) || (delta[axis] > 0 && end > high)) {
        const sign = delta[axis] < 0 ? 1 : -1;
        const t = ((sign > 0 ? low : high) - position[axis]) / delta[axis];
        if (t >= 0 && t <= 1 && (!hit || t < hit.t)) {
          const normal = { x: 0, y: 0, z: 0 }; normal[axis] = sign;
          hit = { t, normal };
        }
      }
    }
    const floor = world.groundHeightAt ? world.groundHeightAt(position.x + delta.x, position.z + delta.z, position.y) : 0;
    const floorY = floor + RADIUS;
    if (delta.y < 0 && position.y >= floorY - 1e-6 && position.y + delta.y < floorY) {
      const t = Math.max(0, (floorY - position.y) / delta.y);
      if (!hit || t < hit.t) hit = { t, normal: { x: 0, y: 1, z: 0 } };
    }
    if (delta.y > 0 && world.groundHeightAt) {
      const ceiling = world.groundHeightAt(position.x + delta.x, position.z + delta.z, position.y + delta.y + RADIUS) - RADIUS;
      if (position.y <= ceiling && position.y + delta.y > ceiling) {
        const t = (ceiling - position.y) / delta.y;
        if (!hit || t < hit.t) hit = { t, normal: { x: 0, y: -1, z: 0 } };
      }
    }
    if (!hit) { position.x += delta.x; position.y += delta.y; position.z += delta.z; break; }
    const separation = (hit.penetration || 0) + 1e-5;
    position.x += delta.x * hit.t + hit.normal.x * separation;
    position.y += delta.y * hit.t + hit.normal.y * separation;
    position.z += delta.z * hit.t + hit.normal.z * separation;
    const vn = velocity.x * hit.normal.x + velocity.y * hit.normal.y + velocity.z * hit.normal.z;
    if (hit.normal.y > 0.5) {
      floorImpact = Math.max(floorImpact, -vn);
      velocity.x *= 0.6; velocity.z *= 0.6;
    }
    velocity.x -= 1.4 * vn * hit.normal.x;
    velocity.y -= 1.4 * vn * hit.normal.y;
    velocity.z -= 1.4 * vn * hit.normal.z;
    remaining *= 1 - hit.t;
  }
  return floorImpact;
}
