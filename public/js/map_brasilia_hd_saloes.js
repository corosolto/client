/* Salões da Praça HD: piso polido que devolve a sala e vidro que só escurece para quem está do lado de fora. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ehBaixa } from './mapquality.js';
import { LOOK } from './look.js';
import { RAIO_GLSL } from './map_brasilia_hd_agua.js';
import { semClarao, vidraca } from './map_brasilia_hd_pecas.js';
import { semFolga } from './map_brasilia_hd_chao.js';

/* `olho` é de onde a sala é fotografada; `caixa`, as paredes e vidraças que o reflexo enxerga; `dentro`, o lado de quem nasce, para o vidro;
   `rebote`, a claridade que a boca aberta do salão joga no piso e a foto, tirada de dentro, não pega;
   `vao`: por onde entra a claridade da praça ao sol, [dos dois lados em x, sentido em z, z da fachada, metros que ela alcança, força];
   `calcada`, o que a praça ao sol devolve ao mármore de fora que está na sombra; `vazio`, quanto sobra da luz do fundo da sala para quem olha da rua; `rente`: piso sem laje própria, que não faz sombra; `negra`: o granito preto da sala é polido e devolve as janelas;
   `tom`, o que tira do mármore o amarelo da luz debaixo de laje baixa; `tomNoite`, o mesmo com a lâmpada acesa. `rua` e `varanda`: de onde sai a foto que a vidraça devolve e até onde vão as colunas e o beiral. */
const SALOES = {
  stf: { piso: 'respawn-stf', negra: true, olho: [0, 3, 93], caixa: [[-14, 1.2, 76], [14, 10.4, 102]], fora: 0.94, vao: [0, -1, 76, 5, 0.8], calcada: 1.8, rua: [0, 5, 73.4], varanda: [[-19, 1.2, 68.5], [19, 10.4, 118]] },
  planalto: { piso: 'respawn-planalto', olho: [0, 1.9, -84], caixa: [[-37, 0, -102], [37, 4, -70.5]], dentro: [0, 2, -95], fora: 0.92, espelho: 0.8, rebote: 2.4, vao: [0, 1, -70.5, 6, 4], calcada: 1.8, vazio: 0.18, tom: [0.97, 1.15, 1.46], rua: [0, 7.5, -67.5], longe: true, varanda: [[-34.5, 0, -104.5], [34.5, 12.9, -70]] },
  'casa-cha': { olho: [41, 0, 0], caixa: [[33.1, -1.7, -17.3], [48.9, 1.5, 17.3]], espelho: 0.6, rente: true, vao: [1, 0, 0, 2.5, 0.8], tom: [1.03, 1.27, 1.73], tomNoite: [1.2, 1.22, 1.28] },
};
const VIDRO = { fora: 0.8, dentro: 0.1, brilhoDentro: 0.35 }, BIOMBO = { fora: 0.8, dentro: 0.14, brilhoDentro: 0.35, tom: 0x242424 }, VIDRO_ACESO = 0.28, FORRO_ACESO = [0.05, 0.04, 0.033];
/* Os quatro lados são vidro e o céu entra azul; o olho dentro da sala já compensou, a câmera do jogo não. */
const POLIDO = { aspereza: 0.07, relevo: 0.08, espelho: 0.17, forca: 1.25, corDaLuz: 0.3 }, FUME = 0x3e4242;

