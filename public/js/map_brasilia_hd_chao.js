/* Piso da praça: painéis de 10 m em pedra portuguesa, faixas de cimento entre eles e canteiros de grama seca. */
import * as THREE from 'three';

export const PASSO = 5;
const FAIXA = 0.32, MEIA = FAIXA / 2;
const sorte = (a, b, k = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };

/* Ladrilho em metros, pelo lado que a face olha. `matriz` leva a malha comprimida para metros antes de medir. */
export function uvEmMetros(geo, metros, matriz = null) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2), [mu, mv] = [].concat(metros, metros), P = new THREE.Vector3(), N = new THREE.Vector3();
  for (let k = 0; k < p.count; k++) {
    P.fromBufferAttribute(p, k); N.fromBufferAttribute(n, k); if (matriz) { P.applyMatrix4(matriz); N.transformDirection(matriz); }
    const nx = Math.abs(N.x), ny = Math.abs(N.y), nz = Math.abs(N.z), [u, v] = ny >= nx && ny >= nz ? [P.x, P.z] : nx >= nz ? [P.z, P.y] : [P.x, P.y];
    uv[2 * k] = u / mu; uv[2 * k + 1] = v / mv;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/* Onde a luz assada entra, ela troca isto por poeira de canto: `m` é a mancha larga do lugar. */
export const CANTO = '/* canto */';

/* A folga do mapa de sombra (16 cm no rumo do sol) deixava um fio de sol no pé de toda parede. O piso só recebe sombra: nele ela não faz falta. */
export const semFolga = (s) => { s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0\nvDirectionalShadowCoord[ 0 ].z += 0.0006;\n#endif'); };

/* Mancha larga por posição no mundo: quebra a repetição do ladrilho sem outra textura por material. */
export function comMancha(mat, mancha, sujeira) {
  mat.onBeforeCompile = (sh) => {
    semFolga(sh); sh.uniforms.tMancha = { value: mancha }; sh.uniforms.uSujeira = { value: new THREE.Vector3(...sujeira) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMundo;').replace('#include <project_vertex>', '#include <project_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xz * vec2(1.0, -1.0);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMundo; uniform sampler2D tMancha; uniform vec3 uSujeira;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      { float m = 0.6 * texture2D(tMancha, vMundo / 23.0).r + 0.4 * texture2D(tMancha, mat2(0.7986, 0.6018, -0.6018, 0.7986) * vMundo / 8.7).r;
        diffuseColor.rgb *= mix(uSujeira, vec3(1.0), clamp(m, 0.0, 1.0)); ${CANTO} }`);
  };
  mat.customProgramCacheKey = () => 'hd-chao-mancha';
  return mat;
}

/* A calçada varrida é clara e a esquecida escurece; a areia só junta em manchas, na beira da faixa de concreto.
   A pedra nunca é deformada aqui: esticada pelo shader, ela parecia grande e ondulada. Longe, o filtro apaga a junta: o tom volta por conta e a cor de cada pedra se junta na média; o WebGL1 não filtra esta textura, e lá o tom só cai. */
const TOM_DA_PEDRA = 0.81, COR_DA_PEDRA = 'vec3(1.005, 0.832, 0.594)';
export function comAreiaNaJunta(mat, mancha, sujeira) {
  comMancha(mat, mancha, sujeira); const antes = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => {
    antes(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { const float LONGE = __VERSION__ < 300 ? -0.2 : 1.2; float perto = exp(-dot(vViewPosition, vViewPosition) / 324.0), tom = dot(diffuseColor.rgb, vec3(0.3333)) / ${TOM_DA_PEDRA.toFixed(2)}, solta = texture2D(tMancha, vMundo.yx / 2.3 + 0.17).r, limpa = smoothstep(0.55, 0.82, texture2D(tMancha, vMundo.yx / 71.0 + 0.4).r);
        vec2 naFaixa = abs(mod(vMundo, ${PASSO.toFixed(1)}) - ${(PASSO / 2).toFixed(1)}); float beira = min(naFaixa.x, naFaixa.y) - ${MEIA.toFixed(2)}, areia = max(smoothstep(0.3, 0.0, beira + 0.9 * (solta - 0.6)), 0.8 * smoothstep(0.35, 0.65, solta) * perto) * smoothstep(1.0, 0.4, tom);
        diffuseColor.rgb = mix(${COR_DA_PEDRA} * tom, diffuseColor.rgb, mix(0.3, 0.7, perto));
        diffuseColor.rgb = mix(diffuseColor.rgb * max(1.0 + mix(LONGE, 0.15, perto) * (tom - 1.0), 0.0), vec3(0.62, 0.5, 0.34), 0.6 * areia);
        diffuseColor.rgb *= mix(vec3(0.82, 0.78, 0.63), vec3(1.15, 1.16, 1.22), limpa); }`);
  };
  mat.customProgramCacheKey = () => 'hd-chao-areia';
  return mat;
}

/* Falha do gramado, de 0 a 1. A mesma conta existe no shader de `comGramado`: a grama em pé some onde o chão mostra terra. */
export function falhaDaGrama(x, z) {
  const { sin } = Math, f = 0.8 * sin(x * 0.9 + 1.7 * sin(z * 0.31)) * sin(z * 0.83 + 1.3 * sin(x * 0.27 + 1)) + 0.75 * sin(x * 2.3 + z * 1.1 + 2 * sin(z * 0.7)) * sin(z * 2.9 - x * 0.6 + sin(x * 1.9)), t = Math.max(0, Math.min(1, (f - 0.8) / 0.55));
  return t * t * (3 - 2 * t);
}

/* Gramado de fim de seca: tufos ainda verdes no meio do capim seco. Os dois tons saem do conceito (144, 128, 73 ao sol). */
export function comGramado(mat, mancha, sujeira) {
  comMancha(mat, mancha, sujeira); const antes = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => {
    antes(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `float vivo = smoothstep(0.52, 0.84, 0.55 * texture2D(tMancha, vMundo / 13.0 + 0.21).r + 0.45 * texture2D(tMancha, vMundo.yx / 3.1).r), fio = texture2D(tMancha, vMundo / 0.83).r;
      diffuseColor.rgb *= mix(vec3(1.12, 1.03, 0.78), vec3(0.72, 0.86, 0.5), vivo) * mix(1.0, 0.2 + 1.08 * fio, exp(-0.04 * length(vViewPosition)));
      { float x = vMundo.x, z = -vMundo.y, f = 0.8 * sin(x * 0.9 + 1.7 * sin(z * 0.31)) * sin(z * 0.83 + 1.3 * sin(x * 0.27 + 1.0)) + 0.75 * sin(x * 2.3 + z * 1.1 + 2.0 * sin(z * 0.7)) * sin(z * 2.9 - x * 0.6 + sin(x * 1.9));
        float falha = smoothstep(0.8, 1.35, f + 0.7 * (fio - 0.5)); float palha = texture2D(tMancha, vMundo * mat2(0.8, 0.6, -0.6, 0.8) / vec2(0.21, 0.55)).r; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.232, 0.118) * (0.45 + 0.6 * fio + 0.5 * palha), (0.4 + 0.4 * palha) * falha); }
      #include <roughnessmap_fragment>`);
  };
  mat.customProgramCacheKey = () => 'hd-gramado';
  return mat;
}

function acumula() {
  const pos = [], uv = [], ind = [];
  return {
    /* `uvDe(x, z)` devolve o ponto do ladrilho; a normal é sempre para cima. */
    placa(x0, x1, z0, z1, y, uvDe) {
      if (x1 - x0 < 1e-3 || z1 - z0 < 1e-3) return;
      const b = pos.length / 3;
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) { pos.push(x, y, z); uv.push(...uvDe(x, z)); }
      ind.push(b, b + 1, b + 2, b, b + 2, b + 3);
    },
    geo() {
      const g = new THREE.BufferGeometry(), n = new Float32Array(pos.length); for (let k = 1; k < n.length; k += 3) n[k] = 1;
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind);
      return g;
    },
  };
}

