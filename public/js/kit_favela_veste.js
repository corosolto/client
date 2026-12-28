/* Kit favela, vestir: percorre o mapa pronto e troca o material de cada malha pelo do kit, um por família.
   Quem diz a família é o mapa; aqui não se cria corpo nem se muda lugar de nada. */
import { medeCaixa } from './kit_favela_base.js';
import { paredeDoKit } from './kit_favela_paredes.js';
import { aberturaDoKit } from './kit_favela_aberturas.js';
import { chaoDoKit } from './kit_favela_chao.js';

const VAO = new Set(['janela', 'porta', 'veneziana', 'telha', 'alambrado']);

/* `pisoDe(malha)`: 'asfalto', 'cimento', 'terra' ou nada. `familiaDe(malha)`: { tipo, ...opções } ou nada, que deixa a malha como está.
   `extras`: famílias que só um mapa usa, { tipo: (opções) => material }. */
export function vesteMalhas(mundo, { planta, pisoDe, familiaDe, poca, limo, tons = {}, pedrisco = {}, extras = {} }) {
  const materiais = new Map(), pisos = new Map(), conta = {}, soma = (k) => { conta[k] = (conta[k] || 0) + 1; };
  mundo.root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material)) return;
    const piso = pisoDe(o, pisos.get(o.material));
    if (piso) { medeCaixa(o.geometry); if (!pisos.has(o.material)) { pisos.set(o.material, piso); chaoDoKit(o.material, { tipo: piso, planta, poca, limo, tom: tons[piso], pedrisco: pedrisco[piso] }); } soma(piso); return; }
    const f = familiaDe(o); if (!f) return;
    const { tipo, ...par } = f, comAO = o.material.vertexColors, chave = `${tipo}|${(par.foto || par.base)?.uuid || JSON.stringify(par)}|${comAO}`;
    if (!materiais.has(chave)) materiais.set(chave, extras[tipo] ? extras[tipo]({ ...par, planta }) : (VAO.has(tipo) ? aberturaDoKit : paredeDoKit)(tipo, { ...par, comAO, planta }));
    medeCaixa(o.geometry); o.material = materiais.get(chave); soma(tipo);
  });
  return { materiais, conta };
}

/* Embrulha o construtor do mapa: o kit entra antes de a luz ser assada, para a sombra dele contar. */
export const embrulha = (veste) => (constroi) => Object.defineProperty((cena, T, ...resto) => {
  const mundo = constroi(cena, T, ...resto); mundo.kitHD = veste(mundo, T, cena); return mundo;
}, 'name', { value: constroi.name });
