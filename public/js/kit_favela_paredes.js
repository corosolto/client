/* Kit favela, paredes: reboco pintado e gasto, bloco cerâmico com massa torta e concreto aparente.
   Tudo é medido em metros do mundo, então a mesma parede serve a qualquer caixa de qualquer mapa. */
import * as THREE from 'three';
import { ligaTrecho } from './kit_favela_base.js';

/* Onde o reboco cai: a mancha manda e o grão fino só arranha, senão a beira vira papel recortado. */
export const QUEDA = /* glsl */`f.larga.a * 0.66 + f.larga.r * 0.30 + f.miuda.r * 0.04`;

/* Cores finais em luz linear. O emboço é a massa cinza debaixo da tinta; o bloco é o que aparece quando ele cai. */
export const PARS = /* glsl */`
#ifndef KF_GASTO
#define KF_GASTO 1.0
#endif
#ifndef KF_JUNTA
#define KF_JUNTA 1.0
#endif
const vec3 KF_MASSA = vec3(0.30, 0.268, 0.225); const vec3 KF_BARRO = vec3(0.115, 0.082, 0.052); const vec3 KF_LIMO = vec3(0.075, 0.085, 0.036);
struct KfFace { vec2 q; vec2 d; float px; vec2 l; vec2 h; float topo; float quina; float pe; float corpo; vec4 larga; vec4 miuda; };
vec3 kfConcreto(const in KfFace f, float tom) {
  vec3 c = vec3(0.290, 0.272, 0.243) * tom * mix(0.72, 1.24, f.larga.r) * mix(0.86, 1.12, f.miuda.r);
  float poro = smoothstep(0.80, 0.9, f.miuda.g); kfAltura += 0.0016 * f.miuda.r - 0.0022 * poro; kfAspero = 0.94;
  return c * (1.0 - 0.32 * poro);
}
vec3 kfBloco(const in KfFace f, float gasto) {
  const vec2 T = vec2(0.30, 0.198);
  float torta = (f.larga.r - 0.5) * 0.022, fiada = floor((f.q.y + torta) / T.y);
  vec2 g = vec2(f.q.x / T.x + 0.5 * mod(fiada, 2.0) + 0.09 * (kfSorte(vec2(fiada, 7.0)) - 0.5), (f.q.y + torta) / T.y), id = vec2(floor(g.x), fiada), p = (g - id) * T;
  float px = f.px, longe = smoothstep(0.03, 0.12, px), s1 = kfSorte(id), s2 = kfSorte(id + 31.7);
  vec2 d = min(p, T - p); float massa = (0.004 + 0.007 * smoothstep(0.4, 0.85, f.miuda.r)) * KF_JUNTA, j = 1.0 - smoothstep(massa, massa + 0.004 + px, min(d.x * 1.15, d.y));
  vec3 tijolo = mix(vec3(0.46, 0.148, 0.062), vec3(0.38, 0.112, 0.046), s1); tijolo = mix(tijolo, vec3(0.45, 0.190, 0.098), step(0.92, s2) * 0.7);
  tijolo *= mix(0.90, 1.08, s2) * mix(0.80, 1.14, f.larga.r) * mix(0.90, 1.07, f.miuda.r);
  tijolo = mix(tijolo, vec3(dot(tijolo, vec3(0.3, 0.59, 0.11))), 0.10);
  float sulco = 0.5 + 0.5 * cos(p.y / T.y * 6.2831853 * 4.0), perto = 1.0 - smoothstep(0.004, 0.018, px);
  tijolo *= 1.0 - 0.20 * perto * smoothstep(0.7, 1.0, sulco);
  float lasca = smoothstep(0.86, 0.90, f.miuda.r + 0.12 * s1); tijolo *= 1.0 - 0.45 * lasca;
  vec3 cal = vec3(0.235, 0.19, 0.15) * mix(0.6, 1.15, f.miuda.g) * sqrt(KF_JUNTA);
  float borrao = smoothstep(0.64, 0.82, f.larga.r * 0.6 + f.miuda.r * 0.45) * 0.38;
  vec3 c = mix(tijolo, cal, max(j * mix(0.95, 0.42, longe), borrao));
  kfAltura += -0.007 * j * (1.0 - longe) - 0.0012 * sulco * perto - 0.004 * lasca + 0.0015 * f.miuda.g; kfAspero = 0.9;
  /* Na quina sem pilar a fiada alternada mostra a boca do bloco: seis furos. */
  float boca = (1.0 - smoothstep(0.0, 0.004 + px, f.quina - 0.15)) * mod(fiada, 2.0) * gasto * step(0.55, kfSorte(vec2(fiada, floor(vKfP.w * 53.0))));
  vec2 b = vec2(f.quina / 0.15, fract((f.q.y + torta) / T.y)), furo = abs(fract(b * vec2(2.0, 3.0)) - 0.5) - vec2(0.33, 0.33);
  float buraco = boca * (1.0 - smoothstep(-0.06, 0.02 + px * 9.0, max(furo.x, furo.y))) * (1.0 - j);
  kfAltura -= 0.02 * buraco * (1.0 - longe); return c * (1.0 - 0.86 * buraco);
}
/* Tinta gasta: desbota em mancha larga, cai em placa perto da laje, do pé e da quina. Prédio alto mostra a viga de cada laje. */
vec3 kfReboco(const in KfFace f, vec3 tinta) {
  float px = fwidth(f.q.y); tinta = mix(tinta, vec3(dot(tinta, vec3(0.3, 0.59, 0.11))), 0.34 * smoothstep(0.35, 0.8, f.larga.a)) * mix(0.72, 1.14, f.larga.r) * mix(0.92, 1.05, f.miuda.r);
  float perto = max(max(exp(-f.pe / 0.8), exp(-max(f.topo, 0.0) / 0.7)), 0.8 * exp(-max(f.quina, 0.0) / 0.22));
  float campo = ${QUEDA}, w = 0.010 + fwidth(campo) * 1.2;
  float limite = 0.855 - 0.16 * perto + 0.07 * f.corpo - 0.04 * KF_GASTO + 0.055 * smoothstep(3.2, 5.0, f.h.y) + 0.075 * step(0.45, fract(vKfP.w * 7.7));
  float cai = smoothstep(limite, limite + w, campo), beira = smoothstep(limite - 0.040, limite, campo) - cai, fundo = smoothstep(limite + 0.10, limite + 0.10 + 1.5 * w, campo) * step(2.4, f.h.x + f.h.y);
  /* A placa tem grossura: o beiço de cima sombreia o buraco e o de baixo pega luz. Segunda leitura do campo, porque a derivada do pixel vira serrilha. */
  float desce = dot(f.larga.ar - texture2D(kfRuido, (f.q + vec2(0.0, 0.016 + 0.8 * f.px)) / 5.3 + f.d).ar, vec2(0.66, 0.30)), some = 1.0 - smoothstep(0.02, 0.07, f.px);
  float labio = cai * (1.0 - smoothstep(limite, limite + w, campo - desce)) * some, soleira = cai * (1.0 - smoothstep(limite, limite + w, campo + desce)) * some;
  /* Prédio alto é pintado por andar: um ou outro dono escolheu outra cor. */
  float dono = kfSorte(vec2(floor((vKfP.y - 0.05) / 2.9), floor(vKfP.w * 97.0))); if (f.h.y > 4.6 && dono < 0.24) tinta = mix(tinta, (dono < 0.06 ? vec3(0.42, 0.165, 0.085) : dono < 0.12 ? vec3(0.165, 0.235, 0.29) : dono < 0.18 ? vec3(0.40, 0.33, 0.22) : vec3(0.25, 0.235, 0.21)) * mix(0.72, 1.14, f.larga.r), 0.85);
  float andar = mod(max(vKfP.y - 0.05, 0.0), 2.9) + 0.02 * f.miuda.r, viga = step(4.6, f.h.y) * step(0.5, vKfP.y) * step(0.42, vKfP.w) * (1.0 - smoothstep(0.235 - px, 0.255 + px, andar)) * smoothstep(0.0, 0.02 + px, andar);
  vec3 massa = KF_MASSA * mix(0.72, 1.2, f.miuda.r); cai *= 1.0 - viga; fundo *= 1.0 - viga; kfAltura = 0.0;
  vec3 bloco = fundo > 0.01 ? kfBloco(f, 0.0) * 0.9 : vec3(0.0), laje = viga > 0.0 ? kfConcreto(f, 0.95) : vec3(0.0);
  kfAltura = fundo * kfAltura + 0.0018 * f.miuda.r + 0.0007 * f.miuda.g; kfAspero = 0.9;
  return mix(mix(mix(tinta * (1.0 + 0.10 * beira), massa, cai * 0.94), bloco, fundo) * (1.0 - 0.58 * labio) * (1.0 + 0.38 * soleira), mix(tinta * 0.88, laje, step(0.80, vKfP.w)), viga * 0.9);
}`;

