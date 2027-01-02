#!/usr/bin/env node
/* ============================================================================
   porte-pouso-check.mjs — NO POUSO A ARMA NÃO ATRAVESSA O CORPO E A MÃO DE APOIO NÃO DESCOLA
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   No cenário sintético de ar e pouso (setAr(true) e setAr(false) no quadro 40) o Vlad com a G3SG1 registrou
   53 quadros com interseção e afastamento de 78,93 mm na transição crouch→idle. A sonda legada do handoff
   (corisco-stock-fit-vps) rodava sem esperar a camada de porte, então media uma pose que o jogo não usa; esta
   régua mede a pilha real, com o porte pronto, no corpo de quem joga e no corpo de bot.

   O QUE MEDE, na janela do pouso (do quadro do impacto até a baixa assentada)
     PP1  0 quadros com interseção corpo×arma. Amostra = vértice de malha com peso de tronco ≥ 0,65, ou de
          braço/antebraço ≥ 0,5 com ≤ 0,1 na mão e ao longo do osso em [0,08; 0,84]; dentro = paridade ímpar em
          6 raios contra os triângulos da arma (a mesma definição da sonda do handoff).
     PP2  ponta da palma da mão de apoio a ≤ 20 mm do ponto do guarda-mão. Limiar de
          tools/eval/chupa-support-contact.test.mjs (SUPPORT_MAX_M = 0.02).
   O AR É REPORTADO E NÃO AFIRMADO: com o cano à frente o braço do Vlad fica a 99,3% do alcance e a coronha da
   G3SG1 (41,9 cm atrás do guarda-mão) cai sobre o ombro — resíduo geométrico, fora do escopo deste conserto.

   CENÁRIOS: corpo de bot e corpo do jogador no sintético do handoff (40 de ar + 40 de chão), pulo com a física
   real (vy 5,6 m/s, g 20,6 m/s²) e quedas de 15 cm, 30 cm e 1 m.
   MUTANTES: sem-o-par (tira o par da tabela CRUZ: o antes) e sem-apoio (desliga o IK da mão de apoio).
   Uso: node --no-warnings tools/eval/porte-pouso-check.mjs [--id=vlad] [--arma=g3sg1] [--self-test] [--mutante=nome]
   ============================================================================ */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const ROOT = process.cwd(), imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const { monta, DT, escolheMutante, placar } = await imp('tools/eval/lib/porte-corpo.mjs');
const { quemJoga } = await imp('tools/eval/lib/quem-joga.mjs');
const { Game } = await imp('public/js/partida-na-tela.js');

const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const ID = arg('id', 'vlad'), ARMA = arg('arma', 'g3sg1'), APOIO_MAX_MM = 20;
const mutante = escolheMutante({
  'sem-o-par': ['PP1', 'js/glbchars.js', `'${ID}:${ARMA}': {`, "'__sem-o-par__': {"],
  'sem-apoio': ['PP2', 'js/glbchars.js', '(!this.porte || (this.porteGranada || this.porte).maoEsquerda(this.ikL))) {', 'false) {'],
});
const { THREE, c } = await monta('', { arma: ARMA, id: ID, mutante });
if (!c.ikL) { console.error(`${ID}/${ARMA}: sem mão de apoio (ikL) para medir`); process.exit(2); }
const g = quemJoga({ THREE, c, gun: c.ikL.gun });

