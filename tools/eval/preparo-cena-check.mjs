/* A partida inteira é compilada em paralelo antes de aparecer (`renderer.preparaCena`, bloom.js).
   Sem isso cada material compilava no primeiro quadro que o desenhava, e a partida abria travando.
     PRE1  cena, mão com arma e passes de tela entram na mesma leva, com o alvo do mundo ligado: outro alvo pede outro programa
     PRE2  a espera só termina quando a placa aprova todos
     PRE3  material descartado durante a espera não derruba o preparo (o `compileAsync` do three estoura aí)
     PRE4  se a compilação falha, o preparo termina e devolve o alvo que estava ligado
     PRE5  o prazo vence: placa que nunca responde não segura a tela de carregamento
   Mutantes: sem-arma -> PRE1 · sem-espera -> PRE2 · sem-guarda -> PRE3 · alvo-preso -> PRE4 · sem-prazo -> PRE5.
   USO: npm run eval:preparo */
import { register } from 'node:module';

const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice(10);
const MUTANTES = {
  'sem-arma': ['vm && [vm.scene, vm.camera], [telas', '[telas'],
  'sem-espera': ['.length) await espera(10);', '.length < 0) await espera(10);'],
  'sem-guarda': ['.currentProgram?.isReady() === false', '.currentProgram.isReady() === false'],
  'alvo-preso': ['finally { renderer.setRenderTarget(alvo); }', 'finally {}'],
  'sem-prazo': ['while (performance.now() < ate && (feitos', 'while ((feitos'],
};
if (MUT && !MUTANTES[MUT]) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }
if (MUT) register(`data:text/javascript,${encodeURIComponent(`export async function load(url, contexto, segue) {
  const r = await segue(url, contexto); if (!/\\/js\\/bloom\\.js/.test(url)) return r;
  const [antes, depois] = ${JSON.stringify(MUTANTES[MUT])}, fonte = String(r.source);
  if (fonte.split(antes).length !== 2) throw new Error('mutante ${MUT} não aplicou');
  return { ...r, source: fonte.replace(antes, () => depois) };
}`)}`);
const { renderer, THREE } = await import('./harness.mjs');
const { enableLightBloom } = await import('../../public/js/bloom.js');

let alvo = null, falha = false; const lotes = [], programas = new Map(), prontos = new Set();
renderer.setRenderTarget = (rt) => { alvo = rt || null; };
renderer.getRenderTarget = () => alvo;
renderer.properties = { get: (m) => ({ currentProgram: programas.get(m) }) };
renderer.compile = (cena) => {
  if (falha) throw new Error('material quebrado');
  const ms = new Set(); cena.traverse((o) => { if (o.material) ms.add(o.material); });
  for (const m of ms) programas.set(m, { isReady: () => prontos.has(m) });
  lotes.push({ cena, ms, alvo }); return ms;
};
enableLightBloom(renderer, { quality: 'med' });

const monta = () => {
  const cena = new THREE.Scene(), arma = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
  for (const s of [cena, arma]) s.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
  cena.userData.vmPass = { scene: arma, camera: cam }; return { cena, arma, cam };
};
const espera = (ms) => new Promise((r) => setTimeout(r, ms)), fim = (p, ms) => Promise.race([p.then(() => 'terminou', (e) => `estourou: ${e.message}`), espera(ms).then(() => 'preso')]);
const res = [];

const a = monta(), meu = alvo = new THREE.WebGLRenderTarget(4, 4), p = renderer.preparaCena(a.cena, a.cam, 4000); let acabou = false; p.then(() => { acabou = true; }, () => {});
const telas = lotes.find((l) => l.cena !== a.cena && l.cena !== a.arma);
res.push(['PRE1', lotes.some((l) => l.cena === a.cena) && lotes.some((l) => l.cena === a.arma) && telas?.ms.size > 3 && lotes.every((l) => l.alvo && l.alvo !== meu), `${lotes.length} levas, ${telas?.ms.size ?? 0} passes de tela, alvo do mundo em ${lotes.filter((l) => l.alvo && l.alvo !== meu).length}`]);
await espera(60); const cedo = acabou; for (const m of programas.keys()) prontos.add(m); const fimA = await fim(p, 500);
res.push(['PRE2', !cedo && fimA === 'terminou', `antes da placa: ${cedo ? 'já tinha acabado' : 'esperando'}; depois: ${fimA}`]);

const b = monta(), pb = renderer.preparaCena(b.cena, b.cam, 4000); for (const m of programas.keys()) prontos.add(m);
programas.delete(b.cena.children[0].material); const fimB = await fim(pb, 500);
res.push(['PRE3', fimB === 'terminou', `material descartado na espera: ${fimB}`]);

const c = monta(), aviso = console.warn; console.warn = () => {}; falha = true; const fimC = await fim(renderer.preparaCena(c.cena, c.cam, 4000), 500); falha = false; console.warn = aviso;
res.push(['PRE4', fimC === 'terminou' && alvo === meu, `compilação com erro: ${fimC}; alvo ${alvo === meu ? 'devolvido' : 'preso'}`]);

const d = monta(); prontos.clear(); const fimD = await fim(renderer.preparaCena(d.cena, d.cam, 120), 900);
res.push(['PRE5', fimD === 'terminou', `placa muda, prazo de 120 ms: ${fimD}`]);

const caiu = res.filter(([, ok]) => !ok).map(([id]) => id), ESPERA = { 'sem-arma': 'PRE1', 'sem-espera': 'PRE2', 'sem-guarda': 'PRE3', 'alvo-preso': 'PRE4', 'sem-prazo': 'PRE5' };
for (const [id, ok, msg] of res) console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${id} · ${msg}`);
if (MUT) { const bom = caiu.includes(ESPERA[MUT]); console.log(`mutante ${MUT} ${bom ? 'reprovado como devia' : 'passou batido'}`); process.exit(bom ? 0 : 1); }
process.exit(caiu.length ? 1 : 0);
