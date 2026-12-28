#!/usr/bin/env node
/* ============================================================================
   boot-sem-partida-check.mjs — QUEM SÓ ABRE O MENU BAIXA A PARTIDA?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O main.js importava o Game no topo. Cada módulo novo do jogo virava um pedido a mais
   antes da splash, e o teto do eval:bootorcamento passou a cobrar da arquitetura o que
   era da carga. A partida desce por `import()`, depois da splash. Basta um import
   estático, em qualquer módulo do menu, para ela voltar inteira ao boot, sem erro nenhum.

   COMO MEDE: lê os imports com o acorn e segue só os estáticos a partir do main.js.

   Cláusulas:
     BP1 nenhum módulo da partida está nesse caminho. A falha mostra quem importou quem.
     BP2 o main.js ainda pede cada um deles por `import()`; sem isso a BP1 passaria de graça.

   Mutantes: import-no-main (volta o import do topo), rede-no-main (o netgame.js estático traz o
   game.js junto), import-no-menu (um módulo do menu pega um nome dele) e
   sem-import-sob-demanda (o main.js deixa de pedir a partida).

   LIMITE: o número de módulos sai escrito e não é teto; pedido e byte são do bootorcamento.

   Uso: node tools/eval/boot-sem-partida-check.mjs [--mutantes]
   ============================================================================ */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';

const JS = new URL('../../public/js/', import.meta.url);
const INICIO = 'main.js', PARTIDA = ['game.js', 'partida-na-tela.js', 'hud-partida.js'];
const SOB_DEMANDA = ['partida-na-tela.js', 'hud-partida.js'];
const MUTANTES = {
  'import-no-main': ['BP1', INICIO, (t) => `import './partida-na-tela.js';\n${t}`],
  'rede-no-main': ['BP1', INICIO, (t) => `import './netgame.js';\n${t}`],
  'import-no-menu': ['BP1', 'lobby-online.js', (t) => `import { sanitizeRounds } from './game.js';\n${t}`],
  'sem-import-sob-demanda': ['BP2', INICIO, (t) => t.replace("import('./partida-na-tela.js')", 'null')],
};

const lidos = new Map();
const le = (nome) => { if (!lidos.has(nome)) lidos.set(nome, readFileSync(new URL(nome, JS), 'utf8')); return lidos.get(nome); };
const analisados = new Map();
function estaticos(fonte) {
  if (!analisados.has(fonte)) {
    analisados.set(fonte, parse(fonte, { ecmaVersion: 'latest', sourceType: 'module' }).body
      .filter((no) => /^(Import|ExportNamed|ExportAll)Declaration$/.test(no.type) && no.source?.value.startsWith('.')).map((no) => no.source.value));
  }
  return analisados.get(fonte);
}

function mede([, alvo, muda] = []) {
  const fonte = (nome) => (nome === alvo ? muda(le(nome)) : le(nome));
  const veioDe = new Map([[INICIO, null]]);
  for (const nome of veioDe.keys()) {
    for (const pedido of estaticos(fonte(nome))) {
      const filho = path.posix.join(path.posix.dirname(nome), pedido);
      if (!veioDe.has(filho)) veioDe.set(filho, nome);
    }
  }
  const caminho = (nome) => (nome ? [...caminho(veioDe.get(nome)), nome] : []);
  const falhas = PARTIDA.filter((nome) => veioDe.has(nome)).map((nome) => {
    const donos = [...veioDe.keys()].filter((m) => estaticos(fonte(m)).some((p) => path.posix.join(path.posix.dirname(m), p) === nome));
    return `BP1 ${nome} desce antes da splash: ${caminho(nome).join(' > ')}. Importam de forma estática: ${donos.join(', ')}`;
  });
  for (const nome of SOB_DEMANDA) if (!fonte(INICIO).includes(`import('./${nome}')`)) falhas.push(`BP2 o main.js não pede ${nome} por import()`);
  return { falhas, total: veioDe.size };
}

const { falhas, total } = mede();
if (process.argv.includes('--mutantes')) {
  for (const [nome, mutante] of Object.entries(MUTANTES)) {
    if (mutante[2](le(mutante[1])) === le(mutante[1])) falhas.push(`o mutante "${nome}" não encaixa em ${mutante[1]}`);
    else if (mede(mutante).falhas.some((f) => f.startsWith(mutante[0]) && !falhas.includes(f))) console.log(`  mutante "${nome}": ${mutante[0]} acendeu`);
    else falhas.push(`mutante "${nome}" não acendeu ${mutante[0]}: régua cega`);
  }
}
for (const f of falhas) console.log(`  \x1b[31m✗\x1b[0m ${f}`);
console.log(`  ${total} módulos estáticos a partir do ${INICIO}`);
if (falhas.length) process.exit(1);
console.log('  \x1b[32m✓\x1b[0m a partida não desce com o menu');
