#!/usr/bin/env node
/* chromium-deps-check.mjs — O CHROMIUM DO CI NÃO DEPENDE DO ESPELHO DO APT NO CAMINHO COMUM

   Em 1.376 execuções (26 a 28/12/2026) o "Setup Playwright Chromium" levou 21 s na mediana e 524 s no pior caso; 30% das
   rodadas tiveram um job acima de 90 s. Os piores são da região westcentralus, onde o espelho entrega 50 kB/s. Um deles matou
   o portao-render no teto de 30 min. Aqui o script roda de verdade, com apt, dpkg, sudo, timeout e npx de mentira.
     CD1 cache completo: nenhum apt-get
     CD2 sem cache: baixa com corte e deixa na pasta os pacotes da lista do Playwright, e só eles
     CD3 cache que não cobre a lista (pacote ausente, corrompido ou velho): a pasta volta do espelho inteira, nunca só com o que faltou
     CD4 espelho lento: corta e tenta sem o primeiro da lista
     CD5 todos lentos: a última tentativa tem até 10 min, somando update e install, e termina; se nem assim, reprova
     CD6 fonte que não instalou reprova: régua que fotografa texto não roda com outra letra
     CD7 action: a chave muda com a imagem do runner e com o Playwright, a pasta é a mesma nos três passos, nada usa --with-deps
     CD8 o push no staging aquece o cache dos PRs, com teto no checkout, e mudar a action ou o script acorda o portão e o smoke
     CD9 cache que instalaria pela metade: decide antes de chamar o dpkg, porque um pacote sem a dependência trava todo apt-get seguinte
     CD10 o erro só culpa o espelho quando o prazo estourou

   uso: node tools/eval/chromium-deps-check.mjs [--mutantes | --mutante=<nome>] */
