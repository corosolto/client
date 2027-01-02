#!/usr/bin/env node
/* Instala o pack Fab somente no jogo local. Os WAVs continuam fora do Git: um
   symlink ignorado aponta para o staging privado e o manifest também é ignorado. */
import {
  existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, realpathSync,
  renameSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MENU_MUSIC_ACTIVE_IDS } from '../../public/js/menu-music-selection.js';
import { completeLajesSoundscape } from './lajes-soundscape.mjs';
import { extendMapSoundscapes } from './extend-map-soundscapes.mjs';

const RAIZ_REPO = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const arg = (nome, padrao = '') => (process.argv.find((a) => a.startsWith(`--${nome}=`)) || '').split('=').slice(1).join('=') || padrao;
const dir = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!dir) {
  console.error('uso: node tools/audio/fab-game-local.mjs <dir-do-pack> [--publico=public/audio] [--firearms-cc0=dir] [--boom-guns=dir] [--fish-announcer=dir] [--legacy-callouts=dir] [--character-voices=dir] [--menu-music=dir]');
  process.exit(2);
}

const PACK = resolve(dir);
const WAVS = join(PACK, 'extracted-wav');
const SHORTLIST = join(PACK, 'shortlist-piloto.json');
const PUBLICO = resolve(arg('publico', join(RAIZ_REPO, 'public/audio')));
const LINK = join(PUBLICO, 'fab-dev');
const FIREARMS_CC0_ARG = arg('firearms-cc0');
const FIREARMS_CC0 = FIREARMS_CC0_ARG ? resolve(FIREARMS_CC0_ARG) : null;
const FIREARMS_LINK = join(PUBLICO, 'firearms-cc0-dev');
const BOOM_GUNS_ARG = arg('boom-guns');
const BOOM_GUNS = BOOM_GUNS_ARG ? resolve(BOOM_GUNS_ARG) : null;
const BOOM_GUNS_LINK = join(PUBLICO, 'boom-guns-dev');
const FISH_ANNOUNCER_ARG = arg('fish-announcer');
const FISH_ANNOUNCER = FISH_ANNOUNCER_ARG ? resolve(FISH_ANNOUNCER_ARG) : null;
const FISH_ANNOUNCER_LINK = join(PUBLICO, 'fish-announcer-dev');
const LEGACY_CALLOUTS_ARG = arg('legacy-callouts');
const LEGACY_CALLOUTS = LEGACY_CALLOUTS_ARG ? resolve(LEGACY_CALLOUTS_ARG) : null;
const LEGACY_CALLOUTS_LINK = join(PUBLICO, 'legacy-callouts-dev');
const CHARACTER_VOICES_ARG = arg('character-voices');
const CHARACTER_VOICES = CHARACTER_VOICES_ARG ? resolve(CHARACTER_VOICES_ARG) : null;
const CHARACTER_VOICES_LINK = join(PUBLICO, 'character-voices-dev');
const MENU_MUSIC_ARG = arg('menu-music');
const MENU_MUSIC = MENU_MUSIC_ARG ? resolve(MENU_MUSIC_ARG) : null;
const MENU_MUSIC_LINK = join(PUBLICO, 'menu-music');
const MANIFEST = join(PUBLICO, 'manifest.json');
const MUTANTE_SEM_VETO = process.env.FAB_GAME_LOCAL_MUTANTE === 'sem-veto';
const MUTANTE_SEM_CAMPOMORRO = process.env.FAB_GAME_LOCAL_MUTANTE === 'sem-campomorro';
const VETO = ['blood', 'gore', 'bone', 'scream', 'screaming'];

if (!relative(RAIZ_REPO, PACK).startsWith('..')) {
  console.error(`recusado: ${PACK} está dentro do repositório; o staging privado deve ficar fora.`);
  process.exit(2);
}
for (const p of [WAVS, SHORTLIST]) {
  if (!existsSync(p)) { console.error(`não achei ${p}`); process.exit(2); }
}
let firearmsCc0 = null;
if (FIREARMS_CC0) {
  const sourceManifest = join(FIREARMS_CC0, 'manifest.json');
  try { firearmsCc0 = JSON.parse(readFileSync(sourceManifest, 'utf8')); }
  catch (error) { console.error(`manifest CC0 de armas inválido: ${sourceManifest} (${error.message})`); process.exit(2); }
  if (firearmsCc0.license !== 'CC0-1.0' || firearmsCc0.approval !== 'local-candidates-only') {
    console.error('recusado: manifest de armas precisa declarar CC0-1.0 e local-candidates-only.');
    process.exit(2);
  }
}
let boomGuns = null;
if (BOOM_GUNS) {
  const sourceManifest = join(BOOM_GUNS, 'manifest.json');
  try { boomGuns = JSON.parse(readFileSync(sourceManifest, 'utf8')); }
  catch (error) { console.error(`manifest BOOM GUNS inválido: ${sourceManifest} (${error.message})`); process.exit(2); }
  if (boomGuns.license !== 'BOOM-MEDIA-LICENSE-2022'
    || boomGuns.approval !== 'local-candidates-only' || boomGuns.aiUse !== false) {
    console.error('recusado: manifest BOOM precisa declarar licença, local-candidates-only e aiUse=false.');
    process.exit(2);
  }
}

