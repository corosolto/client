# Runbook: Vercel → Cloudflare Workers (site + funções de borda)

Documento vivo. Quem retomar esta migração (qualquer agente, qualquer modelo, qualquer sessão) lê este
arquivo primeiro, atualiza a tabela de status no fim de cada PR e nunca pula uma fase.
Decisão do dono (09/11/2026): sair da Vercel (~US$ 90–120/mês, Pro + uso) para Cloudflare Workers
(~US$ 5–15/mês). Analytics da Vercel não é bloqueio: o admin (`csbrasil-admin`) já tem geografia,
campanhas e funil; "olhar rápido" vai ser Umami (self-host no Workers + D1) ou Plausible.

## Por que a Vercel custa o que custa (fatura de out/nov 2026)

| Linha | US$/mês | Causa no repo |
|---|---:|---|
| Build CPU Minutes (159 h) | 34 | `scripts/ci/vercel-ignore.sh` só filtra produção; preview builda todo push de toda branch (161 PRs em 3 semanas). Cada build roda `fetch-audio/decals/viewmodels` + `strip:decalbg` + `assert:assets` + `audio:check` antes do `astro build` |
| Fast Origin Transfer | 16 | funções (proxy `/api/*`, OG, perfis SSR) |
| Observability Events (6 M) | 10 | `console.*` por requisição em `middleware.js` e `src/pages/api/[rota].ts` |
| Fluid CPU/memória + invocações | 17 | 25 rotas do backend passam pelo proxy `/api/[rota]` só para injetar geo/IP |
| Blob Data Transfer | 8 | packs de áudio/viewmodels no Vercel Blob, rebaixados em cada build |
| Banda (203 GB de 1 TB) | 0 | não é o problema |

## O que a Vercel faz hoje (inventário, não suposição)

- `astro.config.mjs`: `output: 'static'` + `adapter: vercel()`; rotas `prerender = false`:
  `src/pages/api/[rota].ts` (proxy de 25 rotas para o backend no Cloud Run, `API_PROXY_SECRET`),
  `api/geo-lang.ts`, `api/og/[tipo].png.ts` e `api/badge/[...path].png.ts` (`resvg.wasm`),
  `api/profile-card`, `u/[...path].astro`, `mapa.astro`, `sala/[codigo].astro`, `clans/[id].astro`,
  `sitemap.xml.ts`, `sitemap-[page].xml.ts`, `private-assets/[...path].ts` (só DEV).
- `middleware.js` (`@vercel/functions`: `ipAddress`, `next`, `waitUntil`): conta tráfego único por IP
  salgado (`src/lib/server-traffic.mjs`) e manda para `/api/server-traffic` do backend.
- `vercel.json` (528 linhas): `buildCommand`, `ignoreCommand`, `proxy.entrypoint`, 38 regras de
  `headers`/`redirects` (CSP com `frame-ancestors`, cache, HSTS, atalhos `/discord`, `/telegram`).
- Preview por PR: `cf-preview.yml` (Cloudflare, sticky comment) + `smoke-web.yml`; o par Vercel
  `preview-build/preview-deploy` ficou só para emergência por dispatch.
- Env (Vercel): `API_PROXY_SECRET`, `PUBLIC_API_BASE`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
  `BLOB_READ_WRITE_TOKEN`, `VM_BLOB_TOKEN`, `VM_BLOB_BASE_URL`, `X_PIXEL_TOKEN`,
  `GOOGLE_SITE_VERIFICATION`, `SOCIAL_LOCAL_GAME_URL` (dev), `VERCEL_GIT_COMMIT_SHA` (build).
- Secrets no GitHub Actions: `VERCEL_TOKEN/ORG_ID/PROJECT_ID`, `CF_API_TOKEN` (purge/DNS),
  `CSBRASIL_BOT_TOKEN`, `RELEASE_TOKEN`, `BACKEND_DISPATCH_TOKEN`, `BOT_GIT_EMAIL`, `STAGING_URL`.
- Resend: só uma API key no backend; se foi instalado pelo Vercel Marketplace, criar conta direta e
  trocar a chave antes de cancelar a Vercel.

## Fases

