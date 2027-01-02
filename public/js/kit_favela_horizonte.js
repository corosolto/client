/* Kit favela, horizonte: morro com casario miúdo e mata em volta da arena. Fecha o vazio visto do alto sem tapar o céu.
   As árvores são as fotos CC0 do kit de Brasília (public/models/brasilia-hd/FONTE.md); as casas são uma caixa só, repetida. */
import * as THREE from 'three';
import { ligaTrecho, medeCaixa, ruidoDoKit, sorteio } from './kit_favela_base.js';
import { FACE, PARS } from './kit_favela_paredes.js';
import { cartaSolta } from './map_brasilia_hd_mata.js';

const ARVORES = '/models/brasilia-hd/kit/mata-longe.cor.webp', CASAS = [0xa0593c, 0x9a5236, 0xab6a4a, 0x8f5a42, 0xb08a66, 0xb9b09c, 0xc4b08c, 0x9aa89c, 0xb98f6a, 0xa8a088, 0xc2b8a2];
const TELHAS = [0x8a4f38, 0x7a4432, 0x9a5f45, 0x77746c, 0x8b877c, 0x66635c];
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ACASA = /* glsl */`
${FACE}
{ vec3 cor = diffuseColor.rgb; if (kfDeitada) cor = vec3(0.25, 0.23, 0.20) * mix(0.6, 1.2, kf.larga.r);
  else {
    /* Cada casa tem o próprio passo, tamanho e altura de janela; metade dos vãos fica cega. Sem isso o morro vira tabuleiro. */
    float dono = floor(vKfP.w * 977.0), d1 = kfSorte(vec2(dono, 3.0)), d2 = kfSorte(vec2(dono, 8.0)); vec2 T = vec2(mix(1.9, 3.7, d1), 2.75), c = kf.l + kf.h + vec2(d2 * 1.7, 0.0), id = floor(c / T), p = c - id * T;
    float s = kfSorte(id + dono + vec2(kfWx * 13.0, 0.0)), s2 = fract(s * 71.3), px = max(fwidth(c.y), 0.02);
    cor *= mix(0.62, 1.12, kf.larga.r) * (1.0 - 0.45 * exp(-kf.topo / 0.9)) * mix(0.7, 1.0, smoothstep(0.0, 2.2, kf.l.y + kf.h.y)); cor = mix(cor, vec3(0.27, 0.245, 0.205), 0.8 * step(0.55, d2) * (1.0 - smoothstep(0.16, 0.18 + px, p.y)));
    vec2 v = abs(p - vec2(T.x * mix(0.38, 0.62, s2), 1.55 + 0.25 * (d1 - 0.5))) - (s < 0.10 ? vec2(0.40, 0.98) : vec2(mix(0.30, 0.62, s2), mix(0.30, 0.55, d1))); float vao = step(s, 0.52) * (1.0 - smoothstep(-px, px, max(v.x, v.y))) * step(1.2, kf.h.x) * step(0.35, min(p.x, T.x - p.x) + 0.3);
    cor = mix(cor, mix(vec3(0.030, 0.032, 0.034), vec3(0.085, 0.080, 0.070), step(0.36, s)), vao * 0.85);
  }
  diffuseColor.rgb = cor; kfAspero = 0.95; totalEmissiveRadiance += cor * vec3(0.17, 0.15, 0.13); }`;