const FISH_REFERENCE_ID = '63e61b8d29cf4279b03b6a59b3d2de98';
const FISH_GENERAL_KEYS = [
  'kill', 'headshot', 'doublekill', 'triplekill', 'multikill', 'ultrakill',
  'megakill', 'killingspree', 'godlike',
];
let fishAnnouncer = null;
if (FISH_ANNOUNCER) {
  const sourceManifest = join(FISH_ANNOUNCER, 'manifest.json');
  let source;
  try { source = JSON.parse(readFileSync(sourceManifest, 'utf8')); }
  catch (error) { console.error(`manifest Fish announcer invalido: ${sourceManifest} (${error.message})`); process.exit(2); }
  if (source.provider !== 'fish-audio-api' || source.referenceId !== FISH_REFERENCE_ID
    || source.approval !== 'local-candidates-only' || source.legalStatus !== 'rights-review-required') {
    console.error('recusado: manifest Fish precisa declarar provedor, reference_id, escuta local e revisao de direitos.');
    process.exit(2);
  }
  const pool = (group, key) => {
    const paths = source?.[group]?.[key];
    if (!Array.isArray(paths) || !paths.length) return [];
    return paths.map((path) => {
      if (typeof path !== 'string' || !path.endsWith('.wav') || path.startsWith('/') || path.split(/[\\/]/).includes('..')) {
        console.error(`recusado: caminho Fish invalido: ${path}`); process.exit(2);
      }
      const absolute = resolve(FISH_ANNOUNCER, path);
      const rel = relative(FISH_ANNOUNCER, absolute);
      if (!rel || rel.startsWith('..') || !existsSync(absolute)) {
        console.error(`recusado: arquivo Fish ausente/fora do staging: ${path}`); process.exit(2);
      }
      return `audio/fish-announcer-dev/${path.split(sep).join('/')}`;
    });
  };
  fishAnnouncer = {
    general: Object.fromEntries(FISH_GENERAL_KEYS.map((key) => [key, pool('general', key)])),
    roundNumbers: Object.fromEntries(Array.from({ length: 7 }, (_, i) => {
      const key = String(i + 1); return [key, pool('roundNumbers', key)];
    })),
  };
  const missing = [
    ...FISH_GENERAL_KEYS.filter((key) => !fishAnnouncer.general[key].length).map((key) => `general.${key}`),
    ...Object.keys(fishAnnouncer.roundNumbers).filter((key) => !fishAnnouncer.roundNumbers[key].length).map((key) => `roundNumbers.${key}`),
  ];
  if (missing.length) { console.error(`recusado: Fish announcer incompleto: ${missing.join(', ')}`); process.exit(2); }
}

const LEGACY_GENERAL_KEYS = [
  'headshot', 'doublekill', 'triplekill', 'multikill', 'megakill', 'killingspree', 'godlike',
];
let legacyCallouts = null;
if (LEGACY_CALLOUTS) {
  const sourceManifest = join(LEGACY_CALLOUTS, 'manifest.json');
  let source;
  try { source = JSON.parse(readFileSync(sourceManifest, 'utf8')); }
  catch (error) { console.error(`manifest de callouts legados invalido: ${sourceManifest} (${error.message})`); process.exit(2); }
  if (source.provider !== 'csbr-production-audio' || !source.sourceVersion
    || source.approval !== 'local-candidates-only' || source.legalStatus !== 'rights-review-required') {
    console.error('recusado: callouts legados precisam declarar origem, versao, escuta local e revisao de direitos.');
    process.exit(2);
  }
  const pool = (key) => {
    const paths = source?.general?.[key];
    if (!Array.isArray(paths) || !paths.length) return [];
    return paths.map((path) => {
      if (typeof path !== 'string' || !/\.(mp3|wav)$/i.test(path) || path.startsWith('/') || path.split(/[\\/]/).includes('..')) {
        console.error(`recusado: caminho de callout legado invalido: ${path}`); process.exit(2);
      }
      const absolute = resolve(LEGACY_CALLOUTS, path);
      const rel = relative(LEGACY_CALLOUTS, absolute);
      if (!rel || rel.startsWith('..') || !existsSync(absolute)) {
        console.error(`recusado: callout legado ausente/fora do staging: ${path}`); process.exit(2);
      }
      return `audio/legacy-callouts-dev/${path.split(sep).join('/')}`;
    });
  };
  legacyCallouts = {
    general: Object.fromEntries(LEGACY_GENERAL_KEYS.map((key) => [key, pool(key)])),
  };
  const missing = LEGACY_GENERAL_KEYS.filter((key) => !legacyCallouts.general[key].length);
  if (missing.length) { console.error(`recusado: callouts legados incompletos: ${missing.join(', ')}`); process.exit(2); }
}

// O dono voltou a pedir explicitamente as locuções Fish em 06/09. Elas são a escolha
// autoritativa quando instaladas; o legado só continua disponível para comparação local.
const selectedGeneral = fishAnnouncer?.general || legacyCallouts?.general || null;
const selectedRoundNumbers = fishAnnouncer?.roundNumbers || null;