/* Lê a face da caixa: eixo que anda, distância até o topo, a quina e o chão de verdade na frente dela. */
export const FACE = /* glsl */`
vec3 kfAn = abs(vKfN), kfAw = abs(vKfW); bool kfDeitada = kfAn.y > 0.6; float kfLx = step(kfAn.z, kfAn.x), kfWx = step(kfAw.z, kfAw.x);
KfFace kf; kf.l = vec2(mix(vKfL.x, vKfL.z, kfLx), vKfL.y); kf.h = vec2(mix(vKfH.x, vKfH.z, kfLx), vKfH.y);
kf.q = kfDeitada ? vKfP.xz : vec2(mix(vKfP.x + vKfP.z * 0.013, vKfP.z + vKfP.x * 0.013, kfWx), vKfP.y);
kf.topo = kf.h.y - kf.l.y; kf.quina = kf.h.x - abs(kf.l.x);
kf.pe = vKfP.y - kfChao(vKfP.xz + vec2(kfWx, 1.0 - kfWx) * sign(vKfW.xz) * 0.3).r;
kf.px = max(fwidth(kf.q.x) + fwidth(kf.q.y), 1e-4); kf.corpo = smoothstep(0.45, 0.8, kf.pe) * (1.0 - smoothstep(1.75, 2.15, kf.pe));
/* Peça estreita divide a textura com a vizinha: senão cada degrau da mureta vira uma tira de cor própria. */
vec2 kfDesvio = vec2(vKfP.w * 7.3, vKfP.w * 3.1) * step(0.35, min(vKfH.x, vKfH.z) * 4.0 * step(0.45, max(vKfH.x, vKfH.z)));
kf.d = kfDesvio; kf.larga = texture2D(kfRuido, kf.q / 5.3 + kfDesvio); kf.miuda = texture2D(kfRuido, kf.q / 0.83 + kfDesvio.yx);`;

