// Env de RUNTIME para código de servidor: process.env primeiro (Vercel functions;
// Workers nodejs_compat com [vars] e `wrangler secret put`).

import { saidaPara, servidorLocal } from './saida-local.mjs';

// Nunca cai para import.meta.env em segredo: o Astro INLINA
// import.meta.env.<SEGREDO> no bundle no momento do build.
const FALLBACK_PUBLIC: Record<string, string | undefined> = {
  // Fallback estático só para PUBLIC_* (público por definição), por nome:
  // referência ao objeto inteiro embutiria os segredos do build no chunk SSR.
  PUBLIC_API_BASE: import.meta.env.PUBLIC_API_BASE,
};

// Só o servidor de desenvolvimento define (scripts/api-local.mjs); no build é undefined.
declare const __API_DEV__: string | undefined;
const destinoDev = () => (typeof __API_DEV__ === 'string' ? __API_DEV__ : '');

// Base do backend lida por chamada (PUBLIC_API_BASE é [vars] no Workers); mesmo
// default que as rotas usavam quando a env não está configurada.
export const backendUrl = () => destinoDev() || envRuntime('PUBLIC_API_BASE') || 'https://csbrasil-backend-hupd3weo5q-rj.a.run.app';

// O fetch de toda chamada ao backend: servidor local não grava fora do loopback.
export const saidaDoBackend = (request: Request): typeof fetch => saidaPara(request, import.meta.env.DEV);
export const emServidorLocal = (request: Request) => servidorLocal(request, import.meta.env.DEV);

// Vazio conta como não configurado (mesma semântica do `||` que existia nas rotas).
export function envRuntime(name: string): string | undefined {
  const direto = typeof process !== 'undefined' ? process.env?.[name] : undefined;
  if (direto !== undefined && direto !== '') return direto;
  return name.startsWith('PUBLIC_') ? FALLBACK_PUBLIC[name] : undefined;
}
