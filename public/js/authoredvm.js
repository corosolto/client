import * as THREE from 'three';
import { ownVmResource, isVmResource } from './vmownership.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { adsEfetivo, authoredFrameFor, VM_FAMILY, VM_WEAPON, VM_FABRICA } from './data/vmconfig.js';
import { VM_RUNTIME } from './vmlaunch.js';
import { GOLDEN_VER } from './data/goldenver.js';
import { FAMILY_VER } from './data/weaponver.js';
import { VM_BYTES } from './data/vmbytes.js';
import { VM_FABRICA_BYTES } from './data/vmfabrica.js';
import { SHARED_VER } from './data/vmsharedver.js';
import { attachMintWeapon, mintPointWorld, mintPointScene } from './vmweapon.js';
import { attachGoldenBarrel } from './golden-barrel.js';
import { aplainarFaces, limparMaterial, limparTexturas, mostrarPecaDeRecarga } from './vm-retoque.js';
export { limparTexturas };
import { corrigirArma, corrigirGranada } from './vm-mao.js';
import { VmRecoil } from './vmrecoil.js';
import { weaponCFG } from './weapons.js';
import { applyTeamHandMaterial, refreshTeamHands, handLayoutOfMesh, registrarRelevoDaMao } from './vmhands.js';
import { extendSleeveOpenings, capSleeveOpenings, SLEEVE_MATERIAL } from './vmsleeve.js';
import { applyWeaponSkinCandidate } from './weapon-skins.js';
import { aplicarKit } from './vm-kit.js';
import { approach, VM_TIMES } from './springs.js';

const DEG2RAD = Math.PI / 180;

// Contrato do catálogo KINEMATION: binários licenciados ficam no armazenamento privado.
// O mapa arma→família vem de data/vmconfig.js, a fonte única do viewmodel autorado.
export const AUTHORED_VM_MODELS = Object.freeze(Object.fromEntries(
  Object.entries(VM_WEAPON).map(([weapon, config]) => [weapon, config.family]),
));

const CATALOG_VERSION = 'paid-aaa-3';
// Compartilhados (atlas, general, recoil, trilhas gs/rt) versionam pelos bytes: BUG-157.
const sharedUrl = (name) => `/private-assets/viewmodels/${name}?v=${SHARED_VER[name] || 'sem-versao'}`;
const NODE_RUNTIME = typeof process !== 'undefined' && Boolean(process.versions?.node);
export const AUTHORED_VM_URLS = Object.freeze(Object.fromEntries(
  [...new Set([...Object.values(AUTHORED_VM_MODELS), 'grenade'])]
    .map((family) => [family, `/private-assets/viewmodels/${family}/${family}-runtime.glb?v=${FAMILY_VER[family] || CATALOG_VERSION}`]),
));


/* RÉGUA:asset-pago-resiliência início — `tools/eval/asset-pago-resiliencia-check.mjs`
   EXTRAI daqui até o marcador de fim e roda estas funções num vm com `fetch` e relógio
   falsos. Mexeu no retry sem mexer aqui? A régua lê o código novo, não uma cópia. */
/* Resiliência dos assets pagos (#720/#736): o edge responde 522 quando a origem
   demora e a conexão do jogador morre em "Failed to fetch". Falha de DISPONIBILIDADE
   não é crash de launch: retry curto com teto por tentativa (conexão morta não segura
   o boot) e nenhuma substituição por geometria legada; telemetria de evento — nunca console.error,
   que vira linha no js_error e issue automática (crash-fix.yml). */
const REDE_TRANSITORIA = /failed to fetch|networkerror|load failed|signal timed out|aborted|\bstall\b|responded with (?:5\d\d|429)/i;
const atrasoRede = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function degradouAssetPago(asset, motivo) {
  const texto = String(motivo?.message || motivo || '?');
  console.warn(`[vm-pago] ${asset} indisponível — sem substituição por geometria legada (${texto})`);
  // Mesmo contrato do `webgl_degradado` (glcontext.js): sinal de disponibilidade no
  // analytics, fora da cota de exceção do js_error.
  try {
    if (typeof window !== 'undefined' && window.va) window.va('event', { name: 'vm_degradado', data: { asset, motivo: texto.slice(0, 140) } });
  } catch { /* analytics nunca derruba o jogo */ }
}
function comTetoTentativa(promessa, ms) {
  let timer;
  const teto = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`stall: sem resposta em ${ms}ms`)), ms);
  });
  return Promise.race([promessa, teto]).finally(() => clearTimeout(timer));
}
async function pagoComRetry(asset, baixa, { tentativas = 3, tetoMs = 45000 } = {}) {
  for (let tentativa = 1; ; tentativa += 1) {
    try {
      return await comTetoTentativa(baixa(), tetoMs);
    } catch (error) {
      if (tentativa >= tentativas || !REDE_TRANSITORIA.test(String(error?.message || error))) throw error;
      await atrasoRede(400 * 2 ** (tentativa - 1));
    }
  }
}
/* RÉGUA:asset-pago-resiliência fim */

// ?vmfonte=goldsrc: viewmodel dos moldes CS 1.6 (CC0, FONTE.md) com a arma
// Mint; ?cs16=1 é o atalho que liga todas as famílias + a fonte de uma vez.
const _QS = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
// A revisão de skin usa o modelo Mint integral: ele carrega a pintura e o brasão no receptor.
// O viewmodel autorado tem outra topologia e esconderia justamente o brasão que está sob revisão.
const WEAPON_SKIN_REVIEW = _QS?.get('debug') === '1' && !!_QS?.get('weaponskin');
export const AUTHORED_VM_ENABLED = VM_RUNTIME.active && !WEAPON_SKIN_REVIEW;
const CS16_TUDO = AUTHORED_VM_ENABLED && _QS?.get('cs16') === '1';
// ?vmfonte=retarget (?rt=1): braços pagos sobre movimento CS 1.6 retargetado.
// Evidência e custo da escolha: docs/reports/GOLDEN-AK-DECISION.md.
const RETARGET_TUDO = AUTHORED_VM_ENABLED && _QS?.get('rt') === '1';
const VM_FONTE = RETARGET_TUDO ? 'retarget' : CS16_TUDO ? 'goldsrc' : (_QS?.get('vmfonte') || '');
const GOLDEN_VM = _QS?.get('vmgolden') !== '0';
// Revisão: ?vmgolden=ak serve a golden da arma sem mexer no `golden` do vmconfig.
const GOLDEN_QS = new Set((_QS?.get('vmgolden') || '').split(',').filter((w) => GOLDEN_VER[w]));
const GOLDEN_ADS = AUTHORED_VM_ENABLED && _QS?.get('vmgoldenads') !== '0';
const PRIME_VM = _QS?.get('vmprime') !== '0';
// ADS 1P pela linha de mira (adsEfetivo em vmconfig.js); ?ads1pfix=0 volta ao foco.
const ADS1P_FIX = _QS?.get('ads1pfix') !== '0';
// ?vmlocomotion=0: kill-switch do gait/sway 1P para A/B sem deploy (espírito ?vmkick).
const VM_LOCOMOTION = _QS?.get('vmlocomotion') !== '0';
// ?vmpeso=0 desliga o peso da arma no giro e no ar (docs/visual-consistency/PESO-1P.md).
const VM_PESO = _QS?.get('vmpeso') !== '0';
// ?vmmao=0 volta à pose do pacote (A/B da pega).
const MAO_ON = _QS?.get('vmmao') !== '0';
// ?vmkit=0 volta ao material liso do GLB (A/B); o ladrilho leve acompanha a qualidade baixa.
const KIT_ON = _QS?.get('vmkit') !== '0';
const KIT_LEVE = () => { try { return JSON.parse(localStorage.getItem('awpbr_settings') || '{}').quality === 'low'; } catch { return false; } };
// Mão direita em repouso, no espaço do mount: só arma listada tem peso.
const PUNHO_1P = Object.freeze({ ak: [0.80, -0.68, -0.66] });

// Fail-closed: sem a chave (ou revisão) tudo permanece no legado; `vmready`/`vmweapon`
// só abrem armas numa sessão de revisão.
const AUTHORED_KILLED = !AUTHORED_VM_ENABLED;

