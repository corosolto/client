# ARCH.md — mapa de arquitetura e de CONFLITO (CS BRASIL / CORO SOLTO)

<!-- BEGIN:GERADO — não edite à mão, rode `npm run arch` -->

> Gerado por `node tools/gen-arch.mjs`. **Não edite este bloco à mão.**
> Versão do jogo: 2.1.0-alpha.161 · `npm run arch` para regenerar · `npm run arch:check` no CI.

## Tamanho dos arquivos indexados

| Arquivo | Linhas | Símbolos |
|---|---:|---:|
| `public/js/game.js` | 5275 | 311 |
| `public/js/bot-regras.js` | 98 | 24 |
| `public/js/bot-rota.js` | 367 | 9 |
| `public/js/bots.js` | 7 | 1 |
| `public/js/bot-tiro.js` | 181 | 15 |
| `public/js/bot-cerebro.js` | 1160 | 5 |
| `public/js/efeitos.js` | 661 | 30 |
| `public/js/granadas.js` | 308 | 18 |
| `public/js/movimento.js` | 514 | 32 |
| `public/js/escolhas-da-partida.js` | 134 | 11 |
| `public/js/arma-na-mao.js` | 691 | 37 |
| `public/js/montagem-da-arma.js` | 879 | 13 |
| `public/js/corpo-3p.js` | 410 | 13 |
| `public/js/itens-no-chao.js` | 146 | 11 |
| `public/js/telas-da-partida.js` | 176 | 13 |
| `public/js/pagina-da-partida.js` | 443 | 30 |
| `public/js/quadro-da-partida.js` | 34 | 2 |
| `public/js/partida-na-tela.js` | 20 | 2 |
| `public/js/main.js` | 2674 | 206 |
| `public/js/glbchars.js` | 2536 | 192 |
| `public/js/characters.js` | 1300 | 43 |
| `public/js/data/elenco.js` | 364 | 6 |
| `public/js/vmattach.js` | 353 | 3 |
| `public/js/springs.js` | 282 | 31 |
| `public/js/weapons.js` | 363 | 22 |

## Maiores métodos do `Game` — onde o conflito mora

Os 15 maiores somam **3363 linhas (34% do código do `Game`)**. Método grande = PR irrevisável e merge conflitante.

| Linhas | Início | Método | |
|---:|---|---|---|
| 1019 | `bot-cerebro.js:47` | `_updateBot()` | ⚠️ candidato a extração |
| 594 | `game.js:599` | `constructor()` | 🔴 append-only |
| 375 | `game.js:4166` | `_updatePlayer()` | ⚠️ candidato a extração |
| 286 | `game.js:2073` | `_resetPositions()` |  |
| 135 | `movimento.js:353` | `_moveEntity()` |  |
| 134 | `bot-rota.js:233` | `_botCtf()` |  |
| 110 | `corpo-3p.js:172` | `_updatePlayerTPCamera()` |  |
| 101 | `game.js:3192` | `_tryShoot()` |  |
| 100 | `game.js:5110` | `update()` | 🔴 append-only |
| 92 | `game.js:4556` | `_updatePickups()` |  |
| 87 | `game.js:3910` | `_initCTF()` |  |
| 86 | `efeitos.js:18` | `_montaEfeitos()` |  |
| 85 | `corpo-3p.js:58` | `_ensurePlayerTP()` |  |
| 80 | `game.js:2616` | `_switchTeam()` |  |
| 79 | `game.js:2732` | `_ensureVmPrecisionQa()` |  |

## Tabela de CONFLITO — resolvida para as linhas de hoje

Declare sua frente antes de editar. Em `game.js` use **só a ferramenta Edit, nunca Write**.
Duas frentes com faixas disjuntas podem rodar em paralelo — foi medido: 3 agentes editaram
faixas disjuntas simultaneamente com zero conflito de conteúdo.

| Frente | Faixas em `game.js` | Arquivos exclusivos |
|---|---|---|
| **ARMAS / VIEWMODEL** | `229–232` `332–356` `1778–1878` `1940–2072` `2085–2100` `2147–2174` `2842–2854` | `public/js/arma-na-mao.js` `public/js/montagem-da-arma.js` `public/js/vmattach.js` `public/js/springs.js` `public/js/weapons.js` `public/js/fparms.js` `public/js/handik.js` `public/js/recoil.js` `public/js/vmlab.js` `public/js/efeitos.js` |
| **BOTS / JOGABILIDADE** | `3471–3594` `4166–4540` | `public/js/bots.js` `public/js/bot-cerebro.js` `public/js/bot-rota.js` `public/js/bot-tiro.js` `public/js/bot-regras.js` `public/js/movimento.js` |
| **MAPAS / MUNDO** | `1193–1249` `2073–2358` `3910–4063` `4556–4647` | `public/js/maps.js` `public/js/mapprops.js` `public/js/map_brasilia.js` `public/js/map_havan.js` `public/js/map_piscina.js` `public/js/map_piscinao_ramos.js` `public/js/map_ferrovelho.js` |
| **GRÁFICOS / FX** | `2586–2600` `4143–4148` | `public/js/bloom.js` `public/js/textures.js` `public/js/vao.js` `public/js/stylize.js` `public/js/gpuparticles.js` `public/js/efeitos.js` `public/js/telas-da-partida.js` `public/js/quadro-da-partida.js` |
| **UI / HUD / MENU** | `2541–2561` `2577–2586` `2602–2615` `3602–3602` `3652–3676` `4114–4125` `5034–5056` `5070–5075` `5091–5109` | `public/js/main.js` `public/js/hud-partida.js` `public/js/pagina-da-partida.js` `public/js/radar.js` `public/js/lista-abates.js` `public/js/icones-arma.js` `public/js/menu-armas.js` `public/js/faixa-bandeiras.js` `public/js/status-hud.js` `public/js/placar.js` `public/js/arco-dano.js` `public/style.css` `src/pages/index.astro` |
| **ÁUDIO** | — | `public/js/audio.js` |
| **PERSONAGENS** | — | `public/js/characters.js` `public/js/data/elenco.js` `public/js/glbchars.js` `public/js/corpo-3p.js` `public/js/itens-no-chao.js` |
| **SITE / BACKEND** | — | `src/` `supabase/` |

