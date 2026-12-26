/* Peças prontas da Praça HD: a malha vem sem textura e o material sai de um kit único, pelo nome. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from './data/asseturl.js';
import { LOOK } from './look.js';
import { urlDoCeu } from './map_sky.js';
import { ehBaixa } from './mapquality.js';
import { uvEmMetros } from './map_brasilia_hd_chao.js';
import { volumeDaImagem } from './map_brasilia_hd_ceu_assado.js';
import { copaVaria, numeraFrondes } from './map_brasilia_hd_copas.js';
import { cartaSolta, comBruma } from './map_brasilia_hd_mata.js';
import { PEDRA_VELHA, comIdade, medeBarreira, medeParede } from './map_brasilia_hd_idade.js';

const PASTA = 'models/brasilia-hd/';
const PECAS = [
  'stf.glb', 'planalto.glb', 'congresso.glb', 'casa-cha.glb', 'espaco-lucio-costa.glb', 'pombal.glb', 'museu-cidade.glb', 'panteao.glb', 'pira.glb', 'mastro.glb', 'operarios.glb', 'espera.glb',
  'grade.glb', 'balizador.glb', 'lixeira.glb', 'cone.glb', 'placa.glb', 'bueiro.glb', 'tampa.glb', 'bicicleta.glb', 'caixas.glb', 'cadeira.glb',
  'barreira.glb', 'banco.glb', 'canteiro.glb', 'guarita.glb', 'barraca.glb', 'onibus.glb', 'luminaria.glb',
  'palmeira-imperial.glb', 'palmeira-imperial-medio.glb', 'arvore-cerrado.glb', 'arvore-cerrado-medio.glb', 'arvore-cerrado-b.glb', 'arvore-cerrado-b-medio.glb', 'arvore-mata-a-longe.glb', 'arvore-mata-b-longe.glb', 'cinturao.glb',
];
export const MANCHA = 'models/brasilia-hd/kit/chao-mancha.webp', CEU_ASSADO = 'models/brasilia-hd/kit/ceu-assado.webp';

/* Pedra que saiu do Blender com a textura esticada: metros por ladrilho, para a placa ficar do tamanho das outras. */
const LADRILHO = { 'espaco-lucio-costa': { marmore: 7 }, 'casa-cha': { marmore: 7 }, congresso: { granito: 4, marmore: 14 } };
const VELHAS = new Set(['congresso', 'stf', 'planalto', 'pombal', 'museu-cidade', 'panteao', 'espaco-lucio-costa', 'casa-cha', 'mastro', 'pira', 'banco', 'barreira', 'canteiro', 'guarita']);

/* A placa da cúpula côncava dá a volta nela: pela caixa, o ladrilho trocava de lado a cada diagonal e saía torto. */
function placaNaCuia(geo, matriz, { x, z, base, pe, raio, alto, voltas, metros }) {
  const { position: p, normal: n, uv, idade } = geo.attributes, P = new THREE.Vector3(), N = new THREE.Vector3();
  for (let k = 0; k < p.count; k++) {
    P.fromBufferAttribute(p, k).applyMatrix4(matriz); N.fromBufferAttribute(n, k).transformDirection(matriz);
    const r = Math.hypot(P.x - x, P.z - z);
    if (r > raio || P.y < base - 0.05 || (P.y < base + 0.05 && (r > pe + 3 || N.y > 0))) continue;
    uv.setXY(k, -voltas * Math.atan2(P.z - z, P.x - x) / (2 * Math.PI), Math.hypot(r - pe, P.y - base) / metros); idade.setXYZ(k, alto - P.y, alto - base, 0);
  }
}
const CUIA = { x: 6.5, z: 40, base: 9.5, pe: 9, raio: 23.5, alto: 19.9, voltas: 9, metros: 14 };

