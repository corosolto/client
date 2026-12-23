#!/usr/bin/env node
/* ============================================================================
   partida-independente-check.mjs — O VISUAL NÃO MUDA A PARTIDA
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   Regra e visual sorteavam do mesmo Math.random. Como o three gasta 4 sorteios
   por textura criada (UUID), uma textura INVISÍVEL a mais mudava spawn, mira e
   reação dos bots: o botsim.mjs registra o BOT4 indo de 2,39 s a 9,13 s só com
   o número de texturas da cena, sem mudança nenhuma de comportamento. Refatorar
   assim é às cegas: não dá para saber se a partida mudou porque a regra mudou.
   Agora a regra sorteia por `sorteiaRegra(game)`, e quem passa `sorteio` ao Game
   recebe a mesma partida qualquer que seja o visual.

   COMO MEDE: a classe Game real, headless, 40 s em quatro modos e 130 s com um
   jogador roteirizado (atira, recarrega, troca de arma, lança granada, vira a rodada).
   Posição, vida, arma, munição, abates, placar e chão, a cada 0,5 s, sem arredondar.

   Cláusulas:
     SR1 mesma semente de regra + visual diferente = partida idêntica.
     SR2 semente de regra diferente = partida diferente (a semente chega à regra).
     SR3 a partida medida teve sorteio de regra e abate. Partida parada seria
         idêntica de graça: é o estado ruim que a SR1 premiaria.

   Mutantes: fluxo-unico (regra volta ao Math.random), um-sorteio-vaza (UM sorteio
   entre milhares volta), semente-morta (a semente é ignorada) e partida-parada.

   LIMITE: só cobre a regra que roda nestes cenários. Regra que não dispara aqui
   (troca de lado, captura de bandeira) pode ter voltado ao Math.random sem acusar.

   Uso: node tools/eval/partida-independente-check.mjs [--mutante=<nome>]
        Com --mutante, sai 0 quando a cláusula esperada acende.
   ============================================================================ */
import { initTextures } from './harness.mjs';
import { CENARIOS, jogarPartida, primeiraDivergencia, sorteioComSemente } from './lib/partida.mjs';

const MUTANTES = { 'fluxo-unico': 'SR1', 'um-sorteio-vaza': 'SR1', 'semente-morta': 'SR2', 'partida-parada': 'SR3' };
const mutante = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
if (mutante && !MUTANTES[mutante]) { console.error(`mutante desconhecido: ${mutante}`); process.exit(2); }

const SORTEIO_QUE_VAZA = 1000;
let mutacoesAplicadas = 0;
function embrulha(fluxo) {
  if (mutante === 'fluxo-unico') { mutacoesAplicadas += 1; return () => Math.random(); }
  if (mutante === 'semente-morta') { mutacoesAplicadas += 1; return sorteioComSemente(1); }
  if (mutante !== 'um-sorteio-vaza') return fluxo;
  let n = 0;
  return () => {
    const valor = fluxo();
    n += 1;
    if (n !== SORTEIO_QUE_VAZA) return valor;
    mutacoesAplicadas += 1;
    return Math.random();
  };
}

const segundos = mutante === 'partida-parada' ? 1 : 40;
if (mutante === 'partida-parada') mutacoesAplicadas += 1;

/* O mutante só precisa provar que a cláusula morde: dois modos bastam. */
const cenarios = mutante ? CENARIOS.filter((c) => c.nome === 'ctf' || c.nome === 'flavio') : CENARIOS;
const textures = initTextures();
const falhas = [];
for (const cenario of cenarios) {
  const joga = (opcoes) => jogarPartida(cenario, { textures, segundos, embrulha, ...opcoes });
  const base = joga({ regra: 7, visual: 1 });
  const outroVisual = joga({ regra: 7, visual: 999 });
  const outraRegra = joga({ regra: 8, visual: 1 });
  console.log(`  ${cenario.nome}: ${base.hash} · ${base.sorteios} sorteios de regra · ${base.abates} abates`);
  if (base.hash !== outroVisual.hash) {
    falhas.push(`SR1 ${cenario.nome}: só o visual mudou e a partida divergiu ${primeiraDivergencia(base, outroVisual)}. Alguma regra sorteia de Math.random: use sorteiaRegra(this)`);
  }
  if (base.hash === outraRegra.hash) {
    falhas.push(`SR2 ${cenario.nome}: a semente da regra mudou e a partida não. O Game ignorou o parâmetro \`sorteio\``);
  }
  if (!base.sorteios || !base.abates) {
    falhas.push(`SR3 ${cenario.nome}: ${base.sorteios} sorteios e ${base.abates} abates. Partida parada não mede nada`);
  }
}

for (const falha of falhas) console.log(`  \x1b[31m✗\x1b[0m ${falha}`);
if (mutante) {
  if (!mutacoesAplicadas) { console.log(`  ✗ MUTANTE ${mutante} NÃO APLICOU`); process.exit(4); }
  const mordeu = falhas.some((f) => f.startsWith(MUTANTES[mutante]));
  console.log(mordeu ? `  mutante ${mutante}: ${MUTANTES[mutante]} acendeu` : `  ✗ mutante ${mutante} não acendeu ${MUTANTES[mutante]}: régua cega`);
  process.exit(mordeu ? 0 : 1);
}
if (falhas.length) process.exit(1);
console.log(`  \x1b[32m✓\x1b[0m ${cenarios.length} modos: o visual não muda a partida, a semente da regra muda`);
process.exit(0);
