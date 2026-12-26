/* ============================================================================
   escadao-hd-check.mjs: O KIT FAVELA VESTE O ESCADÃO SEM MEXER NO JOGO
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O kit troca material e soma enfeite atrás de `?hd=1`. Enfeite não tem corpo:
   se ele descer à altura do jogador, esconde alguém que a bala acerta. E o kit
   é para os outros mapas de favela, então não pode saber que o Escadão existe.

   COMO MEDE: sobe o jogo de verdade duas vezes com a mesma semente, sem e com a
   opção, e compara. Os números de altura saem dos vértices, não da intenção.

   E1 sem a opção, nada do kit entra.
   E2 colisão, alvo de bala, piso, nascimento, bandeira e arma no chão iguais.
   E3 cada família vestiu malhas, e nenhuma tinta de hoje sobrou (casa em GLB não sobe em Node).
   E4 módulo do kit não cita mapa nenhum.
   E5 enfeite que avança sobre o piso fica a 2,3 m dele (ALTURA_LIVRE, brief) ou é
      peitoril rente (até 20 cm da parede). Fio fica a 2,4 m.
   E6 mato e lixo não passam de 30 cm: abaixo do joelho de quem está agachado.
   E7 o morro fecha a volta inteira e não sobe mais de 24 graus vista a rua ou o
      mirante, a altura que as fachadas de hoje já tapam no meio da rua.
   E8 a linha de captura de cada bandeira dá a volta inteira, no raio de sempre e
      a até 6 cm do piso ou do espelho do degrau; o disco de tinta não aparece.

   Mutantes: ligado-sempre, parede-com-corpo, familia-perdida, mapa-no-kit,
   peca-baixa, fio-baixo, mato-alto, morro-alto, linha-curta, disco-de-volta.
   Uso: node tools/eval/escadao-hd-check.mjs [--mutante=<nome>]
   ============================================================================ */
import { readdirSync, readFileSync } from 'node:fs';
import { THREE, MAPS, bootGame, initTextures } from './harness.mjs';
import { morroDoKit } from '../../public/js/kit_favela_horizonte.js';
import { PEDRAS, PICOS } from '../../public/js/map_escadao_hd.js';

const MUTANTES = ['ligado-sempre', 'parede-com-corpo', 'familia-perdida', 'mapa-no-kit', 'peca-baixa', 'fio-baixo', 'mato-alto', 'morro-alto', 'linha-curta', 'disco-de-volta'];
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

const MINIMO = { reboco: 40, bloco: 30, concreto: 60, janela: 20, porta: 10, veneziana: 4, telha: 10, asfalto: 1, cimento: 3, terra: 2 };
if (mutante === 'familia-perdida') kit.conta.bloco = 0;
for (const [f, n] of Object.entries(MINIMO)) cobra((kit.conta[f] || 0) >= n, `E3 família ${f}: ${kit.conta[f] || 0} malhas, mínimo ${n}`);
const sobrou = new Set(); w.root.traverse((o) => { if (o.isMesh && !o.material.name && o.material.map && ['8ba7a4', 'd7ccb1', 'bf9176', 'a9b38d'].includes(o.material.color?.getHexString())) sobrou.add(o.material.color.getHexString()); });
cobra(!sobrou.size, `E3 tinta sem vestir: ${[...sobrou].join(', ')}`);

const MAPAS = /escad[aã]o|c[oó]rrego|campinho|campomorro|quebrada|lajes?_|mirante/i, modulos = readdirSync(JS).filter((f) => /^kit_favela.*\.js$/.test(f));
cobra(modulos.length >= 7, `E4 esperava 7 módulos do kit, achei ${modulos.length}`);
for (const f of modulos) { const fonte = readFileSync(new URL(f, JS), 'utf8') + (mutante === 'mapa-no-kit' ? '\n// escadao' : ''); cobra(!MAPAS.test(fonte), `E4 ${f} cita um mapa: ${fonte.match(MAPAS)?.[0]}`); }

/* O mutante estraga a peça ou o terreno, nunca a conta: assim uma medida quebrada também aparece. */
const move = (malha, f) => { const p = malha.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, f(p.getX(i), p.getY(i), p.getZ(i))); };
if (mutante === 'peca-baixa') move(kit.pecas.pecas, (x, y) => y - 1.5);
if (mutante === 'fio-baixo') move(kit.pecas.fita, (x, y) => y - 2.5);
if (mutante === 'mato-alto') move(kit.miudo, (x, y, z) => { const g = w.groundHeightAt(x, z, y); return g + (y - g) * 3; });
if (mutante === 'morro-alto') kit.morro = morroDoKit({ planta: kit.planta, picos: PICOS.map(([rumo, alto, larg]) => [rumo, alto * 2, larg]), pedras: PEDRAS });

