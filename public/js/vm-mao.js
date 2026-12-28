// Pega em 1ª pessoa das armas da fábrica: dedo do gatilho dentro do arco, apoio fora dos rasgos do
// guarda-mão e mão fechada na granada. Só mexe nos clipes na memória. Régua: tools/eval/vm-mao-check.mjs.
import * as THREE from 'three';
import { APOIO, DOBRA, GRANADA, POLEGAR, PONTA_ALEM, QUEDA } from './data/vmmao.js';

// Graus de distância da pose de repouso: até PLENO a correção vale inteira, de NULO em diante o clipe manda.
const PLENO = 12, NULO = 40;
const GRAU = Math.PI / 180;
const DEDO = ['index_01_r', 'index_02_r', 'index_03_r'], BRACO = ['upperarm_l', 'lowerarm_l', 'hand_l'];
const PELE = /CoroSolto_FP_(?:Hand|Gloves?)/i;

/* Põe a cena no quadro 0 do repouso e devolve quem desfaz: os clipes só fazem sentido nessa pose. */
function pousar(scene, idle) {
  const antes = [];
  for (const { name, values } of idle.tracks) {
    const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(name), no = scene.getObjectByName(nodeName);
    if (!no?.[propertyName]?.fromArray) continue;
    antes.push([no[propertyName], no[propertyName].clone()]);
    no[propertyName].fromArray(values);
  }
  scene.updateMatrixWorld(true);
  return () => { for (const [alvo, valor] of antes) alvo.copy(valor); scene.updateMatrixWorld(true); };
}

const lugar = (no) => no.getWorldPosition(new THREE.Vector3());
/* X = cano, Y = topo, Z = direita, pelos sockets da ficha. */
function eixos(scene) {
  const [mira, cima, boca] = ['SIGHT', 'UP', 'MUZZLE'].map((n) => scene.getObjectByName(`SOCKET_FAB_${n}`));
  if (!mira || !cima || !boca) return null;
  const o = lugar(mira), y = lugar(cima).sub(o).normalize(), z = lugar(boca).sub(o).cross(y).normalize();
  return { o, x: new THREE.Vector3().crossVectors(y, z), y, z };
}
// Giro no espaço do mundo → fator que multiplica pela esquerda a rotação local do osso.
const noPai = (osso, giro) => { const w = osso.parent.getWorldQuaternion(new THREE.Quaternion()); return w.clone().invert().multiply(giro).multiply(w); };

function peleDo(scene, nome) {
  const pontos = [];
  scene.traverse((o) => {
    if (!o.isSkinnedMesh || ![].concat(o.material).some((m) => PELE.test(m?.name || ''))) return;
    const i = o.skeleton.bones.findIndex((b) => b.name === nome), { skinIndex, skinWeight, position } = o.geometry.attributes;
    for (let k = 0; k < position.count; k += 1) {
      const dono = ['getX', 'getY', 'getZ', 'getW'].reduce((a, g) => (skinWeight[g](k) > skinWeight[a](k) ? g : a), 'getX');
      if (skinIndex[dono](k) === i) pontos.push(o.applyBoneTransform(k, new THREE.Vector3().fromBufferAttribute(position, k)).applyMatrix4(o.matrixWorld));
    }
  });
  return pontos;
}

/* A última falange cruzava o arco e saía do outro lado, solta. A do meio abre para fora e a ponta
   mantém a direção, até sobrar só PONTA_ALEM do lado esquerdo do plano do gatilho; depois desce `queda`. */
export function dedoDoGatilho(scene, base, queda = 0) {
  const [, meio, ponta] = DEDO.map((n) => scene.getObjectByName(n)), pele = ponta && peleDo(scene, ponta.name);
  if (!pele?.length) return [];
  const falta = -PONTA_ALEM - Math.min(...pele.map((v) => v.sub(base.o).dot(base.z)));
  if (falta <= 0) return [];
  const seg = lugar(ponta).sub(lugar(meio)), frente = seg.dot(base.x), lado = seg.dot(base.z), L = Math.hypot(frente, lado);
  const giro = Math.asin(Math.min(0.98, (lado + falta) / L)) - Math.atan2(lado, frente);
  const abre = new THREE.Quaternion().setFromAxisAngle(base.y, -giro), rumo = seg.clone().applyQuaternion(abre).projectOnPlane(base.y).normalize();
  const desce = new THREE.Quaternion().setFromAxisAngle(rumo.cross(base.y), -queda * GRAU);
  return [{ osso: meio.name, q: noPai(meio, desce.multiply(abre)) }, { osso: ponta.name, q: noPai(ponta, abre.clone().invert()) }];
}

/* Gira a mão de apoio em volta do cano, pelo centro da palma, e desliza: as pontas dos dedos descem do
   outro lado e deixam de aparecer pelos rasgos. */
