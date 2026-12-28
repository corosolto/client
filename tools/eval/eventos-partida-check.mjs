#!/usr/bin/env node
/* ============================================================================
   eventos-partida-check.mjs — O GAME CONTA TUDO O QUE A REGRA DECIDIU?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O servidor descobre o que aconteceu trocando métodos privados do Game em execução
   (`_damage`, `_fireHitscan`, `_dropWeapon`…). Em 14/10/2026 a IA passou a atirar por
   outro método, ninguém avisou o servidor, e todo tiro de bot online ficou mudo até
   23/12 (corosolto/backend#271). Com `aoEvento` o Game avisa, e renomear um método
   privado não quebra mais quem escuta.

   COMO MEDE: joga as partidas semeadas de lib/partida.mjs, mais uma com lances forçados
   (granada no pé do inimigo, teto de armas no chão, domínio das bandeiras), e confere
   os avisos com duas testemunhas. Uma troca os métodos como o servidor faz hoje. A outra
   só olha o estado a cada quadro, e por isso enxerga o caminho que ninguém trocou.

   Cláusulas:
     EP1 os avisos são os da troca de métodos, na mesma ordem e com os mesmos dados.
     EP2 escutar não muda a partida.
     EP3 todo tipo do contrato aconteceu ao menos uma vez. Tipo que não acontece
         ficaria igual de graça.
     EP4 nenhum corpo, arma, granada, pente ou fim de rodada mudou sem aviso.

   Uso: node tools/eval/eventos-partida-check.mjs [--mutantes]
        --mutantes quebra uma cópia do código do jogo por vez: apaga cada `avisa`, muda a
        hora de quatro deles e troca a origem dos dois fins de rodada. EP1 tem que acender em todos.
   ============================================================================ */
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initTextures, THREE } from './harness.mjs';
import { CENARIOS, jogarPartida } from './lib/partida.mjs';

const TIPOS = ['tiro', 'dano', 'arma-caiu', 'arma-sumiu', 'granada', 'estouro', 'renasceu', 'rodada-posta', 'rodada-fim', 'captura', 'objetivo'];
const pente = (c) => c.mag ?? c.ammo?.[c.weapon]?.mag;

const escreve = (game) => {
  const quem = (c) => (c ? game.combatants.indexOf(c) : '-');
  const drop = (d) => `${d.weapon}@${d.x.toFixed(3)},${d.z.toFixed(3)}${d.rack ? ' rack' : ''}`;
  const granada = (g) => `${g.kind} de ${quem(g.owner)} em ${g.mesh.position.toArray().map((n) => n.toFixed(3))}`;
  return {
    tiro: (e) => `${quem(e.autor)} ${e.arma}`,
    dano: (e) => (e.vidaAntes === e.vitima.hp && !e.morreu ? null
      : `${quem(e.vitima)} por ${quem(e.autor)} ${e.arma}${e.cabeca ? ' cabeça' : ''} ${e.vidaAntes}→${e.vitima.hp}${e.morreu ? ' morreu' : ''}`),
    'arma-caiu': (e) => drop(e.drop),
    'arma-sumiu': (e) => drop(e.drop),
    granada: (e) => granada(e.granada),
    estouro: (e) => granada(e.granada),
    renasceu: (e) => `${quem(e.corpo)} pente ${e.penteAntes}→${pente(e.corpo)}`,
    'rodada-posta': (e) => `${e.rodada}`,
    'rodada-fim': (e) => `${e.rodada} ${e.vencedor || 'empate'} por ${e.origem} ${JSON.stringify(game.roundsWon)}`,
    captura: (e) => `${quem(e.corpo)}`,
    objetivo: (e) => JSON.stringify(e.evento),
  };
};

