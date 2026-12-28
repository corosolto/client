/* Controles de toque: o desenho dos botões e o gesto de cada dedo. Não conhece o Game: recebe comandos,
   e o Game decide o que cada um faz. Números e porquês: docs/mobile/CONTROLES-TOQUE.md. */
const RAIO = 56, ZONA_MORTA = 0.18;

const arteNade = (tipo) => `<img class="touch-wep-art touch-nade-art" src="/img/granadas/${tipo}.webp" alt="" draggable="false">`;
const ICONE = {
  atira: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/></svg>',
  mira: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg>',
  recarrega: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 3v5h-5"/></svg>',
  agacha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5l6 6 6-6M6 12l6 6 6-6"/></svg>',
  pega: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v10M8 9l4 4 4-4"/><path d="M5 15v4h14v-4"/></svg>',
};

const marcacao = (comFlash) =>
  '<div class="touch-look"></div>' +
  '<div class="touch-joy touch-joy-l"><div class="touch-joy-knob"></div></div>' +
  '<div class="touch-joy touch-joy-r"><div class="touch-joy-knob"></div></div>' +
  '<button class="touch-btn touch-fire" aria-label="Atirar">' + ICONE.atira + '</button>' +
  '<button class="touch-btn touch-ads" aria-label="Mirar">' + ICONE.mira + '</button>' +
  '<button class="touch-btn touch-reload" aria-label="Recarregar">' + ICONE.recarrega + '</button>' +
  '<button class="touch-btn touch-crouch" aria-label="Agachar">' + ICONE.agacha + '</button>' +
  '<button class="touch-btn touch-pause" aria-label="Pausar">II</button>' +
  // PEGAR arma do chão: substitui a tecla E no toque. Só aparece quando há arma no alcance.
  '<button class="touch-pickup hidden" aria-label="Pegar arma">' + ICONE.pega + '<span class="touch-pick-lbl"></span></button>' +
  '<div class="touch-weps">' +
    '<button class="touch-wep" data-wep="primary" aria-label="Arma primária"></button>' +
    '<button class="touch-wep" data-wep="secondary" aria-label="Pistola"></button>' +
    '<button class="touch-wep" data-wep="knife" aria-label="Faca"></button>' +
    '<button class="touch-wep" data-wep="smoke" aria-label="Fumaça">' + arteNade('smoke') + '</button>' +
    '<button class="touch-wep" data-wep="frag" aria-label="Granada">' + arteNade('frag') + '</button>' +
    (comFlash ? '<button class="touch-wep hidden" data-wep="flash" aria-label="Flash">' + arteNade('flash') + '</button>' : '') +
  '</div>';

export class ControlesDeToque {
  constructor() { this.raiz = null; this._solturas = []; }

