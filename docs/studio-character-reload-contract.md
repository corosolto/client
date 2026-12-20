# Contrato de recarga dos personagens (Studio)

> POR QUE ESTE DOCUMENTO EXISTE: o `nanica` entrou no jogo com o pacote de
> personagem sem o clipe `reload_pistol`, e 32 dos 33 pacotes o têm. O CI não
> pegou porque `tools/eval/tp-reload-paired-check.mjs` exercitava só armas de
> DUAS MÃOS — `reload_pistol` não era testado para NENHUM personagem. Aqui está
> o contrato, a medição e o que falta para o `nanica` fechar.

## 1. O contrato

O runtime 3P não pergunta "que clipe este personagem tem": ele pergunta "que
clipe esta ARMA pede" (`public/js/glbchars.js`, `_startReloadClip`):

```
arma de DUAS MÃOS -> reload_rifle
arma de UMA MÃO   -> reload_pistol   (pistol, deagle, revolver38; a faca é do outro lado)
```

`ONE_HANDED` vive em `public/js/weapons.js`. Todo personagem do elenco pode
receber uma pistola, então **todo pacote do Studio tem que trazer os dois
clipes**. A lista é `STUDIO_REQUIRED_RELOAD_CLIPS` em
`public/js/data/content-releases.js` — uma fonte só para o runtime e para a
régua.

Sem `reload_pistol` no pacote, a recarga do corpo não tem clipe de braco. O
runtime cai no overlay procedural (`reloadK`), a mão vai ao pente pelo mesmo
CCD e o braço não acompanha o clipe.

## 2. A medição (2026-12-18, 33 pacotes)

Varredura de `STUDIO_PACK_ROOT=/var/lib/corosolto/studio-packs`
(`character/<id>/<versão>/animations/combat.glb`, SHA-256 de cada arquivo):

| personagem | versão | clipes de recarga | falta |
| --- | --- | --- | --- |
| 32 dos 33 | — | `reload_rifle`, `reload_pistol` | — |
| **nanica** | 0.2.2 | `reload_rifle` | **`reload_pistol`** |

O manifesto publicado do `nanica` registra o motivo da ausência:
`omitted extra reload_pistol (dropped from animations/combat.glb): clip QA hand
R stretch 2.554× @1.0606s > 2.5 [clip: RightHand]`.

## 3. O nanica: por que a reexportação NÃO é segura

O rig é **idêntico** — 29 nós, 24 ossos, mesma ordem — entre `nanica`
0.2.0/0.2.2, `corisco`, `tiradentes`, `vlad` e `capitao-caveira`; e o clipe
tem a mesma origem em todos (`ual/ual1/Pistol_Reload retargeted to meshy-28`).
Isso faria parecer que reexportar de um pack irmão é seguro. **Não é**: o rig
igual não é o corpo igual. O clipe carrega o movimento da raiz em METROS do
corpo de origem.

Medido com a ferramenta do Studio (`tools/animations/clip-qa.mjs` do repo
`corosolto/studio`), medindo o clipe no corpo errado:

| clipe | corpo | chão (cm) | quadril (× bind) | mão direita (×) |
| --- | --- | --- | --- | --- |
| `reload_pistol` do **corisco** | **nanica** | **+25,42** (flutua) | **1,363** | 2,554 |
| `reload_pistol` do **nanica 0.2.0** | **corisco** | **−26,79** (afunda) | **0,682** | 1,836 |
| `reload_pistol` do **nanica 0.2.0** | **nanica** | −0,05 | 0,979 | **2,554** (teto 2,5) |
| `reload_pistol` do **corisco** | **corisco** | −0,06 | 0,949 | 1,836 |

Leitura: o clipe do irmão, no corpo do `nanica`, levanta o quadril para
1,363× — o corpo flutua 25 cm do chão. O clipe do próprio `nanica` fica na
pose certa, mas é exatamente o que o clip QA do Studio reprovou (mão direita
2,554× contra o teto de 2,5×). E o estiramento é do **corpo**, não do clipe:
no corpo do `corisco` o mesmo clipe passa (1,836×). Nenhuma reexportação de
pack satisfaz o teto de 2,5× no corpo do `nanica`.

**Conclusão: a Parte 1 (reexportar o clipe do `nanica`) está BLOQUEADA**, e o
bloqueio não é do rig e sim do corpo e da re-retarget. O que fecha:

1. Studio: re-retargetar `ual/ual1/Pistol_Reload` para o corpo do `nanica` e
   reparar o peso da mão direita até o estiramento ≤ 2,5×.
