/* Kit favela, montagem: põe caixa d'água, telhado, varal, antena, toldo e fio num mapa pronto, sem lista de coordenadas.
   Regra única: a peça só entra onde uma malha visível a segura. Quem não acha apoio não é desenhado. */
import { ALTURA_LIVRE, caixasDe, lajesLivres, pisoPerto, sondaDe, vaosDe } from './kit_favela_leitura.js';
import { escorridos, Fiacao, Fundicao } from './kit_favela_topo.js';
import { varal } from './kit_favela_varal.js';

const PAREDE = /^kf-(reboco|bloco|tijolo|foto|concreto|molde)$/, CORES_TOLDO = [0x9a917c, 0x6f7d78, 0x8c5a45];

/* `postes`: [x, z, altura, transformador, y de onde procurar o chão]. `prende`: [x, y, z, rumo x, rumo z], ponto no ar de onde se procura a parede.
   `liga`: [de, para, fios, barriga], com nome 'p0' (poste) ou 'a0' (parede). `ramais`: fios que o mapa já tinha, { a, b, queda }.
   `cruzetas`: [x, y, z, rumo x, rumo z, transformador] em poste do próprio mapa, nome 'c0'. `extra`: o que só um mapa tem, com as mesmas ferramentas na mão. */
export function montaPecas(mundo, { leve = false, semente = 812, nome = 'mapa', postes = [], prende = [], liga = [], ramais = [], cruzetas = [], extra = null, longeX = Infinity, alturasFrente = [], frente = () => false } = {}) {
  const caixas = caixasDe(mundo.root, (o) => PAREDE.test(o.material?.name || '')), lajes = lajesLivres(caixas, mundo), F = new Fundicao(semente), fios = new Fiacao(semente + 3), r = F.sorte, S = sondaDe(mundo.root);
  const vaos = vaosDe(caixasDe(mundo.root, (o) => o.material?.name === 'kf-janela'), caixas), livre = (x, y, z) => y > pisoPerto(mundo, x, z, 1.2) + ALTURA_LIVRE;
  /* Pé da peça na altura do que está de fato embaixo dele; `null` quando não há nada. */
  const pe = (x, z, y) => { const h = S.cai(x, z, y + 0.35, 0.7); return h === null ? null : [x, h, z]; }, pes = (y, ...pontos) => { const p = pontos.map(([x, z]) => pe(x, z, y)); return p.every(Boolean) && Math.max(...p.map((q) => q[1])) - Math.min(...p.map((q) => q[1])) < 0.06 ? p : null; };
  /* Casa em lote tem platibanda: a laje de verdade fica abaixo da caixa dela. */
  for (const l of lajes) if (l.lote) { const h = S.cai(l.x, l.z, l.y + 0.35, 1.8); if (h !== null) { l.topo = l.y; l.y = h; l.quinas = l.quinas.map(([a, b]) => [a + 0.25 * Math.sign(l.x - a), b + 0.25 * Math.sign(l.z - b)]); } }
  const tanques = [], tanque = (x, y, z, s) => { const f = 0.5 * s, p = pes(y, [x - f, z - f], [x + f, z - f], [x + f, z + f], [x - f, z + f]); if (!p || tanques.some((t) => Math.hypot(t[0] - x, t[1] - z) < 3.2)) return; tanques.push([x, z]); F.caixaDagua(x, p[0][1], z, s); };
  lajes.forEach((l, k) => {
    const [a, b, c, d] = l.quinas, longe = l.fora && Math.abs(l.x) > longeX; if (leve && longe) return;
    if (k % 5 < 2) tanque(a[0] + 0.35 * Math.sign(l.x - a[0]), l.y, a[1] + 0.35 * Math.sign(l.z - a[1]), 0.92 + 0.25 * r());
    if (k % 10 === 0 && l.w > 4.6) tanque(a[0] + 3.4, l.y, a[1] + 0.5, 0.9);
    if (k % 3 !== 1) for (const q of [b, c, d]) { const p = r() < 0.75 && pe(q[0], q[1], l.y); if (p) F.ferragem(...p, 0.6 + 0.4 * r()); }
    const w = l.w * 0.7, f = l.d * 0.5, i = w / 2 - 0.15, j = f / 2 - 0.15, z = l.z + 0.2, x = l.x + l.w * 0.3;
    if (l.lote && k % 3 === 1) { const m = l.w / 2 - 0.5, n = l.d / 2 - 0.5, p = pes(l.y, [l.x - m, l.z - n], [l.x + m, l.z - n], [l.x + m, l.z + n], [l.x - m, l.z + n]); if (p) F.telhado(l.x, p[0][1], l.z, 2 * m + 0.3, 2 * n + 0.3, Math.max(0.3, l.topo - l.y + 0.16), 0.12); }
    else if (k % 3 === 1 && Math.min(l.w, l.d) > 3) { const p = pes(l.y, [l.x - i, z - j], [l.x + i, z - j], [l.x + i, z + j], [l.x - i, z + j]); if (p) F.telhado(l.x, p[0][1], z, w, f, 2.1); }
    else if (l.d > 3.4 && r() < 0.5) { const p = pes(l.y, [x, l.z - l.d * 0.4], [x, l.z + l.d * 0.4]); if (p) varal(F, fios, p[0], p[1], { leve }); }
    if (r() < 0.55) { const p = pe(c[0], c[1], l.y); if (p) F.antena(...p, 1.7 + r()); } if (r() < 0.25) { const p = pe(d[0], d[1], l.y); if (p) F.parabolica(...p, r() * 6); }
    if (k % 3 === 0) { const q = l.z + l.d / 2 - 0.1, m = l.w / 2 - 0.6, p = pes(l.y, [l.x - m, q], [l.x + m, q]); if (p) F.fiada(l.x, p[0][1], q, l.w - 0.6, true, (u, v) => Math.abs((pe(u, v, l.y)?.[1] ?? 99) - p[0][1]) < 0.03); }
  });
  /* Peça de fachada: a parede tem de estar mesmo atrás de cada ponto que encosta, a até 9 cm da face da caixa. */
  const naParede = (v, pontos) => pontos.every(([u, y]) => { const x = v.x + v.nz * u, z = v.z - v.nx * u, h = S.bate([x + v.nx * 0.3, y, z + v.nz * 0.3], [-v.nx, 0, -v.nz], 0.42); return h && Math.abs((h[0] - v.x) * v.nx + (h[2] - v.z) * v.nz) < 0.09; });
  vaos.forEach((v, k) => {
    if (leve && Math.abs(v.x) > longeX) return; const cx = v.x - v.nx * 0.04, cz = v.z - v.nz * 0.04, m = v.larg / 2;
    if (!livre(v.x + v.nx * 0.3, v.y0 - 0.5, v.z + v.nz * 0.3)) return;
    if (naParede(v, [[-m, v.y0 - 0.1], [m, v.y0 - 0.1]])) F.peitoril(cx, v.y0, cz, v.nx, v.nz, v.larg);
    const u = m + 0.55; if (k % 4 === 2 && naParede(v, [[u - 0.35, v.y0 + 0.15], [u + 0.35, v.y0 + 0.6], [u, v.y0 + 0.36]])) F.arCondicionado(cx + v.nz * u, v.y0 + 0.1, cz - v.nx * u, v.nx, v.nz);
    const w = v.larg + 0.35, q = w / 2 - 0.06; if (k % 9 === 4 && naParede(v, [-q, q].flatMap((s) => [[s, v.y1 + 0.39], [s, v.y1 - 0.25]]))) F.toldo(cx, v.y1 + 0.05, cz, v.nx, v.nz, w, CORES_TOLDO[k % 3]);
  });
  const escorre = vaos.filter((v) => naParede(v, [[-v.larg / 2, v.y0 - 0.9], [v.larg / 2, v.y0 - 0.9]]));

  /* Fio: só existe entre dois pinos e só quando nenhuma parede corta a barriga dele no meio. */
  let cortados = 0; const semAncora = [], ancoras = [], meio = (a, b, t, cai) => [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * t - (q === 1 ? cai * 4 * t * (1 - t) : 0));
  const passa = (a, b, cai) => { const p = [0, 0.25, 0.5, 0.75, 1].map((t) => meio(a, b, t, cai)); return p.slice(1).every((q, i) => S.livre(p[i], q, i && i < 3 ? 0.01 : 0.1)); };
  /* Braço de parede só é desenhado quando o primeiro fio chega nele. */
  const braco = (...a) => ({ pinos: F.suporte(...a, true), faz: () => F.suporte(...a) }), usa = (P) => { P.faz?.(); P.faz = null; };
  const amarra = (A, B, n, cai) => { if (!passa(A.pinos[0], B.pinos[0], cai) || !passa(A.pinos.at(-1), B.pinos.at(-1), cai)) { cortados++; return; } usa(A); usa(B); fios.feixe(A.pinos, B.pinos, leve ? Math.ceil(n / 2) : n, cai); };
  /* Âncora sem apoio não some calada: o nome dela sai em `semAncora`, separado do fio que uma parede cortou. */
  const pontos = {}, ancora = (nome, onde, ponto) => { if (ponto) { pontos[nome] = ponto; ancoras.push(onde); } else semAncora.push(nome); };
  postes.forEach(([x, z, alto, trafo, de = 3], k) => { const y = S.cai(x, z, de, de + 3); ancora(`p${k}`, [x, z], y !== null && { pinos: F.poste(x, y, z, alto, trafo) }); });
  prende.forEach(([x, y, z, dx, dz], k) => { const h = S.bate([x, y + 0.3, z], [dx, 0, dz], 6); ancora(`a${k}`, h && [h[0], h[2]], h && braco(h[0], y, h[2], -dx, -dz, 0.2)); });
  cruzetas.forEach(([x, y, z, nx, nz, trafo], k) => ancora(`c${k}`, [x, z], S.bate([x + nx * 0.5, y, z + nz * 0.5], [-nx, 0, -nz], 0.5) && { pinos: F.cruzeta(x, y, z, nx, nz, 0.12, trafo) }));
  for (const [a, b, n, cai] of liga) if (pontos[a] && pontos[b]) amarra(pontos[a], pontos[b], n, cai);
  for (const { a, b, queda } of ramais) fios.fio(a, b, queda, 0.007, 0.03);

  /* Frente de rua: um braço por prédio, todos na mesma linha, e o mesmo cabo passa por eles. O cano de esgoto desce ao lado. */
  const rua = lajes.filter((l) => l.fora && frente(l)), linha = (s) => Math.min(...rua.filter((l) => Math.sign(l.x) === s).map((l) => Math.abs(l.x) - l.w / 2)) - 0.18;
  for (const s of [-1, 1]) {
    const fila = rua.filter((l) => Math.sign(l.x) === s).sort((p, q) => p.z - q.z), eixo = fila.length ? linha(s) * s : 0;
    fila.forEach((l) => { const face = l.x - s * l.w / 2, z = l.z + l.d / 2 - 0.35, bate = (y) => { const h = S.bate([face - s * 0.3, y, z], [s, 0, 0], 0.5); return h && Math.abs(h[0] - face) < 0.06; }, topo = l.y - 0.25; let y = topo; while (y > 0.6 && bate(y - 0.4)) y -= 0.4; if (bate(topo) && topo - y > 2) F.cano(face, y, topo, z, -s, 0); });
    for (const y of alturasFrente) { let antes = null; for (const l of fila) { const h = y < l.y - 0.8 && S.bate([eixo, y + 0.3, l.z], [s, 0, 0], 1.4), p = h ? braco(h[0], y, h[2], -s, 0, Math.max(0.12, Math.abs(h[0] - eixo))) : null; if (antes && p) amarra(antes, p, 3, 0.28); antes = p; } }
  }
  const somado = extra?.({ F, fios, S, passa, leve, livre }) || [];
  const pecas = F.malha(`kf-pecas-${nome}`), fita = fios.malha(`kf-fios-${nome}`), agua = escorridos(escorre); for (const m of [pecas, fita, agua]) m.userData.kfEnfeite = true; mundo.root.add(pecas, fita, agua, ...somado);
  return { pecas, fita, lajes: lajes.length, vaos: vaos.length, cortados, semAncora, ancoras };
}
