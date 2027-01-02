/* Os sinais que o site manda por partida: rota, evento, ordem das chamadas e o vínculo entre eles.
   Usado com a gravação do navegador (host-browser-check) e com o host em Node (host-check). */
const CAMPO = { funnel: 'step', telemetry: 'event', match: 'result', count: 'event' };
export const nomeDoSinal = ({ rota, corpo }) => (rota === 'pick' && Array.isArray(corpo?.picks) ? 'pick/lote' : CAMPO[rota] ? `${rota}/${corpo?.[CAMPO[rota]]}` : rota);
const ABERTURA = ['pick/lote', 'funnel/match_start', 'telemetry/game_started', 'count/match_start'];
const DESFECHO = {
  terminou: ['telemetry/match_end', 'match/won|lost', 'funnel/match_end', 'count/match_end'],
  abandonou: ['telemetry/match_end', 'match/quit', 'funnel/quit'],
};
const daPartida = (c) => /^((telemetry|match)\/|pick\/lote$|(funnel|count)\/(match_start|match_end|quit)$)/.test(nomeDoSinal(c));
const bate = (nome, esperado) => { const [rota, eventos] = esperado.split('/'); return eventos.split('|').some((e) => nome === `${rota}/${e}`); };

/* `partidas` é o desfecho de cada uma, em ordem. Devolve a lista do que está errado. */
export function julgaSinais(chamadas, partidas) {
  const erros = [], sinais = chamadas.filter(daPartida);
  const roteiro = partidas.flatMap((desfecho, i) => [...ABERTURA, ...DESFECHO[desfecho]].map((esperado) => ({ esperado, i })));
  for (let k = 0; k < Math.max(sinais.length, roteiro.length); k++) {
    const nome = sinais[k] && nomeDoSinal(sinais[k]);
    if (!nome || !roteiro[k] || !bate(nome, roteiro[k].esperado)) return [`sinal ${k + 1}: esperava ${roteiro[k]?.esperado || 'nenhum'} (partida ${(roteiro[k]?.i ?? partidas.length - 1) + 1}), veio ${nome || 'nada'}`];
  }
  const land = chamadas.findIndex((c) => nomeDoSinal(c) === 'funnel/land');
  if (land < 0 || land > chamadas.indexOf(sinais[0])) erros.push('funnel/land não saiu antes da primeira partida');
  const vistos = new Set();
  partidas.forEach((_, i) => {
    const desta = sinais.filter((__, k) => roteiro[k].i === i);
    const ids = desta.flatMap(({ rota, corpo }) => (rota === 'telemetry' ? [corpo.matchEventId] : rota === 'match' ? [corpo.eventId] : rota === 'funnel' && corpo.step !== 'quit' ? [corpo.matchEventId] : []));
    if (!ids[0] || new Set(ids).size !== 1) erros.push(`partida ${i + 1}: identificadores diferentes entre os sinais (${ids.join(', ')})`);
    if (vistos.has(ids[0])) erros.push(`partida ${i + 1}: repetiu o identificador da anterior`);
    vistos.add(ids[0]);
    const mapas = new Set(desta.filter((c) => c.rota !== 'pick' && c.rota !== 'funnel').map((c) => c.corpo.map));
    if (mapas.size !== 1 || !mapas.values().next().value) erros.push(`partida ${i + 1}: mapa diferente entre os sinais (${[...mapas].join(', ')})`);
  });
  return erros;
}

/* Tira, repete, inverte e desvincula cada sinal da gravação: toda mutação tem de reprovar. */
export function mutacoesVivas(chamadas, partidas) {
  const vivas = [], onde = chamadas.map((c, i) => (daPartida(c) ? i : -1)).filter((i) => i >= 0);
  const tenta = (rotulo, i, muda) => { const copia = structuredClone(chamadas); muda(copia); if (!julgaSinais(copia, partidas).length) vivas.push(`${rotulo} ${nomeDoSinal(chamadas[i])} (chamada ${i + 1})`); };
  for (const [k, i] of onde.entries()) {
    tenta('sem', i, (c) => c.splice(i, 1));
    tenta('repetido', i, (c) => c.splice(i, 0, structuredClone(c[i])));
    if (k) tenta('antes da hora', i, (c) => { [c[onde[k - 1]], c[i]] = [c[i], c[onde[k - 1]]]; });
    for (const campo of ['matchEventId', 'eventId']) if (chamadas[i].rota !== 'pick' && chamadas[i].corpo[campo]) tenta(`${campo} solto em`, i, (c) => { c[i].corpo[campo] = 'outra-partida'; });
  }
  return { total: onde.length, vivas };
}
