#!/usr/bin/env node
/* RÉGUA DO KIT HD PELO DEGRAU — o HD entra sem ?hd=1 e não pode custar quadro a ninguém.
   Mede o código que o jogo usa (public/js/hd_kit.js) e o USO dele em main.js e nos kits.

     HD1  tabela de decisão: ?hd=0 desliga, ?hd=1 força o completo, modo compatibilidade, máquina contida
          e mapa so-com-flag ficam sem HD, e sem flag vale o campo `hd` do degrau (3, 3, 2, 2, 1, 1, 0, 0)
     HD2  o kit não é importado antes de a cena existir (solta()); pronto() segura a revelação até o kit
          assentar, com teto; falha de import vira aviso e não prende a revelação
     HD3  no degrau `minimo` nenhuma textura do kit fica viva
     HD4  ao descer de degrau as 1024 recebem dispose() e entram as 512; no nível só-cor o relevo vira plano
     HD5  main.js usa o controle: aplicaDegrau ajusta o kit, a carga é solta depois de `new Game` e antes de
          `game.start()`, a revelação (`hideLoading`) espera `hdPronto()`, e a tabela só aponta para módulo
          que existe neste branch
     HD7  offline o relógio não anda enquanto a revelação espera o kit (a contagem começa na revelação);
          online não é tocado; teto de 4 s, registrado quando vence
     HD6  todo kit da tabela devolve nivel() e solta as texturas em desliga(); toda textura hd_* tem a 512

   USO
     node tools/eval/hd-degrau-check.mjs
     node tools/eval/hd-degrau-check.mjs --mutar=<nome>   # a régua TEM que reprovar
     node tools/eval/hd-degrau-check.mjs --mutantes       # roda todos e cobra a reprovação de cada um */
import fs from 'node:fs';
import { avancarQuadro } from '../../public/js/loop-partida.js';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const le = (rel) => { try { return fs.readFileSync(path.join(RAIZ, rel), 'utf8'); } catch { return ''; } };
const tira = (t, a, b = '') => { if (!t.includes(a)) throw new Error(`mutante sem âncora: ${a}`); return t.replace(a, b); };

