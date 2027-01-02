/* Invasão do Morro: a zona da bandeira é tinta de rua no próprio piso, então não passa por cima de objeto nem de laje.
   O pano pendura do mastro, cru enquanto ninguém tomou e com o brasão do time depois. */
import * as THREE from 'three';

const LARGURA = 0.3, CLARO = 1.15, SOLTA = 0xb8b4a8, OCRE = [0.46, 0.235, 0.03];
/* Quanto o piso de dentro muda. A laje é de cimento vermelho: em cinza, o terno azul do senador sumia nela. */
const DENTRO = { LAJE: [1.7, 1.1, 0.65] };
const vec = (v) => `vec3(${v.map((n) => n.toFixed(3)).join(', ')})`, f = (n) => n.toFixed(3);

/* `marcas` guarda onde e de que cor; o mapa atualiza e o material do piso só lê. */
export function marcasNoPiso(material, bandeiras, alturaEm) {
  const N = bandeiras.length, solta = new THREE.Color(SOLTA), onde = bandeiras.map((b) => new THREE.Vector4(b.x, alturaEm(b.x, b.z), b.z, 4.5)), cor = bandeiras.map(() => new THREE.Color(...OCRE)), forca = bandeiras.map(() => 0), dentro = bandeiras.map((b) => new THREE.Vector3(...(DENTRO[b.id] || [CLARO, CLARO, CLARO]))), pontos = new Map();
  const antes = material.onBeforeCompile, chave = material.customProgramCacheKey;
  material.onBeforeCompile = (s, r) => {
    antes.call(material, s, r); Object.assign(s.uniforms, { kfMarca: { value: onde }, kfMarcaCor: { value: cor }, kfMarcaForca: { value: forca }, kfMarcaDentro: { value: dentro } });
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec4 kfMarca[${N}]; uniform vec3 kfMarcaCor[${N}]; uniform float kfMarcaForca[${N}]; uniform vec3 kfMarcaDentro[${N}];\nvoid main() {`).replace('#include <alphamap_fragment>', /* glsl */`#include <alphamap_fragment>
  if (kfDeitada && vKfC.w > 6.5 && vKfC.w < 11.5) for (int i = 0; i < ${N}; i++) {
    vec4 b = kfMarca[i]; float d = b.w - distance(vKfP.xz, b.xz); if (d < -0.1 || abs(vKfP.y - b.y) > 0.9) continue;
    float px = fwidth(d) + 0.004, torta = 0.02 * (kf.miuda.a - 0.5), gasta = smoothstep(0.36, 0.50, kf.miuda.r * 0.75 + kf.larga.r * 0.40), dentro = smoothstep(${f(LARGURA)}, ${f(LARGURA + 0.05)}, d);
    float anel = smoothstep(-px, px, d + torta) * (1.0 - smoothstep(-px, px, d + torta - ${f(LARGURA)}));
    diffuseColor.rgb *= mix(vec3(1.0), kfMarcaDentro[i], dentro); diffuseColor.rgb = mix(diffuseColor.rgb, kfMarcaCor[i] * mix(0.80, 1.12, kf.miuda.g) * mix(0.9, 1.25, kfMarcaForca[i]), anel * mix(0.12, 0.96, gasta));
  }`);
  };
  material.customProgramCacheKey = () => `${chave.call(material)}|marcas-${N}`;
  return {
    veste(p) { pontos.set(p.id, p); p.zone.visible = p.ring.visible = false; pendura(p); },
    /* O jogo pinta o anel dele a cada quadro; a cor e o pisca da disputa vêm de lá. */
    atualiza() {
      bandeiras.forEach((b, i) => {
        const p = pontos.get(b.id); if (!p) return; const m = p.ring.material;
        if (m.color.getHex() === solta.getHex()) cor[i].setRGB(...OCRE); else cor[i].copy(m.color); forca[i] = Math.max(0, Math.min(1, (m.opacity - 0.5) / 0.45)); p.flag.userData.cru.value = p.owner ? 0 : 1;
      });
    },
  };
}

/* Pano preso só no mastro: a ponta solta cai, e a dobra cresce para longe dele. */
let pano = null;
function geometriaDoPano() {
  if (pano) return pano; const L = 1.7, A = 1.05; pano = new THREE.PlaneGeometry(L, A, 14, 5); const p = pano.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) / L + 0.5, t = 0.5 - p.getY(i) / A, x = L * (0.86 * s - 0.1 * s * s * (0.4 + 0.6 * t)), onda = s * (0.13 * Math.sin(s * 9.5 + t * 1.3) + 0.05 * Math.sin(s * 21 - t * 2.4));
    p.setXYZ(i, x - L / 2, A / 2 - A * t * (1 - 0.06 * s) - 0.34 * s * s - 0.05 * s * Math.sin(s * 9.5), onda);
  }
  pano.computeVertexNormals(); return pano;
}
function pendura(p) {
  const velho = p.flag.material, cru = { value: 1 }, m = new THREE.MeshLambertMaterial({ map: velho.map, color: velho.color, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.cru = cru; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float cru;\nvoid main() {').replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
  { vec2 u = vMapUv; float trama = 0.5 + 0.5 * sin(u.x * 520.0) * sin(u.y * 320.0), bainha = step(min(min(u.y, 1.0 - u.y) * 1.05, (1.0 - u.x) * 1.7), 0.035);
    diffuseColor = vec4(mix(diffuseColor.rgb, ${vec(OCRE)} * 1.05, cru) * mix(0.93, 1.04, trama) * (1.0 - 0.22 * bainha) * mix(1.0, 0.84, smoothstep(0.5, 0.0, u.y)), 1.0); }`);
  };
  m.customProgramCacheKey = () => 'invasao-pano'; velho.dispose(); p.flag.material = m; p.flag.geometry.dispose(); p.flag.geometry = geometriaDoPano(); p.flag.userData.cru = cru; p.flag.castShadow = true;
}