const FUNKEIROS_VOZ = Object.freeze([
  'mandrake', 'raul', 'oakley', 'criarj', 'chave', 'funkraiz', 'trapfunk', 'fluxo', 'ostentacao',
]);
const CHARACTER_EVENTS = Object.freeze(['select', 'kill', 'radio', 'round']);
let selectedCharacterVoices = null;
let selectedCharacterVoiceText = null;
if (CHARACTER_VOICES) {
  const sourceManifest = join(CHARACTER_VOICES, 'manifest.json');
  let source;
  try { source = JSON.parse(readFileSync(sourceManifest, 'utf8')); }
  catch (error) { console.error(`manifest de vozes por personagem inválido: ${sourceManifest} (${error.message})`); process.exit(2); }
  if (source.provider !== 'openrouter' || source.modelId !== 'google/gemini-3.1-flash-tts-preview'
    || source.noVoiceCloning !== true || source.approval !== 'owner-approved-private-build') {
    console.error('recusado: vozes por personagem não são o lote Gemini final aprovado pelo dono.');
    process.exit(2);
  }
  const mapPath = (id, event, path) => {
    if (typeof path !== 'string' || !path.startsWith(`characters/${id}/${event}/`)
      || !/\.mp3$/i.test(path) || path.startsWith('/') || path.split(/[\\/]/).includes('..')) {
      console.error(`recusado: caminho de voz inválido: ${path}`); process.exit(2);
    }
    const absolute = resolve(CHARACTER_VOICES, path);
    const rel = relative(CHARACTER_VOICES, absolute);
    if (!rel || rel.startsWith('..') || !existsSync(absolute)) {
      console.error(`recusado: voz ausente/fora do staging: ${path}`); process.exit(2);
    }
    return `audio/character-voices-dev/${path.split(sep).join('/')}`;
  };
  selectedCharacterVoices = {};
  selectedCharacterVoiceText = {};
  for (const id of FUNKEIROS_VOZ) {
    selectedCharacterVoices[id] = {};
    for (const event of CHARACTER_EVENTS) {
      const paths = source.characters?.[id]?.[event];
      if (!Array.isArray(paths) || paths.length !== 1) {
        console.error(`recusado: lote final precisa de um take para ${id}.${event}.`); process.exit(2);
      }
      const runtimePath = mapPath(id, event, paths[0]);
      selectedCharacterVoices[id][event] = [runtimePath];
      const text = source.characterVoiceText?.[paths[0]];
      if (typeof text === 'string' && text) selectedCharacterVoiceText[runtimePath] = text;
    }
  }
}

let selectedMenuMusic = null;
if (MENU_MUSIC) {
  selectedMenuMusic = MENU_MUSIC_ACTIVE_IDS.map((id) => {
    const absolute = join(MENU_MUSIC, `${id}.mp3`);
    if (!existsSync(absolute)) {
      console.error(`recusado: faixa aprovada ausente: ${absolute}`); process.exit(2);
    }
    return `audio/menu-music/${id}.mp3`;
  });
}

let lista;
try { lista = JSON.parse(readFileSync(SHORTLIST, 'utf8')); }
catch (e) { console.error(`shortlist inválida: ${e.message}`); process.exit(2); }
const porEvento = new Map((lista.eventos || []).map((e) => [e.evento, e]));

/* Identidade provisória de escuta, não aprovação artística. Cada arma recebe um
   take exclusivo; a AK preserva exatamente o take aprovado pelo dono. */
const TIRO_POR_ARMA = Object.freeze({
  ak: 'Gunshot_1-1.wav', akm: 'Gunshot_1-2.wav', m92: 'Gunshot_1-3.wav',
  m4: 'Gunshot_1-4.wav', md97: 'Gunshot_1-5.wav', pistol: 'Gunshot_2-1.wav',
  revolver38: 'Gunshot_2-2.wav', mp5: 'Gunshot_3-1.wav', uzi: 'Gunshot_3-2.wav',
  p90: 'Gunshot_3-3.wav', tavor: 'Gunshot_3-4.wav', famas: 'Gunshot_3-5.wav',
  carbine: 'Gunshot_3-6.wav', scar: 'Gunshot_4-1.wav', g3: 'Gunshot_4-2.wav',
  g3sg1: 'Gunshot_4-3.wav', sks: 'Gunshot_4-4.wav', svd: 'Gunshot_4-5.wav',
  m400: 'Gunshot_4-6.wav', deagle: 'Gunshot_5-1.wav', lmg: 'Gunshot_5-2.wav',
  awp: 'Gunshot_7-1.wav', mosin: 'Gunshot_7-2.wav', rem700: 'Gunshot_7-3.wav',
  shotgun: 'Gunshot_8-1.wav',
});

function firearmCc0Urls(nomes) {
  if (!FIREARMS_CC0 || !Array.isArray(nomes)) return [];
  const urls = [];
  for (const nome of nomes) {
    if (typeof nome !== 'string' || !nome.endsWith('.wav') || nome.startsWith('/') || nome.split(/[\\/]/).includes('..')) {
      console.error(`recusado: caminho CC0 de arma inválido: ${nome}`);
      process.exit(2);
    }
    const absoluto = resolve(FIREARMS_CC0, nome);
    if (!absoluto.startsWith(FIREARMS_CC0 + sep) || !existsSync(absoluto)) {
      console.error(`não achei candidato CC0 de arma: ${absoluto}`);
      process.exit(2);
    }
    urls.push(`audio/firearms-cc0-dev/${nome}`);
  }
  return urls;
}

function boomUrls(nomes) {
  if (!BOOM_GUNS || !Array.isArray(nomes)) return [];
  const urls = [];
  for (const nome of nomes) {
    if (typeof nome !== 'string' || !nome.endsWith('.wav') || nome.startsWith('/') || nome.split(/[\\/]/).includes('..')) {
      console.error(`recusado: caminho BOOM de arma inválido: ${nome}`);
      process.exit(2);
    }
    const absoluto = resolve(BOOM_GUNS, nome);
    if (!absoluto.startsWith(BOOM_GUNS + sep) || !existsSync(absoluto)) {
      console.error(`não achei candidato BOOM de arma: ${absoluto}`);
      process.exit(2);
    }
    urls.push(`audio/boom-guns-dev/${nome}`);
  }
  return urls;
}

