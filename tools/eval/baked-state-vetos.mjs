import { RIG_VETOS } from './baked-states-metrics.mjs';

/* Estado que passa a regra do QA, mas reprova uma régua do jogo. O importador e
   a régua consomem este catálogo único; a evidência gerada não pode inventar vetos. */
export const RUNTIME_VETOS = Object.freeze({
  'canarinho/idle1h': 'eval:postura COTOVELO=41.8° (faixa 55°–150°) com pistol/knife',
  'barbudo/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 26.4/15.7→24.0/15.5 cm',
  'blackmetal/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 24.5/14.2→20.0/13.8 cm',
  'bonzo/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 24.8/13.0→19.1/12.2 cm',
  'boto/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 21.5/10.6→19.6/10.4 cm',
  'cadequinha/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 25.1/12.9→20.4/12.1 cm',
  'caipora/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 21.5/11.0→19.8/10.7 cm',
  'caminhoneiro/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.3/12.5→20.7/12.4 cm',
  'capitao/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.7/11.8→21.0/11.5 cm',
  'clubber/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.5/10.7→20.3/10.3 cm',
  'coach/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 22.1/11.7→19.9/11.5 cm',
  'criarj/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.3/11.0→20.6/10.9 cm',
  'curupira/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 19.8/8.9→17.9/8.7 cm',
  'deputado/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 22.7/12.1→20.3/11.8 cm',
  'doutora/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.8/12.1→21.0/11.1 cm',
  'farialimer/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.1/11.8→20.2/11.5 cm',
  'fluxo/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 22.8/11.0→19.5/10.7 cm',
  'juiz/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 24.2/14.0→21.7/13.8 cm',
  'julia-zanatta/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 22.5/10.5→19.1/10.2 cm',
  'metaleiro/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.2/10.8→20.0/10.4 cm',
  'mistico/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 24.5/12.0→19.8/11.2 cm',
  'ostentacao/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.8/12.1→20.4/11.6 cm',
  'pagodeiro/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.3/11.9→20.1/11.6 cm',
  'professor/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.9/12.6→21.0/12.4 cm',
  'raul/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.5/10.9→20.2/10.5 cm',
  'saci/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 22.5/11.9→19.7/11.8 cm',
  'skatista/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.5/11.0→19.7/10.5 cm',
  'trapfunk/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 20.2/10.0→18.6/9.8 cm',
  'zumbi/idle': 'eval:tpanim3p AN1 pente→mão idle/recarga 23.3/11.7→20.6/11.6 cm',
  'esquerdomacho/death': 'eval:death-camera-consistency mutante olho-vivo sobrevive com o death assado (DC2-THIRD/SHOULDER-CORPO-ENQUADRADO: 0 de 2 clausulas acendem)',
  'ministro/idle': 'eval:select dívida piora 1.261/135.7→1.295/153.7',
  'marina-silva/idle': 'eval:select dívida piora 0.948/89.5→0.989/97.2',
  'esbirro/idle': 'eval:select dívida piora 0.738/43.6→0.746/49.7',
  'gotinha/idle': 'eval:select dívida piora 0.67/38.4→0.734/48.4',
  'oakley/idle': 'eval:select dívida piora 0.544/44.5→0.686/48.4',
  'proerd/idle': 'eval:select dívida piora 0.581/30.3→0.742/42.6',
  'reggae/idle': 'eval:select dívida piora 0.46/26.9→0.563/30.6',
  'bombado/idle': 'eval:select dívida piora 0.548/28.7→0.609/25.8',
  'padata/idle': 'eval:select 0.552/40.2 > teto 0.675/23.6',
  'mst/idle': 'eval:select 0.647/29.4 > teto 0.675/23.6',
  'et/idle': 'eval:select 0.607/29.2 > teto 0.675/23.6',
  'titica/idle': 'eval:select 0.644/28.7 > teto 0.675/23.6',
  'jozo/idle': 'eval:select 0.467/26.2 > teto 0.675/23.6',
  'funkraiz/idle': 'eval:select 0.424/23.8 > teto 0.675/23.6',
  'hipster/idle': 'eval:select 0.617/23.7 > teto 0.675/23.6',
  'mandrake/idle': 'eval:select referência do teto: o idle assado baixa o teto global 0.675/23.6 → 0.545/17.5 e reabre a dívida do elenco',
  'pagodeiro/idle1h': 'eval:select referência do teto: o idle1h assado baixa o teto global 0.675/23.6 → 0.545/17.5 e reabre a dívida do elenco',
  ...RIG_VETOS,
});

/* Estado que a regra mantém só por esticamento e que o dono aceitou trocar: o inverso do veto.
   O importador e a régua consomem este catálogo; sem entrada aqui, a regra decide. */
export const ACEITES_DO_DONO = Object.freeze({
});
