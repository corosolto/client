#!/usr/bin/env node
/* cotovelo-3p-check.mjs — O IK DO BRAÇO EM 3ª PESSOA JOGA O COTOVELO PARA UM LADO NÃO NATURAL?

   POR QUE EXISTE (23/12/2026): o solver é CCD (handik.js), que põe a palma no alvo e não escolhe
   a direção do cotovelo. A hipótese era trocar por IK de dois ossos com polo. Esta régua mede
   antes: se o cotovelo já aponta para baixo e para fora, a troca não tem o que consertar.

   O QUE MEDE, em node, com buildCharacterModel, GLBs, clipes e IK reais, a 60 Hz, num roteiro com
   as trocas de estado. Cada quadro é comparado com o mesmo quadro do clipe sem IK nenhum.
     CT1 DIREÇÃO  giro do cotovelo dentro de SETOR_GRAUS (lib/cotovelo.mjs), nos dois braços
     CT2 DOBRA    ângulo interno ≤ RETO_GRAUS e dobradiça do mesmo lado do clipe (< 90°): cotovelo
                  no lugar certo com o braço torcido por dentro também reprova
     CT3 SALTO    o cotovelo anda por quadro no máximo TETO_SALTO_M a mais do que o clipe andou
     CT4 PALMA    palma a ≤ TETO_PEGADA_M do alvo (lib/grip-tolerancia.mjs)
     CT5 TREMOR   correndo, a arma anda por quadro no máximo TREMOR_MAX (lib/tremor-arma.mjs), o teto do
                  PS6 da postura-check.mjs, que no portão só cobra os corpos-base: aqui entram as skins
   Corpos: os quatro de referência e toda skin aprovada com `gripProfile` no manifesto. As de mascote
   (IK_L_SKIP) não têm IK de apoio: nelas CT4 não se aplica, o resto sim.
   A recarga com o pack de clipes desliga o IK: ali o cotovelo é do clipe e só o censo a mostra.

   MUTANTES: polo-invertido (CT1), dobra-torcida (CT2, com CT1 verde), treme (CT3), alcance-ignorado
   (CT2, com alvo longe), ik-mudo (CT4). Nas skins: alvo-do-idle (CT1, o defeito que esta régua achou),
   quique-cru (CT5), clamp-de-uma-vez (CT3) e poucas-passadas (CT4), os três com CT1 verde.

   uso: node tools/eval/cotovelo-3p-check.mjs [--mutante=<nome> | --corpos=<id>,<id>+<skin>]
        node tools/eval/cotovelo-3p-check.mjs --elenco [--json=<arquivo>]   todos os corpos e armas longas; não reprova
        node tools/eval/cotovelo-3p-check.mjs --medir-setor                de onde sai SETOR_GRAUS
   Corpos do Studio pedem STUDIO_PACK_ROOT. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCharacterRuntime } from './character-model-node.mjs';
import { characterAssets } from './character-assets-node.mjs';
import { TETO_PEGADA_M } from './lib/grip-tolerancia.mjs';
import { TREMOR_MAX } from './lib/tremor-arma.mjs';
import { criarMedidor, foraDoSetor, quantil, RETO_GRAUS, SETOR_GRAUS } from './lib/cotovelo.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opcao = (n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) || '';
const fonte = (rel) => fs.readFileSync(path.join(root, 'public', rel), 'utf8');
const DT = 1 / 60;
const OURO = ['mandrake', 'padati', 'lobisomem', 'hipster'];
const SKINS = Object.entries(JSON.parse(fonte('models/skins/manifest.json')).skins)
  .filter(([, s]) => s.approved && s.gripProfile).map(([id, s]) => `${s.character}+${id}`);
if (!SKINS.length) throw new Error('nenhuma skin aprovada com gripProfile no manifesto: nada a concluir');
const REFERENCIA = opcao('corpos') ? opcao('corpos').split(',') : [...OURO, ...SKINS];
const ARMAS_REF = ['ak', 'awp', 'mp5'];
/* O mesmo teto de salto da mão em tp-rajada-check.mjs; o CCD de hoje chega a 1,5 cm. */
const TETO_SALTO_M = 0.02;

