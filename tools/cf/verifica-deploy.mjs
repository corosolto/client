#!/usr/bin/env node
/* Prova pós-deploy do Worker (cf-staging-deploy.yml e cf-prod-deploy.yml). A paridade de headers
   (cf-paridade-check) não enxerga conteúdo: o staging passou dias "sem divergência" servindo o
   pacote de áudio público no lugar do privado e sem nenhum dos 63 viewmodels. Aqui cada deploy
   cobra, contra o host publicado:
     D1  `/` responde 200 e grava o commit do build (window.__CS_BUILD.sha = --sha)
     D2  /audio/manifest.json publicado é byte a byte o do dist/client deste build
     D3  todo viewmodel do manifesto versionado responde 200 com o tamanho e o sha256 do corpo dele

   Uso: node tools/cf/verifica-deploy.mjs --base=https://csb-staging.<sub>.workers.dev --sha=<40 hex>
        [--dist=dist/client] [--sem-viewmodel]  (--sem-viewmodel: Worker sem binding PRIVADO)
        [--manifesto-esperado=<json>]  (o conjunto de D3 precisa ser igual ao dele)
   Só manifestos, sem pedido: node tools/cf/verifica-deploy.mjs --so-manifestos --manifesto=<json> --manifesto-esperado=<json> */
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const LIMITE_VM = 1024 * 1024;
const LIMITE_AUDIO = 8 * 1024 * 1024;
const CAMINHO_VM = /^[A-Za-z0-9_][A-Za-z0-9._-]*(\/[A-Za-z0-9_][A-Za-z0-9._-]*)*$/;

function leLimitado(arquivo, limite) {
  const { size } = statSync(arquivo);
  if (size > limite) throw new Error(`${arquivo} tem ${size} B, acima do limite de ${limite} B`);
  return readFileSync(arquivo);
}

/* `count` e `totalBytes` vêm do mesmo manifesto (scripts/upload-viewmodels.mjs): provam só que ele
   é coerente, não que cobre o pacote. Quem define o conjunto é --manifesto-esperado, quando o
   manifesto vem do commit verificado. Lista vazia nunca vira D3 aprovado. */
export function validaManifestoVm(m) {
  const erro = (msg) => { throw new Error(`manifesto de viewmodels inválido: ${msg}`); };
  if (!m || typeof m !== 'object' || Array.isArray(m) || !Array.isArray(m.files)) erro('sem a lista files');
  if (!m.files.length) erro('lista files vazia');
  if (m.count !== m.files.length) erro(`count ${m.count} para ${m.files.length} entradas`);
  const vistos = new Set();
  let total = 0;
  for (const f of m.files) {
    if (!f || typeof f !== 'object' || typeof f.path !== 'string' || f.path.length > 200 || !CAMINHO_VM.test(f.path)) erro(`caminho fora do formato: ${JSON.stringify(f?.path)}`);
    if (vistos.has(f.path)) erro(`caminho repetido: ${f.path}`);
    vistos.add(f.path);
    if (typeof f.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(f.sha256)) erro(`sha256 fora do formato em ${f.path}`);
    if (!Number.isSafeInteger(f.bytes) || f.bytes <= 0) erro(`bytes fora do formato em ${f.path}`);
    total += f.bytes;
  }
  if (m.totalBytes !== total) erro(`totalBytes ${m.totalBytes} para ${total} B nas entradas`);
  return m.files;
}

// Mesmo conjunto de caminhos, com o mesmo sha256 e tamanho em cada um.
export function confereMesmoConjunto(doBuild, esperado) {
  const chave = (f) => `${f.sha256} ${f.bytes}`;
  const a = new Map(doBuild.map((f) => [f.path, chave(f)]));
  const b = new Map(esperado.map((f) => [f.path, chave(f)]));
  const faltam = [...b.keys()].filter((p) => !a.has(p));
  const sobram = [...a.keys()].filter((p) => !b.has(p));
  const mudam = [...b.keys()].filter((p) => a.has(p) && a.get(p) !== b.get(p));
  if (faltam.length || sobram.length || mudam.length) {
    const lista = (n, xs) => (xs.length ? [`${n} ${xs.length} (${xs.slice(0, 3).join(', ')})`] : []);
    throw new Error(`manifesto de viewmodels do build difere do esperado: ${[...lista('faltam', faltam), ...lista('sobram', sobram), ...lista('mudam', mudam)].join('; ')}`);
  }
}

// Sem nenhum pedido: o manifesto de viewmodels precisa ser válido e ter o conjunto do esperado.
export function conferirManifestos({ manifestPath, manifestoEsperado }) {
  const leVm = (arquivo) => validaManifestoVm(JSON.parse(leLimitado(arquivo, LIMITE_VM).toString('utf8')));
  const files = leVm(manifestPath);
  if (manifestoEsperado !== undefined) confereMesmoConjunto(files, leVm(manifestoEsperado));
  return files;
}

