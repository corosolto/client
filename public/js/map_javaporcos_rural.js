import { buildInvasaoJavaporcos, INVASAO_JAVAPORCOS_PROPS } from './map_invasao_javaporcos.js';
import { PNEUS_RACAO } from './map_javaporcos_acabamento_rural.js';
export { preloadJavaporcos } from './map_invasao_javaporcos.js';
export const DISTRITO_RURAL_PROPS = [...INVASAO_JAVAPORCOS_PROPS, PNEUS_RACAO];
export const buildDistritoRural=(scene,textures)=>buildInvasaoJavaporcos(scene,textures,'rural');
