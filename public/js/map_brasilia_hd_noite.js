/* Luz elétrica da Praça HD: prédio lavado de baixo para cima, janelas acesas, sala clara e poça debaixo de cada poste. */
import * as THREE from 'three';

const QUENTE = [1, 0.79, 0.55], NEUTRA = [1, 0.88, 0.72];
/* `forca`: luz na base da parede; cai com a altura `alcance`; `passo`: metros entre refletores, 0 é lavagem contínua. */
const FACHADAS = {
  stf: { cor: QUENTE, forca: 0.62, y0: 0, alcance: 9, passo: 5.2 }, planalto: { cor: QUENTE, forca: 0.62, y0: 0, alcance: 10, passo: 6 },
  congresso: { cor: NEUTRA, forca: 0.4, y0: 0, alcance: 46, passo: 0 }, 'casa-cha': { cor: QUENTE, forca: 0.5, y0: -2.2, alcance: 3, passo: 4 },
  panteao: { cor: NEUTRA, forca: 0.4, y0: 0, alcance: 14, passo: 0 }, 'museu-cidade': { cor: NEUTRA, forca: 0.45, y0: 0, alcance: 7, passo: 4 },
  justica: { cor: NEUTRA, forca: 0.5, y0: 0.5, alcance: 5, passo: 0 }, operarios: { cor: NEUTRA, forca: 0.6, y0: 0.5, alcance: 7, passo: 0 }, pira: { cor: QUENTE, forca: 0.6, y0: 0, alcance: 8, passo: 0 }, mastro: { cor: NEUTRA, forca: 0.7, y0: 0, alcance: 40, passo: 0 },
};
const SALAS = [{ onde: [0, 7.4, 92], forca: 90, raio: 34 }, { onde: [0, 6.6, -88], forca: 90, raio: 34 }];
const POSTE = { altura: 8.9, braco: 0.55, raio: 14, ganho: 13 };

const mundo = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoMundo;').replace('#include <project_vertex>', '#include <project_vertex>\nvNoMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoMundo; uniform vec3 uLuz; uniform vec3 uLavagem;');
};
const LAVA = `#include <emissivemap_fragment>
vec3 nM = inverseTransformDirection(normal, viewMatrix); float alto = max(vNoMundo.y - uLavagem.x, 0.0), lavado = exp(-alto / uLavagem.y) * (1.0 - 0.85 * smoothstep(0.2, 0.8, nM.y));
if (uLavagem.z > 0.0) { float s = abs(nM.x) > abs(nM.z) ? vNoMundo.z : vNoMundo.x, d = abs(fract(s / uLavagem.z) - 0.5) * uLavagem.z; lavado *= 0.35 + 0.65 / (1.0 + pow(d / (0.7 + 0.32 * alto), 2.0)); }
totalEmissiveRadiance += diffuseColor.rgb * uLuz * lavado;`;
/* Andar inteiro acende junto mais vezes do que janela sozinha, como prédio de escritório às nove da noite. */
const JANELAS = `#include <emissivemap_fragment>
vec3 nM = inverseTransformDirection(normal, viewMatrix); vec2 c = vec2((abs(nM.x) > abs(nM.z) ? vNoMundo.z : vNoMundo.x) / 2.7, vNoMundo.y / 3.1), q = floor(c), f = fract(c);
float andar = fract(sin(q.y * 91.7) * 4375.5), sala = fract(sin(dot(q, vec2(12.99, 78.23))) * 4375.5), acesa = step(0.62, andar * 0.45 + sala * 0.55) * (1.0 - step(0.5, abs(nM.y)));
totalEmissiveRadiance += mix(uLuz, vec3(0.8, 0.92, 1.0) * uLuz.x, step(0.8, sala)) * acesa * (0.45 + 0.55 * fract(sala * 7.3)) * smoothstep(0.02, 0.1, f.x) * smoothstep(0.98, 0.9, f.x) * smoothstep(0.08, 0.2, f.y) * smoothstep(0.96, 0.8, f.y);`;

function comLuz(base, trecho, cor, lavagem) {
  const m = base.clone();
  m.onBeforeCompile = (s) => {
    mundo(s); s.uniforms.uLuz = { value: new THREE.Vector3(...cor) }; s.uniforms.uLavagem = { value: new THREE.Vector3(...lavagem) };
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', trecho);
  };
  m.customProgramCacheKey = () => (trecho === LAVA ? 'hd-lavado' : 'hd-janelas'); return m;
}

/* Multiplica o chão que já está desenhado, então a pedra continua pedra debaixo da luz. */
function pocas(postes, alturaEm) {
  const { altura, braco, raio, ganho } = POSTE, geo = new THREE.PlaneGeometry(raio * 2, raio * 2).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    name: 'hd-poca-de-luz', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, uniforms: { uLuz: { value: new THREE.Vector3(1, 0.62, 0.3).multiplyScalar(ganho) } },
    vertexShader: 'varying vec2 vP;\nvoid main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uLuz; varying vec2 vP;
void main(){ float d = length(vP), c = ${altura.toFixed(2)} / sqrt(d * d + ${(altura * altura).toFixed(2)});
  gl_FragColor = vec4(1.0 + uLuz * c * c * c * smoothstep(${raio.toFixed(1)}, ${(raio * 0.35).toFixed(2)}, d), 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb -= 1.0;
}`,
  });
  const malha = new THREE.InstancedMesh(geo, mat, postes.length), m = new THREE.Matrix4();
  postes.forEach(({ x, z, ang }, k) => { const px = x + Math.cos(ang) * braco, pz = z - Math.sin(ang) * braco; malha.setMatrixAt(k, m.makeTranslation(px, alturaEm(px, pz) + 0.05, pz)); });
  malha.name = 'hd-pocas-de-luz'; malha.userData.nonSolidSurface = true; malha.computeBoundingSphere();
  return { malha, desfaz() { malha.removeFromParent(); geo.dispose(); mat.dispose(); malha.dispose(); } };
}

export function luzesDaNoite(kit, root, { postes, alturaEm }) {
  const lixo = [];
  for (const comCor of [false, true]) { kit.material('luz', comCor).emissive.setRGB(1.7, 1.2, 0.72); kit.material('luz-poste', comCor).emissive.setRGB(9, 6.4, 3.8); }
  for (const { onde, forca, raio } of SALAS) { const l = new THREE.PointLight(new THREE.Color(...QUENTE), forca, raio, 2); l.position.set(...onde); root.add(l); lixo.push(() => { l.removeFromParent(); l.dispose(); }); }
  const chao = pocas(postes, alturaEm); root.add(chao.malha); lixo.push(chao.desfaz);
  return {
    acende(id, grupo) {
      const f = FACHADAS[id]; if (!f) return; const feitos = new Map(), cor = f.cor.map((c) => c * f.forca);
      grupo.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || Object.hasOwn(o.material, 'onBeforeCompile') || o.material.name === 'hd-luz') return;
        if (!feitos.has(o.material)) {
          const vidro = o.material.name.startsWith('hd-vidro'), m = vidro ? comLuz(o.material, JANELAS, QUENTE.map((c) => c * 0.85), [0, 1, 0]) : comLuz(o.material, LAVA, cor, [f.y0, f.alcance, f.passo]);
          feitos.set(o.material, m); lixo.push(() => m.dispose());
        }
        o.material = feitos.get(o.material);
      });
    },
    desfaz() { for (const d of lixo.splice(0)) d(); },
  };
}
