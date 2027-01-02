import * as THREE from 'three';
import { ownVmResource } from './vmownership.js';
import {gloveSkinStyle} from './data/glove-skin-definitions.js';

// Três propostas para FUNKEIROS (o dono escolhe; ?vmmaosf=<opção> na revisão). docs/reports/VM-MAOS-POR-TIME.md.
export const F_OPCOES = Object.freeze({
  ouro: Object.freeze({ id: 'F_ouro', glove: '#c9a227', sleeve: '#232326', accent: '#232326', motif: 'plain', fingerless: true }),
  grife: Object.freeze({ id: 'F_grife', glove: '#1f1f23', sleeve: '#232326', accent: '#d4a73a', motif: 'grife', fingerless: true }),
  corrente: Object.freeze({ id: 'F_corrente', glove: '#34363a', sleeve: '#292b30', accent: '#c9a227', motif: 'corrente', fingerless: true }),
});
const F_QS = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('vmmaosf') : null;
export const TEAM_HANDS = Object.freeze({
  E: Object.freeze({ id: 'E', glove: '#8c2632', sleeve: '#781f2a', accent: '#e2d6b5', motif: 'star', fingerless: false }),
  B: Object.freeze({ id: 'B', glove: '#4e5740', sleeve: '#4e5740', accent: '#a5a57b', motif: 'camo', fingerless: false }),
  C: Object.freeze({ id: 'C', glove: '#dad8cd', sleeve: '#493544', accent: '#ba3544', motif: 'plain', fingerless: false }),
  F: F_OPCOES[F_QS] || F_OPCOES.ouro,
  U: Object.freeze({ id: 'U', glove: '#34363a', sleeve: '#292b30', accent: '#d9d7cf', motif: 'checker', fingerless: true }),
  M: Object.freeze({ id: 'M', glove: '#4a3b28', sleeve: '#3d1f66', accent: '#b8914a', motif: 'trama', fingerless: false }),
  // Fora do Ar (factions.js, ready): verde-fósforo de TV velha sobre o petróleo do brasão.
  'fora-do-ar': Object.freeze({ id: 'fora-do-ar', glove: '#24594f', sleeve: '#142e38', accent: '#72d6b1', motif: 'plain', fingerless: false }),
});
// Neutro = base da fábrica (braco-coro-ak.json): luva e manga Mandrake da AK aprovada, em sRGB.
const NEUTRAL_HANDS = Object.freeze({ id: 'neutral', glove: '#242f38', sleeve: '#243c4d', accent: '#797d80', motif: 'plain', fingerless: false });
export const teamHandStyle = (faction, gloveSkinId = null) => gloveSkinStyle(gloveSkinId) || TEAM_HANDS[faction] || NEUTRAL_HANDS;
// O rig de 1ª pessoa devolvia a cor do atlas 25% mais clara e fria: vinho virava rosa.
// Fator medido por foto em docs/visual-consistency/LUVA-1P.md; alta e baixa usam o mesmo.
export const LUZ_DA_MAO = Object.freeze([0.5, 0.47, 0.42]);
export const HAND_ATLAS_VERSION = 'team-hands-13';

// Rig A (AK golden), L (faca), K (SK_Arms_Mono): docs/reports/VM-MAOS-POR-TIME.md.
// O GLTFLoader tira os pontos dos nomes de osso (hand.R_metarig → handR_metarig).
const RIG_BONES = Object.freeze([
  ['ak', /^hand\.?R_metarig$/],
  ['knife', /^R_wrist_026$/],
  ['pistol', /^hand_r$/],
]);
export function handLayoutOfMesh(mesh) {
  const bones = mesh?.skeleton?.bones || [];
  return RIG_BONES.find(([, re]) => bones.some((bone) => re.test(bone.name)))?.[0] || '';
}

