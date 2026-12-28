/* brasilia-hd-check.mjs: a Praça HD está na planta A, liga os dois times e segura a visada?
 *
 *   C1 planta     cada peça da maquete existe na malha desenhada, a até 0,3 m em cada face
 *   C2 rotas      cada vaga de nascimento tem nó próprio e chega a todas as bandeiras e à outra base pelas três rotas
 *   C3 medidas    rotas a até 10% de 219/184/232 m; bandeira do meio equidistante a menos de 5%
 *   C4 nascer     nenhuma vaga vê vaga do outro time
 *   C5 desníveis  o corpo do jogo desce e sobe as escadas, a trincheira e o pódio; nas cavas, o chão é o desenhado
 *   C6 visada     a maior linha de tiro livre não passa dos 189 m da planta
 *   C7 armas      quantidade e variedade não abaixo da praca_poderes
 *   C8 honesto    colisor que alcança o corpo tem malha desenhada na face dele
 *   C9 peso       até 60 chamadas de desenho e 60 mil triângulos
 *   C10 rotas     parte do caminho das vagas às bandeiras que passa fora do centro
 *   C11 longas    linhas de tiro livres acima de 120 m entre pontos andáveis a cada 3 m
 *   C12 mastros   mastro e pano de cada bandeira não atravessam o teto
 *   C13 salões    o remendo do vidro, do piso polido, da areia na calçada, do contato com o chão, da folha, da grama e da pedra velha pega no shader do Three da casa, e o relevo do kit fica do lado certo
 *   C14 ladrilho  pedra das peças prontas sem textura esticada (até 10% da área com um lado 2x o outro) e placas da cuia do Congresso em fiadas de nível
 *   C15 espalhar  cinco bandeiras, nenhuma com a rota do centro como a mais próxima
 *   C16 anel      o corpo cabe no mastro e em quase todo o anel de captura, no mesmo nível
 *   C17 entradas  dá para chegar reto ao mastro por dois rumos a 90 graus ou mais um do outro
 *   C18 nomes     os nomes das bandeiras cabem na faixa do Captura no celular
 *   C19 horas     a sala inteira sorteia a mesma hora pela semente do servidor, todas saem, e a névoa é a do céu medido
 *   C20 franja    toda hora desliga a franja de cor da lente, e o composite lê o valor
 *   C21 noite     hora sem sol acende a luz elétrica, com no máximo duas lâmpadas calculadas por pixel; a luz do poste e a da fachada não pintam de barro o chão na sombra da lua, a poça não passa por cima de cava, e o palmeiral tem luz no tronco
 *   C22 biombo    o vidro da base é transparente para quem nasce: o ponto de dentro fica do lado das vagas
 *   C23 kit       todo material pedido por uma peça existe no kit, e todo arquivo citado pelo kit está na pasta
 *   C24 horizonte muro escuro e cobertura solta não tapam a vista da praça para o STF, o Planalto e o Congresso
 *   C25 rua       nenhuma cobertura solta em cima do asfalto ou da guia
 *   C26 cinturao  a fita de mata do fundo fecha o horizonte em todo rumo, menos no eixo da Esplanada
 *   C27 ceu       o céu pedido para a hora passada, se chegar por último, não troca o reflexo da hora da partida
 *   C28 serra     os morros vão com a câmera e são desenhados antes de tudo: nunca tapam a mata
 *   C29 sebe      a cerca viva desenhada cobre todo colisor de sebe, sem sair dele nem cair onde não há colisor
 *   C30 luz       a luz do céu assada é a da praça de hoje: a conta refeita em pontos sorteados dá o mesmo valor
 *   C31 rente     broto e grama passam no máximo 12 cm da caixa e do chão, a grama falha onde o chão mostra terra sem terminar em linha reta, e planta à vista nunca fica fora da lista
 *   C33 palmeira  o tronco inclinado segue no colisor na altura do corpo, cada fronde gira presa na coroa, no desenho e na sombra, e o tronco simples que segura bala não sai de dentro do desenhado
 *   C34 mata      árvore solta vira para a câmera e escolhe a foto dela, a primeira fila só troca de peça, e à noite a mata recebe a luz da cidade
 *   C35 calçada   cada pano de pedra tem giro próprio: em 30 m de praça o mesmo trecho quase não volta igual, e pano vizinho nunca repete o giro; a pedra é miúda e a junta, fina; o desenho ainda se lê a 15 m
 *   C36 contato   toda base pousada na calçada tem sombra e terra em volta, numa malha só, sem pairar sobre buraco nem aparecer no piso polido
 *   C37 beiras    asfalto encosta na guia, escada da trincheira tem soleira, anel de captura não passa por buraco e a barreira não tem dobra riscada
 *   C38 móveis    toda mesa, cadeira e armário da Casa de Chá tem corpo sólido no lugar do desenho e fica fora do anel de captura
 *   C39 pombos    pousam em chão livre, fora dos anéis, não seguram bala, fogem em bando de quem chega perto e voltam
 *
 * Referência de C1: brasilia-hd-maquete.json, gerado por brasilia-hd-maquete.mjs. Os números de
 * C3 e C6 são os da planta (folhas/planta-a.svg da mesma maquete). O piso de C10 é o meio entre
 * as duas plantas medidas: 7,9% com as bandeiras em linha no centro, 48,3% com uma por rota.
 * O teto de C14 separa as peças aprovadas (STF e Planalto, 0 a 2%) das que o juiz viu riscadas (21 a 99%).
 * O teto de C11 é o meio entre 14.604 linhas na praça de 27 muros e 24.672 sem seis deles.
 *
 * C15 vem de partidas só de bots em 44 plantas de cinco bandeiras: com alguma mais perto da rota do
 * centro, nenhuma planta baixou de 46% das mortes no centro; sem nenhuma, vão de 35% a 61%.
 * O piso de C16 é o meio entre o pior anel escolhido (93%) e o do canteiro de (47, 31), 66%.
 * C18, no jogo a 844 x 390: a faixa tem 523 px e corta nos dois lados com 44 caracteres em cinco
 * nomes; com 24 cabe, até com os dois placares em dois dígitos (508 px).
 * Os tetos de C24 são o meio entre a praça de 27 muros, em que a planta A e os oito de fora viravam cerca,
 * e a de dez muros e doze canteiros altos: muro escuro 36,3% e 13,8% dos rumos, maior faixa seguida 27,4
 * e 12,6 graus, cobertura solta de qualquer tipo 37,3% e 31,7%. Rumo a cada grau, na altura do olho.
 * C26 com a fita antiga, de 222 x 218 m: 132 de 11.139 rumos passavam por dois cantos abertos.
 *
 * Teto do vermelho sobre o azul na luz do chão (C21): meio geométrico entre a que o juiz 6 viu como barro (poste 1/0,3 = 3,3; sombra em
 * 04-stf (1330, 680, 1420, 700) com 94, 70, 46) e a de hoje (1/0,6 = 1,7). Na laje deitada, a da fachada era 1/0,55 = 1,8.
 *
 * O teto de C35 é o meio geométrico entre a calçada que o juiz viu virar onda (133 cópias iguais em 30 x 30 m, ladrilho
 * de 2,6 m com o mesmo giro na praça toda) e a de panos girados (6 na pior janela).
 * Pedra e junta saem da própria textura: metros de linha reta por junta cruzada e parte escura dela. Os tetos são o meio entre a
 * calçada de hoje (5,7 cm e 18%) e a que o juiz cego recusou como pedra grande demais (9,1 cm e 28%).
 * O piso de contraste é o da arte no trecho mais distante que o juiz 6 mediu: 01-congresso (650, 1225, 950, 1255), variação 16,5 sobre
 * brilho 190,9 = 0,086. A calçada que virava mancha clara dá 0,046 nesta conta e 0,049 na foto dela, 04-stf (450, 650, 800, 720).
 * Conta: um pixel a 15 m, com o olho a 1,62 m e 70 graus de lente em mil linhas, cobre 2,1 x 19 cm de chão.
 *
 *   node tools/eval/brasilia-hd-check.mjs [--mutante=<nome>]   o mutante sai 0 se a cláusula acendeu */
import { readFileSync, readdirSync } from 'node:fs';
import { THREE, MAPS, initTextures, bootGame } from './harness.mjs';
import { saloes } from '../../public/js/map_brasilia_hd_saloes.js';
import { luzesDaNoite } from '../../public/js/map_brasilia_hd_noite.js';
import { PASSO as PANO, comGramado, comAreiaNaJunta, falhaDaGrama, pisoDePedra, semFolga, uvEmMetros } from '../../public/js/map_brasilia_hd_chao.js';
import { azulejo } from '../../public/js/map_brasilia_hd_cha.js';
import { pinturaDeOnibus } from '../../public/js/map_brasilia_hd_onibus.js';
import { pombos } from '../../public/js/map_brasilia_hd_pombos.js';
import { acerta, bordaMacia, folhaViva, kitDeMateriais, lonaCosturada, numeraVidros, semBrilho, semClarao } from '../../public/js/map_brasilia_hd_pecas.js';
import { comIdade, medeParede } from '../../public/js/map_brasilia_hd_idade.js';
import { copaVaria } from '../../public/js/map_brasilia_hd_copas.js';
import { caixasDeSebe, postosDasArvores, postosDasPalmeirasDoGramado, postosDoCinturao, postosDoHorizonte, primeiraFila } from '../../public/js/map_brasilia_hd_postos.js';
import { sebesVivas } from '../../public/js/map_brasilia_hd_sebe.js';
import { canteirosDeGrama, soleirasDeEscada } from '../../public/js/map_brasilia_hd_bordas.js';
import { comContato, malhaDeContato, pegadasDaPraca } from '../../public/js/map_brasilia_hd_contato.js';
import { brotos, encolheLonge, grama, tapete } from '../../public/js/map_brasilia_hd_rente.js';
import { serraAoFundo } from '../../public/js/map_brasilia_hd_serra.js';
import { panoDaBandeira, panosDeCaptura } from '../../public/js/map_brasilia_hd_vivos.js';
import { GRADE, assaCeu, volumeDaImagem, xDaColuna } from '../../public/js/map_brasilia_hd_ceu_assado.js';
import { pracaVestida, triangulosDaPraca } from './brasilia-hd-malha.mjs';
import { arvoreDe, direcoes, tracador } from './brasilia-hd-raio.mjs';
import { GLTFLoader } from '../../public/vendor/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../public/vendor/meshopt_decoder.module.js';
import { LUGARES, NASCIMENTOS, CAVAS, FORA_DA_PLANTA } from '../../public/js/map_brasilia_hd_lugares.js';

const ID = 'praca_poderes_hd', REFERENCIA = 'praca_poderes';
const TOL = 0.3, PLANO = { oeste: 219, centro: 184, leste: 232 }, VISADA_MAX = 189, OLHO = 1.62, FORA_MIN = 0.28, LONGA = 120, LONGAS_MAX = 19600, BANDEIRAS_MIN = 5, ANEL_LIVRE = 0.8, LETRAS_MAX = 24;
const SOLTOS = ['muro-granito', 'canteiro', 'barreira', 'banco', 'barraca'], ESCURO_MAX = 0.25, FAIXA_MAX = 20, SOLTO_MAX = 0.345;
const PONTOS_DE_LUZ = 1500; const TETO_CHAMADAS = 60, TETO_TRIANGULOS = 60000, DT = 1 / 60;
const MUTANTES = {
  'lugar-deslocado': 'C1', 'giro-trocado': 'C1', 'escada-fechada': 'C2', 'nascer-preso': 'C2', 'rota-esticada': 'C3', 'bandeira-deslocada': 'C3',
  'nascer-exposto': 'C4', 'degrau-alto': 'C5', 'cava-tapada': 'C5', 'visada-aberta': 'C6', 'menos-armas': 'C7', 'pegada-gorda': 'C8', 'malha-solta': 'C9', 'bandeiras-no-eixo': 'C10', 'muros-no-chao': 'C11', 'mastro-inteiro': 'C12', 'three-trocado': 'C13', 'relevo-avesso': 'C13', 'nevoa-no-biombo': 'C13', 'laje-riscada': 'C13', 'pedra-esticada': 'C14', 'placa-torta': 'C14', 'bandeira-no-pombal': 'C15', 'bandeira-a-menos': 'C15', 'bandeira-no-canteiro': 'C16', 'salao-fechado': 'C17', 'nomes-compridos': 'C18', 'hora-por-cliente': 'C19', 'franja-ligada': 'C20', 'noite-apagada': 'C21', 'barreira-no-breu': 'C21', 'poste-laranja': 'C21', 'laje-de-barro': 'C21', 'palmeira-no-breu': 'C21', 'poca-na-cava': 'C21', 'biombo-avesso': 'C22', 'material-renomeado': 'C23', 'textura-perdida': 'C23', 'muros-em-fila': 'C24', 'canteiros-em-fila': 'C24', 'muro-na-rua': 'C25', 'cinturao-aberto': 'C26', 'ceu-atrasado': 'C27', 'serra-parada': 'C28', 'sebe-esquecida': 'C29', 'luz-velha': 'C30', 'broto-comprido': 'C31', 'falha-trocada': 'C31', 'tapete-curto': 'C31', 'luz-dobrada': 'C32', 'copa-avessa': 'C33', 'palmeira-torta': 'C33', 'tronco-a-prumo': 'C33', 'tronco-reto': 'C33', 'carta-parada': 'C34', 'mata-apagada': 'C34', 'leque-igual': 'C35', 'leque-miudo': 'C35', 'pedra-grande': 'C35', 'junta-larga': 'C35', 'desenho-apagado': 'C35', 'base-limpa': 'C36', 'contato-no-buraco': 'C36', 'guia-solta': 'C37', 'escada-sem-soleira': 'C37', 'anel-no-buraco': 'C37', 'contorno-no-buraco': 'C37', 'dobra-riscada': 'C37', 'mesa-sem-corpo': 'C38', 'mesa-no-anel': 'C38', 'moita-reta': 'C31', 'pombo-no-muro': 'C39', 'pombo-manso': 'C39',
};
const MUTANTE = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice(10);
if (MUTANTE && !MUTANTES[MUTANTE]) { console.error(`mutante desconhecido: ${MUTANTE}`); process.exit(2); }

const vermelhas = new Set();
const cobra = (id, ok, texto) => { if (!ok) vermelhas.add(id); if (!ok || !MUTANTE) console.log(`${ok ? '✓' : '✗'} ${id} ${texto}`); };
const encerra = () => {
  if (!MUTANTE) { console.log(vermelhas.size ? `REPROVADO: ${[...vermelhas].join(', ')}` : 'APROVADO'); process.exit(vermelhas.size ? 1 : 0); }
  const mordeu = vermelhas.has(MUTANTES[MUTANTE]);
  console.log(mordeu ? `mutante ${MUTANTE}: ${MUTANTES[MUTANTE]} acendeu` : `MUTANTE CEGO: ${MUTANTE} não acendeu ${MUTANTES[MUTANTE]}`);
  process.exit(mordeu ? 0 : 1);
};
const mutou = (n, oque) => { if (!n) { console.error(`MUTANTE NÃO APLICOU: ${MUTANTE} (${oque})`); process.exit(2); } };

if (!MAPS[ID]) { cobra('C1', false, `mapa ${ID} fora do registro`); encerra(); }
/* Antes de montar: a primeira vaga entra na parede branca do respawn. */
if (MUTANTE === 'nascer-preso') Object.assign(NASCIMENTOS.E[0], { x: -12, z: -90.5 });
const textures = initTextures();
const g = bootGame(ID, { textures, ctf: true, seed: 24122, bots: 4 });
const W = g.world, { nodes, adj } = W.waypoints;
W.root.updateMatrixWorld(true);
const malhas = []; W.root.traverse((o) => { if (o.isMesh) malhas.push(o); });
const faixas = malhas.flatMap((m) => (m.userData.faixas || []).map((f) => ({ ...f, malha: m })));