export async function verificarDeploy({
  base,
  sha,
  dist = 'dist/client',
  semViewmodel = false,
  manifestPath = 'tools/viewmodels/vm-assets.manifest.json',
  manifestoEsperado,
  fetchImpl = fetch,
  log = console.log,
}) {
  const BASE = (base || '').replace(/\/+$/, '');
  if (!/^https:\/\//.test(BASE) || !/^[a-f0-9]{40}$/.test(sha || '')) {
    throw new Error('uso: --base=https://<host> --sha=<commit de 40 hex>');
  }

  const local = leLimitado(path.join(dist, 'audio/manifest.json'), LIMITE_AUDIO);
  if (semViewmodel && manifestoEsperado !== undefined) throw new Error('--manifesto-esperado e --sem-viewmodel não combinam');
  const files = semViewmodel ? [] : conferirManifestos({ manifestPath, manifestoEsperado });

  const falhas = [];
  const check = (ok, id, msg) => { log(`${ok ? 'PASS' : 'FAIL'} ${id} ${msg}`); if (!ok) falhas.push(id); };
  const pega = async (url, init = {}) => {
    for (let tentativa = 1; ; tentativa += 1) {
      try {
        return await fetchImpl(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(30000) });
      } catch (erro) {
        if (tentativa >= 3) throw erro;
        await new Promise((resolve) => setTimeout(resolve, tentativa * 2000));
      }
    }
  };

  const home = await pega(`${BASE}/`);
  const html = await home.text();
  const gravado = /GIT_SHA = "([a-f0-9]*)"/.exec(html)?.[1] ?? '(ausente)';
  check(home.status === 200 && gravado === sha, 'D1', `/ ${home.status}, build ${gravado} (esperado ${sha})`);

  const remoto = await pega(`${BASE}/audio/manifest.json`);
  const corpo = Buffer.from(await remoto.arrayBuffer());
  check(remoto.status === 200 && sha256(corpo) === sha256(local), 'D2',
    `/audio/manifest.json ${remoto.status}, ${sha256(corpo).slice(0, 12)} publicado vs ${sha256(local).slice(0, 12)} do build`);

  if (semViewmodel) {
    log('SKIP D3 --sem-viewmodel');
  } else {
    const ruins = [];
    const fila = [...files];
    await Promise.all(Array.from({ length: 8 }, async () => {
      for (let f = fila.shift(); f; f = fila.shift()) {
        const url = `${BASE}/private-assets/viewmodels/${f.path}?v=${f.sha256.slice(0, 10)}`;
        /* O corpo decide sempre. ETag e content-length podem ser forjados ou apontar para bytes
           corruptos do mesmo tamanho; HEAD sozinho não prova o artefato publicado. */
        const resposta = await pega(url);
        const body = Buffer.from(await resposta.arrayBuffer());
        const valido = resposta.status === 200
          && body.length === f.bytes
          && sha256(body) === f.sha256;
        if (!valido) ruins.push(`${f.path} (${resposta.status}, ${body.length} B, etag ${resposta.headers.get('etag')})`);
      }
    }));
    check(!ruins.length, 'D3', ruins.length
      ? `${ruins.length}/${files.length} viewmodels fora do contrato: ${ruins.slice(0, 4).join('; ')}`
      : `${files.length}/${files.length} viewmodels publicados com tamanho e sha256 do manifesto`);
  }

  return { falhas };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href && process.argv.includes('--so-manifestos')) {
  try {
    const [manifestPath, manifestoEsperado] = [arg('manifesto'), arg('manifesto-esperado')];
    if (!manifestPath || !manifestoEsperado) throw new Error('uso: --so-manifestos --manifesto=<json> --manifesto-esperado=<json>');
    const files = conferirManifestos({ manifestPath, manifestoEsperado });
    console.log(`verifica-deploy: manifesto de viewmodels igual ao esperado (${files.length} entradas)`);
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 2;
  }
} else if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const base = arg('base') || '';
  const sha = arg('sha') || '';
  try {
    const { falhas } = await verificarDeploy({
      base,
      sha,
      dist: arg('dist') || 'dist/client',
      semViewmodel: process.argv.includes('--sem-viewmodel'),
      manifestoEsperado: arg('manifesto-esperado'),
    });
    if (falhas.length) {
      console.error(`verifica-deploy: ${falhas.length} falha(s) em ${base}: ${falhas.join(', ')}`);
      process.exitCode = 1;
    } else {
      console.log(`verifica-deploy: ${base.replace(/\/+$/, '')} conforme`);
    }
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 2;
  }
}
