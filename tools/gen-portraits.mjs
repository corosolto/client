#!/usr/bin/env node
// STUDIO_PACK_ROOT=… node tools/eval/serve.mjs 8123
// BASE=http://127.0.0.1:8123 sh tools/eval/with-browser-lock.sh node tools/gen-portraits.mjs [id ...]
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import './eval/three-node.mjs';
import { portraitEvidence, portraitFormats } from './eval/portrait-formats.mjs';
import { CHARACTER_RELEASES } from '../public/js/data/content-releases.js';

globalThis.location ||= { search: '' };
globalThis.localStorage ||= { getItem: () => null };
const { charWeapon } = await import('../public/js/characters.js');
const base = process.env.BASE || 'http://127.0.0.1:8123';
const proofs = process.env.PORTRAIT_PROOFS || '/tmp/csbr-portrait-proofs';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

const bustAdjustments = {
  'bebezao-de-feira': { mira: 0.13, zoom: 1.08 },
  'boneca-da-cristaleira': { mira: 0.14, zoom: 1.08 },
  'boneco-falante-87': { mira: 0.10, zoom: 1.08 },
  'coelho-pascoa-shopping': { mira: 0.16, zoom: 1.10 },
  nanica: { mira: 0.15, zoom: 1.12 },
  'teletreco-antenao': { mira: 0.12, zoom: 1.10 },
  'teletreco-fora-do-ar': { mira: 0.06, zoom: 1.08 },
};

const approvedCrop = {
  'teletreco-sinal-fraco': { left: 12, top: 34, side: 192 },
  dracula: { left: 36, top: 54, side: 158 },
};

function cameraFor(id, shot) {
  const bust = shot === 'busto';
  if (bust && id === 'dracula') return { yaw: -25, fov: 32 };
  if (bust && id === 'chupa-cabra') return { yaw: 20, fov: 30, dist: 1.77, mira: -0.015, alvox: -0.028, fit: 'legacy' };
  if (bust && id === 'teletreco-sinal-fraco') return { yaw: 20, fov: 30, zoom: 1.45, mira: -0.24, fit: 'legacy' };
  return { yaw: 20, fov: bust ? 30 : 34, ...(bust ? bustAdjustments[id] : null) };
}

async function capture(page, id, format) {
  const { width, height, shot } = format;
  const camera = cameraFor(id, shot);
  const weapon = charWeapon(id);
  const query = new URLSearchParams({
    id, wpn: weapon, w: width * 2, h: height * 2, shot, pose: 'idle', bg: 'alpha',
    light: 'retrato', q: 'low', exp: '1.1', ...camera,
  });
  await page.goto(`${base}/charvideo.html?${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.CHARVID?.ready, null, { timeout: 30000 });
  const result = await page.evaluate(() => {
    const { id, weapon, studio, framing, grab, reset } = window.CHARVID;
    reset();
    return { id, weapon, studio, framing, url: grab() };
  });
  const { studio, framing } = result;
  if (result.id !== id || result.weapon !== weapon || studio?.manifestSha256 !== CHARACTER_RELEASES[id].manifestSha256 || !/^[a-f0-9]{64}$/.test(studio?.modelSha256)) {
    throw new Error('captura sem a origem fixada no manifesto');
  }
  const { manifestSha256, modelSha256 } = studio;
  const png = Buffer.from(result.url.split(',')[1], 'base64');
  const source = `${format.name}-${modelSha256}.png`;
  const crop = shot === 'busto' ? approvedCrop[id] : undefined;
  const webp = await compose(png, format, crop);
  return { png, webp, source, meta: { id, char: id, weapon, manifestSha256, modelSha256, ...camera, dist: framing.distance, alvo: framing.targetY, exp: 1.1, crop, sha256: sha(webp), sourceSha256: sha(png), source } };
}

async function compose(png, { width, height, quality, name }, crop) {
  const image = sharp(png);
  if (crop) {
    const scale = width / 128;
    image.extract({ left: crop.left * scale, top: crop.top * scale, width: crop.side * scale, height: crop.side * scale });
  }
  const { data, info } = await image.resize(width, height).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alpha = Buffer.alloc(width * height);
  for (let i = 0; i < alpha.length; i++) {
    const offset = i * 4;
    alpha[i] = data[offset + 3];
    const peak = Math.max(data[offset], data[offset + 1], data[offset + 2]);
    const level = Math.round(peak / 51) * 51;
    const gain = peak ? 0.75 + 0.25 * level / peak : 1;
    for (let channel = 0; channel < 3; channel++) data[offset + channel] *= gain;
  }
  const { data: spread, info: mask } = await sharp(alpha, { raw: { width, height, channels: 1 } }).dilate(2).raw().toBuffer({ resolveWithObject: true });
  const background = Buffer.alloc(width * height * 3);
  for (let i = 0; i < alpha.length; i++) {
    const radius = Math.min(1, Math.hypot((i % width) / width - 0.5, Math.floor(i / width) / height - 0.5) * 1.42);
    const outline = 0.6 * spread[i * mask.channels] / 255;
    const shade = 26 - 15 * radius;
    const color = name === 'card' ? [21, 19, 22] : [shade, shade, shade];
    for (let c = 0; c < 3; c++) background[i * 3 + c] = color[c] * (1 - outline) + 20 * outline;
  }
  return sharp(background, { raw: { width, height, channels: 3 } })
    .composite([{ input: data, raw: info }]).webp({ quality }).toBuffer();
}

async function generate(browser, id) {
  if (!Object.hasOwn(CHARACTER_RELEASES, id)) throw new Error('personagem fora do manifesto');
  const page = await browser.newPage();
  let pageError;
  page.on('pageerror', error => { pageError = error; });
  const captures = [];
  try {
    for (const format of portraitFormats) captures.push(await capture(page, id, format));
  } catch (error) {
    throw pageError || error;
  } finally {
    await page.close();
  }

  const dir = join(portraitEvidence, id);
  const proof = join(proofs, id);
  await mkdir(dir, { recursive: true });
  await mkdir(proof, { recursive: true });
  await mkdir('public/img/chars-body', { recursive: true });
  const data = new Date().toISOString();
  const recibo = { id, data, formats: {} };
  const panels = [];
  for (const [index, format] of portraitFormats.entries()) {
    const { png, webp, source, meta } = captures[index];
    const path = format.path(id);
    recibo.formats[format.name] = { ...meta, path };
    await writeFile(path, webp);
    await writeFile(join(dir, source), png);
    if (format.name === 'card') await writeFile(`${path}.json`, JSON.stringify({ ...meta, data }, null, 2) + '\n');
    panels.push({
      input: await sharp(webp).resize(256, 384, { fit: 'contain', background: '#111' }).png().toBuffer(),
      left: index * 256, top: 0,
    });
  }
  await writeFile(join(dir, 'recibo.json'), JSON.stringify(recibo, null, 2) + '\n');
  await sharp({ create: { width: 1024, height: 384, channels: 3, background: '#111' } })
    .composite(panels).png().toFile(join(proof, 'prova.png'));
  console.log(`${id}: ${proof}/prova.png`);
}

const requested = process.argv.slice(2);
const ids = requested.length ? requested : Object.keys(CHARACTER_RELEASES);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  for (const id of ids) {
    try {
      await generate(browser, id);
    } catch (error) {
      console.error(`${id}: ${error.message}`);
      process.exitCode = 1;
    }
  }
} finally {
  await browser.close();
}