/* A mesma troca de métodos do room.js do servidor. */
function trocaMetodos(game, anota) {
  const embrulha = (nome, faz) => { const original = game[nome].bind(game); game[nome] = (...a) => faz(original, ...a); };
  embrulha('_dispararBot', (original, bot, ...a) => { anota('tiro', { autor: bot, arma: bot.weapon }); return original(bot, ...a); });
  embrulha('_tryShoot', (original, ...a) => {
    const p = game.player, arma = p.weapon, municao = p.ammo[arma], antes = municao?.mag;
    const desfaz = anota('tiro', { autor: p, arma });
    const r = original(...a);
    if (municao?.mag !== antes - 1) desfaz();
    return r;
  });
  embrulha('_damage', (original, vitima, dano, autor, arma = 'AWP', cabeca = false, ...a) => {
    const vidaAntes = vitima.hp, vivo = vitima.alive;
    const r = original(vitima, dano, autor, arma, cabeca, ...a);
    if (vitima.hp !== vidaAntes) anota('dano', { vitima, autor, arma, cabeca, vidaAntes, morreu: vivo && !vitima.alive });
    return r;
  });
  embrulha('_dropWeapon', (original, ...a) => {
    const antes = new Set(game.drops);
    const r = original(...a);
    anota('arma-caiu', { drop: game.drops.find((d) => !antes.has(d)) });
    return r;
  });
  embrulha('_sumirDrop', (original, i) => { const drop = game.drops[i]; const r = original(i); if (drop) anota('arma-sumiu', { drop }); return r; });
  embrulha('_spawnGrenade', (original, ...a) => { const r = original(...a); anota('granada', { granada: game._grenades.at(-1) }); return r; });
  for (const nome of ['_explodeFrag', '_popSmoke', '_popFlash']) {
    embrulha(nome, (original, pos, ...a) => {
      anota('estouro', { granada: game._grenades.find((g) => g.mesh.position.distanceToSquared(pos) < 1e-6) });
      return original(pos, ...a);
    });
  }
  const renasce = (original, corpo) => {
    const morto = !corpo.alive, penteAntes = pente(corpo);
    const r = original(corpo);
    if (morto && corpo.alive) anota('renasceu', { corpo, penteAntes });
    return r;
  };
  embrulha('_respawnEntity', renasce);
  embrulha('_respawnPlayer', (original) => renasce(original, game.player));
  embrulha('_resetPositions', (original, ...a) => { const r = original(...a); anota('rodada-posta', { rodada: game.roundNum }); return r; });
  for (const [nome, origem] of [['_endRound', 'tempo'], ['_ctfWin', 'dominacao']]) {
    embrulha(nome, (original, ...a) => {
      const antes = { ...game.roundsWon };
      const r = original(...a);
      anota('rodada-fim', { rodada: game.roundNum, origem, vencedor: Object.keys(game.roundsWon).find((lado) => game.roundsWon[lado] !== antes[lado]) });
      return r;
    });
  }
  embrulha('_updateCTF', (original, ...a) => {
    const antes = new Map(game.combatants.map((c) => [c, c.captures | 0]));
    const r = original(...a);
    for (const corpo of game.combatants) if ((corpo.captures | 0) > antes.get(corpo)) anota('captura', { corpo });
    return r;
  });
  if (game.objective?.emitir) {
    const emitir = game.objective.emitir.bind(game.objective);
    game.objective.emitir = (k, dados = {}) => { anota('objetivo', { evento: { k, ...dados } }); return emitir(k, dados); };
  }
}

/* A testemunha que não conhece método nenhum: o que mudou no estado entre dois quadros? */
function olhaEstado() {
  const foto = (g) => ({
    estado: g.state, armas: new Set(g.drops), granadas: new Set(g._grenades),
    corpos: new Map(g.combatants.map((c) => [c, { vivo: c.alive, vida: c.hp, arma: c.weapon, pente: pente(c), capturas: c.captures | 0, javali: c._boarId }])),
  });
  let antes = null;
  return (game, avisos) => {
    const agora = foto(game), faltas = [];
    const doBando = (k, id) => !!id && avisos.some((e) => e.evento?.k === k && e.evento.i === id);
    const avisou = (tipo, campo, valor) => avisos.some((e) => e.tipo === tipo && (!campo || e[campo] === valor));
    if (antes && !avisou('rodada-posta')) {
      if (agora.estado === 'roundEnd' && antes.estado !== 'roundEnd' && !avisou('rodada-fim')) faltas.push('a rodada acabou sem "rodada-fim"');
      for (const [c, novo] of agora.corpos) {
        const velho = antes.corpos.get(c), nome = c.def?.id || 'jogador';
        if (!velho) continue;
        const voltou = avisou('renasceu', 'corpo', c) || doBando('BOAR_SPAWN', novo.javali);
        if (novo.vivo && !velho.vivo && !voltou) faltas.push(`${nome} renasceu sem "renasceu"`);
        if (novo.vida < velho.vida && !avisou('dano', 'vitima', c) && !voltou && !doBando('BOAR_LOST', velho.javali)) faltas.push(`${nome} perdeu vida sem "dano"`);
        if (novo.arma === velho.arma && novo.pente < velho.pente && !avisou('tiro', 'autor', c) && !voltou) faltas.push(`${nome} gastou munição sem "tiro"`);
        if (novo.capturas > velho.capturas && !avisou('captura', 'corpo', c)) faltas.push(`${nome} capturou sem "captura"`);
      }
      for (const [campo, chegou, saiu, dado] of [['armas', 'arma-caiu', 'arma-sumiu', 'drop'], ['granadas', 'granada', 'estouro', 'granada']]) {
        for (const x of agora[campo]) if (!antes[campo].has(x) && !avisou(chegou, dado, x)) faltas.push(`entrou em ${campo} sem "${chegou}"`);
        for (const x of antes[campo]) if (!agora[campo].has(x) && !avisou(saiu, dado, x)) faltas.push(`saiu de ${campo} sem "${saiu}"`);
      }
    }
    antes = agora;
    return faltas;
  };
}

