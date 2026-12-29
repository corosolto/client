import { controleHD, cronometroGpuHD, medeQuadrosHD, nivelHD } from './hd_kit.js';
import { DEGRAUS } from './qualidade-adaptativa.js';

const KITS = {
  velho_oeste: {
    fonte: './map_sertao_hd.js', exportacao: 'aplicaSertaoHD',
    importa: () => import('./map_sertao_hd.js'), soComFlag: true,
  },
  lajes: {
    fonte: './map_lajes_hd.js', exportacao: 'aplicaLajesHD',
    importa: () => import('./map_lajes_hd.js'), soComFlag: true,
  },
  corrego: {
    fonte: './map_corrego_hd.js', exportacao: 'aplicaCorregoHD',
    importa: () => import('./map_corrego_hd.js'), soComFlag: true,
  },
};
const TETO_MS = 4000;

export function criaHdDaPartida({ renderer, escada, compat, contido, hdQ }) {
  let controle = null, jogo = null, segura = false, cronometro = null;

  function carrega(partida, vivo) {
    jogo = partida;
    const kit = KITS[partida._mapId];
    const nivel = () => nivelHD({ hdQ, compat, contido, soComFlag: kit?.soComFlag, degrau: escada.degrau });
    controle = controleHD({
      kit: kit && [kit.fonte, kit.exportacao], importa: kit?.importa, nivel,
      vivo: () => vivo() && window.__game === partida,
      aplica: (fn, n) => (window.__kitHD = fn ? fn(partida.scene, partida.renderer, { nivel: n }) : null),
      aviso: (erro) => console.error('[kit-hd] falha', partida._mapId, kit.fonte, erro),
    });
    segura = !partida.online && !!kit && nivel() > 0;
    controle.solta();
  }

  async function pronto(tetoMs = TETO_MS) {
    const ctl = controle;
    if (!ctl) return;
    const partida = jogo, t0 = performance.now();
    const resultado = await ctl.pronto(tetoMs);
    if (controle !== ctl) return;
    if (resultado === 'teto') {
      console.warn('[kit-hd] teto', partida._mapId, Math.round(performance.now() - t0), DEGRAUS[escada.degrau].nome);
      console.error('kit-hd-teto', partida._mapId, DEGRAUS[escada.degrau].nome);
    }
    const forca = hdQ === '1';
    let anterior;
    const ativo = () => {
      const quadro = partida._rafFrames;
      const desenhou = anterior === undefined || quadro > anterior;
      anterior = quadro;
      return desenhou && controle === ctl && !document.hidden;
    };
    let amostra = null;
    if (resultado === 'pronto' && ctl.handle && !forca) {
      const gpu = cronometroGpuHD(renderer.getContext());
      cronometro = gpu;
      try { amostra = await medeQuadrosHD({ prazo: tetoMs - (performance.now() - t0), ativo, gpu }); }
      finally { gpu?.descarta(); if (cronometro === gpu) cronometro = null; }
    }
    if (controle !== ctl) return;
    const tinhaKit = !!ctl.handle;
    ctl.revela({ amostra, orcamento: escada.orcamentoMs, forca, resultado });
    if (tinhaKit && !ctl.handle) await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  }

  function descarta() {
    const kit = controle?.handle;
    controle = null;
    jogo = null;
    segura = false;
    window.__kitHD = null;
    kit?.desliga();
  }

  return {
    carrega, pronto, descarta,
    get segura() { return segura; },
    libera() { segura = false; },
    ajusta() { controle?.ajusta(); },
    iniciaQuadro() { cronometro?.inicia(); },
    terminaQuadro() { cronometro?.termina(); },
  };
}