// Cache de GLTF parseado no nível do módulo: o preload do boot aquece aqui e
// _loadFamily consome clone — o mesmo download serve qualquer instância de Game.
const GLTF_CACHE = new Map();
let skeletonClonePromise = null;
export function acceptsAuthoredLoad({ request, activeRequest, key, activeKey, utility = false }) {
  return request === activeRequest && key === activeKey && !utility;
}
/* GLB pago pode vir comprimido com meshopt (ak-hires.glb, rota gold#ak): sem o decoder o parse explode e a família morre — AK invisível em 1ª pessoa. Decoder do vendor via import dinâmico. */
let meshoptDecoderPromise = null;
const meshoptDecoder = () => (meshoptDecoderPromise ||= import('../vendor/meshopt_decoder.module.js').then((m) => m.MeshoptDecoder).catch(() => null));
const vmLoader = async () => {
  const loader = new GLTFLoader();
  const decoder = await meshoptDecoder();
  if (decoder) loader.setMeshoptDecoder(decoder);
  return loader;
};
function loadFamilyGltf(key) {
  if (!GLTF_CACHE.has(key)) {
    GLTF_CACHE.set(key, pagoComRetry(key, () => vmLoader().then((loader) => loader.loadAsync(urlForKey(key)))).then(async (gltf) => {
      await limparTexturas(gltf.scene);
      return gltf;
    }).catch((error) => {
      GLTF_CACHE.delete(key);
      throw error;
    }));
  }
  return GLTF_CACHE.get(key);
}
function skeletonCloneOf(scene) {
  if (!skeletonClonePromise) {
    skeletonClonePromise = import('three/addons/utils/SkeletonUtils.js').then((m) => m.clone);
  }
  return skeletonClonePromise.then((clone) => clone(scene));
}
// Texturas de braço saem UMA vez de shared/ (o GLB de família leva placeholder
// 1×1 com o mesmo nome); religadas por nome de material no load — fim dos 23 MB.
const SHARED_ARM_TEXTURES = Object.freeze([
  'T_Arm01_B', 'T_Arm01_N', 'T_Arm01_ORM',
  'T_Cloth01_B', 'T_Cloth01_N', 'T_Cloth01_ORM',
  'T_Glove01_B', 'T_Glove01_N', 'T_Glove01_ORM',
]);
const MATERIAL_TEXTURE_BASE = Object.freeze({ Hand: 'T_Arm01', Glove: 'T_Glove01', Cloth: 'T_Cloth01' });
let sharedArmPromise = null;
function sharedArmTextures() {
  if (NODE_RUNTIME || AUTHORED_KILLED) return Promise.resolve(null);
  if (!sharedArmPromise) {
    const loader = new THREE.TextureLoader();
    sharedArmPromise = Promise.all(SHARED_ARM_TEXTURES.map((name) => pagoComRetry(`shared/${name}.webp`,
      () => loader.loadAsync(sharedUrl(`shared/${name}.webp`)), { tetoMs: 15000 })
      .then((texture) => {
        texture.name = name;
        texture.flipY = false;
        texture.colorSpace = name.endsWith('_B') ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 4;
        return [name, texture];
      })))
      .then((pairs) => new Map(pairs))
      .catch((error) => {
        degradouAssetPago('texturas de braço (shared/)', error);
        return null;
      });
  }
  return sharedArmPromise;
}
// O relevo é acabamento: rede ruim devolve a luva lisa, nunca segura a arma.
const relevoDaMao = () => Promise.race([sharedArmTextures(), atrasoRede(1500)]).then((shared) => registrarRelevoDaMao(shared));
function bindSharedArmTextures(handMeshes, shared) {
  if (!shared) return;
  for (const mesh of handMeshes) {
    for (const material of materialsOf(mesh)) {
      if (material?.userData.teamHands) continue; // acabamento do time, não PBR de outro par de luvas
      const kind = /CoroSolto_FP_(Hand|Glove|Cloth)/.exec(material?.name || '')?.[1];
      if (!kind) continue;
      const base = MATERIAL_TEXTURE_BASE[kind];
      material.map = shared.get(`${base}_B`) || material.map;
      material.normalMap = shared.get(`${base}_N`) || material.normalMap;
      const orm = shared.get(`${base}_ORM`);
      if (orm) {
        material.metalnessMap = orm;
        material.roughnessMap = orm;
      }
      material.needsUpdate = true;
    }
  }
}

// Só o `equip_rifle` daqui é usado, e só por fuzil cujo pacote não traz o seu: são 8 MB,
// baixados quando essa arma aparece. Tracks por NOME de bone: o rig UE é o mesmo.
const precisaDoGeral = (family, gltf) => Boolean(VM_FAMILY[family]?.cs16) && VM_FAMILY[family].equip !== 'pistol'
  && !gltf.animations.some((clip) => clipKey(clip.name) === 'equip_rifle');
let generalMotionsPromise = null;
function generalMotions() {
  if (NODE_RUNTIME || AUTHORED_KILLED) return Promise.resolve(null);
  if (!generalMotionsPromise) {
    generalMotionsPromise = pagoComRetry('shared/general-runtime.glb',
      () => vmLoader().then((loader) => loader.loadAsync(sharedUrl('shared/general-runtime.glb'))))
      .then((gltf) => new Map(gltf.animations.map((clip) => [clip.name, clip])))
      .catch((error) => {
        degradouAssetPago('general-runtime.glb', error);
        return null;
      });
  }
  return generalMotionsPromise;
}

// Parâmetros de recuo extraídos do pack (recoil.json) — um fetch por sessão.
let recoilParamsPromise = null;
function recoilParams() {
  if (NODE_RUNTIME || AUTHORED_KILLED) return Promise.resolve(null);
  if (!recoilParamsPromise) {
    recoilParamsPromise = pagoComRetry('recoil.json', () => fetch(sharedUrl('recoil.json'))
      .then((response) => {
        if (response.ok) return response.json();
        throw new Error(`fetch for ${sharedUrl('recoil.json')} responded with ${response.status}`);
      }), { tetoMs: 10000 })
      .then((data) => data?.families || null)
      .catch((error) => {
        degradouAssetPago('recoil.json', error);
        return null;
      });
  }
  return recoilParamsPromise;
}

// Aquecimento de famílias + texturas compartilhadas antes da partida (boot M4).
export function preloadAuthoredFamilies(keys = []) {
  if (NODE_RUNTIME || AUTHORED_KILLED) return Promise.resolve([]);
  return Promise.allSettled([
    sharedArmTextures(),
    recoilParams(),
    ...keys.filter((key) => urlForKey(key)).map(loadFamilyGltf),
  ]);
}

// Chaves que o boot deve esperar: as READY do loadout (arma assada tem chave
// própria — família#arma) + granada, se aberta.
// `pinturaNaFabrica` (vmconfig): a pintura fica na rota sem pintura e só troca o material.
const skinnedEntryKey = (weapon, weaponSkins) => weaponSkins?.[weapon] && GOLDEN_VER[weapon] && !VM_WEAPON[weapon]?.pinturaNaFabrica ? `gold#${weapon}` : entryKeyFor(weapon);
export function authoredBootFamilies(weaponIds = [], weaponSkins = null) {
  const keys = new Set(weaponIds.map((id) => skinnedEntryKey(id, weaponSkins)).filter(Boolean));
  if (!AUTHORED_KILLED && familyReady('grenade')) keys.add('grenade');
  return [...keys];
}

const _pivot = new THREE.Vector3();
const _pivotRotated = new THREE.Vector3();
const _pesoEuler = new THREE.Euler();
const _pesoQuat = new THREE.Quaternion();
const _adsQuat = new THREE.Quaternion();
const _adsAlign = new THREE.Quaternion();
const _adsBlend = new THREE.Quaternion();
const _adsForward = new THREE.Vector3();
const _ADS_AXIS = new THREE.Vector3(0, 0, -1);
const _ADS_ROLL = new THREE.Vector3(0, 0, 1);
const _adsRoll = new THREE.Quaternion();
const _arco = new THREE.Euler();
// Alguns clipes devolvem a peça escondida à pose de bind no último quadro, e o fade do idle a
// arrasta pela tela. Se um osso salta para longe do repouso, o clipe inteiro segura o quadro anterior.
const SALTO_FINAL_CM = 15;
const _distTrack = (a, i, b, j) => Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1], a[i + 2] - b[j + 2]);
const _quadroFinalCurto = ({ times }) => times.length > 2 && times[times.length - 1] - times[times.length - 2] <= 0.05;
export function semSaltoFinal(clip, idle) {
  const salta = clip.tracks.some((track) => {
    const repouso = idle?.tracks.find((t) => t.name === track.name)?.values;
    if (!repouso || !track.name.endsWith('.position') || !_quadroFinalCurto(track)) return false;
    const { values } = track, fim = values.length - 3, antes = fim - 3;
    return _distTrack(values, fim, values, antes) >= SALTO_FINAL_CM
      && _distTrack(values, fim, repouso, 0) > _distTrack(values, antes, repouso, 0);
  });
  if (!salta) return clip;
  return new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.map((track) => {
    if (!_quadroFinalCurto(track)) return track;
    const copia = track.clone(), passo = copia.getValueSize(), fim = copia.values.length - passo;
    copia.values.copyWithin(fim, fim - passo, fim);
    return copia;
  }));
}
// Pose de ADS autoral: clipe `ads` de um quadro (tools/viewmodels/prep/ads-pose.mjs) vira camada
// aditiva sobre o quadro 0 do idle, com peso = ADS; o mixer compõe e só reescreve o que mudou.
function adsActionOf(entry) {
  const clip = entry.clips.get('ads');
  const idle = entry.clips.get('idle');
  if (!clip || !idle || entry.golden) return null;
  // Trilha sem par no idle ficaria absoluta na camada aditiva (posição somada duas vezes).
  if (clip.tracks.some((t) => !idle.tracks.some((r) => r.name === t.name))) return null;
  const action = entry.mixer.clipAction(THREE.AnimationUtils.makeClipAdditive(clip.clone(), 0, idle));
  action.blendMode = THREE.AdditiveAnimationBlendMode;
  action.setEffectiveWeight(0);
  return action;
}
const HAND_MATERIAL = /CoroSolto_(?:FP_(?:Hand|Gloves?|Cloth)|Mandrake_Sleeves)/i;
// Moldes GoldSrc/retarget com materiais da linhagem metarig mantêm o acabamento próprio.
const HAND_MATERIAL_AK_LINEAGE = /CoroSolto_(?:FP_Gloves|Mandrake_Sleeves)/i;
const CLIP_ALIASES = Object.freeze({
  equip: 'equip_rifle', reload: 'reload_tactical', fire: 'shoot',
  reloadtactical: 'reload_tactical', reloadempty: 'reload_empty',
  reloadstart: 'reload_start', reloadloop: 'reload_loop', reloadend: 'reload_end',
  pumpempty: 'pump_empty',
});


// Portão de rollout: família só serve o jogo depois de `ready:true` no vmconfig.
// ?vmready=ak,pistol é o override DEV para calibrar/A-B sem abrir o portão no repo.
const READY_OVERRIDE = new Set(
  CS16_TUDO || RETARGET_TUDO
    ? Object.keys(VM_FAMILY)
    : (_QS?.get('vmready') || '').split(',').filter(Boolean));
