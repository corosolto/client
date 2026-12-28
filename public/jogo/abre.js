/* Abre o jogo sem o site: põe as telas na página e só então carrega o main.js, que as procura ao iniciar.
   Sem await no topo do módulo: o Safari 14 rejeita. */
const poe = async (lugar) => {
  const resposta = await fetch(`jogo/telas/${lugar.dataset.tela}.html`);
  if (!resposta.ok) throw new Error(`tela ${lugar.dataset.tela}: ${resposta.status}`);
  lugar.outerHTML = await resposta.text();
};
Promise.all([...document.querySelectorAll('template[data-tela]')].map(poe)).then(() => import('../js/main.js'));
