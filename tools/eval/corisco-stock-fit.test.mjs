/* ============================================================================
   corisco-stock-fit.test.mjs — CORISCO/M4: A CORONHA SAI DO CORPO E A MÃO DE APOIO FICA NO GUARDA-MÃO
   ----------------------------------------------------------------------------
   POR QUE EXISTE (02/01/2027): o ajuste de coronha do Tiradentes (`stockFit`), portado para o
   Corisco/M4 (corpo Studio `f68261d1…`), zerou as 800 interseções amostradas de braço direito e
   tronco com a M4 — e afastou a palma de apoio do guarda-mão: 7,56 mm de controle → 14,11 mm na
   caminhada. A arma empurrada para frente pela coronha põe o guarda-mão fora do alcance das 8
   passadas de CCD da mão de apoio; com 32 a palma volta a 7,50 mm.

   DOIS CAMINHOS, porque o corpo tem duas posturas. No jogo normal os clipes do porte
   (`models/anims/porte.glb`) carregam e o Porte3P re-avalia braço, tronco e arma; quando o pacote
   falha ou ainda não chegou, fica a postura de reserva — a única que o Node media até 02/01, porque
   `GLTFLoader.load` não resolve URL relativa. Aqui `jogo = true` serve o porte.glb do disco como o
   browser serviria (`createCharacterRuntime(..., { glbLoad: true })`) e espera `porte.pronto`.
   Ruben (PR #1948): "uma régua que só vê a postura de reserva fica verde enquanto a pose do jogo piora."

   O QUE MEDE, em Node, com os corpos e os clipes dos packs fixados e as armas reais
   (`buildCharacterModel`, 3P, LOD0, 60 Hz). Corisco/M4 nos estados parado, caminhada, corrida,
   agachado, agachado-andando, salto, tiro, lateral, costas e arriba/abaixo. Por quadro:
     CS1 INTERSEÇÃO (reserva)   vértices de pele de braços e tronco dentro da M4 (paridade de 6 raios) — zero
     CS2 APOIO (reserva)        palma de apoio → triângulos do guarda-mão (±10 cm) na caminhada: não mais longe
                                do que SEM o ajuste, com o controle medido na mesma execução (7,56 mm na base
                                cb706184e7) e dentro de TETO_APOIO_M (lib/grip-tolerancia.mjs, item 153)
     CS3 PUNHO (reserva)        palma direita colada à pega (≤ 0,01 mm); no caminho do jogo o porte segura a
                                arma pela própria pegada, então a distância palma→origem do prop não significa nada
     CS4 ESCOPO (reserva)       Tiradentes/carbina em caminhada: o orçamento de 32 passadas é do Corisco/M4 —
                                a caminhada do Tiradentes tem de dar igual com e sem a linha do orçamento
     CS5 INTERSEÇÃO (jogo)      em todo estado, o ajuste não cria quadro com interseção e o total cai
                                (na base: 837 → 311 quadros em 11 estados; parado 72 → 0)
     CS6 APOIO (jogo)           palma de apoio ≤ TETO_APOIO_M em todos os estados, com e sem o ajuste; o
                                delta por estado vai na tabela impressa, para o olho do dono decidir
     CS7 ORÇAMENTO (jogo)       com o porte pronto o orçamento NÃO é lido (8 passadas): a medição mostrou que 8 e 32 dão a
                                mesma pose nesse caminho, então o custo extra ficaria sem ganho; se isso deixar de ser
                                verdade, é decisão do dono, não ruído
   O salto vai pelo caminho do jogador (`setAr(true)` → `setAr(false)` no quadro 40, como
   `corpo-3p.js`), não por `jump()` direto. A recarga e o saque ficam fora: a recarga do pack desliga o IK.

   MUTANTES (mesma fonte, trocada em memória; o disco não muda):
     sem-coronha       o hash esperado do corpo deixa de casar → stockFit off → CS1 e CS5 acendem
     poucas-passadas   32 → 8 passadas no apoio → CS2 acende; no jogo nada muda (CS7)
     budget-vaza       o orçamento passa a valer para todo stockFit (Tiradentes incluso) → CS4 acende
     coronha-dobrada   o deslocamento da coronha em dobro → CS2 (reserva) e CS6 (jogo, caminhada 9,5 → ~46 mm) acendem
   `node --test tools/eval/corisco-stock-fit.test.mjs`. Corpo do Studio pede STUDIO_PACK_ROOT. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createCharacterRuntime } from './character-model-node.mjs';
import { characterAssets } from './character-assets-node.mjs';
import { TETO_APOIO_M } from './lib/grip-tolerancia.mjs';

const root = process.env.CORISCO_GAME_ROOT || process.cwd();
const packRoot = process.env.STUDIO_PACK_ROOT;
const PUNHO_MAX_MM = 0.01;
const FASES = ['idle', 'walk', 'run', 'crouch', 'crouchwalk', 'jump', 'shoot', 'strafe', 'backward', 'up-walk', 'down-walk'];
const MUTANTES = {
  'sem-coronha': (s) => trocar(s, "bodyOrigin.sha256 === 'f68261d144ccaf3f14199744c6f8166f46845c987c89d6f47e54624133df191e'", "bodyOrigin.sha256 === ''"),
  'poucas-passadas': (s) => trocar(s, 'ctrl.tpMount.stockIk = 32;', 'ctrl.tpMount.stockIk = 8;'),
  'budget-vaza': (s) => trocar(s, 'if (coriscoM4 && ctrl.tpMount.stockFit) ctrl.tpMount.stockIk = 32;', 'if (ctrl.tpMount.stockFit) ctrl.tpMount.stockIk = 32;'),
  'coronha-dobrada': (s) => trocar(s, '_stockGoal.set(-0.084, 0.062, 0.025)', '_stockGoal.set(-0.168, 0.124, 0.050)'),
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

// `jogo`: serve os GLB preguiçosos (porte.glb) como o browser e espera o porte assentar antes de medir.
async function medir(mutante, jogo = false) {
  const fonte = fs.readFileSync(path.join(root, 'public/js/glbchars.js'), 'utf8');
  const rt = await createCharacterRuntime(root, mutante ? MUTANTES[mutante](fonte) : fonte, {}, { glbLoad: jogo });
  try {
    const { G, THREE } = rt;
    const assets = await characterAssets(root, rt, packRoot);
    await assets.seed('corisco');
    await assets.seed('tiradentes');
    // lateral e costas vêm do pack compartilhado, como `extrasPack()` no jogo; sem ele o controle cai no `walk`
    G.__seedExtras((await rt.load('models/anims/extras.glb')).animations);
    for (const arma of ['m4', 'carbine']) G.setWeaponModel(arma, (await rt.load(`models/weapons/${arma}.glb`)).scene);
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

    async function personagem(id, arma, fases) {
      const def = rt.CHARACTERS.find((c) => c.id === id);
      const resultado = {};
      for (const fase of fases) {
        const b = G.buildCharacterModel(def, { weaponId: arma }), c = b.ctrl, prop = c.ikL?.gun;
        assert.ok(prop && c.tpMount && c.lod === 0, `${id}/${arma} ${fase}: prop, mount e LOD0 ausentes`);
        if (jogo) {
          for (let i = 0; i < 160 && !c.porte?.pronto; i++) await new Promise((r) => setTimeout(r, 25));
          assert.ok(c.porte?.pronto, `${id}/${arma} ${fase}: porte.glb não assentou no caminho do jogo`);
        }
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
        assert.ok(amostras.length, `${id}/${arma} ${fase}: sem amostras de braço`);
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
    }
    const corisco = await personagem('corisco', 'm4', FASES);
    const tiradentes = jogo ? null : await personagem('tiradentes', 'carbine', ['walk']);
    return { corisco, tiradentes };
  } finally { rt.cleanup(); }
}
const totalDe = (r) => Object.values(r.corisco).reduce((s, x) => s + x.intersecoes, 0);

test('Corisco/M4 nos dois caminhos: reserva (coronha fora, apoio de volta, orçamento só do Corisco) e jogo (interseções caem, apoio no teto, orçamento não muda a pose) — mutantes escapam', async () => {
  // Falha de propósito sem o pacote, como cotovelo-3p e reloadclips: pular deixaria a régua verde sem medir.
  assert.ok(packRoot && fs.existsSync(packRoot), 'STUDIO_PACK_ROOT ausente ou inválido: provisione os packs Studio (local `npm run studio:pack:install`; no CI a action studio-packs)');

  // ── postura de RESERVA (sem porte.glb): onde a regressão de 14,11 mm existia ──────────────────────
  const real = await medir(null);
  const semCoronha = await medir('sem-coronha');
  assert.equal(totalDe(real), 0, `reserva, quadros com interseção: ${Object.entries(real.corisco).filter(([, r]) => r.intersecoes).map(([f, r]) => `${f}=${r.intersecoes}`).join(' ')}`);
  // O teto é relativo ao controle medido aqui, não um literal: a coronha não pode deixar a mão de apoio pior do que estava.
  const tetoMm = semCoronha.corisco.walk.apoioMm[1];
  assert.ok(tetoMm <= TETO_APOIO_M * 1000, `controle sem coronha já estava longe: ${tetoMm.toFixed(3)} mm (teto canônico ${TETO_APOIO_M * 1000} mm)`);
  assert.ok(real.corisco.walk.apoioMm[1] <= tetoMm, `reserva, caminhada: palma de apoio a ${real.corisco.walk.apoioMm[1].toFixed(3)} mm do guarda-mão, controle sem coronha ${tetoMm.toFixed(3)} mm`);
  for (const [fase, r] of Object.entries(real.corisco)) assert.ok(r.punhoMm[1] <= PUNHO_MAX_MM, `reserva, ${fase}: punho a ${r.punhoMm[1].toFixed(4)} mm da pega`);
  assert.ok(real.tiradentes.walk.apoioMm, 'Tiradentes/carbina: caminhada sem amostra de apoio');
  const totalSem = totalDe(semCoronha);
  assert.ok(semCoronha.corisco.walk.intersecoes > 0 && totalSem > 0, `sem-coronha escapou na reserva: ${totalSem} quadros com interseção`);

  const poucas = await medir('poucas-passadas');
  assert.ok(poucas.corisco.walk.apoioMm[1] > tetoMm, `poucas-passadas escapou: ${poucas.corisco.walk.apoioMm[1].toFixed(3)} mm contra o controle ${tetoMm.toFixed(3)} mm`);
  assert.equal(totalDe(poucas), 0, 'poucas-passadas não deveria reabrir interseções');
  assert.deepEqual(poucas.tiradentes, real.tiradentes, 'o orçamento do Corisco/M4 não pode mexer no Tiradentes/carbina');

  const vaza = await medir('budget-vaza');
  assert.deepEqual(vaza.corisco.walk, real.corisco.walk, 'budget-vaza não deveria mudar o Corisco/M4 (o orçamento já valia lá)');
  assert.notDeepEqual(vaza.tiradentes.walk, real.tiradentes.walk, 'budget-vaza escapou: o Tiradentes/carbina ficou igual com o orçamento vazado');
  const dobrada = await medir('coronha-dobrada');
  assert.ok(dobrada.corisco.walk.apoioMm[1] > tetoMm, `coronha-dobrada escapou na reserva (CS2 deveria acender): ${dobrada.corisco.walk.apoioMm[1].toFixed(3)} mm`);

  // ── caminho do JOGO (porte.glb carregado): o que o jogador vê ───────────────────────────────────────
  const jogo = await medir(null, true);
  const jogoSem = await medir('sem-coronha', true);
  const linhas = [];
  for (const fase of FASES) {
    const c = jogoSem.corisco[fase], d = jogo.corisco[fase];
    linhas.push(`${fase.padEnd(12)} interseção ${String(c.intersecoes).padStart(3)} → ${String(d.intersecoes).padStart(3)}   apoio ${c.apoioMm[1].toFixed(2)} → ${d.apoioMm[1].toFixed(2)} mm`);
  }
  linhas.push(`total de quadros com interseção: ${totalDe(jogoSem)} → ${totalDe(jogo)}`);
  console.log(['caminho do jogo (porte.glb), Corisco/M4, controle → ajuste:', ...linhas].join('\n'));
  assert.ok(totalDe(jogo) < totalDe(jogoSem), `jogo: o ajuste não reduziu interseções (${totalDe(jogoSem)} → ${totalDe(jogo)})`);
  for (const fase of FASES) {
    const c = jogoSem.corisco[fase], d = jogo.corisco[fase];
    assert.ok(d.intersecoes <= c.intersecoes, `jogo, ${fase}: o ajuste criou quadro com interseção (${d.intersecoes} > ${c.intersecoes})`);
  }
  // CS6 precisa da mutação que a acende num estado hoje verde: com o deslocamento da coronha em dobro, a
  // caminhada do jogo passa de 9,5 para ~46 mm — a cláusula vê; o salto real fica vermelho por decisão pendente.
  const jogoDobrada = await medir('coronha-dobrada', true);
  assert.ok(jogoDobrada.corisco.walk.apoioMm[1] > TETO_APOIO_M * 1000, `coronha-dobrada escapou no jogo (CS6 deveria acender): ${jogoDobrada.corisco.walk.apoioMm[1].toFixed(3)} mm`);
  for (const fase of FASES) {
    const c = jogoSem.corisco[fase], d = jogo.corisco[fase];
    assert.ok(c.apoioMm?.[1] <= TETO_APOIO_M * 1000 && d.apoioMm?.[1] <= TETO_APOIO_M * 1000, `jogo, ${fase}: palma de apoio fora do teto canônico (${c.apoioMm?.[1]} / ${d.apoioMm?.[1]} mm)`);
  }
  const jogoPoucas = await medir('poucas-passadas', true);
  assert.deepEqual(jogoPoucas.corisco, jogo.corisco, 'no caminho do jogo o orçamento não deve ser lido (CS7): 8 e 32 passadas dão a mesma pose medida');
});
