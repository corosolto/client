/* lisboa-check.mjs: o Rossio liga os dois times, segura a visada e só tem parede onde há desenho?
 *
 *   L1 rotas      cada vaga tem nó próprio e chega a todas as bandeiras e à outra base por toda rota de ponta a ponta
 *   L2 nascer     nenhuma vaga vê vaga do outro time
 *   L3 visada     quantas linhas de tiro livres passam de 120 m entre pontos andáveis, e a maior delas
 *   L4 equilíbrio a soma dos caminhos até as bandeiras não favorece um lado
 *   L5 armas      quantidade e variedade não abaixo da praca_poderes, com arma em toda rota
 *   L6 honesto    colisor que alcança o corpo tem malha desenhada na face dele
 *   L7 chão       onde o corpo cabe, a altura do chão é a do piso desenhado
 *   L8 escadas    o corpo do jogo sobe e desce as escadinhas dos dois lados e o teatro
 *   L9 anel       o corpo cabe no mastro e em quase todo o anel de captura, no mesmo nível
 *   L10 nomes     os nomes das bandeiras cabem na faixa do Captura no celular
 *   L11 peso      chamadas de desenho e triângulos do mapa vestido, com os GLBs de verdade
 *   L12 acervo    toda textura e modelo citado existe, e a FONTE.md credita a base e as peças
 *   L14 buraco    de onde o corpo cabe, o olhar reto para no desenho assim que encosta no corpo de um prédio
 *   L13 calçada   a onda entra no shader do Three da casa, com passo e faixa medidos no Rossio
 *
 * L3: 120 m é a linha longa de brasilia-hd-check.mjs (C11). O teto é o meio entre as 14.658 do Rossio sem tapume
 * nem biombo (maior: 161 m) e as 2.933 de agora (148 m); 155 m é o meio das duas maiores.
 * L4: 5% é a tolerância de C3 na mesma régua. L9 (80%) e L10 (24 letras) são as de C16 e C18.
 * L11: praca_poderes_hd vestida, medida em mapview com as peças: 177 malhas e 768.535 triângulos. O teto de
 * triângulos aqui são dois terços disso, porque o Rossio é fechado e quase tudo entra no quadro.
 * A conta é a do pior nó: toda peça a menos de alcanceDe + FOLGA (map_lisboa_perto.js) entra na versão densa.
 * L13: 2,46 m e 0,60 m saem de layout.json do lisboa-walk (public/models/lisboa/FONTE.md).
 *
 *   node tools/eval/lisboa-check.mjs [--mutante=<nome>]   o mutante sai 0 se a cláusula acendeu */
import { existsSync, readFileSync } from 'node:fs';
import { THREE, MAPS, initTextures, bootGame } from './harness.mjs';
/* Depois do harness: é ele que ensina o Node a achar o Three da casa. */
const [{ NASCIMENTOS, ESCADAS, PECAS, PREDIOS }, { materialCalcada }, { ARQUIVOS, MATERIAIS, contaPeca }, { alcanceDe, FOLGA }] = await Promise.all(['lugares', 'rua', 'pecas', 'perto'].map((n) => import(`../../public/js/map_lisboa_${n}.js`)));

const ID = 'lisboa_rossio', REFERENCIA = 'praca_poderes', RAIZ = new URL('../../', import.meta.url);
const LONGA = 120, LONGAS_MAX = 8800, VISADA_MAX = 155, DESEQUILIBRIO_MAX = 0.05, ANEL_LIVRE = 0.8, LETRAS_MAX = 24, ESPELHO = 0.2, OLHO = 1.62, DT = 1 / 60;
const TETO_CHAMADAS = 177, TETO_TRIANGULOS = 512000;
const MUTANTES = {
  'nascer-preso': 'L1', 'arco-fechado': 'L1', 'nascer-exposto': 'L2', 'visada-aberta': 'L3', 'bandeira-puxada': 'L4', 'menos-armas': 'L5', 'pegada-gorda': 'L6',
  'chao-afundado': 'L7', 'degrau-alto': 'L8', 'bandeira-no-quiosque': 'L9', 'nomes-compridos': 'L10', 'peca-pesada': 'L11', 'tudo-denso': 'L11', 'credito-apagado': 'L12', 'modelo-perdido': 'L12', 'material-novo': 'L12', 'three-trocado': 'L13', 'onda-esticada': 'L13', 'parede-furada': 'L14',
};
const MUTANTE = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice(10);
if (MUTANTE && !MUTANTES[MUTANTE]) { console.error(`mutante desconhecido: ${MUTANTE}`); process.exit(2); }
const vermelhas = new Set();
/* Cada mutante só roda a regra que ataca: as varreduras de L3, L6, L7 e L14 custam quase todo o tempo. */
const mede = (...ids) => !MUTANTE || ids.includes(MUTANTES[MUTANTE]);
const cobra = (id, ok, texto) => { if (!mede(id)) return; if (!ok) vermelhas.add(id); if (!ok || !MUTANTE) console.log(`${ok ? '✓' : '✗'} ${id} ${texto}`); };
const mutou = (n, oque) => { if (!n) { console.error(`MUTANTE NÃO APLICOU: ${MUTANTE} (${oque})`); process.exit(2); } };

