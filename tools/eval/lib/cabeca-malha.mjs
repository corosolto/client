/* A cabeça na malha de um corpo do jogo, sem chapéu, e o elipsoide que a veste.
   `peleDaCabeca` diz QUAIS vértices são cabeça, com o corpo no idle sem arma (cabeça nivelada,
   mãos longe do rosto); `silhuetas` desenha esses mesmos vértices em qualquer outra pose. */

/** Todos os vértices posados do corpo, em metros no espaço do grupo, com o peso de skin da cabeça. */
function posar(THREE, m) {
  m.group.updateMatrixWorld(true);
  const modelo = m.group.children.find((o) => o.isObject3D && !o.isMesh);
  const skins = []; modelo.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); });
  if (!skins.length) throw new Error('sem SkinnedMesh');
  let ossoHead = null, ossoEnd = null;
  modelo.traverse((o) => {
    if (!o.isBone) return;
    if (!ossoHead && /^(mixamorig:?)?head$/i.test(o.name)) ossoHead = o;
    if (!ossoEnd && /^(mixamorig:?)?head_?end$|headtop/i.test(o.name)) ossoEnd = o;
  });
  if (!ossoHead) throw new Error('sem osso Head');
  const emGrupo = (o) => m.group.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
  const v = new THREE.Vector3();
  const comp = (a, i, k) => (k === 0 ? a.getX(i) : k === 1 ? a.getY(i) : k === 2 ? a.getZ(i) : a.getW(i));
  const P = [];        // todos os vértices posados [x,y,z], em espaço de grupo
  const W = [];        // peso de skin nos ossos da cabeça
  const WN = [];       // peso de skin em cabeça + pescoço
  const WB = [];       // peso de skin do braço à mão, que encosta na cabeça dos mascotes (et, gotinha)
  for (const sk of skins) {
    const desc = new Set(), pesc = new Set(), braco = new Set();
    sk.skeleton.bones.forEach((b, i) => { for (let p = b; p; p = p.parent) if (p === ossoHead) { desc.add(i); break; } });
    sk.skeleton.bones.forEach((b, i) => { if (desc.has(i) || b === ossoHead.parent || (b === ossoHead.parent?.parent && /neck/i.test(b.name))) pesc.add(i); });
    sk.skeleton.bones.forEach((b, i) => { for (let p = b; p; p = p.parent) if (/(left|right)arm$/i.test(p.name)) { braco.add(i); break; } });
    const si = sk.geometry.attributes.skinIndex, sw = sk.geometry.attributes.skinWeight;
    if (!si || !sw) continue;
    for (let i = 0; i < si.count; i++) {
      let w = 0, wn = 0, wb = 0;
      for (let k = 0; k < 4; k++) { const o = comp(si, i, k), q = comp(sw, i, k); if (desc.has(o)) w += q; if (pesc.has(o)) wn += q; if (braco.has(o)) wb += q; }
      sk.getVertexPosition(i, v); sk.localToWorld(v); m.group.worldToLocal(v);
      P.push([v.x, v.y, v.z]); W.push(w); WN.push(wn); WB.push(wb);
    }
  }
  return { P, W, WN, WB, hb: emGrupo(ossoHead), yEnd: ossoEnd ? emGrupo(ossoEnd).y : null };
}

