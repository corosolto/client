/* O corpo contra o mundo: colisão, degrau, beirada, chão andável e linha de visão. O cliente
   prevê e o servidor confirma com este mesmo código. */
import * as THREE from 'three';
import { gradeColisores, candidatosColisao } from './collider_grid.js';
import { alturaCabeca } from './player_height.js';

const COLIDE_FOLGA = 1.0;   // _collideGrade: raio extra da consulta; empurrão acima da metade volta ao linear
/* ===================== MOVIMENTO (referência CS2) =====================
   Andar com rifle no CS2 = 5.46 m/s (faca 6.35, AWP 5.08). Aqui a base era 4.7 pra TODAS as
   armas + um sprint de 6.6 que não existe em CS. Resultado: a AWP andava igual à faca (posição
   não valia nada) e o Shift servia pra correr gritando passo. Agora: base PLAYER_SPEED com
   multiplicador POR ARMA e Shift = ANDAR SILENCIOSO (o loop "segurar ângulo escutando passo"
   passa a existir). Armas sem entrada caem em 0.9. */
export const PLAYER_SPEED = 5.35;
const MOVE_MUL = {
  knife: 1.0, pistol: 0.98, revolver38: 0.96, deagle: 0.94,
  mp5: 0.95, uzi: 0.95, p90: 0.94, famas: 0.9, m4: 0.9, scar: 0.89, carbine: 0.9,
  ak: 0.88, m92: 0.88, md97: 0.86, shotgun: 0.88,
  sks: 0.87, svd: 0.83, lmg: 0.8, mosin: 0.78, awp: 0.78,
};
const WALK_MUL = 0.52;            // Shift: 52% da velocidade, sem som de passo
/* DEGRAU do corpo. Estava declarado DENTRO do `_updatePlayer` e o mantle precisa do mesmo
   número — duplicar seria o instrumento discordando de si (é 0,55 que separa "degrau" de
   "beirada", e os dois lados dessa fronteira têm que ler a MESMA constante). */
const STEP_H = 0.55;
/* MANTLING — subir em beirada com as mãos. Procedência de cada número e o caso do canal
   do Córrego: cabeçalho de tools/eval/mantle-check.mjs. Kill-switch: `?mantle=0`. */
const MANTLE_H = 1.95;
const MANTLE_D0 = 0.58;
const MANTLE_ALC = 1.50;
const MANTLE_APOIO = 0.50;
const MANTLE_T_MIN = 0.30;
const MANTLE_T_MAX = 0.44;
const MANTLE_SCAN = 0.05;   // não pula apoios estreitos entre duas amostras de colisão
/* Grade menor que o corpo impede frestas; 0,75 m aliasava rampas e o pontão amazônico. */
const MANTLE_GRID = 0.50;
const MANTLE_SCAN_DT = 0.05;
const MANTLE_COLLIDER_GRID = 4;
const EMPTY_COLLIDERS = Object.freeze([]);

