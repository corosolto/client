#!/usr/bin/env node
/* Pistola, faca e granada na mão do mandrake em 3ª pessoa. Monta o corpo real em Node, sem browser.
   uso: STUDIO_PACK_ROOT=... node tools/eval/porte-curto-check.mjs [--porte=0] [--mutante=nome] [--self-test]
   POR QUE EXISTE (24/12/2026): o Ruben testou a prévia e escreveu que "na pose de idle ou com pistola ele fica com a outra mao de
   lado saindo pelo outro lado e esquisito, o recarregar da pistola tb é esquisito". A chave só valia para a AK. `--porte=0` mede o jogo
   de hoje, que reprova em todas menos PC7 e FA4. Pranchas: corosolto/_artifacts/referencia-de-pose-20261223/aprovadas/mandrake-*.png (928x1152).
   - PC1 duas mãos na pistola parado, andando, agachado e mirando: ponta de dedo a no máximo 3 cm da arma ou da outra mão (corte de PT4). Hoje a 49.
   - PC2 correndo a esquerda é um punho (pistola-correndo.png): média das pontas ao pulso no meio entre o punho fechado, 7,5 cm, e a mão em volta do pente,
     13,1, que na foto parecia aberta; hoje 20,4. E fica do lado esquerdo do corpo em todo quadro do ciclo; hoje fica no direito.
   - PC3 mira: pistola-mirando.png, olho (505,190), alça (642,210); a pistola mede 112 px e 19,8 cm, então a alça fica 3,5 cm abaixo do olho. Passa
     de 0 a 7, o dobro disso; hoje 23. Cano reto como em PT23, 3,5°. No quinto quadro depois do clique (83 ms) já está a 9 cm (corte de PT15).
   - PC4 recarga no tempo do jogo (1,6 s): a esquerda leva o pente até sair, larga, vai à cintura, volta com outro e termina na pistola. Indicador,
     médio e polegar pegam a base do pente a 3 cm ou menos (PT4), porque ainda dentro do cabo não sobra pente para os outros dois; na cintura o pulso está à esquerda e a até 15 cm de altura do osso do quadril; o tronco inclina até 7,3° (PT29).
   - PC5 na câmera de quem joga a arma aparece ao menos o que aparece hoje, em cada cena (a regra de PT24).
   - PC6 nada salta: a troca de pose mais rápida é a da mira, 100 ms; levar a mão por 70 cm nesse tempo com partida e chegada suaves muda a velocidade
     dela em até 6 x 70 / 6² = 11,7 cm por quadro. Corte 12. Hoje dá trancos de 48 a 71 ao andar, parar e recarregar.
   - PC7 o boot não baixa nada a mais: os módulos novos ficam fora da cadeia de `import` de main.js, e nenhum módulo dela pede a descida ao ser lido. O boot mede de 334 a 338
     requisições e o teto é 340 (boot-orcamento-check.mjs); com os cinco dentro dele chegou a 341.
   - PC8 a mão do gatilho fechada no punho da pistola, parado, recarregando, mirando e no lobby, como PT37 no fuzil: falange a no máximo 1 cm dele, dedo
     fechado em 90° ou mais (em pistola-parado.png os três dobram na frente do punho e nenhum segue reto), polegar além da face esquerda, x=1,9, e indicador
     reto (15°) fora do gatilho. Antes o médio fechava 60° e ficava a 1,8 cm: é a mão aberta que o juiz citou (avaliacao-cega-20261224-c).
   - FA1 faca: toda ponta da direita a no máximo 3 cm do cabo (PT4). Hoje 4,9.
   - FA2 a outra mão em guarda: à esquerda do corpo, entre o quadril e o queixo (faca-parado.png). Hoje no quadril direito.
   - FA3 golpe: faca-golpe.png, ombro (410,330) e pulso (660,330): no mais esticado o pulso está na altura do ombro. Hoje 24 cm fora; corte no meio, 12.
     Acaba nos mesmos 0,65 s.
   - FA4 no golpe a lâmina aparece: cabo (612,358) e ponta (815,270) em faca-golpe.png, 221 px num corpo de 888; parada (398,535) e (580,340) em
     faca-parado.png, 267 num de 996. Na câmera da prancha ela mede 0,93 do que mede parada; apontada para dentro media 0,20. Corte no meio, 0,57.
   - FA5 quem golpeia vê a faca, na câmera de hoje e na nova: em média tanto quanto o corpo de hoje na mesma câmera, e nunca menos de 29 px, o menor
     valor de hoje no meio dele. Com o braço da prancha ela passava 8 quadros atrás do próprio corpo.
   - GR1 granada equipada pelas funções do jogo: ela aparece com as pontas da direita a no máximo 3 cm dela (PT4) e a arma some.
   - GR2 ao guardar, a arma volta: mesma pegada (1°) e mesmas mãos.
   - GR4 quem joga vê a granada na câmera de hoje e na de `?camera3p=2`: parado e andando nunca menos de 29 px (FA5); correndo o braço balança e o
     corpo a tapa em parte da passada, então os 29 valem para a média. O punho fechado no meio dela e o tronco na frente deixavam 0 parado.
   - GR3 arremesso pelo `_throwNade` do jogo: a granada sai da mão no quadro em que o jogo a cria, com a mão acima do ombro e à frente do rosto, e a
     preparada (0,609 s, authoredvm.js) passa por trás da cabeça. */