function candidatos(evento, { primeiro = false } = {}) {
  const vistos = new Set();
  const saida = [];
  for (const c of porEvento.get(evento)?.candidatos || []) {
    const nome = String(c?.arquivo || '');
    const baixo = nome.toLowerCase();
    if (!nome.endsWith('.wav') || nome.startsWith('/') || nome.split(/[\\/]/).includes('..')) continue;
    if (!MUTANTE_SEM_VETO && VETO.some((v) => baixo.includes(v))) continue;
    const absoluto = resolve(WAVS, nome);
    if (absoluto !== WAVS && !absoluto.startsWith(WAVS + sep)) continue;
    if (!existsSync(absoluto) || vistos.has(nome)) continue;
    vistos.add(nome);
    saida.push(`audio/fab-dev/${nome}`);
    if (primeiro) break;
  }
  return saida;
}

function todosArquivos(dir = WAVS, prefixo = '') {
  const saida = [];
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefixo ? `${prefixo}/${item.name}` : item.name;
    if (item.isDirectory()) saida.push(...todosArquivos(join(dir, item.name), rel));
    else if (item.isFile() && item.name.endsWith('.wav')) saida.push(rel);
  }
  return saida;
}
const biblioteca = todosArquivos().sort();
function seguros(nomes) {
  return nomes.filter((nome) => {
    const baixo = nome.toLowerCase();
    if (!nome.endsWith('.wav') || nome.startsWith('/') || nome.split(/[\\/]/).includes('..')) return false;
    if (!MUTANTE_SEM_VETO && VETO.some((v) => baixo.includes(v))) return false;
    const absoluto = resolve(WAVS, nome);
    return absoluto.startsWith(WAVS + sep) && existsSync(absoluto);
  }).map((nome) => `audio/fab-dev/${nome}`);
}
const filtrar = (predicate) => seguros(biblioteca.filter(predicate));

/* O tiro fixa um candidato por execução. Com dezenas de URLs sorteadas, cada
   disparo pegaria cache frio e cairia no synth; o restante continua no A/B. */
const weapons = Object.fromEntries(Object.entries(TIRO_POR_ARMA).map(([arma, nome]) => [
  arma, seguros([`Guns/Gun_Shot/${nome}`]),
]));
if (firearmsCc0) {
  const esperado = Object.keys(TIRO_POR_ARMA).filter((arma) => arma !== 'ak');
  const ausentes = esperado.filter((arma) => !firearmsCc0.weapons?.[arma]?.length);
  if (ausentes.length) {
    console.error(`recusado: manifest CC0 não cobre ${ausentes.join(', ')}`);
    process.exit(2);
  }
  for (const arma of esperado) weapons[arma] = firearmCc0Urls(firearmsCc0.weapons[arma]);
}
const weaponCandidates = firearmsCc0
  ? Object.fromEntries(Object.entries(firearmsCc0.weaponCandidates || {})
    .map(([arma, nomes]) => [arma, firearmCc0Urls(nomes)]))
  : {};
let boomWeaponPack = null;
if (boomGuns) {
  const conhecidos = new Set(Object.keys(TIRO_POR_ARMA));
  const desconhecidos = Object.keys(boomGuns.weapons || {}).filter((arma) => !conhecidos.has(arma));
  if (desconhecidos.length) {
    console.error(`recusado: manifest BOOM contém armas desconhecidas: ${desconhecidos.join(', ')}`);
    process.exit(2);
  }
  const boomWeapons = {};
  for (const [arma, cfg] of Object.entries(boomGuns.weapons || {})) {
    const styles = Object.fromEntries(Object.entries(cfg?.styles || {})
      .map(([style, nomes]) => [style, boomUrls(nomes)]));
    if (!styles[cfg?.defaultStyle]?.length || Object.values(styles).some((pool) => !pool.length)) {
      console.error(`recusado: estilos BOOM incompletos para ${arma}`);
      process.exit(2);
    }
    boomWeapons[arma] = {
      defaultStyle: cfg.defaultStyle,
      match: cfg.match,
      sourceWeapons: cfg.sourceWeapons,
      styles,
    };
  }
  if (!Object.keys(boomWeapons).length) {
    console.error('recusado: manifest BOOM não contém arma jogável.');
    process.exit(2);
  }
  boomWeaponPack = {
    label: 'BOOM Library GUNS Designed — escuta local',
    approval: 'local-candidates-only', neutralPlayback: true, gain: 0.7,
    fallbackWeapons: Object.keys(weapons).filter((arma) => !boomWeapons[arma]),
    weapons: boomWeapons,
  };
}
/* A shortlist é a entrada editorial da AK. Assim o mutante sem veto continua
   provando que um nome gore plantado não atravessa o laboratório. */
weapons.ak = candidatos('ak.shot', { primeiro: true }).length
  ? candidatos('ak.shot', { primeiro: true })
  : weapons.ak;
const magOut = candidatos('ak.magOut');
const magIn = candidatos('ak.magIn');
const bolt = candidatos('ak.bolt');
const footstepsBySurface = {
  concrete: filtrar((f) => f.startsWith('Footstep/Concrete/')),
  metal: filtrar((f) => f.startsWith('Footstep/Metal/')),
  wood: filtrar((f) => f.startsWith('Footstep/Wood/')),
  dirt: filtrar((f) => f.startsWith('Footstep/Dirt/')),
  grass: filtrar((f) => f.startsWith('Footstep/Grass/')),
  gravel: filtrar((f) => f.startsWith('Footstep/Gravel/')),
  water: filtrar((f) => /^Environment\/Water_Splash_/.test(f)),
};
/* A fixture de gate tem um único arquivo por superfície; o pack real oferece
   24 variações em cada piso seco. */
