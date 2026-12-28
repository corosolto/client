/* Como o bot mira, atira e fere. O servidor e as réguas trocam estes métodos pelo nome. */
import * as THREE from 'three';
import { WEAPONS } from './data/weapons.js';
import { perfilArma } from './data/weapon-profiles.js';
import { alturaDoOlho } from './hitboxes.js';
import {
  BOT_DMG_PLAYER, BOT_HS_MUL, BOT_DUEL_TOKENS, BOT_TOKEN_HOLD, BOT_TOKEN_REST, BOT_EYE,
} from './bot-regras.js';

export const comTiroDeBot = (Base, {
  BOT_FAIR, GUNFEEL, BLOOD, HS_MUL, sorteiaRegra, avisa, coneDoDisparo,
}) => class extends Base {
  _posturaBot(b, agachar) {
    b.crouchF = b.mesh?.isGLB && agachar ? 1 : 0;
    if (b.mesh?.isGLB) b.mesh.ctrl.setCrouch(b.crouchF > 0.5);
  }

  _botEye(b) { return new THREE.Vector3(b.pos.x, b.pos.y + alturaDoOlho(b.crouchF || 0, BOT_EYE), b.pos.z); }

  // A câmera em terceira pessoa não representa o corpo do jogador.
  // Régua: tools/eval/bots-01b-olho-check.mjs.
  _olhoAlvo(e) {
    return e.isPlayer ? new THREE.Vector3(e.pos.x, e.pos.y + alturaDoOlho(e.crouchF || 0), e.pos.z) : this._botEye(e);
  }

  _enemyOf(bot) { return this.combatants.filter(c => c.team !== bot.team && c.alive); }

  /* TURNO DE DUELO (attack token) — ver o comentário de BOT_DUEL_TOKENS.
     POR QUE existe: medido em botdiag, as rajadas que matavam o jogador vinham de 2-3 bots
     SIMULTÂNEOS. Somando três fontes de fogo não existe janela de reação: o jogador leva
     100 de dano de três direções antes de achar a primeira. O token limita quantos ATIRAM
     (não quantos veem nem quantos se movem), e obriga rodízio: quem usou o turno descansa
     BOT_TOKEN_REST antes de poder pegar de novo, então a vez circula pelo time em vez de
     ficar sempre com o mesmo bot. Só vale contra o JOGADOR — bot-vs-bot segue igual. */
  _duelToken(b) {
    const T = this._duelTok || (this._duelTok = new Map());
    const now = this.time;
    for (const [k, until] of T) {
      /* BUG-03 (2ª metade): token é PERMISSÃO DE ATIRAR — quem não CONSEGUE atirar não pode
         ficar segurando. O holder que zerou o pente (reloadUntil, até 2,4 s) ou que perdeu a
         visão ficava mudo com o turno na mão até o hold de 1,6 s vencer, e quem tinha tiro
         esperava por ele. Devolve o slot na hora, e SEM cobrar BOT_TOKEN_REST: o rest existe
         pra quem GASTOU o turno rodiziar, não pra punir quem foi recarregar. */
      if (until > now && k.alive && k.target && k.target.isPlayer) {
        if (now > (k.reloadUntil || 0) && !k._losLost) continue;
        T.delete(k); continue;
      }
      T.delete(k); k._tokRest = now + BOT_TOKEN_REST;
    }
    if (T.has(b)) return true;
    if (now < (b._tokRest || 0) || T.size >= BOT_DUEL_TOKENS) return false;
    T.set(b, now + BOT_TOKEN_HOLD);
    return true;
  }

  /* Golpe de faca do BOT — espelha `_meleeHit`: pelo caminho de tiro o golpe saía com
     traçante, fogacho de cano e som de disparo. Régua: tools/eval/botfaca-check.mjs (BF3) */
  _botMelee(b, e) {
    const W = WEAPONS[b.weapon] || WEAPONS.knife;
    const alcance = this._meleeRange(b.weapon) || WEAPONS.knife.range;
    b.nextShotAt = this.time + (W.rate || 0.55) * (1 + sorteiaRegra(this) * 0.5) / Math.max(0.5, b.skill);
    b.revealedAt = this.time;
    b.burst = 0;
    this.sfx.knife();
    if (b.mesh?.isGLB) b.mesh.ctrl.shoot();
    const from = this._botEye(b);
    const alvo = this._olhoAlvo(e);
    const to = alvo.clone().sub(from);
    const d = to.length();
    const dir = to.clone().normalize();
    if (d > alcance) return;
    if (dir.dot(new THREE.Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw))) < 0.5) return;
    if (!this._losClear(from, alvo)) return;
    const mul = e.isPlayer ? (BOT_FAIR ? this._botDmgPlayer : BOT_DMG_PLAYER) : 1;
    const dmg = Math.max(6, Math.min(e.isPlayer ? 100 : 130, Math.round((W.dmg || 55) * mul)));
    this.sfx.knifeHit();
    this._damage(e, dmg, b, W.short || 'FACA', false, alvo);
    if (BLOOD) {
      if (e.isPlayer) this._bloodSpatter(alvo, dir, false, e.pos ? e.pos.y : null);
      else this._fleshImpact(alvo, dir, false, e.pos ? e.pos.y : null, false);
    }
    if (e.isPlayer) this._noteHit(b, W.short || 'FACA', dmg, false, d);
  }

  _origemTiroBot(bot) {
    return this._botEye(bot);
  }

  _miraTiroBot(ent) {
    if (!this._participanteHumano(ent)) return this._origemTiroBot(ent);
    const mira = new THREE.Vector3(ent.pos.x, ent.pos.y + alturaDoOlho(ent.crouchF || 0), ent.pos.z);
    // Cabeça justa: mira na BASE da cabeça de cada personagem (o olho a 1,62 m é ar acima de
    // cabeça baixa). Mantém a letalidade da esfera antiga: headshot-hitbox-check J6.
    const p = this._perfilCabeca(ent);
    if (p) {
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      mira.add(new THREE.Vector3(c * p.l + s * p.f, p.y - p.ry - alturaDoOlho(0), -s * p.l + c * p.f));
    }
    return mira;
  }

  _resolverTiroBot(bot, from, dir, W, permiteCabeca = false) {
    const wid = WEAPONS[bot.weapon] ? bot.weapon : 'ak';
    const hit = this._consultarTiro(bot, from, dir, wid);
    if (!hit?.ent) return hit;
    const head = !!(hit.head && permiteCabeca);
    const dano = Math.max(6, Math.min(this._participanteHumano(hit.ent) ? 100 : 130,
      Math.round(this._danoTiroBot(bot, hit, W, head))));
    this._aplicarTiroBot(bot, hit, dir, W, head, dano);
    return { ...hit, head, dano };
  }

  _danoTiroBot(bot, hit, W, head) {
    const wid = WEAPONS[bot.weapon] ? bot.weapon : 'ak';
    const classe = perfilArma(wid).perfilDano;
    let dano = W.dmg || 30;
    dano = this._distanceDamage(dano, wid, hit.dist);
    if (head) dano *= BOT_FAIR ? (BOT_HS_MUL[classe] || 2) : (HS_MUL[classe] || 3) * .8;
    dano *= hit.damageMul ?? 1;
    const humano = this._participanteHumano(hit.ent);
    const mul = humano ? (BOT_FAIR ? this._botDmgPlayer : BOT_DMG_PLAYER) : 1;
    return dano * mul;
  }

  _aplicarTiroBot(bot, hit, dir, W, head, dano, fracCabeca = null) {
    const alvo = hit.ent;
    const blindado = this._armoredTarget(alvo, head);   // antes do dano: o tiro que zera o colete ainda bate nele
    this._damage(alvo, dano, bot, W.short || 'ARMA', head, hit.point, fracCabeca);
    if (hit.atravessou) this._puff(hit.atravessou.point, hit.atravessou.face?.normal || null,
      this._surfaceOf(hit.atravessou.object), false);
    if (BLOOD) {
      if (alvo.isPlayer) this._bloodSpatter(hit.point, dir, head, alvo.pos.y);
      else this._fleshImpact(hit.point, dir, head, alvo.pos.y, false, blindado);
    }
    if (alvo.isPlayer) this._noteHit(bot, W.short || 'ARMA', dano, head, hit.dist);
  }

  _dispararBot(bot, from, dir, W, permiteCabeca = false) {
    avisa(this, 'tiro', { autor: bot, arma: bot.weapon });
    if (!W.pellets) return this._resolverTiroBot(bot, from, dir, W, permiteCabeca);
    const cone = coneDoDisparo({ crouchF: bot.crouchF || 0, sp: Math.hypot(bot.vel?.x || 0, bot.vel?.z || 0),
      grounded: bot.grounded !== false, adsF: bot._adsF || 0, bloom: 0, scoped: !!bot.scoped }, W, () => sorteiaRegra(this));
    const orientacao = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    const peso = Math.min(W.pellets, 6) * .55 / cone.length, porAtor = new Map(), raios = [];
    let bruto = 0;
    for (const o of cone) {
      const direcao = GUNFEEL ? new THREE.Vector3(o.x, o.y, -1).applyQuaternion(orientacao).normalize()
        : dir.clone().add(new THREE.Vector3(o.x, o.y, o.z)).normalize();
      const hit = this._consultarTiro(bot, from, direcao, bot.weapon);
      raios.push({ dir: direcao, point: hit?.point || from.clone().addScaledVector(direcao, 120), hit });
      if (!hit?.ent) continue;
      const head = !!(hit.head && permiteCabeca), dano = this._danoTiroBot(bot, hit, W, head) * peso;
      if (!(dano > 0)) continue;
      const grupo = porAtor.get(hit.ent) || { hit, dir: direcao, dano: 0, danoCabeca: 0, head: false };
      if (head && !grupo.head) { grupo.hit = hit; grupo.dir = direcao; }
      grupo.dano += dano; grupo.head ||= head; if (head) grupo.danoCabeca += dano; porAtor.set(hit.ent, grupo); bruto += dano;
    }
    const total = bruto > 0 ? Math.max(6, Math.round(bruto)) : 0;
    for (const grupo of porAtor.values()) {
      const dano = Math.min(this._participanteHumano(grupo.hit.ent) ? 100 : 130, total * grupo.dano / bruto);
      this._aplicarTiroBot(bot, grupo.hit, grupo.dir, W, grupo.head, dano, grupo.danoCabeca / grupo.dano);
    }
    const primeiro = porAtor.values().next().value?.hit || raios[0]?.hit;
    return { ...primeiro, point: primeiro?.point || raios[0]?.point, raios,
      atingiuJogadorLocal: [...porAtor.keys()].some(ent => ent.isPlayer) };
  }

  _rastroTiroBot(from, dir, end, resultado, bot = null) {
    // Com o corpo do bot na mão, o traçante sai da BOCA da arma dele (não do olho + 0,7 m).
    const boca = this._bocaDaArmaDoCorpo(bot?.mesh?.group);
    if (resultado?.raios) {
      for (const r of resultado.raios.slice(0, 4)) this._tracer(boca ? boca.clone() : from.clone().addScaledVector(r.dir, .7), r.point);
    } else this._tracer(boca || from.clone().addScaledVector(dir, .7), end);
  }

  // Origem do clarão/traçante de um bot: a boca da arma dele; sem corpo, a receita do olho.
  _bocaTiroBot(bot, from, dir, avanco) {
    return this._bocaDaArmaDoCorpo(bot?.mesh?.group) || from.clone().addScaledVector(dir, avanco);
  }
};