/** Um booleano por vértice do corpo: entre o queixo e o topo do crânio, dentro da pegada do rosto. */
export function peleDaCabeca(THREE, m) {
  const { P, W, WN, WB, hb, yEnd } = posar(THREE, m);
  const qs = (arr, p) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))]; };
  const PC = P.filter((_, i) => W[i] >= 0.5);   // vértices de cabeça pelo skin
  if (PC.length < 50) throw new Error(`cabeça com ${PC.length} vértices, não sei medir`);
  const yMax = Math.max(...PC.map((p) => p[1]));
  /* TOPO DO CRÂNIO = osso `head_end`: nos chapéus ele fica no crânio, abaixo da copa
     (sertanejo 1,616 × malha 1,690; lampião 1,617 × 1,715). Osso abaixo do `Head` ou 12 cm+
     abaixo do vértice mais alto (punk: 1,389 × 1,707) não é crânio: vale a malha. */
  const fimOk = yEnd != null && yEnd > hb.y + 0.04 && yEnd <= yMax + 0.005 && yEnd >= yMax - 0.12;
  // head_end quebrado lá embaixo (punk): crânio = osso Head + 0,253 m, a mediana de
  // (head_end − Head) dos 60 personagens com osso bom — senão o moicano vira testa.
  const fimBaixo = yEnd != null && yEnd < yMax - 0.12;
  const topo = fimOk ? yEnd : fimBaixo ? Math.min(yMax, hb.y + 0.253) : yMax;
  const hTopo = topo - hb.y;
  /* PEGADA DA CABEÇA: em cada fatia de 1 cm da faixa do rosto (10–60% entre o osso `Head`
     e o topo) mede largura e profundidade da pele de cabeça; vale a MEDIANA das fatias
     +10%. Aba de chapéu, viseira e moicano ocupam poucas fatias e não movem a mediana. */
  const fatias = [];
  const lado = (f) => { const xs = f.map((p) => p[0]), zs = f.map((p) => p[2]); return [qs(xs, 0.02), qs(xs, 0.98), qs(zs, 0.02), qs(zs, 0.98)]; };
  for (let y = hb.y + 0.1 * hTopo; y <= hb.y + 0.6 * hTopo; y += 0.01) {
    const f = PC.filter((p) => p[1] >= y && p[1] < y + 0.01);
    if (f.length >= 6) fatias.push(lado(f));
  }
  if (fatias.length < 3) {   // cabeça de poucos polígonos (dollynho, punk): a faixa inteira vira uma fatia
    const f = PC.filter((p) => p[1] >= hb.y + 0.1 * hTopo && p[1] <= hb.y + 0.6 * hTopo);
    if (f.length < 6) throw new Error('faixa do rosto sem pele de cabeça, não sei medir');
    fatias.push(lado(f));
  }
  const mf = (k) => qs(fatias.map((f) => f[k]), 0.5);
  const meio = (a, b) => [(a + b) / 2, (b - a) / 2 * 1.1];
  const [cxF, hxF] = meio(mf(0), mf(1)), [czF, hzF] = meio(mf(2), mf(3));
  const [xA, xB, zA, zB] = [cxF - hxF, cxF + hxF, czF - hzF, czF + hzF];
  /* QUEIXO pela GEOMETRIA, não pelo skin: na linha do meio do rosto, descendo da testa, o
     queixo é onde a frente da pele de cabeça+pescoço recua 7 cm atrás do ponto mais à
     frente já visto (nariz). Só conta pele dentro da pegada: aba de chapéu na frente do
     rosto fingia ser o nariz (sertanejo). Mão e arma na frente do peito não contam. */
  const PN = P.filter((p, i) => WN[i] >= 0.5 && p[2] <= zB + 0.02 && Math.abs(p[0] - cxF) < 0.04);
  const frenteZ = (y) => { let z = null; for (const p of PN) if (p[1] >= y && p[1] < y + 0.01 && (z == null || p[2] > z)) z = p[2]; return z; };
  let queixo = null, zMax = -Infinity;
  for (let y = hb.y + 0.5 * hTopo; y > hb.y - 0.3; y -= 0.01) {
    const z = frenteZ(y);
    if (z != null) zMax = Math.max(zMax, z);
    if (zMax > -Infinity && (z == null || z < zMax - 0.07)) { queixo = y + 0.01; break; }
  }
  // O queixo nunca fica acima do osso `Head` (a junta do pescoço com o crânio): aba de
  // chapéu e cabelo armado na frente do rosto fazem o recuo aparecer cedo (sertanejo, bonzo).
  queixo = queixo == null ? hb.y : Math.min(queixo, hb.y);
  return P.map((p, i) => WB[i] < 0.5 && p[1] >= queixo && p[1] <= topo && p[0] >= xA && p[0] <= xB && p[2] >= zA && p[2] <= zB);
}

const RES = 0.01;   // silhuetas em linhas de 1 cm
/* Contorno = casco convexo dos vértices, porque quem olha de fora vê o contorno e a malha é aberta
   (nuca do reggae some sob o cabelo). Preencher linha a linha, como até 26/12, só fecha o crânio
   com a cabeça nivelada; mirando ela inclina uns 25°. */
