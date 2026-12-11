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

Ao subir o wrangler em `main`, refaça o ensaio: rode o `versions upload` dentro do proxy contra
uma API falsa e compare as linhas do registro com a tabela.

O POST de versão passa uma vez por execução do workflow: o primeiro cria o marcador
`post-versao` em `--estado` (abertura exclusiva) antes de repassar, e qualquer outro POST,
inclusive o retry interno do wrangler depois de timeout ou 5xx, recebe 403.

## `listar-versoes.mjs`

Roda dentro do proxy e lê todas as versões do `csb-staging`, página a página
(`page`/`per_page`), até a página vazia ou `result_info.total_count`. Imprime
`{"versoes": N, "comTag": [ids]}` com as versões cuja anotação `workers/tag` é a tag pedida.
Página repetida, resposta fora do formato ou mais de 400 páginas reprovam.

## Testes

```bash
node --test tools/cf/versao-staging/tests/*.test.mjs
```
