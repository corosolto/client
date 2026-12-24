// O runner sem apt não derruba o PR: o ffprobe vem do npm, e só com a soma certa.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const SCRIPT = new URL('../scripts/ci/instala-ffmpeg.sh', import.meta.url).pathname;

function roda({ apt, soma }) {
  const dir = mkdtempSync(path.join(tmpdir(), 'ffmpeg-'));
  const falso = (nome, corpo) => { writeFileSync(path.join(dir, nome), `#!/bin/bash\n${corpo}\n`); chmodSync(path.join(dir, nome), 0o755); };
  falso('sudo', `exit ${apt ? 0 : 1}`);
  falso('npm', `touch "${dir}/npm-chamado"
mkdir -p "$3/node_modules/@ffprobe-installer/linux-x64"; echo falso > "$3/node_modules/@ffprobe-installer/linux-x64/ffprobe"`);
  falso('sha256sum', `cat > "${dir}/somas"; exit ${soma ? 0 : 1}`);
  writeFileSync(path.join(dir, 'caminho'), '');
  const r = spawnSync('bash', [SCRIPT], { encoding: 'utf8',
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, RUNNER_TEMP: dir, GITHUB_PATH: path.join(dir, 'caminho') } });
  const saida = { status: r.status, aviso: r.stdout.includes('::warning::'), npm: existsSync(path.join(dir, 'npm-chamado')), caminho: readFileSync(path.join(dir, 'caminho'), 'utf8').trim().split('\n').filter(Boolean) };
  rmSync(dir, { recursive: true, force: true });
  return saida;
}

test('com o apt de pé o npm nem é chamado', () => {
  assert.deepEqual(roda({ apt: true, soma: true }), { status: 0, aviso: false, npm: false, caminho: [] });
});

test('sem apt o ffprobe do npm entra no PATH, com aviso', () => {
  const r = roda({ apt: false, soma: true });
  assert.equal(r.status, 0); assert.ok(r.aviso);
  assert.deepEqual(r.caminho.map((c) => c.split('/').slice(-2).join('/')), ['@ffprobe-installer/linux-x64']);
});

test('binário com a soma errada reprova e não entra no PATH', () => {
  const r = roda({ apt: false, soma: false });
  assert.notEqual(r.status, 0); assert.deepEqual(r.caminho, []);
});