/* Céu baixo que se vê por uma vidraça: azul lavado com sol branco, rosado com sol de fim de tarde. */
const ceuDaHora = (forca) => { const { b } = new THREE.Color(LOOK.praca_poderes_hd.sol.cor), t = THREE.MathUtils.clamp((b - 0.22) / 0.46, 0, 1); return new THREE.Vector3(0.6, 0.37, 0.27).lerp(new THREE.Vector3(0.36, 0.46, 0.57), t).multiplyScalar(forca); };
/* Quem olha de fora vê um saguão atrás do vidro de proteção: à noite, fundo de pedra a 7 m, forro aceso e piso que devolve a luz; de dia, a penumbra e a vidraça dos fundos a 16 m. De dentro, só vidro. */
const SAGUAO = `
uniform float uDeDia; uniform vec3 uCeuLa;
float mudaLa(float x) { float i = floor(x), f = fract(x); f *= f * (3.0 - 2.0 * f); return mix(fract(sin(i * 12.9898) * 43758.5453), fract(sin((i + 1.0) * 12.9898) * 43758.5453), f); }
vec3 saguao(vec3 p, vec3 d) {
  float fundo = mix(7.0, 16.0, uDeDia) / max(abs(d.z), 0.05), lado = (6.0 - p.x * sign(d.x)) / max(abs(d.x), 0.001), alto = d.y > 0.0 ? (4.9 - p.y) / max(d.y, 0.001) : (p.y - 1.2) / max(-d.y, 0.001), t = min(fundo, min(lado, alto));
  vec3 q = p + d * t; float dz = abs(q.z - p.z), sobe = clamp((q.y - 1.2) / 3.7, 0.0, 1.0), lampada = exp(-3.0 * length(vec2(fract(q.x / 2.0) - 0.5, fract(dz / 2.0) - 0.5)));
  vec3 parede = vec3(0.115, 0.078, 0.044) * (0.35 + 1.1 * sobe * sobe) * (0.6 + 0.4 * step(0.03, fract(q.x / 1.4 + 0.1)) * step(0.03, fract(q.y / 1.2)));
  if (uDeDia > 0.5) {
    vec2 pano = abs(fract(vec2(q.x / 1.9, (q.y - 1.2) / 1.55)) - 0.5) * vec2(1.9, 1.55), fio = fwidth(q.xy) + 1e-3; float vidraca = smoothstep(0.9 + fio.x, 0.9 - fio.x, pano.x) * smoothstep(0.73 + fio.y, 0.73 - fio.y, pano.y) * smoothstep(0.12 - fio.x, 0.12 + fio.x, abs(mod(q.x + 4.5, 9.0) - 4.5) - 0.4);
    float copa = 1.8 + 0.42 * mudaLa(q.x * 0.55 + 3.0) + 0.22 * mudaLa(q.x * 2.3 + 7.0) + 0.1 * mudaLa(q.x * 9.0), folha = mudaLa(q.x * 3.7 + 5.0 * mudaLa(q.y * 4.3)) * mudaLa(q.y * 6.1 + 4.0 * mudaLa(q.x * 2.9 + 11.0));
    vec3 la = mix(uCeuLa * vec3(0.062, 0.071, 0.04) * (0.5 + 1.6 * folha), uCeuLa * (0.62 + 0.2 * smoothstep(copa, 4.9, q.y)), smoothstep(copa - 0.1, copa + 0.1, q.y)) * vidraca;
    if (t == alto) return d.y > 0.0 ? vec3(0.085, 0.08, 0.072) * (0.5 + 0.9 * smoothstep(6.0, 16.0, dz)) : vec3(0.1, 0.098, 0.092) * (0.4 + 2.2 * smoothstep(5.0, 16.0, dz) * vidraca);
    return t == lado ? vec3(0.035, 0.035, 0.036) * (0.6 + 0.8 * smoothstep(4.0, 16.0, dz)) : la;
  }
  if (t == alto) return d.y > 0.0 ? vec3(0.12, 0.092, 0.062) * (0.5 + 4.0 * lampada * lampada) : vec3(0.05, 0.037, 0.025) * (0.4 + 1.2 * smoothstep(0.0, 7.0, dz));
  return t == lado ? parede * 0.6 : parede;
}`;

