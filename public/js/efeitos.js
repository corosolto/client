/* O que se vê e ouve de um tiro: clarão, rastro, impacto, sangue, furo e cápsula. */
import * as THREE from 'three';
import { GPUParticles } from './gpuparticles.js';

// BUG-187: .0115 m / 58 ms era ~1 px por 3 quadros — o dono não via o traçado. Ver eval:smoke SMK3b.
const TRACER_STYLE = Object.freeze({ radius: .03, speed: 180, minTravel: .06, fade: .07, segment: 5 });
const LANDING_FX_STYLE = Object.freeze({
  water: ['agua', 0x9fd0e0], agua: ['agua', 0x9fd0e0],
  dirt: ['terra', 0xc39b68], areia: ['areia', 0xd0ad78],
  gravel: ['cascalho', 0xb7ada0], grass: ['grama', 0x9caf78],
  wood: ['madeira', 0x8a6033], metal: ['metal', 0xbfc6cc],
  concrete: ['concreto', 0xaaa6a0], concreto: ['concreto', 0xaaa6a0],
});

export const comEfeitos = (Base, {
  BLOOD, GUNFEEL, PUNCH,
}) => class extends Base {
  _montaEfeitos() {
    this.tracers = [];
    this.decals = [];
    // bullet-hole decal: shared geometry+material, oriented to the surface normal at hit
    {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d');
      const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, 'rgba(12,10,9,0.98)'); g.addColorStop(0.4, 'rgba(18,16,14,0.85)');
      g.addColorStop(0.75, 'rgba(24,22,19,0.35)'); g.addColorStop(1, 'rgba(24,22,19,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      // cracks radiating out
      x.strokeStyle = 'rgba(20,17,14,0.7)'; x.lineWidth = 1.6;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
        x.beginPath(); x.moveTo(32 + Math.cos(a) * 10, 32 + Math.sin(a) * 10);
        x.lineTo(32 + Math.cos(a) * (20 + Math.random() * 9), 32 + Math.sin(a) * (20 + Math.random() * 9)); x.stroke();
      }
      const t = this._texLocal(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace;
      this._holeGeo = new THREE.PlaneGeometry(0.22, 0.22);
      this._holeMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    }
    // Manchas de sangue: mesmo padrão do furo de bala (geometria única + materiais
    // pré-assados, zero alloc por tiro), mas ring buffer próprio com teto 64 — não evicta furo.
    this.bloodDecals = [];
    this._bloodPools = [];
    this._bloodGeo = new THREE.PlaneGeometry(1, 1);   // escalado por colocação
    this._bloodMats = [];
    for (let i = 0; i < 5; i++) {
      const t = this._makeBloodTex(i);
      this._bloodMats.push(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, opacity: 0.92 }));
    }
    this._bloodPoolMat = new THREE.MeshBasicMaterial({ map: this._makeBloodPoolTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, opacity: 0.9 });
    this.puffTex = this._makePuffTexture();
    // GPU-batched particles: ALL muzzle flashes share one Points (additive), ALL impact puffs
    // share another (soft smoke) — 1 draw call each, zero per-shot allocation (ring buffer).
    this.flashFx = new GPUParticles(this.scene, this.camera, { tex: this.flashTex, additive: true });
    this.puffFx = new GPUParticles(this.scene, this.camera, { tex: this.puffTex, additive: false });
    // BUG-185 (29/09, decisão do dono): tiro não solta fumaça — só clarão, faíscas e
    // tracer, como Valorant/CS. A fumaça de granada (_popSmoke) continua existindo.
    // Muzzle flash (R7.5): 2 SPRITES additivos por tiro — estrela irregular com ruído +
    // núcleo branco-quente — compactos (0.35-0.5m), na boca do VM (baixo-direita), vida
    // ≤3 frames (~50ms). Era um cone de 8 segmentos + icosaedro escalado até 1.4 spawnado
    // no EIXO da câmera: a "pirâmide laranja" que tapava 30-50% da tela (crítico R7.5).
    // Pool reusado (0 alloc/tiro); luzes SEMPRE visíveis com intensidade 0 (nº constante
    // de luzes -> sem recompilar shader/hitch).
    this._mzFlashTex = this._makeFlashTex();
    this._mzCoreTex = this._makeFlashCoreTex();
    this._mzPool = []; this._mzActive = [];
    for (let i = 0; i < 8; i++) {
      const jetMat = new THREE.SpriteMaterial({ map: this._mzFlashTex, color: 0xffc26a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const coreMat = new THREE.SpriteMaterial({ map: this._mzCoreTex, color: 0xfff6dc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const grp = new THREE.Group();
      const jet = new THREE.Sprite(jetMat), core = new THREE.Sprite(coreMat);
      grp.add(jet, core); grp.visible = false; grp.frustumCulled = false; this.scene.add(grp);
      this._mzPool.push({ grp, jet, core, jetMat, coreMat, t: 0, life: 0.05 });
    }
    this._mzLights = []; this._mzLightActive = [];
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffd28a, 0, 9, 2); this.scene.add(l); this._mzLights.push(l); }
    // Flash de 1ª PESSOA (R7.6): pool de sprites FILHOS do vm.root — herdam kick/bob/ADS do
    // frame, então a estrela fica COLADA na boca do cano mesmo durante o coice (era sprite
    // no mundo spawnado de ponto fixo camera-local: 89-226px de distância no kick — crítico).
    // Menor que o do mundo: a boca fica a ~0.35m da lente.
    this._vmMzPool = []; this._vmMzActive = [];
    this._mzSoftTex = this._makeFlashSoftTex();   // 1ª pessoa: brilho redondo, sem raios (CS 1.6)
    for (let i = 0; i < 3; i++) {
      const jetMat = new THREE.SpriteMaterial({ map: this._mzSoftTex, color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const coreMat = new THREE.SpriteMaterial({ map: this._mzCoreTex, color: 0xfff6dc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const grp = new THREE.Group();
      const jet = new THREE.Sprite(jetMat), core = new THREE.Sprite(coreMat);
      grp.add(jet, core); grp.visible = false; grp.frustumCulled = false;
      this.vm.root.add(grp);
      this._vmMzPool.push({ grp, jet, core, jetMat, coreMat, t: 0, life: 0.05 });
    }
    // tracer mesh pool (shared unit geometry + material; reused, never disposed per shot).
    // Estilo Claude-of-Duty (fx/tracers.js): rastro FINO branco-quente que VIAJA da boca ao
    // alvo e some em ~50-60ms — projétil passando, não "raio laser" amarelo persistente.
    this._tracerGeo = new THREE.CylinderGeometry(TRACER_STYLE.radius, TRACER_STYLE.radius * 0.3, 1, 6, 1, true);   // cabeça grossa, cauda fina
    this._tracerMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    this._tracerPool = [];
    // cápsulas (brass) ejetadas a cada tiro — geo/mat compartilhados, pool reusado
    this._casingGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.05, 8);
    this._casingMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1.0, roughness: 0.35, emissive: 0x3a2a10, emissiveIntensity: 0.4 });
    this._casings = []; this._casingPool = [];
  }

  _makePuffTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(230,210,180,0.9)'); g.addColorStop(1, 'rgba(230,210,180,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = this._texLocal(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // Respingo de sangue: `seed` gera 5 variantes estáveis pras manchas não repetirem.
  // Vermelho escuro coagulado (#5a0608–#6e0a0c) de propósito — não vivo.
  _makeBloodTex(seed = 0) {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    let rng = (seed + 1) * 9301 + 7; const rnd = () => { rng = (rng * 9301 + 49297) % 233280; return rng / 233280; };
    const cx = S / 2, cy = S / 2;
    const blob = (px, py, r, a) => {
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(${80 + (rnd() * 26 | 0)},7,9,${a})`);
      g.addColorStop(0.7, `rgba(${62 + (rnd() * 22 | 0)},5,7,${(a * 0.82).toFixed(2)})`);
      g.addColorStop(1, 'rgba(52,4,6,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    };
    // 3 camadas de densidade decaindo: massa central, anel médio, spray fino
    for (let i = 0; i < 6; i++) blob(cx + (rnd() - .5) * 26, cy + (rnd() - .5) * 26, 20 + rnd() * 16, 0.95);
    for (let i = 0; i < 22; i++) { const a = rnd() * 7, d = 24 + rnd() * 26; blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3 + rnd() * 7, 0.9); }
    for (let i = 0; i < 30; i++) { const a = rnd() * 7, d = 40 + rnd() * 22; blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + rnd() * 3, 0.85); }
    const t = this._texLocal(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // Poça sob o cadáver: mais redonda e densa que o respingo, com gotas em volta. Cresce em cena.
  _makeBloodPoolTex() {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    let rng = 4242; const rnd = () => { rng = (rng * 9301 + 49297) % 233280; return rng / 233280; };
    const cx = S / 2, cy = S / 2;
    for (let i = 0; i < 10; i++) {
      const px = cx + (rnd() - .5) * 28, py = cy + (rnd() - .5) * 28, r = 28 + rnd() * 22;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(74,6,8,0.96)'); g.addColorStop(0.75, 'rgba(58,5,7,0.9)'); g.addColorStop(1, 'rgba(50,4,6,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    }
    for (let i = 0; i < 26; i++) {
      const a = rnd() * 7, d = 42 + rnd() * 20, px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d, r = 2 + rnd() * 6;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(68,6,8,0.9)'); g.addColorStop(1, 'rgba(55,4,6,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    }
    const t = this._texLocal(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // Cola uma mancha de sangue numa superfície (normal do hit). `pool` usa a textura de poça.
  // Ring buffer próprio (teto 64) — não briga com os furos de bala.
  _bloodDecal(pos, normal, scale = 1, pool = false) {
    if (!BLOOD || !normal) return null;
    const mat = pool ? this._bloodPoolMat : this._bloodMats[(Math.random() * this._bloodMats.length) | 0];
    const m = new THREE.Mesh(this._bloodGeo, mat);
    m.position.copy(pos).add(normal.clone().multiplyScalar(0.013));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());
    m.rotateZ(Math.random() * Math.PI * 2);
    m.scale.setScalar(scale);
    m.renderOrder = 4;
    this.scene.add(m);
    this.bloodDecals.push(m);
    if (this.bloodDecals.length > (this._limiteBloodDecals || 64)) { const old = this.bloodDecals.shift(); this.scene.remove(old); }
    return m;
  }
  // Spray de sangue: SEMPRE vermelho em qualquer quality — não usa _tintFx de propósito
  // (ele cai pro puff branco no 'low'). Compartilha o relógio do puff pra animar junto.
  _makeBloodFx(additive = false) {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d');
    const rad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    if (additive) {
      // pop brilhante: some rápido, dá o "flash" de acerto
      rad.addColorStop(0, 'rgba(255,64,52,1)'); rad.addColorStop(0.5, 'rgba(210,20,20,0.7)'); rad.addColorStop(1, 'rgba(150,0,0,0)');
    } else {
      // chunky: alpha alto até 62% do raio (lê como GOTA sólida, não fumaça esfumada)
      rad.addColorStop(0, 'rgba(200,22,26,1)'); rad.addColorStop(0.62, 'rgba(150,12,16,0.95)'); rad.addColorStop(1, 'rgba(110,6,8,0)');
    }
    g.fillStyle = rad; g.fillRect(0, 0, 32, 32);
    const tex = this._texLocal(new THREE.CanvasTexture(c));
    const fx = new GPUParticles(this.scene, this.camera, { tex, additive, max: 384 });
    if (this.puffFx) { fx.uniforms.uTime = this.puffFx.uniforms.uTime; fx.uniforms.uScale = this.puffFx.uniforms.uScale; }
    fx.points.renderOrder = additive ? 7 : 6;   // por cima da fumaça de impacto
    fx.setBudget(this._fxAdaptativa);
    return fx;
  }
  // Mancha na parede ATRÁS do alvo (na direção da bala) + gota no chão sob ele.
  // `footY` é a altura dos pés do alvo; o fallback é groundHeightAt na coluna do hit.
  _bloodSpatter(pos, dir, head = false, footY = null) {
    if (!BLOOD || !this.world) return;
    // parede atrás (a "saída" do projétil): occluders são justamente as paredes/objetos altos
    if (this.world.occluders && Math.random() < 0.75) {
      this.ray.set(pos, dir); this.ray.far = 6;
      const b = this.ray.intersectObjects(this.world.occluders, false)[0];
      if (b && b.face) this._bloodDecal(b.point, b.face.normal, 0.5 + Math.random() * 0.5 + (head ? 0.4 : 0));
    }
    // O PISO NÃO É OCCLUDER (só h>1.2 entra em occluders) — raycast pra baixo falha.
    // groundHeightAt dá a altura do chão em qualquer (x,z), inclusive rampa/degrau.
    const gy = this.world.groundHeightAt ? this.world.groundHeightAt(pos.x, pos.z, pos.y) : footY;
    if (gy != null && Math.random() < 0.7) {
      const jx = (Math.random() - .5) * 0.7, jz = (Math.random() - .5) * 0.7;   // não empilha no mesmo ponto
      this._bloodDecal(new THREE.Vector3(pos.x + jx, gy, pos.z + jz), new THREE.Vector3(0, 1, 0), 0.45 + Math.random() * 0.45);
    }
  }
  // Poça que cresce sob o cadáver — chamada no _kill. Cresce de 0.3× ao máximo em ~0.6s.
  // Piso via groundHeightAt (não é occluder). worldPos = posição do cadáver (pés).
  _bloodPoolAt(worldPos) {
    if (!BLOOD || !this.world || !this.world.groundHeightAt) return;
    const gy = this.world.groundHeightAt(worldPos.x, worldPos.z, worldPos.y);
    const pool = this._bloodDecal(new THREE.Vector3(worldPos.x, gy, worldPos.z), new THREE.Vector3(0, 1, 0), 0.4, true);
    if (pool) this._bloodPools.push({ mesh: pool, t: 0, max: 2.1 + Math.random() * 1.1 });
  }
  _updateBlood(dt) {
    for (let i = this._bloodPools.length - 1; i >= 0; i--) {
      const p = this._bloodPools[i];
      if (!p.mesh.parent) { this._bloodPools.splice(i, 1); continue; }   // evicta do ring buffer: para de animar
      p.t += dt;
      const k = Math.min(1, p.t / 0.6);
      const ease = 1 - (1 - k) * (1 - k);
      p.mesh.scale.setScalar(0.3 + (p.max - 0.3) * ease);
      if (k >= 1) this._bloodPools.splice(i, 1);   // chegou no tamanho final: solta (o mesh fica na cena)
    }
  }
  // Estrela de muzzle flash IRREGULAR (R7.5): glow quente + 8-11 raios radiais de
  // comprimento/largura/ângulo aleatórios (seed fixo — textura única, a variação por tiro
  // vem do material.rotation). Substitui a silhueta poligonal de arestas duras do cone.
  _makeFlashTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    let seed = 41; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    x.globalCompositeOperation = 'lighter';
    const g = x.createRadialGradient(64, 64, 2, 64, 64, 42);
    g.addColorStop(0, 'rgba(255,240,200,0.95)'); g.addColorStop(0.4, 'rgba(255,180,80,0.45)'); g.addColorStop(1, 'rgba(255,140,40,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const R = 8 + Math.floor(rnd() * 4);
    for (let i = 0; i < R; i++) {
      const ang = (i / R) * Math.PI * 2 + rnd() * 0.7;
      const len = 26 + rnd() * 36, w = 2.5 + rnd() * 5;
      x.save(); x.translate(64, 64); x.rotate(ang);
      const lg = x.createLinearGradient(0, 0, len, 0);
      lg.addColorStop(0, 'rgba(255,230,170,0.9)'); lg.addColorStop(0.6, 'rgba(255,170,70,0.35)'); lg.addColorStop(1, 'rgba(255,150,50,0)');
      x.fillStyle = lg;
      x.beginPath(); x.moveTo(0, -w / 2); x.lineTo(len, 0); x.lineTo(0, w / 2); x.closePath(); x.fill();
      x.restore();
    }
    const t = this._texLocal(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  _makeFlashSoftTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,236,190,0.9)'); g.addColorStop(0.35, 'rgba(255,196,96,0.5)'); g.addColorStop(1, 'rgba(255,150,50,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = this._texLocal(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // Núcleo branco-quente do flash (centro quase branco, borda quente suave).
  _makeFlashCoreTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,245,1)'); g.addColorStop(0.35, 'rgba(255,240,200,0.8)'); g.addColorStop(1, 'rgba(255,220,160,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = this._texLocal(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  // Impacto em CARNE: puff vermelho curto + som próprio. Antes o único sinal de que você
  // acertou uma PESSOA era o mesmo bip de acertar uma parede (grep blood = 0 ocorrências).
  _fleshImpact(pos, dir, head, footY = null, byPlayer = true, armored = false) {
    if (!GUNFEEL) return;
    // acerto alheio (parceiro levando tiro, bot×bot): só rende se perto — longe, espirra sangue invisível e come frame
    if (!byPlayer && this.camera.position.distanceToSquared(pos) > 3600) return;   // >60 m: pula
    const voice = byPlayer && this._fxVoice(head ? 3 : 2);
    // buffer maior (384): um cartucho de shotgun são 9 pellets × ~26 gotas num frame só.
    const fx = this._bloodFx || (this._bloodFx = this._makeBloodFx());
    const pop = this._bloodPop || (this._bloodPop = this._makeBloodFx(true));   // camada aditiva brilhante
    const back = dir.clone().multiplyScalar(-1);
    // A nuvem nasce 14 cm À FRENTE do corpo: na superfície do alvo, metade das partículas
    // ficava atrás dele (tapada) e o sangue lia fraco.
    const sp = pos.clone().addScaledVector(dir, -0.14);
    // "pop" aditivo instantâneo (lê como acerto na hora) + 2 camadas de nuvem GORDA e vermelha.
    // Sprites de GPUParticles encolhem com a distância — por isso os tamanhos são grandes.
    pop.spawn(sp, { life: 0.10, size: head ? 1.1 : 0.75, grow: 2.4 });
    fx.spawn(sp, { life: 0.30, size: head ? 1.4 : 0.95, grow: 3.2 });
    fx.spawn(sp, { life: 0.44, size: head ? 0.9 : 0.6, grow: 4.2 });
    // ~40% das gotas SAI PELA FRENTE (ferida de saída, CS 1.6). Sem BLOOD, volta ao mínimo antigo.
    const n = Math.max(4, (((BLOOD ? (head ? 26 : 18) : (head ? 6 : 4)) * (byPlayer ? 1 : 0.6)) * (this._fxAdaptativa ?? 1)) | 0);
    for (let i = 0; i < n; i++) {
      const fwd = BLOOD && i % 5 < 2;
      const v = (fwd ? dir : back).clone().multiplyScalar(2.0 + Math.random() * (fwd ? 5.5 : 3.5))
        .add(new THREE.Vector3((Math.random() - .5) * 3.6, (Math.random() - .5) * 2.4 + 0.8, (Math.random() - .5) * 3.6));
      fx.spawn(sp, { vel: v, life: 0.3 + Math.random() * 0.26, size: (BLOOD ? 0.16 : 0.06) + Math.random() * (BLOOD ? 0.24 : 0.03), grow: -0.05 });
    }
    // sangue grudado: mancha na parede atrás do alvo + gota no chão sob ele (footY = pés do alvo)
    if (BLOOD) this._bloodSpatter(pos, dir, head, footY);
    if (!voice) return;
    const spatial = this._grenadeSpatial(pos, 55);
    const s = this.sfx;
    if (s.bodyImpact(head || armored, Math.max(.2, spatial.vol), spatial.pan, spatial.delay)) return;
    s.ensure(); if (!s.ctx) return;
    s._burst(0.05, head ? 0.30 : 0.20, head ? 420 : 620, 1.1);              // baque úmido
    s._burst(0.08, 0.10, 1500, 2.2, 'bandpass', 0.012);
  }
  // Limitador de VOZES de foley de impacto: um cartucho de shotgun são 9 pellets = 9
  // impactos no mesmo milissegundo. Sem isto o synth abre ~20 fontes de ruído de uma vez
  // (estoura o limiter e come frame). Máx `n` sons por janela de 45 ms.
  _fxVoice(n = 2) {
    const now = this.time;
    if (now - (this._fxvT || -9) > 0.045) { this._fxvT = now; this._fxvN = 0; }
    if ((this._fxvN || 0) >= n) return false;
    this._fxvN = (this._fxvN || 0) + 1;
    return true;
  }
  // Som de impacto por MATERIAL (o projeto não expõe API de foley no Sfx — usa os helpers
  // internos, mesmo padrão do _deploySfx). dist só atenua.
  _impactSfx(surf, pos, dist = 0) {
    if (!this._fxVoice(2)) return;
    const a = Math.max(0.12, 1 - dist / 55);
    const spatial = this._grenadeSpatial(pos, 55);
    const s = this.sfx;
    if (this.sfx.impact(surf, a, spatial.pan, spatial.delay)) return;
    s.ensure(); if (!s.ctx) return;
    if (surf === 'metal') { s._burst(0.05, 0.24 * a, 2000, 4, 'bandpass'); s._beep('triangle', 3200, 1500, 0.1, 0.06 * a, 0.006); }
    else if (surf === 'madeira') { s._burst(0.05, 0.22 * a, 900, 1.6); s._burst(0.06, 0.09 * a, 2600, 2, 'bandpass', 0.008); }
    else if (surf === 'vidro') { for (let i = 0; i < 3; i++) s._burst(0.05, 0.13 * a, 4200 + Math.random() * 2600, 6, 'bandpass', i * 0.03); }
    else if (surf === 'agua') { s._burst(0.10, 0.22 * a, 420, 0.9); s._burst(0.14, 0.08 * a, 1300, 1.4, 'bandpass', 0.02); }
    else if (surf === 'areia') s._burst(0.07, 0.16 * a, 620, 0.8);
    else s._burst(0.055, 0.22 * a, 500, 1.2);   // concreto: pancada seca (era um bip de sine)
  }
  // Sistema de partículas COLORIDO sob demanda (poeira bege, faísca, sangue). Compartilha o
  // uTime/uScale do puffFx de propósito: assim ele anima no update do puffFx e não precisa de
  // um tick próprio no loop principal (que é de outra região do arquivo).
  _tintFx(hex, additive, max = 128) {
    // degradação segura: em quality 'low' não abre sistema novo (mais 1 draw call + 1
    // textura por material) — reusa o puff branco existente.
    if (this.settings && this.settings.quality === 'low') return this.puffFx;
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d');
    const col = new THREE.Color(hex), rgb = `${(col.r * 255) | 0},${(col.g * 255) | 0},${(col.b * 255) | 0}`;
    const rad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    rad.addColorStop(0, `rgba(${rgb},1)`); rad.addColorStop(0.45, `rgba(${rgb},0.55)`); rad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = rad; g.fillRect(0, 0, 32, 32);
    const tex = this._texLocal(new THREE.CanvasTexture(c));
    const fx = new GPUParticles(this.scene, this.camera, { tex, additive, max });
    const src = this.puffFx && this.puffFx.uniforms;
    if (src) { fx.uniforms.uTime = src.uTime; fx.uniforms.uScale = src.uScale; }
    fx.setBudget(this._fxAdaptativa);
    return fx;
  }

  _tracer(a, b, jogadorFp = false) {
    if (jogadorFp && this.vm.authored?.active(this.player?.weapon)) {
      (this._fxTiroPendente ||= []).push({ arma: this.player.weapon, alvo: b.clone() });
      return;
    }
    const len = a.distanceTo(b);
    if (len < 0.5) return;
    // pooled mesh: shared unit cylinder, own material cloned once (never disposed per shot).
    // O rastro é um SEGMENTO CURTO (≤2m) que viaja de a→b em ~50ms com a opacidade CAINDO
    // ao longo do trajeto (era fade só no fim — lia como "lightsaber" em cena clara).
    const t = this._tracerPool.pop() || { m: new THREE.Mesh(this._tracerGeo, this._tracerMat.clone()), ttl: 0 };
    const m = t.m;
    t.dir = (t.dir || new THREE.Vector3()).copy(b).sub(a).normalize();
    t.a = (t.a || new THREE.Vector3()).copy(a);
    t.dist = len;
    // Segmento curto e viajante: cobre pixels suficientes para ler como bala, sem
    // permanecer no quadro como um laser contínuo.
    const travel = Math.max(TRACER_STYLE.minTravel, len / TRACER_STYLE.speed);
    t.v = len / (GUNFEEL ? travel : 0.05);
    t.seg = Math.min(len, GUNFEEL ? TRACER_STYLE.segment : 2.0);
    t.t = 0;
    t.life = (GUNFEEL ? travel + TRACER_STYLE.fade : 0.062);
    t.ttl = t.life;
    m.material.opacity = GUNFEEL ? 0.92 : 0.9;
    m.position.copy(a);
    m.scale.set(1, 0.01, 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t.dir);
    this.scene.add(m);
    this.tracers.push(t);
  }
  _landingFx(pos, strength) {
    const k = Math.max(0, Math.min(1, strength || 0));
    if (!k) return 0;
    const surface = this._footstepSurface(pos);
    const style = LANDING_FX_STYLE[surface] || LANDING_FX_STYLE.concrete;
    const key = `_fx_land_${style[0]}`;
    const low = this.settings?.quality === 'low';
    let fx = low ? this.puffFx : this[key];
    if (!fx) {
      fx = this._tintFx(style[1], false, 64);
      this[key] = fx;
      (this._landingFxSystems || (this._landingFxSystems = [])).push(fx);
    }
    const count = 3 + Math.round(k * 3);
    const waterY = surface === 'water' ? this.world.waterSurfaceAt?.(pos.x, pos.z, pos.y) : null;
    const y = Number.isFinite(waterY) ? waterY : pos.y;
    const at = pos.clone();
    const vel = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.45 + k * (0.55 + Math.random() * 0.65);
      at.set(pos.x + Math.cos(angle) * 0.14, y + 0.05, pos.z + Math.sin(angle) * 0.14);
      vel.set(Math.cos(angle) * speed, 0.65 + k * (0.7 + Math.random() * 0.55), Math.sin(angle) * speed);
      fx.spawn(at, { vel, life: 0.38 + k * 0.25, size: 0.18 + k * 0.16, grow: 0.8 + k * 0.8 });
    }
    return count;
  }
  _puff(pos, normal, surf = null, fumaca = true) {
    // impact smoke: one GPU particle (batched, no allocation)
    const p = pos.clone();
    if (normal) p.add(normal.clone().multiplyScalar(0.12));
    // GUNFEEL: todo impacto no mundo gerava o MESMO puff branco. Agora a nuvem tem cor de
    // material e metal/vidro trocam poeira por FAÍSCA (poeira em aço não existe).
    if (GUNFEEL && surf && surf !== 'concreto') {
      const S = {
        madeira: { c: 0x8a6033, life: 0.34, size: 0.3, grow: 1.6, spark: 0 },
        areia:   { c: 0x9c7c4e, life: 0.5, size: 0.45, grow: 2.6, spark: 0 },
        metal:   { c: 0xbfc6cc, life: 0.16, size: 0.14, grow: 0.6, spark: 6 },
        vidro:   { c: 0xd8e6ee, life: 0.2, size: 0.16, grow: 0.8, spark: 4 },
        agua:    { c: 0x9fd0e0, life: 0.42, size: 0.34, grow: 1.4, spark: 0 },
      }[surf];
      if (S) {
        const key = '_fx_' + surf;
        const fx = this[key] || (this[key] = this._tintFx(S.c, surf === 'metal' || surf === 'vidro'));
        if (fumaca) fx.spawn(p, { life: S.life, size: S.size, grow: S.grow });
        for (let i = 0, n = S.spark ? Math.max(1, Math.round(S.spark * (this._fxAdaptativa ?? 1))) : 0; i < n; i++) {
          const v = (normal ? normal.clone() : new THREE.Vector3(0, 1, 0)).multiplyScalar(1.5 + Math.random() * 3)
            .add(new THREE.Vector3((Math.random() - .5) * 4, (Math.random() - .5) * 4, (Math.random() - .5) * 4));
          this.flashFx.spawn(pos, { vel: v, life: 0.09 + Math.random() * 0.09, size: 0.045, grow: -0.2 });
        }
      }
    } else if (fumaca) this.puffFx.spawn(p, { life: 0.4, size: 0.4, grow: 2.2 });
    // persistent bullet hole on the surface (capped ring buffer)
    if (normal && surf !== 'agua') {
      const m = new THREE.Mesh(this._holeGeo, this._holeDecalMat(surf));
      m.position.copy(pos).add(normal.clone().multiplyScalar(0.012));
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());
      m.rotateZ(Math.random() * Math.PI * 2);
      m.scale.setScalar(0.7 + Math.random() * 0.6);
      this.scene.add(m);
      this.decals.push(m);
      if (this.decals.length > (this._limiteDecals || 48)) { const old = this.decals.shift(); this.scene.remove(old); }
    }
  }
  // Decal de furo TINGIDO por material (o mapa é o mesmo; só o multiplicador de cor muda).
  // Materiais cacheados por superfície — nada de material novo por tiro.
  _holeDecalMat(surf) {
    if (!GUNFEEL || !surf || surf === 'concreto') return this._holeMat;
    const C = { madeira: 0x7a5330, metal: 0xc6ccd4, areia: 0xa88a5c, vidro: 0xe2eef4 }[surf];
    if (!C) return this._holeMat;
    const cache = this._holeMats || (this._holeMats = {});
    if (!cache[surf]) { const m = this._holeMat.clone(); m.color.setHex(C); cache[surf] = m; }
    return cache[surf];
  }
  _flash(pos, dir, fpCls, poseFinal = false) {
    if (fpCls && !poseFinal && this.camView === 'first' && this.vm.authored?.active(this.player?.weapon)) {
      (this._fxTiroPendente ||= []).push({ arma: this.player.weapon, classe: fpCls });
      return;
    }
    // muzzle flash: estrela irregular + núcleo branco-quente (sprites), point light pulsante,
    // faíscas com velocidade e fumacinha. dir opcional (default = frente da câmera).
    // fpCls (classe do VM) = tiro do PRÓPRIO jogador: a estrela nasce na vmScene como FILHA
    // do vm.root na offset local da boca — segue o kick/bob colada no cano (R7.6).
    let d = dir;
    if (!d || d.lengthSq() < 1e-6) { d = new THREE.Vector3(); this.camera.getWorldDirection(d); }
    else d = d.clone().normalize();
    if (fpCls) {
      const m = this._vmMzPool.pop();
      if (m) {
        let off = this._vmMuzzle[this.player?.weapon] || this._vmMuzzle[fpCls] || this._vmMuzzle.rifle;   // arma (supressor) → classe → fallback
        const bocaVm = this.vm.authored?.muzzleVm?.(this.player?.weapon);   // arma autorada visível: boca real
        if (bocaVm) { this.vm.root.updateWorldMatrix(true, false); off = this.vm.root.worldToLocal(bocaVm.clone()); }
        m.armaFp = bocaVm ? this.player?.weapon : null;
        m.grp.position.copy(off);
        // a point light do flash também vai pra BOCA MEDIDA (era um ponto fixo em view space:
        // com 26 armas de comprimentos diferentes ela iluminava o vazio ao lado do cano).
        if (this._vmFlashLight) this._vmFlashLight.position.copy(bocaVm || off);
        const s = 0.9 + Math.random() * 0.2;
        const fxf = (this._fxTune && this._fxTune.flash) ?? 1;
        const pf = PUNCH ? 1.3 : 1;
        // dono 30/09: o do CS 1.6 é sutil — ~13% da altura da tela com PUNCH, qualquer que seja a distância
        const prof = Math.max(0.2, -(bocaVm ? bocaVm.z : this.vm.root.localToWorld(off.clone()).z));
        const alturaVm = 2 * prof * Math.tan(THREE.MathUtils.degToRad(this.vmCamera.fov) / 2);
        m.jetS = 0.10 * alturaVm * s * fxf * pf; m.coreS = m.jetS * 0.35;
        m.jet.scale.setScalar(m.jetS); m.core.scale.setScalar(m.coreS);
        m.jetMat.rotation = Math.random() * Math.PI * 2;
        m.jetMat.opacity = 1; m.coreMat.opacity = 1; m.grp.visible = true; m.t = 0;
        this._vmMzActive.push(m);
      }
    } else {
      const m = this._mzPool.pop();
      if (m) {
        m.grp.position.copy(pos).addScaledVector(d, 0.05);   // leve viés à frente da boca
        const s = 0.85 + Math.random() * 0.5;                // variação por tiro (0.36–0.57m no sprite)
        const fxf = (this._fxTune && this._fxTune.flash) ?? 1;
        const pf = PUNCH ? 1.3 : 1;
        m.jetS = 0.42 * s * fxf * pf; m.coreS = 0.15 * s * fxf * pf;
        m.jet.scale.setScalar(m.jetS); m.core.scale.setScalar(m.coreS);
        m.jetMat.rotation = Math.random() * Math.PI * 2;     // estrela nunca repete o ângulo
        m.jetMat.opacity = 1; m.coreMat.opacity = 1; m.grp.visible = true; m.t = 0;
        this._mzActive.push(m);
      }
    }
    const l = this._mzLights.pop();
    if (l) { l.position.copy(pos).addScaledVector(d, 0.12); l.intensity = 18 * ((this._fxTune && this._fxTune.light) ?? 1) * (PUNCH ? 1.35 : 1); this._mzLightActive.push({ l, t: 0, life: 0.05 }); }
    // BUG-84: tiros alheios não acionam a luz exclusiva da arma em primeira pessoa.
    if (fpCls && this._vmFlash) { this._vmFlash.t = 0; if (this._vmFlashLight) this._vmFlashLight.intensity = this._vmFlash.peak * ((this._fxTune && this._fxTune.light) ?? 1); }
    // faíscas 3D; no tiro do PRÓPRIO jogador a boca fica a ~0.35m da lente, então
    // velocidade/tamanho reduzidos pra não virar blob deslocado do cano (crítico R7.6).
    const sparkMul = fpCls ? 0.35 : 1;
    for (let i = 0, n = Math.max(1, Math.round(5 * ((this._fxTune && this._fxTune.spark) ?? 1) * (this._fxAdaptativa ?? 1))); i < n; i++) {
      const v = d.clone().multiplyScalar((6 + Math.random() * 7) * sparkMul).add(new THREE.Vector3((Math.random() - 0.5) * 4.5 * sparkMul, (Math.random() - 0.5) * 4.5 * sparkMul, (Math.random() - 0.5) * 4.5 * sparkMul));
      this.flashFx.spawn(pos, { vel: v, life: 0.06 + Math.random() * 0.05, size: fpCls ? 0.07 : 0.11, grow: -0.4 });
    }
  }

  _updateFx(dt) {
    // A balística já terminou; só a emissão visual espera câmera, mixer e ADS do frame.
    const pendentes = this._fxTiroPendente;
    this._fxTiroPendente = null;
    if (pendentes && this.camView === 'first' && this.player.alive) for (const fx of pendentes) {
      if (fx.arma !== this.player.weapon) continue;
      const dir = this.camera.getWorldDirection(new THREE.Vector3());
      if (fx.classe) this._flash(this._muzzleWorld(fx.classe), dir, fx.classe, true);
      else this._tracer(this._origemTracerJogador(this._aimOrigin(new THREE.Vector3()), dir), fx.alvo);
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.t += dt; t.ttl -= dt;
      // segmento viajante: cabeça avança a t.v, cauda segue t.seg atrás; fade pela vida total
      const head = Math.min(t.dist, t.v * t.t);
      const tail = Math.max(0, head - t.seg);
      const vis = Math.max(0.01, head - tail);
      t.m.scale.y = vis;
      t.m.position.copy(t.a).addScaledVector(t.dir, tail + vis * 0.5);
      t.m.material.opacity = 0.92 * Math.max(0, 1 - t.t / t.life);
      if (t.ttl <= 0) { this.scene.remove(t.m); this._tracerPool.push(t); this.tracers.splice(i, 1); }
    }
    // cápsulas: gravidade + quica no chão + gira; encolhe e some no fim.
    const groundY = this.camera.position.y - 1.55;
    for (let i = this._casings.length - 1; i >= 0; i--) {
      const c = this._casings[i];
      c.ttl -= dt; c.v.y -= 9.8 * dt;
      c.m.position.addScaledVector(c.v, dt);
      if (c.m.position.y < groundY) { c.m.position.y = groundY; c.v.y = Math.abs(c.v.y) * 0.35; c.v.x *= 0.6; c.v.z *= 0.6; c.av.multiplyScalar(0.5); }
      c.m.rotation.x += c.av.x * dt; c.m.rotation.y += c.av.y * dt; c.m.rotation.z += c.av.z * dt;
      if (c.ttl < 0.3) c.m.scale.setScalar(Math.max(0.02, c.ttl / 0.3));
      if (c.ttl <= 0) { this.scene.remove(c.m); c.m.scale.setScalar(1); this._casingPool.push(c); this._casings.splice(i, 1); }
    }
    this.flashFx.update(dt);
    this.puffFx.update(dt);
    this._updateBlood(dt);
    // muzzle flash: sprites esmaecem rápido (≤3 frames), núcleo some antes; luzes decaem à 0
    for (let i = this._mzActive.length - 1; i >= 0; i--) {
      const m = this._mzActive[i]; m.t += dt; const k = m.t / m.life;
      if (k >= 1) { m.grp.visible = false; this._mzActive.splice(i, 1); this._mzPool.push(m); continue; }
      const op = 1 - k; m.jetMat.opacity = op; m.coreMat.opacity = op * op;
      m.jet.scale.setScalar(m.jetS * (1 + k * 0.5)); m.core.scale.setScalar(m.coreS * (1 + k * 0.2));
    }
    // Clarão FP acompanha a pose enquanto vivo; o traçante já emitido continua no mundo.
    for (let i = this._vmMzActive.length - 1; i >= 0; i--) {
      const m = this._vmMzActive[i];
      if (m.armaFp) {
        const boca = m.armaFp === this.player.weapon && this.camView === 'first'
          ? this.vm.authored?.muzzleVm?.(m.armaFp) : null;
        if (!boca) { m.grp.visible = false; this._vmMzActive.splice(i, 1); this._vmMzPool.push(m); continue; }
        this.vm.root.updateWorldMatrix(true, false);
        m.grp.position.copy(this.vm.root.worldToLocal(boca.clone()));
        if (this._vmFlashLight) this._vmFlashLight.position.copy(boca);
      }
      m.t += dt; const k = m.t / m.life;
      if (k >= 1) { m.grp.visible = false; this._vmMzActive.splice(i, 1); this._vmMzPool.push(m); continue; }
      const op = 1 - k; m.jetMat.opacity = op; m.coreMat.opacity = op * op;
      m.jet.scale.setScalar(m.jetS * (1 + k * 0.5)); m.core.scale.setScalar(m.coreS * (1 + k * 0.2));
    }
    for (let i = this._mzLightActive.length - 1; i >= 0; i--) {
      const e = this._mzLightActive[i]; e.t += dt; const k = e.t / e.life;
      if (k >= 1) { e.l.intensity = 0; this._mzLightActive.splice(i, 1); this._mzLights.push(e.l); continue; }
      e.l.intensity = 18 * ((this._fxTune && this._fxTune.light) ?? 1) * (1 - k) * (1 - k);
    }
    // pulso do flash na vmScene: decaimento quadrático, ~45ms (sincronizado com o jato 3D)
    if (this._vmFlash && this._vmFlashLight) {
      const f = this._vmFlash;
      if (f.t < f.life) {
        f.t += dt; const k = Math.min(1, f.t / f.life);
        this._vmFlashLight.intensity = f.peak * ((this._fxTune && this._fxTune.light) ?? 1) * (1 - k) * (1 - k);
      } else if (this._vmFlashLight.intensity !== 0) this._vmFlashLight.intensity = 0;
    }
    this._tickRoutePings();
    }

  _desenhaRota(duration) {
    const p = this.player;
    const pts = (p._routeTrail?.length ? p._routeTrail : [{ x: p.pos.x, z: p.pos.z }]).slice(-10);
    const group = new THREE.Group();
    const geo = new THREE.RingGeometry(0.12, 0.21, 12);
    const mat = new THREE.MeshBasicMaterial({
      color: this._teamColor(p.team), transparent: true, opacity: 0.82,
      depthWrite: false, side: THREE.DoubleSide,
    });
    for (const q of pts) {
      const ring = new THREE.Mesh(geo, mat);
      const y = (this.world.groundHeightAt ? this.world.groundHeightAt(q.x, q.z) : 0) + 0.055;
      ring.position.set(q.x, y, q.z); ring.rotation.x = -Math.PI / 2; group.add(ring);
    }
    group.userData.until = this.time + duration; group.userData.life = duration;
    this.scene.add(group);
    this._routePings = this._routePings || []; this._routePings.push(group);
  }

  _tickRoutePings() {
    for (let i = (this._routePings || []).length - 1; i >= 0; i--) {
      const g = this._routePings[i], left = g.userData.until - this.time;
      const opacity = Math.max(0, Math.min(0.82, left / Math.max(0.01, g.userData.life)));
      for (const m of g.children) if (m.material) m.material.opacity = opacity;
      if (left > 0) continue;
      this.scene.remove(g);
      const first = g.children[0]; first?.geometry?.dispose?.(); first?.material?.dispose?.();
      this._routePings.splice(i, 1);
    }
  }

  _ejectCasing() {
    if (this.player.weapon === 'knife') return;
    if (this._casings.length >= (this._limiteCasings || 24)) return;
    const c = this._casingPool.pop() || { m: new THREE.Mesh(this._casingGeo, this._casingMat), v: new THREE.Vector3(), av: new THREE.Vector3(), ttl: 0 };
    c.m.position.copy(this.camera.localToWorld(new THREE.Vector3(0.28, -0.14, -0.7)));
    this.camera3p?.capsula(this, c.m.position);
    const q = this.camera.quaternion;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    c.v.copy(right).multiplyScalar(2.2 + Math.random() * 0.9).addScaledVector(up, 2.0 + Math.random() * 0.6).addScaledVector(back, 0.5 + Math.random() * 0.4);
    c.av.set((Math.random() - 0.5) * 24, (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 24);
    c.m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    c.m.scale.setScalar(1); c.ttl = 2.2;
    this.scene.add(c.m); this._casings.push(c);
  }

  _fxSet(p) { this._fxTune = { light: 1, flash: 1, spark: 1, ...(this._fxTune || {}), ...(p || {}) }; }
  aplicarEfeitosAdaptativos(fator = 1) {
    const f = Math.max(0.2, Math.min(1, Number(fator) || 1));
    this._fxAdaptativa = f;
    this._limiteCasings = Math.max(4, Math.round(24 * f));
    this._limiteDecals = Math.max(10, Math.round(48 * f));
    this._limiteBloodDecals = Math.max(12, Math.round(64 * f));
    this.flashFx?.setBudget(f);
    this.puffFx?.setBudget(f);
    this._bloodFx?.setBudget(f);
    this._bloodPop?.setBudget(f);
    while (this.decals.length > this._limiteDecals) this.scene.remove(this.decals.shift());
    while (this.bloodDecals.length > this._limiteBloodDecals) this.scene.remove(this.bloodDecals.shift());
    while (this._casings.length > this._limiteCasings) {
      const c = this._casings.shift();
      this.scene.remove(c.m);
      c.m.scale.setScalar(1);
      this._casingPool.push(c);
    }
  }
};
