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
  'toque-nasce-com-kit': ['main', (t) => tira(t, 'const hdContido = WEAK_HW || POINTER_COARSE;', 'const hdContido = WEAK_HW;'), 'HD5'],
  'folga-sem-medicao': ['kit', (t) => tira(t, 'forca ? HD_COMPLETO : folga ? aplicado : 0', 'forca ? HD_COMPLETO : aplicado'), 'HD8'],
  'sobe-apos-revelar': ['kit', (t) => tira(t, 'Math.min(nivel(), limite ?? HD_COMPLETO)', 'nivel()'), 'HD8'],
  'compat-com-hd': ['kit', (t) => tira(t, 'if (compat || contido || soComFlag) return 0;', 'if (contido || soComFlag) return 0;'), 'HD1'],
  'flag-ignorada': ['kit', (t) => tira(t, 'if (compat || contido || soComFlag) return 0;', 'if (compat || contido) return 0;'), 'HD1'],

  'forca-so-se-pronto': ['main', (t) => tira(t, "const forca = HD_Q === '1';", "const forca = HD_Q === '1' && resultado === 'pronto';"), 'HD9'],
  'limite-preso-ao-aplicado': ['kit', (t) => tira(t, 'limite = forca ? HD_COMPLETO : folga ? aplicado : 0;', 'limite = forca || folga ? aplicado : 0;'), 'HD9'],
  'importa-no-boot': ['kit', (t) => tira(t, 'if (!solto || pedindo || n === 0) return;', 'if (pedindo || n === 0) return;'), 'HD2'],
  'import-mudo': ['kit', (t) => tira(t, 'pedindo = false; aviso(e);', 'pedindo = false;'), 'HD2'],
  'import-falso-pronto': ['kit', (t) => tira(t, "aviso(e); return 'sem-kit';", "aviso(e); return 'pronto';"), 'HD2'],
  'minimo-vivo': ['kit', (t) => tira(t, 'handle.desliga(); handle = null; aplica(null, 0);', 'handle.nivel(1);'), 'HD3'],
  'sem-dispose': ['kit', (t) => tira(t, 'if (it.viva) it.t.dispose();'), 'HD4'],
  'reenvio-no-mesmo-quadro': ['kit', (t) => tira(t, 'if (it.viva === v && it.t.anisotropy !== an) agenda(() => { if (it.viva === v && itens.has(it)) { it.t.anisotropy = an; it.t.needsUpdate = true; } });', 'if (it.viva === v && it.t.anisotropy !== an) { it.t.anisotropy = an; it.t.needsUpdate = true; }'), 'HD4'],
  'sempre-1024': ['kit', (t) => tira(t, 'nivel >= HD_COMPLETO || !it.url512 ? it.url : it.url512', 'it.url'), 'HD4'],
  'degrau-nao-ajusta': ['main', (t) => tira(t, '  hdCtl?.ajusta();\n  if (game?.world?.sun)', '  if (game?.world?.sun)'), 'HD5'],
  'revela-sem-esperar': ['main', (t) => tira(t, '  await hdPronto();\n'), 'HD5'],
  'solta-antes-da-cena': ['main', (t) => tira(tira(t, '  hdCtl.solta();\n'), '  window.__game = game;\n', '  hdCtl?.solta();\n  window.__game = game;\n'), 'HD5'],
  'kit-atrasado': ['main', (t) => tira(t, 'vivo: () => !lancamentoPerdeu(meuLancamento) && window.__game === jogoHD,', 'vivo: () => window.__game === game,'), 'HD5'],
  'kit-sem-teardown': ['main', (t) => tira(t, 'try { kit?.desliga(); } finally { game?.dispose(); }', 'game?.dispose();'), 'HD5'],
  'pronto-sem-teto': ['kit', (t) => tira(t, "Promise.race([carga, new Promise((ok) => relogio(() => ok('teto'), tetoMs))])", 'carga'), 'HD2'],
  'relogio-anda-na-espera': ['main', (t) => tira(t, '  if (game && !csOpen && hdSegura) game.update(0, true);\n  else if (game && !csOpen) {', '  if (game && !csOpen) {'), 'HD7'],
  'relogio-anda-antes-da-espera': ['main', (t) => tira(tira(t, '  hdSegura = !jogoHD.online && !!kitHD && nivelHDAgora() > 0;\n'), '  const g = game, t0 = performance.now();\n', '  const g = game, t0 = performance.now();\n  hdSegura = !g.online;\n'), 'HD7'],
  'segura-sem-kit': ['main', (t) => tira(t, 'hdSegura = !jogoHD.online && !!kitHD && nivelHDAgora() > 0;', 'hdSegura = !jogoHD.online;'), 'HD7'],
  'lajes-liga-sozinho': ['main', (t) => tira(t,
    "lajes: ['./map_lajes_hd.js', 'aplicaLajesHD', {}, 'so-com-flag'],",
    "lajes: ['./map_lajes_hd.js', 'aplicaLajesHD', {}],"), 'HD5'],
  'sertao-liga-sozinho': ['main', (t) => tira(t, "{}, 'so-com-flag'],", '{}],'), 'HD5'],
  'segura-o-online': ['main', (t) => tira(t, 'hdSegura = !jogoHD.online && !!kitHD && nivelHDAgora() > 0;', 'hdSegura = true;'), 'HD7'],
  'relogio-preso': ['main', (t) => tira(t, '  hideLoading();\n  hdSegura = false;\n', '  hideLoading();\n'), 'HD7'],
  'teto-mudo': ['main', (t) => tira(t, "    console.error('kit-hd-teto', g?._mapId, DEGRAUS[escada.degrau].nome);\n"), 'HD7'],
  'falha-sem-url': ['main', (t) => tira(t, "console.error('[kit-hd] falha', jogoHD._mapId, kitHD[0], e)", "console.error('[kit-hd] falha', jogoHD._mapId, e)"), 'HD5'],
  'falha-so-no-console': ['main', (t) => tira(t, "console.error('[kit-hd] falha'", "console.warn('[kit-hd] falha'"), 'HD5'],
  'tabela-fantasma': ['main', (t) => tira(t, "    velho_oeste: ['./map_sertao_hd.js', 'aplicaSertaoHD', {}, 'so-com-flag'],", "    velho_oeste: ['./map_sertao_hd.js', 'aplicaSertaoHD', {}, 'so-com-flag'],\n    fantasma: ['./map_fantasma_hd.js', 'aplicaFantasmaHD', {}],"), 'HD5'],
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
  b.ctl.revela?.({ amostra, orcamento: 1000 / 60 });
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
  const reveladoComForca = async (forca, opcoes) => { const k = atrasado(opcoes); k.ctl.solta(); await tick(); const r = await vencido(k.ctl); k.ctl.revela({ amostra: null, orcamento: 1000 / 60, forca }); await tick(); return { k, r }; };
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
  const espera = srcMain.match(/async function hdPronto\(\) \{[\s\S]*?\n\}/)?.[0];
  if (espera) {
    const decide = async (hdQ, resultado) => { const chamadas = []; const ctl = { handle: null, pronto: async () => resultado, revela: (a) => chamadas.push(a) };
      const g = { _mapId: 'lajes', _rafFrames: 0 };
      await runInNewContext(`(${espera.replace('async function hdPronto', 'async function')})()`, { hdCtl: ctl, game: g, HD_Q: hdQ, HD_TETO_MS: 4000, performance, console: { warn() {}, error() {} },
        DEGRAUS, escada: { degrau: 0, orcamentoMs: 1000 / 60 }, document: { hidden: false }, requestAnimationFrame: (f) => f(), renderer: {}, medeQuadrosHD: async () => null, cronometroGpuHD: () => null });
      return chamadas[0]?.forca; };
    const pontaAPonta = async (hdQ) => { const k = atrasado(); k.ctl.solta(); await tick(); const g = { _mapId: 'lajes', _rafFrames: 0 }; let dispara;
      const ctl = { get handle() { return k.ctl.handle; }, pronto: () => k.ctl.pronto(4000, (ok) => { dispara = ok; }), revela: (a) => k.ctl.revela(a) };
      const andamento = runInNewContext(`(${espera.replace('async function hdPronto', 'async function')})()`, { hdCtl: ctl, game: g, HD_Q: hdQ, HD_TETO_MS: 4000, performance, console: { warn() {}, error() {} },
        DEGRAUS, escada: { degrau: 0, orcamentoMs: 1000 / 60 }, document: { hidden: false }, requestAnimationFrame: (f) => f(), renderer: {}, medeQuadrosHD: async () => null, cronometroGpuHD: () => null });
      await tick(); dispara?.(); await Promise.race([andamento, new Promise((ok) => setTimeout(ok, 50))]); await tick(); return { vivo: !!k.ctl.handle, desligados: k.visto.desligados }; };
    const comFlag = await pontaAPonta('1'), semFlagFim = await pontaAPonta(null);
    cobra(comFlag.vivo && comFlag.desligados === 0 && !semFlagFim.vivo && semFlagFim.desligados === 1,
      'HD9 · ponta a ponta (hdPronto + controleHD): com ?hd=1 o teto vencido deixa o kit vivo; sem a flag o kit sai');
    cobra(await decide('1', 'teto') === true && await decide('1', 'pronto') === true && await decide(null, 'teto') === false,
      'HD9 · hdPronto passa forca com ?hd=1 também quando o resultado é teto, e só com a flag');
  } else cobra(false, 'HD9 · hdPronto não encontrado em main.js');
} else cobra(false, 'HD9 · hd_kit.js exporta controleHD');

