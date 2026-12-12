import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { apiFalsa, BASE, CONTA, GH_TOKEN_FALSO, githubFalso, ID, ID2, REPO, TOKEN_FALSO, WRANGLER_FALSO } from './api-falsa.mjs';
import { ambienteIsolado } from './isolado.mjs';
import { passo, roda, WORKFLOW } from './passos.mjs';

const SHA = '0123456789abcdef0123456789abcdef01234567';
const REVISAO = 'https://github.com/corosolto/client/pull/1565';
const entradas = (extra) => ({
  PATH: process.env.PATH, SHA, REVISAO, SHA_APROVADO: SHA, REVISAO_APROVADA: REVISAO, TENTATIVA: '1', ...extra,
});

test('a primeira tentativa do commit aprovado passa nas entradas', async () => {
  const r = await roda(passo('Confere as entradas'), { cwd: process.cwd(), env: entradas() });
  assert.equal(r.codigo, 0, r.saida);
});

test('reexecução do run é recusada antes de qualquer outra conferência', async () => {
  for (const tentativa of ['2', '3', '']) {
    const r = await roda(passo('Confere as entradas'), { cwd: process.cwd(), env: entradas({ TENTATIVA: tentativa }) });
    assert.equal(r.codigo, 1, r.saida);
    assert.match(r.saida, /reexecução \(tentativa \d*\) recusada.*um novo envio precisa de um novo commit revisado/);
  }
});

test('sem os pins gravados, nada passa', async () => {
  const r = await roda(passo('Confere as entradas'), { cwd: process.cwd(), env: entradas({ SHA_APROVADO: '', REVISAO_APROVADA: '' }) });
  assert.equal(r.codigo, 1);
  assert.match(r.saida, /nenhum commit aprovado/);
  for (const vazio of ['SHA_APROVADO', 'REVISAO_APROVADA']) {
    const r2 = await roda(passo('Confere as entradas'), { cwd: process.cwd(), env: entradas({ [vazio]: '' }) });
    assert.equal(r2.codigo, 1, vazio);
    assert.match(r2.saida, /nenhum commit aprovado/, vazio);
  }
});

const AQUI = path.dirname(fileURLToPath(import.meta.url));

// Ferramentas (com o wrangler falso), checkout e comandos falsos de root; os passos reais rodam
// com o proxy apontado para a API falsa.
function fixtura(t, api) {
  const c = ambienteIsolado(t);
  const ferr = path.join(c.raiz, 'ferramentas');
  mkdirSync(path.join(ferr, 'tools/cf'), { recursive: true });
  cpSync(path.resolve(AQUI, '..'), path.join(ferr, 'tools/cf/versao-staging'), { recursive: true });
  mkdirSync(path.join(ferr, 'node_modules/wrangler/bin'), { recursive: true });
  writeFileSync(path.join(ferr, 'node_modules/wrangler/bin/wrangler.js'), WRANGLER_FALSO);
  mkdirSync(path.join(ferr, 'node_modules/.bin'));
  symlinkSync('../wrangler/bin/wrangler.js', path.join(ferr, 'node_modules/.bin/wrangler'));
  execFileSync('chmod', ['-R', 'go-w', ferr]);
  const checkout = path.join(c.raiz, 'checkout');
  mkdirSync(path.join(checkout, 'scripts'), { recursive: true });
  writeFileSync(path.join(checkout, 'wrangler.staging.toml'), 'name = "csb-staging"\n');
  const temp = path.join(c.raiz, 'temp');
  mkdirSync(temp);
  const env = {
    ...c.env, HOME: c.raiz, RUNNER_TEMP: temp, FERRAMENTAS: ferr, GITHUB_WORKSPACE: checkout,
    HASH_FERRAMENTAS: execFileSync('bash', [path.join(ferr, 'tools/cf/versao-staging/hash-ferramentas.sh'), ferr], { encoding: 'utf8' }).trim(),
    GITHUB_STEP_SUMMARY: path.join(temp, 'resumo'), GITHUB_OUTPUT: path.join(temp, 'saida'),
    PROXY_CF_TOKEN: TOKEN_FALSO, CLOUDFLARE_ACCOUNT_ID: CONTA, SHA, REVISAO,
  };
  const le = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '');
  const rodaPasso = async (nome, extra = {}) => {
    const script = passo(nome).replace(/--perfil=(upload|r2)/g, `--perfil=$1 --upstream=${api.url}`);
    assert.ok(script.split('--perfil=').slice(1).every((p) => /^(upload|r2) --upstream=http:\/\/127\.0\.0\.1:/.test(p)));
    const r = await roda(script, { cwd: checkout, env: { ...env, ...extra } });
    assert.ok(!JSON.stringify(r).includes(TOKEN_FALSO));
    return r;
  };
  return { ...c, ferr, checkout, env, rodaPasso, resumo: () => le(env.GITHUB_STEP_SUMMARY), saidas: () => le(env.GITHUB_OUTPUT) };
}