import { escolheMutante, monta, medidas, maoDoGatilho, placar, G, DT } from './lib/porte-corpo.mjs';
import { Camera3P } from '../../public/js/camera3p.js';
import fs from 'node:fs'; import { retrato, ARMA, PENTE as PENTE_VISTO } from './lib/porte-retrato.mjs';
const CURTO = 'js/porte-curto.js', DADOS = 'js/porte-curto-dados.js', GRANADA = 'js/porte-granada.js', MAOS = 'js/porte-maos.js', GLB = 'js/glbchars.js', JOGO = 'js/game.js', MENU = 'js/main.js';
const mutante = escolheMutante({
  'so-o-fuzil': ['PC1', GLB, 'const porteCurto = withWeapon && _porte && porteCurtoLigado(', 'const porteCurto = false && porteCurtoLigado('],
  'maos-abertas': ['PC1', GRANADA, 'this._t = 0; this._naMao = false;', 'this._t = 0;'],
  'esquerda-solta': ['PC1', CURTO, 'solveCCDIK(chain, end, _v, { iterations: 14 });', ''],
  'corre-de-mao-aberta': ['PC2', CURTO, "'pistolaCorre' : rec", "'pistol' : rec"],
  'corre-com-duas-maos': ['PC2', CURTO, 'k = (1 - suave(this.kCorre)) * suave(this.kVivo)', 'k = suave(this.kVivo)'],
  'nao-mira': ['PC3', CURTO, 'this._km = rampa(this._km || 0, this._mira && !rec,', 'this._km = rampa(this._km || 0, false,'],
  'mira-lenta': ['PC3', CURTO, 'MIRA_ENTRA_S = 0.1,', 'MIRA_ENTRA_S = 0.6,'],
  'sem-pente': ['PC4', CURTO, 'if (liga(4)) this.pente =', 'if (liga(9)) this.pente ='],
  'nao-vai-a-cintura': ['PC4', CURTO, 'k * (rec ? 1 - m.solto : 1)', 'k'],
  'recarga-longa': ['PC4', CURTO, 'Math.min(1, t / d) * BATIDAS_CURTA.total', 'Math.min(1, t / d) * 1.2'],
  'atras-das-costas': ['PC5', CURTO, 'if (c.proprio) this._mostraArma', 'if (false) this._mostraArma'],
  'camada-de-uma-vez': ['PC6', CURTO, 'const CORRE_S = 0.2,', 'const CORRE_S = 0.001,'],
  'desce-sempre': ['PC7', GLB, "import { Porte3P, ", "import {} from './porte-granada.js';\nimport { Porte3P, "],
  'troca-desce-sempre': ['PC7', GLB, "import { Porte3P, ", "import {} from './troca3p.js';\nimport { Porte3P, "],
  'boot-chama-o-porte': ['PC7', GLB, 'export const carregaTroca = ', 'void carregaPorte();\nexport const carregaTroca = '],
  'camera-desce-sempre': ['PC7', MENU, "await import('./camera3p.js').then((m) => m.camera3pNova())", 'null;\nimport { camera3pNova } from \'./camera3p.js\''],
  'medio-aberto': ['PC8', MAOS, '[8, 70, 41, 18], [0, 66, 38, 18]', '[38, 16, 56, 0], [0, 60, 31, -18]'],
  'indicador-dobrado': ['PC8', MAOS, 'pose: [[8, 6, 4, -8]', 'pose: [[8, 46, 24, -8]'],
  'polegar-de-ca': ['PC8', MAOS, 'poseDedao: [95, 53, -40, 69, -60]', 'poseDedao: [0, 0, 0, 0, 0]'],
  'cabo-longe': ['FA1', DADOS, 'knife: { direita: { punho: [-2.26, 8.13, -1.24]', 'knife: { direita: { punho: [-2.26, 3.13, -1.24]'],
  'faca-de-hoje': ['FA2', CURTO, 'if (vivo > 0) this._veste(cam.baixo,', "if (vivo > 0 && this.arma !== 'knife') this._veste(cam.baixo,"],
  'golpe-de-hoje': ['FA3', GLB, 'this.porte?.golpeia?.() || ', ''],
  'golpe-lento': ['FA3', CURTO, 'this._golpeT += dt;', 'this._golpeT += dt / 2;'],
  'lamina-para-dentro': ['FA4', DADOS, 'knife: { direita: { punho: [-2.26, 8.13, -1.24], giro: [0.7071, 0, 0.7071, 0]', 'knife: { direita: { punho: [-2.26, 8.13, -1.24], giro: [0.6124, -0.3535, 0.6124, -0.3535]'],
  'golpe-atras-do-corpo': ['FA5', DADOS, 'golpe: [[0, -65, 0], [0, 0, 0]]', 'golpe: [[-13, 13, -21], [3, 21, -19]]'],
  'jogo-nao-conta': ['GR1', JOGO, 'tp.ctrl.granada?.(p.nade);', ''],
  'arma-e-granada': ['GR1', GRANADA, "tipo = joga ? (joga.solta ? null : joga.tipo) : this.volta; c.tpMount.mount.visible = false;", "tipo = joga ? (joga.solta ? null : joga.tipo) : this.volta; c.tpMount.mount.visible = true;"],
  'maos-da-granada': ['GR2', GRANADA, "morfaMaos(malha, p.conjunto || 'fuzil');", ''],
  'granada-no-punho': ['GR4', GRANADA, 'SOBE_M = 0.03', 'SOBE_M = 0'],
  'granada-atras-do-corpo': ['GR4', DADOS, 'baixo: [[-8, -10, 17], [-4, -12, 13]]', 'baixo: [[0, 0, 0], [0, 0, 0]]'],
  'granada-some-correndo': ['GR4', DADOS, 'corre: [[-6, 3, -4], [6, 5, -12]]', 'corre: [[6, -3, 4], [-6, -5, 12]]'],
  'granada-colada': ['GR3', JOGO, 'this.playerTP?.ctrl?.porteGranada?.solta();', ''],
  'arremesso-de-hoje': ['GR3', GLB, 'if (this.porteGranada?.arremessa(dur, tipo)) return;', ''],
}, [[]]);
const { regra, fecha } = placar(), CHAVE = `?porte=${process.argv.find((a) => a.startsWith('--porte='))?.slice(8) ?? '1234'}`, HOJE = '?porte=0';
const { Game } = await import('../../public/js/game.js');
const doJogo = (nome, THREE) => { const f = Game.prototype[nome], [, arq, de, para] = mutante || []; if (arq !== JOGO || !f.toString().includes(de)) return f; return new Function('THREE', `return ({ ${f.toString().replace(de, para)} }).${nome}`)(THREE); };
const ALVO = { alvo: true }, n1 = (x) => x.toFixed(1), corpo = async (busca, arma) => { const m = await monta(busca, { arma, mutante: [JOGO, MENU].includes(mutante?.[1]) ? null : mutante }), k = medidas(m); m.c._requestExtras?.(); await new Promise((r) => setTimeout(r, 120)); return { ...m, ...k }; };
// o corpo de quem joga, animado e filmado pelas funções do jogo
function jogador({ THREE, c, gun }) {
  const V3 = () => new THREE.Vector3(), g = { playerTP: { group: c.group, ctrl: c, selfMeshes: [] }, camera: new THREE.PerspectiveCamera(70, 1.5, 0.08, 400), camView: 'third', world: { groundHeightAt: () => 0 }, ray: new THREE.Raycaster(), _tpEul: new THREE.Euler(), _tpFwd: V3(), _tpRight: V3(), _tpOrbitYaw: 0, _tpOrbitPitch: 0, _tpShoulderSide: 1, _eyeWorld: new THREE.Vector3(0, 1.62, 0),
    player: { pos: V3(), vel: V3(), yaw: Math.PI, pitch: 0, crouchF: 0, grounded: true, alive: true, scoped: false, def: { id: 'mandrake' } }, _ensurePlayerTP() {}, _updatePlayerTPCamera: doJogo('_updatePlayerTPCamera', THREE) }, atualiza = doJogo('_updatePlayerTP', THREE);
  g.anda = (n, vel = 0) => { for (let i = 0; i < n; i++) { g.player.vel.set(0, 0, vel); atualiza.call(g, DT, vel, 1.62); c.group.updateMatrixWorld(true); } };
  g.pixels = () => { const r = retrato({ THREE, grupo: c.group, arma: gun, cam: g.camera, W: 768, H: 512 }); return r.visto(ARMA) + r.visto(PENTE_VISTO); };
  return g;
}
const noCorpo = (k, nome) => k.c.group.worldToLocal(k.lugar(nome)).multiplyScalar(100);
const pontas = (k, lado, quais, outra = null) => Math.max(...quais.map((i) => { const p = k.naArma(k.PONTAS[lado][i]); return Math.min(k.perto(p, k.amostra), outra ? k.perto(p, outra) : Infinity); }));
const pontosDaMao = (k, lado) => k.mao(lado).filter((_, i) => i % 2 === 0).map(([i]) => k.naArma(i));
const punhoAberto = (k, lado) => k.PONTAS[lado].slice(0, 4).reduce((s, i) => s + k.mundo(i).distanceTo(k.lugar(`${lado}Hand`)) * 25, 0);

