/* Abre o jogo sem o site: põe as telas na página e só então carrega o main.js, que as procura ao iniciar.
   A página usa import map: precisa de Safari 16.4 ou mais novo. */
import { host } from '../js/host.js';
import { CHAVES_DE_TELA } from '../js/rotas.js';

const entrada = new URL(location.href);
const ofertas = new Map(Object.entries({ loja: 'loja', ranking: 'ranking', comunidade: 'social', sobre: 'telas', feedback: 'telas', apoie: 'telas' }));
const oferta = ofertas.get(entrada.searchParams.get('secao'));
if (oferta && !host.oferece(oferta)) {
  for (const chave of [...CHAVES_DE_TELA, 'perfil', 'origem']) entrada.searchParams.delete(chave);
  history.replaceState(null, '', entrada);
}

const poe = async (lugar) => {
  const resposta = await fetch(`jogo/telas/${lugar.dataset.tela}.html`);
  if (!resposta.ok) throw new Error(`tela ${lugar.dataset.tela}: ${resposta.status}`);
  lugar.outerHTML = await resposta.text();
};
/* O aviso mora na página, e não na tela de erro: ela também pode ser a que faltou. */
const avisa = (erro) => {
  document.getElementById('nao-abriu').hidden = false;
  throw erro;
};
Promise.all([...document.querySelectorAll('template[data-tela]')].map(poe)).then(() => import('../js/main.js')).catch(avisa);
