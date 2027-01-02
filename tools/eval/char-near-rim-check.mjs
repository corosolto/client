#!/usr/bin/env node
/* RIM: de perto a borda do personagem tem a cor da luz do lugar; longe, a da facção.
   Caso real (25/12/2026): a borda da facção tingia preto, cabelo e pele a 2 e 4 m. O juiz cego de 27/12 deu 5,92 a esta borda e 3,42 à
   de antes de perto; de longe, 7,00 e 7,33 (laudo em _artifacts/borda-juiz-20261227/RESULTADO.md).
   Lê o shader que applyCharFX entrega ao three, em alta e baixa, e resolve as contas da borda canal a canal. "Antes" é a borda de
   699e9ee29: csRimColor * (csF * mix(0,18; 0,82; smoothstep(4, 34, d))).
   - RIM1 até 5 m, com luz neutra: a borda não tem cor. Teto: 10% da saturação de antes.
   - RIM2 até 5 m: a borda não some. A soma dela na silhueta não fica abaixo da de antes (critério do contraste a 2, 4 e 5 m).
   - RIM3 de 10 m em diante: luminância nunca abaixo da de antes, e ao menos 60% da cor da facção: a curva escolhida mistura 35% de cinza.
   - RIM4 até 5 m, sob luz quente: a borda puxa para a cor da luz, e csCor sai mesmo da irradiância do personagem.
   - RIM5 até 5 m: a borda acompanha a pintura. Texel 10% mais claro ou escuro que a região dele muda a borda nos mesmos 10%; de 10 m em diante, nada.
   - RIM6 até 10 m: a borda mora no contorno. Dobra de 1 cm e face plana (raio de 1 m) vista de lado não acendem; braço de 5 cm e coxa de 10,5 acendem.
     Raios da malha com 1,80 m (27/12/2026, área por osso, mandrake): mediana do braço 5,0, da perna 5,2 e da coxa 10,5 cm; cinto, trança e costura abaixo de 1,2.
     De 20 m em diante a borda é a de sempre.
   uso: node tools/eval/char-near-rim-check.mjs [--mutante=nome | --self-test] */
