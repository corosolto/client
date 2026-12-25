# Luva e manga em 1ª pessoa

## O defeito

Em 25/12/2026 o crítico cego deu nota 4 às mãos das seis snipers e 9 às da AK: "a mão de
apoio vira uma massa lisa, com dedos fundidos" e "a manga é um tubo comprido e liso".

A causa está em `applyTeamHandMaterial` (`public/js/vmhands.js`): para vestir a cor do time
ele zerava `normalMap`, `roughnessMap` e `aoMap`. O braço da fábrica (`SK_Arms_Mono`) tem
costura, painéis e pregas nessas texturas, e não na malha. A AK escapa porque o rig dela é
outro, com o volume modelado.

## O conserto

A cor continua sendo a do atlas do time. Por baixo dela entram as texturas compartilhadas
`T_Glove01_*` e `T_Cloth01_*`, que o boot já baixava sem usar:

- relevo e brilho: `_N` e `_ORM`;
- painéis: a luminância do `_B` multiplica a cor do time, entre 0,55 e 1,6.

Só vale para o rig `pistol` (as armas da fábrica). AK e faca têm outras UVs e ficam como estão.
Luva sem dedos (Funkeiros e a de xadrez): o shader reconhece a cor da pele e não aplica nada ali.
Se as texturas não chegarem em 1,5 s, a arma entra com a luva lisa de antes.
`?vmrelevo=0` desliga.

## Medida

Contraste local (diferença média para o desfoque de 12 px, 0 a 255), mesma câmera em
`fy_lajes`, 1440×960:

| Região | Antes | Depois |
|---|---|---|
| Manga, SVD | 2,1 | 4,2 |
| Luva, Mosin | 6,7 | 8,3 |

Régua: `npm run eval:vm-relevo-luva`. Ela confere material e shader em Node; não mede pixel.
