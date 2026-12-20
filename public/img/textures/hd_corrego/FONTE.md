# Texturas do kit HD do Córrego

Rodadas 1 e 2 **não geram textura própria**: `public/js/map_corrego_hd.js` reutiliza conjuntos CC0 e
canvas gerados na hora. Neste PR os conjuntos `hd_lajes` (Poly Haven, CC0) e `hd_corrego` (r26, Mint) entram no repositório
junto com o kit; o peso novo em disco está anotado no fim deste arquivo.

| Uso no Córrego | Arquivo reutilizado | Origem (ver FONTE.md do conjunto) |
|---|---|---|
| Rua (cimentado em placas + remendo de asfalto), parede/rampa/fundo do canal | `hd_lajes/piso_cor_rug.webp` + `piso_normal.webp` | Poly Haven `concrete_floor_02`, CC0 |
| Embasamento, lajes, platibanda, pilares, postes, cruzetas, vigas/pilares/tablado da travessia (ex-madeira escura), entulho e manilha do leito | `hd_lajes/forma_color.webp` + `forma_normal.webp` | Poly Haven `wood_textured_concrete`, CC0 |
| Reboco pintado das casas e muros (8 tintas autorais mantidas) | `hd_lajes/reboco_cor_rug.webp` + `reboco_normal.webp` | Poly Haven `concrete_wall_003`, CC0 |
| Telhados e barracos de chapa | `hd_lajes/chapa_color.webp` + `chapa_normal.webp` | Poly Haven `worn_corrugated_iron`, CC0 |
| Tijolo sob o reboco descascado; grão do bloco cerâmico (padrão de bloco 39 × 19 cm é por shader, relevo = `reboco_normal`) | `pbr_bricks051_color.webp` (já usado pelo mapa) | ambientCG `Bricks051`, CC0 |
| Tábua cinza / compensado (ponte, tapume, barraco de passagem) | `tex_madeira.webp` do próprio mapa, só recolorida por shader | autoral |
| Janelas (9 tipos) e portas (5 tipos) nos vãos das casas | atlas canvas 1024² de `hd_detalhes_lajes.js` (`atlasJanelas`, `atlasPortas`), dispostos em `desliga()` | desenhado no kit |
| Porta de enrolar e placas pintadas das bocas de comércio | tela canvas 1024 × 512 de `hd_cenografia_corrego.js` (`telaComercio`, letras de `pintaLetreiro`) | desenhado no kit |

> `chapa_normal.webp` (275.772 B, 1024², SHA-256 `34cfa98bf11c07168867ca149af31d3ee5c0813a47e50253e66347d944fddce7`):
> recuperado do build de evidência do PR #1458 (`2026-12-04-pr1458-670015f6/dist-pr`), em que os 7 demais `hd_lajes`
> são byte-idênticos aos entregues neste PR — ou seja, é o normal do mesmo conjunto do `chapa_color.webp`.
> Origem e licença do conjunto: Poly Haven `worn_corrugated_iron`, CC0.

Os arquivos `hd_lajes` são carregados diretamente por `map_corrego_hd.js`. A cenografia de Lajes permanece no repositório, sem chamada em runtime nesta etapa. A proveniência original dos conjuntos Poly Haven está no histórico: [`FONTE.md` do kit Lajes no commit 7feecef62](https://github.com/corosolto/client/blob/7feecef62/public/img/textures/hd_lajes/FONTE.md).

## Rodada 26: três conjuntos PBR gerados no Mint (mint.gg)

Gerados por texto (sem imagem de referência) em 27/11/2026 na conta Pro do dono, projeto "CORO SOLTO — Mapas HD", 100 créditos
cada. PNG 1024 px do Mint convertidos para WebP com `sharp`: cor (RGB) + rugosidade (alfa) num arquivo, normal em outro.
Originais (cor, normal, rugosidade, altura, metalness) e manifestos em `scratchpad/lane/r26/mint-materiais/` (local).

### Licença

Termos de Serviço do Mint (https://docs.mint.gg/terms-of-service): em vigor desde 24/04/2026, última atualização 07/05/2026,
lidos em 27/11/2026. Seção 4, texto literal:

> As between you and Mint, you keep the rights you have in your User Content. To the extent Mint has rights in AI-generated output
> created for you through the Services, Mint assigns those rights to you, subject to your compliance with these Terms, payment
> obligations, third-party rights, and applicable law.

- Conta que gerou: a conta Pro do dono do repositório no Mint, projeto "CORO SOLTO — Mapas HD".
- Licença resultante: os direitos que o Mint tiver sobre a saída são cedidos ao titular da conta, que publica os três conjuntos
  neste repositório (decisão dele em 28/11/2026).
- Limites da cláusula: a cessão depende do cumprimento dos termos e do pagamento, e não garante que a saída seja única nem livre
  de direitos de terceiros.

| Arquivo | Material no Mint | ID do asset | Uso previsto | Peso |
|---|---|---|---|---|
| `bloco_cor_rug.webp` + `bloco_normal.webp` | "Bloco baiano 29x19" | `w178nvmvp7x1e727ytfv729gp98k16pk` | bloco cerâmico à vista (crítica A1) | 482 KB + 281 KB |
| `fibro_cor_rug.webp` | "Telha de fibrocimento" | `w173zp2kj7ejyzkzn78x5kzpc98k09qq` | telhados (A2) | 521 KB |
| `tabua_cor_rug.webp` + `tabua_normal.webp` | "Tapume de madeirite" | `w17cx36bd8mg91pcf63cg49rgd8k0m5g` | tábua vertical dos barracos (A4) | 294 KB + 123 KB |

Cuidados medidos nos arquivos:
- O normal do fibro (`fibro_normal.webp`, gerado no r26 junto do `fibro_cor_rug.webp`) não entra neste PR: nenhum código o
  referencia — o relevo das ondas do fibrocimento vem do shader (`chapaR26` lê o `fibro_cor_rug` como cor + rugosidade no
  alfa). A tabela acima registra só o que existe no repositório.
- `bloco`: o ladrilho tem 2 blocos de largura por 6 fiadas de altura, com face 3:1. Para o bloco real de 29 x 19 cm projetar com
  repetição anisotrópica: 1 ladrilho = 0,60 m de largura x 1,26 m de altura. Média da cor: sRGB 205/135/105 (linear 0,641 / 0,261 / 0,159).
- `fibro`: ondas na vertical do ladrilho, linha de recobrimento horizontal 1 vez por ladrilho. Média sRGB 189/190/181.
- `tabua`: tábuas na vertical. Média sRGB 167/165/162.
- A rugosidade do Mint sai baixa (média 0,23–0,26): não usar o alfa direto; remapear para 0,7–1,0 ou fixar no material.
- Normal usado como OpenGL (verde para cima); nas capturas de 27/11/2026 o relevo não leu invertido.

A terra batida da rua (r26) reutiliza `hd_sertao/dry_ground_rocks_cor.webp` (Poly Haven, CC0; ver `hd_sertao/FONTE.md`), lida só em
mips altos: entra a mancha de baixa frequência, sem a trinca do conjunto.

Cada textura da pasta tem uma versão `_512.webp` ao lado, gerada por `npm run hd:512` e usada nos degraus mais baixos
da qualidade adaptativa (ver `docs/hd-kit/corrego.md#hd1-flag`).
