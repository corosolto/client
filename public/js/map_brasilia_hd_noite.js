/* Luz elétrica da Praça HD: prédio lavado de baixo para cima, janelas acesas, sala clara e poça debaixo de cada poste. */
import * as THREE from 'three';
import { CAVAS } from './map_brasilia_hd_lugares.js';

const QUENTE = [1, 0.79, 0.55], NEUTRA = [1, 0.88, 0.72], DO_PISO = [0.94, 0.95, 1];
/* Na sombra da lua só sobra a lâmpada: laranja, a beira da poça fazia a sombra parecer mancha de barro. */
const NO_CHAO = [1, 0.67, 0.43], NA_BEIRA = [1, 0.92, 0.83], NA_LAJE = [0.8, 0.9, 1.12];
/* `forca`: luz na base da parede; cai com a altura `alcance`; `passo`: metros entre refletores, 0 é lavagem contínua. */
const FACHADAS = {
  stf: { cor: QUENTE, forca: 0.62, y0: 0, alcance: 9, passo: 5.2 }, planalto: { cor: QUENTE, forca: 0.42, y0: 0, alcance: 6, passo: 6 },
  congresso: { cor: NEUTRA, forca: 0.4, y0: 0, alcance: 46, passo: 0 }, 'casa-cha': { cor: QUENTE, forca: 0.5, y0: -2.2, alcance: 3, passo: 4 },
  panteao: { cor: NEUTRA, forca: 0.4, y0: 0, alcance: 14, passo: 0 }, 'museu-cidade': { cor: NEUTRA, forca: 0.45, y0: 0, alcance: 7, passo: 4 },
  'espaco-lucio-costa': { cor: QUENTE, forca: 0.34, y0: -3.6, alcance: 3.4, passo: 3, vidroApagado: true },
  pombal: { cor: QUENTE, forca: 0.45, y0: 0, alcance: 13, passo: 0 },
  pira: { cor: QUENTE, forca: 0.6, y0: 0, alcance: 8, passo: 0 }, mastro: { cor: NEUTRA, forca: 0.7, y0: 0, alcance: 40, passo: 0 },
  barraca: { cor: QUENTE, forca: 0.2, y0: 0.3, alcance: 2.4, passo: 0, repetida: true },
  barreira: { cor: DO_PISO, forca: 0.15, y0: 0, alcance: 1.3, passo: 0, repetida: true },
  'muro-granito': { cor: QUENTE, forca: 2.6, y0: 0, alcance: 0.7, passo: 0, repetida: true },
};
/* Lavagem contínua achatava a escultura: aqui cada refletor tem lugar, e o relevo aparece pela direção da luz. [x, y, z, força] */
const REFLETORES = {
  operarios: [[-7.2, 0.3, -31.6, 3.2], [2.4, 0.3, -33.2, 1.5], [-2.2, 0.3, -40.6, 2.4]],
  espera: [[-0.4, 0.3, 42.4, 1.5], [6.6, 0.3, 43.6, 0.8], [3.4, 0.3, 51, 1.1]],
};
const SALAS = [{ onde: [0, 7.4, 92], forca: 90, raio: 34 }, { onde: [0, 6.6, -88], forca: 90, raio: 34 }];
/* Fita de luz no pé do muro: sem ela o granito some no escuro, e quem encosta nele some junto. */
const FITA = { sobra: 2.6, ganho: 5 };
/* Spot de jardim no canteiro: sem ele o jogador escuro some na frente da cerca viva. */
const CERCA = { cor: [1, 0.72, 0.62], forca: 0.85, y0: 0.55, alcance: 0.75, passo: 2.6 };
/* Spot no gramado, do lado da praça, virado para cada palmeira: o tronco cinza sumia no céu, e quem andava entre eles também. */
const PALMEIRA = { forca: 0.78, alcance: 3.4, recuo: 1.05, raio: 2.6, ganho: 9 };
const POSTE = { altura: 8.9, braco: 0.55, raio: 20, ganho: 22 };

