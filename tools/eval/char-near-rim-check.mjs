#!/usr/bin/env node
/* RIM: a borda colorida some de perto e não enfraquece na distância de combate.
   Caso real (25/12/2026): com 0,18 a queima-roupa, a borda lavava preto, cabelo e pele do elenco.
   Lê o shader que applyCharFX entrega ao three, não a constante declarada, nas qualidades alta e baixa.
   Piso de combate = a curva servida em 1c875908b: mix(0,18; 0,82; smoothstep(4, 34, d)).
   uso: node tools/eval/char-near-rim-check.mjs [--mutante=perto-antigo|so-zera-perto|low-esquecido|desligada] */
const arg = process.argv.slice(2).find((a) => a.startsWith('--mutante='));
const MUT = arg ? arg.slice(10) : '';
const CURVA = 'smoothstep(3.0, 10.0, d) * mix(csRimNear, csRimFar, smoothstep(4.0, 34.0, d))';
const ANTIGA = 'mix(csRimNear, csRimFar, smoothstep(4.0, 34.0, d))';
const USO = 'float csK   = csRimK(csDist);';
const troca = (de, para) => (fonte) => {
  const novo = fonte.replace(de, para);
  if (novo === fonte) throw new Error(`mutante ${MUT} não aplicou`);
  return novo;
};
const MUTANTES = {
  'perto-antigo': { todas: troca(CURVA, ANTIGA), quebra: 'RIM1' },
  'so-zera-perto': { todas: troca(CURVA, ANTIGA.replace('csRimNear', '0.0')), quebra: 'RIM2' },
  'low-esquecido': { low: troca(USO, `float csK   = ${ANTIGA.replaceAll('d)', 'csDist)')};`), quebra: 'RIM1' },
  desligada: { todas: troca(USO, 'float csK   = 0.0;'), quebra: 'RIM2' },
};
if (MUT && !MUTANTES[MUT]) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }

const { THREE } = await import('./three-node.mjs');
const guarda = {};
globalThis.localStorage = { getItem: (k) => guarda[k] ?? null, setItem: (k, v) => { guarda[k] = v; }, removeItem: (k) => { delete guarda[k]; } };
globalThis.location = { search: '', href: 'http://localhost/', hostname: 'localhost' };

async function fragmento(qualidade) {
  guarda.awpbr_settings = JSON.stringify({ quality: qualidade });
  const { applyCharFX } = await import(`../../public/js/characters.js?rim=${qualidade}`);
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  applyCharFX(new THREE.MeshStandardMaterial(), 0xff0000).onBeforeCompile(shader);
  const m = MUTANTES[MUT];
  for (const muta of [m?.todas, qualidade === 'low' && m?.low]) if (muta) shader.fragmentShader = muta(shader.fragmentShader);
  return shader;
}

const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const servida = (d) => mix(0.18, 0.82, smoothstep(4, 34, d));

/* Avalia a força da borda pelo texto do shader; expressão fora do vocabulário conhecido é vermelho, não verde. */
function curva({ fragmentShader: f, uniforms: u }) {
  const uso = f.match(/float csK\s*=\s*([^;]+);/)?.[1];
  const funcao = f.match(/float csRimK\(float d\) \{\s*return ([^;]+);/)?.[1];
  if (!uso || !/outgoingLight \+= csRimColor \* \(csF \* csUpW \* csK\);/.test(f)) throw new Error('não achei a força da borda somada à luz do personagem');
  const js = (s) => {
    if (!/^[\w\s.,()*+-]+$/.test(s)) throw new Error(`expressão desconhecida: ${s}`);
    return s;
  };
  const corpo = `const csRimK = (d) => ${funcao ? js(funcao) : 'NaN'}; return ${js(uso)};`;
  const fn = new Function('mix', 'smoothstep', 'csRimNear', 'csRimFar', 'csDist', corpo);
  return (d) => fn(mix, smoothstep, u.csRimNear.value, u.csRimFar.value, d);
}

const falhas = [];
const confere = (id, qualidade, d, ok, frase) => { if (!ok) falhas.push({ id, frase: `${id} ${qualidade} ${d} m: ${frase}` }); };
for (const qualidade of ['high', 'low']) {
  const k = curva(await fragmento(qualidade));
  for (const d of [1, 2, 3, 4]) confere('RIM1', qualidade, d, k(d) <= servida(d) * 0.1, `borda ${k(d).toFixed(3)}, teto ${(servida(d) * 0.1).toFixed(3)} (10% da servida antes); de perto ela lava preto e pele`);
  for (const d of [10, 14, 18, 22, 26, 30, 34, 45]) confere('RIM2', qualidade, d, k(d) >= servida(d) - 1e-9, `borda ${k(d).toFixed(3)} abaixo da servida ${servida(d).toFixed(3)}; o inimigo some no fundo`);
  console.log(`${qualidade.padEnd(4)} ${[2, 4, 5, 8, 10, 18, 26, 34].map((d) => `${d}m ${k(d).toFixed(3)} (antes ${servida(d).toFixed(3)})`).join('  ')}`);
}
for (const { frase } of falhas) console.log(`x ${frase}`);
if (MUT) {
  const mordeu = falhas.some((x) => x.id === MUTANTES[MUT].quebra);
  console.log(mordeu ? `mutante ${MUT} reprovado por ${MUTANTES[MUT].quebra}` : `MUTANTE VIVO: ${MUT}`);
  process.exit(mordeu ? 0 : 1);
}
console.log(falhas.length ? `RIM: ${falhas.length} falha(s); ajuste csRimK em public/js/characters.js` : 'RIM: verde');
process.exit(falhas.length ? 1 : 0);