**🔴 Zonas vermelhas (append-only, qualquer frente pode precisar):** `update()` 5110–5209 · `_dom()` 4114–4114 · `constructor()` 599–1192

Nenhuma sobreposição entre frentes — todas as faixas são disjuntas. ✓

Cobertura: **1998 de 5275 linhas (38%)** do `game.js` têm dono declarado. O resto é território neutro — declare a frente mesmo assim.

<details><summary><strong>Índice completo de <code>game.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 79 | `QS` | 4 |
| 85 | `ANNOUNCER_LAB` | 4 |
| 95 | `VM_QA_ADS` | 4 |
| 100 | `FLASH_DEBUG_N` | 3 |
| 103 | `NADE_ESTOQUE` | 8 |
| 117 | `DROP_TTL` | 27 |
| 146 | `CTF_MATCH_TIME` | 4 |
| 150 | `KILLS_PER_PLAYER` | 7 |
| 157 | `PACE` | 33 |
| 190 | `PAUSE_ARM_MS` | 3 |
| 195 | `MANTLE` | 5 |
| 200 | `RACK_OLD` | 4 |
| 204 | `RACK_RETA` | 25 |
| 229 | `REGEN` | 3 |
| 235 | `ARMADURA_DEBUG` | 3 |
| 239 | `RADIO` | 5 |
| 245 | `MK_LABELS` | 5 |
| 250 | `GUNFEEL` | 4 |
| 255 | `PUNCH_ZOOM` | 3 |
| 258 | `BOCA_CORPO` | 3 |
| 261 | `bocaLocalDaArma` | 26 |
| 291 | `ADS_RAMPA_S` | 3 |
| 295 | `aberturaCone` | 16 |
| 311 | `anguloDeDisparo` | 4 |
| 315 | `coneDoDisparo` | 16 |
| 333 | `D2R` | 3 |
| 336 | `TOUCH_LOOK_RAD_PX` | 4 |
| 340 | `DMG_FALLOFF` | 5 |
| 345 | `HS_MUL` | 3 |
| 348 | `BALL_CLASS` | 5 |
| 353 | `STATIC_CLASS` | 75 |
| 540 | `BOT_SKILLS` | 11 |
| 552 | `diffKey` | 5 |
| 557 | `diffMul` | 3 |
| 560 | `sorteiaRegra` | 3 |
| 564 | `rollBotSkill` | 7 |
| 571 | `botTier` | 4 |
| 577 | `aplicarCenarioVida` | 11 |
| 591 | `PAGINA_MUDA` | 4 |
| 595 | `Game` | 4 |
| 599 | `constructor()` | 594 |
| 1695 | `_texLocal()` | 4 |
| 1699 | `_comandosDoToque()` | 27 |
| 1726 | `_releaseInput()` | 10 |
| 1736 | `_touchLook()` | 10 |
| 1746 | `_syncTouchWeps()` | 6 |
| 1752 | `_aimAssist()` | 30 |
| 1782 | `espectando()` | 2 |
| 1784 | `_acceptInput()` | 7 |
| 1791 | `travarEntrada()` | 12 |
| 1803 | `_chatSeguraPausa()` | 2 |
| 1805 | `_radioShow()` | 6 |
| 1811 | `_radioUi()` | 10 |
| 1821 | `_emoteToggle()` | 10 |
| 1831 | `_emoteMods()` | 12 |
| 1843 | `_emoteAnel()` | 4 |
| 1847 | `_emoteUi()` | 22 |
| 1869 | `_emoteClose()` | 6 |
| 1875 | `_emotePick()` | 11 |
| 1886 | `_emoteCtrl()` | 4 |
| 1890 | `_emoteStop()` | 10 |
| 1900 | `_emoteTick()` | 7 |
| 1907 | `_radioPick()` | 15 |
| 1922 | `_abilityNotice()` | 4 |
| 1926 | `_resetSliceAbilities()` | 9 |
| 1935 | `_stackTrace()` | 28 |
| 1963 | `_updateMotocaCharge()` | 10 |
| 1973 | `_recordRoutePoint()` | 11 |
| 1984 | `_routePing()` | 9 |
| 1993 | `_objectiveInteractionMultiplier()` | 14 |
| 2007 | `start()` | 5 |
| 2012 | `_startAnnouncerLab()` | 9 |
| 2021 | `_startRound()` | 52 |
| 2073 | `_resetPositions()` | 286 |
| 2359 | `_checkCtfAlvo()` | 13 |
| 2372 | `_checkPace()` | 13 |
| 2385 | `_cerimoniaCorpos()` | 4 |
| 2389 | `_retomarCorposDaCerimonia()` | 4 |
| 2393 | `_endRound()` | 39 |
| 2432 | `_roundWinnerVoice()` | 12 |
| 2444 | `_fimDaPartida()` | 13 |
| 2457 | `_modeId()` | 1 |
| 2458 | `_teamPopulation()` | 5 |
| 2463 | `_endMatch()` | 78 |
| 2541 | `setPaused()` | 21 |
| 2562 | `_now()` | 3 |
| 2565 | `pauseArmed()` | 1 |
| 2566 | `_syncPauseArm()` | 7 |
| 2573 | `resume()` | 4 |
| 2577 | `applySettings()` | 10 |
| 2587 | `_applyQuality()` | 15 |
| 2602 | `onResize()` | 14 |
| 2616 | `_switchTeam()` | 80 |
| 2889 | `_tuneGet()` | 15 |
| 2904 | `_tune()` | 24 |
| 2936 | `_cycleWeapon()` | 8 |
| 2966 | `_switchWeapon()` | 42 |
| 3008 | `_deploySfx()` | 7 |
| 3015 | `_scope()` | 18 |
| 3033 | `_zoomFov()` | 6 |
| 3039 | `_escalaMira()` | 6 |
| 3046 | `_reloading()` | 1 |
| 3047 | `_startReload()` | 28 |
| 3075 | `_cancelReload()` | 14 |
| 3089 | `_abortarArmaNaMorte()` | 14 |
| 3103 | `_voltarPraBase()` | 16 |
| 3119 | `_armasServidasPelaRecarga()` | 9 |
| 3128 | `_reloadLayers()` | 18 |
| 3146 | `_installRecoil()` | 33 |
| 3179 | `_shotRecoil()` | 13 |
| 3192 | `_tryShoot()` | 101 |
| 3293 | `_tryKnifeAttack()` | 15 |
| 3308 | `_meleeHit()` | 16 |
| 3324 | `_meleeRange()` | 3 |
| 3327 | `_distanceDamage()` | 7 |
| 3334 | `_shotDamage()` | 10 |
| 3344 | `_consultarTiro()` | 15 |
| 3359 | `_perfilCabeca()` | 7 |
| 3366 | `_participanteHumano()` | 4 |
| 3370 | `_fireHitscan()` | 28 |
| 3398 | `_targetFromHit()` | 9 |
| 3407 | `_penetrationExit()` | 8 |
| 3415 | `_surfaceOf()` | 25 |
| 3440 | `_armoredTarget()` | 6 |
| 3446 | `_entidadeEscolta()` | 1 |
| 3447 | `_aplicaArmadura()` | 10 |
| 3457 | `_armaduraLigada()` | 1 |
| 3458 | `_equiparArmadura()` | 9 |
| 3467 | `_updateArmaduraHud()` | 4 |
| 3471 | `_damage()` | 53 |
| 3524 | `_playerHurtFx()` | 5 |
| 3529 | `_kill()` | 66 |
| 3595 | `_checkArenaWin()` | 7 |
| 3602 | `_dmgArc()` | 1 |
| 3603 | `_mkBanner()` | 9 |
| 3612 | `_updateKillSequenceHud()` | 3 |
| 3615 | `_resetKillSequence()` | 7 |
| 3622 | `_fragRestockStep()` | 7 |
| 3629 | `_playerKillFeedback()` | 18 |
| 3647 | `_acertoPrevisto()` | 5 |
| 3652 | `_hitmarker()` | 13 |
| 3665 | `_feed()` | 12 |
| 3730 | `_bocaLigada()` | 14 |
| 3769 | `_aimOrigin()` | 5 |
| 3774 | `_updateDoors()` | 13 |
| 3787 | `_makeCtfFlagTex()` | 23 |
| 3810 | `_paintFlagSymbol()` | 9 |
| 3819 | `_flagTexFor()` | 25 |
| 3844 | `_legadoSimbolo()` | 8 |
| 3852 | `_loadCtfSymbols()` | 22 |
| 3874 | `_teamColor()` | 12 |
| 3886 | `_teamInk()` | 7 |
| 3893 | `_factionOf()` | 1 |
| 3894 | `_voiceKey()` | 2 |
| 3896 | `_teamName()` | 1 |
| 3897 | `_teamTag()` | 3 |
| 3900 | `_plaqueta()` | 7 |
| 3907 | `_mirror()` | 2 |
| 3909 | `_defNoLado()` | 1 |
| 3910 | `_initCTF()` | 87 |
| 3997 | `_updateCTF()` | 67 |
| 4064 | `_ctfWin()` | 19 |
| 4083 | `_updateCtfHud()` | 13 |
| 4096 | `_noteHit()` | 18 |
| 4114 | `_dom()` | 1 |
| 4115 | `_input()` | 1 |
| 4116 | `_soltaPagina()` | 1 |
| 4117 | `_requestLock()` | 1 |
| 4118 | `_ponteiroPreso()` | 1 |
| 4119 | `_soltaPonteiro()` | 1 |
| 4120 | `_travaAtalhos()` | 1 |
| 4121 | `_soltaAtalhos()` | 1 |
| 4122 | `_uiV3()` | 1 |
| 4123 | `_naPagina()` | 1 |
| 4124 | `_contaVisita()` | 1 |
| 4125 | `_dmgNumber()` | 1 |
| 4126 | `_teamMarkTex()` | 1 |
| 4127 | `_ensureDolly()` | 1 |
| 4128 | `_tickDolly()` | 1 |
| 4128 | `_apresentarQuadro()` | 1 |
| 4129 | `_dollyDescartado()` | 2 |
| 4131 | `_banner()` | 1 |
| 4132 | `_deathFeedback()` | 1 |
| 4133 | `_cegarJogador()` | 1 |
| 4134 | `_limparCegueira()` | 1 |
| 4135 | `_tickCegueiraJogador()` | 1 |
| 4136 | `_capturarRetida()` | 1 |
| 4137 | `_telasDescartadas()` | 1 |
| 4138 | `_makeSmokeTex()` | 1 |
| 4139 | `_makeCtfZoneTex()` | 1 |
| 4140 | `_brilhoDoCeu()` | 2 |
| 4142 | `_montaEfeitos()` | 1 |
| 4143 | `_updateFx()` | 1 |
| 4144 | `_desenhaRota()` | 1 |
| 4145 | `_fxSet()` | 1 |
| 4146 | `_flash()` | 1 |
| 4147 | `_tracer()` | 1 |
| 4148 | `_puff()` | 1 |
| 4149 | `_impactSfx()` | 1 |
| 4150 | `_fleshImpact()` | 1 |
| 4151 | `_bloodSpatter()` | 1 |
| 4152 | `_bloodPoolAt()` | 1 |
| 4153 | `_landingFx()` | 1 |
| 4154 | `_ejectCasing()` | 2 |
| 1193 | `_buildEnv()` | 57 |
| 2853 | `_montaArma()` | 1 |
| 2696 | `_applyVmVisibility()` | 36 |
| 3740 | `_enquadraArma()` | 1 |
| 3741 | `_vestirMaos()` | 1 |
| 3742 | `_armaNoSpawn()` | 1 |
| 3743 | `_armaTrocada()` | 1 |
| 3744 | `_sacaArma()` | 1 |
| 3745 | `_largaArma()` | 1 |
| 3746 | `_recargaNaMao()` | 1 |
| 3747 | `_recargaNaMaoParou()` | 1 |
| 3748 | `_tiroNaMao()` | 1 |
| 3749 | `_coiceNaMao()` | 1 |
| 3750 | `_claraoDoTiro()` | 1 |
| 3751 | `_facadaNaMao()` | 1 |
| 2944 | `_inspectWeapon()` | 8 |
| 2952 | `_cancelInspect()` | 4 |
| 3744 | `_origemTracerJogador()` | 25 |
| 3755 | `_miraNaTela()` | 1 |
| 3756 | `_armaNoQuadro()` | 1 |
| 3757 | `_armaDescartada()` | 2 |
| 2873 | `_granadaNaMao()` | 1 |
| 2874 | `_guardaGranada()` | 1 |
| 2875 | `_arremessoNaMao()` | 2 |
| 4156 | `setCamView()` | 1 |
| 4157 | `_toggleCamView()` | 1 |
| 4158 | `_swapShoulder()` | 1 |
| 4159 | `_ensurePlayerTP()` | 1 |
| 4160 | `_updatePlayerTP()` | 1 |
| 4162 | `_tpDeath()` | 1 |
| 4163 | `_tpRevive()` | 1 |
| 4164 | `_sincronizarArmaduraVisual()` | 2 |
| 4166 | `_updatePlayer()` | 375 |
| 4541 | `_footstepSurface()` | 15 |
| 4556 | `_updatePickups()` | 92 |
| 4648 | `_botPegaArma()` | 5 |
| 4653 | `_wpnMode()` | 7 |
| 4660 | `_botWeapon()` | 10 |
| 4670 | `_municaoInfinita()` | 1 |
| 4671 | `_pickupAllowed()` | 8 |
| 4679 | `_slotPrimaria()` | 1 |
| 4680 | `_largarArma()` | 3 |
| 4683 | `_grabNearPickup()` | 10 |
| 4693 | `_grabPickup()` | 25 |
| 4718 | `refreshPickupModels()` | 1 |
| 4719 | `_armasDoMapaPostas()` | 1 |
| 4720 | `_armaCaiu()` | 1 |
| 4721 | `_armaPega()` | 1 |
| 4722 | `_armaDisponivel()` | 1 |
| 4723 | `_armaSumiu()` | 1 |
| 4724 | `_armaAoAlcance()` | 1 |
| 4725 | `_chaoVaiEsvaziar()` | 1 |
| 4726 | `_chaoDescartado()` | 2 |
| 4728 | `_dropWeapon()` | 12 |
| 4740 | `_objectiveEvent()` | 2 |
| 4742 | `_sumirDrop()` | 37 |
| 4779 | `_spawnY()` | 3 |
| 4782 | `_spawnYaw()` | 8 |
| 4790 | `_pickSpawn()` | 25 |
| 4815 | `_respawnPlayer()` | 68 |
| 4883 | `_makeTeamMark()` | 20 |
| 4903 | `_trocarPersonagem()` | 19 |
| 4922 | `_syncRemoteWeapon()` | 25 |
| 4947 | `_updateTeamMark()` | 23 |
| 4970 | `_respawnEntity()` | 39 |
| 5009 | `_botOuve()` | 13 |
| 5022 | `_flushTraining()` | 12 |
| 5034 | `_updateRadar()` | 23 |
| 5057 | `_resultadoDaRodada()` | 4 |
| 5061 | `_quadroDoPlacar()` | 9 |
| 5070 | `_showScoreboard()` | 6 |
| 5076 | `_updateWeaponHud()` | 3 |
| 5079 | `_quadroDoRelogio()` | 12 |
| 5091 | `_updateHud()` | 19 |
| 5110 | `update()` | 100 |
| 5210 | `dispose()` | 65 |