/* A calçada no sol acende o teto e as colunas perto da fachada e some para dentro; sem isso o forro era uma cor só. */
const PEDRA_DA_PRACA = [0.55, 0.52, 0.47];
/* Sol baixo estica as sombras pela praça e sobra menos chão claro para devolver luz. */
const pracaClara = () => { const { pos } = LOOK.praca_poderes_hd.sol; return Math.min(1, 2 * pos[1] / Math.hypot(...pos)); };
const claraoDaPraca = (vista) => { const { cor, i, pos } = LOOK.praca_poderes_hd.sol, c = new THREE.Color(cor), forca = vista * i * pos[1] / Math.hypot(...pos); return new THREE.Vector3(c.r, c.g, c.b).multiply(new THREE.Vector3(...PEDRA_DA_PRACA)).multiplyScalar(forca); };
const ONDE = `
float funduraEm(vec3 p) { vec3 meio = 0.5 * (uCaixaMin + uCaixaMax); return uVao.x > 0.5 ? uCaixaMax.x - meio.x - abs(p.x - meio.x) : uVao.y * (uVao.z - p.z); }
float salaEm(vec3 p) { vec3 q = max(uCaixaMin - p, p - uCaixaMax); return (1.0 - smoothstep(0.3, 1.2, uVao.x > 0.5 ? q.z : q.x)) * (1.0 - smoothstep(2.4, 3.2, q.y)) * smoothstep(3.0, 0.0, q.z * step(uVao.y, 0.0) * (1.0 - uVao.x)); }
float vazioEm(vec3 p) { float longe = smoothstep(1.0, 10.0, length(max(max(uCaixaMin - cameraPosition, cameraPosition - uCaixaMax), 0.0))); return mix(1.0, uVazio, longe * salaEm(p) * smoothstep(0.0, 4.5, funduraEm(p))); }`;
const DO_VAO = `#include <lights_fragment_end>
{ vec3 nV = inverseTransformDirection(normal, viewMatrix), praca = uVao.x > 0.5 ? vec3(sign(vNoVao.x - 0.5 * (uCaixaMin.x + uCaixaMax.x)), -0.7, 0.0) : vec3(0.0, -0.7, uVao.y);
  float d = funduraEm(vNoVao), vira = 0.5 + 0.5 * dot(nV, normalize(praca)), sala = salaEm(vNoVao) * step(nV.y, 0.5) * smoothstep(-6.0, -1.0, d);
  vec3 q = max(uCaixaMin - vNoVao, vNoVao - uCaixaMax); float naRua = max(smoothstep(0.0, 1.5, max(q.x, q.z)), smoothstep(1.0, -1.0, d));
  float noEscuro = naRua * (1.0 - smoothstep(0.02, 0.9, reflectedLight.directDiffuse.g)) * (1.0 - smoothstep(0.3, 0.7, abs(nV.y))), lado = 0.5 + 0.5 * dot(nV, normalize(praca + vec3(uLadoDoSol, 0.0, 0.0)));
  lado *= lado; noEscuro *= (0.24 + 1.0 * lado * lado) * mix(0.6, 1.0, smoothstep(0.0, 3.5, vNoVao.y - uCaixaMin.y));
  reflectedLight.indirectDiffuse *= 1.0 - (uVao.x > 0.5 ? 0.3 : 0.58) * step(0.001, uClarao.x) * sala * smoothstep(0.5, 2.2 * uVao.w, d);
  reflectedLight.indirectDiffuse += max(uClarao * sala * exp(-max(d, 0.0) / uVao.w) * vira * vira, uCalcada * noEscuro) * BRDF_Lambert(material.diffuseColor); }`;