for (const [surface, event] of Object.entries({ concrete: 'passo.concreto', metal: 'passo.metal', wood: 'passo.madeira', dirt: 'passo.terra', grass: 'passo.grama', gravel: 'passo.cascalho', water: 'passo.agua' })) {
  if (!footstepsBySurface[surface].length) footstepsBySurface[surface] = candidatos(event);
}
const death = filtrar((f) => /^Combat\/Body_Falling_/.test(f));
const explosion = filtrar((f) => /^Explosions\/Small_Explosion_Realistic_/.test(f));
const grenadePin = seguros(['Guns/Foley/Safety_Off_1-1.wav']);
const grenadeThrow = seguros(['Combat/Whoosh_1-1.wav', 'Combat/Whoosh_2-1.wav']);
const grenadeBounce = seguros([
  'Environment/Rock_Impact_21.wav', 'Environment/Rock_Impact_34.wav',
  'Environment/Rock_Impact_35.wav', 'Environment/Rock_Impact_37.wav',
]);
/* Camada física, não dublagem autoral: dor/morte precisam sobreviver ao tiro e
   carregar ao menos o tipo corporal do personagem. Screams continuam vetados. */
const physicalProfiles = {
  male: {
    rate: 1,
    hurt: seguros(['Human_Vocalizations/Male_1_-_Effort_2-01.wav', 'Human_Vocalizations/Male_1_-_Effort_2-05.wav', 'Human_Vocalizations/Male_1_-_Effort_2-13.wav']),
    death: seguros(['Human_Vocalizations/Male_1_-_Grunt_20.wav', 'Human_Vocalizations/Male_1_-_Grunt_35.wav', 'Human_Vocalizations/Male_1_-_Grunt_48.wav']),
  },
  female: {
    rate: 1,
    hurt: seguros(['Human_Vocalizations/Female_1_-_Effort_1-06.wav', 'Human_Vocalizations/Female_1_-_Effort_1-11.wav', 'Human_Vocalizations/Female_1_-_Grunt_12.wav']),
    death: seguros(['Human_Vocalizations/Female_1_-_Grunt_29.wav', 'Human_Vocalizations/Female_1_-_Grunt_34.wav', 'Human_Vocalizations/Female_1_-_Grunt_39.wav']),
  },
  creature: {
    rate: 1.14,
    hurt: seguros(['Human_Vocalizations/Male_1_-_Effort_2-01.wav', 'Human_Vocalizations/Male_1_-_Effort_2-13.wav']),
    death: seguros(['Human_Vocalizations/Male_1_-_Grunt_18.wav', 'Human_Vocalizations/Male_1_-_Grunt_26.wav']),
  },
};
const rosterSource = readFileSync(join(RAIZ_REPO, 'public/js/data/elenco.js'), 'utf8');
const rosterBlock = rosterSource.split('export const CHARACTERS = [')[1]?.split('];\nexport const byId')[0];
if (!rosterBlock) throw new Error('Registro CHARACTERS ausente; perfis físicos não foram instalados.');
const CHARACTER_IDS = [...rosterBlock.matchAll(/\bid:\s*'([^']+)'/g)].map(match => match[1]);
if (!CHARACTER_IDS.length || new Set(CHARACTER_IDS).size !== CHARACTER_IDS.length) throw new Error('Registro CHARACTERS vazio ou ambíguo.');
const FEMALE_CHARACTERS = new Set(['doutora', 'mariabonita', 'caipora', 'dama', 'julia-zanatta', 'marina-silva']);
const CREATURE_CHARACTERS = new Set(['gotinha', 'dollynho', 'et', 'canarinho', 'proerd', 'lobisomem', 'boto', 'curupira']);
const physicalByCharacter = Object.fromEntries(CHARACTER_IDS.map((id) => [
  id, FEMALE_CHARACTERS.has(id) ? 'female' : (CREATURE_CHARACTERS.has(id) ? 'creature' : 'male'),
]));

/* Soundscapes do laboratório: somente nomes semanticamente defensáveis do pack.
   Mapas internos recebem hum procedural no runtime em vez de chuva/vento falsos. */
