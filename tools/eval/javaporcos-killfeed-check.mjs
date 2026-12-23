import assert from 'node:assert/strict';
import './harness.mjs';
import {iconeAbate} from '../../public/js/icones-arma.js';
const mutante=process.argv.includes('--mutante=arma-de-fogo');
const icone=iconeAbate(mutante?'AK':'PRESA');
let falhou=false;
try {
  assert.match(icone,/aria-label="Ataque de javaporco"/);
  assert.doesNotMatch(icone,/weapon-mask|weapons\//);
  assert.match(iconeAbate('AK'),/weapon-mask/);
} catch(error) { falhou=true; console.log('✗ JAV-FEED '+error.message.slice(0,180)); }
console.log(`JAV-FEED ${falhou?'VERMELHO':'VERDE'}${mutante?' (mutante)':''}`);
process.exitCode=mutante?(falhou?0:1):(falhou?1:0);
