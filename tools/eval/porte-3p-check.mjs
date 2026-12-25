/* PT: arma na mão em 3ª pessoa, mandrake com AK (`public/js/porte3p.js`). Monta o corpo real em Node, sem browser.
   uso: STUDIO_PACK_ROOT=... node tools/eval/porte-3p-check.mjs [--porte=1234] [--mutante=nome] [--self-test] [--tabela]
   Com `--porte=0` mede o jogo de hoje, que tem de reprovar.
   Procedência dos limiares (pranchas aprovadas em 23/12/2026, corosolto/_artifacts/referencia-de-pose-20261223):
   - PT3 cano parado: aprovadas/mandrake-fuzil-parado.png (928x1152, câmera tq): coronha (232,212), ponta (539,496) = 42,8° para baixo na tela.
     Hoje sobe 5°. A nota de corte, 19°, é o meio: passa quem está mais perto da prancha que de hoje.
   - PT3 cadência: video/tira-corrida.png, 667 ms por ciclo. Hoje são 368 ms. Corte no meio, 518 ms.
   - PT2: o coice do tiro já tira o cano do lugar hoje; o erro permitido é o de hoje mais 1°.
   - PT5 batidas: video/tira-recarga.png, 1292, 2750 e 3292 ms num clipe de 3,3 s; no jogo a recarga da AK dura 2,5 s e escala junto.
   - PT8 recarga: aprovadas/mandrake-fuzil-recarregando.png, coronha (295,345), ponta (877,593) = 23,1° para baixo; corte na metade, 11,5°.
     Rosto livre: em ...-recarregando-angulos.png o ponto mais alto da arma (185,232) fica 25 px abaixo do queixo (320,207); o corte é o queixo.
   - PT10 corrida: aprovadas/mandrake-fuzil-correndo.png, coronha (257,526), ponta (843,254) = 24,9° para cima; hoje 5,8°; corte no meio, 15°.
     Balanço: video/tira-corrida.png, 8 quadros, coronha (96,261) e ponta (320,177) em 0 ms; o ângulo varia 1,1° no ciclo. Corte: isso mais os 3° de PT1.
   - PT11 mira: aprovadas/mandrake-fuzil-mirando-angulos.png, olho (922,169) 13 px acima da linha alça (1028,180) e massa (1205,177); a AK mede
     414 px e 77,6 cm, então 2,4 cm. A prova anterior ficava a 15,9 cm; corte no meio, 9 cm. Rosto a no máximo 3 cm da coronha, o contato de PT4.
   - PT12 e PT13: o dedo tem 0,8 cm de raio na malha: a ponta a 1 cm do gatilho encosta, a 2 cm está fora do guarda-mato. Polegar: a prova
     anterior tinha 107 de 308 pontos dentro da arma; corte 2%.
   - PT14 queixo: o rosto parado ficava 21,4° erguido, o ângulo do osso no repouso; na prancha está nivelado. Corte no meio, 10°.
   As cláusulas a partir de PT15 saíram do júri cego de 24/12/2026 (avaliacao-cega-20261224/VEREDITO.md) e reprovam em ec8f83b82.
   - PT15 tiro em movimento: a arma tem de estar no olho no quinto quadro (83 ms), com os mesmos 9 cm e 3 cm de PT11; a prova anterior ficava a 11,9 e 6,8 cm.
   - PT16 salto na corrida: video/tira-corrida.png, topo do boné entre 48 e 53 px de um corpo de 383 px (1,85 m) = 2,4 cm por passo; numa onda de 334 ms
     são 0,4 cm por quadro. A prova anterior subia 3,8 cm num quadro: corte no meio, 2,1 cm. Sobe e desce: 12,2 cm antes, 2,4 na tira, corte 7,3.
   - PT17 ombros: no sprint cru da biblioteca (mixamo/pro-rifle-pack/sprint-forward) a linha dos ombros varre 57° por ciclo; a prova anterior, 5,8°.
     Corte no meio, 31°. A arma chega depois: ao menos dois quadros de 60 Hz (33 ms) e menos de um quarto de ciclo.
   - PT18 cabeça e tronco na recarga: video/tira-recarga.png, haste dos óculos de (168,148)-(191,150) em 83 ms para (913,153)-(929,160) em 1000 ms: 19° mais
     baixa; a prova anterior baixava 9°, corte 14°. Topo do boné de 49 para 54 px = 2,4 cm; antes 0,3, corte 1,3. O tronco ficava parado a recarga inteira:
     tem de mudar 10° entre pegar o pente e o bolso, que na ponta do ombro (18 cm) são 3 cm, 2 px a 10 m.
   - PT19 silhueta a 10 m, recorte da cabeça ao quadril: de frente, o jogo de antes da prova muda 44% entre parado e recarregando e a prova anterior 17%;
     corte no meio, 30%. De lado 27% e 23%, corte 25%.
   - PT20 pente: video/tira-recarga.png, em 1458 ms a mão está aberta e o velho no ar, abaixo dela; em 2125 o novo já está na mão. No chão, ele não anda com o corpo.
   - PT21 mão esquerda no pente: video/tira-recarga.png em 1000 ms (recorte 922,210 de 90x90): os dedos cruzam a frente do pente e dobram 90° sobre a face
     direita, e o polegar sai do outro lado, para trás. A prova anterior dobrava 39° no dedo mais reto: corte no meio, 65°; polegar a 102° da coronha e a
     1,7 cm do pente, corte 84° e 1 cm. Do guarda-mão ao pente a mão ficava 150 ms sem tocar em nada; corte na metade, 75 ms.
   - PT22 mão direita: aprovadas/mandrake-fuzil-mirando.png, sobram 14 px de punho embaixo da mão numa imagem de 5,5 px/cm = 2,5 cm (correndo, 29 px); a prova
     anterior cobria o punho inteiro; corte no meio, 1,2 cm. A primeira falange mede 4,1 cm na malha e de lado aparecia 2,8: corte no meio, 3,4 cm.
   - PT23 mirando de frente: aprovadas/mandrake-fuzil-mirando-angulos.png, do quadril (935,345) ao pescoço (930,150) = 1,5° de lado, antes 12,6°, corte 6°; cano da
     alça (1028,180) à massa (1205,177) = 1° para cima, antes 6°, corte 3,5°. A coronha fica por dentro da junta do ombro; antes, 3 cm por fora.
   - PT24 câmera de quem joga: pixels da arma em 768x512 pelas funções do jogo (_updatePlayerTP e a câmera), contra o `?porte=0` medido na mesma rodada.
     Os giros valem só nesse corpo: no dos outros, o braço direito do parado é o do clipe. Eles não somam: sem a marca que devolve a pose do
     clipe, o corpo caído derivava 0,021° em 20 s; corte no meio, 0,01°.
   - PT25 quem joga em 3ª pessoa: mira aberta ou tiro há menos de 1,5 s (o prazo do corpo remoto em netgame.js) põe a arma no olho. As duas poses medem 10 cm e
     0°, e 35 cm e 43°; os cortes (20 cm e 5°, 25 cm e 11,5°) ficam entre elas. Nasceu do fuzil que continuava baixo com a mira aberta.
   - PT26 os alvos de forma da mão são só do corpo com postura: a malha é a mesma em todos os mandrakes, inclusive no de quem troca de arma, e o
     three para o quadro inteiro (WebGLMorphtargets.update) quando a geometria tem alvos e o corpo não tem pesos.
   - PT27 a postura nasce ligada; `?porte=0` volta ao jogo de antes, e sem o passo 1 os outros não ligam (nasceu PT15).
   As cláusulas a partir de PT28 saíram da avaliação cega que a etapa 4 perdeu para a 3 (avaliacao-cega-20261224-b/VEREDITO.md): reprovam em 88395b77c.
   - PT28 coronha no ombro: aprovadas/mandrake-fuzil-mirando-angulos.png, soleira em x=808 e braço de x=764 a 808 em y=230 (centro 786): 22 px a
     5,33 px/cm = 4,1 cm à frente da junta. A etapa 4 ficava a 9,5; corte no meio, 6,8. PT23 só olhava o lado e deixou passar.
   - PT29 recarga: video/tira-recarga.png a 0,483 cm/px, costura do ombro em y 185→186 e gola 169→169: o tronco não se mexe; a etapa 4 saía 13,5°, corte no
     meio de 1° e 13,5°, 7,3°. Orelha 153→155 = 1,0 cm de pescoço, etapa 4 3,9, corte 2,5. Topo do boné 112→117,5 = 2,7 cm, etapa 4 7,5, corte 5,1.
     Pulso esquerdo: aprovadas/mandrake-fuzil-recarregando-angulos.png, antebraço (975,360)-(905,425) e mão até (850,450) = 18°; a etapa 3 dobrava 32°
     e a 4, 41°: corte entre as duas, 36°.
   - PT30 cotovelo na corrida: parado o anel de arestas dele tem 3,2 cm de raio; na etapa 4 afinava para 2,6 num quadro, corte no meio, 2,9. No mesmo quadro a
     junta entrava 10,5 cm para dentro do ombro (etapa 3, 3,0 para fora): corte no meio, -3,8.
   - PT31 pente em 1458 ms: video/tira-recarga.png, 112 px = 54 cm abaixo da mão; na etapa 4 estava a 7,6 cm da palma aberta; corte no meio, 31. Na mão vale até
     meio pente (19,5 cm na caixa de PEGA_PENTE), como na etapa 3: 9.
   As cláusulas a partir de PT32 saíram da avaliação cega em que a recarga da etapa 5 perdeu para a da 3 (avaliacao-cega-20261224-c/RESULTADO.md): reprovam
   na etapa 5, a que perdeu. Câmera de três quartos do juiz, 640x800; 0,281 cm/px. Referência: video/mandrake-fuzil-recarga.mp4 (834x1112) em 500, 1000, 1292, 1458, 2125
   e 2750 ms, lida com arma-na-mao-etapa6-20261224/ferramentas (LEIA-REFERENCIA.md tem os pixels); a etapa 3 e a 5, com mede-recarga6.mjs.
   - PT32 cano: soleira (207,267) e boca (621,392) em 1000 ms = 16,8°; na recarga inteira 17,9° em média e 22° no máximo. Etapa 3: 19,9 e 25,9; etapa 5: 27,4
     e 34. Corte no meio das duas etapas: 23,7 e 30. Coronha: na tela a soleira fica 6,5 cm atrás da junta do ombro na referência e 5,1 na etapa 3;
     na 5, 0,5 cm à frente. Corte no meio, 2,3 atrás.
   - PT33 cotovelo direito: na tela a junta fica no mínimo 15,2 cm para fora do ombro na etapa 3 e 10,2 na 5; corte no meio, 12,7. Na referência são 10,
     com a arma 1,6 vez maior que a AK do jogo: aqui o número é da etapa 3, que o juiz preferiu por isto.
   - PT34 mão esquerda e pente: em 2125 ms a referência mostra 1283 px de mão e a etapa 5, 254; corte no meio, 768, nos seis instantes. De perfil, 0 na
     etapa 5: metade do corte, 384. Pente na mão: 2829 px de um pente 1,56 vez maior = 1160; etapa 5, 185; corte no meio, 672.
   - PT35 pernas: em 1000 ms a coxa esquerda desce a 23° e a canela a 4° = joelho a 19°; na etapa 5, -1° (dobrado para trás). Corte no meio, 9°. Os pés não andam na
     referência; corte de 1 cm, 2 px dela.
   PT36 e PT37 saíram da mesma avaliação: em 67 de 226 respostas a mão do gatilho parecia aberta ou achatada contra a caixa da arma.
   - PT36 dobra dos dedos: aprovadas/mandrake-fuzil-mirando-angulos.png, corpo da direita, de perfil, 5,33 px/cm. Quina da frente do pé do punho em (937,270);
     dobras do médio, do anelar e do mínimo em x=946, 944 e 942 = 1,7, 1,3 e 0,9 cm à frente, média 1,3. Na etapa 5 passavam 3,5: a mão ia além do punho e os
     dedos fechavam no ar. Corte no meio, 2,4.
   - PT37 o que a etapa 5 já fazia, fora o polegar (2,4 parado, 2,1 mirando, 2,2 recarregando), e tem de continuar: falange encostada (o 1 cm de PT12), ponta voltando do outro lado do punho (a prancha não mostra nenhuma), polegar
     além da face esquerda, x=2,3 na malha, e indicador reto: nós (915,228), (946,229) e ponta (960,231) na prancha = 6° de dobra; corte de 15°.
   - PT38 quem não usa a postura não baixa nada a mais: porte-passada.js fica fora da cadeia de `import` de main.js, e preparar outro personagem não
     pede porte.glb, por causa do teto de boot-orcamento-check.mjs.
   - PT39 o corpo remoto sem mira no snapshot (`ctrl.miraDesconhecida`) fica com o cano da pose de mira, a no máximo os 3° de PT1.
   - PT40 agachado, parado e andando: em aprovadas/mandrake-fuzil-agachado-angulos.png o tronco é o de quem mira em pé, então valem os cortes de PT11 (olho e
     rosto), PT28 (coronha), PT23 (cano) e PT4 (dedos). Antes o clipe agachado levava a arma na barriga. */
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { spawnSync } from 'node:child_process';
import { medidas, maoDoGatilho } from './lib/porte-corpo.mjs';
import { retrato, recorte, difere, ARMA, MAO, PENTE as PENTE_VISTO } from './lib/porte-retrato.mjs';
const root = process.cwd(), imp = (p) => import(pathToFileURL(path.join(root, p)));
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const PORTE = 'js/porte3p.js', GLB = 'js/glbchars.js', RECARGA = 'js/porte-recarga.js', PENTE_JS = 'js/porte-pente.js', MAOS_JS = 'js/porte-maos.js', JOGO = 'js/game.js';
const MUTANTES = {
  'arma-solta': ['PT1', PORTE, 'return this.k >= 1 ? regra :', 'return true ? regra :'],
  'mira-lenta': ['PT2', PORTE, "|| 50) / 1000", '|| 250) / 1000'],
  'tiro-mudo': ['PT2', PORTE, ' || this._desdeTiro < TIRO_SEGURA_S || ', ' || '],
  'parado-mirando': ['PT3', PORTE, "? 'idle_mira' : this.baixa) : padrao", "? 'idle_mira' : 'idle_mira') : padrao"],
  'corrida-de-mira': ['PT3', PORTE, 'vel > SPRINT_MIN', 'vel > 99'],
  'mao-aberta': ['PT4', PORTE, 'morphTargetInfluences.fill(1)', 'morphTargetInfluences.fill(0)'],
  'esquerda-aberta': ['PT4', PORTE, "this._forma('mao_Left', fecha * (1 - noPente));", "this._forma('mao_Left', 0);"],
  'pulso-torto': ['PT4', PORTE, 'CRUZA = 20 *', 'CRUZA = 65 *'],
  'pente-longe': ['PT5', PORTE, '.divideScalar(esc), m.pente)', '.divideScalar(esc), 0)'],
  'relogio-adiantado': ['PT5', RECARGA, 'encaixa: 2.75,', 'encaixa: 2.2,'],
  'mao-atrasada': ['PT5', RECARGA, 'volta: 3.16 }', 'volta: 4.4 }'],
  'solta-cedo': ['PT5', RECARGA, 'rampa(r, B.sai, B.fora)', '3 * rampa(r, B.agarra, B.sai)'],
  'parado-deriva': ['PT7', PORTE, 'if (nome === this.baixa) this._guarda();', ''],
  'cano-no-rosto': ['PT8', PORTE, '_q.copy(maoMundo).multiply(this.pegada)', '_q.copy(maoMundo).multiply(this.pegada).multiply(new THREE.Quaternion(-0.5, 0, 0, 0.866))'],
  'pente-fica': ['PT9', PORTE, 'poe(rec && m.vazia, rec && m.naMao', 'poe(false, false'],
  'pente-pula': ['PT9', PENTE_JS, 'maoNaArma(pente.matrix).invert().multiply(this.malha.matrixWorld);', 'pente.matrix.identity();'],
  'pente-cedo': ['PT9', RECARGA, 'o.vazia = r >= B.sai', 'o.vazia = r >= B.larga'],
  'corrida-balanca': ['PT10', PORTE, 'multiply(this.pegada), 1 - this.k)', 'multiply(this.pegada), (1 - this.k) * (0.8 + 0.2 * Math.sin(this._relogio * 11)))'],
  'corrida-baixa': ['PT10', PORTE, "'sprint_rifle' || nome === this.baixa", "this.baixa"],
  'olho-alto': ['PT11', PORTE, 'if (ctrl.actions.idle_mira) this._deMira', 'if (false) this._deMira'],
  'dedo-fora': ['PT12', PORTE, "this._forma('gatilho', this.k);", ''],
  'dedo-sempre': ['PT12', PORTE, "this._forma('gatilho', this.k);", "this._forma('gatilho', 1);"],
  'polegar-atravessa': ['PT13', MAOS_JS, 'poseDedao: [-6, -30, 0]', 'poseDedao: [44, -38, 10]'],
  'polegar-no-pente': ['PT13', MAOS_JS, 'poseDedao: [-30, 30, 0, 10, 0]', 'poseDedao: [-60, 30, 0, 10, 0]'],
  'queixo-erguido': ['PT14', PORTE, '? this.nivel + ', '? '],
  'braco-lento': ['PT15', PORTE, 'BRACO_ENTRA_S = 0.1;', 'BRACO_ENTRA_S = 0.14;'],
  'cabeca-erguida': ['PT18', PORTE, 'this.olhar += olharNaRecarga(ref)[0] * G * this.kRecarga;', ''],
  'tronco-parado': ['PT18', PORTE, 'this._veste(cam, ref, this.kRecarga);', 'this._veste(cam, 1, this.kRecarga);'],
  'recarga-de-parado': ['PT19', PORTE, 'this._veste(cam, ref, this.kRecarga);', 'this._veste(cam, 0, this.kRecarga);'],
  'pente-teimoso': ['PT20', RECARGA, '(r < B.cai || r >= B.bolso)', 'true'],
  'pente-arrastado': ['PT20', PENTE_JS, '{ this.matrixWorld.copy(this.matrix); }', '{ this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); }'],
  'pente-do-nada': ['PT20', PENTE_JS, 'NO_BOLSO = [0, 0, 13]', 'NO_BOLSO = [0, 0, 0]'],
  'dedos-retos': ['PT21', PORTE, "this._forma('pente_Left', fecha * noPente);", "this._forma('mao_Left', fecha);"],
  'mao-perdida': ['PT21', RECARGA, 'larga: 0.62,', 'larga: 0.2,'],
  'punho-tapado': ['PT22', PORTE, '(-2.824, 9.694, 2.912)', '(-1.1, 9.8, 3)'],
  'dedos-tocos': ['PT22', MAOS_JS, '[29, 90, 46, -3], [27, 82, 45, -3]', '[59, 90, 38, -3], [60, 92, 40, -3]'],
  'cano-erguido': ['PT23', PORTE, '6 * Math.PI / 180);', '0);'],
  'tronco-torto': ['PT23', PORTE, '_q.premultiply(_q2).premultiply(_q3.copy(hips.quaternion).invert());', '_q.premultiply(_q3.setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.25));'],
  'atras-das-costas': ['PT24', PORTE, 'if (!c.proprio || !this._camada) return;', 'return;'],
  'jogo-nao-avisa': ['PT24', JOGO, 'tp.ctrl.proprio = true;', ''],
  'giro-soma': ['PT24', PORTE, '.multiply(_q2.invert()));\n    });\n    c._tpFrontPoseAtiva = true;', '.multiply(_q2.invert()));\n    });'],
  'todos-abrem': ['PT24', PORTE, 'if (!c.proprio || !this._camada) return;', 'if (!this._camada) return;'],
  'mira-so-em-1a': ['PT25', JOGO, 'tp.ctrl.mirando = p.scoped;', ''],
  'mira-surda': ['PT25', PORTE, '|| !!c.mirando ', ''],
  'tiro-esquecido': ['PT25', PORTE, 'TIRO_SEGURA_S = 1.5;', 'TIRO_SEGURA_S = 0.2;'],
  'malha-dividida': ['PT26', MAOS_JS, 'const g = Object.assign(new THREE.BufferGeometry(), {', 'const g = Object.assign(geo, {'],
  'coronha-longe': ['PT28', PORTE, 'gun.position.copy(this.encaixe?.punho || PUNHO).negate();', 'gun.position.copy(PUNHO).negate().add(new THREE.Vector3(0, 0, 0.07));'],
  'agachado-antigo': ['PT40', PORTE, 'sprint_rifle|crouch|crouchwalk)$/;', 'sprint_rifle)$/;'],
  'corcunda': ['PT29', PORTE, 'this._veste(cam, ref, this.kRecarga);', 'this._veste(cam, ref, this.kRecarga); cam.ossos[0].bone.rotateX(0.16 * this.kRecarga);'],
  'pescoco-curto': ['PT29', PORTE, 'this._veste(cam, ref, this.kRecarga);', 'this._veste(cam, ref, this.kRecarga); cam.ossos[3].bone.rotateX(0.25 * this.kRecarga);'],
  'pulso-por-cima': ['PT29', RECARGA, 'dedos: [-0.944, 0.207, -0.256], minimo: [-0.311, -0.819, 0.483]', 'dedos: [-0.79, 0.05, 0.61], minimo: [0.35, -0.78, 0.52]'],
  'pente-boia': ['PT31', PENTE_JS, 'QUEDA_MS = 4.4', 'QUEDA_MS = 1.6'],
  'cano-empinado': ['PT32', PORTE, 'this._veste(cam, ref, this.kRecarga);', "this._veste(cam, ref, this.kRecarga); cam.ossos.find((o) => o.bone.name === 'RightHand').bone.rotateZ(0.25 * this.kRecarga);"],
  'cotovelo-colado': ['PT33', PORTE, 'this._veste(cam, ref, this.kRecarga);', "this._veste(cam, ref, this.kRecarga); cam.ossos.find((o) => o.bone.name === 'RightArm').bone.rotateZ(-0.3 * this.kRecarga);"],
  'pente-atrasado': ['PT34', RECARGA, 'bolso: 1.95,', 'bolso: 2.2,'],
  'perna-dura': ['PT35', PORTE, 'if (liga(2)) this._pesa(', 'if (false) this._pesa('],
  'joelho-para-tras': ['PT35', PORTE, 'frente.dot(bico) < ESTICADO_M', 'false'],
  'pe-escorrega': ['PT35', PORTE, '[pe.getWorldPosition(V3()), pe', '[pe.getWorldPosition(V3()).add(V3(0, 0, -m)), pe'],
  'mao-adiante': ['PT36', PORTE, '(-2.824, 9.694, 2.912)', '(-2.824, 7.9, 2.912)'],
  'dedos-no-ar': ['PT37', MAOS_JS, '[29, 90, 46, -3], [27, 82, 45, -3]', '[4, 40, 20, -3], [2, 36, 20, -3]'],
  'indicador-dobrado': ['PT37', MAOS_JS, 'pose: [[-4, 4, 3, 14]', 'pose: [[-4, 34, 23, 14]'],
  'polegar-de-ca': ['PT37', MAOS_JS, 'poseDedao: [62, 30, -22, 14, -14]', 'poseDedao: [0, 0, 0, 0, 0]'],
  'vaza-no-elenco': ['PT6', PORTE, "(TODOS || (", "(true || ("],
  'nasce-desligada': ['PT27', PORTE, "?? '1234'", "?? '0'"],
  'zero-nao-desliga': ['PT27', PORTE, "qp.get('porte') ?? '1234'", "'1234'"],
  'passo-1-opcional': ['PT27', PORTE, 'PORTE_NA_URL = liga(1);', 'PORTE_NA_URL = /[1-4]/.test(PASSOS);'],
  'corrida-salta': ['PT16', GLB, "n === 'sprint_rifle'", 'false'],
  'nunca-desce': ['PT16', GLB, "import('./porte-passada.js')", "Promise.reject(new Error('sem rede'))"],
  'ombro-duro': ['PT17', PORTE, 'if (clip) ctrl.actions[nome]', "if (clip) for (const t of clip.tracks) if (/^Spine/.test(t.name)) t.values.forEach((_, i, v) => { v[i] = v[i % 4]; }); if (clip) ctrl.actions[nome]"],
  'cotovelo-torcido': ['PT30', PORTE, 'if (clip) ctrl.actions[nome]', "if (clip && nome === 'sprint_rifle') { const q = new THREE.Quaternion(), g = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.2), v = clip.tracks.find((t) => t.name === 'RightForeArm.quaternion').values; for (let i = 0; i < v.length; i += 4) q.fromArray(v, i).multiply(g).toArray(v, i); } if (clip) ctrl.actions[nome]"],
  'cotovelo-no-colete': ['PT30', PORTE, 'if (clip) ctrl.actions[nome]', "if (clip && nome === 'sprint_rifle') { const q = new THREE.Quaternion(), g = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.5), v = clip.tracks.find((t) => t.name === 'RightArm.quaternion').values; for (let i = 0; i < v.length; i += 4) q.fromArray(v, i).premultiply(g).toArray(v, i); } if (clip) ctrl.actions[nome]"],
  'desce-com-todos': ['PT38', GLB, 'if (ids.some(temPorte)) await', 'await'],
  'remoto-de-cano-baixo': ['PT39', PORTE, ' || !!c.miraDesconhecida', ''],
  'desce-sempre': ['PT38', GLB, "export const carregaPorte = () => (_porteCarga ??= Promise.all([import('./porte-curto.js'), import('./porte-granada.js'), import('./porte-passada.js'), import('./porte-encaixe.js')])", "import * as fixa from './porte-passada.js';\nexport const carregaPorte = () => (_porteCarga ??= Promise.all([import('./porte-curto.js'), import('./porte-granada.js'), Promise.resolve(fixa), import('./porte-encaixe.js')])"],
};
if (process.argv.includes('--self-test')) {
  let ruins = 0; const roda = (a) => spawnSync(process.execPath, ['--no-warnings', process.argv[1], ...a], { encoding: 'utf8', env: process.env });
  const casos = [[[], 0, null], [['--porte=0'], 1, null], ...Object.entries(MUTANTES).map(([n, [pt]]) => [[`--mutante=${n}`], 1, pt])];
  for (const [a, quer, pt] of casos) { const r = roda(a), certo = r.status === quer && (!quer || /^REPROVADO/m.test(r.stdout)) && (!pt || new RegExp(`XX ${pt} `).test(r.stdout)); if (!certo) ruins++; console.log(`${certo ? 'ok' : 'XX'} ${(a[0] || 'normal').padEnd(30)} saiu ${r.status}${pt ? `, tem de morder ${pt}` : ''}`); if (!certo) console.log(r.stdout.slice(-900), r.stderr.slice(-600)); }
  process.exit(ruins ? 1 : 0);
}
const { createCharacterRuntime } = await imp('tools/eval/character-model-node.mjs'), { characterAssets } = await imp('tools/eval/character-assets-node.mjs');
const { Game } = await imp('tools/eval/harness.mjs'), { GLTFLoader } = await imp('public/vendor/addons/loaders/GLTFLoader.js');
const mut = arg('mutante'); if (mut && !MUTANTES[mut]) { console.error(`mutante desconhecido: ${mut}`); process.exit(2); }
const G = 180 / Math.PI, DT = 1 / 60;

