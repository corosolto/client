/* Quebrada vestida com o kit favela, atrás de `?hd=1`. Só troca material e soma enfeite sem corpo:
   colisão, rota, cobertura e bandeira continuam as de map_quebrada.js. */
import { plantaDoMapa } from './kit_favela_base.js';
import { embrulha, vesteMalhas } from './kit_favela_veste.js';
import { miudezas, tintaNoChao } from './kit_favela_chao.js';
import { morroDoKit } from './kit_favela_horizonte.js';
import { vizinhosDoKit } from './kit_favela_vizinhos.js';
import { vesteBandeiras } from './kit_favela_bandeira.js';
import { ehBaixa } from './mapquality.js';
import { pecasDaQuebrada } from './map_quebrada_hd_pecas.js';

const LADOS = [{ x: -28.7, z: 0, dx: -1, dz: 0, comprido: 96 }, { x: 28.7, z: 0, dx: 1, dz: 0, comprido: 96 }, { x: 0, z: -47.8, dx: 0, dz: -1, comprido: 58 }, { x: 0, z: 47.8, dx: 0, dz: 1, comprido: 58 }];

const SOL = 0xffd8a6, NEVOA = 0xb4ada1, AR = 0.42, POCA = 0.735;
const TONS = { terra: [1.04, 0.92, 0.78], asfalto: [0.94, 0.94, 0.93], cimento: [1.04, 1.0, 0.93] };
const PEDRISCO = { terra: 0.3, cimento: 0.08 };
/* Bairro de bloco à vista: quase nenhuma tinta no casario de longe. */
const CASARIO = [0x8a4c2e, 0x83452a, 0x91573a, 0x7a4a33, 0x80472d, 0x8a5538, 0x857866, 0x786f60, 0x8c6440, 0x8a806c], TELHAS = [0x6e6a62, 0x7c776d, 0x5d5a54, 0x716252, 0x7a4e3a];
const LUZ = { fundo: 1.9, nevoa: 0.35, contraste: 1.27, ar: 0.007, limiar: 5 };
/* Em baixa o personagem sumia no pé da parede escura. `claro` sobe junto, com o quadrado da exposição: sem ele a medida automática desfaz o ganho. */
const LUZ_BAIXA = { ...LUZ, contraste: 1.3, exposicao: 0.84, claro: 0.95 };

/* Bairro plano com morro baixo em volta. `picos`: [rumo em graus, altura, largura em graus]. */
export const MORRO = { picos: [[-95, 13, 30], [-150, 7, 24], [-35, 10, 26], [25, 6, 28], [90, 6, 30], [150, 11, 28]], arena: [51, 70], vazio: 0.5, base: 6, cores: CASARIO, telhado: TELHAS };

/* Casa em GLB: a de tijolinho tem foto boa e só ganha tempo por cima; a de bloco laranja tinha tijolo de meio metro. */
const CASA = { 'Materiais': { tipo: 'tijolo', cor: 0xfffff0, tom: 1.2, junta: 1.9 }, 'Materiais.001': { tipo: 'concreto', tom: 0.92 }, 'Material': { tipo: 'concreto', tom: 0.9 }, 'Materiais.002': { tipo: 'foto', tom: 0.8 }, 'Materiais.004': { tipo: 'foto', tom: 0.62 }, 'Materiais.005': { tipo: 'foto', tom: 0.7 }, 'Materiais.003': { tipo: 'foto', tom: 0.55, chuva: 0.3 },
  brickwall1: { tipo: 'foto', tom: 0.95 }, brickside1: { tipo: 'foto', tom: 0.9 }, concretebase: { tipo: 'foto', tom: 0.85 }, concretefloor: { tipo: 'foto', tom: 0.85 } };
const CONCRETOS = { '9a8b74': 0.7, '9c9488': 0.72, '8f8b84': 0.78 };

const pisoDe = (o, T) => { const m = o.material, g = o.geometry; if (!(g.type === 'PlaneGeometry' || g.type === 'CylinderGeometry' && g.parameters.radiusTop > 3) || m.name || m.vertexColors || m.color?.getHex() !== 0xffffff || !m.map) return null; return { [T.asphalt.uuid]: 'asfalto', [T.concrete.uuid]: 'cimento', [T.concreteDark.uuid]: 'cimento', [T.dirt.uuid]: 'terra' }[m.map.uuid]; };

