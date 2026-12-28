/* Bancada das réguas de porte em 3ª pessoa: monta o corpo do jogo em Node, com troca de texto para os mutantes, e mede
   as mãos no espaço da arma. Quem usa: camera3p-check.mjs e lobby-pegada-check.mjs. */
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { spawnSync } from 'node:child_process';
const root = process.cwd(), imp = (p) => import(pathToFileURL(path.join(root, p)));
export const G = 180 / Math.PI, DT = 1 / 60;
const GLB = 'js/glbchars.js';

/* `mutantes`: nome → [cláusula, arquivo em public/, de, para]. Roda o --self-test, confere o nome e devolve o escolhido. */
export function escolheMutante(mutantes, normais = [[]]) {
  const nome = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10);
  if (nome !== undefined && !mutantes[nome]) { console.error(`mutante desconhecido: ${nome}`); process.exit(2); }
  if (!process.argv.includes('--self-test')) return nome ? mutantes[nome] : null;
  let ruins = 0;
  for (const [a, quer, regra] of [...normais.map((n) => [n, 0]), ...Object.entries(mutantes).map(([n, [r]]) => [[`--mutante=${n}`], 1, r])]) {
    const r = spawnSync(process.execPath, ['--no-warnings', process.argv[1], ...a], { encoding: 'utf8', env: process.env });
    const certo = r.status === quer && (!regra || new RegExp(`XX ${regra} `).test(r.stdout)); if (!certo) ruins++;
    console.log(`${certo ? 'ok' : 'XX'} ${(a[0] || 'normal').padEnd(30)} saiu ${r.status}${regra ? `, tem de morder ${regra}` : ''}`); if (!certo) console.log(r.stdout.slice(-900), r.stderr.slice(-600));
  }
  return process.exit(ruins ? 1 : 0);
}

const { createCharacterRuntime } = await imp('tools/eval/character-model-node.mjs'), { characterAssets } = await imp('tools/eval/character-assets-node.mjs');
await imp('tools/eval/harness.mjs'); const { GLTFLoader } = await imp('public/vendor/addons/loaders/GLTFLoader.js');

