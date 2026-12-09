import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Loja H front wall: only the central opening uses the light finish (docs/visual-consistency/LOJA-H-ACESSO.md).
// Run: node tests/map-lojah-corner-jamb.test.mjs [--mutante=mez-canto|vidro-coplanar]
const MODES = { vao: '', 'vao=0': 'vao=0' };
const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice(10);

if (!process.argv.includes('--child')) {
  const out = {};
  let ok = true;
  for (const [mode, qs] of Object.entries(MODES)) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--child', ...process.argv.slice(2)],
      { env: { ...process.env, SIM_QS: qs }, encoding: 'utf8' });
    try { out[mode] = JSON.parse(r.stdout); } catch { out[mode] = { ok: false, failures: [r.stdout + r.stderr] }; }
    ok &&= r.status === 0 && out[mode].ok;
  }
  console.log(JSON.stringify({ ok, mutante: MUT || null, modes: out }, null, 2));
  process.exit(ok ? 0 : 1);
}

const { THREE, MAPS, Game, initTextures, seedRandom } = await import('../tools/eval/harness.mjs');
const { VAO_BANDS } = await import('../public/js/vao.js');
const { superficieGrafitavel } = await import('../public/js/graffiti_surface.js');
seedRandom(1);
const scene = new THREE.Scene();
const w = MAPS.loja_h.build(scene, await initTextures());
scene.updateMatrixWorld(true);

const front = [];
w.root.traverse((m) => {
  const p = m.geometry?.parameters;
  if (m.isMesh && p && p.height === 5 && p.depth === 1 && Math.abs(m.position.z + 6) < 1e-6) front.push(m);
});
front.sort((a, b) => a.position.x - b.position.x);
if (MUT === 'mez-canto') for (const m of front) if (Array.isArray(m.material)) m.material = m.material[2];

const faceMat = (m, g) => Array.isArray(m.material) ? m.material[g.materialIndex] : m.material;
const faces = new Map(), failures = [], n = new THREE.Vector3(), v = new THREE.Vector3();
for (const m of front) {
  const { position: pos, normal: nor } = m.geometry.attributes, idx = m.geometry.index;
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
  for (const g of m.geometry.groups) {
    n.fromBufferAttribute(nor, idx.getX(g.start)).applyMatrix3(normalMatrix).normalize();
    const xs = [];
    for (let i = g.start; i < g.start + g.count; i++) xs.push(v.fromBufferAttribute(pos, idx.getX(i)).applyMatrix4(m.matrixWorld).x);
    const x = Math.round(xs[0] * 100) / 100;
    if (Math.abs(Math.abs(n.x) - 1) < 1e-6 && xs.every((q) => Math.abs(q - xs[0]) < 1e-6))
      faces.set(`${x}${n.x > 0 ? '+' : '-'}`, { mesh: m, group: g, mat: faceMat(m, g) });
  }
}
const check = (id, fn) => { try { fn(); } catch (e) { failures.push(`${id}: ${e.message}`); } };
const same = (a, b, msg) => assert.ok(a === b, `${msg}: #${a?.color.getHexString()} != #${b?.color.getHexString()}`);
const face = (k) => { const f = faces.get(k); assert.ok(f, `face ${k} ausente`); return f; };

const blue = face('-23.8+').mat;
check('CJ1 corner door jambs share one finish', () => {
  same(face('-20.2-').mat, face('-23.8+').mat, 'porta oeste');
  same(face('20.2+').mat, face('23.8-').mat, 'porta leste');
});
check('CJ2 corner jambs keep the store blue', () => {
  same(face('-20.2-').mat, blue, 'x=-20.2');
  same(face('20.2+').mat, blue, 'x=+20.2');
});
const central = front.filter((m) => Array.isArray(m.material) || m.material !== blue);
check('CJ3 central opening keeps the light finish on every other face', () => {
  assert.equal(central.length, 2, `panos claros=${central.length}`);
  const light = face('-4+').mat;
  assert.ok(light !== blue, 'retorno central azul');
  same(face('4-').mat, light, 'x=+4');
  for (const m of central) {
    const odd = m.geometry.groups.filter((g) => faceMat(m, g) !== light);
    assert.equal(odd.length, 1, `pano x=${m.position.x}: ${odd.length} faces fora do claro`);
    same(faceMat(m, odd[0]), blue, `pano x=${m.position.x}`);
  }
});
check('CJ4 per-face materials match the VAO path', () => {
  for (const m of central) {
    assert.equal(m.geometry.groups.length, 6);
    assert.ok(m.geometry.groups.every((g) => faceMat(m, g)));
    assert.equal(!!m.geometry.attributes.color, VAO_BANDS);
    for (const g of m.geometry.groups) assert.equal(!!faceMat(m, g).vertexColors, VAO_BANDS);
  }
});
check('CJ5 hit consumers read the wall unchanged', () => {
  const surface = (o) => Game.prototype._surfaceOf.call({}, o);
  for (const m of central) {
    assert.equal(surface(m), surface(face('-23.8+').mesh));
    assert.equal(superficieGrafitavel(m), superficieGrafitavel(face('-23.8+').mesh));
  }
});
const RECUO = 0.019, glass = [];
if (MUT === 'vidro-coplanar') for (const d of w.doors) if (Math.abs(d.x) > 1) {
  const meia = d.closedR - d.closedL; d.openL = d.x - meia * 1.5; d.openR = d.x + meia * 1.5;
}
check('CJ6 open corner leaves sit behind the wall returns', () => {
  const corner = w.doors.filter((d) => Math.abs(d.x) > 1);
  assert.equal(corner.length, 2, `portas de canto=${corner.length}`);
  for (const d of corner) for (const [panel, open, jamb, side] of [[d.panelL, d.openL, '+', -1], [d.panelR, d.openR, '-', 1]]) {
    const x0 = panel.position.x;
    panel.position.x = open; panel.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(panel), r = face(`${Math.round((d.x + side * (d.closedR - d.closedL)) * 100) / 100}${jamb}`);
    const rb = new THREE.Box3().setFromObject(r.mesh), rx = side < 0 ? rb.max.x : rb.min.x;
    panel.position.x = x0; panel.updateMatrixWorld(true);
    const folga = side < 0 ? rx - b.max.x : b.min.x - rx;
    const yz = b.min.y < rb.max.y && b.max.y > rb.min.y && b.min.z < rb.max.z && b.max.z > rb.min.z;
    glass.push({ x: d.x, side, open, rx, folga, yz, glass: [b.min.toArray(), b.max.toArray()], wall: [rb.min.toArray(), rb.max.toArray()] });
  }
  for (const g of glass) {
    assert.ok(g.yz, `vidro x=${g.open} fora do retorno em y/z`);
    assert.ok(g.folga >= RECUO, `vidro aberto x=${g.open}: folga ${g.folga.toFixed(4)} m < ${RECUO} atrás do retorno x=${g.rx}`);
  }
});

console.log(JSON.stringify({ ok: failures.length === 0, VAO_BANDS, mutante: MUT || null, glass,
  faces: Object.fromEntries([...faces].map(([k, f]) => [k, { x: f.mesh.position.x, group: f.group.materialIndex,
    color: f.mat.color.getHexString(), map: f.mat.map?.uuid?.slice(0, 8) ?? null, blue: f.mat === blue }])), failures }));
process.exit(failures.length ? 1 : 0);
