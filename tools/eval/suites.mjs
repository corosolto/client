/* Fonte única dos portões agregados pelo runner.
 *
 * fast e deploy ficam deliberadamente independentes: há passos comuns, mas suas
 * posições e os passos vizinhos são diferentes. Fatorar a interseção mudaria a
 * sequência (ou criaria uma segunda fonte para restaurá-la). As duas listas
 * abaixo preservam, token a token e na mesma ordem, os antigos comandos do
 * package.json. As suites temáticas são visões somente para seleção local. */

const lista = (texto) => Object.freeze(texto.trim().split(/\s+/));
const unicos = (...listas) => Object.freeze([...new Set(listas.flat())]);

const FAST_SEM_STUDIO = lista(`
syntax eval:ctfbandeira eval:portalembed eval:vm-presence eval:tpjumpownership eval:tplocalshot eval:tpbackpedal eval:estadosassados eval:tphandownership eval:characterkit eval:reloadclips eval:meshoptvm eval:perfilmobile eval:qamobile eval:toquecontroles eval:tpanim3p eval:emotes eval:emotepartida eval:postura eval:mapasobdemanda eval:glbpeso eval:assetrev eval:roundmunicao eval:cameraoclusao eval:pistolacadencia eval:fragrestock eval:formatomelhorde eval:penetration-geometry eval:bot-shot-direction eval:shared-shot eval:bot-pellets eval:duel-metrics eval:bot-crouch-geometry eval:weapon-profiles eval:weapon-matrix eval:recoil-contract eval:firing-cadence eval:ballistics-falloff eval:ranking-home-status eval:ranking-presentation eval:modgraph eval:convidaamigos eval:placaramigo eval:analytics eval:online eval:release eval:error-console eval:edgecache eval:webgl eval:webglguard eval:maprotate eval:mapasparados eval:shaderlog eval:shaderbudget eval:prune eval:vminspect eval:asset-pago-resil eval:faccao eval:mapid eval:mapjson eval:mapcontrato eval:navmesh eval:brasilia_hd eval:lisboa_rossio eval:look eval:piscina-corners eval:piscina-trim eval:material-valido eval:vidrosempasse eval:piscina-graffiti-batch eval:ferro-graffiti-quality eval:passosim eval:perfcampo eval:dificuldade eval:qualmapas eval:pickuparma eval:scrollarma eval:parquewheel eval:campo-contract eval:campomorro-molde eval:parquevida eval:parquecanopy eval:penitenciariavida eval:penitenciariafacade eval:penitenciariapickup eval:redesign eval:ui-v3 eval:resultado-arte eval:matchoptions eval:awpscope eval:tracer3p eval:charvoice eval:screenquery eval:lajes-cache docs:check arch:check audio:check eval:grafite-atual:prova eval:grafite-editorial eval:versaoorigem eval:autoReload eval:smoke eval:vm-teto eval:vm-placar eval:audioalcance eval:audiotakes eval:audioespacial eval:audioenvelope eval:audioproc eval:audiocapacidade eval:audiofablocal eval:audioeventos eval:audioannouncer eval:audiovoicemix eval:audioprivate eval:audioruntimeassets eval:menumusicreview audio:inventario:autoteste audio:shortlist:autoteste feet:check eval:vmlabhud eval:ctfhud eval:pause eval:ctfround eval:ctfwin eval:switchteam eval:mp-rotulo-lado eval:mp-cor-lado eval:pool-lado eval:troca-personagem eval:launchwatchdog eval:launchrace eval:spawn eval:regen eval:pegada eval:dmgdir eval:ctflabels anims:check anims:merge:check walls:check media:check menuwalls:check travessao:check eval:medianet eval:posters eval:grafitelayout eval:grafite-support eval:grafite-area-audit eval:upa-mint eval:grafite-art-inventory eval:grafite-mural-alpha eval:decal-ink eval:map-texture-upgrade eval:texture-quality-sampler eval:map-sampler eval:map-surface-upgrade eval:external-surface-binding eval:map-local-floor-finish eval:map-local-fabrication eval:map-surface-allocation eval:green-cover-pattern eval:prop-graffiti-wall eval:corrego-graffiti-mount eval:upa-structure eval:upa-return eval:shot-occlusion eval:shot-map-contract eval:shot-brasilia-quality eval:shot-visible-surface eval:shot-quality-inventory eval:simclock eval:backendhints eval:geoproxy changelog:check eval:velhooeste eval:penitenciaria eval:mutcega eval:autofix eval:deploygate eval:portaointeiro eval:mutantes-anunciados eval:wfsecret eval:wflocal eval:wftimeout eval:comentario eval:fixture eval:preload eval:docsautoria eval:netcode eval:hurtfx eval:sonda eval:noescolha eval:maqfraca eval:qualadapt eval:hd-degrau eval:netcodecbin eval:movimento eval:botsim-golden eval:replaycam eval:abateshud eval:botfaca eval:escadao-home eval:escadao-spawn-egress eval:escadao-conflict-home eval:escadao-casa-central eval:escadao-casas-conflito eval:escadao-mirante-abrigo eval:escadao-structure eval:escadao-descent eval:escadao-details eval:escadao_hd eval:quebrada_hd eval:kit_apoio eval:corrego-contract eval:corrego-water eval:corrego-superficie eval:hdcenografiafalhas eval:skylife ops:test eval:privacy ops:selftest eval:lajes-layout eval:lajes-rooftop eval:lajes-visual eval:lajes-ruas eval:lajes-identidade eval:lajes-roof-overlap eval:lajes-nav eval:lajes-ctf-surface eval:lajes-authored eval:lajes-spatial eval:lajes-gap eval:lajes-circuito eval:lajes-antitrap eval:lajes-vertical eval:lajes-bots eval:lajes-ambiencia eval:lajes-santos eval:lajes-game eval:mappreview eval:lajes-airspace eval:lajes-soundscape eval:lajes-spawn-space eval:sertao eval:sertao-spatial eval:sertao-interiors eval:sertao-wagon eval:sertao-fauna eval:sertao-occlusion eval:calango-quadruped eval:sertao-horizon eval:sertao-distant-birds eval:sertao-integration eval:sertao-livestock eval:sertao-sky-lifecycle eval:amazonia eval:chao eval:ombro eval:miticos-lobisomem eval:mansao eval:dautelemetria eval:mpRoomOptions eval:fxFlash eval:campinho-integration eval:parque eval:audiofurollback eval:atacadao eval:killstreak eval:mp-paridade eval:obras eval:vm-launch eval:chat eval:ui-chat eval:pos-cena eval:preparo eval:capturecodex eval:legal eval:brasao-versao eval:tprajada eval:mprecuo eval:check-sem-escrita eval:modoarmamp eval:trocaarmamp eval:pos-alvo eval:ibl-vm eval:botsentidos eval:bot-olho eval:ociosoteto eval:wfconcurrency eval:mapa-sp-pos-mp eval:personagem-escolhido eval:gauntlet-rodizio eval:telemetria-coorte eval:clans-sessao eval:mp-proximo eval:hub-identity eval:community-inbox eval:login-prompt eval:roster-skins eval:nick eval:nick32-cards eval:portaogatilho eval:mergequeue eval:wfcheckout eval:rotas eval:compartilhar eval:contagens-pr eval:economia eval:economia-jogo eval:headshot-hitbox eval:boca-cano eval:pichacao-parede eval:armadura eval:character-normal-quality eval:grafite-curation eval:map-material-finish eval:ferro-balcao eval:match-pickups eval:net-flash-disable eval:transport-stream eval:normal-only-fit-equivalence eval:tp-world-contract eval:skin-profile-flow eval:tp-identity eval:tp-cosmetic-source eval:tp-drip-source eval:tp-glove-origin eval:death-camera-consistency eval:visual-map-contracts eval:authored-locomotion eval:posto-board-support eval:flashbang mut:flashbang eval:movimento-fluidez eval:ads1p-public eval:preview-grip-phase eval:knife-skin-markings eval:campo-uv eval:sondafilho eval:shot-final-pose eval:operacao-flavio eval:operacao-reset eval:operacao-duration eval:operacao-clock eval:operacao-boarding eval:objective-codec-contract eval:mode-announcements eval:operacao-npc eval:javaporcos-client-room eval:grafite:ar eval:audiomarcas eval:arena-mode eval:bootmutantverdict eval:wfpurge eval:retratohero eval:xpixel eval:servertraffic eval:lixo eval:lab-publico eval:envruntime eval:mp-reconexao
eval:normaislisas
eval:invasao_morro
eval:estados3p eval:art-002
eval:emotes-mocap
eval:rig-census
eval:metaldocorpo
eval:rede3p
eval:pesos-braco-perna
eval:rigmaos
eval:prodcrash
eval:shareorigin
eval:vm-enquadramento-placar
eval:pintura-fabrica
eval:weapon-passe
eval:workflowguards
eval:chromiumdeps
eval:passe
eval:ge-007-cenario
eval:hookorcamento
eval:fora-do-ar
eval:packpublish
eval:cfborda
eval:urlassinada
eval:blueprint
eval:tprajada:salto
eval:tppistola-giro
eval:partida-independente
eval:tpguardamao
eval:tpcotovelo
eval:tpquadril180
eval:tpporte
eval:camera3p
eval:miralente
eval:vm-retoque
eval:authored-transition:poses
eval:lobbypisca
eval:lobbypegada
eval:portecurto
eval:vm-kit
eval:vm-detalhe
eval:troca3p
eval:portelongas
eval:bracocolete
eval:vm-luz-mao
eval:vm-relevo-luva
eval:vm-mao
eval:porteelenco
eval:bordaperto
eval:ci-sem-dono
eval:mutantes-do-diff
eval:lotes-do-diff
eval:juncao
eval:jobsnavegador
eval:camadas
eval:jogo-sozinho
eval:jogo-sozinho:browser
eval:fumaca-ao
eval:game-puro
eval:boot-sem-partida
eval:host
eval:escolha-atrasada
eval:codigo-da-pagina
eval:host:browser
eval:partida-contra:prova
eval:hud-partida
eval:eventos-partida
eval:momentos-da-tela
eval:economia-dedicada
eval:mundo-pronto
eval:i18n-pagina
eval:pacote
eval:sem-hasown
`);
const studioDepoisDeCharacterKit = FAST_SEM_STUDIO.indexOf('eval:characterkit') + 1;
const FAST = Object.freeze([
  ...FAST_SEM_STUDIO.slice(0, studioDepoisDeCharacterKit),
  'eval:studiochar',
  ...FAST_SEM_STUDIO.slice(studioDepoisDeCharacterKit),
]);