const MUTANTES = {
  'sem-hd0': ['kit', (t) => tira(t, "if (hdQ === '0') return 0;"), 'HD1'],
  'sem-hd1': ['kit', (t) => tira(t, "if (hdQ === '1') return HD_COMPLETO;"), 'HD1'],
  'ignora-o-degrau': ['kit', (t) => tira(t, 'return DEGRAUS[degrau]?.hd ?? 0;', 'return HD_COMPLETO;'), 'HD1'],
  'toque-nasce-com-kit': ['main', (t) => tira(t, 'contido: WEAK_HW || POINTER_COARSE', 'contido: WEAK_HW'), 'HD5'],
  'folga-sem-medicao': ['kit', (t) => tira(t, 'folga || semAmostra ? aplicado : 0', 'aplicado'), 'HD8'],
  'sobe-apos-revelar': ['kit', (t) => tira(t, 'Math.min(nivel(), limite ?? HD_COMPLETO)', 'nivel()'), 'HD8'],
  'compat-com-hd': ['kit', (t) => tira(t, 'if (compat || contido || soComFlag) return 0;', 'if (contido || soComFlag) return 0;'), 'HD1'],
  'flag-ignorada': ['kit', (t) => tira(t, 'if (compat || contido || soComFlag) return 0;', 'if (compat || contido) return 0;'), 'HD1'],

  'forca-so-se-pronto': ['partida', (t) => tira(t, "const forca = hdQ === '1';", "const forca = hdQ === '1' && resultado === 'pronto';"), 'HD9'],
  'limite-preso-ao-aplicado': ['kit', (t) => tira(t, 'forca ? HD_COMPLETO : folga || semAmostra ? aplicado : 0', 'forca || folga || semAmostra ? aplicado : 0'), 'HD9'],
  'importa-no-boot': ['kit', (t) => tira(t, 'if (!solto || pedindo || n === 0) return;', 'if (pedindo || n === 0) return;'), 'HD2'],
  'import-mudo': ['kit', (t) => tira(t, 'pedindo = false; aviso(e);', 'pedindo = false;'), 'HD2'],
  'import-falso-pronto': ['kit', (t) => tira(t, "aviso(e); return 'sem-kit';", "aviso(e); return 'pronto';"), 'HD2'],
  'minimo-vivo': ['kit', (t) => tira(t, 'handle.desliga(); handle = null; aplica(null, 0);', 'handle.nivel(1);'), 'HD3'],
  'sem-dispose': ['kit', (t) => tira(t, 'if (it.viva) it.t.dispose();'), 'HD4'],
  'reenvio-no-mesmo-quadro': ['kit', (t) => tira(t, 'if (it.viva === v && it.t.anisotropy !== an) agenda(() => { if (it.viva === v && itens.has(it)) { it.t.anisotropy = an; it.t.needsUpdate = true; } });', 'if (it.viva === v && it.t.anisotropy !== an) { it.t.anisotropy = an; it.t.needsUpdate = true; }'), 'HD4'],
  'sempre-1024': ['kit', (t) => tira(t, 'nivel >= HD_COMPLETO || !it.url512 ? it.url : it.url512', 'it.url'), 'HD4'],
  'degrau-nao-ajusta': ['main', (t) => tira(t, '  hdPartida.ajusta();\n'), 'HD5'],
  'revela-sem-esperar': ['main', (t) => tira(t, '  await hdPartida.pronto();\n'), 'HD5'],
  'solta-antes-da-cena': ['main', (t) => tira(t, '  window.__game = game;', '  hdPartida.carrega(game, () => !lancamentoPerdeu(meuLancamento));\n  window.__game = game;'), 'HD5'],
  'kit-atrasado': ['partida', (t) => tira(t, 'vivo: () => vivo() && window.__game === partida,', 'vivo: () => true,'), 'HD5'],
  'kit-sem-teardown': ['main', (t) => tira(t, 'try { hdPartida.descarta(); } finally { game?.dispose(); }', 'game?.dispose();'), 'HD5'],
  'pronto-sem-teto': ['kit', (t) => tira(t, "Promise.race([carga, new Promise((ok) => relogio(() => ok('teto'), tetoMs))])", 'carga'), 'HD2'],
  'relogio-anda-na-espera': ['main', (t) => tira(t, '  if (game && !game.preparando && !csOpen && hdPartida.segura) game.update(0, true);\n  else if', '  if'), 'HD7'],
  'relogio-anda-antes-da-espera': ['partida', (t) => tira(tira(t, '    segura = !partida.online && !!kit && nivel() > 0;\n'), '    const partida = jogo, t0 = performance.now();', '    const partida = jogo, t0 = performance.now();\n    segura = !partida.online;'), 'HD7'],
  'segura-sem-kit': ['partida', (t) => tira(t, 'segura = !partida.online && !!kit && nivel() > 0;', 'segura = !partida.online;'), 'HD7'],
  'sertao-liga-sozinho': ['partida', (t) => tira(t, "import('./map_sertao_hd.js'), soComFlag: true", "import('./map_sertao_hd.js'), soComFlag: false"), 'HD5'],
  'segura-o-online': ['partida', (t) => tira(t, 'segura = !partida.online && !!kit && nivel() > 0;', 'segura = true;'), 'HD7'],
  'relogio-preso': ['main', (t) => tira(t, '  hdPartida.libera();\n'), 'HD7'],
  'teto-mudo': ['partida', (t) => tira(t, "      console.error('kit-hd-teto', partida._mapId, DEGRAUS[escada.degrau].nome);\n"), 'HD7'],
  'falha-sem-url': ['partida', (t) => tira(t, "console.error('[kit-hd] falha', partida._mapId, kit.fonte, erro)", "console.error('[kit-hd] falha', partida._mapId, erro)"), 'HD5'],
  'falha-so-no-console': ['partida', (t) => tira(t, "console.error('[kit-hd] falha'", "console.warn('[kit-hd] falha'"), 'HD5'],
  'tabela-fantasma': ['partida', (t) => tira(t, 'const KITS = {', "const KITS = {\n  fantasma: { fonte: './map_fantasma_hd.js', exportacao: 'aplicaFantasmaHD' },"), 'HD5'],
  'kit-sem-nivel': ['velho_oeste', (t) => tira(t, 'return { nivel, pronto:', 'return { pronto:'), 'HD6'],
};

