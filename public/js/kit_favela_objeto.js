/* Kit favela, objetos da costura: lataria velha, vidro de veículo, tábua e muro pintado, na mesma malha das paredes.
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
/* Roda numa matéria só, com borracha lisa e aro de aço, sem a ferrugem da lataria: a sorte 1 é o disco inteiro, 0 é a banda que toca o chão.
   Pneus empilhados, um a cada 20 cm: 0.5 é a lateral da pilha e 0.75 o tampo, com o furo no lugar do aro. */
vec3 kfRoda(const in KfFace f, vec3 aco) {
  vec3 c = vec3(0.015, 0.0145, 0.014) * mix(0.82, 1.18, f.miuda.r); float px = max(fwidth(f.l.x), fwidth(f.l.y)), po = 0.16 * exp(-max(f.pe, 0.0) / 0.10); kfAspero = 0.92;
  if (vKfP.w < 0.5) {
    float g = 0.5 + 0.5 * f.l.x / f.h.x, risco = kfFaixa(abs(fract(g * 4.0 + 0.5) - 0.5) * f.h.x * 0.5 - 0.006, px), gomo = kfFaixa(abs(fract(f.l.y / 0.075) - 0.5) * 0.075 - 0.006, px) * step(0.26, abs(g - 0.5));
    c *= 1.0 - 0.65 * max(risco, gomo); kfAltura = -0.006 * max(risco, gomo); return mix(c, KF_BARRO, 0.04 + po);
  }
  if (vKfP.w < 0.6) {
    float h = fract((f.l.y + f.h.y) / 0.2), beira = min(h, 1.0 - h), vinco = kfFaixa(abs(abs(h - 0.5) - 0.13) * 0.2 - 0.005, px);
    kfAltura = 0.03 * smoothstep(0.0, 0.3, beira) - 0.005 * vinco; return mix(c * vec3(0.62, 0.74, 0.92), KF_BARRO, 0.015 + 0.6 * po) * mix(0.12, 1.0, smoothstep(0.02, 0.26, beira)) * (1.0 - 0.55 * vinco);
  }
  float r = length(f.l) / f.h.x, ang = atan(f.l.y, f.l.x) / 6.2831853, pr = px / f.h.x, aro = kfFaixa(r - 0.62, pr);
  float friso = max(kfFaixa(abs(r - 0.72) - 0.008, pr), kfFaixa(abs(r - 0.90) - 0.008, pr)), gomo = kfFaixa(abs(fract(ang * 36.0) - 0.5) - 0.09, pr * 6.0) * step(0.91, r);
  c *= 1.0 + 0.55 * friso - 0.55 * gomo; c = mix(c, KF_BARRO, 0.03 + po);
  if (vKfP.w < 0.9) return mix(c * vec3(0.70, 0.82, 1.0), vec3(0.003), aro);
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
}
/* Muro pintado: raios, ondas e bolas de cores chapadas, sorteados por painel de 3 metros, sem letra nem figura. */
vec3 kfMural(const in KfFace f, vec3 fundo) {
  vec2 p = f.l + f.h; p += 0.03 * (f.miuda.ra - 0.5); float px = fwidth(p.x) + fwidth(p.y); vec3 c = fundo, laranja = vec3(0.46, 0.125, 0.030), agua = vec3(0.045, 0.245, 0.215), areia = vec3(0.50, 0.385, 0.20), rosa = vec3(0.30, 0.050, 0.090), lilas = vec3(0.155, 0.065, 0.235);
  for (int k = -1; k <= 1; k++) {
    float id = floor(p.x / 3.0) + float(k); vec2 q = p - vec2(id * 3.0 + 1.5, 0.0); vec4 s = vec4(kfSorte(vec2(id, 1.0)), kfSorte(vec2(id, 2.0)), kfSorte(vec2(id, 3.0)), kfSorte(vec2(id, 4.0)));
    float a = mix(-0.9, 0.9, s.x), raio = q.x * cos(a) - (q.y - 1.3) * sin(a), corte = q.x * sin(a) + (q.y - 1.3) * cos(a);
    float faixa = kfFaixa(abs(raio) - 0.34, px) * kfFaixa(abs(corte) - 1.9, px); c = mix(c, s.y < 0.5 ? laranja : lilas, faixa);
    c = mix(c, areia, kfFaixa(abs(raio - 0.48) - 0.09, px) * kfFaixa(abs(corte) - 1.5, px));
    vec2 t = q - vec2(0.9 * (s.z - 0.5), 0.35 + 0.9 * s.w); c = mix(c, s.w < 0.5 ? agua : rosa, kfFaixa(max(abs(t.x) * 0.9 + t.y * 0.5 - 0.42, -t.y), px));
    vec2 o = q - vec2(1.1 - 1.7 * s.y, 0.9 + 1.2 * s.x); float d = length(o); c = mix(c, s.x < 0.5 ? laranja : agua, kfFaixa(d - 0.30 - 0.22 * s.z, px)); c = mix(c, fundo, kfFaixa(d - 0.15 - 0.1 * s.z, px) * step(0.45, s.w));
    vec2 r = q - vec2(1.3 * (s.w - 0.5), 0.0); float e = length(r); c = mix(c, s.z < 0.5 ? areia : laranja, kfFaixa(abs(e - 0.95) - 0.11, px)); c = mix(c, agua, kfFaixa(abs(e - 0.70) - 0.11, px));
  }
  vec3 massa = KF_MASSA * mix(0.8, 1.15, f.miuda.r); float cai = smoothstep(0.68, 0.70, f.larga.a * 0.40 + f.larga.r * 0.24 + f.miuda.r * 0.22 + 0.16 * exp(-max(f.pe, 0.0) / 0.35));
  c *= mix(0.74, 1.12, f.larga.r) * mix(0.92, 1.05, f.miuda.r); kfAspero = 0.88; kfAltura = 0.0012 * f.miuda.r - 0.004 * cai; return mix(c, massa, cai);
}
/* Tijolo baiano solto, uma fiada por face: corpo estriado, ou a boca com nove furos quando ele está de topo. */
vec3 kfPilha(const in KfFace f, vec3 barro) {
  vec2 p = f.l + f.h, T = vec2(0.29, KF_DEITA ? 0.29 : f.h.y * 2.0); float px = max(max(fwidth(p.x), fwidth(p.y)), 1e-4), perto = 1.0 - smoothstep(0.004, 0.016, px), anda = 0.29 * kfSorte(vec2(vKfP.w * 91.0, floor(vKfP.y / 0.19)));
  if (f.h.x < 0.2) anda = 0.0; vec2 g = vec2(p.x + anda, p.y) / T, id = floor(g), b = (g - id) * T; float s = kfSorte(id + floor(vKfP.y / 0.19) * 3.7 + vKfP.w * 17.0), boca = step(KF_DEITA ? 0.45 : 0.68, s);
  vec2 d = min(b, T - b); float junta = 1.0 - smoothstep(0.004, 0.009 + px, min(d.x, d.y)), n = boca > 0.5 ? 3.0 : 1.0;
  vec2 c = fract(b / T * n) - 0.5; float parede = 0.5 - 0.013 * n / T.y, furo = boca * (1.0 - smoothstep(-0.03, 0.02 + px * 8.0, max(abs(c.x), abs(c.y)) - parede * 0.86)), sulco = (1.0 - boca) * perto * smoothstep(0.55, 1.0, 0.5 + 0.5 * cos(b.y * 6.2831853 / 0.021));
  vec3 v = barro * mix(0.78, 1.22, kfSorte(id + 5.3 + vKfP.w)) * mix(0.84, 1.10, f.miuda.r) * mix(0.9, 1.08, f.larga.r); v = mix(v, vec3(0.30, 0.20, 0.14), 0.35 * smoothstep(0.6, 0.85, f.miuda.g) * (KF_DEITA ? 1.0 : 0.4));
  kfAspero = 0.92; kfAltura = -0.002 * sulco - 0.006 * junta * perto - 0.012 * furo * perto; return v * (1.0 - 0.26 * sulco) * (1.0 - 0.72 * junta) * (1.0 - 0.88 * furo);
}`;

export const OBJETO = {
  roda: 'diffuseColor.rgb = kfRoda(kf, diffuseColor.rgb);',
  lata: 'diffuseColor.rgb = kfLata(kf, diffuseColor.rgb);',
  vidro: 'diffuseColor.rgb = kfDeitada ? mix(vec3(0.030, 0.031, 0.034), vec3(0.16, 0.14, 0.12), 0.35 * kf.larga.r) : kfVidro(kf, diffuseColor.rgb);',
  mural: 'diffuseColor.rgb = kfDeitada ? kfConcreto(kf, 0.92) : kfMural(kf, diffuseColor.rgb);',
  pilha: 'diffuseColor.rgb = kfPilha(kf, diffuseColor.rgb);',
  madeira: 'diffuseColor.rgb = kfTabua(kf, diffuseColor.rgb);',
};
