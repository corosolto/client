#!/usr/bin/env node
// Proxy local da API Cloudflare do cf-staging-version: repassa só a lista do perfil, com o token
// real; o comando filho recebe uma chave aleatória. Uso e lista: tools/cf/versao-staging/README.md.
import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { appendFileSync, mkdirSync, openSync, closeSync, writeFileSync, writeSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const WORKER = 'csb-staging';
export const BUCKET_PRIVADO = 'corosolto-private';
export const WRANGLER_VERSAO = '4.164.0';
export const UPSTREAM_PADRAO = 'https://api.cloudflare.com/client/v4';
const PREFIXO = '/client/v4';
const LIMITE_CORPO = 256 * 1024 * 1024;
export const ARQUIVO_VERSAO = 'versao-enviada';
const CABECALHOS_IDA = ['content-type', 'accept', 'user-agent', 'cloudflare-workers-script-api-date'];
const CABECALHOS_VOLTA = ['content-type', 'retry-after', 'cf-ray'];
const ENV_REMOVIDAS = [
  'PROXY_CF_TOKEN', 'CLOUDFLARE_API_TOKEN', 'CF_API_TOKEN', 'CLOUDFLARE_API_KEY', 'CF_API_KEY',
  'CLOUDFLARE_EMAIL', 'CF_EMAIL', 'CLOUDFLARE_API_BASE_URL', 'CF_API_BASE_URL',
  'CLOUDFLARE_API_HEADERS', 'CLOUDFLARE_COMPLIANCE_REGION', 'WRANGLER_CI_MATCH_TAG',
];

// Derivada do wrangler WRANGLER_VERSAO (README.md ao lado); fora desta lista, tudo é recusado.
export function regras(perfil, conta) {
  const a = `/accounts/${conta}`;
  const w = `${a}/workers/scripts/${WORKER}`;
  if (perfil === 'upload') {
    return [
      { metodo: 'GET', caminho: `${a}/workers/services/${WORKER}`, query: [] },
      { metodo: 'GET', caminho: `${w}/secrets`, query: [] },
      { metodo: 'GET', caminho: `${a}/workers/workers/${WORKER}/versions`, query: ['page', 'per_page'] },
      { metodo: 'GET', caminho: `${a}/workers/workers/${WORKER}/versions/latest`, query: [] },
      { metodo: 'GET', caminho: `${w}/deployments`, query: [] },
      { metodo: 'POST', caminho: `${w}/assets-upload-session`, query: [] },
      { metodo: 'POST', caminho: `${a}/workers/assets/upload`, query: ['base64'], jwt: true },
      { metodo: 'POST', casa: (p) => new RegExp(`^${a}/workers/assets/upload/[0-9a-f]{32}$`).test(p), query: [], jwt: true },
      { metodo: 'POST', caminho: `${w}/versions`, query: ['bindings_inherit'], unico: 'post-versao', guardaId: ARQUIVO_VERSAO },
      { metodo: 'GET', caminho: `${a}/workers/workers/${WORKER}`, query: [] },
    ];
  }
  if (perfil === 'r2') {
    const base = `${a}/r2/buckets/${BUCKET_PRIVADO}/objects/`;
    return [{
      metodo: 'GET',
      casa: (p) => p.startsWith(base) && /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/.test(p.slice(base.length)),
      query: [],
    }];
  }
  throw new Error(`perfil desconhecido: ${perfil}`);
}

const corpoErro = (mensagem) => JSON.stringify({
  success: false, errors: [{ code: 99403, message: mensagem }], messages: [], result: null,
});

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    const partes = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > LIMITE_CORPO) { reject(new Error('corpo acima do limite')); req.destroy(); return; }
      partes.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(partes)));
    req.on('error', reject);
  });
}