const args = process.argv.slice(2);
if (args.includes('--mutantes')) {
  let vivos = 0;
  for (const [nome, [, , clausula]] of Object.entries(MUTANTES)) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), `--mutar=${nome}`], { encoding: 'utf8' });
    const pegou = r.status === 1 && new RegExp(`FALHA ${clausula}`).test(r.stdout);
    if (!pegou) vivos++;
    console.log(`  ${pegou ? 'morto' : 'VIVO '} ${nome} (esperado: ${clausula})${pegou ? '' : `\n${r.stdout}${r.stderr}`}`);
  }
  console.log(vivos ? `\nHD-DEGRAU: ${vivos} mutante(s) sobreviveram` : `\nHD-DEGRAU: ${Object.keys(MUTANTES).length} mutantes mortos`);
  process.exit(vivos ? 1 : 0);
}

const MUTAR = (args.find((a) => a.startsWith('--mutar=')) || '').split('=')[1] || '';
if (MUTAR && !MUTANTES[MUTAR]) { console.error(`mutante desconhecido: ${MUTAR}`); process.exit(2); }
const muta = (alvo, texto) => (MUTAR && MUTANTES[MUTAR][0] === alvo ? MUTANTES[MUTAR][1](texto) : texto);
let ok = 0, falhas = 0;
const cobra = (c, m) => { if (c) { ok++; console.log(`  ok   ${m}`); } else { falhas++; console.log(`  FALHA ${m}`); } };
if (MUTAR) console.log(`\n  [MUTANTE: ${MUTAR}] — a régua TEM que reprovar`);

const srcMain = muta('main', le('public/js/main.js'));
const srcPartida = muta('partida', le('public/js/hd-partida.js'));
const srcKit = muta('kit', le('public/js/hd_kit.js'));
const { DEGRAUS } = await import(pathToFileURL(path.join(RAIZ, 'public/js/qualidade-adaptativa.js')).href);

// O módulo é carregado de uma cópia (com o mutante, se houver), apontando para a escada de verdade.
let kit = null;
if (srcKit) {
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hd-degrau-')), 'hd_kit.mjs');
  fs.writeFileSync(tmp, srcKit.replace("'./qualidade-adaptativa.js'", JSON.stringify(pathToFileURL(path.join(RAIZ, 'public/js/qualidade-adaptativa.js')).href)));
  try { kit = await import(pathToFileURL(tmp).href); } catch (e) { console.log(`  hd_kit.js não carrega: ${e.message}`); }
  fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
}
const tick = () => new Promise((r) => setTimeout(r, 0));

console.log('\n· quem recebe HD');
{
  const n = (o) => kit?.nivelHD?.(o);
  const porDegrau = DEGRAUS.map((_, degrau) => n({ degrau }));
  cobra(kit && porDegrau.join() === '3,3,2,2,1,1,0,0' && DEGRAUS.every((d, i) => d.hd === porDegrau[i]),
    `HD1 · sem flag o nível segue o degrau (${DEGRAUS.map((d, i) => `${d.nome}=${porDegrau[i]}`).join(' ')})`);
  cobra(kit && DEGRAUS.every((_, degrau) => n({ hdQ: '0', degrau }) === 0), 'HD1 · ?hd=0 desliga em todo degrau');
  cobra(kit && DEGRAUS.every((_, degrau) => n({ hdQ: '1', degrau, compat: true, contido: true }) === 3), 'HD1 · ?hd=1 força o completo em todo degrau, inclusive em modo compatibilidade');
  cobra(kit && n({ compat: true, degrau: 0 }) === 0 && n({ contido: true, degrau: 0 }) === 0, 'HD1 · modo compatibilidade e máquina contida ficam sem HD no degrau cheio');
  cobra(kit && n({ soComFlag: true, degrau: 0 }) === 0 && n({ soComFlag: true, hdQ: '1', degrau: 0 }) === 3, 'HD1 · mapa marcado so-com-flag fica sem HD no degrau cheio e liga com ?hd=1');
}

