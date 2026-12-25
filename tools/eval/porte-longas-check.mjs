#!/usr/bin/env node
/* AL: mandrake com cada arma longa em 3ª pessoa, como os outros jogadores o veem. Monta o corpo real em Node, sem browser.
   uso: STUDIO_PACK_ROOT=... node tools/eval/porte-longas-check.mjs [--arma=awp] [--busca='?porte=0'] [--mutante=nome] [--self-test]
   POR QUE EXISTE (24/12/2026): o Ruben jogou e disse que "na mira de sniper em 3p nunca é da 1p" e que "com mp5 então e pistola ainda está ruim".
   A câmera de quem mira entra na luneta (TC9 em camera3p-check.mjs); aqui é o corpo: só a AK tinha postura, e as outras armas longas miravam da
   altura da barriga. `--busca='?porte=0'` mede a postura antiga, que reprova. A AK está em porte-3p-check.mjs; a pistola, em porte-curto-check.mjs.
   Pranchas (928x1152): corosolto/_artifacts/referencia-de-pose-20261223/aprovadas/mandrake-sniper-*.png. A AWP mede 1,15 m e, em sniper-mirando.png,
   585 px da soleira (318,305) à boca (900,260): 0,197 cm por px.
   - AL1 olho na linha de visada, parado, andando e agachado. Na luneta, a ocular (465,226) tem 27 px de altura e o olho cai dentro dela, a no máximo
     2,7 cm do eixo; na prancha são 11 px, 2,2 cm. Sem luneta vale o corte de PT11, 9 cm, aqui somando altura e lado.
   - AL2 rosto na arma. A luneta não entra nele: da lente direita dos óculos (437,215) à ocular são 28 px, 5,5 cm; com a coronha onde a da AK fica, a
     da SVD entrava 1,5; corte no meio, 2. Sem luneta, o corte de PT11: rosto a no máximo 3 cm da arma.
   - AL3 coronha no ombro, com os cortes de PT28 (0 a 6,8 cm à frente da junta) e de PT23 (para dentro dela, cano a no máximo 3,5° do reto). A M92 não
     tem coronha (public/img/weapons/m92.webp): a traseira dela pode ir além dos 6,8 cm o que falta para a mão do gatilho ficar onde a da AK fica.
     Agachado o tronco é o de quem mira em pé (PT40), então a coronha não anda no ombro mais que o salto de PT9, 1 cm.
   - AL4 as duas mãos na arma parado, andando, correndo e mirando, com o corte de PT4: ponta de dedo a no máximo 3 cm.
   - AL5 o corpo remoto, que não sabe se o outro mira, fica com o olho na linha de visada (AL1) mesmo sem alvo.
   - AL6 83 ms depois do tiro andando e correndo, o olho a no máximo 9 cm (PT15).
   - AL7 parado sem mirar o cano desce: sniper-parado.png, soleira (330,330) e boca (862,748) = 38° para baixo; corte de PT3, 19°.
   - AL8 recarga: a direita não larga o punho (3 cm, PT4), a arma não gira na mão (3°, PT1) e a esquerda termina no guarda-mão (3 cm).
   - AL9 leitura do punho feita no GLB que está no jogo: GLB novo pede leitura nova em punho-ref.json.
   - AL10 o carregador sai da arma e volta, como o da AK em PT9: some dela inteiro (sobra no máximo 10% da metade de fora; sem o corte da malha
     sobravam 26% na G3), não pula na troca de dono (1 cm, PT9) e não cai por dentro da arma: na P90 ele entra por cima e, largado na batida da AK,
     tinha 15,8 cm de arma embaixo, contra 2,4 na UZI, que o guarda dentro do punho; corte no meio, 9. Sem carregador solto: quem recarrega por bala, por pente de lâmina ou por fita.
   - AL11 a esquerda no carregador: as cinco pontas de dedo a no máximo 3 cm dele (PT4), e o antebraço não some no peito: o eixo dele entra no máximo
     4 cm, o raio do antebraço do mandrake (mediana dos vértices, 3,4 a 4,5). Na Famas, com a arma parada no ombro durante a recarga, entra 9,3.
   - AL12 correndo, na câmera de quem joga, a UZI e a M92 aparecem ao menos o que apareciam antes de o braço abrir para fora do colete: 534 e 670 px em
     768x512, medidos por esta regra no commit c8185ce00. Com o braço aberto e o giro da AK elas caíram para 277 e 180, atrás das costas. */
