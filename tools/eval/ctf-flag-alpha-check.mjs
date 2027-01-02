/* ctf-flag-alpha-check.mjs — O DESFIADO DA BANDEIRA CTF É RECORTE, NÃO PIXEL PRETO.
   ============================================================================
   DEFEITO DA BASE (DEF-BANDEIRA-CTF-DESFIADO, achado da UPA em 12/12):
   os recortes transparentes do desfiado das bandeiras de objetivo do CTF
   aparecem pretos, porque o material do pano é opaco. `_makeCtfFlagTex` e
   `pintaPano` furam a ponta do pano com `clearRect` (alpha 0, RGB 0); o
   `MeshBasicMaterial` de `_initCTF` nasce sem `transparent` e sem
   `alphaTest`, então o alpha é ignorado e o preto do buraco é desenhado.

   O QUE MEDE (executa o código de produção no arnês, sem navegador):
     grava as operações 2D do canvas da bandeira (fillRect/clearRect) para
     contar os texels que o desfiado de fato furou; para cada bandeira
     instanciada pelo Game real, confere se o material descarta ou mistura
     esses texels. Texels furados x material que ignora alpha = pixels pretos
     que o jogador vê.

   CLÁUSULAS
     CTF-F1  toda bandeira CTF instanciada respeita o alpha da textura
             (`transparent: true` ou `0 < alphaTest <= 0.5`, o valor que o pano
             entrega; corte maior só jogaria fora texel legítimo); texels pretos = 0.
     CTF-F2  o desfiado continua existindo: pano neutro e os cinco brasões
             têm texels transparentes na ponta (> 0) — consertar não pode ser
             apagar o recorte.
     CTF-F3  objetivo CTF preservado: todas as bandeiras do mapa, geometria
             1,7 x 1,05 (6x3), DoubleSide, opacidade 1, cor neutra 0xaaaaaa,
             alvo da rodada = nº de bandeiras.

   PROVA NEGATIVA (mutação na FONTE, não no material vivo)
     node tools/eval/ctf-flag-alpha-mutate.mjs
     reescreve public/js/game.js sem o `alphaTest: 0.5` do pano, roda esta régua
     com --game-module e exige VERMELHO com texels pretos > 0 em todo mapa.

   Uso: node tools/eval/ctf-flag-alpha-check.mjs [--game-module=<game.js mutado>]
   ============================================================================ */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const option = (n) => process.argv.find((a) => a.startsWith(n + '='))?.slice(n.length + 1);
const gameFile = path.resolve(option('--game-module') || path.join(ROOT, 'public/js/game.js'));

import { comMapa, THREE, MAPS, PCHAR, initTextures, renderer, sfx, seedRandom } from './harness.mjs';
const { Game: Regra } = await import(pathToFileURL(gameFile));
const Game = comMapa(Regra);

/* Boot igual ao bootGame do harness com as opções desta régua (cópia mínima para aceitar --game-module). */
function bootGame(mapId, textures) {
  seedRandom(4242);
  const g = new Game({
    renderer, textures, sfx, settings: { bots: 0, quality: 'low', difficulty: 'normal', sens: 1 },
    playerCharId: PCHAR, playerTeam: 'E', playerFaction: 'E', enemyFaction: 'B',
    nickname: 'SIM', mapId, ctf: true, testMode: true, onQuit() {}, onMatchEnd() {},
  });
  g._ensureDolly = () => {};
  g.killsToWin = Infinity;
  g.start ? g.start() : g._startRound();
  g.scene.updateMatrixWorld(true);
  g.world.root.updateMatrixWorld(true);
  return g;
}

/* Gravador mínimo do canvas 2D: só o que decide alpha (fillRect/clearRect).
   O pano é 256x160 (neutro) ou 512x320 (brasões); as demais texturas passam
   direto pelo stub do arnês. */
const DIM_BANDEIRA = new Set(['256x160', '512x320']);
const registros = new WeakMap();
const criarOriginal = globalThis.document.createElement;
globalThis.document.createElement = (tag) => {
  const el = criarOriginal(tag);
  if (String(tag).toLowerCase() !== 'canvas') return el;
  const getOriginal = el.getContext;
  el.getContext = (tipo) => {
    const ctx = getOriginal.call(el, tipo);
    if (tipo !== '2d' || registros.has(el)) return ctx;
    const W = el.width | 0, H = el.height | 0;
    if (!DIM_BANDEIRA.has(`${W}x${H}`)) return ctx;
    const alfa = new Uint8Array(W * H);   // 0 = transparente, 1 = pintado
    let clearChamadas = 0;
    const pinta = (x, y, w, h, v) => {
      const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(W, Math.ceil(x + w)), y1 = Math.min(H, Math.ceil(y + h));
      for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
        const cx = px + 0.5, cy = py + 0.5;
        if (cx >= x && cx < x + w && cy >= y && cy < y + h) alfa[py * W + px] = v;
      }
    };
    registros.set(el, { W, H, alfa, get clearChamadas() { return clearChamadas; } });
    const operacoes = {
      fillRect(x, y, w, h) { pinta(x, y, w, h, 1); return ctx.fillRect(x, y, w, h); },
      clearRect(x, y, w, h) { clearChamadas++; pinta(x, y, w, h, 0); return ctx.clearRect(x, y, w, h); },
    };
    return new Proxy(ctx, {
      get(t, k) {
        if (Object.hasOwn(operacoes, k)) return operacoes[k];
        const v = t[k];
        return typeof v === 'function' ? v.bind(t) : v;
      },
      set(t, k, v) { t[k] = v; return true; },
    });
  };
  return el;
};