export function acerta(id, cena) {
  cena.updateMatrixWorld(true);
  cena.traverse((o) => {
    if (!o.isMesh) return; const metros = LADRILHO[id]?.[o.material.name];
    if (VELHAS.has(id) && PEDRA_VELHA.has(o.material.name)) (id === 'barreira' ? medeBarreira : medeParede)(o.geometry, o.matrixWorld);
    if (VIDRACA.has(o.material.name)) numeraVidros(o.geometry);
    if (o.material.name === 'folhagem-fina') numeraFrondes(o);
    if (metros) uvEmMetros(o.geometry, metros, o.matrixWorld);
    if (id === 'congresso' && o.material.name === 'marmore') placaNaCuia(o.geometry, o.matrixWorld, CUIA);
    /* Carta de árvore com a normal para o lado pega sol de um lado só e risca o meio da copa. */
    if (o.material.name === 'mata-longe') { const n = o.geometry.attributes.position.count, cima = new Float32Array(n * 3); for (let k = 1; k < cima.length; k += 3) cima[k] = 1; o.geometry.setAttribute('normal', new THREE.BufferAttribute(cima, 3)); }
  });
  return cena;
}

let acervo = null, preparo = null;
const ceus = new Map();
export const acervoPronto = () => acervo;
/* Para ferramenta em node, que lê as peças do disco. */
export const entregaAcervo = (a) => { acervo = a; };

/* Peça que falhar deixa o volume cinza daquele lugar; sem a ficha do kit, o mapa inteiro fica cinza. */
async function baixaAcervo() {
  const leitor = new GLTFLoader(), imagens = new THREE.TextureLoader(), baixa = ehBaixa();
  const { MeshoptDecoder } = await import('../vendor/meshopt_decoder.module.js');
  leitor.setMeshoptDecoder(MeshoptDecoder);
  const resposta = await fetch(assetUrl(`${PASTA}kit/materiais.json`));
  if (!resposta.ok) throw new Error(`kit HD: ${resposta.status}`);
  const ficha = await resposta.json(), cenas = new Map(), texturas = new Map(), pedidos = new Map([[MANCHA, false]]);
  for (const f of Object.values(ficha)) {
    if (f.cor) pedidos.set(f.cor, true);
    if (!baixa) for (const x of [f.normal, f.rugosidade]) if (x) pedidos.set(x, false);
  }
  let volume = null; const pixels = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
  const tenta = (arquivo, guarda) => guarda.catch((erro) => console.warn('[brasilia-hd]', arquivo, erro));
  await Promise.all([
    tenta(CEU_ASSADO, new THREE.ImageLoader().loadAsync(assetUrl(CEU_ASSADO)).then((img) => { volume = volumeDaImagem(pixels(img)); })),
    ...PECAS.map((arquivo) => tenta(arquivo, leitor.loadAsync(assetUrl(`${PASTA}${arquivo}`)).then((g) => { const id = arquivo.slice(0, -4); cenas.set(id, acerta(id, g.scene)); }))),
    ...[...pedidos].map(([arquivo, cor]) => tenta(arquivo, imagens.loadAsync(assetUrl(arquivo)).then((t) => {
      t.wrapS = THREE.RepeatWrapping; t.wrapT = arquivo.includes('mata-longe') ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 8; t.name = `hd-${arquivo.split('/').pop()}`;
      if (cor) t.colorSpace = THREE.SRGBColorSpace;
      texturas.set(arquivo, t);
    }))),
  ]);
  return { ficha, cenas, texturas, volume, ceu: null };
}

/* O céu muda com a hora sorteada; as peças ficam de uma partida para a outra. */
function baixaCeu(url) {
  if (!ceus.has(url)) ceus.set(url, new THREE.TextureLoader().loadAsync(urlDoCeu(url)).then((t) => { const { image } = t; t.dispose(); return image; }, (erro) => { ceus.delete(url); console.warn('[brasilia-hd] ceu', erro); return null; }));
  return ceus.get(url);
}

export function preloadBrasiliaHd() {
  const pedido = LOOK.praca_poderes_hd.sky;
  preparo ||= baixaAcervo().then((a) => { acervo = a; }, (erro) => { preparo = null; console.warn('[brasilia-hd] fica o volume cinza', erro); });
  return Promise.all([baixaCeu(pedido), preparo]).then(([ceu]) => { if (acervo && LOOK.praca_poderes_hd.sky === pedido) acervo.ceu = ceu; });
}

