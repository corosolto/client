/* Uma partida jogada com os dedos: os controles do celular viram elementos de verdade (linkedom) e o
   roteiro encosta neles pelos mesmos eventos do navegador, com dedos fora de ordem, toque cancelado e chat. */
import { parseHTML } from 'linkedom';

const { document: papel, Event } = parseHTML('<html><body></body></html>');
const ID = 'touch-ui';

/* O DOM de mentira do arnês não interpreta HTML. Só a raiz do toque ganha um de verdade por baixo. */
function comHtml(el) {
  let html = '', dentro = null;
  Object.defineProperty(el, 'innerHTML', {
    enumerable: true, configurable: true,
    get: () => (dentro ? dentro.innerHTML : html),
    set(valor) {
      html = valor;
      if (el.id !== ID) return;
      dentro = papel.createElement('div');
      dentro.innerHTML = valor;
      el.querySelector = (seletor) => dentro.querySelector(seletor);
      el.querySelectorAll = (seletor) => dentro.querySelectorAll(seletor);
    },
  });
  return el;
}

export function ligaToque() {
  const pagina = globalThis.document, criar = pagina.createElement;
  pagina.createElement = (...pedido) => comHtml(criar(...pedido));
  return { desliga() { pagina.createElement = criar; } };
}

const BOTOES = ['.touch-reload', '.touch-ads', '.touch-crouch', '.touch-pickup',
  ...['primary', 'secondary', 'knife', 'smoke', 'frag'].map((slot) => `[data-wep="${slot}"]`)];

export function jogadorPorToque(game, fluxo) {
  const raiz = () => globalThis.document.body.children.find((el) => el.id === ID);
  const manda = (tipo, seletor, ...toques) => {
    const el = raiz()?.querySelector(seletor);
    if (!el) throw new Error(`o jogo não montou ${seletor}: a partida por toque não mediria nada`);
    el.dispatchEvent(Object.assign(new Event(tipo, { cancelable: true }), { changedTouches: toques }));
  };
  const dedo = (identifier) => {
    let onde = null, x = 0, y = 0;
    return {
      encosta(seletor, px = 0, py = 0) { this.solta(); [onde, x, y] = [seletor, px, py]; manda('touchstart', onde, { identifier, clientX: x, clientY: y }); },
      arrasta(dx, dy) { if (!onde) return; x += dx; y += dy; manda('touchmove', onde, { identifier, clientX: x, clientY: y }); },
      solta(tipo = 'touchend') { if (!onde) return; manda(tipo, onde, { identifier, clientX: x, clientY: y }); onde = null; },
    };
  };
  const [anda, mira, atira, botao, intruso] = [1, 2, 3, 4, 5].map(dedo);
  const escolhe = (lista) => lista[(fluxo() * lista.length) | 0];
  const vai = (alcance) => (fluxo() * 2 - 1) * alcance;
  return (quadro) => {
    const p = game.player;
    const alvo = game.combatants.filter((c) => c.alive && c.team !== p.team)
      .sort((a, b) => a.pos.distanceToSquared(p.pos) - b.pos.distanceToSquared(p.pos))[0];
    if (alvo && quadro % 20 === 0) {
      p.yaw = Math.atan2(p.pos.x - alvo.pos.x, p.pos.z - alvo.pos.z);
      p.pitch = Math.atan2(alvo.pos.y - p.pos.y, Math.hypot(alvo.pos.x - p.pos.x, alvo.pos.z - p.pos.z));
    }
    if (quadro % 45 === 0) anda.encosta('.touch-joy-l', vai(20), -30 - fluxo() * 40);
    if (quadro % 9 === 4) anda.arrasta(vai(12), vai(12));
    if (quadro % 70 === 20) mira.encosta(fluxo() < 0.5 ? '.touch-joy-r' : '.touch-look', vai(4), vai(4));
    if (quadro % 7 === 3) mira.arrasta(vai(9), vai(3));
    if (quadro % 70 === 60) mira.solta(fluxo() < 0.8 ? 'touchend' : 'touchcancel');
    if (quadro % 60 === 10) atira.encosta('.touch-fire', 0, 0);
    if (quadro % 6 === 5) atira.arrasta(vai(5), vai(2));
    if (quadro % 60 === 45) atira.solta();
    if (quadro % 80 === 30) botao.encosta(escolhe(BOTOES));
    if (quadro % 80 === 65) botao.solta();
    // Segundo dedo no botão e no controle que já têm um: não pode roubar nem soltar o primeiro.
    if (quadro % 240 === 25) intruso.encosta(escolhe(['.touch-fire', '.touch-joy-l']), vai(30), vai(30));
    if (quadro % 240 === 35) intruso.solta();
    if (quadro % 900 === 600 || quadro % 900 === 606) { botao.encosta('.touch-pause'); botao.solta(); }
    if (quadro % 700 === 500) game.travarEntrada(true);
    if (quadro % 700 === 530) game.travarEntrada(false);
    if (quadro % 700 === 300) game._blur();
  };
}
