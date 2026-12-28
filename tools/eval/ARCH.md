# ARCH.md — mapa de arquitetura e de CONFLITO (CS BRASIL / CORO SOLTO)

<!-- BEGIN:GERADO — não edite à mão, rode `npm run arch` -->

> Gerado por `node tools/gen-arch.mjs`. **Não edite este bloco à mão.**
> Versão do jogo: 2.1.0-alpha.160 · `npm run arch` para regenerar · `npm run arch:check` no CI.

## Tamanho dos arquivos indexados

| Arquivo | Linhas | Símbolos |
|---|---:|---:|
| `public/js/game.js` | 10303 | 438 |
| `public/js/bot-regras.js` | 98 | 24 |
| `public/js/bot-rota.js` | 367 | 9 |
| `public/js/bots.js` | 7 | 1 |
| `public/js/bot-tiro.js` | 181 | 15 |
| `public/js/bot-cerebro.js` | 1160 | 5 |
| `public/js/efeitos.js` | 541 | 26 |
| `public/js/granadas.js` | 307 | 18 |
| `public/js/movimento.js` | 512 | 32 |
| `public/js/escolhas-da-partida.js` | 134 | 11 |
| `public/js/corpo-3p.js` | 410 | 13 |
| `public/js/itens-no-chao.js` | 146 | 11 |
| `public/js/telas-da-partida.js` | 176 | 13 |
| `public/js/pagina-da-partida.js` | 446 | 30 |
| `public/js/partida-na-tela.js` | 7 | 1 |
| `public/js/main.js` | 5811 | 449 |
| `public/js/glbchars.js` | 2187 | 157 |
| `public/js/characters.js` | 1243 | 40 |
| `public/js/vmattach.js` | 353 | 3 |
| `public/js/springs.js` | 260 | 28 |
| `public/js/weapons.js` | 361 | 22 |

## Maiores métodos do `Game` — onde o conflito mora

Os 15 maiores somam **3465 linhas (36% do código do `Game`)**. Método grande = PR irrevisável e merge conflitante.

| Linhas | Início | Método | |
|---:|---|---|---|
| 1019 | `bot-cerebro.js:47` | `_updateBot()` | ⚠️ candidato a extração |
| 657 | `game.js:727` | `constructor()` | 🔴 append-only |
| 366 | `game.js:6072` | `_updatePlayer()` | ⚠️ candidato a extração |
| 290 | `game.js:2760` | `_resetPositions()` |  |
| 151 | `game.js:6453` | `_updatePickups()` |  |
| 135 | `movimento.js:351` | `_moveEntity()` |  |
| 134 | `bot-rota.js:233` | `_botCtf()` |  |
| 108 | `game.js:5843` | `_updatePlayerTPCamera()` |  |
| 101 | `game.js:3964` | `_tryShoot()` |  |
| 98 | `game.js:7144` | `update()` | 🔴 append-only |
| 86 | `game.js:5450` | `_initCTF()` |  |
| 81 | `game.js:3154` | `_endMatch()` |  |
| 80 | `game.js:3380` | `_switchTeam()` |  |
| 80 | `game.js:5737` | `_ensurePlayerTP()` |  |
| 79 | `game.js:3498` | `_ensureVmPrecisionQa()` |  |

## Tabela de CONFLITO — resolvida para as linhas de hoje

Declare sua frente antes de editar. Em `game.js` use **só a ferramenta Edit, nunca Write**.
Duas frentes com faixas disjuntas podem rodar em paralelo — foi medido: 3 agentes editaram
faixas disjuntas simultaneamente com zero conflito de conteúdo.