const TERRA = /* glsl */`
{ vec4 g = texture2D(kfRuido, vKfP.xz / 61.0), m = texture2D(kfRuido, vKfP.xz / 9.0); float chao = smoothstep(0.70, 0.84, g.a * 0.7 + m.r * 0.3);
  diffuseColor.rgb = mix(mix(vec3(0.024, 0.038, 0.015), vec3(0.054, 0.070, 0.026), m.r), vec3(0.19, 0.125, 0.075), chao * 0.75) * mix(0.7, 1.25, g.r); vec3 N = normalize(vKfW); float nua = smoothstep(0.86, 0.70, N.y + 0.20 * (m.r - 0.5)) * smoothstep(18.0, 32.0, vKfP.y + 14.0 * (g.r - 0.5));
  /* Granito: água escura descendo em faixa pela face e mata agarrada onde a pedra deita. */
  float corre = dot(vKfP.xz, normalize(vec2(-N.z, N.x) + 1e-4)); vec2 faixa = texture2D(kfRuido, vec2(corre / 74.0, vKfP.y / 420.0)).ra; float risco = texture2D(kfRuido, vec2(corre / 23.0, vKfP.y / 260.0 + 0.4)).r;
  vec3 pedra = mix(vec3(0.060, 0.055, 0.052), vec3(0.34, 0.295, 0.25), smoothstep(0.30, 0.68, 0.55 * faixa.x + 0.45 * risco)) * mix(0.7, 1.15, m.r); pedra = mix(pedra, vec3(0.040, 0.052, 0.022), smoothstep(0.60, 0.70, faixa.y * 0.6 + m.a * 0.4) * 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, pedra, nua); kfAspero = 1.0; }`;

/* `picos`: [rumo em graus, altura, largura em graus]. `pedras`: pães de granito ao longe, [rumo, distância, altura, raio]. Rumo 0 é +x e 90 é +z.
   `arena`: meia largura e meio comprimento onde não nasce casa. `vazio` tira ou aumenta os terrenos baldios; `base` é a altura da crista fora dos picos; `cores` é a tinta do casario e `telhado` a das telhas. */