const RECEBE = new Set(['reboco', 'marmore', 'azulejo', 'louca']);
function comVao(base, [min, max], vao, clarao, calcada, vazio) {
  const soFundo = base.name === 'hd-granito', nada = new THREE.Vector3();
  const m = base.clone();
  m.onBeforeCompile = (s, r) => {
    base.onBeforeCompile.call(base, s, r); levaMundo(s, 'vNoVao'); Object.assign(s.uniforms, { uCaixaMin: { value: min }, uCaixaMax: { value: max }, uVao: { value: vao }, uClarao: { value: soFundo ? nada : clarao }, uCalcada: { value: soFundo ? nada : calcada }, uLadoDoSol: { value: Math.sign(LOOK.praca_poderes_hd.sol.pos[0]) }, uVazio: { value: vazio } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNoVao; uniform vec3 uCaixaMin, uCaixaMax, uClarao, uCalcada; uniform vec4 uVao; uniform float uLadoDoSol; uniform float uVazio;${ONDE}\nfloat naSala(vec3 p) { vec3 q = max(uCaixaMin - p, p - uCaixaMax); return 1.0 - smoothstep(0.0, 0.4, max(max(q.x, q.z), q.y - 1.2)); }`).replace('#include <lights_fragment_end>', DO_VAO).replace('#include <opaque_fragment>', 'outgoingLight *= vazioEm(vNoVao);\n#include <opaque_fragment>')
      .replace('parede * sujo', 'parede * sujo * (1.0 - naSala(vNoVao))').replace('parede * barro', 'parede * barro * (1.0 - naSala(vNoVao))');
  };
  m.customProgramCacheKey = () => `${base.customProgramCacheKey()}+vao`; return m;
}

const levaMundo = (s, nome = 'vNoMundo') => {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 ${nome};`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${nome} = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
};

const NEUTRA = '\nvec4 neutra(vec4 c, float cor){ return vec4(mix(vec3(dot(c.rgb, vec3(.2126, .7152, .0722))), c.rgb, cor), c.a); }\n';
/* O beiral e a laje são perto; o que se vê pelo vão é a praça, dezenas de metros à frente. Com tudo na caixa da varanda, as pontas da fachada esticavam o reflexo. */
/* De dia, atrás do fumê do palácio: três andares com laje, forro, coluna branca a cada 4 m e cortina em parte dos vãos. */
const ANDARES = `
uniform vec3 uCeuLa;
float acaso(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
vec3 andares(vec3 p, vec3 d, vec3 n) {
  bool deLado = abs(n.x) > abs(n.z); float u = deLado ? p.z : p.x, du = deLado ? d.z : d.x, dw = max(abs(deLado ? d.x : d.z), 0.04);
  float andar = floor((p.y - 4.5) / 2.63), chao = 4.5 + 2.63 * andar, teto = chao + 2.45;
  if (p.y > teto) return vec3(0.0);
  float tFundo = 9.0 / dw, tY = d.y > 0.0 ? (teto - p.y) / max(d.y, 0.001) : (p.y - chao) / max(-d.y, 0.001), tPano = 0.35 / dw, tFuste = 2.6 / dw;
  float uPano = u + du * tPano, vao = floor(uPano / 1.75), quer = acaso(vec2(floor(vao / 3.0), andar + 3.0)), abre = 0.25 + 0.75 * acaso(vec2(vao, andar + 9.0)), noVao = fract(uPano / 1.75);
  float forro = 0.35 + 0.65 * exp(-0.35 * min(tFundo, tY) * dw);
  if (quer < 0.36 && noVao < abre && tPano < tY) { float prega = 0.5 + 0.5 * sin(uPano * 38.0 + 2.6 * sin(uPano * 5.3 + vao)); prega = mix(prega, 0.5, clamp(12.0 * fwidth(uPano), 0.0, 1.0)); return LUZ_DE_FORA * vec3(0.04, 0.037, 0.031) * (0.68 + 0.32 * prega) * (0.6 + 0.4 * smoothstep(chao, teto, p.y + d.y * tPano)); }
  float uFuste = u + du * tFuste, longe = (fract(uFuste / 4.0 + 0.5) - 0.5) * 4.0 / 0.3;
  if (abs(longe) < 1.0 && tFuste < tY) return LUZ_DE_FORA * vec3(0.031, 0.03, 0.028) * (0.35 + 0.65 * sqrt(1.0 - longe * longe));
  if (tY < tFundo) return LUZ_DE_FORA * (d.y > 0.0 ? vec3(0.02, 0.019, 0.017) : vec3(0.012, 0.011, 0.009)) * forro;
  return LUZ_DE_FORA * 0.01;
}`.replaceAll('LUZ_DE_FORA', '(uCeuLa / dot(uCeuLa, vec3(0.2126, 0.7152, 0.0722)))');

const PRACA = [[-75, 0, -72], [75, 60, 70]], ponto = (p) => `vec3(${p.map((v) => v.toFixed(1)).join(', ')})`;
const NA_RUA = `
vec3 raioNaRua(vec3 r, vec3 p){ vec3 m = max((uCaixaMax - p) / r, (uCaixaMin - p) / r); if (m.y < min(m.x, m.z)) return p + r * m.y - uOlhoCubo;
  m = max((${ponto(PRACA[1])} - p) / r, (${ponto(PRACA[0])} - p) / r); return p + r * min(min(m.x, m.y), m.z) - uOlhoCubo; }`;
const naVaranda = (raio, resto) => THREE.ShaderChunk.envmap_physical_pars_fragment.replace('envMapRotation * reflectVec', 'reflectVec')
  .replace('textureCubeUV( envMap, reflectVec, roughness );', `${resto} * neutra( textureCubeUV( envMap, ${raio}( reflectVec, clamp( vNoMundo, uCaixaMin, uCaixaMax ) ), roughness ), 0.5 );`);
const NA_VARANDA = `${RAIO_GLSL}${NEUTRA}${naVaranda('raioNaCaixa', '1.0')}`, NO_LARGO = (forca) => `${NA_RUA}${NEUTRA}${naVaranda('raioNaRua', forca)}`;

function vidroDeSalao(base, nome, ambiente, centro, { fora, dentro, brilhoDentro, tom = FUME, rua, longe, varanda, aceso, andar }) {
  const m = base.clone();
  Object.assign(m, { name: nome, transparent: true, depthWrite: false, opacity: fora, envMap: ambiente }); m.color.setHex(tom);
  m.onBeforeCompile = (s) => {
    levaMundo(s); s.uniforms.uSala = { value: centro }; s.uniforms.uDentro = { value: new THREE.Vector2(dentro, brilhoDentro) }; if (aceso) { s.uniforms.uDeDia = { value: aceso === 'dia' ? 1 : 0 }; s.uniforms.uCeuLa = { value: ceuDaHora(0.62) }; } if (andar) s.uniforms.uCeuLa = { value: ceuDaHora(1) };
    if (rua) {
      Object.assign(s.uniforms, { uOlhoCubo: { value: rua }, uCaixaMin: { value: varanda[0] }, uCaixaMax: { value: varanda[1] } });
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uOlhoCubo, uCaixaMin, uCaixaMax;`).replace('#include <envmap_physical_pars_fragment>', longe ? NO_LARGO(andar ? '0.5' : '0.85') : NA_VARANDA);
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNoMundo; uniform vec3 uSala; uniform vec2 uDentro;${aceso ? SAGUAO : ''}${andar ? ANDARES : ''}`)
      .replace('#include <opaque_fragment>', `vec3 nFace = cross(dFdx(vNoMundo), dFdy(vNoMundo));
float dentro = step(0.0, dot(cameraPosition - vNoMundo, nFace) * dot(uSala - vNoMundo, nFace));
diffuseColor.a = mix(diffuseColor.a, uDentro.x, dentro); outgoingLight *= mix(1.0, uDentro.y, dentro);${aceso ? ' outgoingLight += (1.0 - dentro) * saguao(vNoMundo, normalize(vNoMundo - cameraPosition));' : ''}${andar ? ' outgoingLight += (1.0 - dentro) * andares(vNoMundo, normalize(vNoMundo - cameraPosition), normalize(nFace));' : ''}
#include <opaque_fragment>`);
    vidraca(s);
  };
  m.customProgramCacheKey = () => `hd-vidro-salao${rua ? (longe ? '-largo' : '-rua') : ''}${aceso ? '-aceso' : ''}${andar ? '-andares' : ''}`; m.userData.sala = true;
  return m;
}

const REFLEXO_DA_SALA = THREE.ShaderChunk.envmap_physical_pars_fragment
  .replace('textureCubeUV( envMap, worldNormal, 1.0 );', 'uPolido.z * neutra( textureCubeUV( envMap, worldNormal, 1.0 ), uPolido.y );')
  .replace('textureCubeUV( envMap, reflectVec, roughness );', 'uPolido.x * neutra( textureCubeUV( envMap, raioNaCaixa( reflectVec, clamp( vNoMundo, uCaixaMin, uCaixaMax ) ), roughness ), 0.6 );');

/* Veio longo sorteado por placa: o da textura é curto, morre na junta e se repete a cada 9 m. A textura fica com o tom da pedra e a junta. */
const VEIO = `
float sorte(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fumo(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(sorte(i), sorte(i + vec2(1.0, 0.0)), f.x), mix(sorte(i + vec2(0.0, 1.0)), sorte(i + 1.0), f.x), f.y); }
float veio(float f, float grossura, float some) { return (1.0 - smoothstep(0.0, grossura + some, abs(fract(f) - 0.5))) * grossura / (grossura + some); }
vec3 comVeio(sampler2D pedra, vec2 uv) {
  vec2 laje = uv * vec2(7.0, 8.0), id = floor(laje), q = laje - id, b = min(q, 1.0 - q); float a = 6.2832 * sorte(id + 3.7), borra = length(fwidth(laje));
  vec2 d = mat2(cos(a), sin(a), -sin(a), cos(a)) * (q - 0.5) + 40.0 * vec2(sorte(id), sorte(id + 17.0));
  float torce = 0.8 * fumo(d * vec2(0.7, 1.3)) + 0.17 * fumo(d * vec2(3.2, 5.0)) + 0.07 * fumo(d * 17.0), corpo = fumo(d * 2.3 + 7.0), peso = smoothstep(0.15, 0.85, sorte(id + 9.0));
  float risco = veio(d.y * 1.9 + torce, 0.015 + 0.07 * corpo * corpo, borra) * smoothstep(0.15, 0.7, corpo) + 0.5 * veio(d.y * 5.2 + 2.3 * torce, 0.05, 2.5 * borra) * smoothstep(0.4, 0.75, fumo(d * vec2(1.3, 3.1) + 21.0));
  float nuvem = veio(d.y * 1.9 + torce, 0.34, 0.0) * corpo;
  vec3 lisa = texture2D(pedra, uv, 4.5).rgb * (1.0 - (0.36 * risco + 0.17 * nuvem) * (0.35 + 0.65 * peso) * vec3(1.0, 0.97, 0.92));
  return mix(texture2D(pedra, uv).rgb, lisa, smoothstep(0.012, 0.03, min(b.x, b.y)));
}`;
function pisoPolido(base, nome, olho, [min, max], vao, vazio, { espelho = 1, rebote = 1, rente }) {
  const m = base.clone();
  Object.assign(m, { name: nome, roughness: POLIDO.aspereza, roughnessMap: null, metalnessMap: null, metalness: POLIDO.espelho }); m.normalScale.set(POLIDO.relevo, -POLIDO.relevo);
  m.onBeforeCompile = (s) => {
    if (rente) semFolga(s);
    levaMundo(s); Object.assign(s.uniforms, { uOlhoCubo: { value: olho }, uCaixaMin: { value: min }, uCaixaMax: { value: max }, uVao: { value: vao }, uVazio: { value: vazio }, uPolido: { value: new THREE.Vector3(POLIDO.forca * espelho, POLIDO.corDaLuz, rebote) } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNoMundo; uniform vec3 uOlhoCubo, uCaixaMin, uCaixaMax; uniform vec3 uPolido; uniform vec4 uVao; uniform float uVazio;${ONDE}${RAIO_GLSL}${NEUTRA}`)
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>${VEIO}`).replace('#include <map_fragment>', 'diffuseColor.rgb *= comVeio(map, vMapUv);')
      .replace('#include <opaque_fragment>', 'outgoingLight *= vazioEm(vNoMundo);\n#include <opaque_fragment>').replace('#include <envmap_physical_pars_fragment>', REFLEXO_DA_SALA);
  };
  m.customProgramCacheKey = () => `hd-piso-polido${rente ? '-rente' : ''}`; m.userData.sala = true;
  return m;
}

/* O granito preto só tem o que reflete: fosco, a parede do salão era um bloco escuro sem forma. */
const NEGRA = { aspereza: 0.1, relevo: 0.12, forca: 1.5, cor: 0.65, doChao: 0.06, naRua: 0.22 };
const NA_PEDRA = THREE.ShaderChunk.envmap_physical_pars_fragment
  .replace('textureCubeUV( envMap, reflectVec, roughness );', `${NEGRA.forca.toFixed(2)} * mix( ${NEGRA.naRua.toFixed(2)}, 1.0, noSalao(vNoMundo) ) * mix( ${NEGRA.doChao.toFixed(2)}, 1.0, smoothstep( -0.05, 0.14, reflectVec.y ) ) * neutra( textureCubeUV( envMap, raioNaCaixa( reflectVec, clamp( vNoMundo, uCaixaMin, uCaixaMax ) ), roughness ), ${NEGRA.cor.toFixed(2)} );`);
function pedraPolida(base, nome, olho, [min, max]) {
  const m = base.clone(); Object.assign(m, { name: nome, roughness: NEGRA.aspereza, roughnessMap: null }); m.normalScale.multiplyScalar(NEGRA.relevo);
  m.onBeforeCompile = (s) => {
    levaMundo(s); semClarao(s); Object.assign(s.uniforms, { uOlhoCubo: { value: olho }, uCaixaMin: { value: min }, uCaixaMax: { value: max } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNoMundo; uniform vec3 uOlhoCubo, uCaixaMin, uCaixaMax;\nfloat noSalao(vec3 p) { vec3 d = min(p - uCaixaMin, uCaixaMax - p); return smoothstep(0.3, 0.9, min(d.x, d.z)); }${RAIO_GLSL}${NEUTRA}`).replace('#include <envmap_physical_pars_fragment>', NA_PEDRA);
  };
  m.customProgramCacheKey = () => 'hd-pedra-polida'; m.userData.sala = true;
  return m;
}

/* De dentro, o caixilho aparece contra a luz e fica quase preto; claro, ele virava uma grade branca na frente da praça. */
function caixilhoDeSalao(base, nome, min, max, forro) {
  const m = base.clone(); m.name = nome;
  m.onBeforeCompile = (s) => {
    levaMundo(s); s.uniforms.uCaixaMin = { value: min }; s.uniforms.uCaixaMax = { value: max }; s.uniforms.uForro = { value: forro };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoMundo; uniform vec3 uCaixaMin, uCaixaMax, uForro;')
      .replace('#include <opaque_fragment>', `float longe = smoothstep(0.0, 1.5, length(max(max(uCaixaMin - cameraPosition, cameraPosition - uCaixaMax), 0.0)));
float forro = step(0.7, abs(normalize(cross(dFdx(vNoMundo), dFdy(vNoMundo))).y));
outgoingLight = outgoingLight * mix(0.16, 1.0, max(longe, forro)) + forro * uForro;
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'hd-caixilho-salao'; m.userData.sala = true;
  return m;
}

/* O vidro de proteção do nascer norte fica solto no salão: sem caixilho parecia uma folha maior do que a vidraça de trás. */
const QUADRO = { passo: 1.75, face: 0.05, fundo: 0.14 };
function molduraDe({ x0, x1, y0, y1, z0, z1 }) {
  const barras = [], z = (z0 + z1) / 2, barra = (a, b, c, d) => barras.push(new THREE.BoxGeometry(b - a, d - c, QUADRO.fundo).translate((a + b) / 2, (c + d) / 2, z)), n = Math.round((x1 - x0) / QUADRO.passo), f = QUADRO.face;
  barra(x0 - f, x1 + f, y1, y1 + f); barra(x0 - f, x1 + f, y0, y0 + f);
  for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n; barra(x - f / 2, x + f / 2, y0, y1); }
  return mergeGeometries(barras);
}

export function saloes(kit, eletrica = false) {
  const prontos = new Map(), lixo = [], ambiente = kit.material('vidro').envMap, simples = ehBaixa();
  for (const [id, { olho, caixa, espelho, dentro, rebote, rente, negra, tom = [1, 1, 1], tomNoite = tom, fora = VIDRO.fora, rua, longe, varanda, vao, calcada = 0, vazio = 1 }] of Object.entries(SALOES)) {
    const [min, max] = caixa.map((p) => new THREE.Vector3(...p)), onde = new THREE.Vector3(...olho), centro = dentro ? new THREE.Vector3(...dentro) : min.clone().add(max).multiplyScalar(0.5), forro = new THREE.Vector3(...(eletrica ? FORRO_ACESO : [0, 0, 0])), feitos = new Map(), pisos = [], vidros = [], biombos = [], daRua = rua && !simples ? { rua: new THREE.Vector3(...rua), varanda: varanda.map((p) => new THREE.Vector3(...p)), longe } : {}, abre = new THREE.Vector4(...vao), fundo = eletrica ? 1 : vazio;
    const FAZ = {
      'marmore-polido': (base) => { const m = simples ? base.clone() : pisoPolido(base, `hd-piso-${id}`, onde, [min, max], abre, fundo, { espelho, rebote, rente }); m.color.multiply(new THREE.Color(...(eletrica ? tomNoite : tom))); pisos.push(m); return m; },
      vidro: (base) => { const m = vidroDeSalao(base, `hd-vidro-${id}`, ambiente, centro, { ...VIDRO, ...daRua, fora: eletrica ? VIDRO_ACESO : fora, andar: longe && !eletrica && !simples }); vidros.push(m); return m; },
      aluminio: (base) => caixilhoDeSalao(base, `hd-caixilho-${id}`, min, max, forro),
      'aluminio-escuro': (base) => caixilhoDeSalao(base, `hd-caixilho-${id}`, min, max, forro),
      'vidro-escuro': (base) => { const m = vidroDeSalao(base, `hd-biombo-${id}`, ambiente, centro, eletrica ? { ...BIOMBO, fora: id === 'stf' ? BIOMBO.fora : VIDRO_ACESO, aceso: id === 'stf' } : { ...BIOMBO, aceso: id === 'stf' && 'dia' }); biombos.push(m); return m; },
    };
    const material = (nome, comCor = false) => {
      const chave = `${nome}|${comCor}`;
      if (!feitos.has(chave)) { const m = FAZ[nome](kit.material(nome === 'vidro-escuro' ? 'vidro' : nome, comCor)); feitos.set(chave, m); lixo.push(m); }
      return feitos.get(chave);
    };
    const claro = simples ? null : eletrica ? new THREE.Vector3() : claraoDaPraca(vao[4]);
    const comLuzDoVao = (base) => { if (!feitos.has(base.uuid)) { const m = comVao(base, [min, max], abre, claro, claraoDaPraca(eletrica ? 0 : calcada * pracaClara()), fundo); feitos.set(base.uuid, m); lixo.push(m); } return feitos.get(base.uuid); };
    const polida = (base) => { if (!feitos.has(base.uuid)) { const m = pedraPolida(base, `hd-pedra-${id}`, onde, [min, max]); feitos.set(base.uuid, m); lixo.push(m); pisos.push(m); } return feitos.get(base.uuid); };
    prontos.set(id, { polida: negra && !simples && polida, comLuzDoVao: claro && comLuzDoVao, recebe: (nome) => RECEBE.has(nome) || (nome === 'granito' && fundo < 1), onde, pisos, vidros, biombos, rua: daRua.rua, material, troca: (nome) => nome in FAZ });
  }
  let pronta = simples;
  const salaDo = (lugar) => prontos.get(Object.keys(SALOES).find((k) => SALOES[k].piso === lugar));
  return {
    get pronta() { return pronta; },
    veste(id, grupo) {
      const sala = prontos.get(id); if (!sala) return;
      grupo.traverse((o) => {
        const nome = o.isMesh && o.material.name.replace('hd-', ''); if (sala.comLuzDoVao && sala.recebe(nome)) o.material = sala.comLuzDoVao(o.material); if (nome === 'granito' && sala.polida && !eletrica) o.material = sala.polida(o.material); if (!nome || !sala.troca(nome)) return;
        o.material = sala.material(nome, o.material.vertexColors); if (o.material.transparent) o.castShadow = false;
      });
    },
    volume(lugar, pano) { const sala = salaDo(lugar), nome = pano.mat.name.replace('hd-', ''), luz = nome === 'granito' && sala?.polida || nome !== 'reboco' && sala?.recebe(nome) && sala.comLuzDoVao; return luz ? { ...pano, chave: `${pano.chave}-${lugar}`, mat: luz(pano.mat) } : pano; },
    pisoDo: (lugar) => salaDo(lugar)?.material('marmore-polido'),
    blindagem(lugar) { const mat = salaDo(lugar)?.material('vidro-escuro'); return mat ? { chave: `blindagem-${lugar}`, mat, metros: 3 } : null; },
    moldura({ id, volumes }) {
      const vidro = volumes.find((v) => v.mat === 'blindado'), geo = molduraDe(vidro); lixo.push(geo);
      const malha = new THREE.Mesh(geo, salaDo(id).material('aluminio')); malha.name = `hd-moldura-${id}`; malha.castShadow = malha.receiveShadow = true; return malha;
    },
    fotografa(renderer, cena) {
      const cubo = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), camera = new THREE.CubeCamera(0.1, 300, cubo), conversor = new THREE.PMREMGenerator(renderer);
      pronta = true;
      const tira = (onde, quem) => {
        if (!onde || !quem.length) return;
        camera.position.copy(onde); camera.update(renderer, cena);
        const reflexo = conversor.fromCubemap(cubo.texture); lixo.push(reflexo);
        for (const m of quem) { m.envMap = reflexo.texture; m.needsUpdate = true; }
      };
      for (const { onde, pisos, biombos, rua, vidros } of prontos.values()) { tira(onde, [...pisos, ...biombos]); tira(rua, vidros); }
      conversor.dispose(); cubo.dispose();
    },
    desfaz() { for (const x of lixo) x.dispose(); prontos.clear(); },
  };
}
