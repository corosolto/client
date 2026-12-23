/* PT: arma na mão em 3ª pessoa, prova no mandrake com AK (`public/js/porte3p.js`). Monta o corpo real em Node, sem browser.
   uso: STUDIO_PACK_ROOT=... node tools/eval/porte-3p-check.mjs [--porte=1234] [--mutante=nome] [--self-test] [--tabela]
   Com `--porte=0` mede o jogo de hoje, que tem de reprovar.
   Procedência dos limiares (pranchas aprovadas em 23/12/2026, corosolto/_artifacts/referencia-de-pose-20261223):
   - PT3 cano parado: aprovadas/mandrake-fuzil-parado.png (928x1152, câmera tq): coronha (232,212), ponta (539,496) = 42,8° para baixo na tela.
     Hoje sobe 5°. A nota de corte, 19°, é o meio: passa quem está mais perto da prancha que de hoje.
   - PT3 cadência: video/tira-corrida.png, 667 ms por ciclo. Hoje são 368 ms. Corte no meio, 518 ms.
   - PT2: o coice do tiro já tira o cano do lugar hoje; o erro permitido é o de hoje mais 1°.
   - PT5 batidas: video/tira-recarga.png, 1292, 2750 e 3292 ms num clipe de 3,3 s; no jogo a recarga da AK dura 2,5 s e escala junto. */
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { spawnSync } from 'node:child_process';
const root = process.cwd(), imp = (p) => import(pathToFileURL(path.join(root, p)));
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const PORTE = 'js/porte3p.js', GLB = 'js/glbchars.js';
const MUTANTES = {
  'arma-solta': ['PT1', PORTE, 'return this.k >= 1 ? regra :', 'return true ? regra :'],
  'mira-lenta': ['PT2', PORTE, "|| 50) / 1000", '|| 250) / 1000'],
  'tiro-mudo': ['PT2', PORTE, '!!temAlvo || this.ctrl.shooting', '!!temAlvo'],
  'parado-mirando': ['PT3', PORTE, "'idle_mira' : 'idle_baixo'", "'idle_mira' : 'idle_mira'"],
  'corrida-de-mira': ['PT3', PORTE, 'vel > SPRINT_MIN', 'vel > 99'],
  'mao-aberta': ['PT4', PORTE, 'morphTargetInfluences.fill(1)', 'morphTargetInfluences.fill(0)'],
  'esquerda-aberta': ['PT4', PORTE, '= 0.35 + 0.65 * k;', '= 0;'],
  'pulso-do-clipe': ['PT4', PORTE, '_q2.slerp(_q3, preso * (1 - noPente));', ''],
  'pente-longe': ['PT5', PORTE, '.lerp(_v2.copy(PENTE).divideScalar(esc), noPente)', ''],
  'relogio-adiantado': ['PT5', PORTE, 'encaixa: 2.75,', 'encaixa: 2.2,'],
  'mao-atrasada': ['PT5', PORTE, 'volta: 3.292 }', 'volta: 4.4 }'],
  'solta-cedo': ['PT5', PORTE, 'sai: 1.292,', 'sai: 1.02,'],
  'parado-deriva': ['PT7', PORTE, 'if (nome === \'idle_baixo\') this._guarda();', ''],
  'vaza-no-elenco': ['PT6', PORTE, "!skin && def.id === 'mandrake' && arma === 'ak'", "arma !== 'knife'"],
};
if (process.argv.includes('--self-test')) {
  let ruins = 0; const roda = (a) => spawnSync(process.execPath, ['--no-warnings', process.argv[1], ...a], { encoding: 'utf8', env: process.env });
  const casos = [[[], 0, null], [['--porte=0'], 1, null], ...Object.entries(MUTANTES).map(([n, [pt]]) => [[`--mutante=${n}`], 1, pt])];
  for (const [a, quer, pt] of casos) { const r = roda(a), certo = r.status === quer && (!pt || new RegExp(`XX ${pt}`).test(r.stdout)); if (!certo) ruins++; console.log(`${certo ? 'ok' : 'XX'} ${(a[0] || 'normal').padEnd(30)} saiu ${r.status}${pt ? `, tem de morder ${pt}` : ''}`); if (!certo) console.log(r.stdout.slice(-900), r.stderr.slice(-600)); }
  process.exit(ruins ? 1 : 0);
}
const { createCharacterRuntime } = await imp('tools/eval/character-model-node.mjs'), { characterAssets } = await imp('tools/eval/character-assets-node.mjs');
await imp('tools/eval/harness.mjs'); const { GLTFLoader } = await imp('public/vendor/addons/loaders/GLTFLoader.js');
const mut = arg('mutante'); if (mut && !MUTANTES[mut]) { console.error(`mutante desconhecido: ${mut}`); process.exit(2); }
const G = 180 / Math.PI, DT = 1 / 60;