const panorama = (nome, pinta) => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; pinta(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; t.name = nome; return t;
};
/* Pedra na sombra recebe também o rebote claro da praça, que o panorama não tem: metade do azul sai, e um quarto no chão, que olha para cima. O vidro fica com o céu puro. */
const CEU_PURO = new Set(['vidro', 'vidro-escuro', 'vidro-comum', 'vidro-onibus', 'agua']);
const VIDRACA = new Set(['vidro', 'vidro-escuro']);
const ambienteFosco = (imagem, { rebote, cinza = 0.5 }) => panorama('hd-ceu-fosco', (x, L, A) => {
  x.drawImage(imagem, 0, 0, L, A); x.globalCompositeOperation = 'saturation'; x.globalAlpha = cinza; x.fillStyle = '#808080'; x.fillRect(0, 0, L, A);
  if (rebote) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = 1; x.fillStyle = rebote; x.fillRect(0, A / 2, L, A / 2); }
});
/* Na altura do horizonte a vidraça devolve árvore, não céu: sem ela a fachada baixa saía clara e parda. `frio`: quanto do vermelho do poente sai do lado oposto ao sol. */
const ambienteDeVidro = (imagem, { frio = 0, copa }) => panorama('hd-ceu-de-vidro', (x, L, A) => {
  x.drawImage(imagem, 0, 0, L, A);
  if (frio) { const g = x.createLinearGradient(0, 0, L, 0); for (const [u, f] of [[0, 0], [0.16, 0.2], [0.34, 1], [0.74, 1], [0.92, 0.2], [1, 0]]) g.addColorStop(u, `rgba(122,132,150,${(f * frio).toFixed(2)})`); x.globalCompositeOperation = 'color'; x.fillStyle = g; x.fillRect(0, 0, L, A); x.globalCompositeOperation = 'source-over'; }
  const grau = A / 180, chao = A / 2, alto = (u) => (2.6 + 1.1 * Math.sin(u * 0.043) + 0.8 * Math.sin(u * 0.117 + 1) + 0.5 * Math.sin(u * 0.71) + 0.35 * Math.sin(u * 1.93)) * grau;
  const g = x.createLinearGradient(0, chao - 5 * grau, 0, chao + 14 * grau); for (const [u, cor] of [[0, copa[0]], [0.3, copa[1]], [1, copa[2]]]) g.addColorStop(u, cor);
  x.fillStyle = g; for (let u = 0; u < L; u++) { const h = alto(u * 1024 / L); x.fillRect(u, chao - h, 1, h + 14 * grau); }
});
const COPAS = { dia: ['#3c4a2c', '#23291b', '#4a443a'], noite: ['#0e1210', '#080a0a', '#14141a'] };
/* Cada folha de vidro assenta um pouco torta, e o reflexo quebra de uma para a outra. */
export function vidraca(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 pano; varying vec2 vPano;').replace('#include <project_vertex>', '#include <project_vertex>\nvPano = pano;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPano;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(vPano.x, vPano.y * 0.7, vPano.x, 0.0)).xyz * 0.014);');
  semClarao(s);
}
export function numeraVidros(geo) {
  const i = geo.index, p = geo.attributes.position, dono = Int32Array.from({ length: p.count }, (_, k) => k), pano = new Float32Array(p.count * 2), raiz = (k) => { while (dono[k] !== k) k = dono[k] = dono[dono[k]]; return k; };
  for (let t = 0; t < (i ? i.count : p.count); t += 3) { const [a, b, c] = [0, 1, 2].map((e) => raiz(i ? i.getX(t + e) : t + e)); dono[b] = a; dono[raiz(c)] = a; }
  for (let k = 0; k < p.count; k++) { const s = Math.sin(raiz(k) * 12.9898) * 43758.5453, r = s - Math.floor(s), q = r * 97.13; pano[2 * k] = r * 2 - 1; pano[2 * k + 1] = (q - Math.floor(q)) * 2 - 1; }
  geo.setAttribute('pano', new THREE.BufferAttribute(pano, 2));
}
/* Piso debaixo de teto não vê o céu: devolve o forro claro e a claridade da abertura. Com o panorama, a sombra saía azul. */
const SOB_TETO = new Set(['chao-laje-clara', 'marmore-polido']);
const ambienteDeAbrigo = () => panorama('hd-abrigo', (x, L, A) => {
  const g = x.createLinearGradient(0, 0, 0, A);
  for (const [onde, cor] of [[0, '#8f8a82'], [0.4, '#9a958c'], [0.46, '#e9e6de'], [0.5, '#f4efe4'], [0.54, '#d9cfbf'], [0.62, '#a39a8c'], [1, '#8d867b']]) g.addColorStop(onde, cor);
  x.fillStyle = g; x.fillRect(0, 0, L, A);
});

