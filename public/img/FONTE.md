# Sertão — textura herdada e preview real

O registro anterior da branch map2/velho-oeste (25/08, checkpoint402665ef)
atribui a textura abaixo ao OpenRouter, google/gemini-3-pro-image, via
`../studio/tools/gen-image.mjs`, no repositório público Coro Solto Studio (`corosolto/studio`). Preservados o prompt registrado e o hash, sem regeneração.

- `textures/tex_adobe.webp` (512×512): taipa/adobe das paredes do casario. Prompt:
  "Top-down seamless texture of traditional Brazilian northeast adobe wall
  material (taipa/pau a pique): earthen clay plaster surface in warm tan and
  light ochre, subtle horizontal construction rows, small embedded straw fibers
  and tiny pebbles, faint hairline cracks, patches of whitewash worn off, even
  ambient light, photorealistic, no people, no text, no watermark". SHA-256
  `e3aa0571084a154961d489476435a18dfda1b55264eb0c46bce7ed910453e069`.

O preview ilustrado foi substituído por captura WebGL real em3:2.
Procedência e recibo: [map-previews/FONTE.md](map-previews/FONTE.md).

Consulta contratual em06/09/2026: os [termos OpenRouter](https://openrouter.ai/terms)
remetem os direitos do output aos termos do modelo. A página do modelo lista
Google AI Studio e Google Vertex como provedores; o registro antigo não identifica
qual rota processou esta geração. Os [termos Gemini API](https://ai.google.dev/gemini-api/terms#use-of-generated-content)
e os [termos Google Cloud, serviços generativos](https://cloud.google.com/terms/service-terms)
não reivindicam propriedade sobre novo conteúdo gerado, preservando obrigações
legais e direitos de terceiros. Não declarar CC0, exclusividade ou uma rota de
provedor retrospectivamente verificada. Prompt e hash acima são a procedência
disponível; a textura representa material genérico, sem fotografia incorporada.

## Reboco de pau a pique e pedra do casario (07/10/2026)

OpenRouter, `google/gemini-3-pro-image`, via `../studio/tools/gen-image.mjs --raw-only --n 2`,
com `textures/tex_adobe.webp` como referência de estilo. Duas variações por pedido;
a escolhida está indicada. O bruto (1024×1024) vira textura de mapa com
`tools/textura-emendavel.py`, que reproduz os arquivos abaixo pixel a pixel.

- `textures/velho_oeste/paupique-real-v1.webp` (512×512, 3 m no mundo): reboco
  caiado das casas de pau a pique. Refs: `tex_adobe.webp`, `velho_oeste/wood-real-v1.webp`.
  Prompt: "Seamless tileable texture, straight-on orthographic view, flat even
  overcast lighting, no shadows, no perspective. Lime-washed mud plaster wall
  (taipa / pau-a-pique) of a poor rural house in the Brazilian sertão: off-white
  whitewash over hand-applied clay render, soft irregular trowel undulation, faint
  hairline cracks, a few small spots where the whitewash flaked to show pale clay
  underneath, very subtle dust. Same photographic style, scale and wear level as
  the reference textures. Covers about 2 by 2 meters of wall. Neutral light color,
  no windows, no edges, no objects, no text, no vignette." Variação v1, bruto SHA-256
  `bf2662a3cdd05491b725190242e1abd8842cc2fceb5b38042dba1f8ed39e9ea5`.
  Pós: `textura-emendavel.py bruto.png saida.webp 219 212 195 2.0 0.12 24` (média da
  textura procedural que ela substitui; desvio de L* entre −7,5 e +3,5). Final SHA-256
  `9b48458c1af0223d02e77eb0fbd9855c1f9370f5d09a0ed809dd6ec044e52c01`.
- `textures/velho_oeste/pedra-real-v1.webp` (512×512, 3 m no mundo): alvenaria de
  pedra das casas de pedra e dos baldrames. Refs: `tex_adobe.webp`,
  `velho_oeste/dirt-real-v1.webp`. Prompt: "Seamless tileable texture, straight-on
  orthographic view, flat even overcast lighting, no cast shadows, no perspective.
  Rustic dry-stone and mortar masonry wall of a rural Brazilian sertão house:
  irregular grey-beige local granite and sandstone fieldstones, 15 to 40 cm each, set
  in pale lime mortar, dusty, sun-bleached, restrained wear. Same photographic style
  and wear level as the reference textures. Covers about 2 by 2 meters of wall. Even
  tone across the whole image, no edges, no objects, no plants, no text, no vignette."
  Variação v2, bruto SHA-256 `0ce7177d93c76dd212eb5ddfc912e3dc1a1b73995a82f56cadbc770e04b25704`.
  Pós: `textura-emendavel.py bruto.png saida.webp 167 163 149 0.5 0.12 999`. Final
  SHA-256 `9862dee56537f0187ee1cb7d8afab6b113aa6934f5d455e283a8d3cf94e73791`.

## Invasão dos Javaporcos: texturas PBR do Poly Haven (30/10/2026)

Doze conjuntos CC0 (<https://polyhaven.com/license>) para trocar as texturas de canvas do mapa
pelo material fotografado. Fonte: `https://api.polyhaven.com/files/<id>`, mapas 1k JPG
`Diffuse`, `nor_gl` (normal OpenGL, a convenção do three) e `Rough`; convertidos com sharp
para WebP 1024 (cor e rugosidade q80, normal q88). Nome: `textures/pbr_<id>_{color,normal,rough}.webp`.

| id Poly Haven | uso no mapa |
|---|---|
| [`asphalt_02`](https://polyhaven.com/a/asphalt_02) | asfalto gasto com trinca (rua) |
| [`concrete_pavement`](https://polyhaven.com/a/concrete_pavement) | calçada de placa de cimento |
| [`patterned_cobblestone`](https://polyhaven.com/a/patterned_cobblestone) | calçamento em leque da praça (o mais perto da pedra portuguesa) |
| [`cobblestone_floor_01`](https://polyhaven.com/a/cobblestone_floor_01) | paralelepípedo |
| [`damaged_plaster`](https://polyhaven.com/a/damaged_plaster) | reboco descascado com tijolo à mostra (beco) |
| [`peeling_painted_wall`](https://polyhaven.com/a/peeling_painted_wall) | parede pintada descascando (fachada) |
| [`worn_mossy_plasterwall`](https://polyhaven.com/a/worn_mossy_plasterwall) | reboco com limo (fundo de casa, muro) |
| [`red_brick`](https://polyhaven.com/a/red_brick) | tijolo aparente |
| [`dirt`](https://polyhaven.com/a/dirt) | terra batida (trilha, quintal) |
| [`leafy_grass`](https://polyhaven.com/a/leafy_grass) | grama de pasto |
| [`sparse_grass`](https://polyhaven.com/a/sparse_grass) | grama rala com terra (beira de calçada) |
| [`forest_leaves_02`](https://polyhaven.com/a/forest_leaves_02) | chão de mata com folha seca |

## Wallpaper — Cidade Invadida (31/10/2026)

- Pedido: wallpaper de javaporcos atacando a cidade, card do lobby e anúncio do modo.
- Asset: `javaporcos-cidade-gpt-20261031.webp`, 1920×1080, SHA256 `a72d3a87b99ebecff0dd4fe0180cd0b67e38fd6137f217e871171e1c35074f78`.
- Geração: asset produzido na sessão e revisado antes da publicação (detalhes de geração em `docs/maps/javaporcos-gauntlet-cidade-20261031/geracao-wallpaper.md`).
- Tentativas anteriores falharam, sem imagem, e não são a origem desta arte.
- Prompt-base em `docs/maps/javaporcos-gauntlet-cidade-20261031/wallpaper-prompt.txt`; nenhuma foto, marca, pessoa ou asset de terceiros fornecido como referência. Conversão local para WebP com recorte16:9; original preservado.
- Inspeção do arquivo: três animais em primeiro plano, lixo/frutas à esquerda, casario brasileiro, mata e torre ao fundo; sem texto, políticos ou gore. Revisão independente e leitura no tamanho real do modal ainda pendentes.

## Céus da Praça HD (24/12/2026)

- Assets, 4096×2048: `textures/sky_brasilia_hd_manha.webp` (SHA-256 `e15672b5…e90108fc`), `textures/sky_brasilia_hd_tarde.webp` (SHA-256 `19fee3dc…180c9a34`) e `textures/sky_brasilia_hd_noite.webp` (SHA-256 `0786afe4…c8efb1dc`).
- Origem: gradiente, sol e chapada pintados por script próprio (`ceus.py`, no acervo do estúdio). A noite não tem foto; `lua.py` pôs a lua no lado de onde vem a luz. As nuvens da manhã e da tarde são nuvens inteiras de foto do Poly Haven, CC0, com a borda original, postas no lugar por `ceus3.py`: [Wasteland Clouds](https://polyhaven.com/a/wasteland_clouds_puresky) e [Hilly Terrain 01](https://polyhaven.com/a/hilly_terrain_01_puresky), de Jarod Guest e Sergej Majboroda; [Rocky Ridge](https://polyhaven.com/a/rocky_ridge_puresky), [Kloppenheim 05](https://polyhaven.com/a/kloppenheim_05_puresky) e [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06_puresky), de Greg Zaal e Jarod Guest. Sem imagem de IA dentro do arquivo.
- O gradiente da manhã segue as cores medidas no conceito aprovado de Brasília HD, usado só como referência de cor.
- O arquivo guarda luz de cena, não cor de tela: o script inverte a curva de tom do jogo com a exposição e a `forcaCeu` de cada hora em `look.js`. Mudar um lado pede refazer o outro.

## Céus de foto HDRI (25/12/2026)

- Fonte: panoramas HDR 4K do Poly Haven, licença CC0, baixados do endereço de cada um. Sem imagem de IA dentro dos arquivos.
- Conversão: `tools/ceu-hdri.py` tira o disco do sol (quem o desenha é a luz do mapa), gira o céu até o azimute dessa luz e grava 4096×2048 em WebP.
- O arquivo guarda luz de cena; `BRILHO` em `map_sky.js` e `brilhoCeu` em `look.js` devolvem a intensidade.

| Arquivo | Mapa | Original | SHA-256 |
|---|---|---|---|
| `textures/sky_morro.webp` | Escadão, Campo do Morro | [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), de Greg Zaal e Jarod Guest | `2f4ed87cf44e80a241f8791b730b1602bfb619150d51689862d604f222d7a9b4` |
| `textures/sky_lajes.webp` | Lajes | [Sunflowers](https://polyhaven.com/a/sunflowers_puresky), de Sergej Majboroda e Jarod Guest | `18a8d42a32b9abb4a6b217e55fc8bc18d63250bb4e1b84dce8b5d12faa147d90` |
| `textures/sky_loja.webp` | Loja | [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), de Greg Zaal e Jarod Guest | `44099cddd0c508aa0f1ab91c6b4f0ea6dcadf715e8ebfc85fa2f5078a775ca27` |
| `textures/sky_mansao.webp` | Mansão | [Kloofendal 38d Partly Cloudy](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky), de Greg Zaal e Jarod Guest | `6893f34a5127a34859c26b94681c870b40a0ac08a4ce190a3c30070f25ad18bc` |
| `textures/sky_posto.webp` | Posto | [Evening Road 01](https://polyhaven.com/a/evening_road_01_puresky), de Sergej Majboroda e Jarod Guest | `b8ce0c48a3bb6743ea7d8cd01af1f9147962544f10831db036a8d928179848c6` |
| `textures/sky_obras.webp` | Obras | [Drackenstein Quarry](https://polyhaven.com/a/drackenstein_quarry_puresky), de Andreas Mischok e Jarod Guest | `16e5e70b64dfea7fd83259d762483c153de09385218d109aa1f77a67779e4a92` |
| `textures/sky_atacadao.webp` | Atacadão | [Kloofendal 43d Clear](https://polyhaven.com/a/kloofendal_43d_clear_puresky), de Greg Zaal | `e4ca5a1647ed748c170f3fdb17c7f76de5a813fa3871c742c62983f2593fb6e3` |
| `textures/sky_favela.webp` | Quebrada | [Table Mountain 2](https://polyhaven.com/a/table_mountain_2_puresky), de Greg Zaal e Jarod Guest | `34f4249d53797363880e0f253014e241aee26b763674aef561e10e7f2b77cccf` |
| `textures/sky_ferro.webp` | Ferro Velho | [Scythian Tombs](https://polyhaven.com/a/scythian_tombs_puresky), de Sergej Majboroda e Jarod Guest | `875a710a07f277d671bc6f074bfeaae3efe5a7283934f9bf2d7293a2397360d5` |
| `textures/sky_planalto.webp` | Praça dos Poderes | [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), de Greg Zaal e Jarod Guest | `6415c047abf9e868c8b643c101c9cbae748f6738ba7b704a9c99872c46728461` |
| `textures/sky_aeroporto.webp` | Operação Flávio | [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06_puresky), de Greg Zaal e Jarod Guest | `75801c08c294e6558a1520778a08a6e51dbe36c341cb53018c5bb54255b0263b` |

## Céu da Invasão do Morro (26/12/2026)

- Asset: `textures/sky_invasao_morro_tarde.webp`, 4096×2048, SHA-256 `01283bc0459ef9383510f6c75e13a1201fe21c2a71431091d2fede804d3613bb`.
- Origem: pintado por `tools/invasao-morro-ceu.py`, sem foto e sem gerador de imagem: gradiente, clarão do lado do sol e nuvem de ruído. As cores do gradiente são as medidas no céu das artes aprovadas do mapa, usadas só como referência de cor.
- O disco do sol não está na imagem: quem o desenha é a luz de `LOOK.invasao_morro` em `public/js/look.js`, e o script usa a mesma direção.
