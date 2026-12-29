/* Kit favela, chão: a foto do piso ganha remendo, trinca, poça e óleo; terra, limo e lixo miúdo só encostam na parede.
   Quem diz onde está a parede é a planta do mapa, então o meio da rua continua limpo para ler o adversário. */
import * as THREE from 'three';
import { ligaTrecho, sorteio } from './kit_favela_base.js';
import { Fundicao } from './kit_favela_topo.js';

const TOM = { asfalto: [0.86, 0.87, 0.89], cimento: [0.92, 0.92, 0.91], terra: [0.70, 0.64, 0.56] };
const f = (v) => v.toFixed(3);
/* Onde a água para: a mesma conta para o piso e para a tinta em cima dele. */
const POCA = /* glsl */`mapa.a * 0.52 + larga.a * 0.27 + larga.r * 0.07 + miuda.r * 0.10 + miuda.g * 0.02`;
export const CHAO = /* glsl */`
{ vec2 q = vKfP.xz, vira = vec2(q.y, -q.x); vec4 mapa = texture2D(kfRuido, q / 23.0 + 0.31), larga = texture2D(kfRuido, q / 6.1), miuda = texture2D(kfRuido, vira / 1.07);
  float px = fwidth(q.x) + fwidth(q.y), perto = 1.0 - smoothstep(0.006, 0.05, px);
  vec3 c = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), 0.55) * KF_TINTA * mix(0.74, 1.16, mapa.r) * mix(0.88, 1.08, larga.r); kfAspero = 0.92; kfAltura = 0.0012 * miuda.g;
#ifdef KF_REMENDO
  /* Remendo de massa nova: retângulo torto, um a cada tantos metros, com a beira mais alta que a rua. */
  { vec2 T = vec2(5.7, 4.9), id = floor(q / T + 0.5), p = q - id * T + (vec2(kfSorte(id), kfSorte(id + 9.0)) - 0.5) * 1.9; vec2 meio = vec2(0.55 + 0.75 * kfSorte(id + 3.0), 0.4 + 0.5 * kfSorte(id + 5.0));
    vec2 d = abs(p) - meio + 0.10 * (larga.r - 0.5) + 0.05 * (miuda.r - 0.5); float fora = max(d.x, d.y), tem = step(0.52, kfSorte(id + 17.0));
    float dentro = tem * (1.0 - smoothstep(0.0, 0.012 + px, fora)), beira = tem * (1.0 - smoothstep(0.0, 0.05 + px, abs(fora))); c = mix(c, c * vec3(0.56, 0.565, 0.58) * mix(0.9, 1.15, miuda.g), dentro); c *= 1.0 - 0.38 * beira * perto; kfAltura += 0.006 * dentro; }
#endif
  float racha = texture2D(kfRuido, q / 5.3 + 0.4).b * smoothstep(0.44, 0.60, larga.a), fina = texture2D(kfRuido, vira / 2.3).b * smoothstep(0.55, 0.70, mapa.a) * perto;
#ifndef KF_COSTURA
  c *= 1.0 - 0.58 * max(racha, 0.7 * fina); kfAltura -= 0.004 * racha;
#endif
#ifdef KF_PEDRISCO
  /* Terra pisada: pedrinha solta, torrão e a rachadura do barro que secou. */
  { vec2 g = (q * mat2(0.8, -0.6, 0.6, 0.8)) / 0.11, id = floor(g), p = g - id - 0.5; float s = kfSorte(id), s2 = kfSorte(id + 13.0), pedra = step(1.0 - KF_PEDRISCO * (0.25 + 0.6 * larga.r), s) * (1.0 - smoothstep(0.05 + 0.13 * kfSorte(id + 3.0), 0.09 + 0.15 * kfSorte(id + 3.0), length((p + 0.62 * (vec2(kfSorte(id + 5.0), kfSorte(id + 8.0)) - 0.5)) * vec2(1.0, 1.0 + s2)))) * perto;
    float torrao = texture2D(kfRuido, q / 0.47).r, seca = texture2D(kfRuido, q / 2.9 + 0.13).b * smoothstep(0.35, 0.62, larga.r) * (1.0 - smoothstep(0.02, 0.09, px)); c *= mix(1.0, mix(0.70, 1.26, torrao), 1.0 - smoothstep(0.02, 0.12, px)) * (1.0 - 0.42 * seca); c = mix(c, vec3(0.25, 0.215, 0.17) * mix(0.45, 1.15, kfSorte(id + 11.0)), pedra * 0.8); kfAltura += 0.007 * pedra + 0.004 * torrao - 0.004 * seca; }
#endif
  float oleo = smoothstep(0.70, 0.86, texture2D(kfRuido, q / 9.7 + 0.77).a) * smoothstep(0.35, 0.7, larga.r); c *= 1.0 - 0.34 * oleo; kfAspero -= 0.22 * oleo;
  float junto = kfChao(q).g, parede = junto + (larga.r - 0.5) * 0.7 + (miuda.r - 0.5) * 0.22, pe = 1.0 - smoothstep(0.04, 0.62, parede), encosta = 1.0 - smoothstep(0.2, 1.7, parede);
  vec3 terra = mix(vec3(0.150, 0.112, 0.074), vec3(0.082, 0.092, 0.038), smoothstep(0.52, 0.72, larga.a) * pe * KF_LIMO_CHAO) * mix(0.66, 1.4, miuda.r); c *= 1.0 - 0.26 * encosta; c = mix(c, terra, pe * 0.84) * mix(0.5, 1.0, smoothstep(0.0, 0.42, junto + 0.12 * (miuda.r - 0.5))); kfAltura += pe * 0.010 * miuda.r;
  /* Folha seca, pedrisco e papel: um cisco por quadradinho, só onde a vassoura não chega. */
  { vec2 id = floor(vira / 0.105), p = fract(vira / 0.105) - 0.5; float s = kfSorte(id), a = s * 40.0; p = mat2(cos(a), -sin(a), sin(a), cos(a)) * (p + 0.3 * (vec2(kfSorte(id + 2.0), kfSorte(id + 4.0)) - 0.5));
    float cisco = step(0.80, kfSorte(id + 7.0)) * (1.0 - smoothstep(0.75, 1.0, length(p * vec2(4.0, 6.5 + 5.0 * s)))) * smoothstep(0.15, 0.6, encosta) * perto; c = mix(c, s < 0.62 ? vec3(0.17, 0.10, 0.045) : s < 0.9 ? vec3(0.24, 0.22, 0.19) : vec3(0.50, 0.48, 0.44), cisco * 0.9); kfAltura += 0.004 * cisco; }
  float campo = ${POCA} - 0.10 * pe, agua = smoothstep(KF_POCA, KF_POCA + 0.035 + 0.5 * fwidth(campo), campo), umido = smoothstep(KF_POCA - 0.13, KF_POCA + 0.01, campo);
  c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))) * vec3(0.88, 0.99, 1.08), max(0.45 * umido, agua)) * mix(1.0, 0.66, umido) * mix(1.0, 0.55, agua); kfAspero = mix(mix(kfAspero, 0.72, umido), 0.10, agua); kfAltura *= 1.0 - agua; kfLiso = agua;
  diffuseColor.rgb = c; }`;

