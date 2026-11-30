export const portraitEvidence = 'tools/eval/asset-evidence/retratos';

export const portraitFormats = [
  { name: 'avatar', width: 256, height: 256, quality: 85, shot: 'busto', path: id => `public/img/chars/avatars/${id}.webp` },
  { name: 'hero', width: 512, height: 512, quality: 88, shot: 'busto', path: id => `public/img/chars-hero/${id}.webp` },
  { name: 'card', width: 360, height: 463, quality: 85, shot: 'corpo', path: id => `public/img/chars/${id}.webp` },
  { name: 'corpo', width: 1024, height: 1536, quality: 88, shot: 'corpo', path: id => `public/img/chars-body/${id}.webp` },
];