export function refreshTeamHands(meshes, profile) {
  for (const mesh of meshes) {
    const update = (material) => {
      const current = material?.userData.teamHands;
      if (!current) return material;
      if (current.style === teamHandStyle(profile.faction, profile.gloveSkinId).id) return material;
      const next = applyTeamHandMaterial(material, profile, current.layout);
      material.dispose(); // o material pertence ao controlador; atlas compartilhados ficam no cache
      return next;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(update) : update(mesh.material);
  }
}

// Costura e painéis das texturas compartilhadas do SK_Arms_Mono, por baixo da cor do time.
// `ref` é o cinza médio de cada _B em linear; ?vmrelevo=0 volta à luva lisa (docs/visual-consistency/LUVA-1P.md).
const RELEVO = typeof location === 'undefined' || new URLSearchParams(location.search).get('vmrelevo') !== '0';
const RELEVO_K = Object.freeze({
  glove: Object.freeze({ base: 'T_Glove01', ref: 0.083, ganho: 0.3, relevo: 1.2, trama: 170 }),
  cloth: Object.freeze({ base: 'T_Cloth01', ref: 0.095, ganho: 0.45, relevo: 1.1, trama: 260 }),
});
// [relevo da trama, sombra da oclusão na luz direta, aspereza do couro, aspereza do tecido] e a cor que o couro filtra.
export const ACABAMENTO_DA_MAO = [0.3, 1, 0.6, 0.94];
export const COURO_DA_MAO = [0.86, 0.79, 0.71];
// Luz que couro e fresta tiram da média, devolvida: sem isso a mão sai mais escura (LUVA-1P.md).
export const DEVOLVE_DA_MAO = 1.24;
// Faixa canelada do dedo: [mips a mais no relevo, quanto do risco fica, força do brilho, quanto o brilho puxa a cor da luva].
export const FAIXA_DE_COURO = [1.5, 0.4, 0.85, 0.35];
// Dedo exposto (SKIN de hand-rigs.mjs, em linear) não leva tricô nem costura.
const PELE_LINEAR = 'vec3(0.474, 0.251, 0.138)';
let relevoCompartilhado = null;
export function registrarRelevoDaMao(shared) { if (shared) relevoCompartilhado = shared; }
function aplicarRelevo(material, role, fingerless) {
  const def = RELEVO_K[role];
  const cor = def && relevoCompartilhado?.get(`${def.base}_B`);
  if (!RELEVO || !cor) return false;
  material.normalMap = relevoCompartilhado.get(`${def.base}_N`) || null;
  material.normalScale.setScalar(def.relevo);
  material.aoMap = relevoCompartilhado.get(`${def.base}_ORM`) || null;
  material.aoMapIntensity = 0.6;
  const semDedo = fingerless && role === 'glove';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { vmRelevo: { value: cor }, vmAcab: { value: new THREE.Vector4(...ACABAMENTO_DA_MAO) }, vmCouroCor: { value: new THREE.Vector3(...COURO_DA_MAO) }, vmFaixa: { value: new THREE.Vector4(...FAIXA_DE_COURO) } });
    shader.fragmentShader = `uniform sampler2D vmRelevo;\nuniform vec4 vmAcab;\nuniform vec3 vmCouroCor;\nuniform vec4 vmFaixa;\nvec3 vmTom = vec3(1.0);\nfloat vmTecido = 1.0, vmCouro = 0.0, vmMalha = 0.0;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
  float vmLuz = dot(texture2D(vmRelevo, vMapUv).rgb, vec3(0.2126, 0.7152, 0.0722));
  float vmBase = dot(texture2D(vmRelevo, vMapUv, 2.5).rgb, vec3(0.2126, 0.7152, 0.0722));
  ${semDedo ? `vmTecido = smoothstep(0.03, 0.10, distance(sampledDiffuseColor.rgb, ${PELE_LINEAR}));` : ''}
  ${role === 'glove' ? `vmMalha = (1.0 - smoothstep(0.036, 0.048, vmBase)) * vmTecido;
  vmCouro = max(vmMalha, smoothstep(0.10, 0.15, vmBase) * vmTecido);
  vmLuz = mix(vmLuz, vmBase, vmMalha * (1.0 - vmFaixa.y));` : ''}
  diffuseColor.rgb *= mix(1.0, clamp(pow(vmLuz / ${def.ref.toFixed(3)}, ${def.ganho.toFixed(2)}), 0.78, 1.25), vmTecido);
  vec2 vmPonto = vMapUv * ${(def.trama * Math.PI * 2).toFixed(1)}, vmMiudo = fwidth(vMapUv) * ${def.trama.toFixed(1)};
  float vmTrama = (1.0 - smoothstep(0.2, 0.5, max(vmMiudo.x, vmMiudo.y))) * (1.0 - vmCouro) * vmTecido;
  float vmCostura = mix(1.0, clamp(pow((vmLuz + 0.01) / (vmBase + 0.01), 0.7), 0.7, 1.5), vmTecido);
  diffuseColor.rgb *= vmCostura * mix(1.0, ${(role === 'glove' ? DEVOLVE_DA_MAO : 1).toFixed(2)}, vmTecido) * (1.0 + 0.12 * vmTrama * sin(vmPonto.x) * sin(vmPonto.y));
  diffuseColor.rgb *= mix(vec3(1.0), vmCouroCor, vmCouro);
  vmTom = diffuseColor.rgb;
  vmTom /= max(dot(vmTom, vec3(0.2126, 0.7152, 0.0722)), 0.001);
  vmTom = mix(vec3(1.0), vmTom, vmCouro * vmFaixa.w);
#endif`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, mix(vmAcab.w, vmAcab.z, vmCouro), vmTecido);`).replace('#include <aomap_fragment>', `#include <aomap_fragment>
#ifdef USE_AOMAP
  float vmFresta = mix(1.0, min(1.0, ambientOcclusion * ambientOcclusion / 0.8), vmAcab.y * vmTecido);
  reflectedLight.directDiffuse *= vmFresta;
  float vmBrilho = mix(1.0, vmFaixa.z, vmCouro);
  reflectedLight.directSpecular *= vmFresta * vmBrilho;
  reflectedLight.indirectSpecular *= vmBrilho;
  reflectedLight.directSpecular *= vmTom;
  reflectedLight.indirectSpecular *= vmTom;
