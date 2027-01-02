/* ============================================================================
   kit-apoio-check.mjs: NENHUMA PEÇA DO KIT FAVELA FICA SOLTA NO AR
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O juiz cego de 26/12/2026 viu peça solta em 17 dos 26 pares do Escadão com o
   kit: telhado com pé no ar, cabo que acaba no nada, toldo sem parede. A causa
   era uma só: a peça confiava na CAIXA do mapa, e onde entra um GLB a caixa fica
   invisível e mais alta que a casa desenhada.

   COMO MEDE: sobe o mapa com `?hd=1` e solta raios curtos em volta de cada ponto
   em que a peça diz encostar. Só vale malha que aparece na tela.

   A1 todo pé, fixação e base de peça tem malha visível a até 8 cm.
   A2 toda ponta de fio toca pino, braço ou parede.
   A3 com caixas do mapa escondidas, como o GLB faz no navegador, A1 e A2 valem.
   A4 toda peça declara apoio, e o mapa continua com peças e fios (não passa vazio).
   A5 o ponto declarado fica a até 16 cm (o raio do pé do poste) do desenho da própria peça.
   A6 nenhum poste, braço ou cruzeta da lista do mapa fica sem apoio: sem ele o fio some junto.
   A7 a sonda, que pula malha longe do raio, acha o mesmo que o raio testado contra o mapa todo.

   Vale para todo mapa em VESTIDOS (public/js/maps.js). O mutante estraga a peça
   ou o mapa, nunca a conta.
   Mutantes: peca-solta, fio-solto, corpo-escondido, sem-peca, apoio-mentiroso, poste-sem-chao, sonda-velha.
   Uso: node tools/eval/kit-apoio-check.mjs [--mutante=<nome>] [--mapa=<id>]
   ============================================================================ */
import { THREE, bootGame, initTextures, MAPS } from './harness.mjs';
import { sondaDe } from '../../public/js/kit_favela_leitura.js';
import { longeDaPeca, pontosDe, semApoio } from './lib/kit-apoio.mjs';

const MORDE = { 'peca-solta': 'A1', 'fio-solto': 'A2', 'corpo-escondido': 'A1', 'sem-peca': 'A4', 'apoio-mentiroso': 'A5', 'poste-sem-chao': 'A6', 'sonda-velha': 'A7' }, arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1] || '';
const mutante = arg('mutante'); if (mutante && !MORDE[mutante]) throw new Error(`mutante desconhecido: ${mutante}`);
const cru = await import(new URL('../../public/js/maps.js?cru', import.meta.url));
const texturas = initTextures(), erros = [], conta = [], cobra = (ok, frase) => { if (!ok) erros.push(frase); };