| Fase | Entrega | Prova de saída | Status |
|---|---|---|---|
| 0. Cortes na Vercel | preview só quando o site muda (`vercel-ignore.sh` para `VERCEL_ENV=preview`), packs em cache de build, `console.*` por requisição fora | fatura do ciclo seguinte: Build < 60 h, Observability < 1 M eventos | PR #1258 aberto (branch `chore/vercel-custos-fase0`); ver "Fase 0: o que ficou" |
| 1. Spike | `@astrojs/cloudflare` no lugar de `@astrojs/vercel`; `wrangler.toml`; `_headers`/`_redirects` **gerados** de `vercel.json` por script (uma fonte, régua de paridade); `middleware.js` → middleware do Astro lendo `cf-connecting-ip`; `buildCommand` reproduzido no build do Workers | deploy em `*.workers.dev` com mesmos status/headers que produção em: `/`, `/en`, `/api/geo-lang`, `/api/og/pagina.png`, `/u/<perfil>`, `/mapa`, `/sala/x`, `/sitemap.xml`, `/api/health` (proxy); `check:seo`, `canonical-host-check`, `game-pages-check`, `site-smoke` rodando contra esse host | feito (PR do spike, ver seção "Fase 1: resultado do spike"); `site-smoke` fica para a fase 2 (precisa de preview por PR) |
| 2. Preview por PR | `cf-preview.yml` filtra PRs que tocam o site, compila com `ADAPTER=cloudflare`, publica `wrangler versions upload` e atualiza o comentário sticky; `smoke-cf.yml` testa a prévia publicada, opcional | PR gera URL `*.workers.dev`, comentário é atualizado sem duplicata e o smoke registra paridade | feito (fase 2b: configurar `CF_API_TOKEN` com Workers Scripts:Edit e a variável `CLOUDFLARE_ACCOUNT_ID`) |
| 3. Staging em paralelo | `staging.corosolto.com.br` no Workers; `prod-watch` e `smoke:prod` nos dois hosts por 1 semana; diff automático de headers/CSP/rotas | zero divergência | feito em 14/11 (ver "Fases 3–4: produção no Workers"): Custom Domain, segredos, áudio privado e viewmodels do R2, verificação de conteúdo por deploy |
| 4. Virada | Worker Route por host na frente da Vercel (DNS não muda; `tools/cf/virada.sh desliga` volta em segundos); Vercel fica 30 dias como rollback; rotação de `API_PROXY_SECRET` e `SUPABASE_SERVICE_ROLE_KEY` é do dono (exige deploy do backend) | `BASE=https://www.corosolto.com.br npm run smoke:prod` verde; MP e OAuth ok | feita em 17/11/2026 (ver a tabela de status); Git da Vercel desconectado, projeto `csbrasil` mantido como rollback até 17/12 |
| 5. Analytics | Vercel Web Analytics sai do `privacy-runtime.js` (no Workers o script dá 404); Cloudflare Web Analytics usa instalação manual nas zonas `corosolto.com.br` e `csbrasil.online`, e o runtime injeta o token público somente no apex/`www` de produção quando `cs_privacy` permite; retirada anula imediatamente o guarda de envio do beacon sem interromper login ou gravação na conta; o `analytics-sync` do backend coleta a zona pelo GraphQL e a fonte `vercel` vira `not_configured` quando o `VERCEL_TOKEN` sair do Secret Manager | `privacy-choice-check` prova recusa antes do beacon, opt-in explícito, retirada imediata, token por zona, host de produção e carga única; page views seguem depois da virada | código e configuração das duas zonas feitos em 15/11; conferir o painel depois da virada |
| 6. Desligar | remover `@astrojs/vercel`, `@vercel/functions`, `middleware.js`, `vercel.json` como fonte, `VERCEL_*` dos workflows; desconectar a integração Git e apagar o projeto `csbrasil` da Vercel depois dos 30 dias | repo sem `vercel` fora do CHANGELOG | pendente |

## Fase 0: o que ficou (e como conferir)

- `scripts/ci/vercel-ignore.sh`, ramo preview (10/11, "preview 100% Cloudflare"): branch de PR NUNCA
  mais builda na Vercel (sai 0 com o motivo); `staging`, `main`, `lote-*` e `*/lote-*` buildam sempre
  (STAGING_URL e o trem dependem delas). Produção não mudou (só `chore(release):`). O script só sai
  0 ou 1; qualquer outro código a Vercel trata como deploy falho. Régua: `npm run eval:vercelignore`
  (3 mutantes), no pr-fast.
- Cache dos packs: `fetch-audio.sh` e `fetch-decals.sh` guardam o zip em `node_modules/.cache/csb-packs/` (chave
  = sha + URL do pack; a Vercel preserva `node_modules` entre builds) e `fetch-viewmodels.mjs` guarda cada asset
  por sha256 em `.../csb-packs/viewmodels/`. A pasta só nasce com `VERCEL=1`; sem ela (máquina local) nada muda.
  Zip em cache que falha no sha/`unzip -t` é descartado e baixado de novo. Pack público sem sha (release do
  GitHub) só invalida trocando a tag na URL. Para limpar: "Redeploy" sem "Use existing Build Cache" no painel.