const p = await corpo(CHAVE, 'pistol'), { V, c } = p;
const olho = () => p.osso('Head').localToWorld(V(-0.032, 0.08, 0.09).divideScalar(V().setFromMatrixScale(p.osso('Head').matrixWorld).x)), alca = () => p.gun.localToWorld(V(0, 0.099, -0.07).divideScalar(p.gun.scale.x)), abaixo = () => (olho().y - alca().y) * 100;
// PC1
{ const duas = () => Math.max(pontas(p, 'Left', [0, 1, 2, 3, 4], pontosDaMao(p, 'Right')), pontas(p, 'Right', [1, 2, 3, 4], pontosDaMao(p, 'Left'))), l = [];
  p.anda(200); l.push(duas()); c.proprio = true; p.anda(10); l.push(duas()); for (let i = 0, m = 0; i < 6; i++) { p.anda(i ? 9 : 90, 1.3); m = Math.max(m, duas()); if (i === 5) l.push(m); } p.anda(90); c.setCrouch(true); p.anda(60); l.push(duas()); c.setCrouch(false); p.anda(60, 0, ALVO); l.push(duas()); c.proprio = false; p.anda(120);
  regra('PC1', Math.max(...l) <= 3, `ponta de dedo mais longe da pistola ou da outra mão: ${l.map(n1).join('/')} cm (parado nos outros e em quem joga/andando/agachado/mirando; ≤3)`); }
