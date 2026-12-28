import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('os pacotes públicos seguem a origem validada', async () => {
  const { spawnSync } = await import('node:child_process');
  for (const repo of ['corosolto/client', 'corosolto/game', '', 'fork/game', 'corosolto/other']) {
    const env = { ...process.env, GAME_REPO: repo };
    const r = spawnSync(process.execPath, ['scripts/game-repo.mjs'], { env, encoding: 'utf8' });
    if (repo === 'corosolto/client' || repo === 'corosolto/game') {
      assert.equal(r.status, 0);
      assert.equal(r.stdout.trim(), repo);
    } else {
      assert.notEqual(r.status, 0);
      assert.match(r.stderr, /GAME_REPO inválido/);
    }
  }
  for (const pacote of ['audio', 'decals']) {
    const fonte = readFileSync('scripts/fetch-' + pacote + '.sh', 'utf8');
    assert.match(fonte, /GAME_REPO="\$\(node scripts\/game-repo\.mjs\)"/);
    assert.ok(fonte.includes('https://github.com/$GAME_REPO/releases/download/'));
  }
});

test('o contexto do Actions acompanha a mudança sem configurar GAME_REPO', async () => {
  const { spawnSync } = await import('node:child_process');
  for (const contexto of ['corosolto/client', 'corosolto/game', 'fulano/client', 'outro/game', '']) {
    const env = { ...process.env, GITHUB_REPOSITORY: contexto };
    delete env.GAME_REPO;
    const r = spawnSync(process.execPath, ['scripts/game-repo.mjs'], { env, encoding: 'utf8' });
    assert.equal(r.status, 0);
    assert.equal(r.stdout.trim(), contexto === 'corosolto/game' ? contexto : 'corosolto/client');
  }
});