// Candidato por arma: abre Mosin/SVD/SKS sem abrir as outras armas da mesma
// família. Continua subordinado ao portão global `vmauthored=1`.
const WEAPON_OVERRIDE = new Set((_QS?.get('vmweapon') || '').split(',').filter(Boolean));
// Lançamento serve a fábrica por padrão; ?vmfabrica=0 preserva comparação com o K.
// Em revisão, ?vmfabrica=ak,m4 ou =1 abre produtos sem alterar o lançamento.
const FABRICA_QS = (_QS?.get('vmfabrica') || '').split(',').filter(Boolean);
const fabricaAtiva = (weapon) => !AUTHORED_KILLED && Boolean(VM_FABRICA[weapon])
  && ((VM_RUNTIME.mode === 'lancamento' && !FABRICA_QS.includes('0'))
    || FABRICA_QS.includes('1') || FABRICA_QS.includes(weapon));
// Config efetiva da arma: a da fábrica quando o produto dela está em cena.
const cfgArma = (weapon) => (fabricaAtiva(weapon) ? VM_FABRICA[weapon] : VM_WEAPON[weapon]);
const familyReady = (family) => Boolean(family)
  && (VM_FAMILY[family]?.ready === true || READY_OVERRIDE.has(family));
// Portão por ARMA dentro da família (KNOWN-BUGS, rollout de 19/09): `ready:false`
// segura akm/m92 no legado com a família `ak` aberta. ?vmready= abre tudo, para A/B.
const weaponReady = (weapon, family) => VM_WEAPON[weapon]?.ready !== false || READY_OVERRIDE.has(family);
const familyFor = (weapon) => {
  if (AUTHORED_KILLED) return '';
  if (fabricaAtiva(weapon)) return VM_FABRICA[weapon].familia;
  const family = AUTHORED_VM_MODELS[weapon] || '';
  return (familyReady(family) && weaponReady(weapon, family)) || WEAPON_OVERRIDE.has(weapon) ? family : '';
};
// Arma "baked" tem GLB próprio (Mint assada dentro, offline): entry por ARMA.
const weaponBaked = (weapon) => VM_WEAPON[weapon]?.baked === true;
export const entryKeyFor = (weapon) => {
  const family = familyFor(weapon);
  if (!family) return '';
  if (VM_FONTE === 'retarget') return `rt#${weapon}`;
  if (VM_FONTE === 'goldsrc') return `gs#${weapon}`;
  // Golden marcada no vmconfig (hoje só a AK) vence o chassi da fábrica; `?vmgolden=0` devolve para A/B.
  if (GOLDEN_VM && (VM_WEAPON[weapon]?.golden === true || GOLDEN_QS.has(weapon))) return `gold#${weapon}`;
  if (fabricaAtiva(weapon)) return `fab#${weapon}`;
  return weaponBaked(weapon) ? `${family}#${weapon}` : family;
};
// Fonte que o runtime serve para a arma (revisão/QA/réguas): chave e URL. VL7 do eval:vm-launch.
export function vmFonteDe(weapon) {
  const chave = entryKeyFor(weapon);
  return { chave, url: chave ? urlForKey(chave) : '' };
}
const urlForKey = (key) => {
  if (key.startsWith('fab#')) {
    const weapon = key.slice(4);
    return `/private-assets/viewmodels/fabrica/${weapon}-fabrica.glb?v=${VM_FABRICA_BYTES[weapon] || 'sem-versao'}`;
  }
  if (key.startsWith('gold#')) {
    const weapon = key.slice(5);
    // Revisão pelos BYTES (data/goldenver.js, gerado). A string à mão congelava
    // e o navegador servia o GLB velho da mesma URL — BUG-157.
    const version = GOLDEN_VER[weapon] || 'sem-versao';
    return `/models/viewmodels/coro/${weapon}-hires.glb?v=${version}`;
  }
  if (key.startsWith('gs#') || key.startsWith('rt#')) {
    const dir = key.startsWith('rt#') ? 'retarget-vm' : 'goldsrc-vm';
    return sharedUrl(`${dir}/${key.slice(3)}-runtime.glb`);
  }
  if (key.includes('#')) {
    const [family, weapon] = key.split('#');
    // A versão deriva dos bytes para invalidar o cache após reassar uma arma.
    // Contrato: docs/reports/VIEWMODEL-PADRAO-FPS-PROFISSIONAL.md.
    const versao = VM_BYTES[weapon] || 'sem-versao';
    if (VM_WEAPON[weapon]?.runtime === 'family') return `/private-assets/viewmodels/${family}/${family}-runtime.glb?v=${versao}`;
    return `/private-assets/viewmodels/${family}/${weapon}-baked-runtime.glb?v=${versao}`;
  }
  return AUTHORED_VM_URLS[key];
};
// O `idle` do pacote da granada é o instante do arremesso, com a esquerda apontando o alvo.
// A espera guarda a direita dele e põe a esquerda onde o `throw_start` a encontra.
const ESPERA_NO_ARREMESSO = 0.1;
function esperaDaGranada({ clips, scene }) {
  const idle = clips.get('idle'), arremesso = clips.get('throw_start'), ombro = scene.getObjectByName('clavicle_l');
  if (!idle || !arremesso || !ombro) return null;
  const esquerda = new Set();
  ombro.traverse((osso) => esquerda.add(osso.name));
  return new THREE.AnimationClip(idle.name, idle.duration, idle.tracks.map((trilha) => {
    if (!esquerda.has(THREE.PropertyBinding.parseTrackName(trilha.name).nodeName)) return trilha;
    const doadora = arremesso.tracks.find((outra) => outra.name === trilha.name);
    if (!doadora) return trilha;
    return new doadora.constructor(trilha.name, [0], Array.from(doadora.createInterpolant().evaluate(ESPERA_NO_ARREMESSO)));
  }));
}

const clipKey = (name = '') => {
  const key = name.toLowerCase().replace(/[\s-]+/g, '_').replace(/_+/g, '_');
  return CLIP_ALIASES[key.replaceAll('_', '')] || key;
};
const materialsOf = (object) => Array.isArray(object.material) ? object.material : [object.material];

function tintHandMaterial(material, profile, legacy = false, layout = 'pistol') {
  if (!legacy) return applyTeamHandMaterial(material, profile, layout);
  // Preserva o tratamento antigo dos UVs GoldSrc/retarget até sua rodada própria.
  const copy = ownVmResource(material.clone());
  if (copy.color) {
    const skin = /CoroSolto_FP_Hand/i.test(copy.name);
    const glove = /CoroSolto_FP_Gloves?/i.test(copy.name);
    copy.color.set(skin ? profile.skin ?? 0xd19a72 : glove ? profile.accent ?? 0x202735 : profile.sleeve ?? 0x27364a);
    copy.color.lerp(new THREE.Color(0xffffff), skin ? 0 : glove ? 0.45 : 0.5);
  }
  copy.roughness = Math.max(0.48, copy.roughness ?? 0.6);
  copy.metalness = Math.min(0.08, copy.metalness ?? 0);
  copy.needsUpdate = true;
  return copy;
}

function cameraSpacePackage(gltf, profile, parent, family, sourceKey = '') {
  const scene = gltf.scene;
  scene.name = `paid_viewmodel_${family}`;
  scene.updateMatrixWorld(true);
  let authoredCamera = null;
  scene.traverse((object) => {
    if (!authoredCamera && object.isPerspectiveCamera) authoredCamera = object;
  });
  if (!authoredCamera) throw new Error(`${family}: embedded VIEWMODEL camera is missing`);
  authoredCamera.updateMatrixWorld(true);
  const cameraFov = authoredCamera.fov;
  const cameraAspect = authoredCamera.aspect;
  const cameraInverse = authoredCamera.matrixWorld.clone().invert();
  authoredCamera.removeFromParent();
  scene.applyMatrix4(cameraInverse);

  const molde = VM_FONTE === 'goldsrc' || VM_FONTE === 'retarget';
  const golden = sourceKey.startsWith('gold#');
  const fabrica = sourceKey.startsWith('fab#');
  const weaponId = sourceKey.split('#')[1] || '';
  // Retarget conserva frame neutro até a manga passar a régua; os demais
  // caminhos compartilham a composição canônica de data/vmconfig.js.
  const frame = authoredFrameFor(weaponId, family, sourceKey, cameraFov);

  const mount = new THREE.Group();
  mount.name = `paid_viewmodel_mount_${family}`;
  mount.add(scene);
  mount.position.set(frame.x, frame.y, frame.z);
  if (fabrica && frame.scale) mount.scale.setScalar(frame.scale);
  if (molde) {
    // espelho do cl_righthand: o molde cru é canhoto; det<0 exige DoubleSide.
    mount.scale.x = -1;
    scene.traverse((o) => { if (o.isMesh) materialsOf(o).forEach((m) => { if (m) m.side = THREE.DoubleSide; }); });
  }
  mount.visible = false;
  parent.add(mount);

  const handMeshes = [];
  const weaponMeshes = [];
  const idleClip = (gltf.animations || []).find((clip) => clipKey(clip.name) === 'idle') || null;
  const utilityModels = new Map();
  const caixaArma = new THREE.Box3();
  scene.traverse((object) => {
    const utility = /^UTILITY_(HE|FLASH|SMOKE)$/.exec(object.name);
    if (utility) {
      utilityModels.set(utility[1].toLowerCase(), object);
      object.visible = false;
    }
    if (!object.isMesh) return;
    object.frustumCulled = false;
    object.castShadow = false;
    object.receiveShadow = false;
    const hand = materialsOf(object).some((material) => HAND_MATERIAL.test(material?.name || ''));
    if (hand) {
      handMeshes.push(object);
      // Atlas de time por rig (K, L, A: vmhands.js); o molde GoldSrc/retarget fica no tint antigo.
      const layout = molde ? 'pistol' : handLayoutOfMesh(object);
      const tingivel = (material) => HAND_MATERIAL.test(material?.name || '') && Boolean(layout)
        && !(molde && HAND_MATERIAL_AK_LINEAGE.test(material?.name || ''));
      object.material = Array.isArray(object.material)
        ? object.material.map((material) => tingivel(material)
          ? tintHandMaterial(material, profile, molde, layout) : material)
        : (tingivel(object.material) ? tintHandMaterial(object.material, profile, molde, layout) : object.material);
      object.userData.authoredCharacterHand = profile.id || 'player';
      const mangaRuntime = !fabrica || VM_FABRICA[weaponId]?.manga !== false;
      if (!golden && !molde && mangaRuntime && materialsOf(object).some((m) => SLEEVE_MATERIAL.test(m?.name || ''))) extendSleeveOpenings(object, { space: mount, pose: { root: scene, clip: idleClip } });
      // Golden não aceita a EXTENSÃO (sai pelo lado errado): fecha a boca no lugar.
      // Kill-switch ?mangatampa=0. Régua: tools/eval/manga-tampa-check.mjs.
      if (golden && _QS?.get('mangatampa') !== '0' && /sleeve|manga|cloth/i.test(`${object.name} ${materialsOf(object).map((m) => m?.name).join(' ')}`)) capSleeveOpenings(object);
    } else {
      weaponMeshes.push(object);
      aplainarFaces(object);
      if (molde && !/MAG/i.test(object.name)) {
        object.updateWorldMatrix(true, false);
        caixaArma.expandByObject(object);
      }
      for (const material of materialsOf(object)) {
        if (!material) continue;
        if (fabrica) limparMaterial(material, weaponId);
        material.envMapIntensity = 0.85;
        material.needsUpdate = true;
      }
    }
  });
  const _dim = caixaArma.isEmpty() ? null : caixaArma.getSize(new THREE.Vector3());
  const weaponLength = _dim ? Math.max(_dim.x, _dim.y, _dim.z) : 0;
  // O molde CS 1.6 chega a ~23 unidades por metro. Reescala em torno da câmera
  // (na origem): a projeção não muda e frame, recuo e ADS voltam a valer metro.
  if (molde && weaponLength > 0) {
    const alvo = weaponCFG(sourceKey.split('#')[1]).len || 0.9;
    const k = weaponLength / alvo;
    if (k > 1.5) mount.scale.multiplyScalar(1 / k);
  }
  // golden: a câmera do GLB é a composição, salvo goldFrame (PT-38 a 60°, pistola-ref).
  // O clamp pelo fov da família só vale para o molde goldsrc/retarget.
  return {
    scene, mount, cameraFov: molde ? Math.max(cameraFov, frame.fov) : frame.fov, cameraAspect,
    frame, handMeshes, weaponMeshes, utilityModels,
  };
}

