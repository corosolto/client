/* invasao-morro-check.mjs: a Invasão do Morro cumpre a ficha (docs/maps/invasao-do-morro.md)?
 *
 *   M1 malha      cada vaga tem nó próprio, chega às cinco bandeiras e à outra base, as três rotas fecham, e aresta não troca de piso
 *   M2 nascer     nenhuma vaga vê vaga do outro time, em três alturas
 *   M3 visada     nenhuma linha de tiro livre passa de 85 m entre pontos andáveis
 *   M4 tempo      Escadaria de 23 a 27 s, as outras de 32 a 37 s, e a polícia chega à QUADRA de 1 a 3 s antes do morro
 *   M5 armas      quantidade e variedade não abaixo da praca_poderes, com seis ou mais por rota e nenhuma presa
 *   M6 honesto    colisor que alcança o corpo tem desenho na face dele
 *   M7 chão       a altura em que se pisa é a do piso desenhado; degrau até 0,30 m, rampa até 33°, escada até 35,9°
 *   M8 corpo      o corpo do jogo anda as três rotas nos dois sentidos sem pular
 *   M9 anel       o corpo cabe no mastro e em 80% do anel de captura
 *   M10 nomes     os nomes das bandeiras cabem na faixa do Captura no celular
 *   M11 peso      malhas e triângulos do mapa inteiro
 *   M12 volta     de todo lugar onde se chega andando, pulando, subindo beirada ou caindo dá para voltar à base
 *   M13 exposição quanto do mapa, a 25 m ou mais, vê a zona de nascer de cada time
 *   M14 oficina   o mapa segue parado, fora da lista que o jogador vê
 *   M15 rotas     de cada base, o caminho dos robôs até a outra usa as três subidas
 *   M16 olhar     quem nasce olha para uma subida, com 8 m de caminho livre na frente
 *   M17 número    nenhuma malha leva número quebrado para a placa: um só deixa a tela preta
 *   M18 apoio     fio, varal, antena e peça de parede encostam em malha visível a até 8 cm, medido por lib/kit-apoio.mjs
 *   M19 livre     sobre piso, peça miúda passa a 2,3 m ou sai no máximo 30 cm da parede; fio passa a 2,4 m e não corta parede
 *
 * M3, M4 e o degrau e a rampa de M7 são a régua da ficha aprovada em 25/12/2026. M4 mede como a planta foi medida: corpo de
 * 0,38 m, 5,35 m/s, malha de 0,4 m e corda esticada (lib/malha-fina.mjs), do meio de uma base ao meio da outra.
 * Escada em M7: 35,9° é a do Escadão (map_escadao.js), que está no jogo; aqui são 34,7°. M9 e M10 são L9 e L10 de lisboa-check.mjs.
 * M11: o teto é o dobro do medido em 25/12/2026 (19 malhas, 44 mil triângulos) e fica abaixo de um décimo do teto de Lisboa.
 * M12: pulo de 1,1 m, o que GRAV e JUMP de movimento.js dão. M13: a planta mediu 8,8% e 3,3%; o teto é 10% para os dois.
 *
 *   node tools/eval/invasao-morro-check.mjs [--mutante=<nome>]   o mutante sai 0 se a cláusula acendeu */
import { THREE, MAPS, initTextures, bootGame } from './harness.mjs';
import { malhaFina } from './lib/malha-fina.mjs';
import { longeDaPeca, pontosDe, semApoio } from './lib/kit-apoio.mjs';
const [{ LIMITES, ESCADAS, RUA, noTerreno, naPlanta }, { BANDEIRAS, NASCIMENTOS, TRILHAS }, { MAPAS_PARADOS, MAP_IDS_JOGAVEIS }, { navegacao }] = await Promise.all(['map_invasao_morro_planta', 'map_invasao_morro_jogo', 'maps', 'map_navegacao'].map((n) => import(`../../public/js/${n}.js`)));

