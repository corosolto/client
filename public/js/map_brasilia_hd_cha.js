/* Salão da casa de chá: mesas, cadeiras, balcão servido, pendentes, painel de azulejo e parede de ripas. A posição vem da planta. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uvEmMetros } from './map_brasilia_hd_chao.js';

const CHAO = -1.7, FORRO = 1.5, BALCAO = -0.52;
const sorte = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const torno = (perfil, lados) => new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), lados);
const haste = (a, b, r0, r1, lados = 10) => {
  const de = new THREE.Vector3(...a), ate = new THREE.Vector3(...b), eixo = ate.clone().sub(de), geo = new THREE.CylinderGeometry(r1, r0, eixo.length(), lados);
  return geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), eixo.clone().normalize())).translate(...de.add(ate).multiplyScalar(0.5).toArray());
};
/* Caixa de quina arredondada, assentada em y = 0. */
function tijolo(larg, alto, fundo, r = 0.01) {
  const f = new THREE.Shape(), x = larg / 2 - r, z = fundo / 2 - r;
  f.absarc(x, z, r, 0, Math.PI / 2); f.absarc(-x, z, r, Math.PI / 2, Math.PI); f.absarc(-x, -z, r, Math.PI, 1.5 * Math.PI); f.absarc(x, -z, r, 1.5 * Math.PI, 2 * Math.PI);
  const b = Math.min(r * 0.6, alto / 4); return new THREE.ExtrudeGeometry(f, { depth: alto - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 4 }).rotateX(-Math.PI / 2).translate(0, b, 0);
}

