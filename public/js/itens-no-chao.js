/* As armas do chão na tela: malha, altura, destaque e aviso. Quem pega, quando some e quantas são é regra do game.js. */
import * as THREE from 'three';
import { buildRifle } from './characters.js';
import { weaponModel } from './weapons.js';
import { WEAPONS } from './data/weapons.js';

export class ItensNoChao {
  _armaCaiu(drop) {
    const { x, z, weapon, rack, folga } = drop;
    const loaded = weaponModel(weapon);
    const mesh = loaded || (this._pickupFallbackTpl ||= buildRifle()).clone(true);
    if (!loaded) mesh.userData.weaponProceduralFallback = true;
    // lay it FLAT on its side (roll 90° about the barrel) so it rests on the ground
    // instead of standing on its belly. Rack drops (spawn weapon rows) get an aligned
    // yaw so they read as a tidy line; death drops/scatter get a random yaw.
    // ROTAÇÃO ANTES do assentamento: quem decide a altura é a bbox girada, não a de repouso.
    mesh.rotation.set(0, rack ? (Math.random() - 0.5) * 0.18 : Math.random() * Math.PI * 2, Math.PI / 2);
    this._assentarNoChao(mesh, x, z, folga);
    mesh.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(mesh);
    drop.mesh = mesh;
  }
  _armaPega(pk) { if (pk.mesh) pk.mesh.visible = false; }
  _armaDisponivel(pk) { if (pk.mesh && !pk.mesh.visible) pk.mesh.visible = true; }
  _armaSumiu(pk) { pk.mesh?.removeFromParent?.(); }
  _chaoVaiEsvaziar() {
    for (const d of this.drops) this.scene.remove(d.mesh);
    // o destaque do pickup aponta pra uma mesh que acabou de sair da cena — sem zerar aqui,
    // o próximo quadro devolveria a altura original de uma arma que não existe mais
    this._pkGlow = null;
  }
  _chaoDescartado() { this._pickupFallbackTpl?.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  // Placeholders também assentam antes do preload; prova em VISUAL-CI-PARITY-CONTINUATION-20261031.md.
  _armasDoMapaPostas() {
    for (const pk of this.world.pickups || []) {
      if (pk.mesh) this._assentarNoChao(pk.mesh, pk.x, pk.z, pk.folga ?? 0.01);
    }
  }
  _armaAoAlcance(inReach) {
    const p = this.player;
    /* DESTAQUE FÍSICO da arma selecionada: ela sobe 10 cm do chão. Com 25 armas juntas, ler
       o nome no HUD não basta — o jogador precisa VER qual delas o E vai pegar. Guardamos a
       altura original pra devolver quando a seleção muda (e o _resetPositions zera o campo,
       porque as meshes do round anterior saem da cena). */
    const selMesh = this.nearPickup ? this.nearPickup.pk.mesh : null;
    if (this._pkGlow && this._pkGlow !== selMesh) { this._pkGlow.position.y = this._pkGlowY; this._pkGlow = null; }
    if (selMesh && this._pkGlow !== selMesh) { this._pkGlow = selMesh; this._pkGlowY = selMesh.position.y; selMesh.position.y = this._pkGlowY + 0.10; }
    /* PROMPT DO [E] — DEFEITO 1 DO DONO (11 de 16 screenshots com a tarja no centro-baixo,
       por cima da arma). MEDIDO em tools/eval/ui-check.mjs (UI2, 5 mapas × 2 modos × 2
       cenários × 90 s): 96,7% do tempo aceso no pior caso (piscina_treta, jogador no spawn).
       Não era "aparece demais": ele NUNCA APAGA enquanto houver uma arma no raio de 1,9 m —
       e o armário do spawn põe 25 armas exatamente onde o jogador nasce e renasce.

       Três condições novas, cada uma com um motivo:
       (a) ARMA IGUAL COM MUNIÇÃO CHEIA não vira prompt. Pegar a mesma arma com pente e
           reserva cheios não faz NADA (game.js:_grabPickup só toca sfx.uiClick) — anunciar
           uma ação sem efeito é o pior tipo de ruído. Se falta munição, o prompt volta,
           porque aí o [E] resolve alguma coisa.
       (b) TEMPO DE VIDA de 4 s por seleção. O prompt é uma INSTRUÇÃO, não um medidor: ele
           some depois de lido. 4 s = a string mais longa que o jogo escreve
           ("[E] PEGAR REVÓLVER .38 · mire pra escolher", 41 caracteres ≈ 7 palavras) lida a
           ~3,5 palavras/s — metade da leitura contínua de 250 ppm, porque num FPS o olho
           volta pra mira entre sacadas — dá 2 s, e o dobro disso é a folga.
       (c) PERÍODO REFRATÁRIO de 14 s entre uma exibição e a próxima. É ele que dá a
           GARANTIA, não a sorte da simulação: acesa no máximo HINT_ON a cada
           HINT_ON+HINT_OFF, o prompt não passa de 4/18 = 22,2% do tempo em NENHUM cenário
           possível — abaixo do teto de 25% da UI2 por construção. Sem isso o número ainda
           dependia do mapa: com o rack de 25 armas e o respawn de pickup de 8 s
           (PICKUP_RESPAWN), a arma selecionada troca sozinha e cada troca reacendia a
           tarja; medido com só (a)+(b), piscina_treta/CTF parado no spawn ainda dava 37,6% e
           ferro_velho andando dava 31,3%.
           Os relógios correm MESMO FORA DE ALCANCE, então voltar pra arma 14 s depois
           mostra o prompt de novo — o que se perde é a repetição em rajada, não o aviso. */
    const HINT_ON = 4, HINT_OFF = 14;
    if (this.el.pickupHint) {
      const sel2 = this.nearPickup;
      const w = sel2 ? sel2.pk.weapon : null;
      let util = !!sel2 && this.state === 'live' && !this.espectando();   // quem assiste não tem corpo pra pegar nada (BUG-117)
      if (util && w === p.weapon) {
        const a = p.ammo[w], W = WEAPONS[w];
        util = !(a && W && a.mag >= W.mag && a.res >= W.reserve);   // (a) mesma arma + munição cheia = nada a ganhar
      }
      if (!util) this._pkHintW = null;   // saiu do alcance: voltar conta como informação nova
      else if (this._pkHintW !== w && this.time >= (this._pkHintLivre || 0)) {          // (c)
        this._pkHintW = w;
        this._pkHintAte = this.time + HINT_ON;                                          // (b)
        this._pkHintLivre = this.time + HINT_ON + HINT_OFF;
      }
      if (util && this._pkHintW === w && this.time < (this._pkHintAte || 0)) {
        // com várias armas ao alcance, o HUD ensina o gesto em vez de deixar o jogador adivinhar.
        // No mobile não existe tecla E — o gesto é o botão PEGAR (abaixo), então o texto tira o "[E]".
        const pre = this.mobile ? 'PEGAR ' : '[E] PEGAR ';
        this.el.pickupHint.textContent = pre + WEAPONS[w].short + (inReach > 1 ? ' · mire pra escolher' : '');
        this.el.pickupHint.classList.remove('hidden');
      } else this.el.pickupHint.classList.add('hidden');
      // BOTÃO PEGAR (toque): visível SEMPRE que há arma útil no alcance (não segue o timer do
      // texto, que some após lido — a ação precisa ficar acessível enquanto o jogador mira nela).
      this.hud.toque.mostraPegar(util ? WEAPONS[w].short : '');
    }
  }
  /* ASSENTA a arma no chão LOCAL — o único jeito que funciona pros 26 GLBs.
     DEFEITO QUE ISTO CONSERTA (game.js:4208 antigo): `mesh.position.set(x, y, z)` usava y
     ABSOLUTO de mundo. Em mapa plano coincide com o chão; em piscina_treta o fundo da piscina
     vale −1,5 m (map_piscina.js:267) e as duas contas divergem 1,6 m — e na praca_old, cujo
     chão vale 1,4 m, a arma nascia 1,3 m ENTERRADA (medido: vão −1,312).
     E "chão local + constante" também não serve: a arma é deitada de lado (roll π/2) e a
     meia-espessura muda de GLB pra GLB — 0,088 m no fallback procedural, outro valor em cada
     arma real. Então não se chuta altura: MEDE-SE a bbox do mesh já posicionado E rotacionado
     e desloca-se y até a BASE encostar no chão. `folga` é o milímetro de ar que evita
     z-fighting com o piso. Chamado por _dropWeapon e pelo swap de pickup do mapa
     (game.js:498), pra não existirem duas contas de altura no projeto. */
  _assentarNoChao(mesh, x, z, folga = 0.01) {
    const chao = this.world && this.world.groundHeightAt ? this.world.groundHeightAt(x, z) : 0;
    mesh.position.set(x, chao + folga, z);
    mesh.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(mesh);
    // bbox degenerada (grupo sem geometria) → fica na altura nominal em vez de virar NaN
    if (isFinite(b.min.y)) mesh.position.y += (chao + folga) - b.min.y;
    mesh.updateWorldMatrix(true, true);
    return mesh.position.y;
  }
  refreshPickupModels() {
    const replace = (pk, mapPickup) => {
      if (!pk.mesh) return;
      if (pk.mesh.userData.weaponSource && pk.mesh.userData.weaponRequested === pk.mesh.userData.weaponSource) return;
      const rw = weaponModel(pk.weapon);
      if (!rw) return;
      rw.rotation.set(0, pk.mesh.rotation.y, mapPickup ? 0.12 : pk.mesh.rotation.z);
      rw.visible = pk.mesh.visible;
      rw.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      pk.mesh.removeFromParent();
      this.scene.add(rw);
      pk.mesh = rw;
      this._assentarNoChao(rw, pk.x, pk.z, pk.folga ?? 0.01);
    };
    for (const pk of this.world.pickups || []) replace(pk, true);
    for (const pk of this.drops || []) replace(pk, false);
    const pendentes = [...(this.world.pickups || []), ...(this.drops || [])]
      .some((pk) => pk.mesh?.userData.weaponProceduralFallback);
    if (!pendentes && this._pickupFallbackTpl) {
      this._pickupFallbackTpl.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      this._pickupFallbackTpl = null;
    }
  }
}