const ID = 'invasao_morro', REFERENCIA = 'praca_poderes', OLHO = 1.62, VELOCIDADE = 5.35, DT = 1 / 60;
const VISADA_MAX = 85, TEMPO = { escadaria: [23, 27], rua: [32, 37], becos: [32, 37] }, VANTAGEM = [1, 3], ANEL_LIVRE = 0.8, LETRAS_MAX = 24, DEGRAU_MAX = 0.3, RAMPA_MAX = 33, ESCADA_MAX = 35.9, DESENHO_MAX = 0.12, LIVRE_MIN = 8, TETO_MALHAS = 36, TETO_TRIANGULOS = 88000, PULO = 1.1, EXPOSTO_MAX = 0.1, SUBIDA_MIN = 0.1, PECAS_MIN = 40, PONTAS_MIN = 120, PECA_LIVRE = 2.3, FIO_LIVRE = 2.4, SAI_MAX = 0.3;
const MUTANTES = {
  'nascer-preso': 'M1', 'aresta-entre-pisos': 'M1', 'beco-fechado': 'M1', 'nascer-exposto': 'M2', 'visada-aberta': 'M3', 'bases-perto': 'M4', 'bandeira-puxada': 'M4', 'menos-armas': 'M5', 'pegada-gorda': 'M6', 'parede-sumida': 'M6',
  'chao-afundado': 'M7', 'degrau-alto': 'M7', 'muro-na-escada': 'M8', 'bandeira-no-muro': 'M9', 'nomes-compridos': 'M10', 'malha-pesada': 'M11', 'fosso': 'M12', 'braco-no-telhado': 'M12', 'sem-tapume': 'M13', 'solto-no-jogo': 'M14', 'so-o-mais-curto': 'M15', 'nascer-virado': 'M16', 'cor-quebrada': 'M17', 'peca-solta': 'M18', 'roupa-baixa': 'M19', 'fio-na-parede': 'M19',
};
const MUTANTE = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice(10);
if (process.argv.includes('--mutantes')) { console.log(Object.keys(MUTANTES).join('\n')); process.exit(0); }
if (MUTANTE && !MUTANTES[MUTANTE]) { console.error(`mutante desconhecido: ${MUTANTE}`); process.exit(2); }
const vermelhas = new Set(), mede = (...ids) => !MUTANTE || ids.includes(MUTANTES[MUTANTE]);
const cobra = (id, ok, texto) => { if (!mede(id)) return; if (!ok) vermelhas.add(id); if (!ok || !MUTANTE) console.log(`${ok ? '✓' : '✗'} ${id} ${texto}`); };
const mutou = (n, oque) => { if (!n) { console.error(`MUTANTE NÃO APLICOU: ${MUTANTE} (${oque})`); process.exit(2); } };
const lista = (l, n = 6) => l.slice(0, n).map((q) => `\n     ${q}`).join('');

const textures = initTextures(), g = bootGame(ID, { textures, ctf: true, seed: 25122, bots: 4 }), W = g.world, { nodes, adj } = W.waypoints, P = (x, y) => { const [X, Z] = noTerreno(x, y); return { x: X, z: Z }; }, planta = (p) => naPlanta(p.x, p.z).map((v) => v.toFixed(1)).join(', ');
W.root.updateMatrixWorld(true);
const malhas = []; W.root.traverse((o) => { if (o.isMesh && o.name.startsWith('invasao-')) malhas.push(o); });

if (MUTANTE === 'nascer-preso') Object.assign(W.spawns.E[0], P(-17.6, -38.8));
if (MUTANTE === 'aresta-entre-pisos') { let n = 0; nodes.forEach((a, i) => nodes.forEach((b, j) => { if (Math.hypot(a.x - b.x, a.z - b.z) < 0.1 && b.y - a.y > 2) { adj[i].push(j); adj[j].push(i); n++; } })); mutou(n, 'pares de nó no mesmo ponto'); }
if (MUTANTE === 'beco-fechado') { let n = 0; adj.forEach((l, i) => { const [x, y] = naPlanta(nodes[i].x, nodes[i].z); if (x > 20.7 && x < 23.3 && y > 35.6 && y < 42) { n += l.length; for (const j of l) adj[j] = adj[j].filter((k) => k !== i); adj[i] = []; } }); mutou(n, 'beco de cima'); }
if (MUTANTE === 'nascer-exposto') { mutou(W.occluders.length, 'oclusores'); W.occluders = []; }
if (MUTANTE === 'visada-aberta') { const antes = W.occluders.length; W.occluders = W.occluders.filter((o) => !/quadra-solido/.test(o.name)); mutou(antes - W.occluders.length, 'casas do meio'); }
if (MUTANTE === 'bandeira-puxada') Object.assign(W.ctfPoints.find((p) => p.id === 'QUADRA'), P(-4, 14));
if (MUTANTE === 'pegada-gorda') { const c = W.colliders.filter((k) => k.dono === 'carro'); mutou(c.length, 'carros'); for (const k of c) { k.hz += 0.7; k.minX -= 0.7; k.maxX += 0.7; k.minZ -= 0.7; k.maxZ += 0.7; } }
if (MUTANTE === 'parede-sumida') { const m = malhas.find((k) => k.name === 'invasao-vista-solido'); mutou(m, 'casas da laje da vista'); malhas.splice(malhas.indexOf(m), 1); }
if (MUTANTE === 'chao-afundado') { const gh = W.groundHeightAt; W.groundHeightAt = (x, z, y) => { const [a, b] = naPlanta(x, z); return gh(x, z, y) - (a > 6 && a < 13 && b > -10 && b < 0 ? 0.3 : 0); }; }
if (MUTANTE === 'degrau-alto') { const gh = W.groundHeightAt, pe = W.pisosEm, sobe = (x, z) => { const [a, b] = naPlanta(x, z); return a > -4 && a < 0 && b > -39 && b < -36 ? 0.45 : 0; }; W.groundHeightAt = (x, z, y) => gh(x, z, y) + sobe(x, z); W.pisosEm = (x, z) => pe(x, z).map((v) => v + sobe(x, z)); }
if (MUTANTE === 'muro-na-escada') { const { x, z } = P(4, -15); W.colliders.push({ minX: x - 3, maxX: x + 3, minZ: z - 0.3, maxZ: z + 0.3, minY: 0, maxY: 9, dono: 'mutante' }); }
if (MUTANTE === 'bandeira-no-muro') Object.assign(g.ctfPts.find((p) => p.label === 'LAJE'), P(-17.6, 24.6));
if (MUTANTE === 'nomes-compridos') g.ctfPts.find((p) => p.label === 'LAJE').label = 'LAJE DA VISTA';
if (MUTANTE === 'fosso') { const pe = W.pisosEm, gh = W.groundHeightAt, cova = (x, z) => { const [a, b] = naPlanta(x, z); return a > -12 && a < -8 && b > -8 && b < -4; }; W.pisosEm = (x, z) => (cova(x, z) ? [6] : pe(x, z)); W.groundHeightAt = (x, z, y) => (cova(x, z) ? 6 : gh(x, z, y)); }

