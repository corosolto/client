import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ambienteIsolado, ISOLADO } from './isolado.mjs';

const CONTA = '0123456789abcdef0123456789abcdef';
const TOKEN = 'token-real-que-nao-pode-vazar';
const PROXY = fileURLToPath(new URL('../proxy-api.mjs', import.meta.url));

function executa(cmd, args, { env, cwd }) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { env, cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let saida = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (c) => { saida += c; });
    p.on('close', (codigo) => resolve({ codigo, saida }));
  });
}

async function upstream(t) {
  const pedidos = [];
  const server = http.createServer((req, res) => {
    pedidos.push({ url: req.url, auth: req.headers.authorization });
    req.resume();
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{"success":true,"result":{}}');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => { server.closeAllConnections(); server.close(r); }));
  return { pedidos, url: `http://127.0.0.1:${server.address().port}/client/v4` };
}

// Ferramentas sem escrita de grupo e outros, como o workflow as deixa; origem com um arquivo.
function prepara(t, opcoes) {
  const a = ambienteIsolado(t, opcoes);
  const ferr = path.join(a.raiz, 'ferramentas');
  mkdirSync(path.join(ferr, 'tools/cf'), { recursive: true });
  cpSync(path.resolve(fileURLToPath(new URL('..', import.meta.url))), path.join(ferr, 'tools/cf/versao-staging'), { recursive: true });
  mkdirSync(path.join(ferr, 'node_modules/.bin'), { recursive: true });
  symlinkSync('../wrangler/bin/wrangler.js', path.join(ferr, 'node_modules/.bin/wrangler'));
  execFileSync('chmod', ['-R', 'go-w', ferr]);
  const origem = path.join(a.raiz, 'origem');
  mkdirSync(path.join(origem, 'scripts'), { recursive: true });
  writeFileSync(path.join(origem, 'scripts/arquivo.txt'), 'da origem\n');
  const env = { ...a.env, FERRAMENTAS: ferr, HOME: a.raiz, RUNNER_TEMP: path.join(a.raiz, 'temp') };
  mkdirSync(env.RUNNER_TEMP);
  return { ...a, ferr, origem, env };
}

const FILHO = `
const e = process.env;
const chaves = Object.keys(e).sort();
const conta = e.CLOUDFLARE_API_BASE_URL + '/accounts/' + e.CLOUDFLARE_ACCOUNT_ID;
fetch(conta + '/workers/services/csb-staging', { headers: { authorization: 'Bearer ' + e.CLOUDFLARE_API_TOKEN } })
  .then((r) => { console.log(JSON.stringify({ chaves, status: r.status, cwd: process.cwd(), arquivo: require('node:fs').readFileSync('scripts/arquivo.txt', 'utf8') })); });`;

async function rodaPeloProxy(c, up, comando) {
  return executa(process.execPath, [PROXY, '--perfil=upload', `--registro=${c.privado}/api.log`, `--estado=${c.privado}/estado`, `--upstream=${up.url}`, '--',
    'bash', ISOLADO, 'roda', 'enviador', '--', ...comando], { env: { ...c.env, PROXY_CF_TOKEN: TOKEN, CLOUDFLARE_ACCOUNT_ID: CONTA }, cwd: c.raiz });
}

test('o cliente roda como o usuário isolado, com ambiente só da lista e sem o token', async (t) => {
  const c = prepara(t);
  const up = await upstream(t);
  const cria = await executa('bash', [ISOLADO, 'cria', 'enviador', c.origem], { env: c.env, cwd: c.raiz });
  assert.equal(cria.codigo, 0, cria.saida);
  const r = await rodaPeloProxy(c, up, ['node', '-e', FILHO]);
  assert.equal(r.codigo, 0, r.saida);
  const filho = JSON.parse(r.saida.split('\n').find((l) => l.startsWith('{')));
  assert.equal(filho.status, 200);
  assert.equal(up.pedidos[0].auth, `Bearer ${TOKEN}`);
  const casa = path.join(c.raiz, 'home/enviador');
  assert.equal(filho.cwd, path.join(casa, 'obra'));
  assert.equal(filho.arquivo, 'da origem\n');
  assert.deepEqual(filho.chaves, ['CI', 'CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_BASE_URL', 'CLOUDFLARE_API_TOKEN', 'HOME', 'PATH', 'WRANGLER_OUTPUT_FILE_PATH', 'WRANGLER_SEND_METRICS']);

  const args = readFileSync(path.join(c.raiz, 'systemd-run.args'), 'utf8').split('\n');
  for (const esperado of ['--uid=enviador', '--gid=enviador', `--working-directory=${casa}/obra`, 'NoNewPrivileges=yes', 'PrivateTmp=yes', 'ProtectSystem=strict', 'ProtectHome=read-only', `ReadWritePaths=${casa}`]) {
    assert.ok(args.includes(esperado), `systemd-run sem ${esperado}`);
  }
  const arquivoAmbiente = args.find((a) => a.startsWith('EnvironmentFile=')).slice('EnvironmentFile='.length);
  assert.equal(path.dirname(arquivoAmbiente), c.privado);
  assert.equal(readFileSync(path.join(c.raiz, 'systemd-run.env.modo'), 'utf8').trim(), `600 ${process.getuid()}`);
  assert.ok(!existsSync(arquivoAmbiente), 'o arquivo de ambiente fica para trás');
  const ambiente = readFileSync(path.join(c.raiz, 'systemd-run.env'), 'utf8');
  assert.match(ambiente, /^CLOUDFLARE_API_TOKEN=[0-9a-f]{64}$/m);
  assert.match(ambiente, new RegExp(`^PATH=${c.ferr}/tools/cf/versao-staging/bin:`, 'm'));
  const chave = /^CLOUDFLARE_API_TOKEN=(.*)$/m.exec(ambiente)[1];
  const tudo = `${args.join('\n')}\n${readFileSync(path.join(c.raiz, 'sudo.log'), 'utf8')}`;
  for (const proibido of [TOKEN, chave]) assert.ok(!tudo.includes(proibido), 'segredo na linha de comando');
  assert.ok(!ambiente.includes(TOKEN));

  assert.equal(statSync(c.privado).mode & 0o777, 0o700);
  assert.equal(statSync(path.join(c.privado, 'api.log')).mode & 0o777, 0o600);
  assert.equal(statSync(path.join(c.privado, 'estado')).mode & 0o777, 0o700);
  assert.deepEqual(readdirSync(c.privado).sort(), ['api.log', 'estado']);
});

test('com o mesmo UID (leitura do proxy possível), roda recusa antes de iniciar o comando', async (t) => {
  const c = prepara(t, { nega: false });
  const up = await upstream(t);
  writeFileSync(path.join(c.raiz, 'passwd'), `enviador:x:9999:9999::${c.raiz}/home/enviador:/usr/sbin/nologin\n`);
  mkdirSync(path.join(c.raiz, 'home/enviador/obra'), { recursive: true });
  const r = await rodaPeloProxy(c, up, ['node', '-e', FILHO]);
  assert.notEqual(r.codigo, 0);
  assert.match(r.saida, /enviador (lista|lê)/);
  assert.ok(!existsSync(path.join(c.raiz, 'systemd-run.args')));
  assert.equal(up.pedidos.length, 0);
});

test('roda recusa quando o usuário lê o ambiente do proxy ou do passo', async (t) => {
  const c = prepara(t, { nega: 'environ' });
  const up = await upstream(t);
  assert.equal((await executa('bash', [ISOLADO, 'cria', 'enviador', c.origem], { env: c.env, cwd: c.raiz })).codigo, 0);
  const r = await rodaPeloProxy(c, up, ['node', '-e', FILHO]);
  assert.notEqual(r.codigo, 0);
  assert.match(r.saida, /enviador lê o ambiente do processo \d+/);
  assert.ok(!existsSync(path.join(c.raiz, 'systemd-run.args')));
  assert.equal(up.pedidos.length, 0);
});

test('cria recusa usuário que lê o proxy ou escreve nas ferramentas; roda exige o proxy como pai', async (t) => {
  const mesmo = prepara(t, { nega: false });
  const r1 = await executa('bash', [ISOLADO, 'cria', 'enviador', mesmo.origem], { env: mesmo.env, cwd: mesmo.raiz });
  assert.notEqual(r1.codigo, 0);
  assert.match(r1.saida, /enviador (consegue usar sudo|escreve em|lista)/);

  const c = prepara(t);
  chmodSync(c.privado, 0o750);
  const r2 = await executa('bash', [ISOLADO, 'cria', 'enviador', c.origem], { env: c.env, cwd: c.raiz });
  assert.match(r2.saida, /modo 700/);
  chmodSync(c.privado, 0o700);
  chmodSync(path.join(c.ferr, 'tools/cf/versao-staging/README.md'), 0o666);
  const r3 = await executa('bash', [ISOLADO, 'cria', 'enviador', c.origem], { env: c.env, cwd: c.raiz });
  assert.match(r3.saida, /gravável por grupo ou outros/);
  chmodSync(path.join(c.ferr, 'tools/cf/versao-staging/README.md'), 0o644);

  assert.equal((await executa('bash', [ISOLADO, 'cria', 'enviador', c.origem], { env: c.env, cwd: c.raiz })).codigo, 0);
  const r4 = await executa('bash', [ISOLADO, 'roda', 'enviador', '--', 'true'], { env: c.env, cwd: c.raiz });
  assert.match(r4.saida, /só como filho do proxy-api\.mjs/);
  const r5 = await executa('bash', [ISOLADO, 'cria', 'enviador', c.origem], { env: c.env, cwd: c.raiz });
  assert.match(r5.saida, /já existe/);
});

test('traz copia só diretório e arquivo comum da obra; le lê como o usuário', async (t) => {
  const c = prepara(t);
  assert.equal((await executa('bash', [ISOLADO, 'cria', 'leitor', c.origem], { env: c.env, cwd: c.raiz })).codigo, 0);
  const obra = path.join(c.raiz, 'home/leitor/obra');
  mkdirSync(path.join(obra, 'public/audio/sub'), { recursive: true });
  writeFileSync(path.join(obra, 'public/audio/manifest.json'), '{}\n');
  writeFileSync(path.join(obra, 'public/audio/sub/a.bin'), 'a');
  writeFileSync(path.join(c.raiz, 'home/leitor/saida/wrangler.ndjson'), '{"type":"x"}\n');
  const destino = path.join(c.raiz, 'destino');
  mkdirSync(destino);
  const ok = await executa('bash', [ISOLADO, 'traz', 'leitor', destino, 'public/audio'], { env: c.env, cwd: c.raiz });
  assert.equal(ok.codigo, 0, ok.saida);
  assert.equal(readFileSync(path.join(destino, 'public/audio/sub/a.bin'), 'utf8'), 'a');
  const le = await executa('bash', [ISOLADO, 'le', 'leitor', 'saida/wrangler.ndjson'], { env: c.env, cwd: c.raiz });
  assert.equal(le.saida, '{"type":"x"}\n');
  assert.match((await executa('bash', [ISOLADO, 'le', 'leitor', '../x'], { env: c.env, cwd: c.raiz })).saida, /caminho inválido/);

  symlinkSync('/etc/passwd', path.join(obra, 'public/audio/link'));
  const link = await executa('bash', [ISOLADO, 'traz', 'leitor', destino, 'public/audio'], { env: c.env, cwd: c.raiz });
  assert.notEqual(link.codigo, 0);
  assert.match(link.saida, /recusado: .*public\/audio\/link/);
  assert.match((await executa('bash', [ISOLADO, 'traz', 'leitor', destino, 'public/../x'], { env: c.env, cwd: c.raiz })).saida, /caminho inválido/);
  assert.match((await executa('bash', [ISOLADO, 'traz', 'leitor', destino, 'public/nada'], { env: c.env, cwd: c.raiz })).saida, /não existe/);
});