  /* Cada zona é um elemento próprio, então andar, olhar e atirar funcionam juntos. */
  monta(comandos, { comFlash }) {
    if (this.raiz) return;
    this.raiz = document.createElement('div');
    this.raiz.id = 'touch-ui';
    this.raiz.innerHTML = marcacao(comFlash);
    document.body.appendChild(this.raiz);
    this.comandos = comandos;

    this._camadaDeMira();
    this._alavanca('.touch-joy-l', comandos.anda);
    this._alavanca('.touch-joy-r', comandos.gira);
    this._botao('.touch-fire', { aperta: comandos.atira, solta: comandos.paraDeAtirar, arrasta: comandos.olha });
    this._botao('.touch-reload', { aperta: comandos.recarrega });
    this._botao('.touch-ads', { aperta: comandos.mira, solta: comandos.paraDeMirar });
    this._botao('.touch-crouch', { aperta: comandos.agacha, solta: comandos.levanta });
    this._botao('.touch-pause', { aperta: comandos.pausa, sempre: true });
    this._botao('.touch-pickup', { aperta: comandos.pega });
    for (const b of this.raiz.querySelectorAll('.touch-wep')) {
      b.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (comandos.aceita()) comandos.arma(b.dataset.wep);
      }, { passive: false });
    }
  }

  /* OLHAR: a camada de mira e o gatilho entram pelo mesmo comando `olha`. */
  _camadaDeMira() {
    const el = this.raiz.querySelector('.touch-look');
    let id = null, x = 0, y = 0;
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (id !== null || !this.comandos.aceita()) return;
      const t = e.changedTouches[0]; id = t.identifier; x = t.clientX; y = t.clientY;
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== id) continue;
        const dx = t.clientX - x, dy = t.clientY - y; x = t.clientX; y = t.clientY;
        this.comandos.olha(dx, dy);
      }
      e.preventDefault();
    }, { passive: false });
    const fim = (e) => { for (const t of e.changedTouches) if (t.identifier === id) id = null; };
    el.addEventListener('touchend', fim); el.addEventListener('touchcancel', fim);
    this._solturas.push(() => { id = null; });
  }

  /* A bolinha segue o dedo até o raio, com zona morta; `aoMover` recebe o vetor -1..1 com magnitude. */
  _alavanca(seletor, aoMover) {
    const el = this.raiz.querySelector(seletor), bolinha = el.querySelector('.touch-joy-knob');
    let id = null, cx = 0, cy = 0;
    const move = (t) => {
      const dx = t.clientX - cx, dy = t.clientY - cy;
      const d = Math.hypot(dx, dy) || 1, alcance = Math.min(d, RAIO), nx = dx / d, ny = dy / d, mag = Math.min(1, d / RAIO);
      bolinha.style.transform = `translate(${nx * alcance}px, ${ny * alcance}px)`;
      if (mag < ZONA_MORTA) aoMover(0, 0); else aoMover(nx * mag, ny * mag);
    };
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (id !== null || !this.comandos.aceita()) return;
      const t = e.changedTouches[0]; id = t.identifier;
      const r = el.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      move(t);
    }, { passive: false });
    el.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (t.identifier === id) move(t); e.preventDefault(); }, { passive: false });
    // o chat aberto solta o dedo em curso: o toque fica preso ao alvo do touchstart
    const solta = () => { id = null; aoMover(0, 0); bolinha.style.transform = ''; };
    const fim = (e) => { for (const t of e.changedTouches) if (t.identifier === id) solta(); };
    el.addEventListener('touchend', fim); el.addEventListener('touchcancel', fim);
    this._solturas.push(solta);
  }

  /* O botão tem dono: só o dedo que apertou arrasta e solta. */
  _botao(seletor, { aperta, solta, arrasta, sempre = false }) {
    const el = this.raiz.querySelector(seletor);
    let id = null, x = 0, y = 0;
    const larga = () => { id = null; solta?.(); };
    this._solturas.push(larga);
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (id !== null) return;
      const t = e.changedTouches[0]; id = t.identifier; x = t.clientX; y = t.clientY;
      if (sempre || this.comandos.aceita()) aperta();
    }, { passive: false });
    if (arrasta) el.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === id) {
        arrasta(t.clientX - x, t.clientY - y); x = t.clientX; y = t.clientY;
      }
    }, { passive: false });
    const fim = (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === id) larga(); };
    el.addEventListener('touchend', fim); el.addEventListener('touchcancel', fim);
  }

  /* Tira todo dedo da tela: pausa, morte, chat aberto e janela sem foco. */
  solta() {
    for (const larga of this._solturas) larga();
    this.raiz?.dispatchEvent?.(new Event('touchreset'));
  }

  /* Cada slot mostra o render de /img/weapons da arma carregada. */
  mostraArmas(armas, naMao, nomeDe) {
    if (!this.raiz) return;
    for (const b of this.raiz.querySelectorAll('.touch-wep')) {
      const slot = b.dataset.wep, id = armas[slot];
      if (!(slot in armas)) continue;
      // classe e não o atributo `hidden`: `.touch-wep{display:flex}` vence o atributo
      if (slot === 'primary') b.classList.toggle('hidden', !id);
      if (!id) { delete b.dataset.arte; b.innerHTML = ''; b.classList.remove('ativa'); continue; }
      b.classList.toggle('ativa', naMao === id);
      if (b.dataset.arte === id) continue;
      b.dataset.arte = id;
      b.setAttribute('aria-label', nomeDe(id) || slot);
      b.innerHTML = `<img class="touch-wep-art" src="/img/weapons/${id}.webp" alt="" draggable="false">`;
    }
  }
  mostraFlash(tem) { this.raiz?.querySelector('[data-wep="flash"]')?.classList.toggle('hidden', !tem); }
  /* `arma` é o nome da que está no alcance, ou nada. */
  mostraPegar(arma) {
    const botao = this.raiz?.querySelector('.touch-pickup');
    if (!botao) return;
    if (arma) botao.querySelector('.touch-pick-lbl').textContent = arma;
    botao.classList.toggle('hidden', !arma);
  }
  /* Pausado ou com o chat aberto o overlay some: a camada de olhar cobre a tela e roubaria o toque dos botões. */
  marcaPausa(v) { this.raiz?.classList.toggle('paused', v); }
  marcaChat(v) { this.raiz?.classList.toggle('chat', v); }
  acrescenta(botao) { this.raiz.appendChild(botao); }

  desmonta() {
    this.raiz?.remove();
    this.raiz = null; this._solturas = [];
  }
}