if (MUTANTE === 'nascer-preso') Object.assign(NASCIMENTOS.E[0], { x: 0, z: -27 });
const textures = initTextures(), g = bootGame(ID, { textures, ctf: true, seed: 24122, bots: 4 }), W = g.world, { nodes, adj } = W.waypoints;
W.root.updateMatrixWorld(true);
const malhas = []; W.root.traverse((o) => { if (o.isMesh) malhas.push(o); });

const cortaNos = (dentro) => { let n = 0; adj.forEach((l, i) => { const fica = l.filter((j) => !dentro(nodes[i]) && !dentro(nodes[j])); n += l.length - fica.length; adj[i] = fica; }); return n; };
if (MUTANTE === 'arco-fechado') mutou(cortaNos((n) => Math.abs(n.x) < 2.5 && n.z > 56 && n.z < 68), 'passagem do arco');
if (MUTANTE === 'nascer-exposto') { mutou(W.occluders.length, 'oclusores'); W.occluders = []; }
if (MUTANTE === 'visada-aberta') { const antes = W.occluders.length; W.occluders = W.occluders.filter((o) => !/peca|azulejo|esmalte/.test(o.name)); mutou(antes - W.occluders.length, 'peças que cortam visada'); }
if (MUTANTE === 'bandeira-puxada') { const p = W.ctfPoints.find((q) => q.id === 'MID'); mutou(p, 'MID'); p.z -= 38; p.x = 9; }
if (MUTANTE === 'pegada-gorda') { const c = W.colliders.filter((k) => k.dono === 'poste'); mutou(c.length, 'postes'); for (const k of c) { k.minX -= 0.6; k.maxX += 0.6; } }
if (MUTANTE === 'chao-afundado') { const gh = W.groundHeightAt, y0 = gh(26, 30); mutou(y0 < 1, 'passeio leste'); W.groundHeightAt = (x, z) => gh(x, z) - (x > 22 && x < 28 && z > 24 && z < 38 ? 0.3 : 0); }
if (MUTANTE === 'degrau-alto') { const gh = W.groundHeightAt; mutou(gh(-38, -11) > 1, 'escadinhas do Carmo'); W.groundHeightAt = (x, z) => (x < -38 && x > -39 && z > -14 && z < -8 ? gh(x, z) + 0.9 : gh(x, z)); }
if (MUTANTE === 'bandeira-no-quiosque') { const p = g.ctfPts.find((q) => q.id === 'MID'); mutou(p, 'MID'); Object.assign(p, { x: 11, z: 13 }); }
if (MUTANTE === 'nomes-compridos') { const p = g.ctfPts.find((q) => q.id === 'E'); mutou(p, 'E'); p.label = 'ESCADINHAS DO CARMO'; }

