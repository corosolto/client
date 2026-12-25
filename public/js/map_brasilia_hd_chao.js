/* Piso da praça: painéis de 10 m em pedra portuguesa, faixas de cimento entre eles e canteiros de grama seca. */
import * as THREE from 'three';

const PASSO = 10, FAIXA = 0.4, MEIA = FAIXA / 2;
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

/* Mancha larga por posição no mundo: quebra a repetição do ladrilho sem outra textura por material. */
export function comMancha(mat, mancha, sujeira) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tMancha = { value: mancha }; sh.uniforms.uSujeira = { value: new THREE.Vector3(...sujeira) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMundo;').replace('#include <project_vertex>', '#include <project_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xz * vec2(1.0, -1.0);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMundo; uniform sampler2D tMancha; uniform vec3 uSujeira;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      { float m = 0.6 * texture2D(tMancha, vMundo / 23.0).r + 0.4 * texture2D(tMancha, mat2(0.7986, 0.6018, -0.6018, 0.7986) * vMundo / 8.7).r;
        diffuseColor.rgb *= mix(uSujeira, vec3(1.0), clamp(m, 0.0, 1.0)); ${CANTO} }`);
  };
  mat.customProgramCacheKey = () => 'hd-chao-mancha';
  return mat;
}

/* A calçada de mão não tem leque igual: a mancha entorta o desenho até 6 cm, e a areia enche a junta na beira da faixa e onde a praça é mais varrida.
   Perto, a junta afunda; longe, o leque perde força antes de virar onda. */
const TOM_DA_PEDRA = 0.82;
export function comPedraTorta(mat, mancha, sujeira) {
  comMancha(mat, mancha, sujeira); const antes = mat.onBeforeCompile, torta = (nome, uv) => THREE.ShaderChunk[nome].replaceAll(uv, `(${uv} + torto)`);
  mat.onBeforeCompile = (sh) => {
    antes(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `vec2 torto = (vec2(texture2DLodEXT(tMancha, vMundo / 11.0, 5.0).r, texture2DLodEXT(tMancha, vMundo.yx / 9.0 + 0.37, 5.0).r) - 0.5) * 0.05;
      ${torta('map_fragment', 'vMapUv')}
      { float perto = exp(-length(vViewPosition) / 20.0), tom = dot(diffuseColor.rgb, vec3(0.3333)) / ${TOM_DA_PEDRA.toFixed(2)}, solta = texture2D(tMancha, vMundo.yx / 2.3 + 0.17).r, limpa = smoothstep(0.55, 0.82, texture2DLodEXT(tMancha, vMundo.yx / 71.0 + 0.4, 2.0).r);
        vec2 naFaixa = abs(mod(vMundo, ${PASSO.toFixed(1)}) - ${(PASSO / 2).toFixed(1)}); float beira = min(naFaixa.x, naFaixa.y) - ${MEIA.toFixed(1)}, areia = smoothstep(0.42, 0.0, beira + 0.5 * (solta - 0.5)) * smoothstep(1.05, 0.35, tom + 0.6 * (solta - 0.6));
        diffuseColor.rgb = mix(diffuseColor.rgb * max(1.0 + mix(-0.3, 0.1, perto) * (tom - 1.0), 0.0), vec3(0.76, 0.61, 0.47), max(0.6 * areia, 0.5 * min(2.0 * limpa, 1.0) * smoothstep(0.75, 0.3, tom)));
        diffuseColor.rgb *= mix(vec3(0.81, 0.79, 0.69), vec3(1.17, 1.19, 1.32), limpa); }`)
      .replace('#include <roughnessmap_fragment>', torta('roughnessmap_fragment', 'vRoughnessMapUv')).replace('#include <normal_fragment_maps>', torta('normal_fragment_maps', 'vNormalMapUv'));
  };
  mat.customProgramCacheKey = () => 'hd-chao-torto';
  return mat;
}

/* Falha do gramado, de 0 a 1. A mesma conta existe no shader de `comGramado`: a grama em pé some onde o chão mostra terra. */
export function falhaDaGrama(x, z) {
  const { sin } = Math, f = 0.8 * sin(x * 0.9 + 1.7 * sin(z * 0.31)) * sin(z * 0.83 + 1.3 * sin(x * 0.27 + 1)) + 0.75 * sin(x * 2.3 + z * 1.1 + 2 * sin(z * 0.7)) * sin(z * 2.9 - x * 0.6 + sin(x * 1.9)), t = Math.max(0, Math.min(1, (f - 0.62) / 0.5));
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
        float falha = smoothstep(0.62, 1.12, f + 0.7 * (fio - 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.235, 0.135) * (0.6 + 0.8 * fio), 0.75 * falha); }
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
  const ang = ((((px + 2 * pz) % 4) + 4) % 4) * Math.PI / 2 + (sorte(px, pz, 2) - 0.5) * 0.3, e = 0.93 + 0.14 * sorte(px, pz, 3), c = Math.cos(ang) * e, s = Math.sin(ang) * e, m = sorte(px, pz, 4) < 0.5 ? -1 : 1, du = sorte(px, pz), dv = sorte(px, pz, 1);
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
