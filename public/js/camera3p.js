/* Câmera de 3ª pessoa (modo `third`) com o corpo inteiro à esquerda da cruz: ?camera3p=2, desligada por padrão.
   Os números, a referência medida e o que ela não mexe estão em docs/CAMERA-3P.md; a régua é eval:camera3p. */
import * as THREE from 'three';
import { WEAPONS } from './data/weapons.js';
import { ocultarArmadura } from './armadura-visual.js';

const RAD = Math.PI / 180, V = () => new THREE.Vector3();
// metros a partir do olho e graus na vertical
const QUADRIL = { atras: 2.75, lado: 0.74, alto: -0.15, fov: 55 };
const MIRA = { atras: 1.5, lado: 0.74, alto: -0.27, fov: 44 };
const LARGO = { lobisomem: 0.22, 'coelho-pascoa-shopping': 0.1 };   // metros a mais de ombro para o corpo que cobriria a cruz
const CORRE_ATRAS = 0.1, CORRE_VEL = 5.35;
const DANCA_ATRAS = 0.4, DANCA_ALTO = 0.35;
const BAIXO = [20 * RAD, 60 * RAD], BAIXO_ATRAS = 0.35, BAIXO_LADO = 0.4;   // olhando para o próprio pé, senão o braço cobre a cruz
const FOLGA = 0.18, CHAO = 0.2, PASSO = 0.35, ESPERA_S = 0.08;
const CONVERGE = 12, VOLTA_MAX = 5;   // metros e m/s: os da câmera antiga
const DEGRAU_MAX = 0.3, LENTE_MEIA = 0.1;
const SEM_LADO_ALTO = 0.36;     // sem espaço para o ombro a câmera olha por cima da cabeça
const VOLTA = 8, DEGRAU = 14, PASSADA = 6;   // 1/s
const LENTE = [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.1], [0, -0.1]];

export const camera3pNova = () => (new URLSearchParams(globalThis.location?.search || '').get('camera3p') === '2' ? new Camera3P() : null);
const mistura = (a, b, k) => a + (b - a) * k, suave = (x) => x * x * (3 - 2 * x), chega = (taxa, dt) => 1 - Math.exp(-taxa * dt);

export class Camera3P {
  constructor() {
    Object.assign(this, { olho: V(), pivo: V(), dir: V(), u: V(), v: V(), de: V(), ponto: V(), alvo: V(), toques: [], base: 1 });
    this.zera();
  }

  // troca de modo (com `g`: o zoom volta já) ou de ombro
  zera(g) { if (g) this.aproxima(g, 1); this.lado = { ate: Infinity, espera: 0 }; this.atras = { ate: Infinity, espera: 0 }; this.y = null; this.corre = 0; }

