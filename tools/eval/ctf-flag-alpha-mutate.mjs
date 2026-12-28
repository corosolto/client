/* ctf-flag-alpha-mutate.mjs — mutante da régua do desfiado da bandeira CTF
   (ctf-flag-alpha-check.mjs). Muda a FONTE executada: cópia de public/js/game.js
   sem o `alphaTest: 0.5` do pano, imports relativos resolvidos pra file://, em
   artifacts/ — nada do checkout é sobrescrito. Esperado: KILLED, com texels pretos
   > 0 em toda bandeira de todo mapa. O material vivo não é tocado: a régua lê o fonte. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const SRC = 'public/js/game.js';
const OUT = 'artifacts/ctf-flag-alpha';
mkdirSync(OUT, { recursive: true });
const source = readFileSync(SRC, 'utf8');
const MATERIAL_DA_BANDEIRA = /(new THREE\.Mesh\(\s*new THREE\.PlaneGeometry\(\s*1\.7\s*,\s*1\.05\s*,\s*6\s*,\s*3\s*\)\s*,\s*new THREE\.MeshBasicMaterial\(\s*)(\{[^{}]*\})(?=\s*\)\s*\))/g;
if ([...source.matchAll(MATERIAL_DA_BANDEIRA)].length !== 1)
  throw new Error('material do pano não localizado de forma única — mutante impossível');

const file = resolve(`${OUT}/opaca.mjs`);
const opaca = source.replace(MATERIAL_DA_BANDEIRA, '$1{ ...$2, transparent: false, alphaTest: 0 }');
writeFileSync(file, opaca.replace(/from (['"])(\.\.?\/[^'"\n]+)\1/g,
  (_, q, p) => `from ${q}${pathToFileURL(resolve(dirname(SRC), p)).href}${q}`));

const run = spawnSync(process.execPath, ['tools/eval/ctf-flag-alpha-check.mjs', `--game-module=${file}`], { encoding: 'utf8' });
writeFileSync(`${OUT}/opaca.log`, run.stdout + run.stderr);
const falhas = run.stdout.split('\n').filter((l) => l.startsWith('  ✗ ')).map((l) => l.slice(4));
const F1 = /^CTF-F1 (\S+): (\d+)\/(\d+) bandeiras com material opaco desenham (\d+) texels pretos/;
const f1 = falhas.map((f) => F1.exec(f)).filter(Boolean);
const ok = run.status === 1 && f1.length > 0 && f1.length === falhas.length
  && new Set(f1.map((m) => m[1])).size === f1.length
  && f1.every((m) => m[2] === m[3] && Number(m[4]) > 0);
console.log(`opaca ${ok ? 'KILLED' : 'SURVIVED'} (rc=${run.status}) ${JSON.stringify(falhas)}`);
process.exit(ok ? 0 : 1);