const GOLDEN_PAINT_BODY = Object.freeze({
  'gold#pistol': 'coro_solto_project_pistol',
  'gold#ak': 'coro_solto_project_ak_body',
  'gold#m4': 'coro_solto_project_ak_body',
  'gold#scar': 'coro_solto_project_ak_body',
});

/* Pintura usa body golden explícito sem criar wrap de montagem Mint; peças irmãs
   recebem o acabamento e somente o body recebe marcas. */
export function pecasDaPintura(entry) {
  let corpo = entry?.mint?.active;
  if (!corpo && entry?.golden && GOLDEN_PAINT_BODY[entry.key]) {
    const bodies = (entry.weaponMeshes || []).filter(mesh => mesh?.name === GOLDEN_PAINT_BODY[entry.key]);
    if (bodies.length === 1) [corpo] = bodies;
  }
  if (!corpo) return [];
  const irmas = [...(entry.weaponMeshes || []), ...(corpo.userData?.mintParts || [])];
  const fora = irmas.filter((peca) => peca && peca !== corpo && !corpo.getObjectById?.(peca.id));
  return [corpo, ...new Set(fora)];
}

/* Fábrica (X18): só o grupo da arma é pintado, nunca a rig das mãos. Boca/alça/cima da ficha
   (filhos do osso da arma) orientam padrão e marcas no espaço da arma 3P (referenceFrame). */
export function pinturaDaFabrica(entry) {
  const meshes = entry?.weaponMeshes || [];
  const corpo = meshes[0]?.parent;
  const { muzzle, sight, up } = entry?.sockets || {};
  const bone = sight?.parent;
  if (!corpo || meshes.some((mesh) => mesh.parent !== corpo) || !bone || muzzle?.parent !== bone || up?.parent !== bone) return null;
  let comMao = false;
  corpo.traverse((object) => { if ((entry.handMeshes || []).includes(object)) comMao = true; });
  if (comMao) return null;
  return { corpo, referencia: {
    bone, barrel: muzzle.position.clone().sub(sight.position), up: up.position.clone().sub(sight.position),
  } };
}

export class AuthoredViewModels {
  constructor(parent, onReady = null, profile = {}) {
    this.parent = parent;
    this.onReady = onReady;
    this.profile = profile;
    this.adsAmount = 0;
    this._ctx = {};
    this._gaitEnv = 0;
    this._gait = { x: 0, y: 0, rz: 0 };
    this._time = 0;
    this.recoil = new VmRecoil();
    this._recoilParams = null;
    this._recoilFamily = '';
    this.entries = new Map();
    this.pending = new Map();
    this.weapon = '';
    this.utility = null;
    this.held = null;
    this._utilityPrime = null;
    this._disposed = false;
    this._requestSerial = 0;
    this._activeRequest = 0;
  }

  setProfile(profile) {
    this.profile = profile;
    for (const entry of this.entries.values()) refreshTeamHands(entry.handMeshes, profile);
  }

  /* A pintura alcança a arma INTEIRA (ver pecasDaPintura): o corpo leva o material e as
     marcas; pente/ferrolho levam só o material, para o decalque não duplicar. */
  _applyWeaponSkin(entry, weaponId) {
    const skinId = this.profile.weaponSkins?.[weaponId];
    if (!skinId) return;
    if (entry.mint?.fabrica) {
      const fabrica = pinturaDaFabrica(entry);
      if (!fabrica) console.warn(`[viewmodel] ${entry.key}: pintura ${skinId} sem referência da ficha; arma sem pintura`);
      else if (fabrica.corpo.userData.weaponSkin !== skinId) applyWeaponSkinCandidate(fabrica.corpo, weaponId, skinId, { referencia: fabrica.referencia });
      return;
    }
    const pecas = pecasDaPintura(entry);
    for (let i = 0; i < pecas.length; i += 1) {
      const peca = pecas[i];
      if (peca.userData.weaponSkin === skinId) continue;
      applyWeaponSkinCandidate(peca, weaponId, skinId, { marcas: i === 0, patternReference: pecas[0] });
    }
  }

  async load() {
    // Famílias entram no primeiro uso; baixar as 15 no boot custaria mais de 300 MB.
    if (this.onReady) queueMicrotask(() => this.onReady(this));
    recoilParams().then((params) => {
      if (this._disposed || !params) return;
      this._recoilParams = params;
      this._applyRecoilFamily();
    });
    if (!NODE_RUNTIME && !AUTHORED_KILLED && familyReady('grenade')) {
      const prime = () => { if (!this._disposed) this._loadFamily('grenade'); };
      this._utilityPrime = typeof requestIdleCallback === 'function'
        ? requestIdleCallback(prime, { timeout: 2400 })
        : setTimeout(prime, 1400);
    }
    return this;
  }

  // Monta oculto (request -1) o pacote das outras armas do inventário: a 1ª troca não
  // mostra o legado enquanto clona o GLB (playtest 06/11, PT-38). ?vmprime=0 desliga.
  prime(ids = []) {
    if (!PRIME_VM || this._disposed) return;
    for (const id of ids) {
      const key = id ? this._keyFor(id) : '';
      if (key && !this.entries.has(key) && !this.pending.has(key)) this._loadFamily(key, -1);
    }
  }

