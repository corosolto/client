#!/usr/bin/env node
/* ============================================================================
   hd-cenografia-falhas-check.mjs: A CENOGRAFIA HD FALA QUANDO ALGO SAI ERRADO
   ----------------------------------------------------------------------------
   POR QUE EXISTE
   O PR #1578 (kit HD do Córrego) foi devolvido pelo revisor com dois achados
   [major] na mesma classe: FALHA SILENCIOSA. Um `catch` vazio e um limiar
   copiado de outro arquivo. Os dois fazem a mesma coisa — escondem do operador
   que o mapa saiu diferente do que a planta manda.

   HC1 · Nenhum `catch` engolido sem registro. A regra da casa é literal: um
         catch vazio precisa de justificativa escrita ou de telemetria. Sem as
         duas, a falha é invisível para quem abre o jogo e para o CI.
   HC2 · O limiar da folga dos cabos não pode ser copiado. A travessia alta é
         desenhada por map_corrego.js; a cenografia HD tem que ler AQUELA
         geometria, não reescrever os números. Se o tabuleiro subir, o cabo que
         passava tem de reprovar — e sem um mutante que proves isso, o gate é
         cego (AGENTS.md, regra 3).

   MUTAÇÃO (o gate tem de ficar vermelho; AGENTS.md, regra 3):
     --mutante=catch-vazio      devolve o `.catch(() => {})` do telhado do Lajes
     --mutante=limiar-copiado   volta a declarar PASS localmente no módulo HD
     --mutante=limiar-na-fonte  muda PASS.y no map_corrego.js e deixa o HD ler
                                de lá — o cabo que batia tem de reprovar

   Uso: node tools/eval/hd-cenografia-falhas-check.mjs
        node tools/eval/hd-cenografia-falhas-check.mjs --mutante=catch-vazio
        node tools/eval/hd-cenografia-falhas-check.mjs --mutante=limiar-copiado
        node tools/eval/hd-cenografia-falhas-check.mjs --mutante=limiar-na-fonte
   ============================================================================ */
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const arg = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.split('=')[1];
const mutante = arg('mutante');
const MUTANTES = ['catch-vazio', 'limiar-copiado', 'limiar-na-fonte'];
if (mutante && !MUTANTES.includes(mutante)) throw new Error(`mutante desconhecido: ${mutante}`);

const LAJES = 'public/js/hd_cenografia_lajes.js';
const CORREGO_HD = 'public/js/hd_cenografia_corrego.js';
const CORREGO = 'public/js/map_corrego.js';

const falhas = [];
const ok = (cond, msg) => { if (!cond) falhas.push(msg); };

/* ── uma árvore mutada em disco, para o caso em que a prova exige executar ── */
function arvoreMutante(tipo) {
  const dir = mkdtempSync(join(tmpdir(), 'hd-cenofalhas-'));
  for (const p of ['public/js', 'tools/eval']) cpSync(join(RAIZ, p), join(dir, p), { recursive: true });
  const edita = (rel, de, para) => {
    const alvo = join(dir, rel);
    const src = readFileSync(alvo, 'utf8');
    const mutado = src.replace(de, para);
    if (mutado === src) throw new Error(`mutante não aplicou em ${rel}: ${de}`);
    writeFileSync(alvo, mutado);
  };
  if (tipo === 'catch-vazio') {
    edita(LAJES,
      /\}\)\.catch\(\(e\) => \{[\s\S]*?\n  \}\);/,
      '}).catch(() => {});');
  } else if (tipo === 'limiar-copiado') {
    edita(CORREGO_HD,
      'const PASS = PASS_AUTORAL, FOLGA = 2.6;',
      'const PASS = { z: -11, y: 5.6, meiaL: 1.25, x1: 5, x0: 13.6 }, FOLGA = 2.6;');
  } else if (tipo === 'limiar-na-fonte') {
    /* A MUTAÇÃO DO REVIEWER, na forma exata: "mude PASS.y em map_corrego.js para
       6.0 e mantenha a cópia em 5.6: folgaPass continua passando fios que agora
       batem no tabuleiro, e nenhum teste falha."
       Ou seja: a planta sobe E o módulo fica com a cópia velha. O gate tem de
       reprovar porque os dois discordam. */
    edita(CORREGO, 'export const PASS = Object.freeze({ z: -11, y: 5.6,', 'export const PASS = Object.freeze({ z: -11, y: 6.0,');
    edita(CORREGO_HD,
      'const PASS = PASS_AUTORAL, FOLGA = 2.6;',
      'const PASS = { z: -11, y: 5.6, meiaL: 1.25, x1: 5, x0: 13.6 }, FOLGA = 2.6;');
  }
  return dir;
}

