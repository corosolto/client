#!/usr/bin/env node
/* guarda-mao-check.mjs — A MÃO DE APOIO VAI PARA O GUARDA-MÃO DE CADA ARMA LONGA?

   POR QUE EXISTE (23/12/2026): o alvo da mão esquerda era uma fórmula só para todas as armas.
   Errava nas 22: até 10 cm abaixo do guarda-mão, ou no carregador (ak, akm, m4, mp5, uzi). O braço chegava
   no alvo (erro de IK < 3 cm), então toda régua que media "palma chegou no alvo" ficava verde.
   Contato também não serve: mão no carregador é contato.

   O QUE MEDE, em node, com o buildCharacterModel, os GLBs e o IK reais. O alvo é lido de
   `ctrl.ikL.fore`, o valor que o IK persegue, e não da tabela.
     GM1 FACE     o alvo está embaixo da arma, no meio dela: vão até a face inferior da malha
                  naquele corte e desvio lateral do centro da face, os dois ≤ TETO_APOIO_M
                  (lib/grip-tolerancia.mjs, o mesmo do Chupa). A coluna `malha` é a distância ao
                  triângulo mais próximo; na lmg ela é maior porque a palma pega as duas pernas do bipé.
     GM2 PENTE    distância do alvo à malha do carregador ≥ MEIA_PALMA_M (lib/guarda-mao.mjs,
                  medida com --medir-mao).
     GM3 TRECHO   o Z do alvo cai no guarda-mão lido na figura (guarda-mao-ref.json); GLB com
                  revisão diferente da lida reprova: não dá para confiar na leitura velha.
     GM4 ALCANCE  depois do IK, a palma fica a ≤ TETO_PEGADA_M do alvo.
   Corpos: mandrake, padati, lobisomem e uma skin com `gripProfile` (a exceção por corpo que
   existia lá não pode voltar). Arma longa sem leitura na referência reprova.

   MUTANTES: formula-antiga (GM1), pente (GM2, com GM1 verde: contato não basta), unidade (GM1),
   cano (GM3), longe (GM4), excecao-por-skin (GM1).

   uso: node tools/eval/guarda-mao-check.mjs [--mutante=<nome> | --json]
        node tools/eval/guarda-mao-check.mjs --elenco [estado]   censo de todos os corpos
        node tools/eval/guarda-mao-check.mjs --medir-mao         de onde saem PALMA_M e MEIA_PALMA_M */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCharacterRuntime } from './character-model-node.mjs';
import { characterAssets } from './character-assets-node.mjs';
import { TETO_APOIO_M, TETO_PEGADA_M } from './lib/grip-tolerancia.mjs';
import { MEIA_PALMA_M, lerRef, malhaDaArma } from './lib/guarda-mao.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opcao = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] || '';
const fonte = (rel) => fs.readFileSync(path.join(root, 'public', rel), 'utf8');
const CORPOS = [['mandrake'], ['padati'], ['lobisomem'], ['barbudo', 'lula-mandrake']];
const REF = lerRef(root);

function trocar(texto, de, para) {
  const n = texto.replace(de, para);
  if (n === texto) throw new Error(`MUTANTE NÃO APLICOU: ${de}`);
  return n;
}
const naTabela = (id, ponto) => () => ({ 'js/data/foregrips.js': trocar(fonte('js/data/foregrips.js'), new RegExp(`(\\b${id}: )\\[[^\\]]+\\]`), `$1[${ponto}]`) });
const MUTANTES = {
  'formula-antiga': { quer: 'GM1', fontes: () => ({ 'js/weapons.js': trocar(fonte('js/weapons.js'), /support: .*\n/, 'support: fore,\n') }) },
  pente: { quer: 'GM2', arma: 'ak', verde: 'GM1', fontes: naTabela('ak', '0.009, -0.139, 0.15') },
  unidade: { quer: 'GM1', fontes: () => ({ 'js/glbchars.js': trocar(fonte('js/glbchars.js'), 'gp.support.divideScalar(gunObj.scale.x)', 'gp.support') }) },
  cano: { quer: 'GM3', arma: 'shotgun', fontes: naTabela('shotgun', '0.001, 0.015, 0.21') },
  longe: { quer: 'GM4', arma: 'awp', fontes: naTabela('awp', '-0.015, -0.04, 0.46') },
  'excecao-por-skin': { quer: 'GM1', fontes: () => ({ 'js/glbchars.js': trocar(fonte('js/glbchars.js'), 'gp.support.divideScalar(gunObj.scale.x)', "gp.support.divideScalar(gunObj.scale.x).add(new THREE.Vector3(0, skin?.gripProfile ? 0.035 : 0, 0))") }) },
};

