/* ============================================================================
   navmesh-check.mjs — A MALHA DE NAVEGACAO E O QUE O BOT PERCORRE.
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O Ferro Velho do Zé tinha DOIS waypoints com grau 0 (#16 em -30 ; 30,6 e #17 em
   -30 ; 34) e um componente inteiro de 13 nós que nenhuma rota atravessa. Os bots
   que entram ali NÃO CHEGAM: nearestWaypoint devolve um nó sem aresta, findPath
   devolve [fromIdx] (1 nó) e o bot fica parado.

   O QUE ELE MEDE (mundo real do jogo: mapas reais, Game real, node puro)
     NM1  nenhum waypoint com grau 0 — todo waypoint tem pelo menos uma ligação.
     NM2  o grafo é UM componente só — logo TODO par de waypoints tem rota. medido
          de duas formas: exaustiva (BFS no grafo) e por amostragem determinística
          do A* QUE O JOGO USA (findPath), porque o A* do Ferro Velho é heurístico
          e o da Piscina é BFS.
     NM3  todo waypoint é alcançável A PÉ a partir dos spawns (flood-fill com o
          _collide do próprio jogo, raio 0,38). Um waypoint que o corpo não alcança
          é armadilha: o bot pode escolhê-lo como destino e travar no lugar.
     NM4  cada célula alcançável pelo corpo está a até 6 m em linha reta de um
          waypoint. A distância não mede linha de visão nem percurso até o nó.

   O gate roda no mapa que REGRESSOU por padrão (ferro_velho) e em todos os mapas
   que usam a mesma regra de grade com o argumento "todos".

   Uso:  node tools/eval/navmesh-check.mjs [mapaId|todos]
         node tools/eval/navmesh-check.mjs ferro_velho --mutante=orfao
         node tools/eval/navmesh-check.mjs --self-test
         node tools/eval/navmesh-check.mjs --json=navmesh.json
   ============================================================================ */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const ARGS = process.argv.slice(2);