async function ensaioEnvio(t, api) {
  const f = fixtura(t, api);
  const cria = await f.rodaPasso('Prepara o usuário do envio');
  assert.equal(cria.codigo, 0, cria.saida);
  const r = await f.rodaPasso('upload');
  const resultado = { ...r, resumo: f.resumo(), saidas: f.saidas(), f };
  assert.ok(!resultado.resumo.includes(TOKEN_FALSO));
  return resultado;
}

test('pacotes privados: os scripts do commit rodam como leitor e o resultado volta ao checkout', async (t) => {
  const api = await apiFalsa();
  t.after(api.fecha);
  const f = fixtura(t, api);
  writeFileSync(path.join(f.checkout, 'scripts/fetch-audio.sh'), [
    'set -euo pipefail',
    '[ "$1" = --prefetch-r2 ] && [ -z "${PROXY_CF_TOKEN:-}" ] && [ -z "${GITHUB_WORKSPACE:-}" ]',
    'npx --no-install wrangler r2 object get "${AUDIO_PACK_URL#r2://}" --file /tmp/pack-$$ --remote',
    'mkdir -p public/audio && mv /tmp/pack-$$ public/audio/manifest.json',
  ].join('\n'));
  writeFileSync(path.join(f.checkout, 'scripts/fetch-viewmodels.sh'), [
    'set -euo pipefail',
    '[ "$VM_R2_BUCKET" = corosolto-private ] && [ "$VM_REQUIRED" = 1 ]',
    'mkdir -p public/private-assets/viewmodels',
    'npx --no-install wrangler r2 object get corosolto-private/viewmodels/a.glb --file public/private-assets/viewmodels/a.glb --remote',
  ].join('\n'));
  assert.equal((await f.rodaPasso('Prepara o usuário que lê os pacotes privados')).codigo, 0);
  const audio = await f.rodaPasso('Baixa pacote de áudio privado', { AUDIO_PACK_URL: 'r2://corosolto-private/audio/pack.zip', AUDIO_PACK_SHA256: 'ab' });
  assert.equal(audio.codigo, 0, audio.saida);
  const vm = await f.rodaPasso('Baixa viewmodels privados do R2', { VM_R2_BUCKET: 'corosolto-private', VM_REQUIRED: '1' });
  assert.equal(vm.codigo, 0, vm.saida);
  assert.ok(!existsSync(path.join(f.checkout, 'public')), 'nada escrito no checkout antes de traz');
  const traz = await f.rodaPasso('Traz os pacotes privados e encerra o leitor');
  assert.equal(traz.codigo, 0, traz.saida);
  assert.equal(readFileSync(path.join(f.checkout, 'public/audio/manifest.json'), 'utf8'), 'objeto audio/pack.zip');
  assert.equal(readFileSync(path.join(f.checkout, 'public/private-assets/viewmodels/a.glb'), 'utf8'), 'objeto viewmodels/a.glb');
  assert.match(readFileSync(path.join(f.raiz, 'sudo.log'), 'utf8'), /^usermod --lock --expiredate 1 .* leitor$/m);
  assert.deepEqual(api.estado.trafego, ['GET /r2/buckets/corosolto-private/objects/audio/pack.zip', 'GET /r2/buckets/corosolto-private/objects/viewmodels/a.glb']);
});

