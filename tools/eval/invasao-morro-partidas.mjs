#!/usr/bin/env node
/* invasao-morro-partidas.mjs: robôs iguais dos dois lados jogam a Invasão do Morro. Quem ganha, por onde passa e onde morre?
 *
 * Os dois times recebem o mesmo elenco, a mesma arma e a mesma pontaria, par a par, sem jogador humano (`dedicated`).
 * Metade das partidas troca os times de base: assim o lado do MAPA (de baixo ou de cima) não se confunde com a ordem em
 * que o jogo atualiza E antes de B. Tudo sai por base: `baixo` é a polícia da planta, `cima` é o morro.
 *
 *   rodadas  5 rodadas de 99 s com renascimento; ganha a rodada quem fez mais abates
 *   ctf      5 bandeiras, melhor de 3, teto de 480 s
 *
 * Margem: intervalo de Wilson de 95% para vitória de rodada; para a fatia de abates e capturas, 1,96 erro padrão da média
 * entre partidas, porque abates da mesma partida não são sorteios independentes.
 *
 *   node tools/eval/invasao-morro-partidas.mjs [--modo=rodadas|ctf] [--partidas=40] [--semente=1000] [--robos=5]
 *        [--processos=8] [--mapa=invasao_morro] [--saida=arquivo.json] */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const opcao = (n, d) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=').slice(1).join('=') || d;
const MODO = opcao('modo', 'rodadas'), PARTIDAS = Number(opcao('partidas', 40)), SEMENTE = Number(opcao('semente', 1000)), ROBOS = Number(opcao('robos', 5)), MAPA = opcao('mapa', 'invasao_morro');
const DT = 1 / 60, TETO = MODO === 'ctf' ? 540 : 560;
const LADOS = ['baixo', 'cima'], ROTAS = ['escadaria', 'rua', 'becos'];

/* Trechos por onde se troca de patamar, na planta: [rota, patamar, x0, x1, y0, y1]. Passar conta uma vez por travessia. */
const TRECHOS = [
  ['escadaria', 0, -4, 0, -41, -36.6], ['rua', 0, 24.3, 30.8, -34, -24], ['becos', 0, -23.3, -20.7, -41, -36.6],
  ['escadaria', 1, 2, 6, -17.4, -13], ['rua', 1, 20, 31, -15, -2], ['becos', 1, -25, -22.4, -17.4, -13],
  ['escadaria', 2, -6, -2, 13, 17.4], ['rua', 2, -31, -18, 5, 17], ['becos', 2, 17.2, 19.6, -1, 9.2],
  ['escadaria', 3, 0, 4, 36.6, 41], ['rua', 3, -30.8, -24.3, 24, 38], ['becos', 3, 20.7, 23.3, 36.6, 41],
];

