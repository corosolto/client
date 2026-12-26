/* Kit favela, horizonte: morro com casario miúdo e mata em volta da arena. Fecha o vazio visto do alto sem tapar o céu.
   As árvores são as fotos CC0 do kit de Brasília (public/models/brasilia-hd/FONTE.md); as casas são uma caixa só, repetida. */
import * as THREE from 'three';
import { ligaTrecho, medeCaixa, ruidoDoKit, sorteio } from './kit_favela_base.js';
import { FACE, PARS } from './kit_favela_paredes.js';
import { cartaSolta } from './map_brasilia_hd_mata.js';

const ARVORES = '/models/brasilia-hd/kit/mata-longe.cor.webp', CASAS = [0x93705c, 0x8a6552, 0xa08672, 0xb9b09c, 0xc4b89e, 0x9aa6a0, 0xad9580, 0xa6a48e, 0x9a968c, 0x94a0a4, 0xc2beb2];
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ACASA = /* glsl */`
${FACE}
{ vec3 cor = diffuseColor.rgb; if (kfDeitada) cor = vec3(0.25, 0.23, 0.20) * mix(0.6, 1.2, kf.larga.r);
  else {
    vec2 c = kf.l + kf.h, id = floor(c / vec2(2.3, 2.75)), p = c - id * vec2(2.3, 2.75); float s = kfSorte(id + floor(vKfP.w * 91.0) + vec2(kfWx * 13.0, 0.0)), px = max(fwidth(c.y), 0.02);
    cor *= mix(0.62, 1.12, kf.larga.r) * (1.0 - 0.35 * exp(-kf.topo / 0.9)); cor = mix(cor, vec3(0.27, 0.245, 0.205), 0.8 * (1.0 - smoothstep(0.16, 0.18 + px, p.y)));
    vec2 v = abs(p - vec2(1.15, 1.6)) - (s < 0.18 ? vec2(0.42, 0.95) : vec2(0.52, 0.48)); float vao = step(s, 0.80) * (1.0 - smoothstep(-px, px, max(v.x, v.y))) * step(1.2, kf.h.x);
    cor = mix(cor, mix(vec3(0.030, 0.034, 0.038), vec3(0.16, 0.19, 0.21), step(0.6, s)), vao * 0.92);
  }
  diffuseColor.rgb = cor; kfAspero = 0.95; }`;
const TERRA = /* glsl */`
{ vec4 g = texture2D(kfRuido, vKfP.xz / 61.0), m = texture2D(kfRuido, vKfP.xz / 9.0); float chao = smoothstep(0.70, 0.84, g.a * 0.7 + m.r * 0.3);
  diffuseColor.rgb = mix(mix(vec3(0.024, 0.038, 0.015), vec3(0.054, 0.070, 0.026), m.r), vec3(0.19, 0.125, 0.075), chao * 0.75) * mix(0.7, 1.25, g.r); float nua = smoothstep(0.80, 0.62, normalize(vKfW).y + 0.12 * (m.r - 0.5)) * smoothstep(20.0, 34.0, vKfP.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.175, 0.155) * mix(0.55, 1.2, m.r), nua); kfAspero = 1.0; }`;