// PC2
{ let aberta = 0, x = Infinity; p.anda(150, 5.35); for (let i = 0; i < 40; i++) { p.anda(1, 5.35); aberta = Math.max(aberta, punhoAberto(p, 'Left')); x = Math.min(x, noCorpo(p, 'LeftHand').x); } p.anda(150);
  regra('PC2', aberta <= 10.3 && x >= 0, `correndo, as pontas da esquerda ficam a ${n1(aberta)} cm do pulso (≤10,3) e ela não passa de ${n1(x)} cm para a esquerda do meio do corpo (≥0)`); }
// PC3
{ const l = [], cano = []; for (const v of [0, 1.3, 5.35]) { p.anda(150, v); c.shoot(); p.anda(5, v); l.push(Math.abs(abaixo())); p.anda(120, v); } p.anda(60, 0, ALVO); let [mn, mx] = [99, -99]; for (let i = 0; i < 24; i++) { p.anda(12, 0, ALVO); mn = Math.min(mn, abaixo()); mx = Math.max(mx, abaixo()); cano.push(Math.abs(p.sobe())); } p.anda(150);
  regra('PC3', mn >= 0 && mx <= 7 && Math.max(...cano) <= 3.5 && Math.max(...l) <= 9, `mirando, a alça fica de ${n1(mn)} a ${n1(mx)} cm abaixo do olho (0 a 7) e o cano a até ${n1(Math.max(...cano))}° do reto (≤3,5); 83 ms depois do tiro, parado/andando/correndo, a ${l.map(n1).join('/')} cm (≤9)`); }