</details>

<details><summary><strong>Índice completo de <code>bot-regras.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 6 | `BOT_AIM_PITCH` | 4 |
| 23 | `BOT_OUVE_PASSO` | 22 |
| 49 | `BOT_TOKEN_REST` | 3 |
| 52 | `chavesDosBots` | 46 |

</details>

<details><summary><strong>Índice completo de <code>bot-rota.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 4 | `comRotaDeBot` | 4 |
| 8 | `_suavizaDestinoEscolta()` | 35 |
| 43 | `_botSeparation()` | 65 |
| 108 | `_freeYaw()` | 28 |
| 136 | `_pullString()` | 24 |
| 160 | `_walkReach()` | 33 |
| 193 | `_wpComp()` | 17 |
| 210 | `_findPathLocal()` | 23 |
| 233 | `_botCtf()` | 134 |

</details>

<details><summary><strong>Índice completo de <code>bots.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|

</details>

<details><summary><strong>Índice completo de <code>bot-tiro.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 10 | `comTiroDeBot` | 3 |
| 13 | `_posturaBot()` | 5 |
| 18 | `_botEye()` | 4 |
| 22 | `_olhoAlvo()` | 4 |
| 26 | `_enemyOf()` | 9 |
| 35 | `_duelToken()` | 23 |
| 58 | `_botMelee()` | 27 |
| 85 | `_origemTiroBot()` | 4 |
| 89 | `_miraTiroBot()` | 13 |
| 102 | `_resolverTiroBot()` | 11 |
| 113 | `_danoTiroBot()` | 12 |
| 125 | `_aplicarTiroBot()` | 13 |
| 138 | `_dispararBot()` | 30 |
| 168 | `_rastroTiroBot()` | 9 |
| 177 | `_bocaTiroBot()` | 4 |

