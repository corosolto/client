/* Mira em 1ª pessoa: a arma vem ao olho passando de lado e, com luneta, só a ótica amplia. ?lente=0 volta à mira antiga.
   A medida da referência, o custo e o que cada número compra estão em docs/MIRA-NA-LENTE.md; a régua é eval:miralente. */
import * as THREE from 'three';
import { WATER_LAYER, SOFT_LAYER } from './water.js';
import { OTICAS } from './data/oticas.js';

const FOV_MUNDO = 66;
const SOBE_S = 0.3, DESCE_S = 0.22, SEGURA_S = 0.16;
const FRACAO = 0.46, FRACAO_CELULAR = 0.62, TELA_PEQUENA = 500;   // diâmetro da lente sobre o menor lado da tela
const GIRO = 0.0016, GIRO_MAX = 0.005, GIRO_TAU = 0.07, COICE = [-0.004, 0.008, 0.032, 2.2], COICE_TAU = 0.045;
const FOLGA = 1.3;  // a câmera da lente cobre 1,3 lente: sobra para o balanço
const JANELA = 1.5;  // quanto a boca do tubo, vista pela ocular, empurra a borda escura
const ARCO = { rot: [0, 16, 20], off: [0.03, -0.015, 0] };
const RAD = Math.PI / 180, V = () => new THREE.Vector3();
const solta = (t) => 1 - (1 - t) ** 3, prende = (t) => t * t * (3 - 2 * t), trava = (x, m) => Math.max(-m, Math.min(m, x));