/* Concha de compensado curvado, da beira do assento ao topo do encosto: [z, y, meia largura]. */
const CONCHA = [[0.215, 0.43, 0.165], [0.2, 0.45, 0.2], [0.1, 0.456, 0.218], [-0.05, 0.441, 0.213], [-0.15, 0.44, 0.195], [-0.205, 0.475, 0.172], [-0.235, 0.55, 0.165], [-0.262, 0.65, 0.19], [-0.283, 0.74, 0.203], [-0.293, 0.79, 0.19], [-0.297, 0.815, 0.15]];
function concha() {
  const curva = new THREE.CatmullRomCurve3(CONCHA.map((p) => new THREE.Vector3(...p))), N = 30, M = 12, GROSSA = 0.011, pos = [], idx = [], linha = [];
  for (let i = 0; i <= N; i++) { const p = curva.getPoint(i / N), t = curva.getTangent(i / N), n = new THREE.Vector2(t.y, -t.x).normalize(), encosto = Math.max(0, Math.min(1, (p.y - 0.46) / 0.12)); linha.push({ p, n, encosto }); }
  const ponto = ({ p, n, encosto }, u, lado) => [p.z * u, p.y + 0.014 * u * u * (1 - encosto) - lado * GROSSA * n.y, p.x + 0.04 * u * u * encosto - lado * GROSSA * n.x];
  for (const lado of [0, 1]) {
    const base = pos.length / 3;
    for (const l of linha) for (let j = 0; j <= M; j++) pos.push(...ponto(l, j / M * 2 - 1, lado));
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = base + i * (M + 1) + j, b = a + M + 1; idx.push(...(lado ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); }
  }
  const beira = [...linha.map((l) => [l, -1]), ...Array.from({ length: M - 1 }, (_, j) => [linha[N], (j + 1) / M * 2 - 1]), ...linha.map((l) => [l, 1]).reverse(), ...Array.from({ length: M - 1 }, (_, j) => [linha[0], 1 - (j + 1) / M * 2])], base = pos.length / 3;
  for (const [l, u] of beira) pos.push(...ponto(l, u, 0), ...ponto(l, u, 1));
  beira.forEach((_, k) => { const a = base + 2 * k, b = base + 2 * ((k + 1) % beira.length); idx.push(a, a + 1, b, b, a + 1, b + 1); });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
const pesDaCadeira = () => mergeGeometries([[1, 1], [-1, 1], [1, -1], [-1, -1]].flatMap(([x, z]) => [haste([0.13 * x, 0.436, z > 0 ? 0.12 : -0.11], [0.2 * x, 0, z > 0 ? 0.2 : -0.23], 0.011, 0.008)]).concat(haste([-0.13, 0.434, 0.12], [0.13, 0.434, 0.12], 0.008, 0.008), haste([-0.13, 0.43, -0.11], [0.13, 0.43, -0.11], 0.008, 0.008)));

const TAMPO = [[0, 0.715], [0.35, 0.715], [0.4, 0.721], [0.418, 0.731], [0.42, 0.738], [0.417, 0.744], [0.41, 0.747], [0, 0.747]];
const PEDESTAL = [[0.25, 0], [0.254, 0.004], [0.25, 0.009], [0.2, 0.02], [0.09, 0.05], [0.043, 0.12], [0.03, 0.24], [0.028, 0.4], [0.034, 0.54], [0.06, 0.64], [0.12, 0.695], [0.19, 0.715]];
const XICARA = [[0, 0.004], [0.02, 0], [0.026, 0.004], [0.036, 0.02], [0.042, 0.045], [0.043, 0.06], [0.041, 0.06], [0.038, 0.045], [0.03, 0.02], [0, 0.012]], PIRES = [[0, 0.001], [0.04, 0.001], [0.07, 0.011], [0.072, 0.014], [0.068, 0.014], [0.04, 0.006], [0, 0.006]];
const BULE = [[0, 0], [0.05, 0], [0.056, 0.006], [0.08, 0.05], [0.083, 0.08], [0.07, 0.115], [0.045, 0.135], [0.043, 0.14], [0.03, 0.15], [0.008, 0.156], [0.007, 0.162], [0.013, 0.17], [0.011, 0.18], [0, 0.183]];
const xicara = () => mergeGeometries([torno(XICARA, 20).translate(0, 0.006, 0), new THREE.TorusGeometry(0.016, 0.0038, 6, 14).translate(0.05, 0.043, 0)].map((g) => g.toNonIndexed()));
const bule = () => mergeGeometries([torno(BULE, 28), haste([0.066, 0.05, 0], [0.135, 0.125, 0], 0.017, 0.008), new THREE.TorusGeometry(0.038, 0.006, 8, 18).translate(-0.092, 0.08, 0)].map((g) => g.toNonIndexed()));
const pilha = (n) => mergeGeometries(Array.from({ length: n }, (_, k) => torno(XICARA, 18).translate(0, 0.036 * k, 0)));

/* Azulejo de 20 cm com uma folha de chá em diagonal, virada ao acaso: desenho próprio, feito no shader para não perder o fio de perto. */
const AZULEJO = `#include <map_fragment>
vec2 q = vNoAzulejo.xy / 0.2, id = floor(q), f = fract(q); float s = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453), t = fract(s * 57.31), fio = max(fwidth(q.x) + fwidth(q.y), 0.004) * 0.6;
if (s > 0.5) f.x = 1.0 - f.x;
float folha = max(length(f - vec2(0.0, 1.0)), length(f - vec2(1.0, 0.0))), dentro = smoothstep(0.93 + fio, 0.93 - fio, folha), nervo = smoothstep(fio, -fio, abs(f.x - f.y) - 0.016) * smoothstep(0.86, 0.7, max(f.x, f.y)) * step(0.14, min(f.x, f.y)), junta = smoothstep(0.012 + fio, 0.012 - 0.3 * fio, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
vec3 tinta = t < 0.14 ? vec3(0.2, 0.36, 0.5) : vec3(0.014, 0.075, 0.24); if (t > 0.92) dentro = 0.0;
diffuseColor.rgb = mix(mix(vec3(0.7, 0.7, 0.66), tinta, dentro * (1.0 - nervo)) * (0.95 + 0.1 * fract(s * 91.7)), vec3(0.36, 0.35, 0.32), junta);`;
export function azulejo(base) {
  const m = base.clone(); Object.assign(m, { name: 'hd-azulejo', map: null, normalMap: null, roughnessMap: null, metalnessMap: null, roughness: 0.22, metalness: 0 }); m.color.setRGB(1, 1, 1);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoAzulejo;').replace('#include <project_vertex>', '#include <project_vertex>\nvNoAzulejo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoAzulejo;').replace('#include <map_fragment>', AZULEJO)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + 0.02 * (vec3(s, t, fract(t * 13.7)) - 0.5));');
  };
  m.customProgramCacheKey = () => 'hd-azulejo'; return m;
}

