#!/usr/bin/env node
/* BC: o braço de quem segura a arma entra no tronco ou no colete? Mede a malha com pele, em cada cena e quadro, nos dois braços. Corpo real em Node, sem browser.
   uso: STUDIO_PACK_ROOT=... node tools/eval/braco-colete-check.mjs [--mede] [--arma=ak] [--corpo=mandrake] [--busca='?porte=0'] [--referencia] [--mutante=nome] [--self-test]
   POR QUE EXISTE (25/12/2026): o Ruben jogou e disse que "o movimento parece certo mas o braço se esconde no colete". As réguas de cotovelo medem osso, e
   estavam verdes: com a arma no ombro a torção do braço inteira caía na junta do ombro, que murchava para 33% da grossura, e na pistola o
   braço direito passava por dentro do colete (12,4 cm, 79% da área).
   Procedência dos cortes: `--referencia` mede o golpe de faca do mandrake a 240 Hz sem a camada de porte-braco.js, o clipe como o artista o fez, em que o
   braço cruza o peito encostado: 2,85 cm de fundo, 7,83% da área, 0,80 cm e 0,65% de pele solta, ombro com 50,6% da grossura. Parado de braços soltos dá zero.
   - BC1 braço e antebraço dentro da casca do tronco: no máximo 2,9 cm e 7,9% da área.
   - BC2 a pele solta (menos de 2% de peso no tronco) não atravessa a roupa: no máximo 0,8 cm e 0,7%. Pele da cava, que anda com o tronco, é só de BC1.
     O golpe de faca não entra aqui: ele é a referência.
   - BC3 o ombro fica com pelo menos 50% da grossura do repouso.
   - BC4 a camada que abre o braço não tira a mão do lugar: 0,1 cm e 0,1°, a folga da conta. Quem cobra a mão na arma é PT4, AL4 e PC1.
   - BC5 a camada não faz o cotovelo saltar: quanto a velocidade dele muda em um quadro (a conta de PC6 e TR2) a mais do que sem ela. Hoje 3,5 cm; se
     o corpo novo da troca não herda a abertura, 9,7; se o braço abre de uma vez, 11,7. Corte no meio, 6,5. */
import { escolheMutante, monta, medidas, placar, G, DT } from './lib/porte-corpo.mjs'; import { bracoNoTronco, grossura } from './lib/braco-no-tronco.mjs'; import { perfilArma } from '../../public/js/data/weapon-profiles.js'; import { WEAPONS } from '../../public/js/data/weapons.js';
const SALTO = 6.5, CAMADA = 'js/porte-braco.js', ENCAIXE = 'js/porte-encaixe.js', ABRE = 'const k = l.abre * this.k; if (k < 1e-3) return;';
// o quinto campo é a arma em que o mutante aparece
const mutante = escolheMutante({
  'cotovelo-encostado': ['BC1', CAMADA, ABRE, 'const k = -0.4;', 'ak'],
  'sem-abrir': ['BC2', CAMADA, ABRE, 'return;', 'famas'],
  'torcao-no-ombro': ['BC3', CAMADA, 'this._torce(l);', '', 'ak'],
  'mao-larga-a-arma': ['BC4', CAMADA, 'mao.quaternion.copy(ante.getWorldQuaternion(_q).invert().multiply(_mao));', '', 'ak'],
  'abre-de-uma-vez': ['BC5', CAMADA, 'ABRE_MS = 1.2', 'ABRE_MS = 1e9', 'uzi'],
  'troca-sem-heranca': ['BC5', CAMADA, 'velho?.lados[i]?.abre ?? 0', '0', 'troca'],
  'arma-no-peito': ['BC2', ENCAIXE, '{ m92: 0.165, uzi: 0.0405, p90: 0.04 }', '{}', 'm92'],
  'recarga-no-ombro': ['BC2', ENCAIXE, 'PARA_O_MEIO = [0.8, 0, 0.45]', 'PARA_O_MEIO = [0, 0, 0]', 'uzi'],
});
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3), tem = (n) => process.argv.includes(`--${n}`), BUSCA = arg('busca') ?? '', CORPO = arg('corpo') || 'mandrake';
const ARMAS = (arg('arma') || mutante?.[4] || 'ak,mp5,awp,uzi,m92,famas,pistol,knife').split(',').filter((a) => WEAPONS[a]), TROCAS = !arg('arma') && (!mutante || mutante[4] === 'troca'), LADOS = ['Left', 'Right'], LE = { Left: 'esquerdo', Right: 'direito' }, cenas = [];
const novo = (cena) => ({ cena, ...Object.fromEntries(LADOS.map((l) => [l, { fundo: 0, area: 0, fundoSolta: 0, solta: 0, ombro: 999, mao: 0, giro: 0, salto: 0 }])) });

