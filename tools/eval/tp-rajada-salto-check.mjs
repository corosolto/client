// Mutante da TPR5a: tira a restauração dos braços antes do mixer; o salto volta e a TPR5a tem que reprovar.
// Mede com a awp: na ak o salto fica em 1,42 cm, abaixo do teto de 2 cm da TPR5a.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
const modo = process.argv[2];
if (modo === '--rodar' || modo === '--rodar-limpo') {
  process.env.TPR_ARMA = 'awp';
  const alvo = new URL('../../public/js/glbchars.js', import.meta.url).href;
  const antes = 'for (const [bone, pose] of this._tpFrontPose) bone.quaternion.copy(pose);';
  if (modo === '--rodar') registerHooks({ load(url, contexto, seguinte) {
    if (url !== alvo) return seguinte(url, contexto);
    const src = fs.readFileSync(new URL(url), 'utf8');
    if (src.split(antes).length !== 2) throw new Error('âncora ausente ou ambígua');
    return { format: 'module', source: src.replace(antes, ''), shortCircuit: true };
  } });
  process.argv.length = 2;
  await import('./tp-rajada-check.mjs');
} else {
  const tpr5a = (qual) => {
    const r = spawnSync(process.execPath, ['--no-warnings', process.argv[1], qual], { encoding: 'utf8' });
    return { linha: r.stdout.split('TPR5a')[1]?.split('TPR5b')[0] || '', erro: r.stderr.slice(-400) };
  };
  const limpo = tpr5a('--rodar-limpo'), mutado = tpr5a('--rodar');
  const passa = limpo.linha.includes('PASSA'), pego = mutado.linha.includes('FALHA');
  if (!passa) console.log(`TPR5a reprovou sem mutação\n${limpo.linha}${limpo.erro}`);
  console.log(pego ? 'mutante salto pego na TPR5a' : `MUTANTE salto PASSOU na TPR5a\n${mutado.erro}`);
  process.exit(passa && pego ? 0 : 1);
}
