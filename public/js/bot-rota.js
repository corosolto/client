/* Por onde o bot anda: rota no grafo, nó alcançável, distância dos colegas e o ponto da Captura. */
import { BOT_SPEED, BOT_BODY_R, YAW_CAP } from './bot-regras.js';

export const comRotaDeBot = (Base, { BOT_MOVE2, BOT_CROWD, sorteiaRegra }) => class extends Base {
  /* CINTILAÇÃO DA ESCOLTA (régua tools/eval/operacao-flavio-escort-flicker-check.mjs):
     a troca de ameaça saltava o slot até 5,0 m num quadro; o ponto da IA segue o bruto
     por ARCO com teto angular e raio amortecido, regravado IN PLACE (detalhes: docs/reports/OPERACAO-FLAVIO-20261104.md). */
  _suavizaDestinoEscolta(b, destino, dt) {
    const tx = destino.x - destino.centerX, tz = destino.z - destino.centerZ;
    const rBruto = Math.hypot(tx, tz);
    if (rBruto < 0.35) { b._escortArco = null; return; }
    let arco = b._escortArco;
    if (!arco || Math.hypot(arco.x, arco.z) < 0.35
      || Math.hypot(destino.centerX - (b._escortCentroX ?? destino.centerX),
        destino.centerZ - (b._escortCentroZ ?? destino.centerZ)) > 4) {
      arco = b._escortArco = { x: tx, z: tz };   // primeira amostra válida (ou centro saltou): começa do bruto
    }
    b._escortCentroX = destino.centerX; b._escortCentroZ = destino.centerZ;
    const angAtual = Math.atan2(arco.z, arco.x), angBruto = Math.atan2(tz, tx);
    let da = angBruto - angAtual;
    while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    const r = Math.hypot(arco.x, arco.z);
    // Teto ~1/r: anel externo orbita na velocidade do guarda, anel pequeno gira mais (piso 1,9 rad/s).
    const omega = Math.min(3.4, Math.max(1.9, 2.6 / Math.max(0.5, r)));
    const passo = Math.max(-omega * dt, Math.min(omega * dt, da));
    const rNovo = r + (rBruto - r) * Math.min(1, dt * 3);
    // CONVERGIDO = BRUTO BIT A BIT: a ida-e-volta polar (atan2→cos/sin) perturba o
    // ponto em ~1e-16 m; réguas de defesa comparam distância EXATA zero no slot.
    if (Math.abs(da) < 1e-9 && Math.abs(rNovo - rBruto) < 1e-9) {
      arco.x = tx; arco.z = tz;
      destino.x = destino.centerX + tx;
      destino.z = destino.centerZ + tz;
      return;
    }
    const ang = angAtual + passo;
    arco.x = Math.cos(ang) * rNovo; arco.z = Math.sin(ang) * rNovo;
    destino.x = destino.centerX + arco.x;
    destino.z = destino.centerZ + arco.z;
  }

  // Separação (boids): empurra o bot pra longe de colegas do mesmo time num raio curto, pra eles
  // NÃO andarem colados em fila indiana sobre o mesmo path. Peso ~inverso à distância.
  _botSeparation(b, dt) {
    // O VIP da escolta tem movimento autoritativo do objetivo; guardas não o empurram.
    const vipEscolta = this.objective?.vip;
    if (b === vipEscolta) { this._collide(b.pos, 0.38); return; }
    let px = 0, pz = 0, crowd = 0;
    /* boids + despenetração fatiada + crowd; detalhes em docs/MULTIPLAYER.md. */
    const R = BOT_MOVE2 ? 1.15 : 1.6, R2 = R * R;
    const BODY2 = BOT_BODY_R * 2;
    let depx = 0, depz = 0;
    for (const o of this.bots) {
      if (o === b || !o.alive || o === vipEscolta) continue;
      const foe = o.team !== b.team;
      const dx = b.pos.x - o.pos.x, dz = b.pos.z - o.pos.z, d2 = dx * dx + dz * dz;
      if (d2 <= 1e-4) continue;
      if (!foe && d2 < 9) crowd++;                       // (c)
      if (!foe && d2 < R2) {                             // (a) — inalterado
        const d = Math.sqrt(d2), u = (R - d) / R, w = BOT_MOVE2 ? u * u : u;
        px += (dx / d) * w; pz += (dz / d) * w;
      }
      if (BOT_CROWD && d2 < BODY2 * BODY2) {             // (b)
        /* Corpo com dono não se empurra: no servidor o slot humano é um bot, e o cliente não
           prediz este empurrão — ele volta como correção (BUG-151). `__mut…`: régua. */
        const humano = !!o._remote && !this.__mutEmpurraHumano;
        /* SEM SALTO: despenetração fatiada em ≤2 passos/quadro somando todos os
           contatos; o vetor inteiro era um teleporte de até 0,62 m (BUG-151 intacto). */
        const d = Math.sqrt(d2);
        const push = Math.min((BODY2 - d) * (humano ? 1 : 0.5), Math.max(0, BOT_SPEED * dt * 2 - Math.hypot(depx, depz)));
        depx += (dx / d) * push; depz += (dz / d) * push;
        if (!humano) {
          o.pos.x -= (dx / d) * push; o.pos.z -= (dz / d) * push;
          this._collide(o.pos, 0.38);
        }
      }
    }
    b.pos.x += depx; b.pos.z += depz;
    b._crowd = crowd;
    if (!px && !pz) { this._collide(b.pos, 0.38); return; }
    const k = BOT_MOVE2 ? 0.45 : 0.7;
    /* CAUSA-RAIZ do "andando de lado" que sobrou (medido: 17 latFlips/min, quase todos em
       ROAM, não em combate): a separação era uma TRANSLAÇÃO EM X/Z DO MUNDO. Quando ela
       aponta pro lado do corpo, o bot escorrega de lado com o corpo virado pra frente — e
       não existe clipe de "andar de lado" no controller, então ele desliza. Pior: como o
       vizinho também empurra de volta, o sinal alterna e vira o zigzag.
       AGORA (só fora de combate, pra não mexer na mira): o empurrão é decomposto no
       referencial do bot. O componente PRA FRENTE/TRÁS continua translação (tem animação);
       o componente LATERAL vira DESVIO DE ROTA — o bot CONTORNA o colega andando, que é o
       que uma pessoa faz. Em combate segue como era (translação curta já calibrada). */
    if (BOT_MOVE2 && !b.target) {
      const f = px * Math.sin(b.yaw) + pz * Math.cos(b.yaw);
      const l = px * Math.cos(b.yaw) - pz * Math.sin(b.yaw);
      b.pos.x += Math.sin(b.yaw) * f * BOT_SPEED * k * dt;
      b.pos.z += Math.cos(b.yaw) * f * BOT_SPEED * k * dt;
      b.yaw += Math.max(-1, Math.min(1, l)) * 1.5 * dt;   // desvio suave, teto de ~86°/s
    } else { b.pos.x += px * BOT_SPEED * k * dt; b.pos.z += pz * BOT_SPEED * k * dt; }
    this._collide(b.pos, 0.38);
  }

  // Simula a caminhada reta do bot (física _collide real) até um waypoint: responde se
  // o nó é FISICAMENTE alcançável da posição atual. O grafo do mapa tem arestas que
  // passam no segClear (inflate 0.25) mas não cabem o bot (r 0.38) — ex.: quina do muro
  // das ilhotas do piscinão (nó (-8.4,34) atrás do muro). G2-R6A.
  /* Direção LIVRE mais próxima da atual: sonda 8 rumos com a física real do bot e devolve o
     que consegue andar mais longe, penalizando quanto ele obriga a girar. Serve à fuga de
     bolso e ao anti-pirueta — os dois casos em que a alternativa era sortear um ângulo, o
     que fazia o bot girar 180° parado antes de sair do lugar. */
  _freeYaw(b, reach = 3.0, dirX = 0, dirZ = 0) {
    let bestA = b.yaw, bestS = -1e9;
    for (let i = 0; i < 8; i++) {
      const a = b.yaw + (i * Math.PI) / 4;
      const sim = { x: b.pos.x, y: b.pos.y, z: b.pos.z };
      const sx = Math.sin(a), sz = Math.cos(a), step = reach / 6;
      for (let k = 0; k < 6; k++) { sim.x += sx * step; sim.z += sz * step; this._collide(sim, 0.38); }
      const walked = Math.hypot(sim.x - b.pos.x, sim.z - b.pos.z);
      let turn = Math.abs(((a - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const score = walked - turn * 0.55;   // 0,55 m de "custo" por radiano de giro
      // ESCOLTA: alinhamento joga o escape pro LADO DO OBJETIVO (no bolso fugia a 24 m do VIP).
      const total = dirX || dirZ ? score + (sx * dirX + sz * dirZ) * 1.2 : score;
      if (total > bestS) { bestS = total; bestA = a; }
    }
    return bestA;
  }

  /* STRING-PULLING (poda de rota). CAUSA-RAIZ estrutural do "andando de lado": o A* anda
     num GRAFO DE GRID, então a rota vem em escada — e seguir a escada nó a nó obriga uma
     VIRADA a cada nó. Medido em botdiag: 47-62% dos flips laterais acontecem num frame em
     que o bot girou >0,25 rad; ou seja, o zigzag que o dono vê é a escada do A* impressa no
     corpo do boneco. A tentativa anterior (mirar 2 nós à frente) foi revertida porque cortava
     quina PRA DENTRO do obstáculo. Aqui a poda é VERIFICADA com a física real: um nó só é
     descartado se o bot conseguir andar RETO até o nó seguinte (_walkReach usa _collide, o
     mesmo do movimento). Rota mais curta e reta = menos viradas = menos flips, e de quebra
     mais deslocamento líquido (eff) e menos raspada em quina (stuck).
     ORÇAMENTO: poda só os 8 primeiros nós, com salto máximo de 3, e só no repath
     (0,25-2,5 s) — teto de ~24 sondas por bot por rerrota, não por frame. */
  _pullString(b, path) {
    if (!path || path.length < 3) return path;
    const nd = this.world.waypoints.nodes;
    const out = [path[0]];
    let cur = { pos: { x: b.pos.x, y: b.pos.y, z: b.pos.z } };
    let i = 1;
    const lim = Math.min(path.length, 9);   // só o começo da rota; o resto é podado no próximo repath
    while (i < lim) {
      let pick = i;
      for (let j = Math.min(lim - 1, i + 3); j > i; j--) {
        if (this._walkReach(cur, nd[path[j]], 0.8)) { pick = j; break; }
      }
      out.push(path[pick]);
      const n = nd[path[pick]];
      cur = { pos: { x: n.x, y: b.pos.y, z: n.z } };
      i = pick + 1;
    }
    for (let k = lim; k < path.length; k++) out.push(path[k]);
    return out;
  }

  // `tol` = quanto o passeio simulado pode terminar longe do nó. 1,2 m serve pra decidir
  // "esse nó é alcançável"; a PODA de rota (_pullString) pede 0,45 m, porque ali tolerância
  // grande significa "chega raspando na parede" — e raspar parede é o bot travando.
  _walkReach(b, n, tol = 1.2) {
    if (!n) return false;
    const dx = n.x - b.pos.x, dz = n.z - b.pos.z, d = Math.hypot(dx, dz);
    if (this.world.layeredNavigation) {
      const sim = { x: b.pos.x, y: b.pos.y, z: b.pos.z };
      const steps = Math.max(1, Math.min(24, Math.ceil(d / .3)));
      const reach = d > 0 ? Math.min(1, steps * .3 / d) : 1;
      for (let i = 0; i < steps; i++) {
        sim.x += dx * reach / steps; sim.z += dz * reach / steps; this._collide(sim, .38);
        sim.y = this.world.groundHeightAt(sim.x, sim.z, sim.y);
      }
      return Math.hypot(n.x - sim.x, n.z - sim.z) < tol && Math.abs((n.y ?? sim.y) - sim.y) < .55;
    }
    if (d < 0.8) return true;
    const sim = { x: b.pos.x, y: b.pos.y, z: b.pos.z };
    const steps = Math.min(24, Math.ceil(d / 0.3));
    for (let i = 0; i < steps; i++) {
      sim.x += (dx / d) * 0.3; sim.z += (dz / d) * 0.3;
      this._collide(sim, 0.38);
      if (this.world.botLayeredNavigation) sim.y = this.world.groundHeightAt(sim.x, sim.z, sim.y);
    }
    return Math.hypot(n.x - sim.x, n.z - sim.z) < tol;
  }

  /* COMPONENTES CONEXOS DO GRAFO DE WAYPOINTS (uma varredura por mapa, em cache no world).
     PORQUÊ: o grafo de vários mapas é DESCONEXO — na Loja H, medindo, são 3 ilhas: a arena
     jogável (394 nós), a faixa externa em volta do prédio da loja (143 nós, sem porta) e o
     mezanino (14 nós, a rampa não passa no segClear por causa do degrau de altura). O roam
     sorteava o destino só por coluna/profundidade, então 45% das rotas do lado que ATACA a
     loja miravam uma dessas ilhas: o A* devolvia [from], o bot marcava "inalcançável",
     re-sorteava, e o ciclo consumia a rerrota inteira. Na tela isso é o bot que fica moendo
     perto do spawn "sem jogar". Com o componente em mãos o destino já nasce alcançável.
     Custo: O(nós+arestas) UMA vez (551 nós na Loja H) — nada por frame. */
  _wpComp() {
    const W = this.world;
    if (W._wpComp) return W._wpComp;
    const N = (W.waypoints && W.waypoints.nodes) || [], A = (W.waypoints && W.waypoints.adj) || [];
    const comp = new Int32Array(N.length).fill(-1);
    let nc = 0;
    for (let i = 0; i < N.length; i++) {
      if (comp[i] >= 0) continue;
      const st = [i]; comp[i] = nc;
      while (st.length) { const c = st.pop(); for (const m of (A[c] || [])) if (comp[m] < 0) { comp[m] = nc; st.push(m); } }
      nc++;
    }
    return (W._wpComp = comp);
  }

  // A* local idêntico ao do mapa, mas pulando nós banidos (b._banNodes — hops que o bot
  // não conseguiu transitar fisicamente). Mantido aqui (game.js) pra não tocar nos mapas.
  _findPathLocal(W, from, to, banned) {
    if (!banned || !banned.size) return W.findPath(from, to);
    const adj = W.waypoints.adj, nodes = W.waypoints.nodes;
    if (from === to) return [to];
    const n = nodes.length;
    const D = (a, c) => Math.hypot(nodes[a].x - nodes[c].x, nodes[a].z - nodes[c].z);
    const g = new Float32Array(n).fill(Infinity), f = new Float32Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1), open = new Uint8Array(n);
    g[from] = 0; f[from] = D(from, to); open[from] = 1; let openCount = 1;
    while (openCount > 0) {
      let cur = -1, bf = Infinity;
      for (let i = 0; i < n; i++) if (open[i] && f[i] < bf) { bf = f[i]; cur = i; }
      if (cur === -1) break;
      if (cur === to) { const path = [cur]; let c = prev[cur]; while (c !== -1) { path.unshift(c); c = prev[c]; } return path; }
      open[cur] = 0; openCount--;
      for (const m of adj[cur]) { if (banned.has(m)) continue; const t = g[cur] + D(cur, m); if (t < g[m]) { prev[m] = cur; g[m] = t; f[m] = t + D(m, to); if (!open[m]) { open[m] = 1; openCount++; } } }
    }
    return [from];
  }

  // IA de CTF do bot: sem alvo de combate, escolhe um ponto NÃO do seu time, navega até ele
  // via waypoints e o segura (ficar no anel já acumula progresso em _updateCTF). O esquadrão
  // se espalha pelos pontos via roamSeed (índice no time) — senão todos empilham no mesmo.
  _botCtf(b, dt) {
    const W = this.world, pts = this.ctfPts;
    if (!pts || !pts.length) { b._ctfMoving = 0; return; }
    const cur = pts[b.ctfPt];
    // G2-R6A: o re-sort a cada 3-5s flipava o alvo entre 2 pontos equidistantes no meio do
    // caminho (bot A→B→A "andando pro lado e pro outro"). Agora só re-alveja quando o ponto
    // virou do time (ou nunca teve alvo) — ponto válido é seguido até o fim.
    const need = b.ctfPt === undefined || !cur || cur.owner === b.team;
    if (need) {
      if (b.roamSeed === undefined) b.roamSeed = this.bots.indexOf(b);
      const cap = pts.map((p, i) => ({ i, d: Math.hypot(p.x - b.pos.x, p.z - b.pos.z) }))
        .filter(o => pts[o.i].owner !== b.team)
        .sort((a, c) => a.d - c.d);
      if (cap.length) {
        // 60% vai no mais perto; resto se espalha pelo roamSeed pra cobrir vários pontos
        b.ctfPt = (sorteiaRegra(this) < 0.6 ? cap[0] : cap[b.roamSeed % cap.length]).i;
      } else b.ctfPt = 1;   // tudo nosso (raro no meio do round): segura o meio
      b.ctfRepick = this.time + 8 + sorteiaRegra(this) * 4;
      b.path = null;
    } else if (this.time > (b.ctfRepick || 0)) b.ctfRepick = this.time + 8;   // alvo válido: segue nele (anti-flip)
    const pt = pts[b.ctfPt];
    const distPt = Math.hypot(pt.x - b.pos.x, pt.z - b.pos.z);
    /* ==================== CAUSA-RAIZ DO "RODANDO EM VOLTA DE SI MESMO" ====================
       O dono joga CAPTURA (está no print /root/iss/16.59.51.jpg: "CAPTURA · CONGRESSO ·
       ÔNIBUS · CATEDRAL"). E o `_botCtf` é um caminho de movimento SEPARADO do roam — toda a
       saga anterior (_walkReach + A* com banidos + juke esparso + destravamento com lado
       fixo) foi aplicada só no roam. Por isso os três sintomas continuaram aparecendo pro
       jogador: no modo em que ele joga, o código antigo nunca saiu do lugar. O pior deles
       estava aqui, literal:
             b.yaw += dt * 0.6 * (b.roamSeed % 2 ? 1 : -1);
       um bot dentro do anel de captura GIRA PARA SEMPRE a 0,6 rad/s — uma volta completa a
       cada 10,5 s, parado. É exatamente "rodando em volta de si mesmo", e como o round de
       CTF é longo, é o que ele mais vê.
       Aqui o CTF passa a usar as mesmas ferramentas do roam: varredura com PARADA em vez de
       giro contínuo, A* local com nós banidos, checagem física de alcance, raio de chegada
       de 1,5 m (o de 0,7 m era menor que o passo de um frame lento — o bot "chegava" e
       "saía" do nó no mesmo lugar), teto de giro e destravamento por deslize. */
    if (distPt < pt.r * 0.7 && W.ctfLayerContains?.(pt, b.pos) !== false) {   // dentro do anel: SEGURA o ponto e vigia as entradas
      b._ctfMoving = 0;
      if (BOT_MOVE2) {
        // varredura por SETORES com dwell: escolhe um rumo, para 1,4-2,8 s olhando pra ele,
        // depois vira pro próximo. Lê como sentinela; girar sem parar lê como bug.
        if (this.time > (b._scanAt || 0)) {
          b._scanAt = this.time + 2.6 + sorteiaRegra(this) * 2.2;   // dwell longo: sentinela para e OLHA
          const base = Math.atan2((this.player.pos.x - b.pos.x), (this.player.pos.z - b.pos.z));
          b._scanYaw = base + (sorteiaRegra(this) - 0.5) * 1.25;   // ±36° em torno da direção da briga
        }
        let sdy = (b._scanYaw === undefined ? b.yaw : b._scanYaw) - b.yaw;
        while (sdy > Math.PI) sdy -= Math.PI * 2; while (sdy < -Math.PI) sdy += Math.PI * 2;
        b.yaw += Math.max(-1.6 * dt, Math.min(1.6 * dt, sdy * Math.min(1, dt * 3)));   // vira devagar e PARA
      } else b.yaw += dt * 0.6 * (b.roamSeed % 2 ? 1 : -1);
      return;
    }
    if (!b.path || this.time > b.repathAt) {
      b.repathAt = this.time + 1.5;
      if (BOT_MOVE2) {
        // mesmo tratamento do roam: nó de partida FISICAMENTE alcançável + A* que pula os
        // hops que o bot já provou não caber (senão ele serrilha a quina pra sempre).
        let from = W.nearestWaypoint(b.pos.x, b.pos.z, b.pos.y);
        if (!this._walkReach(b, W.waypoints.nodes[from])) {
          const cands = W.waypoints.nodes.map((n, i) => ({ i, d: (n.x - b.pos.x) ** 2 + (n.z - b.pos.z) ** 2 })).sort((a, c) => a.d - c.d);
          for (let k = 0; k < Math.min(6, cands.length); k++) if (this._walkReach(b, W.waypoints.nodes[cands[k].i])) { from = cands[k].i; break; }
        }
        b.path = this._findPathLocal(W, from, W.nearestWaypoint(pt.x, pt.z, pt.y), b._banNodes);
      } else b.path = W.findPath(W.nearestWaypoint(b.pos.x, b.pos.z, b.pos.y), W.nearestWaypoint(pt.x, pt.z, pt.y));
      b.pathIdx = 1;
    }
    if (BOT_MOVE2 && b.path) {
      // avança o índice ao CHEGAR (raio 1,5 m, com while pra pular nós já ultrapassados) —
      // era 0.7 com `return`, então o bot perdia o frame inteiro e ficava pinicando no nó.
      let guard = 0;
      while (b.pathIdx < b.path.length - 1 && guard++ < 8) {
        const c = W.waypoints.nodes[b.path[b.pathIdx]];
        const mesmaCamada = !W.botLayeredNavigation || Math.abs((c?.y ?? b.pos.y) - b.pos.y) < .20;
        if (c && mesmaCamada && Math.hypot(c.x - b.pos.x, c.z - b.pos.z) < 1.5) b.pathIdx++; else break;
      }
    }
    const atEnd = !b.path || b.pathIdx >= b.path.length;
    let tx = pt.x, tz = pt.z, targetNode = null;
    if (!atEnd) { targetNode = W.waypoints.nodes[b.path[Math.min(b.pathIdx, b.path.length - 1)]]; tx = targetNode.x; tz = targetNode.z; }
    const dx = tx - b.pos.x, dz = tz - b.pos.z, d = Math.hypot(dx, dz);
    const targetNaCamada = !W.botLayeredNavigation || Math.abs((targetNode?.y ?? b.pos.y) - b.pos.y) < .20;
    if (!atEnd && targetNaCamada && d < (BOT_MOVE2 ? 0.35 : 0.7)) { b.pathIdx++; b._ctfMoving = 1; return; }
    /* MESMO RUMO SUAVIZADO DO ROAM (b._hdg — ver o comentário lá). O CTF é um caminho de
       movimento SEPARADO, então sem repetir aqui o dono continuaria vendo o zigzag no modo
       em que ele mais joga: trocar de nó teleportava o alvo de rotação, e a menos de 1,2 m
       do nó o atan2 de um vetor quase nulo vira 180° com meio passo. */
    if (b._hdg === undefined) b._hdg = Math.atan2(dx, dz);
    if (d > (W.botLayeredNavigation ? 0.05 : 1.2)) {
      let hd = Math.atan2(dx, dz) - b._hdg;
      while (hd > Math.PI) hd -= Math.PI * 2; while (hd < -Math.PI) hd += Math.PI * 2;
      b._hdg = W.botLayeredNavigation ? Math.atan2(dx, dz) : b._hdg + hd * Math.min(1, dt * 2.2);
    }
    let dy = (BOT_MOVE2 ? b._hdg : Math.atan2(dx, dz)) - b.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    const cturn = dy * Math.min(1, dt * 8);
    b.yaw += BOT_MOVE2 ? Math.max(-YAW_CAP * dt, Math.min(YAW_CAP * dt, cturn)) : cturn;
    // Em passarelas estreitas, conclui a curva antes de avançar; girar não é ficar preso.
    if (W.botLayeredNavigation && Math.abs(dy) > 0.7) { b._ctfMoving = 0; b._stuckT = 0; return; }
    const bSlow = this.world.slowAt && this.world.slowAt(b.pos.x, b.pos.z) ? 0.5 : 1;
    const px = b.pos.x, pz = b.pos.z;
    b.pos.x += Math.sin(b.yaw) * BOT_SPEED * bSlow * dt;
    b.pos.z += Math.cos(b.yaw) * BOT_SPEED * bSlow * dt;
    if (BOT_MOVE2 && this.time < (b._sideUntil || 0)) {   // deslize de destravamento (contínuo)
      b.pos.x += Math.cos(b.yaw) * (b._sideDir || 1) * BOT_SPEED * 0.95 * dt;
      b.pos.z += -Math.sin(b.yaw) * (b._sideDir || 1) * BOT_SPEED * 0.95 * dt;
    }
    this._collide(b.pos, 0.38);
    b._ctfMoving = 1;
    const moved = Math.hypot(b.pos.x - px, b.pos.z - pz);
    if (moved < BOT_SPEED * bSlow * dt * 0.35) {
      b._stuckT = (b._stuckT || 0) + dt;
      if (b._stuckT > (BOT_MOVE2 ? 0.35 : 0.5)) {
        b._stuckT = 0;
        if (BOT_MOVE2) {
          // era `b.yaw += ±(0.8-1.8)` — um SNAP de até 103° por frame, a cada 0,5 s: o bot
          // ficava rodopiando na quina. Agora bane o hop que ele não consegue transitar,
          // escolhe o LADO fisicamente mais livre (sonda com a física real) e contorna
          // deslizando, sem girar. O ban vem ANTES de zerar o path — senão não há o que banir.
          if (b.path && b.path.length) {
            (b._banNodes || (b._banNodes = new Set())).add(b.path[Math.min(b.pathIdx, b.path.length - 1)]);
            if (b._banNodes.size > 24) b._banNodes.clear();
          }
          const fy = this._freeYaw(b, 3.0);
          let fdy = fy - b.yaw; while (fdy > Math.PI) fdy -= Math.PI * 2; while (fdy < -Math.PI) fdy += Math.PI * 2;
          b._sideDir = fdy >= 0 ? 1 : -1;
          b._sideUntil = this.time + 0.5;
          b.repathAt = this.time + 0.25;
        } else { b.yaw += (sorteiaRegra(this) < 0.5 ? 1 : -1) * (0.8 + sorteiaRegra(this)); b.repathAt = 0; }
        b.path = null;
      }
    } else { b._stuckT = 0; b._stuckSide = 0; }
  }
};