function arquivo(nome) {
  const [url] = seguros([nome]);
  if (!url) { console.error(`recusado: asset Fab obrigatório ausente ou vetado: ${nome}`); process.exit(1); }
  return url;
}
const loop = (nome, vol) => ({ src: arquivo(nome), global: true, pos: [0, 0, 0], radius: 240, vol });
const shot = (nomes, minGap, maxGap, vol) => ({ srcs: nomes.map(arquivo), minGap, maxGap, vol });
const mapSoundscapes = completeLajesSoundscape({ mapSoundscapes: {
  praca_poderes: { loops: [loop('Environment/Wind_Loop_6.wav', .075)], shots: [shot(['Environment/Tree_Rustling_1-1.wav'], 28, 70, .16)] },
  piscina_treta: { loops: [loop('Environment/Water_Stream_Calm_1.wav', .045)], shots: [shot(['Environment/Water_Splash_1-1.wav'], 22, 60, .13)] },
  loja_h: { loops: [loop('Environment/Wind_Loop_1.wav', .055)], shots: [shot(['Doors/Door_Open_3-1.wav', 'Doors/Door_Close_3-1.wav'], 30, 85, .12)] },
  ferro_velho: { loops: [loop('Environment/Wind_Loop_6.wav', .085)], shots: [shot(['Doors/Rusty_Metal_Creak_01.wav', 'Doors/Rusty_Metal_Creak_03.wav'], 18, 52, .18)] },
  quebrada: { loops: [loop('Environment/Wind_Loop_1.wav', .06)], shots: [shot(['Environment/Tree_Rustling_1-4.wav'], 24, 68, .15)] },
  corrego: { loops: [loop('Environment/Water_Stream_Moderate_1.wav', .13)], shots: [shot(['Environment/Water_Splash_1-1.wav'], 18, 48, .16)] },
  amazonia: { loops: [loop('Environment/Water_Stream_Moderate_1.wav', .12), loop('Environment/Tree_Rustling_1-4.wav', .065)], shots: [shot(['Environment/Water_Splash_1-1.wav'], 16, 44, .15)] },
  posto_treta: { loops: [loop('Environment/Wind_Loop_1.wav', .07)], shots: [shot(['Doors/Door_Open_3-1.wav'], 34, 90, .1)] },
  upa_24h: { synth: { kind: 'indoor-hum', vol: .027 }, shots: [shot(['Doors/Door_Open_3-1.wav', 'Doors/Door_Close_3-1.wav'], 38, 95, .09)] },
  obras_prefeitura: { loops: [loop('Environment/Wind_Loop_6.wav', .085)], shots: [shot(['Environment/Rock_Impact_21.wav', 'Environment/Wood_Move_1-1.wav'], 20, 58, .14)] },
  atacadao_treta: { synth: { kind: 'indoor-hum', vol: .022 }, shots: [shot(['Doors/Door_Open_3-1.wav'], 42, 110, .08)] },
  parque_treta: { loops: [loop('Environment/Wind_Loop_1.wav', .055), loop('Environment/Water_Stream_Calm_1.wav', .035)], shots: [shot(['Environment/Tree_Rustling_1-1.wav'], 18, 52, .14)] },
  velho_oeste: { loops: [loop('Environment/Wind_Loop_6.wav', .09)], shots: [shot(['Environment/Wood_Move_1-1.wav', 'Environment/Wood_Move_2-1.wav'], 16, 46, .17)] },
  penitenciaria: { synth: { kind: 'indoor-hum', vol: .02 }, shots: [shot(['Doors/Rusty_Metal_Creak_01.wav', 'Doors/Rusty_Metal_Creak_03.wav'], 22, 64, .14)] },
  invasao_javaporcos: { loops: [loop('Environment/Wind_Loop_6.wav', .08)], shots: [shot(['Environment/Tree_Rustling_1-1.wav', 'Environment/Wood_Move_1-1.wav'], 16, 48, .15)] },
  operacao_flavio: { synth: { kind: 'indoor-hum', vol: .018 }, shots: [shot(['Doors/Rusty_Metal_Creak_01.wav', 'Doors/Door_Close_3-1.wav'], 24, 72, .11)] },
} }).mapSoundscapes;
extendMapSoundscapes({ mapSoundscapes });
if (MUTANTE_SEM_CAMPOMORRO) delete mapSoundscapes.campomorro;
/* Stingers <=1,5 s pelo catalog.json. Os Special_Interface 5/6/7 duram
   2,75–9,52 s e invadiriam a rodada. Semântica ainda depende de escuta. */
const roundstart = seguros(['Interface/Interface_12-1.wav', 'Interface/Interface_12-4.wav']);
const roundwin = seguros(['Interface/Interface_5-1.wav', 'Interface/Interface_5-3.wav']);
const roundlose = seguros(['Interface/Interface_6-1.wav']);
const knife = seguros(['Combat/Whoosh_Metal_1-1.wav', 'Combat/Whoosh_Metal_1-2.wav', 'Combat/Whoosh_Metal_2-1.wav']);
const knifehit = seguros(['Combat/Stab_1-2.wav', 'Combat/Stab_1-5.wav', 'Combat/Stab_2-1.wav']);
const knifedeploy = seguros(['Combat/Draw_Weapon_Metal_1-1.wav', 'Combat/Draw_Weapon_Metal_1-2.wav', 'Combat/Draw_Weapon_Metal_2-1.wav']);
const dryfire = filtrar((f) => /^Guns\/Foley\/Dry_Fire_/.test(f));
/* Feedback tatil do laboratorio. Pools curtos e semanticamente separados: nao
   reutilizar tiro/reload como substituto de impacto, pickup ou navegacao. */