/* ---------- M1 ---------- */
const alturaDe = ([x, z, y]) => y ?? W.groundHeightAt(x, z), no = (p) => W.nearestWaypoint(p[0], p[1], alturaDe(p)), falhas = [];
function percorre(pontos) {
  const cam = [no(pontos[0])];
  for (const p of pontos.slice(1)) { const alvo = no(p), t = W.findPath(cam.at(-1), alvo); if (t.at(-1) !== alvo || t.some((n, k) => k && !adj[t[k - 1]].includes(n)) || Math.hypot(nodes[alvo].x - p[0], nodes[alvo].z - p[1]) > 1.5) return null; cam.push(...t.slice(1)); }
  return cam;
}
for (const time of ['E', 'B']) for (const v of W.spawns[time]) {
  if (!nodes.some((n) => Math.hypot(n.x - v.x, n.z - v.z) < 0.6)) falhas.push(`${time}(${planta(v)}) sem nó próprio`);
  for (const p of [...W.ctfPoints, W.spawns[time === 'E' ? 'B' : 'E'][0]]) if (!percorre([[v.x, v.z], [p.x, p.z]])) falhas.push(`${time}(${planta(v)}) não chega a ${p.label || 'base inimiga'}`);
}
for (const [id, r] of Object.entries(W.rotas)) if (!percorre(r) || !percorre([...r].reverse())) falhas.push(`rota ${id} interrompida`);
/* Aresta que troca de piso sem escada prende o robô embaixo do destino: foram 5.500 s parados sob a passarela em 48 partidas. */
let ruins = 0; adj.forEach((l, i) => l.forEach((j) => { if (Math.abs(nodes[i].y - nodes[j].y) > 0.75 * Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z) + 0.31) ruins++; }));
cobra('M1', !falhas.length && !ruins, `${nodes.length} nós; ${falhas.length} falhas de caminho, ${ruins} arestas entre pisos${lista(falhas)}`);

/* ---------- M2 ---------- */
const A = new THREE.Vector3(), B = new THREE.Vector3(), raio = new THREE.Raycaster();
const livre = (ax, ay, az, bx, by, bz) => { A.set(ax, ay, az); B.set(bx, by, bz); const d = A.distanceTo(B); raio.set(A, B.sub(A).normalize()); raio.near = 0; raio.far = d; return !g._raioBloqueado(raio); };
const pe = (p) => W.groundHeightAt(p.x, p.z); let veem = 0;
for (const a of W.spawns.E) for (const b of W.spawns.B) for (const h of [0.3, 1.1, OLHO]) if (livre(a.x, pe(a) + OLHO, a.z, b.x, pe(b) + h, b.z) || livre(b.x, pe(b) + OLHO, b.z, a.x, pe(a) + h, a.z)) veem++;
cobra('M2', !veem, `16 pares de vagas em 3 alturas: ${veem} com visada`);

