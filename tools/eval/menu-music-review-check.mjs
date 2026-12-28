#!/usr/bin/env node
/* Gate do laboratório de curadoria. Não toca áudio: prova que a tela normal continua
   aleatória, o laboratório fixa a faixa e os vereditos não saem do navegador. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const MAIN = readFileSync('public/js/main.js', 'utf8');
const MUSICA = readFileSync('public/js/musica-menu.js', 'utf8');
const HTML = readFileSync('src/pages/index.astro', 'utf8');
const CSS = readFileSync('public/style.css', 'utf8');
const GENERATOR = readFileSync('tools/gen-audio-manifest.mjs', 'utf8');
const BUILDER = readFileSync('scripts/build-audio-pack.mjs', 'utf8');
const { MENU_MUSIC_ACTIVE_IDS } = await import('../../public/js/menu-music-selection.js');
const { JAVAPORCO_GRAVACOES } = await import('../../public/js/data/javaporcos_audio.js');
const erros = [];
const expected = ['m11', 'm14', 'm16', 'm17', 'm22'];
const opaqueRef = (id) => `audio/a/${createHash('sha1').update(`fixture-${id}`).digest('hex').slice(0, 16)}.mp3`;

if (JSON.stringify(MENU_MUSIC_ACTIVE_IDS) !== JSON.stringify(expected)) {
  erros.push(`MMR0 curadoria ativa divergiu: ${MENU_MUSIC_ACTIVE_IDS.join(', ')}.`);
}

if (!MUSICA.includes("get('menumusiclab') === '1'") || !MUSICA.includes("get('menutrack')")) {
  erros.push('MMR1 query de revisão/faixa determinística ausente.');
}
if (!MUSICA.includes("'csbr-menu-music-review-v1'") || !MUSICA.includes("verdicts[id] = verdict")) {
  erros.push('MMR2 manter/remover não persiste localmente.');
}
if (!MUSICA.includes("MANTER: ${list('manter')") || !MUSICA.includes("REMOVER: ${list('remover')")) {
  erros.push('MMR3 resultado da curadoria não pode ser copiado.');
}
if (!MUSICA.includes('if (!revisao) escolheu(')) {
  erros.push('MMR4 laboratório polui a telemetria de escolha musical.');
}
if (!MUSICA.includes("import { MENU_MUSIC_ACTIVE_IDS } from './menu-music-selection.js'")
  || !MUSICA.includes('ativas.has(idDaFaixa(url))')) {
  erros.push('MMR4c jogo normal não filtra o manifest pela curadoria nominal aprovada.');
}
if (!MUSICA.includes('?review=${encodeURIComponent(versao)}')) {
  erros.push('MMR4b A/B pode reutilizar um MP3 antigo do cache com o mesmo mNN.');
}
if (!MAIN.includes("if (menuMusica.revisao) params.set('debug', '1')")
  || !MAIN.includes("const testMode = params.get('debug') === '1' || !!inspectionScreen")) {
  erros.push('MMR5 laboratório não desliga telemetria/presença da sessão de teste.');
}
for (const id of ['mmr-prev', 'mmr-next', 'mmr-restart', 'mmr-keep', 'mmr-reject', 'mmr-clear', 'mmr-copy']) {
  if (!MUSICA.includes(`id=\"${id}\"`) || !MUSICA.includes(`byId('${id}').onclick`)) erros.push(`MMR6 controle ${id} incompleto.`);
}
if (!MUSICA.includes('id="mmr-list"')
  || !MUSICA.includes('data-track-index="${index}"')
  || !MUSICA.includes("item.onclick = () => play(Number(item.dataset.trackIndex))")) {
  erros.push('MMR6b catálogo completo não permite abrir cada faixa diretamente.');
}
if (!CSS.includes('#menu-music-review[data-verdict="manter"]')
  || !CSS.includes('#menu-music-review[data-verdict="remover"]')
  || !CSS.includes('.mmr-list-item[data-verdict="manter"]')
  || !CSS.includes('.mmr-list-item[data-verdict="remover"]')) {
  erros.push('MMR7 estado manter/remover não aparece visualmente.');
}
if (!GENERATOR.includes('menuMusic.filter((url) => activeMenuPaths.has(url))')) {
  erros.push('MMR8 gerador de produção não reduz o manifest às faixas aprovadas.');
}
if (!BUILDER.includes('const menuFiles = new Set((manifesto.menuMusic || [])')
  || !BUILDER.includes('if (!menuFiles.has(f)')) {
  erros.push('MMR9 empacotador ainda pode copiar faixas removidas da curadoria.');
}
if (!HTML.includes('id="hub-music-toggle"') || !MUSICA.includes('ajustes.menuMusic !== false')) {
  erros.push('MMR10 controle persistente da música não aparece no topo ou não governa o player.');
}

const temp = mkdtempSync(join(tmpdir(), 'csbr-menu-pack-'));
try {
  const audio = join(temp, 'public', 'audio');
  const menu = join(audio, 'menu-music');
  const opaque = join(audio, 'a');
  mkdirSync(menu, { recursive: true });
  mkdirSync(opaque, { recursive: true });
  const probe = (ids) => {
    rmSync(menu, { recursive: true, force: true });
    rmSync(opaque, { recursive: true, force: true });
    mkdirSync(menu);
    mkdirSync(opaque);
    for (const id of ids) {
      writeFileSync(join(menu, `${id}.mp3`), `fixture-${id}`);
      writeFileSync(join(opaque, opaqueRef(id).slice('audio/a/'.length)), `fixture-${id}`);
    }
    for (const { file } of Object.values(JAVAPORCO_GRAVACOES)) {
      writeFileSync(join(temp, 'public', file), 'fixture-javaporco');
    }
    writeFileSync(join(audio, 'manifest.json'), JSON.stringify({
      _privateBuild: { format: 'content-addressed-v1' },
      menuMusic: ids.map(opaqueRef),
    }));
    return spawnSync(process.execPath, ['tools/gen-audio-manifest.mjs', '--check', `--raiz=${audio}`], { encoding: 'utf8' });
  };
  const antigo = probe(['m03', 'm05', 'm10', ...expected]);
  if (antigo.status === 0 || !antigo.stderr.includes('manifesto privado contém 8 músicas')) {
    erros.push('MMR11 pacote privado antigo de oito faixas não foi recusado.');
  }
  const atual = probe(expected);
  if (atual.status !== 0) erros.push(`MMR12 pacote privado de cinco faixas foi recusado: ${atual.stderr.trim()}`);
  writeFileSync(join(opaque, opaqueRef('m03').slice('audio/a/'.length)), 'fixture-m03');
  writeFileSync(join(audio, 'manifest.json'), JSON.stringify({
    _privateBuild: { format: 'content-addressed-v1' },
    menuMusic: [opaqueRef('m03'), ...expected.slice(1).map(opaqueRef)],
  }));
  const faixaTrocada = spawnSync(process.execPath,
    ['tools/gen-audio-manifest.mjs', '--check', `--raiz=${audio}`], { encoding: 'utf8' });
  if (faixaTrocada.status === 0 || !faixaTrocada.stderr.includes('não corresponde ao espelho instrumental')) {
    erros.push('MMR12c referência opaca trocada não foi recusada.');
  }
  rmSync(join(opaque, opaqueRef('m03').slice('audio/a/'.length)));
  writeFileSync(join(audio, 'manifest.json'), JSON.stringify({
    _privateBuild: { format: 'content-addressed-v1' },
    menuMusic: expected.map(opaqueRef),
  }));
  writeFileSync(join(menu, 'm03.mp3'), 'fixture');
  const espelhoAntigo = spawnSync(process.execPath,
    ['tools/gen-audio-manifest.mjs', '--check', `--raiz=${audio}`], { encoding: 'utf8' });
  if (espelhoAntigo.status === 0 || !espelhoAntigo.stderr.includes('espelho contém músicas fora da seleção')) {
    erros.push('MMR12b espelho privado com música removida não foi recusado.');
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

// Fase 6: o buildCommand da Vercel morreu com o vercel.json; a invariante MMR13
// (pacote privado de áudio instalado antes de compilar) mora no `build:cf`.
const buildSteps = (JSON.parse(readFileSync('package.json', 'utf8')).scripts['build:cf'] || '').split(' && ');
const fetchStep = buildSteps.indexOf('bash scripts/fetch-audio.sh');
const audioCheckStep = buildSteps.indexOf('npm run audio:check');
const buildStep = buildSteps.findIndex((s) => /astro build|npm run build/.test(s));
if (!(fetchStep >= 0 && buildStep > fetchStep)) {
  erros.push('MMR13 build:cf não instala o pacote privado de áudio antes de compilar.');
}

if (erros.length) {
  console.error(`MENU MUSIC REVIEW: ${erros.length} falha(s)`);
  for (const erro of erros) console.error(`  x ${erro}`);
  process.exit(1);
}
console.log('MENU MUSIC REVIEW: verde - catálogo reversível e 5 faixas instrumentais na rotação/pack.');
