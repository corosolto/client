/* Kit favela, costura: a mesma parede, janela e porta do kit numa malha só, com casas em qualquer giro.
   Cada face diz em que matéria é feita; o mapa inteiro usa um material e gasta um desenho por malha. */
import * as THREE from 'three';
import { ligaTrecho } from './kit_favela_base.js';
import { FACE, PARS, TEMPO, TRECHOS } from './kit_favela_paredes.js';
import { PARS_VAO, VAOS } from './kit_favela_aberturas.js';
import { PARS_PISO, PISO } from './kit_favela_piso.js';
import { PARS_OBJETO, OBJETO } from './kit_favela_objeto.js';

export const MATERIA = Object.freeze({ reboco: 0, bloco: 1, concreto: 2, liso: 3, janela: 4, porta: 5, telha: 6, asfalto: 7, cimento: 8, degrau: 9, faixa: 10, quadra: 11, lata: 12, vidro: 13, madeira: 14, mural: 15, pilha: 16, roda: 17 });
const CHEIO = 0.345;   // clareza do concreto que o kit desenha com tom 1

/* A trinca do kit é uma textura de 4,1 m que se repete e faz voltas. A parede da costura usa a placa sorteada do piso, com a sorte da casa. */
const RACHA = `{ vec2 qr = kf.q + vKfP.w * vec2(31.0, 17.0); vec4 torce = texture2D(kfRuido, qr / 1.9); float pr = fwidth(kf.q.x) + fwidth(kf.q.y), areia = texture2D(kfRuido, qr / 0.41).g;
  vec2 qt = qr + 0.14 * (torce.ra - 0.5) + 0.012 * (areia - 0.5); float racha = kfFenda(kfPlacas(qt / 2.7).y * 2.7, 0.0012 + 0.0035 * areia, pr) * smoothstep(0.47, 0.59, texture2D(kfRuido, qr / 13.0 + 0.6).a) * smoothstep(0.34, 0.52, torce.r);
  diffuseColor.rgb *= 1.0 - 0.55 * racha; kfAltura -= 0.003 * racha; }`;

const f = (v) => v.toFixed(3);
/* A cor do vértice pinta o reboco e o liso e clareia o concreto. `grade` é a fração de janelas com barra de ferro. */
export function costuraDoKit({ planta, gasto = 1, chuva = 1, trinca = 1, grade = 0.3 }) {
  const m = new THREE.MeshStandardMaterial({ name: 'kf-costura', color: 0xffffff, roughness: 0.9, metalness: 0, vertexColors: true });
  m.defines.KF_COSTURA = '';
  const pars = `\n#define KF_GASTO ${f(gasto)}\n#define KF_CHUVA kfChuva\n#define KF_TRINCA kfTrinca\n#define KF_PORO 0.4\n#define KF_TOM kfTom\n#define KF_GRADE ${f(grade)}\n#define KF_SEMENTE 0.0\nfloat kfTom = 1.0; float kfChuva = ${f(chuva)}; float kfTrinca = ${f(trinca)};\n${PARS}${PARS_VAO}${PARS_PISO}${PARS_OBJETO}`;
  const trecho = /* glsl */`${FACE}
{ float kfMateria = floor(vKfC.w + 0.5); diffuseColor.rgb = vColor; kfTom = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) / ${f(CHEIO)};
  /* Laje e forro de uma face só: a mancha larga do kit, feita para parede, viraria camuflagem. */
  if (kfDeitada && kfMateria < 6.5) kf.larga = mix(vec4(0.5), kf.larga, vKfW.y < 0.0 ? 0.25 : 0.5);
  if (kfMateria > 16.5) ${OBJETO.roda}
  else if (kfMateria > 11.5) {
    if (kfMateria < 12.5) ${OBJETO.lata}
    else if (kfMateria < 13.5) ${OBJETO.vidro}
    else if (kfMateria < 14.5) ${OBJETO.madeira}
    else if (kfMateria < 15.5) { ${OBJETO.mural} ${TEMPO} }
    else ${OBJETO.pilha}
  } else if (kfMateria > 6.5) {
    if (kfMateria < 7.5) ${PISO.asfalto}
    else if (kfMateria < 8.5) ${PISO.cimento}
    else if (kfMateria < 9.5) ${PISO.degrau}
    else if (kfMateria < 10.5) ${PISO.faixa}
    else ${PISO.quadra}
  } else if (kfMateria > 3.5) {
    diffuseColor.rgb = vec3(1.0);
    if (kfMateria < 4.5) ${VAOS.janela}
    else if (kfMateria < 5.5) ${VAOS.porta}
    else ${VAOS.telha}
  } else {
    if (kfMateria < 0.5) { ${TRECHOS.reboco} }
    else if (kfMateria < 1.5) { ${TRECHOS.bloco} kfChuva *= 0.8; }
    else if (kfMateria < 2.5) { ${TRECHOS.concreto} kfChuva *= kf.h.y < 0.6 ? 0.3 : 0.65; }
    else { kfChuva *= 0.25; kfTrinca = 0.0; diffuseColor.rgb *= mix(0.80, 1.10, kf.larga.r) * mix(0.93, 1.05, kf.miuda.r); kfAltura = 0.0006 * kf.miuda.g; kfAspero = 0.78; }
    if (!kfDeitada) kfTrinca = 0.0;
    if (kfMateria < 2.5 || !kfDeitada) { ${TEMPO} }
    if (!kfDeitada && kfMateria < 2.5 && abs(kfMateria - 1.0) > 0.5) ${RACHA}
  } }`;
  ligaTrecho(m, { chave: `costura-${f(gasto)}-${f(chuva)}-${f(trinca)}-${f(grade)}`, pars, trecho, planta });
  /* A cor do vértice é a tinta e já entrou no trecho; o passo comum pintaria também o tijolo e a janela. */
  const liga = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { liga(s, r); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', ''); };
  return m;
}
