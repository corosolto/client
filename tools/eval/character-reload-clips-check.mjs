#!/usr/bin/env node
/* ============================================================================
 * character-reload-clips-check.mjs — CONTRATO DE RECARGA DA FAMÍLIA INTEIRA
 * ----------------------------------------------------------------------------
 * O QUE ESTE PORTÃO FECHA
 *   O runtime 3P escolhe o clipe de recarga pelo TIPO DE ARMA, não pelo
 *   personagem (public/js/glbchars.js, `_startReloadClip`):
 *       arma de 2 mãos  -> reload_rifle
 *       arma de 1 mão   -> reload_pistol   (pistol, deagle, revolver38; a faca é do outro lado)
 *   Ou seja: TODO personagem do elenco pode receber uma pistola e vai pedir
 *   `reload_pistol`. Se o pacote do Studio não trouxer esse clipe, a recarga
 *   acontece sem o clipe de braco do corpo.
 *
 *   Em 18/12/2026 a varredura dos 33 pacotes fixados mediu: 32 com
 *   reload_rifle E reload_pistol; o `nanica` sem reload_pistol — o ÚNICO da
 *   família. E o CI não pegava porque `tools/eval/tp-reload-paired-check.mjs`
 *   usava fixtures de ARMAS DE DUAS MÃOS (uzi, ak, m4, mp5, shotgun, awp, mosin,
 *   g3, md97, m400, lmg, rem700, akm): `reload_pistol` não era exercitado para
 *   NENHUM personagem. Este portão fecha essa classe.
 *
 * O QUE ESTE PORTÃO MEDE (por personagem fixado em content-releases.js)
 *   R1  COBERTURA — todo personagem fixado é accounted for: com pacote medido,
 *       ou PULADO com motivo explícito (pacote ausente na raiz). Nunca some.
 *       Cobertura incompleta NUNCA é verde: com `--completo` (ou CI, ou
 *       RELOADCLIPS_COBERTURA=completa) o pacote ausente REPROVA; localmente sai
 *       78 ("não medido") e só com `--parcial` explícito sai 0, impresso como PARCIAL.
 *   R2  INTEGRIDADE — o SHA-256 do manifest.json bate com o pin; a identidade
 *       (id/versão/kind) bate; TODO arquivo do inventário (`files[]`) existe no
 *       pacote e bate em bytes e SHA-256. O escopo é o inventário: arquivo em
 *       disco fora dele não é deste portão (o fetch do CI só baixa o inventário).
 *   R3  CLIPES DE RECARGA — o pacote traz os clipes exigidos
 *       (STUDIO_REQUIRED_RELOAD_CLIPS): declarados em `animations.extra`, com o
 *       arquivo no inventário e o SHA batendo, E o GLB realmente contendo uma
 *       animação com esse nome (o nome no manifesto não basta: o arquivo pode
 *       não trazer o clipe).
 *   R4  EXCEÇÃO REGISTRADA — um clipe faltando só é aceito com uma entrada no
 *       registro `tools/eval/character-reload-clips-excecoes.json` que carregue a
 *       PROVA (medição, motivo, bloqueio e o que falta), presa ao pin (versão e
 *       manifestSha256) e DOCUMENTADA: o manifesto pinado tem que registrar a
 *       omissão com o mesmo estiramento e o mesmo teto, e todo número do
 *       `medido` tem que estar no manifesto pinado ou no contrato
 *       (docs/studio-character-reload-contract.md). Entrada sem prova, vencida
 *       (o pin andou), sem documentação ou obsoleta (o clipe já voltou) reprova.
 *       A lacuna registrada é PRINTADA, nunca engolida.
 *   R5  FALHA — personagem sem clipe de recarga exigido e sem exceção válida
 *       reprova. É o que impede o próximo personagem de entrar com o buraco.
 *
 * MUTANTES (a prova de que o portão morde; `--self-test` roda todos)
 *   node tools/eval/character-reload-clips-check.mjs --self-test
 *   node tools/eval/character-reload-clips-check.mjs --mutante=sem-reload-pistol
 *   node tools/eval/character-reload-clips-check.mjs --mutante=glb-sem-o-clipe
 *   node tools/eval/character-reload-clips-check.mjs --mutante=excecao-sem-prova
 *   node tools/eval/character-reload-clips-check.mjs --mutante=excecao-vencida
 *   node tools/eval/character-reload-clips-check.mjs --mutante=excecao-obsoleta
 *   node tools/eval/character-reload-clips-check.mjs --mutante=excecao-sem-documentacao
 *   node tools/eval/character-reload-clips-check.mjs --mutante=inventario-divergente
 *   node tools/eval/character-reload-clips-check.mjs --mutante=arquivo-ausente
 *   node tools/eval/character-reload-clips-check.mjs --mutante=pacote-ausente
 *   node tools/eval/character-reload-clips-check.mjs --mutante=raiz-ausente
 *   Cada mutante mexe numa CÓPIA do pacote (nada é gravado no STUDIO_PACK_ROOT)
 *   e tem que ser REPROVADO por este portão.
 *
 * AMBIENTE
 *   STUDIO_PACK_ROOT — raiz local dos pacotes do Studio (<raiz>/character/<id>/<versão>/…).
 *     Sem ela não há o que medir: localmente o portão sai com 78 (SAIDA_SKIP,
 *     "não consegui medir"), que o runner conta como PULOU e não como FALHOU;
 *     com cobertura completa exigida (CI) isso é FALHA, porque download que
 *     falhou ou raiz não exportada não pode virar verde.
 *     No CI a raiz vem da action `studio-packs`, que baixa os pacotes fixados
 *     do CDN conferindo o SHA do pin.
 *   RELOADCLIPS_COBERTURA — completa | parcial (o CI já exige completa).
 * ========================================================================== */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { CHARACTER_RELEASES, STUDIO_REQUIRED_RELOAD_CLIPS } from '../../public/js/data/content-releases.js';