// PC4
{ const tronco = () => { const a = c.group.worldToLocal(p.lugar('neck')).sub(c.group.worldToLocal(p.lugar('Hips'))); return Math.atan2(a.z, a.y) * G; }, reto = tronco(), pente = () => c.porte?.pente; let inclina = 0, pega = Infinity, sai = null, larga = null, cintura = [NaN, NaN, NaN], volta = null, encaixa = null, t = 0;
  c.reload(1.6); while (t < 1.6 - 1e-6) { p.anda(1); t += DT; const pe = pente(), e = noCorpo(p, 'LeftHand'); inclina = Math.max(inclina, Math.abs(tronco() - reto)); if (t > 0.3 && t < 0.36) pega = Math.min(pega, pontas(p, 'Left', [0, 1, 4]));
    if (!pe) continue; if (pe.pente.visible && sai === null) sai = t; if (sai && !larga && !pe.pente.visible) larga = t; if (larga && volta === null && pe.pente.visible) { volta = t; cintura = [Math.abs(e.y - noCorpo(p, 'Hips').y), e.x, e.distanceTo(noCorpo(p, 'RightHand'))]; } if (volta && encaixa === null && !pe.vazia) encaixa = t; }
  p.anda(12); const fim = Math.max(pontas(p, 'Left', [0, 1, 2, 3, 4], pontosDaMao(p, 'Right'))), ordem = [sai, larga, volta, encaixa], certo = ordem.every((x) => x !== null) && encaixa <= 1.6 && !!c.porte?.pente?.caido.visible;
  regra('PC4', certo && pega <= 3 && cintura[0] <= 15 && cintura[1] > 0 && cintura[2] >= 20 && fim <= 3 && inclina <= 7.3 && !c._reloadDur, `recarga: indicador, médio e polegar a ${n1(pega)} cm do pente (≤3); ele sai/é largado/volta outro/encaixa em ${ordem.map((x) => (x === null ? 'nunca' : x.toFixed(2))).join('/')} s; quando o novo aparece a mão está a ${n1(cintura[0])} cm da altura do quadril (≤15), ${n1(cintura[1])} para a esquerda (>0) e a ${n1(cintura[2])} da outra (≥20); termina a ${n1(fim)} cm da pistola (≤3); tronco inclina ${n1(inclina)}° (≤7,3)`); }
// PC5
{ const mede = async (busca, arma) => { const m = await corpo(busca, arma), g = jogador(m), l = [], media = (n, f) => { let s = 0; for (let i = 0; i < n; i++) { f(); s += g.pixels() / n; } l.push(s); };
    g.anda(150); media(1, () => {}); for (const v of [1.3, 5.35]) { g.anda(90, v); media(8, () => g.anda(5, v)); } g.anda(150); m.c.shoot(); media(8, () => g.anda(5)); g.anda(150); g.player.scoped = true; g.anda(30); media(1, () => {}); g.player.scoped = false; if (arma === 'knife') return l; g.anda(150); m.c.reload(1.6); g.anda(12); media(6, () => g.anda(12)); return l; };
  const txt = []; let ok = true; for (const arma of ['pistol', 'knife']) { const h = await mede(HOJE, arma), a = await mede(CHAVE, arma); ok &&= a.every((x, i) => x >= h[i]) && a.some((x, i) => x > h[i]); txt.push(`${arma} ${a.map((x) => x.toFixed(0)).join('/')} (hoje ${h.map((x) => x.toFixed(0)).join('/')})`); }
  regra('PC5', ok, `na câmera de quem joga, px em parado/andando/correndo/atirando/mira aberta/recarga: ${txt.join('; ')}`); }