  async _loadFamily(key, request = this._activeRequest) {
    if (NODE_RUNTIME || AUTHORED_KILLED) return null;
    if (!key || this.entries.has(key)) return this.entries.get(key) || null;
    if (this.pending.has(key)) return this.pending.get(key);
    // Chave goldsrc é `gs#<arma>`: família REAL vem da arma. Com 'gs' o
    // VM_FAMILY dava undefined e nada da família valia (31/08).
    const bruta = key.split('#')[0];
    const armaDaChave = key.includes('#') ? key.split('#')[1] : '';
    const family = bruta === 'fab' ? VM_FABRICA[armaDaChave]?.familia
      : (bruta === 'gs' || bruta === 'rt' || bruta === 'gold')
      ? (VM_WEAPON[armaDaChave]?.family || bruta) : bruta;
    const bakedWeapon = key.includes('#') ? key.split('#')[1] : '';
    const golden = key.startsWith('gold#');
    const legacyHands = key.startsWith('gs#') || key.startsWith('rt#');
    const pending = Promise.all([
      loadFamilyGltf(key),
      legacyHands ? sharedArmTextures() : golden ? Promise.resolve(null) : relevoDaMao(),
    ])
      .then(async ([gltf, shared]) => {
      if (this._disposed) return null;
      const general = !golden && precisaDoGeral(family, gltf) ? await generalMotions() : null;
      if (this._disposed) return null;
      // Clone do cache do módulo: o pacote é mutado (câmera removida, tint) e o
      // mesmo parse pode servir outra instância de Game depois.
      const scene = await skeletonCloneOf(gltf.scene);
      if (this._disposed) return null;
      const idle = gltf.animations.find((clip) => clipKey(clip.name) === 'idle');
      const crus = new Map(gltf.animations.map((clip) => [clipKey(clip.name), semSaltoFinal(clip, idle)]));
      const clips = MAO_ON && bruta === 'fab' ? corrigirArma(scene, crus, armaDaChave) : crus;
      if (KIT_ON && bruta === 'fab') {
        await aplicarKit(scene, armaDaChave, KIT_LEVE()).catch((erro) => console.warn('[viewmodel] kit de material', erro));
        if (this._disposed) return null;
      }
      const visual = cameraSpacePackage({ scene, animations: gltf.animations }, this.profile, this.parent, family, key);
      if (legacyHands) bindSharedArmTextures(visual.handMeshes, shared);
      const mixer = new THREE.AnimationMixer(visual.scene);
      const entry = {
        key, family, golden: key.startsWith('gold#'), ...visual, mixer, clips, action: null, queue: [], serial: 0,
        drawTime: 1, drawDuration: 0.32, muzzleLocal: null, ejectLocal: null,
        state: 'idle', stateUntil: 0, shootCycle: 0,
        pegas: MAO_ON && family === 'grenade' ? corrigirGranada(visual.utilityModels, clips) : null, esperas: new Map(),
      };
      mixer.addEventListener('finished', (event) => {
        if (event.action === entry.action) this._continue(entry);
      });
      entry.adsAction = adsActionOf(entry);
      this._setupGeneralMotion(entry, general);
      this.entries.set(key, entry);
      this.pending.delete(key);
      this._idle(entry);
      if (key.startsWith('fab#')) {
        // Fábrica: a arma É a do pack (política do BUG-75 revogada pelo dono em 23/09);
        // mira e boca vêm dos sockets da ficha do chassi.
        const raiz = visual.scene.getObjectByName(`SOCKET_WEAPON_${bakedWeapon.toUpperCase()}`);
        entry.mint = { active: raiz, wraps: new Map(), weaponId: bakedWeapon, fabrica: true };
        entry.sockets = {
          muzzle: visual.scene.getObjectByName('SOCKET_FAB_MUZZLE') || null,
          sight: visual.scene.getObjectByName('SOCKET_FAB_SIGHT') || null,
          up: visual.scene.getObjectByName('SOCKET_FAB_UP') || null,
          boca: visual.scene.getObjectByName('SOCKET_FAB_BARREL') || null,
        };
      } else if (bakedWeapon) {
        // Só MINT_WEAPON_* é wrap Mint; a golden já traz a arma final no próprio rig.
        // Reusar a primeira mesh aplicava material/enquadramento que ampliava a AK.
        const mint = visual.scene.getObjectByName(`MINT_WEAPON_${bakedWeapon.toUpperCase()}`);
        if (mint) entry.mint = { active: mint, wraps: new Map(), weaponId: bakedWeapon };
        entry.sockets = {
          muzzle: visual.scene.getObjectByName('SOCKET_MINT_MUZZLE') || null,
          sight: visual.scene.getObjectByName('SOCKET_MINT_SIGHT') || null,
        };
      } else if (family !== 'grenade') {
        // Identidade Mint montada ao vivo (famílias ainda não assadas).
        const owner = entryKeyFor(this.weapon) === key
          ? this.weapon
          : Object.keys(VM_WEAPON).find((id) => VM_WEAPON[id].family === family && !weaponBaked(id));
        if (owner) attachMintWeapon(entry, owner);
      }
      this._applyWeaponSkin(entry, entry.mint?.weaponId || bakedWeapon);
      attachGoldenBarrel(entry);
      // AK golden: ADS pela alça e massa medidas na malha (sonda-golden.mjs), fora de sockets/mint
      // independente da origem física de flash/tracer; conserva o enquadramento (§8.3).
      const mira = golden && GOLDEN_ADS && adsEfetivo(VM_WEAPON[bakedWeapon]?.ads, ADS1P_FIX)?.golden;
      if (mira) {
        const osso = visual.scene.getObjectByName(mira.osso);
        if (osso) {
          const ponto = (nome, p) => { const o = new THREE.Object3D(); o.name = nome; o.position.fromArray(p); osso.add(o); return o; };
          entry.adsSockets = {
            sight: ponto('SOCKET_GOLD_SIGHT', mira.alca),
            muzzle: ponto('SOCKET_GOLD_MASSA', mira.massa),
            up: ponto('SOCKET_GOLD_UP', mira.alca.map((c, k) => c + mira.cima[k] * 0.1)),
          };
        }
      }
      if (acceptsAuthoredLoad({ request, activeRequest: this._activeRequest, key,
        activeKey: this._keyFor(this.weapon), utility: Boolean(this.utility) })) {
        // Chegada tardia entra SUBINDO pelo arco de draw, nunca trocando no meio do idle.
        entry.mount.visible = true;
        this.draw(this.weapon);
      }
      console.info('[paid-viewmodel] ready', key, [...clips.keys()]);
      if (this.onReady) this.onReady(this);
      return entry;
    }).catch((error) => {
      this.pending.delete(key);
      // #720: 522 do edge aqui virava `console.error` -> linha no js_error -> issue
      // automática. Falha de disponibilidade mantém o viewmodel autorado oculto e avisa.
      degradouAssetPago(`família ${key}`, error);
      return null;
    });
    this.pending.set(key, pending);
    return pending;
  }

  _keyFor(id) { return skinnedEntryKey(id, this.profile.weaponSkins); }
  entry(id = this.weapon) { return this.entries.get(this._keyFor(id)); }
  active(id = this.weapon) { return Boolean(this.entry(id)); }
  // Estado corrente da máquina (cs16: um de idle|draw|reload|shoot1|shoot2|shoot3).
  state(id = this.weapon) { return this.entry(id)?.state || 'idle'; }
  fov(id = this.weapon, aspect = 16 / 9) { return this._fovDe(this.entry(id), aspect); }
  utilityFov(aspect = 16 / 9) { return this._fovDe(this.entries.get('grenade'), aspect); }
  _fovDe(entry, aspect) {
    // Espelho do vmFovForAspect: meia-tangente HORIZONTAL constante — o FOV autorado
    // parte do aspecto gravado pela câmera GLB e converte para o aspecto corrente.
    const authored = entry?.cameraFov;
    const v0 = ((Number.isFinite(authored) ? authored : 80) * Math.PI) / 180;
    const ref = entry?.cameraAspect || 16 / 9;
    const a = Number.isFinite(aspect) && aspect > 0 ? aspect : ref;
    const halfH = Math.atan(Math.tan(v0 / 2) * ref);
    return (2 * Math.atan(Math.tan(halfH) / a) * 180) / Math.PI;
  }

  setWeapon(id) {
    const previous = this.weapon;
    this.weapon = id;
    const request = ++this._requestSerial;
    this._activeRequest = request;
    const key = this._keyFor(id);
    const forcado = this.utility?.entry || this.held?.entry || null;
    for (const entry of this.entries.values()) {
      const visible = forcado ? entry === forcado : entry.key === key;
      // Entrada que sai de cena volta ao idle: fila/pose de reload não fica presa.
      if (!visible && entry.mount.visible) this._idle(entry);
      entry.mount.visible = visible;
    }
    if (!key) return false;
    const entry = this.entries.get(key);
    if (!entry) {
      this._loadFamily(key, request);
      return false;
    }
    if (previous !== id) this._idle(entry);
    if (entry.family !== 'grenade' && !key.includes('#')) attachMintWeapon(entry, id);
    this._applyWeaponSkin(entry, id);
    this._applyRecoilFamily();
    return true;
  }

  _applyRecoilFamily() {
    const family = familyFor(this.weapon);
    // A escala entra na chave: ak (golden) e akm (fábrica) dividem a família e não o coice.
    const scale = cfgArma(this.weapon)?.recoilScale ?? 1;
    const locScale = cfgArma(this.weapon)?.recoilLoc ?? scale;
    if (!family || !this._recoilParams || `${family}@${scale}@${locScale}` === this._recoilFamily) return;
    this._recoilFamily = `${family}@${scale}@${locScale}`;
    this.recoil.setFamily(this._recoilParams, family, scale, locScale);
  }

  setAim(id = this.weapon, amount = 0) {
    // Guarda o blend do botão direito; a pose de ADS entra no stack do mount (M6).
    this.adsAmount = Math.min(1, Math.max(0, Number(amount) || 0));
    return this.active(id);
  }
  // Gait 1P (P3 da METRICA): Lissajous 1:2 travado no stepPhase do som de passo;
  // ganhos, taus e limites com procedência em docs/visual-consistency/MOVIMENTO-1P.md.
  _stepGait(step, ctx) {
    // A guarda serve ao mutante fixture-sem-estado: sem ctor o estado falta como NaN
    // visível ao gate (mounts-finitos), não como crash.
    const gait = this._gait || (this._gait = { x: 0, y: 0, rz: 0 });
    if (!VM_LOCOMOTION) { gait.x = 0; gait.y = 0; gait.rz = 0; return; }
    const speed = Math.max(0, Number(ctx.speed) || 0);
    const want = (ctx.grounded === false || ctx.moving === false) ? 0 : Math.min(1, speed / 6.6);
    this._gaitEnv = approach(this._gaitEnv, want, want > this._gaitEnv ? 0.10 : VM_TIMES.bobStopTau, step);
    const phase = Number(ctx.stepPhase) || 0;
    const amp = this._gaitEnv * (1 - this.adsAmount);
    gait.x = Math.sin(phase) * 0.008 * amp;
    gait.y = Math.sin(phase * 2) * 0.010 * amp;
    gait.rz = Math.sin(phase) * 0.030 * amp;
  }

  // Reset de lifecycle (morte/respawn — MOVIMENTO-1P): a vida nova não herda envelope/fase.
  resetLocomotion() { this._gaitEnv = 0; this._gait = { x: 0, y: 0, rz: 0 }; }


