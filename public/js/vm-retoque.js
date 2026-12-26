// Limpeza da arma paga em 1ª pessoa: letreiro, branco estourado e peça de recarga à mostra.
// O GLB licenciado fica como veio; o conserto é na memória. Régua: tools/eval/vm-retoque-check.mjs.
import * as THREE from 'three';

// Coordenadas em pixels de um atlas de 1024; valem para cor e aspereza do mesmo material.
export const RETOQUES = Object.freeze({
  CoroSolto_Utility_flash_flashbang_body: [
    { op: 'espelho', x: [36, 412], banda: [562, 664], y: [296, 1012] },
  ],
  CoroSolto_Utility_he_grenade_m67: [
    { op: 'anel', centro: [260, 598], raio: [194, 254], fator: 4 / 3, xMax: 1024 },
    { op: 'anel', centro: [924, 488], raio: [342, 402], fator: 1.25, xMax: 922 },
    { op: 'copia', de: [410, 868, 116, 94], para: [550, 868, 116, 94], borda: 8 },
  ],
  CoroSolto_Utility_smoke_grenade_m18: [
    { op: 'copia', de: [96, 560, 224, 220], para: [96, 240, 224, 220], borda: 14 },
    { op: 'copia', de: [414, 560, 66, 330], para: [414, 190, 66, 330], borda: 10 },
    { op: 'copia', de: [664, 86, 70, 86], para: [748, 86, 142, 86], borda: 8 },
  ],
  'CoroSolto_MP_tavor Material': [
    { op: 'teto', caixa: [718, 320, 140, 590], cor: [70, 71, 73], ganho: 0.22, so: 'map' },
  ],
});

const BASE = 1024;
const preso = (v, a, b) => Math.min(b, Math.max(a, v));

function areaDe(o) {
  if (o.op === 'espelho') return [o.x[0], o.y[0], o.x[1], o.y[1]];
  if (o.op === 'anel') return [o.centro[0] - o.raio[1], o.centro[1] - o.raio[1], Math.min(o.xMax, o.centro[0] + o.raio[1]), o.centro[1] + o.raio[1]];
  const [x, y, w, h] = o.op === 'copia' ? o.para : o.caixa;
  return [x, y, x + w, y + h];
}

// De onde sai o pixel (x, y) da base e quanto ele cobre; null = fica como está.
function origemDe(o, x, y) {
  if (o.op === 'espelho') {
    const [a, b] = o.banda, faixa = b - a;
    if (y >= a && y < b) return null;
    const volta = (((y - a) % (2 * faixa)) + 2 * faixa) % (2 * faixa);
    return [x, a + (volta < faixa ? volta : 2 * faixa - 1 - volta), preso((Math.min(x - o.x[0], o.x[1] - x)) / 8, 0, 1)];
  }
  if (o.op === 'anel') {
    const dx = x - o.centro[0], dy = y - o.centro[1], r2 = dx * dx + dy * dy;
    if (r2 < o.raio[0] ** 2 || r2 > o.raio[1] ** 2) return null;
    return [o.centro[0] + dx / o.fator, o.centro[1] + dy / o.fator, preso((Math.sqrt(r2) - o.raio[0]) / 6, 0, 1)];
  }
  const [sx, sy, sw, sh] = o.de, [dx, dy, dw, dh] = o.para, u = x - dx, v = y - dy;
  return [sx + (u * sw) / dw, sy + (v * sh) / dh, preso(Math.min(u, v, dw - u, dh - v) / o.borda, 0, 1)];
}

/* Puro (sem DOM): `data` RGBA de w×h muda no lugar. */
export function retocarPixels(data, w, h, ops) {
  const k = w / BASE;
  const antes = ops.some((o) => o.op !== 'teto') ? data.slice() : null;   // nenhuma origem cai no destino de outra
  for (const o of ops) {
    const [x0, y0, x1, y1] = areaDe(o).map((v) => Math.round(v * k));
    for (let y = Math.max(0, y0); y < Math.min(h, y1); y += 1) {
      for (let x = Math.max(0, x0); x < Math.min(w, x1); x += 1) {
        const d = (y * w + x) * 4;
        if (o.op === 'teto') {
          for (let c = 0; c < 3; c += 1) {
            const sobra = data[d + c] - o.cor[c];
            if (sobra > 0) data[d + c] = o.cor[c] + sobra * o.ganho;
          }
          continue;
        }
        const de = origemDe(o, (x + 0.5) / k, (y + 0.5) / k);
        if (!de) continue;
        const s = (preso(Math.floor(de[1] * k), 0, h - 1) * w + preso(Math.floor(de[0] * k), 0, w - 1)) * 4;
        for (let c = 0; c < 3; c += 1) data[d + c] = antes[d + c] + (antes[s + c] - antes[d + c]) * de[2];
      }
    }
  }
  return data;
}

