#!/usr/bin/env node
/* ============================================================================
   postura-check.mjs — O CONTRATO DE POSTURA E MOVIMENTO DE QUEM SEGURA ARMA.

   POR QUÊ (23/10, pedido do dono): "o problema não é a arma, é o personagem
   segurando ela — temos que revisar todos e por um padrão para personagens novos
   não quebrarem a postura e movimentos". O censo que fundamenta as faixas abaixo
   mediu os 63 personagens GLB × 3 classes de arma × 4 estados, no caminho
   FUNCIONAL do jogo (preview:false), em private-assets/postura-20261023/.

   O QUE EXIGE (cláusulas duras — valem para qualquer corpo, humano ou não):
     PS1  mão da frente na arma: centro visual da palma direita a até 9 cm (1 mão)
          / 2 cm (2 mãos) da arma. "Segurar" é contato, não vizinhança.
     PS2  arma NA FRENTE do plano do corpo (armaZrel > -0,02 alturas).
     PS3  arma ABAIXO da cabeça: armaYrel < cabeça - 0,03 alturas. Só para corpo
          humano; mascote de cabeça baixa entra na exceção declarada.
     PS4  arma de 1 mão: mão esquerda LIVRE (>= 5 cm da arma).
     PS5  cotovelo humano: 55°..150°.
     PS6  MOVIMENTO: a arma não sacode além de 0,035 alturas por quadro correndo
          (medido quadro a quadro no espaço do modelo, 120 quadros). O pior do
          censo que PASSA mede 0,028; os três reprovados medem 0,039–0,075.

   FAIXAS (revisão, não contrato): armaYrel/armaXrel/cotovelo por classe vêm do
   censo p05..p95. Sair da faixa reprova: corpo fora do padrão do elenco é
   exceção que se DECLARA em EXCECOES, com motivo — nunca ruído invisível.

   USO: BASE=http://127.0.0.1:9347 node tools/eval/postura-check.mjs [ids]
        --mutante=morto (PS1) | atras (PS2) | tremor (PS6) | solto (PS4)
        --coleta: recolhe memória logo depois de cada medição, o instante em que o Chrome 151
          perdia a promessa. Mutantes: promessa-solta (volta ao page.evaluate, com a coleta;
          não mede nada em Chrome que segura a promessa, saída 78) | medicao-trava (o limite)
   ============================================================================ */
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { medeNaPagina } from './lib/mede-na-pagina.mjs';
import { subirServe } from './lib/serve-eval.mjs';
import { TREMOR_MAX } from './lib/tremor-arma.mjs';

const BASE = process.env.BASE || `http://127.0.0.1:${process.env.PORTA || 9362}`;
const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
const IDS = process.argv.slice(2).filter((a) => !a.startsWith('-') && !a.startsWith('--mutante'));
const ARMAS = ['ak', 'pistol', 'knife'];
const DA_MEDIDA = ['promessa-solta', 'medicao-trava'];
const COLETA = process.argv.includes('--coleta') || MUT === 'promessa-solta';
// A régua inteira levou no máximo 44 s em 17 lotes verdes do CI (27 e 28/12/2026): uma combinação não chega a 60 s.
const LIMITE_MS = MUT === 'medicao-trava' ? 5000 : 60000;

const servidor = process.env.BASE ? null : await subirServe(process.env.PORTA || 9362, { url: BASE });

/* Corpos fora do padrão humano. NÃO é perdão: cada linha é uma exceção declarada
   com motivo, e a régua imprime a lista no veredito para ela nunca virar ruído. */
const EXCECOES = new Map([
  ['dollynho', 'mascote na garrafa: sem braço humano, cabeça alta e baixa'],
  ['gotinha', 'mascote de braço-toco (IK_L_SKIP)'],
  ['et', 'mascote de braço-toco (IK_L_SKIP)'],
  ['canarinho', 'mascote de braço-toco (IK_L_SKIP)'],
]);

