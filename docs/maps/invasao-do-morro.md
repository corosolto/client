<!-- spec:mapa -->
# Invasão do Morro

> Planta A, "Três Subidas", com luz de fim de tarde. Esta é a etapa 1: jogável, em volumes simples. Fica na oficina
> (`?oficina=1&map=invasao_morro`). As medidas de hoje saem de `npm run eval:invasao_morro`; aqui ficam os limites e o porquê.

## Local real

Nenhum. É um morro inventado do Rio, montado com o que se repete em muitos: escadaria pública, rua estreita, beco, laje,
quadra, viaduto no pé e mar ao longe. Não usa nome de comunidade, não recria operação policial e não mostra vítima,
sangue, facção, brasão nem marca. A sátira fica nos personagens e no blindado de sucata.

## Layout

- Caixa de 68 × 124 m em cinco níveis: 0, 4,4, 8,8, 13,2 e 17,6 m. As lajes ligadas ficam a 11,8 m.
- A polícia nasce sob o viaduto, no asfalto. O morro nasce no barracão do alto, que abre para a frente e, por uma porta de
  2,4 m, para o lado do beco de cima.
- Três subidas: a Escadaria, a mais curta e exposta; a Rua do blindado, com curva; e os Becos e lajes, com desnível.
- As três passam pelo largo da quadra: escadaria e rua pelo chão, lajes por cima.
- Bandeiras: BAR e MOTO a 4,4 m, QUADRA a 8,8 m, LAJE e CAIXA a 13,2 m.
- Tudo é dado em `public/js/map_invasao_morro_planta.js`: casa, muro, escada, laje e objeto. A colisão lê a tabela, não a
  malha, então a etapa 2 troca o volume pela peça final sem mexer em colisão, rota ou bandeira.
- Os nascimentos são uma lista por lado em `map_invasao_morro_jogo.js`. Um terceiro lado entra como mais uma chave.
- A oeste, onde pode abrir uma terceira entrada, o casario de fundo é uma malha separada (`invasao-longe-casario-oeste`), sem
  colisor. A casa azul da curva e o bloco atrás dela têm linha própria na tabela, com nome.

## Luz

- Sol a 24° de altura e azimute 274°, tirado da sombra das artes. Só parte do chão das rotas pega sol; a sombra lê pela
  luz do céu e pelo rebote do sol, que o motor mede no volume do mapa (`luz-global.js`).
- O céu é um véu claro, gerado por `tools/invasao-morro-ceu.py` com o sol na mesma direção. A procedência está em
  `public/img/FONTE.md`.

## Casas

- Parede, janela, porta e telha são o kit favela (`docs/maps/kit-favela.md`), numa malha por faixa do morro. A tabela da
  planta dá a cor de cada casa, medida na arte; tijolo sem reboco só onde a arte mostra.
- Janela e porta têm moldura de massa para fora da parede, com a folha no fundo. Tudo que sai mais de 12 cm fica acima da
  cabeça e é só desenho: o corpo continua o da tabela.
- Os dois portões de enrolar da entrada oeste (`PORTOES`) já estão na casa azul da curva, fechados e só em desenho.

## Chão

- Asfalto remendado na avenida e na rua, cimentado nos largos e no alto, degrau gasto no meio e sujo no canto. A linha
  branca da rua é uma tira do próprio piso, não uma face por cima.
- A quadra é uma face só: linhas, desgaste e borda saem da medida dela, com o centro como origem.
- A rachadura é uma rede de placas calculada no lugar, sem desenho que se repete; a trinca do kit não entra neste piso.
- Sem poça: água pede reflexo, e o chão divide o material com as paredes.

## Cobertura (cover)

- Ônibus na saída da polícia, muro pintado na saída do morro e o blindado parado na subida da rua.
- Nas lajes, muretas altas do lado da quadra e baixas na laje oeste, por onde a polícia sobe.
- Dois tapumes na avenida fecham as pontas por onde a zona de nascer da polícia era vista.

## Peças

- Cada peça grande é malha de código (`map_invasao_morro_pecas.js`) que enche a caixa de `MEDIDAS`. A caixa segura o corpo e a
  peça para o tiro; friso, vidro e ferragem são só desenho. Tudo entra nas malhas da costura, sem desenho nem arquivo a mais.
- O vidro é opaco e finge a profundidade no material: quem se esconde atrás de um carro continua escondido.
- Ônibus e blindado sem marca, letreiro nem número.
- O galpão do morro tem balcão com engradados, mural geométrico sem letra e viga por baixo do zinco. O viaduto ganhou longarina.
  Viga nenhuma fica a menos de 4 m do piso.
