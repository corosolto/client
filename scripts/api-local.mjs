/* Destino da API no servidor de desenvolvimento. PUBLIC_API_BASE do ambiente vence; sem ela, sobe
   o backend de mentira em loopback. O [vars] do wrangler.toml só vale para o que é publicado. */
import { subirBackendLocal } from './backend-local.mjs';

export function apiLocal() {
  let antes = null, backend = null;
  return {
    name: 'corosolto:api-local',
    hooks: {
      'astro:config:setup': async ({ command, updateConfig, logger }) => {
        if (command !== 'dev') return;
        antes = { ...process.env };
        if (!antes.PUBLIC_API_BASE) backend = await subirBackendLocal();
        const destino = antes.PUBLIC_API_BASE || backend.url;
        updateConfig({ vite: { define: { __API_DEV__: JSON.stringify(destino) } } });
        logger.info(`API em ${destino}${backend ? ' (backend de mentira)' : ''}`);
      },
      // O adaptador roda antes deste hook e escreve [vars] por cima do ambiente: desfaz.
      'astro:config:done': () => {
        if (!antes) return;
        Object.assign(process.env, antes);
        if (!('PUBLIC_API_BASE' in antes)) delete process.env.PUBLIC_API_BASE;
      },
      'astro:server:done': () => backend?.fechar(),
    },
  };
}