// PC6
{ const roteiro = async (busca) => { const m = await corpo(busca, 'pistol'), antes = {}, v0 = {}; const pior = {}; const passo = (nome, n, vel = 0) => { for (let i = 0; i < n; i++) { m.anda(1, vel); for (const o of ['LeftHand', 'RightHand']) { const x = noCorpo(m, o), v = antes[o] ? x.clone().sub(antes[o]) : null; if (v && v0[o]) { pior[nome] = Math.max(pior[nome] || 0, v.distanceTo(v0[o])); } v0[o] = v; antes[o] = x; } } };
    m.anda(200); passo('parado', 60); passo('andando', 80, 1.3); passo('correndo', 90, 5.35); passo('parando', 60); m.c.reload(1.6); passo('recarga', 120); m.c.shoot(); passo('tiro', 130); passo('correndo', 60, 5.35); m.c.shoot(); passo('tiro correndo', 140, 5.35); return pior; };
  const h = await roteiro(HOJE), a = await roteiro(CHAVE); regra('PC6', Math.max(...Object.values(a)) <= 12, `maior mudança de velocidade de uma mão entre dois quadros, em cm (≤12), e a de hoje: ${Object.keys(a).map((k) => `${k} ${n1(a[k])} e ${n1(h[k])}`).join(', ')}`); }
