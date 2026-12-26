/* RÉGUA DA PARIDADE DE SIMULAÇÃO — o cliente recusa nó que roda OUTRA versão do jogo?
 *
 * POR QUE ELA EXISTE. Em 11/09 os três nós rodavam uma imagem com o cliente fixado em
 * `alpha.206` enquanto o site servia `alpha.247`. O protocolo de snapshot era o mesmo, o
 * handshake passava, ninguém via erro — e servidor e cliente eram jogos diferentes
 * (relato do dono: "matei 3x o mesmo bot pra ele morrer"). O `CLIENT_REF` do Dockerfile
 * é manual, e "lembrar de subir" não é portão.
 *
 * Conserto medido aqui: o nó anuncia no `welcome` a versão do cliente que ele SIMULA
 * (`clientVersion`, lida de `public/js/version.js` da árvore clonada) e o cliente recusa
 * a entrada quando ela não é a dele.
 *
 * Cláusulas:
 *   P1 · `versaoCompativel` aceita igual e recusa diferente.
 *   P2 · versão ausente (nó anterior ao conserto) NÃO derruba ninguém — degrada.
 *   P3 · o caminho real de conexão NÃO tira ninguém da partida: `welcome` com versão alheia
 *        entra e marca `versaoDiferente` (decisão do dono, 13/10); com ?mpversao=1 recusa
 *        com `versao_incompativel` e fecha o socket.
 *   P4 · a UI tem mensagem própria para esse erro (não cai no genérico).
 *   P5 · o nó anuncia `clientVersion` no welcome e no /health.
 *   P6 · com `simHash` dos dois lados vale o código simulado, não o rótulo: versão diferente
 *        com o mesmo hash entra (release de menu não tira ninguém do MP), hash diferente é
 *        recusado mesmo com a versão igual, e nó sem hash cai na regra de versão.
 *
 * Mutação (no FONTE, não no teste): --mutante=aceita-tudo faz `versaoCompativel` devolver
 * sempre true → P1 e P3b têm de ficar vermelhas. --mutante=bloqueia volta a recusar por
 * padrão → P3b tem de ficar vermelha. --mutante=ignora-hash faz a regra
 * ignorar o `simHash` → P6 tem de ficar vermelha.
 *
 *   node tools/eval/mp-paridade-check.mjs [--mutante=aceita-tudo]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { codigoDaPagina } from './lib/codigo-da-pagina.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MUT = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
let falhas = 0;
const cobra = (ok, msg, extra = '') => {
  console.log(`  ${ok ? 'PASSA' : 'FALHA'} ${msg}${extra ? ` — ${extra}` : ''}`);
  if (!ok) falhas += 1;
};

// O jogo lê `location` no caminho do welcome (kill-switch ?mpversao=0): em node não existe.
globalThis.location = { search: '', hostname: 'localhost' };

const REDE_SRC = path.join(ROOT, 'public/js/nos-rede.js');
const NET_SRC = path.join(ROOT, 'public/js/net.js');
let redeFonte = fs.readFileSync(REDE_SRC, 'utf8');
let netFonte = fs.readFileSync(NET_SRC, 'utf8');
if (MUT === 'aceita-tudo') {
  const antes = redeFonte;
  redeFonte = redeFonte.replace(
    /export const versaoCompativel = \([^)]*\) => \{[\s\S]*?\n\};/,
    'export const versaoCompativel = () => true;',
  );
  if (redeFonte === antes) { console.error('mutante não encontrou versaoCompativel em nos-rede.js'); process.exit(1); }
}
if (MUT === 'bloqueia') {
  const antes = netFonte;
  netFonte = netFonte.replace(".get('mpversao') === '1'", ".get('mpversao') !== '0'");
  if (netFonte === antes) { console.error('mutante não encontrou o modo estrito em net.js'); process.exit(1); }
}
if (MUT === 'ignora-hash') {
  const antes = redeFonte;
  redeFonte = redeFonte.replace('if (simNo && nossoSim) return simNo === nossoSim;', '');
  if (redeFonte === antes) { console.error('mutante não encontrou a comparação de simHash em nos-rede.js'); process.exit(1); }
}
/* Os módulos mutados vivem AO LADO dos originais para que os imports relativos resolvam na
   árvore de verdade. O NetClient mutado aponta para a paridade mutada: testar só a função pura
   deixaria o caminho real do welcome medindo a regra original. */
const mutaParidade = MUT === 'aceita-tudo' || MUT === 'ignora-hash';
const redeAlvo = mutaParidade ? path.join(ROOT, `public/js/.nos-rede-mutante-${process.pid}.js`) : REDE_SRC;
const netAlvo = MUT ? path.join(ROOT, `public/js/.net-mutante-${process.pid}.js`) : NET_SRC;
if (mutaParidade) {
  const antes = netFonte;
  netFonte = netFonte.replace("from './nos-rede.js';", `from './${path.basename(redeAlvo)}';`);
  if (netFonte === antes) { console.error('mutante não encontrou o import de nos-rede.js em net.js'); process.exit(1); }
}
if (mutaParidade) fs.writeFileSync(redeAlvo, redeFonte);
if (MUT) fs.writeFileSync(netAlvo, netFonte);
let mod, netMod;
try {
  [mod, netMod] = await Promise.all([import(pathToFileURL(redeAlvo).href), import(pathToFileURL(netAlvo).href)]);
} finally {
  if (mutaParidade) fs.unlinkSync(redeAlvo);
  if (MUT) fs.unlinkSync(netAlvo);
}

