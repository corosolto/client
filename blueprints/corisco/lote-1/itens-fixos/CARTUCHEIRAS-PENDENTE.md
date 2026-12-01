# Cartucheiras do Corisco: folha PENDENTE da fonte

Decisão do Lampião (msg_9a178aca1363, 01/12/2026): não fazer folha de cartucheiras a partir do corisco.glb studio-0.2.0.

- A P1 aceita (`blueprints/corisco/lote-1/rodada-2/p1.png`) mostra fileiras de cartuchos nas duas alças cruzadas e no cinto.
- O GLB studio-0.2.0 (SHA-256 f68261d144ccaf3f14199744c6f8166f46845c987c89d6f47e54624133df191e) não tem essa geometria nem textura: as alças são lisas, a textura de cor é cinza uniforme e as alças estão na mesma ilha do tronco e dos bornais.
- Chamar essas superfícies de cartucheiras esconderia uma divergência da fonte.

Pedido de fonte corrigida ao Studio/Mint:
1. Cartuchos nas duas alças cruzadas e no cinto, como na P1 aceita.
2. Cartucheiras (as duas alças e o cinto) como malhas separadas do tronco e dos bornais.
3. Mesmo esqueleto e mesma pose de ligação do studio-0.2.0, para as âncoras dos bornais e do chapéu continuarem valendo.
