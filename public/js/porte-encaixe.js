/* Os clipes de porte são da AK. Aqui está o quanto a mão do gatilho sai do lugar dela para cada arma longa ficar no ombro e no olho. */
import * as THREE from 'three';
import { WEAPONS } from './data/weapons.js';
import { PUNHOS } from './data/punhos.js';
import { BATIDAS, PEGA_PENTE, PUXAO_M } from './porte-recarga.js';

// metros, mirando com luneta: a arma vem para dentro até o olho direito e avança se a ocular fosse entrar no rosto
const PARA_O_OLHO = 0.04, OCULAR_DA_SOLEIRA = 0.275;
// metros à frente do ombro: a M92 não tem coronha e a da Uzi é curta; com a traseira no ombro o antebraço entra no peito
const DO_PEITO = { m92: 0.165, uzi: 0.0405, p90: 0.04 };
// a linha `corre` de PROPRIO (porte3p.js) para a arma curta, que com o giro da AK some atrás das costas de quem joga (AL12)
const CORRE = { uzi: [[2, 1, -11], [-2, -7, 14]], m92: [[0, -4, 4], [0, 16, 0]] };

/* Pente de cada arma, no espaço dela (metros): `meio` da parte que a mão pega, `cai` em graus para a boca, e a `caixa` e o `corta` de porte-pente.js. */
const PENTES = {
  mp5: { meio: [-0.012, -0.07, 0.078], cai: 10, caixa: [0, 0, 0] }, md97: { meio: [0.009, -0.06, 0.042], cai: 7, caixa: [0, 0, 0] },
  uzi: { meio: [-0.0015, -0.115, 0.03], cai: 0, caixa: [0.004, 0.056, 0.055] },
  m4: { meio: [-0.003, -0.07, 0.098], cai: 11, caixa: [0.05, 0.15, 0.03] }, m400: { meio: [0.0125, -0.09, 0.055], cai: 12, caixa: [0.005, 0.108, 0.02] },
  m92: { meio: [0.019, -0.05, 0], cai: 28.4, caixa: [-0.085, 0.12, 0.06] }, akm: { meio: [0.0085, -0.04, 0.1175], cai: 28.4, caixa: [0.03, 0.19, 0.04], corta: true },
  g3: { meio: [-0.005, -0.06, 0.085], cai: 8, caixa: [0.045, 0.145, 0.01], corta: true }, g3sg1: { meio: [0.0055, -0.08, 0.065], cai: 9, caixa: [0, 0.125, 0] },
  awp: { meio: [-0.0155, -0.064, 0.11], cai: 0, caixa: [0.061, 0.164, -0.03] }, svd: { meio: [-0.0105, -0.075, 0.06], cai: 8, caixa: [0.012, 0.112, -0.02] }, scar: { meio: [-0.018, -0.07, 0.06], cai: 0, caixa: [0.018, 0.105, -0.02], corta: true },
  tavor: { meio: [0.0105, -0.08, -0.145], cai: 12, caixa: [-0.195, -0.095, 0.02] }, famas: { meio: [0.006, -0.07, -0.22], cai: 12, caixa: [-0.26, -0.17, 0.02] },
  // em cima da arma: a mão vem de cima, e o pente só cai depois de passar para o lado dela
  p90: { palma: [0.02, 0.085, 0.01], eixo: [0.3, 0.85, -0.4], dedos: [-0.9, -0.4, 0], minimo: [0, 0, 1], puxao: 0.08, caixa: [-0.05, 0.201, 0.044, 0.022, 0.01], batidas: { ...BATIDAS, cai: 1.72 } },
};
const AK = PEGA_PENTE.ak, MEIO_AK = [0.0085, -0.04, 0.1175], CAI_AK = Math.atan2(AK.eixo[2], -AK.eixo[1]);
// a mão da AK, girada para o eixo deste pente
function pegaDoPente(p) {
  if (p.palma) return p;
  const t = CAI_AK - p.cai * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), gira = ([x, y, z]) => [x, y * c - z * s, y * s + z * c];
  return { ...p, palma: gira(AK.palma.map((v, i) => v - MEIO_AK[i])).map((v, i) => v + p.meio[i]), eixo: gira(AK.eixo), dedos: gira(AK.dedos), minimo: gira(AK.minimo) };
}