export const comMovimento = (Base, { MOVE2, MANTLE }) => class extends Base {
  /* COLISOR COM ROTAÇÃO (`ry`) — BUG-21, segunda e definitiva rodada.
     O defeito do dono: "o box do ônibus não deixa você andar perto e é como se fosse um
     quadrado, mas o ônibus está em diagonal". O motor só tinha AABB, então TODO prop girado
     bloqueava pelo retângulo circunscrito. A rodada anterior picou o ônibus em 18 AABBs e
     baixou a parede fantasma de 2,33 m para 0,68 m — meio passo, e ele continuou sentindo.
     Agora o teste roda no ESPAÇO LOCAL do prop e o erro é ZERO por construção.

     CUSTO: `_collide` roda para jogador e bots todo frame. Por isso o caminho girado é um
     RAMO, não o caso geral: colisor sem `ry` (a esmagadora maioria) continua fazendo
     exatamente as 6 comparações de antes. O `minX..maxZ` de um colisor girado continua
     preenchido com a AABB CONSERVADORA do mundo — ela é a rejeição barata aqui e mantém
     válido todo consumidor que só sabe ler AABB (`_freeSpot`, `blocked()` dos mapas que
     ainda não olham `ry`, `map-check`, `pickup-check`). Só quem passa pela rejeição paga
     o seno/cosseno, e os senos vêm precomputados do mapa. Medido no botsim (determinístico,
     60 s × 6 mapas): ver o commit desta correção. */
  _collide(pos, r, colliders = this.world.colliders) {
    // Grade só filtra quem não pode encostar; empurrão que sair da folga refaz a varredura linear.
    const grade = colliders.length > 32 && !this.__mutColideLinear ? gradeColisores(colliders) : null;
    if (!grade || !this._collideGrade(pos, r, colliders, grade)) for (const c of colliders) {
      const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - nx, dz = pos.z - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r && pos.y + 1.5 > c.minY && pos.y + 0.3 < c.maxY) {
        if (c.ry) { this._collideRot(pos, r, c); continue; }
        if (d2 < 1e-8) { pos.x += r; continue; }
        const d = Math.sqrt(d2), push = (r - d) / d;
        pos.x += dx * push; pos.z += dz * push;
      }
    }
    const B = this.world.bounds;
    pos.x = Math.max(B.minX + r, Math.min(B.maxX - r, pos.x));
    pos.z = Math.max(B.minZ + r, Math.min(B.maxZ - r, pos.z));
  }
  _collideGrade(pos, r, colliders, grade) {
    const x0 = pos.x, z0 = pos.z;
    if (!Number.isFinite(x0) || !Number.isFinite(z0)) return false;
    const n = candidatosColisao(grade, x0, z0, r + COLIDE_FOLGA), ids = grade.ids, lim2 = COLIDE_FOLGA * COLIDE_FOLGA / 4;
    for (let k = 0; k < n; k++) {
      const c = colliders[ids[k]];
      const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - nx, dz = pos.z - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r && pos.y + 1.5 > c.minY && pos.y + 0.3 < c.maxY) {
        if (c.ry) this._collideRot(pos, r, c);
        else if (d2 < 1e-8) pos.x += r;
        else { const d = Math.sqrt(d2), push = (r - d) / d; pos.x += dx * push; pos.z += dz * push; }
        if ((pos.x - x0) ** 2 + (pos.z - z0) ** 2 > lim2) { pos.x = x0; pos.z = z0; return false; }
      }
    }
    return true;
  }
  /* Empurra `pos` para fora de um colisor GIRADO. Mesma matemática do caso AABB, só que em
     (lx, lz) — o eixo do prop. A convenção de mundo↔local é a do three (`rotation.y`):
       mundo = (lx·cos + lz·sin ,  −lx·sin + lz·cos)
       local = (wx·cos − wz·sin ,   wx·sin + wz·cos)
     e é a mesma que o occluder do prop usa, o que é justamente o ponto: colisão e bala
     passam a concordar sobre onde a lataria está. */
  _collideRot(pos, r, c) {
    const cs = c.cos, sn = c.sin;
    const wx = pos.x - c.cx, wz = pos.z - c.cz;
    const lx = wx * cs - wz * sn, lz = wx * sn + wz * cs;
    const qx = Math.max(-c.hx, Math.min(lx, c.hx)), qz = Math.max(-c.hz, Math.min(lz, c.hz));
    let ex = lx - qx, ez = lz - qz;
    const e2 = ex * ex + ez * ez;
    if (e2 >= r * r) return;                       // dentro da AABB, FORA da caixa real: livre
    if (e2 < 1e-8) {                               // dentro do prop: sai pela face local mais perto
      const dl = lx + c.hx, dr = c.hx - lx, db = lz + c.hz, df = c.hz - lz;
      const m = Math.min(dl, dr, db, df);
      if (m === dl) { ex = -(dl + r); ez = 0; } else if (m === dr) { ex = dr + r; ez = 0; }
      else if (m === db) { ex = 0; ez = -(db + r); } else { ex = 0; ez = df + r; }
    } else {
      const e = Math.sqrt(e2), push = (r - e) / e;
      ex *= push; ez *= push;
    }
    pos.x += ex * cs + ez * sn;
    pos.z += -ex * sn + ez * cs;
  }
  /* MAPA DE ALCANCE A PÉ — trava anti-exploit: o pouso do mantle só vale sobre chão que a
     caminhada já alcança. Medições e custos: cabeçalho de tools/eval/mantle-check.mjs. */
  _mantleAlcance() {
    if (this._mAlc) return this._mAlc;
    const W = this.world, B = W.bounds, G = MANTLE_GRID;
    const CG = MANTLE_COLLIDER_GRID;
    const cnx = Math.max(1, Math.ceil((B.maxX - B.minX) / CG));
    const cnz = Math.max(1, Math.ceil((B.maxZ - B.minZ) / CG));
    const col = new Map();
    for (const c of W.colliders) {
      const i0 = Math.max(0, Math.floor((c.minX - 0.38 - B.minX) / CG));
      const i1 = Math.min(cnx - 1, Math.floor((c.maxX + 0.38 - B.minX) / CG));
      const k0 = Math.max(0, Math.floor((c.minZ - 0.38 - B.minZ) / CG));
      const k1 = Math.min(cnz - 1, Math.floor((c.maxZ + 0.38 - B.minZ) / CG));
      for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
        const key = i * cnz + k;
        const bucket = col.get(key);
        if (bucket) bucket.push(c); else col.set(key, [c]);
      }
    }
    const perto = (x, z) => {
      const i = Math.floor((x - B.minX) / CG), k = Math.floor((z - B.minZ) / CG);
      if (i < 0 || i >= cnx || k < 0 || k >= cnz) return EMPTY_COLLIDERS;
      return col.get(i * cnz + k) || EMPTY_COLLIDERS;
    };
    const nx = Math.max(1, Math.floor((B.maxX - B.minX) / G));
    const nz = Math.max(1, Math.floor((B.maxZ - B.minZ) / G));
    const alt = new Float32Array(nx * nz).fill(NaN);
    const p = new THREE.Vector3();
    /* PONTO REPRESENTATIVO, não o centro: num degrau o centro da célula pode cair no único
       ponto ruim e a escada inteira aparecer interrompida (caso medido no fy_lajes). */
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const cx = B.minX + (i + 0.5) * G, cz = B.minZ + (k + 0.5) * G;
      for (const [ox, oz] of [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) {
        const x = cx + ox, z = cz + oz, y = W.groundHeightAt(x, z, 1e3);
        p.set(x, y, z); this._collide(p, 0.38, perto(x, z));
        if (Math.abs(p.x - x) < 1e-3 && Math.abs(p.z - z) < 1e-3) { alt[i * nz + k] = y; break; }
      }
    }
    const vis = new Uint8Array(nx * nz), fila = [];
    for (const lista of Object.values(W.spawns || {})) for (const s of (lista || [])) {
      const i = Math.round((s.x - B.minX) / G - 0.5), k = Math.round((s.z - B.minZ) / G - 0.5);
      if (i < 0 || i >= nx || k < 0 || k >= nz) continue;
      const c = i * nz + k;
      if (!Number.isNaN(alt[c]) && !vis[c]) { vis[c] = 1; fila.push(c); }
    }
    for (let h = 0; h < fila.length; h++) {
      const c = fila[h], i = (c / nz) | 0, k = c % nz;
      for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = i + di, l = k + dk;
        if (j < 0 || j >= nx || l < 0 || l >= nz) continue;
        const d = j * nz + l;
        if (vis[d] || Number.isNaN(alt[d])) continue;
        /* MESMA regra do corpo (subir só até STEP_H), conferida ao LONGO do trecho:
           comparar só as pontas aliasa escada — no fy_lajes um degrau entre centros reprovava a laje. */
        const ax0 = B.minX + (i + 0.5) * G, az0 = B.minZ + (k + 0.5) * G;
        let y = alt[c], ok = true;
        for (let s = 1; s <= 3; s++) {
          const sx = ax0 + di * G * (s / 3), sz = az0 + dk * G * (s / 3);
          const sy = W.groundHeightAt(sx, sz, y + STEP_H);
          if (sy - y > STEP_H) { ok = false; break; }
          y = sy;
        }
        if (ok) { vis[d] = 1; fila.push(d); }
      }
    }
    this._mAlc = { nx, nz, G, minX: B.minX, minZ: B.minZ, alt, vis, CG, cnx, cnz, col };
    return this._mAlc;
  }
  _mantleColliders(x, z) {
    const M = this._mAlc || this._mantleAlcance();
    const i = Math.floor((x - M.minX) / M.CG);
    const k = Math.floor((z - M.minZ) / M.CG);
    if (i < 0 || i >= M.cnx || k < 0 || k >= M.cnz) return EMPTY_COLLIDERS;
    return M.col.get(i * M.cnz + k) || EMPTY_COLLIDERS;
  }
  /* O ponto (x, z) na cota `y` é chão que a caminhada já alcança? Olha a vizinhança de uma
     célula porque a grade é grossa de propósito; a cota tem que BATER (dentro do degrau),
     senão um beco alcançável a 1 m de distância aprovaria a laje que está 3,5 m acima. */
  _mantleAlcancavel(x, z, y) {
    /* A malha abaixo só vê o piso de cima; mapa com base sob laje diz ele mesmo o que é chão. */
    if (this.world.mantleEm) return this.world.mantleEm(x, z, y);
    const M = this._mantleAlcance();
    const i0 = Math.round((x - M.minX) / M.G - 0.5), k0 = Math.round((z - M.minZ) / M.G - 0.5);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let k = k0 - 1; k <= k0 + 1; k++) {
      if (i < 0 || i >= M.nx || k < 0 || k >= M.nz) continue;
      const c = i * M.nz + k;
      if (M.vis[c] && Math.abs(M.alt[c] - y) <= STEP_H) return true;
    }
    return false;
  }
  /* ALVO DE MANTLE: devolve o ponto de pouso `{x, y, z}` ou null. ÚNICA autoridade da
     decisão — tools/eval/mantle-check.mjs chama este método em vez de reimplementar a regra. */
  _mantleTarget(pos, dx, dz) {
    if (!MANTLE) return null;
    const W = this.world;
    if (!W || typeof W.groundHeightAt !== 'function') return null;   // degradação segura
    const n = Math.hypot(dx, dz);
    if (!(n > 1e-4)) return null;
    dx /= n; dz /= n;
    const chao = W.groundHeightAt(pos.x, pos.z, pos.y);
    const teto = chao + MANTLE_H;
    const p = this._mantleProbe || (this._mantleProbe = new THREE.Vector3());
    for (let d = MANTLE_D0; d <= MANTLE_ALC + 1e-6; d += MANTLE_SCAN) {
      const px = pos.x + dx * d, pz = pos.z + dz * d;
      const py = W.groundHeightAt(px, pz, teto + 0.5);   // Y do teto: resolve mapa multinível
      p.set(px, py, pz); this._collide(p, 0.38, this._mantleColliders(px, pz));
      if (Math.abs(p.x - px) > 1e-3 || Math.abs(p.z - pz) > 1e-3) continue;
      if (py <= chao + STEP_H) continue;   // ainda é o mesmo chão; a beirada pode estar mais adiante
      if (py > teto) return null;
      // APOIO: a superfície tem que continuar plana MANTLE_APOIO adiante, senão o corpo
      // não cabe em cima e o mantle entrega o jogador a uma queda.
      const ax = px + dx * MANTLE_APOIO, az = pz + dz * MANTLE_APOIO;
      const ay = W.groundHeightAt(ax, az, py + 0.5);
      if (Math.abs(ay - py) > STEP_H) return null;
      p.set(ax, ay, az); this._collide(p, 0.38, this._mantleColliders(ax, az));
      if (Math.abs(p.x - ax) > 1e-3 || Math.abs(p.z - az) > 1e-3) return null;
      if (!this._mantleAlcancavel(ax, az, ay)) return null;   // território novo: ver _mantleAlcance
      return { x: ax, y: ay, z: az };
    }
    return null;
  }

  /* A decisão fica em `_mantleTarget`; esta trajetória determinística é compartilhada por
     predição e servidor e sobe antes de cruzar a parede. */
  _beginMantle(p, target) {
    const rise = target.y - p.pos.y;
    p.mantle = {
      x0: p.pos.x, y0: p.pos.y, z0: p.pos.z,
      x1: target.x, y1: target.y, z1: target.z,
      t: 0,
      dur: Math.max(MANTLE_T_MIN, Math.min(MANTLE_T_MAX, 0.24 + rise * 0.10)),
    };
    p.mantleF = 0;
    p.vel.set(0, 0, 0);
    p.grounded = false;
    p.jumpBufferedUntil = 0;
    p.coyoteUntil = 0;
    this.sfx.jump();
  }

  _stepMantle(p, dt) {
    const m = p.mantle;
    if (!m) return false;
    m.t = Math.min(m.dur, m.t + dt);
    const f = m.t / m.dur;
    const smooth = (v) => v * v * (3 - 2 * v);
    const up = smooth(Math.min(1, f / 0.68));
    const across = smooth(Math.max(0, (f - 0.18) / 0.82));
    p.pos.x = m.x0 + (m.x1 - m.x0) * across;
    p.pos.z = m.z0 + (m.z1 - m.z0) * across;
    p.pos.y = m.y0 + (m.y1 - m.y0) * up + Math.sin(f * Math.PI) * 0.04;
    p.vel.set(0, 0, 0);
    p.grounded = false;
    p.mantleF = f;
    if (f < 1) return true;
    p.pos.set(m.x1, m.y1, m.z1);
    p.grounded = true;
    p.mantle = null;
    p.mantleF = 0;
    p.landDip = Math.max(p.landDip || 0, 0.22);
    this.sfx.land();
    return true;
  }
  /* PONTO ANDÁVEL MAIS PRÓXIMO (usado pelo armário do spawn).
     Empurra (x,z) pra fora de qualquer colisor/limite usando a MESMA física do jogador —
     se o _collide não mexe no ponto, o jogador consegue ficar em pé nele; é essa a
     definição de "andável" aqui, e é a única que importa pra pegar arma.
     Roda só no _resetPositions (25 armas × 2 times = 50 chamadas por round), então iterar
     é barato. `r` um pouco maior que o raio do jogador (0,38) deixa folga pra ele encostar. */
  _freeSpot(x, z, r = 0.5) {
    // ponto DENTRO de um colisor: o _collide sozinho só sabe empurrar +x (dx=dz=0 → push
    // degenerado), o que daria um resultado imprevisível. Saímos antes pela face mais perto.
    for (const c of this.world.colliders) {
      if (x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && 1.5 > c.minY && 0.3 < c.maxY) {
        const dl = x - c.minX, dr = c.maxX - x, db = z - c.minZ, df = c.maxZ - z;
        const m = Math.min(dl, dr, db, df);
        if (m === dl) x = c.minX - r; else if (m === dr) x = c.maxX + r;
        else if (m === db) z = c.minZ - r; else z = c.maxZ + r;
      }
    }
    const p = new THREE.Vector3(x, 0, z);
    for (let i = 0; i < 6; i++) {                 // colisores encostados exigem várias passadas
      const px = p.x, pz = p.z;
      this._collide(p, r);
      if (Math.abs(p.x - px) < 1e-4 && Math.abs(p.z - pz) < 1e-4) break;
    }
    return { x: p.x, z: p.z };
  }
  /* EXISTE CAMINHO RETO ANDÁVEL de (sx,sz) até (tx,tz)? Mesma física do jogador: _collide
     (colisores + bounds) e groundHeightAt pro degrau.
     ATENÇÃO — NÃO É CRITÉRIO DE ALCANCE, e por isso está DESLIGADO por padrão desde 08/2026
     (só roda com `?rackreta=1`, ver RACK_RETA em game.js:~176 e o uso em game.js:~1861).
     A crítica adversarial provou por flood-fill que reta limpa ⊄ alcançável: uma arma que
     exige contornar meio metro de colisor reprova aqui e é perfeitamente alcançável a pé.
     Usado como critério de colocação ele moveu 52 das 202 armas do armário e destruiu a
     fileira (vão de 7,53 m em loja_h B, centro do armário 3,72 m longe do spawn em
     praca_poderes P). A pergunta certa — "existe célula andável alcançada a partir do spawn a
     ≤ 1 m da arma?" — é respondida por flood-fill em tools/eval/pickup-check.mjs, fora do
     jogo. Mantido só pra reproduzir o A/B; não promova a padrão. */
  _retaAndavel(sx, sz, tx, tz, r = 0.42, degrau = 0.30) {
    const gh = (x, z) => (this.world.groundHeightAt ? this.world.groundHeightAt(x, z) : 0);
    const dx = tx - sx, dz = tz - sz, dist = Math.hypot(dx, dz);
    const n = Math.max(2, Math.ceil(dist / 0.25));   // amostra a cada 25 cm: menor que o raio do corpo
    let gPrev = gh(sx, sz);
    const p = new THREE.Vector3();
    for (let i = 1; i <= n; i++) {
      const t = i / n, px = sx + dx * t, pz = sz + dz * t;
      const g = gh(px, pz);
      if (Math.abs(g - gPrev) > degrau) return false;          // degrau alto: não se sobe andando
      gPrev = g;
      p.set(px, g, pz);
      this._collide(p, r);
      if (Math.abs(p.x - px) > 1e-3 || Math.abs(p.z - pz) > 1e-3) return false;   // bateu em algo
    }
    return true;
  }
  /* Quantos metros de chão ANDÁVEL existem a partir do spawn na direção `back`?
     É o que decide se o armário cabe todo atrás do spawn ou se uma fileira tem que ir pra
     frente. Antes esse número era assumido (3,25 m) — e em ferro_velho/loja_h ele é 2,1. */
  _walkDepth(cx, sz, back, max = 5.4) {
    let d = 0;
    for (let t = 0.4; t <= max + 1e-6; t += 0.4) {
      const s = this._freeSpot(cx, sz + back * t, 0.45);
      if (Math.abs(s.x - cx) > 0.05 || Math.abs(s.z - (sz + back * t)) > 0.05) break;
      d = t;
    }
    return d;
  }

  /* Física do corpo do jogador. O servidor aplica ESTA função ao slot remoto — duas
     implementações divergiriam e o jogo viveria em rubber-band. Ver docs/MULTIPLAYER.md. */
  _moveEntity(p, inp, dt) {
    let landImpact = 0;
    // Crouch (CTRL/C) vale NO AR também, e a transição é assimétrica como no CS2.
    // Números e motivo: docs/MULTIPLAYER.md.
    const wantCrouch = !!inp.crouch;
    p.crouchF = Math.max(0, Math.min(1, p.crouchF + (wantCrouch ? dt * 7 : -dt * (MOVE2 ? 4.2 : 7))));
    const walking = MOVE2 && !!inp.shift;   // Shift = ANDAR (silencioso)
    const sprint = !MOVE2 && !!inp.shift && p.crouchF < 0.3;
    if (p.mantle) {
      p._spaceHeld = !!inp.jump;
      this._stepMantle(p, dt);
      this.sfx._quiet = true;
      return { sp: 0, walking, sprint: false, mantling: true, landImpact };
    }
    const slowMul = this.world.slowAt && this.world.slowAt(p.pos.x, p.pos.z) ? 0.45 : 1;  // água/lago
    // velocidade base × ARMA (MOVE_MUL) × andar × ADS × agachado × água
    const wpnMul = MOVE2 ? (MOVE_MUL[p.weapon] !== undefined ? MOVE_MUL[p.weapon] : 0.9) : 1;
    /* Crouch freia NO AR também (relato 01/10): o carve-out antigo devolvia corrida cheia a
       um corpo agachado no ar — pulo agachado agora anda igual/menos que em pé. Gancho __mutCrouchAr da régua pulo-tiro-recarga B. */
    const crouchNoAr = this.__mutCrouchAr ? (p.grounded ? 1 : 0) : 1;
    const maxSp = MOVE2
      ? PLAYER_SPEED * wpnMul * (walking ? WALK_MUL : 1) * (p.scoped ? 0.55 : 1) * (1 - 0.48 * p.crouchF * crouchNoAr) * slowMul
      : (sprint && slowMul === 1 ? 6.6 : 4.7) * (p.scoped ? 0.5 : 1) * (1 - 0.5 * p.crouchF) * slowMul;
    this._maxSp = maxSp;   // lido em `running` (outra função depois do merge com a main)
    let ix = inp.ax, iz = inp.az;
    const il = Math.hypot(ix, iz) || 1; ix /= il; iz /= il;
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
    // camera: forward = (-sin, -cos), right = (cos, -sin)  →  wish = right*ix + forward*(-iz)
    const wx = ix * cos + iz * sin, wz = -ix * sin + iz * cos;
    // 48 m/s² chega a 90% em 0,167 s; ar mantém 25% de autoridade. `__mutAccel`
    // alimenta as réguas movimento-golden e movimento-fluidez.
    const accel = (p.grounded ? 48 : 12) + (this.__mutAccel || 0);
    const spBefore = Math.hypot(p.vel.x, p.vel.z);
    p.vel.x += wx * accel * dt; p.vel.z += wz * accel * dt;
    if (!p.grounded) {
      const spAir = Math.hypot(p.vel.x, p.vel.z);
      const cap = Math.max(spBefore, MOVE2 ? PLAYER_SPEED * wpnMul : 4.7);
      if (spAir > cap) { p.vel.x *= cap / spAir; p.vel.z *= cap / spAir; }
    }
    if (p.grounded) {
      // friction applied ALWAYS (smooth controlled stop), stronger with no input
      const f = Math.max(0, 1 - (ix || iz ? 7 : 11) * dt);
      p.vel.x *= f; p.vel.z *= f;
      // COUNTER-STRAFE (CS): apertar a direção OPOSTA à do movimento mata a inércia em
      // ~110ms, em vez dos ~330ms do atrito sozinho. É o que permite parar-atirar-andar sem
      // esperar a "derrapada" — sem isto o duelo em movimento é loteria e o jogador não tem
      // como se estabilizar de propósito. Só a componente CONTRÁRIA é freada (a lateral
      // continua fluida, senão o strafe fica travado).
      if (MOVE2 && (ix || iz)) {
        const dot = p.vel.x * wx + p.vel.z * wz;
        if (dot < 0) {
          const kill = Math.min(1, 15 * dt);
          p.vel.x -= wx * dot * kill; p.vel.z -= wz * dot * kill;
        }
      }
    }
    const sp = Math.hypot(p.vel.x, p.vel.z);
    if (sp > maxSp) { p.vel.x *= maxSp / sp; p.vel.z *= maxSp / sp; }
    // Shift silencioso: gate global do sfx.step (instalado no constructor) + ninguém escuta.
    this.sfx._quiet = MOVE2 && walking && sp < PLAYER_SPEED * wpnMul * (WALK_MUL + 0.06);
    // jump: coyote time (90ms) + jump buffer (130ms). Segurar Espaço mantém a intenção
    // de mantle durante o arco: o jogador pode pular cedo e agarrar a beirada ao alcançá-la.
    p.coyoteUntil = p.grounded ? this.time + 0.09 : (p.coyoteUntil || 0);
    if (inp.jump && !p._spaceHeld) p.jumpBufferedUntil = this.time + 0.13;
    p._spaceHeld = !!inp.jump;
    const aceitaMovimento = this._acceptInput();
    if (!inp.jump) p._mantleScanAt = 0;
    const podeEscanear = aceitaMovimento && inp.jump && (ix || iz) && p.crouchF < 0.7
      && this.time >= (p._mantleScanAt || 0);
    const target = podeEscanear ? this._mantleTarget(p.pos, wx, wz) : null;
    if (podeEscanear) p._mantleScanAt = this.time + MANTLE_SCAN_DT;
    if (target) this._beginMantle(p, target);
    else if ((p.jumpBufferedUntil || 0) > this.time && this.time < (p.coyoteUntil || 0) && aceitaMovimento) {
      /* 5.0 -> 5.6 (relato do dono, 31/10: "seria bom o personagem poder pular mais e
         subir nas estruturas"): ápice ~0.61 -> ~0.76 m com a gravidade 20.6; mapa que
         declara jumpImpulse próprio (lajes 5.85) continua mandando. */
      p.vel.y = this.world.jumpImpulse ?? 5.6;
      p.grounded = false;
      p.jumpBufferedUntil = 0;
      p.coyoteUntil = 0;
      this.sfx.jump();
    }
    if (p.mantle) {
      this._stepMantle(p, dt);
      this.sfx._quiet = true;
      return { sp: 0, walking, sprint: false, mantling: true, landImpact };
    }
    const followStepDown = this.world.snapDownSteps === true && p.grounded && p.vel.y <= 0;
    p.vel.y -= 20.6 * dt;   // gravidade exagerada do CoD — arco de pulo "snappy", não flutuante
    // integrate with step-limit so platform fronts block
    /* CHÃO MULTINÍVEL: o 3º argumento é o Y de quem pergunta. Onde há mais de uma
       superfície no mesmo (x,z) — hoje o vão embaixo das escadas da Havan — o mapa devolve
       a camada que ESTE corpo alcança de um passo, em vez do topo sempre. Mapa que não
       implementa camadas ignora o argumento e nada muda. Ver map_havan.js/groundHeightAt. */
    const oldG = this.world.groundHeightAt(p.pos.x, p.pos.z, p.pos.y);
    // STEP-UP CONFIÁVEL: degrau até STEP_H sobe no MESMO frame, sem perder velocidade (antes
    // o corpo só era realinhado no snap de gravidade do frame seguinte — subir meio-fio/degrau
    // "engasgava"). Acima disso é parede: além de bloquear, ZERA a velocidade daquele eixo,
    // senão o jogador segue acelerando contra o degrau e a arma treme parada no obstáculo.
    /* STEP_H mora no topo do módulo desde o mantle: é a MESMA fronteira degrau/beirada. */
    const tryAxis = (dx, dz, ax) => {
      const nx = p.pos.x + dx, nz = p.pos.z + dz;
      const g = this.world.groundHeightAt(nx, nz, p.pos.y);
      const rise = g - oldG;
      if (rise > STEP_H && p.pos.y < g - 0.2) { if (MOVE2) { if (ax) p.vel.z = 0; else p.vel.x = 0; } return; } // wall-like step
      p.pos.x = nx; p.pos.z = nz;
      if (MOVE2 && p.grounded && rise > 0.02 && rise <= STEP_H && p.pos.y < g) { p.pos.y = g; if (p.vel.y < 0) p.vel.y = 0; }
    };
    const px0 = p.pos.x, pz0 = p.pos.z;
    tryAxis(p.vel.x * dt, 0, 0); tryAxis(0, p.vel.z * dt, 1);
    this._collide(p.pos, 0.38);
    // Gait usa deslocamento XZ após colisão, limitado a maxSp; reconciliação fica fora.
    // Contratos e controles: docs/visual-consistency/MOVIMENTO-1P.md.
    const effectiveSp = Math.min(maxSp, dt > 0 ? Math.hypot(p.pos.x - px0, p.pos.z - pz0) / dt : 0);
    const teto=this.world.ceilingHeightAt?.(p.pos.x,p.pos.z,p.pos.y,alturaCabeca(p.crouchF))??Infinity;
    p.pos.y += p.vel.y * dt;
    if(p.pos.y>teto){p.pos.y=teto;p.vel.y=Math.min(0,p.vel.y);}
    const referenciaPiso = this.world.crossingFloor ? p.pos.y - Math.min(0,p.vel.y * dt) : p.pos.y;
    const g2 = this.world.groundHeightAt(p.pos.x, p.pos.z, referenciaPiso);
    // Opt-in para escadaria íngreme: acompanha um passo descendente sem lançar o corpo
    // no ar. Pulo já desarmou grounded; quedas maiores que STEP_H continuam livres.
    if (followStepDown && oldG >= g2 && oldG - g2 <= STEP_H && p.pos.y > g2 && p.pos.y - g2 <= STEP_H) {
      p.pos.y = g2; p.vel.y = 0; p.grounded = true;
    }
    if (p.pos.y <= g2) {
      if (!p.grounded && p.vel.y < -4) {
        landImpact = Math.min(1, Math.max(0, (-p.vel.y - 4) / 10));
        this.sfx.land(landImpact);
        p.landDip = Math.min(1, -p.vel.y / 14);
      }
      p.pos.y = g2; p.vel.y = 0; p.grounded = true;
    } else if (p.pos.y > g2 + 0.05) p.grounded = false;
    return { sp: effectiveSp, walking, sprint, landImpact };
  }

  _losClear(from, to) {
    const dir = this._losDir.subVectors(to, from), dist = dir.length();
    if (dist < 0.5) return true;
    this.ray.set(from, dir.normalize()); this.ray.far = dist - 0.3;
    if (this.world.rayOccluded ? this.world.rayOccluded(this.ray) : this._raioBloqueado(this.ray)) return false;
    // fumaça bloqueia a visão dos bots: se o segmento cruza uma nuvem opaca, sem linha de visão.
    for (const s of this._smokes) {
      if (!s._opaque) continue;
      const ab = this._losAb.subVectors(to, from);
      const t = Math.max(0, Math.min(1, this._losTmp.subVectors(s.center, from).dot(ab) / (ab.lengthSq() || 1)));
      if (this._losTmp.copy(from).addScaledVector(ab, t).distanceToSquared(s.center) <= s.radius * s.radius) return false;
    }
    return true;
  }
  // Basta um acerto: para no primeiro occluder em vez de juntar e ordenar todos.
  _raioBloqueado(ray) {
    // `__mutLosTodos`: gancho da régua bots-perf (mesmo precedente do __mutBotYaw) — volta a juntar todos.
    if (this.__mutLosTodos) return ray.intersectObjects(this.world.occluders, false).length > 0;
    const hits = this._losHits;
    for (const o of this.world.occluders) {
      hits.length = 0; ray.intersectObject(o, false, hits);
      if (hits.length) { hits.length = 0; return true; }
    }
    return false;
  }
};
