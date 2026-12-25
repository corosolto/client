# Praça dos Três Poderes HD: procedência das peças

Entregue em 24/12/2026. Tudo nesta pasta foi feito pelo projeto, por script, no Blender em modo sem janela.

- **Malhas:** cada peça nasce de um script próprio que mede planta, foto pública e conceito aprovado do mapa. Nenhum modelo comprado ou gerado por IA. Baixados, só os dois CC0 de onde saem as árvores do cerrado, abaixo.
- **Texturas do `kit/`:** desenhadas nos próprios scripts (ruído, junta, mancha, folha). Duas exceções CC0 da ambientCG entram como base do chão:
  [`Ground067`](https://ambientcg.com/view?id=Ground067), a terra da grama seca, e [`Asphalt026C`](https://ambientcg.com/view?id=Asphalt026C), o asfalto.
- **Pedra portuguesa (`kit/chao-pedra-portuguesa.*`):** 5.184 pedras de 5,8 cm acomodadas umas contra as outras num ladrilho de 4,16 m, com junta fina e areia só em manchas, por `calcada.py`, no acervo do estúdio. Sem foto e sem imagem gerada.
- **Objetos pequenos e marcas do chão:** grade, balizador, lixeira, cone, placa, bueiro, tampa, bicicleta, caixas e cadeira, mais o atlas `kit/marcas.*`
  (faixa, seta, rachadura, folha, terra). Malha e desenho saem de script, sem imagem de terceiros e sem marca comercial.
- **Casca (`kit/casca.*`):** metade esquerda de "Palm Tree Bark" (https://polyhaven.com/a/palm_tree_bark, Dimitrios Savva e Rico Cilliers), metade direita de "Bark Willow 02" (https://polyhaven.com/a/bark_willow_02, Charlotte Baglioni). Poly Haven, CC0. `casca.py`, no acervo do estúdio, tira os riscos que se repetiriam e acerta a cor média.
- **Segunda demão:** granito e a faixa do palmito foram repintados por `pinta_tons.py`, no acervo do estúdio, direto sobre o `kit/`. O tom da pedra e da mata de longe segue o conceito medido pelo juiz visual.
- **Muros de granito preto:** placas montadas em código por `public/js/map_brasilia_hd_muros.js`, com o mármore do kit e o granito lascado abaixo. Sem peça própria.
- **Granito lascado do muro:** cor e relevo de "Rock Surface" (Poly Haven, CC0, https://polyhaven.com/a/rock_surface), sem a cor original e com a sombra das reentrâncias somada por `pinta_pedra.py`, no acervo do estúdio.
- **Os Operários (`operarios.glb`):** escultura original do projeto, dois trabalhadores com uma viga no ombro, modelada por script no Blender sem abrir nem copiar *Os Candangos*. Ocupa o lugar dela na praça.
- **A Espera (`espera.glb`):** escultura original do projeto, a Justiça que cansou de esperar, sentada numa pilha de processos e espiando por baixo da venda. Modelada por script no Blender, sem abrir nem copiar *A Justiça*. Ocupa o lugar dela na praça.
- **Árvores do cerrado (`arvore-cerrado*`) e `kit/copa-cerrado.*`:** galhos com folha e esqueleto da primeira tirados de "Tree Small 02" (https://polyhaven.com/a/tree_small_02, Rico Cilliers); esqueleto da `-b` tirado de "Jacaranda Tree" (https://polyhaven.com/a/jacaranda_tree, Rico Cilliers e Rob Tuytel). Poly Haven, CC0. A casca é a do kit. A metade de cima do atlas tem os galhos grandes da versão anterior, hoje sem uso (`galhos.py`, `atlas.py`). A de baixo tem os ramos finos da mesma árvore, usados nas copas da praça, e mais grama, mato, broto de cerca e folha seca modelados folha a folha (`ramos.py`, `atlas_ramos.py`, `brotos_miudos.py`, `copas.py`). Todos no acervo do estúdio.
- **Pele da cerca viva (`kit/sebe.*`):** folhas de 11 a 15 mm modeladas uma a uma, juntas em tufos de 8 a 13 cm, e fotografadas de frente no Blender (`pelo_miudo.py`, `sebe_tex.py`, no acervo do estúdio). Sem foto e sem imagem gerada.
- **Mata do fundo (`arvore-mata-*`, `cinturao`) e `kit/mata-longe.cor.webp`:** foto, no Blender, das próprias árvores do cerrado da praça (Poly Haven, CC0, linha acima): doze árvores soltas e três tiras de cinturão (`mata.py`, no acervo do estúdio). Sem foto de terceiros e sem imagem gerada.
- **Palmeira-imperial e `kit/folhagem-fina.cor.webp`:** folhas modeladas uma a uma e fotografadas por script no Blender (`palma.py`, no acervo do estúdio). Sem foto, sem pacote comprado e sem imagem gerada. O tronco é o de antes.
- **Luz do céu (`kit/ceu-assado.webp`):** calculada das próprias peças e da planta por `npm run gen:brasilia-ceu`, no repositório. Quatro quadros cinza empilhados: lado x, y, z e média.
- **Empacotamento:** `monta_kit.mjs`, no acervo do estúdio, tira a textura de cada malha, comprime com meshopt e grava um material por nome em `kit/materiais.json`, com o caminho inteiro de cada imagem.
- **Imagem reduzida:** cada textura encolhe pela metade enquanto a perda média fica abaixo de 3 em 255.

## Fora desta pasta de propósito

As réplicas de Os Candangos e de A Justiça não foram publicadas: são esculturas protegidas e dependem de decisão do dono.
No lugar entram *Os Operários* e *A Espera*, peças próprias.
