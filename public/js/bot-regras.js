/* Números do bot: visão, mira, dano, rajada e turno. */
export const BOT_SPEED = 4.1, BOT_EYE = 1.5;   // 3.3 = 30% mais lento que o jogador: o bot nunca chegava no lugar
export const BOT_VIEW = 45;              // alcance de aquisição de alvo (m) — ver comentário no think
export const BOT_VIEW_SNIPER = 82;       // com luneta o bot enxerga longe (o jogador de AWP era impune a 100m)
export const BOT_VIEW_ALERT = 64;        // levou/ouviu tiro: abre a visão por alguns segundos
export const BOT_AIM_PITCH = 15 * Math.PI / 180;   // clamp do pitch da cabeça ao mirar (rad)
// Dano do bot CONTRA O JOGADOR: com a arma real na mão (rajada de AK = 36×N) o bot ficou
// muito mais letal que o 63 fixo de antes. 0.85 devolve ~1 tiro extra de margem pro jogador
// reagir sem apagar a identidade das armas (AWP segue matando de um tiro).
export const BOT_DMG_PLAYER = 0.85;   // valor legado — só vale com ?botfair=0
export const BOT_BODY_R = 0.62;    // raio de CORPO do bot: abaixo de 2× isto os dois se afastam de verdade
export const BOT_CROWD_HOLD = 2;   // colegas a <3 m que cancelam o "plantar e mirar" (bot parado no bolo)
// Teto de giro do bot em rad/s (264°/s). Sem teto o A* trocando de nó virava pião de 720°/s.
export const YAW_CAP = 4.6;
export const BOT_DMG_BY_DIFF = { easy: 0.48, normal: 0.63, hard: 0.80, insane: 0.98 };
export const BOT_HS_MAX = 0.07;
export const BOT_HS_MUL = { rifle: 2.0, smg: 2.0, pistol: 2.0, lmg: 1.9, shotgun: 1.5, sniper: 2.5 };
export const BOT_REACT_MIN = 0.20;
export const BOT_FOCUS_MIN = 0.16;
export const BOT_FOV_HALF = 60 * Math.PI / 180;
export const BOT_PERIF = 4;
export const BOT_OUVE_TIRO = 40;
export const BOT_OUVE_PASSO = 14;
/* ===================== 5. RAJADA E TURNO (causa-raiz medida do BOT4) =====================
   O harness (tools/eval/botdiag.mjs) imprimiu a rajada que MATA, tiro a tiro. O padrão era
   sempre o mesmo, nos 4 mapas: 4 acertos de 22-33 de dano, dos quais 3 dentro de 0,25 s —
   a cadência CÍCLICA da arma. Ou seja: assim que a mira do bot assentava, TODO tiro da
   rajada acertava, porque o erro de mira (b.aimErr ~0,036 rad) era MENOR que o tamanho
   angular do tronco a 10 m (0,050 rad). Com erro menor que o alvo, acertar é certeza
   geométrica — é literalmente a definição de aimbot, e é o que o dono descreve.
   Três alavancas, todas com número, todas atrás de ?botfair=0:

   a) COICE PROPORCIONAL AO ALVO (BOT_SPRAY_K). O coice somado por tiro era w.recoil (0,006
      rad na AK) — 8x menor que o alvo. Agora cada tiro abre a mira em múltiplos do TAMANHO
      ANGULAR do alvo, então a rajada degrada na mesma proporção a 5 m e a 40 m: o 1º tiro
      encosta, o 2º e o 3º abrem. É o padrão humano e é legível na tela (o tracer sobe).
   b) RAJADA CURTA + PAUSA LONGA. A rajada era 1-6 tiros e MAIOR de perto (dist<14 -> até 6),
      exatamente ao contrário do que a justiça pede. Agora é 1-3 tiros e mais curta de perto,
      com pausa de re-aquisição entre elas.
   c) TURNO DE DUELO (attack token — técnica clássica de IA de FPS, usada em Halo/Arkham).
      Nas rajadas fatais medidas havia 2-3 bots diferentes atirando no jogador ao mesmo
      tempo: não existe janela de reação possível contra fogo somado de três lados. Agora
      no máximo BOT_DUEL_TOKENS bots ATIRAM no jogador ao mesmo tempo; os outros continuam
      manobrando/flanqueando (não congelam) e entram quando o turno passa. */
export const BOT_SPRAY_K = 1.9;        // coice por tiro em MÚLTIPLOS do tamanho angular do alvo
export const BOT_BURST_PAUSE = 0.95;    // pausa base entre rajadas (s), ainda dividida pela skill
export const BOT_DUEL_TOKENS = 2;       // quantos bots podem atirar NO JOGADOR ao mesmo tempo
export const BOT_TOKEN_HOLD = 1.6;      // s de turno antes de passar a vez
export const BOT_TOKEN_REST = 1.1;      // s de descanso obrigatório depois de largar o turno