/* Entra no próprio material `m`, sem trocar o objeto: a foto que o mapa carrega depois continua valendo. */
/* `tom` troca a cor média do piso, [r, g, b]; `limo` é quanto o pé da parede esverdeia; `pedrisco`, de 0 a 1, solta pedra e racha o barro. */
export function chaoDoKit(m, { tipo = 'asfalto', planta, poca = 0.80, tom = TOM[tipo], limo = 1, pedrisco = 0 }) {
  const pars = `\n#define KF_TINTA vec3(${tom.map(f)})\n#define KF_LIMO_CHAO ${f(limo)}\n#define KF_POCA ${f(poca)}\n${tipo === 'asfalto' ? '#define KF_REMENDO\n' : ''}${pedrisco ? `#define KF_PEDRISCO ${f(pedrisco)}\n` : ''}`;
  m.name = `kf-chao-${tipo}`; return ligaTrecho(m, { chave: `chao-${tipo}-${f(poca)}-${tom.map(f)}-${f(limo)}-${f(pedrisco)}`, pars, trecho: CHAO, planta });
}

/* Faixa de pedestre e linha de cal: a mesma malha do mapa, com a tinta comida pelo pneu e sumindo na poça. */
const TINTA = /* glsl */`
{ vec2 q = vKfP.xz, vira = vec2(q.y, -q.x); vec4 mapa = texture2D(kfRuido, q / 23.0 + 0.31), larga = texture2D(kfRuido, q / 6.1), miuda = texture2D(kfRuido, vira / 1.07), grao = texture2D(kfRuido, q / 0.31);
  float falta = 0.34 * larga.r + 0.30 * miuda.r + 0.20 * grao.r + 0.16 * miuda.g, w = 0.03 + fwidth(falta), agua = smoothstep(KF_POCA - 0.02, KF_POCA + 0.02, ${POCA});
  float racha = texture2D(kfRuido, q / 5.3 + 0.4).b * smoothstep(0.44, 0.60, larga.a);
  diffuseColor.a = (1.0 - smoothstep(KF_RESTA - w, KF_RESTA + w, falta)) * (1.0 - agua) * (1.0 - 0.8 * racha) * 0.9; diffuseColor.rgb *= mix(0.62, 1.0, miuda.r) * mix(0.8, 1.05, larga.a); kfAspero = 0.93; }`;