import { isSafePackPath } from '../../public/js/studio-character.js';
import { SAIDA_SKIP } from './sonda-filho.mjs';

const RAIZ = path.resolve(import.meta.dirname, '../..');
const REGISTRO = 'tools/eval/character-reload-clips-excecoes.json';
const MUTANTES = ['sem-reload-pistol', 'glb-sem-o-clipe', 'excecao-sem-prova', 'excecao-vencida', 'excecao-obsoleta', 'excecao-sem-documentacao', 'inventario-divergente', 'arquivo-ausente', 'clipe-arquivo-ausente', 'clipe-inventario-divergente', 'pacote-ausente', 'raiz-ausente'];
const CONTRATO = 'docs/studio-character-reload-contract.md';
const TEXTO_CONTRATO = existsSync(path.join(RAIZ, CONTRATO)) ? readFileSync(path.join(RAIZ, CONTRATO), 'utf8') : '';
const COBERTURA = process.env.RELOADCLIPS_COBERTURA || '';
const querCompleto = process.argv.includes('--completo');
const querParcial = process.argv.includes('--parcial') || COBERTURA === 'parcial';
if (querCompleto && querParcial) {
  console.error('--completo e --parcial são mutuamente exclusivos');
  process.exit(2);
}
/* CI nunca aceita parcial: lá o pacote ausente é defeito, não conveniência local. */
const ESTRITO = querCompleto || COBERTURA === 'completa' || Boolean(process.env.CI);
const PARCIAL = !ESTRITO && querParcial;
const mutante = process.argv.find((x) => x.startsWith('--mutante='))?.split('=')[1] || '';
if (mutante && !MUTANTES.includes(mutante)) {
  console.error(`mutante desconhecido: ${mutante} (conhecidos: ${MUTANTES.join(', ')})`);
  process.exit(2);
}
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/* ── GLB: só os nomes das animações e a retirada de uma animação ───────────── */
function lerGlbJson(bytes) {
  const total = bytes.readUInt32LE(8);
  let off = 12; let json = null; let bin = null;
  while (off + 8 <= total) {
    const tamanho = bytes.readUInt32LE(off);
    const tipo = bytes.readUInt32LE(off + 4);
    if (tipo === 0x4e4f534a) json = JSON.parse(bytes.subarray(off + 8, off + 8 + tamanho).toString('utf8'));
    else if (tipo === 0x004e4942) bin = bytes.subarray(off, off + 8 + tamanho);
    off += 8 + tamanho;
  }
  return { json, bin };
}
function nomesDeAnimacao(bytes) {
  const { json } = lerGlbJson(bytes);
  return (json?.animations || []).map((a) => a.name);
}
/* Reescreve o chunk JSON sem uma animação e devolve bytes válidos: o BIN vai
   igual (os dados órfãos do clipe retirado são dados Mortos, válidos em glTF). */
function glbSemAnimacao(bytes, nome) {
  const { json, bin } = lerGlbJson(bytes);
  const antes = (json.animations || []).length;
  json.animations = (json.animations || []).filter((a) => a.name !== nome);
  if (json.animations.length === antes) throw new Error(`animação ${nome} não existe no GLB`);
  const texto = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonBuf = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 0x20)]);
  const partes = [Buffer.from('glTF', 'ascii'), (() => { const b = Buffer.alloc(4); b.writeUInt32LE(2, 0); return b; })()];
  const cabecalho = (tipo, tamanho) => { const b = Buffer.alloc(8); b.writeUInt32LE(tamanho, 0); b.writeUInt32LE(tipo, 4); return b; };
  partes.push(cabecalho(0x4e4f534a, jsonBuf.length), jsonBuf);
  if (bin) partes.push(bin);
  const total = partes.reduce((s, p) => s + p.length, 0);
  const tamanhoTotal = Buffer.alloc(4); tamanhoTotal.writeUInt32LE(total, 0);
  return Buffer.concat([partes[0], partes[1], tamanhoTotal, ...partes.slice(2)]);
}

