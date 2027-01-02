/* ============================================================================
   workflow-timeout-check.mjs — JOB SEM TETO DE TEMPO PRENDE RUNNER POR 6 HORAS
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O default do GitHub Actions é `timeout-minutes: 360`. Medido em 12/08/2026:
   dos 14 workflows do repositório, **12 não declaravam timeout em job nenhum**.
   Um `astro dev` que não sobe, um `gh` que espera prompt ou uma rede que trava
   seguram um runner por SEIS HORAS - e o repositório roda bot de issue, bot de
   PR, prod-watch a cada 15 min e preview de fork no mesmo pool.

   Não é hipótese: nesta mesma data um `actions/checkout` falhou por certificado
   e o job só terminou porque o checkout tem retry próprio. Sem teto, o passo
   seguinte teria ficado pendurado.

   O QUE ELA MEDE: todo job de todo workflow declara `timeout-minutes`, e o valor
   fica dentro de um teto sensato (nenhum job deste repositório precisa de mais
   de 30 min; o mais lento, o smoke, roda em ~6).

   Nos workflows que todo PR dispara, o checkout tem teto próprio: em 28/12/2026 um `git fetch`
   preso segurou a vaga pelos 30 min do job. Em 288 checkouts: mediana 32 s, pior 121 s.
   Com histórico inteiro o teto é 10: ele já passou de 5 min em runner lento (#1130).

   WT5: dentro do teto cabem duas tentativas lentas e uma normal. O git corta abaixo de LIMIT por TIME segundos e o
   actions/checkout repete; com 1.000 B/s, 17 checkouts ficaram presos assim mesmo (27 a 29/12/2026). O pacote tem 1,1 GB.

   WT6: com `filter: blob:none` e a árvore inteira, os arquivos descem no `git checkout`, que ninguém repete. Ali o job fica
   em 1.000 B/s, ou traz só o que lê com `sparse-checkout`: 34 de 3.017 checkouts bons desses passaram de 64 s, e o corte de 1 MB/s derrubou um `dco` (#1944).

   Mutantes: corte-sem-repeticao (WT6), job-frouxo, passo-frouxo, lentidao-aceita e corte-tardio (WT5), checkout-sem-teto e checkout-folgado (WT4), sem-timeout (apaga um), timeout-absurdo (põe 300) e isencao-estourada
   (passa um job isento do teto medido dele).

   Uso: node tools/eval/workflow-timeout-check.mjs
        [--mutante=corte-sem-repeticao|job-frouxo|passo-frouxo|lentidao-aceita|corte-tardio|checkout-sem-teto|checkout-folgado|sem-timeout|timeout-absurdo|isencao-estourada|soundscape-timeout]
   ============================================================================ */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1] || '';
