/* ============================================================================
   corisco-stock-fit.test.mjs — CORISCO/M4: A CORONHA SAI DO CORPO E A MÃO DE APOIO FICA NO GUARDA-MÃO
   ----------------------------------------------------------------------------
   POR QUE EXISTE (02/01/2027): o ajuste de coronha do Tiradentes (`stockFit`), portado para o
   Corisco/M4 (corpo Studio `f68261d1…`), zerou as 800 interseções amostradas de braço direito e
   tronco com a M4 — e afastou a palma de apoio do guarda-mão: 7,56 mm de controle → 14,11 mm na
   caminhada. A arma empurrada para frente pela coronha põe o guarda-mão fora do alcance das 8
   passadas de CCD da mão de apoio; com 32 a palma volta a 7,50 mm.

   O QUE MEDE, em Node, com o corpo e os clipes do pack fixado e a M4 real (`buildCharacterModel`,
   3P, LOD0, 60 Hz), nos estados parado, caminhada, corrida, agachado, agachado-andando, salto,
   tiro, lateral, costas e arriba/abaixo. Por quadro:
     CS1 INTERSEÇÃO  vértices de pele de braços e tronco dentro da M4 (paridade de 6 raios) — zero
     CS2 APOIO       palma de apoio → triângulos do guarda-mão (±10 cm do ponto de apoio) ≤ 7,56 mm
                     na caminhada: o máximo do controle sem o ajuste de coronha (base cb706184e7,
                     tools/eval/asset-evidence/corisco-stock-fit/controle-cb706184.json)
     CS3 PUNHO       palma direita colada à pega (≤ 0,01 mm), como na sonda de estoque
   O salto vai pelo caminho do jogador (`setAr(true)` → `setAr(false)` no quadro 40, como
   `corpo-3p.js`), não por `jump()` direto: a sonda histórica media um pico de transição que o
   jogador não reproduz. A recarga e o saque ficam fora: a recarga do pack desliga o IK de apoio.

   MUTANTES (mesma fonte, trocada em memória; o disco não muda):
     sem-coronha     o hash esperado do corpo deixa de casar → stockFit off → CS1 acende
     poucas-passadas 32 → 8 passadas no apoio → CS2 acende
   `node --test tools/eval/corisco-stock-fit.test.mjs`. Corpo do Studio pede STUDIO_PACK_ROOT. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createCharacterRuntime } from './character-model-node.mjs';
import { characterAssets } from './character-assets-node.mjs';

const root = process.env.CORISCO_GAME_ROOT || process.cwd();
const packRoot = process.env.STUDIO_PACK_ROOT;
const PERSONAGEM = 'corisco', ARMA = 'm4';
const APOIO_MAX_M = 0.00756;
const PUNHO_MAX_MM = 0.01;
const FASES = ['idle', 'walk', 'run', 'crouch', 'crouchwalk', 'jump', 'shoot', 'strafe', 'backward', 'up-walk', 'down-walk'];
const MUTANTES = {
  'sem-coronha': (s) => trocar(s, "bodyOrigin.sha256 === 'f68261d144ccaf3f14199744c6f8166f46845c987c89d6f47e54624133df191e'", "bodyOrigin.sha256 === ''"),
  'poucas-passadas': (s) => trocar(s, 'ctrl.tpMount.stockIk = 32;', 'ctrl.tpMount.stockIk = 8;'),
};
function trocar(texto, de, para) {
  if (texto.split(de).length !== 2) throw new Error(`troca ausente ou ambígua: ${de}`);
  return texto.replace(de, para);
}
const stats = (arr) => {
  if (!arr.length) return null;
  const sorted = arr.toSorted((a, b) => a - b);
  return [sorted[Math.ceil(.95 * sorted.length) - 1], sorted.at(-1)];
};

async function medir(mutante) {
  const fonte = fs.readFileSync(path.join(root, 'public/js/glbchars.js'), 'utf8');
  const rt = await createCharacterRuntime(root, mutante ? MUTANTES[mutante](fonte) : fonte);
  try {
    const { G, THREE } = rt;
    await (await characterAssets(root, rt, packRoot)).seed(PERSONAGEM);
    // lateral e costas vêm do pack compartilhado, como `extrasPack()` no jogo; sem ele o controle cai no `walk`
    G.__seedExtras((await rt.load('models/anims/extras.glb')).animations);
    G.setWeaponModel(ARMA, (await rt.load(`models/weapons/${ARMA}.glb`)).scene);
    const def = rt.CHARACTERS.find((c) => c.id === PERSONAGEM);
    const v = () => new THREE.Vector3();
    const vec = (x, y, z) => new THREE.Vector3(x, y, z);
    // eixos tortos: paridade por raios genéricos não cai em arestas nem vértices do prop
    const dirs = [vec(1, .217, .339), vec(.163, 1, .271), vec(.383, .193, 1)].map((d) => d.normalize()).flatMap((d) => [d, d.clone().negate()]);
    const ray = new THREE.Ray(), hit = v(), point = v(), local = v(), inverse = new THREE.Matrix4();
    const triangle = new THREE.Triangle(), closest = v(), palmInProp = v();
    function arvore(faces) {
      const bounds = new THREE.Box3();
      for (const tri of faces) for (const pt of tri) bounds.expandByPoint(pt);
      if (faces.length <= 18) return { bounds, faces };
      const size = bounds.getSize(v()), axis = size.x > size.y ? (size.x > size.z ? 'x' : 'z') : (size.y > size.z ? 'y' : 'z');
      faces.sort((a, b) => (a[0][axis] + a[1][axis] + a[2][axis]) - (b[0][axis] + b[1][axis] + b[2][axis]));
      const m = faces.length >> 1;
      return { bounds, left: arvore(faces.slice(0, m)), right: arvore(faces.slice(m)) };
    }
    function cruza(node, dists) {
      if (!ray.intersectsBox(node.bounds)) return;
      if (node.faces) { for (const tri of node.faces) if (ray.intersectTriangle(...tri, false, hit)) dists.push(hit.distanceTo(local)); }
      else { cruza(node.left, dists); cruza(node.right, dists); }
    }
    // só triângulos com centróide a até 10 cm do ponto de apoio no eixo da arma
    function superficieQuadrada(node, p, fore, best = Infinity) {
      if (node.bounds.max.z < fore - .10 || node.bounds.min.z > fore + .10
        || node.bounds.clampPoint(p, closest).distanceToSquared(p) >= best) return best;
      if (!node.faces) return superficieQuadrada(node.right, p, fore, superficieQuadrada(node.left, p, fore, best));
      for (const face of node.faces) {
        if (Math.abs((face[0].z + face[1].z + face[2].z) / 3 - fore) > .10) continue;
        triangle.set(...face).closestPointToPoint(p, closest);
        best = Math.min(best, closest.distanceToSquared(p));
      }
      return best;
    }

    const resultado = {};
    for (const fase of FASES) {
      const b = G.buildCharacterModel(def, { weaponId: ARMA }), c = b.ctrl, prop = c.ikL?.gun;
      assert.ok(prop && c.tpMount && c.lod === 0, `${fase}: prop, mount e LOD0 ausentes`);
      b.group.updateMatrixWorld(true);
      inverse.copy(prop.matrixWorld).invert();
      const tris = [];
      prop.traverse((o) => {
        if (!o.isMesh) return;
        const g = o.geometry, a = g.attributes.position, i = g.index, m = new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld);
        const pts = Array.from({ length: a.count }, (_, n) => v().fromBufferAttribute(a, n).applyMatrix4(m));
        for (let n = 0; n < (i?.count ?? a.count); n += 3) tris.push([0, 1, 2].map((k) => pts[i ? i.getX(n + k) : n + k]));
      });
      const bvh = arvore(tris.slice()), reach = new THREE.Box3();
      for (const tri of tris) for (const pt of tri) reach.expandByPoint(pt);
      const amostras = [];
      b.group.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        const { skinIndex: si, skinWeight: sw } = o.geometry.attributes, bones = o.skeleton.bones;
        for (let i = 0; i < si.count; i++) {
          const bw = {};
          for (const k of ['getX', 'getY', 'getZ', 'getW']) bw[bones[si[k](i)]?.name] = sw[k](i);
          const mid = Object.entries(bw).reduce((s, [name, n]) => s + (/^(Hips|Spine\d*|Neck|Head|RightShoulder|LeftShoulder)$/.test(name) ? n : 0), 0);
          if (mid >= .65) amostras.push({ o, i, lado: 'Torso', regiao: '' });
          for (const lado of ['Left', 'Right']) for (const regiao of ['ForeArm', 'Arm']) {
            const osso = bones.find((x) => x.name.toLowerCase() === (lado + (regiao === 'Arm' ? 'Arm' : 'ForeArm')).toLowerCase());
            const fim = bones.find((x) => x.name.toLowerCase() === (lado + (regiao === 'Arm' ? 'ForeArm' : 'Hand')).toLowerCase());
            if (!osso || !fim || (bw[osso.name] || 0) < .5 || (bw[lado + 'Hand'] || 0) > .1) continue;
            amostras.push({ o, i, lado, regiao, osso, fim });
          }
        }
      });
      assert.ok(amostras.length, `${fase}: sem amostras de braço`);
      const punho = [], apoio = [], quadrosComContato = new Set();
      const move = /walk|run|strafe|backward/.test(fase) ? 1 : 0;
      if (/crouch/.test(fase)) c.setCrouch(true);
      if (fase.startsWith('up-')) c.aimPitch = .65;
      if (fase.startsWith('down-')) c.aimPitch = -.65;
      for (let f = 0; f < 60; f++) c.update(1 / 60, 0, false, 0);
      if (fase === 'shoot') c.shoot();
      if (fase === 'jump') c.setAr(true);   // caminho do jogador: corpo-3p.js chama setAr(p.grounded === false)
      const ticks = move ? 80 : 72;
      for (let f = 0; f < ticks; f++) {
        if (fase === 'jump' && f === 40) c.setAr(false);
        c.update(1 / 60, move, false, move ? (fase === 'run' ? 3.5 : fase === 'crouchwalk' ? .7 : 1) : 0, fase === 'backward', fase === 'strafe' ? 1 : 0);
        b.group.updateMatrixWorld(true);
        inverse.copy(prop.matrixWorld).invert();
        punho.push(c.tpMount.handBone.localToWorld(c.tpMount.palmLocal.clone()).distanceTo(prop.getWorldPosition(v())) * 1000);
        if (!c._upperName && c._drawT <= 0 && c.reloadK <= .05) {
          const { end, endOffset, fore } = c.ikL;
          palmInProp.copy(end.localToWorld(endOffset.clone())).applyMatrix4(inverse);
          const sq = superficieQuadrada(bvh, palmInProp, fore.z);
          if (Number.isFinite(sq)) apoio.push(Math.sqrt(sq) * prop.getWorldScale(v()).x * 1000);
        }
        for (const s of amostras) {
          s.o.getVertexPosition(s.i, point).applyMatrix4(s.o.matrixWorld);
          if (s.osso) {
            const a = s.osso.getWorldPosition(v()), axis = s.fim.getWorldPosition(v()).sub(a), along = point.clone().sub(a).dot(axis) / axis.lengthSq();
            if (along < .08 || along > .84) continue;
          }
          local.copy(point).applyMatrix4(inverse);
          if (!reach.containsPoint(local)) continue;
          const dentro = dirs.every((d) => {
            ray.set(local, d);
            const ds = [];
            cruza(bvh, ds);
            ds.sort((x, y) => x - y);
            const uniq = ds.filter((t, i) => !i || t - ds[i - 1] > 1e-5);
            return uniq.length % 2;
          });
          if (dentro) quadrosComContato.add(f);
        }
      }
      resultado[fase] = { intersecoes: quadrosComContato.size, apoioMm: stats(apoio), punhoMm: stats(punho) };
    }
    return resultado;
  } finally { rt.cleanup(); }
}

test('Corisco/M4: coronha fora do corpo, palma de apoio no guarda-mão e punho colado — e os dois mutantes escapam', async () => {
  // Falha de propósito sem o pacote, como cotovelo-3p e reloadclips: pular deixaria a régua verde sem medir.
  assert.ok(packRoot && fs.existsSync(packRoot), 'STUDIO_PACK_ROOT ausente ou inválido: provisione os packs Studio (local `npm run studio:pack:install`; no CI a action studio-packs)');
  const real = await medir(null);
  const total = Object.values(real).reduce((s, r) => s + r.intersecoes, 0);
  assert.equal(total, 0, `quadros com interseção: ${Object.entries(real).filter(([, r]) => r.intersecoes).map(([f, r]) => `${f}=${r.intersecoes}`).join(' ')}`);
  assert.ok(real.walk.apoioMm[1] <= APOIO_MAX_M * 1000, `caminhada: palma de apoio a ${real.walk.apoioMm[1].toFixed(3)} mm do guarda-mão (teto ${APOIO_MAX_M * 1000})`);
  for (const [fase, r] of Object.entries(real)) assert.ok(r.punhoMm[1] <= PUNHO_MAX_MM, `${fase}: punho a ${r.punhoMm[1].toFixed(4)} mm da pega`);

  const semCoronha = await medir('sem-coronha');
  const totalSem = Object.values(semCoronha).reduce((s, r) => s + r.intersecoes, 0);
  assert.ok(semCoronha.walk.intersecoes > 0 && totalSem > 0, `sem-coronha escapou: ${totalSem} quadros com interseção`);

  const poucas = await medir('poucas-passadas');
  assert.ok(poucas.walk.apoioMm[1] > APOIO_MAX_M * 1000, `poucas-passadas escapou: ${poucas.walk.apoioMm[1].toFixed(3)} mm`);
  assert.equal(Object.values(poucas).reduce((s, r) => s + r.intersecoes, 0), 0, 'poucas-passadas não deveria reabrir interseções');
});
