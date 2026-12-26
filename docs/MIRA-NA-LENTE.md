# Mira na lente

Com arma de luneta, a arma vem ao olho e só a lente amplia. O resto do mundo continua aberto em volta.
Arma de mira de ferro sobe no mesmo tempo e pelo mesmo caminho, sem lente.
`?lente=0` volta à máscara de tela cheia e à subida de 0,11 s. Código em `public/js/mira-lente.js` e `public/js/data/oticas.js`, chamado por
`game.js` e `authoredvm.js`; régua `npm run eval:miralente`.
O `main.js` só baixa o módulo ao abrir a partida, como faz com a câmera de 3ª pessoa: o boot está perto do teto de
`eval:bootorcamento`. Se o módulo não descer, fica a máscara.

## De onde saem os números

O pedido do dono veio com um vídeo de 45 s, 1920×1080 a 60 quadros por segundo. O vídeo não entra no repositório; fica em
`_artifacts/mira-na-lente-20261225/`.

| O que | Referência | Onde medir no vídeo | Jogo |
|---|---|---|---|
| subida até o olho | 0,30 s | 12,33 s a 12,63 s | `SOBE_S` |
| diâmetro da lente | 40% da altura | 37,00 s, 435 px de 1080 | `FRACAO` |
| arma no coice | 13% a 19% maior | 37,12 s e 37,23 s | `COICE` |
| volta do coice | 5 quadros | 37,12 s a 37,20 s | `COICE_TAU` |
| tela coberta na subida | até 25% | 12,59 s, contando arma e lente | corte da ML11 |

A nossa lente é um pouco maior que a da referência, 46%, porque os alvos do jogo ficam mais longe. No celular ela ocupa
62% do menor lado, o mesmo tamanho da abertura da máscara antiga.

## O que ela faz

- **Ótica do modelo.** Cada arma tem na ficha onde ficam a ocular e a objetiva. A arma sobe até a ocular ficar no centro
  da tela. No caminho ela passa de lado: vê-se o tubo antes de se ver por ele.
- **Borda escura.** A janela da lente abre do lado para onde o tubo aponta. Com o tubo torto a lente fica preta.
- **Imagem.** Uma segunda câmera, no mesmo lugar e na mesma direção da câmera do jogador, desenha num alvo quadrado de até
  512 px (320 no celular e na qualidade baixa). O aumento é o mesmo que a máscara tinha em cada arma.
- **Retículo.** Ele é desenhado no centro da tela, que é por onde a bala sai, e não no vidro. Quando a arma balança ou dá
  coice, o vidro se mexe e o retículo fica no alvo.
- **Depois do tiro.** AWP e Mosin saem da luneta a cada tiro. A lente fica no olho por `SEGURA_S` para o coice aparecer.
- **Terceira pessoa.** A câmera entra na cabeça e dali em diante é a mesma lente.
- **Sinal para o quadro.** `scene.userData.mira = { f, lente }`: `f` vai de 0 (quadril) a 1 (no olho) e `lente` é a malha
  do vidro, ou `null` na mira de ferro. Quem desfoca o corpo da arma lê isso.

## Mira de ferro

- A arma passa de lado girando em volta da **alça**, que já está na linha de visão. Girar em volta da origem do modelo
  não serve: na AK a origem é o próprio olho, e a caixa da arma atravessava a câmera no meio da subida.
- A pose final é a de antes. A linha de mira de cada arma continua sendo a do `vmconfig.js`.
- Quem solta o botão no meio da subida volta do ponto em que a arma está.

## O que não muda

- Dano, dispersão, cadência, coice da câmera e bots. A precisão fecha no tempo de antes, e não quando a arma chega ao
  olho: na luneta, no instante em que o jogador mira; na mira de ferro, com o zoom. A sensibilidade é a de antes. A régua
  compara quadro a quadro com `?lente=0`, inclusive a direção da bala.
- **Mosin.** O modelo de 1ª pessoa dela não tem luneta, só alça e massa. Ela fica com a máscara até ter uma.

## Limites

- A lente desenha o mundo uma segunda vez, sem redesenhar as sombras. O custo medido, com o método, está no PR.
- A imagem da lente não passa pelo pós-processamento antes de entrar no quadro: ela recebe o brilho e a cor junto com o
  resto da tela.
- Se o GLB de uma arma mudar, a régua reprova quando a luneta sair do lugar, mas só na máquina que tem os GLB privados.
