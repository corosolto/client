# Câmera de 3ª pessoa no enquadramento do Fortnite

É a câmera do modo `third`; `?camera3p=0` volta à antiga. O modo `shoulder` só muda na luneta; a 1ª pessoa não muda.
Código em `public/js/camera3p.js`, chamado por `_updatePlayerTPCamera` em `public/js/corpo-3p.js`; régua `npm run eval:camera3p`.
O `main.js` só baixa esse módulo ao abrir a partida: o boot está a poucas requisições do teto de `eval:bootorcamento`.

## Por que

Na câmera antiga a borda de baixo corta o corpo nas coxas, o corpo fica quase embaixo da cruz e tapa a própria arma,
e o topo da cabeça fica abaixo da cruz.

## De onde saem os números

22 quadros públicos de vídeos de Fortnite, 1280×720, com a cruz em (640, 360). As imagens não entram no repositório; a
tabela inteira, com endereço de cada quadro, fica em `_artifacts/arma-na-mao-etapa5-20261224/medidas/fortnite/MEDIDAS.md`.
Os quadros que dão as pontas de cada faixa:

| O que | Faixa | Quadros das pontas (pixel) |
|---|---|---|
| altura do corpo | 51% a 60% da tela | 7ooOMUOjAuI-2 (350 a 715), mwzlQak9w64-2 (295 a 720) |
| topo da cabeça | 41% a 49% | mwzlQak9w64-2 (y 295), 7ooOMUOjAuI-2 (y 350) |
| cabeça até a cruz, na horizontal | 13% a 22,2% da altura | 7ooOMUOjAuI-2 (x 545), x4jf0ZEhV8c-3 (x 480) |
| mirando: topo da cabeça | 22,9% a 37,3% | QX2nJLn3wvA-1 (y 165), vRxfAGq-TR0-3 (y 268) |
| mirando: cabeça até a cruz | 35% a 59,1% | 0MeM-ZbOb4g-3 (x 385), 0MeM-ZbOb4g-2 (x 215) |
| mirando: onde o corpo sai da tela | do peito ao joelho | vRxfAGq-TR0-3, 0MeM-ZbOb4g-3 |
| vão livre em volta da cruz | pelo menos 6,2% | mwzlQak9w64-3 (645, 405) |

O jogo tem o mesmo campo de visão vertical em 3:2 e em 16:9, então tudo é medido em % da altura.

## O que ela faz

- **Lugar.** A câmera sai do olho, vai para o ombro e só depois recua. São dois trechos de colisão, e não uma linha reta
  até o olho: encostado numa parede à direita ela perde o ombro, não o recuo. Sem espaço para o ombro ela sobe e olha por
  cima da cabeça, para a cruz não cair atrás do corpo.
- **Colisão.** Cinco raios contra `world.occluders` e `world.camBlockers`, mais o chão a cada 35 cm. Encosta no mesmo
  quadro, espera 80 ms e volta a no máximo 5 m/s.
- **Campo de visão por `camera.zoom`.** `camera.fov` é a base do cone de tiro (`_aimF`), da sensibilidade e da luneta, e
  por isso não muda. O zoom leva o campo de visão vertical a 55° do quadril e a 44° mirando. O coice de tiro multiplica
  esse zoom.
- **Luneta.** A câmera vai ao olho enquanto a máscara fecha e volta ao soltar, também no modo `shoulder` (lá pela conta
  antiga, em `corpo-3p.js`). Antes a tela da luneta mostrava o mundo visto de trás do ombro e o centro dela não era onde o tiro ia.
- **Cruz.** O tiro continua saindo do olho com `yaw` e `pitch`. A cruz é posta no ponto que esse tiro acerta sempre que a
  câmera vê o ponto; antes usava a profundidade do que estava no meio da tela.
- **Olhando para baixo.** A partir de 20° a câmera chega mais perto e abre mais o ombro, senão o braço cobre o chão na
  frente do pé.

## O que ela não faz

- Não mede o Fortnite em movimento: a referência são quadros parados. O tempo da mira (0,11 s) é o do jogo, e os
  tempos de volta da colisão são escolha nossa.
- A disparada do Fortnite recua mais a câmera (corpo com 40% a 43% da tela). O jogo não tem disparada, então ela não existe aqui.
- Dois corpos largos têm ombro a mais (`LARGO`), porque cobririam a cruz com um alvo perto.
