#!/usr/bin/env node
/* ============================================================================
   vmlab-hud-check.mjs - O MENU DE ARMAS APARECE COM ?vmlab=1 EM PRODUÇÃO?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
     "o menu de hud nao esta mostrando com vmlab=1 em producao"

   CAUSA RAIZ (KNOWN-BUGS.md BUG-43)
     O protótipo do #131 vivia em public/dev.html, que é podado de produção. O jogo
     publicado não tinha host nem método para desenhar os slots.

   COMO MEDE
     Roda o `MenuDeArmas` de menu-armas.js contra o elemento que existe em index.astro.
     Exercita loadout completo, loadout sem granadas e reserva infinita.

   MUTAÇÃO
     --mutante=escondido força o ramo escondido; HUD2/3 precisam falhar.
     --mutante=duplicado-ativo volta a acender dois slots quando arma 1 e 2 coincidem.
     (14/08: o menu deixou de ser exclusivo do vmlab; a HUD4, que media a flag, saiu.)

   Uso: node tools/eval/vmlab-hud-check.mjs [--mutante=escondido|duplicado-ativo] [--json]
   ============================================================================ */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const FONTE = path.join(ROOT, 'public/js/menu-armas.js');
const HTML = readFileSync(path.join(ROOT, 'src/pages/index.astro'), 'utf8');
const MUTANTE = (process.argv.find((arg) => arg.startsWith('--mutante=')) || '').split('=')[1];
const JSON_OUT = process.argv.includes('--json');

const TROCAS = {
  escondido: ["hud.classList.remove('hidden');", "hud.classList.add('hidden');"],
  'duplicado-ativo': ['(slot.weapon === p.weapon && !armaAcesa)', '(slot.weapon === p.weapon)'],
};
if (MUTANTE && !TROCAS[MUTANTE]) {
  console.error(`mutante desconhecido: ${MUTANTE}`);
  process.exit(2);
}
async function menu() {
  if (!MUTANTE) return import(pathToFileURL(FONTE).href);
  const antes = readFileSync(FONTE, 'utf8');
  const depois = antes.replace(...TROCAS[MUTANTE]);
  if (depois === antes) {
    console.error(`MUTAÇÃO IMPOSSÍVEL: ${TROCAS[MUTANTE][0]} não está em menu-armas.js`);
    process.exit(2);
  }
  const copia = path.join(path.dirname(FONTE), `.mut-menu-${process.pid}.js`);
  writeFileSync(copia, depois);
  try { return await import(pathToFileURL(copia).href); } finally { rmSync(copia, { force: true }); }
}
const { MenuDeArmas } = await menu();

const fakeHud = () => {
  const classes = new Set(['hidden']);
  return {
    innerHTML: '',
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
    },
    get hidden() { return classes.has('hidden'); },
    querySelectorAll: () => [],
  };
};

function run(jogador, semFim = false) {
  const hud = fakeHud();
  try { new MenuDeArmas(hud).mostra({ jogador, comFlash: true, semFim }); }
  catch (error) { return { erro: error.message }; }
  return {
    hidden: hud.hidden,
    html: hud.innerHTML,
    slots: [...hud.innerHTML.matchAll(/data-slot="(\d)"/g)].map((match) => match[1]),
    ativos: (hud.innerHTML.match(/weapon-slot on/g) || []).length,
  };
}

const ammo = {
  ak: { mag: 30, res: 90 },
  pistol: { mag: 12, res: 36 },
  knife: { mag: 0, res: 0 },
};
const completo = { weapon: 'ak', primary: 'ak', secondary: 'pistol', smokes: 2, frags: 1, ammo };
const seco = { weapon: 'pistol', primary: 'ak', secondary: 'pistol', smokes: 0, frags: 0, ammo };
const ligado = run(completo);
const semGranada = run(seco);
const infinito = run(completo, true);
const duplicado = run({ ...completo, weapon: 'pistol', primary: 'pistol', secondary: 'pistol' });

const resultados = [
  {
    id: 'HUD1',
    desc: 'index.astro publica o host do menu de armas',
    ok: /id=["']weapon-hud["']/.test(HTML),
    evid: /id=["']weapon-hud["']/.test(HTML) ? 'host presente' : '#weapon-hud ausente',
  },
  {
    id: 'HUD2',
    desc: 'o loadout completo mostra os slots 1-5',
    ok: !ligado.erro && !ligado.hidden && ligado.slots.join('') === '12345' && ligado.ativos === 1,
    evid: ligado.erro || `hidden=${ligado.hidden} slots=${ligado.slots.join(',') || 'nenhum'} ativos=${ligado.ativos}`,
  },
  {
    id: 'HUD3',
    desc: 'sem granadas mostra apenas arma, pistola e faca',
    ok: !semGranada.erro && !semGranada.hidden && semGranada.slots.join('') === '123' && semGranada.ativos === 1,
    evid: semGranada.erro || `hidden=${semGranada.hidden} slots=${semGranada.slots.join(',') || 'nenhum'} ativos=${semGranada.ativos}`,
  },
  /* HUD5 — no modo de arma única a reserva é infinita, e o menu tem que DIZER isso. Sem esta
     cláusula o slot imprimia `30/90` num número que nunca anda, que o jogador lê como bug. */
  {
    id: 'HUD5',
    desc: 'reserva infinita imprime 30/∞ no slot, e o modo normal segue imprimindo 30/90',
    ok: !infinito.erro && /30\/∞/.test(infinito.html) && !/30\/90/.test(infinito.html)
        && !ligado.erro && /30\/90/.test(ligado.html) && !/∞/.test(ligado.html),
    evid: infinito.erro || `infinito=${(infinito.html.match(/\d+\/[\d∞]+/g) || []).join(',')} normal=${(ligado.html.match(/\d+\/[\d∞]+/g) || []).join(',')}`,
  },
  {
    id: 'HUD6',
    desc: 'arma repetida nos slots 1 e 2 acende somente um slot',
    ok: !duplicado.erro && duplicado.slots.join('') === '12345' && duplicado.ativos === 1,
    evid: duplicado.erro || `slots=${duplicado.slots.join(',') || 'nenhum'} ativos=${duplicado.ativos}`,
  },
];

if (JSON_OUT) console.log(JSON.stringify({ mutante: MUTANTE || null, resultados }, null, 2));
else {
  console.log(MUTANTE ? 'VMLAB HUD (MUTANTE)\n' : 'VMLAB HUD\n');
  for (const item of resultados) console.log(` ${item.ok ? '✓' : '✗'} ${item.id} ${item.desc} - ${item.evid}`);
}

const falhas = resultados.filter((item) => !item.ok);
if (MUTANTE) {
  const alvo = MUTANTE === 'duplicado-ativo' ? 'HUD6' : 'HUD2';
  if (falhas.some((item) => item.id === alvo)) {
    if (!JSON_OUT) console.log(`\n✓ a régua MORDE: ${alvo} ficou vermelha.`);
    process.exit(0);
  }
  if (!JSON_OUT) console.error('\n✗ RÉGUA CEGA: a mutação não derrubou HUD2.');
  process.exit(1);
}
process.exit(falhas.length ? 1 : 0);
