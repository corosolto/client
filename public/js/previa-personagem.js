/* PRÉVIA DO PERSONAGEM no lobby e na seleção: modelo 3D, vídeo, retrato parado, miniatura e danças.
   `host.loja` diz o que está equipado; aparelho leve fica nos retratos. */
import * as THREE from 'three';
import { host } from './host.js';
import { VERSION } from './version.js';
import { LANG } from './i18n.js';
import { criaRenderer } from './glcontext.js';
import { aplicaSombraPalco } from './mapquality.js';
import { tretaPack } from './data/pack-definitions.js';
import { retratoFontes } from './data/retratos.js';
import { buildCharacter } from './characters.js';
import { charWeapon } from './data/elenco.js';
import { EMOTES_ENABLED } from './emote-features.js';
import { preloadEyewearAssets } from './eyewear.js';
import { preloadWeaponSkinCandidate } from './weapon-skins.js';
import {
  GLB_CHARS, GloveManifestUnavailable, buildCharacterModel, getGloveHandle, hasModel,
  preloadCharacterAssets, preloadCosmeticAssets, setEmoteDriver,
} from './glbchars.js';

const $ = (id) => document.getElementById(id);
const navOnly = new URLSearchParams(location.search).get('nav') === '1';
export let staticPreviews = false;   // também liga sozinho quando o navegador não dá WebGL à prévia
let aoTrocarDeTela = () => {};
export function ligaPreviaDoPersonagem(pagina) {
  staticPreviews = pagina.soRetratos;
  aoTrocarDeTela = pagina.aoTrocarDeTela;
}
export let pv = null;
let pvDrag = null;
/* Retrato hero só para quem tem arquivo (data/retratos.js; 18 ids não têm); senão o
   recorte/busto. Uma função alimenta prévia estática, snapshot 3D e qualidade baixa. */
export const portraitUrl = (def) => {
  const skin=host.loja.apresentaSkin(def.skinId,def.id);
  return skin?(skin.poster?`${skin.poster}?v=${VERSION}`:null):`${retratoFontes(def.id)[0]}?v=${VERSION}`;
};
/* Rede de segurança: a fonte seguinte da mesma lista, nunca a que acabou de falhar. */
export const portraitFallbackUrl = (def) => { const f=retratoFontes(def.id); return `${f[1]||f[0]}?v=${VERSION}`; };
/* VÍDEO DO PERSONAGEM (tela 03 do redesign): captura do próprio modelo, rig e clipe
   do jogo por tools/eval/char-native-vids.mjs. Falha de rede mantém o canvas/GLB. */