/* Um corpo do jogo com a URL `busca`. `espera: false` monta como o lobby: baixa pelo caminho do jogo e desenha logo depois. */
export async function monta(busca, { arma = 'ak', id = 'mandrake', skin = null, preview = false, mutante = null, espera = true } = {}) {
  globalThis.location.search = busca; const trocas = {}; let fonte = fs.readFileSync(`public/${GLB}`, 'utf8');
  if (mutante) { const [, arq, de, para] = mutante, txt = arq === GLB ? fonte : fs.readFileSync(`public/${arq}`, 'utf8'); if (txt.split(de).length !== 2) { console.error('mutante não encaixa'); process.exit(2); } if (arq === GLB) fonte = txt.replace(de, para); else trocas[arq] = txt.replace(de, para); }
  const rt = await createCharacterRuntime(root, fonte, trocas), { THREE } = rt;
  GLTFLoader.prototype.load = (url, ok, _, err) => { rt.load(url.replace(/\?.*/, '').replace(/^\//, '')).then(ok, err); };
  rt.G.setWeaponModel(arma, (await rt.load(`models/weapons/${arma}.glb`)).scene);
  const assets = await characterAssets(root, rt, process.env.STUDIO_PACK_ROOT); await assets.seed(id, skin);
  if (!espera) await rt.G.preloadCharacterAssets([id], { weapons: [] });
  const c = rt.G.buildCharacterModel({ ...rt.CHARACTERS.find((x) => x.id === id), ...(skin && { skinId: skin }) }, { weaponId: arma, preview }).ctrl;
  if (espera) { for (let i = 0; i < 300 && c.porte && !c.porte.pronto && !c.porte.erro; i++) await new Promise((r) => setTimeout(r, 20)); if (c.porte?.erro) throw c.porte.erro; } else await null;
  if (!preview) c.aimPitch = 0;
  return { rt, THREE, c, assets };
}

/* Medidas de um corpo montado: tudo em cm; `naArma` usa os eixos da arma (cano +Z, +X à esquerda do corpo). */
export function medidas({ THREE, c }) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
  let gun, corpo; const ossos = new Map(); c.tpMount.mount.traverse((o) => { if (/^arma-(glb|caixa)$/.test(o.name) && !gun) gun = o; });
  c.model.traverse((o) => { if (o.isBone && !ossos.has(o.name)) ossos.set(o.name, o); if (o.isSkinnedMesh && !corpo) corpo = o; });
  const osso = (n) => ossos.get(n), P = corpo.geometry.attributes.position, J = corpo.geometry.attributes.skinIndex, W = corpo.geometry.attributes.skinWeight, inv = () => gun.matrixWorld.clone().invert();
  const cm = (w, m = inv()) => w.applyMatrix4(m).multiplyScalar(gun.scale.x * 100), mundo = (i) => corpo.getVertexPosition(i, V()).applyMatrix4(corpo.matrixWorld);
  const anda = (n, vel = 0, { alvo = false, cada, dt = DT, lado = 0, re = false } = {}) => { for (let i = 0; i < n; i++) { c.update(dt, vel > 0.05 ? 1 : 0, alvo, vel, re, lado); c.group.updateMatrixWorld(true); cada?.(i); } };
  // vértices de uma mão no osso dela, em cm: origem no punho, +Y dedos, +Z palma
  const mao = (lado) => { const b = osso(`${lado}Hand`), j = corpo.skeleton.bones.indexOf(b), m = corpo.skeleton.boneInverses[j].clone().multiply(corpo.bindMatrix), k = 100 * V().setFromMatrixScale(b.matrixWorld).x, l = [];
    for (let i = 0; i < P.count; i++) if (J.getX(i) === j && W.getX(i) >= 0.6) l.push([i, V().fromBufferAttribute(P, i).applyMatrix4(m).multiplyScalar(k)]); return l; };
  const ponta = (l, a, z) => l.reduce((m, [i, p]) => (p.x >= a && p.x < z && p.y > m[1] ? [i, p.y] : m), [-1, -1])[0];
  c.group.updateMatrixWorld(true); const E = mao('Left'), D = mao('Right');
  /* ponta de cada dedo na malha aberta: indicador, médio, anelar, mínimo e, no fim, o polegar */
  const PONTAS = { Left: [[-2.4, -0.3], [-0.3, 2.4], [2.6, 4.6], [4.8, 7], [-9, -5]].map(([a, z]) => ponta(E, a, z)), Right: [[0.4, 2.8], [-2.4, 0], [-4.6, -2.8], [-7, -5], [5, 9]].map(([a, z]) => ponta(D, a, z)) };
  // amostras da superfície da arma
  const amostra = []; gun.traverse((o) => { if (!o.isMesh || !o.visible) return; const p = o.geometry.attributes.position, I = o.geometry.index, m = inv().multiply(o.matrixWorld), n = I ? I.count : p.count;
    for (let i = 0; i < n; i += 3) { const [a, b, d] = [0, 1, 2].map((k) => cm(V().fromBufferAttribute(p, I ? I.getX(i + k) : i + k), m)), N = Math.min(24, 1 + Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(d)))); for (let u = 0; u <= N; u++) for (let v = 0; v <= N - u; v++) amostra.push(a.clone().multiplyScalar(1 - (u + v) / N).addScaledVector(b, u / N).addScaledVector(d, v / N)); } });
  const perto = (p, nuvem) => { let m = Infinity; for (const q of nuvem) { const d = p.distanceToSquared(q); if (d < m) m = d; } return Math.sqrt(m); };
  const naArma = (i, m) => cm(mundo(i), m), cano = () => V(0, 0, 1).transformDirection(gun.matrixWorld), sobe = () => Math.asin(cano().y) * G;
  const naMao = () => osso('RightHand').getWorldQuaternion(Q()).invert().multiply(gun.getWorldQuaternion(Q())), lugar = (n) => osso(n).getWorldPosition(V());
  return { V, Q, gun, corpo, osso, lugar, anda, inv, cm, mundo, naArma, mao, PONTAS, amostra, regiao: (f) => amostra.filter(f), perto, cano, sobe, naMao };
}

