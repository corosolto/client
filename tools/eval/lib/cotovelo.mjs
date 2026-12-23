/* Geometria do cotovelo em 3ª pessoa, lida dos ossos em mundo depois do ctrl.update.
   Compartilhado por cotovelo-3p-check.mjs (cobra) e pelo censo do elenco (--elenco).

   GIRO: rotação do cotovelo em volta da linha ombro→punho, em graus.
     0 = para baixo (gravidade), +90 = para fora do tronco, 180 = para cima, negativo = para dentro.
     "Fora" é a linha dos ombros, do ombro oposto para o ombro medido. */
const graus = (r) => r * 180 / Math.PI;

/* Natural é o quadrante entre "para baixo" e "para fora": o polo pedido (45°) ± 45°. Os clipes de
   fuzil, captados de gente, ficam dentro dele sem IK nenhum: p1 a p99 de 17° a 54° no braço de
   apoio e de 6° a 80° no da arma (node tools/eval/cotovelo-3p-check.mjs --medir-setor). */
export const SETOR_GRAUS = Object.freeze([0, 90]);
/* Acima disto o antebraço continua o braço e a direção do cotovelo não aparece. */
export const RETO_GRAUS = 170;
/* Abaixo disto "para baixo" quase some do plano do giro e o ângulo vira ruído. */
const BAIXO_MIN = Math.sin(10 * Math.PI / 180);

export function criarMedidor(THREE) {
  const V = THREE.Vector3, Q = THREE.Quaternion;
  const pos = (o) => o.getWorldPosition(new V());

  function braco(ctrl, lado) {
    const esq = lado === 'L', nome = esq ? 'Left' : 'Right', outro = esq ? 'Right' : 'Left';
    const bArm = ctrl.corpo.get(`${nome}Arm`), bFore = ctrl.corpo.get(`${nome}ForeArm`);
    const bMao = esq ? ctrl.torso.lHand : ctrl.tpMount.handBone;
    const S = pos(bArm), E = pos(bFore), W = pos(bMao), O = pos(ctrl.corpo.get(`${outro}Arm`));
    const u = W.clone().sub(S).normalize(), perp = (v) => v.addScaledVector(u, -v.dot(u));
    const e = perp(E.clone().sub(S)), d = perp(new V(0, -1, 0)), o = perp(S.clone().sub(O).setY(0).normalize());
    const baixo = d.length();
    d.normalize(); o.addScaledVector(d, -o.dot(d)).normalize();
    const interno = 180 - graus(E.clone().sub(S).angleTo(W.clone().sub(E)));
    // eixo da dobradiça no espaço do braço: o clipe diz para que lado este cotovelo dobra
    const eixo = E.clone().sub(S).cross(W.clone().sub(E)).normalize().applyQuaternion(bArm.getWorldQuaternion(new Q()).invert());
    return {
      giro: baixo < BAIXO_MIN || interno > RETO_GRAUS ? null : graus(Math.atan2(e.dot(o), e.dot(d))),
      interno, flexao: e.length(), eixo,
      cotovelo: ctrl.model.worldToLocal(E.clone()).multiplyScalar(ctrl.model.scale.x || 1),
    };
  }

  const palmaAlvo = (ctrl) => {
    const ik = ctrl.ikL;
    if (!ik) return null;
    const alvo = ik.fore.clone();
    if (ctrl.reloadK > 0.05 && ctrl.torso.magLocal) alvo.lerp(ctrl.torso.magLocal, ctrl.reloadK);
    const palma = ik.end.localToWorld(ik.endOffset.clone()), S = pos(ik.chain[0]), E = pos(ik.chain[1]);
    ik.gun.localToWorld(alvo);
    // o que sobra com o braço todo esticado: nenhum solver tira isto
    const foraDeAlcance = Math.max(0, S.distanceTo(alvo) - S.distanceTo(E) - E.distanceTo(palma));
    return { erro: palma.distanceTo(alvo), foraDeAlcance };
  };

  return { braco, palmaAlvo };
}

export const foraDoSetor = (giro) => giro === null ? 0 : Math.max(0, SETOR_GRAUS[0] - giro, giro - SETOR_GRAUS[1]);
export const quantil = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
