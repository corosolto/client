/* Qualidade baixa: a luz assada do mapa sem passe de tela nem alvo extra, que é o que o celular aguenta.
   O que entra e o que fica de fora: docs/docs/render-pipeline.md. */
import * as THREE from 'three';
import { LuzGlobal, comoTela } from './luz-global.js';
import { Olho } from './luz-de-tela.js';

const query = () => new URLSearchParams(location.search);

export function ligaLuzDireta(renderer, { tom, base }) {
  const gl2 = renderer.capabilities.isWebGL2 && (renderer.extensions.has?.('EXT_color_buffer_float') || renderer.extensions.has?.('EXT_color_buffer_half_float'));
  if (!gl2 || query().get('gi') === '0' || query().get('direta') === '0') return false;
  const cru = renderer.render.bind(renderer), sm = renderer.shadowMap;
  let fundo = null, atual = null;   // `fundo` é o cenário do menu; a cena da mão é desenhada depois do mundo e usa a luz de onde o jogador está
  const luzDaCena = (scene) => {
    const u = scene.userData; if (u.__lg || !u.vmPass || !u.mundo?.sun) return u.__lg || null;
    const im = scene.background?.isTexture && scene.background.image; if (scene.background?.isTexture && !(im && (im.data || im.width))) return null;
    const lg = u.__lg = new LuzGlobal(renderer, scene, u.mundo, u.mapa, true); lg.fotografa = (s, c) => comSombra(lg, () => comTom(lg, () => cru(s, c), 2)); return lg;
  };
  const comTom = (lg, fn, modo = 1) => {
    const e = renderer.toneMappingExposure, p = lg.par; renderer.toneMappingExposure = base * p.exposicao * (lg.olho || 1);
    tom[0] = p.contraste - 1; tom[1] = p.cor; tom[2] = p.tinta; tom[3] = modo;
    try { fn(); } finally { renderer.toneMappingExposure = e; tom.fill(0); }
  };
  const comSombra = (lg, fn) => {
    const antes = [sm.enabled, sm.autoUpdate, sm.needsUpdate]; sm.enabled = true; sm.autoUpdate = sm.needsUpdate = false; lg.sombraFixa(true);
    try { fn(); } finally { lg.sombraFixa(false); [sm.enabled, sm.autoUpdate, sm.needsUpdate] = antes; }
  };
  /* O cenário do menu é o mapa da partida. Desenhado com sombra (uma vez só), ele já deixa prontos os programas dela. */
  const menu = (scene, camera) => {
    const antes = [sm.enabled, sm.autoUpdate]; sm.enabled = true; sm.autoUpdate = false; sm.needsUpdate = !fundo.sombreado; fundo.sombreado = true;
    try { cru(scene, camera); } finally { [sm.enabled, sm.autoUpdate] = antes; }
  };
  const mundo = (lg, scene, camera, modo) => comSombra(lg, () => comTom(lg, () => { lg.liga(); try { cru(scene, camera); } finally { lg.desliga(); } }, modo));
  // água e poeira são cor de tela: recebem o inverso da exposição da cena
  const cruas = (lg) => { const u = lg.scene.userData; for (const x of [...(u.waters || []).map((w) => w.material.uniforms), ...(u.softs || []).map((s) => s.uniforms)]) if (x.uGanho) x.uGanho.value = 1 / lg.par.exposicao; };
  // dez pontos por onde se joga, cada um virado para um lado
  const vistas = (lg) => {
    const nos = lg.mundo.waypoints?.nodes || [], n = Math.min(10, nos.length);
    return Array.from({ length: n }, (_, k) => { const p = nos[Math.floor((k + 0.5) * nos.length / n)], c = new THREE.PerspectiveCamera(75, 1.5, 0.1, 400), y = (p.y || 0) + 1.6; c.position.set(p.x, y, p.z); c.lookAt(p.x + Math.sin(k * 2.4), y, p.z + Math.cos(k * 2.4)); c.updateMatrixWorld(); return c; });
  };
  const abreOlho = (lg) => {
    if (!lg.par.claro || query().get('olho') === '0') { lg.olho = 1; return; }
    const o = new Olho({ alvo: lg.par.claro / (base * lg.par.exposicao) }), foto = comoTela(new THREE.WebGLRenderTarget(48, 32, { type: THREE.HalfFloatType }), renderer);
    lg.olho = lg._semGente(() => o.mede(renderer, vistas(lg), foto, (c) => mundo(lg, lg.scene, c, 2))); o.dispose(); foto.dispose();
  };
  const avanca = (lg, camera, tudo) => { if (!lg.fixa) lg.sombraDoMapa(cru, camera); if (!lg.avanca(cru, camera, tudo)) return; cruas(lg); if (!lg.olho) abreOlho(lg); };
  renderer.render = (scene, camera) => {
    if (atual?.vm === scene) { const { lg } = atual; lg.naMao(atual.camera); try { comTom(lg, () => cru(scene, camera)); } finally { lg.naMao(null); } return; }
    const lg = scene.isScene && luzDaCena(scene); if (!lg) return fundo?.scene === scene && renderer.getRenderTarget() === null ? menu(scene, camera) : cru(scene, camera);
    if (renderer.getRenderTarget() === null) { if (!lg.olho) avanca(lg, camera); atual = lg.olho ? { lg, vm: scene.userData.vmPass.scene, camera } : null; }
    if (lg.olho) mundo(lg, scene, camera); else cru(scene, camera);
  };
  renderer.preparaCena = async (scene, camera, prazo = 9000) => {
    const ate = performance.now() + prazo, espera = (ms) => new Promise((r) => setTimeout(r, ms));
    while (scene.userData.mundo?.sun && scene.userData.vmPass && !luzDaCena(scene) && performance.now() < ate - prazo / 2) await espera(20);
    const lg = scene.userData.__lg, vm = lg && scene.userData.vmPass, antes = sm.enabled; let feitos = [];
    if (lg) lg.sombraDoMapa(cru, camera); else if (scene.userData.vmPass) return; else fundo = { scene, sombreado: false };
    sm.enabled = true;
    try { feitos = [...renderer.compile(scene, camera)]; sm.enabled = antes; if (vm) feitos.push(...renderer.compile(vm.scene, vm.camera)); }
    catch (e) { console.warn('[luz] compilação em paralelo falhou', e); } finally { sm.enabled = antes; }
    // o mesmo material em malha solta e em lote tem um programa para cada
    const falta = (m) => [...(renderer.properties.get(m).programs?.values() || [])].some((p) => !p.isReady());
    while (performance.now() < ate && (feitos = feitos.filter(falta)).length) await espera(10);
    if (lg) avanca(lg, camera, true);
  };
  renderer.liberaPosDaCena = (scene) => { if (atual?.lg === scene.userData.__lg) atual = null; if (fundo?.scene === scene) { fundo = null; scene.traverse((o) => { if (o.isLight) o.shadow?.dispose(); }); } scene.userData.__lg?.dispose(); scene.userData.__lg = null; };
  return true;
}
