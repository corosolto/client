#!/usr/bin/env node
// Peça da recarga (pente, cartucho) que volta à pose de bind no último quadro não pode ser
// arrastada pela tela no fade para o idle. Números: último quadro real de cada produto da fábrica.
import { readFile } from 'node:fs/promises';

globalThis.window = { location: { search: '?vmauthored=1&vmready=deagle&vmweapon=deagle' } };
const THREE = await import('three');
const VM_URL = new URL('../../public/js/authoredvm.js', import.meta.url);
const FONTE = await readFile(VM_URL, 'utf8');
const importa = (fonte) => import(`data:text/javascript;base64,${Buffer.from(fonte.replace(/from '([^']+)'/g, (_, spec) =>
  `from '${spec.startsWith('.') ? new URL(spec, VM_URL).href : import.meta.resolve(spec)}'`)).toString('base64')}`);

const FADE = 0.15, TETO_CM = 1;
const pista = (nome, tempos, xs) => new THREE.VectorKeyframeTrack(`${nome}.position`, tempos, xs.flatMap((x) => [x, 0, 0]));
const idleDe = (nome, x) => new THREE.AnimationClip('Idle', 1, [pista(nome, [0, 1], [x, x])]);

// Quanto a peça se afasta do ponto mais distante entre o penúltimo quadro e o repouso durante o fade.
function excursao({ semSaltoFinal }, { passo, penultimo, ultimo }) {
  const osso = new THREE.Bone(); osso.name = 'Peca';
  const raiz = new THREE.Group(); raiz.add(osso);
  const idle = idleDe('Peca', 0);
  const fim = 1 + passo;
  const cru = new THREE.AnimationClip('Reload', fim, [pista('Peca', [0, 0.5, 1, fim], [penultimo, penultimo, penultimo, ultimo])]);
  const mixer = new THREE.AnimationMixer(raiz);
  const recarga = mixer.clipAction(semSaltoFinal(cru, idle)), repouso = mixer.clipAction(idle);
  recarga.setLoop(THREE.LoopOnce); recarga.clampWhenFinished = true;
  recarga.play(); mixer.update(fim);
  repouso.reset().play(); recarga.crossFadeTo(repouso, FADE, false);
  let pior = 0;
  for (let t = 0; t < FADE; t += 1 / 240) { mixer.update(1 / 240); pior = Math.max(pior, Math.abs(osso.position.x)); }
  return pior - Math.abs(penultimo);
}

function audita(modulo, fonte) {
  const { semSaltoFinal } = modulo, checks = [];
  const check = (name, pass, detail) => checks.push({ name, pass: Boolean(pass), detail });
  for (const [name, caso] of [
    ['sks-cartucho', { passo: 0.017, penultimo: 0, ultimo: 57.2 }],
    ['sks-pente', { passo: 0.017, penultimo: 25.8, ultimo: 57.2 }],
    ['lmg-bala', { passo: 0.017, penultimo: 0, ultimo: 21 }],
  ]) {
    const cm = excursao(modulo, caso);
    check(name, cm <= TETO_CM, `desvio ${cm.toFixed(1)} cm (teto ${TETO_CM})`);
  }
  const meia = Math.SQRT1_2;
  const cinta = new THREE.AnimationClip('Reload', 1.017, [pista('Peca', [0, 1, 1.017], [0, 0, 21]),
    new THREE.QuaternionKeyframeTrack('Elo.quaternion', [0, 1, 1.017], [meia, 0, 0, meia, meia, 0, 0, meia, 0, 0, 0, 1])]);
  const elo = semSaltoFinal(cinta, idleDe('Peca', 0)).tracks[1].values;
  check('lmg-cinta-dobrada', Math.abs(elo[8] - meia) < 1e-6 && Math.abs(elo[11] - meia) < 1e-6,
    'os elos seguram a dobra junto com a base; esticados, somem dentro da arma');
  const intacto = (passo, penultimo, ultimo) => {
    const clip = new THREE.AnimationClip('Clip', 1 + passo, [pista('Peca', [0, 1, 1 + passo], [penultimo, penultimo, ultimo])]);
    return semSaltoFinal(clip, idleDe('Peca', 0)) === clip;
  };
  check('volta-ao-repouso-fica', intacto(0.017, 57.2, 0), 'mosin/rem700: o último quadro já é o repouso');
  check('aproximacao-fica', intacto(0.04, 143.1, 77.8), 'revolver38: o último quadro chega mais perto do repouso');
  check('movimento-curto-fica', intacto(0.033, 0, 6.4), 'carbine: deslocamento de animação, não salto');
  check('gesto-lento-fica', intacto(0.4, 0, 57.2), 'peça largada com tempo é animação');
  const original = new THREE.AnimationClip('Clip', 1.017, [pista('Peca', [0, 1, 1.017], [0, 0, 57])]);
  semSaltoFinal(original, idleDe('Peca', 0));
  check('glb-em-cache-intacto', original.tracks[0].values[6] === 57, 'o clipe carregado é compartilhado e não pode mudar');
  check('carregamento-usa', /\[clipKey\(clip\.name\), semSaltoFinal\(clip, idle\)\]/.test(fonte), 'todo clipe da família passa pelo corte');
  return checks;
}

const checks = audita(await importa(FONTE), FONTE);
for (const c of checks) console.log(`${c.pass ? 'ok  ' : 'FALHA'} ${c.name}: ${c.detail}`);
let ok = checks.every((c) => c.pass);

if (process.argv.includes('--mutantes')) {
  for (const [name, de, para, esperado] of [
    ['corte-desligado', 'copia.values.copyWithin(fim, fim - passo, fim);', '', 'sks-cartucho'],
    ['so-a-base-da-cinta', 'if (!_quadroFinalCurto(track)) return track;', "if (!track.name.endsWith('.position')) return track;", 'lmg-cinta-dobrada'],
    ['sem-olhar-o-repouso', '\n      && _distTrack(values, fim, repouso, 0) > _distTrack(values, antes, repouso, 0)', '', 'volta-ao-repouso-fica'],
    ['limiar-solto', 'const SALTO_FINAL_CM = 15;', 'const SALTO_FINAL_CM = 40;', 'lmg-bala'],
    ['limiar-apertado', 'const SALTO_FINAL_CM = 15;', 'const SALTO_FINAL_CM = 5;', 'movimento-curto-fica'],
    ['sem-tempo', ' && times[times.length - 1] - times[times.length - 2] <= 0.05', '', 'gesto-lento-fica'],
    ['estraga-o-cache', 'const copia = track.clone(), passo', 'const copia = track, passo', 'glb-em-cache-intacto'],
    ['carregamento-cru', '[clipKey(clip.name), semSaltoFinal(clip, idle)]', '[clipKey(clip.name), clip]', 'carregamento-usa'],
  ]) {
    if (FONTE.split(de).length !== 2) throw new Error(`MUTAÇÃO NÃO APLICOU: ${name}`);
    const fonte = FONTE.replace(de, () => para);
    const pego = audita(await importa(fonte), fonte).some((c) => c.name === esperado && !c.pass);
    console.log(`${pego ? 'ok  ' : 'FALHA'} mutante ${name} -> ${esperado}`);
    ok &&= pego;
  }
}
process.exit(ok ? 0 : 1);
