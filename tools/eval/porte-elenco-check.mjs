#!/usr/bin/env node
/* EL: a postura de arma longa em cada corpo de ELENCO (porte3p.js), com a AK, como os outros jogadores o veem. Monta os corpos reais em Node, sem browser.
   uso: STUDIO_PACK_ROOT=... node tools/eval/porte-elenco-check.mjs [--corpos=padati,dama/janja] [--arma=awp] [--busca='?porte=1234t'] [--rosto=x,y,graus] [--mutante=nome] [--self-test]
   POR QUE EXISTE (24/12/2026): a postura nova valia só para o mandrake. Os clipes são os dele; o que muda de corpo para corpo é o braço, a cabeça e a mão.
   Com `?porte=1234t` a régua mede quem está fora da lista: é o teste de entrada. Os cortes são os do mandrake, sem folga nova.
   - EL1 coronha no ombro mirando: 0 a 6,8 cm à frente da junta (PT28), para dentro dela e cano a no máximo 3,5° do reto (PT23). O retarget copia ângulos,
     então a coronha cai 0,372 cm mais longe do ombro a cada cm de braço (118 corpos, resíduo 0,7 mm): sem correção ela entrava até 8 cm em braço curto.
   - EL2 rosto na arma: a no máximo 3 cm dela (PT11) na média da respiração, que sozinha mexe até 1,6 cm, com a linha da mira passando na altura da cabeça, e sem focinho ou máscara dentro da arma à frente do
     punho: nenhuma amostra da pele da cabeça na faixa de 4 cm por 9 cm do receptor. A aba do boné passa por cima da mira e não conta.
     O focinho, a máscara e o cabelo pedem ajuste por corpo: a tabela ROSTO (porte-encaixe.js) desloca a arma e ergue o rosto só ao mirar.
   - EL3 as duas mãos na arma parado, correndo e mirando, a no máximo 3 cm (PT4). Vale a pele da mão inteira: fora do mandrake os dedos ainda não fecham.
   - EL4 recarga: a arma não gira na mão direita (3°, PT1), a esquerda chega ao carregador e termina no guarda-mão (3 cm).
   - EL5 a malha da mão de quem não é o mandrake fica como veio: os alvos de `porte-maos.js` foram medidos na mão dele e entortam as outras.
   - EL7 arma baixa por fora do corpo: parado, correndo e recarregando, a no máximo 3 cm para dentro do tronco (a folga de contato de EL3). Com o número do
     mandrake ela entrava 5 a 19 cm na barriga, no casaco ou na mochila de 18 corpos; a tabela BARRIGA (porte-encaixe.js) leva a arma para a frente.
   - EL9 o punho no meio da palma: a no máximo 4 cm do centro da metade de trás da mão (no mandrake, que fecha os dedos, 2,8). Com a âncora da mão dele a
     mediana do elenco era 5,1 e o chupa-cabra tinha a mão 19,9 cm ao lado; EL3 não via, porque qualquer pele da mão perto da arma bastava.
   - EL8 focinho: mirando, a ponta dele não fica mais baixa que parado. O retarget copia o rosto baixo do mandrake, que num lobisomem vira 35° para o
     chão com a boca sobre a arma. Só quem tem focinho comprido e olho atrás dele.
   - EL10 braço fora do tronco, com a mesma malha e o mesmo corte de BC1 (braco-colete-check.mjs): 2,9 cm e 7,9% da área. Quem ainda passa disso está em AINDA_ENTRA
     com o medido de hoje: o número não sobe, e quem cabe no corte sai da lista.
   - EL6 quem está fora da lista fica sem postura, e todo nome da lista existe no elenco ou nas skins aprovadas. */
