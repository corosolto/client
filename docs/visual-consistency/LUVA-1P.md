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

- relevo: `_N` (120% na luva e 110% na manga) e só a oclusão do `_ORM`, a 60%;
- painéis: a luminância do `_B` multiplica a cor do time, entre 0,78 e 1,25.

O brilho do `_ORM` ficou de fora. A primeira versão o usava, com os painéis entre 0,55 e 1,6: o
crítico cego viu manchas esbranquiçadas no dorso e o polegar escuro demais.

Só vale para o rig `pistol` (as armas da fábrica). AK e faca têm outras UVs e ficam como estão.
Luva sem dedos (Funkeiros e a de xadrez): o shader reconhece a cor da pele e não aplica nada ali.
Se as texturas não chegarem em 1,5 s, a arma entra com a luva lisa de antes.
`?vmrelevo=0` desliga.

## Couro e tecido

Em 27/12/2026 o juiz cego voltou à mão, que aparece em 20 dos 25 pares: "luva e manga de um
vermelho só, sem couro nem tecido e com os dedos fundidos". O shader passou a separar as partes
pelo cinza do próprio `T_Glove01_B`, lido borrado (viés 2,5 de mip) para não pegar a costura:

| Parte | Cinza médio, em linear | Vira |
|---|---|---|
| Palma | 0,207 | couro |
| Faixa do dedo e lado do polegar | 0,033 | couro, com o canelado apagado |
| Dorso | 0,051 | tecido |
| Tira do punho | 0,057 | tecido |
| Dedo | 0,084 | tecido |

- **Couro** (`COURO_DA_MAO`): filtra a cor do time em 0,86/0,79/0,71 e tem aspereza 0,6.
  Mais quente que isso, o couro da luva clara parecia pele.
- **Canelado** (`FAIXA_DE_COURO`): na textura comprada a faixa do dedo e o lado do polegar são
  malha com riscos paralelos, de 5,5 px em 2048. Como couro brilhante, o juiz cego leu impressão
  digital em 11 pares. Só nela o relevo é lido 1,5 mip acima, e sobra 40% do risco na cor.
- **Brilho do couro** (`FAIXA_DE_COURO`): 85% da força, com 35% da cor da própria luva, no sol e no
  céu. A cor entra dividida pela claridade dela: muda o tom do brilho sem apagar luz.
- **Tecido**: aspereza 0,94 e trama feita no shader, 170 fios por UV na luva e 260 na manga. Ela
  some quando o fio fica menor que o pixel, para não cintilar.
- **Costura**: a diferença entre o `_B` nítido e o borrado escurece o vinco, de 0,7 a 1,5.
- **Sombra entre os dedos**: a oclusão (0,43 na fresta, 0,83 no dorso) entra também na luz direta,
  medida a partir do dorso: só a fresta escurece.
- **Luz devolvida** (`DEVOLVE_DA_MAO`): a luva, sem a pele, sobe 1,24 para compensar couro e fresta.

A pele à mostra da luva sem dedos fica fora de tudo isso. Nenhuma textura nova: memória igual.

## Medida

Contraste local (diferença média para o desfoque de 12 px, 0 a 255), mesma câmera em
`lajes`, 1440×960:

| Região (caixa em pixels) | Antes | Depois |
|---|---|---|
| Manga, SVD (780,640 a 900,820) | 3,1 | 4,4 |
| Luva, Mosin (880,660 a 960,740) | 5,7 | 6,4 |

Couro e tecido, mesma conta e mesma cena em `escadao` de manhã, 1536×1024. Só a luva muda:

| Região (caixa em pixels) | Vinho | Sem dedos | Clara |
|---|---|---|---|
| Luva, revólver 38 (930,890 a 1130,1010) | 5,0 → 8,3 | 6,5 → 9,0 | 4,8 → 7,8 |
| Luva, M4 (975,640 a 1080,740) | 14,7 → 17,2 | 16,4 → 19,2 | 17,8 → 19,8 |
| Luva, AKM (960,660 a 1080,760) | 11,6 → 13,5 | 14,4 → 17,9 | 16,0 → 19,8 |
| Manga, M4 (980,820 a 1110,1000) | 4,1 → 5,7 | 4,1 → 5,1 | 4,1 → 5,6 |
| Manga, AKM (930,850 a 1080,1000) | 3,4 → 5,0 | 2,9 → 3,9 | 3,4 → 4,9 |