// Kit de mentira sobre o registro de verdade: conta import, dispose e a variante viva de cada textura.
function bancada({ nivel0 = 3, falha = false } = {}) {
  let nivel = nivel0;
  const visto = { imports: 0, avisos: 0, texturas: [] };
  const nomes = ['hd_lajes/piso_cor_rug', 'hd_lajes/piso_normal', 'hd_sertao/dry_ground_01_rough'];
  const aplicaKit = (_cena, _r, opts) => {
    const reg = kit.registroTexHD({ carrega: (u) => Promise.resolve(u), plano: () => 'plano' });
    reg.nivel(opts.nivel);
    for (const nome of nomes) {
      const t = { nome, image: null, anisotropy: 8, disposes: 0, dispose() { this.disposes++; this.image = null; } };
      visto.texturas.push(t);
      reg.registra(t, { url: `/img/textures/${nome}.webp`, url512: `/img/textures/${nome}_512.webp`, relevo: /_(normal|rough)$/.test(nome) });
    }
    return { reg, nivel: (n) => reg.nivel(n), desliga: () => reg.solta() };
  };
  const ctl = kit.controleHD({
    kit: ['./map_teste_hd.js', 'aplicaTesteHD', {}], nivel: () => nivel, aviso: () => { visto.avisos++; },
    importa: () => { visto.imports++; return falha ? Promise.reject(new Error('404')) : Promise.resolve({ aplicaTesteHD: aplicaKit }); },
    aplica: (fn, n) => (fn ? fn(null, null, { nivel: n }) : null),
  });
  return { ctl, visto, degrau: (n) => { nivel = n; ctl.ajusta(); } };
}

