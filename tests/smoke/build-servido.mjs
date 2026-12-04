import { execFileSync } from 'node:child_process';

// Contra host publicado, o roteiro tem de ser o do commit servido; senão o vermelho é do roteiro (#1518).
export const ROTEIRO = ['tests/smoke', 'playwright.smoke.config.mjs'];
export const PRAZO_MS = 15_000;
const LOCAL = /^(127\.0\.0\.1|localhost|0\.0\.0\.0|\[::1\])$/;

export const shaServido = (html) => /GIT_SHA = "([a-f0-9]{40})"/.exec(html)?.[1] || '';

export const gitLocal = {
  temCommit: (sha) => {
    try { execFileSync('git', ['cat-file', '-e', `${sha}^{commit}`], { stdio: 'ignore' }); return true; } catch { return false; }
  },
  difere: (sha, caminhos) => {
    const linhas = (args) => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);
    const novos = linhas(['ls-files', '--others', '--exclude-standard', '--', ...caminhos]);
    return [...linhas(['diff', '--name-only', sha, '--', ...caminhos]), ...novos];
  },
};

export const comandoRestaurar = (sha) => `git restore --source=${sha} -- ${ROTEIRO.join(' ')} && git clean -f -- ${ROTEIRO[0]}`;

export function veredito({ base, html, git }) {
  const host = new URL(base).host;
  if (LOCAL.test(new URL(base).hostname)) return { ok: true, motivo: `${host} é local` };
  const sha = shaServido(html);
  if (!sha) return { ok: true, motivo: `${host} não publica GIT_SHA` };
  if (!git.temCommit(sha)) return { ok: true, motivo: `commit servido ${sha} ausente deste clone` };
  const difere = git.difere(sha, ROTEIRO);
  if (!difere.length) return { ok: true, motivo: `roteiro igual ao build servido ${sha.slice(0, 12)}` };
  return {
    ok: false,
    motivo: `o roteiro do smoke difere do build servido em ${host} (${sha.slice(0, 12)}): ${difere.join(', ')}. `
      + `Isto não é defeito do site: rode o smoke com o roteiro do commit servido `
      + `(${comandoRestaurar(sha)}).`,
  };
}

export async function conferir(base, { fetch: buscar = fetch, git = gitLocal } = {}) {
  if (LOCAL.test(new URL(base).hostname)) return veredito({ base, html: '', git });
  let html = '';
  try { html = await (await buscar(new URL('/', base), { signal: AbortSignal.timeout(PRAZO_MS) })).text(); } catch { /* o próprio smoke reporta host fora do ar */ }
  const v = veredito({ base, html, git });
  if (!v.ok) throw new Error(v.motivo);
  return v;
}

export default async function conferirBuildServido(config) {
  const v = await conferir(config.projects[0].use.baseURL);
  console.log(`[smoke] ${v.motivo}`);
}