import { spawnSync } from 'node:child_process';
const MUT = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10) || '';
const PERTO = 'csPerto = 1.0 - smoothstep(5.0, 10.0, csD)', LONGE = 'mix(csRimColor, vec3(csL), 0.35) * 1.04', AQUI = 'mix(vec3(1.0), csCor, 0.6) * csL', FORCA = 'mix(csRimNear, csRimFar, smoothstep(4.0, 34.0, csD))';
const CHAMADA = /outgoingLight \+= csRim\(csF, csNV, csDist, [\d.]+\) \* \(csUpW \* csVolume\(vViewPosition, normalize\(vNormal\), csV, csDist\)\);/, ANTIGA = `outgoingLight += csRimColor * (csF * csUpW * ${FORCA.replace('csD)', 'csDist)')});`;
const MUTANTES = {
  'borda-de-antes': ['RIM1', CHAMADA, ANTIGA],
  'low-esquecido': ['RIM1', CHAMADA, ANTIGA, 'low'],
  'cor-da-faccao-perto': ['RIM1', PERTO, 'csPerto = 0.0'],
  'some-de-perto': ['RIM2', FORCA, `smoothstep(3.0, 10.0, csD) * ${FORCA}`],
  'fraca-de-longe': ['RIM3', FORCA, 'csRimNear'],
  'cinza-de-longe': ['RIM3', LONGE, 'vec3(csL) * 1.04'],
  'perto-ate-20m': ['RIM3', PERTO, PERTO.replace('5.0, 10.0', '5.0, 20.0')],
  'branca-de-perto': ['RIM4', AQUI, 'vec3(csL)'],
  'luz-esquecida': ['RIM4', /csCor = \(irradiance \+ iblIrradiance\)[^;]+;/, ''],
  'textura-esquecida': ['RIM5', /csTex = clamp\([^;]+;/, 'csTex = 1.0;'],
  'dobra-acesa': ['RIM6', 'smoothstep(0.012, 0.045, csRaio)', 'smoothstep(0.0, 0.01, csRaio)'],
  'face-plana-acesa': ['RIM6', '(1.0 - smoothstep(0.012, 0.045, csRaio * csGV * csGV * 0.5))', '1.0'],
  'so-o-ultimo-fio': ['RIM6', 'smoothstep(0.012, 0.045, csRaio * csGV', 'smoothstep(0.0, 0.004, csRaio * csGV'],
  'filtro-esquecido': ['RIM6', /csVolume\(vViewPosition, normalize\(vNormal\), csV, csDist\)/, '1.0'],
  'corta-o-braco': ['RIM6', 'smoothstep(0.012, 0.045, csRaio)', 'smoothstep(0.045, 0.12, csRaio)'],
  'longe-sem-contorno': ['RIM6', 'smoothstep(10.0, 20.0, csD)', '0.0'],
  'texel-sobre-ele-mesmo': ['RIM5', /csMx = max\(csLo\.r[^;]+;/, ''],
};
if (process.argv.includes('--self-test')) {
  let vivos = 0;
  for (const nome of ['', ...Object.keys(MUTANTES)]) {
    const r = spawnSync(process.execPath, [process.argv[1], `--mutante=${nome}`], { encoding: 'utf8' }), quer = nome ? MUTANTES[nome][0] : null;
    const caiu = [...new Set([...r.stdout.matchAll(/^x (RIM\d)/gm)].map((m) => m[1]))], ok = quer ? r.status === 1 && caiu.includes(quer) : r.status === 0; vivos += !ok;
    console.log(`${ok ? 'ok' : 'XX'} ${(nome || 'normal').padEnd(20)} saiu ${r.status}${quer ? `, tem de cair ${quer}; caiu ${caiu.join(', ') || 'nada'}` : ''}`); if (!ok) console.log(r.stdout, r.stderr);
  }
  process.exit(vivos ? 1 : 0);
}
if (MUT && !MUTANTES[MUT]) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }

const { THREE } = await import('./three-node.mjs');
const guarda = {};
globalThis.localStorage = { getItem: (k) => guarda[k] ?? null, setItem: (k, v) => { guarda[k] = v; }, removeItem: (k) => { delete guarda[k]; } };
globalThis.location = { search: '', href: 'http://localhost/', hostname: 'localhost' };

const mix = (a, b, t) => a + (b - a) * t, smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const LUMA = [0.2126, 0.7152, 0.0722], lum = (c) => c.reduce((s, v, i) => s + v * LUMA[i], 0), croma = (c) => Math.max(...c) - Math.min(...c), satura = (c) => croma(c) / Math.max(...c, 1e-9);

/* Resolve um trecho de contas do shader num canal: vec3(x) vira x e o único dot aceito é a luminância da facção.
   Nome ou sinal fora daqui dá erro, não verde. */
function conta(trecho, sobra, nomes) {
  const js = trecho.replace(/\/\/.*$/gm, '').replace(/dot\(csRimColor, CS_LUMA\)/g, 'csLuma').replace(/vec3\(([\d.]+|csL)\)/g, '($1)').replace(/\b(?:float|vec3)\s+(\w+)\s*=/g, 'const $1 =');
  if (!/^[\w\s.,;()*+=-]*$/.test(js) || /\bdot\b|\bvec3\b/.test(js)) throw new Error(`conta desconhecida: ${js}`);
  const vars = { mix, smoothstep, pow: Math.pow, ...nomes };
  return new Function(...Object.keys(vars), `${js} ${sobra}`)(...Object.values(vars));
}

/* csTex de um texel cinza dentro de uma região cinza, pelas linhas que o personagem com mapa compila. */
function fatorDaTextura(f, texel, regiao) {
  const trecho = f.match(/float csMx = [\s\S]*?csTex = [^;]+;/)?.[0]; if (!trecho) throw new Error('não achei o fator da textura');
  const js = trecho.replace(/^\s*#(ifdef USE_MAP|endif)\s*$/gm, '').replace(/\/\/.*$/gm, '').replace('texture2D(map, vMapUv, csAlbLod).rgb', 'regiao').replace(/\b(?:float|vec3)\s+(\w+)\s*=/g, 'let $1 =');
  if (/#|texture2D/.test(js)) throw new Error(`fator da textura desconhecido: ${js}`);
  const cinza = (v) => ({ r: v, g: v, b: v });
  return new Function('diffuseColor', 'regiao', 'max', 'clamp', `let csTex = 1; ${js} return csTex;`)(cinza(texel), cinza(regiao), Math.max, (x, a, b) => Math.min(b, Math.max(a, x)));
}

/* csVolume na superfície de um cilindro em pé de raio `raio`: a diferença entre pixels vizinhos vem da geometria (tela de 800 px, campo de 70 graus). */
function volume(f, raio, nv, d) {
  const corpo = f.match(/float csVolume\([^)]*\) \{([\s\S]*?)\n\}/)?.[1]; if (!corpo) throw new Error('não achei csVolume');
  const js = corpo.replace(/\b(?:float|vec3)\s+(\w+)\s*=/g, 'const $1 ='); if (!/^[\w\s.,;()*+/=-]*$/.test(js)) throw new Error(`csVolume desconhecida: ${js}`);
  const px = 2 * d * Math.tan(35 * Math.PI / 180) / 800, passo = { P: [[px / nv, 0, 0], [0, px, 0]], N: [[px / nv / raio, 0, 0], [0, 0, 0]] };
  const vars = { csP: 'P', csN: 'N', csV: 'V', csD: d, dFdx: (k) => passo[k][0], dFdy: (k) => passo[k][1], dot: (a, b) => (a === 'N' && b === 'V' ? nv : a.reduce((s, v, i) => s + v * b[i], 0)), sqrt: Math.sqrt, max: Math.max, mix, smoothstep };
  return new Function(...Object.keys(vars), js)(...Object.values(vars));
}

const falhas = [], confere = (id, onde, ok, frase) => { if (!ok) falhas.push(`${id} ${onde}: ${frase}`); };
const NVS = Array.from({ length: 50 }, (_, i) => (i + 0.5) / 50);
for (const qualidade of ['high', 'low']) {
  guarda.awpbr_settings = JSON.stringify({ quality: qualidade });
  const { applyCharFX, charRimColor } = await import(`../../public/js/characters.js?rim=${qualidade}`), { PALETA } = await import('../../public/js/paleta.js');
  const media = {};
  for (const faccao of Object.keys(PALETA)) {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    applyCharFX(new THREE.MeshStandardMaterial(), charRimColor({ team: faccao })).onBeforeCompile(shader);
    let f = shader.fragmentShader; const u = shader.uniforms, cor = u.csRimColor.value.toArray(), L = lum(cor);
    if (MUT && (!MUTANTES[MUT][3] || MUTANTES[MUT][3] === qualidade)) { const [, de, para] = MUTANTES[MUT], novo = f.replace(de, () => para); if (novo === f) throw new Error(`mutante ${MUT} não aplicou`); f = novo; }
    const csF = f.match(/float csF\s*=[^;]+;/)?.[0], corpo = f.match(/vec3 csRim\([^)]*\) \{([\s\S]*?)\n\}/)?.[1], luz = f.match(/outgoingLight \+= ([^;]*csRim[^;]*);/)?.[1], banda = luz?.match(/^csRim\(csF, csNV, csDist, ([\d.]+)\) \* \(csUpW \* (?:csVolume\(vViewPosition, normalize\(vNormal\), csV, csDist\)|1\.0)\)$/)?.[1], filtra = /csVolume\(vV/.test(luz);
    if (!csF || !luz) throw new Error('não achei a borda somada à luz do personagem');
    const passa = /csCor = \(irradiance \+ iblIrradiance\) \/ max\(csAL \+ csAdd, 1e-4\);/.test(f);
    // cor da borda somada num ponto: `lugar` é a cor da luz ali, com luminância 1
    const borda = (d, nv, lugar, tex = 1) => cor.map((c, k) => { const n = { csRimColor: c, csLuma: L, csCor: passa ? lugar[k] : 1, csTex: tex, csRimNear: u.csRimNear.value, csRimFar: u.csRimFar.value, csRimPow: u.csRimPow.value, csRimEdge: u.csRimEdge.value, csNV: nv, csD: d, csDist: d, csUpW: 1 }; const F = conta(csF, 'return csF;', n);
      return banda ? conta(corpo, '', { ...n, csF: F, csBanda: +banda }) : conta('', `return ${luz};`, { ...n, csF: F }); });
    const antes = (d, nv) => { const F = (1 - nv) ** 1.7 + (qualidade === 'high' ? 1.35 * (1 - nv) ** 6 : 0); return cor.map((c) => c * F * mix(0.18, 0.82, smoothstep(4, 34, d))); };
    const soma = (g, d, ...r) => NVS.map((nv) => g(d, nv, ...r)).reduce((s, c) => s.map((v, k) => v + c[k] / NVS.length), [0, 0, 0]);
    const NEUTRA = [1, 1, 1], q = [1.5, 0.95, 0.5], QUENTE = q.map((v) => v / lum(q));
    for (const d of [1, 2, 3, 4, 5]) { const b = soma(borda, d, NEUTRA), a = soma(antes, d), k = soma(borda, d, QUENTE), onde = `${qualidade} ${faccao} ${d} m`;
      confere('RIM1', onde, satura(b) <= satura(a) * 0.1 + 1e-9, `saturação ${satura(b).toFixed(3)}, teto ${(satura(a) * 0.1).toFixed(3)}; a cor da facção tinge preto, cabelo e pele`);
      confere('RIM2', onde, lum(b) >= lum(a), `luz da borda ${lum(b).toFixed(4)}, antes ${lum(a).toFixed(4)}; o corpo escuro perde contorno na sombra`);
      confere('RIM4', onde, k[0] / k[2] >= (b[0] / b[2]) * 1.2, `vermelho sobre azul ${(k[0] / k[2]).toFixed(2)} sob luz quente e ${(b[0] / b[2]).toFixed(2)} sob luz neutra; a borda não segue a luz do lugar`); }
    for (const v of [0.9, 1.1]) for (const d of [2, 4, 5, 10, 26]) { const k = lum(soma(borda, d, NEUTRA, fatorDaTextura(f, 0.3 * v, 0.3))) / lum(soma(borda, d, NEUTRA)), quer = d <= 5 ? v : 1;
      confere('RIM5', `${qualidade} ${faccao} ${d} m`, Math.abs(k - quer) < 1e-6, `texel a ${v} da região deixa a borda a ${k.toFixed(2)}, tem de ser ${quer}; de perto a borda vira tinta lisa por cima da pintura`); }
    for (const d of [1, 2, 4, 6, 10, 20, 34]) { const v = (r, nv) => (filtra ? volume(f, r, nv, d) : 1), dobra = Math.max(v(0.01, 0.1), v(0.01, 0.3), v(0.01, 0.6)), face = v(1, 0.35), membro = Math.min(v(0.05, 0.1), v(0.05, 0.6), v(0.105, 0.1), v(0.105, 0.4));
      confere('RIM6', `${qualidade} ${faccao} ${d} m`, membro > 0.99 && (d > 10 ? Math.min(dobra, face) > 0.99 : Math.max(dobra, face) < 0.02), `borda da dobra ${dobra.toFixed(2)}, da face plana ${face.toFixed(2)} e do contorno do membro ${membro.toFixed(2)}; cinto vira pontinho claro, colete vira chapa cinza, ou o corpo perde contorno`); }
    for (const d of [10, 14, 18, 22, 26, 30, 34, 45]) { const pior = Math.min(...NVS.map((nv) => lum(borda(d, nv, NEUTRA)) / lum(antes(d, nv)))), b = soma(borda, d, NEUTRA), a = soma(antes, d);
      confere('RIM3', `${qualidade} ${faccao} ${d} m`, pior >= 1 - 1e-9 && croma(b) >= croma(a) * 0.6, `luz ${pior.toFixed(2)} da de antes (≥1) e cor ${(croma(b) / croma(a)).toFixed(2)} (≥0,60); o inimigo some no fundo ou perde a facção`); }
    for (const d of [2, 4, 5, 7.5, 10, 26]) (media[d] ??= []).push([lum(soma(borda, d, NEUTRA)) / lum(soma(antes, d)), croma(soma(borda, d, NEUTRA)) / croma(soma(antes, d))]);
  }
  console.log(`${qualidade.padEnd(4)} luz e cor da borda sobre as de antes: ${Object.entries(media).map(([d, l]) => `${d} m ${[0, 1].map((i) => (l.reduce((s, x) => s + x[i], 0) / l.length).toFixed(2)).join(' e ')}`).join(' · ')}`);
}
for (const frase of falhas) console.log(`x ${frase}`);
console.log(falhas.length ? `RIM: ${falhas.length} falha(s); a borda mora em csRim, public/js/characters.js` : 'RIM: verde');
process.exit(falhas.length ? 1 : 0);