/* ---------- L1 e L4 ---------- */
const comprimento = (cam) => cam.slice(1).reduce((s, i, k) => s + Math.hypot(nodes[i].x - nodes[cam[k]].x, nodes[i].z - nodes[cam[k]].z), 0), perto = (x, z) => W.nearestWaypoint(x, z, W.groundHeightAt(x, z));
function percorre(pontos) {
  const cam = [perto(...pontos[0])];
  for (const p of pontos.slice(1)) {
    const alvo = perto(...p), trecho = W.findPath(cam.at(-1), alvo);
    if (trecho.at(-1) !== alvo || trecho.some((n, k) => k && !adj[trecho[k - 1]].includes(n)) || Math.hypot(nodes[alvo].x - p[0], nodes[alvo].z - p[1]) > 3) return null;
    cam.push(...trecho.slice(1));
  }
  return cam;
}
const bases = W.spawns, falhas = [], de = (p) => [p.x, p.z], INTEIRAS = ['oeste', 'centro', 'leste'];
const noTracado = (i, plano) => plano.slice(1).some(([bx, bz], k) => { const [ax, az] = plano[k], t = Math.max(0, Math.min(1, ((nodes[i].x - ax) * (bx - ax) + (nodes[i].z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1))); return Math.hypot(nodes[i].x - ax - t * (bx - ax), nodes[i].z - az - t * (bz - az)) <= 6; });
for (const time of ['E', 'B']) for (const vaga of bases[time]) {
  if (!nodes.some((n) => n.x === vaga.x && n.z === vaga.z)) falhas.push(`${time}(${vaga.x}): sem nó próprio`);
  for (const p of W.ctfPoints) if (!percorre([de(vaga), de(p)])) falhas.push(`${time}(${vaga.x}) até ${p.label}`);
}
for (const [rota, plano] of Object.entries(W.rotas)) { const cam = percorre(plano); if (!cam || !cam.every((i) => noTracado(i, plano))) falhas.push(`rota ${rota} interrompida`); else if (!MUTANTE) console.log(`     rota ${rota}: ${comprimento(cam).toFixed(0)} m`); }
cobra('L1', !falhas.length, `${nodes.length} nós, ${W.ctfPoints.length} bandeiras, ${Object.keys(W.rotas).length} rotas; ${falhas.length} falhas${falhas.slice(0, 8).map((f) => `\n     ${f}`).join('')}`);
const custo = (time, p) => { const l = bases[time].map((v) => comprimento(percorre([de(v), de(p)]) || [0])); return l.reduce((a, b) => a + b, 0) / l.length; };
const custos = W.ctfPoints.map((p) => [p.label, custo('E', p), custo('B', p)]), somaE = custos.reduce((s, c) => s + c[1], 0), somaB = custos.reduce((s, c) => s + c[2], 0), torto = Math.abs(somaE - somaB) / Math.max(somaE, somaB);
cobra('L4', torto <= DESEQUILIBRIO_MAX, `norte ${somaE.toFixed(0)} m, sul ${somaB.toFixed(0)} m nas cinco bandeiras (${(torto * 100).toFixed(1)}%): ${custos.map(([l, a, b]) => `${l} ${a.toFixed(0)}/${b.toFixed(0)}`).join(', ')}`);

/* ---------- L2 e L3 ---------- */
const A = new THREE.Vector3(), B = new THREE.Vector3(), raio = new THREE.Raycaster();
const livre = (a, ya, b, yb) => { A.set(a.x, ya, a.z); B.set(b.x, yb, b.z); const d = A.distanceTo(B); raio.set(A, B.sub(A).normalize()); raio.near = 0; raio.far = d; return !g._raioBloqueado(raio); };
let veem = 0;
for (const a of bases.E) for (const b of bases.B) for (const h of [0.3, 1.1, OLHO]) { const ya = W.groundHeightAt(a.x, a.z), yb = W.groundHeightAt(b.x, b.z); if (livre(a, ya + OLHO, b, yb + h) || livre(b, yb + OLHO, a, ya + h)) veem++; }
cobra('L2', !veem, `${bases.E.length * bases.B.length} pares de vagas em 3 alturas: ${veem} com visada`);
const andavel = [], sonda = new THREE.Vector3(), cabe = (x, z) => { const y = W.groundHeightAt(x, z); sonda.set(x, y, z); g._collide(sonda, 0.38); return Math.hypot(sonda.x - x, sonda.z - z) < 1e-3 ? y : null; };
if (mede('L3', 'L7', 'L14')) for (let x = W.bounds.minX + 0.5; x < W.bounds.maxX; x += 1.5) for (let z = W.bounds.minZ + 0.5; z < W.bounds.maxZ; z += 1.5) { const y = cabe(x, z); if (y === null) continue; const n = nodes[W.nearestWaypoint(x, z, y)]; if (Math.hypot(n.x - x, n.z - z) < 3.2 && Math.abs(n.y - y) < 0.5) andavel.push({ x, y, z }); }
const longas = []; if (mede('L3')) for (let i = 0; i < andavel.length; i++) for (let j = i + 1; j < andavel.length; j++) { const a = andavel[i], b = andavel[j], d = Math.hypot(a.x - b.x, a.z - b.z); if (d > LONGA && livre(a, a.y + OLHO, b, b.y + OLHO)) longas.push([d, a, b]); }
const maior = longas.reduce((m, l) => (l[0] > m[0] ? l : m), [0]);
cobra('L3', longas.length > 0 && longas.length <= LONGAS_MAX && maior[0] <= VISADA_MAX, `${longas.length} linhas livres acima de ${LONGA} m (teto ${LONGAS_MAX})${longas.length ? `, a maior de ${maior[0].toFixed(0)} m, de (${maior[1].x.toFixed(0)}, ${maior[1].z.toFixed(0)}) a (${maior[2].x.toFixed(0)}, ${maior[2].z.toFixed(0)}) (teto ${VISADA_MAX})` : ''}, em ${andavel.length} pontos a cada 1,5 m`);

/* ---------- L5 ---------- */
const arsenal = (jogo, id) => [...(MAPS[id].build(new THREE.Scene(), textures).pickups || []), ...(jogo.drops || [])].map((p) => p.weapon), referencia = arsenal(bootGame(REFERENCIA, { textures, ctf: true, seed: 24122, bots: 4 }), REFERENCIA);
let minhas = arsenal(g, ID); if (MUTANTE === 'menos-armas') { mutou(minhas.length, 'armas'); minhas = minhas.slice(0, referencia.length - 1); }
const semTipo = [...new Set(referencia)].filter((k) => !minhas.includes(k)), soltas = MAPS[ID].build(new THREE.Scene(), textures).pickups, porRota = Object.fromEntries(INTEIRAS.map((r) => [r, soltas.filter((p) => p.rota === r).length]));
cobra('L5', minhas.length >= referencia.length && !semTipo.length && Object.values(porRota).every((n) => n >= 6), `${minhas.length} armas (${REFERENCIA}: ${referencia.length})${semTipo.length ? `, faltam ${semTipo}` : ''}, por rota ${JSON.stringify(porRota)}`);
const presas = soltas.filter((p) => cabe(p.x, p.z) === null); cobra('L5', !presas.length, `${presas.length} armas dentro de colisor${presas.map((p) => ` ${p.weapon}(${p.x}, ${p.z})`).join('')}`);

/* ---------- L6 e L7 ---------- */
const fantasmas = [], solidas = malhas.filter((m) => !m.userData.nonSolidSurface || /esplanada|poste/.test(m.name)); let faces = 0;
if (mede('L6')) for (const c of W.colliders) {
  const cx = c.cx ?? (c.minX + c.maxX) / 2, cz = c.cz ?? (c.minZ + c.maxZ) / 2, hx = c.hx ?? (c.maxX - c.minX) / 2, hz = c.hz ?? (c.maxZ - c.minZ) / 2, cos = c.cos ?? 1, sin = c.sin ?? 0, mundo = (a, b) => [cx + a * cos + b * sin, cz - a * sin + b * cos];
  let vazias = 0, olhadas = 0;
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const t of [-0.7, 0, 0.7]) {
    const lx = nx ? nx * hx : t * hx, lz = nz ? nz * hz : t * hz, [px, pz] = mundo(lx, lz), [ox, oz] = mundo(lx + nx * 0.4, lz + nz * 0.4);
    if (cabe(ox, oz) === null) continue;
    const chao = W.groundHeightAt(ox, oz), y0 = Math.max(c.minY, chao + 0.3), y1 = Math.min(c.maxY, chao + 1.5); if (y1 - y0 < 0.05) continue;
    olhadas++; let achou = false;
    for (const f of [0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92]) { raio.set(A.set(ox, y0 + (y1 - y0) * f, oz), B.set(px - ox, 0, pz - oz).normalize()); raio.near = 0; raio.far = 0.8; if (raio.intersectObjects(solidas, false).length) { achou = true; break; } }
    if (!achou) vazias++;
  }
  faces += olhadas; if (olhadas && vazias / olhadas > 0.34) fantasmas.push(`${c.dono} (${cx.toFixed(1)}, ${cz.toFixed(1)}) de ${(2 * hx).toFixed(1)} x ${(2 * hz).toFixed(1)}: ${vazias} de ${olhadas}`);
}
cobra('L6', faces > 300 && !fantasmas.length, `${W.colliders.length} colisores, ${faces} faces olhadas; ${fantasmas.length} sem desenho${fantasmas.slice(0, 8).map((f) => `\n     ${f}`).join('')}`);
const tortos = []; let pisados = 0; const piso = malhas.filter((m) => /-chao-|norte-lioz/.test(m.name));
if (mede('L7')) for (const { x, z } of andavel) { const y = W.groundHeightAt(x, z); raio.set(A.set(x, y + 0.6, z), B.set(0, -1, 0)); raio.near = 0; raio.far = 6; const d = raio.intersectObjects(piso, false)[0]?.point.y ?? NaN; pisados++; if (!(Math.abs(d - y) <= ESPELHO)) tortos.push(`(${x.toFixed(1)}, ${z.toFixed(1)}): chão ${y.toFixed(2)}, desenho ${d.toFixed(2)}`); }
cobra('L7', pisados > 3000 && !tortos.length, `${pisados} pontos onde o corpo cabe; ${tortos.length} fora do desenho${tortos.slice(0, 6).map((e) => `\n     ${e}`).join('')}`);

