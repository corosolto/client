/* Encontro com o chão: sombra curta encostada na base das peças, depois terra e areia que se desfazem. Uma malha só. */
import * as THREE from 'three';
import { semFolga } from './map_brasilia_hd_chao.js';

/* Metros: até onde a faixa alcança, quanto entra debaixo da peça e a altura sobre o piso. Seis milímetros separam bem até no fim da praça. */
export const ALCANCE = 0.5;
const DENTRO = 0.05, ACIMA = 0.006, NA_RUA = 0.022, TODOS = 'onls';

/* Pegada: centro, meia largura, meio fundo, giro e raio de quem é redondo. `lados` diz as faces (o, n, l, s) que encostam em piso. */
const daCaixa = (c, lados = TODOS) => {
  const mx = (c.x0 + c.x1) / 2, mz = (c.z0 + c.z1) / 2, g = c.giro, cos = Math.cos(g?.ang || 0), sin = Math.sin(g?.ang || 0), lx = g ? mx - g.cx : 0, lz = g ? mz - g.cz : 0;
  return { x: g ? g.cx + lx * cos + lz * sin : mx, z: g ? g.cz - lx * sin + lz * cos : mz, hx: (c.x1 - c.x0) / 2, hz: (c.z1 - c.z0) / 2, ang: g?.ang || 0, raio: 0, y: ACIMA, lados };
};

export function pegadasDaPraca(lugares) {
  const por = Object.fromEntries(lugares.map((l) => [l.id, l])), chao = (c) => c.y0 === 0, saida = [], poe = (lista, lados) => { for (const c of lista) saida.push(daCaixa(c, lados)); };
  /* O módulo do muro tem 50 cm, seja qual for a espessura da tabela. */
  for (const c of por['muro-granito'].colisores) { const p = daCaixa(c); if (p.hx > p.hz) p.hz = 0.25; else p.hx = 0.25; saida.push(p); }
  for (const id of ['barreira', 'canteiro', 'guarita', 'sebes', 'pombal', 'museu-cidade', 'barraca']) poe(por[id].colisores.filter(chao));
  poe(por.luminaria.colisores.filter((c) => c.y1 < 1)); poe(por.banco.volumes.filter(chao)); poe(por.acrescimos.volumes.filter((v) => chao(v) && (v.mat === 'sebe' || v.mat === 'baixo')));
  poe(por.candangos.pisos); poe([por.justica.colisores[0]]);
  /* Colunas de fora dos dois palácios, o cilindro, a escada e a rampa do STF. */
  poe(por.planalto.colisores.filter((c) => chao(c) && c.y1 === 1.6)); poe(por.stf.colisores.filter((c) => chao(c) && c.y1 === 1.3));
  for (const v of por.planalto.volumes) if (v.forma === 'cilindro' && v.r > 1) saida.push({ x: v.x, z: v.z, hx: 0, hz: 0, ang: 0, raio: v.r, y: ACIMA, lados: TODOS });
  for (const s of [-1, 1]) poe([{ x0: Math.min(s * 18.75, s * 22.35), x1: Math.max(s * 18.75, s * 22.35), z0: 79.45, z1: 84.05 }]);
  poe([{ x0: -9, x1: -1, z0: 60.4, z1: 70.3 }], 'ol');
  poe([...por['espelhos-dagua'].volumes.filter((v) => v.mat === 'agua' && v.x0 > -61).map((v) => ({ x0: v.x0 - 0.25, x1: v.x1 + 0.25, z0: v.z0 - 0.25, z1: v.z1 + 0.25 })), ...por.jardins.volumes.filter((v) => v.y1 > 0.04)]);
  for (const v of por.vias.volumes) if (v.mat === 'baixo') { const norte = v.z1 < -50; poe([v], norte ? 'n' : 's'); saida.push({ ...daCaixa(v, norte ? 's' : 'n'), y: NA_RUA }); }
  /* A mureta da trincheira só pisa em praça pelo lado de fora. */
  const [oeste, leste, fundo, laje] = por['espaco-lucio-costa'].colisores; poe([oeste], 'on'); poe([leste], 'ln'); poe([{ ...fundo, x0: oeste.x0, x1: leste.x1 }], 's'); poe([laje]);
  return saida;
}

