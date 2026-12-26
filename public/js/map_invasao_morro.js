/* Invasão do Morro: favela em ladeira com três subidas, na luz do fim da tarde. Medidas em map_invasao_morro_planta.js. */
import * as THREE from 'three';
import { AMB_LOOPS } from './soundscape.js';
import { aplicaSombraSol } from './mapquality.js';
import { applyLook } from './map_sky.js';
import { navegacao } from './map_navegacao.js';
import { LIMITES } from './map_invasao_morro_planta.js';
import { NASCIMENTOS, BANDEIRAS, ROTAS, TRILHAS, ARMAS, repartePorRota } from './map_invasao_morro_jogo.js';
import { chaoDoMorro, corposDoMorro } from './map_invasao_morro_chao.js';
import { ergueMorro, pincel } from './map_invasao_morro_volumes.js';
import { espalhaObjetos } from './map_invasao_morro_objetos.js';
import { ergueFundo } from './map_invasao_morro_fundo.js';

export const INVASAO_MORRO_PROPS = [];

export function buildInvasaoMorro(scene, T) {
  const root = new THREE.Group(), occluders = [], recursos = [];
  root.name = 'invasao_morro'; scene.add(root);
  const chao = chaoDoMorro(), colliders = corposDoMorro(chao), { groundHeightAt, pisosEm } = chao;

  const { hemi, sun } = applyLook(scene, T, 'invasao_morro');
  Object.assign(sun.shadow.camera, { left: -76, right: 76, top: 62, bottom: -52, near: 1, far: 260 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  aplicaSombraSol(sun);
  const adota = (m, segura) => { if (!segura) m.userData.nonSolidSurface = true; root.add(m); if (segura) occluders.push(m); };

  /* A textura de concreto tem trinca, então só a parede rebocada usa. A cor do material desfaz a média dela. */
  const reboco = new THREE.MeshStandardMaterial({ map: T.concrete, vertexColors: true, roughness: 0.94, color: new THREE.Color(3.1, 3.4, 3.9) }), lisa = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }), t = pincel();
  ergueMorro(t, chao); espalhaObjetos(t, chao);
  t.malhas(lisa, (m) => { const { tipo } = m.userData; if (tipo === 'reboco') m.material = reboco; m.castShadow = tipo === 'solido' || tipo === 'reboco'; m.receiveShadow = true; recursos.push(m.geometry); adota(m, tipo !== 'detalhe'); });
  recursos.push(reboco, lisa);
  const [longe, doFundo] = ergueFundo(); recursos.push(...doFundo); for (const m of longe) adota(m, false);

  const marcador = new THREE.BoxGeometry(0.14, 0.12, 1), marcadorMat = new THREE.MeshStandardMaterial({ color: 0xc9a227 });
  recursos.push(marcador, marcadorMat);
  const pickups = ARMAS.map(({ rota, arma, x, z, y }, k) => {
    const mesh = new THREE.Mesh(marcador, marcadorMat);
    mesh.position.set(x, groundHeightAt(x, z, y) + 0.07, z); mesh.rotation.y = k * 0.7; mesh.userData.nonSolidSurface = true; root.add(mesh);
    return { x, z, kind: arma, weapon: arma, rota, readyAt: 0, mesh };
  });

  return {
    root, colliders, occluders, decalSolids: [root], groundHeightAt, slowAt: () => false, sun, hemi, pickups,
    spawns: Object.fromEntries(Object.entries(NASCIMENTOS).map(([lado, vagas]) => [lado, vagas.map((s) => ({ ...s }))])),
    sound: { loops: [{ src: AMB_LOOPS.cidade, global: true, pos: [0, 3, 40], radius: 240, vol: 0.1 }, { src: AMB_LOOPS.funk, pos: [-13.9, 14.5, -31], radius: 34, vol: 0.24 }, { src: AMB_LOOPS.passaros, pos: [0, 20, -40], radius: 70, vol: 0.12 }], bioma: 'favela' },
    ctfPoints: BANDEIRAS.map((b) => ({ ...b })), rotas: ROTAS, bounds: { ...LIMITES }, waterSurfaceAt: () => null, pisosEm,
    mantleEm: (x, z, y) => pisosEm(x, z).some((piso) => Math.abs(piso - y) < 0.3),
    authoredSpawnYaw: true, snapDownSteps: true, layeredNavigation: true, botLayeredNavigation: true,
    ...navegacao({ colliders, groundHeightAt, pisosEm, limites: LIMITES, pontos: [...Object.values(NASCIMENTOS).flat(), ...BANDEIRAS], rotas: TRILHAS, passo: 3, junto: 0.5, encarece: repartePorRota }),
    update() {},
    dispose() { scene.remove(root, hemi, sun, sun.target); sun.shadow.dispose(); for (const r of recursos.splice(0)) r.dispose(); },
  };
}