import fs from 'node:fs'; import { escolheMutante, monta, medidas, placar, G } from './lib/porte-corpo.mjs'; import { armaNoTronco } from './lib/porte-barriga.mjs'; import { bracoNoTronco } from './lib/braco-no-tronco.mjs'; import { PUNHOS } from '../../public/js/data/punhos.js';
const PORTE = 'js/porte3p.js', GLB = 'js/glbchars.js', ENCAIXE = 'js/porte-encaixe.js';
const AINDA_ENTRA = { 'barbudo/lula-mandrake': [11.4, 19], 'barbudo/lula-drip': [9.9, 27], 'senador/senador-drip': [9.1, 11], 'roqueiro-mistico-70': [8.3, 14], 'capitao/bolsonaro-drip': [8.1, 9], barbudo: [7.7, 23], 'barbudo/lula-cyborg': [7, 14], ministro: [6.2, 8], cadequinha: [6, 16], 'capitao-caveira': [5.7, 15], 'pm-arrego': [5.2, 20], sindicato: [4.9, 19], adjim: [4.8, 10], 'muro-de-caco': [4.8, 21], 'assombracao-lanhouse': [4.7, 19], rapper: [4.6, 5], 'lobisomem/lobisomem-cyborg': [4.6, 6], vlad: [4.5, 28], 'juiz/aljuiz-toga-mandrake': [4.4, 4], ancap: [4.1, 13], dracula: [4.1, 12], jozo: [4, 4], 'dom-pedro-i': [4, 7], 'chupa-cabra': [3.9, 32], 'mandrake/mandrake-cyborg': [3.8, 3], 'bicho-do-bueiro': [3.7, 6], deputado: [3.6, 3], mst: [3.5, 27], senador: [3.5, 9], corisco: [3.5, 7], 'julia-zanatta/michelle-mandrake': [3.4, 7], 'coelho-pascoa-shopping': [3.4, 14], skatista: [3.1, 5], ostentacao: [3.1, 3], nanica: [2.5, 12], metaleiro: [2.4, 8] };   // [cm, % da área]
// o quinto campo são os corpos em que o mutante aparece
const mutante = escolheMutante({
  'braco-do-mandrake': ['EL1', PORTE, 'return Math.max(0.01, Math.min(0.06, coronha)) - coronha;', 'return 0;', 'dracula'],
  'so-o-mandrake': ['EL1', PORTE, 'ELENCO.has(skin ? `${def.id}/${def.skinId}` : def.id)', "(!skin && def.id === 'mandrake')", 'professor'],
  'entra-qualquer-um': ['EL2', PORTE, "ELENCO = new Set('", "ELENCO = new Set('esbirro ", 'esbirro'],
  'rosto-do-mandrake': ['EL2', PORTE, 'if (this.rosto) _alvo.addScaledVector(this.rosto, this.kMira);', '', 'vlad'],
  'focinho-caido': ['EL8', PORTE, ' + this.ergue)', ')', 'lobisomem'],
  'mao-no-ar': ['EL3', PORTE, '_v.copy(ik.fore);', '_v.copy(ik.fore).setY(-0.3);', 'professor'],
  'gira-na-recarga': ['EL4', PORTE, 'return this.k >= 1 ? regra :', 'return true ? regra :', 'professor'],
  'mao-do-mandrake': ['EL5', GLB, "{ dedos: !skin && def.id === 'mandrake',", '{ dedos: true,', 'professor'],
  'dentro-da-barriga': ['EL7', PORTE, 'this.folga * (1 - this.k)', '0', 'pm-arrego'],
  'palma-do-mandrake': ['EL9', GLB, 'palma: opcoes.dedos ? null : _porte.centroDaPalma(ctrl)', 'palma: null', 'saci'],
  'ombro-anda-mirando': ['EL1', 'js/porte-braco.js', '(l.apoio || this.ctrl.oneHanded ? 1 : 1 - (this.ctrl.porte?.kMira ?? 0))', '1', 'doutora'],
  'recarga-no-peito': ['EL10', ENCAIXE, 'peito: PEITO[corpo] ?', 'peito: false ?', 'lobisomem'],
  'manga-esquecida': ['EL10', ENCAIXE, '(MANGA[corpo] || 0) / 100', '0', 'capitao'],
  'todos-entram': ['EL6', PORTE, '&& (TODOS || ELENCO.has(', '&& (true || ELENCO.has(', 'professor'],
}, [[]]);
const { regra, fecha } = placar(), arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3), n1 = (x) => x.toFixed(1), pior = (l) => Math.max(...l);
const arma = arg('arma') || 'ak', BUSCA = arg('busca') ?? '', base = await monta('');
let fonte = fs.readFileSync(`public/${PORTE}`, 'utf8'); if (mutante?.[1] === PORTE) fonte = fonte.replace(mutante[2], mutante[3]);
const lista = fonte.match(/ELENCO = new Set\('([^']+)'/)[1].split(' '), existe = [...base.rt.CHARACTERS.map((x) => x.id), ...Object.entries(base.assets.skins).filter(([, s]) => s.approved).map(([k, s]) => `${s.character}/${k}`)];
const parte = (nome) => { const [id, skin = null] = nome.split('/'); return { id, skin }; }, PUNHO_AK = PUNHOS.ak, falhou = new Map(), soma = {}, FOCINHO = ['lobisomem', 'lobisomem/lobisomem-cyborg'];
const anota = (r, nome, ok, txt) => { soma[r] ||= []; soma[r].push(txt); if (!ok) (falhou.get(r) || falhou.set(r, []).get(r)).push(`${nome} (${txt})`); };

