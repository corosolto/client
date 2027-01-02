/* Origem dos pacotes do Studio: produção e previews usam a origem pública; desenvolvimento usa /packs/ local.
   ?packorigin=cdn|local força um dos dois. Contrato: docs/studio-character-release.md. */
export const STUDIO_PACK_CDN_ORIGIN = 'https://assets.corosolto.com.br';
export const STUDIO_PACK_PREFIX = '/packs/';

// localhost, loopback, 0.0.0.0, rede privada (celular na LAN) e *.local: o dev server serve /packs/.
const HOST_LOCAL = /^(?:localhost|\[::1\]|::1|0\.0\.0\.0|127(?:\.\d{1,3}){3}|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}|[a-z0-9-]+\.local)$/i;

/* `loc` é a location da página, passada por quem a tem (a view). Sem ela (arnês, CLI) a origem
   fica vazia: /packs/ local. `estrito` é para quem TEM página e não pode adivinhar: daí, `loc`
   ausente é erro na abertura, não um /packs/ local silencioso em produção. */
export function studioPackOrigin(loc, { estrito = false } = {}) {
  if (loc == null) {
    if (estrito) throw new Error('studio_pack_origin_sem_location: passe a location da página (docs/studio-character-release.md)');
    return '';
  }
  let forcado = null;
  try { forcado = new URLSearchParams(loc.search || '').get('packorigin'); } catch { /* sem search */ }
  if (forcado === 'cdn') return STUDIO_PACK_CDN_ORIGIN;
  if (forcado === 'local') return '';
  const host = typeof loc.hostname === 'string' ? loc.hostname : '';
  return !host || HOST_LOCAL.test(host) ? '' : STUDIO_PACK_CDN_ORIGIN;
}

// Só caminho /packs/... ganha a origem; URL absoluta (régua, sonda) passa intacta.
export function studioPackUrl(path, loc, opcoes) {
  if (typeof path !== 'string' || !path.startsWith(STUDIO_PACK_PREFIX)) return path;
  return `${studioPackOrigin(loc, opcoes)}${path}`;
}
