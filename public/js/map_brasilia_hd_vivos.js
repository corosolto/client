/* O que se mexe na Praça HD: o pano da bandeira e a chama da pira. Tudo no vértice ou no shader: a CPU só avança o relógio. */
import * as THREE from 'three';

const VENTO_GLSL = `
uniform float uTempo; uniform vec2 uPano;
vec3 vento(vec3 p){
  float t = clamp(p.x / uPano.x, 0.0, 1.0), solto = t * (0.35 + 0.65 * t), alto = p.y / uPano.y;
  float f = p.x * 0.62 - uTempo * 2.5;
  float z = sin(f + alto * 0.9) * 0.95 + sin(f * 1.93 + alto * 2.6 + 1.7) * 0.34 + sin(p.x * 2.7 - uTempo * 5.4 - alto * 3.1) * 0.10;
  float rajada = 0.82 + 0.18 * sin(uTempo * 0.37);
  return vec3(p.x - solto * uPano.x * (0.045 + 0.02 * sin(uTempo * 0.61)), p.y - solto * t * uPano.y * (0.16 - 0.06 * rajada) + sin(f * 0.8) * 0.16 * solto, p.z + z * solto * rajada);
}`;

/* Presa pela tralha em x=0, estende para +X local; `largura` x `altura` em metros. */
export function panoDaBandeira({ textura, largura = 20, altura = 14.3, segmentos = [36, 14], luz = 0.16 }) {
  const geo = new THREE.PlaneGeometry(largura, altura, ...segmentos).translate(largura / 2, 0, 0), tempo = { value: 0 };
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(largura / 2, 0, 0), Math.hypot(largura, altura) / 2 + 2);
  const uniforms = { uTempo: tempo, uPano: { value: new THREE.Vector2(largura, altura) }, uLuzPropria: { value: luz } };
  const troca = (sh, comNormal) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VENTO_GLSL}`).replace('#include <begin_vertex>', 'vec3 transformed = vento(position);');
    if (comNormal) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `vec3 vP = vento(position);
      vec3 objectNormal = normalize(cross(vento(position + vec3(0.12, 0.0, 0.0)) - vP, vento(position + vec3(0.0, 0.12, 0.0)) - vP));`);
  };
  const mat = new THREE.MeshStandardMaterial({ name: 'hd-pano', map: textura, roughness: 0.78, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    troca(sh, true);
    /* pano fino: parte do sol atravessa, senão o avesso fica preto contra o céu */
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLuzPropria;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uLuzPropria;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(0.0); material.specularF90 = 0.0;');
  };
  mat.customProgramCacheKey = () => 'hd-pano-2';
  const sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  sombra.onBeforeCompile = (sh) => troca(sh, false); sombra.customProgramCacheKey = () => 'hd-pano-sombra-1';
  const malha = new THREE.Mesh(geo, mat);
  malha.name = 'hd-bandeira'; malha.castShadow = true; malha.customDepthMaterial = sombra; malha.userData.nonSolidSurface = true;
  return { malha, update(dt) { tempo.value += dt; }, desfaz() { malha.removeFromParent(); geo.dispose(); mat.dispose(); sombra.dispose(); } };
}

const CHAMA_VERT = `
varying vec2 vUv; uniform vec2 uChama;
void main(){
  vUv = uv;
  vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 subida = normalize((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vec3 lado = normalize(cross(subida, normalize(-c.xyz)));
  vec3 p = c.xyz + lado * (uv.x - 0.5) * uChama.x + subida * uv.y * uChama.y;
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;
const CHAMA_FRAG = `
uniform float uTempo; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0)), f.x), f.y); }
void main(){
  vec2 q = vUv; float t = uTempo;
  float torce = (n(vec2(q.x * 3.0, q.y * 2.2 - t * 1.7)) - 0.5) * 0.34 * q.y + (n(vec2(q.x * 7.0 + 9.0, q.y * 5.0 - t * 3.1)) - 0.5) * 0.14 * q.y;
  float x = (q.x - 0.5 + torce) * 2.0, larg = mix(0.72, 0.04, pow(q.y, 0.8)) * smoothstep(-0.05, 0.12, q.y);
  float corpo = 1.0 - smoothstep(larg * 0.35, larg, abs(x));
  float rasgo = n(vec2(q.x * 6.0, q.y * 3.4 - t * 2.6)) * 0.65 + n(vec2(q.x * 13.0, q.y * 8.0 - t * 4.4)) * 0.35;
  float forca = corpo * smoothstep(q.y * 0.95 - 0.12, q.y * 0.95 + 0.22, rasgo + 0.12) * (1.0 - smoothstep(0.82, 1.0, q.y));
  if (forca < 0.01) discard;
  vec3 cor = mix(vec3(0.85, 0.10, 0.01), vec3(1.0, 0.38, 0.05), smoothstep(0.10, 0.75, forca));
  cor = mix(cor, vec3(1.0, 0.72, 0.26), smoothstep(0.55, 1.05, forca * (1.2 - q.y)));
  gl_FragColor = vec4(cor * (0.95 + 0.55 * forca), forca * 0.94);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function chamaDaPira({ largura = 1.7, altura = 2.6 } = {}) {
  const geo = new THREE.PlaneGeometry(1, 1), tempo = { value: 0 };
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, altura / 2, 0), Math.max(largura, altura));
  const mat = new THREE.ShaderMaterial({ name: 'hd-chama', vertexShader: CHAMA_VERT, fragmentShader: CHAMA_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTempo: tempo, uChama: { value: new THREE.Vector2(largura, altura) } } });
  const malha = new THREE.Mesh(geo, mat);
  malha.name = 'hd-chama'; malha.renderOrder = 5; malha.userData.nonSolidSurface = true;
  return { malha, update(dt) { tempo.value += dt; }, desfaz() { malha.removeFromParent(); geo.dispose(); mat.dispose(); } };
}

/* Bandeira na construção oficial (módulo = 1/20 do comprimento), sem o lema: a 100 m ele vira ruído. */
export function texturaBandeira(lado = 1024) {
  const tela = document.createElement('canvas'), m = lado / 20; tela.width = lado; tela.height = Math.round(m * 14);
  const c = tela.getContext('2d'), cx = 10 * m, cy = 7 * m;
  c.fillStyle = '#009440'; c.fillRect(0, 0, tela.width, tela.height);
  c.fillStyle = '#ffcb00'; c.beginPath(); c.moveTo(1.7 * m, cy); c.lineTo(cx, 1.7 * m); c.lineTo(18.3 * m, cy); c.lineTo(cx, 12.3 * m); c.closePath(); c.fill();
  c.save(); c.beginPath(); c.arc(cx, cy, 3.5 * m, 0, Math.PI * 2); c.clip();
  c.fillStyle = '#302681'; c.fillRect(0, 0, tela.width, tela.height);
  c.strokeStyle = '#ffffff'; c.lineWidth = 0.5 * m; c.beginPath(); c.arc(8 * m, 14 * m, 8.25 * m, Math.PI, Math.PI * 2); c.stroke();
  c.fillStyle = '#ffffff';
  for (const [x, y, r] of [[1.1, -1.75, .13], [-2.7, .5, .15], [-2.3, 1.15, .11], [-1.9, 1.75, .1], [-1.35, 1.3, .13], [-1.2, 2.0, .1], [-.75, 1.75, .1], [0, 1.0, .11], [0, 2.05, .14], [-.42, 1.55, .12], [.38, 1.45, .1], [0, 2.85, .08], [.95, 2.2, .1], [1.35, 1.95, .1], [1.0, 2.55, .09], [1.55, 1.35, .13], [1.75, 1.0, .1], [2.1, 1.05, .1], [2.45, .75, .13], [2.25, 1.5, .1], [2.0, 1.85, .11], [1.7, 2.25, .1], [2.6, 1.3, .09], [-1.6, .85, .1], [-.95, .55, .09], [.75, .95, .09], [1.25, 1.5, .08]]) { c.beginPath(); c.arc(cx + x * m, cy + y * m, r * m * 1.25, 0, Math.PI * 2); c.fill(); }
  c.restore();
  const t = new THREE.CanvasTexture(tela); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
