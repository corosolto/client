/* Onde cada peça do kit favela cai no Escadão. Laje e janela são lidas do mapa pronto; só poste e fio têm lugar marcado. */
import { ALTURA_LIVRE, caixasDe, lajesLivres, pisoPerto, vaosDe } from './kit_favela_leitura.js';
import { escorridos, Fiacao, Fundicao } from './kit_favela_topo.js';

const PAREDE = /^kf-(reboco|bloco|concreto|molde)$/;
/* Poste em cima de laje ou atrás do muro: nenhum pisa onde se joga. */
const POSTES = [[-6.9, 5.99, 15.6, 2.6, true], [-18.9, 0, 23, 8.6, true], [18.9, 0, 27, 8.8, true], [18.9, 0, 6, 9.6, false], [-18.9, 0, 6, 9.8, true], [-18.9, 0, -14, 13.2, true], [18.9, 0, -22, 13.4, true]];

export function pecasDoEscadao(mundo, { leve = false } = {}) {
  const caixas = caixasDe(mundo.root, (o) => PAREDE.test(o.material?.name || '')), lajes = lajesLivres(caixas, mundo), F = new Fundicao(812), fios = new Fiacao(4), r = F.sorte;
  const vaos = vaosDe(caixasDe(mundo.root, (o) => o.material?.name === 'kf-janela'), caixas), livre = (x, y, z) => y > pisoPerto(mundo, x, z, 1.2) + ALTURA_LIVRE;
  const tanques = [], tanque = (x, y, z, s) => { if (tanques.some((t) => Math.hypot(t[0] - x, t[1] - z) < 3.2)) return; tanques.push([x, z]); F.caixaDagua(x, y, z, s); };
  lajes.forEach((l, k) => {
    const [a, b, c, d] = l.quinas, longe = l.fora && Math.abs(l.x) > 24.5; if (leve && longe) return;
    if (k % 5 < 2) tanque(a[0] + 0.35 * Math.sign(l.x - a[0]), l.y, a[1] + 0.35 * Math.sign(l.z - a[1]), 0.92 + 0.3 * r());
    if (k % 10 === 0 && l.w > 4.6) tanque(a[0] + 3.4, l.y, a[1] + 0.5, 0.9);
    if (k % 3 !== 1) for (const q of [b, c, d]) if (r() < 0.75) F.ferragem(q[0], l.y, q[1], 0.6 + 0.4 * r());
    if (k % 3 === 1 && Math.min(l.w, l.d) > 3) F.telhado(l.x, l.y, l.z + 0.2, l.w * 0.7, l.d * 0.5, 2.1);
    else if (l.d > 3.4 && r() < 0.6) F.varal([l.x + l.w * 0.3, l.y + 1.75, l.z - l.d * 0.4], [l.x + l.w * 0.3, l.y + 1.75, l.z + l.d * 0.4], 6).caixa(l.x + l.w * 0.3, l.y, l.z - l.d * 0.4, 0.05, 1.8, 0.05).caixa(l.x + l.w * 0.3, l.y, l.z + l.d * 0.4, 0.05, 1.8, 0.05);
    if (r() < 0.55) F.antena(c[0], l.y, c[1], 1.7 + r()); if (r() < 0.25) F.parabolica(d[0], l.y, d[1], r() * 6);
    if (k % 3 === 0) F.fiada(l.x, l.y, l.z + (l.d / 2 - 0.1), l.w - 0.6, true);
  });
  vaos.forEach((v, k) => {
    const cx = v.x, cz = v.z; if (leve && Math.abs(cx) > 24) return;
    if (livre(cx + v.nx * 0.3, v.y0 - 0.5, cz + v.nz * 0.3)) {
      F.peitoril(cx - v.nx * 0.04, v.y0, cz - v.nz * 0.04, v.nx, v.nz, v.larg);
      if (k % 4 === 2) F.arCondicionado(cx - v.nx * 0.04 + v.nz * (v.larg / 2 + 0.55), v.y0 + 0.1, cz - v.nz * 0.04 - v.nx * (v.larg / 2 + 0.55), v.nx, v.nz);
      if (k % 9 === 4) F.toldo(cx - v.nx * 0.04, v.y1 + 0.05, cz - v.nz * 0.04, v.nx, v.nz, v.larg + 0.35, [0x9a917c, 0x6f7d78, 0x8c5a45][k % 3]);
    }
  });
  /* Prumada de esgoto e rabicho de fio correm pela frente do casario de fora, acima do muro. */
  const frente = lajes.filter((l) => l.fora && Math.abs(l.x) < 24.5 && l.z < 42).sort((a, b) => Math.sign(a.x) - Math.sign(b.x) || a.z - b.z);
  frente.forEach((l, k) => {
    const nx = -Math.sign(l.x), x = l.x + nx * l.w / 2, z = l.z + l.d / 2 - 0.35; F.cano(x, 3.2, l.y, z, nx, 0); const q = frente[k + 1]; if (!q || Math.sign(q.x) !== Math.sign(l.x)) return;
    for (const h of [5.2, 8.1]) if (h < Math.min(l.y, q.y)) fios.feixe([x + nx * 0.08, h, l.z], [q.x + nx * (q.w / 2 + 0.08), h + 0.3 * (r() - 0.5), q.z], 3, 0.32);
  });
  for (const [x, y, z, alto, trafo] of POSTES) F.poste(x, y, z, alto, trafo);
  const topo = (i, baixa = 0.4) => { const [x, y, z, h] = POSTES[i]; return [x, y + h - baixa, z]; };
  for (const [a, b, n, cai] of [[topo(0), topo(1), 6, 0.7], [topo(0), topo(4, 2), 4, 0.6], [topo(0, 1), [1.35, 6.15, 16.7], 4, 0.35], [[1.35, 6.15, 16.7], topo(2), 5, 0.9], [topo(0, 1), [-2.25, 6.6, 12.2], 4, 0.3], [topo(1), topo(4), 5, 0.8], [topo(2), topo(3), 5, 0.9], [topo(4), topo(5), 4, 0.8], [topo(3), topo(6), 4, 1.0], [topo(3, 1), [2.3, 8.8, 5], 4, 0.6], [topo(4, 1), [-2.3, 9.2, 5], 4, 0.6], [topo(5), topo(6, 0.2), 4, 1.3]]) fios.feixe(a, b, leve ? Math.ceil(n / 2) : n, cai);
  const pecas = F.malha('kf-pecas-escadao'), fita = fios.malha('kf-fios-escadao'); mundo.root.add(pecas, fita, escorridos(vaos));
  return { pecas, fita, lajes: lajes.length, vaos: vaos.length };
}