// [estado, quadros, andando, velocidade, de costas, lateral]
const ROTEIRO = [['parado', 45, 0, 0], ['andando', 60, 1, 1.1], ['correndo', 60, 1, 1.9], ['correndo-tudo', 60, 1, 5.4], ['parado', 30, 0, 0],
  ['atirando', 40, 0, 0], ['andando-atirando', 40, 1, 1.1], ['agachado', 45, 0, 0], ['agachado-andando', 45, 1, 1], ['parado', 30, 0, 0]];
const RECARGA = (nome) => [['parado', 30, 0, 0], [nome, 72, 0, 0], ['parado', 30, 0, 0]];
const LADOS = [['lado', 45, 1, 1.8, false, 1.8], ['lado', 45, 1, 1.8, false, -1.8], ['costas', 45, 1, 1.1, true, 0], ['parado', 20, 0, 0]];

const RETORNO = '  // devolve o recorte para quem quiser MEDIR';
const naSaida = (js) => (s) => trocar(s, RETORNO, `${js}\n${RETORNO}`);
const giraRaiz = (eixo, ang) => `{ root.updateWorldMatrix(true, true); const __s = root.getWorldPosition(new THREE.Vector3()), __p = effWorld().clone(), __e = ${eixo};
  root.quaternion.copy(root.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromAxisAngle(__e, ${ang})).multiply(root.getWorldQuaternion(new THREE.Quaternion()))); root.updateWorldMatrix(false, true); }`;
const NA_LINHA = '__p.sub(__s).normalize()';
const MUTANTES = {
  'polo-invertido': { quer: 'CT1', fontes: () => ({ 'js/handik.js': naSaida(giraRaiz(NA_LINHA, 'Math.PI'))(fonte('js/handik.js')) }) },
  // meia volta no eixo do úmero e desfeita no antebraço: o cotovelo não sai do lugar, a pele torce
  'dobra-torcida': { quer: 'CT2', verde: 'CT1', arma: 'awp', fontes: () => ({ 'js/handik.js': naSaida(`{ const __f = chain[1], __w = __f.getWorldQuaternion(new THREE.Quaternion());
  ${giraRaiz('chain[1].getWorldPosition(new THREE.Vector3()).sub(__s).normalize()', 'Math.PI')}
  __f.quaternion.copy(root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(__w)); root.updateWorldMatrix(false, true); }`)(fonte('js/handik.js')) }) },
  treme: { quer: 'CT3', fontes: () => ({ 'js/handik.js': naSaida(giraRaiz(NA_LINHA, '((globalThis.__treme = (globalThis.__treme || 0) + 1) % 2 ? 0.3 : 0)'))(fonte('js/handik.js')) }) },
  'alcance-ignorado': { quer: 'CT2', fontes: () => ({ 'js/handik.js': trocar(fonte('js/handik.js'), 'if (opts.reach !== false) {', 'if (false) {'),
    'js/data/foregrips.js': trocar(fonte('js/data/foregrips.js'), /(\bawp: )\[[^\]]+\]/, '$1[-0.015, -0.04, 0.9]') }) },
  // o alvo que as skins tinham até 23/12/2026: a palma do idle, presa no espaço do modelo
  'alvo-do-idle': { quer: 'CT1', corpos: SKINS, glb: (s) => trocar(trocar(s, '      if (t.quique && t.palmLocal', `      if (t.quique && this.curName === 'idle') t.__idle = t.model.worldToLocal(t.handBone.localToWorld(t.palmLocal.clone()));
$&`), 't.handBone.localToWorld(_v.copy(t.palmLocal)).add(_quique);', 't.model.localToWorld(_v.copy(t.__idle));') },
  'quique-cru': { quer: 'CT5', verde: 'CT1', corpos: SKINS, glb: (s) => trocar(s, /const QUIQUE_NO_BRACO = [\d.]+;/, 'const QUIQUE_NO_BRACO = 0;') },
  'clamp-de-uma-vez': { quer: 'CT3', verde: 'CT1', corpos: SKINS, glb: (s) => trocar(s, 'const clampK = t.quique ?', 'const clampK = false ?') },
  'poucas-passadas': { quer: 'CT4', arma: 'awp', verde: 'CT1', corpos: SKINS, glb: (s) => trocar(s, /this\.tpMount\?\.quique \? \d+ : 8/, '8') },
  'ik-mudo': { quer: 'CT4', fontes: () => ({ 'js/handik.js': trocar(fonte('js/handik.js'), 'it < iterations;', 'it < 0;') }) },
};
function trocar(texto, de, para) {
  const n = texto.replace(de, para);
  if (n === texto) throw new Error(`MUTANTE NÃO APLICOU: ${de}`);
  return n;
}