const mutante = arg('mutante');
if (mutante && !['corte-sem-repeticao', 'job-frouxo', 'passo-frouxo', 'lentidao-aceita', 'corte-tardio', 'checkout-sem-teto', 'checkout-folgado', 'sem-timeout', 'timeout-absurdo', 'isencao-estourada', 'soundscape-timeout'].includes(mutante)) {
  throw new Error(`mutante desconhecido: ${mutante}`);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = path.join(ROOT, '.github/workflows');
const TETO_MAX = 30;
/* Isenções NOMINAIS, com pior caso medido (histórico no git).
   mapas-e-site segue isento. reguas-e-site (hoje shards -a/-b, ~5 min cada) deixou de ter isenção ao dividir o job único de 30m16s. */
const TETO_ISENTO = { 'portao-browser.yml:portao': 45, 'ui-regression.yml:classify': 35, 'smoke-web.yml:chat-desktop': 40, 'ci.yml:mapas-e-site': 35 };
/* O soundscape foi isolado justamente para ter fila curta: 10 min é contrato, não teto genérico. */
const TETO_EXATO = { 'ci.yml:soundscape': 10 };

const COM_TETO_NO_CHECKOUT = ['ci.yml', 'portao-browser.yml', 'smoke-cf.yml', 'smoke-web.yml', 'ui-regression.yml'];
const TETO_CHECKOUT = 5, TETO_CHECKOUT_COM_HISTORICO = 10;
/* Checkout normal: 99,9% de 15.671 levam até 123 s (15/12 a 29/12/2026). A pausa entre tentativas é do actions/checkout: 10 a 20 s. */
const CHECKOUT_NORMAL_S = 123, PAUSA_S = 20, LENTO_DEMAIS = 1_000_000, SO_SILENCIO = 1000;

/* Parser de indentação, não de YAML: a régua roda no `check:deploy`, que é node
   puro e sem dependência. `jobs:` na coluna 0, nome do job com 2 espaços, chaves
   do job com 4 - que é o formato de todos os workflows daqui. */
function jobs(fonte) {
  const linhas = fonte.split('\n');
  const achados = [];
  let dentro = false;
  let atual = null;
  for (const linha of linhas) {
    if (/^jobs:\s*$/.test(linha)) { dentro = true; continue; }
    if (!dentro) continue;
    if (/^\S/.test(linha)) { dentro = false; continue; }
    const nome = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(linha);
    if (nome) { atual = { nome: nome[1], timeout: null }; achados.push(atual); continue; }
    const teto = /^ {4}timeout-minutes:\s*(\d+)/.exec(linha);
    if (teto && atual) atual.timeout = Number(teto[1]);
  }
  return achados;
}

/* O valor que o git recebe num passo: vale o env do passo, depois o do job, depois o do topo. */
const noEnv = (texto, recuo, nome) => new RegExp(`^ {${recuo}}env:\\n(?: {${recuo + 2}}.*\\n)*? {${recuo + 2}}${nome}: '?(\\d+)'?$`, 'm').exec(texto)?.[1];
function velocidade(arquivo, fonte) {
  const achados = new Set();
  const [topo, corpo = ''] = fonte.split(/^jobs:\s*$/m);
  for (const job of corpo.split(/^(?= {2}[\w-]+:\s*$)/m).slice(1)) {
    const nome = `${arquivo} · job \`${job.slice(2, job.indexOf(':'))}\``;
    const [cabeca, ...passos] = job.split(/^(?= {6}- )/m);
    for (const passo of passos.filter((p) => /uses: actions\/checkout@/.test(p))) {
      const [limite, tempo] = ['LIMIT', 'TIME'].map((n) => `GIT_HTTP_LOW_SPEED_${n}`).map((n) => Number(noEnv(passo, 8, n) ?? noEnv(cabeca, 4, n) ?? noEnv(topo, 0, n) ?? NaN));
      if (/^ {10}filter: blob:none$/m.test(passo) && !/^ {10}sparse-checkout:/m.test(passo)) {
        if (!(limite <= SO_SILENCIO)) achados.add(`WT6 ${nome} baixa os arquivos no git checkout, que ninguém repete, e corta em ${limite} B/s: ponha GIT_HTTP_LOW_SPEED_LIMIT: '${SO_SILENCIO}' no env do job`);
        continue;
      }
      if (!(limite >= LENTO_DEMAIS)) achados.add(`WT5 ${nome} aceita ${limite} B/s num checkout que repete, e o lento prende o job: use GIT_HTTP_LOW_SPEED_LIMIT de ${LENTO_DEMAIS} ou mais`);
      const pior = 2 * (tempo + PAUSA_S) + CHECKOUT_NORMAL_S;
      if (!(pior <= TETO_CHECKOUT * 60)) achados.add(`WT5 ${nome}: duas tentativas lentas e uma normal levam ${pior} s e o teto é ${TETO_CHECKOUT * 60}; reduza GIT_HTTP_LOW_SPEED_TIME`);
    }
  }
  return achados;
}

const falhas = [];
for (const arquivo of readdirSync(DIR).filter((f) => f.endsWith('.yml')).sort()) {
  let fonte = readFileSync(path.join(DIR, arquivo), 'utf8');
  if (mutante === 'sem-timeout' && arquivo === 'ci.yml') fonte = fonte.replace(/^ {4}timeout-minutes:.*$/m, '');
  if (mutante === 'timeout-absurdo' && arquivo === 'ci.yml') fonte = fonte.replace(/^ {4}timeout-minutes:.*$/m, '    timeout-minutes: 300');
  if (mutante === 'isencao-estourada' && arquivo === 'portao-browser.yml') fonte = fonte.replace(/^ {4}timeout-minutes:.*$/m, '    timeout-minutes: 60');
  if (mutante === 'soundscape-timeout' && arquivo === 'ci.yml') fonte = fonte.replace(/( {2}soundscape:\n[\s\S]*? {4}timeout-minutes: )10/, (_m, prefixo) => `${prefixo}11`);
  if (mutante === 'checkout-sem-teto' && arquivo === 'portao-browser.yml') fonte = fonte.replace(/^ {8}timeout-minutes: 5\n/m, '');
  if (mutante === 'checkout-folgado' && arquivo === 'ci.yml') fonte = fonte.replace(/^ {8}timeout-minutes: 5$/m, '        timeout-minutes: 10');
  if (mutante === 'lentidao-aceita' && arquivo === 'smoke-web.yml') fonte = fonte.replace("LOW_SPEED_LIMIT: '1000000'", "LOW_SPEED_LIMIT: '1000'");
  if (mutante === 'corte-tardio' && arquivo === 'ci.yml') fonte = fonte.replace("LOW_SPEED_TIME: '60'", "LOW_SPEED_TIME: '120'");
  if (mutante === 'job-frouxo' && arquivo === 'ci.yml') fonte = fonte.replace(/^( {2}soundscape:\n)/m, "$1    env:\n      GIT_HTTP_LOW_SPEED_LIMIT: '1000'\n");
  if (mutante === 'passo-frouxo' && arquivo === 'ci.yml') fonte = fonte.replace(/^( {2}soundscape:\n[\s\S]*?uses: actions\/checkout@.*\n)/m, "$1        env:\n          GIT_HTTP_LOW_SPEED_LIMIT: '1000'\n");
  if (mutante === 'corte-sem-repeticao' && arquivo === 'ci.yml') fonte = fonte.replace(/^ {10}sparse-checkout: scripts\/ci\n/m, '');
  if (/^ {2}GIT_HTTP_LOW_SPEED_LIMIT:/m.test(fonte) || COM_TETO_NO_CHECKOUT.includes(arquivo)) falhas.push(...velocidade(arquivo, fonte));
  if (COM_TETO_NO_CHECKOUT.includes(arquivo)) {
    const passos = fonte.split(/^(?= {6}- )/m).filter((passo) => /uses: actions\/checkout@/.test(passo));
    if (!passos.length) falhas.push(`WT4 ${arquivo}: nenhum checkout encontrado`);
    const soltos = passos.filter((passo) => !(Number(/^ {8}timeout-minutes: (\d+)$/m.exec(passo)?.[1] ?? Infinity) <= (/^ {10}fetch-depth: 0$/m.test(passo) ? TETO_CHECKOUT_COM_HISTORICO : TETO_CHECKOUT))).length;
    if (soltos) falhas.push(`WT4 ${arquivo}: ${soltos} de ${passos.length} checkouts sem teto próprio de até ${TETO_CHECKOUT} min (${TETO_CHECKOUT_COM_HISTORICO} com histórico)`);
  }
  const lista = jobs(fonte);
  if (!lista.length) falhas.push(`WT0 ${arquivo}: nenhum job encontrado — o parser não entendeu o arquivo`);
  for (const job of lista) {
    if (job.timeout === null) falhas.push(`WT1 ${arquivo} · job \`${job.nome}\` sem timeout-minutes (default do GitHub: 360)`);
    else if (job.timeout > (TETO_ISENTO[`${arquivo}:${job.nome}`] ?? TETO_MAX)) falhas.push(`WT2 ${arquivo} · job \`${job.nome}\` com timeout de ${job.timeout} min (teto ${TETO_ISENTO[`${arquivo}:${job.nome}`] ?? TETO_MAX})`);
    const exato = TETO_EXATO[`${arquivo}:${job.nome}`];
    if (exato !== undefined && job.timeout !== exato) falhas.push(`WT3 ${arquivo} · job \`${job.nome}\` precisa manter timeout de ${exato} min (declarado: ${job.timeout ?? 'ausente'})`);
  }
}

for (const f of falhas) console.error(`  \x1b[31m✗\x1b[0m ${f}`);
if (falhas.length) {
  console.error(`\x1b[31mWORKFLOW-TIMEOUT ${falhas.length} VERMELHA(S)\x1b[0m${mutante ? ` (mutante=${mutante})` : ''}`);
  process.exitCode = 1;
} else {
  console.log('\x1b[32mWORKFLOW-TIMEOUT verde: todo job tem teto de tempo\x1b[0m');
}