function criaMedidor() {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const prop = c.ikL.gun;
  c.group.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(prop.matrixWorld).invert();
  const tris = [];
  prop.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry, a = geo.attributes.position, i = geo.index;
    const matrix = new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld);
    const pts = Array.from({ length: a.count }, (_, n) => V().fromBufferAttribute(a, n).applyMatrix4(matrix));
    for (let n = 0; n < (i?.count ?? a.count); n += 3) tris.push([0, 1, 2].map((q) => pts[i ? i.getX(n + q) : n + q]));
  });
  const reach = new THREE.Box3(); for (const t of tris) for (const p of t) reach.expandByPoint(p);
  const tree = (faces) => {
    const bounds = new THREE.Box3(); for (const tri of faces) for (const pt of tri) bounds.expandByPoint(pt);
    if (faces.length <= 18) return { bounds, faces };
    const size = bounds.getSize(V()), axis = size.x > size.y ? (size.x > size.z ? 'x' : 'z') : (size.y > size.z ? 'y' : 'z');
    faces.sort((a, b) => (a[0][axis] + a[1][axis] + a[2][axis]) - (b[0][axis] + b[1][axis] + b[2][axis]));
    const mid = faces.length >> 1;
    return { bounds, left: tree(faces.slice(0, mid)), right: tree(faces.slice(mid)) };
  };
  const bvh = tree(tris.slice());
  const ray = new THREE.Ray(), hit = V(), point = V(), local = V();
  const hits = (node, distances) => {
    if (!ray.intersectsBox(node.bounds)) return;
    if (node.faces) { for (const tri of node.faces) if (ray.intersectTriangle(...tri, false, hit)) distances.push(hit.distanceTo(local)); }
    else { hits(node.left, distances); hits(node.right, distances); }
  };
  const dirs = [V(1, .217, .339), V(.163, 1, .271), V(.383, .193, 1)].map((d) => d.normalize()).flatMap((d) => [d, d.clone().negate()]);
  const samples = [];
  c.group.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const { skinIndex: si, skinWeight: sw } = o.geometry.attributes, bones = o.skeleton.bones;
    for (let i = 0; i < si.count; i++) {
      const bw = {};
      for (const q of ['getX', 'getY', 'getZ', 'getW']) bw[bones[si[q](i)]?.name] = sw[q](i);
      const tronco = Object.entries(bw).reduce((sum, [name, n]) => sum + (/^(Hips|Spine\d*|Neck|Head|RightShoulder|LeftShoulder)$/.test(name) ? n : 0), 0);
      if (tronco >= .65) samples.push({ o, i, lado: 'Tronco' });
      for (const lado of ['Left', 'Right']) for (const parte of ['ForeArm', 'Arm']) {
        const bone = bones.find((b) => b.name.toLowerCase() === (lado + (parte === 'Arm' ? 'Arm' : 'ForeArm')).toLowerCase());
        const end = bones.find((b) => b.name.toLowerCase() === (lado + (parte === 'Arm' ? 'ForeArm' : 'Hand')).toLowerCase());
        if (!bone || !end || (bw[bone.name] || 0) < 0.5 || (bw[lado + 'Hand'] || 0) > .1) continue;
        samples.push({ o, i, lado: lado + parte, bone, end });
      }
    }
  });
  return () => {
    c.group.updateMatrixWorld(true);
    inverse.copy(prop.matrixWorld).invert();
    const { end, endOffset, fore } = c.ikL;
    const gap = end.localToWorld(endOffset.clone()).distanceTo(prop.localToWorld(fore.clone())) * 1000;
    const escala = prop.getWorldScale(V()).x * 1000;
    let n = 0, mm = 0;
    const pior = {};
    for (const s of samples) {
      s.o.getVertexPosition(s.i, point).applyMatrix4(s.o.matrixWorld);
      if (s.bone) { const a = s.bone.getWorldPosition(V()), axis = s.end.getWorldPosition(V()).sub(a); const along = point.clone().sub(a).dot(axis) / axis.lengthSq(); if (along < .08 || along > .84) continue; }
      local.copy(point).applyMatrix4(inverse);
      if (!reach.containsPoint(local)) continue;
      const raios = dirs.map((d) => { ray.set(local, d); const ds = []; hits(bvh, ds); ds.sort((a, b) => a - b); const uniq = ds.filter((t, i) => !i || t - ds[i - 1] > 1e-5); return { dentro: uniq.length % 2, dist: uniq[0] }; });
      if (!raios.every((d) => d.dentro)) continue;
      const prof = Math.min(...raios.map((d) => d.dist)) * escala;
      n++; mm = Math.max(mm, prof);
      if (!pior[s.lado] || prof > pior[s.lado]) pior[s.lado] = prof;
    }
    return { gap, n, mm, pior };
  };
}
const mede = criaMedidor();

