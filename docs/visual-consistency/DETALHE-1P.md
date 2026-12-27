# Peças pequenas da arma em 1ª pessoa

As armas da fábrica têm a forma certa e pouca peça: onde a prancha mostra cabeça de rebite, parafuso com
fenda, pino e placa, a malha tem um furo facetado ou nada. `public/js/vm-detalhe.js` acrescenta essas peças
quando a arma carrega, em m4, akm, mp5, pistola e revólver. O GLB licenciado não muda.

- **Tabela** em `public/js/data/vmdetalhe.js`: tipo, material e posição em milímetros a partir da mira. A altura
  sai da própria malha: a peça é jogada contra a chapa e copia o osso dela.
- **Silhueta:** o que sobra dos 2 mil triângulos por arma arredonda as curvas facetadas, começando pelas que
  ocupam mais ângulo para quem joga. Chapa plana e canto reto não mudam. No celular só entram as peças.
- **Quina** (`quina` na tabela): vira para a luz numa faixa mais larga, e o gasto é fino e em manchas em vez de um
  contorno igual em toda a arma. As outras armas ficam com `VM_KIT_QUINA`. Na peça pequena as duas faixas são três
  vezes mais estreitas: a quina da arma cobria a cabeça do rebite e quebrava a borda.

## Cor do metal

O juiz cego de 26/12/2026 leu o aço como "cinza azulado e lavado". O azul vem do reflexo: o céu que a arma
espelha (`_buildEnv`, em `game.js`) tem o zênite quase cinco vezes mais azul que vermelho, e o metal devolvia essa
cor inteira. Clarear a cor base até a luminância da prancha piorou, porque lavou o contraste.

`VM_KIT_LUZ` (`public/js/data/vmkit.js`) corrige só no material do kit, nas onze armas, sem tocar na luz do jogo:
o reflexo perde a cor do céu, enfraquece um pouco na lateral e cresce no topo e na quina virada para cima. A cor
base do aço é escura e neutra.

Medida nos pixels da arma, `escadao` de manhã, 1536×1024 (luminância Lab nos percentis 5, 50 e 95; azul = pixels
com b abaixo de -3). Na prancha a caixa é parecida, não igual, então ela serve de direção:

| Arma | Antes | Depois | Prancha |
|---|---|---|---|
| m4 | 8/18/35, azul 24%, desvio 9,0 | 8/17/39, azul 7%, desvio 9,9 | 7/18/51, azul 8%, desvio 13,2 |
| akm | 9/17/37, azul 23%, desvio 9,7 | 9/17/44, azul 5%, desvio 11,2 | 13/20/41, azul 37%, desvio 9,5 |
| mp5 | 6/16/31, azul 36%, desvio 7,9 | 6/16/35, azul 7%, desvio 9,6 | 10/22/52, azul 21%, desvio 12,4 |

A AK-47 (`ak`) tem textura própria e fica fora do kit. O aço dela vem claro e todo metálico no GLB aprovado, por isso
espelhava o céu mais que as outras. `public/js/vm-reflexo.js` aplica a mesma `VM_KIT_LUZ` ao material dela e deixa metade
da cor do metal (`VM_REFLEXO`); GLB, pega e mira não mudam. Medida só na caixa de aço, mesma cena:

| Arma | Antes | Depois | Prancha |
|---|---|---|---|
| AK-47 | 17/35/61, azul 42%, desvio 12,6 | 9/23/48, azul 3%, desvio 11,5 | 16/20/63, azul 1%, desvio 16,0 |

Desgaste de quina por malha foi testado nela e não aparece na distância do jogo; ficou de fora. Régua: `npm run eval:vm-reflexo`.

A madeira da akm é marrom escura, com veio: em terracota ela parecia plástico.

Peça nova: medir a posição na prancha, pôr na tabela e refazer o censo com
`node tools/eval/vm-detalhe-check.mjs --censo=<pasta>`. Peça sem chapa embaixo não entra, e a régua acusa.

Régua: `npm run eval:vm-detalhe` (peças e quina) e `KM9` em `npm run eval:vm-kit` (cor do metal). Elas medem malha,
tabela, shader e consumidor em Node; não medem pixel.