/* ---------- L14 ---------- */
const muros = W.colliders.filter((c) => !c.ry && (/^(teatro|arco)$/.test(c.dono) || PREDIOS.some((e) => e.id === c.dono)));
const encosta = (o, d, y) => { let perto = Infinity; for (const c of muros) { if (y < c.minY || y > c.maxY) continue; let a = 0, b = 200; for (const [p, v, m0, m1] of [[o.x, d.x, c.minX, c.maxX], [o.z, d.z, c.minZ, c.maxZ]]) { if (Math.abs(v) < 1e-9) { if (p < m0 || p > m1) b = -1; continue; } const t0 = (m0 - p) / v, t1 = (m1 - p) / v; a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1)); } if (b >= a) perto = Math.min(perto, a); } return perto; };
const furos = [], paredes = malhas.filter((m) => (MUTANTE === 'parede-furada' ? !/norte-rustico/.test(m.name) : true)); let olhares = 0;
if (mede('L14')) for (let i = 0; i < andavel.length; i += 9) for (let k = 0; k < 24; k++) for (const alto of [0.35, OLHO]) {
  const { x, y, z } = andavel[i], a = (k + (i % 7) / 7 + 0.037) / 24 * Math.PI * 2; olhares++; raio.set(A.set(x, y + alto, z), B.set(Math.cos(a), 0, Math.sin(a))); raio.near = 0; raio.far = 200;
  const h = raio.intersectObjects(paredes, false).find((q) => !/colina|elevador/.test(q.object.name)); const parede = encosta(A, B, y + alto); if (!h || h.distance > parede + 0.7) furos.push(`de (${x.toFixed(0)}, ${(y + alto).toFixed(1)}, ${z.toFixed(0)}) rumo ${(a * 180 / Math.PI).toFixed(0)}`);
}
cobra('L14', olhares > 20000 && !furos.length, `${olhares} olhares; ${furos.length} escapam do mapa${furos.slice(0, 6).map((f) => `\n     ${f}`).join('')}`);

