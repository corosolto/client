/* PA1–PA6 — o admin só consegue separar single-player/multiplayer e ligar picks
 * à duração se o cliente preservar o mesmo contexto nos três beacons. Fonte pura:
 * rápido o bastante para entrar no check:fast. Mutantes: --mutante=id-depois|id-nao-nasce|vaza-no-menu|vaza-no-host */
import { readFileSync } from 'node:fs';
import { codigoDaPagina } from './lib/codigo-da-pagina.mjs';

const MUTANTES = {
  'id-depois': [/( *host\.medicao\.partidaAbrindo\([^\n]*\n)([\s\S]*?host\.medicao\.escolhasDaPartida\(\[[\s\S]*?\]\);\n)/, '$2$1', 'PA5'],
  'id-nao-nasce': [/_matchEventId = clientUuid\(\);/, '', 'PA5'],
  'vaza-no-menu': [/\n  limpaContextoPartida\(\);/, '', 'PA6'],
  'vaza-no-host': [/telemetryGameContext = \{ \.\.\.SEM_PARTIDA \};\n    _matchEventId = null;/, '', 'PA6'],
};
const nome = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1];
let main = codigoDaPagina();
if (nome) {
  const [de, para] = MUTANTES[nome] || [];
  const mutado = de ? main.replace(de, para) : main;
  if (mutado === main) { console.error(`mutante ${nome} não aplicou`); process.exit(2); }
  main = mutado;
}
const metodo = (inicio) => { const i = main.indexOf(inicio); return i < 0 ? '' : main.slice(i, main.indexOf('\n  },', i)); };
const falhas = [];
const cobra = (ok, msg) => { if (!ok) falhas.push(msg); };

cobra(main.includes("gameType: 'single_player'") && main.includes("gameType: 'multiplayer'"),
  'PA1 contexto não distingue single_player de multiplayer');
cobra(main.includes('matchEventId: telemetryGameContext.gameType ? _matchEventId : null'),
  'PA2 picks não ligam ao event_id da partida');
cobra(main.includes('picks: lote.map((pick) => ({ ...pick, eventId: clientUuid() }))'),
  'PA3 picks do lote não têm idempotência individual');
cobra((main.match(/\.\.\.telemetryGameContext/g) || []).length >= 4,
  'PA4 contexto não acompanha pick, perf e match');
const abre = main.indexOf('host.medicao.partidaAbrindo('), escolhe = main.indexOf('host.medicao.escolhasDaPartida([');
cobra(abre >= 0 && abre < escolhe && metodo('\n  partidaAbrindo(').includes('_matchEventId = clientUuid();'),
  'PA5 event_id nasce depois dos picks');
cobra((main.match(/limpaContextoPartida\(\)/g) || []).length >= 4
  && /function limpaContextoPartida\(\) \{[^}]*host\.medicao\.semPartida\(\);/.test(main)
  && /telemetryGameContext = \{ \.\.\.SEM_PARTIDA \};\s*_matchEventId = null;/.test(metodo('\n  semPartida(')),
  'PA6 contexto da partida pode vazar para o menu/partida seguinte');

if (nome) {
  const pego = falhas.length === 1 && falhas[0].startsWith(MUTANTES[nome][2]);
  console.log(`mutante ${nome}: ${pego ? 'reprovado como devia' : 'PASSOU'} · ${falhas.join(' | ')}`);
  process.exit(pego ? 0 : 1);
}
if (falhas.length) {
  console.error(`player analytics: ${falhas.length} FALHA(S)`);
  for (const f of falhas) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('player analytics: 6/6 verde');