async function abrir(trocas = {}) {
  const { 'js/glbchars.js': glb, ...resto } = trocas;
  const rt = await createCharacterRuntime(root, glb || fonte('js/glbchars.js'), resto);
  const { WEAPON_IDS, ONE_HANDED } = await import(pathToFileURL(path.join(root, 'public/js/weapons.js')));
  const { WORLD_VER } = await import(pathToFileURL(path.join(root, 'public/js/data/weaponver.js')));
  const armas = WEAPON_IDS.filter((id) => !ONE_HANDED.has(id));
  for (const id of armas) rt.G.setWeaponModel(id, (await rt.load(`models/weapons/${id}.glb`)).scene);
  return { ...rt, armas, WORLD_VER, assets: await characterAssets(root, rt, process.env.STUDIO_PACK_ROOT) };
}

function vestir(rt, id, skinId, arma, estado = 'idle') {
  const def = rt.CHARACTERS.find((c) => c.id === id);
  const b = rt.G.buildCharacterModel(skinId ? { ...def, skinId } : def, { weaponId: arma });
  const c = b?.ctrl;
  if (!c?.ikL) return null;
  if (estado === 'crouch') c.setCrouch(true);
  const anda = estado === 'walk' || estado === 'run' ? 1 : 0;
  for (let i = 0; i < 24; i++) c.update(1 / 30, anda, false, estado === 'run' ? 1.9 : 1);
  b.group.updateMatrixWorld(true);
  const { gun, end, endOffset, fore } = c.ikL, s = gun.scale.x || 1;
  const palma = end.localToWorld(endOffset.clone());
  return { c, gun, s, alvo: fore.clone().multiplyScalar(s), palma: gun.worldToLocal(palma.clone()).multiplyScalar(s), erro: palma.distanceTo(gun.localToWorld(fore.clone())) };
}

async function medir(trocas) {
  const rt = await abrir(trocas), linhas = [], malhas = new Map();
  try {
    for (const [id, skin] of CORPOS) {
      await rt.assets.seed(id, skin);
      for (const arma of rt.armas) {
        const m = vestir(rt, id, skin, arma), ref = REF[arma], falhas = [], l = { corpo: skin || id, arma, falhas };
        linhas.push(l);
        if (!m) { falhas.push(['GM4', 'corpo sem IK da mão de apoio']); continue; }
        if (!ref) { falhas.push(['GM3', `sem leitura em guarda-mao-ref.json`]); continue; }
        if (!malhas.has(arma)) malhas.set(arma, malhaDaArma(rt.THREE, m.gun));
        const malha = malhas.get(arma), base = malha.base(m.alvo.z);
        l.z = m.alvo.z; l.vao = base && base.y - m.alvo.y; l.lado = base && Math.abs(base.x - m.alvo.x); l.malha = malha.distancia(m.alvo).d; l.ik = m.erro;
        const p = ref.pente && malha.distancia(m.alvo, (y, z) => z >= ref.pente[0] && z <= ref.pente[1] && y <= ref.pente[2]);
        l.pente = p ? p.d : null;
        if (!base) falhas.push(['GM1', 'nada da arma acima do alvo']);
        else if (Math.abs(l.vao) > TETO_APOIO_M) falhas.push(['GM1', l.vao > 0 ? `alvo ${cm(l.vao)} cm abaixo da face inferior` : `alvo ${cm(-l.vao)} cm acima da face inferior`]);
        else if (l.lado > TETO_APOIO_M) falhas.push(['GM1', `alvo ${cm(l.lado)} cm para o lado do centro da arma`]);
        if (p && p.n < 4) falhas.push(['GM2', `só ${p.n} triângulos na caixa do carregador: a leitura não acha o pente`]);
        else if (p && p.d < MEIA_PALMA_M) falhas.push(['GM2', `alvo a ${cm(p.d)} cm do carregador`]);
        if (ref.malha !== rt.WORLD_VER[arma]) falhas.push(['GM3', `GLB ${rt.WORLD_VER[arma]}, leitura feita na ${ref.malha}`]);
        else if (m.alvo.z < ref.guarda[0] || m.alvo.z > ref.guarda[1]) falhas.push(['GM3', `z ${cm(m.alvo.z)} fora do guarda-mão ${ref.guarda.map(cm).join('-')}`]);
        if (m.erro > TETO_PEGADA_M) falhas.push(['GM4', `palma para a ${cm(m.erro)} cm do alvo`]);
      }
    }
    return linhas;
  } finally { rt.cleanup(); }
}

const cm = (m) => (m === null || m === undefined ? '-' : (m * 100).toFixed(1));
function imprimir(linhas) {
  console.log('arma      z     vão    malha  pente  IK (pior corpo)  reprova');
  for (const arma of new Set(linhas.map((l) => l.arma))) {
    const ls = linhas.filter((l) => l.arma === arma), a = ls[0];
    console.log(arma.padEnd(8), [a.z, a.vao, a.malha, a.pente, Math.max(...ls.map((l) => l.ik ?? 0))].map((v) => cm(v).padStart(5)).join('  '),
      '          ', [...new Set(ls.flatMap((l) => l.falhas.map((f) => f[0])))].join(' ') || 'ok');
  }
}
const vermelhas = (linhas, g, arma) => linhas.filter((l) => (!arma || l.arma === arma) && l.falhas.some((f) => f[0] === g));