| Frente | Faixas em `game.js` | Arquivos exclusivos |
|---|---|---|
| **ARMAS / VIEWMODEL** | `284–287` `386–480` `510–531` `1397–1684` `3198–3233` `3468–3568` `3640–3786` `3802–3817` `3864–3891` `4210–4252` | `public/js/vmattach.js` `public/js/springs.js` `public/js/weapons.js` `public/js/fparms.js` `public/js/handik.js` `public/js/recoil.js` `public/js/vmlab.js` `public/js/efeitos.js` |
| **BOTS / JOGABILIDADE** | `4333–4456` `6072–6437` | `public/js/bots.js` `public/js/bot-cerebro.js` `public/js/bot-rota.js` `public/js/bot-tiro.js` `public/js/bot-regras.js` `public/js/movimento.js` |
| **MAPAS / MUNDO** | `1520–1576` `2989–3276` `6052–6203` `7817–7972` | `public/js/maps.js` `public/js/mapprops.js` `public/js/map_brasilia.js` `public/js/map_havan.js` `public/js/map_piscina.js` `public/js/map_piscinao_ramos.js` `public/js/map_ferrovelho.js` |
| **GRÁFICOS / FX** | `3085–3099` `4646–4650` | `public/js/bloom.js` `public/js/textures.js` `public/js/vao.js` `public/js/stylize.js` `public/js/gpuparticles.js` `public/js/efeitos.js` `public/js/telas-da-partida.js` |
| **UI / HUD / MENU** | `2678–2698` `2714–2723` `2739–2752` `3739–3739` `3789–3813` `4250–4261` `5169–5191` `5205–5210` `5226–5244` | `public/js/main.js` `public/js/hud-partida.js` `public/js/pagina-da-partida.js` `public/js/radar.js` `public/js/lista-abates.js` `public/js/icones-arma.js` `public/js/menu-armas.js` `public/js/faixa-bandeiras.js` `public/js/status-hud.js` `public/js/placar.js` `public/js/arco-dano.js` `public/style.css` `src/pages/index.astro` |
| **ÁUDIO** | — | `public/js/audio.js` |
| **PERSONAGENS** | — | `public/js/characters.js` `public/js/glbchars.js` `public/js/corpo-3p.js` `public/js/itens-no-chao.js` |
| **SITE / BACKEND** | — | `src/` `supabase/` |

**🔴 Zonas vermelhas (append-only, qualquer frente pode precisar):** `update()` 10128–10225 · `_dom()` 1473–1519 · `constructor()` 824–1472

Nenhuma sobreposição entre frentes — todas as faixas são disjuntas. ✓

Cobertura: **4200 de 10303 linhas (41%)** do `game.js` têm dono declarado. O resto é território neutro — declare a frente mesmo assim.