async function joga(sementes) {
  const { Game, PCHAR, CHARACTERS, THREE, initTextures, montaHud, renderer, seedRandom, sfx } = await import('./harness.mjs');
  const { sorteioComSemente } = await import('./lib/partida.mjs');
  const { naPlanta } = await import('../../public/js/map_invasao_morro_planta.js');
  const textures = initTextures(), ARMAS = ['ak', 'm4', 'mp5', 'shotgun', 'famas', 'awp', 'scar', 'p90'], elenco = CHARACTERS.filter((c) => c.team === 'E'), avisos = console.info; console.info = () => {};
  void THREE;
  for (const semente of sementes) {
    const regra = sorteioComSemente(semente * 7919 + 13), troca = semente % 2 === 1, sorte = sorteioComSemente(semente * 104729 + 7);
    const defs = Array.from({ length: ROBOS }, () => elenco[(sorte() * elenco.length) | 0]), armas = defs.map(() => ARMAS[(sorte() * ARMAS.length) | 0]);
    seedRandom(semente);
    const g = new Game({
      renderer, textures, sfx, montaHud, settings: { bots: ROBOS, quality: 'low', difficulty: 'normal', sens: 1 }, playerCharId: PCHAR, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B', nickname: 'SIM',
      mapId: MAPA, ctf: MODO === 'ctf', testMode: true, dedicated: true, matchRoster: { allyDefs: defs, enemyDefs: defs }, matchWeapons: [...armas, ...armas], onQuit() {}, onMatchEnd() {}, sorteio: regra,
      aoEvento: (e) => ouve?.(e),
    });
    const W = g.world; if (troca) [W.spawns.E, W.spawns.B] = [W.spawns.B, W.spawns.E];
    const base = (time) => ((time === 'E') !== troca ? 'baixo' : 'cima'), par = () => ({ baixo: 0, cima: 0 });
    const r = { semente, troca, rodadas: [], abates: par(), capturas: par(), mortes: [], passagens: {}, posse: {}, noRelogio: 0, parado: [], primeiroContato: null, duracao: 0 };
    for (const rota of ROTAS) for (const lado of LADOS) r.passagens[`${rota}-${lado}`] = [0, 0, 0, 0];
    let ouve = (e) => {
      if (e.tipo === 'dano' && e.morreu && e.autor && e.autor.team !== e.vitima.team) { const onde = (q) => [...naPlanta(q.pos.x, q.pos.z), q.pos.y].map((v) => +v.toFixed(1)), [x, y, z] = onde(e.vitima); r.abates[base(e.autor.team)]++; r.mortes.push([x, y, base(e.vitima.team), +(g.time - inicio).toFixed(1), z, ...onde(e.autor)]); }
      if (e.tipo === 'dano' && r.primeiroContato === null) r.primeiroContato = +(g.time - inicio).toFixed(1);
      if (e.tipo === 'rodada-fim') { const dominou = MODO === 'ctf' && g.ctfPts.every((p) => p.owner === g.ctfPts[0].owner) && !!g.ctfPts[0].owner; r.rodadas.push({ vencedor: e.vencedor ? base(e.vencedor) : 'empate', abates: { [base('E')]: g.roundKills.E, [base('B')]: g.roundKills.B }, segundos: +(g.time - inicio).toFixed(1), fim: MODO !== 'ctf' ? 'relógio' : dominou ? 'dominou' : g.ctfMatchLeft <= 0 ? 'relógio' : 'alvo' }); }
    }, inicio = 0;
    g.bots.forEach((b, i) => { b.skill = g.bots[i % ROBOS].skill; b.crouchBias = g.bots[i % ROBOS].crouchBias; });
    g._ensureDolly = () => {}; g.start ? g.start() : g._startRound(); g.scene.updateMatrixWorld(true); W.root.updateMatrixWorld(true);
    const onde = new Map(), capturas = () => g.ctfCaps || { E: 0, B: 0 }; let estado = g.state;
    for (let i = 0; i < TETO / DT && g.state !== 'matchEnd'; i++) {
      g.update(DT); if (g.state !== estado) { if (g.state === 'live') { inicio = g.time; onde.clear(); } estado = g.state; }
      if (g.state !== 'live') continue;
      r.duracao += DT;
      if (g.ctf) for (const p of g.ctfPts) { const q = (r.posse[p.id] ||= { baixo: 0, cima: 0, ninguem: 0 }); q[p.owner ? base(p.owner) : 'ninguem'] += DT; }
      if (i % 15) continue;
      for (const b of g.bots) {
        const s = onde.get(b) || { trecho: null, x: b.pos.x, z: b.pos.z, desde: g.time }; onde.set(b, s);
        if (!b.alive) { s.trecho = null; s.x = b.pos.x; s.z = b.pos.z; s.desde = g.time; continue; }
        const [x, y] = naPlanta(b.pos.x, b.pos.z), t = TRECHOS.find(([rota, , x0, x1, y0, y1]) => x > x0 && x < x1 && y > y0 && y < y1 && (rota !== 'becos' || x < 0 || y > 10 || b.pos.y > 11)) || null;
        if (t && t !== s.trecho) r.passagens[`${t[0]}-${base(b.team)}`][t[1]]++;
        if (t) s.trecho = t;
        /* Parado sem alvo e fora de bandeira por mais de 6 s é robô preso. */
        const segura = g.ctf && g.ctfPts.some((p) => Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < p.r + 1);
        if (Math.hypot(b.pos.x - s.x, b.pos.z - s.z) > 1.2 || b.target || segura) { if (g.time - s.desde > 6) r.parado.push([+naPlanta(s.x, s.z)[0].toFixed(0), +naPlanta(s.x, s.z)[1].toFixed(0), +(g.time - s.desde).toFixed(1), +b.pos.y.toFixed(1)]); s.x = b.pos.x; s.z = b.pos.z; s.desde = g.time; }
      }
    }
    r.capturas = { [base('E')]: capturas().E || 0, [base('B')]: capturas().B || 0 };
    r.fim = g.state; r.vidas = r.mortes.length; g.dispose?.();
    process.stdout.write(`@${JSON.stringify(r)}\n`);
  }
  console.info = avisos;
}

