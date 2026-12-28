/* A plataforma do site: liga conta, ranking e medição ao jogo. A página carrega este módulo antes do main.js. */
import { usarHost } from './host.js';
import { medicao } from './host-medicao.js';
import { ranking } from './host-ranking.js';

usarHost({ nome: 'site', medicao, ranking });