let pvVidToken = 0;
let pvImageToken = 0;
let pvCompactToken = 0;
let pvStaticKey = '';
let pvPosterFailure = null;
export const pvReducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
pvReducedMotion.addEventListener?.('change',event=>{if(event.matches){pvStopVideo();pv?.ctrl?.pararEmote?.();}if(pv)pv.renderDirty=true;sincronizaBarraEmotes();});
const pvCompact=matchMedia('(pointer: coarse) and (max-height: 560px)');
const pvNarrow=matchMedia('(max-width: 760px)');
pvCompact.addEventListener?.('change',()=>aoTrocarDeTela());
pvNarrow.addEventListener?.('change',()=>aoTrocarDeTela());
function resolvePreviewCharacter(def) {
  const skinId=Object.prototype.hasOwnProperty.call(def,'skinId')?def.skinId:host.loja.skin(def.id);
  return {...def,skinId:host.loja.apresentaSkin(skinId,def.id)?.id || null,eyewearId:host.loja.oculos()};
}
function previewVideoVisible() {
  return document.querySelector('.char-preview-box')?.classList.contains('has-video') === true;
}
export function previewModelActive(selectionOpen,hubOpen) {
  return !pvCompact.matches && (selectionOpen || (hubOpen && !pvNarrow.matches)) && !$('char-preview')?.classList.contains('hidden') && !previewVideoVisible();
}
export function previewUsesStills() {
  return staticPreviews || pvCompact.matches || (pvNarrow.matches && !$('main-menu')?.classList.contains('hidden'));
}
function previewHeroVisible() {
  const selection=$('char-select')?.classList.contains('hidden')===false;
  const hub=previewHubVisible();
  return !pvCompact.matches && (selection || (hub && !pvNarrow.matches)) && document.querySelector('.char-preview-box')?.checkVisibility?.()!==false;
}
function previewHubVisible() {
  const menu=$('main-menu');
  return menu?.classList.contains('hidden')===false && menu.dataset.hubTab==='jogar' && menu.dataset.hubNet==='sp';
}
export function clearCompactPreviews() {
  for(const prefix of ['hub-character','char-select']){
    const image=$(prefix+'-portrait'),label=$(prefix+'-equipment');
    if(image){image.dataset.previewKey='';image.dataset.previewToken='';image.onload=image.onerror=null;image.removeAttribute('src');image.hidden=true;}
    if(label)label.hidden=true;
  }
}
function pvSetFailureUi(active) {
  // R65-S1: o hub esconde .pv-equipment por CSS; só a classe de erro expõe o aviso.
  document.querySelector('.char-preview-box')?.classList.toggle('preview-failure', active && !previewVideoVisible());
}
function clearStaticPreview({finishPending=false}={}) {
  const my=++pvImageToken;pvStaticKey='';pvPosterFailure=null;pvSetFailureUi(false);
  const placeholder = $('char-preview-placeholder');
  if (placeholder) placeholder.hidden = true;
  const image=$('char-preview-static');
  if(image){
    const release=()=>{if(my!==pvImageToken)return;image.onload=image.onerror=null;image.removeAttribute('src');};
    image.onload=image.onerror=null;image.classList.add('hidden');
    // Na troca para o GLB, conclui o pedido já iniciado. Sair da tela cancela na hora.
    if(finishPending && image.src && !image.complete)image.onload=image.onerror=release;
    else release();
  }
  for(const id of ['char-preview-skin','char-preview-weapon']){const label=$(id);if(label){label.hidden=true;label.textContent='';}}
}
export function stopHiddenPreview() {
  if(previewHeroVisible())return;
  clearStaticPreview();pvStopVideo();
}
const previewCopy = (pt, en) => LANG === 'en' ? en : pt;
const previewUnavailableCaption = name => `${previewCopy('Prévia indisponível', 'Preview unavailable')}: ${name}`;
function previewPaintCaption(weapon, paint) {
  const names = { ak:'AK-47', m4:'M4', scar:'SCAR', pistol:previewCopy('Pistola', 'Pistol') };
  return `${previewCopy('Pintura', 'Paint')}: ${names[weapon.weaponId] || weapon.weaponId} · ${paint.name}`;
}
export function pvStopVideo() {
  pvVidToken++;
  const box = document.querySelector('.char-preview-box');
  const video = $('char-preview-video');
  if (!video) return;
  video.onloadeddata=null;video.onerror=null;
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.classList.add('hidden');
  box?.classList.remove('has-video');
  const label=$('char-preview-skin');
  if(label && pvPosterFailure){label.hidden=false;label.textContent=previewUnavailableCaption(pvPosterFailure);}
  pvSetFailureUi(Boolean(pvPosterFailure));
}
export function pvSetVideo(def) {
  const box = document.querySelector('.char-preview-box');
  const video = $('char-preview-video'), hints = document.querySelector('.pv-hints');
  if (!box || !video) return;
  def=resolvePreviewCharacter(def);
  const skin=host.loja.apresentaSkin(def.skinId,def.id);
  const src=skin?(skin.video?.webm || skin.video?.mp4):`/video/chars/${def.id}.webm`;
  if(!src || pvReducedMotion.matches || !previewHeroVisible()){pvStopVideo();return;}
  const url=`${src}?v=${VERSION}`;
  if(video.dataset.previewSrc===url && video.onloadeddata)return;
  pvStopVideo();
  const my = pvVidToken;
  video.dataset.previewSrc=url;
  box.classList.remove('has-video');
  video.classList.add('hidden');
  // no modo estático (sem WebGL) as dicas de GIRAR/ZOOM nunca aparecem — nem quando o vídeo falta
  if (hints) hints.classList.toggle('hidden', staticPreviews);
  video.onerror = () => {if(my===pvVidToken)pvStopVideo();};
  video.onloadeddata = async () => {
    if (my !== pvVidToken) return;
    try{await video.play();}catch{if(my===pvVidToken)pvStopVideo();return;}
    if(my!==pvVidToken)return;
    box.classList.add('has-video');
    pvSetFailureUi(false);
    video.classList.remove('hidden');
    const placeholder = $('char-preview-placeholder');
    if (placeholder) placeholder.hidden = true;
    const label=$('char-preview-skin');if(label){label.textContent=skin?.name || '';label.hidden=!skin;}
    if (hints) hints.classList.add('hidden');
  };
  video.src = url;
  video.load();
}
function showStaticPreview(def) {
  const canvas = $('char-preview'), image = $('char-preview-static'), hints = document.querySelector('.pv-hints');
  const skin=host.loja.apresentaSkin(def.skinId,def.id),label=$('char-preview-skin'),weaponLabel=$('char-preview-weapon');
  const weapon=armaDoPreview(def.id),paint=host.loja.apresentaPintura(weapon.weaponId,weapon.weaponSkinId);
  const key=JSON.stringify([def.id,def.skinId,skin?.poster,skin?.name,skin?.video,def.eyewearId,weapon,paint?.name]);
  if(key===pvStaticKey)return;
  pvStaticKey=key;pvPosterFailure=null;pvStopVideo();pvSetFailureUi(false);
  if(label){label.textContent=skin?.name || '';label.hidden=!skin;}
  if(weaponLabel){weaponLabel.textContent=paint?previewPaintCaption(weapon,paint):'';weaponLabel.hidden=!paint;}
  if (canvas) canvas.classList.add('hidden');
  const placeholder = $('char-preview-placeholder');
  if (placeholder) {
    placeholder.textContent = skin?.name || def.name;
    placeholder.hidden = false;
  }
  if (image) {
    const my=++pvImageToken;
    image.onload=image.onerror=null;image.removeAttribute('src');image.classList.add('hidden');
    const unavailable=()=>{pvPosterFailure=skin?.name || def.name;image.classList.add('hidden');pvSetFailureUi(true);if(label && !previewVideoVisible()){label.hidden=false;label.textContent=previewUnavailableCaption(pvPosterFailure);}};
    const src=portraitUrl(def);
    image.alt = skin?.name || def.name;
    if(src){
      image.onload=()=>{if(my!==pvImageToken)return;image.classList.remove('hidden');if(placeholder)placeholder.hidden=true;pvPosterFailure=null;pvSetFailureUi(false);if(label && !previewVideoVisible()){label.textContent=skin?.name || '';label.hidden=!skin;}};
      image.onerror = () => {if(my!==pvImageToken)return;image.onerror=null;if(skin)unavailable();else{image.onerror=()=>{if(my===pvImageToken)unavailable();};image.src=portraitFallbackUrl(def);}};
      image.src=src;
    }else unavailable();
  }
  if (hints) hints.classList.add('hidden');
}
function syncCompactPreview(def) {
  const skin=host.loja.apresentaSkin(def.skinId,def.id),weapon=armaDoPreview(def.id);
  const paint=host.loja.apresentaPintura(weapon.weaponId,weapon.weaponSkinId);
  const caption=[skin?.name,paint?previewPaintCaption(weapon,paint):null].filter(Boolean).join(' · ');
  const src=portraitUrl(def),key=JSON.stringify([def.id,def.skinId,src,caption]);
  const hub=(pvCompact.matches || pvNarrow.matches) && previewHubVisible();
  const selection=pvCompact.matches && $('char-select')?.classList.contains('hidden')===false;
  for(const [imageId,labelId,active] of [['hub-character-portrait','hub-character-equipment',hub],['char-select-portrait','char-select-equipment',selection]]){
    const image=$(imageId),label=$(labelId);if(!image || !label)continue;
    if(!active){
      image.dataset.previewKey='';image.dataset.previewToken='';image.onload=image.onerror=null;image.removeAttribute('src');image.hidden=true;
      const desktopHub=imageId==='hub-character-portrait' && previewHubVisible();
      label.textContent=desktopHub?caption:'';label.hidden=!desktopHub || !caption;continue;
    }
    if(image.dataset.previewKey===key)continue;
    image.dataset.previewKey=key;const my=String(++pvCompactToken);image.dataset.previewToken=my;let fallback=false;
    image.onload=image.onerror=null;image.removeAttribute('src');image.hidden=true;
    label.textContent=caption;label.hidden=!caption;image.alt=skin?.name || def.name;
    const unavailable=()=>{image.hidden=true;label.hidden=false;label.textContent=`${previewUnavailableCaption(skin?.name || def.name)}${paint?` · ${paint.name}`:''}`;};
    if(src){
      image.onload=()=>{if(image.dataset.previewToken!==my)return;image.hidden=false;label.textContent=caption;label.hidden=!caption;};
      image.onerror=()=>{if(image.dataset.previewToken!==my)return;if(!skin && !fallback){fallback=true;image.src=portraitFallbackUrl(def);}else unavailable();};
      image.src=src;
    }else unavailable();
  }
}
function ensurePreview() {
  if (previewUsesStills()) return null;
  if (pv) return pv;
  const canvas = $('char-preview');
  const r = criaRenderer({ canvas, alpha: true }, { optional: true });
  if (!r) { staticPreviews = true; return null; }
  // 640² de backing pro preview GIGANTE da tela nova (era 400² pra 380 CSS px).
  // O downscale continua dando borda limpa em qualquer tamanho de exibição.
  r.setSize(640, 640, false);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  // Sombra de contato: só a key projeta, com o frustum colado no boneco (custo fixo por quadro).
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffe6c0, 0x5a4a38, 1.1));
  // Key alta e quase frontal: a 64° a sombra fica sob os pés; a 42° virava um rastro cortado pela caixa.
  const key = new THREE.DirectionalLight(0xffe0b3, 2.1); key.position.set(0.7, 6, 2.8); scene.add(key);
  key.castShadow = true;
  aplicaSombraPalco(key);
  key.shadow.bias = -0.0012; key.shadow.normalBias = 0.02;
  // Frustum maior que o plano: fora dele o mapa é amostrado na borda e a sombra ganha corte reto.
  const sombraCam = key.shadow.camera;
  sombraCam.left = -1.6; sombraCam.right = 1.6; sombraCam.top = 1.6; sombraCam.bottom = -1.6;
  sombraCam.near = 4.4; sombraCam.far = 7.9; sombraCam.updateProjectionMatrix();
  // Rim de recorte quase neutro, como na referência (borda do ombro em 36,38,37 sobre fundo 26,21,10).
  const rim = new THREE.DirectionalLight(0xe6eeff, 1.6); rim.position.set(-2.4, 3.2, -2.6); scene.add(rim);
  // Chão invisível: o ShadowMaterial só pinta onde a sombra cai, então o canvas segue
  // transparente e a poça de luz lima do CSS continua aparecendo por baixo.
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.ShadowMaterial({ opacity: 0.68 }));
  chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; scene.add(chao);
  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  cam.position.set(0, 1.3, 3.2); cam.lookAt(0, 0.92, 0);
  pv = { r, scene, cam, model: null };
  // GIRAR/ZOOM de verdade — a dica embaixo do canvas não pode ser enfeite.
  // Arrastar gira o modelo; scroll aproxima.
  canvas.addEventListener('pointerdown', e => {
    pvDrag = { x: e.clientX, yaw: pv.model ? pv.model.rotation.y : 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (pvDrag && pv.model) { pv.model.rotation.y = pvDrag.yaw + (e.clientX - pvDrag.x) * 0.012; pv.renderDirty = true; }
  });
  canvas.addEventListener('pointerup', () => { pvDrag = null; });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    pv.cam.position.z = Math.min(4.6, Math.max(2.2, pv.cam.position.z + e.deltaY * 0.002));
    pv.renderDirty = true;
  }, { passive: false });
  return pv;
}
/* Miniatura da lista: câmera própria de retrato, render a 640² gravado a 128² e fundo opaco, com a mesma
   luz e o mesmo material da prévia grande. Com a câmera larga o boneco saía cinza e com ~28 px. */