/* ---------- mutações no objeto real ---------- */
const mexeVertices = (filtro, fn) => {
  let n = 0;
  for (const f of faixas.filter(filtro)) { const p = f.malha.geometry.attributes.position; for (let k = f.inicio; k < f.inicio + f.total; k++) { fn(p, k); n++; } }
  return n;
};
if (MUTANTE === 'lugar-deslocado') mutou(mexeVertices((f) => f.lugar === 'museu-cidade', (p, k) => p.setX(k, p.getX(k) + 0.5)), 'museu-cidade');
if (MUTANTE === 'giro-trocado') mutou(mexeVertices((f) => f.lugar === 'muro-granito' && f.peca < 2, (p, k) => p.setZ(k, 2 * -30 - p.getZ(k))), 'muro-granito');
if (MUTANTE === 'escada-fechada') {
  let n = 0;
  const noSul = (i) => nodes[i].x > 38 && nodes[i].x < 44 && nodes[i].z > 17 && nodes[i].z < 23;
  adj.forEach((l, i) => { const fica = l.filter((j) => !noSul(i) && !noSul(j)); n += l.length - fica.length; adj[i] = fica; });
  mutou(n, 'arestas da escada sul');
}
if (MUTANTE === 'rota-esticada') {
  let n = 0;
  const naFaixa = (i) => Math.abs(nodes[i].x) < 27 && nodes[i].z > -34 && nodes[i].z < -28;
  adj.forEach((l, i) => { const fica = l.filter((j) => !naFaixa(i) && !naFaixa(j)); n += l.length - fica.length; adj[i] = fica; });
  mutou(n, 'faixa entre Candangos e Pombal');
}
if (MUTANTE === 'bandeira-deslocada') { const m = W.ctfPoints.find((p) => p.id === 'MID'); mutou(m, 'MID'); m.z += 12; }
if (MUTANTE === 'bandeiras-no-eixo') { const laterais = W.ctfPoints.filter((p) => p.id !== 'MID'); mutou(laterais.length, 'laterais'); laterais.forEach((p, k) => Object.assign(p, k % 2 ? { x: 5, z: -40 } : { x: -5, z: 40 })); }
if (MUTANTE === 'bandeira-no-pombal') { const m = W.ctfPoints.find((p) => p.id === 'MID'); mutou(m, 'MID'); Object.assign(m, { x: 0, z: 0 }); }
if (MUTANTE === 'bandeira-a-menos') mutou(W.ctfPoints.pop(), 'bandeiras');
if (MUTANTE === 'bandeira-no-canteiro') { const p = g.ctfPts.find((q) => q.id === 'S'); mutou(p, 'S'); Object.assign(p, { x: 47, z: 31 }); }
if (MUTANTE === 'nomes-compridos') { const p = g.ctfPts.find((q) => q.id === 'E'); mutou(p, 'E'); p.label = "ESPELHO D'ÁGUA"; }
if (MUTANTE === 'salao-fechado') {
  const p = g.ctfPts.find((q) => q.id === 'B'); mutou(p, 'B');
  const parede = (x0, x1, z0, z1) => ({ minX: p.x + x0, maxX: p.x + x1, minZ: p.z + z0, maxZ: p.z + z1, minY: -2, maxY: 1.5, lugar: 'mutante' });
  W.colliders = [...W.colliders, parede(-4.2, -4, -6, 4.2), parede(4, 4.2, -6, 4.2), parede(-4.2, 4.2, 4, 4.2)];
}
if (MUTANTE === 'muros-no-chao') {
  const alto = (f) => { const p = f.malha.geometry.attributes.position; return f.lugar === 'canteiro' && FORA_DA_PLANTA.canteiros.some(([x, z, w, d]) => Math.abs(p.getX(f.inicio) - x) < w / 2 + 0.1 && Math.abs(p.getZ(f.inicio) - z) < d / 2 + 0.1); };
  mutou(faixas.filter(alto).length === 2 * FORA_DA_PLANTA.canteiros.length, 'canteiros altos'); mexeVertices(alto, (p, k) => p.setY(k, 0));
}
/* Estica cada peça 2,5 vezes pelo lado maior, a partir do próprio meio. */
if (MUTANTE === 'muros-em-fila' || MUTANTE === 'canteiros-em-fila') {
  let n = 0;
  for (const f of faixas.filter((q) => q.lugar === (MUTANTE === 'muros-em-fila' ? 'muro-granito' : 'canteiro'))) {
    const p = f.malha.geometry.attributes.position, ks = Array.from({ length: f.total }, (_, k) => f.inicio + k), lado = (g) => { const l = ks.map((k) => g.call(p, k)); return [Math.min(...l), Math.max(...l)]; };
    const [x0, x1] = lado(p.getX), [z0, z1] = lado(p.getZ), emX = x1 - x0 > z1 - z0, meio = emX ? (x0 + x1) / 2 : (z0 + z1) / 2;
    for (const k of ks) { if (emX) p.setX(k, meio + 2.5 * (p.getX(k) - meio)); else p.setZ(k, meio + 2.5 * (p.getZ(k) - meio)); n++; }
  }
  mutou(n, 'peças esticadas');
}
if (MUTANTE === 'muro-na-rua') { const alvo = faixas.find((f) => f.lugar === 'muro-granito'), z = alvo.malha.geometry.attributes.position.getZ(alvo.inicio); mutou(mexeVertices((f) => f === alvo, (p, k) => p.setZ(k, p.getZ(k) - z - 51.5)), 'muro-granito'); }
if (MUTANTE === 'mastro-inteiro') { const baixos = g.ctfPts.filter((p) => p.pole.scale.y < 1); mutou(baixos.length, 'mastros curtos'); for (const p of baixos) { p.pole.position.y += p.pole.geometry.parameters.height * (1 - p.pole.scale.y) / 2; p.pole.scale.y = 1; } }
if (MUTANTE === 'nascer-exposto') { mutou(W.occluders.length, 'occluders'); W.occluders.length = 0; }
if (MUTANTE === 'degrau-alto') { const gh = W.groundHeightAt; mutou(gh(41, 20) < -0.5, 'escada sul'); W.groundHeightAt = (x, z, y) => (x > 38 && x < 44 && z > 19 && z < 20 ? -1.7 : gh(x, z, y)); }
/* Só tapa fora da linha em que o corpo anda: quem tem de acender é a varredura. */
if (MUTANTE === 'cava-tapada') { const gh = W.groundHeightAt, fora = (x, z) => Math.abs(x + 28) > 0.6 && Math.abs(x + 28) < 2 && z > -12 && z < -3; mutou(gh(-29, -6) < -3, 'trincheira'); W.groundHeightAt = (x, z, y) => (fora(x, z) ? 0 : gh(x, z, y)); }
if (MUTANTE === 'visada-aberta') { const antes = W.occluders.length; W.occluders = W.occluders.filter((o) => !/escuro|sebe|baixo|branco|blindado/.test(o.name)); mutou(antes - W.occluders.length, 'occluders por nome'); }
if (MUTANTE === 'pegada-gorda') { const c = W.colliders.filter((k) => k.lugar === 'luminaria' && k.maxY > 5); mutou(c.length, 'postes'); for (const k of c) { k.minX -= 0.6; k.maxX += 0.6; } }
if (MUTANTE === 'malha-solta') { const antes = malhas.length; for (let k = 0; k < 60; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), malhas[0].material); W.root.add(m); malhas.push(m); } mutou(malhas.length - antes, 'malhas'); }

/* ---------- C1 ---------- */
const maquete = JSON.parse(readFileSync(new URL('./brasilia-hd-maquete.json', import.meta.url))).lugares;
const pecas = new Map();
const v = new THREE.Vector3();
for (const f of faixas) {
  const chave = `${f.lugar}/${f.peca}`, p = f.malha.geometry.attributes.position;
  if (!pecas.has(chave)) pecas.set(chave, { lugar: f.lugar, caixa: new THREE.Box3(), pontos: new Map() });
  const alvo = pecas.get(chave);
  for (let k = f.inicio; k < f.inicio + f.total; k++) { v.fromBufferAttribute(p, k).applyMatrix4(f.malha.matrixWorld); alvo.caixa.expandByPoint(v); alvo.pontos.set(`${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`, [v.x, v.z]); }
}
const covariancia = (pontos) => { const l = [...pontos.values()], n = l.length, mx = l.reduce((s, p) => s + p[0], 0) / n, mz = l.reduce((s, p) => s + p[1], 0) / n; return l.reduce((s, p) => s + p[0] * p[1], 0) / n - mx * mz; };
const desvio = ({ caixa: b }, q) => Math.max(...[b.min.x - q[1], b.min.y - q[2], b.min.z - q[3], b.max.x - q[4], b.max.y - q[5], b.max.z - q[6]].map(Math.abs));
let total = 0, pior = 0;
const erros = [];
for (const [lugar, ref] of Object.entries(maquete)) {
  const minhas = [...pecas.values()].filter((p) => p.lugar === lugar);
  if (!minhas.length) { erros.push(`${lugar}: ausente`); continue; }
  ref.pecas.forEach((q, k) => {
    total++;
    const [d, p] = minhas.map((m) => [desvio(m, q), m]).sort((a, b) => a[0] - b[0])[0];
    if (d > TOL) erros.push(`${lugar} ${q[0]} [${q.slice(1).join(' ')}]: ${d.toFixed(2)} m`); else pior = Math.max(pior, d);
    const giro = ref.giros[k];
    if (d <= TOL && giro && p.pontos.size === 8 && Math.abs(covariancia(p.pontos) - giro) > Math.max(0.05, Math.abs(giro) * 0.3)) erros.push(`${lugar} ${q[0]} [${q.slice(1).join(' ')}]: girada para o lado errado`);
  });
  for (const [x, z] of ref.pes) {
    total++;
    const d = Math.min(...minhas.filter((m) => m.caixa.min.y < 0.1).map((m) => Math.hypot((m.caixa.min.x + m.caixa.max.x) / 2 - x, (m.caixa.min.z + m.caixa.max.z) / 2 - z)));
    if (!(d <= TOL)) erros.push(`${lugar} pé [${x} ${z}]: ${d.toFixed(2)} m`); else pior = Math.max(pior, d);
  }
}
cobra('C1', !erros.length, `${total} peças de ${Object.keys(maquete).length} lugares; pior desvio aceito ${pior.toFixed(3)} m, ${erros.length} fora${erros.slice(0, 12).map((e) => `\n     ${e}`).join('')}`);
if (!MUTANTE) console.log(`     fora da planta A: ${[...new Set([...pecas.values()].map((p) => p.lugar))].filter((l) => !maquete[l]).join(', ') || 'nada'}, ${FORA_DA_PLANTA.muros.length} muros e ${FORA_DA_PLANTA.canteiros.length} canteiros altos`);

