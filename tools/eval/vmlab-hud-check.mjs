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
     --mutante=so-no-vmlab volta a pedir a flag na partida; a HUD4 precisa falhar.
     --mutante=duplicado-ativo volta a acender dois slots quando arma 1 e 2 coincidem.
     --mutante=refaz-o-slot cria o slot de novo a cada tiro; a HUD7 precisa falhar.

   Uso: node tools/eval/vmlab-hud-check.mjs [--mutante=escondido|so-no-vmlab|duplicado-ativo|refaz-o-slot] [--json]
   ============================================================================ */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { paginaDoJogo } from './lib/pagina-do-jogo.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const JS = path.join(ROOT, 'public/js');
const HTML = paginaDoJogo();
const MUTANTE = (process.argv.find((arg) => arg.startsWith('--mutante=')) || '').split('=')[1];
const JSON_OUT = process.argv.includes('--json');

const TROCAS = {
  escondido: ['menu-armas.js', "hud.classList.remove('hidden');", "hud.classList.add('hidden');", 'HUD2'],
  'so-no-vmlab': ['game.js', 'this.hud.armas.mostra(', 'if (VMLAB) this.hud.armas.mostra(', 'HUD4'],
  'duplicado-ativo': ['menu-armas.js', '(slot.weapon === p.weapon && !armaAcesa)', '(slot.weapon === p.weapon)', 'HUD6'],
  'refaz-o-slot': ['menu-armas.js', 'if (!this.prontos.has(quem)) ', '', 'HUD7'],
};
if (MUTANTE && !TROCAS[MUTANTE]) {
  console.error(`mutante desconhecido: ${MUTANTE}`);
  process.exit(2);
}
const { bootGame, htmlDe, initTextures } = await import('./harness.mjs');
async function carrega(modulo) {
  const [alvo, antes, depois] = TROCAS[MUTANTE] || [];
  if (alvo !== modulo) return import(pathToFileURL(path.join(JS, modulo)).href);
  const fonte = readFileSync(path.join(JS, modulo), 'utf8');
  if (fonte.split(antes).length !== 2) {
    console.error(`MUTAÇÃO IMPOSSÍVEL: "${antes}" não é único em ${modulo}`);
    process.exit(2);
  }
  const copia = path.join(JS, `.mut-menu-${process.pid}.js`);
  writeFileSync(copia, fonte.replace(antes, depois));
  try { return await import(pathToFileURL(copia).href); } finally { rmSync(copia, { force: true }); }
}
const { MenuDeArmas } = await carrega('menu-armas.js');
const { Game } = await carrega('game.js');

const fakeHud = () => {
  const hud = document.createElement('div');
  hud.classList.add('hidden');
  return hud;
};

const le = (hud) => {
  const html = htmlDe(hud);
  return {
    hidden: hud.classList.contains('hidden'),
    html,
    slots: [...html.matchAll(/data-slot="(\d)"/g)].map((match) => match[1]),
    ativos: (html.match(/weapon-slot on/g) || []).length,
  };
};
function run(jogador, semFim = false) {
  const hud = fakeHud();
  try { new MenuDeArmas(hud).mostra({ jogador, comFlash: true, semFim }); }
  catch (error) { return { erro: error.message }; }
  return le(hud);
}
/* A partida de verdade, aberta sem ?vmlab=1. */
function naPartida() {
  const diz = console.info;
  console.info = () => {};   // o Game anuncia os times, e a saída do --json é só o JSON
  const g = bootGame('praca_poderes', { textures: initTextures(), bots: 2 });
  Object.assign(g.player, { smokes: 2, frags: 1 });
  try { Game.prototype._updateWeaponHud.call(g); return le(g.el.weaponHud); }
  catch (error) { return { erro: error.message }; }
  finally { g.dispose(); console.info = diz; }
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
const desligado = naPartida();
/* Atira, troca de arma e gasta a única smoke, guardando quem é cada slot na tela. */
function partidaSeguida() {
  const hud = fakeHud(), menu = new MenuDeArmas(hud), jogador = { ...completo, smokes: 1, ammo: structuredClone(ammo) };
  const passo = (muda) => { Object.assign(jogador, muda); menu.mostra({ jogador, comFlash: true, semFim: false }); return [...hud.children]; };
  const inicio = passo({});
  jogador.ammo.ak.mag = 29;
  const passos = [passo({}), passo({ weapon: 'pistol' }), passo({ nade: 'smoke' }), passo({ nade: null, smokes: 0 }), passo({ smokes: 1 })];
  const refeitos = passos.reduce((n, slots) => n + slots.filter((el) => !inicio.includes(el)).length, 0);
  return { refeitos, ...le(hud) };
}
const seguida = partidaSeguida();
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
  /* 14/08: a fileira de slots existe em JOGO NORMAL (tela 05 do redesign, centro-embaixo). */
  {
    id: 'HUD4',
    desc: 'sem vmlab a partida mostra o menu com os mesmos slots (tela 05 do redesign)',
    ok: !desligado.erro && !desligado.hidden && desligado.slots.join('') === '12345',
    evid: desligado.erro || `hidden=${desligado.hidden} slots=${desligado.slots.join(',') || 'nenhum'}`,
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
  /* 24/12/2026: a fileira era refeita a cada tiro. Cinco tiros criavam 20 imagens, e cada uma
     nascia vazia por um quadro. */
  {
    id: 'HUD7',
    desc: 'tiro, troca de arma e granada gasta atualizam o slot sem criar outro, e a ordem se mantém',
    ok: seguida.refeitos === 0 && seguida.slots.join('') === '12345' && seguida.ativos === 1 && /29\/90/.test(seguida.html),
    evid: `refeitos=${seguida.refeitos} slots=${seguida.slots.join(',')} ativos=${seguida.ativos} ak=${(seguida.html.match(/\d+\/\d+/) || ['?'])[0]}`,
  },
];

if (JSON_OUT) console.log(JSON.stringify({ mutante: MUTANTE || null, resultados }, null, 2));
else {
  console.log(MUTANTE ? 'VMLAB HUD (MUTANTE)\n' : 'VMLAB HUD\n');
  for (const item of resultados) console.log(` ${item.ok ? '✓' : '✗'} ${item.id} ${item.desc} - ${item.evid}`);
}

const falhas = resultados.filter((item) => !item.ok);
if (MUTANTE) {
  const alvo = TROCAS[MUTANTE][3];
  if (falhas.some((item) => item.id === alvo)) {
    if (!JSON_OUT) console.log(`\n✓ a régua MORDE: ${alvo} ficou vermelha.`);
    process.exit(0);
  }
  if (!JSON_OUT) console.error(`\n✗ RÉGUA CEGA: a mutação não derrubou ${alvo}.`);
  process.exit(1);
}
process.exit(falhas.length ? 1 : 0);