/* A chuva desce da laje em fio, o barro respinga no pé e o limo fica onde a água para. */
const TEMPO = /* glsl */`
if (!kfDeitada) {
  float fio = texture2D(kfRuido, vec2(kf.q.x / 4.3 + kfDesvio.x, kf.q.y / 31.0)).r, fino = texture2D(kfRuido, vec2(kf.q.x / 1.7 + 0.004 * kf.miuda.r, kf.q.y / 19.0 + 0.3)).r;
  float cai = exp(-max(kf.topo, 0.0) / (0.35 + 0.16 * kf.h.y)), risco = smoothstep(0.46, 0.78, 0.55 * fio + 0.45 * fino);
  float sujo = clamp(cai * (0.30 + 0.95 * risco) + 0.30 * risco * (1.0 - 0.6 * kf.corpo), 0.0, 1.0) * KF_CHUVA;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.36, 0.34, 0.31), sujo * 0.86);
  float sobe = 0.16 + 0.62 * fio * fio + 0.10 * kf.miuda.r, barro = (1.0 - smoothstep(0.35 * sobe, sobe, kf.pe)) * step(-0.4, kf.pe);
  vec3 umido = mix(KF_BARRO, KF_LIMO, smoothstep(0.5, 0.72, kf.larga.a)) * mix(0.75, 1.5, kf.miuda.r);
  diffuseColor.rgb = mix(diffuseColor.rgb * mix(1.0, 0.62, smoothstep(1.35, 0.1, kf.pe) * smoothstep(0.30, 0.62, kf.larga.r)), umido, barro * 0.80);
  float trinca = texture2D(kfRuido, kf.q / 4.1 + kfDesvio * 1.7).b * smoothstep(0.52, 0.66, kf.larga.a) * KF_TRINCA;
  diffuseColor.rgb *= 1.0 - 0.45 * trinca; kfAltura -= 0.002 * trinca;
} else {
  /* Laje e degrau: água parada escurece em mancha larga e a trinca corre por cima. */
  float parada = smoothstep(0.40, 0.62, 0.7 * kf.larga.a + 0.3 * kf.larga.r), racha = texture2D(kfRuido, kf.q / 3.7 + kfDesvio).b * smoothstep(0.45, 0.6, kf.larga.g);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.56, 0.55, 0.50), parada * mix(0.7, 1.0, kf.miuda.r)) * (1.0 - 0.45 * racha); kfAltura -= 0.002 * racha;
}`;