const impactsBySurface = {
  concrete: seguros(['Environment/Rock_Impact_21.wav', 'Environment/Rock_Impact_35.wav']),
  metal: seguros(['Combat/Shield_Metal_1-1.wav', 'Combat/Shield_Metal_1-2.wav']),
  wood: seguros(['Combat/Shield_Wood_2-1.wav', 'Combat/Shield_Wood_2-2.wav']),
  glass: seguros(['Misc/Glass_2-1.wav', 'Misc/Glass_2-2.wav']),
  dirt: seguros(['Environment/Soil_Impact_1-1.wav', 'Environment/Soil_Impact_1-2.wav']),
  water: seguros(['Environment/Water_Splash_6-1.wav', 'Environment/Water_Splash_6-3.wav']),
};
const characterImpact = {
  body: seguros(['Combat/Hit_Generic_1-1.wav', 'Combat/Hit_Generic_1-2.wav']),
  armor: seguros(['Combat/Armor_Foley_1-2.wav', 'Combat/Armor_Foley_1-3.wav']),
};
const pickupByKind = {
  weapon: seguros(['Guns/Foley/Handle_Ammo_1-1.wav', 'Guns/Foley/Handle_Ammo_1-14.wav']),
  ammo: seguros(['Guns/Foley/Insert_Ammo_1-7.wav', 'Guns/Foley/Insert_Ammo_1-17.wav']),
};
const weaponSwitchByClass = {
  pistol: seguros(['Guns/Foley/Hammer_Back_1-1.wav']),
  smg: seguros(['Guns/Foley/Safety_Off_1-1.wav']),
  rifle: seguros(['Guns/Foley/Handle_Ammo_1-4.wav']),
  shotgun: seguros(['Guns/Foley/Pumping_2-1.wav']),
  awp: seguros(['Guns/Foley/Loading_Gate_1-1.wav']),
};
const uiByAction = {
  click: seguros(['Interface/Interface_2-01.wav', 'Interface/Interface_2-02.wav']),
  hover: seguros(['Interface/Interface_9-3.wav', 'Interface/Interface_9-4.wav']),
  back: seguros(['Interface/Interface_10-1.wav', 'Interface/Interface_10-3.wav']),
};
const fallback = (pool, evento) => pool.length ? pool : candidatos(evento);
const runtime = {
  death: fallback(death, 'morte.corpo'), explosion: fallback(explosion, 'granada.explosao'),
  roundstart: fallback(roundstart, 'round.inicio'), roundwin: fallback(roundwin, 'round.vitoria'),
  roundlose: fallback(roundlose, 'round.derrota'), knife: fallback(knife, 'faca.swing'),
  knifehit: fallback(knifehit, 'faca.hit'), knifedeploy: fallback(knifedeploy, 'faca.deploy'),
  dryfire: fallback(dryfire, 'arma.dryfire'),
  grenadepin: fallback(grenadePin, 'granada.pino'),
  grenadethrow: fallback(grenadeThrow, 'granada.arremesso'),
  grenadebounce: fallback(grenadeBounce, 'granada.quique'),
};
const mapAudioRefs = Object.values(mapSoundscapes).flatMap((cfg) => [
  ...(cfg.loops || []).map((entry) => entry.src),
  ...(cfg.shots || []).flatMap((entry) => entry.srcs || []),
]);
const obrigatorios = [
  ...Object.entries(weapons).map(([arma, pool]) => [`${arma}.shot`, pool]),
  ['ak.magOut', magOut], ['ak.magIn', magIn], ['ak.bolt', bolt],
  ...Object.entries(footstepsBySurface).map(([surface, pool]) => [`passo.${surface}`, pool]),
  ...Object.entries(runtime),
  ...Object.entries(impactsBySurface).map(([surface, pool]) => [`impacto.${surface}`, pool]),
  ...Object.entries(characterImpact).map(([kind, pool]) => [`impacto.${kind}`, pool]),
  ...Object.entries(pickupByKind).map(([kind, pool]) => [`pickup.${kind}`, pool]),
  ...Object.entries(weaponSwitchByClass).map(([cls, pool]) => [`troca.${cls}`, pool]),
  ...Object.entries(uiByAction).map(([action, pool]) => [`ui.${action}`, pool]),
  ...(selectedGeneral ? Object.entries(selectedGeneral).map(([key, pool]) => [`locucao.${key}`, pool]) : []),
  ...(selectedRoundNumbers ? Object.entries(selectedRoundNumbers).map(([key, pool]) => [`locucao.round.${key}`, pool]) : []),
  ...(selectedCharacterVoices ? Object.entries(selectedCharacterVoices).flatMap(([id, events]) =>
    Object.entries(events).map(([event, pool]) => [`voz.${id}.${event}`, pool])) : []),
  ...(selectedMenuMusic ? [['menu.music', selectedMenuMusic]] : []),
  ...Object.entries(physicalProfiles).flatMap(([profile, cfg]) => [
    [`personagem.${profile}.hurt`, cfg.hurt], [`personagem.${profile}.death`, cfg.death],
  ]),
  ['ambiencias.mapa', mapAudioRefs],
];
const vazios = obrigatorios.filter(([, arr]) => !arr.length).map(([evento]) => evento);
if (vazios.length) {
  console.error(`recusado: shortlist não tem arquivo seguro/existente para ${vazios.join(', ')}`);
  process.exit(1);
}

