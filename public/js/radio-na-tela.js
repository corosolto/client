/* Falas do rádio no canto da tela. Recebe o texto pronto; não conhece o Game. */
const MAX_LINHAS = 3;

export class RadioNaTela {
  constructor(el) { this.el = el; }
  diz(texto, { duraMs, classe = '', opacidade = null }) {
    if (!this.el) return;
    const linha = document.createElement('div');
    linha.className = 'radio-line' + classe;
    if (opacidade !== null) linha.style.opacity = opacidade;
    linha.textContent = texto;
    this.el.appendChild(linha);
    setTimeout(() => linha.remove(), duraMs);
    while (this.el.children.length > MAX_LINHAS) this.el.firstChild.remove();
  }
  limpa() { this.el.innerHTML = ''; }
}