// ?thumbcam=0 volta à câmera larga, caso o retrato corte mal algum personagem.
const THUMB_PORTRAIT = new URLSearchParams(location.search).get('thumbcam') !== '0';
const THUMB_PX = 128;
let _thumbCam = null;
function thumbCam() {
  if (!THUMB_PORTRAIT) return ensurePreview().cam;
  if (_thumbCam) return _thumbCam;
  // Retrato da cintura para cima: ~1,15 m de altura visível, para camisa, pele e cabelo lerem a 56 px.
  const c = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  c.position.set(0, 1.30, 2.15); c.lookAt(0, 1.24, 0);
  _thumbCam = c;
  return c;
}
export function snapThumb(obj, fallbackUrl) {
  const p = ensurePreview();
  if (!p) return fallbackUrl;
  const prevVis = p.model ? p.model.visible : false;
  if (p.model) p.model.visible = false;
  p.scene.add(obj);
  p.r.render(p.scene, thumbCam());
  const c = document.createElement('canvas'); c.width = c.height = THUMB_PX;
  const x = c.getContext('2d');
  x.fillStyle = '#1c1812';              // = var(--bg-700): a miniatura já nasce composta
  x.fillRect(0, 0, THUMB_PX, THUMB_PX);
  x.drawImage(p.r.domElement, 0, 0, THUMB_PX, THUMB_PX);   // backing 640² -> 128²: downscale = antialias de graça
  p.scene.remove(obj);
  if (p.model) p.model.visible = prevVis;
  p.renderDirty = true;
  return c.toDataURL();
}
/* O personagem do lobby segura a arma equipada, com a pintura dela; sem skin vale a arma de vibe (charWeapon). */
const ORDEM_ARMA_EQUIPADA = ['ak', 'm4', 'scar', 'pistol'];
function armaDoPreview(charId) {
  const pack = tretaPack(host.loja.pacote());
  const skinDe = (weaponId) => pack?.weaponSkins?.[weaponId] || host.loja.pintura(weaponId);
  const daVibe = charWeapon(charId);
  // Preferência: a arma do personagem, se ela mesma tiver pintura equipada.
  const luva = pack?.gloveSkin || host.loja.luva();
  if (skinDe(daVibe)) return { weaponId: daVibe, weaponSkinId: skinDe(daVibe), gloveSkinId: luva };
  const comSkin = ORDEM_ARMA_EQUIPADA.find((weaponId) => skinDe(weaponId));
  return comSkin ? { weaponId: comSkin, weaponSkinId: skinDe(comSkin), gloveSkinId: luva }
    : { weaponId: daVibe, weaponSkinId: null, gloveSkinId: luva };
}
let pvToken = 0;
/* Enquadramento de QA (skins-gauntlet): mão direita no quadro inteiro e idle congelado.
   Fica atrás de ?pvcam=maos - sem a flag, nada muda para o jogador. */
