/* Os clipes de porte são da AK. Aqui está o quanto a mão do gatilho sai do lugar dela para cada arma longa ficar no ombro e no olho. */
import * as THREE from 'three';
import { WEAPONS } from './data/weapons.js';
import { PUNHOS } from './data/punhos.js';

// metros, mirando com luneta: a arma vem para dentro até o olho direito e avança se a ocular fosse entrar no rosto
const PARA_O_OLHO = 0.04, OCULAR_DA_SOLEIRA = 0.275;

/* `punho`: onde a mão fecha. Eixos da arma: `sempre` põe a soleira onde a da AK fica, `mira` põe a linha de visada no olho. */
export function encaixe(arma) {
  const p = PUNHOS[arma], ak = PUNHOS.ak; if (!p || arma === 'ak') return null;
  const luneta = !!WEAPONS[arma]?.scope, V = (x, y, z) => new THREE.Vector3(x, y, z);
  return { punho: V(...p.punho), sempre: V(0, 0, p.punho[2] - p.coronha - ak.punho[2] + ak.coronha),
    mira: V(luneta ? PARA_O_OLHO : 0, ak.mira - ak.punho[1] - p.mira + p.punho[1], luneta ? Math.max(0, OCULAR_DA_SOLEIRA - p.ocular + p.coronha) : 0) };
}
