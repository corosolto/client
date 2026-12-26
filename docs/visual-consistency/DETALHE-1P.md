# Peças pequenas da arma em 1ª pessoa

As armas da fábrica têm a forma certa e pouca peça: onde a prancha mostra cabeça de rebite, parafuso com
fenda, pino e placa, a malha tem um furo facetado ou nada. `public/js/vm-detalhe.js` acrescenta essas peças
quando a arma carrega, em m4, akm, mp5, pistola e revólver. O GLB licenciado não muda.

- **Tabela** em `public/js/data/vmdetalhe.js`: tipo, material e posição em milímetros a partir da mira. A altura
  sai da própria malha: a peça é jogada contra a chapa e copia o osso dela.
- **Silhueta:** o que sobra dos 2 mil triângulos por arma arredonda as curvas facetadas, começando pelas que
  ocupam mais ângulo para quem joga. Chapa plana e canto reto não mudam. No celular só entram as peças.
- **Quina** (`quina` na tabela): vira para a luz numa faixa mais larga, e o gasto aparece em manchas em vez de um
  contorno igual em toda a arma. As outras armas ficam com `VM_KIT_QUINA`.

Peça nova: medir a posição na prancha, pôr na tabela e refazer o censo com
`node tools/eval/vm-detalhe-check.mjs --censo=<pasta>`. Peça sem chapa embaixo não entra, e a régua acusa.

Régua: `npm run eval:vm-detalhe`. Ela mede malha, tabela e consumidor em Node; não mede pixel.
