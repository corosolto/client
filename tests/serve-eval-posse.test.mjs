// subirServe só aceita a resposta HTTP depois que o PRÓPRIO filho anuncia que ligou a porta.
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { portaInterna } from '../tools/eval/lib/porta-interna.mjs';
import { subirServe } from '../tools/eval/lib/serve-eval.mjs';

/* Folga para o processo nascer numa máquina ocupada; o que o teste mede tem prazo próprio. */
const PRAZO_SUBIR_MS = 20_000;
const fixture = (nome) => fileURLToPath(new URL(`./fixtures/serve-eval/${nome}`, import.meta.url));
const portaLivre = () => new Promise((resolve) => {
  const s = net.createServer();
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

test('intruso que pega a porta entre a sonda e o spawn não vira servidor pronto', async () => {
  const porta = await portaLivre();
  let atendidas = 0;
  const intruso = http.createServer((_, res) => { atendidas++; res.end('intruso'); });
  // Tenta ligar a cada 2 ms: entra assim que a sonda do subirServe solta a porta.
  const insiste = setInterval(() => { if (!intruso.listening) intruso.listen(porta, '127.0.0.1').once('error', () => {}); }, 2);
  try {
    await assert.rejects(
      subirServe(porta, { script: fixture('filho-sem-porta.mjs') }),
      /filho-sem-porta\.mjs saiu com código 1/,
    );
    assert.ok(atendidas > 0, 'o intruso precisa ter respondido ao subirServe para o teste medir a corrida');
  } finally {
    clearInterval(insiste);
    await new Promise((resolve) => (intruso.listening ? intruso.close(resolve) : resolve()));
  }
});

test('filho que liga a porta e anuncia é aceito, mesmo com saída longa colada no anúncio', async () => {
  const porta = await portaLivre();
  const listeners = process.listenerCount('exit');
  const srv = await subirServe(porta, { script: fixture('filho-dono.mjs'), env: { ...process.env, FILHO_RUIDO: '400', FILHO_PARCIAL: '1' } });
  try {
    assert.equal(await (await fetch(`${srv.base}/`)).text(), 'dono');
  } finally {
    srv.kill();
    await srv.saiu;
  }
  assert.equal(process.listenerCount('exit'), listeners, 'listener do filho encerrado removido');
});

test('argumentos adicionais chegam ao servidor autenticado', async () => {
  const srv = await subirServe(await portaLivre(), { script: fixture('filho-dono.mjs'), args: ['--operacao-dev-stub'] });
  try { assert.equal(await (await fetch(srv.base)).text(), '--operacao-dev-stub'); }
  finally { srv.kill(); await srv.saiu; }
});

test('porta ocupada recusa antes de iniciar o filho', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'serve-posse-'));
  const pidFile = join(dir, 'pid');
  const intruso = http.createServer((_, res) => res.end('intruso'));
  await new Promise(resolve => intruso.listen(0, '127.0.0.1', resolve));
  try {
    await assert.rejects(subirServe(intruso.address().port, { script: fixture('filho-dono.mjs'), env: { ...process.env, FILHO_PID_FILE: pidFile } }), /porta ocupada.*nem foi iniciado/);
    await assert.rejects(readFile(pidFile), { code: 'ENOENT' });
  } finally { await new Promise(resolve => intruso.close(resolve)); await rm(dir, { recursive: true, force: true }); }
});

test('anúncio de outra porta não autentica resposta HTTP', async () => {
  const porta = await portaLivre();
  let srv;
  try {
    await assert.rejects(async () => { srv = await subirServe(porta, { script: fixture('filho-dono.mjs'), env: { ...process.env, FILHO_ANUNCIO_PORTA: String(porta + 1) } }); }, /saiu com código 1/);
  } finally { srv?.kill(); await srv?.saiu; }
});

