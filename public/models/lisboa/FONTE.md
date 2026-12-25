# Lisboa (Rossio): procedência

Entregue em 25/12/2026. O mapa nasce de [lisboa-walk](https://github.com/ricardosilva1998/lisboa-walk), de ricardosilva1998, e o visual foi refeito no Higgsfield.

## O que veio de lisboa-walk

Copyright 2026 ricardosilva1998, licença Apache-2.0. O texto da licença está em `LICENSE-lisboa-walk.txt` e o aviso do autor em `NOTICE-lisboa-walk.txt`. Ponto de partida: commit `6b99be5b6b5d75715793a87a1c698dc15efd3573`.

- **Aproveitado:** a curva da onda da calçada, as medidas de prédio, fonte, coluna e teatro, e a posição de cada coisa em volta do Rossio.
- **Mudado:** nenhum arquivo foi copiado. A onda virou máscara de shader em `map_lisboa_rua.js`. A praça foi comprimida para uma partida, ganhou dois becos laterais em altura diferente, o teatro passou a ter salão atravessável e as passagens entre os prédios foram desencontradas. Nada disso existe no Rossio real nem no projeto original.
- **Dados de mapa que o original usa:** OpenStreetMap contributors (ODbL), Direção-Geral do Território (CC BY 4.0) e Câmara Municipal de Lisboa (CC0).
- **Não usado:** modelos e texturas do original, que também não estão no repositório dele.

## O que foi gerado no Higgsfield

Pedido direto do dono para este mapa, em 25/12/2026. É exceção à rota da casa (Mint para 3D, OpenRouter para 2D) e não muda a regra dos outros mapas.

Imagens no `nano_banana_3`, menos a segunda versão da banca, no `seedream_5_5`. Os modelos de 3D saem sempre de uma imagem gerada antes. Nenhuma foto, marca ou obra de terceiros entrou como referência. Os nomes das lojas são inventados.

### Modelos

Cada peça tem duas versões. A de `perto/` é a densa, baixada depois do começo da partida, e aparece quando a câmera chega perto. A da raiz é a leve: aparece de longe e é nela que o tiro bate.

| Peça | O que é | Imagem | Densa | Leve |
|---|---|---|---|---|
| `eletrico` | bonde amarelo | `fd874e87-08ed-4c2a-b872-0d1ebe3f3e40` | `tripo_h3_1` `3db93439-914c-4a30-aee9-4ffb18855803` | `tripo_remesh` `4cd70a58-ef77-4018-839a-e3a0d95e6a23` |
| `fonte` | uma das duas fontes de bronze | `f501b0f3-61bb-4a3d-9a7f-c980c2f5f3cf` | `meshy_v7` `6b97e66b-190b-4856-983d-19dc5f5e71c4` | a mesma, simplificada |
| `rei` | D. Pedro IV no alto da coluna | `ccc546ab-45f9-47db-bb7d-5c707316c207` | `meshy_v7` `37cbac99-ba48-4637-83fb-1e9998660b6f` | a mesma, simplificada |
| `pedestal` | base da coluna com as quatro figuras | `d6b23f30-3316-470d-9098-aa46afdb35c8` | `meshy_v7` `51f17953-dc21-4d46-9ee4-d1215d7c7323` | a mesma, simplificada |
| `galo` | galo de Barcelos gigante | `96d67493-bf2c-4e23-b3a5-94a8ec4f193e` | `meshy_v7` `2328bb4f-2298-44be-9318-b77c5af093e6` | a mesma, simplificada |
| `quiosque` | quiosque verde de jornal | `a6da1ef8-b38e-42df-8c0a-b7063bba7739` | `tripo_h3_1` `1b950639-a98d-4c6f-944a-70b411e1a5bc` | `tripo_remesh` `241e0106-f4bf-4468-9304-6454a29e2c9e` |
| `poste` | poste de ferro com lanternas | `e3012ec7-9a1d-4536-af48-3a54ccf82698` | `tripo_h3_1` `973d83a1-0728-4f71-b1e5-a4a261178a49` | `tripo_remesh` `5c65bc82-500e-4ef5-b1ae-7505d998e6ee` |
| `esplanada` | mesa de café com guarda-sol | `9b8b654d-dcf0-49fd-8cc4-c3c64d378c47` | `tripo_h3_1` `dec33206-82aa-4d0a-88db-d2ac85cb77d0` | `meshy_t2_5` `db5bac66-735b-4e19-ab32-57ba20373f24` |
| `tuktuk` | tuk-tuk com azulejo | `88b3f9ec-0e63-41c6-b468-65a961ca6d96` | `tripo_h3_1` `990e7c98-2a09-4fe3-a9dc-5fcaa9fd4fcd` | a mesma, simplificada |
| `elevador` | Elevador de Santa Justa, fora da área de jogo | `571b81e2-3f9a-4b86-a2e9-e1d6d089a4a1` | não tem | `meshy_t2_5` `b8b44299-92d8-4b1e-8c4e-8ce6e6ad0b49` |
| `vasos` | vasos de gerânio | `9620876f-c979-45ef-af80-1354541c472b` | `tripo_h3_1` `cc81a171-5a99-41c2-b0e5-ed6b8355af8d` | `tripo_remesh` `2c9f5442-3cd4-416d-9497-197fe6e761b8` |
| `candeeiro` | candeeiro de parede | `74f7e43b-ead5-4879-b2b7-8f66d09d0775` | `tripo_h3_1` `42059403-3202-4701-9477-3972d259fe9f` | `meshy_t2_5` `215fd5b3-cbf9-463c-b937-ce4d37951305` |
| `castanhas` | carrinho de castanhas | `6214807e-0ab1-46cf-9525-8a1bee935f58` | `tripo_h3_1` `22341e75-fb2f-4ec3-a44c-68ec1bef871a` | `meshy_t2_5` `9292fdc2-fb2a-49f7-8f6d-16bbf41c994a` |
| `pipa` | pipa de vinho | `05263f6b-8a23-4198-bc8f-a748c8728aa7` | `tripo_h3_1` `de61b53d-cebe-41d0-ab1b-f03391343ec8` | a mesma, simplificada |
| `caixote` | caixote de sardinha em lata | `7f3416b0-445c-4198-89f6-3d39dae075bb` | `tripo_h3_1` `ef539755-4d67-4689-bfcd-34d863d1ebf2` | `tripo_remesh` `2bfdf7ad-25cd-4483-b995-9f1433edc336` |
| `morris` | coluna de anúncio com azulejo | `e9c90c88-96ed-43c5-b2b4-800eca7af353` | `tripo_h3_1` `dba219b0-2fb2-4ac9-81db-b8f5ac6e49db` | `tripo_remesh` `6e12538e-b45b-4d8e-adde-679552a68589` |

A banca de flores não tem modelo: ferro, lona e baldes são desenhados em `map_lisboa_flores.js`, e cada flor é um recorte de `kit/flor.cor.webp`.

### Texturas de `kit/`

| Arquivo | O que é | Imagens |
|---|---|---|
| `lioz.cor.webp` | pedra de lioz das molduras | `251285d9-9b9c-4d3a-bc43-13088021e1aa` |
| `reboco.cor.webp` | parede caiada | `d8eea692-85b2-4825-bd65-1e91f63d533d` |
| `rustico.cor.webp` | pedra almofadada do térreo | `cb95a2a6-d8a8-4937-b137-2368998d9ef9` |
| `paralelo.cor.webp` | paralelepípedo dos becos | `6db5640d-4ce8-4d77-b5f8-b9cbc366e621` |
| `telha.cor.webp` | telha de barro | `8b2bdb97-844c-4e8f-90b5-69c5a78019d3` |
| `calcada-branca.cor.webp` | calçada portuguesa clara | `0abb05f4-9e8b-489d-af7a-941e65111338` |
| `calcada-preta.cor.webp` | calçada portuguesa escura | `4c8d4bc1-c33c-4b35-9b45-2af2b370fd14` |
| `frontao.cor.webp` | relevo do teatro | `11429b0b-ac4c-4231-8e20-8d97517ef2ea` |
| `azulejo-azul.cor.webp` | padrão azul, remontado azulejo a azulejo | `7368c3a6-4061-4ffa-96a9-8ba388c16043` |
| `azulejo-verde.cor.webp` | padrão verde | `8ba53184-3b68-4579-8f8b-9b9194044561` |
| `azulejo-flor.cor.webp` | padrão de flor | `8648103e-b84f-4e53-a2bc-f4b7fc1fbba0` |
| `mural.cor.webp` | painéis do salão do teatro | `81716fd4-28e6-421a-90ea-d9dcc884e5ba`, `f7c53793-59f8-42b0-b043-d2338d5e4b7a` |
| `vaos.cor.webp` | atlas de janelas, portas e lojas | `91cd33e5-8a8e-4b12-bb5d-c198bdfe7a94`, `ec22d8b3-750b-4ee9-8e2e-2cf62158204c`, `a8ebb993-8402-45ab-b591-be8097681db2`, `b67a76d7-eab1-4377-922a-bd9bb8cb7ec3`, `5e32c7a8-e2e9-4852-86a9-4537ac54c1d2`, `7b39f90e-f3a1-4439-b279-19270e231552`, `3d8f43ac-37cd-44f8-9638-9475553fe7cc`, `bb6cb1e4-7c57-4143-8a98-08d5aadc3116`, `25ba0860-aee2-4c0f-9a77-d20f515c0f2c`, `c174ccfb-51bf-445a-816e-6eb3d6a448a8`, `8e8f0721-8a6b-4f4d-8455-c26978ea2308`, `428e9a83-7501-4ef1-8f95-4e52fa540a79`, `a318904f-5d5c-4912-9124-32464b4b184d`, `b1ef3c82-9e9b-4a23-8001-14d69943502d`, `505fe783-465a-4794-b7b3-f45254549f0d` |
| `flor.cor.webp` | flores recortadas e o zinco dos baldes | `b8d45702-6a4d-4ccf-818d-73bb167fe72e`, `97c7e11a-6a3a-486b-a5bc-8a46b07c3f6c` |

- **Relevo (`*.normal.webp`):** calculado por script a partir da própria cor. `azulejo.normal.webp` sai da junta desenhada e serve aos três padrões.
- **`grade.cor.webp`:** grade de sacada desenhada por script, sem imagem gerada.
- **Conceitos:** praça `1b6a2f9f-cc48-4dd8-b544-695ab926f9df` e beco `fffcffa0-af29-42d9-8426-385552ba6f2d`. Guiaram a cor e não entram no jogo.

## O que veio da casa

- **Céu (`public/img/textures/sky_lisboa_rossio.webp`):** o céu da manhã da Praça dos Três Poderes HD, girado na horizontal para o sol cair a sudoeste.
- **Árvores, casca, folha e onda da água:** `public/models/brasilia-hd/`, com a procedência no `FONTE.md` de lá.
- **Miniatura (`public/img/map-previews/lisboa_rossio.jpg`):** captura do próprio jogo.

## Como refazer

Imagens de origem, modelos crus e ferramentas estão no acervo do estúdio, em `lisboa-rossio-20261225`: `texturas.py` e `flores.py` montam o `kit/` e `empacota-alta.mjs` acerta escala, giro, triângulos e compressão das duas versões. O elevador sai de `empacota.mjs`.