// da soleira ao carregador já puxado: mais perto que na AK (Uzi, bullpups), o antebraço que o busca entra no peito
const PARA_O_MEIO = [0.8, 0, 0.45];   // eixos do corpo, por metro que falta: a arma sai do ombro para o meio e para a frente
const daSoleira = (pente, { coronha }) => pente.palma[2] + pente.eixo[2] * (pente.puxao ?? PUXAO_M) - coronha;

// cm que a arma baixa vai para a frente em quem tem barriga, casaco ou mochila no lugar dela (medidos por porte-elenco-check.mjs, EL7)
const BARRIGA = { 'pm-arrego': 17, cadequinha: 12, 'capitao-caveira': 11, 'dom-pedro-i': 8, tiradentes: 8, trapfunk: 8, 'boneca-da-cristaleira': 6, mistico: 6, 'bicho-do-bueiro': 6, adjim: 6, mariabonita: 6, corisco: 6, 'barbudo/lula-mandrake': 6, dama: 5, barbudo: 5, 'padre-parapsicologo': 5, 'roqueiro-mistico-70': 4, caipora: 4, 'mariabonita/mariabonita-cyborg': 3, 'lampiao/lampiao-cyborg': 3, 'teletreco-fora-do-ar': 2, capitao: 2, juiz: 2, lampiao: 2, prata: 2, ministro: 3, 'assombracao-lanhouse': 1, 'julia-zanatta/michelle-bolsonaro': 1, titica: 1, dracula: 1, 'muro-de-caco': 10, 'chupa-cabra': 8, nanica: 8, 'coelho-pascoa-shopping': 7, 'marina-silva': 5, vlad: 5, 'senador/senador-drip': 3, 'senador/zero-um-mandrake': 2 };
// só mirando: cm que a arma vai para dentro e para cima, e graus que o focinho sobe para a boca não cair sobre ela (EL2)
const ROSTO = { zumbi: [1, 1], blackmetal: [1, 1], bandeirante: [0, 2], bombado: [2, 1], rapper: [2, 2], funkraiz: [2, 1], padata: [2, 3], lobisomem: [0, -12, 30], 'lobisomem/lobisomem-cyborg': [5, 2, 25], proerd: [-1, -3], 'marina-silva': [-1, -1], 'chupa-cabra': [1, 0], 'teletreco-antenao': [4, -4], 'teletreco-chiadinho': [0, 2], 'muro-de-caco': [0, -11], 'coelho-pascoa-shopping': [1, -6], nanica: [3, 4], vlad: [1, 8], 'senador/senador-drip': [2, 2], 'barbudo/lula-cyborg': [5, 5], 'senador/zero-um-mandrake': [2, 1], 'mandrake/mandrake-cyborg': [2, 1] };
// cm que a arma sai do ombro para o meio enquanto o corpo recarrega, para o braço da frente não entrar no peito (porte-elenco-check.mjs, EL10)
const PEITO = { 'barbudo/lula-drip': 15, 'barbudo/lula-mandrake': 15, lobisomem: 15, vlad: 15, 'lobisomem/lobisomem-cyborg': 15, caminhoneiro: 12, ancap: 12, ministro: 12, 'capitao-caveira': 12, 'capitao/bolsonaro-drip': 12, 'muro-de-caco': 12, 'coelho-pascoa-shopping': 12, 'barbudo/lula-cyborg': 12, mst: 9, titica: 9, dracula: 9, 'boneca-da-cristaleira': 6, 'padre-parapsicologo': 9, 'roqueiro-mistico-70': 9, corisco: 9, rapper: 9, proerd: 9, nanica: 9, bonzo: 6, jozo: 6, adjim: 6, oakley: 6, trapfunk: 6, ostentacao: 6, juiz: 6, 'pm-arrego': 6, bombado: 6, farialimer: 3, palhacomal: 3, cadequinha: 3, skatista: 3, pagodeiro: 3, raul: 3, chave: 3, lampiao: 3, senador: 3, 'assombracao-lanhouse': 3, 'capitao/bolsonaro-cyborg': 3, 'capitao/bolsonaro-mandrake': 3, bandeirante: 3, funkraiz: 3, padata: 3 };
// cm de manga além do braço, do lado do gatilho: a camada de porte-braco.js abre o cotovelo contando com ela (EL10)
const MANGA = { capitao: 8, 'capitao/bolsonaro-cyborg': 8, senador: 8, ministro: 6, 'juiz/aljuiz-toga-mandrake': 6, dama: 2, professor: 2, juiz: 2, ostentacao: 2, skatista: 2, pagodeiro: 2, rapper: 2 };
export const mangaDoCorpo = (corpo) => (MANGA[corpo] || 0) / 100;
export const ajusteDoCorpo = (corpo) => ({ folga: (BARRIGA[corpo] || 0) / 100, peito: PEITO[corpo] ? new THREE.Vector3(...PARA_O_MEIO).setLength(PEITO[corpo] / 100) : null, rosto: ROSTO[corpo] ? new THREE.Vector3(ROSTO[corpo][0] / 100, ROSTO[corpo][1] / 100, 0) : null, ergue: (ROSTO[corpo]?.[2] || 0) * Math.PI / 180 });

