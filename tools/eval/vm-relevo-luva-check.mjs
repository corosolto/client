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
// Executa em JS o GLSL injetado (cor, aspereza e oclusão) e devolve o que ele fez com um ponto da luva.
const luz = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const porCanal = (f) => (a, b, t) => (Array.isArray(a) ? a.map((v, i) => f(v, b[i], t)) : f(a, b, t));
const GLSL = {
  vec3: (...v) => (v.length === 1 ? [v[0], v[0], v[0]] : v), dot: (a, b) => a.reduce((t, v, i) => t + v * b[i], 0), pow: Math.pow,
  sin: Math.sin, min: Math.min, max: Math.max, clamp: (v, a, b) => Math.min(b, Math.max(a, v)), mix: porCanal((a, b, t) => a + (b - a) * t),
  distance: (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
  smoothstep: (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); },
};
const depois = (s, trecho) => new RegExp(`#include <${trecho}>\\s*(?:#if[^\\n]*\\n)?([\\s\\S]*?)(?:#endif|#include)`).exec(s.fragmentShader)?.[1] || '';
function ponto(shader, { nitido, fundo = nitido, cor = [0.4, 0.02, 0.04], uv = 0, pixel = 0, ao = 1, couroNeutro = false, base = [1, 1, 1] }) {
  const corpo = depois(shader, 'map_fragment'), aspereza = depois(shader, 'roughnessmap_fragment'), oclusao = depois(shader, 'aomap_fragment');
  if (!/vmLuz/.test(corpo)) return { rgb: [NaN, NaN, NaN], couro: NaN, aspereza: NaN, difusa: NaN, brilho: NaN, sol: [NaN, NaN, NaN], ceu: [NaN, NaN, NaN] };
  const js = `${corpo}\n${/vmTecido/.test(aspereza) ? aspereza : ''}\n${/vmTecido/.test(oclusao) ? oclusao : ''}`
    .replace(/\b(?:float|vec2|vec3)\s+(?=vm[A-Z])/g, 'let ').replace(/\b(vmPonto|vmMiudo)\.[xy]/g, '$1')
    .replace(/\bvmTom\.([rgb])/g, (_, c) => `vmTom[${'rgb'.indexOf(c)}]`).replace(/(vmTom) \/= ([^;]+);/g, '$1 = vezes($1, 1 / ($2));')
    .replace(/(diffuseColor\.rgb|reflectedLight\.\w+) \*= ([^;]+);/g, (_, alvo, conta) => `${alvo} = vezes(${alvo}, ${conta});`);
  const vezes = (a, k) => a.map((v, i) => v * (Array.isArray(k) ? k[i] : k));
  const u = shader.uniforms;
  return Function(...Object.keys(GLSL), 'vezes', 'texture2D', 'fwidth', 'vmRelevo', 'vmAcab', 'vmFaixa', 'vmCouroCor', 'vMapUv', 'sampledDiffuseColor', 'ambientOcclusion', 'corDoTime', 'luz', `
    let vmTecido = 1, vmCouro = 0, vmMalha = 0, vmTom = [1, 1, 1], roughnessFactor = 0.86;
    const diffuseColor = { rgb: [...corDoTime] }, reflectedLight = { directDiffuse: [1], directSpecular: [1, 1, 1], indirectSpecular: [1, 1, 1] };
    ${js}
    return { rgb: diffuseColor.rgb, couro: vmCouro, aspereza: roughnessFactor, difusa: reflectedLight.directDiffuse[0], brilho: luz(reflectedLight.directSpecular), sol: reflectedLight.directSpecular, ceu: reflectedLight.indirectSpecular };`)(
    ...Object.values(GLSL), vezes, (_t, _uv, borrao) => ({ rgb: borrao ? fundo : nitido }), () => pixel, null, u.vmAcab?.value, u.vmFaixa?.value,
    couroNeutro ? [1, 1, 1] : u.vmCouroCor?.value.toArray(), uv, { rgb: cor }, ao, base, luz);
}
const fatorDaCor = (shader, relevo, cor) => ponto(shader, { nitido: relevo, cor, couroNeutro: true }).rgb[0];
const cinza = (v) => [v, v, v];
const REF = { glove: 0.083, cloth: 0.095 }; // cinza médio de cada _B, em linear (LUVA-1P.md)
const FAIXA = [0.78, 1.25];                 // painel legível sem mancha clara nem polegar escuro (LUVA-1P.md)
const PELE = [0.474, 0.251, 0.138];
// Cinza médio de cada parte de T_Glove01_B, em linear, e a oclusão entre os dedos e no dorso (LUVA-1P.md).
const COURO = { palma: 0.207, faixaDoDedo: 0.033, ladoDoPolegar: 0.033 }, TECIDO = { dorso: 0.051, dedo: 0.084, tira: 0.057 };
const OCLUSAO = { entreDedos: 0.43, dorso: 0.83 };
const comForca = (ao) => 1 - (1 - ao) * OCLUSAO_K.v, OCLUSAO_K = { v: 1 };   // aoMapIntensity do material
const perto = (a, b) => Math.abs(a - b) < 1e-3;
const TRAMA = { glove: 170, cloth: 260 };   // fios por UV, os de RELEVO_K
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
  const { applyTeamHandMaterial, refreshTeamHands, registrarRelevoDaMao, DEVOLVE_DA_MAO } = await importa(fontes.maos);
  const shared = compartilhadas();
  registrarRelevoDaMao(shared);
  for (const [papel, nome, base] of PAPEIS) {
    const m = applyTeamHandMaterial(doGlb(nome), { faction: 'E' }, 'pistol'), s = compila(m);
    check(`${papel}-tem-relevo`, m.normalMap === shared.get(`${base}_N`) && m.aoMap === shared.get(`${base}_ORM`),
      `${papel}: normal e oclusão têm de vir da textura comum, a mesma em toda arma`);
    check(`${papel}-sem-brilho`, !m.roughnessMap && m.roughness === 0.86, `${papel}: o brilho da textura comum esbranquiça o dorso; o tecido fica fosco`);
    check(`${papel}-tem-paineis`, multiplica(s) && s.uniforms.vmRelevo?.value === shared.get(`${base}_B`),
      `${papel}: o desenho dos painéis tem de multiplicar a cor do time`);
    const [preto, vinco, medio, claro, branco] = [0, REF[papel] * 0.7, REF[papel], REF[papel] * 1.4, 1].map((v) => fatorDaCor(s, cinza(v)) / (papel === 'glove' ? DEVOLVE_DA_MAO : 1));   // a luz devolvida tem teto em mao-nao-escurece
    check(`${papel}-painel-na-faixa`, perto(medio, 1) && perto(preto, FAIXA[0]) && perto(branco, FAIXA[1]) && vinco < 0.95 && claro > 1.05,
      `${papel}: preto ${preto.toFixed(2)}, vinco ${vinco.toFixed(2)}, médio ${medio.toFixed(2)}, claro ${claro.toFixed(2)}, branco ${branco.toFixed(2)}`);
  }
  for (const layout of ['ak', 'knife']) {
    const m = applyTeamHandMaterial(doGlb('CoroSolto_FP_Gloves'), { faction: 'E' }, layout);
    check(`${layout}-fica-como-esta`, !m.normalMap && !m.roughnessMap && !compila(m).uniforms.vmRelevo,
      `${layout}: outro rig, outras UVs; o relevo do SK_Arms_Mono não serve`);
  }
  const [luva, manga] = PAPEIS.map(([, nome]) => compila(applyTeamHandMaterial(doGlb(nome), { faction: 'E' }, 'pistol')));
  OCLUSAO_K.v = applyTeamHandMaterial(doGlb('CoroSolto_FP_Glove'), { faction: 'E' }, 'pistol').aoMapIntensity;
  const parte = (s, v, mais) => ponto(s, { nitido: cinza(v), ...mais }), quarto = (papel) => 0.25 / TRAMA[papel];
  const couro = Object.values(COURO).map((v) => parte(luva, v)), tecido = Object.values(TECIDO).map((v) => parte(luva, v));
  check('couro-separado-do-tecido', couro.every((p) => p.couro > 0.95) && tecido.every((p) => p.couro < 0.05)
    && Object.values({ ...COURO, ...TECIDO }).every((v) => parte(manga, v).couro === 0),
  `couro ${couro.map((p) => p.couro.toFixed(2))}, tecido ${tecido.map((p) => p.couro.toFixed(2))}, manga sem couro`);
  check('couro-com-brilho-proprio', couro[0].aspereza >= 0.4 && tecido[0].aspereza - couro[0].aspereza >= 0.3 && tecido[0].aspereza >= 0.86,
    `aspereza do couro ${couro[0].aspereza.toFixed(2)} e do tecido ${tecido[0].aspereza.toFixed(2)}: abaixo de 0,4 volta a mancha branca`);
  const filtro = parte(luva, COURO.palma).rgb.map((v, i) => v / ponto(luva, { nitido: cinza(COURO.palma), couroNeutro: true }).rgb[i]);
  check('couro-mais-escuro-que-o-tecido', luz(filtro) <= 0.85 && luz(filtro) >= 0.4 && Math.min(...filtro) > 0.35,
    `o couro filtra a cor do time em ${filtro.map((v) => v.toFixed(2)).join('/')}, sem trocar a cor`);
  // Vinho do Time E e claro do Time C, em linear; a faixa canelada tem riscos de 5,5 px em 2048 (LUVA-1P.md).
  const faixa = (base, mais) => parte(luva, COURO.faixaDoDedo, { base, ...mais }), vinho = faixa([0.262, 0.019, 0.032]), claro = faixa([0.701, 0.686, 0.610]);
  check('brilho-na-cor-da-luva', [vinho.sol, vinho.ceu].every((v) => v[1] / v[0] <= 0.85 && v[2] / v[0] <= 0.85 && luz(v) >= 0.75 && luz(v) <= 0.95) && claro.sol[2] / claro.sol[0] >= 0.75
    && tecido[0].ceu.every((v) => v === 1), `vinho: sol ${vinho.sol.map((v) => v.toFixed(2)).join('/')} e céu ${vinho.ceu.map((v) => v.toFixed(2)).join('/')}; claro: sol ${claro.sol.map((v) => v.toFixed(2)).join('/')}`);
  // A luva de antes só tinha o painel; a RBX5 pegou a mão 37% mais escura com esta régua verde.
  const partes = [...Object.values(COURO), ...Object.values(TECIDO)].map((v) => { const p = parte(luva, v, { ao: comForca(OCLUSAO.dorso) }); return luz(p.rgb) * p.difusa / Math.min(FAIXA[1], Math.max(FAIXA[0], (v / REF.glove) ** 0.3)); });
  const media = partes.reduce((a, b) => a + b, 0) / partes.length;
  check('mao-nao-escurece', media >= 0.98 && media <= 1.12 && Math.min(...partes) >= 0.85, `luz difusa a ${media.toFixed(2)} da luva sem couro, parte mais escura a ${Math.min(...partes).toFixed(2)}`);
  const risco = (v) => ponto(luva, { nitido: cinza(v * 1.4), fundo: cinza(v) }).rgb[0] / ponto(luva, { nitido: cinza(v * 0.6), fundo: cinza(v) }).rgb[0];
  check('canelado-apagado', risco(COURO.faixaDoDedo) <= 1.35 && risco(TECIDO.dorso) >= 1.35 && luva.uniforms.vmFaixa?.value.x >= 1.2
    && /texture2D\( normalMap, vNormalMapUv, vmFaixa\.x \* vmMalha \)/.test(luva.fragmentShader),
  `risco da faixa a ${risco(COURO.faixaDoDedo).toFixed(2)} contra ${risco(TECIDO.dorso).toFixed(2)} no tecido, relevo ${luva.uniforms.vmFaixa?.value.x} mips acima`);
  const costura = ponto(luva, { nitido: cinza(0.051), fundo: cinza(0.08) }).rgb[0] / parte(luva, 0.051).rgb[0];
  check('costura-aparece', costura < 0.85 && costura >= 0.7, `o vinco da costura fica a ${costura.toFixed(2)} do tecido em volta`);
  for (const [papel, s] of [['glove', luva], ['cloth', manga]]) {
    const fio = (v, mais) => parte(s, v, { uv: quarto(papel), ...mais }).rgb[0] / parte(s, v).rgb[0];
    check(`${papel}-trama-so-no-tecido`, fio(0.051) > 1.05 && perto(fio(0.051, { pixel: 0.01 }), 1) && (papel === 'cloth' || perto(fio(COURO.palma), 1)),
      `${papel}: trama ${fio(0.051).toFixed(2)} de perto e ${fio(0.051, { pixel: 0.01 }).toFixed(2)} quando o fio fica menor que o pixel`);
    check(`${papel}-trama-no-relevo`, /normal = normalize\(normal \+ tbn \* vec3\([^;]*\* vmAcab\.x \* vmTrama\);/.test(s.fragmentShader) && s.uniforms.vmAcab?.value.x >= 0.2,
      `${papel}: a trama entra também na luz, não só na cor`);
  }
  const [fresta, dorso] = [OCLUSAO.entreDedos, OCLUSAO.dorso].map((ao) => parte(luva, TECIDO.dedo, { ao: comForca(ao) }));
  check('sombra-entre-os-dedos', fresta.difusa / dorso.difusa <= 0.6 && fresta.brilho / dorso.brilho <= 0.6 && dorso.difusa >= 0.95,
    `luz direta entre os dedos a ${(fresta.difusa / dorso.difusa).toFixed(2)} da do dorso`);
  const semDedos = applyTeamHandMaterial(doGlb('CoroSolto_FP_Glove'), { faction: 'F' }, 'pistol');
  const inteira = applyTeamHandMaterial(doGlb('CoroSolto_FP_Glove'), { faction: 'E' }, 'pistol');
  const sombra = cinza(0), semDedosGlsl = compila(semDedos);
  check('dedo-exposto-sem-trico', protegePele(semDedosGlsl) && perto(fatorDaCor(semDedosGlsl, sombra, PELE), 1)
    && perto(fatorDaCor(semDedosGlsl, sombra) / DEVOLVE_DA_MAO, FAIXA[0]), 'luva sem dedos: a pele não leva painel nem costura, e o tecido leva');
  const pele = ponto(semDedosGlsl, { nitido: cinza(COURO.palma), fundo: cinza(0.13), cor: PELE, uv: quarto('glove'), ao: OCLUSAO.entreDedos });
  check('pele-sem-couro', pele.couro === 0 && perto(pele.rgb[0], 1) && perto(pele.aspereza, 0.86) && perto(pele.difusa, 1),
    'a pele à mostra não vira couro, não ganha trama e mantém a aspereza e a luz de antes');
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
    ['painel-mudo', 'maos', '  diffuseColor.rgb *= mix(1.0', '  float vmMorto = mix(1.0', 'glove-tem-paineis'],
    ['brilho-de-volta', 'maos', '  material.aoMapIntensity = 0.6;', '  material.roughnessMap = material.aoMap;', 'glove-sem-brilho'],
    ['faixa-larga', 'maos', '0.78, 1.25)', '0.0, 1.0)', 'glove-painel-na-faixa'],
    ['vinco-invertido', 'maos', 'pow(vmLuz / ${def.ref.toFixed(3)}, ${', 'pow(vmLuz / ${def.ref.toFixed(3)}, -${', 'glove-painel-na-faixa'],
    ['pele-sempre-tecido', 'maos', 'smoothstep(0.03, 0.10,', 'smoothstep(-2.0, -1.0,', 'dedo-exposto-sem-trico'],
    ['ancora-errada', 'maos', ".replace('#include <map_fragment>',", ".replace('#include <map_fragmento>',", 'glove-tem-paineis'],
    ['trico-na-pele', 'maos', "fingerless && role === 'glove'", 'false', 'dedo-exposto-sem-trico'],
    ['chave-unica', 'maos', '`vm-relevo-${role}-${semDedo}`', '`vm-relevo-${role}`', 'programas-separados'],
    ['chave-presa', 'maos', 'if (!RELEVO || !cor)', 'if (!cor)', 'kill-switch'],
    ['tudo-tecido', 'maos', "${role === 'glove' ? `vmMalha", "${role === 'nenhum' ? `vmMalha", 'couro-separado-do-tecido'],
    ['couro-na-manga', 'maos', "${role === 'glove' ? `vmMalha", "${role ? `vmMalha", 'couro-separado-do-tecido'],
    ['couro-na-pele', 'maos', 'smoothstep(0.10, 0.15, vmBase) * vmTecido);', 'smoothstep(0.10, 0.15, vmBase));', 'pele-sem-couro'],
    ['couro-fosco', 'maos', 'mix(vmAcab.w, vmAcab.z, vmCouro)', 'mix(vmAcab.w, vmAcab.w, vmCouro)', 'couro-com-brilho-proprio'],
    ['couro-da-cor-do-tecido', 'maos', 'mix(vec3(1.0), vmCouroCor, vmCouro)', 'mix(vec3(1.0), vec3(1.0), vmCouro)', 'couro-mais-escuro-que-o-tecido'],
    ['brilho-dourado', 'maos', 'reflectedLight.directSpecular *= vmTom;', '', 'brilho-na-cor-da-luva'],
    ['couro-espelha-o-ceu', 'maos', 'reflectedLight.indirectSpecular *= vmBrilho;', '', 'brilho-na-cor-da-luva'],
    ['brilho-que-apaga-luz', 'maos', 'dot(vmTom, vec3(0.2126, 0.7152, 0.0722)), 0.001)', 'max(max(vmTom.r, vmTom.g), max(vmTom.b, 0.001)), 0.001)', 'brilho-na-cor-da-luva'],
    ['fresta-no-dorso', 'maos', 'min(1.0, ambientOcclusion * ambientOcclusion / 0.8)', 'ambientOcclusion * ambientOcclusion', 'mao-nao-escurece'],
    ['couro-de-antes', 'maos', '[0.86, 0.79, 0.71]', '[0.66, 0.52, 0.46]', 'mao-nao-escurece'],
    ['luz-sem-devolver', 'maos', 'DEVOLVE_DA_MAO = 1.24', 'DEVOLVE_DA_MAO = 1.0', 'mao-nao-escurece'],
    ['risco-na-cor', 'maos', 'vmLuz = mix(vmLuz, vmBase, vmMalha * (1.0 - vmFaixa.y));', '', 'canelado-apagado'],
    ['risco-no-relevo', 'maos', 'vNormalMapUv, vmFaixa.x * vmMalha )', 'vNormalMapUv )', 'canelado-apagado'],
    ['costura-apagada', 'maos', '(vmLuz + 0.01) / (vmBase', '(vmBase + 0.01) / (vmBase', 'costura-aparece'],
    ['trama-sempre-ligada', 'maos', '(1.0 - smoothstep(0.2, 0.5, max(vmMiudo.x, vmMiudo.y)))', '1.0', 'glove-trama-so-no-tecido'],
    ['trama-sem-relevo', 'maos', ' * vmAcab.x * vmTrama);', ' * 0.0);', 'cloth-trama-no-relevo'],
    ['dedos-sem-sombra', 'maos', 'reflectedLight.directDiffuse *= vmFresta;', '', 'sombra-entre-os-dedos'],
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
