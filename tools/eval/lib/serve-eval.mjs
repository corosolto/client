// O anúncio completo do filho autentica a porta; HTTP sozinho não prova posse.
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const CAUDA_STDERR = 2000;

export const PRAZO_BOOT_MS = (() => {
  const bruto = process.env.EVAL_BOOT_TIMEOUT_MS;
  if (bruto === undefined || bruto === '') return 180000;
  const ms = Number(bruto);
  if (!Number.isFinite(ms) || ms <= 0) throw new Error(`EVAL_BOOT_TIMEOUT_MS inválido: ${JSON.stringify(bruto)} (ms > 0)`);
  return ms;
})();

const segundos = (ms) => (ms / 1000).toFixed(1);

export async function subirServe(porta, { url, aceita, env, cwd = RAIZ, script = 'tools/eval/serve.mjs', args = [] } = {}) {
  const base = `http://127.0.0.1:${porta}`;
  const alvo = url || `${base}/`;
  const t0 = Date.now();
  const ocupada = await new Promise((resolve) => {
    const sonda = net.createServer();
    sonda.once('error', (erro) => resolve(erro.code || erro.message));
    sonda.listen(porta, '127.0.0.1', () => sonda.close(() => resolve(null)));
  });
  if (ocupada) throw new Error(`servidor de eval não subiu na porta ${porta}: porta ocupada (${ocupada}), serve.mjs nem foi iniciado`);
  const fim = t0 + PRAZO_BOOT_MS;
  const guardaPai = new URL('./serve-parent.mjs', import.meta.url).href;
  const filho = spawn(process.execPath, ['--import', guardaPai, script, String(porta), ...args], {
    cwd, env: env || process.env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    detached: true,   // grupo próprio: encerrar o grupo leva junto o `workerd` que o Astro abre
  });
  let stderr = '';
  let anuncio = '';
  let ligou = false;
  const esperado = `eval server -> http://localhost:${porta}`;
  filho.stdout.setEncoding('utf8');
  filho.stdout.on('data', (parte) => {
    if (ligou) return;
    const linhas = (anuncio + parte).split('\n');
    anuncio = linhas.pop().slice(-esperado.length - 2);
    ligou = linhas.some(linha => linha.replace(/\r$/, '') === esperado);
  });
  filho.stderr.setEncoding('utf8');
  filho.stderr.on('data', (parte) => { stderr = (stderr + parte).slice(-CAUDA_STDERR); });
  let prazoKill;
  const vivo = () => filho.exitCode === null && filho.signalCode === null;
  // EPERM: no macOS, é o grupo em que só sobrou processo já morto
  const matarGrupo = () => { if (filho.pid) { try { process.kill(-filho.pid, 'SIGKILL'); } catch (e) { if (!['ESRCH', 'EPERM'].includes(e.code)) throw e; } } };
  const killExit = () => { if (vivo()) matarGrupo(); };
  const kill = () => {
    if (!vivo()) return;
    filho.kill();
    // O filho de QA tem um segundo de graça; ignorar SIGTERM não pode prender a régua.
    if (!prazoKill) { prazoKill = setTimeout(killExit, 1000); prazoKill.unref(); }
  };
  process.on('exit', killExit);

  let saida = null;
  const encerrado = new AbortController();
  const morreu = new Promise((resolve) => {
    filho.once('exit', (code, signal) => { saida = { code, signal }; matarGrupo(); });
    filho.once('error', (erro) => { saida = { erro }; });
    filho.once('close', () => {
      clearTimeout(prazoKill);
      process.removeListener('exit', killExit);
      encerrado.abort();
      resolve();
    });
  });
  const falhaDoFilho = () => {
    const como = saida.erro ? `não iniciou (${saida.erro.message})`
      : `saiu com código ${saida.code}${saida.signal ? ` (sinal ${saida.signal})` : ''}`;
    const cauda = stderr.trim() ? `\n${stderr.trim()}` : '';
    return new Error(`servidor de eval não subiu na porta ${porta}: ${path.basename(script)} ${como} após ${segundos(Date.now() - t0)} s, antes de responder em ${alvo}${cauda}`);
  };

  try {
    for (;;) {
      if (saida) throw falhaDoFilho();
      const resta = fim - Date.now();
      if (resta <= 0) throw new Error(`servidor de eval não subiu na porta ${porta}: ${alvo} sem resposta ok em ${segundos(Date.now() - t0)} s (prazo EVAL_BOOT_TIMEOUT_MS=${PRAZO_BOOT_MS})`);
      const tentativa = (async () => {
        try {
          const resposta = await fetch(alvo, { signal: AbortSignal.any([AbortSignal.timeout(resta), encerrado.signal]) });
          const pronta = ligou && (aceita ? await aceita(resposta) : resposta.ok);
          await resposta.body?.cancel().catch(() => {});
          return pronta;
        } catch { /* subindo */ }
        return false;
      })();
      if (await Promise.race([tentativa, morreu.then(() => false)])) {
        if (saida) throw falhaDoFilho();
        return { base, filho, ms: Date.now() - t0, kill, saiu: morreu, stderr: () => stderr };
      }
      if (saida) throw falhaDoFilho();
      await Promise.race([new Promise((r) => setTimeout(r, Math.min(250, Math.max(0, fim - Date.now())))), morreu]);
    }
  } catch (erro) {
    kill();
    await morreu;
    throw erro;
  }
}