import fs from 'node:fs'; import { escolheMutante, monta, medidas, placar, G, DT } from './lib/porte-corpo.mjs';
import { recarregaMedindo } from './lib/porte-pente-medido.mjs'; import { quemJoga } from './lib/quem-joga.mjs'; import { WEAPONS } from '../../public/js/data/weapons.js'; import { PUNHOS } from '../../public/js/data/punhos.js'; import { ONE_HANDED } from '../../public/js/weapons.js';
const PORTE = 'js/porte3p.js', ENCAIXE = 'js/porte-encaixe.js', GLB = 'js/glbchars.js', VERSOES = 'js/data/weaponver.js', PENTE = 'js/porte-pente.js', SEM_CORONHA = ['m92'], NA_TELA = { uzi: 534, m92: 670 }, SEM_PENTE = ['shotgun', 'carbine', 'mosin', 'rem700', 'sks', 'lmg'];
// o quinto campo é a arma em que o mutante aparece
const mutante = escolheMutante({
  'so-a-ak': ['AL1', PORTE, "&& !ONE_HANDED.has(arma) && (TODOS", "&& arma === 'ak' && (TODOS", 'mp5'],
  'mira-da-ak': ['AL1', ENCAIXE, 'ak.mira - ak.punho[1] - p.mira + p.punho[1]', '0.1', 'mp5'],
  'olho-ao-lado': ['AL1', ENCAIXE, 'PARA_O_OLHO = 0.04', 'PARA_O_OLHO = 0', 'awp'],
  'luneta-na-testa': ['AL1', ENCAIXE, 'ak.mira - ak.punho[1] - p.mira + p.punho[1]', '0', 'm400'],
  'ocular-no-rosto': ['AL2', ENCAIXE, 'OCULAR_DA_SOLEIRA = 0.275', 'OCULAR_DA_SOLEIRA = 0', 'svd'],
  'coronha-da-ak': ['AL3', ENCAIXE, 'sempre: V(0, 0, p.punho[2] - p.coronha - ak.punho[2] + ak.coronha + (DO_PEITO[arma] || 0))', 'sempre: V(0, 0, 0)', 'g3sg1'],
  'agachado-empurrado': ['AL3', GLB, ' * (1 - (this.porte?.kMira || 0));\n      if (t.palmLocal', ';\n      if (t.palmLocal', 'sks'],
  'punho-da-ak': ['AL4', PORTE, '(this.encaixe?.punho || PUNHO)', '(PUNHO)', 'awp'],
  'remoto-baixo': ['AL5', PORTE, '|| !!c.miraDesconhecida;', ';', 'awp'],
  'braco-lento': ['AL6', PORTE, 'BRACO_ENTRA_S = 0.1;', 'BRACO_ENTRA_S = 0.4;', 'awp'],
  'sempre-erguida': ['AL7', PORTE, 'this._mira = !!temAlvo ||', 'this._mira = true ||', 'awp'],
  'gira-na-recarga': ['AL8', PORTE, 'return this.k >= 1 ? regra :', 'return true ? regra :', 'awp'],
  'pente-preso': ['AL10', PORTE, '(PEGA_PENTE[this.arma] || this.encaixe?.pente)', 'PEGA_PENTE[this.arma]', 'mp5'],
  'meio-pente': ['AL10', PENTE, 'if (!baixo.length ||', 'if (!baixo.length || alto.length ||', 'g3'],
  'cai-pela-arma': ['AL10', ENCAIXE, 'batidas: { ...BATIDAS, cai: 1.72 }', 'batidas: BATIDAS', 'p90'],
  'mao-no-pente-da-ak': ['AL11', ENCAIXE, 'v + p.meio[i])', 'v + MEIO_AK[i])', 'famas'],
  'cotovelo-no-peito': ['AL11', ENCAIXE, 'PARA_O_MEIO = [0.8, 0, 0.45]', 'PARA_O_MEIO = [0, 0, 0]', 'famas'],
  'corre-atras-das-costas': ['AL12', PORTE, 'corre: this.encaixe?.corre || PROPRIO.corre', 'corre: PROPRIO.corre', 'm92'],
  'uzi-com-giro-da-m92': ['AL12', ENCAIXE, 'uzi: [[2, 1, -11], [-2, -7, 14]]', 'uzi: [[0, -4, 4], [0, 16, 0]]', 'uzi'],
  'glb-novo': ['AL9', VERSOES, '"awp": "', '"awp": "0', 'awp'],
}, [[]]);
const { regra, fecha } = placar(), arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3), BUSCA = arg('busca') ?? '';
const armas = [arg('arma') || mutante?.[4]].filter(Boolean), todas = Object.keys(WEAPONS).filter((w) => w !== 'ak' && !ONE_HANDED.has(w)), n1 = (x) => x.toFixed(1), pior = (l) => Math.max(...l);
const versao = (w) => { let s = fs.readFileSync(`public/${VERSOES}`, 'utf8'); if (mutante?.[1] === VERSOES) s = s.replace(mutante[2], mutante[3]); return s.match(new RegExp(`"${w}": "([^"]+)"`))?.[1]; }, lidas = JSON.parse(fs.readFileSync('tools/eval/punho-ref.json', 'utf8')).armas;