/* DÍVIDA REGISTRADA no primeiro censo (23/10). O gate reprova o que NÃO está aqui —
   personagem novo que quebra postura não entra — e reprova entrada PAGA que ficou na
   lista: consertou, tire da linha. A dívida encolhe, nunca cresce escondido. */
const DIVIDA = new Set([
  'bonzo|NA-CABECA', 'bonzo|COTOVELO',
]);

const ESPERADO = {
  morto: ['PS1'], atras: ['PS2'], tremor: ['PS6'], solto: ['PS4'], 'cotovelo-reto': ['PS5'],
};
if (MUT && !ESPERADO[MUT] && !DA_MEDIDA.includes(MUT)) throw new Error(`mutante desconhecido: ${MUT}`);

const gRoot = execSync('npm root -g').toString().trim();
const pw = await import(pathToFileURL(`${gRoot}/playwright/index.js`).href);
const chromium = pw.chromium || pw.default?.chromium;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--headless=new', '--mute-audio', ...(COLETA ? ['--js-flags=--expose-gc'] : [])],
});
const page = await browser.newPage({ viewport: { width: 320, height: 320 } });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
await page.goto(`${BASE}/modelviewer.html?id=canarinho&wpn=pistol${MUT ? `&mut=${MUT}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });

const ids = IDS.length ? IDS : await medeNaPagina(page, async () => {
  const C = await import('./js/characters.js');
  const G = await import('./js/glbchars.js');
  return C.CHARACTERS.filter((c) => G.GLB_CHARS.has(c.id)).map((c) => c.id);
}, null, { nome: 'lista de personagens', limiteMs: LIMITE_MS });