console.log('\n· o uso em main.js e nos kits');
{
  const corpo = (srcMain.match(/function aplicaDegrau\(i\) \{[\s\S]*?\n\}/) || [''])[0];
  cobra(/hdCtl\?\.ajusta\(\)/.test(corpo), 'HD5 · aplicaDegrau ajusta o kit HD');
  const bloco = srcMain.match(/  const kitHD = \{[\s\S]*?  hdCtl\.solta\(\);/)?.[0];
  const iGame = srcMain.indexOf('  window.__game = game;\n'), iSolta = srcMain.indexOf('hdCtl.solta();'), iStart = srcMain.indexOf('  game.start();\n', iGame);
  cobra(/nivel: nivelHDAgora/.test(srcMain) && iGame > 0 && iSolta > iGame && iStart > iSolta && (srcMain.match(/\.solta\(\)/g) || []).length === 1 && !/import\(kitHD\[0\]\)\.then/.test(srcMain),
    'HD5 · a carga do kit é solta num único lugar, depois de a cena existir e antes de game.start()');
  if (bloco && kit?.controleHD) {
    let liberaImport, aplicacoes = 0;
    const game = { _mapId: 'velho_oeste', scene: {} }, window = { __game: game };
    const app = {
      game, window, controleHD: kit.controleHD, meuLancamento: 1,
      nivelHDAgora: () => 3, lancamentoPerdeu: (n) => n !== app.geracao, geracao: 1,
      importa: () => new Promise((ok) => { liberaImport = ok; }),
    };
    runInNewContext(bloco.replace('import(kitHD[0])', 'importa(kitHD[0])'), app);
    app.geracao++; app.game = window.__game = { _mapId: 'amazonia', scene: {} };
    liberaImport({ aplicaSertaoHD: () => { aplicacoes++; } });
    await tick();
    cobra(aplicacoes === 0, `HD5 · import do Sertão concluído após troca de partida aplica ${aplicacoes} kit(s) na partida seguinte`);
  }
  const teardown = srcMain.match(/function descartaJogo\(\) \{[\s\S]*?\n\}/)?.[0];
  const ordem = [];
  const app = { hdCtl: { handle: { desliga: () => ordem.push('kit') } }, hdSegura: true,
    window: { __kitHD: {} }, game: { dispose: () => ordem.push('game') } };
  if (teardown) runInNewContext(`${teardown}\ndescartaJogo();`, app);
  cobra(ordem.join(',') === 'kit,game' && app.hdCtl === null && app.window.__kitHD === null && !app.hdSegura,
    `HD5 · a saída descarta o kit antes da partida, resta ordem [${ordem.join(', ')}]`);
  cobra(/game\.start\(\);[\s\S]{0,2000}?await hdPronto\(\);[\s\S]{0,500}?if \(lancamentoPerdeu\(meuLancamento\)\) return;\s*hideLoading\(\);/.test(srcMain) && /await ctl\.pronto\(HD_TETO_MS\)/.test(srcMain),
    'HD5 · a revelação da partida espera hdPronto(), com teto, e a guarda de lançamento perdido vem depois');
  cobra(/nivelHD\(\{ hdQ: HD_Q, compat: COMPAT_MODE, contido: hdContido, soComFlag: hdSoComFlag, degrau: escada\.degrau \}\)/.test(srcMain), 'HD5 · o nível lê ?hd, COMPAT_MODE, máquina contida, a marca so-com-flag e o degrau da escada');
  cobra(/hdSoComFlag = kitHD\?\.\[3\] === 'so-com-flag';/.test(srcMain), 'HD5 · a marca so-com-flag da tabela chega à decisão');
  cobra(/velho_oeste: \['\.\/map_sertao_hd\.js', 'aplicaSertaoHD', \{\}, 'so-com-flag'\],/.test(srcMain), 'HD5 · o Sertão segue atrás de ?hd=1 (so-com-flag) até o dono liberar o padrão');
  cobra(/lajes: \['\.\/map_lajes_hd\.js', 'aplicaLajesHD', \{\}, 'so-com-flag'\],/.test(srcMain), 'HD5 · Lajes segue atrás de ?hd=1 (so-com-flag)');
  const inicio = srcMain.match(/  game\.start\(\);\n[\s\S]*?  \/\/ registra nick/)?.[0];
  const espera = srcMain.match(/async function hdPronto\(\) \{[\s\S]*?\n\}/)?.[0];
  const quadro = srcMain.match(/  if \(game && !csOpen[^\n]*[\s\S]*?(?= else if \(!game\))/)?.[0];
  if (bloco && inicio && espera && quadro) {
    for (const [online, mapa] of [[false, 'velho_oeste'], [true, 'velho_oeste'], [false, 'amazonia']]) {
      let tempo = 0, liberaHD;
      const quadros = [], tempos = [];
      const game = { _mapId: mapa, online, start() {}, update(dt) { tempo += dt; } };
      const app = { game, window: { __game: game }, meuLancamento: 1, lancamentoPerdeu: () => false,
        controleHD: () => ({ solta() {}, revela() {}, pronto: () => new Promise((ok) => { liberaHD = ok; }) }),
        nivelHDAgora: () => 3, document: { getElementById: () => null }, tr: (s) => s, hdSegura: false, performance, HD_Q: null, escada: { orcamentoMs: 1000 / 60 }, HD_TETO_MS: 4000, csOpen: false, dtReal: 0.05, PASSO_TETO: 4,
        requestAnimationFrame: (fn) => quadros.push(fn), hideLoading: () => tempos.push(tempo) };
      const desenha = runInNewContext(`() => { ${quadro} }`, app);
      const revela = runInNewContext(`(async () => { ${bloco}\n${espera}\n${inicio}\n})()`, app);
      for (let i = 0; i < 2; i++) { desenha(); quadros.shift()(); }
      await tick();
      desenha();
      liberaHD?.('pronto');
      await revela;
      desenha();
      const revelacao = online || mapa !== 'velho_oeste' ? 3 * app.dtReal : 0;
      cobra(tempos[0] === revelacao && tempo === revelacao + app.dtReal,
        `HD7 · ${online ? 'online' : mapa === 'velho_oeste' ? 'offline com kit' : 'offline sem kit'} usa ${tempos[0]?.toFixed(3) ?? 'sem leitura'} s até a revelação e ${tempo.toFixed(3)} s após mais um quadro`);
    }
  } else cobra(false, 'HD7 · faltam os trechos de abertura, espera HD ou atualização');
  cobra(/const HD_TETO_MS = 4000;/.test(srcMain) && /console\.warn\('\[kit-hd\] teto', g\?\._mapId, Math\.round\(performance\.now\(\) - t0\), DEGRAUS\[escada\.degrau\]\.nome\)/.test(srcMain) && /console\.error\('kit-hd-teto', g\?\._mapId, DEGRAUS\[escada\.degrau\]\.nome\)/.test(srcMain),
    'HD7 · teto de 4 s na espera; teto vencido vai ao console (mapa, tempo, degrau) e ao js_error (kit-hd-teto, mapa, degrau)');
  cobra(/aviso: \(e\) => console\.error\('\[kit-hd\] falha', jogoHD\._mapId, kitHD\[0\], e\)/.test(srcMain), 'HD5 · falha de import ou de aplicação do kit vai ao js_error com mapa, URL do import e o erro original');
  cobra(/const hdContido = WEAK_HW \|\| POINTER_COARSE;/.test(srcMain),
    'HD5 · máquina fraca e aparelho de toque preservam o perfil contido');
  const tabela = [...((srcMain.match(/const kitHD = \{([\s\S]*?)\}\[game\._mapId\]/) || [])[1] || '').matchAll(/(\w+): \['\.\/([\w.]+)', '(\w+)'/g)];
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
