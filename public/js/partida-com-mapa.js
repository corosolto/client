import { MAPS, resolveMapId } from './maps.js';
import { grafiteNoDedicado } from './graffiti_pass.js';

export function comMapa(Regra) {
  return class extends Regra {
    constructor(opcoes) {
      const mapId = resolveMapId(opcoes.mapId);
      const mapa = MAPS[mapId];
      super({
        ...opcoes, mapId, nomeDoMapa: mapa.name,
        monta(scene, texturas) {
          grafiteNoDedicado(opcoes.dedicated);
          return mapa.build(scene, texturas);
        },
      });
    }
  };
}