console.log('\n· quando o kit entra');
if (!kit?.controleHD || !kit?.registroTexHD) cobra(false, 'HD2 HD3 HD4 · hd_kit.js exporta controleHD e registroTexHD');
else {
  const a = bancada();
  a.ctl.ajusta(); a.degrau(3); await tick();
  const antes = a.visto.imports;
  a.ctl.solta(); await tick();
  cobra(antes === 0 && a.visto.imports === 1 && !!a.ctl.handle, `HD2 · ${antes} import antes de solta(), ${a.visto.imports} depois`);
  {
    const semKit = bancada({ nivel0: 0 }); semKit.ctl.solta(); let r0 = false; semKit.ctl.pronto(5000).then(() => { r0 = true; }); await tick();
    // kit cujo pronto nunca resolve: só o teto solta a revelação
    let disparaTeto = null, r1 = false; const preso = kit.controleHD({ kit: ['x', 'f', {}], nivel: () => 3, importa: () => Promise.resolve({ f: () => ({ nivel() {}, desliga() {}, pronto: new Promise(() => {}) }) }), aplica: (fn) => fn() });
    let comoSaiu = null; preso.solta(); preso.pronto(5000, (ok) => { disparaTeto = ok; }).then((v) => { r1 = true; comoSaiu = v; }); await tick(); await tick();
    const antesDoTeto = r1; disparaTeto?.(); await tick();
    let r2 = false; const lento = kit.controleHD({ kit: ['x', 'f', {}], nivel: () => 3, importa: () => Promise.resolve({ f: () => ({ nivel() {}, desliga() {}, pronto: tick().then(tick) }) }), aplica: (fn) => fn() });
    lento.solta(); const p2 = lento.pronto(5000, () => {}).then(() => { r2 = true; }); await tick(); const cedo = r2; await p2;
    cobra(r0 && !antesDoTeto && r1 && comoSaiu === 'teto' && !cedo && r2, `HD2 · pronto(): sem kit resolve na hora (${r0}), espera o kit assentar (${!cedo && r2}) e o teto solta um kit preso (${!antesDoTeto && r1})`);
  }
  const f = bancada({ falha: true });
  f.ctl.solta();
  const resultadoFalha = await f.ctl.pronto(5000, () => {});
  cobra(f.visto.avisos === 1 && !f.ctl.handle && resultadoFalha === 'sem-kit',
    `HD2 · import que falha vira ${f.visto.avisos} aviso e resolve sem-kit (recebeu ${resultadoFalha})`);

  console.log('\n· o que fica vivo em cada degrau');
  const b = bancada();
  b.ctl.solta(); await tick(); await tick();
  const reg = b.ctl.handle.reg, tex = b.visto.texturas;
  b.degrau(0); await tick();
  cobra(!b.ctl.handle && reg.vivas().length === 0 && tex.every((t) => t.disposes >= 1 && t.image === null),
    `HD3 · em minimo o kit sai e ${tex.filter((t) => t.image === null).length}/${tex.length} texturas ficam sem imagem`);

  const c = bancada();
  c.ctl.solta(); await tick(); await tick();
  const tc = c.visto.texturas, cheias = tc.every((t) => t.image === `/img/textures/${t.nome}.webp` && t.anisotropy === 8);
  c.degrau(2); await tick();
  cobra(cheias && tc.every((t) => t.disposes === 1 && t.image === `/img/textures/${t.nome}_512.webp` && t.anisotropy === 2),
    `HD4 · 3 → 2: ${tc.filter((t) => t.disposes === 1).length}/${tc.length} texturas 1024 com dispose(), 512 e anisotropia 2 no lugar`);
  c.degrau(1); await tick();
  const relevo = tc.filter((t) => /_(normal|rough)$/.test(t.nome));
  cobra(relevo.length === 2 && relevo.every((t) => t.image === 'plano' && t.disposes === 2) && tc[0].image.endsWith('_512.webp'),
    'HD4 · 2 → 1: normal e rugosidade viram plano, a cor fica em 512');
  c.degrau(3); await tick();
  cobra(tc.every((t) => t.image === `/img/textures/${t.nome}.webp` && t.anisotropy === 8), 'HD4 · ao subir de volta as 1024 são recarregadas');
}

// Textura sem versão 512 só muda de anisotropia, e isso reenvia a imagem inteira: uma por quadro, nunca todas na troca.
if (kit?.registroTexHD) {
  const fila = [], reg = kit.registroTexHD({ carrega: (u) => Promise.resolve(u), plano: () => 'plano', agenda: (f) => fila.push(f) });
  const tex = [0, 1, 2].map((i) => ({ i, image: null, anisotropy: 8, envios: 0, set needsUpdate(v) { this.envios++; }, dispose() {} }));
  for (const t of tex) reg.registra(t, { url: `/img/textures/pbr_${t.i}.webp` });
  await tick(); while (fila.length) fila.shift()();
  const antes = tex.map((t) => t.envios); reg.nivel(2);
  const naTroca = tex.reduce((a, t, i) => a + t.envios - antes[i], 0), naFila = fila.length;
  while (fila.length) fila.shift()();
  cobra(naTroca === 0 && naFila === 3 && tex.every((t) => t.anisotropy === 2), `HD4 · textura sem 512: ${naTroca} reenvio(s) no quadro da troca, ${naFila} na fila de um por quadro`);
}

console.log('\n· orçamento antes da revelação');
for (const [amostra, esperado] of [[null, 0], [{ quadro: 8, gpu: null }, 3], [{ quadro: 17, gpu: 8 }, 3], [{ quadro: 17, gpu: 20 }, 0], [{ quadro: 20, gpu: 8 }, 0]]) {
  const b = bancada();
  b.ctl.solta();
  await b.ctl.pronto(5000, () => {});
  b.ctl.revela?.({ amostra, orcamento: 1000 / 60, resultado: amostra ? 'pronto' : 'teto' });
  cobra((b.ctl.handle ? 3 : 0) === esperado, `HD8 · amostra ${JSON.stringify(amostra)} revela nível ${esperado}`);
  b.degrau(2);
  await tick();
  b.degrau(3);
  cobra(esperado ? b.visto.texturas.every((t) => t.image?.endsWith('_512.webp')) : !b.ctl.handle,
    'HD8 · depois da revelação, o nível só pode descer');
  b.degrau(0);
  b.degrau(3);
  await tick();
  cobra(!b.ctl.handle && b.visto.imports === 1, 'HD8 · depois da revelação, voltar à folga não recria o kit');
}

