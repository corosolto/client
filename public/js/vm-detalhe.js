// Modelagem que falta na arma da fábrica: cabeça de rebite, parafuso, pino, bucha e caixa de quina
// curva, mais silhueta redonda onde a malha é facetada. Tabela em data/vmdetalhe.js; régua: eval:vm-detalhe.
import * as THREE from 'three';
import { VM_DETALHE, VM_DETALHE_TETO } from './data/vmdetalhe.js';

const SOLDA = 2e4;
// Metros. FUNDO: saia que entra na chapa. Erro abaixo do mínimo não se vê; acima do máximo já não é curva.
const FUNDO = 0.0012, ERRO_MIN = 4e-5, ERRO_MAX = 0.0022;
const PLANO = 0.72;   // parte da área que faz uma face chata mandar na normal do vértice

/* Cada lado: eixo que sai da chapa e os dois eixos do desenho, no espaço da arma (X cano, Y topo, Z direita). */
const LADOS = {
  esq: [[0, 0, -1], [1, 0, 0], [0, 1, 0]],
  dir: [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  tras: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  topo: [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
};
// Perfil de torno: [raio, altura], os dois em fração da peça; altura negativa vira a saia.
const PERFIL = {
  rebite: [[1, -1], [1, 0.35], [0.72, 0.86], [0, 1]],
  pino: [[1, -1], [1, 0.66], [0.84, 1], [0, 1]],
  bucha: [[1, -1], [1, 0.66], [0.86, 1], [0.58, 1], [0.48, 0.25], [0, 0.25]],
};

/* Triângulos da peça em volta da origem: [u, v, altura] por canto, contra o relógio visto de fora. */
export function pecaDeDetalhe({ tipo, r = 0, h, w = 0, a = 0, canto = 0, giro = 0 }) {
  const out = [], tri = (p, q, s) => out.push(p, q, s), alt = (f) => (f < 0 ? -FUNDO : f * h);
  const anel = (pontos, b0, b1) => { for (let i = 0; i < pontos[b0].length; i += 1) { const j = (i + 1) % pontos[b0].length; tri(pontos[b0][i], pontos[b0][j], pontos[b1][j]); tri(pontos[b0][i], pontos[b1][j], pontos[b1][i]); } };
  const tampa = (borda) => { for (let i = 1; i < borda.length - 1; i += 1) tri(borda[0], borda[i], borda[i + 1]); };
  if (tipo === 'caixa') {
    const passos = canto > 0.0012 ? 3 : 2, contorno = (recuo, z) => {
      const pts = [], c = Math.max(canto - recuo, canto * 0.4), W = w / 2 - recuo, A = a / 2 - recuo;
      for (let q = 0; q < 4; q += 1) for (let i = 0; i < passos; i += 1) {
        const g = ((q + i / (passos - 1)) * Math.PI) / 2, sx = q === 0 || q === 3 ? 1 : -1, sy = q < 2 ? 1 : -1;
        pts.push([sx * (W - c) + Math.cos(g) * c, sy * (A - c) + Math.sin(g) * c, z]);
      }
      return pts;
    }, b = Math.min(h * 0.45, Math.min(w, a) * 0.22), camadas = [contorno(0, -FUNDO), contorno(0, h - b), contorno(b, h)];
    anel(camadas, 0, 1); anel(camadas, 1, 2); tampa(camadas[2]);
  } else {
    const n = r > 0.0045 ? 16 : 12, roda = (f, z) => Array.from({ length: n }, (_, i) => { const g = ((i + 0.5) / n) * Math.PI * 2; return [Math.cos(g) * r * f, Math.sin(g) * r * f, alt(z)]; });
    const fenda = tipo === 'parafuso', camadas = (fenda ? PERFIL.pino : PERFIL[tipo]).filter(([f]) => f > 0).map(([f, z]) => roda(f, z));
    for (let i = 0; i + 1 < camadas.length; i += 1) anel(camadas, i, i + 1);
    const topo = camadas.at(-1);
    if (!fenda) tampa(topo);
    else {
      // Fenda no eixo u: duas meias-luas em cima, chão rebaixado e quatro paredes.
      const m = n / 2, baixo = topo.map(([x, y]) => [x, y, h * 0.35]);
      for (const k of [0, m]) {
        tampa(topo.slice(k, k + m));
        tri(topo[k], topo[k + m - 1], baixo[k + m - 1]); tri(topo[k], baixo[k + m - 1], baixo[k]);
        const p = (k + m - 1) % n, q = (k + m) % n;
        tri(topo[p], baixo[q], baixo[p]); tri(topo[p], topo[q], baixo[q]);
      }
      tampa([baixo[0], baixo[m - 1], baixo[m], baixo[n - 1]]);
    }
  }
  const [c, s] = [Math.cos(giro), Math.sin(giro)];
  return out.map(([x, y, z]) => [x * c - y * s, x * s + y * c, z]);
}

/* Primeira chapa que a peça encontra vindo de fora; devolve altura, malha e canto mais perto (osso). */
export function assentar(malhas, [eixo, eu, ev], u, v) {
  const n = eixo.findIndex((x) => x), s = eixo[n], iu = eu.indexOf(1), iv = ev.indexOf(1);
  let melhor = null;
  malhas.forEach(({ P }, malha) => {
    for (let o = 0; o < P.length; o += 9) {
      const au = P[o + iu] - u, av = P[o + iv] - v, bu = P[o + 3 + iu] - u, bv = P[o + 3 + iv] - v, cu = P[o + 6 + iu] - u, cv = P[o + 6 + iv] - v;
      const wa = bu * cv - bv * cu, wb = cu * av - cv * au, wc = au * bv - av * bu, soma = wa + wb + wc;
      if (Math.abs(soma) < 1e-14 || Math.min(wa * soma, wb * soma, wc * soma) < 0) continue;
      const alto = s * (P[o + n] * wa + P[o + 3 + n] * wb + P[o + 6 + n] * wc) / soma;
      if (!melhor || alto > melhor.alto) melhor = { alto, malha, canto: o / 3 };
    }
  });
  return melhor;
}

const chaveDe = (P, k) => (Math.round(P[k * 3] * SOLDA) + 5e4) * 1e10 + (Math.round(P[k * 3 + 1] * SOLDA) + 5e4) * 1e5 + Math.round(P[k * 3 + 2] * SOLDA) + 5e4;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* Meio curvo de cada aresta da malha: na superfície lisa pela normal das pontas, na quina viva pela
   tangente do contorno. Chapa plana e canto reto dão desvio zero. */
export function desvios({ P }, vinco) {
  const n = P.length / 3, ids = new Uint32Array(n), pontos = new Map(), pos = [];
  for (let k = 0; k < n; k += 1) {
    const c = chaveDe(P, k);
    if (!pontos.has(c)) { pontos.set(c, pos.length); pos.push([P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]); }
    ids[k] = pontos.get(c);
  }
  const face = [], area = [], leque = pos.map(() => []), arestas = new Map();
  for (let t = 0; t < n / 3; t += 1) {
    const [a, b, c] = [0, 1, 2].map((e) => pos[ids[t * 3 + e]]), u = sub(b, a), w = sub(c, a);
    const x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    area.push(Math.hypot(...x)); face.push(unit(x));
    for (let e = 0; e < 3; e += 1) {
      const k = t * 3 + e, p = ids[k], q = ids[t * 3 + ((e + 1) % 3)];
      leque[p].push(k);
      if (p === q) continue;
      const chave = Math.min(p, q) * 1e6 + Math.max(p, q), lista = arestas.get(chave);
      if (lista) lista.push(k); else arestas.set(chave, [k]);
    }
  }
  const normal = (p, t) => {   // chapa dominante manda sozinha: chanfro ao lado não entorta a face
    const grupos = [];
    let total = 0;
    for (const k of leque[p]) {
      const u = (k / 3) | 0;
      if (dot(face[t], face[u]) < vinco) continue;
      total += area[u];
      const g = grupos.find((x) => dot(face[x.u], face[u]) > 0.9995);
      if (g) g.a += area[u]; else grupos.push({ u, a: area[u] });
    }
    const maior = grupos.reduce((x, y) => (y.a > x.a ? y : x), grupos[0]);
    if (!maior || maior.a > total * PLANO) return face[maior ? maior.u : t];
    return unit(grupos.reduce((s, g) => s.map((x, i) => x + face[g.u][i] * g.a), [0, 0, 0]));
  };
  const vivas = pos.map(() => []);
  for (const [chave, l] of arestas) if (l.length === 2 && dot(face[(l[0] / 3) | 0], face[(l[1] / 3) | 0]) < vinco) {
    const p = Math.floor(chave / 1e6), q = chave % 1e6;
    vivas[p].push(q); vivas[q].push(p);
  }
  const tangente = (p, q) => {   // direção do contorno em p, indo para q
    const reta = sub(pos[q], pos[p]), L = Math.hypot(...reta);
    if (vivas[p].length !== 2) return null;
    const volta = sub(pos[p], pos[vivas[p][0] === q ? vivas[p][1] : vivas[p][0]]), M = Math.hypot(...volta);
    if (dot(reta, volta) < 0.3 * L * M) return null;   // vira mais de 72 graus: é canto
    if (L > 2.5 * M) return unit(reta);
    if (M > 2.5 * L) return unit(volta);
    return unit([0, 1, 2].map((i) => reta[i] + volta[i]));
  };
  const saida = [];
  for (const [chave, l] of arestas) {
    if (l.length !== 2) continue;
    const p = Math.floor(chave / 1e6), q = chave % 1e6, a = pos[p], b = pos[q], reta = sub(b, a), L = Math.hypot(...reta);
    let d;
    if (dot(face[(l[0] / 3) | 0], face[(l[1] / 3) | 0]) < vinco) {
      const r = unit(reta), tp = tangente(p, q) || r, tq = (tangente(q, p) || r.map((x) => -x)).map((x) => -x);
      d = [0, 1, 2].map((i) => ((tp[i] - tq[i]) * L) / 8);
    } else {
      const t = (l[0] / 3) | 0, na = normal(p, t), nb = normal(q, t), ea = dot(reta, na), eb = -dot(reta, nb);
      d = [0, 1, 2].map((i) => -(ea * na[i] + eb * nb[i]) / 8);
    }
    const erro = Math.hypot(...d);
    if (erro > ERRO_MIN && erro < ERRO_MAX && erro < L * 0.3) saida.push({ lados: l, meio: [0, 1, 2].map((i) => (a[i] + b[i]) / 2 + d[i]), erro });
  }
  return saida;
}

/* Corta as arestas marcadas; cada triângulo vira 2, 3 ou 4 e os dois lados usam o mesmo ponto. */
export function cortar({ P, S, W, U }, marcadas) {
  const n = P.length / 3, meio = new Map();
  for (const { lados, meio: m } of marcadas) for (const k of lados) meio.set(k, m);
  const novo = { P: [], S: [], W: [], U: [] };
  const canto = (k) => ({ p: [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], s: S.slice(k * 4, k * 4 + 4), w: W.slice(k * 4, k * 4 + 4), u: U.slice(k * 2, k * 2 + 2) });
  const entre = (a, b, m) => { const igual = a.s.every((x, i) => x === b.s[i]); return { p: m, s: a.s, w: igual ? a.w.map((x, i) => (x + b.w[i]) / 2) : a.w, u: a.u.map((x, i) => (x + b.u[i]) / 2) }; };
  const poe = (...cs) => { for (const c of cs) { novo.P.push(...c.p); novo.S.push(...c.s); novo.W.push(...c.w); novo.U.push(...c.u); } };
  for (let t = 0; t < n; t += 3) {
    const c = [canto(t), canto(t + 1), canto(t + 2)], m = [0, 1, 2].map((e) => (meio.has(t + e) ? entre(c[e], c[(e + 1) % 3], meio.get(t + e)) : null)), quantos = m.filter(Boolean).length;
    if (quantos === 0) poe(...c);
    else if (quantos === 3) poe(c[0], m[0], m[2], m[0], c[1], m[1], m[2], m[1], c[2], m[0], m[1], m[2]);
    else if (quantos === 1) { const e = m.findIndex(Boolean); poe(c[e], m[e], c[(e + 2) % 3], m[e], c[(e + 1) % 3], c[(e + 2) % 3]); }
    else { const e = (m.findIndex((x) => !x) + 1) % 3, f = (e + 1) % 3, g = (e + 2) % 3; poe(m[e], c[f], m[f], c[e], m[e], m[f], c[e], m[f], c[g]); }
  }
  return novo;
}

/* Arestas mais facetadas primeiro, medidas pelo ângulo que ocupam para quem joga, até gastar o orçamento. */
export async function arredondar(malhas, olho, orcamento, vinco, respiro = () => {}) {
  let sobra = orcamento;
  for (const parte of [0.62, 1]) {
    const fila = [];
    for (const [i, m] of malhas.entries()) {
      await respiro();
      for (const d of desvios(m, vinco)) fila.push({ ...d, i, peso: d.erro / (0.08 + Math.hypot(...sub(d.meio, olho))) * (d.meio[2] > 0.004 ? 0.35 : 1) });
    }
    const corte = fila.sort((a, b) => b.peso - a.peso).slice(0, Math.floor((sobra * parte) / 2));
    if (!corte.length) break;
    for (const [i, m] of malhas.entries()) { await respiro(); Object.assign(m, cortar(m, corte.filter((d) => d.i === i))); }
    sobra -= corte.length * 2;
  }
  return orcamento - sobra;
}

const lerAtributo = (a, k, c) => (a.isInterleavedBufferAttribute ? a.data.array[k * a.data.stride + a.offset + c] : a.array[k * a.itemSize + c]);
export function miraDaArma(scene, mesh, base) {
  const mira = scene.getObjectByName('SOCKET_FAB_SIGHT');
  return mira.position.clone().applyMatrix4(mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(mira.parent)].clone().invert()).applyMatrix4(base);
}

/* Devolve uma geometria por malha, com as peças da tabela e a silhueta refeita; null = arma sem modelagem.
   No celular (`leve`) só entram as peças: a faceta não aparece naquele tamanho. */
export async function modelar(scene, alvo, weaponId, base, { leve = false, respiro = () => {} } = {}) {
  const ficha = VM_DETALHE[weaponId];
  if (!ficha) return null;
  const mira = miraDaArma(scene, alvo[0], base), v = new THREE.Vector3(), volta = base.clone().invert();
  const malhas = alvo.map(({ geometry: { attributes: at, index } }) => {
    const n = index ? index.count : at.position.count, m = { P: [], S: [], W: [], U: [] };
    for (let i = 0; i < n; i += 1) {
      const k = index ? index.getX(i) : i;
      v.fromBufferAttribute(at.position, k).applyMatrix4(base).sub(mira);
      m.P.push(v.x, v.y, v.z);
      for (let c = 0; c < 4; c += 1) { m.S.push(lerAtributo(at.skinIndex, k, c)); m.W.push(lerAtributo(at.skinWeight, k, c)); }
      for (let c = 0; c < 2; c += 1) m.U.push(at.uv ? lerAtributo(at.uv, k, c) : 0);
    }
    return m;
  });
  const extras = malhas.map(() => ({ P: [], S: [], W: [], U: [] }));
  let feitas = 0, soltas = 0;
  for (const p of ficha.pecas) for (const lado of p.lados) {
    await respiro();
    const eixos = LADOS[lado], chao = assentar(malhas, eixos, p.em[0], p.em[1]), destino = alvo.findIndex((m) => m.material.name === p.material);
    if (!chao || destino < 0) { soltas += 1; continue; }   // GLB trocado: a arma entra sem essa peça
    const de = malhas[chao.malha], cantos = pecaDeDetalhe(p), x = extras[destino];
    const direto = dot([eixos[1][1] * eixos[2][2] - eixos[1][2] * eixos[2][1], eixos[1][2] * eixos[2][0] - eixos[1][0] * eixos[2][2], eixos[1][0] * eixos[2][1] - eixos[1][1] * eixos[2][0]], eixos[0]) > 0;
    for (let t = 0; t < cantos.length; t += 3) for (const e of direto ? [0, 1, 2] : [0, 2, 1]) {
      const [cu, cv, cz] = cantos[t + e];
      for (let i = 0; i < 3; i += 1) x.P.push(eixos[1][i] * (p.em[0] + cu) + eixos[2][i] * (p.em[1] + cv) + eixos[0][i] * (chao.alto + cz));
      for (let i = 0; i < 4; i += 1) { x.S.push(de.S[chao.canto * 4 + i]); x.W.push(de.W[chao.canto * 4 + i]); }
      x.U.push(0, 0);
    }
    feitas += cantos.length / 3;
  }
  const redondos = leve ? 0 : await arredondar(malhas, ficha.olho, Math.max(0, VM_DETALHE_TETO - feitas), ficha.vinco, respiro);
  const geometrias = malhas.map((m, i) => {
    const P = [...m.P, ...extras[i].P], g = new THREE.BufferGeometry(), { skinIndex, skinWeight } = alvo[i].geometry.attributes;
    for (let k = 0; k < P.length; k += 3) { v.fromArray(P, k).add(mira).applyMatrix4(volta); v.toArray(P, k); }
    const tipo = (a) => (a.isInterleavedBufferAttribute ? a.data.array : a.array).constructor;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new (tipo(skinIndex))([...m.S, ...extras[i].S]), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new (tipo(skinWeight))([...m.W, ...extras[i].W]), 4, skinWeight.normalized));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([...m.U, ...extras[i].U]), 2));
    g.userData.miudas = m.P.length / 3;   // daqui em diante os cantos são de peça pequena
    return g;
  });
  return { geometrias, triangulos: { pecas: feitas, redondos }, soltas };
}
