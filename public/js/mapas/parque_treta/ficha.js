/* Ficha do mapa: só dado. Mudou aqui, rode `npm run conteudo`. */
export default {
  nome: 'Parque da Treta',
  descricao: 'Um parque de diversões em guerra de confete: carrossel no centro, roda-gigante, castelo colorido e três rotas de ataque.',
  en: { descricao: 'An amusement park in a confetti war: carousel at the center, ferris wheel, colorful castle and three attack routes.' },
  bandeira: true,
  parado: true,
  categorias: ['ARENA', 'COMUNIDADE'], autor: 'Ubiracy Santos', data: '17/08/2026',
  passo: 'grass',
  props: ['parque_coreto', 'roda_gigante_roda', 'roda_gigante_base', 'carrossel', 'barraca_quermesse', 'predio_artdeco'],
  ambience: ['rat', 'pigeonGround', 'dog', 'parrot'],
  look: {   // Madureira no fim de tarde: sol baixo, céu roxo e sombras longas
    sky: '/img/textures/sky_parque.webp',
    horizonte: 0x7b739a,   // look-horizonte.py sobre sky_parque.webp (banda 498-510 de 1024)
    zenite: 0x193660,
    sol: { cor: 0xffc890, i: 1.75, pos: [-38, 16, -8] },
    hemi: { ceu: 0xd9c2e0, chao: 0x4f4034, i: 1.0 },
    neblina: { d: 0.0075, solDir: [-38, 16, -8], forca: 0.88 },
    grade: { exposicao: 1.42, piso: 0.0050, expAces: 1.52 },
  },
  luz: { piso: 0.3, contraste: 1.25 },
};