test('envio normal: o resumo traz o ID da resposta do POST, e o ID confere com wrangler e lista', async (t) => {
  const api = await apiFalsa();
  t.after(api.fecha);
  const r = await ensaioEnvio(t, api);
  assert.equal(r.codigo, 0, r.saida);
  assert.equal(api.estado.posts, 1);
  assert.match(r.resumo, new RegExp(`Versão criada \\(resposta do POST\\): ${ID}\\n`));
  assert.match(r.saidas, new RegExp(`version_id=${ID}\\n`));
  const args = readFileSync(path.join(r.f.raiz, 'systemd-run.args'), 'utf8');
  assert.match(args, /^--uid=enviador$/m);
  assert.match(args, new RegExp(`^${r.f.ferr}/node_modules/wrangler/bin/wrangler\\.js$`, 'm'));
  assert.match(readFileSync(path.join(r.f.raiz, 'sudo.log'), 'utf8'), /^usermod --lock --expiredate 1 .* enviador$/m);
});

test('POST 200 com subdomínio e lista falhando: o resumo ainda traz o ID', async (t) => {
  const api = await apiFalsa({ modo: 'sem-preview-e-lista' });
  t.after(api.fecha);
  const r = await ensaioEnvio(t, api);
  assert.notEqual(r.codigo, 0);
  assert.equal(api.estado.posts, 1);
  assert.match(r.resumo, new RegExp(`Versão criada \\(resposta do POST\\): ${ID}\\n`));
  assert.ok(r.resumo.indexOf(ID) < r.resumo.indexOf('Versão segundo o wrangler'));
});

test('POST sem resposta: o resumo marca inconclusivo e o run falha sem segundo POST', async (t) => {
  const api = await apiFalsa({ modo: 'resposta-perdida' });
  t.after(api.fecha);
  const r = await ensaioEnvio(t, api);
  assert.notEqual(r.codigo, 0);
  assert.equal(api.estado.posts, 1);
  assert.match(r.resumo, /POST enviado sem resposta com ID; inconclusivo/);
});

test('lista no formato documentado da Workers API, sem result_info: o envio passa com um POST', async (t) => {
  const antigas = Array.from({ length: 27 }, (_, i) => ({ id: `0a000000-0000-4000-8000-${String(i).padStart(12, '0')}`, annotations: { 'workers/tag': 'outra' } }));
  const api = await apiFalsa({ documentado: true, versoes: antigas });
  t.after(api.fecha);
  const r = await ensaioEnvio(t, api);
  assert.equal(r.codigo, 0, r.saida);
  assert.equal(api.estado.posts, 1);
  assert.match(r.resumo, new RegExp(`Versão criada \\(resposta do POST\\): ${ID}\\n`));
  assert.match(r.saidas, new RegExp(`version_id=${ID}\\n`));
  const leituras = api.estado.trafego.filter((l) => l.startsWith('GET /workers/workers/csb-staging/versions') || l.includes('/deployments'));
  const uma = ['/versions/latest', '/versions?page=1&per_page=100', '/versions?page=2&per_page=100', '/deployments', '/versions/latest'];
  assert.deepEqual(leituras, [...uma, ...uma].map((q) => (q === '/deployments' ? 'GET /workers/scripts/csb-staging/deployments' : `GET /workers/workers/csb-staging${q}`)));
});

test('lista de uma versão que declara 7 páginas para o envio antes do POST', async (t) => {
  const api = await apiFalsa({ info: { total_pages: 7 } });
  t.after(api.fecha);
  const r = await ensaioEnvio(t, api);
  assert.equal(r.codigo, 1, r.saida);
  assert.equal(api.estado.posts, 0);
  assert.match(r.saida, /declara 7 páginas de 100, incompatível com 1 a 1 versões; paginação incoerente/);
  assert.ok(!existsSync(path.join(r.f.raiz, 'systemd-run.args')), 'o wrangler não pode ter rodado');
});