const { VERSION } = await import(pathToFileURL(path.join(ROOT, 'public/js/version.js')).href);
const compativel = mod.versaoCompativel;

cobra(compativel(VERSION) === true && compativel('2.0.0-alpha.1') === false,
  'P1 · versaoCompativel aceita a nossa versão e recusa outra', `nossa=${VERSION}`);
cobra(compativel(undefined) === true && compativel('') === true,
  'P2 · nó sem clientVersion (anterior ao conserto) continua entrando');

/* P3 roda o `_conectar` de PRODUÇÃO com um transporte falso: sem browser e sem rede, mas
   é o código do jogo que decide entrar ou recusar. */
cobra(compativel('2.0.0-alpha.1', VERSION, 'aaaa', 'aaaa') === true
    && compativel(VERSION, VERSION, 'aaaa', 'bbbb') === false
    && compativel(VERSION, VERSION, null, 'aaaa') === true
    && compativel('2.0.0-alpha.1', VERSION, null, 'aaaa') === false,
  'P6 · simHash decide quando os dois lados têm; sem hash do nó vale a versão');

const transporteFalso = (versao, simHash) => {
  const tp = {
    fechado: false,
    protocolo: 'coro-snapshot-v8',
    abrir({ aberto, mensagem }) {
      aberto?.();
      setTimeout(() => mensagem(JSON.stringify({
        type: 'welcome', protocolVersion: 8, yourEnt: 1, yourTeam: 'E', map: 'praca_poderes',
        roster: [], clientVersion: versao, ...(simHash ? { simHash } : {}),
      }), false, 0), 0);
    },
    fechar() { tp.fechado = true; },
    enviar() {},
  };
  return tp;
};

const NetClient = netMod.NetClient || netMod.default;
async function tentar(versao, simHash, busca = '') {
  globalThis.location = { search: busca };
  const cli = new NetClient('ws://x/ws', { nome: 'r', room: 'r' });
  const tp = transporteFalso(versao, simHash);
  try {
    await cli._conectar(2000, () => tp);
    return { entrou: true, fechou: tp.fechado, diferente: cli.versaoDiferente };
  } catch (e) {
    return { entrou: false, erro: String(e.message || e), fechou: tp.fechado, detalhe: e.detalhe };
  }
}

if (typeof NetClient === 'function') {
  const igual = await tentar(VERSION);
  const outra = await tentar('2.0.0-alpha.1');
  cobra(igual.entrou === true, 'P3a · versão igual entra normalmente', igual.erro || '');
  cobra(outra.entrou === true && !outra.fechou && outra.diferente?.no === '2.0.0-alpha.1' && !igual.diferente,
    'P3b · versão diferente entra mesmo assim e fica marcada em versaoDiferente',
    `entrou=${outra.entrou} erro=${outra.erro || '-'} fechou=${outra.fechou}`);
  const estrito = await tentar('2.0.0-alpha.1', undefined, '?mpversao=1');
  cobra(estrito.entrou === false && /versao_incompativel/.test(estrito.erro || '') && estrito.fechou,
    'P3c · com ?mpversao=1 a versão diferente é recusada e o socket fecha',
    `entrou=${estrito.entrou} erro=${estrito.erro || '-'}`);
  /* P6 no caminho real: só mede quando esta árvore já tem SIM_HASH (o release grava). */
  const { SIM_HASH } = await import(pathToFileURL(path.join(ROOT, 'public/js/version.js')).href);
  if (SIM_HASH) {
    const mesmoSim = await tentar('2.0.0-alpha.1', SIM_HASH);
    const outroSim = await tentar(VERSION, '0000000000000000', '?mpversao=1');
    cobra(mesmoSim.entrou === true && !mesmoSim.diferente && outroSim.entrou === false && /versao_incompativel/.test(outroSim.erro || ''),
      'P6b · mesmo simHash entra sem marca; simHash diferente é detectado (recusado no modo estrito)',
      `mesmo=${mesmoSim.entrou} outro=${outroSim.entrou}`);
  } else {
    console.log('  NOTA P6b · version.js sem SIM_HASH; caminho real não medido');
  }
} else {
  cobra(false, 'P3 · net.js exporta NetClient', 'export não encontrado');
}

const main = codigoDaPagina();
cobra(/versao_incompativel/.test(main) && /outra vers[ãa]o do jogo/i.test(main),
  'P4 · a UI tem mensagem própria para versão incompatível');

const idx = path.resolve(ROOT, '../../../csbrasil-backend/worktrees/perf-jogabilidade/game/index.js');
if (fs.existsSync(idx)) {
  const server = fs.readFileSync(idx, 'utf8');
  cobra(/VERSION as CLIENT_VERSION/.test(server)
      && /welcome[\s\S]{0,400}clientVersion: CLIENT_VERSION/.test(server)
      && /\/health[\s\S]{0,900}clientVersion: CLIENT_VERSION/.test(server),
    'P5 · o nó anuncia clientVersion (welcome e /health) lendo version.js da árvore clonada');
} else {
  console.log('  NOTA P5 · backend não está ao lado desta árvore; cláusula não medida');
}

console.log(`\n${falhas ? 'VERMELHO' : 'VERDE'} — paridade de simulação cliente↔nó (${falhas} falha(s))`);
if (MUT && !falhas) { console.error(`RÉGUA CEGA: mutante '${MUT}' passou`); process.exit(1); }
if (MUT && falhas) { console.log(`mutante '${MUT}' reprovado como devia`); process.exit(0); }
process.exit(falhas ? 1 : 0);
