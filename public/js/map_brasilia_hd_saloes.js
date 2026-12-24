/* Salões da Praça HD: piso polido que devolve a sala e vidro que só escurece para quem está do lado de fora. */
import * as THREE from 'three';
import { ehBaixa } from './mapquality.js';
import { RAIO_GLSL } from './map_brasilia_hd_agua.js';
import { semClarao } from './map_brasilia_hd_pecas.js';

/* `olho` é de onde a sala é fotografada; `caixa`, as paredes e vidraças que o reflexo enxerga; `dentro`, o lado de quem nasce, para o vidro;
   `rebote`, a claridade que a boca aberta do salão joga no piso e a foto, tirada de dentro, não pega;
   `tom`, o que tira do mármore o amarelo da luz debaixo de laje baixa. */
const SALOES = {
  stf: { piso: 'respawn-stf', olho: [0, 3, 93], caixa: [[-14, 1.2, 76], [14, 10.4, 102]] },
  planalto: { piso: 'respawn-planalto', olho: [0, 1.9, -84], caixa: [[-37, 0, -102], [37, 4, -70.5]], dentro: [0, 2, -95], fora: 0.92, rebote: 2.4, tom: [0.97, 1.15, 1.46] },
  'casa-cha': { olho: [41, 0, 0], caixa: [[33.1, -1.7, -17.3], [48.9, 1.5, 17.3]], espelho: 0.6, tom: [1.03, 1.27, 1.73] },
};
const VIDRO = { fora: 0.8, dentro: 0.1, brilhoDentro: 0.35 }, BIOMBO = { fora: 0.8, dentro: 0.14, brilhoDentro: 0.35, tom: 0x0c0c0c }, VIDRO_ACESO = 0.28;
/* Os quatro lados são vidro e o céu entra azul; o olho dentro da sala já compensou, a câmera do jogo não. */
const POLIDO = { aspereza: 0.07, relevo: 0.08, espelho: 0.17, forca: 1.25, corDaLuz: 0.3 }, FUME = 0x28323a;

const levaMundo = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoMundo;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvNoMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
};

function vidroDeSalao(base, nome, ambiente, centro, { fora, dentro, brilhoDentro, tom = FUME }) {
  const m = base.clone();
  Object.assign(m, { name: nome, transparent: true, depthWrite: false, opacity: fora, envMap: ambiente }); m.color.setHex(tom);
  m.onBeforeCompile = (s) => {
    levaMundo(s); s.uniforms.uSala = { value: centro }; s.uniforms.uDentro = { value: new THREE.Vector2(dentro, brilhoDentro) };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoMundo; uniform vec3 uSala; uniform vec2 uDentro;')
      .replace('#include <opaque_fragment>', `vec3 nFace = cross(dFdx(vNoMundo), dFdy(vNoMundo));
float dentro = step(0.0, dot(cameraPosition - vNoMundo, nFace) * dot(uSala - vNoMundo, nFace));
diffuseColor.a = mix(diffuseColor.a, uDentro.x, dentro); outgoingLight *= mix(1.0, uDentro.y, dentro);
#include <opaque_fragment>`);
    semClarao(s);
  };
  m.customProgramCacheKey = () => 'hd-vidro-salao'; m.userData.sala = true;
  return m;
}

const REFLEXO_DA_SALA = THREE.ShaderChunk.envmap_physical_pars_fragment
  .replace('textureCubeUV( envMap, worldNormal, 1.0 );', 'uPolido.z * neutra( textureCubeUV( envMap, worldNormal, 1.0 ), uPolido.y );')
  .replace('textureCubeUV( envMap, reflectVec, roughness );', 'uPolido.x * neutra( textureCubeUV( envMap, raioNaCaixa( reflectVec, clamp( vNoMundo, uCaixaMin, uCaixaMax ) ), roughness ), 0.6 );');

