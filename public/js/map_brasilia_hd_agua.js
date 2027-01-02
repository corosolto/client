/* Espelho-d'água da Praça HD: água escura que devolve os prédios. A praça não se mexe, então o reflexo é fotografado uma vez, na primeira imagem. */
import * as THREE from 'three';

const FUNDO = 0x1d2b2a;

/* O reflexo sai de um cubo só: sem corrigir pela posição, a torre andaria junto com o jogador. A caixa são os planos onde moram as fachadas. */
export const RAIO_GLSL = `
vec3 raioNaCaixa(vec3 r, vec3 p){ vec3 a = (uCaixaMax - p) / r, b = (uCaixaMin - p) / r, m = max(a, b); return p + r * min(min(m.x, m.y), m.z) - uOlhoCubo; }`;

export function espelhosDagua(retangulos, { normal, sol, nivel = 0.2, lado = 512 }) {
  const grupo = new THREE.Group(), alvo = new THREE.WebGLCubeRenderTarget(lado, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), tempo = { value: 0 }, lixo = [alvo];
  grupo.name = 'hd-espelhos-dagua';
  const olho = new THREE.Vector3(-56, 1.1, 0), camera = new THREE.CubeCamera(0.3, 420, alvo);
  camera.position.copy(olho);
  const mat = new THREE.ShaderMaterial({
    name: 'hd-agua', fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uFundo: { value: new THREE.Color(FUNDO) }, uSol: { value: sol.position.clone().normalize() }, uCorSol: { value: sol.color.clone().multiplyScalar(sol.intensity) }, uOlhoCubo: { value: olho }, uCaixaMin: { value: new THREE.Vector3(-134, -2, -92) }, uCaixaMax: { value: new THREE.Vector3(-22, 70, 92) } }]),
    vertexShader: `varying vec3 vMundo;\n#include <fog_pars_vertex>\nvoid main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vMundo = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `uniform samplerCube tCubo; uniform sampler2D tNormal; uniform float uTempo; uniform vec3 uFundo, uSol, uCorSol, uOlhoCubo, uCaixaMin, uCaixaMax; varying vec3 vMundo;
#include <common>
#include <fog_pars_fragment>
${RAIO_GLSL}
void main(){
  vec2 a = texture2D(tNormal, vMundo.xz / 5.3 + uTempo * vec2(.011, .007)).xy + texture2D(tNormal, vMundo.zx / 2.1 - uTempo * vec2(.013, .009)).xy - 1.0 + 0.7 * (texture2D(tNormal, vMundo.xz / vec2(1.9, .8) + uTempo * vec2(.02, .017)).xy - .5);
  /* Fresnel de água com marola: na rasante a onda mostra o fundo, e o espelho inteiro clareava o lago. */
  vec3 v = normalize(vMundo - cameraPosition), n = normalize(vec3(a.x * .085, 1.0, a.y * .085)), r = reflect(v, n); r.y = max(r.y, .004);
  vec3 dir = raioNaCaixa(r, vMundo); float cosV = clamp(dot(-v, n), 0.0, 1.0), fres = .02 + .98 * pow(1.0 - cosV, 4.2) / 2.0;
  vec3 reflexo = min(textureCube(tCubo, dir).rgb, vec3(4.0));
  float brilho = pow(max(dot(r, uSol), 0.0), 900.0);
  gl_FragColor = vec4(uFundo + reflexo * fres + uCorSol * brilho * fres, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
  });
  mat.uniforms.tCubo = { value: alvo.texture }; mat.uniforms.tNormal = { value: normal }; mat.uniforms.uTempo = tempo; lixo.push(mat);
  for (const { x0, x1, z0, z1 } of retangulos) {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, nivel, (z0 + z1) / 2), malha = new THREE.Mesh(geo, mat);
    malha.name = 'hd-agua'; malha.userData.nonSolidSurface = true; grupo.add(malha); lixo.push(geo);
  }
  let fotos = 0;
  return {
    grupo, get pronta() { return fotos >= 2; },
    /* Duas fotos: a segunda pega as texturas que só sobem para a placa depois do primeiro quadro. */
    fotografa(renderer, cena) {
      if (fotos >= 2) return;
      fotos += 1; const antes = grupo.visible; grupo.visible = false; camera.update(renderer, cena); grupo.visible = antes;
    },
    update(dt) { tempo.value += dt; }, desfaz() { grupo.removeFromParent(); for (const x of lixo) x.dispose(); },
  };
}
