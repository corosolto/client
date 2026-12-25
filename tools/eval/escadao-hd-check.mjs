/* ============================================================================
   escadao-hd-check.mjs: O KIT FAVELA VESTE O ESCADÃO SEM MEXER NO JOGO
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O kit troca o material das paredes atrás de `?hd=1`. Aparência não pode mudar
   rota, cobertura nem tiro. E o kit é para os outros mapas de favela, então não
   pode saber que o Escadão existe.

   COMO MEDE: sobe o jogo de verdade duas vezes com a mesma semente, sem e com a
   opção, e compara.

   E1 sem a opção, nada do kit entra.
   E2 colisão, alvo de bala, piso, nascimento, bandeira e arma no chão iguais.
   E3 cada família vestiu malhas, e nenhuma tinta de hoje sobrou (casa em GLB não sobe em Node).
   E4 módulo do kit não cita mapa nenhum.

   Mutantes: ligado-sempre, parede-com-corpo, familia-perdida, mapa-no-kit.
   Uso: node tools/eval/escadao-hd-check.mjs [--mutante=<nome>]
   ============================================================================ */
import { readdirSync, readFileSync } from 'node:fs';
import { THREE, MAPS, bootGame, initTextures } from './harness.mjs';

const MUTANTES = ['ligado-sempre', 'parede-com-corpo', 'familia-perdida', 'mapa-no-kit'];
const mutante = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
if (mutante && !MUTANTES.includes(mutante)) throw new Error(`mutante desconhecido: ${mutante}`);
const JS = new URL('../../public/js/', import.meta.url), erros = [], cobra = (ok, frase) => { if (!ok) erros.push(frase); };
const texturas = initTextures(), sobe = () => { const g = bootGame('escadao', { textures: texturas, ctf: true, seed: 8012 }); g.scene.updateMatrixWorld(true); return g; };
const ponto = (p) => [p.x, p.y, p.z].map((v) => Math.round((v ?? 0) * 1e3) / 1e3), caixa = new THREE.Box3();
/* A ficha do que o jogo sente: tudo que muda uma troca de tiro. */
function ficha({ world: w }) {
  const piso = []; for (let x = -17; x <= 17; x += 0.5) for (let z = -39; z <= 39; z += 0.5) piso.push(+w.groundHeightAt(x, z).toFixed(4), +w.groundHeightAt(x, z, 0).toFixed(4));
  return { colisores: w.colliders.map((c) => ({ ...c })), alvos: w.occluders.map((o) => { caixa.setFromObject(o); return [...ponto(caixa.min), ...ponto(caixa.max)]; }), piso, nascimentos: w.spawns, bandeiras: w.ctfPoints, armas: (w.pickups || []).map((p) => [p.weapon || p.id || p.kind, ...ponto(p.mesh?.position || p.pos || p)]) };
}

/* A mesma porta do jogador: maps.js lê a busca do endereço e embrulha o construtor. */
globalThis.location.search = '?hd=1';
const comOpcao = await import(new URL('maps.js?hd', JS)); await comOpcao.carregaMapa('escadao');
if (mutante === 'ligado-sempre') MAPS.escadao.build = comOpcao.MAPS.escadao.build;
globalThis.location.search = '';
const hoje = sobe(), antes = ficha(hoje);
cobra(!hoje.world.kitHD, 'E1 o kit entrou sem `?hd=1`');
MAPS.escadao.build = comOpcao.MAPS.escadao.build;
const novo = sobe(), w = novo.world, kit = w.kitHD;
cobra(kit, 'E1 `?hd=1` não vestiu o mapa');
if (!kit) { console.error(erros.join('\n')); process.exit(1); }

if (mutante === 'parede-com-corpo') w.colliders.push({ minX: 0, maxX: 1, minY: 0, maxY: 2, minZ: 20, maxZ: 21 });
const depois = ficha(novo);
for (const k of Object.keys(antes)) cobra(JSON.stringify(antes[k]) === JSON.stringify(depois[k]), `E2 ${k} mudou com o kit`);

const MINIMO = { reboco: 40, bloco: 30, concreto: 60 };
if (mutante === 'familia-perdida') kit.conta.bloco = 0;
for (const [f, n] of Object.entries(MINIMO)) cobra((kit.conta[f] || 0) >= n, `E3 família ${f}: ${kit.conta[f] || 0} malhas, mínimo ${n}`);
const sobrou = new Set(); w.root.traverse((o) => { if (o.isMesh && !o.material.name && o.material.map && ['8ba7a4', 'd7ccb1', 'bf9176', 'a9b38d'].includes(o.material.color?.getHexString())) sobrou.add(o.material.color.getHexString()); });
cobra(!sobrou.size, `E3 tinta sem vestir: ${[...sobrou].join(', ')}`);

const MAPAS = /escad[aã]o|c[oó]rrego|campinho|campomorro|quebrada|lajes?_|mirante/i, modulos = readdirSync(JS).filter((f) => /^kit_favela.*\.js$/.test(f));
cobra(modulos.length >= 2, `E4 esperava 2 módulos do kit, achei ${modulos.length}`);
for (const f of modulos) { const fonte = readFileSync(new URL(f, JS), 'utf8') + (mutante === 'mapa-no-kit' ? '\n// escadao' : ''); cobra(!MAPAS.test(fonte), `E4 ${f} cita um mapa: ${fonte.match(MAPAS)?.[0]}`); }

if (mutante) {
  if (!erros.length) { console.error(`ESCADAO-HD: o mutante ${mutante} passou`); process.exit(1); }
  console.log(`ESCADAO-HD: mutante ${mutante} mordido: ${erros[0]}`); process.exit(0);
}
if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log(`ESCADAO-HD PASS: ${Object.entries(kit.conta).map(([k, n]) => `${k} ${n}`).join(', ')}`);
process.exit(0);