function pisoPolido(base, nome, olho, [min, max], espelho = 1, rebote = 1) {
  const m = base.clone();
  Object.assign(m, { name: nome, roughness: POLIDO.aspereza, roughnessMap: null, metalnessMap: null, metalness: POLIDO.espelho }); m.normalScale.set(POLIDO.relevo, -POLIDO.relevo);
  m.onBeforeCompile = (s) => {
    levaMundo(s); Object.assign(s.uniforms, { uOlhoCubo: { value: olho }, uCaixaMin: { value: min }, uCaixaMax: { value: max }, uPolido: { value: new THREE.Vector3(POLIDO.forca * espelho, POLIDO.corDaLuz, rebote) } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNoMundo; uniform vec3 uOlhoCubo, uCaixaMin, uCaixaMax; uniform vec3 uPolido;${RAIO_GLSL}
vec4 neutra(vec4 c, float cor){ return vec4(mix(vec3(dot(c.rgb, vec3(.2126, .7152, .0722))), c.rgb, cor), c.a); }`)
      .replace('#include <envmap_physical_pars_fragment>', REFLEXO_DA_SALA);
  };
  m.customProgramCacheKey = () => 'hd-piso-polido'; m.userData.sala = true;
  return m;
}

/* De dentro, o caixilho aparece contra a luz e fica quase preto; claro, ele virava uma grade branca na frente da praça. */
function caixilhoDeSalao(base, nome, min, max) {
  const m = base.clone(); m.name = nome;
  m.onBeforeCompile = (s) => {
    levaMundo(s); s.uniforms.uCaixaMin = { value: min }; s.uniforms.uCaixaMax = { value: max };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoMundo; uniform vec3 uCaixaMin, uCaixaMax;')
      .replace('#include <opaque_fragment>', `float longe = smoothstep(0.0, 1.5, length(max(max(uCaixaMin - cameraPosition, cameraPosition - uCaixaMax), 0.0)));
float forro = step(0.7, abs(normalize(cross(dFdx(vNoMundo), dFdy(vNoMundo))).y));
outgoingLight *= mix(0.16, 1.0, max(longe, forro));
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'hd-caixilho-salao'; m.userData.sala = true;
  return m;
}

export function saloes(kit, eletrica = false) {
  const prontos = new Map(), lixo = [], ambiente = kit.material('marmore').envMap, simples = ehBaixa();
  for (const [id, { olho, caixa, espelho, dentro, rebote, tom = [1, 1, 1], fora = VIDRO.fora }] of Object.entries(SALOES)) {
    const [min, max] = caixa.map((p) => new THREE.Vector3(...p)), onde = new THREE.Vector3(...olho), centro = dentro ? new THREE.Vector3(...dentro) : min.clone().add(max).multiplyScalar(0.5), feitos = new Map(), pisos = [];
    const FAZ = {
      'marmore-polido': (base) => { const m = simples ? base.clone() : pisoPolido(base, `hd-piso-${id}`, onde, [min, max], espelho, rebote); m.color.multiply(new THREE.Color(...tom)); pisos.push(m); return m; },
      vidro: (base) => vidroDeSalao(base, `hd-vidro-${id}`, ambiente, centro, { ...VIDRO, fora: eletrica ? VIDRO_ACESO : fora }),
      aluminio: (base) => caixilhoDeSalao(base, `hd-caixilho-${id}`, min, max),
      'aluminio-escuro': (base) => caixilhoDeSalao(base, `hd-caixilho-${id}`, min, max),
      'vidro-escuro': (base) => vidroDeSalao(base, `hd-biombo-${id}`, ambiente, centro, eletrica ? { ...BIOMBO, fora: VIDRO_ACESO } : BIOMBO),
    };
    const material = (nome, comCor = false) => {
      const chave = `${nome}|${comCor}`;
      if (!feitos.has(chave)) { const m = FAZ[nome](kit.material(nome === 'vidro-escuro' ? 'vidro' : nome, comCor)); feitos.set(chave, m); lixo.push(m); }
      return feitos.get(chave);
    };
    prontos.set(id, { onde, pisos, material, troca: (nome) => nome in FAZ });
  }
  let pronta = simples;
  const salaDo = (lugar) => prontos.get(Object.keys(SALOES).find((k) => SALOES[k].piso === lugar));
  return {
    get pronta() { return pronta; },
    veste(id, grupo) {
      const sala = prontos.get(id); if (!sala) return;
      grupo.traverse((o) => {
        const nome = o.isMesh && o.material.name.replace('hd-', ''); if (!nome || !sala.troca(nome)) return;
        o.material = sala.material(nome, o.material.vertexColors); if (o.material.transparent) o.castShadow = false;
      });
    },
    pisoDo: (lugar) => salaDo(lugar)?.material('marmore-polido'),
    blindagem(lugar) { const mat = salaDo(lugar)?.material('vidro-escuro'); return mat ? { chave: `blindagem-${lugar}`, mat, metros: 3 } : null; },
    fotografa(renderer, cena) {
      const cubo = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), camera = new THREE.CubeCamera(0.1, 300, cubo), conversor = new THREE.PMREMGenerator(renderer);
      pronta = true;
      for (const { onde, pisos } of prontos.values()) {
        camera.position.copy(onde); camera.update(renderer, cena);
        const reflexo = conversor.fromCubemap(cubo.texture); lixo.push(reflexo);
        for (const m of pisos) { m.envMap = reflexo.texture; m.needsUpdate = true; }
      }
      conversor.dispose(); cubo.dispose();
    },
    desfaz() { for (const x of lixo) x.dispose(); prontos.clear(); },
  };
}
