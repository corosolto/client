/* Qualidade baixa: a luz assada do mapa sem passe de tela nem alvo extra, que é o que o celular aguenta.
   O que entra e o que fica de fora: docs/docs/render-pipeline.md. */
import * as THREE from 'three';
import { LuzGlobal } from './luz-global.js';
import { Olho } from './luz-de-tela.js';

const query = () => new URLSearchParams(location.search);

export function ligaLuzDireta(renderer, { tom, base }) {
  const gl2 = renderer.capabilities.isWebGL2 && (renderer.extensions.has?.('EXT_color_buffer_float') || renderer.extensions.has?.('EXT_color_buffer_half_float'));
  if (!gl2 || query().get('gi') === '0' || query().get('direta') === '0') return false;
  const cru = renderer.render.bind(renderer), sm = renderer.shadowMap;
  let atual = null;   // a cena da mão é desenhada depois do mundo e usa a luz de onde o jogador está
  const luzDaCena = (scene) => {
    const u = scene.userData; if (u.__lg || !u.vmPass || !u.mundo?.sun) return u.__lg || null;
    const im = scene.background?.isTexture && scene.background.image; if (scene.background?.isTexture && !(im && (im.data || im.width))) return null;
    return (u.__lg = new LuzGlobal(renderer, scene, u.mundo, u.mapa, true));
  };
  const comTom = (lg, fn) => {
    const e = renderer.toneMappingExposure, p = lg.par; renderer.toneMappingExposure = base * p.exposicao * (lg.olho || 1);
    tom[0] = p.contraste - 1; tom[1] = p.cor; tom[2] = p.tinta; tom[3] = 1;
    try { fn(); } finally { renderer.toneMappingExposure = e; tom.fill(0); }
  };
  const mundo = (lg, scene, camera) => comTom(lg, () => {
    const antes = [sm.enabled, sm.autoUpdate, sm.needsUpdate]; sm.enabled = true; sm.autoUpdate = sm.needsUpdate = false;
    lg.liga(); lg.sombraFixa(true);
    try { cru(scene, camera); } finally { lg.sombraFixa(false); lg.desliga(); [sm.enabled, sm.autoUpdate, sm.needsUpdate] = antes; }
  });
  // água e poeira são cor de tela: recebem o inverso da exposição da cena
  const cruas = (lg) => { const u = lg.scene.userData; for (const x of [...(u.waters || []).map((w) => w.material.uniforms), ...(u.softs || []).map((s) => s.uniforms)]) if (x.uGanho) x.uGanho.value = 1 / lg.par.exposicao; };
  // dez pontos por onde se joga, cada um virado para um lado
  const vistas = (lg) => {
    const nos = lg.mundo.waypoints?.nodes || [], n = Math.min(10, nos.length);
    return Array.from({ length: n }, (_, k) => { const p = nos[Math.floor((k + 0.5) * nos.length / n)], c = new THREE.PerspectiveCamera(75, 1.5, 0.1, 400), y = (p.y || 0) + 1.6; c.position.set(p.x, y, p.z); c.lookAt(p.x + Math.sin(k * 2.4), y, p.z + Math.cos(k * 2.4)); c.updateMatrixWorld(); return c; });
  };
  const abreOlho = (lg) => {
    if (!lg.par.claro || query().get('olho') === '0') { lg.olho = 1; return; }
    const o = new Olho({ alvo: lg.par.claro / (base * lg.par.exposicao) }); lg.olho = lg._semGente(() => o.mede(renderer, vistas(lg), (c) => mundo(lg, lg.scene, c))); o.dispose();
  };
  const avanca = (lg, camera, tudo) => { if (!lg.avanca(cru, camera, tudo)) return; if (!lg.fixa) lg.sombraDoMapa(cru, camera); cruas(lg); if (!lg.olho) abreOlho(lg); };
  renderer.render = (scene, camera) => {
    if (atual?.vm === scene) { const { lg } = atual; lg.naMao(atual.camera); try { comTom(lg, () => cru(scene, camera)); } finally { lg.naMao(null); } return; }
    const lg = scene.isScene && luzDaCena(scene); if (!lg) return cru(scene, camera);
    if (renderer.getRenderTarget() === null) { if (!lg.olho) avanca(lg, camera); atual = lg.fixa ? { lg, vm: scene.userData.vmPass.scene, camera } : null; }
    if (lg.fixa) mundo(lg, scene, camera); else cru(scene, camera);
  };
  renderer.preparaCena = async (scene, camera, prazo = 9000) => {
    const ate = performance.now() + prazo, espera = (ms) => new Promise((r) => setTimeout(r, ms));
    while (scene.userData.mundo?.sun && scene.userData.vmPass && !luzDaCena(scene) && performance.now() < ate - prazo / 2) await espera(20);
    const lg = scene.userData.__lg; if (!lg) return;
    const vm = scene.userData.vmPass, antes = sm.enabled; let feitos = [];
    lg.sombraDoMapa(cru, camera); sm.enabled = true;
    try { feitos = [...renderer.compile(scene, camera)]; sm.enabled = antes; feitos.push(...renderer.compile(vm.scene, vm.camera)); }
    catch (e) { console.warn('[luz] compilação em paralelo falhou', e); } finally { sm.enabled = antes; }
    const falta = (m) => renderer.properties.get(m).currentProgram?.isReady() === false;
    while (performance.now() < ate && (feitos = feitos.filter(falta)).length) await espera(10);
    avanca(lg, camera, true);
  };
  renderer.liberaPosDaCena = (scene) => { if (atual?.lg === scene.userData.__lg) atual = null; scene.userData.__lg?.dispose(); scene.userData.__lg = null; };
  return true;
}
