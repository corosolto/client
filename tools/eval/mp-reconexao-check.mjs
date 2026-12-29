/* MP-RECONEXAO-CHECK: a volta automática depois da queda cede a quem já está entrando.

   Se o jogador clica em ENTRAR enquanto a tentativa automática dispara, abrem-se duas conexões e ele
   passa a assistir ao próprio corpo. A régua roda o laço real (net.js) com relógio falso e conta
   quantas entradas correm ao mesmo tempo.
   Uso: node tools/eval/mp-reconexao-check.mjs [--mutante=atropela|ignora-sala|sem-prazo|culpa-quem-entra|insiste-fora|desiste-cedo|solta-a-trava|sessao-errada|olha-a-propriedade|queda-por-cima] */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
const MUTANTES_NET = {
  atropela: ['if (entrando()) continue;', '', 'R3-laço'],
  'ignora-sala': ["if (naSala()) return 'na-sala';\n    if (agora()", 'if (agora()', 'R3-laço'],
  'sem-prazo': ['if (agora() - inicio >= prazo)', 'if (agora() - inicio >= prazo * 2)', 'R4'],
  'culpa-quem-entra': ["return entrando() ? 'entrando' : 'prazo';", "return 'prazo';", 'R5'],
  'insiste-fora': ["if (desistiu()) return 'desistiu';", '', 'R7-laço'],
  'desiste-cedo': ['try { await entrar(); } catch { /* tenta de novo até o prazo */ }', 'await entrar();', 'R4'],
};
const MUTANTES_LOBBY = {
  'solta-a-trava': ['entrando: () => mpConectando,\n    entrar: () => {', 'entrando: () => false,\n    entrar: () => { mpConectando = false;', 'R3-lobby'],
  'sessao-errada': ['naSala: () => !!mpSessao', 'naSala: () => false', 'R3-lobby'],
  'olha-a-propriedade': ["getElementById('mp-panel').classList.contains('hidden'),", "getElementById('mp-panel').hidden,", 'R7-lobby'],
  'queda-por-cima': ["if (fim !== 'prazo') return;", '', 'R6'],
};
const MUTANTES = { ...MUTANTES_NET, ...MUTANTES_LOBBY };
if (MUT && !Object.hasOwn(MUTANTES, MUT)) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }
if (process.argv.includes('--mutantes')) {
  let falhou = false;
  const arquivo = fileURLToPath(import.meta.url);
  for (const [nome, [, , regra]] of [['', []], ...Object.entries(MUTANTES)]) {
    const args = nome ? [`--mutante=${nome}`] : [];
    const { status, signal, stdout, stderr, error } = spawnSync(process.execPath, [arquivo, ...args], { encoding: 'utf8', timeout: 30_000 });
    const linhas = (stdout ?? '').trimEnd().split('\n');
    const terminou = nome
      ? status === 1 && /^VERMELHO: [1-9]\d* falha\(s\)$/.test(linhas.at(-1))
        && linhas.some((linha) => linha.startsWith(`  FALHA ${regra} · `))
      : status === 0 && linhas.at(-1) === 'VERDE';
    if (!error && terminou) {
      console.log(nome ? `  morto ${nome} (${regra})` : stdout.trimEnd());
      continue;
    }
    falhou = true;
    console.error(`${nome || 'baseline'}: esperava ${nome ? `falha em ${regra}` : 'VERDE'}; saída ${error?.message ?? signal ?? status}`);
    if (stdout) console.log(stdout.trimEnd());
    if (stderr) console.error(stderr.trimEnd());
  }
  process.exit(falhou ? 1 : 0);
}
function muta(fonte, troca) {
  if (!troca) return fonte;
  const mutado = fonte.replace(troca[0], troca[1]);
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
const cobra = (regra, ok, msg) => { console.log(`${ok ? '  ok  ' : '  FALHA'} ${regra} · ${msg}`); if (!ok) falhas.push(regra); };
cobra('R0', typeof insistirNaReconexao === 'function', 'net.js exporta o laço de reconexão');

/* O mpTentarReconectar de verdade, com a trava e a sessão dele. Do mpEntrar só entra o contrato: recusa
   a segunda entrada enquanto a primeira corre (cobrado no fim) e solta a trava quando ela acaba. */
const lobby = muta(readFileSync(js('lobby-online.js'), 'utf8'), MUTANTES_LOBBY[MUT]);
const laco = lobby.slice(lobby.indexOf('async function mpTentarReconectar('), lobby.indexOf('/* Barra do espectador'));
const ligaLobby = new Function('insistirNaReconexao', 'conecta', 'document', 'queda', `
  let mpConectando = false, mpSessao = null, mpReconectando = false, mpNoAtual = null;
  const mpEstado = () => {}, host = { medicao: { partidaFechada() {}, partidaAbandonada() {} } }, mpErro = () => {};
  const abrirMultiplayer = async () => { queda(); };
  async function mpEntrar(sala) {
    if (mpConectando) return;
    mpConectando = true;
    const entrou = await conecta(sala === 'auto').finally(() => { mpConectando = false; });
    if (entrou) mpSessao = {};
  }
  ${laco}
  return { volta: () => mpTentarReconectar('auto', {}, 'E'), clica: () => { if (!mpSessao) mpEntrar('clique'); } };`);

/* Mundo de mentira: o relógio só anda em `espera` e enquanto uma entrada está aberta. */
async function cena({ peloLobby = false, servidorVoltaEm = Infinity, cliqueEm = Infinity, demora = 1500, foraEm = Infinity, estoura = false }) {
  let t = 0, naSala = 0, abertas = 0, pico = 0, painel = true, clicou = false;
  const autos = [], fila = [];
  const ate = async (alvo) => {
    for (;;) {
      if (!clicou && cliqueEm <= Math.min(alvo, fila[0]?.em ?? Infinity)) { t = Math.max(t, cliqueEm); clicou = true; clica(); continue; }
      if (fila.length && fila[0].em <= alvo) { const f = fila.shift(); t = f.em; f.fim(); for (let i = 0; i < 8; i += 1) await null; continue; }
      break;
    }
    t = Math.max(t, alvo); painel = t < foraEm;
  };
  const abre = () => new Promise((ok) => {
    abertas += 1; pico = Math.max(pico, abertas);
    fila.push({ em: t + demora, fim: () => { abertas -= 1; if (t >= servidorVoltaEm) naSala += 1; ok(); } });
    fila.sort((a, b) => a.em - b.em);
  });
  const conecta = async (auto) => {
    if (!auto) { await abre(); return t >= servidorVoltaEm; }
    autos.push(t);
    const p = abre(); await ate(t + demora); await p;
    if (estoura) throw new Error('nó fora do ar');
    return t >= servidorVoltaEm;
  };
  const relogio = { agora: () => t, espera: (ms) => ate(t + Math.max(1, ms)) };
  let quedas = 0, fim;
  let clica = () => { if (!abertas && !naSala) conecta(false); };
  if (peloLobby) {
    const l = ligaLobby(async (o) => { fim = await insistirNaReconexao({ ...o, ...relogio }); return fim; }, conecta,
      { getElementById: () => ({ hidden: false, classList: { contains: (c) => c === 'hidden' && !painel } }) }, () => { quedas += 1; });
    clica = l.clica;
    await l.volta();
  } else {
    fim = await insistirNaReconexao({
      ...relogio, aviso: () => {}, desistiu: () => !painel, naSala: () => naSala > 0, entrando: () => abertas > 0, entrar: () => conecta(true),
    }).catch((e) => `estourou: ${e.message}`);
  }
  const acabou = t;
  await ate(t + demora);
  return { fim, t: acabou, naSala, pico, autos, quedas };
}

if (!falhas.length) {
  const volta = await cena({ servidorVoltaEm: 5000 });
  cobra('R1', volta.fim === 'na-sala' && volta.naSala === 1 && volta.pico === 1, `servidor de volta em 5 s: uma entrada, sozinho (${volta.fim}, ${volta.autos.length} tentativas, t=${volta.t} ms)`);
  cobra('R2', volta.autos[0] === 600, `a primeira tentativa sai em 600 ms (${volta.autos[0]})`);

  for (const peloLobby of [false, true]) {
    let pior = { pico: 0, naSala: 0 }, casos = 0;
    for (let cliqueEm = 0; cliqueEm <= 12_000; cliqueEm += 50) for (const demora of [300, 1500, 4000]) {
      const r = await cena({ peloLobby, servidorVoltaEm: 0, cliqueEm, demora }); casos += 1;
      if (r.pico > pior.pico || r.naSala > pior.naSala) pior = { ...r, cliqueEm, demora };
    }
    cobra(peloLobby ? 'R3-lobby' : 'R3-laço', pior.pico === 1 && pior.naSala === 1, `${peloLobby ? 'laço ligado ao lobby' : 'laço sozinho'}, clique em ENTRAR em ${casos} momentos: nunca duas conexões (pico ${pior.pico}, entradas ${pior.naSala}${pior.pico > 1 || pior.naSala > 1 ? `, clique em ${pior.cliqueEm} ms com ${pior.demora} ms de demora` : ''})`);
  }

  const caiu = await cena({ estoura: true });
  cobra('R4', caiu.fim === 'prazo' && caiu.t >= 45_000 && caiu.t <= 46_500 && caiu.autos.length > 5, `servidor fora do ar: insiste e desiste no prazo do slot (${caiu.fim}, ${caiu.autos.length} tentativas, t=${caiu.t} ms)`);
  const tarde = await cena({ cliqueEm: 44_900, demora: 1500 });
  cobra('R5', tarde.fim === 'entrando', `prazo vence com o jogador entrando: nada de aviso de queda por cima (${tarde.fim})`);
  const [semNo, entrando] = [await cena({ peloLobby: true }), await cena({ peloLobby: true, cliqueEm: 44_900 })];
  cobra('R6', semNo.quedas === 1 && entrando.quedas === 0, `o lobby avisa a queda quando o prazo vence (${semNo.quedas}) e não por cima de quem está entrando (${entrando.quedas})`);
  // a tela esconde o painel pela classe `hidden`; a propriedade fica falsa para sempre
  for (const peloLobby of [false, true]) {
    const saiu = await cena({ peloLobby, foraEm: 9000 });
    cobra(peloLobby ? 'R7-lobby' : 'R7-laço', saiu.fim === 'desistiu' && saiu.t <= 11_100 && saiu.quedas === 0, `${peloLobby ? 'laço ligado ao lobby' : 'laço sozinho'}, jogador saiu do painel em 9 s: para e não reabre o multiplayer (${saiu.fim}, t=${saiu.t} ms, reaberturas ${saiu.quedas})`);
  }
}

cobra('R8', /async function mpEntrar\([^\n]*\n[^\n]*\n\s*if \(mpConectando\) return;/.test(lobby), 'mpEntrar recusa a segunda entrada enquanto a primeira corre');

console.log(falhas.length ? `\nVERMELHO: ${falhas.length} falha(s)` : '\nVERDE');
process.exit(falhas.length ? 1 : 0);
