# O pacote do jogo

Site, servidor e lojas usam a mesma entrega do jogo, presa por versão, commit e hash da simulação.
Ninguém lê o código do jogo com expressão regular: os dados saem prontos em `catalogo.json`.

## `jogo.json`

```json
{ "contrato": 1, "versao": "…", "commit": "…", "simHash": "…",
  "arquivos": [{ "caminho": "public/js/game.js", "bytes": 1, "sha256": "…" }] }
```

- `caminho` parte da raiz do repositório. Entra tudo que o git guarda em `public/`, menos as bancadas
  que `scripts/prune-dist.mjs` tira, mais o que o servidor simula fora dela (`scripts/sim-hash.mjs --list`).
- O mesmo commit gera sempre os mesmos bytes. Por isso o arquivo não vai para o git.
- Áudio, armas privadas, decalques sem licença e pacotes do Studio não estão no git e não entram aqui.

## `jogo.lock.json`

É o que o consumidor guarda. `manifesto` é o SHA-256 do `jogo.json`.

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
só commit de release gera lock; o ensaio gera o `jogo.json` e mais nada.

`npm ci` precisa ter rodado, ou o atalho `three` do release precisa existir.

## `catalogo.json`

Mora em `public/jogo/catalogo.json`, versionado, com `personagens`, `armas`, `mapas`, `faccoes` e
`rotas`. Mudou um desses no jogo? Rode `npm run gen:catalogo`; `npm run eval:pacote` acusa o esquecimento.
