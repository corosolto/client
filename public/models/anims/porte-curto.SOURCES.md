# SOURCES — models/anims/porte-curto.glb

Camadas do quadril para cima para pistola, faca e granada em 3ª pessoa, no esqueleto meshy-28 (132620 bytes, 10 clipes). Gerado por `node tools/build-porte-curto-pack.mjs --library=<biblioteca>/index.json`; os GLBs intermediários e FBX não são redistribuídos.

## Catálogo

| Clipe no pack | ID do catálogo | O que vem dele |
|---|---|---|
| pistola_baixo, pistola_mira, pistola_corre, pistola_recarga | mixamo/pistol-handgun-locomotion-pack/pistol-idle | de onde partem os ombros e braços |
| faca_baixo, faca_corre, faca_golpe, solto_corre, granada_baixo, granada_arremesso | mixamo/loose/knife-idle | de onde partem os ombros e braços |
| pistola_baixo, pistola_mira, faca_baixo, granada_baixo | mixamo/pro-rifle-pack/idle | respiração do tronco |
| pistola_corre, faca_corre, solto_corre | porte.glb, sprint_rifle | tronco e fase da passada |

Tronco, braços e a posição da arma são compostos em `tools/porte-pose.mjs` sobre as pranchas aprovadas.

## Licenças

- IDs `mixamo/*`: Adobe Mixamo, uso em jogos e mídia, inclusive comercial; a redistribuição dos FBX brutos não é permitida. https://helpx.adobe.com/mixamo/faq/mixamo-faq.html