// centro da palma no espaço do osso da mão: a metade de trás da pele da mão com dedos, pelo repouso da malha
const palmas = new WeakMap(), W4 = ['getX', 'getY', 'getZ', 'getW'];
export function centroDaPalma({ model, tpMount }) {
  const mao = tpMount.handBone; let s = null; model.traverse((o) => { if (!s && o.isSkinnedMesh && o.skeleton.bones.includes(mao)) s = o; }); if (!s) return null;
  if (!palmas.has(s.geometry)) {
    const { skeleton: { bones, boneInverses }, geometry: { attributes: { position, skinIndex, skinWeight } } } = s, dela = new Set(); mao.traverse((o) => dela.add(bones.indexOf(o)));
    const doOsso = boneInverses[bones.indexOf(mao)].clone().multiply(s.bindMatrix), pele = [];
    for (let i = 0; i < position.count; i++) if (W4.reduce((w, g) => w + (dela.has(skinIndex[g](i)) ? skinWeight[g](i) : 0), 0) >= 0.9) pele.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(doOsso));
    pele.sort((a, b) => a.y - b.y); const lim = (f) => pele[Math.floor((pele.length - 1) * f)]?.y, no = (lim(0.02) + lim(0.98)) / 2, palma = pele.filter((p) => p.y < no);
    palmas.set(s.geometry, palma.length ? palma.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(palma.length) : null);
  }
  return palmas.get(s.geometry);
}

/* `punho`: onde a mão fecha. Eixos da arma: `sempre` põe a soleira onde a da AK fica, `mira` põe a linha de visada no olho, `recarga`, nos eixos do corpo, tira a arma do peito. */
export function encaixe(arma) {
  const p = PUNHOS[arma], ak = PUNHOS.ak; if (!p || arma === 'ak') return null;
  const luneta = !!WEAPONS[arma]?.scope, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const pente = PENTES[arma] && pegaDoPente(PENTES[arma]);
  return { pente, corre: CORRE[arma], punho: V(...p.punho), sempre: V(0, 0, p.punho[2] - p.coronha - ak.punho[2] + ak.coronha + (DO_PEITO[arma] || 0)), recarga: V(...PARA_O_MEIO).multiplyScalar(pente ? Math.max(0, daSoleira(AK, ak) - daSoleira(pente, p)) : 0),
    mira: V(luneta ? PARA_O_OLHO : 0, ak.mira - ak.punho[1] - p.mira + p.punho[1], luneta ? Math.max(0, OCULAR_DA_SOLEIRA - p.ocular + p.coronha) : 0) };
}