- Mesa, sofá, sinuca, tijolos e sacos de areia ficam em `map_invasao_morro_moveis.js`; as medidas são as de antes.
- Carro e perua ficam em `map_invasao_morro_carros.js`, sem marca e com a placa em branco.
- As casas de fora da arena têm vão, laje e reboco sorteados por casa, e a serra da baía é pedra e mata no material
  (`map_invasao_morro_longe.js`).
- Fio, varal, antena, ferragem, ar-condicionado, relógio de luz e cano são as peças do kit favela, escolhidas em
  `map_invasao_morro_miudos.js`: só entram onde a planta tem parede ou laje. O varal vai de parede a parede sobre a rua, ou fica
  em laje aonde ninguém chega. M18 confere o apoio e M19, a altura livre: 2,3 m para a peça e 2,4 m para o fio.
- O zinco tem beira, caibro e pau até a telha.

## Linhas de visão

- Nenhuma linha de tiro livre acima de 85 m, e os nascimentos não se enxergam.
- Duas casas-ponte, um puxadinho e as caixas do barracão do alto cortam as linhas compridas.
- Sol a oeste, azimute 274° e altura 24°. Os times se enfrentam no eixo norte e sul, então o sol fica de lado para os dois.
  Entre 12° e 21° de altura, quase todas as direções testadas põem o sol na mira de um dos times.

## Referências

Artes, guias e a lista com autor e licença ficam fora do repositório, com a frente de concepção. Nada delas entra no jogo:
todo volume e toda cor desta etapa saem de código.

## Régua de aceite

- Escadaria entre 23 e 27 s; as outras duas rotas entre 32 e 37 s, a 5,35 m/s.
- A polícia chega à QUADRA de 1 a 3 s antes do morro.
- Nenhum degrau acima de 0,30 m e nenhuma rampa acima de 33°. As escadas seguem o teto do Escadão, 35,9°.
- Robôs dos dois times completam as três rotas, nos dois sentidos, sem travar.
- Com robôs iguais, cada lado vence entre 45% e 55%. É proposta: `npm run bot:invasao_morro` mede e não entra em portão.

## O que mudou da planta aprovada

- Três casas ficaram mais altas: pulando, chegava-se ao telhado delas e dali para fora do mapa.
- Três casas do pátio da caixa ganharam parede até a rua, porque sobrava uma fresta de 1 m.
- Mureta na beira da rua de cima, sobre um telhado 1,16 m abaixo.
- Muretas das lajes viradas para a quadra subiram de 0,95 para 1,95 m. O trecho da LAJE ficou com 1,55 m: dali ainda se vê
  o mar, mas para atirar na quadra é preciso pular. A da passarela e a da laje leste, também viradas para a quadra, foram
  de 1 para 1,55 m. A da laje oeste baixou de 1 m para 0,5 m.
- Um vão ao lado da escada das lajes foi fechado: robô entrava nele e não saía.
- Caixas do barracão do alto mais altas, para cortar uma linha de 85,7 m.
- Muro no topo da escadaria alta, verga no pé dela e no da escada das lajes, e parede nos dois lados da alta, contra o tiro
  de cima para baixo.
- Cinco muros a mais no largo da quadra, um muro e um caixote mudados de lugar, onde a polícia mais morria.
- Bandeira QUADRA 3,4 m mais perto do meio da quadra.
- Dois tapumes na avenida.
- Vagas de nascer alguns metros para o lado da saída.
- Porta de 2,4 m na parede leste do barracão. O mural deixa a frente em dois vãos, e a faixa de 6 m da saída mais curta
  fechava o do leste: sobrava uma rota separada até BAR, MOTO e QUADRA. `map-check.mjs` pede duas.
- Vagas do alto 0,6 m para a frente: duas ficavam a menos de 1,20 m da parede do fundo.
- Bandeira QUADRA mais 1 m para nordeste: MOTO, QUADRA e LAJE estavam quase em linha, com 3,83 m de altura no triângulo.
- Mureta de 0,5 m na beira dos telhados sobre a quadra e de 1 m no canto da laje leste, onde se caía de 3 m sem guarda.
- Cada vaga olha para o pé de uma subida, com 8 m de caminho livre na frente. As da polícia recuaram 1 m e duas barreiras de
  concreto saíram da frente delas. Nenhuma olha para a escadaria: ali fica o ônibus, que corta a linha de tiro da base.
