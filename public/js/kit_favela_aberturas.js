/* Kit favela, aberturas: janela de alumínio com vão de verdade, porta de chapa ou tábua, veneziana e telha.
   A caixa do mapa continua a mesma; a profundidade sai do olhar, então vale igual para malha e para lote. */
import * as THREE from 'three';
import { ligaTrecho } from './kit_favela_base.js';
import { FACE, PARS } from './kit_favela_paredes.js';

export const PARS_VAO = /* glsl */`
float kfFaixa(float d, float px) { return 1.0 - smoothstep(-px, px, d); }
/* Para onde o olho aponta dentro do vão: metros que o fundo anda por metro de profundidade. */
#ifdef KF_COSTURA
vec2 kfOlhar() { vec3 v = cameraPosition - vKfP.xyz, n = normalize(vKfW); return vec2(v.x * n.z - v.z * n.x, v.y) / max(abs(dot(v, n)), 0.12); }
#else
vec2 kfOlhar() { vec3 v = cameraPosition - vKfP.xyz; float lx = step(abs(vKfW.z), abs(vKfW.x)); return vec2(mix(v.x, v.z, lx), v.y) / max(mix(abs(v.z), abs(v.x), lx), 0.12); }
#endif
vec3 kfFerrugem(vec3 c, const in KfFace f, float quanto) { float r = smoothstep(0.62 - 0.35 * quanto, 0.74 - 0.30 * quanto, f.miuda.r * 0.7 + f.larga.r * 0.35); kfAspero = mix(kfAspero, 0.95, r); return mix(c, mix(vec3(0.105, 0.046, 0.022), vec3(0.055, 0.030, 0.019), f.miuda.g), r); }`;

