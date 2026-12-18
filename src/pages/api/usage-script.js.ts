import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { usageBindings, usageScript } from '../../lib/usage-script.mjs';

export const prerender = false;

export const GET: APIRoute = ({ request }) => new Response(
  usageBindings(env, new URL(request.url)) ? usageScript : null,
  {
    headers: {
      'cache-control': 'no-store',
      'content-type': 'application/javascript; charset=utf-8',
      'cross-origin-resource-policy': 'same-origin',
      'x-content-type-options': 'nosniff',
    },
  },
);