const wilson = (k, n) => { if (!n) return [0, 0, 1]; const z = 1.96, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [p, c - m, c + m]; };
const media = (l) => { const m = l.reduce((a, b) => a + b, 0) / (l.length || 1), v = l.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, l.length - 1); return [m, 1.96 * Math.sqrt(v / Math.max(1, l.length))]; };
const pct = (v) => `${(v * 100).toFixed(1)}%`;

export function resume(jogos) {
  const rodadas = jogos.flatMap((j) => j.rodadas), decididas = rodadas.filter((q) => q.vencedor !== 'empate'), baixo = decididas.filter((q) => q.vencedor === 'baixo').length;
  const fatia = (campo) => media(jogos.filter((j) => j[campo].baixo + j[campo].cima > 0).map((j) => j[campo].baixo / (j[campo].baixo + j[campo].cima)));
  const passagens = {}; for (const j of jogos) for (const [k, l] of Object.entries(j.passagens)) l.forEach((n, i) => { (passagens[k] ||= [0, 0, 0, 0])[i] += n; });
  const posse = {}; for (const j of jogos) for (const [id, q] of Object.entries(j.posse)) for (const k in q) (posse[id] ||= { baixo: 0, cima: 0, ninguem: 0 })[k] += q[k];
  return { partidas: jogos.length, rodadas: rodadas.length, empates: rodadas.length - decididas.length, vitoriaDeBaixo: wilson(baixo, decididas.length), abatesDeBaixo: fatia('abates'), capturasDeBaixo: fatia('capturas'), ordem: media(jogos.map((j) => { const t = j.abates.baixo + j.abates.cima; return t ? (j.troca ? j.abates.cima : j.abates.baixo) / t : 0.5; })), noRelogio: rodadas.filter((q) => q.fim === 'relógio').length, passagens, posse, parado: jogos.flatMap((j) => j.parado), minutos: jogos.reduce((s, j) => s + j.duracao, 0) / 60, abatesPorRodada: rodadas.reduce((s, q) => s + q.abates.baixo + q.abates.cima, 0) / (rodadas.length || 1), segundosPorRodada: media(rodadas.map((q) => q.segundos)), primeiroContato: media(jogos.map((j) => j.primeiroContato ?? 99)) };
}
export function mostra(s) {
  console.log(`  ${s.partidas} partidas, ${s.rodadas} rodadas (${s.empates} empates), ${s.minutos.toFixed(0)} min de jogo, ${s.abatesPorRodada.toFixed(1)} abates por rodada, ${s.segundosPorRodada[0].toFixed(0)} s por rodada`);
  console.log(`  vitória de rodada da base de baixo: ${pct(s.vitoriaDeBaixo[0])} (95%: ${pct(s.vitoriaDeBaixo[1])} a ${pct(s.vitoriaDeBaixo[2])})`);
  console.log(`  abates da base de baixo: ${pct(s.abatesDeBaixo[0])} ± ${pct(s.abatesDeBaixo[1])}; controle, time E: ${pct(s.ordem[0])} ± ${pct(s.ordem[1])}`);
  if (Object.keys(s.posse).length) { console.log(`  capturas da base de baixo: ${pct(s.capturasDeBaixo[0])} ± ${pct(s.capturasDeBaixo[1])}; ${s.noRelogio} de ${s.rodadas} rodadas acabam no relógio`); for (const [id, q] of Object.entries(s.posse)) { const t = q.baixo + q.cima + q.ninguem; console.log(`    ${id.padEnd(7)} baixo ${pct(q.baixo / t)}  cima ${pct(q.cima / t)}  ninguém ${pct(q.ninguem / t)}`); } }
  for (let p = 0; p < 4; p++) { const t = (lado) => ROTAS.reduce((a, r) => a + s.passagens[`${r}-${lado}`][p], 0); console.log(`  patamar ${p + 1}: ${LADOS.map((l) => `${l} ${ROTAS.map((r) => `${r} ${pct(s.passagens[`${r}-${l}`][p] / (t(l) || 1))}`).join(' ')} (${t(l)})`).join(' | ')}`); }
  const presos = {}; for (const [x, y, t] of s.parado) { const k = `${Math.round(x / 3) * 3},${Math.round(y / 3) * 3}`; presos[k] = (presos[k] || 0) + t; }
  console.log(`  parados sem alvo: ${s.parado.length} vezes, ${(s.parado.reduce((a, q) => a + q[2], 0) / (s.minutos * 60 * 2 * ROBOS) * 100).toFixed(2)}% do tempo dos robôs; onde: ${Object.entries(presos).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, t]) => `(${k}) ${t.toFixed(0)} s`).join(', ')}`);
}