</details>

<details><summary><strong>Índice completo de <code>bot-cerebro.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 14 | `comCerebroDeBot` | 12 |
| 26 | `_botCall()` | 21 |
| 47 | `_updateBot()` | 1019 |
| 1066 | `_updateBotNN()` | 73 |
| 1139 | `_botShootNN()` | 21 |

</details>

<details><summary><strong>Índice completo de <code>efeitos.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 7 | `LANDING_FX_STYLE` | 8 |
| 15 | `comEfeitos` | 3 |
| 18 | `_montaEfeitos()` | 86 |
| 104 | `_makePuffTexture()` | 10 |
| 114 | `_makeBloodTex()` | 19 |
| 133 | `_makeBloodPoolTex()` | 21 |
| 154 | `_bloodDecal()` | 16 |
| 170 | `_makeBloodFx()` | 21 |
| 191 | `_bloodSpatter()` | 18 |
| 209 | `_bloodPoolAt()` | 6 |
| 215 | `_updateBlood()` | 14 |
| 229 | `_makeFlashTex()` | 21 |
| 250 | `_makeFlashSoftTex()` | 8 |
| 258 | `_makeFlashCoreTex()` | 11 |
| 269 | `_fleshImpact()` | 38 |
| 307 | `_fxVoice()` | 9 |
| 316 | `_impactSfx()` | 17 |
| 333 | `_tintFx()` | 18 |
| 351 | `_tracer()` | 30 |
| 381 | `_landingFx()` | 27 |
| 408 | `_puff()` | 39 |
| 447 | `_holeDecalMat()` | 8 |
| 455 | `_flash()` | 62 |
| 517 | `_updateFx()` | 75 |
| 592 | `_desenhaRota()` | 19 |
| 611 | `_tickRoutePings()` | 12 |
| 623 | `_ejectCasing()` | 17 |
| 640 | `_fxSet()` | 1 |
| 641 | `aplicarEfeitosAdaptativos()` | 20 |