function confere(id, hd, rotulo, { esconde = 0 } = {}) {
  let escondidas = 0; const some = (raiz) => {
    /* Some a caixa e o que está pousado nela (laje, platibanda), como quando uma casa em GLB entra no lugar. */
    const todas = []; raiz.updateMatrixWorld(true); raiz.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible && !o.userData.kfEnfeite && /Box/.test(o.geometry.type)) todas.push([o, new THREE.Box3().setFromObject(o)]); });
    const cobre = (a, b) => Math.max(0, Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x)) * Math.max(0, Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z)) > 0.5 * (b.max.x - b.min.x) * (b.max.z - b.min.z);
    todas.filter(([, c]) => c.max.x - c.min.x > 2.4 && c.max.z - c.min.z > 2.4 && c.max.y - c.min.y > 2 && c.max.x - c.min.x < 12).filter((_, k) => k % esconde === 0).forEach(([o, c]) => { o.visible = false; escondidas++; for (const [q, d] of todas) if (q !== o && d.min.y > c.max.y - 0.3 && d.min.y < c.max.y + 0.6 && cobre(c, d)) q.visible = false; });
  };
  /* Buraco no mapa: some toda malha na vertical da primeira âncora, do chão à laje. */
  const fura = (raiz, [x, z]) => { raiz.updateMatrixWorld(true); raiz.traverse((o) => { if (!o.isMesh || !o.visible) return; const c = new THREE.Box3().setFromObject(o); if (x > c.min.x - 0.1 && x < c.max.x + 0.1 && z > c.min.z - 0.1 && z < c.max.z + 0.1) o.visible = false; }); };
  let furo = null; if (mutante === 'poste-sem-chao') { MAPS[id].build = hd.comKit(cru.MAPS[id].build); furo = bootGame(id, { textures: texturas, ctf: true, seed: 8012 }).world.kitHD.pecas.ancoras[0]; }
  MAPS[id].build = hd.comKit((...a) => { const mundo = cru.MAPS[id].build(...a); if (esconde && mutante !== 'corpo-escondido') some(mundo.root); if (furo) fura(mundo.root, furo); return mundo; });
  const jogo = bootGame(id, { textures: texturas, ctf: true, seed: 8012 }), { kitHD: kit, root } = jogo.world, { pecas, fita } = kit.pecas;
  if (mutante === 'corpo-escondido' && esconde) some(root);
  const todas = pecas.userData.pecas, sobe = (malha, h) => { const q = malha.geometry.attributes.position; for (let k = 0; k < q.count; k++) q.setY(k, q.getY(k) + h); };
  if (mutante === 'peca-solta' || mutante === 'apoio-mentiroso') sobe(pecas, 0.5); if (mutante === 'peca-solta') for (const q of todas) for (const a of q.apoios) a[1] += 0.5;
  if (mutante === 'fio-solto') fita.userData.pontas[0][0][1] += 0.5; if (mutante === 'sem-peca') todas.length = 3;
  const p = pontosDe(kit.pecas);
  cobra(p.pecas.length >= 60 && p.fios.length >= 40 && pecas.userData.pecas.every((q) => q.apoios.length), `A4 ${rotulo}: ${p.pecas.length} apoios e ${p.fios.length} pontas de fio`);
  if (!esconde) cobra(!kit.pecas.semAncora.length, `A6 ${rotulo}: ${kit.pecas.semAncora.length} âncoras sem apoio: ${kit.pecas.semAncora.join(', ')}`);
  if (esconde) cobra(escondidas > 4, `A3 ${rotulo}: só ${escondidas} caixas escondidas, a cláusula não mediu nada`);
  const frase = (l) => `${l.length} soltos, ex.: ${[...new Set(l.map((q) => q.peca))].join(', ')} em ${l[0].map((v) => v.toFixed(2)).join(' ')}`, ap = semApoio(THREE, [root], p.pecas, { ignora: (m) => m.userData.kfEnfeite }), fi = semApoio(THREE, [root], p.fios, { ignora: (m) => m === fita });
  cobra(!ap.length, `A1 ${rotulo}: ${ap.length && frase(ap)}`); cobra(!fi.length, `A2 ${rotulo}: ${fi.length && frase(fi)}`);
  const lg = longeDaPeca(THREE, pecas, p.pecas); cobra(!lg.length, `A5 ${rotulo}: ${lg.length && frase(lg)}`);
  if (!esconde) {
    const S = sondaDe(root), alvo = [], raio = new THREE.Raycaster(); let dif = 0, bateu = 0;
    /* Mapa que mudou depois da sonda: metade das malhas anda 3 m. */
    if (mutante === 'sonda-velha') { let k = 0; root.traverse((o) => { if (o.isMesh && k++ % 2) o.position.y += 3; }); root.updateMatrixWorld(true); }
    root.traverseVisible((m) => { if (m.isMesh && !m.isSkinnedMesh && [m.material].flat()[0].visible && !m.userData.kfEnfeite) alvo.push(m); });
    const prova = (de, rumo, longe) => { const d = new THREE.Vector3(...rumo).normalize(); raio.set(new THREE.Vector3(...de), d); raio.far = longe; const h = raio.intersectObjects(alvo, false)[0], s = S.bate(de, rumo, longe); bateu += !!h; dif += !h !== !s || !!h && h.point.distanceTo(new THREE.Vector3(...s)) > 1e-4; };
    p.pecas.forEach(([x, y, z], k) => { if (k % 3) return; prova([x, y + 0.35, z], [0, -1, 0], 0.7); prova([x + 0.3, y, z + 0.2], [-0.8, 0.1, -0.6], 4); });
    cobra(!dif && bateu > 100, `A7 ${rotulo}: ${dif} raios com resposta diferente, ${bateu} acertos`);
  }
  conta.push(`${rotulo} ${pecas.userData.pecas.length} peças, ${p.pecas.length} apoios, ${p.fios.length} pontas, ${kit.pecas.cortados} fios cortados por parede`);
}
for (const [id, traz] of Object.entries(cru.VESTIDOS).filter(([m]) => !arg('mapa') || m === arg('mapa'))) { await cru.carregaMapa(id); const hd = await traz(); if (mutante !== 'corpo-escondido') confere(id, hd, id); if (!mutante || mutante === 'corpo-escondido') confere(id, hd, `${id} com caixas escondidas`, { esconde: 3 }); }

if (mutante) { const dente = erros.find((e) => e.startsWith(MORDE[mutante])); if (!dente) { console.error(`KIT-APOIO: o mutante ${mutante} passou pela ${MORDE[mutante]}`); process.exit(1); } console.log(`KIT-APOIO: mutante ${mutante} mordido: ${dente}`); process.exit(0); }
if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log(`KIT-APOIO PASS: ${conta.join('; ')}`); process.exit(0);