test('páginas de 25, 0 e 3 com a tag na terceira, sem result_info: para antes do POST', async (t) => {
  const tag = SHA.slice(0, 12);
  const antigas = Array.from({ length: 28 }, (_, i) => ({ id: `0a000000-0000-4000-8000-${String(i).padStart(12, '0')}`, annotations: { 'workers/tag': i === 1 ? tag : 'outra' } }));
  const api = await apiFalsa({ documentado: true, versoes: antigas, pagina: (p, itens, todas) => [todas.slice(0, 25), [], todas.slice(25)][p - 1] ?? [] });
  t.after(api.fecha);
  const r = await ensaioEnvio(t, api);
  assert.equal(r.codigo, 1, r.saida);
  assert.equal(api.estado.posts, 0);
  assert.match(r.saida, /não prova estar completa: faltam as versões 1, 2, 3 entre 1 e 28/);
  assert.ok(!existsSync(path.join(r.f.raiz, 'systemd-run.args')), 'o wrangler não pode ter rodado');
});

test('versão já marcada com a tag na lista documentada: para antes do POST', async (t) => {
  const tag = SHA.slice(0, 12);
  const api = await apiFalsa({ documentado: true, versoes: [...BASE, { id: ID2, annotations: { 'workers/tag': tag } }] });
  t.after(api.fecha);
  const r = await ensaioEnvio(t, api);
  assert.equal(r.codigo, 1, r.saida);
  assert.equal(api.estado.posts, 0);
  assert.match(r.saida, new RegExp(`já existe versão com a tag ${tag} \\(${ID2}\\)`));
});

// Um disparo do workflow: o run novo entra no histórico falso e os passos rodam na ordem do workflow
// até o primeiro que falha. Devolve o run, o passo que parou e a saída.
async function disparo(t, api, gh) {
  const f = fixtura(t, api);
  const run = gh.dispara(SHA);
  const extra = { GH_TOKEN: GH_TOKEN_FALSO, GITHUB_API_URL: gh.url, GITHUB_REPOSITORY: REPO, GITHUB_RUN_ID: String(run.id), GITHUB_RUN_NUMBER: String(run.run_number) };
  for (const nome of ['Confere que o commit não teve outro run', 'Prepara o usuário do envio', 'upload']) {
    const r = await f.rodaPasso(nome, extra);
    assert.ok(!r.saida.includes(GH_TOKEN_FALSO));
    if (r.codigo !== 0 || nome === 'upload') return { ...r, parou: r.codigo ? nome : undefined, f };
  }
  throw new Error('inalcançável');
}

test('API que omite annotations: o primeiro disparo falha depois do POST e o segundo para no histórico de runs, sem chamada à API', async (t) => {
  const api = await apiFalsa({ semAnnotations: true });
  t.after(api.fecha);
  const gh = await githubFalso();
  t.after(gh.fecha);
  const r1 = await disparo(t, api, gh);
  assert.equal(r1.parou, 'upload', r1.saida);
  assert.equal(api.estado.posts, 1);
  assert.match(r1.saida, /0 versões com a tag/);
  gh.estado.runs.at(-1).status = 'completed';
  gh.estado.runs.at(-1).conclusion = 'failure';
  const trafego = api.estado.trafego.length;
  const r2 = await disparo(t, api, gh);
  assert.equal(r2.parou, 'Confere que o commit não teve outro run', r2.saida);
  assert.match(r2.saida, new RegExp(`o commit ${SHA} já teve o run #1 \\(completed, failure\\)`));
  assert.equal(api.estado.posts, 1);
  assert.equal(api.estado.trafego.length, trafego, 'o segundo disparo não pode chamar a API da Cloudflare');
  assert.ok(!existsSync(path.join(r2.f.raiz, 'systemd-run.args')), 'o wrangler não pode ter rodado no segundo disparo');
});

test('envio normal do staging entre disparos, só com workers/message, não bloqueia mais o envio', async (t) => {
  const api = await apiFalsa({ versoes: [...BASE, { id: ID2, annotations: { 'workers/message': 'staging abc' } }] });
  t.after(api.fecha);
  const gh = await githubFalso({ runs: [{ id: 9001, run_number: 1, display_title: 'cf-staging-version ' + 'f'.repeat(40), status: 'completed', conclusion: 'success' }] });
  t.after(gh.fecha);
  const r = await disparo(t, api, gh);
  assert.equal(r.codigo, 0, r.saida);
  assert.equal(api.estado.posts, 1);
});