/* `resta`: de 0 a 1, quanto da tinta ainda está lá. */
export function tintaNoChao({ cor = 0xb9b3a4, resta = 0.55, poca = 0.80, planta }) {
  const m = new THREE.MeshStandardMaterial({ name: 'kf-tinta-chao', color: cor, roughness: 0.93, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  return ligaTrecho(m, { chave: `tinta-${f(resta)}-${f(poca)}`, pars: `\n#define KF_RESTA ${f(resta)}\n#define KF_POCA ${f(poca)}\n`, trecho: TINTA, planta });
}

const LATA = [0x9aa0a0, 0x8f3a2c, 0x3f6b8a, 0xa88a3a], PAPEL = [0xa8a08e, 0x8a7a5c, 0xb8b2a4];
/* Mato, caco de tijolo, lata amassada, papelão e ralo encostados na parede. Nada passa de 30 cm, então nada esconde ninguém. */
export function miudezas(mundo, planta, { semente = 5, quantas = 400, ralos = 7 } = {}) {
  const { bounds: b, groundHeightAt } = mundo, F = new Fundicao(semente), r = sorteio(semente + 1); let faltam = quantas, faltaRalo = ralos;
  for (let tenta = 0; tenta < quantas * 40 && faltam > 0; tenta++) {
    const x = b.minX + 0.3 + r() * (b.maxX - b.minX - 0.6), z = b.minZ + 0.3 + r() * (b.maxZ - b.minZ - 0.6), d = planta.parede(x, z), y = groundHeightAt(x, z);
    if ([[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]].some(([i, j]) => Math.abs(groundHeightAt(x + i, z + j) - y) > 0.02)) continue;
    if (faltaRalo && d > 0.55 && d < 0.8) { faltaRalo--; F.registra('ralo', x, y, z, 0.02); F.tinta(0x6f6a60).caixa(x, y + 0.004, z, 0.62, 0.012, 0.46).tinta(0x14130f).caixa(x, y + 0.006, z, 0.52, 0.012, 0.36).tinta(0x3f3b36); for (let k = 0; k < 7; k++) F.caixa(x - 0.225 + k * 0.075, y + 0.008, z, 0.03, 0.014, 0.36); continue; }
    if (d < 0.04 || d > 0.34) continue; faltam--; const s = r(), a = r() * 6.3;
    if (s < 0.55) {
      const n = 5 + Math.floor(r() * 7), alto = 0.09 + 0.17 * r(); F.registra('mato', x, y, z, alto);
      for (let k = 0; k < n; k++) { const v = a + k * 2.4, l = alto * (0.55 + 0.45 * r()), abre = l * (0.35 + 0.5 * r()), w = 0.008 + 0.008 * r(), cx = Math.cos(v), cz = Math.sin(v), p = (u, h, e) => new THREE.Vector3(x + cx * u - cz * e, y + h, z + cz * u + cx * e), cima = new THREE.Vector3(cx * 0.3, 0.9, cz * 0.3).normalize();
        F.tinta(r() < 0.25 ? 0x8a7a45 : 0x5c6f34, F.varia(0.25)); F.tri(p(0.01, 0, -w), p(0.01, 0, w), p(abre, l, 0), cima); F.tri(p(0.01, 0, w), p(0.01, 0, -w), p(abre, l, 0), cima); }
    } else if (s < 0.78) { F.registra('caco', x, y, z, 0.1); for (let k = 0; k < 3; k++) F.tinta(r() < 0.6 ? 0xa85a38 : 0x8d8578, F.varia(0.2)).caixa(x + (r() - 0.5) * 0.3, y, z + (r() - 0.5) * 0.3, 0.05 + 0.1 * r(), 0.03 + 0.04 * r(), 0.04 + 0.06 * r(), r() * 6); }
    else if (s < 0.9) { F.registra('lata', x, y, z, 0.07); F.tinta(LATA[Math.floor(r() * 4)], F.varia()).torno([[0, 0], [0.03, 0], [0.033, 0.01], [0.027, 0.06], [0.033, 0.11], [0, 0.112]], 8, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, a, 'YXZ')).setPosition(x, y + 0.033, z)); }
    else { F.registra('papel', x, y, z, 0.03); F.tinta(PAPEL[Math.floor(r() * 3)], F.varia()).caixa(x, y + 0.004, z, 0.16 + 0.2 * r(), 0.006, 0.12 + 0.12 * r(), a, 0.05, 0.06); }
  }
  const m = F.malha('kf-miudezas'); m.castShadow = false; return m;
}
