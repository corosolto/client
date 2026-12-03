/* ============================================================================
   javaporcos-folhagem-orcamento.mjs — ORÇAMENTO DE GPU DA FOLHAGEM DA MATA

   POR QUE EXISTE
   Triagem de GPU real (iGPU AMD RADV, 1920×1080, 02/12/2026): o Javaporcos roda a ~11 FPS e esconder
   o material `mata-folhagem` leva o quadro de 93 para 48 ms. Cada camada de cartão com
   alphaTest é sombreada inteira, então o custo é por fragmento da folha: as luzes que
   cada fragmento avalia e as texturas que ele lê.

   O QUE ELE MEDE (mapa real via harness, programa de shader resolvido como o three monta)
     JPFOLHA1  o fragmento da folhagem não avalia PointLight nem SpotLight: o laço de luz
             local some do código vivo (fora de `#if 0`), e o sol e o hemi continuam.
     JPFOLHA2  sem `emissiveMap`: o emissivo continua multiplicado pela amostra do `map`
             (mesmo resultado, uma leitura de textura a menos).
     JPFOLHA3  copas na faixa de horizonte entre PISO_HORIZONTE e TETO_HORIZONTE nos três
             mapas que usam esta mata. Staging de 02/12/2026: 7202; aceito na crítica: 4435.
             Teto segura o custo; piso segura o horizonte (o CHAO2 só cobra 50 por lado).
     JPFOLHA4  a franja distante existe nos três mapas, barata e sem buraco: um desenho, até
             TETO_ANEL copas, sem sombra, e de v = 58 olhando para fora em cada lado nenhum vão
             de azimute acima de VAO_MAX graus entre copas. Sem ela o céu a oeste cresceu 17 a 21%.
             Cada copa fica entre ALTURA_MIN e ALTURA_MAX do chão (o código põe de 8,7 a 13,7 m), e
             montar o mapa com outra semente de partida dá o mesmo anel.

   USO
     node tools/eval/javaporcos-folhagem-orcamento.mjs
     node tools/eval/javaporcos-folhagem-orcamento.mjs --mutante=luz-local    # JPFOLHA1 vermelha
     node tools/eval/javaporcos-folhagem-orcamento.mjs --mutante=emissivemap  # JPFOLHA2 vermelha
     node tools/eval/javaporcos-folhagem-orcamento.mjs --mutante=horizonte    # JPFOLHA3 vermelha (teto)
     node tools/eval/javaporcos-folhagem-orcamento.mjs --mutante=horizonte-ralo  # JPFOLHA3 vermelha (piso)
     node tools/eval/javaporcos-folhagem-orcamento.mjs --mutante=franja-sem-oeste  # JPFOLHA4 vermelha
     node tools/eval/javaporcos-folhagem-orcamento.mjs --mutante=franja-enterrada  # JPFOLHA4 vermelha (altura)
     node tools/eval/javaporcos-folhagem-orcamento.mjs --mutante=franja-aleatoria  # JPFOLHA4 vermelha (repetível)
   Mutante só passa se a regra esperada, e só ela, ficar vermelha.
   ============================================================================ */
import { THREE, initTextures, bootGame } from './harness.mjs';

const PISO_HORIZONTE = 4400, TETO_HORIZONTE = 4500;
const TETO_ANEL = 700, VAO_MAX = 1.5, ALTURA_MIN = 8, ALTURA_MAX = 14.5;
const MAPAS = ['invasao_javaporcos', 'distrito_rural', 'vila_da_mata'];
const MUTANTES = { 'luz-local': 'JPFOLHA1', emissivemap: 'JPFOLHA2', horizonte: 'JPFOLHA3', 'horizonte-ralo': 'JPFOLHA3',
  'franja-sem-oeste': 'JPFOLHA4', 'franja-enterrada': 'JPFOLHA4', 'franja-aleatoria': 'JPFOLHA4' };
const mutante = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10) || '';
if (mutante && !MUTANTES[mutante]) throw new Error(`mutante desconhecido: ${mutante}`);

const texturas = initTextures();
const jogos = MAPAS.map((id) => bootGame(id, { textures: texturas }));
const reprises = MAPAS.map((id) => bootGame(id, { textures: texturas, seed: 987654 }));
const jogo = jogos[0], ultimo = jogos.at(-1);
const folhas = [];
jogo.world.root.traverse((o) => { if (o.isInstancedMesh && o.material?.name === 'mata-folhagem') folhas.push(o); });
const folha = folhas[0]?.material;
if (!folha) throw new Error('mata-folhagem não encontrada no mundo: a régua não sabe medir');