/* `quadro` compara os ossos do braço com e sem a camada, em todo quadro; `pele` mede a malha. Os dois guardam o pior de cada lado em `o`. */
function bancada(m) {
  let c, mede, gro; const V = () => new m.THREE.Vector3(), Q = () => new m.THREE.Quaternion(), antes = {};
  const troca = (x) => { c = x.c; mede = bracoNoTronco(x); gro = grossura(x); }; troca(m);
  const ossos = (l) => { const [mao, cot] = ['Hand', 'ForeArm'].map((n) => c.model.getObjectByName(l + n)); return { mao: mao.getWorldPosition(V()), giro: mao.getWorldQuaternion(Q()), cot: c.group.worldToLocal(cot.getWorldPosition(V())) }; };
  return { troca, comeca() { delete antes.Left; delete antes.Right; },
    pele(o) { const r = mede(), g = gro(); for (const l of LADOS) { for (const k of ['fundo', 'area', 'fundoSolta', 'solta']) o[l][k] = Math.max(o[l][k], r[l][k]); o[l].ombro = Math.min(o[l].ombro, g.ombro[l]); } },
    quadro(o) { const b = c.bracos; if (!b?.mexeu) return; const com = LADOS.map(ossos), pose = b.salvos.map(([x]) => x.quaternion.clone()); b.antes(); c.group.updateMatrixWorld(true); const sem = LADOS.map(ossos); b.salvos.forEach(([x], i) => x.quaternion.copy(pose[i])); b.mexeu = true; c.group.updateMatrixWorld(true);
      LADOS.forEach((l, i) => { const x = o[l], v = antes[l]; x.mao = Math.max(x.mao, 100 * com[i].mao.distanceTo(sem[i].mao)); x.giro = Math.max(x.giro, G * com[i].giro.angleTo(sem[i].giro)); const muda = (k, p) => (v?.[1] ? p.clone().addScaledVector(v[0][k], -2).add(v[1][k]).length() : 0); x.salto = Math.max(x.salto, 100 * (muda('com', com[i].cot) - muda('sem', sem[i].cot))); antes[l] = [{ com: com[i].cot, sem: sem[i].cot }, v?.[0]]; }); } };
}
const n1 = (x) => x.toFixed(1), guarda = (o) => { cenas.push(o); if (tem('mede')) console.log(o.cena.padEnd(50), LADOS.map((l) => { const x = o[l]; return `${l[0]} ${n1(x.fundo)} cm ${n1(x.area)}% solta ${n1(x.fundoSolta)} cm ${n1(x.solta)}% ombro ${x.ombro.toFixed(0)} salto ${n1(x.salto)}`; }).join('   ')); };

if (tem('referencia')) { const m = await monta('', { arma: 'knife' }), { c } = m, k = medidas(m), b = bancada(m), o = novo('golpe de faca, sem a camada'); c.bracos = null; for (const v of [0, 1.3, 5.35]) { k.anda(150, v); c.porte.golpeia(); for (let i = 0; i < 168; i++) { k.anda(1, v, { dt: 1 / 240 }); b.pele(o); } } console.log(o.cena, JSON.stringify(o.Right)); process.exit(0); }

for (const arma of ARMAS) { const m = await monta(BUSCA, { arma, id: CORPO, mutante }), { c } = m, k = medidas(m), b = bancada(m);
  const cena = (nome, n, cada, vel = 0, faz) => { const o = novo(nome); b.comeca(); for (let i = 1; i <= n; i++) { k.anda(1, vel); faz?.(); b.quadro(o); if (i % cada === 0) b.pele(o); } guarda(o); };
  for (const proprio of [false, true]) { c.proprio = proprio; const quem = `${arma}${proprio ? ' (quem joga)' : ''}`;
    k.anda(150); cena(`${quem} parado`, 40, 20); k.anda(60, 1.3); cena(`${quem} andando`, 64, 8, 1.3); k.anda(60, 5.35); cena(`${quem} correndo`, 42, 3, 5.35); k.anda(90); c.setCrouch(true); k.anda(60); cena(`${quem} agachado`, 20, 20);
    if (arma === 'knife') { c.setCrouch(false); k.anda(60); c.porte.golpeia(); cena(`${quem} no golpe`, 39, 3); k.anda(60); continue; }
    c.mirando = true; k.anda(60); cena(`${quem} agachado mirando`, 20, 20); c.setCrouch(false); k.anda(60); cena(`${quem} mirando`, 40, 20); c.mirando = false; k.anda(100);
    const dur = WEAPONS[arma].reload; c.reload(dur); cena(`${quem} na recarga`, Math.round((dur + 0.4) / DT), 4); k.anda(40); }
  if (!c.porteGranada || (arma !== 'pistol' && arma !== 'ak')) continue;
  for (const proprio of [false, true]) { c.proprio = proprio; const quem = `granada${proprio ? ' (quem joga)' : ''}`; c.porteGranada.segura('flash'); cena(`${quem} no lugar da ${arma}`, 36, 3);
    if (arma === 'pistol') { k.anda(90); cena(`${quem} parado`, 40, 20); k.anda(60, 1.3); cena(`${quem} andando`, 64, 8, 1.3); k.anda(60, 5.35); cena(`${quem} correndo`, 42, 3, 5.35); k.anda(90); c.porteGranada.arremessa(1, 'flash'); cena(`${quem} no arremesso`, 80, 4, 0, () => { if (c.porteGranada.joga?.t > 0.58) c.porteGranada.solta(); }); }
    c.porteGranada.segura(null); k.anda(90); } }

