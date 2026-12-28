/* Abre o jogo sem o site: põe as telas na página e só então carrega o main.js, que as procura ao iniciar.
   A página usa import map: precisa de Safari 16.4 ou mais novo. */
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