</details>

<details><summary><strong>Índice completo de <code>granadas.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 6 | `comGranadas` | 3 |
| 9 | `_updateSmokeHud()` | 7 |
| 16 | `_grenadeSpatial()` | 14 |
| 30 | `_spawnGrenade()` | 25 |
| 55 | `_throwNade()` | 30 |
| 85 | `_throwSmoke()` | 1 |
| 86 | `_throwFrag()` | 3 |
| 89 | `_flashLiberada()` | 2 |
| 91 | `_equipNade()` | 18 |
| 109 | `_unequipNade()` | 11 |
| 120 | `_explodeFrag()` | 25 |
| 145 | `_carregarFlashMint()` | 13 |
| 158 | `_flashProvisoria()` | 17 |
| 175 | `_cegueiraDe()` | 9 |
| 184 | `_popFlash()` | 47 |
| 231 | `_corDaFumaca()` | 16 |
| 247 | `_popSmoke()` | 25 |
| 272 | `_updateGrenades()` | 36 |

</details>

<details><summary><strong>Índice completo de <code>movimento.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 7 | `COLIDE_FOLGA` | 7 |
| 15 | `MOVE_MUL` | 6 |
| 21 | `WALK_MUL` | 4 |
| 25 | `STEP_H` | 3 |
| 41 | `comMovimento` | 16 |
| 57 | `_collide()` | 19 |
| 76 | `_collideGrade()` | 25 |
| 101 | `_collideRot()` | 22 |
| 123 | `_mantleAlcance()` | 67 |
| 190 | `_mantleColliders()` | 10 |
| 200 | `_mantleAlcancavel()` | 14 |
| 214 | `_mantleTarget()` | 32 |
| 246 | `_beginMantle()` | 16 |
| 262 | `_stepMantle()` | 29 |
| 291 | `_freeSpot()` | 30 |
| 321 | `_retaAndavel()` | 20 |
| 341 | `_walkDepth()` | 12 |
| 353 | `_moveEntity()` | 135 |
| 488 | `_losClear()` | 15 |
| 503 | `_raioBloqueado()` | 11 |

</details>

<details><summary><strong>Índice completo de <code>escolhas-da-partida.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 4 | `ROUNDS_TO_WIN` | 8 |
| 12 | `ROUNDS_MAX` | 4 |
| 17 | `sanitizeRounds` | 5 |
| 22 | `roundsDoCenario` | 10 |
| 33 | `confirmGate` | 10 |
| 43 | `BOT_WEAPON_POOL` | 5 |
| 48 | `pickMatchWeapons` | 9 |
| 57 | `aguardarPreloads` | 8 |
| 65 | `sorteioDoElenco` | 69 |

</details>

