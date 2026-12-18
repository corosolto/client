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
- O token fica no ambiente do proxy e do passo, processos do runner. No workflow, todo filho que
  roda código de terceiros passa por `cliente-isolado.sh roda` e vira outro UID (abaixo). O
  proxy roda com `umask 077`: registro e marcadores ficam em 600, o `--estado` em 700, dentro de
  `$PROXY_PRIVADO` (700, do runner).
- Fora da lista (método + caminho + chaves de query), a resposta é 403, nada vai à Cloudflare,
  e o proxy sai com 3 mesmo que o comando tenha passado. Rota sem query na tabela recusa qualquer
  `?`, mesmo vazio; nas outras, cada parte depois do `?` é `chave=valor` com chave da lista, sem
  `&` sobrando. `#` em qualquer ponto também é recusado. O wrangler engole a falha do PATCH de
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
| GET | `/workers/workers/csb-staging/versions` | `listar-versoes.mjs`, query `page`, `per_page` (o wrangler não chama) |
| GET | `/workers/workers/csb-staging/versions/latest` | `listar-versoes.mjs`, sem query (o `PATCH` no mesmo caminho cria versão e fica de fora) |
| GET | `/workers/scripts/csb-staging/deployments` | `listar-versoes.mjs`, sem query: o primeiro é o deployment atual |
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

Roda dentro do proxy e lê todas as versões do `csb-staging`, página a página:
`listar-versoes.mjs --tag=<12 hex>`. Imprime `{"versoes": N, "comTag": [ids], "maisRecente": number,
"urlsComTag": {...}}` com as versões cuja anotação `workers/tag` é a tag pedida.

