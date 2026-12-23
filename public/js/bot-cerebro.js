/* O que o bot decide a cada quadro: alvo, destino, hora de atirar. */
import * as THREE from 'three';
import { sense } from './botbrain/sense.js';
import { buildState } from './botbrain/features.js';
import { WEAPONS } from './data/weapons.js';
import { direcaoDesviada } from './ballistics.js';
import { FLASH_ERRO_MIRA } from './flashbang.js';
import {
  BOT_SPEED, BOT_VIEW, BOT_VIEW_SNIPER, BOT_VIEW_ALERT, BOT_AIM_PITCH, BOT_CROWD_HOLD, YAW_CAP,
  BOT_HS_MAX, BOT_REACT_MIN, BOT_FOCUS_MIN, BOT_FOV_HALF, BOT_PERIF, BOT_SPRAY_K, BOT_BURST_PAUSE,
  BOT_EYE,
} from './bot-regras.js';

export const comCerebroDeBot = (Base, {
  BOT_FAIR, BOT_MOVE2, BOT_CROWD, BOT_SENTIDOS, REGEN, REGEN_DELAY, REGEN_RATE, BALL_CLASS,
  sorteiaRegra, poseCharacter,
}) => class extends Base {
  /* RÁDIO DOS BOTS: o sistema de rádio existia só pro jogador — o time era mudo, então nada
     do que os bots faziam chegava ao jogador como informação. Aqui, ao ENGATAR um alvo, o bot
     grita o contato no mesmo log do rádio (cooldown global de 5s pra não virar tagarelice) e,
     se for ALIADO do jogador, isso é a única pista de "tem briga ali" fora do radar.
     NÓ DEDICADO: não há jogador local nem DOM; o engate vira `_voiceSnap='radio'` no snapshot
     (room.js serializa, netcodec manda como contador v5) e cada cliente decide distância, lado
     e voz em NetGame.voice(). Antes o canal `voice` existia no protocolo mas ninguém o
     preenchia — o multiplayer era um time mudo. */
  _botCall(b, target) {
    if (this.state !== 'live') return;
    if (this.time < (this._radioCd || 0)) return;
    if (this.dedicated) { this._radioCd = this.time + 5; b._voiceSnap = 'radio'; return; }
    if (!this.el || !this.el.radioLog) return;
    if (b.pos.distanceTo(this.player.pos) > 55) return;   // longe demais: não escutaria
    this._radioCd = this.time + 5;
    const mine = b.team === this.player.team;
    const lines = mine
      ? ['Contato!', 'Tô vendo um aqui!', 'Inimigo na minha frente!', 'Cobre eu que eu vou!']
      : ['Achei um!', 'Tá aqui, ó!'];
    if (!mine && Math.random() < 0.6) return;             // inimigo fala menos (não entrega tudo)
    this.hud.radio.diz(`${b.name} (RÁDIO): ${lines[(Math.random() * lines.length) | 0]}` +
      (target === this.player ? ' — é você!' : ''), { duraMs: 3600, opacidade: mine ? '1' : '0.75' });
    try {
      this.sfx.characterVoice(b.def?.id, 'radio', {
        fallbackFaction: this._voiceKey(b.team), interrupt: false,
      });
    } catch {}
  }

  _updateBot(b, dt) {

    if (this.objective?.updateBot(b, dt)) return;
    if (b._remote) {
      /* Corpo com dono: cliente interpola do snapshot; servidor cuida do ciclo de vida dele.
         O respawn é chamado AQUI porque corpo de gente não passa pela IA. Ver docs/MULTIPLAYER.md. */
      if (this.online) { this._mp?.updateRemoteBot(b, dt); return; }
      if (!b.alive) {
        b.deadT = (b.deadT || 0) + dt;
        if (this.time >= b.respawnAt && this.state === 'live') this._respawnEntity(b);
        return;
      }
      if (b._netInput) this._moveEntity(b, b._netInput, dt);
      return;
    }
    const objectiveDestination = this.objective?.botDestination?.(b) || null;
    if (objectiveDestination) this._suavizaDestinoEscolta(b, objectiveDestination, dt);
    // Rumo unitário ao destino de escolta: o escape foge pro LADO do objetivo (ver
    // _freeYaw) — no bolso do balcão o guarda fugia pro lado oposto (24 m do VIP).
    let escortDir = [];
    if (objectiveDestination) {
      const edx = objectiveDestination.x - b.pos.x, edz = objectiveDestination.z - b.pos.z;
      const edn = Math.hypot(edx, edz) || 1;
      escortDir = [edx / edn, edz / edn];
      // BAN DE NÓ ENVELHECE NA ESCOLTA: o objetivo anda, e hop banido não pode envenenar
      // a rota até o fim do round — flush a cada 8 s re-testa (8 bans => guarda a 24 m).
      if (b._banNodes?.size && this.time > (b._banFlushAt || 0)) {
        b._banFlushAt = this.time + 8;
        b._banNodes.clear();
      }
    }
    // `__mutBotYaw`: gancho da botsim-golden (mesmo precedente do __mutAccel) — deriva o rumo
    // do bot pra régua provar que morde. Zero em produção.
    if (this.__mutBotYaw && b.alive) b.yaw += this.__mutBotYaw * dt;
    const g = b.mesh.group;
    // Sem alvo no CTF, mantém a navegação roteirizada até o objetivo.
    if (this._botBrain && this._botBrain.ready && this.botBrainMix > 0 && b.alive && this.state === 'live'
        && !objectiveDestination
        && (!this.ctf || b.target)
        && (!this._botBrainTeam || b.team === this._botBrainTeam)) {   // régua NN contra roteiro
      return this._updateBotNN(b, dt);
    }
    if (!b.alive) {
      b.deadT += dt;
      if (b.mesh.isGLB) {
        b.mesh.ctrl.die(b._matadorPos ? { x: b.pos.x - b._matadorPos.x, z: b.pos.z - b._matadorPos.z } : null);
        b.mesh.ctrl.update(dt, 0, false);
        if (b.deadT > 1.0) g.visible = false; // fall fast, then vanish (no lingering ragdoll)
      } else {
        g.rotation.x = Math.max(-Math.PI / 2, g.rotation.x - dt * 5);
        g.position.y = b.pos.y + Math.max(-0.6, 0 - b.deadT * 0.3);
      }
      if (this.time >= b.respawnAt && (this.state === 'live')) {
        this._respawnEntity(b);
      }
      this._updateTeamMark(b);   // marcador some junto com o corpo (senão fica halo órfão no chão)
      return;
    }
    if (this.state !== 'live') {
      if (b.mesh.isGLB) b.mesh.ctrl.update(dt, 0, false);
      else poseCharacter(b.mesh.parts, 0, 0, this.time);
      return;
    }

    // spawn protection: pisca o modelo enquanto invulnerável
    if (this.time < b.protUntil && this.world.mode !== 'escort') g.visible = Math.floor(this.time * 12) % 2 === 0;
    else if (!g.visible) g.visible = true;

    // REGEN do bot (mesma regra do jogador — ver constante REGEN): sem isto o bot que trocou
    // tiro uma vez fica marcado pra morrer e o combate vira "quem encostou primeiro ganha".
    if (b.hp < (b._lastHp === undefined ? 100 : b._lastHp)) { b._hurtAt = this.time; b.alertUntil = this.time + 6; }
    b._lastHp = b.hp;
    if (REGEN && b.hp < 100 && this.time - (b._hurtAt || -99) > REGEN_DELAY) b.hp = Math.min(100, b.hp + dt * REGEN_RATE);

    // --- think: target acquisition
    b.think -= dt;
    if (b.think <= 0) {
      // think ESCALONADO (0.10-0.22s) em vez de 0.16 travado: 8 bots pensando no mesmo frame
      // dão um pico de raycast e, pior, reagem todos juntos (leitura de "enxame sincronizado").
      b.think = 0.10 + sorteiaRegra(this) * 0.12;
      // Alcance de visão: base 45m, 82m com luneta (o jogador de AWP a 100m era literalmente
      // impune — o bot não podia nem SABER que estava sendo alvejado), 64m quando alerta
      // (levou tiro ou ouviu tiro perto nos últimos segundos).
      const W0 = WEAPONS[b.weapon];
      const view = Math.max(W0 && (W0.scope || W0.spreadScope) ? BOT_VIEW_SNIPER : BOT_VIEW,
        this.time < (b.alertUntil || 0) ? BOT_VIEW_ALERT : 0);
      let best = null, bd = 1e9;
      // FLASH: no branco cheio o bot não enxerga ninguém. Sem `best`, cai no ramo de alvo
      // perdido abaixo: `_losLost` fecha o gatilho e, passado o grace, ele larga o alvo.
      const cegoTotal = this.time < (b.cegoTotalAte || 0);
      for (const e of (cegoTotal ? [] : this._enemyOf(b))) {
        const d = b.pos.distanceTo(e.pos);
        // BOT_VIEW < map length: with 70m+ sight on the open esplanade both teams
        // acquired from spawn and the round became a stand-still snipe loop (100 dmg
        // bot-vs-bot = first hit kills) — nobody roamed. 45m forces bots to close
        // in through mid-map, so the varied roam routes actually play out.
        if (d < bd && d < view) {
          // CONE DE VISÃO (ver SENTIDOS DO BOT): alvo NOVO só dentro dos 120° da frente.
          if (BOT_SENTIDOS && !this.__mutBot360 && e.isPlayer && e !== b.target && d > BOT_PERIF && this.time >= (b.alertUntil || 0)) {
            const ang = Math.atan2(e.pos.x - b.pos.x, e.pos.z - b.pos.z) - b.yaw;
            if (Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) > BOT_FOV_HALF) continue;
          }
          const eye = this._botEye(b);
          const teye = this._olhoAlvo(e);
          if (this._losClear(eye, teye)) { best = e; bd = d; }
        }
      }
      if (best) {
        b._losLost = false; b._lostAt = 0;
        if (b.target !== best) {
          b.target = best;
          // REAÇÃO HUMANA: era uniforme (0.3-0.8)/(skill*1.5) — todo bot do mesmo tier reagia
          // dentro de uma janela de 30ms e nunca "cochilava". Agora é uma distribuição com
          // MODA e CAUDA (soma de 3 uniformes = quase-normal + 12% de lapso de atenção):
          // 'bom' fica ~230ms típico, mas erra pra 600ms de vez em quando, como gente.
          const g = (sorteiaRegra(this) + sorteiaRegra(this) + sorteiaRegra(this)) / 3;   // ~normal em [0,1]
          const lapse = sorteiaRegra(this) < 0.12 ? 0.28 + sorteiaRegra(this) * 0.35 : 0;
          // PISO de reação: sem ele o tier 'muito bom' reagia em 90 ms — abaixo do reflexo
          // humano (~180-250 ms), que é literalmente a definição de "parece cheater".
          const react = (0.13 + g * 0.34) / Math.max(0.4, b.skill) + lapse;
          b.reactAt = this.time + (BOT_FAIR ? Math.max(BOT_REACT_MIN, react) : react);
          // TEMPO DE FOCO: reagir (perceber/virar) e ASSENTAR a mira são coisas diferentes.
          // O 1º tiro só sai depois dos dois — é o que dá ao jogador a janela pra reagir.
          b.focusUntil = b.reactAt + (BOT_FAIR ? BOT_FOCUS_MIN + 0.18 / Math.max(0.4, b.skill) : 0);
          // ao ENGATAR o alvo a mira está fora: começa com erro grande e "arrasta" até ele
          b.aimErr = Math.max(b.aimErr || 0, (BOT_FAIR ? 0.10 : 0.075) + (BOT_FAIR ? 0.07 : 0.05) / Math.max(0.4, b.skill));
          b.burst = 0;
          this._botCall(b, best);   // rádio: avisa o time (comunicação, não telepatia)
        }
      } else if (b.target) {
        // G2-R6A: não derruba o alvo no 1º frame sem LOS — colunas (Havan) e ilhotas
        // (piscinão) quebram a visão por frações de segundo e o bot flapava
        // combate↔roam ("andando pro lado e pro outro", fwdFlips 62-80/min medido).
        // Grace de 1.2s mantendo o alvo (movimento contínuo); o TIRO é bloqueado
        // enquanto stale (sem wallhack — ver o gate _losLost no bloco de fogo).
        if (!b._lostAt) b._lostAt = this.time;
        b._losLost = true;
        // PERDA DE TRACKING: sumiu de vista, a mira "solta" o alvo. Reaparecendo, o bot tem
        // que reconquistar a precisão (é o que dá valor a quebrar linha de visão / peek).
        b.aimErr = Math.min(0.26, (b.aimErr || 0) + 0.045);   // por tick de think (~0.16s)
        // #281: FUMAÇA não é "alvo sumiu" — ele continua lá atrás. Com o grace comum de
        // 1.2s o bot largava o alvo, virava roam ("barata tonta") e inimigos se cruzavam
        // no meio da nuvem sem nunca re-engatar. Enquanto uma nuvem OPACA bloqueia o
        // segmento, o grace estica p/ 4s: segura a direção e re-engata assim que abre.
        // O gate de tiro (_losLost) continua fechado — não atira no que não vê.
        // A escolta mantém a memória da ameaça durante o reagrupamento; `_losLost`
        // continua fechando o gatilho até a visão ser realmente recuperada.
        let grace = objectiveDestination ? 4.0 : 1.2;
        for (const s of this._smokes) {
          if (!s._opaque) continue;
          const ab = b.target.pos.clone().sub(b.pos);
          const t = Math.max(0, Math.min(1, s.center.clone().sub(b.pos).dot(ab) / (ab.lengthSq() || 1)));
          if (b.pos.clone().addScaledVector(ab, t).distanceToSquared(s.center) <= s.radius * s.radius) { grace = 4.0; break; }
        }
        if (this.time - b._lostAt > grace) { b.target = null; b._losLost = false; b._lostAt = 0; }
      }
    }
    // A formação limita o deslocamento sem apagar a memória de combate. A velocidade do
    // centro decide se há aproximação estacionária ou acompanhamento de um VIP em marcha.
    const escortCenterMoving = !!objectiveDestination && b._regroupCenterX !== undefined
      && (b._regroupCenterX !== objectiveDestination.centerX || b._regroupCenterZ !== objectiveDestination.centerZ);
    if (objectiveDestination) {
      b._regroupCenterX = objectiveDestination.centerX;
      b._regroupCenterZ = objectiveDestination.centerZ;
    }
    const slotSx = objectiveDestination ? b.pos.x - objectiveDestination.x : 0;
    const slotSz = objectiveDestination ? b.pos.z - objectiveDestination.z : 0;
    let formationPull = !!objectiveDestination && (
      (b.pos.x - objectiveDestination.centerX) ** 2 + (b.pos.z - objectiveDestination.centerZ) ** 2 > objectiveDestination.leash * objectiveDestination.leash
      || slotSx * slotSx + slotSz * slotSz > objectiveDestination.slotRadius * objectiveDestination.slotRadius);
    // HISTERESE DA FORMAÇÃO: limiares distintos pra sair/voltar (empurrão não religa);
    // declarado aqui pois mutantes de régua referenciam `formationPull` logo após (TDZ).
    if (formationPull) b._formacaoHoldAte = this.time + 0.35;
    // Hold só com destino vivo: morto o VIP, botDestination vira null e religar o puxão
    // lia objectiveDestination.repath (TypeError no servidor dedicado).
    else if (objectiveDestination && this.time < (b._formacaoHoldAte || 0)) formationPull = true;
    // O estado de bolso vale só até o guarda sair da recuperação e ocupar a formação.
    if (!formationPull && b._regroupEscapePending) b._regroupEscapePending = false;
    // O escape DIRETO não rearma por quadro só porque o centro marchou: sem este hold,
    // a rota era destruída todo quadro na marcha com fachada na frente.
    if ((!formationPull || (escortCenterMoving && this.time > (b._escapeDiretoAt || 0) + 0.75)) && b._regroupDirectEscape) b._regroupDirectEscape = false;

    this._posturaBot(b, !!b.target && b.crouchBias);

    // Lane/coluna do bot (sempre definida): usada tanto no roam quanto pela direção de
    // flanco no combate, pra o time ocupar os DOIS lados do mapa (não só a esquerda).
    if (b.laneX === undefined) {
      // CAUSA-RAIZ #1 do "andando de lado" (medido): a coluna era o literal x∈[-10.5,10.5],
      // um número calibrado à mão para Brasília e aplicado aos QUATRO mapas. Em praca_poderes
      // (±45,5 m) e na Havan (±37,5 m) isso espremia os 8 bots num corredor central de 21 m
      // de largura: eles se encontravam o tempo todo, e a separação de boids (_botSeparation)
      // empurrava lateralmente sem parar — o zigzag que o dono vê. Agora a coluna sai dos
      // BOUNDS REAIS do mapa, com 12% de margem pra não colar na parede.
      const B = this.world.bounds;
      const m = (B.maxX - B.minX) * 0.18;   // margem: a 12% a coluna encostava no muro do perímetro e o bot raspava
      const mates = this.bots.filter((o) => o.team === b.team);
      const ord = Math.max(0, mates.indexOf(b)), n = Math.max(1, mates.length);
      const x0 = B.minX + m, x1 = B.maxX - m;
      b.laneX = this.__mutBotLanes
        ? x0 + (x1 - x0) * sorteiaRegra(this)
        : x0 + (x1 - x0) * (n === 1 ? 0.5 : ord / (n - 1));
      b.roamSeed = ord;
    }
    let moving = 0;
    if (b.target) {
      // --- combat
      const e = b.target;
      const dx = e.pos.x - b.pos.x, dz = e.pos.z - b.pos.z;
      const dist = Math.hypot(dx, dz);
      const hurt = !!this.__mutBotSideCover && b.hp < 40 && this.time - (b._hurtAt || -99) < 4;
      if (hurt && this.time > (b._coverAt || 0)) {
        b._coverAt = this.time + 1.6;
        const te = this._olhoAlvo(e);
        let bestA = b.yaw + Math.PI;
        for (let i = 0; i < 4; i++) {
          const a = b.yaw + Math.PI + (i - 1.5) * 0.6;
          const probe = new THREE.Vector3(b.pos.x + Math.sin(a) * 3.2, b.pos.y + BOT_EYE, b.pos.z + Math.cos(a) * 3.2);
          if (!this._losClear(probe, te)) { bestA = a; break; }
        }
        b._coverYaw = bestA;
      }
      const wantYaw = Math.atan2(dx, dz);
      let dy = wantYaw - b.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      // VIRADA por skill (era dt*7 pra todo mundo): o bot ruim demora a te encarar, o bom
      // te acha na hora. Como o gate de tiro exige |dy|<0.3, isso vira tempo de reação
      // VISÍVEL — dá pra ver o corpo girando antes do primeiro tiro, em vez de snap.
      b.yaw += dy * Math.min(1, dt * (4 + 4.2 * Math.max(0.4, b.skill)));
      b.strafeT += dt;
      // #27: às vezes o bot PLANTA e mira (parado), em vez de sempre jogar de lado. A média/
      // longa distância (e mais ainda quem agacha) segura a posição por 1-3s — dá pra "ver o
      // bot parado mirando", como pedido, e não vira só um walk-strafe infinito.
      if (this.time > (b._holdDecide || 0)) {
        b._holdDecide = this.time + 1.2 + sorteiaRegra(this) * 1.5;
        // NÃO PLANTA DENTRO DO BOLO: com 2+ colegas a menos de 3 m (b._crowd, contado no
        // _botSeparation), segurar ângulo é o que transforma o funil da porta num monte de
        // bonecos parados. Quem está no aperto se mexe — abre espaço e a pilha se desfaz.
        const crowded = BOT_CROWD && (b._crowd || 0) >= BOT_CROWD_HOLD;
        b.holdUntil = (!crowded && dist > 16 && sorteiaRegra(this) < (b.crouchBias ? 0.6 : 0.4)) ? this.time + 1.0 + sorteiaRegra(this) * 1.8 : 0;
      }
      /* PIVÔ PARADO = a "pirueta" que o dono vê. Segurar ângulo é bom; segurar ângulo
         enquanto o alvo dá a volta em você não é — o bot fica plantado girando 360° no
         próprio eixo, com velocidade zero, que é exatamente a leitura de "rodando em volta
         de si mesmo". Gente não faz isso: quando o alvo sai muito do eixo (>40°), você
         REPOSICIONA. Aqui, sair do eixo cancela o hold e o bot volta a andar enquanto vira. */
      if (Math.abs(dy) > 0.5) b.holdUntil = 0;
      const holding = this.time < (b.holdUntil || 0) || !!objectiveDestination;
      /* A banda de distância é a única dona do avanço/recuo; movimento aleatório
         no miolo voltava a cruzar seus próprios limiares. */
      if (BOT_MOVE2 && !this.__mutBotMidWander) {
        b._adv = 0;
        b._lat = 0;
      } else if (this.time > (b._jukeAt || 0)) {
        b._jukeAt = this.time + (BOT_MOVE2 ? 1.9 + sorteiaRegra(this) * 1.7 : 1.1 + sorteiaRegra(this) * 1.3);
        const r = sorteiaRegra(this);
        b._adv = r < 0.45 ? 0 : (r < 0.75 ? (BOT_MOVE2 ? 0.55 : 0.5) : (BOT_MOVE2 ? -0.55 : -0.5));
        b._lat = BOT_MOVE2 ? 0 : (sorteiaRegra(this) < 0.5 ? 0 : (sorteiaRegra(this) < 0.5 ? -0.4 : 0.4));
      }
      /* BANDA DE DISTÂNCIA COM HISTERESE. O degrau anterior era `dist>20 ? … : dist<8 ? -1`:
         dois limiares SEM histerese, num alvo que se mexe. O bot fechava até 8 m, recuava até
         8,1 m, avançava de novo — um ciclo-limite de avança/recua (fwdFlips 30/min medido no
         piscinão). Com histerese ele COMPROMETE com um estado e só troca quando a distância
         muda de verdade: entra em avanço acima de 22 m e só sai abaixo de 17; entra em recuo
         abaixo de 6 m e só sai acima de 9,5. */
      /* A banda acima é de fuzil e nunca chega no alcance de uma faca de 2,4 m (BUG-143):
         arma de corpo a corpo fecha e não recua. Régua: tools/eval/botfaca-check.mjs */
      const alcanceArma = this._meleeRange(b.weapon);
      const corpoACorpo = alcanceArma > 0;
      const rs = b._range || 'mid';
      b._range = corpoACorpo ? (dist > alcanceArma * 0.6 ? 'push' : 'mid')
        : rs === 'push' ? (dist < 17 ? 'mid' : 'push')
        : rs === 'back' ? (dist > 9.5 ? 'mid' : 'back')
        : (dist > 22 ? 'push' : dist < 6 ? 'back' : 'mid');
      let approach = holding ? 0
        : BOT_MOVE2 ? (b._range === 'push' ? 0.9 : b._range === 'back' ? -1 : (b._adv || 0))
        : (dist > 20 ? 0 : dist < 8 ? -1 : (b._adv || 0));
      if (corpoACorpo && !holding) approach = b._range === 'push' ? 1 : Math.max(0, approach);
      /* NUNCA GIRAR PARADO. Restava um caso: alvo fora do eixo (o bot ainda virando) numa
         decisão de "segurar posição" (45% delas dão _adv = 0). Corpo parado + cabeça girando
         é, na tela, a pirueta — e a métrica confirma (voltas/min sobe quando o bot para de
         derivar de lado). Gente que é surpreendida pelo flanco DÁ UM PASSO enquanto vira.
         Então: enquanto o alvo estiver a mais de ~29° do eixo, o passo é pra frente. */
      if (BOT_MOVE2 && !approach && Math.abs(dy) > 0.5 && !objectiveDestination) approach = 0.5;
      const strafe = holding ? 0 : (b._lat || 0);
      const fdx = Math.sin(b.yaw), fdz = Math.cos(b.yaw);   // forward (mesh facing)
      const rdx = Math.cos(b.yaw), rdz = -Math.sin(b.yaw);  // right
      const spd = BOT_SPEED * 0.55;
      b.pos.x += (fdx * approach + rdx * strafe) * spd * dt;
      b.pos.z += (fdz * approach + rdz * strafe) * spd * dt;
      if (hurt) {   // mutante: foge de lado sem virar o corpo
        b.pos.x += Math.sin(b._coverYaw || 0) * BOT_SPEED * 0.8 * dt;
        b.pos.z += Math.cos(b._coverYaw || 0) * BOT_SPEED * 0.8 * dt;
        moving = 1;
      }
      // Reagrupar não muda o yaw que orienta a mira.
      if (formationPull) {
        const Wo = this.world;
        const armRegroupEscape = () => {
          if (!b._regroupEscapePending) b._escapeUntil = 0;
          if (b._regroupEscapePending) {
            b.path = null;
          } else {
            b.path = null;
            b._escapeUntil = Math.max(b._escapeUntil || 0, this.time + 0.35);
            b._regroupEscapePending = true;
            b._escapeYaw = this._freeYaw(b, 2.5, ...escortDir);
            b.repathAt = this.time + 0.3;
          }
        };
        if ((!b.path || this.time > b.repathAt) && this.time >= (b._repathMin || 0) && !b._regroupEscapePending) {
          b._repathMin = this.time + 0.25;
          b.repathAt = this.time + (objectiveDestination.repath || 2.5);
          let fromReg = Wo.nearestWaypoint(b.pos.x, b.pos.z, b.pos.y);
          if (!this._walkReach(b, Wo.waypoints.nodes[fromReg])) {
            const cands = Wo.waypoints.nodes
              .map((n, i) => ({ i, d: (n.x - b.pos.x) ** 2 + (n.z - b.pos.z) ** 2 }))
              .sort((a, c) => a.d - c.d);
            fromReg = -1;
            for (let k = 0; k < Math.min(6, cands.length); k++) {
              if (this._walkReach(b, Wo.waypoints.nodes[cands[k].i])) { fromReg = cands[k].i; break; }
            }
          }
          if (fromReg >= 0) {
            b.path = this._findPathLocal(Wo, fromReg,
              Wo.nearestWaypoint(objectiveDestination.x, objectiveDestination.z, b.pos.y), b._banNodes);
            // Começa no nó de saída quando o próximo não se alcança em linha reta (guarda colado
            // no batente da porta mirava o nó do outro lado da parede e raspava nela).
            b.pathIdx = b.path.length > 1 && !this._walkReach(b, Wo.waypoints.nodes[b.path[1]], 0.3) ? 0 : 1;
          } else armRegroupEscape();
        }
        let regNode = b._regroupEscapePending || b._regroupDirectEscape ? null : objectiveDestination;
        if (!regNode && b.path && b.path.length > 1) {
          const wpReg = Wo.waypoints.nodes;
          while (b.pathIdx < b.path.length - 1
            && Math.hypot(wpReg[b.path[b.pathIdx]].x - b.pos.x, wpReg[b.path[b.pathIdx]].z - b.pos.z) < 1.5) b.pathIdx++;
          regNode = wpReg[b.path[Math.min(b.pathIdx, b.path.length - 1)]];
        }
        const moveRegNode = () => {
          const gx = regNode.x - b.pos.x, gz = regNode.z - b.pos.z, gn = Math.hypot(gx, gz) || 1;
          // PERSEGUIÇÃO AMORTECIDA do ponto de slot: passo proporcional ao vão assenta em
          // ~1 s sem depender de skill; passo cheio flipava de sentido em 60 Hz (régua de órbita).
          // No waypoint o passo para no nó: passar dele fazia o vai-e-vem de 6 cm por quadro.
          const step = regNode === objectiveDestination
            ? Math.min(BOT_SPEED * dt, Math.max(gn * dt * 6, 1e-4))
            : Math.min(BOT_SPEED * dt, gn);
          b.pos.x += (gx / gn) * step;
          b.pos.z += (gz / gn) * step;
          this._collide(b.pos, 0.38);
        };
        if (regNode && this._walkReach(b, regNode)) {
          moveRegNode();
          moving = 1;
        } else if (b.path) {
          // Hop bloqueado usa o banimento e o repath do fallback existente.
          const wpReg = Wo.waypoints.nodes;
          const fallback = wpReg[b.path[Math.min(b.pathIdx, b.path.length - 1)]];
          if (regNode === objectiveDestination && !b._regroupDirectEscape) {
            // O slot direto está obstruído: primeiro um passo físico de escape; a rota
            // por waypoints só retoma depois dele, sem descartar navegação válida.
            b._regroupDirectEscape = true;
            b._escapeDiretoAt = this.time;
            armRegroupEscape();
          } else if (!b._regroupEscapePending && fallback && this._walkReach(b, fallback)) {
            regNode = fallback;
            moveRegNode();
            moving = 1;
          } else {
            (b._banNodes || (b._banNodes = new Set())).add(b.path[Math.min(b.pathIdx, b.path.length - 1)]);
            if (b._banNodes.size > 24) b._banNodes.clear();
            armRegroupEscape();
          }
        } else {
          armRegroupEscape();
        }
        // Escape mantém a mira e não soma um segundo deslocamento neste frame.
        if (this.time < (b._escapeUntil || 0) && !moving) {
          b.pos.x += Math.sin(b._escapeYaw || 0) * BOT_SPEED * dt;
          b.pos.z += Math.cos(b._escapeYaw || 0) * BOT_SPEED * dt;
          this._collide(b.pos, 0.38);
          // Só o passo físico de escape autoriza o próximo A*; sem esse passo o bolso
          // não pode ser contornado por uma rota que começa fora do alcance do corpo.
          b._regroupEscapePending = false;
          moving = 1;
        }
      }
      // FLANCO/AVANÇO: sem isto, com o beeline no inimigo mais próximo TODOS convergiam pro
      // centro. Quando o alvo está LONGE (>20m) o bot avança pela SUA coluna (laneX) rumo à
      // profundidade do inimigo — cada bot empurra seu flanco/meio e os combates se espalham
      // pela largura. De perto, só um puxão suave pra coluna (deadzone 2m) que não atrapalha a mira.
      /* CAUSA-RAIZ #3 do "andando de lado": o avanço de flanco somava um vetor em X-MUNDO
         (rumo a laneX) ENQUANTO o corpo estava travado olhando pro alvo. Resultado: o bot
         translada de lado com a arma apontada pra frente — deslize puro, sem animação que
         case. E o puxão residual (|off|>2) fazia isso até enquanto ele "plantava" pra mirar.
         Agora o approach acima já leva o bot PRA FRENTE quando o alvo está longe (0.9), e a
         coluna só entra como uma correção MUITO suave, proporcional (sem degrau em ±2 m, que
         era o que flipava o sinal), limitada a 22% da velocidade e desligada quando ele está
         segurando ângulo. Sem degrau = sem flip. */
      /* E AGORA: ZERO. A rodada anterior amansou o puxão de coluna (proporcional, 22% da
         velocidade, sem degrau) mas não mudou a natureza dele — continuava sendo TRANSLAÇÃO
         EM X-MUNDO com o corpo travado olhando pro alvo, ou seja, o boneco andando de lado
         sem clipe que case. Medindo agora, 40% dos flips laterais que sobraram acontecem em
         COMBATE, e este é o único deslocamento lateral que restou lá. O objetivo dele
         (espalhar o time pela largura do mapa) já é cumprido pela coluna no ROAM, que é onde
         o bot anda de frente pra onde vai. Em combate o bot avança, recua, segura ou
         reposiciona — sempre com a animação certa. */
      const off = b.laneX - b.pos.x;
      if (BOT_MOVE2 || objectiveDestination) {
        /* sem deslocamento lateral em combate — ver o bloco acima */
      } else if (dist > 20) {
        const lz = Math.sign(dz) || 1, ln = Math.hypot(off, lz) || 1;
        b.pos.x += (off / ln) * BOT_SPEED * 0.85 * dt;
        b.pos.z += (lz / ln) * BOT_SPEED * 0.85 * dt;
        moving = 1;
      } else if (Math.abs(off) > 2) {
        b.pos.x += Math.sign(off) * BOT_SPEED * 0.5 * dt;
      }
      this._collide(b.pos, 0.38);
      moving = Math.max(moving, Math.min(1, Math.abs(approach) + Math.abs(strafe)));
      // #23: bots jogam fumaça de vez em quando (cobrir avanço / quebrar linha de tiro).
      if (b.smokes === undefined) b.smokes = 2;
      if (b.smokes > 0 && this.time > (b._nextNade || 0) && dist > 16 && dist < 55 && sorteiaRegra(this) < dt * 0.12) {
        b.smokes--; b._nextNade = this.time + 10;
        const from = this._botEye(b);
        const tgt = this._olhoAlvo(e);
        const ndir = tgt.clone().sub(from); ndir.y += ndir.length() * 0.18;
        this._spawnGrenade(from, ndir.normalize(), 'smoke', b);
      }
      /* ===== MIRA QUE ARRASTA (b.aimErr = raio angular do erro, em rad) =====
         O bot não "trava" mais no alvo: o erro cai com o TEMPO DE FOCO (exponencial), tem um
         piso por skill, e sobe com a velocidade do alvo, com o recuo de cada tiro e quando o
         alvo some de vista. É isso que produz os padrões humanos — o primeiro tiro erra, o
         terceiro acerta; quem se mexe é mais difícil de acertar; quebrar visão custa caro
         pro bot. Sniper arrasta mais devagar (mira pesada) mas com piso menor. */
      {
        const snip0 = (BALL_CLASS[b.weapon] || 'rifle') === 'sniper';
        const eSp = e.isPlayer ? Math.hypot(e.vel.x, e.vel.z) : BOT_SPEED * 0.6;
        // Piso do erro (rad). Calibrado com o tamanho angular do tronco (atan(0.5/d)): bot
        // 'medio' parado acerta ~1/3 dos tiros a 30 m e ~97% a 10 m; alvo em movimento a 4,5
        // m/s derruba isso pra ~1/3 disso — é o que faz strafar valer a pena.
        // 0.012→0.015 no piso: com o teto de headshot o que sobra é o TRONCO, e o bot acertava
        // tronco demais de longe. O piso é ANGULAR, então distância já pesa sozinha.
        // Piso AUMENTADO (dono: "bots matam fácil demais, parece aimbot"): erra mais, sobretudo
        // de longe e em alvo que se mexe — dá tempo do jogador reagir e ver de onde veio.
        const floorErr = (snip0 ? 0.006 : 0.010) + (BOT_FAIR ? 0.028 : 0.020) / Math.max(0.4, b.skill) + eSp * 0.006 / Math.max(0.5, b.skill);
        // RE-AQUISIÇÃO ENTRE RAJADAS (medido): com rate 2.7 a mira voltava INTEIRA ao piso
        // durante a pausa de ~0,9 s (exp(-2,3) = 10% de resíduo), então TODA rajada começava
        // com um acerto garantido — 4 rajadas = 4 acertos = morte, e a janela travava em
        // ~2,3 s. Com 1,6 sobra ~30% do erro da rajada anterior: o bot precisa de duas
        // rajadas pra reassentar a mira, que é o "re-aquisição entre rajadas" que faltava.
        const rate = (snip0 ? 1.2 : 2.0) * Math.max(0.4, b.skill);
        b.aimErr = floorErr + ((b.aimErr === undefined ? 0.2 : b.aimErr) - floorErr) * Math.exp(-rate * dt);
        b.aimErr = Math.max(0.002, b.aimErr + (sorteiaRegra(this) - 0.5) * 0.02 * dt);   // micro-tremor
        // FLASH: enquanto durar a cegueira o erro não desce de FLASH_ERRO_MIRA (≈34°, nada
        // acerta); no último 1 s ele solta aos poucos e a mira volta a arrastar do zero.
        const cegoResta = (b.cegoAte || 0) - this.time;
        if (cegoResta > 0) b.aimErr = Math.max(b.aimErr, FLASH_ERRO_MIRA * Math.min(1, cegoResta));
      }
      // FACA (w.range): bot de faca disparava hitscan a 40m como se fosse rifle — agora só
      // "ataca" no alcance real da arma; longe disso ele avança (o approach acima já faz isso).
      const inRange = alcanceArma > 0 ? dist <= alcanceArma : true;
      // fire (bloqueado enquanto o alvo está stale/sem LOS — ver aquisição: sem wallhack)
      // TURNO DE DUELO: contra o JOGADOR só atira quem tem o token (ver _duelToken). Fora do
      // turno o bot continua manobrando/avançando — ele não congela, só não soma fogo.
      /* BUG-03 (1ª metade): `_duelToken` NÃO consulta, ele RESERVA por BOT_TOKEN_HOLD (1,6 s).
         Como esta linha roda TODO FRAME para TODO bot que mira o jogador, um bot que não tinha
         tiro nenhum roubava um dos 2 tokens e o segurava — e os que tinham ficavam mudos.
         MEDIDO (botdiag SIM_SHOOTGATE, 9 sementes × 4 mapas × 180 s, árvore congelada):
           mover a chamada pra DENTRO do if (depois de todos os gates)  3,8 epi | 6,73 s  PIOR
           só negar o token a quem não pode usar (abaixo)               2,4 epi | 5,08 s
           + devolver o token de quem não pode mais usar (_duelToken)   2,0 epi | 4,73 s  <-
           código anterior                                              2,6 epi | 5,23 s
         Por que a correção "óbvia" PIORA: chamada todo frame também é FILA — o bot que serve
         reação/cadência já chega com a permissão na mão e atira no instante em que o gate abre.
         Atrás do if isso vira DISPUTA no instante do gatilho, e quem perde come 1,6 s inteiros
         de silêncio (hasTurn saltou de 19% para 49% dos quadros mudos). O que separa os dois
         casos não é ONDE a chamada mora, é QUEM pode pegar: impedimento DURÁVEL (recarregando,
         cego, fora de alcance) desqualifica; impedimento IMINENTE (reação, foco, cadência) não. */
      const canUse = !b._losLost && inRange && this.time > (b.reloadUntil || 0);
      const hasTurn = !(BOT_FAIR && e.isPlayer) || (canUse && this._duelToken(b));
      const podeAtacar = this.time > b.reactAt && this.time > (b.focusUntil || 0) && this.time > b.nextShotAt && this.time > (b.reloadUntil || 0)
          && Math.abs(dy) < 0.3 && !b._losLost && inRange && hasTurn;
      if (podeAtacar && corpoACorpo) this._botMelee(b, e);
      else if (podeAtacar) {
        /* ===== TIRO DO BOT =====
           ANTES: dano FIXO (63 no jogador / 100 no bot), cadência 0.75-3.5s igual pra P90 e
           AWP, e um sorteio de acerto invisível (até 92%) que ignorava a parede no caminho.
           AGORA: a ARMA manda em dano/cadência/pente/recarga; o acerto é GEOMÉTRICO (o desvio
           sorteado tem que caber no tamanho angular do alvo — daí a distância pesa sozinha);
           e a bala testa o MUNDO antes do alvo (fim do acerto atrás de parede). */
        const Wb = WEAPONS[b.weapon] || WEAPONS.ak;
        const bcls = BALL_CLASS[b.weapon] || 'rifle';
        const sniper = bcls === 'sniper';
        if (b.mag === undefined) b.mag = Wb.mag || 30;
        b.mag--;
        b.revealedAt = this.time;
        // cadência: dentro da rajada = a da ARMA; entre rajadas, pausa humana por skill.
        if (Wb.auto) {
          if (b.burst > 0) { b.burst--; b.nextShotAt = this.time + Wb.rate * (1 + sorteiaRegra(this) * 0.15); }
          else {
            // RAJADA CURTA (ver BOT_SPRAY_K/b): era 1-6 tiros e MAIOR de perto — a rajada de
            // 6 tiros a 8 m entregava 4 acertos em 0,25 s. Agora 1-3 tiros, e a mais curta é
            // justamente a de perto, onde cada acerto dói mais.
            b.burst = BOT_FAIR ? (dist < 14 ? 1 : 2) + ((sorteiaRegra(this) * 2) | 0)
              : 1 + ((sorteiaRegra(this) * (dist < 14 ? 5 : 3)) | 0);
            const pause = (BOT_FAIR ? BOT_BURST_PAUSE + sorteiaRegra(this) * 0.6 : 0.35 + sorteiaRegra(this) * 0.55) / Math.max(0.5, b.skill);
            /* Escort formation caps burst pauses at 1.5 s; regroup keeps normal cadence. */
            b.nextShotAt = this.time + (BOT_FAIR && objectiveDestination && !formationPull ? Math.min(pause, 1.5) : pause);
          }
        } else {
          // semi-auto: 0,3 s entre tiros de escopeta de 30 de dano também era melt.
          b.nextShotAt = this.time + Math.max(Wb.rate, (sniper ? 0.85 : (BOT_FAIR ? 0.55 : 0.3)) + sorteiaRegra(this) * (BOT_FAIR ? 0.6 : 0.5)) / Math.max(0.5, b.skill);
        }
        if ((Wb.mag || 0) > 0 && b.mag <= 0) { b.reloadUntil = this.time + (Wb.reload || 2.4); b.mag = Wb.mag; b.burst = 0; b.mesh?.ctrl?.reload?.(Wb.reload || 2.4); }
        b.aimErr += (Wb.recoil || 0.01) * (Wb.auto ? 0.6 : 0.4);   // cada tiro tira a mira do lugar (rajada abre)
        const from = this._origemTiroBot(b);
        const teye = this._miraTiroBot(e);
        const tdist = Math.max(1, from.distanceTo(teye));
        // tamanho angular do alvo (meia-largura de tronco ~0.5 m)
        const halfAng = Math.atan2(0.5, tdist);
        const gauss = () => (sorteiaRegra(this) + sorteiaRegra(this) + sorteiaRegra(this) - 1.5) / 1.5;
        const ox = gauss() * b.aimErr, oy = gauss() * b.aimErr * 0.8;
        const off = Math.hypot(ox, oy);
        const acertoAngular = off < halfAng;
        // CABEÇA: continua sendo consequência de mirar bem (off pequeno), mas com TETO
        // absoluto de 7% — sem isso o bot 'bom' virava o cheater que o dono descreveu.
        const hsChance = BOT_FAIR ? Math.min(BOT_HS_MAX, 0.05 * b.skill) : 0.16 * b.skill;
        const sorteioCabeca = acertoAngular && off < halfAng * 0.35 && sorteiaRegra(this) < hsChance;
        const dir = direcaoDesviada(from, teye, ox, oy);
        const resultado = this._dispararBot(b, from, dir, Wb, sorteioCabeca);
        const hit = !!resultado?.ent;
        const blocked = !!resultado?.object && resultado.dist < tdist - .4;
        const end = resultado?.point || from.clone().addScaledVector(dir, 120);
        if (!hit && resultado?.object && Math.random() < .5) this._puff(resultado.point, resultado.n, resultado.sup, false);
        /* COICE PROPORCIONAL AO ALVO (ver BOT_SPRAY_K). Somado DEPOIS de resolver o tiro: o
           1º tiro da rajada continua encostando (o jogador precisa sentir "levei tiro"), o 2º
           e o 3º abrem. Em múltiplos do tamanho angular do alvo pra degradar igual a 6 m e a
           40 m; o clamp mantém o valor ABSOLUTO sensato (nem colar no ombro a 60 m, nem virar
           28° de erro a 3 m, que seria bot cego no encostado). */
        if (BOT_FAIR) {
          const kickBase = Math.max(0.013, Math.min(0.075, halfAng));
          b.aimErr += kickBase * BOT_SPRAY_K * (Wb.auto ? 1 : 1.35);
        }
        // COMUNICAÇÃO: quem atira acorda os colegas por perto (abre a visão deles por 6s) —
        // é o motivo de o combate "puxar" gente em vez de acontecer em bolhas isoladas.
        for (const o of this.bots) {
          if (o === b || !o.alive || o.team !== b.team) continue;
          if (Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z) < 30) o.alertUntil = Math.max(o.alertUntil || 0, this.time + 6);
        }
        // whizz: quase-acerto no JOGADOR = projétil passando do ouvido (mix por distância).
        // `blocked` evita o whizz de uma bala que parou na parede antes de chegar perto.
        if (!hit && !blocked && e.isPlayer) {
          const toEar = this.camera.position.clone().sub(from);
          const along = toEar.dot(dir);
          if (along > 0) { const perpSq = toEar.lengthSq() - along * along; if (perpSq > 0 && perpSq < 9) this.sfx.whizz(Math.sqrt(perpSq)); }
        }
        // som da arma REAL do bot com MIX POR DISTÂNCIA no synth (perto=crack, longe=boom)
        // + PAN ESTÉREO pela direção relativa à câmera (mesma conta do damage indicator)
        // + delay de propagação (dist/343, estilo CoD) — só em bots; player segue central.
        const _sd = Math.hypot(b.pos.x - this.player.pos.x, b.pos.z - this.player.pos.z);
        const _rel = Math.atan2(b.pos.x - this.player.pos.x, b.pos.z - this.player.pos.z) - this.player.yaw;
        const _pan = Math.max(-0.85, Math.min(0.85, Math.sin(_rel) * 0.8));
        // ORÇAMENTO DE FX (60fps em GPU de notebook): com rajadas reais, 8 bots podem disparar
        // ~50 tiros/s — cada um custa tracer + voz do synth. Perto (<45m) sai tudo; longe (ou
        // em quality 'low') sai 1 a cada 2. O DANO e o raycast nunca são afetados, só o enfeite.
        const fxTick = (b._fxTick = (b._fxTick || 0) + 1);
        // SEMPRE FX cheio quando o bot atira NO JOGADOR (dono: "não vejo de onde vem o tiro,
        // parece cheater"): tracer + som direcional em todo tiro contra o player, mesmo de longe
        // ou em quality low. Só o throttle bot-vs-bot distante segue valendo (orçamento de GPU).
        const fxFull = e.isPlayer || resultado?.ent?.isPlayer || resultado?.atingiuJogadorLocal
          || (_sd < 45 && this.settings.quality !== 'low') || (fxTick % 2) === 0;
        if (fxFull) {
          this._rastroTiroBot(from, dir, end, resultado, b);
          this.sfx.shotWeapon(b.weapon, _sd, 0.45, _pan, Math.min(0.25, _sd / 343));   // bots MUITO mais baixos que a arma do jogador (carabina de bot estourava o mix)
        }
        this._flash(this._bocaTiroBot(b, from, dir, 0.85), dir);   // GPU-batched: 1 draw call
        if (b.mesh.isGLB) b.mesh.ctrl.shoot();
      }
    } else if (objectiveDestination
        && Math.hypot(objectiveDestination.x - b.pos.x, objectiveDestination.z - b.pos.z) <= objectiveDestination.slotRadius) {
      moving = 0;
      // MARCHA DA FORMAÇÃO: com o VIP andando, "dentro do slot" é ACOMPANHAR — passo
      // proporcional ao vão elimina a alternação parado/andando (~2.000/min medida).
      if (escortCenterMoving) {
        const gfx = objectiveDestination.x - b.pos.x, gfz = objectiveDestination.z - b.pos.z;
        const gfn = Math.hypot(gfx, gfz) || 1;
        const passoSlot = Math.min(BOT_SPEED * dt, Math.max(gfn * dt * 6, 1e-4));
        if (passoSlot > 1e-3) {
          b.pos.x += (gfx / gfn) * passoSlot;
          b.pos.z += (gfz / gfn) * passoSlot;
          this._collide(b.pos, 0.38);
          moving = 1;
        }
      }
    } else if (this.ctf) {
      // --- CTF: procurar e segurar um ponto capturável (o combate acima ainda tem prioridade)
      this._botCtf(b, dt);
      moving = b._ctfMoving || 0;
    } else {
      // --- roam toward enemy half
      // INTERVALO MÍNIMO DE RERROTA (0,25 s). O `!b.path ||` curto-circuitava o `repathAt`:
      // qualquer branch que zerasse a rota fazia o A* rodar TODO FRAME, e o `from` =
      // nearestWaypoint pulava entre dois nós vizinhos a cada quadro — alvo de rotação
      // oscilando, que é o "girando em torno de si mesmo". Agora o intervalo é de verdade
      // (a caminhada de escape cobre a espera, então o bot não congela).
      if ((!b.path || this.time > b.repathAt) && this.time >= (b._repathMin || 0)) {
        b._repathMin = this.time + 0.25;
        b.repathAt = this.time + (objectiveDestination?.repath || 2.5);
        const W = this.world;
        // G2-R6A: o `from` = nearestWaypoint podia estar ATRÁS de uma parede (nó (-8.4,34)
        // do piscinão fica do outro lado do muro das ilhotas) — o bot nunca alcançava
        // path[0] e ficava serrilhando a quina do muro ("andando pro lado e pro outro",
        // latFlips 68-94/min medido). Agora escolhe o nó mais próximo FISICAMENTE
        // ALCANÇÁVEL: simula a caminhada reta com _collide (a mesma física do bot).
        let from = W.nearestWaypoint(b.pos.x, b.pos.z, b.pos.y);
        let pocket = false;
        if (!this._walkReach(b, W.waypoints.nodes[from])) {
          let found = -1;
          const cands = W.waypoints.nodes
            .map((n, i) => ({ i, d: (n.x - b.pos.x) ** 2 + (n.z - b.pos.z) ** 2 }))
            .sort((a, c) => a.d - c.d);
          for (let k = 0; k < Math.min(6, cands.length); k++) if (this._walkReach(b, W.waypoints.nodes[cands[k].i])) { found = cands[k].i; break; }
          if (found < 0 && objectiveDestination) {
            /* ESCOLTA EM BOLSO: os 6 mais próximos podem ficar todos do outro lado do
               balcão — segunda passada só com nós do MESMO componente do objetivo
               (até 30 sondas, ~1×/s, só na escolta; detalhes: OPERACAO-FLAVIO-20261104.md). */
            const comp = this._wpComp();
            const compAlvo = comp && comp.length
              ? comp[W.nearestWaypoint(objectiveDestination.x, objectiveDestination.z, b.pos.y)] : -1;
            if (compAlvo >= 0) {
              for (let k = 0; k < Math.min(30, cands.length); k++) {
                if (comp[cands[k].i] !== compAlvo) continue;
                if (this._walkReach(b, W.waypoints.nodes[cands[k].i])) { found = cands[k].i; break; }
              }
            }
          }
          if (found >= 0) from = found;
          else {
            // BOLSO sem nó alcançável: caminhada de escape ~1s numa direção livre (sai da
            // quina seguindo a parede) e tenta de novo no próximo repick de rota.
            // CAUSA-RAIZ #5 ("rodando em volta de si mesmo"): a direção de escape era um
            // Math.random()*2π. Metade das vezes ela caía ATRÁS do bot, e como o giro é
            // dt*6 (~1 s pra 180°) ele passava a fuga inteira PIVOTANDO PARADO — que é
            // exatamente a pirueta que o dono descreve. Agora sondamos 8 direções com a
            // física real (_collide) e escolhemos a que anda mais, com desempate a favor da
            // direção MAIS PARECIDA COM A ATUAL: ele sai andando, quase sem girar.
            b._escapeUntil = this.time + 1.0;
            b._escapeYaw = BOT_MOVE2 ? this._freeYaw(b, 3.0, ...escortDir) : sorteiaRegra(this) * Math.PI * 2;
            b.path = null; b.repathAt = this.time + 1.0;
            pocket = true;
          }
        }
        // INVESTIGAR (ver SENTIDOS DO BOT): ouviu o jogador há <4 s e está sem alvo → o destino
        // vira o nó ALCANÇÁVEL (mesmo componente do grafo) mais perto do som, por até 6 s.
        if (!pocket && objectiveDestination) {
          b.roamIdx = W.nearestWaypoint(objectiveDestination.x, objectiveDestination.z, b.pos.y);
          b.roamUntil = this.time + objectiveDestination.repath;
        }
        if (!objectiveDestination && BOT_SENTIDOS && !pocket && b._heardAt && b._heardUsed !== b._heardAt && this.time - b._heardAt < 4) {
          b._heardUsed = b._heardAt;
          const nodes = W.waypoints.nodes, comp = this._wpComp();
          const myComp = comp && comp.length ? comp[from] : -1;
          let hi = -1, hd = 1e9;
          for (let i = 0; i < nodes.length; i++) {
            if (myComp >= 0 && comp[i] !== myComp) continue;
            if (b._unreach && b._unreach.has(i)) continue;
            const d = Math.hypot(nodes[i].x - b._heardPos.x, nodes[i].z - b._heardPos.z);
            if (d < hd) { hd = d; hi = i; }
          }
          if (hi >= 0 && hi !== from) { b.roamIdx = hi; b.roamUntil = this.time + 6; }
        }
        if (!objectiveDestination && !pocket && (this.time > (b.roamUntil || 0) || b.roamIdx === undefined)) {
          // Enemy direction derived from the spawn LAYOUT (not hardcoded — the spawn
          // swap P<->B would otherwise silently flip the roam side and keep bots home).
          const sP = this.world.spawns.E[0], sB = this.world.spawns.B[0];
          const enemyDir = sB && sP ? Math.sign(sB.z - sP.z) || 1 : 1;
          const sign = b.team === 'E' ? enemyDir : -enemyDir;
          // Lane DETERMINÍSTICA por ordinal no time: o ônibus central + a cobertura à
          // esquerda funilavam TODOS pra esquerda (medido: L61/C35/R3) mesmo com alvo à
          // direita. Agora cada bot recebe uma coluna x fixa e espalhada por toda a largura,
          // e o alvo é o nó da metade inimiga mais perto de (laneX, z-profundo) — força a
          // ocupar esquerda/centro/direita e evita o "andam em bando".
          // z-alvo: fundo da metade inimiga, alternando profundidade por bot E POR DESTINO
          // (anti-milling G2-R6A: chegando ao fundo, o mesmo nó era re-alvejado pra sempre
          // com o jitter ±4 flipando entre 2 vizinhos — "andando pro lado e pro outro").
          b._roamN = (b._roamN || 0) + 1;
          const zi = (b.roamSeed + b._roamN) % 3;
          const midZ = (W.bounds.minZ + W.bounds.maxZ) * 0.5;
          const edgeZ = sign > 0 ? W.bounds.maxZ : W.bounds.minZ;
          const deepZ = this.__mutBotDepth
            ? sign * (22 + zi * 16)
            : midZ + (edgeZ - midZ) * [0.42, 0.65, 0.86][zi];
          if (b._unreach && b._unreach.size > 12) b._unreach.clear();   // não esgota o mapa
          let best = -1, bd = 1e9, bestAny = -1, bdAny = 1e9;
          let bestFar = -1, bdFar = 1e9, bestFree = -1, bdFree = 1e9;   // fora da ilha do bot (fallback)
          const nodes = W.waypoints.nodes;
          /* (1) SÓ NÓ ALCANÇÁVEL: o componente conexo do grafo (ver _wpComp) é o filtro que
                 faltava. Sem ele, 45% dos destinos do lado que ataca a Loja H caíam nas ilhas
                 do grafo (faixa externa do prédio / mezanino) e a rerrota inteira era perdida.
             (2) ALVO JÁ RESERVADO POR UM COLEGA custa caro: sem isso o custo (coluna+
                 profundidade+virada) é quase o mesmo pra todo mundo do time e eles escolhem
                 O MESMO nó — daí a fila indiana e a pilha no funil da porta. Não é proibição
                 (mapa apertado ainda deixa dois no mesmo canto), é um pedágio. */
          const comp = BOT_CROWD ? this._wpComp() : null;
          const myComp = comp && comp.length ? comp[from] : -1;
          let taken = null;
          if (BOT_CROWD) {
            for (const o of this.bots) {
              if (o === b || !o.alive || o.team !== b.team) continue;
              const t = o.roamIdx !== undefined && nodes[o.roamIdx];
              if (t) (taken || (taken = [])).push(t);
            }
          }
          for (let i = 0; i < nodes.length; i++) {
            const n = nodes[i];
            if (n.z * sign <= 4 * sign) continue;            // só metade inimiga
            const offIsland = comp && myComp >= 0 && comp[i] !== myComp;   // ilha do grafo: o bot NUNCA chegaria lá
            if (b._unreach && b._unreach.has(i)) continue;   // inalcançável conhecido (grafo desconexo)
            /* CUSTO DE VIRADA no escolha do destino (mesma ideia do _freeYaw). Antes o
               destino era escolhido só por coluna/profundidade, então metade das vezes ele
               caía ATRÁS do bot: ele chegava num objetivo e dava meia-volta pra ir ao
               próximo. Cada meia-volta dessas é ~0,9 s de corpo girando — e girar andando é
               justamente o que a medição lê como "andando de lado" (47-62% dos flips
               acontecem em frames de giro >0,25 rad). Somando ~2,6 m de "custo" por radiano
               de virada, o bot encadeia objetivos NA DIREÇÃO EM QUE JÁ VAI, como gente
               varrendo um mapa — e só vira de verdade quando vale a pena. */
            let d = Math.abs(n.x - b.laneX) * 2.2 + Math.abs(n.z - deepZ) + sorteiaRegra(this) * 4;
            if (BOT_MOVE2) {
              const ang = Math.atan2(n.x - b.pos.x, n.z - b.pos.z) - b.yaw;
              d += Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) * 2.6;
            }
            /* pedágio de destino JÁ RESERVADO por um colega vivo (raio 5 m, custo 12 — o
               equivalente a ~5 m de coluna). Foi MEDIDO: com pedágio 30/raio 8 m ele domina
               os outros termos, o bot aceita dar meia-volta pra achar nó livre e ANDA PRA
               TRÁS (o "não estão jogando" volta por outra porta). Com 12/5 m o time se abre
               sem deixar de atacar: aglomerado na porta 33,1% -> 27,0% das ocorrências. */
            if (taken) for (const t of taken) {
              const tx = n.x - t.x, tz = n.z - t.z;
              if (tx * tx + tz * tz < 25) { d += 12; break; }
            }
            /* O filtro de ilha entra como SEGUNDA LISTA, não como `continue` seco: um bot que
               ficou preso numa ilha (comp sem nenhum nó na metade inimiga) não pode ficar sem
               destino nenhum — aí ele mira o próprio nó e trava de vez, que é pior que o bug
               original. Fora da ilha ele escolhe entre os alcançáveis; sem alcançável, cai na
               lista livre (comportamento antigo) e a rota + a fuga de bolso resolvem. */
            if (!offIsland) { if (d < bdAny) { bdAny = d; bestAny = i; } }
            else if (d < bdFree) { bdFree = d; bestFree = i; }
            // não re-alveja nó colado ao bot (≤7m): senão ele "chega" na hora e o jitter
            // flipa o alvo entre vizinhos — o milling A→B→A medido no piscinão.
            if (Math.hypot(n.x - b.pos.x, n.z - b.pos.z) < 7) continue;
            if (!offIsland) { if (d < bd) { bd = d; best = i; } }
            else if (d < bdFar) { bdFar = d; bestFar = i; }
          }
          b.roamIdx = best >= 0 ? best : bestAny >= 0 ? bestAny
            : bestFar >= 0 ? bestFar : bestFree >= 0 ? bestFree : from;
          b.roamUntil = this.time + 12;
        }
        if (!pocket) {
          b.path = this._findPathLocal(W, from, b.roamIdx, b._banNodes); b.pathIdx = 1;
          // Bans 286/334/236 isolavam [287,262,312]; [287] fazia o bot orbitar.
          // Reabra só uma saída agora caminhável, mantendo os demais bans.
          if (!this.__mutBotExit && b.path.length <= 1 && from !== b.roamIdx && b._banNodes?.size) {
            const exits = (W.waypoints.adj[from] || []).filter((i) => b._banNodes.has(i))
              .sort((a, c) => Math.hypot(W.waypoints.nodes[a].x - W.waypoints.nodes[b.roamIdx].x,
                W.waypoints.nodes[a].z - W.waypoints.nodes[b.roamIdx].z)
                - Math.hypot(W.waypoints.nodes[c].x - W.waypoints.nodes[b.roamIdx].x,
                  W.waypoints.nodes[c].z - W.waypoints.nodes[b.roamIdx].z));
            for (const i of exits) {
              if (!this._walkReach(b, W.waypoints.nodes[i], 0.8)) continue;
              b._banNodes.delete(i);
              const recovered = this._findPathLocal(W, from, b.roamIdx, b._banNodes);
              if (recovered.length > 1) { b.path = recovered; break; }
              b._banNodes.add(i);
            }
          }
          if (BOT_MOVE2) b.path = this._pullString(b, b.path);
          // Alvo INALCANÇÁVEL (findPath devolve [from] — ilhas do grafo desconexo, ex.: as
          // ilhotas do piscinão): antes o bot "seguia" o próprio nó mais próximo e ficava
          // orbitando/oscilando no lugar. Marca e re-alveja outro nó no próximo repick.
          if (b.path.length <= 1 && from !== b.roamIdx) {
            (b._unreach || (b._unreach = new Set())).add(b.roamIdx);
            b.roamUntil = 0;
            b.repathAt = 0;
          }
        }
      }
      if (this.time < (b._escapeUntil || 0)) {
        // Caminhada de escape de BOLSO (nenhum waypoint alcançável — ver repath acima):
        // anda ~1s na direção livre sorteada, deslizando pela parede (_collide) até uma
        // posição com rota. Sem isso o bot serrilhava a quina do muro pra sempre.
        let edy = b._escapeYaw - b.yaw;
        while (edy > Math.PI) edy -= Math.PI * 2; while (edy < -Math.PI) edy += Math.PI * 2;
        b.yaw += Math.max(-YAW_CAP * dt, Math.min(YAW_CAP * dt, edy * Math.min(1, dt * 6)));   // mesmo teto de giro do roam
        b.pos.x += Math.sin(b.yaw) * BOT_SPEED * 0.8 * dt;
        b.pos.z += Math.cos(b.yaw) * BOT_SPEED * 0.8 * dt;
        this._collide(b.pos, 0.38);
        moving = 1;
      } else if (b.path) {
      // Avança o índice ao CHEGAR no nó atual (raio 1.5 — 0.7 era pequeno demais: com o
      // repath de 2.5s que reseta pathIdx=1, a ~1.65 m/s o bot não alcançava path[1] (~4.4m)
      // dentro da janela, então pathIdx NUNCA passava de 1 e ele serrilhava o 1º nó perto do
      // spawn). O while permite pular vários nós já ultrapassados. E MIRA ~2 nós à frente
      // (look-ahead) pra cortar a serrilha do grid e cruzar RETO — dobra a velocidade líquida
      // rumo ao inimigo (medido: net 1.65 -> ~3.3 m/s), fazendo os dois times chegarem ao meio.
      const _wp = this.world.waypoints.nodes;
      let _guard = 0;
      while (b.pathIdx < b.path.length - 1 && _guard++ < 8) {
        const c = _wp[b.path[b.pathIdx]];
        if (c && Math.hypot(c.x - b.pos.x, c.z - b.pos.z) < 1.5) b.pathIdx++; else break;
      }
      if (b.pathIdx >= b.path.length - 1) {
        const last = _wp[b.path[b.path.length - 1]];
        /* CAUSA-RAIZ do "rodando em volta de si mesmo" (e de parte dos flips laterais):
           ao CHEGAR no último nó, o código zerava `roamUntil` mas o repath só acontecia
           quando `time > repathAt` — até 2,5 s depois. Nesse intervalo o bot continuava
           mirando um nó a menos de 1 m: o atan2 de um vetor quase nulo gira 180° com um
           passo de 20 cm, então ele PIVOTAVA em torno do próprio destino. Agora chegar
           libera o repath NO MESMO FRAME (repathAt=0): destino novo, rumo estável. */
        if (last && Math.hypot(last.x - b.pos.x, last.z - b.pos.z) < 1.2) { b.roamUntil = 0; b.repathAt = 0; }
      }
      // MIRA no nó atual do path (não +2): com o A* reto, seguir o path fielmente contorna os
      // obstáculos. O look-ahead +2 cortava a quina PRA DENTRO do obstáculo -> o bot batia e
      // oscilava fwd/back sem desviar. Agora ele acompanha a curva do path ao redor da geometria.
      let node = b.path ? _wp[b.path[Math.min(b.pathIdx, b.path.length - 1)]] : null;
      // O waypoint conduz ao trecho final; a formação termina no ponto físico do slot.
      if (objectiveDestination && b.pathIdx >= b.path.length - 1
          && Math.hypot(objectiveDestination.x - b.pos.x, objectiveDestination.z - b.pos.z) <= objectiveDestination.leash
          && this._walkReach(b, objectiveDestination)) node = objectiveDestination;
      const trechoSlot = !!objectiveDestination && node === objectiveDestination;
      if (node && !this._walkReach(b, node)) {
        // Hop fisicamente intransitável (aresta que passou no segClear do mapa mas não
        // cabe o bot r=0.38 — ex.: quina do muro das ilhotas): bane o nó e rerroteia.
        (b._banNodes || (b._banNodes = new Set())).add(b.path[Math.min(b.pathIdx, b.path.length - 1)]);
        if (b._banNodes.size > 24) b._banNodes.clear();
        /* CAUSA-RAIZ do "travando" (medido: 92% das amostras de bot parado tinham b.path
           NULO e velocidade < 0,1 m/s). Este branch zerava a rota e NÃO MOVIA o bot no
           frame — e como banir um nó costuma fazer o A* devolver outro nó igualmente
           intransitável, o ciclo banir→rerrotar→banir se repetia por dezenas de frames com
           o boneco PLANTADO no chão. Agora banir também dispara uma caminhada de escape
           curta na direção livre: enquanto a rota é reconstruída ele continua ANDANDO,
           que é o que o dono precisa ver. */
        b.path = null;
        b._escapeUntil = Math.max(b._escapeUntil || 0, this.time + 0.35);
        b._escapeYaw = this._freeYaw(b, 2.5, ...escortDir);
        b.repathAt = this.time + 0.3;
      } else if (node) {
        const dx = node.x - b.pos.x, dz = node.z - b.pos.z;
        {
          /* RUMO SUAVIZADO (b._hdg). Medido em botdiag: 62% dos "flips laterais" acontecem
             num frame em que o bot girou mais de 0,25 rad em 150 ms (mediana 0,35 rad =
             133°/s). Ou seja, o "andando de lado" que sobrou NÃO é passo lateral — é o
             corpo pivotando enquanto anda, e o deslocamento sai atravessado em relação ao
             corpo. Duas travas, as duas atacando a causa e não o sintoma:
             1. o rumo desejado é um FILTRO do rumo do nó (constante ~0,45 s), então trocar
                de nó/rota não teleporta o alvo de rotação — ele migra;
             2. abaixo de 1,2 m do nó o atan2 fica numericamente instável (vetor quase nulo
                gira 180° com meio passo): nessa faixa o rumo CONGELA e o bot atravessa o
                nó andando reto, em vez de piruetar em cima dele. */
          const dn = Math.hypot(dx, dz);
          const want = Math.atan2(dx, dz);
          if (b._hdg === undefined) b._hdg = want;
          if (dn > 1.2) {
            let hd = want - b._hdg;
            while (hd > Math.PI) hd -= Math.PI * 2; while (hd < -Math.PI) hd += Math.PI * 2;
            b._hdg += hd * Math.min(1, dt * 2.2);
          }
          let dy = b._hdg - b.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
          // Giro com TETO DE VELOCIDADE (3,4 rad/s ≈ 195°/s). Antes era dt*12, que a 60 fps
          // deixa o bot virar 720°/s: qualquer troca de nó do A* virava um pião. Com teto, um
          // 180° custa ~0,9 s e lê como uma curva de pessoa.
          const turn = dy * Math.min(1, dt * (BOT_MOVE2 ? 6 : 12));
          b.yaw += BOT_MOVE2 ? Math.max(-YAW_CAP * dt, Math.min(YAW_CAP * dt, turn)) : turn;
          const bSlow = this.world.slowAt && this.world.slowAt(b.pos.x, b.pos.z) ? 0.5 : 1;  // bots também vadear
          const px = b.pos.x, pz = b.pos.z;
          if (trechoSlot) {
            // TRECHO FINAL DA ESCOLTA: perseguição amortecida DIRETA ao ponto (a mesma
            // do reagrupamento) — passo cheio atravessava o slot e voltava (régua de órbita).
            const nn = dn || 1;
            const passoSlot = Math.min(BOT_SPEED * bSlow * dt, Math.max(dn * dt * 6, 1e-4));
            b.pos.x += (dx / nn) * passoSlot;
            b.pos.z += (dz / nn) * passoSlot;
          } else {
            b.pos.x += Math.sin(b.yaw) * BOT_SPEED * bSlow * dt;
            b.pos.z += Math.cos(b.yaw) * BOT_SPEED * bSlow * dt;
          }
          this._collide(b.pos, 0.38);
          moving = 1;
          // stuck detection: barely moved (blocked by geometry) -> sidestep + pick a new
          // target so bots don't grind against a box or all funnel to the same spot.
          const moved = Math.hypot(b.pos.x - px, b.pos.z - pz);
          /* ANTI-PIRUETA: acumula o giro feito ENQUANTO quase parado. Girar andando é curva;
             girar sem sair do lugar é o bug "rodando em volta de si mesmo". Passou de 4,5 rad
             (~260°) sem deslocar, a rota é dada como envenenada: bane o nó, força uma
             caminhada de escape na direção livre mais próxima e zera o acumulador. */
          if (BOT_MOVE2 && !trechoSlot && moved < BOT_SPEED * bSlow * dt * 0.5) {
            b._spinAcc = (b._spinAcc || 0) + Math.abs(turn);
            if (b._spinAcc > 4.5) {
              b._spinAcc = 0;
              (b._banNodes || (b._banNodes = new Set())).add(b.path[Math.min(b.pathIdx, b.path.length - 1)]);
              if (b._banNodes.size > 24) b._banNodes.clear();
              b._escapeUntil = this.time + 0.9; b._escapeYaw = this._freeYaw(b, 3.5);
              b.path = null; b.repathAt = this.time + 0.9;
            }
          } else b._spinAcc = Math.max(0, (b._spinAcc || 0) - Math.abs(turn) * 2);
          if (!trechoSlot && moved < BOT_SPEED * bSlow * dt * 0.35) {
            b._stuckT = (b._stuckT || 0) + dt;
            if (b._stuckT > (BOT_MOVE2 ? 0.35 : 0.5)) {   // reage mais cedo: 0,5 s raspando a quina já é visível
              // NÃO re-escolhe o alvo (isso causava milling perto do spawn). Mantém o objetivo
              // longe e só REROTA + passo lateral p/ destravar. G2-R6A: o passo era ±0.5 em
              // X-MUNDO ALEATÓRIO a cada 0.5s — jitter esquerda-direita contínuo (latFlips
              // 68-85/min no piscinão). Agora: lateral relativo ao bot, lado FIXO no episódio
              // (só flipa após 3 destravos sem sair) — contorna o obstáculo em vez de serrilhar.
              // CAUSA-RAIZ #4: o destravamento era um TELEPORTE de 0,5 m pro lado, aplicado a
              // cada 0,5 s. Além de contar como flip lateral na medição, na tela é um salto —
              // o personagem escorrega 50 cm sem passo. Agora vira uma JANELA de deslize
              // (0,55 s) somada ao movimento normal: ele contorna o obstáculo andando.
              // O repath também ganhou intervalo mínimo (0,4 s): zerar repathAt todo frame
              // reconstruía o A* e o `from` pulava entre nós vizinhos -> o alvo de rotação
              // oscilava e o bot girava em torno de si (o 3º sintoma do dono).
              b.repathAt = BOT_MOVE2 ? this.time + 0.25 : 0; b.path = null; b._stuckT = 0;
              if (!b._stuckSide) { b._stuckSide = sorteiaRegra(this) < 0.5 ? -1 : 1; b._stuckFlips = 0; }
              if ((b._stuckFlips = (b._stuckFlips || 0) + 1) > 3) { b._stuckSide = -b._stuckSide; b._stuckFlips = 0; }
              if (BOT_MOVE2) { b._sideUntil = this.time + 0.5; b._sideDir = b._stuckSide; }
              else { b.pos.x += Math.cos(b.yaw) * b._stuckSide * 0.5; b.pos.z += -Math.sin(b.yaw) * b._stuckSide * 0.5; this._collide(b.pos, 0.38); }
            }
          } else { b._stuckT = 0; b._stuckSide = 0; }
          // deslize lateral do destravamento (contínuo, não teleporte)
          if (this.time < (b._sideUntil || 0)) {
            b.pos.x += Math.cos(b.yaw) * (b._sideDir || 1) * BOT_SPEED * 0.95 * dt;
            b.pos.z += -Math.sin(b.yaw) * (b._sideDir || 1) * BOT_SPEED * 0.95 * dt;
            this._collide(b.pos, 0.38);
          }
        }
      }
      }
    }
    this._botSeparation(b, dt);   // empurra pra longe de colegas próximos -> não andam em fila colados
    this._updateTeamMark(b);      // halo/chevron acompanham o corpo (custa 2 objetos por bot)
    /* BOT FICA NA CAMADA DE CIMA — DE PROPÓSITO, E O PREÇO ESTÁ MEDIDO.
       O `yRef` daqui foi RETIRADO quando a Havan ganhou chão embaixo do mezanino INTEIRO
       (map_havan.js). Com ele o bot passa a poder andar no piso da loja sob a laje — só
       que o A* é um grafo de (x, z) SEM CAMADA: o nó embaixo da laje e o nó em cima dela
       são o MESMO ponto, então o bot desce sem plano nenhum e fica moendo lá embaixo.
       Medido (`node tools/eval/botsim.mjs 60 loja_h`, determinístico):

         bot COM camada:  latFlips 13,88 · fwdFlips 6,58 · stuck  8,98 % · eff 0,241
         bot SEM camada:  latFlips 11,10 · fwdFlips 7,23 · stuck  1,73 % · eff 0,226

       5× mais bot travado é regressão que o dono VÊ; o jogador não perde nada, porque
       quem usa o vão é ele. Grafo com camada continua sendo a segunda metade desta
       frente (BUG-22) — e é exatamente o que falta pra devolver o `yRef` aqui.
       Exceções opt-in: layeredNavigation (Lajes) e botLayeredNavigation (Amazônia)
       exigem grafo com camadas e consultas de piso/nó com yRef. A Amazônia também
       ajusta o rumo CTF antes de avançar em passarelas estreitas. Demais mapas
       mantêm a política acima e a consulta de piso sem referência de altura. */
    b.pos.y = this.world.layeredNavigation || this.world.botLayeredNavigation
      ? this.world.groundHeightAt(b.pos.x, b.pos.z, b.pos.y)
      : this.world.groundHeightAt(b.pos.x, b.pos.z);
    g.position.copy(b.pos);
    g.rotation.set(0, b.yaw, 0);
    if (b.mesh.isGLB) {
      // "olhar pra baixo": os clipes de rifle-hold assam ~13° de inclinação da cabeça
      // pra baixo. Passa o pitch vertical olho→olho do alvo (clamp ±15°) pro controller
      // fechar o loop no osso da cabeça; sem alvo, 0 = olhar na horizontal pra onde anda.
      {
        const e = b.target;
        let aim = 0;
        if (e) {
          const teyeY = this._olhoAlvo(e).y;
          const hd = Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z) || 1;
          aim = Math.max(-BOT_AIM_PITCH, Math.min(BOT_AIM_PITCH, Math.atan2(teyeY - this._botEye(b).y, hd)));
        }
        b.mesh.ctrl.aimPitch = aim;
      }
      // (removido) "hop" cosmético ao vagar: tocava o CLIP de pulo sem pulo físico real
      // (b.pos.y não muda), então o bot deslizava no chão com as pernas encolhidas — parte do
      // bug "andam deslizando sem mexer as pernas". Sem valor suficiente pra manter o artefato.
      // true ground speed (accounts for collisions / wading / being stuck) drives the
      // leg-cycle rate so the feet plant instead of sliding. The FORWARD-signed component
      // tells the controller when the bot is retreating, so it plays the walk clip in
      // reverse (backpedal) instead of moonwalking forward while moving backward.
      if (b._lp) {
        const dtSafe = Math.max(dt, 1e-3);
        const mx = b.pos.x - b._lp.x, mz = b.pos.z - b._lp.z;
        const spd = Math.hypot(mx, mz) / dtSafe;
        const fwd = (mx * Math.sin(b.yaw) + mz * Math.cos(b.yaw)) / dtSafe;
        b._lp = { x: b.pos.x, z: b.pos.z };
        // Pernas dirigidas pela VELOCIDADE REAL (spd), NÃO pela flag `moving`. Bug do deslize:
        // vários branches (CTF, empurrão de colisão, nudge de destravamento, avanço por lane)
        // moviam o bot sem setar `moving`, então `spd<0.35?0:moving` dava 0 e o char ficava em
        // idle/shoot (pernas estáticas) deslizando. Atrelar ao spd faz as pernas ciclarem SEMPRE
        // que o corpo transladar (>0.35 m/s), inclusive atirando em movimento (walkfire).
        // HISTERESE DA BANDA: cruzar 0,35 m/s por quadro piscava o ciclo de pernas em
        // 60 Hz — liga acima de 0,45, desliga abaixo de 0,30.
        if (spd > 0.45) b._mvHigh = true; else if (spd < 0.3) b._mvHigh = false;
        const mv = b._mvHigh ? 1 : 0;
        /* LOD de animação: bot longe não precisa de 60 Hz de mixer, IK e malha fechada de
           cabeça. Perto de 25 m cai para ~20 Hz; fora de 45 m, ~10 Hz. Ver docs/ANIM-3P.md. */
        const distCam = Math.hypot(b.pos.x - this.camera.position.x, b.pos.z - this.camera.position.z);
        const passo = distCam > 45 ? 0.1 : (distCam > 25 ? 0.05 : 0);
        b.mesh.ctrl.lod = distCam > 45 ? 2 : (distCam > 25 ? 1 : 0);
        // Lateral > 0 = direita do corpo (−X local), o sinal do jogador local e do remoto do MP.
        const lat = (mz * Math.sin(b.yaw) - mx * Math.cos(b.yaw)) / dtSafe;
        if (passo === 0) b.mesh.ctrl.update(dt, mv, !!b.target, spd, fwd < -0.25, lat);
        else {
          b._animAcc = (b._animAcc || 0) + dt;
          if (b._animAcc >= passo) { b.mesh.ctrl.update(b._animAcc, mv, !!b.target, spd, fwd < -0.25, lat); b._animAcc = 0; }
        }
      } else {
        b._lp = { x: b.pos.x, z: b.pos.z };
        b.mesh.ctrl.update(dt, moving, !!b.target, 0, false);
      }
    } else {
      b.phase += dt * (moving ? 9 : 0);
      poseCharacter(b.mesh.parts, b.phase, moving, this.time);
    }
  }

  // A rede decide a 10 Hz; movimento, colisão e dano continuam usando as regras do jogo.
  _updateBotNN(b, dt) {
    const g = b.mesh.group;
    if (this.time < b.protUntil) g.visible = Math.floor(this.time * 12) % 2 === 0;
    else if (!g.visible) g.visible = true;
    if (b._lastHp !== undefined && b.hp < b._lastHp) b._hurtAt = this.time;
    b._lastHp = b.hp;

    // decisão da rede a ~10 Hz (segura entre ticks)
    b._nnMem = b._nnMem || { target: null, lastSeenAt: -99 };
    b._nnThink = (b._nnThink || 0) - dt;
    if (b._nnThink <= 0 || !b._nn) {
      b._nnThink = 0.1;
      const vx = b._nnLp ? (b.pos.x - b._nnLp.x) / 0.1 : 0, vz = b._nnLp ? (b.pos.z - b._nnLp.z) / 0.1 : 0;
      const self = { pos: b.pos, vel: { x: vx, z: vz }, yaw: b.yaw, pitch: 0, hp: b.hp, weapon: b.weapon, mag: b.mag, team: b.team, isPlayer: false };
      const raw = sense(this, self, this._botEye(b), b._nnMem, this.time);
      const out = this._botBrain.decideFromState(buildState(raw));
      if (out) { b._nn = out; b._nnLp = { x: b.pos.x, z: b.pos.z }; }
      b.target = b._nnMem.target || null;   // p/ o mesh (crouch/aimPitch) e o gate de tiro
    }
    const nn = b._nn || { moveFwd: 0, moveStrafe: 0, dyaw: 0, dpitch: 0, fire: 0, crouch: 0, reload: 0 };
    this._posturaBot(b, !!b.target && nn.crouch > 0.5);
    const mix = Math.min(1, this.botBrainMix);

    // MIRA: aplica o dyaw da rede, limitado pelo teto de giro humano (YAW_CAP)
    const cap = YAW_CAP * dt;
    b.yaw += Math.max(-cap, Math.min(cap, nn.dyaw * mix * 60 * dt));

    // MOVIMENTO: converte fwd/strafe (local) pra velocidade de mundo e passa pelo colisor
    const sin = Math.sin(b.yaw), cos = Math.cos(b.yaw);
    const fwd = Math.max(-1, Math.min(1, nn.moveFwd)), strafe = Math.max(-1, Math.min(1, nn.moveStrafe));
    const wx = fwd * sin + strafe * cos, wz = fwd * cos - strafe * sin;
    const spd = BOT_SPEED * mix;
    b.pos.x += wx * spd * dt; b.pos.z += wz * spd * dt;
    this._collide(b.pos, 0.38);
    this._botSeparation(b, dt);   // reusa a despenetração (evita empilhar bots)
    b.pos.y = this.world.layeredNavigation || this.world.botLayeredNavigation
      ? this.world.groundHeightAt(b.pos.x, b.pos.z, b.pos.y)
      : this.world.groundHeightAt(b.pos.x, b.pos.z);
    const moving = Math.hypot(wx, wz) > 0.15 ? 1 : 0;

    // TIRO: a rede decide QUANDO; a resolução reusa as primitivas honestas do jogo
    if (b.mag === undefined) b.mag = (WEAPONS[b.weapon] || WEAPONS.ak).mag || 30;
    const e = b.target;
    // limiar 0.35: a "intenção de fogo" fica ~0.35-0.55 no engajamento (rótulo de rajada);
    // o gate de cadência (nextShotAt) é quem controla o RITMO real dos tiros.
    if (e && e.alive && nn.fire > 0.35 && this.time > (b.nextShotAt || 0) && this.time > (b.reloadUntil || 0)) {
      this._botShootNN(b, e);
    }

    // mesh + rotação + marca de time (espelha a cauda do _updateBot)
    g.position.copy(b.pos);
    g.rotation.set(0, b.yaw, 0);
    if (b.mesh.isGLB) {
      let aim = 0;
      if (e) {
        const teyeY = this._olhoAlvo(e).y;
        const hd = Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z) || 1;
        aim = Math.max(-BOT_AIM_PITCH, Math.min(BOT_AIM_PITCH, Math.atan2(teyeY - this._botEye(b).y, hd)));
      }
      b.mesh.ctrl.aimPitch = aim;
      const lp = b._lp || { x: b.pos.x, z: b.pos.z };
      const mx = b.pos.x - lp.x, mz = b.pos.z - lp.z;
      const sp = Math.hypot(mx, mz) / Math.max(dt, 1e-3);
      b._lp = { x: b.pos.x, z: b.pos.z };
      b.mesh.ctrl.update(dt, sp < 0.35 ? 0 : 1, !!e, sp, false);
    } else {
      b.phase = (b.phase || 0) + dt * (moving ? 9 : 0);
      poseCharacter(b.mesh.parts, b.phase, moving, this.time);
    }
    this._updateTeamMark(b);
  }

  // Tiro do bot-NN: honesto (arma real, falloff, teto no jogador, sem acerto atrás de parede).
  _botShootNN(b, e) {
    const Wb = WEAPONS[b.weapon] || WEAPONS.ak;
    b.mag--;
    b.revealedAt = this.time;
    b.nextShotAt = this.time + Math.max(Wb.rate || 0.1, (Wb.auto ? 0.12 : 0.4)) ;
    if ((Wb.mag || 0) > 0 && b.mag <= 0) { b.reloadUntil = this.time + (Wb.reload || 2.4); b.mag = Wb.mag; b.mesh?.ctrl?.reload?.(Wb.reload || 2.4); }
    const from = this._origemTiroBot(b);
    const teye = this._miraTiroBot(e);
    // desvio de mira por skill (a rede diz "atira"; a precisão fina segue o tier do bot)
    const err = 0.02 + 0.03 / Math.max(0.4, b.skill || 1);
    const gs = () => (sorteiaRegra(this) + sorteiaRegra(this) + sorteiaRegra(this) - 1.5) / 1.5;
    const ox = gs() * err, oy = gs() * err;
    const dir = direcaoDesviada(from, teye, ox, oy);
    const resultado = this._dispararBot(b, from, dir, Wb);
    const end = resultado?.point || from.clone().addScaledVector(dir, 120);
    this.world.ambience?.onShot(from, end);
    this._rastroTiroBot(from, dir, end, resultado, b);
    this._flash(this._bocaTiroBot(b, from, dir, 0.85), dir);
    if (b.mesh.isGLB) b.mesh.ctrl.shoot();
  }
};