const DEPLOY = lista(`
syntax eval:vm-presence eval:bootorcamento eval:tpjumpownership eval:tplocalshot eval:tpbackpedal eval:estadosassados eval:tphandownership eval:characterkit eval:penetration-geometry eval:bot-shot-direction eval:shared-shot eval:bot-pellets eval:duel-metrics eval:bot-crouch-geometry eval:weapon-profiles eval:weapon-matrix eval:recoil-contract eval:firing-cadence eval:ballistics-falloff eval:ranking-home-status eval:mp-tracer-origin eval:bot-combat-loop eval:modgraph eval:error-console eval:edgecache eval:webgl eval:webglguard eval:shaderlog eval:shaderbudget eval:prune eval:vmlabhud eval:vminspect eval:redesign eval:charvoice eval:audiofurollback eval:screenquery arch:check docs:check media:check eval:assetfetch menuwalls:check anims:check anims:merge:check travessao:check eval:medianet eval:posters eval:mutcega eval:autofix eval:deploygate eval:portaointeiro eval:mutantes-anunciados eval:wfsecret eval:wflocal eval:wftimeout eval:comentario eval:fixture eval:preload eval:apis eval:social-boot-guest eval:geoproxy eval:nosgemeos eval:sonda eval:docsautoria eval:contagens-pr eval:replaycam eval:miticos-lobisomem eval:chao eval:killstreak eval:vm-serving-config eval:mapasparados eval:brasilia_hd eval:lisboa_rossio eval:invasao_morro eval:piscina-corners eval:piscina-trim eval:pos-cena eval:preparo eval:brasao-versao eval:check-sem-escrita eval:pos-alvo eval:ibl-vm eval:wfconcurrency eval:wfcheckout eval:clans-sessao eval:treta-eyewear eval:treta-equip-route eval:portaogatilho eval:headshot-hitbox eval:character-normal-quality eval:grafite-curation eval:map-material-finish eval:ferro-balcao eval:match-pickups eval:net-flash-disable eval:transport-stream eval:normal-only-fit-equivalence eval:tp-world-contract eval:skin-profile-flow eval:tp-identity eval:tp-cosmetic-source eval:tp-drip-source eval:tp-glove-origin eval:death-camera-consistency eval:visual-map-contracts eval:authored-locomotion eval:posto-board-support eval:flashbang mut:flashbang eval:movimento-fluidez eval:ads1p-public eval:preview-grip-phase eval:knife-skin-markings eval:campo-uv eval:grafite-atual:prova eval:sondafilho eval:shot-final-pose eval:javaporcos-client-room eval:operacao-flavio:browser-gate eval:vm-troca-sem-legado eval:ui-v3:lobby-flavio:gate
eval:weapon-passe eval:dispose eval:bot-olho eval:bot-ceu eval:workflowguards
`);