/* Lances que as partidas semeadas não têm, um por vez para o aviso não se misturar. */
const LANCES = {
  600: (g) => {
    const alvo = g.combatants.find((c) => c.alive && c.team !== g.player.team && g.time > (c.protUntil || 0));
    g._spawnGrenade(alvo.pos.clone().setY(alvo.pos.y + 1), new THREE.Vector3(0, -1, 0), 'frag', g.player);
    g._grenades.at(-1).fuse = 0.01;
  },
  700: (g) => { for (let i = 0; i < 14; i += 1) g._dropWeapon(i, 0, 'ak', false, 0.01, g.time + 18); },
  800: (g) => { g.player.protUntil = 0; g._damage(g.player, 1000, g.combatants.find((c) => c.team !== g.player.team), 'ak'); },
  1500: (g) => { for (const p of g.ctfPts) p.owner = 'E'; },
  2300: (g) => { g._endRound(); },
};
const PROVOCADA = { nome: 'provocada', mapId: 'praca_poderes', ctf: true, segundos: 40, lances: LANCES };

function compara(emitidos, gabarito) {
  const i = gabarito.findIndex((linha, n) => linha !== emitidos[n]);
  if (i < 0) return emitidos.length === gabarito.length ? null : `o Game avisou ${emitidos.length} vezes e a troca de métodos viu ${gabarito.length}; sobra "${emitidos[gabarito.length]}"`;
  return `no ${i + 1}º evento a troca de métodos viu "${gabarito[i]}" e o Game avisou "${emitidos[i] ?? 'nada'}"`;
}

const tipoDe = (linha) => TIPOS.find((tipo) => linha === tipo || linha.startsWith(`${tipo} `));
const contagem = Object.fromEntries(TIPOS.map((tipo) => [tipo, 0]));
const textures = initTextures();

function mede(cenario) {
  const emitidos = [], gabarito = [], faltas = [];
  let formato, doQuadro = [];
  const linha = (tipo, dados) => { const texto = formato[tipo](dados); return texto === null ? null : `${tipo} ${texto}`.trim(); };
  const lance = (game, i) => cenario.lances?.[i]?.(game);
  const estado = olhaEstado();
  const calada = jogarPartida(cenario, { textures, aoQuadro: lance });
  const ouvida = jogarPartida(cenario, {
    textures,
    aoCriar: (game) => {
      formato = escreve(game);
      trocaMetodos(game, (tipo, dados) => {
        const vaga = { texto: linha(tipo, dados) };
        if (vaga.texto !== null) gabarito.push(vaga);
        return () => gabarito.splice(gabarito.lastIndexOf(vaga), 1);
      });
    },
    aoEvento: ({ tipo, ...dados }) => {
      doQuadro.push({ tipo, ...dados });
      if (!formato) return;
      const texto = linha(tipo, dados);
      if (texto !== null) emitidos.push(texto);
    },
    aoQuadro: (game, i) => {
      for (const falta of estado(game, doQuadro)) faltas.push(`aos ${(i / 60).toFixed(1)} s ${falta}`);
      doQuadro = [];
      lance(game, i);
    },
  });
  const textos = gabarito.map((v) => v.texto);
  for (const texto of textos) contagem[tipoDe(texto)] += 1;
  const erro = compara(emitidos, textos);
  return [
    erro && `EP1 ${cenario.nome}: ${erro}`,
    calada.hash !== ouvida.hash && `EP2 ${cenario.nome}: escutar os eventos mudou a partida`,
    faltas.length && `EP4 ${cenario.nome}: ${faltas[0]}${faltas.length > 1 ? ` (e mais ${faltas.length - 1})` : ''}`,
  ].filter(Boolean);
}

