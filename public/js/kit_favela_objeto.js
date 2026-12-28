/* Kit favela, objetos da costura: lataria velha, vidro de veículo e tábua, na mesma malha das paredes.
   A cor do vértice é a tinta. Tudo aqui é opaco: quem se esconde atrás de um vidro continua escondido. */
export const PARS_OBJETO = /* glsl */`
#define KF_DEITA (abs(vKfN.y) > 0.6)
/* Lataria: desbota em cima, escorre na lateral e enferruja perto do chão. */
vec3 kfLata(const in KfFace f, vec3 tinta) {
  float pe = exp(-max(f.pe, 0.0) / 0.38), fio = texture2D(kfRuido, vec2(f.q.x / 0.9, f.q.y / 7.0)).r;
  tinta = mix(tinta, vec3(dot(tinta, vec3(0.3, 0.59, 0.11))), 0.22 * smoothstep(0.35, 0.8, f.larga.a)) * mix(0.78, 1.12, f.larga.r) * mix(0.93, 1.05, f.miuda.r);
  kfAspero = 0.56; kfAltura = 0.0004 * f.miuda.r;
  if (KF_DEITA) tinta = mix(tinta, vec3(0.30, 0.26, 0.20), 0.06 + 0.12 * f.larga.a); else tinta *= 1.0 - 0.30 * smoothstep(0.52, 0.80, fio);
  tinta = mix(tinta, KF_BARRO * 1.5, 0.62 * pe * smoothstep(0.15, 0.6, f.miuda.r + 0.3 * pe) * smoothstep(-0.05, 0.12, tinta.r)); return mix(tinta, kfFerrugem(tinta, f, 0.30 * pe), clamp(1.4 * pe, 0.0, 1.0) * step(0.02, f.pe));
}
/* Vidro: o fundo anda com o olhar e mostra as janelas do outro lado, banco e corrimão. A sorte da face guarda a fundura, em quartos de metro. */
vec3 kfVidro(const in KfFace f, vec3 fora) {
  vec2 T = f.h * 2.0, p = f.l + f.h, olho = kfOlhar(); float fundo = vKfP.w * 4.0, px = max(fwidth(p.x), fwidth(p.y)), passo = T.x + 0.16;
  vec2 o = p - olho * fundo; float vao = kfFaixa(0.04 - o.y, px) * kfFaixa(o.y - T.y + 0.04, px) * kfFaixa(abs(fract(o.x / passo) - 0.5) * passo - T.x * 0.46, px * 1.5);
  vec3 c = mix(vec3(0.014, 0.013, 0.012), fora * mix(0.55, 1.15, texture2D(kfRuido, o / 6.0).r), vao * 0.85);
  vec2 b = p - olho * fundo * 0.3; float banco = kfFaixa(length(vec2(abs(fract(b.x / 0.82) - 0.5) * 0.82, max(b.y - 0.10, 0.0))) - 0.19, px), ferro = max(kfFaixa(abs(b.y - T.y * 0.78) - 0.014, px), kfFaixa(abs(fract(b.x / 1.64 + 0.3) - 0.5) * 1.64 - 0.013, px)) * step(1.5, fundo);
  c = mix(c, vec3(0.020, 0.022, 0.026), banco); c = mix(c, vec3(0.10, 0.095, 0.085), ferro * 0.8);
  vec3 v = normalize(cameraPosition - vKfP.xyz); float raso = pow(1.0 - abs(dot(v, normalize(vKfW))), 3.0), po = smoothstep(0.35, 0.8, f.miuda.r) * 0.10 + 0.22 * smoothstep(0.16, 0.0, p.y);
  c = mix(c, vec3(0.42, 0.37, 0.33), 0.05 + 0.45 * raso); kfAspero = 0.22 + po; return mix(c, vec3(0.16, 0.14, 0.11), po);
}
/* Roda numa matéria só, com borracha lisa e aro de aço, sem a ferrugem da lataria: a sorte 1 é o disco inteiro, 0 é a banda que toca o chão. */
vec3 kfRoda(const in KfFace f, vec3 aco) {
  vec3 c = vec3(0.015, 0.0145, 0.014) * mix(0.82, 1.18, f.miuda.r); float px = max(fwidth(f.l.x), fwidth(f.l.y)), po = 0.16 * exp(-max(f.pe, 0.0) / 0.10); kfAspero = 0.92;
  if (vKfP.w < 0.5) {
    float g = 0.5 + 0.5 * f.l.x / f.h.x, risco = kfFaixa(abs(fract(g * 4.0 + 0.5) - 0.5) * f.h.x * 0.5 - 0.006, px), gomo = kfFaixa(abs(fract(f.l.y / 0.075) - 0.5) * 0.075 - 0.006, px) * step(0.26, abs(g - 0.5));
    c *= 1.0 - 0.65 * max(risco, gomo); kfAltura = -0.006 * max(risco, gomo); return mix(c, KF_BARRO, 0.04 + po);
  }
  float r = length(f.l) / f.h.x, ang = atan(f.l.y, f.l.x) / 6.2831853, pr = px / f.h.x, aro = kfFaixa(r - 0.62, pr);
  float friso = max(kfFaixa(abs(r - 0.72) - 0.008, pr), kfFaixa(abs(r - 0.90) - 0.008, pr)), gomo = kfFaixa(abs(fract(ang * 36.0) - 0.5) - 0.09, pr * 6.0) * step(0.91, r);
  c *= 1.0 + 0.55 * friso - 0.55 * gomo; c = mix(c, KF_BARRO, 0.03 + po);
  float furo = kfFaixa(length(vec2((fract(ang * 8.0) - 0.5) * 0.785 * r, r - 0.39)) - 0.058, pr), porca = kfFaixa(length(vec2((fract(ang * 6.0) - 0.5) * 1.047 * r, r - 0.235)) - 0.024, pr), cubo = kfFaixa(r - 0.15, pr);
  vec3 a = aco * mix(0.80, 1.10, f.larga.r) * mix(0.92, 1.05, f.miuda.r) * mix(0.62, 1.0, smoothstep(0.0, 0.10, abs(r - 0.52))); a *= 1.0 - 0.45 * max(porca, cubo) - 0.5 * kfFaixa(abs(r - 0.61) - 0.012, pr); a = mix(a, vec3(0.008), furo);
  kfAspero = mix(kfAspero, 0.55, aro); return mix(c, mix(a, KF_BARRO, 0.5 * po), aro);
}
/* Tábua no sentido mais comprido da face, com fresta a cada 14 cm quando a face é larga. */
vec3 kfTabua(const in KfFace f, vec3 tinta) {
  bool deita = f.h.x > f.h.y; vec2 p = deita ? f.l : f.l.yx; float meia = deita ? f.h.y : f.h.x, t = (p.y + meia) / 0.14, larga = step(0.16, meia), id = floor(t) * larga, px = fwidth(p.y);
  float veio = texture2D(kfRuido, vec2(p.x / 5.0 + 0.37 * id + vKfP.w, p.y / 0.31)).r, junta = larga * (1.0 - smoothstep(0.003, 0.006 + px, abs(fract(t + 0.5) - 0.5) * 0.14));
  tinta *= mix(0.50, 1.35, veio) * mix(0.82, 1.14, kfSorte(vec2(id, vKfP.w * 31.0))) * mix(0.85, 1.08, f.miuda.r); kfAspero = 0.86; kfAltura = 0.001 * veio - 0.004 * junta;
  return mix(tinta, tinta * 0.22, junta) * mix(0.70, 1.0, smoothstep(0.0, 0.25, f.pe));
}`;

export const OBJETO = {
  roda: 'diffuseColor.rgb = kfRoda(kf, diffuseColor.rgb);',
  lata: 'diffuseColor.rgb = kfLata(kf, diffuseColor.rgb);',
  vidro: 'diffuseColor.rgb = kfDeitada ? mix(vec3(0.030, 0.031, 0.034), vec3(0.16, 0.14, 0.12), 0.35 * kf.larga.r) : kfVidro(kf, diffuseColor.rgb);',
  madeira: 'diffuseColor.rgb = kfTabua(kf, diffuseColor.rgb);',
};