import { execFile, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { parse } from 'yaml';
import { GATILHOS, casa } from '../../scripts/ci/gatilho.mjs';

const SCRIPT = 'scripts/ci/instala-deps-chromium.sh', ACTION = '.github/actions/setup-browser/action.yml', STAGING = '.github/workflows/staging.yml';
const MUTANTES = {
  'cache-ignorado': ['CD1', SCRIPT, 'if compgen -G "$guarda/*.deb" > /dev/null; then', 'if false; then'],
  'sem-corte': ['CD2', SCRIPT, '\nbaixa 20 || {', '\nbaixa 600 || {'],
  'pasta-vazia': ['CD2', SCRIPT, '--download-only --no-install-recommends -o Dir::Cache::archives="$guarda"', '--download-only --no-install-recommends'],
  'versao-velha-serve': ['CD3', SCRIPT, 'ge "${versao:-?}"', 'ge 0'],
  'corrompido-passa': ['CD3', SCRIPT, 'dpkg-deb --fsys-tarfile "$deb"', 'true "$deb"'],
  'guarda-so-o-que-faltou': ['CD3', SCRIPT, '  if cobre; then\n', '  sudo dpkg -i "$guarda"/*.deb\n  if confere; then\n'],
  'velho-fica': ['CD3', SCRIPT, 'rm -f "$guarda"/*.deb', ':'],
  'mesmo-espelho': ['CD4', SCRIPT, "'/azure\\.archive/d'", "'/nenhum/d'"],
  'corta-sempre': ['CD5', SCRIPT, '|| baixa 600', '|| baixa 20'],
  'teto-folgado': ['CD5', SCRIPT, '|| baixa 600', '|| baixa 6000'],
  'prazo-por-metade': ['CD5', SCRIPT, 'timeout $((fim > SECONDS ? fim - SECONDS : 1))', 'timeout "$1"'],
  'fonte-faltando': ['CD6', SCRIPT, 'confere || {', 'true || {'],
  'instala-antes': ['CD9', SCRIPT, '  if cobre; then\n', '  if true; then\n'],
  'sem-ensaio': ['CD9', SCRIPT, '  apt-get -s -y install --no-remove', '  true'],
  'ensaio-com-as-listas': ['CD9', SCRIPT, '-o Dir::State::lists="$(mktemp -d)" ', ''],
  'culpa-o-espelho': ['CD10', SCRIPT, 'if [ "$1" = 124 ]; then', 'if true; then'],
  'chave-sem-imagem': ['CD7', ACTION, 'echo "versao=$ImageVersion"', 'echo "versao=1"'],
  'with-deps-volta': ['CD7', ACTION, 'playwright install chromium', 'playwright install --with-deps chromium'],
  'guarda-outra-pasta': ['CD7', ACTION, 'instala-deps-chromium.sh "$RUNNER_TEMP/chromium-deps"', 'instala-deps-chromium.sh "$RUNNER_TEMP/deps"'],
  'staging-sem-cache': ['CD8', STAGING, 'uses: ./.github/actions/setup-browser', 'run: npx playwright install chromium'],
  'checkout-sem-teto': ['CD8', STAGING, '        timeout-minutes: 5\n', ''],
  'gatilho-dorme': ['CD8'],
};

// O .deb de mentira guarda a versão: a imagem pede a $PEDE, o espelho entrega a 2, a 3 exige do sistema algo que só o espelho tem, e "podre" não abre.
// O fonts-b depende da lib-c. O dpkg instala pela metade, como o de verdade, e a metade trava o apt.
const LISTA = ['fonts-a', 'fonts-b', 'lib-c'];
const FALTAM = `faltam() { for p in ${LISTA.join(' ')}; do v="$(cat "$E/inst/$p" 2>/dev/null)"; [ "\${v:-0}" -ge "$PEDE" ] || echo "$p"; done; }`;
const FALSOS = {
  sudo: 'exec "$@"',
  npx: `${FALTAM}
[ -f "$E/travado" ] && { echo "E: Unmet dependencies"; exit 1; }; f="$(faltam)"; [ -z "$f" ] && { echo "All system dependencies are installed."; exit 0; }
echo "Missing system dependencies:"; echo "$f" | sed 's/^/  /'; exit 1`,
  timeout: `echo "corte $1" >> "$E/log"; case "$LENTO" in azure) grep -q azure "$ESPELHOS" && exit 124;; tudo) [ "$1" -le 20 ] && exit 124;; morto) exit 124;; esac
shift; exec "$@"`,
  'apt-get': `${FALTAM}
[ -f "$E/travado" ] && { echo "E: Unmet dependencies" >&2; exit 100; }
if [ "$1" = -s ]; then case "$*" in *.deb*) ;; *) for p in $(faltam); do echo "Inst $p [0] ($PEDE Ubuntu:26.04/resolute [amd64])"; done; exit 0;; esac
  case "$*" in *Dir::State::lists=*) for a in "$@"; do case "$a" in *.deb) grep -q 3 "$a" && exit 100;; esac; done;; esac; exit 0; fi
echo "apt-get $1" >> "$E/log"; [ "$1" = update ] && { [ "$LENTO" = arrasta ] && sleep 1.2; [ "$LENTO" = recusa ] && exit 100; exit 0; }
pasta="$E/sistema"; baixa=1; for a in "$@"; do case "$a" in Dir::Cache::archives=*) pasta="\${a#*=}";; --no-download) baixa=;; esac; done
for a in "$@"; do case " ${LISTA.join(' ')} " in *" $a "*) if [ -n "$baixa" ]; then mkdir -p "$pasta/partial"; touch "$pasta/lock"; echo 2 > "$pasta/\${a}_2_amd64.deb"; elif [ -z "$QUEBRA" ]; then echo 2 > "$E/inst/$a"; fi;; esac; done; exit 0`,
  dpkg: `[ "$1" = --compare-versions ] && { [ "\${2:-0}" -ge "$4" ] 2>/dev/null; exit; }
echo dpkg >> "$E/log"; for a in "$@"; do case "$a" in *.deb) grep -q podre "$a" && continue; n="\${a##*/}"; cat "$a" > "$E/inst/\${n%%_*}"; grep -q 3 "$a" && touch "$E/travado";; esac; done
[ -f "$E/inst/fonts-b" ] && [ ! -f "$E/inst/lib-c" ] && touch "$E/travado"; exit 0`,
  'dpkg-deb': `case "$1" in -f) cut -d' ' -f1 "$2" 2>/dev/null;; *) ! grep -q podre "$2";; esac`,
};

const BIN = mkdtempSync(path.join(tmpdir(), 'chromium-bin-'));
for (const [nome, corpo] of Object.entries(FALSOS)) { writeFileSync(path.join(BIN, nome), `#!/bin/bash\n${corpo}\n`); chmodSync(path.join(BIN, nome), 0o755); }
process.on('exit', () => rmSync(BIN, { recursive: true, force: true }));

function roda(script, { cache = {}, pede = 1, lento = '', quebra = '' } = {}) {
  const E = mkdtempSync(path.join(tmpdir(), 'chromium-deps-')), guarda = path.join(E, 'guarda');
  mkdirSync(guarda); mkdirSync(path.join(E, 'inst'));
  for (const [p, v] of Object.entries(cache)) writeFileSync(path.join(guarda, `${p}_1_amd64.deb`), `${v}\n`);
  const espelhos = path.join(E, 'espelhos');
  writeFileSync(espelhos, 'http://azure.archive.ubuntu.com/ubuntu/\tpriority:1\nhttp://archive.ubuntu.com/ubuntu/\tpriority:2\n');
  writeFileSync(path.join(E, 'log'), ''); writeFileSync(path.join(E, 's.sh'), script);
  const r = spawnSync('bash', [path.join(E, 's.sh'), guarda], { encoding: 'utf8', timeout: 20000,
    env: { ...process.env, PATH: `${BIN}:${process.env.PATH}`, E, PEDE: String(pede), LENTO: lento, QUEBRA: quebra, ESPELHOS: espelhos } });
  const saida = { rc: r.status, texto: r.stdout, log: readFileSync(path.join(E, 'log'), 'utf8').trim().split('\n').filter(Boolean), pasta: readdirSync(guarda).sort(),
    espelhos: readFileSync(espelhos, 'utf8') };
  rmSync(E, { recursive: true, force: true });
  return saida;
}

function chaves(passo, imagem, playwright) {
  const E = mkdtempSync(path.join(tmpdir(), 'chromium-chave-')), saida = path.join(E, 'saida');
  writeFileSync(path.join(E, 'package.json'), JSON.stringify({ devDependencies: { playwright } }));
  const r = spawnSync('bash', ['-e', '-c', passo.run], { cwd: E, encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: saida, ImageOS: 'ubuntu26', ImageVersion: imagem } });
  const o = existsSync(saida) ? Object.fromEntries(readFileSync(saida, 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2))) : {};
  rmSync(E, { recursive: true, force: true });
  return r.status === 0 ? o : {};
}

