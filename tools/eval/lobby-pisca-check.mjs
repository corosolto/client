#!/usr/bin/env node
/* O personagem do lobby pisca? Mede a pose da vitrine (`opts.preview`) quadro a quadro.
   POR QUE EXISTE (24/12/2026): o Ruben escreveu "alem do glb estar flashing". A `lobby-arma-mao-check` estava verde porque
   olha a cada 0,5 s, e o defeito dura um quadro: o mixer do three só escreve um osso quando o valor do clipe muda, e o giro
   do pulso da vitrine (`orientTpMount`) partia do braço que ele mesmo tinha dobrado no quadro anterior.
     LP1  mão, antebraço ou arma andam no máximo 0,5 cm entre dois quadros, a 60 e a 120 Hz. Procedência:
          public/models/anims/mandrake/idle.glb sozinho (`?pvpivo=0`) move a mão 0,13 cm por quadro; o menor salto do
          defeito no elenco foi 1,46 cm (barbudo) e o maior 20,3 (raul, 120 Hz). O corte fica entre os dois.
   uso: node tools/eval/lobby-pisca-check.mjs [--mutante=braco-solto|apoio-solto] [--self-test] */
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { spawnSync } from 'node:child_process';
const root = process.cwd(), imp = (p) => import(pathToFileURL(path.join(root, p)));
const MUTANTES = { 'braco-solto': ['LP1', 'js/glbchars.js', 't.guarda?.([t.rArm, t.rFore, t.handBone]);', ''], 'apoio-solto': ['LP1', 'js/glbchars.js', 'this.tpMount?.guarda?.(ik.chain);', ''] };
const mut = process.argv.find((a) => a.startsWith('--mutante='))?.slice(10);
if (mut !== undefined && !MUTANTES[mut]) { console.error(`mutante desconhecido: ${mut}`); process.exit(2); }
if (process.argv.includes('--self-test')) {
  let ruins = 0;
  for (const [nome, [lp]] of [['', ['']], ...Object.entries(MUTANTES)]) {
    const r = spawnSync(process.execPath, ['--no-warnings', process.argv[1], ...(nome ? [`--mutante=${nome}`] : [])], { encoding: 'utf8', env: process.env });
    const certo = nome ? r.status === 1 && r.stdout.includes(`XX ${lp} `) : r.status === 0; if (!certo) { ruins++; console.log(r.stdout, r.stderr.slice(-600)); }
    console.log(`${certo ? 'ok' : 'XX'} ${nome || 'normal'} saiu ${r.status}`);
  }
  process.exit(ruins ? 1 : 0);
}
const CORTE_CM = 0.5, CORPOS = ['mandrake', 'raul', 'barbudo', 'hipster', 'bonzo', 'padati', 'lobisomem', 'rapper'], ARMAS = ['ak', 'awp', 'pistol'];
const { createCharacterRuntime } = await imp('tools/eval/character-model-node.mjs'), { characterAssets } = await imp('tools/eval/character-assets-node.mjs');
await imp('tools/eval/harness.mjs'); const { GLTFLoader } = await imp('public/vendor/addons/loaders/GLTFLoader.js');
globalThis.location.search = '';
let fonte = fs.readFileSync('public/js/glbchars.js', 'utf8');
if (mut) { const [, , de, para] = MUTANTES[mut]; if (fonte.split(de).length !== 2) { console.error(`mutante ${mut} não encaixa`); process.exit(2); } fonte = fonte.replace(de, para); }
const rt = await createCharacterRuntime(root, fonte, {}), { THREE } = rt;
GLTFLoader.prototype.load = (url, ok, _, err) => { rt.load(url.replace(/\?.*/, '').replace(/^\//, '')).then(ok, err); };
for (const a of ARMAS) rt.G.setWeaponModel(a, (await rt.load(`models/weapons/${a}.glb`)).scene);
const assets = await characterAssets(root, rt, process.env.STUDIO_PACK_ROOT), ruins = []; let pior = [0, ''];
for (const id of CORPOS) {
  await assets.seed(id, null);
  for (const arma of ARMAS) for (const hz of [60, 120]) {
    const c = rt.G.buildCharacterModel({ ...rt.CHARACTERS.find((x) => x.id === id) }, { weaponId: arma, preview: true }).ctrl;
    const olha = ['LeftHand', 'RightHand', 'LeftForeArm', 'RightForeArm'].map((n) => { let o; c.model.traverse((b) => { if (!o && b.isBone && b.name === n) o = b; }); return o; }).filter(Boolean).concat(c.tpMount.mount);
    const antes = olha.map(() => new THREE.Vector3()), agora = new THREE.Vector3(); let salto = 0, vezes = 0;
    for (let i = 0; i < 7 * hz; i++) {
      c.update(1 / hz, 0, false, 0); c.group.updateMatrixWorld(true); let d = 0;
      olha.forEach((o, k) => { o.getWorldPosition(agora); if (i > hz) d = Math.max(d, agora.distanceTo(antes[k]) * 100); antes[k].copy(agora); });
      if (d > CORTE_CM) vezes++; salto = Math.max(salto, d);
    }
    if (salto > pior[0]) pior = [salto, `${id}/${arma} a ${hz} Hz`];
    if (salto > CORTE_CM) ruins.push(`${id}/${arma} a ${hz} Hz: ${vezes} quadros, até ${salto.toFixed(1)} cm`);
  }
}
console.log(`${ruins.length ? 'XX' : 'ok'} LP1 na vitrine, o maior salto entre dois quadros é ${pior[0].toFixed(2)} cm, em ${pior[1]} (≤${CORTE_CM}); ${CORPOS.length} corpos, ${ARMAS.length} armas${ruins.length ? `\n   ${ruins.join('\n   ')}` : ''}`);
console.log(ruins.length ? 'REPROVADO' : 'APROVADO'); process.exit(ruins.length ? 1 : 0);