/* Quatro trapézios por peça: a distância até a base é contada no pixel, então o canto sai redondo sem mais triângulo. */
export function malhaDeContato(pegadas, metros) {
  const n = pegadas.reduce((s, p) => s + p.lados.length, 0), pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), uv = new Float32Array(n * 8), pe = new Float32Array(n * 16), raio = new Float32Array(n * 4), idx = new Uint32Array(n * 6); let k = 0;
  for (const p of pegadas) {
    const cos = Math.cos(p.ang), sin = Math.sin(p.ang), miolo = p.raio * 0.7, a = Math.max(0, p.hx + miolo - DENTRO), b = Math.max(0, p.hz + miolo - DENTRO), c = p.hx + p.raio + ALCANCE, d = p.hz + p.raio + ALCANCE;
    const faces = { n: [[-a, -b], [a, -b], [c, -d], [-c, -d]], s: [[a, b], [-a, b], [-c, d], [c, d]], o: [[-a, b], [-a, -b], [-c, -d], [-c, d]], l: [[a, -b], [a, b], [c, d], [c, -d]] };
    for (const lado of p.lados) {
      faces[lado].forEach(([lx, lz], i) => { const v = 4 * k + i, x = p.x + lx * cos + lz * sin, z = p.z - lx * sin + lz * cos; pos.set([x, p.y, z], 3 * v); nor[3 * v + 1] = 1; uv.set([x / metros, z / metros], 2 * v); pe.set([lx, lz, p.hx, p.hz], 4 * v); raio[v] = p.raio; });
      idx.set([0, 1, 2, 0, 2, 3].map((i) => i + 4 * k), 6 * k); k++;
    }
  }
  const geo = new THREE.BufferGeometry(); for (const [nome, lista, por] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['pe', pe, 4], ['raio', raio, 1]]) geo.setAttribute(nome, new THREE.BufferAttribute(lista, por));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); return geo;
}

/* `larga` escolhe onde a terra avança 45 cm e onde ela mal passa de 15; `grao` rói a beira. */
export function comContato(m, mancha) {
  m.onBeforeCompile = (s) => {
    semFolga(s); s.uniforms.tMancha = { value: mancha };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pe; attribute float raio; varying vec4 vPe; varying float vRaio; varying vec2 vPisado;').replace('#include <project_vertex>', '#include <project_vertex>\nvPe = pe; vRaio = raio; vPisado = (modelMatrix * vec4(transformed, 1.0)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPe; varying float vRaio; varying vec2 vPisado; uniform sampler2D tMancha;').replace('#include <map_fragment>', `#include <map_fragment>
      { float d = max(length(max(abs(vPe.xy) - vPe.zw, 0.0)) - vRaio, 0.0), larga = texture2D(tMancha, vPisado / 3.1 + 0.3).r, grao = texture2D(tMancha, vPisado.yx / 0.43).r;
        float terra = 0.92 * smoothstep(0.05, 0.6, 1.0 - d / mix(0.23, 0.48, smoothstep(0.55, 0.8, larga)) + 1.6 * (grao - 0.69)) * smoothstep(${ALCANCE.toFixed(1)}, 0.3, d), sombra = 0.6 * exp(-d / 0.035) + 0.28 * exp(-d / 0.13);
        float cobre = 1.0 - (1.0 - terra) * (1.0 - sombra); diffuseColor = vec4(mix(diffuseColor.rgb * (0.7 + 0.45 * grao), vec3(0.03, 0.025, 0.02), sombra / max(cobre, 1e-3)), cobre); }`);
  };
  m.customProgramCacheKey = () => 'hd-contato';
  return Object.assign(m, { name: 'hd-contato', transparent: true, depthWrite: false });
}