/* ---------- C2 e C3 ---------- */
const comprimento = (cam) => cam.slice(1).reduce((s, i, k) => s + Math.hypot(nodes[i].x - nodes[cam[k]].x, nodes[i].z - nodes[cam[k]].z), 0);
const perto = (x, z) => W.nearestWaypoint(x, z, W.groundHeightAt(x, z));
function percorre(pontos) {
  const cam = [perto(...pontos[0])];
  for (const p of pontos.slice(1)) {
    const alvo = perto(...p), trecho = W.findPath(cam.at(-1), alvo);
    if (trecho.at(-1) !== alvo || trecho.some((n, k) => k && !adj[trecho[k - 1]].includes(n)) || Math.hypot(nodes[alvo].x - p[0], nodes[alvo].z - p[1]) > 3) return null;
    cam.push(...trecho.slice(1));
  }
  return cam;
}
/* Contornar a rota não é andar por ela: cada nó fica perto do traçado da planta. */
const DESVIO_ROTA = 7;
const noTracado = (i, plano) => plano.slice(1).some(([bx, bz], k) => {
  const [ax, az] = plano[k], t = Math.max(0, Math.min(1, ((nodes[i].x - ax) * (bx - ax) + (nodes[i].z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
  return Math.hypot(nodes[i].x - ax - t * (bx - ax), nodes[i].z - az - t * (bz - az)) <= DESVIO_ROTA;
});
const bases = { E: W.spawns.E, B: W.spawns.B }, bandeira = (id) => { const p = W.ctfPoints.find((q) => q.id === id); return [p.x, p.z]; };
const semCaminho = [];
for (const [time, vagas] of Object.entries(bases)) for (const v of vagas) if (!nodes.some((n) => n.x === v.x && n.z === v.z)) semCaminho.push(`${time}(${v.x}) nasce dentro de colisor: sem nó próprio`);
for (const [time, vagas] of Object.entries(bases)) for (const vaga of vagas) {
  const outra = bases[time === 'E' ? 'B' : 'E'];
  for (const p of W.ctfPoints) if (!percorre([[vaga.x, vaga.z], [p.x, p.z]])) semCaminho.push(`${time}(${vaga.x}) até ${p.label}`);
  for (const [rota, plano] of Object.entries(W.rotas)) {
    const miolo = plano.slice(1, -1), ida = time === 'E' ? miolo : [...miolo].reverse();
    const cam = percorre([[vaga.x, vaga.z], ...ida]);
    if (!cam || !cam.every((i) => noTracado(i, [...plano, ...vagas.map((q) => [q.x, q.z]), plano[0]]))) { semCaminho.push(`${time}(${vaga.x}) pela rota ${rota}`); continue; }
    for (const destino of outra) if (!percorre([ida.at(-1), [destino.x, destino.z]])) semCaminho.push(`${time}(${vaga.x}) rota ${rota} até a vaga ${destino.x}`);
  }
}
const pares = Object.values(bases).reduce((s, b) => s + b.length, 0);
cobra('C2', !semCaminho.length, `${pares} vagas x ${W.ctfPoints.length} bandeiras x ${Object.keys(W.rotas).length} rotas, ${nodes.length} nós; ${semCaminho.length} sem caminho${semCaminho.slice(0, 6).map((e) => `\n     ${e}`).join('')}`);
for (const [rota, alvo] of Object.entries(PLANO)) {
  const cam = percorre(W.rotas[rota]), m = cam ? comprimento(cam) : NaN;
  cobra('C3', Math.abs(m - alvo) <= alvo * 0.1, `rota ${rota}: ${m.toFixed(1)} m (planta ${alvo}, ${((m / alvo - 1) * 100).toFixed(1)}%)`);
}
const media = (vagas) => vagas.reduce((s, q) => s + (comprimento(percorre([[q.x, q.z], bandeira('MID')]) || [0]) || NaN), 0) / vagas.length;
const [dE, dB] = [media(bases.E), media(bases.B)];
cobra('C3', Math.abs(dE - dB) / Math.max(dE, dB) < 0.05, `bandeira do meio: norte ${dE.toFixed(1)} m, sul ${dB.toFixed(1)} m (${(Math.abs(dE - dB) / Math.max(dE, dB) * 100).toFixed(1)}%)`);

/* ---------- C4 ---------- */
const A = new THREE.Vector3(), B = new THREE.Vector3(), raio = new THREE.Raycaster();
const livre = (a, ya, b, yb) => { A.set(a.x, ya, a.z); B.set(b.x, yb, b.z); const d = A.distanceTo(B); raio.set(A, B.sub(A).normalize()); raio.near = 0; raio.far = d; return !g._raioBloqueado(raio); };
let veem = 0;
for (const a of bases.E) for (const b of bases.B) for (const h of [0.3, 1.1, OLHO]) {
  const ya = W.groundHeightAt(a.x, a.z), yb = W.groundHeightAt(b.x, b.z);
  if (livre(a, ya + OLHO, b, yb + h) || livre(b, yb + OLHO, a, ya + h)) veem++;
}
cobra('C4', !veem, `${bases.E.length * bases.B.length} pares de vagas em 3 alturas: ${veem} com visada`);

/* ---------- C5 ---------- */
const corpo = g.player;
function anda(pontos) {
  const [x0, z0] = pontos[0], y = [];
  corpo.pos.set(x0, W.groundHeightAt(x0, z0), z0); corpo.vel.set(0, 0, 0);
  Object.assign(corpo, { alive: true, grounded: true, mantle: null, yaw: 0, pitch: 0, crouchF: 0, scoped: false, weapon: 'knife', _spaceHeld: false, jumpBufferedUntil: 0, coyoteUntil: 0 });
  for (const [x, z] of pontos.slice(1)) {
    const limite = Math.ceil((Math.hypot(x - corpo.pos.x, z - corpo.pos.z) / 3 + 1) / DT);
    let t = 0;
    for (; t < limite && Math.hypot(x - corpo.pos.x, z - corpo.pos.z) > 0.25; t++) {
      const dx = x - corpo.pos.x, dz = z - corpo.pos.z, d = Math.hypot(dx, dz);
      g.time += DT; g._moveEntity(corpo, { ax: dx / d, az: dz / d, shift: false, jump: false }, DT);
    }
    if (t === limite) return `parou em ${corpo.pos.toArray().map((c) => c.toFixed(1)).join(' ')}`;
    y.push(corpo.pos.y);
  }
  return y;
}
for (const [nome, ida, fundo] of [
  ['Casa de Chá, escada norte', [[41, -26], [41, -13]], -1.7], ['Casa de Chá, escada sul', [[41, 26], [41, 13]], -1.7],
  ['trincheira do Lúcio Costa', [[-28, -15], [-28, -4.2]], -3.6], ['rampa do STF', [[-5, 58], [-5, 73]], 1.2],
  ['escada oeste do STF', [[-24, 81.75], [-17, 81.75]], 1.2], ['escada leste do STF', [[24, 81.75], [17, 81.75]], 1.2],
]) {
  const r = anda([...ida, ida[0]]);
  cobra('C5', Array.isArray(r) && Math.abs(r[0] - fundo) < 0.1 && Math.abs(r[1]) < 0.1, `${nome}: ${Array.isArray(r) ? `${r.map((c) => c.toFixed(2)).join(' e volta a ')} m` : r}`);
}
/* Um espelho de escada: a malha tem degrau, o chão do corpo é rampa. */
const ESPELHO = 0.2, PASSO_CAVA = 0.25, tortos = [];
let cabem = 0, noNivel = 0;
for (const [x0, x1, z0, z1] of CAVAS) for (let i = 0; x0 + i * PASSO_CAVA <= x1; i++) for (let j = 0; z0 + j * PASSO_CAVA <= z1; j++) {
  const x = x0 + i * PASSO_CAVA, z = z0 + j * PASSO_CAVA, y = W.groundHeightAt(x, z);
  A.set(x, y, z); g._collide(A, 0.38);
  if (Math.hypot(A.x - x, A.z - z) > 1e-3) continue;
  cabem++; if (y === 0) noNivel++;
  raio.set(A.set(x, y + 0.45, z), B.set(0, -1, 0)); raio.near = 0; raio.far = 10;
  const piso = raio.intersectObjects(malhas, false)[0]?.point.y ?? NaN;
  if (!(Math.abs(piso - y) <= ESPELHO)) tortos.push(`(${x.toFixed(2)}, ${z.toFixed(2)}): chão ${y.toFixed(2)}, desenho ${piso.toFixed(2)}`);
}
cobra('C5', cabem > 5000 && !tortos.length, `cavas a cada ${PASSO_CAVA} m: o corpo cabe em ${cabem} pontos, ${noNivel} no nível da praça; ${tortos.length} fora do desenho${tortos.slice(0, 6).map((e) => `\n     ${e}`).join('')}`);

/* ---------- C6 ---------- */
const andavel = [], sonda = new THREE.Vector3(), PASSO = 1, DESDE = 186;
for (let x = W.bounds.minX + 0.4; x < W.bounds.maxX; x += PASSO) for (let z = W.bounds.minZ + 0.4; z < W.bounds.maxZ; z += PASSO) {
  const y = W.groundHeightAt(x, z); sonda.set(x, y, z); g._collide(sonda, 0.38);
  if (Math.hypot(sonda.x - x, sonda.z - z) > 1e-3) continue;
  const n = nodes[W.nearestWaypoint(x, z, y)];
  if (Math.hypot(n.x - x, n.z - z) < 3.2 && Math.abs(n.y - y) < 0.5) andavel.push({ x, y, z });
}
const maiorAcima = (piso) => {
  const pares = [];
  for (let i = 0; i < andavel.length; i++) for (let j = i + 1; j < andavel.length; j++) { const d = Math.hypot(andavel[i].x - andavel[j].x, andavel[i].z - andavel[j].z); if (d > piso) pares.push([d, andavel[i], andavel[j]]); }
  return pares.sort((a, b) => b[0] - a[0]).find(([, a, b]) => livre(a, a.y + OLHO, b, b.y + OLHO));
};
const maior = maiorAcima(DESDE) || maiorAcima(DESDE - 16);
cobra('C6', maior && maior[0] <= VISADA_MAX, maior ? `maior visada livre ${maior[0].toFixed(1)} m, de (${maior[1].x.toFixed(0)}, ${maior[1].z.toFixed(0)}) a (${maior[2].x.toFixed(0)}, ${maior[2].z.toFixed(0)}), em ${andavel.length} pontos a cada ${PASSO} m; teto ${VISADA_MAX}` : `nenhuma visada acima de ${DESDE - 16} m: amostra suspeita`);

/* ---------- C7 ---------- */
/* O Game tira as armas soltas do mapa fora do modo Javaporcos: conta-se o que o mapa declara e o armário. */
const declaradas = (id) => (MAPS[id].build(new THREE.Scene(), textures).pickups || []);
const arsenal = (jogo, soltas) => [...soltas, ...(jogo.drops || [])].map((p) => p.weapon);
const referencia = arsenal(bootGame(REFERENCIA, { textures, ctf: true, seed: 24122, bots: 4 }), declaradas(REFERENCIA));
const soltas = declaradas(ID);
let minhas = arsenal(g, soltas);
if (MUTANTE === 'menos-armas') { mutou(minhas.length, 'armas'); minhas = minhas.slice(0, referencia.length - 1); }
const semTipo = [...new Set(referencia)].filter((k) => !minhas.includes(k));
const porRota = Object.fromEntries(Object.keys(W.rotas).map((r) => [r, soltas.filter((p) => p.rota === r).length]));
cobra('C7', minhas.length >= referencia.length && !semTipo.length && new Set(minhas).size >= new Set(referencia).size, `${minhas.length} armas de ${new Set(minhas).size} tipos (${REFERENCIA}: ${referencia.length} de ${new Set(referencia).size})${semTipo.length ? `; faltam ${semTipo.join(', ')}` : ''}`);
cobra('C7', Object.values(porRota).every((n) => n >= 6), `armas espalhadas por rota: ${JSON.stringify(porRota)}`);

/* ---------- C8 ---------- */
const DENTRO = W.bounds, fantasmas = [];
/* Face virada para dentro de outro colisor do mesmo lugar não é parede para ninguém. */
const dentroDeOutro = (c, x, z) => W.colliders.some((k) => k !== c && k.lugar === c.lugar && !k.ry && x > k.minX && x < k.maxX && z > k.minZ && z < k.maxZ && k.minY < c.maxY && k.maxY > c.minY);
let faces = 0;
for (const c of W.colliders) {
  const cx = c.cx ?? (c.minX + c.maxX) / 2, cz = c.cz ?? (c.minZ + c.maxZ) / 2, hx = c.hx ?? (c.maxX - c.minX) / 2, hz = c.hz ?? (c.maxZ - c.minZ) / 2, cos = c.cos ?? 1, sin = c.sin ?? 0;
  let vazias = 0, olhadas = 0;
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const t of [-0.7, 0, 0.7]) {
    const lx = nx ? nx * hx : t * hx, lz = nz ? nz * hz : t * hz;
    const mundo = (a, b) => [cx + a * cos + b * sin, cz - a * sin + b * cos];
    const [px, pz] = mundo(lx, lz), [ox, oz] = mundo(lx + nx * 0.4, lz + nz * 0.4);
    if (dentroDeOutro(c, ox, oz)) continue;
    if (ox < DENTRO.minX || ox > DENTRO.maxX || oz < DENTRO.minZ || oz > DENTRO.maxZ) continue;
    const chao = W.groundHeightAt(ox, oz), y0 = Math.max(c.minY, chao + 0.3), y1 = Math.min(c.maxY, chao + 1.5);
    if (y1 - y0 < 0.05) continue;
    olhadas++;
    let achou = false;
    for (const f of [0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92]) {
      const y = y0 + (y1 - y0) * f;
      raio.set(A.set(ox, y, oz), B.set(px - ox, 0, pz - oz).normalize()); raio.near = 0; raio.far = 0.8;
      if (raio.intersectObjects(malhas, false).length) { achou = true; break; }
    }
    if (!achou) vazias++;
  }
  faces += olhadas;
  if (olhadas && vazias / olhadas > 0.34) fantasmas.push(`${c.lugar} (${cx.toFixed(1)}, ${cz.toFixed(1)}): ${vazias} de ${olhadas}`);
}
cobra('C8', faces > 1000 && !fantasmas.length, `${W.colliders.length} colisores, ${faces} pontos de face; ${fantasmas.length} sem malha${fantasmas.slice(0, 8).map((e) => `\n     ${e}`).join('')}`);

/* ---------- C9 ---------- */
const doMapa = malhas;
const triangulos = doMapa.reduce((s, m) => s + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1), 0);
cobra('C9', doMapa.length <= TETO_CHAMADAS && triangulos <= TETO_TRIANGULOS, `${doMapa.length} chamadas de desenho e ${Math.round(triangulos)} triângulos (teto ${TETO_CHAMADAS} e ${TETO_TRIANGULOS})`);

/* ---------- C10 ---------- */
const ateLinha = (linha, x, z) => Math.min(...linha.slice(1).map(([bx, bz], k) => {
  const [ax, az] = linha[k], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
  return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az));
}));
const rotaDe = (x, z) => Object.entries(W.rotas).map(([r, linha]) => [ateLinha(linha, x, z), r]).sort((a, b) => a[0] - b[0])[0][1];
const metros = { oeste: 0, centro: 0, leste: 0 };
for (const vaga of Object.values(bases).flat()) for (const p of W.ctfPoints) (percorre([[vaga.x, vaga.z], [p.x, p.z]]) || []).forEach((i, k, cam) => {
  if (k) { const a = nodes[cam[k - 1]], b = nodes[i]; metros[rotaDe((a.x + b.x) / 2, (a.z + b.z) / 2)] += Math.hypot(a.x - b.x, a.z - b.z); }
});
const andados = metros.oeste + metros.centro + metros.leste, partes = Object.fromEntries(Object.entries(metros).map(([r, m]) => [r, m / andados]));
cobra('C10', 1 - partes.centro >= FORA_MIN, `das vagas às bandeiras: ${Object.entries(partes).map(([r, p]) => `${r} ${(p * 100).toFixed(1)}%`).join(', ')}; fora do centro ${((1 - partes.centro) * 100).toFixed(1)}%, piso ${(FORA_MIN * 100).toFixed(0)}%`);

/* ---------- C11 ---------- */
/* São 330 mil raios: os mutantes das outras cláusulas não precisam deles. */
if (!MUTANTE || MUTANTES[MUTANTE] === 'C11') {
  const naGrade = (v, min) => Math.round(v - min - 0.4) % 3 === 0;
  const esparsos = andavel.filter((p) => naGrade(p.x, W.bounds.minX) && naGrade(p.z, W.bounds.minZ));
  let longos = 0, longas = 0;
  for (let i = 0; i < esparsos.length; i++) for (let j = i + 1; j < esparsos.length; j++) {
    const a = esparsos[i], b = esparsos[j];
    if (Math.hypot(a.x - b.x, a.z - b.z) < LONGA) continue;
    longos++; if (livre(a, a.y + OLHO, b, b.y + OLHO)) longas++;
  }
  cobra('C11', longos > 100000 && longas <= LONGAS_MAX, `${longas} de ${longos} linhas acima de ${LONGA} m livres, teto ${LONGAS_MAX}`);
}

/* ---------- C12 ---------- */
const furam = g.ctfPts.filter((p) => {
  const chao = W.groundHeightAt(p.x, p.z), topo = Math.max(...[p.pole, p.flag].map((m) => m.position.y + m.scale.y * m.geometry.parameters.height / 2));
  return [0, 0.9, 1.7].some((dx) => { raio.set(A.set(p.x + dx, chao + 0.3, p.z), B.set(0, 1, 0)); raio.near = 0; raio.far = topo - chao - 0.3; return raio.intersectObjects(malhas, false).length; });
});
cobra('C12', g.ctfPts.length === W.ctfPoints.length && !furam.length, `${g.ctfPts.length} mastros; atravessam o teto: ${furam.map((p) => p.label).join(', ') || 'nenhum'}`);

