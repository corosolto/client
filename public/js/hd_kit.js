// Kit HD por mapa: nível pelo degrau da qualidade adaptativa, carga adiada e troca de textura.
// Módulo puro (sem three, sem DOM) para a régua rodar em node. Ver docs/hd-kit/degrau.md.
import { DEGRAUS } from './qualidade-adaptativa.js';

export const HD_COMPLETO = 3;

export function nivelHD({ hdQ = null, compat = false, contido = false, soComFlag = false, degrau = 0 } = {}) {
  if (hdQ === '0') return 0;
  if (hdQ === '1') return HD_COMPLETO;
  if (compat || contido || soComFlag) return 0;
  return DEGRAUS[degrau]?.hd ?? 0;
}

export function controleHD({ kit, importa, aplica, nivel, vivo = () => true, aviso = () => {} }) {
  let handle = null, pedindo = false, solto = false, carga = null;
  function ajusta() {
    if (!kit || !vivo()) return;
    const n = nivel();
    if (handle) { if (n > 0) handle.nivel(n); else { handle.desliga(); handle = null; aplica(null, 0); } return; }
    if (!solto || pedindo || n === 0) return;
    pedindo = true;
    carga = importa(kit[0]).then((m) => {
      pedindo = false;
      const agora = vivo() ? nivel() : 0;
      if (agora > 0) handle = aplica(m[kit[1]], agora);
      return handle?.pronto;
    }).catch((e) => { pedindo = false; aviso(e); });
  }
  // pronto(teto): o que o kit tinha para pôr na tela já entrou (ou não há kit neste nível), ou o teto venceu.
  const pronto = (tetoMs, relogio = setTimeout) => (carga ? Promise.race([carga.then(() => 'pronto'), new Promise((ok) => relogio(() => ok('teto'), tetoMs))]) : Promise.resolve('sem-kit'));
  return { ajusta, pronto, solta() { solto = true; ajusta(); }, get handle() { return handle; } };
}

// Uma entrada por textura de arquivo. `carrega(url)` devolve a imagem; `plano(it)` devolve a imagem 1 × 1 do nível só-cor;
// `agenda(f)` escalona cada troca (uma por quadro no jogo).
export function registroTexHD({ carrega, plano, agenda = (f) => f() }) {
  const itens = new Set(), espera = [];
  let nivel = HD_COMPLETO, pendentes = 0;
  const assentou = () => { if (--pendentes === 0) while (espera.length) espera.pop()(); };
  const variante = (it) => (nivel === 1 && it.relevo ? 'plano' : nivel >= HD_COMPLETO || !it.url512 ? it.url : it.url512);
  function troca(it) {
    const v = variante(it), an = nivel >= HD_COMPLETO ? it.aniso : Math.min(it.aniso, 2);
    if (v === it.alvo) { if (it.viva === v && it.t.anisotropy !== an) agenda(() => { if (it.viva === v && itens.has(it)) { it.t.anisotropy = an; it.t.needsUpdate = true; } }); return; }
    it.alvo = v; pendentes++;
    const chega = (img) => agenda(() => {
      assentou();
      if (it.alvo !== v || !itens.has(it)) return;
      if (it.viva) it.t.dispose();
      it.t.image = img; it.t.anisotropy = an; it.t.needsUpdate = true; it.viva = v;
    });
    if (v === 'plano') chega(plano(it)); else carrega(v).then(chega, () => { assentou(); if (it.alvo === v) it.alvo = it.viva; });
  }
  return {
    registra(t, opts) { const it = { t, url512: null, relevo: false, aniso: 8, ...opts, alvo: null, viva: null }; itens.add(it); troca(it); return it; },
    nivel(n) { nivel = n; for (const it of itens) troca(it); },
    solta() { for (const it of itens) it.t.dispose(); itens.clear(); },
    vivas() { return [...itens].map((it) => it.viva); },
    assenta() { return pendentes ? new Promise((ok) => espera.push(ok)) : Promise.resolve(); },
  };
}