/* Chaves de URL para comparar com o comportamento antigo. Quem lê a URL é quem chama. */
export const chavesDosBots = (url) => ({
  /* ===================== JUSTIÇA DO BOT =====================
     Reclamação literal do dono: "matam muito fácil e o usuário não vê de onde veio o tiro,
     parece cheater que atira sempre na cabeça". O print /root/iss/16.59.51.jpg fecha o
     diagnóstico: "MORTO POR Emo (MEDIANO) — M4 · 45 m · NA CABEÇA". Um bot de tier MÉDIO
     dando headshot de M4 a 45 metros mata em UM tiro (36 × HS_MUL.rifle 4 × 0.8 = 115).
     Quatro alavancas, todas numéricas, todas atrás de ?botfair=0 (A/B pro dono):

     1. HEADSHOT DE IA LIMITADO. O bot herdava a MESMA tabela de cabeça do jogador. Agora tem
        tabela própria (BOT_HS_MUL): com rifle/SMG a cabeça dá 72 de dano — DÓI e não mata de
        um tiro, então o jogador tem um frame pra reagir e entender. Só o sniper continua
        letal, porque AWP na cabeça é legível (e a AWP já mata no corpo de qualquer jeito).
        Além disso a CHANCE tem teto absoluto (BOT_HS_MAX = 7%): mesmo o bot 'muito bom' não
        pode virar aimbot de cabeça. Referência: praticamente todo FPS com bot faz isso.
     2. DANO POR DIFICULDADE (era 0.85 fixo pra todos). No 'normal' cai pra 0.72 — a rajada de
        AK que matava em 3 tiros passa a precisar de 4.
     3. PISO DE REAÇÃO + TEMPO DE FOCO. Reação já era uma distribuição humana, mas sem PISO:
        o bot 'muito bom' reagia em 90 ms, o que nenhum humano faz. BOT_REACT_MIN é o piso;
        BOT_FOCUS_MIN é o tempo de ASSENTAR a mira DEPOIS de reagir, antes do 1º tiro.
     4. ERRO DE MIRA MAIOR AO ENGATAR, decaindo com o tempo de tracking (já existia a curva;
        o que muda é o valor inicial e o piso — ver o bloco "MIRA QUE ARRASTA"). */
  BOT_FAIR: url.get('botfair') !== '0',
  /* ?botmove=0 devolve o MOVIMENTO antigo dos bots (coluna fixa ±10,5 m, juke curto, empurrão
     de flanco em X-mundo, destravamento por teleporte, giro sem teto, separação forte). Existe
     porque é a mudança de comportamento mais sentida da rodada — o dono precisa do A/B, e o
     harness tools/eval/botsim.mjs mede antes→depois só trocando esta querystring. */
  BOT_MOVE2: url.get('botmove') !== '0',
  /* ?botcrowd=0 devolve o comportamento de AGLOMERADO antigo (bug do dono, 01/08: "um monte
     do time de palhaços amontoado perto do spawn, essa inteligência dos bots não tá legal").
     Três mecanismos entram junto sob esta chave, todos medidos no harness de fast-forward:
       1. ALVO DE ROAM SÓ EM NÓ ALCANÇÁVEL (componente conexo do grafo de waypoints).
          Medido na Loja H: 45% das rotas de roam do lado P miravam nó INALCANÇÁVEL (a faixa
          externa em volta da loja e o mezanino são ilhas do grafo) — cada uma dessas queimava
          um ciclo de rerrota e o bot ficava moendo no lugar em vez de avançar.
       2. ALVO DISTINTO POR BOT (reserva): nó já escolhido por um colega vivo custa caro, então
          o time se abre em vez de andar em fila pro mesmo waypoint.
       3. DESPENETRAÇÃO entre bots (inclusive de times diferentes): dois bonecos não podem
          ocupar o mesmo ponto. Antes NADA no jogo impedia — o _collide só olha o cenário.
       4. QUEM ESTÁ NO BOLO NÃO PLANTA: o "segurar ângulo parado" é cancelado com 2+ colegas
          a menos de 3 m — bot parado dentro da pilha é a leitura de "não estão jogando".
     Medido (3×150 s, Loja H, 8v8): amostras com >=3 bots colados 30,1% -> ver relatório. */
  BOT_CROWD: url.get('botcrowd') !== '0',
  // Sentidos do bot contra o jogador: cone de 120°, periferia, audição de tiro/passo (PR #856).
  // ?botsentidos=0 volta ao comportamento antigo; bot×bot não muda (botsim-golden).
  BOT_SENTIDOS: url.get('botsentidos') !== '0',
});