/* ---------- L8 ---------- */
const corpo = g.player;
function anda(pontos) {
  const [x0, z0] = pontos[0], alturas = [];
  corpo.pos.set(x0, W.groundHeightAt(x0, z0), z0); corpo.vel.set(0, 0, 0);
  Object.assign(corpo, { alive: true, grounded: true, mantle: null, yaw: 0, pitch: 0, crouchF: 0, scoped: false, weapon: 'knife', _spaceHeld: false, jumpBufferedUntil: 0, coyoteUntil: 0 });
  for (const [x, z] of pontos.slice(1)) {
    const limite = Math.ceil((Math.hypot(x - corpo.pos.x, z - corpo.pos.z) / 3 + 1) / DT); let t = 0;
    for (; t < limite && Math.hypot(x - corpo.pos.x, z - corpo.pos.z) > 0.25; t++) { const dx = x - corpo.pos.x, dz = z - corpo.pos.z, d = Math.hypot(dx, dz); g.time += DT; g._moveEntity(corpo, { ax: dx / d, az: dz / d, shift: false, jump: false }, DT); }
    if (t === limite) return `parou em ${corpo.pos.toArray().map((c) => c.toFixed(1)).join(' ')}`;
    alturas.push(corpo.pos.y);
  }
  return alturas;
}
for (const e of ESCADAS) {
  const emX = e.eixo === 'x', meio = emX ? (e.z0 + e.z1) / 2 + 1.2 : e.x1 > 0 ? 0 : (e.x0 + e.x1) / 2, [a, ya] = e.de, [b, yb] = e.ate, s = Math.sign(b - a), P = (v) => (emX ? [v, meio] : [meio, v]), r = anda([P(b + s * 0.8), P(a - s * 0.8), P(b + s * 0.8)]);
  cobra('L8', Array.isArray(r) && Math.abs(r[0] - ya) < 0.12 && Math.abs(r[1] - yb) < 0.12, `escada (${meio.toFixed(0)}, ${a} a ${b}): ${Array.isArray(r) ? `${r.map((c) => c.toFixed(2)).join(' e volta a ')} m` : r}`);
}

