// O que o menu decide antes da partida. Fica fora do game.js para o menu não baixar o jogo inteiro.
import { elencoOperacaoFlavio } from './mode_operacao_flavio.js';

const ROUNDS_TO_WIN = 3;
/* TETO PADRÃO DE RODADAS — "melhor de 5", que é o que o índice promete inicialmente
   (src/pages/index.astro:503, "Vence quem ganhar 3 rounds"). Sem este teto o formato NÃO
   ERA melhor de 5: round EMPATADO não dá ponto pra ninguém (game.js:_endRound), então uma
   partida com muitos empates nunca chegava aos 3. Medido em tools/eval/ui-check.mjs (UI4):
   piscina_treta/DM rodou 5 rounds e 600 s simulados sem `matchEnd` (placar de rounds 1 × 2).
   Com o teto, a partida acaba na 5ª rodada valendo quem tem mais rounds (desempate: abates
   da partida inteira). Pior caso: 5 × (3 s de countdown + 99 s + 4 s de fim) = 530 s. */
export const ROUNDS_MAX = ROUNDS_TO_WIN * 2 - 1;
/* TETO DE RODADAS LIVRE: o menu (e o Game) aceitam 1–15 rounds, número escolhido pelo
   jogador — era whitelist [1,3,5,7]. Uma fonte só: main.js importa isto pra validar o
   que salva; o Game re-valida o que recebe. 15 × ~106 s ≈ 26 min de partida no teto. */
export const ROUNDS_CUSTOM_MAX = 15;
export const sanitizeRounds = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 1 && n <= ROUNDS_CUSTOM_MAX ? n : 0;
};
// O cenário é só em rounds: teto inválido cai no padrão. O Game e o card VS leem daqui, então não divergem.
export const roundsDoCenario = (cenario) => sanitizeRounds(cenario.rounds) || ROUNDS_MAX;

/* Segunda trava, do mesmo defeito: NENHUM clique único pode destruir a partida em
   andamento (SAIR PRO MENU / REINICIAR). Dois toques — mas com uma pausa MEDIDA entre
   eles, e a regra mora aqui, exportada, porque "clique de novo" ingênuo NÃO resolve:
   uma rajada de 8 cliques a 60 ms no mesmo pixel (que é exatamente o que a mão do
   jogador faz quando a arma "parou de atirar") atravessa qualquer teto fixo de tempo
   e confirma sozinha — medido em Chromium, o jogo saiu pro menu no meio da rajada.
   Por isso um clique cedo demais não confirma NEM é ignorado: ele RE-ARMA o relógio.
   Confirmar exige parar de clicar por CONFIRM_MIN_MS. */
export const CONFIRM_MIN_MS = 350, CONFIRM_MAX_MS = 3500;
export function confirmGate(agora, armadoEm) {
  if (!armadoEm) return 'arma';                              // 1º toque: pede confirmação
  const dt = agora - armadoEm;
  if (dt >= CONFIRM_MAX_MS) return 'arma';                   // esfriou: começa de novo
  if (dt >= CONFIRM_MIN_MS) return 'confirma';               // toque deliberado
  return 'rearma';                                           // rajada: relógio volta ao zero
}

/* Pool dos bots em modo `all`: uma fonte só para o sorteio da partida (pickMatchWeapons) e
   para o fallback do Game — duas listas divergiriam em silêncio e furariam o preload. */
export const BOT_WEAPON_POOL = ['awp', 'ak', 'm4', 'mp5', 'shotgun', 'deagle', 'm92', 'md97',
  'carbine', 'mosin', 'lmg', 'scar', 'famas', 'uzi', 'p90', 'revolver38'];

/* Armas da partida sorteadas ANTES do preload, pelo mesmo motivo do roster: o main.js precisa
   saber o que carregar, e re-sortear no Game poria arma de caixa em bot. Régua: ARM1. */
export function pickMatchWeapons({ mode = 'all', teamSize = 8 } = {}) {
  const um = () => (mode === 'awp' ? 'awp' : mode === 'knife' ? 'knife'
    : mode === 'pistols' ? (Math.random() < 0.5 ? 'pistol' : 'deagle')
    : BOT_WEAPON_POOL[(Math.random() * BOT_WEAPON_POOL.length) | 0]);
  return Array.from({ length: Math.max(1, teamSize) * 2 }, um);
}

/* Barreira de preload do boot (main.js): cada load é independente — uma rejeição cedo não
   pode derrubar a barreira enquanto outros ainda carregam (F4, docs/visual-consistency/SKINS-FLOW.md). */
export function aguardarPreloads(loads) {
  return Promise.all(loads.map((load) => Promise.resolve(load).catch((e) => {
    console.error('preload da partida falhou parcialmente', e);
    return null;
  })));
}