Lê a [lista da Workers API](https://developers.cloudflare.com/api/workers/versions/methods/list/),
`GET /accounts/<conta>/workers/workers/csb-staging/versions` (`worker_id` "can be ID or name"). É ela
que documenta `annotations["workers/tag"]` ("User-provided identifier for the version") em cada
versão; a [lista legada](https://developers.cloudflare.com/api/workers/legacy/scripts/versions/methods/list/)
em `/workers/scripts/.../versions` documenta só `id`, `metadata` e `number`, e nela a ausência da tag
não prova nada. `result` é a lista; `annotations` fora de objeto ou `workers/tag` fora de string
reprovam, e a resposta no formato legado (`result.items`) também. `per_page` documentado vai de 1 a 100.

A primeira página com menos de `per_page` versões é a última, e, se ela não veio vazia, a página
seguinte precisa vir vazia. Essa página a mais reprova a API que corta `per_page` abaixo do pedido
ou ignora `page`, que de outro modo pareceriam uma lista curta.

Uma página vazia no meio da lista é indistinguível do fim. Por isso a lista só vale como barreira do
POST quando a completude é provada por dados documentados, e qualquer falha para o passo antes do
envio:

1. `GET .../versions/latest` ("the most recently created Worker version") antes e depois da leitura
   devolve o mesmo objeto, campo a campo, e essa versão está na lista. Nenhuma versão listada passa
   do `number` dela, e nenhum `number` se repete. Um mesmo `id` não pode trazer valores diferentes:
   todo campo presente em `latest` e na lista (`created_on`, `urls`, `annotations` e os demais) precisa
   ser igual nas duas, e o deployment atual não pode repetir um `version_id`. Essa conferência vem
   antes da prova de cobertura do item 4, porque a idade de uma versão define o piso dela.
2. Toda versão listada tem `id` UUID, `number` inteiro a partir de 1 e `created_on` (os três
   obrigatórios no contrato), e `created_on` não diminui quando `number` cresce. `created_on` é
   `date-time` no contrato: só vale RFC 3339 com data e hora completas e data de calendário real
   (`"0"`, data sem hora ou 30 de fevereiro, que o `Date.parse` aceita, reprovam).
3. O deployment atual (primeiro de `GET /workers/scripts/csb-staging/deployments`, "the latest
   deployment actively serving traffic") existe e tem `versions` não vazio, cada item com
   `version_id` UUID e `percentage` de 0 a 100, somando 100 ("percentages across all objects must
   total 100"). Toda versão dele está na lista.
4. Completude, sempre, com ou sem totais: a lista precisa trazer todo `number` que a [retenção
   documentada](https://developers.cloudflare.com/workers/versions-and-deployments/#version-retention)
   mantém: as 100 mais recentes, e toda versão mais nova que alguma listada criada há mais de 31 dias
   (30 documentados e um de folga para o relógio). Abaixo disso a retenção permite a ausência, mas
   não prova que a versão foi apagada, nem as leituras de `latest`, da lista e dos deployments são
   atômicas entre si; quem responde pelos disparos anteriores é o histórico de runs (`tentativas.mjs`). A
   versão implantada, que a retenção também mantém, já foi conferida no item 3.

Com mais de 100 versões em 30 dias, nenhuma versão listada prova que uma ausente tem mais de 30
dias. A lista então só passa se trouxer todo `number` de 1 até o de `latest` (103 versões de um dia,
todas listadas, passam), e qualquer ausência para o passo antes do POST. Um `total_count` igual ao
que veio não muda isso: a API que devolve 4 a 103 de 103 versões de um dia e declara 100 contradiz a
retenção e reprova.

`result_info` é opcional no contrato. Quando vem, cada campo presente é conferido e nunca dispensa
a prova acima: `page`, `per_page` e `count` iguais ao pedido e ao recebido; `total_count` e
`total_pages` iguais em todas as páginas e coerentes entre si (`total_pages` = teto de
`total_count`/`per_page`, ou 0 ou 1 para lista vazia); página curta ou vazia antes do total, versões
acima do total ou além das páginas declaradas, e fim numa página diferente da declarada reprovam.
Cada total declarado também é conferido contra `latest.number` e a retenção: `total_count` fica
entre `min(number, 100)` e `number`, e `total_pages` entre os tetos desses dois valores por
`per_page`. Fora disso a resposta se contradiz e o passo para.
Também reprovam página repetida, versão sem `id`, resposta fora do formato e mais de 400 páginas.

`total_pages` sozinho não vira contagem. O contrato o descreve como "The number of total pages in
the entire result set"; com `per_page=1` ele contaria versões, mas a completude já não depende de
nenhum total (item 4), e a leitura com uma versão por página custaria uma requisição por versão.
Por isso o pedido segue com `per_page=100` e o total de páginas só serve para achar contradição.

### A tag que a leitura não traz

No contrato da lista, `annotations` ("Metadata about the version.") e
`annotations["workers/tag"]` ("User-provided identifier for the version. Maximum 100 bytes.") são
opcionais. `workers/triggered_by` ("Operation that triggered the creation of the version.") é só
leitura, mas também opcional. A lista só aceita `page` e `per_page`, o detalhe da versão pede o
`version_id`, e nenhum dos POSTs de versão documenta chave de idempotência. Não há, portanto, campo
ou filtro documentado que prove que uma versão sem `annotations` na resposta não leva a tag. Uma
API que omite o campo fez dois disparos seguidos criarem uma versão cada.

Por isso a Workers API não serve de registro das tentativas deste workflow. A tag continua como
defesa em profundidade: uma versão com a tag do commit, na lista ou em `latest`, para o envio antes do
POST, e depois do envio o passo exige exatamente uma versão com a tag, a do ID que a resposta do POST
trouxe. Versão sem a tag legível (como os envios do `cf-staging-deploy`, que usam `--message` sem
`--tag`) não bloqueia nem conta como duplicata; quem impede o segundo envio do mesmo commit é o
histórico de runs, na seção `tentativas.mjs`. Se a API omitir `annotations` também na versão que este
run criou, a conferência depois do envio reprova o run (o POST único já aconteceu).

### A origem que o verificador consulta

O wrangler monta a URL de preview com o sufixo que lê em `GET /workers/workers/csb-staging`, e esse
valor sozinho não prova a que versão a URL leva. Depois do envio, o passo aceita a URL só se ela tem
a forma `https://<8 hex do ID>-csb-staging.<subdomínio>.workers.dev` (com `/` final opcional) e é
igual, inteira, a exatamente um elemento das `urls` da versão criada na lista da Workers API (o
elemento pode ter a `/` final). O campo é obrigatório no contrato ("All routable URLs that always
point to this version. Does not include alias URLs"); versão sem ele, com algo além de lista de
strings, ou com caractere de controle (quebra de linha inclusive) em qualquer elemento reprova a
leitura. Lista que não traz a URL, ou que a traz mais de uma vez, reprova o passo sem gravar `url`
na saída. O resumo marca a URL do wrangler como ainda não conferida
até essa checagem passar.

## `tentativas.mjs`

Uma tentativa de envio por commit aprovado. Roda no passo `Confere que o commit não teve outro run`,
antes de qualquer token da Cloudflare, com o token do job (`contents: read`, `actions: read`):
`tentativas.mjs --sha=<40 hex>`. O registro é o histórico de runs deste workflow no GitHub, que a
Cloudflare não controla e que nenhum escritor da Cloudflare altera.

O workflow define `run-name: cf-staging-version ${{ inputs.sha }}`. A [sintaxe de
workflow](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#run-name)
diz: "The name for workflow runs generated from the workflow." e "This value can include expressions
and can reference the github and inputs contexts." O nome volta em `display_title`, campo obrigatório
de cada run na [lista de runs de um
workflow](https://docs.github.com/en/rest/actions/workflow-runs#list-workflow-runs-for-a-workflow),
`GET /repos/{owner}/{repo}/actions/workflows/cf-staging-version.yml/runs` ("You can replace workflow_id
with the workflow file name"; "Anyone with read access to the repository can use this endpoint").

O script lê todas as páginas, com `per_page=100` e sem filtro: a documentação avisa que "This endpoint
will return up to 1,000 results for each search when using the following parameters: actor, branch,
check_suite_id, created, event, head_sha, status", e `head_sha` seria o commit de `main` que roda o
workflow, não o enviado. Para o run, e nada é enviado, se:

- alguma página vier fora do formato (`total_count` inteiro, `workflow_runs` lista; cada run com `id`,
  `run_number`, `workflow_id` e `display_title`), repetir `id` ou `run_number`, ou `total_count` mudar entre páginas
  ou não for o número de runs lidos;
- houver mais de 1000 runs;
- algum run da resposta tiver `workflow_id` diferente do deste run: o endpoint lista só os runs do
  workflow pedido, e um run de outro workflow com o mesmo número taparia uma lacuna;
- a lista não trouxer este run (`GITHUB_RUN_ID` com o `GITHUB_RUN_NUMBER`) com `display_title` igual a
  `cf-staging-version <sha>`;
- faltar algum `run_number` entre 1 e o deste run. O [contexto
  github](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#github-context)
  documenta `run_number` como "A unique number for each run of a particular workflow in a repository.
  This number begins at 1 for the workflow's first run, and increments with each new run." Um número
  que falta é um run apagado, e nada prova que ele não enviou este commit. Por isso este run aparecer
  e nenhum número anterior faltar provam que a leitura cobre todo run criado antes dele;
- algum run com `run_number` menor que o deste tiver `display_title` igual a `cf-staging-version <sha>`,
  em qualquer estado ou conclusão: na fila, em andamento, cancelado, falho, pulado ou verde. A
  comparação é exata: um run cuja entrada não é o sha em 40 hex minúsculos para no primeiro passo,
  antes de qualquer token, e não pode ter enviado; um título que só contém o sha (outro sha antes
  dele, maiúsculas, espaço) não barra o commit.

Runs posteriores do mesmo commit (ainda na fila) não barram o anterior; o posterior, quando rodar,
acha o anterior e para. O grupo de concorrência por commit já serializa os disparos do mesmo commit:
"At most one job or workflow run can be `pending` in the concurrency group. When a new job or
workflow run is queued, any existing `pending` job or workflow run in the same group is canceled and
replaced" ([concorrência](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)).
O run cancelado na fila continua no histórico e conta como tentativa.

**Uma tentativa por commit aprovado.** Qualquer run do commit conta, inclusive um que falhou antes do
token (entrada digitada errada, pin ainda vazio, leitura da Cloudflare incoerente) ou que foi
cancelado. Depois dele, um novo envio precisa de um novo commit revisado e de um novo
`SHA_APROVADO`. A reexecução do mesmo run continua recusada no primeiro passo.

O que o histórico não cobre:

- **Run apagado.** "Anyone with write access to the repository can use this endpoint" ([apagar um
  run](https://docs.github.com/en/rest/actions/workflow-runs#delete-a-workflow-run)), e pela interface
  "You can delete a workflow run that has been completed, or is more than two weeks old." Um run
  apagado deixa um número faltando, e todo disparo seguinte para, de qualquer commit.
- **Retenção.** "By default, checks, workflow runs, commit statuses, and the artifacts and log files
  generated by workflows are retained for 90 days before they are automatically deleted", e em
  repositório público o prazo vai de 1 a 90 dias
  ([configuração do repositório](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository#configuring-the-retention-period-for-checks-workflow-runs-commit-statuses-artifacts-and-logs-in-your-repository)).
  Quando o run nº 1 sair por retenção, falta o número 1 e o workflow para todo disparo. Voltar a
  enviar exige uma mudança revisada no workflow, com a lacuna do item seguinte.
- **Workflow renomeado.** Os runs são listados pelo arquivo `cf-staging-version.yml`. Com outro nome
  de arquivo, os runs do nome anterior não entram na leitura. A documentação não diz como o GitHub
  numera os runs de um arquivo renomeado.
- **Escritores fora deste workflow.** O `cf-staging-deploy`, uma troca de segredo ou um
  `wrangler versions upload` manual com outro token não aparecem aqui. A tag na Workers API continua
  como defesa em profundidade, com as lacunas da seção anterior.
- Os documentos citados não dizem se a lista de runs reflete na hora um run recém-criado. Este run
  aparecer na própria leitura, sem lacuna antes dele, é a prova usada; sem isso, o passo para.

## Isolamento

Depois que um passo carrega um token, nenhum código de terceiros nem do commit enviado roda
como o runner (que tem sudo sem senha no `ubuntu-latest`) nem como root. O `npm ci` e o `npm run build:cf` do commit
enviado, os scripts de pacote dele e o wrangler com o esbuild são código de terceiros. Por isso:

1. Antes de qualquer token, as ferramentas (este diretório e o wrangler de `main`) são
   instaladas com `npm ci --ignore-scripts` e copiadas para `/opt/csb-ferramentas`, de root, sem
   escrita de grupo e outros. Dali em diante `FERRAMENTAS` aponta para essa cópia, e o
   `hash-ferramentas.sh` dela (caminho, tipo, modo, dono, alvo de link e conteúdo) vira saída do
   passo. O mesmo passo cria `$PROXY_PRIVADO`.
2. `cliente-isolado.sh cria <usuário> <origem>` cria um usuário só com o próprio grupo, sem
   shell, em `cron.deny` e `at.deny`, prova que ele não usa sudo, não escreve nas ferramentas,
   no checkout, no diretório do node nem nos arquivos do runner e não lista `$PROXY_PRIVADO`, e
   copia a árvore do checkout (sem `node_modules` e `.git`) para a casa dele.
3. `cliente-isolado.sh roda <usuário> -- <comando>` é o filho do proxy. Antes de iniciar o
   comando, prova de novo que o usuário não lê `$PROXY_PRIVADO`, nenhum arquivo dele, nem o
   `/proc/<pid>/environ` do proxy e do passo, que guardam o token. Então roda o comando num
   `systemd-run` com `--uid` do usuário, `NoNewPrivileges`, `/tmp` próprio, `ProtectSystem=strict`,
   `ProtectHome=read-only` e escrita só na casa dele. O ambiente vem só de uma lista (chave e base
   do proxy, conta, `HOME`, `PATH` com `bin/` e o node, `CI`, a saída do wrangler e as variáveis
   dos pacotes), num arquivo 600 em `$PROXY_PRIVADO` que o systemd lê como root e que é apagado
   em seguida. Depois mata todo processo do usuário.
4. Pacotes privados: o usuário `leitor` roda `fetch-audio.sh --prefetch-r2` e `fetch-viewmodels.sh`
   na cópia dele, com o wrangler das ferramentas (`bin/npx` atende só `npx --no-install wrangler
   r2 object get`) dentro do proxy no perfil `r2`. `traz` copia `public/audio` e
   `public/private-assets/viewmodels` de volta (só diretório e arquivo comum sem hard link, lidos
   como o usuário) e `encerra` mata os processos e trava a conta. O `fetch-audio.sh` sem
   `--prefetch-r2` e o `fetch-viewmodels.mjs` do build pulam o download quando o `manifest.json` e
   os GLB conferidos já estão no lugar.
5. Build: `build-isolado.sh` cria o usuário `construtor` com as mesmas provas, copia a árvore sem
   `node_modules`/`dist` para a casa dele e roda `npm ci && npm run build:cf` num `systemd-run`
   com ambiente limpo (sem token), `NoNewPrivileges` e `/tmp` próprio. Depois mata todo processo
   do usuário, trava a conta, aceita em `dist/` só arquivo comum (sem hard link) e diretório,
   copia `dist/` de volta e confere o hash das ferramentas.
6. Envio: o usuário `enviador` recebe a cópia com `dist/` e roda o `wrangler versions upload`.
   A saída estruturada do wrangler fica em `saida/` na casa dele, e o runner a lê com `le`, como
   o usuário. `encerra` vem antes de qualquer conferência.
7. Verificação: o `verifica-deploy.mjs` que roda é o das ferramentas, como o runner, num
   diretório próprio em `$RUNNER_TEMP`. Do commit enviado só entram dados copiados para lá: o
   `tools/viewmodels/vm-assets.manifest.json` lido do objeto do commit (precisa ser blob comum,
   modo 100644) e o `dist/client/audio/manifest.json` do build (arquivo comum, sem link em
   nenhum componente do caminho). O verificador do commit enviado nunca roda. Antes de qualquer
   pedido, ele lê cada manifesto com limite de tamanho (1 MiB o de viewmodels, 8 MiB o de áudio)
   e recusa o de viewmodels vazio, com `count` ou `totalBytes` diferentes das entradas, com
   caminho repetido ou fora de `[A-Za-z0-9._-]` por segmento, ou com `sha256`/`bytes` fora do
   formato. `count` e `totalBytes` só provam que o manifesto é coerente: o commit enviado pode tirar
   uma entrada e recalcular os dois. Por isso o conjunto que D3 cobra vem de fora do commit: o
   `tools/viewmodels/vm-assets.manifest.json` das ferramentas, o commit de `main` que roda o
   workflow. O manifesto do commit precisa ter exatamente os mesmos caminhos, cada um com o mesmo
   `sha256` e `bytes`. A conferência roda duas vezes: no passo `Confere o manifesto de viewmodels
   com o de main`, antes de qualquer token (`verifica-deploy.mjs --so-manifestos`, sem nenhum
   pedido), de modo que um manifesto reduzido para o run sem leitura no R2, build ou POST; e de
   novo no verificador (`--manifesto-esperado`), antes do primeiro pedido ao preview. D3 pede cada
   entrada uma vez.

   A ponta de `staging` não serve de fonte: o commit enviado já é ancestral dela, e staging aceita
   merge sem aprovação. O `cf-staging-deploy` e o `cf-prod-deploy` seguem sem a opção, como antes:
   lá o commit verificado é a própria ponta do branch publicado (staging ou `main`), e o manifesto
   dele é o que aquele branch serve. Um viewmodel novo que ainda não chegou a `main` faz este
   workflow parar até o manifesto de `main` ser atualizado.

Os testes rodam sem root: `tests/falsos/` troca `sudo`, `getent`, `id` e `pgrep`, e o `sudo` falso
responde às provas como o kernel responde a outro UID. A troca real de UID só acontece no runner;
lá, as provas do passo 3 rodam antes de cada comando e reprovam o run se o usuário alcançar o
proxy.

## Testes

```bash
node --test tools/cf/versao-staging/tests/*.test.mjs
```

`tests/passos.mjs` extrai os blocos `run:` do workflow, e `tests/workflow.test.mjs` roda o texto
real desses passos com comandos e API falsos.
O job `reguas-e-site` do `pr-fast` (`.github/workflows/ci.yml`) roda o mesmo comando em todo PR.