if (mutante === 'luz-local') {
  const original = folha.onBeforeCompile;
  folha.onBeforeCompile = (sh, r) => {
    original(sh, r);
    sh.fragmentShader = sh.fragmentShader.replaceAll('#if 0', '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )');
  };
}
if (mutante === 'emissivemap') {
  folha.emissiveMap = folha.map;
  const original = folha.onBeforeCompile;
  folha.onBeforeCompile = (sh, r) => {
    original(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('totalEmissiveRadiance *= sampledDiffuseColor.rgb;', '#include <emissivemap_fragment>');
  };
}
if (mutante === 'horizonte') {
  for (const m of folhas.filter((o) => o.name === 'mata-copa-horizonte')) m.count = m.instanceMatrix.count;
  const extra = new THREE.InstancedMesh(folhas[0].geometry, folha, 3000);
  extra.name = 'mata-copa-horizonte';
  ultimo.world.root.add(extra);
}
if (mutante === 'franja-sem-oeste') ultimo.world.root.traverse((o) => {
  if (o.name !== 'mata-anel-horizonte') return;
  const m = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); if (m.elements[12] < -200 && Math.abs(m.elements[14]) < 200) o.setMatrixAt(i, zero); }
});
const cadaCopa = (g, muda) => g.world.root.traverse((o) => {
  if (o.name !== 'mata-anel-horizonte') return;
  const m = new THREE.Matrix4();
  for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); muda(m.elements); o.setMatrixAt(i, m); }
});
if (mutante === 'franja-enterrada') for (const g of [ultimo, reprises.at(-1)]) cadaCopa(g, (e) => { e[13] -= 60; });
if (mutante === 'franja-aleatoria') cadaCopa(reprises.at(-1), (e) => { e[12] += Math.random() - 0.5; });
if (mutante === 'horizonte-ralo') ultimo.world.root.traverse((o) => { if (o.name === 'mata-copa-horizonte') o.count >>= 1; });

/* Programa de fragmento como o WebGLProgram monta: onBeforeCompile sobre o ShaderLib
   do tipo, includes resolvidos e trechos de `#if 0` descartados (o resto do pré-processador
   fica com o driver; aqui só importa o que a folha sempre executa). */
