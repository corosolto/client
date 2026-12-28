#!/usr/bin/env node
/* ============================================================================
   momentos-da-tela-check.mjs — A TELA CUMPRE OS MOMENTOS QUE A REGRA CHAMA?
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O Game chama métodos vazios e as peças da tela os preenchem (ADR 0009). Peça que perde um
   deles não quebra nada: a arma escolhida não sobe do chão, o cursor não volta no fim da
   partida, a camada do clarão sobra na página. Quebrados um a um, nenhum portão acusava.

   MT1 a arma ao alcance sobe 10 cm, mostra o aviso, e desce quando sai do alcance
   MT2 pausar e acabar a partida soltam o ponteiro preso, e só o preso
   MT3 o fim da partida conta uma visita `match_end`, com mapa e personagem
   MT4 descartar a partida tira da página as camadas do clarão
   MT5 descartar a partida solta o renderer e a tela da câmera de fim de rodada

   Mutantes: cada método vira vazio, como no Game puro, e a cláusula dele tem de acender.

   Uso: node tools/eval/momentos-da-tela-check.mjs [--mutantes]
   ============================================================================ */
import { Game, bootGame, initTextures } from './harness.mjs';

const MUTANTES = { _armaAoAlcance: 'MT1', _soltaPonteiro: 'MT2', _contaVisita: 'MT3', _telasDescartadas: 'MT4', _dollyDescartado: 'MT5' };
const textures = initTextures();

function mede() {
  const falhas = [], cobra = (certo, texto) => { if (!certo) falhas.push(texto); };
  let soltas = 0;
  document.exitPointerLock = () => { soltas += 1; document.pointerLockElement = null; };
  const visitas = [];
  window.va = (_tipo, { name, data }) => visitas.push({ name, data });
  const g = bootGame('ferro_velho', { textures });
  g.state = 'live';

  const pk = { mesh: { position: { y: 0.3 } }, weapon: 'awp' };
  g.nearPickup = { pk }; g._armaAoAlcance(1);
  const subiu = pk.mesh.position.y, aviso = !g.el.pickupHint.classList.contains('hidden');
  g.nearPickup = null; g._armaAoAlcance(0);
  cobra(Math.abs(subiu - 0.4) < 1e-9 && aviso && Math.abs(pk.mesh.position.y - 0.3) < 1e-9 && g.el.pickupHint.classList.contains('hidden'),
    `MT1 a arma foi a ${subiu} m e voltou a ${pk.mesh.position.y} m (era 0,3), aviso ${aviso ? 'aceso' : 'apagado'} ao alcance`);

  document.pointerLockElement = null; g.setPaused(true); g.setPaused(false);
  const semPreso = soltas;
  document.pointerLockElement = {}; g.setPaused(true); g.setPaused(false);
  const naPausa = soltas - semPreso;
  document.pointerLockElement = {}; g._endMatch('E');
  cobra(semPreso === 0 && naPausa === 1 && soltas === 2, `MT2 o ponteiro foi solto ${semPreso} vez sem estar preso, ${naPausa} na pausa e ${soltas - naPausa - semPreso} no fim`);
  const fim = visitas.filter((v) => v.name === 'match_end');
  cobra(fim.length === 1 && fim[0].data.map === 'ferro_velho' && fim[0].data.character === g.playerCharId, `MT3 o fim da partida contou ${fim.length} visitas match_end`);

  const camadas = [0, 0], solto = { renderer: 0, tela: 0 };
  g._flashBranco = { style: {}, remove: () => { camadas[0] += 1; } };
  g._flashRetida = { style: {}, remove: () => { camadas[1] += 1; } };
  g._dolly = { renderer: { dispose: () => { solto.renderer += 1; } }, canvas: { remove: () => { solto.tela += 1; } } };
  g.dispose();
  cobra(camadas.join() === '1,1', `MT4 as camadas do clarão saíram ${camadas.join(' e ')} vez da página`);
  cobra(solto.renderer === 1 && solto.tela === 1 && !g._dolly, `MT5 a câmera de fim de rodada soltou ${solto.renderer} renderer e ${solto.tela} tela`);
  return falhas;
}

const falhas = mede();
if (process.argv.includes('--mutantes')) {
  for (const [metodo, clausula] of Object.entries(MUTANTES)) {
    const original = Object.getOwnPropertyDescriptor(Game.prototype, metodo);
    if (!original) { falhas.push(`a tela não traz ${metodo}`); continue; }
    Object.defineProperty(Game.prototype, metodo, { ...original, value() {} });
    const acesas = mede().filter((f) => !falhas.includes(f));
    Object.defineProperty(Game.prototype, metodo, original);
    if (acesas.length === 1 && acesas[0].startsWith(clausula)) console.log(`  mutante "${metodo} vazio": ${clausula} acendeu`);
    else falhas.push(`mutante "${metodo} vazio" devia acender só ${clausula}, acendeu ${acesas.join(' | ') || 'nada'}`);
  }
}
for (const f of falhas) console.log(`  \x1b[31m✗\x1b[0m ${f}`);
if (falhas.length) process.exit(1);
console.log('  \x1b[32m✓\x1b[0m a tela cumpre os 5 momentos');
process.exit(0);