test('saída antes de pronto conserva código e stderr sem reter listener', async () => {
  const listeners = process.listenerCount('exit');
  await assert.rejects(subirServe(await portaLivre(), { script: fixture('filho-sem-porta.mjs'), env: { ...process.env, FILHO_VIVE_MS: '20', FILHO_ERRO: 'falha intencional de boot' } }), /saiu com código 1[\s\S]*falha intencional de boot/);
  assert.equal(process.listenerCount('exit'), listeners);
});

/* Se o prazo vence antes de o filho nascer, não há o que medir: repete com um prazo maior. */
async function venceOPrazo(env) {
  const helper = new URL('../tools/eval/lib/serve-eval.mjs', import.meta.url).href;
  for (const prazo of [500, 4000, 16000]) {
    const dir = await mkdtemp(join(tmpdir(), 'serve-prazo-'));
    const pidFile = join(dir, 'pid');
    const code = `import { subirServe } from ${JSON.stringify(helper)}; try { await subirServe(${await portaLivre()}, {script:${JSON.stringify(fixture('filho-dono.mjs'))}}); process.exitCode=2; } catch(e) { console.error(e.message); process.exitCode=1; }`;
    const child = spawn(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, EVAL_BOOT_TIMEOUT_MS: String(prazo), FILHO_SEM_RESPOSTA: '1', FILHO_PID_FILE: pidFile, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '', pid = 0;
    child.stderr.on('data', chunk => { stderr += chunk; });
    const limite = setTimeout(() => child.kill('SIGKILL'), prazo + PRAZO_SUBIR_MS);
    try {
      const result = await new Promise(resolve => child.once('close', (status, signal) => resolve({ status, signal })));
      assert.deepEqual(result, { status: 1, signal: null }, stderr);
      assert.match(stderr, new RegExp(`prazo EVAL_BOOT_TIMEOUT_MS=${prazo}`));
      pid = Number(await readFile(pidFile, 'utf8').catch(e => { if (e.code !== 'ENOENT') throw e; return 0; }));
      if (!pid) continue;
      assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
      return;
    } finally {
      clearTimeout(limite);
      child.kill('SIGKILL');
      if (pid) { try { process.kill(pid, 'SIGKILL'); } catch (e) { if (e.code !== 'ESRCH') throw e; } }
      await rm(dir, { recursive: true, force: true });
    }
  }
  assert.fail('o filho não nasceu nem com 16 s de prazo');
}

test('prazo único interrompe HTTP pendente e encerra o filho', () => venceOPrazo());

test('saída da régua encerra o servidor que ela iniciou', async () => {
  const porta = await portaLivre();
  const helper = new URL('../tools/eval/lib/serve-eval.mjs', import.meta.url).href;
  const code = `import { subirServe } from ${JSON.stringify(helper)}; const srv = await subirServe(${porta}, {script:${JSON.stringify(fixture('filho-dono.mjs'))}}); console.log(srv.filho.pid); process.exit(0);`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '', stderr = '';
  child.stdout.on('data', chunk => { stdout += chunk; });
  child.stderr.on('data', chunk => { stderr += chunk; });
  const status = await new Promise(resolve => child.once('close', resolve));
  assert.equal(status, 0, stderr);
  assert.match(stdout, /^\d+\s*$/);
  await assert.rejects(fetch(`http://127.0.0.1:${porta}/`));
});

test('serve real recusa porta ocupada antes de resolver Astro', async () => {
  const intruso = http.createServer((_, res) => res.end('intruso'));
  await new Promise(resolve => intruso.listen(0, '127.0.0.1', resolve));
  const loader = 'data:text/javascript,' + encodeURIComponent(`export function resolve(s,c,n) { if(s==='astro') throw Error('ASTRO_NAO_DEVE_IMPORTAR'); return n(s,c); }`);
  const child = spawn(process.execPath, [`--experimental-loader=${loader}`, fileURLToPath(new URL('../tools/eval/serve.mjs', import.meta.url)), String(intruso.address().port)], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  try {
    assert.equal(await new Promise(resolve => child.once('close', resolve)), 1, stderr);
    assert.match(stderr, /indisponível: EADDRINUSE/);
    assert.doesNotMatch(stderr, /Error: ASTRO_NAO_DEVE_IMPORTAR/);
  } finally { await new Promise(resolve => intruso.close(resolve)); }
});

for (const caminho of ['tools/eval/lib/vm-palco.mjs', 'tools/eval/vm-attach-fallback-check.mjs', 'tools/eval/vm-maos-time.mjs']) {
  test(`${caminho} recusa HTTP alheio antes de abrir o navegador`, async () => {
    const intruso = http.createServer((_, res) => res.end('alheio'));
    await new Promise(resolve => intruso.listen(0, '127.0.0.1', resolve));
    const porta = intruso.address().port;
    const base = `http://127.0.0.1:${porta}`;
    try {
      let iniciar;
      if (caminho.endsWith('vm-palco.mjs')) {
        const { subirServidor } = await import('../tools/eval/lib/vm-palco.mjs');
        iniciar = () => subirServidor(porta);
      } else {
        const src = await readFile(new URL(`../${caminho}`, import.meta.url), 'utf8');
        if (caminho.endsWith('vm-maos-time.mjs')) {
          const inicio = src.indexOf('async function servidor() {');
          const fim = src.indexOf('\n}\n', inicio) + 2;
          assert.ok(inicio > 0 && fim > inicio);
          iniciar = new Function('subirServe', 'base', 'port', 'root', `${src.slice(inicio, fim)}; return servidor;`)(subirServe, base, porta, process.cwd());
        } else {
          const inicio = src.indexOf('const srv = await subirServe(') >= 0 ? src.indexOf('const srv = await subirServe(') : src.indexOf('let srv = null;');
          const fim = src.indexOf('const gRoot =', inicio);
          assert.ok(inicio > 0 && fim > inicio);
          const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
          iniciar = () => new AsyncFunction('subirServe', 'PORTA', 'BASE', `${src.slice(inicio, fim)}; return srv;`)(subirServe, porta, base);
        }
      }
      await assert.rejects(iniciar, /porta ocupada.*nem foi iniciado/);
    } finally { await new Promise(resolve => intruso.close(resolve)); }
  });
}

test('prazo também encerra filho que ignora SIGTERM', () => venceOPrazo({ FILHO_IGNORA_TERM: '1' }));

for (const sinal of ['SIGTERM', 'SIGINT']) {
  test(`${sinal} no pai não deixa o servidor filho vivo`, async () => {
    const porta = await portaLivre();
    const helper = new URL('../tools/eval/lib/serve-eval.mjs', import.meta.url).href;
    const code = `import { subirServe } from ${JSON.stringify(helper)}; const srv = await subirServe(${porta}, {script:${JSON.stringify(fixture('filho-dono.mjs'))}}); console.log(srv.filho.pid);`;
    const pai = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'pipe'] });
    let texto = '', stderr = '', pid;
    pai.stderr.on('data', chunk => { stderr += chunk; });
    const pronto = new Promise((resolve, reject) => {
      pai.stdout.on('data', chunk => { texto += chunk; if (/^\d+\s*$/.test(texto)) resolve(Number(texto.trim())); });
      pai.once('error', reject);
    });
    const fechado = new Promise(resolve => pai.once('close', (status, signal) => resolve({ status, signal })));
    const limite = setTimeout(() => pai.kill('SIGKILL'), PRAZO_SUBIR_MS);
    try {
      pid = await Promise.race([pronto, fechado.then(() => { throw new Error(`pai terminou antes do anúncio: ${stderr}`); })]);
      pai.kill(sinal);
      assert.deepEqual(await fechado, { status: null, signal: sinal }, stderr);
      let respondeu = true;
      const fim = Date.now() + 1000;
      while (respondeu && Date.now() < fim) {
        try { const r = await fetch(`http://127.0.0.1:${porta}/`, { signal: AbortSignal.timeout(100) }); await r.body?.cancel(); }
        catch { respondeu = false; }
        if (respondeu) await new Promise(resolve => setTimeout(resolve, 10));
      }
      assert.equal(respondeu, false, 'o filho não pode continuar servindo depois do cancelamento do pai');
    } finally {
      clearTimeout(limite);
      pai.kill('SIGKILL');
      if (pid) { try { process.kill(pid, 'SIGKILL'); } catch (e) { if (e.code !== 'ESRCH') throw e; } }
    }
  });
}