const MUTANTE = (ARGS.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
const SELF_TEST = ARGS.includes('--self-test');
const JSON_OUT = (ARGS.find((a) => a.startsWith('--json=')) || '').slice(7);
const ALVO = ARGS.find((a) => !a.startsWith('--')) || 'ferro_velho';

/* Mapas que constroem a malha com a MESMA regra (grade STEP, raio STEP*STEP*2.4).
   A lista é conferida contra o fonte no start: se um mapa novo passar a usar a regra
   e não estiver aqui, o gate AVISA (e falha) — lista que envelhece calada é pior que
   lista curta. */
const COM_REGRA = [
  'ferro_velho', 'escadao', 'praca_poderes', 'amazonia', 'lajes', 'piscina_treta', 'loja_h',
  'atacadao_treta', 'obras_prefeitura', 'parque_treta', 'upa_24h', 'posto_treta',
  'quebrada', 'mansao', 'corrego', 'velho_oeste', 'campomorro', 'penitenciaria',
];
const REGRA = /STEP ?\* ?STEP ?\* ?2\.4|STEP\*STEP\*2\.4/;
/* De qual arquivo vem o build de cada id. A conferência abaixo usa o REGISTRO
   (MAPS[id].build.name) como fonte da verdade e compara com esta tabela: se o
   arquivo aqui deixar de definir aquele build, a lista envelheceu e a régua avisa. */
const ARQUIVO_DO_MAPA = {
  ferro_velho: 'map_ferrovelho.js', escadao: 'map_escadao.js', praca_poderes: 'map_brasilia.js',
  amazonia: 'map_amazonia.js', lajes: 'map_lajes_authored.js', piscina_treta: 'map_piscina.js',
  loja_h: 'map_havan.js', atacadao_treta: 'map_atacadao.js', obras_prefeitura: 'map_obras.js',
  parque_treta: 'mapas/parque_treta/cena.js', upa_24h: 'mapas/upa_24h/cena.js', posto_treta: 'map_posto.js',
  quebrada: 'map_quebrada.js', mansao: 'map_mansao.js', corrego: 'map_corrego.js',
  velho_oeste: 'map_velho_oeste.js', campomorro: 'map_campomorro.js',
  penitenciaria: 'map_penitenciaria.js',
};
const MUTANTES = ['orfao', 'grade', 'poda', 'aresta'];
/* NM3 e NM4 sao EXIGIDOS so no mapa que este PR conserta. Medidos nos outros, mas
   nao exigidos: o flood-fill do NM3 nao sobe de nivel (degrau 0,30) e por isso acusa
   falso positivo em mapa de dois patamares, e o NM4 mede a caixa de limites (bounds),
   que em alguns mapas e maior que a area jogavel. Numero medido sem procedencia e
   opiniao (AGENTS.md, lei 2): a exigencia fica no mapa onde ela foi calibrada, e o
   numero dos outros mapas vai no corpo do PR como descoberta. */
const EXIGE_ESTRITOS = new Set(['ferro_velho']);
if (MUTANTE && !MUTANTES.includes(MUTANTE)) throw new Error(`mutante desconhecido: ${MUTANTE}`);

if (SELF_TEST) {
  for (const kind of ['', ...MUTANTES]) {
    const result = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'ferro_velho',
      ...(kind ? [`--mutante=${kind}`] : [])], { cwd: ROOT, encoding: 'utf8' });
    const saida = (result.stdout || '') + (result.stderr || '');
    if (!kind) {
      if (result.status !== 0) { console.error(saida.slice(-2000)); throw new Error('navmesh-check: o estado normal tem que ser VERDE'); }
      if (!saida.includes('NAVMESH-OK')) throw new Error(`navmesh-check: estado normal não imprimiu NAVMESH-OK\n${saida.slice(-1500)}`);
    } else {
      if (result.status === 0) { console.error(saida.slice(-2000)); throw new Error(`navmesh-check: o mutante ${kind} SOBREVIVEU (o gate não morde)`); }
      if (!saida.includes(`MUTANTE ${kind} REPROVADO`)) throw new Error(`navmesh-check: o mutante ${kind} não foi reconhecido\n${saida.slice(-1500)}`);
      const esperadas = { orfao: 'NM1,NM2', grade: 'NM4', poda: 'NM1,NM2,NM3', aresta: 'NM2' };
      const reprovadas = [...saida.matchAll(/^✗ (NM[1-4]) ferro_velho\b/gm)].map((m) => m[1]).join(',');
      if (reprovadas !== esperadas[kind]) {
        throw new Error(`navmesh-check: ${kind} reprovou ${reprovadas || '(nenhuma)'}; esperado ${esperadas[kind]}`);
      }
    }
    console.log(saida.trim());
  }
  console.log('NAVMESH SELF-TEST OK');
  process.exit(0);
}

/* ---- instrumentos: os MESMOS do jogo ---- */
const STEP_G = 0.25;    // passo da grade de andabilidade (map-check.mjs)
const R_BODY = 0.38;    // raio do corpo (_collide)
const DEGRAU = 0.30;    // desnível que o corpo sobe andando

const { MAPS, bootGame, initTextures } = await import('./harness.mjs');
const { FICHAS } = await import('../../public/js/mapas/indice.js');
const { withVisibleShotOccluders } = await import('../../public/js/shot_surfaces.js');

function isolarPar(adj) {
  for (let u = 0; u < adj.length; u++) {
    for (const v of adj[u]) {
      const candidata = adj.map((vizinhos) => vizinhos.filter((j) => j !== u && j !== v));
      candidata[u] = [v];
      candidata[v] = [u];
      if (candidata.every((vizinhos) => vizinhos.length > 0)) return candidata;
    }
  }
  throw new Error('MUTANTE NÃO APLICOU: nenhuma ligação isola um par sem criar órfão');
}

/* MUTANTE DE FONTE: a regra é reescrita no arquivo REAL do mapa e o módulo mutado
   é importado de um arquivo temporário (imports relativos reescritos para URL
   absoluta). Assim o mutante prova que a régua mede a FONTE, não uma cópia. */
