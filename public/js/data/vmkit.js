// Acabamento das armas da fábrica que chegam sem textura: material do GLB → tipo do kit e cor.
// Alvo: pranchas de 25/12/2026; ladrilhos e licença em public/models/vm-kit/FONTE.md.

/* ladrilho em metros; relevo multiplica a normal; `varia` = quanto o canal B mexe em [aspereza, tom];
   `gasto` = o que aparece na quina (cor, metal, aspereza, força). */
export const VM_KIT_TIPOS = Object.freeze({
  'aco-fosfatizado': { ladrilho: 0.10, relevo: 0.40, rug: 0.41, metal: 0.60, varia: [0.26, 0.16], gasto: [0x8d8983, 0.85, 0.30, 0.50] },
  'aco-acetinado': { ladrilho: 0.10, relevo: 0.30, rug: 0.34, metal: 0.85, varia: [0.13, 0.07], gasto: [0xc2beb6, 0.95, 0.24, 0.40] },
  aluminio: { ladrilho: 0.12, relevo: 0.45, rug: 0.38, metal: 0.60, varia: [0.24, 0.13], gasto: [0xa9a7a2, 0.90, 0.30, 0.46] },
  'polimero-fosco': { ladrilho: 0.10, relevo: 0.55, rug: 0.54, metal: 0, varia: [0.22, 0.14], gasto: [0x6b6863, 0, 0.42, 0.22] },
  'polimero-granulado': { ladrilho: 0.055, relevo: 0.65, rug: 0.60, metal: 0, varia: [0.22, 0.20], gasto: [0x64615c, 0, 0.44, 0.22] },
  madeira: { ladrilho: 0.16, relevo: 0.6, rug: 0.40, metal: 0, varia: [0.26, 0.95], gasto: [0x9a6a3e, 0, 0.55, 0.25], deitado: true },
});

/* Quina: raio em que ela vira para a luz (mm), largura do gasto (mm) e quanto a mancha manda na largura. */
export const VM_KIT_QUINA = Object.freeze([0.8, 0.6, 0]);

/* Reflexo no kit: [cor que fica do céu, força na lateral, força no topo e na quina virada para cima, cor que
   fica das luzes]. O céu do reflexo é azul e o aço liso devolvia essa cor inteira: DETALHE-1P.md. */
export const VM_KIT_LUZ = Object.freeze([0.15, 0.9, 1.9, 0.4]);

// Ladrilho da qualidade baixa.
export const VM_KIT_LEVE = Object.freeze({
  'aco-fosfatizado': 'aco-fosfatizado-256',
  'aco-acetinado': 'aco-acetinado-256',
  aluminio: 'aluminio-256',
  'polimero-fosco': 'polimero-fosco-256',
  'polimero-granulado': 'polimero-granulado-256',
  madeira: 'madeira-256',
});

const AR = Object.freeze({
  'CoroSolto_Fbx Default Material 7': ['aluminio', 0x353433],
  CoroSolto_finish_alu: ['aluminio', 0x31302f],
  CoroSolto_finish_dark: ['aco-fosfatizado', 0x2c2c2a],
  CoroSolto_finish: ['aco-fosfatizado', 0x3a3937],
  CoroSolto_bolt: ['aco-fosfatizado', 0x3a3937],
  CoroSolto_chromed: ['aco-fosfatizado', 0x3a3937],
  CoroSolto_polymer: ['polimero-granulado', 0x21201e],
  CoroSolto_polymer_grip: ['polimero-granulado', 0x1e1e1c],
  CoroSolto_mag: ['aluminio', 0x51504c],
});
const AK = Object.freeze({
  'CoroSolto_Fbx Default Material 6': ['aco-fosfatizado', 0x353432],
  CoroSolto_M_Finish: ['aco-fosfatizado', 0x302f2d],
  CoroSolto_M_Finish_Milled: ['aco-acetinado', 0x44433f],
  CoroSolto_M_Polymer_Mag: ['polimero-fosco', 0x21201e],
  CoroSolto_M_Polymer_Furniture: ['polimero-granulado', 0x201f1d],
});
const G3 = Object.freeze({
  CoroSolto_metal_finish: ['aco-fosfatizado', 0x383735],
  CoroSolto_metal_dark: ['aco-fosfatizado', 0x2d2c2b],
  CoroSolto_metal_different: ['aco-fosfatizado', 0x353432],
  CoroSolto_metal_bright: ['aco-fosfatizado', 0x3f3d3a],
  CoroSolto_metal_bolt: ['aco-acetinado', 0x4f4940],
  CoroSolto_polymer_grip: ['polimero-granulado', 0x2c2f24],
  CoroSolto_polymer_stock: ['polimero-fosco', 0x242421],
});

