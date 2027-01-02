/* Ficha do mapa: só dado. Mudou aqui, rode `npm run conteudo`. */
export default {
  nome: 'UPA 24h da Treta',
  descricao: 'Pronto-socorro lotado: salas de verdade, corredor em cruz e treta no fluorescente — 100% interno.',
  en: { descricao: 'A packed emergency room: real wards, a cross-shaped corridor and a fight under fluorescent light — fully indoors.' },
  bandeira: true,
  parado: false,
  ordem: 12,
  categorias: ['ARENA', 'COMUNIDADE'], autor: 'Emerson Garrido', data: '13/08/2026',
  passo: 'concrete',
  props: ['upa_maca', 'upa_monitor', 'upa_soro', 'upa_oxigenio', 'upa_biombo', 'upa_longarina', 'upa_cadeira_rodas', 'upa_armario', 'upa_balcao'],
  look: null,   // interno: a cena acende as próprias luminárias
  luz: { piso: 0.85, luzes: 5, limiar: 1.3, contraste: 1.25, mancha: 0.15 },
  arte: ['/posters/3300c39038dd97ad6a20342038c008b0.jpg', '/posters/26268061ca13b4dc4a871c1163cbeb6d.jpg', '/posters/New Project (3).png'],
};