/* Carta de folha é plana: contra o sol ela virava espelho e a mata saía bege (0,24 de brilho sobre 0,03 de cor). */
const FOLHA = new Set(['copa-cerrado', 'galho-fino', 'folhagem-fina', 'mata-longe', 'mata-solta', 'sebe']);
export function semBrilho(m) {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(0.0); material.specularF90 = 0.0;'); };
  m.customProgramCacheKey = () => 'hd-folha'; return m;
}

/* Lona de barraca: costura a cada pano, bainha dobrada, vinco que abre para baixo e o sol de trás passando pelo tecido. Só textura, ela era uma caixa azul lisa. */
export function lonaCosturada(m) {
  m.color.multiply(new THREE.Color(0.6, 0.74, 0.88));
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLona, vFaceLona;').replace('#include <project_vertex>', `#include <project_vertex>
mat4 daLona = modelMatrix;
#ifdef USE_INSTANCING
daLona = modelMatrix * instanceMatrix;
#endif
vLona = vec3(position.x * length(daLona[0].xyz), (daLona * vec4(position, 1.0)).y, position.z * length(daLona[2].xyz)); vFaceLona = normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLona, vFaceLona;').replace('#include <map_fragment>', `#include <map_fragment>
float emPe = 1.0 - smoothstep(0.4, 0.8, abs(normalize(vFaceLona).y)), anda = abs(vFaceLona.x) > abs(vFaceLona.z) ? vLona.z : vLona.x, desce = 1.0 - smoothstep(0.3, 2.0, vLona.y);
float onda = sin(anda * 11.0 + 1.7 * sin(anda * 3.3 + 0.8) + 0.7 * sin(vLona.y * 1.9)) + 0.45 * sin(anda * 27.0 + 2.2 * sin(vLona.y * 1.3 + anda)), vinco = emPe * (0.35 + 0.65 * desce) * onda;
float pano = abs(fract(anda / 0.93 + 0.5) - 0.5) * 0.93, fio = max(fwidth(anda), 0.002), costura = (1.0 - smoothstep(0.004, 0.004 + fio, pano)) + 0.6 * (1.0 - smoothstep(0.003, 0.003 + fio, abs(pano - 0.022)));
float barra = emPe * (1.0 - smoothstep(0.003, 0.003 + fio, abs(vLona.y - 0.11)));
diffuseColor.rgb *= (1.0 + 0.13 * vinco) * (1.0 - 0.34 * min(1.0, costura / (1.0 + 120.0 * fio) + barra));`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
reflectedLight.indirectDiffuse += directionalLights[0].color * 0.2 * saturate(-dot(normal, directionalLights[0].direction)) * (1.0 + 0.3 * vinco) * BRDF_Lambert(material.diffuseColor);
#endif`);
  };
  m.customProgramCacheKey = () => 'hd-lona'; return m;
}

