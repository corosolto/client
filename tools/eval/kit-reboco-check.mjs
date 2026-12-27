/* ============================================================================
   kit-reboco-check.mjs: REBOCO CAÍDO DO KIT FAVELA NÃO É PAPEL RECORTADO
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O juiz cego de 27/12/2026 leu a beira do reboco caído como papel rasgado, nos
   dois mapas com o kit: lasca miúda espalhada, contorno em degrau e nenhuma grossura.

   COMO MEDE
   Roda em Node a conta do próprio shader do kit, sobre a mesma foto de ruído do
   jogo, em 12 × 12 m de parede com passo de 1 cm.

   O QUE EXIGE
   R1 até 1 lasca menor que 1 dm² por m² de parede (antes 8, agora 0,6).
   R2 beira de até 9 vezes a raiz da área (antes 14, agora 6,5).
   R3 a placa tem grossura: logo abaixo do beiço de cima há sombra, e longe dele não.

   O mutante estraga a conta do material, nunca a medida.
   Mutantes: reboco-picado, reboco-chapado.
   Uso: node tools/eval/kit-reboco-check.mjs [--mutante=<nome>]
   ============================================================================ */
import { THREE } from './harness.mjs';
import { ruidoDoKit } from '../../public/js/kit_favela_base.js';
import { paredeDoKit } from '../../public/js/kit_favela_paredes.js';

const MORDE = { 'reboco-picado': 'R1', 'reboco-chapado': 'R3' }, mutante = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
if (mutante && !MORDE[mutante]) throw new Error(`mutante desconhecido: ${mutante}`);
const N = 512, foto = ruidoDoKit().image.data, erros = [], conta = [], cobra = (ok, frase) => { if (!ok) erros.push(frase); };
const le = (u, v) => { u = (u - Math.floor(u)) * N - 0.5; v = (v - Math.floor(v)) * N - 0.5; const x = Math.floor(u), y = Math.floor(v), a = u - x, b = v - y, q = (i, j, k) => foto[(((y + j + N) % N) * N + (x + i + N) % N) * 4 + k] / 255, c = (k) => (q(0, 0, k) * (1 - a) + q(1, 0, k) * a) * (1 - b) + (q(0, 1, k) * (1 - a) + q(1, 1, k) * a) * b; return { r: c(0), g: c(1), b: c(2), a: c(3) }; };

const planta = { tex: null, quadro: new THREE.Vector4() }, CASCA = ['common', 'map_fragment', 'roughnessmap_fragment', 'normal_fragment_maps', 'lights_fragment_end', 'project_vertex'].map((n) => `#include <${n}>`).join('\n');
function shader(m) {
  const s = { uniforms: {}, vertexShader: CASCA, fragmentShader: CASCA }; m.onBeforeCompile(s, null); let t = s.fragmentShader;
  if (mutante === 'reboco-picado') t = t.replace(/float campo = f\.[^,]+/, 'float campo = f.larga.a * 0.50 + f.larga.r * 0.34 + f.miuda.r * 0.16');
  if (mutante === 'reboco-chapado') t = t.replace(/vec2\(0\.0, 0\.016 \+ 0\.8 \* f\.px\)/, 'vec2(0.0, 0.0)');
  return t;
}
const acha = (t, re, nome) => { const m = t.match(re); if (!m) throw new Error(`o shader não tem ${nome}`); return m[1]; };
const smoothstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/* Desenho de uma mancha em grade n × n de passo P: área, beira e quantas ilhas são menores que `miuda` m². */
function desenho(dentro, n, P, miuda) {
  const viu = new Uint8Array(n * n); let area = 0, beira = 0, grandes = 0, miudas = 0;
  for (let k = 0; k < n * n; k++) {
    const s = dentro(k); area += s; if (k % n < n - 1 && s !== dentro(k + 1)) beira++; if (k + n < n * n && s !== dentro(k + n)) beira++; if (!s || viu[k]) continue;
    const pilha = [k]; let q = 0; viu[k] = 1; while (pilha.length) { const e = pilha.pop(); q++; for (const w of [e - 1, e + 1, e - n, e + n]) if (w >= 0 && w < n * n && !viu[w] && dentro(w)) { viu[w] = 1; pilha.push(w); } } if (q * P * P < miuda) miudas++; else grandes++;
  }
  return { miudas, beira, parte: 100 * area / (n * n), torta: beira * P / Math.sqrt(area * P * P * Math.max(1, grandes)) };
}

const t = shader(paredeDoKit('reboco', { planta })), LP = 12, PP = 0.01, np = LP / PP, c = new Float32Array(np * np), mira = 0.855, W = 0.010;
const campo = new Function('f', `return ${acha(t, /float campo = (f\.[^,]+),/, 'campo do reboco')}`), pesos = acha(t, /\.ar, vec2\(([^)]+)\)\)/, 'peso do beiço').split(',').map(Number), sobe = new Function('f', `return ${acha(t, /vec2\(0\.0, ([^)]+)\)\) \/ 5\.3/, 'passo do beiço')}`)({ px: 0.002 });
const larga = (x, y) => le(x / 5.3, y / 5.3), sombra = []; let longe = 0, miolo = 0;
for (let j = 0; j < np; j++) for (let i = 0; i < np; i++) c[j * np + i] = campo({ larga: larga(i * PP, j * PP), miuda: le(i * PP / 0.83, j * PP / 0.83) });
for (let j = 60; j < np - 60; j += 3) for (let i = 0; i < np; i += 3) {
  const k = j * np + i, fora = (d) => c[k + d * np] < mira; if (c[k] < mira + W) continue; const a = larga(i * PP, j * PP), b = larga(i * PP, j * PP + sobe), labio = 1 - smoothstep(mira, mira + W, c[k] - ((a.a - b.a) * pesos[0] + (a.r - b.r) * pesos[1]));
  if (fora(1)) sombra.push(labio); else if (!Array.from({ length: 50 }, (_, d) => d + 1).some(fora)) { miolo++; if (labio > 0.3) longe++; }
}
const { miudas, torta } = desenho((k) => c[k] > mira, np, PP, 0.01), lascas = miudas / (LP * LP), media = sombra.reduce((x, y) => x + y, 0) / Math.max(1, sombra.length);
cobra(lascas <= 1, `R1 ${lascas.toFixed(1)} lascas por m²`); cobra(torta <= 9, `R2 beira ${torta.toFixed(1)} vezes a raiz da área`);
cobra(sombra.length > 50 && media >= 0.5 && longe <= 0.01 * miolo, `R3 sombra ${media.toFixed(2)} no beiço, ${longe} de ${miolo} pontos escuros longe dele`);
conta.push(`${lascas.toFixed(1)} lascas/m², beira ${torta.toFixed(1)}, sombra ${media.toFixed(2)} no beiço`);

if (mutante) { const dente = erros.find((e) => e.startsWith(MORDE[mutante])); if (!dente) { console.error(`KIT-REBOCO: o mutante ${mutante} passou pela ${MORDE[mutante]}`); process.exit(1); } console.log(`KIT-REBOCO: mutante ${mutante} mordido: ${dente}`); process.exit(0); }
if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log(`KIT-REBOCO PASS: ${conta.join('; ')}`); process.exit(0);