- Logs por requisição: `middleware.js` e `src/pages/api/[rota].ts` só emitem a PRIMEIRA ocorrência de cada causa
  por instância (`[server-traffic] ingest …`, `[x-conversion] delivery failed`). Os `console.error` de OG/badge
  (erro real de render) continuam.
- O que a fatura seguinte deve mostrar: Build CPU Minutes bem abaixo de 60 h (preview só em PR que toca o site),
  Blob Data Transfer perto de zero (packs servidos do cache), Observability Events abaixo de 1 M. Se Build
  continuar alto, conferir no painel quais deploys de preview buildaram e o log `vercel-ignore:` de cada um.

### Fase 0: Preview 100% Cloudflare (10/11/2026)

A fase 0 original filtrava preview por diff e ainda buildava todo PR que tocava `src/` — e o pipeline
de fork (`preview-build.yml` → `preview-deploy.yml`) buildava a Vercel em TODO push de PR, sem filtro
nenhum. Os dois caminhos fecharam de vez:

- `vercel-ignore.sh` sai 0 para qualquer branch: a integração Git mantém apenas o último
  deploy congelado durante os 30 dias de rollback.
- `preview-build.yml` e `preview-deploy.yml` foram removidos na fase 6. A régua
  `workflow_security_check.py` e DG3 reprovam se o par voltar.
- `cf-preview.yml` compila PR interno sem segredos; `cf-preview-deploy.yml` publica o
  artefato no contexto confiável. PR de fork não recebe URL de preview.
- Superfície Vercel restante: nenhuma publicação nova pelo repositório.
- Fatura esperada: zero Build CPU Minutes novos; o tráfego de produção passa no `csb-prod`.

## Fase 1: resultado do spike (09/11/2026)

Spike no ar: `https://csb-spike.rubenmarcus-dev.workers.dev` (Worker `csb-spike`, conta rubenmarcus.dev; sem DNS, sem segredos).
Build: `npm run build:cf` (= gera `_headers`/`_redirects` de `borda.json` + `ADAPTER=cloudflare npm run build`); deploy: `npx wrangler deploy`.
Paridade com produção (`node tools/eval/cf-paridade-check.mjs --alvo <url>`): 19 rotas, 18 idênticas em status e headers
comparados (CSP, HSTS, cache-control, x-content-type-options, referrer/permissions-policy, content-type, location); a única
diferença é `/api/badge` (503 `not_configured` sem Supabase no spike, 404 na produção).

O que ficou no repo (o build padrão continua Vercel; `ADAPTER=cloudflare` liga o resto):
- `astro.config.mjs`: adaptador por env; aliases `#borda` e `#borda-imagem` apontam para `src/lib/borda/<alvo>*.ts`
  (IP do cliente, `waitUntil`, wasm do resvg, avatar, retrato). `session: false` no Cloudflare (senão o adaptador exige KV).
- `wrangler.toml`: `main = src/cf/worker.ts` (embrulha o handler do `@astrojs/cloudflare`), `nodejs_compat`, assets em
  `dist/client` com `not_found_handling = "none"` (com `404-page` o asset layer responde 404.html e NENHUMA rota SSR roda) e
  `html_handling = "drop-trailing-slash"` (canonical do site é sem barra; `auto` mandaria 307 `/en` -> `/en/`);
  `run_worker_first = ["/"]` só para os redirects por query da home.
- `tools/cf/gen-headers-redirects.mjs` -> `public/_headers` e `public/_redirects` (gitignored, gerados no build). Régua
  `eval:cfparidade` (2 mutantes) cobra que toda regra de `vercel.json` tem contraparte.
- `src/lib/regras-vercel.mjs` + `src/cf/worker.ts`: o que o formato estático NÃO expressa roda no Worker: os 16 redirects com
  `has`/`missing` de query (`/?janela=...`, `/?secao=...`, repassando a query como a Vercel faz), a regra regex de
  `-runtime.glb` (no `_headers` vai aproximada como `/private-assets/viewmodels/*-runtime.glb`), os headers de `vercel.json`
  em respostas SSR (o `_headers` só vale para asset) e o `cache-control: public, max-age=0, must-revalidate` que a Vercel põe
  em SSR sem cache-control.
- `src/middleware.ts`: porta de `middleware.js` (contagem de tráfego); no-op na Vercel, no Workers lê `cf-connecting-ip` e usa
  `locals.cfContext.waitUntil`. `middleware.js` continua intacto para a Vercel.