const mundo = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoMundo;').replace('#include <project_vertex>', `#include <project_vertex>
vec4 pNoMundo = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
pNoMundo = instanceMatrix * pNoMundo;
#endif
vNoMundo = (modelMatrix * pNoMundo).xyz;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoMundo; uniform vec3 uLuz; uniform vec3 uLavagem;');
};
const LAVA = `#include <emissivemap_fragment>
vec3 nM = inverseTransformDirection(nonPerturbedNormal, viewMatrix); float alto = max(vNoMundo.y - uLavagem.x, 0.0), lavado = exp(-alto / uLavagem.y) * (1.0 - 0.85 * smoothstep(0.2, 0.8, nM.y));
if (uLavagem.z > 0.0 && abs(nM.y) > 0.7) lavado *= 0.7; else if (uLavagem.z > 0.0) { vec2 d = abs(fract(vNoMundo.zx / uLavagem.z) - 0.5) * uLavagem.z / (0.7 + 0.32 * alto), foco = 1.0 / (1.0 + d * d); float lado = nM.x * nM.x / max(nM.x * nM.x + nM.z * nM.z, 1e-4); lavado *= 0.35 + 0.65 * mix(foco.y, foco.x, lado); }
totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(1.0), vec3(${NA_LAJE.map((c) => c.toFixed(2)).join(', ')}) * uLuz.x / uLuz, smoothstep(0.2, 0.8, nM.y)) * uLuz * lavado;`;
/* Andares de cima do Planalto: sala acesa atrás do vidro, com porta de madeira no lugar do quadrado preto. */
const LAVA_ANDARES = LAVA.replace('totalEmissiveRadiance +=', `if (vNoMundo.y > 4.55 && vNoMundo.y < 12.3 && abs(vNoMundo.x) < 30.7 && abs(vNoMundo.z + 89.0) < 12.2) {
  if (max(diffuseColor.r, diffuseColor.g) < 0.08) diffuseColor.rgb = vec3(0.17, 0.09, 0.045); lavado = max(lavado, 0.62);
}
totalEmissiveRadiance +=`);
const LAVA_TRONCO = LAVA.replace('totalEmissiveRadiance +=', 'lavado *= 0.14 + 0.86 * max(nM.x, 0.0) * smoothstep(-0.5, 0.9, alto);\ntotalEmissiveRadiance +=');
const REFLETE = `#include <emissivemap_fragment>
vec3 nM = inverseTransformDirection(normal, viewMatrix), vM = normalize(cameraPosition - vNoMundo), f0 = mix(vec3(0.04), diffuseColor.rgb, metalnessFactor);
float a2 = pow(max(roughnessFactor, 0.3), 4.0);
for (int k = 0; k < 3; k++) {
  vec3 l = uRefletor[k].xyz - vNoMundo; float d2 = dot(l, l); l /= sqrt(d2); vec3 h = normalize(l + vM); float nh = max(dot(nM, h), 0.0), q = nh * nh * (a2 - 1.0) + 1.0;
  totalEmissiveRadiance += uLuz * uRefletor[k].w * max(dot(nM, l), 0.0) / (1.0 + d2 / 14.0) * (diffuseColor.rgb * (1.0 - metalnessFactor) + f0 * a2 / (4.0 * q * q * max(dot(l, h), 0.3)));
}`;
/* Andar inteiro acende junto mais vezes do que janela sozinha, como prédio de escritório às nove da noite. */
const JANELAS = `#include <emissivemap_fragment>
vec3 nM = inverseTransformDirection(nonPerturbedNormal, viewMatrix); vec2 c = vec2((abs(nM.x) > abs(nM.z) ? vNoMundo.z : vNoMundo.x) / 2.7, vNoMundo.y / 3.1), q = floor(c), f = fract(c);
float andar = fract(sin(q.y * 91.7) * 4375.5), sala = fract(sin(dot(q, vec2(12.99, 78.23))) * 4375.5), acesa = step(0.62, andar * 0.45 + sala * 0.55) * (1.0 - step(0.5, abs(nM.y)));
totalEmissiveRadiance += mix(uLuz, vec3(0.8, 0.92, 1.0) * uLuz.x, step(0.8, sala)) * acesa * (0.45 + 0.55 * fract(sala * 7.3)) * smoothstep(0.02, 0.1, f.x) * smoothstep(0.98, 0.9, f.x) * smoothstep(0.08, 0.2, f.y) * smoothstep(0.96, 0.8, f.y);`;

