/* Radar do HUD. Recebe os dados do quadro e desenha: não conhece o Game.
   A planta sai dos colisores do mapa, uma vez só. ?radar=0 tira a planta e ?radar=box põe a caixa antiga. */
const INTERVALO_MOVEL = 0.1;

export class Radar {
  constructor(ctx, movel) {
    this.ctx = ctx;
    this.movel = movel;
  }
  _planta(S, colisores) {
    if (this._plantaPronta !== undefined) return this._plantaPronta;
    const qp = new URLSearchParams(location.search).get('radar');
    const cols = colisores || [];
    if (qp === '0' || !cols.length) return (this._plantaPronta = null);
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const c of cols) {
      if (!isFinite(c.minX) || !isFinite(c.minZ)) continue;
      if (c.minX < minX) minX = c.minX; if (c.maxX > maxX) maxX = c.maxX;
      if (c.minZ < minZ) minZ = c.minZ; if (c.maxZ > maxZ) maxZ = c.maxZ;
    }
    let ex = maxX - minX, ez = maxZ - minZ;
    // sanidade: collider perdido no infinito não pode encolher a arena inteira a 2 px
    if (!(ex > 4) || !(ez > 4) || ex > 400 || ez > 400) { minX = -60; maxX = 60; minZ = -100; maxZ = 100; ex = 120; ez = 200; }
    const R = S / 2 - 3;
    const sc = (2 * R - 10) / Math.max(ex, ez);
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d');
    g.translate(S / 2, S / 2); g.scale(sc, sc); g.translate(-cx, -cz);
    g.lineWidth = Math.max(0.6, 1 / sc);
    if (qp === 'box') {   // fallback declarado: a caixa antiga, pra comparar lado a lado
      g.strokeStyle = 'rgba(120,220,220,0.5)'; g.strokeRect(-26, -46, 52, 92);
    } else {
      // Só estrutura: bloco grande preenchido, médio só no contorno. Prop menor que 1,6 m vira ruído em 150 px.
      for (const c of cols) {
        const w = c.maxX - c.minX, h = c.maxZ - c.minZ;
        if (Math.max(w, h) < 1.6) continue;
        const big = Math.max(w, h) >= 5;
        if (big) { g.fillStyle = 'rgba(120,220,220,0.13)'; g.fillRect(c.minX, c.minZ, w, h); }
        g.strokeStyle = big ? 'rgba(160,240,240,0.55)' : 'rgba(120,220,220,0.28)';
        g.strokeRect(c.minX, c.minZ, w, h);
      }
    }
    return (this._plantaPronta = { img: cv, sc, cx, cz });
  }
  _fundo(S, fp, nomeDoMapa) {
    const canvas = this.ctx.canvas;
    const font = canvas?.dataset?.fonte || "600 10px Rajdhani, sans-serif";
    const cached = this._fundoPronto;
    if (cached && cached.canvas === canvas && cached.nomeDoMapa === nomeDoMapa
      && cached.size === S && cached.foot === fp && cached.font === font) return cached;

    const H = S / 2, R = H - 3;
    const base = document.createElement('canvas'); base.width = base.height = S;
    const g = base.getContext('2d');
    const bg = g.createRadialGradient(H, H, 8, H, H, R);
    bg.addColorStop(0, 'rgba(4,8,10,0.88)');
    bg.addColorStop(1, 'rgba(0,0,0,0.74)');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    if (fp) g.drawImage(fp.img, 0, 0);
    g.strokeStyle = 'rgba(120,220,220,0.12)';
    g.beginPath();
    g.moveTo(H, H - R); g.lineTo(H, H + R);
    g.moveTo(H - R, H); g.lineTo(H + R, H);
    g.stroke();

    const overlay = document.createElement('canvas'); overlay.width = overlay.height = S;
    const o = overlay.getContext('2d');
    o.strokeStyle = 'rgba(236,235,230,0.12)'; o.lineWidth = 1;
    o.strokeRect(0.5, 0.5, S - 1, S - 1);
    o.font = font; o.textAlign = 'left'; o.textBaseline = 'alphabetic';
    o.fillStyle = 'rgba(139,140,146,0.95)';
    if (!this.movel) o.fillText((nomeDoMapa || '').toUpperCase(), 8, S - 7);   // em 76 px o nome vira risco
    return (this._fundoPronto = { canvas, nomeDoMapa, size: S, foot: fp, font, base, overlay });
  }
  desenha({ tempo, nomeDoMapa, colisores, jogador, fov: fovGraus, corpos, bandeiras, corDoTime }) {
    const x = this.ctx;
    if (!x) return;
    if (this.movel) {
      if (this._proximoEm !== undefined && tempo < this._proximoEm) return;
      this._proximoEm = tempo + INTERVALO_MOVEL;
    }
    const S = x.canvas.width || 150, H = S / 2;
    const fp = this._planta(S, colisores);
    const sc = fp ? fp.sc : 1.42, ox = fp ? fp.cx : 0, oz = fp ? fp.cz : 0;
    const statics = this._fundo(S, fp, nomeDoMapa);
    x.clearRect(0, 0, S, S);
    x.drawImage(statics.base, 0, 0);
    x.save();
    x.beginPath(); x.rect(0, 0, S, S); x.clip();
    // cone de visão do jogador (FOV real da câmera, com falloff radial)
    const px = H + (jogador.pos.x - ox) * sc, pz = H + (jogador.pos.z - oz) * sc;
    const fov = (fovGraus || 75) * Math.PI / 180;
    x.save();
    x.translate(px, pz); x.rotate(-jogador.yaw);
    const cone = Math.max(26, Math.min(70, 34 * sc));   // alcance do cone acompanha a escala do mapa
    const grad = x.createRadialGradient(0, 0, 3, 0, 0, cone);
    grad.addColorStop(0, 'rgba(140,230,230,0.30)');
    grad.addColorStop(1, 'rgba(140,230,230,0)');
    x.fillStyle = grad;
    x.beginPath(); x.moveTo(0, 0);
    x.arc(0, 0, cone, -Math.PI / 2 - fov / 2, -Math.PI / 2 + fov / 2);
    x.closePath(); x.fill();
    // seta do jogador: gira com a mira
    x.fillStyle = '#fff';
    x.beginPath(); x.moveTo(0, -5); x.lineTo(4, 4); x.lineTo(-4, 4); x.closePath(); x.fill();
    x.restore();
    // blips saturados com leve glow
    x.shadowBlur = 5;
    for (const c of corpos) {
      if (!c.alive || c.isPlayer) continue;
      const ally = c.team === jogador.team;
      if (!ally && tempo - c.revealedAt > 1.6) continue;
      const col = ally ? corDoTime(c.team) : '#ffb44d';   // inimigo revelado = âmbar (objetivo), aliado = cor do time
      x.fillStyle = col; x.shadowColor = col;
      x.fillRect(H + (c.pos.x - ox) * sc - 2, H + (c.pos.z - oz) * sc - 2, 4, 4);
    }
    x.shadowBlur = 0;
    // CTF: desenhar bandeiras com cor do time que controla
    if (bandeiras) {
      for (const pt of bandeiras) {
        const fx = H + (pt.x - ox) * sc;
        const fy = H + (pt.z - oz) * sc;
        const flagCol = pt.owner ? corDoTime(pt.owner) : '#888888';
        const captureR = (pt.r || 4.5) * sc;
        
        // Círculo da zona de captura (semi-transparente)
        x.strokeStyle = flagCol + '44';
        x.lineWidth = 1.5;
        x.beginPath();
        x.arc(fx, fy, captureR, 0, Math.PI * 2);
        x.stroke();
        
        // Ícone de bandeira (triângulo com haste)
        x.fillStyle = flagCol;
        x.strokeStyle = flagCol;
        x.lineWidth = 2;
        // Haste
        x.beginPath();
        x.moveTo(fx, fy - 6);
        x.lineTo(fx, fy + 4);
        x.stroke();
        // Pano da bandeira
        x.beginPath();
        x.moveTo(fx, fy - 6);
        x.lineTo(fx + 7, fy - 3);
        x.lineTo(fx, fy);
        x.closePath();
        x.fill();
        
        // Se está sendo capturada, adicionar pulso
        if (pt.capTeam) {
          const pulse = 0.5 + 0.5 * Math.sin(tempo * 4);
          x.strokeStyle = corDoTime(pt.capTeam) + Math.floor(pulse * 255).toString(16).padStart(2, '0');
          x.lineWidth = 2;
          x.beginPath();
          x.arc(fx, fy, captureR + 2 + pulse * 3, 0, Math.PI * 2);
          x.stroke();
        }
      }
    }
    x.restore();
    x.drawImage(statics.overlay, 0, 0);
  }
}
