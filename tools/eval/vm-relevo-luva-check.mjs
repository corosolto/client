#!/usr/bin/env node
// Luva da fábrica em 1ª pessoa: a cor do time não pode apagar costura, painéis e pregas.
// Caso, figura e limites: docs/visual-consistency/LUVA-1P.md.
import { readFile } from 'node:fs/promises';

globalThis.location = { search: '' };
const THREE = await import('three');
const MAOS_URL = new URL('../../public/js/vmhands.js', import.meta.url);
const VM_URL = new URL('../../public/js/authoredvm.js', import.meta.url);
const FONTES = { maos: await readFile(MAOS_URL, 'utf8'), vm: await readFile(VM_URL, 'utf8') };
let serie = 0;
const importa = (fonte) => import(`data:text/javascript;base64,${Buffer.from(`${fonte.replace(/from '([^']+)'/g, (_, s) =>
  `from '${s.startsWith('.') ? new URL(s, MAOS_URL).href : import.meta.resolve(s)}'`)}\n// ${serie += 1}`).toString('base64')}`);

const PAPEIS = [['glove', 'CoroSolto_FP_Glove', 'T_Glove01'], ['cloth', 'CoroSolto_FP_Cloth', 'T_Cloth01']];
const compartilhadas = () => new Map(['T_Arm01', 'T_Glove01', 'T_Cloth01'].flatMap((b) => ['B', 'N', 'ORM']
  .map((s) => { const t = new THREE.Texture(); t.name = `${b}_${s}`; return [t.name, t]; })));