<details><summary><strong>Índice completo de <code>game.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 72 | `QS` | 3 |
| 78 | `ANNOUNCER_LAB` | 4 |
| 82 | `VMLAB` | 3 |
| 91 | `VM_QA_ADS` | 4 |
| 96 | `FLASH_DEBUG_N` | 3 |
| 99 | `NADE_ESTOQUE` | 8 |
| 107 | `VM_MAT_LEGACY` | 4 |
| 113 | `DROP_TTL` | 8 |
| 167 | `CTF_MATCH_TIME` | 4 |
| 163 | `KILLS_PER_PLAYER` | 7 |
| 170 | `PACE` | 33 |
| 203 | `PAUSE_ARM_MS` | 3 |
| 229 | `MANTLE` | 5 |
| 354 | `RACK_OLD` | 4 |
| 358 | `RACK_RETA` | 25 |
| 383 | `REGEN` | 3 |
| 389 | `ARMADURA_DEBUG` | 3 |
| 393 | `RADIO` | 5 |
| 399 | `MK_LABELS` | 5 |
| 404 | `GUNFEEL` | 4 |
| 409 | `PUNCH_ZOOM` | 3 |
| 412 | `BOCA_CORPO` | 3 |
| 415 | `bocaLocalDaArma` | 22 |
| 454 | `ADS_RAMPA_S` | 3 |
| 458 | `aberturaCone` | 16 |
| 474 | `anguloDeDisparo` | 4 |
| 478 | `coneDoDisparo` | 16 |
| 500 | `D2R` | 3 |
| 499 | `TOUCH_LOOK_RAD_PX` | 4 |
| 503 | `DMG_FALLOFF` | 5 |
| 508 | `HS_MUL` | 3 |
| 511 | `BALL_CLASS` | 5 |
| 516 | `STATIC_CLASS` | 75 |
| 592 | `VM_KNOB` | 19 |
| 611 | `vmAdsRot` | 4 |
| 616 | `vmFovForAspect` | 24 |
| 640 | `VM_OFF` | 22 |
| 662 | `vmOffY` | 35 |
| 697 | `VMP` | 6 |
| 703 | `BOT_SKILLS` | 11 |
| 715 | `diffKey` | 4 |
| 724 | `diffMul` | 3 |
| 727 | `sorteiaRegra` | 3 |
| 720 | `rollBotSkill` | 7 |
| 727 | `botTier` | 4 |
| 833 | `aplicarCenarioVida` | 10 |
| 706 | `PAGINA_MUDA` | 4 |
| 759 | `Game` | 3 |
| 649 | 824 | `constructor()` | 🔴 append-only |
| 1520 | `_buildEnv()` | 57 |
| 1577 | `_buildViewModels()` | 3 |
| 1580 | `_vmFrame` | 285 |
| 1865 | `_vmFrame` | 142 |
| 2007 | `_vmMontarTardio` | 15 |
| 2022 | `_texLocal()` | 2 |
| 2335 | `_comandosDoToque()` | 27 |
| 2531 | `_releaseInput()` | 11 |
| 2542 | `_touchLook()` | 12 |
| 2554 | `_syncTouchWeps()` | 18 |
| 2572 | `_aimAssist()` | 28 |
| 2650 | `espectando()` | 2 |
| 2652 | `_acceptInput()` | 7 |
| 2659 | `travarEntrada()` | 13 |
| 2672 | `_chatSeguraPausa()` | 5 |
| 2684 | `_radioShow()` | 6 |
| 2690 | `_radioUi()` | 10 |
| 2700 | `_emoteToggle()` | 10 |
| 2710 | `_emoteMods()` | 12 |
| 2722 | `_emoteAnel()` | 4 |
| 2726 | `_emoteUi()` | 22 |
| 2748 | `_emoteClose()` | 6 |
| 2754 | `_emotePick()` | 11 |
| 2765 | `_emoteCtrl()` | 4 |
| 2769 | `_emoteStop()` | 10 |
| 2779 | `_emoteTick()` | 7 |
| 2786 | `_radioPick()` | 20 |
| 2806 | `_abilityNotice()` | 10 |
| 2816 | `_resetSliceAbilities()` | 9 |
| 2825 | `_stackTrace()` | 28 |
| 2853 | `_updateMotocaCharge()` | 10 |
| 2863 | `_recordRoutePoint()` | 11 |
| 2874 | `_routePing()` | 23 |
| 2909 | `_objectiveInteractionMultiplier()` | 14 |
| 2923 | `start()` | 5 |
| 2928 | `_startAnnouncerLab()` | 9 |
| 2937 | `_startRound()` | 52 |
| 288 | 2989 | `_resetPositions()` |  |
| 3277 | `_checkCtfAlvo()` | 13 |
| 3290 | `_checkPace()` | 13 |
| 3303 | `_cerimoniaCorpos()` | 4 |
| 3307 | `_retomarCorposDaCerimonia()` | 4 |
| 3311 | `_endRound()` | 38 |
| 3349 | `_roundWinnerVoice()` | 12 |
| 3361 | `_fimDaPartida()` | 13 |
| 3374 | `_modeId()` | 1 |
| 3375 | `_teamPopulation()` | 5 |
| 80 | 3380 | `_endMatch()` |  |
| 3524 | `setPaused()` | 23 |
| 3547 | `_now()` | 3 |
| 3550 | `pauseArmed()` | 1 |
| 3551 | `_syncPauseArm()` | 7 |
| 3558 | `resume()` | 4 |
| 3562 | `applySettings()` | 10 |
| 3572 | `_applyQuality()` | 15 |
| 3587 | `onResize()` | 20 |
| 3607 | `_switchTeam()` | 80 |
| 3687 | `_applyVmVisibility()` | 38 |
| 3725 | `_ensureVmPrecisionQa()` | 79 |
| 3804 | `_syncVmPresentation()` | 22 |
| 3826 | `_utilidadeNaMao()` | 7 |
| 3631 | `_vmFov()` | 7 |
| 3833 | `_vmlabEnsure()` | 14 |
| 3847 | `_vmlabFrame()` | 28 |
| 3875 | `_tuneGet()` | 15 |
| 3890 | `_tune()` | 23 |
| 3934 | `_qaCicloArma()` | 8 |
| 3942 | `_cycleWeapon()` | 8 |
| 3950 | `_inspectWeapon()` | 8 |
| 3958 | `_cancelInspect()` | 4 |
| 3962 | `_inspectMix()` | 10 |
| 3972 | `_switchWeapon()` | 43 |
| 4015 | `_deploySfx()` | 7 |
| 4022 | `_scope()` | 18 |
| 4040 | `_zoomFov()` | 5 |
| 3543 | `_escalaMira()` | 6 |
| 3549 | `_olhoNaArma()` | 1 |
| 4045 | `_reloading()` | 1 |
| 4046 | `_startReload()` | 28 |
| 4074 | `_cancelReload()` | 14 |
| 4088 | `_abortarArmaNaMorte()` | 14 |
| 4102 | `_voltarPraBase()` | 16 |
| 4118 | `_armasServidasPelaRecarga()` | 9 |
| 4127 | `_reloadLayers()` | 18 |
| 4145 | `_installRecoil()` | 33 |
| 4178 | `_shotRecoil()` | 13 |
| 100 | 4191 | `_tryShoot()` |  |
| 4291 | `_tryKnifeAttack()` | 15 |
| 4306 | `_meleeHit()` | 16 |
| 4322 | `_meleeRange()` | 5 |
| 4353 | `_distanceDamage()` | 7 |
| 4360 | `_shotDamage()` | 10 |
| 4370 | `_consultarTiro()` | 15 |
| 4385 | `_perfilCabeca()` | 7 |
| 4409 | `_participanteHumano()` | 4 |
| 4486 | `_fireHitscan()` | 28 |
| 4514 | `_targetFromHit()` | 9 |
| 4523 | `_penetrationExit()` | 8 |
| 4531 | `_surfaceOf()` | 27 |
| 4558 | `_armoredTarget()` | 6 |
| 4564 | `_entidadeEscolta()` | 1 |
| 4565 | `_aplicaArmadura()` | 11 |
| 4576 | `_armaduraLigada()` | 1 |
| 4577 | `_equiparArmadura()` | 8 |
| 4585 | `_updateArmaduraHud()` | 13 |
| 4685 | `_damage()` | 51 |
| 4736 | `_playerHurtFx()` | 5 |
| 4741 | `_kill()` | 66 |
| 4807 | `_checkArenaWin()` | 24 |
| 4831 | `_dmgArc()` | 79 |
| 4910 | `_mkBanner()` | 9 |
| 4919 | `_updateKillSequenceHud()` | 13 |
| 4932 | `_resetKillSequence()` | 7 |
| 4939 | `_fragRestockStep()` | 7 |
| 4946 | `_playerKillFeedback()` | 18 |
| 4964 | `_acertoPrevisto()` | 5 |
| 4969 | `_hitmarker()` | 15 |
| 5004 | `_feed()` | 19 |
| 5273 | `_vmTetoTela()` | 10 |
| 5283 | `_muzzleWorld()` | 43 |
| 5326 | `_bocaLigada()` | 13 |
| 5344 | `_origemTracerJogador()` | 25 |
| 5369 | `_aimOrigin()` | 5 |
| 5374 | `_updateDoors()` | 10 |
| 5477 | `_makeCtfFlagTex()` | 23 |
| 5500 | `_paintFlagSymbol()` | 9 |
| 5509 | `_flagTexFor()` | 25 |
| 5534 | `_legadoSimbolo()` | 8 |
| 5542 | `_loadCtfSymbols()` | 22 |
| 5944 | `_teamColor()` | 12 |
| 5956 | `_teamInk()` | 7 |
| 5963 | `_factionOf()` | 1 |
| 5964 | `_voiceKey()` | 2 |
| 5966 | `_teamName()` | 1 |
| 5967 | `_teamTag()` | 6 |
| 5973 | `_plaqueta()` | 17 |
| 5991 | `_mirror()` | 2 |
| 5993 | `_defNoLado()` | 3 |
| 86 | 6052 | `_initCTF()` |  |
| 6138 | `_updateCTF()` | 66 |
| 6204 | `_ctfWin()` | 25 |
| 6492 | `_updateCtfHud()` | 76 |
| 6866 | `_noteHit()` | 17 |
| 1473 | `_dom()` | 47 |
| 2188 | `_input()` | 6 |
| 4252 | `_soltaPagina()` | 1 |
| 2600 | `_requestLock()` | 27 |
| 4254 | `_ponteiroPreso()` | 1 |
| 4255 | `_soltaPonteiro()` | 1 |
| 2627 | `_travaAtalhos()` | 17 |
| 2644 | `_soltaAtalhos()` | 6 |
| 5990 | `_uiV3()` | 1 |
| 4259 | `_naPagina()` | 1 |
| 4260 | `_contaVisita()` | 1 |
| 4984 | `_dmgNumber()` | 20 |
| 8304 | `_teamMarkTex()` | 23 |
| 3460 | `_ensureDolly()` | 41 |
| 3501 | `_tickDolly()` | 23 |
| 4265 | `_dollyDescartado()` | 2 |
| 9827 | `_banner()` | 26 |
| 6883 | `_deathFeedback()` | 45 |
| 5810 | `_cegarJogador()` | 7 |
| 5817 | `_limparCegueira()` | 6 |
| 5823 | `_tickCegueiraJogador()` | 18 |
| 5841 | `_capturarRetida()` | 27 |
| 4640 | `_telasDescartadas()` | 1 |
| 5595 | `_makeSmokeTex()` | 10 |
| 5564 | `_makeCtfZoneTex()` | 31 |
| 4643 | `_brilhoDoCeu()` | 2 |
| 18 | `_montaEfeitos()` | 86 |
| 5384 | `_updateFx()` | 75 |
| 4254 | `_desenhaRota()` | 1 |
| 3913 | `_fxSet()` | 1 |
| 5207 | `_flash()` | 66 |
| 5103 | `_tracer()` | 30 |
| 5160 | `_puff()` | 39 |
| 4651 | `_impactSfx()` | 17 |
| 4604 | `_fleshImpact()` | 38 |
| 2111 | `_bloodSpatter()` | 18 |
| 2129 | `_bloodPoolAt()` | 6 |
| 5133 | `_landingFx()` | 27 |
| 5459 | `_ejectCasing()` | 18 |
| 6941 | `setCamView()` | 19 |
| 6928 | `_toggleCamView()` | 6 |
| 6934 | `_swapShoulder()` | 7 |
| 6968 | `_ensurePlayerTP()` | 80 |
| 7048 | `_updatePlayerTP()` | 26 |
| 7179 | `_updateCrosshairParallax()` | 46 |
| 7225 | `_tpDeath()` | 55 |
| 7280 | `_tpRevive()` | 20 |
| 4598 | `_sincronizarArmaduraVisual()` | 6 |
| 366 | 7436 | `_updatePlayer()` | ⚠️ candidato a extração |
| 7802 | `_footstepSurface()` | 15 |
| 156 | 7817 | `_updatePickups()` |  |
| 7973 | `_botPegaArma()` | 5 |
| 7978 | `_wpnMode()` | 7 |
| 7985 | `_botWeapon()` | 10 |
| 7995 | `_municaoInfinita()` | 1 |
| 7996 | `_pickupAllowed()` | 8 |
| 8004 | `_slotPrimaria()` | 1 |
| 8005 | `_largarArma()` | 3 |
| 8008 | `_grabNearPickup()` | 10 |
| 8018 | `_grabPickup()` | 36 |
| 8064 | `refreshPickupModels()` | 24 |
| 5345 | `_armasDoMapaPostas()` | 1 |
| 5346 | `_armaCaiu()` | 1 |
| 5347 | `_armaPega()` | 1 |
| 5348 | `_armaDisponivel()` | 1 |
| 5349 | `_armaSumiu()` | 1 |
| 5350 | `_armaAoAlcance()` | 1 |
| 5351 | `_chaoVaiEsvaziar()` | 1 |
| 5352 | `_chaoDescartado()` | 2 |
| 8088 | `_dropWeapon()` | 20 |
| 8154 | `_objectiveEvent()` | 2 |
| 8108 | `_sumirDrop()` | 36 |
| 8144 | `_spawnY()` | 3 |
| 8147 | `_spawnYaw()` | 8 |
| 8155 | `_pickSpawn()` | 25 |
| 8180 | `_respawnPlayer()` | 48 |
| 8327 | `_makeTeamMark()` | 20 |
| 8347 | `_trocarPersonagem()` | 19 |
| 8366 | `_syncRemoteWeapon()` | 24 |
| 8390 | `_updateTeamMark()` | 21 |
| 8446 | `_respawnEntity()` | 37 |
| 8483 | `_botOuve()` | 15 |
| 9550 | `_flushTraining()` | 13 |
| 91 | 9736 | `_updateRadar()` |  |
| 9853 | `_resultadoDaRodada()` | 4 |
| 9556 | `_quadroDoPlacar()` | 9 |
| 9884 | `_showScoreboard()` | 63 |
| 9947 | `_updateWeaponHud()` | 43 |
| 9649 | `_quadroDoRelogio()` | 12 |
| 138 | 9990 | `_updateHud()` |  |
| 98 | 10128 | `update()` | 🔴 append-only |
| 10226 | `dispose()` | 77 |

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
| 137 | 6349 | `_botCtf()` |  |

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
| 1019 | 8531 | `_updateBot()` | ⚠️ candidato a extração |
| 1066 | `_updateBotNN()` | 73 |
| 1139 | `_botShootNN()` | 21 |

