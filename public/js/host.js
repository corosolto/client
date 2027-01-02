/* Contrato entre o jogo e a plataforma que o hospeda (ADR 0010). O jogo avisa e pergunta por `host`;
   sem plataforma cada resposta é neutra e a partida solo funciona sem rede. */
const secao = (metodos) => Object.freeze(metodos);
const some = (botao) => { botao?.classList.add('hidden'); };

/* As partes do lobby que são da plataforma: o anúncio do passe devolve o que abriu, ou nada. */
const LOBBY_VAZIO = Object.freeze({
  placar: secao({ montar() {} }),
  passe: secao({
    estado() { return null; },
    async pronto() {},
    aoMudar(fn) {},
    abrir() {},
    async anunciar({ seguir } = {}) { return null; },
    ligarFesta() {},
    liberarFesta() {},
  }),
  vitrine: secao({
    skins() { return { itens: [], saldo: null }; },
    abrir(skin) {},
  }),
});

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
  }),
  ranking: secao({
    ligar(jogo) {},
    partidaAberta() {},
    /* `local`: o nick vale neste navegador, mas nenhum servidor confirmou nada. */
    async registrar({ nick, redes, saveSocials, clearSocials } = {}) { return { ok: true, nick, local: true }; },
    async cla() { return null; },
    async enviarFoto(nick, imagem) { return null; },
    semente() { return ''; },
    reenviar() {},
    async partidaTerminou(partida) {},
    partidaAbandonada(partida, { fechando } = {}) {},
    preparar() {},
    mostrar(caixa, { nick } = {}) {},
    mostrarNoHub(caixa, { abrirPerfil } = {}) {},
  }),
  conta: secao({
    iniciar({ semConvite, aoAbrir, aoTrocar } = {}) {},
    presente() {},
    contouPartida() {},
    async mostrarPreferencias(caixa) {},
    async enviarOpiniao({ email, newsletter, message, map, version } = {}) { return null; },
  }),
  /* Sem plataforma não há para onde mandar o link: o botão some. */
  social: secao({
    compartilharPartida(botao, partida) { some(botao); },
    compartilharResultado(botao, dados, aoCompartilhar) { some(botao); },
    compartilharRanking(botao) { some(botao); },
    compartilharSala(botao, { convite, url } = {}) { some(botao); },
    origemCompartilhamento() { return ''; },
  }),
  api: secao({
    url(caminho) { return ''; },
    buscarComRetry(url, opcoes, retry) { return null; },
  }),
  identidade: secao({
    anonId() { return ''; },
    token() { return null; },
    sessaoId() { return ''; },
    uuid() { return ''; },
  }),
  midia: secao({
    girar(avancar, visivel) { return () => {}; },
  }),
  loja: secao({
    async iniciar({ semConvite, aoEquipar, aoMudar } = {}) {},
    async pronta() {},
    skin(personagem) { return null; },
    pintura(arma) { return null; },
    luva() { return null; },
    oculos() { return null; },
    pacote() { return null; },
    apresentaSkin(skin, personagem) { return null; },
    apresentaPintura(arma, pintura) { return null; },
    armario() { return []; },
    async equipar(skin) { return false; },
    async desequipar() { return false; },
  }),
  passe: secao({
    iniciar({ semConsulta, aoMudar } = {}) {},
    travado(personagem) { return Boolean(personagem?.passe); },
    nivel(personagem) { return personagem?.passe?.level || null; },
  }),
  mapas: secao({
    partidasPorMapa() { return null; },
  }),
  /* Telas que só existem com a plataforma, na forma { nome: ligar }. */
  telas: secao({
    async doMenu() { return {}; },
    async doLobby() { return LOBBY_VAZIO; },
  }),
});

const oferecidas = new Set();
const conhece = (qual) => qual !== 'nome' && Object.prototype.hasOwnProperty.call(HOST_VAZIO, qual);

export const host = {
  ...HOST_VAZIO,
  /* Para a tela saber o que mostrar: a plataforma entregou esta seção? */
  oferece(qual) {
    if (!conhece(qual)) throw new Error(`host: seção desconhecida "${qual}"`);
    return oferecidas.has(qual);
  },
};

/* A plataforma preenche o que tem. O que foge do contrato é erro na abertura, não silêncio na partida. */
export function usarHost({ nome, ...secoes }, { estrito = false } = {}) {
  for (const [qual, metodos] of Object.entries(secoes)) {
    if (!conhece(qual)) throw new Error(`host: seção desconhecida "${qual}"`);
    for (const [metodo, fn] of Object.entries(metodos)) {
      if (!Object.prototype.hasOwnProperty.call(HOST_VAZIO[qual], metodo)) throw new Error(`host: ${qual}.${metodo} não está no contrato`);
      if (typeof fn !== 'function') throw new Error(`host: ${qual}.${metodo} não é função`);
    }
  }
  if (estrito) {
    for (const [qual, padroes] of Object.entries(HOST_VAZIO)) {
      if (!conhece(qual)) continue;
      for (const metodo of Object.keys(padroes)) {
        if (!Object.prototype.propertyIsEnumerable.call(secoes[qual] ?? {}, metodo)) {
          throw new Error(`host: ${qual}.${metodo} é obrigatório em modo estrito`);
        }
      }
    }
  }
  for (const [qual, metodos] of Object.entries(secoes)) {
    host[qual] = secao({ ...HOST_VAZIO[qual], ...metodos });
    oferecidas.add(qual);
  }
  host.nome = nome || 'sem nome';
}