/* ---------- malha fina: M3, M4, M7, M12, M13 ---------- */
const fina = mede('M3', 'M4', 'M6', 'M7', 'M12', 'M13') ? malhaFina({ colliders: W.colliders, groundHeightAt: W.groundHeightAt, pisosEm: W.pisosEm, limites: LIMITES }) : null;
const meio = (time) => { const [a, b] = [NASCIMENTOS[time][1], NASCIMENTOS[time][2]]; return [(a.x + b.x) / 2, (a.z + b.z) / 2]; }, daBase = fina ? { E: fina.campo(fina.perto(...meio('E'))), B: fina.campo(fina.perto(...meio('B'))) } : null;
const andavel = fina ? fina.nos.filter((n, i) => Number.isFinite(daBase.E.g[i])) : [], sorteado = (l, n) => { let s = 41; const o = []; const c = [...l]; for (let k = 0; k < n && c.length; k++) { s = (s * 16807) % 2147483647; o.push(c.splice(s % c.length, 1)[0]); } return o; };
const amostra = sorteado(andavel, 900);
if (mede('M3')) {
  /* Todo par acima do limite numa malha de 1,2 m; o sorteio só serve para dizer qual é a maior linha que existe. */
  const pontos = andavel.filter((n) => !(n.i % 3) && !(n.k % 3)), reta = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), ve = (a, b) => livre(a.x, a.y + OLHO, a.z, b.x, b.y + OLHO, b.z);
  let maior = [0], acima = 0, pares = 0;
  for (let i = 0; i < pontos.length && acima < 40; i++) for (let j = i + 1; j < pontos.length; j++) { const a = pontos[i], b = pontos[j], d = reta(a, b); if (d <= VISADA_MAX) continue; pares++; if (ve(a, b)) { acima++; if (d > maior[0]) maior = [d, a, b]; } }
  if (!acima) for (let i = 0; i < amostra.length; i++) for (let j = i + 1; j < amostra.length; j++) { const d = reta(amostra[i], amostra[j]); if (d > Math.max(60, maior[0]) && d <= VISADA_MAX && ve(amostra[i], amostra[j])) maior = [d, amostra[i], amostra[j]]; }
  cobra('M3', maior[0] > 60 && pares > 1e5 && !acima, `${pontos.length} pontos, ${pares} pares acima de ${VISADA_MAX} m: ${acima} livres; a maior linha da amostra tem ${maior[0].toFixed(1)} m, de (${planta(maior[1])}) a (${planta(maior[2])})`);
}
if (mede('M4')) {
  const VIAS = { escadaria: [[-2, -39], [4, -15], [-4, 15], [2, 39]], rua: [[27.5, -38], [8, 4], [-27.5, 20]], becos: [[-22, -39], [-23.7, -15], [18.4, 3, 11.8], [21.3, 17.4], [22, 39]] };
  const de = MUTANTE === 'bases-perto' ? noTerreno(0, -46) : meio('E');
  for (const [id, vias] of Object.entries(VIAS)) { const r = fina.rota([de, ...vias.map(([x, y, z]) => [...noTerreno(x, y), z]), meio('B')]), s = r ? fina.metros(r) / VELOCIDADE : Infinity; cobra('M4', s >= TEMPO[id][0] && s <= TEMPO[id][1], `rota ${id}: ${(s * VELOCIDADE).toFixed(0)} m, ${s.toFixed(1)} s (${TEMPO[id].join(' a ')} s)`); }
  const ate = W.ctfPoints.map((p) => { const i = fina.perto(p.x, p.z); return [p.label, daBase.E.g[i] / VELOCIDADE, daBase.B.g[i] / VELOCIDADE]; }), q = ate.find((l) => l[0] === 'QUADRA'), folga = q[2] - q[1];
  cobra('M4', folga >= VANTAGEM[0] && folga <= VANTAGEM[1], `polícia chega à QUADRA ${folga.toFixed(1)} s antes (${VANTAGEM.join(' a ')} s); polícia/morro: ${ate.map(([l, a, b]) => `${l} ${a.toFixed(1)}/${b.toFixed(1)}`).join(', ')}`);
}

/* ---------- M5 ---------- */
const sonda = new THREE.Vector3(), cabe = (x, z, y = W.groundHeightAt(x, z)) => { sonda.set(x, y, z); g._collide(sonda, 0.38); return Math.hypot(sonda.x - x, sonda.z - z) < 1e-3 ? y : null; };
if (mede('M5')) {
  const doMapa = (id) => MAPS[id].build(new THREE.Scene(), textures).pickups || [], total = (jogo, id) => [...doMapa(id), ...(jogo.drops || [])].map((p) => p.weapon), referencia = total(bootGame(REFERENCIA, { textures, ctf: true, seed: 25122, bots: 4 }), REFERENCIA);
  let minhas = total(g, ID); if (MUTANTE === 'menos-armas') minhas = minhas.slice(0, referencia.length - 1);
  const semTipo = [...new Set(referencia)].filter((k) => !minhas.includes(k)), soltas = doMapa(ID), porRota = Object.fromEntries(Object.keys(W.rotas).map((r) => [r, soltas.filter((p) => p.rota === r).length])), presas = soltas.filter((p) => cabe(p.x, p.z, p.mesh.position.y - 0.07) === null);
  cobra('M5', minhas.length >= referencia.length && !semTipo.length && Object.values(porRota).every((n) => n >= 6) && !presas.length, `${minhas.length} armas (${REFERENCIA}: ${referencia.length})${semTipo.length ? `, faltam ${semTipo}` : ''}, por rota ${JSON.stringify(porRota)}, ${presas.length} dentro de colisor${presas.map((p) => ` ${p.weapon}(${planta(p)})`).join('')}`);
}