  // quanto se anda de `de` na direção `dir` sem encostar em parede (occluders), pano (camBlockers) ou chão
  livre(g, de, dir, ate, raios = LENTE.length, folga = FOLGA) {
    const { u, v, ponto, toques } = this, { ray, world } = g;
    u.set(0, 1, 0).cross(dir); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); v.crossVectors(dir, u);
    let claro = ate + folga;
    for (let i = 0; i < raios; i++) {
      this.de.copy(de).addScaledVector(u, LENTE[i][0]).addScaledVector(v, LENTE[i][1]);
      ray.set(this.de, dir); ray.far = claro;
      if (world.occluders?.length) { toques.length = 0; ray.intersectObjects(world.occluders, true, toques); if (toques[0]) claro = Math.min(claro, toques[0].distance); }
      for (const caixa of world.camBlockers || []) if (ray.ray.intersectBox(caixa, ponto)) claro = Math.min(claro, this.de.distanceTo(ponto));
    }
    const enterra = (d) => { ponto.copy(de).addScaledVector(dir, d); return ponto.y < world.groundHeightAt(ponto.x, ponto.z, ponto.y) + CHAO; };
    for (let ok = 0, d = 0; d < claro; ok = d) {
      d = Math.min(claro, d + PASSO); if (!enterra(d)) continue;
      for (let i = 0; i < 5; i++) { const meio = (ok + d) / 2; if (enterra(meio)) d = meio; else ok = meio; }
      claro = ok; break;
    }
    return Math.max(0, claro - folga);
  }

  // `ate` é o limite em metros: encosta na hora, espera a emenda da malha e volta devagar até soltar
  segue(eixo, livre, quer, dt) {
    if (livre < quer - 1e-3 && livre <= eixo.ate) { eixo.ate = livre; eixo.espera = ESPERA_S; }
    else if (eixo.espera > 0) eixo.espera -= dt;
    else if (eixo.ate < quer) { eixo.ate += Math.min(VOLTA_MAX * dt, (livre - eixo.ate) * chega(VOLTA, dt)); if (eixo.ate > quer - 5e-3) eixo.ate = Infinity; }
    return Math.min(quer, eixo.ate);
  }

  enquadra(g, dt, { eye, anchor, fwd, right, ads, orbita, danca }) {
    const p = g.player, cam = g.camera, tp = g.playerTP, k = suave(ads), luneta = WEAPONS[p.weapon]?.scope ? k : 0;
    if (anchor) { this.olho.copy(anchor); this.y = null; } else {
      const y = p.pos.y + eye;
      this.y = this.y === null || Math.abs(y - this.y) > 1 ? y : Math.max(y - DEGRAU_MAX, Math.min(y + DEGRAU_MAX, mistura(this.y, y, chega(DEGRAU, dt))));
      this.olho.set(p.pos.x, this.y, p.pos.z);
    }
    this.corre = mistura(this.corre, Math.min(1, Math.hypot(p.vel?.x || 0, p.vel?.z || 0) / CORRE_VEL), chega(PASSADA, dt));
    const perto = 1 - luneta, baixo = suave(Math.max(0, Math.min(1, (Math.asin(-fwd.y) - BAIXO[0]) / (BAIXO[1] - BAIXO[0]))));
    const atras = (mistura(QUADRIL.atras, MIRA.atras, k) + CORRE_ATRAS * this.corre * (1 - k) + DANCA_ATRAS * danca) * (1 - BAIXO_ATRAS * baixo) * perto;
    const lado = (mistura(QUADRIL.lado, MIRA.lado, k) + (LARGO[p.def?.id] || 0) + BAIXO_LADO * baixo * (1 - k)) * (1 - orbita) * perto;
    const alto = (mistura(QUADRIL.alto, MIRA.alto, k) + DANCA_ALTO * danca) * perto;

    this.pivo.copy(this.olho); this.pivo.y += Math.min(0, alto);
    let sobe = Math.max(0, alto);
    if (lado > 1e-3) {
      this.dir.copy(right).multiplyScalar(g._tpShoulderSide || 1);
      const cabe = this.segue(this.lado, this.livre(g, this.pivo, this.dir, lado, 3), lado, dt);
      this.pivo.addScaledVector(this.dir, cabe);
      sobe += Math.max(0, SEM_LADO_ALTO * perto - alto) * (1 - suave(cabe / lado));
    }
    if (sobe > 1e-3) this.pivo.y += this.livre(g, this.pivo, this.dir.set(0, 1, 0), sobe, 1);

    this.dir.copy(fwd).negate();
    const recuo = atras > 1e-3 ? this.segue(this.atras, this.livre(g, this.pivo, this.dir, atras), atras, dt) : 0;
    cam.position.copy(this.pivo).addScaledVector(this.dir, recuo);
    this.alvo.copy(cam.position).addScaledVector(fwd, cam.near);
    for (const s of [1, -1]) {   // chapa fina de lado passa entre os raios da lente
      const aperto = LENTE_MEIA - this.livre(g, this.alvo, this.dir.copy(right).multiplyScalar(s), LENTE_MEIA, 1, 0);
      if (aperto > 1e-3) cam.position.addScaledVector(this.dir, -aperto);
    }
    this.alvo.copy(this.olho).addScaledVector(fwd, CONVERGE * (1 - orbita));
    this.alvo.y -= 0.7 * orbita;
    cam.lookAt(this.alvo);

    this.escondeCorpo(tp, cam.position.distanceTo(this.olho) < 0.38 + cam.near);
    const quer = Math.tan(mistura(QUADRIL.fov, MIRA.fov, k) * RAD / 2);
    this.base = mistura(Math.tan(cam.fov * RAD / 2) / quer, 1, luneta);
    if (!p.alive) this.aproxima(g, 1);
  }

  /* O campo de visão muda por camera.zoom: camera.fov é a base do cone de tiro, da sensibilidade e da luneta. */
  aproxima(g, soco) {
    if (g.camView !== 'third') { if (this.base === 1) return; this.base = 1; }
    const cam = g.camera, z = this.base * soco;
    if (Math.abs((cam.zoom || 1) - z) > 1e-4) { cam.zoom = z; cam.updateProjectionMatrix(); }
  }

  // a câmera vê o ponto que o tiro acerta: a cruz vai nele, e não na profundidade do meio da tela
  cruzNoTiro(g, dir, bate, ponto) {
    if (g.camView !== 'third') return;
    this.alvo.copy(g._eyeWorld).addScaledVector(dir, bate ? bate.distance : 200);
    const longe = this.dir.copy(this.alvo).sub(g.camera.position).length();
    g.ray.set(g.camera.position, this.dir.multiplyScalar(1 / longe)); g.ray.far = longe - 0.05;
    if (!g.ray.intersectObjects(g.world.occluders, false).length) ponto.copy(this.alvo);
  }

  // a cápsula saía a 70 cm da lente, do tamanho de um copo: aqui ela sai de perto da arma
  capsula(g, onde) {
    if (g.camView !== 'third') return;
    onde.copy(g._eyeWorld).addScaledVector(g._tpFwd, 0.45).addScaledVector(g._tpRight, 0.2); onde.y -= 0.2;
  }

  // dentro da cabeça não há enquadramento: some só o próprio corpo, até a câmera sair
  escondeCorpo(tp, dentro) {
    if (dentro || tp.selfOccluded) for (const item of tp.selfMeshes) item.object.visible = dentro ? false : item.visible;
    tp.selfOccluded = dentro;
    if (tp.isGLB) ocultarArmadura(tp.ctrl?.model, dentro);
  }
}