async function rodarMutante(nome) {
  const m = MUTANTES[nome];
  if (!m) throw new Error(`mutante desconhecido: ${nome}; há ${Object.keys(MUTANTES).join(', ')}`);
  const linhas = await medir(m.fontes()), pegas = vermelhas(linhas, m.quer, m.arma);
  if (!pegas.length) { console.error(`RÉGUA CEGA: ${nome} passou por ${m.quer}`); return false; }
  if (m.verde && vermelhas(linhas, m.verde, m.arma).length) { console.error(`${nome}: ${m.verde} devia seguir verde`); return false; }
  console.log(`MUTANTE ${nome} REPROVADO em ${m.quer}: ${new Set(pegas.map((l) => l.arma)).size} arma(s), ex. ${pegas[0].corpo}/${pegas[0].arma} ${pegas[0].falhas.find((f) => f[0] === m.quer)[1]}`);
  return true;
}

async function normal() {
  const linhas = await medir({}), ruins = linhas.filter((l) => l.falhas.length);
  if (args.includes('--json')) console.log(JSON.stringify(linhas));
  else imprimir(linhas);
  const armas = new Set(linhas.map((l) => l.arma)).size, ruinsArmas = new Set(ruins.map((l) => l.arma));
  if (!armas) throw new Error('nenhuma arma longa medida');
  for (const l of ruins.filter((r, i) => ruins.findIndex((o) => o.arma === r.arma) === i)) console.error(`✗ ${l.corpo}/${l.arma}: ${l.falhas.map((f) => f.join(' ')).join('; ')}`);
  if (ruins.length) console.error(`GUARDA-MÃO VERMELHO: ${ruinsArmas.size} de ${armas} armas longas. A mão de apoio vai para o vazio ou para o carregador. O ponto por arma sai de guarda-mao-ref.json: node tools/gen-foregrips.mjs, e a figura com --figura=<pasta>.`);
  else console.log(`GUARDA-MÃO VERDE: ${armas} armas longas em ${CORPOS.length} corpos`);
  return !ruins.length;
}

async function censo(estado) {
  const rt = await abrir(), longe = {};
  let n = 0;
  const fora = [];
  for (const { id } of rt.CHARACTERS) {
    try { await rt.assets.seed(id); } catch (e) { fora.push(`${id} (${e.message.slice(0, 60)})`); continue; }
    for (const arma of rt.armas) {
      const m = vestir(rt, id, null, arma, estado);
      if (!m) { fora.push(`${id} (sem IK de apoio)`); break; }
      n++;
      if (m.erro > TETO_PEGADA_M) (longe[id] ||= []).push(`${arma} ${cm(m.erro)}`);
    }
  }
  rt.cleanup();
  console.log(`censo ${estado}: ${Object.values(longe).flat().length} de ${n} pares corpo×arma com a palma a mais de ${cm(TETO_PEGADA_M)} cm do alvo`);
  for (const [id, l] of Object.entries(longe)) console.log(' ', id.padEnd(24), l.length, l.slice(0, 6).join(', '));
  if (fora.length) console.log('não medidos:', fora.join('; '));
}

async function medirMao() {
  const rt = await abrir(), pele = [], meia = [];
  const quantil = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
  const comp = (a, i, j) => [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)][j];
  for (const { id } of rt.CHARACTERS) {
    try { await rt.assets.seed(id); } catch { continue; }
    const m = vestir(rt, id, null, 'g3');
    if (!m) continue;
    let sk = null;
    m.c.tpMount.model.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o; });
    sk.skeleton.update();
    const daMao = new Set(sk.skeleton.bones.flatMap((b, i) => { for (let n = b; n; n = n.parent) if (n === m.c.ikL.end) return [i]; return []; }));
    const { position, skinIndex, skinWeight } = sk.geometry.attributes, z = [], topo = [], v = new rt.THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      let w = 0;
      for (let j = 0; j < 4; j++) if (daMao.has(comp(skinIndex, i, j))) w += comp(skinWeight, i, j);
      if (w < 0.6) continue;
      sk.applyBoneTransform(i, v.fromBufferAttribute(position, i));
      m.gun.worldToLocal(sk.localToWorld(v)).multiplyScalar(m.s).sub(m.palma);
      z.push(v.z);
      if (Math.abs(v.x) < 0.025 && Math.abs(v.z) < 0.03) topo.push(v.y);
    }
    if (z.length) meia.push(Math.max(-quantil(z, 0.2), quantil(z, 0.8)));
    if (topo.length > 6) pele.push(quantil(topo, 0.9));
  }
  rt.cleanup();
  console.log(`pele da palma acima do efetor: mediana ${cm(quantil(pele, 0.5))} cm (${pele.length} corpos); miolo da mão p20-p80 ao longo do cano: mediana ±${cm(quantil(meia, 0.5))} cm (${meia.length} corpos)`);
}

let ok = true;
if (args.includes('--medir-mao')) await medirMao();
else if (args.includes('--elenco')) await censo(args[args.indexOf('--elenco') + 1] || 'idle');
else if (opcao('mutante')) ok = await rodarMutante(opcao('mutante'));
else ok = await normal();
process.exit(ok ? 0 : 1);
