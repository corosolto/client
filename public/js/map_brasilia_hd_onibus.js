/* Ônibus da Praça HD com uso: poeira embaixo, escorrido debaixo da janela, junta de chapa, letreiro, placa e o cartaz de trás. */
import * as THREE from 'three';

const RODAS = [-3.7, 3.9], CHAPA = 1.48;
/* Folha única de letras: [x, y, largura, altura] em pixels do quadro de 1024 x 768. */
const QUADROS = { letreiro: [0, 0, 1024, 96], cartaz: [0, 104, 1024, 368], placa: [0, 480, 400, 130], adesivo: [408, 480, 616, 96] };
/* Onde cada quadro mora no ônibus: [frente (1) ou traseira (-1), x, y, altura e largura em metros]. */
const CHAPAS = [['letreiro', 1, 6.108, 2.845, 0.205, 2.2], ['placa', 1, 6.152, 0.56, 0.13, 0.4], ['placa', -1, -6.086, 0.86, 0.13, 0.4], ['cartaz', -1, -6.124, 2.24, 0.8, 2.226], ['adesivo', -1, -6.084, 1.22, 0.11, 0.7]];

function folhaDeLetras() {
  const tela = document.createElement('canvas'); tela.width = 1024; tela.height = 768; const c = tela.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#0b0b0c'; c.fillRect(0, 0, 1024, 96); c.fillStyle = '#ffab2e'; c.font = '700 74px "Arial Narrow", Arial, sans-serif'; c.fillText('0.110  PRAÇA 3 PODERES', 512, 52, 960);
  c.fillStyle = '#0b0b0c'; for (let x = 0; x < 1024; x += 6) c.fillRect(x, 0, 2, 96); for (let y = 0; y < 96; y += 6) c.fillRect(0, y, 1024, 2);
  const [, y0, L, A] = QUADROS.cartaz; c.fillStyle = '#e3ae35'; c.fillRect(0, y0, L, A); c.fillStyle = '#1f5a86'; c.fillRect(0, y0 + A * 0.66, L, A * 0.34); c.fillStyle = '#f3eedf'; c.beginPath(); c.arc(L * 0.86, y0 + A * 0.66, 92, Math.PI, 2 * Math.PI); c.fill();
  c.fillStyle = '#2a2620'; c.font = '900 132px "Arial Black", Arial, sans-serif'; c.fillText('CORO SOLTO', 400, y0 + 118, 720); c.fillStyle = '#f3eedf'; c.font = '700 62px Arial, sans-serif'; c.fillText('a praça é do povo', 512, y0 + A * 0.84, 900);
  c.fillStyle = '#e6e6e2'; c.fillRect(0, 480, 400, 130); c.fillStyle = '#1b3f94'; c.fillRect(0, 480, 400, 26); c.fillStyle = '#16161a'; c.font = '700 92px "Arial Narrow", Arial, sans-serif'; c.fillText('CSL4T26', 200, 562, 370);
  c.fillStyle = '#ece8dc'; c.fillRect(408, 480, 616, 96); c.fillStyle = '#7a1f1a'; c.font = '700 54px Arial, sans-serif'; c.fillText('COMO ESTOU DIRIGINDO?', 716, 530, 590);
  const t = new THREE.CanvasTexture(tela); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function letras() {
  const pos = [], nor = [], uv = [], idx = [];
  for (const [nome, frente, x, y, alto, larg] of CHAPAS) {
    const [u, v, l, a] = QUADROS[nome], b = pos.length / 3;
    for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(x, y + (t - 0.5) * alto, -frente * (s - 0.5) * larg); nor.push(frente, 0, 0); uv.push((u + s * l) / 1024, 1 - (v + (1 - t) * a) / 768); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); return geo;
}

const USO = `#include <map_fragment>
float poAlto = vNoOnibus.y + 0.22 * (naChapa(vNoOnibus.xy * vec2(1.7, 0.6) + 3.0) - 0.5), perto = min(abs(vNoOnibus.x - (${RODAS[0].toFixed(1)}) + 0.45), abs(vNoOnibus.x - ${RODAS[1].toFixed(1)} + 0.45)), respingo = (1.0 - smoothstep(0.2, 1.1, perto)) * (1.0 - smoothstep(0.5, 1.35, poAlto));
float po = clamp(0.9 * (1.0 - smoothstep(0.36, 1.05, poAlto)) + 0.5 * respingo, 0.0, 0.9) * (0.62 + 0.26 * naChapa(TORCE * vNoOnibus.xy * 7.0 + vNoOnibus.z * 5.0) + 0.2 * naChapa(TORCE * TORCE * vNoOnibus.xy * 16.0 + vNoOnibus.z * 11.0));
float emPe = step(abs(vFaceOnibus.y), 0.5), corre = emPe * smoothstep(0.62, 0.86, naChapa(vec2((vNoOnibus.x + vNoOnibus.z) * 14.0, 0.5 * vNoOnibus.y))) * smoothstep(0.75, 1.36, vNoOnibus.y) * (1.0 - smoothstep(1.36, 1.4, vNoOnibus.y));
float ate = abs(fract(vNoOnibus.x / ${CHAPA.toFixed(2)} + 0.5) - 0.5) * ${CHAPA.toFixed(2)}, fio = max(fwidth(vNoOnibus.x), 0.0015), junta = emPe * step(abs(vFaceOnibus.x), 0.5) * (1.0 - smoothstep(0.003, 0.003 + fio, ate)) * step(vNoOnibus.y, 1.3) / (1.0 + 60.0 * fio);
diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.3 * corre) * (1.0 - 0.6 * junta), vec3(0.22, 0.165, 0.11), po);`;

export function pinturaDeOnibus(base) {
  const m = base.clone(), antes = base.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    antes.call(base, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoOnibus, vFaceOnibus; uniform mat4 uDoOnibus;').replace('#include <project_vertex>', '#include <project_vertex>\nvNoOnibus = (uDoOnibus * modelMatrix * vec4(transformed, 1.0)).xyz; vFaceOnibus = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vNoOnibus, vFaceOnibus;
const mat2 TORCE = mat2(0.79, 0.61, -0.61, 0.79);
float daChapa(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float naChapa(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(daChapa(i), daChapa(i + vec2(1.0, 0.0)), f.x), mix(daChapa(i + vec2(0.0, 1.0)), daChapa(i + 1.0), f.x), f.y); }`)
      .replace('#include <map_fragment>', USO).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.55 * roughnessFactor, 0.95, min(1.0, 1.6 * po));');
    s.uniforms.uDoOnibus = { value: m.userData.doOnibus };
  };
  m.customProgramCacheKey = () => 'hd-onibus-usado'; return m;
}

/* `grupo` é a peça já montada; `posto`, onde ela estacionou. */
export function usaOnibus(grupo, posto, eletrica) {
  const lixo = [], lugar = new THREE.Matrix4().makeRotationY(posto.ang || 0).setPosition(posto.x, 0, posto.z), lona = grupo.getObjectByName('hd-onibus-onibus');
  if (lona) { const m = pinturaDeOnibus(lona.material); m.userData.doOnibus = lugar.clone().invert(); lona.material = m; lixo.push(m); }
  const folha = folhaDeLetras(), tinta = new THREE.MeshStandardMaterial({ name: 'hd-letras', map: folha, roughness: 0.5, emissive: 0xffffff, emissiveMap: folha, emissiveIntensity: eletrica ? 0.35 : 0.12 }), malha = new THREE.Mesh(letras(), tinta);
  malha.name = 'hd-onibus-letras'; malha.receiveShadow = true; malha.applyMatrix4(lugar); malha.userData.nonSolidSurface = true; grupo.add(malha); lixo.push(folha, tinta, malha.geometry);
  return { desfaz() { for (const x of lixo) x.dispose(); } };
}
