/* O corpo de quem joga, animado e filmado pelas funções do jogo. `doJogo` devolve a função pelo nome: a régua com mutante em game.js passa a dela.
   Quem usa: porte-curto-check.mjs e porte-longas-check.mjs. */
import { DT } from './porte-corpo.mjs'; import { retrato, ARMA, PENTE } from './porte-retrato.mjs';
const { Game } = await import('../../../public/js/partida-na-tela.js');   // depois da bancada, que põe os globais do navegador

export function quemJoga({ THREE, c, gun }, doJogo = (nome) => Game.prototype[nome]) {
  const V3 = () => new THREE.Vector3(), g = { playerTP: { group: c.group, ctrl: c, selfMeshes: [] }, camera: new THREE.PerspectiveCamera(70, 1.5, 0.08, 400), camView: 'third', world: { groundHeightAt: () => 0 }, ray: new THREE.Raycaster(), _tpEul: new THREE.Euler(), _tpFwd: V3(), _tpRight: V3(), _tpOrbitYaw: 0, _tpOrbitPitch: 0, _tpShoulderSide: 1, _eyeWorld: new THREE.Vector3(0, 1.62, 0),
    player: { pos: V3(), vel: V3(), yaw: Math.PI, pitch: 0, crouchF: 0, grounded: true, alive: true, scoped: false, def: { id: 'mandrake' } }, _ensurePlayerTP() {}, _updatePlayerTPCamera: doJogo('_updatePlayerTPCamera', THREE) }, atualiza = doJogo('_updatePlayerTP', THREE);
  g.anda = (n, vel = 0) => { for (let i = 0; i < n; i++) { g.player.vel.set(0, 0, vel); atualiza.call(g, DT, vel, 1.62); c.group.updateMatrixWorld(true); } };
  g.pixels = () => { const r = retrato({ THREE, grupo: c.group, arma: gun, cam: g.camera, W: 768, H: 512 }); return r.visto(ARMA) + r.visto(PENTE); };
  return g;
}
