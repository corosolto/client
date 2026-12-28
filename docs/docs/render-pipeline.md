---
id: render-pipeline
title: Pipeline de render
sidebar_label: Pipeline de render
sidebar_position: 11
description: De onde vem a luz do jogo, em que ordem os passes rodam, quanto custam e como desligar cada um.
---

# Pipeline de render

O render é do motor, não do mapa: todo mapa, personagem e arma passa pelos mesmos materiais e pelos
mesmos passes. O mapa só escolhe céu, sol e, quando precisa, um ajuste em `POR_MAPA`
(`public/js/luz-global.js`). Uma versão alternativa do mesmo mapa põe o ajuste dela em
`mundo.ajusteLuz`, com as mesmas chaves.

## A ordem do quadro

| # | Etapa | Arquivo | O que faz |
|---|---|---|---|
| 0 | Luz do céu e rebote do sol | `luz-global.js` | Uma vez por mapa, atrás da tela de carregamento, assada na placa num volume 3D |
| 1 | Mundo | `bloom.js` | Desenha a cena em luz linear, com 2 amostras por ponto quando há quadro acumulado e até 4 sem ele; sombra do sol com penumbra que abre com a distância |
| 2 | Máscara de personagem | `bloom.js` | Marca quem é personagem, para o brilho e os filtros não encobrirem o inimigo |
| 3 | Luz de tela | `luz-de-tela.js` | Oclusão nos cantos, sombra de contato (cada pé tapa a luz do chão), sol na poeira e reflexo do que está na tela, que entra no lugar do céu refletido e ondula no chão molhado |
| 4 | Quadro acumulado | `luz-de-tela.js` | Suavização temporal e, na saída, borrão de movimento da câmera |
| 5 | Olho | `luz-de-tela.js` | Mede a claridade na placa e puxa a exposição devagar |
| 6 | Mão e arma | `bloom.js` | Entram depois do quadro acumulado: nunca borram nem deixam rastro |
| 7 | Brilho, tom, borda da arma | `bloom.js` | Bloom, curva AgX, contraste e cor, suavização só nos pontos da arma e, com a luneta no olho, a arma fora de foco |

## A luz assada

O céu é um panorama em luz de cena, feito de foto HDRI por `tools/ceu-hdri.py`. O disco do sol sai da
imagem porque quem o desenha é a luz direcional do mapa. Ao abrir o mapa, a placa mede de 40 direções
quanto céu cada célula do volume enxerga, fotografa a cena do ponto de vista do sol e devolve a cor de
cada superfície iluminada para as células vizinhas. É isso que escurece o interior e tinge a parede
com a cor do chão.

Mapa que já traz a própria luz assada em textura (`assado: true` em `look.js`) pula o volume e mantém o
próprio tom. Ali entram só sombra, luz de tela e quadro acumulado.

A luneta é outra câmera na mesma cena: o `bloom.js` liga a luz assada também para ela. Água e poeira são cor de
tela, então recebem o inverso da exposição da cena.

## Qualidade baixa (celular)

O celular e o computador modesto entram na qualidade baixa sozinhos, e ela não tem passe de tela. `luz-direta.js` leva a
mesma luz para lá, sem alvo extra nem custo por quadro além de ler as texturas:

- o volume é assado igual, com 24 direções e sombra de 512 em vez de 40 e 1024;
- a sombra do sol é desenhada uma vez, do tamanho do mapa, e vale a partida toda; personagem continua com a sombra
  redonda no pé;
- o olho mede a claridade uma vez, de dez pontos por onde se joga, e a exposição fica nesse valor;
- curva de tom, contraste e tinta entram dentro do próprio material, e a névoa e o céu passam pela mesma curva.
- a foto do sol e a medida do olho são desenhadas com os programas da tela, e o cenário do menu com os da partida: sem
  isso cada material era compilado duas vezes, e a Loja levava mais 9 s para abrir.

Ficam de fora o que precisa de passe de tela: oclusão fina, sombra de contato, reflexo da parede na poça, quadro
acumulado e borrão. `?direta=0` volta à qualidade baixa antiga.

## Relevo nos materiais antigos

`relevo.js` dá relevo e rugosidade a material que só tem cor, tirando os dois da própria textura. Material
que já traz mapa de normal ou de rugosidade fica como está. No chão de mapa urbano ele também abre poças
(`molhado`) e quebra a repetição da textura com manchas largas (`mancha`).

## Parede de costas para o rebote

O volume guarda a luz em harmônicos de primeira ordem. Onde quase toda a luz vem de um lado, a face oposta dá conta
negativa e fica preta. `verso` (em `luz-global.js`, por mapa) garante a ela uma fração da luz média do lugar; o padrão é
zero, e nenhum outro mapa muda.

## Desligar uma peça

Serve para comparar antes e depois na mesma página e para achar a culpada de um defeito.

| Chave | Desliga |
|---|---|
| `?gi=0` | Tudo que está nesta página: volta ao render antigo |
| `?direta=0` | A luz do mapa na qualidade baixa |
| `?tela=0` | Luz de tela e quadro acumulado |
| `?taa=0` | Quadro acumulado e borrão |
| `?borrao=0` | Só o borrão de movimento |
| `?olho=0` | Exposição automática |
| `?foco=0` | Desfoque da arma com a luneta no olho |
| `?lg=nome:valor,…` | Ajusta um número da luz assada (`sol`, `ceu`, `rebote`, `piso`, `luzes`, `cinza`, …) |
| `?lt=nome:valor,…` | Ajusta um número da luz de tela (`ao`, `contato`, `ar`, `espelho`, …) |

Quem pede menos movimento no sistema (`prefers-reduced-motion`) joga sem o borrão.

A [escada de qualidade](https://github.com/corosolto/client/blob/main/public/js/qualidade-adaptativa.js)
desliga nesta ordem quando o quadro passa do orçamento: as amostras, a luz de tela, a resolução, o quadro
acumulado. O volume não entra na escada porque depois de assado custa uma leitura de textura por ponto.

## O que não quebrar

- **O inimigo continua legível.** Personagem fica fora do bloom, do reflexo e do borrão. Mudou tom, névoa
  ou céu? Meça o contraste dele a 26 metros antes e depois.
- **Nada compila no meio da partida.** `renderer.preparaCena` compila em paralelo e assa a luz antes de a
  tela de carregamento sair.
- **WebGL1 e modo de compatibilidade** caem no render antigo. O jogo tem que abrir ali também.