const PV_CAM_MAOS = new URLSearchParams(location.search).get('pvcam') === 'maos';
function enquadrarMaos(p, m) {
  let mao = null;
  m.group.traverse((o) => { if (!mao && o.isBone && /right.?hand|hand.?r\b|rhand|r_hand/i.test(o.name)) mao = o; });
  if (!mao) return;
  // mede a pose que o loop() de fato desenha: ctrl (idle+IK) restaura o overlay que mixer.update(0) desfaz
  if (p.ctrl) p.ctrl.update(0, 0, false, 0); else if (p.mixer) p.mixer.update(0);
  if (p.mixer) p.mixer.timeScale = 0;
  m.group.updateMatrixWorld(true);
  const alvo = new THREE.Vector3().setFromMatrixPosition(mao.matrixWorld);
  p.cam.position.set(alvo.x + 0.42, alvo.y + 0.12, alvo.z + 0.52);
  p.cam.lookAt(alvo);
  p.cam.updateProjectionMatrix();
  p.travado = true;    // o loop() não devolve o giro automático nem o zoom padrão
}
/* EMOTES do lobby: `js/emotes.js` entra por import() DINÂMICO no clique em DANÇAR —
   boot não paga nada (régua eval:emotes, EM5). Decisões: docs/EMOTES-BR.md. */