</details>

<details><summary><strong>Índice completo de <code>efeitos.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 438 | `LANDING_FX_STYLE` | 12 |
| 13 | `comEfeitos` | 3 |
| 18 | `_montaEfeitos()` | 86 |
| 2024 | `_makePuffTexture()` | 10 |
| 2034 | `_makeBloodTex()` | 19 |
| 2053 | `_makeBloodPoolTex()` | 21 |
| 2074 | `_bloodDecal()` | 16 |
| 2090 | `_makeBloodFx()` | 21 |
| 191 | `_bloodSpatter()` | 18 |
| 209 | `_bloodPoolAt()` | 6 |
| 2135 | `_updateBlood()` | 14 |
| 2149 | `_makeFlashTex()` | 21 |
| 2170 | `_makeFlashSoftTex()` | 8 |
| 2178 | `_makeFlashCoreTex()` | 10 |
| 269 | `_fleshImpact()` | 38 |
| 4642 | `_fxVoice()` | 9 |
| 316 | `_impactSfx()` | 17 |
| 4668 | `_tintFx()` | 17 |
| 351 | `_tracer()` | 30 |
| 381 | `_landingFx()` | 27 |
| 408 | `_puff()` | 39 |
| 5199 | `_holeDecalMat()` | 8 |
| 455 | `_flash()` | 62 |
| 517 | `_updateFx()` | 75 |
| 592 | `_desenhaRota()` | 19 |
| 2897 | `_tickRoutePings()` | 12 |
| 592 | `_ejectCasing()` | 17 |
| 609 | `_fxSet()` | 1 |
| 3914 | `aplicarEfeitosAdaptativos()` | 20 |