for (const arma of armas.length ? armas : todas) {
  const m = await monta(BUSCA, { arma, mutante }), k = medidas(m), { c } = m, p = PUNHOS[arma], x0 = 100 * p.punho[0], y0 = 100 * p.mira, luneta = !!WEAPONS[arma].scope, longe = luneta ? 2.7 : 9, linha = luneta ? 'do eixo da luneta' : 'da linha da mira', H = k.osso('Head'), E = k.V().setFromMatrixScale(H.matrixWorld).x;
  const olho = () => { const e = k.cm(H.localToWorld(k.V(-0.032, 0.08, 0.09).divideScalar(E))); return Math.hypot(e.x - x0, e.y - y0); };
  const dedos = (lado, quais) => pior(quais.map((i) => k.perto(k.naArma(k.PONTAS[lado][i]), k.amostra))), duas = () => Math.max(dedos('Right', [1, 2, 3]), dedos('Left', [0, 1, 2, 3]));
  const j = k.corpo.skeleton.bones.indexOf(H), J = k.corpo.geometry.attributes.skinIndex, W = k.corpo.geometry.attributes.skinWeight, cara = [];
  for (let i = 0; i < J.count; i++) if (['getX', 'getY', 'getZ', 'getW'].some((g) => J[g](i) === j && W[g](i) > 0.5)) cara.push(i);
  const ocular = Math.min(...k.amostra.filter((q) => Math.abs(q.y - y0) < 1.5 && Math.abs(q.x - x0) < 1.5).map((q) => q.z));
  const folga = () => { const inv = k.inv(); if (!luneta) return Math.min(...cara.map((i) => k.perto(k.naArma(i, inv), k.amostra))); return ocular - pior(cara.map((i) => k.naArma(i, inv)).filter((q) => Math.hypot(q.x - x0, q.y - y0) < 2.5).map((q) => q.z)); };
  const ombro = () => { const o = k.cm(k.lugar('RightArm')); return [100 * p.coronha - o.z, x0 - o.x]; };

  k.anda(200); const baixo = k.sobe(), maos = [duas()]; k.anda(60, 1.3); maos.push(duas()); k.anda(90, 5.35); maos.push(duas()); k.anda(120);
  const l = []; const olha = () => l.push([olho(), folga(), ...ombro(), Math.abs(k.sobe())]);
  k.anda(90, 0, { alvo: true }); olha(); maos.push(duas()); for (let i = 0; i < 6; i++) { k.anda(i ? 9 : 60, 1.3, { alvo: true }); olha(); } k.anda(60, 0, { alvo: true }); c.setCrouch(true); k.anda(60, 0, { alvo: true }); olha(); c.setCrouch(false); k.anda(120);
  regra('AL1', pior(l.map((x) => x[0])) <= longe, `${arma}: mirando parado/andando/agachado, o olho está a ${n1(l[0][0])}/${n1(pior(l.slice(1, 7).map((x) => x[0])))}/${n1(l[7][0])} cm ${linha} (≤${longe})`);
  const f = l.map((x) => x[1]); regra('AL2', luneta ? Math.min(...f) >= 2 : pior(f) <= 3, luneta ? `${arma}: a ocular fica a ${n1(Math.min(...f))} cm do rosto (≥2)` : `${arma}: o rosto fica a ${n1(pior(f))} cm da arma (≤3)`);
  const atePunho = ({ punho, coronha }) => 100 * (punho[2] - coronha), corte = 6.8 + (SEM_CORONHA.includes(arma) ? atePunho(PUNHOS.ak) - atePunho(p) : 0);
  const desce = Math.abs(l[7][2] - l[0][2]); regra('AL3', desce <= 1 && l.every(([, , z, x, s]) => z >= 0 && z <= corte && x >= 0 && s <= 3.5), `${arma}: a coronha fica de ${n1(Math.min(...l.map((x) => x[2])))} a ${n1(pior(l.map((x) => x[2])))} cm à frente da junta do ombro (0 a ${n1(corte)}), ${n1(Math.min(...l.map((x) => x[3])))} para dentro (≥0), anda ${n1(desce)} ao agachar (≤1), e o cano a até ${n1(pior(l.map((x) => x[4])))}° do reto (≤3,5)`);
  regra('AL4', pior(maos) <= 3, `${arma}: ponta de dedo mais longe da arma, parado/andando/correndo/mirando: ${maos.map(n1).join('/')} cm (≤3)`);
  c.miraDesconhecida = true; k.anda(90); const outro = olho(); c.miraDesconhecida = false; k.anda(120); regra('AL5', outro <= longe, `${arma}: no corpo de outro jogador o olho está a ${n1(outro)} cm ${linha} (≤${longe})`);
  const tiro = [1.3, 5.35].map((v) => { k.anda(90, v); c.shoot(); k.anda(5, v); const o = olho(); k.anda(120, v); return o; }); k.anda(150); regra('AL6', pior(tiro) <= 9, `${arma}: 83 ms depois do tiro andando/correndo, o olho está a ${tiro.map(n1).join('/')} cm (≤9)`);
  regra('AL7', baixo <= -19, `${arma}: parado sem mirar o cano aponta ${n1(-baixo)}° para baixo (≥19)`);
  const D = WEAPONS[arma].reload, pega = k.naMao(); let direita = 0, gira = 0; c.reload(D); for (let t = 0; t < D; t += 6 * DT) { k.anda(6); if (t > 0.25 && t < D - 0.3) { direita = Math.max(direita, dedos('Right', [1, 2, 3])); gira = Math.max(gira, k.naMao().angleTo(pega) * G); } } k.anda(20); const fim = dedos('Left', [0, 1, 2, 3]);
  regra('AL8', direita <= 3 && gira <= 3 && fim <= 3, `${arma}: na recarga a direita fica a ${n1(direita)} cm do punho (≤3), a arma gira ${n1(gira)}° na mão (≤3) e a esquerda termina a ${n1(fim)} cm do guarda-mão (≤3)`);
  const r = recarregaMedindo(m, k, D), solta = !SEM_PENTE.includes(arma), dedo = r && pior(r.maos);
  regra('AL10', solta ? !!r && r.sobra <= 0.1 && r.pulos.length > 0 && pior(r.pulos) <= 1 && r.cai <= 9 : !r, r ? `${arma}: sem carregador sobra ${(100 * r.sobra).toFixed(0)}% dele na arma (≤10), na troca de dono ele pula ${r.pulos.map(n1).join(' e ')} cm (≤1) e cai com ${n1(r.cai)} cm de arma embaixo (≤9)` : `${arma}: nenhum carregador sai da arma${solta ? '' : ', que recarrega por bala, lâmina ou fita'}`);
  if (r) regra('AL11', r.maos.length > 0 && dedo <= 3 && r.peito >= -4, `${arma}: no carregador a ponta de dedo mais longe fica a ${n1(dedo)} cm dele (≤3) e o antebraço ${r.peito < 0 ? `entra ${n1(-r.peito)} cm no peito (≤4)` : 'passa por fora do peito'}`);
  if (NA_TELA[arma]) { const g = quemJoga({ ...m, ...k }); let px = 0; c.proprio = true; g.anda(150); g.anda(60, 5.35); for (let i = 0; i < 21; i++) { g.anda(2, 5.35); px += g.pixels() / 21; } c.proprio = false;
    regra('AL12', px >= NA_TELA[arma], `${arma}: correndo, quem joga vê ${px.toFixed(0)} px da arma (≥${NA_TELA[arma]})`); }
  regra('AL9', !!lidas[arma] && lidas[arma].malha === versao(arma), `${arma}: punho lido no GLB ${lidas[arma]?.malha}; no jogo está o ${versao(arma)}`);
}
fecha();
