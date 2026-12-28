#!/usr/bin/env node
/* lote-navegador.mjs — AS RÉGUAS DE NAVEGADOR SEM JOB PRÓPRIO RODAM AQUI, EM LOTES

   O job `portao-sem-dono` do portao-browser chama este arquivo com um servidor no ar (BASE). A lista é o
   ci-navegador.json: `mede` diz o que a régua protege, `segundos` é o tempo medido no CI, que reparte os lotes.

   DÍVIDA é vermelho que já estava no staging, com o número medido em `motivo`. Ela roda sem os mutantes e não
   barra, desde que toda linha que casa com `falha` case com uma das `aceitas`: reprovação nova na mesma régua
   barra. Cada comando do passo roda, mesmo depois de um vermelho, para a dívida de um não esconder a do outro.
   Quando a régua passa inteira, o lote reprova pedindo para tirar a dívida.

   uso: BASE=<url> node tools/eval/lote-navegador.mjs --lote=1/2 [--lista=<json>] */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { delimiter, resolve } from 'node:path';
import { planejarShards } from './lib/duration-shards.mjs';
import { lerLista, semMutantes } from './mutantes-do-diff.mjs';

const arg = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
const casa = /^([1-9]\d*)\/([1-9]\d*)$/.exec(arg('lote') ?? '');
if (!casa || Number(casa[1]) > Number(casa[2])) { console.error('uso: node tools/eval/lote-navegador.mjs --lote=<i>/<n>'); process.exit(2); }
const [indice, total] = [Number(casa[1]), Number(casa[2])];

const lista = JSON.parse(readFileSync(arg('lista') ?? 'tools/eval/ci-navegador.json', 'utf8'));
const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
const comMutantes = lerLista(process.env.MUTANTES_DO_DIFF);
const PATH = `${resolve('node_modules/.bin')}${delimiter}${process.env.PATH}`;

function rodar(passo, divida) {
  const inteiro = scripts[passo];
  if (!inteiro) return { veredito: 'FALHOU', nota: 'não existe no package.json', saida: '' };
  const curto = divida || (comMutantes && !comMutantes.has(passo)) ? semMutantes(inteiro) : null;
  const chama = (comando) => {
    const r = spawnSync('sh', ['-c', comando], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, PATH } });
    return { verde: r.status === 0, saida: `${r.stdout ?? ''}${r.stderr ?? ''}`.replace(/\x1b\[[\d;]*m/g, '') };
  };
  const feitos = (divida ? (curto ?? inteiro).split('&&') : [curto ?? inteiro]).map(chama);
  const vermelhos = feitos.filter(({ verde }) => !verde), saida = feitos.map((feito) => feito.saida).join(''), nota = curto ? 'sem os mutantes' : '';
  if (!vermelhos.length) return divida ? { veredito: 'FALHOU', nota: 'dívida paga: tire `divida` do ci-navegador.json para ela voltar a barrar', saida: '' } : { veredito: 'ok', nota, saida };
  if (!divida) return { veredito: 'FALHOU', nota, saida };
  const reprovadas = (texto) => texto.split('\n').filter((linha) => new RegExp(divida.falha).test(linha));
  const linhas = reprovadas(saida), mudos = vermelhos.filter((feito) => !reprovadas(feito.saida).length);
  const novas = linhas.filter((linha) => !divida.aceitas.some((aceita) => new RegExp(aceita).test(linha)));
  if (!mudos.length && !novas.length) return { veredito: 'dívida', nota: divida.motivo, saida: linhas.join('\n') };
  return { veredito: 'FALHOU', nota: novas.length ? `reprovação fora da dívida: ${novas[0].trim()}` : 'não mediu o que a dívida declara', saida };
}

const segundos = Object.fromEntries(Object.entries(lista).map(([passo, regua]) => [passo, regua.segundos]));
const passos = planejarShards(Object.keys(lista), segundos, total)[indice - 1];
console.log(`lote-navegador ${indice}/${total}: ${passos.join(', ')}`);
let barra = 0;
for (const passo of passos) {
  const inicio = Date.now(), { veredito, nota, saida } = rodar(passo, lista[passo].divida);
  console.log(`  ${veredito.padEnd(6)} ${passo} ${((Date.now() - inicio) / 1000).toFixed(0)}s${nota ? ` (${nota})` : ''}`);
  if (veredito !== 'ok') console.log(saida.split('\n').slice(-60).join('\n'));
  if (veredito === 'FALHOU') barra = 1;
}
process.exit(barra);
