import { createHash } from 'node:crypto';
import * as THREE from 'three';

export function geometryFingerprint(geometry) {
  const hash = createHash('sha256');
  for (const attribute of [geometry.attributes.position, geometry.index, geometry.attributes.skinIndex, geometry.attributes.skinWeight]) {
    if (!attribute) { hash.update('none'); continue; }
    const array = attribute.array;
    hash.update(`${array.constructor.name}:${attribute.itemSize}:${attribute.count}:`);
    hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  }
  return hash.digest('hex');
}

export function skinFingerprint(mesh) {
  const hash = createHash('sha256').update(geometryFingerprint(mesh.geometry));
  hash.update(JSON.stringify({ bind: mesh.bindMatrix.elements,
    bones: mesh.skeleton.bones.map((bone, index) => ({ name: bone.name, inverse: mesh.skeleton.boneInverses[index].elements })) }));
  return hash.digest('hex');
}

export function posedSurfaceLandmark(root, landmark) {
  if (!landmark || typeof landmark.source !== 'string' || !landmark.source.trim() || typeof landmark.mesh !== 'string' || !/^[a-f0-9]{64}$/.test(landmark.skinSha256 || '')) return null;
  const ids = landmark.vertices, weights = landmark.barycentric;
  if (!Array.isArray(ids) || ids.length !== 3 || !ids.every(Number.isInteger) || new Set(ids).size !== 3
      || !Array.isArray(weights) || weights.length !== 3 || !weights.every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
      || Math.abs(weights.reduce((a, b) => a + b, 0) - 1) > 1e-6) return null;
  const meshes = [];
  root.traverse((node) => { if (node.isSkinnedMesh && node.name === landmark.mesh) meshes.push(node); });
  if (meshes.length !== 1) return null;
  const mesh = meshes[0], geometry = mesh.geometry, position = geometry?.attributes?.position;
  if (!position || ids.some((id) => id < 0 || id >= position.count) || skinFingerprint(mesh) !== landmark.skinSha256) return null;
  const index = geometry.index;
  const count = index ? index.count : position.count;
  let triangleExists = false;
  const target = [...ids].sort((a, b) => a - b).join(',');
  for (let i = 0; i + 2 < count; i += 3) {
    const tri = [0, 1, 2].map((k) => index ? index.getX(i + k) : i + k).sort((a, b) => a - b).join(',');
    if (tri === target) { triangleExists = true; break; }
  }
  if (!triangleExists) return null;
  root.updateWorldMatrix(true, true);
  const result = new THREE.Vector3(), point = new THREE.Vector3();
  for (let i = 0; i < 3; i++) result.addScaledVector(mesh.getVertexPosition(ids[i], point).applyMatrix4(mesh.matrixWorld), weights[i]);
  return result;
}
