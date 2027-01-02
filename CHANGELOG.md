# Changelog

> ## Como este projeto versiona (decidido em 04/08/2026)
>
> ```
> 2.0.0-alpha.N   bug conhecido em aberto; o portão de qualidade pode estar vermelho
> 2.0.0-beta.N    zero P0 no KNOWN-BUGS.md E `node tools/eval/invariants.mjs` saindo 0
> 2.0.0           beta rodando em produção sem P0 novo
> ```
>
<!-- BEGIN:GERADO:versao_atual — não edite à mão, rode `npm run docs` -->

**O jogo está em `2.1.0-alpha.161`.** Prerelease do semver ordena sozinho
(`alpha` < `beta` < release), e o fluxo automático cuida do bump.

> Bloco gerado por `node tools/gen-docs.mjs`. Fonte: `grep VERSION public/js/version.js · node -p "require('./package.json').version"`

<!-- END:GERADO:versao_atual -->
>
> **Renumeração:** as entradas abaixo marcadas `[3.x]` foram publicadas como `2.0.0-alpha.N`
> — o contador tinha saltado de `1.15.0` para `3.1.0` sem nenhum release no meio, e **nenhuma
> das três tem tag git** (a última tag é `v1.12.4`). "v3" nunca existiu como coisa publicada.
> O conteúdo e as datas das entradas continuam intactos; só o rótulo mudou, porque chamar de
> 3.3.0 um build com P0 em aberto promete ao jogador uma estabilidade que ele não tem.

## Unreleased — 2026-11-04

### Added
- A seleção abre sem esperar os GLBs do elenco. Ao clicar, o palco mostra a silhueta com o nome ou o retrato já carregado; passar o mouse pelo cartão adianta o modelo daquele personagem.
- Atirar em 3P durante caminhada, corrida, strafe ou recuo mantém a fase da passada; o tronco reage sem trocar o clipe das pernas. Parar com o disparo ainda em andamento retoma a pose de tiro na fase certa.
- Passe **Sessão da Treta**: a trilha virou uma grade de 5 colunas × 3 linhas (4/3/2 colunas em telas menores, sem rolagem lateral), com hover animado e estados claros (resgatado, resgatável pulsando, alcançado, travado). Personagens e skins de arma abrem uma prévia 3D girável (arrastar e auto-rotação) dentro da tela do passe, pelo mesmo pipeline do jogo, com o retrato como reserva. **RESGATAR TUDO** resgata os níveis em sequência (um pedido por nível, respeitando o limite do servidor) e mostra o resumo. Subida de nível — inclusive o presente de boas-vindas do nível 10 — abre uma celebração; missão concluída mostra "+XP · missão"; a tela de resultado mostra "+N XP do passe", consultando de novo ~8 s depois para o MP ingerido com atraso; a aba PASSE do lobby ganha um selo com os níveis para resgatar (`public/js/tp/passe.js`, `tp/passe-festa.js`, `tp/passe-modelo.js`, `public/js/passe.js`; réguas `eval:passe` PS11–PS14 e `eval:passe:browser` PB12–PB18).
- Personagens 3P ganham locomoção 8-way, recarga/saque e reações com clipes de trem superior, arremesso, faca e cerimônia de rodada, servidos por um único `models/anims/extras.glb` lazy (21 clipes meshy-28, fallback procedural e LOD preservados). A recarga autorada termina uma vez, sem reiniciar o clipe no último quadro. Primeiro saque e primeira granada pedidos antes do pack carregar tocam quando ele chega (a granada em fase com o arremesso); pistolas e pack ausente preservam o saque procedural. O golpe local de faca chega ao corpo 3P, headshots remotos usam `hit_head`, e o fim autoritativo online inicia e encerra a cerimônia na rodada seguinte. Bots do single-player andando de lado tocam o strafe do lado certo (a lateral saía espelhada: à direita tocava `strafe_left`). O contrato `eval:estados3p` cobre 26 cláusulas (os call sites e o strafe do bot medidos no `Game` real) e 21 mutantes, 9 deles em `game.js`; `eval:remotos3p` cobre sete mutantes de eventos e transições online. A medição compartilhado×retarget em cinco rigs e as decisões de máscara estão em `docs/ANIM-3P.md`.
- Multiplayer: snapshots v9 levam agachamento, recarga e os oito emotes procedurais dos corpos remotos, inclusive estados de bots. A nova v10 preserva os bytes v9 e publica os oito emotes de captura como IDs 9–16, com fase autoritativa para entrada no meio da dança e cancelamento por movimento, tiro ou morte. O input normal e o heartbeat usam o catálogo da versão negociada: v10 replica o clipe capturado; fallback v9 filtra só os IDs novos; v8 omite os estados sem perder a partida. O backend deve ser publicado primeiro com o mesmo `CLIENT_REF`, mantendo v10/v9/v8 por conexão. `eval:netcodecbin` cobre codec, negociação, input, heartbeat e mutantes que restauram o filtro v9 ou contaminam uma versão congelada; `eval:rede3p` mede codec → controlador/rig real. O fallback WebTransport → WebSocket renova o ticket de uso único e mantém o nó escolhido. Contrato e ordem de publicação em `docs/visual-consistency/CLIENT-SNAPSHOT-NEGOTIATION.md`.
- O anúncio do passe agora comunica a temática **Creepypasta** em vez de barras de TV: banner original gerado no Mint com Capitão Caveira, Teletreco Sinal Fraco, Boneca da Cristaleira e Clóvis Fora do Ar, logotipo em letras de horror e cópia/alt bilíngues (`public/img/passe/sessao-da-treta-s1.webp`, `public/js/passe-anuncio.js`).
- Installed PWA now opens and starts single-player without a connection. A root service worker keeps the game shell, the default Praça dos Três Poderes match and the same-origin resources loaded by the current installation; successful later visits refresh the cache and add maps/assets the player uses. Multiplayer, account, ranking and other server-backed features remain online-only.
- Pacotes do Studio em produção pelo R2: em produção e preview o resolvedor busca os pacotes fixados em `https://assets.corosolto.com.br/packs/<kind>/<id>/<versão>/` (`public/js/data/pack-origin.js`; host local segue em `/packs/` com `STUDIO_PACK_ROOT`, `?packorigin=cdn|local` força), com a mesma verificação de SHA-256; a CSP lista a origem no `connect-src`. `npm run publish:packs` (`scripts/publish-studio-packs.mjs`) sobe só pacote fixado e íntegro, com `Content-Type` pela extensão, `Cache-Control` imutável, `If-None-Match: *`, pula o que já está igual, recusa sobrescrever conteúdo diferente, tem `--dry-run` e confere cada objeto pela origem pública (SHA-256, bytes, MIME, cache, CORS). Réguas: `eval:studiochar` R19 (4 mutantes novos: origem errada, origem ignorada, sempre CDN, CSP sem origem) e `eval:packpublish` (13 mutantes), as duas no pr-fast.
- Passe grátis "Sessão da Treta" (temporada 1, facção Fora do Ar): aba PASSE no lobby (só aparece com `GET /api/passe` respondendo), tela com os 15 níveis e as 5 recompensas de cada um, barra de XP, missões diárias e semanais, convites, bônus de XP ativo e RESGATAR; anúncio uma vez por versão do passe (visitante vai para o convite de login, que ganhou `abrirLoginPrompt`). Personagem com `passe:{season, level}` em `characters.js` aparece com cadeado e "Nível N" e só é escolhido quando `unlocked.characters` do servidor o lista; a partida offline e o pedido de personagem no multiplayer passam pela mesma trava. O client só manda `{action:'claim', level}` e, com consentimento de medição (`window.__csPrivacy`), o funil do painel `{action:'analytics', event:'modal_view'|'open'}`. `/api/passe` entra no proxy em rollout (404 do backend vira 503). Réguas: `eval:passe` (pr-fast + `check:fast`, 20 mutantes; os caminhos de main.js rodam num vm) e `tools/eval/passe-browser.mjs` (lobby real com o mock `tools/eval/passe-mock.mjs`; `PASSE_MOCK=conta|visitante` no `serve.mjs` para dev local).
- `/app`: a light landing for visitors who open the game inside an app's browser (TikTok, Instagram, Facebook, LinkedIn, X). On 08/11 the TikTok paid campaign sent 517 visits in one hour; 72% loaded the 8 MB game inside the WebView and 85% left in under a minute without entering. Both edges (`middleware.js` on Vercel, `src/middleware.ts` on Workers) now answer the home with a 302 to `/app` when `server-traffic.mjs` classifies the user agent as `app/*` (`desvioParaApp`): only the home, query kept intact, `?jogo=1` and `?sala=` pass through, the redirected request is not counted (the landing is). The page weighs about 1.4 MB (6 s vertical gameplay clip + poster from `launch-media/2026-10-18-tricolor-morumbi`), is static and `noindex`, puts both calls above the fold and rewrites every link to the home with the visitor's `utm_*` plus `jogo=1`; ABRIR NO NAVEGADOR tries `intent://` on Android and `x-safari-https://` on iOS, with the in-app menu tip after 1.8 s if nothing opened. Origem shows it as landing `/app` under the app agents; Campanhas keeps attribution by source. `server-traffic-check` gains the redirect matrix (home, query, `jogo=1`, `sala`, deep route, open Chrome, preview bot, HEAD, foreign host) and the Vercel middleware 302 case; mutants "sem UA" and "loop jogo=1" die.
- Emotes de captura na roda de dança (anel de fora, Shift+1–8): Ginga, Meia-lua de frente, Bênção, Uprock, Freeze, Continência, Marra e Comemoração, convertidos do Mixamo para meshy-28 e servidos por um único `models/anims/emotes-mocap.glb` lazy (304.768 bytes, 8 clipes). Cada clipe é retargetado em runtime para o repouso de cada corpo (delta de mundo na coluna e nas pernas, braço absoluto), com o chão vindo do contato da malha e o quadril preso na cápsula de 0,38 m. Nos 74 corpos e 25 skins, o roster foi de 0/99 para 94/99 no critério estrito, e os 5 restantes são resíduos travados; nenhum byte de asset novo. Guardam a arma, respeitam os cancelamentos e o LOD, e caem na dança procedural de reserva quando o pack não chega. Os ids 9–16 ficam no catálogo local; o wire v9 permanece congelado nos 8 IDs já publicados para não derrubar clientes antigos. O campo `desbloqueio` marca Ginga e Comemoração como base e os outros como passe. `eval:emotes-mocap` tem 16 cláusulas e 9 mutantes, incluindo a falha silenciosa do pack ausente; `eval:emotes-roster` cobre o roster inteiro com 5 mutantes; `eval:emotepartida` ganhou o EP7 e o mutante `captura-sem-shift`. Decisões e medidas: `docs/EMOTES-BR.md`.
- itch.io listing package: `tools/portal/itch/index.html` is a one-file HTML upload that embeds `https://www.corosolto.com.br/?lang=en&utm_source=itch&utm_medium=portal` in a full-viewport iframe (`allow="pointer-lock; fullscreen; autoplay; gamepad"`). itch serves uploads from `html-classic.itch.zone` inside `*.itch.io`, and `frame-ancestors` checks every ancestor, so `https://*.itch.zone` joins the CSP in `vercel.json` (only `*.itch.io` was listed; the wrapper rendered a black frame). `eval:portalembed` (pr-fast + `check:fast`) ties each `tools/portal/*` wrapper to the CSP list, the site origin, the UTM and the pointer-lock permission, with 4 mutants. Publishing on itch stays with the owner (`tools/portal/README.md`).
- `/en` is the English home the crawler can read: the real home (`/`) is the game and its published HTML is PT-only (the EN layer only exists after boot). `/en` carries title, description, FAQ (`HOME_FAQ_EN`), the links to every EN twin plus `/docs/en/`, a `WebPage` node pointing at the home's `VideoGame`, and the PLAY CTA at `/?lang=en`. Paired with `/` in `src/lib/i18n-pairs.ts`, so hreflang `en` + `og:locale:alternate` now appear on the home (index.astro, own `<head>`), `/en` is in the sitemap with home weight, in the AEO index and in `llms.txt`. Pinned by `eval:game-pages` (home → `/en`, `/en` → home, `inLanguage`, EN links, FAQ visible == JSON-LD; 4 new mutants), `eval:seo` and `canonical-host-check` now also read `/en`.
- Lobby (Treta Pop): the bottom-left Resenha button is replaced by an **Operação Flávio** card in the same corner and height (owner request, 07/11). The card opens Flávio's story — parody with in-game character names only, PT/EN — over a real GPU capture of the boarding cinematic (`npm run gen:lobby-flavio-arte` → `public/img/mode-announcements/flavio-embarque{,-card}.webp`, URL with content hash via `assetUrl`; `img/mode-announcements` joins `gen-asset-rev`). JOGAR starts VS BOTS on `operacao_flavio`; FECHAR/Escape close and return focus to the card. The dialog reuses the mode-announcement `<dialog>` (`abrirHistoria`). The chat drawer keeps the Y shortcut (focus now returns to whoever opened it, and Y is ignored while a dialog is open); conversations stay under AMIGOS/Comunidade. At ≥1440 px wide and 800–1010 px tall the left column now stops above the corner: the news cover shrinks (chip hidden below 90 px) and the panel hides under 930 px — before, the Resenha button covered "VER NOVIDADES" at 1536×960. Rulers: `lobby-flavio-check.mjs` (node, `eval:mode-announcements` → `check:fast`/CI; mutants `card-resenha`, `modal-sem-imagem`, `esc-sem-foco`, `jogar-mapa-errado`, `en-faltando`) and `lobby-flavio-browser.mjs` (Chrome, 6 screens, `eval:ui-v3:lobby-flavio`, chained from `eval:ui-v3:social`); `ui-v3-social` SO2/SO3/SO7/SO11 follow the cutover (mutants `botao-volta`, `vazio-sem-acao`) and mark the opening announcements as seen.
- Operação Flávio now has five connected escort routes, human-scale airport seating, additional solid cover and a route-facing first-person spawn.
- Boarding lounge and apron protection now revolves around real airport objects (1.8 m planters, a container bay, GPUs, check-in counters) that hide the 1.72 m VIP and break attacker approach lanes; the nav graph stays one dead-end-free component. `escortCoverPoints` grows to 28 role/zone slots supporting 6×6 escorts (4 direct guards + 2 roamers), and attacker spawns or graph paths never funnel into the boarding lounge.
- Operação Flávio side lanes (|x| 19–43) get real cover every ~10 m on both sides (owner playtest 08/11: "nas laterais não tem onde se proteger, muito fácil pro time E"): two parked apron buses outside the terminal and courtyard, ULDs and stacked cargo crates along the terminal sides, courtyard and the 120 m outer hangar corridor (staggered, no straight sightline from the apron to the courtyard), plus crate stacks inside the hangar. The six box-built tactical covers become crate stacks with the same height. The crate is a 12-triangle box with a baked atlas (`tools/operacao-flavio-caixote-asset.mjs`, CC0 Poly Haven source), instanced in one draw call; the scene stays at ~361k triangles (was 330k). Colliders are identical with or without GLB (headless server). Pinned by `operacao-flavio-collider-check` (4 new clauses) and 4 new collider mutants.
- Gauntlet iteration from live captures: staggered real cover islands every ~8–12 m across the patio, hangar mouth and apron (baggage tugs, service cars, barriers, tool carts); boarding stairs tucked against the fuselage with a hard-cover service car at their base; both E approach lanes balanced (10×8 tall cover); the oversized foreground railing at the west E spawn removed; the queue belt split with a central gap; amber checkpoint rings as semantic route markings; distant ridges restore sky/aircraft contrast; the black terminal capture was an invalid vantage inside the new counter, now pinned by a waypoints-and-lighting contract. `escortCoverPoints` grows to 43 slots with ≥2 VIP cover slots within 8 m of every intermediate checkpoint.
- Operação Flávio escorts now run as a role squad: four direct VIP guards carry exactly one LMG, one shotgun, one rifle and one sniper (armor + helmet every life, skill floor above the enemy average), and extra defenders become forward roamers holding the vanguard two checkpoints ahead — no wall-hacks, online authority unchanged.
- Attacker respawns are forward/base-only: never behind the convoy, never inside the boarding lounge (south terminal pocket, `x∈(-29,29) z∈(-57,-44)` mirrored in map evals and docs), always ≥7 m from the VIP and route-reachable from the next checkpoint; defenders keep the rear wave.
- Attackers actively contest the escort, while VIP always carries armor, a helmet and a working PT-38.
- Escort recovery includes physical path replanning, stable formation slots and online-authoritative respawn waves.

### Changed
- Os portões locais da Operação Flávio, lobby e troca de viewmodel aceitam uma aba própria no perfil Ego do CORO SOLTO via `EGO_TASK_SPACE` e `EGO_PAGE`. Mantêm cenários e mutantes; o CI sem essas variáveis continua em Playwright.
- A régua de orçamento de boot usa a mesma aba Ego, com isolamento por passada, janela READY+50 e as mesmas provas de corpo HTTP e mutantes de cartaz e fauna.
- Release/pre-push reliability after the Cloudflare cutover: the boot budget pins guest identity, character, side and order-independent random choices, while decorative posters and menu fauna wait 250 ms after essential props so their variable completion no longer enters the fixed READY+50 ms window or steals boot bandwidth; the 3P animation LOD proof measures the same bot near then far instead of double-wrapping one controller when only one bot is alive; the production viewmodel gate reads `borda.json` through the shared Worker matcher plus `build:cf`, without the removed Vercel router dependency; and UI regression gives its simultaneous base/head Cloudflare runtimes distinct inspector ports instead of racing on `9229`. A successful Workers promotion no longer becomes a failed deploy solely because `CF_API_TOKEN` cannot list or purge the zone: the workflow emits the Cloudflare reason as a warning while `prod-watch` keeps the independent production probe. The Flávio lobby browser worker still checks all six viewports but runs their isolated contexts concurrently and bounds Chromium shutdown to five seconds, so a fully green contract run cannot be reclassified as a timeout.
- The viewmodel network fixture now invokes every announced mutant with a literal `--mutante=<name>` while preserving exact exit-1 enforcement; the mutant-consistency gate can prove all five cases instead of treating the former dynamic shell loop as missing coverage.
- The mythical-roster integration fixture now removes every `export function` declaration from the extracted `game.js` slice before evaluating it; adding the exported escort-roster helper no longer makes the existing gate fail with a parser error before it reaches its roster invariants.
- Merge do bot passa a ser o auto-merge nativo do GitHub: o `csbrasil-bot-automerge` só acorda por `workflow_dispatch` do `csbrasil-bot-pr-classify` (sem o fan-in de `workflow_run` de 5 workflows, sem cron de 30 min, sem `pull_request_target`; 6.016 runs em 30 dias e 0 merges), publica o commit status `politica-merge` (vermelho com estraga-codigo pendente ou `needs-hotfix-review`; pendente com `needs-human-*`/draft; conversa aberta fica com a regra nativa de conversa resolvida) e arma/desarma o auto-merge por merge commit com `expectedHeadOid`. Só arma quando o ruleset da base exige todos os contextos de `REQUIRED_CONTEXTS` e a resolução de conversas; sem isso, só merge direto com o rollup inteiro verde (deduplicado pelo run mais novo, sem os runs do próprio bot, com cada contexto exigido presente e zero conversa aberta). Leituras de metadata usam o `GITHUB_TOKEN` (o PAT não tem `read:org`). O classify não reclassifica label do próprio bot. `deploy-prod.yml` saiu (falhou em todo run desde 11/08; produção é a Vercel Git na main) e RLS6/EC3/EC4/WC2 foram reescritas para o caminho real; `preview-bot` só em `opened`/`reopened`; `build-fix` ignora runs de `main`/`staging` no gatilho; `pr-gates` também roda em PR para `staging`. Ruleset proposto e rollout em `docs/quality-gates.md`.
- Exact-count gates that failed PRs for bookkeeping now derive or ratchet instead, each with a red mutant. `eval:contagens-pr` measures each perturbation against the base, so a hand-written version mismatch already on `main`/`staging` (alpha.149 without its CHANGELOG entry: 11 red runs on every branch) stays in `docs:check` and no longer fails this gate; the copy always carries an injected CHANGELOG drift (CPR8, mutant `changelog-cego`). `eval:autofix` AF7 drops the manual `CHAMADAS_ESPERADAS` registry: a second, YAML/shell-based count must match the regex in every workflow, which immediately found a bot commit the regex never saw (`git \ -c … commit -s` in `csbrasil-bot-build-fix.yml`, now covered; mutant `chamada-fora-do-recorte`). `tests/eval-suites.test.mjs` keeps the pre-manifest `check:fast`/`check:deploy` sequences in `tests/fixtures/eval-suites-baseline.json` (same sha256) and requires them as an ordered subsequence with no duplicate step, so adding a step no longer means editing the test (5 runs failed with `339 !== 338`). `tools/asset-inventory.json` moves to `asset-inventory-v2`: reviewed orphans stay bound to their bytes and a known runtime asset still referenced cannot vanish, but editing or adding a referenced asset no longer requires regenerating the manifest (9 runs failed only on `hash-changed`/`inventory-new`).
- Vercel Web Analytics leaves the site (fase 5): `privacy-runtime.js` no longer injects `/_vercel/insights/script.js`, which 404s on Workers. Cloudflare Web Analytics is set to manual snippet installation on both game zones and the runtime injects the hostname-specific beacon only through the existing `cs_privacy` gate on the apex or `www` production host. Stored refusal blocks the beacon at boot, explicit opt-in from a refused boot loads it once, and withdrawal disables the beacon's send guard without interrupting login or account writes. `privacy-choice-check` locks both public site tokens, opt-in, immediate withdrawal, no duplication, no staging or arbitrary-subdomain pollution, and no analytics on localhost.
- Cloudflare Workers ready for production (fases 3–4 do `docs/runbooks/MIGRACAO-CLOUDFLARE.md`). The private audio pack and the authored viewmodels left the Vercel Blob for the private R2 bucket `corosolto-private`: `fetch-audio.sh` accepts `r2://bucket/key` with `AUDIO_PACK_SHA256`, and the Worker serves `/private-assets/viewmodels/*` straight from the R2 binding by the versioned manifest (ETag, 304, HEAD; anything off-contract falls through to the Astro 404 and the legacy viewmodel, as before). `s-maxage` now feeds `caches.default` and is stripped from the browser `cache-control` like Vercel did; the legacy apex domain 308s to its `www` inside the Worker; `window.__CS_BUILD.sha` reads `CS_BUILD_SHA`. `build:cf` runs `strip:decalbg`, `assert:assets` and (with the private pack) `audio:check`. Every staging/production deploy runs `tools/cf/verifica-deploy.mjs` (build SHA, byte-equal audio manifest, 63 viewmodels by size and sha256) because header parity alone missed a staging serving the public audio pack and no viewmodels for days. New: `wrangler.prod.toml` (`csb-prod`), `cf-prod-deploy.yml` (every protected `main` push publishes that exact SHA, including release merge commits) and `tools/cf/virada.sh` (Worker Routes in front of Vercel, reversible in seconds). `eval:cfborda` parses active workflow steps, rejects command-shaped comments and joins the fast suite and pr-fast.
- Cloudflare/R2 valida presença e tamanho do viewmodel antes de honrar `If-None-Match`; um objeto ausente ou corrompido agora cai no 404/legado mesmo para clientes com ETag, em vez de receber um 304 falso. O mutante `vm-304-antes-r2` prende essa ordem.
- O smoke de queda e reconexão do nó usa fixture HTTPS/WSS em toda base, como o nó de produção (`wss://`). Nos previews HTTPS a fixture HTTP era bloqueada como mixed content; desde a fase 6 o `astro dev` roda o Worker e serve o CSP de produção (`connect-src` sem `http:`), que recusava `http://fixture.invalid/health` e `/rooms`, então a sala nunca aparecia e o teste caía antes de exercitar a reconexão. Jogadores não foram afetados: produção sempre fala com `wss://*.corosolto.com.br`.
- Release gates now enumerate every review page, keep write credentials out of metadata reads, require positive attestation evidence, reject infrastructure-skipped masonry checks, serialize pre-push ownership with waiting `flock`/`lockf` fallbacks, and fail when character-voice proof is absent. Paginated PR sweeps also handle an empty repository, while WSEC3 rejects any extra `gh api` command beside its exact read-only request.
- Preview de PR não gasta mais Vercel: `scripts/ci/vercel-ignore.sh` sai 0 para toda branch de PR (o preview é o `*.workers.dev` do `cf-preview.yml`); `staging`, `main`, `lote-*` e `*/lote-*` continuam buildando sempre e produção segue só no `chore(release):`. A régua `eval:vercelignore` foi reescrita para o contrato novo (mutantes `preview-pr-builda`, `staging-pulado`, `release-pulado`). `preview-build.yml` passou a `workflow_dispatch` (input `pr_number`, emergência); `preview-deploy.yml` segue em `workflow_run` publicando `--prebuilt` só quando alguém despacha o build — nenhum PR dispara mais esse par. A PRV1 do `workflow_security_check.py` proíbe o build de voltar a disparar sozinho por `pull_request`/`push`/`schedule` (mutante novo `compila-volta-pr`) e mantém a proibição de `secrets.`; DG3/DG6 e o concurrency-check prendem o par como estava; o bot do `preview-bot.yml` e o label `preview-autorizado` não prometem mais URL da Vercel. Fatura esperada: Build CPU Minutes ≈ builds de release + staging/main/lote (~3/semana); Fast Origin Transfer só muda na virada (fase 4).
- A fase 6 remove a Vercel do caminho de publicação: o script de integração Git agora só pode informar e sair 0, com VI4 rejeitando qualquer comando condicional ou saída de build mesmo fora dos cenários exercitados. O `build:cf` executa `check:borda` depois de montar o artefato e antes de o workflow publicar no Workers.
- Bloqueios do release #1251: respostas do smoke passam a ser classificadas pelo hostname antes da lista de terceiros, impedindo que `/img/facebook-*` ou `?origem=twitter.com` esconda 404/500 do próprio host; `eval:cfparidade` só aceita mutante com exit 1; `eval:bots-perf` entra em `operacao-flavio-comportamento` e a prova browser fica no Chrome com GPU real, pois o runner `portao-controles` usa SwiftShader (`degraded=true`, 3,5 s/quadro), sem novos jobs nem falsa cobertura de GPU. `cf-preview.yml` compila o PR via `pull_request` sem segredos e entrega somente o artefato; `cf-preview-deploy.yml` reage ao `workflow_run`, carrega a configuração do branch base e publica com Wrangler pinado, sem executar código do PR com tokens Cloudflare/GitHub. Sticky e smoke exigem `github-actions[bot]` e SHA+URL no mesmo comentário; `tools/cf/` passa a disparar preview e o job `skip` declara `runs-on: ubuntu-latest` para o workflow voltar a iniciar.
- Compartilhamento: links de convite, perfil, clã e botões sociais usam `https://corosol.to` com seus UTMs; canonical, `og:url`, hreflang, sitemap e JSON-LD continuam em `https://www.corosolto.com.br`. A régua `eval:shareorigin` mede o build e morde duas mutações.
- Pre-push and CI gates stop burning an hour per push on staging branches. `selecao-pre-push.mjs` now diffs a new branch against the nearest of `origin/main` and `origin/staging` (a branch cut from staging was compared with main and dragged 691 files into the diff, forcing the full `check:deploy`); `.agents/`, `.claude/`, `plans/`, `launch-media/` and any `.md` select only `core`; `src/lib/server-traffic.mjs` and its check select `network`; `tests/eval-suites.test.mjs` is transversal like the selector. `smoke-cf` (Cloudflare preview, #1271) failed on language because the GitHub runner sits in the US and `cf-ipcountry=US` turns the home into EN while the specs assert PT copy: `playwright.smoke.config.mjs` seeds `cs_lang=pt` through `storageState` (and `chat-sala.spec.js` on its own page), proven against a forged US geo. `scripts/ci/cf_preview_comment.py` gains `--selftest` (FX2) with the comment choice extracted into a pure `escolher`. `privacy-runtime.js` header comment back within the 2-line cap.
- CI dos contratos visuais: os 17 comandos passam a seis jobs paralelos (`contratos-visuais-personagens-camera`, `contratos-visuais-ferro-balcao`, `contratos-visuais-mapas-materiais`, `contratos-visuais-visual-map`, `contratos-visuais-campo-uv`, `contratos-visuais-gameplay-grafite`), cada um com JSON e timeout próprios. `eval:portaointeiro` cobre os aliases na ordem dos shards, rejeita perda/duplicata e preserva a duplicação já contratual de `eval:movimento-fluidez` entre AK/mantle. Personagens/câmera usa três shards balanceados pelo manifesto diário: produtor e consumidor compartilham a chave `eval-durations-v1-<hash do conteúdo>` e o prefixo estável `eval-durations-v1-`; manifesto ausente, vencido ou inválido reprova o runner, sem retorno silencioso à execução completa.
- Equipamento TP: `eval:tp-cosmetic-source` sai de `equipamento-tp-corpo` para `equipamento-tp-origem`, sem criar jobs ou alterar aliases. Na run 42665557931, corpo tinha 422,4 s (identity 321,5 + cosmetic 100,9) e origem 294,8 s; a distribuição projeta ~321,5 s e ~395,7 s, reduzindo o maior job sem perder cobertura. PI4 agora prende os quatro aliases a esses dois jobs e rejeita perda/duplicação; `npm ci` ganha `id: deps` e guarda nos dois jobs, impedindo execução após setup falho.
- Operação Flávio: o alias público `eval:operacao-flavio` continua sequencial, agora composto por `core`, `collider` completo, `menu`, `online`, `integracao`, `comportamento` e `escolta`; no CI os 50 mutantes de collider são divididos em quatro shards disjuntos (13/13/13/12), com todos esses cenários em jobs próprios e o `build` agregando todos. O seletor real falha fechado, expõe o plano JSON e tem união, ordem e interseção vazia verificadas; a cobertura de reset/duração/relógio/permissões/NPC/anúncios permanece no CI. Integração reúne formulário, prova de integração, recuperação e pressão; comportamento reúne roles e cobertura; escolta reúne flicker, VIP e pickups.
- Pre-push: `package.json` alterado é comparado semanticamente entre os blobs do range; mudanças em scripts de `check:fast`/`check:deploy` executam só o núcleo e os passos afetados. Workflows com mapa estático validado seguem a mesma seleção; locks, dependências, metadados, agregadores, remoções, scripts desconhecidos e diffs indisponíveis continuam forçando `check:deploy`.
- Lobby (Treta Pop), owner request 08/11: **Operação Flávio** becomes the first panel of the left column, above the Javaporco hunt, with the same full-art design (`montarPainelFlavio` in `public/js/tp/flavio.js`; the bottom-left corner card, its mini art `flavio-embarque-card.webp` and the footer offset are gone). **Quests da Treta** and **Novidades de skins** move under **Amigos online** in the right column; where that column is hidden (height ≤ 799 px) Quests returns to the left column instead of disappearing, and a right-column panel that would reach the match panel is dropped bottom-up (`encaixarDireita`). On landscape phones both promos stay top-left as compact one-line rows. Pinned by `eval:ui-v3:lobby-flavio` (LFB1 order above the invasion in 6 screens, new LFB6 columns; mutants `card-depois`, `quests-esquerda`) and `lobby-flavio-check.mjs`.
- Vercel costs, phase 0 (owner decision 09/11, runbook `docs/runbooks/MIGRACAO-CLOUDFLARE.md`): Git-integration previews only build when the range since the branch's last deploy (`VERCEL_GIT_PREVIOUS_SHA..HEAD`) touches something the site serves (`src/`, `public/`, `vercel.json`, `package*.json`, `astro.config.mjs`, `middleware.js`, fetch/build scripts, `tools/audio/`, `CHANGELOG.md`); `staging`, `main` and `lote-*` always build, a missing or out-of-clone previous SHA builds, production is unchanged. Pinned by `eval:vercelignore` (real git repo, 3 mutants) in pr-fast. The audio/decals zips and every viewmodel asset are cached in `node_modules/.cache/csb-packs/` between Vercel builds (keyed by sha + URL; no-op locally). `middleware.js` and `/api/[rota]` log each ingest/X-conversion failure once per instance and cause instead of once per request.
- Usage measurement is now on by default (owner decision, 09/11, legitimate interest): `privacy-runtime.js` `allowed()` returns `true` unless an explicit refusal is stored in `cs_privacy`; corrupt or old-version storage counts as "no choice". Since the 13/10 opt-in (`c74421f10`) the analytics checkbox only existed inside the account dialog, which never opens for anonymous players, so identified telemetry collapsed from 50 to 60 browsers/day down to 1 to 4 while `count_hourly` still saw 100 to 1000 `game_loaded`/day (08/11: 1046 loads, 125 SP match starts, 2 browsers in `player_daily`). The admin's Fiéis/Geografia/Funil/Usuários read only the consented tables and were showing about 0.2% of real players. What travels is the same local UUID (`cs_anon`), no IP and no e-mail; refusal still wipes `cs_acq`/`cs_ops_last`/`cs_session`/`cs_invite_landing` and keeps Vercel Analytics off. The entry/hub checkbox now starts checked and reads "Vem ligado; desmarque para parar", `/privacidade` §2 and §5 describe the default and the refusal path. `privacy-choice-check` proves default allow, refusal wins and withdrawal purge (mutants `ignore-refusal`, `keep-optional-storage-on-refusal`, `vercel-continue-after-withdraw`); `privacy-ops-check` boots `ops.js` under a stored refusal (mutant `ops-ignore-refusal`) and under no choice; `login-prompt-check` LP8 expects events unless refused.

- CI and local test orchestration no longer requires the full 116-step deploy suite on every push. `check:prepush` runs core plus lightweight contracts for the files changed and falls back to the full suite for unknown or transversal changes; measured runs finished documentation in 46.8 s and a map change in 73.9 s, versus 1455 s for the previous full hook. `check:fast` and `check:deploy` now expand `tools/eval/suites.mjs`, with all original 338 and 116 steps preserved token-for-token and order-checked, plus `eval:portalembed` from staging. The CI keeps its complete independent lists.
- Invariants now run in source, VM, bots, characters/materials and four map shards. `INVARIANTES_FAMILIA` and map-check selectors reject unknown IDs before starting simulations, preserve each `freshReport` producer with its consumers and keep bots, mount and recoil execution in one shard. Equipment and Sertão are split by existing command/check IDs, with no duplicated scenario and no quality split.
- Every runner execution writes a timing JSON artifact with per-step status, duration and final exit. `--jobs=2` is available only for the core suite as an explicit opt-in; the pre-push stays sequential after local CPU-contention measurements.
- Edge traffic count (`src/lib/server-traffic.mjs`) now names in-app browsers: TikTok (`musical_ly`/`BytedanceWebview`/`TikTok`), Instagram, Facebook (`FBAN`/`FBAV`/`FB_IAB`), LinkedIn (`LinkedInApp`) and X (`TwitterAndroid`/`Twitter for iPhone`) stay `kind: browser` (they are people) with `agent: app/<name>`; open browsers keep the empty agent. Reason: the 08/11 TikTok paid campaign sent 517 visits in one hour, 72% loaded the game and 85% left in under a minute without entering, and the admin had no way to tell them from Chrome. `server-traffic-check.mjs` gains the five UA cases plus the open-Chrome and `facebookexternalhit` counter-cases, and is finally wired as `eval:servertraffic` inside `check:fast` (it had no script since #988).

### Fixed
- O armário aplica as trocas de equipamento na ordem dos cliques. Selecionar duas skins seguidas ou voltar ao personagem base enquanto uma resposta está em voo mantém a última escolha confirmada no lobby e ao recarregar.
- Bebê Reborn ganha mais espaço no quadro em terceira pessoa fora da mira. A câmera baixa e recua para deixar a silhueta visível ao orbitar; em ADS mantém o enquadramento original. Ombro, primeira pessoa e testes de oclusão seguem a mesma régua.
- Visitante com nick salvo que fecha o convite de login aberto pelo passe ("Entre para jogar o passe") não leva logo atrás o convite do bônus de cadastro ("T$ 10.000 para começar"): o pedido conta como o convite da visita. Antes, quando o `/api/treta` respondia depois do clique em fechar, o mesmo diálogo reabria na hora; era isso que derrubava o `portao-passe` no CI (a espera de 3 s do `eval:passe:browser` nunca via o convite fechado). A régua segura o `/api/treta` até depois de fechar e mede que o convite decide sem reabrir (mutante `convite-volta`).
- The local pre-push (`check:prepush`) no longer fails on a clean branch when the machine runs Node 26 (CI stays on 22). `authored-lifecycle` and `quebrada-prop-physics` spawn their mutant runs with `--test-reporter=tap` (Node 23+ defaults to the spec reporter, so the TAP summary they assert never appeared); the `tp-drip-source` loader moves from `module.register()` (DEP0205 on Node 26, whose warning on the child's stderr invalidated every injected case) to `module.registerHooks()`; and `eval:tp-glove-origin`, pinned to Node 22 for comparable receipts, re-executes itself under an installed Node 22 (`CSBRASIL_NODE22`, Homebrew `node@22`, asdf, nvm, fnm or Volta; `tests/node22-resolver.test.mjs`) and still fails, naming the fix, when there is none. Two staging reds that blocked every fallback push regardless of Node are fixed too: `vm-serving-config` SP3 (dead after #1405 removed `vercel.json`'s `buildCommand` and `@vercel/routing-utils`) now evaluates the Cloudflare `_headers` generated from `borda.json` and the published `dist/client/_headers` with Workers Static Assets semantics, and checks that `build:cf` generates `_headers` and fetches the viewmodels before the build; `docs/ARMAS-MATRIZ.md` is regenerated.
- Operação Flávio without the arch GLB: the procedural fallback drew a 3 × 3 m box that closed the X-ray arch passage and was walked through (render-only). It now draws the same two pillars and lintel as the mesh, from the `ARCO` constants shared with the pillar colliders. `solid-looking-props-collide-as-drawn` runs on both the GLB and the fallback map; mutants `arco-fallback-caixa` and `arco-fallback-largo`.
- Operação Flávio: the access-control queue, the X-ray arch and the apron luggage carts now collide as drawn. Queue posts and belts were render-only, so the VIP route and bots walked through the belts; they are now solid (collider = visible box), every belt ends on a post, the belts drawn twice per row are gone, and the queue (`FILA_ACESSO`, three rows of two belts at `x 4…9`, `z -5/1/7`) moved east of the central escort lane — solid belts across the lane funnelled the guards walking up to 3.1 m beside the VIP. The arch pillar colliders sat at x ±1.04…1.52 while the mesh pillars span ±0.70…0.96, so players hit air beside the arch and walked through the pillars; they now match the mesh. The two luggage carts (bags up to 1.18 m) get a collider and stop bullets. The fitted arch exposed two regroup-navigation defects in `game.js`: a regroup route skipped its first node even when the next one was only "reachable" by sliding along a wall (a guard ground on the north door jamb), and the step toward a waypoint overshot the node, ping-ponging 6 cm per frame; the route now starts at its exit node in that case and the step stops at the node. `operacao-flavio-collider-check` gains `solid-looking-props-collide-as-drawn` (every prop on the playable floor that rises above the knee and sits in the body band is inside a collider; queue posts, belts and arch pillars have one collider each matching the mesh; escort routes keep the guard formation clear of the queue and every route keeps the VIP body clear of posts, belts and pillars), `respawn-points-floor-solid-exit` now treats anything taller than 0.7 m as solid on exit routes, and the arch is measured by its real pillars. Mutants `fita-sem-colisor`, `arco-largo`, `fila-colada-na-lane`, regroup `pula-inicio` and escort-flicker `passo-sem-chegada`/`salto-pelo-batente`.
- Operação Flávio: the VIP (Zero Um) is now an extra body on side B instead of one of the N, so an N×N room offers N human slots on both sides (side B had N-1: the node's `vagasPorTime` correctly excludes the `_objectiveNpc` body, but the mode turned the first of the N B bots into the VIP). `elencoDaEscolta` (game.js) builds the B roster as VIP + N escorts for single-player (main.js) and for the node/harness (Game without `matchRoster`); a Zero Um drawn or pinned as escort is replaced by another B character, and a player who picks Zero Um is the extra body, so the escort keeps N bots besides them. The VIP still opens side B, so the published roster order, the online client's body matching and older clients keep agreeing on who the VIP is. New `eval:operacao-flavio-vaga` (inside `eval:operacao-flavio-escolta`) checks a dedicated N×N node (2, 5, 8) for N slots per side, a single unclaimable VIP and the online client mirror, with mutants `vip-consome-vaga`, `senador-sem-reposicao` and `vip-fora-da-frente`. Changes the MP simulation (SIM_HASH); the backend's `flavio-room-check` is updated in the paired backend PR.
- The same-origin API proxy now forwards the player's country, city and coordinates from the Worker's `request.cf` instead of relying only on the `cf-ip*` headers, which exist only while the zone's "visitor location" Managed Transform is on (the pending `cf-ipcity` item). Headers stay as the fallback and `x-vercel-ip-*` never mixes in. `eval:geoproxy` GP9 drives a request carrying only `request.cf` and kills the `sem-request-cf` mutant.
- Cloudflare Worker: concurrent requests for the same cached URL (viewmodels, `/mapa`, `/api/og/*`) no longer return 500. The single-flight cache operation handed the first request's `Response` to every other waiter and let a client disconnect cancel the operation others awaited; workerd forbids both, and on 17/11 `csb-prod` logged 81 "This promise was created by a request that has since ended" and 12 "Cannot perform I/O on behalf of a different request" (92 eyeball 500s, all from CI bursts on `/private-assets/viewmodels/*`, zero from browsers). The owner now keeps its context alive with `ctx.waitUntil` until the operation settles and waiters re-read their own copy from `caches.default` (or fetch it themselves when the operation left no fresh copy). `cf-borda-workerd-check` reproduces the 500 in real workerd (`wrangler dev`, mutant `espera-le-resposta-da-dona`) and `cf-borda-check` B2 pins the owner's `waitUntil` (mutant `cache-dona-sem-waituntil`).
- The `portao-armas` viewmodel fixture survives transient network failures without hiding real ones: 5xx, connection resets and timeouts retry with exponential backoff (4 attempts), 404/other 4xx and byte/sha256 mismatches fail on the first response, downloads are capped at 6 concurrent, and the final error lists every attempt. `eval:vm-rede` (in `ci.yml`) drives a local flaky server with five mutants.
- Cloudflare production stops paying a Worker invocation per static file: `csb-prod` had `run_worker_first = true` (so the apex redirect also covered assets), which turned every JS, image, audio and viewmodel request into a billed invocation and crossed the free plan's 100k/day on the first day after the cutover. `run_worker_first` is back to the home page only, the legacy apex domain goes to a dedicated `csb-apex` Worker (`tools/cf/apex`, 308 to `www` for every path) that `tools/cf/virada.sh` routes, and the 63 authored viewmodels enter the build as static assets: the staging/production deploys download them from the private R2 bucket (`VM_R2_BUCKET`, `fetch-viewmodels.mjs`, size and SHA-256 checked, `VM_REQUIRED=1`). `verifica-deploy` D3 judges the body bytes instead of an ETag, `eval:cfborda` B4 now fails `run_worker_first = true`, and `cf-virada-check` covers the apex Worker.
- The production dependency audit (DEP1, `tools/eval/deps-check.mjs`) is green again after 12 new high advisories on 17/11 blocked `build` on every PR. Astro goes from `^7.1.1` (7.3.2) to `^7.4.12`, fixing its own advisories GHSA-mpr7-6m5w-76rw, GHSA-mh32-jxcr-mh9f and GHSA-r3h5-4585-7x3w; `@astrojs/vercel` moves to `devDependencies` like `@astrojs/cloudflare` (an adapter is build-time only), which drops `@vercel/nft`, `@rollup/pluginutils` and the vercel copy of `@astrojs/internal-helpers` from the production tree. The rest is the picomatch ReDoS GHSA-fc5q-39xc-vjpf, which has no patched release (4.0.7 is the latest): it is exempted nominally with its chain, because every pattern reaching picomatch is ours (config/build) and neither the Worker bundle nor the Vercel function contains picomatch. The `advisory-nova` mutant now targets an exempted package, so it proves DEP3 instead of failing on DEP1.
- Operação Flávio: bots deixam de renascer e passar por dentro da fachada norte do terminal. O módulo `terminal_fachada` era escalado pelo maior lado e virava uma torre render-only de 16 × 13 × 8,6 m sobre as portas `x ±17`; as ondas de respawn B, as variantes oeste/leste e seus slots de cobertura caíam dentro dela, e o bot aparecia afundado até a cintura no rodapé, colado numa parede sem abertura. Fachada e portal agora são pele da parede (0,34 m, o colisor é a parede), a vidraça que cruzava as portas laterais saiu e as colunas do pórtico de controle ficaram sólidas fora da viela interna. A régua de colisores ganha `respawn-points-floor-solid-exit` (todo ponto de respawn com pé no chão, corpo fora de sólido visual e rota de saída sem atravessar parede) e `decor-props-off-playable-floor`, com cinco mutantes.
- Bots voltam a mexer as pernas ao se deslocar (Operação Flávio e demais mapas): andando reto, a lateral ±0 cruzava a fronteira de setor do 8-way a cada quadro e `_setLocoPar` reiniciava o clipe de corrida, que ficava preso no quadro 0 com o esqueleto na pose de ligação; e o fallback sem par (LOD 2, sem strafe) reativava o clipe com o peso velho do par, até 0,03. Clipes que já tocam seguem fase e fade na troca de par e `_to` devolve peso 1. `eval:operacao-flavio-pernas` mede peso efetivo, fase e giro da coxa por metro no Game real do Flávio, com mutantes para as duas metades.
- O runner local aceita até 16 MiB de saída por passo antes de classificar a execução: o gate browser da Operação Flávio aprovado gerava mais de 1 MiB e o `spawnSync` padrão devolvia `ENOBUFS`, bloqueando todo push como infraestrutura quebrada.
- Cloudflare staging and production deploys stop failing at the private-audio prefetch (`✘ Unknown argument: bucket`, run 43999370211 on alpha.151): Wrangler 4 has no `--bucket` flag, the object is the positional `bucket/key`. `fetch-audio.sh` now calls `wrangler r2 object get "$bucket/$key"`, and `cf-audio-prefetch-check` fakes the real CLI contract (positional object path, unknown flags exit 64), so the old call fails the gate.
- O cenário 3D do menu adia o Towner de 707 kB da Praça dos Três Poderes: o carrinho continua obrigatório e visível ao iniciar a partida, mas deixa de competir com os assets essenciais antes do portão da splash, devolvendo margem real ao ORC1 sem afrouxar o teto.
- A queda do multiplayer contabiliza a sessão local antes de desmontar o jogo para reconexão, e o funil do convite de login respeita o consentimento no próprio emissor. As réguas de time acompanham os helpers de Javaporcos, a telemetria aceita o metadado completo de build e a inspeção pública ignora `llms.txt` somente quando ele não existe.
- As réguas de movimento remoto agora capturam a velocidade lateral depois das mutações, e o portão móvel do passe espera o convite de login fechar antes de medir os 15 níveis sem rolagem horizontal.
- O gate de acessórios injeta explicitamente o catálogo v9 ao executar `netgame.js` sem imports, e a matriz gerada do arsenal acompanha as linhas atuais de `game.js`; o `pre-push` volta a medir ambos em vez de parar com `V9_EMOTE_IDS` ausente ou documentação desatualizada.
- Os sweeps agendados dos bots agora paginam todos os PRs abertos via GraphQL, fazem essa leitura de inventário com o `github.token` somente leitura em vez do PAT de escrita, recalculam ancestralidade e contagem de commits no grafo Git em vez de confiar no JSON recebido, e tratam o exit `78` dos mutantes cegos como falha de infraestrutura, com regressões explícitas.
- CI/release: o `pre-push` não apaga uma trava substituída, e gates sem evidência editorial/material encerram como não medidos (78), nunca verde.
- Release tooling: Steam preparation accepts little-endian Mach-O headers, escapes native Windows paths in VDF, and checks out the exact source commit whose artifact was validated.
- CI: os consumidores de `ferro-balcao` e `boot-mutant-verdict` reconhecem o exit 78 da taxonomia atual como medição inválida, em vez de esperar o exit 3 antigo e derrubar todo `pr-fast`.
- O hook local de `pre-push` mantém o seletor `check:prepush`, `check:deploy` usa a suíte única do runner e o manifest declara o adapter Cloudflare/Wrangler exigidos pelos gates.
- `tools/rig-from-donor.mjs` now fits the elbow and wrist joints to the mesh instead of copying the `mst` skeleton verbatim. On the Creepypasta Season Mint meshes the arm ran ~10 cm above the donor joint line and the forearm bent forward, leaving the hand flesh far from `LeftHand`/`RightHand` (capitao-caveira: 23 cm); proximity weights then split the hand across Arm/ForeArm/Hand and the clips rotated it around a pivot outside the flesh, so both hands rendered as flat stretched shards (capitao-caveira: hand edges stretching 86× in walkfire, 36× in death). The fit moves only translations (donor rest rotations stay, so `retarget-glb` and the shared clips still apply) and recomputes the IBM of the moved subtree only; `AJUSTE_JUNTAS=0` reproduces the old output byte for byte. 12/37 of the batch failed before; after, the 34 meshes with hand flesh are ≤ 1.6×, and the 3 short-armed mascots (no flesh at the wrist) are reported as not measurable and still tear with the human skeleton. Roster GLBs in `public/` were not re-rigged. Guarded by `eval:rigmaos` (CPU skinning with the 11 shared clips over a synthetic mesh with the pilot's offsets; mutants `transplante-cru`, `ibm-velha`), in CI and `check:fast`.
- A régua RM4 deixa de manter exceções privadas: os sete GLBs legados acima de 2,5× ficam vinculados ao advisory `RIG_RM4_LEGACY_20261108`, registrado no ratchet comum `tools/eval/KNOWN-RED.json` com plano #1124 e tetos presos à melhor medição aceita. Qualquer melhora obriga a baixar o teto, chegar ao limite normal remove a exceção, e uma regressão posterior volta a reprovar; modelos sem aresta pesada são reportados como não mensuráveis, sem mascarar falhas mensuráveis nem contá-los como aprovados. Os binários públicos e seus manifestos de identidade permanecem intactos.
- O parser de justificativas do ratchet aceita `because` além de `porque`, mantendo o corpo dos PRs compatível com o gate English sem perder a exigência de motivo explícito.
- Deep-link into a match (`?sala=`, `?auto=`) no longer opens mute: `Sfx.ensure()` called `resume()` outside a user gesture, the promise rejected silently and the context stayed `suspended` until some later sound happened inside a gesture. `_resume()` handles the rejection and `unlockOnGesture()` (capturing `pointerdown`/`keydown`) resumes on the first gesture and unbinds itself; `main.js` arms it right after creating the Sfx. Pinned by `eval:audiounlock` (UNL1–4; mutants `sem-destrave`, `gesto-vazio`).
- The Werewolf's growls stay with the Werewolf: `_voicePool` drops the in-game takes of speechless characters (`SFX_ONLY_VOICE_IDS`) from the generic faction pool, so Caipora (no voice yet) and `sfx.voice('M')` stop inheriting howls once the private manifest structures `characterVoice.lobisomem.kill`. VOZ10 + mutant `lobo-no-pool` in `eval:mp-voz-personagem`.
- Gates that had fallen behind the game: `audio-voice-mix-check` MIX11 re-anchored on the MP per-character routing (the old chain only exists in single-player), MIX15 on the 5-track menu selection of 04/10, three surviving mutants re-anchored and MIX9d added (own take beats the pool in a faction without rollback); `netcode-check` fixture gained `protocolVersion: 8` (the whole gate died with `protocolo_incompativel`); `character-voice-contract-check` reports local-only `specs/`/`plans/` as NOTA instead of failing outside the owner's machine and VOICE5 reads the real installer (`fab-game-local.mjs`).
- `.githooks/pre-push` serializes itself per machine with the kernel-backed v2 lock while honoring a live legacy owner for migration. Its lock concurrency contract now injects isolated legacy/v2 paths, so an unrelated real push cannot hold the fixture for 40 minutes or make `eval:workflowguards` fail before the fake owner acquires its test lock.
- Cloudflare deploy credentials are scoped only to the private-audio prefetch, preview provisioning, candidate upload and verified promotion steps, never to dependency install, build or byte verification. The R2 prefetch maps the Actions token to Wrangler's native variable, verifies the ZIP, extracts it into the build tree and leaves the cache for the secret-free build. The trusted PR preview accepts configuration only from the protected `main` or `staging` base SHA; preview, staging and production then apply `workers_dev`/`preview_urls` through `wrangler triggers deploy` without changing code, so `versions upload` always returns an immutable candidate URL. PR preview publishes that URL only; staging and production also capture the unique version ID, verify build, audio and viewmodel response bytes at its URL, and only then promote that exact ID to 100% traffic. Retries never resolve an ambiguous repeated SHA tag. Secret-bearing deploy workflows no longer accept `workflow_dispatch`, so branch-controlled workflow YAML cannot receive the account token; releases and rollbacks enter through protected `main` or `staging` pushes. Production routes every GET/HEAD asset request through the Worker first, so the apex 308 applies to static pages too; matching assets use `ASSETS`, 404 falls back to Astro, and write methods go directly to Astro before apex/redirect/static handling. A cached viewmodel honors matching `If-None-Match` with bodyless 304 instead of returning the cached 200 body. The executable edge contract bundles the real Worker entrypoint with fake Astro, ASSETS, R2 and cache bindings, killing removals of the apex redirect, ASSETS fallback, write-method guard or cached ETag handling.
- Cloudflare staging and production cancel an older in-flight run when a protected-branch push arrives, then re-read that branch head immediately before promotion and reject a candidate whose build SHA is no longer current. The cancellation closes the interval between the head check and Cloudflare promotion, so queued runs cannot roll traffic back. `eval:cfborda` now runs every edge mutant through one runner that accepts only exit 1; crashes and invalid invocations fail the gate instead of counting as killed mutants.
- Production crash recovery: the match result no longer treats every objective as Javaporcos territory (Operação Flávio has no `regras.times`); map downloads retry once after transient module-network failures and failed map promises can be attempted again; optional Javaporcos audio retries its fetch without escalating the fallback to `console.error`; menu scenery failures release the splash instead of aborting boot; and `main.js`/`site-links.js` no longer require top-level `await`, restoring module parsing on Safari 14-era WebViews.
- Browsers and embedded WebViews that disallow WebAssembly now keep the Meshopt decoder rejection inside the existing compressed-model fallback instead of emitting an actionable global `WebAssembly.instantiate()` rejection.
- Slow menu scenery no longer turns the 20-second splash failsafe into `boot-watchdog`: the accepted entry gesture releases module sequencing while the optional 3D arena continues loading, and the watchdog recognizes that handoff without masking a genuinely unresponsive boot.
- Revisão atual do release #1251: o artefato do PR é extraído em `dist`, isolado do checkout confiável usado por Wrangler e pelo comentário sticky; o smoke Cloudflare por `workflow_dispatch` não consulta mais sticky de PR e falha imediatamente se `BASE_URL` estiver vazio. WFS cobre os três caminhos com mutantes; E05 ganhou DOM completo e timeout, confirmando que o retry de `guest_invalid` termina sem alterar o login.
- Pre-push no longer falls back to the full `check:deploy` when a change touches the two edge entry points: `middleware.js` (Vercel proxy root) and `src/middleware.ts` (Workers) now select `core + network` in `selecao-pre-push.mjs` (the landing PR #1291 burned a full local run because of this). Covered by a new case in `eval-suites.test.mjs`.
- Online drops with network ID 0 work end to end (finding by estraga-codigo on #1291, minor). Server event IDs are uint32 and 0 is valid, but three checks used truthiness: `pedirPick` on a network drop with `_nid === 0` fell through to the spawn-rack path (`pickupWeapon`) and the server got the wrong request; `limparDropsDeRede` never removed it on round reset; and `_pickPendente = 0` doubled as the "nothing pending" sentinel, so an input carrying `pick: 0` was omitted from `sendInput`. The sentinel is now `null` (set in the constructor), every check is `!= null`, and `net-event-id-check` grows the drop lifecycle clause (drop 0/1/0xffffffff spawns, `gone` removes it, round reset removes it, `pick: 0` reaches `sendInput` and is consumed) plus the rack counter-case; the truthiness mutant dies. `eval:netcode` fails on virgin staging with `protocolo_incompativel` (protocol v8 bump in flight by another lane) and is not affected by this change.
- Revisão do release #1251: `origemCompartilhamento` só usa `corosol.to` no apex ou em subdomínios com fronteira (`*.corosolto.com.br`), sem desviar hosts como `evilcorosolto.com.br`; o middleware Astro devolve `next()` na Vercel, cujo proxy já conta a requisição, e só agenda `/api/server-traffic` no Workers. Regressões comportamentais cobrem apex/subdomínio/host estranho e os dois adaptadores; `eval:shareorigin` ganha o mutante sem fronteira e os builds Vercel/Cloudflare passam. UIR20 deixa de prender a forma `new Set` de `geo.ts` e chama `langFromCountry` para verificar `US/GB → en` e `PT/BR/ausente → pt`.
- Social login no longer gets stuck on `guest_invalid` when the browser holds a stale guest proof. Google, other OAuth providers and email now retry automatically without the invalid proof, preserving local history and never accepting it as valid; subsequent clicks do not resend it, and each provider gets one retry and navigation. Covered by LP15/E05 and both recovery mutants.
- Social login no longer gets stuck on `guest_invalid` when the browser holds a stale guest proof. Google, other OAuth providers and email now retry automatically without the invalid proof, preserving local history and never accepting it as valid; subsequent clicks do not resend it, and each provider gets one retry and navigation. Covered by LP15/E05 and both recovery mutants.
- Multiplayer character voices belong to the character again (owner, 09/11: Saci and other absent characters shouting in a Lampião room). `Sfx.characterVoice` now resolves take of the event → another in-game take of the SAME character (kill/radio/round) → faction pool only for characters without structured in-game voice; the legacy string form (select-only) keeps the pool. The live pack stored every Mítico as that string with all 56 kill takes mixed in `voice.M`, so any Mítico kill picked any Mítico: `tools/audio/miticos-character-voice-apply.mjs` + `miticos-voice-map.json` (pool M identified offline by transcription + voice pitch band) restructure the 9 Míticos as `{select, kill}` with captions, zero new bytes, pool untouched — the owner applies it to the private manifest. Pinned by `eval:mp-voz-personagem` (VOZ1–6, mutant `pool-da-faccao`).
- Bot radio callouts reach the multiplayer: the dedicated node died in `_botCall` at the DOM check, so the snapshot `voice` channel (room.js/netcodec v5+) was never filled and the online team was mute while single-player had "Contato!". The node now marks `_voiceSnap='radio'` with the same 5 s global cooldown and each client applies the single-player rule in `NetGame.voice` (≤55 m from you, enemies speak less, line in the radio log). Headless room A/B over 90 s: 10 radio events vs 0 on main. Pinned by VOZ7–9 (mutant `rede-muda`). Needs a backend image with this client ref to reach production.
- The match loading wall shows the character you picked when the lot has its art (the 9 Míticos: `LOADING_WALL_BY_CHAR`), instead of the random rotation that showed Maria Bonita for a `?personagem=lampiao` start; map art (javaporcos) still wins, other characters keep rotating. `javaporcos-wallpaper-check` anchor updated.
- The v3 multiplayer lobby keeps **CRIAR SALA PRIVADA**, quick play and private-room options visible when `/api/geo-lang` resolves after `tp/servidores.js` mounts. The legacy hub bootstrap no longer moves those controls back into hidden markup; SV20 forces this module order and clicks the visible private-room action.
- UI eval fixtures now pass the real Javaporcos map predicate into the rounds callback, exclude the recording action from the account-button count and drop the stale funnel forwarding assertion. The rounds, hub identity and login-prompt checks pass again without changing game behavior.
- Offline matches no longer stutter as the bot count grows past 4 (owner report, 08/11). Measured in Chrome with GPU and 4× CPU throttling, Operação Flávio with 12 bots went from p50 333 / p95 533 ms per frame to 33 / 50 ms, and 8 bots from p95 317 to 33 ms. Causes, from CPU and allocation profiles: on Flávio every defender re-raycast the VIP's line of sight against every attacker each frame, through all 321k occluder triangles (66% of CPU); `_collide` scanned every collider (1403 on Amazônia) dozens of times per bot per frame and produced 102 MB/s of garbage; three.js rebuilt program keys 60-130 times per frame (shared shadow depth material flipping skinning per character, two-pass transparent halos and contact shadows, post passes that hid the lights); every gunshot and footstep allocated a new noise `AudioBuffer`. Fixes: exact per-step memo of the VIP LOS, first-hit LOS exit, an XZ collider grid, the static raycast index on every plain occluder, a shared skinned depth material, single-pass ground planes, lights on every pass layer and pooled noise buffers. Program lookups per frame dropped to 2-16, and 12-bot allocation fell from 127 to 20 MB/s on Amazônia. The simulation is unchanged: the match hash is identical with and without each fix on five maps, and the halo/contact-shadow frame is bit-identical. Pinned by `eval:bots-perf` (node: LOS per bot, colliders visited, triangles per ray, same hash; 3 mutants) and `eval:bots-perf:browser` (Chrome, Flávio 12 bots, CPU 4×: p95 ≤ 100 ms and ≤ 40 program lookups per frame; mutants `ia-antiga` and `render-antigo`).
- Operação Flávio: weapons dropped by dead enemies or allies can be picked up again (E / mobile PEGAR). The escort (VIP + role guards/roamers) no longer collects drops by walking over them — its tight formation took 80–94% of death drops within 1 s, before the player could reach them, and swapped the guards' role weapons. Attackers keep the generic walk-over pickup of every map; the dedicated node runs the same `_updatePickups`, so online stays server-authoritative. Guarded by `eval:operacao-flavio-pickup` (4 mutants), wired into `eval:operacao-flavio`.
- Multiplayer map transitions now build the mantle collider index before sampling walkable cells instead of testing every collider per cell. In local start probes, `_mantleAlcance` fell from 308→28 ms at Praça dos Três Poderes, 195→14 ms at Escadão and 397→22 ms at Quebrada; movement, spawn and mantle suites remain the behavioral gate.
- The legacy multiplayer lobby now labels the one-click invite-room action **CRIAR SALA PRIVADA** instead of the ambiguous JOGAR COM AMIGOS. The v3 label and the create/connect behavior stay unchanged, so logged-in players can find the same action in either UI.
- The release train no longer waits up to 25 min for pr-fast to re-run on the main push of a lote merge (and no longer stays in the station when that run is slow): `embarque` accepts the head at once when it is a 2-parent merge whose tree equals parent 2 and `ci.yml` already finished `success` on parent 2 (the lote PR run); any other case falls back to waiting for the push run. `bump-tag-release` applies the same `verde_por_lote` check before `pr_fast_verde` when main moves, so only green SHAs are published (RLS17). Pinned by RLS18 in `eval:release` (real `verde` step with fake `gh`/`sleep`, 11 scenarios; mutants `lote-sem-arvore`, `lote-sem-ci`, `lote-desligado`).
- The X conversion pixel (live in production from a branch deploy) joins the release line with its base code fixed: `insertBefore(s,a)` passed the `twq` function instead of the `<script>` element and threw on every boot (ops-diag #1231). Guarded by `eval:xpixel`, which runs the real snippet from both pages, with the `insere-funcao` mutant (CI and `check:fast`).
- prod-watch no longer fails every scheduled run when `CF_API_TOKEN` can't see the `corosolto.com.br` zone: the Cloudflare purge is best-effort (`continue-on-error` plus guarded parse), emits a `::warning` pointing at the token scopes (Zone:Read + Cache Purge) or the new `CF_ZONE_NAME` repository variable, also warns on `success:false` purges, and the edge-coherence probe still runs — no more false `prod-crash` incidents. Pinned by `eval:wfpurge` (fake-`curl` runs of the real step, 3 mutants), wired into pr-fast.
- No code requests a missing `/img/chars-hero/<id>.webp` anymore (ops-diag #1231, `julia-zanatta` 404 at boot): `public/js/data/retratos.js` is the single source of which ids have hero (45) and model-cutout (54) art, and `retratoFontes`/`heroUrl` feed the lobby preview, HUD, loading VS, modes, profile, invite card and bot ranking avatars. The 18 hero-less characters fall back to the cutout/bust that exists. Pinned by `eval:retratohero` (sets == disk both ways, real `portraitUrl`/fallback for all 63 ids, no hand-built hero URL; 3 mutants).
- Dedicated online escort simulation, round lifecycle, match-end statistics, online objective reset and horde round-end audio.
- A dedicated online spectator is now distinct from the authoritative escort server (`net.espectador`): spectators apply objective snapshots and keep presentation, but never decide the winner, schedule respawn waves or run the VIP controller; authoritative guard armor remains scoped to VIP/escort roles instead of every dedicated entity.
- Prop rotation, aircraft collision, boarding navigation, low-profile solid-cover shadows and recovery firing/movement regressions.
- Flávio now hides for real: threatened or unescorted, the VIP seeks exported map cover slots (`escortCoverPoints` — sticky choice with margin + minimum dwell, never closer to the threat, immediate switch only for a glued threat or a much safer slot), crouches behind the solid object and only resumes when the escort recovers; engaged guards snap to conflict-zone `guard` cover without sharing points, roamers keep pressuring their lane and converge on contact. Line of sight remains the only acquisition path — no attacker wall-hack, no VIP invisibility.
- Shelter threat focus is now LOS-gated end to end: a hidden attacker behind a wall never moves the VIP's cover, heading or resume decisions — after losing sight, only a short memory of the last SEEN position (snapshot) applies. No authoritative-information leaks from the escort mode.
- Formation and cover routing follow the same rule: threats the VIP cannot see never engage the formation, pull roamers off their lane or reserve guard cover — attackers remain visible only through genuine line of sight, with a short seen-recently memory so marching sightline gaps don't re-trigger engagements.
- Escort timeout now derives the round winner from the objective when one exists (`objective.state.winner`) and keeps attackers as the fallback; a fixed-E mutation is caught by the duration ruler.
- Hangar lane stripes now sit at y=0.13, above the 0.10 m hangar slab, preventing z-fighting/hidden markings; the collider ruler catches a `faixa-afunda` mutation.
- The real Chromium escort scenario now runs in `check:deploy` through a self-hosted local server; the VIP is exempt from generic bot depenetration so converging guards cannot shove Flávio out of real cover.
- Local dev now proxies `/private-assets/` viewmodel products in DEV only, so localhost loads the real authored weapons and hands instead of the legacy fallback; the escort browser gate fails on any private-viewmodel 404.
- Right-click on an unlocked game canvas now requests pointer lock and engages ADS as soon as the lock succeeds; releasing the button before lock cancels the pending aim, covered by `sem-ads-lock` and `cancela-mouseup` mutants.
- Attacker respawns are fixed at the four E apron bases near the aircraft (`-33,54`, `-28,56`, `33,54`, `30,56`) with yaw 0 facing the convoy — no mobile forward spawns — while escort roamers follow the west/east service lanes through the hangar and then keep lateral offset on the central checkpoint.
- Escort formation stays smooth with the fixed E base and denser apron: stable guards reroute every 0.37 s, pocketed guards keep the 0.28 s escape cadence and the direct-escape hold rises to 0.75 s; all four flicker scenarios and mutants stay green.
- The boarding apron gains render-only ground operation: ten safety cones, four wheel chocks, tire marks, oil stains and asphalt patches, service valves/cables, two baggage carts with 14 bags, a translucent perimeter fence, distant north hangars, a windsock and an off-play-area fuel truck — all collision-free. The factory M92 framing is retuned to 1.01× AK with centered ADS and passes all image rulers.
- The unpainted PT-38 serves the factory X18 chassis again (`fab#pistol`, owner decision 06/11): the public golden pilot showed the back of the slide with blob hands. The golden (`gold#pistol`) now appears only with the gold paint or `?vmgolden=pistol`. Local DEV already proxies `/private-assets/`, so localhost no longer falls back to the legacy pistol. The X18 measures 0.99× with a green magazine in 3:2 and 16:9. Guarded by `pistol-golden-no-lancamento` (VL8) and `golden-no-lancamento` (golden-skin-selection), and the hand-rig debt moved to the paint route.
- The first switch to the secondary no longer flashes the legacy viewmodel before the authored one: the game now builds the primary and secondary authored packages hidden in the background (`prime`, `?vmprime=0` disables it). The real-browser ruler `eval:vm-troca-sem-legado` saw 4 legacy frames on the first switch without `prime` and 0 with it; it runs in `check:deploy`, with the `sem-prime` mutant.
- The boot budget proxy now isolates the externally injected X/Twitter ad snippet from public HTML before measurement and reports `thirdPartyScriptsStripped`; any game script or page error still fails the gate, and a dedicated no-removal mutant catches regression. Production HTML itself still needs the malformed third-party snippet repaired or removed by the owner.
- CI: the former `reguas-e-site` serial queue is split into parallel `reguas-e-site` and `mapas-e-site` jobs after measured cancellations at 30m16s (run `42009772988`) and 35m18s (run `42016661426`), both without a red verdict. Every step moved intact; the build job now requires both. The online escort suite is single-sourced through `eval:operacao-flavio`, with a `suite-duplicada` mutant guarding the gate list.
- The golden PT-38 used by the paint route is no longer giant: the pilot camera (34°) rendered it at 1.99× the approved pistol. `VM_WEAPON.pistol.goldFrame` reframes only the `gold#` route (60°, pilot units) to 1.05×. The image scoreboard hashes the pistol again (the previous exclusion kept a stale 0.99× green), guarded by a `quadro-pistola` mutant, and the magazine ruler knows the pilot's `L_*/R_*` hand rig.
- The escort HUD no longer reveals tactics to either team: it shows only checkpoint progress and the timer (no escort count, contested or cover state), with a `hud-anuncia-escolta` mutant. The server-recovery suite now requires its green base before mutants; the client-respawn clause was red since the spectator split and is aligned with the server-owned respawn.
- Picking Zero Um (`senador`) on side B offline now makes the player the VIP: there is no duplicate senador bot, escort state follows the player, a player VIP death ends the round for E without respawn, and boarding works without auto-movement. Online rosters stay server-owned. Covered by `operacao-flavio-vip-jogador-check` with 13 mutants.
- Flávio's team now rushes instead of waiting. Each round picks one of three deterministic VIP routes (middle/west/east, from `roundNum`, no wire change). The VIP keeps moving under visible threat with two or more guards and boards while escorted even if contested. Guards intercept up to 2 m ahead, and flankers act as decoys on three or more lanes, starting opposite the VIP. A guard formation hold no longer crashes `_updateBot` after the VIP dies.
- Map props now render at real scale next to 1.72 m characters, with colliders equal to the render: service car, baggage tractor, ground power unit, scanner, maintenance station, containers, tool cart, light tower, check-in counters, planters and Jersey barrier walls (the boarding stairs are real scale too, but walkable instead of solid). Standing VIP concealment comes from genuinely tall props, with the cover balance kept at 10×8. Guarded by `carro-gigante`, `carro-eixo-trocado`, `balcao-gigante`, `jardineira-render-baixo` and `kit-barreira-no-patio`.
- Flávio can board again. The boarding stairs moved to the aircraft's east side at the cinematic door (`z 52`): the real GLB platform (native `-z`) touches the door and the steps descend outward. The aircraft GLB is mirrored in x so its painted door faces the stairs, and all three routes reach the foot, `(6.2, 52)`. Before, the stairs sat on the west side with the platform facing away, and the final checkpoint was on the other side of the fuselage. Guarded by `escada-invertida`, `escada-longe-da-porta` and `aviao-sem-espelho`.
- Flávio's stairs are walkable ("a escada está bloqueada"). The stairs lost their solid box: `groundHeightAt` follows the treads measured from the GLB, up to a platform at the door sill (1.57 m; stairs height 2.22 m), and every step stays below the 0.55 m `STEP_H`. All routes end at the foot, `(6.2, 52)`, then the platform, `(2.3, 52)`. The nav graph climbs through three axis nodes, the stairs footprint blocks side shortcuts, attackers can climb too, and flankers hold their vanguard at the foot. Guarded by `escada-solida`, `escada-plana`, `escada-degrau-alto`, `escada-sem-nav` and `vanguarda-sobe-escada`.
- Boarding is automatic ("tinha que ser automático"): B wins on the frame Flávio enters the stairs zone (`escortBoardingZone`, a 1 m capsule along foot → platform), with or without escort and even when contested, for the bot VIP and the player VIP, offline and on the authoritative server. The 3 s `BOARDING_TIME` hold, the 0.45 m platform radius and `boardedFor` are gone; a guard crouched on the platform no longer blocks the win, and guard/flanker destinations never land on the stairs footprint (attackers may still climb). Guarded by `embarque-so-no-topo`, `guarda-na-escada`, `embarque-jogador-nunca`, `embarque-jogador-so-no-topo`, `embarque-jogador-so-livre`, `embarque-exige-escolta` and `embarque-exige-limpo`.
- Players can walk all the way around the aircraft ("a parte em volta de trás da aeronave não é acessível"). The north bound moved from `z 57` to `z 64` (tail end); the plane colliders follow the GLB mesh at body height instead of the old 3.4 × 12 m fuselage and 16 × 3.2 m wing boxes (invisible walls past the wingtips); the service car moved to `(-8.6, 54.5)` to clear the west wingtip; the barrier-kit scenery moved to `z 70`; and a 12-point `aircraftRing` joins the nav graph. The west route now passes south of the ULD stack `(-1, 44.6)`, because the real nose sits flush against it. Guarded by `aircraft-ring-walkable-and-faithful-colliders` with `asa-larga`, `fuselagem-larga`, `limite-norte-antigo`, `carro-na-asa` and `anel-fora-do-grafo`.
- A render-only "EMBARQUE DO FLÁVIO ▼" billboard now marks the door for both teams. It is anchored at the arrow tip just above the door, has no collider/occluder/raycast, and hides during the boarding cinematic. Guarded by `placa-sem-seta`, `placa-oclusora`, the browser gate's arrow-pixel probe and the `placa-boiando` timeline scenario. The amber checkpoint floor rings that read as unexplained circles in the boarding lounge are gone (`anel-no-lounge` mutant); the blue ring under allies is the pre-existing global team halo (`_makeTeamMark`, `?teammark=0`).
- A B boarding win now reads "FLÁVIO FUGIU PROS EUA" in the round result and in the cinematic HUD (offline and online), guarded by the `titulo-antigo` and `hud-antigo` mutants.

## Não lançado — 2026-10-19

### Adicionado
- Added an offline Studio asset-pack verifier and immutable local installer with schema, safe-path, byte-size, SHA-256 and executable-content checks, real failure fixtures, and an explicit future runtime promotion contract. No Studio pack is enabled in the runtime.
- Dá para dançar no meio da partida: a tecla T abre uma roda com os oito passos, a câmera se afasta para você se ver dançando e qualquer passo cai no instante em que você anda, atira ou morre.
- O modo Vira-Casaca entra na seleção local: cada abate converte o adversário para o seu lado e a partida termina quando um time domina o elenco inteiro.
- O personagem agora dança no lobby: oito passos brasileiros — passinho, samba no pé, ginga, frevo, dois pra lá, quadradinho, sarrada no ar e um salve — direto na tela de escolha, sem baixar nada a mais para quem não pedir.
- Quem joga pelo aplicativo passa a ver aviso de manutenção e, quando houver, o caminho alternativo para continuar jogando, sem precisar esperar uma atualização na loja.
- O jogo agora sabe se testar sozinho no celular: uma partida curta automática mede desempenho, travadas e erros no próprio aparelho, para o problema aparecer antes do jogador reclamar.
- O mapa ao vivo mostra cidades, partidas e rounds por agregado geográfico, sem publicar nick, jogador, IP ou posição individual.
- Visitantes que concluem uma partida multiplayer podem vincular a recompensa TRETA$ ao entrar na conta. O pagamento usa o resultado confirmado pelo nó e aceita o vínculo uma vez.
- Mudanças de nível exibem uma chamada visual com som. O ranking ganhou filtro por Time E e Time B.

### Alterado
- O ranking público usa somente partidas verificadas e aceita exclusões auditadas. A atividade pública respeita a configuração do perfil, e a lista de amigos separa quem está online agora.
- O multiplayer envia os abates da rodada por time no protocolo v6. O placar usa a foto social do jogador e mantém o retrato certo quando uma célula é reutilizada.
- Atualização do jogo não baixa de novo o que não mudou. Cada modelo, animação e som agora é identificado pelo próprio conteúdo, então só o que foi realmente alterado desce outra vez — no celular e no aplicativo isso corta centenas de MB por atualização, e quem já jogou entra direto.
- As telas de carregamento agora mostram o elenco inteiro: os 19 personagens entram em tela cheia, cada um com a sua arte e a marca CORO SOLTO no canto, no lugar do lote antigo de seis.

### Corrigido
- A Piscina deixa de repetir grafites ou pintá-los sobre a faixa azul; armários não engolem a câmera, e armas estáticas deixam os mapas com a loja ligada. Esquerdomacho segura pistola e faca sem disputar duas poses, recebe colete proporcional, e a AK volta ao tamanho certo em primeira pessoa. O menu de compra ocupa a tela, B fica exclusivo da loja, N troca a câmera, o saldo vai para a direita, a janela de compra fica mais longa e vírgula/ponto compram munição extra.
- O modo Treta Pop deixa de importar diretamente o catálogo de mapas para detectar Javaporcos; a informação vem da API do menu, evitando erro fatal quando o navegador mistura módulos de releases diferentes.
- O wallpaper de espera dos Javaporcos agora leva revisão na URL; evita que a CDN mantenha o 404 antigo do asset recém-publicado.
- A matriz gerada do arsenal acompanha as linhas atuais de `game.js`, mantendo o gate de consistência do CI verde.
- O gate de processos CPU do Treta Pop ganha teto de 30 minutos; o runner cancelava antes de executar `tp-glove-origin` em máquina fria.
- A arma equipada volta a aparecer no celular. Se o modelo animado ainda estiver carregando ou falhar, uma arma alternativa continua visível também no desktop.
- Canarinho e suas três skins deixam de carregar uma cauda maior que quase metade do corpo. A pistola fica à frente do tronco, com cotovelo dobrado e montagem recalculada depois da pose de uma mão.
- A contagem diária de visitantes cobre todas as páginas públicas. Antes, só a entrada do jogo emitia a visita e deixava de fora quem chegava por conteúdo, perfil ou documento legal.
- Perfis públicos continuam visíveis quando o bootstrap da conta falha ou a sessão expira. Links do ranking usam o handle público, o histórico do navegador restaura a lista, e perfis sem totais aparecem com zero.
- O contador online voltou ao topo em desktop e celular. O rodapé móvel usa ícones quadrados com nome acessível, e a tela de privacidade preserva a foto com checkbox de 20 px.
- A câmera em terceira pessoa considera filhos de modelos importados e segura o último bloqueio por 80 ms. Armas autoradas não reativam malhas antigas, e o HUD volta a mostrar a arte da arma equipada.
- Celulares entram no perfil gráfico leve desde a abertura, limitam texturas e evitam carregar música, personagem 3D e cenário escondidos antes do primeiro toque.
- Levar tiro move o corpo do alvo, e quem atira agachado deixa de ficar estátua: o recuo aparece sem sair da pose.
- Quem está no ar fica em pose de salto em vez de correr em queda livre, e amortece ao tocar o chão.
- Girar no lugar deixa o quadril para trás e os pés alcançam depois, em vez de o corpo inteiro teleportar junto com a mira.
- Personagens distantes animam com menos frequência, devolvendo quadros ao celular sem mudar o que se vê de perto.
- Jogadores remotos usam o mesmo sinal lateral do corpo 3P: andar à direita toca `strafe_right` também durante giros, sem inverter a inclinação nem o fallback sem pack.
- Recuar correndo com pistola usa o clipe autorado de uma mão, em vez de voltar à caminhada genérica.
- A validação da pose parada respeita a banda absoluta de contato com o chão, sem reprovar uma pose válida por diferença contra uma medição antiga.
- Recarregar ficou visível de fora: em terceira pessoa, a mão livre vai ao carregador e o corpo mergulha durante a recarga, do jogador e dos bots — dá saber quando o adversário está vulnerável.
- A recarga de jogadores remotos termina no prazo autoritativo mesmo quando chegam snapshots atrasados, sem ganhar tempo extra a cada pacote.
- Produtores de snapshots sem versão explícita usam o protocolo atual e preservam agachamento, recarga e emotes.
- Piscina da Treta volta a carregar sua ambiência.
- O placar reaproveita cada retrato em vez de baixar o mesmo avatar seis vezes.
- O guia inicial mostra movimento, tiro e recarga por 15 segundos; a ajuda completa continua no ALT.
- Os spawns do Escadão e do Ferro Velho deixam a primeira rota livre; a fauna do Ferro Velho nasce fora dos colisores.
- Andar de lado entorta o corpo na direção do movimento, em vez de deslizar de frente parado.
- Durante a partida, o perfil móvel começa com resolução de 60%, limita a cadência a 60 FPS no jogo e 30 FPS nos menus, reduz partículas, cápsulas e marcas conforme o aparelho sofre e recupera o último degrau sustentável na sessão seguinte.
- No celular, a barra de armas mostra a arma de verdade em vez de um desenho genérico, e a imagem muda junto com o que está na mão.
- No celular, virar ficou três vezes mais rápido: meia-volta cabe em uma passada de polegar, dá para mirar arrastando o próprio botão de atirar sem soltar o tiro, e Configurações ganhou um controle só para a sensibilidade do toque.

## Não lançado - 2026-10-18

### Adicionado
- Cada rota do hub abre pelo HTML inicial, sem splash, enquanto o cenário 3D carrega em segundo plano. Os cards Open Graph usam o título e o caminho da página em imagens 1200×630.
- Convites agora confirmam a chegada pelo link, mostram vínculos, recompensas e pendências na loja e na Comunidade, e atualizam o estado depois da primeira partida válida.

### Alterado
- Clãs, páginas estáticas, perfil, configurações, privacidade, ranking e loja usam o mesmo vocabulário visual Treta Pop. O catálogo público reflete 63 personagens, 12 mapas jogáveis e 26 armas.
- Partidas usam somente Time E e Time B. Os antigos agrupamentos continuam como categorias editoriais do elenco.
- A loja coloca as formas de ganhar TRETA$ antes do catálogo, prioriza visuais equipados, adquiridos e compatíveis com o saldo, e mostra quanto falta para cada compra.

### Corrigido
- JOGAR aceita visitante sem nick e oferece login ou cadastro depois da primeira partida. O botão ganhou chamada animada, a carteira usa a moeda do Saci, o personagem perdeu a base escura e o logo volta à tela inicial.
- O botão de convite pede login antes de prometer uma cópia quando a pessoa ainda não tem conta.

## Não lançado — 2026-10-17

### Adicionado
- A fábrica de wearables registra o boné procedural versionado e perfis candidatos por hash para Capitão, Esquerdomacho e Barbudo. A mesma régua importa os marcos e ajustes medidos dos óculos 33–36 para Capitão e Esquerdomacho, gera folhas frente/¾/perfil por pose e bloqueia qualquer par sem certificação humana; os itens 37/38 e a loja de acessórios continuam fechados.
- A loja TRETA$ ganha vinte skins de arma para AK e pistola: oito políticas, quatro com expressões brasileiras sobre o corpo original, duas Camo Selva, duas Tropicalente, ouro por T$ 900 e prata por T$ 500. O armário equipa uma skin por arma; as mãos continuam visíveis segurando o modelo, e a tecla `I` mostra sua lateral completa durante a partida.
- A loja TRETA$ ganha doze luvas de primeira pessoa por T$ 350, incluindo Emo Xadrez, Arquibancada, Bandeira do Brasil, Bandeira dos EUA e MAGA. Cada produto tem molde 3D isolado na loja e equipa a luva em todas as armas.
- Dez packs coordenados — Caveira Urbana, Brasil Neon, Liberdade 1776, MAGA 47, Emo Xadrez, Barbudo 13, Capitão 22, Selva Camo, Dourado e Prateado — reúnem AK, pistola, luvas e faca por T$ 2.000 cada. O MAGA amplia novamente “MAGA” no cano e “47” no punho.
- Cada skin de AK e pistola passa a ter seu próprio vídeo isolado em movimento. O detalhe de pack alterna clipes identificados de AK e pistola; nenhum desses vídeos inclui arma, mãos, braços ou HUD de outra skin.

### Alterado
- As oito skins políticas deixam de usar uma placa sobreposta: o símbolo agora é uma pintura metálica ajustada à lateral real da malha, e as frases seguem à esquerda ou centralizadas no cano/ferrolho. Os textos Brasil 22 e Estrela Vermelha ficam maiores sobre áreas azul e branca; os símbolos Trabalho 13, Estrela Verde e Brasil 22 ganham escala e posição legíveis.
- Nas pistolas políticas, as frases sobem para o ferrolho/cano e ganham escala sem sair da arma. A Tropicalente usa somente um coqueiro maior sobre o ferrolho cinza; a Trabalho 13 troca foice e martelo por uma estrela amarela.
- O Gauntlet visual diferencia Tamo Junto de É Nóis sem depender do texto, normaliza a escala do Camo Selva e a paleta do Emo Xadrez entre AK e pistola, e troca o brilho plástico de ouro e prata por acabamento metálico escovado controlado.
- As dezoito variações de AK e pistola com frases usam letras cerca de 20% maiores e margens menores, mantendo a pintura dentro do cano e do ferrolho.
- Nicks de exibição aceitam de 2 a 32 caracteres no cadastro, comunidade, chat, partida, perfil, badge e cartões compartilhados. Killfeed e painel de morte tratam o nome como texto.
- A contagem agregada de abertura, carga, entrada, partida e sessão envia somente evento, versão e faixas. O fluxo não usa identificador, cookie ou storage e fica desligado em automação e depuração.

### Corrigido
- O ranking completo volta a rolar até as últimas posições.
- Convidados antigos conseguem recuperar o login sem perder o progresso local.

## Não lançado — 2026-10-12

### Alterado
- Os 19 wallpapers de Políticos e Míticos recebem o acabamento ilustrado das artes antigas, com pele, pelagem, tecidos e luz mais detalhados. Identidade, figurino e armas permanecem reconhecíveis; o enquadramento conserva o personagem inteiro em 3:2 e 16:9.

## Não lançado — 2026-10-11

### Adicionado
- Políticos e Míticos ganham 19 wallpapers na rotação dos menus. As artes mantêm 3:2; os seis loadings usam 16:9 exato, e o palhaço vermelho recebe uma composição mais larga para preencher a tela 5K sem faixas laterais.
- Políticos e Míticos ganham 19 sprites animados no cabeçalho, com transparência, proporção quadrada e versão estática para movimento reduzido. Os fundos dos menus e os sprites alternam a cada 20 segundos enquanto a tela está visível.

### Corrigido
- Acabamento dos mapas: materiais minerais menos brilhantes, paletas mais coerentes e terreno das Obras com escala de textura uniforme. As texturas compartilhadas recebem manchas amplas sem alterar a resolução ou o sorteio dos mapas. Três pixações pretas descartam o quadriculado claro no shader, preservando os arquivos originais. Comparação visual local e regressões ainda em validação.
- A documentação deixou de apontar para o guia interno BotBrain removido e usa o domínio com `www` para abrir o jogo. A imagem de fallback do personagem recebe `src` somente quando há uma URL válida; o CI verifica links e URLs vazias no HTML publicado.
- **Multiplayer:** removida a caixa fixa de diagnóstico com FPS, snapshots, jitter, banda e ping. A coleta continua alimentando a telemetria de qualidade por sessão.
- **#696 — `assert:assets` reprovava com o pacote público mesmo depois do fetch.** O `audio-pack-v8` (445 entradas, medido em 04/10/2026 no diretório central do zip) não tem pasta `ambiente/` nem a chave `mapSoundscapes`, e o conserto — `prepare-public-preview.mjs` — era chamado SÓ pelo workflow de preview. `scripts/fetch-audio.sh` agora termina a preparação em todo caminho público (`ensure-map-soundscapes.mjs`, que instala `mapSoundscapes` nos 18 mapas com o hum que o jogo sintetiza; o pack privado não passa por ele, porque ambiência real que falta tem de reprovar o build). `eval:audioruntimeassets` passa a provar os TRÊS estados do contrato — cru = vermelho, preparado = verde, parcial = vermelho — chamando o `assert:assets` real.
- **#741 — a `graffiti-editorial-check` media layouts que ninguém vê.** O `TypeError` de `fy_corrego` (id que virou `corrego`) era a ponta visível: as cláusulas `religioso-vulgar`, `putin` e `rostos-carecas` comparavam com `fy_corrego` e passavam verdes sem medir nada — os três mutantes eram cegos. `NOVOS` passou a listar os ids que o jogo pede no `grafitar({id})` (`escadao`, `campomorro`), e a exigência de tabela nominal em Lajes saiu: o layout assado tem 4 tags e nenhum decal vetado. Sobraram 4 vermelhos, todos de conteúdo — ver a issue.

### Adicionado
- O topo da home agora permite desligar e religar a música do menu; a escolha fica salva no navegador. A rotação da intro usa apenas `m11`, `m14`, `m16`, `m17` e `m22`, retirando as três faixas com voz da seleção anterior.
- Contador central de SEQUÊNCIA mostra os abates da vida atual confirmados pelo jogo/servidor, com identidade visual do CSBrasil; morte, round e reconexão o zeram sem apagar o total da partida. Régua `eval:killstreak` cobre SP e MP com seis mutantes.
- Contador de ABATES do jogador no HUD, na coluna de estado dele: algarismo grande com rótulo miúdo, conta a PARTIDA (não o abate do time nem o da rodada) e não zera na virada de round — antes o número pessoal só existia atrás do TAB. Régua `eval:abateshud` com quatro mutantes, no `check:fast`.
- Sertão da Treta substitui o Velho Oeste: casario de taipa, Caatinga, Canudos, calango quadrúpede, aves, cabras e galinha com pintinhos. Preview real com vídeo silencioso ao passar o mouse; criação com caminhada e pausas. O memorial de Padre Cícero permanece fora desta entrega.
- Camada operacional (`tools/ops/`, `npm run ops:diag`): o jogo diagnostica boot, deploy, assets no edge, APIs, telemetria, ranking e partida sintética e explica cada achado com causa provável, evidência, impacto e próximo passo; separa "tecnicamente verde" de "pronto para lançamento". Mutantes em `ops:selftest` e unidades em `ops:test`, os dois no `check:fast`.
- `public/js/ops.js`: sinais da sessão no navegador (marcos de boot, FPS em partida, falhas de carga, contexto WebGL, erros de partida, abandono) expostos em `window.__csbOps` e como migalhas do relatório de erro — sem endpoint novo, sem desenhar nada.
- Runbook `docs/runbooks/operacao-autonoma.md`: como diagnosticar, recuperar por classe de achado e reverter site, edge, backend e banco.
- `npm run ops:aquecer` e o passo no `prod-watch.yml`: depois do purge de cada deploy, o edge é aquecido com os módulos e todos os assets que a produção pede (111 MISS de 112 logo após a alpha.224 → HIT).
- `ops-diag.yml`: a diagnose com navegador roda a cada hora e vira issue `ops-diag` em vermelho; `portao-browser.yml` passa a rodar `eval:boot` e as provas de navegador da camada operacional em PR que toca o boot.
- O beacon de `/api/perf` leva o resumo do `ops.js` (boot, FPS p50/p5, falhas de carga, sessão anterior) e o relatório de crash diz onde a sessão anterior parou; a sonda de navegador usa a GPU do Mac sozinha e o elenco é sondado pelo `glbchars.js` que a produção serve.

### Corrigido
- O Campinho da Quebrada ganha cobertura nos dois portões e nas laterais, placar de várzea e navegação contínua nas quinas, preservando duas rotas separadas em CTF e partidas 5x5/8x8.
- Funkeiros e Tribos Urbanas voltam a usar somente os pools de voz históricos da v7. As 36 falas Gemini rejeitadas deixam de ser alcançáveis pelos resolvers de evento, rádio e seleção; se o pack contiver apenas takes novos sem aprovação, o runtime fica em silêncio. Voz genérica, Web Speech e música removida continuam ausentes.
- Lobisomem Mítico deixa de puxar aliados de outras facções, passa a resolver M nas telas de inspeção, usa luva M distinta no viewmodel, ganha animação própria com pés no chão e volta a publicar os retratos de resultado aprovados, que tinham saído do quadro medido no elenco.
- O pack integrado do Lobisomem passa a servir os clipes próprios na sequência do runtime, com o fallback compartilhado preservado só para comparação e regressão.
- No Sertão, as três carroças deixam passagem pelos dois flancos e as cinco casas diante dos respawns passam a ter porta, saída lateral, janela com revide e navegação intencional para bots.
- As casas abertas da Praça da Matriz no Sertão preservam cobertura nas laterais das janelas, circulação interna livre e passagem dos bots junto aos esteios.
- Em rodada de FACA os bots passam a jogar de faca: fecham até o alcance real da arma (medido 5,98 m e zero golpes em 60 s antes; 1,24 m, 18 golpes e 9 abates depois) e o golpe sai como faca — sem traçante, fogacho de cano nem som de tiro. A banda de distância de arma de fogo continua valendo na rodada normal. Régua `eval:botfaca` com três mutantes, no `check:fast`.
- O headshot do jogador não arranca mais a câmera da primeira pessoa: a replay orbital e o hit-stop do #364 saíram, e o abate continua contando com hitmarker, dano, killfeed e locutor. Régua `eval:replaycam` passou a medir o contrário, com quatro mutantes.
- Single Player voltou a abrir o submenu de MATA-MATA e CAPTURE A BANDEIRA (CTF), que segue para a seleção de mapas com o modo escolhido.
- `eval:boot` voltou a rodar: a fixture do `boot-check.mjs` ancorava na assinatura antiga de `_startGame` (mudada no #489) e reprovava antes de medir; agora ancora no nome da função.
- Os contadores do menu (`/api/online` e `/api/map-plays`) tentam de novo no cold start do backend (503 na primeira chamada, medido 06/09) em vez de ficar vazios.
- O proxy da rede de segurança do site repassa a geo da borda (`x-vercel-ip-*`); a diagnose distingue `city` parado com `presence` viva (ingestão parada, corosolto/backend#22) de "ninguém jogou".
- O build privado volta a carregar os 16 anúncios Fish, as 36 falas finais dos nove Funkeiros e somente as oito músicas aprovadas do menu.
- Palhaços e Funkeiros sem take próprio deixam de tocar dublagem genérica; os Funkeiros preservam somente as 36 falas aprovadas.
- A primeira fala de kill não é mais bloqueada por uma seleção ou chamada de rádio imediatamente anterior.
- O empacotador limpa saídas anteriores e reconhece uma AWP CC0 catalogada sem confundi-la com áudio legado pelo nome.
- Tiros ficam abaixo das vozes e a contingência original restaura falas, rounds e kill streaks em single-player e multiplayer.
- O multiplayer reconhece inputs por sequência e suaviza correções sem apagar movimento pendente.
- Arma, slots, pente, reserva e recarga passam a ser autoritativos no protocolo snapshot v4.
- Trocas de arma remotas remontam a malha visível; clientes lentos não acumulam snapshots obsoletos.
- A qualidade envia magnitude das correções para diagnóstico por sessão e round.
- Multiplayer não vaza mais para a partida single-player depois de voltar ao menu.
- O primeiro spawn e o respawn online obedecem imediatamente à posição autoritativa.
- Captura de bandeira passa a receber placar, progresso, donos e relógio pelo snapshot v3.
- Slots abandonados voltam à IA e as salas oficiais passam de 5v5 para 4v4.
- O catálogo in-game usa a mesma versão v8 do pacote de áudio baixado no build.
- A animação de recarga em terceira pessoa deixa de reiniciar ao terminar; o clipe ainda retoma quando uma reação de dano o interrompe.
- As réguas de emote validam a composição exata dos 16 itens do menu, e os harnesses de snapshot injetam o catálogo v9 ao avaliar `netgame.js`.
- Estados assados por personagem só entram quando não aumentam nenhum teto congelado de deformação; os offsets de pé e as catracas de chão são regenerados sobre o conjunto aprovado.

## [2.1.0-alpha.161] — 2026-12-29

### Mudado
- Preserve the third-person stride while firing (#1453)
- fix(crash): group crash issues by crash family (staging) (#1461)
- Add the Sertão HD graphics kit and the ?hd=1 loader hook (#1456)
- ci(automerge): use PAT for sweep list-open (#1454)
- Treat Xunlei callbacks and addEL_hook as injected bridges on the client (#1429)
- fix(ci): allow sweep job in WSEC2 automerge check (#1466)
- fix: keep the import map in Firefox and stop updating a disposed game (staging) (#1478)
- Revert the resurrected automerge sweep job (#1454, #1466) (#1469)
- ci(security): block presigned CDN URLs from versioned files (#1467)
- Attest the live base so classify survives staging pushes (#1485)
- docs: document how to measure CI timings (#1447)
- Check that character meshes stay above the floor in every pose (#1434)
- fix(eval): wait for the eval server with one boot deadline (#1483)
- Move Chupa-Cabra AK away from the face (#1498)
- Back-merge main into staging to unblock #1476 (#1501)
- Retry classify when its base moves (#1500)
- Measure the scale of Lajes houses, doors and slab steps (#1432)
- Move the HD capture bench out of public/js and guard against lab modules (#1489)
- fix: keep Reborn visible in third-person chase view (#1440)
- Fail evals closed on a Node without fetch (#1506)
- Javaporco hunt solo ends after 8 waves by default (#1484)
- Make surface floor checks portable across platforms (#1511)
- Build the multiplayer roster from the launch's own session (#1428)
- Show a character preview immediately on selection (#1450)
- Fix profile UI gates and roster invariant (#1516)
- Give the UPA rulers the grid collide helper (#1513)
- Give the UPA terrazzo, a hospital wall band and ceiling tiles (#1514)
- Fall back to weapon-only first-person view for the werewolf with hands=1 (#1433)
- Add character blueprint sheets for Tiradentes and Corisco (#1515)
- Support accelerated Linux browser quality gates (#1505)
- Serve optional usage from the site origin (#1499)
- Align pass progress with its label (#1526)
- Identify the current pass level (#1527)
- Improve pass readability on narrow screens (#1528)
- fix: preserve roster equipment click order (#1441)
- Stop the one-handed gun arm from spinning in third person (#1529)
- ci: gauntlet-captura serves dist/client with fail-closed static server (#1539)
- Fix blueprint-check crash when the color image is smaller than the line art (#1537)
- Scope the closed-mouth rule to the neutral column of the P3 expression sheet (#1532)
- Check the Javaporcos intro with dialog.open instead of the :modal selector (#1533)
- Keep cross-realm launch rejections in a single crash family (#1534)
- Strip a leading plain Error: when grouping crash families (#1536)
- test(net): align the remote strafe check with the rendered body (#1542)
- docs: eval inventory with reprovals from the last 30 days (#1543)
- fix(test): include runtime dependencies in isolated fixtures (#1549)
- Integrate product recovery into staging (#1560)
- Polish the pool locker room passage (#1561)
- Add repeatable pool scenario link (GE-007) (#1563)
- Fix Esquerdomacho AK strafe posture (ART-002 partial) (#1562)
- Skip a static showroom clip in the skin showcase (#1566)
- Finish the Penitenciária north stretch (#1567)
- Restore the measured hip pose on the factory M92 (#1568)
- Make the PG11 viewmodel ruler measure the served frame (#1569)
- Shard the two slowest pr-fast jobs to shorten the critical path (#1575)
- Piscina: cover the light stripe on changing-room benches (#1576)
- feat(personagens): close the reload-clip contract for the whole cast (nanica reload_pistol blocked with proof) (#1579)
- Retry transient HTTP 500 responses in staging verification (#1582)
- Fix LP9 login prompt wiring check for the scenario guard (#1586)
- Report reload clips that cannot be verified (#1587)
- Harden Escadão E1 evidence verification (#1588)
- Fix Tiradentes third-person carbine pose (#1593)
- fix(corrego): texture ripa and fine concrete with existing albedos (#1585)
- Fix the Sertao occlusion probe setup (#1589)
- Reject incomplete Escadao E1 diagnostic evidence (#1590)
- Restore routable waypoints in Ferro Velho (#1581)
- Move the svgo chain to the patched domutils (#1598)
- Give match rules their own random stream (#1603)
- Keep a wide nick clear of the badge avatar (#1605)
- Split the pass browser gate into three jobs (#1604)
- ci: run hook-only checks in the pull request workflow (#1601)
- ci: keep slow checks out of the pre-push hook (#1602)
- Give every game module a layer (#1606)
- Compare the same matches between two commits (#1607)
- Compare what the HUD shows between two commits (#1609)
- Put the support hand under each long weapon's handguard (#1611)
- Start smoke-cf after smoke (#1613)
- Bound the ffmpeg install in CI (#1614)
- Move the HUD out of game.js (#1610)
- Tell listeners what the match rules decided (#1608)
- Reserve the test server port out of reach (#1615)
- Count a CI step as run only when a line runs it (#1616)
- Give the foregrips table a layer (#1620)
- Check only the branch's own files before a push (#1621)
- Keep the grenade icons on the touch bar (#1618)
- Let a comment move files without being new (#1617)
- Stop third-person skins from running with the elbow up (#1622)
- Clear the last-minute clock alert after Capture (#1625)
- Remember friend requests for the whole visit (#1626)
- Play the damage tick on the side of the shot (#1624)
- Remove the squares from the grenade smoke (#1628)
- Move the bots out of game.js (#1619)
- Give the grenade smoke a billowy shape (#1630)
- Stop the test lots when their run is cancelled (#1631)
- Unwind the hip when a body crosses 180 degrees (#1633)
- Remove the key strip from the HUD (#1623)
- Give the money its own row above the weapons (#1629)
- Play a seeded match with touch controls (#1636)
- Name functions in the weapon matrix, not lines (#1627)
- Index every module of Game in ARCH.md (#1637)
- Say that Shift walks quietly (#1634)
- Show each grenade with its own icon (#1632)
- Rerun a gate's mutants only when the diff can change them (#1635)
- Keep the PR mutant list inside the runner (#1639)
- Drop inherited Git variables in the push hook (#1640)
- Add a rifle posture for mandrake with the AK, off by default (#1638)
- Move the touch controls out of game.js (#1642)
- Fall back to npm for ffprobe when apt is down (#1644)
- Serve the current viewmodels in PR previews (#1646)
- Pin the resolution while the smoke gate measures (#1645)
- Show the equipped grenade in the ammo panel (#1643)
- Give the grenade its own lens in first person (#1648)
- Rest the left arm while holding a grenade (#1650)
- Keep weapon icons from blinking on every shot (#1649)
- Move walking, collision and climbing out of game.js (#1647)
- Move the menu music out of main.js (#1641)
- Give the mutant proof check room on a busy machine (#1652)
- Skip the pass popup when joining by invite (#1651)
- Move the grenades out of game.js (#1653)
- Stop leaking workerd from the eval server (#1654)
- Ask the cloud where the smoke is in its gate (#1655)
- Move the shot effects out of game.js (#1656)
- Stop the lobby character from blinking (#1659)
- Move the online lobby out of main.js (#1657)
- Add a wide third-person camera behind ?camera3p=2 (#1660)
- Aim and shoot with the rifle stock in the shoulder (#1662)
- Repair six gates that stopped measuring the game (#1663)
- Stop reconnect from opening a second connection (#1661)
- Keep the open chat off the crosshair in small windows (#1666)
- Show the rifle to the player who holds it in third person (#1664)
- Teach the launch race gate about the new camera (#1671)
- Stop a 15 ms deadline from failing the fauna test (#1669)
- Add the grey Brasília HD map, parked in the workshop (#1670)
- Translate the game page texts that stayed Portuguese (#1667)
- Run with the rifle on one smooth wave in third person (#1665)
- Give Praça HD its own morning sky and light (#1672)
- Hold the lobby rifle with closed hands like in the match (#1668)
- Spread Brasília HD fights across the three routes (#1673)
- Reload the AK with the stock on the shoulder and a dropped magazine (#1676)
- Fix the bot draw in the third-person body gauge (#1677)
- Dress Praça HD with its finished pieces (#1674)
- Wear in Praça HD with road paint, dirt and small props (#1675)
- Open the glass and polish the floor of the Praça HD halls (#1678)
- Fix stretched stone, borders and materials of Praça HD (#1679)
- Count only network requests in the boot budget (#1681)
- Close the trigger hand around the rifle grip (#1683)
- Stop asking for the same boot files twice (#1686)
- Run the third-person state gauge in CI (#1687)
- Smooth world edges with a multisampled target (#1682)
- Spread capture over five flags in the Brasília HD square (#1689)
- Pose the pistol, knife and grenade in third person (#1691)
- Rebuild the Praça HD trees from scanned branches (#1707)
- Stop edge samples from writing negative light (#1709)
- Grow every hedge from one mesh (#1720)
- Raise the gun when the player opens the sight (#1721)
- Thin the haze over the square (#1725)
- Check the real materials of the square in the three hours (#1736)
- Guard the loading of the third-person modules (#1737)
- Run the fog and horizon gate in CI (#1762)
- Read the paving stain without an extension (#1772)
- Lag the AK barrel behind the camera turn (#1738)
- Run the reconnect gate in CI (#1763)
- Move the AK with the jump and the landing (#1739)
- Stop reload props flying across the screen (#1773)
- Stop the cuff star tearing on factory gloves (#1774)
- Keep the third-person arm outside the vest (#1777)
- Keep glove seams and sleeve folds under the team colour (#1775)
- Add the Lisboa (Rossio) map to the workshop (#1776)
- Keep the swapping arm from flying over the head (#1791)
- Keep the Uzi and M92 on screen while running (#1793)
- Check that the Praça HD shaders compile (#1790)
- Smooth the wall light on round columns (#1810)
- Keep the roster's arms outside the torso (#1813)
- Show the 11 missing signs of the pool club map (#1814)
- Compile the match in parallel before it shows (#1815)
- Aim through the scope lens in first person (#1816)
- Raise the Mansão garden pool floors above the lawn (#1818)
- Light every map from its own sky (#1819)
- Raise iron-sight guns the way scoped guns rise (#1823)
- Keep screen light behind grenade smoke (#1827)
- Draw prop glass without a second scene pass (#1828)
- Let phones climb the quality ladder (#1829)
- Light low quality with the map's own light (#1830)
- Give phones a sharper picture on each rung (#1831)
- Light the Praça HD palace fronts on phones (#1833)
- Clear the phone HUD (#1832)
- Split the low-quality render mutants into two jobs (#1834)
- Hide the scoreboard ping title with its column (#1837)
- Give the phone scoreboard the whole screen (#1842)
- Name the gate that blocks a push (#1843)
- Keep server ownership tests steady on a busy machine (#1844)
- Dress Escadão walls with a reusable favela kit behind ?hd=1 (#1835)
- Give the favela kit depth pieces for facades and roofs (#1839)
- Wear down the Escadão ground with the favela kit (#1840)
- Close the Escadão skyline with a lived-in hill (#1841)
- Skip the preview smoke on stacked pull requests (#1848)
- Clean lettering and white bodies from first-person weapons (#1836)
- Stop the first-person light from washing out gloves (#1845)
- Let marked characters use their metal map (#1849)
- Smooth the normals of 53 characters (#1847)
- Dress untextured first-person weapons with a material kit (#1846)
- Match the headshot hitbox to the head players see (#1852)
- Fix what the blind judge found on Escadão HD (#1851)
- Pin the repainted police bodies (#1856)
- Seat the trigger finger and close the hand around grenades (#1853)
- Add the Invasão do Morro workshop map (stage 1) (#1850)
- Bring the cables back over the Escadão stairway (#1857)
- Model the missing rivets, screws and pins on five weapons (#1854)
- Light Invasão do Morro with a late-afternoon sun (#1862)
- Dress Quebrada with the favela kit (#1860)
- Wrap the first-person support hand over the handguard (#1859)
- Give the near rim the colour of the place (#1838)
- Repaint six roster bodies (#1855)
- Dress the Invasão do Morro houses with the favela kit (#1863)
- Skip far meshes when the favela kit probes for a support (#1869)
- Give up on a silent git connection in CI (#1872)
- Hold the scene still in the smoke gate (#1868)
- Give the push lock test time to start (#1880)
- Freeze the render gates with the weapon in place (#1874)
- Skip untouched weapon mutants in pull requests (#1878)
- Fetch the shared viewmodel clips on demand (#1861)
- Load only the props Escadão places (#1867)
- Dress the ground of Invasão do Morro with the favela kit (#1864)
- Give the first-person glove leather and cloth (#1871)
- Keep the near character rim on the silhouette (#1875)
- Remove the coloured fringe on thin dark lines (#1876)
- Clear the launch error when the match opens late (#1881)
- Wait for one shot take per weapon at match open (#1866)
- Make characters readable on Quebrada HD in low quality (#1890)
- Stop holding a runner for a late preview (#1873)
- Give esquerdomacho the one-hand locomotion of his peers (#1596)
- Move the game screens to plain HTML files (#1895)
- Say what ended the round in the round end event (#1896)
- Follow the game repository for release downloads (#1897)
- Ship the game as a package with a verifiable identity (#1898)
- Let the dedicated server turn on the match economy (#1899)
- Let the dedicated game open with a ready world (#1903)
- Run only the CI lots a staging PR can break (#1894)
- Add the Corrego HD1 kit behind the ?hd=1 flag (bench arm K, no P1) (#1578)
- Stop reconnecting to the room after the player leaves (#1905)
- Remove source art from the published site (#1901)
- Keep the diff lists out of the simulated runners (#1908)
- Keep the push hook under two minutes (#1902)
- Prove the map mutants four at a time (#1906)
- Download the match on demand instead of at page open (#1909)
- Wait for the first fauna request in the boot check (#1910)
- feat(hd-kit): add the Corrego HD1 P1 degrau (levels 1-2, 512 px) and the ?hd=1 4 s cap fix (#1580)
- Cancel the launch timer when the player leaves during loading (#1904)
- Split the player body and camera out of game.js (#1916)
- fix(hd-kit): prepare Lajes cube reflection programs asynchronously (#1584)
- Put telemetry behind a host contract (#1900)
- Match the launch watchdog stubs to the host (#1918)
- Bring what belongs to the site through the host (#1911)
- Move the menu out of main.js (#1912)
- Split the screen parts out of game.js (#1917)
- Run only the browser jobs a change can reach (#1915)
- Open the game without the site (#1907)
- Keep the smoke gate map the same on every load (#1919)
- Let the test harness open the plain game (#1922)
- Run the steps that scan the folders a PR changes (#1920)
- Open the match in Chromium 89 to 92 (#1921)
- Stop dropped connections in the eval server (#1924)
- Give the weapons browser job room in the full run (#1925)
- Check staging after every merge (#1923)
- Limit the time of the checkout step (#1926)
- Give lobby captures their own time limit (#1913)
- Measure the capoeira hip from a fixed clip time (#1927)
- Start the frevo foot check at the cycle start (#1928)
- Run browser steps alone in the staging junction (#1929)
- Wait for the player to walk in the standalone game check (#1930)
- Require causal evidence for reconnect mutations (#1931)
- Run a family step when the scripts it runs change (#1932)
- fix(ctf): render flag frayed cutouts transparent instead of black (#1583)
- Install Chromium system packages from the cache (#1933)
- Accept the baked walk1h for esquerdomacho (#1599)
- Require each site mutant to fail its own clause (#1936)
- Run a step when a file in its relative folder changes (#1934)
- Run the scenario link test in CI (#1935)
- Keep the three bridge inside the repository (#1914)
- Keep padati and raul on their pre-import idle1h (#1600)
- Read the announced mutants from the gate list
- Blame the mirror only when time runs out
- Refuse a cache folder that cannot install whole
- Limit the checkout of the cache job
- Cap the last apt try at ten minutes
- Wait for the player to walk in the standalone game check
- Run browser steps alone in the staging junction
- Say how long the game took to open
- Move the smoke gate away from the end of the suite
- Run the smoke gate in the ownerless browser lots
- Correct the measured time of the wall art gate
- Prove the smoke gate mutants in one session
- Limit the checkout of ui-regression
- Limit the checkout of the ownerless browser jobs
- Report the whole error of a broken host route
- Resolve template folders from the file that names them
- Select a family step by its whole command
- Select a family step by the scripts its blocks run
- Catch Object.hasOwn behind an alias
- Keep idle eval server connections open
- Always run the steps that walk the whole checkout
- Select the steps that search folders with git grep
- Select the steps that scan a list of folders
- Give the junction job what the runner lacks
- Prove the junction command end to end
- Name suspects only when the check measured
- Cover the CI steps that have no npm name
- Prove the junction check bites
- Run the junction check on every staging push
- List the merges since the last green run
- Add a quick check for staging after a merge
- Let the runner go past two steps at a time
- Split nine step commands from their mutants
- Give the Sertão pause check the pointer release
- Run the scenario link test in CI
- Match the launch watchdog stubs to the host
- Read the lobby guards from the lobby file
- Install Chromium system packages from the cache
- Move the screen moments step down the list
- Paint the smoke gate map from a fixed seed
- Measure the capoeira hip from a fixed clip time
- Start the frevo foot check at the cycle start
- Hold the walk key until the game clock moves
- Look for the emote key across the game modules
- Check source provenance before reading the derivative
- Verify that HD derivatives reproduce their sources
- Mutate the faction wait the play button uses now
- Mutate the unequip call the menu uses now
- Let the leftover browser job follow the selection
- Close three gaps in browser job selection
- Wake mutants when their npm hooks change
- Run only the browser jobs a pull request reaches
- Move the dependency map to its own module
- Keep the three bridge inside the repository
- Isolate the bridge test from the folder above
- Give lobby captures their own time limit
- Mutate live settings where they live now
- Read online objectives in Chromium 89 to 92
- Give the checkout step its own time limit
- Follow the preload barrier to its new file
- Mutate the pass debug import where it lives now
- Mutate the character screen where it lives now
- Mutate the home selects where they live now
- Follow the profile code in the capture proxy
- Load bodies and the HD square in Chromium 89 to 92
- Follow the preload barrier to its new file
- Check the game files for Object.hasOwn
- Open the match in Chromium 89 to 92
- Check the match class opens without Object.hasOwn
- Open the host in browsers without Object.hasOwn
- Check the host opens without Object.hasOwn
- Allow no platform call in the standalone game
- Read the setup row from the game screens
- Follow the page modules in the standalone check
- Report missing source texture hashes per file
- Check the plain harness loads no screen module
- Let the harness open the game without the screen
- Keep the diff lists out of the simulated runners
- Register the Lajes HD map layer
- Include Lajes in the deferred HD match route
- Check the HD kit goes before the downloaded match
- Scroll to the retry notice on short screens
- Fail before the browser when the match draw moves
- Read the select voice from the page modules
- Follow the match draw to its new file in the body gate
- Set the measured time of the lobby gate
- Prove lobby mutants on two screens
- Let the lobby gate finish without a GPU
- Give the floating art audit its full time
- Retire the graffiti coverage census from CI
- Run the round robin mutant of the lot check
- Split the browser leftovers by measured time
- Download the graffiti pack in the leftover job
- Refuse to judge graffiti without its pack
- Show the retry notice below the play buttons
- Test an answer that arrives after the deadline
- Test a late failure of the abandoned room
- Stop reconnecting after the player leaves
- Wait for the first fauna request in the boot check
- Reject a page module started without its state
- Test the compact screen listener on its own
- Start the map module through the page call
- Check the online match gets its HUD
- Drop an abandoned room entry for good
- Show the retry button in the new server list
- Catch preload links in single quotes
- Tie the character screen to where it was asked
- Stop the timeout warning after leaving a launch
- Provide match disposal in roster launch fixture
- Check the online game gets the network module
- Run the launch to prove the HUD arrives
- Follow every path the page opens to the match
- Fetch the match after the wallpapers
- Test the first click after a failed download
- Keep the room closed until the match arrives
- Break the escort draw where it now lives
- Hold and refuse the match download in a test
- Load the match after the splash
- Move the pre-match choices out of game.js
- Create the three bridge before the first step
- Check the real screen change wiring
- Run the map choice with the real page accessors
- Reject page code whose loose form differs
- Prove the map mutants four at a time
- Skip the costly clauses a map mutant ignores
- Fetch the character screen on direct routes too
- Drop a character screen that arrives too late
- Read the module behind a retry address in the layer check
- Move character selection out of main.js
- Move menu and loading wallpapers out of main.js
- Move player settings out of main.js
- Move the character preview out of main.js
- Move map selection out of main.js
- Ask the host for the map play counts
- Bring the lobby site parts through the host
- Mount the privacy settings through the host
- Require the player token in the host check
- State where a local confirmation counts
- Follow root paths and inline modules in the boot graph
- Run the real site modules in the host check
- Hold and refuse the match download in a test
- Describe the host as it is in the decision record
- Follow the whole boot graph for click-only screens
- Say the ranking is loading until it arrives
- Keep a pending social removal without a host
- Run the site module again in the host check
- Check the moments only the screen fills
- Say why the push hook stopped without results
- Load the match after the splash
- Draw the radio route only when watched
- Keep the format mutants inside their folder
- Let the page ask what the host offers
- Move account, store and pass behind the host
- Let the host bring the site screens
- Move the pre-match choices out of game.js
- Move the ranking behind the host
- Keep the screen scan out of the page helper
- Defer the HD controller until an opted-in match
- Guard the push hook budget and deadline
- Keep the push hook under two minutes
- Give every browser gate a CI job
- Give the step runner a deadline
- Refuse ambiguous marks in a game screen
- Offer a retry when the game cannot open
- Read past comments in the standalone page checks
- Keep the standalone page out of the deploy
- Open the game without the site
- Let a written failure beat a missing module
- Move the match setup menu to files
- Pin the mutants of the share check
- Restore two mutants of the route check
- Load the map catalog in the map page check
- Pin the mutants of the runtime env check
- Validate the real parity allowlist
- Pin the mutants of the static parity check
- Require each mutant to fail its own clause
- Judge match identity through the host
- Move the page parts out of game.js
- Let the test match play without a keyboard
- Point the round format mutants at the current line
- Add the shot effects only when someone watches
- Move the full screen effects out of game.js
- Move the ground weapons out of game.js
- Find the dance mutants in the module that has them
- Refuse ignored files tracked under public
- Remove source art from the published site
- Stop pointing the pose tool at a repo folder
- Run every step when the CI definition changes
- Keep npm pre and post when mutants are skipped
- Count only push-only jobs outside the aggregator
- Follow the game repository for release downloads
- Leave test pages out of the game package
- Refuse packages the commit cannot vouch for
- Run the changed steps the selection missed
- Publish the lot keys only after selection succeeds
- Hold every job after build to the aggregator
- Refuse screens the page cannot inline
- Run the UI gates when a screen changes
- Scan the game screens in folder checks
- Read every game screen in page checks
- Cover the moved shot code in the shot receipt
- Refuse unknown arguments in the camera check
- Judge match signals by route and order
- Check every match signal of the site host
- Reject host methods that are not functions
- Prove counted events reach the counter
- Play a match without a host
- Check the host contract
- Move telemetry behind the host
- Define the contract between game and host
- Queue the staging battery instead of killing it
- Run only the lots a staging PR can break
- Map which CI steps a diff can break
- Require causal evidence for reconnect mutations
- Move the match screens to files
- Move the settings and room screens to files
- Move the opening and setup screens to files
- Prove the plain Game plays without the screen
- Move the third person body out of game.js
- Measure the watched match in the checks
- Open the match with the watched class
- Add the class for a match someone watches
- Let the dedicated game open with a ready world
- Say what ended the round in the round end event
- Preserve Lajes reflection capture after the wait deadline
- Require each Lajes mutation to hit its own gate
- Run bought armour rules on the dedicated game
- Split the leftover gates by measured time
- Keep the match HD lifecycle in its own application module
- Give each game delivery a verifiable identity
- Read characters from the catalogue in the site
- Generate a game catalogue from the running modules
- Find the CTF flag mutation by its mesh context
- Require the kit in the second gate pass
- Gate enemy contrast with the favela kit
- Run a real shot in the late takes test
- Give the push lock test time to start
- Stop the fake lock when its folder is gone
- Count received bytes as launch progress
- Clear the launch error once the match opens
- Keep the glove as bright as before
- Raise Quebrada exposure on low quality
- Document what each seam attribute carries
- Collect Escadão prop ids from the real build
- Gate thin dark lines against colour shift
- Remove the lens colour fringe
- Keep the near character rim on the silhouette
- Read every pause when checking the preview wait
- Skip untouched weapon mutants in pull requests
- Ignore the cache stamp sweep when picking mutants
- Wake the render mutants when a shared file changes
- Freeze the render gates with the weapon in place
- Pin the visual review to the new urban evidence
- Refresh the urban fit evidence for the mandrake
- Prove the still scene mutant without a new boot
- Run the glove relief check in the fast suite
- Tone the leather highlight to the glove colour
- Keep the shot-takes check beside the audio ones
- Stop holding a runner for a late preview
- Give up on a silent git connection in CI
- Return the mandrake right arm to its painted weights
- Gate the rim against the texture it covers
- Fade the ribbed finger band on leather gloves
- Record the glove contrast before and after
- Document the leather and cloth glove
- Gate the colour and light of the character rim
- Give the near rim the colour of the place
- Skip far meshes when probing for a support
- Fail the smoke gate when a still scene changes
- Let the screen light freeze its noise from the URL
- Refresh the urban fit evidence of the final meshes
- Measure the whole hand in the pistol grip gate
- Measure the feet of the repainted bodies
- Keep the repainted bodies at their old size
- Gate the leather and cloth glove with AUD1J
- Give the first-person glove leather and cloth
- Dress the ground of Invasão do Morro with the favela kit
- Close the west entrance with roll-up gates
- Load only the props Escadão places
- Wait for one shot take per weapon at open
- Fetch the shared viewmodel clips on demand
- Anchor Quebrada wires where the real houses stand
- Leave the SKS and Mosin support hand alone
- Soften the stains on flat concrete and zinc
- Document the support hand wrap
- Document the weapon metal colour
- Wrap the support hand over the handguard
- Fold the G3 thumb over the grip
- Narrow the worn edge on small parts
- Fade the zinc waves before they shimmer
- Reject a map mesh with a broken number
- Paint each house the colour the art shows
- Dress the Invasão do Morro houses with the favela kit
- Let the favela kit draw walls at any angle
- Thin the worn edge on the five weapons
- Stop weapon metal from mirroring the blue sky
- Return the akm furniture to dark brown
- Fail AUD1I when no mutant runs
- Light Invasão do Morro with a low western sun
- Let a map keep bounce light on faces turned away
- Draw a pale late-afternoon sky for Invasão do Morro
- Dress Quebrada with the favela kit
- Share the kit gate between maps
- Close open map edges with neighbour houses
- Fit the hillside to flatter towns
- String laundry from wall to wall
- Hang kit pieces on batched houses
- Tint kit floors per map and wear their paint
- Add a chain-link panel to the favela kit
- Let kit walls keep a good photo
- Move the dressing loop into the favela kit
- Fail the kit gate on an anchor with no support
- Bring the cables back over the Escadão stairway
- Tell a missing anchor from a wire a wall cuts
- Keep the wall cracks on plaster only
- Turn every spawn toward a way up
- Fail AUD1H when no mutant runs
- Refresh the urban fit evidence
- Lower the trigger finger into the guard opening
- Pin pm-arrego 0.2.3
- Pin coronel-arrego 0.2.3
- Pin capitao-caveira 0.2.4
- Repaint the sindicato body
- Repaint the raul body
- Repaint the palhacomal body
- Gate the weapon detail with AUD1I
- Model the missing rivets, screws and pins
- Repaint the lobisomem body
- Repaint the padati body
- Repaint the mandrake body
- Expose the head drawing tool as a script
- Guard the roof edges above the square
- Take the QUADRA flag off the MOTO to LAJE line
- Move the upper spawns off the back wall
- Open a side door in the upper spawn shed
- Gate the first-person grip with AUD1H
- Close the hand around each grenade
- Seat the trigger finger and the support hand
- List the head table in the character pipeline
- Turn the head measurer into a drawing tool
- Regenerate the head hitbox table
- Fail when a head left the hitbox table
- Measure heads in Node on the armed body
- Keep the colour clean-up off kit parts
- Rebuild the kit when quality changes
- Document supports and flag lines
- Let a dressed map carry its own light
- Run the capture line over the stairs
- Repaint ready-made houses as kit plaster
- Darken the window glass
- Break the rows of the hillside houses
- Replace the contact skirt with kit shading
- Give puddles a pale sky and ragged edges
- Check no kit piece floats
- Anchor every rooftop piece and wire
- Make the gate mutants damage the pieces
- Check ledge climbs in Invasão do Morro
- Let a map name the floors a ledge climb may reach
- Regenerate the script counts in the docs
- Add the Invasão do Morro preview
- Check Invasão do Morro against its sheet
- Add bot matches for Invasão do Morro
- Register Invasão do Morro as a workshop map
- Draw the Invasão do Morro surroundings
- Draw the Invasão do Morro cover objects
- Draw the Invasão do Morro volumes
- Add the Invasão do Morro ground and colliders
- Add the Invasão do Morro spawns, flags and routes
- Add the Invasão do Morro plan as data
- Let map navigation tell floors apart
- Refuse crease and max angle together
- Skip the preview smoke on stacked pull requests
- Gate the character metal material
- Let marked characters use their metal map
- Keep the weapon kit off 3D textures without WebGL2
- Name the low-quality kit tiles in code
- Refresh the urban fit evidence
- Gate the smooth character normals
- Give kit mesh work a longer slice
- Drop a disposed viewmodel before dressing it
- Correct when the fallback hand shows up
- Yield kit mesh work by time spent
- Shorten the kit constants comment
- Gate the first-person hand light with AUD1G
- Let the fallback hand receive scene light
- Stop the first-person light from washing out gloves
- Name the gate that blocks a push
- Retry the deadline tests when no child started
- Give server test processes time to start
- Dull the chromed AR charging handle
- Spread kit mesh work across idle slots
- Smooth the normals of 53 characters
- Add a crease mode to the normal smoother
- Gate the weapon material kit with AUD1F
- Apply the material kit to factory weapons
- Build surface detail for untextured weapons
- Generate six tileable weapon materials
- Check that the phone scoreboard stays readable
- Give the phone scoreboard the whole screen
- Document the horizon piece
- Check the hill closes the view, not the sky
- Close the Escadão skyline with the kit hill
- Add a lived-in hillside to the favela kit
- Document the ground pieces
- Check ground litter stays below knee height
- Lay the kit ground on Escadão
- Add worn ground to the favela kit
- Document the openings and rooftop pieces
- Check no kit piece hides a player
- Place the kit pieces on Escadão
- Add rooftop and facade pieces to the favela kit
- Add windows, doors and roofing with depth
- Match the walls to the approved concept art
- Hide the scoreboard ping title with its column
- Give the texture cleanup a view layer
- Gate the character rim curve
- Fade the character rim at close range
- Gate clean paid viewmodels with AUD1E
- Show the borrowed clip only while reloading
- Flatten the Tavor magazine gradient
- Tone down the white M4 magazine and revolver
- Erase maker lettering from the paid grenades
- Document how a map wears the favela kit
- Check the dressed Escadão plays the same
- Dress Escadão walls behind ?hd=1
- Add worn plaster, block and concrete walls
- Add the favela kit surface base
- Split the low-quality render mutants into two jobs
- Remove the scoreboard icon phones never show
- Drop the note about an icon the phone hides
- Measure the palace front light in low quality
- Light the palace fronts in low quality
- Load the live settings function in the sampler gate
- Say what the word mutant changes
- Check that the phone HUD stays clear
- Clear the phone HUD
- Drop the map name from the phone radar
- Name the parts of the flag strip
- Check that a phone dropping frames does not climb
- Keep the phone density when a setting changes
- Draw phones at a density that matches the rung
- Check the ladder on a phone held at 60 fps
- Let phones climb the quality ladder
- Document the shared programs of low quality
- Check that low quality compiles nothing twice
- Share the match programs with the menu scene
- Reuse the screen programs for the baked light
- Check that prop glass never asks for that pass
- Draw prop glass without a second scene pass
- Document the low quality light
- Run the low quality light check in CI
- Check the low quality light
- Light the low quality scene from the baked volume
- Measure screen light in the smoke gate
- Keep screen light behind grenade smoke
- Run the render mutants in CI lots
- Let each render mutant measure only its own rule
- Check the water ripple and the wall base
- Darken wet ground less
- Reflect walls down to their base
- Ripple the reflections on wet ground
- Check the scope blur in a real browser
- Put the weapon out of focus behind the scope
- Document the render pipeline
- Check every screen light pass in a real browser
- Add contact shadows, reflections and temporal smoothing
- Document the iron-sight raise
- Gate the iron-sight raise on real guns
- Audit the iron-sight arc in AUD1C
- Raise iron-sight guns along the scoped path
- Give plain surfaces relief and roughness
- Use physical materials in every map
- Check the baked light in a real browser
- Light every map from its own sky
- Name the unknown sky when a map asks for one
- Pin the reassigned bot in the arena side check
- Raise the Mansão garden pool floors above the lawn
- Give Brasília and the airport a photographed sky
- Release the match when its launch is lost
- Check the horizon of every HDRI sky
- Delete three skies no map uses
- Give ten maps a photographed HDRI sky
- Add the HDRI sky converter
- Check that the match is compiled before it shows
- Compile the match in parallel before it shows
- Keep the old mask in the ADS visibility check
- Document the scope lens
- Gate the scope lens against the shot
- Audit the scope pose in AUD1C
- Aim through the scope in first person
- Let the viewmodel aim through an eyepiece
- Add the scope lens module
- Make the mutant rebuild the real sign bug
- Move the club sign clear of the locker room sign
- Require a real material on every map mesh
- Show the 11 signs of the pool club map
- Keep the off-roster probe on a repo body
- Resolve lazy imports in the ownership gauge
- Measure the raised walk in the roster arm clause
- Count the sleeve when the trigger arm opens
- Document the roster arm clearance
- Gauge the arm inside the torso on every listed body
- Bring the reloading gun off thick chests
- Prove the front hand path on the werewolf's swap
- Gauge the werewolf's raised snout
- Give the rifle posture to 22 more bodies
- Send the front hand straight to the new gun
- Count every head bone in the roster gauge
- Fit the aim to each body's face
- Bring barbudo into the reload swap clause
- Fade the arm layer out when the next gun lacks it
- Gauge the rifle posture on every listed body
- Measure the lobby palm against the real grip
- Rest the grip on each body's own palm
- Give the new rifle posture to 78 bodies
- Hold the lowered gun clear of thick torsos
- Fit the stock to each body's arm length
- Keep the stock shoulder still while aiming
- Smooth the wall light on round columns
- Light the upper rooms of the Planalto
- Light the palm trunks at night
- Make the edge of the lamp light less brown
- Keep the lamp light out of the sunken stairs
- Stop drawing loose cracks across the paving
- Show the palace floors behind the glass by day
- Put pigeons on the square by day
- Make the parked bus look used
- Give the hedges an uneven top
- Break the straight edge of the lawn patches
- Furnish the tea house
- Fill the paving joints with sand up close
- Give the tents seams and hanging cloth
- Show the STF lobby behind the glass by day
- Lay the paving frames every five metres
- Polish the black granite of the STF hall
- Check the shadow patch on the paving
- Hold barbudo's reload swap to its own limit
- Keep the Uzi and M92 on screen while running
- Share the player camera bench between gauges
- Expect the Praça HD gate in the aggregator test
- Keep the swapping arm off rolled collarbones
- Check that the Praça HD shaders compile
- Darken the palace hall seen from the street
- Light the shaded marble from the sunny square
- Keep the reflection in the glass from stretching
- Compile the night walls without WebGL2
- Check the lamp colour on the night floor
- Stop lamp light from browning the night shadows
- Give the night floor more of the blue sky
- Check the paving contrast at fifteen metres
- Keep the paving contrast far from the eye
- Give the paving stones more colour and relief
- Close the light line at the foot of the walls
- Take the navy hole out of the asphalt shade
- Cut the ring outline where the ground drops
- Soften the step between the mountain bands
- Keep rain stains off the marble inside the halls
- Let the lit square reach the hall ceilings
- Record the measured Rossio sky horizon
- Check the glove shading by value
- Name the map by its current id in the glove notes
- Record the reviewed cuff atlas bytes
- Use one version for every hand atlas
- Soften the glove relief to keep the team colour clean
- Stop reload props flying across the screen
- Run only the attacked rule in each Rossio mutant
- Stop the cuff star tearing on factory gloves
- Check the glove relief with mutants
- Keep glove seams under the team colour
- Crop the pistol out of the Lisboa preview
- Document the arm layer
- Gate the arm that enters the torso
- Break the grenade wait itself in the swap mutant
- Hold short-stock guns off the chest
- Recompose the pistol and grenade arm poses
- Show the long gun while the player runs
- Keep the third-person arm outside the torso
- Announce the new material mutant
- Give the flower stall module its layer
- Name each Rossio asset in the code that loads it
- Read the paving stain without an extension
- Check the size of the paving stones and joints
- Lay smaller stones with a thin dark joint
- Stop bending the paving stones in the shader
- Draw long marble veins on the hall floors
- Take the lime out of the hedges at night
- Light the concrete barriers at night
- Clear the shield glass of the south spawn at night
- Name the reconnect mutant that misbehaves
- Take the navy tone out of the ground shade
- Clad the dark walls in split granite slabs
- Keep the bullet trunks inside the drawn trees
- Run the reconnect gate in CI
- Run the fog and horizon gate in CI
- Add the Lisboa map preview
- Fail when a borrowed model brings a new material
- Draw the shared trees with their new twigs
- Close the awning sides in one colour
- Check the floor edges of the square
- Smooth the fold of the concrete barrier
- Cut the capture ring where the ground drops
- Give the trench stairs a stone edge
- Bring the asphalt up to the curb
- List the ground contact module in the map layer
- Check that every base touches the paving
- Ground the pieces of the square with shade and earth
- Check that the paving fans do not repeat
- Put sand and wear between the paving stones
- Turn the paving in each panel of the square
- Redraw the paving with stones laid one by one
- Light the dovecote tower at night
- Lift the far woods out of the dark at night
- Put real trees in the first row of the woods
- Rebuild the far woods from separate trees
- Give every royal palm its own crown
- Grow the planter shrubs from the hedge mesh
- Cover the hedges with small dense leaves
- Gate the Rossio map with one mutant per rule
- Register Lisboa as a workshop map
- Build the Rossio square
- Share floor, collider and walk graph helpers
- Add the dense Rossio props
- Add the light Rossio props
- Add the Rossio texture kit
- Credit lisboa-walk for the Rossio map
- Outline the capture ring on the pale floor
- Print a symbol on each capture flag
- Strengthen the afternoon sun and open its interiors
- Let a map ask for less film grain
- Lower the tea house flag below the ceiling
- Remove the stray door handle of the north hall
- Frame the shield glass of the north spawn
- Light the lobby behind the STF doors at night
- Move the moon so no roof shadow cuts the north spawn
- Give the capture poles the metal of the kit
- Take the blue cast out of the night stone
- Ripple the water in front of Congress
- Turn the dovecote tower into grey concrete
- Even out the slabs of the Congress bowl
- Swap the cut-out clouds for soft ones
- Drop the chipped granite wall model
- Build the granite walls from polished slabs
- Reflect the real square on the glass of the palaces
- Move the AK with the jump and the landing
- Lag the AK barrel behind the camera turn
- Open the shade up to the approved art
- Catch a posture download fired at boot
- Report a camera module that fails to load
- Keep the swap module out of the boot chain
- Check the real materials of the square in the three hours
- Read the paving stain without textureLod
- Skip the baked light where 3D textures do not exist
- Put photographed clouds in the day skies
- Light the hedges from the planters at night
- Cover palms and trees with photographed bark
- Shrink the leaves of the hedge twigs
- Check that near foliage stays low and never pops
- Pile the dry leaves against walls and curbs
- Grow short grass around the player
- Let twigs break the outline of the hedges
- Drop the leaf sheet nothing draws any more
- Cut the lawn weeds from the new twig sheet
- Give the square trees twigs you can read
- Give the lamp pools more of the night
- Wrap the marble slabs around the Congress bowl
- Deepen the paving joints up close
- Gather dust in the corners of the paving
- Splash mud on the foot of old walls
- Let the pools show their dark bottom
- Thin the haze over the square
- Give the palace glass trees and tilted panes
- Apply the baked light once at night
- Run the long posture gauge in CI only
- Keep the camera download out of the boot race
- Key the baked light by material name
- Bake how much sky each metre of the square sees
- Document when the player's gun is raised
- Count the pistol pixels with the sight open
- Raise the gun when the player opens the sight
- Point the shoulder occlusion mutant at the new line
- Stub the swap loader in the identity gauge
- Wait for the posture in the lobby grip gauge
- Stub the posture lookup in the preload test
- Light the statues from placed reflectors at night
- Grow every hedge from one mesh
- Give the far trees a shadow on the ground
- Keep the hills low, blue and behind the woods
- Keep a late sky from changing the reflections
- Document the magazine clauses
- Measure the magazine in every long gun reload
- Pull each long gun's own magazine on reload
- Cut a fused magazine out of the gun mesh
- List the long gun fit modules in the layer map
- Keep the lobby arm steady before the clips load
- Point the knee mutant at the new reach line
- Document how each long gun fits the posture
- Measure the posture of every long gun
- Shoulder every long gun in third person
- Share the two-bone solve between legs and arms
- Generate where the trigger hand grips each long gun
- Move the shoulder camera into the scope
- Aim from the shoulder while crouched in third person
- Show the held grenade in third person
- Close the two open corners of the far woods
- List the weapon swap module in the layer map
- Rebuild the far woods from the scanned branches
- List the open square mutants one by one
- Stop edge samples from writing negative light
- Gate loose cover off the street in Brasília HD
- Gate the view across the square in Brasília HD
- Open the square by trading walls for planters
- Document the third-person weapon swap
- Measure the third-person weapon swap
- Take the grenade from the belt in third person
- Ease out of a cancelled reload in third person
- Holster and draw when swapping in third person
- Keep a remote body's heading when its weapon changes
- Turn the new third-person camera on by default
- Turn the new rifle posture on by default
- Load posture modules only with the mandrake
- Keep remote rifles raised while aim is unknown
- Dress tall planters with the hedge piece
- Rebuild the savanna trees from scanned branches
- Close the gaps between hedge modules
- Give the roster test the hour draw
- Give the capture flags real cloth on Praça HD
- Drop the paving patches with oversized stones
- Close the joints of the split granite walls
- Turn the Praça HD relief the right way up
- Clad the Praça HD walls in split granite
- Soften the leaf edges with the multisampled target
- Take the yellow out of marble floors under a roof
- Check that every HD piece finds its material
- Give the Praça HD lawn living and dry grass
- Give Praça HD palms fine leaves
- Brighten the marble floor of the north hall
- Darken the hall window frames from the inside
- Let the north spawn see through its glass screen
- Age the marble of Praça HD
- Expect the grenade kind in the state gauge
- Measure the sidearm, knife and grenade poses
- Hold the selected grenade in third person
- Pose the pistol and the knife in third person
- Add the clip pack for sidearms, knife and grenade
- Replace the old Justice with an original sculpture
- Raise hills behind the far trees
- Plant the lawn in front of the Congress
- Darken the joints between granite plates
- Give the Congress dark bronze window frames
- Keep the dirt at the foot of the walls
- Let the hall glass mirror a little sky
- Take the yellow out of the Praça HD morning
- Keep the wall core inside its plates
- Check that glass and flag patches apply
- Cap the sun glint on glass
- Reflect the whole north hall in its floor
- Fill the cracks between wall modules
- Let dressed pieces win over their volumes
- Take the sun sheen off the flag cloth
- Stop the sky streaks above the far trees
- Give the Congress towers the same mirror pool
- Cut the grass under the roads of Praça HD
- Light the granite walls and halls at night
- Keep the flag names inside the phone strip
- Require two ways into every flag
- Require a clear capture ring at every flag
- Keep five flags off the square's central axis
- Spread five flags over the HD square
- Let the flag mutant take any number of flags
- Run the third-person state gauge in CI
- Point the smoke gate mutant at the first smaller step
- Cover dense screens in the render target gate
- Light Praça HD at night
- Turn off the lens colour fringe in Praça HD
- Give Praça HD a morning and a late afternoon
- Stop Praça HD leaves from mirroring the sun
- Replace the block figures of Praça HD with a sculpture
- Count only network requests in the boot budget
- Ask for the login options once per visit
- Reuse the loaded audio manifest in the menu music
- Load the privacy runtime under one URL
- Load the home map poster under one URL
- Link the map preview stylesheet once
- Document the closed trigger hand
- Measure the trigger hand in the lobby
- Measure the trigger hand against the approved plate
- Close the trigger hand around the rifle grip
- Smooth world edges with a multisampled target
- Lighten the stone of the Justice statue in Praça HD
- Darken the far forest of Praça HD
- Mark the Praça HD map limit with railings
- Edge the Praça HD lawns with kerb, dirt and grass
- Repaint Praça HD granite, palm bark and palm neck
- Bend the stone fans of the Praça HD pavement
- Keep stone slabs one size on Praça HD pieces
- Announce the shader patch mutant of the Praça HD gate
- Build Praça HD piece paths as one template
- Fix the bot draw in the third-person body gauge
- Slim the capture ring in Praça HD
- Open the glass and polish the floor of the Praça HD halls
- Bounce plaza light onto Praça HD ceilings
- Let the dropped magazine clause fail without the new pose
- Compare the reload outline with a full breath
- Restore two gauge mutants after the new reload
- Aim the lobby mutants at the new hand shapes
- Document the standing reload
- Measure the reload against the approved clip
- Rebuild the standing reload around the shoulder
- Compare the reload with a full standing breath
- Drop the empty magazine away from the hand
- Keep the spine upright while reloading
- Show the pistol grip below the right hand
- Wrap the left hand around the magazine
- Bow the head and trunk over the rifle to reload
- Drop the old magazine and pull a new one
- Keep one flag hook in Praça HD
- Name the Praça HD piece files in full
- Record where the Praça HD small props come from
- Wear in the Praça HD floor
- Add the art for Praça HD street wear
- Match the Praça HD floor to the concept
- Keep Praça HD trees out of the card level
- Keep shaded stone in Praça HD neutral
- Cover all of Praça HD with sun shadow
- Dress Praça HD with its finished pieces
- Move the Praça HD flag and flame
- Reflect the square in the Praça HD pools
- Draw Praça HD trees by distance
- Lay the Praça HD stone floor
- Load the Praça HD pieces on demand
- Add the Praça HD material kit
- Add the Praça HD models
- List the new Brasília HD walls as granite walls
- Give Praça HD its own morning sky
- Aim the lobby mutant at the merged preload
- Let a map set its bloom threshold
- Let a map light its sky like the scene
- Fail any text copied as its own translation
- Ask every red self-test case for its scoreboard
- Let the drift clause fail without the new pose
- Keep Brasília HD flag poles under the roof
- Cap the Brasília HD sight lines above 120 m
- Require Brasília HD flag paths off the centre
- Add six walls against Brasília HD long shots
- Add two walls on the Brasília HD centre line
- Put one Brasília HD flag on each route
- Sweep the Brasília HD dug areas in the gate
- Close the slits beside the Casa de Chá stairs
- Start the Brasília HD bot graph at a spawn
- Put the Brasília HD birds in the palm groves
- Teach the launch race gate about the new camera
- Measure Brasília HD in the map invariants
- Pose the retargeted body from one place
- Count the new map module in the docs
- Stop a 15 ms deadline from failing the fauna test
- Cover Brasília HD in packs without its ambience
- Give Brasília HD wind and birds
- Turn the lazy leg import static in the mutant
- Wait for the leg module only with the mandrake
- Give the arm back to the clip on every frame
- Run the Brasília HD gate in the map suites
- Add the Brasília HD map gate
- Register Brasília HD as a parked map
- Build the grey Brasília HD map from its place table
- Add the place table for Brasília HD
- Add the plan A massing fixture for Brasília HD
- Keep the open chat off the crosshair in small windows
- Fail when a page text has no English version
- Translate the game page texts that stayed Portuguese
- Measure the lobby grip in CI
- Grip the lobby rifle like the match does
- Describe the sprint clauses and the lazy module
- Keep the running elbow out of the vest
- Document the single hip offset of the sprint
- Turn the shoulders against the legs in the sprint
- Keep the sprinting body on one smooth wave
- Document the own-body arm rotation
- Show the rifle to the player who holds it
- Run the lobby wiring inside the reconnect gate
- List the aim clauses in the harness README
- Seat the stock in the shoulder while aiming
- Square the aim pose to the target
- Document when the rifle reaches the shoulder
- Raise the rifle to the eye in five frames
- Stop reconnect from opening a second connection
- Bring the online chat gate back to the current game
- Give the boot gauge the URL parameters it now reads
- Repair the texture upgrade gate and take it off the debt list
- Repair the texture sampler gate and take it off the debt list
- Aim the side label mutant at the current code
- Repair the first character gate and take it off the debt list
- Repair the launch race gate and take it off the debt list
- Aim the reconnect smoke mutant at the lobby
- Seat the weapon gate's online match in the lobby
- Measure the third-person camera framing in CI
- Add the wide third-person camera behind a flag
- Keep the lobby character while account data arrives
- Stop the lobby pose from jumping for one frame
- Read the lobby in two more page gates
- Move the online lobby out of main.js
- Move the shot effects out of game.js
- Ask the cloud where the smoke is in its gate
- Stop leaking workerd from the eval server
- Move the grenades out of game.js
- Skip the pass popup when joining by invite
- Count the new HUD clause in the invariants
- Run the first person pose gate in CI
- Rest the left arm while holding a grenade
- Give the mutant proof check room on a busy machine
- Keep one element per weapon slot in the HUD
- Teach the presence gate about active authored weapons
- Give the grenade its own lens in first person
- Read the Shift rule from every game module
- Serve the current viewmodels in PR previews
- Pin the resolution while the smoke gate measures
- Fall back to npm for ffprobe when apt is down
- Show the equipped grenade in the ammo panel
- Give the sertão pause gate the touch object
- Keep the hand shapes off the shared body mesh
- Require step 1 for the rifle posture
- Move the menu music out of main.js
- Drop inherited Git variables in the push hook
- Keep the PR mutant list inside the runner
- Warn when the rifle clips fail to load
- Match the exact clause in the posture self-test
- Version the rifle clip pack for the asset cache
- Point the comments at movimento.js
- Move the player movement out of game.js
- Move the touch controls out of game.js
- Run the rifle posture gate in CI
- Keep the rifle posture behind a switch
- Split the porte constants comment block
- Read the held keys in the controls panel test
- Fail when a method leaves the conflict table
- Index every module of Game in ARCH.md
- Keep the runner alive outside a package folder
- Document the weapon-in-hand rifle proof
- Fail when a weapon has no kill feed art
- Ask the kill feed icon itself which art it shows
- Play a seeded match with touch controls
- Let the porte switch cover the whole cast
- Raise the arms without a jerk before aiming
- Gate the reload, sprint, aim and hand poses
- Put the index finger on the trigger when aiming
- Rest the cheek on the stock while aiming
- Level the face of the porte character
- Carry the magazine in the left hand while reloading
- Split the loose magazine out of the rifle mesh
- Compose the rifle clips from the approved boards
- Script the rifle reload beats in one table
- Move the closed-hand shapes to their own module
- Require the pages to say what Shift does
- Document when a PR proves a gate again
- Gate the mutant selection
- Hand the diff's mutant list to the staging PR jobs
- Let the runner skip mutants the diff cannot reach
- Gate what the pages say about Shift
- Say that Shift walks quietly
- Gate the hip lag on every map heading
- Unwind the hip lag across 180 degrees
- Swap the lot condition in the mutant instead of adding one
- Write the grenade slot rules without :is()
- Run the grenade icon test in the HUD suite
- Read the camera key from the controls panel
- Stop the test lots when their run is cancelled
- Reattach the far-magazine mutant
- Stop the low idle from drifting sideways
- Check the smoke relief and density
- Give the grenade smoke a billowy shape
- Time the magazine hand to the reload beats
- Close the mandrake's hands on the AK
- Give the mandrake a sprint and a low idle
- Let the mandrake's AK follow the hand clip
- Measure how the mandrake holds the AK
- Add the rifle carry clip pack
- Check that the three grenade icons differ
- Show each grenade with its own picture
- Render the three grenades for the HUD
- Check the grenade smoke for square edges
- Check the place of the money in the HUD
- Give the money its own row above the weapons
- Keep ambient occlusion off the grenade smoke
- Check that no loose key shows in the HUD
- Remove the key strip from the HUD
- List every key in the controls panel
- Run the elbow check in the fast gate
- Give the skins' support arm enough solver passes
- Stop pinning the skins' gun hand to its idle spot
- Hold the approved skins to the elbow check
- Add the elbow check command
- Measure where the third-person elbow points
- Remember friend requests for the whole visit
- Clear the last-minute clock alert after Capture
- Play the damage tick on the side of the shot
- Check only the branch's own files before a push
- Name functions in the weapon matrix, not lines
- Give the foregrips table a layer
- Let a comment move files without being new
- Keep the grenade icons on the touch bar
- Drop two unused faction imports from game.js
- Move the bot brain out of game.js
- Move how the bot aims and fires out of game.js
- Move the bot routes out of game.js
- Move the bot numbers out of game.js
- Let the other mutant gates use the same helper
- Count a CI step as run only when a line runs it
- Reserve the test server port out of reach
- Bound the ffmpeg install in CI
- Start smoke-cf after smoke
- Let the escort gates find game code wherever it lives
- Move the radio log out of game.js
- Check the weapon menu in a match without the flag
- Say where the select-screen ceiling lives
- Refreeze the select-screen stretch for the new grip
- Tell listeners what the match rules decided
- Fail when a match is launched without its HUD
- Move the damage arc out of game.js
- Move the scoreboard out of game.js
- Move the status HUD out of game.js
- Move the flag strip out of game.js
- Move the weapon slots out of game.js
- Move the killfeed out of game.js
- Move the radar out of game.js
- Hand the HUD to the gates that read it
- Let whoever launches the match build its HUD
- Rest the P90 support hand ahead of its front loop
- Compare what the HUD shows between two commits
- Close three ways around the page rule
- Prove the arm jump gate with the awp
- Refresh the burst gate's locomotion reference
- Run the support hand gate in fast suite and CI
- Aim the support hand at the measured palm point
- Generate a support palm point per long weapon
- Measure where the support hand is sent on long guns
- Let the character runtime swap a module source
- Fail the comparison when the base cannot be used
- Play the proof matches once for every mutant
- Skip the comparison against an unseeded base
- Show why a compared match crashed
- Fail the badge mutant when the harness breaks
- Keep slow checks out of the pre-push hook
- Run the viewmodel swap gate in the browser workflow
- Keep CHROME_BIN out of the GPU mode test
- Reject new imports across game layers
- Decide the layers of the game modules
- Hold refactor branches to identical matches
- Compare the same matches between two commits
- Play a scripted player in the seeded matches
- List the boot budget check as a browser step
- Install ffprobe for the hook-only checks
- Show the failing subtest in the runner output
- Keep a wide nick clear of the badge avatar
- Measure nick cards with the production renderer
- Load weapons after the headless three bridge
- Freeze the rejected surface finish as a fixture
- Prove that visuals cannot change a match
- Give match rules their own random stream
- Split the pass browser gate into three jobs
- Guard the job that runs hook-only checks
- Run hook-only checks in the pull request workflow
- Drop the deadline only from the held shop request
- Keep the held shop reply alive in the passe browser check
- Move the svgo chain to the patched domutils
- Accept the baked walk1h for esquerdomacho
- Let the owner accept a baked state kept for stretch
- Keep padati and raul on their pre-import idle1h
- Accept select-mount stretch as a baked-state veto
- Expose select-mount as an npm gate
- Keep the HD kit when the reveal has no frame sample
- Prove the CTF flag cutout gate against the mutated source
- Give esquerdomacho the one-hand locomotion of his peers
- Keep Tiradentes shoulder deformation within the pose budget
- fix: clear Tiradentes carbine stock from the right arm
- Adjust Tiradentes third-person carbine support target
- Cover empty extraction errors and invalid E1 counts
- Reject declared E1 diagnostic errors and incomplete summaries
- Reject incomplete Escadao E1 diagnostic evidence
- Fix occlusion probe game initialization
- Exercise Escadao E1 availability checks independently
- Harden Escadao E1 availability checks
- Restore the shared-profile login prompt mutant
- Fix login prompt wiring check for scenario guard
- Keep reload mutation metadata in the gate
- fix: report reload clips with unverifiable files
- Verify raycast recovery and exported sky lifecycle
- Fix HD scenery diagnostics and sky visibility
- fix(corrego): texture ripa and fine concrete with catalog albedos
- fix(hd-512): take the source universe from a committed inventory
- chore(assets): add the 512 px variant of every HD kit texture
- feat(hd-kit): add the degrau ladder and the ?hd=1 4 s cap fix
- fix(hd-kit): prepare Lajes cube reflection programs asynchronously
- Isolate the orphan waypoint mutation
- fix: medir a folga e a falha de tanques pelos módulos reais
- Run navigation in PR CI and mutate the runtime graph at its source
- fix(ctf): discard transparent flag cutouts instead of drawing them black
- Trim the remaining HD invariant comments
- Keep the HD cable clearance comment within the budget
- Retry transient HTTP 500 responses in staging verification
- docs(personagens): state the gate's real scope, coverage and exception rules
- fix(eval): tie the nanica exception to the pinned pack and to what is documented
- fix(eval): a missing pinned pack is not a green gate
- fix(eval): verify the whole pack inventory, as the contract announces
- Fix the two [major] findings from the PR #1578 review
- chore(eval): make the navmesh gate self-checking in CI
- fix(maps): keep every Ferro Velho waypoint on a routable path
- feat(personagens): close the reload-clip contract for the whole cast
- chore(assets): add the 512 px variant of every HD kit texture
- feat(hd-kit): add the degrau ladder and the ?hd=1 4 s cap fix
- Drop the unused HD1 _512 texture variants from the Corrego kit
- Add the Corrego HD1 kit behind the ?hd=1 flag (bench arm K, no P1)
- Paint the Piscina bench seat stripe from the atlas
- Drop the 35 min timeout exemption from the reguas-e-site shards
- Follow the reguas-e-site rename in the workflow security selftest
- Cover light strip on Piscina bench tops
- Shard the two slowest pr-fast jobs to shorten the critical path
- Drop meshes under the game camera in the VM ruler
- Require TPR1b in the TP burst fade mutant
- Count only default-scene meshes in the VM ruler
- Refresh the TP burst ruler's locomotion reference
- Project the VM ruler with the game's camera
- Tie the VM frame key to the measured pack
- Require a perspective camera in measured VM packs
- Add a buried-phalanx mutant to the PG11 ruler
- Rebake viewmodel ruler scoreboards for the M92
- Resolve offline VM frames with authoredFrameFor
- Restore measured hip pose on the factory M92
- Finish the stale load last in the reopen check
- Reopen the showcase during a load in the check
- Require the canvas after a hidden-tab load in the check
- Require no model spin under reduced motion in the check
- Load the showcase in a hidden tab in the check
- Detach the canvas on remove in the showcase check
- Simulate both motion preferences in the showcase check
- Require the stage canvas on its host in the check
- Drive the showcase check through the stage's own clock
- Measure the drawn bone matrices in the showcase check
- Require visible meshes in the showcase scene
- Finish the Penitenciária north stretch
- Require a drawn frame per tick in the showcase check
- Measure the showcase after the reveal and one loop
- Refuse a second stage load in the check process
- Require a running CoinSpin at the end of the coin check
- Drive the stage's own animation loop in the check
- Load the stage check's three from the vendor copy
- Measure the showcase stage with the real mixer
- Require the showcase stage to use the clip selector
- Check that every skin showcase clip moves
- Skip a static showroom clip in the skin showcase
- Shorten the backpedal oracle comment to two lines
- Count Flávio leg frames only when both weights pass
- Require applied leg weight in the Flávio check
- Restart a pair loop whose fade already reached zero
- Restart a loop whose fade already reached zero
- Read nominal leg weight in the Flávio legs check
- Call mixer.update once in the controller step
- Gate short taps and starts on leg weight
- Rescale leg weights so they always sum to 1
- Keep phase when a loop returns through _to()
- Reject a zero-length pilot strafe clip
- Carry the effective weight to the pilot action
- Shorten the outgoing fade comment to two lines
- Hand the shared strafe slot to the pilot action
- Swap the pilot strafe below a small weight
- Swap in the pilot strafe only when no strafe plays
- Run the strafe self-test cases in parallel
- Shorten the flick and diagonal settling runs
- Check that assetUrl() requests the mapped revision
- Expect the pilot revision from the GLB bytes
- Check the strafe side on diagonal movement
- Check the strafe stride over the whole 20 s run
- Keep phase when a strafe side returns mid-fade
- Require a valid round count in every scenario entry
- Keep repeated keys in order on the app landing link
- Keep campaign attribution on a cleaned scenario link
- Always add jogo=1 to a cleaned scenario link
- Clean the scenario link before the first page script
- Keep jogo=1 on a cleaned scenario link
- Serve the pilot strafe only at its content revision
- Check the side-switch fade on every frame
- Fail the strafe clock when the loop can end
- Require matching interpolation in the strafe clip pin
- Regenerate the architecture index
- Run the palm identity rejection modes in eval:art-002
- Regenerate the weapon matrix after the scenario moves
- Measure spawn colliders with open map bounds
- Return to the root path when leaving a scenario
- Strip tuning parameters from a scenario link
- Move the scenario table to its own module
- Regenerate the weapon matrix after the scenario guards
- Fail the spawn check on any single pushing collider
- Keep the scenario shop on when the link has economia=0
- Keep the scenario difficulty when the link has diff
- Drop hub screen keys when leaving the scenario
- Bind the pilot strafe clip by its side name
- Check the fade when the strafe changes side
- Pin the strafe clip duration with its tracks
- Measure strafe phase from the leg pose each frame
- Bound the diagonal control by the collision band
- Hide the legacy shortcut bar inside the scenario
- Regenerate the weapon matrix after the ctf guard
- Keep the scenario in rounds when the link has ctf=1
- Let the eval harness boot a game with a scenario
- Run the ART-002 gate in pr-fast
- Pin the pilot strafe clips instead of windowing them
- Require the diagonal control to carry its collider
- Drop the screen parameter when leaving the scenario
- Regenerate the weapon matrix after the switch guard
- Keep the scenario on its side when M is pressed
- Move the strafe mutant sweep into its own self-test
- Run the strafe gate across cadences in estados3p
- Measure strafe direction on the clip, cycle by cycle
- Self-test the scenario spawn check in child runs
- Regenerate the weapon matrix after the rounds helper
- Drop the auto launch when leaving the scenario
- Give the VS card the game's scenario round count
- Keep the saved character on a scenario team switch
- Check the scenario point with the game's own collision
- Anchor the strafe direction to a fixed side
- Measure strafe direction independent of phase
- Check the scenario point is free on the Piscina
- Give the scenario bot the scenario weapon
- Show the sanitized scenario rounds on the VS card
- Keep the scenario out of offline CTF and arena
- Repeat the scenario on restart and rematch
- Give the roster fixture the new launch globals
- Fail the strafe check on swapped pilot sides
- Regenerate the weapon matrix line references
- Keep the sanitizeRounds line UIR33 pins
- Keep the boot ready marker inside the PAUSA5 window
- Bind mode-check map contracts to the launch map
- Pass scenario rounds through sanitizeRounds
- Keep the profile boot line runnable outside the module
- Show the scenario camera in the pause selector
- End the scenario on Back in the legacy home
- Fail the strafe check on a pilot copied from shared
- Choose a stable opponent for the scenario
- Check scenario character persistence separately
- Keep extracted boot checks compatible
- Preserve character selection at scenario boot
- Reload after leaving the scenario
- Preserve saved map during scenario boot
- Apply the selected pause camera
- Use scenario roster instead of saved pins
- Assert each strafe mutant fails for its reason
- Log the unverified body fallback
- Fade outgoing locomotion without changing base weight
- Read scenario rounds from the scenario entry
- Keep camera toggles inside the scenario match
- Verify scenario postprocessing shutdown
- Exercise captured mode in contract checks
- Keep scenario overrides fixed during play
- Capture launch mode for roster and counter
- Restore postprocessing after scenario exit
- Keep scenario preferences live during matches
- Run eval:art-002 in the fast suite
- Follow the launch map in match start anchors
- Capture launch values inside _startGame
- Accept the launch map in the rounds anchor
- Follow let LEAN in the WebGL compat check
- Cover weak desktop preview restoration
- Guard captured state in extracted launch checks
- Stub hint lookup in launch race fixture
- Restore preview profile after scenario exit
- Restore menu selections after scenario exit
- Bind scenario launches to their selected map
- Report an unbound shared strafe clip clearly
- Fade outgoing locomotion from its current weight
- Follow let MOBILE_AUTO in the perfilmobile mutant
- Keep splash dismissal self-contained for checks
- Show scenario hint only for an applied scenario
- Keep scenario launch option self-contained for checks
- Fix scenario session isolation and boot compatibility
- Fix independent pilot strafe loading
- Replace local paths in the ART-002 report
- Record final ART-002 grip findings
- Record rejected grip orientation experiment
- Refresh generated weapon matrix anchors
- Record rejected palm fit experiment
- Keep boot prompt skip safe for the equip route check
- Verify legacy body identity for palm fits
- Keep scenario round cap out of the roundsMax expression
- Fix pool passage collision and lighting
- Record ART-002 rebase and grip diagnosis
- Record ART-002 second-round evidence
- Record remaining grip and gate evidence
- Fix Esquerdomacho AK lateral posture
- Keep compat quality expression literal in settings save
- Polish pool passage materials and lighting
- Keep pool passage adjustments local
- Improve pool passage lighting and details
- Improve pool locker room passage
- Preload scenario weapon on touch devices
- Preserve normal weapon selection
- Refresh generated architecture index
- Add repeatable pool scenario link
- test: refresh merged viewmodel scoreboards
- test(qa): refresh both complete viewmodel image scoreboards
- test(qa): liga o contrato de manifesto assado e seus mutantes
- test(qa): liga a régua de cache por template ao fluxo npm
- fix(qa): alinha portões ao cache por template e ao Playwright local
- fix(qa): usa Playwright do projeto no palco e no lobby
- fix(qa): preserva sinais do pai e encerra servidor pelo canal privado
- fix(telemetry): recover coherent crash provenance handling
- fix(qa): fecha posse e cancelamento dos servidores de avaliação
- fix(qa): mede a paleta exportada pelo módulo real
- fix(qa): recupera temporários privados dos hooks em TMPDIR
- fix(qa): recupera dependência do sampler na fixture isolada
- fix(qa): recupera boot com posse do servidor de avaliação
- Preserve equals signs in bake manifest paths
- Forward the bake manifest through clip assembly
- fix(piscina): recover basin ramp coverage and joint checks
- fix: isola perfil de torso por template GLB
- fix: encaminha manifest do client à família assada
- fix(bots): usa olho físico do jogador em percepção e combate
- Require behavioral failures for roster selection mutants
- fix(perfil): recupera seleção efetiva de skin e escopo v3
- fix(entrada): recupera leitura do intro por dialog.open
- fix(mp): recupera roster da sessão capturada no lançamento
- fix(test): include runtime dependencies in isolated fixtures
- test(net): expect the remote strafe sign the clips use
- ci: serve dist/client no gauntlet-captura com fail-closed
- Make the color crop test tell the views apart
- Scale the line-art view to the color image size
- Reproduce blueprint-check crash on smaller color
- Error simples no começo da mensagem deixa de separar a família do crash
- ci: run pistol rotation and burst jump checks
- Rejeição com Error de outro realm deixa de abrir uma segunda família no watchdog
- Splash confere o intro do Javaporcos por .open, sem o :modal que navegador antigo não entende
- Boca fechada da ficha vale só pra coluna neutra da prancha de expressões
- Run the pistol arm and draw checks in the fast suite
- Save the arm pose from before the draw swing
- Measure the pistol draw swing against a twin that does not draw
- Drop the solved Ancap entry from the posture debt
- Judge the standing support hand by the 2 cm ceiling
- Keep the arm restore safe on bodies without arm bones
- Restore one-handed arm poses before animation
- Restore right arm pose before animation
- Preserve legacy refusal at cutover and emit once per document
- Check the raw directory the generator itself declares
- Run browser routing regression in Operation checks
- Replace reused checker outputs by rename instead of truncating
- Check the generator raw directory and use per-run raw names
- Verify guest entry preserves browser consent
- Exercise a legacy grant after migration
- Keep account login consent explicit
- Isolate migrated privacy choices from legacy tabs
- Refuse symlinked blueprint destinations and write to private directories
- Isolate blueprint test outputs and never overwrite a receipt
- docs: inventario de evals com reprovacoes da janela de 30 dias
- Require an approved line sheet before paid upper-layer sheets
- Confine blueprint output paths to their target directories
- Cover roster fallback without equipped skin
- Fix selected roster skin for pass fallback
- Blend the UPA floor overlay after converting to linear
- Resolve the image generator path from the blueprint tool
- Scope profile medal animation to v3
- Fix profile border color transitions
- Fix roster skin selection invariant
- Sample the new UPA textures at 4x anisotropy
- Regenerate weapon matrix source anchors
- Exercise the werewolf hand guard with the dedicated rig
- Give the UPA terrazzo, a hospital wall band and ceiling tiles
- Give the UPA rulers the grid collide helper
- Identify the current pass level
- Align pass progress with its label
- Add character blueprint sheet prompts and P1 check
- Add blueprint fichas for Tiradentes and Corisco
- Improve pass readability on narrow screens
- Defer the Metal gate on Linux pre-push
- Select surface floor baseline by platform
- Record Linux x64 surface floor baseline
- Derive horde test expectations from the schedule
- Run the Node guard before evals measure
- Restore published release history in the changelog
- Add a fail-closed Node version guard for evals
- Require native Linux GPU evidence for browser gates
- Derive horde wave labels from the schedule
- Validate Linux gates on accelerated AMD Vulkan
- Support Linux Chromium for Operation Flavio gates
- Fix timed horde wave progression
- fix: honor latest privacy intent during entry
- test: reject retired privacy mutants
- fix: preserve unknown consent in session cleanup
- fix: serialize privacy decisions across tabs
- fix: restore local privacy state after mobile QA
- fix: retain unsaved page refusal locally
- fix: commit privacy choices in one record
- fix: respect effective privacy choices across tabs
- Report Lajes floor spacing as unmeasured
- Check every Lajes height gap
- Corrige a régua do relógio da escolta
- Report HD kit loading failures
- Documenta em português a retomada do cronômetro
- Match the lab guard to deployed entry points
- fix: keep privacy choices consistent across tabs
- Usa tempo real no cronômetro de Javaporcos
- Parse actual module references in the lab ruler
- fix: handle blocked privacy storage and verify worker routing
- test: run privacy browser fixture in CI
- test: cover normalized HTTPS origins
- fix: require explicit page-view consent
- Retry classify when its base moves
- Corrige aviso de queda na disputa tripla
- Pin Lajes scale exceptions to staging baseline
- fix: describe usage processor without provider name
- Fix Lajes scale mutation verification
- test: serve neutral usage script in ops fixture
- fix: limit usage requests before reading bodies
- docs: keep usage configuration in a runbook
- test: expose Chupa contact diagnostic
- test: fail when Chupa Studio pack is missing
- fix: place Chupa support hand on AK handguard
- test: measure Chupa support against AK handguard
- Corrige resultado da disputa de três times
- Sample Chupa support target independently of 3P fit
- Lower Chupa preview support away from face
- Restore weapon mount when leaving Chupa pose
- Prototype diagonal AK carry for Chupa preview
- Restore Chupa grip before emote or death
- Lower Chupa preview weapon target
- Prototype Chupa preview grip alignment
- Prototype Chupa-Cabra palm attachment
- fix: serve optional usage from the site origin
- fix(eval): make boot-waterfall own its default server
- Follow real imports in the lab ruler
- Catch direct position writes in the lab ruler
- HUD da invasão mostra FALTAM N só com os bichos por nascer
- fix(eval): accept readiness only after the child binds the port
- Load the HD bench as a console script
- Run the lab ruler in the fast suite and pr-fast
- Add a ruler against lab modules in public/js
- Move the HD capture bench out of public/js
- Attest the live base instead of the frozen PR base
- Make attestation emit injectable for selftests
- Cláusula da última onda usa a horda do modo
- fix(eval): start boot-waterfall's server on the BASE port
- Régua de ondas do Javaporco mede a horda do modo
- Card da caça no lobby avisa 8 ondas e ~12 min
- Resumo do preset avisa 8 ondas e ~12 min
- Intro da invasão avisa que são 8 ondas
- Resultado da invasão diz a onda em que o time caiu
- HUD da invasão mostra ONDA x/8 e avisa a última
- Última onda fecha no relógio com bichos por nascer
- Disputa tripla decide o vencedor ao fim da 8ª onda
- Invasão solo passa o teto de ondas das regras à horda
- Menu da invasão traz 8 ONDAS como fim padrão
- Regras da invasão solo fecham em 8 ondas por padrão
- test(eval): re-measure the viewmodel rulers scoreboard
- ci(portao): trigger on the shared eval boot helper
- fix(eval): wait for the eval server with one boot deadline
- Jogo descartado para de atualizar enquanto a próxima partida carrega
- Beacon da Cloudflare volta a ser script clássico pra não derrubar o importmap no Firefox
- test: wait for the selected character model in web smoke
- fix: start the preview request on hover
- fix: keep the weapon catalogue out of character hover
- fix: show character previews without waiting for the roster
- fix(eval): url-assinada lê também o blob preparado no índice
- fix(eval): url-assinada varre arquivo de qualquer tamanho
- Revert "ci(automerge): use PAT for sweep list-open"
- Revert "fix(ci): allow sweep job in WSEC2 automerge check"
- ci(security): régua url-assinada barra link pré-assinado de CDN versionado
- fix(ci): allow sweep job in WSEC2 automerge check
- fix(crash): agrupa a issue pela família do crash
- Kit HD: texHD dá o caminho inteiro da textura e pbrTex o aceita
- Sertão HD: remove dry_ground_rocks_normal.webp, que nenhum código lê
- Load the Sertão HD kit only when ?hd=1 is set
- Escadão HD: horizonte de mata e casario sem low-poly, roupas de varal com caimento, mercearia viva, piso do mirante e paredes com máscara macro (parte Sertão de 54c1dd33f)
- Kits HD de Córrego e Escadão + Lajes r7 (lane mapas/cenários) (parte Sertão de 69f10eabf)
- Restore close-range relief on Sertão walls
- Whitewash the Sertão chapel under an amber sky
- Fade Sertão door paints and make wall signs legible
- Trim Sertão HD kit comments to the two-line budget
- Add the HD capture bench for fixed camera poses
- Add CC0 PBR textures for the Sertão HD kit
- Add the Sertão HD graphics kit behind ?hd=1
- ci(automerge): use PAT for sweep list-open
- fix: keep the shot fade when the player stops moving
- fix: preserve third-person stride through shot reactions
- docs: document how to measure CI timings
- test: observe the taxi before its screenshot returns
- fix: pass boarding diagnostics to the timeline fixture
- fix: wait for boot response events without polling Ego
- test: amostra o táxi antes da captura da cinemática
- fix(eval): mede a escolta em tempo simulado
- fix(eval): mede a escolta em tempo simulado
- fix: traduz comentários novos do equipamento
- docs: Translate the Reborn camera comment
- test: Run the boot budget gate in Ego
- test: Run the boot budget gate in Ego
- test: Run the six-view lobby gate in Ego
- test: Run the escort and viewmodel gates in Ego
- test: Run the six-view lobby gate in Ego
- test: Run the escort and viewmodel gates in Ego
- Keep roster equipment in click order
- Keep Reborn death camera unchanged
- Improve Reborn third-person framing
- Roster do multiplayer usa a sessão do lançamento, não a que pode ter caído no meio
- Cláusula de malha cruzando o piso com o pé plantado, registrada como dívida da #1117
- Lobisomem com ?hands=1 fica só com a arma, sem a mão grande do rig compartilhado
- Régua de escala das casas do Lajes, medida contra a receita da V4
- Pontes do Xunlei e o addEL_hook injetado contam como erro externo no cliente
- Keep posture measurements available on Chrome 151 (#1937)
- Keep one quality check per line in the suite definitions (#1939)
- Run the Cloudflare smoke test after publishing the preview (#1938)

## [2.1.0-alpha.160] — 2026-11-28

### Mudado
- hotfix: attest the live base so classify survives staging pushes (#1488)
- Attest the live base instead of the frozen PR base
- Make attestation emit injectable for selftests

## [2.1.0-alpha.159] — 2026-11-28

### Mudado
- fix: keep the import map in Firefox and stop updating a disposed game (#1477)
- Jogo descartado para de atualizar enquanto a próxima partida carrega
- Beacon da Cloudflare volta a ser script clássico pra não derrubar o importmap no Firefox

## [2.1.0-alpha.158] — 2026-11-27

### Mudado
- ci: drive monitoring cron from a Cloudflare Worker (vigia-cron), keep GitHub schedule as fallback (#1403)
- Derive or ratchet the exact-count gates that fail unrelated PRs (#1404)
- ci: native auto-merge with politica-merge status, drop dead deploy-prod and skipped bot runs (#1387)
- fix(passe): stop the signup invite from reopening behind the pass login invite (portao-passe flake) (#1399)
- fix(ci): stabilize pre-push budgets and Cloudflare release gates (#1422)
- fix(ranking): validate portrait fallback and counter cache on staging (#1438)
- release: daily batch 2026-11-18 (#1424)
- fix(crash): group crash issues by crash family (#1460)
- fix(crash): agrupa a issue pela família do crash
- fix(ranking): keep portrait selection on the server
- fix(ranking): send the available portrait catalog
- fix(cache): isolate public counter entries for rollback
- fix(ranking): keep avatars visible during image loading
- fix(ci): remove waivers for the withdrawn picomatch advisory
- test(ranking): load portrait assets in profile fixtures
- test(routing): use health as the direct route in the geo check
- fix(ranking): serve character avatars and cache public counters
- fix(ci): keep lobby browser gate within deadline
- fix(ci): preserve poster loads outside menu boot
- test(passe): count only invite decisions that follow the held /api/treta
- fix(ci): evaluate exported roster helpers in mythical gate
- fix(ci): expose viewmodel network mutants to consistency gate
- fix(ci): disarm auto-merge armed with a method other than merge commit
- ci(vigia-cron): publish the Worker only from main
- test(passe): register the invite decision listener before closing the prompt
- fix(ci): keep politica-merge pending for sensitive paths without human labels
- fix(ci): keep reconnect fixture inside CSP
- fix(ci): stabilize boot and dual dev servers
- fix(release): keep Cloudflare promotion authoritative
- fix(ci): stabilize browser budget and LOD gates
- ci(vigia-cron): prove dispatch permission with a real 204 before deploying
- fix(vigia-cron): bound each GitHub dispatch with a 10 s AbortSignal
- ci(vigia-cron): keep GitHub schedule as fallback, gate backend target on deploy
- ci(vigia-cron): pass Worker secrets as JSON on stdin
- ci(vigia-cron): run the cron contract test before deploying
- docs(ops): add vigia-cron runbook
- ci: deploy vigia-cron and drop GitHub schedule from prod-watch/ops-diag
- feat(ops): add vigia-cron Worker that dispatches monitoring workflows
- chore(assets): migrate asset inventory to v2
- docs(changelog): note derived exact-count gates
- fix(assets): migrate v1 inventory manifests in the generator
- fix(assets): bind inventory to reviewed orphans, ratchet known set
- test(eval): add frozen suite baseline fixture
- test(eval): ratchet migrated suite order instead of exact count
- fix(eval): derive AF7 call count from the parsed workflow
- fix(eval): measure contagens-pr against base drift
- fix(ci): leave open conversations to the native rule and survive disabled auto-merge
- fix(passe): keep the signup invite from reopening behind the pass login invite
- fix(ci): direct merge requires every target context present and green
- fix(ci): read PR metadata with the repository token in automerge
- fix(ci): require review-thread resolution rule before arming auto-merge
- test(ci): pin the real rules/branches response shape in the automerge selftest
- docs(arch): regenerate the game.js index for staging
- fix(scripts): restore five eval scripts lost in the #1378 merge
- docs: name cf-prod-deploy as the Worker production path
- ci: skip the automerge dispatch for closed pull requests
- ci: replace automerge polling with native GitHub auto-merge
- ci: decide politica-merge and native auto-merge in check_automerge
- ci: run pr-gates on pull requests to staging
- ci: drop bot triggers that only produce skipped runs
- ci: remove dead deploy-prod workflow

## [2.1.0-alpha.157] — 2026-11-22

### Mudado
- hotfix: use character avatars and cache public counters (#1437)
- fix(ranking): keep portrait selection on the server
- fix(ranking): send the available portrait catalog
- fix(cache): isolate public counter entries for rollback
- fix(ranking): keep avatars visible during image loading
- fix(ci): remove waivers for the withdrawn picomatch advisory
- test(ranking): load portrait assets in profile fixtures
- test(routing): use health as the direct route in the geo check
- fix(ranking): serve character avatars and cache public counters

## [2.1.0-alpha.156] — 2026-11-18

### Mudado
- fix(cf,eval): stop cross-request cache sharing in the Worker and retry transient viewmodel fetches in CI (#1415)
- fix(flavio): VIP is an extra body on side B, N human slots per side (#1414)
- Operação Flávio: queue, X-ray arch and luggage carts collide as drawn (#1416)
- test(smoke): node-drop fixture over HTTPS/WSS (dev now serves production CSP) (#1419)
- fix(eval): make the local pre-push green on Node 26 (#1418)
- fix(geo): forward player geo from request.cf in the API proxy (#1417)
- chore: sync main into staging before the 2026-11-18 release batch (#1420)
- release: batch 2026-11-18 (night): Operação Flávio fixes, Worker single-flight 500s, Node 26 pre-push, node-drop smoke (#1421)
- test(smoke): node-drop fixture over HTTPS/WSS on every base
- fix(operacao-flavio): solid-props check covers the procedural fallback
- fix(geo): forward player geo from request.cf in the API proxy
- fix(operacao-flavio): queue, arch and luggage carts collide as drawn
- fix(bots): regroup route starts at its exit node and stops at waypoints
- docs(changelog): local pre-push green on Node 26
- docs(weapons): regenerate matrix anchors
- fix(eval): vm-serving SP3 measures the Cloudflare serving path
- chore(docs): regenerate derived blocks (autofix)
- fix(eval): retry transient failures in the published viewmodel fixture
- fix(cf): stop sharing a request's Response and lifetime across cache waiters
- fix(flavio): VIP is an extra body on side B, N human slots per side
- fix(eval): run the Node22-pinned glove-origin gate under an installed Node 22
- fix(eval): move tp-drip loader to module.registerHooks
- test: pin TAP reporter for self-spawned mutant runs

## [2.1.0-alpha.155] — 2026-11-17

### Mudado
- hotfix: keep static files out of the paid Cloudflare Worker path (#1411)
- chore(cf): phase 6 — remove Vercel from deploy path (#1405)
- release: batch 2026-11-18 — fase 6 (Vercel fora do deploy), workerd 11-17, MP smoke-cf verde (#1412)
- fix(cf): override workerd to 1.20261117.1 tree-wide
- fix(cf): upgrade wrangler instead of lowering compatibility_date
- chore: retrigger pr-fast
- fix(ci): scope RANKING_ON export to rotas-check only
- fix(cf): CI mirrors production RANKING_ON for the dist rulers
- docs(changelog): static files out of the Worker
- feat(cf): ship authored viewmodels as static assets fetched from R2 at deploy
- fix(cf): keep static files out of the paid Worker path
- fix(cf): lower compatibility_date to what the pinned workerd supports
- chore: retrigger pr-fast on post-sync tree
- fix(cf): CFREF2 accepts release-train dispatch with production guard
- fix(cf): last vercel.json readers migrated to borda.json
- docs(ops): finish Cloudflare cutover references
- fix(release): dispatch Cloudflare for version bumps
- chore: retrigger pr-fast on synced tree
- Merge dependency hardening into Cloudflare phase 6
- chore: retrigger pr-fast
- fix(ci): rulers track the Vercel-less repo state
- fix(cf): dist-compartilhado builds CF-output compat mirror for SSR rulers
- fix(cf): enforce no-Vercel and edge gates
- fix(cf): worker.ts imports borda.json — build green with fixed adapter
- chore(docs): regenerate derived blocks (autofix)
- chore(cf): phase 6 — remove Vercel from deploy path

## [2.1.0-alpha.154] — 2026-11-17

### Mudado
- hotfix: keep static files out of the paid Cloudflare Worker path (#1411)
- docs(changelog): static files out of the Worker
- feat(cf): ship authored viewmodels as static assets fetched from R2 at deploy
- fix(cf): keep static files out of the paid Worker path

## [2.1.0-alpha.153] — 2026-11-17

### Mudado
- fix(ci): restore staging gates and keep root docs in English (#1395)
- chore: back-merge main (release 2.1.0-alpha.151) into staging (#1391)
- fix(ci): keep verbose gates measurable (#1389)
- docs(cf): record the production cutover to Workers (#1398)
- ci(pr-fast): same steps in 10 lots, lockfile node_modules cache, lean dist artifact (#1390)
- fix(anim3p): bots no longer glide with frozen legs (8-way pair restarted every frame) (#1400)
- fix(flavio): respawns no longer clip through a doorless wall and sink under the floor (#1401)
- fix(profile): stop flashing, show map thumbnails, honest solo badges, medal and rank dialogs, real character skins (#1393)
- feat(pass): 5×3 grid, 3D preview, level-up celebration, post-match XP, claim all and lobby badge (#1394)
- ci(gates): skip heavy browser gates on draft PRs, run them on ready_for_review (#1386)
- release: batch 2026-11-17 (pm): Operação Flávio bot fixes, battle pass UI, profile fixes (#1402)
- fix(deps): clear the 12 high production advisories blocking DEP1 (#1406)
- release: batch 2026-11-17 (evening): unblock DEP1 so the release train can tag (#1410)
- fix(deps): clear the 12 high production advisories blocking DEP1
- test(menuprops): the Praça menu backdrop skips menuDeferredProps
- test(perfil): surviving skin mutant exits 3, MS3 gets a partialPayload mutant
- test(passe-check): PS15 runs tp/passe-festa.js instead of reading it
- test(passe-browser): exact-module mutants that must apply, served-count verdict, tolerant waits
- test(perfil): AC3 mutant anchors to the new arena-hour derivation
- fix(perfil): submit-match sends the skin captured at match end, not the live one
- ci(smoke-cf): skip when cf-preview builds no preview, one shared site filter
- perf(boot): defer the optional Towner menu prop
- test(flavio): cover the pre-pack straight run and _to inheritance
- test(tpbackpedal): only clips entering a new 8-way pair restart
- fix(flavio): facade modules become wall skins, doors and alleys clear
- test(flavio): sweep every respawn point for floor, solids and exit route
- docs(changelog): bot legs animate again while moving
- fix(anim3p): keep locomotion clips alive across 8-way pair changes
- test(flavio): measure bot leg locomotion in the real Operação Flávio game
- docs(cf): record the production cutover to Workers on 2026-11-17
- docs: refresh the English contribution block
- fix(ci): keep verbose gates measurable
- test(netcodec): track current v10 default
- fix(passe-ui): account change drops the pending level-up and mission toasts
- fix(scripts): restore five eval scripts lost in the #1378 merge
- test(passe): régua do navegador não cai em mutante e PB13 mede sobreposição real
- fix(perfil): last-character card label in a footer band, face uncovered
- docs(gen-docs): generate the root README/AGENTS/CONTRIBUTING blocks in English
- test(perfil): vazio-vira-legado mutant follows the rewritten montar guard
- docs(arch): regenerate the game.js index for staging
- fix(scripts): restore five eval scripts lost in the #1378 merge
- docs(arch): regenerate the game.js index for staging
- docs(arch): regenerate the game.js index for staging
- test(perfil): ui-v3-perfil covers no-flash, map thumbs, medals, rank ladder and solo seal
- docs(quality-gates): describe the pr-fast lots, cache and lean dist
- ci(cache-limpeza): keep the node_modules cache of the current main lockfile
- ci(pr-fast): run the same steps in 10 lots with a lockfile cache and a lean dist
- fix(scripts): restore five eval scripts lost in the #1378 merge
- fix(scripts): restore five eval scripts lost in the #1378 merge
- test(passe-browser): drop the horizontal-scroll reset, allow --mutantes=ids
- docs(changelog): pass grid, 3D preview, claim-all, level-up and post-match XP
- test(passe-browser): level-10 account sessions PB12-PB18 with biting mutants
- fix(passe-ui): badge clear of the tab label, celebration without scrollbar, lock only on locked
- docs(quality-gates): document the draft-then-ready flow
- ci(prepush): map smoke-web.yml to the core suite
- ci(gates): skip heavy browser gates on draft PRs
- fix(perfil): keep the drawn profile attached while the same target re-renders
- fix(perfil): no flash on re-render, map thumbs, truthful solo seal, medals and rank modals
- fix(perfil): match event sends the character actually played and its skin
- feat(passe-ui): level-up overlay, mission toast, post-match XP and lobby badge
- style(passe): Treta Pop grid, hover lift, state glow, preview, celebration and badge
- feat(passe-ui): grid track, 3D reward preview and claim-all on the pass screen
- feat(passe): forced settle, per-account novelty diff and sequential claim-all

## [2.1.0-alpha.152] — 2026-11-17

### Mudado
- hotfix: read the private audio pack with wrangler's bucket/key object path (#1397)
- fix(eval): pin unversioned snapshot default to current v10 contract
- docs: keep generated contribution blocks in English
- docs(gen-docs): generate the root README/AGENTS/CONTRIBUTING blocks in English
- fix(scripts): restore five eval scripts lost in the #1378 merge
- docs: regenerate CONTRIBUTING blocks (stale on main since alpha.151)
- fix(cf): read the private audio pack with wrangler's bucket/key object path

## [2.1.0-alpha.151] — 2026-11-17

### Mudado
- feat(emotes): emotes de captura (capoeira, breakdance, gestos) por clipe de corpo inteiro (#1280)
- Production-ready Cloudflare Workers: private assets from R2, edge cache and deploy verification (staging) (#1378)
- fix(animation): select baked states per character body (#1279)
- feat(animation): ship third-person states and motion-capture emotes (#1268)
- release: batch 2026-11-17 — Cloudflare Workers, animation states, playtest fixes (#1385)
- test: harden multiplayer release gates
- fix: restore network prepush gates
- test(net): reject extra emote failures
- docs(animation): record finite reload clip
- fix(animation): finish authored reload once
- fix(test): track protocol v10 emote helper
- docs(mp): document objective rewards
- fix(mp): publish objective reward contract
- fix(test): inject protocol v10 catalog in harnesses
- fix(animation): complete merged harness routes
- fix(assets): refresh baked animation inventory
- feat(net): replicate captured emotes in protocol v10
- fix(cf): block stale queued promotions
- test(anim): verify blended strafe timing
- test(emotes): execute lazy driver initializers
- fix(cf): deploy every protected main SHA
- test(animation): reject duplicate baked-state vetoes
- fix(privacy): reuse pending beacon across choices
- fix(privacy): stop beacon without reloading flows
- fix(privacy): stop beacon after consent withdrawal
- fix(privacy): gate Cloudflare analytics by choice
- fix(netcode): decouple v9 emote ids from catalog
- fix(cf): harden edge cutover invariants
- fix(animacoes): restaurar clipes vetados da release
- fix(cf): correct R2 fetch and promotion arguments
- chore(animacoes): regenerar packs e catracas aprovados
- fix(animacoes): vetar regressao de rig nos estados
- fix(animacoes): encerrar recarga sem reiniciar clipe
- fix(ci): restore animation prepush gates
- fix(animation): preserve authored clips
- fix(animation): honor idle floor band
- fix(cf): validate R2 object before 304
- test(emotes): mutate silent pack failure
- fix(ci): wire animation packs into fast gates
- test(net): make local emote leak mutants causal
- fix(cf): require an etag for conditional cache hits
- fix(cf): preserve dynamic methods and cache 304s
- fix(cf): bypass assets for write methods
- fix(cf): trust only protected preview bases
- fix(cf): provision PR preview URLs
- fix(cf): promote exact candidate version
- fix(ci): isolate pre-push lock fixture
- fix(cf): enable candidate preview URLs
- docs(cf): document verified promotion
- fix(cf): verify versions before promotion
- fix(cf): restrict deploy refs before secrets
- fix(cf): consume private audio and route apex assets
- fix(cf): scope deploy secrets and verify R2 bytes
- fix(cf): allow wrangler.prod.toml at the root and repair the changelog line
- fix(eval): drive bot reload through real caller
- docs(changelog): keep the legacy host out of published text
- fix(cf): spell out eval:cfborda mutants for the MA1 announcement check
- feat(privacy): drop the Vercel Web Analytics loader
- style(cf): keep new comments within the two-line ceiling
- fix(eval): isolate procedural animation fallback
- fix(eval): keep deploy gates compatible with v9
- docs(eval): refresh architecture index
- fix(animation): connect third-person state callers
- fix(ci): validate legacy lock timestamp portability
- fix(ci): validate legacy lock process age
- fix(ci): isolate kernel lock from legacy path
- fix(ci): preserve writer credentials and lock ownership
- fix(docs): remove generated merge markers
- fix(ci): validate legacy lock timestamp portability
- fix(ci): validate legacy lock process age
- fix(ci): isolate kernel lock from legacy path
- fix(ci): preserve writer credentials and lock ownership
- fix(docs): remove generated merge markers
- fix(multiplayer): align remote strafe direction
- fix(eval): pin codec control to TAP output
- fix(eval): isolate procedural 3P fallback
- fix(emotes): surface mocap pack failures
- docs(cf): record phases 3-4 of the Vercel exit in the runbook and changelog
- feat(cf): read the private audio pack from R2 and verify every Workers deploy
- feat(cf): serve private viewmodels from R2 and cache s-maxage at the edge
- fix(assets): inventory baked animation sources
- fix(net): keep capture emotes local in v9
- fix(net): keep capture emotes local in v9
- test(net): restore namespace and transport proofs
- fix(animation): align remote lateral axis
- fix(net): freeze emote IDs in snapshot v9
- test(animation): fail closed on causal clauses and roster refs
- fix(animation): initialize pending ceremony state
- test(animacao): exige que o módulo sem pack não toque reload_rifle
- test(animacao): exige lateral do remoto do MP em m/s
- fix(animacao): granada pedida antes do pack toca quando ele chega
- fix(animacao): bot do single-player faz strafe para o lado certo
- test(emotes): mutante cobra a cláusula dele e o roster lê o raio do jogo
- fix(emotes): origem dos emotes sem travessão no title da roda
- fix(animacao): flinch volta ao overlay quando outro clipe toma o tronco
- test(animacao): mede os call sites dos estados extras no Game real
- fix(animacoes): veto de runtime exige régua existente e medição do lado ruim dela
- test(animacao): mede recarga e hit com clipe na partida viva
- test(animacao): prova que a cerimônia segura o corpo parado
- test(animacao): mede a recarga com clipe no contrato mundo
- test(animacao): exige strafe autoral no backpedal local
- docs(emotes): comentários do retarget cabem em duas linhas
- test(emotes): EMM11 cobra clipe no driver do lobby
- fix(animacao): exige strafe e recuo autorais no remoto do MP
- fix(animacoes): promoção do importador desfaz alvos já trocados se uma escrita falha
- fix(animacoes): --check do importador reprova arquivo publicado defasado
- fix(animacoes): refs globais vêm de uma fonte só (REFS_PADRAO)
- fix(lixo): LX5 reconhece clipe por estado listado no índice de animações
- chore(animacoes): regenera índice, offsets de pé e revisões depois dos vetos de runtime
- fix(animacoes): restaura clipes atuais vetados (saci, skatista, trapfunk, zumbi, esquerdomacho/death)
- fix(animacoes): restaura clipes atuais vetados ( metaleiro mistico ostentacao pagodeiro professor raul)
- fix(animacoes): restaura clipes atuais vetados ( deputado doutora farialimer fluxo juiz julia-zanatta)
- fix(animacoes): restaura clipes atuais vetados ( caminhoneiro capitao clubber coach criarj curupira)
- fix(animacoes): restaura clipes atuais vetados ( barbudo blackmetal bonzo boto cadequinha caipora)
- fix(animacoes): vetos de runtime do AN1 (28 idles) e da câmera de morte (esquerdomacho/death)
- revert(tp-anim3p): AN1 volta ao critério original (base − 10 cm)
- chore(animacoes): regenera offsets de pé e revisões depois dos vetos
- fix(animacoes): restaura o idle atual de mandrake, pagodeiro (veto eval:select)
- fix(animacoes): restaura o idle atual de et, titica, jozo, funkraiz, hipster (veto eval:select)
- fix(animacoes): restaura o idle atual de proerd, reggae, bombado, padata, mst (veto eval:select)
- fix(animacoes): restaura o idle atual de ministro, marina-silva, esbirro, gotinha, oakley (veto eval:select)
- fix(animacoes): veto do eval:select mantém o idle atual em 17 corpos
- fix(tp-anim3p): AN1 mede aproximação ao pente e AN3 mede o corpo assentado
- fix(postura): estados assados pagam 7 dívidas registradas
- fix(animacoes): cuca ganha pasta completa com os mantidos copiados do compartilhado
- fix(animacoes): canarinho mantém idle1h por veto de runtime
- chore(animacoes): regenera índice, offsets de pé e revisões de asset
- chore(animacoes): evidência compacta da troca por estado
- feat(animacoes): zumbi troca 8/11 estados pelos assados do Studio
- feat(animacoes): trapfunk troca 11/11 estados pelos assados do Studio
- feat(animacoes): titica troca 11/11 estados pelos assados do Studio
- feat(animacoes): skatista troca 11/11 estados pelos assados do Studio
- feat(animacoes): sindicato troca 11/11 estados pelos assados do Studio
- feat(animacoes): sertanejo troca 3/11 estados pelos assados do Studio
- feat(animacoes): senador troca 10/11 estados pelos assados do Studio
- feat(animacoes): saci troca 10/11 estados pelos assados do Studio
- feat(animacoes): reggae troca 11/11 estados pelos assados do Studio
- feat(animacoes): raul troca 11/11 estados pelos assados do Studio
- feat(animacoes): rapper troca 11/11 estados pelos assados do Studio
- feat(animacoes): punk troca 11/11 estados pelos assados do Studio
- feat(animacoes): programador-virado troca 7/11 estados pelos assados do Studio
- feat(animacoes): profeta-calcada troca 7/11 estados pelos assados do Studio
- feat(animacoes): professor troca 11/11 estados pelos assados do Studio
- feat(animacoes): proerd troca 11/11 estados pelos assados do Studio
- feat(animacoes): palhacomal troca 11/11 estados pelos assados do Studio
- feat(animacoes): pagodeiro troca 11/11 estados pelos assados do Studio
- feat(animacoes): padati troca 11/11 estados pelos assados do Studio
- feat(animacoes): padata troca 11/11 estados pelos assados do Studio
- feat(animacoes): ostentacao troca 11/11 estados pelos assados do Studio
- feat(animacoes): oakley troca 7/11 estados pelos assados do Studio
- feat(animacoes): mst troca 11/11 estados pelos assados do Studio
- feat(animacoes): motoca-cachorro-loko troca 11/11 estados pelos assados do Studio
- feat(animacoes): mistico troca 11/11 estados pelos assados do Studio
- feat(animacoes): ministro troca 8/11 estados pelos assados do Studio
- feat(animacoes): microfonildo troca 8/11 estados pelos assados do Studio
- feat(animacoes): metaleiro troca 11/11 estados pelos assados do Studio
- feat(animacoes): marina-silva troca 7/11 estados pelos assados do Studio
- feat(animacoes): mariabonita troca 7/11 estados pelos assados do Studio
- feat(animacoes): mandrake troca 11/11 estados pelos assados do Studio
- feat(animacoes): lobisomem troca 11/11 estados pelos assados do Studio
- feat(animacoes): lenda-lanhouse troca 11/11 estados pelos assados do Studio
- feat(animacoes): lampiao troca 8/11 estados pelos assados do Studio
- feat(animacoes): julia-zanatta troca 11/11 estados pelos assados do Studio
- feat(animacoes): juiz troca 8/11 estados pelos assados do Studio
- feat(animacoes): jozo troca 11/11 estados pelos assados do Studio
- feat(animacoes): hipster troca 11/11 estados pelos assados do Studio
- feat(animacoes): gotinha troca 11/11 estados pelos assados do Studio
- feat(animacoes): gilbomes troca 11/11 estados pelos assados do Studio
- feat(animacoes): funkraiz troca 11/11 estados pelos assados do Studio
- feat(animacoes): funkeiro troca 11/11 estados pelos assados do Studio
- feat(animacoes): fluxo troca 9/11 estados pelos assados do Studio
- feat(animacoes): farialimer troca 11/11 estados pelos assados do Studio
- feat(animacoes): et troca 11/11 estados pelos assados do Studio
- feat(animacoes): esquerdomacho troca 5/11 estados pelos assados do Studio
- feat(animacoes): esbirro troca 7/11 estados pelos assados do Studio
- feat(animacoes): emo troca 11/11 estados pelos assados do Studio
- feat(animacoes): doutora troca 11/11 estados pelos assados do Studio
- feat(animacoes): dollynho troca 11/11 estados pelos assados do Studio
- feat(animacoes): doidinho-bairro troca 9/11 estados pelos assados do Studio
- feat(animacoes): designer-ux troca 11/11 estados pelos assados do Studio
- feat(animacoes): deputado troca 11/11 estados pelos assados do Studio
- feat(animacoes): dama troca 11/11 estados pelos assados do Studio
- feat(animacoes): curupira troca 11/11 estados pelos assados do Studio
- feat(animacoes): cuca troca 5/11 estados pelos assados do Studio
- feat(animacoes): criarj troca 11/11 estados pelos assados do Studio
- feat(animacoes): coach troca 11/11 estados pelos assados do Studio
- feat(animacoes): clubber troca 11/11 estados pelos assados do Studio
- feat(animacoes): chave troca 11/11 estados pelos assados do Studio
- feat(animacoes): capitao troca 10/11 estados pelos assados do Studio
- feat(animacoes): canarinho troca 11/11 estados pelos assados do Studio
- feat(animacoes): caminhoneiro troca 11/11 estados pelos assados do Studio
- feat(animacoes): camera-roxa troca 11/11 estados pelos assados do Studio
- feat(animacoes): caipora troca 6/11 estados pelos assados do Studio
- feat(animacoes): cadequinha troca 11/11 estados pelos assados do Studio
- feat(animacoes): boto troca 11/11 estados pelos assados do Studio
- feat(animacoes): bonzo troca 11/11 estados pelos assados do Studio
- feat(animacoes): bombado troca 11/11 estados pelos assados do Studio
- feat(animacoes): blackmetal troca 11/11 estados pelos assados do Studio
- feat(animacoes): barbudo troca 11/11 estados pelos assados do Studio
- feat(animacoes): bandeirante troca 11/11 estados pelos assados do Studio
- feat(animacoes): ancap troca 2/11 estados pelos assados do Studio
- feat(animacoes): adjim troca 4/11 estados pelos assados do Studio
- feat(animacoes): locomoção usa a velocidade natural do clipe assado
- feat(animacoes): regra do dono decide a troca de clipe por estado
- fix(animacoes): importador promove todos os arquivos só depois de validar todos os corpos
- fix(animacoes): exclusão exige piora medida e hash das fontes do QA; --check reproduz a evidência
- docs(animacoes): régua declara o que não exercita sem pack aceito
- fix(animacoes): importador só publica pack depois de validar o corpo inteiro
- fix(animacoes): régua exige piora no sentido da métrica em toda exclusão
- docs(emotes): registra retarget por corpo, roster e residuos
- test(emotes): mede os 99 corpos e skins e cobra capsula e coluna com mutantes
- fix(emotes): retarga clipe de captura pelo repouso de cada corpo, com chao por contato e capsula
- fix(animacoes): evidência dos estados assados sai de public/ para o arnês
- fix(emotes): preserva ancora da mira de cabeca
- fix(animacoes): valida fallback assado contra manifest antes de hashear
- fix(emotes): encurta comentarios e mede saida do clipe no EP7
- docs(emotes): registra emotes de captura, rede e desbloqueio
- test(emotes): cobra emotes de captura com mutantes
- feat(emotes): toca emotes de captura por clipe de corpo inteiro
- feat(anims): empacota emotes de captura num glb compartilhado
- fix(animacoes): exclui qualquer piora numérica no QA
- chore(animacoes): restaura medições dos clipes atuais
- fix(animacoes): remove runtime de packs reprovados no QA
- fix(animacoes): preserva estados atuais de cuca
- fix(animacoes): preserva estados atuais de trapfunk
- fix(animacoes): preserva estados atuais de skatista
- fix(animacoes): preserva estados atuais de sindicato
- fix(animacoes): preserva estados atuais de raul
- fix(animacoes): preserva estados atuais de rapper
- fix(animacoes): preserva estados atuais de punk
- fix(animacoes): preserva estados atuais de programador-virado
- fix(animacoes): preserva estados atuais de profeta-calcada
- fix(animacoes): preserva estados atuais de professor
- fix(animacoes): preserva estados atuais de pagodeiro
- fix(animacoes): preserva estados atuais de padati
- fix(animacoes): preserva estados atuais de ostentacao
- fix(animacoes): preserva estados atuais de motoca-cachorro-loko
- fix(animacoes): preserva estados atuais de mistico
- fix(animacoes): preserva estados atuais de metaleiro
- fix(animacoes): preserva estados atuais de mandrake
- fix(animacoes): preserva estados atuais de lobisomem
- fix(animacoes): preserva estados atuais de julia-zanatta
- fix(animacoes): preserva estados atuais de juiz
- fix(animacoes): preserva estados atuais de gilbomes
- fix(animacoes): preserva estados atuais de funkeiro
- fix(animacoes): preserva estados atuais de farialimer
- fix(animacoes): preserva estados atuais de emo
- fix(animacoes): preserva estados atuais de doutora
- fix(animacoes): preserva estados atuais de dollynho
- fix(animacoes): preserva estados atuais de doidinho-bairro
- fix(animacoes): preserva estados atuais de designer-ux
- fix(animacoes): preserva estados atuais de curupira
- fix(animacoes): preserva estados atuais de criarj
- fix(animacoes): preserva estados atuais de coach
- fix(animacoes): preserva estados atuais de clubber
- fix(animacoes): preserva estados atuais de chave
- fix(animacoes): preserva estados atuais de caminhoneiro
- fix(animacoes): preserva estados atuais de camera-roxa
- fix(animacoes): preserva estados atuais de caipora
- fix(animacoes): preserva estados atuais de cadequinha
- fix(animacoes): preserva estados atuais de boto
- fix(animacoes): preserva estados atuais de bonzo
- fix(animacoes): preserva estados atuais de blackmetal
- fix(animacoes): preserva estados atuais de barbudo
- fix(animacoes): preserva estados atuais de bandeirante
- feat(animacoes): assa estados da cuca com passive knees
- docs(animacoes): documenta packs e revisões de assets
- chore(animacoes): regenera medição e offsets de pés
- chore(animacoes): registra QA e seleção dos packs
- feat(animacoes): integra packs assados e réguas de contato
- fix(animacoes): preserva estados atuais de hipster
- fix(animacoes): preserva estados atuais de funkraiz
- fix(animacoes): preserva estados atuais de mariabonita
- fix(animacoes): preserva estados atuais de jozo
- fix(animacoes): preserva estados atuais de titica
- fix(animacoes): preserva estados atuais de et
- fix(animacoes): preserva estados atuais de mst
- fix(animacoes): preserva estados atuais de lampiao
- fix(animacoes): preserva estados atuais de padata
- fix(animacoes): preserva estados atuais de palhacomal
- fix(animacoes): preserva estados atuais de bombado
- fix(animacoes): preserva estados atuais de reggae
- fix(animacoes): preserva estados atuais de gotinha
- fix(animacoes): preserva estados atuais de marina-silva
- fix(animacoes): preserva estados atuais de ministro
- fix(animacoes): preserva estados atuais de canarinho
- feat(animacoes): assa estados de trapfunk
- feat(animacoes): assa estados de titica
- feat(animacoes): assa estados de skatista
- feat(animacoes): assa estados de sindicato
- feat(animacoes): assa estados de reggae
- feat(animacoes): assa estados de raul
- feat(animacoes): assa estados de rapper
- feat(animacoes): assa estados de punk
- feat(animacoes): assa estados de programador-virado
- feat(animacoes): assa estados de profeta-calcada
- feat(animacoes): assa estados de professor
- feat(animacoes): assa estados de palhacomal
- feat(animacoes): assa estados de pagodeiro
- feat(animacoes): assa estados de padati
- feat(animacoes): assa estados de padata
- feat(animacoes): assa estados de ostentacao
- feat(animacoes): assa estados de mst
- feat(animacoes): assa estados de motoca-cachorro-loko
- feat(animacoes): assa estados de mistico
- feat(animacoes): assa estados de ministro
- feat(animacoes): assa estados de metaleiro
- feat(animacoes): assa estados de marina-silva
- feat(animacoes): assa estados de mariabonita
- feat(animacoes): assa estados de mandrake
- feat(animacoes): assa estados de lobisomem
- feat(animacoes): assa estados de lampiao
- feat(animacoes): assa estados de julia-zanatta
- feat(animacoes): assa estados de juiz
- feat(animacoes): assa estados de jozo
- feat(animacoes): assa estados de hipster
- feat(animacoes): assa estados de gotinha
- feat(animacoes): assa estados de gilbomes
- feat(animacoes): assa estados de funkraiz
- feat(animacoes): assa estados de funkeiro
- feat(animacoes): assa estados de farialimer
- feat(animacoes): assa estados de et
- feat(animacoes): assa estados de emo
- feat(animacoes): assa estados de doutora
- feat(animacoes): assa estados de dollynho
- feat(animacoes): assa estados de doidinho-bairro
- feat(animacoes): assa estados de designer-ux
- feat(animacoes): assa estados de curupira
- feat(animacoes): assa estados de criarj
- feat(animacoes): assa estados de coach
- feat(animacoes): assa estados de clubber
- feat(animacoes): assa estados de chave
- feat(animacoes): assa estados de canarinho
- feat(animacoes): assa estados de caminhoneiro
- feat(animacoes): assa estados de camera-roxa
- feat(animacoes): assa estados de caipora
- feat(animacoes): assa estados de cadequinha
- feat(animacoes): assa estados de boto
- feat(animacoes): assa estados de bonzo
- feat(animacoes): assa estados de bombado
- feat(animacoes): assa estados de blackmetal
- feat(animacoes): assa estados de barbudo
- feat(animacoes): assa estados do bandeirante
- docs(animacao): registra saque pendente na carga lazy
- test(animacao): mede fallback procedural no contrato mundo
- fix(animacao): reproduz primeiro saque apos carga lazy
- fix(animacao): torna cerimonia opcional no harness
- chore(assets): versiona o pack de estados extras
- test(animacao): cobre estados extras com mutantes
- feat(animacao): integra estados extras em terceira pessoa
- feat(anims): empacota clipes extras compartilhados

## [2.1.0-alpha.150] — 2026-11-17

### Mudado
- fix(ci): harden asset and robots evidence gates (#1358)
- test(ci): enforce structured bot workflow guards (#1328)
- fix: keep installed single-player playable offline (#1350)
- fix(ci): preserve devcontainer and image cancellation guards (#1355)
- ci: build once and share browser environments (#1322)
- feat(net): extract lobby and interpolation resilience (#1326)
- chore: reconcile main hotfixes into staging (#1351)
- chore(eval): retire Quake 4 probes (#1360)
- CI: use canonical npm lockfile and pin action digests with Renovate (#1233)
- ci: unify release attestation and debounce bot sweeps (#1325)
- fix(profile): record solo presence and send weapon mode (#1330)
- fix(audio): unlock AudioContext on deep links, filter character voices, and reanchor checks (#1295)
- ci: standardize local environment with CI (#1323)
- fix(personagens): repeso do roster — virilha, sovaco e cauda (profeta-calcada, bolsonaro-mandrake) (#1270)
- fix(ci): read PR metadata with repository token (#1363)
- feat(pass): replace temporary bars with Creepypasta artwork (#1364)
- docs: add PR and issue queue skill (#1361)
- feat: add verified local Studio pack installs (#1225)
- fix(ops): read current ranking flag and exclude ad noise (#1362)
- fix: rebind missing respawn countdown (#1366)
- fix: distinguish blind and unmeasured verdict exits (#1367)
- fix(rig): fit donor elbow and wrist joints to the mesh (#1253)
- feat(steam): add manifest and no-upload preflight (#1102)
- fix(skins): keep Lula sleeves weighted to the arms (#1265)
- fix(ci): close release gate evidence gaps (#1370)
- feat(network): publish crouch, reload, and emotes in snapshot v9 (#1266)
- refactor(studio): move content production to Studio (#1221)
- docs: align queue skill pre-push exception (#1369)
- eval(rig): census deformation across 100 GLBs (#1274)
- fix(bot): harden release review gates (#1379)
- Merge hotfix: translate documentation to English (#1382)
- fix(net): close release review findings (#1381)
- fix(release): harden Steam preparation (#1380)
- fix(gameplay): playtest feedback - smoke, CTF minimap, ammo, economy (#1376)
- release: daily batch 2026-11-14 (#1368)
- docs(i18n): translate main documentation to English
- fix(net): keep reload deadlines monotonic
- fix(steam): normalize Windows launch paths portably
- fix(net): close release review findings
- fix(bot): scope sweep inventory token
- fix(release): harden Steam preparation
- fix(ci): harden release review gates
- fix(gameplay): playtest feedback - smoke, CTF minimap, ammo, economy
- fix(items): propagate head incompatibilities
- fix(ci): compact urban fit evidence
- fix(ci): scope automerge metadata reads
- fix(ci): wait for the lockf fallback
- fix(ci): harden paginated metadata sweeps
- fix(smoke): preserve local fixture transport
- docs: record HTTPS smoke fixture
- fix(smoke): use TLS fixture on HTTPS previews
- fix(ci): validate legacy lock timestamp portability
- fix(ci): validate legacy lock process age
- fix(ci): isolate kernel lock from legacy path
- fix(ci): preserve writer credentials and lock ownership
- fix(docs): rebuild integrated route bundle
- fix(ci): validate legacy lock timestamp portability
- fix(ci): validate legacy lock process age
- fix(ci): isolate kernel lock from legacy path
- fix(ci): preserve writer credentials and lock ownership
- fix(docs): remove generated merge markers
- fix(docs): remove generated merge markers
- fix(ci): validate legacy lock timestamp portability
- fix(ci): validate legacy lock process age
- fix(ci): isolate kernel lock from legacy path
- fix(ci): preserve writer credentials and lock ownership
- fix(ci): close release gate evidence gaps
- fix(ci): close release gate evidence gaps
- fix(eval): enforce grip and legacy ceilings
- fix(studio): refresh urban body evidence
- docs: scope pre-push exception to PREPUSH only
- docs: align queue skill pre-push exception
- test(assets): refresh rig evidence manifests
- test(ops): expect inconclusive exit 78
- fix(eval): share mutation verdict taxonomy
- test(ci): detect inverted classifier cancellation
- docs(weapons): refresh generated matrix anchors
- fix(eval): preserve visual blind verdicts
- chore(steam): remove PR handoff artifact
- fix(respawn): tolerate missing overlay DOM
- fix(ci): prevent classifier self-cancellation
- fix(eval): classify remaining verdict exits
- docs(pr-maintenance): expand original branch
- docs(pr-maintenance): close operational gaps
- fix(evidence): restore current P90 hash
- test: atualize contrato do banner Creepypasta
- fix(rig): ratchet legacy hand ceilings
- test(ci): reject mixed metadata writes
- test(ci): reject mixed classifier token use
- test(ci): prove classifier token split
- test(net): align negotiation gate with current harness
- fix(rig): separar mãos não mensuráveis dos aprovados
- fix(ci): grant metadata token read permissions
- fix(rig): reject two weight regressions
- chore(studio): remove handoff artifact from pack PR
- test(net): exercise rejected websocket selection
- fix(rig): keep measuring the visible hand
- fix(steam): limit artifact workflow to Windows
- test(rig): fail closed on thresholds and cubic clips
- fix(ci): use repository token for PR metadata reads
- fix(ops): keep third-party stripping inside one script
- docs(eval): correct skin weight mutant count
- test: expect infrastructure proofs to carry EX_CONFIG
- docs(pr-maintenance): rescan history before merge
- docs(pr-maintenance): reject dirty reusable lanes
- docs(pr-maintenance): fail closed on publication and gates
- docs(pr-maintenance): pin reviewed base before merge
- docs(pr-maintenance): revalidate PR body before merge
- docs(pr-maintenance): guard default-branch PR bodies
- fix(skins): preserve charvideo and refresh asset inventory
- docs(pr-maintenance): fail closed when history cannot be read
- docs(pr-maintenance): fence closing-keyword guard
- docs(pr-maintenance): fail closed across fork and issue flows
- fix(studio-pack): lease locks when process identity is unavailable
- docs(pr-maintenance): separate base and head remotes
- test(vm): wait explicitly for authored secondary
- fix(studio): distinguish reused lock owner PIDs
- fix(skill): fail closed on queue identity checks
- fix(skill): reserve crash issue closure for humans
- fix(studio): verify lock inode at publish
- fix(skill): capture queue head before lane setup
- fix(studio): pin lock candidate parent
- fix(skill): pin queue operations to reviewed targets
- fix(ops): keep browser gate closure local
- fix(studio): publish install locks atomically
- fix(studio): close install reservation crash windows
- docs: pin queue merges to reviewed heads
- fix(studio): recover interrupted pack installs
- fix(studio): harden pack promotion races
- feat: troque arte do passe por Creepypasta
- fix(audio): preserve voice batches and serialize pushes
- fix(profile): deduplicate account presence pulses
- fix(ci): scope Renovate pinning to actions
- fix(eval): execute account presence guard contract
- test(telemetry): remove duplicate settings fixture
- fix(studio): restore complete visual critic vocabulary
- fix(gates): harden pre-push lock and diff fallback
- test(passe): skip suppressed announcement wait
- fix(eval): parse nested account session blocks
- fix: cover every map mutant application failure
- fix: distinguish blind and unmeasured mutant exits
- fix(bot): revalidate automerge before merge
- fix(studio): keep visual critic agent discoverable
- fix(ops): support current ranking flag and exclude ad noise
- docs: add PR and issue queue skill
- fix(bot): fingerprint every merge eligibility input
- fix(eval): provide weapon mode to telemetry sandbox
- fix(eval): inspect nested account session callback
- chore(eval): retire Quake 4 probes
- fix: rebind missing respawn countdown
- fix(pwa): cache BotBrain weights offline
- fix(devcontainer): resolve Dockerfile beside config
- fix(ci): require documented robots mutant evidence
- fix(ci): require robots mutant evidence
- test(ci): verify Dev Container Dockerfile resolution
- test(ci): scope duration cache fallback assertion
- fix(eval): restrict canceled image exemption
- fix(ci): select Dev Container Dockerfile explicitly
- test(ci): bind merge ordering to validated head
- fix(ci): run structured guards after failures
- fix(eval): remove avatar click in mutation
- fix(devcontainer): resolve Dockerfile from build context
- fix(ci): keep sweep recording non-fatal after merge
- fix(ci): keep post-merge bookkeeping non-fatal
- fix(ci): close adversarial merge and container gaps
- docs: regenerate weapon matrix anchors
- fix(ci): require exact push sweep condition
- fix(eval): verify WebM container format
- docs: refresh weapon matrix source links
- docs(net): condense extracted parity comments
- fix(eval): reject missing image cancellations
- Mantém recursos tardios disponíveis offline
- Preserva contrato do manifesto de módulos
- docs: regenerate integrated weapon matrix
- Endurece gerações do cache offline
- Valida PWA offline contra o site real
- Habilita single-player offline na PWA
- test: cover pass discovery in auto mode
- docs: keep faction provenance off the public site
- test(net): preserve protocol negotiation after staging merge
- fix(ci): validate pass gate browser executable
- fix(ci): reuse browser setup for pass gate
- test(ci): preserve dispose mutant detection
- fix(net): harden interpolation edge cases
- fix(ci): expect dispose mutation to fail
- docs: shorten the family URL comment
- docs: shorten Studio character comments
- docs: shorten the extra-clips release comment
- fix(ci): classify zero-byte image aborts as UI cancellations
- fix(ci): isolate the pass announcement from the lobby gate
- fix(ci): accept deploy extras and refresh weapon matrix
- fix(ci): serve the pass through its boot mock
- fix(ci): tolerate the known Node 26 register warning
- docs: keep new runtime comments within two lines
- fix(ci): recognize typeset merge assignments
- fix(ci): accept repeated Bash assignment options
- fix(ci): accept options on Bash merge assignments
- fix(ci): expand Bash declaration merge endpoints
- fix(ci): resolve merge payload aliases to a fixed point
- fix(ci): expand annotated merge payload assignments
- fix(ci): reject GraphQL merges and invalid permission shorthands
- fix(ci): move automerge execution into canonical scripts
- fix(ci): close remaining automerge guard bypasses
- fix(game): preserve puff identity during cleanup
- fix(game): preserve puff identity during cleanup
- fix(game): preserve puff identity during cleanup
- fix(game): preserve puff identity during cleanup
- fix(game): make puff disposal idempotent
- fix(game): make puff disposal idempotent
- fix(game): make puff disposal idempotent
- test(ci): bind merges to the eligibility verdict
- fix(bot): complete classification and automerge snapshots
- fix(ci): version shared artifacts by run attempt
- fix(game): dispose per-game puff during landing cleanup
- fix(game): dispose per-game puff during landing cleanup
- fix(game): dispose per-game puff during landing cleanup
- fix(bot): complete sweep state and dispose per-game puff
- test(ci): compare full runner aggregator tokens
- test(ci): compare full runner aggregator tokens
- test(ci): compare full runner aggregator tokens
- test(ci): compare full runner aggregator tokens
- fix(ci): accept the Cloudflare preview comment author
- fix(ci): accept the Cloudflare preview comment author
- fix(bot): fingerprint PR title and body changes
- fix(game): keep shared puff alive during landing cleanup
- fix(game): keep shared puff alive during landing cleanup
- fix(game): keep shared puff alive during landing cleanup
- fix(game): keep shared puff alive during landing cleanup
- test(ci): allow explicit eval steps after suite aggregators
- test(ci): allow explicit eval steps after suite aggregators
- test(ci): allow explicit eval steps after suite aggregators
- test(net): cover reconnect success and final warning
- test(net): cover the eight-second grenade fallback
- test(ci): allow explicit eval steps after suite aggregators
- fix(ci): accept the Cloudflare preview comment author
- fix(ci): share Vercel output and harden release parsing
- test(ci): require an executable automerge decision
- test(ci): scope AF4 flags to each merge invocation
- test(net): remove source-distance assertion from side coverage
- fix(ci): make robots mutation failure shellcheck-safe
- test(net): close the accepted socket in reconnect smoke
- fix(perfil): conta logada que só joga alimenta posse solo e last_active; modo de arma viaja
- fix(bot): revalidate changed eligibility inputs
- fix(ci): make shared setup gates merge-safe
- test(net): stabilize reconnect smoke and protocol fixture
- fix(ci): reject malformed merge queue permissions
- fix(bot): recognize fallback sweep comment author
- fix(net): clamp reordered interpolation window
- test(ci): reject squash on continued merge lines
- fix(ci): validate Astro client output in shared environment
- ci: recompute attested diff evidence
- test(ci): allow runner fixture time for added core guard
- Use writable Playwright browser cache
- test(ci): enforce structured bot workflow guards
- test(ci): add shared structured YAML loader
- feat(audio): roteiro do lote Creepypasta (batch 1, 14 personagens)
- feat(net): extract interpolation clock and buffer
- feat(net): extract lobby and reconnect handling
- ci: consume shared release attestation
- ci: add shared release attestation and sweep state
- ci: build once and share browser environments
- fix(rig): registrar advisory da régua RM4
- fix(rig): corrigir pesos de mão do elenco
- fix(ci): alinhar geo ao contrato UIR20
- test(vm): deixar mutante sem prime alcançar a troca
- fix(rig): fechar excecoes legadas com advisory
- fix(rig): isolar asserção RM2 do mutante
- fix(gates): comentario compara contra staging; roteiro e gerador do lote 2 dos Míticos
- fix(rig): medir distância perpendicular sem dupla projeção
- test(rede): contrato transporte → codec volta à régua executando net.js e transporte.js reais
- test(ci): add Cloudflare preview fixture
- fix(evidencia): teto da pegada tem um dono e fora do contrato prova a violação
- fix(evidencia): idle da camera-roxa sai do contrato de pegada com o motivo
- fix(evidencia): GLB antigo dos Lula vem do histórico, não de origin/main
- eval(rig): GLB legado acima do estrito usa o próprio teto na troca de sha
- eval(rig): eval:rigmaos na suite fast depois do merge da staging
- eval(rig): censo de rig na suite fast, padrão do #1265
- test(rede): WebSocket falso só seleciona protocolo oferecido
- test(suites): restaura catraca da sequência e declara rede3p como passo novo
- docs(rede): regra de compatibilidade adiante dos IDs de emote
- fix(rede): emote de catálogo mais novo vira sem emote no decoder v9
- fix(personagens): pose-skin amostra CUBICSPLINE com Hermite do glTF
- chore(evidencia): medidas e folhas do roster vão para o studio-assets
- chore(evidencia): folhas e medidas dos Lula vão para o studio-assets
- docs(evidencia): folhas dos Lula recapturadas com os GLBs enviados
- docs(evidencia): medidas.json dos Lula com os bytes enviados e rasgo por pose
- test(eval): régua de pesos mede o rasgo em cm por pose e congela o pose test
- test(rede): remove regex de ticket coberta por execucao real
- docs(rede): aponta contrato da recarga sem duplicar explicacao
- fix(rede): reconhece ciclos de recarga sob perda de pacotes
- Restaure mutantes e renove ticket no fallback WT
- test(eval): tp-drip-source rebaseia manifesto e seleção de luvas do repeso
- fix(personagens): repesa camera-roxa (sovaco e virilha em degradê)
- fix(personagens): repesa doidinho-bairro (preenchimento harmônico curto)
- fix(build): declare cloudflare adapter dependencies
- fix(ci): restore suite contracts
- fix(skins): lula-mandrake e lula-cyborg colam as peças no repeso (colar=0,01)
- test(eval): régua de pesos barra rasgo entre peças coladas (mutante cola-solta)
- eval(rig): censo de rig no check:fast e no pr-fast, com docs
- eval(rig): censo de deformação de skin — porte do teste de pose do Studio
- feat(personagens): R11 colar — peça colada anda junto no repeso
- fix(personagens): R7 ancora no osso distal, não no mais pesado
- feat(personagens): R7 cadeia — virilha fora das duas coxas, sovaco fora de Spine02
- fix(personagens): solda do repeso enxerga par vizinho a ≤ 1e-5 m
- feat(personagens): repeso ganha virilha, sovaco/pescoço e cauda (R7–R9)
- feat(personagens): R11 colar — peça colada anda junto no repeso
- docs(changelog): destrave de áudio, pool do Lobisomem, réguas e trava do pre-push
- fix(audio): rosnado do Lobisomem só pelo Lobisomem; pre-push serializado por máquina
- fix(audio): destrava o AudioContext no 1º gesto e atualiza réguas presas no passado
- docs: registrar correção do pre-push
- fix(ci): restore local pre-push selector
- docs(evidencia): antes × depois do repeso do roster e medidas por GLB
- fix(personagens): repesa profeta-calcada (virilha e sovaco em degradê)
- fix(skins): repesa bolsonaro-mandrake (sovaco fora de Spine02, 0 vazamento)
- fix(personagens): R7 ancora no osso distal, não no mais pesado
- feat(personagens): R7 cadeia — virilha fora das duas coxas, sovaco fora de Spine02
- test(rede): rejeite mutantes sobre base nominal vermelha
- test(rede): declare v8 nas fixtures de taxa de rede
- fix(personagens): solda do repeso enxerga par vizinho a ≤ 1e-5 m
- feat(personagens): repeso ganha virilha, sovaco/pescoço e cauda (R7–R9)
- docs: regenera lista do check:fast com eval:pesos-braco-perna
- test(rede): adapte consumidores e provas ao contrato v9
- docs(evidencia): antes × depois do repeso dos Lula em 3ª pessoa com AK
- fix(charvideo): ?pose=shoot e ?pose=walkfire seguram o gatilho
- docs: atualize blocos gerados para a regua de rede 3p
- fix(rede): preserve estados contra datagramas antigos e pausa
- test(rede): fixa ids binarios dos oito emotes entre releases
- ci(rede): cobra codec v9 e animacao remota com mutantes
- feat(animacao): aplica postura recarga e emotes dos snapshots remotos
- feat(rede): adiciona protocolo v9 para estados de terceira pessoa
- test(eval): régua de vazamento braço→perna em todo GLB de personagem e skin
- fix(skins): repesa os três Lula para a manga não seguir a perna
- feat(personagens): ferramenta que repesa só JOINTS_0/WEIGHTS_0 de skin meshy-28
- test(rig): régua da mão mede os 74 GLB reais do elenco
- docs(rig): números do lote30 sem contar mascote sem mão medível
- test(rig): régua de mão em lâmina com skinning em CPU e mutantes
- fix(rig): rig-from-donor encaixa cotovelo e punho na malha
- chore(ci): add Renovate pinning action digests
- chore(ci): npm canonical lockfile, drop bun.lock
- docs: record genuine Lajes candidate verification
- docs: refresh generated weapon matrix links
- feat: verify and install Studio asset packs
- Point production workflows to the public Studio
- Studio: separa ferramentas de producao do client
- docs(steam): registra bloqueio do envio e nova base
- fix(steam): protege saidas e recusa arquivos especiais no preflight
- feat: preparar manifesto e preflight Steam sem upload

## [2.1.0-alpha.148] — 2026-11-13

### Mudado
- Online drop with network ID 0 works end to end (#1301)
- fix(viewmodel): painted pistol on the factory X18 with full store art, idle framing gate (#1315)
- feat: horror rework of the Sessão da Treta weapon skins, steel knife blades (#1298)
- ci: PR previews leave Vercel for good; Cloudflare only (#1317)
- feat(pass): Sessão da Treta season pass in the client (screen, announcement, locked characters) (#1294)
- fix(ci): accept both published sitemap modes (#1321)
- fix(net): boom/gone perdidos não deixam fantasma; erros de convite dizem a verdade (#1292)
- fix(net): flush the partial client_stats window when the tab hides or the socket closes (#1305)
- feat(net): auto-reconnect on unexpected disconnect (#1319)
- fix(game): dispose devolve a VRAM das texturas da partida (#1293)
- Fix staging: put eval:dispose in the deploy suite and stop double-disposing the landing texture (#1337)
- fix(ci): close release gate blind spots (#1334)
- fix(studio): Fora do Ar weight repaint and a bake where the cape no longer lifts the hips (packs 0.2.2) (#1331)
- feat(packs): serve pinned Studio packs from Cloudflare R2 with an immutable publisher (#1320)
- fix(eval): fail on browser page errors (#1339)
- feat(faccao): Fora do Ar faction with the 30 battle-pass characters (Studio packs) (#1302)
- feat(studio): optional extra clips and animation families from the character pack (#1260)
- feat(studio): ship pinned and verified character release (#1244)
- fix(ci): close release review findings (#1340)
- fix(ci): close remaining release review findings (#1341)
- fix(ci): close remaining gate findings (#1343)
- Pass: real weapon skin posters, announce after Flávio, refuse pinning locked bots (#1342)
- Recover slow boot and WebView WASM failures (#1345)
- film: prepare reviewed gameplay for social channels (#1072)
- chore(ratchet): registrar advisory RM4 legado (#1318)
- ci: shard test steps by historical duration (#1324)
- ci: add manifest-driven asset inventory and orphan ratchets (#1327)
- release: daily batch 2026-11-11 (#1332)
- fix(eval): isolate lobby mutants by browser process
- fix(ci): make mutation failures exact
- docs: regenerate weapon matrix source links
- fix(eval): remove avatar handler in click mutant
- fix(ci): include public runtime JSON references
- fix(ci): require exact robots mutant exit status
- fix(ci): validate audio generation and WebM containers
- fix(ci): reject missing inline asset targets
- fix(ci): close clean-checkout and dynamic asset gaps
- fix(ci): preserve strict runtime stderr validation
- Mata regressão do watchdog de entrada
- fix(ci): complete local environment validation
- docs: refresh weapon source links
- Prova que gesto cedo não libera o boot
- Aceita marcador de boot na régua de pausa
- fix(assets): support current faction and media contracts
- Preserva contratos de telemetria no boot
- Reforça contrato de idioma sem top-level await
- Regenera revisão de assets após merge
- Libera entrada após fallback do cenário
- Trata rejeição do Meshopt em WebViews
- fix(ci): preserve secrets in YAML scalars
- docs: shorten the family URL comment
- docs: shorten the family URL comment
- docs: shorten Studio character comments
- docs: shorten Studio character comments
- fix(ci): close remaining gate findings
- docs: shorten the extra-clips release comment
- fix(ci): close remaining release review findings
- réguas do passe: pôster, ordem dos anúncios e bot travado
- seletor: ＋ recusa escalar personagem travado do passe como bot
- passe: anúncio espera o da Operação Flávio fechar em vez de desistir
- passe: pôster real das skins de arma na tela do passe
- fix(ci): classify zero-byte image aborts as UI cancellations
- fix(ci): classify zero-byte image aborts as UI cancellations
- fix(ci): accept deploy extras and isolate lobby announcements
- fix(ci): accept deploy extras and isolate lobby announcements
- fix(ci): reject stale resolutions and flow triggers
- fix(ci): detect quoted workflow triggers
- fix(net): expire network drop id zero
- fix(ci): ignore dismissed estraga reviews in resolution
- fix(ci): réguas novas rodam mesmo após passo vermelho; publicador com prazo; porte-braco vazio reprova
- fix(eval): fail viewmodel gate on page errors
- fix(ci): serve the pass through its boot mock
- fix(ci): serve the pass through its boot mock
- fix(ci): tolerate the known Node 26 register warning
- fix(ci): tolerate the known Node 26 register warning
- fix(studio): validar esqueleto pelo nome do glTF, não pelo nome único do loader
- fix(ci): resolve explicit exports before private templates
- docs: keep new runtime comments within two lines
- fix(ci): handle named expressions and comment limits
- fix(ci): include object-rest bindings in shadow analysis
- fix(ci): follow destructured values instead of property keys
- fix(ci): ignore member writes in lexical shadow analysis
- fix(ci): mark loop declarations as scoped shadows
- fix(ci): parse dynamic asset calls with acorn
- fix(ci): exclude method signatures from call evidence
- fix(ci): exclude property calls from template evidence
- fix(ci): distinguish control guards from method parameters
- fix(ci): accept guarded avatar click handlers
- fix(ci): reject anonymous callee shadowing and guarded clicks
- fix(ci): reject shadowed template callees
- fix(ci): reject shadowed dynamic asset literals
- fix(ci): select framing gate for tracked inputs
- fix(ci): retain VRAM disposal gate in deploy suite
- fix(ci): classify framing evaluator as VM suite
- fix(ci): include p90 in framing integrity hash
- fix(ci): close release gate blind spots
- fix(ci): prove dynamic assets through immutable call bindings
- fix(ci): scope system setup to Linux without sudo
- fix(ci): bind dynamic asset references to import graphs
- fix(ci): make local setup unprivileged and lockfile-bound
- fix(game): preserve puff identity during cleanup
- fix(game): preserve puff identity during cleanup
- fix(game): preserve puff identity during cleanup
- chore: migrate audio orphan approvals to schema 2
- fix: bind asset approvals to literals and reviewed bytes
- test(studio): R8c fixa o piso obrigatório de runtime no pin
- fix(eval): eval:dispose não nega o mutante que já sai 0 quando detectado
- fix(eval): eval:dispose entra na suíte deploy e check:deploy volta a --suite=deploy
- fix(game): textura do pouso descartada só pelo registro da partida
- fix(game): make puff disposal idempotent
- fix(game): make puff disposal idempotent
- fix(ci): fix devcontainer path and puff teardown idempotency
- fix(ci): allow duration bootstrap to read Actions
- fix(game): dispose per-game puff during landing cleanup
- fix(game): dispose per-game puff during landing cleanup
- fix(game): dispose per-game puff during landing cleanup
- fix(ci): reject extra args with local mode flags
- fix: require full asset path boundaries
- test(ci): compare full runner aggregator tokens
- test(ci): compare full runner aggregator tokens
- test(ci): compare full runner aggregator tokens
- fix(ci): accept the Cloudflare preview comment author
- fix(ci): accept the Cloudflare preview comment author
- fix(ci): accept the Cloudflare preview comment author
- fix: require proven asset paths or dynamic templates
- fix(eval): sonda mede a escala do mundo com o mapa carregado
- fix(game): keep shared puff alive during landing cleanup
- fix(game): keep shared puff alive during landing cleanup
- test(ci): allow explicit eval steps after suite aggregators
- fix(game): keep shared puff alive during landing cleanup
- test(ci): allow explicit eval steps after suite aggregators
- test(ci): allow explicit eval steps after suite aggregators
- fix(ci): skip runs without timing artifacts during bootstrap
- test(ci): accept step outputs in PI4 conditions
- fix(eval): sonda mede a escala do mundo com o mapa carregado
- fix: prove dynamic asset references by path template
- fix(ci): restore duration cache by matched prefix
- chore(docs): regenerate derived blocks (autofix)
- fix(pacotes): comentário público não nomeia o provedor de armazenamento
- fix(studio): garantir gate e mutação WebCrypto
- fix(eval): sonda com ERRO reprova CHR6 e pack não medido sai 78 no select
- fix(studio): controle negativo B8 ausente sai NÃO MEDIDO
- fix(game): dispose devolve a VRAM das texturas da partida
- fix(ci): bootstrap duration manifest on an empty cache
- docs(game): motivo do sorteio sem personagem do passe vai para o doc da facção
- fix(site): catálogo gerado passa no tsc estrito
- fix: require lexical boundaries for asset stems
- fix: valida árvore completa de dependências no diagnóstico
- fix(ci): share calibrated duration cache
- chore(midia): avatar, hero, recorte e vídeo de seleção dos packs 0.2.2 (vlad)
- chore(midia): avatar, hero, recorte e vídeo de seleção dos packs 0.2.2 (satanista-talkshow, sorridente-onibus, teletreco-chiadinho)
- chore(midia): avatar, hero, recorte e vídeo de seleção dos packs 0.2.2 (prata, profeta-auditorio, roqueiro-mistico-70)
- chore(midia): avatar, hero, recorte e vídeo de seleção dos packs 0.2.2 (dracula, nanica, padre-parapsicologo)
- chore(midia): avatar, hero, recorte e vídeo de seleção dos packs 0.2.2 (chupa-cabra, coelho-pascoa-shopping, dom-pedro-i)
- chore(midia): avatar, hero, recorte e vídeo de seleção dos packs 0.2.2 (assombracao-lanhouse, bicho-do-bueiro, capitao-caveira)
- fix(ci): download de pack Studio com teto de 60 s por tentativa
- fix(chr3): tabela de pé regerada com os packs 0.2.2; offsets da capa caem
- test(select): baixa a dívida de rasgo da Fora do Ar com os packs 0.2.2
- feat(studio): 16 packs Studio em 0.2.2 — repintura de pesos e bake sem barra erguendo o quadril
- test(ci): allow runner fixture time for expanded core
- fix(ci): close estraga review label races
- fix(eval): LX5 reconhece atlas de mão montado pelo vmhands
- fix(ci): honor confirmed estraga review resolution
- fix(eval): pack Studio NÃO MEDIDO reprova em CI
- docs(game): comentário público sem o nome do provedor de armazenamento
- fix(charvideo): sem ?id= o harness volta a abrir o mandrake
- ci: eval:passe:browser roda no portão de navegador, em job próprio
- fix(chr3): pés dos packs Studio no chão no agachado; tabela regerada
- fix(chr3): offset de pé pelo pé mais baixo do ciclo, não pelo pico
- fix(eval): C3 amostra o clipe inteiro e passa a medir o crouchwalk
- fix: preserve initial asset inventory bootstrap
- fix: require review for new asset orphans
- fix(ci): use local Playwright for environment setup
- fix(studio): contar ossos repetidos por instância
- chore(docs): regenerate derived blocks (autofix)
- fix(ci): reject undersized sitemap indexes
- fix(eval): BV4 volta com id de brasão hifenizado; CF4 sem captura não fica verde
- test(select): congela os 13 packs Studio acima do teto de rasgo, por personagem
- ci: réguas e servidores do CI recebem os packs Studio fixados do R2
- fix(eval): select-inflate diz NÃO MEDIDO para pack Studio sem /packs/
- fix(studio): esqueleto do pack conferido pelo nome do glTF, não pelo renomeado do loader
- fix(pacotes): HEAD/GET no R2 pedem identity para medir o objeto real
- fix(eval): CHR mede o corpo do pack Studio, não o procedural que o jogo não desenha
- fix(vm): mão de time do Fora do Ar nos três rigs
- fix(ci): validate sitemap XML structure
- fix(faccao): personagem do passe fora do sorteio de bot e do preload da seleção
- fix(site): catálogo gerado troca travessão por ' - ' no texto público
- chore: record asset inventory baseline
- ci: add non-audio asset inventory checks
- ci: ratchet audio orphans with reviewed baseline
- ci: shard test steps by historical duration
- ci: standardize local environment with CI
- docs(pacotes): origem R2 e publicador dos pacotes do Studio
- test(pacotes): régua do publicador R2 no pr-fast
- feat(pacotes): publicador R2 imutável dos pacotes fixados
- test(pacotes): régua R19 da origem R2 com mutantes
- feat(pacotes): origem R2 dos pacotes do Studio em produção
- fix(ci): harden sitemap validation
- fix(ci): accept published sitemap modes
- feat(net): auto-reconnect on unexpected disconnect - session survives network blips
- fix(ratchet): aceitar justificativa English
- ci: reagenda o pr-fast (workflow nao subiu no push anterior)
- ci: preview de PR sai da Vercel; só Cloudflare
- chore(ratchet): registrar advisory RM4 legado
- test(viewmodel): placar do FP parado exige cada célula uma única vez
- test(viewmodel): placar do FP parado re-assado com o hash novo
- test(viewmodel): hash do placar do FP parado cobre PISTOLS, CFG.len e a pintura da célula
- fix(skins): letreiro da faca gravado na lâmina, cabo só com o padrão
- test(viewmodel): placar do FP parado assado com a célula pintada estrita
- fix(skins): comentário do cloneMaterial no teto de duas linhas
- test(viewmodel): célula pintada do FP parado exige a pintura pedida
- test(viewmodel): placar do FP parado re-assado depois do merge do #1315
- test(viewmodel): dívida de mão da gold#pistol quitada com a pintura no X18
- fix(skins): marcas das pistolas do passe na frente do ferrolho do X18
- test(viewmodel): structure-preserved ignora as marcas da pintura no osso
- test(skins): PF6 cobra width/height em todo SVG de marca
- fix(skins): SVG de marca com width/height, bandeira e 47 aparecem no X18
- test(viewmodel): placar do FP parado re-assado com authoredvm.js no hash
- test(viewmodel): authoredvm.js entra no hash do placar do FP parado
- fix(viewmodel): marcas da X18 na frente do ferrolho, fora da mão no 1P
- docs(viewmodel): doc viva da pistola pintada na fábrica
- docs(viewmodel): comentário do TP_REFERENCE no teto de duas linhas
- test(viewmodel): régua da pintura na fábrica, com mutante pintura-na-mao
- fix(viewmodel): pintura da X18 cai no espaço da loja, só na arma
- fix(viewmodel): pistola pintada usa a X18 da fábrica e só troca o material
- fix(ci): preservar réguas do Studio na atualização
- docs(viewmodel): histórico da pistola pintada longe vai para docs/viewmodels
- test(viewmodel): régua de enquadramento do FP parado em 16:9 e 3:2
- fix(viewmodel): pistola pintada volta pro canto de baixo, sem braço esticado
- fix(net): freeze gap and RTT samples while the tab is hidden
- test(mp): baseline do net-event-id-proof acompanha as dez cláusulas
- fix(ci): passar SHA pelo ambiente do preview Cloudflare
- chore(studio): alinhar versão do release
- arte: cartazes das 12 skins de terror do passe
- feat: 12 skins do passe refeitas como terror de verdade
- arte: 12 marcas-herói de terror para as skins do passe
- arte: 12 padrões de terror tileáveis para o corpo das armas do passe
- feat: faca do passe com lâmina de aço e pintura só no cabo
- test(studio): cobrir esqueleto no gate CI
- fix(net): document may not exist as a global in headless harnesses
- fix(passe): sorteio inicial sem ninguém livre no lado não cai num travado
- fix(net): janela parcial de client_stats sai ao ocultar a aba ou sair
- feat(faccao): mídia de coronel-arrego boneca-da-cristaleira nos packs 0.2.2 e recibos
- feat(faccao): mídia de clovis-fora-do-ar bebezao-de-feira nos packs 0.2.2
- test(faccao): régua do porte troca o alcance da compensação por PB3 JUNTA
- fix(faccao): sai a compensação de clavícula; Clóvis e Bebezão voltam às duas mãos
- feat(faccao): clovis, bebezão, coronel e boneca nos packs Studio 0.2.2
- test(redesign): recibos de mídia após os pins 0.2.1
- feat(faccao): mídia de teletreco-fora-do-ar nos packs 0.2.1
- feat(faccao): mídia de teletreco-antenao, teletreco-chiadinho nos packs 0.2.1
- feat(faccao): mídia de roqueiro-mistico-70, sorridente-onibus nos packs 0.2.1
- feat(faccao): mídia de pm-arrego, profeta-auditorio nos packs 0.2.1
- feat(faccao): mídia de nanica, padre-parapsicologo nos packs 0.2.1
- feat(faccao): mídia de dracula, muro-de-caco nos packs 0.2.1
- feat(faccao): mídia de coelho-pascoa-shopping, coronel-arrego nos packs 0.2.1
- feat(faccao): mídia de chupa-cabra, clovis-fora-do-ar nos packs 0.2.1
- feat(faccao): mídia de boneca-da-cristaleira, boneco-falante-87 nos packs 0.2.1
- feat(faccao): mídia de assombracao-lanhouse, bebe-reborn nos packs 0.2.1
- docs(faccao): comentário dos pins cita 0.2.1 e 0.2.0
- feat(faccao): 19 personagens do Fora do Ar fixados nos packs Studio 0.2.1
- test(passe): smoke usa o Chromium do Playwright fora do Mac
- fix(midia): gerador e régua usam o Chromium do Playwright sem CHROME_BIN
- feat(faccao): mídia do bebe-reborn com a pistola na palma e recibos
- feat(faccao): mídia de bebezao-de-feira boneca-da-cristaleira com o braço fora do T
- feat(faccao): mídia de clovis-fora-do-ar coronel-arrego com o braço fora do T
- fix(midia): hero de arma de uma mão cresce até a pistola caber
- fix(studio): limitar leitura de respostas do pack
- docs(anim): braço no ombro dos rigs Studio e folga do Bebê Reborn
- test(faccao): régua do porte de 1 mão com braço em T e folga, e mutantes
- fix(faccao): braço no ombro e folga do Bebê Reborn no porte de 1 mão
- fix(passe): chip ＋ do personagem travado volta ao canto da célula (UIR44)
- test(redesign): recibos de mídia após a recalibração de empunhadura
- feat(faccao): mídia de bebezao-de-feira coelho-pascoa-shopping com arma de uma mão
- feat(faccao): mídia de clovis-fora-do-ar coronel-arrego com arma de uma mão
- fix(faccao): rótulo do grupo Fora do Ar em caixa alta no seletor
- fix(faccao): mão de apoio e arma de uma mão onde o IK não alcança
- fix(mp): drop de rede com ID 0 vale em todo o ciclo (achado do estraga-codigo)
- test: régua do passe conhece o brasão por slug; LX5 entende arte de resultado
- feat(faccao): mídia de corisco e vlad
- feat(faccao): mídia de dom-pedro-i e tiradentes
- feat(faccao): mídia de bicheiro-barracao e prata
- feat(faccao): mídia de roqueiro-mistico-70 e profeta-auditorio
- feat(faccao): mídia de pm-arrego e nanica
- feat(faccao): mídia de teletreco-fora-do-ar e coelho-pascoa-shopping
- feat(faccao): mídia de padre-parapsicologo e muro-de-caco
- feat(faccao): mídia de bebezao-de-feira e boneco-falante-87
- feat(faccao): mídia de coronel-arrego e sorridente-onibus
- feat(faccao): mídia de teletreco-chiadinho e bicho-do-bueiro
- feat(faccao): mídia de satanista-talkshow e clovis-fora-do-ar
- feat(faccao): mídia de dracula e boneca-da-cristaleira
- feat(faccao): mídia de teletreco-antenao e assombracao-lanhouse
- feat(faccao): mídia de bebe-reborn e chupa-cabra
- feat(faccao): mídia de capitao-caveira e teletreco-sinal-fraco
- test(redesign): ordena avatar/seleção esperados depois do sufixo
- fix(studio): validar multiplicidade do skeleton
- feat(faccao): registra hero e recorte do elenco Fora do Ar
- feat: gerar mídia de seleção dos packs Studio no charvideo
- feat(faccao): elenco Fora do Ar completo com nível do passe
- feat(faccao): fixa os 29 packs Fora do Ar restantes em 0.2.0
- test(faccao): FA5 mede a preferência do passe no ouvinte do #1294
- docs: guardar ficha da facção na documentação de produção
- fix: ordem dos grupos do hub e times do site saem do registro de facções
- test: tirar da facção os portões de pegada autorada
- test: registrar portões da facção e preservar seleção de passe
- feat: gerar seleção VP9 a partir do renderer de packs no Ego
- fix: enquadrar personagem pelo envelope deformado da animação
- test(faccao): executa catálogo e versiona brasão por slug
- feat(passe): isola bypass de QA do elenco do passe no debug local
- feat(faccao): publica identidade Fora do Ar e catálogo derivado
- feat(faccao): registra Fora do Ar e fixa piloto Studio 0.2.0
- test(faccao): cobra registro extensível e pacote Fora do Ar
- fix(passe): multiplayer pede o mesmo personagem livre que o lobby mostra
- test(passe): mock não abre resgate antes da temporada
- test(passe): pedido em voo fica com a conta que o mandou
- fix(passe): resgate em voo não serve outra conta
- fix(i18n): manter lista de países em contrato UIR20
- docs: comentários das skins do passe no teto de duas linhas
- test: declara eval:weapon-passe como passo novo das suítes
- fix(ci): compactar comentario de geo da borda
- test(passe): PS7 executa os caminhos de main.js com personagem travado
- refactor: ids explícitos nas skins do passe
- arte: cartazes das 15 armas da Sessão da Treta
- feat: textura de corpo nas skins do passe e marcas no 1P
- arte: texturas de TV e marcas-herói do passe
- fix(passe): seletor antigo guarda o primeiro personagem livre; fixture do preview conhece a trava
- ci(passe): eval:passe entra no baseline das suites e passe-mock no gatilho do portão
- fix(passe): anúncio espera a resposta do passe em vez de desistir em 4 s
- test(passe): smoke repete o fetch do characters.js quando o servidor de eval derruba a conexão
- chore(passe): cabeçalhos dos módulos em duas linhas (eval:comentario)
- test(passe): régua com relógio fixo e smoke com o funil
- feat(passe): funil modal_view e open só com consentimento de medição
- test(passe): régua eval:passe com 9 mutantes, mock do contrato e smoke no lobby
- feat(passe): personagem do passe travado no seletor e na partida
- feat(passe): tela do passe, aba no lobby e anúncio por versão
- feat(passe): cliente do /api/passe e rota em rollout no proxy
- wip: prepara skins e equipamento do passe
- arte: registra cartazes das armas do passe
- arte: cria marcas originais da sessão da treta
- fix(net): boom/gone perdidos nao deixam fantasma; erros de convite dizem a verdade
- Régua do personagem Studio: famílias R16/R17 e 26 mutantes
- Resolvedor do Studio: packs de família e states.glb compartilhado
- Vocabulário de clipes extras: 45 nomes da biblioteca de conversão
- Régua do personagem Studio: cláusulas R15 e 20 mutantes
- Resolvedor do Studio: clipes extras opcionais do pacote
- feat(personagens): pin do capitao-caveira em 0.1.1 com rig encaixado
- test(personagens): régua Chrome cobra mão sem lâmina e morde na 0.1.0
- refactor(personagens): comentários do Studio dentro do teto de duas linhas
- docs(personagens): release de personagem do Studio
- test(personagens): réguas do personagem do Studio (node com mutantes e Chrome)
- feat(dev): /packs/ servido de STUDIO_PACK_ROOT no Astro e no eval
- feat(personagens): glbchars carrega release do Studio tudo-ou-nada
- feat(personagens): registro de releases e resolvedor verificado do Studio
- film: include skin shop in reviewed social queue
- film: package reviewed gameplay for social channels

## [2.1.0-alpha.147] — 2026-11-13

### Mudado
- Merge Unicode nickname support for Chinese ideographs in 2.1.0-alpha.146. All required checks green; review finding resolved with runtime version evidence. Backend migration 087_nick_cjk.sql must be applied before backend deployment. (#1346)

## [2.1.0-alpha.146] — 2026-11-12

### Mudado
- hotfix: recover production boot and objective crashes (#1336)
- fix: retain shared profile source contract
- fix: retain boot readiness source contract
- fix: keep delayed boot initializers standalone-safe
- fix: preserve boot sequencing without top-level await
- fix: share resolved language with dependent UI
- fix: handle matches without objectives
- test: target the objective crash regression
- test: decouple language gate from top-level await
- fix: recover production boot and objective crashes

## [2.1.0-alpha.145] — 2026-11-12

### Mudado
- hotfix: recover production boot and objective crashes (#1336)
- fix: retain shared profile source contract
- fix: retain boot readiness source contract
- fix: keep delayed boot initializers standalone-safe
- fix: preserve boot sequencing without top-level await
- fix: share resolved language with dependent UI
- fix: handle matches without objectives
- test: target the objective crash regression
- test: decouple language gate from top-level await
- fix: recover production boot and objective crashes

## [2.1.0-alpha.144] — 2026-11-10

### Mudado
- Anima reações e saque dos personagens remotos (#1273)
- fix(ci): pass Cloudflare preview SHA through the environment (#1310)
- Merge CI fix for the Cloudflare sticky preview comment. Owner explicitly authorized this merge; required checks are green and the only failing check is the smoke-cf failure fixed by this PR. (#1309)
- Pre-push: edge entry points select network, not full deploy (#1303)
- release: daily batch 2026-11-10 (#1316)
- test: cover invalid CF comment arity
- fix: accept positional SHA in CF preview comment
- fix(ci): corrigir argumentos do comentário Cloudflare
- ci(pre-push): bordas de contagem (middleware.js e src/middleware.ts) são network
- Preserva ordem da régua de animação
- Restaura mutação do hit local
- Corrige câmera do arnês de mantle remoto
- Documenta arnês remoto fora do código
- Aplica direção à morte remota atrasada
- Enquadra arma durante saque remoto
- Evita morte atrasada após respawn remoto
- Documenta limite de dano em bots remotos
- Mantém apoio da arma durante saque remoto
- Preserva dano local e morte sem evento
- Aplica LOD de animação aos remotos
- Mede animações de remotos com mutantes
- Anima saque na troca de arma remota
- Direciona morte remota pelo autor
- Anima reação de remotos ao dano
- Anima inclinação lateral de remotos

## [2.1.0-alpha.143] — 2026-11-10

### Mudado
- Merge main-only CI hotfix. Owner explicitly authorized CI correction and release. All checks are green. (#1314)
- chore(bots): standardize csbrasil-bot public output in English (#1311)
- Merge account modal polish 2.1.0-alpha.142. Owner explicitly authorized CI correction and release. All checks, including smoke-cf, are green; all review threads are resolved with evidence. (#1307)
- test: cover invalid CF comment arity
- fix: accept positional SHA in CF preview comment
- chore(bots): standardize csbrasil-bot public output in English
- test: reject transient stale guest error

## [2.1.0-alpha.142] — 2026-11-10

### Mudado
- fix(ci): protege preview Cloudflare e smoke manual (#1300)
- chore: versiona módulos do modal atualizado
- test(ci): limita regras CF ao passo exato
- test(ci): prende guarda do smoke ao dispatch
- fix(ci): isola artefato e corrige smoke manual

## [2.1.0-alpha.141] — 2026-11-10

### Mudado
- fix(ci): protege preview Cloudflare e smoke manual (#1300)
- test(ci): limita regras CF ao passo exato
- test(ci): prende guarda do smoke ao dispatch
- fix(ci): isola artefato e corrige smoke manual

## [2.1.0-alpha.140] — 2026-11-10

### Mudado
- Jogo para de travar com muitos bots (#1245)
- Emit google-site-verification meta on the home head (#1254)
- Add itch.io embed wrapper and allow itch.zone ancestor (#1252)
- ci: harden post-deploy smoke classification (#1255)
- Remove 157 eval scripts with no caller anywhere in the repo (#1256)
- ci(browser): validar agregado do portão em staging (#1246)
- ci: acelerar pre-push e isolar gates pesados (#1257)
- fix(ui): manter ação privada visível no boot v3 (#1250)
- Use English bot updates and retire obsolete review requirements (#1262)
- feat(cf): spike do site no Cloudflare Workers (fase 1 da migração) (#1261)
- fix(audio): voz é do personagem e rádio dos bots chega ao multiplayer (#1263)
- ci: shard heavy simulations and publish timings (#1267)
- Medição ligada por padrão: recusa explícita desliga (#1264)
- Cortar build de preview, cache de packs e log por requisição na Vercel (fase 0) (#1258)
- chore: régua eval:lixo (LX1-LX5) + bloco 1 da limpeza (#1259)
- chore: limpeza de órfãos lote 2 (#1272)
- feat: preview Cloudflare por PR (#1271)
- Segredos de SSR em runtime no Workers: env-runtime + ponte de bindings (achado 1 do spike CF) (#1276)
- ci: paraleliza contratos visuais e Flávio (#1275)
- Contagem de borda nomeia navegador interno de app (#1278)
- Pre-push e CI param de queimar uma hora por push (#1281)
- ci: rebalanceia equipamento TP sem novos jobs (#1282)
- feat: usar corosol.to nos links compartilháveis (#1285)
- feat(cf): publica Worker de staging em paralelo (#1283)
- fix(cf): restaurar geo e assets de áudio no Workers (#1284)
- docs(skills): personagem 3P pelo processo padrão do Studio (#1269)
- [REA] Adicionar impacto de pouso por superfície e vínculo de look (#1289)
- fix(login): continua OAuth quando a prova do convidado expira (#1296)
- feat: automate daily releases and build repair (#1290)
- fix(login): continua OAuth quando a prova do convidado expira (#1297)
- ci(preview): builda mudanças do adaptador (#1299)
- /app: landing leve para quem abre o jogo dentro de app (#1291)
- fix(ci): desbloqueia a promoção staging (#1286)
- lote release 08/11: jogo sem travar com muitos bots (#1245) (#1251)
- fix(ci): declara runner do preview pulado
- ci(preview): builda mudanças do adaptador
- style(ci): compacta comentario de geo da borda
- fix(login): separa recuperação por provider
- fix(login): continua OAuth quando a prova do convidado expira
- fix(login): separa recuperação por provider
- fix(bot): classify batches from verified complete diffs
- fix(bot): verify complete release diff before merging
- fix(bot): preserve feature routing and require positive English detection
- fix(release): resolve hostname e trafego duplicado
- test(game): usar ID canônico do córrego
- docs(game): atualizar âncoras da matriz
- chore(ci): remover diário do diff da PR
- fix(bot): require main ancestry and lockfile-free Node setup
- test(smoke): detect locale from rendered faction label
- fix(bot): secure dependency reinstall and batch review resolution
- Constrain preview build timeout
- Satisfy Cloudflare workflow gate requirements
- fix(login): continua OAuth quando a prova do convidado expira
- fix(bot): refresh release ancestry refs explicitly
- fix(bot): require approval and clear human blocks for batches
- fix(landing): alvo do iOS com uma autoridade https e fiação testável
- fix(bot): bind automerge to evaluated head
- fix(bot): block merges while review is pending
- Detect chat smoke locale from rendered UI
- fix(ci): permite config do Worker staging
- fix(bot): protect quality gates from build repair
- test(ci): enforce automerge decision ordering
- fix(bot): reject missing hotfix ancestry evidence
- fix(ci): nao mede GPU real em SwiftShader
- test(game): ampliar timeout da régua de pouso
- Fix preview artifact gating and chat smoke collector
- fix(ci): align bot merge policy guards
- test(smoke): cover remaining chat locale labels
- fix(cf): respeita teto de timeout do deploy
- docs(game): regenerar matriz de armas
- fix(cf): preserva contrato do gate smoke
- fix(ci): executa preview CF do branch base
- fix(ci): split Cloudflare preview deploy
- fix(ci): isolate Cloudflare preview secrets
- test(smoke): localize chat assertions
- test(bot): retire CI fixture debt
- docs(bot): document release and PR language policies
- feat(bot): require English PR titles and descriptions
- feat(bot): repair failed builds with isolated Codex jobs
- test(bot): add build repair trust guards
- feat(bot): merge safe PRs into daily release batches
- feat(bot): classify releases and assign bugfixes
- test: register share origin in fast suite
- test(smoke): accept edge locale labels
- docs: comentários da landing e do privacy-runtime no teto de 2 linhas
- test: harden share link gates
- fix(ci): resolve bloqueios da promocao staging
- feat: use corosol.to for shared links
- fix(cf): restore geo and audio assets on Workers
- docs(cf): registra prova do staging
- fix(cf): torna issue de paridade shell seguro
- feat(cf): publica Worker de staging em paralelo
- ci: rebalanceia contratos de equipamento TP
- fix(game): respeitar altura da água no pouso
- feat(borda): landing /app para quem abre o jogo dentro de app
- ci(pre-push): scripts/ci/*.py são core (eval:fixture cobra o selftest)
- docs: changelog dos portões de CI
- ci(smoke): smoke-cf e FX2 saem do vermelho crônico do staging
- ci(pre-push): o teste das suítes é transversal como o seletor
- ci(pre-push): base mais próxima entre main e staging; skills e markdown são core
- test(suites): eval:servertraffic entra no baseline da suíte fast
- ci: separa visual-map de materiais
- ci: isola contrato ferro-balcao
- ER1 pega leitura de env por alias e destructuring (review do estraga-codigo)
- ci: separa integracao comportamento e escolta Flavio
- CI: passo --varre precisa das sentinelas no próprio env
- chore: disparar validacao do smoke por SHA
- Segredos de SSR saem do build e viram leitura de runtime (achado 1 do spike CF)
- fix(ci): prepara three no shard de grafite
- fix: vincular smoke ao preview do commit
- fix(borda): comentário da classe de app dentro do teto
- docs: registrar preview Cloudflare validado
- fix: considerar config do Worker no filtro
- fix: restaurar executor do preview Cloudflare
- chore: disparar preview após token dedicado
- chore: reexecutar preview Cloudflare
- fix: tornar preview opcional e registrar asset ausente
- chore: permitir config de preview na raiz
- docs: registrar permissão ausente no preview
- docs: detalha shards e selecao do pre-push
- feat(pre-push): seleciona scripts e workflows alterados
- ci: divide contratos visuais e Flavio em shards
- fix: permitir token dedicado no preview Cloudflare
- feat: publicar preview Cloudflare por PR
- chore: arquiva históricos e pastas privadas
- chore: remove geradores raiz órfãos
- chore: remove órfãos eval da lote 2
- chore(docs): regenera bloco de scripts com eval:servertraffic
- feat(borda): nomear navegador interno de app na contagem de tráfego
- docs(skills): personagem 3P passa pelo processo padrão do Studio
- fix(eval): lixo conta rename como adição (--no-renames) e prova com mutante
- Chave do cache de packs vira sha256 da URL inteira
- test(eval): eval:lixo é passo novo da suite fast, fora do baseline congelado
- ci(eval): add runner timings and optional core parallelism
- ci(browser): split livestock checks by id
- ci(invariants): shard simulations by family and map
- test(audio): VOZ8 executa o produtor real do room.js; mutantes exigem saída 1
- chore(audio): encurta comentários novos (régua comentario)
- fix(audio): voz é do personagem e rádio dos bots chega ao multiplayer
- docs(review): retire obsolete reviewer requirements in historical records
- chore(review): remove retired provider references from CI fixtures
- feat(privacidade): medição ligada por padrão, recusa explícita desliga
- fix(cf): middleware lê API_PROXY_SECRET e PUBLIC_API_BASE em runtime; adaptador.mjs no gatilho
- test(cf): _headers/_redirects gerados de vercel.json, réguas de paridade e runbook da fase 1
- feat(cf): adaptador por ADAPTER, Worker csb-spike e imagens em resvg-wasm nas duas bordas
- build(deps): @astrojs/cloudflare 14.3.4 e wrangler 4.158 para o spike do Workers
- chore(limpeza): bloco 1, só o que tem zero chamador
- feat(eval): régua eval:lixo, PR não nasce com lixo (LX1-LX5)
- Registrar o PR #1258 no status do runbook
- Cortar build de preview, cache de packs e log por requisição na Vercel
- fix(bots): write public PR updates in English
- test(ui): require visible private-room options
- test(vm): drop inconclusive local-weapon mutant
- test(vm): include initial weapon in MP boot budget
- Remove 157 eval scripts with no caller anywhere in the repo
- ci(workflow): isolate heavy and external checks
- ci(eval): select lightweight pre-push suites
- fix: exclude /api/* proxy failures from site smoke
- Regenerate docs blocks for check:fast with eval:portalembed
- fix: keep backend smoke noise out of site gate
- Emit google-site-verification meta on the home head
- ci: harden post-deploy smoke classification
- test(game): proteger vínculo visual e régua de look
- feat(game): adicionar impacto de pouso por superfície
- Add itch.io embed wrapper and allow itch.zone ancestor
- chore(docs): regenera bloco derivado (autofix)
- fix(ui): preserve private-room actions during v3 boot
- ci(browser): replace aggregate heredoc with python -c
- test(vm): drop inconclusive local-weapon mutant
- Regenerate the weapon matrix line anchors
- Give the plane LOS clause the Game scratch vectors
- Inject the static raycast index so shot_surfaces stays three-free
- test(vm): include initial weapon in MP boot budget
- ci(browser): indent aggregate heredoc
- chore(docs): regenera bloco derivado (autofix)
- Regenerate the weapon matrix line anchors
- Trim the light-layers comment to the two-line limit
- Log the bot-count stutter fix in the changelog
- Add bots-perf rulers for bot-count stutter
- Add a mutation hook that restores the old all-hits LOS path
- Regenerate ARCH.md for the new game.js methods
- Key the VIP line-of-sight memo on the LOS function too
- Keep lights visible to every post pass layer
- Render character contact shadows in a single pass
- Reuse noise buffers for synthesized gunshots and steps
- Stop per-frame shader key churn from bot shadows and team halos
- Index static occluder meshes for every map
- Memoize the VIP line of sight within a Flávio sim step
- Stop bot line-of-sight checks at the first occluder hit
- Index colliders in an XZ grid for _collide

## [2.1.0-alpha.139] — 2026-11-08

### Mudado
- Release sai na hora quando a main recebe um lote já testado (#1239)
- Lobby: Operação Flávio primeiro; Quests e skins embaixo de Amigos online (#1240)
- Add /en as the crawlable English home (#1243)
- fix(mp): expor sala privada e reduzir stalls do mantle (#1241)
- Flávio: cobertura nas laterais e arma caída pegável (#1242)
- feat(client): randomize anonymous initial character (#1247)
- fix(ci): exigir mutantes aplicadas no contrato de personagem (#1249)
- lote release: promover staging para main (#1248)
- test(client): detect unapplied character mutants
- test(client): cover anonymous character bootstrap
- Point the card-resenha proof at the renamed LF1 clause
- feat(client): randomize anonymous initial character
- test(lobby): isolate card-resenha failure
- Add /en as the crawlable English home
- chore(docs): regenera bloco derivado (autofix)
- Regenerate ARCH.md for _botPegaArma
- Give the Flávio side lanes real cover every ten meters
- Add a 12-triangle baked cargo crate for Flávio cover
- perf(mp): index mantle colliders before sampling
- Let the Flávio escort leave dropped weapons for the player
- docs: changelog do lobby com Flávio primeiro
- test(lobby): réguas do painel do Flávio e das colunas (LFB6)
- chore(lobby): tira a miniatura do card de canto da revisão de assets
- feat(lobby): Operação Flávio primeiro, quests e skins sob amigos online
- fix(ui): expose private room action in legacy lobby
- Ship the release train at once when main merges a tested lot

## [2.1.0-alpha.138] — 2026-11-07

### Mudado
- fix(javaporcos): restaura wallpaper e desacopla Treta Pop (#1227)
- fix: remover flickering da calcada dos javaporcos (#1229)
- release: promover staging para produção (#1230)
- Operação Flávio: escolta 6×6, embarque pela escada e PT-38 da fábrica (#1232)
- Operação Flávio no lobby e monitor de produção limpo (#1236)
- Pixel do X na linha de release, com insertBefore corrigido (#1237)
- lote release 07/11: Operação Flávio (#1232, #1236, #1237) (#1235)
- Insert the X pixel script element instead of twq
- Serve unpublished candidate media in the boot budget proxy
- Feature Operação Flávio in the lobby and fix production monitoring
- Measure the secondary switch at the switch instant
- Board Flávio automatically and open the aircraft ring
- Let Flávio climb the stairs and board at the door
- Serve the factory X18 PT-38 again without paint
- Board Flávio through the real stairs door
- Trim new escort comments to the two-line ceiling
- Rush Flávio, hide escort tactics and fix prop scale
- Reframe the golden PT-38 to the approved pistol size
- Single-source the escort online suite
- Harden escort replay edge cases
- Address the Operação Flávio localhost replay
- Run the escort browser ruler as a local deploy gate
- Raise escort markings above the hangar slab
- Honor escort objective verdict on timeout
- Split the CI rules and site queue into parallel jobs
- Raise measured reguas-e-site CI timeout
- Preserve team color in spawn shield and factory scoreboard inputs
- Align escort CI gates with authoritative spectator split
- Fixture da régua de sala fornece a parede Javaporcos
- comentarios: comprime blocos remanescentes para o teto de 2 linhas
- comentarios: encurta blocos novos da Operacao Flavio para o teto de 2 linhas
- Isolate third-party boot noise from production HTML
- Complete Operação Flávio gauntlet feedback
- fix: use configured X conversion event ids
- Refresh weapon matrix and room mutation coverage
- fix: keep API gate aware of X modules
- fix: harden X conversion delivery
- Use concise Portuguese HUD comment
- Shorten escort comments for the repository limit
- feat: add X conversion tracking
- Keep matchRounds within the UI contract
- fix: remove z-fighting da calcada dos javaporcos
- Fix Operação Flávio gameplay and bot authority
- Improve Operação Flávio map routes and presentation
- fix(ci): amplia janela do gate Treta Pop
- test: align escort and boot fixtures with the mainline
- fix(ci): regenera matriz do arsenal
- fix(javaporcos): invalida cache do wallpaper
- fix(treta-pop): desacopla detecção de mapa Javaporcos
- test: atualizar âncora do mutante flash
- Corrija as provas de defesa e ambiente
- Complete o piso no acesso ao avião
- Traduza os comentários das garantias de embarque
- Corrige verificadores de inicialização, menu e escolta
- fix: restaura a cena quando o embarque falha
- Registra envio do anúncio Flávio
- Ajusta anúncio Flávio em paisagem baixa
- Registra envio da integração Flávio200
- Registra validação da integração Flávio200
- docs: registre validação integrada do Flávio
- docs(operacao): fixa a base da integracao Flavio
- test: exercita atraso do quadril no LOD apropriado
- test: ligar CTF e recarga pareada ao CI e preservar diagnóstico de boot
- test: confere o modo efetivo na contagem de partida
- test: modelar anúncio na jornada B7
- docs: preservar recibo da correção de autoria local
- test: medir rounds no modo efetivo do formulário
- docs: registrar quarenta cenários e par WebSocket final
- test: alinhar smoke à sequência real de embarque
- fix: preservar o VIP na troca de time offline
- docs: registrar reconciliação local do Flávio
- fix(net): preservar v7 e publicar objetivo em snapshot v8
- fix(flavio): aceitar identidade NPC no intervalo uint32
- feat(flavio): ligar embarque com passos e palco isolados
- fix: coleta recursos próprios de atores de apresentação
- Prepare asset reproduzível para o embarque
- Registre contrato e aceite estático do embarque
- fix: usa tempo real na apresentação de Flávio
- fix: preserva duração do objetivo na rodada decisiva
- docs: registra aceite local das quarenta partidas
- fix: mantém defesa e reagrupamento físico da escolta
- test: valida atalhos dirigidos na fachada do Flávio
- Proteja as travessias físicas e atualize o hash
- Ligue as portas do terminal às rotas dos guardas
- Registre o diagnóstico físico das portas do terminal
- fix: mantém os guardas no ponto físico da formação
- test(flavio): keep stale winner alive until snapshot transition
- fix(flavio): honor explicit current-round winner after reconnect
- fix(flavio): defend escort formation without chasing distant targets
- docs(ops): record complete Flavio seed balance rejection
- fix(operacao): preserve spectator presentation across round resets
- Exige prova causal nas réguas da Operação Flávio
- Add Flávio hangar emergency presentation
- fix(flavio): share visible prop geometry with the server
- fix(flavio): filter incompatible room options before creating
- fix(mp): retoma rodadas por identidade e resultado autoritativo
- docs: registrar revisão e sincronização do Flávio
- fix: preservar escolta na retomada e no menu
- test: percorrer anúncio antes de medir o lobby
- Mantém avião no quadro da cinemática
- Corrige mutação dos marcos de entrada no lobby
- chore: reduz notas redundantes na entrada do lobby
- test: compara retorno da recarga com controle no mesmo estado
- docs: registra pilotos de gameplay e revisão dos dois formatos
- fix: mantém marcha original na duração prevista e cancelável
- fix: alinha ondas de respawn e prova aplicação do objetivo online
- fix: preserva apresentação online e cobertura dos mapas CTF
- feat: apresenta Operação Flávio antes do lobby com capturas reais
- fix: sincroniza resultado online e encerra marcha do Flávio
- fix: converge codec dos modos no contrato v7
- fix: conecta apresentação online da Operação Flávio
- fix: reinicia avião da Operação Flávio entre rodadas
- fix: preserve selected mode across objectives
- fix: keep objective bots isolated from viewmodels
- fix: use native GPU for boot gate on macOS
- feat: finalize Operation Flavio mode
- fix: reconstruir escolta da Operação Flávio
- feat: rebuild operacao flavio airport
- Integrar a escolta aos contratos do cliente
- Implementar escolta autoritativa de Flávio
- Adicionar mapa da Operação Flávio

## [2.1.0-alpha.137] — 2026-11-03

### Mudado
- fix(audio): ambiência do v9 no ramo privado do fetch-audio (build de produção) (#1226)
- lote release: Javaporcos aberto a todos + luvas/origem, câmera/ombro, pouso com peso, strict v7, pack v9 (16 ambiente), migração corosolto.com.br (#1224)
- fix(audio): ambiência do v9 roda também no ramo privado do fetch-audio
- fix(net): igualdade estrita na primária — snapshot v7 sem economia não apaga arma

## [2.1.0-alpha.136] — 2026-11-03

### Mudado
- fix: medir grafites da Piscina com identidade canônica (#1202)
- fix: liga as réguas ao contexto e ao PBR atuais (#1203)
- fix: manter arma e luva no corpo em terceira pessoa (#1197)
- fix: medir salto de Lajes no integrador atual (#1205)
- fix: alinhar réguas da Mansão ao runtime atual (#1206)
- fix: sincronizar luvas TP sem reiniciar animações (#1204)
- fix: bake de grafite cancela sem entrada e ganha prova de determinismo (base atualizada do #1173) (#1211)
- Régua de mãos nas 26 armas sem mutar node_modules (base atualizada do #1170) (#1212)
- fix: integrar luvas e atualização TP em staging (#1208)
- [REA] Restaurar ambiência da Piscina (#1137)
- Respawn e troca de time limpam o estado de mantle e os buffers de salto. A composição preserva a curadoria de fauna e grafites e a propagação de falhas da CI. (#1155)
- Adicionar Caça ao Javaporco na Cidade Invadida (#1160)
- [REA] Câmera de ombro com troca lateral e colisão volumétrica (#1153)
- push direto em main/staging recusado: todo push vira PR (#1215)
- fix(vm): toda arma com pente declara parts.mag — a régua passava verde sem medir 24 delas (#1144)
- Compra no multiplayer, armas grátis só no Javaporcos, TRETA$ 2x no HUD (#1216)
- fix(ui): rearma a trava de Ctrl+W quando a tela cheia cai na pausa (#1136)
- fix(audio): nomes neutros no manifest — 15 URLs de marca saíam pelo carregador em runtime (#1145)
- fix(eval): lote autoral da piscina prova a permissao de pintura com mutante semantico (#1217)
- fix(net): overlay NET mede snapshots/s e banda pelo relógio do servidor, não por quadros (#1143)
- feat: compor Javaporcos, Arena e consistência visual (#1214)
- audio-pack v9: ambiência autoral dos mapas (plans/22) (#1218)
- lote release 02/11: Javaporcos, luvas, câmera/ombro, pouso com peso, ambiência autoral (pack v9), grafite e mãos (#1219)
- fix(release): cópias EN das páginas novas do #1101 (broken link no docusaurus en) (#1222)
- docs(i18n): cópias EN das páginas construtor-de-mapas e criar-mapa-com-ia
- ops: produção canônica passa a ser www.corosolto.com.br
- fix(javaporcos): variante devolve o stem do GLB, não o apelido
- fix(arena): veredito na morte esvaziando o lado de vivos
- fix(net): oferece todos os subprotocolos do codec no handshake do WebSocket
- ci(portao): divide o portão em 4 jobs paralelos + agregador
- docs(audio): procedência do ambiente sai de public/ — tools/audio/FONTE-ambiente.md
- docs(assets): FONTE.md público sem nomes de provedor nem caminho de sessão
- docs(javaporcos): faixas por domínio de coordenadas — cidade quadrada, anéis de r=max
- ci(lote): mantle no teto de 30 min da régua WT2
- fix(lote): veredito objetivo no placar de fim, música do menu pós-manifesto e teto do mantle
- fix(audio): ambiente-mapas só importa o harness quando constrói mapa
- feat(audio): ambiência autoral dos mapas no pack v9 (plans/22)
- fix(grafite): renew validated map input fingerprints
- chore(sim): refresh generated simulation fingerprint
- fix(map): preserve Quebrada physics with optional props
- fix: preservar caches e cancelar viewmodels descartados
- fix: encerrar banners e identificar versao dos erros
- fix: preservar input e identificadores do construtor
- fix: limpar temporarios de deadline e recusar CLI invalida
- Faz o mutante de relevo quebrar a funcao usada pelo Game
- Atualiza blocos gerados da composicao de fauna e transporte
- Encerra stream WebTransport no cabecalho acima do limite
- Corrige fixtures de fauna para o contrato de boot atual
- test(release): atualiza contratos da composicao Arena e Campo
- test(sdk): recusa infraestrutura como mutante detectado
- docs: regenera índices da composição Arena e SDK
- fix(mapas): valida dimensões sólidas e respeita rotação
- fix(campo): constrói vãos e cargas de obra legíveis
- fix(campo): separa reboco e vidro sem alterar oclusao
- test(net): usa protocolo 8 nas fixtures de taxa
- fix(net): publica indisponibilidade sem relógio confiável
- fix: alinhar fixtures ao vendor e ao áudio atual
- fix(mapa): refinar casario e unir bordas da encosta
- fix: version.js do merge anterior sai duplicada (regex pegou só o bloco do SIM_HASH)
- fix(net): drenagem em lote no protocolo antigo não inventa rajada
- fix(mapa): assentar casario e concreto do Campo
- ci: reguas-e-site no teto admitido pela wf-timeout (25 - 30 min)
- fix: version.js do merge anterior sai com marcadores de conflito
- fix(audio): família cs vira jogo — marca não mora em chave de manifest tampouco
- docs: regenerar links da matriz de armas
- test: atualizar referência dos pisos após curadoria
- fix(eval): exercitar grafites vivos e cobrir gatilho global
- fix(grafite): preservar cartazes manuais na curadoria
- ci: reguas-e-site ganha folga real de timeout (25 - 35 min)
- ci: teto do reguas-e-site acompanha o conteúdo que o staging puxou
- test(net): preserva compra e objetivo no snapshot v8
- fix(audio): inicia música do menu após a entrada
- fix(mapas): aplica curadoria também a cartazes manuais
- feat(mapas): reserva arte única por cenário
- fix(eval): mede boot pelo build de produção explícito
- fix: troca de lado usa o tamanho real da lista de spawns
- fix(eval): preserva origem pública e módulos do candidato
- fix(eval): lote autoral da piscina prova a permissao de pintura com mutante semantico
- fix(compra): Javaporcos fica sem loja também no online
- Meça o frevo pelos dois pés em movimento
- chore(push): push direto em main e staging é recusado — tudo vira PR
- fix(eval): menuprops leva o modoObjetivoAtual real pós-#1160
- fix(eval): versaoorigem leva o modoTelemetria real pós-r844
- Separe IDs vivos das provas históricas na régua
- Alinhe as fixtures ao mapa solicitado
- Use IDs canônicos nas sondas visuais dos mapas
- Prepare uma troca real no teste dos ícones de toque
- Vincule as capturas aos IDs reais dos mapas
- Confira a versão nos payloads reais da integração
- style: encolhe comentários novos ao teto de 2 linhas (réguas cm1)
- fix(eval): alinhar contratos dos instrumentos Javaporcos
- fix(eval): match-options acompanha o guard javaporcos no roundsMax
- test: cobre consumidor legado da ponte Three
- fix(eval): respawn-sp-preso acompanha o guard javaporcos do renascer SP
- test: alinhe a captura ao contrato atual da horda
- fix: preserve pacotes ao resolver o Three no arnês
- ci: aposenta o passo boot-assets --mutantes desta PR (fixture superseded)
- fix(compra): recola o saldo no topo da pilha quando o HUD recria
- fix: envie o placar da horda antes do primeiro abate
- docs(economia): seção do multiplayer implementada (nó + cliente)
- test(pickup): réguas medem o novo contrato de armas grátis
- style(hud): saldo TRETA$ dobra e gruda no topo da pilha de armas
- feat(compra): TRETA$ 2x acima da pilha de armas e compra remota no MP
- feat(net): pedido de compra no MP e sync do saldo/janela/equipamento
- feat(net): protocolo de snapshot v8 com reboque da economia de partida
- feat(compra): loja do MP lê a flag do nó; armas grátis no chão só no Javaporcos
- fix(eval): régua do READY do boot acompanha o veredito r844
- fix(eval): régua do veredicto do boot acompanha a decisão r844
- fix(eval): match-options acompanha o guard javaporcos no roundsMax
- fix(test): fauna curada reconhece o preload javaporcos do bloco real
- docs: Registrar composição do stack de pisos
- fix: Normalizar UV dos pisos da Quebrada e Escadão
- chore(docs): regenera blocos derivados e version.js pós-r844
- fix(eval): skin-profile-flow reconhece o preload javaporcos do bloco real
- test: Registrar baseline dos UVs dos pisos
- test: atualize a âncora do mutante de respawn
- chore(ci): re-dispara o synchronize após resolver a base com a main r843
- chore(ci): reentrega o evento synchronize (pr-fast não disparou no push 0213ef91d)
- fix(eval): réguas do menu e do backpedal acompanham o head mergeado
- test: Corrigir bindings da fixture de fauna
- chore: registra geração e BOOT atuais do CtrlW
- docs: alinhar limites da mata à geometria real
- Allow measured third-person equipment CI duration
- Clean cosmetic mutant files on worker timeout
- fix(ci): ajuste o timeout de réguas e site
- Atualize esperado do catálogo antes de provar mutantes
- fix: aplique pinturas equipadas nas golden de pistola e AK
- chore: remover linha vazia no fim do checker
- docs: descreva o controlador causal de grafite
- Corrija o alias Piscina e preserve a curadoria
- fix: respeite o tempo de saque declarado pelo jogo
- fix(eval): medir filtro jogável do multiplayer
- test: Exija os quatro lotes no controle de permissão da Piscina
- Corrige o driver causal do batch de grafite da Piscina
- docs: Registre adoção dos hooks de mãos e gates focais
- docs(java): checkpoint repaired integration gates
- fix(multiplayer): keep PvP room callers separate from horde
- docs: regenera AGENTS/comecando após o merge da base (docs:check)
- fix(eval): complete o contexto das fixtures de boot
- test(multiplayer): freeze real client room caller contract
- fix(quality): derive mutant census from current catalog
- Reduza construções repetidas nos fixtures de fauna
- fix(eval): Preserve a régua estrita de mãos separada
- fix: Recupere o manifesto TP após falha temporária
- test: Meça retry transitório do manifesto TP
- docs: registrar integração local do cliente e backend v8
- docs: registrar checkpoint causal do ORC2
- fix: medir início dos cartazes no ORC2
- fix: alinhar a malha do córrego ao campo de altura
- fix(eval): repair Javaporco checker surfaces and mutation targets
- fix: negociar snapshots v8 antes de aceitar a sessão
- docs: registrar checkpoint causal do ORC2
- fix: medir início dos cartazes no ORC2
- chore(docs): regenera bloco derivado (autofix)
- Preserve v7 ao integrar o codec cooperativo v8
- fix: preservar diagnóstico dos preloads do corpo
- docs: descrever o controlador de mutações das mãos
- docs: remover contagem desatualizada dos mutantes TP
- fix(eval): valide mutantes de mãos com recibos
- fix: isolar luvas pela origem efetiva do corpo TP
- test: medir origem das luvas no corpo TP
- docs: registrar revisão e checkpoint da factory Drip
- feat: extrair luva da origem cosmética Drip
- test: fornecer origem do corpo na fixture de preview
- fix(eval): resolve three via hooks de import em vez de mutar node_modules
- fix(ci): cobrir helper de resposta no gatilho do portão
- test(fauna): consolidar QA G/P e prova de corpo no MOV
- test: isolar mutações de procedência em terceira pessoa
- fix: reconhecer rótulos e lote reais de Mansão
- fix: vincular luvas ao corpo realmente clonado
- fix: atualizar derivados das fontes de luvas
- fix(eval): restaura contrato de assets e teto da Mansão
- fix(regua): valida escada antes de ler a posição
- fix(regua): ancora LS6 no salto aprovado
- fix: preservar falhas de infraestrutura nas réguas TP
- fix: sincronizar luvas TP sem reiniciar animações
- docs: precisar a contagem dos controles de telemetria
- fix: ligar a régua local ao material PBR do Córrego
- fix: medir o DPR enviado pelas funções reais de desempenho
- fix: reparar a régua de grafite da Piscina
- fix: reparar o mutante de revisão do manifesto
- fix: limpar o desenho repetido na luva em primeira pessoa
- test: declarar a seleção de luva na fixture de fauna
- fix: carregar as duas partes da luva no corpo
- fix: preserve arma e luva na terceira pessoa
- ci: separa validação do mantle sem enfraquecer o portão
- test: atualiza o golden após o pulo 5.6
- test: cobrir trajetória de mantle em passos de50ms
- fix(regua): recusa erro de infraestrutura em mut:mantle
- fix: descarta travessia ao trocar de time
- chore(docs): regenera bloco derivado (autofix)
- Registra envio normal e próximos passos do PR1138
- Registra validação da integração do PR1138
- Registra validação da integração do PR1155
- docs: preserve validação e envio da Arena
- docs: registra envio e próxima integração local
- docs: registra causa e recuperação dos loaders locais
- docs(ops): registra boot do build completo e calibração de mídia
- fix(eval): registra referência de família ausente como sem medida
- test: usa backend gráfico padrão do Mac no orçamento de boot
- test: executa os fluxos de modo e fecha falsos positivos do boot
- fix: cancelar rearme tardio do teclado ao pausar ou sair
- test: exigir morte semântica da fluidez e rodar movimento no CI
- test: instrumenta o carregador real dos rigs nas provas CPU
- fix: limpar mantle entre rodadas e animar remoto no ar
- Medir janelas abertas e terreno sob os refúgios
- Corrigir o contrato das clareiras e da grade de altura
- Exibir o empate no resultado e no compartilhamento
- Alinhar as fichas às seis frentes e à arena atual
- Retirar os dois carros NC novos da publicação
- fix: incluir ponte three no gatilho do navegador
- fix: servir dependencias locais na regua de boot
- fix: preparar three nas reguas em checkout limpo
- Registre revisão e integração do SDK
- fix: corrigir respawn da vila e sondas numericas nas arestas
- Evite revisão trocada no preview do construtor
- test: exigir abandono do alimento cercado antes de aprovar desistencia
- test: cobrar regras da horda na CI e detectar perda do contorno
- ci: reservar tempo para auditoria dos 21 mapas
- test: comparar objetivo com snapshot atual
- test: exigir consumo real do objetivo no cliente
- test: corrigir fixture da corrida de introducao
- test: preservar captura nos mapas de entrada rounds
- fix: corrigir HUD remoto e contato da horda
- perf: calcular limites estaticos na auditoria de mapas
- docs: registrar arsenal e preview dos javaporcos
- fix: entrega orientação autorada dos mapas ao jogador e aos bots
- docs: registra revisão integral antes do envio de rede
- fix: preservar apoio das patas ao parar
- docs: registra revisão integral antes do envio de áudio
- test: alinha fixtures TP ao loader de produção e prova recuo
- test: corrige fixtures TP e exige mutantes de recuo no CI
- Mostre presas nos abates dos javaporcos
- Meça o tempo de cada mapa na auditoria
- docs: corrige evidência do merge de áudio
- Reduza o comentário do diagnóstico de rede
- Registre a checagem visual do preview Javaporcos
- Confira a origem nos payloads reais de perf e match
- Valide o boot na branch de câmera sem perder seus ajustes
- Valide o boot do menu na branch de rede
- Preserve a origem e ordem dos assets nos redirects
- Recuse assets falhados na medição do boot
- Exija a falha correta nos mutantes do boot
- Carregue só os props auditados no lobby da Praça
- test: usa o backend gráfico padrão do Chrome no macOS
- fix: marca taxa indisponível com relógio de simulação parado
- fix(audio): reject invalid manifest families in required CI
- docs(weapons): regenerate matrix source links after camera fix
- Registre o preview publicado e o orçamento da horda
- Registre MAPCHECK verde da Cidade Invadida
- Preserve a continuação do gauntlet e do canário
- test(camera): reject unapplied HUD mutants in the required gate
- Registre a revisão e os testes reais da cidade
- Ajuste os controles da invasão no lobby
- fix(camera): align TP hints and enforce camera gates in CI
- Proteja os vãos e o patamar da torre
- fix(camera): reserve N and Shift+N for view controls
- Registre o gauntlet da cidade e sincronize os índices
- Dê curvas e flancos à horda e mostre seus abates
- Integre a sala cooperativa sem humanizar a horda
- Apresente Javaporcos no lobby com arte GPT
- Concentre a invasão na cidade com 4 a 8 defensores
- Abra a torre e mais casas da Cidade Invadida
- Silencie as falas políticas no modo Javaporcos
- test: exigir navegação válida na plataforma elevada
- fix: validar relevo e identificadores do construtor
- Registra validação do construtor após main atual
- Corrige colisão e validação dos props carregados no construtor
- Registra validação de áudio após sincronizar main
- test: impedir vacuidade no contrato de áudio
- fix: preservar proporção e liberar cenas da prévia
- fix: publicar posições XYZ nos ambientes da Piscina
- fix: preservar mapa ao importar JSON inválido
- docs(javaporcos): registre o preview dos três mapas para teste
- fix: limitar grade do construtor ao viewport
- fix(javaporcos): alinhe o relevo da vila e complete a página de mapas
- docs: reter SDK para reparos da revisão independente
- fix(javaporcos): complete a ambiência dos mapas e ajuste os refúgios
- ci: rodar contrato de áudio dos mapas no portão
- fix(javaporcos): libere os sobrados e proteja as escadas
- fix(javaporcos): liberar vias e alinhar colisão das coberturas
- feat(javaporcos): preservar produção dos três ambientes e interiores
- Registra armas GLB na criação da partida real
- fix: preserva as armas pré-carregadas dos bots
- docs(javaporcos): registra preview da morte e estado dos mapas
- docs: registra edição e exportação de spawn no navegador
- docs: registra rebase validado e gate de armas ainda pendente
- fix: orienta seta do construtor pela visão real do spawn
- fix: estabiliza pose após animação de morte
- docs(javaporcos): registra três pilotos de arquitetura no Mint
- docs: registra avanço remoto antes de integrar reparo
- fix: restaura alvo de rounds no formato da partida
- docs(javaporcos): registrar push e validacao do preview
- fix(javaporcos): traduzir o confronto triplo no loading
- fix(javaporcos): completar fixtures de carregamento e audio
- chore(javaporcos): catalogar os pacotes Mint prontos
- fix(javaporcos): expor regras solo no menu atual
- feat(javaporcos): variar a aparencia da horda com modelos Mint
- feat(javaporcos): disputar territorio com tres faccoes e refugios
- feat(javaporcos): separar tres faccoes e regras de sobrevivencia
- feat(javaporcos): abrir mata exploravel em seis frentes
- fix(javaporcos): isolar intro por tentativa de lancamento
- feat(javaporcos): dispersar bandos e tombar corpos de lado
- feat(javaporcos): apresentar praga na entrada apos carregar
- fix(javaporcos): mostrar defesa cooperativa e retomar setores limpos
- fix(javaporcos): reconhecer gravacoes runtime no pacote privado
- test(javaporcos): integrar imports e réguas do pre-push
- feat(javaporcos): explicar a praga antes da partida
- feat(javaporcos): nomear times e alternar wallpapers visíveis
- test(launch): atualizar fixture do nascimento da partida
- test(javaporcos): registrar física do pasto ampliado
- fix(viewmodel): preservar atributos da tampa da AK
- feat(javaporcos): ampliar campo e cinturão de mata
- feat(javaporcos): saquear seis lojas e disputar domínio
- feat(javaporcos): reproduzir grunhidos e guinchos reais CC0
- Dá passada com apoio no chão aos javaporcos
- Registra push e validação do wallpaper javaporcos
- Corrige régua do loading com wallpaper do mapa
- Lixo de guia que se vê da câmera do centro
- Cupinzeiro sem orelhas de gato
- Halo na lâmpada do beco
- Lâmpada do beco com cone a 32 e lente mais quente
- Forro de tábua no beiral dos telhados
- Régua ORC2 para os telhados em lote
- Telhados de 4 águas num lote por material
- Rodapé do beco em reboco descascado com relevo
- Folhagem deixa passar mais luz por baixo
- Hemisfério do javaporcos volta a 1,35
- Atualiza map_check.json do javaporcos com a rodada 4
- Saco e caixa GLB somem mais perto
- Lixo encostado na guia da rua do centro
- Torrão do cupinzeiro em malha própria e simples
- Puxa o céu do hemisfério para o lilás
- Cupinzeiro com lóbulo fundo, ruído e torrinha
- Saco de lixo em monte, amassado e tombado
- PropBatch aceita escala por eixo e inclinação
- Clareia o albedo do muro de bloco
- Cortina da janela deixa de ler grade de tábua
- Luz do beco vira cone para o chão
- Clareia a trilha da mata sem amarelar
- Hemisfério volta a escurecer e esfriar menos
- Atualiza map_check.json do javaporcos com a cidade da rodada 3
- Fusca 1968 sai da lista de carro comercial da régua
- Rua do centro com fila de carros, caçamba e bar
- Carro velho repintado por instância
- Sombra de carro por caixa no lugar do GLB
- Muro de bloco com mancha e junta
- Fundo do beco com reboco, portão e pichação
- Poste de sódio e fios no rasgo de céu dos becos
- Janela com cortina e cômodo atrás do vidro
- Saco de lixo com brilho de plástico
- Desgaste da faixa de pedestre mais curto
- Atualiza map_check.json do javaporcos com a mata nova
- Régua da mata javaporcos: trilha, copa, cupinzeiro
- Cupinzeiro do javaporcos em domo de 3 lóbulos
- Copa do javaporcos desce no tronco, sem pirulito
- Trilha do javaporcos deita na normal do barranco
- Trilha do javaporcos deixa de ler piche
- Clareia e esfria o hemisfério do javaporcos
- Faixa de pedestre gasta sem veio de tábua
- Atualiza map_check.json do javaporcos com a cidade nova
- Régua da cidade javaporcos: icosaedro, janela, carro, poste
- Dezesseis carros encostados na guia, só licença comercial
- Letreiro pintado, porta de aço e cadeira de bar nas lojas
- Decalque de lixo, poça e faixa no chão da cidade
- Janela com vidro recuado, moldura e grade grossa
- Saco, entulho e moita do javaporcos sem icosaedro
- Poste redondo com luminária e luz na praça
- PBR do Poly Haven em rodapé, muro, loja e poste
- Cimento do beco javaporcos ganha junta e rachadura
- Atualiza map_check.json do javaporcos com a mata nova
- Capim do pasto javaporcos menos amarelo
- Mata e chão até o horizonte no mapa javaporcos
- Tira as árvores GLB da clareira do javaporcos
- Copa da mata vira cartão de folha escaneada
- Esfria a luz de sombra do mapa javaporcos
- Troca o céu chapado do javaporcos por panorama
- Atualiza map_check.json com o mapa javaporcos novo
- Orla da mata volta a fechar atrás da samambaia
- Documenta o layout de pasto, frentes e becos
- Props realistas posicionados no mapa javaporcos
- Texturas PBR no chão e nas paredes do mapa javaporcos
- Capim do pasto sem verso preto no mapa javaporcos
- Corrige a leitura do domínio no mapa novo
- Ficha do modo documenta o domínio e o A/B
- Onda com bicho escondido vira no relógio
- Domínio por setor substitui os três objetivos
- Fúria da horda cresce com o relógio da partida
- Simulação da partida inteira mede domínio e becos
- Setores de domínio da cidade no mapa javaporcos
- Becos entre fundos de casa no mapa javaporcos
- Pasto e 3 frentes de trilha no mapa javaporcos
- Texturas de pasto, beco e trilha no mapa javaporcos
- Texturas PBR do Poly Haven para os javaporcos
- Mato, arbustos e troncos realistas dos javaporcos
- Postes de madeira com fiação e transformador
- Lixo e mobiliário de rua realistas dos javaporcos
- Carros realistas no catálogo dos javaporcos
- Régua de acervo cobra licença e teto dos javaporcos
- Pipeline dos props realistas dos javaporcos
- feat(loading): a espera do mapa javaporcos mostra a horda
- docs(mapa): artes-conceito do layout com pasto e 3 frentes
- docs(mapa): as duas tabelas de cotas que saíram do código
- refactor(mapa): as cotas do relevo e da mata apontam para o doc
- feat(audio): o javaporco rosna, carrega e morre
- feat(horda): ondas gigantes, fúria e o bicho colado no chão
- feat(mapa): a cidade dos javaporcos sai do blockout
- feat: animate javaporco deaths with blood
- O bake de grafite cancela quando falta entrada na cena
- O lote dos props da piscina volta a levar a permissão de pintura
- chore(docs): regenera bloco derivado (autofix)
- fix: model objective maps as explicit modes
- fix: use native GPU for boot gate on macOS
- fix: finalize Javaporcos mode
- Liga a régua de mãos com os mutantes no melee-vm e a versão com catálogo no check:vm
- Régua de mãos passa a medir as 26 armas em todas as rotas e o rig de cada uma
- Cobrir rounds próprios do modo horda
- Integrar a horda aos contratos do cliente
- Replicar e verificar a horda autoritativa
- Implementar invasão em oito ondas
- Adicionar cenário da invasão dos javaporcos
- Medir a causa real do desbloqueio da splash
- fix: cobrir volume completo da câmera
- chore: atualizar índice de símbolos da câmera
- docs: reduzir comentário dos probes
- feat: tornar câmera de ombro mais dinâmica
- docs: regenerar documentacao apos renomear caminhos do manifest
- chore(docs): regenera bloco derivado (autofix)
- fix(net): comentarios de campo abaixo do teto do CM1
- fix(net): JSDoc do medidor dentro do teto de 2 linhas do CM1
- fix(net): separa cabecalho do JSDoc para o CM1 contar blocos certos
- docs(net): historia do defeito migra para o cabecalho da regua
- docs(changelog): registrar ambiência da Piscina
- docs(changelog): registrar Vira-Casaca
- fix(net): comentario do relogio do servidor dentro do teto de 2 linhas
- test(menu): cobrir Vira-Casaca no seletor legacy
- feat(game): lançar modo Vira-Casaca
- fix(audio): restaurar ambiência da Piscina
- test(eval): régua do Ctrl+W passa a medir o navegador
- fix(ui): rearma a trava de atalhos quando a tela cheia cai
- fix(eval): vm-consistencia mede o caminho assado em vez de sair 25/25 calada
- fix(eval): a rede do SUSPEITO da PRV9 não via `ak47`
- fix(audio): nomes neutros nos caminhos do manifest de exemplo
- test(audio): régua que reprova marca de terceiro em manifest versionado
- fix(net): mede snapshots/s e banda pelo relógio do servidor, não por quadros
- docs: Mova o contrato JSON para o guia do construtor
- fix: Limite grade e preserve edição no construtor
- docs: verify map editor export through CLI
- feat(mapas): validate exported JSON file with map gate
- docs: registrar que mapa-como-dado ja existe (arquitetura, CONTRIBUTING)
- docs(mapas): pagina do construtor, good-first-issue e cross-links
- feat(construtor): editor visual de mapa (public/construtor.html)
- test(mapas): prova in-engine do formato JSON (eval:mapjsonboot)
- feat(mapas): relevo no formato mapa-como-dado (rampas, plataformas, agua, props)

## [2.1.0-alpha.135] — 2026-11-01

### Mudado
- fix: fauna curada 5 mapas/10 animais + censo honrado em mobile (follow-up #1192) (#1193)
- Colete e capacete estilo CS (mecânica, sem loja) (#1159)
- Adiciona a granada flash com cegueira estilo CS (#1163)
- Tiro sai da boca da arma na tela (3P, bots, remotos, 1P) (#1164)
- Ajusta a hitbox de cabeça à malha de cada personagem (#1166)
- fix: preserva Arena nos três eventos de telemetria (#1195)
- Quebrada: orientar fachadas e espaçar a vegetação (#1196)
- fix: alinha origem dos efeitos ao cano físico da AK (#1194)
- release: publicar fauna, Quebrada, AK e telemetria (#1199)
- test(vm): rejeita amostra trocada após respawn
- fix: valida grafites da Quebrada com a fauna integrada
- fix: regenera grafites da Quebrada nas fachadas atuais
- fix: mede placares da AK após calibrar a boca física
- fix: cure manchas de mato nas vielas da Quebrada
- test: recuse argumentos inválidos na telemetria
- docs: registre validação da boca física da AK
- fix: preserve modo Arena na telemetria
- fix: ancora o flash da AK na face física do cano
- test: rejeita prova vazia na régua da Quebrada
- fix: orienta três casas para a viela da Quebrada
- fix: keep curated fauna census under low quality on real devices
- Align Escadao curated fauna with the rendered terrace
- Expand curated fauna census to all cats and hens in five maps
- Bind curated fauna to supported routes in three more maps
- Fix authored fauna height during movement and recovery
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)

## [2.1.0-alpha.134] — 2026-11-01

### Mudado
- fix(hud): separa infraestrutura de detecção de mutantes (#1186)
- fix(issues-bot): triagem idempotente e bootstrap que pula de verdade (#1134)
- [REA] Quitar a dívida de cobertura dos viewmodels (#1141)
- fix(ci): exigir prova semântica dos mutantes (#1182)
- Corrige veredito do runner para erro com status zero (#1189)
- fix: usar fauna curada no Escadão e em Lajes (#1192)
- Integra a composição visual b808 revisada, incluindo #1179, #1190, #1191 e #1192. Operação Flávio #1158 excluída. CI aplicável passou, revisão atual adjudicada,17 fios resolvidos e crítica independente Native CLEAN_SCOPED. Limites de arte, mobile/MP, suíte ampliada e release permanecem na descrição e no ledger. (#1188)
- docs: registra integração revisada da fauna e próxima publicação
- Registre a composição visual e as provas de boot
- Registre a validação real do coletor de boot
- Aguarde os recibos exatos do relatório de boot
- Ajuste a escala dos tijolos nas duas fachadas da Quebrada
- Registre as correções visuais e os gates pendentes
- Evite repetir cartazes na Brasília pequena
- Meça a entrega de KeyW no evento do chat
- Ajuste o punho livre no preview do Esquerdomacho
- Clarify runtime fauna gate browser-error coverage
- Reject fauna turn rates that consume the full escape alert
- Atualize links gerados após filtro de pickups
- fix: keep Lajes cat escapes clear of roof obstacles
- fix: require explicit server origin for fauna CI capture
- Registre a validação do filtro e a fila visual atual
- docs: clarify fauna menu behavior on automatic mobile
- Esclareça o comando de contraprova de pickups
- fix: walk curated fauna back along its recovery heading
- Restaure o filtro de pickups por modo
- test: pin curated fauna pivot action and rate contract
- Atualize a prova de grafite para R21
- fix: align curated fauna before translating into a turn
- fix: smooth curated animal turns across route reversals
- test: cover fauna registry and bound local capture timeout
- test: audit instantiated fauna in the browser CI gate
- fix: reject incomplete and duplicate fauna map census
- Registra composição visual e prova de compatibilidade
- fix: mostra o aviso de prévia indisponível no hub
- fix(eval): align isolated fixtures with fauna lifecycle
- fix: preserva preview sem Object.hasOwn
- docs: qualifica evidência histórica de boca do cano
- fix: avisa quando a flash pública fica indisponível
- fix(menu): dispose retired backdrop ambience on rebuild
- test: fechar controles da fauna e do menu
- docs: registra composição visual e provas R63
- fix: settle lobby poster before releasing model handoff
- Liga armadura e consumidor real de ADS à CI pública
- Registra composição revisada e verificação real de previews
- fix: synchronize lobby dances with motion preference
- Exige aridade real dos atributos nas fachadas Campo
- fix: retain legacy preview visibility and avoid idle redraws
- fix: mantém identificação do equipamento no cartão do lobby
- Registra composição de skins e estado atual do inventário
- fix: preserva a identidade da skin quando o preview 3D falha
- Traduz as legendas dinâmicas do preview de skins
- Registra correção do verificador e validação de toque
- Meça o UV das fachadas mescladas do Campo
- fix: acorda o boot após reposição do inventário na compra
- Registra o gate de grafite e a pistola ativa no preview
- Aceita linha vazia na stack do cancelamento
- Mede módulos locais sem depender do status remoto
- Serve dependências locais no orçamento de boot
- Registra a consolidação visual e a verificação do preview
- Atualiza a integração linear do acabamento visual
- Registra a composição da stack de acabamento visual
- Consolida o acabamento das fachadas do Campo
- fix(qa): provar falhas de grafite sem aceitar erros de infraestrutura
- Evita retarget do PR para o próprio commit
- Ancora fauna no piso e corrige os contratos de captura
- Usa fauna texturada do acervo em Escadão e Lajes
- Corrige a chamada do auditor visual e o timeout de visão
- Alinha o changelog e o contrato da grade ao jogo atual
- Alinha fixture da loja ao cancelamento compatível
- Corrige a prova do perfil próprio no orçamento de boot
- Mantém manifesto de skins compatível com navegadores mobile
- Evita esperar manifesto para equipamento inutilizável
- Atualiza as pendências já encerradas das facas
- Recupera o contrato estrutural do Ferro Velho
- Invalida callbacks de ciclos anteriores do retrato compacto
- Cancela o retrato anterior quando a skin não tem pôster
- Evita sobreposição do personagem nos controles mobile
- fix(ui): release hidden preview images on navigation
- fix(mobile): restore compact equipment preview and pose control
- Carrega só os props usados pela Praça
- Invalida cartões ao navegar e exige posse na apresentação equipada
- Reconcilia mídia visível e congela prévia com movimento reduzido
- Contém renderizadores no mobile compacto e restaura o preview 3D
- fix(boot): carregar apenas a fauna usada na Praça
- Mostra o equipamento em cartões estáticos no mobile deitado
- Preserva a skin no preview mobile e invalida mídia antiga
- Fornece AbortSignal à fixture da loja
- Aguarda manifesto da skin equipada no boot
- test: alinha contrato da grade ao layout validado
- docs: registra falha do contrato UI e staging pendente
- fix(ci): classify only confirmed absent guest profiles
- docs: record independent visual and gate findings
- docs: checkpoint visual capture and cancellation evidence
- fix(ui): keep character confirmation accessible in short viewports
- docs: checkpoint visual rejections and causal proofs
- test(vm): fechar catálogo completo em 16:9 com entradas atuais
- fix(ci): medir salto aprovado e auditar grafite nominal no check web
- test(vm): renovar placar completo em 3:2 sem ampliar aceites
- docs: registrar bloqueios medidos da integração visual
- docs: registrar integração revisada e baseline atual do Campo
- fix(mapas): restaurar layout da Piscina após exceção
- docs: registrar reparo isolado da ponte local Three
- docs: checkpoint antes do push consolidado
- fix(qa): medir e exercer armas visiveis no toque
- Registre a integração do HUD e a validação local
- Registre as contraprovas do colete e do pulso
- Registra instalação própria do HUD com Node 22
- Registre a instalação local e o reinício dos portões
- Reutilize a leitura da flag de headshot
- Registra revisão independente e preparo do PR de HUD
- Valide a whitelist e decodifique o caminho do CLI
- Alinhe a deriva do preview ao lobby
- Registra a base integrada para revisão do seguimento HUD
- Exige o efeito real do PING no contrato de toque
- Restaura o PING móvel junto do controle de câmera
- Congela a pose inteira na câmera de inspeção
- Aponta o mutante móvel para o touch-fire real
- Captura a pegada após ligar o porte do preview
- Registra blocker de integração do mutante mobile do HUD
- Registra aceite focal das guardas e contraprovas 3P
- Prototipe acabamento das guardas do Córrego
- Corrige fixtures de boot após integração mobile
- Registra smoke da alpha 133 e revisões da fila
- Registra bloqueios medidos antes de republicar o lote visual
- Corrige comparação causal do recuo agachado
- Corrige veredito de filhos e exige sonda no CI
- Registra contraprova 3P sobrevivente antes da publicação
- Registra bootstrap revisado e build da integração visual
- Fecha os escapes de parsing e execução no portão de decalques
- Registra rejeições e provas da seleção consolidada
- Prepara contrato da pose de cabeça autorada
- Preserva poses autoradas e remove deformações da seleção
- Usa modelos em cache nos pickups iniciais
- Instala e confere decalques públicos antes do portão
- Assenta pickups do mapa antes do preload
- Registra paridade de memória e contexto na QA
- Isole mutantes de economia para evitar OOM no CI
- Preserva stdout JSON do contexto autorado
- test: exige autoteste causal completo do yaw
- Limpa yaw antes da morte e prova transições
- test: liga regressões de yaw ao contrato TP
- Mantém réguas independentes após falha no CI
- Evita acúmulo no recentro da cabeça
- fix: emite efeitos FP na pose final da arma
- docs: registrar investigação parcial do tiro AK
- Registra a validação do boot coerente antes da integração
- Mede o boot com grafo local coerente e instante real de entrada
- Registra estado recuperável da missão visual e bloqueios reais
- Preserva continuidade integral da missão visual
- Carrega somente a arma escolhida no preview
- Registra merge das normais e prova atual de curadoria
- ci: preservar identidade editorial no contrato público
- ci: ligar contratos visuais atuais ao portão público
- fix(mapas): contar identidade editorial dos grafites
- Mede a curadoria atual de grafite no portão de CI
- Registra o checkpoint QA antes da integração de Campo e faca
- Orienta o texto da faca no comprimento da lâmina
- fix(skins): prende marcas à lâmina real em primeira e terceira pessoa
- fix(mapas): mantém escala métrica no acabamento do Campo
- Registra bloqueios reais do push visual e a próxima integração
- Captura a pegada do preview após assentar a pose funcional
- fix(hud): separa infraestrutura de deteccao de mutantes
- Valida a curadoria atual nos mapas pelo navegador real
- Endurece os gates visuais herdados e atualiza fixtures TP
- Sustenta o outdoor do Posto e atualiza o bake oficial dos mapas
- Integra os degraus do perímetro e contratos físicos das favelas
- Preserva skins equipadas e enquadra o corpo ao morrer
- Aplica acabamento PBR consistente no Córrego
- Faz a grade de personagens caber em tela horizontal
- Mantém IK e proxy de cabeça nas unidades e pose finais
- Vincula equivalência de normais às referências de personagem
- fix(issues-bot): serializa bootstrap e preserva branch remota
- Registra provas visuais e bloqueios de integração da tarde
- Registra revisão das normais e fechamento das frentes visuais
- Atualiza imports do arnês da loja e gatilhos do censo
- Preserva pickups fora da economia e respeita flash desligada
- docs: sincroniza comandos gerados dos gates visuais
- docs: sincroniza comandos gerados dos gates visuais
- docs: registra revisão causal e próximas correções visuais
- docs: registra entrega isolada e pendências visuais
- test(grafite): mede contagem crua e falha de carga no Ego
- fix(vm): alinha os sockets da AK ao ADS real
- test: exige falha causal nas réguas de gameplay
- Corrige a curadoria de grafites e o acabamento do Ferro e Campo
- docs: registra bake e evidências visuais parciais
- test: mantém a falha de mutação cega reconhecível
- Liga movimento do viewmodel à física e limpa estados no respawn
- Atualiza frescor das quatro cabeças remediadas
- Corrige textos e toque na seleção de personagens
- Corrige apoio e repetição dos cartazes manuais
- Suaviza costuras de iluminação em quatro personagens
- test: exigir falha semântica nos mutantes declarados
- fix(viewmodel): preservar normais finas das mangas quantizadas
- docs: registrar fechamento das mangas e leases visuais
- docs: registrar causa da manga e prop em contexto
- docs: preservar diagnostico real e retornos das leases
- docs: registrar ficha privada e leases da rodada
- docs: registrar review restaurado e comparacoes reais
- docs: registrar validacoes reais e revisoes por componente
- docs: manter pendencias de faces e validacao de acabamento
- docs: registrar provas de curadoria e drift de pose
- test(economia): validar recompra paga apos o renascimento
- docs: registrar revisao do SB7 e limite do aceite de normais
- docs: registrar provas reais e entregas parciais rejeitadas
- Reabre régua de curadoria após mutantes no desenho real
- Registra curadoria completa e limites de motion e ADS
- Registra curadoria medida e crítica visual independente
- Registra leases GLM e dependências da fila de PRs
- Registra protocolo real de revisão e bake reproduzível no Ego
- Registra régua vermelha e reaproveitamento do PR 1173
- O bake de grafite cancela quando falta entrada na cena
- Registra integração local do PR 1179 e baseline
- Define avaliação por mapa, UI e personagem
- Registra missão de consistência visual e release
- style: comentários inline do clampAlcanceIK no teto da régua
- docs: históricos da rodada 31/10 no ANIM-3P; comentários inline no teto de 2 linhas
- fix(ci): execute every announced mutant
- fix(personagens): cabeca alinhada, recarga sem braco atras e capa do Juiz
- fix(personagens): banda do curl afinada no meio (0,55-0,95)
- fix(personagens): teto de frente só no Canarinho; lobisomem volta ao porte alto
- fix(personagens): dedos fecham de verdade na arma (curl 0,35-0,80 - 0,55-1,10)
- fix(personagens): teto de frente por corpo puxa arma colada à mão
- fix(personagens): pistola do Canarinho deixa de flutuar 50cm à frente
- chore(gauntlet): enquadramento com folga (3.0 m, alvo 0.92)
- docs(economia): 30 - 50 s de compra com reabertura por renascimento
- feat(jogo): pulo padrão 5.0 - 5.6
- fix(lobby+seleção): fim do flicker e grade do elenco
- chore(gauntlet): arnês de gauntlet visual por personagem x arma
- feat(compra): modal compacto, ícones, moeda TRETA$ e 50s no respawn
- fix(morte): cadáver para de se debater pra trás
- fix: recalibrar cobertura limpa da Piscina
- feat: concluir compra e munição da partida
- fix: corrigir personagem e Piscina
- chore(docs): regenera bloco derivado (autofix)
- Encurta o comentário da armadura por chumbo
- Atualiza o HUD da flash na morte
- Aplica o colete por parte na rajada do bot
- Regenera matriz e ARCH depois da loja
- Documenta o equipamento da loja
- Faz o bot gastar a sobra em colete
- Vende colete, capacete e flash na loja da partida
- Regenera arquivos gerados do lote
- test(lobby): régua cobre mascotes e usa porta livre
- test(lobby): chave ?pvpivo=0 para o mutante do pivô
- fix(lobby): gira o pulso só no porte parado
- fix(lobby): mede a pegada depois da folga do corpo
- Atualiza a prancha para o foco alinhado das pistolas
- Liga os mutantes que o cabeçalho da central de mensagens prometia
- Dá 3 min à captura da régua mira-alinhada
- Re-mede o placar de viewmodel das pistolas
- Regenera a matriz de armas
- Registra a procedência da flash do Mint
- Carrega a flash do Mint de public/models
- Aponta o otimizador da armadura para models/armadura
- Carrega colete e capacete de models/armadura
- Versiona o modelo da flash do Mint em public/models
- Versiona colete e capacete do Mint em models/armadura
- Aplica a revisão na régua mira-alinhada
- Regenera a matriz de armas com as linhas do game.js
- Atualiza o doc dos bots com as regras novas
- Cobre gancho de malha e recompra dos bots na régua
- Bot não paga para trocar primária do chão
- Deixa pistolas no foco alinhado abaixo da cruz
- Cobra a altura da arma só no ADS em linha de mira
- Dá _participanteHumano ao jogo falso do eyewear
- Aperta o teto de vazamento de perfil para 0,40
- Cobra humano, pescoço e mira do bot na régua
- Regenera a matriz de armas com as linhas do game.js
- Regenera o ARCH.md com as linhas novas do game.js
- Roda a régua da economia no jogo no CI
- Atualiza o doc da compra com as regras novas
- Cobre teclado, pickup e varredura na régua do jogo
- Conta só L1-L3 como mordida do mutante foco
- Mede pistola e Desert Eagle por padrão no ads1p-linha
- Mira o bot na base da cabeça justa do alvo
- Gira a cabeça de humano pelo corpo também no nó
- Ignora tecla repetida no menu de compra
- Troca arma do chão pelo mesmo slot com loja
- Esconde o slot de primária vazio no toque
- Põe o menu de compra acima da mira do toque
- Mede curva da tela e reset da cegueira na régua
- Regenera matriz de armas
- Cobra respawn e HUD de morto na régua do colete
- Esconde o colete do HUD quando o jogador morre
- Re-equipa a armadura na troca de time
- Não mede o corpo quando ninguém veste colete
- Esconde colete com a câmera 3P dentro do corpo
- Regenera a matriz de armas
- Roda a régua da economia no CI
- Corrige o contrato do MP no doc da economia
- Cobra eco online e ramo GLB na eval:boca-cano
- Prende números do doc na régua de economia
- Recusa compra sem 'vivo' explícito
- Aceita o rótulo curto na recompensa por kill
- Remoto com eventos acende um clarão só
- Dá ícone ao slot da flash no HUD
- Esconde o slot da flash quando ela está desligada
- Limpa o overlay da flash ao sair da partida
- Eco do tiro local só some se houve clarão local
- Pendura a régua de pichação no portão
- Roda a régua de pichação com caminho codificado
- Arma escondida no emote não vira origem do tiro
- Anexa a prancha antes e depois das cabeças
- Cobra a cabeça justa com régua e mutante
- Usa a cabeça justa de cada personagem no tiro
- test(lobby): régua sobe o próprio servidor
- style(lobby): encurta comentários do pulso no preview
- Aceita cabeça elipsoidal na entrada do tiro
- Mede a cabeça da malha de cada personagem
- docs(lobby): prancha antes/depois da arma na mão
- fix(lobby): gira o pulso em torno da palma
- test(lobby): régua da arma na mão do preview
- fix(lobby): gira o pulso, não a arma, no preview
- Regenera a matriz de armas
- Anexa prancha antes e depois da sangria da tinta
- Regenera a matriz de armas
- Anexa prancha e medidas da boca do cano
- Adiciona prancha antes/depois da boca do cano
- Anexa a prancha antes/depois do ADS das pistolas
- Enxuga comentários da flash ao teto de duas linhas
- Tira FLASH_ON do método recortado do HUD
- Mantém a AK golden no ADS de foco aprovado
- Mede no jogo o cano da arma contra o raio da mira
- Anexa prancha antes e depois do colete
- Troca o colete provisório pelo modelo do Mint
- Cria otimizador do colete e capacete do Mint
- Documenta a compra dos bots
- Cobre a compra dos bots na régua do jogo
- Faz os bots comprarem com o TRETA$ da partida
- Adiciona a regra de compra dos bots
- Anexa a prancha antes e depois da compra
- Deixa o fundo do menu de compra opaco
- Centraliza o menu de compra no toque
- Adiciona prints da flash no jogo
- Regenera o ARCH.md do game.js
- Cobra o traçante 1P autorado na eval:boca-cano
- Traçante 1P autorado no pixel do cano
- Troca a flash provisória pelo modelo do Mint
- Reassina o layout de grafite sem reassar
- Tira o fator do offset de profundidade da tinta
- Mede pichação descolada ou vazando da parede
- test: isolar throttle entre beiradas
- fix: fechar o mantle no multiplayer
- Documenta a compra dentro do jogo
- Adiciona régua da economia dentro do jogo
- Liga a compra de armas na partida
- Estiliza o menu de compra da partida
- Adiciona as frases do menu de compra
- Encurta o comentário de adsEfetivo para 2 linhas
- Dá script eval:ads1p-linha com o mutante foco
- Alinha ADS 1P da Desert Eagle à linha de mira
- Faz eval:vm-mira ler o estilo efetivo do ADS
- Cria régua Node do ADS 1P na linha de mira
- Alinha ADS 1P da AK e pistola à linha de mira
- Atualiza índice do ARCH.md
- Adiciona régua eval:boca-cano
- Tiro remoto sai da boca da arma do corpo
- Traçante 1P legado no mesmo pixel do cano
- Clarão e traçante do bot saem da boca da arma
- Tiro em 3ª pessoa sai da boca da arma do corpo
- Documenta a economia de partida
- Adiciona régua da economia de partida
- Cria regras do TRETA$ da partida
- Cria catálogo de compra da partida
- Adiciona régua da flash com mutantes
- Desliga a flash online sem suporte do servidor
- Adiciona a granada flash com cegueira estilo CS
- Adiciona estalo e surdez da flash ao áudio
- Cria régua de dano com armadura e mutantes
- Regenera ARCH e matriz de armas
- Veste colete e capacete provisórios no corpo 3P
- Mostra colete e capacete no HUD da vida
- Aplica colete e capacete no dano da partida local
- Cria regra pura de dano com colete e capacete
- Adiciona tabela de penetração de colete por arma
- feat: soltar movimento e escalar beiradas
- test: atualizar trajetória dourada do movimento
- Adiciona modelo de cegueira da flashbang
- chore(viewmodel): remover dívida de cobertura quitada
- fix(issues-bot): triagem idempotente e bootstrap que pula de verdade

## [2.1.0-alpha.133] — 2026-10-31

### Mudado
- Corrige SB7 e preserva reprovações antes de SKIP (#1181)
- Corrige mãos e traçante nas 26 armas mobile/desktop, posse exclusiva do gatilho e reset de entrada em todo ciclo de vida. PING passa a alternar câmera. Boot móvel aguarda a arma equipada e compartilhados, com regressões obrigatórias no CI. (#1187)
- Assenta arma do servidor antes de ativar viewmodel
- Limita carga inicial móvel à arma equipada
- Corrige fixture de lançamento com cosméticos atuais
- Cancela entrada entre vidas e rodadas locais e online
- Libera gatilho e dedos ao morrer e renascer online
- Mede o cano do modelo sem reutilizar a origem do traçante
- Trata saída truncada do executor como teste não medido
- Lê catálogo de armas no navegador do gate de mãos
- Executa liberação real de entrada na régua de pausa
- Atualiza matriz gerada para o runtime mobile
- Permite renderização por software no gate de mãos
- Mede mãos após terminar a animação de equipar
- Corrige mãos e disparo involuntário no mobile
- fix(eval): preservar reprovações medidas quando um filho não executa
- docs: preservar estado da revisao integral SB7
- docs(contributing): npm ci é passo obrigatório por worktree
- fix(eval): aplica os três desfechos nos outros 13 pontos da classe
- fix(sb7): para de acusar cache-bust quando falta dependência
- feat(eval): separa "não consegui medir" de "medi e reprovou"

## [2.1.0-alpha.132] — 2026-10-31

### Mudado
- Suaviza a iluminação de quatro personagens sem mudar geometria (#1184)
- Registra sincronização das normais com hotfix de armas
- Preserva equivalência histórica dos corpos com normais corrigidas
- docs: registra revisão da entrega de normais
- docs: gera comandos da entrega de normais
- docs: registra evidência contínua dos quatro personagens
- Suaviza costuras de iluminação em quatro personagens

## [2.1.0-alpha.131] — 2026-10-31

### Mudado
- fix(ci): mede a causa da splash sem travar o M4 (#1177)
- [REA] Liberar a primeira rota dos spawns (#1142)
- Liga os mutantes que o cabeçalho da central de mensagens prometia (#1169)
- [REA] Encurtar o guia inicial (#1140)
- [REA] Deduplicar avatares no placar (#1139)
- fix(ci): restaura o estraga-codigo como reviewer padrão (#1180)
- fix: mantém arma visível no mobile e desktop (#1183)

## [2.1.0-alpha.130] — 2026-10-31

### Mudado
- Conta visitantes em todas as páginas públicas (#1176)
- fix: conte visitantes em todas as páginas

## [2.1.0-alpha.129] — 2026-10-30

### Mudado
- Envie a identidade persistente ao funil (#1175)
- Envie a identidade persistente ao funil

## [2.1.0-alpha.128] — 2026-10-30

### Mudado
- Presença passa a ler cidade da Cloudflare (#1174)
- fix: ler geolocalização da Cloudflare

## [2.1.0-alpha.127] — 2026-10-29

### Mudado
- fix: granada x recarga x morte, e o braco da AK (#1103)
- fix: chat e mensagens param de falhar em silencio (#1130)
- Envie o funil diário de jogadores únicos (#1172)
- Preserve o contrato das rotas geográficas
- Mantenha contagem única no proxy do site
- Explique a atividade autenticada no funil
- Envie o funil diário de jogadores únicos
- ci(portao): o filtro do PR deixa de morrer no checkout
- feat(comunidade): mandar mensagem para qualquer cadastrado
- docs(armas): regenera a matriz com as linhas novas de game.js
- fix(comunidade): a DM explica qual portão barrou, e a régua volta a medir
- fix(chat): a tecla do chat para de morrer calada
- docs(armas): regenera a matriz com as linhas novas de game.js
- docs(bugs): a história dos cinco relatos sai do código
- docs(arch): regenera o mapa com os métodos novos de game.js
- chore(eval): registra as réguas dos relatos de 26/10
- fix(gameplay): granada, recarga e morte param de se atropelar
- fix(viewmodel): tampa da manga colapsava a malha quantizada da AK

## [2.1.0-alpha.126] — 2026-10-25

### Mudado
- perf(boot): Sobel 6,9x, cartaz sob demanda e fauna fora do caminho critico (#1099)
- feat(funil): marcos de boot e lobby, rotulo de aparelho (#1098)
- feat(hud): HUD final da tela 05 e escala de texto Treta Pop (#1100)
- Cobre o HUD final na régua do HUD v3
- Fecha o HUD final da tela 05
- Mostra rounds ganhos no placar do HUD v3
- Adiciona a escala de texto da Treta Pop

## [2.1.0-alpha.125] — 2026-10-25

### Mudado
- fix: correct ranking, tracers, and bot movement (#1097)
- test: gate reported gameplay regressions
- fix: correct ranking, tracers, and bot movement

## [2.1.0-alpha.124] — 2026-10-25

### Mudado
- fix(perfil): abrir perfil não recarrega o jogo inteiro (#1094)
- fix: loading do jogo some com o cache antigo (URLs novas loading-20..38) (#1096)
- feat(funil): manda o tipo da partida e não conta automação (#1095)
- fix(regua): contagem-check acompanha a assinatura de _funnel
- fix(splash): aponta slots e refs para loading-20..38
- fix(media): move o loading para URLs novas (loading-20..38)
- feat(funil): manda o tipo da partida e nao conta automacao
- fix(perfil): abrir perfil nao recarrega o jogo inteiro

## [2.1.0-alpha.123] — 2026-10-24

### Mudado
- fix(gravacao): folha volta para a paleta e para o escopo da v3 (#1092)

## [2.1.0-alpha.122] — 2026-10-24

### Mudado
- fix(perfil): presenca leva o cs_anon para ligar o navegador a conta (#1090)
- feat(perfil): historico desenha a partida solo com rotulo proprio (#1091)
- fix(canarinho): corrige cauda e empunhadura (#1089)
- fix(canarinho): preserva silhueta na seleção
- chore(canarinho): atualiza previews das skins
- fix(canarinho): reduz caudas dos modelos
- fix(canarinho): corrige porte da pistola

## [2.1.0-alpha.121] — 2026-10-24

### Mudado
- release: lote 2026-10-24 (loading elenco, splash, creator kit, capturas) (#1074)
- docs(changelog): anota o loading do elenco
- feat(splash): roda as 19 artes do elenco no splash v3
- feat(media): troca o loading pelo elenco em 16:9
- site: follow public copy punctuation rule
- site: add creator kit for real multiplayer sessions
- film: verify existing capture bucket policy
- film: proxy gameplay submissions to private backend
- film: add opt-in gameplay capture library
- fix: stop splash sync after DOM removal

## [2.1.0-alpha.120] — 2026-10-24

### Mudado
- fix(loja): vence cache antigo do manifesto de skins (#1069)
- fix(loja): versiona manifesto de skins

## [2.1.0-alpha.119] — 2026-10-24

### Mudado
- fix(prod): limpa manifesto de skins no edge (#1066)
- fix(ranking): logado não vê convite de nick, e a lista rola por página (#1067)
- fix(ranking): logado nao ve convite de nick, e a lista rola por pagina
- fix(prod): purge skin manifest after deploy

## [2.1.0-alpha.118] — 2026-10-24

### Mudado
- Dança: guarda a arma, solta os braços e abre o passo (#1057)
- feat(lobby): skin comprada vira personagem + convite de 1.000 T$ para anônimo com nick (#1061)
- feat(ranking): placar vira tela de topo, com card no lobby (#1058)
- fix(deps): fecha as 5 vermelhas do DEP1 (zod e undici) (#1062)
- feat(ui): movimento único e ambiência do palco (Treta Pop fases 2 e 3) (#1052)
- feat(loja): adiciona treze skins míticas (#1063)
- fix(skins): reforça visual do Mandrake Cyborg
- feat(skins): integra quatro cyborgs adicionais
- fix(loja): remove faixa dos cards de personagem
- feat(loja): unifica vitrine de personagens
- feat(skins): integra nove rigs míticos
- fix(deps): undici 8.12.3 por override, a ultima vermelha do DEP1
- docs: bloco gerado de scripts com as reguas novas
- feat(convite): anonimo com nick ve o bonus de 1.000 T$ do cadastro
- feat(lobby): skin comprada vira personagem selecionavel
- fix(postura): skip declarado para canarinho e bonzo; dívida atualizada
- fix(postura): JSON do gate só com JSON=1 (CS4)
- docs: regenera blocos derivados (autofix)
- feat(postura): contrato de postura e movimento para quem segura arma
- fix(3p): porte de 1 mao — a pistola sai da ponta dos dedos
- fix(dancas): porta fechada ate o dono validar os passos
- Pipeline de danca por video: extrator, prova e o que ela nao prova
- Danca: guarda a arma, solta os bracos e abre o passo

## [2.1.0-alpha.117] — 2026-10-22

### Mudado
- fix(granada,faca): utilitário equipável, porte de lâmina em 3P e portão da AK enxergando meshopt (#1047)
- fix(skins,inspect): pintura na arma inteira (1P e 3P) e inspeção virando a arma de lado (#1048)
- 3P: o corpo denuncia recarga, tiro, queda e giro (+LOD de animação) (#1049)
- fix(inspect): calibra o giro para 0,70 rad, knob de A/B e diagnóstico da manga oca (#1050)
- fix(viewmodel): fecha a boca da manga do pacote golden (fim do "leque" no punho) (#1051)
- Dança no lobby: oito passos brasileiros sem asset novo (#1054)
- Dança na partida: tecla T, roda de 8 passos e o botão do lobby que estava escondido (#1055)
- ops(nos): um no so — us e eu saem do cliente (#1056)
- docs: regenera a matriz de armas
- Danca na partida: tecla T, roda de 8 passos e camera que mostra
- Dança no lobby: 8 passos brasileiros sem asset novo
- fix(viewmodel): fecha a boca da manga do pacote golden
- fix(inspect): calibra o giro para 0,70 rad e expõe o knob de A/B
- docs: regenera blocos derivados apos o rebase na main
- 3P: flinch, recuo agachado, pose de ar, giro com quadril e LOD
- 3P: o corpo denuncia a recarga e inclina no strafe
- fix(skins,inspect): pintura na arma inteira e inspeção de lado em 1ª pessoa
- chore(docs): regenera bloco derivado (autofix)
- fix(granada,faca): utilitário equipável e porte de lâmina em 3ª pessoa

## [2.1.0-alpha.116] — 2026-10-21

### Mudado
- QA mobile: o jogo se mede sozinho no aparelho, e um smoke depois do deploy (#1042)
- revisão de asset por arquivo: release novo para de rebaixar o acervo inteiro (#1038)
- feat(lobby): luva equipada no personagem + gauntlet de 50 skins (#1044)
- feat(loja): Pack Selo Ácido + conserto P0 da luva no lobby (#1046)
- Controles de toque: a arma aparece na barra e o dedo consegue virar (#1045)
- fix(deps): vite 8.3.5 fecha o DEP1 high do portao
- feat(loja): Pack Selo Acido e conserto da luva no lobby
- A barra de armas mostra a arma, e o dedo consegue virar
- fix(regua): ativar a mira antes da captura no jogo
- feat(lobby): luva equipada no personagem e gauntlet de skins
- Regenera os blocos de docs com assetrev e qamobile juntos
- As outras tres reguas da fauna leem o mapa gerado
- LA4 passa a ler o mapa gerado, nao a tabela escrita a mao
- catálogo da régua nova e a nota do jogador no changelog
- régua asset-rev: AR1–AR5, três mutantes, e o mapa gerado no build
- os consumidores de GLB pesado passam a usar assetUrl()
- revisão de asset por arquivo: gerador, mapa e helper de URL
- Mede o roteiro deitado, que e como o celular joga
- Afrouxa o teto de duração do QAM1 para 1,6×
- Tira a narrativa do código e põe em docs/mobile/QA-MOBILE.md
- Regenera os blocos de docs com o check:fast novo
- Documenta as duas réguas novas e quando rodar o smoke
- Cobra o harness de QA mobile e o smoke pós-deploy
- Publica o mobile-config.json que o app de loja lê
- Mede o jogo no celular com um roteiro de 20 s

## [2.1.0-alpha.115] — 2026-10-20

### Mudado
- feat(lobby): o personagem segura a arma equipada, com a pintura (#1043)
- feat(lobby): o personagem segura a arma equipada, com a pintura

## [2.1.0-alpha.114] — 2026-10-20

### Mudado
- fix(csp): liberar wasm-unsafe-eval para o decoder meshopt (#1039)
- fix(csp): liberar wasm-unsafe-eval para o decoder meshopt

## [2.1.0-alpha.113] — 2026-10-20

### Mudado
- feat(loja): personagens como aba inicial e luvas em categoria própria (#1030)
- fix(mobile): manter JOGAR AGORA visível em paisagem (#1014)
- feat(lobby): widget de novidades de skins (#1031)
- feat(loja): histórico de compras na carteira (#1032)
- Corrige abertura do próprio perfil e configurações (#1035)
- Perf: sessões móveis estáveis no Galaxy A25 (#1036)
- feat(lobby): faixa EQUIPADO junto do personagem (#1033)
- feat(treta): lane rio em produção — arte + colorways M4/SCAR (#1034)
- fix(vm): decoder meshopt no loader — AK invisível em primeira pessoa (#1037)
- fix(vm): registrar decoder meshopt no loader do viewmodel autorado
- Loja sem nome real e vídeos da lane rio
- perf: estabiliza sessões móveis longas
- Corrige abertura e abas do perfil
- feat(treta): colorways M4 Ondas Cariocas e SCAR Mosaico Paulista na loja
- feat(lobby): faixa EQUIPADO junto do personagem
- feat(loja): histórico de compras na carteira
- feat(lobby): widget de novidades de skins
- feat(loja): personagens como aba inicial e luvas em categoria própria
- feat(treta): ampliar textos das skins
- feat(treta): ampliar packs e previews de armas
- fix(cosmetics): align Caveira, Liberdade, and MAGA packs
- fix(cosmetics): contain weapon decals and refine Emo skull
- fix(cosmetics): strengthen MAGA and Emo pack art
- docs(mobile): registrar draft e gate de entrega
- test(mobile): aguardar modal completo na regua
- fix(mobile): mostrar acao de jogar em paisagem
- test(treta): cover categorized store tabs
- feat(treta): add coordinated weapon packs
- feat(treta): add eight first-person glove skins
- fix(weapons): improve pistol mark placement
- chore: refresh expanded weapon skin evidence
- fix: refresh readable political skin previews
- feat: expand and refine weapon skins
- chore: refresh fitted weapon skin evidence
- fix: fit political marks to weapon geometry
- feat: sell and inspect weapon skins
- feat: add weapon skin asset collection
- chore: repin weapon skin evidence
- fix: keep club crests visible ingame
- feat: add regional and club weapon skin previews

## [2.1.0-alpha.112] — 2026-10-19

### Mudado
- Corrige o gauntlet de perfil, comunidade e multiplayer (#1020)
- Conta: convite de 1.000 T$, feedback no perfil e ícone de música (#1022)
- perf: melhorar hot paths e telemetria mobile (#1021)
- perf: adicionar degrau mobile de sobrevivência e vínculo Android (#1026)
- feat(treta): lançar skins e packs de armas (#1028)
- test(vm): alinhar mutante ao modo de revisão
- test(viewmodel): inicializar perfil na régua autorada
- fix(treta): usar nomes dos personagens nos packs
- feat(treta): lançar skins e packs de armas
- feat: prepare app Android para links verificados
- perf: adicione degrau de sobrevivência mobile
- fix: tolerate resize before effects initialize
- perf: improve mobile hot paths and telemetry

## [2.1.0-alpha.111] — 2026-10-19

### Mudado
- fix: alivia boot e partida no celular (#1019)
- test: remove network fetch from mobile gate
- fix: alivia boot e partida no celular

## [2.1.0-alpha.110] — 2026-10-18

### Mudado
- fix: encerra backlog operacional da alpha.108 (#1010)
- Ativa Treta Pop por padrão e limpa convite de sala (#1018)

## [2.1.0-alpha.109] — 2026-10-18

### Mudado
- feat(treta): guia convites e progresso da loja (#1011)
- feat(treta): guide invitation and store progress

## [2.1.0-alpha.108] — 2026-10-18

### Mudado
- fix(ui): painel de ranking alto rola em vez de cortar o VOLTAR (#822)
- Integra o candidato final do fim de semana (#1004)
- feat(analytics): medir funil de convites (#1007)
- Integra entrada anônima e navegação Treta Pop (#1009)
- test: acompanha a entrada direta nas réguas
- test: alinha smoke ao jogo anônimo
- feat: integra a experiência visual do jogo
- fix(analytics): preservar referência em convites de sala
- feat(analytics): medir funil de convites
- test: refresh viewmodel scoreboards
- fix: clear integration candidate gates
- fix: preserve profile and legacy browser gates
- fix: alinha gates ao carregamento lazy
- test(items): refresh per-body fit evidence
- fix(items): require per-character wearable profiles
- fix: fecha fit urbano em todos os jogáveis
- docs: registra evidência do catálogo urbano
- test: fecha cobertura do catálogo urbano
- feat: captura matriz urbana candidata
- feat: monta cena urbana nos corpos
- fix: adapta proxies aos esqueletos reais
- fix(items): refit red Oval 90
- feat: complete procedural rigid catalog families
- chore: correct rigid preview agent attribution
- Adiciona catálogo urbano e fila Mint
- feat: add procedural urban apparel fit proxies
- feat: add procedural urban rigid previews
- test(items): reject missing landmarks explicitly
- test(items): recapture corrected eyewear fits
- fix(items): calibrate eyewear to visible eye line
- test(items): pin candidate fit evidence
- test(items): add hash-pinned fit matrix gate
- feat(wearables): version procedural cap candidate
- feat(items): import measured eyewear candidates
- fix(camera): impede oclusão do jogador local
- fix: aguarda mapa sob demanda no botdiag
- fix(viewmodels): mantém faca pública sem catálogo privado
- Mantém o ping legível em sala lotada
- Evita sobreposição da resenha no lobby
- Torna réguas de perfil e social resilientes
- Torna a régua da loja resiliente ao servidor local
- Faz o mutante de sobreposição cobrir o resultado
- Destrava retorno da régua do lobby
- fix(integration): preserva contrato canônico dos viewmodels
- test(viewmodels): record firearm framing measurements
- test(viewmodels): enforce side-view firearm contract
- feat(viewmodels): centralize firearm framing
- test: cobre ordem do carregamento lazy
- fix: carrega mapas antes de construir cenas
- Atualiza índice de arquitetura da cadência
- test: fecha pipeline de skins rastreáveis
- feat: unifica receitas de skins de arma
- feat: cria motor determinístico de skins
- feat(gloves): publish complete glove manifest
- feat(gloves): add final rig packages
- feat(gloves): add fifth 3p rig package batch
- feat(gloves): add fourth 3p rig package batch
- feat(gloves): add third 3p rig package batch
- feat(gloves): add second 3p rig package batch
- feat(gloves): add first 3p rig package batch
- feat(gloves): add census verifier and mutants
- feat(gloves): add deterministic rig extractor
- Alinha capturas sociais à Treta Pop
- Fecha paleta e escopo da tela de servidores
- docs(character-kit): registra fronteiras da fábrica vestível
- feat(character-kit): generaliza ciclo de vida por slot
- feat(character-kit): censa famílias e matriz de wearables
- Regenera índices da integração social
- Liga réguas sociais ao portão focado
- Isola pedido de amizade no placar Treta Pop
- Fecha convite social real na Treta Pop
- Trava legado e identidade no botão do placar
- Faz a régua exercer o compartilhamento nativo
- Adiciona pedido de amizade pelo placar
- Adiciona convite de amigos por rede social
- Regenera as contagens da documentação
- Adiciona pedido de amizade pelo placar
- docs: registra gates finais do incidente de login
- test: estabiliza aceite browser do convite de login
- docs(social): close main reconciliation checkpoint
- docs(social): record PR and deploy gate result
- docs: refresh generated source counts for social recovery
- docs(social): record guest recovery checkpoint
- fix(social): recover from stale guest proof without duplicate actions
- Regenera as contagens da documentação
- Adiciona convite de amigos por rede social
- Measure the two-line nick on the new profile card
- Add nick limit and 32-W layout rulers
- Wrap long nicks in community cards
- Ellipsize long names in the killfeed
- Wrap long killer names in the death panel
- Document the 32-character nick limit
- Fit 32-character nicks on badge and profile card
- Accept nicks up to 32 characters in the client
- Escape player names in killfeed and death panel
- Regenerate docs after the header trim
- Fit the contagem.js header in two lines
- Regenerate docs for contagem.js
- Count five main.js call sites in contagem CT9
- Gate contagem with a mutant-checked regua
- Count load, splash, match and MP milestones
- Add contagem.js aggregate counter with no identifier
- Route /api/count straight to the backend

## [2.1.0-alpha.107] — 2026-10-18

### Mudado
- feat(analytics): medir funil de convites (#1007)
- fix(analytics): preservar referência em convites de sala
- feat(analytics): medir funil de convites

## [2.1.0-alpha.106] — 2026-10-18

### Mudado
- fix(ui): painel de ranking alto rola em vez de cortar o VOLTAR (#822)
- Integra o candidato final do fim de semana (#1004)
- test: refresh viewmodel scoreboards
- fix: clear integration candidate gates
- fix: preserve profile and legacy browser gates
- fix: alinha gates ao carregamento lazy
- test(items): refresh per-body fit evidence
- fix(items): require per-character wearable profiles
- fix: fecha fit urbano em todos os jogáveis
- docs: registra evidência do catálogo urbano
- test: fecha cobertura do catálogo urbano
- feat: captura matriz urbana candidata
- feat: monta cena urbana nos corpos
- fix: adapta proxies aos esqueletos reais
- fix(items): refit red Oval 90
- feat: complete procedural rigid catalog families
- chore: correct rigid preview agent attribution
- Adiciona catálogo urbano e fila Mint
- feat: add procedural urban apparel fit proxies
- feat: add procedural urban rigid previews
- test(items): reject missing landmarks explicitly
- test(items): recapture corrected eyewear fits
- fix(items): calibrate eyewear to visible eye line
- test(items): pin candidate fit evidence
- test(items): add hash-pinned fit matrix gate
- feat(wearables): version procedural cap candidate
- feat(items): import measured eyewear candidates
- fix(camera): impede oclusão do jogador local
- fix: aguarda mapa sob demanda no botdiag
- fix(viewmodels): mantém faca pública sem catálogo privado
- Mantém o ping legível em sala lotada
- Evita sobreposição da resenha no lobby
- Torna réguas de perfil e social resilientes
- Torna a régua da loja resiliente ao servidor local
- Faz o mutante de sobreposição cobrir o resultado
- Destrava retorno da régua do lobby
- fix(integration): preserva contrato canônico dos viewmodels
- test(viewmodels): record firearm framing measurements
- test(viewmodels): enforce side-view firearm contract
- feat(viewmodels): centralize firearm framing
- test: cobre ordem do carregamento lazy
- fix: carrega mapas antes de construir cenas
- Atualiza índice de arquitetura da cadência
- test: fecha pipeline de skins rastreáveis
- feat: unifica receitas de skins de arma
- feat: cria motor determinístico de skins
- feat(gloves): publish complete glove manifest
- feat(gloves): add final rig packages
- feat(gloves): add fifth 3p rig package batch
- feat(gloves): add fourth 3p rig package batch
- feat(gloves): add third 3p rig package batch
- feat(gloves): add second 3p rig package batch
- feat(gloves): add first 3p rig package batch
- feat(gloves): add census verifier and mutants
- feat(gloves): add deterministic rig extractor
- Alinha capturas sociais à Treta Pop
- Fecha paleta e escopo da tela de servidores
- docs(character-kit): registra fronteiras da fábrica vestível
- feat(character-kit): generaliza ciclo de vida por slot
- feat(character-kit): censa famílias e matriz de wearables
- Regenera índices da integração social
- Liga réguas sociais ao portão focado
- Isola pedido de amizade no placar Treta Pop
- Fecha convite social real na Treta Pop
- Trava legado e identidade no botão do placar
- Faz a régua exercer o compartilhamento nativo
- Adiciona pedido de amizade pelo placar
- Adiciona convite de amigos por rede social
- Regenera as contagens da documentação
- Adiciona pedido de amizade pelo placar
- docs: registra gates finais do incidente de login
- test: estabiliza aceite browser do convite de login
- docs(social): close main reconciliation checkpoint
- docs(social): record PR and deploy gate result
- docs: refresh generated source counts for social recovery
- docs(social): record guest recovery checkpoint
- fix(social): recover from stale guest proof without duplicate actions
- Regenera as contagens da documentação
- Adiciona convite de amigos por rede social
- Measure the two-line nick on the new profile card
- Add nick limit and 32-W layout rulers
- Wrap long nicks in community cards
- Ellipsize long names in the killfeed
- Wrap long killer names in the death panel
- Document the 32-character nick limit
- Fit 32-character nicks on badge and profile card
- Accept nicks up to 32 characters in the client
- Escape player names in killfeed and death panel
- Regenerate docs after the header trim
- Fit the contagem.js header in two lines
- Regenerate docs for contagem.js
- Count five main.js call sites in contagem CT9
- Gate contagem with a mutant-checked regua
- Count load, splash, match and MP milestones
- Add contagem.js aggregate counter with no identifier
- Route /api/count straight to the backend

## [2.1.0-alpha.105] — 2026-10-18

### Mudado
- fix(analytics): medir entrada direta na loja (#1006)

## [2.1.0-alpha.104] — 2026-10-18

### Mudado
- feat(analytics): medir loja e criativos (#1005)

## [2.1.0-alpha.103] — 2026-10-17

### Mudado
- feat: restaurar Analytics e classificar agentes de IA (#988)

## [2.1.0-alpha.102] — 2026-10-17

### Mudado
- Regenera blocos gerados após a main da UI v3 (#964)
- Lote: peso (lixo/mobile/mapas/meshopt) + cadeia visual 3P (#1002)
- Fiação do carregaMapa: boot, partida, menu e páginas de mapa
- Réguas acompanham mapas sob demanda e a golden meshopt
- Matriz do arsenal regenerada no lote visual+peso
- Lote visual+peso: pontas soltas do merge
- fix: reject unaligned mesh vertex strides
- feat: add offline mesh part partition tool
- Document measured jump validation and release limits
- Corrija retorno após interromper salto do corpo
- Documente validação e sincronização do tiro local
- fix: acionar tiro local e retomar pose parada em 3p
- docs: registrar validação local da biblioteca de roupas
- docs: show synthetic garment attach and dispose preview
- fix: execute garment generator through directory aliases
- feat: add synthetic garment attachment library
- Registre os gates próprios da camada de recuo
- fix: encaminha recuo local ao controlador de terceira pessoa
- docs: fecha validacao e reconcilia base da stack de ownership
- docs: registra gate completo da camada de ownership
- docs: distingue ferramentas dos experimentos de animacao
- docs: registra compatibilidade do elenco na segunda camada
- fix: preserva selecao das maos ao adicionar articulacoes
- docs: atualiza gate de personagens no guia em ingles
- docs: registra gate completo e falhas herdadas da fábrica
- docs: registra validação da fábrica e próxima autoria de mão
- test: Integra a fábrica draft nos gates obrigatórios
- feat: Inspeciona bind e pesos reais dos GLBs
- feat: Separa perfis draft de empunhadura por rig
- feat: Valida pacotes draft de personagens
- A/B lê o original de origin/main, não de HEAD
- Corrige mutante do perfil e comentário do clamp
- Mutante do teto de GLB deixa de citar a si mesmo
- Regenera as contagens da documentação
- Converte os 15 viewmodels golden para meshopt
- Liga Meshopt nos viewmodels golden
- Regenera as contagens da documentação
- Carrega módulos de mapa sob demanda
- Regenera as contagens da documentação
- Adiciona perfil mobile com teto de textura
- Regenera as contagens da documentação
- Tira GLBs PBR crus da Mint de public
- Adiciona régua de GLB grande sem referência

## [2.1.0-alpha.101] — 2026-10-17

### Mudado
- Canal de fontes da faca: release privada vm-fontes-faca (#999)
- Treta Pop: a UI v3 completa (9 frentes) atrás de ?ui=v3 (#964)
- Regenera blocos gerados após a main da UI v3 (#964)
- Lote: balística do arsenal + relato de gameplay de out/2026 (#1000)
- Release tolera arquivo da lista que saiu do repo (#1003)
- Release tolera arquivo da lista que saiu do repo
- Kit coerente: tokens no ping e escopo v3 nos guards de tela
- i18n sem chaves duplicadas (UIR5)
- Regenera blocos gerados da integração Treta Pop
- Integração Treta Pop: nove frentes + fiação e réguas fechadas
- Servidores: régua ganha 16 mutantes novos (SV2b..AJ10)
- Perfil/carreira: Medalhas, arena favorita e string não-compartilhado
- Resultado: centra nome na caixa opaca da arte e aperta régua
- Matriz do arsenal acompanha a cadência de semi
- Regenera blocos do lote balística+feedback
- Auto-fire único na união do lote
- Round 1 anuncia melhor de N e primeiro a X
- Régua: banner do round 1 declara o formato
- Frag volta a cada 3 abates na rodada (teto 1)
- Régua: granada de volta por sequência de abates
- Semi no piso do gênero: PT-38 0,17 s e Deagle 0,24 s
- Régua: cadência de pistola com faixa e ordem de TTK
- Câmera de 3ª pessoa para antes do prop e do varal
- Régua: o boom da câmera não entra em prop
- Round novo nasce com o loadout cheio
- Régua: munição entre rounds reprova na main
- Atualiza os blocos gerados e os ponteiros da matriz
- Registra as evidências do QA autorado
- Alinha o agachamento dos bots e registra o QA do arsenal
- Mede o BOT4 pelo dano efetivo desde HP cheio
- Recalcula a rota quando o destino se torna inalcançável
- Mantém as fichas compatíveis com navegadores antigos
- Regenera as contagens da documentação
- Aperta a régua do convite do lobby
- Avisa quando o convite não encontra servidor
- Regenera as contagens da documentação
- Aperta a régua da loja: ícone por quest e sublinhado com dono certo
- Põe ícone por quest na loja Treta Pop
- Regenera as contagens da documentação
- Aperta a régua da resenha e do convite
- Monta a resenha e o convite Treta Pop atrás de ?ui=v3
- Traduz a resenha e o convite Treta Pop
- Desenha a resenha e o convite Treta Pop
- Regenera as contagens da documentação
- Monta o HUD Treta Pop atrás de ?ui=v3
- Desenha o HUD Treta Pop
- Traduz o HUD Treta Pop
- Abre três ganchos cirúrgicos no radar e no placar
- Mede o HUD Treta Pop no Chrome
- Regenera as contagens da documentação
- Aperta a régua do carregamento VS
- Monta o carregamento VS da Treta Pop atrás de ?ui=v3
- Desenha o carregamento VS da Treta Pop
- Traduz o carregamento VS da Treta Pop
- Expõe o elenco sorteado para a Treta Pop
- Regenera as contagens da documentação
- Aperta a régua do lobby Treta Pop
- Monta o lobby Treta Pop atrás de ?ui=v3
- Desenha o lobby Treta Pop
- Aponta dois mutantes do resultado para a cláusula certa
- Aperta a régua de Modo e mapa
- Mantém o campo de código inteiro em 1280 px
- Registra o diagnóstico visual da geometria balística
- Posiciona o alvo da UPA pela entrada do torso
- Monta o fim de partida Treta Pop atrás de ?ui=v3
- Tira o ＋ da escalação de cima do nome
- Monta a tela Modo e mapa da Treta Pop
- Desenha a tela Modo e mapa da Treta Pop
- Traduz a tela Modo e mapa da Treta Pop
- Expõe o estado da partida para a Treta Pop
- Repete a busca do mutante quando o servidor cai
- Traduz as strings do lobby Treta Pop
- Posiciona as fixtures pela entrada física e preserva o ouvinte
- Monta loja e armário Treta Pop atrás de ?ui=v3
- Traduz a loja e o armário Treta Pop
- Não abre a carteira T$ sozinha na Treta Pop
- Expõe o recorte da loja para a Treta Pop
- Conta sublinhado por sombra na régua da loja
- Ajusta a régua do resultado à leitura do placar
- Atualiza as referências da matriz na consulta compartilhada
- Traduz perfil e carreira Treta Pop
- Expõe os dados do perfil à Treta Pop
- Mede perfil e carreira Treta Pop no Chrome
- Completa a procedência histórica das famílias AW e G3
- Sincroniza as referências da matriz após integrar a cadência
- Resolve os pellets dos bots sem multiplicar o piso de dano
- Atualiza os portões documentados da geometria
- Compartilha a entrada física dos tiros entre os combatentes
- Mede a tela Modo e mapa da Treta Pop no Chrome
- Adiciona a régua do lobby Treta Pop
- Gera QR code do convite sem dependência
- Mede no Chrome a resenha e o convite da Treta Pop
- Soma Mira, Acessibilidade e Privacidade aos ajustes
- Monta a tela de servidores Treta Pop
- Grava ajustes da v3 nas settings do jogo
- Publica nós e salas do multiplayer para a v3
- Mede servidores e ajustes da Treta Pop no Chrome
- Mede o carregamento VS da Treta Pop no Chrome
- Aplica o erro de mira do bot neural ao raio e ao rastro
- Mede a loja e o armário Treta Pop no Chrome
- Mede o fim de partida Treta Pop no Chrome
- Restringe a travessia a caixas completas com espessura verificada
- Separa referências físicas das escolhas de gameplay das armas
- Escreve o contrato de backend da Treta Pop
- Regenera as contagens da documentação
- Reserva uma faixa por tela no dicionário
- Estende a régua da Treta Pop às folhas por tela
- Carrega folhas e módulos por tela da Treta Pop
- Preserva o calendário dos tiros durante a rajada
- Restaura os perfis de recuo que caíam no padrão
- Corrige a queda de dano entre os extremos da curva
- Regenera as contagens da documentação
- Monta o splash Treta Pop atrás de ?ui=v3
- Avisa quando a música do menu fica tocável
- Traduz o ARENA PRONTA do splash
- Adiciona a régua do splash Treta Pop
- Regenera as contagens da documentação
- Adiciona a bancada do kit Treta Pop fora do deploy
- Liga a Treta Pop com ?ui=v3 antes do primeiro paint
- Adiciona tokens e componentes da Treta Pop
- Adiciona as fontes da Treta Pop
- Adiciona a régua da camada Treta Pop

## [2.1.0-alpha.100] — 2026-10-14

### Mudado
- Lote automação: fila de merge e contagens fora dos PRs (#975)
- Regenera os blocos gerados do lote de automação
- Regenera blocos gerados depois da mescla da main
- Lê o on: do MGQ1 linha a linha, com forma inline
- Junta o cabeçalho duplicado da RLS10
- Roda a régua das contagens no pr-fast
- Exige a régua das contagens no pr-fast (PI3)
- Adiciona mutante que aceita marcador de conflito
- Reprova marcador de conflito no bloco gerado do ARCH.md
- Reprova marcador de conflito em qualquer bloco gerado
- Cobra na régua marcador de conflito em bloco gerado
- Isola o git da cópia da régua do GIT_DIR do hook
- Alinha valor volátil sem cursor no modo PR
- Cobra na régua que mover um método não reescreve o ARCH.md
- Mede a régua das contagens numa cópia da árvore
- Reprova o ratchet quando o git log do lote falha
- Tira portão e smoke do lote da fila
- Cobra portão e smoke fora do lote da fila
- Regenera os blocos gerados em modo release
- Atualiza o comentário do autofix para o modo PR
- Confere gerado inteiro só no commit do release
- Regenera os blocos gerados em modo release no trem
- Deixa linhas e tamanhos do ARCH.md para o release
- Deixa contagens voláteis do gen-docs para o release
- Adiciona régua das contagens geradas fora do PR
- Regenera blocos gerados com a régua da fila
- Proíbe segredo e escrita em workflow do lote da fila
- Filtra portão e smoke pelo diff do lote da fila
- Cobra o filtro do lote da fila no gatilho do portão
- Roda versao-bumpada e ratchet no lote da fila
- Roda build e dco no lote da fila de merge
- Adiciona régua da fila de merge nos checks obrigatórios

## [2.1.0-alpha.99] — 2026-10-14

### Mudado
- Agent: Claude (#955)
- Agent: Claude (#953)
- Agent: Claude (#957)
- Lote: vitrine de skins no menu e convite de login pós-partida (#962)
- Regenera as contagens da documentação
- Caber o título da vitrine acima da DICA
- Exigir o título da vitrine inteiro no celular
- Deixar claro o estado e a rolagem da vitrine
- Cobrir a vitrine na régua de nomes reais
- Regenera as contagens da documentação
- Convite com T$ absorve a apresentação da loja
- Convite mostra os T$ que a conta rende
- Recusa do convite vira "Agora não"
- Bloco de T$ no convite pós-partida
- Fim de partida diz se foi solo ou multiplayer
- Régua: convite pós-partida mostra os T$ da campanha
- Regenerar contagens da documentação
- Mostrar as skins da loja na aba JOGAR
- Exportar da loja o que a vitrine reaproveita
- Rodar a régua da vitrine no portão de navegador
- Medir a vitrine de skins do menu no navegador
- Regenera as contagens da documentação
- Contrato E02 segue a abertura sem modal
- B7 mede modal na abertura em vez de fechá-lo
- Apresentação da loja abre depois do convite
- Convite de login só abre depois da 1ª partida
- Passo de entrada não abre sozinho para visitante
- Régua: nenhum modal antes da 1ª partida

## [2.1.0-alpha.98] — 2026-10-14

### Mudado
- Agent: Claude (#948)
- Agent: Claude (#949)
- Agent: Claude (#950)
- Lote perfil: /u no hub, adicionar amigo e saldo T$ (#956)
- Regenera as contagens da documentação
- Regenera docs
- Abas de conta e do perfil só para o dono
- ADICIONAR AMIGO com o estado da amizade
- Conserta a sintaxe do eval:rotas
- ADR 0008: /u/perfil é o hub
- Regenera docs e ARCH
- Tira o ABRIR PERFIL PÚBLICO do perfil no hub
- Serve /u/perfil como o hub do jogo
- Regenera docs
- Régua do saldo TRETA$ no perfil
- Mostra o saldo TRETA$ no perfil
- Hub aceita head próprio de rota
- Guarda a aba do perfil na rota do hub
- Calcula a revisão do CSS do hub no build

## [2.1.0-alpha.97] — 2026-10-14

### Mudado
- Agent: Claude (#918)
- Agent: Claude (#945)
- Agent: Claude (#946)
- Agent: Claude (#947)
- Agent: Claude (#946)
- Lote loja: moedas, nomes das skins, LOJA e privacidade (#951)
- Dar nomes de paródia às skins das primeiras-damas
- Regenera as contagens da documentação
- Regenerar contagens da documentação
- Medir o rótulo da aba da loja com mutantes
- Trocar o rótulo LOJA T$ do hub por LOJA
- Regenerar contagens da documentação
- Reprovar nome de político real na loja
- Dar às skins o nome do personagem do jogo
- Regenerar contagens da documentação
- Medir as sete moedas da loja com mutantes
- Mostrar as sete moedas com arte na loja
- Adicionar arte das seis moedas TRETA$ que faltavam
- Recortar moeda TRETA$ crua no formato da do Saci
- Renomear a moeda Zé Gotinha para Zé da Gotinha
- Disclose anonymous aggregate counting in privacy

## [2.1.0-alpha.96] — 2026-10-14

### Mudado
- Agent: Claude (#930)
- Agent: Claude (#931)
- Agent: Claude (#933)
- Agent: Claude (#934)
- Agent: Claude (#935)
- Agent: Claude (#939)
- Agent: Claude (#940)
- Agent: Claude (#936)
- Lote rotas fixas: ADR 0008 e PRs #930-#940 (#941)
- Regenera as contagens da documentação
- Merge corosolto/main into claude/rotas-cla-20261014
- Merge claude/rotas-base-20261014 into claude/rotas-perfil-20261014
- Reprova link de marcação na forma antiga /?secao=
- Aponta o Ver perfil do topo para /comunidade
- Regenera blocos gerados da documentação
- Adiciona régua das páginas de arena com mutantes
- Lista as páginas de arena no sitemap
- Liga cada arena de /mapas à página dela
- Cria uma página por arena em /mapas/id
- Regenera blocos gerados da documentação
- Adiciona régua do head do clã com mutantes
- Põe tag, nome e descrição do clã no head de /clans/id
- Regenera blocos gerados da documentação
- Mede no navegador a aba RANKING em /ranking
- Ajusta as réguas ao /ranking do hub
- Redireciona com 301 o link antigo ?secao=ranking
- Abre a aba RANKING do hub em /ranking
- Dá o compartilhar ao arnês da loja OFF
- Regenera blocos gerados da documentação
- Adiciona régua dos pontos de compartilhar
- Liga o compartilhar do clã
- Liga o compartilhar do perfil na comunidade
- Liga o compartilhar da skin na loja
- Liga os pontos de compartilhar do hub
- Cria botão único de compartilhar com Web Share
- Dá as funções de rotas.js ao arnês da loja OFF
- Regenera blocos gerados da documentação
- Mede no navegador a aba da loja e o voltar
- Grava a aba da loja em /loja/aba
- Regenera blocos gerados da documentação
- Mede no navegador o perfil em /u/perfil e o voltar
- Adiciona abas ao perfil público em /u/perfil/aba
- Leva o perfil aberto no hub para /u/perfil
- Regenera blocos gerados da documentação
- Adiciona régua de rotas fixas com mutantes
- Serve as rotas fixas do hub no servidor de eval
- Lista /loja e /comunidade no sitemap
- Redireciona com 301 os links antigos com ?secao=
- Aponta os links da comunidade para as rotas novas
- Grava o guia aberto em /guia/slug
- Grava a aba da comunidade no caminho
- Navega o hub por caminho em vez de query
- Serve uma cópia estática do hub por rota fixa
- Cria tabela de rotas fixas do hub
- Propõe ADR de rotas fixas para cada tela

## [2.1.0-alpha.95] — 2026-10-14

### Mudado
- Lote CI 2: automerge, checkout leve e retry do release (#937)
- Regenerate generated blocks for lote CI 2
- Regenerate generated blocks for lote CI 2
- Atualiza comentários do release que citavam o pull --rebase
- Executa a pr_fast_verde do release na RLS17
- Publica o release só sobre SHA com pr-fast verde
- Renumera a cláusula do retry para RLS17 e cobra o SHA aprovado
- Faz checkout leve no job autofix
- Cobra checkout leve no job autofix
- Tira o job autofix do checkout leve deste PR
- Devolve a eval:wfcheckout ao package.json depois do merge da main
- Mede a defesa do WSEC1 por job
- Tenta de novo o push do trem de release
- Cobra retry limitado no push do trem de release
- Troca o job bot-token do automerge por passo de guarda
- Cobra a guarda do token do automerge como passo
- Roda a eval:wfcheckout no pr-fast
- Faz checkout leve nos jobs que só leem histórico
- Cobra checkout leve nos jobs que só leem histórico

## [2.1.0-alpha.94] — 2026-10-14

### Mudado
- Agent: Claude (#906)
- Agent: Claude (#910)
- Agent: Claude (#913)
- Agent: Claude (#911)
- Agent: Claude (#923)
- Agent: Claude (#924)
- Agent: Claude (#929)
- Agent: Claude (#926)
- Agent: Claude (#927)
- Agent: Claude (#928)
- Agent: Claude (#925)
- Lote 4: conta, convite de login, loja, vitória e perfil (#938)
- Regenera as contagens da documentação
- Regenera contagem de linhas nas docs
- Login do convite sai do quadro como o da conta
- Põe o onReady do convite depois do onSession
- Alinha o convite aos botões oficiais do #910
- Adiciona régua da arte de resultado no check:fast
- Pula o convite no perfil compartilhado
- Medir que a loja não volta a mostrar a fila
- Rerenderiza a arte de resultado de cinco Míticos
- Devolve a derrota do Barbudo e da Julia ao par
- Medir vídeo de hover da loja com mutantes
- Tocar o vídeo da skin no hover do card
- Adicionar vídeos de hover das 12 skins aprovadas
- Gerar vídeo de hover das skins pelo GLB real
- Vestir skin da loja no gerador de vídeo
- Regenerate generated docs blocks
- Check the profile weapons display with mutants
- Show the most used weapons on the profile
- Regenerate generated docs blocks
- Check the hidden character copy with mutants
- Explain a hidden character on the public profile page
- Explain a hidden character on the in-game profile
- Regenerate generated docs blocks
- Check profile achievements with mutants
- Say why profile activity is empty
- Base profile achievements on the shown totals
- Regenerate generated docs blocks
- Check friend request feedback with mutants
- Explain a friend request beside the button
- Tirar a fila de novas skins da loja
- Espera o convite abrir e diz por que não abriu
- Tira o falso verde do LB4 e do LB9
- Check the 390px chip cascade in hub-identity
- Fit the identity chip in the 390px hub header
- Marca a apresentação da loja como vista na régua
- Regenera contagem de linhas nas docs
- Não abre o convite sobre outro diálogo
- Abre o passo de entrada sozinho só sem nick
- Marca o convite pronto só depois da splash
- Regenera contagem de linhas nas docs
- Sinaliza a decisão do convite para a régua
- Encurta comentário do convite de login
- Exempt the TRETA wallet from the one-account check
- Keep the FAQ parser inside one details block
- Add community header gate with mutants
- Turn community tabs into an underlined tablist
- Drop the duplicate account card on community
- Greet by @handle on the community page
- Regenera docs e ARCH com o convite de login
- Adiciona régua do convite de login
- Mostra convite de login na abertura do jogo
- Expõe ícones e prontidão do passo de entrada
- Keep account modal edits off lobby PR lines
- Add account modal gate with mutants
- Greet by @handle and keep one primary action
- Show linked logins as state rows
- Use official provider buttons in account entry
- Add hub identity gate with mutants
- Show @handle or profile invite in lobby header

## [2.1.0-alpha.93] — 2026-10-14

### Mudado
- Lote CI: portão filtrado, jobs paralelos e réguas no pr-fast (#932)
- Regenerate generated blocks for lote CI
- Faz o mutante agregador-cego mirar a checagem do laço
- Regenera os blocos derivados
- Põe o job do Sertão sob o decide do portão
- Lista o diff do decide com nome cru e separado por NUL
- Roda as invariantes do pr-fast em job paralelo
- Cobra o build do pr-fast como agregador que não pula
- Regenera os blocos derivados
- Roda o chat desktop do smoke em job paralelo
- Cobra a partição exata do smoke em dois jobs
- Roda o Sertão do portão em job paralelo
- Cobra o Sertão em job próprio sem perder passo do portão
- Regenera os blocos derivados
- Roda a eval:portaogatilho no pr-fast
- Filtra o portão e o smoke pelo job decide
- Cria o gatilho do portão e a régua que o mede
- Roda as réguas de workflow no pr-fast
- Cobra que as réguas de workflow rodem no pr-fast

## [2.1.0-alpha.92] — 2026-10-14

### Mudado
- Lote 3: perfil e lobby no jogo, card OG, rodadas e próximo mapa do MP, time pelo lado (#919)
- Medir espera do chat no relógio do jogo
- Regenerate generated blocks for lote 3
- Mandar pronto mesmo com erro na troca e limpar o aviso
- Cobrar pronto em qualquer caminho e onProximo sem erro solto
- Regenerate docs counts
- Focus the guide frame after it is shown
- Leave mailto links in embedded pages to the browser
- Route embedded /?secao= links to the requested hub section
- Open the clans page inside the lobby
- Cover links inside embedded legal pages and CLÃS
- Fit the social links comment in two lines
- Paint the MP player's team with its side color
- Fit the faction grid on narrow screens
- Measure faction grid fit at 390, 780 and 1536 px
- Measure radar ally vs amber contrast by hue
- Add MP team color ruler for the player's own side
- Drop perfil from the URL when switching social tab
- Check that switching social tab drops perfil from the URL
- Fix stale _teamName note in the faction name map
- Derive the loading chip's enemy side from the player's side
- Raise the MP CTF flag of the owning side, not the body
- Regenerate generated docs blocks
- Regenerate generated docs blocks
- Check profile social links with mutants
- Show social icons on the public profile page
- Show social icons on the in-game profile
- Add public social links with icons for profiles
- Check profile views display with mutants
- Show profile views on the public profile page
- Show and count profile views in the game
- Strip control characters from card nickname
- Show NÍVEL — when the profile has no level
- Wrap long nicknames instead of shrinking them
- Require legible long nicknames on profile card
- Check the served profile card carries the logo
- Show game logo and rank badge on profile OG card
- Require logo and level badge in profile card contract
- Pré-carregar o próximo mapa durante o placar
- Regenerate generated docs blocks
- Check the profile page opens in game with SEO intact
- Open the public profile page inside the game
- Send social login out of a same-origin frame
- Collapse the account panel on a shared profile
- Skip the account prompt on a shared profile arrival
- Avisar o nó quando o mapa novo estiver montado
- Cobrar próximo mapa no placar no cliente
- Regenerate docs counts for the FAQ maps check
- List all playable maps in the home FAQ
- Add check that the home FAQ names every map
- Open hub footer legal links inside the lobby
- Cover hub footer links in the lobby links check
- Usar teto de rodadas da sala no HUD online
- Cobrar teto de rodadas do servidor no HUD online
- Name the MP player's team by its side, not its body
- Regenerate docs counts for the profile link check
- Open player profiles in the lobby community pane
- Add browser check for player profile links in the lobby
- Regenerate docs counts for the faction grid check
- List every playable group in the lobby about panel
- Add browser check for lobby faction grid
- Regenerate docs counts for the new lobby check
- Open privacy and terms pages inside the lobby
- Add browser check for lobby about-panel links
- Add MP team label ruler for the player's own side

## [2.1.0-alpha.91] — 2026-10-14

### Mudado
- feat(treta): separar itens para revisão gradual, desativados por padrão (#825)
- Preservar personagem da skin equipada ao recarregar (#831)
- Adicionar clãs, convites e tags no perfil e placar (#817)
- fix(treta): publicar primeiro a loja só com personagens aprovados (#824)
- Trigger release on batch PR merge instead of cron (#893)
- Require merge commit for batch PRs in contributing
- Warn when a main push has no associated PR
- Never cancel a release bump in progress
- Regenerar SIM_HASH após o merge da main
- Keep plain merges out of the release concurrency group
- Describe batch release in contributing and comments
- Trigger release on batch PR merge instead of cron
- Cover batch release triggers in eval:release
- Regenerar SIM_HASH após o merge da main
- Atualiza o SIM_HASH depois do merge da main
- Atualiza o SIM_HASH depois do merge da main
- Regenerar SIM_HASH após o merge da main
- Atualiza o SIM_HASH depois do merge da main
- Regenerar SIM_HASH após o merge da main
- Corrigir número da migration dos clãs no registro
- Regenerar docs e contagens
- Registrar estado dos clãs após a limpeza da fila
- Mostrar tag do clã no perfil público
- Adicionar régua de sessão dos clãs
- Pedir clã da conta Auth sem exigir convidado
- Rotear clãs pelo proxy com sessão do site
- Pass eyewear id into launch-race spawn fixture
- Fix equipped skin character after reload
- docs(treta): record split items validation and regenerate inventories
- assets(treta): preserve six eyewear candidates without fit approval
- test(treta): guard disabled items and preserve cosmetic contracts
- feat(treta): isolate eyewear runtime with default-off activation
- docs(treta): record character-only store validation
- fix(treta): keep store focused on approved character skins
- test: cobrir explicação TRETA na jornada de convidado
- fix: exibir avisos TRETA fora dos menus ocultos
- fix(treta): indicar API indisponível durante rollout
- fix(treta): apply 250 daily cap and preserve private profile responses
- feat(treta): show authoritative quests in the skin store
- chore(shop): move internal process artifacts out of product (4/4)
- chore(shop): move internal process artifacts out of product (3/4)
- chore(shop): move internal process artifacts out of product (2/4)
- chore(shop): move internal process artifacts out of product (1/4)
- docs(shop): checkpoint common item research publication
- docs(shop): plan 30 common wearables and character fitting
- Registrar drafts pareados de clãs
- docs(shop): record clothing category preview checks
- feat(shop): include clothing and sneaker accessory proposals
- docs(shop): checkpoint verified local TRETA game integration
- test(shop): verify real skin commerce and SP MP integration
- feat(shop): connect TRETA skins and classic coin to game
- feat(shop): add real skin portraits and classic Saci coin art
- feat(shop): add rigged TRETA skin runtime assets
- docs(shop): record final UI review handoff
- fix(shop): expose retry and validate skin previews
- feat(shop): organize skins, wallet and proposed packs
- docs(shop): checkpoint authorized game integration
- docs(shop): record owner feedback and verified asset inventory
- feat(assets): preserve classic Saci style proof and sampled review
- fix(assets): engrave coin reverse and preserve Rodin matrix review
- docs(shop): preserve rejected Mint conversion and recovery route
- docs(shop): record approved Mint profile study and single model job
- docs(shop): adopt classic profile coin direction and preserve rejected study
- feat(shop): prototype minted Saci coin after design rejection
- docs(shop): reject coin design and define minted relief revision
- docs(shop): record final portrait coin review and validation
- assets(shop): replace seven coins with portrait and value faces
- feat(shop): mint portrait coins with denomination on reverse
- docs(shop): verify and package eight Mint rigs with Idle
- docs(shop): checkpoint eight rigged GLB exports and UI handoff
- docs(shop): prepare isolated UI and currency pack workflow
- docs: deliver eight final Mint skins and forty eight completed clips
- docs: checkpoint seven completed animation batches with final asset links
- docs: checkpoint eight approved final models and last animation jobs
- docs: checkpoint six completed Mint animation batches and download permission blocker
- docs: checkpoint model reviews corrections and six Mint animation requests
- docs: preserve Mint batch two preview review and model requests
- docs: checkpoint eight Mint cyborg and mandrake skin requests
- docs: entregue cinco skins Mint rigadas e trinta clipes
- docs: confirme correntes pesadas no modelo Mint
- docs: registre quatro pacotes Mint rigados concluídos
- docs: confirme lentes corrigidas no modelo Mint
- docs: confirme grillz dourados no modelo Mint
- docs: registre primeiro GLB rigado e seis clipes Mint
- docs: registre acabamento e animações Mint em andamento
- docs: registra entrega dos cinco modelos Mint e revisão visual
- docs: registra cinco modelos TRETA em geração no Mint
- docs: registra geração 3D e correções faciais no Mint
- docs: checkpoint da revisão das prévias Mint
- docs: checkpoint five authorized Mint skin preview requests
- docs: record validated Treta checkpoints and remaining asset work
- feat: add Treta skin store, wallet and animated reward receipts
- Feche o checkpoint local dos clãs com evidências e pendências
- Sincronize índices após o ajuste do carregamento
- Registre evidência local e continuidade dos clãs
- Espere leituras completas antes de liberar ações do clã
- Atualize os índices gerados para as páginas de clãs
- Mostre a tag do clã no perfil e no placar
- Adicione criação e gestão de clãs na comunidade
- docs: registrar escopo da loja TRETA

## [2.1.0-alpha.90] — 2026-10-14

### Mudado
- Agent: Claude (#850)
- Agent: Claude (#852)
- Agent: Claude (#856)
- Agent: Claude (#832)
- Agent: Claude (#877)
- Agent: Claude (#878)
- Agent: Claude (#820)
- Lote: armas, render, bots, IBL no viewmodel e wallpapers (#884)
- Lote final: lote 2, lote CI, #873 e lote bb (#890)
- Tighten the probe ping check so measuring after the wait fails
- Run ui-regression for scripts, tsconfig and its own workflow, and fail when the diff fails
- Regenerate generated blocks for the final batch
- Passa root ao render da comunidade na régua do ranking
- Stop promising live presence in the /mapa title
- Drop the stale arena count from the home FAQ
- Regera as contagens da documentação do lote bb
- Regera blocos de invariantes no quality-gates
- Regenera as contagens da documentação
- Atualiza o SIM_HASH depois do merge da main
- Aceita quebra de linha no matchRoster do netcode-check
- Fecha o select da home quando o foco sai pelo teclado
- Tira de novo o gerador de grafite do check:fast
- Regenera as contagens da documentação
- Traduz os rótulos dos selects da home
- Enxuga o cabeçalho do workflow gauntlet-captura
- Deixa a captura horária vermelha sem foto ou sem live
- Recusa hora inválida no rodízio da captura
- Adiciona régua do payload de build SHA e coorte
- Tira software da coorte de telemetria
- Deriva as contagens do FAQ da home dos dados do jogo
- Alinha o FAQ do mapa ao vivo com a presença só para amigos
- Corrige a nota dos Políticos no catálogo
- Encurta o comentário de sinaisDeBuild para duas linhas
- Usa o host de site-origin no game-pages-check
- Declara o host canônico no llms.txt gerado
- Regenera as contagens da documentação
- Mede o fallback do ping no fim da resposta
- Regenerate docs
- Use full width for community profile and settings
- Add nick rename field to community profile settings
- Remove verified solo button from community account
- Regenera as contagens da documentação
- AF8 cobre o cenário A/B do merge limpo
- Autofix regenera na árvore mesclada sem subir merge à toa
- RLS10 exige a condição exata da autoria
- WC2 exige concurrency nos workflows que não cancelam
- Regenera blocos gerados depois do merge da main
- Invariantes em paralelo com 2 vagas por padrão
- Regenera blocos gerados depois do merge da main
- Régua RLS10: gerado velho não trava o trem
- Gerado velho no push da main não trava o trem
- Regenera as contagens da documentação na main
- Atualiza o SIM_HASH depois do merge da main
- Atualiza o SIM_HASH depois do merge da main
- Regenera as contagens da documentação
- Mede os selects da home no navegador
- Troca as opções da home por selects que abrem
- Atualiza o SIM_HASH depois do merge da main
- Regenera as contagens da documentação
- Mede a regra do personagem com nó local
- Cobra a regra do personagem no check:fast
- Registra a regra do personagem escolhido (ADR 0007)
- Respeita o personagem escolhido no multiplayer
- Decide o personagem do MP numa função pura
- Devolve o personagem do SP ao sair da sala
- Regenera as contagens da documentação
- Ignora o modo de armas do menu no multiplayer
- Regenera as contagens da documentação
- Mede o SP depois de uma sala com nó local
- Cobra a devolução do mapa do SP no check:fast
- Devolve o mapa do SP ao sair do multiplayer
- Regenera as contagens da documentação
- Mantém a troca de arma até o input sair no MP
- Roda as sub-simulações das invariantes em paralelo
- Planta as pontes do three antes das sub-simulações
- Regenera as contagens da documentação
- Tira os comentários de fim de linha das constantes do bot
- Regenera as contagens da documentação
- Encurta os comentários dos sentidos do bot
- Atualiza o SIM_HASH depois do merge da main
- Atualiza o SIM_HASH depois do merge da main
- Tira do passo Lajes as réguas que as invariantes rodam
- pr-fast reaproveita o botsim das invariantes
- Grava a saída das sub-simulações sob demanda
- Reaproveita sub-simulação repetida nas invariantes
- Mede e imprime o tempo de cada sub-simulação
- freshReport aceita auditor assíncrono
- Régua DG4: só o pr-fast responde pelo contexto build
- Renomeia o job do preview-build para preview
- Régua AF8: autofix só traz a base com conflito
- Autofix não traz a base quando não há conflito
- Varredura do autofix dispara só para CONFLICTING
- Adiciona régua de concurrency por PR nos workflows
- Agrupa preview-deploy por PR e cancela o velho
- Agrupa automerge por PR e cancela o run velho
- Cancela pr-gates velho do mesmo PR
- Cancela smoke-web velho do mesmo PR
- Atualiza o SIM_HASH depois do merge da main
- Atualiza o SIM_HASH depois do merge da main
- Atualiza o SIM_HASH depois do merge da main
- Regenera as contagens da documentação
- Encurta o comentário do IBL no viewmodel
- Regenera as contagens da documentação
- Mede na GPU o IBL só no viewmodel
- Atualiza o SIM_HASH depois do IBL no viewmodel
- Regenera as contagens da documentação
- Aplica o IBL só ao viewmodel
- Atualiza o SIM_HASH depois do merge da main
- Atualiza o SIM_HASH depois do merge da main
- Atualiza o SIM_HASH depois do merge da main
- Atualiza o SIM_HASH depois do merge da main
- Untrack the wallpapers roster plan
- Regenerate docs and ARCH for eval:menuwallboot
- Add boot check for the menu wallpaper swap
- Keep the hub home wallpaper when the manifest loads
- fix(gauntlet): captura sobre o build de produção, sem a faixa de debug na foto
- docs: regenera blocos derivados (novo workflow e ferramenta do gauntlet)
- feat(gauntlet): captura horária de um mapa em rodízio para o agente de gráficos
- docs: regenera blocos derivados
- docs: regenera blocos derivados
- feat(telemetria): build SHA e coorte em perf, partida e erro
- feat(bots): cone de visão de 120° e audição do jogador
- ci(ui-regression): só sobe os dois servidores quando o PR mexe em tela
- fix(ci): fecha o loop de crash e corta ruído dos bots
- Cobra desenho no teto de subpassos no passo-sim
- Desenha o quadro quando o teto de subpassos esgota
- Regenerate docs and ARCH after the fallback fix
- Check wallpaper fallback against the manifest
- Sync menu wallpaper fallback with the manifest
- Regenera docs e ARCH com a régua do rIC ocioso
- Cobra o teto do rIC ocioso das armas no check:fast
- Põe teto de 5 s no preload ocioso das armas
- Restringe o pós-processamento à cena desenhada na tela
- docs(media): Registra o draft e limites de entrega
- docs(media): Registra checks e comparação com a base
- Conferir cache de módulos públicos quando o layout os utiliza
- Validar cache do Three apenas no layout que importa o módulo
- fix(media): Ilustra o elenco no estilo dos wallpapers
- Expandir guias e padronizar avatares dos personagens
- fix(media): Define acabamento ilustrado para o elenco novo
- fix(media): Resolve masters entre checkouts e registra validação final
- feat(media): Adiciona wallpapers do elenco e corrige loading em 5K
- Integrar páginas e guias ao visual do lobby
- docs(media): Document roster rotation and generation handoff
- feat(media): Add political and mythical header sprites
- feat(media): Rotate menu art and prepare roster assets

## [2.1.0-alpha.89] — 2026-10-13

### Mudado
- Lote: consentimento tardio, check sem escrita, recuo MP, rajada 3P e brasão versionado (#885)
- Regenerate docs counts for the batch
- Atualiza o SIM_HASH depois do merge da main
- Atualiza o SIM_HASH depois do merge da main
- Regenera as contagens da documentação
- Atualiza o manifesto de versões dos brasões
- Atualiza o SIM_HASH depois do merge da main
- Atualiza o SIM_HASH depois do merge da main
- Regenerate docs counts after merging main
- Roda eval:brasao-versao no pr-fast
- Project MP remote velocity on the segment's yaw
- Cover strafe while turning in MP backpedal check
- Cobra a gravação do JSON só com JSON=1 na régua
- Aceita o ?v= do brasão no screen-query do placar
- Tira o gerador de grafite do check:fast
- Grava graffiti_audit.json só com JSON=1
- Exige BASE explícito nos arnêses de grafite
- Play backpedal for MP remotes moving backward
- Add MP remote backpedal animation check
- Require shoot frames in the 3P burst check
- Keep shoot weight across a 3P burst
- Add 3P burst animation weight check
- Enviar aquisição e land no consentimento tardio
- Versiona por conteúdo o brasão da bandeira e do placar

## [2.1.0-alpha.88] — 2026-10-13

### Mudado
- Comprimir pôsteres, logo e decal da capivara (#866)
- Levar a origem do convite de sala até a aquisição (#839)
- Torna www.corosolto.com.br o host canônico (#845)
- Faz o hreflang dos docs apontar para página real (#843)
- Ícones oficiais nos botões de login (#857)
- Regenerate docs
- Show official brand icons on login buttons
- Compress heavy PNG posters, logo and capivara decal
- Cover an existing public profile in the host check
- Keep builder paths out of the docs bundle
- Regenerate docs blocks and public/docs
- Point the dev docs at the canonical host
- Declare hreflang on public profiles
- Derive profile links from SITE
- Move the canonical host to www.corosolto.com.br
- Add canonical host check for the built site
- Declara o sitemap EN dos docs no robots.txt
- Regenera o build versionado dos docs
- Redireciona as URLs EN antigas dos docs
- Usa o mesmo slug dos docs em pt e en
- Mede se o hreflang dos docs aponta para página real
- Levar a origem do convite de sala até a aquisição

## [2.1.0-alpha.87] — 2026-10-13

### Mudado
- Mede o ping dos servidores pela rede (#871)
- feat(release): trem de release 2×/dia — produção só sai com a main verde (#854)
- Corrigir cache dos assets estáticos (#863)
- Reduzir os 5 brasões pesados para 256 px (#864)
- Regenera as contagens da documentação
- Lê o ping da rede pelo PerformanceObserver
- Regenera as contagens da documentação
- Mede o ping dos servidores pela rede
- Shrink five faction crests to 256px
- Fix static asset cache headers
- feat(release): trem de release 2×/dia — produção só sai com a main verde

## [2.1.0-alpha.86] — 2026-10-13

### Mudado
- Deixa jogar quando o nó roda outra versão (#869)
- Regenera as contagens da documentação
- Deixa jogar quando o nó roda outra versão

## [2.1.0-alpha.85] — 2026-10-13

### Mudado
- Preparar privacidade, exclusão e aceite do chat para mobile (#813)
- Medir páginas legais no LegalPage com um só contato
- Remover exceção de prestador sem uso na política
- Remover SUPPORT_EMAIL sem uso
- Exibir regras de uso no modelo LegalPage
- Exibir exclusão de dados no modelo LegalPage
- Alinhar smoke do chat ao aceite obrigatório das regras
- Permitir divulgação restrita de prestador na política
- Atualizar blocos gerados para páginas de privacidade e chat
- Exigir aceite das regras antes de publicar no chat
- Add public privacy and data deletion request pages

## [2.1.0-alpha.84] — 2026-10-13

### Mudado
- Adiciona captura local de gameplay com caminho confinado (#851)
- Regenera docs com os scripts da captura local
- Cobra confinamento do proxy de captura no CI
- Confina take e áudio da captura à pasta de cada um
- Adiciona ferramenta local de captura de gameplay

## [2.1.0-alpha.83] — 2026-10-13

### Mudado
- feat(partida): times de tamanho livre, rounds 1-15 e escalação manual (#809)
- Atualiza o SIM_HASH depois do merge da main
- Atualiza o SIM_HASH depois do merge da main
- Make roster cards fill their lineup cell
- Keep the server's round cap in online matches
- docs(partida): regenera ARCH e zonas após o formato livre
- feat(partida): times de tamanho livre, rounds 1-15 e escalação manual

## [2.1.0-alpha.82] — 2026-10-13

### Mudado
- Restaura UPA com assets Mint e corrige tiros e grafites (#816)
- Libera o pós-processamento da cena descartada (#833)
- Atualiza o SIM_HASH depois do merge da main
- Supre a anisotropia na régua do fundo de menu
- Remede as linhas de base de superfície após o reasse
- Remede a paridade de RNG do cache das Lajes após o reasse
- Tira a ficha da UPA da árvore pública
- Lê o inventário da UPA do registro de procedência
- Regera a documentação com as contagens novas
- Grava o SIM_HASH da simulação deste candidato
- Grava a saída do censo de grafite do reasse
- Remede os pisos do censo de grafite com suporte estrito
- Reassa os grafites com o deslize e as fachadas novas
- Não conta duas vezes peça única no censo de grafite
- Testa o suporte estrito em cada deslize do grafite
- Inclui casas e fachadas faltantes no apoio de grafite
- Deixa a categoria decidir o apoio do Ministério
- Regenera as contagens da documentação
- Libera o pós da cena descartada no estilizado
- Cobre a liberação do pós no fundo de menu
- Libera o pós-processamento da cena descartada
- test(lajes): remedir paridade RNG do cache pós-merge da base
- fix: preservar identidade do construtor sob oclusão
- fix: aguardar a ponte three no contrato dos mapas
- docs: preparar evidência visual para o PR da UPA
- fix(maps): restore ground detail and contain surface highlights
- chore(maps): bake graffiti against R2 surface sources
- feat(maps): refine local floor and surface materials
- fix(maps): keep external albedo and detail maps paired
- fix(mapas): renovar layout de grafites após upgrade visual
- fix: aplica samplers ao LOW automático e mudanças de qualidade
- fix: limpa tinta filtrada e aplica samplers nos perfis reais
- feat: refina materiais e texturas dos mapas para revisão visual
- docs: registrar validação integrada dos assets Mint da UPA
- docs: atualizar continuidade do lote clínico Mint integrado
- fix: reassar grafites dos catorze mapas com suporte integral
- test: vincular auditoria aos bytes dos modelos públicos
- test: registrar fontes de materiais e props na auditoria de grafites
- test: verificar carregamento obrigatório dos nove props UPA
- refactor: condensar comentários das invariantes de grafites
- test: integrar portões Mint e grafites no check fast
- feat(upa): integrar equipamentos clínicos Mint com geometria real
- feat: adicionar nove props clínicos gerados no Mint
- docs: registrar origem e tratamento dos props clínicos Mint
- docs(maps): record Lajes alpha pilot and pending rebake
- test(maps): bind graffiti receipts to artwork detector
- fix(maps): preserve alpha in Lajes graffiti mural
- test(upa): preparar contrato para mobiliário clínico Mint
- fix(mapas): montar pixo do Córrego no muro e excluir estátua como apoio
- test(maps): audit painted textures and Córrego wall mounting
- fix: limita suporte de grafite a fachadas nos props GLB
- docs: prepare os props Mint da UPA
- Registre validação dos mapas e gate completo Ferro
- Verifique cada grafite assado do Ferro em low
- Fixe os mourões low no subconjunto do Ferro med
- fix(ferro): manter capim low como subconjunto sem deslocar a pintura
- Teste suporte de grafites no Ferro em med e low
- fix(grafite): reassar 14 mapas após normalização dos recortes
- fix(mapas): preservar paredes pintadas na qualidade baixa e aguardar texturas no auditor
- fix(grafite): normalize clipped polygon edges
- fix(mapas): reassar grafites com suporte no desenho final dos 14 mapas
- docs: tornar legível o relatório de suporte dos grafites
- docs: registrar causas e validação dos grafites sobre superfícies reais
- test(mapas): reprovar arte declarada que não é desenhada no navegador
- docs: registrar réguas finais da piscina e manter comentários em português
- fix(mapas): validar grafites sobre os vértices finais da parede e da arte
- Registra validação pareada dos tiros nos mapas
- Protege geração e auditoria contra grafites ausentes
- Corrige tiros nos vãos e mantém a massa visível dos mapas
- Exercite o auditor independente de área dos grafites
- Mantenha comentários da validação de grafite em português
- Preserve obstáculos de Brasília em toda qualidade gráfica
- Valide a área inteira mesmo em superfícies subdivididas
- Audite suporte e visibilidade da arte nos mapas
- Exija parede visível sob toda a área dos grafites
- Faça os tiros seguirem a geometria visível dos mapas
- Restaure UPA e feche a fresta junto às macas

## [2.1.0-alpha.81] — 2026-10-13

### Mudado
- Para de abrir partículas a cada dano no online (#836)
- Dar orçamento próprio a cada passo do smoke do chat (#846)
- Conta corosolto.com.br como host próprio na versão da telemetria (#860)
- Tira do sitemap o /ranking em 302 e o lastmod do dia (#841)
- Treat corosolto.com.br as an own host
- Require corosolto.com.br as an own host in VO1
- Medir o teto do job de smoke em 40 min
- Dar orçamento próprio a cada passo do smoke do chat
- Omite o lastmod que era só a data do pedido
- Tira do sitemap o /ranking que responde 302
- Mede se o sitemap lista só URL final e data real
- Para de abrir partículas a cada dano no online

## [2.1.0-alpha.80] — 2026-10-13

### Mudado
- Pagina os perfis do sitemap além de 1.000 linhas (#842)
- Pagina os perfis do sitemap além de 1.000 linhas
- Mede o sitemap contra o limite máximo de linhas do backend

## [2.1.0-alpha.79] — 2026-10-13

### Mudado
- Corrige a view que o sitemap diz filtrar perfis (#840)
- Corrige a view que o sitemap diz filtrar perfis

## [2.1.0-alpha.78] — 2026-10-13

### Mudado
- Remover plans/ do repo público (#835)
- Remove plans/ from public tree

## [2.1.0-alpha.77] — 2026-10-13

### Mudado
- Remover marketing/october-2026 do repo público (#834)
- Remove marketing/october-2026 from public tree

## [2.1.0-alpha.76] — 2026-10-13

### Mudado
- Adicione as redes oficiais no rodapé do jogo (#827)
- fix(awp): luneta engatada fecha o cone; traçado em 3ª pessoa sai da arma (#828)
- fix(awp): luneta engatada fecha o cone na hora do gatilho; traçado em 3ª pessoa sai da arma
- Adicione as redes oficiais no rodapé do jogo

## [2.1.0-alpha.75] — 2026-10-13

### Mudado
- docs: remove defasagens de comandos, números e features (#826)
- docs: remove defasagens de comandos, números e features do README e páginas

## [2.1.0-alpha.74] — 2026-10-13

### Mudado
- docs(changelog): rodada do cronista (2026-10-11) (#814)
- docs(changelog): rodada do cronista — 187 commits
- docs(changelog): rodada do cronista — 13 commits
- docs(changelog): rodada do cronista — 12 commits

## [2.1.0-alpha.73] — 2026-10-13

### Mudado
- feat: integrar comunidade e conta ao jogo (#807)
- Navegador do portão de boot consente com a medição
- Contrato do /ranking aceita o redirect para o hub da comunidade
- Sincroniza o lockfile com o package.json da composição
- Fecha os gates sociais demonstrados no check:fast do candidato
- Protege os estados da home do ranking no portão
- Alinha estado do ranking à resposta da API
- Atualiza a arte dos emails com personagens armados
- Add GPT character artwork for email templates
- Add career badges to rankings and profiles
- docs: refresh inventories after profile hierarchy adjustment
- fix(social): prioritize ranking and simplify profile metrics
- docs: atualizar catalogo de modulos do perfil publico
- feat(social): mostrar perfil publico com ultimo personagem confirmado
- docs: atualizar inventario de modulos apos selo de conta
- feat(social): exibir selo de conta confirmada no perfil e ranking
- docs: refresh module inventory for community inbox
- feat: add community missions and private messages
- docs: refresh module inventory and privacy gate
- feat(auth): link social identities and separate optional choices
- fix: use verified official contact and simplify legal heading
- feat: align legal pages with the current hub design
- feat: add privacy and terms pages for launch review
- feat(ranking): adiciona aba semanal com calendário do servidor
- docs(ranking): refresh generated module and test inventories
- fix(ranking): preserve player links and present current team scores
- fix(social): 404 upstream das rotas sociais vira 503 no proxy
- docs(social): registra checkpoint e repetição do gate
- feat(social): amplia personagem no cartão público
- fix(social): refresh eval URLs after module edits
- fix(social): render the CI entry and enter as guest
- test(social): declare profile card route and verify preview isolation
- docs(social): record profile share validation and regenerate counts
- feat(social): share public handles and verified profile cards
- feat(social): reuse game portraits for public profile cards
- docs: consolidar aceite local do candidato social reconciliado
- fix: preservar fronteira pública da conta e revisar reconciliação
- docs: registrar retomada da reconciliação social
- fix: liberar comunidade em retrato no celular
- test: medir entrada social e documentar configuração real
- feat: trazer comunidade e entrada de conta para a UI do jogo
- Explain moderated sessions and record paired social reviews
- Document social rollout and verify private community flows
- feat(social): abra a comunidade integrada ao jogo
- feat(social): integre sessão e feche leituras privadas no site
- docs(social): registre objetivo e isolamento

## [2.1.0-alpha.72] — 2026-10-13

### Mudado
- Reusar geometria do entorno de Lajes na virada (#815)
- Matricula a régua de cache das Lajes no portão
- docs: refresh generated map build counts
- fix: reuse Lajes background geometry during map build

## [2.1.0-alpha.71] — 2026-10-13

### Mudado
- feat(marketing): kit social com personagens estilizados e fade para preto (#811)
- docs(marketing): confirmar envio do checkpoint do PR
- docs(marketing): registrar dependências e estado do PR
- chore(marketing): redisparar deploy do preview
- docs(marketing): registrar entrega do layout de altura inteira
- docs(marketing): registrar revisão do fade e altura inteira
- feat(marketing): usar personagens de altura inteira e fade para preto
- docs(marketing): registrar revisão dos personagens e variantes
- feat(marketing): ampliar personagens e adicionar caricaturas políticas
- Record failed remote marketing preview
- Record draft marketing delivery and next step
- Record marketing review and delivery checks
- Invalidate stale marketing approvals on edits
- Prepare reviewable October channel queue
- Prepare October copy and community calendar
- Add editable October cards and approval queue tool
- Add sourced assets for October marketing kit

## [2.1.0-alpha.70] — 2026-10-13

### Mudado
- fix: libere a entrada sem esperar fauna decorativa (#812)
- fix: libere a entrada sem esperar fauna decorativa

## [2.1.0-alpha.69] — 2026-10-13

### Mudado
- Corrige quickstart e contexto para novos devs (#810)
- Aponta convite de devs ao domínio aprovado
- Ancora runtime na instalação conferida
- Corrige entrada de devs no clone público

## [2.1.0-alpha.68] — 2026-10-13

### Mudado
- Corrige links públicos nas docs e na home (#808)
- docs(site): rebuild das docs publicadas com os links corrigidos
- Corrige links públicos nas docs e na home

## [2.1.0-alpha.67] — 2026-10-10

### Mudado
- fix(gate): pickup, personagem e material também exigem relatório fresco (#652)
- chore(docs): bloco de invariantes com o número desta árvore (#652)
- fix(gate): pickup, personagem e material também exigem relatório fresco (#652) (#805)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco de invariantes que o autofix deixou passar
- chore(docs): regenera bloco derivado (autofix)

## [2.1.0-alpha.66] — 2026-10-10

### Mudado
- fix(ci): workflow-timeout-check sai do limbo e entra no portão (#497)
- fix(ci): workflow-timeout-check sai do limbo e entra no portão (#497) (#804)

## [2.1.0-alpha.65] — 2026-10-10

### Mudado
- fix(mp): o lado de quem lança a partida online é o do servidor (#785)
- fix(mp): o lado de quem lança a partida online é o do servidor (#785) (#803)

## [2.1.0-alpha.64] — 2026-10-10

### Mudado
- fix(crash): EvalError de CSP em script blob: injetado não é bug do jogo (#798)
- fix(crash): EvalError de CSP em script blob: injetado não é bug do jogo (#798) (#802)

## [2.1.0-alpha.63] — 2026-10-10

### Mudado
- fix(ci): autofix mede o invariants.mjs do PR, não o da base (#805)
- fix(ci): autofix mede o invariants.mjs do PR, não o da base (#805) (#806)

## [2.1.0-alpha.62] — 2026-10-09

### Mudado
- fix(lados): alinhar carta azul e criação de sala ao contrato E×B (#770)
- feat(elenco): integra personagens, Piscina e qualidade multiplayer (#773)
- fix(eval): congela dívida por personagem
- docs(pr773): registrar candidato final com multiplayer
- docs(mp): registrar candidatos pareados finais
- fix(mp): remover facções ignoradas da sala por convite
- docs(pr773): fecha candidato integrado
- docs(ci): registra prova de desempenho do portão
- perf(ci): evita varrer assets no gerador de docs
- docs(piscina): fecha validação da pilha visual
- docs(pr773): registra smoke e gates alpha.61
- docs(piscina): registra integração visual
- test(piscina): mede geometria construída
- test(piscina): trava separação dos acabamentos
- Corrige import dos metadados do site
- test(chat): preservar cliques reais no smoke
- fix(piscina): elimina cintilação das faixas azuis
- test(chat): observar avisos transitorios sem corrida
- Troca os nomes reais de Julia e Marina por apelidos
- Registra a skill da fábrica de personagens e skins
- Adiciona as thumbnails de seleção que faltavam
- Regenera as contagens geradas de docs
- Regera a mídia dos dez políticos dos modelos novos
- Registra a rodada da fábrica no ledger do PR #773
- Troca Xandão, Professor e Juiz pela segunda geração
- Troca sete políticos pelos modelos da fábrica
- Adiciona desvirador de triângulos invertidos
- Seleciona vermelho, claro e mapa no retoque de textura
- Regenera as contagens geradas de docs
- Retargeta a clavícula em delta, não em absoluto
- Adiciona OMB1: clavícula do idle perto do repouso
- Assenta a morte só onde o corpo atravessa o chão
- Troca o modelo da Dama pelo gerado do concept novo
- Adiciona retoque de textura por faixa do corpo
- feat(piscina): usa a água viva no lugar da lâmina fosca
- feat(piscina): mobiliário Mint sobre os colisores de sempre
- assets(piscina): mobiliário Mint dos contratos do plano 25
- Trava o rosto do retrato pelo concept da ficha
- Adiciona os concepts 2D dos outros nove políticos
- Adiciona as fichas de concept dos dez políticos
- Adiciona gerador de concept de personagem por ficha
- Regenera as contagens geradas de docs e ARCH
- Adiciona o concept 2D da Dama para o modelo 3D
- Corrige o enquadramento das artes de resultado
- Pinta o contorno dos políticos com a cor do lado
- fix(chat): keep status notices visible longer
- fix(chat): keep status notices visible longer
- fix(deps): update sharp lock for CI
- fix(deps): update sharp lock for CI
- fix(deps): update sharp lock for CI
- fix(deps): preserve Linux optional npm peers
- fix(deps): preserve Linux optional npm peers
- fix(deps): preserve Linux optional npm peers
- docs: regenerate after main sync
- fix(deps): atualiza sharp para versao corrigida
- docs(mp): registra reparo do gate de dependencias
- fix(deps): atualiza sharp para versao corrigida
- docs(mp): registra correcao de dependencias
- fix(deps): atualiza sharp para versao corrigida
- chore(pr773): atualiza recibo de midia
- chore(pr773): atualiza snapshot de escala
- docs(pr773): atualiza recibos de Julia e Marina
- chore(personagens): atualiza mídia da Marina
- fix(personagens): troca Marina para vestido midi
- chore(personagens): atualiza mídia da Julia
- fix(personagens): remodela as pernas da Julia
- docs(pr773): registra checkpoint da Julia
- fix(personagens): refina silhueta da Julia
- fix(eval): estabiliza semente da simulacao
- fix(deps): preserva entradas opcionais do lockfile
- fix(deps): atualiza sharp para versao corrigida
- docs(pr773): registra merge da main e gates verdes
- docs(pr773): registra retarget das novas politicas
- fix(personagens): retarget clipes da Julia e Marina
- docs: atualizar checkpoint da fila de prs
- docs(prs): atualizar merge da fila
- docs(prs): registrar estado da fila de merge
- feat(personagens): publicar midia de Julia e Marina
- docs(pr773): atualizar próximo passo e checkpoint
- test(personagens): atualizar sonda com Julia e Marina
- docs: regenerar índices do elenco com main
- chore(docs): regenera bloco derivado (autofix)
- docs: regenerar autoria da branch MP
- docs(mp): atualizar handoff do painel NET
- fix(mp): remove o overlay de diagnóstico
- docs(pr773): registra roster politico 5-5
- fix(personagens): restringe Xandao ao Time E
- docs(pr773): anota checkpoint de Julia e Marina
- feat(personagens): adiciona Julia e Marina ao elenco político
- Record Mint MCP enablement for PR 773 continuation
- Record Mint Dama rig review and credit observations
- Record Mint Dama previews and guarded 3D candidate
- Prepare reviewed Mint prompts for PR773 characters
- Save review-mode Mint prompt for PR773 Dama
- Record PR773 full body style baseline and Mint regeneration brief
- Document PR773 local hair rejection and 3D gate
- Prepara brief verificavel para refazer modelos politicos
- Baixa a camera orbitada e atualiza capturas da Dama
- Registra estado e evidencia visual do PR 773
- Renderiza avatares politicos a partir dos GLB do jogo
- Remove Agitador do elenco e dos assets
- Permite orbitar a camera sem desviar a mira em terceira pessoa
- fix(mp): manter painel de rede fora dos controles moveis
- fix(mp): reopen reachable exit from isolated bot route
- docs(mp): record stacked integration PR
- docs(mp): record combined browser gauntlet
- docs(mp): record identity PR checkpoint
- feat(mp): show server-assigned character identity
- fix(mp): adapt remote interpolation to repeated snapshot jitter
- docs(mp): record browser FPS gauntlet and rejected optimizations
- docs(mp): clarify legacy embedded client SHA in baseline
- fix(mp): aggregate reconciliation quality from correction events
- docs(mp): record seven-day quality baseline and cohort limits
- Dá fuzil à Dama e ao Senador
- Assenta os políticos no chão com offset de pé por clipe
- Regenera os blocos de docs e o índice do game.js
- docs(mp): sync architecture index after ticket fix
- fix(mp): keep tickets for official node selection
- Regenera os blocos de docs e o índice do game.js
- Leva a escolha de personagem para o multiplayer
- fix(mp): measure snapshot gap p95 per active window
- Traduz os blurbs e a categoria dos políticos para inglês
- Adiciona artes e vídeos de seleção e resultado dos 9 políticos
- Adiciona os avatares dos 9 personagens políticos
- Põe os 9 políticos no elenco com lados travados
- Adiciona os modelos e clipes dos 9 personagens políticos
- fix(mp): honor explicit node without public ticket
- Pede e recebe troca de personagem no protocolo multiplayer
- Adiciona Game._trocarPersonagem para a escolha no meio da partida
- Atualiza a régua dos Míticos para o roster por lado
- fix(site): reflect Esquerda and Direita in public metadata
- fix(mp): match room creator with fixed sides contract
- fix(ui): align Direita selector card with blue palette
- Regenera os blocos de docs e o índice do game.js
- docs(mp): record alpha.48 browser and paired image
- chore(mp): pair gauntlet with alpha.48 and Córrego routes
- docs(mp): record paired browser gate and hotfix release
- docs(mp): record alpha.47 base and hotfix gate
- test(chat): stabilize spectator smoke across round transition
- docs(mp): track Córrego CTF regression and isolated hotfix
- docs(mp): record alpha.46 browser gate and parity incident
- chore(mp): pair candidate with alpha.46 simulation
- docs(mp): record three-client candidate gate
- test(mp): capture candidate gameplay at 3:2
- test(mp): restore browser shot gate for hub navigation
- docs(mp): record alpha.45 deploy gate
- docs(mp): refresh alpha.45 generated blocks
- docs(mp): record restored parity and green smoke
- docs(mp): record alpha.43 gates and parity recovery
- chore(mp): refresh paired hash on alpha.43
- fix(chat): hold mobile input through dismiss gesture
- docs(mp): registrar gauntlet de telemetria no navegador
- docs(mp): checkpoint RTT sampling and alpha.41 pair
- fix(mp): aggregate websocket RTT across active windows
- docs(mp): checkpoint RTT gauntlet evidence
- chore(mp): retain sim hash on alpha.40
- fix(mp): dispatch release to node sync
- chore(mp): rebase Escadao gauntlet onto alpha.39
- chore(mp): preserve sim hash on alpha.37 and checkpoint gauntlet
- docs: record alpha.36 parity and review gates
- fix: satisfy map review and generated documentation gates
- docs: record alpha.35 rebase and validation
- fix: orient Escadao team E spawns toward center exit
- Tira a etapa de escolher o adversário do fluxo legado
- Pinta a coluna da Direita de azul no placar
- Troca o filtro de facção do hub por abas de lado
- Embaralha o pool do elenco antes de sortear o time
- Veste cada personagem com a cor do lado
- Usa o lado escolhido no single-player
- Escala o elenco de cada lado pelo pool único
- Troca o brasão da Direita pela estrela azul e amarela
- Renomeia os lados para Esquerda e Direita
- Pinta o lado B de azul (Direita)

## [2.1.0-alpha.61] — 2026-10-09

### Mudado
- feat(sertao): reboco e pedra reais projetados em metros (#792)
- feat(sertao): reboco e pedra reais projetados em metros
- tools: emenda textura gerada no tom do mapa

## [2.1.0-alpha.60] — 2026-10-08

### Mudado
- feat(chat): aviso de retenção na tela de denúncia (#789)
- Mark the report retention notice as done
- Show retention notice on the chat report screen

## [2.1.0-alpha.59] — 2026-10-08

### Mudado
- feat(mp): JOGAR COM AMIGOS cria sala de convite num clique (#788)
- chore(docs): regenerate derived line-count blocks
- feat(mp): add one-click JOGAR COM AMIGOS room
- feat(mp): share the room link on WhatsApp from the modal
- feat(mp): record whether a node gates invite-only rooms
- feat(mp): join invite-only rooms by code, no password

## [2.1.0-alpha.58] — 2026-10-08

### Mudado
- feat(mobile): prepare installable PWA beta (#786)
- docs: align mobile PWA branch with current main
- feat: localize mobile PWA install guidance
- feat: prepare mobile PWA install beta
- feat(mobile): present touch controls as web beta
- feat(pwa): add mobile install manifest

## [2.1.0-alpha.57] — 2026-10-08

### Mudado
- fix(piscina): cartaz da coleção longe dos batentes (#793)
- fix(piscina): cartaz da coleção longe dos batentes
- feat(grafite): margem opcional de parede inteira por banda

## [2.1.0-alpha.56] — 2026-10-07

### Mudado
- perf(mp): skip graffiti pass on dedicated server (#787)
- chore(docs): regenerate derived line-count blocks
- chore(grafite): re-sign layout fingerprint for pass
- perf(mp): skip graffiti pass on dedicated server

## [2.1.0-alpha.55] — 2026-10-07

### Mudado
- fix(deps): update sharp and lockfile peers (#784)

## [2.1.0-alpha.54] — 2026-10-07

### Mudado
- fix(docs): corrigir dependencias vulneraveis (#781)
- docs(changelog): rodada do cronista — 12 commits (#782)

## [2.1.0-alpha.53] — 2026-10-06

### Mudado
- docs(ui): roadmap visual e bot de regressão (#756)
- chore(docs): regenera bloco derivado (autofix)
- docs(ui): fechar continuidade apos CI hospedada
- docs(ui): registrar primeiro run hospedado
- docs(ui): registrar runtime do portao local
- docs(ui): atualizar blocos gerados para capturador
- docs(ui): registrar checkpoint e proxima validacao
- docs(ui): auditar interface e adicionar portao de regressao

## [2.1.0-alpha.52] — 2026-10-06

### Mudado
- fix(deps): corrigir CVE alta em source-map-js (#780)
- fix(deps): preservar opcionais do lockfile
- fix(deps): corrigir CVE de source-map-js

## [2.1.0-alpha.51] — 2026-10-06

### Mudado
- docs(changelog): rodada do cronista (2026-10-05) (#779)
- docs(veto): exceção de sátira política para pessoa real (#769)
- feat(ranking): Esquerda e Direita no lugar de Petista e Bolsonarista (#768)
- docs(changelog): rodada do cronista — 24 commits
- Abre a exceção de sátira política no veto de pessoa real
- Renomeia os lados do ranking para Esquerda e Direita

## [2.1.0-alpha.50] — 2026-10-04

### Mudado
- fix(release): bot não cancela dispatch em andamento (#765)
- fix(release): keep bot push from canceling dispatch

## [2.1.0-alpha.49] — 2026-10-04

### Mudado
- fix(gate): exigir relatório fresco da auditoria de mapas (#766)
- fix(gate): allow full map audit to finish on CI runners
- docs: record alpha.48 map audit rebase
- docs: record fresh CI failure and promotion gates
- docs: checkpoint map audit PR and validation
- fix(gate): require fresh map audit report

## [2.1.0-alpha.48] — 2026-10-04

### Mudado
- fix(corrego): restaurar rotas CTF nas pontes estreitas (#764)
- docs(corrego): record alpha.47 rebase and CI gate
- test(chat): make spectator smoke independent of round transition
- test(corrego): report CTF route summary only on pass
- fix(corrego): restore separate CTF routes on narrow bridges

## [2.1.0-alpha.47] — 2026-10-04

### Mudado
- Dispatch backend node sync after client release (#752)

## [2.1.0-alpha.46] — 2026-10-04

### Mudado
- fix(corrego): as 3 pontes baixas em escala — malha, colisor e navegação na mesma medida (#681)
- fix(corrego): as 3 pontes baixas em escala — malha, colisor e navegação na mesma medida (#681) (#761)
- chore: reavalia contra a main atual
- docs: regenera blocos derivados (regua eval:corrego-ponte entra no check:fast)

## [2.1.0-alpha.45] — 2026-10-04

### Mudado
- fix(679): porta a visibilidade de alvo do catálogo para o check:fast (#750)
- docs: regenera blocos derivados (novo gate eval:vm-placar no check:altera a contagem)
- fix(679): porta a visibilidade de alvo do catálogo para o check:fast

## [2.1.0-alpha.44] — 2026-10-04

### Mudado
- docs(changelog): rodada do cronista (2026-10-04) (#762)
- docs(changelog): rodada do cronista — 21 commits

## [2.1.0-alpha.43] — 2026-10-04

### Mudado
- fix(assets): contrato de ambiência do áudio é do jogo, não do pacote (#696) + régua de grafite medindo o que se vê (#741) (#747)
- fix(assets): o contrato de ambiência do áudio é do jogo, não do pacote (#696, #741)

## [2.1.0-alpha.42] — 2026-10-04

### Mudado
- feat(audio): menu instrumental com botão de música (#759)
- docs(audio): fechar preflight do pacote instrumental
- docs(audio): registrar revisão visual e condição de merge
- docs(audio): registrar pacote instrumental e limites da revisão
- fix(audio): validar pacote privado instrumental no build
- docs(audio): registrar checkpoint da intro instrumental
- feat(audio): manter instrumentais e alternar música do menu

## [2.1.0-alpha.41] — 2026-10-04

### Mudado
- docs(security): registrar fechamento dos alertas (#760)

## [2.1.0-alpha.40] — 2026-10-04

### Mudado
- fix(security): limitar profundidade do braces na documentação (#758)

## [2.1.0-alpha.39] — 2026-10-04

### Mudado
- fix(amazonia): acesso da água às escadas que nasciam dentro do igarapé (#680) (#753)
- docs: regenera blocos derivados (regua AME entra no check:fast)
- fix(amazonia): abrir acesso da água às escadas que nasciam dentro do igarapé

## [2.1.0-alpha.38] — 2026-10-04

### Mudado
- fix(security): atualizar dependências do exemplo Vite (#757)

## [2.1.0-alpha.37] — 2026-10-04

### Mudado
- fix(security): limitar token dos workflows a leitura (#754)

## [2.1.0-alpha.36] — 2026-10-04

### Mudado
- fix(security): atualizar árvore de dependências de docs (#751)

## [2.1.0-alpha.35] — 2026-10-04

### Mudado
- fix(security): atualizar http-cache-semantics para 4.3.0 (#749)

## [2.1.0-alpha.34] — 2026-10-04

### Mudado
- fix(deps): tira da lista as isenções que viraram letra morta (#746)
- fix(deps): tira da lista as isencoes que viraram letra morta

## [2.1.0-alpha.33] — 2026-10-04

### Mudado
- docs(changelog): rodada do cronista (2026-10-03) (#745)
- fix(crash): viewmodel pago ausente do deploy não é crash de código (#658 #656 #657) (#660)
- docs(changelog): rodada do cronista — 50 commits
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- fix(crash): viewmodel pago ausente do deploy não é crash de código (#658 #656 #657)

## [2.1.0-alpha.32] — 2026-10-03

### Mudado
- chore: reavalia o build contra a main com a isencao da CVE (#743)
- chore: reavalia o build contra a main com a isencao da CVE (#743)
- fix(game): recarga automática ao consumir a última bala (#678)
- fix(pkg): tira marcador de conflito do package.json (npm ci quebrava em 30s)
- chore: reavalia contra a main atual
- merge(main): base atual e blocos gerados
- docs: atualizar contagem da nova regua de recarga
- fix(game): recarregar ao consumir ultima bala

## [2.1.0-alpha.31] — 2026-10-03

### Mudado
- Telemetria marca versão@host fora dos nossos domínios; /mapa com Esri (#721)
- docs: regenera blocos derivados
- fix(pkg): union da lista do check:fast com a regua de versao com origem
- merge(main): base atual e blocos gerados
- merge(main): base atual e blocos gerados
- chore: devolve pickup_check.json (artefato do check:fast entrou por engano)
- fix(telemetria): build fora dos domínios próprios marca versão@host; mapa com Esri

## [2.1.0-alpha.30] — 2026-10-03

### Mudado
- fix(gameplay): tiro no pulo espalha, pulo agachado sem boost e reload que não reseta (#733)
- chore(docs): regenera bloco derivado (autofix)
- fix(gameplay): tiro no pulo espalha, pulo agachado sem boost e reload que não zera mais

## [2.1.0-alpha.29] — 2026-10-03

### Mudado
- fix(ui): corrigir proporção, carrossel e tipografia do hub (#713)
- merge(main): base atual e blocos gerados
- chore(docs): regenera bloco derivado (autofix)
- docs(ui): registrar PR e portão de push
- docs(ui): registrar evidência e limites do PR do hub
- fix(ui): conciliar composição do hub com a home atual
- feat(ui): refinar composição e páginas do hub
- fix(ui): preservar proporção do personagem no hub
- fix(ui): estabilizar escala do hub em telas diferentes

## [2.1.0-alpha.28] — 2026-10-03

### Mudado
- fix(mapa): Lajes volta a ter grafite — o grafitar morreu no rewrite authored (#722)
- fix(mapa): Lajes volta a ter grafite — o grafitar morreu no rewrite authored (#722) (#740)

## [2.1.0-alpha.27] — 2026-10-03

### Mudado
- feat(grafite): censo dos 11 abertos + órfã e densidade — triagem MA1 (45 órfãs, classe @0,0,0, lajes 0%) (#665)
- merge(main): base atual e blocos gerados
- fix(mapcat): régua lê os 18 mapas do registro e a cor com CSS real
- fix(mapcat): cor do rótulo AMAZONIA no cartão + régua C5
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- feat(grafite): censo dos 11 abertos + cláusulas de órfã e densidade — a triagem do MA1 (plans/26)
- docs: regen de docs/arch depois das evidências MA4 (capturar.mjs e HTML entraram depois do regen anterior)
- fix(mapcat): amazonia deixa de ser FAVELA, corrego sai do fallback ARENA — com régua eval:mapcat (MA4 do plans/26)
- docs(plan): frente MA5 — fim do low-poly herança nos mapas abertos
- docs(plan): frentes MA1-MA4 dos mapas abertos — graffiti, ferro velho, padrão tupi e classificação

## [2.1.0-alpha.26] — 2026-10-03

### Mudado
- fix(deps): isenta a cadeia do GHSA-ch52-4w7c-c8xp — sem versão corrigida (#743)
- fix(deps): isenta a cadeia do GHSA-ch52-4w7c-c8xp — sem versao corrigida

## [2.1.0-alpha.25] — 2026-10-03

### Mudado
- fix(boot): watchdog do menu para de acusar quem navega no hub (#671)
- fix(boot): watchdog do menu para de acusar quem navega no hub (#671) (#738)
- fix(astro): devolve o catch do listener do watchdog (build quebrou na.alpha.23)
- docs(boot): sem travessão no comentário do watchdog (travessao:check)

## [2.1.0-alpha.24] — 2026-10-02

### Mudado
- docs(changelog): rodada do cronista (2026-10-02) (#737)
- fix(vm): indisponibilidade de asset pago não vira crash de launch (#720/#736) (#742)
- fix(vm): indisponibilidade de asset pago não vira crash de launch (#720/#736)
- docs(changelog): rodada do cronista — 40 commits

## [2.1.0-alpha.23] — 2026-10-02

### Mudado
- Accept MP nodes by simulation fingerprint, not release version (#739)
- docs(changelog): rodada do cronista (2026-09-30) (#725)
- docs(changelog): rodada do cronista (2026-10-01) (#731)
- Regenerate derived docs blocks
- Write SIM_HASH on every release
- Accept nodes by simulation fingerprint, not release
- Add simulation fingerprint of the node's module graph
- docs(changelog): rodada do cronista — 10 commits
- docs(changelog): rodada do cronista — 21 commits

## [2.1.0-alpha.22] — 2026-10-02

### Mudado
- docs(chat): contrato v1 do chat de sala (#686)
- test(chat): régua eval:chat vermelha para o chat de sala (#686)
- feat(net): ramos e envio do chat de sala no NetClient (#686)
- feat(chat): módulo puro do chat de sala com limites, normalização e estado (#686)
- test(chat): mutantes do módulo puro (sem-nfkc, bloqueio-proprio, tabela-torta) (#686)
- feat(chat): painel do chat de sala (view, marcação, CSS e i18n) (#686)
- feat(game): guardas de entrada para o chat de sala (Y/U, trava, pausa) (#686)
- feat(main): liga o chat de sala à sessão multiplayer (#686)
- fix(chat): destruir() destrava o jogo e desliga a meta (#686)
- test(chat): smoke Playwright do painel e eval:chat no check:fast (#686)
- fix(chat): fechar o compositor devolve o foco ao jogo, mesmo vindo de uma linha (#686)
- fix(game): o clique que fecha o compositor do chat não atira (#686)
- test(chat): eval:chat-mp, o chat de sala de ponta a ponta com nó e três navegadores (#686)
- fix(chat): Y/U abrem o chat no fim de partida e o stick não anda com o compositor aberto (#686)
- fix(chat): normalizarTexto numa passagem só, igual ao nó (#686)
- fix(chat): fechar sem teclado, aviso com fundo, corte com reduzir movimento e redesenho sem ressuscitar linha (#686)
- fix(chat): carenciaEspectadorMs no contrato e em CHAT_LIMITES, e doc alinhado às correções do nó (#686)
- fix(chat): Esc fecha o compositor no toque mesmo com o keydown engolido pelo navegador (#686)
- fix(chat): ZWJ depois de seletor e tom de pele, espera do nack conferida e chat destruído na recusa de mapa parado (#686)
- fix(chat): fechar o compositor não devolve o foco ao #chat-toque (#686)
- test(chat): contraste do chat vira portão próprio UI1C (eval:ui-chat) no check:fast (#686)
- docs(chat): contrato cobre a segunda aba na arquibancada e as contagens da rota de denúncia (#686)
- feat(chat): botões Y SALA/U TIME na HUD abrem o compositor por clique ou toque (#686)
- test(chat): CC8 tranca os botões da HUD, UI1C mede o contraste e o smoke clica (#686)
- fix(chat): 'Bloquear também?' não morre com o timer do aviso (#686)
- feat(mp): chat de texto da sala com identidade do servidor e controles de abuso (#686) (#726)
- chore(docs): regenera bloco derivado (autofix)

## [2.1.0-alpha.21] — 2026-10-02

### Mudado
- feat: trocar de arma pela rodinha do mouse + 3 crashes de produção (rádio, TDZ do MP, Object.hasOwn) (#732)
- feat(jogo): trocar de arma pela rodinha do mouse, como no CS
- fix(menu): boot no fim do main.js e sem Object.hasOwn
- fix(rádio): religa o ping de rota que derrubava todo comando de rádio

## [2.1.0-alpha.20] — 2026-10-02

### Mudado
- fix(deps): devalue high do npm audit — bump no lockfile, DEP1 volta ao verde (#735)

## [2.1.0-alpha.19] — 2026-09-30

### Mudado
- fix(fx): tiro sem fumaça + smoke de granada visível (BUG-185/186) + PR #704 (#716)
- fix(vm): clarão sutil na boca real e teto de tamanho da arma (BUG-188, BUG-189)
- fix(fx): traçado visível e impacto de bala sem fumaça (BUG-187)
- chore(docs): blocos gerados com a régua eval:smoke e comentário das faíscas em 2 linhas
- fix(fx): tiro sem fumaça e granada de smoke volta a fazer smoke (BUG-185, BUG-186)
- Align revolver ADS with its sight
- Stabilize ADS review target rendering
- Fit ADS comments within project budget
- Refresh generated docs for ADS checks
- Keep scoped weapons distinct from focus ADS
- Fix ADS target tracking and weapon recoil

- [Notas completas do release](https://github.com/rubenmarcus/csbrasil/releases/tag/v2.1.0-alpha.19).
- fix(chat): ZWJ depois de seletor e tom de pele, espera do nack conferida e chat destruído na recusa de mapa parado (#686)
- feat(jogo): trocar de arma pela rodinha do mouse, como no CS
- fix(deps): devalue high do npm audit — bump no lockfile, DEP1 volta ao verde (#735)
- fix(chat): 'Bloquear também?' não morre com o timer do aviso (#686)
- test(chat): CC8 tranca os botões da HUD, UI1C mede o contraste e o smoke clica (#686)
- feat(chat): botões Y SALA/U TIME na HUD abrem o compositor por clique ou toque (#686)
- fix(menu): boot no fim do main.js e sem Object.hasOwn
- fix(rádio): religa o ping de rota que derrubava todo comando de rádio
- docs(chat): contrato cobre a segunda aba na arquibancada e as contagens da rota de denúncia (#686)
- test(chat): contraste do chat vira portão próprio UI1C (eval:ui-chat) no check:fast (#686)
- fix(chat): fechar o compositor não devolve o foco ao #chat-toque (#686)
- fix(chat): Esc fecha o compositor no toque mesmo com o keydown engolido pelo navegador (#686)
- fix(chat): carenciaEspectadorMs no contrato e em CHAT_LIMITES, e doc alinhado às correções do nó (#686)
- fix(chat): fechar sem teclado, aviso com fundo, corte com reduzir movimento e redesenho sem ressuscitar linha (#686)
- fix(chat): normalizarTexto numa passagem só, igual ao nó (#686)
- fix(chat): Y/U abrem o chat no fim de partida e o stick não anda com o compositor aberto (#686)
- test(chat): eval:chat-mp, o chat de sala de ponta a ponta com nó e três navegadores (#686)
- fix(game): o clique que fecha o compositor do chat não atira (#686)
- fix(chat): fechar o compositor devolve o foco ao jogo, mesmo vindo de uma linha (#686)
- test(chat): smoke Playwright do painel e eval:chat no check:fast (#686)
- fix(chat): destruir() destrava o jogo e desliga a meta (#686)
- feat(main): liga o chat de sala à sessão multiplayer (#686)
- feat(game): guardas de entrada para o chat de sala (Y/U, trava, pausa) (#686)
- feat(chat): painel do chat de sala (view, marcação, CSS e i18n) (#686)
- test(chat): mutantes do módulo puro (sem-nfkc, bloqueio-proprio, tabela-torta) (#686)
- feat(chat): módulo puro do chat de sala com limites, normalização e estado (#686)
- feat(net): ramos e envio do chat de sala no NetClient (#686)
- test(chat): régua eval:chat vermelha para o chat de sala (#686)
- docs(chat): contrato v1 do chat de sala (#686)
- fix(mapa): Lajes volta a ter grafite — o grafitar morreu no rewrite authored (#722)
- fix(mapcat): régua lê os 18 mapas do registro e a cor com CSS real
- fix(telemetria): build fora dos domínios próprios marca versão@host; mapa com Esri
- docs(plan): frente MA5 — fim do low-poly herança nos mapas abertos
- docs(plan): frentes MA1-MA4 dos mapas abertos — graffiti, ferro velho, padrão tupi e classificação
- fix(ui): preservar proporção do personagem no hub
- fix(pkg): tira marcador de conflito do package.json (npm ci quebrava em 30s)
- chore: reavalia contra a main atual
- chore: reavalia o build contra a main com a isencao da CVE (#743)
- chore: reavalia o build contra a main com a isencao da CVE (#743)
- fix(deps): isenta a cadeia do GHSA-ch52-4w7c-c8xp — sem versao corrigida
- docs: regenera blocos derivados
- fix(pkg): union da lista do check:fast com a regua de versao com origem
- merge(main): base atual e blocos gerados
- merge(main): base atual e blocos gerados
- merge(main): base atual e blocos gerados
- merge(main): base atual e blocos gerados
- merge(main): base atual e blocos gerados
- fix(astro): devolve o catch do listener do watchdog (build quebrou na.alpha.23)
- fix(vm): indisponibilidade de asset pago não vira crash de launch (#720/#736)
- docs(boot): sem travessão no comentário do watchdog (travessao:check)
- Regenerate derived docs blocks
- Write SIM_HASH on every release
- Accept nodes by simulation fingerprint, not release
- Add simulation fingerprint of the node's module graph
- fix(boot): watchdog do menu para de acusar quem navega no hub (#671)
- docs(changelog): rodada do cronista — 40 commits
- fix(gameplay): tiro no pulo espalha, pulo agachado sem boost e reload que não zera mais
- docs(changelog): rodada do cronista — 10 commits
- fix(mapcat): cor do rótulo AMAZONIA no cartão + régua C5
- chore: devolve pickup_check.json (artefato do check:fast entrou por engano)
- docs(ui): registrar PR e portão de push
- docs(ui): registrar evidência e limites do PR do hub
- fix(ui): conciliar composição do hub com a home atual
- feat(ui): refinar composição e páginas do hub
- fix(ui): estabilizar escala do hub em telas diferentes
- docs: atualizar contagem da nova regua de recarga
- fix(game): recarregar ao consumir ultima bala
- feat(grafite): censo dos 11 abertos + cláusulas de órfã e densidade — a triagem do MA1 (plans/26)
- docs: regen de docs/arch depois das evidências MA4 (capturar.mjs e HTML entraram depois do regen anterior)
- fix(mapcat): amazonia deixa de ser FAVELA, corrego sai do fallback ARENA — com régua eval:mapcat (MA4 do plans/26)
- fix(amazonia): abrir acesso da água às escadas que nasciam dentro do igarapé
- fix(crash): viewmodel pago ausente do deploy não é crash de código (#658 #656 #657)
- docs(security): registrar fechamento dos alertas (#760)
- fix(security): limitar profundidade do braces na documentação (#758)
- fix(security): atualizar dependências do exemplo Vite (#757)
- docs: regenera blocos derivados (regua AME entra no check:fast)
- fix(security): limitar token dos workflows a leitura (#754)
- fix(security): atualizar árvore de dependências de docs (#751)
- fix(security): atualizar http-cache-semantics para 4.3.0 (#749)
- fix(deps): tira da lista as isencoes que viraram letra morta
- docs(changelog): rodada do cronista — 50 commits
- fix(gate): allow full map audit to finish on CI runners
- docs: record alpha.48 map audit rebase
- docs: record fresh CI failure and promotion gates
- docs: checkpoint map audit PR and validation
- fix(gate): require fresh map audit report
- fix(corrego): restore separate CTF routes on narrow bridges
- fix(assets): o contrato de ambiência do áudio é do jogo, não do pacote (#696, #741)
- fix(corrego): as 3 pontes baixas em escala — malha, colisor e navegação na mesma medida (#681)
- fix(release): keep bot push from canceling dispatch
- docs(corrego): record alpha.47 rebase and CI gate
- test(chat): make spectator smoke independent of round transition
- test(corrego): report CTF route summary only on pass
- Dispatch backend node sync after client release (#752)
- docs: regenera blocos derivados (regua eval:corrego-ponte entra no check:fast)
- docs(audio): fechar preflight do pacote instrumental
- docs(audio): registrar revisão visual e condição de merge
- docs(audio): registrar pacote instrumental e limites da revisão
- fix(audio): validar pacote privado instrumental no build
- docs(audio): registrar checkpoint da intro instrumental
- feat(audio): manter instrumentais e alternar música do menu
- docs: regenera blocos derivados (novo gate eval:vm-placar no check:altera a contagem)
- fix(679): porta a visibilidade de alvo do catálogo para o check:fast
- fix(deps): corrigir CVE de source-map-js
- docs(ui): fechar continuidade apos CI hospedada
- docs(ui): registrar primeiro run hospedado
- docs(ui): registrar runtime do portao local
- docs(ui): atualizar blocos gerados para capturador
- docs(ui): registrar checkpoint e proxima validacao
- docs(ui): auditar interface e adicionar portao de regressao
- fix(deps): preservar opcionais do lockfile
- docs(changelog): rodada do cronista — 24 commits
- Abre a exceção de sátira política no veto de pessoa real
- Renomeia os lados do ranking para Esquerda e Direita
- chore(docs): regenerate derived line-count blocks
- chore(grafite): re-sign layout fingerprint for pass
- perf(mp): skip graffiti pass on dedicated server
- fix(deps): update sharp and lockfile peers (#784)
- docs(changelog): rodada do cronista — 12 commits (#782)
- fix(docs): corrigir dependencias vulneraveis (#781)
- test(piscina): mede geometria construída
- test(piscina): trava separação dos acabamentos
- fix(piscina): elimina cintilação das faixas azuis
- fix(piscina): cartaz da coleção longe dos batentes
- Seleciona vermelho, claro e mapa no retoque de textura
- feat(sertao): reboco e pedra reais projetados em metros
- feat(piscina): usa a água viva no lugar da lâmina fosca
- feat(piscina): mobiliário Mint sobre os colisores de sempre
- tools: emenda textura gerada no tom do mapa
- fix: satisfy map review and generated documentation gates
- fix: orient Escadao team E spawns toward center exit
- assets(piscina): mobiliário Mint dos contratos do plano 25
- Troca os nomes reais de Julia e Marina por apelidos
- Registra a skill da fábrica de personagens e skins
- Adiciona as thumbnails de seleção que faltavam
- Regera a mídia dos dez políticos dos modelos novos
- Troca Xandão, Professor e Juiz pela segunda geração
- Troca sete políticos pelos modelos da fábrica
- Troca o modelo da Dama pelo gerado do concept novo
- Pinta o contorno dos políticos com a cor do lado
- chore(personagens): atualiza mídia da Marina
- fix(personagens): troca Marina para vestido midi
- chore(personagens): atualiza mídia da Julia
- fix(personagens): remodela as pernas da Julia
- fix(personagens): refina silhueta da Julia
- fix(eval): estabiliza semente da simulacao
- fix(personagens): retarget clipes da Julia e Marina
- feat(personagens): publicar midia de Julia e Marina
- fix(personagens): restringe Xandao ao Time E
- feat(personagens): adiciona Julia e Marina ao elenco político
- Prepare reviewed Mint prompts for PR773 characters
- Renderiza avatares politicos a partir dos GLB do jogo
- Remove Agitador do elenco e dos assets
- feat(mp): show server-assigned character identity
- Dá fuzil à Dama e ao Senador
- Adiciona artes e vídeos de seleção e resultado dos 9 políticos
- Adiciona os avatares dos 9 personagens políticos
- Põe os 9 políticos no elenco com lados travados
- Adiciona os modelos e clipes dos 9 personagens políticos
- Escala o elenco de cada lado pelo pool único
- fix(eval): congela dívida por personagem
- docs(pr773): registrar candidato final com multiplayer
- docs(mp): registrar candidatos pareados finais
- fix(mp): remover facções ignoradas da sala por convite
- docs(pr773): fecha candidato integrado
- docs(ci): registra prova de desempenho do portão
- perf(ci): evita varrer assets no gerador de docs
- docs(piscina): fecha validação da pilha visual
- docs(pr773): registra smoke e gates alpha.61
- docs(piscina): registra integração visual
- Corrige import dos metadados do site
- test(chat): preservar cliques reais no smoke
- test(chat): observar avisos transitorios sem corrida
- Mark the report retention notice as done
- Show retention notice on the chat report screen
- Regenera as contagens geradas de docs
- Registra a rodada da fábrica no ledger do PR #773
- feat(grafite): margem opcional de parede inteira por banda
- Adiciona desvirador de triângulos invertidos
- Regenera as contagens geradas de docs
- Retargeta a clavícula em delta, não em absoluto
- Adiciona OMB1: clavícula do idle perto do repouso
- Assenta a morte só onde o corpo atravessa o chão
- Adiciona retoque de textura por faixa do corpo
- Trava o rosto do retrato pelo concept da ficha
- Adiciona os concepts 2D dos outros nove políticos
- Adiciona as fichas de concept dos dez políticos
- Adiciona gerador de concept de personagem por ficha
- Regenera as contagens geradas de docs e ARCH
- Adiciona o concept 2D da Dama para o modelo 3D
- feat(mp): add one-click JOGAR COM AMIGOS room
- feat(mp): share the room link on WhatsApp from the modal
- feat(mp): record whether a node gates invite-only rooms
- feat(mp): join invite-only rooms by code, no password
- Corrige o enquadramento das artes de resultado
- docs: align mobile PWA branch with current main
- feat: localize mobile PWA install guidance
- feat: prepare mobile PWA install beta
- feat(mobile): present touch controls as web beta
- feat(pwa): add mobile install manifest
- fix(chat): keep status notices visible longer
- fix(chat): keep status notices visible longer
- fix(deps): update sharp lock for CI
- fix(deps): update sharp lock for CI
- fix(deps): update sharp lock for CI
- fix(deps): preserve Linux optional npm peers
- fix(deps): preserve Linux optional npm peers
- fix(deps): preserve Linux optional npm peers
- docs: regenerate after main sync
- fix(deps): atualiza sharp para versao corrigida
- docs(mp): registra reparo do gate de dependencias
- fix(deps): atualiza sharp para versao corrigida
- docs(mp): registra correcao de dependencias
- fix(deps): atualiza sharp para versao corrigida
- chore(pr773): atualiza recibo de midia
- chore(pr773): atualiza snapshot de escala
- docs(pr773): atualiza recibos de Julia e Marina
- docs(pr773): registra checkpoint da Julia
- fix(deps): preserva entradas opcionais do lockfile
- fix(deps): atualiza sharp para versao corrigida
- docs(pr773): registra merge da main e gates verdes
- docs(pr773): registra retarget das novas politicas
- docs: atualizar checkpoint da fila de prs
- docs(prs): atualizar merge da fila
- docs(prs): registrar estado da fila de merge
- docs(pr773): atualizar próximo passo e checkpoint
- test(personagens): atualizar sonda com Julia e Marina
- docs: regenerar índices do elenco com main
- docs: regenerar autoria da branch MP
- docs(mp): atualizar handoff do painel NET
- fix(mp): remove o overlay de diagnóstico
- docs(pr773): registra roster politico 5-5
- docs(pr773): anota checkpoint de Julia e Marina
- Record Mint MCP enablement for PR 773 continuation
- Record Mint Dama rig review and credit observations
- Record Mint Dama previews and guarded 3D candidate
- Save review-mode Mint prompt for PR773 Dama
- Record PR773 full body style baseline and Mint regeneration brief
- Document PR773 local hair rejection and 3D gate
- Prepara brief verificavel para refazer modelos politicos
- Baixa a camera orbitada e atualiza capturas da Dama
- Registra estado e evidencia visual do PR 773
- Permite orbitar a camera sem desviar a mira em terceira pessoa
- fix(mp): manter painel de rede fora dos controles moveis
- fix(mp): reopen reachable exit from isolated bot route
- docs(mp): record stacked integration PR
- docs(mp): record combined browser gauntlet
- docs(mp): record identity PR checkpoint
- fix(mp): adapt remote interpolation to repeated snapshot jitter
- docs(mp): record browser FPS gauntlet and rejected optimizations
- docs(mp): clarify legacy embedded client SHA in baseline
- fix(mp): aggregate reconciliation quality from correction events
- docs(mp): record seven-day quality baseline and cohort limits
- Assenta os políticos no chão com offset de pé por clipe
- Regenera os blocos de docs e o índice do game.js
- docs(mp): sync architecture index after ticket fix
- fix(mp): keep tickets for official node selection
- Regenera os blocos de docs e o índice do game.js
- Leva a escolha de personagem para o multiplayer
- fix(mp): measure snapshot gap p95 per active window
- Traduz os blurbs e a categoria dos políticos para inglês
- fix(mp): honor explicit node without public ticket
- Pede e recebe troca de personagem no protocolo multiplayer
- Adiciona Game._trocarPersonagem para a escolha no meio da partida
- Atualiza a régua dos Míticos para o roster por lado
- fix(site): reflect Esquerda and Direita in public metadata
- fix(mp): match room creator with fixed sides contract
- fix(ui): align Direita selector card with blue palette
- Regenera os blocos de docs e o índice do game.js
- docs(mp): record alpha.48 browser and paired image
- chore(mp): pair gauntlet with alpha.48 and Córrego routes
- docs(mp): record paired browser gate and hotfix release
- docs(mp): record alpha.47 base and hotfix gate
- test(chat): stabilize spectator smoke across round transition
- docs(mp): track Córrego CTF regression and isolated hotfix
- docs(mp): record alpha.46 browser gate and parity incident
- chore(mp): pair candidate with alpha.46 simulation
- docs(mp): record three-client candidate gate
- test(mp): capture candidate gameplay at 3:2
- test(mp): restore browser shot gate for hub navigation
- docs(mp): record alpha.45 deploy gate
- docs(mp): refresh alpha.45 generated blocks
- docs(mp): record restored parity and green smoke
- docs(mp): record alpha.43 gates and parity recovery
- chore(mp): refresh paired hash on alpha.43
- fix(chat): hold mobile input through dismiss gesture
- docs(mp): registrar gauntlet de telemetria no navegador
- docs(mp): checkpoint RTT sampling and alpha.41 pair
- fix(mp): aggregate websocket RTT across active windows
- docs(mp): checkpoint RTT gauntlet evidence
- chore(mp): retain sim hash on alpha.40
- fix(mp): dispatch release to node sync
- chore(mp): rebase Escadao gauntlet onto alpha.39
- chore(mp): preserve sim hash on alpha.37 and checkpoint gauntlet
- docs: record alpha.36 parity and review gates
- docs: record alpha.35 rebase and validation
- Tira a etapa de escolher o adversário do fluxo legado
- Pinta a coluna da Direita de azul no placar
- Troca o filtro de facção do hub por abas de lado
- Embaralha o pool do elenco antes de sortear o time
- Veste cada personagem com a cor do lado
- Usa o lado escolhido no single-player
- Troca o brasão da Direita pela estrela azul e amarela
- Renomeia os lados para Esquerda e Direita
- Pinta o lado B de azul (Direita)
## [2.1.0-alpha.18] — 2026-09-30

### Mudado
- docs(changelog): rodada do cronista (2026-09-29) (#719)
- docs(changelog): rodada do cronista — 21 commits

## [2.1.0-alpha.17] — 2026-09-29

### Mudado
- fix(mp): exclude inactive sessions from quality telemetry (#714)
- docs(mp): record quality fix PRs and rollout gates
- fix(mp): exclude inactive sessions from quality telemetry

- [Notas completas do release](https://github.com/rubenmarcus/csbrasil/releases/tag/v2.1.0-alpha.17).
## [2.1.0-alpha.16] — 2026-09-29

### Mudado
- Corte do knip e ADRs (parte 2 da limpeza) (#701)
- Reescreve o package-lock com npm 10 (node 22 do CI)
- Remove artefatos de sessão, sondas aposentadas e infra local
- Adiciona ADRs das decisões de arquitetura
- Remove mortos apontados pelo knip e adiciona o knip.json

## [2.1.0-alpha.15] — 2026-09-29

### Mudado
- style(home): equilibrar tipografia e ritmo do hub (#689)
- fix(hub): show every tab on narrow phones
- fix: keep play tab visible in mobile hub
- style(home): equilibrar tipografia e ritmo do hub

## [2.1.0-alpha.14] — 2026-09-29

### Mudado
- fix(map): acesso aos pontões da Amazônia na alpha.8 (#703)
- test(amazonia): verify water-to-high-deck access
- docs: atualizar contagens geradas da Amazonia na alpha.8
- fix(map): abrir acesso da agua aos pontoes na alpha.8

## [2.1.0-alpha.13] — 2026-09-28

### Mudado
- fix(profile): salvar e remover redes sociais com confirmação (#710)
- fix(profile): confirm socials and show zero-score profiles
- fix(profile): salvar nick e redes antes de avancar

## [2.1.0-alpha.12] — 2026-09-28

### Mudado
- fix(profile): manter upload de foto com redes sociais (#690)
- test(entrada): medir splash invisivel e foco do hub
- fix(profile): manter upload de foto com redes sociais

## [2.1.0-alpha.11] — 2026-09-28

### Mudado
- test(bots): medir loops na Praça sobre alpha.8 (#702)
- docs: refresh generated bot diagnostic counts on alpha.8
- test(bots): add target context to moving loop diagnostics
- test(bots): detect moving loops in simulated trajectories

## [2.1.0-alpha.10] — 2026-09-28

### Mudado
- docs(changelog): rodada do cronista (2026-09-28) (#705)
- docs(changelog): rodada do cronista — 1 commits

## [2.1.0-alpha.9] — 2026-09-28

### Mudado
- feat(home): clarify controls and bound hub layout (#709)
- feat(home): clarify controls and bound hub layout

## [2.1.0-alpha.8] — 2026-09-28

### Mudado
- Move docs internas para o repo privado progress (#698)
- Limpa docs internas e cliente Godot da árvore pública

- [Notas completas do release](https://github.com/rubenmarcus/csbrasil/releases/tag/v2.1.0-alpha.8).
## [2.1.0-alpha.7] — 2026-09-28

### Mudado
- fix(vm): liberar a mira ADS no catálogo padrão (#693)
- docs(vm): sincronizar blocos gerados da fábrica
- test(vm): estabilizar capturas ADS dos Funkeiros
- test(vm): medir catálogo da fábrica em 3:2 e 16:9
- fix(vm): abrir ADS no catálogo da fábrica
- fix(vm): abrir janela central de mira na fábrica

- [Notas completas do release](https://github.com/rubenmarcus/csbrasil/releases/tag/v2.1.0-alpha.7).
## [2.1.0-alpha.6] — 2026-09-28

### Mudado
- docs(geo): estado real de 28/09 e ordem revisada do runbook geo (#691)
- docs(geo): estado real de 28/09 e ordem revisada — redeploy do client virou obrigatório

## [2.1.0-alpha.5] — 2026-09-28

### Mudado
- feat: lançar hub e armas com ADS legível, MGX5 e SVD restaurada (#670)
- fix: cobrir navegação da nova home nos portões
- fix: alinhar ADS das armas e atualizar réguas visuais
- fix(viewmodel): restore SVD silhouette and AWP reload
- fix(viewmodel): clear ADS sight picture on all weapons
- docs: refresh generated ADS gate counts
- wip(viewmodel): widen ADS view across camera modes
- fix(viewmodel): make MGX5 scope functional
- feat(ui): make hub default and finish multiplayer flow
- docs(re-ui): registrar merge da câmera e tutorial MP
- docs(game): ensinar multiplayer e corrigir texto obsoleto
- docs(re-ui): registrar lane de lançamento e sincronizar docs gerados
- docs(ui): registrar checkpoint e pendências do hub
- feat(ui): reorganizar hub e dar URLs compartilháveis às seções
- feat(ui): montar prévia do hub da home com abas e personagem
- fix(ui): preencher wallpapers da home em qualquer proporção

## [2.1.0-alpha.4] — 2026-09-27

### Mudado
- feat(ranking): reativar ranking único por pontos sem alterar a home (#663)
- docs(ranking): record guarded API merge
- fix(ranking): render badge in protected Vercel deployment
- chore(docs): regenera bloco derivado (autofix)
- docs(ranking): checkpoint alpha.2 gates and production env
- docs(ranking): resume after weapons release base
- docs(ranking): wait for weapons merge before release
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(ranking): checkpoint API nodes and Vercel dependency
- docs(ranking): sync generated symbol index
- docs(ranking): checkpoint database and image builds
- feat(ranking): prepare isolated points release without hub UI

## [2.1.0-alpha.3] — 2026-09-27

### Mudado
- feat(camera): terceira pessoa visível no HUD e configurações (#668)
- chore(docs): regenera bloco derivado (autofix)
- docs(camera): regenera métricas e arquitetura
- feat(camera): expõe três modos e restaura mãos da fábrica

## [2.1.0-alpha.2] — 2026-09-27

### Mudado
- viewmodel: mãos novas da fábrica por padrão nas 26 armas (#669)
- viewmodel: publicar manifesto do Blob privado
- docs: registrar check vm completo verde
- docs: registrar build privado e portão de hashes
- viewmodel: permitir build com runtime privado conferido
- viewmodel: registrar aceite visual exato para lançamento
- docs: distinguir alertas visuais de armas reprovadas
- viewmodel: validar manifesto Blob no CI sem binários privados
- test(viewmodel): verifica rotas efetivas no Astro
- test(viewmodel): remede placar 16x9 sem novas dividas
- test(viewmodel): remede placar 3x2 do lancamento
- test(viewmodel): cobre lançamento padrão das famílias
- docs(viewmodel): registra lançamento padrão e entrega privada
- feat(viewmodel): ativa mãos novas por padrão sem flags

## [2.1.0-alpha.1] — 2026-09-27

### Mudado
- viewmodel: fábrica de armas integrada (26 armas + mãos por time), atrás do VM_LAUNCH — v2.1.0 (#667)
- docs(vm): registra PR substituto com DCO regularizado
- chore(docs): regenera bloco derivado (autofix)
- viewmodel: integra árvore da fábrica com autoria regularizada

## [2.1.0-alpha.0] — 2026-09-26

### Adicionado
- Fábrica de armas do viewmodel: as 26 armas em primeira pessoa (24 produtos da fábrica a partir do pack KINEMATION, variantes e plano B; AK golden aprovada com ADS alinhado), mãos por time nos três rigs de braço e as réguas da fábrica. Tudo atrás da chave `VM_LAUNCH` (desligada): sem `?vmauthored=1` a produção segue no viewmodel legado. Bump de minor pedido pelo dono para marcar a linha 2.1.

## [2.0.0-alpha.300] — 2026-09-26

### Mudado
- fix(mp): cliente recusa mapa parado servido por nó desatualizado (#662)
- fix(mp): cliente recusa mapa parado servido por no desatualizado

## [2.0.0-alpha.299] — 2026-09-26

### Mudado
- feat(mapas): estaciona 7 mapas para retrabalho e abre a oficina (?oficina=1) (#659)
- fix(arnes): serve.mjs morria no primeiro request e levava o portao junto
- chore(docs): regenera derivados apos o merge do autofix
- chore(docs): regenera blocos derivados depois da remocao do wall-27
- chore(arte): apaga de vez o wallpaper da Cuca — a personagem nao existe no elenco
- chore(docs): regenera bloco derivado (autofix)
- feat(mapas): estaciona 7 mapas para retrabalho e abre a oficina (?oficina=1)

## [2.0.0-alpha.298] — 2026-09-25

### Mudado
- feat(obras): cria corredores, cobertura e rotas multinível (#579)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(maps): record inherited prefeitura gate debt
- docs(maps): record prefeitura alpha262 evidence
- fix(maps): close prefeitura collision and budget gaps
- docs(obras): revalida candidata na alpha.252
- fix(obras): libera spawns e rotas CTF
- docs(obras): registra draft PR da lane
- docs(obras): fecha recibo técnico da candidata
- chore(docs): regenera blocos após gates de obras
- chore(obras): registra gates nos documentos gerados
- test(obras): fixa régua causal e recibo WebGL
- feat(obras): fecha miolo e cria rotas multinível

## [2.0.0-alpha.297] — 2026-09-25

### Mudado
- viewmodel: entrega privada em produção (Blob) — recriado do #623 com sign-off (#655)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- viewmodel: entrega privada em produção (Blob) — recriado do #623 com sign-off

## [2.0.0-alpha.296] — 2026-09-25

### Mudado
- fix(git): mailmap devolve a autoria dos 39 commits que saíram como 't@t' (#654)
- chore(docs): regenera bloco derivado (autofix)
- fix(git): mailmap devolve a autoria dos 39 commits que sairam como 't@t'

## [2.0.0-alpha.295] — 2026-09-25

### Mudado
- feat(combat): sequência autoritativa de abates (#581)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(combat): record PR and validation handoff
- docs: refresh generated project ledgers
- feat(combat): add authoritative kill streak HUD

## [2.0.0-alpha.294] — 2026-09-25

### Mudado
- fix(maps): recupera raiz #540 sobre main e corrige VM14 (#554)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)

## [2.0.0-alpha.293] — 2026-09-25

### Mudado
- fix(ci): chave de concorrência por commit na main (a main não tinha rodada de invariantes garantida) (#651)
- fix(ci): chave de concorrencia por commit na main, nao por branch

## [2.0.0-alpha.292] — 2026-09-25

### Mudado
- feat(maps): restaura escala do Posto e Atacadão (#562)
- feat(maps): integra UV e vãos da Penitenciária sobre #554 (#555)
- feat(maps): restaura Madureira no degrau 542 (#560)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(carandiru): remove as reguas C1-C4 da lane superada
- chore(docs): regenera bloco derivado apos integrar a raiz
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado apos o merge da alpha.267
- chore(docs): regenera bloco derivado (autofix)
- docs: refresh generated repository inventory
- docs(carandiru): record overnight browser evidence
- test(carandiru): harden wall and pavilion acceptance
- fix(ci): refresh Carandiru dependency lock
- fix(carandiru): tornar guaritas e pavilhao jogaveis
- docs: refresh Carandiru stair authorship
- fix(carandiru): make all stairs traversable

## [2.0.0-alpha.291] — 2026-09-25

### Mudado
- fix(upa): devolve a segunda rota do setor de emergência (CTF2 fora do fio da navalha) (#650)
- fix(upa): devolve a segunda rota do setor de emergencia

## [2.0.0-alpha.290] — 2026-09-25

### Mudado
- test(escadao): revalidar casas e conflitos na main (#567)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(escadao): atualizar hashes finais de evidencia
- style(escadao): encurtar comentarios do ajuste
- docs(escadao): fechar evidencias alpha 262
- fix(escadao): destravar spawns e objetivo CTF
- docs(escadao): registrar base main do PR
- chore(escadao): reexecutar CI contra main
- test(escadao): validar equipes em dois formatos
- fix(ci): refresh Escadao dependency lock
- docs(escadao): registrar reteste jogavel do r7
- fix(deps): normalizar lock para npm 10
- chore(deps): corrigir auditoria do build
- fix(escadao): torna casas do mirante acessiveis
- docs(escadao): registrar correção do gate de spawn
- fix(escadao): liberar folga dos spawns inferiores
- docs(escadao): registrar pr r6
- docs(escadao): registrar evidencias r6
- fix(escadao): abrir casas e contrajogo do mirante

## [2.0.0-alpha.289] — 2026-09-25

### Mudado
- feat(atacadao): cria corredores e rotas de atacarejo (#582)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(atacadao): refresh final evidence hashes
- chore(atacadao): satisfy comment density gate
- docs(atacadao): record alpha.262 replay and review debt
- perf(atacadao): batch rack geometry and index LOS
- docs(atacadao): revalida candidata na alpha.252
- docs(atacadao): isola vermelho global do CI
- docs(atacadao): registra PR draft
- docs(atacadao): registra limites dos gates
- docs: sincroniza contagens da revisão
- fix(atacadao): ajusta comentário de instancing
- docs: atualiza blocos gerados do Atacadão
- test(atacadao): registra WebGL e continuidade
- test(atacadao): mede estrutura e rotas
- feat(atacadao): cria rotas de atacarejo
- feat(atacadao): restaura kit licenciado

## [2.0.0-alpha.288] — 2026-09-25

### Mudado
- fix(audio): restaura vozes v7 de Funkeiros e Urbanas (#576)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado após restaurar a união
- fix(merge): restaura a união perdida na rodada anterior
- chore(docs): regenera bloco derivado
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- merge(main): realinha com v2.0.0-alpha.279
- chore(docs): regenera bloco derivado (autofix)
- fix(audio): restaura pools v7 de Funkeiros e Urbanas

## [2.0.0-alpha.287] — 2026-09-25

### Mudado
- fix(corrego): torna rota baixa e camada vertical jogáveis (#599)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(corrego): record alpha262 validation
- fix(corrego): reduce diffuse vegetation scene cost
- docs(corrego): registra draft PR 599
- docs(corrego): registra carga, WebGL e continuidade
- test(corrego): mede travessia, janelas e decisões táticas
- fix(corrego): torna rotas baixa e vertical jogáveis

## [2.0.0-alpha.286] — 2026-09-25

### Mudado
- feat(ferro velho): passarela e rotas táticas (#600)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(ferro-velho): link review draft
- feat(ferro-velho): add elevated scrap routes

## [2.0.0-alpha.285] — 2026-09-25

### Mudado
- feat(parque): reautora Parque Madureira com rotas e ambiência (#597)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(parque): registra UIR15 herdada
- docs(parque): registra alpha.262 e bloqueios reais
- test(parque): cobre matriz real 5x5 e 8x8
- docs(parque): fecha evidencias e dividas herdadas
- fix(parque): respeita contratos globais do catalogo
- feat(parque): reautora Madureira com rotas e ambiencia

## [2.0.0-alpha.284] — 2026-09-25

### Mudado
- feat(quebrada): reconstruir rotas e cobertura do Campinho (#602)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(quebrada): record alpha262 playtest evidence
- test(quebrada): expand Campinho browser matrix
- fix(quebrada): reassar grafites do Campinho
- docs(quebrada): vincular draft substituto
- docs(quebrada): registrar portao herdado
- docs(quebrada): atualizar blocos gerados
- feat(quebrada): reconstruir rotas e cobertura do Campinho

## [2.0.0-alpha.283] — 2026-09-25

### Mudado
- feat(mobile): controles de toque + UI responsiva pro app Web (#496)
- feat(mobile): controles de toque + UI responsiva (recriado do #496) (#647)
- chore(docs): regenera bloco derivado (autofix)
- fix(eval): arnes local resolve builtin do Node no frontmatter
- chore(docs): regenera bloco derivado (autofix)

## [2.0.0-alpha.282] — 2026-09-24

### Mudado
- feat(audio): kill-shouts do time Mítico via ElevenLabs (#486)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- feat(audio): fechamento do elenco Mítico e upgrade dos funkeiros
- feat(audio): elenco misto Fish+ElevenLabs e pilotos de upgrade dos times
- feat(audio): sotaque de Pernambuco empurrado no design de Lampião e Maria Bonita
- feat(audio): rodada final dos míticos — redesigns, expressões do cangaço e SFX do lobo
- feat(audio): dossiê de sotaques e Voice Design dos míticos reprovados
- feat(audio): kill-shouts do time Mítico via ElevenLabs

## [2.0.0-alpha.281] — 2026-09-24

### Mudado
- fix(eval): arnês local resolve qualquer define:vars do index.astro (#648)
- fix(eval): arnês local resolve qualquer define:vars do index.astro

## [2.0.0-alpha.280] — 2026-09-24

### Mudado
- feat(upa): cria setores clínicos e amplia rotas (#605)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(upa): registrar segunda critica independente
- docs(upa): fechar replay dos gates
- docs(upa): registrar revalidacao alpha.262
- chore(upa): resumir justificativa das margens
- fix(upa): afastar rotas de obstaculos clinicos
- docs(upa): registra gate herdado de deploy
- docs(upa): atualiza evidencias do candidato
- feat(upa): cria setores clinicos e amplia rotas

## [2.0.0-alpha.279] — 2026-09-24

### Mudado
- feat(config): CLARÃO DOS TIROS nas configurações - normal/reduzido/mínimo (BUG-174) (#614)
- feat(mp): seletor de JOGADORES POR TIME no criar sala - X1 sem bots (BUG-173) (#613)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- fix(fx): comentario do clarao em duas linhas para o portao eval:comentario
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- feat(config): CLARÃO DOS TIROS nas configurações - normal/reduzido/mínimo (BUG-174)
- chore(docs): regenera bloco derivado (autofix)
- feat(mp): seletor de JOGADORES POR TIME no criar sala — X1 sem bots (BUG-173)

## [2.0.0-alpha.278] — 2026-09-24

### Mudado
- fix(maps): corrige orçamento e nome do Carandiru (#615)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(carandiru): record independent review
- docs(carandiru): refresh final evidence ledger
- docs(maps): record Carandiru PR integrity repair
- chore(maps): keep Carandiru follow-up scoped
- docs(maps): record Carandiru follow-up state
- fix(maps): centralize Carandiru shadow budget

## [2.0.0-alpha.277] — 2026-09-24

### Mudado
- feat(praca): qualificar flancos, água e horizonte (#616)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(generated): refresh praca bot gate index
- docs(map): record praca causal revalidation
- fix(map): close praca cover and evidence blockers
- docs(praca): registrar draft PR
- docs(praca): registrar gate herdado
- docs: realinhar inventario da Praça R2
- docs(praca): alinhar hashes finais
- style(praca): adequar comentarios ao gate
- docs(praca): registrar candidato e evidencias
- docs: regenerar inventario da Praça R2
- test(praca): cobrir matriz WebGL e evidencias
- feat(praca): qualificar flancos e espelho d'agua
- docs(praca): registrar baseline e escopo R2

## [2.0.0-alpha.276] — 2026-09-24

### Mudado
- feat(loja-h): abre terceira rota e conecta navegação (#601)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(loja-h): regenera blocos derivados apos merge da alpha.263
- docs(loja-h): registra pendencia de indices gerados
- feat(loja-h): abre terceira rota e conecta navegacao

## [2.0.0-alpha.275] — 2026-09-24

### Mudado
- fix(telemetria): saída do MP conta uma vez, game_started no banco, build do navegador no join (backend#22) (#626)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): blocos gerados contam a régua nova (379 scripts de avaliação)
- fix(telemetria): saída do MP conta, uma vez só; início de partida no banco; build do navegador no join

## [2.0.0-alpha.274] — 2026-09-24

### Mudado
- fix(ci): grafo de módulos da árvore vira portão antes do deploy (#524)
- fix(ci): grafo de módulos da árvore vira portão antes do deploy (#524) (#642)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)

## [2.0.0-alpha.273] — 2026-09-24

### Mudado
- feat(mansao): prévia em vídeo no hover do card do Joá (#585)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs: regenera blocos derivados depois da base alpha.247
- docs(mansao): registra a prévia em vídeo, as réguas e a pendência do poster
- test(mappreview): réguas cobram mídia real e card ligado ao allow-list
- fix(mapas): card de mapa ligava a prévia por id cravado, não pelo allow-list
- feat(mansao): grava a prévia de 12 s do Joá a partir do mapa servido
- fix(mapid): relatório do Joá derrubava a régua de id na main

## [2.0.0-alpha.272] — 2026-09-24

### Mudado
- fix(bot): files:null de PR grande derrubava o classify e o automerge (#644)
- fix(bots): respeitar alcance real da faca (#580)
- docs: inventário medido dos seis mapas legados (#538)
- fix(classify): files:null derrubava o comentário do bot, e o job inteiro junto
- fix(automerge): PR grande devolve files:null e a régua morria de TypeError
- docs(bots): registrar PR e checkpoint da lane
- fix(bots): respeitar alcance real da faca
- docs: substitui o esboço dos mapas legados por inventário medido
- docs: add legacy maps status ledger
- docs: inclui lote Emerson na frente de mapas
- docs: define frente Claude para mapas legados

## [2.0.0-alpha.271] — 2026-09-24

### Mudado
- fix(autofix): package.json prendia PR em CONFLICTING para sempre (#646)
- fix(ci): dco e agente_check param de cobrar commit de merge (#645)
- fix(autofix): package.json prendia PR em CONFLICTING para sempre
- fix(hooks): pre-push para de cobrar trailer em commit de merge
- fix(ci): dco e agente_check param de cobrar commit de merge

## [2.0.0-alpha.270] — 2026-09-24

### Mudado
- test(lajes): fechar aceite de bots e WebGL (#604)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(lajes): registrar replay na alpha.262
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(lajes): registrar draft e gate final
- docs: atualizar contagem dos gates de Lajes
- test(lajes): fechar aceite de bots e browser

## [2.0.0-alpha.269] — 2026-09-24

### Mudado
- feat(mapa): revalidar Piscina da Treta na main (#612)
- test(escadao): fechar evidências R5 na main (#558)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(piscina): record inherited UI gate
- docs(piscina): refresh generated inventories
- docs(piscina): record final performance evidence
- perf(piscina): batch static geometry and restore graffiti budget
- docs(piscina): registrar gate herdado da alpha.262
- docs(piscina): regenerar blocos após isolamento
- docs(piscina): registrar sucessor do PR 566
- test(piscina): revalidar rotas e orçamento na main
- docs(piscina): registrar reteste de rotas e escala
- fix(ci): regenerate Piscina lock cleanly
- test(piscina): validate current 8x8 architecture
- feat(mapa): rebuild Piscina architectural layout
- feat(mapa): polish Piscina visual finish
- docs: record Piscina stacked PR validation
- fix(mapa): isolate Piscina graffiti layout
- docs: regenera derivados da piscina empilhada
- fix(mapa): validar travessia e captura da piscina
- fix(mapa): cobrir superficies novas da piscina
- feat(mapa): concluir rework da piscina
- test: add red Piscina rework ruler
- docs: prepare Piscina rework pilot
- docs(maps): registra crítica adversarial do degrau 548
- feat(maps): aplica UV em metros em três mapas
- fix(maps): aplica anisotropia nas fábricas locais
- docs(maps): fecha recibo runtime do degrau 545
- feat(maps): restaura escala do Posto e Atacadão
- feat(maps): restaura Madureira no degrau 542
- docs: refresh Carandiru C4 authorship
- test(carandiru): record C4 route evidence
- test(carandiru): gate C4 route evidence
- docs: refresh Carandiru authorship
- feat(carandiru): deepen C3 institutional identity
- assets(carandiru): add traced Mint patrol wagon
- test(carandiru): gate C3 Mint identity
- test(escadao): fechar evidências R5
- docs: refresh generated authorship
- docs(carandiru): checkpoint C2 evidence
- feat(carandiru): close competitive C2 routes
- test(carandiru): prove C2 mutation operators
- docs(mapas): fecha evidência técnica do C1 Carandiru
- docs(mapas): registra checkpoint C1 do Carandiru
- feat(mapas): abre blockout jogável do Carandiru
- test(mapas): cria régua vermelha do Carandiru
- docs(mapas): fecha gates pré-push da #541
- docs(mapas): registra integração do degrau #541
- feat(maps): UV em metros e vão fundo das janelas na Penitenciária
- docs(mapas): registra integração alpha.240
- docs(mapas): prepara publicação da raiz v2
- docs(mapas): fecha próximo passo da raiz
- docs(bugs): desambigua VM14 como BUG-145
- docs(mapas): registra checkpoint da raiz #540
- chore(docs): atualiza gerados após encurtar os comentários
- style(maps): encurta comentários novos ao teto do CM1
- fix(maps): corrige contagem de draw calls do capturador e registra retomada
- docs(maps): registra parada recuperável e validação dos candidatos
- docs(maps): prepara prompts individuais do restante do catálogo
- docs(maps): prepara prompts GLM Claude Mint dos lotes prioritários
- chore(maps): substitui passe básico e prepara capturas dos candidatos
- fix(maps): integra candidatos recuperados ao catálogo
- test(maps): valida fachadas e vida da Penitenciária
- fix(maps): recupera Penitenciária e corrige fachadas e refletores
- fix(maps): recupera Parque e eleva copas fora das rotas
- test(maps): restaura contratos e contexto do Campinho
- fix(maps): recupera Campinho do Morro como mapa independente
- feat(maps): recupera acervo dos PRs de Parque e Carandiru com origem
- docs(maps): corrige Campinho independente e recupera contexto dos PRs
- docs(maps): fecha evidências e continuidade do primeiro lote
- docs(maps): atualiza contadores gerados do lote visual
- feat(maps): aplica primeiro passe de superfícies e entorno urbano
- docs(maps): inventaria catálogo e organiza passes de polish

## [2.0.0-alpha.268] — 2026-09-24

### Mudado
- feat(posto): loja jogável, bombas e três rotas por spawn (#596)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs(posto): fecha contagem e divida herdada
- docs(posto): registra candidato alpha 262
- fix(eval): renderiza variaveis Astro no servidor local
- fix(posto): libera corredores sem perder cobertura
- docs(posto): atualiza blocos gerados apos sync
- docs(posto): registra evidências e receita de produção
- perf(posto): instancia decoração repetida
- chore(posto): mantém catálogo de scripts compartilhado intacto
- feat(posto): fecha rotas carga e captura WebGL
- test(posto): régua eval:posto com 6 cláusulas e 6 mutações
- chore(posto): proveniência dos dois moldes do kit posto_obras_r3
- feat(posto): molde de bomba e de loja, cobertura metálica e pátio menos aberto

## [2.0.0-alpha.267] — 2026-09-24

### Mudado
- feat(frota): a camada que INTEGRA — fila por risco, ledger entre turnos e travas no PATH (#583)
- fix(frota): trava para o mutante órfão que um turno morto deixa na árvore
- fix(frota): a fila não via PR empilhado em PR, e mentia sobre o que está pronto
- feat(frota): o runner que fecha o laço 24/7
- feat(frota): missão derivada da classe, com a mutação que prova cada trava
- feat(frota): a trava é o PATH, não o prompt
- feat(frota): ledger que sobrevive ao turno e lock do recurso de um agente só
- feat(frota): a fila ordenada por risco de apodrecer

## [2.0.0-alpha.266] — 2026-09-24

### Mudado
- fix(régua): UIR15 media a sincronia da troca de lado, não o texto de uma linha (#620)
- fix(pre-push): o motivo do bloqueio apontava uma régua que PASSOU (#622)
- fix(classify): PR grande devolve files:null e a régua morria de TypeError (#624)
- fix(autofix): PR de fork regenerava a doc com o manifesto da BASE — DOCS1 preso em vermelho (#621)
- fix(telemetria): rotas de geo pelo proxy do site, com a geo certa e prova de origem (backend#22) (#625)
- docs(míticos): registra bloqueio da recuperação do Lobisomem (#528)
- chore(docs): regenera bloco derivado (autofix)
- fix(classify): PR grande devolve files:null e a régua morria de TypeError
- fix(api-proxy): prazo no fetch, cidade já codificada passa, ordem de publicação explícita
- chore(docs): blocos gerados contam a régua nova (379 scripts de avaliação)
- fix(pre-push): o motivo do bloqueio apontava uma régua que PASSOU
- fix(autofix): PR de fork regenerava a doc com o manifesto da BASE — DOCS1 preso em vermelho
- fix(régua): UIR15 media o texto de uma linha, não a sincronia da troca de lado
- docs(api): a geo tinha se perdido; runbook do remendo e do conserto definitivo
- fix(telemetria): rotas de geo pelo proxy do site, com a geo certa e prova de origem
- docs(miticos): documenta bloqueio da recuperacao do patch de Lobisomem

## [2.0.0-alpha.265] — 2026-09-23

### Mudado
- fix(crash): lançamento de partida que perde a corrida desiste em vez … (#627)
- chore(docs): regenera blocos derivados com o eval:launchrace do PR
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera blocos derivados sobre a alpha.264
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera blocos derivados com o package.json do PR (243 scripts)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera blocos derivados (DOCS1) para o novo script
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera blocos derivados (DOCS1/ARCH1)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera blocos derivados do eval:launchrace
- chore(docs): regenera bloco derivado (autofix)
- fix(crash): lançamento de partida que perde a corrida desiste em vez de mexer em `game` nulo (#609, #608)

## [2.0.0-alpha.264] — 2026-09-23

### Mudado
- fix(loop): #char-select ausente congelava o jogo a cada quadro (BUG-177) (#619)
- chore(docs): regenera bloco derivado (autofix)
- fix(loop): #char-select ausente congelava o jogo a cada quadro (BUG-177, #617)

## [2.0.0-alpha.263] — 2026-09-22

### Mudado
- fix(amazonia): estabiliza 8x8 e apoia palafitas (#603)
- docs(amazonia): registrar revalidacao alpha.262
- docs(amazonia): record final gate status
- chore(amazonia): satisfy comment and docs gates
- docs(amazonia): refresh generated references
- fix(amazonia): stabilize medium 8x8 and ground palafitas

## [2.0.0-alpha.262] — 2026-09-22

### Mudado
- feat(maps): reconstrói Carandiru sobre a main atual (#611)
- fix(maps): keep Carandiru bot graph connected
- docs(maps): close Carandiru validation ledger
- docs: refresh generated metrics for Carandiru
- docs(maps): refresh Carandiru alpha.261 evidence
- fix(maps): normalize Carandiru map-local identity
- docs(maps): record Carandiru reconstruction evidence
- test(maps): add Carandiru causal and WebGL gates
- feat(maps): reconstruct Carandiru map-local

## [2.0.0-alpha.261] — 2026-09-17

### Mudado
- fix(miticos): chapéu pintado no braço tirava 14 reprovados no portão de seleção (BUG-171) (#607)
- fix(boot-check): B5 injeta erro em callback de timer, não direto no evaluate (BUG-172)
- fix(miticos): chapéu pintado no braço tirava 14 reprovados no portão de seleção (BUG-171)

## [2.0.0-alpha.260] — 2026-09-17

### Mudado
- fix(crash): arnes de automacao apontado para producao nao e crash do … (#587)
- fix(crash): arnes de automacao apontado para producao nao e crash do jogo (#573, #574)

## [2.0.0-alpha.259] — 2026-09-17

### Mudado
- fix(crash): queda de rede do jogador não é defeito de código — para de abrir issue automática (#592)
- fix(crash): queda de rede do jogador não é defeito de código — para de abrir issue automática (#592) (#606)

## [2.0.0-alpha.258] — 2026-09-17

### Mudado
- docs(crash): global opaco injetado nao tem conserto por classificacao (#568)
- docs(crash): global opaco injetado nao tem conserto por classificacao… (#569)

## [2.0.0-alpha.257] — 2026-09-17

### Mudado
- Publicação 2.0.0-alpha.257

## [2.0.0-alpha.256] — 2026-09-17

### Mudado
- docs(lajes): corrige estado do BUG-141 para integrado na main (#539)
- docs(lajes): corrige estado do BUG-141 para integrado na main

## [2.0.0-alpha.255] — 2026-09-13

### Mudado
- feat(mp): o jogo passa a mandar o jogador para onde tem GENTE, não para o nó mais vazio (#598)

## [2.0.0-alpha.254] — 2026-09-13

### Mudado
- revert(nos): br2 sai da lista — o pico real do br é 12 simultâneos, não 275 (#595)

## [2.0.0-alpha.253] — 2026-09-13

### Mudado
- fix(mp): "SERVIDORES FORA DO AR" com os quatro nós de pé — o prazo contava tempo congelado (#594)

## [2.0.0-alpha.252] — 2026-09-13

### Mudado
- fix(erros): os 2 defeitos reais do painel de 13/09 — watchdog de lançamento e playerDef undefined (#593)

## [2.0.0-alpha.251] — 2026-09-13

### Mudado
- feat(nos): br2 entra na lista de servidores (#591)

## [2.0.0-alpha.250] — 2026-09-12

### Mudado
- perf: qualidade adaptativa, orçamento dos 17 mapas, tiro justo e 34% menos banda

## [2.0.0-alpha.249] — 2026-09-12

### Mudado
- fix(discord): convite do rodapé estava expirado e a porta da comunidade fechada (#590)
- fix(discord): convite do rodapé estava expirado e a porta da comunidade fechada

## [2.0.0-alpha.248] — 2026-09-12

### Mudado
- fix(multiplayer): a correção de posição não era rede — cinco defeitos, com laço fechado para medir; e escolher os mapas da sala (#588)
- feat(multiplayer): escolher a dedo os mapas da sala que você cria
- fix(multiplayer): comando com duração, ack do que foi simulado e corpo de gente sem empurrão

## [2.0.0-alpha.247] — 2026-09-10

### Mudado
- feat(mansao): reconstruir Joá sobre a main atual (#578)
- docs(mansao): registrar CI remoto após correção
- docs(mansao): registrar recaptura após correção
- docs(mansao): atualizar índices após rota leste
- chore(mansao): resumir comentário de rota
- docs(mansao): registrar correção dos gates remotos
- fix(mansao): separar rota CTF e liberar spawn
- docs(mansao): registrar reconstrução limpa e fila humana
- test(mansao): validar Chrome real em 3:2 e 16:9
- docs(mansao): regenerar contratos na base atual
- test(mansao): portar gates causais do Joá
- feat(mansao): integrar Joá ao jogo atual
- feat(mansao): portar cenário e assets do Joá

## [2.0.0-alpha.246] — 2026-09-09

### Mudado
- feat(míticos): time Mítico completo — 9 personagens jogáveis (#570)
- chore(docs): regenera bloco derivado (autofix)
- fix(deps): lockfile idêntico ao da main, sem npm install por cima
- fix(deps): regenera o lockfile inteiro para o npm ci do CI voltar a instalar
- fix(deps): npm audit fix zera as 5 vulnerabilidades que travavam o portão
- feat(miticos): Caipora entra no lugar da Cuca e o time fecha em 9
- docs(miticos): a última tentativa da Cuca — 333,4 - 187,0, e ainda não passa
- feat(miticos): Saci e Zumbi entram consertados, e os avatares viram retrato de verdade
- fix(regua): a revisão de browser cravava o elenco de M de ontem
- docs(miticos): Saci é de uma perna, e a viabilidade foi medida antes de decidir
- feat(miticos): auditoria visual do dono aprova os 7, e a mídia órfã sai do disco
- fix(miticos): tira os webm de render que a folha de contato deixou para trás
- fix(miticos): mídia do Lampião regerada do modelo novo, e o enquadramento certo
- docs(miticos): a regeração da Cuca piorou, e BUG-150 registra o número
- chore(miticos): tira scratchpad e a costura de peso que não entrou, e registra BUG-150
- feat(miticos): time Mítico vai de 1 para 7 personagens jogáveis
- feat(miticos): CHR7 pega quem flutua, aterramento vira genérico e Zumbi ganha clipe próprio
- docs(miticos): fecha BUG-147 e registra o placar real do portão
- fix(audio): Lobisomem entra no perfil físico, e comentários voltam ao orçamento
- fix(miticos): a tela de carregamento respeitava só cinco facções
- feat(regua): CHR7 — nenhuma malha atravessa o chão na pose assentada
- chore(docs): bloco derivado e evidência de layout do Lajes
- fix(menu): portão de browser volta a rodar e o badge de modo troca o painel inteiro
- fix(miticos): tira do clipe os ossos de curl e devolve o portão de seleção
- fix(miticos): devolve os retratos de resultado aprovados do Lobisomem
- fix(miticos): integrate lobisomem assets and review
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- docs: regenera índices após candidato Mítico
- feat(miticos): integra Lobisomem como candidato isolado
- feat(miticos): adiciona mídia aprovada do Lobisomem

## [2.0.0-alpha.245] — 2026-09-09

### Mudado
- fix(sertao): libera carroças e casas dos respawns (#559)
- docs(sertao): vincula draft pr 559
- docs(sertao): registra correcao pos-merge
- fix(sertao): libera carrocas e casas dos respawns
- test(sertao): reproduz rejeicao pos-merge

## [2.0.0-alpha.244] — 2026-09-09

### Mudado
- fix(deps): desbloquear auditoria dos PRs (#571)
- fix(deps): atualizar smol-toml seguro
- fix(deps): corrigir auditoria do build

## [2.0.0-alpha.243] — 2026-09-09

### Mudado
- docs(áudio): registra bloqueio do rollback F/U (#531)
- docs(viewmodels): registrar bloqueio da recarga M4 (#534)
- feat(audio): comparativo A/B v7×v8 e rollback determinístico de F/U
- docs(audio): fontes das vozes antigas de F/U localizadas fora do Git
- docs(audio): corrige cobertura do rollback de vozes
- docs(viewmodels): registrar diagnóstico da recarga M4
- docs(audio): bloqueio do rollback de vozes de Funkeiros e Tribos Urbanas

## [2.0.0-alpha.242] — 2026-09-08

### Mudado
- feat(escadao): abre duas janelas e casas jogáveis no mirante (#529)
- chore(escadao): regenerar layout de grafites
- feat(escadao): abrir casas dos dois lados
- test(escadao): exigir janelas na mesma sala
- test(escadao): registrar baseline vermelha das casas
- docs(escadao): regenera blocos derivados após encurtar comentários
- style(escadao): comentários da casa central dentro do orçamento de 2 linhas
- docs(escadao): regenera blocos derivados após o commit da régua
- docs(escadao): registra a rodada da casa central e o falso positivo
- test(escadao): régua da casa central exercendo a branch GLB_ON
- fix(escadao): shell procedural autoritativo na casa central da laje
- docs(escadao): fecha portoes de push e mede nao-regressao da rota
- docs(escadao): registra checkpoint de publicacao
- docs(escadao): registra evidências e limites do PR 529
- fix(escadao): valida janelas e cobertura a partir do corpo real
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- feat(escadao): cria abrigo disputável no mirante
- chore(docs): regenera bloco derivado (autofix)
- feat(escadao): abre janela da casa para a rua

## [2.0.0-alpha.241] — 2026-09-08

### Mudado
- feat(sertao): finaliza casas, fauna e por do sol com reguas WebGL (#526)
- chore(docs): sincroniza indices finais do Sertao
- style(sertao): reduz comentarios de implementacao
- test(sertao): reposiciona mutante de folga
- fix(sertao): abre gargalo da rota oeste
- perf(sertao): agrupa interiores e mede contraste
- fix(sertao): abre fuga lateral nas casas dos spawns
- chore(docs): regenera bloco derivado (autofix)
- docs(sertao): fecha BUG-91 no ledger e regenera blocos gerados
- test(sertao): verifica captura offline do BUG-91 por raio no enquadramento
- test(sertao): contrato de interiores estendido às casas dos spawns
- fix(sertao): platibanda-1 e pedra-7 viram interiores jogáveis (BUG-91)
- fix(sertao): colisor da carroça espelha a geometria visível (BUG-91)
- test(sertao): régua das carroças WA1-WA4 reprova o HEAD
- docs(sertao): registra BUG-91, rejeição humana das carroças e casas fechadas
- docs(sertao): registra IN7 e restaura limitações pendentes
- test(sertao): expõe resultado do mutante bolsao
- test(sertao): cobre mutante bolsao no check de interiores
- docs(sertao): fecha ledger das casas da praça
- fix(sertao): preserva folga dos obstáculos fora das casas
- chore(docs): inclui ferramentas offline no inventário versionado
- chore(docs): sincroniza índices da validação offline
- fix(sertao): libera circulação e fecha frestas nas casas
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- feat(sertao): abre casas da praça ao combate

## [2.0.0-alpha.240] — 2026-09-08

### Mudado
- fix(audio): prevent zero exponential envelopes (#552)
- chore(docs): regenera bloco derivado (autofix)
- fix(audio): prevent zero exponential envelopes

## [2.0.0-alpha.239] — 2026-09-07

### Mudado
- feat(combate): contador de abates, headshot em 1ª pessoa e bot de faca que joga de faca (#536)
- chore(docs): regenera bloco derivado (autofix)
- docs(handoff): fecha o ledger com o que foi medido, o que ficou vermelho e o que falta
- chore(docs): regenera bloco derivado (autofix)
- docs(gerado): sincroniza índices após feedback de combate
- docs(combate): registra evidência e mutantes dos três defeitos
- docs(combate): enxuga o comentário de _meleeRange
- fix(combate): bot de faca fecha e golpeia; HANDOFF sem build verde falso
- feat(combate): contador de abates no HUD, headshot em 1ª pessoa e bot de faca

## [2.0.0-alpha.238] — 2026-09-06

### Mudado
- perf(amazonia): reduz custo 8x8 e vira escada do respawn (#527)
- chore(amazonia): regenera blocos pós-merge e encurta comentário da estação A
- docs(amazonia): registra validação pós-merge
- docs(amazonia): registra resolução dos conflitos
- fix(amazonia): abre as cabeças da ponte norte e fecha a VM14
- docs(amazonia): fecha relatório 8x8 com A/B, mutantes e portões
- docs(amazonia): atualiza scripts e blocos gerados
- docs(amazonia): atualiza recibo final da simulação
- test(amazonia): fortalece a simulação final
- docs(amazonia): atualiza blocos gerados e ledger final
- test(amazonia): integra réguas de visão e escadas no portão
- perf(amazonia): acelera visão dos bots e valida todas as escadas
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- fix(amazonia): otimiza rota 8x8 e vira escada B

## [2.0.0-alpha.237] — 2026-09-06

### Mudado
- feat(combat): add bounded AWP penetration (#535)
- feat(combat): add bounded AWP penetration

## [2.0.0-alpha.236] — 2026-09-06

### Mudado
- fix(sertao): restaura grafo de módulos do preview (#525)
- chore(docs): regenera bloco derivado (autofix)
- fix(sertao): separa revisão de mídia do preview

## [2.0.0-alpha.235] — 2026-09-06

### Mudado
- feat(sertao): vila de caatinga com criação animada e preview real (#516)
- fix(sertao): estabiliza captura da criação no CI
- chore(docs): regenera bloco derivado (autofix)
- docs: registra validação alpha.233 do Sertão
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- fix(sertao): restaura loader e índices após rebase
- fix(sertao): preserva procedência e revisão da criação após rebase
- fix(maps): regenera grafite e previews após integrar main227
- fix(audio): inclui Escadão no gerador do laboratório local
- docs(sertao): registra portões finais e submissão para merge
- docs(sertao): sincroniza índices e autoria na submissão limpa
- docs(sertao): registra integração preservada e correção adversarial
- feat(sertao): preserva menu main e preview real junto ao de Lajes
- fix(sertao): reutiliza céu procedural por configuração de luz
- ci(sertao): conecta contratos e evidência de runtime aos portões
- docs(sertao): registra procedência e pendências explícitas
- docs(sertao): registra céu horizonte e animação regional
- docs(sertao): preserva críticas adversariais por rodada
- docs(sertao): registra referências e régua espacial
- docs(sertao): registra continuidade e entrega validada
- docs(sertao): preserva capturas e medições da revisão de mapa
- docs(sertao): preserva comparações visuais de fauna e horizonte
- docs(sertao): preserva evidência visual da criação animada
- build(sertao): preserva derivação reproduzível do calango
- test(sertao): registra régua de luz e contraste
- test(sertao): verifica animais e orçamento no jogo servido
- test(sertao): mede fauna rig e integração sem ampliar preload
- test(sertao): verifica rotas vegetação e oclusores
- test(sertao): mede identidade e cobertura competitiva
- feat(sertao): transforma o arraial preservando rotas e objetivos
- feat(sertao): integra fauna animada e criação com contato
- feat(sertao): compõe arquitetura e horizonte de caatinga
- feat(sertao): adiciona fauna Mint com rig e procedência
- feat(sertao): adiciona acervo de arquitetura e caatinga

## [2.0.0-alpha.234] — 2026-09-06

### Mudado
- Escadão: casa frontal conectada e horizonte (#522)
- docs(escadao): registrar ajuste de passarela
- fix(escadao): preservar lance sob passarela
- docs(escadao): registrar casa de disputa R5
- feat(escadao): abrir casa frontal aos dois lados
- docs(escadao): registrar contratos R5
- feat(escadao): adicionar horizonte de morro
- docs(escadao): registrar prazo e marco para redistribuição
- wip(escadao): preservar passagens R5 antes da pausa coordenada
- docs(escadao): registrar merge e evidência final

## [2.0.0-alpha.233] — 2026-09-06

### Mudado
- fix(lajes): evita travamentos ao aumentar a partida para 8x8 (#517)

## [2.0.0-alpha.232] — 2026-09-06

### Mudado
- fix(menu): restore Single Player mode submenu (#518)
- test(smoke): open Single Player before mode
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- fix(skylife): skip bird preload in Node probes
- chore(docs): regenera bloco derivado (autofix)
- test(boot): follow Single Player submenu
- docs: regenerate architecture index
- docs: update CTF menu checkpoint
- fix(menu): restore single-player mode submenu
- docs: record CTF home verification and remaining gates
- fix(menu): restore direct CTF entry on home

## [2.0.0-alpha.231] — 2026-09-06

### Mudado
- fix(audio): remover fallback de voz sintetica (#520)
- docs(audio): atualiza índices após rebase
- fix(audio): restaurar memes e rounds historicos
- fix(audio): remover fallback de voz sintetica
- fix(audio): restaurar memes e rounds historicos
- chore(docs): regenera bloco derivado (autofix)
- fix(audio): remover fallback de voz sintetica

## [2.0.0-alpha.230] — 2026-09-06

### Mudado
- fix(amazonia): restaura rota alternativa do spawn B (#521)

## [2.0.0-alpha.229] — 2026-09-06

### Mudado
- fix(audio): revalidar manifesto ingame por release (#519)
- chore(docs): regenera bloco derivado (autofix)
- fix(audio): revalidar manifesto ingame por release

## [2.0.0-alpha.228] — 2026-09-06

### Mudado
- feat(amazonia): integrar mapa ribeirinho jogável

## [2.0.0-alpha.227] — 2026-09-06

### Mudado
- feat(escadao): integrar mapa com becos, casa acessível e fauna (#515)
- fix(escadao): manter chegada dos becos no grafo físico
- fix(escadao): completar ambiência do pacote publicado
- chore(escadao): finalizar mídia e registrar validação do mapa
- fix(escadao): validar rotas físicas e proteger o patamar do objetivo
- docs(escadao): atualizar inventário e gates da rodada R4
- feat(escadao): preview real e provas de navegação e fauna
- fix(escadao): fechar pisos e abrir casa com circulação e janela
- feat(escadao): preserve Mint cat rig and domestic props
- feat(menu): preview atual do Escadão com vídeo sob demanda
- record verified Astro preview on current main
- refresh generated documentation for Escadao integration
- preserve Escadao evidence and main integration report
- integrate Escadao on main and validate real menu and bot routes
- import approved Escadao assets onto current main

## [2.0.0-alpha.226] — 2026-09-06

### Mudado
- feat(lajes): comunidade com becos estreitos, ambiência e preview

## [2.0.0-alpha.225] — 2026-09-06

### Mudado
- feat(ops): rodada 2 — GPU no Mac, edge aquecido, diagnose agendada, eval:boot no CI, beacon, retry no menu, elenco servido (#514)

## [2.0.0-alpha.224] — 2026-09-06

### Mudado
- feat(ops): camada de autonomia operacional — diagnose que explica, ops.js e runbook (#512)

## [2.0.0-alpha.223] — 2026-09-06

### Mudado
- fix(audio): restaurar vozes aprovadas e remover falas genericas (#510)

## [2.0.0-alpha.222] — 2026-09-06

### Mudado
- fix(telemetry): make browser delivery reliable (#508)
- chore(docs): regenera bloco derivado (autofix)
- fix(boot): keep early telemetry fail-silent
- chore(docs): regenera bloco derivado (autofix)
- fix(telemetry): make browser delivery reliable

## [2.0.0-alpha.221] — 2026-09-05

### Mudado
- fix(audio): renovar cache do manifesto privado (#507)
- fix(audio): renovar cache do manifesto privado

## [2.0.0-alpha.220] — 2026-09-05

### Mudado
- feat(audio): incorporar pack aprovado via Blob privado (#506)
- fix(ci): desacoplar gate de assets do three
- fix(ci): preservar preview sem segredo
- docs: sincronizar inventario de gates
- docs(audio): registrar canal privado
- feat(audio): buscar pack privado no build

## [2.0.0-alpha.219] — 2026-09-05

### Mudado
- feat(audio): consolidar arsenal e feedback tatil no jogo (#504)
- docs(audio): fechar handoff do gate de publicação
- fix(audio): impedir pack restrito fora da allowlist
- docs(audio): fechar handoff pos-merge
- docs(audio): registrar seleção e continuação da lane
- fix(audio): consolidar curadoria e feedback de combate
- docs(audio): registrar bloqueio do preview
- docs: atualizar autoria da locucao Fish
- docs(audio): registrar locucao e bloqueio de direitos
- feat(audio): adicionar locucao Fish local
- docs(audio): registrar PR e validacao final
- docs: registrar gate de eventos de audio
- docs: sincronizar contratos de audio
- feat(audio): completar feedback tatil local
- fix(audio): preservar fallbacks e balancear boom
- fix(audio): tornar boom padrao no laboratorio
- docs(audio): registrar boom guns designed para escuta
- feat(audio): integrar boom guns designed em ab local
- docs(audio): registrar arsenal cc0 para escuta
- feat(audio): mapear arsenal para gravacoes cc0
- docs(audio): registrar rejeicoes da escuta
- fix(audio): remover sobreposicao e distinguir pistolas
- docs(audio): registrar escuta de eventos e mapas
- feat(audio): dar identidade a armas mapas e eventos
- docs(audio): registrar cobertura e validacao local
- feat(audio): cobrir arsenal e eventos no jogo local
- docs(audio): registrar escuta Fab no jogo local
- feat(audio): ligar laboratorio Fab ao jogo local
- feat(audio): ampliar escuta local para biblioteca segura
- test(audio): isolar ledger da fixture PRV13
- docs(audio): 5ª rodada — BUG-138/139, três camadas com prova automatizada
- test(audio): prova automatizada do assets-check contra fixture (PRV13)
- fix(audio): ledger ausente aborta o gerador, nos dois modos (PRV12)
- docs(audio): resultados da 4ª rodada e audio:check registrado como vermelho
- docs(audio): registra o escape P0 e corrige o que os docs superdeclaravam
- fix(audio): P0 fail-closed — allowlist no prefixo derivado, nas três camadas
- docs(audio): estados por evento, BUG-132..136 e handoff da 3ª rodada
- feat(audio): legado CS/Valve/UT catalogado e bloqueado, sem fingir substituição
- feat(audio): gate de capacidade — só se aprova o que o runtime sabe tocar
- fix(audio): sha256Fonte exige formato E é conferido contra o arquivo real (PRV8)
- fix(audio): inventariador sinaliza falha POR ARQUIVO, e sai 1
- fix(audio): rajada com cache frio faz uma requisição, não uma por tiro (ESP9)
- docs(audio): handoff da 2ª rodada e BUG-128..131 no KNOWN-BUGS
- feat(audio): shortlist por metadado e escuta A/B local, sem aprovar nada sozinho
- fix(audio): a decisão do ledger passa a controlar o gerador (PRV7)
- fix(audio): P0 trava a redistribuição Fab e PRV5 volta a poder disparar
- fix(audio): sample que não carrega cai no synth, não em silêncio (ESP8)
- fix(audio): ALC2 era falso-verde — o empacotador morria em toda execução
- docs(audio): BUG-126 e BUG-127 no KNOWN-BUGS, com régua e reprodução
- docs(audio): handoff do piloto Fab, SCRIPTS.md e blocos regerados
- fix(audio): volume do usuário entra uma vez no caminho por sample (ESP7)
- feat(audio): inventariador local do staging privado — só metadado
- feat(audio): contrato de procedência por asset — origem, licença, hash e aprovação
- fix(audio): tiro por sample entra no grafo — pan, propagação e duck do synth
- test(audio): régua espacial do tiro por sample (ESP) — 3 cláusulas vermelhas
- fix(audio): ambiente entra no manifest e no pack — ALC 17/17 verde
- test(audio): régua de alcance do empacotamento (ALC) — vermelha por 17 de 17
- docs(audio): iniciar piloto Fab

## [2.0.0-alpha.218] — 2026-09-05

### Mudado
- fix(multiplayer): reconcile authoritative state and quality telemetry (#505)

## [2.0.0-alpha.217] — 2026-09-03

### Mudado
- feat(multiplayer): granadas online — o 4/5 pede ao servidor, nade/boom desenham sem dano local (fase 3) (#503)
- feat(multiplayer): granadas online — o 4/5 pede ao servidor, `nade`/`boom` desenham sem dano local (fase 3)

## [2.0.0-alpha.216] — 2026-09-03

### Mudado
- feat(multiplayer): drops de arma online — cria e some por id do servidor, E pede pick (fase 2) (#502)
- chore(docs): regenera bloco derivado (autofix)
- feat(multiplayer): drops de arma online — cria e some por id do servidor, E pede `pick` (fase 2)

## [2.0.0-alpha.215] — 2026-09-03

### Mudado
- feat(multiplayer): eventos do servidor no cliente — arco, killfeed e painel de morte com o autor real (BUG-90, fase 1) (#501)
- chore(docs): regenera bloco derivado (autofix)
- feat(multiplayer): consome os eventos do servidor — arco, killfeed e painel de morte com o autor real (BUG-90, fase 1)

## [2.0.0-alpha.214] — 2026-09-03

### Mudado
- fix(ci): substitui a action local fantasma do issues-bot pelos passos reais (PR #490 do nfvelten) (#500)
- chore(docs): regenera blocos com o package.json do PR (eval:wflocal)
- chore(docs): regenera bloco derivado (autofix)
- Merge origin/main (alpha.212) em conserta-action-fantasma-issues-bot e regenera blocos
- chore(docs): regenera bloco derivado (autofix)
- ci: dispara os checks obrigatórios no head do autofix (PR #490)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- fix(ci): substitui a action local fantasma do issues-bot pelos passos reais

## [2.0.0-alpha.213] — 2026-09-03

### Mudado
- docs(known-bugs): fechar BUG-117..124, BUG-18 e BUG-41 com o estado real (#499)
- docs(known-bugs): fechar BUG-117..124 com release e deploy, e as entradas velhas BUG-18 e BUG-41

## [2.0.0-alpha.212] — 2026-09-03

### Mudado
- fix(multiplayer): paridade com o single player — acerto previsto, killfeed, respawn, fim de partida, viewmodel e [BOT] (BUG-119, 121-124) (#498)
- fix(multiplayer): paridade com o single player — acerto previsto, killfeed, respawn, fim de partida, caixa do viewmodel e [BOT] (BUG-119, 121-124)

## [2.0.0-alpha.211] — 2026-09-02

### Mudado
- feat(analytics): correlate player journey and online presence (#495)
- fix(online): register presence before refreshing count
- feat(analytics): attach gameplay context to telemetry

## [2.0.0-alpha.210] — 2026-09-02

### Mudado
- fix(multiplayer): remotos no relógio do servidor e espectador em 3ª pessoa (BUG-117, BUG-118) (#494)
- fix(multiplayer): remotos no relógio do servidor e espectador em 3ª pessoa (BUG-117, BUG-118)

## [2.0.0-alpha.209] — 2026-09-02

### Mudado
- fix(multiplayer): virada de partida, animação dos remotos, viewmodel tardio, fim de round, pausa e sons (BUG-110..116) (#493)
- chore(docs): regenerar blocos gerados e ARCH.md (game.js 7220 linhas)
- chore(multiplayer): comentários novos no teto de 2 linhas (histórico no KNOWN-BUGS)
- fix(multiplayer): morte de remoto com som e kill confirm no online
- fix(multiplayer): pausa não devolve o corpo à IA (input parado a cada 2 s)
- fix(multiplayer): virada de partida, animação dos remotos, viewmodel tardio e fim de round

## [2.0.0-alpha.208] — 2026-09-02

### Mudado
- fix(multiplayer): smooth sessions and report client quality (#492)
- fix(multiplayer): smooth sessions and report client quality

## [2.0.0-alpha.207] — 2026-09-02

### Mudado
- fix: keep prod watch green during legitimate player idle (#491)
- fix: do not page on idle telemetry

## [2.0.0-alpha.206] — 2026-09-02

### Mudado
- fix(multiplayer): estabiliza sessão, bots, CTF e áudio (#489)

## [2.0.0-alpha.205] — 2026-08-30

### Mudado
- feat(audio): pack v8 — vozes do time Mítico e upgrade dos funkeiros (#487)
- feat(audio): pack v8 — vozes do time Mítico e upgrade dos funkeiros

## [2.0.0-alpha.204] — 2026-08-30

### Mudado
- feat(audio): roteiro e gerador de vozes do time Mítico (#485)
- feat(audio): roteiro e gerador de vozes do time Mítico

## [2.0.0-alpha.203] — 2026-08-30

### Mudado
- chore: APIs saem do cliente (#462 + main) (#474)
- fix(smoke): contrato de /api/leaderboard vira o da rede de segurança — 307 pro backend
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado após o merge da alpha.201
- fix(ci+boot): import do apibase que faltava e workflows apontam para as réguas que restaram
- chore(docs): regenera bloco derivado após o merge
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(api): as 18 rotas de banco saem do cliente e vão para o backend privado

## [2.0.0-alpha.202] — 2026-08-29

### Mudado
- fix(chr3): régua mede o PÉ (não a bbox); tabela compensa crouch constante — afundando 5 → 2 (#482)
- fix(chr3): régua mede o PÉ (não a bbox); tabela compensa crouch constante — afundando 5 → 2

## [2.0.0-alpha.201] — 2026-08-29

### Mudado
- Dois P0 saem da lista: BUG-36 (Ctrl+W) e BUG-03 (bot mudo) rebaixados com medição (#480)
- docs(bugs): BUG-36 e BUG-03 saem do P0 — mitigação/conserto já na main, rebaixados com medição

## [2.0.0-alpha.200] — 2026-08-29

### Mudado
- fix(eval): régua de UI deixa de ser cega a font-size fluida (BUG-05) (#479)
- fix(eval): régua de UI deixa de ser cega a font-size fluida (BUG-05)

## [2.0.0-alpha.199] — 2026-08-29

### Mudado
- fix(edge+telemetria): os dois P0 — /js/ sai do TTL de 1 mês no edge (BUG-39) e BUG-51 fecha com evidência (#476)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- fix(edge+telemetria): /js/ sai do TTL de 1 mês no edge e o BUG-51 fecha com evidência

## [2.0.0-alpha.198] — 2026-08-29

### Mudado
- feat(audio): músicas do menu trocadas pela leva Suno — audio-pack-v7 (#473)
- feat(audio): menu 100% Suno — pack v7 no ar e a URL aponta pra ele

## [2.0.0-alpha.197] — 2026-08-29

### Mudado
- fix(armas): o preload do corpo (tecla B) puxava as 26 armas bloqueando (BUG-85) (#478)
- fix(armas): o preload do corpo (tecla B) puxava as 26 armas bloqueando (BUG-85)

## [2.0.0-alpha.196] — 2026-08-29

### Mudado
- docs: fecha BUG-01 — HUD de CTF já tem guarda, limpeza e régua (5/5) (#475)
- docs: fechar BUG-01 — a faixa de CTF ja tem guarda de modo, limpeza e regua

## [2.0.0-alpha.195] — 2026-08-29

### Mudado
- fix(three): render() pergunta ao driver se o contexto vive — a corrida da perda no meio do frame (#420)
- fix: invariantes MAT2/TEX1, poster duplicado e check de posters (#365 + main) (#470)
- fix(crash): perda de contexto WebGL no meio do frame (#444 + main) (#472)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- fix(crash): perda de contexto no meio do frame é recuperável — TypeError do WebKit não abre issue nem derruba o launch (#419 #420)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- Merge da base (conflito só em arquivo gerado, resolvido pelo autofix)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- Merge da base (conflito só em arquivo gerado, resolvido pelo autofix)
- chore(docs): regenera bloco derivado (autofix)
- Merge da base (conflito só em arquivo gerado, resolvido pelo autofix)
- fix: invariantes MAT2/TEX1, poster duplicado, check de posters e limpeza de PNGs

## [2.0.0-alpha.194] — 2026-08-29

### Mudado
- feat(docs): como criar mapa com IA (#373 com DCO) (#469)
- fix(csp): connect-src passa a casar wss — sem isto o multiplayer nao conecta (#471)
- chore(docs): regenera bloco derivado (autofix)
- chore(docs): regenera bloco derivado (autofix)
- Documentação de como criar mapa com IA.

## [2.0.0-alpha.193] — 2026-08-29

### Mudado
- fix(crash): erro que o próprio three ENGOLE não é bug do jogo — WebGLState fica na telemetria (#465)
- chore(docs): regenera bloco derivado (autofix)
- fix(mobile): a promessa do orientation.lock chega com catch — a rejeição para de derrubar o launch (#431 #432)

## [2.0.0-alpha.192] — 2026-08-28

### Mudado
- map: Córrego entra na main sozinho — e paga a dívida do prefixo fy_ (#460)

## [2.0.0-alpha.191] — 2026-08-28

### Mudado
- feat: fumaça do cano + tranco e cápsulas mais fortes no tiro (#405)

## [2.0.0-alpha.190] — 2026-08-28

### Mudado
- fix(autofix): branch da mesma casa mantém as ferramentas do PR (#434)
- fix(ci): o bootstrap do issues-bot leva o trailer Agent, e a AF7 varre todos os workflows (#451) (#455)

## [2.0.0-alpha.189] — 2026-08-27

### Mudado
- fix(crash): ponte injetada pelo navegador não é bug do jogo — __gCrWeb para de abrir issue (#428) (#433)

## [2.0.0-alpha.188] — 2026-08-27

### Mudado
- feat(i18n): gêmea EN do /changelog e idioma honesto nas rotas EN (#400)

## [2.0.0-alpha.187] — 2026-08-27

### Mudado
- fix(crash): carteira cripto injetada não é bug do jogo — window.ethereum para de abrir issue (#403) (#406)

## [2.0.0-alpha.186] — 2026-08-26

### Mudado
- fix(crash): redações do WebKit e do Firefox pt-BR entram no CACHE_SPLIT_RE (#443) (#448)

## [2.0.0-alpha.185] — 2026-08-26

### Mudado
- fix(ci): o commit "regenera bloco derivado" leva o trailer Agent, e a AF7 volta a morder (#450) (#452)

## [2.0.0-alpha.184] — 2026-08-24

### Mudado
- chore(portao): co-autoria de agente de IA não entra mais na mensagem (#430)

## [2.0.0-alpha.183] — 2026-08-23

### Mudado
- fix(site): /discord levava para um convite que não é mais o nosso (#429)

## [2.0.0-alpha.182] — 2026-08-22

### Mudado
- fix(ci): o artefato de preview perdia os arquivos ocultos (#427)

## [2.0.0-alpha.181] — 2026-08-22

### Mudado
- perf(vram): armas param de custar 259 MB de textura — 96 MB a menos por partida (#407)

## [2.0.0-alpha.180] — 2026-08-22

### Mudado
- fix(ci): extrai a trava logo depois do fetch, antes do FETCH_HEAD virar outro (#426)

## [2.0.0-alpha.179] — 2026-08-22

### Mudado
- fix(ci): o merge limpo do bot também leva os trailers (destrava o #406) (#425)

## [2.0.0-alpha.178] — 2026-08-22

### Mudado
- fix(ci): o bot para de reprovar o PR que ele acabou de consertar (#424)

## [2.0.0-alpha.177] — 2026-08-22

### Mudado
- feat(ci): o que ficou de fora do #408 — fase 5, varredura pós-release e preview sem token (#422)

## [2.0.0-alpha.176] — 2026-08-22

### Mudado
- fix(ci): classify não reprova PR de fork por secret que o gatilho não pode ter (#408)

## [2.0.0-alpha.175] — 2026-08-22

### Mudado
- fix(régua): prova de mordida que não morde passa a REPROVAR (#416)

## [2.0.0-alpha.174] — 2026-08-22

### Mudado
- fix(regua): DOCSAUT deixa de reprovar branch de PR com autor novo (#415)

## [2.0.0-alpha.173] — 2026-08-21

### Mudado
- perf(armas): a partida carrega as armas dela — 26 no bloqueante viram 9 (#410)

## [2.0.0-alpha.172] — 2026-08-21

### Mudado
- fix: importmap do Layout e CVEs altas nas dependências (#363)

## [2.0.0-alpha.171] — 2026-08-21

### Mudado
- feat: kill replay cam com hit-stop (#364)

## [2.0.0-alpha.170] — 2026-08-21

### Mudado
- feat(tela-04): duas colunas na escolha de mapa e varredura do i18n (#401)

## [2.0.0-alpha.169] — 2026-08-21

### Mudado
- fix(boot): falha de carregamento do módulo chega com evidência (#387)

## [2.0.0-alpha.168] — 2026-08-21

### Mudado
- fix(portao): autoria não vota em clone raso - Vercel e produção vermelhas desde o #398 (#402)

## [2.0.0-alpha.167] — 2026-08-21

### Mudado
- fix(crash): abort de mídia é recuperável — play() cortado por pause() não abre issue (#390)

## [2.0.0-alpha.166] — 2026-08-21

### Mudado
- fix(docs): o portão de autoria cobra de quem pode consertar, não do PR seguinte (#398)

## [2.0.0-alpha.165] — 2026-08-21

### Mudado
- docs(gerados): re-deriva o bloco de autoria após o squash do #392 (DOCS1) (#395)

## [2.0.0-alpha.164] — 2026-08-21

### Mudado
- fix(botbrain): separa treino e avaliação com sementes holdout (#392)

## [2.0.0-alpha.163] — 2026-08-20

### Mudado
- feat: sangue CS 1.6, controles mobile (CoD-like), perf auto e ajustes de menu (#368)

## [2.0.0-alpha.162] — 2026-08-20

### Mudado
- fix(home): home estática de volta; idioma por país via /api/geo-lang (Stateloop) (#388)

## [2.0.0-alpha.161] — 2026-08-19

### Mudado
- fix(telemetria): console.error com string é log, não bug do jogo (#382) (#385)

## [2.0.0-alpha.160] — 2026-08-19

### Mudado
- chore(ci): consolida bots de issue em issues-bot.yml (#378)

## [2.0.0-alpha.159] — 2026-08-19

### Mudado
- fix(release): perdedor da corrida não toca na release — edit apagava o crédito dos colaboradores (#374)

## [2.0.0-alpha.158] — 2026-08-19

### Mudado
- fix(mapa): arma 'smg' não existe — crash de todo quadro no _updatePickups (#366) (#367)

## [2.0.0-alpha.157] — 2026-08-18

### Mudado
- fix(ci): guarda de dedupe na shell — triage não morre mais em issue não-crash (#358)

## [2.0.0-alpha.156] — 2026-08-18

### Mudado
- fix(ci): classify serializa por PR, posta como csbrasil-BOT e dedupa por marcador (#351)
- fix(eval): vm-kick-sim importa WEAPONS e REC_DEG em vez de parsear fonte (#352)
- ci(portao-browser): caminho do viewmodel entra no gatilho de browser (#353)
- feat(ci): comentários do bot legíveis — caixa colorida, mapa da mudança e ficha de triagem (#354)
- fix(release): criação de release idempotente — corrida tag×main não pinta mais vermelho (#355)

## [2.0.0-alpha.155] — 2026-08-18

### Mudado
- docs: handoff da 2a sessao de 18/08 — ruleset ativo, bot no ar, planos 1/2/6 concluidos (#350)

## [2.0.0-alpha.154] — 2026-08-18

### Mudado
- ci(release): run mais novo cancela o velho no ar (atomic push failed da .152) (#349)

## [2.0.0-alpha.153] — 2026-08-18

### Mudado
- ci(release): push do bump autentica como csbrasil-BOT para passar no ruleset da main (#343)

## [2.0.0-alpha.152] — 2026-08-18

### Mudado
- fix(eval): changelog conta squash-merge e foot-offsets volta a bater com a sonda (#348)
- chore(scripts): documentacao dos // sai do package.json para SCRIPTS.md (#347)

## [2.0.0-alpha.151] — 2026-08-18

### Mudado
- fix(ci): portao build verde de novo: eval:deps + vm-kick-sim le data/weapons.js (#344)

## [2.0.0-alpha.150] — 2026-08-18

### Mudado
- docs: handoff para proxima sessao (plano completo de 7 frentes)

## [2.0.0-alpha.149] — 2026-08-17

### Mudado
- fix(input): preventDefault em pointer lock impede Quick Find do Firefox

## [2.0.0-alpha.148] — 2026-08-17

### Mudado
- chore(portões): travas locais, agrupamento de crash por classe, timeouts e vulnerabilidades (#209)

## [2.0.0-alpha.147] — 2026-08-17

### Mudado
- ci: liga as réguas de navegador ao portão (portao-browser) (#232) (#339)
- feat(mapa): adiciona "Obras da Prefeitura" (terreno ondulado) (#256) (#338)

## [2.0.0-alpha.146] — 2026-08-17

### Mudado
- feat(mapa): adiciona "UPA 24h da Treta" (pronto-socorro interno) (#257) (#337)

## [2.0.0-alpha.145] — 2026-08-17

### Mudado
- docs: atualiza placar do quality gate (51/51) e corrige gen-arch WEAPONS

## [2.0.0-alpha.144] — 2026-08-17

### Mudado
- fix: adiciona texturas faltantes do mapa Velho Oeste
- fix: adiciona arquivos faltantes do mapa Velho Oeste (map_velho_oeste.js, eval)
- feat(mapa): adiciona Penitenciária e Velho Oeste da Treta (#335)

## [2.0.0-alpha.143] — 2026-08-17

### Mudado
- Publicação 2.0.0-alpha.143

## [2.0.0-alpha.142] — 2026-08-17

### Mudado
- feat(mapas): categoria COMUNIDADE — mapas de autoria de fora da casa (#334)
- feat(mapa): adiciona e estabiliza Parque da Treta (#333)
- fix(grafite): fachada da Loja H pintável acima da linha do olho (BUG-53) (#267)
- refactor(core): extrai WEAPONS para data/weapons.js e quebra o ciclo do BotBrain (#332)
- fix(eval): SG6 — régua do teto de kills do submit_match (issue #116, BUG-54) (#288)

## [2.0.0-alpha.141] — 2026-08-17

### Mudado
- fix(telemetry): FPS do painel mede PARTIDA, não jank de boot (BUG-55) (#291)

## [2.0.0-alpha.140] — 2026-08-17

### Mudado
- feat(release): notas consolidadas por faixa de tag + domínio canônico corosolto/client (#323)

## [2.0.0-alpha.139] — 2026-08-17

### Mudado
- chore: limpeza e instrumentação — cache split, portas, GPU shots, readiness
- [Notas completas do release](https://github.com/rubenmarcus/csbrasil/releases/tag/v2.0.0-alpha.139).

## [2.0.0-alpha.138] — 2026-08-17

### Mudado
- docs(contributing): divisão de bots — estraga-codigo conserta, regras de fork (#324)

## [2.0.0-alpha.137] — 2026-08-16

### Mudado
- fix(client): bundle público não nomeia o backend — régua eval:backendhints (#299)

## [2.0.0-alpha.136] — 2026-08-16

### Mudado
- fix(audio): troca voz do Faria Limer

## [2.0.0-alpha.135] — 2026-08-16

### Mudado
- ci: gate de review-bot enxerga o estraga-codigo (reviews, nao so comments)

## [2.0.0-alpha.134] — 2026-08-16

### Mudado
- docs: BUG-57 - regua casava literal de formatacao e travou deploy por 14h

## [2.0.0-alpha.133] — 2026-08-16

### Mudado
- fix(eval): UIA6 aceita o fatiador de dt do #300 - regex exigia literal 'update(dt)'

## [2.0.0-alpha.132] — 2026-08-16

### Mudado
- fix(webgl): contexto perdido na abertura da arena tenta se recuperar (16a22c40) (#303)

## [2.0.0-alpha.131] — 2026-08-16

### Mudado
- fix(game): FPS baixo não desacelera mais o relógio do jogo (issue #295, BUG-56) (#300)

## [2.0.0-alpha.130] — 2026-08-16

### Mudado
- fix(audio): associa bordões aos personagens

## [2.0.0-alpha.129] — 2026-08-16

### Mudado
- feat(ui): fecha redesign AAA, loading e seleção de mapas

## [2.0.0-alpha.128] — 2026-08-16

### Mudado
- chore: plans/ - docs/historico/plans/ (arquivo morto, não estado atual)

## [2.0.0-alpha.127] — 2026-08-16

### Mudado
- chore: remove symlink node_modules commitado por engano + fecha a brecha do gitignore

## [2.0.0-alpha.126] — 2026-08-15

### Mudado
- chore: confirma auto-deploy Vercel pós-org corosolto

## [2.0.0-alpha.125] — 2026-08-15

### Mudado
- chore: verifica integração Vercel após transfer p/ org corosolto

## [2.0.0-alpha.124] — 2026-08-15

### Mudado
- feat: adicionar apoio nacional e internacional

## [2.0.0-alpha.123] — 2026-08-15

### Mudado
- fix(bots): fumaça estica o grace de alvo p/ 4s (#281) (#290)

## [2.0.0-alpha.122] — 2026-08-15

### Mudado
- feat(ui): opcao de inverter o eixo vertical do mouse (#280) (#289)

## [2.0.0-alpha.121] — 2026-08-15

### Mudado
- chore(release): v2.0.0-alpha.120

## [2.0.0-alpha.120] — 2026-08-15

### Mudado
- fix(webgl1): skinning compila no WebGL1 - getBoneMatrix bifurca por __VERSION__ (#275) (#287)

## [2.0.0-alpha.119] — 2026-08-14

### Mudado
- feat(ci): revisor legado no lugar do Greptile como revisor de PR (#272)

## [2.0.0-alpha.118] — 2026-08-14

### Mudado
- fix(gameplay): modo arma-única fecha slots, pickup não recarrega, lastinv (Q) (#279)

## [2.0.0-alpha.117] — 2026-08-14

### Mudado
- fix(boot): watchdog distingue rede lenta de travamento (#265) (#278)

## [2.0.0-alpha.116] — 2026-08-14

### Mudado
- feat(mapa): Atacadão da Treta (8º mapa) — supersedes #253 (#271)

## [2.0.0-alpha.115] — 2026-08-14

### Mudado
- fix(eval): mat_shade guard de numpy — build de fork PR volta a passar

## [2.0.0-alpha.114] — 2026-08-14

### Mudado
- fix(api): client de dados com timeout no fetch — acaba com os 504 de 300s (#269)

## [2.0.0-alpha.113] — 2026-08-14

### Mudado
- feat(site): redes sociais no rodapé, atalhos /discord e /telegram, e SEO/GSC pendente (#263)

## [2.0.0-alpha.112] — 2026-08-14

### Mudado
- fix(mapa): adiciona preview do Posto da Treta (sumiu no merge do #250) (#255)

## [2.0.0-alpha.111] — 2026-08-13

### Mudado
- fix(grafite): placement pula caixa procedural + tool tira fundo branco do decal (#260)

## [2.0.0-alpha.110] — 2026-08-13

### Mudado
- chore(release): v2.0.0-alpha.109

## [2.0.0-alpha.109] — 2026-08-13

### Mudado
- fix: música de menu vira pool do manifesto de áudio (#225)

## [2.0.0-alpha.108] — 2026-08-13

### Mudado
- fix(grafite): reassa o layout — loja_h volta de 39,7% para 51,8% (#254)

## [2.0.0-alpha.107] — 2026-08-13

### Mudado
- feat(mapa): adiciona Posto da Treta (6º mapa) — #250 (#250)

## [2.0.0-alpha.106] — 2026-08-13

### Mudado
- feat(portões): régua que casa tag, main e versão (#252)

## [2.0.0-alpha.105] — 2026-08-13

### Mudado
- fix(eval): char-floor skipa CHR8 graciosamente quando magick falta (build fork PR)

## [2.0.0-alpha.104] — 2026-08-13

### Mudado
- fix(build): error-console preserva a exceção antes do guard Script-error (#251)

## [2.0.0-alpha.103] — 2026-08-13

### Mudado
- fix: marcador de registro de tiro na hud (#248)

## [2.0.0-alpha.102] — 2026-08-13

### Mudado
- fix: trata bundles /_vercel/ como terceiro na proveniência de crash (#229)

## [2.0.0-alpha.101] — 2026-08-13

### Mudado
- fix(telemetria): descarta "Script error." cross-origin opaco no coletor de crash (#221)

## [2.0.0-alpha.100] — 2026-08-13

### Mudado
- fix(hud): indicador de dano aponta pra onde o tiro veio (BUG-52)

## [2.0.0-alpha.99] — 2026-08-13

### Mudado
- chore: remove a rota /editor do build público (bancada WIP com problemas) (#220)

## [2.0.0-alpha.98] — 2026-08-13

### Mudado
- fix(eval): mapa-id ignora .worktrees e isenta atribuição histórica da LICENCA

## [2.0.0-alpha.97] — 2026-08-13

### Mudado
- fix(eval): os 4 apontamentos do Greptile na régua de contrato — e um defeito real que o MC3 achou (#242)

## [2.0.0-alpha.96] — 2026-08-13

### Mudado
- feat(portões): pre-push roda o CI antes do push, e o cache para de raspar o teto (#243)

## [2.0.0-alpha.95] — 2026-08-13

### Mudado
- test(eval): contrato de mapa vira régua — o que o game.js consome (#240)

## [2.0.0-alpha.94] — 2026-08-13

### Mudado
- fix(release): push atômico de commit+tag — destrava pr-fast e release (#239)

## [2.0.0-alpha.93] — 2026-08-13

### Mudado
- feat(seguranca): verifica hashes do skills-lock.json na instalação (#230)

## [2.0.0-alpha.92] — 2026-08-12

### Mudado
- fix(eval): reconcilia decal-probe com o medirParede da Quebrada (#75) (#231)

## [2.0.0-alpha.91] — 2026-08-12

### Mudado
- fix(piscina): molde lowpoly da arma não some debaixo do GLB (#211)

## [2.0.0-alpha.90] — 2026-08-12

### Mudado
- fix(havan): veículos em escala de fábrica (a moto era a maior do pátio) (#212)

## [2.0.0-alpha.89] — 2026-08-12

### Mudado
- feat(armas): reserva infinita nos modos de arma única (#213)

## [2.0.0-alpha.88] — 2026-08-12

### Mudado
- feat(armas): arma do morto cai no chão, com prazo e teto (#214)

## [2.0.0-alpha.87] — 2026-08-12

### Mudado
- chore(hooks): todo commit diz quem escreveu, e commit grande pede motivo (#207)

## [2.0.0-alpha.86] — 2026-08-12

### Mudado
- docs: atribuição multiagente, identidade pós-CS 1.6 e licença fora do site (#205)

## [2.0.0-alpha.85] — 2026-08-12

### Mudado
- feat(menu): rotação de mapas na sugestão inicial — menos awp_map, mais exposição (#204)

## [2.0.0-alpha.84] — 2026-08-12

### Mudado
- fix(webgl): WeakMap do drawBuffers não derruba mais o loop (issue #171, BUG-50) (#203)

## [2.0.0-alpha.83] — 2026-08-12

### Mudado
- fix(crash): erro externo não vira mais bug do jogo (BUG-51) (#202)

## [2.0.0-alpha.82] — 2026-08-12

### Mudado
- Custo de cena vira portão, e cor de facção passa a ter origem única (#198)

## [2.0.0-alpha.81] — 2026-08-11

### Mudado
- fix(deploy): não anunciar módulos podados (#199)

## [2.0.0-alpha.80] — 2026-08-11

### Mudado
- fix(shader): fit WebGL1 varying budget (#194)

## [2.0.0-alpha.79] — 2026-08-11

### Mudado
- fix(ci): keep production deploy fallback manual (#193)

## [2.0.0-alpha.78] — 2026-08-11

### Mudado
- fix(three): tolerate null shader logs (#192)

## [2.0.0-alpha.77] — 2026-08-11

### Mudado
- fix(webgl): ampliar compatibilidade no Linux (#191)

## [2.0.0-alpha.76] — 2026-08-11

### Mudado
- fix(webgl): add Linux compatibility mode

## [2.0.0-alpha.75] — 2026-08-11

### Mudado
- fix(site): restore live counts for all five factions

## [2.0.0-alpha.74] — 2026-08-11

### Mudado
- feat(botbrain): bots com rede neural que aprende com jogadores

## [2.0.0-alpha.73] — 2026-08-11

### Mudado
- chore(eval): aposenta 5 famílias de evals obsoletos (G2-R6/R7/R8/R14, R7x, P1/P0) (#43)

## [2.0.0-alpha.72] — 2026-08-11

### Mudado
- fix(eval): censo de grafite mede em 3 alturas, não só na do olho (#76)

## [2.0.0-alpha.71] — 2026-08-11

### Mudado
- fix(identity): migrar autenticação de jogador para UID

## [2.0.0-alpha.70] — 2026-08-11

### Mudado
- docs: atualiza estado e audita backlog

## [2.0.0-alpha.69] — 2026-08-11

> Saldo agrupado das versões `alpha.33` a `alpha.69`. A partir daqui o release automático
> abre uma seção para toda versão publicada, e `docs:check` reprova se o topo divergir do jogo.

### Corrigido - abertura e recuperação do jogo
- O botão JOGAR deixou de ficar inerte por erro de inicialização; falhas de abertura agora
  voltam ao menu com mensagem amigável, tentativa de novo e erro preservado no console.
- O watchdog passou a separar navegação do carregamento 3D, reduzindo falsos timeouts em
  desktop e celular sem esconder travamentos reais.
- UUIDs anônimos ganharam compatibilidade com navegadores sem `crypto.randomUUID`, sem cair
  em identificadores previsíveis.

### Adicionado - telemetria e operação
- Eventos anônimos de partida, funil, aquisição e performance passaram a registrar mapa,
  modo, personagem, arma, resultado e as cinco facções; `/api/health` e o monitor de
  produção tornam falhas de ingestão visíveis.
- Erros públicos de API deixaram de expor detalhes internos; o diagnóstico usa UID anônimo,
  enquanto cooldown e mensagens úteis continuam chegando ao jogador.
- O pipeline ganhou triagem de issues e PRs, previews controlados, smoke de produção,
  ratchet de dívidas, mutation testing e commits automáticos assinados via DCO.

### Adicionado - jogo, HUD e ferramentas
- HUD mobile em retrato, menu de armas no modo `?vmlab=1`, tabela comparativa das 26 armas
  e editor unificado de viewmodel/mapa com alinhamento, recuo e teste no jogo.
- O boot passou a carregar animações mescladas e wallpapers WebP, reduzindo centenas de
  requests; bancadas e viewmodels de laboratório ficam fora do pacote publicado.
- Cartazes tiveram proporção validada, grafites órfãos passaram a reprovar o build e as
  gerações antigas de probes de áudio foram aposentadas.

### Mudado - releases e documentação
- Releases automáticos preservam créditos nativos do GitHub, usam tags anotadas e assinam
  o commit do bot com DCO. O Graphify passou a documentar dependências e zonas de conflito.
- Textos públicos deixaram de usar travessão e a documentação gerada acompanha versão,
  arquitetura, colaboradores e contagens do código.

## [2.0.0-alpha.32] — 2026-08-07

> Primeira entrada da linha `alpha` desde a `.4`. As 27 versões do meio existiram como
> commit e não como release; o que está aqui é o saldo delas, agrupado pelo que mudou
> para quem joga, para quem contribui e para quem publica.

### Adicionado — arte urbana medida, não declarada
- **A parede dos 5 mapas passou a ser pintada por medição.** O jeito antigo era lista de
  coordenadas escrita à mão (`for (const z of [-34, -22, -17, …])`), e ela tem três
  doenças que esforço não cura: só cobre a parede de que alguém lembrou, não sabe se a
  peça sobreviveu, e não escala. `public/js/graffiti_pass.js` inverteu a pergunta — em
  vez de declarar ONDE pintar, ele **descobre onde há parede**, por raycast a partir dos
  waypoints (por onde se anda de fato), e pinta em faixas de altura.
- **A régua que faltava**: `npm run eval:grafite` abre cada mapa num navegador de verdade
  e conta quantas placas de parede VISÍVEL têm tinta. Foi escrita ANTES do conserto e
  reproduziu a queixa do dono com um ponto de erro — ele disse "10-15% de arte urbana na
  Quebrada"; ela mediu **12,7%**.

  | mapa | antes | depois |
  |---|---|---|
  | Piscina | 42,1% | **99,1%** |
  | Loja H | — | **95,6%** |
  | Brasília | **0,0%** | **87,1%** |
  | Quebrada | 12,7% | **87,1%** |
  | Ferro Velho | — | **70,5%** |

  A Brasília tinha literalmente **zero** peça na tela: as 16 dos ministérios nasciam no
  vão do pilotis e eram, corretamente, reprovadas uma a uma.
- **A colocação é assada** (`public/js/graffiti_layout.js`, via `npm run grafite`). A
  passada custa ~9 s na Quebrada e o build inteiro do Piscina custa 88 ms; como a
  colocação é função pura de (geometria, semente), ela roda uma vez no navegador — o único
  lugar onde os GLB existem — e o jogo só monta a geometria pronta, em 6 ms.
- **Direção de arte por declaração**: `limpo` (zona sem tinta — a Loja H só é pichada por
  fora) e `evitar` (tipo de superfície — no Ferro Velho, lataria e mato não recebem tinta).
  As duas viajam no layout, então a régua não cobra dívida de parede que ninguém quer
  pintada.
- **Galeria de homenagens póstumas** em mural de tijolo de 5,4 × 2,8 m: Chorão, Champignon,
  Tim Maia, Rita Lee, Raul Seixas, Sabotage, Marcelo Yuka e Chico Science. A vaga de cada
  uma é **medida** — a passada procura a maior parede livre de cada região. Antes elas
  existiam como adesivo de 1 m dentro de um pool de tags, e por isso só apareciam num mapa.
- Os **cartazes da coleção** deixaram de viver em 2 dos 5 mapas. Nenhum ficou órfão.

### Corrigido — o que quebrava calado
- **Decalque morria em silêncio.** Os barracos da Quebrada são `InstancedMesh` criados na
  penúltima linha do build; todo decalque era colado ANTES disso, num mundo onde a fachada
  ainda não existia. `medirParede` não achava malha, devolvia `null`, e a peça sumia sem
  aviso: **96 peças na tela de 334 pedidas**. Em node o GLB nunca carrega, então o probe
  antigo jurava que estava tudo lá.
- **PNG que dá 404 virava retângulo branco.** Só 12 dos 209 decalques estão no git (o resto
  é gitignored por procedência); textura que falha no three não some — fica sem `image` e o
  material desenha branco chapado. Agora a peça some junto com o arquivo.
- **O pacote de decalques publicado estava atrás do jogo**: `decals-pack-v1` tinha 174
  arquivos e o `DECAL_FILES` já pedia 196. Os 22 `folha-*` davam 404 em produção — **513
  das 4.671 peças sumiam, 30% da Quebrada**. Publicado o `decals-pack-v2`.
- **Peça no ar**: toldo, marquise e lona passavam no teste de encaixe (a face de um toldo É
  plana) e liam como pintura pairando. Duas regras novas — a parede tem que descer até o
  chão, e lona não é parede.

### Adicionado — o build reprova antes de publicar coisa quebrada
- **`npm run assert:assets`** entra no `buildCommand` da Vercel. `scripts/fetch-audio.sh`
  terminava com `|| cp manifest.example.json manifest.json`: zip sem manifest = build
  **verde** com o jogo mudo, no áudio sintetizado. E isso nunca aparecia na máquina de quem
  desenvolve, porque os dois fetch scripts começam com early-exit — o caminho de download
  só roda na Vercel. Bug invisível por construção.
- **154 MB de viewmodel Tripo fora do publicado** (`scripts/prune-dist.mjs`). Só carregam
  atrás de `?tripovm=1` e `?tvm=1`. `dist/client` 625 → 488 MB.
- **O atalho do `three` do arnês mudou de casa.** Era plantado UM NÍVEL ACIMA do projeto,
  logo compartilhado por todo checkout debaixo daquele pai — um clone velho em `/tmp`
  deixou o link pendurado e qualquer checkout novo nascia com as ~150 réguas de
  `tools/eval` quebradas, em silêncio (`existsSync` num symlink quebrado devolve `false`,
  e um `try{}catch{}` engolia o `EEXIST`).

### Adicionado — jogo e interface
- **Inglês no jogo**: detecção pelo navegador, seletor em CONFIGURAÇÕES e `?lang=`. As
  páginas estáticas ganharam gêmeas EN, com nav e rodapé por idioma.
- **FEEDBACK no menu** (era MAPA): texto livre, email e consentimento explícito de
  newsletter em coluna própria — só entra na lista quem marcou.
- **Placar** com brasão por time, duas colunas alinhadas e bandeirinha na cor do time.
- **Menu mobile em retrato** consertado. O HUD em pé continua devendo.
- Spawn nasce no chão do mapa (fim do teleporte de 3,40 m na Loja H); colisores na altura
  do corpo em Brasília; bandeira de CTF com o nome do próprio mapa.
- **Áudio** com nomes binários, fechando o BUG-19 (produção servia o pack de julho e todo
  som novo dava 404).

### Adicionado — site, SEO e acessibilidade
- `hreflang` pt-BR + `x-default`; sitemap vira índice paginado acima de 5.000 URLs;
  `og:image` própria por página; uma página por facção em `/faccoes/<id>`; 404 no visual do
  jogo; âncoras e busca por versão no `/changelog`.
- Skip link, foco visível universal e auditoria de contraste.
- Página de armas com as **26 renderizadas do GLB do jogo**, não geradas por IA.

### Mudado — licença e governança
- **AGPL-3.0** aplicada em 8 superfícies, num commit só.
- Produção passa a sair **só por Release** — a Vercel deixou de auto-deployar a `main`.
- Portões de PR, banco fora do repo público (schema e migrations viram acervo privado) e
  ratchet de dívidas conhecidas no portão de invariantes.

### Conhecido — o que continua devendo
- Quebrada em 87,1% contra a meta de 90%. As placas que faltam estão num trecho escalonado
  do muro oeste onde a régua enxerga uma face 0,6 m à frente daquela em que a peça
  encaixou; densidade maior não move o número.
- Brasília recebeu **1** mural de homenagem: é praça aberta sobre pilotis e não tem 8
  paredes de 4 m livres. As vagas são medidas, não declaradas.
- Os murais do Chorão e do Yuka são "no espírito de", não retrato — semelhança de verdade
  precisa de foto de referência local (`../studio/tools/gen-image.mjs --ref`).
- `013_feedback.sql` é aplicada **à mão** na base de produção; até lá o form responde
  "indisponível".
- 13 dívidas críticas seguem no `tools/eval/KNOWN-RED.json` e o BOT8/BUG-03 continua aberto.

## [2.0.0-alpha.4] — 2026-08-04
### Mudado — ranking DESLIGADO, medição LIGADA
- **`RANKING_ON = false`** (`src/lib/site.ts`, fonte única). `/ranking` e `/u/*` respondem
  **200 com aviso + `noindex`** — não 404, porque as URLs estão indexadas, são o que a badge
  PNG referencia nas redes, e vão voltar. O link sai do nav e do rodapé;
  `/api/leaderboard` responde `{disabled:true}` e o painel do jogo mostra "desligado" em vez
  de "indisponível" (escolha ≠ defeito, e o jogador lê a diferença). O FAQ e o JSON-LD da home
  pararam de prometer ranking global. **Religar é uma linha.**
- **Telemetria anônima** (`migrations internas 012` + `POST /api/telemetry`): quanto tempo se
  joga e em que mapa/modo, agregado por dia em `map_daily` e `player_daily`. `anonId` é UUID
  no `localStorage` — identifica navegador, não pessoa; nenhum IP é gravado. **Não passa pelo
  rate limit do `submit_match`** (1 partida/90 s por nick), que existe contra ranking forjado
  e aqui só apagaria dado real. Cobre também quem **não digita nick** — que era invisível para
  o banco e é o caminho de menor atrito, logo o mais comum.

### Adicionado — chão multinível no motor
- `groundHeightAt(x, z)` virou `groundHeightAt(x, z, yRef)`: o mapa responde *"qual superfície
  é o chão de quem está nesse Y"* em vez de "a de cima, sempre". **Dá pra andar debaixo da
  escada da Havan** — antes o vão era visível e o motor tratava a escada como o chão dali,
  então a boca da escada era uma parede invisível. Pé-direito é parte da regra
  (`ALTURA_LIVRE = 1,95 m`): só abre embaixo onde cabe gente em pé. Sem `yRef` devolve o topo,
  o comportamento antigo — nenhuma régua mudou. **Falta a metade dos bots:** o A* é grafo de
  `(x,z)` sem camada, então o bot ainda não planeja rota por baixo.
- **Cartazes no Piscinão** (12, das 4 paredes): os 18 arquivos de `public/posters/` já eram
  carregados e só a Brasília usava. O Piscinão era azulejo branco de parede a parede, sem
  referência de direção.

### Mudado — jogo
- **Round de single player não tem mais teto de abates.** Fechava no alvo (4v4 → 12 abates),
  cortando a rodada quando ela estava boa, sem o jogador ter escolhido isso em lugar nenhum
  do menu. Agora termina por relógio ou eliminação, como no CS. `?pace=1` devolve o alvo.
  O CTF não muda: lá o alvo é de bandeiras, é a mecânica do modo.
- **Tiro 4,2 dB mais baixo** (`GUN_VOL = 0.62`, `?gunvol=N`). Baixar o master abafaria voz,
  passo e rádio junto — e passo é informação de jogo. O desequilíbrio era da arma contra o
  resto, então o fator mexe só no tiro e preserva a hierarquia de calibre.
- **Fala in-game tem teto de 8 s.** O "coe rapaziada" dos funkeiros tinha **28 s** (o segundo
  mais longo da facção tem 5,8 s) e ficava na frente do tiroteio inteiro. Cortado com
  fade-out e renomeado. `npm run audio` agora reporta toda fala de `ingame/` acima do teto —
  sobraram 3 (bolsonaro 13,0 s, petista 12,5 s e 8,2 s).

### Corrigido — áudio: a pasta virou a verdade
- **O manifest de áudio agora é GERADO do disco** (`tools/gen-audio-manifest.mjs`,
  `npm run audio`, com `npm run audio:check` no portão). Era escrito à mão, então toda leva de
  som novo dependia de alguém lembrar — e não lembrava. **Os funkeiros ganharam a própria voz
  (40 ingame + 20 round; usavam a dos Tribos)**, petista foi de 11+7 para 17+14, bolsonaro de
  13+6 para 16+14. Os 289 caminhos foram conferidos contra o disco: 0 quebrados, e os nomes com
  espaço e parêntese saem codificados (sem isso o som simplesmente não toca).
- **Ordem do portão** (`npm run check`): `eval:vm` roda **antes** de `eval:invariants`. Na
  ordem antiga o `&&` cortava no primeiro vermelho e o JSON do viewmodel nunca era regenerado —
  o portão media o dia anterior e inventava vermelha.
- **Removidos três PDFs pessoais de dentro de `public/`** — tudo ali é servido pelo site.
  Não chegaram a ficar expostos em produção; um `vercel deploy` local os publicaria.

### Corrigido
- **O build estava quebrado e ninguém sabia**, porque `npm run build` nunca havia rodado nesta
  árvore. `changelog.astro` lia o `CHANGELOG.md` por caminho relativo a `import.meta.url`, que
  no bundle aponta para `dist/server/` — ENOENT derrubando o prerender inteiro. Agora usa
  `?raw` (Vite embute no bundle). No mesmo build nasceu **`public/wasm/resvg.wasm`**, que
  faltava para o og:image das páginas de jogador.
- **`/mapa`:** o nome da cidade era etiqueta permanente — 40+ rótulos amarelos empilhados
  sobre o Sudeste, escondendo os próprios círculos que rotulavam. Agora a cidade aparece no
  **clique**, e no hover.
- **Arte nova não aparecia.** `wall-9.png` e `loading-6.png` estavam no disco e eram
  ignorados em silêncio: as listas de `main.js` paravam em `wall-8` e `loading-5`. Os dois
  entraram; o conserto de fundo (manifesto gerado em build) está em KNOWN-BUGS.md BUG-08.

### Mudado
- **Versionamento** passa a distinguir alpha/beta/release (bloco acima).
- **`references/` e `issues/` saíram do git** — a construção é local. Os 2,5 GB de captura de
  rodada e as telas-alvo da UI ficam na máquina; o que sobrevive ao clone são os números
  medidos, em `tools/eval/ref_ui.json`.

### Documentação
- **`KNOWN-BUGS.md`** (novo): 17 defeitos com `arquivo:linha`, causa raiz e reprodução.
- `HANDOFF.md` e `PROMPT.md` atualizados: estado do portão, ordem de trabalho e a armadilha
  do `npm run check`, que media o viewmodel com JSON de ontem e inventava vermelha.

## [3.3.0] — 2026-08-02 *(publicada como `2.0.0-alpha.3`)*
### Adicionado — Funkeiros: 5ª facção jogável (9 personagens GLB da Mint)
- **Roster** (`characters.js`, `team:'F'` + `tribe:'funkeiros'`): Mandrake, Raul da
  Franja, Oakley, Cria RJ, Chave SP, Funk Raiz, Trap Funk, Fluxo, Ostentação.
  Selecionável no menu (card novo `btn-team-f`, dourado) em qualquer lado — joga no
  lado P, como Tribos e Palhaços. Rim dourado (`TEAM_RIM.F`), cor/nome/tag no HUD e
  CTF (`game.js`), armas próprias no `CHAR_WEAPON`.
- **Mandrake é o antigo "funkeiro" dos Tribos** — o visual (boné + Juliet vermelho)
  sempre foi de mandrake; só estava na facção errada. `funkeiro.glb`/`anims/funkeiro/`
  viraram `mandrake.glb`/`anims/mandrake/` (originais mantidos no disco, fora do registry).
- **Pagodeiro** (GLB novo, roupa branca + platinado) cobre o slot dele nos Tribos Urbanas.
- **Pipeline**: Raul/Oakley/Cria RJ/Chave regerados na Mint com as referências de
  `references/funkeiros/` (o Raul agora tem franja açucarada + cordões; o Oakley tem o
  chapéu Medusa; o Cria RJ tem o cabelo zebrado platinado); Pagodeiro é novo; os 4
  restantes vieram do pack original. Nenhum GLB da Mint veio riggado — todos passaram
  por `tools/rig-from-donor.mjs` (esqueleto do mst + auto-skin), `optimize-tribos.mjs`
  e `retarget-glb.mjs` (11 clipes por personagem em `models/anims/<id>/`, validados com
  `check-clip.mjs`: 0 ossos faltantes, durações e root motion idênticos ao pack mixamo).
- Voz/round da facção: `manifest.json` local ganha chave `F` espelhando a dos Tribos
  (pack próprio de funk fica como follow-up; sem a chave o fallback já é gracioso).
- Bump de cache: `VERSION` 3.3.0 + import map do `index.astro`.

## [3.2.0] — 2026-08-02 *(publicada como `2.0.0-alpha.2`)*
### Mudado — viewmodel: o look final é CS 1.6 (escolha do dono)
- Medido frame a frame no vídeo de referência (aim_ak-colt): arma BAIXA (boca do cano a
  ~0,66H, abaixo da mira), flanco aparecendo, coronha inteira no canto inferior-direito.
  `VM_FOV_DEFAULT` 92→80, `recuoZ` 0,75→1,10, `nearX` 1,35→1,05, `tanH` 0,80→0,67,
  `VM_OFF` y −0,10→−0,23. O look Quake 4 (3.1.0) fica reproduzível por querystring —
  ver o bloco de comentário no `VM_FRAME` (vmattach.js). Cano continua exatamente
  paralelo à mira (`rotation.set(0,0,roll)`, checado em runtime nas 6 classes).

### Adicionado — Ferro Velho: cânion BECO OESTE (imagem-conceito do dono)
- O flanco oeste vira um cânion reto de z=+32 a z=-24: muros DUPLOS de carros (~5,6 m)
  contínuos, duas saídas laterais de 5,6 m pro miolo, placa suspensa "BECO OESTE" na
  boca sul e a bandeira W (agora 'BECO OESTE') no miolo do beco. Kill-switch `?beco=0`
  restaura o layout antigo. A*/waypoints e LOS spawn↔spawn verificados
  (`tools/eval/fv-verify.mjs`: 4 bandeiras alcançáveis dos 2 spawns nos dois modos).
- **Clima de fim de tarde**: sol mais baixo e quente (sombras longas), silhueta de
  FAVELA nova nos cartões de skyline do fundo norte, chão de barro úmido com poças de
  chuva espelhadas no vão do beco, e o capim alto sai do vão (barro limpo como na
  referência — o verde×ferrugem do BAR segue no resto do pátio).
- Harness novo: `public/fveval.html` + `tools/eval/fv-capture.mjs` (7 ângulos do mapa)
  e `tools/eval/fv-verify.mjs` (A*/LOS).

## [3.1.0] — 2026-08-01 *(publicada como `2.0.0-alpha.1`)*
### Corrigido — enquadramento do viewmodel no nível Quake 4 / UT / Halo
- **Look refeito** (refs do dono: Quake 4, Halo Infinite, UT): lente do VM 64°→92°,
  arma mais perto do olho (`recuoZ` 1,35→0,75), coronha CORTADA pela borda direita
  (`nearX` 0,80→1,35), `tanH` 0,46→0,80 (compensa a lente aberta puxando a arma pro
  centro), cano 12,5°→16,7° abaixo do eixo, e arma 10 cm mais alta (`VM_OFF` y
  −0,20→−0,10) pra coronha cruzar a borda direita dentro do quadro em vez de sumir
  por baixo. Cano continua exatamente paralelo à mira (`rotation.set(0,0,roll)`).
- **Bug do re-frame**: o `_vmFrame` rodava uma única vez ANTES da `vmCamera` existir —
  a trava de borda calculava com o fallback de 62° pra sempre e a lente real (e o
  `?vmfov=`) nunca afetavam o enquadramento. Agora há re-frame forçado após a criação
  da `vmCamera`.
- **Código morto removido**: `?vmlook=quake|halo|cs` (tunava o pipeline Tripo, inativo
  desde que o padrão é MINT_VM — os presets renderizavam idênticos).
- **5 knobs ao vivo** por querystring: `?vmfov= ?vmzmul= ?vmnearx= ?vmtanh= ?vmtanb=`
  (mais o `?vmoff=` que já existia).
- Harness novo: `tools/eval/vm-quake-capture.mjs` (máscara exata do VM via on/off da
  vmScene), `tools/eval/vm_quake_measure.py` (6 métricas do look) e
  `tools/eval/vm-quake-scen.mjs` (regressão: flash na boca, ADS, reload, look-down).

## [1.15.0] — 2026-07-20 (branch feat/evio-feel)
### Adicionado — feel ev.io
- **Movimento crocante**: aceleração 55/12 (era 42/8), atrito contínuo com parada
  suave, air control real no ar, landing dip proporcional ao impacto, bob de
  câmera escalonado pela velocidade
- **Recoil com retorno**: acumula por tiro e recupera suave (padrão por arma),
  em vez da subida permanente
- **Sway do viewmodel**: a arma fica defasada ao mouse (ev.io feel)
- **Indicador direcional de dano**: cunha vermelha na tela apontando a origem do
  tiro (ângulo relativo à câmera)
- **Contraste ACES**: hemi 1.05→0.82, sol 1.5→1.65 (mais estrutura sem perder o
  claro de Brasília)

### Infra
- `STUDIO_CONSTITUTION.md` (10 princípios) e `QUALITY.md` (barra ev.io mensurável)
- `studio benchmark` (FPS/p95/draw calls/tris numa partida real) e `studio validate`

## [1.14.0] — 2026-07-20
### Corrigido
- **Bots empunham de verdade**: idle agora é pose de empunhadura (frame de passagem do
  clipe de andar, pés juntos no chão — sem perna levantada "flutuando") e a cabeça
  sobe 2° em runtime (adeus "cabeça baixa")
- **Bots exploram o mapa todo**: direção de roam derivada do layout dos spawns (a troca
  P<->B tinha invertido o lado), 40% dos alvos são distantes, repick ao CHEGAR ao nó
  (não por tempo), e lane preferida por bot — o time se espalha
- **Strafe deslizante em combate**: juke lateral menor + bot fica em idle quando está
  quase parado (sem "andar no lugar")
- **Estátua A Justiça**: grafite "PERDEU, MANÉ" agora NO PEITO da estátua (medido por
  raycast), não flutuando ao lado
- **Palácio do Planalto**: assentado NO TOPO do plinto (antes afundava no chão)
- **Posters**: nas pontas cinzas dos Ministérios, grandes (DOLLYNHO, ET, Chupacabra,
  Saci e os demais memes da pasta public/posters)
- **Armas só no respawn**: fileira alinhada de 8 por spawn (snipers primeiro), sem
  scatter pelo mapa; bots não devoram a rack
- **Viewmodel 1ª pessoa**: mãos com dedos de 2 segmentos e palma mais fina
- **Cache de assets**: GLBs carregam com ?v=VERSION (sem versão velha presa no cache)

### Adicionado
- **Ônibus do DF gerado no Mint** (amarelinho de verdade, não caixas) atravessado no
  CENTRO da Esplanada como cover
- **Barraquinha de bebida gerada no Mint**: quiosque + guarda-sol grande + cadeiras de
  plástico + engradados (mini-bar de rua)
- **Zastava M92 e HK G3 gerados no Mint**: a M92 (AK curto iugoslavo, madeira +
  receiver preto) substitui a Type 56, e a G3 (battle rifle alemã, coronha oliva)
  entra no arsenal — ambas com sons próprios (takes PD do AK-47 e do 50 Cal)
- **Caixas Correios/SEDEX** no lugar das caixas "FRÁGIL TRETA" (que eram do outro mapa)

## [1.13.0] — 2026-07-20
### Corrigido
- **Bots "de skate/moonwalk"**: cadência das pernas agora segue a velocidade real do
  chão por clipe (refs medidos no harness: walk 0.79, run 1.92, crouch 0.83 m/s),
  escolha walk↔run por velocidade com histerese, e backpedal toca o clipe de andar
  revertido (recuar não é mais moonwalk)
- **Congresso invertido**: torres gêmeas agora atrás, cúpula do Senado à esquerda e
  tigela da Câmara à direita (vista cartão-postal a partir da Esplanada)
- **Palácio do Planalto "flutuando"**: plinto de pedra medido do footprint real do
  prédio, aterrando os pilotis
- **Vidros da Catedral**: vitral azul entre as costelas (perfil medido do modelo),
  em vez do cilindro atravessado na coroa
- **Posters flutuando**: colados na face real de cada Ministério (medida por bbox)
- **Mãos em 1ª pessoa**: mão do gatilho no cabo real da arma e mão de apoio no
  guarda-mão (derivado de len/gripZ de cada arma) — pistola não fica mais sem mão
- **Pop-in no seletor**: não aparece mais o personagem em blocos antes do GLB —
  o modelo anterior fica na tela até o novo chegar

### Adicionado
- **Ônibus quebrado do DF** ("amarelinho", pneu murcho, caído pro lado) como cover
  grande no meio da Esplanada + **barricada improvisada** (bloco, chapa, tábuas)
- **Estátua A Justiça v2**: bandeira do Brasil como faixa no peito (mesh) +
  grafite "PERDEU, MANÉ" pequeno no peito, como na referência do 8/1
- **Sons reais de armas em produção**: pack CC0/domínio público (gravações reais,
  qubodup/Freesound) commitado — AWP/snipers, AK, M16, LMG, escopeta, pistola, SMG
  e reload tocam de verdade no ar; o manifest local com sons do CS segue tendo
  prioridade em dev
- **Harness de eval** (tools/eval + public/*eval.html): captura headless de mapa,
  personagem, viewmodel e gameplay com telemetria — verificação local antes de mostrar

## [1.12.3] — 2026-07-18
### Corrigido
- **Modo de armas também filtra o mapa**: em SÓ PISTOLAS/FACA/AWP os pickups
  incompatíveis somem do chão (não só da mão do jogador)
- Home: RANKING/COMO JOGAR/CONFIG viraram botões laterais menores; dropdown
  de armas agora é custom com **ícones SVG das armas** (mesmo CSS do dropdown
  de mapa)

## [1.12.2] — 2026-07-18
### Mudado
- **Nick obrigatório** pra jogar: sem nome, o JOGAR não deixa passar (campo
  treme, fica vermelho e pede "DIGITE UM NICK PRIMEIRO!")

## [1.12.1] — 2026-07-18
### Adicionado
- **Modo de armas** (dropdown ao lado do mapa): TODAS / SÓ PISTOLAS (pistola +
  deagle nos pickups) / SÓ FACA (sem armas nem pickups) / SÓ AWP (sem pistola,
  pickups só de AWP) — afeta loadout inicial e quais pickups o jogador pode
  pegar com E (bots seguem no padrão AWP)

## [1.12.0] — 2026-07-18
### Adicionado
- **Arsenal completo**: AK-47, M4A1, MP5, Escopeta M3 e Deagle jogáveis
  (auto-fire com bloom, 8 pellets na M3, viewmodels próprios, sons reais da
  pasta `audio/weapons/`) além da AWP, pistola e faca
- **Captura com E** + hint `[E] PEGAR <ARMA>` (bots continuam pegando andando)
- **M mostra a seleção de personagem** do novo time antes de trocar de lado
- **Dropdown de mapas** na home (depois dos campos, antes do JOGAR)
- Mais obstáculos no Piscinão (pilares, bancos, boxes de chuveiro, lixeiras)
  e no Sítio (fardos de feno, trator, poço, bebedouro, cercas extras)

## [1.11.0] — 2026-07-18
### Adicionado
- **Mapa fy_pool_day "Piscinão da Treta"** (cherry-pick do PR #3 de
  [@daltonfontes](https://github.com/daltonfontes) 🎉) + registro de mapas
  (`js/maps.js`) e seletor MAPA no menu — estilo "full weapons" com 22
  pickups de arma no chão
- **Weapon drop**: morto larga a arma no chão (CS clássico); passar por cima
  pega + munição cheia — drops somem ao ser pegos, pickups do mapa respawnam
- **Dificuldade 1.5x**: precisão ×1.5 (c/ bônus de posição parada), reação e
  cadência dos bots 1.5× mais rápidas, dano 42→63; jogador com troca de arma
  e scope mais responsivos
- **Bots mais espertos**: caçam quem atirou neles mesmo sem ver o atacante
- **+2 personagens**: Jovem Místico (P — faixa, cristal, aura calibrada) e
  Coach Quântico (B — blazer, headset, "DESPROGRAME-SE"); roster 5×5, 4×4
  mantido em campo

## [1.10.0] — 2026-07-18
### Adicionado
- **Anti-trainer (servidor)**: consistência física no RPC — kills ≤ 45/round
  e ≥ 80s/round (impossível pra trainer de speed/autoshot), rate limit por IP
  via `submit_log` (60s + 200/dia), flags automáticas (3 = sai do ranking)
  — migration 009
- **Paginação no /ranking** (25/página) e view com limite de 500 jogadores
- **Ícones de marca reais** (simple-icons CC0) nos chips sociais
- URLs sociais auto-normalizadas (conserta links quebrados de dados antigos)
- `SECURITY.md`: modelo de segurança honesto + SQL de moderação

## [1.9.0] — 2026-07-18
### Adicionado
- **Tema terminal Y2K/Half-Life** no site: âmbar em fundo escuro, monospace,
  cantos retos, scanlines, tabelas e cards terminal (Layout + páginas)
- **Multi-redes sociais** (até 3) no card de perfil do menu, com extração
  automática de handle ao colar URL e validação — `players.socials` (jsonb,
  migration 008)
- **Chips de rede** (ícones X/GH/IG/in/TT/YT) no ranking e perfil em vez da URL crua
- **Personagem como fallback de ícone** no ranking e no perfil (charSvg
  compartilhado via `src/lib/charsvg.ts`)
- **Botões no HUD durante o jogo**: ⚙ configurações e 🔊/🔇 liga-desliga falas
  (só memes — vitória/UT/arma continuam), também nas configurações

## [1.8.1] — 2026-07-18
### Mudado
- Botões de login social removidos do menu (OAuth fica pra era multiplayer)
- Upload de foto agora fica **na tela principal**, visível quando a rede não é
  X/GitHub (esses puxam avatar sozinhos)
- Logo menor e mais pra cima no menu

## [1.8.0] — 2026-07-18
### Adicionado
- **Seletor de rede social** no menu (X, GitHub, Instagram, LinkedIn, TikTok,
  YouTube, site próprio) + handle — sem precisar de login; campo de usuário
  fica desabilitado até escolher a rede
- **Avatar do GitHub automático** (oficial, `github.com/handle.png`) além do X
- **Upload de foto sem login** (`POST /api/avatar`, validado por nick+token,
  resize 128×128 no servidor) — cobre Instagram/LinkedIn/TikTok, que não têm
  fetch público de avatar

### Mudado
- OAuth social passa a ser opcional/dormant (volta na era multiplayer)

## [1.7.6] — 2026-07-18
### Adicionado
- Mapa: nome da cidade sempre visível (tooltip amarelo permanente) e popup com
  **lista de jogadores + total por cidade** (via presence, cidades com 0
  partidas mas com jogadores também aparecem)

## [1.7.5] — 2026-07-18
### Corrigido
- Proporções do card de badge: cabeçalho compacto, grade 3×3 com margem real,
  skyline removida (colidia com a última linha de stats)

## [1.7.4] — 2026-07-18
### Adicionado
- **Mortes (deaths)** no ranking, perfil, painel local e badge (agora em grade
  3×3 com MORTES entre KILLS e HEADSHOTS)

## [1.7.3] — 2026-07-18
### Mudado
- Vitórias zeradas aparecem como "—" (não parece mais bug) no ranking, perfil,
  badge e painel local

## [1.7.2] — 2026-07-18
### Corrigido
- Submits rejeitados pelo rate limit de 90s (abandono + partida em seguida)
  agora entram numa fila local e são reenviados automaticamente — nenhuma
  partida se perde mais por janela de rate limit

## [1.7.1] — 2026-07-18
### Adicionado
- Placar geral no `/mapa`: total de jogadores, partidas e kills + barra de
  proporção % petistas × % bolsonaristas

## [1.7.0] — 2026-07-18
### Adicionado
- **Personagem como avatar**: sem foto/X, a badge usa o personagem escolhido no
  jogo (SVG por id) e mostra "joga de &lt;personagem&gt;" — `last_character`
  gravado por partida (rode o schema.sql pra criar a coluna)
- **NEUTRO**: empate de lados (1P × 1B) vira terceiro estado no card
- **Site imersivo**: páginas do Astro agora têm o fundo 3D do jogo (o mundo
  real orbitando, mesmo código do menu) com overlay escuro
- **Botões de canto** no menu do jogo: RANKING ↗ MAPA ↗ SOBRE ↗

### Mudado
- Redesign do card de badge: stat-cards arredondados, glow na cor do lado,
  skyline de Brasília no rodapé

## [1.6.3] — 2026-07-18
### Mudado
- "Abates" vira "kills" em toda a UI (placar, ranking, perfil, badge, docs)

## [1.6.2] — 2026-07-18
### Corrigido
- Heartbeat/submit usam o nick **registrado** na sessão (editar o nick no menu
  não quebra mais o token) e param de tentar após 403

## [1.6.1] — 2026-07-17
### Corrigido
- `submit-match` auto-recuperável: se a função do banco está desatualizada
  (sem p_seconds/p_rounds/p_team), grava o núcleo dos stats mesmo assim e
  responde com aviso pra rodar o schema.sql atual

## [1.6.0] — 2026-07-17
### Adicionado
- **Stats de abandono**: quem sai da partida no meio (botão sair ou fechar a
  aba) também entra no ranking — submit parcial ao sair + sendBeacon no unload
- **Mapa com histórico total** por cidade (partidas + rounds), não só 7 dias
- **Social link clicável** no perfil e no /ranking
- **Avatar automático do X/Twitter** via unavatar.io quando o social link é um
  handle do X (badge, perfil e ranking; fallback: inicial)
- city_daily agora soma rounds também (migration 005)

## [1.5.3] — 2026-07-17
### Corrigido
- Badge sem texto em produção: o binding nativo Linux do `resvg-js` ignorava
  fontes em buffer — render migrado pra `@resvg/resvg-wasm` (binário único
  embutido, determinístico em qualquer serverless)

## [1.5.2] — 2026-07-17
### Corrigido
- Links de perfil com `undefined` quando a view não tem `id` (fallback /u/nick)

## [1.5.1] — 2026-07-17
### Corrigido
- Falhas de envio pro ranking (função desatualizada, rate limit, token) eram
  engolidas em silêncio — agora aparecem na tela de fim de partida e no console

## [1.5.0] — 2026-07-17
### Mudado
- URL de perfil agora é canônica `/u/<id>/<nick>` (estável mesmo com troca de
  nick e pronta pra nicks duplicados no futuro); `/u/<nick>` redireciona (301)
- Badge aceita id ou nick (`/api/badge/<id>.png`)
- Leaderboard expõe `players.id` (migration 004)

## [1.4.3] — 2026-07-17
### Corrigido
- Tempo "0min" em partidas anteriores ao tracking: agora estima pelos rounds
  (`~Xh Ymin` = estimado, ~99s/round) na badge, perfil, /ranking e painel local

## [1.4.2] — 2026-07-17
### Corrigido
- Página `/mapa` quebrada: o Layout não tinha `<slot name="head"/>` — o CSS do
  Leaflet (e o JSON-LD da landing e as meta do perfil) eram descartados
- Tiles do mapa agora escuros (CARTO dark), combinando com o tema do site

## [1.4.1] — 2026-07-17
### Adicionado
- Avatar do usuário na badge compartilhável (círculo com anel na cor do time;
  fallback: inicial do nick) e no topo do perfil `/u/[nick]`

## [1.4.0] — 2026-07-17
### Adicionado
- **Tempo de jogo** por usuário (min/horas/dias): contado por partida no client
  e somado no ranking — aparece na badge compartilhável, no perfil `/u/[nick]`,
  na página `/ranking` e no painel local do jogo
- Badge agora tem 8 stats (entra TEMPO e ROUNDS)

## [1.3.1] — 2026-07-17
### Corrigido
- Badge de perfil renderizava texto como caixas (□□□): serverless da Vercel
  não tem fontes de sistema — render agora via `@resvg/resvg-js` com
  DejaVu Sans Bold embutida no bundle
- og:image do perfil era sobrescrita pela padrão do Layout (crawler pegava a
  imagem errada) — `ogImage` agora é prop do Layout e `/u/[nick]` usa a badge

## [1.3.0] — 2026-07-17
Fase 3: login social, avatar e mapa ao vivo.

### Adicionado
- Login com **Google, GitHub, LinkedIn e X** (auth própria) — botões no menu
  principal; avatar do provedor entra no perfil automaticamente
- **Upload de foto de perfil** (tela RANKING): redimensiona pra 128×128 no
  client e sobe pro bucket `avatars` com policy por dono
- **Mapa da treta** (`/mapa`): jogadores online agora + partidas por cidade
  nos últimos 7 dias, via Leaflet/OpenStreetMap. Geo aproximado (cidade) dos
  headers da Vercel — IP nunca é armazenado
- Heartbeat de presença a cada 30s durante o jogo (`/api/heartbeat`)
- `city_daily`: histórico agregado de partidas por cidade
- `GET /api/config`: entrega URL + anon key (públicas) pro client ligar OAuth

## [1.2.0] — 2026-07-17
Ranking global (Fase 2) — código completo, ativa ao configurar o servidor de ranking.

### Adicionado
- Stats novos por jogador: rounds jogados e partidas como Petista × Bolsonarista
- Página pública de perfil `/u/[nick]` com badge de stats compartilhável
  (PNG dinâmica em `/api/badge/[nick].png`, aparece no card ao postar o link)
- Página `/ranking` com o leaderboard global (top 100)
- Tela RANKING do jogo mostra o top 10 global sem sair do canvas, com links
  pro ranking completo e pro perfil
- Registro automático de nick no primeiro jogo (token UUID no navegador) e
  envio automático de stats ao fim de cada partida via `/api/*` (SSR, sem
  chave no client)

## [1.1.0] — 2026-07-17
O jogo agora é a rota principal (`/`), menu redesenhado e troca de time livre.

### Adicionado
- Troca de time a qualquer momento com **M** (respawn no outro lado + um bot
  deserta pro time oposto, mantendo o 4×4)
- Landing Astro com FAQ e SEO movida para `/sobre`

### Mudado
- Jogo movido de `/game/` para `/` — URL principal é o jogo
- Menu com botões menores em grid (nick e link social lado a lado)

## [1.0.2] — 2026-07-17
### Corrigido
- Pointer lock: sem ele, tiros/mouse/ESC eram ignorados em silêncio. Agora o
  jogo mostra "clique para ativar a mira" e qualquer clique re-tenta o lock.

## [1.0.1] — 2026-07-17
### Corrigido
- Arma travava inclinada ao trocar de arma no meio da recarga (reload dip
  resetado + decaimento de segurança).

## [1.0.0] — 2026-07-17
Primeira release pública.

### Incluído
- Jogo completo: FPS estilo CS 1.6 com AWP/pistola/faca, bots com IA, rounds,
  placar, radar, rádio de voz, multikills estilo UT e headshots
- 8 personagens satíricos originais (Petistas × Bolsonaristas), mapa
  awp_map brasileiro procedural, 100% vanilla JS + Three.js, zero build
- Site Astro (landing, personagens, como-jogar) + API routes SSR pro ranking
- Ranking local com nick + link social; schema do backend pronto (Fase 2)
- SEO/AEO: JSON-LD, sitemap, robots, llms.txt, og-image
