// Arma que chega com textura própria, fora do kit: o metal deixa de devolver o azul do céu. O modelo não muda.
// Régua: eval:vm-reflexo. Medidas: docs/visual-consistency/DETALHE-1P.md.
import * as THREE from 'three';
import { ownVmResource } from './vmownership.js';
import { VM_KIT_LUZ, VM_REFLEXO } from './data/vmkit.js';

const FRAG = `uniform vec4 reflexoLuz;
uniform vec2 reflexoAco;
vec3 reflexoCor(vec3 c, float fica) { return mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, fica); }
void main() {`;
const FRAG_METAL = `#include <metalnessmap_fragment>
  float reflexoMetal = smoothstep(0.3, 0.7, metalnessFactor);
  diffuseColor.rgb *= mix(1.0, reflexoAco.x, reflexoMetal);
  roughnessFactor = min(1.0, roughnessFactor + reflexoAco.y * reflexoMetal);`;
const FRAG_LUZ = `#include <aomap_fragment>
  reflectedLight.indirectSpecular = reflexoCor(reflectedLight.indirectSpecular, reflexoLuz.x) * mix(reflexoLuz.y, reflexoLuz.z, smoothstep(0.1, 0.85, normal.y));
  reflectedLight.directSpecular = reflexoCor(reflectedLight.directSpecular, reflexoLuz.w);`;

const troca = (texto, marca, novo) => {
  if (!texto.includes(marca)) throw new Error(`[vm-reflexo] trecho ausente no shader do three: ${marca}`);
  return texto.replace(marca, novo);
};
export function materialNeutro(material, { aco, cor }) {
  const novo = ownVmResource(material.clone());
  if (cor?.[material.name] !== undefined) novo.color.set(cor[material.name]);
  novo.userData = { ...material.userData, vmReflexo: true };
  novo.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { reflexoLuz: { value: new THREE.Vector4(...VM_KIT_LUZ) }, reflexoAco: { value: new THREE.Vector2(...aco) } });
    const f = troca(troca(shader.fragmentShader, 'void main() {', FRAG), '#include <metalnessmap_fragment>', FRAG_METAL);
    shader.fragmentShader = troca(f, '#include <aomap_fragment>', FRAG_LUZ);
  };
  novo.customProgramCacheKey = () => 'vm-reflexo';
  return novo;
}

/* Antes da pintura: a skin clona o material da arma e segue com o shader dela. */
export function neutralizarReflexo(scene, weaponId) {
  const ficha = VM_REFLEXO[weaponId], prontos = new Map();
  if (!ficha) return 0;
  let n = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !ficha.materiais.includes(o.material?.name)) return;
    if (!prontos.has(o.material)) prontos.set(o.material, materialNeutro(o.material, ficha));
    o.material = prontos.get(o.material);
    n += 1;
  });
  return n;
}
