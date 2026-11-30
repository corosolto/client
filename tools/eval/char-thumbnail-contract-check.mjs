// --mutante=arma-trocada deve reprovar a arma no recibo.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import './three-node.mjs';
import { portraitEvidence, portraitFormats } from './portrait-formats.mjs';
import { CHARACTER_RELEASES } from '../../public/js/data/content-releases.js';

globalThis.location ||= { search: '' };
globalThis.localStorage ||= { getItem: () => null };
const { charWeapon } = await import('../../public/js/characters.js');
const mutate = process.argv.includes('--mutante=arma-trocada');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

async function verify(id, release, format, meta, dir) {
  const { width, height, name } = format;
  const path = format.path(id);
  if (meta.id !== id || meta.path !== path) throw new Error('recibo pertence a outro retrato');
  if (meta.weapon !== charWeapon(id)) throw new Error(`${meta.weapon} no thumbnail, ${charWeapon(id)} no jogo`);
  if (meta.manifestSha256 !== release.manifestSha256) throw new Error('SHA do manifesto divergente');
  if (!/^[0-9a-f]{64}$/.test(meta.modelSha256) || meta.source !== `${name}-${meta.modelSha256}.png`) {
    throw new Error('fonte sem SHA do GLB no nome');
  }
  const webp = readFileSync(path);
  const source = readFileSync(join(dir, meta.source));
  if (digest(webp) !== meta.sha256 || digest(source) !== meta.sourceSha256) throw new Error('SHA do arquivo divergente');
  const image = await sharp(webp).metadata();
  if (image.format !== 'webp' || image.width !== width || image.height !== height) throw new Error('WebP com formato ou resolução divergente');
  const png = await sharp(source).metadata();
  if (png.format !== 'png' || png.width !== width * 2 || png.height !== height * 2 || !png.hasAlpha || png.channels !== 4) throw new Error('fonte deve ser PNG RGBA 2×');
}

const releases = Object.entries(CHARACTER_RELEASES);
for (const [index, [id, release]] of releases.entries()) {
  try {
    const dir = join(portraitEvidence, id);
    const receipt = JSON.parse(readFileSync(join(dir, 'recibo.json'), 'utf8'));
    if (receipt.id !== id || !Number.isFinite(Date.parse(receipt.data))) throw new Error('recibo sem id ou data válida');
    if (mutate && index === 0) receipt.formats.card.weapon = 'svd';
    for (const format of portraitFormats) {
      await verify(id, release, format, receipt.formats[format.name], dir);
    }
  } catch (error) {
    console.error(`✗ ${id}: ${error.message}`);
    process.exitCode = 1;
  }
}
if (!process.exitCode) console.log(`CHAR-THUMBNAIL ✓ ${releases.length} personagens × ${portraitFormats.length} formatos com arma canônica e fonte RGBA 2×`);