export const VAOS = {
  janela: /* glsl */`
{ vec2 T = kf.h * 2.0, p = kf.l + kf.h; float px = max(fwidth(p.x), fwidth(p.y)), s1 = kfSorte(floor(vKfP.xz * 0.0 + vKfP.w * 977.0) + floor((vKfP.y - vKfL.y) * 7.0 + 0.5)), s2 = fract(s1 * 57.31), s3 = fract(s1 * 113.7);
  vec3 alu = mix(vec3(0.46, 0.45, 0.42), vec3(0.17, 0.115, 0.07), step(0.72, s3)); alu *= mix(0.72, 1.1, kf.miuda.r); kfAspero = 0.5;
  if (kfDeitada || T.x < 0.12 || T.y < 0.12) diffuseColor.rgb = alu * 0.7;
  else {
    vec2 q = p - kfOlhar() * 0.085, d = min(q, T - q); float aro = min(min(p.x, T.x - p.x), min(p.y, T.y - p.y));
    float folhas = T.x > 0.95 ? 3.0 : 2.0, folga = T.x / folhas, m = abs(fract(q.x / folga - 0.5) - 0.5) * folga, bandeira = abs(q.y - T.y * 0.72);
    float perfil = max(kfFaixa(min(d.x, d.y) - 0.045, px), max(kfFaixa(m - 0.020, px), step(0.45, s2) * kfFaixa(bandeira - 0.018, px)));
    float aberta = step(0.62, s1) * step(folga, q.x) * step(q.x, 2.0 * folga) * (1.0 - step(T.y * 0.72, q.y) * step(0.45, s2));
    vec3 sala = vec3(0.012, 0.011, 0.010); vec2 fundo = p - kfOlhar() * 0.35;
    float dobra = 0.5 + 0.5 * sin(fundo.x * 58.0 + 3.0 * sin(fundo.x * 13.0 + s1 * 9.0)), pano = step(0.38, s2) * step(fract(fundo.x / T.x * 1.0 + s3), 0.35 + 0.5 * s1);
    vec3 cortina = mix(mix(vec3(0.42, 0.38, 0.31), vec3(0.30, 0.17, 0.12), step(0.7, s1)), vec3(0.18, 0.25, 0.27), step(0.86, s3)); sala = mix(sala, cortina * (0.13 + 0.16 * dobra), pano);
    float ceu = smoothstep(-0.2, 1.4, fundo.y / T.y + 0.4 * fundo.x / T.x + 0.5 * (kf.larga.r - 0.5)); vec3 vidro = sala * 0.55 + mix(vec3(0.010, 0.013, 0.015), vec3(0.042, 0.055, 0.064), ceu * ceu) * (0.55 + 0.45 * s3); vidro = mix(vidro, vec3(0.10, 0.09, 0.075), 0.16 * smoothstep(0.45, 0.8, kf.miuda.r) + 0.20 * smoothstep(0.12, 0.0, q.y));
    diffuseColor.rgb = mix(vidro, sala, aberta); kfAspero = mix(0.34, 0.95, max(aberta, 0.3 * pano));
    float dentro = max(max(-q.x, q.x - T.x), max(-q.y, q.y - T.y));
    if (perfil > 0.0) { diffuseColor.rgb = mix(diffuseColor.rgb, alu, perfil); kfAspero = mix(kfAspero, 0.5, perfil); }
    diffuseColor.rgb *= mix(1.0, 0.42, smoothstep(0.16, 0.0, T.y - q.y)) * mix(1.0, 0.7, smoothstep(0.07, 0.0, d.x));
    if (dentro > 0.0) { diffuseColor.rgb = vec3(0.21, 0.185, 0.15) * mix(0.35, 0.8, step(q.y, 0.0)); kfAspero = 0.95; }
    float grade = step(s3, KF_GRADE);
    if (grade > 0.5) { float b = abs(fract(p.x / 0.115 + 0.5) - 0.5) * 0.115, h = min(abs(p.y - T.y * 0.22), abs(p.y - T.y * 0.78)); float ferro = max(kfFaixa(b - 0.0075, px * 0.8), kfFaixa(h - 0.009, px * 0.8)) * smoothstep(0.075, 0.02, px); diffuseColor.rgb = mix(diffuseColor.rgb, kfFerrugem(vec3(0.030, 0.028, 0.026), kf, 0.4), ferro); kfAspero = mix(kfAspero, 0.8, ferro); }
    float marco = kfFaixa(aro - 0.03, px); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.22, 0.18) * mix(0.75, 1.15, kf.miuda.r), marco); kfAspero = mix(kfAspero, 0.94, marco); kfAltura = 0.012 * marco;
  } }`,
  porta: /* glsl */`
{ vec2 T = kf.h * 2.0, p = kf.l + kf.h; float px = max(fwidth(p.x), fwidth(p.y)), s1 = fract(vKfP.w * 91.7 + KF_SEMENTE), s2 = fract(vKfP.w * 517.3);
  vec3 tinta = s1 < 0.3 ? vec3(0.150, 0.085, 0.048) : s1 < 0.55 ? vec3(0.070, 0.125, 0.150) : s1 < 0.78 ? vec3(0.085, 0.115, 0.080) : vec3(0.21, 0.19, 0.16);
  tinta *= mix(0.6, 1.25, kf.larga.r) * mix(0.85, 1.1, kf.miuda.r); kfAspero = 0.72;
  if (kfDeitada || T.x < 0.4) diffuseColor.rgb = kfFerrugem(tinta * 0.8, kf, 0.35);
  else {
    vec2 d = min(p, T - p); float quadro = kfFaixa(min(d.x, d.y) - 0.055, px), sombra;
    if (s1 < 0.3) { float t = abs(fract(p.x / 0.135) - 0.5) * 0.135; sombra = kfFaixa(0.0635 - t, px); float veio = texture2D(kfRuido, vec2(p.x / 0.35, p.y / 6.0) + vKfP.w).r; tinta *= mix(0.62, 1.25, veio); kfAltura = -0.006 * sombra; }
    else { vec2 c = abs(vec2(p.x - T.x * 0.5, fract(p.y / T.y * 2.0) * T.y * 0.5 - T.y * 0.25)), a = vec2(T.x * 0.5 - 0.11, T.y * 0.25 - 0.07); float r = max(c.x - a.x, c.y - a.y); sombra = kfFaixa(abs(r) - 0.008, px); float lama = step(0.5, s2) * step(T.y * 0.5, p.y) * step(r, -0.03); float l = fract(p.y / 0.07); tinta *= 1.0 - 0.55 * lama * smoothstep(0.35, 0.0, l) * smoothstep(0.06, 0.015, px); kfAltura = 0.008 * step(r, 0.0) + 0.01 * lama * l; }
    tinta = mix(tinta, tinta * 0.25, sombra * 0.85); tinta = kfFerrugem(tinta, kf, s1 < 0.3 ? 0.0 : 0.12 + 0.6 * exp(-kf.pe / 0.25));
    float trinco = kfFaixa(length(p - vec2(T.x - 0.10, T.y * 0.47)) - 0.022, px); tinta = mix(tinta, vec3(0.30, 0.25, 0.15), trinco); kfAltura += 0.02 * trinco;
    diffuseColor.rgb = tinta * (1.0 - 0.35 * quadro) * mix(0.55, 1.0, smoothstep(0.0, 0.18, T.y - p.y)); kfAltura += 0.01 * quadro;
  } }`,
  veneziana: /* glsl */`
{ vec2 T = kf.h * 2.0, p = kf.l + kf.h; float px = max(fwidth(p.x), fwidth(p.y)); vec3 tinta = mix(vec3(0.075, 0.095, 0.080), vec3(0.16, 0.15, 0.13), step(0.5, fract(vKfP.w * 37.7))) * mix(0.7, 1.2, kf.miuda.r); kfAspero = 0.7;
  if (!kfDeitada && min(T.x, T.y) > 0.3) { vec2 d = min(p, T - p); float quadro = kfFaixa(min(min(d.x, d.y), abs(p.x - T.x * 0.5)) - 0.03, px), l = fract(p.y / 0.052), some = smoothstep(0.05, 0.015, px); tinta *= mix(1.0, mix(0.22, 1.2, smoothstep(0.0, 0.75, l)), some * (1.0 - quadro)); kfAltura = 0.012 * quadro + 0.01 * l * (1.0 - quadro) * some; }
  diffuseColor.rgb = kfFerrugem(tinta, kf, KF_OXIDO); }`,
  /* Telha de fibrocimento: onda de 17,7 cm correndo para o lado curto, líquen e pó preto. */
  telha: /* glsl */`
{ vec2 T = kf.h * 2.0; vec3 c = vec3(0.23, 0.22, 0.20) * mix(0.62, 1.25, kf.larga.r) * mix(0.85, 1.1, kf.miuda.r); kfAspero = 0.93;
  bool grande = min(vKfH.x, vKfH.z) > 0.12;
  if (grande) { float a = vKfH.x > vKfH.z ? vKfL.x : vKfL.z, px = fwidth(a), onda = 0.5 + 0.5 * cos(a / 0.177 * 6.2831853), some = smoothstep(0.06, 0.025, px); c *= mix(0.84, mix(0.55, 1.12, onda), some); kfAltura = 0.022 * onda * some * (kfDeitada ? 1.0 : 0.4); c = mix(c, vec3(0.050, 0.047, 0.042), 0.55 * smoothstep(0.5, 0.75, kf.larga.a)); c = mix(c, vec3(0.20, 0.17, 0.075), 0.35 * smoothstep(0.66, 0.78, kf.miuda.r)); }
  else c = kfFerrugem(c * 0.75, kf, 0.35);
  diffuseColor.rgb = c; }`,
  /* Tela de alambrado: losango de 6 cm. De longe o fio vira a cobertura média dele, sem pontilhar. */
  alambrado: /* glsl */`
{ vec2 g = vec2(kf.q.x + kf.q.y, kf.q.x - kf.q.y) / 0.085; float px = max(fwidth(g.x), fwidth(g.y)); vec2 d = 0.5 - abs(fract(g) - 0.5); float fio = (1.0 - smoothstep(max(0.0, 0.03 - px * 0.5), 0.03 + px * 0.5, min(d.x, d.y))) * min(1.0, 0.75 + 0.03 / px), aro = kfFaixa(min(kf.quina, kf.topo) - 0.02, fwidth(kf.q.x));
  if (min(kf.h.x, kf.h.y) < 0.1 || kfDeitada) discard; vec3 aco = vec3(0.20, 0.205, 0.195) * mix(0.6, 1.2, kf.miuda.r); kfAspero = 0.6; diffuseColor = vec4(mix(aco, vec3(0.085, 0.052, 0.034), 0.45 * smoothstep(0.45, 0.8, kf.larga.r)), max(mix(fio, 0.13, smoothstep(0.35, 1.1, px)), aro) * 0.92); }`,
};

const f = (v) => v.toFixed(3);
/* `tipo`: janela, porta, veneziana, telha ou alambrado. `grade` é a fração de janelas com barra de ferro; `oxido` é a ferrugem da veneziana (negativo quase tira). */
export function aberturaDoKit(tipo, { grade = 0, semente = 0, oxido = 0.05, comAO = false, planta }) {
  const m = new THREE.MeshStandardMaterial({ name: `kf-${tipo}`, color: 0xffffff, roughness: 0.7, metalness: 0, vertexColors: comAO }); if (tipo === 'alambrado') { m.transparent = true; m.side = THREE.DoubleSide; m.depthWrite = false; }
  const pars = `\n#define KF_GRADE ${f(grade)}\n#define KF_SEMENTE ${f(semente)}\n#define KF_OXIDO ${f(oxido)}\n${PARS}${PARS_VAO}`;
  return ligaTrecho(m, { chave: `${tipo}-${f(grade)}-${f(semente)}-${f(oxido)}`, pars, trecho: `${FACE}\n${VAOS[tipo]}`, planta });
}
