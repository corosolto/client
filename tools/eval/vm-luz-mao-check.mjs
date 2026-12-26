#!/usr/bin/env node
/* A mão de 1ª pessoa reage à luz da cena e o atlas do time não vira rosa (extensão do AUD1).
   LM1 mão da fábrica, da AK e da faca: sem luz própria e com o mesmo fator nos seis times;
   LM2 o fator fica na faixa medida por foto (docs/visual-consistency/LUVA-1P.md);
   LM3 reserva (arms.glb real, que vem aceso por dentro): sem luz própria, fosca, cor da luva do time;
   LM4 a vitrine da loja, que tem luz própria, mostra a cor cheia; LM5 qualidade não muda a mão.
     node tools/eval/vm-luz-mao-check.mjs [--mutantes] */
import { readFile } from 'node:fs/promises';
import { THREE, absolutiza, comoModulo, once, root } from './lib/glbchars-node.mjs';

const { warn, info, log } = console;
console.warn = console.info = console.log = () => {};
const TIMES = ['E', 'B', 'C', 'F', 'U', 'M'], JS = `${root}/public/js`;
/* Pixel mediano da luva E no jogo contra 133 no atlas: 170 com fator 1, 141 com 0,60 e 123 com 0,42
   (vermelho, pistola, escadao, manhã). A faixa é a que deixa a tela a menos de 8% do atlas nas medidas. */
const FAIXA = [0.42, 0.60];
const luz = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const apagada = (m) => m.emissive.getHex() === 0 && !m.emissiveMap;
const fontes = Object.fromEntries(await Promise.all(['vmhands.js', 'fparms.js', 'glove-skin-stage.js'].map(async (f) => [f, await readFile(`${JS}/${f}`, 'utf8')])));

