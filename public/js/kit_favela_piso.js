/* Kit favela, piso da costura: rua, cimentado, degrau, faixa pintada e quadra, na mesma malha das paredes.
   Rua e cimentado usam o trecho de kit_favela_chao.js; os outros leem a medida da própria face. */
import { CHAO } from './kit_favela_chao.js';

/* Sem poça: a água pede reflexo, e aqui o chão divide o material com as paredes. */
export const PARS_PISO = /* glsl */`
#define KF_TINTA kfTinta
#define KF_POCA 9.0
#define KF_LIMO_CHAO 1.0
#define KF_REMENDO
vec3 kfTinta = vec3(1.0);
float kfRisco(float d, float largo, float px) { return 1.0 - smoothstep(largo - px, largo + px, abs(d)); }
/* Distância até a emenda entre duas placas sorteadas, em lados de placa: x engrossa onde as sortes ficam perto, y é a medida exata.
   E a fenda dela, que de longe afina em vez de piscar. */
vec2 kfPlacas(vec2 q) {
  vec2 n = floor(q), p = q - n, ra = vec2(0.0), rb = vec2(1.0); float a = 8.0, b = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + vec2(kfSorte(n + g), kfSorte(n + g + 19.7)) - p; float d = dot(r, r); if (d < a) { b = a; rb = ra; a = d; ra = r; } else if (d < b) { b = d; rb = r; } }
  return vec2(sqrt(b) - sqrt(a), 0.5 * (b - a) / max(length(rb - ra), 0.05));
}
float kfPlaca(vec2 q) { return kfPlacas(q).x; }
float kfFenda(float d, float largo, float px) { return (1.0 - smoothstep(largo, largo + px, d)) * min(1.0, 2.0 * largo / px); }
/* Tinta de piso: some em ilhas, primeiro onde mais se pisa. */
float kfResta(const in KfFace f, float gasto) { float campo = f.larga.a * 0.45 + f.larga.r * 0.30 + f.miuda.r * 0.25; return 1.0 - smoothstep(0.66 - gasto, 0.70 - gasto + fwidth(campo), campo); }
vec3 kfDegrau(const in KfFace f, float tom, bool deitada) {
  vec3 c = kfConcreto(f, tom); float torto = 0.05 * (f.miuda.r - 0.45), passo = 1.0 - smoothstep(0.35, 1.0, abs(f.l.x) / max(f.h.x, 0.01));
  if (!deitada) { c *= mix(0.62, 0.92, smoothstep(0.0, 0.13, f.h.y * 2.0 - f.topo + torto)); return c * (1.0 + 0.45 * smoothstep(0.035, 0.0, f.topo + torto)); }
  float frente = f.h.y + f.l.y, fundo = f.h.y - f.l.y;
  c *= 1.0 + 0.30 * smoothstep(0.055, 0.0, frente + torto) + 0.12 * passo * f.larga.a;
  return mix(c, KF_BARRO * mix(0.7, 1.5, f.miuda.r), smoothstep(0.075, 0.0, fundo + torto - 0.03 * (1.0 - passo)) * 0.72);
}
/* Quadra de rua com a origem no meio dela: linha de 7 cm, área com meia-lua e círculo central. */
vec3 kfQuadra(const in KfFace f, vec3 tinta) {
  vec2 p = f.l, h = f.h; float px = max(fwidth(p.x) + fwidth(p.y), 0.002), x = h.x - 0.45 - abs(p.x), y = h.y - 0.45 - abs(p.y);
  float linha = max(kfRisco(min(x, y), 0.035, px), kfRisco(p.x, 0.035, px) * step(0.0, y)); linha = max(linha, kfRisco(length(p) - 1.5, 0.035, px));
  float dentro = max(x - 3.0, abs(p.y) - 2.5); linha = max(linha, kfRisco(dentro, 0.035, px) * step(0.0, x)); linha = max(linha, kfRisco(length(vec2(x - 3.0, p.y)) - 1.4, 0.035, px) * step(3.0, x));
  vec3 base = vec3(0.150, 0.142, 0.126) * mix(0.7, 1.2, f.miuda.r); float borda = 1.0 - smoothstep(-px, px, min(x, y));
  tinta = mix(tinta, vec3(0.185, 0.070, 0.048), borda) * mix(0.74, 1.20, f.larga.r) * mix(0.92, 1.06, f.miuda.r); tinta = mix(tinta, vec3(dot(tinta, vec3(0.3, 0.59, 0.11))), 0.35 * f.larga.a);
  float pisado = -0.075 + 0.05 * exp(-dot(p, p) / 6.0) + 0.05 * exp(-dot(vec2(x - 1.5, p.y), vec2(x - 1.5, p.y)) / 3.0), resta = kfResta(f, pisado);
  vec3 c = mix(base, tinta, resta); c = mix(c, vec3(0.50, 0.49, 0.45) * mix(0.75, 1.05, f.miuda.r), linha * 0.86 * smoothstep(0.30, 0.42, f.miuda.r + 0.25 * f.larga.r));
  float racha = texture2D(kfRuido, f.q / 5.9 + 0.21).b * smoothstep(0.40, 0.58, f.larga.a), junto = 1.0 - smoothstep(0.0, 0.9, min(h.x - abs(p.x), h.y - abs(p.y)) + 0.6 * (f.larga.r - 0.5));
  kfAltura = 0.0006 * f.miuda.g - 0.0015 * (1.0 - resta) - 0.004 * racha; kfAspero = mix(0.92, 0.74, resta); return mix(c * (1.0 - 0.55 * racha), KF_BARRO * 1.4, junto * 0.45);
}`;

