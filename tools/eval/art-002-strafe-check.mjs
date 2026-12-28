#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// --self-test: cada mutante roda em processo à parte e precisa reprovar pelo motivo que mira; o caso nominal e
// as cadências precisam passar. Só o processo pai decide.
if (process.argv.includes('--self-test')) {
  // cada mutante precisa reprovar por um motivo que mira, não só reprovar
  const motivos = (out) => new Set((out.match(/ART-002 FAIL: ([a-z,]+)/)?.[1] || '').split(',').filter(Boolean));
  const mira = {
    'shared-strafe': (o) => motivos(o).has('height'), afunda: (o) => motivos(o).has('foot'), flutua: (o) => motivos(o).has('hover'),
    'piloto-compartilhado': (o) => /controlador usa o clipe compartilhado/.test(o), 'asset-ausente': (o) => /asset do piloto ausente ou inválido/.test(o), 'revisao-errada': (o) => /asset do piloto ausente ou inválido/.test(o) && /requested v=wrong-revision, bytes on disk give/.test(o),
    'lados-trocados': (o) => motivos(o).has('asset') && motivos(o).has('direction'), 'tempo-invertido': (o) => motivos(o).has('direction'),
    'compartilhado-trocado': (o) => motivos(o).has('direction'), 'ciclo-invertido': (o) => motivos(o).has('asset'),
    'estado-trocado': (o) => motivos(o).has('direction'), 'tempo-negativo': (o) => motivos(o).has('direction'),
    'relogio-vaivem': (o) => motivos(o).has('clock'), 'relogio-lento': (o) => motivos(o).has('clock'), 'voltas-limitadas': (o) => motivos(o).has('clock'),
    'duracao-maior': (o) => motivos(o).has('asset'), degraus: (o) => motivos(o).has('asset'), 'corte-de-lado': (o) => motivos(o).has('fade'), 'corte-no-fade': (o) => motivos(o).has('fade'), 'pausa-no-fade': (o) => motivos(o).has('fade'),
    'reset-on-return': (o) => motivos(o).has('flick'),
    'freeze-middle': (o) => motivos(o).has('clock') && motivos(o).has('stride'),
    'reverse-diagonal': (o) => motivos(o).has('diagonal'),
    'wrong-helper-revision': (o) => /asset do piloto ausente ou inválido/.test(o) && /strafe_left\.glb requested v=wrong-revision, bytes on disk give/.test(o),
  };
  // a direção não pode depender da janela: aquecimento, quadros por segundo e velocidade mudam e o veredito não
  const cadencias = [['--aquecimento=75'], ['--aquecimento=150'], ['--fps=15', '--aquecimento=19'], ['--fps=60', '--velocidade=0.9']];
  const casos = [...['', ...Object.keys(mira)].map((mutant) => ({ cadencia: [], mutant })),
    ...cadencias.flatMap((cadencia) => ['', 'lados-trocados', 'tempo-negativo', 'relogio-lento', 'reset-on-return', 'freeze-middle'].map((mutant) => ({ cadencia, mutant })))];
  // os casos são processos independentes: rodam em paralelo (até 4) e o veredito segue a ordem da lista
  const { spawn } = await import('node:child_process');
  const { availableParallelism } = await import('node:os');
  const roda = ({ cadencia, mutant }) => new Promise((resolve) => {
    const filho = spawn(process.execPath, [fileURLToPath(import.meta.url), ...cadencia, ...(mutant ? [`--mutante=${mutant}`] : [])], { cwd: root });
    let stdout = '', stderr = '';
    filho.stdout.setEncoding('utf8').on('data', (d) => { stdout += d; });
    filho.stderr.setEncoding('utf8').on('data', (d) => { stderr += d; });
    filho.on('close', (status) => resolve({ status, stdout, stderr }));
  });
  const resultados = new Array(casos.length);
  let proximo = 0;
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
    while (proximo < casos.length) { const i = proximo++; resultados[i] = await roda(casos[i]); }
  }));
  casos.forEach(({ cadencia, mutant }, i) => {
    const result = resultados[i], out = result.stdout + result.stderr, rotulo = cadencia.join(' ');
    const nome = `ART-002 ${rotulo ? `${rotulo} ` : ''}${mutant || 'baseline'}`;
    assert.equal(result.status, mutant ? 1 : 0, `${nome}: ${out.slice(rotulo ? -300 : -900)}`);
    assert.ok(mutant ? mira[mutant](out) : out.includes('ART-002 PASS'), `${nome}: ${out.slice(-300)}`);
    if (!rotulo) console.log(mutant ? `MUTANTE ${mutant} REPROVADO: ${[...motivos(out)].join(',') || 'assert'}` : result.stdout.trim());
    else console.log(`${rotulo} ${mutant || 'baseline'}: ${mutant ? `REPROVADO por ${[...motivos(out)].join(',')}` : 'PASS'}`);
  });
  console.log('ART-002 SELF-TEST PASS');
  process.exit(0);
}
if (process.argv.includes('--mutante=wrong-helper-revision')) {
  // mutante: o helper de URL do jogo pede o strafe esquerdo do piloto numa revisão que não é a dos bytes
  const { registerHooks } = await import('node:module');
  const ancora = 'export const assetUrl = (caminho) => urlComRev(caminho, revDe(caminho), VERSION);';
  registerHooks({ load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!url.split('?')[0].endsWith('/public/js/data/asseturl.js')) return result;
    const fonte = typeof result.source === 'string' ? result.source : new TextDecoder().decode(result.source);
    assert.equal(fonte.split(ancora).length, 2, 'wrong-helper-revision: âncora do helper');
    return { ...result, source: fonte.replace(ancora, `export const assetUrl = (caminho) => urlComRev(caminho,
  caminho === 'models/anims/esquerdomacho/strafe_left.glb' ? 'wrong-revision' : revDe(caminho), VERSION);`) };
  } });
}
const assetPath = (url) => path.resolve(root, 'public', String(url).split('?')[0].replace(/^\//, ''));
const localFetch = async (url) => fs.existsSync(assetPath(url)) ? new Response(fs.readFileSync(assetPath(url))) : new Response('', { status: 404 });
Object.defineProperty(globalThis, 'fetch', { configurable: true, get: () => localFetch, set() {} });
const { THREE, CHARACTERS } = await import('./harness.mjs');
const { GLTFLoader } = await import('../../public/vendor/addons/loaders/GLTFLoader.js');
Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: localFetch });
GLTFLoader.prototype.load = function (url, done, progress, fail) {
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'EXT_texture_webp', async loadTexture() {
    const texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    texture.needsUpdate = true; return texture;
  } }));
  Promise.resolve().then(async () => {
    if (process.argv.includes('--mutante=asset-ausente') && String(url).includes('/anims/esquerdomacho/strafe_')) throw new Error('simulated missing pilot');
    // enquanto o jogo carrega, o strafe do piloto só responde na revisão do conteúdo (a borda serve /models como
    // immutable): uma URL com outra revisão leva 404, como pegaria um cache velho
    // a revisão esperada sai dos bytes no disco, como tools/gen-asset-rev.mjs documenta (sha256, 10 hex), e não do
    // helper que monta a URL: helper e régua com a mesma fonte erravam juntos
    if (conferirRevisao && /\/anims\/esquerdomacho\/strafe_/.test(String(url))) {
      const pedido = process.argv.includes('--mutante=revisao-errada') ? String(url).replace(/\?v=[^&]*/, '?v=wrong-revision') : String(url);
      const pedida = new URL(pedido, 'https://art-002.invalid/').searchParams.get('v');
      const esperada = createHash('sha256').update(fs.readFileSync(assetPath(pedido))).digest('hex').slice(0, 10);
      revisoesPedidas.push(pedido.split('?')[0]);
      if (pedida !== esperada) {
        console.error(`ART-002 revision: ${pedido.split('?')[0]} requested v=${pedida}, bytes on disk give ${esperada}`);
        throw new Error(`simulated 404: ${pedido}`);
      }
    }
    // mutante: o asset do piloto vira uma cópia do clipe compartilhado de extras.glb
    const copy = process.argv.includes('--mutante=piloto-compartilhado') && String(url).match(/\/anims\/esquerdomacho\/(strafe_\w+)\.glb/);
    // mutante: cada lado do piloto servido na URL do lado oposto
    const swapped = process.argv.includes('--mutante=lados-trocados')
      ? String(url).replace(/strafe_(left|right)\.glb/, (_, side) => `strafe_${side === 'left' ? 'right' : 'left'}.glb`) : url;
    const bytes = fs.readFileSync(assetPath(copy ? 'models/anims/extras.glb' : swapped));
    const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    if (copy) gltf.animations = gltf.animations.filter((clip) => clip.name === copy[1]);
    // os bytes trocados levam o nome do lado pedido, para passar o nome que o loader confere e chegar à medição
    if (swapped !== url) for (const clip of gltf.animations) clip.name = String(url).match(/strafe_(left|right)\.glb/)[0].replace('.glb', '');
    // mutante: os clipes compartilhados de strafe trocam de nome no extras.glb (a referência troca de lado)
    if (process.argv.includes('--mutante=compartilhado-trocado') && String(url).includes('anims/extras.glb')) {
      for (const clip of gltf.animations) if (/^strafe_(left|right)$/.test(clip.name)) clip.name = clip.name === 'strafe_left' ? 'strafe_right' : 'strafe_left';
    }
    done(gltf);
  }).catch((error) => { if (fail) fail(error); else throw error; });
};
let conferirRevisao = true;
const revisoesPedidas = [];
const G = await import('../../public/js/glbchars.js');
await G.preloadCharacterAssets(['esquerdomacho', 'mst'], { weapons: ['ak', 'pistol'] });
const model = G.buildCharacterModel(CHARACTERS.find((x) => x.id === 'esquerdomacho'), { weaponId: 'ak' });
assert.ok(model?.ctrl, 'character must load');
const c = model.ctrl;
let mesh;
model.group.traverse((o) => { if (o.isSkinnedMesh && o.name === 'char1') mesh = o; });
assert.ok(mesh, 'skinned character mesh required');
const attributes = mesh.geometry.attributes, components = ['getX', 'getY', 'getZ', 'getW'];
const footBones = new Set(mesh.skeleton.bones.map((bone, i) => /^(Left|Right)(Foot|ToeBase)$/.test(bone.name) ? i : -1));
const footVertices = [];
for (let i = 0; i < attributes.position.count; i++) {
  let weight = 0;
  for (const get of components) if (footBones.has(attributes.skinIndex[get](i))) weight += attributes.skinWeight[get](i);
  if (weight >= 0.5) footVertices.push(i);
}
assert.ok(footVertices.length, 'foot vertices required');
c._requestExtras();
for (let i = 0; i < 200 && !c._extrasReady; i++) await new Promise((resolve) => setTimeout(resolve, 10));
assert.ok(c._extrasReady, 'extras must load');
for (let i = 0; i < 200 && !c._strafeReady && !c._strafeFailed; i++) await new Promise((resolve) => setTimeout(resolve, 10));
assert.ok(c._strafeReady, 'asset do piloto ausente ou inválido');
for (const lado of ['strafe_left', 'strafe_right']) assert.ok(revisoesPedidas.some((p) => p.endsWith(`/esquerdomacho/${lado}.glb`)), `${lado}: o jogo não pediu o piloto`);
conferirRevisao = false;
const pack = await new Promise((resolve, reject) => new GLTFLoader().load('models/anims/extras.glb', resolve, undefined, reject));
const mutant = process.argv.includes('--mutante=shared-strafe');
const sinkMutant = process.argv.includes('--mutante=afunda');
const hoverMutant = process.argv.includes('--mutante=flutua');
// quadros de corrida antes da janela de altura e de pé; a direção não usa essa janela
const aquecimento = Number(process.argv.find((a) => a.startsWith('--aquecimento='))?.slice(14) ?? 60);
assert.ok(Number.isInteger(aquecimento) && aquecimento >= 0, 'aquecimento inválido');
// cadência da simulação: quadros por segundo e velocidade lateral em m/s
const fps = Number(process.argv.find((a) => a.startsWith('--fps='))?.slice(6) ?? 60);
const velocidade = Number(process.argv.find((a) => a.startsWith('--velocidade='))?.slice(13) ?? 3.5);
assert.ok(fps > 0 && velocidade > 0, 'cadência inválida');
const step = (moving, lateral) => c.update(1 / fps, moving, !!moving, Math.abs(lateral), false, lateral);
// Ritmo aprovado do strafe de fuzil: a velocidade no chão que planta os pés em timeScale 1 (1,53 m/s), com a
// mesma trava de 0,45 a 3,0 do controlador. Cada quadro precisa avançar a fase do passo por esse ritmo: relógio
// lento desliza o pé parado, relógio que volta toca o passo ao contrário.
const REF_STRAFE = 1.53;
const ritmo = Math.max(0.45, Math.min(3.0, velocidade / REF_STRAFE));
// Fase do passo lida na pose das pernas: o quadro do clipe de referência (amostrado a 1200/s) cujas pernas mais
// se parecem com as do modelo. O tempo da ação não basta: em vaivém o three.js mantém action.time subindo e só
// inverte o tempo na hora de amostrar; numa ação com duração esticada o tempo segue e a pose para no fim.
const OSSOS_PERNA = ['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const AMOSTRAS_FASE = 1200;
function tabelaDeFase(clip) {
  const mixer = new THREE.AnimationMixer(c.mixer.getRoot());
  const action = mixer.clipAction(clip); action.play();
  const n = Math.max(AMOSTRAS_FASE, Math.round(clip.duration * AMOSTRAS_FASE)), poses = [];
  for (let i = 0; i < n; i++) {
    mixer.setTime(clip.duration * i / n);
    poses.push(OSSOS_PERNA.map((bone) => c.corpo.get(bone).quaternion.clone()));
  }
  action.stop(); mixer.uncacheRoot(mixer.getRoot());
  return { duracao: clip.duration, poses };
}
function faseDaPose(tabela) {
  const atual = OSSOS_PERNA.map((bone) => c.corpo.get(bone).quaternion);
  let melhor = 0, menor = Infinity;
  tabela.poses.forEach((pose, i) => {
    let d = 0;
    for (let k = 0; k < pose.length; k++) d += 1 - Math.abs(pose[k].dot(atual[k]));
    if (d < menor) { menor = d; melhor = i; }
  });
  return { t: tabela.duracao * melhor / tabela.poses.length, residuo: menor };
}
const peLocal = () => ['LeftFoot', 'RightFoot'].map((bone) => model.group.worldToLocal(c.corpo.get(bone).getWorldPosition(new THREE.Vector3())));
function pesDoClipe(clip, tempos) {
  const mixer = new THREE.AnimationMixer(c.mixer.getRoot());
  const action = mixer.clipAction(clip); action.play();
  const pes = tempos.map((t) => { mixer.setTime(t); model.group.updateMatrixWorld(true); return peLocal(); });
  action.stop(); mixer.uncacheRoot(mixer.getRoot());
  return pes;
}
// percurso dos dois pés contra a raiz num ciclo do clipe, amostrado no passo de um quadro desta cadência
function cursoDoCiclo(clip) {
  const D = clip.duration, h = ritmo / fps, n = Math.max(1, Math.floor(D / h));
  const pes = pesDoClipe(clip, Array.from({ length: n + 1 }, (_, i) => (i * h) % D));
  let curso = 0;
  for (let i = 1; i <= n; i++) for (const k of [0, 1]) curso += pes[i][k].distanceTo(pes[i - 1][k]);
  return { curso, quadros: n };
}
function measure(name, action, referencia) {
  const ciclo = cursoDoCiclo(referencia);
  const tabela = tabelaDeFase(referencia);
  c.actions[name]?.stop(); c.actions[name] = action;
  for (let i = 0; i < 120; i++) step(0, 0);
  const lat = (name.endsWith('left') ? -velocidade : velocidade) * (process.argv.includes('--mutante=estado-trocado') ? -1 : 1);
  for (let i = 0; i < aquecimento; i++) step(1, lat);
  const heights = [];
  let minFoot = Infinity, maxLowestFoot = -Infinity;
  // o controlador precisa tocar o clipe para a frente: soma do avanço do tempo da ação, dando a volta no laço
  let avanco = 0, tAntes = action.time, fase = faseDaPose(tabela), passos = [], residuo = fase.residuo;
  for (let i = 0; i < 60; i++) {
    step(1, lat);
    const dur = action.getClip().duration;
    let dt = action.time - tAntes;
    if (dt > dur / 2) dt -= dur; else if (dt < -dur / 2) dt += dur;
    avanco += dt; tAntes = action.time;
    // avanço da fase lida nas pernas, dando a volta no laço do clipe de referência
    const agora = faseDaPose(tabela), D = tabela.duracao;
    let df = agora.t - fase.t;
    if (df > D / 2) df -= D; else if (df < -D / 2) df += D;
    passos.push(df); fase = agora; residuo = Math.max(residuo, agora.residuo);
    if (i % 5) continue;
    model.group.updateMatrixWorld(true);
    mesh.skeleton.update();
    let lowestFoot = Infinity;
    for (const index of footVertices) {
      const p = new THREE.Vector3().fromBufferAttribute(attributes.position, index);
      mesh.applyBoneTransform(index, p); mesh.localToWorld(p);
      minFoot = Math.min(minFoot, p.y);
      lowestFoot = Math.min(lowestFoot, p.y);
    }
    maxLowestFoot = Math.max(maxLowestFoot, lowestFoot);
    const head = c.corpo.get('Head').getWorldPosition(new THREE.Vector3());
    const hip = c.corpo.get('Hips').getWorldPosition(new THREE.Vector3());
    heights.push(head.y - hip.y);
  }
  // o controlador precisa ter escolhido o estado do lado pedido
  // cada quadro anda entre metade e uma vez e meia o passo esperado (a amostragem da fase é discreta), e a soma
  // dos 60 quadros fica a 2% do ritmo aprovado
  const esperado = ritmo / fps, total = passos.reduce((a, b) => a + b, 0);
  // o laço não acaba: repetição infinita (um laço de 16 voltas para a pose perto de 7 s)
  const lacoInfinito = action.loop === THREE.LoopRepeat && action.repetitions === Infinity;
  // A corrida inteira, não só as pontas: a fase avança no ritmo em todo quadro e, em cada janela de um ciclo, os
  // pés percorrem contra a raiz ao menos metade do que o clipe percorre (pausa no meio deixa o corpo andando com
  // os pés parados)
  const tardios = [], janelas = [];
  fase = faseDaPose(tabela);
  model.group.updateMatrixWorld(true);
  let pes = peLocal(), cursoJanela = 0, quadrosJanela = 0;
  for (let i = 0; i < 20 * fps + 10; i++) {
    step(1, lat);
    const agora = faseDaPose(tabela), D = tabela.duracao;
    let df = agora.t - fase.t;
    if (df > D / 2) df -= D; else if (df < -D / 2) df += D;
    tardios.push(df); fase = agora;
    model.group.updateMatrixWorld(true);
    const novos = peLocal();
    cursoJanela += novos[0].distanceTo(pes[0]) + novos[1].distanceTo(pes[1]); pes = novos;
    if (++quadrosJanela === ciclo.quadros) { janelas.push(cursoJanela); cursoJanela = 0; quadrosJanela = 0; }
  }
  const noRitmo = (df) => df > esperado * 0.5 && df < esperado * 1.5;
  const relogioOk = lacoInfinito && passos.every(noRitmo) && tardios.every(noRitmo) && Math.abs(total / (esperado * passos.length) - 1) <= 0.02;
  const passadaMin = Math.min(...janelas) / ciclo.curso, passadaOk = janelas.length > 0 && passadaMin >= 0.5;
  return { height: heights.reduce((a, b) => a + b, 0) / heights.length, minFoot, maxLowestFoot, estado: c.curName, avanco, relogioOk, passadaOk, passadaMin,
    faseTotal: total, faseMin: Math.min(...passos) / esperado, faseMax: Math.max(...passos) / esperado, residuo };
}
// Os dois clipes do piloto aprovados, fixados pelo conteúdo. Arte nova exige trocar o pin num commit revisado:
// assim nenhum GLB montado para enganar a régua de direção chega a ser medido como se fosse o aprovado.
const PILOTO_SHA256 = {
  strafe_left: '4f54c3dc3edcea2f8960d5a7f5fe2ac07ccdc229f04b4bcd28af7e2881450b27',
  strafe_right: 'c7a4e9a3c7b7da55ed977db21c67e9c97720d33a815216288e64c083adcf0a00',
};
async function clipeFixado(name) {
  const bytes = fs.readFileSync(assetPath(`models/anims/esquerdomacho/${name}.glb`));
  const sha = createHash('sha256').update(bytes).digest('hex');
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  return { sha, clip: gltf.animations[0] };
}
// a duração conta: o mesmo conjunto de faixas num ciclo mais longo para na última pose até a volta; a interpolação
// também: as mesmas chaves em degraus (InterpolateDiscrete) tocam aos trancos
const mesmoClipe = (a, b) => a && b && a.duration === b.duration && a.tracks.length === b.tracks.length && a.tracks.every((t, i) => {
  const u = b.tracks[i];
  return t.name === u.name && t.getInterpolation() === u.getInterpolation() && t.times.length === u.times.length && t.times.every((x, j) => x === u.times[j]) && t.values.every((x, j) => x === u.values[j]);
});
// Direção medida no próprio clipe, num laço inteiro amostrado por igual: não depende de fase, quadros por
// segundo, velocidade nem da duração do ciclo. O pé no ar vai para o lado do passo; o deslocamento lateral de
// cada pé contra o quadril, ponderado pela altura dele sobre o outro, soma positivo para a esquerda do modelo (+x).
const POR_SEGUNDO = 240;
function clipDrift(clip) {
  const mixer = new THREE.AnimationMixer(c.mixer.getRoot());
  const action = mixer.clipAction(clip); action.play();
  const n = Math.max(POR_SEGUNDO, Math.round(clip.duration * POR_SEGUNDO));
  let prev = null, drift = 0;
  for (let i = 0; i <= n; i++) {
    mixer.setTime(clip.duration * (i % n) / n);
    model.group.updateMatrixWorld(true);
    const hips = model.group.worldToLocal(c.corpo.get('Hips').getWorldPosition(new THREE.Vector3()));
    const feet = ['LeftFoot', 'RightFoot'].map((bone) => model.group.worldToLocal(c.corpo.get(bone).getWorldPosition(new THREE.Vector3())));
    const low = Math.min(feet[0].y, feet[1].y), x = feet.map((foot) => foot.x - hips.x);
    if (prev) for (const k of [0, 1]) drift += (feet[k].y - low) * (x[k] - prev[k]);
    prev = x;
  }
  action.stop(); mixer.uncacheRoot(mixer.getRoot());
  return { drift };
}
const reasons = new Set();
if (process.argv.includes('--mutante=reset-on-return')) {
  // mutante: o controlador esquece quem saiu no fade, e o lado que volta entra pelo reset() do zero
  const original = c._setLocoPar.bind(c);
  c._setLocoPar = (an, bn, mix) => { c._locoSaindo?.clear(); return original(an, bn, mix); };
}
// as ações do piloto que o controlador ligou, antes de a medição trocar cada uma pela variante medida
const acoesPiloto = { strafe_left: c.actions.strafe_left, strafe_right: c.actions.strafe_right };
if (process.argv.includes('--mutante=corte-de-lado')) {
  // mutante: na troca de par o strafe que sai é parado no ato, sem o fade
  const original = c._setLocoPar.bind(c);
  c._setLocoPar = (an, bn, mix) => {
    const r = original(an, bn, mix);
    for (const n of ['strafe_left', 'strafe_right']) if (c.actions[n] !== c._locoA && c.actions[n] !== c._locoB) c.actions[n]?.stop();
    return r;
  };
}
for (const name of ['strafe_left', 'strafe_right']) {
  const shared = c.mixer.clipAction(pack.animations.find((a) => a.name === name));
  let pilot;
  try { pilot = await new Promise((resolve, reject) => new GLTFLoader().load(`models/anims/esquerdomacho/${name}.glb`, resolve, undefined, reject)); }
  catch { assert.fail(`${name}: asset do piloto ausente ou inválido`); }
  assert.ok(pilot.animations[0], `${name}: asset do piloto ausente ou inválido`);
  const actualTrack = c.actions[name]?.getClip().tracks.find((track) => track.name === 'Hips.quaternion');
  const pilotTrack = pilot.animations[0].tracks.find((track) => track.name === 'Hips.quaternion');
  assert.ok(actualTrack && pilotTrack, `${name}: asset do piloto ausente ou inválido`);
  assert.deepEqual(Array.from(actualTrack.values), Array.from(pilotTrack.values), `${name}: controlador não usa o clipe do piloto`);
  assert.notDeepEqual(Array.from(actualTrack.values), Array.from(shared.getClip().tracks.find((track) => track.name === 'Hips.quaternion').values), `${name}: controlador usa o clipe compartilhado`);
  let selected = mutant ? shared : c.actions[name];
  if (process.argv.includes('--mutante=tempo-invertido')) {
    // mutante: o clipe do piloto tocado de trás para frente
    const clip = selected.getClip().clone();
    for (const track of clip.tracks) {
      const n = track.times.length, size = track.getValueSize(), values = track.values.slice();
      for (let i = 0; i < n; i++) track.values.set(values.subarray((n - 1 - i) * size, (n - i) * size), i * size);
    }
    selected = c.mixer.clipAction(clip);
  }
  if (process.argv.includes('--mutante=ciclo-invertido')) {
    // mutante: dois ciclos certos e um terceiro tocado ao contrário, no mesmo clipe
    const base = selected.getClip(), clip = base.clone(), d = base.duration;
    for (const track of clip.tracks) {
      const n = track.times.length, size = track.getValueSize(), v = track.values;
      const times = new Float32Array(n * 3), values = new v.constructor(v.length * 3);
      for (let ciclo = 0; ciclo < 3; ciclo++) for (let i = 0; i < n; i++) {
        times[ciclo * n + i] = track.times[i] + ciclo * d + (ciclo ? 1e-4 : 0);
        const origem = ciclo === 2 ? n - 1 - i : i;
        values.set(v.subarray(origem * size, (origem + 1) * size), (ciclo * n + i) * size);
      }
      track.times = times; track.values = values;
    }
    clip.duration = d * 3;
    selected = c.mixer.clipAction(clip);
  }
  if (process.argv.includes('--mutante=tempo-negativo')) {
    // mutante: o controlador toca o clipe certo de trás para frente (timeScale negado a cada leitura)
    const acao = c.mixer.clipAction(selected.getClip().clone());
    let escala = 1;
    Object.defineProperty(acao, 'timeScale', { configurable: true, get: () => -escala, set: (v) => { escala = v; } });
    selected = acao;
  }
  if (process.argv.includes('--mutante=relogio-lento')) {
    // mutante: o clipe certo, no lado certo, com o relógio a 1% do ritmo: a pose quase para e o pé desliza
    const acao = c.mixer.clipAction(selected.getClip().clone());
    let escala = 1;
    Object.defineProperty(acao, 'timeScale', { configurable: true, get: () => escala * 0.01, set: (v) => { escala = v; } });
    selected = acao;
  }
  if (process.argv.includes('--mutante=freeze-middle')) {
    // mutante: o relógio do clipe para entre 9 e 11 s depois de a ação começar a tocar e depois retoma
    const acao = c.mixer.clipAction(selected.getClip().clone());
    let escala = 1, inicio = null;
    Object.defineProperty(acao, 'timeScale', { configurable: true, set: (v) => { escala = v; }, get: () => {
      if (inicio === null && acao.isScheduled()) inicio = c.mixer.time;
      const decorrido = inicio === null ? 0 : c.mixer.time - inicio;
      return decorrido >= 9 && decorrido < 11 ? 0 : escala;
    } });
    selected = acao;
  }
  if (process.argv.includes('--mutante=relogio-vaivem')) {
    // mutante: o clipe certo em vaivém, uma volta para a frente e a seguinte ao contrário
    const acao = c.mixer.clipAction(selected.getClip().clone());
    acao.setLoop = function () { return THREE.AnimationAction.prototype.setLoop.call(this, THREE.LoopPingPong, Infinity); };
    selected = acao;
  }
  if (process.argv.includes('--mutante=degraus')) {
    // mutante: as mesmas chaves dos braços em degraus, sem interpolar entre elas
    const clip = selected.getClip().clone();
    const bracos = clip.tracks.filter((track) => /^(Left|Right)(Arm|ForeArm|Hand)\./.test(track.name));
    assert.ok(bracos.length, 'arm tracks required');
    for (const track of bracos) track.setInterpolation(THREE.InterpolateDiscrete);
    selected = c.mixer.clipAction(clip);
  }
  if (process.argv.includes('--mutante=voltas-limitadas')) {
    // mutante: o clipe certo num laço de 16 voltas; a pose para perto de 7 s e o corpo segue andando
    const acao = c.mixer.clipAction(selected.getClip().clone());
    acao.setLoop = function () { return THREE.AnimationAction.prototype.setLoop.call(this, THREE.LoopRepeat, 16); };
    selected = acao;
  }
  if (process.argv.includes('--mutante=duracao-maior')) {
    // mutante: as mesmas faixas num ciclo 20% mais longo, com uma pausa na última pose
    const clip = selected.getClip().clone();
    clip.duration *= 1.2;
    selected = c.mixer.clipAction(clip);
  }
  if (sinkMutant || hoverMutant) {
    const clip = selected.getClip().clone();
    const hip = clip.tracks.find((track) => track.name === 'Hips.position');
    assert.ok(hip, 'hips position track required');
    for (let i = 1; i < hip.values.length; i += 3) hip.values[i] += sinkMutant ? -3 : 3;
    selected = c.mixer.clipAction(clip);
  }
  assert.ok(selected && shared, `${name}: both clips are required`);
  // o clipe que o controlador toca precisa ser, faixa a faixa, o GLB fixado do piloto
  const fixado = await clipeFixado(name);
  if (fixado.sha !== PILOTO_SHA256[name] || !mesmoClipe(selected.getClip(), fixado.clip)) reasons.add('asset');
  const dirActual = clipDrift(selected.getClip()), dirShared = clipDrift(shared.getClip());
  const actual = measure(name, selected, fixado.clip), baseline = measure(name, shared, shared.getClip());
  console.log(`${name}: selected=${actual.height.toFixed(4)}m shared=${baseline.height.toFixed(4)}m improvement=${(actual.height-baseline.height).toFixed(4)}m foot=${actual.minFoot.toFixed(4)}m maxLowest=${actual.maxLowestFoot.toFixed(4)}m sharedMax=${baseline.maxLowestFoot.toFixed(4)}m swing=${dirActual.drift.toFixed(4)} sharedSwing=${dirShared.drift.toFixed(4)} state=${actual.estado} playback=${actual.avanco.toFixed(3)}s rate=${ritmo.toFixed(3)} phase=${actual.faseTotal.toFixed(3)}s step=${actual.faseMin.toFixed(2)}..${actual.faseMax.toFixed(2)} residual=${actual.residuo.toFixed(4)} strideMin=${actual.passadaMin.toFixed(2)} sharedStrideMin=${baseline.passadaMin.toFixed(2)} sharedPhase=${baseline.faseTotal.toFixed(3)}s`);
  if (actual.height <= baseline.height + 0.02) reasons.add('height');
  if (actual.minFoot < -0.01) reasons.add('foot');
  if (actual.maxLowestFoot > Math.max(0.02, baseline.maxLowestFoot + 0.01)) reasons.add('hover');
  // direção fixa por lado no espaço do modelo (esquerda = +x): o piloto e o clipe compartilhado do mesmo lado
  // precisam andar para ela, então nem uma troca do piloto nem uma troca do compartilhado passam
  const esperado = name.endsWith('left') ? 1 : -1;
  if ([dirActual.drift, dirShared.drift].some((d) => Math.sign(d) !== esperado || Math.abs(d) < 0.03)) reasons.add('direction');
  if (actual.estado !== name || baseline.estado !== name || !(actual.avanco > 0) || !(baseline.avanco > 0)) reasons.add('direction');
  // todo quadro medido avança o clipe no ritmo aprovado, com 2% de folga para o arredondamento do mixer
  if (!actual.relogioOk || !baseline.relogioOk) reasons.add('clock');
  if (!actual.passadaOk || !baseline.passadaOk) reasons.add('stride');
  for (let i = 0; i < 120; i++) step(0, 0);
  assert.match(c.curName, /^idle(_baixo)?$/, `${name}: return to idle`);
  assert.ok(Math.abs(c.leanK) < 0.001, `${name}: lean returns to zero`);
}
let passoFade = 0;
// troca de lado correndo: no primeiro quadro o lado que sai ainda pesa quase tudo e o que entra começa do
// fade, somando 1; depois do fade só o novo lado toca. Um corte de pose aqui é o pulo que o fade existe para evitar.
for (const n of ['strafe_left', 'strafe_right']) { c.actions[n]?.stop(); c.actions[n] = acoesPiloto[n]; }
for (const [sai, entra] of [['strafe_left', 'strafe_right'], ['strafe_right', 'strafe_left']]) {
  const lado = (n) => (n.endsWith('left') ? -velocidade : velocidade);
  for (let i = 0; i < 120; i++) step(0, 0);
  for (let i = 0; i < aquecimento + 30; i++) step(1, lado(sai));
  step(1, lado(entra));
  // peso que o mixer aplica: toda ação ativa nele conta, inclusive pausada; parada (stop) não pesa
  const peso = (n) => (acoesPiloto[n].isScheduled() ? acoesPiloto[n].getEffectiveWeight() : 0);
  const wSai = peso(sai), wEntra = peso(entra);
  // quadro a quadro pelo fade: quem sai só desce, quem entra só sobe, nenhum passo maior que 1,5 vez o do
  // primeiro quadro, e a soma fica em 1. Corte no meio do fade ou pausa com peso guardado reprovam aqui.
  const ritmoFade = wEntra, quadros = [[wSai, wEntra]];
  passoFade = Math.max(passoFade, ritmoFade);
  for (let i = 0; i < Math.ceil(0.5 * fps); i++) {
    if (i === 0 && process.argv.includes('--mutante=corte-no-fade')) acoesPiloto[sai].stop();
    if (i === 0 && process.argv.includes('--mutante=pausa-no-fade')) { const a = acoesPiloto[sai]; a.paused = true; a.stopFading(); a.setEffectiveWeight(1); }
    step(1, lado(entra));
    quadros.push([peso(sai), peso(entra)]);
  }
  const [fimSai, fimEntra] = quadros[quadros.length - 1];
  const continuo = quadros.every(([o, n], i) => {
    if (!i) return true;
    const [o0, n0] = quadros[i - 1];
    return o <= o0 + 1e-6 && n >= n0 - 1e-6 && o0 - o <= ritmoFade * 1.5 + 1e-6 && n - n0 <= ritmoFade * 1.5 + 1e-6 && Math.abs(o + n - 1) < 0.05;
  });
  console.log(`${sai}->${entra}: first frame out=${wSai.toFixed(3)} in=${wEntra.toFixed(3)}, after fade out=${fimSai.toFixed(3)} in=${fimEntra.toFixed(3)}, per-frame ${continuo ? 'continuous' : 'jump'}`);
  if (!(continuo && wSai > 0.5 && wEntra > 0 && wEntra < 0.5 && Math.abs(wSai + wEntra - 1) < 0.05 && fimSai === 0 && Math.abs(fimEntra - 1) < 1e-6)) reasons.add('fade');
}
// inversão rápida: estabiliza num lado, N quadros (1 a 4) no outro e volta. O lado que volta ainda sai no fade:
// segue a fase e sobe do multiplicador que tem. Reset() ali derrubava o peso total para 0,29 e o pé saltava 28 cm.
// limite do salto do pé por quadro: o maior passo que o próprio clipe dá num quadro nesta cadência, mais o que o
// fade move por quadro (passoFade, medido acima) vezes a maior distância entre as poses de pé dos dois lados
const AMOSTRAS_PE = 240;
let passoClipe = 0, distanciaLados = 0;
const pesPorLado = {};
for (const n of ['strafe_left', 'strafe_right']) {
  const clip = acoesPiloto[n].getClip(), D = clip.duration, h = ritmo / fps;
  const tempos = Array.from({ length: AMOSTRAS_PE }, (_, i) => D * i / AMOSTRAS_PE);
  const a = pesDoClipe(clip, tempos), b = pesDoClipe(clip, tempos.map((t) => (t + h) % D));
  a.forEach((pes, i) => { for (const k of [0, 1]) passoClipe = Math.max(passoClipe, pes[k].distanceTo(b[i][k])); });
  pesPorLado[n] = a.filter((_, i) => i % 2 === 0);
}
for (const p of pesPorLado.strafe_left) for (const q of pesPorLado.strafe_right) for (const k of [0, 1]) distanciaLados = Math.max(distanciaLados, p[k].distanceTo(q[k]));
const limitePe = passoClipe + passoFade * distanciaLados;
const pesoTotal = () => c.mixer._actions.filter((a) => a.enabled && a.isScheduled()).reduce((s, a) => s + a.getEffectiveWeight(), 0);
const ladoDe = (n) => (n.endsWith('left') ? -velocidade : velocidade);
let piorPeso = 0, piorPe = 0, piorCaso = '', piorFase = 0, casoFase = '';
// fase: um strafe que toca antes e depois do quadro avança o próprio passo; reset() o devolve ao zero.
// O peso total já não denuncia isso: o controlador reescala as ações com perna para somar 1.
const estadoStrafe = () => ['strafe_left', 'strafe_right'].map((n) => { const a = c.actions[n]; return { a, ativo: a.isRunning(), t: a.time }; });
for (const [fica, vai] of [['strafe_left', 'strafe_right'], ['strafe_right', 'strafe_left']]) for (let n = 1; n <= 4; n++) {
  // meio segundo no lado de partida passa do fade (0,16 s): quem estava no outro lado já saiu
  for (let i = 0; i < Math.ceil(0.5 * fps); i++) step(1, ladoDe(fica));
  model.group.updateMatrixWorld(true);
  let antes = peLocal();
  const sequencia = [...Array(n).fill(vai), ...Array(Math.ceil(0.5 * fps)).fill(fica)];
  sequencia.forEach((lado, i) => {
    const fases = estadoStrafe();
    step(1, ladoDe(lado)); model.group.updateMatrixWorld(true);
    for (const { a, ativo, t } of fases) if (ativo && a.isRunning()) {
      const D = a.getClip().duration, esperado = (a.timeScale / fps) % D, andou = ((a.time - t) % D + D) % D;
      const erro = Math.min(Math.abs(andou - esperado), D - Math.abs(andou - esperado));
      if (erro > piorFase) { piorFase = erro; casoFase = `${fica}, ${n}x ${vai}, frame ${i}, ${a.getClip().name}`; }
    }
    const agora = peLocal(), salto = Math.max(...agora.map((p, k) => p.distanceTo(antes[k]))), desvio = Math.abs(pesoTotal() - 1);
    if (desvio > piorPeso || salto > piorPe) piorCaso = `${fica}, ${n}x ${vai}, frame ${i}`;
    piorPeso = Math.max(piorPeso, desvio); piorPe = Math.max(piorPe, salto); antes = agora;
  });
}
console.log(`flick: worst |total weight - 1|=${piorPeso.toFixed(3)} worst foot step=${piorPe.toFixed(4)}m limit=${limitePe.toFixed(4)}m (clip step ${passoClipe.toFixed(4)}m + fade step ${passoFade.toFixed(3)} x side gap ${distanciaLados.toFixed(4)}m) at ${piorCaso}`);
console.log(`flick phase: worst step error ${piorFase.toFixed(4)}s${casoFase ? ` at ${casoFase}` : ''}`);
if (piorPeso > 0.02 || piorPe > limitePe || piorFase > 1e-3) reasons.add('flick');
// Diagonal: o lado do clipe segue o sinal da velocidade lateral também quando a velocidade total é maior que a
// lateral, para a frente e para trás. O par 8-way dá ao strafe do lado o peso ângulo/90°, e o oposto fica de fora.
if (process.argv.includes('--mutante=reverse-diagonal')) {
  // mutante: só na diagonal o controlador troca os nomes dos dois lados
  const par = c._setLocoPar.bind(c), direcional = c._setLocoDirecional.bind(c);
  const troca = (n) => (n === 'strafe_left' ? 'strafe_right' : n === 'strafe_right' ? 'strafe_left' : n);
  let diagonal = false;
  c._setLocoDirecional = (speed, back, lateral, usa) => {
    diagonal = c._strafeReady && Math.abs(lateral) < speed;
    try { return direcional(speed, back, lateral, usa); } finally { diagonal = false; }
  };
  c._setLocoPar = (an, bn, mix) => par(diagonal ? troca(an) : an, diagonal ? troca(bn) : bn, mix);
}
const pesoAplicado = (n) => (acoesPiloto[n].isScheduled() && acoesPiloto[n].enabled ? acoesPiloto[n].getEffectiveWeight() : 0);
let diagonaisErradas = [], diagonais = 0;
for (const graus of [20, 35, 50, 65, 80]) for (const back of [false, true]) for (const lado of ['strafe_left', 'strafe_right']) {
  const lateral = (lado === 'strafe_left' ? -1 : 1) * velocidade * Math.sin(graus * Math.PI / 180);
  for (let i = 0; i < Math.ceil(0.5 * fps); i++) c.update(1 / fps, 1, true, velocidade, back, lateral);
  const oposto = lado === 'strafe_left' ? 'strafe_right' : 'strafe_left', esperado = graus / 90;
  const noLado = pesoAplicado(lado), noOposto = pesoAplicado(oposto);
  diagonais++;
  if (Math.abs(noLado - esperado) > 0.01 || noOposto !== 0) diagonaisErradas.push(`${graus}deg ${back ? 'back' : 'fwd'} lateral=${lateral.toFixed(2)} ${lado}=${noLado.toFixed(3)} (want ${esperado.toFixed(3)}) ${oposto}=${noOposto.toFixed(3)}`);
}
console.log(`diagonal: ${diagonais - diagonaisErradas.length}/${diagonais} angles play the side of the lateral velocity${diagonaisErradas.length ? `; wrong: ${diagonaisErradas.join('; ')}` : ''}`);
if (diagonaisErradas.length) reasons.add('diagonal');
for (let i = 0; i < 120; i++) step(0, 0);
for (const [id, weapon] of [['esquerdomacho', 'pistol'], ['mst', 'ak']]) {
  const other = G.buildCharacterModel(CHARACTERS.find((x) => x.id === id), { weaponId: weapon });
  other.ctrl._requestExtras();
  for (let i = 0; i < 200 && !other.ctrl._extrasReady; i++) await new Promise((resolve) => setTimeout(resolve, 10));
  for (const name of ['strafe_left', 'strafe_right']) {
    const actual = other.ctrl.actions[name]?.getClip().tracks.find((track) => track.name === 'Hips.quaternion');
    const shared = pack.animations.find((clip) => clip.name === name).tracks.find((track) => track.name === 'Hips.quaternion');
    assert.ok(actual, `${id}/${weapon}/${name}: shared strafe clip is not bound`);
    assert.deepEqual(Array.from(actual.values), Array.from(shared.values), `${id}/${weapon}/${name}: must use shared clip`);
  }
}
if (reasons.size) { console.error(`ART-002 FAIL: ${[...reasons].sort().join(',')}`); process.exitCode = 1; }
else console.log('ART-002 PASS: both directions improve over the shared clips');
