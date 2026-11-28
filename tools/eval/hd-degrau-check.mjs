#!/usr/bin/env node
/* RÉGUA DO KIT HD PELO DEGRAU — o HD entra sem ?hd=1 e não pode custar quadro a ninguém.
   Mede o código que o jogo usa (public/js/hd_kit.js) e o USO dele em main.js e nos kits.

     HD1  tabela de decisão: ?hd=0 desliga, ?hd=1 força o completo, modo compatibilidade e máquina
          contida ficam sem HD, e sem flag vale o campo `hd` do degrau (3, 3, 2, 2, 1, 1, 0, 0)
     HD2  o módulo do kit não é importado antes de live + ocioso; falha de import vira aviso
     HD3  no degrau `minimo` nenhuma textura do kit fica viva
     HD4  ao descer de degrau as 1024 recebem dispose() e entram as 512; no nível só-cor o relevo vira plano
     HD5  main.js usa o controle: aplicaDegrau ajusta o kit, a carga espera `live`, e a tabela só aponta
          para módulo que existe neste branch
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

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const le = (rel) => { try { return fs.readFileSync(path.join(RAIZ, rel), 'utf8'); } catch { return ''; } };
const tira = (t, a, b = '') => { if (!t.includes(a)) throw new Error(`mutante sem âncora: ${a}`); return t.replace(a, b); };

const MUTANTES = {
  'sem-hd0': ['kit', (t) => tira(t, "if (hdQ === '0') return 0;"), 'HD1'],
  'sem-hd1': ['kit', (t) => tira(t, "if (hdQ === '1') return HD_COMPLETO;"), 'HD1'],
  'compat-com-hd': ['kit', (t) => tira(t, 'if (compat || contido) return 0;', 'if (contido) return 0;'), 'HD1'],
  'importa-no-boot': ['kit', (t) => tira(t, 'if (!solto || pedindo || n === 0) return;', 'if (pedindo || n === 0) return;'), 'HD2'],
  'import-mudo': ['kit', (t) => tira(t, 'pedindo = false; aviso(e);', 'pedindo = false;'), 'HD2'],
  'minimo-vivo': ['kit', (t) => tira(t, 'handle.desliga(); handle = null; aplica(null, 0);', 'handle.nivel(1);'), 'HD3'],
  'sem-dispose': ['kit', (t) => tira(t, 'if (it.viva) it.t.dispose();'), 'HD4'],
  'sempre-1024': ['kit', (t) => tira(t, 'nivel >= HD_COMPLETO || !it.url512 ? it.url : it.url512', 'it.url'), 'HD4'],
  'degrau-nao-ajusta': ['main', (t) => tira(t, '  hdCtl?.ajusta();\n  if (game?.world?.sun)', '  if (game?.world?.sun)'), 'HD5'],
  'solta-no-boot': ['main', (t) => tira(t, "if (meuJogo.state !== 'live') return;\n      clearInterval(esperaHD);", 'clearInterval(esperaHD);'), 'HD5'],
  'tabela-fantasma': ['main', (t) => tira(t, "    lajes: ['./map_lajes_hd.js', 'aplicaLajesHD', {}],", "    lajes: ['./map_lajes_hd.js', 'aplicaLajesHD', {}],\n    fantasma: ['./map_fantasma_hd.js', 'aplicaFantasmaHD', {}],"), 'HD5'],
  'kit-sem-nivel': ['lajes', (t) => tira(t, 'cobertura: cob, nivel, desliga() {', 'cobertura: cob, desliga() {'), 'HD6'],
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
  cobra(antes === 0 && a.visto.imports === 1 && !!a.ctl.handle, `HD2 · ${antes} import antes de live + ocioso, ${a.visto.imports} depois`);
  const f = bancada({ falha: true });
  f.ctl.solta(); await tick(); await tick();
  cobra(f.visto.avisos === 1 && !f.ctl.handle, `HD2 · import que falha vira ${f.visto.avisos} aviso, sem kit aplicado`);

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

console.log('\n· o uso em main.js e nos kits');
{
  const corpo = (srcMain.match(/function aplicaDegrau\(i\) \{[\s\S]*?\n\}/) || [''])[0];
  cobra(/hdCtl\?\.ajusta\(\)/.test(corpo), 'HD5 · aplicaDegrau ajusta o kit HD');
  const bloco = (srcMain.match(/hdCtl = controleHD\(\{[\s\S]*?\n {2}\}\n/) || [''])[0];
  cobra(/nivel: nivelHDAgora/.test(bloco) && /if \(meuJogo\.state !== 'live'\) return;\s*clearInterval\(esperaHD\);[\s\S]*meuHD\.solta\(\)/.test(bloco)
    && (srcMain.match(/\.solta\(\)/g) || []).length === 1 && !/import\(kitHD\[0\]\)\.then/.test(srcMain),
    'HD5 · a carga do kit só é solta depois de state === live, num único lugar');
  cobra(/nivelHD\(\{ hdQ: HD_Q, compat: COMPAT_MODE, contido: hdContido, degrau: escada\.degrau \}\)/.test(srcMain), 'HD5 · o nível lê ?hd, COMPAT_MODE, máquina contida e o degrau da escada');
  const tabela = [...((srcMain.match(/const kitHD = \{([\s\S]*?)\}\[game\._mapId\]/) || [])[1] || '').matchAll(/(\w+): \['\.\/([\w.]+)', '(\w+)'/g)];
  const orfas = tabela.filter(([, , arq, fn]) => !new RegExp(`export function ${fn}\\(`).test(le(`public/js/${arq}`)));
  cobra(tabela.length > 0 && orfas.length === 0, `HD5 · ${tabela.length} mapa(s) na tabela kitHD, todos com módulo neste branch${orfas.length ? ` (faltam: ${orfas.map((o) => o[1]).join(', ')})` : ''}`);

  const semNivel = tabela.filter(([, mapa, arq]) => { const t = muta(mapa, le(`public/js/${arq}`)); return !/\bnivel, desliga\(\) \{/.test(t) || !/soltaTexHD\(\)/.test(t); });
  cobra(tabela.length > 0 && semNivel.length === 0, `HD6 · todo kit da tabela devolve nivel() e solta as texturas em desliga()${semNivel.length ? ` (faltam: ${semNivel.map((o) => o[1]).join(', ')})` : ''}`);
  const dir = path.join(RAIZ, 'public/img/textures');
  const hd = fs.readdirSync(dir).filter((d) => d.startsWith('hd_')).flatMap((d) => fs.readdirSync(path.join(dir, d)).filter((a) => a.endsWith('.webp')).map((a) => `${d}/${a}`));
  const cheias = hd.filter((a) => !a.endsWith('_512.webp')), sem512 = cheias.filter((a) => !hd.includes(a.replace(/\.webp$/, '_512.webp')));
  cobra(cheias.length > 0 && sem512.length === 0, `HD6 · ${cheias.length - sem512.length}/${cheias.length} texturas hd_* com a versão 512 ao lado`);
}

console.log(`\nHD-DEGRAU: ${ok} ok, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