</details>

<details><summary><strong>Índice completo de <code>granadas.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 6 | `comGranadas` | 3 |
| 9 | `_updateSmokeHud()` | 7 |
| 16 | `_grenadeSpatial()` | 14 |
| 30 | `_spawnGrenade()` | 25 |
| 55 | `_throwNade()` | 29 |
| 84 | `_throwSmoke()` | 1 |
| 85 | `_throwFrag()` | 3 |
| 88 | `_flashLiberada()` | 2 |
| 90 | `_equipNade()` | 18 |
| 108 | `_unequipNade()` | 11 |
| 119 | `_explodeFrag()` | 25 |
| 144 | `_carregarFlashMint()` | 13 |
| 157 | `_flashProvisoria()` | 17 |
| 174 | `_cegueiraDe()` | 9 |
| 183 | `_popFlash()` | 47 |
| 230 | `_corDaFumaca()` | 16 |
| 246 | `_popSmoke()` | 25 |
| 271 | `_updateGrenades()` | 36 |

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
| 200 | `_mantleAlcancavel()` | 12 |
| 212 | `_mantleTarget()` | 32 |
| 244 | `_beginMantle()` | 16 |
| 260 | `_stepMantle()` | 29 |
| 289 | `_freeSpot()` | 30 |
| 319 | `_retaAndavel()` | 20 |
| 339 | `_walkDepth()` | 12 |
| 136 | 7300 | `_moveEntity()` |  |
| 486 | `_losClear()` | 15 |
| 501 | `_raioBloqueado()` | 11 |