let emotesMod = null, emotesMontados = false;
async function carregaEmotes() {
  if (emotesMod) return emotesMod;
  const m = await import('./emotes.js');
  setEmoteDriver(m.EMOTE_DRIVER);
  emotesMod = m;
  return m;
}
function sincronizaBarraEmotes() {
  const barra = document.getElementById('pv-emotes');
  if (!barra) return;
  const temBoneco = !staticPreviews && !pvReducedMotion.matches && !!(pv && pv.ctrl);
  barra.hidden = !temBoneco;
  if (!temBoneco) { emotesMontados = false; barra.innerHTML = '<button id="pv-emote-abrir" class="pv-emote-btn pv-emote-abrir" type="button">DANÇAR</button>'; religaAbrirEmotes(); }
}
function religaAbrirEmotes() {
  if (!EMOTES_ENABLED) return;
  const b = document.getElementById('pv-emote-abrir');
  if (b) b.onclick = montaBarraEmotes;
}
function pvTocaEmote(id, botao) {
  const ctrl = pv && pv.ctrl;
  if (!ctrl || pvReducedMotion.matches) return;
  const barra = document.getElementById('pv-emotes');
  const ligado = ctrl.emoteAtual() === id;
  barra?.querySelectorAll('.pv-emote-btn[aria-pressed]')?.forEach((b) => b.setAttribute('aria-pressed', 'false'));
  if (ligado) { ctrl.pararEmote(); return; }        // clicar de novo no mesmo passo: para
  ctrl.emote(id);
  if (botao) botao.setAttribute('aria-pressed', 'true');
}
async function montaBarraEmotes() {
  const barra = document.getElementById('pv-emotes');
  if (!barra || emotesMontados) return;
  barra.classList.add('carregando');
  const m = await carregaEmotes();
  emotesMontados = true;
  barra.classList.remove('carregando');
  barra.innerHTML = '';
  for (const e of m.EMOTES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pv-emote-btn';
    b.dataset.emote = e.id;
    b.textContent = e.nome;
    b.title = e.origem;                // a origem da dança fica à mão de quem joga
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => pvTocaEmote(e.id, b);
    barra.appendChild(b);
  }
  // o primeiro clique em DANÇAR já põe o boneco pra dançar: ninguém clica pra ver lista
  const primeiro = barra.querySelector('.pv-emote-btn');
  if (primeiro) pvTocaEmote(primeiro.dataset.emote, primeiro);
}
religaAbrirEmotes();