const CORE = lista(`
syntax eval:modgraph eval:camadas eval:host eval:escolha-atrasada eval:codigo-da-pagina eval:error-console arch:check docs:check media:check menuwalls:check anims:check anims:merge:check travessao:check eval:medianet eval:posters eval:mutcega eval:autofix eval:deploygate eval:portaointeiro eval:mutantes-anunciados eval:wfsecret eval:wflocal eval:wftimeout eval:comentario eval:fixture eval:sonda eval:docsautoria eval:contagens-pr eval:check-sem-escrita eval:wfconcurrency eval:wfcheckout eval:portaogatilho eval:sondafilho
eval:workflowguards
`);

const BROWSER = unicos([...FAST, ...DEPLOY].filter((p) => /browser|troca-sem-legado/.test(p)
  || p === 'eval:ui-v3:lobby-flavio:gate' || p === 'eval:bootorcamento'));
const semBrowser = (passos) => passos.filter((p) => !BROWSER.includes(p));
const tematicos = (re) => unicos(semBrowser([...FAST, ...DEPLOY].filter((p) => re.test(p))));

const MAPS = lista(`
eval:mapasobdemanda eval:maprotate eval:mapasparados eval:mapid eval:mapjson eval:mapcontrato eval:navmesh eval:brasilia_hd eval:lisboa_rossio eval:invasao_morro eval:look eval:piscina-corners eval:piscina-trim eval:material-valido eval:vidrosempasse eval:map-local-floor-finish eval:map-local-fabrication eval:map-surface-allocation eval:mapa-sp-pos-mp
`);
const UI = tematicos(/^(?:eval:(?:ui-|resultado-arte|matchoptions|screenquery|ranking-|convidaamigos|placaramigo|hub-identity|community-inbox|login-prompt|roster-skins|nick|rotas|compartilhar|chat|legal|brasao-versao|redesign|retratohero|treta-eyewear|treta-equip-route|social-boot-guest)|changelog:check)/);
const AUDIO = tematicos(/^(?:audio:|feet:check|eval:(?:audio|charvoice|menumusicreview|lajes-ambiencia|lajes-soundscape|sertao-soundscape|soundscape|ambience|character-voice|javaporcosaudio))/);
const NETWORK = tematicos(/^eval:(?:net|online|apis|geoproxy|edgecache|nosgemeos|transport-stream|mp-|mpRoomOptions|mprecuo|mp-paridade|dautelemetria|telemetria-coorte|clans-sessao|analytics|privacy|backendhints|social-boot-guest|net-flash-disable)/);
const VM = tematicos(/^eval:(?:vm|meshoptvm|glbpeso|asset-pago-resil|characterkit|character-normal-quality|tp|authored-|normal-only-fit|skin-profile-flow|death-camera|posto-board-support|preview-grip-phase|knife-skin-markings|ads1p|awpscope|tracer3p|boca-cano|weapon-|recoil-contract|firing-cadence|ballistics-falloff)/);

