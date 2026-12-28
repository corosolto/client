/* A plataforma do site: liga conta, ranking e medição ao jogo. A página carrega este módulo antes do main.js. */
import { usarHost } from './host.js';
import { medicao } from './host-medicao.js';
import { ranking } from './host-ranking.js';
import { conta, social } from './host-conta.js';
import { loja, passe } from './host-loja.js';

/* Telas do menu Treta Pop: loja, perfil e resenha. Baixam só quando a interface sobe. */
const TELAS = {
  loja: () => import('./tp/loja.js'),
  perfil: () => import('./tp/perfil.js'),
  social: () => import('./tp/social.js'),
};

export const telas = {
  async doMenu() {
    const prontas = await Promise.all(Object.entries(TELAS).map(async ([nome, baixa]) => [nome, (await baixa()).ligar]));
    return Object.fromEntries(prontas);
  },
};

usarHost({ nome: 'site', medicao, ranking, conta, social, loja, passe, telas });
