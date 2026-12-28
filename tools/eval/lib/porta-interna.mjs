/* O sistema dá porta a partir de 32768 (Linux) ou 49152 (macOS) a qualquer conexão de saída.
   Quem só vai ligar a porta segundos depois precisa de uma fora dessa faixa. */
import net from 'node:net';

const PRIMEIRA = 20000, ULTIMA = 31999;

const livre = (porta) => new Promise((resolve) => {
  const sonda = net.createServer();
  sonda.once('error', () => resolve(false));
  sonda.listen(porta, '127.0.0.1', () => sonda.close(() => resolve(true)));
});

export async function portaInterna(sorteia = Math.random) {
  for (let tentativa = 0; tentativa < 50; tentativa += 1) {
    const porta = PRIMEIRA + Math.floor(sorteia() * (ULTIMA - PRIMEIRA + 1));
    if (await livre(porta)) return porta;
  }
  throw new Error(`nenhuma porta livre entre ${PRIMEIRA} e ${ULTIMA} em 50 tentativas`);
}
