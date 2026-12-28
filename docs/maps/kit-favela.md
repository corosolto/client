# Kit favela

Peças de aparência para os mapas de favela. Nada aqui sabe em que mapa está: cada
mapa tem um módulo próprio que diz qual material vira o quê. Hoje são dois, ligados
com `?hd=1`: Escadão (`public/js/map_escadao_hd.js`) e Quebrada
(`public/js/map_quebrada_hd.js`).

## Como vestir um mapa

1. `plantaDoMapa(mundo)` tira a altura do piso em volta das paredes. É com ela que
   a sujeira acha o pé da parede, mesmo em escada e laje.
2. `vesteMalhas(mundo, { planta, pisoDe, familiaDe })` percorre as malhas e troca o
   material. O mapa só responde a que família cada malha pertence.
3. Exporte `comKit = embrulha(veste)` e registre o módulo em `VESTIDOS`, no
   `public/js/maps.js`. O embrulho roda antes de a luz ser assada.

| Módulo | O que entrega |
|---|---|
| `kit_favela_base.js` | ruído, planta do mapa, medida da caixa e a emenda no material |
| `kit_favela_veste.js` | `vesteMalhas` (troca o material de cada malha pela família) e `embrulha` (entra na construção do mapa) |
| `kit_favela_paredes.js` | `paredeDoKit('reboco' \| 'bloco' \| 'tijolo' \| 'foto' \| 'concreto' \| 'molde', { cor, tom, junta, gasto, chuva, trinca, comAO, planta })` |
| `kit_favela_aberturas.js` | `aberturaDoKit('janela' \| 'porta' \| 'veneziana' \| 'telha' \| 'alambrado', { grade, comAO, planta })`: profundidade dentro da própria caixa do vão |
| `kit_favela_topo.js` | `Fundicao` (caixa d'água, antena, ferragem, telhado, ar-condicionado, peitoril, toldo, cano, poste, cruzeta, mastro, gancho, tudo numa malha só), `Fiacao` (fios) e `escorridos` (água embaixo da janela) |
| `kit_favela_varal.js` | `varal(F, fios, a, b)`: corda com barriga, pregador e roupa com dobra, entre dois paus ou de parede a parede |
| `kit_favela_corda.js` | `varaisDeRua` (acha as duas paredes da viela e estende a roupa entre elas) e `cordoesDeLuz` (lâmpadas entre dois mastros de laje) |
| `kit_favela_vizinhos.js` | `vizinhosDoKit({ lados, planta })`: muro baixo e fila de casas fora do limite do jogador, para mapa com beira aberta |
| `kit_favela_montagem.js` | `montaPecas(mundo, { postes, prende, liga, ... })`: põe tudo isso num mapa pronto. O mapa só diz onde há poste e quais fios ligam o quê; `extra` recebe as mesmas ferramentas para o que só ele tem |
| `kit_favela_bandeira.js` | `vesteBandeiras(mundo)`: a linha de captura acompanha degrau e rampa; some só o disco de tinta |
| `kit_favela_chao.js` | `chaoDoKit(material, { tipo, planta })` para asfalto, cimento e terra, sem trocar o material do mapa, `tintaNoChao` (faixa e linha de cal gastas) e `miudezas` (mato, caco, lata, papel e ralo no pé da parede, até 30 cm) |
| `kit_favela_costura.js` | `costuraDoKit({ gasto, chuva, trinca, grade, planta })`: um material só para o mapa que junta as paredes em poucas malhas ou tem casa girada. Cada face diz a matéria (`MATERIA`) e traz as medidas nos atributos `kfFace` e `kfFio`, no lugar do `medeCaixa` |
| `kit_favela_horizonte.js` | `morroDoKit({ planta, picos, pedras, leve })`: encosta, casario, mata e pedra ao longe. As fotos das árvores são as CC0 de `public/models/brasilia-hd/FONTE.md` |
| `kit_favela_leitura.js` | lê o mapa pronto: `lajesLivres`, `vaosDe`, `pisoPerto`, `sondaDe` (o que segura uma peça e se o caminho de um fio está livre) e a altura mínima `ALTURA_LIVRE` |
| `kit_favela_objeto.js` | matérias de objeto da costura: lataria gasta, vidro opaco com fundo que anda com o olhar, tábua, muro pintado e tijolo empilhado |
| `kit_favela_piso.js` | os trechos de chão da costura: asfalto, cimentado, degrau, faixa pintada e quadra. Asfalto e cimentado repetem o trecho de `kit_favela_chao.js`, sem poça |

Na costura, cada vértice traz dois atributos. `pincel.quad` escreve e `kit_favela_base.js` lê nesta ordem:

| Atributo | x | y | z | w |
|---|---|---|---|---|
| `kfFace` | metro ao longo da face, a partir do centro | altura na face, a partir do centro | meia largura | meia altura |
| `kfFio` | metro corrido da parede | altura do piso na frente da parede | sorte da casa | matéria (`MATERIA`) |

O desenho da parede segue `kfFio.x`, para continuar na parede vizinha. Borda e vão seguem `kfFace`.

A cadeia do shader escolhe o trecho pelo id de `MATERIA`, e `pincel.quad` recusa a face cuja matéria não está declarada: sem isso, um id vazio viraria outro material em silêncio.

`molde` serve para casa pronta em GLB: a foto dela diz onde é bloco e onde é tinta,
e o material passa a ser o do kit. `foto` serve quando a foto já é boa: ela fica e só
ganha chuva, barro e trinca. `tijolo` é o bloco sem pilar, para casa que já traz o seu.

## Enfeite não para bala

As peças do topo não têm corpo. Só entram em laje que ninguém pisa, a 2,3 m ou mais
do piso vizinho, ou rente à parede (peitoril). Fio passa a 2,4 m ou mais.

## Toda peça encosta em algo

Cada peça declara em `apoios` os pontos que precisam tocar parede, laje ou chão, e só
entra se `sondaDe` achar malha visível ali. A caixa do mapa não serve de prova: onde
entra um GLB ela fica invisível, e costuma ser mais alta que a casa desenhada. Fio vai
de pino a pino, de poste ou de braço preso na parede. A régua `npm run eval:kit_apoio`
roda em todo mapa de `VESTIDOS`. Poste, braço ou cruzeta da lista que não acha apoio
reprova o mapa, com o nome dele em `semAncora`. Fio que uma parede corta conta à parte,
em `cortados`, e não reprova.

## O inimigo tem de aparecer

O kit escurece o pé da parede e o vão sob a casa. Na Quebrada em qualidade baixa a exposição
sobe de 0,62 para 0,84 (`LUZ_BAIXA`) e devolve o contraste entre o personagem e o fundo. Clarear
só a parede do fundo piora: ela se aproxima da cor de quem está na frente. No Escadão, e em alta
nos dois mapas, o contraste já alcança o do mapa sem o kit. A régua é `npm run eval:kit_leitura --
--mapa=quebrada --qualidade=low`; ela abre o navegador e por isso roda à mão.

## O que não pode mudar

Colisão, rota, cobertura, bandeira, nascimento e arma no chão. As réguas são
`npm run eval:escadao_hd` e `npm run eval:quebrada_hd`, com um mutante por cláusula. As
duas usam `tools/eval/lib/kit-no-mapa.mjs`: mapa novo escreve só a ficha dele.
