# SOURCES — models/anims/porte.glb

Clipes de porte do fuzil em 3ª pessoa no esqueleto meshy-28 (191020 bytes, 5 clipes). Gerado por `node tools/build-porte-pack.mjs --library=<biblioteca>/index.json`; os GLBs intermediários e FBX não são redistribuídos. O jogo adapta cada clipe ao corpo no primeiro uso.

## Catálogo

| Clipe no pack | ID do catálogo | O que vem dele |
|---|---|---|
| sprint_rifle | mixamo/pro-rifle-pack/sprint-forward | pernas, quadril e o balanço reduzido do tronco |
| sprint_rifle | mixamo/loose/right-cover-sneak-w-rifle | de onde partem ombros e braços, com o fuzil atravessado |
| idle_baixo, recarga, vitrine | mixamo/loose/stop-walking-with-rifle, quadro de 2.1 s | pés, quadril e tronco |
| idle_baixo, idle_mira, vitrine | mixamo/pro-rifle-pack/idle | respiração do tronco |
| idle_mira | mixamo/pro-rifle-pack/idle-aiming | corpo mirando e a pegada da mão direita |

Braços, cabeça e a posição da arma são compostos em `tools/porte-pose.mjs` sobre as pranchas aprovadas.

## Licenças

- IDs `mixamo/*`: Adobe Mixamo, uso em jogos e mídia, inclusive comercial; a redistribuição dos FBX brutos não é permitida. https://helpx.adobe.com/mixamo/faq/mixamo-faq.html

