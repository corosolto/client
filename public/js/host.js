/* Contrato entre o jogo e a plataforma que o hospeda (ADR 0010). O jogo avisa e pergunta por `host`;
   sem plataforma cada resposta é neutra e a partida solo funciona sem rede. */
const secao = (metodos) => Object.freeze(metodos);

/* O nome dos parâmetros é a documentação de cada método. */
export const HOST_VAZIO = Object.freeze({
  nome: 'vazio',
  medicao: secao({
    ligar(jogo) {},
    marco(passoDaAbertura) {},
    contou(eventoSemIdentificador) {},
    entrouNoLobby() {},
    escolheu(tipo, chave) {},
    escolhasDaPartida(lista) {},
    partidaAbrindo({ continua, contexto } = {}) {},
    partidaComecou({ continua, mapa, modo, online } = {}) {},
    partidaTerminou({ venceu, mapa, modo, online } = {}) {},
    partidaFechada() {},
    partidaAbandonada({ contaNoFunil } = {}) {},
    semPartida() {},
    entrouNaSala({ map, mode } = {}) {},
    quadrosDeTreino(lote) {},
    conviteDeLogin(passo, dados) {},
  }),
});

export const host = { ...HOST_VAZIO };

/* A plataforma preenche o que tem. Nome fora do contrato é erro na abertura, não silêncio na partida. */
export function usarHost({ nome, ...secoes }) {
  for (const [qual, metodos] of Object.entries(secoes)) {
    const vazia = HOST_VAZIO[qual];
    if (!vazia || typeof vazia !== 'object') throw new Error(`host: seção desconhecida "${qual}"`);
    for (const metodo of Object.keys(metodos)) if (!(metodo in vazia)) throw new Error(`host: ${qual}.${metodo} não está no contrato`);
    host[qual] = secao({ ...vazia, ...metodos });
  }
  host.nome = nome || 'sem nome';
}
