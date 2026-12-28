/* Arco vermelho na borda da tela que aponta para quem atirou, com um tique panorâmico. Não conhece o Game.
   Um arco por atacante, até quatro: um elemento só fazia dois inimigos se sobrescreverem. ?dmgdir=0 volta ao antigo. */
const MAX_ARCOS = 4;
const DURA_MS = 1500;   // a régua pede ≥ 1,2 s: com 0,7 s sumia antes de o jogador virar

// A cunha fica no topo de um nó centrado que gira: `rotate` sozinho cobre os 360°.
const CSS_GIRO = 'position:absolute;left:50%;top:50%;width:0;height:0;'
  + 'transition:opacity .16s linear,transform .18s cubic-bezier(.2,.9,.3,1);will-change:transform,opacity';
const CSS_CUNHA = 'position:absolute;left:50%;top:0;transform:translate(-50%,0);width:190px;height:34px;'
  + 'background:radial-gradient(120% 150% at 50% 130%, rgba(255,72,58,.95) 0%, rgba(255,72,58,.72) 42%, rgba(255,72,58,0) 72%);'
  + 'clip-path:polygon(50% 0%, 88% 16%, 100% 62%, 74% 100%, 26% 100%, 0% 62%, 12% 16%);'
  + 'filter:drop-shadow(0 0 4px rgba(0,0,0,.95)) drop-shadow(0 0 10px rgba(255,40,30,.5))';

/* 0 = de frente. Vítima menos atacante (BUG-52): a câmera olha para (-sin, -cos), e a
   ordem inversa soma π, desenhando nas costas o tiro que veio de frente. */
const anguloDoTiro = (atacante, vitima) => Math.atan2(vitima.pos.x - atacante.pos.x, vitima.pos.z - atacante.pos.z) - vitima.yaw;

export class ArcoDeDano {
  constructor({ hud, dmgDir }, sfx) {
    this.hud = hud;
    this.antigo = dmgDir;
    this.sfx = sfx;
    this.arcos = [];
    this.soAntigo = new URLSearchParams(globalThis.location?.search || '').get('dmgdir') === '0';
  }

  mostra(atacante, vitima, dano) {
    const angulo = anguloDoTiro(atacante, vitima);
    if (this.soAntigo) { this._mostraAntigo(angulo); return; }
    const arco = this._arcoDe(atacante.name || 'x');
    const raio = Math.min(innerWidth, innerHeight) * 0.42;   // encosta na borda em 16:9 e em 3:2
    // Sinal trocado: o CSS gira no sentido horário e o yaw do mundo, no anti-horário.
    arco.el.style.transform = `rotate(${(-angulo).toFixed(3)}rad) translateY(${(-raio).toFixed(0)}px)`;
    const escala = Math.max(0.55, Math.min(1.35, 0.55 + dano / 45));
    arco.cunha.style.transform = `translate(-50%,0) scale(${escala.toFixed(2)})`;
    arco.el.style.opacity = Math.min(1, 0.72 + dano / 90).toFixed(2);
    clearTimeout(arco.t);
    arco.t = setTimeout(() => { arco.el.style.opacity = 0; }, DURA_MS);
    this._tique(angulo);
  }

  _mostraAntigo(angulo) {
    const el = this.antigo;
    if (!el) return;
    el.style.transform = `rotate(${angulo.toFixed(3)}rad)`;
    el.style.opacity = 0.95;
    clearTimeout(this._antigoT);
    this._antigoT = setTimeout(() => { el.style.opacity = 0; }, 700);
  }

  _palcoDosArcos() {
    if (this._palco) return this._palco;
    const casa = this.hud || document.body;
    // O #hud sobrevive à partida: sem isto cada revanche deixava os arcos da anterior no ar.
    for (const velho of Array.from(casa.querySelectorAll?.('#dmg-arcs') || [])) velho.remove();
    const palco = document.createElement('div');
    palco.id = 'dmg-arcs';
    palco.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:9;overflow:hidden';
    casa.appendChild(palco);
    if (this.antigo) this.antigo.style.display = 'none';
    return (this._palco = palco);
  }

  _arcoDe(chave) {
    const palco = this._palcoDosArcos();
    const pronto = this.arcos.find((a) => a.chave === chave);
    if (pronto) return pronto;
    if (this.arcos.length >= MAX_ARCOS) this.arcos.shift().el.remove();
    const el = document.createElement('div'), cunha = document.createElement('div');
    el.style.cssText = CSS_GIRO;
    cunha.style.cssText = CSS_CUNHA;
    el.appendChild(cunha);
    palco.appendChild(el);
    const arco = { chave, el, cunha };
    this.arcos.push(arco);
    return arco;
  }

  // O som de dano é mono e central; este tique grave diz de que lado veio. Sinal trocado como no arco.
  _tique(angulo) {
    try {
      const R = this.sfx.ctx;
      if (!R || !R.createStereoPanner) return;
      const t0 = R.currentTime;
      const o = R.createOscillator(), gn = R.createGain(), pz = R.createStereoPanner();
      o.type = 'sine'; o.frequency.setValueAtTime(340, t0); o.frequency.exponentialRampToValueAtTime(110, t0 + 0.16);
      gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(0.20, t0 + 0.012);
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
      pz.pan.value = Math.max(-0.9, Math.min(0.9, Math.sin(-angulo) * 0.95));
      o.connect(gn); gn.connect(pz); pz.connect(this.sfx.duckBus || this.sfx.master || R.destination);
      o.start(t0); o.stop(t0 + 0.22);
    } catch {}
  }
}