function texelsFurados(canvas) {
  const r = canvas && registros.get(canvas);
  if (!r) return null;
  const inicioPonta = Math.floor(r.W * 0.95);
  let ponta = 0;
  for (let y = 0; y < r.H; y++) for (let x = 0; x < r.W; x++) {
    if (r.alfa[y * r.W + x] === 0 && x >= inicioPonta) ponta++;
  }
  return { ponta, chamadas: r.clearChamadas, W: r.W, H: r.H };
}

const falhas = [];
const linhas = [];
const textures = initTextures();
const MAPAS = ['upa_24h', 'praca_poderes'];

for (const id of MAPAS) {
  if (!MAPS[id]) { falhas.push(`CTF-F0 mapa ausente no registro: ${id}`); continue; }
  let g;
  try { g = bootGame(id, textures); }
  catch (e) { falhas.push(`CTF-F0 ${id}: bootGame falhou: ${e.message}`); continue; }
  const pts = g.ctfPts || [];
  const declaradas = (g.world.ctfPoints || []).length || pts.length;
  if (!pts.length) falhas.push(`CTF-F3 ${id}: nenhuma bandeira instanciada`);

  let texels = 0, pretos = 0, afetadas = 0, preservadas = 0, lido = '';
  for (const pt of pts) {
    const flag = pt.flag, mat = flag && flag.material;
    if (!flag || !mat) { falhas.push(`CTF-F3 ${id}/${pt.id}: bandeira sem flag/material`); continue; }
    const geo = flag.geometry, pr = geo && geo.parameters;
    const geoOk = geo && geo.type === 'PlaneGeometry' && pr && pr.width === 1.7 && pr.height === 1.05
      && pr.widthSegments === 6 && pr.heightSegments === 3;
    const matOk = mat.side === THREE.DoubleSide && mat.opacity === 1;
    const corOk = mat.color.getHex() === 0xaaaaaa;
    if (!geoOk || !matOk || !corOk)
      falhas.push(`CTF-F3 ${id}/${pt.id}: pano mudou (geo=${geo && geo.type} ${pr && pr.width}x${pr && pr.height} ${pr && pr.widthSegments}x${pr && pr.heightSegments} side=${mat.side} opacidade=${mat.opacity} cor=#${mat.color.getHexString()})`);
    else preservadas++;

    const canvas = mat.map && (mat.map._canvas || mat.map.image);
    const t = texelsFurados(canvas);
    if (!t) { falhas.push(`CTF-F2 ${id}/${pt.id}: canvas do pano sem gravação de produção (instrumento envelheceu?)`); continue; }
    if (t.chamadas === 0 || t.ponta === 0)
      falhas.push(`CTF-F2 ${id}/${pt.id}: desfiado sem recorte transparente na ponta (chamadas=${t.chamadas}, texels=${t.ponta})`);
    texels += t.ponta;

    const respeitaAlpha = mat.transparent === true || (mat.alphaTest > 0 && mat.alphaTest <= 0.5);
    if (!respeitaAlpha) { afetadas++; pretos += t.ponta; lido ||= `transparent=${mat.transparent} alphaTest=${mat.alphaTest}`; }
  }

  if (g.capsToWin !== pts.length)
    falhas.push(`CTF-F3 ${id}: alvo da rodada = ${g.capsToWin}, mas o mapa tem ${pts.length} bandeiras`);
  if (declaradas !== pts.length)
    falhas.push(`CTF-F3 ${id}: mapa declara ${declaradas} bandeiras e o jogo instanciou ${pts.length}`);
  if (afetadas > 0)
    falhas.push(`CTF-F1 ${id}: ${afetadas}/${pts.length} bandeiras com material opaco desenham ${pretos} texels pretos no desfiado (${lido})`);

  linhas.push(`${id.padEnd(14)} bandeiras=${pts.length}  preservadas=${preservadas}  texels_desfiado=${texels}  opacas=${afetadas}  texels_pretos=${pretos}`);
  g.dispose && g.dispose();
}

/* CTF-F2 (continuação): o pano neutro e cada brasão de facção ainda furam a ponta. */
const B = await import('../../public/js/brasoes.js');
const furosBrasao = [];
for (const f of B.FACCOES_COM_BRASAO) {
  const tex = B.bandeiraTextura(f);
  const t = tex && texelsFurados(tex.image);
  if (!t || t.chamadas === 0 || t.ponta === 0) {
    falhas.push(`CTF-F2 brasão ${f}: desfiado sem recorte transparente (chamadas=${t && t.chamadas}, texels=${t && t.ponta})`);
    furosBrasao.push(`${f}:?`);
  } else furosBrasao.push(`${f}:${t.ponta}`);
}

console.log('┌─ CTF-FLAG-ALPHA-CHECK — recorte do desfiado da bandeira CTF' + (gameFile === path.join(ROOT, 'public/js/game.js') ? '' : ` (game-module: ${path.relative(ROOT, gameFile)})`));
for (const l of linhas) console.log('│ ' + l);
console.log('│ brasões com recorte (texels): ' + furosBrasao.join('  '));
console.log('└─');
if (falhas.length) {
  console.log('\nVERMELHO (' + falhas.length + '):');
  for (const f of falhas) console.log('  ✗ ' + f);
  process.exit(1);
}
console.log('\nVERDE — desfiado lido como recorte (0 texels pretos), brasões íntegros, objetivo CTF preservado.');
