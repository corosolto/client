import { atualizaCortes } from './mapquality.js';
import { createSoundscape } from './soundscape.js';

export class QuadroDaPartida {
  _apresentarQuadro(dt) {
    atualizaCortes(this.world.root, this.camera.position.x, this.camera.position.z);
    this._updateHud();
    this._updateRadar();
    this._sincronizarArmaduraVisual();
    if (this.el.lockHint)
      this.el.lockHint.classList.toggle('hidden',
        this.testMode || this.mobile || this.paused || this._ponteiroPreso() || this.espectando() ||
        (this.state !== 'live' && this.state !== 'countdown'));
    this._rafFrames = (this._rafFrames || 0) + 1;   // fps REAL de render (lido pelo overlay de rede)
    this._lente?.desenha(this.renderer, this.scene, this.camera, this.vmCamera, this._zoomFov(this.player.weapon));
    if (this._lente?.aberta > 0.88) this.el.crosshair.style.display = 'none';
    this.renderer.render(this.scene, this.camera);
    // Com pós, o RenderPass já desenha a arma sobre o mundo.
    if (!this.renderer.__postPatched && this.vmScene) {
      const r = this.renderer;
      r.autoClear = false; r.clearDepth();
      r.render(this.vmScene, this.vmCamera);
      r.autoClear = true;
    }
    if (this._flashCapturar) { this._tickCegueiraJogador(); this._capturarRetida(); }
    this._tickDolly(dt);
    this.world.ambience?.update(dt, this.player.pos);
    const mapSound = this.sfx.pack?.mapSoundscapes?.[this._mapId] || this.world.sound;
    if (!this.soundscape && mapSound) this.soundscape = createSoundscape(this.sfx, mapSound);
    this.soundscape?.update(dt, this.player.pos);
    this.world.update?.(dt, this.time);
  }
}