export function apoioNaArma(scene, base, [graus, topo, direita]) {
  const mao = scene.getObjectByName('hand_l'), palma = lugar(scene.getObjectByName('middle_01_l')).lerp(lugar(scene.getObjectByName('thumb_02_l')), 0.5);
  const q = new THREE.Quaternion().setFromAxisAngle(base.x, graus * GRAU), antes = lugar(mao);
  const depois = antes.clone().sub(palma).applyQuaternion(q).add(palma).addScaledVector(base.y, topo).addScaledVector(base.z, direita);
  return [{ osso: mao.name, q: noPai(mao, q), p: mao.parent.worldToLocal(depois).sub(mao.parent.worldToLocal(antes)) }];
}

/* Fecha as duas últimas juntas dos dedos de apoio, cada uma no eixo em que o próprio dedo dobra. */
export function dobrarDedos(scene, [meio, ponta]) {
  return ['index', 'middle', 'ring', 'pinky'].flatMap((dedo) => {
    const [a, b, c] = [1, 2, 3].map((j) => scene.getObjectByName(`${dedo}_0${j}_l`));
    if (!a || !b || !c) return [];
    const eixo = lugar(b).sub(lugar(a)).cross(lugar(c).sub(lugar(b))).normalize();
    return [[b, meio], [c, ponta]].map(([osso, graus]) => ({ osso: osso.name, q: noPai(osso, new THREE.Quaternion().setFromAxisAngle(eixo, graus * GRAU)) }));
  });
}

/* Clipe com a correção; o peso cai conforme os ossos-guia se afastam do repouso (recarga, soltura). */
export function corrigirClipe(clip, idle, ajustes, guias) {
  const trilha = (c, nome) => c.tracks.find((t) => t.name === nome);
  const vigia = guias.map((g) => [trilha(clip, `${g}.quaternion`), trilha(idle, `${g}.quaternion`)]).filter(([a, b]) => a && b)
    .map(([a, b]) => [a.createInterpolant(), new THREE.Quaternion().fromArray(b.values)]);
  const lido = new THREE.Quaternion(), um = new THREE.Quaternion(), fator = new THREE.Quaternion();
  const peso = (t) => {
    const longe = Math.max(0, ...vigia.map(([ler, repouso]) => lido.fromArray(ler.evaluate(t)).normalize().angleTo(repouso))) / GRAU;
    return 1 - THREE.MathUtils.smoothstep(longe, PLENO, NULO);
  };
  const mapa = new Map(ajustes.flatMap(({ osso, q, p }) => [[`${osso}.quaternion`, q], [`${osso}.position`, p]]).filter(([, v]) => v));
  return new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.map((t) => {
    const ajuste = mapa.get(t.name);
    if (!ajuste) return t;
    const nova = t.clone(), v = new ajuste.constructor(), passo = nova.getValueSize();
    nova.times.forEach((tempo, k) => {
      const w = peso(tempo);
      v.fromArray(nova.values, k * passo);
      if (ajuste.isQuaternion) v.premultiply(fator.slerpQuaternions(um, ajuste, w)); else v.addScaledVector(ajuste, w);
      v.toArray(nova.values, k * passo);
    });
    return nova;
  }));
}
const corrigirTodos = (clips, ajustes, guias) => new Map([...clips].map(([k, c]) => [k, corrigirClipe(c, clips.get('idle'), ajustes, guias)]));

const fatores = (tabela = {}) => Object.entries(tabela).map(([osso, q]) => ({ osso, q: new THREE.Quaternion().fromArray(q).normalize() }));

/* Arma da fábrica: clipes corrigidos. Pacote incompleto (sem repouso, socket ou osso) passa como veio. */
export function corrigirArma(scene, clips, weaponId) {
  const idle = clips.get('idle');
  if (!idle) return clips;
  const levantar = pousar(scene, idle);
  try {
    const base = eixos(scene);
    if (!base) return clips;
    const dedo = dedoDoGatilho(scene, base, QUEDA[weaponId]), apoio = APOIO[weaponId] ? apoioNaArma(scene, base, APOIO[weaponId]) : [];
    if (DOBRA[weaponId]) apoio.push(...dobrarDedos(scene, DOBRA[weaponId]));
    const polegar = fatores(POLEGAR[weaponId]);
    let com = dedo.length ? corrigirTodos(clips, dedo, DEDO) : clips;
    if (polegar.length) com = corrigirTodos(com, polegar, polegar.map((a) => a.osso));
    return apoio.length ? corrigirTodos(com, apoio, BRACO) : com;
  } finally { levantar(); }
}

/* Granada: cada peça tem a própria pega. Devolve tipo → clipes e atravessa as peças na palma. */
export function corrigirGranada(utilityModels, clips) {
  const pegas = {};
  for (const [tipo, { peca, dedos }] of Object.entries(GRANADA)) {
    const model = utilityModels.get(tipo);
    if (!model || !clips.get('idle')) continue;
    model.position.fromArray(peca.p);
    model.quaternion.fromArray(peca.q).normalize();
    pegas[tipo] = corrigirTodos(clips, fatores(dedos), Object.keys(dedos));
  }
  return pegas;
}