const TRECHOS = {
  reboco: /* glsl */`diffuseColor.rgb = kfDeitada ? kfConcreto(kf, 0.92) : kfReboco(kf, diffuseColor.rgb);`,
  /* Alvenaria sem reboco, amarrada por pilar e viga de concreto quando a parede é grande. */
  bloco: /* glsl */`
if (kfDeitada) diffuseColor.rgb = kfConcreto(kf, 0.92);
else {
  float grande = step(1.15, kf.h.x) * step(1.0, kf.h.y), torto = 0.02 * (kf.miuda.r - 0.5);
  float moldura = grande * max(1.0 - smoothstep(0.17, 0.176, kf.quina + torto), 1.0 - smoothstep(0.20, 0.206, kf.topo + torto));
  if (moldura > 0.5) { diffuseColor.rgb = kfConcreto(kf, 1.02); kfAltura += 0.02; } else diffuseColor.rgb = kfBloco(kf, 1.0 - grande);
}`,
  /* Bloco sem pilar desenhado, para casa pronta que já traz a própria estrutura. `cor` afina o barro. */
  tijolo: /* glsl */`{ vec3 barro = diffuseColor.rgb; diffuseColor.rgb = (kfDeitada ? kfConcreto(kf, 0.92) : kfBloco(kf, 0.0)) * barro; }`,
  /* Foto boa que só precisava do tempo por cima: chuva, barro no pé e trinca. */
  foto: /* glsl */`diffuseColor.rgb *= KF_TOM * mix(0.86, 1.08, kf.larga.r); kfAspero = 0.92;`,
  /* Casa pronta em GLB: a foto dela só diz onde é bloco e onde é tinta azul; a matéria passa a ser a do kit. */
  molde: /* glsl */`
{ vec3 foto = diffuseColor.rgb; float alto = max(foto.r, max(foto.g, foto.b)), croma = alto - min(foto.r, min(foto.g, foto.b)); kfAspero = 0.85;
  float bloco = smoothstep(1.7, 2.3, foto.r / max(foto.g, 0.01)) * smoothstep(0.06, 0.14, croma), azul = smoothstep(1.12, 1.4, foto.b / max(foto.r, 0.01)) * smoothstep(0.02, 0.06, croma);
  if (!kfDeitada && bloco > 0.4) diffuseColor.rgb = kfBloco(kf, 0.0);
  else if (!kfDeitada && azul > 0.4) diffuseColor.rgb = kfReboco(kf, vec3(0.200, 0.315, 0.355)) * mix(0.80, 1.0, smoothstep(0.02, 0.16, alto));
  else { float cinza = dot(foto, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(foto, vec3(cinza), 0.45) * min(1.0, 0.24 / max(cinza, 0.01)) * mix(0.7, 1.05, kf.larga.r); kfAspero = 0.92; } }`,
  /* Concreto de fôrma: tábua marcada na parede alta, quina comida. */
  concreto: /* glsl */`
{ diffuseColor.rgb = kfConcreto(kf, KF_TOM);
  if (!kfDeitada && kf.h.y > 0.9) { float t = abs(fract(kf.q.y / 0.62) - 0.5) * 0.62, px = fwidth(kf.q.y); float junta = (1.0 - smoothstep(0.004, 0.009 + px, t)) * smoothstep(0.03, 0.006, px) * step(0.35, kf.larga.r); diffuseColor.rgb *= 1.0 - 0.30 * junta; kfAltura -= 0.003 * junta; }
  float gasta = smoothstep(0.045, 0.0, min(kf.quina, kf.topo) + 0.035 * (kf.miuda.r - 0.45)) * step(0.45, kf.h.x); diffuseColor.rgb *= 1.0 + 0.30 * gasta * (kfDeitada ? 0.0 : 1.0); }`,
};

const f = (v) => v.toFixed(3);
/* `tipo`: reboco, bloco, tijolo, concreto, molde (casa em GLB, com a `foto` dela) ou foto (`base` é o material pronto).
   `cor` pinta o reboco e o tijolo; `tom` clareia o concreto, a foto e o tijolo; `junta` engrossa a massa entre os blocos. */
export function paredeDoKit(tipo, { cor = 0xffffff, tom = 1, gasto = 1, chuva = 1, trinca = 1, junta = 1, comAO = false, foto = null, base = null, planta }) {
  const m = base ? base.clone() : new THREE.MeshStandardMaterial({ map: foto, color: tipo === 'reboco' || tipo === 'tijolo' ? cor : 0xffffff, roughness: 0.92, metalness: 0, vertexColors: comAO }); m.name = `kf-${tipo}`; if (tipo === 'tijolo') m.color.multiplyScalar(tom);
  const pars = `\n#define KF_GASTO ${f(gasto)}\n#define KF_CHUVA ${f(chuva)}\n#define KF_TRINCA ${f(trinca)}\n#define KF_TOM ${f(tom)}\n#define KF_JUNTA ${f(junta)}\n${PARS}`;
  return ligaTrecho(m, { chave: `${tipo}-${f(gasto)}-${f(chuva)}-${f(trinca)}-${f(tom)}-${f(junta)}`, pars, trecho: `${FACE}\n${TRECHOS[tipo]}\n${TEMPO}`, planta });
}