  update(dt, ctx = {}) {
    const step = Math.min(0.05, Math.max(0, Number(dt) || 0));
    this._ctx = ctx;
    // Envelope sempre viva (porte de granada/mount oculto): sem estado perdido na volta.
    this._stepGait(step, ctx);
    if (this.utility) {
      const utility = this.utility;
      this._stepEntry(utility.entry, step);
      utility.elapsed += step;
      if (!utility.released && utility.elapsed >= utility.releaseAt) {
        utility.released = true;
        utility.onRelease?.();
      }
      if (utility.elapsed >= utility.duration) {
        // Ainda em porte (o jogador tem outra granada): o mount da utilidade continua.
        utility.entry.mount.visible = Boolean(this.held);
        this._idle(utility.entry);
        this.utility = null;
        if (!this.held) {
          const weaponEntry = this.entry();
          if (weaponEntry) weaponEntry.mount.visible = true;
        }
        if (this.onReady) this.onReady(this);
      }
      return;
    }
    const active = (this.held && !this.utility) ? this.held.entry : this.entry();
    // Estados por cadência (cs16: shoot1-3 e o draw procedural de pistola)
    // expiram pelo relógio do QC e voltam a idle — não há clipe para "terminar".
    if (active?.stateUntil && this._time >= active.stateUntil && /^(shoot|draw)/.test(active.state || '')) {
      active.state = 'idle';
      active.stateUntil = 0;
    }
    for (const entry of this.entries.values()) {
      if (entry === active && entry.mount.visible) continue;
      // Fila/ação pendente termina mesmo com o mount escondido — sem pose presa.
      if (entry.queue.length > 0 || (entry.action && !entry.action.paused)) this._stepEntry(entry, step);
    }
    if (!active?.mount.visible) return;
    if (active.adsAction) {
      // _idle pode ter parado todas as ações (stopAllAction): a camada volta a tocar aqui.
      if (!active.adsAction.isRunning()) active.adsAction.play();
      active.adsAction.setEffectiveWeight(this.adsAmount);
    }
    this._stepEntry(active, step);
    this._time += step;
    // Dono único do transform do mount: base ∘ arco de draw ∘ recuo (ADS: M6).
    let drawY = 0;
    let drawRx = 0;
    if (active.drawTime < active.drawDuration) {
      active.drawTime = Math.min(active.drawDuration, active.drawTime + step);
      const t = active.drawTime / active.drawDuration;
      const eased = 1 - Math.pow(1 - t, 3);
      drawY = THREE.MathUtils.lerp(-(active.frame.drawDrop ?? 0.22), 0, eased);
      drawRx = THREE.MathUtils.lerp(0.24, 0, eased);
    }
    const recoil = this.recoil.update(step, this.adsAmount);
    const baseRot = active.frame.rotDeg;
    active.mount.rotation.set(
      (baseRot ? baseRot[0] * DEG2RAD : 0) + drawRx + recoil.rx,
      (baseRot ? baseRot[1] * DEG2RAD : 0) + recoil.ry,
      (baseRot ? baseRot[2] * DEG2RAD : 0) + recoil.rz,
    );
    // Recuo gira em torno do pivô autoral: corrige a translação que a rotação
    // fora do pivô induziria (a coronha recua, o cano sobe — não o contrário).
    _pivot.set(recoil.pivot[0], recoil.pivot[1], recoil.pivot[2]);
    _pivotRotated.copy(_pivot).applyEuler(active.mount.rotation);
    active.mount.position.set(
      active.frame.x + recoil.px + (_pivot.x - _pivotRotated.x),
      active.frame.y + drawY + recoil.py + (_pivot.y - _pivotRotated.y),
      active.frame.z + recoil.pz + (_pivot.z - _pivotRotated.z),
    );
    // ADS (M6): o CANO fica colinear com o eixo óptico (rotação do mount) e só
    // então a alça MEDIDA desliza ao centro — não um ponto cruzando em diagonal.
    const ads = this.adsAmount;
    // ADS por ROTA: golden usa a tabela do PRÓPRIO piloto (unidades ~97 un/m; off/alívio
    // em metro da fábrica seria invisível).
    const lente = ctx.lente?.entry === active ? ctx.lente : null;   // luneta: a ocular vem ao olho (mira-lente.js)
    const adsConfig = lente?.ads || adsEfetivo((active.golden ? VM_WEAPON[this.weapon] : cfgArma(this.weapon))?.ads, ADS1P_FIX);
    const wrap = active.mint?.active || active.adsSockets?.sight;
    if (ads > 0.001 && adsConfig && wrap) {
      if (adsConfig.auto) {
        active.mount.updateWorldMatrix(true, true);
        // Golden: pontos de mira próprios (adsSockets); as outras armas leem sockets/mint.
        const alvo = lente || (active.adsSockets ? { sockets: active.adsSockets } : active);
        // Eixo do cano MEDIDO (boca − alça, ambos da malha Mint) — sem assumir
        // convenção de eixo do wrap; é o mesmo par de pontos que o slide usa.
        const muzzlePoint = mintPointScene(alvo, 'muzzle');
        const sightPoint = mintPointScene(alvo, 'sight');
        if (muzzlePoint && sightPoint) {
          _adsForward.copy(muzzlePoint).sub(sightPoint).normalize();
          _adsAlign.setFromUnitVectors(_adsForward, _ADS_AXIS);
          _adsBlend.identity().slerp(_adsAlign, ads);
          _adsQuat.setFromEuler(active.mount.rotation).premultiply(_adsBlend);
          active.mount.rotation.setFromQuaternion(_adsQuat);
          active.mount.updateWorldMatrix(true, true);
          // Rolagem: o ADS do pack alinha a rotação inteira do AimPoint, não só o cano.
          const up = alvo.sockets?.up && mintPointScene(alvo, 'up');
          const alca = up && mintPointScene(alvo, 'sight');
          if (up && alca) {
            const rolagem = Math.atan2(up.x - alca.x, up.y - alca.y);
            _adsQuat.setFromEuler(active.mount.rotation).premultiply(_adsRoll.setFromAxisAngle(_ADS_ROLL, rolagem * ads));
            active.mount.rotation.setFromQuaternion(_adsQuat);
            active.mount.updateWorldMatrix(true, true);
          }
          const sight = mintPointScene(alvo, 'sight');
          if (sight) {
            active.mount.position.x += -sight.x * ads;
            active.mount.position.y += -sight.y * ads;
            // Alívio de olho do pack (aimPointOffset do Settings): alça a `alivio` m do olho.
            if (adsConfig.alivio) active.mount.position.z += (-adsConfig.alivio - sight.z) * ads;
            // Recuar a alça para distância-alvo joga a arma fora do quadro
            // (testado 31/08): calibração fina por família, não fórmula.
          }
        }
      }
      active.mount.position.x += adsConfig.off[0] * ads;
      active.mount.position.y += adsConfig.off[1] * ads;
      active.mount.position.z += (adsConfig.pull + adsConfig.off[2]) * ads;
      active.mount.rotation.x += adsConfig.rotDeg[0] * DEG2RAD * ads;
      active.mount.rotation.y += adsConfig.rotDeg[1] * DEG2RAD * ads;
      active.mount.rotation.z += adsConfig.rotDeg[2] * DEG2RAD * ads;
    }
    if (ctx.arco && ads > 0.001) {   // mira de ferro: a arma passa de lado em volta da alça e chega reta
      active.mount.updateWorldMatrix(true, true);
      const alca = mintPointScene(active.adsSockets ? { sockets: active.adsSockets } : active, 'sight');
      if (alca) {
        _adsQuat.setFromEuler(_arco.set(...ctx.arco));
        active.mount.position.sub(alca).applyQuaternion(_adsQuat).add(alca);
        active.mount.quaternion.premultiply(_adsQuat);
      }
    }
    // LOCOMOTION 1P: aditivo sobre frame∘draw∘recoil∘ADS; o envelope (1-ADS) também
    // no sway garante zero EXATO no ADS cheio — molas do rig são assintóticas.
    if (VM_LOCOMOTION && !this.held) {
      const hip = 1 - this.adsAmount;
      const sway = ctx.sway;
      active.mount.position.x += this._gait.x + (sway?.swayX?.value || 0) * hip;
      active.mount.position.y += this._gait.y + (sway?.swayY?.value || 0) * hip;
      active.mount.rotation.z += this._gait.rz + (sway?.swayR?.value || 0) * hip;
      const punho = active.golden || !fabricaAtiva(this.weapon) ? PUNHO_1P[this.weapon] : null;
      if (VM_PESO && punho) {
        _pesoEuler.set(((sway?.lagPitch?.value || 0) + (sway?.airPitch?.value || 0)) * hip, (sway?.lagYaw?.value || 0) * hip, 0);
        _pesoQuat.setFromEuler(_pesoEuler);
        _pivot.fromArray(punho).applyEuler(active.mount.rotation).add(active.mount.position);
        active.mount.position.sub(_pivot).applyQuaternion(_pesoQuat).add(_pivot);
        active.mount.quaternion.premultiply(_pesoQuat);
        active.mount.position.y += (sway?.airY?.value || 0) * hip;
      }
    }
  }

  // Boca do cano da arma VISÍVEL em world space (tracer/flash nascem nela, não na
  // arma legada oculta). Cache do ponto local; M3 troca a fonte pela malha Mint.
  muzzleWorld(id = this.weapon, camera = null) {
    if (!camera) return null;
    const v = this.muzzleVm(id);
    return v ? camera.localToWorld(v) : null;
  }

  // Boca no espaço da vmScene (== espaço da vmCamera).
  muzzleVm(id = this.weapon) {
    const entry = this.entry(id);
    if (!entry?.mount.visible) return null;
    if (entry.sockets?.boca) return entry.sockets.boca.getWorldPosition(new THREE.Vector3());
    // Arma Mint montada tem boca MEDIDA (weaponMetrics); os vértices são o fallback.
    const mint = mintPointScene(entry, 'muzzle');
    if (mint) return mint;
    return this._frontMuzzle(entry);
  }