- OG, badge e profile-card renderizam com `@resvg/resvg-wasm` nas duas bordas (`src/lib/png.ts`). O `resvg-js` nativo e o
  `sharp` saíram dessas rotas: no Workers o wasm só entra como módulo compilado (`import x from '*.wasm'`;
  `WebAssembly.instantiate(bytes)` dá "Wasm code generation disallowed by embedder"). Avatar da badge vai cru para o resvg
  (PNG/JPEG/GIF; outro formato cai no personagem). Os 63 retratos do profile-card deixam de ser data URI inline no Cloudflare
  (13 MB gzip, acima do teto de 10 MB do Worker) e viram `public/img/social-card/<id>.png`, lidos pelo binding `ASSETS`.
- `canonical-host-check` e `game-pages-check` aceitam `CSB_SSR_BASE=<url>` (o handler importa `cloudflare:workers` e não roda em
  Node); com `wrangler dev` + `tools/cf/backend-fake.mjs` passaram 6/6 e 71/71, mutantes mordendo; `seo-check` roda em
  `dist/client` sem mudança.

Números: Worker 4,65 MB (1,73 MB gzip) + wasm 2,4 MB; 3 601 assets (897 MB com áudio/decalques, upload de 4 min na primeira vez,
depois só o delta); `Worker Startup Time` 15–21 ms no deploy; TTFB de `/api/geo-lang` 50–60 ms (produção 210–225 ms),
`/api/og` 100–270 ms, `/mapa` 25–60 ms. Audio e decalques vêm de release pública do GitHub e entraram no build; viewmodels
(`fetch-viewmodels`) precisam de `BLOB_READ_WRITE_TOKEN` e ficaram fora.

Diferenças que não são bug, mas o comparador normaliza (documentar na virada):
- `s-maxage`/`stale-while-revalidate`: a Vercel consome e tira da resposta; o Workers repassa ao navegador. E a CDN da Cloudflare
  NÃO cacheia resposta de Worker por `s-maxage`: `/api/og` e `/mapa` viram render por hit até a fase 3 usar `caches.default`.
- `content-type` de asset sai sem `; charset=utf-8` (o HTML tem `<meta charset>`).
- redirect estático (`/discord`, `/jogar`) sai com CSP/HSTS completos no Workers (a Vercel resolve antes das regras de header).

O que as fases 2–4 têm que tratar (lista fechada, achada no spike):
1. Segredos no build, não no runtime: `import.meta.env.API_PROXY_SECRET`, `SUPABASE_*`, `X_PIXEL_TOKEN`, `PUBLIC_API_BASE` são
   INLINADOS pelo Astro no bundle (`segredo: ""` no chunk). Na Vercel funciona porque o build roda com as envs; no Workers
   `wrangler secret put` não chega a esse código. Trocar essas leituras por `process.env` (populado pelo `nodejs_compat`) ou
   `astro:env/server` (`getSecret`) antes da fase 3. `[vars]` do `wrangler.toml` entram em `process.env` NO BUILD pelo
   adaptador (`loadWranglerEnv`) e sobrescrevem a env do shell; `.dev.vars` (gitignored) sobrepõe localmente.
2. `fetch-viewmodels` com token de Blob (ou R2) no build do Workers; `strip:decalbg`, `assert:assets`, `audio:check` e
   `check:vercel` do `buildCommand` ainda não estão no `build:cf`.
3. Cache de SSR (`/api/og`, `/mapa`, sitemap) via `caches.default` no `src/cf/worker.ts`, honrando `s-maxage`.
4. `/api/badge` sem `sharp`: aceitar o avatar cru (feito) e medir se o recorte circular do resvg basta; senão Cloudflare Images.
5. Réguas que importam `.vercel/output` (`cla-ssr-check`, `perfil-abas-check`, `profile-*-check`, `ssr-render-check`,
   `prune-check`): seguir o padrão `CSB_SSR_BASE` de `canonical-host-check` ou rodar contra o preview da fase 2.
6. `geo-lang` e `origemDoJogador` já leem `cf-ipcountry`/`cf-ipcity`; o Managed Transform de localização precisa estar ligado
   na zona (pendência do dono) para a cidade chegar.
7. `window.__CS_BUILD.sha`: `VERCEL_GIT_COMMIT_SHA` vira `GITHUB_SHA` no build.
8. O `_headers` tem 16 blocos (teto 100) e a maior linha é a CSP (~700 chars, teto 2000): folga, mas `eval:cfparidade` vigia.
9. `/audio/manifest.json` respondeu 200 na produção e 404 no preview: incluir o manifesto no `build:cf`
   ou no pacote de assets antes de tratar a divergência como resolvida.

