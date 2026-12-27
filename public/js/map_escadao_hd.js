/* Escadão vestido com o kit favela, atrás de `?hd=1`. Só troca material e soma enfeite sem corpo:
   colisão, rota, cobertura e bandeira continuam as de map_escadao.js. */
import { plantaDoMapa } from './kit_favela_base.js';
import { embrulha, vesteMalhas } from './kit_favela_veste.js';
import { miudezas } from './kit_favela_chao.js';
import { morroDoKit } from './kit_favela_horizonte.js';
import { vesteBandeiras } from './kit_favela_bandeira.js';
import { ehBaixa } from './mapquality.js';
import { pecasDoEscadao } from './map_escadao_hd_pecas.js';

/* Cor que cada tinta de hoje vira. A família é a mesma; só ganha corpo para aguentar a sujeira por cima. */
const TINTAS = { '8ba7a4': 0x86a59c, d7ccb1: 0xccb68e, bf9176: 0xc6906d, a9b38d: 0xa6a578 };
const CONCRETOS = { c5c2b9: { tom: 0.92, chuva: 0.5 }, b5b2a8: { tom: 1.0 }, c2baa7: { tom: 1.12 }, 909088: { tom: 0.9 } };

/* Morro de fundo: [rumo em graus, altura, largura em graus]. O alto fica atrás do mirante, onde a escada aponta. */
export const PICOS = [[-108, 40, 26], [-160, 26, 24], [-40, 24, 24], [20, 20, 28], [165, 18, 26], [100, 20, 34]];
export const PEDRAS = [[-72, 262, 52, 62], [-128, 285, 60, 58], [-20, 280, 48, 66], [60, 275, 50, 60], [118, 290, 58, 56], [178, 280, 46, 64]];

/* Sol de fim de manhã e ar de vale: o laranja de hoje pintava de rosa o morro e o concreto. */
const SOL = 0xffe0ba, NEVOA = 0xa9b4ba, AR = 0.5;
/* Céu mais claro e sombra mais funda, como no quadro de referência (L* e desvio medidos nas mesmas câmeras). */
const LUZ = { fundo: 1.85, nevoa: 0.6, contraste: 1.36 };

const VAOS = { '273b42': { tipo: 'janela', grade: 0.3 }, '49372a': { tipo: 'porta' }, '38413c': { tipo: 'veneziana' }, '777a76': { tipo: 'telha' } };

/* Os três pisos do mapa. A foto deles chega depois, no próprio material: por isso o kit entra nele em vez de trocar. */
const pisoDe = (m, T) => (m.name || m.vertexColors || m.color?.getHex() !== 0xffffff || !m.map ? null : { [T.asphalt.uuid]: 'asfalto', [T.concrete.uuid]: 'cimento', [T.dirt.uuid]: 'terra' }[m.map.uuid]);

/* Que família do kit veste este material do mapa. `null` deixa como está. */
export function familiaDe(m, T) {
  if (!m?.isMeshStandardMaterial || m.name) return null;
  const cor = m.color.getHexString();
  if (TINTAS[cor] && m.map) return { tipo: 'reboco', cor: TINTAS[cor] };
  if (cor === 'c8b3a1' && m.userData.metricTile) return { tipo: 'bloco' };
  if (CONCRETOS[cor]) return { tipo: 'concreto', ...CONCRETOS[cor] };
  if (VAOS[cor]) return VAOS[cor];
  if (cor === 'ffffff' && m.map === T.concrete) return { tipo: 'concreto', tom: 1.05 };
  if (m.map && m.map === T.concreteDark) return { tipo: 'concreto', tom: 0.86 };
  return null;
}

const moldeDe = (o) => { for (let p = o; p; p = p.parent) if (p.userData.casario) return o.material.map ? { tipo: 'molde', foto: o.material.map } : null; return null; };

export function vesteEscadao(mundo, T) {
  const planta = plantaDoMapa(mundo), leve = ehBaixa(), { materiais, conta } = vesteMalhas(mundo, { planta, pisoDe: (o, ja) => o.geometry.type === 'PlaneGeometry' && (ja || pisoDe(o.material, T)), familiaDe: (o) => moldeDe(o) || familiaDe(o.material, T) });
  /* A saia escurece só em volta da caixa e deixava um quadrado claro no meio; o chão do kit já tem a própria sombra de contato. */
  for (const n of ['ESCADAO_HORIZONTE_MORRO', 'contactSkirt']) mundo.root.getObjectByName(n)?.removeFromParent();
  const pecas = pecasDoEscadao(mundo, { leve }), miudo = miudezas(mundo, planta, { semente: 31, quantas: leve ? 140 : 420 }), morro = morroDoKit({ planta, leve, picos: PICOS, pedras: PEDRAS });
  mundo.root.add(miudo, morro); vesteBandeiras(mundo);
  return { planta, materiais, conta, pecas, miudo, morro };
}

export const comKit = embrulha((mundo, T, cena) => {
  const kit = vesteEscadao(mundo, T);
  mundo.sun.color.setHex(SOL); mundo.ajusteLuz = LUZ; if (cena.fog) { cena.fog.color.setHex(NEVOA); cena.fog.density *= AR; }
  return kit;
});