/* Troca como em game.js: o corpo velho leva a arma ao lugar dela, o novo nasce na pose dele. */
if (TROCAS) for (const [x, y] of [['ak', 'pistol'], ['pistol', 'ak'], ['ak', 'knife'], ['knife', 'ak'], ['awp', 'pistol'], ['pistol', 'awp']]) for (const proprio of [false, true]) {
  const m = await monta(BUSCA, { arma: x, id: CORPO, mutante }), { rt } = m; await rt.G.carregaTroca(); rt.G.setWeaponModel(y, (await rt.load(`models/weapons/${y}.glb`)).scene); const saque = perfilArma(y).saque, b = bancada(m), o = novo(`${x} por ${y}${proprio ? ' (quem joga)' : ''}`);
  let { c } = m, n = 0; const anda = () => { c.update(DT, 0, false, 0, false, 0); c.group.updateMatrixWorld(true); }, passo = async () => { anda(); b.quadro(o); if (++n % 2 === 0) b.pele(o); await new Promise((r) => setImmediate(r)); }; c.proprio = proprio; for (let i = 0; i < 150; i++) anda();
  while (c.guardaArma(saque)) await passo(); const velho = c; c = rt.G.buildCharacterModel({ ...rt.CHARACTERS.find((d) => d.id === CORPO) }, { weaponId: y }).ctrl; c.proprio = proprio; c.draw(velho, saque); b.troca({ ...m, c }); for (let i = 0; i < 40; i++) await passo(); guarda(o); }

const { regra, fecha } = placar(), todas = cenas.flatMap((o) => LADOS.map((l) => ({ onde: `${o.cena}, braço ${LE[l]}`, ...o[l] }))), semGolpe = todas.filter((x) => !/no golpe/.test(x.onde)), pior = (l, k, s = 1) => l.reduce((a, b) => (s * b[k] > s * a[k] ? b : a));
const par = (l, a, b, ca, cb) => { const x = pior(l, a), y = pior(l, b); return [x[a] <= ca && y[b] <= cb, `${n1(x[a])} cm (≤${ca}, ${x.onde}) e ${n1(y[b])}% da área (≤${cb}, ${y.onde})`]; };
const [ok1, t1] = par(todas, 'fundo', 'area', 2.9, 7.9); regra('BC1', ok1, `${CORPO}, ${cenas.length} cenas: o braço entra no tronco no máximo ${t1}`);
if (semGolpe.length) { const [ok2, t2] = par(semGolpe, 'fundoSolta', 'solta', 0.8, 0.7); regra('BC2', ok2, `a pele solta do braço atravessa a roupa no máximo ${t2}`); }
const o3 = pior(todas, 'ombro', -1); regra('BC3', o3.ombro >= 50, `o ombro mais apertado fica com ${o3.ombro.toFixed(0)}% da grossura (≥50, ${o3.onde})`);
const o4 = pior(todas, 'mao'), g4 = pior(todas, 'giro'); regra('BC4', o4.mao <= 0.1 && g4.giro <= 0.1, `a camada tira a mão do lugar ${o4.mao.toFixed(2)} cm (≤0,1) e gira ${g4.giro.toFixed(2)}° (≤0,1)`);
const o5 = pior(todas, 'salto'); regra('BC5', o5.salto <= SALTO, `num quadro o cotovelo muda de velocidade ${n1(o5.salto)} cm a mais do que sem a camada (≤${SALTO}, ${o5.onde})`);
fecha();