function mede(nome = '') {
  const [, alvo, de, para] = MUTANTES[nome] ?? [], falhas = [];
  const le = (arquivo) => {
    const t = readFileSync(arquivo, 'utf8');
    if (arquivo !== alvo) return t;
    if (t.split(de).length !== 2) throw new Error(`mutante ${nome} não aplicou`);
    return t.replace(de, () => para);
  };
  const cobra = (id, ok, msg) => { if (!ok) falhas.push(`${id} · ${msg}`); };
  const script = le(SCRIPT), debs = LISTA.map((p) => `${p}_2_amd64.deb`), CHEIO = { 'fonts-a': 1, 'fonts-b': 1, 'lib-c': 1 }, igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const cortes = (r) => r.log.filter((l) => l.startsWith('corte ')).map((l) => Number(l.slice(6)));

  const cheio = roda(script, { cache: CHEIO });
  cobra('CD1', cheio.rc === 0 && cheio.log.includes('dpkg') && !cheio.log.some((l) => l.startsWith('apt-get')), `cache completo foi ao espelho: ${cheio.log.join(', ')}`);
  const vazio = roda(script);
  cobra('CD2', vazio.rc === 0 && cortes(vazio).length === 2 && cortes(vazio).every((t) => t <= 20), `sem cache, o download saiu sem corte: ${vazio.log.join(', ')}`);
  cobra('CD2', igual(vazio.pasta, debs), `a pasta que vai para o cache ficou com ${vazio.pasta.join(', ') || 'nada'}`);
  for (const [id, caso, cache, pede] of [
    ['CD3', 'sem uma fonte', { 'fonts-b': 1, 'lib-c': 1 }], ['CD3', 'com um pacote corrompido', { ...CHEIO, 'fonts-a': '1 podre' }],
    ['CD3', 'mais velha que a lista', { ...CHEIO, 'fonts-a': 2, 'fonts-b': 2 }, 2], ['CD9', 'sem uma dependência', { 'fonts-a': 1, 'fonts-b': 1 }],
    ['CD9', 'de uma imagem mais nova', { ...CHEIO, 'lib-c': 3 }],
  ]) {
    const r = roda(script, { cache, pede });
    cobra(id, r.rc === 0 && igual(r.pasta, debs), `pasta ${caso}: saiu ${r.rc} e guardou ${r.pasta.join(', ') || 'nada'}`);
    cobra(id, !r.log.includes('dpkg'), `pasta ${caso}: o dpkg mexeu no sistema antes de a pasta ser recusada`);
  }
  const lento = roda(script, { lento: 'azure' });
  cobra('CD4', lento.rc === 0 && !lento.espelhos.includes('azure') && cortes(lento).length === 3, `espelho lento não foi trocado: ${lento.log.join(', ')}`);
  const todos = roda(script, { lento: 'tudo' }), maior = Math.max(...cortes(todos));
  cobra('CD5', todos.rc === 0 && igual(todos.pasta, debs), `com todos lentos saiu ${todos.rc}`);
  cobra('CD5', maior > 20 && maior <= 600, `o teto da última tentativa é ${maior} s`);
  const [update, install] = cortes(roda(script, { lento: 'arrasta' }));
  cobra('CD5', install < update, `o update gastou parte do prazo e o install recebeu ${install} s de ${update}`);
  const morto = roda(script, { lento: 'morto' });
  cobra('CD5', morto.rc !== 0 && cortes(morto).length === 3 && /::error::o espelho não entregou .* em 600 s/.test(morto.texto), `sem espelho nenhum saiu ${morto.rc}`);
  const recusa = roda(script, { lento: 'recusa' });
  cobra('CD10', recusa.rc !== 0 && /::error::o apt saiu com código 100/.test(recusa.texto) && !/espelho não entregou/.test(recusa.texto), `apt que falha sem estourar o prazo saiu ${recusa.rc}: ${recusa.texto.match(/::error::.*/)?.[0]}`);
  cobra('CD6', roda(script, { quebra: '1' }).rc !== 0, 'faltou fonte e o passo ficou verde');

  const passos = parse(le(ACTION)).runs.steps, onde = (f) => passos.findIndex(f);
  const chave = onde((p) => p.id === 'deps'), restaura = onde((p) => p.uses?.startsWith('actions/cache/restore@')), instala = onde((p) => p.run?.includes(SCRIPT)), salva = onde((p) => p.uses?.startsWith('actions/cache/save@'));
  cobra('CD7', chave >= 0 && chave < restaura && restaura < instala && instala < salva, 'ordem: chave, restaura, instala, guarda');
  if (chave >= 0 && restaura >= 0 && salva >= 0) {
    const resolve = (o) => passos[restaura].with.key.replace(/\$\{\{ steps\.deps\.outputs\.(\w+) \}\}/g, (_, k) => o[k] ?? '');
    const base = resolve(chaves(passos[chave], '1', '1.0.0'));
    cobra('CD7', base !== resolve(chaves(passos[chave], '2', '1.0.0')), 'a chave não muda com a imagem do runner');
    cobra('CD7', base !== resolve(chaves(passos[chave], '1', '2.0.0')), 'a chave não muda com o Playwright');
    const pasta = passos[restaura].with.path;
    cobra('CD7', passos[salva].with.path === pasta && passos[instala]?.run.includes(`"${pasta.replace('${{ runner.temp }}', '$RUNNER_TEMP')}"`), 'os passos usam pastas diferentes');
    cobra('CD7', passos[salva].if === `steps.${passos[restaura].id}.outputs.cache-hit != 'true'`, 'guarda mesmo com o cache certo, ou nunca guarda');
  }
  cobra('CD7', !passos.some((p) => p.run?.includes('--with-deps')), '--with-deps traz o espelho de volta');

  const staging = parse(le(STAGING)), aquece = Object.values(staging.jobs).find((j) => j.steps?.some((p) => p.uses === './.github/actions/setup-browser' && !p.if));
  cobra('CD8', staging.on.push?.branches?.includes('staging') && aquece && !aquece.if, 'nenhum job do push no staging passa pela action');
  cobra('CD8', aquece?.steps.every((p) => !p.uses?.startsWith('actions/checkout@') || p['timeout-minutes'] <= 5), 'o checkout do job que aquece o cache não tem teto de 5 min');
  for (const alvoDoGatilho of ['portao', 'smoke']) for (const arquivo of [ACTION, SCRIPT]) {
    const { padroes } = GATILHOS[alvoDoGatilho];
    cobra('CD8', nome === 'gatilho-dorme' ? padroes.filter((re) => !/setup-browser/.test(re.source)).some((re) => re.test(arquivo)) : casa(alvoDoGatilho, arquivo), `${arquivo} não acorda o ${alvoDoGatilho}`);
  }
  return falhas;
}