/* ── registro de exceções ────────────────────────────────────────────────── */
function lerRegistro() {
  const arquivo = path.join(RAIZ, REGISTRO);
  if (!existsSync(arquivo)) return { versao: 1, excecoes: {} };
  return JSON.parse(readFileSync(arquivo, 'utf8'));
}
function validarExcecao(entrada) {
  const problemas = [];
  if (!entrada || typeof entrada !== 'object') return ['entrada não é um objeto'];
  if (!STUDIO_REQUIRED_RELOAD_CLIPS.includes(entrada.clip)) problemas.push(`clip "${entrada.clip}" não é um clipe de recarga exigido`);
  for (const campo of ['motivo', 'bloqueio', 'seguinte']) {
    if (typeof entrada[campo] !== 'string' || entrada[campo].trim().length < 20) problemas.push(`${campo} ausente ou curto demais (a exceção tem que dizer o porquê)`);
  }
  const medido = entrada.medido;
  if (!medido || typeof medido !== 'object') problemas.push('medido ausente: exceção sem medição não silencia nada');
  else {
    if (typeof medido.ferramenta !== 'string' || !medido.ferramenta.trim()) problemas.push('medido.ferramenta ausente (comando que mediu)');
    if (!Number.isFinite(medido.estiramentoMaoDireita) || !Number.isFinite(medido.tetoEstiramento)) problemas.push('medido sem os números do estiramento e do teto');
    else if (!(medido.estiramentoMaoDireita > medido.tetoEstiramento)) problemas.push(`a exceção não se sustenta nos próprios números: estiramento ${medido.estiramentoMaoDireita}× não ultrapassa o teto ${medido.tetoEstiramento}×`);
  }
  return problemas;
}
/* Evidência presa ao pin: o pin andou (versão ou manifest), a exceção venceu. */
function validarVinculoComPin(entrada, pin) {
  if (!pin) return ['exceção para personagem que não está fixado em content-releases.js'];
  const problemas = [];
  if (entrada.versao !== pin.version) problemas.push(`evidência da versão ${entrada.versao ?? '(ausente)'}, pin em ${pin.version}`);
  if (entrada.manifestSha256 !== pin.manifestSha256) problemas.push(`evidência do manifest ${entrada.manifestSha256 ? `${entrada.manifestSha256.slice(0, 12)}…` : '(ausente)'}, pin em ${pin.manifestSha256.slice(0, 12)}…`);
  return problemas;
}
const normalizar = (texto) => texto.replace(/−/g, '-').replace(/(\d),(\d)/g, '$1.$2');
function documentado(valor, textos) {
  const alvo = String(valor).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![0-9.])${alvo}(?![0-9])`).test(normalizar(textos.join('\n')));
}
function numerosDe(objeto, caminho = 'medido') {
  const saida = [];
  for (const [chave, valor] of Object.entries(objeto || {})) {
    const onde = `${caminho}.${chave}`;
    if (typeof valor === 'number' && Number.isFinite(valor)) saida.push({ onde, valor });
    else if (valor && typeof valor === 'object' && !Array.isArray(valor)) saida.push(...numerosDe(valor, onde));
  }
  return saida;
}
function medicaoDoManifesto(manifesto, clip) {
  const linha = (manifesto.source?.provenance || []).find((p) => typeof p === 'string' && p.includes(`omitted extra ${clip}`));
  const m = linha?.match(/stretch\s+([0-9]+(?:\.[0-9]+)?)[^>]*>\s*([0-9]+(?:\.[0-9]+)?)/);
  return m ? { estiramento: Number(m[1]), teto: Number(m[2]) } : null;
}
/* Só passa o que o artefato pinado e o contrato documentam — número sem fonte não sustenta exceção. */
function conferirDocumentacao(entrada, { manifesto, texto }) {
  const problemas = [];
  const medido = entrada.medido;
  const doManifesto = medicaoDoManifesto(manifesto, entrada.clip);
  if (!doManifesto) problemas.push(`o manifesto pinado não registra a omissão de ${entrada.clip} com estiramento e teto`);
  else {
    if (Math.abs(doManifesto.estiramento - medido.estiramentoMaoDireita) > 1e-6) problemas.push(`estiramento ${medido.estiramentoMaoDireita}× não é o que o manifesto pinado documenta (${doManifesto.estiramento}×)`);
    if (Math.abs(doManifesto.teto - medido.tetoEstiramento) > 1e-6) problemas.push(`teto ${medido.tetoEstiramento}× não é o que o manifesto pinado documenta (${doManifesto.teto}×)`);
  }
  for (const { onde, valor } of numerosDe(medido)) {
    if (!documentado(valor, [texto, TEXTO_CONTRATO])) problemas.push(`${onde} = ${valor} não está documentado no manifesto pinado nem em ${CONTRATO}`);
  }
  return problemas;
}

/* ── a medição ───────────────────────────────────────────────────────────── */
function medir({ pins, packRoot, excecoes, estrito = false }) {
  const falhas = [];
  const lacunas = [];
  const linhas = [];
  let medidos = 0; let pulados = 0;
  const medidosIds = new Set();
  const manifestos = new Map();
  for (const pin of Object.values(pins)) {
    const id = pin.id;
    const relativa = pin.manifestUrl.replace(/^\/packs\//, '');
    if (!pin.manifestUrl.startsWith('/packs/') || !isSafePackPath(relativa)) {
      falhas.push(`${id}: manifestUrl fora de /packs/ ou caminho inseguro`);
      continue;
    }
    const manifestPath = path.join(packRoot, relativa);
    if (!existsSync(manifestPath)) {
      pulados++;
      linhas.push({ id, estado: 'pulado', motivo: `pacote ausente na raiz (${relativa})` });
      if (estrito) falhas.push(`${id}: pacote fixado ausente na raiz (${relativa}) — cobertura incompleta não é verde`);
      continue;
    }
    const bytesManifesto = readFileSync(manifestPath);
    if (sha256(bytesManifesto) !== pin.manifestSha256) {
      falhas.push(`${id}: SHA-256 do manifest.json diverge do pin (pacote trocado)`);
      continue;
    }
    const manifesto = JSON.parse(bytesManifesto.toString('utf8'));
    if (manifesto.id !== pin.id || manifesto.version !== pin.version || manifesto.kind !== pin.kind) {
      falhas.push(`${id}: identidade do manifesto diverge do pin`);
      continue;
    }
    medidos++;
    medidosIds.add(id);
    manifestos.set(id, { manifesto, texto: bytesManifesto.toString('utf8') });
    const dirManifesto = path.dirname(manifestPath);
    const inventario = new Map((manifesto.files || []).map((f) => [f.path, f]));
    const conferidos = new Map();
    for (const entrada of manifesto.files || []) {
      if (!isSafePackPath(entrada.path)) {
        falhas.push(`${id}: caminho inseguro no inventário (${entrada.path})`);
        continue;
      }
      const arquivo = path.join(dirManifesto, entrada.path);
      if (!existsSync(arquivo)) {
        falhas.push(`${id}: ${entrada.path} do inventário não existe no pacote`);
        continue;
      }
      const bytes = readFileSync(arquivo);
      const sha = sha256(bytes);
      conferidos.set(entrada.path, { bytes: bytes.length, sha256: sha });
      if (bytes.length !== entrada.bytes || sha !== entrada.sha256) {
        falhas.push(`${id}: ${entrada.path} diverge do inventário (bytes ou SHA-256)`);
      }
    }
    for (const clip of STUDIO_REQUIRED_RELOAD_CLIPS) {
      const extra = manifesto.animations?.extra?.[clip];
      if (!extra) {
        lacunas.push({ id, clip, motivo: 'o manifesto não declara o clipe' });
        continue;
      }
      const entrada = inventario.get(extra.file);
      if (!entrada) {
        falhas.push(`${id}: o manifesto declara ${clip} em ${extra.file}, arquivo fora do inventário`);
        continue;
      }
      const conferido = conferidos.get(extra.file);
      if (!conferido || conferido.bytes !== entrada.bytes || conferido.sha256 !== entrada.sha256) {
        falhas.push(`${id}: clipe de recarga ${clip} não pôde ser conferido em ${extra.file}`);
        continue;
      }
      const bytes = readFileSync(path.join(dirManifesto, extra.file));
      if (!nomesDeAnimacao(bytes).includes(clip)) {
        falhas.push(`${id}: ${extra.file} não traz a animação ${clip} (o manifesto declara, o GLB não tem)`);
        continue;
      }
      linhas.push({ id, estado: 'ok', clip, fonte: extra.file });
    }
  }
  /* Exceções: a lacuna só passa com prova, presa ao pin e documentada. */
  const excecoesValidas = new Set();
  const excecoesNaoVerificadas = [];
  for (const [id, entrada] of Object.entries(excecoes.excecoes || {})) {
    const problemas = validarExcecao(entrada);
    if (problemas.length) {
      falhas.push(`${id}: exceção registrada sem prova — ${problemas.join('; ')}`);
      continue;
    }
    const vencida = validarVinculoComPin(entrada, pins[id]);
    if (vencida.length) {
      falhas.push(`${id}: exceção vencida — ${vencida.join('; ')}`);
      continue;
    }
    /* pacote ausente: pulado, não em contradição — mas a evidência fica sem conferência */
    if (!medidosIds.has(id)) {
      excecoesNaoVerificadas.push(id);
      continue;
    }
    const lacuna = lacunas.find((l) => l.id === id && l.clip === entrada.clip);
    if (!lacuna) {
      falhas.push(`${id}: exceção obsoleta — o clipe ${entrada.clip} está no pacote`);
      continue;
    }
    const semDocumento = conferirDocumentacao(entrada, manifestos.get(id));
    if (semDocumento.length) {
      falhas.push(`${id}: exceção sem documentação — ${semDocumento.join('; ')}`);
      continue;
    }
    excecoesValidas.add(`${id}|${entrada.clip}`);
    lacuna.excecao = entrada;
  }
  /* Pacotes na raiz que NAO estao fixados: ainda nao entraram no jogo, mas sao a
     proxima familia a ser fixada — a lista fica visivel aqui para ninguem achar
     que a varredura mediu menos do que a raiz tem. */
  const naoFixados = [];
  const raizPersonagens = path.join(packRoot, 'character');
  if (existsSync(raizPersonagens)) {
    for (const id of readdirSync(raizPersonagens)) {
      if (Object.hasOwn(pins, id)) continue;
      const dir = path.join(raizPersonagens, id);
      if (!statSync(dir).isDirectory()) continue;
      const versoes = readdirSync(dir)
        .filter((v) => existsSync(path.join(dir, v, 'manifest.json')));
      if (versoes.length) naoFixados.push({ id, versoes: versoes.sort() });
    }
  }
  const falhasLacuna = [];
  for (const lacuna of lacunas) {
    if (excecoesValidas.has(`${lacuna.id}|${lacuna.clip}`)) continue;
    falhasLacuna.push(`${lacuna.id}: clipe de recarga ${lacuna.clip} ausente do pacote (${lacuna.motivo}) — sem exceção registrada com prova`);
  }
  falhas.push(...falhasLacuna);
  return { falhas, lacunas, linhas, medidos, pulados, naoFixados, excecoesNaoVerificadas, fixados: Object.keys(pins).length };
}

/* ── mutantes: cópias do pacote de verdade, nunca o STUDIO_PACK_ROOT ──────── */
function arquivoForaDoClipe(manifesto, combat) {
  const entrada = (manifesto.files || []).find((f) => f.path === manifesto.model && f.path !== combat)
    || (manifesto.files || []).find((f) => f.path !== combat);
  if (!entrada) throw new Error('pacote sem arquivo fora do clipe para o mutante');
  return entrada.path;
}
function pacoteMutado(packRoot, pin, { modo }) {
  const temp = mkdtempSync(path.join(tmpdir(), 'reload-clips-mut-'));
  const destino = path.join(temp, 'character', pin.id, pin.version);
  cpSync(path.join(packRoot, 'character', pin.id, pin.version), destino, { recursive: true });
  const manifestoPath = path.join(destino, 'manifest.json');
  const manifesto = JSON.parse(readFileSync(manifestoPath, 'utf8'));
  const combat = manifesto.animations.extra.reload_pistol.file;
  const combatPath = path.join(destino, combat);
  let bytes = readFileSync(combatPath);
  if (modo === 'sem-reload-pistol') {
    bytes = glbSemAnimacao(bytes, 'reload_pistol');
    delete manifesto.animations.extra.reload_pistol;
  } else if (modo === 'glb-sem-o-clipe') {
    /* o manifesto continua declarando o clipe; o GLB é que não traz a animação */
    bytes = glbSemAnimacao(bytes, 'reload_pistol');
  } else if (modo === 'clipe-arquivo-ausente' || modo === 'clipe-inventario-divergente') {
    if (modo === 'clipe-arquivo-ausente') rmSync(combatPath);
    else writeFileSync(combatPath, Buffer.concat([bytes, Buffer.from([0])]));
    return { temp, packRoot: temp, pinMutado: pin, combat };
  } else if (modo === 'inventario-divergente' || modo === 'arquivo-ausente') {
    /* manifesto e pin intactos: só o arquivo em disco muda, e o portão tem que ver */
    const caminho = path.join(destino, arquivoForaDoClipe(manifesto, combat));
    if (modo === 'arquivo-ausente') rmSync(caminho);
    else writeFileSync(caminho, Buffer.concat([readFileSync(caminho), Buffer.from([0])]));
    return { temp, packRoot: temp, pinMutado: pin };
  } else throw new Error(`modo desconhecido: ${modo}`);
  writeFileSync(combatPath, bytes);
  const entrada = manifesto.files.find((f) => f.path === combat);
  entrada.bytes = bytes.length;
  entrada.sha256 = sha256(bytes);
  const bytesManifesto = Buffer.from(`${JSON.stringify(manifesto, null, 2)}\n`, 'utf8');
  writeFileSync(manifestoPath, bytesManifesto);
  const pinMutado = { ...pin, manifestSha256: sha256(bytesManifesto) };
  return { temp, packRoot: temp, pinMutado };
}

/* ── CLI ─────────────────────────────────────────────────────────────────── */
const registro = lerRegistro();

if (process.argv.includes('--self-test')) {
  let falhas = 0;
  const normal = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { cwd: RAIZ, encoding: 'utf8', env: process.env });
  if (normal.status !== 0) {
    console.error(normal.stdout?.slice(-800) || normal.stderr?.slice(-800));
    console.error('a versão normal do portão tem que ser VERDE para o self-test valer');
    process.exit(1);
  }
  console.log(normal.stdout.trim());
  for (const kind of MUTANTES) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), `--mutante=${kind}`], { cwd: RAIZ, encoding: 'utf8', env: process.env });
    if (r.status === SAIDA_SKIP) {
      console.error(`MUTANTE ${kind} NÃO RODOU (não provado): ${(r.stdout || r.stderr || '').slice(-600)}`);
      falhas++;
      continue;
    }
    if (r.status !== 0) {
      console.error(`MUTANTE ${kind} SOBREVIVEU (o portão não mordeu): ${(r.stdout || r.stderr || '').slice(-600)}`);
      falhas++;
      continue;
    }
    if (!r.stdout.includes(`MUTANTE ${kind} REPROVADO`)) {
      console.error(`MUTANTE ${kind} não imprimiu a prova: ${(r.stdout || r.stderr || '').slice(-600)}`);
      falhas++;
      continue;
    }
    console.log(r.stdout.trim());
  }
  if (falhas) { console.error(`${falhas} mutante(s) sobreviveram`); process.exit(1); }
  console.log(`MUTANTES OK: ${MUTANTES.length} mutantes reprovados, versão normal verde`);
  process.exit(0);
}

function rodarPortao(env) {
  return spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, ...env } });
}
/* Ausência: o portão tem que recusar o verde nos três modos, e o parcial só passa
   escrito como PARCIAL. Um pacote só na raiz prova que cobertura parcial não vira verde. */
function mutanteDeAusencia(kind) {
  const real = process.env.STUDIO_PACK_ROOT;
  const temp = kind === 'pacote-ausente' ? mkdtempSync(path.join(tmpdir(), 'reload-clips-ausente-')) : null;
  let sobreviveu = null;
  try {
    const raiz = {};
    if (temp) {
      const pin = Object.values(CHARACTER_RELEASES).find((p) => existsSync(path.join(real, 'character', p.id, p.version, 'manifest.json')));
      if (!pin) throw new Error('nenhum pacote fixado na raiz para montar a fixture');
      const destino = path.join(temp, 'character', pin.id, pin.version);
      mkdirSync(path.dirname(destino), { recursive: true });
      cpSync(path.join(real, 'character', pin.id, pin.version), destino, { recursive: true });
      raiz.STUDIO_PACK_ROOT = temp;
    } else {
      raiz.STUDIO_PACK_ROOT = '';
    }
    const casos = [
      { nome: 'completa', env: { ...raiz, CI: '', RELOADCLIPS_COBERTURA: 'completa' }, status: 1 },
      { nome: 'local', env: { ...raiz, CI: '', RELOADCLIPS_COBERTURA: '' }, status: SAIDA_SKIP },
      { nome: 'parcial', env: { ...raiz, CI: '', RELOADCLIPS_COBERTURA: 'parcial' }, status: temp ? 0 : SAIDA_SKIP },
    ];
    for (const caso of casos) {
      const r = rodarPortao(caso.env);
      const saida = `${r.stdout || ''}${r.stderr || ''}`;
      const verde = /CONTRATO DE RECARGA VERDE/.test(saida);
      const parcialImpresso = caso.nome !== 'parcial' || !temp || /CONTRATO DE RECARGA PARCIAL/.test(saida);
      if (r.status !== caso.status || verde || !parcialImpresso) {
        sobreviveu = `MUTANTE ${kind} SOBREVIVEU (${caso.nome}): status ${r.status} (esperado ${caso.status}), verde=${verde}, parcial impresso=${parcialImpresso}\n${saida.slice(-600)}`;
        break;
      }
    }
    if (!sobreviveu) console.log(`MUTANTE ${kind} REPROVADO: nenhum modo aceitou cobertura incompleta como verde (completa=1, local=${SAIDA_SKIP}, parcial=${temp ? '0 impresso como PARCIAL' : SAIDA_SKIP})`);
  } catch (erro) {
    sobreviveu = `MUTANTE ${kind} não pôde ser montado: ${erro.message}`;
  } finally {
    if (temp) rmSync(temp, { recursive: true, force: true });
  }
  if (sobreviveu) {
    console.error(sobreviveu);
    process.exit(1);
  }
  process.exit(0);
}

if (mutante === 'pacote-ausente' || mutante === 'raiz-ausente') mutanteDeAusencia(mutante);

if (mutante === 'excecao-obsoleta') {
  const real = process.env.STUDIO_PACK_ROOT;
  const alvo = Object.values(CHARACTER_RELEASES).find((pin) => {
    if (registro.excecoes?.[pin.id]) return false;
    const manifestoPath = path.join(real, 'character', pin.id, pin.version, 'manifest.json');
    if (!existsSync(manifestoPath)) return false;
    return Boolean(JSON.parse(readFileSync(manifestoPath, 'utf8')).animations?.extra?.reload_pistol);
  });
  const base = Object.values(registro.excecoes || {})[0];
  if (!alvo || !base) {
    console.error('nenhum personagem com reload_pistol fora do registro para o mutante');
    process.exit(SAIDA_SKIP);
  }
  const entrada = { ...base, clip: 'reload_pistol', versao: alvo.version, manifestSha256: alvo.manifestSha256 };
  const resultado = medir({ pins: { [alvo.id]: alvo }, packRoot: real, excecoes: { versao: 1, excecoes: { [alvo.id]: entrada } } });
  if (!/exceção obsoleta/.test(resultado.falhas.join('\n'))) {
    console.error('MUTANTE excecao-obsoleta SOBREVIVEU: o portão aceitou exceção com o clipe já no pacote');
    console.error(resultado.falhas.join('\n') || '(nenhuma falha)');
    process.exit(1);
  }
  console.log(`MUTANTE excecao-obsoleta REPROVADO: ${alvo.id} — ${resultado.falhas[0]}`);
  process.exit(0);
}

if (mutante === 'excecao-vencida' || mutante === 'excecao-sem-documentacao') {
  const real = process.env.STUDIO_PACK_ROOT;
  const achado = Object.entries(registro.excecoes || {}).find(([id]) => existsSync(path.join(real, 'character', id, CHARACTER_RELEASES[id]?.version ?? '', 'manifest.json')));
  if (!achado) {
    console.error('nenhuma exceção com pacote na raiz para o mutante');
    process.exit(SAIDA_SKIP);
  }
  const [id, entrada] = achado;
  if (mutante === 'excecao-sem-documentacao') {
    const casos = [
      { nome: 'teto-fora-do-manifesto', medido: { ...entrada.medido, tetoEstiramento: 2.4 }, esperado: /não é o que o manifesto pinado documenta/ },
      { nome: 'numero-sem-documento', medido: { ...entrada.medido, reexporteIrmaoNoNanica: { ...(entrada.medido.reexporteIrmaoNoNanica || {}), chaoCm: 99.99 } }, esperado: /não está documentado/ },
      { nome: 'estiramento-abaixo-do-teto', medido: { ...entrada.medido, estiramentoMaoDireita: 2.0 }, esperado: /não se sustenta nos próprios números/ },
    ];
    for (const caso of casos) {
      const resultado = medir({ pins: { [id]: CHARACTER_RELEASES[id] }, packRoot: real, excecoes: { versao: 1, excecoes: { [id]: { ...entrada, medido: caso.medido } } } });
      if (!caso.esperado.test(resultado.falhas.join('\n'))) {
        console.error(`MUTANTE excecao-sem-documentacao SOBREVIVEU (${caso.nome})`);
        console.error(resultado.falhas.join('\n') || '(nenhuma falha)');
        process.exit(1);
      }
    }
    console.log(`MUTANTE excecao-sem-documentacao REPROVADO: ${id} — ${casos.length} casos (teto fora do manifesto, número sem documento, estiramento abaixo do teto)`);
    process.exit(0);
  }
  const vencida = { ...entrada, versao: '0.0.0-antiga', manifestSha256: '0'.repeat(64) };
  const resultado = medir({ pins: { [id]: CHARACTER_RELEASES[id] }, packRoot: real, excecoes: { versao: 1, excecoes: { [id]: vencida } } });
  if (!/exceção vencida/.test(resultado.falhas.join('\n'))) {
    console.error(`MUTANTE excecao-vencida SOBREVIVEU: o portão aceitou exceção de outra versão`);
    console.error(resultado.falhas.join('\n') || '(nenhuma falha)');
    process.exit(1);
  }
  console.log(`MUTANTE excecao-vencida REPROVADO: ${id} — ${resultado.falhas[0]}`);
  process.exit(0);
}

if (mutante) {
  const packRoot = process.env.STUDIO_PACK_ROOT;
  if (!packRoot) {
    console.error('STUDIO_PACK_ROOT ausente: o mutante precisa de um pacote real para copiar');
    process.exit(SAIDA_SKIP);
  }
  /* um personagem que TEM reload_pistol e NÃO está no registro de exceções */
  const alvo = Object.values(CHARACTER_RELEASES).find((pin) => {
    if (registro.excecoes?.[pin.id]) return false;
    const dir = path.join(packRoot, 'character', pin.id, pin.version);
    if (!existsSync(path.join(dir, 'manifest.json'))) return false;
    const manifesto = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    return Boolean(manifesto.animations?.extra?.reload_pistol);
  });
  if (!alvo) {
    console.error('nenhum personagem com reload_pistol disponível para o mutante');
    process.exit(SAIDA_SKIP);
  }
  /* O mutante de excecao mexe no REGISTRO (a prova some); os outros mexem no
     PACOTE (uma copia em disco temporario). O STUDIO_PACK_ROOT nunca e tocado. */
  const semPacote = mutante === 'excecao-sem-prova';
  const { temp, packRoot: raizMutada, pinMutado, combat } = semPacote
    ? { temp: null, packRoot, pinMutado: alvo }
    : pacoteMutado(packRoot, alvo, { modo: mutante });
  try {
    const excecoes = semPacote
      ? { versao: 1, excecoes: { [alvo.id]: { clip: 'reload_pistol', motivo: 'x'.repeat(30) } } }
      : { versao: 1, excecoes: {} };
    const resultado = medir({ pins: { [alvo.id]: pinMutado }, packRoot: raizMutada, excecoes });
    if (mutante.startsWith('clipe-')) {
      const manifesto = JSON.parse(readFileSync(path.join(raizMutada, 'character', alvo.id, alvo.version, 'manifest.json'), 'utf8'));
      const clips = STUDIO_REQUIRED_RELOAD_CLIPS.filter((clip) => manifesto.animations?.extra?.[clip]?.file === combat);
      const inventario = mutante === 'clipe-arquivo-ausente'
        ? `${alvo.id}: ${combat} do inventário não existe no pacote`
        : `${alvo.id}: ${combat} diverge do inventário (bytes ou SHA-256)`;
      const esperadas = [inventario, ...clips.map((clip) => `${alvo.id}: clipe de recarga ${clip} não pôde ser conferido em ${combat}`)];
      if (!clips.includes('reload_pistol') || esperadas.some((falha) => !resultado.falhas.includes(falha))) {
        console.error(`MUTANTE ${mutante} SOBREVIVEU: faltou diagnóstico exato\n${resultado.falhas.join('\n')}`);
        process.exitCode = 1;
      } else console.log(`MUTANTE ${mutante} REPROVADO: ${esperadas.join(' | ')}`);
    } else {
      const esperado = {
        'excecao-sem-prova': /exceção registrada sem prova/,
        'inventario-divergente': /diverge do inventário/,
        'arquivo-ausente': /do inventário não existe no pacote/,
      }[mutante] || /reload_pistol/;
      if (!resultado.falhas.length || !esperado.test(resultado.falhas.join('\n'))) {
        console.error(`MUTANTE ${mutante} SOBREVIVEU: o portão aceitou o pacote adulterado`);
        console.error(resultado.falhas.join('\n') || '(nenhuma falha)');
        process.exit(1);
      }
      console.log(`MUTANTE ${mutante} REPROVADO: ${alvo.id}@${alvo.version} — ${resultado.falhas.length} falha(s): ${resultado.falhas[0]}`);
    }
  } finally {
    if (temp) rmSync(temp, { recursive: true, force: true });
  }
  process.exit(process.exitCode || 0);
}

const packRoot = process.env.STUDIO_PACK_ROOT;
if (!packRoot || !existsSync(packRoot)) {
  const motivo = `STUDIO_PACK_ROOT ausente ou inexistente (${packRoot || 'sem valor'}): este portão mede os pacotes do Studio e não tem o que medir`;
  if (ESTRITO) {
    console.error(`✗ ${motivo} — e a cobertura completa é exigida: download que falhou ou raiz não exportada não é verde.`);
    process.exit(1);
  }
  console.error(`${motivo}. Saída ${SAIDA_SKIP} = "não consegui medir" (o runner conta como PULOU, não como FALHOU).`);
  process.exit(SAIDA_SKIP);
}

const resultado = medir({ pins: CHARACTER_RELEASES, packRoot, excecoes: registro, estrito: ESTRITO });
for (const linha of resultado.linhas.filter((l) => l.estado === 'ok')) {
  console.log(`  ok ${linha.id}: ${linha.clip} em ${linha.fonte}`);
}
for (const lacuna of resultado.lacunas) {
  const exc = lacuna.excecao;
  console.log(`  ⚠ LACUNA ABERTA ${lacuna.id}: ${lacuna.clip} ausente do pacote — ${exc ? exc.motivo : lacuna.motivo}`);
  if (exc) console.log(`    medido: ${exc.medido.ferramenta} → mão direita ${exc.medido.estiramentoMaoDireita}× (teto ${exc.medido.tetoEstiramento}×)`);
}
for (const id of resultado.excecoesNaoVerificadas) {
  console.log(`  ⓘ EXCEÇÃO NÃO VERIFICADA ${id}: pacote ausente na raiz — a evidência não foi conferida contra o manifesto pinado`);
}
for (const naoFixado of resultado.naoFixados) {
  console.log(`  ⓘ NÃO FIXADO ${naoFixado.id}: pacote(s) na raiz (${naoFixado.versoes.join(', ')}) fora de content-releases.js — ainda não está no jogo`);
}
for (const pulado of resultado.linhas.filter((l) => l.estado === 'pulado')) {
  console.log(`  ⓘ PULADO ${pulado.id}: ${pulado.motivo}`);
}
console.log(`  cobertura: ${resultado.medidos}/${resultado.fixados} personagens fixados medidos (${resultado.pulados} pulado(s))`);
if (resultado.falhas.length) {
  console.error('\n✗ CONTRATO DE RECARGA VIOLADO:');
  for (const falha of resultado.falhas) console.error(`  - ${falha}`);
  process.exit(1);
}
if (resultado.pulados) {
  console.log(`⚠ CONTRATO DE RECARGA PARCIAL: ${resultado.medidos}/${resultado.fixados} fixados medidos, ${resultado.pulados} pulado(s) — NÃO é verde completo`);
  if (!PARCIAL) {
    console.error(`cobertura incompleta não fecha o contrato: use --parcial (ou RELOADCLIPS_COBERTURA=parcial) para aceitar explicitamente o modo parcial local. Saída ${SAIDA_SKIP}.`);
    process.exit(SAIDA_SKIP);
  }
  process.exit(0);
}
console.log(`✓ CONTRATO DE RECARGA VERDE: ${resultado.medidos}/${resultado.fixados} fixados medidos, 0 pulado(s), ${resultado.lacunas.length} lacuna(s) aberta(s) com prova`);

