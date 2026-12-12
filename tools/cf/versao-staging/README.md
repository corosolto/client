# Ferramentas do `cf-staging-version`

Rodam a partir do commit de `main` que executa `.github/workflows/cf-staging-version.yml`,
nunca do commit enviado como versão. Só Node 22 e módulos nativos.

## `proxy-api.mjs`

Proxy HTTP em `127.0.0.1`, porta aleatória, que o wrangler usa como `CLOUDFLARE_API_BASE_URL`.

```bash
PROXY_CF_TOKEN=<token> CLOUDFLARE_ACCOUNT_ID=<conta> \
  node proxy-api.mjs --perfil=upload --registro=<arquivo> --estado=<dir> -- <comando...>
```

- O comando filho recebe `CLOUDFLARE_API_TOKEN` com uma chave aleatória desta execução. O proxy
  troca essa chave pelo token real só nas chamadas da lista. O token real não entra no ambiente
  do filho.
- Fora da lista (método + caminho + chaves de query), a resposta é 403, nada vai à Cloudflare,
  e o proxy sai com 3 mesmo que o comando tenha passado. O wrangler engole a falha do PATCH de
  tags; o código 3 é o que reprova o run.
- Cada pedido vira uma linha no registro: método, caminho com a conta trocada por `<conta>`,
  status e motivo da recusa. Cabeçalhos e corpos não são registrados.

### Perfil `upload`

Derivado do `wrangler versions upload` 4.164.0 com o `wrangler.staging.toml` (sem `[env.*]`,
sem Durable Objects, filas ou workflows, com `[vars]`, R2 e assets):

| Método | Caminho (sob `/accounts/<conta>`) | Função do wrangler |
|---|---|---|
| GET | `/workers/services/csb-staging` | `preUploadApiChecks` (tags e tag do script) |
| GET | `/workers/scripts/csb-staging/secrets` | `checkRemoteSecretsOverride` (há `[vars]` e bindings) |
| GET | `/workers/scripts/csb-staging/versions` | lista de versões, query `page`, `per_page`, `deployable` |
| POST | `/workers/scripts/csb-staging/assets-upload-session` | `syncAssets` abre a sessão |
| POST | `/workers/assets/upload` (`?base64=true`) | `syncAssets` envia os lotes com o JWT da sessão |
| POST | `/workers/assets/upload/<hash de 32 hex>` | `syncAssets` no modo de um asset por pedido, decidido pelo JWT |
| POST | `/workers/scripts/csb-staging/versions` (`?bindings_inherit=strict`) | `uploadWorkerVersion` |
| GET | `/workers/workers/csb-staging` | `getWorkerSubdomain` (URL de preview) |

Os uploads de asset seguem com o `Authorization` do JWT da sessão, sem o token. Ficam de fora,
entre outros: `PATCH .../script-settings` (o wrangler o chama quando as tags relidas têm
`cf:service=`/`cf:environment=`), deployments, schedules, subdomain, rotas, domínios e
qualquer escrita em R2.

O workflow para se o wrangler instalado em `main` não for o `WRANGLER_VERSAO` do proxy. Ao
subir o wrangler, refaça o ensaio (o `versions upload` e o `r2 object get` dentro do proxy, contra
uma API falsa), compare as linhas do registro com as tabelas e só então mude a constante.

O POST de versão passa uma vez por execução do workflow: o primeiro cria o marcador
`post-versao` em `--estado` (abertura exclusiva) antes de repassar, e qualquer outro POST,
inclusive o retry interno do wrangler depois de timeout ou 5xx, recebe 403. Quando esse POST volta
2xx, o proxy grava o `result.id` da resposta em `--estado/versao-enviada` (modo 600) antes de
devolvê-la ao cliente e acrescenta `versão <id>` à linha do registro. O passo de envio escreve
esse ID no resumo antes de ler a saída do wrangler, o subdomínio ou a lista; com o marcador
`post-versao` e sem `versao-enviada`, o resumo marca o POST como inconclusivo. A reexecução do
run (`github.run_attempt` acima de 1) é recusada no primeiro passo, porque o `--estado` do run
anterior se perdeu e o POST dele pode ter gravado a versão sem aparecer ainda na lista.

### Perfil `r2`

Para as duas leituras de pacote privado com `CF_WORKERS_TOKEN`: só `GET
/accounts/<conta>/r2/buckets/corosolto-private/objects/<chave>`, com a chave restrita a
segmentos `[A-Za-z0-9._-]` sem `.`/`..`. É a única chamada do `wrangler r2 object get --remote`.

## `listar-versoes.mjs`

Roda dentro do proxy e lê todas as versões do `csb-staging`, página a página
(`page`/`per_page`), até juntar o `result_info.total_count` que a API declara. Imprime
`{"versoes": N, "comTag": [ids]}` com as versões cuja anotação `workers/tag` é a tag pedida.
Reprovam: `total_count` ausente ou mudando entre páginas, página vazia antes do total, mais
versões que o total, `total_pages` (quando vem) que não fecha com o total, página repetida,
resposta fora do formato ou mais de 400 páginas.

## Isolamento do build

O `npm ci` e o `npm run build:cf` do commit enviado rodam código de terceiros. Por isso:

1. As ferramentas (este diretório e o wrangler de `main`) são instaladas com
   `npm ci --ignore-scripts`, sem `go+w`, e o `hash-ferramentas.sh` (caminho, tipo, modo, dono,
   alvo de link e conteúdo) vira saída do passo antes de qualquer script de terceiros rodar.
2. Os pacotes privados são lidos em seguida, no checkout do runner, pelo wrangler das
   ferramentas (`bin/npx` atende só `npx --no-install wrangler r2 object get`) dentro do proxy
   no perfil `r2`. O `fetch-audio.sh` sem `--prefetch-r2` e o `fetch-viewmodels.mjs` pulam o
   download quando o `manifest.json` e os GLB conferidos já estão no lugar.
3. `build-isolado.sh` cria o usuário `construtor` (só o próprio grupo, em `cron.deny` e
   `at.deny`), prova que ele não usa sudo nem escreve nas ferramentas, no checkout, no
   diretório do node ou nos arquivos do runner, copia a árvore sem `node_modules`/`dist` para a
   casa dele e roda `npm ci && npm run build:cf` num `systemd-run` com ambiente limpo (sem token),
   `NoNewPrivileges` e `/tmp` próprio. Depois mata todo processo do usuário, trava a conta, aceita
   em `dist/` só arquivo comum (sem hard link) e diretório, copia `dist/` de volta e confere o
   hash das ferramentas.

## Testes

```bash
node --test tools/cf/versao-staging/tests/*.test.mjs
```

`tests/passos.mjs` extrai os blocos `run:` do workflow, e `tests/workflow.test.mjs` roda o texto
real desses passos com comandos e API falsos.
