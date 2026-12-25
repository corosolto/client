# Kit favela

Peças de aparência para os mapas de favela. Nada aqui sabe em que mapa está: cada
mapa tem um módulo próprio que diz qual material vira o quê. O primeiro é o
Escadão (`public/js/map_escadao_hd.js`), ligado com `?hd=1`.

## Como vestir um mapa

1. `plantaDoMapa(mundo)` tira a altura do piso em volta das paredes. É com ela que
   a sujeira acha o pé da parede, mesmo em escada e laje.
2. Para cada malha, `medeCaixa(malha.geometry)` guarda o tamanho da caixa, e o
   material dela é trocado pelo do kit.
3. Registre o módulo em `VESTIDOS`, no `public/js/maps.js`. O embrulho `comKit` roda
   antes de a luz ser assada.

| Módulo | O que entrega |
|---|---|
| `kit_favela_base.js` | ruído, planta do mapa, medida da caixa e a emenda no material |
| `kit_favela_paredes.js` | `paredeDoKit('reboco' \| 'bloco' \| 'concreto' \| 'molde', { cor, tom, gasto, chuva, trinca, comAO, planta })` |

`molde` serve para casa pronta em GLB: a foto dela diz onde é bloco e onde é tinta,
e o material passa a ser o do kit.

## O que não pode mudar

Colisão, rota, cobertura, bandeira, nascimento e arma no chão. A régua é
`npm run eval:escadao_hd`, com um mutante por cláusula.