function iguais(a, b) {
  const x = Buffer.from(a || '');
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function criaProxy({ perfil, conta, token, upstream = UPSTREAM_PADRAO, registro, estado, timeoutMs = 300000, log = (l) => process.stderr.write(`${l}\n`) }) {
  if (!/^[0-9a-f]{32}$/.test(conta || '')) throw new Error('CLOUDFLARE_ACCOUNT_ID precisa ter 32 hex');
  if (!token) throw new Error('token real ausente');
  const lista = regras(perfil, conta);
  const chave = randomBytes(32).toString('hex');
  const destino = new URL(upstream);
  const cliente = destino.protocol === 'https:' ? https : http;
  const recusas = [];
  if (estado) mkdirSync(estado, { recursive: true, mode: 0o700 });

  const registra = (metodo, alvo, status, motivo, nota) => {
    const linha = `${new Date().toISOString()} ${metodo} ${alvo.split(conta).join('<conta>')} -> ${status}${motivo ? ` RECUSADO: ${motivo}` : ''}${nota ? ` ${nota}` : ''}`;
    log(`[proxy-api] ${linha}`);
    if (registro) appendFileSync(registro, `${linha}\n`, { mode: 0o600 });
  };

  // Grava o ID antes de devolver a resposta: o resumo do run o tem mesmo que o cliente a perca.
  const guardaId = (arquivo, resposta) => {
    let id;
    try { id = JSON.parse(resposta.toString('utf8'))?.result?.id; } catch { id = undefined; }
    if (typeof id !== 'string' || !/^[0-9A-Za-z-]{1,64}$/.test(id)) return 'versão sem id na resposta';
    try {
      writeFileSync(path.join(estado, arquivo), `${id}\n`, { flag: 'wx', mode: 0o600 });
    } catch (error) {
      return `versão ${id} não gravada (${error.code || error.message})`;
    }
    return `versão ${id}`;
  };

  const server = http.createServer(async (req, res) => {
    const metodo = req.method;
    const alvo = req.url || '';
    const responde = (status, corpo, cabecalhos = { 'content-type': 'application/json' }) => {
      res.writeHead(status, cabecalhos);
      res.end(corpo);
    };
    const recusa = (motivo) => {
      recusas.push(`${metodo} ${alvo.split(conta).join('<conta>')}: ${motivo}`);
      registra(metodo, alvo, 403, motivo);
      req.resume();
      responde(403, corpoErro(`recusado pelo proxy do cf-staging-version: ${motivo}`));
    };

    let url;
    try { url = new URL(alvo, 'http://proxy.local'); } catch { recusa('URL inválida'); return; }
    if (!alvo.startsWith(`${PREFIXO}/`) || alvo.includes('%') || alvo.includes('\\') || alvo.includes('#')) { recusa('caminho fora do formato'); return; }
    const caminho = url.pathname.slice(PREFIXO.length);
    if (caminho.split('/').some((s) => s === '.' || s === '..') || url.pathname !== alvo.split('?')[0]) { recusa('caminho não canônico'); return; }
    const regra = lista.find((r) => r.metodo === metodo && (r.casa ? r.casa(caminho) : r.caminho === caminho));
    if (!regra) { recusa('fora da lista'); return; }
    const chaves = [...url.searchParams.keys()];
    const bruta = alvo.includes('?') ? alvo.slice(alvo.indexOf('?') + 1) : null;
    if (bruta !== null && bruta.split('&').some((p) => !/^[^=]+=[^=]*$/.test(p))) { recusa('query fora da lista'); return; }
    if (chaves.some((k) => !regra.query.includes(k)) || new Set(chaves).size !== chaves.length) { recusa('query fora da lista'); return; }

    const auth = req.headers.authorization;
    let authIda;
    if (regra.jwt) {
      if (!auth || !auth.startsWith('Bearer ') || iguais(auth, `Bearer ${chave}`)) { recusa('upload de asset sem JWT da sessão'); return; }
      authIda = auth;
    } else {
      if (!iguais(auth, `Bearer ${chave}`)) { recusa('chave do proxy ausente ou errada'); return; }
      authIda = `Bearer ${token}`;
    }

    if (regra.unico) {
      try {
        const fd = openSync(path.join(estado, regra.unico), 'wx');
        writeSync(fd, `${new Date().toISOString()}\n`);
        closeSync(fd);
      } catch (error) {
        recusa(error.code === 'EEXIST' ? 'segundo POST de versão nesta execução' : `marcador de POST único indisponível (${error.code || error.message})`);
        return;
      }
    }

    let corpo;
    try { corpo = await lerCorpo(req); } catch (error) {
      registra(metodo, alvo, 413, null);
      responde(413, corpoErro(error.message));
      return;
    }

    const cabecalhos = { authorization: authIda, 'content-length': String(corpo.length) };
    for (const nome of CABECALHOS_IDA) if (req.headers[nome] !== undefined) cabecalhos[nome] = req.headers[nome];
    const base = destino.pathname.replace(/\/+$/, '');
    const ida = cliente.request({
      protocol: destino.protocol,
      hostname: destino.hostname,
      port: destino.port || undefined,
      method: metodo,
      path: `${base}${caminho}${url.search}`,
      headers: cabecalhos,
      timeout: timeoutMs,
    }, (volta) => {
      const partes = [];
      volta.on('data', (c) => partes.push(c));
      volta.on('end', () => {
        const fora = {};
        for (const nome of CABECALHOS_VOLTA) if (volta.headers[nome] !== undefined) fora[nome] = volta.headers[nome];
        const resposta = Buffer.concat(partes);
        const nota = regra.guardaId && volta.statusCode >= 200 && volta.statusCode < 300 ? guardaId(regra.guardaId, resposta) : null;
        registra(metodo, alvo, volta.statusCode, null, nota);
        responde(volta.statusCode, resposta, fora);
      });
      volta.on('error', () => { registra(metodo, alvo, 502, null); responde(502, corpoErro('resposta do upstream interrompida')); });
    });
    ida.on('timeout', () => ida.destroy(Object.assign(new Error('timeout'), { code: 'TIMEOUT' })));
    ida.on('error', (error) => {
      const status = error.code === 'TIMEOUT' ? 504 : 502;
      registra(metodo, alvo, status, null);
      if (!res.headersSent) responde(status, corpoErro(`upstream: ${error.code || error.message}`));
    });
    ida.end(corpo);
  });

  return {
    server,
    chave,
    recusas,
    escuta: () => new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => resolve(server.address().port));
    }),
    fecha: () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(() => resolve()); }),
  };
}