/* Vértices do enfeite sobre o piso jogável, medidos do chão logo abaixo. `yRef` escolhe a laje certa. */
const dentro = (x, z) => Math.abs(x) < 17.25 && Math.abs(z) < 39.25, v = new THREE.Vector3();
function alturas(malha) { const p = malha.geometry.attributes.position, saida = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(malha.matrixWorld); if (dentro(v.x, v.z)) saida.push({ x: v.x, y: v.y, z: v.z, h: v.y - w.groundHeightAt(v.x, v.z, v.y) }); } return saida; }
const parede = (q) => w.colliders.some((c) => q.x > c.minX - 0.2 && q.x < c.maxX + 0.2 && q.z > c.minZ - 0.2 && q.z < c.maxZ + 0.2 && q.y > c.minY - 0.4 && q.y < c.maxY + 0.4);
const baixas = alturas(kit.pecas.pecas).filter((q) => q.h < 2.3 && !parede(q));
cobra(!baixas.length, `E5 ${baixas.length} vértices de enfeite soltos abaixo de 2,3 m, ex.: ${JSON.stringify(baixas[0])}`);
const fio = Math.min(...alturas(kit.pecas.fita).map((q) => q.h)); cobra(fio >= 2.4, `E5 fio a ${fio.toFixed(2)} m do piso`);
const mato = Math.max(...alturas(kit.miudo).map((q) => q.h)); cobra(mato <= 0.3 && mato > 0.05, `E6 miudeza com ${mato.toFixed(2)} m`);

const altura = kit.morro.userData.kfAltura; let pico = 0, borda = Infinity;
for (let a = 0; a < 360; a += 3) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); let alto = -9; for (let d = 60; d <= 340; d += 4) { const y = altura(c * d, s * d); alto = Math.max(alto, y); for (const [ox, oy, oz] of [[0, 1.62, 26], [0, 9.18, -20]]) pico = Math.max(pico, Math.atan2(y - oy, Math.hypot(c * d - ox, s * d - oz)) * 180 / Math.PI); } borda = Math.min(borda, alto); }
cobra(pico <= 24, `E7 morro sobe ${pico.toFixed(1)} graus`); cobra(borda >= 14, `E7 a serra tem um vão de ${borda.toFixed(1)} m`);

for (const p of novo.ctfPts) {
  if (mutante === 'linha-curta') move(p.ring, (x, y) => y + 0.4); if (mutante === 'disco-de-volta') p.zone.visible = true;
  const q = p.ring.geometry.attributes.position, setores = new Set(); let raio = 0, longe = 0; p.ring.updateWorldMatrix(true, false);
  for (let i = 0; i < q.count; i++) {
    v.fromBufferAttribute(q, i).applyMatrix4(p.ring.matrixWorld); const x = v.x - p.x, z = v.z - p.z; setores.add(Math.floor((Math.atan2(z, x) + Math.PI) / Math.PI * 36) % 72); raio = Math.max(raio, Math.abs(Math.hypot(x, z) - p.r));
    const pisos = [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]].map(([i, j]) => w.groundHeightAt(v.x + i, v.z + j)); longe = Math.max(longe, v.y - Math.max(...pisos), Math.min(...pisos) - v.y);
  }
  cobra(p.ring.visible && setores.size >= 72 && raio < 0.06 && longe < 0.06, `E8 linha da bandeira ${p.id}: ${setores.size} de 72 setores, raio fora ${raio.toFixed(2)} m, longe do piso ${longe.toFixed(2)} m`);
  cobra(!p.zone.visible, `E8 o disco de tinta da bandeira ${p.id} voltou`);
}
cobra(novo.ctfPts.length === w.ctfPoints.length, `E8 ${novo.ctfPts.length} bandeiras`);

if (mutante) {
  if (!erros.length) { console.error(`ESCADAO-HD: o mutante ${mutante} passou`); process.exit(1); }
  console.log(`ESCADAO-HD: mutante ${mutante} mordido: ${erros[0]}`); process.exit(0);
}
if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log(`ESCADAO-HD PASS: ${Object.entries(kit.conta).map(([k, n]) => `${k} ${n}`).join(', ')}; ${kit.pecas.lajes} lajes, ${kit.pecas.vaos} vãos; fio a ${fio.toFixed(2)} m, miudeza ${mato.toFixed(2)} m, morro ${pico.toFixed(1)} graus, serra ${borda.toFixed(1)} m`);
process.exit(0);