/* A normal da carta é a da copa, não a do papel: virada no verso, metade das folhas escurecia ao acaso. Folha fina também deixa passar um terço do sol. */
export function folhaViva(m) {
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    antes(s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Direct_Folha(const in IncidentLight luz, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 nc, const in PhysicalMaterial mt, inout ReflectedLight saida) {
        RE_Direct_Physical(luz, p, n, v, nc, mt, saida);
        saida.directDiffuse += luz.color * (0.05 + 0.25 * saturate(-dot(n, luz.direction))) * BRDF_Lambert(mt.diffuseColor) * vec3(1.15, 1.2, 0.6);
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Folha`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vec3(1.3, 1.28, 1.1);');
  };
  m.customProgramCacheKey = () => `${chave}-viva`; return m;
}

/* Corte seco deixava a folha em serrote. Com amostras no alvo, a borda vira cobertura; sem elas o corte volta ao meio do pixel. */
const comAmostras = { value: 0 };
export function bordaMacia(m) {
  const antes = m.onBeforeCompile;
  m.alphaToCoverage = true;
  m.onBeforeRender = (r) => { const alvo = r.getRenderTarget(); comAmostras.value = alvo && alvo.samples > 0 ? 1 : 0; };
  m.onBeforeCompile = (s, r) => {
    antes(s, r); s.uniforms.uComAmostras = comAmostras;
    s.fragmentShader = `uniform float uComAmostras;\n${s.fragmentShader}`
      .replace('#include <alphatest_fragment>', 'float cobre = clamp((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), 1e-4) + 0.5, 0.0, 1.0);\nif (cobre < mix(0.5, 0.02, uComAmostras)) discard;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = cobre;');
  };
  m.customProgramCacheKey = () => 'hd-folha-macia'; return m;
}

/* Vidro liso devolvia o sol com milhares de vezes o branco: um pixel virava um clarão quadrado na frente da torre. */
export const semClarao = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(6.0));'); };

/* Escuro no sol, o asfalto na sombra virava um buraco azul de 30; na arte ele fica em 60, quase cinza. */
const CEU_NO_ASFALTO = 3;

/* `ambiente`: panorama do céu do mapa. A cena do jogo não tem reflexo próprio (só o viewmodel), então ele entra por material. */
export function kitDeMateriais({ ficha, texturas, ceu }, ambiente = null, forcaAmbiente = 1.2) {
  const prontos = new Map(), hora = LOOK.praca_poderes_hd, claridade = hora.abrigo ?? 1, abrigo = ambiente && ambienteDeAbrigo(), fosco = ambiente && ceu ? ambienteFosco(ceu, hora) : null, doChao = fosco && ambienteFosco(ceu, { cinza: hora.eletrica ? 0.6 : 0.25 }), naRua = fosco && !hora.eletrica ? ambienteFosco(ceu, { cinza: 0.7 }) : doChao, vitrine = ambiente && ceu ? ambienteDeVidro(ceu, { frio: hora.frioNoVidro, copa: COPAS[hora.eletrica ? 'noite' : 'dia'] }) : null,
    ambienteDe = (nome) => (SOB_TETO.has(nome) ? abrigo : VIDRACA.has(nome) ? vitrine || ambiente : CEU_PURO.has(nome) ? ambiente : (nome === 'chao-asfalto' ? naRua : nome.startsWith('chao-') ? doChao : fosco) || ambiente), textura = (arquivo) => (arquivo && texturas.get(arquivo)) || null;
  /* `comCor`: a sombra de contato da peça mora na cor do vértice; sem o atributo, ligar isto pinta de preto. */
  const material = (nome, comCor = false, velha = false) => {
    const chave = `${nome}|${comCor}|${velha}`;
    if (prontos.has(chave)) return prontos.get(chave);
    const f = ficha[nome];
    if (!f) throw new Error(`peça HD pede material fora do kit: ${nome}`);
    const orm = textura(f.rugosidade), normal = textura(f.normal), [r, g, b, a] = f.fator, mescla = f.alfa === 'BLEND';
    const m = new THREE.MeshStandardMaterial({
      name: `hd-${nome}`, vertexColors: comCor, map: textura(f.cor), normalMap: normal, roughnessMap: orm, metalnessMap: orm,
      roughness: f.rugosidade && !orm ? 0.85 : f.rug, metalness: f.metal, transparent: mescla, opacity: a, depthWrite: !mescla,
      alphaTest: f.alfa === 'MASK' ? f.corte : 0, side: f.doisLados ? THREE.DoubleSide : THREE.FrontSide, envMap: ambienteDe(nome), envMapIntensity: forcaAmbiente * (SOB_TETO.has(nome) ? claridade : nome === 'chao-asfalto' && !hora.eletrica ? CEU_NO_ASFALTO : 1),
    });
    m.color.setRGB(r, g, b, THREE.LinearSRGBColorSpace); m.emissive.setRGB(...f.emissao, THREE.LinearSRGBColorSpace);
    /* Relevo do glTF: o verde aponta para o alto da imagem, e sem `flipY` o alto da imagem é o V menor. */
    if (normal) m.normalScale.set(f.escalaNormal, -f.escalaNormal);
    if (FOLHA.has(nome)) semBrilho(m);
    if (FOLHA.has(nome) && m.alphaTest) bordaMacia(m);
    if (nome === 'galho-fino' || nome === 'folhagem-fina' || nome === 'mata-solta') folhaViva(m);
    if (nome === 'lona') lonaCosturada(m);
    if (nome === 'folhagem-fina') copaVaria(m);
    if (nome === 'mata-solta') cartaSolta(m);
    if (nome === 'mata-solta') comBruma(m, hora, 0.07); else if (nome === 'mata-longe' || nome === 'galho-fino') comBruma(m, hora);
    if (VIDRACA.has(nome)) { m.onBeforeCompile = vidraca; m.customProgramCacheKey = () => 'hd-vidraca'; } else if (CEU_PURO.has(nome)) { m.onBeforeCompile = semClarao; m.customProgramCacheKey = () => 'hd-vidro'; }
    if (velha && !ehBaixa() && textura(MANCHA)) comIdade(m, textura(MANCHA), nome);
    prontos.set(chave, m); return m;
  };
  return { ficha, material, textura, desfaz() { for (const m of prontos.values()) m.dispose(); prontos.clear(); abrigo?.dispose(); fosco?.dispose(); doChao?.dispose(); naRua?.dispose(); vitrine?.dispose(); for (const t of texturas.values()) t.dispose(); } };
}

/* `postos`: [{ x, y, z, ang, ex, ey, ez }]. Repetida vira InstancedMesh; única fica Mesh, que o índice de tiro sabe percorrer. */
/* O caixilho do Congresso é bronze escuro; claro, ele virava uma grade branca na frente do vidro. */
const TROCA = { congresso: { aluminio: 'aluminio-bronze' } };

export function montaPeca(id, cena, kit, postos) {
  const grupo = new THREE.Group(), lixo = [], giro = new THREE.Object3D();
  grupo.name = `hd-peca-${id}`;
  const matrizes = postos.map((p) => { giro.position.set(p.x, p.y || 0, p.z); giro.rotation.y = p.ang || 0; giro.scale.set(p.ex || 1, p.ey || 1, p.ez || 1); giro.updateMatrix(); return giro.matrix.clone(); });
  cena.traverse((o) => {
    if (!o.isMesh) return;
    const mat = kit.material(TROCA[id]?.[o.material.name] || o.material.name, !!o.geometry.attributes.color, !!o.geometry.attributes.idade), unica = postos.length === 1;
    const malha = unica ? new THREE.Mesh(o.geometry, mat) : new THREE.InstancedMesh(o.geometry, mat, postos.length);
    if (unica) { matrizes[0].clone().multiply(o.matrixWorld).decompose(malha.position, malha.quaternion, malha.scale); } else {
      matrizes.forEach((m, k) => malha.setMatrixAt(k, m.clone().multiply(o.matrixWorld)));
      malha.computeBoundingSphere(); lixo.push(malha);
    }
    malha.name = `hd-${id}-${o.material.name}`; malha.castShadow = !mat.transparent; malha.receiveShadow = true;
    grupo.add(malha); lixo.push(o.geometry);
  });
  return { grupo, seguraTiro: grupo.children.filter((m) => !m.material.transparent && !m.material.alphaTest), desfaz() { grupo.removeFromParent(); for (const x of lixo) x.dispose(); } };
}