export function pvSetChar(def) {
  def = resolvePreviewCharacter(def);
  const my = ++pvToken;
  syncCompactPreview(def);
  if(!previewHeroVisible()){
    clearStaticPreview();pvStopVideo();
    $('char-preview')?.classList.add('hidden');sincronizaBarraEmotes();return;
  }
  if (previewUsesStills()) { showStaticPreview(def); sincronizaBarraEmotes(); return; }
  const p = ensurePreview();
  if (!p) { showStaticPreview(def); return; }
  const showCanvas=()=>{
    p.r.render(p.scene, p.cam);
    p.renderDirty = false;
    clearStaticPreview({finishPending:true});pvStopVideo();
    $('char-preview')?.classList.remove('hidden');$('char-preview-static')?.classList.add('hidden');
    document.querySelector('.pv-hints')?.classList.remove('hidden');
    for(const id of ['char-preview-skin','char-preview-weapon']){const label=$(id);if(label)label.hidden=true;}
  };
  // Conta, loja e passe respondem depois do boot e pedem o mesmo boneco: remontar fazia ele sumir e voltar.
  const arma = armaDoPreview(def.id), corpo = JSON.stringify([def.id, def.skinId]), chave = JSON.stringify([corpo, def.eyewearId, arma]);
  if (p.montado === chave) { showCanvas(); return; }
  if (p.corpo !== corpo || $('char-preview')?.classList.contains('hidden')) showStaticPreview(def);
  // Swap to the real rigged GLB (idle) once loaded, if this is still the selection.
  const showBox = () => {   // procedural fallback (only when there's no GLB at all)
    if (p.model) p.scene.remove(p.model);
    p.mixer = null; p.ctrl = null; p.montado = p.corpo = null;
    p.model = buildCharacter(def).group;
    p.model.rotation.y = -0.4;
    p.scene.add(p.model);
    const { dataset } = $('char-preview');
    delete dataset.glb;
    dataset.character = def.id;
    showCanvas();
  };
  // ?nav=1 mantém o preview procedural; web-assets.spec.js cobre o GLB real.
  if (navOnly) { showBox(); return; }
  if (GLB_CHARS.has(def.id)) {
    // O retrato mantém a identidade selecionada enquanto o GLB carrega ou falha.
    Promise.all([preloadCharacterAssets([def.id], { weapons:[arma.weaponId] }),preloadCosmeticAssets([def.skinId]),preloadEyewearAssets([def.eyewearId]),
      preloadWeaponSkinCandidate(arma.weaponSkinId)])
      .then(() => {
        const pending = arma.gloveSkinId ? getGloveHandle(def.id, def.skinId)?.preload() : null;
        return pending?.catch((e) => { if (!(e instanceof GloveManifestUnavailable)) throw e; e.warn(); });
      }).then(() => {
      if (my !== pvToken || !previewHeroVisible()) return;
      // Porte de exibição: arma atravessada no peito, como vitrine. Ângulos em glbchars.js; no jogo nada muda.
      const m = hasModel(def.id, def.skinId) ? buildCharacterModel(def, { weaponId: arma.weaponId, weaponSkinId: arma.weaponSkinId, gloveSkinId: arma.gloveSkinId, preview: true }) : null;
      if (!m) return;
      if (p.model) p.scene.remove(p.model);
      // Evidência do que foi montado na mão (régua LB20): os valores saem do objeto 3D,
      // não da intenção - canvas não se lê e intenção não prova nada.
      const cv = $('char-preview');
      let armaNaMao = null, pinturaNaMao = '', luvaNaMao = '';
      m.group.traverse((o) => {
        if (!armaNaMao && (o.name === 'arma-glb' || o.name === 'arma-caixa')) armaNaMao = o;
        if (!pinturaNaMao && o.userData?.weaponSkin) pinturaNaMao = o.userData.weaponSkin;
        if (!luvaNaMao && o.userData?.gloveSkin) luvaNaMao = o.userData.gloveSkin;
      });
      cv.dataset.glb = '1';
      cv.dataset.character = def.id;
      cv.dataset.skin = m.skinId || '';
      cv.dataset.arma = armaNaMao ? arma.weaponId : '';
      cv.dataset.armaSkin = pinturaNaMao;
      cv.dataset.luva = luvaNaMao;
      m.group.rotation.y = -0.4;
      const emoteAnterior = p.ctrl?.emoteAtual?.() || null;
      p.model = m.group; p.mixer = m.mixer; p.ctrl = m.ctrl; p.corpo = corpo;
      // pintura ou luva que não carregou continua sendo pedida no próximo evento
      p.montado = pinturaNaMao === (arma.weaponSkinId || '') && luvaNaMao === (arma.gloveSkinId || '') ? chave : null;
      // trocar de personagem com a dança ligada mantém a dança (o passo é do jogador,
      // não do boneco) — sem isso o emote morre calado a cada clique na lista
      if (emoteAnterior && m.ctrl) m.ctrl.emote(emoteAnterior);
      sincronizaBarraEmotes();
      p.scene.add(m.group);
      // ?pvcam=maos (régua): câmera na mão e idle congelado - com o preview animando, duas
      // capturas do MESMO equipamento já saem diferentes e nenhuma comparação vale.
      if (PV_CAM_MAOS) enquadrarMaos(p, m);
      showCanvas();
    }).catch(() => { if (my === pvToken && previewHeroVisible()) showStaticPreview(def); });
  } else {
    showBox();
  }
}
function pvThumb(def) {
  if (previewUsesStills()) return portraitUrl(def);
  // Miniatura procedural pelo mesmo snapThumb do GLB: duas aparências na mesma lista não.
  const box = buildCharacter(def).group; box.rotation.y = 0.55;
  return snapThumb(box, portraitUrl(def));
}
