/* Fumaça, frag e flash: arremesso, voo, estouro e quem fica cego. */
import * as THREE from 'three';
import { assetUrl } from './data/asseturl.js';
import { cegueiraFlash } from './flashbang.js';

export const comGranadas = (Base, {
  FLASH_ON, NADE_ESTOQUE, NODE_RUNTIME, QS, avisa, skyRadiance, GLTFLoader,
}) => class extends Base {
  _updateSmokeHud() {
    if (this.el && this.el.smokeCount) this.el.smokeCount.textContent = '💨 ' + (this.player.smokes | 0) + '   🧨 ' + (this.player.frags | 0)
      + (FLASH_ON && this.player.flashes > 0 ? '   ⚡ ' + (this.player.flashes | 0) : '');
    // botão de toque da flash só aparece com flash no bolso (até a loja, quase ninguém tem)
    this.hud.toque.mostraFlash(this.player.flashes > 0);
  }

  _grenadeSpatial(pos, maxDistance = 70) {
    const origin = this.player?.pos || this.camera.position;
    const dx = pos.x - origin.x, dz = pos.z - origin.z;
    const d = Math.hypot(dx, dz);
    const rel = Math.atan2(dx, dz) - (this.player?.yaw || 0);
    return {
      vol: Math.max(0, 1 - d / maxDistance),
      pan: Math.max(-.9, Math.min(.9, Math.sin(rel) * .82)),
      delay: Math.min(.25, d / 343),
    };
  }

  // Spawner genérico: projétil físico com pavio; ao estourar vira fumaça OU explosão de frag.
  // Usado pelo jogador (câmera) e pelos bots (olho + direção do alvo).
  _spawnGrenade(origin, dir, kind, owner, forca = 1) {
    if (kind === 'flash') this._carregarFlashMint();   // flash de outro (online/loja): da próxima em diante vem a do Mint
    const template = this._grenTemplates[kind];
    const mesh = template
      ? template.clone(true)
      : new THREE.Mesh(this._grenGeo, kind === 'frag' ? this._fragMat : kind === 'flash' ? this._flashMat : this._grenMat);
    mesh.position.copy(origin).addScaledVector(dir, 0.5);
    this.scene.add(mesh);
    // forca 1 = arremesso cheio (botão esquerdo); 0,45 = lançamento curto (botão direito),
    // com menos empuxo vertical para a granada cair logo à frente em vez de descrever arco.
    const f = Math.max(0.15, Math.min(1, Number(forca) || 1));
    this._grenades.push({
      mesh, kind, owner,
      // flash voa e estoura como a frag (pavio 1,5 s, o mesmo do CS): é granada de entrada.
      v: dir.clone().multiplyScalar((kind === 'smoke' ? 15 : 17) * f).add(new THREE.Vector3(0, 3.2 * (0.45 + 0.55 * f), 0)),
      fuse: kind === 'smoke' ? 2.2 : 1.5,
    });
    const spatial = this._grenadeSpatial(origin);
    this.sfx.grenadeThrow(kind, spatial.vol, spatial.pan, spatial.delay);
    avisa(this, 'granada', { granada: this._grenades[this._grenades.length - 1] });
  }

  /* A animação paga da granada (authoredvm.throwUtility) precede o lançamento; o
     `release` é o que o servidor (online) ou o mundo (local) recebem — foi perdido no
     rewrite do multiplayer (0e3d1cd71) e a régua eval:authored-vm acusou. */
  _throwNade(kind, ammoKey, forca = 1) {
    const p = this.player;
    if (!p.alive || (p[ammoKey] | 0) <= 0 || this.time < (p._nextNade || 0)) return;
    if (this.time < (p.nadeBusyUntil || 0)) return;   // uma granada por animação
    if (kind === 'flash' && !this._flashLiberada()) return;
    /* Online o servidor lança e o pedido só carrega o TIPO (netgame.pedirNade): sem campo
       de força no protocolo, o botão direito lança igual ao esquerdo em partida online. */
    const f = this.online ? 1 : forca;
    p[ammoKey]--; p._nextNade = this.time + 0.6; this._updateSmokeHud();
    this.sfx.grenadePin(kind);
    const release = () => {
      if (!p.alive) return;
      this.playerTP?.ctrl?.porteGranada?.solta();
      if (this._mp?.pedirNade?.(kind)) return;   // online quem lança é o servidor (`nade`/`boom`)
      const dir = new THREE.Vector3(); this.camera.getWorldDirection(dir);
      this._spawnGrenade(this.camera.position, dir, kind, p, f);
    };
    // Sem utilidade sobrando o porte acaba junto com o arremesso: a arma volta à mão.
    if ((p[ammoKey] | 0) <= 0 && p.nade === kind) { p.nade = null; this.vm.authored?.releaseUtility(); }
    this._cancelReload();   // recarregando e jogou granada: a recarga cai (mesma regra do porte)
    const ANIM_ARREMESSO = 1.05;
    this.playerTP?.ctrl?.grenade?.(ANIM_ARREMESSO, kind);
    const animou = Boolean(this.vm.authored?.throwUtility(kind, ANIM_ARREMESSO, release));
    /* Sem pacote pago (mobile/legado) a granada sai no ato e não há animação para proteger:
       a janela é só a do arremesso que existe. */
    p.nadeBusyUntil = this.time + (animou ? ANIM_ARREMESSO : 0);
    if (!animou) release();
    this._applyVmVisibility();
    this._updateWeaponHud();
  }
  _throwSmoke(forca = 1) { this._throwNade('smoke', 'smokes', forca); }
  _throwFrag(forca = 1) { this._throwNade('frag', 'frags', forca); }
  /* Flash online só com servidor que a conheça (`meta.flash`, ver netgame.flashOn): o
     servidor de hoje descarta `nade: 'flash'` e o estoque sumiria sem granada nenhuma. */
  _flashLiberada() { return FLASH_ON && (!this.online || Boolean(this._mp?.flashOn)); }
  // Apertar a mesma tecla guarda a utilidade de volta.
  _equipNade(kind) {
    const p = this.player;
    const ammoKey = NADE_ESTOQUE[kind];
    if (!ammoKey || !p.alive || this.state !== 'live') return false;
    if (kind === 'flash' && !this._flashLiberada()) return false;
    if (kind === 'flash') this._carregarFlashMint();
    if (p.nade === kind) { this._unequipNade(); return false; }
    if ((p[ammoKey] | 0) <= 0) return false;
    this._cancelReload();   // granada na mão cancela a recarga (GRM2) — não a deixa correndo escondida
    p.nade = kind;
    this._scope(false, true);
    this._cancelInspect();
    this.vm.authored?.holdUtility(kind);
    this._applyVmVisibility();
    this._updateWeaponHud();
    this._deploySfx('pistol');   // saque leve: a granada sai do cinto, não é troca de arma
    return true;
  }
  _unequipNade() {
    if (!this.player.nade) return false;
    this.player.nade = null;
    this.vm.authored?.releaseUtility();
    this._applyVmVisibility();
    this._updateWeaponHud();
    return true;
  }

  // Explosão de frag: dano em área SÓ nos inimigos do dono (sem fogo amigo, arcade), com
  // falloff radial, estilhaços visuais e clarão. Tremor de tela se o jogador estiver perto.
  _explodeFrag(pos, owner) {
    const R = 6.5;
    this._flash(pos.clone());
    for (let i = 0; i < 7; i++) this._puff(pos.clone().add(new THREE.Vector3((Math.random() - .5) * 1.4, Math.random() * 1.3, (Math.random() - .5) * 1.4)), null);
    const spatial = this._grenadeSpatial(pos, 90);
    if (this.sfx.explosion) this.sfx.explosion(spatial.vol, spatial.pan, spatial.delay);
    const team = owner ? owner.team : this.playerTeam;
    for (const c of this.combatants) {
      if (this.online) break;   // dano é do servidor (fase 3 do `ev`); aqui só o efeito
      if (!c.alive || c.team === team) continue;
      const d = Math.hypot(c.pos.x - pos.x, c.pos.z - pos.z);
      const dy = Math.abs((c.pos.y || 0) - pos.y);
      if (d > R || dy > 4) continue;
      const dmg = Math.round(95 * (1 - d / R));
      if (dmg > 0) this._damage(c, dmg, owner || this.player, 'FRAG');
    }
    const pd = Math.hypot(this.player.pos.x - pos.x, this.player.pos.z - pos.z);
    if (pd < R * 1.6 && this.el.vignette) {
      this.el.vignette.style.transition = 'opacity 0.1s'; this.el.vignette.style.opacity = String(Math.min(0.85, (R * 1.6 - pd) / (R * 1.6)));
      setTimeout(() => { if (this.el.vignette) this.el.vignette.style.opacity = '0'; }, 130);
    }
  }

  // Flash do Mint (362 KB) só quando alguém tem flash (PMB7); sem o GLB fica a provisória.
  // `?flashmodelo=provisoria` força a provisória.
  _carregarFlashMint() {
    if (this._flashMintPedida || NODE_RUNTIME || !FLASH_ON || QS.get('flashmodelo') === 'provisoria') return;
    this._flashMintPedida = true;
    new GLTFLoader().load(assetUrl('/models/granadas/flash-world.glb'), (gltf) => {
      if (this._disposed) return;
      const mint = gltf.scene.getObjectByName('UTILITY_FLASH_MINT');
      if (!mint) return;
      mint.traverse((object) => { object.castShadow = true; });
      this._grenTemplates.flash = mint;
    }, undefined, () => { console.warn('Flash pública indisponível; usando modelo provisório.'); });
  }
  // Casco provisório da flash: clona o da fumaça (cilindro M18), pinta de alumínio e põe
  // duas faixas amarelas. Sai quando o modelo do Mint chegar.
  _flashProvisoria(casco) {
    const c = casco.clone(true);
    c.name = 'flash-provisoria';
    c.position.set(0, 0, 0); c.rotation.set(0, 0, 0);
    c.traverse((o) => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map(() => this._flashMat) : this._flashMat;
    });
    const faixa = new THREE.MeshStandardMaterial({ color: 0xf2c200, metalness: 0.2, roughness: 0.6 });
    const geo = new THREE.CylinderGeometry(0.0335, 0.0335, 0.016, 20, 1, true);
    for (const y of [0.018, -0.03]) { const m = new THREE.Mesh(geo, faixa); m.position.y = y; m.name = 'flash-provisoria-faixa'; c.add(m); }
    return c;
  }

  /* Quanto UM observador fica cego com o estouro em `pos` (conta em flashbang.js).
     A luz passa ou não pelo mesmo `_losClear` da visão dos bots: parede e fumaça opaca
     tapam. O ponto sobe 15 cm para o raio não nascer dentro do chão. */
  _cegueiraDe(olho, frente, pos) {
    const estouro = this._flashTmp || (this._flashTmp = new THREE.Vector3());
    estouro.set(pos.x, pos.y + 0.15, pos.z);
    const ocluido = !this._losClear(estouro, olho);
    return cegueiraFlash({ olho, frente, estouro, ocluido });
  }

  /* Estouro da flash: estampido + clarão no mundo, e cegueira de TODO mundo que vê,
     inclusive o dono e o próprio time, como no CS. */
  _popFlash(pos, owner) {
    if (!FLASH_ON) return;
    const spatial = this._grenadeSpatial(pos, 90);
    this.sfx.flashPop?.(spatial.vol, spatial.pan, spatial.delay);
    this._flash(pos.clone());
    const resultado = [];
    for (const b of this.bots) {
      if (!b.alive) continue;
      const frente = { x: Math.sin(b.yaw), y: 0, z: Math.cos(b.yaw) };
      const c = this._cegueiraDe(this._botEye(b), frente, pos);
      if (c.dur > 0 && this.time + c.dur > (b.cegoAte || 0)) {
        b.cegoAte = this.time + c.dur;
        // metade inicial (o branco cheio) = não enxerga; depois só a mira fica ruim
        b.cegoTotalAte = this.time + Math.max(0, c.dur - 2.4);
        // a visão some NO estouro, não no próximo `think` (até 0,22 s depois): fecha o gatilho já
        if (b.cegoTotalAte > this.time && b.target) { b._losLost = true; b._lostAt = b._lostAt || this.time; }
      }
      resultado.push({ quem: b, ...c });
    }
    const p = this.player;
    if (p && p.alive && !this.dedicated && !this.espectando?.()) {
      const frente = new THREE.Vector3(); this.camera.getWorldDirection(frente);
      const c = this._cegueiraDe(this.camera.position.clone(), frente, pos);
      if (c.dur > 0) this._cegarJogador(c);
      resultado.push({ quem: p, ...c });
    }
    this._ultimoFlash = resultado;   // lido pela régua e pelo QA no console
    return resultado;
  }

  /* COR DA FUMAÇA = O CÉU MEDIDO DO MAPA × ALBEDO (invariante FOG1).
     O dono relatou "a tela lava pra branco, o mapa inteiro vira branco e dá pra ver só o
     contorno da geometria". Foram medidos os três suspeitos (tools/eval/mat-check.mjs):
       · EXPOSIÇÃO: cinza médio 0,18 linear sai em L* 61-69 nos 5 mapas. Não é estouro.
       · NÉVOA: no pior caso (contraluz, fogFactor saturado) sai em L* 82,7-84,4 — mas ela só
         satura depois de ~200 m (f = 0,35 a 100 m no praca_poderes). Não cobre a tela de perto.
       · FUMAÇA: sai em L* 80,8-86,5 E cobre a tela inteira (alfa acumulado 0,999 medido com
         a câmera dentro da nuvem, 14 dos 18 sprites cruzando o centro). Era ela.
     A cor 0xcfd2d6 tinha radiância linear 0,642 contra 0,310 do CÉU MEDIDO do praca_poderes
     (bloom.js:145-153, cores que o r3_fog.py extraiu de frames reais). Fumaça 2,07× mais
     clara que o céu que a ilumina é IMPOSSÍVEL: albedo ≤ 1. Daí a regra, que não depende de
     gosto nem de exposição (o AgX é monotônico, então limitar a RADIÂNCIA limita o L*):
        radiância da fumaça = radiância do céu do mapa × SMOKE_ALBEDO.
     E o sprite deixa de ser uma cor fixa para acompanhar o mapa — é o mesmo motivo pelo qual
     a luz do viewmodel passou a seguir o orçamento do mapa: consistência gráfica é o mapa e
     o efeito lerem a MESMA fonte, não dois números escritos à mão em lugares diferentes.
     Kill-switch: ?smokealb=<0..1> (?smokealb=2.07 reproduz o branco antigo no praca_poderes). */
  _corDaFumaca() {
    if (this._smokeCol) return this._smokeCol;
    // `skyRadiance` devolve a radiância do céu DESTE mapa já em espaço linear de trabalho
    // (bloom.js), então multiplicar por escalar é escalar radiância. NÃO se usa `scene.fog`
    // aqui de propósito: o piscina_treta é salão fechado e não tem névoa, mas o céu dele foi
    // medido igual — a régua tem que valer nos 5, inclusive no que não tem névoa.
    const ceu = skyRadiance(this._mapId);
    const ov = parseFloat(QS.get('smokealb'));
    const alb = isFinite(ov) ? ov : 0.75;
    // BUG-186: cinza neutro com a MESMA luminância (FOG1 intacta) — tingida de céu, a
    // nuvem lia como névoa do horizonte e sumia no fundo.
    const l = (0.2126 * ceu.r + 0.7152 * ceu.g + 0.0722 * ceu.b) * alb;
    this._smokeCol = ceu.setRGB(l, l, l);
    return this._smokeCol;
  }

  _popSmoke(pos) {
    const spatial = this._grenadeSpatial(pos, 70);
    this.sfx.smokePop(spatial.vol, spatial.pan, spatial.delay);
    const R = 2.6;
    const group = new THREE.Group();
    group.position.set(pos.x, Math.max(0.1, pos.y), pos.z);
    const sprites = [];
    const cor = this._corDaFumaca();
    // BUG-186: domo ACIMA do chão. Com centros em 0-2,6 m metade de cada sprite ficava
    // enterrada e a nuvem virava uma faixa rente ao piso.
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * R, h = 1.4 + Math.random() * 1.6 - r * 0.3;
      // giro e tom saem de `a` e `h`: sorteio novo aqui mudaria a partida com semente
      const tom = cor.clone().multiplyScalar(0.8 + 0.2 * Math.min(1, Math.max(0, (h - 0.6) / 1.9)));
      const mat = new THREE.SpriteMaterial({ map: this._smokeTex, color: tom, rotation: (a * 7) % 1.4 - 0.7, transparent: true, opacity: 0, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
      sp.scale.setScalar(3 + Math.random() * 2.2);
      sp.userData = { baseOp: 0.85 + Math.random() * 0.15 };
      group.add(sp); sprites.push(sp);
    }
    this.scene.add(group);
    this._smokes.push({ center: group.position.clone().setY(group.position.y + 1.5), radius: R + 1.4, born: this.time, dur: 13, group, sprites, op: 0, _opaque: false });
  }

  _updateGrenades(dt) {
    for (let i = this._grenades.length - 1; i >= 0; i--) {
      const g = this._grenades[i];
      g.fuse -= dt; g.v.y -= 12 * dt;
      g.mesh.position.addScaledVector(g.v, dt);
      if (g.mesh.position.y < 0.1) {
        const impact = Math.abs(g.v.y);
        g.mesh.position.y = 0.1; g.v.y = impact * 0.4; g.v.x *= 0.6; g.v.z *= 0.6;
        if (impact > 1.35 && this.time - (g._lastBounce || -9) > .11) {
          g._lastBounce = this.time;
          const spatial = this._grenadeSpatial(g.mesh.position, 50);
          this.sfx.grenadeBounce(g.kind, spatial.vol * Math.min(1, impact / 8), spatial.pan, spatial.delay);
        }
      }
      if (g.fuse <= 0) {
        avisa(this, 'estouro', { granada: g });
        if (g.kind === 'frag') this._explodeFrag(g.mesh.position.clone(), g.owner);
        else if (g.kind === 'flash') this._popFlash(g.mesh.position.clone(), g.owner);
        else this._popSmoke(g.mesh.position.clone());
        this.scene.remove(g.mesh); this._grenades.splice(i, 1);
      }
    }
    this._tickCegueiraJogador();
    for (let i = this._smokes.length - 1; i >= 0; i--) {
      const s = this._smokes[i], age = this.time - s.born;
      if (age >= s.dur) { this.scene.remove(s.group); this._smokes.splice(i, 1); continue; }
      const grow = Math.min(1, age / 0.8);
      let op = grow;
      if (age > s.dur - 2.5) op = Math.max(0, (s.dur - age) / 2.5);
      s.group.scale.setScalar(0.5 + 0.5 * grow);
      for (const sp of s.sprites) sp.material.opacity = op * sp.userData.baseOp;
      s.op = op;
      s._opaque = op > 0.45;
    }
  }
};