function comLuz(base, trecho, cor, lavagem, refletores = null) {
  const m = base.clone();
  m.onBeforeCompile = (s, r) => {
    base.onBeforeCompile(s, r); mundo(s); s.uniforms.uLuz = { value: new THREE.Vector3(...cor) }; s.uniforms.uLavagem = { value: new THREE.Vector3(...lavagem) };
    if (refletores) { s.uniforms.uRefletor = { value: refletores.map((r) => new THREE.Vector4(...r)) }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uRefletor[3];'); }
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', trecho);
  };
  m.customProgramCacheKey = () => `${base.customProgramCacheKey()}+${{ [LAVA]: 'lavado', [LAVA_ANDARES]: 'lavado-andares', [LAVA_TRONCO]: 'lavado-tronco', [JANELAS]: 'janelas', [REFLETE]: 'refletores' }[trecho]}`; return m;
}

/* A mancha é um plano no nível da praça: por cima da cava ela clareava a parede do buraco num corte reto. */
const NA_CAVA = CAVAS.map(([x0, x1, z0, z1]) => `(vOnde.x > ${x0.toFixed(2)} && vOnde.x < ${x1.toFixed(2)} && vOnde.y > ${z0.toFixed(2)} && vOnde.y < ${z1.toFixed(2)})`).join(' || ');
/* Multiplica o chão que já está desenhado, então a pedra continua pedra debaixo da luz. */
const somaNoChao = (nome, cor, ganho, forma, beira = cor) => new THREE.ShaderMaterial({
  name: nome, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
  blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, uniforms: { uLuz: { value: new THREE.Vector3(...cor).multiplyScalar(ganho) }, uBeira: { value: new THREE.Vector3(...beira).multiplyScalar(ganho) } },
  vertexShader: `varying vec2 vP, vMeio, vOnde;
void main(){ vOnde = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xz; vMeio = 0.5 * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz)); vP = position.xz * 2.0 * vMeio; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 uLuz, uBeira; varying vec2 vP, vMeio, vOnde;
void main(){ if (${NA_CAVA}) discard; ${forma}
  gl_FragColor = vec4(1.0 + mix(uBeira, uLuz, smoothstep(0.03, 0.25, luz)) * luz, 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb -= 1.0;
}`,
});
const DO_POSTE = `float d = length(vP), c = ${POSTE.altura.toFixed(2)} / sqrt(d * d + ${(POSTE.altura ** 2).toFixed(2)}), luz = c * c * c * smoothstep(${POSTE.raio.toFixed(1)}, ${(POSTE.raio * 0.3).toFixed(1)}, d);`;
const DA_FITA = `vec2 longe = max(abs(vP) - vMeio + ${FITA.sobra.toFixed(2)}, 0.0); float d = length(longe) / ${FITA.sobra.toFixed(2)}, luz = exp(-3.2 * d) * smoothstep(1.0, 0.5, d);`;

const DA_PALMEIRA = `float d = length(vP) / ${PALMEIRA.raio.toFixed(1)}, luz = exp(-5.0 * d * d) * smoothstep(1.0, 0.6, d);`;

function manchas(nome, mat, lugares) {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), malha = new THREE.InstancedMesh(geo, mat, lugares.length), o = new THREE.Object3D();
  lugares.forEach(({ x, y, z, ang, larg, fundo }, k) => { o.position.set(x, y + 0.05, z); o.rotation.y = ang; o.scale.set(larg, 1, fundo); o.updateMatrix(); malha.setMatrixAt(k, o.matrix); });
  malha.name = nome; malha.userData.nonSolidSurface = true; malha.computeBoundingSphere();
  return { malha, desfaz() { malha.removeFromParent(); geo.dispose(); mat.dispose(); malha.dispose(); } };
}
const pocas = (postes, alturaEm) => manchas('hd-pocas-de-luz', somaNoChao('hd-poca-de-luz', NO_CHAO, POSTE.ganho, DO_POSTE, NA_BEIRA), postes.map(({ x, z, ang }) => {
  const px = x + Math.cos(ang) * POSTE.braco, pz = z - Math.sin(ang) * POSTE.braco; return { x: px, y: alturaEm(px, pz), z: pz, ang: 0, larg: POSTE.raio * 2, fundo: POSTE.raio * 2 };
}));
const fitas = (muros) => manchas('hd-fitas-de-luz', somaNoChao('hd-fita-de-luz', [1, 0.62, 0.3], FITA.ganho, DA_FITA), muros.map((c) => ({
  x: (c.x0 + c.x1) / 2, y: c.y0, z: (c.z0 + c.z1) / 2, ang: c.giro?.ang || 0, larg: c.x1 - c.x0 + FITA.sobra * 2, fundo: c.z1 - c.z0 + FITA.sobra * 2,
})));