<details><summary><strong>Índice completo de <code>arma-na-mao.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 89 | `VMLAB` | 3 |
| 448 | `vmAdsRot` | 4 |
| 28 | `VM_TETO_PX` | 17 |
| 477 | `VM_OFF` | 22 |
| 69 | `ArmaNaMao` | 5 |
| 74 | `_applyVmVisibility()` | 36 |
| 2732 | `_ensureVmPrecisionQa()` | 79 |
| 2811 | `_syncVmPresentation()` | 22 |
| 2833 | `_utilidadeNaMao()` | 7 |
| 2840 | `_vmFov()` | 7 |
| 224 | `_enquadraArma()` | 8 |
| 232 | `_vestirMaos()` | 6 |
| 238 | `_armaNoSpawn()` | 13 |
| 251 | `_armaTrocada()` | 4 |
| 255 | `_sacaArma()` | 6 |
| 261 | `_largaArma()` | 6 |
| 267 | `_recargaNaMao()` | 4 |
| 271 | `_recargaNaMaoParou()` | 5 |
| 276 | `_tiroNaMao()` | 1 |
| 277 | `_coiceNaMao()` | 13 |
| 290 | `_claraoDoTiro()` | 8 |
| 298 | `_facadaNaMao()` | 7 |
| 2928 | `_qaCicloArma()` | 8 |
| 312 | `_inspectWeapon()` | 8 |
| 320 | `_cancelInspect()` | 4 |
| 2956 | `_inspectMix()` | 10 |
| 3045 | `_olhoNaArma()` | 1 |
| 3677 | `_vmTetoTela()` | 10 |
| 3687 | `_muzzleWorld()` | 43 |
| 396 | `_origemTracerJogador()` | 23 |
| 419 | `_miraNaTela()` | 35 |
| 454 | `_armaNoQuadro()` | 186 |
| 2847 | `_vmlabEnsure()` | 14 |
| 2861 | `_vmlabFrame()` | 28 |
| 682 | `_armaDescartada()` | 9 |
| 692 | `_granadaNaMao()` | 1 |
| 693 | `_guardaGranada()` | 1 |
| 694 | `_arremessoNaMao()` | 2 |

</details>

<details><summary><strong>Índice completo de <code>montagem-da-arma.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 17 | `NODE_RUNTIME` | 8 |
| 111 | `VM_MAT_LEGACY` | 4 |
| 429 | `VM_KNOB` | 19 |
| 453 | `vmFovForAspect` | 24 |
| 114 | `MontagemDaArma` | 12 |
| 126 | `_buildEnv()` | 57 |
| 183 | `_montaArma()` | 252 |
| 1250 | `_buildViewModels()` | 3 |
| 1253 | `_vmFrame` | 285 |
| 1538 | `_vmFrame` | 142 |
| 1680 | `_vmMontarTardio` | 15 |

</details>

<details><summary><strong>Índice completo de <code>corpo-3p.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 13 | `Corpo3P` | 3 |
| 16 | `_toggleCamView()` | 6 |
| 22 | `_swapShoulder()` | 8 |
| 30 | `setCamView()` | 20 |
| 50 | `_syncCamViewVis()` | 8 |
| 58 | `_ensurePlayerTP()` | 85 |
| 143 | `_updatePlayerTP()` | 29 |
| 172 | `_updatePlayerTPCamera()` | 110 |
| 4161 | `_updateCrosshairParallax()` | 1 |
| 329 | `_tpDeath()` | 55 |
| 384 | `_tpRevive()` | 19 |
| 403 | `_sincronizarArmaduraVisual()` | 7 |

</details>

<details><summary><strong>Índice completo de <code>itens-no-chao.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 8 | `_armaCaiu()` | 15 |
| 23 | `_armaPega()` | 1 |
| 24 | `_armaDisponivel()` | 1 |
| 25 | `_armaSumiu()` | 1 |
| 26 | `_chaoVaiEsvaziar()` | 6 |
| 32 | `_chaoDescartado()` | 2 |
| 34 | `_armasDoMapaPostas()` | 5 |
| 39 | `_armaAoAlcance()` | 73 |
| 112 | `_assentarNoChao()` | 10 |
| 122 | `refreshPickupModels()` | 24 |

</details>

<details><summary><strong>Índice completo de <code>telas-da-partida.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 11 | `_banner()` | 12 |
| 23 | `_deathFeedback()` | 46 |
| 69 | `_cegarJogador()` | 7 |
| 76 | `_limparCegueira()` | 6 |
| 82 | `_tickCegueiraJogador()` | 18 |
| 100 | `_capturarRetida()` | 9 |
| 109 | `_telasDescartadas()` | 10 |
| 119 | `_makeCtfZoneTex()` | 31 |
| 150 | `_makeSmokeTex()` | 24 |
| 174 | `_brilhoDoCeu()` | 2 |

</details>

<details><summary><strong>Índice completo de <code>pagina-da-partida.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 8 | `QS` | 3 |
| 14 | `_dom()` | 37 |
| 51 | `_input()` | 6 |
| 57 | `_kd` | 74 |
| 131 | `_ku` | 5 |
| 136 | `_md` | 44 |
| 180 | `_mu` | 10 |
| 190 | `_mm` | 20 |
| 210 | `_wh` | 17 |
| 227 | `_cc` | 1 |
| 228 | `_blur` | 1 |
| 229 | `_hiddenInput` | 1 |
| 230 | `_plc` | 21 |
| 251 | `_soltaPagina()` | 13 |
| 264 | `_requestLock()` | 24 |
| 288 | `_travaAtalhos()` | 17 |
| 305 | `_soltaAtalhos()` | 4 |
| 309 | `_ponteiroPreso()` | 1 |
| 310 | `_soltaPonteiro()` | 1 |
| 311 | `_uiV3()` | 2 |
| 313 | `_naPagina()` | 1 |
| 314 | `_contaVisita()` | 6 |
| 320 | `_pauseBackdrop()` | 8 |
| 328 | `_dmgNumber()` | 21 |
| 349 | `_teamMarkTex()` | 27 |
| 376 | `_ensureDolly()` | 41 |
| 417 | `_tickDolly()` | 22 |
| 439 | `_dollyDescartado()` | 4 |

</details>

<details><summary><strong>Índice completo de <code>quadro-da-partida.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 5 | `_apresentarQuadro()` | 29 |

</details>

