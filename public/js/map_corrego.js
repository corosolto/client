// CÓRREGO (corrego) — spec em plans/13-CORREGO.md. Planta: eixo longo = z, norte = −z;
// córrego em x ∈ [−3, 3] (água rasa), margens em ±[3, 24], pontes em z = −22, 0, 22.
import * as THREE from 'three';
import { aplicaSombraSol } from './mapquality.js';
import { placeProp, hasProp, PropBatch, StaticBatch, InstBatch, mergeParts } from './mapprops.js';
import { decalIds } from './map_decals.js';
import { grafitar, retanguloGrafiteDesenhado } from './graffiti_pass.js';
import { criarSuporteGrafite } from './graffiti_surface.js';
import { GRAFITE } from './graffiti_layout.js';
import { VAO_BANDS, aoBoxGeo, aoMatFactory, ContactSkirt, BASE_FLOATING, onGround } from './vao.js';
import { detailFor } from './textures.js';
import { applyLook } from './map_sky.js';
import { createWater } from './water.js';
import { createFavelaAmbience, placeFauna } from './ambientlife.js';
import { createSkyLife, SKY_KITE_ASSET, SKY_HELI_ASSET } from './skylife.js';
import { AMB_LOOPS } from './soundscape.js';

const QP = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const LOWQ = (() => { try { return JSON.parse(localStorage.getItem('awpbr_settings') || '{}').quality === 'low'; } catch (e) { return false; } })();

export const HALF_X = 24, HALF_Z = 40;
export const CORREGO_AMBIENCE = Object.freeze(['rat', 'pigeonGround', 'cockroach', 'escadaoCat', 'sertaoHen', 'jacare', 'capivara']);   // + jacare/capivara (só este mapa baixa)
const CORREGO_W = 10;         // eixo largo o bastante para dominar a leitura aérea e em FPS
const CORREGO_X0 = -CORREGO_W / 2, CORREGO_X1 = CORREGO_W / 2;

/* ===================== O CANAL TEM FUNDO =====================
   O canal é um VAZIO REAL: piso andável em CANAL_FUNDO e só as paredes como colisor —
   um colisor enchendo o vão era o "quando se cai trava" do dono (caso no relatório). */
const CANAL_ABERTURA = 6;                       // vão livre: x ∈ [−3, 3]
const CANAL_X0 = -CANAL_ABERTURA / 2, CANAL_X1 = CANAL_ABERTURA / 2;
/* −1,75 e não −1,85: a ponte fica a y = 0,15, e −1,85 dava queda de exatamente 2,00 m
   (QUEDA_ANDAR do MAP6, medido). O teto mede da superfície MAIS ALTA que dá no vão. */
const CANAL_FUNDO = -1.75;
/* PONTES BAIXAS (z = -22, 0, 22) — uma cota só, lida pela MALHA, pelo COLISOR e
   pela navegação. Antes cada um tinha a sua: a malha ia a 6,00 m de meia-largura,
   o `groundHeightAt` só reconhecia 5,20 m (0,80 m de madeira que o corpo via e
   não alcançava), e o topo desenhado ficava 0,07–0,09 m acima do chão de
   navegação. Régua: tools/eval/corrego-ponte-check.mjs (PON1).
   O intradorso a 0,28 m é o que abre o vão de 2,00 m sobre o leito do canal
   (PON2) — o corpo mede 1,72 m e a rota baixa de 80 m passa por baixo. */
const PONTE_BASE = 0.28, PONTE_ESP = 0.12;
const PONTE_PISO = PONTE_BASE + PONTE_ESP;        // 0,40 m — o que o pé pisa
const PONTE_MEIA_L = (CORREGO_W + 2) / 2;         // 6,00 m — meia-largura da malha
const CANAL_AGUA = CANAL_FUNDO + 0.14;          // lâmina rasa: anda-se DENTRO dela
/* Rampas de contenção, paralelas ao canal (é assim que córrego canalizado de verdade dá
   acesso — ver foto_001: a parede é vertical, quem desce desce pela ponta). Cada rampa
   ocupa a faixa da parede (|x| ∈ [3, 5]) e desce ao longo de z: 1,85 m em 6 m = 17°,
   bem abaixo do DEGRAU de 0,30 m/0,25 m da grade do map-check, então a sonda de
   alcançabilidade atravessa e o fundo do canal conta como piso alcançável de verdade. */
const RAMPAS = [
  { lado: -1, zAlto: -33, zBaixo: -27 },
  { lado: 1, zAlto: -13, zBaixo: -7 },
  { lado: -1, zAlto: 9, zBaixo: 15 },
  /* z[26,32] e nao [29,35]: em 35 o pe caia na faixa assoreada e dava 1,435 m de
     degrau no meio da rampa (teto 0,55). BUG-80. */
  { lado: 1, zAlto: 26, zBaixo: 32 },
];
const RAMPA_X0 = CANAL_X1, RAMPA_X1 = CORREGO_X1;   // 3 → 5

/* TRAVESSIA ALTA (28/08, pedido do dono: "a rampa por cima dos barracos... o barraco tem
   que dar pra entrar nele e depois pegar a rampa por cima pro outro lado do mapa").
   z = -11 cai entre as pontes de -22 e 0, entao a rota alta nao duplica a de baixo. */
/* FONTE ÚNICA da travessia alta. `x1` (borda do tabuleiro) é derivado de RAMPA_X1, e não
   digitado: é o mesmo número que o shader da guarda e as rampas usam (RAMPA_X1 = CORREGO_X1 = 5).
   Exportado porque a cenografia HD (hd_cenografia_corrego.js) valida a folga dos cabos contra
   ESTE tabuleiro — uma cópia desse valor aqui voltaria a envelhecer sem ninguém ver (review do Palhaço
   Mal no PR #1578: limiar duplicado sem fonte). Quem precisar do limite lê daqui. */
export const PASS = Object.freeze({ z: -11, y: 5.6, meiaL: 1.25, x1: RAMPA_X1, x0: 13.6 });   // x0 = pe da rampa em cada margem

export const CORREGO_PROPS = ['pilha_pneus', 'tires', 'dumpster', 'moto_cg', 'fusca',
  'mesa_guardasol', 'guarda_sol', 'stall', 'arara_roupas', 'caixa_som', 'fav_house',
  /* Kit de favela que estava no disco sem nenhum mapa consumindo. `fav_house` já era
     pré-carregada e nunca colocada — peso de download por nada. Agora as três entram
     como VOLUME de fundo (ver o bloco FILEIRA C) e as duas pequenas como vocabulário. */
  'fav_brasileira', 'caixa_dagua', 'botijao_gas', 'uno_mille', 'fiat_uno', 'kombi',
  // BUG-72: sem isto o preloadMapProps nunca baixava vegetação e o mapa ficava só terra
  'grama_corrego_01', 'grama_corrego_02', 'planta_corrego_taboa', 'planta_corrego_taioba',
  // vida de céu (skylife.js): pipa e helicóptero, os dois sem call-site até agora
  SKY_KITE_ASSET, SKY_HELI_ASSET];

export const CORREGO_ARTE_SUBSTITUICOES = Object.freeze({
  'folha-person-02.png': 'or-mitico-mural.png',
  'personagens-graffiti-01.png': 'or-mitico-mural.png',
  'poster:DOLLYNHO.png': 'poster:or-quebrada-vive.jpg',
  'poster:despisque-leao.jpg': 'poster:or-quebrada-vive.jpg',
  'poster:ashtar-meme.jpg': 'poster:or-quebrada-vive.jpg',
  'poster:ashtar.png': 'poster:or-quebrada-vive.jpg',
  'personagens-graffiti-02.png': 'or-graf-treta.png',
  'personagens-graffiti-03.png': 'or-graf-treta.png',
});
for (const [antes, depois] of Object.entries(CORREGO_ARTE_SUBSTITUICOES)) {
  const arquivos = GRAFITE?.corrego?.arquivos || [];
  for (let i = 0; i < arquivos.length; i++) if (arquivos[i] === antes) arquivos[i] = depois;
}

