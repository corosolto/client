/* Mata do fundo: árvore solta numa carta só, sempre de frente para a câmera, e o ar que clareia tudo com a distância. */
import * as THREE from 'three';

/* Seis fotos por linha do atlas, a 336 de 2048 uma da outra. */
const FOTOS = 6, PASSO = 336 / 2048;
const SOLTA = `
#ifdef USE_INSTANCING
  vec4 peDaArvore = modelMatrix * vec4(instanceMatrix[3].xyz, 1.0);
  float sorteDaArvore = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453), espelha = fract(sorteDaArvore * 37.0) < 0.5 ? -1.0 : 1.0;
  vec3 paraOlho = vec3(cameraPosition.x - peDaArvore.x, 0.0, cameraPosition.z - peDaArvore.z); paraOlho /= max(length(paraOlho), 0.01);
  vec3 ladoDela = vec3(paraOlho.z, 0.0, -paraOlho.x);
  vec3 cx = instanceMatrix[0].xyz, cz = instanceMatrix[2].xyz; float grande = dot(cx, cx);
  vec3 ladoAqui = vec3(dot(cx, ladoDela), 0.0, dot(cz, ladoDela)) / grande, frenteAqui = vec3(dot(cx, paraOlho), 0.0, dot(cz, paraOlho)) / grande;
#else
  float sorteDaArvore = 0.0, espelha = 1.0; vec3 ladoAqui = vec3(1.0, 0.0, 0.0), frenteAqui = vec3(0.0, 0.0, 1.0);
#endif`;

export function cartaSolta(m) {
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    antes(s, r);
    s.vertexShader = s.vertexShader
      .replace('#include <uv_vertex>', `${SOLTA}\n#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.x += floor(sorteDaArvore * ${FOTOS.toFixed(1)}) * ${PASSO.toFixed(7)};\n#endif`)
      /* Normal de copa redonda: o lado do sol clareia e o outro fica na sombra. */
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(ladoAqui * sign(position.x) * espelha * 0.6 + frenteAqui * 0.3 + vec3(0.0, position.y > 1.0 ? 1.1 : 0.5, 0.0));')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= mix(vec3(0.78, 0.84, 0.82), vec3(1.2, 1.08, 0.92), fract(sorteDaArvore * 91.0));')
      .replace('#include <begin_vertex>', 'vec3 transformed = ladoAqui * position.x * espelha + vec3(0.0, position.y, 0.0);');
  };
  m.customProgramCacheKey = () => `${chave}-solta`; return m;
}

/* `bruma`: parte da cor do ar na árvore mais longe. À noite a cidade ainda clareia a mata: apagada, ela escondia o adversário. */
export function comBruma(m, { zenite, horizonte, forcaCeu = 1, eletrica = false }, claro = 0.12) {
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey(), bruma = eletrica ? 0.4 : 0.07, clarao = eletrica ? claro : 0, cor = new THREE.Color(zenite).lerp(new THREE.Color(horizonte), 0.5).multiplyScalar(forcaCeu);
  m.onBeforeCompile = (s, r) => {
    antes(s, r); s.uniforms.uBruma = { value: new THREE.Vector4(cor.r, cor.g, cor.b, bruma) }; s.uniforms.uClarao = { value: clarao };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uBruma; uniform float uClarao;')
      .replace('#include <opaque_fragment>', 'float longeDaqui = length(vViewPosition); outgoingLight = mix(outgoingLight + diffuseColor.rgb * uClarao * smoothstep(25.0, 90.0, longeDaqui), uBruma.rgb, uBruma.a * smoothstep(30.0, 240.0, longeDaqui));\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `${chave}-bruma`; return m;
}