/* ---------- M6 ---------- */
if (mede('M6')) {
  const pisado = new Set(andavel.map((n) => `${n.i},${n.k},${Math.round(n.y / 2)}`)), chega = (x, z, y) => [0, 1].some((a) => [0, 1].some((b) => [-0.3, 0.3].some((d) => pisado.has(`${Math.floor(x / 0.4) + a},${Math.floor(z / 0.4) + b},${Math.round((y + d) / 2)}`))));
  const fantasmas = [], solidas = malhas.filter((m) => !m.userData.nonSolidSurface); let faces = 0;
  for (const c of W.colliders) {
    const mundo = (a, b) => [c.cx + a * c.cos + b * c.sin, c.cz - a * c.sin + b * c.cos]; let vazias = 0, olhadas = 0;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const t of [-0.7, 0, 0.7]) {
      const lx = nx ? nx * c.hx : t * c.hx, lz = nz ? nz * c.hz : t * c.hz, [px, pz] = mundo(lx, lz), [ox, oz] = mundo(lx + nx * 0.42, lz + nz * 0.42);
      for (const y of W.pisosEm(ox, oz)) {
        const y0 = Math.max(c.minY, y + 0.3), y1 = Math.min(c.maxY, y + 1.5); if (y1 - y0 < 0.05 || cabe(ox, oz, y) === null || !chega(ox, oz, y)) continue;
        olhadas++; let achou = false;
        for (const f of [0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92]) { raio.set(A.set(ox, y0 + (y1 - y0) * f, oz), B.set(px - ox, 0, pz - oz).normalize()); raio.near = 0; raio.far = 0.85; if (raio.intersectObjects(solidas, false).length) { achou = true; break; } }
        if (!achou) vazias++;
      }
    }
    faces += olhadas; if (olhadas && vazias / olhadas > 0.34) fantasmas.push(`${c.dono} (${planta({ x: c.cx, z: c.cz })}): ${vazias} de ${olhadas}`);
  }
  cobra('M6', faces > 300 && !fantasmas.length, `${W.colliders.length} colisores, ${faces} faces olhadas; ${fantasmas.length} sem desenho${lista(fantasmas, 12)}`);
}

/* ---------- M7 ---------- */
if (mede('M7')) {
  const tortos = [], pisos = malhas.filter((m) => !m.userData.nonSolidSurface);
  for (const { x, y, z } of andavel.filter((_, i) => i % 3 === 0)) { const h = W.groundHeightAt(x, z, y); const de = (a, b) => { raio.set(A.set(x + a, h + 0.5, z + b), B.set(0, -1, 0)); raio.near = 0; raio.far = 4; return raio.intersectObjects(pisos, false)[0]?.point.y ?? NaN; }, certo = (v) => Math.abs(v - h) <= DESENHO_MAX, d = de(0.013, 0.017); /* na beira do piso vale o raio do outro lado */ if (!certo(d) && ![[-0.09, -0.09], [0.09, 0.09], [-0.09, 0.09], [0.09, -0.09]].some(([a, b]) => certo(de(a, b)))) tortos.push(`(${planta({ x, z })}): pisa em ${h.toFixed(2)}, desenho em ${d.toFixed(2)}`); }
  let salto = [0]; const soltos = [];
  fina.nos.forEach((n, i) => { if (!Number.isFinite(daBase.E.g[i])) return; for (const [ax, az] of [[0.1, 0], [0, 0.1]]) { const x = n.x + ax, z = n.z + az, h = W.groundHeightAt(x, z, n.y), d = Math.abs(h - n.y); if (fina.cabe(x, z, h) && d > salto[0]) salto = [d, n]; if (fina.cabe(x, z, h) && d > DEGRAU_MAX) soltos.push(`(${planta(n)}): ${n.y.toFixed(2)} para ${h.toFixed(2)}`); } });
  const graus = (dy, dx) => Math.atan2(Math.abs(dy), dx) * 180 / Math.PI, rampa = Math.max(...RUA.slice(1).map((b, i) => graus(b[2] - RUA[i][2], Math.hypot(b[0] - RUA[i][0], b[1] - RUA[i][1])))), escada = Math.max(...ESCADAS.map((e) => graus(e[6] - e[5], e[7] === 'x' ? e[2] - e[1] : e[4] - e[3])));
  cobra('M7', !tortos.length && !soltos.length && rampa <= RAMPA_MAX && escada <= ESCADA_MAX, `${Math.ceil(andavel.length / 3)} pontos: ${tortos.length} fora do desenho, ${soltos.length} degraus acima de ${DEGRAU_MAX} m${salto[1] ? ` (o maior tem ${salto[0].toFixed(2)} m)` : ''}; rua até ${rampa.toFixed(1)}°, escada até ${escada.toFixed(1)}°${lista(tortos)}${lista(soltos)}`);
}

/* ---------- M8 ---------- */
if (mede('M8')) {
  const corpo = g.player;
  const anda = (pontos) => {
    const [x0, z0, y0] = pontos[0]; corpo.pos.set(x0, y0 ?? W.groundHeightAt(x0, z0), z0); corpo.vel.set(0, 0, 0);
    Object.assign(corpo, { alive: true, grounded: true, mantle: null, yaw: 0, pitch: 0, crouchF: 0, scoped: false, weapon: 'knife', _spaceHeld: false, jumpBufferedUntil: 0, coyoteUntil: 0 }); let quadros = 0;
    for (const [x, z] of pontos.slice(1)) {
      const limite = Math.ceil((Math.hypot(x - corpo.pos.x, z - corpo.pos.z) / 3 + 1.5) / DT); let t = 0;
      for (; t < limite && Math.hypot(x - corpo.pos.x, z - corpo.pos.z) > 0.25; t++, quadros++) { const dx = x - corpo.pos.x, dz = z - corpo.pos.z, d = Math.hypot(dx, dz); g.time += DT; g._moveEntity(corpo, { ax: dx / d, az: dz / d, shift: false, jump: false }, DT); }
      if (t === limite) return `parou em (${planta(corpo.pos)}) a ${corpo.pos.y.toFixed(1)} m`;
    }
    return quadros * DT;
  };
  for (const [id, r] of Object.entries(W.rotas)) for (const [nome, l] of [['subindo', r], ['descendo', [...r].reverse()]]) { const s = anda(l); cobra('M8', typeof s === 'number', `${id} ${nome}: ${typeof s === 'number' ? `${s.toFixed(1)} s` : s}`); }
}