async function abrir(trocas = {}, glb = (s) => s) {
  const rt = await createCharacterRuntime(root, glb(fonte('js/glbchars.js')), trocas);
  const { WEAPON_IDS, ONE_HANDED } = await import(pathToFileURL(path.join(root, 'public/js/weapons.js')));
  const { GLTFLoader } = await import(pathToFileURL(path.join(root, 'public/vendor/addons/loaders/GLTFLoader.js')));
  const presos = [];
  GLTFLoader.prototype.load = (url, ok, _p, erro) => { presos.push(() => rt.load(url.split('?')[0].replace(/^\//, '')).then(ok, erro)); };
  for (const id of WEAPON_IDS) if (id !== 'knife') rt.G.setWeaponModel(id, (await rt.load(`models/weapons/${id}.glb`)).scene);
  const assets = await characterAssets(root, rt, process.env.STUDIO_PACK_ROOT);
  return { ...rt, assets, medidor: criarMedidor(rt.THREE), longas: WEAPON_IDS.filter((id) => !ONE_HANDED.has(id)),
    // a 1ª recarga pede o pack; com o pedido preso, a recarga é o overlay com IK
    async liberarPack(def, arma) {
      const c = rt.G.buildCharacterModel(def, { weaponId: arma }).ctrl;
      c._requestExtras();
      for (const soltar of presos.splice(0)) soltar();
      for (let i = 0; i < 500 && !c.actions.reload_rifle; i++) await new Promise((r) => setTimeout(r, 10));
      if (!c.actions.reload_rifle) throw new Error(`o pack de clipes não carregou: a recarga de produção não foi medida`);
    } };
}

function rodar(rt, def, arma, roteiro, { ik = true, ...opts } = {}) {
  const b = rt.G.buildCharacterModel(def, { weaponId: arma, ...opts }), c = b?.ctrl;
  if (!c) throw new Error(`${def.id}: corpo não montou`);
  if (!ik) { c.ikL = null; c.tpMount.rArm = null; }
  if (!opts.preview) c.aimPitch = 0;
  for (let i = 0; i < 20; i++) c.update(DT, 0, true, 0);
  const quadros = [], caixa = new rt.THREE.Box3().setFromObject(b.group), alt = caixa.max.y - caixa.min.y;
  for (const [estado, n, anda, vel, costas = false, lateral = 0] of roteiro) {
    c.setCrouch(estado.startsWith('agachado'));
    if (estado.startsWith('recarga')) c.reload(1.2);
    for (let i = 0; i < n; i++) {
      if (estado.includes('atirando') && i % 6 === 0) c.shoot();
      c.update(DT, anda, true, vel, costas, lateral);
      b.group.updateMatrixWorld(true);
      quadros.push({ estado, L: rt.medidor.braco(c, 'L'), R: rt.medidor.braco(c, 'R'), palma: c._upperName ? null : rt.medidor.palmaAlvo(c),
        arma: c.model.worldToLocal(c.tpMount.mount.children[0].getWorldPosition(new rt.THREE.Vector3())).divideScalar(alt) });
    }
  }
  return quadros;
}

const graus = (r) => r * 180 / Math.PI;
/* Junta os quadros de um par corpo × arma por estado, contra os mesmos quadros do clipe puro. */
function resumir(quadros, clipe) {
  const g = {};
  quadros.forEach((q, k) => {
    const o = g[q.estado] ||= { n: 0, giroL: [], giroR: [], clipeL: [], clipeR: [], interno: [], dobra: [], salto: [], palma: [], alcance: [], polo: [], tremor: [] };
    o.n++;
    for (const s of ['L', 'R']) {
      o[`giro${s}`].push(q[s].giro); o[`clipe${s}`].push(clipe[k][s].giro);
      o.interno.push(q[s].interno); o.dobra.push(graus(q[s].eixo.angleTo(clipe[k][s].eixo)));
      if (k) o.salto.push(q[s].cotovelo.distanceTo(quadros[k - 1][s].cotovelo) - clipe[k][s].cotovelo.distanceTo(clipe[k - 1][s].cotovelo));
    }
    if (k && q.estado === quadros[k - 1].estado && q.estado.startsWith('correndo')) o.tremor.push(q.arma.distanceTo(quadros[k - 1].arma));
    if (q.L.giro !== null) o.polo.push(2 * q.L.flexao * Math.sin(Math.abs(q.L.giro - 45) * Math.PI / 360));
    if (q.palma) { o.palma.push(q.palma.erro); o.alcance.push(q.palma.foraDeAlcance); }
  });
  return g;
}
const maior = (a) => a.reduce((m, x) => Math.max(m, x), 0);
const sabidos = (a) => a.filter((x) => x !== null);
const cm = (m) => (m * 100).toFixed(1);

const CLAUSULAS = {
  CT1: (o) => { const f = maior([...o.giroL, ...o.giroR].map(foraDoSetor)); return f > 0 && `cotovelo ${f.toFixed(0)}° fora do setor ${SETOR_GRAUS.join('° a ')}°`; },
  CT2: (o) => maior(o.interno) > RETO_GRAUS ? `braço reto: ${maior(o.interno).toFixed(0)}°` : maior(o.dobra) >= 90 && `dobradiça a ${maior(o.dobra).toFixed(0)}° da do clipe`,
  CT3: (o) => maior(o.salto) > TETO_SALTO_M && `cotovelo salta ${cm(maior(o.salto))} cm a mais que o clipe num quadro`,
  CT4: (o) => maior(o.palma) > TETO_PEGADA_M && `palma a ${cm(maior(o.palma))} cm do alvo`,
  CT5: (o) => maior(o.tremor) > TREMOR_MAX && `arma anda ${maior(o.tremor).toFixed(3)} alturas num quadro`,
};

async function medirReferencia(corpos = REFERENCIA, trocas, glb) {
  const rt = await abrir(trocas, glb), linhas = [];
  try {
    for (const id of corpos) {
      const [corpo, skinId = null] = id.split('+'), base = rt.CHARACTERS.find((c) => c.id === corpo);
      await rt.assets.seed(corpo, skinId);
      const def = skinId ? { ...base, skinId } : base, clipe = rodar(rt, def, ARMAS_REF[0], ROTEIRO, { ik: false });
      for (const arma of ARMAS_REF) for (const [estado, o] of Object.entries(resumir(rodar(rt, def, arma, ROTEIRO), clipe))) {
        linhas.push({ corpo: id, arma, estado, falhas: Object.entries(CLAUSULAS).map(([k, f]) => [k, f(o)]).filter((x) => x[1]), o });
      }
    }
    if (linhas.length !== corpos.length * ARMAS_REF.length * new Set(ROTEIRO.map((r) => r[0])).size) throw new Error('faltou par corpo × arma × estado: nada a concluir');
    return linhas;
  } finally { rt.cleanup(); }
}
const com = (linhas, c, arma) => linhas.filter((l) => (!arma || l.arma === arma) && l.falhas.some((f) => f[0] === c));

async function rodarMutante(nome) {
  const m = MUTANTES[nome];
  if (!m) throw new Error(`mutante desconhecido: ${nome}; há ${Object.keys(MUTANTES).join(', ')}`);
  const linhas = await medirReferencia(m.corpos || OURO, m.fontes?.(), m.glb), pegas = com(linhas, m.quer, m.arma);
  if (!pegas.length) { console.error(`RÉGUA CEGA: ${nome} passou por ${m.quer}`); return false; }
  if (m.verde && com(linhas, m.verde, m.arma).length) { console.error(`${nome}: ${m.verde} devia seguir verde`); return false; }
  const l = pegas[0];
  console.log(`MUTANTE ${nome} REPROVADO em ${m.quer}: ${pegas.length} de ${linhas.length} linhas, ex. ${l.corpo}/${l.arma}/${l.estado} ${l.falhas.find((f) => f[0] === m.quer)[1]}`);
  return true;
}

async function normal() {
  const linhas = await medirReferencia(), ruins = linhas.filter((l) => l.falhas.length);
  console.log('estado             giro E p5/p50/p95     giro D p5/p50/p95     interno máx  dobra máx  salto máx  palma máx  tremor máx');
  for (const estado of new Set(linhas.map((l) => l.estado))) {
    const os = linhas.filter((l) => l.estado === estado).map((l) => l.o), junta = (k) => sabidos(os.flatMap((o) => o[k]));
    const tres = (k) => [0.05, 0.5, 0.95].map((p) => quantil(junta(k), p).toFixed(0).padStart(5)).join('');
    console.log(estado.padEnd(18), tres('giroL'), '     ', tres('giroR'), '     ', `${maior(junta('interno')).toFixed(0)}°`.padStart(9), `${maior(junta('dobra')).toFixed(0)}°`.padStart(10), `${cm(maior(junta('salto')))} cm`.padStart(10), `${cm(maior(junta('palma')))} cm`.padStart(10), maior(junta('tremor')).toFixed(3).padStart(11));
  }
  for (const l of ruins) console.error(`✗ ${l.corpo}/${l.arma}/${l.estado}: ${l.falhas.map((f) => f.join(' ')).join('; ')}`);
  if (ruins.length) console.error('COTOVELO 3P VERMELHO: o solver do braço (public/js/handik.js) ou o alvo que glbchars.js lhe dá deixou a pose fora do que o clipe e o corpo permitem.');
  else console.log(`COTOVELO 3P VERDE: ${REFERENCIA.length} corpos × ${ARMAS_REF.length} armas`);
  return !ruins.length;
}

async function censo() {
  const rt = await abrir(), linhas = [], semIK = [], naoMedidos = [];
  const estat = (a) => { const s = sabidos(a); return s.length ? { min: quantil(s, 0), p5: quantil(s, 0.05), p50: quantil(s, 0.5), p95: quantil(s, 0.95), max: quantil(s, 1) } : null; };
  const guardar = (corpo, arma, g) => { for (const [estado, o] of Object.entries(g)) linhas.push({ corpo, arma, estado, quadros: o.n,
    foraE: o.giroL.filter((x) => foraDoSetor(x) > 0).length, foraD: o.giroR.filter((x) => foraDoSetor(x) > 0).length,
    foraClipeE: o.clipeL.filter((x) => foraDoSetor(x) > 0).length, foraClipeD: o.clipeR.filter((x) => foraDoSetor(x) > 0).length,
    giroE: estat(o.giroL), giroD: estat(o.giroR), clipeE: estat(o.clipeL), clipeD: estat(o.clipeR), interno: estat(o.interno), dobra: estat(o.dobra),
    salto: estat(o.salto), palma: estat(o.palma), foraDeAlcance: estat(o.alcance), atePolo45: estat(o.polo) }); };
  const alvos = [...rt.CHARACTERS.map((def) => [def.id, def, null]),
    ...Object.entries(rt.assets.skins).filter(([, s]) => s.approved).map(([skin, s]) => [`${s.character}+${skin}`, { ...rt.CHARACTERS.find((c) => c.id === s.character), skinId: skin }, skin])];
  const passar = async (roteiros, armas, opts = {}) => {
    for (const [nome, def, skin] of alvos) {
      try { await rt.assets.seed(def.id, skin); } catch (e) { if (!naoMedidos.some((x) => x.startsWith(nome))) naoMedidos.push(`${nome}: ${e.message}`); continue; }
      const temIK = !!rt.G.buildCharacterModel(def, { weaponId: 'ak' }).ctrl.ikL;
      if (!temIK) { if (!semIK.includes(nome)) semIK.push(nome); continue; }
      for (const roteiro of roteiros) {
        const clipe = rodar(rt, def, armas[0], roteiro, { ...opts, ik: false });
        for (const arma of armas) guardar(nome, arma, resumir(rodar(rt, def, arma, roteiro, opts), clipe));
      }
    }
  };
  await passar([ROTEIRO, RECARGA('recarga-overlay')], rt.longas);
  await passar([[['vitrine', 60, 0, 0]]], ['ak', 'awp', 'mp5'], { preview: true });
  await passar([[['pistola-parado', 60, 0, 0], ['pistola-andando', 60, 1, 1.1]]], ['pistol']);
  await rt.liberarPack(rt.CHARACTERS.find((c) => c.id === REFERENCIA[0]), 'ak');
  await passar([RECARGA('recarga-clipe'), LADOS], rt.longas);
  rt.cleanup();
  return { setor: SETOR_GRAUS, armas: rt.longas, corpos: alvos.length, semIK, naoMedidos, linhas };
}

async function medirSetor() {
  const rt = await abrir(), giros = { L: [], R: [] };
  for (const def of rt.CHARACTERS) {
    try { await rt.assets.seed(def.id); } catch { continue; }
    for (const q of rodar(rt, def, 'ak', ROTEIRO, { ik: false })) for (const s of ['L', 'R']) giros[s].push(q[s].giro);
  }
  rt.cleanup();
  for (const s of ['L', 'R']) { const a = sabidos(giros[s]); console.log(`clipe sem IK, braço ${s}: p1 ${quantil(a, 0.01).toFixed(0)}° p5 ${quantil(a, 0.05).toFixed(0)}° p50 ${quantil(a, 0.5).toFixed(0)}° p95 ${quantil(a, 0.95).toFixed(0)}° p99 ${quantil(a, 0.99).toFixed(0)}° (${a.length} quadros)`); }
}

let ok = true;
if (args.includes('--medir-setor')) await medirSetor();
else if (args.includes('--elenco')) {
  const r = await censo();
  if (opcao('json')) fs.writeFileSync(opcao('json'), JSON.stringify(r));
  console.log(`${r.linhas.length} linhas corpo × arma × estado; sem IK de apoio: ${r.semIK.join(', ')}; não medidos: ${r.naoMedidos.join('; ') || 'nenhum'}`);
  for (const estado of new Set(r.linhas.map((l) => l.estado))) {
    const ls = r.linhas.filter((l) => l.estado === estado), soma = (k) => ls.reduce((s, l) => s + l[k], 0), n = soma('quadros');
    console.log(estado.padEnd(18), `fora do setor E ${(100 * soma('foraE') / n).toFixed(2)}% (clipe ${(100 * soma('foraClipeE') / n).toFixed(2)}%)  D ${(100 * soma('foraD') / n).toFixed(2)}% (clipe ${(100 * soma('foraClipeD') / n).toFixed(2)}%)`);
  }
} else if (opcao('mutante')) ok = await rodarMutante(opcao('mutante'));
else ok = await normal();
process.exit(ok ? 0 : 1);
