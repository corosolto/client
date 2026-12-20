# Texturas Poly Haven do conjunto `hd_lajes`

Todas do Poly Haven (https://polyhaven.com), licença **CC0 1.0**, baixadas em 2K JPG em 10/11/2026 pela API
`https://api.polyhaven.com/files/<slug>` e convertidas para WebP 1024 px (ImageMagick). Nos mapas de cor o AO do
conjunto foi multiplicado (nível 30–100%) e a saturação reduzida (valor na tabela). Neste estágio, o kit HD do Córrego consome os arquivos.

| Arquivo | Slug | Página | Mapa de origem | Saturação |
|---|---|---|---|---|
| `reboco_cor_rug.webp` | `concrete_wall_003` | https://polyhaven.com/a/concrete_wall_003 | diff + ao (RGB), rough (alfa) | 45% |
| `reboco_normal.webp` | `concrete_wall_003` | idem | nor_gl | – |
| `piso_cor_rug.webp` | `concrete_floor_02` | https://polyhaven.com/a/concrete_floor_02 | diff + ao (RGB), rough (alfa) | 70% |
| `piso_normal.webp` | `concrete_floor_02` | idem | nor_gl | – |
| `forma_color.webp` | `wood_textured_concrete` | https://polyhaven.com/a/wood_textured_concrete | diff + ao | 60% |
| `forma_normal.webp` | `wood_textured_concrete` | idem | nor_gl | – |
| `chapa_color.webp` | `worn_corrugated_iron` | https://polyhaven.com/a/worn_corrugated_iron | diff + ao | 100% |
| `chapa_normal.webp` | `worn_corrugated_iron` | idem | nor_gl | – |

Os dois `*_cor_rug.webp` juntam cor e rugosidade num arquivo (Pillow, WebP com alfa, qualidade 74): uma textura e uma
leitura a menos por material.

Autores (crédito não exigido pela CC0): Dimitrios Savva, Rico Cilliers, Rob Tuytel,
Jenelle van Heerden.