test('URL de preview fora da forma estrita para antes da verificação', async (t) => {
  for (const sufixo of [
    '-csb-staging.falso.workers.dev/caminho.workers.dev',
    '-csb-staging.falso.workers.dev@outro.workers.dev',
    '-csb-staging.falso.workers.dev:8443',
    '-csb-staging.falso.workers.dev/?q=.workers.dev',
    '-csb-staging.falso.workers.dev/#.workers.dev',
    '-csb-staging.falso.workers.dev.outro.example/.workers.dev',
    '-outro-worker.falso.workers.dev',
    '-csb-staging.a.b.workers.dev',
    '-csb-staging.FALSO.workers.dev',
  ]) {
    const api = await apiFalsa({ sufixo });
    t.after(api.fecha);
    const r = await ensaioEnvio(t, api);
    assert.equal(r.codigo, 1, `${sufixo}: ${r.saida}`);
    assert.match(r.saida, /URL de preview inesperada/, sufixo);
    assert.doesNotMatch(r.saidas, /^url=/m, sufixo);
    assert.equal(api.estado.posts, 1);
  }
  for (const [sufixo, urls] of [
    ['-csb-staging.outro.workers.dev', undefined],
    ['-csb-staging.falso.workers.dev', () => []],
    ['-csb-staging.falso.workers.dev', (id) => [`https://${id.slice(0, 8)}-csb-staging.outro.workers.dev`]],
    ['-csb-staging.falso.workers.dev', (id) => [`https://${id.slice(0, 8)}-csb-staging.falso.workers.dev/x`]],
  ]) {
    const api = await apiFalsa({ sufixo, ...(urls ? { urls } : {}) });
    t.after(api.fecha);
    const r = await ensaioEnvio(t, api);
    assert.equal(r.codigo, 1, `${sufixo}: ${r.saida}`);
    assert.match(r.saida, new RegExp(`URL de preview .* não está nas urls da versão ${ID} na Workers API`), sufixo);
    assert.doesNotMatch(r.saidas, /^url=/m, sufixo);
    assert.equal(api.estado.posts, 1);
  }
  const previa = (id, sub) => `https://${id.slice(0, 8)}-csb-staging.${sub}.workers.dev`;
  const multilinha = await apiFalsa({ sufixo: '-csb-staging.outro.workers.dev', urls: (id) => [id === ID ? `${previa(id, 'falso')}\n${previa(id, 'outro')}` : previa(id, 'falso')] });
  t.after(multilinha.fecha);
  const rm = await ensaioEnvio(t, multilinha);
  assert.equal(rm.codigo, 1, rm.saida);
  assert.equal(multilinha.estado.posts, 1);
  assert.match(rm.saida, new RegExp(`versão ${ID} com caractere de controle em urls`));
  assert.doesNotMatch(rm.saidas, /^url=/m);
  for (const urls of [(id) => [previa(id, 'falso'), `${previa(id, 'falso')}/`], (id) => [previa(id, 'falso'), previa(id, 'falso')]]) {
    const dupla = await apiFalsa({ urls });
    t.after(dupla.fecha);
    const rd = await ensaioEnvio(t, dupla);
    assert.equal(rd.codigo, 1, rd.saida);
    assert.equal(dupla.estado.posts, 1);
    assert.match(rd.saida, /não está nas urls da versão .* ou aparece mais de uma vez/);
    assert.doesNotMatch(rd.saidas, /^url=/m);
  }
  const semCampo = await apiFalsa({ urls: () => undefined });
  t.after(semCampo.fecha);
  const r0 = await ensaioEnvio(t, semCampo);
  assert.equal(r0.codigo, 1, r0.saida);
  assert.equal(semCampo.estado.posts, 0);
  assert.match(r0.saida, /sem urls \(lista de strings\)/);
  const barra = await apiFalsa({ sufixo: '-csb-staging.falso.workers.dev/' });
  t.after(barra.fecha);
  const r = await ensaioEnvio(t, barra);
  assert.equal(r.codigo, 0, r.saida);
  assert.match(r.saidas, new RegExp(`^url=https://${ID.slice(0, 8)}-csb-staging\\.falso\\.workers\\.dev$`, 'm'));
  const urlBarra = await apiFalsa({ urls: (id) => ['https://alias-csb-staging.falso.workers.dev', `https://${id.slice(0, 8)}-csb-staging.falso.workers.dev/`] });
  t.after(urlBarra.fecha);
  const r2 = await ensaioEnvio(t, urlBarra);
  assert.equal(r2.codigo, 0, r2.saida);
  assert.match(r2.resumo, new RegExp(`URL conferida com as urls da versão: https://${ID.slice(0, 8)}-csb-staging\\.falso\\.workers\\.dev\n`));
});

