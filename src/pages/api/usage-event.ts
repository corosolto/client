import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { recordUsage } from '../../lib/usage-script.mjs';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  await recordUsage(request, env);
  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
};
