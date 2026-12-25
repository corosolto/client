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

/* Material e sombra de um pano que o vento move no vértice. `glsl` define `vec3 vento(vec3)`; `passo` é a diferença da normal, em metros. */
function tecido(chave, glsl, uniforms, textura, passo) {
  const troca = (sh, comNormal) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${glsl}`).replace('#include <begin_vertex>', 'vec3 transformed = vento(position);');
    if (comNormal) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `vec3 vP = vento(position);
      vec3 objectNormal = normalize(cross(vento(position + vec3(${passo.toFixed(3)}, 0.0, 0.0)) - vP, vento(position + vec3(0.0, ${passo.toFixed(3)}, 0.0)) - vP));`);
  };
  const mat = new THREE.MeshStandardMaterial({ name: `hd-${chave}`, map: textura, roughness: 0.78, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    troca(sh, true);
    /* pano fino: parte do sol atravessa, senão o avesso fica preto contra o céu */
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLuzPropria;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uLuzPropria;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(0.0); material.specularF90 = 0.0;');
  };
  mat.customProgramCacheKey = () => `hd-${chave}-2`;
  const sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  sombra.onBeforeCompile = (sh) => troca(sh, false); sombra.customProgramCacheKey = () => `hd-${chave}-sombra-1`;
  return { mat, sombra };
}

/* Presa pela tralha em x=0, estende para +X local; `largura` x `altura` em metros. */
export function panoDaBandeira({ textura, largura = 20, altura = 14.3, segmentos = [36, 14], luz = 0.16 }) {
  const geo = new THREE.PlaneGeometry(largura, altura, ...segmentos).translate(largura / 2, 0, 0), tempo = { value: 0 };
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(largura / 2, 0, 0), Math.hypot(largura, altura) / 2 + 2);
  const { mat, sombra } = tecido('pano', VENTO_GLSL, { uTempo: tempo, uPano: { value: new THREE.Vector2(largura, altura) }, uLuzPropria: { value: luz } }, textura, 0.12);
  const malha = new THREE.Mesh(geo, mat);
  malha.name = 'hd-bandeira'; malha.castShadow = true; malha.customDepthMaterial = sombra; malha.userData.nonSolidSurface = true;
  return { malha, update(dt) { tempo.value += dt; }, desfaz() { malha.removeFromParent(); geo.dispose(); mat.dispose(); sombra.dispose(); } };
}

const CAPTURA = { largura: 1.7, altura: 1.05, luz: 0.3 };
/* O pano do jogo nasce centrado: a tralha fica em -largura/2. A fase sai da posição do mastro, para duas bandeiras não baterem juntas. */
const BRISA_GLSL = `
uniform float uTempo; uniform vec2 uPano;
vec3 vento(vec3 p){
  float u = clamp(p.x / uPano.x + 0.5, 0.0, 1.0), v = p.y / uPano.y + 0.5, a = u * (0.045 + 0.10 * u);
  float f = u * 7.4 - uTempo * 4.4 + v * 1.5 + modelMatrix[3].x + modelMatrix[3].z;
  return vec3(p.x - u * u * 0.10, p.y - u * u * (0.06 + 0.12 * v) + cos(f * 0.5) * 0.3 * a, (sin(f) + 0.45 * sin(f * 1.8 + 1.3 - v * 3.1)) * a);
}`;

/* Desenho de cada ponto, numa caixa de 200 por 200 com o centro na origem: de longe o pano diz qual bandeira é. */
const EMBLEMAS = {
  N(c) { c.moveTo(6, 92); c.quadraticCurveTo(-14, 30, 4, -28); for (const [x, y, b] of [[-86, -8, -40], [-62, 44, 0], [-52, -72, -76], [20, -92, -80], [84, -54, -78], [92, 10, -36], [58, 48, 4]]) { c.moveTo(4, -28); c.quadraticCurveTo(x * 0.55, b, x, y); } },
  E(c) { for (const y of [-52, 0, 52]) { c.moveTo(-88, y); for (let k = 0; k < 4; k++) c.quadraticCurveTo(-88 + 44 * k + 22, y + (k % 2 ? 34 : -34), -88 + 44 * (k + 1), y); } },
  MID(c) { c.moveTo(0, -88); c.lineTo(0, 88); c.moveTo(-94, 30); c.quadraticCurveTo(0, -70, 94, 30); },
  B(c) { c.moveTo(-62, -18); c.lineTo(48, -18); c.quadraticCurveTo(46, 66, -7, 66); c.quadraticCurveTo(-60, 66, -62, -18); c.moveTo(47, 0); c.quadraticCurveTo(92, -4, 80, 24); c.quadraticCurveTo(70, 44, 36, 40); for (const x of [-32, 14]) { c.moveTo(x, -40); c.quadraticCurveTo(x - 18, -58, x, -72); c.quadraticCurveTo(x + 14, -84, x, -96); } },
  S(c) { c.moveTo(0, 92); c.lineTo(0, -20); c.moveTo(0, 40); c.quadraticCurveTo(-80, 40, -78, -34); c.quadraticCurveTo(-10, -30, 0, 40); c.moveTo(0, 10); c.quadraticCurveTo(76, 6, 74, -74); c.quadraticCurveTo(4, -64, 0, 10); },
};
/* Algodão com bainha, enquanto ninguém é dono. O do jogo tem a onda pintada, que briga com a onda de verdade. */
function algodaoCru(id) {
  const tela = document.createElement('canvas'), L = 512, A = 316; tela.width = L; tela.height = A;
  const c = tela.getContext('2d'); let k = 91; const sorte = () => (k = (k * 16807) % 2147483647) / 2147483647;
  c.fillStyle = '#e9e4d8'; c.fillRect(0, 0, L, A);
  for (let y = 0; y < A; y += 2) { c.fillStyle = `rgba(94,82,62,${(0.03 + 0.05 * sorte()).toFixed(3)})`; c.fillRect(0, y, L, 1); }
  for (let x = 0; x < L; x += 2) { c.fillStyle = `rgba(94,82,62,${(0.03 + 0.05 * sorte()).toFixed(3)})`; c.fillRect(x, 0, 1, A); }
  c.strokeStyle = 'rgba(94,82,62,0.38)'; c.lineWidth = 2; c.strokeRect(9, 9, L - 18, A - 18); c.setLineDash([6, 4]); c.lineWidth = 1; c.strokeRect(5, 5, L - 10, A - 10);
  c.fillStyle = 'rgba(120,106,84,0.35)'; c.fillRect(0, 0, 14, A);
  if (EMBLEMAS[id]) { c.setLineDash([]); c.save(); c.translate(L / 2, A / 2); c.scale(1.18, 1.18); c.lineCap = c.lineJoin = 'round'; c.lineWidth = 17; c.strokeStyle = '#1d1a16'; c.beginPath(); EMBLEMAS[id](c); c.stroke(); c.restore(); }
  const t = new THREE.CanvasTexture(tela); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* As bandeiras de captura são do jogo, que as recria a cada partida e troca `map` e `color`; aqui entram a malha, o vento e a luz. */
export function panosDeCaptura({ panoCru = algodaoCru, metal = null } = {}) {
  const { largura, altura, luz } = CAPTURA, tempo = { value: 0 }, vestidos = new Map(), uniforms = { uTempo: tempo, uPano: { value: new THREE.Vector2(largura, altura) }, uLuzPropria: { value: luz } };
  const pano = new THREE.PlaneGeometry(largura, altura, 24, 10), haste = new THREE.LatheGeometry([[0, 2.17], [0.05, 2.15], [0.075, 2.1], [0.05, 2.05], [0.036, 2.03], [0.05, -2.02], [0.085, -2.03], [0.085, -2.1]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 18);
  /* No calçamento claro o anel claro sumia de dia: um contorno escuro por baixo faz ele aparecer. */
  const contorno = new THREE.TorusGeometry(1, 0.034, 6, 96), escuro = new THREE.MeshBasicMaterial({ color: 0x15120e, transparent: true, opacity: 0.6, depthWrite: false });
  const tira = (id) => { const v = vestidos.get(id); if (v) { v.mat.dispose(); v.sombra.dispose(); v.cru?.dispose(); v.beira.removeFromParent(); if (v.beira.geometry !== contorno) v.beira.geometry.dispose(); vestidos.delete(id); } };
  return {
    veste(ponto, alturaEm) {
      tira(ponto.id); const { flag, pole } = ponto, t = tecido('captura', BRISA_GLSL, uniforms, flag.material.map, 0.03), antes = [flag.geometry, flag.material, pole.geometry];
      /* A ponta desfiada do pano de time é transparente na textura: sem corte, ela sai preta. */
      t.mat.alphaTest = 0.5; t.mat.color.copy(flag.material.color); flag.geometry = pano; flag.material = t.mat; flag.customDepthMaterial = t.sombra; pole.geometry = haste; if (metal) pole.material = metal; flag.castShadow = pole.castShadow = true;
      t.cru = panoCru(ponto.id); t.beira = new THREE.Mesh(alturaEm ? anelNoChao(contorno, ponto, alturaEm) : contorno, escuro); t.beira.scale.z = 0.12; t.beira.position.z = 0.006; t.beira.renderOrder = -1; ponto.ring.add(t.beira);
      flag.onBeforeRender = () => { const m = t.mat.map; if (m !== t.cru && m?._canvas && !m._fac) t.mat.map = t.cru; if (t.mat.map === t.cru) t.mat.color.setScalar(1); };
      for (const x of antes) x.dispose(); vestidos.set(ponto.id, t);
    },
    update(dt) { tempo.value += dt; },
    desfaz() { for (const id of [...vestidos.keys()]) tira(id); pano.dispose(); haste.dispose(); contorno.dispose(); escuro.dispose(); },
  };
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

/* O anel de captura some onde o chão muda de altura: na mureta da trincheira um pedaço dele saía pela parede, solto no ar. */
export function anelNoChao(anel, { x, z, r }, alturaEm) {
  const { radialSegments: lados, tubularSegments: gomos } = anel.parameters, meio = alturaEm(x, z), pisa = Array.from({ length: gomos + 1 }, (_, i) => { const a = i / gomos * Math.PI * 2; return Math.abs(alturaEm(x + r * Math.cos(a), z + r * Math.sin(a)) - meio) < 0.05; });
  if (pisa.every(Boolean)) return anel;
  const geo = anel.clone(), velho = [...anel.index.array], novo = []; for (let j = 0; j < lados; j++) for (let i = 0; i < gomos; i++) if (pisa[i] && pisa[i + 1]) { const k = 6 * (j * gomos + i); novo.push(...velho.slice(k, k + 6)); }
  geo.setIndex(novo); return geo;
}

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
