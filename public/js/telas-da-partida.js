/* As telas que cobrem a partida: aviso da rodada, painel de quem matou, flash e as texturas de fumaça e de zona. */
import * as THREE from 'three';
import { escapeClanName } from './clan-label.js';
import { brancoEm, retidaEm } from './flashbang.js';
import { skyRadiance } from './bloom.js';

const NODE_RUNTIME = typeof process !== 'undefined' && Boolean(process.versions?.node);
const QS = new URLSearchParams(location.search);

export class TelasDaPartida {
  _banner(title, sub) {
    const b = this.el.banner;
    this.el.bannerTitle.textContent = title;
    this.el.bannerSub.textContent = sub;
    b.classList.remove('hidden', 'show');
    void b.offsetWidth;   // reinicia a animação de entrada (slide/scale + letter-spacing settle)
    b.classList.add('show');
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => b.classList.remove('show'), 2600);
    clearTimeout(this._bannerT2);
    this._bannerT2 = setTimeout(() => b.classList.add('hidden'), 3000);   // espera o fade-out
  }
  _deathFeedback(dt) {
    const h = this._lastHit;
    // só o dano que REALMENTE matou: registro velho (>6s) é de outra vida/outro contexto —
    // apontar a câmera pra um sujeito que não te matou seria pior que não apontar nada.
    if (!h || this.time - h.at > 6 || QS.get('killcam') === '0') return;
    if (!this._deathPanel && this.el.respawn) {
      /* BUG DO DONO ("tem 2 me eliminando, está confuso" — print /root/iss/16.59.51.jpg, com
         TRÊS blocos 'MORTO POR' empilhados, de três assassinos diferentes).
         Causa: `#respawn-overlay` é um nó do DOM que vive no index.astro e SOBREVIVE à
         partida; `this._deathPanel` é um campo da INSTÂNCIA de Game. Toda revanche/nova
         partida cria um Game novo, que não encontra o seu próprio painel (campo zerado),
         cria mais um <div class="death-info"> e o pendura no MESMO overlay. Os painéis das
         partidas anteriores ficam lá, congelados no último "MORTO POR" delas — e o jogador
         lê três assassinos para uma morte só. Não era dano duplicado nem evento duplo: era
         lixo de DOM entre partidas. A varredura abaixo remove qualquer painel órfão antes
         de criar o desta partida. */
      for (const old of Array.from(this.el.respawn.querySelectorAll?.('.death-info') || [])) old.remove();
      const d = document.createElement('div');
      d.className = 'death-info';
      d.style.cssText = 'margin-top:10px;font:600 13px/1.55 system-ui,sans-serif;letter-spacing:.05em;color:#ffd9a0;text-shadow:0 2px 8px #000;text-align:center;max-width:100%;overflow-wrap:anywhere';
      this.el.respawn.appendChild(d);
      this._deathPanel = d;
    }
    if (this._deathPanel && this._deathShown !== h.at) {
      this._deathShown = h.at;
      const tier = { ruim: 'PERNA DE PAU', medio: 'MEDIANO', bom: 'BOM', muitobom: 'MONSTRO' }[h.tier] || '';
      this._deathPanel.innerHTML =
        `<div style="font-size:15px;color:#fff">MORTO POR <b>${escapeClanName(h.name)}</b>${tier ? ` <span style="opacity:.65;font-size:11px">(${tier})</span>` : ''}</div>` +
        `<div>${h.weap} · ${h.dist.toFixed(0)} m · ${h.head ? 'NA CABEÇA' : h.dmg + ' de dano'}</div>` +
        `<div style="opacity:.75;font-size:11px">veio ${h.quad || (h.behind ? '⚠ PELAS COSTAS' : 'DA SUA FRENTE')} · ${Math.round(h.total)} de dano nesta vida</div>`;
    }
    // killcam: a cabeça do defunto vira pro assassino (2 rad/s) — mostra a linha de tiro que
    // te pegou. Sem corte de câmera: continua a mesma, então nada de FX/pós muda.
    if (h.pos) {
      const c = this.camera, dx = h.pos.x - c.position.x, dz = h.pos.z - c.position.z;
      const dist = Math.hypot(dx, dz) || 1;
      let dy = Math.atan2(-dx, -dz) - c.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      c.rotation.y += dy * Math.min(1, dt * 3.5);
      const wantPitch = Math.atan2((h.pos.y + 1.4) - c.position.y, dist);
      c.rotation.x += (wantPitch - c.rotation.x) * Math.min(1, dt * 3.5);
    }
  }

  /* Jogador cego: tela branca + imagem retida (o último quadro, capturado logo depois do
     render) + som abafado e zumbido. Uma flash nova só substitui a atual se cegar mais. */
  _cegarJogador(c) {
    const resta = this._cegoJ ? this._cegoJ.dur - (this.time - this._cegoJ.t0) : 0;
    if (resta > c.dur) return;
    this._cegoJ = { t0: this.time, dur: c.dur, pico: c.pico, forca: c.forca };
    if (c.forca >= 0.25) this._flashCapturar = true;
    this.sfx.flashSurdo?.(c.dur, c.forca);
  }
  _limparCegueira() {
    this._cegoJ = null; this._flashCapturar = false;
    if (this._flashBranco) this._flashBranco.style.opacity = '0';
    if (this._flashRetida) this._flashRetida.style.opacity = '0';
    this.sfx.flashSurdo?.(0, 0);
  }
  _tickCegueiraJogador() {
    const cj = this._cegoJ;
    if (!cj || NODE_RUNTIME || !this.el?.hud) return;
    const t = this.time - cj.t0;
    if (!this._flashBranco) {
      // o #hud sobrevive à partida: some com overlay órfão de uma partida anterior
      for (const velho of this.el.hud.querySelectorAll('[data-flash-overlay]')) velho.remove();
      const mk = (tag, css) => { const e = document.createElement(tag); e.style.cssText = css; e.setAttribute('aria-hidden', 'true'); e.dataset.flashOverlay = '1'; this.el.hud.prepend(e); return e; };
      // fica no começo do #hud: o branco cobre o mundo, o HUD continua legível por cima (CS)
      this._flashRetida = mk('canvas', 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;filter:grayscale(.6) brightness(1.6) blur(2px)');
      this._flashBranco = mk('div', 'position:absolute;inset:0;pointer-events:none;background:#fff;opacity:0');
    }
    const b = brancoEm(t, cj.dur, cj.pico), r = retidaEm(t, cj.dur, cj.forca);
    this._flashBranco.style.opacity = b.toFixed(3);
    this._flashRetida.style.opacity = r.toFixed(3);
    if (b <= 0 && r <= 0 && t > 0) this._cegoJ = null;
  }
  // Chamado logo depois do render do quadro: o buffer WebGL ainda vale (sem preserveDrawingBuffer).
  _capturarRetida() {
    this._flashCapturar = false;
    const cv = this._flashRetida, src = this.renderer?.domElement;
    if (!cv || !src) return;
    try {
      cv.width = Math.max(1, (src.width / 4) | 0); cv.height = Math.max(1, (src.height / 4) | 0);
      cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
    } catch { /* contexto perdido: fica só o branco */ }
  }
  _telasDescartadas() {
    clearTimeout(this._bannerT); clearTimeout(this._bannerT2);
    this._bannerT = this._bannerT2 = null;
    this._limparCegueira();
    this._flashBranco?.remove(); this._flashRetida?.remove();
  }

  // Zona de captura CTF: disco de terra compactada escura c/ borda irregular + anel pintado
  // GASTO (amarelo sinalização desbotado). Substitui o círculo verde-chapado saturado que
  // dominava o primeiro plano (crítico gauntlet R6). Só visual — raio/lógica intactos.
  _makeCtfZoneTex() {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    let seed = 149; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cx = S / 2, cy = S / 2;
    // terra compactada: blobs escuros sobrepostos (borda irregular, nunca um círculo perfeito)
    for (let i = 0; i < 30; i++) {
      const a = rnd() * Math.PI * 2, r = rnd() * 62;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r, rr = 40 + rnd() * 42;
      const g = x.createRadialGradient(px, py, 2, px, py, rr);
      g.addColorStop(0, 'rgba(66,54,38,0.5)'); g.addColorStop(1, 'rgba(66,54,38,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, rr, 0, 7); x.fill();
    }
    // grãos da terra pisada
    for (let i = 0; i < 700; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 108;
      x.fillStyle = rnd() > 0.5 ? `rgba(40,32,22,${0.1 + rnd() * 0.25})` : `rgba(110,94,66,${0.1 + rnd() * 0.2})`;
      x.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.7, 1.7);
    }
    // anel pintado gasto: arcos tracejados amarelo-sinalização desbotado, com falhas
    x.lineWidth = 7; x.lineCap = 'butt';
    for (let i = 0; i < 14; i++) {
      if (rnd() < 0.2) continue;   // falhas (tinta sumiu)
      const a0 = (i / 14) * Math.PI * 2 + rnd() * 0.12, a1 = a0 + (Math.PI * 2 / 14) * (0.55 + rnd() * 0.3);
      x.strokeStyle = `rgba(226,204,140,${0.35 + rnd() * 0.35})`;
      x.beginPath(); x.arc(cx, cy, 112, a0, a1); x.stroke();
    }
    const t = this._texLocal(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  }

  _makeSmokeTex() {
    const S = 256, M = S / 2, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
    let rng = 4177; const rnd = () => { rng = (rng * 9301 + 49297) % 233280; return rng / 233280; };
    const novelo = (px, py, r, tom, alfa) => {
      const g = x.createRadialGradient(px, py, r * 0.1, px, py, r), v = Math.round(tom * 255);
      g.addColorStop(0, `rgba(${v},${v},${v},${alfa})`); g.addColorStop(0.55, `rgba(${v},${v},${v},${(alfa * 0.7).toFixed(2)})`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 6.29); x.fill();
    };
    // núcleo denso (BUG-186: corpo de fumaça, não véu); a borda é de novelos, não um disco
    const nucleo = x.createRadialGradient(M, M, 4, M, M, M * 0.86);
    nucleo.addColorStop(0, 'rgba(236,236,236,1)'); nucleo.addColorStop(0.78, 'rgba(230,230,230,0.86)'); nucleo.addColorStop(1, 'rgba(226,226,226,0)');
    x.fillStyle = nucleo; x.beginPath(); x.arc(M, M, M, 0, 6.29); x.fill();
    for (let i = 0; i < 18; i++) {
      const a = (i + rnd() * 0.8) / 18 * 6.283, r = M * (0.14 + rnd() * 0.12), d = M * 0.98 - r;
      novelo(M + Math.cos(a) * d, M + Math.sin(a) * d, r, 0.86 + rnd() * 0.14, 0.8);
    }
    // cada novelo: sombra embaixo e luz em cima, com o branco como teto (FOG1)
    for (let i = 0; i < 46; i++) {
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * M * 0.7, r = M * (0.12 + rnd() * 0.16), px = M + Math.cos(a) * d, py = M + Math.sin(a) * d;
      novelo(px, py + r * 0.35, r, 0.7, 0.32); novelo(px, py - r * 0.2, r * 0.9, 1, 0.46);
    }
    const t = this._texLocal(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // radiância do céu MEDIDA por mapa (r3_fog.py): teto de brilho da fumaça, ver _corDaFumaca
  _brilhoDoCeu() { return skyRadiance(this._mapId); }
}