export function buildCorrego(scene, T) {
  const colliders = [], occluders = [], pickups = [];
  const solids = [];
  // Escala efetiva de cada prop colocado (id, altura-alvo em m) — lido pela régua
  // eval:escala-favela (BUG-55). Registro de uso, não cópia de número.
  const propEscala = [];
  const root = new THREE.Group(); scene.add(root);

  const lam = (o) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, ...o });
    const det = m.map && detailFor(m.map);
    if (det) {
      if (det.normalMap && !m.normalMap) { m.normalMap = det.normalMap; m.normalScale.set(m.roughness >= .8 && m.metalness < .2 ? .4 : .65, m.roughness >= .8 && m.metalness < .2 ? .4 : .65); }
      if (det.roughnessMap && !m.roughnessMap) m.roughnessMap = det.roughnessMap;
    }
    return m;
  };

  // Texturas reais no browser, canvas fallback em node
  let TEX = {
    dirt: lam({ map: T.dirt }), concrete: lam({ map: T.concrete }),
    asphalt: lam({ map: T.asphalt }), concreteDark: lam({ map: T.concreteDark }),
    wall: lam({ map: T.dirt, color: 0x9a7658 }),
    zinco: lam({ color: 0x77746d, metalness: 0.4, roughness: 0.6 }),
    agua: lam({ color: 0x42543b, roughness: 0.24, metalness: 0.12 }),
    pixo: lam({ map: T.concreteDark, roughness: 0.98 }),
  };
  if (typeof document !== 'undefined') {
    const load = (url, rx = 4, ry = 4) => {
      const t = new THREE.TextureLoader().load(url);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
      return t;
    };
    TEX.dirt = lam({ map: load('/img/textures/dirt_field.webp', 5, 8), roughness: 1.0 });
    TEX.wall = lam({ map: load('/img/textures/tex_madeira.webp', 2, 2) });         // tapume/compensado
    TEX.zinco = lam({ map: load('/img/textures/tex_zinco.webp', 3, 3), metalness: 0.4, roughness: 0.6 });
    TEX.asphalt = lam({ map: load('/img/textures/asphalt_br.webp', 5, 8) });
    TEX.concrete = lam({ map: load('/img/textures/concrete_br.webp', 3, 5) });
    TEX.agua = lam({ map: load('/img/textures/tex_agua_poluida.webp', 2, 6), color: 0x42543b, roughness: 0.24, metalness: 0.12 });
    TEX.pixo = lam({ map: load('/img/textures/corrego_streetart_pixo.webp', 1, 1), roughness: 0.98 });
  }

  /* ── SUPERFÍCIE: um material COMPARTILHADO por família, todo com `map` do catálogo
     (régua corrego-superficie-check). O vao normaliza a UV — caixa/prop sem `repeat` na mão. */
  const srcAgua = TEX.agua.map || T.dirt;
  const mapaAgua = (rx, ry) => {
    const t = srcAgua.clone(); t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
    return t;
  };
  // caixa d'água de polietileno: grão do concreto tingido de azul lê como plástico
  // encardido de laje, que é o que ela é — e não como plástico de brinquedo.
  const matCaixaAgua = lam({ map: TEX.concrete.map || T.concrete, color: 0x3f7f9c, roughness: 0.82 });
  const matParabolica = lam({ map: T.metal, color: 0xc8ccce, metalness: 0.55, roughness: 0.42 });
  const matEletro = lam({ map: T.metal, color: 0xd6d3cb, metalness: 0.15, roughness: 0.48 });
  const matPneu = lam({ map: T.asphalt, color: 0x6d6a66, roughness: 0.95 });
  const matSofa = [0x9a6f56, 0x7a6248].map((color) => lam({ map: T.dirt, color, roughness: 0.95 }));
  const matMadeiraBruta = lam({ map: TEX.wall.map || T.dirt, color: 0x8a6a4e, roughness: 1 });
  const matLimo = lam({ map: T.dirt, color: 0x3e5c40, roughness: 1 });
  const matHaste = lam({ map: T.metal, color: 0x6e6e6e, metalness: 0.5, roughness: 0.55 });
  /* Peça pequena e orgânica NÃO leva mapa (mesma regra do jacaré): UV 0→1 sobre a
     textura inteira estoura a dispersão do texel-check. */
  const matCabo = lam({ color: 0x8a8a8a });
  /* Mesma regra do texel-check: peça fina com textura (cano 7 cm, ferro 5 cm, roupa 2 cm)
     mede milhares de px/m contra a mediana do mapa — cor pura, e a área no SUP1/SUP2 é desprezível. */
  const matCano = lam({ color: 0xd6d3cb, roughness: 0.5 });
  const matVerga = lam({ color: 0x7c6a52, roughness: 0.85 });
  const matRipa = lam({ color: 0x8a6a4e, roughness: 1 });
  const matConcretoFino = lam({ color: 0x9d968a, roughness: 0.95 });
  const matPupila = lam({ color: 0x080806 });
  const matOlhoEscuro = lam({ color: 0x15100d });
  const matFocinhoCap = lam({ color: 0x211b17, roughness: .8 });

  /* ── ALVENARIA PBR: vencedora do A/B corrego-material-prototype-R1 (crítico R1
     preferiu PBR nas 4 poses; photo global e faixas procedurais rejeitadas). */
  const pbrSources = new Map();
  const pbrSource = (file, srgb) => {
    if (!pbrSources.has(file)) {
      const t = typeof document !== 'undefined' ? new THREE.TextureLoader().load(`/img/textures/${file}`) : new THREE.Texture();
      t.name = file.replace(/\.webp$/, '');
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 4;
      pbrSources.set(file, t);
    }
    return pbrSources.get(file);
  };
  const pbrMaterial = (familia, rx, ry, color = 0xffffff) => {
    const slot = (sufixo, srgb) => {
      const t = pbrSource(`${familia}_${sufixo}.webp`, srgb).clone();
      t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
      if (sufixo === 'color') t.userData.texelReference = { width: 256, height: 256 };
      return t;
    };
    return lam({ color, map: slot('color', true), normalMap: slot('normal', false), roughnessMap: slot('rough', false),
      normalScale: new THREE.Vector2(1, 1), roughness: 1 });
  };
  // A/B R1 preservou as oito tintas autoradas; só o tijolo cru dispensa a tinta vermelha.
  const CORES_ALVENARIA = [0xffffff, 0xe6d4b4, 0xc9a883, 0xb9c9b4, 0xd9c78e, 0xa9c2c6, 0xd8b3a2, 0xcdc4ae];
  const MURO = CORES_ALVENARIA.map((color, i) =>
    pbrMaterial('pbr_paintedplaster017', 1.6 + (i % 3) * 0.4, 1.6 + (i % 2) * 0.5, color));
  // Pavimento de cima sem reboco: tijolo cru — o vermelho já está impresso na imagem.
  const matTijoloCru = pbrMaterial('pbr_bricks051', 2.4, 2.0);
  // Reboco liso: o embasamento de concreto que sobe da água (foto_001) e as platibandas.
  const matReboco = lam({ map: TEX.concrete.map || T.concrete, color: 0xb4ada0, roughness: 0.96 });
  const matRebocoSujo = lam({ map: TEX.concrete.map || T.concrete, color: 0x8d8579, roughness: 0.98 });
  // Pilar de concreto aparente — em foto_005 eles cortam a alvenaria em faixas verticais.
  const matPilar = lam({ map: TEX.concrete.map || T.concrete, color: 0x9d968a, roughness: 0.95 });
  // Ferro de espera: laje inacabada esperando o próximo andar. Está em quase toda foto.
  const matFerro = lam({ map: T.metal, color: 0x7c6a52, metalness: 0.35, roughness: 0.8 });
  /* Vão de janela/porta: o interior escuro visto de fora. É o que dá ESCALA à parede —
     sem ele um bloco de 8 m lê como muro. Textura de concreto muito escurecida em vez de
     preto chapado, senão volta a ser superfície sem mapa (SUP1). */
  /* Cor pura aqui foi tentada e revertida: não moveu o TEXEL3b e dobrou a área sem
     textura (SUP1). O pico de texel está em outro grupo do lote mesclado. */
  const matVao = lam({ map: TEX.concrete.map || T.concrete, color: 0x2b2a27, roughness: 1 });
  /* Inventario mecanico para a regua tática. O mapa ja tinha cobertura visual, mas
     sem declarar onde ela protege a rota o gate só conseguia contar colisores ao acaso. */
  const tacticalCover = [];

  const aoMat = aoMatFactory();
  const SKIRT = new ContactSkirt({ low: LOWQ });
  /* ── COLISOR GIRADO — portado de `map_brasilia.js` (padrão da base). Obrigatório aqui:
     com casa girada 3°-28°, AABB projeta canto para fora e o MAP1 acusa corpo em sólido. */
  const alinhado = (ry) => Math.abs(Math.sin(2 * ry)) < 1e-6;
  function colRot(cx, cz, hx, hz, minY, maxY, ry) {
    if (!ry || alinhado(ry)) {
      const troca = ry ? Math.abs(Math.cos(ry)) < 0.5 : false;
      const ax = troca ? hz : hx, az = troca ? hx : hz;
      colliders.push({ minX: cx - ax, maxX: cx + ax, minY, maxY, minZ: cz - az, maxZ: cz + az });
      return;
    }
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const ax = Math.abs(hx * cs) + Math.abs(hz * sn), az = Math.abs(hx * sn) + Math.abs(hz * cs);
    colliders.push({ minX: cx - ax, maxX: cx + ax, minY, maxY, minZ: cz - az, maxZ: cz + az, ry, cx, cz, hx, hz, cos: cs, sin: sn });
  }
  // Mesmo teste do lado do A*: sem isto o bot planeja pela AABB e contorna ar.
  const foraDaCaixaGirada = (c, x, z, inf) => {
    const wx = x - c.cx, wz = z - c.cz;
    const lx = wx * c.cos - wz * c.sin, lz = wx * c.sin + wz * c.cos;
    return Math.abs(lx) > c.hx + inf || Math.abs(lz) > c.hz + inf;
  };
  function addBox(w, h, d, mat, x, y, z, opts = {}) {
    const vao = VAO_BANDS && opts.vao !== false && mat && mat.visible !== false;
    const solo = onGround(y, h) && !opts.ry;
    const geo = vao ? aoBoxGeo(w, h, d, { low: LOWQ, base: solo ? undefined : BASE_FLOATING })
      : new THREE.BoxGeometry(w, h, d);
    if (opts.uv) geo.userData.texelEscalada = true;   // UV autorada: trava a 2ª escala do vao.js
    const m = new THREE.Mesh(geo, vao ? aoMat(mat) : mat);
    if (opts.uv) opts.uv(geo, w, h, d);
    m.position.set(x, y + h / 2, z); m.castShadow = opts.cast !== false; m.receiveShadow = true;
    if (opts.ry) m.rotation.y = opts.ry;
    if (solo && opts.skirt !== false) SKIRT.add(x, y, z, w, d, opts.ry || 0);
    root.add(m);
    if (opts.collide !== false) {
      colRot(x, z, w / 2, d / 2, y, y + h, opts.ry || 0);
      occluders.push(m);
    } else if (opts.bala) occluders.push(m);   // visível dentro de colisor alheio: a bala para nele (BUG-54)
    return m;
  }

  const SB = new StaticBatch({ name: 'favela' });
  /* Alvenaria estática: semântica de `addBox`, malha no lote. `aoBoxGeo` tem de ser
     chamado imediatamente antes de `aoMat` — o vao passa a UV por handoff de módulo. */
  const _mtx = new THREE.Matrix4(), _eul = new THREE.Euler();
  function addBoxSB(w, h, d, mat, x, y, z, opts = {}) {
    const geo = aoBoxGeo(w, h, d, { low: LOWQ, base: (onGround(y, h) && !opts.ry) ? undefined : BASE_FLOATING });
    if (opts.uv) geo.userData.texelEscalada = true;   // UV autorada: trava a 2ª escala do vao.js
    const m = aoMat(mat);
    if (opts.uv) opts.uv(geo, w, h, d);
    /* rz era ACEITO e IGNORADO (euler fixava 0): a rampa da travessia saiu horizontal
       flutuando a 2,7 m e o dono reportou a rota alta como inacessível — BUG-84. */
    _eul.set(opts.rx || 0, opts.ry || 0, opts.rz || 0, 'YXZ');
    _mtx.makeRotationFromEuler(_eul).setPosition(x, y + h / 2, z);
    SB.add(geo, _mtx, m, { cast: opts.cast !== false, receive: true });
    if (onGround(y, h) && opts.skirt !== false) SKIRT.add(x, y, z, w, d, opts.ry || 0);
    if (opts.collide !== false) colRot(x, z, w / 2, d / 2, y, y + h, opts.ry || 0);
  }
  /* ── PEÇA INSTANCIADA: StaticBatch assa a matriz nos vértices e cega o ORT1; InstBatch
     mantém matriz por cópia. Alvenaria mesclada segue cega ao ORT1 (limitação no relatório). */
  const IB = new InstBatch({ bucket: 0 });
  const _geoI = new Map();
  /* Geometria memoizada por (tamanho, material): o `aoBoxGeo`+`aoMat` escala a UV pelo
     tamanho de mundo E pela textura, então as duas coisas fazem parte da chave. */
  function geoInst(w, h, d, mat) {
    const k = `${w}|${h}|${d}|${mat.uuid}`;
    let e = _geoI.get(k);
    if (!e) { const g = aoBoxGeo(w, h, d, { low: LOWQ, base: BASE_FLOATING }); e = { g, m: aoMat(mat) }; _geoI.set(k, e); }
    return e;
  }
  function addBoxI(w, h, d, mat, x, y, z, opts = {}) {
    const e = geoInst(w, h, d, mat);
    _eul.set(opts.rx || 0, opts.ry || 0, opts.rz || 0, 'YXZ');
    _mtx.makeRotationFromEuler(_eul);
    if (opts.sx || opts.sz || opts.sy) _mtx.scale(new THREE.Vector3(opts.sx || 1, opts.sy || 1, opts.sz || 1));
    _mtx.setPosition(x, y + h / 2, z);
    IB.add(e.g, e.m, _mtx, null, { cast: opts.cast !== false });
    if (opts.collide) colRot(x, z, w / 2, d / 2, y, y + h, opts.ry || 0);
  }
  /* Placa inclinada (telhado, beiral, marquise): nunca tem colisor. UMA geometria de
     referência escalada por cópia — dezenas de telhados custam 1 draw call. */
  const PLACA_REF = [3.4, 0.1, 5.6];
  function addPlacaSB(w, h, d, mat, x, y, z, ry = 0, rz = 0, rx = 0) {
    const e = geoInst(PLACA_REF[0], PLACA_REF[1], PLACA_REF[2], mat);
    _eul.set(rx, ry, rz, 'YXZ');
    _mtx.makeRotationFromEuler(_eul);
    _mtx.scale(new THREE.Vector3(w / PLACA_REF[0], h / PLACA_REF[1], d / PLACA_REF[2]));
    _mtx.setPosition(x, y, z);
    IB.add(e.g, e.m, _mtx, null, { cast: true });
  }

  const addFloor = (w, d, x, z, mat, y = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; root.add(m); return m; };
  const col = (x0, x1, y0, y1, z0, z1) => colliders.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minY: y0, maxY: y1, minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });

  function paredeTex(pint, crua, seed) {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    x.fillStyle = pint; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 5; i++) {
      if (rnd() > crua) continue;
      const px = rnd() * S, py = rnd() * S, w = 40 + rnd() * 90, h = 30 + rnd() * 80;
      x.save(); x.beginPath();
      for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, r = 0.5 + rnd() * 0.6; const fx = px + Math.cos(a) * w * r, fy = py + Math.sin(a) * h * r; k ? x.lineTo(fx, fy) : x.moveTo(fx, fy); }
      x.closePath(); x.clip();
      x.fillStyle = '#8d8377'; x.fillRect(px - w, py - h, w * 2, h * 2);
      for (let r2 = -3; r2 < 4; r2++) for (let k = -2; k < 3; k++) {
        const bx = px + k * 60 + (r2 % 2 ? 30 : 0), by = py + r2 * 30, v = rnd();
        x.fillStyle = `rgb(${146 + v * 44 | 0},${84 + v * 32 | 0},${56 + v * 24 | 0})`; x.fillRect(bx, by, 54, 24);
        x.fillStyle = 'rgba(40,26,20,0.5)'; for (let h2 = 0; h2 < 3; h2++) x.fillRect(bx + 6 + h2 * 15, by + 6, 9, 12);
      }
      x.restore();
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return lam({ map: tex });
  }
  const PAREDES = [paredeTex('#c4a87a', 0.3, 301), paredeTex('#a89d8a', 0.4, 502),
    paredeTex('#8d6e5a', 0.5, 703), paredeTex('#b0a06a', 0.35, 904)];

  /* A grama some além de 42 m: medido, ela custa 4.142 triângulos por tufo e são ~1.700
     tufos — 7 de cada 8 triângulos do mapa. A 42 m, com a névoa do córrego, não se vê. */
  const PB = new PropBatch({ bucket: 24, cortes: { grama_corrego_01: 42, grama_corrego_02: 42 } });
  const GLB_ON = QP.get('glb') !== '0';
  function propComFallback(id, x, z, h, ry, fallback) {
    propEscala.push({ id, h });
    const proxy = fallback();
    if (!GLB_ON || !hasProp(id)) return proxy;
    const o = placeProp(id, { x, z, targetH: h, ry });
    if (!o) return proxy;
    proxy.visible = false; // collider/LOS continuam idênticos no A/B procedural.
    root.add(o);
    /* Bala bate na malha visível: o proxy fica só com o corpo (collider) e o GLB
       assume o occluder — proxy 0,2-0,3 m mais gordo que o GLB era o tiro-no-ar medido. */
    const pi = occluders.indexOf(proxy); if (pi >= 0) occluders.splice(pi, 1);
    o.traverse((m) => { if (m.isMesh && !(m.material && m.material.transparent && (m.material.opacity === undefined || m.material.opacity < 0.9))) occluders.push(m); });
    return proxy;
  }

  /* ===================== CÉU / LUZ ===================== */
  const { hemi, sun } = applyLook(scene, T, 'corrego', { nofog: QP.get('nofog') === '1' });
  aplicaSombraSol(sun);
  sun.shadow.camera.left = -HALF_X; sun.shadow.camera.right = HALF_X;
  sun.shadow.camera.top = HALF_Z; sun.shadow.camera.bottom = -HALF_Z;
  sun.shadow.camera.far = 180; sun.shadow.bias = -0.0006;

  /* CHÃO DAS MARGENS: o plano começa em |x| = 5, NÃO em 3 — [3, 5] é o topo da parede
     e as rampas; asfalto até x = 3 pairava sobre a rampa (MAP1: corpo em sólido). */
  addFloor(HALF_X - 5, HALF_Z * 2, -(5 + HALF_X) / 2, 0, TEX.asphalt || lam({ map: T.asphalt }), 0.01);
  addFloor(HALF_X - 5, HALF_Z * 2, (5 + HALF_X) / 2, 0, TEX.asphalt || lam({ map: T.asphalt }), 0.01);

  /* O CÓRREGO: canal com FUNDO ANDÁVEL (bloco "O CANAL TEM FUNDO") — o vão de 6 m é
     rota baixa de 80 m, com saída pelas rampas e pontas alagadas; as pontes passam por cima. */
  // Piso do canal: laje de concreto suja, é onde o corpo pousa.
  const matFundoCanal = lam({ map: TEX.concrete.map || T.concrete, color: 0x6f6f61, roughness: 1 });
  addFloor(CANAL_ABERTURA, HALF_Z * 2, 0, 0, matFundoCanal, CANAL_FUNDO);
  // Lodo escuro na calha central — foto_001: a água corre numa faixa estreita no meio.
  {
    const calha = addFloor(2.2, HALF_Z * 2 - 2, 0, 0, lam({ map: T.dirt, color: 0x3c4436, roughness: 1 }), CANAL_FUNDO + 0.02);
    calha.userData.nonSolidSurface = true;
  }
  // água viva (RC2, plans/23): shader de depth-fade + espuma + onda da water.js na
  // escala do canal (régua corrego-water); o albedo poluído segue como tMapa.
  const aguaCorrego = createWater(scene, T, 'corrego', {
    nivel: CANAL_AGUA, centro: [0, 0], tamanho: [CANAL_ABERTURA, HALF_Z * 2], segmentos: 6,   // célula de 1 m: Gerstner λ=3,3 m não precisa mais; 48 dava 61 mil tris num canal de 6×80
    raso: 0x73927a, fundo: 0x2e4238,   // paleta da lâmina B (0xa0b49a/poças), fundo mais escuro p/ o gradiente
    profEscala: 0.35, espumaFaixa: 0.30, espumaMiolo: 0.10,
    profFallback: 0.3, fluxo: [0, 0.06], ampEscala: 0.08,
    mapa: srcAgua, mapaEscala: [3, 13.3], mapaForca: 0.55,
    parent: root,
  });
  aguaCorrego.mesh.userData.nonSolidSurface = true;
  aguaCorrego.mesh.userData.corregoWaterSurface = 'base';

  // Segunda lâmina translúcida devolve o céu. Plano de addFloor não passa pelo vao,
  // então o `repeat` é calculado à mão (~130 px/m); tile diferente da base separa as fases.
  const reflexoAgua = lam({ map: mapaAgua(1.5, 20), color: 0x8fc4b4, transparent: true, opacity: .24, roughness: .06,
    metalness: .32, emissive: 0x14372f, emissiveIntensity: .24, depthWrite: false });
  const reflexo = addFloor(CANAL_ABERTURA - .35, HALF_Z * 2 - .6, 0, 0, reflexoAgua, CANAL_AGUA + 0.015);
  reflexo.userData.nonSolidSurface = true; reflexo.userData.corregoWaterSurface = 'reflection'; reflexo.renderOrder = 2;
  // Poças paradas encostadas no pé da parede: a lâmina não é uma faixa uniforme.
  const aguaRasa = lam({ map: mapaAgua(0.55, 20), color: 0x73927a, transparent: true, opacity: .78, roughness: .12, metalness: .18,
    emissive: 0x172d20, emissiveIntensity: .26, depthWrite: false });
  for (const x of [-2.2, 2.2]) {
    const m = addFloor(1.4, HALF_Z * 2 - 1, x, 0, aguaRasa, CANAL_FUNDO + 0.04);
    m.userData.nonSolidSurface = true; m.renderOrder = 2;
  }
  // Reflexos compridos quebram a faixa uniforme sem aumentar o custo de geometria.
  const brilho = lam({ map: mapaAgua(1, 6), color: 0xc2e0d5, emissive: 0x315d50, emissiveIntensity: .35,
    transparent: true, opacity: .28, roughness: .04, depthWrite: false });
  for (const [x,z,w,d,ry] of [[-1.6,-27,1.0,12,.035],[1.8,-12,.75,9,-.045],[-1.3,4,.9,13,.025],[1.65,22,.8,12,-.035]]) {
    const r = addBox(w, .012, d, brilho, x, CANAL_AGUA + 0.03, z, { collide: false, cast: false, skirt: false, ry });
    r.userData.nonSolidSurface = true; r.renderOrder = 3;
  }
  /* ── PAREDES DO CANAL: são SÓ elas o colisor do canal — o vão fica vazio. No topo
     não se colide (`_collide` exige pos.y + 0,3 < maxY). O laço pula os trechos de rampa. */
  const matParedeCanal = lam({ map: TEX.concrete.map || T.concrete, color: 0x8f8b80, roughness: 0.97 });
  for (const lado of [-1, 1]) {
    const cortes = RAMPAS.filter((r) => r.lado === lado)
      .map((r) => [Math.min(r.zAlto, r.zBaixo), Math.max(r.zAlto, r.zBaixo)])
      .sort((a, b) => a[0] - b[0]);
    let z0 = -HALF_Z;
    const trechos = [];
    for (const [a, b] of cortes) { if (a > z0) trechos.push([z0, a]); z0 = b; }
    if (z0 < HALF_Z) trechos.push([z0, HALF_Z]);
    for (const [a, b] of trechos) {
      const parede = addBox(RAMPA_X1 - RAMPA_X0, -CANAL_FUNDO, b - a, matParedeCanal,
        lado * (RAMPA_X0 + RAMPA_X1) / 2, CANAL_FUNDO, (a + b) / 2);
      parede.userData.corregoDepthWall = lado < 0 ? 'oeste' : 'leste';
    }
    /* Rampa de acesso: o comprimento da laje é a HIPOTENUSA, senão sobra degrau na
       ponta. Sem colisor — quem manda na altura aqui é `groundHeightAt`. */
    for (const r of RAMPAS.filter((x) => x.lado === lado)) {
      const L = Math.abs(r.zBaixo - r.zAlto), hip = Math.hypot(L, -CANAL_FUNDO);
      /* SINAL: dy/dz da rampa é FUNDO/Δz, logo θ = atan2(−FUNDO, Δz) — o sinal errado
         fazia a laje subir. Vai pelo lote: sem o vao a UV herdava o `repeat` do piso (texel-check). */
      addBoxSB(RAMPA_X1 - RAMPA_X0, 0.22, hip, matParedeCanal,
        lado * (RAMPA_X0 + RAMPA_X1) / 2, CANAL_FUNDO / 2 - 0.22, (r.zAlto + r.zBaixo) / 2,
        { collide: false, skirt: false, rx: Math.atan2(-CANAL_FUNDO, r.zBaixo - r.zAlto) });
      // Mureta baixa do lado do vão: a rampa é uma calçada, não um trampolim.
      addBox(0.22, 0.5, hip * 0.94, matReboco, lado * (RAMPA_X0 + 0.11), CANAL_FUNDO / 2 - 0.2, (r.zAlto + r.zBaixo) / 2,
        { collide: false, skirt: false });
      /* BUG-72: sem isto via-se o skybox por cima e por baixo da laje (40,3% dos raios).
         ARRIMO — a parede externa do corte é contínua — quem desce a rampa desce num
         corte no terreno, não num vão suspenso. É ela que fecha a linha de visão. */
      const arrimo = addBox(0.46, -CANAL_FUNDO, L, matParedeCanal,
        lado * (RAMPA_X1 - 0.23), CANAL_FUNDO, (r.zAlto + r.zBaixo) / 2);
      arrimo.userData.corregoRampaArrimo = true;
      /* Enchimento sob a laje (senão a rampa lê como prancha sobre um bolsão preto), no
         StaticBatch: 32 malhas soltas gastariam a folga do corrego-superficie. BUG-72. */
      const DEGRAUS = 8;
      for (let k = 0; k < DEGRAUS; k++) {
        const t0 = k / DEGRAUS, t1 = (k + 1) / DEGRAUS;
        const yTopo = CANAL_FUNDO * ((t0 + t1) / 2);
        const dz = Math.abs(r.zBaixo - r.zAlto) / DEGRAUS;
        addBoxSB(RAMPA_X1 - RAMPA_X0 - 0.46, yTopo - CANAL_FUNDO, dz + 0.02, matParedeCanal,
          lado * ((RAMPA_X0 + RAMPA_X1 - 0.46) / 2), CANAL_FUNDO,
          r.zAlto + (r.zBaixo - r.zAlto) * ((t0 + t1) / 2),
          { collide: false, skirt: false, cast: false });
      }
    }
  }
  for (const x of [CANAL_X0 - 0.18, CANAL_X1 + 0.18]) addBox(0.36, 0.08, HALF_Z * 2, matLimo, x, -0.04, 0, { collide: false, cast: false });
  /* Limo na linha d'água, 1,7 m abaixo do passeio — em foto_001 é a faixa escura que
     marca até onde o córrego sobe quando chove. */
  for (const x of [CANAL_X0 + 0.06, CANAL_X1 - 0.06]) addBox(0.12, 0.5, HALF_Z * 2 - 2, matLimo, x, CANAL_AGUA - 0.1, 0, { collide: false, cast: false, skirt: false, bala: true });
  // Espuma, sacolas e garrafas quebram a lâmina reta; tudo flutua sem colisão.
  const espuma = lam({ color: 0xf0ecd3, emissive: 0x4b4a35, emissiveIntensity: .28, transparent: true, opacity: 0.9, roughness: 0.72 });
  for (const [x, z, w, d, ry] of [[-1.2,-31,3.2,.82,.3],[1.35,-25,2.7,.7,-.4],[-.65,-16,3.5,.78,.15],[1.2,-9,2.9,.72,-.25],[-1.2,7,3.4,.76,.2],[1.05,15,3.2,.82,-.15],[-.8,28,3.1,.74,.35]])
    addBox(w, 0.018, d, espuma, x, CANAL_AGUA + 0.02, z, { collide: false, cast: false, skirt: false, ry });
  for (const [x,z,s] of [[-2.8,-19,.5],[2.7,-12,.42],[-2.9,12,.48],[2.85,24,.4]]) {
    const bolha = new THREE.Mesh(new THREE.CircleGeometry(s, 12), espuma);
    bolha.rotation.x = -Math.PI / 2; bolha.position.set(x, CANAL_AGUA + 0.06, z); root.add(bolha);
  }
  // sacola e garrafa boiando: o grão do engradado dá vinco de plástico amassado
  const lixoAgua = [0xc74c36, 0xe0d59a, 0x47709a, 0xddd7c9, 0x5b7546].map(color => lam({ map: T.crate, color, roughness: 0.82 }));
  for (const [i, x, z, ry] of [[0,-1.8,-27,.5],[1,1.6,-18,-.3],[2,-1.1,-9,.8],[3,1.8,5,-.7],[4,-1.5,13,.4],[0,1.2,26,-.5]])
    addBox(0.32, 0.045, 0.18, lixoAgua[i], x, CANAL_AGUA + 0.04, z, { collide: false, cast: false, skirt: false, ry });
  /* NÃO existe colisor enchendo o vão do córrego: o piso do canal ficava DENTRO dele
     ("quando se cai trava"). Quem segura o corpo são as paredes verticais — o vão é vazio. */
  // ALAGADO nas pontas (não tem colisor — anda por cima, só é visual de água rasa)
  // norte
  addFloor(CORREGO_W + 4, 6, 0, -HALF_Z + 3, TEX.agua || lam({ color: 0x2a3a1a }), 0.02);
  addFloor(CORREGO_W + 4, 6, 0, HALF_Z - 3, TEX.agua || lam({ color: 0x2a3a1a }), 0.02);
  // Trechos alagados sem colisor (o vão já exclui as 6 m de cada ponta).
  // Escadarias de contenção: descem da margem até a lâmina rasa nas duas pontas.
  for (const sz of [-1, 1]) for (let i = 0; i < 4; i++) {
    addBox(1.8, 0.04, 0.34, matConcretoFino, sz * (3.55 - i * 0.42), -i * 0.11, sz < 0 ? -36.2 : 36.2,
      { collide: false, skirt: false });
  }
  /* ASSOREAMENTO DAS PONTAS: o fundo sobe até o alagado nas duas pontas — são saídas
     do canal (sem parede invisível em |z| = 32), dentro do DEGRAU da grade do map-check. */
  const matAssoreado = lam({ map: T.dirt, color: 0x6b6350, roughness: 1 });
  for (const sz of [-1, 1]) {
    const L = 3.4, hip = Math.hypot(L, -CANAL_FUNDO + 0.05);
    addBoxSB(CANAL_ABERTURA, 0.24, hip, matAssoreado, 0, (CANAL_FUNDO + 0.05) / 2 - 0.24, sz * 33.4,
      { collide: false, skirt: false, rx: -sz * Math.atan2(0.05 - CANAL_FUNDO, L) });   // mesmo sinal da rampa
  }

  /* ═══════════ GRAMA_SPOTS — call-site do `grama_corrego.glb` (frente E): sem o prop
     no acervo nada é colocado e o corrego-contract AVISA (DORMENTE). Decoração: sem collider/occluder. */
  const GRAMA_SPOTS = [];
  for (const lado of [-1, 1]) {
    let i = 0;
    for (let z = -36; z <= 36; z += 5.2) {
      if ([-22, 0, 22].some((bz) => Math.abs(z - bz) < 2.4)) continue;   // vão das pontes livre
      GRAMA_SPOTS.push({ x: lado * (5.5 + (i % 3) * 0.35), z, ry: (i * 2.399) % 6.283 });
      i++;
    }
  }
  for (const [sx, sz] of [[-HALF_X + 1.2, -HALF_Z + 1.2], [HALF_X - 1.2, -HALF_Z + 1.2], [-HALF_X + 1.2, HALF_Z - 1.2], [HALF_X - 1.2, HALF_Z - 1.2]])
    GRAMA_SPOTS.push({ x: sx, z: sz, ry: 0.7 });
  const gramaServida = [];
  // BUG-72: o id pedido era `grama_corrego`; o acervo tem `_01` e `_02` — nunca entrava
  const GRAMA_IDS = ['grama_corrego_01', 'grama_corrego_02'];
  const plantar = (id, { x, z, y = 0, ry = 0, targetH = 0.4 }) => {
    const tufo = placeProp(id, { x, y, z, targetH, ry });
    if (!tufo) return null;
    tufo.userData.nonCollider = true;
    tufo.traverse((o) => { if (o.isMesh) o.userData.nonSolidSurface = true; });
    root.add(tufo);
    gramaServida.push(tufo);
    return tufo;
  };
  GRAMA_SPOTS.forEach((spot, i) => {
    // alterna os dois tufos: um só repetido 26 vezes lê como carimbo
    plantar(GRAMA_IDS[i % GRAMA_IDS.length], { x: spot.x, z: spot.z, ry: spot.ry, targetH: 0.38 + (i % 4) * 0.07 });
  });

  /* ===================== JACARÉ (decoração no córrego) ===================== */
  {
    const jx = 0.8, jz = -7;
    const gJacare = new THREE.Group();
    /* Focinho LONGO, BAIXO e AFUNILADO é o que identifica o jacaré (régua corrego-superficie:
       ≤ 12% de caixa). Couro em cor pura: textura tilada estoura o TEXEL3b — pele pede UV própria. */
    const matJ = lam({ color: 0x5d7040, roughness: .92 });
    const matBarriga = lam({ color: 0x939a6a, roughness: 1 });
    const matOlho = lam({ color: 0xe7c84b, emissive: 0x574200, emissiveIntensity: .35 });
    // escudo lateral: um tom acima do couro, para a fileira aparecer sem virar listra
    const matEscudo = lam({ color: 0x7f8f55, roughness: .85 });
    const corpo = new THREE.Mesh(new THREE.SphereGeometry(.58, 14, 8), matJ);
    corpo.scale.set(1.15,.48,2.25); corpo.position.z = -.25; gJacare.add(corpo);
    // crânio: esfera achatada, testa arredondada e mais estreita que o tronco
    const cab = new THREE.Mesh(new THREE.SphereGeometry(.47, 14, 9), matJ);
    cab.scale.set(.98,.40,1.02); cab.position.set(0,.05,1.16); gJacare.add(cab);
    /* Focinho: cilindro com raio da ponta menor que o da base; `rotation.x = +π/2`
       leva +Y para +Z, e o `scale.z` local vira o achatamento vertical da fuça. */
    const foc = new THREE.Mesh(new THREE.CylinderGeometry(.20,.34,1.30,12), matJ);
    foc.rotation.x = Math.PI / 2; foc.scale.set(1,1,.52); foc.position.set(0,.02,2.05); gJacare.add(foc);
    // mandíbula: mais estreita e mais baixa, e desce ABAIXO da linha do focinho —
    // é o degrau entre as duas que devolve "boca" no lugar de bloco único.
    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(.17,.29,1.16,10), matBarriga);
    jaw.rotation.x = Math.PI / 2; jaw.scale.set(.94,1,.30); jaw.position.set(0,-.15,1.98); gJacare.add(jaw);
    for (const ex of [-.075,.075]) {
      const nar = new THREE.Mesh(new THREE.SphereGeometry(.038,6,5), matJ);
      nar.scale.set(1,.6,1); nar.position.set(ex,.10,2.58); gJacare.add(nar);
    }
    /* Escudo lateral NA BORDA da silhueta do tronco (meia-largura .667) — única posição
       em que peça pequena aparece. Dente descartado: nascia escondido dentro da mandíbula. */
    for (const [sx, sz] of [[-1,-1.15],[1,-1.15],[-1,-.35],[1,-.35],[-1,.45],[1,.45]]) {
      const esc = new THREE.Mesh(new THREE.SphereGeometry(.10,7,5), matEscudo);
      esc.scale.set(.45,.42,1.05); esc.position.set(sx * .60, -.02, sz); gJacare.add(esc);
    }
    const cauda = new THREE.Mesh(new THREE.ConeGeometry(.42,2.45,10), matJ);
    cauda.rotation.x = -Math.PI / 2; cauda.position.set(.12,-.03,-2.35); gJacare.add(cauda);
    for (const [lx,lz,rz] of [[-.58,.45,-.45],[.58,.45,.45],[-.56,-.75,.5],[.56,-.75,-.5]]) {
      const pata = new THREE.Mesh(new THREE.CylinderGeometry(.09,.13,.72,7), matJ);
      pata.rotation.z = rz; pata.position.set(lx,-.2,lz); gJacare.add(pata);
    }
    for (const ex of [-.28,.28]) {
      const ol = new THREE.Mesh(new THREE.SphereGeometry(.09,8,6), matOlho); ol.position.set(ex,.28,1.45); gJacare.add(ol);
      const pup = new THREE.Mesh(new THREE.SphereGeometry(.035,6,4), matPupila); pup.position.set(ex,.31,1.52); gJacare.add(pup);
    }
    // crista dorsal irregular: escudo igual em fila lê como serra de brinquedo
    for (let i = 0; i < 8; i++) {
      const d = new THREE.Mesh(new THREE.ConeGeometry(.08,.2,5), matJ);
      const k = 1 - Math.abs(i - 3) * .11;
      d.scale.set(k, k, k); d.position.set(((i % 2) ? .035 : -.03), .35, -1.2 + i * .36); gJacare.add(d);
    }
    gJacare.scale.set(1.05,1.05,1.05);
    // O canal tem fundo agora: o jacaré deitou nele, meio submerso na lâmina rasa.
    gJacare.position.set(jx, CANAL_AGUA - .18, jz); gJacare.rotation.y = .22;
    gJacare.traverse((o) => { if (o.isMesh) o.userData.nonSolidSurface = true; });
    // Censo de fauna do corrego-contract-check: sem collider (nada passa por addBox)
    // e marcado como fauna — antes nenhuma régua olhava este bicho.
    gJacare.userData.fauna = 'jacare'; gJacare.userData.nonCollider = true;
    /* GLB do Mint no lugar do proxy (BUG-57). Focinho do GLB aponta −X e o yawFix do
       placeFauna o leva a +Z (ver ambientlife.js); sem template (node, ?glb=0) o proxy serve. */
    const jacareGlb = placeFauna('jacare', { x: jx, y: CANAL_FUNDO, z: jz, ry: .22 });
    root.add(gJacare);
    if (jacareGlb) {
      jacareGlb.userData.fauna = 'jacare'; jacareGlb.userData.nonCollider = true;
      root.add(jacareGlb);
      gJacare.visible = false; gJacare.userData.faunaProxy = 'jacare';
    }
  }

  /* ===================== CAPIVARA (na margem alagada sul) ===================== */
  {
    const cx = -5.2, cz = -38;
    const gCap = new THREE.Group();
    // Cor pura de propósito (mesmo motivo do jacaré): textura tilada estoura o TEXEL3b
    // num bicho; pelo pede textura com UV própria, que é asset real.
    const matC = lam({ color: 0x6a4a3a, roughness: 0.9 });
    // Barril afunilado contínuo (cilindro no eixo longitudinal); as peças se sobrepõem
    // de propósito na junta — a versão esfera+caixa foi reprovada no pixel.
    const corpo = new THREE.Mesh(new THREE.CylinderGeometry(.43,.48,1.25,16,2), matC);
    corpo.rotation.x = Math.PI / 2; corpo.position.set(0,-.01,-.16);
    corpo.userData.capivaraPart='rounded-body-core'; gCap.add(corpo);
    for(const z of [-.78,.46]) {
      const tampa=new THREE.Mesh(new THREE.SphereGeometry(.47,14,9),matC);
      tampa.scale.set(1,.91,.58); tampa.position.set(0,-.01,z);
      tampa.userData.capivaraPart='body-cap'; gCap.add(tampa);
    }
    const garupa = new THREE.Mesh(new THREE.SphereGeometry(.44,12,8),matC);
    garupa.scale.set(1.04,.96,.72); garupa.position.set(0,.08,-.72);
    garupa.userData.capivaraPart='raised-rump'; gCap.add(garupa);
    const cab = new THREE.Mesh(new THREE.SphereGeometry(.38,14,9), matC);
    cab.scale.set(1,.8,.92); cab.position.set(0,.06,.70);
    cab.userData.capivaraPart='blunt-head'; gCap.add(cab);
    const focinho = new THREE.Mesh(new THREE.SphereGeometry(.23,12,8), matC);
    focinho.scale.set(1,.72,.58); focinho.position.set(0,-.02,1.04);
    focinho.userData.capivaraPart='blunt-muzzle'; gCap.add(focinho);
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(.075,8,5), matFocinhoCap); nariz.position.set(0,-.01,1.18); gCap.add(nariz);
    for (const ex of [-.22,.22]) { const olho = new THREE.Mesh(new THREE.SphereGeometry(.048,7,5), matOlhoEscuro); olho.position.set(ex,.27,.78); olho.userData.capivaraPart='high-eyes'; gCap.add(olho); }
    for (const ex of [-0.21, 0.21]) { const orelha = new THREE.Mesh(new THREE.SphereGeometry(.075, 8, 6), matC); orelha.scale.set(1,.45,.72); orelha.position.set(ex,.34,.52); orelha.userData.capivaraPart='high-ears'; gCap.add(orelha); }
    // A tomada lateral olha ao longo de X: quatro Z distintos evitam que os pares
    // dianteiro/traseiro se fundam em apenas dois apoios no pixel.
    for (const [lx, lz] of [[-0.3, -0.30], [0.3, -1.05], [-0.3, 0.20], [0.3, 1.0]]) {
      const perna = new THREE.Mesh(new THREE.CylinderGeometry(.065,.085,.24,8), matC);
      perna.position.set(lx,-.43,lz); perna.userData.capivaraPart='short-leg'; gCap.add(perna);
      const pata = new THREE.Mesh(new THREE.SphereGeometry(.10,8,6), matC);
      pata.scale.set(.78,.42,.82); pata.position.set(lx,-.575,lz+.018);
      pata.userData.capivaraPart='rounded-foot'; gCap.add(pata);
    }
    const sombra = new THREE.Mesh(new THREE.CircleGeometry(1.0,20),lam({ color:0x15130f,transparent:true,opacity:.38,depthWrite:false }));
    sombra.rotation.x=-Math.PI/2; sombra.scale.set(.62,1.05,1); sombra.position.y=-.63;
    sombra.userData.capivaraPart='contact-shadow'; sombra.userData.nonSolidSurface=true; gCap.add(sombra);
    // 45% da escala reprovada: comprimento 3,94 → ~1,78 m. A posição deixa folga
    // real para o pneu em (-6,-36), sem tirar a capivara da margem oeste alagada.
    gCap.scale.set(.665, .665, .665);
    gCap.position.set(cx, .43, cz);
    // Três-quartos leve + passada escalonada: os quatro apoios aparecem na tomada
    // lateral, sem deslocar o animal da margem nem alongar as pernas.
    gCap.rotation.y = .35;
    gCap.userData.fauna = 'capivara';
    gCap.userData.nonCollider = true;
    gCap.traverse((o) => { if (o.isMesh) o.userData.nonSolidSurface = true; });
    /* GLB do Mint (ficha plans/21-FAUNA-CORREGO.md, revisão APROVADA com scale 1,0 —
       1,0 m comp × 0,58 alt). Pés no chão do alagado (groundHeightAt 0,05 em |z| ≥ 35),
       focinho +Z nativo com o mesmo ry = .35 do proxy. Fallback: proxy procedural. */
    const capivaraGlb = placeFauna('capivara', { x: cx, y: 0.05, z: cz, ry: .35 });
    root.add(gCap);
    if (capivaraGlb) {
      capivaraGlb.userData.fauna = 'capivara'; capivaraGlb.userData.nonCollider = true;
      root.add(capivaraGlb);
      gCap.visible = false; gCap.userData.faunaProxy = 'capivara';
    }
  }
  // Contexto material do trio: manilha e sacos no canto evitam a leitura de três
  // objetos soltos no meio de uma esplanada limpa.
  {
    const contexto = new THREE.Group(); contexto.position.set(-18.05,0,-3.05);
    contexto.userData.corregoRatContext='manilha-e-lixo';
    const concretoManilha=lam({color:0x77726a,roughness:1});
    const tubo=new THREE.Mesh(new THREE.TorusGeometry(.34,.075,7,14,Math.PI*1.55),concretoManilha);
    tubo.rotation.y=Math.PI/2; tubo.position.set(-.78,.34,.12); tubo.userData.nonSolidSurface=true; contexto.add(tubo);
    for(const [x,z,s,c] of [[.35,.28,.42,0x252925],[.72,-.12,.34,0x3d4435],[.18,-.42,.3,0x24211f]]) {
      const saco=new THREE.Mesh(new THREE.DodecahedronGeometry(s,1),lam({color:c,roughness:1}));
      saco.scale.set(.75,1,.62); saco.position.set(x,s*.62,z); saco.userData.nonSolidSurface=true; contexto.add(saco);
    }
    root.add(contexto);
  }
  /* ===================== PONTES DE MADEIRA =====================
     3 pontes cruzando o córrego. Malha, colisor e navegação leem PONTE_BASE/
     PONTE_PISO/PONTE_MEIA_L (regra PON1 do corrego-ponte-check): o tabuleiro
     desenhado, o chão que o pé pisa e a faixa por onde o corpo anda são a
     MESMA medida. Antes o pé pisava a 0,15 m numa madeira de topo 0,24 m e a
     faixa navegável morria 0,80 m antes da borda. */
  function ponte(z, largura = 3, comGuarda = false) {
    // Colisão contínua invisível mantém a rota justa sob as tábuas com lacunas; o tablado
    // é colisor de CORPO apenas — occluder são as tábuas (a bala enxerga as lacunas).
    const matMadeira = TEX.wall || lam({ color: 0x8a6a4a, roughness: 0.9 });
    const tablado = addBox(PONTE_MEIA_L * 2, PONTE_ESP, largura, new THREE.MeshBasicMaterial({visible:false}), 0, PONTE_BASE, z,{skirt:false,collide:false});
    colRot(0, z, PONTE_MEIA_L, largura / 2, PONTE_BASE, PONTE_PISO, 0);
    tablado.userData.bridgeReadable = `ponte-${z}`; tablado.userData.grounded = true;
    tablado.userData.corregoBridgeCollider=z===-22?'norte':`ponte-${z}`;
    let i=0;
    for(let bx=-PONTE_MEIA_L+.45;bx<=PONTE_MEIA_L-.45;bx+=.74,i++) {
      if(z===-22&&(i===4||i===11)) continue;
      /* O topo da tábua É o piso: a ondulação desce a partir dele, nunca
         sobe — senão a madeira atravessa a canela de quem anda em cima. */
      const y=PONTE_PISO-.16-(i%3)*.02, dz=((i%4)-1.5)*.065, d=largura-.16-(i%3)*.09;
      const board=addBox(.64,.16,d,matMadeira,bx,y,z+dz,{collide:false,skirt:false,ry:(i%2?1:-1)*.012});
      board.userData.corregoBridgeBoard=z===-22?'norte':`ponte-${z}`;
      occluders.push(board);
    }
    // Estaca e guarda-corpo são madeira bruta como o tablado; antes eram cor pura,
    // e `lam()` dentro do laço criava um material novo por peça (6 e 2 materiais).
    for (const x of [-PONTE_MEIA_L+.09,PONTE_MEIA_L-.09])
      addBox(.18,PONTE_PISO+.2,largura-.18,matMadeiraBruta,x,CANAL_FUNDO,z,{ collide:false,cast:false });
    /* Guarda-corpo: NA BORDA do tabuleiro (PON3). Antes ficava 0,15 m FORA
       dela (x=±6,15 num tablado que termina em ±6,00) — uma peça no ar, de
       onde não protegia a travessia, e 0,87 m de altura útil. */
    if (comGuarda) {
      for (const gx of [-PONTE_MEIA_L+.06, PONTE_MEIA_L-.06]) {
        addBox(0.08, 1.0, largura, matMadeiraBruta, gx, PONTE_PISO, z);
      }
    }
  }
  /* norte: larga, com guarda-corpo (rota principal); central: estreita, sem guarda
     (risco); sul: passagem coberta por uma palafita. */
  ponte(-22, 3.0, true);
  ponte(0, 1.8, false);
  ponte(22, 3.0, false);
  addBox(CORREGO_W + 2.8, 0.12, 3.8, TEX.zinco || lam({ color: 0x77746d }), 0, PONTE_PISO + 2.35, 22);
  for (const px of [-3.6, 3.6]) addBox(0.16, 2.35, 0.16, TEX.concrete, px, PONTE_PISO, 22);

  /* ═══════════════════ A FAVELA ═══════════════════════════════════════════════
     Planta nova medida contra `references/favela/fotos-reais/` (caso e números no relatório). Ângulos em TABELA, não sorteio: fileira gira pouco (AABB comeria o beco), anexo gira muito. */
  const GRAUS_FILEIRA = [4, 6, 8, 9, 11, 12, 13, 5, 7, 10, 14, 3];
  const GRAUS_ANEXO = [16, 18, 20, 22, 24, 26, 28, 17, 19, 21, 23, 25, 27, 15];
  const RAD = Math.PI / 180;
  let _nF = 0, _nA = 0;
  const angFileira = () => { const i = _nF++; return GRAUS_FILEIRA[i % GRAUS_FILEIRA.length] * (i % 2 ? -1 : 1) * RAD; };
  const angAnexo = () => { const i = _nA++; return GRAUS_ANEXO[i % GRAUS_ANEXO.length] * (i % 2 ? -1 : 1) * RAD; };

  const PISO = 2.8;          // laje a laje, medido na proporção de foto_001/foto_063
  let _casa = 0;
  /* Uma casa = embasamento de reboco + corpo de alvenaria + 4 pilares + faixa de laje
     por pavimento + cobertura + beiral. Cada uma dessas peças existe porque aparece na
     fotografia E porque produz aresta numa orientação diferente da caixa. */
  function casa(x, z, w, d, andares, opts = {}) {
    const i = _casa++;
    const ry = opts.ry !== undefined ? opts.ry : angFileira();
    const h = andares * PISO;
    const mur = MURO[(i * 5 + andares) % MURO.length];
    const cs = Math.cos(ry), sn = Math.sin(ry);
    // ponto no referencial da casa → mundo
    const px = (a, b) => x + a * cs + b * sn;
    const pz = (a, b) => z - a * sn + b * cs;

    // (1) EMBASAMENTO — a faixa de reboco cinza da base. É a assinatura de foto_001.
    addBoxSB(w + 0.16, 1.05, d + 0.16, opts.baseSuja ? matRebocoSujo : matReboco, x, 0, z, { ry, skirt: false });
    // (2) CORPO — alvenaria. O último pavimento fica em tijolo CRU (obra parada).
    addBoxSB(w, Math.max(0.9, h - 1.05) - (andares > 1 ? PISO : 0), d, mur, x, 1.05, z, { ry, skirt: false });
    if (andares > 1) addBoxSB(w - 0.06, PISO, d - 0.06, opts.cru === false ? mur : matTijoloCru, x, h - PISO, z, { ry, skirt: false });
    solids.push({ x0: x - w / 2 - 0.4, x1: x + w / 2 + 0.4, z0: z - d / 2 - 0.4, z1: z + d / 2 + 0.4 });

    // (3) PILARES de concreto aparente nos quatro cantos, saindo 7 cm da alvenaria.
    for (const a of [-w / 2 + 0.07, w / 2 - 0.07]) for (const b of [-d / 2 + 0.07, d / 2 - 0.07])
      addBoxI(0.28, h + 0.12, 0.28, matPilar, px(a, b), 0, pz(a, b), { ry });
    // (4) FAIXA DE LAJE por pavimento: 12 cm avançando, é a linha horizontal de sombra.
    for (let k = 1; k < andares; k++)
      addBoxSB(w + 0.24, 0.18, d + 0.24, matReboco, x, k * PISO - 0.09, z, { ry, collide: false, skirt: false });

    // (5) COBERTURA: telha duas águas com beiral largo (foto_012/063) ou laje plana
    //     com platibanda e ferro de espera (foto_001) — a alternância impede o pente.
    const beiral = 0.85 + (i % 3) * 0.18;
    if (i % 3 === 2) {
      // laje plana + platibanda: o topo fica utilizável e a silhueta fica reta
      addBoxSB(w + 0.3, 0.2, d + 0.3, matReboco, x, h, z, { ry, collide: false, skirt: false });
      for (const [a, b, ww, dd] of [[0, -d / 2, w + 0.3, 0.16], [0, d / 2, w + 0.3, 0.16], [-w / 2, 0, 0.16, d + 0.3], [w / 2, 0, 0.16, d + 0.3]])
        addBoxI(ww, 0.42, dd, matRebocoSujo, px(a, b), h + 0.2, pz(a, b), { ry });
      // ferro de espera: a obra "vai continuar". Está em quase toda foto.
      for (let k = 0; k < 5; k++) {
        const a = -w / 2 + 0.4 + k * (w - 0.8) / 4, b = (k % 2 ? -1 : 1) * (d / 2 - 0.35);
        addBoxI(0.05, 0.62 + (k % 3) * 0.16, 0.05, matVerga, px(a, b), h + 0.2, pz(a, b), { ry: ry + k * 0.2, cast: false });
      }
    } else {
      // duas águas em telha ondulada, com o beiral avançando sobre o beco
      const incl = 0.19 + (i % 4) * 0.035;
      for (const lado of [-1, 1])
        addPlacaSB(w * 0.58 + beiral, 0.1, d + beiral * 1.4, TEX.zinco,
          px(lado * w * 0.25, 0), h + 0.3, pz(lado * w * 0.25, 0), ry, lado * incl);
      // cumeeira: a peça que fecha as duas águas e cria a terceira orientação
      addPlacaSB(0.34, 0.12, d + beiral * 1.4, matRebocoSujo, x, h + 0.55, z, ry, 0);
    }

    // (6) CAIXA D'ÁGUA sobre cavalete — azul de polietileno, foto_040.
    if (i % 3 !== 1) {
      const a = w / 4, b = -d / 4;
      for (const [ca, cb] of [[a - 0.5, b - 0.5], [a + 0.5, b - 0.5], [a - 0.5, b + 0.5], [a + 0.5, b + 0.5]])
        addBoxI(0.1, 0.55, 0.1, matRipa, px(ca, cb), h + 0.4, pz(ca, cb), { ry, cast: false });
      addBoxI(1.35, 1.3, 1.35, matCaixaAgua, px(a, b), h + 0.95, pz(a, b), { ry: ry + 0.25 });
    }
    // (7) ANTENA PARABÓLICA na quina da laje
    if (i % 4 === 0) {
      const a = -w / 3, b = d / 3;
      const dish = new THREE.Mesh(new THREE.SphereGeometry(0.44, 8, 4, 0, Math.PI), matParabolica);
      dish.position.set(px(a, b), h + 1.0, pz(a, b)); dish.rotation.set(-Math.PI / 3, ry, 0);
      root.add(dish);
      addBoxI(0.05, 0.55, 0.05, matVerga, px(a, b), h + 0.45, pz(a, b), { ry, cast: false });
    }
    // (8) JANELA E PORTA: vãos escuros recuados dão escala à parede. PORTA no térreo
    //     de 2,10 m com base no piso (BUG-55; régua ESC1/ESC2 do escala-favela-check).
    addBoxSB(1.0, 2.10, 0.1, matVao, px(0.6, d / 2 + 0.10), 0.02, pz(0.6, d / 2 + 0.10), { ry, collide: false, skirt: false, cast: false });
    for (let k = 1; k < andares; k++) {
      const yv = k * PISO + 1.15;
      for (const s of [-1, 1]) {
        addBoxSB(0.1, 1.0, 1.0, matVao, px(s * (w / 2 + 0.02), (k % 2 ? 0.9 : -0.9)), yv, pz(s * (w / 2 + 0.02), (k % 2 ? 0.9 : -0.9)), { ry, collide: false, skirt: false, cast: false });
        addBoxI(0.14, 0.12, 1.2, matConcretoFino, px(s * (w / 2 + 0.04), (k % 2 ? 0.9 : -0.9)), yv + 1.0, pz(s * (w / 2 + 0.04), (k % 2 ? 0.9 : -0.9)), { ry, cast: false });
      }
      addBoxSB(1.0, 1.0, 0.1, matVao, px(0.6, d / 2 + 0.02), yv, pz(0.6, d / 2 + 0.02), { ry, collide: false, skirt: false, cast: false });
    }
    return { ry, h };
  }

  /* PUXADINHO — anexo torto de verdade (ângulo grande da tabela): dois telhados quase
     encostados em ângulos diferentes rendem junção onde uma caixa dá uma aresta. */
  function puxadinho(x, z, w, d, h, opts = {}) {
    const ry = opts.ry !== undefined ? opts.ry : angAnexo();
    /* Alvenaria por padrão, chapa 1 em 4: nas 18 fotos a tábua só aparece em remendo
       e barraco isolado (foto_029, foto_012) — nunca como material dominante de fileira. */
    const _sorte = Math.abs(Math.round(x * 3 + z * 7));
    /* E a madeira SAIU do corpo do barraco: nas fotos o barraco leve é de chapa
       ondulada (foto_029, foto_012); madeira fica só nas ripas de remendo, logo abaixo. */
    const mat = opts.mat || (_sorte % 4 === 0 ? TEX.zinco : MURO[_sorte % MURO.length]);
    addBoxSB(w, h, d, mat, x, opts.y || 0, z, { ry, skirt: opts.y ? false : undefined });
    addPlacaSB(w + 0.7, 0.09, d + 0.6, TEX.zinco, x, (opts.y || 0) + h + 0.16, z, ry + 0.12, 0.16 + (Math.abs(Math.round(x)) % 3) * 0.05);
    if (!opts.semTapume)
      for (let k = -1; k <= 1; k++)
        addBoxI(0.09, h * 0.85, d * 0.8, matMadeiraBruta, x + k * 0.5, opts.y || 0, z + d * 0.5,
          { ry: ry + k * 0.09, cast: false });   // pe no chao (BUG-85: aresta no ar)
    if (!opts.semSolido) solids.push({ x0: x - w / 2 - 0.3, x1: x + w / 2 + 0.3, z0: z - d / 2 - 0.3, z1: z + d / 2 + 0.3 });
  }

  /* ─── FILEIRAS: centros em z DERIVADOS dos becos transversais — o vão livre do beco
     é entrada da conta (caixa girada ocupa mais que a profundidade; sem isto o CTF2 foi a 0 rotas). */
  const BECOS_Z = [-21.0, -8.7, 11.1, 24.3];
  const SPAWN_Z = [-25, -5, 15, 35];   // usado pelo largo do spawn e pela fileira C
  const MEIO_BECO = 1.3;                       // metade do vão LIVRE do beco transversal
  function centrosFileira(meiaProf, dz) {
    const faixas = [];
    let a = -HALF_Z + 2.5;
    for (const b of BECOS_Z) { faixas.push([a, b + dz - MEIO_BECO - meiaProf]); a = b + dz + MEIO_BECO + meiaProf; }
    faixas.push([a, HALF_Z - 2.5]);
    const out = [];
    for (const [z0, z1] of faixas) {
      const L = z1 - z0;
      if (L < 2 * meiaProf) continue;
      const n = Math.max(1, Math.round(L / (2 * meiaProf + 0.25)));
      for (let i = 0; i < n; i++) out.push(z0 + meiaProf + (L - 2 * meiaProf) * (n === 1 ? 0.5 : i / (n - 1)));
    }
    return out;
  }
  /* meia-profundidade JÁ COM O GIRO: az = (w/2)·|sen ry| + (d/2)·|cos ry|, no pior
     ângulo da tabela de fileira (14°). A é mais funda que B de propósito — as duas
     fileiras não podem cair no mesmo passo, senão o beco 1 lê como corredor de hotel. */
  const MEIA_A = 3.15, MEIA_B = 2.80;
  for (const lado of [-1, 1]) {
    // deslocamento de z por margem: as duas fileiras não podem ser espelho uma da outra
    const dz = lado > 0 ? 0 : 3.7;
    const FILEIRA_A = centrosFileira(MEIA_A, dz), FILEIRA_B = centrosFileira(MEIA_B, dz);
    for (let i = 0; i < FILEIRA_A.length; i++) {
      const z = FILEIRA_A[i];
      if (Math.abs(z) > HALF_Z - 3) continue;
      const w = 4.0 + (i % 3) * 0.4, d = 4.4 + (i % 3) * 0.4;
      const andares = i % 4 === 1 ? 2 : (i % 5 === 0 ? 3 : 2) + (i % 7 === 3 ? 1 : 0);
      casa(lado * 9.75, z, w, d, Math.min(3, andares), { baseSuja: true });
    }
    for (let i = 0; i < FILEIRA_B.length; i++) {
      const z = FILEIRA_B[i];
      if (Math.abs(z) > HALF_Z - 3) continue;
      /* LARGO DO SPAWN: onde a fileira B cruza um spawn ela NÃO é construída — o MAP2B
         cobra ≥ 40 m² de área andável contígua num disco de 5 m; rua de 3,1 m dá ~31 (medido). */
      if (SPAWN_Z.some((s) => Math.abs(z - s) < 4.2)) continue;
      const w = 3.0 + (i % 3) * 0.3, d = 4.0 + (i % 3) * 0.4;
      /* A FILEIRA DE DENTRO É A ALTA (foto_001/024: o alto fica longe da cheia) e fecha
         o ALT1 (h90 ≥ 9 m) sem inflar pé-direito: 3-4 lajes de 2,8 m = 8,4-11,2 m. */
      const andares = i % 3 === 0 ? 4 : 3;
      const c = casa(lado * 16.95, z, w, d, andares);
      /* SACADA sobre o BECO 1 — volume do 2º pavimento avançando 1,2 m no vão. É o
         que a foto_063 mostra e o que a caixa isolada nunca dá: um plano PASSANDO
         POR CIMA do corredor por onde se anda. Fica a 3,9 m, acima da cabeça. */
      if (i % 2 === 0) {
        addBoxSB(1.3, 2.1, d * 0.7, MURO[(i + 3) % MURO.length], lado * (16.95 - (w / 2 + 0.6)), PISO + 0.4, z + 0.4,
          { ry: c.ry, collide: false, skirt: false });
        addPlacaSB(1.9, 0.09, d * 0.8, TEX.zinco, lado * (16.95 - (w / 2 + 0.9)), PISO + 2.6, z + 0.4, c.ry, lado * 0.2);
      }
      /* MARQUISE SOBRE A RUA: recorta os 80 m de corredor SEM tocar o chão — recorte
         que avança na rua estrangula a passagem e derruba o CTF2 (medido na tentativa anterior). */
      if (i % 3 === 1) {
        addPlacaSB(1.9, 0.16, d * 0.9, matRebocoSujo, lado * 20.0, 3.3, z + 0.6, c.ry, lado * 0.06);
        for (const k of [-1, 1])
          addBoxI(0.12, 3.3, 0.12, matConcretoFino, lado * 20.7, 0, z + 0.6 + k * d * 0.35, { ry: c.ry, cast: false });
      }
    }
    /* ─── FILEIRA C · barracos encostados no muro externo: o spawn não fica de costas
       para 80 m de muro liso. Vãos de z respeitam os pontos de spawn (MAP2B: folga e área). */
    for (const z0 of [-37, -32, -20, -15, -10, 0, 5, 10, 21, 26, 31]) {
      const z = z0 + dz * 0.5;
      // a folga é medida no z FINAL, não no de partida — foi assim que um barraco
      // encostou no spawn oeste e o MAP2B foi a 0,75 m de folga (medido).
      if ([-25, -5, 15, 35].some((s) => Math.abs(z - s) < 3.6)) continue;
      /* ry pequeno de propósito: barraco encostado em muro nasce alinhado COM ele; giro
         grande atravessaria o muro e invadiria a rua. Pé-direito 2,40–2,78 m (BUG-55, ESC3). */
      puxadinho(lado * 23.05, z, 1.0, 2.6 + (Math.abs(z0) % 3) * 0.4, 2.4 + (Math.abs(z0) % 4) * 0.13, { semTapume: true, ry: angAnexo() * 0.28 });
    }
    /* ─── BECOS TRANSVERSAIS com PÓRTICO (laje ligando as casas, 2,4 m livres): passagem
       coberta — o que mais aparece nas fotos de beco e mais rende profundidade. */
    for (const z of BECOS_Z) {
      const zz = z + dz;
      addPlacaSB(9.0, 0.22, 2.0, matRebocoSujo, lado * 13.4, 3.9, zz, lado * 0.05, 0.02);
      for (const bx of [12.6, 14.2]) addBoxI(0.24, 3.9, 0.24, matPilar, lado * bx, 0, zz - 0.9, { ry: angAnexo() * 0.2 });
      // Telha solta cobrindo o resto do beco, mais baixa e noutro ângulo
      addPlacaSB(3.2, 0.08, 2.6, TEX.zinco, lado * 10.2, 3.35, zz + 1.2, lado * 0.09, 0.13);
    }
  }

  // pontas inferiores das escoras diagonais — a regua ROTA7/VIGA le e prova o pe no chao
  const vigasDiagonais = [];
  /* ─── PALAFITAS SOBRE O CANAL (foto_001): centro em |x| ≈ 5,4 para a casa AVANÇAR
     sobre a calha e a escora cair sobre a água; o passeio da beira passa por baixo, entre as estacas. */
  /* h = corpo + pilotis: corpo (h−0,4) fica na faixa 2,40–2,80 m de pé-direito (BUG-55,
     régua ESC4 — os 3,2 m de corpo liam como sobrado, não palafita). */
  for (const [x, z, w, d, h] of [
    [-5.4, -27, 4.4, 4.2, 2.8], [5.5, -19, 4.6, 4.4, 3.1],
    [-5.6, 18, 4.5, 4.0, 2.8], [5.3, 24, 4.3, 4.6, 3.2],
    [-5.2, 4.5, 4.4, 4.2, 3.0], [5.45, -34, 4.2, 4.0, 2.8],
  ]) {
    const ry = angAnexo(), baseY = 2.2;
    for (const px2 of [-w * .40, w * .40]) for (const pz2 of [-d * .40, d * .40])
      addBoxI(.18, baseY, .18, matPilar, x + px2, 0, z + pz2, { ry, collide: true });
    addBoxSB(w, h - 0.4, d, MURO[Math.abs(Math.round(x + z)) % MURO.length], x, baseY, z, { skirt: false, ry });
    for (const lado of [-1, 1])
      addPlacaSB(w * 0.6 + 0.7, 0.09, d + 0.8, TEX.zinco, x + lado * w * 0.25, baseY + h - 0.1, z, ry, lado * 0.21);
    /* Mao-francesa COM PE: a escora desce da face ate o leito do canal (BUG-85:
       "arestas que deviam ligar ao chao" — a versao addPlacaSB pendia no ar). */
    for (let k = -1; k <= 1; k++) {
      const zk = z + k * (d / 3), az = Math.abs(zk);
      const xTopo = x - Math.sign(x) * (w / 2 - 0.1), yTopo = baseY + 0.3;
      const xPe = x - Math.sign(x) * (w / 2 + 1.15);
      const yPe = az >= 35 ? 0.05 : az > 32 ? CANAL_FUNDO * (1 - (az - 32) / 3) + 0.05 * ((az - 32) / 3) : CANAL_FUNDO;
      const hyp = Math.hypot(xTopo - xPe, yTopo - yPe);
      addBoxSB(hyp, 0.14, 0.14, matRipa, (xTopo + xPe) / 2, (yTopo + yPe) / 2 - 0.07, zk,
        { collide: false, skirt: false, cast: false, rz: Math.atan2(yTopo - yPe, xTopo - xPe) });
      vigasDiagonais.push({ x: xPe, y: yPe, z: zk });
    }
    // Tapume de compensado remendando a fachada que dá para a água
    for (let k = -1; k <= 1; k++)
      addBoxI(0.09, 1.3 + (k & 1) * 0.4, d * 0.62, TEX.wall, x - Math.sign(x) * (w / 2 + 0.06), baseY + 0.4, z + k * 1.2,
        { ry: ry + k * 0.05 });
  }


  /* ─── ENTULHO: o fundo do canal novo somava ~430 m² de chão sem cover (MAP5 a 10,6 m
     de espaçamento, teto 7). Colisor com ≥ 0,60 m úteis conta como prop e é cover de agachado. */
  /* REPEAT CALCULADO, não herdado: cilindros não passam pelo vao, então repeat =
     ALVO_PXM (128) × medida ÷ 512 (as três texturas do mapa são 512²) — senão estouram o TEXEL3b. */
  const repetir = (tex, u, v) => { if (!tex) return null; const t = tex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(u, v); return t; };
  const matManilha = lam({ map: repetir(TEX.concrete.map, 0.87, 0.38) || T.concrete, color: 0x8a867c, roughness: 0.98 });
  const matTambor = lam({ map: repetir(T.metal, 0.47, 0.22) || T.metal, color: 0x7a5a3c, metalness: 0.3, roughness: 0.85 });
  const matEntulho = lam({ map: TEX.concrete.map || T.concrete, color: 0x9a8f7e, roughness: 1 });
  const geoManilha = new THREE.CylinderGeometry(0.55, 0.55, 1.5, 12, 1, true);
  const geoTambor = new THREE.CylinderGeometry(0.3, 0.3, 0.88, 10);
  function pecaSB(geo, mat, x, y, z, ry, rx = 0) {
    _eul.set(rx, ry, 0, 'YXZ');
    _mtx.makeRotationFromEuler(_eul).setPosition(x, y, z);
    SB.add(geo, _mtx, mat, { cast: true, receive: true });
  }
  /* Manilha DEITADA: cilindro tombado, que é como ela sempre está. `rotation.x = π/2`
     põe o eixo na horizontal; o colisor é a AABB dela (1,5 × 1,1), altura útil 1,1 m. */
  function manilha(x, z, ry, base) {
    pecaSB(geoManilha, matManilha, x, base + 0.55, z, ry, Math.PI / 2);
    colRot(x, z, 0.75, 0.55, base, base + 1.1, ry);
  }
  function tambor(x, z, base) { pecaSB(geoTambor, matTambor, x, base + 0.44, z, 0); colRot(x, z, 0.3, 0.3, base, base + 0.88, 0); }
  // pilha de tijolo: 3 fiadas desencontradas — três orientações, não uma caixa
  function pilhaTijolo(x, z, ry, base) {
    for (let k = 0; k < 3; k++)
      addBoxI(1.1 - k * 0.14, 0.3, 0.8 - k * 0.1, matTijoloCru, x + k * 0.06, base + k * 0.3, z - k * 0.05, { ry: ry + k * 0.14 });
    colRot(x, z, 0.62, 0.46, base, base + 0.9, ry);
  }
  function entulho(x, z, ry, base, h, dx = 0.5) {
    addBoxI(1.5, h, 1.2, matEntulho, x, base, z, { ry, collide: true });
    // caco de cima é VISUAL: no leito ele pende pro lado da PAREDE (dx = sinal de x),
    // senão invade a lane dos bots que o colisor de baixo acabou de desocupar.
    addBoxI(0.7, 0.5, 0.9, matEntulho, x + dx, base + h, z - 0.3, { ry: ry + 0.5 });
  }
  /* NO FUNDO DO CANAL, encostado E ALINHADO à parede: peça girada furava a lane de
     nav em x=±1,4 e atolava bot (BUG-84). Centro 2,35 preserva o cover do MAP5. */
  for (let k = 0; k < 22; k++) {
    const z = -35 + k * 3.3, lado = k % 2 ? 1 : -1, x = lado * 2.35;
    const base = Math.abs(z) > 32 ? CANAL_FUNDO + (Math.abs(z) - 32) / 3 * 1.8 : CANAL_FUNDO;
    if (Math.abs(z) > 33.5) continue;
    const jit = ((k * 37) % 7 - 3) * 0.045;   // ±0,13 rad: vida sem virar diagonal
    if (k % 4 === 0) manilha(x, z, Math.PI / 2 + jit, base);
    else if (k % 4 === 1) entulho(x, z, Math.PI / 2 + jit, base, 0.95 + (k % 3) * 0.2, lado * 0.35);
    else if (k % 4 === 2) pilhaTijolo(x, z, jit, base);
    else tambor(x, z, base);
    tacticalCover.push({ lane: 'baixa', x, z, y: base, h: k % 4 === 0 ? 1.1 : (k % 4 === 1 ? 0.95 + (k % 3) * 0.2 : k % 4 === 2 ? 0.9 : 0.88) });
  }
  /* Pilares das três pontes descendo até o fundo — em foto_001 a passarela se apoia
     no leito. Cover no meio do canal e a coisa que dá ESCALA à profundidade nova. */
  for (const bz of [-22, 0, 22]) for (const px of [-1.5, 1.5])
    addBoxSB(0.5, PONTE_BASE - CANAL_FUNDO + 0.1, 0.5, matParedeCanal, px, CANAL_FUNDO, bz, { skirt: false });
  /* NOS BECOS E NO PASSEIO DA BEIRA. Encostado nas paredes; o vão livre do beco
     (1,9 m) não pode cair abaixo do corpo + folga. */
  for (const lado of [-1, 1]) {
    for (let k = 0; k < 13; k++) {
      const z = -34 + k * 5.7 + (lado > 0 ? 0 : 2.4);
      if (Math.abs(z) > 36) continue;
      const eixo = k % 3 === 0 ? 6.05 : (k % 3 === 1 ? 13.65 : 21.0);
      const x = lado * (eixo + (k % 2 ? 0.55 : -0.55));
      if (SPAWN_Z.some((s) => Math.abs(z - s) < 2.6 && eixo > 20)) continue;
      /* o entulho do passeio leste em (6.6,-16.9) fechava o corredor entre o sobrado
         S1 e a beira — era o unico elo da rampa leste da travessia com a margem
         (MC3, 36 ilhados). O S1 e o cover daquele trecho agora. */
      if (lado > 0 && k === 3) continue;
      if (k % 5 === 0) tambor(x, z, 0);
      else if (k % 5 === 1) pilhaTijolo(x, z, angAnexo(), 0);
      else if (k % 5 === 2) manilha(x, z, angAnexo(), 0);
      else if (k % 5 === 3) entulho(x, z, angAnexo(), 0, 0.85);
      else addBoxI(0.7, 0.95, 0.7, matEntulho, x, 0, z, { ry: angAnexo(), collide: true });   // saco de cimento/caixa
    }
  }

  /* ─── POSTE E EMARANHADO DE FIOS: está nas 18 fotos e atravessa o quadro em ângulos
     que nenhuma parede tem — poste com braço, prumada de canos e feixe de gatos. */
  const fio = lam({ color: 0x1d1b19, roughness: 0.72 });
  const POSTES = [[-6.6, -31], [7.1, -12], [-7.2, 6], [6.8, 29], [-13.3, -24], [13.3, -3], [-13.3, 16], [13.3, 30], [-20.6, -34], [20.6, -18], [-20.6, 12], [20.6, 22]];
  for (let i = 0; i < POSTES.length; i++) {
    const [x, z] = POSTES[i];
    const ry = angAnexo();
    // 9,4 m é a altura de poste de distribuição de verdade; com 8,2 m ele sumia atrás
    // da fileira de 4 lajes e o emaranhado de fios deixava de cruzar o quadro.
    addBoxSB(0.26, 9.4, 0.26, matPilar, x, 0, z, { ry: ry * 0.4, skirt: false });
    addBoxI(1.9, 0.14, 0.14, matConcretoFino, x, 8.7, z, { ry, cast: false });
    addBoxI(1.4, 0.12, 0.12, matConcretoFino, x, 8.0, z, { ry: ry * 0.5 + 0.5, cast: false });
    // prumada de canos brancos descendo o poste (foto_040)
    for (const k of [-1, 1]) addBoxI(0.07, 5.4, 0.07, matCano, x + k * 0.17, 0.6, z + 0.16, { cast: false });
    // caixa de energia
    addBoxI(0.42, 0.6, 0.3, matEletro, x + 0.2, 3.1, z - 0.2, { ry });
  }
  /* Gatos: cada fio liga dois postes quaisquer, em alturas e ângulos diferentes.
     Deliberadamente NÃO paralelos — feixe paralelo lê como pauta de caderno. */
  for (let i = 0; i < POSTES.length; i++) for (const j of [(i + 1) % POSTES.length, (i + 5) % POSTES.length]) {
    const a = POSTES[i], b = POSTES[j];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L > 34) continue;
    const ry = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const cable = addBox(0.03, 0.03, L, fio, (a[0] + b[0]) / 2, 6.4 + (i % 4) * 0.42, (a[1] + b[1]) / 2,
      { collide: false, cast: false, skirt: false, ry });
    cable.rotation.z = ((i % 3) - 1) * 0.012;
  }
  // Varal atravessado no beco, com roupa — foto_012. Plano pequeno e colorido no meio do vão.
  // cor pura: 2 cm de espessura com textura é o pior caso do texel-check (ver matCano)
  const matRoupa = [0xd8d2c4, 0x8fa9c8, 0xc06a6a, 0xd8c46a, 0x7f9e78, 0xc9a2c2].map((color) => lam({ color, roughness: 1 }));
  for (const lado of [-1, 1]) for (const [z, xv] of [[-18.4, 13.65], [-3.2, 13.65], [16.8, 13.65], [28.4, 13.65], [-29.0, 6.0], [9.6, 6.0]]) {
    addBox(0.02, 0.02, 4.2, matCabo, lado * xv, 3.2, z, { collide: false, cast: false, skirt: false });
    for (let k = 0; k < 6; k++)
      addBoxI(0.02, 0.62 + (k % 3) * 0.14, 0.44, matRoupa[(k + Math.abs(z | 0)) % matRoupa.length],
        lado * xv, 2.5 - (k % 3) * 0.1, z - 1.8 + k * 0.66, { ry: (k - 2.5) * 0.05 + angAnexo() * 0.12, cast: false });
  }

  /* ===================== COVER NAS MARGENS =====================
     No passeio da beira (|x| ≈ 5,9) e nos becos, não na beirada da queda do canal; um material com mapa por família. */
  for (const [i, x, z] of [[0, 5.9, -15], [1, -5.9, 15]]) {
    addBox(2.0, 0.8, 0.8, matSofa[i], x, 0, z, { ry: angAnexo() * 0.4 });
    tacticalCover.push({ lane: 'margem', x, z, y: 0, h: 0.8 });
  }
  addBox(1.5, 1.8, 1.5, matEletro, 5.9, 0, 10);   // geladeira encostada na parede do canal
  addBox(1.5, 1.8, 1.5, matEletro, -5.9, 0, -10);
  tacticalCover.push({ lane: 'margem', x: 5.9, z: 10, y: 0, h: 1.8 }, { lane: 'margem', x: -5.9, z: -10, y: 0, h: 1.8 });
  for (const [x, z] of [[13.65, -5], [-13.65, 5]]) { addBox(1.4, 1.0, 1.4, matPneu, x, 0, z); } // pneus no beco
  // barraca de camelô, agora no cruzamento do beco transversal
  addBox(1.6, 2.0, 1.6, PAREDES[2], 13.65, 0, -2, { ry: angAnexo() });
  solids.push({ x0: 12.7, x1: 14.6, z0: -3.1, z1: -0.9 });
  addBox(1.6, 2.0, 1.6, PAREDES[0], -13.65, 0, 2, { ry: angAnexo() });
  solids.push({ x0: -14.6, x1: -12.7, z0: 0.9, z1: 3.1 });
  /* Botijão e caixa d'água avulsos, do kit `references/favela/` — vocabulário que
     nenhum mapa consumia. Ficam no chão do beco e na beira, que é onde aparecem nas
     fotos (foto_012, foto_029). */
  for (const [x, z, h] of [[13.65, -25.4, 0.75], [-13.65, 21.6, 0.75], [6.1, 12.4, 0.75], [-6.1, -8.6, 0.75]])
    propComFallback('botijao_gas', x, z, h, angAnexo(), () => addBox(0.42, h, 0.42, matEletro, x, 0, z));
  for (const [x, z] of [[13.65, 8.2], [-13.65, -12.8]])
    propComFallback('caixa_dagua', x, z, 1.25, angAnexo(), () => addBox(1.1, 1.25, 1.1, matCaixaAgua, x, 0, z));
  /* CARRO POPULAR ENCOSTADO NA RUA (foto_024/055): cover de agachado que recorta os
     80 m de rua reta; três modelos para a fila não ler como cópia (PropBatch). */
  /* Ficam DENTRO do largo (|x| ≈ 17,8), não na pista de 3,1 m: um carro de 1,7 m numa
     rua de 3,1 m deixa 1,0 m de vão e foi assim que a primeira tentativa cortou rota.
     E ficam a ≥ 5,5 m do ponto de spawn, fora do disco que o MAP2B mede. */
  for (const [id, x, z, ry] of [
    ['uno_mille', 17.8, -30.6, 0.55], ['fusca', 17.8, -10.6, -0.5], ['fiat_uno', 17.8, 20.6, 0.45],
    /* x=-19,6 e PARALELO (ry = pi±0,1): em -20,6/girado o colisor cortava a lane da
       rua e o CTF2 caia a 1 rota — numeros na entrada BUG-85 do KNOWN-BUGS.md */
    ['fusca', -19.6, 25.6, 3.04], ['uno_mille', -19.6, 2.5, 3.24], ['kombi', -19.6, -14.4, 3.05],
  ]) {
    const h = id === 'kombi' ? 2.0 : 1.42;
    propEscala.push({ id, h });
    if (!PB.add(id, { x, z, targetH: h, ry })) addBox(1.7, 1.4, 4.0, matEletro, x, 0, z, { ry });
    else colRot(x, z, 0.85, 1.95, 0, 1.42, ry);
  }

  // Props pequenos distribuídos por quadrante: identidade e cover sem alterar o proxy físico.
  const propsRua = [
    ['dumpster', -20.5, -33, 1.35, 0], ['moto_cg', -20.5, -12, 1.05, 0.4],
    ['pilha_pneus', -20.5, 10, 1.1, 0], ['stall', -20.5, 30, 2.3, 0],
    ['tires', 20.5, -31, 0.8, 0], ['moto_cg', 20.5, -10, 1.05, -0.5],
    ['dumpster', 20.5, 12, 1.35, Math.PI], ['stall', 20.5, 31, 2.3, Math.PI],
    ['tires', -6, -36, 0.8, 0], ['pilha_pneus', 6, -36, 1.1, 0],
  ];
  for (const [id, x, z, h, ry] of propsRua) {
    propComFallback(id, x, z, h, ry, () => addBox(1.35, h, 1.35, PAREDES[(Math.abs(z) / 10 | 0) & 3], x, 0, z));
  }

  /* ===================== MUROS EXTERNOS =====================
     8 m fecha o horizonte (o muro liso de 3 m era o ímã dos cartazes reprovados) e EM SEGMENTOS de 8 m — face de 80 m não fecha uma volta de UV e o vao estica a textura. */
  const SEG = 8;
  for (const sx of [-HALF_X, HALF_X]) {
    for (let k = 0; k < (HALF_Z * 2) / SEG; k++) {
      const z = -HALF_Z + SEG / 2 + k * SEG, h = 7.4 + (k % 4) * 0.4;
      addBoxSB(0.5, h, SEG, MURO[(k * 3 + (sx > 0 ? 1 : 5)) % MURO.length], sx, 0, z, { skirt: false });
      // Coroamento: quebra a linha reta do topo e recebe a sombra do sol rasante.
      addBoxSB(0.86, 0.24, SEG, matRebocoSujo, sx, h, z, { collide: false, skirt: false });
    }
  }
  for (const sz of [-HALF_Z, HALF_Z]) {
    for (let k = 0; k < (HALF_X * 2) / SEG; k++) {
      const x = -HALF_X + SEG / 2 + k * SEG, h = 7.6 + (k % 3) * 0.45;
      addBoxSB(SEG, h, 0.5, MURO[(k * 5 + (sz > 0 ? 2 : 6)) % MURO.length], x, 0, sz, { skirt: false });
      addBoxSB(SEG, 0.24, 0.86, matRebocoSujo, x, h, sz, { collide: false, skirt: false });
    }
  }

  /* ═══ TRAVESSIA ALTA: rota vertical que faltava. A altura quem manda e o
     groundHeightAt; aqui e a geometria e os guarda-corpos. BUG-82. */
  {
    const matPass = lam({ map: TEX.wall.map || T.wall, color: 0x9a8f7e, roughness: .95 });
    /* Guarda-corpo: mesmo albedo do tapume (tex_madeira), sampler clonado em 1×1 — cor
       neutra, sem a segunda tintura que o color 0x6a5f52 aplicava. */
    const mapGuarda = TEX.wall.map.clone();
    mapGuarda.repeat.set(1, 1); mapGuarda.needsUpdate = true;
    const matGuarda = lam({ map: mapGuarda, roughness: .9 });
    /* UV longitudinal da guarda por METRO local (faces da BoxGeometry, antes do rz do
       lote): parte da referência aceita do piso e não lê metadados da imagem. */
    const G_UF = 6 / Math.hypot(PASS.x0 - RAMPA_X1, PASS.y), G_VF = .45 * 2 / (PASS.meiaL * 2);
    const uvGuarda = (geo, w, h, d) => {
      const uv = geo.attributes.uv, idx = geo.index, EXT = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      const visto = new Uint8Array(uv.count);
      for (const g of geo.groups) {
        const [eu, ev] = EXT[g.materialIndex | 0] || [0, 0]; if (!eu || !ev) continue;
        for (let k = g.start; k < g.start + g.count; k++) {
          const i = idx.getX(k); if (visto[i]) continue; visto[i] = 1;
          uv.setXY(i, uv.getX(i) * eu * G_UF, uv.getY(i) * ev * G_VF);
        }
      }
      uv.needsUpdate = true;
    };
    const matMadeira = lam({ map: TEX.wall.map || T.wall, color: 0x7a5a3a, roughness: .95 });
    /* R2→R3: mesclado saiu do StaticBatch; sem registro manual a bala/MAP4 atravessam
       o tabuleiro. Contrato de cláusula: FV-M5 do favela-finish-check (ray real). */
    const uvGeo = (geo, mu, mv) => {
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * mu, uv.getY(k) * mv);
      uv.needsUpdate = true;
      return geo;
    };
    const peca = (w, h, d, x, y, z, rz = 0, mu = 0, mv = 0) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      if (mu) uvGeo(geo, mu, mv);
      return geo.rotateZ(rz).translate(x, y + h / 2, z);
    };
    const fimPass = [peca(RAMPA_X1 * 2, 0.18, PASS.meiaL * 2, 0, PASS.y - 0.18, PASS.z, 0, 4, 0.45)];
    const fimPilar = [], fimViga = [];
    for (const lado of [-1, 1]) {
      const L = PASS.x0 - RAMPA_X1;
      const hip = Math.hypot(L, PASS.y);
      /* A laje ACOMPANHA o chão físico: rz negativo desce para a ponta +x na margem
         leste, espelhado a oeste. Sem isto a rampa flutuava horizontal (BUG-84). */
      const rz = -lado * Math.atan2(PASS.y, L);
      fimPass.push(peca(hip, 0.18, PASS.meiaL * 2, lado * (RAMPA_X1 + PASS.x0) / 2, PASS.y / 2 - 0.18, PASS.z, rz, 3, 0.45));
      // mureta baixa acompanhando a rampa, dos dois lados do vao (visual: quem cai da
      // rampa cai na rua, nao no canal — colisor aqui viraria muro na rua embaixo)
      for (const dz of [-PASS.meiaL - 0.05, PASS.meiaL + 0.05]) {
        addBoxSB(hip, 0.55, 0.09, matGuarda, lado * (RAMPA_X1 + PASS.x0) / 2, PASS.y / 2 + 0.28, PASS.z + dz,
          { collide: false, skirt: false, cast: false, rz, uv: uvGuarda });
      }
      /* PILARES DE MADEIRA sob a rampa, no vao central e no pe: e o que faz a rampa
         LER como construcao de favela e nao como prancha solta (foto_004, palafita).
         Sem colisor: poste fino no meio da rua vira gancho de bot. */
      for (const t of [0.25, 0.55, 0.85]) {
        const px = RAMPA_X1 + L * t, py = PASS.y * (1 - t);
        fimPilar.push(peca(0.22, py, 0.22, lado * px, 0, PASS.z - PASS.meiaL + 0.2, 0, 0.45, 2.5));
        fimPilar.push(peca(0.22, py, 0.22, lado * px, 0, PASS.z + PASS.meiaL - 0.2, 0, 0.45, 2.5));
        // viga transversal no TOPO de cada apoio: a junta onde o tabuleiro descansa
        fimViga.push(peca(0.26, 0.12, PASS.meiaL * 2 + 0.3, lado * px, py - 0.3, PASS.z, rz));
      }
      // encontro rampa×tablado sobre o eixo do canal: a junta que o R1 apontava ilegível
      fimViga.push(peca(0.26, 0.12, PASS.meiaL * 2 + 0.3, lado * RAMPA_X1, PASS.y - 0.3, PASS.z));
    }
    // pilares do tablado descendo ao leito, como os das pontes — SEM colisor: o
    // leito em z=-11 é lane de bot (BUG-84)
    for (const px of [-1.5, 1.5]) {
      for (const dz of [-PASS.meiaL + 0.2, PASS.meiaL - 0.2])
        fimPilar.push(peca(0.28, PASS.y - CANAL_FUNDO - 0.18, 0.28, px, CANAL_FUNDO, PASS.z + dz, 0, 0.45, 2.5));
      fimViga.push(peca(0.26, 0.12, PASS.meiaL * 2 + 0.3, px, PASS.y - 0.3, PASS.z));
    }
    for (const [lista, mat] of [[fimPass, matPass], [fimPilar, matMadeira], [fimViga, matMadeiraBruta]]) {
      const m = new THREE.Mesh(mergeParts(lista), mat);
      m.userData.favelaFinish = 'corrego';
      m.castShadow = m.receiveShadow = true;
      root.add(m);
      occluders.push(m);
    }
    for (const dz of [-PASS.meiaL, PASS.meiaL]) {
      addBox(RAMPA_X1 * 2, 0.9, 0.1, matGuarda, 0, PASS.y, PASS.z + dz, { skirt: false, cast: false, uv: uvGuarda });
    }
    /* BARRACO DE PASSAGEM (margem oeste): quatro paredes com VAO DE PORTA no lado da rua.
       O teto nao colide — o `_collide` so morde entre pos.y+0,3 e pos.y+1,5, e a laje
       mora em 3,0, entao quem anda dentro passa livre. */
    /* 4,6 m a oeste do pe da rampa: com 2,6 sobrava vao de 0,42 m contra corpo de 0,38
       de raio, e a ROTA3 acusou ilha de 33,9 m². Duas portas: rua e rampa. BUG-82. */
    const bx = -PASS.x0 - 4.6, bz = PASS.z, bw = 4.2, bd = 4.6, bh = 3.0, VAO = 1.5;
    const matBar = lam({ map: TEX.wall.map || T.wall, color: 0xb08a6a, roughness: .96 });
    const paredeComVao = (horiz, cx, cy, cz, comp) => {
      const meia = (comp - VAO) / 2;
      for (const s2 of [-1, 1]) {
        const off = s2 * (VAO + meia) / 2;
        if (horiz) addBox(meia, bh, 0.16, matBar, cx + off, cy, cz, { skirt: false });
        else addBox(0.16, bh, meia, matBar, cx, cy, cz + off, { skirt: false });
      }
    };
    paredeComVao(true, bx, 0, bz - bd / 2, bw);
    paredeComVao(false, bx + bw / 2, 0, bz, bd);
    addBox(0.16, bh, bd, matBar, bx - bw / 2, 0, bz, { skirt: false });
    addBox(bw, bh, 0.16, matBar, bx, 0, bz + bd / 2, { skirt: false });
    addBoxSB(bw + 0.5, 0.2, bd + 0.5, matPass, bx, bh, bz, { collide: false, skirt: false });
  }

  /* ═══ SOBRADOS JOGAVEIS (pedido do dono 30/08): escada interna em U multinivel
     (yRef), janelas de sniper e laje — entrada "camada vertical" do KNOWN-BUGS.md. */
  const S_LAJE = 2 * PISO;                       // 5,6 — cota do tablado da travessia
  const SOBRADOS = [
    /* fileira A, de frente pro corrego, um por margem, colados na travessia (z=-11) */
    { x: 10.15, z: -15.1, w: 4.2, d: 4.4, frente: -1, eixo: 'z', ladoEscada: 1, vista: 'canal', gaps: { W: [[-13.6, -12.92]] } },
    /* substitui a casa de adensamento (-9.7,-18.3) no MESMO footprint: sobrado novo em
       posicao nova tapava a unica abertura da fileira A oeste e o CTF2 caia a 1 (medido) */
    { x: -9.7, z: -18.3, w: 4.4, d: 3.6, frente: 1, eixo: 'x', ladoEscada: 1, vista: 'canal', gaps: { N: [[-8.5, -7.66]] } },
    /* espacao do respawn oeste (z=-25): preenchem o vao da fileira B; lajes vizinhas
       (vao de 1,1 m) interligadas por prancha no lote seguinte */
    /* w 4,16 (nao 4,4): lance de 1,15 m/m — abaixo do 1,2 que a grade de 0,25 m das
       reguas atravessa (DEGRAU 0,30) — e 0,6 m a menos dentro do disco do MAP2B */
    { x: -16.28, z: -20.5, w: 4.16, d: 3.0, frente: 1, eixo: 'x', ladoEscada: 1, vista: 'urbana', gaps: { S: [[-16.93, -15.93]] } },
    { x: -16.28, z: -24.6, w: 4.16, d: 2.6, frente: 1, eixo: 'x', ladoEscada: -1, vista: 'urbana', gaps: { N: [[-16.93, -15.93]] } },
  ];
  /* Geometria da escada (construtor + groundHeightAt): rampa continua, degrau
     amostrado a 0,25 m fica abaixo de 0,30 da grade das reguas e 0,55 do corpo. */
  const _escadaDe = (S) => {
    const horiz = S.eixo === 'x';
    const uMin = (horiz ? S.x - S.w / 2 : S.z - S.d / 2) + 0.16;
    const uMax = (horiz ? S.x + S.w / 2 : S.z + S.d / 2) - 0.16;
    const cMin = horiz ? S.z - S.d / 2 : S.x - S.w / 2;
    const cMax = horiz ? S.z + S.d / 2 : S.x + S.w / 2;
    const cWall = S.ladoEscada > 0 ? cMax - 0.16 : cMin + 0.16;
    const cB = cWall - S.ladoEscada * 0.45, cA = cWall - S.ladoEscada * 1.35;
    return { horiz, uMin, uMax, cA, cB, L: uMax - uMin };
  };
  /* groundHeightAt roda muitas vezes por frame e por bot. Pré-calcular limites e
     escada evita criar quatro objetos e refazer 32 operações em cada consulta. */
  const SOBRADO_NAV = SOBRADOS.map((S) => ({
    S, E: _escadaDe(S),
    x0: S.x - S.w / 2, x1: S.x + S.w / 2,
    z0: S.z - S.d / 2, z1: S.z + S.d / 2,
  }));
  const janelas = [];
  {
    const matEsc = matConcretoFino;
    /* parede em faixa com vaos: horiz = comprimento ao longo de x */
    const faixaSeg = (horiz, cLine, y, h, a0, a1, vaos, mat, collide = false) => {
      let sPos = a0;
      const poe = (p0, p1) => {
        if (p1 - p0 < 0.05) return;
        const cx = horiz ? (p0 + p1) / 2 : cLine, cz = horiz ? cLine : (p0 + p1) / 2;
        addBoxSB(horiz ? p1 - p0 : 0.16, h, horiz ? 0.16 : p1 - p0, mat, cx, y, cz, { skirt: false, collide });
      };
      for (const [v0, v1] of vaos) { poe(sPos, v0); sPos = v1; }
      poe(sPos, a1);
    };
    SOBRADOS.forEach((S, i) => {
      const { x, z, w, d, frente } = S;
      const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
      const mur = MURO[(i * 7 + 3) % MURO.length];
      const E = SOBRADO_NAV[i].E;
      const J_W = 1.1, PEITO = 1.0, VAO_J = 0.9;         // vao 1,0-1,9 do andar
      const xFrente = frente > 0 ? x1 : x0, xFundo = frente > 0 ? x0 : x1;
      /* JANELAS por face. Frente (canal p/ S1-S2): 2 vaos; laterais: 1 vao cada, no
         meio-vao livre da escada; fundo: 1 vao (menos quando a escada mora nele). */
      const jFace = [];   // [horiz, cLine, a0, a1, centros[], vista, nx, nz]
      jFace.push([false, xFrente, z0, z1, [z0 + d * 0.3, z0 + d * 0.7], S.vista, frente, 0]);
      const cxLat = S.eixo === 'z' ? x0 + w * 0.35 : (x0 + x1) / 2 - frente * w * 0.12;
      for (const sz of [-1, 1]) {
        // face z ocupada pela escada (eixo x, lado da escada) fica sem janela lateral
        if (S.eixo === 'x' && sz === S.ladoEscada) continue;
        jFace.push([true, (sz > 0 ? z1 : z0), x0, x1, [cxLat], 'lateral', 0, sz]);
      }
      if (S.eixo !== 'z') jFace.push([false, xFundo, z0, z1, [z0 + d * 0.62], 'urbana', -frente, 0]);

      /* TERREO 0..2,8: paredes cheias; PORTA no extremo uMin da escada, na parede em
         que o lance 1 NASCE — entra-se da rua e ja se esta no pe da escada. E o que
         faz a camada-de-cima subir continua da calcada ate a laje (flood 2.5D). */
      const porta = [E.cB - 0.75, E.cB + 0.75];
      /* Parede segmentada por altura/janela é detalhe de tiro, não precisa virar dezenas
         de colisores de corpo. Mantemos cinco volumes no térreo (com a porta real) e
         quatro no andar; a malha com os vãos continua sendo occluder de bala. */
      const fisicaFace = (horiz, cLine, a0, a1, y0, y1, vaos = []) => {
        let start = a0;
        for (const [v0, v1] of vaos.concat([[a1, a1]])) {
          if (v0 - start > 0.05) {
            const center = (start + v0) / 2, half = (v0 - start) / 2;
            if (horiz) colRot(center, cLine, half, 0.08, y0, y1, 0);
            else colRot(cLine, center, 0.08, half, y0, y1, 0);
          }
          start = v1;
        }
      };
      for (const sx of [-1, 1]) {
        const face = sx > 0 ? x1 : x0;
        fisicaFace(false, face, z0, z1, 0, PISO, E.horiz && face === x0 ? [porta] : []);
        fisicaFace(false, face, z0, z1, PISO, S_LAJE);
      }
      for (const sz of [-1, 1]) {
        const face = sz > 0 ? z1 : z0;
        fisicaFace(true, face, x0, x1, 0, PISO, !E.horiz && face === z0 ? [porta] : []);
        fisicaFace(true, face, x0, x1, PISO, S_LAJE);
      }
      /* a frente tem janela TAMBEM no terreo (vao 1,0..1,9): sem ela o interior vira
         breu (medido na figura) e o terreo nao tem por onde vigiar o canal */
      const jT = [z0 + d * 0.5 - J_W / 2, z0 + d * 0.5 + J_W / 2];
      for (const sx of [-1, 1]) {
        const face = sx > 0 ? x1 : x0;
        const temPorta = E.horiz && face === x0;
        const temJanT = face === xFrente;
        faixaSeg(false, face, 0, PEITO, z0, z1, temPorta ? [porta] : [], mur);
        faixaSeg(false, face, PEITO, VAO_J, z0, z1, temPorta ? [porta] : (temJanT ? [jT] : []), mur);
        faixaSeg(false, face, PEITO + VAO_J, 2.1 - PEITO - VAO_J, z0, z1, temPorta ? [porta] : [], mur);
        faixaSeg(false, face, 2.1, PISO - 2.1, z0, z1, [], mur);
      }
      for (const sz of [-1, 1]) {
        const face = sz > 0 ? z1 : z0;
        const temPorta = !E.horiz && face === z0;
        faixaSeg(true, face, 0, 2.1, x0 + 0.16, x1 - 0.16, temPorta ? [porta] : [], mur);
        faixaSeg(true, face, 2.1, PISO - 2.1, x0 + 0.16, x1 - 0.16, [], mur);
      }

      /* ANDAR 2,8..5,6: peitoril + verga continuos, faixa do vao segmentada nas janelas */
      for (const [horiz, cLine, a0, a1, centros, vista, nx, nz] of jFace) {
        const vaos = centros.map((c) => [c - J_W / 2, c + J_W / 2]);
        faixaSeg(horiz, cLine, PISO, PEITO, a0, a1, [], matTijoloCru);
        faixaSeg(horiz, cLine, PISO + PEITO + VAO_J, PISO - PEITO - VAO_J, a0, a1, [], matTijoloCru);
        faixaSeg(horiz, cLine, PISO + PEITO, VAO_J, a0, a1, vaos, matTijoloCru);
        for (const c of centros) janelas.push({
          x: horiz ? c : cLine, z: horiz ? cLine : c, y: PISO + 1.55, vista, nx, nz, sobrado: i });
      }
      // paredes do andar que nao entraram no jFace (fundo do eixo z, laterais do eixo x com escada)
      if (S.eixo === 'z') faixaSeg(false, xFundo, PISO, PISO, z0, z1, [], matTijoloCru);
      if (S.eixo === 'x') faixaSeg(true, S.ladoEscada > 0 ? z1 : z0, PISO, PISO, x0 + 0.16, x1 - 0.16, [], matTijoloCru);

      /* ESCADA em U, poco aberto na laje: cB nasce na porta e sobe a 2,8; cA volta
         subindo a 5,6 e emenda na laje (visual — a fisica mora no groundHeightAt) */
      const poeLance = (cLane, u0, u1, y0, y1) => {
        const hyp = Math.hypot(u1 - u0, y1 - y0), uMid = (u0 + u1) / 2, yMid = (y0 + y1) / 2;
        const ang = Math.atan2(y1 - y0, u1 - u0);
        if (E.horiz) addBoxSB(hyp, 0.14, 0.9, matEsc, uMid, yMid - 0.07, cLane, { collide: false, skirt: false, rz: ang });
        else addBoxSB(0.9, 0.14, hyp, matEsc, cLane, yMid - 0.07, uMid, { collide: false, skirt: false, rx: -ang });
      };
      poeLance(E.cB, E.uMin, E.uMax - 0.7, 0, PISO);
      poeLance(E.cA, E.uMin + 0.7, E.uMax - 0.7, S_LAJE, PISO);
      const poePlaca = (u, cC, du, dc, y) => {
        if (E.horiz) addBoxSB(du, 0.16, dc, matEsc, u, y - 0.16, cC, { collide: false, skirt: false });
        else addBoxSB(dc, 0.16, du, matEsc, cC, y - 0.16, u, { collide: false, skirt: false });
      };
      poePlaca(E.uMax - 0.35, (E.cA + E.cB) / 2, 0.7, 1.8, PISO);        // patamares: volta e saida
      poePlaca(E.uMin + 0.35, E.cA, 0.7, 0.9, S_LAJE);
      /* guarda-corpo do vao da escada: impede o corpo de sair do andar direto no lance
         1 (colisor 2,75..3,65 morde quem anda a 2,8 e deixa o terreo passar por baixo) */
      const cRail = E.cA - Math.sign(E.cB - E.cA) * 0.47;   // borda interna do poco
      if (E.horiz) addBox(E.L - 0.7, 0.9, 0.08, matRipa, (E.uMin + E.uMax - 0.7) / 2, 2.75, cRail, { skirt: false, cast: false });
      else addBox(0.08, 0.9, E.L - 0.7, matRipa, cRail, 2.75, (E.uMin + E.uMax - 0.7) / 2, { skirt: false, cast: false });

      /* PISO do andar (visual; collide false — quem manda e o groundHeightAt) e LAJE
         com a ABERTURA da escada (faixa da lane B ate u0+2,4) */
      addBoxSB(w - 0.32, 0.16, d - 0.32, matReboco, x, PISO - 0.16, z, { collide: false, skirt: false, cast: false });
      if (E.horiz) addBoxSB(w + 0.3, 0.2, d + 0.3 - 1.8, matReboco, x, S_LAJE - 0.2, z - S.ladoEscada * 0.9, { collide: false, skirt: false });
      else addBoxSB(w + 0.3 - 1.8, 0.2, d + 0.3, matReboco, x - S.ladoEscada * 0.9, S_LAJE - 0.2, z, { collide: false, skirt: false });
      /* guarda na borda do poco (nivel da laje): quem anda na laje nao cai na escada;
         o vao de u <= uMin+0,7 fica ABERTO — e por ali que a laje se entra do patamar */
      /* comeca em uMin+1,2 (nao +0,7): com 0,7 a saida pra laje virava corredor de
         2 cm entre platibanda e guarda (medido no flood da ROTA3) */
      if (E.horiz) addBox(E.L - 1.2, 0.6, 0.08, matRipa, (E.uMin + 1.2 + E.uMax) / 2, S_LAJE - 0.05, cRail, { skirt: false, cast: false });
      else addBox(0.08, 0.6, E.L - 1.2, matRipa, cRail, S_LAJE - 0.05, (E.uMin + 1.2 + E.uMax) / 2, { skirt: false, cast: false });
      /* PLATIBANDA 0,5 m (gaps por face p/ as pranchas do lote seguinte: S.gaps) */
      const gaps = S.gaps || {};
      faixaSeg(false, x0 + 0.08, S_LAJE, 0.5, z0, z1, gaps.W || [], matRebocoSujo, true);
      faixaSeg(false, x1 - 0.08, S_LAJE, 0.5, z0, z1, gaps.E || [], matRebocoSujo, true);
      faixaSeg(true, z0 + 0.08, S_LAJE, 0.5, x0 + 0.16, x1 - 0.16, gaps.S || [], matRebocoSujo, true);
      faixaSeg(true, z1 - 0.08, S_LAJE, 0.5, x0 + 0.16, x1 - 0.16, gaps.N || [], matRebocoSujo, true);
      // ferro de espera nos cantos: obra que "vai continuar", como nas casas
      for (const [ca, cb] of [[x0 + 0.35, z0 + 0.35], [x1 - 0.35, z1 - 0.35], [x1 - 0.35, z0 + 0.35]])
        addBoxI(0.05, 0.55 + (i % 3) * 0.14, 0.05, matVerga, ca, S_LAJE + 0.1, cb, { cast: false });
      tacticalCover.push({ lane: 'alta', x, z, y: S_LAJE, h: 0.5, source: `sobrado-${i + 1}` });
      /* SEM solids: as paredes reais ja bloqueiam nos de rua, e o miolo PRECISA de
         nos — a camada de cima do interior e a laje, e o bot navega por ela (BUG-85) */
    });
  }

  /* ═══ INTERLIGACAO + PARKOUR (pedido 30/08): pranchas ligam laje→travessia e as
     lajes vizinhas do respawn; tampos de pau pulaveis ao lado da rampa oeste. BUG-85. */
  const PRANCHAS = [
    { ax: 8.6, az: -13.35, bx: 4.6, bz: -11.45, y: S_LAJE, meiaL: 0.55 },     // S1 e S2 → tablado; S3 ↔ S4
    { ax: -8.2, az: -16.9, bx: -4.6, bz: -11.45, y: S_LAJE, meiaL: 0.55 },
    { ax: -16.43, az: -21.7, bx: -16.43, bz: -23.6, y: S_LAJE, meiaL: 0.5, topo: true },
  ];
  /* alcance do pulo MEDIDO no game.js (vel 5,0 / g 20,6 / PLAYER_SPEED 5,35): 2,60 m
     no plano, apex 0,61 m — vaos <= 2,2 (x0,85) e subidas por pulo <= 0,5. BUG-85. */
  const TAMPOS = [
    { x: -12.5, z: -8.8, y: 0.52 },   // degrau de entrada (0,52 <= 0,55 do corpo);
    { x: -10.7, z: -8.8, y: 1.89 },   // os outros dois na cota da rampa no mesmo x
    { x: -8.9, z: -8.8, y: 3.06 },
  ];
  {
    const matPr = lam({ map: TEX.wall.map || T.wall, color: 0x9a8f7e, roughness: .95 });
    for (const pr of PRANCHAS) {
      const L = Math.hypot(pr.bx - pr.ax, pr.bz - pr.az), ry = Math.atan2(pr.bx - pr.ax, pr.bz - pr.az);
      const cx = (pr.ax + pr.bx) / 2, cz = (pr.az + pr.bz) / 2;
      addBoxSB(pr.meiaL * 2 - 0.1, 0.12, L + 0.4, matPr, cx, pr.y - 0.12, cz, { collide: false, skirt: false, ry });
      // mureta baixa dos dois lados (visual; colisor viraria muro pra quem passa embaixo)
      for (const sgn of [-1, 1])
        addBoxSB(0.07, 0.45, L, matRipa, cx + sgn * pr.meiaL * Math.cos(ry), pr.y + 0.1, cz - sgn * pr.meiaL * Math.sin(ry),
          { collide: false, skirt: false, cast: false, ry });
    }
    /* SOLEIRA ANTI-BOT a 2,2 m da ponta da travessia: tabua de 0,45 m que o jogador
       PULA (apex 0,61) e o bot nao — sem ela o bot derivava da travessia pra prancha
       e morria preso na platibanda da laje (stuck 22%, medido; BUG-85). */
    for (const pr of [PRANCHAS[0], PRANCHAS[1]]) {
      const L = Math.hypot(pr.bx - pr.ax, pr.bz - pr.az), t = 2.2 / L;
      const px = pr.bx + (pr.ax - pr.bx) * t, pz = pr.bz + (pr.az - pr.bz) * t;
      addBox(pr.meiaL * 2 + 0.1, 0.45, 0.12, matRipa, px, pr.y - 0.05, pz,
        { ry: Math.atan2(pr.bx - pr.ax, pr.bz - pr.az), skirt: false, cast: false });
    }
    // pilares da prancha longa do S2 — sem eles ela le como tapete voador
    for (const [px, pz] of [[-6.9, -15.0], [-5.6, -13.0]])
      addBoxSB(0.18, S_LAJE - 0.1, 0.18, matMadeiraBruta, px, 0, pz, { collide: false, skirt: false });
    // tampos: tabla + 4 paus + escora diagonal com pe no chao (registrada pra regua)
    for (const t of TAMPOS) {
      addBox(1.3, 0.12, 1.1, matRipa, t.x, t.y - 0.12, t.z, { skirt: false });
      for (const [dx, dz] of [[-0.55, -0.45], [0.55, -0.45], [-0.55, 0.45], [0.55, 0.45]])
        addBoxI(0.1, t.y - 0.1, 0.1, matMadeiraBruta, t.x + dx, 0, t.z + dz, { cast: false });
      const hyp = Math.hypot(1.1, t.y - 0.2);
      addBoxSB(hyp, 0.12, 0.12, matRipa, t.x - 1.15, (t.y - 0.2) / 2, t.z,
        { collide: false, skirt: false, cast: false, rz: Math.atan2(t.y - 0.2, 1.1) });
      // ponta registrada 3 cm pra dentro: na aresta exata o raycast falha a face
      vigasDiagonais.push({ x: t.x - 1.67, y: 0, z: t.z });
    }
  }

  /* ===================== GROUND HEIGHT ===================== */
  /* SOBRADO multinivel: devolve null fora do lote; dentro, escolhe o piso mais alto
     que o yRef alcanca (portao l - 1,2: apex do pulo 0,61 nao teleporta ninguem um
     andar acima). Sem yRef devolve a camada de cima (laje) — convencao do BUG-80. */
  const _ghSobrado = (N, x, z, yRef) => {
    const { S, E, x0, x1, z0, z1 } = N;
    if (x < x0 || x > x1 || z < z0 || z > z1) return null;
    const u = E.horiz ? x : z, c = E.horiz ? z : x;
    const pega = (lvls) => {
      if (yRef === undefined) return lvls[0];
      for (const l of lvls) if (yRef > l - 1.2) return l;
      return lvls[lvls.length - 1];
    };
    if (Math.abs(c - E.cA) <= 0.45 || Math.abs(c - E.cB) <= 0.45) {
      /* POCO ABERTO na laje: a camada de cima da escada e o proprio lance, continuo
         da porta (h 0, lane cB) ate o patamar de saida (5,6, lane cA) — e por isso o
         flood 2.5D das reguas (que expande pela camada de cima) sobe ate a laje. */
      if (u >= E.uMax - 0.7) return pega([PISO, 0]);
      if (Math.abs(c - E.cB) <= 0.45)
        return pega([Math.min(PISO, PISO * (u - E.uMin) / (E.L - 0.7)), 0]);
      if (u <= E.uMin + 0.7) return pega([S_LAJE, 0]);
      return pega([Math.min(S_LAJE, PISO + PISO * ((E.uMax - 0.7) - u) / (E.L - 1.4)), 0]);
    }
    return pega([S_LAJE, PISO, 0]);
  };
  /* prancha: so e chao pra quem ja esta praticamente nela (yRef > y-0,7 — portao mais
     apertado que o da laje, senao quem sobe a rampa POR BAIXO era tele-transportado) */
  const _ghPrancha = (x, z, yRef) => {
    for (const pr of PRANCHAS) {
      /* topo: sem yRef a P3 E a camada de cima (embaixo dela e um vao impassavel
         entre as torres) — e o que deixa o flood 2.5D das reguas cruzar entre lajes */
      if (yRef === undefined && !pr.topo) continue;
      const dx = pr.bx - pr.ax, dz = pr.bz - pr.az, L2 = dx * dx + dz * dz;
      const t = ((x - pr.ax) * dx + (z - pr.az) * dz) / L2;
      if (t < 0 || t > 1) continue;
      if (Math.hypot(x - (pr.ax + dx * t), z - (pr.az + dz * t)) > pr.meiaL) continue;
      if (yRef === undefined || yRef > pr.y - 0.7) return pr.y;
    }
    return null;
  };
  const _ghTampo = (x, z, yRef) => {
    if (yRef === undefined) return null;
    for (const t of TAMPOS)
      if (Math.abs(x - t.x) <= 0.65 && Math.abs(z - t.z) <= 0.55 && yRef > t.y - 0.55) return t.y;
    return null;
  };
  function groundHeightAt(x, z, yRef) {
    const hp = _ghPrancha(x, z, yRef); if (hp !== null) return hp;
    for (const N of SOBRADO_NAV) { const hs = _ghSobrado(N, x, z, yRef); if (hs !== null) return hs; }
    const ht = _ghTampo(x, z, yRef); if (ht !== null) return ht;
    const ax = Math.abs(x);
    /* ORDEM IMPORTA, e é a ordem física: o tablado da ponte está POR CIMA do vão, o
       assoreamento das pontas está por cima do fundo, a rampa está no lugar da parede. */
    /* A faixa reconhece a largura que a MALHA tem (PONTE_MEIA_L), não
       CORREGO_W/2 + 0,2: com os 5,2 m de antes sobrava 0,80 m de tabuleiro
       só-colisor em cada ponta — o corpo via a madeira e batia numa parede
       invisível a meio metro da borda (PON1). */
    const ponte = ax <= PONTE_MEIA_L && (Math.abs(z + 22) <= 1.5 || Math.abs(z) <= 0.9 || Math.abs(z - 22) <= 1.5);
    /* CHAO MULTINIVEL (convencao do map_havan.js): quem pergunta de DENTRO do canal
       recebe o fundo. Sem yRef devolve a camada de cima, como antes. BUG-80. */
    if (ponte && !(yRef !== undefined && yRef < CANAL_FUNDO + 0.9)) return PONTE_PISO;
    /* PASSARELA: so e chao para quem ja esta LA EM CIMA. Mesmo regime da ponte, e por isso
       ela precisa vir antes de tudo que devolve altura de rua. BUG-82. */
    if (Math.abs(z - PASS.z) <= PASS.meiaL && ax <= RAMPA_X1 && yRef !== undefined && yRef > PASS.y - 1.6) return PASS.y;
    /* RAMPAS DA TRAVESSIA: sobem da rua ate a passarela, uma em cada margem, fora do
       canal. Sem yRef porque nao ha nada por baixo delas. */
    if (Math.abs(z - PASS.z) <= PASS.meiaL) {
      const t = (ax - RAMPA_X1) / (PASS.x0 - RAMPA_X1);
      if (ax > RAMPA_X1 && ax <= PASS.x0) return PASS.y * (1 - t);
    }
    /* Ponta plana SÓ na faixa da parede/rampa: dentro do canal manda o assoreamento
       gradual, que é o que o visual desenha — o 0,05 desde |z|=34 ilhava o leito sul (BUG-84). */
    if (ax <= 5 && ax >= CANAL_X1 && Math.abs(z) >= HALF_Z - 6) return 0.05;
    // rampa de acesso: faixa da parede (|x| ∈ [3, 5]) descendo ao longo de z
    if (ax >= RAMPA_X0 && ax <= RAMPA_X1) {
      for (const r of RAMPAS) {
        if (Math.sign(x) !== r.lado) continue;
        const t = (z - r.zAlto) / (r.zBaixo - r.zAlto);
        if (t >= 0 && t <= 1) return CANAL_FUNDO * t;
      }
      return 0;                       // topo da parede = passeio da beira, 2 m de largura
    }
    if (ax < CANAL_X1) {
      // pontas assoreadas: o fundo sobe de CANAL_FUNDO (|z| ≤ 32) até o alagado (|z| ≥ 35)
      const az = Math.abs(z);
      if (az >= 35) return 0.05;
      if (az > 32) { const t = (az - 32) / 3; return CANAL_FUNDO * (1 - t) + 0.05 * t; }
      return CANAL_FUNDO;             // fundo do canal — vazio de verdade, andável
    }
    return 0;
  }

  /* ===================== WAYPOINTS + A* ===================== */
  const nodes = [], adj = [], STEP = 3.4;
  const insideSolid = (x, z, inf) => { for (const s of solids) if (x > s.x0 - inf && x < s.x1 + inf && z > s.z0 - inf && z < s.z1 + inf) return true; return false; };
  const blocked = (x, z, inf) => {
    if (insideSolid(x, z, inf)) return true;
    const g = groundHeightAt(x, z);
    for (const c of colliders) {
      if (!(x > c.minX - inf && x < c.maxX + inf && z > c.minZ - inf && z < c.maxZ + inf && c.minY < g + 1.6 && c.maxY > g + 0.15)) continue;
      // colisor girado: sem este teste o bot planeja pela AABB e contorna ar (map_brasilia:127)
      if (c.ry && foraDaCaixaGirada(c, x, z, inf)) continue;
      return true;
    }
    return false;
  };
  for (let gx = -HALF_X + 2; gx <= HALF_X - 2; gx += STEP)
    for (let gz = -HALF_Z + 2; gz <= HALF_Z - 2; gz += STEP)
      if (!blocked(gx, gz, 0.5)) nodes.push({ x: gx, z: gz });

  const linha = (x0, z0, x1, z1, passo = 2.4, inf = 0.35) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / passo));
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (!blocked(x, z, inf)) nodes.push({ x, z }); }
  };
  /* ── LANES: a grade de 3,4 m NÃO acha beco de 1,8 m — as linhas passam pelos mesmos
     eixos da planta (bloco A FAVELA). Beco sem waypoint é beco em que bot não entra. */
  // adensamento nas 3 pontes (passo apertado — corredor estreito)
  for (const bz of [-22, 0, 22]) linha(0, bz - 2, 0, bz + 2, 1.0);
  // Nós transversais internos restauram CTF2; linha/segClear preservam bloqueios e a escala da ponte.
  for (const bz of [-22, 0, 22]) linha(-PONTE_MEIA_L + 0.5, bz, PONTE_MEIA_L - 0.5, bz, 1.4, 0.25);
  /* FUNDO DO CANAL — a rota baixa nova. Passo curto porque é um corredor de 6 m com
     parede dos dois lados; e ela precisa EXISTIR no grafo, senão o bot cai lá e não
     sabe sair (o `stuck%` do botsim é justamente isso). */
  for (const cx of [-1.4, 1.4]) linha(cx, -31, cx, 31, 2.4, 0.3);
  // rampas de acesso: ligam o fundo à margem. Sem nó aqui as duas rotas ficam ilhadas.
  for (const r of RAMPAS) {
    const rx = r.lado * (RAMPA_X0 + RAMPA_X1) / 2;
    linha(rx, r.zAlto + 0.6, rx, r.zBaixo - 0.6, 1.6, 0.28);
    linha(rx, r.zBaixo - 0.6, r.lado * 1.6, r.zBaixo + 1.2, 1.4, 0.28);   // pé da rampa → fundo
    linha(rx, r.zAlto + 0.6, r.lado * 6.0, r.zAlto - 1.2, 1.4, 0.3);      // topo da rampa → passeio
  }
  // passeio da beira do canal (entre a queda e a fileira A)
  for (const mx of [-5.9, 5.9]) linha(mx, -HALF_Z + 4, mx, HALF_Z - 4, 2.4, 0.3);
  /* corredor entre o S1 e a beira: e por aqui que o topo da rampa leste da travessia
     volta a margem — sem esta lane o fundo do canal do meio ilhava (MC3, 30/08) */
  linha(7.5, -12.7, 7.5, -20.0, 1.6, 0.26);
  /* ── ROTA VERTICAL DOS BOTS: nos na porta, na escada, no patamar e na laje de cada
     sobrado. Sem eles o bot que subia por DERIVA morria preso no andar/laje — stuck
     20-23% nas sementes 8675309/1618, medido; com eles a laje e rota, nao armadilha. */
  for (const { S, E } of SOBRADO_NAV) {
    const PT = (u, c) => { const x = E.horiz ? u : c, z = E.horiz ? c : u; nodes.push({ x, z }); };
    PT(E.uMin - 0.9, E.cB);   // porta (rua) → lance 1 → patamar → lance 2 → saida → laje
    for (const u of [E.uMin + 0.5, E.uMin + 1.7, E.uMax - 1.1]) PT(u, E.cB);
    PT(E.uMax - 0.35, (E.cA + E.cB) / 2);
    for (const u of [E.uMax - 1.3, E.uMin + 1.6]) PT(u, E.cA);
    PT(E.uMin + 0.35, E.cA);
    /* no da laje no meio-vao parede↔guarda do poco: com offset fixo de 1,3 ele caia
       a 9 cm da parede no sobrado de d=3,0 e nascia sem aresta (ilhado, medido) */
    const cParede = (S.ladoEscada > 0 ? (E.horiz ? S.z - S.d / 2 : S.x - S.w / 2) : (E.horiz ? S.z + S.d / 2 : S.x + S.w / 2)) + S.ladoEscada * 0.16;
    PT(E.uMin + 0.9, (cParede + E.cA - S.ladoEscada * 0.45) / 2);
  }
  // BECO 1, entre as fileiras A e B
  for (const mx of [-13.65, 13.65]) linha(mx, -HALF_Z + 4, mx, HALF_Z - 4, 2.2, 0.26);
  // rua do spawn, entre a fileira B e a C
  for (const mx of [-21.0, 21.0]) linha(mx, -HALF_Z + 3, mx, HALF_Z - 3, 2.6, 0.3);
  // becos TRANSVERSAIS: ligam beira ↔ beco 1 ↔ rua. São as mesmas cotas dos pórticos.
  for (const lado of [-1, 1]) for (const z of BECOS_Z) {
    const zz = z + (lado > 0 ? 0 : 3.7);
    linha(lado * 5.9, zz, lado * 21.0, zz, 1.8, 0.26);
  }
  // travessias largas nas margens (as antigas, agora começando fora do canal)
  for (const bz of [-30, -15, 0, 15, 30]) { linha(6, bz, HALF_X - 3, bz, 3.0); linha(-6, bz, -HALF_X + 3, bz, 3.0); }
  // trechos alagados (andáveis)
  for (const bz of [-37, 37]) linha(-4, bz, 4, bz, 2.0);
  // ligação alagado ↔ fundo do canal pelo assoreamento das pontas
  for (const sz of [-1, 1]) linha(0, sz * 35.5, 0, sz * 30.5, 1.6, 0.3);

  /* ARESTA TAMBÉM PRECISA SER SUBÍVEL, não só desimpedida: sem a cláusula de altura o
     A* liga o fundo (−1,75) ao passeio (0). 0,55 m = STEP_H do game.js — bot e corpo concordam no degrau. */
  const DEGRAU_WP = 0.55;
  const segClear = (a, b) => {
    let y0 = groundHeightAt(a.x, a.z);
    for (let i = 1; i <= 6; i++) {
      const t = i / 6, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      if (i < 6 && blocked(x, z, 0.25)) return false;
      const y = groundHeightAt(x, z);
      if (Math.abs(y - y0) > DEGRAU_WP) return false;
      y0 = y;
    }
    return true;
  };
  for (let i = 0; i < nodes.length; i++) { adj.push([]); for (let j = 0; j < nodes.length; j++) { if (i === j) continue; const dx = nodes[i].x - nodes[j].x, dz = nodes[i].z - nodes[j].z; if (dx * dx + dz * dz < STEP * STEP * 2.4 && segClear(nodes[i], nodes[j])) adj[i].push(j); } }
  function nearestWaypoint(x, z) { let b = 0, bd = 1e9; for (let i = 0; i < nodes.length; i++) { const dx = nodes[i].x - x, dz = nodes[i].z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = i; } } return b; }
  const _D = (a, b) => { const dx = nodes[a].x - nodes[b].x, dz = nodes[a].z - nodes[b].z; return Math.sqrt(dx * dx + dz * dz); };
  function findPath(fromIdx, toIdx) {
    if (fromIdx === toIdx) return [toIdx];
    const n = nodes.length, g = new Float32Array(n).fill(Infinity), f = new Float32Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), open = new Uint8Array(n);
    g[fromIdx] = 0; f[fromIdx] = _D(fromIdx, toIdx); open[fromIdx] = 1; let oc = 1;
    while (oc > 0) {
      let cur = -1, bf = Infinity; for (let i = 0; i < n; i++) if (open[i] && f[i] < bf) { bf = f[i]; cur = i; } if (cur === -1) break;
      if (cur === toIdx) { const p = [cur]; let c = prev[cur]; while (c !== -1) { p.unshift(c); c = prev[c]; } return p; }
      open[cur] = 0; oc--;
      for (const m of adj[cur]) { const t = g[cur] + _D(cur, m); if (t < g[m]) { prev[m] = cur; g[m] = t; f[m] = t + _D(m, toIdx); if (!open[m]) { open[m] = 1; oc++; } } }
    }
    return [fromIdx];
  }

  /* ===================== SPAWNS ===================== */
  /* YAW INVERTIDO — defeito antigo que só ficou VISÍVEL agora. A convenção de frente
     nesta base é `(-sen yaw, -cos yaw)` (ver `tools/eval/spawn-facing-check.mjs:15`).
     Com `yaw = -π/2` em x = +21 a frente dava (+1, 0): o time LESTE nascia de COSTAS
     para o mapa, olhando para o muro externo. Enquanto o muro estava a 3 m e a margem
     tinha 21 m de largura ninguém reparou; com a fileira C encostada na rua o primeiro
     quadro do round virou uma parede a 1,5 m do rosto — e foi exatamente o que apareceu
     na captura desta rodada. Invertido, os dois times nascem olhando PARA o córrego,
     que é a leitura que dá nome ao mapa e a direção em que há profundidade. */
  const spawns = {
    E: [-25, -5, 15, 35].map(z => ({ x: 21, z, yaw: Math.PI / 2 })),
    B: [-25, -5, 15, 35].map(z => ({ x: -21, z, yaw: -Math.PI / 2 })),
  };

  /* Cada posição de nascimento recebe três escolhas legíveis e fisicamente distintas:
     descer pelo acesso mais próximo, costurar a margem, ou disputar a travessia alta.
     São dados do mapa (não lógica nova de runtime), consumidos pelo gate desta lane. */
  const rampaBaixa = {
    E: [{ x: 4.6, z: -12.4 }, { x: 4.6, z: -12.4 }, { x: 4.6, z: 26.6 }, { x: 4.6, z: 26.6 }],
    B: [{ x: -4.6, z: -32.4 }, { x: -4.6, z: 9.6 }, { x: -4.6, z: 9.6 }, { x: -4.6, z: 9.6 }],
  };
  const tacticalRoutes = {};
  for (const team of ['E', 'B']) {
    const sx = team === 'E' ? 1 : -1;
    tacticalRoutes[team] = spawns[team].map((spawn, spawnIndex) => [
      { id: 'baixa', layer: 'canal', entry: rampaBaixa[team][spawnIndex], conflict: { x: sx * 1.4, z: 11 } },
      { id: 'margem', layer: 'rua', entry: { x: sx * 13.65, z: spawn.z }, conflict: { x: sx * 5.9, z: 11 } },
      { id: 'alta', layer: 'laje', entry: { x: sx * 13.6, z: PASS.z }, conflict: { x: sx * 4.6, z: PASS.z } },
    ]);
  }

  /* ===================== CTF — 4 BANDEIRAS ===================== */
  const ctfPoints = [
    { id: 'R', label: 'OESTE',   x: -13.65, z: -15 },
    { id: 'C', label: 'PONTE C', x: -4,  z: 8 },
    { id: 'P', label: 'LESTE',   x: 13.65,  z: 15 },
    { id: 'B', label: 'PONTE N', x: 4,   z: -22 },
  ];

  /* ===================== ARSENAL ===================== */
  const gmat = lam({ color: 0x20242a });
  const place = (kind, x, z) => { const y = groundHeightAt(x, z); const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.0), gmat); m.userData.nonSolidSurface = true; m.position.set(x, y + 0.1, z); m.castShadow = true; root.add(m); pickups.push({ x, z, kind, weapon: kind, readyAt: 0, mesh: m }); };
  // margem leste
  /* O arsenal MUDOU DE EIXO junto com a planta: os x antigos (8, 10, 12, 15, 18)
     caíam onde agora há fileira A (6,8-12,4) e fileira B (14,2-19). Arma dentro de
     parede é arma que ninguém pega. Os novos x são os três eixos andáveis da margem
     — passeio da beira (5,9), beco 1 (13,3) e rua do spawn (20,8) — mais duas no
     FUNDO DO CANAL, que é a rota nova e precisava de motivo para se descer nela. */
  place('ak', 13.65, -28);   place('m4', 5.9, -15);
  place('shotgun', 13.65, 0); place('mp5', 5.9, 12);
  place('awp', 21.0, -5);   place('deagle', 5.9, 28);
  // margem oeste
  place('ak', -13.65, 28);   place('m4', -5.9, 15);
  place('shotgun', -13.65, 0); place('mp5', -13.65, -15);
  place('sks', -21.0, 15);  place('deagle', -5.9, -28);
  // pontes e fundo do canal
  place('mp5', 0, -22);     place('mp5', 0, 22);
  /* VM14: no fundo do canal (-1,75 m) a cláusula abaixoDoPiso reprovava as duas.
     Ficam nas cabeceiras das pontes, coladas na descida — o motivo de descer continua. */
  place('sks', 2.2, -22);  place('awp', -2.2, 22);

  /* PB (carros) e IB (caixas instanciadas) viram occluders: são a malha visível com
     colisor — sem isto a bala atravessava carro e palafita que o corpo respeita. */
  const _antesBatch = new Set(root.children);
  /* Vegetação de beira e chão (BUG-72). Fica aqui e não junto dos GRAMA_SPOTS porque
     depende do `groundHeightAt` — plantar antes dele é plantar no ar. */
  {
    const ehPonte = (z) => [-22, 0, 22].some((bz) => Math.abs(z - bz) < 2.6);
    // beira da água: taboa e taioba são plantas de brejo — a "grama realista" do pedido
    let n = 0;
    for (const lado of [-1, 1]) {
      for (let z = -37; z <= 37; z += 2.9) {
        if (ehPonte(z)) continue;
        if (RAMPAS.some((r) => r.lado === lado && z > Math.min(r.zAlto, r.zBaixo) - 1 && z < Math.max(r.zAlto, r.zBaixo) + 1)) continue;
        const id = (n % 3 === 0) ? 'planta_corrego_taioba' : 'planta_corrego_taboa';
        plantar(id, { x: lado * (3.18 + (n % 3) * 0.12), z, ry: (n * 1.911) % 6.283,
          targetH: id === 'planta_corrego_taboa' ? 1.05 + (n % 3) * 0.16 : 0.62 + (n % 2) * 0.1 });
        n++;
      }
    }
    /* Grade difusa em 2,0/2,4 m reduz GLBs de ~4 mil tris sem remover os 26 tufos autorais;
       diagnóstico causal e A/B: docs/reports/CORREGO-ROTA-BAIXA-R1.md. */
    let espalhados = 0;
    const passoChao = LOWQ ? 2.4 : 2.0;
    for (let gx = -HALF_X + 1.2; gx <= HALF_X - 1.2; gx += passoChao) {
      for (let gz = -HALF_Z + 1.2; gz <= HALF_Z - 1.2; gz += passoChao) {
        const k = Math.abs(Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453);
        const x = gx + ((k % 1) - 0.5) * 0.95;
        const z = gz + (((k * 7.13) % 1) - 0.5) * 0.95;
        if (Math.abs(x) <= CORREGO_X1 + 0.4) continue;         // canal, rampas e passeio da beira
        if (ehPonte(z) && Math.abs(x) <= CORREGO_W) continue;
        if (Math.abs(groundHeightAt(x, z)) > 0.06) continue;    // só a rua; nada de telhado ou rampa
        if (SOBRADOS.some((S) => Math.abs(x - S.x) < S.w / 2 + 0.3 && Math.abs(z - S.z) < S.d / 2 + 0.3)) continue;
        const id = GRAMA_IDS[espalhados % GRAMA_IDS.length];
        if (!PB.add(id, { x, z, targetH: 0.16 + ((k * 3.7) % 1) * 0.13, ry: ((k * 11.3) % 1) * 6.283 })) break;
        espalhados++;
      }
    }
    if (typeof window !== 'undefined' && new URLSearchParams(location.search).has('debug'))
      console.info(`[corrego] vegetação: ${gramaServida.length} peças plantadas, ${espalhados} tufos de chão instanciados`);
  }

  PB.build(root);
  SKIRT.build(root);
  /* LOTE ESTÁTICO — toda a alvenaria vira ~1 malha por material; as malhas entram em
     `occluders` para bala e MAP4 continuarem batendo em superfície de verdade. */
  for (const m of SB.build(root)) occluders.push(m);
  IB.build(root);
  for (const c of root.children) if (!_antesBatch.has(c) && c.isInstancedMesh) {
    const ms = Array.isArray(c.material) ? c.material : [c.material];
    if (ms.every((m) => m && m.transparent && (m.opacity === undefined || m.opacity < 0.9))) continue;   // vidro de GLB não é superfície (mesma doutrina do gate)
    occluders.push(c);
  }

  // A pintura é um plano sem colisão; o muro preserva a superfície física.
  // Contrato arte única (SURVEY4): 1 aplicação, repeat 1,1 — régua tools/eval/corrego-graffiti-mount-check.mjs.
  if (TEX.pixo) {
    const suporte = criarSuporteGrafite(root);
    for (const [lado, z] of [[1, -28]]) {
      // A faixa 3,4–7 m fica acima dos beirais da fileira C e dentro do muro.
      const piece = { x: lado * (HALF_X - .25 - .012), y: 5.2, z,
        ry: -lado * Math.PI / 2, w: 6, h: 3.6 };
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(piece.w, piece.h), TEX.pixo);
      mesh.position.set(piece.x, piece.y, piece.z); mesh.rotation.y = piece.ry;
      mesh.updateMatrixWorld(true);
      const drawn = retanguloGrafiteDesenhado(mesh.geometry, mesh.matrixWorld);
      if (!suporte(piece) || !drawn || !suporte(drawn)) { mesh.geometry.dispose(); continue; }
      mesh.userData.graffitiArquivo = '/img/textures/corrego_streetart_pixo.webp';
      mesh.name = 'decal:corrego_streetart_pixo.webp';
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  }

  /* ===================== GRAFFITI ===================== */
  const D_PIXO = decalIds(T, ['folha-pixaca-01.png', 'folha-pixaca-02.png', 'folha-pixaca-03.png', 'folha-pixaca-04.png', 'folha-pixaca-05.png']);
  const D_THROW = decalIds(T, ['folha-throwu-01.png', 'folha-throwu-02.png', 'folha-throwu-03.png', 'folha-throwu-04.png', 'folha-throwu-05.png']);
  const D_TAG = decalIds(T, ['tag-fina.png', 'tag-flop.png', 'tag-larga.png', 'tag-money.png']);
  const D_MURAL = decalIds(T, ['or-mitico-mural.png', 'or-graf-treta.png', 'personagem-muro.png']);
  const D_CARA = decalIds(T, ['caras-cartoon-02.png', 'caras-cartoon-05.png', 'caras-cartoon-08.png']);
  const D_LAMBE = decalIds(T, ['cartaz-america-latina.png', 'cartaz-medo.png', 'cartaz-neutro.png']);
  const D_PERSO = decalIds(T, ['folha-person-01.png', 'folha-person-03.png']);
  const D_CARTAZERA = decalIds(T, ['folha-lambes.png', 'folha-stenci.png']);
  const D_ADESIVO = decalIds(T, ['tags-treino-01.png', 'tags-treino-02.png', 'tags-treino-03.png']);
  grafitar({
    id: 'corrego',
    root, T, waypoints: nodes, seed: 13007, passo: 0.95, alcance: 9, cobre: 0.025, minLarg: 0.3,
    /* ZONA LIMPA nos oito largos de spawn: a fileira C virou a parede mais próxima de
       todo spawn — pixo colado no rosto no segundo zero é a reclamação. */
    limpo: [-25, -5, 15, 35].flatMap((z) => [
      { x0: 18.0, x1: HALF_X, z0: z - 4.5, z1: z + 4.5 },
      { x0: -HALF_X, x1: -18.0, z0: z - 4.5, z1: z + 4.5 },
    ]),
    murais: { texturas: (T && T.muraisHom) || [], nomes: (T && T.muraisHomNomes) || [], seed: 13, separacao: 15 },
    bandas: [
      /* chance 30 → 12: o cartaz era a banda mais frequente e a que o dono nomeou
         ("CHEIO DE POSTER") — cai para ~1 em 8 âncoras; as outras bandas ficam. */
      { y0: 0.4, y1: 2.6, larg: 1.9, alturas: [1.5, 1.15, 0.85], chance: 12, fonte: 'poster',
        pool: ((T && T.posterFiles) || []).map((nome, i) => [nome, i]).filter(([nome]) => !['DOLLYNHO.png','despisque-leao.jpg','ashtar-meme.jpg','ashtar.png'].includes(nome)).map(([,i]) => i) },
      { y0: 0.25, y1: 2.35, larg: 3.6, alturas: [2.0, 1.5, 1.1, 0.8, 0.6], chance: 45,
        pool: D_PIXO.concat(D_THROW, D_TAG, D_CARTAZERA, D_LAMBE, D_PERSO) },
      { y0: 2.3, y1: 4.3, larg: 4.4, alturas: [1.9, 1.4, 1.0], chance: 38,
        pool: D_MURAL.concat(D_CARA, D_PERSO, D_THROW) },
      { y0: 0.3, y1: 2.9, larg: 1.7, alturas: [0.95, 0.7, 0.5, 0.38], chance: 28, planura: 0.5,
        pool: D_TAG.concat(D_ADESIVO) },
    ],
  });

  const ambience = createFavelaAmbience(root, {
    map: 'corrego', low: LOWQ,
    rats: [
      { pos: [-16.95, groundHeightAt(-16.95, -2.25), -2.25], to: [-16.45, groundHeightAt(-16.45, -1.55), -1.55], phase: .2 },
      { pos: [-16.95, groundHeightAt(-16.95, -2.85), -2.85], to: [-17.55, groundHeightAt(-17.55, -3.35), -3.35], phase: 1.37 },
      { pos: [-17.35, groundHeightAt(-17.35, -1.95), -1.95], to: [-18.05, groundHeightAt(-18.05, -1.5), -1.5], phase: 2.54 },
      { pos: [17.5, groundHeightAt(17.5, 16.6), 16.6], to: [18.25, groundHeightAt(18.25, 17.4), 17.4], phase: 3.2 },
    ],
    /* vida 1: barata de esgoto na margem do córrego (fauna 2, Mint + dart do rato) */
    cockroaches: [
      { pos: [-16.6, groundHeightAt(-16.6, -2.5), -2.5], to: [-16.1, groundHeightAt(-16.1, -1.9), -1.9], phase: 1.1 },
      { pos: [17.2, groundHeightAt(17.2, 17.1), 17.1], to: [17.9, groundHeightAt(17.9, 17.8), 17.8], phase: 2.7 },
    ],
    pigeons: [
      { mode: 'ground', pos: [8.2, groundHeightAt(8.2, -15), -15], phase: .6 },
      { mode: 'ground', pos: [6.6, groundHeightAt(6.6, -13.6), -13.6], phase: 1.3 },
    ],
    cats: [{ assetId: 'escadaoCat', contactShadow: true, turnRate: 6, speed: { walk: .55, flee: 1.5 }, heightAt: groundHeightAt,
      pos: [12, groundHeightAt(12, 8), 8], to: [12, groundHeightAt(12, 10), 10], phase: .9,
      fleeArea: { minX: 11.4, maxX: 12.4, minZ: 7.4, maxZ: 10.6 } }],
    chickens: [{ assetId: 'sertaoHen', contactShadow: true, turnRate: 6, heightAt: groundHeightAt,
      pos: [10.5, groundHeightAt(10.5, 12), 12], to: [12, groundHeightAt(12, 13.5), 13.5], phase: 2.2,
      fleeArea: { minX: 10, maxX: 12.5, minZ: 11.5, maxZ: 14 } }],
  });

  /* Vida de céu (skylife.js): o córrego não tinha nada acima da linha dos telhados.
     Pipas ficam sobre as MARGENS, não sobre o canal — quem solta está no quintal. */
  const skyLife = createSkyLife(root, {
    map: 'corrego', low: LOWQ,
    kites: [
      { pos: [-14, 17, -26], scale: .95, phase: .3 },
      { pos: [-9.5, 21, -12], scale: 1.1, phase: 1.9 },
      { pos: [12, 18, -19], scale: .85, phase: 3.1 },
      { pos: [16.5, 22, 4], scale: 1.05, phase: 4.4 },
      { pos: [-17, 19, 14], scale: .9, phase: 5.6 },
      { pos: [10, 16, 24], scale: 1, phase: 2.5 },
      { pos: [-11, 23, 31], scale: .88, phase: 6.2 },
    ],
    helicopters: [{ center: [0, 41, 0], radius: 52, speed: .13, phase: 2.1 }],
    // araras: a presença aérea que a v2.1 tirou, agora com asa que bate de verdade
    birds: [
      { center: [-4, 27, -8], radius: 26, speed: .30, phase: 0, scale: 1 },
      { center: [-4, 29, -8], radius: 29, speed: .27, phase: 1.15, scale: .92 },
      { center: [-4, 25, -8], radius: 23, speed: .33, phase: 2.4, scale: .86 },
    ],
  });

  const slowAt = (x, z) => Math.abs(z) >= HALF_Z - 6 && Math.abs(x) <= CORREGO_W / 2 + 2;
  // Mesma altura e projeção da lâmina criada por createWater.
  const waterSurfaceAt = (x, z, y) =>
    (Math.abs(x) <= CANAL_ABERTURA / 2 && Math.abs(z) <= HALF_Z
      && (y === undefined || y <= CANAL_AGUA + 0.05)) ? CANAL_AGUA : null;

  return {
    root, colliders, occluders, decalSolids: [root], groundHeightAt, slowAt, waterSurfaceAt, spawns, sun, hemi, pickups, ctfPoints, ambience,sound:{loops:[{src:AMB_LOOPS.corrego,pos:[0,.3,-37],radius:15,vol:.45},{src:AMB_LOOPS.corrego,pos:[0,.3,37],radius:15,vol:.45},{src:AMB_LOOPS.cidade,pos:[0,3,0],radius:70,vol:.18}],bioma:'favela'}, propEscala,
    skyLife,
    update(dt, time) { aguaCorrego.update(dt); skyLife.update(dt, time); },
    waypoints: { nodes, adj }, nearestWaypoint, findPath,
    sobrados: SOBRADOS, janelas, pranchas: PRANCHAS, tampos: TAMPOS, vigasDiagonais,
    tacticalRoutes, tacticalCover,
    gramaSpots: GRAMA_SPOTS, gramaServida,
    bounds: { minX: -HALF_X + 0.5, maxX: HALF_X - 0.5, minZ: -HALF_Z + 0.5, maxZ: HALF_Z - 0.5 },
  };
}