  // BUG-187: a bbox da geometria é da pose de REPOUSO e a malha é skinned — a boca caía
  // 10,9 m atrás da câmera. Média dos vértices deformados mais à frente (−Z), índices em cache.
  _frontMuzzle(entry) {
    const v = new THREE.Vector3();
    entry.scene.updateWorldMatrix(true, false);
    entry.scene.updateMatrixWorld(true);
    if (!entry.muzzleIdx) {
      const all = [];
      let minZ = Infinity;
      for (const mesh of entry.weaponMeshes) {
        const pos = mesh.geometry?.attributes?.position;
        if (!pos) continue;
        for (let i = 0; i < pos.count; i++) {
          mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
          all.push([mesh, i, v.z]); if (v.z < minZ) minZ = v.z;
        }
      }
      entry.muzzleIdx = all.filter((a) => a[2] < minZ + 0.03).map((a) => [a[0], a[1]]);
    }
    if (!entry.muzzleIdx.length) return null;
    const c = new THREE.Vector3();
    for (const [mesh, i] of entry.muzzleIdx) c.add(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
    return c.multiplyScalar(1 / entry.muzzleIdx.length);
  }

  sightWorld(id = this.weapon, camera = null) {
    const entry = this.entry(id);
    if (!entry?.mount.visible || !camera) return null;
    return mintPointWorld(entry, 'sight', camera);
  }

  ejectWorld(id = this.weapon, camera = null) {
    const entry = this.entry(id);
    if (!entry?.mount.visible || !camera) return null;
    if (!entry.ejectLocal) entry.ejectLocal = this._gunPoint(entry, 'eject');
    if (!entry.ejectLocal) return null;
    entry.scene.updateWorldMatrix(true, false);
    const v = entry.ejectLocal.clone();
    entry.scene.localToWorld(v);
    return camera.localToWorld(v);
  }

  _gunPoint(entry, kind) {
    const box = new THREE.Box3();
    const meshBox = new THREE.Box3();
    entry.scene.updateWorldMatrix(true, true);
    const inverse = entry.scene.matrixWorld.clone().invert();
    for (const mesh of entry.weaponMeshes) {
      if (!mesh.geometry) continue;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      meshBox.copy(mesh.geometry.boundingBox)
        .applyMatrix4(mesh.matrixWorld)
        .applyMatrix4(inverse);
      box.union(meshBox);
    }
    if (box.isEmpty()) return null;
    const center = box.getCenter(new THREE.Vector3());
    if (kind === 'eject') return new THREE.Vector3(box.max.x, center.y, center.z);
    // -Z é a frente no espaço da câmera autorada: a boca fica na face frontal.
    return new THREE.Vector3(center.x, center.y, box.min.z);
  }

  draw(id, duration = 0.32) {
    const entry = this.entry(id);
    if (!entry) return false;
    const cs16 = VM_FAMILY[entry.family]?.cs16;
    const useGameplayTiming = cfgArma(id)?.timing === 'gameplay';
    // Fuzis sacam com o clipe autoral do pack; o arco procedural fica para as
    // famílias de pistola (o pack não traz equip de pistola) e como fallback.
    if ((entry.golden || VM_FAMILY[entry.family]?.equip !== 'pistol')
      && entry.clips.has('equip_rifle')) {
      // Arco procedural junto do clipe quando a arma declara drawDrop: o
      // equip_rifle da UZI nasce com a pose já dentro do quadro (P6).
      entry.drawTime = entry.frame?.drawDrop ? 0 : entry.drawDuration;
      const drawDuration = cs16 && !useGameplayTiming ? cs16.draw : Math.max(0.3, duration);
      const tocou = this._play(entry, 'equip_rifle', {
        duration: drawDuration, fade: 0.03,
      });
      if (tocou) {
        entry.state = 'draw';
        if (entry.frame?.drawDrop) entry.drawDuration = drawDuration;
      }
      return tocou;
    }
    // Pistolas cs16: o arco procedural É o estado draw — cadência do QC e
    // expiração no update (não há clipe para "terminar"). Revisão 29/08.
    entry.drawDuration = cs16 && !useGameplayTiming ? cs16.draw : Math.max(0.12, duration || 0.32);
    entry.drawTime = 0;
    entry.state = 'draw';
    entry.stateUntil = this._time + entry.drawDuration;
    return true;
  }

  reload(id, duration, empty = false, faltamBalas = 1) {
    const entry = this.entry(id);
    if (!entry) return false;
    // O clipe fecha no mesmo quadro que `reloadUntil` (game.js `_startReload`):
    // a cadência do QC do CS 1.6 não manda aqui. Régua: P4 do vm-gauntlet.
    const direct = empty && entry.clips.has('reload_empty')
      ? 'reload_empty'
      : entry.clips.has('reload_tactical')
      ? 'reload_tactical'
      : entry.clips.has('reload_empty')
      ? 'reload_empty'
      : '';
    // 'pump_loop'/'bolt_loop' repetem o laço UMA VEZ POR MUNIÇÃO — é assim
    // que o CS 1.6 recarrega cartucho a cartucho.
    const estilo = VM_FAMILY[entry.family]?.reloadStyle;
    const emLaco = estilo === 'pump_loop' || estilo === 'bolt_loop';
    const tocou = direct && !emLaco
      ? this._play(entry, direct, { duration, fade: 0.025 })
      : (() => {
        const sequence = ['reload_start', 'reload_loop', 'reload_end'].filter((name) => entry.clips.has(name));
        if (!sequence.length) {
          return direct ? this._play(entry, direct, { duration, fade: 0.025 }) : false;
        }
        if (emLaco && entry.clips.has('reload_loop')) {
          const faltam = Math.max(1, Math.min(8, Math.round(Number(faltamBalas) || 1)));
          const nomes = [];
          if (entry.clips.has('reload_start')) nomes.push('reload_start');
          for (let i = 0; i < faltam; i += 1) nomes.push('reload_loop');
          if (entry.clips.has('reload_end')) nomes.push('reload_end');
          return this._sequence(entry, nomes, duration);
        }
        return this._sequence(entry, sequence, duration);
      })();
    // Sem tabela cs16 (revólver) o estado ficava preso em 'fire' com o clipe de
    // recarga tocando.
    if (tocou) entry.state = 'reload';
    mostrarPecaDeRecarga(entry, tocou);
    return tocou;
  }

  shoot(id) {
    const entry = this.entry(id);
    if (!entry) return false;
    const cs16 = VM_FAMILY[entry.family]?.cs16;
    if (entry.golden) {
      entry.state = 'fire';
      return this._play(entry, 'shoot', { fade: 0.01 });
    }
    if (cs16 && cfgArma(id)?.timing !== 'gameplay') {
      // Máquina de 6 estados do QC: shoot1→2→3 cicla como as três sequências.
      // O recuo do mount voltou com a escala em metro (antes era invisível).
      this.recoil.shoot(this._time);
      entry.shootCycle = ((entry.shootCycle || 0) % 3) + 1;
      entry.state = `shoot${entry.shootCycle}`;
      entry.stateUntil = this._time + cs16.shoot;
      if (entry.clips.has('shoot')) return this._play(entry, 'shoot', { fade: 0.01 });
      // shotgun: o shoot 1,156s do QC da m3 É o pump — sem este fallback a
      // família que a máquina cronometra ficava muda no tiro (revisão 29/08).
      if (entry.clips.has('pump')) return this._play(entry, 'pump', { fade: 0.02 });
      return true;
    }
    // Recuo procedural em TODO tiro (12/15 famílias não têm clipe de fire);
    // clipe assado entra por cima onde existe, e a shotgun toca o pump.
    this.recoil.shoot(this._time);
    if (entry.clips.has('shoot')) {
      entry.state = 'fire';
      return this._play(entry, 'shoot', { fade: 0.01 });
    }
    if (entry.clips.has('pump')) return this._play(entry, 'pump', { fade: 0.02 });
    return true;
  }

  inspect(id = this.weapon) {
    const entry = this.entry(id);
    return entry?.clips.has('inspect') ? this._play(entry, 'inspect', { fade: 0.05 }) : false;
  }

  throwUtility(kind, duration = 1.05, onRelease = null) {
    const entry = this.entries.get('grenade');
    const model = entry?.utilityModels.get(kind === 'frag' ? 'he' : kind);
    if (!entry || !model || this.utility) return false;
    for (const candidate of this.entries.values()) candidate.mount.visible = candidate === entry;
    for (const candidate of entry.utilityModels.values()) candidate.visible = candidate === model;
    this._pegar(entry, kind);
    const names = ['throw_start', 'throw_loop', 'throw_end'].filter((name) => entry.clips.has(name));
    if (!names.length) return false;
    const actualDuration = Math.max(0.7, Number(duration) || 1.05);
    this.utility = {
      entry, elapsed: 0, duration: actualDuration,
      releaseAt: actualDuration * 0.58, released: false, onRelease,
    };
    // Vinda da espera, a esquerda já está em ESPERA_NO_ARREMESSO: do zero as mãos sumiriam da tela.
    const daEspera = this.held?.entry === entry && entry.espera;
    this._sequence(entry, names, actualDuration, daEspera ? { inicio: ESPERA_NO_ARREMESSO, fade: 0.1 } : {});
    return true;
  }

  // Cada granada tem a própria pega: troca o jogo de clipes, e a espera acompanha.
  _pegar(entry, kind) {
    const clips = entry.pegas?.[kind === 'frag' ? 'he' : kind];
    if (clips) entry.clips = clips;
  }

  // Granada em porte (idle), antes do arremesso: `throwUtility` segue dono do lançamento.
  holdUtility(kind) {
    const entry = this.entries.get('grenade');
    const model = entry?.utilityModels.get(kind === 'frag' ? 'he' : kind);
    if (!entry || !model) return false;
    if (this.held?.entry === entry && this.held.kind === kind) return true;
    for (const candidate of this.entries.values()) {
      if (candidate !== entry && candidate.mount.visible) this._idle(candidate);
      candidate.mount.visible = candidate === entry;
    }
    for (const candidate of entry.utilityModels.values()) candidate.visible = candidate === model;
    this.held = { entry, kind };
    this._pegar(entry, kind);
    if (!entry.esperas?.has(entry.clips)) (entry.esperas ||= new Map()).set(entry.clips, esperaDaGranada(entry));
    entry.espera = entry.esperas.get(entry.clips);
    if (!this.utility) this._idle(entry);
    return true;
  }

  releaseUtility() {
    if (!this.held) return false;
    const { entry } = this.held;
    this.held = null;
    if (this.utility) return true;   // o arremesso em curso devolve a arma quando terminar
    entry.mount.visible = false;
    this._idle(entry);
    const weaponEntry = this.entry();
    if (weaponEntry) weaponEntry.mount.visible = true;
    return true;
  }

  // Há pacote pago para esta utilidade? Sem ele o jogo mantém a arma na tela.
  utilityReady(kind) {
    const entry = this.entries.get('grenade');
    return Boolean(entry?.utilityModels.get(kind === 'frag' ? 'he' : kind));
  }
  utilityHeld() { return this.held?.kind || null; }

  /* Abortar (morte): o `releaseUtility` GUARDA e deixa o arremesso terminar; aqui ele morre,
     com `onRelease` descartado e a `utility` solta (docs/GRANADA-RECARGA-MORTE §3). */
  abortUtility() {
    if (!this.utility && !this.held) return false;
    const entry = this.utility?.entry || this.held?.entry || null;
    this.utility = null;
    this.held = null;
    if (entry) {
      entry.mount.visible = false;
      this._idle(entry);
    }
    const weaponEntry = this.entry();
    if (weaponEntry) {
      weaponEntry.mount.visible = true;
      this._idle(weaponEntry);
    }
    return true;
  }

  // Ação cancelada (recarga interrompida por granada/morte): a arma volta ao idle sem
  // esperar o clipe terminar — senão a pose fica congelada no meio da recarga.
  idleWeapon(id = this.weapon) {
    const entry = this.entry(id);
    return entry ? this._idle(entry, entry.mount.visible ? 0.12 : 0) : false;
  }

  _sequence(entry, names, duration, { inicio = 0, fade = 0.02 } = {}) {
    const total = names.reduce((sum, name) => sum + entry.clips.get(name).duration, -inicio);
    const timeScale = duration > 0 ? total / duration : 1;
    entry.queue = names.slice(1).map((name) => ({ name, timeScale }));
    return this._play(entry, names[0], { timeScale, fade, inicio, preserveQueue: true });
  }

  // O listener `finished` dispara dentro do update; a troca fica para depois do mixer.
  // Cobertura: tools/eval/authored-transition-check.mjs.
  _stepEntry(entry, step) {
    entry.updatingMixer = true;
    try {
      entry.mixer.update(step);
    } finally {
      entry.updatingMixer = false;
    }
    const finished = entry.finishedAction;
    entry.finishedAction = null;
    if (finished && finished === entry.action) this._continue(entry);
  }

  _continue(entry) {
    // Trocar ações durante AnimationMixer.update corrompe os bindings; ver AUD1B.
    if (entry.updatingMixer) {
      entry.finishedAction = entry.action;
      return;
    }
    // Sem guarda de visibilidade: fila encalhada com mount oculto era pose congelada.
    const next = entry.queue.shift();
    if (next) this._play(entry, next.name, { timeScale: next.timeScale, preserveQueue: true });
    // Mount visível volta com fade; oculto usa troca seca para não congelar sem updates.
    // Cobertura: tools/eval/authored-transition-check.mjs.
    else this._idle(entry, entry.mount.visible ? 0.15 : 0);
  }

  _setupGeneralMotion(entry, general) {
    // Camadas General DESLIGADAS (prints do dono 29/08, PARADO): o A_FP_Idle tem
    // floreio no ciclo e o delta aditivo arrancava o braço. Estável > quebrado.
    // cs16: o estado draw usa o equip_rifle do General como animação única
    // (tracks por nome de bone); nenhuma camada aditiva entra junto.
    const cs16 = VM_FAMILY[entry.family]?.cs16;
    if (cs16 && general?.has('equip_rifle') && !entry.clips.has('equip_rifle')) {
      entry.clips.set('equip_rifle', general.get('equip_rifle'));
    }
  }

  _goldenParts(entry, clip) {
    if (!entry.weaponBoneNames) {
      entry.weaponBoneNames = new Set();
      const indices = new THREE.Vector4(), weights = new THREE.Vector4();
      for (const mesh of entry.weaponMeshes || []) {
        if (!mesh.isSkinnedMesh) continue;
        const attributes = mesh.geometry.attributes;
        for (let i = 0; i < attributes.skinIndex.count; i++) {
          indices.fromBufferAttribute(attributes.skinIndex, i);
          weights.fromBufferAttribute(attributes.skinWeight, i);
          for (let k = 0; k < 4; k++) if (weights.getComponent(k) > 0)
            entry.weaponBoneNames.add(mesh.skeleton.bones[indices.getComponent(k)].name);
        }
      }
    }
    entry.splitClips ||= new Map();
    if (!entry.splitClips.has(clip)) {
      const rigid = track => entry.weaponBoneNames.has(THREE.PropertyBinding.parseTrackName(track.name).nodeName);
      entry.splitClips.set(clip, {
        arms: new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.filter(track => !rigid(track))),
        weapon: new THREE.AnimationClip(`${clip.name}-weapon`, clip.duration, clip.tracks.filter(rigid)),
      });
    }
    return entry.splitClips.get(clip);
  }

