# `tools/eval/` — o arnês de medição

Este catálogo existe pra que ninguém precise abrir cada `.mjs` pra descobrir qual mede o quê —
e pra que os **geracionais aposentados** parem de ser reabertos por engano.

> **Regra deste diretório:** o que roda no CI e os arquivos `.md`/`.json`
> versionados são contrato. O resto é ferramenta de rodada — útil, mas
> descartável.

---

## 1. Portões (rodam no CI, reprovam PR)

Todos rodam em **Node puro**, sem Chrome, e terminam em segundos. Todos saem
com código 1 em falha crítica.

| Arquivo | O que mede | Artefato |
|---|---|---|
| `ctf-flag-alpha-check.mjs` | Bandeiras de objetivo do CTF (DEF-BANDEIRA-CTF-DESFIADO): mede no Game real o recorte transparente do desfiado (`clearRect`) contra o material do pano; exige 0 texels pretos, desfiado presente no pano neutro e nos brasões, e geometria/alvo do CTF preservados. Prova negativa na fonte (`ctf-flag-alpha-mutate.mjs`): uma cópia de `game.js` sem o `alphaTest` do pano, rodada via `--game-module`, reprova com texels pretos em toda bandeira. | `npm run eval:ctfbandeira` |
| `character-reload-clips-check.mjs` | Contrato de recarga da família: todo personagem fixado traz `reload_rifle` e `reload_pistol` no pacote do Studio — manifesto contra o pin, **todo** o inventário em bytes e SHA-256, e a animação realmente dentro do GLB. Cobertura incompleta nunca é verde: no CI o pacote ausente reprova, local sai 78 e só `--parcial` explícito sai 0 (impresso como PARCIAL). Lacuna só passa com exceção presa ao pin (`versao` + `manifestSha256`) e documentada no manifesto pinado e em `docs/studio-character-reload-contract.md`. O self-test roda os mutantes registrados na régua e exige diagnóstico por clipe quando o GLB é inverificável. | `npm run eval:reloadclips` |
| `weapon-passe-check.mjs`, `treta-passe-equip-check.mjs`, `passe-viewmodel-skin-check.mjs` | Níveis, direitos, imagens e exclusão da vitrine; textura de corpo (`patternAsset`) dentro de `PATTERN_TEXTURE_BUDGET` (≤15 artes, uma por skin do passe; lado ≤512 potência de 2, ≤128 KiB); equipamento com posse e catálogo do servidor simulados; pintura dos viewmodels M4/SCAR nos GLBs reais. Mutações verificam venda, orçamento de textura, validação e seleção. Não valida concessão no servidor nem a aparência no navegador. Teto de 400 KiB por imagem: `treta-skin-video-check.mjs`. | `npm run eval:weapon-passe` |
| `char-metal-check.mjs` | A corrente de ouro reflete ou só fica amarela? MET1: corpo sem a marca `csPbr` sai com o material e o shader de hoje. MET2: com a marca, metal e rugosidade vêm do arquivo. MET3: o metal reflete ao menos a luz ambiente, com ou sem céu no mapa, sem pegar a cor dela. `npm run eval:metaldocorpo` |
| `knife-steel-blade-check.mjs` | LAM0-LAM4: as 3 facas do passe (`steelBlade`) mantêm a lâmina no aço original. Pelo `_accept` real (1P, `knife-fp`) e pelo `weaponModel` real (3P, `knife-tp`): mapa e acabamento originais no material, máscara do cabo no shader, ≥95% da área clara do atlas (aço) fora da pintura e ≥99% da área escura (cabo) pintada, símbolo e letreiro só como gravação escura na lâmina, nenhuma marca no cabo (o polegar do 1P tapava 20-27% do letreiro no cabo). Verdade = atlas de cor do GLB lido com sharp. Mutantes `lamina-envelopada` (tira a máscara), `marcas-no-cabo` e `letreiro-branco` precisam reprovar. Não avalia o GLSL na GPU. | `npm run eval:weapon-passe` |
| `vm-enquadramento-placar-check.mjs` | FP parado (idle) cabe no quadro: placar assado por `vm-enquadramento-idle-check.mjs` (jogo real no navegador, máscara com sobrevarredura ×3, 26 armas sem pintura + pistol/ak/m4/scar pintadas, 16:9 e 3:2) medido sobre o vmconfig/GLBs atuais e re-julgado VERDE: arma dentro com margem (longas saem só por baixo/direita), tamanho são, braço ≤ 5× a pistola e pistola ancorada embaixo. Re-assar: `npm run eval:vm-enquadramento-idle -- --assar` (local, catálogo pago). O hash cobre também PISTOLS, CFG.len de cada arma e a pintura de cada célula. Cada célula exatamente uma vez. Mutantes goldframe-antigo, len-do-molde, outra-pintura, sem-pistola-pintada, celula-duplicada, pistola-longe. | `npm run eval:vm-enquadramento-placar` |
| `construtor-input-check.mjs` | Entradas de grade não esgotam memória nem travam a CLI; o handler real do editor preserva objetos ao editar campos. | `npm run eval:construtor-input` (incluído em `eval:mapjson`) |
| `ballistics-falloff-check.mjs` | Extremos e interpolação da queda de dano; mede jogador e ambas as IAs, com mutações da curva e da distância. | `npm run eval:ballistics-falloff` |
| `firing-cadence-check.mjs` | Cadência pelo _updatePlayer real; calendário, cooldown, teto por passo, entrada e interrupções, com mutantes. | `npm run eval:firing-cadence` |
| `recoil-contract-check.mjs` | Perfis históricos de #970; mede câmera, padrão e kick entregue ao viewmodel pelo disparo real. | `npm run eval:recoil-contract` |
| `tp-jump-ownership-check.mjs` | Salto interrompido: seleção real cancela ownership, recusa preserva ação e revive permite retorno; rigs reais em CPU, sem aceite visual. | `npm run eval:tpjumpownership` |
| `tp-identity-check.mjs` | Arma do bot e luva própria no TP: Game/GLBs reais em CPU, boot frio com latch, todas as partes da luva, recusa atômica e mutantes causais; sem aceite visual. | `npm run eval:tp-identity` |
| `ranking-home-status.mjs` | Estado real dos renderers da home: 38 casos entre loading/OFF/rede/vazio/sucesso e oito mutantes; DOM em Node, sem aceite visual. | `npm run eval:ranking-home-status` |
| `piscina-corners-check.mjs` | Suporte nos cantos, altura das rampas e fechamento oblíquo da junta fundo-rampa; self-test exige falhas semânticas com e sem batching. `--ref=<commit>` emite hashes e próximo RNG para comparação explícita entre versões no mesmo modo; o self-test não prova essa paridade. | `npm run eval:piscina-corners` |
| `invariants.mjs` | **O portão principal.** As invariantes permanentes: toda vez que o dono reporta um bug, ele vira uma invariante aqui e nunca mais volta. Regenera `vm_kick_sim.json` sozinho e LÊ `vm_mint_audit.json`. | `npm run eval:invariants` |
| `vm-mint-audit.mjs` | Enquadramento do viewmodel arma por arma, nos 26 GLBs reais. Mede a seção transversal perto de cada ponta em Z pra descobrir se a arma está de ré. | `vm_mint_audit.json` (**versionado — sem ele as invariantes VM1–VM6/VM9/VM10 viram PULADAS, que é portão verde por ausência de dado**) |
| `vm-kick-sim.mjs` | Coice do viewmodel: near plane + pitch em rajada. Prova que a coronha não atravessa a lente no pico. | `vm_kick_sim.json` |
| `duel-metrics-check.mjs` | BOT4 observa dano efetivo desde HP cheio, proteção, acerto fatal e cura; conserva a rajada final em diagnóstico e mata quatro mutantes. | `npm run eval:duel-metrics` |
| `camadas-check.mjs` | CM1-CM3: todo módulo de `public/js` tem uma camada em `camadas.json`, nenhum importa camada proibida nem usa a página onde não pode, e dívida paga sai da lista. `--mutantes` planta oito furos em memória; `--anota` regrava as dívidas. Decisão: `docs/adr/0009-camadas-do-jogo.md`. | `npm run eval:camadas` |
| `host-check.mjs` | HC1-HC5: o host vazio responde a tudo, o jogo só usa método do contrato, o host do site preenche o contrato inteiro e a página o carrega antes do `main.js`. Roda os próprios mutantes. Decisão: `docs/adr/0010-host.md`. | `npm run eval:host` |
| `host-browser-check.mjs` | HB1-HB6: joga partidas inteiras no navegador com o host do site, sem host e com a rede bloqueada, com `host-site.js` fora do ar e com a medição recusada. `--grava=<arquivo>` guarda os eventos da partida para comparar versões. | `npm run eval:host:browser` |
| `botsim.mjs` | Navegação dos bots: 60 s × 5 mapas com sementes fixas. Roda a classe `Game` de verdade com os mapas de verdade. | `npm run eval:bots` |
| `partida-independente-check.mjs` | SR1-SR3: com a mesma semente de regra (`sorteio` do `Game`), mudar o sorteio visual não muda a partida em rodadas, CTF, Javaporcos, Flávio e com um jogador roteirizado. Usa `lib/partida.mjs`. Mutantes: `fluxo-unico`, `um-sorteio-vaza`, `semente-morta`, `partida-parada`. Só cobre a regra que roda nesses cenários. | `npm run eval:partida-independente` |
| `partida-contra.mjs` | O refactor joga a mesma partida? Roda partidas semeadas no commit de base e na árvore atual e exige resultado idêntico; lista a linha mudada (posta, trocada ou apagada) que não rodou inteira e sai 78. Base sem `sorteio` sai 2. Mede a regra e o que o HUD e o radar mostram (`lib/tela.mjs`); CSS, efeito 3D, arma na mão e câmera pedem captura. | `npm run eval:partida-contra -- --base=origin/staging [--mapas=todos]` |
| `hud-partida-check.mjs` | HP1-HP3: o `main.js` entrega o `montaHud` ao Game, a partida sem HUD (servidor) joga até o fim da rodada sem escrever na tela, e a partida com HUD escreve. Mutantes: `main-sem-hud`, `sem-vazio`. |
| `partida-contra-check.mjs` | PC0-PC11: a comparação não julga contra base sem `sorteio`, acusa 0,1% de dano, placar errado e mudança na tela (barra, radar, texto de um quadro, controles de toque), ignora sorteio visual e avisa a linha que não rodou inteira ou foi apagada. Mutantes: `base-qualquer`, `hash-cego`, `lista-cheia`, `lista-vazia`, `linha-pelo-comeco`, `so-o-lado-novo`, `sem-placar`, `sem-tela`, `sem-radar`, `so-amostras`, `sem-dedo`, `sem-barra`. | `npm run eval:partida-contra:prova` |
| `eventos-partida-check.mjs` | EP1-EP4: o `aoEvento` do `Game` conta o mesmo, e na mesma ordem, que se descobre trocando os métodos privados como o servidor faz; escutar não muda a partida; todo tipo do contrato aconteceu; nada mudou no estado de um quadro para o outro sem aviso. `--mutantes` apaga cada `avisa` do `game.js`, um por vez, e muda a hora de quatro. Contrato: `docs/docs/eventos-da-partida.md`. | `npm run eval:eventos-partida` |
| `bots-01b-olho-check.mjs` | Olho físico do jogador em aquisição, LOS, faca e mira NN: muro com jogador agachado, câmera alta/baixa e stubs externos. Entra em fast e deploy. Mutação causal: `--mutante=camera` deve reprovar as cláusulas geométricas. | `npm run eval:bot-olho` |
| `bots-01-ceu-check.mjs` | Mira e tiros contra a geometria do alvo em Lajes e Escadão, com controles de desnível e vistas primeira/terceira pessoa. Entra em deploy; mede todos os ticks e guarda só amostras diagnósticas. Mutação causal: `--mutante=camera`. | `npm run eval:bot-ceu` |
| `release-check.mjs` | Release usa o nome CSBR e as notas nativas do GitHub, que preservam PRs e contribuidores. | `npm run eval:release` |
| `error-provenance-check.mjs` | Preserva erro externo no console/banco sem atribuí-lo ao jogo ou abrir issue automática. | `npm run eval:error-origin` |
| `shader-budget-check.mjs` | Deriva do GLB real o orçamento de varyings da urna e protege fog/triplanar no piso WebGL1. | `npm run eval:shaderbudget` |
| `lajes-cache-check.mjs` | Duas builds reais de Lajes: paridade dos buffers e da sequência RNG, colisores, navegação e oclusores; 49 geometrias compartilhadas nas 9162 caixas, descarte único e isolamento entre builds. | `npm run eval:lajes-cache` |
| `map-rotation-check.mjs` | Sugestão inicial de mapa: link manda, escolha do carrossel fica, e quem não escolhe roda pelos 5 mapas. | `npm run eval:maprotate` |
| `glb-peso-check.mjs` | GLB grande sem referência não entra em public/: todo .glb >10 MB precisa do stem citado em código/config tracked; mutante `bruto` planta 11 MB falso. Compra: os 162 MB de GLB PBR cru da Mint em `props/{caixa_dagua,trave_futebol,favela_house}/` sem nenhuma referência. | `npm run eval:glbpeso` |
| `rig-census.mjs` | Censo de deformação de skin dos 74 corpos + 26 skins: skinning CPU (porte do teste de pose do Studio, PR #4) em 5 poses sintéticas + os clipes que o jogo roda (corpo: `anims/<id>.glb`→mixamo; skin: embutidos) em 8 instantes; alongamento de aresta/costas/mãos/costura. Tetos congelados por sha (`rig-census-tetos.json`) que só descem; GLB novo ou sha trocado no estrito 3,5×/2,5× (id legado que já passava do estrito usa o próprio teto); teto cravado nos bytes. Mutantes `teto-subiu`, `glb-novo-sem-teto-frouxo`, `pesos-trocados`, `clipe-ignorado`, `legado-reparado`. Compra: nada cobria alongamento de corpo inteiro das skins — o `eval:select` só sobe corpos e o `eval:pesos-braco-perna` (PR #1265) só o vazamento braço→perna. | `npm run eval:rig-census` |
| `asset-rev-check.mjs` | Revisão por ARQUIVO dos binários pesados de `/models` e `/audio`: mapa `data/assetver.js` em dia com o disco, nenhum consumidor montando `?v=${VERSION}` na mão, bump de release que não mexe no asset não muda a URL, 1 byte trocado muda só a rev daquele arquivo, asset fora do mapa cai no fallback de VERSION, e `assetUrl()` devolve para toda entrada do mapa a revisão dela. Mutantes `versao-crua`, `rev-ignorada`, `manifesto-cru`, `mapa-defasado` e `helper-desviado`. Compra: `/models` é immutable por 1 ano e a query era a VERSION, então todo release rebaixava o acervo inteiro — centenas de MB na WebView do app de loja, que não tem service worker. | `npm run eval:assetrev` |
| `perfil-mobile-check.mjs` | Perfil mobile de qualidade (lane glm/peso): degrau inicial sem SSAO, sombra baixa, DPR ≤0,6 e mato ≤0,5; teto de textura min(1024, MAX_TEXTURE_SIZE); cadência de 60 FPS no jogo e 30 FPS no menu; degrau recuperado após reload. Cinco mutantes cobrem início, textura, memória, cadência e marcador automático. | `npm run eval:perfilmobile` |
| `perfil-mobile-browser.mjs` | Integração real em Chrome Android emulado a 780×360: migra o `low` automático antigo, cobra DPR 0,6, 30/60 FPS por contexto, orçamento de efeitos, restauração do degrau após reload e precedência de uma escolha manual. | `npm run eval:perfilmobile:browser` |
| `qa-mobile-check.mjs` | Harness de QA mobile (`public/js/qa-mobile.js`) medido em Chrome Android emulado numa partida viva: relatório completo com FPS p50/p5, degrau da escada, DPR, draw calls e triângulos por quadro (QAM1); prova de que o roteiro de 20 s MEXEU no jogo — munição caiu pelo gatilho de toque e a câmera girou (QAM2); zero erro de JS (QAM3); e custo zero, com a mesma partida sem `?qa=mobile` nunca baixando o arquivo nem publicando relatório (QAM4). Mutante `roteiro-mudo` cala o dispatch de toque e tem que acender QAM2. | `npm run eval:qamobile` |
| `hud-celular-check.mjs` | O HUD do celular cabe na tela: em três aparelhos deitados e no pior caso, nada cobre nada, o que fica aceso ocupa pouco, a área da mira está livre, ação é ícone de 44 px ou mais, a figura da arma aparece uma vez e a tabela de pontos mostra oito por time sem botão por cima. Mutantes `dinheiro-no-placar`, `radar-grande`, `nomes-de-volta`, `aviso-na-mira`, `botao-pequeno`, `palavra-no-botao`, `arma-repetida`, `botao-na-tabela`, `placar-na-tabela`, `linha-alta` e `dica-de-teclado`. | `npm run eval:hudcelular` |
| `vm-luz-mao-check.mjs` | A mão de 1ª pessoa recebe a luz da cena? LM1 material da mão sem luz própria e com o mesmo fator em todo time e rig; LM2 fator na faixa medida por foto; LM3 mão reserva (`arms.glb` real, que vem acesa por dentro) apagada, fosca e na cor da luva do time; LM4 vitrine da loja com a cor cheia; LM5 alta e baixa iguais. | `npm run eval:vm-luz-mao` |
| `toque-controles-check.mjs` | O dedo consegue jogar: os 3 slots de arma mostram o render real da arma carregada (eram glifos), 300 px de arrasto giram ≥100° com meia-volta em ≤480 px (eram 41° e 1309 px), e arrastar a partir do ATIRA mira sem soltar o tiro. Mutantes `glifo-cru`, `mira-lenta` e `gatilho-mudo`. | `npm run eval:toquecontroles` |
| `emote-partida-check.mjs` | Dançar dentro da partida: T abre a roda com a composição exata dos 8 passos procedurais e 8 de captura; dígito e Shift+dígito tocam no corpo 3P, guardam a arma e tiram a câmera da 1ª; andar e morrer cancelam; ESC fecha; a câmera afasta; a porta de produção permanece fechada. 7 cláusulas, 10 mutantes. | `npm run eval:emotepartida` |
| `pose-verdade.mjs` + `../video-pose.py` | Pipeline de dança por vídeo: extrai direção de osso com MediaPipe e mede o erro contra uma animação que o jogo já tem. NÃO entra no check:fast (precisa de Python e do modelo .task baixado). O que ele provou e o que ainda não prova: docs/CAPTURA-VIDEO.md. | `node tools/eval/pose-verdade.mjs` |
| `emotes-check.mjs` | Dança brasileira no lobby: catálogo com origem citada, cada passo move o corpo com a assinatura que promete (passinho é de pé, frevo agacha, gesto é de braço), a MESMA coreografia sai na mesma direção em corpos diferentes — inclusive nos que não têm clipes próprios —, o corpo volta ao normal ao parar, `emotes.js` fica fora do grafo estático do boot e dano/morte cancelam a dança. 6 cláusulas, 5 mutantes. | `npm run eval:emotes` |
| `emotes-mocap-check.mjs` | Emotes de captura (capoeira, breakdance, gestos): pack único `emotes-mocap.glb` baixado só no primeiro emote de clipe, clipe de corpo inteiro retargetado por corpo (pés no chão do idle em Capitão e Gotinha, coluna a 4,7° do idle), quadril dentro da cápsula de 0,38 m (o mesmo literal da colisão do `game.js`), arma guardada, parar/dano/morte cancelam, laço × uma vez, LOD≥2 com reserva procedural, ressincronia de fase sem reiniciar, descriptor exato compartilhado por lobby/partida e wire v9 congelado nos 8 IDs publicados. 16 cláusulas, 8 mutantes (`emote-mocap-mudo`, `arma-visivel-no-emote`, `emote-nao-cancela`, `id-renumerado`, `quadril-fora-da-capsula`, `rotacao-local`, `lobby-sem-clipe`, `travessao-no-titulo`). | `npm run eval:emotes-mocap` |
| `emotes-mocap-roster.mjs` | Os 8 emotes de captura nos 74 corpos e 25 skins aprovadas, pelo runtime real com skinning na CPU em 16 instantes por clipe: piso, flutuação, pé no ar, cápsula e estica contra o pior clipe de jogo e contra o clipe assado por corpo (congelado em `emotes-mocap-roster-ref.json`). Os resíduos ficam travados e só descem. `--assado=<legacy-out>` mede também a fidelidade; `--glbchars=<arquivo>` mede outra revisão. 4 mutantes (`rotacao-local`, `capsula-aberta`, `sem-contato`, `curl-ignorado`). | `npm run eval:emotes-roster` |
| `guarda-mao-check.mjs` | Mão de apoio em 3ª pessoa: GM1 alvo colado na face inferior do guarda-mão, GM2 longe do carregador, GM3 dentro do trecho lido em `guarda-mao-ref.json`, GM4 palma chega ao alvo depois do IK. Mede o alvo que o personagem montado usa, em todas as armas longas e 4 corpos. `--elenco [idle\|walk\|run\|crouch]` conta quem não alcança; não reprova. Confere também a tabela de `tools/gen-foregrips.mjs`. Não mede dedos nem a rotação do pulso. | `npm run eval:tpguardamao` |
| `cotovelo-3p-check.mjs` | Cotovelo em 3ª pessoa: CT1 aponta para baixo e para fora, CT2 dobra para o lado do clipe sem ficar reto, CT3 não salta entre quadros, CT4 palma chega ao alvo, CT5 arma não treme correndo (teto do PS6 da postura). Compara cada quadro com o clipe sem IK, em 3 armas, nos 4 corpos de referência e em toda skin aprovada com `gripProfile`. `--corpos=<id>+<skin>` cobra outros; `--elenco` mede todos os corpos, skins e armas longas e não reprova. Não mede dedos nem rotação da mão. 9 mutantes. | `npm run eval:tpcotovelo` |
| `quadril-180-check.mjs` | O corpo que passa por ±180° fica torto? O mesmo roteiro de giro, nos 4 corpos de referência, saindo de rumos diferentes: QD1 atraso do quadril e QD2 ângulo do cano iguais quadro a quadro, QD3 o atraso ainda existe e alcança (limiares do AN9). Não mede o giro na partida. | `npm run eval:tpquadril180` |
| `authored-transition-check.mjs` | As animações da primeira pessoa terminam na pose de espera? Fila de clipes, troca de arma, granada e divisão braço e peça, com esqueleto sintético. A granada na espera não estica o braço esquerdo, e o arremesso parte dela sem salto. | `npm run eval:authored-transition:poses` |
| `porte-3p-check.mjs` | O mandrake segura a AK como nas pranchas? Monta o corpo em node e mede arma presa na mão, cano parado, correndo e recarregando, olho na mira, dedo no gatilho, pente na mão, polegar fora da arma, tronco de frente e coronha no ombro na mira, tiro sem atraso, a arma à vista na câmera de quem joga e, na corrida, corpo sem salto, ombros soltos e cotovelo fora do colete, e, na recarga, tronco reto, pente velho no chão, coronha no ombro, cotovelo aberto, mão e pente à vista e joelho dobrado (PT1 a PT38); PT39 cobra a arma erguida no corpo remoto e PT40, a mira agachado. PT27 cobra que a postura nasce ligada e `?porte=0` a desliga. Não julga a pose: isso é foto e crítico cego. | `npm run eval:tpporte` |
| `lobby-pisca-check.mjs` | O personagem do lobby pisca? LP1 mede, quadro a quadro, a 60 e a 120 Hz, quanto mãos, antebraços e arma andam na vitrine (`opts.preview`). Existe porque a `lobby-arma-mao-check` olha a cada 0,5 s e não via um salto de um quadro. Não mede a troca do canvas pelo retrato: isso é `tests/character-preview-media.test.mjs`. | `npm run eval:lobbypisca` |
| `porte-curto-check.mjs` | Pistola, faca e granada têm dono na mão do mandrake? PC1 a PC6 medem as duas mãos na pistola, a corrida, a mira na altura do olho, a troca do pente, os pixels da arma na câmera de quem joga e o salto entre quadros; PC7 confere que nada disso desce no boot; FA1 a FA5 o cabo da faca, a guarda e o golpe; GR1 a GR3 a granada equipada, guardada e arremessada pelas funções do jogo; GR4 os pixels dela na câmera de quem joga. | `npm run eval:portecurto` |
| `troca3p-check.mjs` | Trocar de arma em 3ª pessoa tem mão? Monta o `Game`, o `Netcode` e os corpos reais, troca pelas funções do jogo e lê cada quadro: TR1 onde está a mão quando a arma some e aparece; TR2 salto entre quadros; TR3 a arma presa na mão; TR4 pronta quando o tiro libera; TR5 a nova só sobe; TR6 a passada continua; TR7 mudar de ideia; TR8 o corpo de outro jogador; TR9 granada; TR10 troca no meio da recarga. `--mede` imprime o pior caso de cada uma e `--caso=<corpo>` mede um só. Não julga se o gesto é bonito: isso é vídeo. | `npm run eval:troca3p` |
| `char-near-rim-check.mjs` | A borda do personagem: até 5 m não tem a cor da facção (RIM1), não some (RIM2) e segue a luz do lugar (RIM4) e a pintura (RIM5); de 10 m em diante não perde luz nem a cor da facção (RIM3); até 10 m só acende no contorno, não em dobra fina nem em face plana (RIM6). Resolve o shader entregue ao three, em alta e baixa. `npm run eval:bordaperto` |
| `braco-colete-check.mjs` | O braço que segura a arma entra no tronco ou no colete? Mede a malha com pele (`lib/braco-no-tronco.mjs`), não o osso: BC1 fundo e área dentro da casca, BC2 a pele solta, BC3 a grossura do ombro, BC4 a mão que não pode sair do lugar e BC5 o cotovelo que não pode saltar. `--mede` mostra cena por cena, `--referencia` mede o golpe de faca de onde saem os cortes e `--corpo=` aponta para outro personagem. | `npm run eval:bracocolete` |
| `porte-longas-check.mjs` | Cada arma longa no ombro do mandrake, como os outros o veem? AL1 e AL2 põem o olho na linha de visada e o rosto na arma, sem a luneta entrar nele; AL3 a coronha no ombro, AL4 as mãos na arma, AL5 o corpo remoto, AL6 o tiro em movimento, AL7 o porte baixo, AL8 a recarga, AL9 cobra leitura nova quando o GLB muda, AL10 o carregador daquela arma saindo inteiro, AL11 a mão esquerda nele, com o braço por fora do peito (`lib/porte-pente-medido.mjs`), e AL12 a UZI e a M92 na tela de quem corre com elas (`lib/quem-joga.mjs`). Limiares nas pranchas `mandrake-sniper-*` e em PT4, PT11, PT15, PT23 e PT28. A AK está em `porte-3p-check.mjs`. Não mede o pente na recarga, que só sai da arma na AK. | `npm run eval:portelongas` |
| `porte-elenco-check.mjs` | A postura do mandrake serve em outro corpo? Para cada nome de `ELENCO`, com a AK: EL1 coronha no ombro na medida do braço, EL2 rosto na arma, sem focinho dentro dela, EL3 as mãos parado, correndo e mirando, EL4 a recarga, EL5 a malha da mão como veio, EL6 quem está fora da lista sem postura, EL7 a arma baixa por fora do tronco, EL8 o focinho do lobisomem erguido, EL9 o punho no meio da palma, EL10 o braço fora do tronco, com os corpos que ainda passam do corte em `AINDA_ENTRA`. Com `--busca='?porte=1234t'` mede quem ainda não entrou. | `npm run eval:porteelenco` |
| `character-smooth-normals-check.mjs` | O corpo do elenco parece feito de cacos? NL1: arestas dobradas até 90° com os dois lados da normal a mais de 20° ficam abaixo de 1%. NL2: o arquivo é a própria saída de `smooth-normals.mjs --crease 120`. `--medir` lista corpo a corpo. `npm run eval:normaislisas` |
| `lobby-pegada-check.mjs` | A vitrine do lobby usa a pegada do jogo? LG1 a LG4 medem dedos, polegar, indicador e o giro da arma na mão; LG5 compara os pixels da arma com os de hoje na câmera do lobby; LG6 cobra que nada salte desde o primeiro quadro. A bancada é `lib/porte-corpo.mjs`. | `npm run eval:lobbypegada` |
| `tp-anim3p-check.mjs` | O corpo em 3ª pessoa denuncia o que faz: fallback procedural leva a mão ao pente e mergulha o tronco; com o pack, a recarga toca um único clipe autoral sem travar as pernas. Também mede inclinação lateral, reação a tiro, recuo agachado, pose de voo e pouso, atraso do quadril, LOD, fiação jogador 3P + bots e o manifesto de fallbacks. 13 cláusulas, 13 mutantes. Elenco e armas saem de um sorteio com semente fixa; `--semente=N` troca. | `npm run eval:tpanim3p` |
| `mapas-sob-demanda-check.mjs` | Mapas sob demanda (lane glm/peso): nenhum módulo de ARENA no grafo estático do boot (import() dinâmico não conta); contrato de `carregaMapa` (instala build, memoiza, resolve alias) e conferência registro×módulo que rejeita metadado divergente. Mutantes `estatico` e `registro`. Entra no check:fast junto com a fiação do main.js. | `npm run eval:mapasobdemanda` |
| `vm-detalhe-check.mjs` | Rebite, parafuso, pino e caixa das cinco armas da prancha cabem e encostam? DT1 até 2 mil triângulos a mais por arma, contra o censo dos GLB servidos; DT2 peça na chapa, em face virada para qualquer lado, no osso certo; DT3 cano de oito lados arredonda e chapa plana não muda; DT4 nenhum ladrilho novo; DT5 consumidor real, e no celular só as peças; DT6 quina larga, com gasto fino e em manchas, só nas cinco; DT7 a quina da peça pequena não cobre a cabeça do rebite. `--censo=<pasta>` refaz `vm-detalhe-censo.json`. | `npm run eval:vm-detalhe` |
| `vm-kit-check.mjs` | As onze armas pagas sem textura recebem o kit de materiais? KM1 tabela cobre o corpo inteiro, contra o censo dos GLB servidos; KM2 memória de textura por arma na mão (alta e baixa); KM3 cano redondo, canto vivo e gasto só na quina para fora; KM4 sombra no encontro das peças; KM5 trecho dentro do shader real; KM6 carregador real aplica, com ladrilho leve na baixa; KM7 o preparo cede a vez por tempo gasto; KM8 a limpeza de cor não pinta por cima do kit; KM9 o metal não devolve o azul do céu, o brilho fica no topo e a akm é marrom escura. `--censo=<pasta>` refaz o censo. | `npm run eval:vm-kit` |
| `meshopt-vm-check.mjs` | O GLB meshopt publicado é o que o manifest registra: sha256, container GLB (magic), EXT_meshopt requerida e CARGA com MeshoptDecoder; mutante `troca-byte`. Compra: o 1º conversor explodiu o viewmodel em .bin externo e nenhuma régua olhava o container. | `npm run eval:meshoptvm` |
| `vm-meshopt-ab.mjs` | A/B visual de viewmodel por arma na página `public/vm-meshopt-eval.html` (pose de bind, câmera exportada do GLB). VIÉS CONHECIDO: sob SwiftShader a captura dá 25% de falso positivo (A/A mediu); use em GPU real ou confira com o jogo. | `node tools/eval/vm-meshopt-ab.mjs` |
| `convida-amigos-check.mjs` | Modal de convite: seis plataformas, links de mensagem, cópia antes de abrir, Web Share exercitado, isolamento de `?ui=v3` e busca por e-mail degradável sem a migration 070; mutantes cobrem cada fronteira. | `npm run eval:convidaamigos` |
| `placar-amigo-check.mjs` | +AMIGO no placar Treta Pop: UUID de gente limpa pid velho de bot, legado não ganha controle, pedido usa a sessão real e erros honestos; cabeçalho e linha com as mesmas colunas quando o ping está escondido; mutantes cobrem botão, pid, clique, kill-switch, validação e o cabeçalho do ping. | `npm run eval:placaramigo` |
| `../gen-arch.mjs` | (fora deste diretório) Gera e valida o `ARCH.md`. `--check` reprova se estiver desatualizado. | `npm run arch` |

## 2. Documentos — leitura, não execução

| Arquivo | O que é |
|---|---|
| `ARCH.md` | **GERADO.** Índice do `game.js` por linha + tabela de conflito (quem pode editar qual região). O bloco entre `BEGIN:GERADO` e `END:GERADO` **não se edita à mão** — rode `npm run arch`. O texto fora dos marcadores é conhecimento humano e é preservado. |
| `BAR-CONSISTENCIA.md` | **A régua vigente.** 25 critérios de consistência e flow. Tem **precedência** sobre a `BAR.md`. |
| `BAR.md` | A régua de fidelidade visual (CS2/Valorant, o que é alcançável em Three.js r160, como os lugares brasileiros realmente são). |
| `RUBRIC.md` | Rubrica de avaliação usada pelos críticos do gauntlet. |
| `BASELINE-v2.json` | Baseline numérico da v2, pra comparação A/B. |

## 3. Verificadores de mapa, modo e UI

TRETA: `npm run eval:treta-rewards` valida fila, saldo e dedup por conta com três mutações. `npm run eval:treta-skins` valida os arquivos reais, pesos, clipes e duas
mutações. `npm run eval:treta-video` confere os vídeos de hover das skins (webm VP9, mp4 H.264, poster, até 400 KB) com quatro
mutações; `npm run eval:treta-video-hover` (browser, `BASE=` explícito) mede que nenhum vídeo baixa no boot, que o hover, o foco por teclado
e o primeiro toque tocam o vídeo e que prefers-reduced-motion não baixa nada, com três mutações. `npm run eval:treta-classic` mede o giro/reveal da moeda Saci no loader
do jogo e duas mutações. `treta-integration-browser.mjs` roda compra/equipamento,
recarga e SP/MP no Astro/API/Supabase locais, com contas e saldo temporários.
Use `--backend=<lane> --env=<JSON privado> --fotos=<pasta de evidência>`; a régua
recusa DB/site remoto e restaura catálogo/contas no finally. Aprovação no manifest
é uma fixture explícita dessa QA; os GLBs são os reais. Não prova pagamento real.

| Arquivo | O que mede |
|---|---|
| `map-check.mjs` | Geometria do mapa: colisores, spawns, alcançabilidade. |
| `probe-grafite.mjs` | Sonda descartável da passada viva de grafite: abre `mapview?grafite=vivo` e despeja âncoras (com `__grafiteDebug`), contadores de recusa e superfícies por mapa. Diagnóstico, não é régua. |
| `invasao-morro-check.mjs` | Invasão do Morro: malha dos robôs, bases sem visada, nenhuma linha de tiro acima de 85 m, tempo das três rotas e da QUADRA, armas no chão e por rota, colisor com face desenhada, chão igual ao desenho, degrau e rampa, corpo andando as três rotas nos dois sentidos, anel de captura livre, nomes que cabem no celular, peso, nenhum lugar sem volta, quanto do mapa vê cada base, mapa parado na oficina e as três subidas usadas. `npm run eval:invasao_morro` inclui todos os mutantes. |
| `invasao-moveis-colisao-check.mjs` | Sonda cobertura de tiro dos sacos e apoio sobre os tijolos na geometria real; restaura cada regressão como mutante. Integrado em `npm run eval:invasao_morro`. |
| `invasao-moveis-sorte-check.mjs` | Confere sementes por posição e variação geométrica dos móveis no mapa real; mutante de semente constante. Integrado em `npm run eval:invasao_morro`. |
| `invasao-moveis-despacho-check.mjs` | Confere tipos, precedência e argumentos no despacho real aos móveis e às peças legadas, com mutantes para cada contrato. Integrado em `npm run eval:invasao_morro`. |
| `invasao-moveis-visual-check.mjs` | Chrome: pixels escuros e presença de barro na pilha em câmera fixa contra recorte da prova de staging; mutantes restauram a trama anterior ou apagam o detalhe. `--fotos` salva captura e máscaras. | `npm run eval:invasao_moveis_visual` |
| `invasao-morro-partidas.mjs` | Robôs iguais dos dois lados na Invasão do Morro, com metade das partidas trocando as bases: quem ganha, por onde passa, onde morre, posse das bandeiras e robô parado, com margem de erro. `--modo=rodadas` ou `ctf`. |
| `lisboa-check.mjs` | Rossio de Lisboa: navegação entre bases e bandeiras, bases sem visada, linhas livres acima de 120 m, distância das duas bases até as bandeiras, armas no chão e por rota, colisor com face desenhada, chão igual ao desenho, escadas andáveis, anel de captura livre, nomes que cabem no celular, orçamento de malhas e triângulos com as peças vestidas, procedência de todo arquivo gerado, onda da calçada no shader e parede sem furo. `npm run eval:lisboa_rossio` inclui todos os mutantes. |
| `brasilia-hd-check.mjs` | Praça dos Três Poderes HD em cinza: peças contra a maquete da planta A (`brasilia-hd-maquete.json`), navegação, comprimento das três rotas, bases sem visada, escadas e trincheira andáveis, chão das cavas igual ao desenho, maior visada, armas por rota, colisor com face desenhada, orçamento, parte do caminho até as bandeiras fora da rota do centro, linhas livres acima de 120 m, mastros sob o teto, cinco bandeiras fora do eixo da praça, anel de captura livre, duas entradas por bandeira, nomes que cabem no celular, vista da praça para os prédios sem cerca de muros rua sem cobertura solta, mata do fundo sem furo no horizonte, céu atrasado que não troca o reflexo da partida, morros sempre atrás da mata, cerca viva em cima do colisor dela, grama e broto rentes ao chão e à cerca e luz do céu assada com a praça de hoje (`npm run gen:brasilia-ceu` refaz) e materiais da praça montada sem remendo dobrado nas três horas, palmeira com tronco no colisor e copa presa na coroa, e mata do fundo virada para a câmera e acesa à noite e calçada de pedra miúda, de junta fina e com giro próprio em cada pano, e sombra com terra em volta de toda base pousada na calçada, asfalto até a guia, soleira na trincheira, anel de captura fora do buraco e barreira sem dobra riscada. `npm run eval:brasilia_hd` roda também todos os mutantes; `brasilia-hd-maquete.mjs` refaz o gabarito a partir do GLB da maquete. |
| `mode-check.mjs` | Rounds × CTF: o modo abre e termina em todos os mapas. |
| `ctf-verify.mjs` | Bandeiras alcançáveis a partir dos dois spawns. |
| `fv-verify.mjs` | Específico do Ferro Velho (A*/waypoints/LOS com o cânion BECO OESTE). |
| `pickup-check.mjs` | Itens coletáveis: posição e alcance. |
| `ui-check.mjs` | Elementos de HUD presentes e legíveis. |
| `mat-check.mjs` | Materiais: nada preto chapado, nada estourado. `npm run eval:mat` |
| `bot-routes.mjs`, `botdiag.mjs`, `bot-moving-loops.mjs` | Diagnóstico de rota e de estado dos bots. `npm run eval:bot-moving-loops` prova o detector; `SIM_MOVING_LOOPS=1 SIM_SEEDS=12345 node tools/eval/botsim.mjs 60 praca_poderes` imprime candidatos e contexto do alvo em stderr. `target.sampleShare` mede cobertura, `switches` conta trocas, e `travel`/`centerOffset` só aparecem com o mesmo alvo em toda a janela; isto não serve como aceite visual/MP. |
| `stance-speed.mjs` | Velocidade por postura (andar/correr/agachar). |
| `pulo-tiro-recarga-check.mjs` | Os 3 bugs de gameplay de 01/10/2026: (A) tiro no pulo tem piso ADITIVO de imprecisão — a AWP de luneta no ar não é laser (mesma `aberturaCone` do cliente e do nó MP), semente por tiro; (B) pulo agachado não corre no ar (mesma altura, distância ≤ pulo em pé); (C) gatilho preso/clique não rearma recarga vencendo — o pente vazio volta a 30. Mutantes: `cone-ar`, `crouch-ar`, `reload-rearma`. `npm run eval:pulotirorecarga` |
| `round-municao-check.mjs` | Contrato de munição entre rounds (relato de out/2026): sobreviver ao corte de round não entrega o round seguinte sem balas — o loadout dos SLOTS (primária/secundária do modo) renasce cheio igual ao respawn, sem presentear slot proibido (SÓ AWP não ganha pistola, FACA não ganha pente de rifle). Mutantes: `sem-refill`, `refill-ignora-modo` (`mut:roundmunicao`). `npm run eval:roundmunicao` |
| `camera3p-check.mjs` | A câmera de 3ª pessoa cai nas faixas medidas em 22 quadros públicos de Fortnite sem mudar o tiro? TC1 e TC2 medem o corpo do quadril e mirando em 3:2 e 16:9; TC3 a cruz fora do corpo; TC4 e TC5 parede, chão e vaivém em quatro mapas; TC6 e TC7 o tiro, a cruz, o vão da mira, a cápsula e o campo de visão no `Game`; TC8 a chave e os outros modos; TC9 luneta, tempo da mira e degrau. | `npm run eval:camera3p`; `--hoje` mostra a câmera antiga reprovando |
| `vidro-sem-passe-check.mjs` | O vidro dos props custa a cena de novo? VSP1 nenhum material com `transmission` sai do carregador do mapa, nem na cópia nem no lote; VSP2 o vidro segue transparente e com a opacidade do acervo; VSP3 o acervo tem GLB com transmissão, então a régua mede algo. | `npm run eval:vidrosempasse` (roda com os mutantes) |
| `tests/som-tiro-depois.test.mjs` | A abertura espera um disparo por arma da partida, nunca sorteia o que não chegou (cairia no synth) e o resto dos takes vem depois do primeiro tiro que toca. Cinco mutantes. | `npm run eval:audiotakes` |
| `vm-mao-check.mjs` | A mão de 1ª pessoa pega a arma da fábrica e a granada? MA1 ponta do dedo do gatilho dentro do arco em toda arma da fábrica; MA2 mão de apoio fora dos rasgos do guarda-mão da G3; MA3 os cinco dedos encostam em cada granada, sem entrar nela; MA4 a correção some quando a mão solta a arma na recarga; MA5 cada granada usa a própria pega; MA6 ponta do dedo abaixo do receptor e acima do fundo do arco em m4, md97, akm e mp5; MA7 dedos da mão de apoio por cima do guarda-mão e abaixo da mira em cinco armas; MA8 polegar da G3 dobrado no punho. `--glb=<pasta>` mede os pacotes inteiros, `--censo=<pasta>` refaz `vm-mao-censo.json`. | `npm run eval:vm-mao` |
| `vm-retoque-check.mjs` | A arma paga chega limpa à 1ª pessoa? VR1 letreiro das três granadas some da cor e da aspereza; VR2 nenhum corpo com albedo acima de 0,32, contra o censo dos GLB servidos; VR3 pente da tavor sem degradê; VR4 clipe emprestado só aparece na recarga. `--real=<pasta>` mede nas texturas reais, `--censo=<pasta>` refaz o censo. | `npm run eval:vm-retoque` |
| `mira-lente-check.mjs` | A mira na lente mostra o que o tiro acerta sem mudar a precisão? ML1 tiro no retículo a 30 e a 60 m, parado, girando e em recuo; ML2 aumento e campo de visão em quatro telas; ML3 tempo da subida; ML4 precisão e sensibilidade iguais às de `?lente=0`; ML5 sempre há uma referência de mira; ML6 coice; ML7 custo do desenho; ML8 ótica na malha (precisa dos GLB privados); ML9 máscara para quem não tem ótica; ML10 mira de ferro no mesmo tempo, de lado, com a pose final de antes; ML11 a arma de verdade não tapa a tela no caminho. Referência em `docs/MIRA-NA-LENTE.md`. | `npm run eval:miralente`; `--tabela` mostra os números |
| `chromium-deps-check.mjs` | O CI instala o Chromium sem depender do espelho do apt? Roda `scripts/ci/instala-deps-chromium.sh` com apt, dpkg e sudo de mentira. CD1 cache completo não chama o apt; CD2 sem cache baixa com corte e guarda só a lista do Playwright; CD3 cache incompleto, velho ou corrompido é trocado inteiro; CD4 espelho lento é cortado e trocado; CD5 a última tentativa tem teto de 10 min; CD6 fonte faltando reprova; CD7 a chave muda com a imagem do runner e com o Playwright; CD8 o push no staging aquece o cache, com teto no checkout, e a mudança acorda o portão; CD9 cache que instalaria pela metade é recusado antes do dpkg; CD10 o erro só culpa o espelho quando o prazo estourou. 22 mutantes. |
| `camera-oclusao-check.mjs`, `camera-hud-check.mjs` | Câmera respeita volume da lente, paredes e props; N alterna a visão, Shift+N troca o ombro sem repetição, B permanece reservado à compra. HUD legado e TP indicam N. `npm run eval:cameraoclusao` inclui os mutantes de geometria, teclado e HUD no CI obrigatório. |
| `pistola-cadencia-check.mjs` | Cadência das pistolas semi no piso do gênero (relato de out/2026: "firerate muito baixo"): PT-38 0,17 s e Deagle 0,24 s, TTK de corpo < 0,40 s, ordem de TTK preservada (pistola perde pra MP5, Deagle mais lenta que AK) e pente/reserva intactos. Mutantes: `rate-antigo`, `pistola-laser` (`mut:pistolacadencia`). `npm run eval:pistolacadencia` |
| `frag-restock-check.mjs` | A granada volta por sequência (pedido de jogador, out/2026): a cada 3 abates NA rodada, +1 frag só pra quem está sem (teto 1, sem banco), contador zerado a cada round, slot remoto reposto no MESMO `_kill` que roda no nó autoritativo e o cliente MP prediz em `morteRemota`. Mutantes: `sem-restock`, `restock-empilha`, `sequencia-atravessa-round` (`mut:fragrestock`). `npm run eval:fragrestock` |
| `formato-melhorde-check.mjs` | O banner do ROUND 1 declara o formato da partida (melhor de N, primeiro a X) nos dois modos e na transição replicada do MP, sem repetir nos rounds seguintes (relato de out/2026: jogador pediu melhor de 3/5/7 sem saber que já existia). Mutantes: `sem-formato-sp`, `sem-formato-mp`, `formato-todo-round` (`mut:formatomelhorde`). `npm run eval:formatomelhorde` |
| `loadout-test.mjs` | Loadout por personagem/facção. |
| `hook-orcamento-check.mjs` | O hook de push cabe em 2 min: soma dos tempos medidos, plano igual para todo diff e aceito pelo runner, prazo que encerra os processos e nomeia o job do CI, limite próprio para o que só roda aqui, falha explícita que barra. | `npm run eval:hookorcamento` |
| `abateshud-check.mjs` | O contador de abates do JOGADOR existe no HUD, é legível por medida (piso de 24px fora de `@media`), imprime `player.kills` — não o placar do time — e sobrevive à virada de rodada. `npm run eval:abateshud` |
| `killstreak-check.mjs` | A sequência da vida atual aparece somente após abate confirmado, é separada do total da partida e funciona em SP/MP sem contar previsão nem inventar histórico ao reconectar; morte e round zeram. `npm run eval:killstreak` |
| `ci-sem-dono.mjs` | Calcula os passos de `fast` e `deploy` que nenhum workflow de PR executa e roda todos em lotes, no job `sem-dono` do `ci.yml`. Exceções com motivo em `ci-sem-dono.json`; dívida que passa reprova. | `node tools/eval/ci-sem-dono.mjs --lista` |
| `lote-navegador.mjs` | Roda em lotes as réguas de navegador sem job próprio (`ci-navegador.json`), no job `portao-sem-dono` do `portao-browser.yml`. Dívida ali não barra pelo que declarou e barra por reprovação nova. | `BASE=<url> node tools/eval/lote-navegador.mjs --lote=1/4` |
| `ci-sem-dono-check.mjs` | Os dois jobs acima existem, rodam todos os lotes e seguram o merge; exceção declarada ainda é necessária; passo que sai do `ci.yml` volta para o lote; nenhum lote do `ci.yml` fica muito mais pesado que os outros; dívida de navegador só cobre o que declarou. | `npm run eval:ci-sem-dono` |
| `mutantes-do-diff.mjs` | Lista as réguas que precisam provar de novo que mordem neste PR: o diff toca o arquivo delas, um módulo que importam, um fonte que citam, uma pasta que varrem ou o comando no `package.json`. O `runner.mjs` lê a lista em `MUTANTES_DO_DIFF` e pula os outros mutantes; `--roda <passo>` faz o mesmo num passo chamado sozinho; a régua em si roda sempre. | `node tools/eval/mutantes-do-diff.mjs --base=origin/staging` |
| `mutantes-do-diff-check.mjs` | A lista acima não esquece a régua que o PR mudou, o runner só pula o que está fora dela, e o PR do staging para a main roda todos, no pr-fast e no job `portao-armas`. | `npm run eval:mutantes-do-diff` |
| `lotes-do-diff.mjs` | Diz quais passos do pr-fast um PR para o `staging` pode quebrar: fecho de import, arquivo citado, pasta varrida, mapa sob demanda e comando do passo. Mudança no CI, arquivo que nenhum passo conhece ou erro rodam tudo. | `node tools/eval/lotes-do-diff.mjs --base=origin/staging` |
| `mapa-de-dependencia.mjs` | O mapa usado pela seleção de passos e pela de jobs de navegador: o que cada comando importa, cita, varre ou carrega como mapa. |
| `jobs-navegador-check.mjs` | O PR para o `staging` só pula o job de navegador que o diff não alcança; a dúvida roda todos, e o agregador só aceita o pulo nomeado. Mede `scripts/ci/jobs-navegador.mjs`. |
| `lotes-do-diff-check.mjs` | A seleção acima não esquece dependência, a dúvida roda tudo, a lista não vaza para o runner nem deixa passo sem lote, e o PR do staging para a main nunca pula nada. | `npm run eval:lotes-do-diff` |
| `juncao.mjs` | Diz se a staging continua verde depois de um merge: roda os passos node rápidos do pr-fast, sem mutantes, e termina com um veredito. Passo novo entra sozinho; os lentos medidos e os que não medem nesta rodada estão em `passos-lentos.json`. No CI é o `juncao-staging.yml`. | `npm run check:juncao -- --jobs=6` |
| `juncao-check.mjs` | A rodada acima escolhe o passo novo, não fica verde sem medir todos, não esconde uma falha atrás da outra e lista os merges desde a última verde (`scripts/ci/merges-desde-a-verde.mjs`). | `npm run eval:juncao` |
| `fora-do-diff.mjs` | Lê a lista da seleção para o `runner.mjs` e o `ci-sem-dono.mjs`; lista ausente ou ilegível vira lista vazia. | importado |
| `baked-states-check.mjs` | Troca de clipe por ESTADO nos 74 BODIES legados, pela regra de `baked-states-metrics.mjs` (sem reprovação nova no QA do Studio; check que já reprovava não piora > 10%; stretch `[rig]` não conta). `RUNTIME_VETOS` é o catálogo canônico compartilhado pelo importador e pela régua; `RIG_VETOS` preserva o clipe da release quando o candidato aumenta qualquer teto congelado do `rig-census`, e `--diagnostico-base` identifica o estado responsável sem a tolerância de float. Evidência compacta em `tools/eval/baked-states.json`, gerada por `node tools/import-baked-states.mjs --legacy-out=… --legacy=…` (`--check` regenera do QA e exige byte-igualdade). Prova R1 decisão = regra e veto exatamente catalogado, R2 hash do arquivo publicado, R3 pé medido no clipe skinado no GLB do personagem, R4 refs de velocidade do manifest no `glbchars.js` (`anim-speed-ref.js`), R5 pack mesclado decodificado no GLTFLoader. Mutantes `pe-afundado`, `ref-global`, `regra-ruido`, `veto-forjado` e `mesclado-adulterado`. |
| `tp-local-backpedal-check.mjs` | Backpedal local no Game/CharController com GLBs reais; autoridade, sinal e trajetória temporal. `npm run eval:tpbackpedal` |
| `chao-check.mjs` | CHR7: nenhuma malha atravessa o chão na pose assentada (`idle`/`crouch`/`death`). O contato de pé só olhava os PES — `proerd`/`canarinho`/`lobisomem` enterravam 75/75/45 cm de corpo na morte sem nada acusar (BUG-148). Catraca por personagem em `chao_check.json`; `idle` tem teto absoluto. Mutantes `afunda` e `flutua`. `npm run eval:chao` |
| `postura-check.mjs`, `canarinho-tail-check.mjs` | Postura de arma em terceira pessoa: contato da mão, arma à frente/abaixo da cabeça, braço livre, cotovelo e estabilidade em movimento. Para o Canarinho, a régua também lê a geometria real das quatro variantes e limita a cauda a 22% da altura. Mutantes `cotovelo-reto` e `cauda-gigante` provam os dois defeitos relatados. `npm run eval:postura` |
| `botfaca-check.mjs` | Rodada de faca: o bot fecha até o alcance da arma (a banda de fuzil recuava abaixo de 6 m com faca de 2,4 m), ataca por caminho de corpo a corpo — sem traçante, fogacho nem som de cano — e a rodada normal continua com bot que abre distância. `npm run eval:botfaca` |
| `replaycam-check.mjs` | Headshot do jogador **não** pode tirar a câmera da primeira pessoa, escalar o relógio (hit-stop) nem esconder arma/mira — e segue contando abate. Mede o contrário do que media até 06/09/2026. `npm run eval:replaycam` |

Os perfis explícitos do arsenal e seus consumidores de dano, entrada e saque são
verificados por `npm run eval:weapon-profiles`, com mutantes que removem cada vínculo.
`npm run eval:weapon-matrix` reprova a matriz quando diverge do consumidor de dano.
`npm run eval:weapon-skin-body` renderiza cada imagem lateral ligada e desligada,
compara os pixels contra uma máscara da malha e reprova qualquer pintura fora do
corpo da arma; o mutante `extravasar` amplia os planos 2,4× para provar WB1.


`npm run eval:penetration-geometry` mede a travessia real em caixas rotacionadas,
fechadas e sobrepostas, com mutantes de AABB global, validação e oclusão.

`npm run eval:bot-shot-direction` mede o raio e o rastro efetivos do caminho NN,
com mutante que restaura o raio central apesar do erro sorteado.

## 4. Viewmodel e rig — a família mais densa

`node tools/eval/baked-manifest-check.mjs` executa o caller real até o primeiro
`spawnSync`, interrompido pelo recorder, e cobra manifest absoluto padrão, override
com espaços e preservação das opções. `--mutante=sem-manifest` deve sair vermelho.
Com `--studio=../studio`, também executa o parser/main reais do endpoint via AST e
sentinela no builder, sem importar Blender nem abrir manifests ou assets privados.

`node tools/eval/torso-template-cache-check.mjs` mede o helper e o caller reais com
geometrias sintéticas sob o mesmo id, ordens base/skin invertidas, reuso entre clones,
filtros de ossos e ausência de malha/mão. `--mutante=por-id` reintroduz a herança do
raio; `--mutante=clone` quebra o reuso por template. Ambos devem sair vermelho.
O gate é focal e não substitui QA visual dos corpos e skins.

| Arquivo | O que faz |
|---|---|
| `vmrig-test.mjs` | Rig do viewmodel a 240 Hz, em node puro. |
| `vm-frame-check.mjs` | Enquadramento por frame. |
| `vm-orto.mjs` | Área de tela ocupada pela arma (a métrica de "arma gigante"). |
| `vm-project.mjs`, `vm-solve.mjs` | Projeção e solução do enquadramento. |
| `vm-verify.mjs` | Verificação final do viewmodel. |
| `tp-mount-probe.mjs` | Mount de 3ª pessoa, com parser de GLB próprio. |
| `tp-glove-manifest-retry-check.mjs` | Retry do manifesto TP: Game e GLTFLoader reais em CPU, orçamento por demanda, concorrência e negativos definitivos; `--source-root` e mutantes focais. Comandos e limites em [R864](../../docs/reports/GLOVE-MANIFEST-R864-CONTINUATION.md). Ferramenta focal, sem registro no CI. |
| `fparms-capture.mjs` | Captura dos braços de 1ª pessoa. |
| `mount-capture.mjs` | Captura do ponto de mount. |
| `weapon-capture.mjs` | Captura arma a arma. |
| `char-probe.mjs`, `char_probe.py`, `char_sim.py` | Sondas de personagem (proporção, escala, palma). |
| `mixamo-capture.mjs`, `mixamo-measure.mjs` | Clipes do pack Mixamo. |
| `granada-porte-check.mjs` | Granada EQUIPADA: precedência sobre o pacote de faca no viewmodel e alcance do arremesso curto (botão direito) contra o cheio. `npm run eval:granada-porte` |
| `faca-porte-check.mjs` | Porte de LÂMINA em 3ª pessoa (ponta acima do porte de cano), lido do fonte vivo. Evidência: `asset-evidence/faca-3p-20261021/faca-3p-ab.png`. `npm run eval:faca-porte` |
| `arma-orientacao-check.mjs` | Boca × coronha das 26 armas com o `rot` da CFG aplicado — pega arma montada de costas. `npm run eval:arma-orientacao` |
| `skin-cobertura-check.mjs` | Pintura equipada na arma INTEIRA (corpo, pente, ferrolho, peça do `splitParts`) em 1ª pessoa, e no corpo de 3ª pessoa. `npm run eval:skin-cobertura` |
| `pintura-fabrica-check.mjs` | PT-38 pintada na rota da fábrica (X18, skinned em vários ossos): só o grupo da arma é pintado (nunca a rig das mãos), o padrão é levado ao espaço da malha TP da loja e símbolo/letreiro nascem no osso `Arma`, na lateral; todo SVG de marca declara `width`/`height` (sem isso o WebGL recusa o upload). Mutantes pintura-na-mao, sem-referencia e svg-sem-tamanho. `npm run eval:pintura-fabrica` |
| `inspect-lado-check.mjs` | Inspeção (tecla I) vira a arma de lado em 1ª pessoa sem clipe no pack e sem sair do quadro. `npm run eval:inspect-lado` |
| `manga-tampa-check.mjs` | Manga do pacote golden sem boca aberta (o "leque" que aparece ao girar a arma na inspeção); tampa no bind space, idempotente. `npm run eval:manga-tampa` |

## 5. Referência e cor

| Arquivo | O que faz |
|---|---|
| `ref-measure.py` | Mede as fotos de referência de `references/viewmodel/` (é de onde saiu o teto de área de tela da VM18b). |
| `ref-body.py`, `ref-overlay.py` | Proporção corporal e sobreposição com a referência. |
| `r3_color.py`, `r3_depth.py`, `r3_fog.py`, `r3_texsim.py`, `r3_vm.py`, `r3_sim.py` | Rodada R3: cor, profundidade, névoa, textura. |
| `tone_calib.py`, `tone_r3.py`, `tone_sat.py` | Calibração de tonemap e saturação. |
| `vao_a1.py`, `vao_predict.py` | Oclusão de ambiente. |
| `mat_shade.py` | Sombreamento de material. |
| `havan-planta.py` + `.png` | Planta baixa da Loja H. |
| `p0-pix.py` | Comparação pixel a pixel da rodada P0. |

## 6. Infra

| Arquivo | O que faz |
|---|---|
| `serve.mjs` | Servidor estático pro harness. `npm run eval:serve` |
| `lib/serve-eval.mjs` | `subirServe(porta, { url, aceita })`: inicia o filho, exige seu anúncio completo da porta e a resposta esperada dentro de `EVAL_BOOT_TIMEOUT_MS` (padrão em `PRAZO_BOOT_MS`). Porta ocupada reprova antes do spawn; saída precoce inclui código e stderr. `kill()` encerra o filho e `saiu` confirma o fechamento. O prazo vale só para boot, sem alterar réguas de desempenho. |
| `harness.mjs` | Base compartilhada dos capturadores com Chrome. |
| `measure.mjs` | Utilitários de medição. |
| `shot.mjs`, `vmshot.mjs` | Screenshot simples. |
| `gl-metrics.mjs`, `gl-shots.mjs` | Métricas de GPU e capturas. |
| `blind-capture.mjs` | Captura cega das 26 armas (o "0 erros" que fecha rodada). |
| `game-capture.mjs`, `map-capture.mjs`, `select-capture.mjs`, `bv-capture.mjs`, `vm-capture.mjs`, `walk-video.mjs` | Capturadores por cena. |
| `peso-boot.mjs` | Régua de peso/tempo do boot (lane glm/peso): browser real, cache limpo, CDP controlando rede (1,6 Mbps/150 ms/CPU 4x) e CPU. Bytes por tipo até o menu pronto, a splash clicável e a partida viva (mapa leve e pesado), só payload de jogo (public/); o número abre todo PR da lane. Rode sob `with-browser-lock.sh`, porta 9100-9900. |
| `smoke-pos-deploy.mjs` | Gate de DEPOIS do deploy (não entra em `check:*`, depende de rede externa): abre partida real no endereço publicado, espera `live`, assiste ~15 s e reprova se não abriu (SPD1), se houve erro de console nosso (SPD2) ou se o jogo não desenhou quadro (SPD3). Em menos de 2 min e sem escrever um byte no repositório. | `BASE=https://www.corosolto.com.br npm run smoke:prod` |

---

## 7. OBSOLETOS — duplicação geracional não aposentada

**Não abra estes para entender o sistema.** Cada um foi escrito para UMA rodada
específica de gauntlet, resolveu o que tinha que resolver e ficou. O
conhecimento deles já está ou nos portões da §1, ou nos comentários de causa
raiz dentro do `weapons.js`/`game.js`, ou no `CHANGELOG.md`. Ficam versionados
porque reproduzem medições históricas — não porque alguém deva rodá-los.

**Aposentados** (movidos para `tools/eval/aposentados/`, fora do `grep` de
quem busca no arnês ativo): as 5 gerações de `audio-probe*.mjs` (sondas da
rodada 4 — grafo WebAudio, eco, duck, pan/PropDelay). O que cada uma media
sobreviveu nos comentários de causa raiz do `audio.js` (master chain com
limiter anti-clip, `duckBus` sidechain, caps de bounce em ~80ms) e nos portões
`audio:check`/`assert:assets` — nenhuma delas é mais execução de portão.

**Aposentada — Rodada G2-R6 (pose e troca de arma)** (movida para
`tools/eval/aposentados/` em 2026-08-11, issue #43):
`g2r6-blackband.mjs` · `g2r6-bots.mjs` · `g2r6-bots2.mjs` · `g2r6-capture.mjs` ·
`g2r6-pose-tune.mjs` · `g2r6-switch-capture.mjs` · `g2r6-switch2.mjs`. O que
mediram sobreviveu: a pose e o framing da arma nos comentários de causa raiz do
`weapons.js`/`game.js`; o critério de troca (holster→draw, nunca duas armas no
quadro) no `BAR-CONSISTENCIA.md` §C14; e `g2r6-bots2` foi o predecessor do
`botsim.mjs`, que o substituiu (ver o cabeçalho do `botsim.mjs`).

**Aposentada — Rodada G2-R7 / R7b / R8 (framing e boca do cano)** (movida para
`tools/eval/aposentados/` em 2026-08-11, issue #43):
`g2r7-aksweep.mjs` · `g2r7-capture.mjs` · `g2r7-mzprobe.mjs` · `g2r7-orbit.mjs` ·
`g2r7-smoke.mjs` · `g2r7b-capture.mjs` · `g2r7b-mzmarks.mjs` · `g2r7b-smoke.mjs` ·
`g2r7b-sweep.mjs` · `g2r8-sweep.mjs`. Superadas pelo `vm-mint-audit.mjs`, que mede
em vez de varrer — é lá que o framing e a boca do cano viraram portão.
**Ficam onde estão** (não são obsoletos: `vmattach.js` os cita como proveniência
das offsets do viewmodel): `g2r7-mzmarks.mjs` (vmattach.js:18) e
`../g2r7-measure.mjs` em `tools/` (vmattach.js:15/20/27).

**Aposentada — Rodada G2-R14 (OOM e ADS)** (movida para
`tools/eval/aposentados/` em 2026-08-11, issue #43):
`g2r14-ads.mjs` · `g2r14-capture.mjs` · `g2r14-memprobe.mjs`. O `memprobe` foi o
que achou o OOM de 322 MB no boot; o problema morreu com a migração pros GLBs da
Mint, e o registro do episódio ficou no `CHANGELOG.md`.

**Rodada G2-UI:**
`g2ui-map-bot.mjs` · `g2ui-map-previews.mjs` · `g2ui-map-tp.mjs` ·
`g2ui-map-walk.mjs` · `g2ui-probe.mjs` · `g2ui-verify.mjs` ·
`g2-capture.mjs` · `g2-tune.mjs` · `../g2-gunspace.mjs` · `../g2-maskprobe.mjs`

**Aposentada — Menus P1 (3 gerações) + P0** (movida para
`tools/eval/aposentados/` em 2026-08-11, issue #43):
`p1-menu.mjs` · `p1-menu2.mjs` · `p1-menu3.mjs` · `p1-game.mjs` · `p0-armas.mjs`.
Capturas das telas de menu e da tela de armas de gerações antigas; a UI atual e
o que essas rodadas decidiram vivem no site/`main.js` e no `CHANGELOG.md`.

**Aposentada — Rodadas R7x (feel)** (movida para `tools/eval/aposentados/` em
2026-08-11, issue #43):
`r7-feel-capture.mjs` · `r75-capture.mjs` · `r76-capture.mjs` · `r77-capture.mjs`.
Eram capturas de tuning de game feel; o que decidiram sobreviveu nos comentários
de causa raiz do `game.js`/`springs.js` e no `CHANGELOG.md`.

**Aposentado — Look Quake 4** (movido para `tools/eval/aposentados/` em
2026-11-13, issue #1085; o projeto escolheu o look CS 1.6 na v3.2.0):
`vm-quake-capture.mjs` · `vm-quake-scen.mjs` · `vm_quake_measure.py`.
A máscara A/B e a orientação do cano do primeiro sobrevivem nos comentários de
`_vmFrame` e no `vm-mint-audit.mjs`; ADS, flash e recarga do segundo, nos
contratos C8–C13 do `BAR-CONSISTENCIA.md`; as medidas de enquadramento do
terceiro, no bloco de causa raiz do `_vmFrame` no `game.js`. A decisão e os
valores históricos das duas famílias de look ficaram no `CHANGELOG.md` (3.1.0 e
3.2.0).

**Diagnósticos R2:** `r2_audit.py` · `r2_diag.py`

### Se for aposentar de verdade

Antes de apagar qualquer um, confira:

```bash
grep -rn "<nome-do-arquivo>" tools/ .github/ package.json
```

`invariants.mjs` importa `tp-mount-probe.mjs`, e vários capturadores importam
`harness.mjs` — obsoleto que é dependência de portão **não é obsoleto**.

---

## 8. Não versionar

`__pycache__/` estava versionado (12 `.pyc`) e agora está no `.gitignore`.
Se ele reaparecer no `git status`, é porque alguém removeu a regra.

`npm run eval:bot-crouch-geometry` mede postura lógica/animação, origem, LOS,
raios, respawn e round dos bots locais, incluindo três mutantes. O ensaio opcional
`node tools/eval/ballistics-range-playtest.mjs [--fixed-five]` produz dados de
TTK condicional e dispersão com cinco disparos; método e limites em
`docs/qa/balistica/autorado/README.md`. Ele não impõe tuning ou teto novo ao gate.

### Cidade Invadida — gauntlet31/10/2026

- `npm run eval:javaporcoscidadeacessivel`: torre por escada real nos dois sentidos, três linhas de tiro, percurso rua/andar/janela/rua nas quatro casas, 24 armas fora do centro e UV das rampas e proteção das bordas; seis mutantes.
- `npm run eval:javaporcosdirecao`: percurso curvo, desvio de muro, flancos/antecipação, bando com separação, patas apoiadas e planejamento FIFO sem starvation; cinco mutantes.
- `npm run eval:javaporcoscidadeinterface`: seleção só Cidade, silêncio de falas/vinhetas no modo com recarga preservada, elenco real4–8 no solo, coop explícito/MP legado e kills/avatar da horda; três mutantes.
- `npm run eval:javaporcosnetpersonagem`: eventos e roster J preservam o NPC, troca humana continua; mutante personagem-humano.
- `npm run eval:javaporcosperf`: orçamento CPU separado de render; não equivale a FPS ou aprovação visual.

Captura real3:2, leitura do modal/card e avaliação dos GLBs em movimento continuam portões independentes; testes Node não os substituem.

`npm run eval:authored-draw-timing` cobre o saque declarado gameplay com Game/callbacks e GLB público reais: o clique antes do deploy é bloqueado e, depois dele, Equip terminou e o corpo está no frustum antes do tiro. O ramo com drawDrop compartilha a duração do clipe; AK/non-gameplay e fallback conservam seus tempos. Os três mutantes em memória exigem as falhas causais exatas. A ponte de carga Node e o DOM/renderer do harness são explícitos: não é aceite de raster, pintura, anatomia, mobile ou MP. É chamado por `eval:authored-transition`, na cadeia `check:vm`.

`npm run eval:golden-skin-selection` carrega os GLBs públicos atuais de pistol/AK pelo `_loadFamily` completo no controller e switch do Game. Verifica body nomeado único, pentes/ferrolho, exclusão de mãos, idempotência, poses/IBMs/matrizes/clips/mount/câmera e AK sem pintura; cinco mutantes exigem seus RED causais. A cópia em memória habilita apenas a guarda Node de carga; a fronteira GLB usa parse real e textura neutra. Ordem invertida e body duplicado rejeitam fallback de primeira mesh. O alias integra `eval:authored-transition` → `check:vm`. Decalque, pintura no Game 3:2, anatomia/contato, mobile e MP continuam sem aceite visual.

### Disponibilidade da evidência E1 do Escadão

Depois da coleta E1, rode `node tools/eval/escadao-e1-acceptance/aceita-evidencia.mjs <pasta-E1>`.
Arquive o JSON e o código de saída junto à coleta. O código é 0 para evidência avaliável, 1 para
evidência indisponível e 2 para uso incorreto. A checagem verifica a presença de um arquivo de
quadro não vazio, sem validar seu conteúdo ou sua proveniência.