/* Sombra de contato: sem ela o móvel boiava no piso polido, onde o sol não entra. [x, z, meia largura, meio fundo, força] */
function pousos(lista) {
  const pos = [], cor = [], idx = [], L = 28, ANEIS = [[0, 1], [0.55, 0.75], [0.8, 0.28], [1, 0]];
  for (const [x, z, rx, rz, forca] of lista) {
    const base = pos.length / 3;
    for (const [r, a] of ANEIS) for (let k = 0; k < L; k++) { const c = Math.cos(k / L * 2 * Math.PI), s = Math.sin(k / L * 2 * Math.PI), quina = 1 / Math.max(Math.abs(c), Math.abs(s)) ** 0.7; pos.push(x + c * r * rx * quina, CHAO + 0.004, z + s * r * rz * quina); cor.push(0, 0, 0, a * forca); }
    for (let a = 0; a + 1 < ANEIS.length; a++) for (let k = 0; k < L; k++) { const p = base + a * L + k, q = base + a * L + (k + 1) % L; idx.push(p, q, p + L, q, q + L, p + L); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 4)); geo.setIndex(idx); return geo;
}

/* `volumes` é o salão da planta: mesa é cilindro de mármore; armário, a caixa de madeira; as paredes de destaque são as duas divisórias da casa. */
export function salaoDeCha(volumes, divisorias, kit, eletrica) {
  const partes = new Map(), manchas = [], ponha = (mat, geo, x = 0, y = 0, z = 0, ang = 0) => { if (!partes.has(mat)) partes.set(mat, []); const g = geo.index ? geo.toNonIndexed() : geo; if (ang) g.rotateY(ang); g.translate(x, y, z); if (!g.attributes.normal) g.computeVertexNormals(); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n); partes.get(mat).push(g); };
  /* Louça branca em tampo branco sumia: o pires é azul. */
  const serve = (x, y, z, ang) => { ponha('esmalte', torno(PIRES, 24), x, y, z, ang); ponha('louca', xicara(), x, y, z, ang); };
  const mesas = volumes.filter((v) => v.forma === 'cilindro' && v.mat === 'branco'), armario = volumes.find((v) => v.forma === 'caixa' && v.mat === 'madeira' && v.z1 - v.z0 > 3);
  mesas.forEach(({ x, z }, m) => {
    ponha('marmore-polido', torno(TAMPO, 56), x, CHAO, z); ponha('inox', torno(PEDESTAL, 36), x, CHAO, z); manchas.push([x, z, 0.5, 0.5, 0.55]);
    for (const lado of [1, -1]) {
      const torta = (sorte(m, lado) - 0.5) * 0.5, longe = 0.58 + 0.08 * sorte(m + 9, lado), px = x + (sorte(m + 4, lado) - 0.5) * 0.12, pz = z + lado * longe, ang = (lado > 0 ? Math.PI : 0) + torta;
      ponha('madeira', concha(), px, CHAO, pz, ang); ponha('escuro', pesDaCadeira(), px, CHAO, pz, ang); manchas.push([px, pz, 0.32, 0.34, 0.42]);
      if (sorte(m + 2, lado) > 0.25) serve(x + (sorte(m, lado + 5) - 0.5) * 0.2, CHAO + 0.747, z + lado * 0.24, sorte(m, lado) * 6);
    }
    if (m % 2 === 0) ponha('esmalte', bule(), x + 0.08, CHAO + 0.747, z + 0.02, m * 1.3 + 0.4); else ponha('inox', torno([[0, 0], [0.03, 0], [0.034, 0.05], [0.036, 0.075], [0.02, 0.082], [0, 0.084]], 20), x - 0.05, CHAO + 0.747, z);
  });
  const { x0, x1, y1, z0, z1 } = armario, fundo = x1 - x0, meio = (x0 + x1) / 2, portas = Math.round((z1 - z0) / 0.85), larga = (z1 - z0) / portas;
  manchas.push([meio, (z0 + z1) / 2, fundo / 2 + 0.2, (z1 - z0) / 2 + 0.2, 0.6]);
  ponha('escuro', tijolo(fundo - 0.06, y1 - CHAO - 0.05, z1 - z0 - 0.02, 0.004), meio + 0.02, CHAO, (z0 + z1) / 2);
  for (let k = 0; k < portas; k++) { const z = z0 + (k + 0.5) * larga; ponha('madeira', tijolo(0.022, y1 - CHAO - 0.17, larga - 0.008, 0.004), x0 + 0.011, CHAO + 0.09, z); ponha('inox', haste([x0 - 0.022, y1 - 0.13, z - 0.11], [x0 - 0.022, y1 - 0.13, z + 0.11], 0.006, 0.006, 8)); for (const s of [-0.1, 0.1]) ponha('inox', haste([x0 + 0.004, y1 - 0.13, z + s], [x0 - 0.022, y1 - 0.13, z + s], 0.004, 0.004, 6)); }
  ponha('marmore-polido', tijolo(fundo + 0.03, 0.04, z1 - z0 + 0.04, 0.006), meio - 0.015, y1 - 0.04, (z0 + z1) / 2);
  const noArmario = (mat, geo, z, dx = 0, ang = 0) => ponha(mat, geo, meio + dx, y1, z, ang);
  noArmario('inox', tijolo(0.4, 0.1, 0.72, 0.02), 0.9); noArmario('inox', tijolo(0.24, 0.42, 0.7, 0.025), 0.9, 0.07); noArmario('inox', tijolo(0.42, 0.1, 0.74, 0.025).translate(0, 0.36, 0), 0.9); noArmario('escuro', tijolo(0.16, 0.012, 0.6, 0.004).translate(-0.11, 0.1, 0), 0.9);
  for (const s of [-0.17, 0.17]) { noArmario('inox', torno([[0, 0.255], [0.034, 0.255], [0.036, 0.262], [0.036, 0.3], [0.03, 0.36], [0, 0.36]], 20), 0.9 + s, -0.1); noArmario('escuro', haste([-0.12, 0.27, 0], [-0.25, 0.262, 0], 0.012, 0.014), 0.9 + s, 0, s); }
  for (let k = 0; k < 4; k++) noArmario('louca', pilha(3 + k % 2), 0.66 + 0.15 * k, 0.02 + 0.04 * (k % 2)); for (const p of partes.get('louca').slice(-4)) p.translate(0, 0.46, 0);
  for (let k = 0; k < 7; k++) { const h = 0.14 + 0.09 * sorte(k, 3), r = 0.045 + 0.015 * sorte(k, 5); noArmario(k % 3 === 1 ? 'madeira' : 'louca', torno([[0, 0], [r, 0], [r * 1.04, 0.01], [r * 1.04, h - 0.03], [r * 0.9, h - 0.012], [r * 0.92, h], [r * 0.3, h + 0.006], [0, h + 0.008]], 24), -2.9 + 0.3 * k + 0.08 * sorte(k), 0.05 * (sorte(k, 8) - 0.5)); }
  for (const [z, n] of [[2.1, 5], [2.32, 4], [2.62, 6], [2.86, 3]]) noArmario('louca', pilha(n), z, 0.06); noArmario('esmalte', bule(), 3.12, 0, 2);
  for (const [z, dx] of [[-2.9, 0.1], [-2.55, 0], [0.4, 0.16], [2.6, 0.05]]) serve(43.75 + dx, BALCAO, z, z * 7); ponha('esmalte', bule(), 43.9, BALCAO, 2.25, 0.8);
  for (let k = 0; k < 5; k++) { const z = 3.6 - 1.8 * k; ponha('luz', new THREE.SphereGeometry(0.125, 32, 20), 44, 0.42, z); ponha('inox', torno([[0, 0.17], [0.012, 0.165], [0.03, 0.13], [0.052, 0.112], [0.054, 0.1]].reverse(), 20), 44, 0.42, z); ponha('escuro', haste([44, 0.58, z], [44, FORRO, z], 0.005, 0.005, 6)); ponha('inox', torno([[0.05, -0.02], [0.05, 0], [0, 0]], 20).translate(0, -0.001, 0), 44, FORRO, z); }
  for (const x of [37.2, 40.6]) for (let z = -15; z <= 15; z += 3) { ponha('luz', new THREE.CircleGeometry(0.06, 24).rotateX(Math.PI / 2), x, FORRO - 0.004, z); ponha('escuro', new THREE.RingGeometry(0.058, 0.078, 28).rotateX(Math.PI / 2), x, FORRO - 0.005, z); }
  const [ripada, ladrilhada] = divisorias, BORDA = 0.035;
  for (const lado of [1, -1]) {
    const face = lado > 0 ? ripada.z1 : ripada.z0, n = Math.round((ripada.x1 - ripada.x0 - 0.04) / 0.078), passo = (ripada.x1 - ripada.x0 - 0.04) / n, alto = FORRO - CHAO - 0.08;
    ponha('escuro', new THREE.BoxGeometry(ripada.x1 - ripada.x0, FORRO - CHAO, 0.012), (ripada.x0 + ripada.x1) / 2, (FORRO + CHAO) / 2, face + lado * 0.006);
    for (let k = 0; k < n; k++) ponha('madeira', new THREE.BoxGeometry(0.046, alto, 0.032 + 0.004 * sorte(k, lado)), ripada.x0 + 0.02 + (k + 0.5) * passo, CHAO + 0.06 + alto / 2, face + lado * 0.028);
    const parede = lado > 0 ? ladrilhada.z1 : ladrilhada.z0, cx = (ladrilhada.x0 + ladrilhada.x1) / 2, L = ladrilhada.x1 - ladrilhada.x0, h = FORRO - CHAO - 0.1;
    ponha('azulejo', new THREE.PlaneGeometry(L - 2 * BORDA, h - BORDA).rotateY(lado > 0 ? 0 : Math.PI), cx, CHAO + 0.1 + (h - BORDA) / 2, parede + lado * 0.016);
    for (const [x, y, w, a] of [[cx, FORRO - BORDA / 2, L, BORDA], [cx, CHAO + 0.05, L, 0.1], [ladrilhada.x0 + BORDA / 2, (CHAO + FORRO) / 2, BORDA, FORRO - CHAO], [ladrilhada.x1 - BORDA / 2, (CHAO + FORRO) / 2, BORDA, FORRO - CHAO]]) ponha('escuro', new THREE.BoxGeometry(w, a, 0.024), x, y, parede + lado * 0.012);
  }

  /* Debaixo da laje ninguém vê o céu: com o panorama da praça, tampo e assento saíam azuis. */
  const lixo = [], grupo = new THREE.Group(), { envMap, envMapIntensity } = kit.material('marmore-polido'), sombra = new THREE.MeshBasicMaterial({ name: 'hd-pouso', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const daSala = (nome, base, muda, cor) => { const m = Object.assign(kit.material(base).clone(), { name: `hd-${nome}`, envMap, envMapIntensity }, muda); if (cor) m.color.setRGB(...cor); lixo.push(m); return m; }, LISO = { map: null, normalMap: null, roughnessMap: null, metalnessMap: null };
  const proprios = {
    madeira: daSala('madeira', 'madeira', {}), louca: daSala('louca', 'marmore', { ...LISO, roughness: 0.2 }, [0.74, 0.73, 0.69]), esmalte: daSala('esmalte', 'marmore', { ...LISO, roughness: 0.16 }, [0.02, 0.085, 0.24]), luz: daSala('luz', 'luz', {}, eletrica ? null : [0.6, 0.57, 0.5]),
    escuro: daSala('escuro', 'aluminio-bronze', { roughness: 0.5 }), inox: daSala('inox', 'aluminio', { metalness: 0.85, roughness: 0.3 }, [0.56, 0.55, 0.53]), azulejo: azulejo(kit.material('marmore')),
  };
  if (!eletrica) proprios.luz.emissive.setRGB(0.62, 0.45, 0.28); lixo.push(proprios.azulejo, sombra); grupo.name = 'hd-peca-salao-cha';
  const METROS = { 'marmore-polido': 7, madeira: 1.1 };
  for (const [nome, geos] of partes) {
    const geo = mergeGeometries(geos); if (METROS[nome]) uvEmMetros(geo, METROS[nome]);
    const o = new THREE.Mesh(geo, proprios[nome] || kit.material(nome)); o.name = `hd-cha-${nome}`; o.receiveShadow = true; grupo.add(o); lixo.push(geo);
  }
  const pouso = new THREE.Mesh(pousos(manchas), sombra); pouso.name = 'hd-cha-pouso'; pouso.userData.nonSolidSurface = true; grupo.add(pouso); lixo.push(pouso.geometry);
  return { grupo, seguraTiro: grupo.children.filter((o) => ['hd-cha-marmore-polido', 'hd-cha-madeira', 'hd-cha-escuro', 'hd-cha-inox', 'hd-cha-azulejo'].includes(o.name)), desfaz() { grupo.removeFromParent(); for (const x of lixo) x.dispose(); } };
}
