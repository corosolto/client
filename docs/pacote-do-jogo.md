# O pacote do jogo

Site, servidor e lojas usam a mesma entrega do jogo, presa por versão, commit e hash da simulação.
Ninguém lê o código do jogo com expressão regular: os dados saem prontos em `catalogo.json`.

## `jogo.json`

```json
{ "contrato": 1, "versao": "…", "commit": "…", "simHash": "…",
  "arquivos": [{ "caminho": "public/js/game.js", "bytes": 1, "sha256": "…" }] }
```

- `caminho` parte da raiz do repositório. Entra tudo que o commit guarda em `public/`, menos as bancadas
  (página solta em `public/*.html` e o que `scripts/prune-dist.mjs` tira), mais o que o servidor simula
  fora dela (`scripts/sim-hash.mjs --list`).
- Os bytes são os do commit. Árvore com mudança, ou checkout que troca fim de linha
  (`core.autocrlf`), é recusada.
- O mesmo commit gera sempre os mesmos bytes. Por isso o arquivo não vai para o git.

## O que fica fora e de onde vem

O lock não garante estes arquivos. Quem monta o jogo busca cada um à parte, na árvore do mesmo commit:

| Fica fora | Quem busca | O que confere |
|---|---|---|
| áudio: sons, `manifest.json` e `manifest.default.json` em `public/audio/` | `scripts/fetch-audio.sh` | `AUDIO_PACK_SHA256`, quando informado |
| armas privadas, com o GLB das granadas, em `public/private-assets/viewmodels/` | `scripts/fetch-viewmodels.sh` | `tools/viewmodels/vm-assets.manifest.json` |
| decalques de grafite em `public/img/decals/` | `scripts/fetch-decals.sh` | lista `DECAL_FILES`, por `assert:assets` |
| personagens do Studio em `/packs/` | o navegador, na origem de `pack-origin.js`; cópia local por `scripts/fetch-studio-packs.mjs` | `manifestSha256` em `content-releases.js` |

## `jogo.lock.json`

É o que o consumidor guarda. `manifesto` é o SHA-256 do `jogo.json`. `repo` aceita `corosolto/client`
e `corosolto/game`, porque o repositório muda de nome.

```json
{ "repo": "corosolto/client", "commit": "…", "versao": "…", "simHash": "…", "manifesto": "…" }
```

## Como usar

| Quero | Comando, na árvore do jogo |
|---|---|
| gerar o pacote e o lock em `dist/jogo/` | `npm run pacote` |
| conferir a árvore que baixei contra o meu lock | `node scripts/pacote-jogo.mjs --confere=<jogo.lock.json>` |
| ver o resultado num commit que não é de release | `npm run pacote -- --ensaio` |

O navegador anuncia o `SIM_HASH` de `public/js/version.js`, e só o release o atualiza. Entre dois
releases ele fica velho, e o servidor poderia aceitar um navegador que simula outro código. Por isso
só commit de release gera lock e só ele passa no `--confere`. O ensaio grava em `dist/jogo-ensaio/`,
nunca grava lock e não confere. Gerar de novo numa pasta apaga antes o lock que estava lá.

`package.json` e `public/js/version.js` precisam dizer a mesma versão.

`npm ci` precisa ter rodado, ou o atalho `three` do release precisa existir.

## `catalogo.json`

Mora em `public/jogo/catalogo.json`, versionado, com `personagens`, `armas`, `mapas`, `faccoes` e
`rotas`. Mudou um desses no jogo? Rode `npm run gen:catalogo`; `npm run eval:pacote` acusa o esquecimento.