console.log('\n· prontidão fria: o kit que passa do teto com ?hd=1');
if (kit?.controleHD) {
  const atrasado = ({ importaTarde = false } = {}) => {
    let liberaPronto, liberaImport; const visto = { aplicacoes: 0, desligados: 0 };
    const handle = { nivel() {}, desliga() { visto.desligados++; }, pronto: new Promise((ok) => { liberaPronto = ok; }) };
    const ctl = kit.controleHD({ kit: ['x', 'f', {}], nivel: () => 3, aplica: (fn) => { if (!fn) return null; visto.aplicacoes++; return fn(); },
      importa: () => (importaTarde ? new Promise((ok) => { liberaImport = () => ok({ f: () => handle }); }) : Promise.resolve({ f: () => handle })) });
    return { ctl, visto, liberaPronto: () => liberaPronto(), liberaImport: () => liberaImport() };
  };
  const vencido = async (ctl) => { let dispara; const p = ctl.pronto(4000, (ok) => { dispara = ok; }); await tick(); dispara?.(); return Promise.race([p, new Promise((ok) => setTimeout(() => ok('sem-teto'), 30))]); };
  const reveladoComForca = async (forca, opcoes) => { const k = atrasado(opcoes); k.ctl.solta(); await tick(); const r = await vencido(k.ctl); k.ctl.revela({ amostra: null, orcamento: 1000 / 60, forca, resultado: r }); await tick(); return { k, r }; };
  const forcado = await reveladoComForca(true), semFlag = await reveladoComForca(false);
  cobra(forcado.r === 'teto' && !!forcado.k.ctl.handle && forcado.k.visto.desligados === 0 && forcado.k.visto.aplicacoes === 1,
    'HD9 · ?hd=1 com o teto vencido retém o kit já aplicado (nenhum desliga())');
  cobra(semFlag.r === 'teto' && !semFlag.k.ctl.handle && semFlag.k.visto.desligados === 1,
    'HD9 · controle: sem a flag o teto vencido continua descartando o kit');
  { const k = atrasado(); k.ctl.solta(); await tick(); k.liberaPronto(); const r = await k.ctl.pronto(4000, () => {}); k.ctl.revela({ amostra: null, orcamento: 1000 / 60, forca: true }); await tick();
    cobra(r === 'pronto' && !!k.ctl.handle && k.visto.desligados === 0, 'HD9 · controle: pronto dentro do teto com ?hd=1 retém o kit'); }
  { const { k, r } = await reveladoComForca(true, { importaTarde: true }), semKitNaRevelacao = !k.ctl.handle; k.liberaImport(); await tick(); await tick();
    cobra(r === 'teto' && semKitNaRevelacao && !!k.ctl.handle && k.visto.aplicacoes === 1 && k.visto.desligados === 0,
      'HD9 · ?hd=1: a conclusão do import depois da revelação aplica o kit (não fica preso em nível 0)'); }
  const logs = [];
  const contexto = (partida, { hdQ = '1', importa = () => Promise.resolve({}), controleHD = kit.controleHD } = {}) => {
    const app = {
      ...kit, DEGRAUS, controleHD, window: { __game: partida }, document: { hidden: false },
      performance, requestAnimationFrame: (fn) => fn(), importa,
      console: { warn() {}, error: (...args) => logs.push(args) },
    };
    const source = srcPartida.replace(/^import .*$/gm, '').replace('export function ', 'function ')
      .replace(/\(\) => import\(/g, '() => importa(');
    const cria = runInNewContext(`${source}\ncriaHdDaPartida`, app);
    return { app, hdPartida: cria({ escada: { degrau: 0, orcamentoMs: 1000 / 60 }, hdQ }) };
  };
  const esperaFria = async (hdQ) => {
    const k = atrasado();
    const partida = { _mapId: 'velho_oeste', online: false };
    let liberaTeto;
    const { hdPartida } = contexto(partida, { hdQ, controleHD: () => {
      k.ctl.solta();
      return { get handle() { return k.ctl.handle; }, solta() {}, revela: k.ctl.revela,
        pronto: () => k.ctl.pronto(4000, (ok) => { liberaTeto = ok; }) };
    } });
    hdPartida.carrega(partida, () => true);
    await tick();
    const pronto = hdPartida.pronto();
    liberaTeto?.();
    await Promise.race([pronto, tick()]);
    return !!k.ctl.handle;
  };
  cobra(await esperaFria('1') && !await esperaFria(null), 'HD9 · a partida mantém o kit após o teto somente com ?hd=1');
  cobra(logs.some((args) => args[0] === 'kit-hd-teto' && args[1] === 'velho_oeste' && args[2] === DEGRAUS[0].nome)
    && /const TETO_MS = 4000;/.test(srcPartida), 'HD7 · teto de 4 s com telemetria de mapa e degrau');

  const game = { _mapId: 'velho_oeste', online: false };
  let liberaImport, aplicacoes = 0, vivo = true;
  const { hdPartida } = contexto(game, { importa: () => new Promise((ok) => { liberaImport = ok; }) });
  hdPartida.carrega(game, () => vivo);
  vivo = false;
  liberaImport({ aplicaSertaoHD: () => { aplicacoes++; } });
  await tick();
  cobra(aplicacoes === 0, 'HD5 · import de lançamento cancelado não aplica kit');
  const normal = contexto(game, { hdQ: null });
  normal.hdPartida.carrega(game, () => true);
  cobra(!normal.hdPartida.segura, 'HD5 · o Sertão segue atrás de ?hd=1');
  const erro = new Error('import indisponível');
  const falho = contexto(game, { importa: () => Promise.reject(erro) });
  falho.hdPartida.carrega(game, () => true);
  await falho.hdPartida.pronto();
  cobra(logs.some((args) => args[0] === '[kit-hd] falha' && args[1] === 'velho_oeste' && args[2] === './map_sertao_hd.js' && args[3] === erro),
    'HD5 · falha do kit entrega mapa, URL e erro original');

  const descarta = srcMain.match(/function descartaJogo\(\) \{[\s\S]*?\n\}/)?.[0];
  const ordem = [];
  if (descarta) runInNewContext(`${descarta}\ndescartaJogo();`, {
    hdPartida: { descarta: () => ordem.push('kit') }, game: { dispose: () => ordem.push('game') },
  });
  cobra(ordem.join(',') === 'kit,game', 'HD5 · a saída descarta o kit antes da partida');
  const nascimento = srcMain.indexOf('  window.__game = game;');
  const carga = srcMain.indexOf('  hdPartida.carrega(');
  const inicio = srcMain.indexOf('  game.start();', nascimento);
  cobra(nascimento >= 0 && carga > nascimento && inicio > carga && (srcMain.match(/hdPartida\.carrega\(/g) || []).length === 1,
    'HD5 · o kit é solicitado uma vez, depois da cena e antes de iniciar');
  cobra(/function aplicaDegrau\(i\) \{[^}]*[\s\S]{0,800}?hdPartida\.ajusta\(\)/.test(srcMain),
    'HD5 · aplicaDegrau ajusta o kit HD');
  cobra(/await hdPartida\.pronto\(\);[\s\S]{0,500}?if \(lancamentoPerdeu\(meuLancamento\)\) return;\s*hideLoading\(\);/.test(srcMain),
    'HD5 · após esperar o kit, confere o lançamento antes de revelar');
  cobra(/contido: WEAK_HW \|\| POINTER_COARSE/.test(srcMain), 'HD5 · máquina fraca e aparelho de toque preservam o perfil contido');

  const quadro = srcMain.match(/  if \(game && !game\.preparando && !csOpen[^\n]*[\s\S]*?(?= else if \(!game\))/)?.[0];
  const atualizarPartida = srcMain.match(/^function atualizarPartida\([^\n]*\) \{[\s\S]*?^\}/m)?.[0];
  const revela = srcMain.match(/  await hdPartida\.pronto\(\);[\s\S]*?  \/\/ registra nick/)?.[0]?.replace('  // registra nick', '');
  if (!atualizarPartida) throw new Error('Adaptador de atualização de main.js não encontrado');
  if (quadro && revela) for (const [online, mapa] of [[false, 'velho_oeste'], [true, 'velho_oeste'], [false, 'amazonia']]) {
    let tempo = 0, naRevelacao, libera;
    const partida = { _mapId: mapa, online, update: (dt) => { tempo += dt; } };
    const { hdPartida } = contexto(partida, { controleHD: () => ({
      solta() {}, revela() {}, pronto: () => new Promise((ok) => { libera = ok; }),
    }) });
    hdPartida.carrega(partida, () => true);
    const app = { hdPartida, game: partida, csOpen: false, dtReal: 0.05, avancarQuadro, meuLancamento: 1,
      lancamentoPerdeu: () => false, hideLoading: () => { naRevelacao = tempo; },
    };
    const desenha = () => runInNewContext(atualizarPartida + '\n' + quadro, app);
    desenha();
    const andamento = runInNewContext(`(async () => { ${revela} })()`, app);
    desenha();
    libera('pronto');
    await andamento;
    desenha();
    const esperado = !online && mapa === 'velho_oeste' ? 0 : 0.1;
    cobra(naRevelacao === esperado && tempo === esperado + 0.05, `HD7 · relógio na revelação (${mapa}, online=${online})`);
  }

  const tabela = [...srcPartida.matchAll(/(\w+): \{\s*fonte: '\.\/([\w.]+)', exportacao: '(\w+)'/g)];
  const orfas = tabela.filter(([, , arq, fn]) => !new RegExp(`export function ${fn}\\(`).test(le(`public/js/${arq}`)));
  cobra(tabela.length > 0 && orfas.length === 0, `HD5 · ${tabela.length} mapa(s) na tabela kitHD, todos com módulo neste branch${orfas.length ? ` (faltam: ${orfas.map((o) => o[1]).join(', ')})` : ''}`);

  const semNivel = tabela.filter(([, mapa, arq]) => { const t = muta(mapa, le(`public/js/${arq}`)); return !/return \{[^\n]*\bnivel\b[^\n]*\bdesliga\(\) \{/.test(t) || !/return \{[^\n]*\bpronto\b[^\n]*\bdesliga\(\) \{/.test(t) || !/soltaTexHD\(\)/.test(t); });
  cobra(tabela.length > 0 && semNivel.length === 0, `HD6 · todo kit da tabela devolve nivel() e pronto, e solta as texturas em desliga()${semNivel.length ? ` (faltam: ${semNivel.map((o) => o[1]).join(', ')})` : ''}`);
  const dir = path.join(RAIZ, 'public/img/textures');
  const hd = fs.readdirSync(dir).filter((d) => d.startsWith('hd_')).flatMap((d) => fs.readdirSync(path.join(dir, d)).filter((a) => a.endsWith('.webp')).map((a) => `${d}/${a}`));
  const cheias = hd.filter((a) => !a.endsWith('_512.webp')), sem512 = cheias.filter((a) => !hd.includes(a.replace(/\.webp$/, '_512.webp')));
  const pendente512 = !fs.existsSync(path.join(dir, '..', 'hd-512', 'manifest.json'));
  cobra(pendente512 || (cheias.length > 0 && sem512.length === 0), pendente512 ? 'HD6 · versões 512 pendentes: manifesto ausente, rode hd:512 quando os binários forem autorizados' : `HD6 · ${cheias.length - sem512.length}/${cheias.length} texturas hd_* com a versão 512 ao lado`);
}

console.log(`\nHD-DEGRAU: ${ok} ok, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