/* ---------- C13 ---------- */
/* `replace` que não acha o texto não avisa: o piso voltaria fosco e o vidro opaco com tudo verde. */
const salas = saloes({ material: (nome) => new THREE.MeshStandardMaterial({ name: `hd-${nome}` }) });
const compila = (m, renderer) => {
  const s = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  if (MUTANTE === 'three-trocado') s.vertexShader = s.vertexShader.replace('<shadowmap_vertex>', '<sombra_de_vertice>'), s.fragmentShader = s.fragmentShader.replace('<envmap_physical_pars_fragment>', '<envmap_novo>').replace('<opaque_fragment>', '<saida_nova>').replace('<map_fragment>', '<mapa_novo>').replace('<lights_physical_fragment>', '<luz_nova>').replace('<emissivemap_fragment>', '<brilho_novo>').replace('<lights_fragment_end>', '<fim_da_luz>').replace('<roughnessmap_fragment>', '<rugosidade_nova>').replace('<alphatest_fragment>', '<corte_novo>').replace('<aomap_fragment>', '<sombra_nova>').replace('<normal_fragment_maps>', '<relevo_novo>').replace('<normal_fragment_begin>', '<normal_nova>').replace('<lights_physical_pars_fragment>', '<luz_fisica_nova>');
  if (MUTANTE === 'luz-dobrada') Object.defineProperty(s.uniforms, 'uCeuAssado', { get() {}, set() {} });
  m.onBeforeCompile(s, renderer); return s;
};
const calcada = compila(comAreiaNaJunta(new THREE.MeshStandardMaterial(), null, [1, 1, 1]));
const piso = compila(salas.pisoDo('respawn-stf')), vidro = compila(salas.blindagem('respawn-stf').mat);
const pegou = { mundo: [piso, vidro].every((s) => /vNoMundo = \(modelMatrix/.test(s.vertexShader)), sala: /textureCubeUV\( envMap, raioNaCaixa\(/.test(piso.fragmentShader), cor: (piso.fragmentShader.match(/neutra\( textureCubeUV/g) || []).length === 2, vidro: /outgoingLight \*= mix/.test(vidro.fragmentShader) };
pegou.calcada = /float perto = exp/.test(calcada.fragmentShader) && /areia = max\(smoothstep\([^;]*\* perto\)/.test(calcada.fragmentShader) && calcada.fragmentShader.includes('uniform sampler2D tMancha');
/* Sem isto volta o fio de sol no pé das paredes. */
pegou.sombraRente = [calcada, compila(comGramado(new THREE.MeshStandardMaterial(), null, [1, 1, 1]))].every((c) => /vDirectionalShadowCoord\[ 0 \]\.z \+= 0\.0006;/.test(c.vertexShader));
/* No WebGL1 a leitura com nível fixo pede extensão, que o Three só liga quando o material já tem reflexo. */
pegou.semTextureLod = !/\btexture(2D)?Lod(EXT)?\(\s*tMancha/.test(calcada.fragmentShader);
const contato = compila(comContato(new THREE.MeshStandardMaterial(), null)); pegou.contato = /vPe = pe;/.test(contato.vertexShader) && /diffuseColor = vec4\(mix\(/.test(contato.fragmentShader) && /vDirectionalShadowCoord\[ 0 \]\.z \+= 0\.0006;/.test(contato.vertexShader);
pegou.gramado = /float vivo = smoothstep/.test(compila(comGramado(new THREE.MeshStandardMaterial(), null, [1, 1, 1])).fragmentShader);
pegou.falha = /float falha = smoothstep/.test(compila(comGramado(new THREE.MeshStandardMaterial(), null, [1, 1, 1])).fragmentShader);
const rala = compila(encolheLonge(folhaViva(semBrilho(new THREE.MeshStandardMaterial())), 'prova').mat);
pegou.viva = /faceDirection = 1\.0;/.test(rala.fragmentShader) && /#define RE_Direct RE_Direct_Folha/.test(rala.fragmentShader) && /indirectDiffuse \*= vec3\(1\.3/.test(rala.fragmentShader);
pegou.encolhe = /attribute float alcance;/.test(rala.vertexShader) && /transformed \*= 1\.0 - smoothstep/.test(rala.vertexShader);
pegou.folha = /specularF90 = 0\.0/.test(compila(semBrilho(new THREE.MeshStandardMaterial())).fragmentShader);
const macia = compila(bordaMacia(semBrilho(new THREE.MeshStandardMaterial({ alphaTest: 0.5 }))));
pegou.borda = /float cobre = clamp/.test(macia.fragmentShader) && /gl_FragColor\.a = cobre;/.test(macia.fragmentShader) && /specularF90 = 0\.0/.test(macia.fragmentShader) && !!macia.uniforms.uComAmostras;
const fichaDoKit = JSON.parse(readFileSync(new URL('../../public/models/brasilia-hd/kit/materiais.json', import.meta.url))), relevos = Object.entries(fichaDoKit).filter(([, f]) => f.normal), kitNu = kitDeMateriais({ ficha: fichaDoKit, texturas: new Map(relevos.map(([, f]) => [f.normal, new THREE.Texture()])) });
const relevo = relevos.map(([nome]) => kitNu.material(nome)); if (MUTANTE === 'relevo-avesso') relevo[0].normalScale.y *= -1;
pegou.relevo = relevo.length > 20 && [...relevo, salas.pisoDo('respawn-stf')].every((m) => m.normalScale.x > 0 && m.normalScale.y < 0);
const palco = new THREE.Group(), predio = new THREE.Group(), acesas = new Map(); for (const n of ['marmore', 'vidro-escuro']) predio.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: `hd-${n}` })));
const noite = luzesDaNoite({ material: (n) => acesas.get(n) || acesas.set(n, new THREE.MeshStandardMaterial({ name: `hd-${n}` })).get(n) }, palco, { postes: [{ x: 0, z: 0, ang: 0 }], muros: [], alturaEm: () => 0 });
const daPedra = predio.children[0].material; noite.acende('congresso', predio); const [parede, janela] = predio.children.map((o) => compila(o.material).fragmentShader);
pegou.clarao = [vidro, compila(Object.assign(new THREE.MeshStandardMaterial(), { onBeforeCompile: semClarao }))].every((s) => /directSpecular = min\(/.test(s.fragmentShader));
const muroDe3m = new THREE.BoxGeometry(4, 3, 1).translate(0, 1.5, 0); medeParede(muroDe3m, new THREE.Matrix4()); const velha = compila(comIdade(new THREE.MeshStandardMaterial(), null, 'marmore')), alturas = muroDe3m.attributes.idade;
pegou.idade = /vIdade = idade;/.test(velha.vertexShader) && /uPlacas\.x > 0\.0/.test(velha.fragmentShader) && muroDe3m.attributes.position.array.every((_, k) => k % 3 !== 1 || (Math.abs(alturas.getX((k - 1) / 3) - (3 - muroDe3m.attributes.position.array[k])) < 1e-6 && alturas.getY((k - 1) / 3) === 3 && alturas.getZ((k - 1) / 3) === 1));
const beiral = new THREE.BoxGeometry(4, 0.5, 1).translate(0, 10, 0); medeParede(beiral, new THREE.Matrix4()); pegou.barroNoAlto = beiral.attributes.idade.array.every((z, k) => k % 3 !== 2 || z === 0);
pegou.caixilho = ['aluminio', 'aluminio-escuro'].every((n) => { const g2 = new THREE.Group(), o = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: `hd-${n}` })); g2.add(o); salas.veste('stf', g2); return /mix\(0\.16, 1\.0, max\(longe, forro\)\)/.test(compila(o.material).fragmentShader); });
pegou.varanda = ['stf', 'planalto'].every((id) => { const g2 = new THREE.Group(), o = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'hd-vidro' })); g2.add(o); salas.veste(id, g2); const v = compila(o.material); return new RegExp(`neutra\\( textureCubeUV\\( envMap, ${id === 'stf' ? 'raioNaCaixa' : 'raioNaRua'}\\(`).test(v.fragmentShader) && !!v.uniforms.uOlhoCubo?.value; });
const deFora = saloes({ material: (nome) => new THREE.MeshStandardMaterial({ name: `hd-${nome}` }) }, true).blindagem('respawn-stf').mat; if (MUTANTE === 'nevoa-no-biombo') deFora.emissive.setRGB(0.24, 0.17, 0.1);
const forro = compila(salas.volume('respawn-planalto', { chave: 'x', mat: comIdade(new THREE.MeshStandardMaterial({ name: 'hd-marmore' }), null, 'marmore') }).mat);
pegou.vao = /reflectedLight\.indirectDiffuse \+= max\(uClarao/.test(forro.fragmentShader) && forro.uniforms.uClarao?.value.x > 0 && forro.uniforms.uCalcada?.value.x > 0;
pegou.vazio = /outgoingLight \*= vazioEm\(vNoVao\)/.test(forro.fragmentShader) && forro.uniforms.uVazio?.value < 0.5 && /outgoingLight \*= vazioEm\(vNoMundo\)/.test(piso.fragmentShader);
/* O piso dos dois salões é o tampo de uma laje que faz sombra: sem a folga, o sol baixo risca o mármore em dentes. O da Casa de Chá é cava, e com ela sobra um fio de sol no pé da parede. */
const semSobra = (id) => { const g2 = new THREE.Group(), o = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'hd-marmore-polido' })); g2.add(o); salas.veste(id, g2); const c = compila(o.material); if (MUTANTE === 'laje-riscada') semFolga(c); return /vDirectionalShadowCoord\[ 0 \]\.z \+= 0\.0006;/.test(c.vertexShader); };
pegou.folga = !semSobra('stf') && !semSobra('planalto') && semSobra('casa-cha');
pegou.semChuva = (forro.fragmentShader.match(/ \* \(1\.0 - naSala\(vNoVao\)\)/g) || []).length === 2;
pegou.veio = /diffuseColor\.rgb \*= comVeio\(map, vMapUv\)/.test(piso.fragmentShader) && /vec3 comVeio\(/.test(piso.fragmentShader);
pegou.saguao = /\(1\.0 - dentro\) \* saguao\(vNoMundo/.test(compila(deFora).fragmentShader) && deFora.emissive.getHex() === 0;
const doSalao = (nome, id = 'stf') => { const g2 = new THREE.Group(), o = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: `hd-${nome}` })); g2.add(o); salas.veste(id, g2); return compila(o.material); };
pegou.pedraPolida = /noSalao\(vNoMundo\) \) \* mix\( 0\.06, 1\.0, smoothstep\( -0\.05, 0\.14, reflectVec\.y \) \) \* neutra\( textureCubeUV\( envMap, raioNaCaixa\(/.test(doSalao('granito').fragmentShader);
pegou.saguaoDeDia = /uniform float uDeDia;/.test(vidro.fragmentShader) && vidro.uniforms.uDeDia?.value === 1 && compila(deFora).uniforms.uDeDia?.value === 0;
const doPalacio = doSalao('vidro', 'planalto').fragmentShader; pegou.andares = /vec3 andares\(vec3 p/.test(doPalacio) && /\(1\.0 - dentro\) \* andares\(vNoMundo/.test(doPalacio) && /0\.5 \* neutra\(/.test(doPalacio) && !/andares/.test(doSalao('vidro').fragmentShader);
const tenda = compila(lonaCosturada(new THREE.MeshStandardMaterial())); pegou.lona = /vLona = vec3\(/.test(tenda.vertexShader) && /float onda = sin\(anda/.test(tenda.fragmentShader) && /directionalLights\[0\]\.color \* 0\.2/.test(tenda.fragmentShader);
const parDeFolhas = compila(azulejo(new THREE.MeshStandardMaterial())); pegou.azulejo = /vNoAzulejo = \(modelMatrix/.test(parDeFolhas.vertexShader) && /float folha = max\(/.test(parDeFolhas.fragmentShader) && /normal \+ 0\.02/.test(parDeFolhas.fragmentShader);
const lataria = compila(pinturaDeOnibus(new THREE.MeshStandardMaterial())); pegou.onibus = /vNoOnibus = \(uDoOnibus/.test(lataria.vertexShader) && /float po = clamp\(/.test(lataria.fragmentShader) && /roughnessFactor = mix\(0\.55/.test(lataria.fragmentShader);
pegou.pano = /specularF90 = 0\.0/.test(compila(panoDaBandeira({ textura: null }).malha.material).fragmentShader);
const haste = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()), bandeirola = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05), new THREE.MeshBasicMaterial({ color: 0xaaaaaa })), cores = panosDeCaptura({ panoCru: () => null }); cores.veste({ id: 'x', pole: haste, flag: bandeirola, ring: new THREE.Object3D() });
const captura = compila(bandeirola.material); pegou.captura = /transformed = vento\(position\)/.test(captura.vertexShader) && /objectNormal = normalize\(cross\(vento/.test(captura.vertexShader) && /\* uLuzPropria/.test(captura.fragmentShader) && bandeirola.geometry.attributes.position.count > 200;
const estatua = new THREE.Group(); estatua.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'hd-bronze-operarios' }))); noite.acende('operarios', estatua);
const bronze = compila(estatua.children[0].material); pegou.refletor = /l = uRefletor\[k\]\.xyz - vNoMundo/.test(bronze.fragmentShader) && /uniform vec4 uRefletor\[3\]/.test(bronze.fragmentShader) && bronze.uniforms.uRefletor?.value.length === 3;
const volumeCheio = { image: { data: new Uint8Array(4 * GRADE.nx * GRADE.ny * GRADE.nz).fill(255) } }, pedraNova = new THREE.Group(); pedraNova.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'hd-marmore' })));
const ceuAssado = assaCeu(pedraNova, volumeCheio), comCeu = compila(pedraNova.children[0].material); pegou.ceuAssado = ceuAssado.total === 1 && /vNoCeu = \(modelMatrix/.test(comCeu.vertexShader) && /vec4 ceuEm\(vec3 p\)/.test(comCeu.fragmentShader) && /indirectDiffuse \*= mix\(uPisoDoCeu/.test(comCeu.fragmentShader);
const deNoite = new THREE.Group(); for (const m of [daPedra, predio.children[0].material]) deNoite.add(new THREE.Mesh(new THREE.BoxGeometry(), m)); assaCeu(deNoite, volumeCheio);
pegou.semWebgl2 = !compila(pedraNova.children[0].material, { capabilities: { isWebGL2: false } }).fragmentShader.includes('sampler3D');
pegou.ceuDaNoite = compila(predio.children[0].material).fragmentShader.split('varying vec3 vNoCeu;').length === 2;
const duas = new THREE.BoxGeometry(1, 1, 1); numeraVidros(duas); const torto = duas.attributes.pano;
pegou.vidraca = /normal \+ \(viewMatrix \* vec4\(vPano/.test(vidro.fragmentShader) && torto.getX(0) === torto.getX(3) && new Set(Array.from({ length: 6 }, (_, k) => torto.getX(4 * k))).size === 6;
const pisoNovo = new THREE.Group(), pedraSuja = comAreiaNaJunta(new THREE.MeshStandardMaterial({ name: 'hd-chao-pedra' }), null, [1, 1, 1]); pisoNovo.add(new THREE.Mesh(new THREE.PlaneGeometry(), pedraSuja)); assaCeu(pisoNovo, volumeCheio); pegou.canto = /float ceuAqui = ceuEm\(/.test(compila(pedraSuja).fragmentShader);
const placaDeVideo = {}, sebeCrua = new THREE.MeshStandardMaterial({ name: 'hd-sebe' }); sebeCrua.onBeforeCompile = (s, r) => { s.uniforms.placa = r; }; pegou.placaDeNoite = compila(noite.cerca(sebeCrua), placaDeVideo).uniforms.placa === placaDeVideo;
const naCava = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'hd-vidro-escuro' }))); noite.acende('espaco-lucio-costa', naCava); pegou.portaDaCava = !/acesa/.test(compila(naCava.children[0].material).fragmentShader); const noAndar = new THREE.Group(); noAndar.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'hd-reboco' }))); noite.acende('planalto', noAndar);
pegou.andarAceso = /lavado = max\(lavado, 0\.62\);/.test(compila(noAndar.children[0].material).fragmentShader); pegou.colunaRedonda = /mix\(foco\.y, foco\.x, lado\)/.test(parede); pegou.lavagem = /\* uLuz \* lavado/.test(parede); pegou.cercaDeNoite = /\* uLuz \* lavado/.test(compila(noite.cerca(new THREE.MeshStandardMaterial({ name: 'hd-sebe' }))).fragmentShader); pegou.janela = /\* acesa \*/.test(janela);
cobra('C13', Object.values(pegou).every(Boolean), `remendos que não pegaram: ${Object.keys(pegou).filter((k) => !pegou[k]).join(', ') || 'nenhum'}`);

/* ---------- C14 ---------- */
const PEDRA = /^(granito|granito-claro|marmore|marmore-polido)$/, PASTA_HD = new URL('../../public/models/brasilia-hd/', import.meta.url), esticadas = [], fiadas = new Map();
await MeshoptDecoder.ready;
for (const arquivo of readdirSync(PASTA_HD).filter((f) => f.endsWith('.glb'))) {
  const id = arquivo.slice(0, -4), b = readFileSync(new URL(arquivo, PASTA_HD)), leitor = new GLTFLoader(); leitor.setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await leitor.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
  const cena = MUTANTE === 'pedra-esticada' ? scene : acerta(id, scene), soma = {}; cena.updateMatrixWorld(true);
  cena.traverse((o) => {
    if (!o.isMesh || !PEDRA.test(o.material.name)) return;
    const p = o.geometry.attributes.position, uv = o.geometry.attributes.uv, i = o.geometry.index, s = (soma[o.material.name] ||= [0, 0]), V = [0, 1, 2].map(() => new THREE.Vector3());
    for (let t = 0; t < i.count; t += 3) {
      const k = [0, 1, 2].map((j) => i.getX(t + j)); k.forEach((v, j) => V[j].fromBufferAttribute(p, v).applyMatrix4(o.matrixWorld));
      const e1 = V[1].clone().sub(V[0]), e2 = V[2].clone().sub(V[0]), area = e1.clone().cross(e2).length() / 2, [a, b1, c, d] = [uv.getX(k[1]) - uv.getX(k[0]), uv.getY(k[1]) - uv.getY(k[0]), uv.getX(k[2]) - uv.getX(k[0]), uv.getY(k[2]) - uv.getY(k[0])], det = a * d - b1 * c;
      if (area < 1e-6) continue; s[0] += area;
      const u = e1.clone().multiplyScalar(d).addScaledVector(e2, -b1).length(), v = e2.clone().multiplyScalar(a).addScaledVector(e1, -c).length();
      if (Math.abs(det) < 1e-12 || Math.max(u / v, v / u) > 2) s[1] += area;
    }
  });
  for (const [m, [tudo, ruim]] of Object.entries(soma)) if (ruim / tudo > 0.1) esticadas.push(`${id}/${m} ${(100 * ruim / tudo).toFixed(0)}%`);
  if (id === 'congresso') cena.traverse((o) => {
    if (!o.isMesh || o.material.name !== 'marmore') return; if (MUTANTE === 'placa-torta') uvEmMetros(o.geometry, 14, o.matrixWorld);
    const { position: p, uv } = o.geometry.attributes, V = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) {
      V.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld); const r = Math.hypot(V.x - 6.5, V.z - 40); if (r > 23.5 || V.y < 9.6) continue;
      const nivel = `${V.y.toFixed(1)} ${r.toFixed(1)}`, f = fiadas.get(nivel) || [Infinity, -Infinity]; fiadas.set(nivel, [Math.min(f[0], uv.getY(k)), Math.max(f[1], uv.getY(k))]);
    }
  });
}
const semNivel = [...fiadas].filter(([, [a, b]]) => b - a > 0.02);
cobra('C14', !esticadas.length && fiadas.size > 10 && !semNivel.length, `pedra esticada: ${esticadas.join(', ') || 'nenhuma'}; ${semNivel.length} de ${fiadas.size} fiadas da cuia fora de nível`);