Nas caixas da M4 e da AKM entra um pouco de arma e de chão, iguais nas duas fotos. Na luva
clara o couro fica bege: ela era quase branca inteira.

A tabela é da primeira versão do couro, antes de apagar o canelado.

### Claridade

A primeira versão escureceu a mão nas duas qualidades, e a `RBX5` (`render-baixa-check.mjs`) reprovou. Na cena
dela, na baixa, a claridade da arma foi de 50,3 para 37,7. Desligando uma parte por vez, na versão que falhou:

| Parte desligada | Claridade |
|---|---|
| Brilho puxado para a cor da luva | 47,3 |
| Oclusão na luz direta | 41,6 |
| Cor do couro | 40,0 |
| Relevo mais forte | 37,6 |

O brilho era dividido pelo canal mais forte da cor, e na luva vinho isso apagava o verde e o azul. Com o
conserto a cena dá 50,1. Luminância Lab média da mão inteira, manga junto, em `escadao` de manhã:

| Arma e time | Alta, antes → agora | Baixa, antes → agora |
|---|---|---|
| Revólver 38, vinho / clara / sem dedos | 31,9 → 33,6 / 64,1 → 63,6 / 53,0 → 52,9 | 33,2 → 34,9 / 65,7 → 65,4 / 54,4 → 54,4 |
| M4, vinho / clara / sem dedos | 29,0 → 29,2 / 42,5 → 41,9 / 34,0 → 33,2 | 30,1 → 30,3 / 44,3 → 43,8 / 35,3 → 34,5 |
| AKM, vinho / clara / sem dedos | 29,2 → 29,1 / 40,6 → 39,9 / 32,7 → 31,8 | 30,2 → 30,1 / 42,4 → 41,8 / 33,9 → 33,0 |

`mao-nao-escurece`, na régua, cobra essa média pela conta do shader.

Custo, na mesma página e na mesma cena parada, trocando só o material da mão quadro a quadro. M4,
celular deitado (844×390, dpr 2), CPU quatro vezes mais lenta, Mac M4 Pro. Diferença para a luva
antiga: mediana de três rodadas de 70 quadros, menor e maior rodada entre colchetes, em ms:

| Qualidade | Quadro inteiro | Só a placa |
|---|---|---|
| Baixa | 0,00 [-0,20 a 0,10] | 0,08 [0,05 a 0,09] |
| Média | -0,10 [-0,50 a 0,10] | 0,12 [-0,62 a 0,31] |
| Alta | -0,10 [-0,20 a 0,00] | 0,21 [-0,03 a 0,26] |

Na média e na alta a diferença some no ruído. Nenhum celular físico foi medido.

Régua: `npm run eval:vm-relevo-luva`. Ela confere material e shader em Node; não mede pixel.

## Luz da mão

Em 25/12/2026 a luva vinho do Time E aparecia rosa-chiclete com a pistola, na alta e na baixa.
A luz de 1ª pessoa devolvia a cor do atlas mais clara do que ela é. A mão reserva (`arms.glb`, que
hoje só aparece com `?hands=1`) tinha outro defeito: vem acesa por dentro e metálica, e a cor
do time entrava também no brilho próprio, então nenhuma luz da cena a alcançava.

- `LUZ_DA_MAO` (`public/js/vmhands.js`) multiplica a cor de toda mão de 1ª pessoa, igual em todo
  time, rig e qualidade. Ela puxa um pouco para o quente porque a luz da cena é fria.
- A mão reserva perde o brilho próprio, fica fosca e usa a mesma cor de luva do atlas.
- A vitrine da loja tem luz própria e mostra a cor cheia.

Medida, Time E em `escadao` de manhã: vermelho mediano da luva na tela, 0 a 255. No atlas ele é 133.

| Arma e qualidade | Fator 1 (antes) | Fator 0,60 | Fator 0,42 |
|---|---|---|---|
| Pistola, alta | 170 | 141 | 123 |
| M4, alta | 161 | 132 | 114 |
| Pistola, baixa | 165 | 136 | 117 |

O fator escolhido fica entre os dois. Em mapa de exposição alta a luva continua lavada: na Praça dos
Três Poderes HD, pistola na baixa, a mediana foi de 185/90/100 para 148/71/79, menos rosa que antes. A mão e a arma dividem a mesma luz de 1ª pessoa, que é fixa
por mapa: nenhuma das duas escurece ao entrar numa sombra.

Régua: `npm run eval:vm-luz-mao`. Ela confere os materiais reais em Node; não mede pixel.
