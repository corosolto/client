// balanceTwist não pode virar o antebraço quando o ângulo da mão cruza ±180°.
import fs from 'node:fs';
import { registerHooks } from 'node:module';
const MUT = process.argv.includes('--mutante=sem-volta');
if (MUT) {
  const alvo = new URL('../../public/js/handik.js', import.meta.url).href, antes = 'menorVolta(punho - antebraco)';
  registerHooks({ load(url, contexto, seguinte) {
    if (url !== alvo) return seguinte(url, contexto);
    const src = fs.readFileSync(new URL(url), 'utf8');
    if (src.split(antes).length !== 2) throw new Error('âncora ausente ou ambígua');
    return { format: 'module', source: src.replace(antes, '(punho - antebraco)'), shortCircuit: true };
  } });
}
const { THREE } = await import('./harness.mjs');
const { balanceTwist, twistAngle } = await import('../../public/js/handik.js');
const RAD = Math.PI / 180, eixo = new THREE.Vector3(0, 1, 0), zero = new THREE.Quaternion();
const gira = (g) => new THREE.Quaternion().setFromAxisAngle(eixo, g * RAD);
function caso(fore, mao) {
  const f = new THREE.Bone(), h = new THREE.Bone();
  h.position.set(0, 1, 0); f.add(h); f.quaternion.copy(gira(fore)); h.quaternion.copy(gira(mao));
  f.updateMatrixWorld(true);
  const antes = h.getWorldQuaternion(new THREE.Quaternion());
  balanceTwist(f, h, zero, zero);
  const depois = h.getWorldQuaternion(new THREE.Quaternion());
  return { fore: twistAngle(f.quaternion.clone(), eixo) / RAD, mao: antes.angleTo(depois) / RAD };
}
const volta = (g) => ((g + 180) % 360 + 360) % 360 - 180;
let pior = 0, maoMax = 0, onde = '', casos = 0;
// Antebraço longe da mão em menos de 180°: a resposta certa é contínua dos dois lados.
for (const fore of [80, 45, 120, -80, -45, -120]) {
  const s = Math.sign(fore);
  let previo = null;
  for (let mao = 170; mao <= 190; mao += 0.5) {
    const r = caso(fore, s * mao);
    if (previo !== null) {
      const pulo = Math.abs(volta(r.fore - previo));
      if (pulo > pior) { pior = pulo; onde = `antebraço ${fore}°, mão ${s * mao}°`; }
    }
    previo = r.fore; maoMax = Math.max(maoMax, r.mao); casos++;
  }
}
const ok = pior <= 0.5 && maoMax <= 0.01;
console.log(`volta: ${casos} casos · maior pulo do antebraço ${pior.toFixed(2)}° por passo de 0,5° da mão (teto 0,5°; ${onde}) · mão no mundo ${maoMax.toFixed(4)}° (teto 0,01°) · ${ok ? 'PASSA' : 'FALHA'}`);
if (MUT) { console.log(ok ? 'MUTANTE sem-volta PASSOU' : 'mutante sem-volta pego'); process.exit(ok ? 1 : 0); }
process.exit(ok ? 0 : 1);