## Fase 2: preview por PR

O workflow `.github/workflows/cf-preview.yml` roda em `pull_request_target`, portanto a definição usada é sempre a do branch base, não a do PR. O job `decide` aplica o mesmo conjunto de caminhos de
`scripts/ci/vercel-ignore.sh` e o job de publicação fica pulado. Para PRs do próprio repositório,
o job `compile` faz `npm ci` e `npm run build:cf` num runner descartável sem segredos e exporta só
`dist`. O job `preview` não faz checkout do head: baixa `dist` como dados, instala Wrangler 4.158.0
sem credenciais fora do workspace. `wrangler.preview.toml` e
`scripts/ci/cf_preview_comment.py` vêm de um checkout sparse do `base.sha`, e o job só aceita
`base.ref` `main` ou `staging`; uma branch intermediária não pode fornecer configuração a um passo
tokenizado. A config confiável habilita `workers_dev`/`preview_urls` e o job aplica esses triggers
antes do upload versionado. O token Cloudflare fica restrito a provisionamento/upload e o token de
escrita no PR ao comentário. Assim,
executáveis, configuração e scripts controlados pelo PR nunca entram no job tokenizado. O comentário
só é atualizado se for de `github-actions[bot]`, com SHA e URL no mesmo corpo, ignorando
marcadores forjados; `tools/cf/` entra no gatilho. O Wrangler devolve uma URL de versão, por exemplo
`https://<version>-csb-preview.<subdominio>.workers.dev`.

`scripts/ci/cf_preview_comment.py` mantém um único comentário com o marcador
`<!-- cf-preview -->`, atualizando a URL quando o PR avança. Depois de publicar, o
`cf-preview-deploy.yml` chama o `smoke-cf.yml` por `workflow_dispatch` na branch do PR, com a URL e o
SHA da prévia. Ninguém espera num runner: o `smoke-cf` faz `curl` para provar que a URL está viva e
roda o mesmo smoke web e de chat com `BASE_URL`. Publicação que falha chama com a URL vazia, e o
check `smoke-cf` sai vermelho no PR. Ele é opcional nesta fase. À mão:
`gh workflow run smoke-cf.yml --ref <branch> -f url=https://….workers.dev`. O
`cf-preview-deploy.yml` vale pela versão da branch padrão e o `smoke-cf.yml` precisa existir nela,
então esta ligação só começa a funcionar depois do lançamento.

O alvo inicial também pode ser publicado localmente com `npx wrangler deploy
--config wrangler.preview.toml`; a configuração usa `dist/server/entry.mjs`, os assets em
`dist/client`, `ASSETS`, `PUBLIC_API_BASE` e `RANKING_ON`, com Worker `csb-preview`.

### Fase 2b: segredos e variáveis

O workflow usa `CF_WORKERS_TOKEN` quando existe e cai para `CF_API_TOKEN`; o token efetivo precisa
estar em Actions Secrets com `Workers Scripts:Edit`. A variável `CLOUDFLARE_ACCOUNT_ID` fica em
Actions Variables. O token local usado no spike tem o escopo OAuth `workers_scripts:write`;
`npx wrangler whoami` confirmou a conta `81dceb0823d6c4dd3c41ad0c51ba2143`. Se o token atual
falhar no upload, registrar o erro literal no PR e criar `CF_WORKERS_TOKEN` com esse escopo.
Na primeira execução do PR #1271, o `CF_API_TOKEN` existente falhou literalmente com
`Authentication error [code: 10000]` em `/accounts/81dceb0823d6c4dd3c41ad0c51ba2143/workers/services/csb-preview`;
o Wrangler também informou `Failed to automatically retrieve account IDs for the logged in user`.
O `CF_WORKERS_TOKEN` dedicado foi configurado e validado no run 42606435715 do PR #1271. A versão
publicada foi `https://6fc811a7-csb-preview.rubenmarcus-dev.workers.dev`; `curl -fsS -o /dev/null
-w "HTTP %{http_code}\n" https://6fc811a7-csb-preview.rubenmarcus-dev.workers.dev/` retornou
`HTTP 200`. O comentário sticky foi atualizado com `<!-- cf-preview -->`.
PRs de fork não publicam preview Cloudflare, pois não recebem segredos no evento `pull_request`.

## Fases 3–4: produção no Workers (14/11/2026)

