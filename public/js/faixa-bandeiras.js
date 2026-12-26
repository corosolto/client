/* Faixa do Captura no topo do HUD: dono e progresso de cada bandeira e capturas por lado. Não conhece o Game. */

// SVG com currentColor, e não emoji: o glifo ignora `color` e saía sempre vermelho.
const BANDEIRINHA = '<svg viewBox="0 0 12 12" width="11" height="11" style="vertical-align:-1px" aria-hidden="true"><path d="M2 1v10M2 1h8l-2.5 3L10 7H2z" fill="currentColor"/></svg>';

/* Cor cheia no separador e poço escuro com fio claro na barra: transparência reprovava
   o contraste do WCAG. Medido em tools/eval/ui-check.mjs (UI1). */
const separador = (t) => `<span class="cf-sep" style="color:var(--ink-300)"> ${t} </span>`;
const barra = (progresso, cor) => `<span class="cf-barra" style="display:inline-block;width:64px;height:8px;margin-left:6px;background:rgba(0,0,0,.80);border:1px solid rgba(233,241,243,.55);border-radius:2px;vertical-align:middle;overflow:hidden"><span style="display:block;height:100%;width:${(progresso * 100) | 0}%;background:${cor};transition:width .1s"></span></span>`;

export class FaixaDeBandeiras {
  constructor(el) { this.el = el; }
  esconde() {
    if (!this.el) return;
    this.el.classList.add('hidden');
    this.el.innerHTML = '';
  }
  mostra({ bandeiras, capturas, corDoTime }) {
    if (!this.el) return;
    this.el.classList.remove('hidden');
    const total = (lado) => `<span class="cf-total" style="color:${corDoTime(lado)}">${BANDEIRINHA} ${capturas[lado] || 0}</span>`;
    this.el.innerHTML = bandeiras.map((p) => {
      const progresso = Math.max(0, Math.min(1, p.prog || 0));
      const quem = p.capTeam || (progresso > 0 && p.owner);
      return `<span class="cf-ponto${p.capTeam ? ' cf-disputa' : ''}" style="color:${p.owner ? corDoTime(p.owner) : 'var(--ink-100)'}">●<i class="cf-nome"> ${p.label}</i></span>${barra(progresso, quem ? corDoTime(quem) : 'transparent')}`;
    }).join(separador('·')) + separador('—') + total('E') + separador('·') + total('B');
  }
}