export const VM_KIT = Object.freeze({
  m4: AR,
  md97: Object.freeze({ ...AR, CoroSolto_mag: ['aco-fosfatizado', 0x2b2a29] }),
  m400: Object.freeze({ ...AR, CoroSolto_mag: ['polimero-granulado', 0x232221] }),
  akm: Object.freeze({ ...AK, CoroSolto_M_Polymer_Furniture: ['madeira', 0x46301f] }),
  m92: AK,
  g3: Object.freeze({
    ...G3,   // a prancha da g3 é a única em aço cinza claro
    CoroSolto_metal_finish: ['aco-fosfatizado', 0x54565b],
    CoroSolto_metal_dark: ['aco-fosfatizado', 0x43454a],
    CoroSolto_metal_different: ['aco-fosfatizado', 0x4e5055],
    CoroSolto_metal_bright: ['aco-fosfatizado', 0x5e6066],
  }),
  g3sg1: G3,
  mp5: Object.freeze({
    CoroSolto_finish: ['aco-fosfatizado', 0x2f2f2d],
    CoroSolto_finish_secondary: ['aco-acetinado', 0x43413d],
    CoroSolto_finish_bright: ['aco-acetinado', 0x78746e],
    CoroSolto_polymer: ['polimero-granulado', 0x21201e],
  }),
  pistol: Object.freeze({
    'CoroSolto_Fbx Default Material 1': ['aco-acetinado', 0x383736],
    CoroSolto_finish_dark: ['aco-acetinado', 0x323232],
    CoroSolto_finish_barrel: ['aco-acetinado', 0x4e4b46],
    CoroSolto_polymer: ['polimero-granulado', 0x1f1e1d],
  }),
  revolver38: Object.freeze({
    CoroSolto_chrome: ['aco-acetinado', 0x7a7874],
    CoroSolto_finish: ['aco-fosfatizado', 0x2b2a29],
    CoroSolto_wood_walnut: ['madeira', 0x6a3f24],
  }),
  scar: Object.freeze({
    CoroSolto_finish2: ['polimero-fosco', 0x8a7352],
    CoroSolto_polymer: ['polimero-granulado', 0x7f6a4b],
    CoroSolto_finish_bright: ['aco-fosfatizado', 0x353331],
    CoroSolto_finish: ['aco-fosfatizado', 0x2b2a29],
  }),
});

/* Peça fora do kit que chega clara demais: só tinge; textura e aspereza ficam. */
export const VM_KIT_TINTA = Object.freeze({
  m92: Object.freeze({ 'CoroSolto_ZL_Wood Booster Draco Material': 0x7c7a77 }),
  revolver38: Object.freeze({ CoroSolto_brass_001: 0x9a7330, CoroSolto_primer: 0x6e5a3a }),
});

/* Arma com textura própria que recebe só a correção do reflexo (VM_KIT_LUZ).
   aco = [quanto da cor do metal fica, aspereza a mais]; madeira e plástico não mudam. */
export const VM_REFLEXO = Object.freeze({
  ak: Object.freeze({
    materiais: ['assault_ak Material', 'CoroSolto_AK_Bolt'],
    aco: [0.5, 0.08],
    cor: Object.freeze({ CoroSolto_AK_Bolt: 0x2b2a28 }),
  }),
});
