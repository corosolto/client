/* Invasão do Morro: favela em ladeira com três subidas, na luz do fim da tarde. Medidas em map_invasao_morro_planta.js. */
import * as THREE from 'three';
import { AMB_LOOPS } from './soundscape.js';
import { aplicaSombraSol } from './mapquality.js';
import { applyLook } from './map_sky.js';
import { navegacao } from './map_navegacao.js';
import { LIMITES } from './map_invasao_morro_planta.js';
import { NASCIMENTOS, BANDEIRAS, ROTAS, TRILHAS, ARMAS, repartePorRota } from './map_invasao_morro_jogo.js';
import { chaoDoMorro, corposDoMorro } from './map_invasao_morro_chao.js';
import { costuraDoKit } from './kit_favela_costura.js';
import { plantaDoMapa } from './kit_favela_base.js';
import { marcasNoPiso } from './map_invasao_morro_bandeira.js';
import { pincel, TIPOS } from './map_invasao_morro_pincel.js';
import { ergueMorro } from './map_invasao_morro_volumes.js';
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

  const planta = plantaDoMapa({ groundHeightAt, colliders, bounds: LIMITES }), tinta = costuraDoKit({ planta, gasto: 0.6 }), t = pincel(), marcas = marcasNoPiso(tinta, BANDEIRAS, groundHeightAt);
  ergueMorro(t, chao); espalhaObjetos(t, chao);
  t.malhas(tinta, (m) => { const [segura, sombra] = TIPOS[m.userData.tipo]; m.castShadow = sombra; m.receiveShadow = true; recursos.push(m.geometry); adota(m, segura); });
  recursos.push(tinta, planta.tex);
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
    configureCTFPoint: marcas.veste, update: marcas.atualiza,
    dispose() { scene.remove(root, hemi, sun, sun.target); sun.shadow.dispose(); for (const r of recursos.splice(0)) r.dispose(); },
  };
}
