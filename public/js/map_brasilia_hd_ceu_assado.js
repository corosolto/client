/* Luz do céu assada: quanto do céu e do rebote do chão cada metro da praça enxerga, e de que lado vem. */
import * as THREE from 'three';
import { CANTO } from './map_brasilia_hd_chao.js';

/* Célula de 1 m na área de jogo; fora dela, em x, de 3 m, para a grade alcançar o Congresso e o Panteão. Guardado: média (0 a 1) e lado (±ALCANCE). */
export const GRADE = Object.freeze({ meio: 62, longe: 3, nx: 216, ny: 26, nz: 236, y0: -4, z0: -118, lado: 0.6, colunas: 13 });
const { meio, longe, nx, ny, nz, y0, z0, lado } = GRADE;

export const xDaColuna = (i) => { const u = i + 0.5 - nx / 2; return Math.abs(u) < meio ? u : Math.sign(u) * (meio + (Math.abs(u) - meio) * longe); };

const VERTICE = `#include <project_vertex>
vec4 noCeu = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
noCeu = instanceMatrix * noCeu;
#endif
vNoCeu = (modelMatrix * noCeu).xyz;`;
const LE = `varying vec3 vNoCeu; uniform highp sampler3D uCeuAssado; uniform vec3 uPisoDoCeu;
vec4 ceuEm(vec3 p) {
  float ax = abs(p.x), u = sign(p.x) * (ax < ${meio.toFixed(1)} ? ax : ${meio.toFixed(1)} + (ax - ${meio.toFixed(1)}) / ${longe.toFixed(1)});
  vec4 t = texture(uCeuAssado, vec3(u / ${nx.toFixed(1)} + 0.5, (p.y - ${y0.toFixed(1)}) / ${ny.toFixed(1)}, (p.z - ${z0.toFixed(1)}) / ${nz.toFixed(1)}));
  return vec4((t.rgb * 2.0 - 1.0) * ${lado.toFixed(2)}, t.a);
}`;
const APLICA = `#include <aomap_fragment>
{ vec3 nC = inverseTransformDirection(nonPerturbedNormal, viewMatrix), nR = inverseTransformDirection(normal, viewMatrix), vC = normalize(vNoCeu - cameraPosition);
  vec4 ceu = ceuEm(vNoCeu + nC * 0.65); float fora = max(abs(vNoCeu.z) - 114.0, abs(vNoCeu.x) - 197.0);
  float aberto = mix(clamp(ceu.a + dot(ceu.rgb, nR), 0.0, 1.0), 1.0, smoothstep(0.0, 3.0, fora)), visto = mix(clamp(ceu.a + 1.5 * dot(ceu.rgb, reflect(vC, nR)), 0.0, 1.0), 1.0, smoothstep(0.0, 3.0, fora));
  reflectedLight.indirectDiffuse *= mix(uPisoDoCeu.x, 1.0, pow(aberto, uPisoDoCeu.z)); reflectedLight.indirectSpecular *= mix(uPisoDoCeu.y, 1.0, pow(visto, 0.7 * uPisoDoCeu.z)); }`;

/* Poeira junta onde o vento não passa: no pé do muro, do canteiro e da guia. Debaixo de laje, onde se varre, não. */
const POEIRA = `float ceuAqui = ceuEm(vNoCeu + vec3(0.0, 0.5, 0.0)).a, pega = texture2D(tMancha, vMundo / 3.7 + 0.61).r;
        float junta = smoothstep(0.945, 0.8, ceuAqui) * smoothstep(0.3, 0.5, ceuAqui) * mix(smoothstep(0.86, 0.52, pega), 1.0, 0.45 * smoothstep(0.88, 0.76, ceuAqui));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.52, 0.43, 0.33), 0.65 * junta);`;

function comCeuAssado(m, volume, piso) {
  const antes = m.onBeforeCompile, chave = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : m.name;
  m.onBeforeCompile = (s, r) => {
    /* À noite o material da fachada chama o da pedra, que já vem com a luz assada. WebGL1 não lê textura 3D: a praça fica sem a sombra do céu. */
    antes.call(m, s, r); if (s.uniforms.uCeuAssado || r?.capabilities.isWebGL2 === false) return;
    s.uniforms.uCeuAssado = { value: volume }; s.uniforms.uPisoDoCeu = { value: piso };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoCeu;').replace('#include <project_vertex>', VERTICE);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LE}`).replace(CANTO, POEIRA).replace('#include <aomap_fragment>', APLICA);
  };
  m.customProgramCacheKey = () => `${chave}+ceu-assado`; m.needsUpdate = true;
  return m;
}

/* A imagem tem quatro quadros cinza empilhados, lado x, y, z e média, cada um com uma fatia por metro de altura. `passo`: canais por ponto. */
export function volumeDaImagem(dados, passo = 4) {
  const { colunas } = GRADE, L = nx * colunas, A = Math.ceil(ny / colunas) * nz, v = new Uint8Array(nx * ny * nz * 4);
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const p = (Math.floor(y / colunas) * nz + z) * L + (y % colunas) * nx + x, d = 4 * (x + nx * (y + ny * z));
    for (let e = 0; e < 4; e++) v[d + e] = dados[passo * (e * L * A + p)];
  }
  const t = new THREE.Data3DTexture(v, nx, ny, nz);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 4; t.name = 'hd-ceu-assado'; t.needsUpdate = true;
  return t;
}

/* Menor fração do céu, difusa e refletida, no canto mais fechado. O expoente afunda a sombra até a do conceito para quem está ao sol; debaixo de laje o olho abre. */
const PISO = [0.2, 0.2], AO_SOL = 1.5, NA_SOMBRA = 0.5, SEGUNDOS = 0.45;
/* Reflexo de sala já é foto da sala, e o vidro dela tem conta própria. */
const FORA = (m) => !m.isMeshStandardMaterial || !m.name.startsWith('hd-') || m.userData.sala;

export function assaCeu(root, volume) {
  const alvo = new THREE.Vector3(...PISO, AO_SOL), feitos = new Set(), { data } = volume.image; let quer = AO_SOL;
  root.traverse((o) => { for (const m of [].concat(o.material || [])) if (!feitos.has(m) && !FORA(m)) { feitos.add(m); comCeuAssado(m, volume, alvo); } });
  const abertoEm = ({ x, y, z }) => {
    const u = Math.abs(x) < meio ? x : Math.sign(x) * (meio + (Math.abs(x) - meio) / longe), [i, j, k] = [[u + nx / 2, nx], [y - y0, ny], [z - z0, nz]].map(([v, n]) => Math.max(0, Math.min(n - 1, Math.floor(v))));
    return data[4 * (i + nx * (j + ny * k)) + 3] / 255;
  };
  return {
    total: feitos.size, abertoEm,
    segue(olho) { const t = Math.max(0, Math.min(1, (abertoEm(olho) - 0.4) / 0.3)); quer = NA_SOMBRA + (AO_SOL - NA_SOMBRA) * t; },
    update(dt) { alvo.z += (quer - alvo.z) * Math.min(1, dt / SEGUNDOS); },
    /* A foto do salão é tirada com o olho já aberto. */
    deDentro(tira) { const antes = alvo.z; alvo.z = NA_SOMBRA; try { tira(); } finally { alvo.z = antes; } },
  };
}
