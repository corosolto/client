// Kit HD por mapa: nível pelo degrau da qualidade adaptativa, carga adiada e troca de textura.
// Módulo puro (sem three, sem DOM) para a régua rodar em node. Ver docs/hd-kit/degrau.md.
import { DEGRAUS, JANELA_S, MARGEM_DESCE, MARGEM_SOBE } from './qualidade-adaptativa.js';

export const HD_COMPLETO = 3;

export function nivelHD({ hdQ = null, compat = false, contido = false, soComFlag = false, degrau = 0 } = {}) {
  if (hdQ === '0') return 0;
  if (hdQ === '1') return HD_COMPLETO;
  if (compat || contido || soComFlag) return 0;
  return DEGRAUS[degrau]?.hd ?? 0;
}

export function controleHD({ kit, importa, aplica, nivel, vivo = () => true, aviso = () => {} }) {
  let handle = null, pedindo = false, solto = false, carga = null;
  let limite = null, aplicado = 0;
  const nivelPermitido = () => Math.min(nivel(), limite ?? HD_COMPLETO);
  function ajusta() {
    if (!kit || !vivo()) return;
    const n = nivelPermitido();
    if (handle) {
      if (limite !== null) limite = n;
      if (n === aplicado) return;
      aplicado = n;
      if (n > 0) handle.nivel(n); else { handle.desliga(); handle = null; aplica(null, 0); }
      return;
    }
    if (!solto || pedindo || n === 0) return;
    pedindo = true;
    carga = importa(kit[0]).then((m) => {
      pedindo = false;
      const agora = vivo() ? nivelPermitido() : 0;
      if (agora > 0) {
        handle = aplica(m[kit[1]], agora);
        aplicado = agora;
      }
      return handle ? Promise.resolve(handle.pronto).then(() => 'pronto') : 'sem-kit';
    }).catch((e) => {
      // Falha não fatal: o kit é um upgrade de imagem. Sem ele, o jogo abre no degrau
      // normal e o jogador segue; o `aviso` entrega o erro a quem chamou (telemetria).
      pedindo = false; aviso(e); return 'sem-kit';
    });
  }
  // pronto(teto): o que o kit tinha para pôr na tela já entrou (ou não há kit neste nível), ou o teto venceu.
  const pronto = (tetoMs, relogio = setTimeout) => (carga ? Promise.race([carga, new Promise((ok) => relogio(() => ok('teto'), tetoMs))]) : Promise.resolve('sem-kit'));
  function revela({ amostra, orcamento, forca = false } = {}) {
    if (limite !== null) return;
    const quadro = amostra?.quadro, gpu = amostra?.gpu;
    const carga = gpu ?? quadro;
    const folga = Number.isFinite(carga) && carga > 0 && carga < orcamento * MARGEM_SOBE
      && quadro > 0 && quadro < orcamento * MARGEM_DESCE;
    // Sem amostra (aba oculta, janela vencida) não há evidência para derrubar um kit que já está na
    // tela: o degrau adaptativo segue mandando pelo ajusta(). Ver docs/hd-kit/degrau.md.
    const semAmostra = !Number.isFinite(quadro);
    limite = forca || folga || semAmostra ? aplicado : 0;
    ajusta();
  }
  return { ajusta, pronto, revela, solta() { solto = true; ajusta(); }, get handle() { return handle; } };
}

export function cronometroGpuHD(gl) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!ext) return null;
  const pendentes = [];
  let atual, soma = 0, medidas = 0, invalido = false;
  function le() {
    invalido ||= gl.getParameter(ext.GPU_DISJOINT_EXT) || gl.isContextLost();
    while (pendentes.length && gl.getQueryParameter(pendentes[0], gl.QUERY_RESULT_AVAILABLE)) {
      const consulta = pendentes.shift();
      const ms = gl.getQueryParameter(consulta, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(consulta);
      if (Number.isFinite(ms) && ms > 0) { soma += ms; medidas++; }
    }
  }
  return {
    inicia() {
      le();
      if (!invalido && !gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) {
        atual = gl.createQuery();
        if (atual) gl.beginQuery(ext.TIME_ELAPSED_EXT, atual);
      }
    },
    termina() {
      if (!atual) return;
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      pendentes.push(atual);
      atual = null;
    },
    media(quadros) {
      le();
      // As últimas consultas podem continuar em voo quando a janela acaba.
      return !invalido && medidas > quadros - medidas ? soma / medidas : null;
    },
    descarta() { for (const consulta of pendentes) gl.deleteQuery(consulta); pendentes.length = 0; },
  };
}

export function medeQuadrosHD({ prazo, ativo, gpu, quadro = requestAnimationFrame, cancelaQuadro = cancelAnimationFrame }) {
  if (!(prazo > JANELA_S * 1000) || !ativo()) return Promise.resolve(null);
  return new Promise((resolve) => {
    let inicio, anterior, amostras = 0, id;
    const termina = (valor) => { clearTimeout(teto); cancelaQuadro(id); resolve(valor); };
    const teto = setTimeout(() => termina(null), prazo);
    function mede(agora) {
      if (!ativo() || !Number.isFinite(agora) || agora <= anterior) return termina(null);
      inicio ??= agora;
      if (anterior !== undefined) amostras++;
      anterior = agora;
      const passou = agora - inicio;
      if (passou >= JANELA_S * 1000) return termina({ quadro: passou / amostras, gpu: gpu?.media(amostras) ?? null });
      id = quadro(mede);
    }
    id = quadro(mede);
  });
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