/* A mão do gatilho no punho `punho` (amostras da arma): em cm, quanto a dobra de cada um dos três dedos passa da quina da frente do pé do punho
   e a folga entre a pele de cada falange e ele; em graus, quanto o dedo fecha da primeira à última falange e quanto o indicador dobra. */
const NOS_D = [[[0.4, 2.8, 6.5, 8.5], [0.4, 2.8, 10.4, 12.2], [0.2, 2.6, 13.4, 15.2]], [[-2.1, 0.2, 6.6, 8.6], [-2.2, 0.1, 11.6, 13.4], [-2.5, 0, 14.5, 16.2]], [[-4.4, -2.3, 6.2, 8.2], [-4.8, -2.5, 10.4, 12], [-5, -2.8, 13.2, 14.9]], [[-6.6, -4.4, 5.2, 7.2], [-7, -4.6, 8.9, 10.5], [-7.4, -5, 11, 12.6]]];
export function maoDoGatilho(k, punho, RAIO = 0.8) {
  const malha = k.mao('Right'), aberta = new Map(malha), m = k.inv(), I = k.corpo.geometry.index, pele = NOS_D.map(() => [[], [], []]), pe = Math.min(...punho.map((p) => p.y)) + 1, quina = Math.max(...punho.filter((p) => p.y < pe).map((p) => p.z));
  const no = ([a, z, de, ate]) => { const l = malha.filter(([, p]) => p.x >= a && p.x < z && p.y >= de && p.y < ate); return l.reduce((s, [i]) => s.add(k.naArma(i, m)), k.V()).divideScalar(l.length); };
  for (let t = 0; t < I.count; t += 3) { const v = [0, 1, 2].map((j) => I.getX(t + j)); if (!v.every((i) => aberta.has(i))) continue; const c = v.reduce((s, i) => s.add(aberta.get(i)), k.V()).divideScalar(3), q = v.map((i) => k.naArma(i, m));
    NOS_D.forEach((f, d) => { const j = f.filter(([, , a, b]) => c.y > (a + b) / 2).length - 1; if (j >= 0 && c.x >= f[1][0] && c.x < f[1][1]) for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4 - a; b++) pele[d][j].push(q[0].clone().multiplyScalar(1 - (a + b) / 4).addScaledVector(q[1], a / 4).addScaledVector(q[2], b / 4)); }); }
  const dedos = NOS_D.map((f, d) => { const c = [...f.map(no), k.naArma(k.PONTAS.Right[d], m)]; return { c, dobra: c[1].clone().sub(c[0]).angleTo(c[3].clone().sub(c[2])) * G }; });
  return { dobras: dedos.slice(1).map(({ c }) => c[1].z + RAIO - quina), folga: Math.max(...pele.slice(1).flat().map((l) => Math.min(...l.map((p) => k.perto(p, punho))))), fecha: Math.min(...dedos.slice(1).map((x) => x.dobra)), indicador: dedos[0].dobra, polegar: k.naArma(k.PONTAS.Right[4], m).x };
}

export function placar() { const linhas = [], falhas = []; return { regra(nome, ok, txt) { linhas.push(`${ok ? 'ok' : 'XX'} ${nome} ${txt}`); if (!ok) falhas.push(nome); }, fecha() { console.log(linhas.join('\n')); console.log(falhas.length ? `REPROVADO: ${[...new Set(falhas)].join(', ')}` : 'APROVADO'); process.exit(falhas.length ? 1 : 0); } }; }
