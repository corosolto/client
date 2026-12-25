# Peso da arma em 1ª pessoa

Dono do assunto: este arquivo. Hoje só a AK está em `PUNHO_1P` (`authoredvm.js`);
as outras armas entram depois do aceite do Ruben na AK. Gait e sway seguem em
[`MOVIMENTO-1P.md`](MOVIMENTO-1P.md).

## O defeito

O rig calculava um atraso de rotação (`rot.y`, `rot.x`), mas o caminho autorado só lê
`swayX/Y/R`. No jogo real (`piscina_treta`, 1200×800), girar 80° em 0,35 s levava a
boca da AK de 0,1658 a no máximo 0,1963 em NDC: 1,5% da largura, para o lado do giro.
O cano não atrasava.

## Giro

O cano fica para trás do giro, passa um pouco do ponto e assenta. A rotação acontece em
torno da mão direita, então o punho não sai do lugar. O efeito é multiplicado por
`1 - ads`: com a mira cheia a pose é idêntica, bit a bit, à de quem nunca girou. O tiro
segue o eixo da câmera e não muda.

| Número | Valor | De onde vem |
|---|---|---|
| Faixa na tela | 3% a 7% da largura | Teto: vídeo da Higgsfield (x.com/higgsfield_ai/status/2136174087902748699), quadros de 480×270 entre 1,40 s e 1,55 s; a boca vai de x=270 a x=305, 7,3%. O trecho mistura giro e queda, por isso vale como teto, não como alvo. Piso: o dobro do 1,5% que o jogo já tinha |
| Ganho e teto do atraso | 0,027 rad por rad/s, até 0,15 rad | Escolhidos para cair dentro da faixa; quem cobra é a régua |
| Mola | 3,2 Hz, amortecimento 0,55 | Assenta em menos de 1,15 s, cobrado por `volta-ao-repouso` |
| Punho | (0,80; -0,68; -0,66) | Osso `handR_metarig` da `gold#ak` em repouso, lido no jogo |

`?vmpeso=0` desliga o efeito para comparar.

## Régua

```bash
npm run eval:authored-weight
```

Mede a posição da boca projetada na câmera do viewmodel, com o rig e o runtime reais.
Ela não carrega o GLB: a boca e o punho são os pontos medidos no jogo. Se o asset da AK
mudar, os dois precisam ser medidos de novo.
