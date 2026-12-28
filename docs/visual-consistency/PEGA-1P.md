# Pega da mão em 1ª pessoa

O juiz cego de 26/12/2026 apontou três defeitos nas armas da fábrica e nas granadas. Os três são
de **pose**: a malha da mão e os pesos dos ossos estão certos.

| Defeito | Causa medida | Conserto |
|---|---|---|
| Dedo do gatilho solto, "como uma bola vermelha" | A última falange cruza o arco e sai do outro lado: m4 23,1 mm, akm 19,5, mp5 28, scar 26, pistola 28,2, revólver 13,8. O resto do dedo fica atrás da arma | A falange do meio abre para fora e a ponta mantém a direção, até parar a 7 mm do plano do gatilho |
| Dedo que atravessa o guarda-mão da G3 | As pontas do anelar e do mínimo ficam na altura dos rasgos: 94 pixels na g3 e 90 na g3sg1, em 1440 × 960 | A mão de apoio gira 15° em volta do cano, desce 3 mm e desliza 8 mm: 1 pixel |
| Mão aberta na granada | A peça vinha deitada ao longo dos dedos, então eles não tinham onde fechar | A peça atravessa a palma, com o detonador do lado do polegar, e cada junta fecha até a pele encostar |

A scar também foi citada, mas a medida dela deu 0 pixel de dedo no guarda-mão.

## Como funciona

`public/js/vm-mao.js` corrige os clipes na memória quando o pacote carrega. O GLB licenciado não muda.
A correção vale inteira até 12° de distância da pose de repouso e some aos 40°: na recarga a mão solta
a arma e o clipe original manda. `?vmmao=0` desliga, para comparar.

- O dedo do gatilho é calculado a partir dos sockets e da pele de cada pacote, então acompanha um GLB novo.
- Em m4, md97, akm e mp5 o dedo ainda desce de 5 a 10° (`QUEDA`): rente ao receptor, a câmera via só de 36 a 43%
  da ponta e ela parecia cortada. Curvar mais a última falange não mudou o recorte.
  | Arma | Queda | Ponta visível antes | depois | Fundo do arco |
  |---|---|---|---|---|
  | m4, md97 | 6° | 43% | 49% | −142 mm |
  | akm | 5° | 36% | 45% | −121 mm |
  | mp5 | 10° | 39% | 47% | −160 mm |

- O apoio é uma tabela por arma (`APOIO`, em `public/js/data/vmmao.js`).
- Em m4, md97, m400, mp5 e carbine a mão de apoio gira de 23 a 34° para o lado de cima (`APOIO` negativo).
  Os quatro dedos já davam a volta por baixo, mas as pontas paravam de 16 a 27 mm abaixo do topo da arma: o jogador
  via só o polegar e o dorso, "como luva de forno". Agora as pontas passam por cima do guarda-mão, abaixo da linha
  da mira. Pixels de dedo visíveis na m4, em 1440 × 960: 2 antes, 982 depois.
- Nas mesmas cinco, a última junta dos dedos fecha 50° (`DOBRA`). Esticados, eles subiam pelo lado de fora do
  guarda-mão, mais largo que o trilho: a câmera só via as pontas, e o juiz cego leu "três bolinhas soltas". Dobrados,
  deitam sobre a arma. Centro das pontas até o plano da mira, medido nos pacotes: m4 e md97 de 28 para 15 mm, m400
  de 19 para 8, mp5 de 28 para 15, carbine de 32 para 25. A dobra some na recarga, junto com a correção da mão.
- As outras armas ficam como estavam. Na sks e na mosin só um ponto do dedo passaria, atrás da alça de mira. Em akm, m92, awp e lmg a arma é alta demais ali e a ponta não chega ao topo.
- Na g3 e na g3sg1 o polegar da mão direita vinha esticado ao lado da arma e parecia o dedo do gatilho fora do
  arco. Ele dobra como na m4 (`POLEGAR`) e o indicador, que já estava no arco, aparece.
- A pega das granadas é gerada: `node tools/viewmodels/gen-pega-granada.mjs --glb=<pasta>`.

Não muda: AK dourada e facas (outro rig), empunhadura da mão direita, mira, tempo de animação e a 3ª pessoa.

Régua: `npm run eval:vm-mao`. Ela mede pose e pele dos GLB servidos no carregador real; não mede pixel.