/* Reparte as sementes por processos: cada partida é independente e o sorteio é por semente. */
export async function rodaPartidas({ modo = MODO, partidas = PARTIDAS, semente = SEMENTE, robos = ROBOS, processos = Number(opcao('processos', 8)), mapa = MAPA } = {}) {
  const todas = Array.from({ length: partidas }, (_, i) => semente + i), jogos = [];
  await Promise.all(Array.from({ length: Math.min(processos, partidas) }, (_, p) => new Promise((ok, falha) => {
    const f = spawn(process.execPath, [fileURLToPath(import.meta.url), `--modo=${modo}`, `--robos=${robos}`, `--mapa=${mapa}`, `--lote=${todas.filter((_, i) => i % processos === p).join(',')}`], { stdio: ['ignore', 'pipe', 'pipe'] }); let resto = '', erro = '';
    f.stdout.on('data', (d) => { resto += d; const l = resto.split('\n'); resto = l.pop(); for (const q of l) if (q[0] === '@') jogos.push(JSON.parse(q.slice(1))); }); f.stderr.on('data', (d) => { erro += d; });
    f.on('close', (c) => (c ? falha(new Error(erro.slice(-1500))) : ok()));
  })));
  if (jogos.length !== partidas) throw new Error(`${jogos.length} de ${partidas} partidas voltaram`);
  return jogos.sort((a, b) => a.semente - b.semente);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lote = opcao('lote', '');
  if (lote) { await joga(lote.split(',').map(Number)); process.exit(0); }
  const jogos = await rodaPartidas(), s = resume(jogos); console.log(`${MAPA}, ${MODO}, ${ROBOS} contra ${ROBOS}, sementes ${SEMENTE} a ${SEMENTE + PARTIDAS - 1}`); mostra(s);
  const saida = opcao('saida', ''); if (saida) writeFileSync(saida, JSON.stringify({ resumo: s, jogos }));
}