for (const ordem of ['antes', 'depois']) {
  test('handler once anterior ou posterior conserva limpeza assíncrona: ' + ordem, async () => {
    const porta = await portaLivre();
    const helper = new URL('../tools/eval/lib/serve-eval.mjs', import.meta.url).href;
    const instalar = "process.once('SIGTERM', () => { console.log('handler'); setTimeout(() => { console.log('limpeza'); process.exit(0); }, 180); });";
    const code = [
      "import { subirServe } from " + JSON.stringify(helper) + ";",
      ordem === 'antes' ? instalar : '',
      "const srv = await subirServe(" + porta + ", {script:" + JSON.stringify(fixture('filho-dono.mjs')) + "});",
      ordem === 'depois' ? instalar : '',
      "console.log('pronto:' + srv.filho.pid);",
    ].join('\n');
    const pai = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'pipe'] });
    let texto = '', stderr = '', pid;
    pai.stderr.on('data', chunk => { stderr += chunk; });
    const pronto = new Promise((resolve, reject) => {
      pai.stdout.on('data', chunk => { texto += chunk; const m = texto.match(/pronto:(\d+)/); if (m) resolve(Number(m[1])); });
      pai.once('error', reject);
    });
    const fechado = new Promise(resolve => pai.once('close', (status, signal) => resolve({ status, signal })));
    const limite = setTimeout(() => pai.kill('SIGKILL'), PRAZO_SUBIR_MS);
    try {
      pid = await Promise.race([pronto, fechado.then(() => { throw new Error('pai terminou antes de pronto: ' + stderr); })]);
      pai.kill('SIGTERM');
      assert.deepEqual(await fechado, { status: 0, signal: null }, stderr);
      assert.match(texto, /handler\nlimpeza\n/, 'a limpeza assíncrona do handler precisa terminar');
      await assert.rejects(fetch('http://127.0.0.1:' + porta + '/', { signal: AbortSignal.timeout(100) }));
    } finally {
      clearTimeout(limite);
      pai.kill('SIGKILL');
      if (pid) { try { process.kill(pid, 'SIGKILL'); } catch (e) { if (e.code !== 'ESRCH') throw e; } }
    }
  });
}