async function fonteMutada(mut) {
  const arquivo = path.join(ROOT, 'public/js/map_ferrovelho.js');
  let src = fs.readFileSync(arquivo, 'utf8');
  const antes = src;
  const GRADE_EXATA = `  const grade = (inicio, passo, fim) => {
    const saida = [];
    for (let k = 0; ; k++) {
      const v = Math.round((inicio + k * passo) * 1e6) / 1e6;
      if (v > fim + 1e-9) break;
      saida.push(v);
    }
    return saida;
  };`;
  // volta a grade COM DERIVA de ponto flutuante (soma acumulada): o nó (-26,6 ; 34)
  // some, e com ele a única ligação da bolsa norte do beco oeste.
  const GRADE_DERIVA = `  const grade = (inicio, passo, fim) => {
    const saida = [];
    for (let v = inicio; v <= fim + 1e-9; v += passo) saida.push(v);
    return saida;
  };`;
  const desligaPoda = () => { src = src.replace('nodes = novos; adj = novaAdj;', 'void novos; void novaAdj;'); };
  if (mut === 'grade') {
    src = src.replace(GRADE_EXATA, GRADE_DERIVA);
    if (src === antes) throw new Error('MUTANTE NÃO APLICOU: grade exata não encontrada no fonte');
  }
  if (mut === 'poda') {
    const antesPoda = src;
    desligaPoda();
    if (src === antesPoda) throw new Error('MUTANTE NÃO APLICOU: poda do grafo não encontrada no fonte');
  }
  if (mut === 'aresta' || mut === 'orfao') {
    const ancora = 'nodes = novos; adj = novaAdj;';
    if (src.split(ancora).length !== 2) throw new Error('MUTANTE NÃO APLICOU: atribuição da poda não é única');
    const injecao = mut === 'orfao'
      ? 'nodes.push({ ...nodes[0] }); adj.push([]);'
      : `adj = (${isolarPar.toString()})(adj);`;
    src = src.replace(ancora, `${ancora} ${injecao}`);
  }
  src = src.replace(/from (['"])(\.\.?\/[^'"\n]+)\1/g,
    (all, q, spec) => `from ${q}${pathToFileURL(path.resolve(ROOT, 'public/js', spec)).href}${q}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'navmesh-mutante-'));
  const destino = path.join(dir, 'map_mutado.js');
  fs.writeFileSync(destino, src);
  const mod = await import(pathToFileURL(destino).href);
  return { mod, dir };
}

const resultado = { alvo: ALVO, mutante: MUTANTE || null, mapas: [] };
let falhou = false;
const relatar = (id, nome, ok, detalhe) => {
  if (!ok) falhou = true;
  console.log(`${ok ? '✓' : '✗'} ${nome} ${id}${detalhe ? ' — ' + detalhe : ''}`);
};

async function medir(id) {
  let mutacao = null;
  if (MUTANTE) {
    mutacao = await fonteMutada(MUTANTE);
    MAPS[id].build = withVisibleShotOccluders(mutacao.mod.buildFerroVelho);
  }
  const game = bootGame(id, { textures: initTextures(), ctf: true, bots: 0, seed: 12345 });
  const W = game.world;
  const nodes = W.waypoints?.nodes || [];
  const adj = W.waypoints?.adj || [];
  const n = nodes.length;
  const out = { id, nodes: n, arestas: 0, orfaos: [], grau1: 0, componentes: 0, tamanhos: [],
    paresSemRota: [], naoAlcancaveis: [], cobertura: null, nm1: false, nm2: false, nm3: false, nm4: false };

  if (!n || adj.length !== n) {
    out.erro = 'grafo ausente ou incompleto';
    if (mutacao) { fs.rmSync(mutacao.dir, { recursive: true, force: true }); }
    return out;
  }
  const grau = adj.map((a) => a.length);
  out.arestas = grau.reduce((a, d) => a + d, 0) / 2;
  out.orfaos = grau.map((d, i) => [d, i]).filter(([d]) => d === 0).map(([, i]) => i);
  out.grau1 = grau.filter((d) => d === 1).length;

  /* NM1 — nenhum waypoint com grau 0 */
  out.nm1 = out.orfaos.length === 0;
  out.orfaosDetalhe = out.orfaos.map((i) => ({ i, x: +nodes[i].x.toFixed(2), z: +nodes[i].z.toFixed(2) }));

  /* NM2 — componentes do grafo (todo par tem rota <=> um componente só) */
  const comp = new Int32Array(n).fill(-1);
  let nc = 0;
  const tamanhos = [];
  for (let s = 0; s < n; s++) {
    if (comp[s] >= 0) continue;
    const fila = [s]; comp[s] = nc; let c = 0;
    while (fila.length) {
      const u = fila.pop(); c++;
      for (const v of adj[u]) if (comp[v] < 0) { comp[v] = nc; fila.push(v); }
    }
    tamanhos.push(c); nc++;
  }
  out.componentes = nc;
  out.tamanhos = tamanhos.sort((a, b) => b - a);

  /* o A* DO JOGO (findPath) em uma amostra determinística: o grafo pode ser conexo e
     o A* do mapa ainda falhar. Passo múltiplo de propósito (cobre grafos com anel). */
  const amostras = [];
  for (let i = 0; i < n && amostras.length < 400; i++) amostras.push([i, (i * 7 + 3) % n]);
  for (let i = 0; i < 60 && amostras.length < 460; i++) {
    const a = (i * 37) % n, b = (i * 91 + 7) % n;
    if (a !== b) amostras.push([a, b]);
  }
  const semRota = [];
  for (const [a, b] of amostras) {
    if (a === b) continue;
    const p = W.findPath(a, b);
    if (!p.length || p[p.length - 1] !== b) semRota.push([a, b]);
  }
  out.paresSemRota = semRota;
  out.paresAmostrados = amostras.length;
  out.nm2 = nc === 1 && semRota.length === 0;

  /* NM3 — flood-fill com o _collide do jogo: o que o CORPO alcança a partir dos spawns */
  const B = W.bounds;
  const gh = W.groundHeightAt || (() => 0);
  const nGx = Math.ceil((B.maxX - B.minX) / STEP_G) + 1;
  const nGz = Math.ceil((B.maxZ - B.minZ) / STEP_G) + 1;
  const GX = (i) => B.minX + i * STEP_G, GZ = (j) => B.minZ + j * STEP_G;
  const gid = (i, j) => i * nGz + j;
  const andavelCache = new Int8Array(nGx * nGz).fill(-1);
  const andavel = (i, j) => {
    if (i < 0 || j < 0 || i >= nGx || j >= nGz) return false;
    const k = gid(i, j);
    if (andavelCache[k] < 0) {
      const x = GX(i), z = GZ(j), p = { x, y: gh(x, z), z };
      game._collide(p, R_BODY);
      andavelCache[k] = (Math.abs(p.x - x) < 1e-6 && Math.abs(p.z - z) < 1e-6) ? 1 : 0;
    }
    return andavelCache[k] === 1;
  };
  const alturaCache = new Float32Array(nGx * nGz).fill(NaN);
  const altura = (i, j) => {
    const k = gid(i, j);
    if (Number.isNaN(alturaCache[k])) alturaCache[k] = gh(GX(i), GZ(j));
    return alturaCache[k];
  };
  const alcancado = new Uint8Array(nGx * nGz);
  const fila = [];
  for (const s of Object.values(W.spawns || {}).flat()) {
    let i = Math.round((s.x - B.minX) / STEP_G), j = Math.round((s.z - B.minZ) / STEP_G);
    let ok = andavel(i, j);
    for (let rad = 1; rad <= 8 && !ok; rad++)
      for (let di = -rad; di <= rad && !ok; di++)
        for (let dj = -rad; dj <= rad && !ok; dj++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
          if (andavel(i + di, j + dj)) { i += di; j += dj; ok = true; }
        }
    if (!ok) continue;
    if (!alcancado[gid(i, j)]) { alcancado[gid(i, j)] = 1; fila.push(i, j); }
  }
  for (let h = 0; h < fila.length; h += 2) {
    const i = fila[h], j = fila[h + 1], y0 = altura(i, j);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= nGx || b >= nGz) continue;
      const k = gid(a, b);
      if (alcancado[k] || !andavel(a, b)) continue;
      if (Math.abs(altura(a, b) - y0) > DEGRAU) continue;
      alcancado[k] = 1; fila.push(a, b);
    }
  }
  const alcancavel = (x, z) => {
    const i = Math.round((x - B.minX) / STEP_G), j = Math.round((z - B.minZ) / STEP_G);
    if (i < 0 || j < 0 || i >= nGx || j >= nGz) return false;
    return !!alcancado[gid(i, j)];
  };
  out.naoAlcancaveis = nodes.map((nd, i) => ({ i, x: +nd.x.toFixed(2), z: +nd.z.toFixed(2) }))
    .filter((r) => !alcancavel(r.x, r.z));
  out.nm3 = EXIGE_ESTRITOS.has(id) ? out.naoAlcancaveis.length === 0 : null;

  /* NM4 — COBERTURA: nenhuma célula ANDÁVEL e alcançável fica sem waypoint por perto.
     O bolsão norte do beco oeste (-30 ; 34) era exatamente esse caso: alcançável a
     pé, e sem nenhum waypoint ligado ao pátio. */
  let semCobertura = 0;
  const RAIO_COBERTURA = 6.0;   // ~2 passos de grade (STEP=3,4)
  const BUCKET = RAIO_COBERTURA;
  const indice = new Map();
  const chaveBucket = (x, z) => `${Math.floor(x / BUCKET)},${Math.floor(z / BUCKET)}`;
  for (const nd of nodes) {
    const k = chaveBucket(nd.x, nd.z);
    if (!indice.has(k)) indice.set(k, []);
    indice.get(k).push(nd);
  }
  for (let i = 0; i < nGx; i++) for (let j = 0; j < nGz; j++) {
    if (!alcancado[gid(i, j)]) continue;
    const x = GX(i), z = GZ(j);
    const bx = Math.floor(x / BUCKET), bz = Math.floor(z / BUCKET);
    let perto = false;
    for (let dx = -1; dx <= 1 && !perto; dx++) for (let dz = -1; dz <= 1 && !perto; dz++) {
      const lista = indice.get(`${bx + dx},${bz + dz}`);
      if (!lista) continue;
      for (const nd of lista) {
        if (Math.hypot(nd.x - x, nd.z - z) <= RAIO_COBERTURA) { perto = true; break; }
      }
    }
    if (!perto) semCobertura++;
  }
  out.cobertura = { raio: RAIO_COBERTURA, celulasSemWaypoint: semCobertura };
  out.nm4 = EXIGE_ESTRITOS.has(id) ? semCobertura === 0 : null;

  if (mutacao) fs.rmSync(mutacao.dir, { recursive: true, force: true });
  return out;
}

/* confere a lista de mapas contra o fonte: lista que envelhece calada é pior que lista curta.
   O nome do build de cada mapa registrado diz de qual arquivo ele veio (o wrapper de
   occluders preserva o name), então a conferência é feita pelo REGISTRO e não por
   adivinhação de nome de arquivo. Arquivos com a regra que não estão no registro
   (map_piscinao_ramos.js é a Piscinão FORA do registro; map_json.js é o builder do
   mapa de JSON) são listados no relatório, não reprovados. */
const deriva = [];
const foraDoRegistro = [];
const candidatos = fs.readdirSync(path.join(ROOT, 'public/js')).filter((f) => /^map_.*\.js$/.test(f));
const arquivoDe = (id) => (FICHAS[id] ? `mapas/${id}/cena.js` : fonteDe(MAPS[id]?.build?.name || ''));
const fonteDe = (nome) => candidatos.find((f) => {
  const src = fs.readFileSync(path.join(ROOT, 'public/js', f), 'utf8');
  return new RegExp(`export (async )?function ${nome}\\b`).test(src);
});
for (const id of Object.keys(MAPS)) {
  const achado = arquivoDe(id);
  if (!achado) continue;
  const src = fs.readFileSync(path.join(ROOT, 'public/js', achado), 'utf8');
  if (!REGRA.test(src)) continue;
  if (!COM_REGRA.includes(id)) deriva.push(`${id} (${achado})`);
}
/* a tabela de arquivos tem que continuar batendo com o registro */
for (const id of COM_REGRA) {
  const achado = arquivoDe(id);
  if (!achado) { deriva.push(`${id}: build ${MAPS[id]?.build?.name || ''} não encontrado em public/js`); continue; }
  if (achado !== ARQUIVO_DO_MAPA[id]) deriva.push(`${id}: tabela diz ${ARQUIVO_DO_MAPA[id]} e o registro diz ${achado}`);
}
for (const arquivo of fs.readdirSync(path.join(ROOT, 'public/js'))) {
  if (!/^map_.*\.js$/.test(arquivo)) continue;
  const src = fs.readFileSync(path.join(ROOT, 'public/js', arquivo), 'utf8');
  if (!REGRA.test(src)) continue;
  const registrado = Object.keys(MAPS).some((id) => {
    const nome = MAPS[id].build?.name || '';
    return new RegExp(`export (async )?function ${nome}\\b`).test(src);
  });
  if (!registrado) foraDoRegistro.push(arquivo);
}
if (deriva.length) {
  console.error(`navmesh-check: mapa(s) REGISTRADO(S) com a regra STEP*STEP*2.4 fora da lista: ${deriva.join(', ')} — acrescente o id`);
  process.exit(1);
}
if (foraDoRegistro.length) console.log(`· fora do registro, com a mesma regra (nao conferidos aqui): ${foraDoRegistro.join(', ')}`);

const alvos = ALVO === 'todos' ? COM_REGRA : [ALVO];
for (const id of alvos) {
  if (!MAPS[id]) { console.error(`mapa desconhecido: ${id}`); process.exit(1); }
  const r = await medir(id);
  resultado.mapas.push(r);
  if (r.erro) { console.error(`✗ ${id} — ${r.erro}`); falhou = true; continue; }
  relatar(id, 'NM1', r.nm1, `orfaos: ${r.orfaos.length}${r.orfaosDetalhe && r.orfaosDetalhe.length ? ' ' + JSON.stringify(r.orfaosDetalhe) : ''}`);
  relatar(id, 'NM2', r.nm2, `componentes: ${r.componentes} (${r.tamanhos.join('/')}) · pares sem rota: ${r.paresSemRota.length}/${r.paresAmostrados}`);
  if (r.nm3 === null) console.log(`· NM3 ${id} (medido, nao exigido aqui): waypoints que o corpo nao alcanca: ${r.naoAlcancaveis.length}`);
  else relatar(id, 'NM3', r.nm3, `waypoints que o corpo nao alcanca: ${r.naoAlcancaveis.length}`);
  if (r.nm4 === null) console.log(`· NM4 ${id} (medido, nao exigido aqui): celulas andaveis sem waypoint em 6 m: ${r.cobertura ? r.cobertura.celulasSemWaypoint : 'n/a'}`);
  else relatar(id, 'NM4', r.nm4, `celulas andaveis sem waypoint em 6 m: ${r.cobertura.celulasSemWaypoint}`);
  console.log(`  · ${r.nodes} waypoints · ${r.arestas} ligacoes · ${r.grau1} com grau 1`);
}

if (JSON_OUT) fs.writeFileSync(path.resolve(ROOT, JSON_OUT), JSON.stringify(resultado, null, 2) + '\n');
if (falhou) {
  console.error(`NAVMESH FALHA${MUTANTE ? ' (mutante ' + MUTANTE + ')' : ''}`);
  if (MUTANTE) console.error(`MUTANTE ${MUTANTE} REPROVADO`);
  process.exitCode = 1;
} else if (MUTANTE) {
  console.error(`MUTANTE ${MUTANTE} sobreviveu: o gate nao morde`);
  process.exitCode = 1;
} else {
  console.log('NAVMESH-OK');
}