O que a paridade de headers não via: o `cf-staging-paridade` passou 10 rodadas "sem divergência" com o
staging servindo o pacote de áudio **público** (manifesto com 1062 folhas contra 1973 da produção), sem
nenhum dos 63 viewmodels e com `window.__CS_BUILD.sha` vazio. Status e headers iguais, conteúdo outro.
Por isso cada deploy agora roda `tools/cf/verifica-deploy.mjs` contra o host publicado:
D1 `/` grava o commit do build, D2 `/audio/manifest.json` publicado é byte a byte o do build, D3 os 63
viewmodels respondem 200 com tamanho e ETag (sha256) do manifesto.

- **Blob → R2.** O store `csbrasil-audio-private` (74 arquivos, 1,44 GB) foi copiado para o bucket
  privado `corosolto-private` com os mesmos caminhos (`vercel blob get` com o OIDC do projeto,
  conferência de tamanho, `wrangler r2 object put`). O Blob segue intacto até o desligamento.
- **Áudio.** Produção usa `audio-pack-v9b.zip` (sha256 `7858aa89…`; conferido: o build com ele gera o
  `audio/manifest.json` byte a byte igual ao da produção na Vercel). `fetch-audio.sh` aceita
  `AUDIO_PACK_URL=r2://corosolto-private/audio-pack-v9b.zip` e baixa pelo `wrangler r2 object get` com o
  token do deploy (`CF_WORKERS_TOKEN`, que já tem R2). URL e sha ficam em Actions Variables
  (`AUDIO_PACK_URL`, `AUDIO_PACK_SHA256`), não em segredo. Preview de PR continua com o pacote público;
  por isso `audio:check` só roda no `build:cf` quando há `AUDIO_PACK_SHA256`.
- **Viewmodel.** Não entra mais no build do Workers: o Worker serve `/private-assets/viewmodels/<caminho>`
  do binding R2 `PRIVADO` pela chave do manifesto versionado (`viewmodels/sha256/<sha><ext>`, a mesma do
  Blob), com ETag/304 e HEAD (`src/cf/borda.mjs`). Antes de responder ou devolver 304, o Worker lê o
  objeto e confere tamanho e SHA-256; ausência ou divergência cai no 404 do Astro e o jogo usa o legado,
  como na Vercel sem o arquivo. Preview não tem o binding (código de PR não lê o bucket privado): com
  `VIEWMODELS_DO_SITE` ele busca os mesmos arquivos no site, onde já são públicos, e confere o SHA-256.
- **Cache.** `s-maxage` vira a janela fresca do `caches.default` (`/api/og`, `/mapa`) e
  `stale-while-revalidate` vira a janela em que a resposta anterior é servida enquanto o Worker
  revalida em segundo plano. Fill frio e revalidação da mesma URL compartilham uma única operação,
  impedindo gravações fora de ordem. No workerd promessa e corpo pertencem à requisição que os
  criou: a dona segura a operação com `ctx.waitUntil` até ela assentar e quem só espera relê a
  própria cópia do `caches.default` (sem cópia fresca, busca sozinho); ler a `Response` da dona dava
  500 em rajada (17/11, `cf-borda-workerd-check`). As duas diretivas saem do `cache-control` do navegador, como na
  Vercel; viewmodel `immutable` também é guardado. O cache do Workers só vale em domínio próprio (no
  `workers.dev` todo hit renderiza).
- **SHA.** `CS_BUILD_SHA` (workflows) > `VERCEL_GIT_COMMIT_SHA` > `GITHUB_SHA`.
- **Staging.** Custom Domain `staging.corosolto.com.br` no `csb-staging`; segredos `API_PROXY_SECRET`,
  `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` instalados a partir do Secret Manager do backend
  (`api-proxy-secret`, `supabase-url`, `supabase-service-role-key`). As envs da Vercel são *sensitive*:
  `vercel env pull` devolve placeholder, não o valor. `X_PIXEL_TOKEN` não existe fora da Vercel; staging
  fica sem (não manda conversão ao X) e produção depende do dono gravar o token de novo.
- **Produção.** `wrangler.prod.toml` (Worker `csb-prod`, mesmo build, binding `PRIVADO`) e
  `cf-prod-deploy.yml`: todo push na `main` protegida publica exatamente o SHA recebido, inclusive
  o merge commit do trem de release e hotfixes. O job cria apenas um placeholder 503 se o Worker
  ainda não existir, provisiona `workers_dev`/`preview_urls` sem trocar código, envia uma versão
  sem tráfego, captura o ID e a URL imutáveis, verifica D1–D3 e só então promove aquele ID a 100%.
  Staging usa a mesma sequência e não
  cancela uma promoção em voo quando chega outro push. Os workflows não aceitam `workflow_dispatch`:
  rollback entra por novo commit de release na branch protegida, nunca por YAML de branch com o token
  da conta.