/* O hook de push cabe em 2 min: roda só estes, e o CI roda todos. O número é o tempo em segundos que o
 * passo não passou em 9 de cada 10 pushes (21 pushes no Mac até 28/12/2026, com a máquina cheia; o eval:mapcontrato, 3). */
export const ORCAMENTO_HOOK_S = 120;
export const HOOK = Object.freeze({
  syntax: 39, 'eval:modgraph': 5, 'eval:camadas': 17, 'eval:mapcontrato': 9, 'docs:check': 2, 'arch:check': 1,
  'eval:docsautoria': 6, 'eval:mutantes-anunciados': 4, 'eval:fixture': 3, 'anims:merge:check': 3, 'eval:check-sem-escrita': 3,
  'eval:comentario': 1, 'eval:error-console': 1, 'eval:medianet': 1, 'eval:mutcega': 1,
  'media:check': 1, 'menuwalls:check': 1, 'anims:check': 1, 'travessao:check': 1, 'eval:autofix': 2, 'eval:deploygate': 1,
  'eval:portaointeiro': 1, 'eval:wfsecret': 1, 'eval:wflocal': 1, 'eval:wftimeout': 1, 'eval:wfconcurrency': 1, 'eval:wfcheckout': 1,
});

/* Passo de 6 s ou mais, medido no Mac em 23/12/2026: fica fora da suite `jogo`. */
export const CAROS = lista(`
eval:estadosassados eval:studiochar eval:glbpeso eval:assetrev eval:ranking-home-status eval:shaderbudget eval:escadao_hd eval:quebrada_hd eval:kit_apoio
eval:mapid eval:mapjson eval:navmesh eval:brasilia_hd eval:lisboa_rossio eval:piscina-trim eval:piscina-graffiti-batch eval:pickuparma
eval:invasao_morro
eval:redesign eval:ctfwin eval:spawn eval:ctflabels eval:map-sampler eval:map-surface-upgrade
eval:external-surface-binding eval:map-local-fabrication eval:shot-quality-inventory changelog:check
eval:movimento eval:botsim-golden ops:selftest eval:lajes-bots eval:amazonia eval:chao eval:mansao
eval:bot-olho eval:economia-jogo eval:headshot-hitbox eval:pichacao-parede eval:armadura eval:grafite-curation
eval:map-material-finish eval:ferro-balcao eval:match-pickups eval:tp-world-contract eval:tp-identity
eval:tp-cosmetic-source eval:tp-drip-source eval:tp-glove-origin eval:death-camera-consistency
eval:visual-map-contracts mut:flashbang eval:ads1p-public eval:campo-uv eval:operacao-flavio
eval:operacao-reset eval:operacao-clock eval:operacao-boarding eval:operacao-npc eval:javaporcos-client-room
eval:arena-mode eval:lixo eval:lab-publico eval:art-002 eval:emotes-mocap eval:rig-census eval:rede3p
eval:rigmaos eval:weapon-passe eval:passe eval:cfborda eval:urlassinada eval:tppistola-giro
eval:bot-combat-loop eval:bot-ceu eval:mutantes-do-diff eval:lotes-do-diff eval:jobsnavegador eval:camera3p eval:miralente eval:lobbypegada eval:portecurto eval:portelongas eval:tpporte eval:look eval:bracocolete eval:porteelenco
`);

const JOGO = unicos(semBrowser(DEPLOY).filter((p) => !CORE.includes(p) && !CAROS.includes(p)));

export const SUITES = Object.freeze({
  fast: FAST,
  deploy: DEPLOY,
  core: CORE,
  jogo: JOGO,
  maps: MAPS,
  ui: UI,
  audio: AUDIO,
  browser: BROWSER,
  network: NETWORK,
  vm: VM,
});

export function passosDaSuite(nome) {
  if (!Object.hasOwn(SUITES, nome)) {
    throw new Error(`suite desconhecida: ${nome || '(vazia)'}; disponíveis: ${Object.keys(SUITES).join(', ')}`);
  }
  return [...SUITES[nome]];
}