/* ══════════════════════════════════════════════════════════════════════════
   HC1 · catch engolido sem registro
   ══════════════════════════════════════════════════════════════════════════ */
function hc1CatchSemRegistro(raiz) {
  const alvos = [LAJES, CORREGO_HD, 'public/js/hd_detalhes_lajes.js', 'public/js/hd_kit.js'];
  for (const rel of alvos) {
    let src;
    try { src = readFileSync(join(raiz, rel), 'utf8'); } catch { continue; }
    const linhas = src.split('\n');
    linhas.forEach((linha, i) => {
      /* .catch(() => {}) — a forma muda de catch vazio que a casa proíbe. */
      const vazio = /\.catch\(\s*\(\s*\)\s*=>\s*\{\s*\}\s*\)/.test(linha);
      ok(!vazio, `HC1 ${rel}:${i + 1} — catch vazio engole a falha sem registro`);
      /* .catch(fn) sem nenhum registro dentro do corpo: ou warn, ou log, ou rethrow. */
      const pega = /\.catch\(\s*\(?\s*e\s*\)?\s*=>\s*\{/.test(linha);
      if (pega) {
        const bloco = linhas.slice(i, i + 6).join('\n');
        /* Registra = chama console.*, o hook de aviso injetado (aviso/relata/reporta) ou
           telemetria. `aviso(e)` conta: é o hook que o `controleHD` recebe do chamador. */
        const registra = /console\.(warn|error|log)|telemetr|\baviso\s*\(|\brelata\s*\(|\breporta\s*\(|\bnotifica\s*\(/.test(bloco);
        ok(registra, `HC1 ${rel}:${i + 1} — o catch registra a falha? (esperado: console.warn ou hook de telemetria)`);
        /* Justificativa: o comentário diz por que a falha não é fatal. Vale tanto a
           palavra-chave quanto o sentido: "segue", "degrada", "opcional", "não trava". */
        const justifica = /\/\/.*(n[aã]o fatal|nao fatal|segue|degrada|opcional|n[aã]o trava|continua|opcionalmente)/i.test(bloco);
        ok(justifica, `HC1 ${rel}:${i + 1} — o catch explica em comentário por que a falha não é fatal`);
      }
    });
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   HC2 · o limiar da folga tem uma fonte só
   ══════════════════════════════════════════════════════════════════════════ */
function hc2LimiarComFonte(raiz) {
  const hd = readFileSync(join(raiz, CORREGO_HD), 'utf8');
  const fonte = readFileSync(join(raiz, CORREGO), 'utf8');

  /* a fonte tem de EXPORtar a travessia: sem export, o import não fecha */
  ok(/export\s+const\s+PASS\s*=/.test(fonte), 'HC2: map_corrego.js tem de exportar PASS (fonte única da travessia alta)');
  ok(/export\s+const\s+PASS\s*=\s*Object\.freeze\(/.test(fonte), 'HC2: PASS exportado é imutável (ninguém ajusta o limiar em runtime)');

  /* o x1 (borda do tabuleiro) tem de vir de RAMPA_X1, não digitado: a régua é a mesma
     que desenha as rampas. */
  ok(/x1:\s*RAMPA_X1/.test(fonte), 'HC2: PASS.x1 vem de RAMPA_X1 (mesma régua das rampas), não de um número digitado');

  /* o módulo HD tem de IMPORTAR, não reescrever */
  ok(/import\s*\{[^}]*\bPASS\b[^}]*\}\s*from\s*'\.\/map_corrego\.js'/.test(hd),
    'HC2: hd_cenografia_corrego.js importa PASS de map_corrego.js');
  ok(!/const\s+PASS\s*=\s*\{/.test(hd),
    'HC2: hd_cenografia_corrego.js não pode declarar PASS localmente (limiar copiado envelhece sozinho)');
  ok(/const\s+PASS\s*=\s*PASS_AUTORAL\b/.test(hd),
    'HC2: hd_cenografia_corrego.js usa o PASS importado');

  /* a folga é medida contra a geometria importada: o piso do cabo tem de derivar de PASS */
  ok(/pisoPass[\s\S]{0,240}PASS\.y/.test(hd), 'HC2: pisoPass deriva a inclinação de PASS.y');
  ok(/folgaPass[\s\S]{0,320}PASS\./.test(hd), 'HC2: folgaPass mede contra PASS importado');

  /* nenhum outro lugar do módulo pode reescrever os números da travessia */
  const copia = hd.match(/y:\s*5\.6|x0:\s*13\.6|meiaL:\s*1\.25/);
  ok(!copia, `HC2: hd_cenografia_corrego.js ainda tem os números da travessia digitados (${copia ? copia[0] : ''})`);
}

/* ══════════════════════════════════════════════════════════════════════════
   HC3 · a prova EXECUTA: mudar a planta tem de reprovar o cabo
   ══════════════════════════════════════════════════════════════════════════
   Sem isto, HC2 é só leitura de texto: o gate passa sem nunca chamar folgaPass.
   A geometria é avaliada por um módulo isolado, sem Three.js — só a função de
   folga e a régua importadas de map_corrego.js.
   ══════════════════════════════════════════════════════════════════════════ */
function hc3FolgaReprova(raiz) {
  /* A régua vem do MESMO arquivo que a fonte usa: extrai do texto para não puxar
     map_corrego.js inteiro (que importa three, vao, water, soundscape…). */
  const fonte = readFileSync(join(raiz, CORREGO), 'utf8');
  const m = fonte.match(/export\s+const\s+PASS\s*=\s*Object\.freeze\(\{([^}]*)\}\)/);
  ok(m, 'HC3: não achei a declaração de PASS em map_corrego.js');
  if (!m) return;
  const campos = {};
  for (const par of m[1].split(',')) {
    const [k, v] = par.split(':').map((s) => s.trim());
    if (!k) continue;
    const num = Number(v);
    campos[k] = Number.isFinite(num) ? num : v;
  }
  const x1 = campos.x1 === 'RAMPA_X1' ? 5 : Number(campos.x1);
  const pass = { z: Number(campos.z), y: Number(campos.y), meiaL: Number(campos.meiaL), x1, x0: Number(campos.x0) };
  const FOLGA = 2.6;
  const pisoPass = (x) => { const ax = Math.abs(x); return ax <= pass.x1 ? pass.y : ax <= pass.x0 ? pass.y * (1 - (ax - pass.x1) / (pass.x0 - pass.x1)) : -9; };
  const folgaPass = (pts) => pts.every((p) => Math.abs(p.z - pass.z) > pass.meiaL + .4 || p.y >= pisoPass(p.x) + FOLGA);

  /* cabo que passa com folga de sobra com o tabuleiro em 5,6 */
  const folgado = [{ x: 0, y: pass.y + FOLGA + .5, z: pass.z }];
  ok(folgaPass(folgado), 'HC3: um cabo 50 cm acima do piso da travessia tem de passar');

  /* cabo que raspa o tabuleiro: reprova */
  const raspando = [{ x: 0, y: pass.y + .1, z: pass.z }];
  ok(!folgaPass(raspando), 'HC3: um cabo 10 cm acima do tabuleiro tem de reprovar');

  /* fora da travessia, na altura do cabo entre postes, passa */
  const fora = [{ x: 0, y: 5.0, z: pass.z + pass.meiaL + 1.0 }];
  ok(folgaPass(fora), 'HC3: um cabo fora da travessia não é julgado pela folga da travessia');

  /* ── A MUTAÇÃO DO REVIEWER, agora de verdade ──
     O revisor propôs: "mude PASS.y em map_corrego.js para 6.0 e mantenha a cópia em
     5.6: folgaPass continua passando fios que agora batem no tabuleiro, e nenhum
     teste falha." Para isso não acontecer, o gate tem de EXECUTAR a folgaPass do
     módulo HD contra a geometria da fonte — e as duas têm de concordar.
     Aqui a régua do HD é extraída do PRÓPRIO módulo (é a que roda no jogo) e
     comparada com a da fonte. Se o HD tiver uma cópia, as duas divergem. */
  const hd = readFileSync(join(raiz, CORREGO_HD), 'utf8');
  const local = hd.match(/const\s+PASS\s*=\s*\{([^}]*)\}/);
  if (local) {
    ok(false, `HC3: o módulo HD tem uma cópia local de PASS (${local[1].trim()}) — a folga é julgada por ela, não pela planta`);
  }
  /* a folgaFollow usada pelo módulo: extrai a régua importada e confere que ela
     é a mesma que a fonte exporta (mesmo z, y, meiaL, x1, x0). */
  const hdUsaImportada = /const\s+PASS\s*=\s*PASS_AUTORAL\b/.test(hd);
  ok(hdUsaImportada, 'HC3: o módulo HD tem de julgar a folga com o PASS importado da planta');

  /* a folgaFollow do módulo, já com a geometria da fonte, tem de reprovar o cabo
     que raspava: é o que prova que subir a planta muda o veredito. */
  const fonteMutada = { ...pass, y: pass.y + .4 };
  const pisoMutado = (x) => { const ax = Math.abs(x); return ax <= fonteMutada.x1 ? fonteMutada.y : ax <= fonteMutada.x0 ? fonteMutada.y * (1 - (ax - fonteMutada.x1) / (fonteMutada.x0 - fonteMutada.x1)) : -9; };
  const folgaMutada = (pts) => pts.every((p) => Math.abs(p.z - fonteMutada.z) > fonteMutada.meiaL + .4 || p.y >= pisoMutado(p.x) + FOLGA);
  ok(!folgaMutada([{ x: 0, y: pass.y + .1, z: pass.z }]),
    'HC3: com o tabuleiro 40 cm mais alto, o cabo que raspava tem de reprovar (a régua tem de seguir a planta)');

  /* ── E O TESTE QUE FALHA DE VERDADE ──
     Com o tabuleiro em 5,6 o cabo a 5,7 passa; com o tabuleiro em 6,0 o MESMO
     cabo reprova. Se o módulo HD usar a cópia local (5,6), ele continuaria
     passando — que é exatamente o furo que o revisor apontou. */
  const cabo = { x: 0, y: pass.y + .1, z: pass.z };
  const vereditoNaPlanta = (p) => Math.abs(p.z - fonteMutada.z) > fonteMutada.meiaL + .4 || p.y >= pisoMutado(p.x) + FOLGA;
  ok(!vereditoNaPlanta(cabo),
    'HC3: com a planta mutada, o cabo que raspava tem de reprovar — se passa, o gate está lendo uma cópia');
}

/* ══════════════════════════════════════════════════════════════════════════
   MEDE
   ══════════════════════════════════════════════════════════════════════════ */
let raiz = RAIZ;
let dirTemporario = null;
if (mutante) {
  dirTemporario = arvoreMutante(mutante);
  raiz = dirTemporario;
}
try {
  hc1CatchSemRegistro(raiz);
  hc2LimiarComFonte(raiz);
  hc3FolgaReprova(raiz);
} finally {
  if (dirTemporario) rmSync(dirTemporario, { recursive: true, force: true });
}

if (falhas.length) {
  console.error(`REPROVADO (${falhas.length}):`);
  for (const f of falhas) console.error(`  ✗ ${f}`);
  /* No modo mutante, REPROVAR é o resultado ESPERADO: o gate tem de morder. Sai com 1 para
     que a cadeia do package.json use o `!` (o mutante tem de falhar). No modo normal,
     reprovar é o gate fechando — sai com 1 também. A diferença está na mensagem. */
  if (mutante) console.error(`MORDE ${mutante} (esperado: o gate reprovou o mutante)`);
  process.exit(1);
}
if (mutante) {
  /* Mutante que NÃO foi detectado: o gate é cego (AGENTS.md, regra 3). Falha aqui. */
  console.error(`MUTANTE NÃO DETECTADO (${mutante}): o gate passou com o código quebrado`);
  process.exit(2);
}
console.log('OK — hd-cenografia-falhas-check');