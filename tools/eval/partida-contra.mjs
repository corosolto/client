#!/usr/bin/env node
/* ============================================================================
   partida-contra.mjs — O REFACTOR JOGA A MESMA PARTIDA?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   Tirar código do game.js sem mudar o jogo só se prova jogando. Antes, a prova era
   ler o diff ou comparar métricas médias, que escondem uma mudança pequena. Com o
   sorteio da regra semeado, a mesma partida roda no commit de base e nesta árvore,
   e tem que sair idêntica: posição, giro, vida, arma, munição, abates, placar, bandeiras, objetivo e chão, a cada 0,5 s. O que o HUD e o radar mostram é
   comparado em todos os quadros.

   O QUE ELA PREMIARIA: mudar código que nenhuma partida executa, que fica idêntico
   de graça. Por isso lista as linhas mudadas que não rodaram inteiras e sai 78 (não
   medido). Linha apagada conta: ela é procurada na partida da base.

   LIMITE: do HUD, lê texto, classe, estilo e traço de canvas, não o CSS nem o pixel.
   Efeito 3D, arma na mão e câmera não entram: peça captura.

   Saída: 0 idêntica e toda linha mudada rodou · 1 a partida ou a tela mudou · 78 parte não medida · 2 a base não serve.

   Uso: node tools/eval/partida-contra.mjs [--base=origin/staging] [--segundos=40]
          [--sementes=7,8] [--mapas=todos | --mapas=praca_poderes,fy_lajes]
   Sem --mapas joga os cenários de lib/partida.mjs (quatro modos, um jogador de teclado e um de toque).
   ============================================================================ */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { comparaPartidas, instalaInstrumento, PARTES_DA_ARVORE, RAIZ, veredito } from './lib/compara-partidas.mjs';
import { CENARIOS, primeiraDivergencia } from './lib/partida.mjs';
import { MAP_IDS } from './harness.mjs';

const NAO_MEDIDO = 78, BASE_NAO_SERVE = 2;
const opcao = (nome, padrao) => (process.argv.find((a) => a.startsWith(`--${nome}=`)) || '').split('=')[1] || padrao;
const git = (...args) => {
  const r = spawnSync('git', args, { cwd: RAIZ, encoding: 'utf8' });
  if (r.status !== 0) { console.error(`git ${args.join(' ')}: ${r.stderr}`); process.exit(2); }
  return r.stdout.trim();
};

const base = git('merge-base', opcao('base', 'origin/staging'), 'HEAD');
const segundos = Number(opcao('segundos', '40'));
const sementes = opcao('sementes', '7').split(',').map(Number);
const mapas = opcao('mapas', '');
const pedidos = mapas === 'todos' ? MAP_IDS : mapas.split(',').filter(Boolean);
const desconhecido = pedidos.find((id) => !MAP_IDS.includes(id));
if (desconhecido) { console.error(`mapa desconhecido: ${desconhecido}`); process.exit(2); }
const cenarios = pedidos.length ? pedidos.map((mapId) => ({ nome: mapId, mapId })) : CENARIOS;

const pasta = mkdtempSync(path.join(os.tmpdir(), 'partida-contra-'));
let codigo = 0;
try {
  const antes = path.join(pasta, 'base');
  mkdirSync(antes);
  const pacote = path.join(pasta, 'base.tar');
  git('archive', '-o', pacote, base, ...PARTES_DA_ARVORE);
  const tar = spawnSync('tar', ['-xf', pacote, '-C', antes], { encoding: 'utf8' });
  if (tar.status !== 0) throw new Error(`tar: ${tar.stderr}`);
  instalaInstrumento(antes);
  const { pares, mudadas, paradas } = await comparaPartidas({ antes, depois: RAIZ, cenarios, segundos, sementes, pasta });
  console.log(`  base ${base.slice(0, 11)} · ${new Set([...Object.keys(mudadas.antes), ...Object.keys(mudadas.depois)]).size} arquivos do jogo mudados`);
  for (const { nome, antes: a, depois: d } of pares) {
    const achado = veredito(a, d);
    if (achado === 'partida-mudou' || achado === 'tela-mudou') codigo = 1;
    else if (achado === 'base-sem-sorteio') codigo = BASE_NAO_SERVE;
    else if (achado !== 'identica') codigo ||= NAO_MEDIDO;
    console.log({
      'base-sem-sorteio': `  ? ${nome}: a base não tem \`sorteio\` no Game, então cada partida dela é outra. Escolha uma posterior`,
      'partida-mudou': `  \x1b[31m✗\x1b[0m ${nome}: a partida mudou ${primeiraDivergencia(a, d)}`,
      'tela-mudou': `  \x1b[31m✗\x1b[0m ${nome}: a partida é a mesma, mas a tela mudou ${primeiraDivergencia(a, d, 'telas')}`,
      'sem-abate': `  ? ${nome}: nenhum abate na base. Aumente --segundos`,
      identica: `  \x1b[32m✓\x1b[0m ${nome}: partida e tela idênticas (${a.hash}, ${a.abates} abates)`,
    }[achado]);
  }
  if (paradas.length) {
    codigo ||= NAO_MEDIDO;
    console.log(`  ? ${paradas.length} linhas mudadas não rodaram inteiras em nenhuma partida, então a igualdade não diz nada sobre elas:`);
    for (const { lado, arquivo, linha, texto } of paradas.slice(0, 40)) console.log(`      ${lado === 'antes' ? '-' : '+'} ${arquivo}:${linha}  ${texto}`);
    if (paradas.length > 40) console.log(`      … e mais ${paradas.length - 40}`);
  }
} finally {
  rmSync(pasta, { recursive: true, force: true });
}
process.exit(codigo);
