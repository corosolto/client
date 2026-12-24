/* Status do HUD: vida, armadura, abates, munição, relógio, plaquetas e proteção. Não conhece o Game.
   Roda por quadro, então só toca no DOM quando o valor muda. */
import { NOME_DA_GRANADA } from './data/granadas.js';
import { WEAPONS } from './data/weapons.js';
import { frase, tr } from './i18n.js';

const CTF_CLOCK_SHOW = 60;
const escreve = (el, texto) => { if (el.textContent !== texto) el.textContent = texto; };
const marca = (el, classe, liga) => { if (el.classList.contains(classe) !== liga) el.classList.toggle(classe, liga); };
const relogio = (segundos) => `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;

function linhaDaRodada(q, rotulo) {
  const inicio = frase('rodadaDe', q.rodada, q.rodadas) + (rotulo ? ` · ${rotulo}` : '');
  return q.uiV3 ? inicio : `${inicio} · ${q.siglas.E} ${q.vencidas.E} × ${q.vencidas.B} ${q.siglas.B}`;
}

export class StatusHud {
  constructor(el) { this.el = el; }

  vida(hp) {
    const { hpNum, hpFill } = this.el;
    escreve(hpNum, String(Math.max(0, Math.ceil(hp))));
    const largura = Math.max(0, hp) + '%';
    if (hpFill.style.width !== largura) hpFill.style.width = largura;
    marca(hpFill, 'low', hp <= 35);
    marca(hpNum, 'low', hp <= 35);
  }

  armadura(colete, capacete) {
    const caixa = this._caixaColete || (this._caixaColete = document.getElementById('armor-hud'));
    if (!caixa) return;
    const chave = colete > 0 ? `${colete}${capacete ? 'c' : ''}` : '';
    if (this._chaveColete === chave) return;
    this._chaveColete = chave;
    caixa.classList.toggle('hidden', !chave);
    caixa.classList.toggle('com-capacete', !!(chave && capacete));
    const num = this._numColete || (this._numColete = document.getElementById('armor-num'));
    if (num) num.textContent = String(colete);
  }

  abates(total) {
    if (!this.el.killCount || this._abates === total) return;
    this._abates = total;
    this.el.killCount.textContent = String(total);
  }

  sequencia(abates, vivo, pulsa) {
    const { killStreak: raiz, killStreakCount: numero } = this.el;
    if (!raiz || !numero) return;
    escreve(numero, String(abates));
    marca(raiz, 'hidden', abates === 0 || !vivo);
    if (pulsa && abates > 0) {
      raiz.classList.remove('pulse');
      void raiz.offsetWidth;
      raiz.classList.add('pulse');
    }
  }

  arma(id, municao, semFim) {
    const def = WEAPONS[id], faca = id === 'knife';
    this._arte(id, `weapons/${id}`, def.name, def.short);
    const { ammoMag, ammoRes, weaponName } = this.el;
    escreve(weaponName, def.name);
    const pente = faca ? 0 : municao.mag;
    escreve(ammoMag, faca ? '—' : String(pente));
    escreve(ammoRes, faca ? '' : String(semFim ? '∞' : municao.res));
    marca(ammoMag, 'empty', !faca && pente === 0);
    this._riscos(id, pente, def.mag || 0);
  }

  granada(tipo, quantas) {
    const { ammoMag, ammoRes, weaponName } = this.el;
    this._arte(tipo, `granadas/${tipo}`, NOME_DA_GRANADA[tipo]);
    escreve(weaponName, NOME_DA_GRANADA[tipo]);
    escreve(ammoMag, `×${quantas}`);
    escreve(ammoRes, '');
    marca(ammoMag, 'empty', false);
    this._riscos(tipo, 0, 0);
  }

  _riscos(id, pente, capacidade) {
    const { ammoBars } = this.el;
    const assinatura = `${id}:${pente}:${capacidade}`;
    if (ammoBars.dataset.signature === assinatura) return;
    ammoBars.dataset.signature = assinatura;
    const riscos = Math.min(5, capacidade);
    const cheios = capacidade ? Math.round(riscos * pente / capacidade) : 0;
    ammoBars.style.setProperty('--ammo-bars', riscos || 1);
    if (typeof ammoBars.replaceChildren !== 'function') return;
    ammoBars.replaceChildren(...Array.from({ length: riscos }, (_, i) => {
      const risco = document.createElement('i');
      if (i < cheios) risco.className = pente / capacidade <= 0.25 ? 'on low' : 'on';
      return risco;
    }));
  }

  _arte(id, caminho, nome, curto = nome) {
    const arte = this.el.ammoWeaponArt;
    if (arte.dataset.weapon === id) return;
    arte.dataset.weapon = id;
    delete arte.dataset.fallback;
    arte.onerror = () => {
      if (arte.dataset.weapon !== id) return;
      arte.onerror = null;
      arte.dataset.fallback = '';
      const rotulo = String(curto || id || '?').slice(0, 8);
      arte.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 82"><text x="210" y="56" text-anchor="end" font-family="sans-serif" font-size="32" font-weight="800" fill="white">${rotulo}</text></svg>`)}`;
    };
    arte.src = `/img/${caminho}.webp`;
    arte.alt = nome;
  }

  /* O maior texto do HUD leva o que decide a partida: no Captura são as bandeiras, e o
     relógio só aparece no último minuto, rotulado, para não parecer contagem de rodada. */
  relogio(q) {
    const { roundTime, roundsRow } = this.el;
    marca(roundTime, 'urgente', q.modo === 'captura' && q.resta <= CTF_CLOCK_SHOW);
    if (q.modo === 'ondas') {
      escreve(roundTime, relogio(Math.floor(q.decorrido)));
      escreve(roundsRow, `TEMPO DE PARTIDA · ONDA ${Math.max(1, q.onda)}`);
      return;
    }
    marca(roundTime, 'ctf', false);
    if (q.modo === 'arena') {
      escreve(roundTime, `${q.populacao.E} × ${q.populacao.B}`);
      escreve(roundsRow, `${tr('VIRA-CASACA')} · ${q.conversoes} ${tr('CONVERSÕES')}`);
    } else if (q.modo === 'captura') {
      const resta = Math.max(0, Math.ceil(q.resta));
      escreve(roundTime, `${q.capturas?.E || 0} × ${q.capturas?.B || 0}`);
      escreve(roundsRow, linhaDaRodada(q, frase('alvoBandeirasHud', q.alvo))
        + (resta <= CTF_CLOCK_SHOW ? ` · FIM DA PARTIDA EM ${relogio(resta)}` : ''));
    } else {
      escreve(roundTime, relogio(Math.max(0, Math.ceil(q.resta))));
      escreve(roundsRow, linhaDaRodada(q, q.uiV3 ? tr('ROUNDS') : ''));
    }
  }

  placa(lado, numero, sigla) {
    const slot = lado === 'E' ? 'P' : 'B';
    const num = this.el[`score${slot}Num`], brasao = this.el[`crest${slot}`], sig = this.el[`sigla${slot}`];
    if (num) escreve(num, String(numero));
    // Minúscula: o seletor `[data-f="e"]` do CSS diferencia caixa e falha calado.
    const faccao = lado.toLowerCase();
    if (brasao && brasao.dataset.f !== faccao) brasao.dataset.f = faccao;
    if (sig) escreve(sig, sigla);
  }

  cores(corE, corB) {
    if (this._corE !== corE) this.el.scoreP.style.color = this._corE = corE;
    if (this._corB !== corB) this.el.scoreB.style.color = this._corB = corB;
  }

  protecao(resta, vivo) {
    marca(this.el.prot, 'hidden', !(vivo && resta > 0));
    if (resta > 0) escreve(this.el.protCount, String(Math.ceil(resta)));
  }
}