  _idle(entry, fade = 0) {
    const clip = entry.espera || entry.clips.get('idle');
    if (!clip) return false;
    mostrarPecaDeRecarga(entry, false);
    entry.state = 'idle';
    entry.queue = [];
    const previous = entry.action;
    const action = entry.mixer.clipAction(clip);
    if (entry.golden) {
      const blend = fade > 0 && previous && previous !== action;
      if (blend && entry.weaponMeshes?.length) {
        const idle = this._goldenParts(entry, clip), outgoing = this._goldenParts(entry, previous.getClip());
        const time = previous.time;
        entry.mixer.stopAllAction();
        const held = entry.mixer.clipAction(outgoing.arms).reset();
        held.time = time;
        held.paused = true;
        held.play().fadeOut(fade);
        entry.mixer.clipAction(idle.weapon).reset().setLoop(THREE.LoopRepeat, Infinity).play();
        const arms = entry.mixer.clipAction(idle.arms).reset().setLoop(THREE.LoopRepeat, Infinity);
        arms.play().fadeIn(fade);
        entry.mixer.update(0);
        entry.action = arms;
        return true;
      }
      if (!blend) entry.mixer.stopAllAction();
      action.reset().setLoop(THREE.LoopRepeat, Infinity);
      action.enabled = true;
      action.paused = false;
      action.setEffectiveWeight(1);
      action.setEffectiveTimeScale(1);
      action.play();
      if (blend) action.crossFadeFrom(previous, fade, false);
      entry.mixer.update(0);
      entry.action = action;
      return true;
    }
    if (fade > 0 && previous && previous !== action) {
      // pose congelada do idle entrando por peso: a ação pausada segura o frame
      // 0 enquanto o crossfade dilui a pose final do clipe anterior.
      action.reset().play();
      action.paused = true;
      action.crossFadeFrom(previous, fade, false);
    } else {
      entry.mixer.stopAllAction();
      action.reset().play();
      action.paused = true;
      entry.mixer.update(0);
    }
    entry.action = action;
    return true;
  }

  _play(entry, name, { duration = 0, timeScale = 0, fade = 0, inicio = 0, preserveQueue = false } = {}) {
    const clip = entry.clips.get(name);
    if (!clip) return false;
    if (!preserveQueue) entry.queue = [];
    const previous = entry.action;
    const action = entry.mixer.clipAction(clip);
    const playbackRate = timeScale || (duration > 0 ? Math.max(0.01, clip.duration / duration) : 1);
    if (entry.golden) {
      entry.mixer.stopAllAction();
      action.reset();
      action.enabled = true;
      action.paused = false;
      action.clampWhenFinished = true;
      action.setLoop(THREE.LoopOnce, 1);
      action.setEffectiveWeight(1);
      action.setEffectiveTimeScale(playbackRate);
      action.play();
      entry.mixer.update(0);
      entry.action = action;
      entry.serial += 1;
      return true;
    }
    action.reset();
    action.time = inicio;
    action.paused = false;
    action.enabled = true;
    action.clampWhenFinished = true;
    action.setLoop(THREE.LoopOnce, 1);
    action.timeScale = playbackRate;
    if (previous && previous !== action && fade > 0) action.crossFadeFrom(previous, fade, false);
    else if (previous && previous !== action) previous.stop();
    action.play();
    entry.action = action;
    entry.serial += 1;
    return true;
  }

  dispose() {
    this._disposed = true;
    if (this._utilityPrime != null) {
      if (typeof cancelIdleCallback === 'function') cancelIdleCallback(this._utilityPrime);
      else clearTimeout(this._utilityPrime);
    }
    if (this.utility && !this.utility.released) this.utility.onRelease?.();
    this.utility = null;
    this.held = null;
    const disposed = new Set();
    const discard = resource => {
      if (!isVmResource(resource) || disposed.has(resource)) return;
      disposed.add(resource); resource.dispose();
    };
    for (const entry of this.entries.values()) {
      entry.mixer.stopAllAction();
      entry.mount.removeFromParent();
      entry.scene.traverse((object) => {
        discard(object.geometry);
        for (const material of materialsOf(object)) discard(material);
      });
    }
    this.entries.clear();
    this.pending.clear();
  }
}

export function createAuthoredViewModels(parent, onReady, profile = {}) {
  const controller = new AuthoredViewModels(parent, onReady, profile);
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1') {
    window.__authoredVm = controller;
  }
  const runningInNode = NODE_RUNTIME || typeof window === 'undefined' || typeof document === 'undefined';
  if (!runningInNode) controller.load();
  else if (onReady) queueMicrotask(() => onReady(controller));
  return controller;
}