const VERT = `varying vec4 vC; void main(){ gl_Position = vC = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = `
uniform sampler2D mapa; uniform vec2 centro, sombra; uniform float raio, escala, aspecto, px;
varying vec4 vC;
float fio(float d, float meia){ return 1. - smoothstep(meia - .5 * px, meia + .5 * px, d); }
void main(){
  vec2 p = vC.xy / vC.w * vec2(aspecto, 1.), d = (p - centro) / raio, a = abs(p);
  vec2 uv = .5 + p * escala, q = step(abs(uv - .5), vec2(.5));
  float luz = q.x * q.y * (1. - smoothstep(.88, .99, length(d))) * (1. - smoothstep(.8, 1.04, length(d - sombra)));
  float eixo = min(a.x, a.y), longe = max(a.x, a.y);
  float cruz = max(fio(eixo, .8 * px) * .85, fio(eixo, 2.4 * px) * step(.62 * raio, longe)) * step(4.5 * px, longe);
  vec3 cor = mix(texture2D(mapa, uv).rgb, vec3(.004), cruz);
  cor = mix(cor, vec3(.85, .0, .0), fio(length(p), 2.8 * px));
  gl_FragColor = vec4(mix(vec3(.004, .005, .007), cor, luz), 1.);
#ifndef TELA
#include <tonemapping_fragment>
#include <colorspace_fragment>
#endif
}`;

export class MiraLente {
  constructor(game) {
    Object.assign(this, { game, t: 0, f: 0, sobe: false, arma: '', otica: null, seguraAte: -1, aberta: 0, batida: 0, giro: [0, 0] });
    this.ads = { auto: true, pull: 0, alivio: 0.1, off: [0, 0, 0], rotDeg: [0, 0, 0] };
    this.arco = [0, 0, 0];
    this.o = V(); this.b = V(); this.eixo = V();
    this.fovMundo = FOV_MUNDO;
    this.sinal = game.scene.userData.mira = { f: 0, lente: null };
    this.ligada = new URLSearchParams(globalThis.location?.search || '').get('lente') !== '0';
  }

  /* Os três pontos da ótica nascem no osso da arma, no referencial dos sockets da ficha. */
  prepara(arma) {
    const entry = this.game.vm.authored?.entry(arma), dado = OTICAS[arma];
    if (!this.ligada || !dado || !entry?.mint?.fabrica) return null;
    if (entry.otica) return entry.otica;
    const { sight, muzzle, up } = entry.sockets, osso = sight?.parent;
    if (!osso || muzzle?.parent !== osso || up?.parent !== osso) return null;
    osso.updateWorldMatrix(true, false);
    const cm = muzzle.position.distanceTo(sight.position) / 40;   // a ficha põe a boca a 40 cm da mira
    const z = V().copy(muzzle.position).sub(sight.position).normalize();
    const y = V().copy(up.position).sub(sight.position); y.addScaledVector(z, -y.dot(z)).normalize();
    const x = V().crossVectors(z, y).normalize();
    const ponto = (nome, [a, b, c]) => {
      const o = new THREE.Object3D(); o.name = nome;
      o.position.copy(sight.position).addScaledVector(x, a * cm).addScaledVector(y, b * cm).addScaledVector(z, c * cm);
      osso.add(o); return o;
    };
    return (entry.otica = { entry, fora: dado.fora / dado.raio, raio: dado.raio * cm * osso.getWorldScale(V()).x, sockets: {
      sight: ponto('OTICA_OLHO', dado.olho), muzzle: ponto('OTICA_ALVO', dado.alvo),
      up: ponto('OTICA_CIMA', [dado.olho[0], dado.olho[1] + 4, dado.olho[2]]),
    } });
  }

  segura(agora) { if (this.otica) this.seguraAte = agora + SEGURA_S; }
  larga() { this.t = this.f = this.aberta = this.batida = 0; this.seguraAte = -1; this.otica = null; this.sinal.f = 0; this.sinal.lente = null; if (this.vidro) this.vidro.visible = this.aro.visible = false; }

  /* Sobe e baixa toda arma no mesmo tempo. Devolve a pose da luneta, ou null na mira de ferro: aí só `f` e `arco` contam. */
  passo(dt, { arma, mirando, livre, giroX, giroY, coice }) {
    if (arma !== this.arma) { this.larga(); this.arma = arma; }
    const { player, time, vmCamera } = this.game;
    this.otica = this.prepara(arma);
    const quer = livre && (mirando || time < this.seguraAte);
    // Quem solta no meio da subida volta do ponto em que a arma está.
    if (quer !== this.sobe) { this.sobe = quer; this.t = quer ? 1 - Math.cbrt(1 - this.f) : 0.5 - Math.sin(Math.asin(1 - 2 * this.f) / 3); }
    this.t = Math.max(0, Math.min(1, this.t + (quer ? dt / SOBE_S : -dt / DESCE_S)));
    this.f = quer ? solta(this.t) : prende(this.t);
    const k = 1 - Math.exp(-dt / GIRO_TAU), s = dt > 0 ? 1 / dt : 0;
    this.giro[0] += (trava(giroX * s * GIRO, GIRO_MAX) - this.giro[0]) * k;
    this.giro[1] += (trava(giroY * s * GIRO, GIRO_MAX) - this.giro[1]) * k;
    coice = this.batida = Math.max(coice, this.batida * Math.exp(-dt / COICE_TAU));
    const falta = Math.cbrt(1 - this.f), passa = 6.75 * (1 - falta) * falta ** 2, { ads, giro, arco } = this;
    this.sinal.f = this.f;
    for (let i = 0; i < 3; i++) arco[i] = ARCO.rot[i] * RAD * passa;
    if (!this.otica) return null;
    this.raioTela = this.fracao() * Math.min(innerWidth, innerHeight) / innerHeight;
    ads.alivio = this.otica.raio / (this.raioTela * Math.tan(vmCamera.fov * RAD / 2));
    const respira = Math.sin(time * 1.7) * 0.00035;
    ads.off[0] = ARCO.off[0] * passa + giro[0] + respira + COICE[0] * coice;
    ads.off[1] = ARCO.off[1] * passa + giro[1] + Math.sin(time * 2.9) * 0.00025 + COICE[1] * coice;
    ads.off[2] = COICE[2] * coice;
    for (let i = 0; i < 3; i++) ads.rotDeg[i] = ARCO.rot[i] * passa;
    ads.rotDeg[0] += COICE[3] * coice;
    this.otica.ads = ads;
    return player.alive && this.f > 0 ? this.otica : null;
  }

  fracao() { return Math.min(innerWidth, innerHeight) <= TELA_PEQUENA ? FRACAO_CELULAR : FRACAO; }

  /* Desenha a vista ampliada num alvo pequeno e encosta o vidro na ocular; roda antes do quadro do mundo. */
  desenha(renderer, scene, camera, vmCamera, zoom) {
    if (this.f > 0 && !this.game.player.alive) this.larga();
    const vidro = this.vidro || (this.otica ? this.monta(renderer) : null);
    if (!vidro) return;
    // No quadril a ocular fica montada e preta: não surge do nada ao mirar e o primeiro zoom não espera o shader.
    vidro.visible = this.aro.visible = !!this.otica && this.otica.entry.mount.visible && this.game.vm.root.visible;
    if (this.aroDe !== this.otica) this.veste();
    this.sinal.lente = vidro.visible && this.f > 0 ? vidro : null;
    this.aberta = 0;
    if (!vidro.visible) return;
    const { o, b, eixo } = this, { sockets, raio } = this.otica, u = vidro.material.uniforms;
    sockets.sight.getWorldPosition(o); sockets.muzzle.getWorldPosition(b);
    eixo.copy(b).sub(o).normalize();
    vidro.position.copy(o).addScaledVector(eixo, raio * 0.12); vidro.quaternion.setFromUnitVectors(FRENTE, eixo); vidro.scale.setScalar(raio);
    this.aro.position.copy(o); this.aro.quaternion.copy(vidro.quaternion); this.aro.scale.set(raio, raio, raio);
    const tan = Math.tan(vmCamera.fov * RAD / 2), z = Math.max(1e-3, -o.z);
    u.aspecto.value = vmCamera.aspect;
    u.centro.value.set(o.x / z / tan, o.y / z / tan);
    u.raio.value = raio / z / tan;
    const longe = Math.max(1e-3, -b.z);
    u.sombra.value.set(b.x / longe / tan, b.y / longe / tan).sub(u.centro.value).multiplyScalar(JANELA / u.raio.value);
    if (this.f > 0) this.aberta = Math.max(0, 1 - u.sombra.value.length() / 2); else u.sombra.value.set(9, 9);
    u.px.value = 2 / (innerHeight * renderer.getPixelRatio());
    const meia = this.raioTela * FOLGA;
    u.escala.value = 0.5 / meia;
    if (this.aberta <= 0) return;
    const c = this.camera, sm = renderer.shadowMap, { autoUpdate, needsUpdate } = sm, antes = renderer.getRenderTarget();
    c.position.copy(camera.position); c.quaternion.copy(camera.quaternion);
    c.fov = 2 * Math.atan(meia * Math.tan(zoom * RAD / 2)) / RAD;
    c.near = camera.near; c.far = camera.far;
    c.layers.mask = camera.layers.mask | (1 << WATER_LAYER) | (1 << SOFT_LAYER);
    c.updateProjectionMatrix();
    const rasas = [...(scene.userData.waters || []).map((w) => w.material.uniforms.uDepthOn), ...(scene.userData.softs || []).map((s) => s.uniforms.uDepthOn)];
    const fundo = rasas.map((x) => x.value);
    for (const x of rasas) x.value = 0;
    sm.autoUpdate = sm.needsUpdate = false;
    const lado = this.lado(renderer); if (this.alvo.width !== lado) this.alvo.setSize(lado, lado);
    renderer.setRenderTarget(this.alvo);
    renderer.render(scene, c);
    renderer.setRenderTarget(antes);
    sm.autoUpdate = autoUpdate; sm.needsUpdate = needsUpdate;
    rasas.forEach((x, i) => { x.value = fundo[i]; });
  }

  /* A escada de qualidade baixa a densidade da tela: a lente desce junto. */
  lado(renderer) { return this.game.mobile || renderer.getPixelRatio() < 1 ? 320 : 512; }

  monta(renderer) {
    const leve = this.game.mobile || this.game.settings.quality === 'low', pos = !!renderer.__postPatched, lado = this.lado(renderer);
    this.camera = new THREE.PerspectiveCamera(20, 1, 0.1, 400);
    this.alvo = new THREE.WebGLRenderTarget(lado, lado, { type: pos ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: leve ? 0 : 4 });
    // Sem pós a tela já recebe cor final: com esta marca o three usa os mesmos programas do quadro e não recompila nada.
    if (!pos) { this.alvo.isXRRenderTarget = true; this.alvo.texture.colorSpace = renderer.outputColorSpace; this.alvo.texture.internalFormat = 'RGBA8'; }
    const u = { mapa: this.alvo.texture, centro: new THREE.Vector2(), sombra: new THREE.Vector2(), raio: 1, escala: 1, aspecto: 1, px: 0.002 };
    const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, defines: pos ? {} : { TELA: 1 },
      uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])) });
    this.vidro = new THREE.Mesh(new THREE.CircleGeometry(1, 48), material);
    this.vidro.name = 'LENTE'; this.vidro.frustumCulled = false;
    this.aro = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide }));
    this.aro.name = 'LENTE_ARO'; this.aro.frustumCulled = false;
    this.game.vmScene.add(this.vidro, this.aro);
    return this.vidro;
  }

  /* De perto a ocular da malha é um polígono de dez lados: uma borracha redonda cobre a quina. */
  veste() {
    this.aroDe = this.otica; if (!this.otica) return;
    const f = this.otica.fora, m = (1 + f) / 2, p = [[0.985, 0.3], [0.99, 0.02], [1.02, -0.05], [m, -0.1], [f - 0.05, -0.06], [f, 0.04], [f, 0.5], [f - 0.06, 0.6]];
    this.aro.geometry.dispose();
    this.aro.geometry = new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 56).rotateX(Math.PI / 2);
  }

  dispose() { this.alvo?.dispose(); this.vidro?.geometry.dispose(); this.vidro?.material.dispose(); this.vidro?.removeFromParent(); this.aro?.geometry.dispose(); this.aro?.material.dispose(); this.aro?.removeFromParent(); this.vidro = this.aro = null; }
}
const FRENTE = new THREE.Vector3(0, 0, 1);