for (const sinal of ['SIGTERM', 'SIGINT', 'SIGKILL']) {
  test(sinal + ' no pai em spawnSync encerra o servidor sem esperar o comando síncrono', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'serve-sincrono-'));
    const workerFile = join(dir, 'worker-pid');
    const pidFile = join(dir, 'server-pid');
    const porta = await portaLivre();
    const helper = new URL('../tools/eval/lib/serve-eval.mjs', import.meta.url).href;
    const worker = "import { writeFileSync } from 'node:fs'; writeFileSync(" + JSON.stringify(workerFile) + ", String(process.pid)); setTimeout(() => {}, 4000);";
    const code = [
      "import { spawnSync } from 'node:child_process';",
      "import { subirServe } from " + JSON.stringify(helper) + ";",
      "await subirServe(" + porta + ", {script:" + JSON.stringify(fixture('filho-dono.mjs')) + "});",
      "spawnSync(process.execPath, ['--input-type=module', '-e', " + JSON.stringify(worker) + "], {stdio:'ignore'});",
    ].join('\n');
    const pai = spawn(process.execPath, ['--input-type=module', '-e', code], {
      env: { ...process.env, FILHO_PID_FILE: pidFile, FILHO_IGNORA_TERM: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    pai.stdout.resume();
    pai.stderr.on('data', chunk => { stderr += chunk; });
    const fechado = new Promise(resolve => pai.once('close', (status, signal) => resolve({ status, signal })));
    const limite = setTimeout(() => pai.kill('SIGKILL'), PRAZO_SUBIR_MS + 6000);
    try {
      const fim = Date.now() + PRAZO_SUBIR_MS;
      for (;;) {
        try { await readFile(workerFile); break; }
        catch (e) { if (e.code !== 'ENOENT' || Date.now() > fim) throw e; await new Promise(resolve => setTimeout(resolve, 10)); }
      }
      pai.kill(sinal);
      let respondeu = true;
      const prazo = Date.now() + 600;
      while (respondeu && Date.now() < prazo) {
        try { const r = await fetch('http://127.0.0.1:' + porta + '/', { signal: AbortSignal.timeout(60) }); await r.body?.cancel(); }
        catch { respondeu = false; }
        if (respondeu) await new Promise(resolve => setTimeout(resolve, 10));
      }
      assert.equal(respondeu, false, 'o servidor deve encerrar antes do comando síncrono de 4 s');
      const resultado = await Promise.race([fechado, new Promise(resolve => setTimeout(() => resolve('pai ainda ativo'), 600))]);
      assert.deepEqual(resultado, { status: null, signal: sinal }, stderr);
    } finally {
      clearTimeout(limite);
      pai.kill('SIGKILL');
      for (const arquivo of [pidFile, workerFile]) {
        try { process.kill(Number(await readFile(arquivo, 'utf8')), 'SIGKILL'); }
        catch (e) { if (!['ENOENT', 'ESRCH'].includes(e.code)) throw e; }
      }
      await fechado;
      await rm(dir, { recursive: true, force: true });
    }
  });
}