#endif`).replace('#include <normal_fragment_maps>', `${THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv )', 'vec3 mapN = texture2D( normalMap, vNormalMapUv, vmFaixa.x * vmMalha )')}
  normal = normalize(mix(nonPerturbedNormal, normal, vmTecido));
#if defined(USE_NORMALMAP_TANGENTSPACE) && defined(USE_MAP)
  normal = normalize(normal + tbn * vec3(cos(vmPonto.x) * sin(vmPonto.y), sin(vmPonto.x) * cos(vmPonto.y), 0.0) * vmAcab.x * vmTrama);
#endif`);
  };
  material.customProgramCacheKey = () => `vm-relevo-${role}-${semDedo}`;
  return true;
}

const maps = new Map();
export function applyTeamHandMaterial(material, profile, layout) {
  const style = teamHandStyle(profile.faction, profile.gloveSkinId);
  const role = layout === 'knife' ? 'combined' : /Cloth|Sleeves/i.test(material.name) ? 'cloth'
    : /Glove/i.test(material.name) ? 'glove' : 'skin';
  const key = `${layout}/${role}-${style.id}`;
  const copy = ownVmResource(material.clone());
  copy.color.fromArray(LUZ_DA_MAO);
  copy.emissive.set(0x000000);
  copy.metalness = 0;
  copy.roughness = role === 'skin' && style.fingerless ? 0.72 : 0.86;
  // O normal/ORM gasto do donor da pistola não corresponde à luva da faca.
  // Acabamento têxtil comum; relevos geométricos aprovados são preservados.
  copy.normalMap = copy.bumpMap = copy.roughnessMap = copy.metalnessMap = copy.aoMap = null;
  copy.envMapIntensity = 1;
  copy.bumpScale = 0.002;
  if (layout === 'pistol') aplicarRelevo(copy, role, style.fingerless);
  // Os atlas têm UVs distintos; só a identidade é comum. Não colar UV de um rig no outro.
  if (typeof document !== 'undefined' && !(typeof process !== 'undefined' && process.versions?.node)) {
    if (!maps.has(key)) {
      const map = new THREE.TextureLoader().load(`/models/viewmodels/coro/hands/${key}.webp?v=${HAND_ATLAS_VERSION}`, undefined, undefined,
        (error) => console.error(`[viewmodel-hands] ${key}`, error));
      map.flipY = false;
      map.colorSpace = THREE.SRGBColorSpace;
      maps.set(key, map);
      const bump = new THREE.TextureLoader().load(`/models/viewmodels/coro/hands/${key}-height.webp?v=${HAND_ATLAS_VERSION}`, undefined, undefined,
        (error) => console.error(`[viewmodel-hands] altura ${key}`, error));
      bump.flipY = false;
      maps.set(`${key}:height`, bump);
    }
    copy.map = maps.get(key);
    copy.bumpMap = maps.get(`${key}:height`);
  }
  copy.userData.teamHands = { faction: TEAM_HANDS[profile.faction] ? profile.faction : style.id, style: style.id, layout, role, key, fingerless: style.fingerless };
  copy.needsUpdate = true;
  return copy;
}