/* ---------- C15 ---------- */
const rotas = W.ctfPoints.map((p) => [p.label, rotaDe(p.x, p.z)]);
cobra('C15', rotas.length >= BANDEIRAS_MIN && rotas.every(([, r]) => r !== 'centro'), `${rotas.length} bandeiras, piso ${BANDEIRAS_MIN}: ${rotas.map(([l, r]) => `${l} ${r}`).join(', ')}`);

/* ---------- C16 ---------- */
const cabeEm = (x, z, y) => { sonda.set(x, y, z); g._collide(sonda, 0.38); return Math.hypot(sonda.x - x, sonda.z - z) < 1e-3 && Math.abs(W.groundHeightAt(x, z) - y) < 0.6; };
const aneis = g.ctfPts.map((p) => {
  const y = W.groundHeightAt(p.x, p.z);
  let dentro = 0, cabe = 0;
  for (let a = -p.r; a <= p.r; a += 0.25) for (let b = -p.r; b <= p.r; b += 0.25) if (Math.hypot(a, b) <= p.r) { dentro++; if (cabeEm(p.x + a, p.z + b, y)) cabe++; }
  return { p, y, livre: cabe / dentro, centro: cabeEm(p.x, p.z, y) };
});
cobra('C16', aneis.every((a) => a.centro && a.livre >= ANEL_LIVRE), `anel onde o corpo cabe, piso ${ANEL_LIVRE * 100}%: ${aneis.map((a) => `${a.p.label} ${(a.livre * 100).toFixed(0)}%${a.centro ? '' : ' (mastro tapado)'}`).join(', ')}`);

/* ---------- C17 ---------- */
const RUMOS = 32, CHEGADA = 6;
const fechadas = [], entradas = aneis.map(({ p, y }) => {
  const livres = Array.from({ length: RUMOS }, (_, k) => k).filter((k) => {
    const a = k * 2 * Math.PI / RUMOS;
    for (let d = 0; d <= CHEGADA; d += 0.25) if (!cabeEm(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, y)) return false;
    return true;
  });
  if (!livres.some((a) => livres.some((b) => Math.min(Math.abs(a - b), RUMOS - Math.abs(a - b)) >= RUMOS / 4))) fechadas.push(p.label);
  return `${p.label} ${livres.length}`;
});
cobra('C17', !fechadas.length, `rumos livres até o mastro, de ${RUMOS}, a ${CHEGADA} m: ${entradas.join(', ')}; com menos de duas entradas: ${fechadas.join(', ') || 'nenhuma'}`);

/* ---------- C18 ---------- */
const nomes = g.ctfPts.map((p) => p.label), letras = nomes.join('').length;
cobra('C18', nomes.every(Boolean) && new Set(nomes).size === nomes.length && letras <= LETRAS_MAX, `${nomes.join(', ')}: ${letras} caracteres, teto ${LETRAS_MAX}`);