/* `picos`: [rumo em graus, altura, largura em graus]. `pedras`: pães de granito ao longe, [rumo, distância, altura, raio]. Rumo 0 é +x e 90 é +z. */
export function morroDoKit({ planta, picos, leve = false, raio = 62, semente = 77, casas = leve ? 950 : 1900, arvores = leve ? 1000 : 2000, pedras = [] }) {
  const grupo = new THREE.Group(), r = sorteio(semente); grupo.name = 'KF_HORIZONTE'; const pose = new THREE.Object3D(), cor = new THREE.Color();
  const crista = (a) => picos.reduce((h, [rumo, alto, larg]) => { let d = Math.abs(a * 180 / Math.PI - rumo) % 360; if (d > 180) d = 360 - d; return h + alto * Math.exp(-((d / larg) ** 2)); }, 7);
  const onda = (x, z) => Math.sin(x * 0.071 + 1.3) * Math.cos(z * 0.063) + 0.5 * Math.sin(x * 0.17 + z * 0.13);
  const pedra = (x, z) => pedras.reduce((h, [rumo, dist, alto, r0]) => { const g = rumo * Math.PI / 180, q = Math.hypot(x - Math.cos(g) * dist, z - Math.sin(g) * dist) / r0; return h + (q < 1 ? alto * (1 - q ** 3) ** 1.4 : 0); }, 0);
  /* Encosta de perto até a crista e, atrás dela, a serra que esconde a borda do mundo. */
  const altura = (x, z) => { const d = Math.hypot(x, z), a = Math.atan2(z, x), t = suave(raio, 150, d); return -0.7 + crista(a) * t + onda(x, z) * 2.4 * t * (1 - suave(200, 330, d) * 0.5) + suave(190, 330, d) * (24 + 7 * Math.sin(a * 5.3 + 1) + 4 * Math.sin(a * 11.7) - crista(a) * 0.35) + pedra(x, z); };
  const na = leve ? 96 : 160, nr = leve ? 18 : 30, pos = [], idx = [];
  for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = i / na * Math.PI * 2, d = 24 + (345 - 24) * (j / nr) ** 1.5, x = Math.cos(a) * d, z = Math.sin(a) * d; pos.push(x, altura(x, z), z); if (j < nr && i < na) { const k = j * (na + 1) + i; idx.push(k, k + 1, k + na + 1, k + 1, k + na + 2, k + na + 1); } }
  const solo = new THREE.BufferGeometry(); solo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); solo.setIndex(idx); solo.computeVertexNormals(); medeCaixa(solo);
  const terreno = new THREE.Mesh(solo, ligaTrecho(new THREE.MeshStandardMaterial({ name: 'kf-morro', roughness: 1 }), { chave: 'morro', trecho: TERRA, planta })); terreno.name = 'KF_MORRO';
  /* A casa procura encosta e vizinha: o ruído decide a mancha do casario, a grade impede uma dentro da outra. */
  const img = ruidoDoKit().image, mancha = (x, z) => img.data[((((z * 2.6 | 0) % 512 + 512) % 512) * 512 + ((x * 2.6 | 0) % 512 + 512) % 512) * 4 + 3] / 255, ocupada = new Set(), postas = [];
  for (let t = 0; t < casas * 30 && postas.length < casas; t++) {
    const a = r() * Math.PI * 2, d = 33 + 121 * r() ** 0.62, x = Math.cos(a) * d, z = Math.sin(a) * d, h = altura(x, z), chave = `${Math.round(x / 4.4)},${Math.round(z / 4.4)}`;
    if (Math.abs(x) < 32 && Math.abs(z) < 55 || ocupada.has(chave) || mancha(x, z) < 0.36 * suave(48, 72, d) + 0.40 * suave(78, 150, d) - 0.06 * suave(14, 34, crista(a))) continue; ocupada.add(chave);
    postas.push({ x, z, y: h - 1.8, w: 3.8 + 2.6 * r(), h: 1.8 + 2.75 * (1 + Math.floor(r() * r() * 3.6)) + 0.3, d: 3.8 + 2.4 * r(), giro: Math.atan2(-x, -z) + (r() - 0.5) * 0.5, cor: CASAS[Math.floor(r() * CASAS.length)] });
  }
  const caixa = medeCaixa(new THREE.BoxGeometry(1, 1, 1)), casario = new THREE.InstancedMesh(caixa, ligaTrecho(new THREE.MeshStandardMaterial({ name: 'kf-casario', roughness: 0.95 }), { chave: 'casario', pars: PARS, trecho: ACASA, planta }), postas.length); casario.name = 'KF_CASARIO';
  const tanques = postas.filter((_, k) => k % 3 === 0), azul = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.62, 1.1, leve ? 6 : 9), new THREE.MeshStandardMaterial({ name: 'kf-tanque', color: 0x34597a, roughness: 0.6 }), tanques.length); azul.name = 'KF_TANQUES';
  postas.forEach((c, k) => { pose.position.set(c.x, c.y + c.h / 2, c.z); pose.rotation.set(0, c.giro, 0); pose.scale.set(c.w, c.h, c.d); pose.updateMatrix(); casario.setMatrixAt(k, pose.matrix); casario.setColorAt(k, cor.setHex(c.cor).multiplyScalar(0.72 + 0.4 * r())); });
  tanques.forEach((c, k) => { pose.position.set(c.x, c.y + c.h + 0.5, c.z); pose.rotation.set(0, 0, 0); pose.scale.setScalar(0.9 + 0.4 * r()); pose.updateMatrix(); azul.setMatrixAt(k, pose.matrix); });
  grupo.add(terreno, casario, azul);
  if (typeof document !== 'undefined') {
    const foto = new THREE.TextureLoader().load(ARVORES); foto.flipY = false; foto.colorSpace = THREE.SRGBColorSpace; foto.anisotropy = 4;
    const carta = new THREE.BufferGeometry(), u1 = 335 / 2048, v0 = 0.003, v1 = 384 / 1536; carta.setAttribute('position', new THREE.Float32BufferAttribute([-6.6, 0, 0, 6.6, 0, 0, 6.6, 15.2, 0, -6.6, 15.2, 0], 3)); carta.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); carta.setAttribute('uv', new THREE.Float32BufferAttribute([0.0005, v1, u1, v1, u1, v0, 0.0005, v0], 2)); carta.setIndex([0, 1, 2, 0, 2, 3]);
    const mata = new THREE.InstancedMesh(carta, cartaSolta(new THREE.MeshStandardMaterial({ name: 'kf-mata', map: foto, alphaTest: 0.42, roughness: 1, color: 0xc4c8b4, vertexColors: false })), arvores); mata.name = 'KF_MATA'; let n = 0;
    for (let t = 0; t < arvores * 12 && n < arvores; t++) { const a = r() * Math.PI * 2, d = 36 + 262 * r() ** 0.85, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 34 && Math.abs(z) < 57 || ocupada.has(`${Math.round(x / 4.4)},${Math.round(z / 4.4)}`)) continue; const s = 0.55 + 0.5 * r(); pose.position.set(x, altura(x, z) - 4.6 * s, z); pose.rotation.set(0, 0, 0); pose.scale.setScalar(s); pose.updateMatrix(); mata.setMatrixAt(n, pose.matrix); mata.setColorAt(n++, cor.setScalar(0.62 + 0.45 * r())); }
    mata.count = n; grupo.add(mata);
  }
  grupo.traverse((o) => { o.userData.nonSolidSurface = true; o.userData.kfAltura = altura; if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } });
  return grupo;
}