/* O servidor real abre um `workerd`. Encerrar só o servidor deixava esse neto vivo: 514 deles em um Mac em 24/12/2026. */
for (const [fim, encerra] of [
  ['kill seguido de process.exit', 'servidor.kill(); process.exit(0);'],
  ['process.exit sem kill', 'process.exit(0);'],
  ['SIGKILL na régua', "process.kill(process.pid, 'SIGKILL');"],
]) {
  test(`o processo aberto pelo servidor morre com ele: ${fim}`, async () => {
    const pasta = await mkdtemp(join(tmpdir(), 'serve-neto-'));
    const arquivo = join(pasta, 'neto');
    const porta = await portaLivre();
    const modulo = new URL('../tools/eval/lib/serve-eval.mjs', import.meta.url).href;
    const codigo = `const { subirServe } = await import(${JSON.stringify(modulo)});
      const servidor = await subirServe(${porta}, { script: ${JSON.stringify(fixture('filho-dono.mjs'))} }); ${encerra}`;
    let neto = 0;
    try {
      const regua = spawn(process.execPath, ['--input-type=module', '-e', codigo], { env: { ...process.env, FILHO_NETO_FILE: arquivo }, stdio: 'ignore' });
      await new Promise((resolve) => regua.once('exit', resolve));
      neto = Number(await readFile(arquivo, 'utf8'));
      assert.ok(neto > 0, 'a fixture precisa ter aberto o neto');
      const vivo = () => { try { process.kill(neto, 0); return true; } catch { return false; } };
      for (let i = 0; i < 60 && vivo(); i++) await new Promise((r) => setTimeout(r, 50));
      assert.equal(vivo(), false, 'o neto continuou vivo depois da régua');
    } finally {
      if (neto) { try { process.kill(neto, 'SIGKILL'); } catch (e) { if (e.code !== 'ESRCH') throw e; } }
      await rm(pasta, { recursive: true, force: true });
    }
  });
}