function retocarTextura(texture, ops) {
  const img = texture?.image;
  if (!img?.width) return;
  const tela = document.createElement('canvas');
  tela.width = img.width; tela.height = img.height;
  const ctx = tela.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, tela.width, tela.height);
  retocarPixels(pixels.data, tela.width, tela.height, ops);
  ctx.putImageData(pixels, 0, 0);
  texture.image = tela;
  texture.needsUpdate = true;
}

// Peças que saíam brancas na tela: alumínio cinza acetinado e inox acetinado (armas/*/arte.jpg).
export const CORES = Object.freeze({
  m4: { CoroSolto_mag: { color: 0x5a5955, roughness: 0.46, metalness: 0.55 } },
  revolver38: { CoroSolto_chrome: { color: 0x746f68, roughness: 0.36, metalness: 0.9 } },
});

const respiro = () => new Promise((ok) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(ok, { timeout: 120 }) : setTimeout(ok, 0)));
/* Uma textura por folga do quadro (até 12 ms cada no Mac); quem espera a promessa nunca mostra
   o letreiro. Sem canvas (Node) o GLB passa intacto. */
export async function limparTexturas(raiz) {
  if (typeof document === 'undefined') return raiz;
  const fila = new Map();
  raiz.traverse(({ material }) => {
    const ops = RETOQUES[material?.name];
    if (!ops) return;
    for (const [mapa, lista] of [['map', ops], ['roughnessMap', ops.filter((o) => o.so !== 'map')]]) {
      const t = material[mapa];
      if (t && lista.length && !t.userData.retoque) { t.userData.retoque = true; fila.set(t, lista); }
    }
  });
  for (const [t, ops] of fila) {
    await respiro();
    try { retocarTextura(t, ops); } catch (erro) { console.warn(`[vm-retoque] ${t.name || 'textura'} ficou sem limpeza`, erro); }
  }
  return raiz;
}

export function limparMaterial(material, weaponId = '') {
  const cor = material?.userData?.vmKit ? null : CORES[weaponId]?.[material?.name];
  if (cor) {
    material.color.copy(new THREE.Color(cor.color));
    material.roughness = cor.roughness;
    material.metalness = cor.metalness;
  }
  return material;
}

// Pente em caixa com normal arredondada vira degradê: cada face plana recebe a própria normal.
export const FACES = Object.freeze({ 'CoroSolto_MP_tavor Material': [718 / BASE, 320 / BASE, 858 / BASE, 910 / BASE] });
export function aplainarFaces(mesh) {
  const caixa = FACES[mesh.material?.name], g = mesh.geometry, uv = g?.attributes?.uv, normal = g?.attributes?.normal;
  if (!caixa || !uv || !normal || g.userData.facesPlanas) return false;
  const p = g.attributes.position, index = g.index, soma = new Map(), n = index ? index.count : p.count;
  const dentro = (i) => uv.getX(i) >= caixa[0] && uv.getX(i) <= caixa[2] && uv.getY(i) >= caixa[1] && uv.getY(i) <= caixa[3];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < n; t += 3) {
    const v = [0, 1, 2].map((k) => (index ? index.getX(t + k) : t + k));
    if (!v.every(dentro)) continue;
    a.fromBufferAttribute(p, v[0]); b.fromBufferAttribute(p, v[1]).sub(a); c.fromBufferAttribute(p, v[2]).sub(a);
    b.cross(c);
    for (const i of v) soma.set(i, (soma.get(i) || new THREE.Vector3()).add(b));
  }
  for (const [i, v] of soma) { v.normalize(); normal.setXYZ(i, v.x, v.y, v.z); }
  normal.needsUpdate = true;
  g.userData.facesPlanas = true;
  return soma.size > 0;
}

// Clipe do Kar98K emprestado como munição da recarga: em repouso fica solto, fora da arma.
const PECA_DE_RECARGA = Object.freeze({ carbine: 'CoroSolto_M_Kar98K_Clip', sks: 'CoroSolto_M_Kar98K_Clip' });
export function mostrarPecaDeRecarga(entry, mostra) {
  const nome = PECA_DE_RECARGA[entry?.key?.startsWith('fab#') ? entry.key.slice(4) : ''];
  if (!nome) return;
  for (const mesh of entry.weaponMeshes) if (mesh.material?.name === nome) mesh.visible = mostra;
}