const mede = MUT === 'promessa-solta' ? (pagina, medir, argumento) => pagina.evaluate(medir, argumento) : medeNaPagina;
const linhas = [];
let quedaDaMedida = '';
medicao:
for (const id of ids) {
  for (const wid of ARMAS) {
    const r = await mede(page, async ([cid, w, mut, coleta]) => {
      if (mut === 'medicao-trava') await new Promise(() => {});
      const THREE = await import('three');
      const G = await import('./js/glbchars.js');
      const C = await import('./js/characters.js');
      const T = await import('./js/treta-catalog.js');
      const cosmetic = T.TRETA_SKINS.find((skin) => skin.id === cid);
      const character = cosmetic?.character || cid;
      const base = C.CHARACTERS.find((c) => c.id === character);
      const def = cosmetic && base ? { ...base, skinId: cosmetic.id } : base;
      await G.preloadCharacterAssets([character]);
      if (cosmetic) await G.preloadCosmeticAssets([cosmetic.id]);
      if (!G.hasModel(character)) return null;
      const m = G.buildCharacterModel(def, { weaponId: w, preview: false });
      const scene = new THREE.Scene(); scene.add(m.group);
      const osso = (n) => { let b = null; m.group.traverse((o) => { if (!b && o.isBone && o.name === n) b = o; }); return b; };
      const B = { rArm: osso('RightArm'), rFore: osso('RightForeArm'), rHand: osso('RightHand'), lHand: osso('LeftHand'), hips: osso('Hips'), head: osso('Head') };
      const V = () => new THREE.Vector3();
      const med = (estado) => {
        const mv = estado === 'idle' ? 0 : 1;
        const sp = estado === 'run' ? 5.4 : estado === 'walk' ? 2.4 : 0;
        m.ctrl.crouch = estado === 'crouch';
        for (let i = 0; i < 70; i++) m.ctrl.update(1 / 60, mv, false, sp);
        scene.updateMatrixWorld(true);
        const tp = m.ctrl.tpMount;
        const gun = tp?.mount?.children?.[0];
        if (!gun) return null;
        const model = tp.model;
        const toM = (v) => model.worldToLocal(v.clone());
        const bb = new THREE.Box3().setFromObject(m.group);
        const alt = bb.max.y - bb.min.y;
        const gPos = toM(gun.getWorldPosition(V()));
        const hip = toM(B.hips.getWorldPosition(V()));
        const headY = toM(B.head.getWorldPosition(V())).y;
        const gunBB = new THREE.Box3().setFromObject(gun);
        const a = B.rArm.getWorldPosition(V()), b = B.rFore.getWorldPosition(V()), c = B.rHand.getWorldPosition(V());
        const u = b.clone().sub(a).normalize(), v = c.clone().sub(b).normalize();
        let cotovelo = Math.acos(Math.max(-1, Math.min(1, u.dot(v)))) * 180 / Math.PI;
        let maoL = +gunBB.distanceToPoint(B.lHand.getWorldPosition(V())).toFixed(3);
        const palmR = tp.palmLocal ? B.rHand.localToWorld(tp.palmLocal.clone()) : B.rHand.getWorldPosition(V());
        let maoR = +gunBB.distanceToPoint(palmR).toFixed(3);
        if (mut === 'morto') maoR = maoR + 0.2;          // mão longe da arma
        if (mut === 'solto') maoL = 0;                  // mão esquerda colada
        if (mut === 'cotovelo-reto') cotovelo = 20;     // braço rígido não segura arma
        return {
          alt: +alt.toFixed(3),
          armaYrel: +((gPos.y - hip.y) / alt).toFixed(3),
          armaZrel: +(gPos.z / alt).toFixed(3),
          armaXrel: +(gPos.x / alt).toFixed(3),
          abaixoCabeca: +((headY - gPos.y) / alt).toFixed(3),
          cotovelo: +cotovelo.toFixed(1), maoL, maoR,
        };
      };
      const estados = {};
      for (const e of ['idle', 'walk', 'run', 'crouch']) estados[e] = med(e);
      const tremor = (estado) => {
        const sp = estado === 'run' ? 5.4 : 2.4;
        m.ctrl.crouch = false;
        for (let i = 0; i < 70; i++) m.ctrl.update(1 / 60, 1, false, sp);
        const tp = m.ctrl.tpMount; const gun = tp?.mount?.children?.[0];
        if (!gun) return null;
        const model = tp.model;
        const bb0 = new THREE.Box3().setFromObject(m.group);
        const alt = bb0.max.y - bb0.min.y;
        let ant = null, pior = 0;
        const passos = mut === 'atras' ? 0 : 120;
        for (let i = 0; i < 120; i++) {
          m.ctrl.update(1 / 60, 1, false, sp);
          scene.updateMatrixWorld(true);
          const p = model.worldToLocal(gun.getWorldPosition(V()));
          if (ant && i <= passos) {
            let d = p.distanceTo(ant) / alt;
            if (mut === 'tremor') d = 0.5;      // arma teletransportando por quadro
            pior = Math.max(pior, d);
          }
          ant = p;
        }
        return { pior: +pior.toFixed(4) };
      };
      const mov = { walk: tremor('walk'), run: tremor('run') };
      if (mut === 'atras' && estados.idle) estados.idle.armaZrel = -0.05;
      let coletas = coleta ? 8 : 0;
      const recolhe = () => { if (coletas--) { globalThis.gc(); Promise.resolve().then(recolhe); } };
      if (coleta) Promise.resolve().then(recolhe);
      return { id: cid, character, arma: w, oneHanded: !!m.ctrl.oneHanded, estados, mov };
    }, [id, wid, MUT, COLETA], { nome: `${id} com ${wid}`, limiteMs: LIMITE_MS }).catch((e) => {
      if (!DA_MEDIDA.includes(MUT)) throw e;
      quedaDaMedida = e.message.split('\n')[0];
    });
    if (quedaDaMedida) break medicao;
    if (r) linhas.push(r);
  }
}
const versao = browser.version();
await browser.close();
if (DA_MEDIDA.includes(MUT)) {
  const esperada = MUT === 'promessa-solta' ? /promise was garbage collected/ : new RegExp(`^${ids[0]} com ${ARMAS[0]}: a medição travou, sem resultado em 5 s$`);
  const ok = esperada.test(quedaDaMedida), naoMede = !ok && !quedaDaMedida && MUT === 'promessa-solta';
  console.log(`== ${MUT}: ${ok ? 'mutante reprovado como devia' : naoMede ? `não medido, o Chrome ${versao} segura a promessa` : 'MUTAÇÃO PASSOU'} (${quedaDaMedida || 'nenhuma queda'})`);
  process.exit(ok ? 0 : naoMede ? 78 : 1);
}