/* Duas cargas na mesma conexão, com o serve.mjs parado entre elas por mais tempo que o prazo padrão do Node (5 s + 1 s). */
async function pedeDepoisDaPausa({ prazoPadrao }) {
  const modulo = (codigo) => `data:text/javascript,${encodeURIComponent(codigo)}`;
  const astro = modulo('export const dev = async () => ({ handle: (_, res) => res.end("ok"), stop: async () => {} });');
  const loader = modulo(`export const resolve = (s, c, n) => (s === 'astro' ? { url: ${JSON.stringify(astro)}, shortCircuit: true } : n(s, c));`);
  const mutante = modulo("import http from 'node:http'; Object.defineProperty(http.Server.prototype, 'listen', { value: ((liga) => function (...a) { this.keepAliveTimeout = 5000; return liga.apply(this, a); })(http.Server.prototype.listen) });");
  const srv = await subirServe(await portaLivre(), { env: { ...process.env, NODE_OPTIONS: `--no-warnings --experimental-loader=${loader}${prazoPadrao ? ` --import=${mutante}` : ''}` } });
  const espera = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const conexao = net.connect(new URL(srv.base).port, '127.0.0.1');
  let recebido = '', cortada = false;
  conexao.setEncoding('utf8').on('data', (parte) => { recebido += parte; }).on('error', () => { cortada = true; }).on('close', () => { cortada = true; });
  const respostas = () => recebido.split('HTTP/1.1 200 OK').length - 1;
  const pede = async (n) => {
    conexao.write('GET / HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n');
    for (const fim = Date.now() + PRAZO_SUBIR_MS; respostas() < n && !cortada && Date.now() < fim;) await espera(20);
  };
  try {
    await pede(1);
    assert.equal(respostas(), 1, 'o primeiro pedido precisa ter sido respondido');
    srv.filho.kill('SIGSTOP');
    await espera(7000);
    srv.filho.kill('SIGCONT');
    await espera(300);
    await pede(2);
    const t0 = Date.now(), total = respostas();
    srv.kill();
    await srv.saiu;
    return { total, saida: srv.filho.exitCode, saiuEm: Date.now() - t0 };
  } finally {
    srv.filho.kill('SIGCONT');
    srv.kill();
    await srv.saiu;
    conexao.destroy();
  }
}

test('serve real responde na conexão que ficou parada, e sai com ela aberta', async () => {
  const [hoje, mutante] = await Promise.all([pedeDepoisDaPausa({ prazoPadrao: false }), pedeDepoisDaPausa({ prazoPadrao: true })]);
  assert.equal(hoje.total, 2, 'o servidor cortou a conexão parada');
  assert.equal(hoje.saida, 0, `o servidor precisa sair sozinho, sem o SIGKILL de 1 s (${hoje.saiuEm} ms)`);
  assert.equal(mutante.total, 1, 'com o prazo padrão do Node a conexão tem que cair: sem isso o teste não mede nada');
});

test('a porta do renderer fica fora da faixa de conexões de saída', async () => {
  for (const sorteio of [0, 0.5, 0.999999]) {
    const porta = await portaInterna(() => sorteio);
    assert.ok(porta >= 20000 && porta < 32768, `porta ${porta}`);
  }
  const serve = await readFile(new URL('../tools/eval/serve.mjs', import.meta.url), 'utf8');
  assert.match(serve, /const port = await portaInterna\(\);/, 'o renderer usa a porta reservada');
});

test('porta ocupada na faixa interna é pulada', async () => {
  const ocupada = await portaInterna();
  const dono = net.createServer();
  await new Promise((resolve) => dono.listen(ocupada, '127.0.0.1', resolve));
  try {
    const sorteios = [(ocupada - 20000) / 12000, 0.25];
    assert.notEqual(await portaInterna(() => sorteios.shift() ?? 0.75), ocupada);
    assert.ok(sorteios.length < 2, 'a primeira tentativa caiu na porta ocupada');
  } finally { await new Promise((resolve) => dono.close(resolve)); }
});