function contorno(pts) {
  const ps = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const meia = (l) => l.reduce((h, p) => {
    while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) <= (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0])) h.pop();
    h.push(p); return h;
  }, []);
  const casco = [...meia(ps).slice(0, -1), ...meia(ps.reverse()).slice(0, -1)];
  const ys = casco.map((p) => p[1]), us = casco.map((p) => p[0]);
  const u0 = Math.min(...us), y0 = Math.min(...ys), h = Math.max(1, Math.round((Math.max(...ys) - y0) / RES)), lin = [];
  for (let j = 0; j < h; j++) {
    const y = y0 + (j + 0.5) * RES, x = [];
    casco.forEach((p, i) => { const q = casco[(i + 1) % casco.length]; if ((p[1] <= y) !== (q[1] <= y)) x.push(p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1])); });
    lin.push([Math.min(...x), Math.max(...x)]);
  }
  return { u0, u1: Math.max(...us), y0, lin };
}

/** A cabeça vista de frente (x-y) e de lado (z-y) na pose atual, e o queixo e o topo nessa pose. */
export function silhuetas(THREE, m, pele) {
  const ps = posar(THREE, m).P.filter((_, i) => pele[i]), ys = ps.map((p) => p[1]);
  return { queixo: Math.min(...ys), topo: Math.max(...ys), frente: contorno(ps.map((p) => [p[0], p[1]])), lado: contorno(ps.map((p) => [p[2], p[1]])) };
}

/** O ponto (u, y) cai na silhueta? */
export const naSilhueta = (m, u, y) => { const l = m.lin[Math.floor((y - m.y0) / RES)]; return !!l && u >= l[0] && u <= l[1]; };
/** Os centros dos quadrados de 1 cm que cobrem a silhueta. */
export const pixels = (m) => m.lin.flatMap(([a, b], j) => Array.from({ length: Math.max(1, Math.round((b - a) / RES)) }, (_, i) => [a + (i + 0.5) * RES, m.y0 + (j + 0.5) * RES]));

/* IoU da silhueta com a elipse por comprimento de linha e não por pixel: sem degrau, o ajuste não
   pula 1,5 cm quando a respiração do corpo troca um pixel de lado. */
function iou(m, cu, cy, ru, ry) {
  let inter = 0, area = 0;
  m.lin.forEach(([a, b], j) => {
    const t = (m.y0 + (j + 0.5) * RES - cy) / ry;
    area += b - a;
    if (Math.abs(t) < 1) { const meia = ru * Math.sqrt(1 - t * t); inter += Math.max(0, Math.min(b, cu + meia) - Math.max(a, cu - meia)); }
  });
  return inter * RES / ((area - inter) * RES + Math.PI * ru * ry);
}

const PASSOS = [[0], [1], [2], [3], [4], [5], ...[[0, 3], [1, 5], [2, 4]].flatMap(([c, r]) => [[c, r, 1], [c, r, -1]])];
/** Elipsoide que maximiza a IoU média das duas silhuetas; semieixos entre 0,8 e 1,2× a caixa. */
export function ajustar(r) {
  const { frente: F, lado: S } = r, [x0, x1, z0, z1] = [F.u0, F.u1, S.u0, S.u1];
  const base = [(x0 + x1) / 2, (z0 + z1) / 2, (r.queixo + r.topo) / 2, (x1 - x0) / 2, (r.topo - r.queixo) / 2, (z1 - z0) / 2];
  const cabe = (p) => p.every((v, i) => (i < 3 ? Math.abs(v - base[i]) <= 0.03 : v >= 0.8 * base[i] && v <= 1.2 * base[i]));
  const nota = (p) => (iou(F, p[0], p[2], p[3], p[4]) + iou(S, p[1], p[2], p[5], p[4])) / 2;
  let p = base, v = nota(p);
  for (let passo = 0.016; passo >= 0.0005; passo /= 2) {
    for (let andou = true; andou;) {
      andou = false;
      // um eixo por vez, e centro e semieixo juntos: só um lado do contorno anda
      for (const [i, j, k] of PASSOS) for (const d of [passo, -passo]) {
        const q = p.slice(); q[i] += d; if (k) q[j] += k * d;
        if (!cabe(q)) continue;
        const n = nota(q);
        if (n > v + 1e-9) { p = q; v = n; andou = true; }
      }
    }
  }
  const [l, f, y, rx, ry, rz] = p;
  return { y, f, l, rx, ry, rz };
}
