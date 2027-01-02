#!/usr/bin/env node
/* ============================================================================
   conteudo-em-pasta-check.mjs — MAPA NOVO CABE EM UMA PASTA?
   ----------------------------------------------------------------------------
   Em 02/01/2027 o Córrego estava escrito à mão em 9 arquivos: quem queria fazer um mapa
   precisava achar cada tabela. Agora o mapa mora em public/js/mapas/<id>/ e o resto é gerado.

   Cláusulas:
     CP1 toda ficha está completa e o índice gerado está em dia.
     CP2 mapa em pasta não é citado por arquivo escrito à mão fora da pasta dele.
     CP3 a lista de mapas ainda escritos em maps.js só diminui: mapa novo nasce em pasta.
     CP4 o jogo enxerga a ficha: nome, modo, posição, objetos, luz, grafite, categoria, autor e inglês.

   Uso: node tools/eval/conteudo-em-pasta-check.mjs [--mutantes]
   ============================================================================ */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAPS } from './harness.mjs';
import { ARTE_POR_MAPA } from '../../public/js/graffiti_ownership.js';
import { LOOK } from '../../public/js/look.js';
import { luzDoMapa } from '../../public/js/luz-global.js';
import { MAP_CATS, MAP_AUTOR, MAP_DATA } from '../../public/js/mapcat.js';
import { MAPAS_PARADOS } from '../../public/js/maps.js';
import { errosDaFicha, leFichas, textosDoIndice } from '../gen-conteudo.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/* Ainda em maps.js. Ao mudar um mapa para a pasta, tire daqui; nome novo não entra. */
const FORA_DA_PASTA = ['campomorro', 'mansao', 'amazonia', 'escadao', 'praca_poderes', 'piscina_treta', 'loja_h', 'ferro_velho', 'quebrada', 'corrego',
  'lajes', 'posto_treta', 'obras_prefeitura', 'atacadao_treta', 'velho_oeste', 'invasao_javaporcos', 'distrito_rural', 'vila_da_mata',
  'operacao_flavio', 'penitenciaria', 'praca_poderes_hd', 'lisboa_rossio', 'invasao_morro'];
const GERADO = /^public\/js\/(?:mapas\/(?:indice|cenas)|graffiti_layout|audio_manifest)\.js$|\.generated\.ts$/;

const le = (arquivo) => readFileSync(path.join(RAIZ, arquivo), 'utf8');
const arvore = (pasta) => readdirSync(path.join(RAIZ, pasta), { recursive: true }).map((f) => `${pasta}/${f.split(path.sep).join('/')}`);
/* O idioma é lido uma vez, na carga: o menu em inglês precisa de um processo próprio. */
const EM_INGLES = `const { montarIdioma, tr } = await import('./public/js/i18n.js'); montarIdioma({ consulta: () => '?lang=en' }); await import('./public/js/mapcat.js'); const { FICHAS } = await import('./public/js/mapas/indice.js');
  console.log(JSON.stringify(Object.fromEntries(Object.values(FICHAS).flatMap((f) => [f.nome, f.descricao]).map((s) => [s, tr(s)]))));`;
const emIngles = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', EM_INGLES], { cwd: RAIZ, encoding: 'utf8' }));
const disco = {
  fichas: await leFichas(RAIZ),
  indice: Object.fromEntries(Object.keys(textosDoIndice({})).map((f) => [f, le(f)])),
  fontes: new Map([...arvore('public/js'), ...arvore('src')].filter((f) => /\.(?:js|mjs|ts|astro)$/.test(f) && !GERADO.test(f)).map((f) => [f, le(f)])),
  registro: Object.keys(MAPS),
  jogo: { MAPS, LOOK, MAP_CATS, MAP_AUTOR, MAP_DATA, ARTE_POR_MAPA, emIngles, luzDoMapa, parados: MAPAS_PARADOS },
};