const resolve = (src) => src.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (_, nome) => {
  const chunk = THREE.ShaderChunk[nome];
  if (chunk === undefined) throw new Error(`chunk desconhecido: ${nome}`);
  return resolve(chunk);
});
function vivo(src) {
  const pilha = [], saida = [];
  const morto = () => pilha.at(-1)?.morto || false;
  for (const linha of src.split('\n')) {
    const t = linha.trim();
    if (/^#if/.test(t)) { const pai = morto(); pilha.push({ pai, zero: /^#if\s+0\b/.test(t), morto: pai || /^#if\s+0\b/.test(t) }); continue; }
    if (/^#el/.test(t)) { const q = pilha.at(-1); if (q?.zero) { q.zero = false; q.morto = q.pai; } continue; }
    if (/^#endif/.test(t)) { pilha.pop(); continue; }
    if (!morto()) saida.push(linha);
  }
  return saida.join('\n');
}
const tipo = { MeshStandardMaterial: 'physical', MeshPhysicalMaterial: 'physical', MeshLambertMaterial: 'lambert' }[folha.type];
if (!tipo) throw new Error(`tipo de material inesperado na folhagem: ${folha.type}`);
const sh = { uniforms: {}, vertexShader: THREE.ShaderLib[tipo].vertexShader, fragmentShader: THREE.ShaderLib[tipo].fragmentShader };
folha.onBeforeCompile?.(sh, null);
const frag = vivo(resolve(sh.fragmentShader));

const falhas = [];
const regra = (id, ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${id} ${msg}`); if (!ok) falhas.push(id); };

const chamada = (fn) => new RegExp(`(?<!\\b(?:void|vec3|float) )\\b${fn}\\s*\\(`).test(frag);   // chamada, não a definição
const pontual = chamada('getPointLightInfo'), spot = chamada('getSpotLightInfo');
const sol = chamada('getDirectionalLightInfo'), hemi = chamada('getHemisphereLightIrradiance');
regra('JPFOLHA1', !pontual && !spot && sol && hemi,
  `laço de luz da folha: point ${pontual ? 'SIM' : 'não'}, spot ${spot ? 'SIM' : 'não'}, sol ${sol ? 'sim' : 'NÃO'}, hemi ${hemi ? 'sim' : 'NÃO'}`);

const leituraEmissiva = /texture2D\(\s*emissiveMap/.test(frag);
const emissivoPeloMap = /totalEmissiveRadiance\s*\*=\s*sampledDiffuseColor\.rgb/.test(frag);
regra('JPFOLHA2', !folha.emissiveMap && !leituraEmissiva && emissivoPeloMap && folha.emissive.getHex() !== 0,
  `emissiveMap ${folha.emissiveMap ? 'PRESENTE' : 'ausente'}, emissivo × amostra do map ${emissivoPeloMap ? 'sim' : 'NÃO'}, emissive #${folha.emissive.getHexString()}`);

const porMapa = jogos.map((g, i) => {
  let n = 0;
  g.world.root.traverse((o) => { if (o.name === 'mata-copa-horizonte') n += o.count; });
  return [MAPAS[i], n];
});
regra('JPFOLHA3', porMapa.every(([, n]) => n >= PISO_HORIZONTE && n <= TETO_HORIZONTE),
  `copas no horizonte ${porMapa.map(([id, n]) => `${id} ${n}`).join(', ')} (piso ${PISO_HORIZONTE}, teto ${TETO_HORIZONTE}; staging 02/12: 7202)`);

const LADOS = { N: [0, -58, 0, -1], S: [0, 58, 0, 1], O: [-58, 0, -1, 0], L: [58, 0, 1, 0] };
const franjas = jogos.map((g, i) => {
  const malhas = []; g.world.root.traverse((o) => { if (o.name === 'mata-anel-horizonte') malhas.push(o); });
  const o = malhas[0], m = new THREE.Matrix4(); let pior = 90, baixa = Infinity, alta = -Infinity, igual = false;
  if (o) {
    pior = 0;
    for (let k = 0; k < o.count; k++) {
      o.getMatrixAt(k, m); const e = m.elements, h = e[13] - g.world.terrainHeightAt(e[12], e[14]);
      if (m.getMaxScaleOnAxis() > 0) { baixa = Math.min(baixa, h); alta = Math.max(alta, h); }
    }
    let outra = null; reprises[i].world.root.traverse((p) => { if (p.name === 'mata-anel-horizonte') outra = p; });
    const mesmos = (a, b) => !!a && !!b && a.length === b.length && a.every((v, k) => v === b[k]);
    igual = !!outra && outra.count === o.count && mesmos(o.instanceMatrix.array, outra.instanceMatrix.array) && mesmos(o.instanceColor?.array, outra.instanceColor?.array);
    for (const [x, z, dx, dz] of Object.values(LADOS)) {
      const arcos = [];
      for (let k = 0; k < o.count; k++) {
        o.getMatrixAt(k, m); const ex = m.elements[12] - x, ez = m.elements[14] - z, raio = m.getMaxScaleOnAxis();
        if (raio === 0 || ex * dx + ez * dz <= 0) continue;
        arcos.push([Math.atan2(ex * -dz + ez * dx, ex * dx + ez * dz), Math.atan2(raio * 0.5, Math.hypot(ex, ez))]);
      }
      arcos.sort((a, b) => a[0] - b[0]);
      let fim = -40 * Math.PI / 180;
      for (const [a, w] of arcos) { if (a - w > fim && fim < 40 * Math.PI / 180) pior = Math.max(pior, (Math.min(a - w, 40 * Math.PI / 180) - fim) * 180 / Math.PI); fim = Math.max(fim, a + w); }
      if (fim < 40 * Math.PI / 180) pior = Math.max(pior, 40 - fim * 180 / Math.PI);
    }
  }
  return { id: MAPAS[i], n: o?.count || 0, pior, baixa, alta, igual, ok: malhas.length === 1 && o.count > 0 && o.count <= TETO_ANEL && !o.castShadow && o.material === folha && pior <= VAO_MAX && baixa >= ALTURA_MIN && alta <= ALTURA_MAX && igual };
});
regra('JPFOLHA4', franjas.every((f) => f.ok), `franja ${franjas.map((f) => `${f.id} ${f.n} copas, maior vão ${f.pior.toFixed(2)}°, altura ${f.baixa.toFixed(1)} a ${f.alta.toFixed(1)} m, repetível ${f.igual ? 'sim' : 'NÃO'}`).join('; ')} (teto ${TETO_ANEL}, vão ${VAO_MAX}°)`);

if (mutante) {
  if (falhas.join() !== MUTANTES[mutante]) { console.error(`✗ mutante ${mutante}: esperava só ${MUTANTES[mutante]} vermelha, veio ${falhas.join(', ') || 'nada'}`); process.exit(1); }
  console.log(`✓ mutante ${mutante} reprovou ${falhas.join(', ')}, como devia`);
  process.exit(0);
}
process.exit(falhas.length ? 1 : 0);