const manifest = {
  _localLab: {
    tipo: 'local-fab-game-lab',
    aviso: 'Somente escuta local. Nenhum candidato está aprovado para release.',
    armasComTiroProprio: Object.keys(weapons).length,
    eventosRuntime: 4 + Object.keys(footstepsBySurface).length + Object.keys(runtime).length,
    mapasComAmbiencia: Object.keys(mapSoundscapes).length,
    perfisFisicos: Object.keys(physicalProfiles).length,
    ...(boomWeaponPack ? { armasBoomDesigned: Object.keys(boomWeaponPack.weapons).length } : {}),
    ...(fishAnnouncer ? { locucoesFishRounds: 7 } : {}),
    ...(legacyCallouts ? { locucoesLegadas: LEGACY_GENERAL_KEYS.length } : {}),
    somenteEscuta: 3,
    limitacoes: [
      'a identidade das 24 armas além da AK é candidata e exige escuta humana',
      'reload, reloadend e bolt ainda são pools globais no runtime',
      'impactos, pickup, troca e UI sao candidatos locais e ainda exigem escuta humana',
      'vozes físicas são perfis provisórios; não substituem dublagem autoral por personagem',
    ],
  },
  weaponSamples: true,
  ...(firearmsCc0 ? { weaponSamplesAuthentic: true } : {}),
  ...(boomWeaponPack ? { defaultWeaponPack: 'boom' } : {}),
  voice: { E: [], B: [], U: [], C: [], F: [] },
  round: { E: [], B: [], U: [], C: [], F: [] },
  weapons,
  ...(Object.keys(weaponCandidates).length ? { weaponCandidates } : {}),
  ...(boomWeaponPack ? { weaponPacks: { boom: boomWeaponPack } } : {}),
  ...(selectedGeneral ? { general: selectedGeneral } : {}),
  ...(selectedRoundNumbers ? { roundNumbers: selectedRoundNumbers } : {}),
  ...(selectedCharacterVoices ? { characterVoice: selectedCharacterVoices } : {}),
  ...(selectedCharacterVoiceText ? { characterVoiceText: selectedCharacterVoiceText } : {}),
  ...(selectedMenuMusic ? { menuMusic: selectedMenuMusic } : {}),
  jogo: {
    reload: magOut, reloadend: magIn, bolt,
    footsteps: footstepsBySurface.concrete,
    footstepsBySurface,
    impactsBySurface,
    characterImpact,
    pickupByKind,
    weaponSwitchByClass,
    uiByAction,
    ...runtime,
  },
  characterPhysical: { profiles: physicalProfiles, byCharacter: physicalByCharacter },
  mapSoundscapes,
};

mkdirSync(PUBLICO, { recursive: true });
function garantirSymlink(link, alvo) {
  if (existsSync(link) || (() => { try { lstatSync(link); return true; } catch { return false; } })()) {
    if (!lstatSync(link).isSymbolicLink()) {
      console.error(`recusado: ${link} já existe e não é symlink.`);
      process.exit(2);
    }
    const atual = realpathSync(resolve(dirname(link), readlinkSync(link)));
    if (atual !== realpathSync(alvo)) {
      console.error(`recusado: ${link} já aponta para outro lugar.`);
      process.exit(2);
    }
  } else {
    symlinkSync(alvo, link, 'dir');
  }
}
garantirSymlink(LINK, WAVS);
if (FIREARMS_CC0) garantirSymlink(FIREARMS_LINK, FIREARMS_CC0);
if (BOOM_GUNS) garantirSymlink(BOOM_GUNS_LINK, BOOM_GUNS);
if (FISH_ANNOUNCER) garantirSymlink(FISH_ANNOUNCER_LINK, FISH_ANNOUNCER);
if (LEGACY_CALLOUTS) garantirSymlink(LEGACY_CALLOUTS_LINK, LEGACY_CALLOUTS);
if (CHARACTER_VOICES) garantirSymlink(CHARACTER_VOICES_LINK, CHARACTER_VOICES);
if (MENU_MUSIC) garantirSymlink(MENU_MUSIC_LINK, MENU_MUSIC);

if (existsSync(MANIFEST)) {
  try {
    const atual = JSON.parse(readFileSync(MANIFEST, 'utf8'));
    if (atual?._localLab?.tipo !== 'local-fab-game-lab') {
      console.error(`recusado: ${MANIFEST} já existe e não pertence ao laboratório Fab.`);
      process.exit(2);
    }
  } catch (e) {
    console.error(`recusado: ${MANIFEST} existente não é JSON válido (${e.message}).`);
    process.exit(2);
  }
}
const temporario = `${MANIFEST}.tmp`;
writeFileSync(temporario, JSON.stringify(manifest, null, 2) + '\n');
renameSync(temporario, MANIFEST);

const total = obrigatorios.reduce((sum, [, pool]) => sum + pool.length, 0)
  + Object.values(weaponCandidates).reduce((sum, pool) => sum + Math.max(0, pool.length - 1), 0);
console.log(`laboratório Fab instalado: ${total} referências em ${Object.keys(weapons).length} armas, ${Object.keys(footstepsBySurface).length} superfícies e ${Object.keys(mapSoundscapes).length} mapas.`);
console.log('AK preservada: Gunshot_1-1. Demais armas/eventos são candidatos para escuta, não aprovados.');
if (firearmsCc0) console.log('Arsenal: 24 armas usam gravações CC0 semanticamente mapeadas; AK preserva o Fab aprovado.');
if (weaponCandidates.shotgun?.length) console.log('Shotgun: 6 takes reais disponíveis via ?shotguntake=1..6; padrão = Mossberg Model 190.');
if (boomWeaponPack) console.log(`BOOM GUNS Designed: ${Object.keys(boomWeaponPack.weapons).length} armas a ganho 0,70; ${boomWeaponPack.fallbackWeapons.join(', ')} usam o pack anterior pré-carregado. A/B: ?gunpack=boom&gunstyle=huge|natural|crispy|light&guntake=1..N.`);
if (fishAnnouncer) console.log('Fish announcer: nove callouts e rounds 1..7 ativos no catálogo privado autorizado.');
if (legacyCallouts) console.log('Callouts legados: headshot e tiers antigos restaurados somente para escuta local; kill simples volta para a voz da faccao.');
if (selectedCharacterVoices) console.log('Vozes próprias: 9/9 Funkeiros com select, kill, rádio e fim de round.');
if (selectedMenuMusic) console.log(`Música de menu: somente ${MENU_MUSIC_ACTIVE_IDS.join(', ')}.`);
console.log('Abra uma partida nova; os WAVs das armas sorteadas são pré-carregados antes do primeiro disparo.');