/* ---------- L9 e L10 ---------- */
for (const p of g.ctfPts) {
  const y = W.groundHeightAt(p.x, p.z), R = p.radius ?? p.r ?? 3.2; let livres = 0, total = 0;
  for (const f of [0.35, 0.7, 0.95]) for (let k = 0; k < 24; k++) { total++; const x = p.x + Math.cos(k / 24 * Math.PI * 2) * R * f, z = p.z + Math.sin(k / 24 * Math.PI * 2) * R * f, h = cabe(x, z); if (h !== null && Math.abs(h - y) < 0.3) livres++; }
  cobra('L9', cabe(p.x + 0.6, p.z) !== null && livres / total >= ANEL_LIVRE, `${p.label}: ${(livres / total * 100).toFixed(0)}% do anel de ${R} m livre`);
}
const letras = g.ctfPts.reduce((s, p) => s + p.label.length, 0); cobra('L10', letras <= LETRAS_MAX, `${letras} letras nos ${g.ctfPts.length} nomes (teto ${LETRAS_MAX})`);

/* ---------- L11 e L12 ---------- */
const lerGlb = (arquivo) => { const b = readFileSync(new URL(`public/${arquivo}`, RAIZ)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)); return j.meshes.flatMap((m) => m.primitives).map((p) => j.accessors[p.indices ?? p.attributes.POSITION].count / 3); };
const faltam = ARQUIVOS.filter((a) => !existsSync(new URL(`public/${a}`, RAIZ))); if (MUTANTE === 'modelo-perdido') faltam.push('models/lisboa/mutante.glb');
let chamadas = malhas.filter((m) => !/^$/.test(m.name) && m.name.startsWith('lisboa-') && !m.name.startsWith('lisboa-peca')).length, tri = malhas.filter((m) => m.name.startsWith('lisboa-') && !m.name.startsWith('lisboa-peca')).reduce((s, m) => s + m.geometry.attributes.position.count / 3, 0);
const pesoGlb = (arquivo) => (existsSync(new URL(`public/${arquivo}`, RAIZ)) ? lerGlb(arquivo) : [0]), pecas = contaPeca().map((c) => { const leve = pesoGlb(c.arquivo), densa = c.densa && pesoGlb(c.densa); return { ...c, malhas: leve.length, leve: leve.reduce((a, b) => a + b, 0), a_mais: densa ? densa.reduce((a, b) => a + b, 0) - leve.reduce((a, b) => a + b, 0) : 0, densas: densa ? densa.length : 0 }; });
for (const c of pecas) { chamadas += c.malhas * (c.junto ? 1 : c.postos.length) + c.densas; tri += c.leve * c.postos.length; }
/* Pior lugar do mapa: de cada nó, as peças ao alcance da troca contam na versão densa. */
const alcance = (id) => (MUTANTE === 'tudo-denso' ? 1e3 : alcanceDe(id) + FOLGA); let pior = [0, 0, 0]; for (const n of nodes) { let mais = 0; for (const c of pecas) for (const q of c.postos) if (Math.hypot(q.x - n.x, q.z - n.z) < alcance(c.id)) mais += c.a_mais; if (mais > pior[0]) pior = [mais, n.x, n.z]; } tri += pior[0];
if (MUTANTE === 'peca-pesada') { mutou(PECAS.length, 'peças'); tri += PECAS.length * 6000; }
if (!MUTANTE) { const soma = {}; for (const m of malhas) if (m.name.startsWith('lisboa-') && !m.name.startsWith('lisboa-peca')) { const k = m.name.split('-').slice(1).join('-').replace(/^(oeste-alto|leste-alto|oeste|leste|norte|sul|centro|chao|fios|colina)-/, ''); soma[k] = (soma[k] || 0) + m.geometry.attributes.position.count / 3; } console.log('     desenho:', Object.entries(soma).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}k`).join(', ')); console.log('     peças leves:', pecas.map((c) => [c.id, c.postos.length, c.postos.length * c.leve]).sort((a, b) => b[2] - a[2]).slice(0, 12).map(([q, n, v]) => `${q}×${n} ${(v / 1000).toFixed(1)}k`).join(', ')); console.log(`     densas: ${(pior[0] / 1000).toFixed(1)}k a mais no pior lugar (${pior[1].toFixed(0)}, ${pior[2].toFixed(0)})`); }
cobra('L11', chamadas <= TETO_CHAMADAS && tri <= TETO_TRIANGULOS, `${chamadas} malhas (teto ${TETO_CHAMADAS}), ${Math.round(tri)} triângulos (teto ${TETO_TRIANGULOS})`);
const arqFonte = new URL('public/models/lisboa/FONTE.md', RAIZ); let fonte = existsSync(arqFonte) ? readFileSync(arqFonte, 'utf8') : '';
if (MUTANTE === 'credito-apagado') { mutou(fonte.includes('ricardosilva1998'), 'crédito'); fonte = fonte.replaceAll('ricardosilva1998', ''); }
const semCredito = [...['ricardosilva1998', 'Apache-2.0', 'OpenStreetMap', 'Higgsfield'], ...ARQUIVOS.filter((a) => a.startsWith('models/lisboa/')).map((a) => a.split('/').pop().replace(/\.(cor|normal)\.webp$|\.glb$/, ''))].filter((c) => !fonte.includes(c));
/* A árvore vem de outro mapa e só guarda o nome do material: nome que a ficha daqui não tem derruba a partida no navegador. */
const conhece = new Set(MATERIAIS), emprestados = [...new Set(ARQUIVOS.filter((a) => a.endsWith('.glb') && !a.startsWith('models/lisboa/') && existsSync(new URL(`public/${a}`, RAIZ))).flatMap((a) => { const b = readFileSync(new URL(`public/${a}`, RAIZ)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).materials.map((m) => m.name); }))];
if (MUTANTE === 'material-novo') { mutou(emprestados.length, 'materiais'); conhece.delete(emprestados[0]); }
const semFicha = emprestados.filter((n) => !conhece.has(n));
cobra('L12', !faltam.length && !semCredito.length && emprestados.length > 1 && !semFicha.length, `${ARQUIVOS.length} arquivos citados, ${faltam.length} ausentes${faltam.map((f) => ` ${f}`).join('')}; ${semCredito.length} sem procedência${semCredito.map((f) => ` ${f}`).join('')}; ${emprestados.length} materiais emprestados, ${semFicha.length} sem ficha${semFicha.map((f) => ` ${f}`).join('')}`);

/* ---------- L13 ---------- */
const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
if (MUTANTE === 'three-trocado') { mutou(s.fragmentShader.includes('#include <color_fragment>'), 'color_fragment'); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <cor_fragment>'); }
materialCalcada(new THREE.MeshStandardMaterial(), null).onBeforeCompile(s); if (MUTANTE === 'onda-esticada') s.fragmentShader = s.fragmentShader.replace('P = 2.46', 'P = 4.10');
const [P, F] = [s.fragmentShader.match(/P = ([\d.]+)/), s.fragmentShader.match(/B = ([\d.]+)/)].map((m) => Number(m?.[1]));
cobra('L13', s.fragmentShader.includes('onda(pc)') && s.vertexShader.includes('vChao = ') && Math.abs(P - 2.46) < 0.02 && Math.abs(F - 0.6) < 0.02 && !!s.uniforms.uPreta, `onda no shader com passo ${P} m e faixa ${F} m`);

if (!MUTANTE) { console.log(vermelhas.size ? `REPROVADO: ${[...vermelhas].join(', ')}` : 'APROVADO'); process.exit(vermelhas.size ? 1 : 0); }
const mordeu = vermelhas.has(MUTANTES[MUTANTE]); console.log(mordeu ? `mutante ${MUTANTE}: ${MUTANTES[MUTANTE]} acendeu` : `MUTANTE CEGO: ${MUTANTE} não acendeu ${MUTANTES[MUTANTE]}`); process.exit(mordeu ? 0 : 1);