const doGlb = (name) => { const m = new THREE.MeshStandardMaterial({ name }); m.normalMap = new THREE.Texture(); m.normalMap.name = 'normal-do-glb'; return m; };
// Compila como o renderer: o texto do shader físico passa pelo onBeforeCompile do material.
function compila(material) {
  const shader = { uniforms: {}, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  material.onBeforeCompile(shader);
  return shader;
}
const multiplica = (s) => /diffuseColor\.rgb \*= mix\(1\.0, clamp\(pow\(vmLuz/.test(s.fragmentShader);
const protegePele = (s) => /vmTecido = smoothstep\([^;]*sampledDiffuseColor/.test(s.fragmentShader)
  && /normal = normalize\(mix\(nonPerturbedNormal, normal, vmTecido\)\)/.test(s.fragmentShader);

async function audita(fontes) {
  const checks = [], check = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail });
  const semRede = await importa(fontes.maos);
  semRede.registrarRelevoDaMao(null);
  const lisa = semRede.applyTeamHandMaterial(doGlb('CoroSolto_FP_Glove'), { faction: 'E' }, 'pistol');
  check('sem-textura-volta-lisa', !lisa.normalMap && !lisa.roughnessMap && !compila(lisa).uniforms.vmRelevo,
    'sem as texturas compartilhadas a luva fica na cor do time, sem quebrar');
  const { applyTeamHandMaterial, refreshTeamHands, registrarRelevoDaMao } = await importa(fontes.maos);
  const shared = compartilhadas();
  registrarRelevoDaMao(shared);
  for (const [papel, nome, base] of PAPEIS) {
    const m = applyTeamHandMaterial(doGlb(nome), { faction: 'E' }, 'pistol'), s = compila(m);
    check(`${papel}-tem-relevo`, m.normalMap === shared.get(`${base}_N`) && m.aoMap === shared.get(`${base}_ORM`),
      `${papel}: normal e oclusão têm de vir da textura comum, a mesma em toda arma`);
    check(`${papel}-sem-brilho`, !m.roughnessMap && m.roughness === 0.86, `${papel}: o brilho da textura comum esbranquiça o dorso; o tecido fica fosco`);
    check(`${papel}-tem-paineis`, multiplica(s) && s.uniforms.vmRelevo?.value === shared.get(`${base}_B`),
      `${papel}: o desenho dos painéis tem de multiplicar a cor do time`);
  }
  for (const layout of ['ak', 'knife']) {
    const m = applyTeamHandMaterial(doGlb('CoroSolto_FP_Gloves'), { faction: 'E' }, layout);
    check(`${layout}-fica-como-esta`, !m.normalMap && !m.roughnessMap && !compila(m).uniforms.vmRelevo,
      `${layout}: outro rig, outras UVs; o relevo do SK_Arms_Mono não serve`);
  }
  const semDedos = applyTeamHandMaterial(doGlb('CoroSolto_FP_Glove'), { faction: 'F' }, 'pistol');
  const inteira = applyTeamHandMaterial(doGlb('CoroSolto_FP_Glove'), { faction: 'E' }, 'pistol');
  check('dedo-exposto-sem-trico', protegePele(compila(semDedos)), 'luva sem dedos: a pele não leva painel nem costura');
  check('programas-separados', semDedos.customProgramCacheKey() !== inteira.customProgramCacheKey(),
    'a chave tem de separar a luva sem dedos, senão as duas dividem o mesmo shader');
  const mesh = { material: inteira };
  refreshTeamHands([mesh], { faction: 'B' });
  check('troca-de-time-mantem', mesh.material !== inteira && mesh.material.normalMap === shared.get('T_Glove01_N') && multiplica(compila(mesh.material)),
    'trocar de time não pode voltar à luva lisa');
  check('carga-registra', /legacyHands \? sharedArmTextures\(\) : golden \? Promise\.resolve\(null\) : relevoDaMao\(\)/.test(fontes.vm)
    && /relevoDaMao = \(\) => Promise\.race\(\[sharedArmTextures\(\), atrasoRede\(\d+\)\]\)\.then\(\(shared\) => registrarRelevoDaMao\(shared\)\)/.test(fontes.vm),
  'a carga da arma tem de registrar as texturas antes de vestir a mão, com teto de espera');
  globalThis.location = { search: '?vmrelevo=0' };
  const off = await importa(fontes.maos);
  globalThis.location = { search: '' };
  off.registrarRelevoDaMao(shared);
  const desligada = off.applyTeamHandMaterial(doGlb('CoroSolto_FP_Glove'), { faction: 'E' }, 'pistol');
  check('kill-switch', !desligada.normalMap && !compila(desligada).uniforms.vmRelevo, '?vmrelevo=0 tem de devolver a luva lisa');
  return checks;
}

const checks = await audita(FONTES);
const result = { ok: checks.every((c) => c.ok), checks };
if (process.argv.includes('--mutantes')) {
  const mutacoes = [
    ['relevo-mudo', 'maos', "if (layout === 'pistol') aplicarRelevo(", "if (layout === 'nenhum') aplicarRelevo(", 'glove-tem-relevo'],
    ['relevo-em-todo-rig', 'maos', "if (layout === 'pistol') aplicarRelevo(", 'if (layout) aplicarRelevo(', 'ak-fica-como-esta'],
    ['painel-mudo', 'maos', '  diffuseColor.rgb *= mix(', '  vec3 vmMorto = vec3(1.0) * mix(', 'glove-tem-paineis'],
    ['brilho-de-volta', 'maos', '  material.aoMapIntensity = 0.6;', '  material.roughnessMap = material.aoMap;', 'glove-sem-brilho'],
    ['ancora-errada', 'maos', ".replace('#include <map_fragment>',", ".replace('#include <map_fragmento>',", 'glove-tem-paineis'],
    ['trico-na-pele', 'maos', "fingerless && role === 'glove'", 'false', 'dedo-exposto-sem-trico'],
    ['chave-unica', 'maos', '`vm-relevo-${role}-${semDedo}`', '`vm-relevo-${role}`', 'programas-separados'],
    ['chave-presa', 'maos', 'if (!RELEVO || !cor)', 'if (!cor)', 'kill-switch'],
    ['carga-sem-registro', 'vm', 'golden ? Promise.resolve(null) : relevoDaMao()', 'Promise.resolve(null)', 'carga-registra'],
  ];
  result.mutations = [];
  for (const [name, alvo, de, para, esperado] of mutacoes) {
    if (FONTES[alvo].split(de).length !== 2) throw new Error(`MUTAÇÃO NÃO APLICOU: ${name}`);
    const failed = (await audita({ ...FONTES, [alvo]: FONTES[alvo].replace(de, () => para) })).filter((c) => !c.ok).map((c) => c.name);
    result.mutations.push({ name, detected: failed.includes(esperado), failed });
    result.ok &&= failed.includes(esperado);
  }
}
console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exitCode = 1;