const VERIFICADOR_FERRAMENTAS = `import { readFileSync } from 'node:fs';
console.log('verificador=ferramentas cwd=' + process.cwd() + ' uid=' + process.getuid());
console.log('vm=' + readFileSync('tools/viewmodels/vm-assets.manifest.json', 'utf8').trim());
console.log('audio=' + readFileSync('dist/client/audio/manifest.json', 'utf8').trim());
console.log('args=' + process.argv.slice(2).join(' '));
`;

function git(cwd, ...args) {
  return execFileSync('git', args, {
    cwd, encoding: 'utf8',
    env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't' },
  }).trim();
}

// O commit enviado traz um verificador próprio que deixaria uma marca; o passo real precisa rodar
// o das ferramentas, com os dois manifestos copiados como dados.
function fixturaVerifica(t, { vmLink = false } = {}) {
  const f = fixtura(t, { url: '' });
  writeFileSync(path.join(f.ferr, 'tools/cf/verifica-deploy.mjs'), VERIFICADOR_FERRAMENTAS);
  const marca = path.join(f.raiz, 'marca-do-candidato');
  mkdirSync(path.join(f.checkout, 'tools/cf'), { recursive: true });
  mkdirSync(path.join(f.checkout, 'tools/viewmodels'), { recursive: true });
  writeFileSync(path.join(f.checkout, 'tools/cf/verifica-deploy.mjs'),
    `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marca)}, 'rodou');\nconsole.log('verificador=candidato');\n`);
  const vm = path.join(f.checkout, 'tools/viewmodels/vm-assets.manifest.json');
  if (vmLink) symlinkSync('/etc/hostname', vm);
  else writeFileSync(vm, 'vm-do-commit\n');
  git(f.checkout, 'init', '-q');
  git(f.checkout, 'add', '-A');
  git(f.checkout, 'commit', '-q', '-m', 'candidato');
  const sha = git(f.checkout, 'rev-parse', 'HEAD');
  if (!vmLink) writeFileSync(vm, 'vm-mexido-depois-do-checkout\n');
  mkdirSync(path.join(f.checkout, 'dist/client/audio'), { recursive: true });
  writeFileSync(path.join(f.checkout, 'dist/client/audio/manifest.json'), 'audio-do-build\n');
  const verifica = () => f.rodaPasso('Verifica a versão (build, áudio e viewmodels)', { SHA: sha, CANDIDATE_URL: 'https://aabbccdd-csb-staging.falso.workers.dev' });
  return { ...f, sha, marca, verifica };
}

test('verificação: roda o verificador das ferramentas, e do commit só lê os manifestos como dados', async (t) => {
  const f = fixturaVerifica(t);
  const r = await f.verifica();
  assert.equal(r.codigo, 0, r.saida);
  assert.ok(!existsSync(f.marca), 'o verificador do commit enviado rodou');
  assert.doesNotMatch(r.saida, /candidato/);
  assert.match(r.saida, new RegExp(`^verificador=ferramentas cwd=${f.env.RUNNER_TEMP}/verifica `, 'm'));
  assert.match(r.saida, /^vm=vm-do-commit$/m);
  assert.match(r.saida, /^audio=audio-do-build$/m);
  assert.match(r.saida, new RegExp(`^args=--base=https://aabbccdd-csb-staging\\.falso\\.workers\\.dev --sha=${f.sha} --manifesto-esperado=${f.ferr}/tools/viewmodels/vm-assets\\.manifest\\.json$`, 'm'));
  assert.match(f.resumo(), /^verificador=ferramentas /m);
});