async function auditar(troca = {}) {
  const checks = [], add = (name, ok, detail = '') => checks.push({ name, ok: ok === true, detail });
  const fonte = (f) => absolutiza(troca[f] || fontes[f], JS), maosUrl = `data:text/javascript;base64,${Buffer.from(fonte('vmhands.js')).toString('base64')}`;
  const comMaos = (f) => fonte(f).replace(/from (['"])[^'"\n]*\/vmhands\.js\1/, `from '${maosUrl}'`);
  const maos = await import(maosUrl);
  const doGlb = (name) => new THREE.MeshStandardMaterial({ name, emissive: 0xffffff });
  const cores = [];
  for (const quality of ['high', 'low']) {
    globalThis.localStorage = { getItem: () => JSON.stringify({ quality }) };
    for (const layout of ['pistol', 'ak', 'knife']) for (const faction of TIMES) for (const nome of ['CoroSolto_FP_Glove', 'CoroSolto_FP_Cloth', 'CoroSolto_FP_Hand']) {
      const m = maos.applyTeamHandMaterial(doGlb(nome), { faction }, layout);
      cores.push({ quality, cor: m.color.toArray(), apagada: apagada(m) });
    }
  }
  add('LM1 mão autorada sem luz própria', cores.every((c) => c.apagada));
  add('LM1 mesmo fator em todo time e rig', new Set(cores.map((c) => c.cor.join())).size === 1, cores[0].cor.map((v) => v.toFixed(2)).join('/'));
  const f = luz(cores[0].cor), [r, , b] = cores[0].cor;
  add('LM2 fator na faixa medida', f >= FAIXA[0] && f <= FAIXA[1] && b < r, `${f.toFixed(3)}, azul ${b.toFixed(2)} contra vermelho ${r.toFixed(2)}`);
  const porQualidade = ['high', 'low'].map((q) => cores.filter((c) => c.quality === q).map((c) => c.cor.join()).join('|'));
  add('LM5 alta e baixa iguais', porQualidade[0] === porQualidade[1]);

  const chars = await import(`${JS}/glbchars.js`), reserva = await comoModulo(comMaos('fparms.js'));
  await chars.preloadCharacterAssets(['mandrake'], { weapons: ['pistol'] });
  await reserva.preloadFPArms();
  for (const team of TIMES) {
    const mats = [];
    reserva.buildFPArms({ id: 'mandrake', team })?.group.traverse((o) => { if (o.isMesh) mats.push(o.material); });
    const alvo = new THREE.Color(maos.teamHandStyle(team).glove), m = mats[0];
    // Cor sem o fator da luz: tem de andar mais da metade do caminho do branco da textura até a luva do time.
    const cor = m?.color.toArray().map((v, k) => v / cores[0].cor[k]), rumo = cor && Math.hypot(...cor.map((v, k) => v - alvo.toArray()[k])) / Math.max(1e-3, Math.hypot(...alvo.toArray().map((v) => 1 - v)));
    add(`LM3 reserva ${team} reage à luz`, mats.length > 0 && mats.every((x) => apagada(x) && x.metalness === 0 && x.roughness > 0.8) && rumo < 0.5, m ? `metal ${m.metalness}, distância ${rumo.toFixed(2)}` : 'reserva não montou');
  }

  const loja = fonte('glove-skin-stage.js'), trecho = /const gloves=materials\.map[\s\S]*?object\.visible=/.exec(loja)?.[0].replace(/object\.visible=$/, '');
  const vitrine = trecho && Function('materials', 'GLOVE_MATERIAL', 'applyTeamHandMaterial', 'profile', `${trecho}\nreturn gloves;`)([doGlb('CoroSolto_FP_Gloves')], /Glove/, maos.applyTeamHandMaterial, { faction: 'U' });
  add('LM4 vitrine da loja com a cor cheia', vitrine?.[0]?.color.getHex() === 0xffffff);
  return checks;
}

const checks = await auditar(), result = { ok: checks.every((c) => c.ok), checks };
if (process.argv.includes('--mutantes')) {
  const M = {
    'fator-de-volta-ao-branco': ['vmhands.js', 'copy.color.fromArray(LUZ_DA_MAO);', 'copy.color.set(0xffffff);'],
    'fator-frio': ['vmhands.js', '[0.5, 0.47, 0.42]', '[0.42, 0.47, 0.5]'],
    'mao-apagada-demais': ['vmhands.js', '[0.5, 0.47, 0.42]', '[0.2, 0.19, 0.17]'],
    'mao-acesa': ['vmhands.js', 'copy.emissive.set(0x000000);', ''],
    'so-na-pistola': ['vmhands.js', 'copy.color.fromArray(LUZ_DA_MAO);', "copy.color.fromArray(layout === 'pistol' ? LUZ_DA_MAO : [1, 1, 1]);"],
    'so-na-alta': ['vmhands.js', 'copy.color.fromArray(LUZ_DA_MAO);', "copy.color.fromArray(/low/.test(localStorage.getItem('awpbr_settings')) ? [0.55, 0.5, 0.45] : LUZ_DA_MAO);"],
    'reserva-acesa': ['fparms.js', 'o.material.emissive.set(0x000000);', ''],
    'reserva-com-textura-acesa': ['fparms.js', 'o.material.emissiveMap = null;', ''],
    'reserva-metalica': ['fparms.js', 'o.material.metalness = 0;', ''],
    'reserva-sem-time': ['fparms.js', 'lerp(time, 0.55)', 'lerp(time, 0.05)'],
    'loja-escura': ['glove-skin-stage.js', 'for(const glove of gloves)glove?.color.set(0xffffff);', ''],
  };
  result.mutations = [];
  for (const [name, [arquivo, antes, depois]] of Object.entries(M)) {
    const r = await auditar({ [arquivo]: once(fontes[arquivo], antes, depois) }).catch((e) => [{ name: `erro: ${e.message}`, ok: false }]);
    result.mutations.push({ name, detected: r.some((c) => !c.ok), failed: r.filter((c) => !c.ok).map((c) => c.name) });
  }
  result.ok &&= result.mutations.every((m) => m.detected);
}
Object.assign(console, { warn, info, log });
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