// PC7
{ const vistos = new Set(), cedo = [], fila = ['main.js'], novos = /^(porte-(curto|curto-dados|granada|passada|encaixe|braco)|data\/punhos|camera3p|troca3p)\.js$/;
  while (fila.length) { const f = fila.pop(); if (vistos.has(f) || !fs.existsSync(`public/js/${f}`)) continue; vistos.add(f); let s = fs.readFileSync(`public/js/${f}`, 'utf8'); if (mutante?.[1] === `js/${f}`) s = s.replace(mutante[2], mutante[3]); for (const [, x] of s.matchAll(/(?:^|\n)\s*(?:import|export)\s(?:[^;'"]*?from\s+)?['"]\.\/([^'"]+)['"]/g)) fila.push(x); for (const [x] of s.matchAll(/^(?:void |await )?carrega(?:Porte|Troca)\(\)/gm)) cedo.push(`${f} ${x}`); }
  const dentro = [...[...vistos].filter((f) => novos.test(f)), ...cedo]; regra('PC7', vistos.size > 100 && vistos.has('porte3p.js') && !dentro.length, `dos ${vistos.size} módulos que o boot baixa, os que são só da postura: ${dentro.join(', ') || 'nenhum'} (nenhum)`); }
// PC8
{ const v = await monta(CHAVE, { arma: 'pistol', preview: true, mutante: [JOGO, MENU].includes(mutante?.[1]) ? null : mutante }), lobby = medidas(v), mao = (k) => maoDoGatilho(k, k.regiao((q) => q.y < 0.2 && q.y > -9 && q.z < 1.8)), l = [];
  await new Promise((r) => setTimeout(r, 120)); lobby.anda(150); p.anda(200); l.push(mao(p)); c.reload(1.6); p.anda(30); l.push(mao(p)); p.anda(180); p.anda(60, 0, ALVO); l.push(mao(p)); p.anda(120); l.push(mao(lobby));
  const txt = (n, d = 1) => l.map((x) => x[n].toFixed(d)).join('/'), reto = [0, 1, 3].map((i) => l[i].indicador);
  regra('PC8', l.every((x) => x.folga <= 1 && x.fecha >= 90 && x.polegar >= 1.9) && Math.max(...reto) <= 15, `parado/recarga/mirando/lobby, a falange mais solta fica a ${txt('folga')} cm do punho (≤1), o dedo mais aberto fecha ${txt('fecha', 0)}° (≥90°), o polegar está ${txt('polegar')} cm para a esquerda (≥1,9) e, fora do gatilho, o indicador dobra ${reto.map((x) => x.toFixed(0)).join('/')}° (≤15°)`); }
// FA1 a FA5
{ const f = await corpo(CHAVE, 'knife'), l = [], e = [], guarda = () => { const x = noCorpo(f, 'LeftHand'); e.push([x.x, x.y - noCorpo(f, 'Hips').y, noCorpo(f, 'Head').y - x.y]); }; f.anda(200); l.push(pontas(f, 'Right', [0, 1, 2, 3, 4])); guarda(); for (let i = 0; i < 6; i++) { f.anda(i ? 9 : 90, 1.3); l.push(pontas(f, 'Right', [0, 1, 2, 3, 4])); guarda(); } f.anda(90, 5.35); l.push(pontas(f, 'Right', [0, 1, 2, 3, 4])); f.anda(150);
  regra('FA1', Math.max(...l) <= 3, `ponta da direita mais longe da faca: ${n1(Math.max(...l))} cm (≤3)`);
  regra('FA2', e.every(([x, q, h]) => x > 0 && q > 0 && h > 0), `a esquerda fica a pelo menos ${n1(Math.min(...e.map((v) => v[0])))} cm para a esquerda do meio, ${n1(Math.min(...e.map((v) => v[1])))} acima do quadril e ${n1(Math.min(...e.map((v) => v[2])))} abaixo da cabeça (>0)`);
  const zs = f.amostra.map((p) => p.z), cam = new f.THREE.PerspectiveCamera(24, 0.8, 0.05, 50), naTela = (z) => { const q = f.gun.localToWorld(f.V(0, 0, z / 100 / f.gun.scale.x)).project(cam); return [q.x * 0.4, q.y * 0.5]; }, tamanho = () => { const [a, b] = [Math.min(...zs), Math.max(...zs)].map(naTela); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  cam.position.set(-4.6, 1.15, 2.6); cam.lookAt(0, 0.95, 0.12); cam.updateMatrixWorld(); const repouso = tamanho(); let lamina = 0;
  const parada = noCorpo(f, 'RightHand'); let longe = 0, altura = 99, fim = null; f.c.shoot(); for (let i = 1; i <= 90; i++) { f.anda(1); const m = noCorpo(f, 'RightHand'), o = noCorpo(f, 'RightArm'), d = m.distanceTo(o); if (d > longe) { longe = d; altura = m.y - o.y; lamina = tamanho() / repouso; } if (m.distanceTo(parada) > 3) fim = null; else fim ??= i * DT; }
  regra('FA3', Math.abs(altura) <= 12 && fim !== null && fim <= 0.65 + 2 * DT, `no golpe mais esticado o pulso está a ${n1(altura)} cm da altura do ombro (±12) e a mão volta à guarda em ${fim === null ? 'mais de 1,5' : fim.toFixed(2)} s (≤0,68)`);
  regra('FA4', lamina >= 0.57, `na câmera da prancha, no golpe mais esticado a faca mede ${lamina.toFixed(2)} do que mede parada (≥0,57)`); }
{ const golpe = async (busca, nova) => { const m = await corpo(busca, 'knife'), g = jogador(m), l = []; if (nova) { g.camera3p = new Camera3P(); g.player.weapon = 'knife'; g.camera.zoom = Math.tan(35 / G) / Math.tan(27.5 / G); g.camera.updateProjectionMatrix(); }
    g.anda(150); m.c.shoot(); for (let i = 0; i < 18; i++) { g.anda(2); l.push(g.pixels()); } return [l.reduce((a, b) => a + b) / l.length, Math.min(...l)]; };
  const h = [await golpe(HOJE), await golpe(HOJE, true)], a = [await golpe(CHAVE), await golpe(CHAVE, true)];
  regra('FA5', a.every(([media, menor], i) => media >= h[i][0] && menor >= 29), `durante o golpe quem joga vê a faca com ${a.map(([m, n]) => `${m.toFixed(0)} px em média e ${n} no menor`).join('; na câmera nova ')} (≥${h.map(([m]) => m.toFixed(0)).join(' e ')}, as médias de hoje, e ≥29)`); }
// GR1 a GR3, com a pistola e com o fuzil na outra mão
for (const arma of ['pistol', 'ak']) { const m = await corpo(CHAVE, arma), g = jogador(m), malha = () => { let r = null; m.c.model.traverse((o) => { if (/^granada-/.test(o.name) && o.visible) r = o; }); return r; }, mao = () => [...(m.corpo.morphTargetInfluences || [])].map((x) => x.toFixed(2)).join(), semArma = () => !m.c.tpMount.mount.visible;
  g.anda(150); const antes = [mao(), m.naMao(), m.corpo.geometry]; g.player.nade = 'flash'; g.anda(60); const b = malha(); let toca = Infinity;
  if (b) { const nuvem = []; b.traverse((o) => { if (!o.isMesh) return; const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count; for (let i = 0; i < n; i += 3) { const [x, y, z] = [0, 1, 2].map((q) => m.V().fromBufferAttribute(P, I ? I.getX(i + q) : i + q).applyMatrix4(o.matrixWorld)); for (let u = 0; u <= 6; u++) for (let v = 0; v <= 6 - u; v++) nuvem.push(x.clone().multiplyScalar(1 - (u + v) / 6).addScaledVector(y, u / 6).addScaledVector(z, v / 6)); } }); toca = Math.max(...m.PONTAS.Right.map((i) => m.perto(m.mundo(i), nuvem) * 100)); }
  regra('GR1', !!b && semArma() && toca <= 3, `${arma}: com a granada equipada ${b ? `ela está na mão, ponta mais longe ${n1(toca)} cm (≤3)` : 'não há granada na mão'} e a arma ${semArma() ? 'some' : 'continua lá'}`);
  g.player.nade = null; g.anda(60); const gira = m.naMao().angleTo(antes[1]) * G; regra('GR2', !!b && !malha() && !semArma() && mao() === antes[0] && m.corpo.geometry === antes[2] && gira <= 1, `${arma}: guardada, a arma volta com a pegada a ${n1(gira)}° da de antes (≤1) e as mãos ${mao() === antes[0] && m.corpo.geometry === antes[2] ? 'iguais' : 'diferentes'}`);
  // `solta` null: sem o pacote pago o jogo cria a granada no clique
  for (const pago of [true, false]) { g.player.nade = 'flash'; g.anda(60); let solta = null, criada = false, tras = Infinity, naHora = null, vista = false; Object.assign(g.player, { flashes: 2, _nextNade: 0, nadeBusyUntil: 0 });
    Object.assign(g, { time: 10, online: false, sfx: { grenadePin() {} }, _flashLiberada: () => true, _updateSmokeHud() {}, _cancelReload() {}, _applyVmVisibility() {}, _updateWeaponHud() {}, _spawnGrenade() { criada = true; }, vm: { authored: { releaseUtility() {}, throwUtility: (_, dur, f) => { if (pago) solta = [0.58 * dur, f]; return pago; } } } });
    g.camera.getWorldDirection ??= () => {}; doJogo('_throwNade', m.THREE).call(g, 'flash', 'flashes'); g.player.nade = null;
    for (let i = 1; i <= 90; i++) { if (solta && i * DT >= solta[0]) { solta[1](); solta = null; } g.anda(1); const h = noCorpo(m, 'RightHand'); if (!criada) { tras = Math.min(tras, h.z - noCorpo(m, 'Head').z); vista = !!malha(); } else if (!naHora || (!pago && i <= 8)) naHora = [h.y - noCorpo(m, 'RightArm').y, h.z - noCorpo(m, 'Head').z, !malha()]; }
    const ok = criada && naHora[2] && naHora[0] > 0 && naHora[1] > 0 && (!pago || (tras < 0 && vista)) && !semArma();
    regra('GR3', ok, `${arma}, ${pago ? 'com' : 'sem'} a animação paga: quando o jogo cria a granada ela ${naHora?.[2] ? 'sai da mão' : 'continua na mão'}, que está ${n1(naHora?.[0] ?? NaN)} cm acima do ombro e ${n1(naHora?.[1] ?? NaN)} à frente da cabeça (>0)${pago ? `; antes passou ${n1(-tras)} cm atrás dela (>0)` : ''}; no fim a arma ${semArma() ? 'não volta' : 'volta'}`); } }
{ const m = await corpo(CHAVE, 'ak'), malha = () => { let r = null; m.c.model.traverse((o) => { if (/^granada-/.test(o.name) && o.visible) r = o; }); return r; }, vistos = [];
  for (const nova of [false, true]) { const g = jogador(m); if (nova) { g.camera3p = new Camera3P(); g.player.weapon = 'ak'; g.camera.zoom = Math.tan(35 / G) / Math.tan(27.5 / G); g.camera.updateProjectionMatrix(); }
    for (const tipo of ['frag', 'smoke', 'flash']) { g.player.nade = tipo; for (const vel of [0, 2.4, 5.35]) { g.anda(90, vel); const l = []; for (let i = 0; i < 6; i++) { g.anda(7, vel); const a = malha(); l.push(a ? retrato({ THREE: m.THREE, grupo: m.c.group, arma: a, cam: g.camera, W: 768, H: 512 }).visto(ARMA) : 0); } vistos.push(vel > 5 ? Math.round(l.reduce((x, y) => x + y) / 6) : Math.min(...l)); } } }
  const em = (v) => [0, 1].map((n) => Math.min(...vistos.filter((_, i) => Math.floor(i / 9) === n && i % 3 === v))).join(' e ');
  regra('GR4', Math.min(...vistos) >= 29, `na câmera de hoje e na nova, quem joga vê ao menos ${em(0)} px da granada parado, ${em(1)} andando e, na média, ${em(2)} correndo (≥29)`); }
fecha();