2. Publicar o pacote `0.2.3` no CDN (`packs/character/nanica/0.2.3/...`) — a
   origem pública é `https://assets.corosolto.com.br` e a publicação é
   `node scripts/publish-studio-packs.mjs --root <raiz>` (credenciais R2 no
   ambiente; nada neste repositório).
3. Só então mover o pin em `public/js/data/content-releases.js` (versão +
   `manifestSha256` + `manifestUrl`).

Até lá, a lacuna fica **ABERTA e visível**: o portão
`tools/eval/character-reload-clips-check.mjs` imprime a lacuna a cada rodada,
com a prova, a partir do registro `tools/eval/character-reload-clips-excecoes.json`.

## 4. O portão

```
node tools/eval/character-reload-clips-check.mjs            # a régua
node tools/eval/character-reload-clips-check.mjs --self-test # + os 10 mutantes
```

Ele varre **todos** os personagens fixados em `content-releases.js` e, para
cada um, confere:

- o SHA-256 do `manifest.json` contra o pin e a identidade do manifesto;
- **todo** arquivo do inventário (`files[]`): caminho seguro, presente no
  pacote, bytes e SHA-256. O escopo é o inventário — arquivo em disco fora dele
  não é deste portão (o fetch do CI só baixa o inventário);
- a presença **de verdade** dos clipes: declarados em `animations.extra`, com o
  arquivo no inventário e o GLB contendo uma animação com esse nome (o nome no
  manifesto não basta).

**Cobertura.** Todo personagem fixado é contabilizado: medido, ou pulado com
motivo explícito. Cobertura incompleta **nunca** é verde:

| modo | pacote fixado ausente | raiz ausente |
| --- | --- | --- |
| completa (`--completo`, `RELOADCLIPS_COBERTURA=completa`, ou CI) | reprova | reprova |
| local (padrão) | sai 78 (não medido) | sai 78 |
| parcial explícito (`--parcial`, `RELOADCLIPS_COBERTURA=parcial`) | sai 0, impresso como PARCIAL | sai 78 |

Download que falhou, ou raiz que o passo `studio-packs` não exportou, cai em
"raiz ausente" — e no CI isso reprova. Pacote presente na raiz e não fixado
aparece na saída como informação: é o próximo a entrar no jogo.

**Exceção.** Uma lacuna só passa com uma entrada no registro
`tools/eval/character-reload-clips-excecoes.json` que carregue a **prova**
(medição, motivo, bloqueio e o que falta) e que esteja:

- presa ao pin: `versao` e `manifestSha256` têm que bater com
  `content-releases.js`. O pin andou, a exceção venceu e a régua reprova;
- documentada: o manifesto pinado registra a omissão do clipe com o mesmo
  estiramento e o mesmo teto, e **todo** número do `medido` aparece no manifesto
  pinado ou neste documento. Número sem fonte não sustenta exceção — e nada aqui
  pede métrica nova;
- de pé nos próprios números: o estiramento medido tem que ultrapassar o teto.

Entrada sem prova, vencida, sem documentação ou obsoleta (o clipe já voltou)
**reprova** a régua. Exceção cujo pacote não está na raiz é impressa como NÃO
VERIFICADA — a evidência não foi conferida contra o manifesto pinado.

Mutantes (a prova de que a régua morde; `--self-test` roda todos):
`sem-reload-pistol` (pacote sem o clipe), `glb-sem-o-clipe` (manifesto declara,
GLB não tem), `excecao-sem-prova` (exceção sem medição), `excecao-vencida` (o
pin andou), `excecao-obsoleta` (o clipe já voltou), `excecao-sem-documentacao`
(teto que o manifesto não registra, número sem fonte, estiramento abaixo do
teto), `inventario-divergente` (arquivo fora do clipe diverge do inventário),
`arquivo-ausente` (arquivo do inventário sumiu), `pacote-ausente` (um pacote só
na raiz) e `raiz-ausente` (sem raiz). Todos têm de ser reprovados.

## 5. O que o runtime faz hoje

O `nanica` **já** tem a recarga de pistola animada: o pack compartilhado
`public/models/anims/extras.glb` traz `reload_pistol` e o runtime o liga por
NOME DE OSSO (`upperClip`, `public/js/glbchars.js`), o mesmo rig
`meshy-28` em 22 ossos. Medido no runtime real (corpo do `nanica` + pistola):
`_upperName = reload_pistol`, a mão anda 33 cm durante a recarga.

Ou seja: **hoje o buraco é de contrato do pacote, não de animação em jogo** — o
clipe do próprio personagem não existe no pacote dele, e quem cobre a lacuna é o
acervo legado compartilhado. O portão acima cobra o contrato do pacote porque é
o que o Studio controla; o acervo compartilhado é a rede de segurança, não o
contrato.