for (const nome of (arg('corpos') || mutante?.[4])?.split(',') || lista) {
  const m = await monta(BUSCA, { ...parte(nome), arma, mutante }), { c } = m; if (!c.porte?._apoio) { anota('EL1', nome, false, 'sem postura'); continue; }
  if (arg('rosto')) { const [x, y, sobe = 0] = arg('rosto').split(',').map(Number); c.porte.rosto = new m.THREE.Vector3(x / 100, y / 100, 0); c.porte.ergue = sobe / G; }
  const k = medidas(m), malhas = []; c.model.traverse((o) => { if (o.isSkinnedMesh) malhas.push(o); });
  const pele = (osso) => malhas.flatMap((s) => { const j = s.skeleton.bones.findIndex((b) => b.name === osso), { skinIndex: J, skinWeight: W } = s.geometry.attributes, l = []; if (j >= 0) for (let i = 0; i < J.count; i++) if (['getX', 'getY', 'getZ', 'getW'].some((g) => J[g](i) === j && W[g](i) > 0.5)) l.push([s, i]); return l; });
  const mundo = ([s, i]) => s.getVertexPosition(i, k.V()).applyMatrix4(s.matrixWorld), superficie = k.amostra.filter((_, i) => i % 3 === 0), toca = (l) => { const inv = k.inv(); return Math.min(...l.map((v) => k.perto(k.cm(mundo(v), inv), superficie))); };
  const E = pele('LeftHand').filter((_, i) => i % 2 === 0), D = pele('RightHand').filter((_, i) => i % 2 === 0), H = ['Head', 'headfront', 'head_end'].flatMap(pele), maos = () => Math.max(toca(E), toca(D));
  const naBarriga = armaNoTronco({ ...m, gun: k.gun, amostra: k.amostra }), fundo = [0, 0, 0], mede = (i) => { fundo[i] = Math.max(fundo[i], naBarriga().fundo); }, noTronco = bracoNoTronco(m), braco = [0, 0], poe = () => { for (const l of Object.values(noTronco())) { braco[0] = Math.max(braco[0], l.fundo); braco[1] = Math.max(braco[1], l.area); } };
  // graus da ponta do rosto (o ponto mais à frente) acima do meio da cabeça
  const ponta = () => { const l = H.map(mundo), m = l.reduce((a, p) => a.add(p), k.V()).divideScalar(l.length), f = l.reduce((a, p) => (p.z > a.z ? p : a), l[0]); return Math.atan2(f.y - m.y, f.z - m.z) * G; };
  k.anda(150); poe(); const t = [maos()], altivo = FOCINHO.includes(nome) && ponta(); mede(0); k.anda(90, 5.35); t.push(maos()); for (let i = 0; i < 4; i++) { k.anda(9, 5.35); mede(1); if (i % 2) poe(); } k.anda(120); k.anda(90, 0, { alvo: true }); poe(); t.push(maos());
  if (altivo !== false) { const f = ponta(); anota('EL8', nome, f >= altivo, `ponta a ${n1(f)}° mirando, ${n1(altivo)}° parado`); }
  const o = k.cm(k.lugar('RightArm')), z = 100 * PUNHO_AK.coronha - o.z, x = 100 * PUNHO_AK.punho[0] - o.x, reto = Math.abs(k.sobe());
  anota('EL1', nome, z >= 0 && z <= 6.8 && x >= 0 && reto <= 3.5, `${n1(z)} cm à frente, ${n1(x)} para dentro, ${n1(reto)}°`);
  const cara = H.filter((_, i) => i % 3 === 0), volta = Math.round(c.porte._deMira.dur * 60 / 6); let rosto = toca(cara) / 6; for (let i = 1; i < 6; i++) { k.anda(volta, 0, { alvo: true }); rosto += toca(cara) / 6; }
  const ys = H.map((v) => mundo(v).y), y = k.gun.localToWorld(k.V(PUNHO_AK.punho[0], PUNHO_AK.mira, 0).divideScalar(k.gun.scale.x)).y, alto = (y - Math.min(...ys)) / (Math.max(...ys) - Math.min(...ys)), inv = k.inv(), dela = new Set(H.map(([s, i]) => malhas.indexOf(s) * 1e6 + i)); let dentro = 0;
  malhas.forEach((s, n) => { const I = s.geometry.index; for (let i = 0; i < I.count; i += 3) { const v = [0, 1, 2].map((q) => I.getX(i + q)); if (!v.every((q) => dela.has(n * 1e6 + q))) continue; const [a, b, d] = v.map((q) => k.cm(mundo([s, q]), inv)), N = Math.min(12, 1 + Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(d))));
    for (let u = 0; u <= N; u++) for (let w = 0; w <= N - u; w++) { const q = a.clone().multiplyScalar(1 - (u + w) / N).addScaledVector(b, u / N).addScaledVector(d, w / N); if (q.z > 0 && Math.abs(q.x - 100 * PUNHO_AK.punho[0]) < 2 && q.y > 0 && q.y < 9) dentro++; } } });
  anota('EL2', nome, rosto <= 3 && alto > 0 && alto < 1 && !dentro, `rosto a ${n1(rosto)} cm, mira a ${(100 * alto).toFixed(0)}% da cabeça, ${dentro} amostras do rosto na arma`);
  { const h = c.tpMount.handBone, dela = new Set(), l = []; h.traverse((o) => dela.add(o)); const cm = 100 * h.getWorldScale(k.V()).x;
    malhas.forEach((s) => { if (s.name === 'luvas-3p') return; const { skinIndex: J, skinWeight: W } = s.geometry.attributes; for (let i = 0; i < J.count; i++) if (['getX', 'getY', 'getZ', 'getW'].reduce((w, g) => w + (dela.has(s.skeleton.bones[J[g](i)]) ? W[g](i) : 0), 0) >= 0.9) l.push(h.worldToLocal(mundo([s, i])).multiplyScalar(cm)); });
    const ys = l.map((v) => v.y).sort((a, b) => a - b), no = (ys[Math.floor(ys.length * 0.02)] + ys[Math.floor(ys.length * 0.98)]) / 2, palma = l.filter((v) => v.y < no), meio = palma.reduce((a, v) => a.add(v), k.V()).divideScalar(palma.length);
    const longe = meio.distanceTo(h.worldToLocal(k.gun.localToWorld(k.V(...PUNHO_AK.punho).divideScalar(k.gun.scale.x))).multiplyScalar(cm)); anota('EL9', nome, longe <= 4, `${n1(longe)} cm`); }
  anota('EL3', nome, pior(t) <= 3, `${t.map(n1).join('/')} cm`);
  k.anda(90); const pega = k.naMao(), R = 2.5; let gira = 0, pente = Infinity; c.reload(R); for (let i = 0; i < 25; i++) { k.anda(6); if (i > 2 && i < 22) gira = Math.max(gira, k.naMao().angleTo(pega) * G); if (i === 8) pente = toca(E); if (i % 6 === 5) mede(2); if (i % 3 === 1) poe(); } k.anda(20); const fim = toca(E);
  anota('EL4', nome, gira <= 3 && pente <= 3 && fim <= 3, `gira ${n1(gira)}°, carregador a ${n1(pente)} cm, guarda-mão a ${n1(fim)} cm`);
  anota('EL7', nome, pior(fundo) <= 3, `${fundo.map(n1).join('/')} cm`);
  k.anda(60, 1.3); poe(); k.anda(14, 1.3); poe();
  const [cm, area] = braco, cabe = cm <= 2.9 && area <= 7.9, resta = AINDA_ENTRA[nome]; anota('EL10', nome, resta ? !cabe && cm <= resta[0] && area <= resta[1] : cabe, `${n1(cm)} cm, ${n1(area)}% da área${resta ? cabe ? ', já cabe: tire de AINDA_ENTRA' : `, até ${resta.join(' cm e ')}% em AINDA_ENTRA` : ''}`);
  const alvos = malhas.reduce((n, s) => n + Object.keys(s.morphTargetDictionary || {}).filter((q) => /^(mao|pente)_|^gatilho$/.test(q)).length, 0), quer = nome === 'mandrake' ? 4 : 0;
  anota('EL5', nome, alvos === quer, `${alvos} alvos na mão, pede ${quer}`);
}
if (!BUSCA) { const fora = [], errados = lista.filter((x) => !existe.includes(x)); for (const nome of existe.filter((x) => !lista.includes(x) && (!mutante || x === 'esbirro'))) if ((await monta('', { ...parte(nome), arma, mutante })).c.porte) fora.push(nome);
  anota('EL6', 'lista', !fora.length && !errados.length, `${lista.length} corpos na lista${errados.length ? `, sem personagem: ${errados.join(', ')}` : ''}${fora.length ? `; COM postura fora dela: ${fora.join(', ')}` : ''}`); }
const DIZ = { EL1: 'coronha no ombro (0 a 6,8 cm, para dentro, ≤3,5°)', EL2: 'rosto na arma (≤3 cm), mira na altura da cabeça, nada do rosto dentro dela', EL3: 'mãos na arma parado/correndo/mirando (≤3 cm)', EL4: 'recarga (≤3°, ≤3 cm, ≤3 cm)', EL5: 'malha da mão', EL6: 'lista', EL8: 'focinho erguido mirando', EL9: 'punho no meio da palma (≤4 cm)', EL7: 'arma fora do tronco parado/correndo/recarregando (≤3 cm)', EL10: `braço fora do tronco (≤2,9 cm, ≤7,9%; ${Object.keys(AINDA_ENTRA).length} em AINDA_ENTRA)` };
for (const r of Object.keys(soma).sort()) { const l = falhou.get(r) || []; regra(r, !l.length, `${DIZ[r]}: ${soma[r].length - l.length} de ${soma[r].length}${l.length ? `; fora: ${l.join('; ')}` : soma[r].length === 1 ? `; ${soma[r][0]}` : ''}`); }
fecha();