function args(argv) {
  const fim = argv.indexOf('--');
  if (fim < 0 || fim === argv.length - 1) throw new Error('uso: proxy-api.mjs --perfil=... --registro=... --estado=... -- <comando...>');
  const opcoes = Object.fromEntries(argv.slice(0, fim).map((a) => {
    const m = /^--([a-z-]+)=(.*)$/.exec(a);
    if (!m) throw new Error(`argumento inválido: ${a}`);
    return [m[1], m[2]];
  }));
  return { opcoes, comando: argv.slice(fim + 1) };
}

async function main() {
  if (process.argv[2] === '--versao-wrangler') { process.stdout.write(`${WRANGLER_VERSAO}\n`); return; }
  process.umask(0o077);
  const { opcoes, comando } = args(process.argv.slice(2));
  for (const k of ['perfil', 'registro', 'estado']) if (!opcoes[k]) throw new Error(`--${k} é obrigatório`);
  const conta = process.env.CLOUDFLARE_ACCOUNT_ID;
  const proxy = criaProxy({
    perfil: opcoes.perfil,
    conta,
    token: process.env.PROXY_CF_TOKEN,
    upstream: opcoes.upstream || UPSTREAM_PADRAO,
    registro: opcoes.registro,
    estado: opcoes.estado,
    timeoutMs: opcoes['timeout-ms'] ? Number(opcoes['timeout-ms']) : undefined,
  });
  const porta = await proxy.escuta();
  const env = { ...process.env };
  for (const k of ENV_REMOVIDAS) delete env[k];
  Object.assign(env, {
    CLOUDFLARE_API_BASE_URL: `http://127.0.0.1:${porta}${PREFIXO}`,
    CLOUDFLARE_API_TOKEN: proxy.chave,
    CLOUDFLARE_ACCOUNT_ID: conta,
    WRANGLER_SEND_METRICS: 'false',
  });
  const filho = spawn(comando[0], comando.slice(1), { stdio: 'inherit', env });
  for (const sinal of ['SIGINT', 'SIGTERM']) process.on(sinal, () => filho.kill(sinal));
  const codigo = await new Promise((resolve) => {
    filho.on('error', (error) => { process.stderr.write(`[proxy-api] comando não iniciou: ${error.message}\n`); resolve(127); });
    filho.on('exit', (c, s) => resolve(c ?? (s ? 128 : 1)));
  });
  await proxy.fecha();
  for (const r of proxy.recusas) process.stderr.write(`::error::proxy da API recusou ${r}\n`);
  process.exit(codigo !== 0 ? codigo : proxy.recusas.length ? 3 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((error) => { process.stderr.write(`::error::proxy-api: ${error.message}\n`); process.exit(2); });
}