async function monta(busca, alvo = 'mandrake', arma = 'ak') {
  globalThis.location.search = busca; const trocas = {}; let fonte = fs.readFileSync(`public/${GLB}`, 'utf8');
  if (mut) { const [, arq, de, para] = MUTANTES[mut], txt = arq === GLB ? fonte : fs.readFileSync(`public/${arq}`, 'utf8'); if (txt.split(de).length !== 2) { console.error(`mutante ${mut} não encaixa`); process.exit(2); } if (arq === GLB) fonte = txt.replace(de, para); else trocas[arq] = txt.replace(de, para); }
  const rt = await createCharacterRuntime(root, fonte, trocas), { THREE } = rt;
  GLTFLoader.prototype.load = (url, ok, _, err) => { rt.load(url.replace(/\?.*/, '').replace(/^\//, '')).then(ok, err); };
  rt.G.setWeaponModel(arma, (await rt.load(`models/weapons/${arma}.glb`)).scene);
  const assets = await characterAssets(root, rt, process.env.STUDIO_PACK_ROOT), skin = alvo === 'skin' && Object.entries(assets.skins).find(([, s]) => s.approved && s.character === 'mandrake'), id = skin ? skin[1].character : alvo; await assets.seed(id, skin ? skin[0] : null);
  const c = rt.G.buildCharacterModel({ ...rt.CHARACTERS.find((x) => x.id === id), ...(skin ? { skinId: skin[0] } : {}) }, { weaponId: arma }).ctrl;
  for (let i = 0; i < 300 && c.porte && !c.porte.pronto && !c.porte.erro; i++) await new Promise((r) => setTimeout(r, 20));
  if (c.porte?.erro) throw c.porte.erro;
  c.aimPitch = 0; c._requestExtras?.(); await new Promise((r) => setTimeout(r, 120));
  return { rt, THREE, c };
}

const falhas = [], linhas = []; const regra = (pt, ok, txt) => { linhas.push(`${ok ? 'ok' : 'XX'} ${pt} ${txt}`); if (!ok) falhas.push(pt); };
const { THREE, c } = await monta(`?porte=${arg('porte', '1234')}`), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const gun = c.ikL.gun, maoD = c.tpMount.handBone, maoE = c.ikL.end, osso = (n) => { let r; c.model.traverse((o) => { if (o.isBone && o.name === n && !r) r = o; }); return r; };
const anda = (n, vel = 0, alvo = false, cada) => { for (let i = 0; i < n; i++) { c.update(DT, vel > 0.05 ? 1 : 0, alvo, vel, false, 0); c.group.updateMatrixWorld(true); cada?.(i); } };
const cano = () => V(0, 0, 1).transformDirection(gun.matrixWorld), naMao = () => maoD.getWorldQuaternion(Q()).invert().multiply(gun.getWorldQuaternion(Q()));
let malhaArma, corpo; gun.traverse((o) => { if (o.isMesh && !malhaArma) malhaArma = o; }); c.model.traverse((o) => { if (o.isSkinnedMesh && !corpo) corpo = o; });
// amostras da superfície da arma, em cm no espaço dela
c.group.updateMatrixWorld(true); const amostra = [], inv = () => gun.matrixWorld.clone().invert(), cm = (w, m) => w.applyMatrix4(m).multiplyScalar(gun.scale.x * 100);
{ const P = malhaArma.geometry.attributes.position, I = malhaArma.geometry.index, m = inv().multiply(malhaArma.matrixWorld), n = I ? I.count : P.count; for (let i = 0; i < n; i += 3) { const [a, b, d] = [0, 1, 2].map((k) => cm(V().fromBufferAttribute(P, I ? I.getX(i + k) : i + k), m)); const N = Math.min(24, 1 + Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(d)))); for (let u = 0; u <= N; u++) for (let v = 0; v <= N - u; v++) amostra.push(a.clone().multiplyScalar(1 - (u + v) / N).addScaledVector(b, u / N).addScaledVector(d, v / N)); } }
const regiao = (f) => amostra.filter(f), PENTE = regiao((p) => p.y < 3 && p.z > 5 && p.z < 20), GUARDA = regiao((p) => p.y > 4.5 && p.z > 19 && p.z < 31), PUNHO = regiao((p) => p.y < 4.4 && p.z > -10.5 && p.z < -3);
const perto = (p, nuvem) => { let m = Infinity; for (const q of nuvem) { const d = p.distanceToSquared(q); if (d < m) m = d; } return Math.sqrt(m); };
// ponta de cada dedo: o vértice mais longe do punho em cada faixa, na malha aberta
const cmOsso = (b) => 100 * V().setFromMatrixScale(b.matrixWorld).x;
const pontas = (lado, faixas) => { const b = osso(`${lado}Hand`), j = corpo.skeleton.bones.indexOf(b), P = corpo.geometry.attributes.position, J = corpo.geometry.attributes.skinIndex, W = corpo.geometry.attributes.skinWeight, k = cmOsso(b), m = corpo.skeleton.boneInverses[j].clone().multiply(corpo.bindMatrix), melhor = faixas.map(() => [-1, -1]);
  for (let i = 0; i < P.count; i++) { if (J.getX(i) !== j || W.getX(i) < 0.6) continue; const p = V().fromBufferAttribute(P, i).applyMatrix4(m).multiplyScalar(k); faixas.forEach(([a, z], f) => { if (p.x >= a && p.x < z && p.y > melhor[f][1]) melhor[f] = [i, p.y]; }); } return melhor.map(([i]) => i); };
const DEDOS = { Left: pontas('Left', [[-2.4, -0.3], [-0.3, 2.4], [2.6, 4.6], [4.8, 7]]), Right: pontas('Right', [[-2.4, 0], [-4.6, -2.8], [-7, -5]]) };
const dedoAteArma = (lado, nuvem) => { const m = inv(); return DEDOS[lado].map((i) => perto(cm(corpo.getVertexPosition(i, V()).applyMatrix4(corpo.matrixWorld), m), nuvem)); };
const cruza = () => V(0, 1, 0).transformDirection(maoE.matrixWorld).angleTo(cano()) * G;

// PT3 parado, na câmera das pranchas
const cam = new THREE.PerspectiveCamera(24, 0.8, 0.1, 50); cam.position.set(-4.6, 1.15, 2.6); cam.lookAt(0, 0.95, 0.12); cam.updateMatrixWorld(true);
const naTela = () => { const a = gun.localToWorld(V()).project(cam), b = gun.localToWorld(V(0, 0, 0.5 / gun.scale.x)).project(cam); return Math.atan2(a.y - b.y, (b.x - a.x) * 0.8) * G; };
anda(150); const parado = naTela(), cruzaParado = cruza(), dedoParado = dedoAteArma('Left', GUARDA), punhoParado = dedoAteArma('Right', PUNHO);
regra('PT3', parado >= 19, `parado, o cano desce ${parado.toFixed(1)}° na tela da prancha (prancha 42,8°, corte 19°)`);
// PT1 + PT3 correndo
const rel = [], alturas = [], tempos = [], incl = [], dedoSprint = []; anda(90, 5.35); const clipCorrida = c.cur;
anda(80, 5.35, false, () => { rel.push(naMao()); incl.push(Math.asin(cano().y) * G); alturas.push(Math.min(osso('LeftToeBase').getWorldPosition(V()).y, osso('RightToeBase').getWorldPosition(V()).y) * 100); tempos.push(c.cur.time / c.cur.getClip().duration); });
const chao = Math.min(...alturas), voo = alturas.map((y) => y > chao + 5); let voos = 0; for (let i = 1; i < voo.length; i++) if (voo[i] && !voo[i - 1]) voos++;
const ciclo = clipCorrida.getClip().duration / clipCorrida.timeScale * 1000, porCiclo = voos / (80 * DT * 1000 / ciclo);
regra('PT3', ciclo >= 518, `correndo a 5,35 m/s, ciclo de ${ciclo.toFixed(0)} ms (prancha 667, corte 518) com ${porCiclo.toFixed(1)} voos; cano de ${Math.min(...incl).toFixed(0)}° a ${Math.max(...incl).toFixed(0)}°`);
const cruzaSprint = cruza(); dedoSprint.push(...dedoAteArma('Left', GUARDA));
// PT2: tiro no meio da corrida, contra a direção em que o cano assenta mirando; o coice é o mesmo do jogo de hoje
const tiroCorrendo = (m) => { const passo = (n, a, f) => { for (let i = 0; i < n; i++) { m.c.update(DT, 1, a, 5.35, false, 0); m.c.group.updateMatrixWorld(true); f?.(); } }, dir = () => new m.THREE.Vector3(0, 0, 1).transformDirection(m.c.ikL.gun.matrixWorld), alvo = new m.THREE.Vector3();
  passo(120, true); passo(40, true, () => alvo.add(dir())); alvo.normalize(); const e = [];
  for (const n of [70, 76, 82, 88, 94, 100]) { passo(n, false); const l = [dir().angleTo(alvo) * G]; m.c.shoot(); passo(24, false, () => l.push(dir().angleTo(alvo) * G)); e.push(l); } return e[0].map((_, i) => Math.max(...e.map((l) => l[i]))); };
const curva = (l) => l.slice(0, 7).map((x, i) => `${(i * 1000 / 60).toFixed(0)}ms ${x.toFixed(1)}°`).join(' ');
const pior = tiroCorrendo({ THREE, c }), coice = tiroCorrendo(await monta('?porte=0'));
anda(90, 5.35, true); const cruzaMira = cruza(), dedoMira = dedoAteArma('Left', GUARDA);
regra('PT2', pior.slice(3).every((x, i) => x <= coice[i + 3] + 1), `tiro no meio da corrida, erro do cano: ${curva(pior)}; hoje, só coice: ${curva(coice)} (≤ hoje + 1° de 50 a 400 ms, para toques seguidos não balançarem a arma; em 400 ms ${pior[24].toFixed(1)}°)`);
// PT1 e PT5 na recarga
anda(120); c.reload(2.5); const palma = [], relR = []; const D = 2.5 / 3.3; let t = 0;
anda(Math.round(2.5 * 60) - 1, 0, false, () => { t += DT; const m = inv(), p = cm(maoE.localToWorld(V().copy(c.ikL.endOffset)), m); palma.push([t / D, perto(p, PENTE), perto(p, GUARDA)]); if (t > 0.3 && t < 2.2) relR.push(naMao()); });
const em = (r) => palma.reduce((a, b) => (Math.abs(b[0] - r) < Math.abs(a[0] - r) ? b : a));
const solta = (l) => Math.max(...l.map((q) => q.angleTo(l[0]) * G)), sl = [solta(rel), solta(relR)];
regra('PT1', Math.max(...sl) <= 3, `a arma gira dentro da mão: correndo ${sl[0].toFixed(1)}°, recarregando ${sl[1].toFixed(1)}° (≤3°)`);
// contato com o pente: começa e acaba nas batidas da tira (mão fecha 1000, sai 1292, já caiu em 1458; encaixa 2750, sai antes de 3292)
const janela = (de, ate) => { const l = palma.filter(([r, d]) => r >= de && r <= ate && d <= 4).map(([r]) => r); return l.length ? [Math.min(...l), Math.max(...l)] : [NaN, NaN]; };
const [a0, a1] = janela(0, 2), [b0, b1] = janela(2, 3.3), volta = em(3.292)[2], livre = Math.max(...palma.filter(([r]) => r > 1.7 && r < 2.2).map((p) => p[1]));
const jogo = (r) => `${(r * 1000).toFixed(0)} (jogo ${(r * D * 1000).toFixed(0)})`;
regra('PT5', a0 <= 1.02 && a1 >= 1.27 && a1 <= 1.6 && b0 >= 2.45 && b0 <= 2.77 && b1 >= 2.73 && b1 < 3.29 && volta <= 4 && livre >= 12, `mão no pente (≤4 cm) de ${jogo(a0)} a ${jogo(a1)} ms e de ${jogo(b0)} a ${jogo(b1)} ms; pede 1000→1292 e 2750; em 3292 está a ${volta.toFixed(1)} cm do guarda-mão; no meio se afasta ${livre.toFixed(0)} cm; nos instantes 1000/1292/2750: ${[1, 1.292, 2.75].map((r) => em(r)[1].toFixed(1)).join('/')} cm`);
// PT4
const maxDedo = [dedoParado, dedoSprint, dedoMira].map((l) => Math.max(...l)), cz = [cruzaParado, cruzaSprint, cruzaMira];
regra('PT4', Math.max(...maxDedo) <= 3 && Math.max(...punhoParado) <= 3 && Math.min(...cz) >= 60, `mão fechada: ponta de dedo mais longe da arma, esquerda ${maxDedo.map((x) => x.toFixed(1)).join('/')} cm (parado/sprint/mira), direita ${Math.max(...punhoParado).toFixed(1)} cm (≤3); dedos cruzam o cano a ${cz.map((x) => x.toFixed(0)).join('/')}° (≥60)`);
if (process.argv.includes('--tabela')) for (const ms of [1, 33, 50, 80, 120]) linhas.push(`   entrada ${String(ms).padStart(3)} ms: ${curva(tiroCorrendo(await monta(`?porte=1234&mirams=${ms}`)))}`);
// PT7: o parado é um quadro congelado e o mixer não reescreve trilha que não muda: o que o jogo soma por cima não pode acumular
{ const pose = () => { const l = []; c.model.traverse((o) => { if (o.isBone) l.push([o.name, o.quaternion.clone()]); }); return l; }, girar = (g) => { c.group.rotation.y += g / G; }, lado = () => Math.atan2(cano().x, cano().z) * G;
  c.group.rotation.y = 0; anda(60, 5.35); anda(260); const antes = pose(), ladoAntes = lado(), fase = c.cur.time; for (const g of [40, -60, 90, -70]) { girar(g); anda(25); } c.flinch({ x: 1, z: 0 }); c.aimPitch = 0.3; anda(60); c.aimPitch = 0; c.group.rotation.y = 0; anda(240);
  for (let i = 0; i < 400 && Math.abs(c.cur.time - fase) > 0.009; i++) anda(1);   // mesma fase da respiração
  let pior = ['', 0]; pose().forEach(([n, q], i) => { const d = q.angleTo(antes[i][1]) * G; if (d > pior[1]) pior = [n, d]; });
  regra('PT7', pior[1] <= 3 && Math.abs(lado() - ladoAntes) <= 3, `depois de girar, mirar para cima e ser atingido, o parado volta: osso mais longe ${pior[0]} ${pior[1].toFixed(1)}°, cano ${Math.abs(lado() - ladoAntes).toFixed(1)}° (≤3°, o de PT1)`); }
// PT6: o resto do elenco e das armas não ganha o controlador
const fora = []; for (const [id, arma] of [['padati', 'ak'], ['lobisomem', 'ak'], ['mandrake', 'awp'], ['skin', 'ak']]) { try { const m = await monta('?porte=1234', id, arma); fora.push([`${id}/${arma}`, !!m.c.porte]); } catch (e) { fora.push([`${id}/${arma} (${e.message.slice(0, 40)})`, null]); } }
regra('PT6', fora.every(([, p]) => p === false), `fora da prova: ${fora.map(([n, p]) => `${n} ${p === null ? 'não montou' : p ? 'COM porte' : 'sem'}`).join(', ')}`);
console.log(linhas.join('\n')); console.log(falhas.length ? `REPROVADO: ${[...new Set(falhas)].join(', ')}` : 'APROVADO'); process.exit(falhas.length ? 1 : 0);