/* ---------- C19 ---------- */
const PUBLICO = new URL('../../public/js/', import.meta.url), fonteLook = readFileSync(new URL('look.js', PUBLICO), 'utf8');
const lookSolto = fonteLook.replace('Math.abs(semente | 0)', 'Math.floor(Math.random() * 1e6)');
if (MUTANTE === 'hora-por-cliente') mutou(lookSolto !== fonteLook, 'a semente em defineHora');
const lookEscuro = fonteLook.replace(' eletrica: true,', ''); if (MUTANTE === 'noite-apagada') mutou(lookEscuro !== fonteLook, 'a luz elétrica em look.js');
const trocado = { 'hora-por-cliente': lookSolto, 'noite-apagada': lookEscuro }[MUTANTE];
const { LOOK, defineHora, horasDoMapa } = await import(trocado ? `data:text/javascript,${encodeURIComponent(trocado)}` : new URL('look.js', PUBLICO).href);
const medido = JSON.parse(readFileSync(new URL('./look-horizonte.json', import.meta.url))), horas = horasDoMapa(ID), errosDeHora = [], sairam = new Set();
for (let k = 1; k <= 60; k++) { const semente = (k * 48271) % 2147483647, a = defineHora(ID, semente), b = defineHora(ID, semente); sairam.add(a); if (a !== b) errosDeHora.push(`semente ${semente}: ${a} e ${b}`); }
if (sairam.size !== horas.length || horas.length < 2) errosDeHora.push(`60 sementes deram ${[...sairam]} de ${horas}`);
for (const h of horas) { defineHora(ID, 0, h); const L = LOOK[ID], ceu = medido[L.sky.split('/').pop()]; if (!ceu || parseInt(ceu.horizonte, 16) !== L.horizonte) errosDeHora.push(`${h}: névoa ${L.horizonte.toString(16)}, céu ${ceu?.horizonte}`); }
const boot = readFileSync(new URL('main.js', PUBLICO), 'utf8'), sorteio = boot.indexOf('defineHora(mapaLancamento, seedMapa'), baixa = boot.indexOf('mapaPartida.preload ?');
if (sorteio < 0 || sorteio > baixa || !boot.includes('const seedMapa = sessao ? (sessao.net.meta.mapSeed')) errosDeHora.push('main.js não sorteia a hora pela semente antes de baixar o céu');
/* ---------- C20 ---------- */
const leFranja = 'uLens.value.x = LOOK[currentMapId()]?.franja ??', fonteBloom = readFileSync(new URL('bloom.js', PUBLICO), 'utf8');
const bloomLido = MUTANTE === 'franja-ligada' ? fonteBloom.replace(leFranja, 'uLens.value.x =') : fonteBloom;
if (MUTANTE === 'franja-ligada') mutou(bloomLido !== fonteBloom, 'a leitura da franja em bloom.js');
const comFranja = horas.filter((h) => { defineHora(ID, 0, h); return LOOK[ID].franja !== 0; });
cobra('C20', !comFranja.length && bloomLido.includes(leFranja), `franja da lente desligada em ${horas.length - comFranja.length} de ${horas.length} horas`);
/* ---------- C21 ---------- */
const lampadas = []; palco.traverse((o) => { if (o.isLight) lampadas.push(o); });
const apagadas = horas.filter((h) => { defineHora(ID, 0, h); return (LOOK[ID].sol.i < 1) !== !!LOOK[ID].eletrica; });
const cobertura = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'hd-concreto' }), 1); noite.acende(MUTANTE === 'barreira-no-breu' ? 'banco' : 'barreira', new THREE.Group().add(cobertura));
const vista = /\* uLuz \* lavado/.test(compila(cobertura.material).fragmentShader);
const BARRO_MAX = 2.36, poca = palco.getObjectByName('hd-pocas-de-luz').material.uniforms.uLuz.value; if (MUTANTE === 'poste-laranja') poca.set(1, 0.62, 0.3);
const deitada = compila(cobertura.material).fragmentShader.match(/mix\(vec3\(1\.0\), vec3\(([\d.]+), [\d.]+, ([\d.]+)\) \* uLuz\.x \/ uLuz, smoothstep\(0\.2, 0\.8, nM\.y\)\) \* uLuz \* lavado/), naLaje = deitada && MUTANTE !== 'laje-de-barro' ? deitada[1] / deitada[2] : 1 / 0.55, noPoste = poca.x / poca.z;
/* A poça é um plano no nível da praça: em cima da cava ela clareava a parede do buraco num corte reto. */
const daPoca = palco.getObjectByName('hd-pocas-de-luz').material.fragmentShader, noFuro = (MUTANTE === 'poca-na-cava' ? daPoca.replace('discard', '') : daPoca).split('discard').slice(0, -1).join(), semPoca = CAVAS.filter((c) => c.every((v) => noFuro.includes(v.toFixed(2))));
const fuste = new THREE.Group(); fuste.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'hd-tronco' }))); if (MUTANTE !== 'palmeira-no-breu') noite.palmeiras(fuste, [{ x: 3, z: 0 }]);
const noPalmeiral = /lavado \*= 0\.14 \+ 0\.86/.test(compila(fuste.children[0].material).fragmentShader) && ['hd-spot-luz-poste', 'hd-spot-aluminio-escuro', 'hd-pocas-de-palmeira'].every((n) => palco.getObjectByName(n)?.count === 1);
cobra('C21', semPoca.length === CAVAS.length && noPalmeiral && !apagadas.length && vista && noPoste <= BARRO_MAX && naLaje <= 1 && lampadas.length > 0 && lampadas.length <= 2 && acesas.get('luz-poste').emissive.r > 1, `horas com a luz trocada: ${apagadas.join(', ') || 'nenhuma'}; frente da barreira ${vista ? 'clara' : 'no breu'}, palmeiral ${noPalmeiral ? 'claro' : 'no breu'}, ${CAVAS.length - semPoca.length} cavas com poça por cima; ${lampadas.length} lâmpadas por pixel; vermelho sobre azul no chão: ${noPoste.toFixed(2)} no poste (teto ${BARRO_MAX}), ${naLaje.toFixed(2)} na laje (teto 1)`);
/* ---------- C22 ---------- */
const opacos = ['respawn-planalto', 'respawn-stf'].flatMap((id) => {
  const { x: sx, z: sz } = compila(salas.blindagem(id).mat).uniforms.uSala.value, base = NASCIMENTOS[id === 'respawn-stf' ? 'B' : 'E'], v = LUGARES.find((l) => l.id === id).volumes.find((w) => w.mat === 'blindado');
  if (!v) return [`${id} sem biombo`];
  const plano = (v.z0 + v.z1) / 2, dentro = MUTANTE === 'biombo-avesso' ? 2 * plano - sz : sz;
  return base.filter((n) => (n.z - plano) * (dentro - plano) <= 0).map((n) => `${id} vaga ${n.x}, centro ${sx}`);
});
cobra('C22', !opacos.length, `vagas atrás de biombo opaco: ${opacos.join('; ') || 'nenhuma'}`);
/* ---------- C23 ---------- */
const faltam = [], naPasta = new Set(readdirSync(new URL('kit/', PASTA_HD)));
if (MUTANTE === 'material-renomeado') { mutou(fichaDoKit.marmore, 'marmore no kit'); fichaDoKit.marmore2 = fichaDoKit.marmore; delete fichaDoKit.marmore; }
if (MUTANTE === 'textura-perdida') mutou(naPasta.delete('marmore.cor.webp'), 'marmore.cor.webp na pasta');
let pedidos = 0;
for (const arquivo of readdirSync(PASTA_HD).filter((f) => f.endsWith('.glb'))) {
  const b = readFileSync(new URL(arquivo, PASTA_HD)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  for (const m of j.materials || []) { pedidos++; if (!fichaDoKit[m.name]) faltam.push(`${arquivo} pede ${m.name}`); }
}
for (const [nome, f] of Object.entries(fichaDoKit)) for (const x of [f.cor, f.normal, f.rugosidade]) if (x && !naPasta.has(x.split('/kit/')[1])) faltam.push(`${nome} cita ${x}`);
cobra('C23', pedidos > 0 && !faltam.length, `${pedidos} materiais pedidos por peças; fora do kit: ${faltam.slice(0, 5).join('; ') || 'nenhum'}`);
/* ---------- C24 ---------- */
const caixote = (x0, x1, z0, z1) => new THREE.Box3(new THREE.Vector3(x0, -1, z0), new THREE.Vector3(x1, 13, z1));
/* STF, Planalto, palácio e torres do Congresso, em planta. */
const PREDIOS = [caixote(-20.7, 20.7, 70, 116), caixote(-37, 37, -106.4, -69.6), caixote(-181, -135, -75, 75), caixote(-133, -107, -10, 10)];
const recorta = (lugar) => {
  const pos = [];
  for (const f of faixas) if (f.lugar === lugar) { const p = f.malha.geometry.attributes.position; for (let k = f.inicio; k < f.inicio + f.total; k++) pos.push(p.getX(k), p.getY(k), p.getZ(k)); }
  const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.updateMatrixWorld(); return m;
};
if (!MUTANTE || ['C24', 'C25'].includes(MUTANTES[MUTANTE])) {
  const escuro = [recorta('muro-granito')], solto = [...escuro, ...SOLTOS.slice(1).map(recorta)], ponto = new THREE.Vector3(), naPraca = andavel.filter((p) => Math.abs(p.y) < 0.3 && Math.abs(p.z) <= 62 && Math.round(p.x - W.bounds.minX - 0.4) % 3 === 0 && Math.round(p.z - W.bounds.minZ - 0.4) % 3 === 0);
  let rumos = 0, tapaEscuro = 0, tapaSolto = 0, faixa = 0;
  for (const p of naPraca) {
    const anel = [];
    for (let g = 0; g < 360; g++) {
      raio.set(A.set(p.x, p.y + OLHO, p.z), B.set(Math.sin(g * Math.PI / 180), 0, Math.cos(g * Math.PI / 180))); raio.near = 0;
      raio.far = Math.min(...PREDIOS.map((c) => raio.ray.intersectBox(c, ponto)?.distanceTo(A) ?? Infinity));
      if (raio.far === Infinity) { anel.push(0); continue; }
      const e = raio.intersectObjects(escuro, false).length > 0; rumos++; anel.push(+e); tapaEscuro += e; tapaSolto += e || raio.intersectObjects(solto, false).length > 0;
    }
    let segue = 0, maiorFaixa = 0; for (const t of [...anel, ...anel]) { segue = t ? segue + 1 : 0; maiorFaixa = Math.max(maiorFaixa, segue); } faixa += Math.min(360, maiorFaixa) / naPraca.length;
  }
  const [pe, ps] = [tapaEscuro / rumos, tapaSolto / rumos];
  cobra('C24', naPraca.length > 1000 && pe <= ESCURO_MAX && faixa <= FAIXA_MAX && ps <= SOLTO_MAX, `de ${naPraca.length} pontos da praça até os prédios: muro escuro tapa ${(100 * pe).toFixed(1)}% dos rumos (teto ${100 * ESCURO_MAX}), maior faixa seguida ${faixa.toFixed(1)} graus na média (teto ${FAIXA_MAX}), toda cobertura solta ${(100 * ps).toFixed(1)}% (teto ${(100 * SOLTO_MAX).toFixed(1)})`);
}
/* ---------- C25 ---------- */
/* As caixas saem da malha, depois do mutante: `pecas` é a de C1. */
const daRua = [...pecas.values()].filter((p) => p.lugar === 'vias').map((p) => p.caixa), encosta = (a, b) => a.min.x < b.max.x && a.max.x > b.min.x && a.min.z < b.max.z && a.max.z > b.min.z;
const naRua = [...pecas.values()].filter((p) => SOLTOS.includes(p.lugar) && daRua.some((r) => encosta(p.caixa, r))).map((p) => `${p.lugar} (${((p.caixa.min.x + p.caixa.max.x) / 2).toFixed(0)}, ${((p.caixa.min.z + p.caixa.max.z) / 2).toFixed(0)})`);
cobra('C25', daRua.length >= 5 && !naRua.length, `cobertura solta em cima da rua ou da guia: ${[...new Set(naRua)].join(', ') || 'nenhuma'}`);
/* ---------- C26 ---------- */
const fita = MUTANTE === 'cinturao-aberto' ? postosDoCinturao(222, 218) : postosDoCinturao(), COMPRIMENTO_FITA = 40, ESPLANADA = 75, furos = []; let rumosDaFita = 0;
for (const [ox, oz] of [[0, 0], [0, 60], [0, -60], [90, 0], [-60, 0], [60, 60], [60, -60], [-60, 50], [-60, -50]]) for (let q = 0; q < 1440; q++) {
  const dx = Math.sin(q * Math.PI / 720), dz = Math.cos(q * Math.PI / 720);
  if (dx < 0 && Math.abs(oz + dz * (W.bounds.minX - 100 - ox) / dx) < ESPLANADA) continue;
  rumosDaFita++;
  const fecha = fita.some((p) => {
    const ux = Math.cos(p.ang), uz = -Math.sin(p.ang), det = ux * dz - dx * uz, rx = p.x - ox, rz = p.z - oz;
    return Math.abs(det) > 1e-9 && (ux * rz - rx * uz) / det > 0 && Math.abs((dx * rz - dz * rx) / det) <= COMPRIMENTO_FITA * p.ex / 2;
  });
  if (!fecha) furos.push(`(${ox}, ${oz}) a ${q / 4} graus`);
}
cobra('C26', rumosDaFita > 10000 && !furos.length, `${furos.length} de ${rumosDaFita} rumos passam sem mata no fundo: ${furos.slice(0, 3).join('; ') || 'nenhum'}`);
cobra('C19', !errosDeHora.length, `horas ${horas.join(', ')}; ${errosDeHora.slice(0, 4).join('; ') || 'mesma semente, mesma hora'}`);
/* ---------- C29 ---------- */
const caixasVivas = caixasDeSebe(LUGARES), SOBRA_SEBE = 0.2, tortas = []; if (MUTANTE === 'sebe-esquecida') mutou(caixasVivas.splice(caixasVivas.findIndex((c) => c.x1 - c.x0 > 10), 1).length === 1, 'uma sebe comprida a menos');
const doPlano = LUGARES.flatMap((l) => l.volumes.filter((v) => v.mat === 'sebe' && v.y1 > OLHO && l.colisores.some((c) => ['x0', 'x1', 'y0', 'y1', 'z0', 'z1'].every((k) => Math.abs(c[k] - v[k]) < 0.01))));
for (const c of doPlano) if (!caixasVivas.some((v) => ['x0', 'x1', 'y0', 'y1', 'z0', 'z1'].every((k) => Math.abs(c[k] - v[k]) < 0.01))) tortas.push(`(${c.x0}, ${c.z0}) sem folha`);
for (const c of caixasVivas) {
  const g = sebesVivas([c]); g.computeBoundingBox(); const { min, max } = g.boundingBox, foge = Math.max(...[[min.x, c.x0], [max.x, c.x1], [max.y, c.y1], [min.z, c.z0], [max.z, c.z1]].map(([a, b]) => Math.abs(a - b)));
  if (foge > SOBRA_SEBE || !LUGARES.some((l) => l.colisores.some((k) => k.x0 <= c.x0 + 0.01 && k.x1 >= c.x1 - 0.01 && k.y1 >= c.y1 - 0.01 && k.z0 <= c.z0 + 0.01 && k.z1 >= c.z1 - 0.01))) tortas.push(`(${c.x0}, ${c.z0}) foge ${foge.toFixed(2)} m do colisor`);
}
cobra('C29', doPlano.length > 10 && !tortas.length, `${caixasVivas.length} cercas vivas, ${doPlano.length} acima do olho: ${tortas.slice(0, 3).join('; ') || 'todas no colisor'}`);
/* ---------- C30 ---------- */
if (!MUTANTE || MUTANTES[MUTANTE] === 'C30') {
  const { default: sharp } = await import('sharp'), { data, info } = await sharp(new URL('kit/ceu-assado.webp', PASTA_HD).pathname).raw().toBuffer({ resolveWithObject: true });
  const { nx, ny, nz, y0, z0, lado } = GRADE, guardado = volumeDaImagem(data, info.channels).image.data, luz = Float32Array.from(guardado, (v, k) => (k % 4 < 3 ? (v / 127.5 - 1) * lado : v / 255));
  const traca = tracador(arvoreDe(await triangulosDaPraca(MUTANTE === 'luz-velha' ? 'hd-peca-casa-cha' : null)), GRADE, direcoes(192)); let conta = 0, erro = 0; const longes = [];
  for (let k = 1; conta < PONTOS_DE_LUZ && k < 40000; k++) {
    const i = Math.floor((k * 0.754877666 % 1) * nx * ny * nz), media = luz[4 * i + 3]; if (media < 0.03 || media > 0.85) continue;
    const x = xDaColuna(i % nx), y = y0 + 0.5 + Math.floor(i / nx) % ny, z = z0 + 0.5 + Math.floor(i / nx / ny), c = traca(x, y, z, luz); if (c[4] > 0.05) continue;
    const d = Math.abs(c[3] - media); conta++; erro += d; if (d > 0.08) longes.push(`(${x}, ${y}, ${z}) guardado ${media.toFixed(2)}, hoje ${c[3].toFixed(2)}`);
  }
  cobra('C30', conta === PONTOS_DE_LUZ && longes.length <= PONTOS_DE_LUZ * 0.01, `luz do céu em ${conta} pontos: erro médio ${(erro / conta).toFixed(3)}, ${longes.length} velhos${longes.length ? ` (rode npm run gen:brasilia-ceu): ${longes.slice(0, 3).join('; ')}` : ''}`);
}
/* ---------- C31 ---------- */
if (!MUTANTE || MUTANTES[MUTANTE] === 'C31') {
  const RENTE_MAX = 0.12 + 1e-3, vivas = caixasDeSebe(LUGARES), ramos = brotos(vivas), relva = grama(canteirosDeGrama(LUGARES)), p = new THREE.Vector3(), erros = [];
  if (MUTANTE === 'broto-comprido') { ramos.geo.scale(1.3, 1.3, 1.3); mutou(ramos.plantas.length, 'brotos'); }
  const passa = (m) => { const q = ramos.geo.attributes.position; let menor = Infinity; for (const c of vivas) { let maior = -Infinity; for (let i = 0; i < q.count; i++) { p.fromBufferAttribute(q, i).applyMatrix4(m); maior = Math.max(maior, c.x0 - p.x, p.x - c.x1, c.z0 - p.z, p.z - c.z1, p.y - c.y1); } menor = Math.min(menor, maior); } return menor; };
  const sobra = ramos.plantas.reduce((a, r) => Math.max(a, passa(r.matriz)), -Infinity); if (sobra > RENTE_MAX) erros.push(`broto ${(sobra * 100).toFixed(1)} cm fora da caixa`);
  relva.geo.computeBoundingBox(); const alta = relva.plantas.reduce((a, r) => Math.max(a, relva.geo.boundingBox.max.y * r.matriz.elements[5]), 0); if (alta > RENTE_MAX) erros.push(`grama de ${(alta * 100).toFixed(1)} cm`);
  /* A conta do shader, lida do texto dele e refeita aqui, tem de dar o mesmo que a do JS. */
  let sombreado = compila(comGramado(new THREE.MeshStandardMaterial(), null, [1, 1, 1])).fragmentShader; if (MUTANTE === 'falha-trocada') { const antes = sombreado; sombreado = sombreado.replace('sin(x * 2.3', 'sin(x * 3.2'); mutou(antes !== sombreado, 'a falha no shader'); }
  const campo = sombreado.match(/z = -vMundo\.y, f = ([^;]+);/), corte = sombreado.match(/falha = smoothstep\(([\d.]+), ([\d.]+), f /), conta = campo && new Function('sin', 'x', 'z', `return ${campo[1]};`);
  let desvio = campo && corte ? 0 : 1; for (let k = 0; conta && corte && k < 2000; k++) { const x = (k * 7.31) % 110 - 55, z = (k * 3.77) % 140 - 70; desvio = Math.max(desvio, Math.abs(THREE.MathUtils.smoothstep(conta(Math.sin, x, z), +corte[1], +corte[2]) - falhaDaGrama(x, z))); }
  if (desvio > 1e-6) erros.push(`falha do chão e da grama diferem em ${desvio.toFixed(2)}`);
  /* A base da carta é uma reta: na beira da terra, mais do que isto se lê como laje partida. */
  const BASE_MAX = 0.16, reta = 0.27, naBeira = relva.plantas.filter((q) => Math.max(...[[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].map(([dx, dz]) => falhaDaGrama(q.x + dx, q.z + dz))) > 0.5); if (MUTANTE === 'moita-reta') { mutou(naBeira.length, 'moitas na beira'); for (const q of naBeira) q.matriz.scale(p.set(2, 1, 2)); }
  const larga = naBeira.reduce((a, q) => Math.max(a, reta * Math.hypot(q.matriz.elements[0], q.matriz.elements[2])), 0); if (naBeira.length < 200 || larga > BASE_MAX) erros.push(`moita de ${(larga * 100).toFixed(0)} cm de base na beira da terra (${naBeira.length} medidas)`);
  let cheio = 0;
  for (const [nome, { geo, plantas }] of [['grama', relva], ['broto', ramos]]) {
    const t = tapete(nome, geo, new THREE.MeshStandardMaterial(), plantas, ...(MUTANTE === 'tapete-curto' ? [2000] : []));
    for (const [x, z] of [[-34, 30], [30, -20], [4, 20], [12, -52], [-4, 36], [50, 40], ...canteirosDeGrama(LUGARES).map((c) => [(c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2])]) {
      t.reparte({ x, z }); cheio = Math.max(cheio, t.malha.count); const tem = new Set(); for (let k = 0; k < t.malha.count; k++) tem.add(`${t.malha.instanceMatrix.array[k * 16 + 12]}|${t.malha.instanceMatrix.array[k * 16 + 14]}`);
      const some = plantas.filter((q) => Math.hypot(q.x - x, q.z - z) < q.alcance && !tem.has(`${Math.fround(q.matriz.elements[12])}|${Math.fround(q.matriz.elements[14])}`)).length; if (some) erros.push(`${some} de ${nome} à vista de (${x.toFixed(0)}, ${z.toFixed(0)}) fora da lista`);
    }
  }
  cobra('C31', ramos.plantas.length > 1000 && relva.plantas.length > 1000 && !erros.length, `${ramos.plantas.length} brotos, ${relva.plantas.length} moitas, até ${cheio} de cada na placa: ${erros.slice(0, 3).join('; ') || 'rentes e sem estalo'}`);
}
/* ---------- C32 ---------- */
/* Os materiais que a praça usa de verdade, nas três horas: remendo sobre remendo já declarou a mesma variável duas vezes, e a parede não desenhava à noite. */
if (!MUTANTE || MUTANTES[MUTANTE] === 'C32') {
  const dobrados = new Set(), semCeu = new Set(), porHora = {}; let estatuas = 0, trocadas = 0;
  for (const hora of horas) {
    defineHora(ID, 0, hora); const { root } = await pracaVestida(volumeCheio), materiais = new Set(); root.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial) materiais.add(m); });
    for (const m of materiais) {
      const s = compila(m), nomes = [s.vertexShader, s.fragmentShader].map((t) => [...t.matchAll(/\b(?:varying|uniform|attribute)\s+(?:highp\s+)?\w+\s+(\w+)|^(?:float|vec\d)\s+(\w+)\s*\(/gm)].map((d) => d[1] || d[2]));
      for (const lista of nomes) for (const n of lista) if (lista.indexOf(n) !== lista.lastIndexOf(n)) dobrados.add(`${hora}: ${n} em ${m.name}`);
      if (m.name.startsWith('hd-') && !m.userData.sala && !s.uniforms.uCeuAssado) semCeu.add(`${hora}: ${m.name}`);
      if (m.name === 'hd-bronze-operarios') { estatuas++; if ((s.uniforms.uRefletor?.value.length === 3) !== !!LOOK[ID].eletrica) trocadas++; }
    }
    porHora[hora] = materiais.size;
  }
  cobra('C32', !dobrados.size && !semCeu.size && estatuas >= horas.length && !trocadas && Object.values(porHora).every((n) => n > 40), `materiais por hora: ${JSON.stringify(porHora)}; Operários com refletor só à noite em ${estatuas - trocadas} de ${estatuas}; ${[...[...dobrados].map((d) => `declarado duas vezes, ${d}`), ...[...semCeu].map((d) => `sem a luz do céu, ${d}`)].slice(0, 3).join('; ') || 'nenhum remendo dobrado'}`);
}
/* ---------- C33 ---------- */
if (!MUTANTE || MUTANTES[MUTANTE] === 'C33') {
  const CORPO = 1.8, DESVIO_MAX = 0.1, COROA = 15.67, PRESA = 0.75, erros = [], praca = postosDasArvores(LUGARES)['palmeira-imperial'], doMapa = LUGARES.find((l) => l.id === 'palmeira-imperial').volumes.filter((v) => v.forma === 'cilindro');
  if (MUTANTE === 'palmeira-torta') { mutou(praca.some((p) => p.tx), 'inclinação das palmeiras'); for (const p of praca) { p.tx *= 5; p.tz *= 5; } }
  const torto = Math.max(...praca.map((p) => CORPO * Math.tan(Math.hypot(p.tx, p.tz)))); if (torto > DESVIO_MAX) erros.push(`tronco ${(torto * 100).toFixed(0)} cm fora do colisor`);
  if (praca.length !== doMapa.length || praca.some((p, k) => p.x !== doMapa[k].x || p.z !== doMapa[k].z)) erros.push('palmeira fora do lugar da planta');
  for (const arquivo of ['palmeira-imperial.glb', 'palmeira-imperial-medio.glb']) {
    const b = readFileSync(new URL(arquivo, PASTA_HD)), leitor = new GLTFLoader(); leitor.setMeshoptDecoder(MeshoptDecoder);
    const cena = acerta('palmeira-imperial', (await leitor.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')).scene); let copa = null; cena.traverse((o) => { if (o.isMesh && o.material.name === 'folhagem-fina') copa = o.geometry; });
    const { position: p, fronde: f } = copa.attributes, pe = new Map(); if (MUTANTE === 'copa-avessa') { for (let k = 0; k < f.count; k++) f.setY(k, 1 - f.getY(k)); mutou(f.count, 'número das frondes'); }
    for (let k = 0; k < p.count; k++) { const n = f.getY(k) < 0.01 ? 0 : Math.round(f.getY(k) * 21); pe.set(n, Math.min(pe.get(n) ?? 99, Math.hypot(p.getX(k), p.getY(k) - COROA, p.getZ(k)))); }
    if (pe.size !== 21 || !pe.has(0)) erros.push(`${arquivo}: ${pe.size - 1} frondes numeradas`); const soltas = [...pe].filter(([, d]) => d > PRESA).length; if (soltas) erros.push(`${arquivo}: ${soltas} frondes soltas da coroa`);
    for (let k = 0; k < p.count; k++) if (f.getY(k) < 0.01 && Math.hypot(p.getX(k), p.getZ(k)) > 0.5) { erros.push(`${arquivo}: fronde sem número`); break; }
  }
  const muda = copaVaria(semBrilho(new THREE.MeshStandardMaterial({ vertexColors: true }))), sombra = { uniforms: {}, vertexShader: THREE.ShaderLib.depth.vertexShader, fragmentShader: THREE.ShaderLib.depth.fragmentShader }; muda.userData.sombra.onBeforeCompile(sombra);
  if (![compila(muda).vertexShader, sombra.vertexShader].every((t) => /mat3 giraFronde = frondeDaCopa/.test(t) && /giraFronde \* \(transformed/.test(t)) || !/objectNormal = giraFronde/.test(compila(muda).vertexShader)) erros.push('remendo da copa não pegou');
  /* Raio do tronco simples: 0,217 m no pé e 0,124 m no alto. O do GLB mais fino, já com a escala menor, vai de 0,28 a 0,17. */
  const simples = (await pracaVestida()).root.getObjectByName('hd-tronco').geometry.attributes.position, eixo = new THREE.Object3D(), pontoTronco = new THREE.Vector3(); let vazou = 0;
  for (let k = 0; k < simples.count; k++) {
    pontoTronco.fromBufferAttribute(simples, k); const p = praca.reduce((a, b) => (Math.hypot(a.x - pontoTronco.x, a.z - pontoTronco.z) < Math.hypot(b.x - pontoTronco.x, b.z - pontoTronco.z) ? a : b)); if (Math.hypot(p.x - pontoTronco.x, p.z - pontoTronco.z) > 1) continue;
    eixo.position.set(p.x, 0, p.z); eixo.rotation.set(p.tx, p.ang, p.tz); eixo.updateMatrix(); const volta = eixo.matrix.clone().invert(); if (MUTANTE === 'tronco-a-prumo') { pontoTronco.applyMatrix4(volta); pontoTronco.x += p.x; pontoTronco.z += p.z; mutou(true, 'o tronco posto a prumo'); } pontoTronco.applyMatrix4(volta); vazou = Math.max(vazou, Math.hypot(pontoTronco.x, pontoTronco.z) - (0.28 - 0.11 * Math.min(1, pontoTronco.y / 14.5)));
  }
  /* No cerrado o tronco é curvo: do miolo do cinza, em quatro alturas, oito rumos têm que bater na casca por dentro. */
  let foraDaCasca = 0; for (const id of ['arvore-cerrado', 'arvore-cerrado-b']) {
    const b = readFileSync(new URL(`${id}.glb`, PASTA_HD)), leitor = new GLTFLoader(), p = postosDasArvores(LUGARES)[id][0], pontas = [[], []], local = new THREE.Vector3(); leitor.setMeshoptDecoder(MeshoptDecoder);
    const cena = acerta(id, (await leitor.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')).scene); cena.updateMatrixWorld(true); let casca = null; cena.traverse((o) => { if (o.isMesh && o.material.name === 'casca') casca = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), casca.applyMatrix4(o.matrixWorld), casca.updateMatrixWorld(); });
    eixo.position.set(p.x, 0, p.z); eixo.rotation.set(0, p.ang, 0); eixo.scale.setScalar(p.ey); eixo.updateMatrix(); const volta = eixo.matrix.clone().invert(); eixo.scale.setScalar(1);
    for (let k = 0; k < simples.count; k++) if (Math.hypot(simples.getX(k) - p.x, simples.getZ(k) - p.z) < 1) { local.fromBufferAttribute(simples, k).applyMatrix4(volta); if (MUTANTE === 'tronco-reto' && local.y > 1) { local.x = (local.x - 0.3) * (id.endsWith('b') ? 1 : 0); local.z = 0; mutou(true, 'o tronco reto no cerrado'); } pontas[+(local.y > 1)].push(local.clone()); }
    const meio = pontas.map((l) => l.reduce((a, q) => a.add(q), new THREE.Vector3()).divideScalar(l.length)), raio0 = pontas.map((l, i) => Math.max(...l.map((q) => Math.hypot(q.x - meio[i].x, q.z - meio[i].z))));
    for (const t of [0.4, 0.6, 0.8, 0.95]) for (let g = 0; g < 8; g++) { const a = g * Math.PI / 4, r = raio0[0] + (raio0[1] - raio0[0]) * t; local.lerpVectors(meio[0], meio[1], t); A.set(local.x + Math.cos(a) * r, local.y, local.z + Math.sin(a) * r); raio.set(A, B.set(Math.cos(a), 0, Math.sin(a))); raio.near = 0; raio.far = 1; if (raio.intersectObject(casca).reduce((n, h) => n + Math.sign(h.face.normal.dot(B)), 0) <= 0) foraDaCasca++; }
  }
  if (foraDaCasca) erros.push(`${foraDaCasca} de 64 pontos do tronco que segura bala fora da casca do cerrado`);
  if (vazou > 0) erros.push(`tronco que segura bala sai ${(vazou * 100).toFixed(0)} cm do tronco desenhado`);
  cobra('C33', praca.length > 20 && postosDasPalmeirasDoGramado().length > 60 && !erros.length, `${praca.length} palmeiras na praça, tronco a até ${(torto * 100).toFixed(0)} cm do prumo na altura do corpo: ${erros.slice(0, 3).join('; ') || 'todas no colisor e com a copa presa'}`);
}
/* ---------- C34 ---------- */
if (!MUTANTE || MUTANTES[MUTANTE] === 'C34') {
  const DA_MATA = ['mata-solta', 'mata-longe', 'galho-fino'], FOTO = 336 / 2048, erros = [], mata = postosDoHorizonte(), antes = Object.values(mata).flat(), chave = (p) => `${p.x}|${p.z}`, lugares = new Set(antes.map(chave)), fila = Object.values(primeiraFila(mata)).flat(), depois = [...Object.values(mata).flat(), ...fila];
  if (!fila.length || depois.length !== antes.length || new Set(depois.map(chave)).size !== lugares.size || depois.some((p) => !lugares.has(chave(p)))) erros.push('a primeira fila criou ou perdeu árvore');
  for (const hora of horas) {
    defineHora(ID, 0, hora); const kit = kitDeMateriais({ ficha: fichaDoKit, texturas: new Map() }), acesa = !!LOOK[ID].eletrica;
    for (const nome of DA_MATA) { const s = compila(kit.material(nome, true)); if (MUTANTE === 'mata-apagada' && acesa) { mutou(s.uniforms.uClarao, 'a luz da cidade na mata'); s.uniforms.uClarao.value = 0; } if (!/uClarao \* smoothstep/.test(s.fragmentShader) || (s.uniforms.uClarao?.value > 0) !== acesa) erros.push(`${hora}: luz da cidade errada em ${nome}`); }
    let { vertexShader: v } = compila(kit.material('mata-solta', true)); if (MUTANTE === 'carta-parada') { mutou(v.includes('ladoAqui * position.x'), 'a carta que vira'); v = v.replace('ladoAqui * position.x', 'vec3(position.x, 0.0, 0.0)'); }
    if (!/vec3 paraOlho = vec3\(cameraPosition/.test(v) || !/transformed = ladoAqui \* position\.x/.test(v) || !/objectNormal = normalize\(ladoAqui/.test(v) || !/vMapUv\.x \+= floor\(sorteDaArvore/.test(v)) erros.push(`${hora}: a carta não vira para a câmera`);
  }
  for (const arquivo of ['arvore-mata-a-longe.glb', 'arvore-mata-b-longe.glb']) {
    const b = readFileSync(new URL(arquivo, PASTA_HD)), { scene } = await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); let g = null; scene.traverse((o) => { if (o.isMesh) g = o.geometry; });
    if (g.index.count !== 6 || [0, 1, 2, 3].some((k) => g.attributes.uv.getX(k) <= 0 || g.attributes.uv.getX(k) >= FOTO)) erros.push(`${arquivo}: a carta não está na primeira foto`);
  }
  cobra('C34', !erros.length, `${antes.length} árvores na mata, ${fila.length} de verdade na primeira fila: ${erros.slice(0, 3).join('; ') || 'todas viradas para a câmera e acesas só à noite'}`);
}
/* ---------- C35 ---------- */
{
  const IGUAIS_MAX = 23, LADOS = 30 / PANO, lado = MUTANTE === 'leque-miudo' ? [0.9, 0.9] : fichaDoKit['chao-pedra-portuguesa'].metros, { pedra } = pisoDePedra(LUGARES.find((l) => l.id === 'terreno').volumes.filter((v) => v.mat === 'piso').map((v) => ({ ...v, y: v.y1 })), lado, fichaDoKit['chao-junta-cimento'].metros), { position: p, uv } = pedra.attributes, panos = new Map();
  if (MUTANTE === 'leque-igual') { uvEmMetros(pedra, lado); mutou(pedra.attributes.uv !== uv, 'o giro dos panos'); }
  /* Vértices de cada placa: (x0, z0), (x0, z1), (x1, z1), (x1, z0). */
  for (let k = 0, q = pedra.attributes.uv; k < p.count; k += 4) {
    const dx = p.getX(k + 3) - p.getX(k), dz = p.getZ(k + 1) - p.getZ(k), [a, b, c, d] = [(q.getX(k + 3) - q.getX(k)) / dx, (q.getY(k + 3) - q.getY(k)) / dx, (q.getX(k + 1) - q.getX(k)) / dz, (q.getY(k + 1) - q.getY(k)) / dz], det = a * d - b * c;
    panos.set(`${Math.floor((p.getX(k) + dx / 2) / PANO - 0.5)},${Math.floor((p.getZ(k) + dz / 2) / PANO - 0.5)}`, { ang: Math.atan2(d * Math.sign(det), c), lado: Math.sign(det), copias: PANO * PANO * Math.abs(det) });
  }
  const vira = (a, b) => (a.lado !== b.lado ? Math.PI : Math.abs(Math.atan2(Math.sin(a.ang - b.ang), Math.cos(a.ang - b.ang)))), presos = []; let pior = 0;
  for (const [onde, o] of panos) {
    const [i, j] = onde.split(',').map(Number); let iguais = 0;
    for (let di = -Math.floor(LADOS / 2); di < Math.ceil(LADOS / 2); di++) for (let dj = -Math.floor(LADOS / 2); dj < Math.ceil(LADOS / 2); dj++) { const q = panos.get(`${i + di},${j + dj}`); if (q && vira(o, q) < 0.18) { iguais += q.copias; if (Math.abs(di) + Math.abs(dj) === 1) presos.push(onde); } }
    pior = Math.max(pior, iguais);
  }
  const PEDRA_MAX = 0.072, JUNTA_MAX = 0.22, { default: sharp } = await import('sharp'), { data: tons, info } = await sharp(new URL('kit/chao-pedra-portuguesa.cor.webp', PASTA_HD).pathname).greyscale().raw().toBuffer({ resolveWithObject: true });
  const L = info.width, meio = [...tons].sort((a, b) => a - b)[tons.length >> 1], metros = MUTANTE === 'pedra-grande' ? 1.4 * lado[0] : lado[0], grossa = MUTANTE === 'junta-larga' ? 4 : 0, tomEm = (i, j) => tons[info.channels * (i * L + j)]; let juntas = 0, escuros = 0, lidos = 0;
  for (const deitada of [true, false]) for (let i = 0; i < L; i += 4) { let naJunta = false; for (let j = 0; j < L; j++) { let v = 255; for (let e = 0; e <= grossa; e++) v = Math.min(v, deitada ? tomEm(i, (j + e) % L) : tomEm((j + e) % L, i)); const escuro = v < 0.68 * meio; lidos++; if (escuro) { escuros++; if (!naJunta) juntas++; } naJunta = naJunta ? v < 0.8 * meio : escuro; } }
  const passo = metros * lidos / L / juntas, junta = escuros / lidos;
  /* Longe: a textura média na pegada do pixel, vezes o ganho que o shader dá à diferença de tom naquela distância. */
  const LONGE_MIN = 0.086, D = 15, ganhoEm = calcada.fragmentShader.match(/LONGE = __VERSION__ < 300 \? -?[\d.]+ : (-?[\d.]+);[\s\S]*?exp\(-dot\(vViewPosition, vViewPosition\) \/ ([\d.]+)\)[\s\S]*?mix\(LONGE, (-?[\d.]+), perto\) \* \(tom - 1\.0\)/), perto = Math.exp(-D * D / Number(ganhoEm?.[2])), ganho = 1 + (MUTANTE === 'desenho-apagado' ? -0.2 : Number(ganhoEm?.[1])) * (1 - perto) + Number(ganhoEm?.[3]) * perto;
  const cor = sharp(new URL('kit/chao-pedra-portuguesa.cor.webp', PASTA_HD).pathname).removeAlpha(), fino = 2 * D * Math.tan(35 * Math.PI / 180) / 1000, fundo = fino * D / 1.62, variacao = []; if (MUTANTE === 'desenho-apagado') mutou(ganho < 1.05, 'o ganho ao longe');
  for (const lados of [[fino, fundo], [fundo, fino]]) { const l = await cor.clone().gamma().resize(...lados.map((m) => Math.round(lado[0] / m)), { fit: 'fill', kernel: 'linear' }).greyscale().raw().toBuffer(), m = l.reduce((a, v) => a + v, 0) / l.length; variacao.push(ganho * Math.sqrt(l.reduce((a, v) => a + (v - m) ** 2, 0) / l.length) / m); }
  const longe = Math.min(...variacao);
  cobra('C35', panos.size > 150 && pior <= IGUAIS_MAX && !presos.length && passo <= PEDRA_MAX && junta <= JUNTA_MAX && longe >= LONGE_MIN, `${panos.size} panos de pedra: até ${pior.toFixed(0)} cópias do mesmo trecho com o mesmo giro em 30 x 30 m (teto ${IGUAIS_MAX}), ${presos.length} vizinhos com o mesmo giro; pedra de ${(100 * passo).toFixed(1)} cm (teto ${(100 * PEDRA_MAX).toFixed(1)}), junta em ${(100 * junta).toFixed(0)}% (teto ${100 * JUNTA_MAX}%); variação de ${longe.toFixed(3)} a ${D} m (piso ${LONGE_MIN})`);
}
/* ---------- C36 ---------- */
if (!MUTANTE || MUTANTES[MUTANTE] === 'C36') {
  const TETO_CONTATO = 30000, POLIDO = LUGARES.find((l) => l.id === 'respawn-planalto').volumes.find((v) => v.mat === 'piso'), pegadas = pegadasDaPraca(LUGARES), nuas = [], pairam = [], montadas = []; let pontos = 0;
  if (MUTANTE === 'base-limpa') mutou(pegadas.splice(0, 10).length === 10, 'dez muros sem contato');
  if (MUTANTE === 'contato-no-buraco') { const mureta = pegadas.filter((p) => p.lados.length < 4 && Math.abs(p.x + 28) < 2.5); mutou(mureta.length === 3, 'mureta da trincheira'); for (const p of mureta) p.lados = 'onls'; }
  (await pracaVestida()).root.traverse((o) => { if (o.name === 'hd-contato') montadas.push(o); });
  const malha = new THREE.Mesh(malhaDeContato(pegadas, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), dona = pegadas.flatMap((p) => [...p.lados].map(() => p)), q = malha.geometry.attributes.position, triangulos = malha.geometry.index.count / 3;
  const longe = (p, x, z) => { const c = Math.cos(p.ang), s = Math.sin(p.ang), dx = x - p.x, dz = z - p.z; return Math.hypot(Math.max(Math.abs(dx * c - dz * s) - p.hx, 0), Math.max(Math.abs(dx * s + dz * c) - p.hz, 0)) - p.raio; };
  const BASES = new Set(['muro-granito', 'barreira', 'canteiro', 'guarita', 'sebes', 'pombal', 'museu-cidade', 'barraca', 'luminaria', 'justica', 'stf', 'planalto', 'acrescimos', 'espaco-lucio-costa']), dentroDe = (c, x, z) => { const cx = c.cx ?? (c.minX + c.maxX) / 2, cz = c.cz ?? (c.minZ + c.maxZ) / 2, dx = x - cx, dz = z - cz, k = c.cos ?? 1, s = c.sin ?? 0; return Math.abs(dx * k - dz * s) < (c.hx ?? (c.maxX - c.minX) / 2) && Math.abs(dx * s + dz * k) < (c.hz ?? (c.maxZ - c.minZ) / 2); };
  for (const c of W.colliders) if (BASES.has(c.lugar) && c.minY < 0.05 && c.maxY > 0.3) {
    const cx = c.cx ?? (c.minX + c.maxX) / 2, cz = c.cz ?? (c.minZ + c.maxZ) / 2, hx = c.hx ?? (c.maxX - c.minX) / 2, hz = c.hz ?? (c.maxZ - c.minZ) / 2, k = c.cos ?? 1, s = c.sin ?? 0;
    for (const [lx, lz] of [[hx + 0.06, 0], [-hx - 0.06, 0], [0, hz + 0.06], [0, -hz - 0.06]]) {
      const x = cx + lx * k + lz * s, z = cz - lx * s + lz * k;
      if (W.groundHeightAt(x, z) !== 0 || (x > POLIDO.x0 && x < POLIDO.x1 && z > POLIDO.z0 && z < POLIDO.z1) || W.colliders.some((o) => o !== c && o.minY < 0.3 && o.maxY > 0.02 && dentroDe(o, x, z))) continue;
      pontos++; raio.set(A.set(x, 1, z), B.set(0, -1, 0)); raio.near = 0; raio.far = 2;
      if (!raio.intersectObject(malha).some((h) => longe(dona[h.faceIndex >> 1], x, z) < 0.13)) nuas.push(`${c.lugar} (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
  }
  for (let v = 0; v < q.count; v += 4) for (const t of [0, 0.25, 0.5, 0.75, 1]) { const x = q.getX(v + 2) * t + q.getX(v + 3) * (1 - t), z = q.getZ(v + 2) * t + q.getZ(v + 3) * (1 - t), y = q.getY(v); if (W.groundHeightAt(x, z) < -0.05 || y < 0.003 || y >= POLIDO.y1) pairam.push(`(${x.toFixed(1)}, ${z.toFixed(1)}) a ${y.toFixed(3)} m`); }
  cobra('C36', montadas.length === 1 && (MUTANTE || montadas[0].geometry.index.count / 3 === triangulos) && pontos > 200 && triangulos <= TETO_CONTATO && !nuas.length && !pairam.length, `${pegadas.length} bases em ${montadas.length} malha de ${triangulos} triângulos (teto ${TETO_CONTATO}); ${nuas.length} de ${pontos} faces pousadas sem contato${nuas.length ? `: ${[...new Set(nuas)].slice(0, 4).join('; ')}` : ''}; ${pairam.length} pontos sobre buraco ou no piso polido${pairam.length ? `: ${pairam.slice(0, 3).join('; ')}` : ''}`);
}
/* ---------- C37 ---------- */
if (!MUTANTE || MUTANTES[MUTANTE] === 'C37') {
  const praca = await pracaVestida(), chaos = [], erros = []; let fio = null, barreira = null; praca.root.traverse((o) => { if (/^hd-chao-/.test(o.name)) chaos.push(o); if (o.name === 'hd-meio-fio') fio = o; if (o.name === 'hd-barreira-concreto') barreira = o; });
  const asfalto = chaos.find((o) => o.name === 'hd-chao-asfalto').geometry.attributes.position, guias = LUGARES.find((l) => l.id === 'vias').volumes.filter((v) => v.mat === 'baixo').sort((a, b) => a.z0 - b.z0);
  if (MUTANTE === 'guia-solta') { let n = 0; for (let k = 0; k < asfalto.count; k++) { const z = asfalto.getZ(k); if (z > -56 && z < -55) { asfalto.setZ(k, -55); n++; } if (z > -48 && z < -47) { asfalto.setZ(k, -48); n++; } } mutou(n, 'asfalto recuado'); }
  const debaixo = (alvos, x, z) => { raio.set(A.set(x, 1, z), B.set(0, -1, 0)); raio.near = 0; raio.far = 2; return raio.intersectObjects(alvos, false)[0]; }; let tiras = 0, soltas = 0, degraus = 0, cortados = 0;
  for (let x = -55; x <= 55; x += 5) for (const z of [guias[0].z1 + 0.02, guias[0].z1 + 0.4, guias[1].z0 - 0.02, guias[1].z0 - 0.12]) { tiras++; if (!/asfalto|grama/.test(debaixo(chaos, x, z)?.object.name)) soltas++; }
  if (soltas) erros.push(`${soltas} de ${tiras} pontos ao pé da guia com calçada do lado da rua`);
  const soleiras = soleirasDeEscada(LUGARES); if (!soleiras.length) erros.push('nenhuma soleira');
  if (MUTANTE === 'escada-sem-soleira') { const q = fio.geometry.attributes.position; let n = 0; for (let k = 0; k < q.count; k++) if (soleiras.some((s) => q.getX(k) > s.x0 - 0.01 && q.getX(k) < s.x1 + 0.01 && q.getZ(k) > s.z0 - 0.01 && q.getZ(k) < s.z1 + 0.01)) { q.setY(k, -0.2); n++; } mutou(n, 'soleira afundada'); }
  for (const s of soleiras) for (const t of [0.1, 0.35, 0.6, 0.9]) for (const z of [s.z0 + 0.02, s.z1 - 0.02]) { degraus++; const y = debaixo([fio], s.x0 + (s.x1 - s.x0) * t, z)?.point.y; if (!(y > 0.009 && y < 0.02)) cortados++; }
  if (cortados) erros.push(`${cortados} de ${degraus} pontos da soleira sem laje`);
  const vistos = [], ponta = new THREE.Vector3();
  for (const b of praca.ctfPoints) {
    const chaoDele = praca.groundHeightAt(b.x, b.z), anel = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 96), new THREE.MeshBasicMaterial()), poste = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.2, 8), new THREE.MeshStandardMaterial()), pano = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05), new THREE.MeshBasicMaterial());
    anel.position.set(b.x, chaoDele + 0.12, b.z); anel.rotation.x = Math.PI / 2; anel.scale.setScalar(4.5); praca.configureCTFPoint({ id: b.id, x: b.x, z: b.z, r: 4.5, ring: anel, zone: new THREE.Mesh(), pole: poste, flag: pano });
    if (MUTANTE === 'anel-no-buraco') anel.geometry = new THREE.TorusGeometry(1, 0.014, 6, 96); if (MUTANTE === 'contorno-no-buraco') { mutou(anel.children.length, 'contorno'); anel.children[0].geometry = new THREE.TorusGeometry(1, 0.034, 6, 96); }
    anel.updateMatrixWorld(); if (anel.children.length !== 1) erros.push(`anel de ${b.label} sem contorno`);
    for (const [nome, o] of [['anel', anel], ['contorno', anel.children[0]]]) {
      if (!o) continue; const i = o.geometry.index, q = o.geometry.attributes.position; let altos = 0;
      for (let k = 0; k < i.count; k++) { ponta.fromBufferAttribute(q, i.getX(k)).applyMatrix4(o.matrixWorld); if (Math.abs(praca.groundHeightAt(ponta.x, ponta.z) - chaoDele) > 0.05) altos++; }
      if (altos > 24) erros.push(`${nome} de ${b.label} fora do nível do mastro`); if (o === anel) vistos.push(`${b.label} ${(i.count / 3456 * 100).toFixed(0)}%`);
    }
  }
  const M35 = new THREE.Matrix4(), { position: bp, normal: bn, idade: bi } = barreira.geometry.attributes, dobra = { menor: Infinity, maior: -Infinity, baixa: Infinity }; barreira.getMatrixAt(0, M35); let mexidos = 0;
  for (let k = 0; k < bp.count; k++) { const y = ponta.fromBufferAttribute(bp, k).applyMatrix4(M35).y, ny = bn.getY(k); if (MUTANTE === 'dobra-riscada' && y < 0.335 && y > 0.075 && ny > 0.2 && ny < 0.3) { bn.setY(k, 0.37); mexidos++; } if (y > 0.3 && y < 0.38 && bn.getY(k) > 0.05) { dobra.menor = Math.min(dobra.menor, bn.getY(k)); dobra.maior = Math.max(dobra.maior, bn.getY(k)); } dobra.baixa = Math.min(dobra.baixa, bi.getY(k)); }
  if (MUTANTE === 'dobra-riscada') mutou(mexidos, 'dobra viva'); if (!(dobra.maior - dobra.menor < 0.02) || dobra.baixa < 0.9) erros.push(`dobra da barreira salta ${(dobra.maior - dobra.menor).toFixed(2)} na normal, parede medida ${dobra.baixa.toFixed(2)} m`);
  cobra('C37', !erros.length, `${tiras} pontos ao pé das guias, ${degraus} na soleira da trincheira, anel no chão ${vistos.join(', ')}: ${erros.join('; ') || 'nada solto'}`);
}
/* ---------- C38 ---------- */
if (!MUTANTE || MUTANTES[MUTANTE] === 'C38') {
  /* Teto e piso cobrem a sala inteira em planta: só conta corpo na altura do móvel, com a louça em cima do tampo. */
  const SOBRA = 0.06, LOUCA = 0.35, ALTO = [0.25, 1.05], erros = [], praca = await pracaVestida(), salao = praca.root.getObjectByName('hd-peca-salao-cha'), caixas = LUGARES.filter((l) => ['salao-cha', 'casa-cha'].includes(l.id)).flatMap((l) => l.colisores).filter((c) => c.y0 < -0.65 && c.y1 > -1.5), v = new THREE.Vector3(), chao = -1.7;
  if (MUTANTE === 'mesa-sem-corpo') mutou(caixas.splice(0, caixas.length, ...caixas.filter((c) => LUGARES.find((l) => l.id === 'casa-cha').colisores.includes(c))).length, 'corpo dos móveis'); if (MUTANTE === 'mesa-no-anel') { salao.position.x += 2.4; for (const c of caixas) { c.x0 += 2.4; c.x1 += 2.4; } }
  salao.updateMatrixWorld(true); let medidos = 0, fora = 0, noAnel = 0; const cha = praca.ctfPoints.find((b) => Math.hypot(b.x - 41, b.z) < 6);
  salao.traverse((o) => {
    if (!o.isMesh || o.userData.nonSolidSurface) return;
    for (let k = 0, q = o.geometry.attributes.position; k < q.count; k++) {
      v.fromBufferAttribute(q, k).applyMatrix4(o.matrixWorld); if (v.y < chao + ALTO[0] || v.y > chao + ALTO[1]) continue; medidos++;
      if (!caixas.some((c) => v.x > c.x0 - SOBRA && v.x < c.x1 + SOBRA && v.z > c.z0 - SOBRA && v.z < c.z1 + SOBRA && v.y < c.y1 + LOUCA)) fora++;
      if (Math.hypot(v.x - cha.x, v.z - cha.z) < 4.5) noAnel++;
    }
  });
  if (fora) erros.push(`${fora} pontos de móvel sem corpo sólido`); if (noAnel) erros.push(`${noAnel} pontos dentro do anel`);
  cobra('C38', medidos > 5000 && !erros.length, `${medidos} pontos de móvel na altura do corpo da Casa de Chá: ${erros.join('; ') || 'todos dentro do colisor e fora do anel'}`);
}
/* ---------- C39 ---------- */
if (!MUTANTE || MUTANTES[MUTANTE] === 'C39') {
  const praca = await pracaVestida(), bando = pombos(praca.groundHeightAt, () => true), erros = []; if (MUTANTE === 'pombo-no-muro') { const c = W.colliders.find((k) => k.lugar === 'muro-granito'); mutou(bando.aves.length, 'pombos'); Object.assign(bando.aves[0], { casa: [c.cx ?? (c.minX + c.maxX) / 2, c.cz ?? (c.minZ + c.maxZ) / 2] }); }
  for (const { casa: [x, z], y } of bando.aves) {
    if (Math.abs(praca.groundHeightAt(x, z) - y) > 0.01 || W.colliders.some((c) => c.maxY > 0.02 && c.minY < 0.3 && x > c.minX - 0.1 && x < c.maxX + 0.1 && z > c.minZ - 0.1 && z < c.maxZ + 0.1)) erros.push(`pombo dentro de coisa em (${x.toFixed(1)}, ${z.toFixed(1)})`);
    const anel = praca.ctfPoints.find((b) => Math.hypot(b.x - x, b.z - z) < 4.7); if (anel) erros.push(`pombo no anel de ${anel.label}`);
  }
  let solidos = 0; praca.root.getObjectByName('hd-pombos')?.traverse((o) => { if (o.isMesh && !o.userData.nonSolidSurface) solidos++; }); if (solidos) erros.push(`${solidos} malhas de pombo seguram bala`);
  const [primeiro] = bando.aves, espera = (s) => { for (let t = 0; t < s; t += 0.1) bando.update(0.1); }; if (MUTANTE !== 'pombo-manso') bando.segue(new THREE.Vector3(primeiro.casa[0], 1.6, primeiro.casa[1] + 1)); espera(6);
  const subiram = bando.aves.filter((p) => p.voo === 1).length, doBando = bando.aves.filter((p) => p.b === primeiro.b).length; if (subiram !== doBando) erros.push(`${subiram} de ${doBando} fugiram`);
  bando.segue(new THREE.Vector3(0, 1e3, 0)); espera(40); const longe = bando.aves.filter((p) => p.voo > 0).length; if (longe) erros.push(`${longe} não voltaram`); bando.desfaz();
  cobra('C39', bando.aves.length >= 40 && !erros.length, `${bando.aves.length} pombos: ${erros.slice(0, 3).join('; ') || 'chão livre, fora dos anéis, fogem em bando e voltam'}`);
}
/* ---------- C28 ---------- */
const morros = serraAoFundo(LOOK[ID]).grupo.children, olho = new THREE.Matrix4().setPosition(-90, 1.6, 40);
if (MUTANTE === 'serra-parada') { mutou(morros.some((m) => Object.hasOwn(m, 'onBeforeRender')), 'onBeforeRender dos morros'); for (const m of morros) m.onBeforeRender = () => {}; }
for (const m of morros) m.onBeforeRender(null, null, { matrixWorld: olho });
const naFrente = morros.filter((m) => m.position.x !== -90 || m.position.z !== 40 || m.material.depthTest || m.material.depthWrite || m.renderOrder >= 0 || m.frustumCulled);
cobra('C28', morros.length > 0 && !naFrente.length, `${morros.length - naFrente.length} de ${morros.length} planos de morro atrás de tudo e presos à câmera`);
/* ---------- C27 ---------- */
/* As cargas são de mentira para o teste escolher qual céu chega por último. */
if (!MUTANTE || MUTANTES[MUTANTE] === 'C27') {
  const { LOOK: deVerdade } = await import('../../public/js/look.js'), chega = new Map(), avisa = console.warn, busca = globalThis.fetch, carrega = THREE.TextureLoader.prototype.loadAsync, abre = THREE.ImageLoader.prototype.loadAsync, antes = deVerdade[ID];
  const fonte = readFileSync(new URL('map_brasilia_hd_pecas.js', PUBLICO), 'utf8').replaceAll("from './", `from '${PUBLICO.href}`).replace("import('../vendor/", `import('${new URL('../vendor/', PUBLICO).href}`), semConferir = fonte.replace('acervo && LOOK.praca_poderes_hd.sky === pedido', 'acervo');
  if (MUTANTE) mutou(semConferir !== fonte, 'a conferência do céu em preloadBrasiliaHd');
  const { preloadBrasiliaHd, acervoPronto } = await import(`data:text/javascript,${encodeURIComponent(MUTANTE ? semConferir : fonte)}`);
  console.warn = () => {}; globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
  THREE.TextureLoader.prototype.loadAsync = (url) => (url.includes('sky_') ? new Promise((ok) => chega.set(url.match(/hd_(\w+)\./)[1], () => ok({ image: url, dispose() {} }))) : Promise.resolve({}));
  THREE.ImageLoader.prototype.loadAsync = async () => ({ width: 1, height: 1 });
  const comeca = (hora) => { deVerdade[ID] = { ...antes, sky: `/img/textures/sky_brasilia_hd_${hora}.webp` }; return preloadBrasiliaHd(); };
  const passada = comeca('manha'), atual = comeca('noite');
  chega.get('noite')(); await atual; chega.get('manha')(); await passada;
  deVerdade[ID] = antes; console.warn = avisa; globalThis.fetch = busca; THREE.TextureLoader.prototype.loadAsync = carrega; THREE.ImageLoader.prototype.loadAsync = abre;
  const ficou = acervoPronto()?.ceu || 'nada'; cobra('C27', ficou.includes('_noite.'), `partida à noite com o céu da manhã chegando por último: reflexo de ${ficou}`);
}
encerra();