const pedido = process.argv.find((a) => a.startsWith('--mutante='))?.split('=')[1];
if (pedido && !MUTANTES[pedido]) { console.error(`mutante desconhecido: ${pedido}`); process.exit(2); }
if (pedido) {
  const falhas = mede(pedido), pegou = falhas.some((f) => f.startsWith(`${MUTANTES[pedido][0]} `));
  console.log(`${pegou ? '✓' : '✗'} ${pedido}: ${pegou ? `${MUTANTES[pedido][0]} reprovou` : `esperava ${MUTANTES[pedido][0]}, veio ${falhas.join(' | ') || 'verde'}`}`);
  process.exit(pegou ? 0 : 1);
}
if (process.argv.includes('--mutantes')) {
  const fila = Object.keys(MUTANTES), roda1 = promisify(execFile);
  let cegos = 0;
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let nome; (nome = fila.shift());) {
      const r = await roda1(process.execPath, [process.argv[1], `--mutante=${nome}`]).catch((e) => { cegos += 1; return e; });
      process.stdout.write(r.stdout || `✗ ${nome}: ${r.stderr}`);
    }
  }));
  process.exit(cegos ? 1 : 0);
}
const falhas = mede();
for (const f of falhas) console.error(`✗ ${f}`);
if (!falhas.length) console.log('✓ CHROMIUM-DEPS: o CI instala o Chromium do cache e só vai ao espelho quando falta pacote');
process.exit(falhas.length ? 1 : 0);