const cortes = (a, b) => { const r = [a]; for (let c = Math.ceil((a - PASSO / 2) / PASSO) * PASSO + PASSO / 2; c < b; c += PASSO) for (const p of [c - MEIA, c + MEIA]) if (p > a && p < b) r.push(p); return [...r, b]; };
const naFaixa = (v) => Math.abs(((v - PASSO / 2) % PASSO + PASSO * 1.5) % PASSO - PASSO / 2) < MEIA;

/* Cada pano foi assentado por uma mão: giro, espelho, escala e começo próprios. Pano vizinho nunca repete o quarto de volta. */
export function mudaDePano(px, pz) {
  const ang = ((((px + 2 * pz) % 4) + 4) % 4) * Math.PI / 2 + (sorte(px, pz, 2) - 0.5) * 0.08, e = 0.95 + 0.1 * sorte(px, pz, 3), c = Math.cos(ang) * e, s = Math.sin(ang) * e, m = sorte(px, pz, 4) < 0.5 ? -1 : 1, du = sorte(px, pz), dv = sorte(px, pz, 1);
  return (u, v) => [m * (u * c - v * s) + du, u * s + v * c + dv];
}

/* `lajes`: retângulos já vazados pela tabela do mapa, com y do topo. */
export function pisoDePedra(lajes, [pm, pn], [jm, jn]) {
  const pedra = acumula(), junta = acumula();
  for (const { x0, x1, z0, z1, y } of lajes) {
    const X = cortes(x0, x1), Z = cortes(z0, z1);
    for (let i = 0; i + 1 < X.length; i++) for (let k = 0; k + 1 < Z.length; k++) {
      const mx = (X[i] + X[i + 1]) / 2, mz = (Z[k] + Z[k + 1]) / 2, emX = naFaixa(mx), emZ = naFaixa(mz);
      if (!emX && !emZ) {
        const px = Math.floor((mx - PASSO / 2) / PASSO), pz = Math.floor((mz - PASSO / 2) / PASSO), muda = mudaDePano(px, pz);
        pedra.placa(X[i], X[i + 1], Z[k], Z[k + 1], y, (x, z) => muda((x - PASSO * (px + 1)) / pm, (z - PASSO * (pz + 1)) / pn)); continue;
      }
      /* faixa: uma das dez placas do ladrilho por metro corrido */
      const aoLongoDeX = emZ, a = aoLongoDeX ? X[i] : Z[k], b = aoLongoDeX ? X[i + 1] : Z[k + 1];
      for (let p = Math.floor(a); p < b; p++) {
        const de = Math.max(a, p), ate = Math.min(b, p + 1), linha = Math.floor(sorte(p, aoLongoDeX ? mz : mx) * 5) / 5, meio = sorte(p, mx + mz, 2) < 0.5 ? 0 : 0.5;
        const u = (s) => meio + (s - p) / jm, v = (t, t0) => linha + (t - t0) / jn;
        if (aoLongoDeX) junta.placa(de, ate, Z[k], Z[k + 1], y, (x, z) => [u(x), v(z, Z[k])]); else junta.placa(X[i], X[i + 1], de, ate, y, (x, z) => [u(z), v(x, X[i])]);
      }
    }
  }
  return { pedra: pedra.geo(), junta: junta.geo() };
}

/* Área lisa (grama, asfalto): uma placa a cada 20 m para a neblina e a sombra terem vértice. */
export function areaLisa(retangulos, [m, n]) {
  const a = acumula();
  for (const { x0, x1, z0, z1, y } of retangulos) for (let x = x0; x < x1; x += 20) for (let z = z0; z < z1; z += 20) a.placa(x, Math.min(x1, x + 20), z, Math.min(z1, z + 20), y, (px, pz) => [px / m, pz / n]);
  return a.geo();
}
