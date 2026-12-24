/* MP-RECONEXAO-CHECK: a volta automática depois da queda cede a quem já está entrando.

   Se o jogador clica em ENTRAR enquanto a tentativa automática dispara, abrem-se duas conexões e ele
   passa a assistir ao próprio corpo. A régua roda o laço real (net.js) com relógio falso e conta
   quantas entradas correm ao mesmo tempo.
   Uso: node tools/eval/mp-reconexao-check.mjs [--mutante=atropela|ignora-sala|sem-prazo|culpa-quem-entra|insiste-fora|desiste-cedo|solta-a-trava] */
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
const MUTANTES_NET = {
  atropela: ['if (entrando()) continue;', ''],
  'ignora-sala': ["if (naSala()) return 'na-sala';\n    if (agora()", 'if (agora()'],
  'sem-prazo': ['if (agora() - inicio >= prazo)', 'if (agora() - inicio >= prazo * 2)'],
  'culpa-quem-entra': ["return entrando() ? 'entrando' : 'prazo';", "return 'prazo';"],
  'insiste-fora': ["if (desistiu()) return 'desistiu';", ''],
  'desiste-cedo': ['try { await entrar(); } catch { /* tenta de novo até o prazo */ }', 'await entrar();'],
};
const MUTANTES_LOBBY = {
  'solta-a-trava': ['entrar: () => { mpNoAtual = no;', 'entrar: () => { mpNoAtual = no; mpConectando = false;'],
};
if (MUT && !MUTANTES_NET[MUT] && !MUTANTES_LOBBY[MUT]) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }
function muta(fonte, troca) {
  if (!troca) return fonte;
  const mutado = fonte.replace(...troca);
  if (mutado === fonte) { console.error('mutante: trecho não encontrado'); process.exit(2); }
  return mutado;
}
const js = (nome) => new URL(`../../public/js/${nome}`, import.meta.url);
let netUrl = js('net.js'), copia = null;
if (MUTANTES_NET[MUT]) {
  copia = js(`.net-reconexao-${process.pid}.js`);
  writeFileSync(copia, muta(readFileSync(netUrl, 'utf8'), MUTANTES_NET[MUT]));
  netUrl = copia;
}
const { insistirNaReconexao } = await import(netUrl.href).finally(() => { if (copia) rmSync(fileURLToPath(copia), { force: true }); });

const falhas = [];
const cobra = (ok, msg) => { console.log(`${ok ? '  ok  ' : '  FALHA'} ${msg}`); if (!ok) falhas.push(msg); };
cobra(typeof insistirNaReconexao === 'function', 'net.js exporta o laço de reconexão');

/* Mundo de mentira: o relógio só anda em `espera` e enquanto uma entrada está aberta. O clique que cai
   durante uma entrada é recusado pela trava do mpEntrar, cobrada no fim. */
async function cena({ servidorVoltaEm = Infinity, cliqueEm = Infinity, demora = 1500, foraEm = Infinity, estoura = false }) {
  let t = 0, naSala = 0, abertas = 0, pico = 0, painel = true, clicou = false;
  const autos = [], fila = [];
  const ate = async (alvo) => {
    for (;;) {
      if (!clicou && cliqueEm <= Math.min(alvo, fila[0]?.em ?? Infinity)) { t = Math.max(t, cliqueEm); clicou = true; if (!abertas && !naSala) abre(); continue; }
      if (fila.length && fila[0].em <= alvo) { const f = fila.shift(); t = f.em; f.fim(); await null; await null; continue; }
      break;
    }
    t = Math.max(t, alvo); painel = t < foraEm;
  };
  const abre = () => new Promise((ok) => {
    abertas += 1; pico = Math.max(pico, abertas);
    fila.push({ em: t + demora, fim: () => { abertas -= 1; if (t >= servidorVoltaEm) naSala += 1; ok(); } });
    fila.sort((a, b) => a.em - b.em);
  });
  const fim = await insistirNaReconexao({
    agora: () => t, espera: (ms) => ate(t + Math.max(1, ms)), aviso: () => {},
    desistiu: () => !painel, naSala: () => naSala > 0, entrando: () => abertas > 0,
    entrar: async () => {
      autos.push(t);
      const p = abre(); await ate(t + demora); await p;
      if (estoura) throw new Error('nó fora do ar');
    },
  }).catch((e) => `estourou: ${e.message}`);
  const acabou = t;
  await ate(t + demora);
  return { fim, t: acabou, naSala, pico, autos };
}

if (!falhas.length) {
  const volta = await cena({ servidorVoltaEm: 5000 });
  cobra(volta.fim === 'na-sala' && volta.naSala === 1 && volta.pico === 1, `servidor de volta em 5 s: uma entrada, sozinho (${volta.fim}, ${volta.autos.length} tentativas, t=${volta.t} ms)`);
  cobra(volta.autos[0] === 600, `a primeira tentativa sai em 600 ms (${volta.autos[0]})`);

  let pior = { pico: 0, naSala: 0 }, casos = 0;
  for (let cliqueEm = 0; cliqueEm <= 12_000; cliqueEm += 50) for (const demora of [300, 1500, 4000]) {
    const r = await cena({ servidorVoltaEm: 0, cliqueEm, demora }); casos += 1;
    if (r.pico > pior.pico || r.naSala > pior.naSala) pior = { ...r, cliqueEm, demora };
  }
  cobra(pior.pico === 1 && pior.naSala === 1, `clique em ENTRAR em ${casos} momentos: nunca duas conexões (pico ${pior.pico}, entradas ${pior.naSala}${pior.pico > 1 || pior.naSala > 1 ? `, clique em ${pior.cliqueEm} ms com ${pior.demora} ms de demora` : ''})`);

  const caiu = await cena({ estoura: true });
  cobra(caiu.fim === 'prazo' && caiu.t >= 45_000 && caiu.t <= 46_500 && caiu.autos.length > 5, `servidor fora do ar: insiste e desiste no prazo do slot (${caiu.fim}, ${caiu.autos.length} tentativas, t=${caiu.t} ms)`);
  const tarde = await cena({ cliqueEm: 44_900, demora: 1500 });
  cobra(tarde.fim === 'entrando', `prazo vence com o jogador entrando: nada de aviso de queda por cima (${tarde.fim})`);
  const saiu = await cena({ foraEm: 9000 });
  cobra(saiu.fim === 'desistiu' && saiu.t <= 11_100, `jogador saiu do painel em 9 s: para (${saiu.fim}, t=${saiu.t} ms)`);
}

const lobby = muta(readFileSync(js('lobby-online.js'), 'utf8'), MUTANTES_LOBBY[MUT]);
const laco = lobby.slice(lobby.indexOf('async function mpTentarReconectar('), lobby.indexOf('/* Barra do espectador'));
cobra(/insistirNaReconexao\(\{/.test(laco) && /entrando: \(\) => mpConectando/.test(laco) && /naSala: \(\) => !!mpSessao/.test(laco), 'o lobby entrega ao laço a trava e a sessão de verdade');
cobra(!/mpConectando\s*=/.test(laco), 'a volta automática não solta a trava de quem está entrando');
cobra(/async function mpEntrar\([^\n]*\n[^\n]*\n\s*if \(mpConectando\) return;/.test(lobby), 'mpEntrar recusa a segunda entrada enquanto a primeira corre');

console.log(falhas.length ? `\nVERMELHO: ${falhas.length} falha(s)` : '\nVERDE');
process.exit(falhas.length ? 1 : 0);