export function morroDoKit({ planta, picos, leve = false, arena = [32, 55], vazio = 1, base = 7, cores = CASAS, telhado: barros = TELHAS, raio = 62, semente = 77, casas = leve ? 950 : 1900, arvores = leve ? 1000 : 2000, pedras = [] }) {
  const grupo = new THREE.Group(), r = sorteio(semente); grupo.name = 'KF_HORIZONTE'; const pose = new THREE.Object3D(), cor = new THREE.Color();
  const crista = (a) => picos.reduce((h, [rumo, alto, larg]) => { let d = Math.abs(a * 180 / Math.PI - rumo) % 360; if (d > 180) d = 360 - d; return h + alto * Math.exp(-((d / larg) ** 2)); }, base);
  const onda = (x, z) => Math.sin(x * 0.071 + 1.3) * Math.cos(z * 0.063) + 0.5 * Math.sin(x * 0.17 + z * 0.13);
  const pedra = (x, z) => pedras.reduce((h, [rumo, dist, alto, r0]) => { const g = rumo * Math.PI / 180, dx = x - Math.cos(g) * dist, dz = z - Math.sin(g) * dist, a = Math.atan2(dz, dx), q = Math.hypot(dx, dz) / (r0 * (1 + 0.16 * Math.sin(a * 2 + rumo) + 0.09 * Math.sin(a * 5 + rumo * 3))); return h + (q < 1 ? alto * (1 - q ** 2.4) ** 1.2 * (0.90 + 0.10 * Math.sin(dx * 0.11 + rumo) * Math.cos(dz * 0.09)) : 0); }, 0);
  /* Encosta de perto até a crista e, atrás dela, a serra que esconde a borda do mundo. */
  const altura = (x, z) => { const d = Math.hypot(x, z), a = Math.atan2(z, x), t = suave(raio, 150, d); return -0.7 + crista(a) * t + onda(x, z) * 2.4 * t * (1 - suave(200, 330, d) * 0.5) + suave(190, 330, d) * (24 + 7 * Math.sin(a * 5.3 + 1) + 4 * Math.sin(a * 11.7) - crista(a) * 0.35) + pedra(x, z); };
  const na = leve ? 96 : 160, nr = leve ? 18 : 30, pos = [], idx = [];
  for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = i / na * Math.PI * 2, d = 24 + (345 - 24) * (j / nr) ** 1.5, x = Math.cos(a) * d, z = Math.sin(a) * d; pos.push(x, altura(x, z), z); if (j < nr && i < na) { const k = j * (na + 1) + i; idx.push(k, k + 1, k + na + 1, k + 1, k + na + 2, k + na + 1); } }
  const solo = new THREE.BufferGeometry(); solo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); solo.setIndex(idx); solo.computeVertexNormals(); medeCaixa(solo);
  const terreno = new THREE.Mesh(solo, ligaTrecho(new THREE.MeshStandardMaterial({ name: 'kf-morro', roughness: 1 }), { chave: 'morro', trecho: TERRA, planta })); terreno.name = 'KF_MORRO';
  /* A casa procura encosta e vizinha: o ruído decide a mancha do casario, a grade impede uma dentro da outra. */
  const img = ruidoDoKit().image, mancha = (x, z) => img.data[((((z * 2.6 | 0) % 512 + 512) % 512) * 512 + ((x * 2.6 | 0) % 512 + 512) % 512) * 4 + 3] / 255, ocupada = new Set(), postas = [], perto = new Map(), celula = (x, z) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
  const cabe = (x, z, raioCasa) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of perto.get(celula(x + i * 8, z + j * 8)) || []) if (Math.hypot(c.x - x, c.z - z) < (c.raio + raioCasa) * 0.80) return false; return true; };
  for (let t = 0; t < casas * 30 && postas.length < casas; t++) {
    const a = r() * Math.PI * 2, d = 33 + 121 * r() ** 0.62, x = Math.cos(a) * d, z = Math.sin(a) * d, h = altura(x, z), chave = `${Math.round(x / 4.4)},${Math.round(z / 4.4)}`, w = 3.2 + 4.2 * r() ** 1.5, f = 3.2 + 3.2 * r() ** 1.3, raioCasa = (w + f) / 4;
    if (Math.abs(x) < arena[0] && Math.abs(z) < arena[1] || !cabe(x, z, raioCasa) || mancha(x, z) < vazio * (0.36 * suave(48, 72, d) + 0.40 * suave(78, 150, d) - 0.06 * suave(14, 34, crista(a)))) continue; ocupada.add(chave);
    const c = { x, z, y: h - 1.8, w, h: 1.8 + 2.75 * (1 + Math.floor(r() * r() * 3.6)) + 0.3 + 0.7 * r(), d: f, giro: Math.atan2(-x, -z) + (r() - 0.5) * 1.5, cor: cores[Math.floor(r() * cores.length)], raio: raioCasa, topo: r() < 0.38 ? 'telha' : 'laje' }, k = celula(x, z); perto.set(k, [...(perto.get(k) || []), c]); postas.push(c);
    /* Puxadinho: o andar de cima começado num canto da laje. */
    if (c.topo === 'laje' && r() < 0.42) { const l = w * (0.42 + 0.25 * r()), p = f * (0.45 + 0.3 * r()), u = (w - l) / 2 * (r() < 0.5 ? -1 : 1), v = (f - p) / 2 * (r() < 0.5 ? -1 : 1), s = Math.sin(c.giro), o = Math.cos(c.giro); c.topo = 'cheio'; postas.push({ ...c, x: x + u * o + v * s, z: z - u * s + v * o, y: c.y + c.h, w: l, d: p, h: 2.2 + 0.6 * r(), topo: r() < 0.5 ? 'telha' : 'laje', cor: r() < 0.5 ? c.cor : cores[Math.floor(r() * cores.length)] }); }
  }
  const caixa = medeCaixa(new THREE.BoxGeometry(1, 1, 1)), casario = new THREE.InstancedMesh(caixa, ligaTrecho(new THREE.MeshStandardMaterial({ name: 'kf-casario', roughness: 0.95 }), { chave: 'casario', pars: PARS, trecho: ACASA, planta }), postas.length); casario.name = 'KF_CASARIO';
  const tanques = postas.filter((c, k) => c.topo === 'laje' && k % 2 === 0), telhas = postas.filter((c) => c.topo === 'telha'), azul = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.62, 1.1, leve ? 6 : 9), new THREE.MeshStandardMaterial({ name: 'kf-tanque', color: 0x34597a, roughness: 0.6 }), tanques.length); azul.name = 'KF_TANQUES';
  postas.forEach((c, k) => { pose.position.set(c.x, c.y + c.h / 2, c.z); pose.rotation.set(0, c.giro, 0); pose.scale.set(c.w, c.h, c.d); pose.updateMatrix(); casario.setMatrixAt(k, pose.matrix); casario.setColorAt(k, cor.setHex(c.cor).multiplyScalar(0.72 + 0.4 * r())); });
  tanques.forEach((c, k) => { pose.position.set(c.x, c.y + c.h + 0.5, c.z); pose.rotation.set(0, 0, 0); pose.scale.setScalar(0.9 + 0.4 * r()); pose.updateMatrix(); azul.setMatrixAt(k, pose.matrix); });
  /* Telhado de duas águas, com beiral: um prisma só, esticado em cada casa. */
  const agua = new THREE.BufferGeometry(); agua.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 1, 0, -0.5, 0, 0.5, 0.5, 1, 0, -0.5, 1, 0, 0.5, 0, -0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 0, -0.5, -0.5, 1, 0, 0.5, 1, 0, 0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0], 3)); agua.computeVertexNormals();
  const telhado = new THREE.InstancedMesh(agua, new THREE.MeshStandardMaterial({ name: 'kf-telhado-longe', roughness: 0.95 }), telhas.length); telhado.name = 'KF_TELHADOS';
  telhas.forEach((c, k) => { pose.position.set(c.x, c.y + c.h - 0.02, c.z); pose.rotation.set(0, c.giro, 0); pose.scale.set(c.w + 0.7, 0.55 + 0.75 * r(), c.d + 0.8); pose.updateMatrix(); telhado.setMatrixAt(k, pose.matrix); telhado.setColorAt(k, cor.setHex(barros[Math.floor(r() * barros.length)]).multiplyScalar(0.7 + 0.5 * r())); });
  grupo.add(terreno, casario, telhado, azul);
  if (typeof document !== 'undefined') {
    const foto = new THREE.TextureLoader().load(ARVORES); foto.flipY = false; foto.colorSpace = THREE.SRGBColorSpace; foto.anisotropy = 4;
    const carta = new THREE.BufferGeometry(), u1 = 335 / 2048, v0 = 0.003, v1 = 384 / 1536; carta.setAttribute('position', new THREE.Float32BufferAttribute([-6.6, 0, 0, 6.6, 0, 0, 6.6, 15.2, 0, -6.6, 15.2, 0], 3)); carta.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); carta.setAttribute('uv', new THREE.Float32BufferAttribute([0.0005, v1, u1, v1, u1, v0, 0.0005, v0], 2)); carta.setIndex([0, 1, 2, 0, 2, 3]);
    const mata = new THREE.InstancedMesh(carta, cartaSolta(new THREE.MeshStandardMaterial({ name: 'kf-mata', map: foto, alphaTest: 0.42, roughness: 1, color: 0xc4c8b4, vertexColors: false })), arvores); mata.name = 'KF_MATA'; let n = 0;
    for (let t = 0; t < arvores * 12 && n < arvores; t++) { const a = r() * Math.PI * 2, d = 36 + 262 * r() ** 0.85, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < arena[0] + 2 && Math.abs(z) < arena[1] + 2 || ocupada.has(`${Math.round(x / 4.4)},${Math.round(z / 4.4)}`)) continue; const s = 0.55 + 0.5 * r(); pose.position.set(x, altura(x, z) - 4.6 * s, z); pose.rotation.set(0, 0, 0); pose.scale.setScalar(s); pose.updateMatrix(); mata.setMatrixAt(n, pose.matrix); mata.setColorAt(n++, cor.setScalar(0.62 + 0.45 * r())); }
    mata.count = n; grupo.add(mata);
  }
  grupo.traverse((o) => { o.userData.nonSolidSurface = true; o.userData.kfAltura = altura; if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } });
  return grupo;
}