const assenta = () => { const p = g.player; for (let i = 0; i < 120; i++) { p.pos.y = 0; p.grounded = true; p.vel.set(0, 0, 0); Game.prototype._updatePlayerTP.call(g, DT, 0, 1.62); } };
const sintetico = () => {
  assenta();
  const L = { ar: [], pouso: [] };
  for (let i = 0; i < 40; i++) { g.player.grounded = false; g.anda(1); L.ar.push(mede()); }
  for (let i = 0; i < 40; i++) { g.player.grounded = true; g.anda(1); L.pouso.push(mede()); }
  return L;
};
const fisica = ({ y0 = 0, vy0 = 5.6 }) => {
  assenta();
  const p = g.player, L = { ar: [], pouso: [] };
  let y = y0, vy = y0 > 0 ? 0 : vy0, chao = false;
  for (let i = 0; i < 80; i++) {
    vy -= 20.6 * DT; y += vy * DT;
    if (y <= 0) { y = 0; vy = 0; chao = true; }
    p.pos.y = y; p.grounded = chao; p.vel.set(0, vy, 0);
    Game.prototype._updatePlayerTP.call(g, DT, 0, 1.62);
    (chao ? L.pouso : L.ar).push(mede());
  }
  return L;
};
const bot = () => {
  const proprio = c.proprio, L = { ar: [], pouso: [] };
  c.proprio = false;
  for (let i = 0; i < 120; i++) c.update(DT, 0, false, 0, false, 0);
  c.setAr(true);
  for (let i = 0; i < 40; i++) { c.update(DT, 0, false, 0, false, 0); L.ar.push(mede()); }
  c.setAr(false);
  for (let i = 0; i < 40; i++) { c.update(DT, 0, false, 0, false, 0); L.pouso.push(mede()); }
  c.proprio = proprio;
  return L;
};

const medidos = { 'jogador': sintetico(), 'pulo': fisica({}), 'queda 15 cm': fisica({ y0: 0.15 }), 'queda 30 cm': fisica({ y0: 0.3 }), 'queda 1 m': fisica({ y0: 1 }), 'bot': bot() };
const p = placar();
for (const [nome, L] of Object.entries(medidos)) {
  const sujos = L.pouso.filter((l) => l.n).length, prof = Math.max(0, ...L.pouso.map((l) => l.mm)), gap = Math.max(...L.pouso.map((l) => l.gap));
  const onde = Object.entries(L.pouso.filter((l) => l.n).reduce((m, l) => { for (const [lado, mm] of Object.entries(l.pior)) m[lado] = Math.max(m[lado] ?? 0, mm); return m; }, {})).map(([lado, mm]) => `${lado} ${mm.toFixed(1)} mm`).join(', ');
  p.regra('PP1', sujos === 0, `${nome}: ${sujos}/${L.pouso.length} quadros com interseção no pouso${sujos ? ` (até ${prof.toFixed(1)} mm em ${onde}) — a arma cruza o corpo no impacto: confira o porte cruzado do par em CRUZ (glbchars.js)` : ''}`);
  p.regra('PP2', gap <= APOIO_MAX_MM, `${nome}: palma da mão de apoio a ${gap.toFixed(1)} mm do guarda-mão no pouso (teto ${APOIO_MAX_MM} mm)${gap > APOIO_MAX_MM ? ' — a mão de apoio descolou da arma: confira o IK da mão de apoio' : ''}`);
}
for (const [nome, L] of Object.entries(medidos)) {
  const sujos = L.ar.filter((l) => l.n).length;
  console.log(`.. ar ${nome}: ${sujos}/${L.ar.length} quadros com interseção (cano à frente: resíduo geométrico, fora do escopo)`);
}
p.fecha();
