// Mutante da TPR5a: tira a restauração dos braços antes do mixer; o salto volta e a TPR5a tem que reprovar.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
if (process.argv[2] === '--rodar') {
  const alvo = new URL('../../public/js/glbchars.js', import.meta.url).href;
  const antes = 'for (const [bone, pose] of this._tpFrontPose) bone.quaternion.copy(pose);';
  registerHooks({ load(url, contexto, seguinte) {
    if (url !== alvo) return seguinte(url, contexto);
    const src = fs.readFileSync(new URL(url), 'utf8');
    if (src.split(antes).length !== 2) throw new Error('âncora ausente ou ambígua');
    return { format: 'module', source: src.replace(antes, ''), shortCircuit: true };
  } });
  process.argv.length = 2;
  await import('./tp-rajada-check.mjs');
} else {
  const r = spawnSync(process.execPath, ['--no-warnings', process.argv[1], '--rodar'], { encoding: 'utf8' });
  const linha = r.stdout.split('TPR5a')[1]?.split('TPR5b')[0] || '';
  const pego = linha.includes('FALHA');
  console.log(pego ? 'mutante salto pego na TPR5a' : `MUTANTE salto PASSOU na TPR5a\n${r.stderr.slice(-400)}`);
  process.exit(pego ? 0 : 1);
}