function mede({ fichas, indice, fontes, registro, jogo }) {
  const falhas = [], ids = Object.keys(fichas), igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (!ids.length) falhas.push('CP1 nenhuma ficha lida em public/js/mapas');
  for (const id of ids) for (const erro of errosDaFicha(id, fichas[id], RAIZ)) falhas.push(`CP1 ${erro}`);
  for (const [arquivo, texto] of Object.entries(textosDoIndice(fichas))) if (indice[arquivo] !== texto) falhas.push(`CP1 ${arquivo} está velho: rode \`npm run conteudo\` e comite o resultado`);
  for (const id of ids) for (const [arquivo, texto] of fontes) {
    if (!arquivo.startsWith(`public/js/mapas/${id}/`) && new RegExp(`\\b${id}\\b`).test(texto)) falhas.push(`CP2 ${arquivo} cita \`${id}\`: leve esse dado para public/js/mapas/${id}/ficha.js`);
  }
  for (const id of registro) if (!fichas[id] && !FORA_DA_PASTA.includes(id)) falhas.push(`CP3 \`${id}\` foi registrado em maps.js: mapa novo nasce em public/js/mapas/${id}/ (ficha.js e cena.js) e \`npm run conteudo\` registra`);
  for (const id of FORA_DA_PASTA) if (fichas[id] || !registro.includes(id)) falhas.push(`CP3 \`${id}\` já saiu de maps.js: tire de FORA_DA_PASTA`);
  for (const [id, f] of Object.entries(fichas)) {
    const m = jogo.MAPS[id] ?? {};
    const vistos = { nome: m.name, bandeira: m.ctfMode, props: m.props, ambience: m.ambience, look: jogo.LOOK[id] ?? null, categorias: jogo.MAP_CATS[id], autor: jogo.MAP_AUTOR[id], data: jogo.MAP_DATA[id], parado: jogo.parados.has(id), arte: jogo.ARTE_POR_MAPA[id], luz: jogo.luzDoMapa(id) };
    if (f.en && (jogo.emIngles[f.descricao] !== f.en.descricao || jogo.emIngles[f.nome] !== (f.en.nome ?? f.nome))) falhas.push(`CP4 \`en\` da ficha de ${id} não chegou ao jogo`);
    if (Number.isInteger(f.ordem) && registro.indexOf(id) !== f.ordem) falhas.push(`CP4 ${id} pede a posição ${f.ordem} e está na ${registro.indexOf(id)}`);
    for (const [campo, visto] of Object.entries(vistos)) if (!igual(visto, f[campo])) falhas.push(`CP4 \`${campo}\` da ficha de ${id} não chegou ao jogo`);
  }
  return falhas;
}

const falhas = mede(disco);
if (process.argv.includes('--mutantes')) {
  const [id] = Object.keys(disco.fichas), ficha = disco.fichas[id], semAutor = { ...ficha }; delete semAutor.autor;
  const com = (muda) => ({ ...disco, ...muda }), fonte = (arquivo, texto) => com({ fontes: new Map(disco.fontes).set(arquivo, `${disco.fontes.get(arquivo)}\n${texto}`) });
  const trocaFicha = (f) => ({ fichas: { [id]: f }, indice: textosDoIndice({ [id]: f }) });
  const MUTANTES = {
    'ficha sem autor': ['CP1', com(trocaFicha(semAutor))],
    'campo que não existe': ['CP1', com(trocaFicha({ ...ficha, piso: 'grass' }))],
    'passo sem som': ['CP1', com(trocaFicha({ ...ficha, passo: 'lama' }))],
    'ficha mudou e o índice não': ['CP1', com({ fichas: { [id]: { ...ficha, nome: 'Outro nome' } } })],
    'mapa no menu sem site.js': ['CP1', com({ fichas: { ...disco.fichas, parque_treta: { ...disco.fichas.parque_treta, parado: false } } })],
    'tradução não chega ao jogo': ['CP4', com({ jogo: { ...disco.jogo, emIngles: {} } })],
    'mapa fora da posição pedida': ['CP4', com({ registro: disco.registro.slice(1) })],
    'arte do mapa não chega ao grafite': ['CP4', com({ jogo: { ...disco.jogo, ARTE_POR_MAPA: {} } })],
    'luz da ficha não chega ao render': ['CP4', com({ jogo: { ...disco.jogo, luzDoMapa: () => undefined } })],
    'pasta sem cena': ['CP1', com({ fichas: { ...disco.fichas, sem_cena: ficha } })],
    'nome do mapa volta para look.js': ['CP2', fonte('public/js/look.js', `LOOK.${id} = {};`)],
    'mapa novo escrito em maps.js': ['CP3', com({ registro: [...disco.registro, 'mapa_de_prova'] })],
    'look.js ignora a ficha': ['CP4', com({ jogo: { ...disco.jogo, LOOK: {} } })],
  };
  for (const [nome, [clausula, arvoreMutada]] of Object.entries(MUTANTES)) {
    const novas = mede(arvoreMutada).filter((f) => !falhas.includes(f));
    if (novas.some((f) => f.startsWith(clausula))) console.log(`  mutante "${nome}": ${clausula} acendeu`);
    else falhas.push(`mutante "${nome}" não acendeu ${clausula}: régua cega`);
  }
}
for (const falha of falhas) console.error(`✗ ${falha}`);
if (!falhas.length) console.log(`✓ ${Object.keys(disco.fichas).length} mapa(s) em pasta, ${FORA_DA_PASTA.length} ainda em maps.js`);
process.exit(falhas.length ? 1 : 0);
