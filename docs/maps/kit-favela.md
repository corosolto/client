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
| `kit_favela_aberturas.js` | `aberturaDoKit('janela' \| 'porta' \| 'veneziana' \| 'telha', { grade, comAO, planta })`: profundidade dentro da própria caixa do vão |
| `kit_favela_topo.js` | `Fundicao` (caixa d'água, antena, ferragem, telhado, ar-condicionado, peitoril, toldo, cano, poste, tudo numa malha só), `Fiacao` (fios) e `escorridos` (água embaixo da janela) |
| `kit_favela_varal.js` | `varal(F, fios, a, b)`: corda com barriga, pregador e roupa com dobra |
| `kit_favela_montagem.js` | `montaPecas(mundo, { postes, prende, liga, ... })`: põe tudo isso num mapa pronto. O mapa só diz onde há poste e quais fios ligam o quê |
| `kit_favela_bandeira.js` | `vesteBandeiras(mundo)`: a linha de captura acompanha degrau e rampa; some só o disco de tinta |
| `kit_favela_chao.js` | `chaoDoKit(material, { tipo, planta })` para asfalto, cimento e terra, sem trocar o material do mapa, e `miudezas` (mato, caco, lata, papel e ralo no pé da parede, até 30 cm) |
| `kit_favela_costura.js` | `costuraDoKit({ gasto, chuva, trinca, grade, planta })`: um material só para o mapa que junta as paredes em poucas malhas ou tem casa girada. Cada face diz a matéria (`MATERIA`) e traz as medidas nos atributos `kfFace` e `kfFio`, no lugar do `medeCaixa` |
| `kit_favela_horizonte.js` | `morroDoKit({ planta, picos, pedras, leve })`: encosta, casario, mata e pedra ao longe. As fotos das árvores são as CC0 de `public/models/brasilia-hd/FONTE.md` |
| `kit_favela_leitura.js` | lê o mapa pronto: `lajesLivres`, `vaosDe`, `pisoPerto`, `sondaDe` (o que segura uma peça e se o caminho de um fio está livre) e a altura mínima `ALTURA_LIVRE` |
| `kit_favela_piso.js` | os trechos de chão da costura: asfalto, cimentado, degrau, faixa pintada e quadra. Asfalto e cimentado repetem o trecho de `kit_favela_chao.js`, sem poça |

`molde` serve para casa pronta em GLB: a foto dela diz onde é bloco e onde é tinta,
e o material passa a ser o do kit.

## Enfeite não para bala

As peças do topo não têm corpo. Só entram em laje que ninguém pisa, a 2,3 m ou mais
do piso vizinho, ou rente à parede (peitoril). Fio passa a 2,4 m ou mais.

## Toda peça encosta em algo

Cada peça declara em `apoios` os pontos que precisam tocar parede, laje ou chão, e só
entra se `sondaDe` achar malha visível ali. A caixa do mapa não serve de prova: onde
entra um GLB ela fica invisível, e costuma ser mais alta que a casa desenhada. Fio vai
de pino a pino, de poste ou de braço preso na parede. A régua `npm run eval:kit_apoio`
roda em todo mapa de `VESTIDOS`.

## O que não pode mudar

Colisão, rota, cobertura, bandeira, nascimento e arma no chão. A régua é
`npm run eval:escadao_hd`, com um mutante por cláusula.