<details><summary><strong>Índice completo de <code>partida-na-tela.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 12 | `Game` | 8 |

</details>

## Validação dos ponteiros escritos à mão

Nenhum ponteiro `arquivo:linha` da prosa aponta para fora do arquivo. ✓

<!-- END:GERADO -->


Gerado no gauntlet de 31/07. Use para saber ONDE mexer e ONDE **não** mexer.

## Índice de `public/js/game.js` (3234 linhas)

| Linhas | Bloco |
|---|---|
| 13–45 | `WEAPONS` — tabela de stats (dmg/mag/rate/reload/spreadHip/spreadScope/recoil/auto/scope/pellets/range) |
| 46–57 | constantes de partida/bot (`ROUND_TIME=99`, `ROUNDS_TO_WIN=3`, `RESPAWN_DELAY=2.5`, `SPAWN_PROT=3`, `BOT_SPEED=3.3`, `BOT_VIEW=45`) |
| 58–65 | `STATIC_CLASS` (arma → classe de VM) |
| 66–106 | `SNIPER_VM` / `RIFLE_VM` / `PISTOL_VM` / `SHOTGUN_VM` (variantes visuais) |
| 107–137 | `vmFovForAspect()` 111, `staticVmKey()` 117, `DED_VM` 127, `vmPreloadClasses()` 131 |
| 141 | `VM_SHRINK = 0.72` |
| 143–156 | `BOT_SKILLS` / `rollBotSkill()` |
| 157–431 | constructor — cena/câmera 172-176, `_buildEnv()` 180, bots 235-274, **rig de luz do VM 276-300**, pools de FX 305-363, `_adsPose` 364-376, `_vmMuzzle` 377-390, CTF 403-412 |
| 432–454 | `_dom()` (refs do HUD) — **ZONA VERMELHA, append-only** |
| 455–473 | `_buildEnv()` — IBL/env map (gradiente → PMREM) |
| 474–882 | `_buildViewModels()` — mãos, `fixVmMaterials` 622, braços GLB 662-683, `_buildStaticVmClass` 692-856 (materiais 716-750, **`VM_FWD` 754-785**, gun-space/muzzle 786-832, attachments 834-855) |
| 883–925 | texturas de FX (`_makePuffTexture`, `_makeFlashTex`, `_makeFlashCoreTex`) |
| 926–1059 | input (teclado/mouse/sensibilidade/rádio) |
| 1060–1208 | rounds / spawn / placar (`_startRound` 1064, `_resetPositions` 1077, rack 1120-1148, `_endRound` 1154, `_endMatch` 1177) |
| 1259–1290 | `setPaused`/`applySettings`/**`_applyQuality()` 1276**/`onResize` |
| 1291–1396 | troca de time + lazy-load de VM (`_applyVmVisibility` 1335, `_ensureStaticVm` 1350) |
| 1397–1447 | `_switchWeapon` 1397, **`_scope()` 1412**, **`_zoomFov()` 1429**, `_startReload` 1438 |
| 1448–1505 | **`_tryShoot()`** (bloom de spread 1467, spread 1468, kick 1481-1487, flash 1489), `_meleeHit` 1494 |
| 1506–1537 | `_fireHitscan()` — raycast + headshot (1527) |
| 1538–1609 | `_damage()` 1538, `_kill()` 1573 |
| 1610–1743 | HUD de combate: `_hitmarker()` 1619, `_dmgNumber()` 1634, `_feed()` 1654, `_wpnIcon` 1680 |
| 1744–1840 | `_tracer()` 1744, `_puff()` 1766, **`_flash()` 1783**, `_muzzleWorld()` 1832 |
| 1841–1922 | `_updateFx()` 1851, `_ejectCasing()` 1906 |
| 1923–2085 | granadas / fumaça |
| 2113–2317 | CTF (`_initCTF` 2113, `_updateCTF` 2159, **`_findPathLocal()` A\* 2225**, `_botCtf` 2247) |
| 2318–2333 | `_collide()` |
| 2334–2512 | **`_updatePlayer()`** — crouch 2345, velmax 2349, accel 2357, atrito 2367, pulo 2379, gravidade 2381, olho 2408, **FOV/ADS 2422-2432**, crosshair 2436, kick/bob/sway 2461-2492, IK 2495 |
| 2513–2612 | pickups / loadout |
| 2613–2644 | respawn / LOS |
| 2645–3034 | **`_updateBot()`** — percepção 2679-2712, combate 2726-2830 (mira 2729, juke 2740, flanco 2770, granada 2783, **chance de acerto 2799**, dano 2814), CTF 2831, roam+A\* 2836-2960, stuck 2975 |
| 3035–3100 | radar |
| 3101–3165 | `_showScoreboard` 3113, **`_updateHud()` 3132** |
| 3166–3204 | **`update(dt)`** — loop principal — **ZONA VERMELHA, append-only** |

## Levers por frente

### GRÁFICOS
- renderer / tonemapping / exposição / sombras: `main.js:26–31` (ACESFilmic, exposure 1.06, PCFSoft)
- bloom + composite (AgX, CA, vinheta, grain): `main.js:33–40` → `bloom.js:14–118` (`COMPOSITE`), `bloom.js:119` (`enableLightBloom`)
- stylize/cel (`?style=1`): `stylize.js:49`
- qualidade (pixelRatio 2/1/0.75, sombras): `game.js:1276` (`_applyQuality`) — **duplicado** com `main.js:26–41`
- IBL/env map: `game.js:455–473` (`_buildEnv`, gradiente 16×128 hardcoded 460-463); VM usa em `game.js:275`
- rig de luz do viewmodel: `game.js:276–300` (key 3.2 / fill 0.8 / rim 0.25 / bounce 1.6 / hemi 0.85)
- luz+fog+céu por mapa: `map.js:268–292`, `map_brasilia.js:264–290`, `map_pool_day.js:1240–1265`, `map_havan.js:413–420`, `map_ferrovelho.js:470–530`
- shadow map 2048² em câmera de 160×160 m = **12,8 cm/texel** (`map_brasilia.js:279` etc.)
- texturas procedurais do mundo: `textures.js:53` (`initTextures`), helpers 4-52
- materiais do VM (metalness/roughness/envMapIntensity): `game.js:716–750`