/* ---------- M9, M10, M11, M14 ---------- */
for (const p of g.ctfPts) {
  const y = W.groundHeightAt(p.x, p.z), R = p.r; let livres = 0, total = 0;
  for (const f of [0.35, 0.7, 0.95]) for (let k = 0; k < 24; k++) { total++; const x = p.x + Math.cos(k / 24 * Math.PI * 2) * R * f, z = p.z + Math.sin(k / 24 * Math.PI * 2) * R * f, h = W.groundHeightAt(x, z, y); if (Math.abs(h - y) < 0.3 && cabe(x, z, h) !== null) livres++; }
  cobra('M9', cabe(p.x + 0.6, p.z, y) !== null && livres / total >= ANEL_LIVRE, `${p.label}: ${(livres / total * 100).toFixed(0)}% do anel de ${R} m livre`);
}
const letras = g.ctfPts.reduce((s, p) => s + p.label.length, 0); cobra('M10', letras <= LETRAS_MAX && g.ctfPts.length === BANDEIRAS.length, `${letras} letras nos ${g.ctfPts.length} nomes (teto ${LETRAS_MAX})`);
const tri = malhas.reduce((s, m) => s + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1), 0) * (MUTANTE === 'malha-pesada' ? 3 : 1);
cobra('M11', malhas.length <= TETO_MALHAS && tri <= TETO_TRIANGULOS, `${malhas.length} malhas (teto ${TETO_MALHAS}), ${Math.round(tri)} triângulos (teto ${TETO_TRIANGULOS})`);
if (mede('M16')) {
  if (MUTANTE === 'nascer-virado') W.spawns.E[0].yaw = 0;
  const DE_CORPO = 0.38, PASSO = 0.1, bate = (x, z, y) => W.colliders.some((c) => { if (c.maxY < y + 0.35 || c.minY > y + 1.75) return false; const dx = x - c.cx, dz = z - c.cz, a = dx * c.cos - dz * c.sin, b = dx * c.sin + dz * c.cos; return c.cx === undefined ? x > c.minX - DE_CORPO && x < c.maxX + DE_CORPO && z > c.minZ - DE_CORPO && z < c.maxZ + DE_CORPO : Math.hypot(Math.max(0, Math.abs(a) - c.hx), Math.max(0, Math.abs(b) - c.hz)) < DE_CORPO; });
  const curtos = [], livres = Object.entries(W.spawns).flatMap(([time, l]) => l.map((s, k) => {
    let pior = Infinity;
    for (const [i, j] of [[0, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) { const y = W.groundHeightAt(s.x, s.z); let d = 0; while (d < 30 && !bate(s.x + i - Math.sin(s.yaw) * d, s.z + j - Math.cos(s.yaw) * d, y)) d += PASSO; pior = Math.min(pior, d); }
    if (pior < LIVRE_MIN) curtos.push(`${time}${k}: ${pior.toFixed(1)} m`); return pior;
  }));
  cobra('M16', !curtos.length, `${livres.length} vagas, com o sorteio de meio metro do jogo; o menor caminho livre no olhar tem ${Math.min(...livres).toFixed(1)} m (mínimo ${LIVRE_MIN} m)${lista(curtos)}`);
}
if (MUTANTE === 'cor-quebrada') malhas[0].geometry.attributes.color.array[0] = NaN;
const quebradas = malhas.flatMap((m) => Object.entries(m.geometry.attributes).filter(([, c]) => !c.array.every(Number.isFinite)).map(([nome]) => `${m.name} ${nome}`));
cobra('M17', !quebradas.length, `${malhas.length} malhas; ${quebradas.length} com número quebrado${lista(quebradas)}`);

/* ---------- M18 e M19 ---------- */
if (mede('M18', 'M19')) {
  const pecas = malhas.find((m) => m.name === 'invasao-miudos'), fita = malhas.find((m) => m.name === 'invasao-fios'), anda = (m, eixo, d) => { const q = m.geometry.attributes.position; mutou(q?.count, m.name); for (let k = 0; k < q.count; k++) q.setComponent(k, eixo, q.getComponent(k, eixo) + d); m.geometry.computeBoundingSphere(); };
  if (MUTANTE === 'peca-solta') { anda(pecas, 1, 0.5); for (const q of pecas.userData.pecas) for (const a of q.apoios) a[1] += 0.5; }
  if (MUTANTE === 'roupa-baixa') anda(pecas, 1, -1.2); if (MUTANTE === 'fio-na-parede') anda(fita, 0, 5);
  const p = pontosDe({ pecas, fita }), onde = (q) => `${q.peca} (${planta({ x: q[0], z: q[2] })}) a ${q[1].toFixed(1)} m`, soltos = [...semApoio(THREE, [W.root], p.pecas, { ignora: (m) => m === pecas || m === fita }), ...semApoio(THREE, [W.root], p.fios, { ignora: (m) => m === fita }), ...longeDaPeca(THREE, pecas, p.pecas)];
  cobra('M18', pecas.userData.pecas.length >= PECAS_MIN && p.fios.length >= PONTAS_MIN && !soltos.length, `${pecas.userData.pecas.length} peças, ${p.pecas.length} apoios e ${p.fios.length} pontas de fio; ${soltos.length} sem apoio${lista([...new Set(soltos.map(onde))])}`);
  const duras = malhas.filter((m) => /-(solido|enfeite|chao)$/.test(m.name)), R = new THREE.Raycaster(), a = new THREE.Vector3(), b = new THREE.Vector3(), corta = (de, rumo, ate) => { R.set(de, rumo); R.far = ate; return R.intersectObjects(duras, false).length > 0; };
  const folga = (q) => { const l = W.pisosEm(q.x, q.z).filter((h) => h < q.y + 0.05); return l.length ? q.y - Math.max(...l) : Infinity; }, ruins = new Set(), rumos = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => new THREE.Vector3(x, 0, z)), v = pecas.geometry.attributes.position; let menor = Infinity;
  for (let k = 0; k < v.count; k++) { const h = folga(a.fromBufferAttribute(v, k)); if (h >= PECA_LIVRE || rumos.some((d) => corta(b.copy(a).addScaledVector(d, -0.02), d, SAI_MAX + 0.02))) continue; ruins.add(`peça (${planta(a)}) a ${h.toFixed(1)} m do piso`); }
  const f = fita.geometry.attributes.position, porFio = f.count / (p.fios.length / 2);
  for (let k = 0; k + 3 < f.count; k += 2) { if (k % porFio === porFio - 2) continue; const h = folga(a.fromBufferAttribute(f, k)); b.fromBufferAttribute(f, k + 2).sub(a); const L = b.length(), ponta = k % porFio === 0 || k % porFio === porFio - 4; if (k % porFio) { menor = Math.min(menor, h); if (h < FIO_LIVRE) ruins.add(`fio (${planta(a)}) a ${h.toFixed(1)} m do piso`); } if (!ponta && corta(a, b.normalize(), L)) ruins.add(`fio corta parede em (${planta(a)})`); }
  cobra('M19', !ruins.size, `o fio mais baixo passa a ${menor.toFixed(1)} m do piso (mínimo ${FIO_LIVRE} m); ${ruins.size} fora${lista([...ruins])}`);
}
cobra('M14', MAPAS_PARADOS.has(ID) && !(MUTANTE === 'solto-no-jogo' ? [...MAP_IDS_JOGAVEIS, ID] : MAP_IDS_JOGAVEIS).includes(ID), 'na oficina, fora da lista do jogador');

/* ---------- M15 ---------- */
if (mede('M15')) {
  /* O terceiro patamar, y 15 da planta, só se atravessa pela rua (oeste), pela escadaria (meio) ou pelas lajes (leste). */
  const semCusto = MUTANTE === 'so-o-mais-curto' && navegacao({ colliders: W.colliders, groundHeightAt: W.groundHeightAt, pisosEm: W.pisosEm, limites: LIMITES, pontos: [...Object.values(NASCIMENTOS).flat(), ...BANDEIRAS], rotas: TRILHAS, passo: 3, junto: 0.5 });
  const N = nodes, findPath = semCusto ? semCusto.findPath : W.findPath; if (semCusto && semCusto.waypoints.nodes.length !== N.length) mutou(0, 'malha igual sem custo');
  for (const [time, outro] of [['E', 'B'], ['B', 'E']]) {
    const [bx, bz] = meio(time), alvo = W.nearestWaypoint(...meio(outro)), uso = { rua: 0, escadaria: 0, becos: 0 }; let t = 0;
    N.forEach((n, i) => { if (Math.hypot(n.x - bx, n.z - bz) > 12) return; const cam = findPath(i, alvo), k = cam.findIndex((q, j) => j && (naPlanta(N[q].x, N[q].z)[1] - 15) * (naPlanta(N[cam[j - 1]].x, N[cam[j - 1]].z)[1] - 15) <= 0); if (k < 0) return; t++; const [x] = naPlanta(N[cam[k]].x, N[cam[k]].z); uso[x < -15 ? 'rua' : x < 6 ? 'escadaria' : 'becos']++; });
    cobra('M15', t > 10 && Object.values(uso).every((v) => v / t >= SUBIDA_MIN), `saindo da base ${time}, ${t} nós: ${Object.entries(uso).map(([k, v]) => `${k} ${(v / t * 100).toFixed(0)}%`).join(', ')} (mínimo ${SUBIDA_MIN * 100}%)`);
  }
}

/* ---------- M12 ---------- */
if (mede('M12')) {
  if (MUTANTE === 'braco-no-telhado') { mutou(W.mantleEm ? 1 : 0, 'mantleEm'); delete W.mantleEm; }
  /* Tudo em que se pisa, telhado e tampo inclusive: a altura vem de quem cai de 2 em 2 m sobre o ponto. */
  const C = 0.4, alturas = (x, z) => { const o = []; for (let y = 24; y > -1; y -= 1) { const h = W.groundHeightAt(x, z, y); if (h <= y + 0.56 && !o.some((v) => Math.abs(v - h) < 0.05)) o.push(h); } return o; };
  const em = new Map(), nos = [], K = (i, k) => (i + 500) * 2000 + k + 500;
  for (let i = Math.ceil(LIMITES.minX / C); i * C < LIMITES.maxX; i++) for (let k = Math.ceil(LIMITES.minZ / C); k * C < LIMITES.maxZ; k++) for (const y of alturas(i * C, k * C)) if (fina.cabe(i * C, k * C, y, 0.36)) { const c = K(i, k); if (!em.has(c)) em.set(c, []); em.get(c).push(nos.push({ i, k, y }) - 1); }
  const vai = nos.map((n) => { const l = []; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const j of em.get(K(n.i + a, n.k + b)) || []) if (nos[j].y - n.y <= PULO) { const teto = (em.get(K(n.i + a, n.k + b)) || []).some((q) => nos[q].y > nos[j].y + 0.5 && nos[q].y <= n.y + 0.5); if (!teto) l.push(j); } return l; });
  /* Beirada: quem decide onde o corpo pode subir pelo braço é o motor (`_mantleTarget`). */
  const braco = [[1, 0], [-1, 0], [0, 1], [0, -1]]; let beiradas = 0;
  nos.forEach((n, i) => { for (const [a, b] of braco) { const t = g._mantleTarget({ x: n.i * C, y: n.y, z: n.k * C }, a, b); if (!t) continue; const j = (em.get(K(Math.round(t.x / C), Math.round(t.z / C))) || []).find((q) => Math.abs(nos[q].y - t.y) < 0.3); if (j !== undefined && !vai[i].includes(j)) { vai[i].push(j); beiradas++; } } });
  const volta = nos.map(() => []); vai.forEach((l, i) => l.forEach((j) => volta[j].push(i)));
  const enche = (g2, de) => { const v = new Uint8Array(nos.length), f = [de]; v[de] = 1; while (f.length) for (const j of g2[f.pop()]) if (!v[j]) { v[j] = 1; f.push(j); } return v; }, [bx, bz] = meio('E');
  let base = 0, m = Infinity; nos.forEach((n, i) => { const d = Math.hypot(n.i * C - bx, n.k * C - bz) + Math.abs(n.y) * 3; if (d < m) { m = d; base = i; } });
  const chega = enche(vai, base), sai = enche(volta, base), presos = nos.filter((_, i) => chega[i] && !sai[i]), telhados = nos.filter((n, i) => chega[i] && !W.pisosEm(n.i * C, n.k * C).some((y) => Math.abs(y - n.y) < 0.4));
  cobra('M12', chega.reduce((a, b) => a + b, 0) > 20000 && !presos.length, `${chega.reduce((a, b) => a + b, 0)} lugares alcançados com pulo e ${beiradas} beiradas (${(telhados.length * C * C).toFixed(0)} m² de telhado e tampo); ${presos.length} sem volta${lista([...new Set(presos.map((n) => `(${planta({ x: n.i * C, z: n.k * C })}) a ${n.y.toFixed(1)} m`))])}`);
}

