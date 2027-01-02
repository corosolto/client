import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { noTerreno } from '../../public/js/map_invasao_morro_planta.js';
import { MEDIDAS } from '../../public/js/map_invasao_morro_chao.js';
import { MOVEIS } from '../../public/js/map_invasao_morro_moveis.js';

const mutant = process.argv.find(a => a.startsWith('--mutante='))?.slice(10);
if (process.argv.includes('--mutantes')) {
  for (const kind of ['areia', 'tijolos']) {
    const child = spawnSync(process.execPath, [new URL(import.meta.url).pathname, `--mutante=${kind}`], { encoding: 'utf8' });
    if (child.status !== 1 || !child.stdout.includes(`FALHA ${kind}`)) throw Error(`mutante ${kind} não detectado: ${child.status}\n${child.stdout}\n${child.stderr}`);
    console.log(`mutante ${kind}: detectado`);
  }
  for (const [control, marker] of [['nao-aplica', 'mutação não aplicada'], ['sem-alteracao', 'mutação não alterou a fonte'], ['import-quebrado', 'ERR_MODULE_NOT_FOUND']]) {
    const child = spawnSync(process.execPath, [new URL(import.meta.url).pathname, '--mutante=areia', `--controle=${control}`], { encoding: 'utf8' });
    if (child.status === 0 || !child.stderr.includes(marker) || child.stdout.includes('FALHA areia')) throw Error(`controle ${control} não detectado: ${child.status}\n${child.stdout}\n${child.stderr}`);
    console.log(`controle ${control}: recusado`);
  }
  process.exit(0);
}
if (mutant && !['areia', 'tijolos'].includes(mutant)) throw Error(`mutante desconhecido: ${mutant}`);
if (mutant) {
  const file = new URL('../../public/js/map_invasao_morro_moveis.js', import.meta.url), source = await readFile(file, 'utf8');
  const changes = {
    areia: ['[[0, 4, 0.36], [1, 4, 0.35], [2, 4, 0.34]]', '[[0, 4, 0.36], [1, 4, 0.35], [2, 3, 0.34]]'],
    tijolos: ['i < 5; i++) b.caixa(-0.41 + i * 0.295, -0.26', 'i < 4; i++) b.caixa(-0.1 + i * 0.295, -0.26'],
  };
  let [after, before] = changes[mutant];
  if (process.argv.includes('--controle=nao-aplica')) after = '__mutacao_ausente__';
  if (process.argv.includes('--controle=sem-alteracao')) before = after;
  if (source.split(after).length !== 2) throw Error(`mutação não aplicada: ${mutant}`);
  const mutated = source.replace(after, before);
  if (mutated === source) throw Error(`mutação não alterou a fonte: ${mutant}`);
  let changed = mutated.replaceAll(/from '(\.\/[^']+)'/g, (_, relative) => `from '${new URL(relative, file).href}'`);
  if (process.argv.includes('--controle=import-quebrado')) {
    const resolved = new URL('./kit_favela_costura.js', file).href;
    if (!changed.includes(resolved)) throw Error('controle de importação não aplicado');
    changed = changed.replace(resolved, new URL('./__mutante_ausente__.js', file).href);
  }
  MOVEIS[mutant] = (await import(`data:text/javascript;base64,${Buffer.from(changed).toString('base64')}`)).MOVEIS[mutant];
}
const { THREE, initTextures, bootGame } = await import('./harness.mjs');
const game = bootGame('invasao_morro', { textures: initTextures(), ctf: true, seed: 25122, bots: 4 });
const world = game.world; world.root.updateMatrixWorld(true);
const closest = (type, x, y) => {
  const [X, Z] = noTerreno(x, y), choices = world.colliders.filter(c => c.dono === type).sort((a, b) => Math.hypot(a.cx-X,a.cz-Z)-Math.hypot(b.cx-X,b.cz-Z));
  if (!choices.length || Math.hypot(choices[0].cx-X, choices[0].cz-Z) > 0.01) throw Error(`objeto ausente: ${type}`);
  return choices[0];
};
const point = (c,u,v,h) => new THREE.Vector3(c.cx+u*c.cos+v*c.sin,h,c.cz-u*c.sin+v*c.cos);
const hits = (a,b) => new THREE.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObjects(world.occluders,false);
const sand = closest('areia',19.4,34.6), brick = closest('tijolos',16.4,26.2);
const sandBase = sand.maxY - MEDIDAS.areia[2], brickBase = brick.maxY - MEDIDAS.tijolos[2];
const inside = (c, hit) => {
  const dx = hit.point.x-c.cx, dz = hit.point.z-c.cz;
  return Math.abs(dx*c.cos-dz*c.sin) <= c.hx && Math.abs(dx*c.sin+dz*c.cos) <= c.hz;
};
const sandTests = [-1, 0, 1].flatMap(u => [-1, 1].map(v => hits(point(sand,u,v,sandBase+.95),point(sand,u,-v,sandBase+.95)).some(h => inside(sand,h))));
const gaps = [];
for (const u of [-.5,-.3,0,.0325,.3,.6,.9]) for (const v of [-.45,-.3,-.15,0,.15,.3,.45]) {
  const p = point(brick,u,v,brickBase+2), found = hits(p,point(brick,u,v,brickBase+.5)).find(h => inside(brick,h));
  gaps.push(world.groundHeightAt(p.x,p.z,brickBase+2) - (found?.point.y ?? -Infinity));
}
// Limite de correspondência já usado por M6/M7 em invasao-morro-check.mjs.
const ok = { areia: sandTests.every(Boolean), tijolos: gaps.every(gap => Math.abs(gap) <= .12) };
for (const type of Object.keys(ok)) console.log(`${ok[type] ? 'OK' : 'FALHA'} ${type}${type === 'tijolos' ? ` diferença máxima=${Math.max(...gaps).toFixed(3)}m` : ` acertos=${sandTests.filter(Boolean).length}/${sandTests.length}`}`);
if (Object.values(ok).some(x => !x)) process.exitCode = 1;