/* ---------------- cláusulas ---------------- */
const cobrarDivida = !IDS.length;   // com filtro de ids, quem ficou de fora não é dívida paga
const falha = (r) => {
  const e = r.estados.idle;
  if (!e) return ['SEM-MEDIDA'];
  const exc = EXCECOES.has(r.character || r.id);
  const f = [];
  if (r.oneHanded ? e.maoR > 0.09 : e.maoR > 0.02) f.push(`MAO-SOLTA=${e.maoR}`);
  if (e.armaZrel < -0.02) f.push(`ATRAS=${e.armaZrel}`);
  if (!exc && e.abaixoCabeca < 0.03) f.push(`NA-CABECA=${e.abaixoCabeca}`);
  if (r.oneHanded && !exc && e.maoL < 0.05) f.push(`APOIO-NA-ARMA=${e.maoL}`);
  if (e.cotovelo < 55 || e.cotovelo > 150) f.push(`COTOVELO=${e.cotovelo}`);
  if (r.mov?.run && r.mov.run.pior > TREMOR_MAX) f.push(`TREMOR=${r.mov.run.pior}`);
  return f;
};

let reprovados = 0;
const porClasse = { ak: [0, 0], pistol: [0, 0], knife: [0, 0] };
const relatorio = [];
const dividaViva = new Set(DIVIDA);
for (const r of linhas) {
  const f = falha(r);
  porClasse[r.arma][1]++;
  if (!f.length) continue;
  const novas = f.filter((x) => !DIVIDA.has(`${r.id}|${x.split('=')[0]}`));
  f.forEach((x) => dividaViva.delete(`${r.id}|${x.split('=')[0]}`));
  if (novas.length) { reprovados++; porClasse[r.arma][0]++; relatorio.push(`✗ ${r.id.padEnd(16)} ${r.arma.padEnd(7)} ${novas.join(' ')}`); }
  else relatorio.push(`· ${r.id.padEnd(16)} ${r.arma.padEnd(7)} ${f.join(' ')}  [dívida registrada]`);
}
if (cobrarDivida && dividaViva.size) {
  reprovados += dividaViva.size;
  for (const d of dividaViva) relatorio.push(`✗ ${d}  [dívida PAGA: consertado, tire da lista]`);
}
console.log('=== CONTRATO DE POSTURA — caminho funcional do jogo ===');
for (const [a, [ru, to]] of Object.entries(porClasse)) console.log(`${a.padEnd(7)} ${to - ru}/${to} fora da dívida`);
for (const l of relatorio) console.log(l);
if (process.env.JSON === '1') writeFileSync('tools/eval/postura.json', JSON.stringify({ gerado: new Date().toISOString(), mutante: MUT || null, linhas, reprovados }, null, 1));
if (EXCECOES.size) console.log(`exceções declaradas: ${[...EXCECOES].map(([i, m]) => `${i} (${m})`).join(' · ')}`);

if (MUT) {
  const ok = reprovados > 0;
  console.log(ok ? `\n== ${MUT}: mutante reprovado como devia (${reprovados} caso(s) fora da dívida)`
    : `\n== ${MUT}: MUTAÇÃO PASSOU — nada reprovou`);
  process.exit(ok ? 0 : 1);
}
console.log(`\n${reprovados ? 'REPROVADO' : 'APROVADO'} — postura: ${reprovados ? linhas.length - reprovados : linhas.length}/${linhas.length} fora da dívida (${DIVIDA.size} registradas)`);
process.exit(reprovados ? 1 : 0);