</details>

<details><summary><strong>Índice completo de <code>escolhas-da-partida.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 4 | `ROUNDS_TO_WIN` | 8 |
| 121 | `ROUNDS_MAX` | 27 |
| 154 | `sanitizeRounds` | 4 |
| 22 | `roundsDoCenario` | 10 |
| 216 | `confirmGate` | 7 |
| 798 | `BOT_WEAPON_POOL` | 5 |
| 803 | `pickMatchWeapons` | 9 |
| 812 | `aguardarPreloads` | 9 |
| 65 | `sorteioDoElenco` | 69 |

</details>

<details><summary><strong>Índice completo de <code>corpo-3p.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 13 | `Corpo3P` | 3 |
| 16 | `_toggleCamView()` | 6 |
| 22 | `_swapShoulder()` | 8 |
| 30 | `setCamView()` | 20 |
| 6960 | `_syncCamViewVis()` | 8 |
| 58 | `_ensurePlayerTP()` | 85 |
| 143 | `_updatePlayerTP()` | 29 |
| 105 | 7074 | `_updatePlayerTPCamera()` |  |
| 282 | `_updateCrosshairParallax()` | 47 |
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
| 8054 | `_assentarNoChao()` | 10 |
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
| 2194 | `_kd` | 73 |
| 2267 | `_ku` | 5 |
| 2272 | `_md` | 44 |
| 2316 | `_mu` | 10 |
| 2326 | `_mm` | 20 |
| 2346 | `_wh` | 17 |
| 2363 | `_cc` | 1 |
| 2364 | `_blur` | 1 |
| 2365 | `_hiddenInput` | 1 |
| 2366 | `_plc` | 24 |
| 251 | `_soltaPagina()` | 13 |
| 264 | `_requestLock()` | 27 |
| 291 | `_travaAtalhos()` | 17 |
| 308 | `_soltaAtalhos()` | 4 |
| 312 | `_ponteiroPreso()` | 1 |
| 313 | `_soltaPonteiro()` | 1 |
| 314 | `_uiV3()` | 2 |
| 316 | `_naPagina()` | 1 |
| 317 | `_contaVisita()` | 6 |
| 2677 | `_pauseBackdrop()` | 7 |
| 331 | `_dmgNumber()` | 21 |
| 352 | `_teamMarkTex()` | 27 |
| 379 | `_ensureDolly()` | 41 |
| 420 | `_tickDolly()` | 22 |
| 442 | `_dollyDescartado()` | 4 |

</details>

<details><summary><strong>Índice completo de <code>partida-na-tela.js</code> (todos os símbolos)</strong></summary>

| Linha | Símbolo | Linhas |
|---:|---|---:|
| 8 | `Game` | 8 |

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