/* ---------- M13 ---------- */
if (mede('M13')) {
  if (MUTANTE === 'sem-tapume') W.occluders = W.occluders.filter((o) => !/avenida-solido/.test(o.name));
  const ve = (time) => { let n = 0, t = 0; const de = {}; for (const a of amostra) { const longe = NASCIMENTOS[time].filter((s) => Math.hypot(s.x - a.x, s.z - a.z) >= 25); if (!longe.length) continue; t++; if (longe.some((s) => livre(a.x, a.y + OLHO, a.z, s.x, pe(s) + 1.5, s.z))) { n++; const [x, y] = naPlanta(a.x, a.z), k = `${Math.round(x / 8) * 8},${Math.round(y / 8) * 8}`; de[k] = (de[k] || 0) + 1; } } return [n / t, de]; };
  const [e, onde] = ve('E'), [b] = ve('B');
  cobra('M13', e <= EXPOSTO_MAX && b <= EXPOSTO_MAX, `da polícia ${(e * 100).toFixed(1)}%, do morro ${(b * 100).toFixed(1)}% dos pontos a 25 m ou mais (teto ${EXPOSTO_MAX * 100}%); a polícia é vista de ${Object.entries(onde).sort((p, q) => q[1] - p[1]).slice(0, 5).map(([k, n]) => `(${k})×${n}`).join(' ')}`);
}

if (!MUTANTE) { console.log(vermelhas.size ? `REPROVADO: ${[...vermelhas].join(', ')}` : 'APROVADO'); process.exit(vermelhas.size ? 1 : 0); }
const mordeu = vermelhas.has(MUTANTES[MUTANTE]); console.log(mordeu ? `mutante ${MUTANTE}: ${MUTANTES[MUTANTE]} acendeu` : `MUTANTE CEGO: ${MUTANTE} não acendeu ${MUTANTES[MUTANTE]}`); process.exit(mordeu ? 0 : 1);
