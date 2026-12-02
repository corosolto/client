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

   USO
     node tools/eval/javaporcos-folhagem-orcamento.mjs
     node tools/eval/javaporcos-folhagem-orcamento.mjs --mutante=luz-local    # JPFOLHA1 vermelha
     node tools/eval/javaporcos-folhagem-orcamento.mjs --mutante=emissivemap  # JPFOLHA2 vermelha
     node tools/eval/javaporcos-folhagem-orcamento.mjs --mutante=horizonte    # JPFOLHA3 vermelha (teto)
     node tools/eval/javaporcos-folhagem-orcamento.mjs --mutante=horizonte-ralo  # JPFOLHA3 vermelha (piso)
   ============================================================================ */
import { THREE, initTextures, bootGame } from './harness.mjs';

const PISO_HORIZONTE = 4400, TETO_HORIZONTE = 4500;
const MAPAS = ['invasao_javaporcos', 'distrito_rural', 'vila_da_mata'];
const MUTANTES = ['luz-local', 'emissivemap', 'horizonte', 'horizonte-ralo'];
const mutante = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10) || '';
if (mutante && !MUTANTES.includes(mutante)) throw new Error(`mutante desconhecido: ${mutante}`);

const texturas = initTextures();
const jogos = MAPAS.map((id) => bootGame(id, { textures: texturas }));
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

if (mutante) {
  if (!falhas.length) { console.error(`✗ mutante ${mutante} passou: a régua não morde`); process.exit(1); }
  console.log(`✓ mutante ${mutante} reprovou ${falhas.join(', ')}, como devia`);
  process.exit(0);
}
process.exit(falhas.length ? 1 : 0);
