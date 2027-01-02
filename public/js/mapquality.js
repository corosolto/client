/* ORÇAMENTO DE QUALIDADE DE CENA — fonte única do que cada nível pode gastar. O porquê (o
   mesmo 2048 em 11 lugares, e "baixa" que não baixava) está em KNOWN-BUGS.md, BUG-156. */

// `low` é metade do lado = um quarto dos texels. med/high mantêm o 2048 de hoje de propósito:
// este módulo nasceu para tirar o número de 11 lugares, não para mudar o que o jogador vê.
export const SOMBRA_POR_QUALIDADE = Object.freeze({ low: 1024, med: 2048, high: 2048 });

export function orcamentoSombra(quality = qualidadeAtual()) {
  const q = _sombraDegrau || quality;   // o degrau adaptativo só ABAIXA; nunca sobe sozinho
  return SOMBRA_POR_QUALIDADE[q] || SOMBRA_POR_QUALIDADE.med;
}

// a MESMA leitura que 12 arquivos faziam cada um por conta própria; vale para a partida inteira
let _q = 'med';
try { _q = JSON.parse(localStorage.getItem('awpbr_settings') || '{}').quality || 'med'; } catch { /* storage bloqueado */ }
export const qualidadeAtual = () => _q;
export const ehBaixa = () => _q === 'low';

// Degrau de sombra da escada adaptativa: 'baixa' vale como o orçamento de `low` sem mudar a
// preferência salva do jogador — mudança adaptativa não vira configuração (ver DEGRAUS).
let _sombraDegrau = null;
export function definirSombraDegrau(d) { _sombraDegrau = d === 'baixa' ? 'low' : null; }

// Fator do corte de vegetação: 1 = a distância que o mapa pediu, 0,3 = um terço dela. Quem
// escreve é a escada adaptativa; quem lê é o `atualizaCortes`.
let _mato = 1;
export function definirCorteVegetacao(f) { _mato = Math.max(0.2, Math.min(1, Number(f) || 1)); }
export const corteVegetacao = () => _mato;
export const sombraDegrau = () => _sombraDegrau;

/* Corte por distância dos lotes que pediram (PropBatch `opts.cortes`). Roda uma vez por
   quadro DESENHADO; é um laço sobre algumas dezenas de malhas, sem alocar nada. */
export function atualizaCortes(root, camX, camZ) {
  const lista = root && root.userData.__cortes;
  if (!lista) return 0;
  const f = corteVegetacao();
  let ocultos = 0;
  for (const im of lista) {
    const dx = im.userData.corteX - camX, dz = im.userData.corteZ - camZ;
    const lim = im.userData.corte * f;
    const dentro = (dx * dx + dz * dz) <= lim * lim;
    if (im.visible !== dentro) im.visible = dentro;
    if (!dentro) ocultos++;
  }
  return ocultos;
}

// o mapa continua tunando o que é DELE (extensão da câmera, bias); o tamanho é deste orçamento
export function aplicaSombraSol(sun, quality = qualidadeAtual()) {
  if (!sun || !sun.shadow || sun.userData.sombraFixa) return sun;   // a desenhada na carga não volta se for descartada
  const n = orcamentoSombra(quality);
  sun.shadow.mapSize.set(n, n);
  // trocar o tamanho exige descartar o mapa antigo, senão o three mantém a textura velha
  if (sun.shadow.map && sun.shadow.map.width !== n) { sun.shadow.map.dispose?.(); sun.shadow.map = null; }
  return sun;
}

// Palco do lobby (sombra de contato do GLB): um boneco a 3 m da câmera não precisa do
// orçamento do sol do mapa — 1/4 do lado basta, e o tamanho segue morando num lugar só.
export function aplicaSombraPalco(luz, quality = qualidadeAtual()) {
  if (!luz || !luz.shadow) return luz;
  const n = Math.max(256, orcamentoSombra(quality) / 4);
  luz.shadow.mapSize.set(n, n);
  if (luz.shadow.map && luz.shadow.map.width !== n) { luz.shadow.map.dispose?.(); luz.shadow.map = null; }
  return luz;
}