- **Virada.** `tools/cf/virada.sh liga|desliga|status`: Worker Routes `www.corosolto.com.br/*`,
  `www.csbrasil.online/*` e `csbrasil.online/*` apontando para o `csb-prod`. O script adquire uma trava
  local, verifica a propriedade de todas as rotas antes da primeira mutação e recusa sobrescrever
  ou apagar uma rota pertencente a outro Worker. O DNS continua proxied para a Vercel; a rota intercepta
  antes da origem, e `desliga` devolve o tráfego à Vercel em segundos. O 308
  `csbrasil.online` → `www.csbrasil.online`, que era config de domínio da Vercel, mora no Worker.
  `corosolto.com.br` e `corosol.to` já redirecionam por regra da Cloudflare, sem Vercel.

## Segredos: destino na Cloudflare

| Hoje (Vercel) | Depois | Como |
|---|---|---|
| `API_PROXY_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `X_PIXEL_TOKEN` | `wrangler secret put <NOME>` | cifrado; não aparece em `wrangler.toml` nem em logs; rotacionar na virada |
| `PUBLIC_API_BASE`, `GOOGLE_SITE_VERIFICATION`, `RANKING_ON` | `[vars]` no `wrangler.toml` | texto, não é segredo |
| `SUPABASE_URL` | `[vars]` | URL pública do projeto |
| `BLOB_READ_WRITE_TOKEN`, `VM_BLOB_*` | token de R2 (`wrangler r2`) | packs saem do Vercel Blob para R2 (egress zero) |
| `VERCEL_GIT_COMMIT_SHA` | `CF_PAGES_COMMIT_SHA` / `GITHUB_SHA` passado no build | `window.__CS_BUILD.sha` continua igual |
| `VERCEL_TOKEN/ORG_ID/PROJECT_ID` (GitHub) | somem | `CF_API_TOKEN` já existe; precisa de permissão Workers Scripts:Edit |

Regra que fica: `.env.example` documenta cada chave; nenhum segredo em `[vars]`; nenhum `PUBLIC_*` com cara
de token (régua `vercel-env-security-check` → renomear).

## Comandos

```bash
# spike local (build com ADAPTER=cloudflare + _headers/_redirects gerados)
cd worktrees/feat-cloudflare-spike && npm ci && npm run build:cf && npx wrangler dev --config dist/server/wrangler.json
# perfil de fixture local: node tools/cf/backend-fake.mjs e PUBLIC_API_BASE em .dev.vars (ver cabeçalho do script)
# publicar o spike (conta rubenmarcus.dev; `npx wrangler login` abre o browser: usar o perfil rubenmarcus.dev do Ego)
npx wrangler deploy
# paridade com produção (o script lista rota, status, headers que diferem)
npm run cf:paridade -- --alvo https://<worker>.workers.dev
```

## Decisões tomadas (não reabrir sem o dono)

- Não migrar durante release pesada (passe de batalha). Spike e fase 0 podem andar; virada só depois.
- Infisical/Doppler: não. Com ~20 segredos e 1 dono, Cloudflare + GitHub já são cofres suficientes; a
  migração reduz de 3 cofres para 2.
- Backend continua no Cloud Run; este runbook não toca em `csbrasil-backend`, exceto a rotação de
  `API_PROXY_SECRET` combinada na fase 4.

## Status (atualizar a cada PR)

| Data | PR | O que mudou | Próximo passo |
|---|---|---|---|
| 2026-11-09 | — | runbook criado; worktrees `chore/vercel-custos-fase0`, `feat/cloudflare-spike`, `chore/eval-lixo-bloco1` abertas | L1 e L2 em paralelo |
| 2026-11-09 | #1258 | fase 0: `vercel-ignore.sh` filtra preview por diff desde o último deploy (régua `eval:vercelignore`, 3 mutantes, no pr-fast); zips de áudio/decalques e assets do viewmodel em `node_modules/.cache/csb-packs/`; `middleware.js` e `/api/[rota]` logam uma vez por instância e causa; runbook commitado | dono mergeia; na fatura do ciclo seguinte esperar Build CPU < 60 h (preview só em PR que toca o site), Blob Data Transfer perto de zero, Observability < 1 M eventos. Se Build seguir alto, abrir os deploys de preview no painel e ler a linha `vercel-ignore:` de cada um |
| 2026-11-09 | spike | fase 1: `csb-spike` no ar em workers.dev com 18/19 rotas idênticas à produção; adaptador por `ADAPTER`; `_headers`/`_redirects` gerados; middleware portado; OG/badge/profile-card em resvg-wasm nas duas bordas; `eval:cfparidade` e `cf-paridade-check` | dono mergeia; fase 2 começa pelo item 1 da lista (segredos em runtime) e pelo preview por PR |
| 2026-11-09 | fase 2 | feito: preview por PR no Workers via `cf-preview.yml`, `wrangler.preview.toml`, comentário sticky `cf-preview` e `smoke-cf` opcional; Vercel continua sendo o smoke principal; run 42606435715 publicou a versão e retornou `HTTP 200` | fase 2b: `CF_WORKERS_TOKEN` dedicado configurado; seguir com smoke/paridade e merge |
| 2026-11-09 | limpeza-lote2 | lote 2 removeu 9 `tools/eval` órfãos e 59 geradores raiz sem chamadores; arquivou históricos e pastas privadas fora do repo; ajustou os consumidores de `plans/` e `references/` | L2 aguarda PR e merge; arquivos `tools/blender/**` e `tools/fabrica/**` seguem intactos por decisão do dono |
| 2026-11-09 | — | links compartilháveis do jogo e do site passam a usar `https://corosol.to`; canonical, `og:url`, hreflang, sitemap e JSON-LD permanecem em `www`; régua `eval:shareorigin` com mutantes entra na suite fast | abrir PR para `staging`, acompanhar pr-fast e confirmar a prova de convite no navegador |
| 2026-11-10 | vercel-sem-preview | preview 100% Cloudflare: branch de PR nunca mais builda na Vercel (`vercel-ignore.sh` sai 0; régua com mutantes `preview-pr-builda`/`staging-pulado`/`release-pulado`); `preview-build.yml` só por `workflow_dispatch` (input `pr_number`), `preview-deploy.yml` segue em `workflow_run` como emergência; PRV1 proíbe reativar o disparo automático; bot não promete URL Vercel | merge e observar fatura: Build CPU Minutes ≈ builds de release (~3/semana) + staging/main/lote; conferir no painel que PR novo gera "Ignored Build Step" e staging segue buildando |
| 2026-11-14 | cf-fase3 | fases 3–4 prontas: Blob copiado para R2 `corosolto-private`; áudio privado por `r2://` (manifesto byte a byte igual ao da produção); viewmodel servido do R2 pelo Worker; `caches.default` por `s-maxage`; `staging.corosolto.com.br` com segredos do Secret Manager; `verifica-deploy` por versão candidata (staging 63/63 viewmodels, D1–D3 verdes antes da promoção); `csb-prod` + `cf-prod-deploy.yml` somente por push protegido; `tools/cf/virada.sh` | merge em staging, depois promover para main; `cf-prod-deploy` provisiona preview, envia a versão, verifica e só então promove o ID exato do `csb-prod`; `virada.sh liga` + `smoke:prod`; dono grava `X_PIXEL_TOKEN` no `csb-prod` |
| 2026-11-17 | #1397 + virada | hotfix #1397: `wrangler r2 object get` com objeto `bucket/chave` (o `--bucket` quebrava todo deploy desde a alpha.151), réguas apagadas no merge do #1378 de volta, default v10 da `eval:netcodecbin`. `cf-prod-deploy` publicou e verificou o `csb-prod` (25a725b, depois e3282a4). `virada.sh liga`: `www.corosolto.com.br/*`, `www.csbrasil.online/*` e `csbrasil.online/*` → `csb-prod`. Conferido no `www`: sem `x-vercel-id`, `GIT_SHA` da main, manifesto de áudio `c5d52872552d` igual ao da Vercel, viewmodel do R2 200 com o tamanho do manifesto, apex `csbrasil.online` 308 → `www`, `/api/online` com nó MP disponível, `/api/social-auth` respondendo igual à Vercel, `cf-paridade` 19/19, `prod-coherence` fechado, `smoke:prod` aprovado em Pixel 5 e desktop. Integração Git do projeto `csbrasil` na Vercel desconectada (o último deploy segue como rollback) | dono: gravar `X_PIXEL_TOKEN` no `csb-prod`, rotacionar `API_PROXY_SECRET`/`SUPABASE_SERVICE_ROLE_KEY` com deploy do backend; em 17/12 apagar o projeto `csbrasil` e o Blob `csbrasil-audio-private`; fase 6 (código da Vercel) depois da virada estável |