// O elenco mora na camada da tela, então quem chama entrega: o main.js e o game.js usam o mesmo sorteio.
export function sorteioDoElenco({ CHARACTERS, byId, podeNoLado }) {
  /* Roster da partida, uma fonte só: main.js sorteia ANTES do preload e o Game consome o mesmo
     sorteio. SEMPRE `want` por lado — facção sem elenco repete e avisa; time menor nunca. */
  const _cyclePool = (pool, n, sorteia) => {
    const emb = pool.slice();
    for (let i = emb.length - 1; i > 0; i--) { const j = (sorteia() * (i + 1)) | 0; [emb[i], emb[j]] = [emb[j], emb[i]]; }
    return Array.from({ length: Math.max(0, n) }, (_, i) => emb[i % emb.length]).filter(Boolean);
  };
  const _rosterPool = (pool, want, quem, fallback, pinned, sorteia) => {
    let src = pool;
    if (!src.length) {
      src = fallback.filter(Boolean);
      console.warn(`[times] ${quem}: facção sem personagens disponíveis — completando com o elenco geral (o time NÃO pode ficar menor)`);
    }
    if (!src.length) return [];
    if (src.length < want) console.warn(`[times] ${quem}: ${src.length} personagem(ns) para ${want} vaga(s) — vai REPETIR personagem para os dois lados ficarem iguais`);
    /* ESCALAÇÃO DO JOGADOR: os pinados ocupam as vagas DELES primeiro (o jogador escolheu
       quem entra); o resto das vagas sai do sorteio. O sorteio evita repetir um pinado
       enquanto o pool tem gente nova — repetição continua sendo a rede de segurança. */
    const head = pinned.slice(0, Math.max(0, want));
    let draw = head.length ? src.filter((c) => !head.includes(c)) : src;
    if (!draw.length) draw = src;
    const out = [...head, ..._cyclePool(draw, want - head.length, sorteia)];
    while (out.length < want) out.push(src[out.length % src.length]);   // rede de segurança
    return out.slice(0, want);
  };
  /* `dedicado` = servidor autoritativo de multiplayer: não há jogador local ocupando vaga no
     time aliado, então o lado aliado leva teamSize corpos inteiros (e não teamSize-1). É o que
     faz uma sala 5v5 ter DEZ vagas de gente, e não nove com um manequim do lado. */
  /* E e B são LADOS (pool único, `podeNoLado`); outra letra é facção de sala multiplayer antiga. */
  const _doLado = (f) => (c) => (f === 'E' || f === 'B' ? podeNoLado(c, f) : c.team === f);
  /* Personagem do passe (`passe` em characters.js) fica fora do SORTEIO de bot; o pin no seletor
     só vale destravado pelo servidor (main.js recusa e filtra o travado). Motivo (pack Studio
     travado, ARM2): docs/faccoes/fora-do-ar.md. */
  const _sorteavel = (c) => !c.passe;
  /* Pin escalado pelo jogador: só vale se pode jogar no lado pedido e não está em uso. */
  const _pinnedDefs = (ids, doLado, usados) => (ids || [])
    .map((id) => CHARACTERS.find((c) => c.id === id))
    .filter((c) => c && doLado(c) && !usados.has(c.id));
  /* teamSize número = N por lado (contrato do arnês); objeto {allies, enemies} = formato
     livre SEM contar o jogador (1v4 = {allies:0, enemies:4}). `pinned` = escalação. */
  function pickMatchRoster(playerFaction, enemyFaction, teamSize, playerCharId, dedicado = false, pinned = null, sorteia = Math.random) {
    const want = typeof teamSize === 'number'
      ? { ally: Math.max(0, teamSize - (dedicado ? 0 : 1)), enemy: teamSize }
      : { ally: Math.max(0, teamSize.allies | 0), enemy: Math.max(0, teamSize.enemies | 0) };
    const allies = CHARACTERS.filter((c) => _doLado(playerFaction)(c) && _sorteavel(c));
    const others = allies.filter(c => c.id !== playerCharId);
    const pinAlly = _pinnedDefs(pinned && pinned.ally, _doLado(playerFaction), new Set([playerCharId]));
    const allyDefs = _rosterPool(others.length ? others : allies,
      want.ally, `aliados (${playerFaction})`, CHARACTERS.filter(c => c.id !== playerCharId && _sorteavel(c)), pinAlly, sorteia);
    const usados = new Set([playerCharId, ...allyDefs.map(d => d.id)]);
    const enemies = CHARACTERS.filter((c) => _doLado(enemyFaction)(c) && _sorteavel(c));
    const pinEnemy = _pinnedDefs(pinned && pinned.enemy, _doLado(enemyFaction), usados);
    const enemiesLivres = enemies.filter(c => !usados.has(c.id));
    return {
      allyDefs,
      enemyDefs: _rosterPool(enemiesLivres.length >= want.enemy ? enemiesLivres : enemies, want.enemy, `inimigos (${enemyFaction})`, CHARACTERS.filter(_sorteavel), pinEnemy, sorteia),
    };
  }

  /* Elenco da Operação Flávio: VIP Zero Um como corpo A MAIS no lado B (N escoltas + VIP), com
     sorteio de reposição do mesmo pool dos bots. Um ponto só para o SP (main.js) e o nó/arnês
     (Game sem matchRoster). Régua: tools/eval/operacao-flavio-vaga-check.mjs. */
  function elencoDaEscolta(roster, lado, personagem, sorteia = Math.random) {
    return elencoOperacaoFlavio(roster, lado, personagem, byId('senador'),
      CHARACTERS.filter((c) => _sorteavel(c) && podeNoLado(c, 'B')), sorteia);
  }
  return { pickMatchRoster, elencoDaEscolta, _doLado, _sorteavel };
}