export function luzesDaNoite(kit, root, { postes, muros, alturaEm }) {
  const lixo = [];
  for (const comCor of [false, true]) { kit.material('luz', comCor).emissive.setRGB(1.7, 1.2, 0.72); kit.material('luz-poste', comCor).emissive.setRGB(9, 6.4, 3.8); }
  for (const { onde, forca, raio } of SALAS) { const l = new THREE.PointLight(new THREE.Color(...QUENTE), forca, raio, 2); l.position.set(...onde); root.add(l); lixo.push(() => { l.removeFromParent(); l.dispose(); }); }
  for (const chao of [pocas(postes, alturaEm), fitas(muros)]) { root.add(chao.malha); lixo.push(chao.desfaz); }
  const feitos = new Map();
  const veste = (id, base) => {
    const f = FACHADAS[id], focos = REFLETORES[id], chave = `${id}|${base.uuid}`; if (!(f || focos) || base.userData.sala || base.name === 'hd-luz' || (f?.vidroApagado && base.name.startsWith('hd-vidro'))) return base;
    if (!feitos.has(chave)) {
      const m = focos ? comLuz(base, REFLETE, NEUTRA, [0, 1, 0], focos) : base.name.startsWith('hd-vidro') ? comLuz(base, JANELAS, QUENTE.map((c) => c * 0.85), [0, 1, 0]) : comLuz(base, id === 'planalto' ? LAVA_ANDARES : LAVA, f.cor.map((c) => c * f.forca), [f.y0, f.alcance, f.passo]);
      feitos.set(chave, m); lixo.push(() => m.dispose());
    }
    return feitos.get(chave);
  };
  return {
    acende(id, grupo) { grupo.traverse((o) => { if (o.isMesh && (!o.isInstancedMesh || FACHADAS[id]?.repetida)) o.material = veste(id, o.material); }); },
    cerca(base) { const m = comLuz(base, LAVA, CERCA.cor.map((c) => c * CERCA.forca), [CERCA.y0, CERCA.alcance, CERCA.passo]); lixo.push(() => m.dispose()); return m; },
    palmeiras(grupo, postos) {
      grupo.traverse((o) => { if (o.isMesh && !o.material.alphaTest && !o.material.transparent) { const m = comLuz(o.material, LAVA_TRONCO, QUENTE.map((c) => c * PALMEIRA.forca), [0, PALMEIRA.alcance, 0]); lixo.push(() => m.dispose()); o.material = m; } });
      const lugares = postos.map(({ x, z }) => ({ x: x + PALMEIRA.recuo, y: alturaEm(x + PALMEIRA.recuo, z), z, ang: 0, larg: PALMEIRA.raio * 2, fundo: PALMEIRA.raio * 2 })), chao = manchas('hd-pocas-de-palmeira', somaNoChao('hd-poca-de-palmeira', NO_CHAO, PALMEIRA.ganho, DA_PALMEIRA), lugares); root.add(chao.malha); lixo.push(chao.desfaz);
      const deitado = new THREE.Matrix4().makeRotationZ(0.6);
      for (const [nome, geo] of [['aluminio-escuro', new THREE.CylinderGeometry(0.1, 0.08, 0.2, 14)], ['luz-poste', new THREE.CylinderGeometry(0.082, 0.082, 0.012, 14).translate(0, 0.1, 0)]]) {
        const spots = new THREE.InstancedMesh(geo.applyMatrix4(deitado), kit.material(nome), postos.length); lugares.forEach(({ x, y, z }, k) => spots.setMatrixAt(k, new THREE.Matrix4().setPosition(x, y + 0.13, z)));
        spots.name = `hd-spot-${nome}`; spots.userData.nonSolidSurface = true; spots.computeBoundingSphere(); root.add(spots); lixo.push(() => { spots.removeFromParent(); geo.dispose(); spots.dispose(); });
      }
    },
    /* Balcão e parede de volume moram na sala: sem isto ficavam azuis ao lado do mármore aceso. */
    volume(lugar, pano) { const id = lugar.replace('respawn-', ''); return FACHADAS[id] ? { ...pano, chave: `${pano.chave}-${lugar}`, mat: veste(id, pano.mat) } : pano; },
    desfaz() { for (const d of lixo.splice(0)) d(); },
  };
}