async function monta(busca, alvo = 'mandrake', arma = 'ak', vizinho = null) {
  globalThis.location.search = busca; const trocas = {}; let fonte = fs.readFileSync(`public/${GLB}`, 'utf8');
  if (mut && MUTANTES[mut][1] !== JOGO) { const [, arq, de, para] = MUTANTES[mut], txt = arq === GLB ? fonte : fs.readFileSync(`public/${arq}`, 'utf8'); if (txt.split(de).length !== 2) { console.error(`mutante ${mut} não encaixa`); process.exit(2); } if (arq === GLB) fonte = txt.replace(de, para); else trocas[arq] = txt.replace(de, para); }
  const rt = await createCharacterRuntime(root, fonte, trocas), { THREE } = rt;
  GLTFLoader.prototype.load = (url, ok, _, err) => { rt.load(url.replace(/\?.*/, '').replace(/^\//, '')).then(ok, err); };
  rt.G.setWeaponModel(arma, (await rt.load(`models/weapons/${arma}.glb`)).scene);
  const assets = await characterAssets(root, rt, process.env.STUDIO_PACK_ROOT), skin = alvo === 'skin' && Object.entries(assets.skins).find(([, s]) => s.approved && s.character === 'mandrake'), id = skin ? skin[1].character : alvo; await assets.seed(id, skin ? skin[0] : null);
  const outro = vizinho && rt.G.buildCharacterModel({ ...rt.CHARACTERS.find((x) => x.id === id) }, { weaponId: vizinho }).ctrl;
  const c = rt.G.buildCharacterModel({ ...rt.CHARACTERS.find((x) => x.id === id), ...(skin ? { skinId: skin[0] } : {}) }, { weaponId: arma }).ctrl;
  for (let i = 0; i < 300 && c.porte && !c.porte.pronto && !c.porte.erro; i++) await new Promise((r) => setTimeout(r, 20));
  if (c.porte?.erro) throw c.porte.erro;
  c.aimPitch = 0; c._requestExtras?.(); await new Promise((r) => setTimeout(r, 120));
  return { rt, THREE, c, outro };
}

// o corpo de quem joga, animado e filmado pelas funções do jogo; o mutante de game.js troca o texto delas
function jogador({ THREE, c }) {
  const doJogo = (nome) => { const f = Game.prototype[nome], [, arq, de, para] = MUTANTES[mut] || []; if (arq !== JOGO || !f.toString().includes(de)) return f; return new Function('THREE', `return ({ ${f.toString().replace(de, para)} }).${nome}`)(THREE); };
  const V3 = () => new THREE.Vector3(), g = { playerTP: { group: c.group, ctrl: c, selfMeshes: [] }, camera: new THREE.PerspectiveCamera(70, 1.5, 0.08, 400), camView: 'third', world: { groundHeightAt: () => 0 }, ray: new THREE.Raycaster(), _tpEul: new THREE.Euler(), _tpFwd: V3(), _tpRight: V3(), _tpOrbitYaw: 0, _tpOrbitPitch: 0, _tpShoulderSide: 1, _eyeWorld: new THREE.Vector3(0, 1.62, 0),
    player: { pos: V3(), vel: V3(), yaw: Math.PI, pitch: 0, crouchF: 0, grounded: true, alive: true, scoped: false, def: { id: 'mandrake' } }, _ensurePlayerTP() {}, _updatePlayerTPCamera: doJogo('_updatePlayerTPCamera') }, atualiza = doJogo('_updatePlayerTP');
  g.anda = (n, vel = 0) => { for (let i = 0; i < n; i++) { g.player.vel.set(0, 0, vel); atualiza.call(g, DT, vel, 1.62); c.group.updateMatrixWorld(true); } };
  g.pixels = () => { const r = retrato({ THREE, grupo: c.group, arma: c.ikL.gun, cam: g.camera, W: 768, H: 512 }); return r.visto(ARMA) + r.visto(PENTE_VISTO); };
  return g;
}

const falhas = [], linhas = []; const regra = (pt, ok, txt) => { linhas.push(`${ok ? 'ok' : 'XX'} ${pt} ${txt}`); if (!ok) falhas.push(pt); };
const { THREE, c } = await monta(`?porte=${arg('porte', '1234')}`), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const gun = c.ikL.gun, maoD = c.tpMount.handBone, maoE = c.ikL.end, osso = (n) => { let r; c.model.traverse((o) => { if (o.isBone && o.name === n && !r) r = o; }); return r; };
const anda = (n, vel = 0, alvo = false, cada) => { for (let i = 0; i < n; i++) { c.update(DT, vel > 0.05 ? 1 : 0, alvo, vel, false, 0); c.group.updateMatrixWorld(true); cada?.(i); } };
const cano = () => V(0, 0, 1).transformDirection(gun.matrixWorld), naMao = () => maoD.getWorldQuaternion(Q()).invert().multiply(gun.getWorldQuaternion(Q()));
let malhaArma, corpo; gun.traverse((o) => { if (o.isMesh && !malhaArma) malhaArma = o; }); c.model.traverse((o) => { if (o.isSkinnedMesh && !corpo) corpo = o; });
// amostras da superfície da arma, em cm no espaço dela
c.group.updateMatrixWorld(true); const amostra = [], inv = () => gun.matrixWorld.clone().invert(), cm = (w, m) => w.applyMatrix4(m).multiplyScalar(gun.scale.x * 100);
{ const P = malhaArma.geometry.attributes.position, I = malhaArma.geometry.index, m = inv().multiply(malhaArma.matrixWorld), n = I ? I.count : P.count; for (let i = 0; i < n; i += 3) { const [a, b, d] = [0, 1, 2].map((k) => cm(V().fromBufferAttribute(P, I ? I.getX(i + k) : i + k), m)); const N = Math.min(24, 1 + Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(d)))); for (let u = 0; u <= N; u++) for (let v = 0; v <= N - u; v++) amostra.push(a.clone().multiplyScalar(1 - (u + v) / N).addScaledVector(b, u / N).addScaledVector(d, v / N)); } }
const regiao = (f) => amostra.filter(f), PENTE = regiao((p) => p.y < 3 && p.z > 5 && p.z < 20), GUARDA = regiao((p) => p.y > 4.5 && p.z > 19 && p.z < 31), PUNHO = regiao((p) => p.y < 4.4 && p.z > -10.5 && p.z < -3);
const perto = (p, nuvem) => { let m = Infinity; for (const q of nuvem) { const d = p.distanceToSquared(q); if (d < m) m = d; } return Math.sqrt(m); };
// ponta de cada dedo: o vértice mais longe do punho em cada faixa, na malha aberta
const cmOsso = (b) => 100 * V().setFromMatrixScale(b.matrixWorld).x;
const pontas = (lado, faixas) => { const b = osso(`${lado}Hand`), j = corpo.skeleton.bones.indexOf(b), P = corpo.geometry.attributes.position, J = corpo.geometry.attributes.skinIndex, W = corpo.geometry.attributes.skinWeight, k = cmOsso(b), m = corpo.skeleton.boneInverses[j].clone().multiply(corpo.bindMatrix), melhor = faixas.map(() => [-1, -1]);
  for (let i = 0; i < P.count; i++) { if (J.getX(i) !== j || W.getX(i) < 0.6) continue; const p = V().fromBufferAttribute(P, i).applyMatrix4(m).multiplyScalar(k); faixas.forEach(([a, z], f) => { if (p.x >= a && p.x < z && p.y > melhor[f][1]) melhor[f] = [i, p.y]; }); } return melhor.map(([i]) => i); };
const DEDOS = { Left: pontas('Left', [[-2.4, -0.3], [-0.3, 2.4], [2.6, 4.6], [4.8, 7]]), Right: pontas('Right', [[-2.4, 0], [-4.6, -2.8], [-7, -5]]) };
const dedoAteArma = (lado, nuvem) => { const m = inv(); return DEDOS[lado].map((i) => perto(cm(corpo.getVertexPosition(i, V()).applyMatrix4(corpo.matrixWorld), m), nuvem)); };
const cruza = () => V(0, 1, 0).transformDirection(maoE.matrixWorld).angleTo(cano()) * G;

// rosto do mandrake no osso da cabeça, em cm, com o olhar nivelado (no repouso o +Z do osso aponta 21,4° para baixo)
const cab = osso('Head'), jCab = corpo.skeleton.bones.indexOf(cab), pele = [], mundoV = (i) => corpo.getVertexPosition(i, V()).applyMatrix4(corpo.matrixWorld), nivelCab = Q(), OLHO = V(-3.2, 8, 9);
{ const m = corpo.skeleton.boneInverses[jCab].clone().multiply(corpo.bindMatrix), k = cmOsso(cab), P = corpo.geometry.attributes.position, J = corpo.geometry.attributes.skinIndex, W = corpo.geometry.attributes.skinWeight;
  nivelCab.setFromAxisAngle(V(1, 0, 0), -Math.asin(V(0, 0, 1).transformDirection(m.clone().invert()).y));
  for (let i = 0; i < P.count; i++) { let w = 0; for (const e of ['getX', 'getY', 'getZ', 'getW']) if (J[e](i) === jCab) w += W[e](i); if (w >= 0.5) pele.push([i, V().fromBufferAttribute(P, i).applyMatrix4(m).multiplyScalar(k).applyQuaternion(nivelCab)]); }
  OLHO.applyQuaternion(nivelCab.clone().invert()).divideScalar(k); }
const QUEIXO = pele.filter(([, p]) => p.z > 6 && Math.abs(p.x) < 2).reduce((a, b) => (b[1].y < a[1].y ? b : a))[0];
const erguido = () => Math.asin(V(0, 0, 1).applyQuaternion(nivelCab.clone().invert()).applyQuaternion(cab.getWorldQuaternion(Q())).y) * G;
const topoDaArma = () => { const m = gun.matrixWorld, e = 1 / (gun.scale.x * 100), p = V(); let y = -Infinity; for (let i = 0; i < amostra.length; i += 3) y = Math.max(y, p.copy(amostra[i]).multiplyScalar(e).applyMatrix4(m).y); return y * 100; };
// mira: altura do olho direito sobre a linha alça-massa e folga entre o rosto e a coronha, em cm
const topoEntre = (a, z) => regiao((p) => p.z > a && p.z < z).reduce((x, y) => (y.y > x.y ? y : x)), ALCA = topoEntre(8, 20), MASSA = topoEntre(38, 60), CORONHA = regiao((p) => p.z < -4 && p.z > -30);
const rostoNaMira = () => { const m = inv(), o = cm(cab.localToWorld(OLHO.clone()), m); return [o.y - ALCA.y - (o.z - ALCA.z) * (MASSA.y - ALCA.y) / (MASSA.z - ALCA.z), Math.min(...pele.filter(([, p]) => p.y < 8).map(([i]) => perto(cm(mundoV(i), m), CORONHA)))]; };
// indicador direito: da ponta do dedo ao gatilho
const INDICADOR = pontas('Right', [[0.4, 2.8]])[0], GATILHO = regiao((p) => p.x > 0.5 && p.x < 1.2 && p.y > 1.4 && p.y < 3.6 && p.z > -2.2 && p.z < -0.9);
const dedoNoGatilho = () => perto(cm(mundoV(INDICADOR), inv()), GATILHO);
// mão esquerda no pente: quanto cada dedo dobra entre a primeira falange e a ponta (graus; o polegar, contra o lado da coronha) e a distância da ponta ao pente
const doOsso = (faixas, b = maoE) => { const j = corpo.skeleton.bones.indexOf(b), P = corpo.geometry.attributes.position, J = corpo.geometry.attributes.skinIndex, k = cmOsso(b), m = corpo.skeleton.boneInverses[j].clone().multiply(corpo.bindMatrix), l = faixas.map(() => []); for (let i = 0; i < P.count; i++) { if (J.getX(i) !== j) continue; const p = V().fromBufferAttribute(P, i).applyMatrix4(m).multiplyScalar(k); faixas.forEach(([x0, x1, y0, y1], f) => { if (p.x >= x0 && p.x < x1 && p.y >= y0 && p.y < y1) l[f].push(i); }); } return l; };
const NOS_E = doOsso([[-3.4, -1, 9.6, 11.2], [-0.8, 1.6, 9.9, 11.5], [1.8, 4, 9.5, 11.1], [4.2, 6.2, 8.4, 10]]), MEIOS_E = doOsso([[-3.2, -0.8, 13.4, 15.2], [-0.5, 2, 14.2, 16], [2.2, 4.4, 13.6, 15.2], [4.6, 6.6, 11.8, 13.2], [-9, -4.2, 7, 9]]), PONTAS_E = [...DEDOS.Left, pontas('Left', [[-9, -5]])[0]];
const TRAS = V(0, -0.475, -0.88), centro = (l, m) => l.reduce((a, i) => a.add(cm(mundoV(i), m)), V()).divideScalar(l.length);
const noPente = (m) => PONTAS_E.map((i, k) => { const p = cm(mundoV(i), m), meio = centro(MEIOS_E[k], m), vai = p.clone().sub(meio); return [vai.angleTo(NOS_E[k] ? meio.sub(centro(NOS_E[k], m)) : TRAS) * G, perto(p, PENTE)]; });
// polegar esquerdo: fração da superfície dele dentro da malha da arma (paridade em três direções)
const faces = (malha, m) => { const P = malha.geometry.attributes.position, I = malha.geometry.index, l = []; for (let i = 0; i < I.count; i += 3) l.push([0, 1, 2].map((k) => cm(V().fromBufferAttribute(P, I.getX(i + k)), m))); return l; };
const POLEGAR = (() => { const b = maoE, j = corpo.skeleton.bones.indexOf(b), m = corpo.skeleton.boneInverses[j].clone().multiply(corpo.bindMatrix), k = cmOsso(b), I = corpo.geometry.index, P = corpo.geometry.attributes.position, J = corpo.geometry.attributes.skinIndex, l = [];
  const eh = (i) => { const p = V().fromBufferAttribute(P, i).applyMatrix4(m).multiplyScalar(k); return J.getX(i) === j && p.x < -4 && p.y > 5.5 && p.y < 13; };
  for (let i = 0; i < I.count; i += 3) { const t = [0, 1, 2].map((x) => I.getX(i + x)); if (t.every(eh)) l.push(t); } return l; })();
const RAIOS = [V(0.31, 0.93, 0.17), V(-0.77, 0.21, 0.6), V(0.5, -0.33, 0.8)].map((d) => d.normalize());
const polegarDentro = (tris, m) => { const raio = new THREE.Ray(), x = V(); let n = 0; for (const t of POLEGAR) { const p = V(); for (const i of t) p.add(cm(mundoV(i), m)); raio.origin.copy(p.divideScalar(3)); if (RAIOS.filter((d) => { raio.direction.copy(d); return tris.filter((f) => raio.intersectTriangle(f[0], f[1], f[2], false, x)).length % 2; }).length >= 2) n++; } return n / POLEGAR.length * 100; };

// PT3 parado, na câmera das pranchas
const cam = new THREE.PerspectiveCamera(24, 0.8, 0.1, 50); cam.position.set(-4.6, 1.15, 2.6); cam.lookAt(0, 0.95, 0.12); cam.updateMatrixWorld(true);
const naTela = () => { const a = gun.localToWorld(V()).project(cam), b = gun.localToWorld(V(0, 0, 0.5 / gun.scale.x)).project(cam); return Math.atan2(a.y - b.y, (b.x - a.x) * 0.8) * G; };
anda(150); const parado = naTela(), cruzaParado = cruza(), dedoParado = dedoAteArma('Left', GUARDA), punhoParado = dedoAteArma('Right', PUNHO);
const queixo = erguido(), dedoSolto = dedoNoGatilho(), polegar = [polegarDentro(faces(malhaArma, inv().multiply(malhaArma.matrixWorld)), inv())];
regra('PT14', Math.abs(queixo) <= 10, `parado, o rosto está ${queixo.toFixed(1)}° acima do horizonte (≤10°)`);
regra('PT3', parado >= 19, `parado, o cano desce ${parado.toFixed(1)}° na tela da prancha (prancha 42,8°, corte 19°)`);
// PT1 + PT3 correndo
const naCorrida = [], rel = [], alturas = [], tempos = [], incl = [], dedoSprint = []; anda(90, 5.35); const clipCorrida = c.cur;
anda(80, 5.35, false, () => { naCorrida.push(-naTela()); rel.push(naMao()); incl.push(Math.asin(cano().y) * G); alturas.push(Math.min(osso('LeftToeBase').getWorldPosition(V()).y, osso('RightToeBase').getWorldPosition(V()).y) * 100); tempos.push(c.cur.time / c.cur.getClip().duration); });
const chao = Math.min(...alturas), voo = alturas.map((y) => y > chao + 5); let voos = 0; for (let i = 1; i < voo.length; i++) if (voo[i] && !voo[i - 1]) voos++;
const ciclo = clipCorrida.getClip().duration / clipCorrida.timeScale * 1000, porCiclo = voos / (80 * DT * 1000 / ciclo);
regra('PT3', ciclo >= 518, `correndo a 5,35 m/s, ciclo de ${ciclo.toFixed(0)} ms (prancha 667, corte 518) com ${porCiclo.toFixed(1)} voos; cano de ${Math.min(...incl).toFixed(0)}° a ${Math.max(...incl).toFixed(0)}°`);
{ const m = naCorrida.reduce((a, b) => a + b) / naCorrida.length, faixa = Math.max(...naCorrida) - Math.min(...naCorrida);
  regra('PT10', m >= 15 && faixa <= 4.1, `correndo, o cano sobe ${m.toFixed(1)}° na tela da prancha (prancha 24,9°, corte 15°) e balança ${faixa.toFixed(1)}° no ciclo (prancha 1,1°, corte 4,1°)`); }
const cruzaSprint = cruza(); dedoSprint.push(...dedoAteArma('Left', GUARDA));
// PT2: tiro no meio da corrida, contra a direção em que o cano assenta mirando; o coice é o mesmo do jogo de hoje. Entre um tiro e outro a corrida volta, 1,5 s depois
const tiroCorrendo = (m) => { const passo = (n, a, f) => { for (let i = 0; i < n; i++) { m.c.update(DT, 1, a, 5.35, false, 0); m.c.group.updateMatrixWorld(true); f?.(); } }, dir = () => new m.THREE.Vector3(0, 0, 1).transformDirection(m.c.ikL.gun.matrixWorld), alvo = new m.THREE.Vector3();
  passo(120, true); passo(40, true, () => alvo.add(dir())); alvo.normalize(); const e = [];
  for (const n of [160, 166, 172, 178, 184, 190]) { passo(n, false); const l = [dir().angleTo(alvo) * G]; m.c.shoot(); passo(24, false, () => l.push(dir().angleTo(alvo) * G)); e.push(l); } return e[0].map((_, i) => Math.max(...e.map((l) => l[i]))); };
const curva = (l) => l.slice(0, 7).map((x, i) => `${(i * 1000 / 60).toFixed(0)}ms ${x.toFixed(1)}°`).join(' ');
const pior = tiroCorrendo({ THREE, c }), coice = tiroCorrendo(await monta('?porte=0'));
// PT11 e PT12: parado, andando e correndo com alvo, e no tiro parado
{ const l = [], g = []; anda(60); anda(90, 0, true); l.push(rostoNaMira()); g.push(dedoNoGatilho()); c.shoot(); anda(3, 0, true); l.push(rostoNaMira()); g.push(dedoNoGatilho()); anda(60, 0, true);
  for (const v of [2.4, 5.35]) { anda(90, v, true); l.push(rostoNaMira()); }
  const olho = l.map(([y]) => y), folga = l.map(([, f]) => f);
  regra('PT11', Math.max(...olho.map(Math.abs)) <= 9 && Math.max(...folga) <= 3, `mirando, o olho fica ${olho.map((x) => x.toFixed(1)).join('/')} cm acima da linha da mira (parado/tiro/andando/correndo; prancha 2,4, corte 9) e o rosto a ${folga.map((x) => x.toFixed(1)).join('/')} cm da coronha (≤3)`);
  regra('PT12', Math.max(...g) <= 1 && dedoSolto >= 2, `indicador a ${g.map((x) => x.toFixed(1)).join('/')} cm do gatilho mirando e atirando (≤1) e a ${dedoSolto.toFixed(1)} cm parado (≥2)`); }
anda(90, 5.35, true); const cruzaMira = cruza(), dedoMira = dedoAteArma('Left', GUARDA);
regra('PT2', pior.slice(3).every((x, i) => x <= coice[i + 3] + 1), `tiro no meio da corrida, erro do cano: ${curva(pior)}; hoje, só coice: ${curva(coice)} (≤ hoje + 1° de 50 a 400 ms, para toques seguidos não balançarem a arma; em 400 ms ${pior[24].toFixed(1)}°)`);
// PT1 e PT5 na recarga
anda(120); c.reload(2.5); const pegada = [], palma = [], relR = [], livreR = [], solto = [], somePente = []; const D = 2.5 / 3.3; let t = 0;
const pente = c.porte?.pente?.pente, inteira = malhaArma.geometry, naArma0 = inv().multiply(malhaArma.matrixWorld), usa = (g) => { const s = new Set(); for (let i = 0; i < g.index.count; i++) s.add(g.index.getX(i)); return [...s].map((i) => cm(V().fromBufferAttribute(g.attributes.position, i), naArma0)); };
const nuvemPente = pente ? usa(pente.geometry) : [], meioPente = nuvemPente.reduce((a, p) => a.add(p), V()).divideScalar(nuvemPente.length || 1);
const noMundo = (malha) => V().copy(meioPente).divideScalar(gun.scale.x * 100).applyMatrix4(naArma0.clone().invert()).applyMatrix4(malha.matrixWorld);
anda(Math.round(2.5 * 60) - 1, 0, false, () => { t += DT; const m = inv(), p = cm(maoE.localToWorld(V().copy(c.ikL.endOffset)), m); palma.push([t / D, perto(p, PENTE), perto(p, GUARDA)]); if (t > 0.3 && t < 2.2) relR.push(naMao());
  if (t / D > 0.5 && t / D < 3) livreR.push([mundoV(QUEIXO).y * 100 - topoDaArma(), naTela()]);
  const fora = !!pente && malhaArma.geometry !== inteira, naMaoAgora = fora && pente.visible, daMao = pente && maoE.localToWorld(V().copy(c.ikL.endOffset)).applyMatrix4(pente.matrixWorld.clone().invert());
  solto.push([t / D, fora, cm(noMundo(naMaoAgora ? pente : malhaArma), m), naMaoAgora && !(t / D > 1.9 && t / D < 2.25) ? perto(cm(daMao, naArma0), nuvemPente) : 0, naMaoAgora]); if (fora) somePente.push(usa(malhaArma.geometry).filter((q) => q.y < 0 && q.z > 6 && q.z < 19).length);
  if (Math.abs(t / D - 1.2) < DT / D / 2) { polegar.push(polegarDentro(faces(malhaArma, naArma0), m)); pegada.push(...noPente(m)); } });
const em = (r) => palma.reduce((a, b) => (Math.abs(b[0] - r) < Math.abs(a[0] - r) ? b : a));
const solta = (l) => Math.max(...l.map((q) => q.angleTo(l[0]) * G)), sl = [solta(rel), solta(relR)];
regra('PT1', Math.max(...sl) <= 3, `a arma gira dentro da mão: correndo ${sl[0].toFixed(1)}°, recarregando ${sl[1].toFixed(1)}° (≤3°)`);
// contato com o pente: começa e acaba nas batidas da tira (mão fecha 1000, sai 1292, já caiu em 1458; encaixa 2750, sai antes de 3292)
const janela = (de, ate) => { const l = palma.filter(([r, d]) => r >= de && r <= ate && d <= 4).map(([r]) => r); return l.length ? [Math.min(...l), Math.max(...l)] : [NaN, NaN]; };
const [a0, a1] = janela(0, 2), [b0, b1] = janela(2, 3.3), volta = em(3.292)[2], livre = Math.max(...palma.filter(([r]) => r > 1.7 && r < 2.2).map((p) => p[1]));
const jogo = (r) => `${(r * 1000).toFixed(0)} (jogo ${(r * D * 1000).toFixed(0)})`;
regra('PT5', a0 <= 1.02 && a1 >= 1.27 && a1 <= 1.6 && b0 >= 2.45 && b0 <= 2.77 && b1 >= 2.73 && b1 < 3.29 && volta <= 4 && livre >= 12, `mão no pente (≤4 cm) de ${jogo(a0)} a ${jogo(a1)} ms e de ${jogo(b0)} a ${jogo(b1)} ms; pede 1000→1292 e 2750; em 3292 está a ${volta.toFixed(1)} cm do guarda-mão; no meio se afasta ${livre.toFixed(0)} cm; nos instantes 1000/1292/2750: ${[1, 1.292, 2.75].map((r) => em(r)[1].toFixed(1)).join('/')} cm`);
{ const [q, a] = [0, 1].map((k) => Math.min(...livreR.map((l) => l[k])));
  regra('PT8', q >= 0 && a >= 11.5, `na recarga a arma fica no mínimo ${q.toFixed(1)} cm abaixo do queixo (prancha 25 px, corte 0) e o cano desce no mínimo ${a.toFixed(1)}° (prancha 23,1°, corte 11,5°)`); }
{ const f = solto.filter(([, x]) => x), de = f[0]?.[0], ate = f.at(-1)?.[0], trocas = solto.slice(1).map((x, i) => [solto[i], x]).filter(([a, b]) => a[1] !== b[1]).map(([a, b]) => a[2].distanceTo(b[2])), longe = Math.max(0, ...f.filter((x) => x[4]).map((x) => x[2].distanceTo(meioPente))), mao = Math.max(...f.map((x) => x[3]));
  regra('PT9', f.length > 0 && Math.abs(de - 1.292) <= 0.05 && Math.abs(ate - 2.75) <= 0.05 && trocas.length === 2 && Math.max(...trocas) <= 1 && longe >= 12 && mao <= 4 && Math.max(...somePente) === 0,
    f.length ? `arma sem pente de ${jogo(de)} a ${jogo(ate)} ms, a ${mao.toFixed(1)} cm da palma quando há um nela (≤4), afasta ${longe.toFixed(0)} cm da arma, que fica sem pente; nas trocas pula ${trocas.map((x) => x.toFixed(1)).join(' e ')} cm (≤1)` : 'o pente não sai da arma'); }
regra('PT13', polegar.length === 2 && Math.max(...polegar) <= 2, `polegar esquerdo dentro da arma: ${polegar.map((x) => x.toFixed(0)).join('% no guarda-mão, ')}% no pente (≤2%)`);
// PT23: tronco, cano e coronha mirando, parado e andando
{ const l = []; for (const v of [0, 2.4]) { anda(120, v, true); const tomba = [], sobe = [], dentro = []; anda(40, v, true, () => { const e = osso('neck').getWorldPosition(V()).sub(osso('Spine02').getWorldPosition(V())); tomba.push(Math.atan2(e.x, e.y) * G); sobe.push(Math.asin(cano().y) * G); dentro.push(0.8 - cm(osso('RightArm').getWorldPosition(V()), inv()).x); }); l.push([tomba, sobe, dentro].map((x) => x.reduce((a, b) => a + b) / x.length)); }
  regra('PT23', l.every(([t, s, d]) => Math.abs(t) <= 6 && Math.abs(s) <= 3.5 && d >= 0), `mirando parado/andando, o tronco tomba ${l.map(([t]) => Math.abs(t).toFixed(1)).join('/')}° de lado (≤6), o cano sobe ${l.map(([, s]) => s.toFixed(1)).join('/')}° (≤3,5) e a coronha fica ${l.map(([, , d]) => d.toFixed(1)).join('/')} cm para dentro da junta do ombro (≥0)`); }
// PT24: a arma na tela de quem joga, hoje e agora, e o braço dos outros sem os giros
{ const mede = (m) => { const g = jogador(m), l = [], media = (n, f) => { let s = 0; for (let i = 0; i < n; i++) { f(i); s += g.pixels() / n; } l.push(s); };
    g.anda(150); media(1, () => {}); for (const v of [1.3, 5.35]) { g.anda(90, v); media(8, () => g.anda(5, v)); } g.anda(150); for (let i = 0; i < 4; i++) { m.c.shoot(); g.anda(6); } media(1, () => {});
    g.player.scoped = true; m.c.shoot(); g.anda(30); media(1, () => {}); g.player.scoped = false; g.anda(150); m.c.reload(2.5); g.anda(18); media(8, () => g.anda(15)); g.anda(90); return l; };
  // deriva: 20 s em cada situação, as trocas entre elas e 20 s caído; quanto o braço, já restaurado, difere do que o mixer calculou no quadro
  const deriva = (m) => { if (!m.c.porte) return Infinity; const g = jogador(m), k = m.c, mx = k.mixer, roda = mx.update, l = { n: 0, tiro: 0 }, ossos = ['RightArm', 'RightForeArm'].map((n) => k.porte._camada.ossos.find((o) => o.bone.name === n).bone);
    mx.update = function (d) { roda.call(mx, d); for (const o of ossos) { const b = mx._bindings.find((x) => x.binding.node === o && x.binding.parsedPath.propertyName === 'quaternion'), q = o.quaternion.toArray(), i = mx._accuIndex * 4 + 4, longe = (s) => Math.hypot(...q.map((x, j) => x - s * b.buffer[i + j])); l.n = Math.max(l.n, 4 * Math.asin(Math.min(1, Math.min(longe(1), longe(-1)) / 2)) * G); } return mx; };
    const atira = () => { if (l.tiro++ % 6 === 0) k.shoot(); }, S = [[0], [1.3], [5.35], [0, atira], [0, () => { g.player.scoped = true; atira(); }], [0, () => { if (!(k._reloadDur > 0)) k.reload(2.5); }]], faz = ([v, f], n) => { g.player.scoped = false; for (let i = 0; i < n; i++) { f?.(); g.anda(1, v); } };
    for (const s of S) faz(s, 1200); for (const s of S) for (const t of S) if (s !== t) { faz(s, 30); faz(t, 9); } faz(S[0], 150); k.die(); faz(S[0], 1200); return l.n; };
  const RA = osso('RightArm'), doClipe = c.actions.idle_baixo?.getClip().tracks.find((x) => x.name === 'RightArm.quaternion'); anda(200); const abre = doClipe ? RA.quaternion.angleTo(Q().fromArray(doClipe.values)) * G : 0;
  const hoje = mede(await monta('?porte=0')), agora = mede(await monta(`?porte=${arg('porte', '1234')}`)), saiu = deriva(await monta(`?porte=${arg('porte', '1234')}`));
  regra('PT24', agora.every((x, i) => x >= hoje[i]) && abre <= 1 && saiu <= 0.01, `na câmera de quem joga, a arma aparece em ${agora.map((x) => x.toFixed(0)).join('/')} px (parado/andando/correndo/atirando/mira aberta/recarga; hoje ${hoje.map((x) => x.toFixed(0)).join('/')}); no corpo dos outros o braço fica a ${abre.toFixed(1)}° do clipe (≤1); o giro não soma de um quadro para o outro: ${saiu.toFixed(3)}° (≤0,01)`); }
// PT21: a pegada no pente e o tempo de mão solta
{ const dobra = pegada.slice(0, 4).map(([a]) => a), longe = pegada.map(([, d]) => d), [vira] = pegada[4], toa = [(q) => q < 1.2, (q) => q > 2.8].map((f) => palma.filter(([q, a, b]) => f(q) && Math.min(a, b) > 4).length * DT * 1000);
  regra('PT21', Math.min(...dobra) >= 65 && Math.max(...longe) <= 1 && vira <= 84 && Math.max(...toa) <= 75, `no pente, os dedos dobram ${dobra.map((x) => x.toFixed(0)).join('/')}° (tira 90°, corte 65°), pontas a ${longe.map((x) => x.toFixed(1)).join('/')} cm dele (≤1) e o polegar a ${vira.toFixed(0)}° da coronha (≤84°); a mão fica ${toa.map((x) => x.toFixed(0)).join(' e ')} ms sem tocar em nada na ida e na volta (≤75)`); }
// PT22: a mão direita vista de lado, parado
{ anda(200); const m = inv(), pele = doOsso([[-9, 3, 1, 20]], maoD)[0].map((i) => cm(mundoV(i), m)).filter((p) => p.z > -11 && p.z < -3), livre = Math.min(...pele.map((p) => p.y)) - Math.min(...PUNHO.map((p) => p.y));
  const falange = doOsso([[-2.1, 0.2, 6.6, 8.6], [-2.2, 0.1, 11.6, 13.4], [-4.4, -2.3, 6.2, 8.2], [-4.8, -2.5, 10.4, 12]], maoD).map((l) => centro(l, m)), frente = [0, 2].map((k) => falange[k + 1].z - falange[k].z);
  regra('PT22', livre >= 1.2 && Math.min(...frente) >= 3.4, `sobram ${livre.toFixed(1)} cm do punho embaixo da mão direita (≥1.2) e as primeiras falanges avançam ${frente.map((x) => x.toFixed(1)).join('/')} cm para a frente (≥3.4)`); }
// PT4
const maxDedo = [dedoParado, dedoSprint, dedoMira].map((l) => Math.max(...l)), cz = [cruzaParado, cruzaSprint, cruzaMira];
regra('PT4', Math.max(...maxDedo) <= 3 && Math.max(...punhoParado) <= 3 && Math.min(...cz) >= 60, `mão fechada: ponta de dedo mais longe da arma, esquerda ${maxDedo.map((x) => x.toFixed(1)).join('/')} cm (parado/sprint/mira), direita ${Math.max(...punhoParado).toFixed(1)} cm (≤3); dedos cruzam o cano a ${cz.map((x) => x.toFixed(0)).join('/')}° (≥60)`);
if (process.argv.includes('--tabela')) for (const ms of [1, 33, 50, 80, 120]) linhas.push(`   entrada ${String(ms).padStart(3)} ms: ${curva(tiroCorrendo(await monta(`?porte=1234&mirams=${ms}`)))}`);
// PT7: o parado é um quadro congelado e o mixer não reescreve trilha que não muda: o que o jogo soma por cima não pode acumular
{ const pose = () => { const l = []; c.model.traverse((o) => { if (o.isBone) l.push([o.name, o.quaternion.clone()]); }); return l; }, girar = (g) => { c.group.rotation.y += g / G; }, lado = () => Math.atan2(cano().x, cano().z) * G;
  c.group.rotation.y = 0; anda(60, 5.35); anda(260); const antes = pose(), ladoAntes = lado(), fase = c.cur.time; for (const g of [40, -60, 90, -70]) { girar(g); anda(25); } c.flinch({ x: 1, z: 0 }); c.aimPitch = 0.3; anda(60); c.aimPitch = 0; c.group.rotation.y = 0; anda(240);
  for (let i = 0; i < 400 && Math.abs(c.cur.time - fase) > 0.009; i++) anda(1);   // mesma fase da respiração
  let pior = ['', 0]; pose().forEach(([n, q], i) => { const d = q.angleTo(antes[i][1]) * G; if (d > pior[1]) pior = [n, d]; });
  regra('PT7', pior[1] <= 3 && Math.abs(lado() - ladoAntes) <= 3, `depois de girar, mirar para cima e ser atingido, o parado volta: osso mais longe ${pior[0]} ${pior[1].toFixed(1)}°, cano ${Math.abs(lado() - ladoAntes).toFixed(1)}° (≤3°, o de PT1)`); }
// PT16: o quadril em dois ciclos de corrida
const DOIS_CICLOS = Math.round(ciclo * 0.12), lugar = (o) => osso(o).getWorldPosition(V()), varre = (v) => Math.max(...v) - Math.min(...v);
{ anda(150, 5.35); const alt = []; anda(DOIS_CICLOS, 5.35, false, () => alt.push(lugar('Hips').y * 100)); const passo = Math.max(...alt.slice(1).map((y, i) => Math.abs(y - alt[i])));
  regra('PT16', passo <= 2.1 && varre(alt) <= 7.3, `correndo, o quadril muda no máximo ${passo.toFixed(1)} cm de um quadro para o outro (tira 0,4, corte 2,1) e sobe e desce ${varre(alt).toFixed(1)} cm (tira 2,4, corte 7,3)`); }
// PT38
{ const vistos = new Set(), fila = ['main.js'], troca = MUTANTES[mut];
  while (fila.length) { const f = fila.pop(); if (vistos.has(f) || !fs.existsSync(`public/js/${f}`)) continue; vistos.add(f); let s = fs.readFileSync(`public/js/${f}`, 'utf8'); if (troca?.[1] === `js/${f}`) s = s.replace(troca[2], troca[3]); for (const [, x] of s.matchAll(/(?:^|\n)\s*(?:import|export)\s(?:[^;'"]*?from\s+)?['"]\.\/([^'"]+)['"]/g)) fila.push(x); }
  const pede = async (id) => { const m = await monta('?porte=1234', id, 'deagle'), leva = GLTFLoader.prototype.load, urls = []; GLTFLoader.prototype.load = function (url, ...r) { urls.push(url); return leva.call(this, url, ...r); };
    await m.rt.G.preloadCharacterAssets([id], { weapons: [] }).catch(() => {}); GLTFLoader.prototype.load = leva; return urls.some((u) => /porte[\w-]*\.glb/.test(u)); }, outro = await pede('padati'), dele = await pede('mandrake');
  regra('PT38', vistos.size > 100 && vistos.has('porte3p.js') && !vistos.has('porte-passada.js') && !outro && dele, `dos ${vistos.size} módulos que o boot baixa, porte-passada.js ${vistos.has('porte-passada.js') ? 'está dentro' : 'está fora'}; os clipes descem com o mandrake: ${dele ? 'sim' : 'não'}, com o padati: ${outro ? 'sim' : 'não'}`); }
// PT17: a linha dos ombros e o atraso da arma, pela fase da onda de um ciclo por passada
{ const l = []; anda(150, 5.35); anda(DOIS_CICLOS, 5.35, false, () => { const o = lugar('LeftArm').sub(lugar('RightArm')), g = cano(); l.push([c.cur.time / c.cur.getClip().duration, Math.atan2(-o.z, o.x) * G, Math.atan2(g.x, g.z) * G]); });
  const fase = (k) => { let a = 0, b = 0; for (const x of l) { a += x[k] * Math.cos(2 * Math.PI * x[0]); b += x[k] * Math.sin(2 * Math.PI * x[0]); } return Math.atan2(b, a) / 2 / Math.PI; }, atraso = (fase(2) - fase(1) + 1) % 1 * ciclo, om = varre(l.map((x) => x[1]));
  regra('PT17', om >= 31 && atraso >= 33 && atraso <= ciclo / 4, `correndo, os ombros varrem ${om.toFixed(0)}° por ciclo (clipe cru 57°, corte 31°) e a arma vem ${atraso.toFixed(0)} ms depois (33 a ${(ciclo / 4).toFixed(0)})`); }
// PT30: o cotovelo direito na corrida: o anel da malha não afina e a junta não entra no tronco
{ const F = osso('RightForeArm'), jF = corpo.skeleton.bones.indexOf(F), jA = corpo.skeleton.bones.indexOf(osso('RightArm')), m = corpo.skeleton.boneInverses[jF].clone().multiply(corpo.bindMatrix), k = cmOsso(F), P = corpo.geometry.attributes.position, J = corpo.geometry.attributes.skinIndex, W = corpo.geometry.attributes.skinWeight, anel = [];
  for (let i = 0; i < P.count; i++) { let w = 0; for (const e of ['getX', 'getY', 'getZ', 'getW']) if ([jF, jA].includes(J[e](i))) w += W[e](i); if (w >= 0.8 && Math.abs(V().fromBufferAttribute(P, i).applyMatrix4(m).y * k) < 2.2) anel.push(i); }
  const raio = () => { const a = lugar('RightArm'), e = lugar('RightForeArm'), h = lugar('RightHand'), ex = e.clone().sub(a).normalize().add(h.sub(e).normalize()).normalize(), pts = anel.map(mundoV), c0 = pts.reduce((s, p) => s.add(p), V()).divideScalar(pts.length); return pts.reduce((s, p) => { p.sub(c0); return s + p.addScaledVector(ex, -p.dot(ex)).length() * 100 / pts.length; }, 0); };
  const fora = () => { const o = lugar('RightArm'), lado = o.clone().sub(lugar('LeftArm')).setY(0).normalize(); return lugar('RightForeArm').sub(o).dot(lado) * 100; };
  const r = [], f = []; anda(150, 5.35); anda(DOIS_CICLOS, 5.35, false, () => { r.push(raio()); f.push(fora()); });
  regra('PT30', Math.min(...r) >= 2.9 && Math.min(...f) >= -3.8, `correndo, o anel do cotovelo direito tem ${Math.min(...r).toFixed(1)} a ${Math.max(...r).toFixed(1)} cm de raio (corte 2,9) e a junta fica ${Math.min(...f).toFixed(1)} a ${Math.max(...f).toFixed(1)} cm para fora do ombro (E3 3,0, E4 -10,5, corte -3,8)`); }
// PT15: olho e rosto no quinto quadro depois do clique, vindo de cada velocidade
{ const l = []; for (const v of [2.4, 3.6, 5.35]) { anda(150, v); c.shoot(); anda(5, v); l.push(rostoNaMira()); anda(90, v); }
  regra('PT15', l.every(([y, f]) => Math.abs(y) <= 9 && f <= 3), `83 ms depois do tiro andando/trotando/correndo, o olho está ${l.map(([y]) => y.toFixed(1)).join('/')} cm acima da mira (≤9) e o rosto a ${l.map(([, f]) => f.toFixed(1)).join('/')} cm da coronha (≤3)`); }
// PT40: agachado, com e sem alvo
{ const SOLEIRA = Math.min(...amostra.map((p) => p.z)), l = []; anda(120); c.setCrouch(true); for (const [v, alvo] of [[0, true], [0, false], [1.2, true]]) { anda(90, v, alvo); for (let i = 0; i < 6; i++) { anda(9, v, alvo); l.push([...rostoNaMira(), SOLEIRA - cm(osso('RightArm').getWorldPosition(V()), inv()).z, Math.abs(Math.asin(cano().y) * G), Math.max(...dedoAteArma('Left', GUARDA), ...dedoAteArma('Right', PUNHO))]); } } c.setCrouch(false); anda(120);
  const [y, f, z, s, d] = [0, 1, 2, 3, 4].map((k) => l.map((x) => x[k])), m = Math.max(...y.map(Math.abs)); regra('PT40', m <= 9 && Math.max(...f) <= 3 && Math.min(...z) >= 0 && Math.max(...z) <= 6.8 && Math.max(...s) <= 3.5 && Math.max(...d) <= 3, `agachado, o olho fica a até ${m.toFixed(1)} cm da linha da mira (≤9), o rosto a ${Math.max(...f).toFixed(1)} da coronha (≤3), ela de ${Math.min(...z).toFixed(1)} a ${Math.max(...z).toFixed(1)} à frente do ombro (0 a 6,8), o cano a ${Math.max(...s).toFixed(1)}° do reto (≤3,5) e os dedos a ${Math.max(...d).toFixed(1)} cm da arma (≤3)`); }
// PT28: a coronha contra a junta do ombro, no eixo do cano, mirando e atirando em movimento
{ const SOLEIRA = Math.min(...amostra.map((p) => p.z)), frente = () => SOLEIRA - cm(osso('RightArm').getWorldPosition(V()), inv()).z, l = [];
  for (const v of [0, 1.3, 2.4, 5.35]) { anda(150, v, true); let n = 0, s = 0; anda(40, v, true, () => { s += frente(); n++; }); l.push(s / n); }
  for (const v of [1.3, 5.35]) { anda(150, v); c.shoot(); anda(8, v); const p = []; anda(40, v, false, () => p.push(frente())); l.push(Math.max(...p)); }
  regra('PT28', l.every((x) => x >= 0 && x <= 6.8), `a coronha fica ${l.map((x) => x.toFixed(1)).join('/')} cm à frente da junta do ombro (mirando parado/andando/trotando/correndo e atirando andando/correndo; prancha 4,1, corte 0 a 6,8)`); }
// ferramentas das cláusulas da recarga: `f` nos instantes pedidos da recarga (relógio da referência) e o retrato por uma câmera
const recarregaEm = (instantes, f, cada) => { c.group.position.set(0, 0, 0); c.group.rotation.y = 0; anda(200); f(0); c.reload(2.5); let t = 0; const faltam = [...instantes]; anda(149, 0, false, () => { t += DT; cada?.(t / D); if (faltam.length && t / D >= faltam[0] - DT / D / 2) f(faltam.shift()); }); anda(200); };
const LADO = 400, ALTO = 62, longe10 = (x, z) => { const k = new THREE.PerspectiveCamera(2 * Math.atan(LADO / ALTO / 20) * G, 1, 0.1, 50); k.position.set(x, 1.2, z); k.lookAt(0, 1.2, 0); return k; }, DE_FRENTE = longe10(0, 10), DE_LADO = longe10(-10, 0);
const ve = (cam, W = LADO, H = LADO) => retrato({ THREE, grupo: c.group, arma: gun, cam, W, H }), sil = (k) => recorte(ve(k), LADO, ALTO);
// PT18: rosto, altura da cabeça e giro do tronco
{ const l = []; let zero; recarregaEm([1, 1.292, 2, 2.75], (r) => { const x = { rosto: erguido(), alto: lugar('Head').y * 100, tronco: osso('Spine').getWorldQuaternion(Q()) }; if (!r) zero = x; else l.push([zero.rosto - x.rosto, zero.alto - x.alto, x.tronco]); });
  const gira = l[0][2].angleTo(l[2][2]) * G, [r, a] = [0, 1].map((k) => Math.min(...l.map((x) => x[k])));
  regra('PT18', r >= 14 && a >= 1.3 && gira >= 10, `recarregando, o rosto baixa ao menos ${r.toFixed(0)}° (tira 19°, corte 14°), a cabeça desce ${a.toFixed(1)} cm (tira 2,4, corte 1,3) e o tronco gira ${gira.toFixed(0)}° entre o pente e o bolso (≥10°)`); }
// PT19: recorte de frente e de lado a 10 m
{ const zero = [], f = [], l = []; anda(200); for (let i = 0; i < 12; i++) { anda(Math.round((c.actions.idle_baixo?.getClip().duration || 1) / DT / 12)); zero.push([sil(DE_FRENTE), sil(DE_LADO)]); }   // média de um ciclo da respiração
  const muda = (k, x) => zero.reduce((soma, z) => soma + difere(z[k], x), 0) / zero.length; recarregaEm([1.292, 2, 2.75], (r) => { if (r) { f.push(muda(0, sil(DE_FRENTE))); l.push(muda(1, sil(DE_LADO))); } });
  regra('PT19', Math.min(...f) >= 30 && Math.min(...l) >= 25, `a 10 m, de parado para recarregando o recorte muda de frente ${f.map((x) => x.toFixed(0)).join('/')}% (≥30) e de lado ${l.map((x) => x.toFixed(0)).join('/')}% (≥25)`); }
// PT20: o velho cai e fica no chão, a mão vai vazia ao bolso, o novo sai de trás do colete
{ const caido = c.porte?.pente?.caido, meio = (m) => m.localToWorld(V().copy(meioPente).divideScalar(gun.scale.x * 100).applyMatrix4(malhaArma.matrix.clone().invert())).multiplyScalar(100), alturas = [], abre = [], chaoP = []; let vazias = 0, nasce = null;
  recarregaEm([], () => {}, (r) => { c.group.position.z = Math.max(0, r - 1.3); c.group.updateMatrixWorld(true); const naMao = !!pente?.visible;
    if (r > 1.45 && r < 1.9 && !naMao) vazias++; if (Math.abs(r - 1.458) < 0.02) abre.push(corpo.morphTargetInfluences?.[corpo.morphTargetDictionary?.mao_Left] ?? 1);
    if (caido?.visible) { const q = meio(caido); alturas.push([r, q.y]); if (r > 2.2) chaoP.push(q); }
    if (naMao && r > 1.5 && !nasce) { const p = c.group.position; if (caido) caido.visible = false; nasce = [[0, 10], [10, 0], [7, 7]].map(([x, z]) => { const k = longe10(x, z); k.position.z += p.z; const v = ve(k); return v.total[PENTE_VISTO] ? v.visto(PENTE_VISTO) / v.total[PENTE_VISTO] * 100 : 0; }); if (caido) caido.visible = true; } });
  c.group.position.set(0, 0, 0); const y0 = alturas[0]?.[1], y1458 = alturas.find(([r]) => r >= 1.44)?.[1], pousa = alturas.find(([, y]) => y <= 4)?.[0], anda1 = chaoP.length ? Math.max(...chaoP.map((q) => q.distanceTo(chaoP[0]))) : NaN;
  regra('PT20', vazias >= 15 && abre[0] <= 0.5 && y0 - y1458 >= 5 && pousa <= 2.125 && anda1 <= 2 && !!nasce && Math.max(...nasce) <= 25,
    alturas.length ? `o pente velho sai da mão a ${y0.toFixed(0)} cm do chão, em 1458 ms já caiu ${(y0 - y1458).toFixed(0)} cm (≥5) com a mão ${((1 - abre[0]) * 100).toFixed(0)}% aberta, pousa em ${jogo(pousa)} ms (≤2125) e anda ${anda1.toFixed(1)} cm com o corpo andando (≤2); o novo aparece ${nasce?.map((x) => x.toFixed(0)).join('/')}% à vista de frente, da esquerda e de três quartos (≤25)` : 'o pente velho não cai'); }
// PT29: o tronco reto, o pescoço inteiro e o pulso esquerdo na recarga
{ const eixo = () => osso('neck').getWorldPosition(V()).sub(osso('Hips').getWorldPosition(V())), topo = () => pele.reduce((m, [i]) => Math.max(m, mundoV(i).y), -9) * 100, pesc = () => (osso('Head').getWorldPosition(V()).y - (osso('LeftArm').getWorldPosition(V()).y + osso('RightArm').getWorldPosition(V()).y) / 2) * 100;
  const dobraE = () => osso('LeftHand').getWorldPosition(V()).sub(osso('LeftForeArm').getWorldPosition(V())).angleTo(V(0, 1, 0).transformDirection(maoE.matrixWorld)) * G, l = [], p = []; let zero;
  anda(200); const N = Math.round((c.actions.idle_baixo?.getClip().duration || 1) / DT), soma = [V(), 0, 0]; anda(N, 0, false, () => { soma[0].add(eixo()); soma[1] += pesc() / N; soma[2] += topo() / N; }); zero = soma;   // o parado respira: o zero é a média de um ciclo
  recarregaEm([0.7, 1, 1.292, 1.6, 2, 2.4, 2.75], (r) => { if (r) l.push([eixo().angleTo(zero[0]) * G, zero[1] - pesc(), zero[2] - topo()]); if (r === 1 || r === 1.292 || r === 2.75) p.push(dobraE()); });
  const [t, n, b] = [0, 1, 2].map((k) => Math.max(...l.map((x) => x[k])));
  regra('PT29', t <= 7.3 && n <= 2.5 && b <= 5.1 && Math.max(...p) <= 36, `recarregando, o tronco sai no máximo ${t.toFixed(1)}° do parado (tira 0, corte 7,3), o pescoço encurta ${n.toFixed(1)} cm (tira 1,0, corte 2,5), o topo do boné desce ${b.toFixed(1)} cm (tira 2,7, corte 5,1) e o pulso esquerdo dobra ${p.map((x) => x.toFixed(0)).join('/')}° no pente (prancha 18°, corte 36°)`); }
// PT31: em 1458 ms o velho está na mão fechada ou já longe dela
{ const alvo = c.porte?.pente, l = []; recarregaEm([1.458], (r) => { if (!r) return; const q = maoE.localToWorld(V().copy(c.ikL.endOffset)), solto = alvo?.caido?.visible ? alvo.caido : null, meio = solto ? alvo.meio.clone().applyMatrix4(solto.matrixWorld) : noMundo(pente || malhaArma); l.push(solto ? 'solto' : 'na mão', meio.distanceTo(q) * 100); });
  regra('PT31', l[0] === 'solto' ? l[1] >= 31 : l[1] <= 9.8, `em 1458 ms o pente velho está ${l[0]}, a ${l[1]?.toFixed(0)} cm da palma (tira: solto, a 54 cm; corte 31; ou na mão, com a palma a no máximo meio pente do meio dele, 9,8)`); }
// PT32 a PT35: a recarga parada pela câmera do juiz
{ const W = 640, H = 800, olha = (p, z) => { const k = new THREE.PerspectiveCamera(24, W / H, 0.02, 50); k.position.set(...p); k.lookAt(0, 0.95, z); k.updateMatrixWorld(true); return k; }, TQ = olha([-4.6, 1.15, 2.6], 0.12), PERFIL = olha([-5.28, 1.15, 0], 0), CM_PX = 200 * Math.tan(12 / G) * 5.28 / H;
  const px = (v, k) => { const s = v.clone().project(k); return [(s.x + 1) / 2 * W, (1 - s.y) / 2 * H]; }, z = amostra.map((p) => p.z), ponta = (alvo) => { const y = amostra.filter((p) => Math.abs(p.z - alvo) < 0.6).map((p) => p.y); return V(0, (Math.min(...y) + Math.max(...y)) / 2, alvo); }, SOLEIRA = ponta(Math.min(...z)), BOCA = ponta(Math.max(...z)), noMundoDaArma = (p) => gun.localToWorld(p.clone().divideScalar(100 * gun.scale.x));
  const jE = corpo.skeleton.bones.indexOf(maoE), joelho = (l) => { const [q, j, t, bico] = ['UpLeg', 'Leg', 'Foot', 'ToeBase'].map((n) => lugar(l + n)); bico.sub(t); const frente = j.clone().sub(q).dot(bico) * t.distanceTo(q) ** 2 > t.clone().sub(q).dot(bico) * j.clone().sub(q).dot(t.clone().sub(q)); return (180 - q.sub(j).angleTo(t.sub(j)) * G) * (frente ? 1 : -1); }, pes = () => ['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot'].map(lugar), l = []; let zero, andou = 0;
  recarregaEm([0.5, 1, 1.292, 1.458, 2.125, 2.75], (r) => { if (!r) { zero = pes(); return; } const [s, b, o, e] = [noMundoDaArma(SOLEIRA), noMundoDaArma(BOCA), lugar('RightArm'), lugar('RightForeArm')].map((p) => px(p, TQ)), caido = c.porte?.pente?.caido, no = !!caido?.visible; if (no) caido.visible = false; const [t, p] = [TQ, PERFIL].map((cam) => retrato({ THREE, grupo: c.group, arma: gun, cam, W, H, mao: jE })); if (no) caido.visible = true;
    l.push({ cano: Math.atan2(b[1] - s[1], b[0] - s[0]) * G, coronha: (s[0] - o[0]) * CM_PX, cotovelo: (o[0] - e[0]) * CM_PX, tq: t.visto(MAO), perfil: p.visto(MAO), pente: t.visto(PENTE_VISTO), joelho: Math.min(joelho('Left'), joelho('Right')) }); }, () => { pes().forEach((p, i) => { andou = Math.max(andou, p.distanceTo(zero[i]) * 100); }); });
  const col = (k) => l.map((x) => x[k]), soma = (v) => v.reduce((a, b) => a + b, 0) / v.length, txt = (k, n = 0) => col(k).map((x) => x.toFixed(n)).join('/');
  regra('PT32', soma(col('cano')) <= 23.7 && Math.max(...col('cano')) <= 30 && soma(col('coronha')) <= -2.3, `recarregando, de três quartos, o cano desce ${txt('cano')}° (média ${soma(col('cano')).toFixed(1)}; referência 17,9, corte 23,7, e 30 no pior) e a soleira fica ${txt('coronha', 1)} cm à frente do ombro (média ${soma(col('coronha')).toFixed(1)}; referência -6,5, corte -2,3)`);
  regra('PT33', Math.min(...col('cotovelo')) >= 12.7, `recarregando, o cotovelo direito abre ${txt('cotovelo')} cm para fora do ombro (etapa 3 15,2, corte 12,7)`);
  regra('PT34', Math.min(...col('tq')) >= 768 && l[4].perfil >= 384 && l[4].pente >= 672, `recarregando, a mão esquerda mostra ${txt('tq')} px de três quartos (referência 1283 em 2125 ms, corte 768); em 2125 ms, ${l[4].perfil} px de perfil (≥384) e o pente novo ${l[4].pente} px (≥672)`);
  regra('PT35', Math.min(...col('joelho')) > 9 && andou <= 1, `recarregando parado, o joelho mais reto dobra ${txt('joelho')}° (referência 19, corte 9) e os pés andam ${andou.toFixed(1)} cm (≤1)`); }
// PT36 e PT37: a mão do gatilho parado, mirando e recarregando
{ const k = medidas({ THREE, c }), l = []; anda(200); l.push(maoDoGatilho(k, PUNHO)); anda(90, 0, true); l.push(maoDoGatilho(k, PUNHO)); anda(120); c.reload(2.5); anda(45); l.push(maoDoGatilho(k, PUNHO)); anda(200);
  const media = l.map(({ dobras }) => dobras.reduce((a, b) => a + b) / 3), txt = (n, d = 1) => l.map((x) => x[n].toFixed(d)).join('/');
  regra('PT36', Math.max(...media) <= 2.4, `parado/mirando/recarregando, a dobra dos três dedos passa ${media.map((x) => x.toFixed(1)).join('/')} cm da quina da frente do punho (prancha 1,3, corte 2,4); parado, ${l[0].dobras.map((x) => x.toFixed(1)).join('/')} do médio ao mínimo`);
  regra('PT37', l.every((x) => x.folga <= 1 && x.fecha >= 90 && x.polegar >= 2.3) && l[0].indicador <= 15 && l[2].indicador <= 15, `a falange mais solta fica a ${txt('folga')} cm do punho (≤1) e o dedo mais aberto fecha ${txt('fecha', 0)}° (≥90°); o polegar passa para o lado esquerdo, a ${txt('polegar')} cm do eixo (≥2,3), e fora do gatilho o indicador dobra ${l[0].indicador.toFixed(0)}/${l[2].indicador.toFixed(0)}° (≤15°)`); }
// PT6: o resto do elenco e das armas não ganha o controlador
const fora = []; for (const [id, arma] of [['padati', 'ak'], ['lobisomem', 'ak'], ['mandrake', 'deagle'], ['skin', 'ak']]) { try { const m = await monta('?porte=1234', id, arma); fora.push([`${id}/${arma}`, !!m.c.porte]); } catch (e) { fora.push([`${id}/${arma} (${e.message.slice(0, 40)})`, null]); } }
regra('PT6', fora.every(([, p]) => p === false), `fora da prova: ${fora.map(([n, p]) => `${n} ${p === null ? 'não montou' : p ? 'COM porte' : 'sem'}`).join(', ')}`);
// PT27: sem nada na URL a postura está ligada; com `?porte=0`, ou sem o passo 1 que segura os outros, o jogo é o de antes
{ const ligados = [], padrao = !!(await monta('')).c.porte; for (const busca of ['?porte=0', '?porte=2', '?porte=34', '?porte=t']) if ((await monta(busca)).c.porte) ligados.push(busca);
  regra('PT27', padrao && !ligados.length, `sem nada na URL, mandrake/ak ${padrao ? 'com' : 'SEM'} porte; sem o passo 1, ${ligados.length ? `COM porte em: ${ligados.join(', ')}` : 'sem porte'}`); }
// PT39: parado, andando e correndo, contra a pose de quem mira de verdade
{ const canos = async (prepara, alvo) => { const { THREE: T, c: b } = await monta('?porte=1234'), l = []; prepara(b); let arma; b.tpMount.mount.traverse((o) => { if (/^arma-(glb|caixa)$/.test(o.name) && !arma) arma = o; });
    for (const v of [0, 2.4, 5.35]) { for (let i = 0; i < 150; i++) b.update(DT, v > 0.05 ? 1 : 0, alvo, v, false, 0); b.group.updateMatrixWorld(true); l.push(Math.asin(new T.Vector3(0, 0, 1).transformDirection(arma.matrixWorld).y) * G); } return l; };
  const mira = await canos(() => {}, true), remoto = await canos((b) => { b.miraDesconhecida = true; }, false), dif = remoto.map((x, i) => Math.abs(x - mira[i]));
  regra('PT39', Math.max(...dif) <= 3, `remoto sem mira no snapshot, o cano fica a ${dif.map((x) => x.toFixed(1)).join('/')}° da pose de mira parado, andando e correndo (≤3)`); }
// PT25: a arma sobe ao olho de quem joga com a mira aberta e fica lá 1,5 s depois do tiro; fora disso fica baixa
{ const m = await monta(`?porte=${arg('porte', '1234')}`), g = jogador(m), V3 = () => new m.THREE.Vector3(), l = [], quer = [0, 1, 1, 0, 1, 0];
  const le = () => l.push([(m.c.headBone.getWorldPosition(V3()).y - m.c.ikL.gun.getWorldPosition(V3()).y) * 100, -Math.asin(V3().set(0, 0, 1).transformDirection(m.c.ikL.gun.matrixWorld).y) * G]);
  g.anda(200); le(); g.player.scoped = true; g.anda(7); le(); g.anda(120); le(); g.player.scoped = false; g.anda(30); le(); m.c.shoot(); g.anda(84); le(); g.anda(36); le();
  regra('PT25', l.every(([y, d], i) => (quer[i] ? y < 20 && d <= 5 : y > 25 && d >= 11.5)), `parado / 117 ms e 2 s de mira aberta / fechada / 1,4 s e 2 s depois do tiro, a arma de quem joga fica ${l.map(([y, d]) => `${y.toFixed(0)}cm ${d.toFixed(0)}°`).join(' · ')} abaixo da cabeça e cano para baixo (no olho <20 e ≤5; baixa >25 e ≥11,5)`); }
// PT26: um mandrake com outra arma, montado antes, ao lado do que leva a AK
{ const m = await monta(`?porte=${arg('porte', '1234')}`, 'mandrake', 'ak', 'deagle'), alvos = (k) => { const l = []; k.group.traverse((o) => { if (o.isSkinnedMesh) l.push([o.geometry.morphAttributes.position?.length || 0, o.morphTargetInfluences?.length || 0]); }); return l; }, dele = alvos(m.outro), meu = alvos(m.c);
  regra('PT26', dele.length > 0 && dele.every(([g]) => g === 0) && meu.every(([g, p]) => g === p), `no mandrake com outra arma ao lado, a malha tem ${dele.map(([g, p]) => `${g} alvos para ${p} pesos`).join(', ')} (0 alvos); na da prova, ${meu.map(([g, p]) => `${g} para ${p}`).join(', ')}`); }
console.log(linhas.join('\n')); console.log(falhas.length ? `REPROVADO: ${[...new Set(falhas)].join(', ')}` : 'APROVADO'); process.exit(falhas.length ? 1 : 0);