test('verificação: manifesto do commit que não é arquivo comum, ou áudio fora do checkout, param antes do verificador', async (t) => {
  const link = fixturaVerifica(t, { vmLink: true });
  const r1 = await link.verifica();
  assert.equal(r1.codigo, 1, r1.saida);
  assert.match(r1.saida, /vm-assets\.manifest\.json em [0-9a-f]{40} não é arquivo comum/);
  assert.doesNotMatch(r1.saida, /verificador=/);

  const fora = fixturaVerifica(t);
  const audio = path.join(fora.checkout, 'dist/client/audio/manifest.json');
  rmSync(audio);
  writeFileSync(path.join(fora.raiz, 'segredo'), 'nao-deve-sair\n');
  symlinkSync(path.join(fora.raiz, 'segredo'), audio);
  const r2 = await fora.verifica();
  assert.equal(r2.codigo, 1, r2.saida);
  assert.match(r2.saida, /audio\/manifest\.json do build não é arquivo comum no checkout/);
  assert.doesNotMatch(r2.saida, /verificador=|nao-deve-sair/);

  const dir = fixturaVerifica(t);
  rmSync(path.join(dir.checkout, 'dist/client/audio'), { recursive: true });
  mkdirSync(path.join(dir.raiz, 'outro'));
  writeFileSync(path.join(dir.raiz, 'outro/manifest.json'), 'nao-deve-sair\n');
  symlinkSync(path.join(dir.raiz, 'outro'), path.join(dir.checkout, 'dist/client/audio'));
  const r3 = await dir.verifica();
  assert.equal(r3.codigo, 1, r3.saida);
  assert.doesNotMatch(r3.saida, /verificador=|nao-deve-sair/);
});

test('manifesto de viewmodels diferente do de main para antes de qualquer passo com token, sem pedido', async (t) => {
  const entrada = (p, bytes) => ({ path: p, bytes, sha256: (p.length % 10).toString().repeat(64) });
  const pacote = (...files) => `${JSON.stringify({ count: files.length, totalBytes: files.reduce((n, f) => n + f.bytes, 0), files })}\n`;
  const principal = pacote(entrada('a.glb', 3), entrada('bb.glb', 4));
  const ensaio = async (doCommit) => {
    const f = fixtura(t, { url: '' });
    mkdirSync(path.join(f.ferr, 'tools/viewmodels'), { recursive: true });
    cpSync(path.resolve(AQUI, '../../verifica-deploy.mjs'), path.join(f.ferr, 'tools/cf/verifica-deploy.mjs'));
    writeFileSync(path.join(f.ferr, 'tools/viewmodels/vm-assets.manifest.json'), principal);
    mkdirSync(path.join(f.checkout, 'tools/viewmodels'), { recursive: true });
    writeFileSync(path.join(f.checkout, 'tools/viewmodels/vm-assets.manifest.json'), doCommit);
    git(f.checkout, 'init', '-q');
    git(f.checkout, 'add', '-A');
    git(f.checkout, 'commit', '-q', '-m', 'candidato');
    writeFileSync(path.join(f.checkout, 'tools/viewmodels/vm-assets.manifest.json'), principal);
    return f.rodaPasso('Confere o manifesto de viewmodels com o de main', { SHA: git(f.checkout, 'rev-parse', 'HEAD') });
  };
  const igual = await ensaio(pacote(entrada('bb.glb', 4), entrada('a.glb', 3)));
  assert.equal(igual.codigo, 0, igual.saida);
  assert.match(igual.saida, /manifesto de viewmodels igual ao esperado \(2 entradas\)/);
  for (const [doCommit, erro] of [
    [pacote(entrada('a.glb', 3)), /difere do esperado: faltam 1 \(bb\.glb\)/],
    [pacote(entrada('a.glb', 3), entrada('bb.glb', 5)), /difere do esperado: mudam 1 \(bb\.glb\)/],
    [pacote(entrada('a.glb', 3), entrada('bb.glb', 4), entrada('c.glb', 1)), /difere do esperado: sobram 1 \(c\.glb\)/],
    [pacote(), /lista files vazia/],
  ]) {
    const r = await ensaio(doCommit);
    assert.equal(r.codigo, 2, r.saida);
    assert.match(r.saida, erro);
  }
  const texto = readFileSync(WORKFLOW, 'utf8');
  const confere = texto.indexOf('- name: Confere o manifesto de viewmodels com o de main');
  assert.ok(confere > 0 && confere < texto.indexOf('secrets.'), 'a conferência do manifesto precisa vir antes de qualquer segredo');
});