### ARMAS
- stats: `game.js:13–45`; classe: `game.js:60–65`; heróis: `DED_VM` `game.js:127`
- framing: `VM_FWD` `game.js:754–785`, `VM_SHRINK` `game.js:141`, `VM_GUNSPACE`/`gunBasis`/`buildVmAttachment` `vmattach.js:9/40/49`
- ADS: `_scope` `game.js:1412`, `_zoomFov` `game.js:1429`, `_adsPose` `game.js:364`, interpolação `game.js:2422–2492`
- tiro: `_tryShoot` `game.js:1448`; recoil `RecoilAxis` `springs.js:34` + instância `game.js:859` + recuperação `game.js:2405`
- muzzle: `_flash` `game.js:1783`, pools 330-357, `_vmMuzzle` 377-390; tracers `_tracer` 1744
- feedback: `_hitmarker` `game.js:1619`, `_dmgNumber` 1634, CSS `style.css:195–217`
- som: `audio.js:230` (`_gunshot`), `:319` (`shotWeapon`); chamadas `game.js:1466` e `:2825`
- braços/IK: `fparms.js:149/251`, `ARM_MOUNTS` `game.js:670`; armas no mundo: `weapons.js:31–62`

### UI / MENU
- roteamento: `main.js:117–124` (`show`)
- menu CS: `index.astro:165–241` + `style.css:351–397`
- setup (nick/armas/mapa/bots): `index.astro:183–235` + `main.js:396–508` + `style.css:55–106,398–404`
- times: `index.astro:244–267` + `main.js:783–805` + `style.css:131–147`
- personagens: `index.astro:270–284` + `main.js:219–280` + `style.css:150–164`
- settings/ranking/howto: `index.astro:287–347` + `main.js:724–866`
- **HUD**: `index.astro:349–408` + `game.js:432–454`/`:3132` + `style.css:174–312`
- paleta/tema: `style.css:7–21` (`:root`)

### JOGABILIDADE
- bots: `BOT_SKILLS`/`rollBotSkill` `game.js:146/151`, visão `:48`, reação `:2708`, cadência `:2794`, chance de acerto `:2799`, dano `:2814`
- movimento: maxSp `:2349` (6.6 sprint / 4.7 andar), accel `:2357` (92/23), atrito `:2367` (7/11), pulo `:2379` (vel.y 5.0), gravidade `:2381` (20.6), crouch `:2345`, olho `:2408` (1.62 / -0.52)
- sensibilidade: `game.js:999`
- spawn/rack/respawn: `:1077`, `:1120–1148`, `:2613`
- rounds: `:46`, `:1064`, `:1154`, `:1177`; CTF `:2113–2317` (CAP=3 em `:2160`)
- **BUG/alavanca morta**: `settings.difficulty` é gravado no menu (`main.js:503–508`) mas **nunca lido** — dificuldade é 100% aleatória via `rollBotSkill()`

## Tabela de CONFLITO — quem pode mexer em quê

| Arquivo | Dono no gauntlet | Observação |
|---|---|---|
| `main.js:24–44` (renderer/qualidade) | GRÁFICOS-CORE | UI não toca |
| `main.js:110–160, 396–560, 724–880` (menus) | UI | gráficos não toca |
| `bloom.js`, `stylize.js`, `textures.js` | GRÁFICOS-CORE | exclusivo |
| `map_brasilia.js` | MAPA-BRASILIA | exclusivo |
| `map_pool_day.js` | MAPA-POOL | exclusivo |
| `map_havan.js` | MAPA-HAVAN | exclusivo |
| `map_ferrovelho.js` | MAPA-FERRO | exclusivo |
| `map.js` | GRÁFICOS-CORE | mapa legado |
| `weapons.js`, `vmattach.js`, `springs.js`, `fparms.js` | ARMAS | exclusivo |
| `audio.js` | ARMAS (`_gunshot`/`shotWeapon`) | resto intocado |
| `style.css` linhas 1–172 e 315–460 | UI-MENU | fronteira na l.173 |
| `style.css` linhas 174–312 | UI-HUD | mesma pessoa que UI-MENU nesta rodada |
| `index.astro` 126–347 | UI-MENU | fronteira na l.348 |
| `index.astro` 349–408 | UI-HUD | idem |
| `glbchars.js`, `characters.js` | JOGABILIDADE | materiais de char = combinar antes |

### `game.js` — partição obrigatória (use **só** a ferramenta Edit, NUNCA Write)

| Ranges | Dono |
|---|---|
| 180, 275–300, 455–473, 716–750, 1276–1283 | GRÁFICOS-CORE |
| 13–45, 58–141, 364–390, 474–715, 751–882, 1397–1505, 1506–1537, 1744–1840, 1906–1922 | ARMAS |
| 46–57, 143–156, 199–274, 1060–1208, 2318–2512(**≤2409**), 2513–2644, 2645–3034 | JOGABILIDADE |
| 1538–1743, 3035–3165 | UI (HUD/feedback) |
| 432–454 e 3166–3204 | **ninguém reescreve** — só append de 1-2 linhas quando inevitável |

Zonas de atrito conhecidas: `_tryShoot` (armas+gráficos+áudio), `_updatePlayer` (cortar em 2409), `_buildViewModels:716–750` (materiais compartilhados), cluster `_damage/_kill/_hitmarker/_feed`.
