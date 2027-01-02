/* Invasão do Morro: pele do que fica fora da arena. Casa a casa com vão próprio, encosta com terra à mostra e serra de granito. */
import * as THREE from 'three';
import { ligaTrecho, medeCaixa } from './kit_favela_base.js';
import { FACE, PARS } from './kit_favela_paredes.js';

/* A cor já entrou no trecho; o passo comum pintaria o vidro e a pedra também. */
const semCor = (m) => { const liga = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { liga.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', ''); }; return m; };
/* Os vãos cabem inteiros na parede: a conta parte da largura da casa e desce da laje, andar por andar. */
const CASA = /* glsl */`
${FACE}
{ vec3 cor = vColor; float dono = floor(vKfP.w * 977.0), a = kfSorte(vec2(dono, 3.0)), b = kfSorte(vec2(dono, 8.0)), c = kfSorte(vec2(dono, 21.0)), px = max(fwidth(kf.l.x) + fwidth(vKfP.y), 0.01);
  if (kfDeitada) { vec2 q = vKfH.xz - abs(vKfL.xz); float beira = 1.0 - smoothstep(0.18, 0.2 + px, min(q.x, q.y)), onda = 0.5 + 0.5 * cos(vKfL.x * 24.0); vec3 laje = vec3(0.235, 0.22, 0.195) * mix(0.65, 1.2, kf.larga.r), zinco = vec3(0.25, 0.235, 0.22) * mix(0.75, 1.1, kf.larga.r) * mix(1.0, mix(0.7, 1.1, onda), 1.0 - smoothstep(0.05, 0.2, px));
    cor = a < 0.35 ? mix(zinco, vec3(0.20, 0.085, 0.045), step(0.2, a) * 0.8) : mix(laje, laje * 1.35, beira); }
  else {
    float larg = kf.h.x * 2.0, n = max(1.0, floor(larg / mix(1.9, 3.1, a))), T = larg / n, u = kf.l.x + kf.h.x, col = min(floor(u / T), n - 1.0), andar = floor(kf.topo / 2.8), y = kf.topo - andar * 2.8;
    float s = kfSorte(vec2(col + 17.0 * kfWx + 5.0 * sign(vKfW.x + vKfW.z), andar + dono)), s2 = fract(s * 71.3), s3 = fract(s * 193.1), tijolo = step(0.72, c) * step(b * 3.0, andar + 1.0);
    vec2 meio = vec2(mix(0.34, 0.66, b) * mix(0.8, 1.15, s2), mix(0.36, 0.62, c)), p = vec2(u - (col + 0.5) * T + (s3 - 0.5) * 0.35, y - 1.42); meio.x = min(meio.x, T * 0.36);
    cor = mix(cor, vec3(0.36, 0.125, 0.06) * mix(0.8, 1.1, kf.miuda.r), tijolo); cor *= mix(0.66, 1.14, kf.larga.r) * mix(0.9, 1.06, kf.miuda.r);
    float viga = step(0.35, a) * (1.0 - smoothstep(0.17, 0.17 + px, y)); cor = mix(cor, vec3(0.27, 0.25, 0.22), viga * 0.85); cor *= 1.0 - 0.38 * exp(-kf.topo / 1.1) * smoothstep(0.3, 0.7, texture2D(kfRuido, vec2(kf.q.x / 3.1 + a, kf.q.y / 25.0)).r);
    float cai = smoothstep(0.66, 0.70, kf.larga.a * 0.6 + kf.miuda.r * 0.4 + 0.08 * c); cor = mix(cor, vec3(0.28, 0.24, 0.20), cai * 0.8);
    vec2 d = abs(p) - meio; float fora = max(d.x, d.y), tem = step(s, 0.74), moldura = tem * (1.0 - smoothstep(0.09, 0.09 + px, fora)), vao = tem * (1.0 - smoothstep(-px * 0.5, px * 0.5, fora));
    vec3 vidro = mix(vec3(0.022, 0.025, 0.028), vec3(0.11, 0.085, 0.06), step(0.72, s2)) * mix(1.6, 0.8, smoothstep(-meio.y, meio.y, -p.y)); vidro = mix(vidro, vec3(0.20, 0.18, 0.155), (1.0 - smoothstep(0.02, 0.02 + px, abs(p.x))) * step(px, 0.09) * step(0.3, s3)); if (s2 > 0.86) vidro = vec3(0.13, 0.17, 0.13);
    cor = mix(cor, vec3(0.33, 0.30, 0.26) * mix(0.8, 1.2, a), moldura * (1.0 - vao)); cor = mix(cor, vidro, vao); cor *= 1.0 - 0.35 * tem * (1.0 - smoothstep(0.0, 0.10 + px, -d.y > 0.0 ? 1.0 : abs(p.y + meio.y - 0.04))) * step(abs(p.x), meio.x) * step(0.0, -p.y);
  }
  diffuseColor.rgb = cor; kfAspero = 0.95; }`;
const TERRA = /* glsl */`
{ vec4 g = texture2D(kfRuido, vKfP.xz / 47.0), m = texture2D(kfRuido, vKfP.xz / 7.3); vec3 cor = vColor * mix(0.75, 1.2, g.r) * mix(0.85, 1.12, m.r);
  if (vColor.g > vColor.r * 1.2 && vColor.b < 0.1) { cor = mix(vec3(0.030, 0.048, 0.016), vec3(0.085, 0.100, 0.034), smoothstep(0.25, 0.75, m.r)) * mix(0.7, 1.3, g.a); cor = mix(cor, vec3(0.23, 0.145, 0.085) * mix(0.8, 1.15, m.g), smoothstep(0.56, 0.68, g.r * 0.65 + m.a * 0.35)); }
  diffuseColor.rgb = cor; kfAspero = 1.0; }`;
/* Pedra de longe: escorrido vertical, mata no pé e nas dobras, e o ar da tarde na frente. */
const SERRA = /* glsl */`
{ vec3 N = normalize(vKfW); float corre = dot(vKfP.xz, normalize(vec2(-N.z, N.x) + 1e-4)); vec4 m = texture2D(kfRuido, vKfP.xz / 19.0), largo = texture2D(kfRuido, vec2(corre / 83.0, vKfP.y / 400.0)); float fino = texture2D(kfRuido, vec2(corre / 26.0, vKfP.y / 230.0)).r;
  vec3 pedra = mix(vec3(0.085, 0.074, 0.070), vec3(0.32, 0.265, 0.225), smoothstep(0.28, 0.70, 0.5 * largo.r + 0.5 * fino)), mata = mix(vec3(0.020, 0.032, 0.013), vec3(0.060, 0.072, 0.028), m.r);
  float verde = smoothstep(0.42, 0.58, vColor.g + 0.36 * (m.a - 0.5) + 0.30 * (largo.a - 0.5)); diffuseColor.rgb = mix(pedra, mata, verde) * 0.72; totalEmissiveRadiance += vec3(0.115, 0.092, 0.086) * vColor.r; kfAspero = 1.0; }`;

const pele = (nome, planta, trecho, extra) => semCor(ligaTrecho(new THREE.MeshStandardMaterial({ name: `invasao-${nome}`, roughness: 1, ...extra }), { chave: `invasao-${nome}`, pars: PARS, trecho, planta }));
export const peleDaCasa = (planta) => pele('casa-longe', planta, CASA);
export const peleDaTerra = (planta) => pele('terra', planta, TERRA, { vertexColors: true });

/* Morros do outro lado da água: [x, y, raio, altura, achatado]. A cor guarda o ar (r) e quanto é mata (g). */
const PICOS = [[-150, -286, 40, 46, 0.8], [-96, -300, 34, 24, 0.9], [-196, -262, 44, 34, 0.8], [136, -290, 46, 34, 0.8], [190, -262, 36, 54, 0.75], [22, -318, 78, 13, 0.5], [-60, -322, 70, 17, 0.5], [92, -320, 66, 20, 0.5], [-230, -300, 70, 27, 0.6], [238, -300, 74, 30, 0.6]];
export function serraDaBaia(planta) {
  const N = 22, K = 6, pos = [], cor = [], idx = [];
  PICOS.forEach(([x, y, r, h, chato], n) => {
    const v0 = pos.length / 3;
    for (let k = 0; k <= K; k++) for (let i = 0; i <= N; i++) {
      const t = i / N * Math.PI * 2, a = k / K, q = r * (1 - a ** (1.35 + 0.35 * Math.sin(n * 1.3))) * (1 + 0.18 * Math.sin(2 * t + n * 1.9) + 0.07 * Math.sin(5 * t + n) + 0.05 * Math.sin(3 * t + k * 0.8 + n)), sobe = Math.sin(a * Math.PI / 2) ** (chato < 0.7 ? 1.3 : 0.85), desvio = r * 0.42 * a * a * Math.sin(n * 2.7);
      pos.push(x + desvio + q * Math.cos(t), -3 + (h + 3) * sobe * (1 + 0.05 * Math.sin(4 * t + n) * (1 - a)), -(y + q * Math.sin(t) * chato)); cor.push(Math.min(1, 0.55 + (-y - 250) / 110), chato < 0.7 ? 0.62 : 0.78 - 0.62 * sobe, 0);
      if (k < K && i < N) { const j = v0 + k * (N + 1) + i; idx.push(j, j + 1, j + N + 1, j + 1, j + N + 2, j + N + 1); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.setIndex(idx); g.computeVertexNormals(); medeCaixa(g);
  const m = new THREE.Mesh(g, pele('serra', planta, SERRA, { vertexColors: true })); m.name = 'invasao-longe-serra'; return m;
}