/* Rachadura e areia por cima do trecho da rua, no lugar da trinca do kit: placa grande por toda parte e malha fina onde o piso cedeu. */
const RACHA = `vec2 qr = vKfP.xz; vec4 torce = texture2D(kfRuido, qr / 1.9), onde = texture2D(kfRuido, qr / 17.0 + 0.6); float pr = fwidth(qr.x) + fwidth(qr.y), areia = texture2D(kfRuido, qr / 0.41).g;
  vec2 qt = qr + 0.16 * (torce.ra - 0.5) + 0.05 * (areia - 0.5); float racha = kfFenda(kfPlaca(qt / 3.1) * 1.55, 0.004 + 0.007 * areia, pr) * smoothstep(0.44, 0.60, onde.a) * smoothstep(0.24, 0.40, torce.r);
  if (pr < 0.06) racha = max(racha, 0.7 * kfFenda(kfPlaca(qt / 0.62 + 7.3) * 0.31, 0.003, pr) * smoothstep(0.60, 0.72, onde.r));
  diffuseColor.rgb *= (1.0 - 0.62 * racha) * mix(0.86, 1.12, texture2D(kfRuido, qr.yx / 2.9).r) * (1.0 + 0.34 * (areia - 0.5)); kfAltura += 0.0014 * areia - 0.005 * racha;`;
export const PISO = {
  asfalto: `{ kfTinta = vec3(0.92, 0.92, 0.94); ${CHAO} ${RACHA} }`,
  cimento: `{ kfTinta = vec3(0.98, 0.97, 0.95); ${CHAO.replace('#ifdef KF_REMENDO', '#if 0')} ${RACHA} }`,
  degrau: 'diffuseColor.rgb = kfDegrau(kf, kfTom, kfDeitada);',
  faixa: `{ diffuseColor.rgb = mix(vec3(0.165, 0.158, 0.148), diffuseColor.rgb, 0.6 * kfResta(kf, 0.0)); kfTinta = vec3(0.95); ${CHAO} }`,
  quadra: 'diffuseColor.rgb = kfQuadra(kf, diffuseColor.rgb);',
};