/* Que família do kit veste esta malha. `null` deixa como está. */
export function familiaDe(o, T) {
  const m = o.material; if (!m?.isMeshStandardMaterial) return null;
  if (o.userData.mapPropId === 'fav_house' || o.userData.mapPropId === 'fav_brasileira') return CASA[m.name] ? { ...CASA[m.name], ...(CASA[m.name].tipo === 'foto' ? { base: m } : {}) } : null;
  if (m.name) return null;
  const cor = m.color.getHexString(), rep = m.map?.repeat;
  if (/Plane|Ring/.test(o.geometry.type)) return cor === 'd8d4c8' ? { tipo: 'faixa', cor: 0xdad3c3, resta: 0.86 } : cor === 'd9d3c4' ? { tipo: 'faixa', cor: 0xcac1ac, resta: 0.80 } : null;
  if (cor === '8a6a44') return m.roughness > 0.93 ? { tipo: 'tijolo', cor: 0xfff4e6, tom: 1.15 } : null;
  if (cor === 'b5aa99') return { tipo: 'reboco', cor: 0x8a6648 };
  if (CONCRETOS[cor]) return { tipo: 'concreto', tom: CONCRETOS[cor] };
  if (cor === 'e0b632') return { tipo: 'reboco', cor: 0xb98a2c };
  if (cor === '2b2926') return { tipo: 'veneziana', oxido: -0.4 };
  if (cor === '6e7a6a' && m.transparent) return { tipo: 'alambrado' };
  if (m.map === T.concreteDark || m.map === T.concrete) return { tipo: 'concreto', tom: 0.7 };
  /* As telas pintadas do próprio mapa: parede de barraco e telha, reconhecidas pela repetição delas. */
  if (cor === 'ffffff' && m.map?.isCanvasTexture && rep.x === 2 && rep.y === 1.2) return { tipo: 'bloco' };
  if (cor === 'ffffff' && m.map?.isCanvasTexture && rep.x === 3 && rep.y === 2) return { tipo: 'telha' };
  return null;
}

/* Fio de cano, lâmpada de bola e varal de papelão: o kit refaz os três. A corda das duas faixas de homenagem fica. */
const sai = (o) => { const c = o.material.color?.getHexString(), g = o.geometry; return g.type === 'CylinderGeometry' && c === '141414' || g.type === 'SphereGeometry' && o.material.isMeshBasicMaterial && g.parameters.radius === 0.13 || g.type === 'BoxGeometry' && (c === 'd7cfc0' || c === '1a1a1a' && g.parameters.width > 1); };

export function vesteQuebrada(mundo, T) {
  const { root } = mundo, planta = plantaDoMapa(mundo), leve = ehBaixa(), fora = [];
  root.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && (sai(o) || o.name === 'contactSkirt')) fora.push(o); }); for (const o of fora) o.removeFromParent();
  /* O terreiro vizinho vai até debaixo do casario. */
  const terreiro = root.children.find((o) => o.geometry?.type === 'PlaneGeometry' && o.geometry.parameters.width === 76); if (terreiro) { terreiro.scale.set(2, 2, 1); const uv = terreiro.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 2); }
  const { materiais, conta } = vesteMalhas(mundo, { planta, poca: POCA, limo: 0.3, tons: TONS, pedrisco: PEDRISCO, pisoDe: (o, ja) => /Plane|Cylinder/.test(o.geometry.type) && ja || pisoDe(o, T), familiaDe: (o) => familiaDe(o, T), extras: { faixa: (p) => tintaNoChao({ ...p, poca: POCA }) } });
  const vizinhos = vizinhosDoKit({ planta, lados: LADOS, filas: leve ? 1 : 2 }); root.add(vizinhos);
  const pecas = pecasDaQuebrada(mundo, { leve }), miudo = miudezas(mundo, planta, { semente: 53, quantas: leve ? 160 : 460 }), morro = morroDoKit({ planta, leve, ...MORRO, ...(leve ? { arena: [43, 62] } : {}) });
  root.add(miudo, morro); vesteBandeiras(mundo);
  return { planta, materiais, conta, pecas, miudo, morro, vizinhos };
}

export const comKit = embrulha((mundo, T, cena) => {
  const kit = vesteQuebrada(mundo, T);
  mundo.sun.color.setHex(SOL); mundo.ajusteLuz = ehBaixa() ? LUZ_BAIXA : LUZ; if (cena.fog) { cena.fog.color.setHex(NEVOA); cena.fog.density *= AR; }
  return kit;
});