/* Cada mutante é uma cópia da árvore com UMA quebra no código do jogo, medida por este mesmo arquivo. */
async function mutantes() {
  const { copiaArvore } = await import('./lib/compara-partidas.mjs');
  const { fontesDoJogo } = await import('./lib/codigo-do-jogo.mjs');
  const fontes = fontesDoJogo();
  const lista = [...fontes].flatMap(([modulo, fonte]) => [...fonte.matchAll(/avisa\(this, '([\w-]+)', \{.*?\}\);/g)].map((m) => {
    const linha = fonte.slice(0, m.index).split('\n').length;
    return { nome: `sem-${m[1]} (${modulo}:${linha})`, modulo, texto: fonte.slice(0, m.index) + fonte.slice(m.index + m[0].length) };
  }));
  const adianta = (nome, tipo, antesDe) => {
    const [modulo, fonte] = [...fontes].find(([, texto]) => texto.includes(antesDe)) || ['game.js', ''];
    const [aviso] = new RegExp(`avisa\\(this, '${tipo}', \\{.*?\\}\\);`).exec(fonte) || [];
    const sem = aviso ? fonte.replace(aviso, () => '') : '';
    lista.push({ nome, modulo, texto: sem.split(antesDe).length === 2 ? sem.replace(antesDe, () => `${aviso} ${antesDe}`) : null });
  };
  adianta('estouro-depois-do-dano', 'estouro', 'this.scene.remove(g.mesh); this._grenades.splice(i, 1);');
  adianta('rodada-fim-antes-do-placar', 'rodada-fim', "if (winner && winner !== 'draw') this.roundsWon[winner] =");
  adianta('arma-caiu-antes-do-despejo', 'arma-caiu', '// só quem tem prazo entra na fila do teto');
  adianta('dano-antes-da-morte', 'dano', 'if (ent.hp <= 0) this._kill(ent, attacker, weap, head);');
  for (const [nome, antes, depois] of [['origem-sempre-tempo', "origem: 'dominacao'", "origem: 'tempo'"], ['origem-sempre-dominacao', "origem: 'tempo'", "origem: 'dominacao'"]]) {
    const jogo = fontes.get('game.js');
    lista.push({ nome, modulo: 'game.js', texto: jogo.split(antes).length === 2 ? jogo.replace(antes, depois) : null });
  }
  const pasta = mkdtempSync(path.join(os.tmpdir(), 'eventos-partida-'));
  const falhas = [];
  const roda = async ({ nome, modulo, texto }, i) => {
    if (!texto) { falhas.push(`mutante ${nome} não casa mais com o ${modulo}`); return; }
    const arvore = path.join(pasta, String(i));
    copiaArvore(arvore);
    cpSync(fileURLToPath(import.meta.url), path.join(arvore, 'tools/eval/eventos-partida-check.mjs'));
    writeFileSync(path.join(arvore, 'public/js', modulo), texto);
    const saida = await new Promise((resolve) => {
      const filho = spawn(process.execPath, [path.join(arvore, 'tools/eval/eventos-partida-check.mjs'), '--ate-a-primeira'], { cwd: arvore, stdio: ['ignore', 'pipe', 'pipe'] });
      let tudo = '';
      for (const canal of [filho.stdout, filho.stderr]) canal.on('data', (dado) => { tudo += dado; });
      filho.on('close', () => resolve(tudo));
    });
    const acesas = [...new Set(saida.match(/EP\d/g))].sort();
    if (acesas.includes('EP1')) console.log(`  mutante ${nome}: ${acesas.join(' e ')} acendeu`);
    else falhas.push(`mutante ${nome} não acendeu EP1: régua cega\n${saida.slice(-600)}`);
    rmSync(arvore, { recursive: true, force: true });
  };
  try {
    const fila = lista.map((mutante, i) => [mutante, i]);
    await Promise.all(Array.from({ length: Math.min(6, os.availableParallelism()) }, async () => { while (fila.length) await roda(...fila.shift()); }));
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
  return falhas;
}

const ateAPrimeira = process.argv.includes('--ate-a-primeira');
const ordem = [PROVOCADA, ...CENARIOS.toSorted((a, b) => (b.nome === 'javaporcos') - (a.nome === 'javaporcos'))];
const falhas = [];
for (const cenario of ordem) {
  falhas.push(...mede(cenario));
  if (ateAPrimeira && falhas.length) break;
}
if (!ateAPrimeira) {
  for (const tipo of TIPOS) if (!contagem[tipo]) falhas.push(`EP3 nenhuma partida teve "${tipo}": o contrato dele não foi medido`);
  console.log(`  ${ordem.length} partidas: ${TIPOS.map((tipo) => `${contagem[tipo]} ${tipo}`).join(', ')}`);
}
if (process.argv.includes('--mutantes')) falhas.push(...await mutantes());
for (const falha of falhas) console.log(`  \x1b[31m✗\x1b[0m ${falha}`);
if (falhas.length) process.exit(1);
console.log('  \x1b[32m✓\x1b[0m o Game avisa tudo o que mudou na partida, na mesma ordem em que o servidor descobria trocando métodos');
process.exit(0);
