/* Contrato da porta de plataforma do i18n (ADR 0009): public/js/i18n.js não lê a página — quem monta
   injeta `montarIdioma({ consulta, armazenamento, idiomaDoNavegador, geo })`. Aqui a ordem de resolução,
   o monta-uma-vez, a ligação viva de LANG e os accessors que lançam. Cada caso importa uma instância nova.
   Mutantes (`--mutante=<nome>`, provados com `--mutantes`): cada um apaga ou inverte UMA linha do fonte real. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { provaMutantes } from '../tools/eval/lib/prova-mutantes.mjs';

const MUTANTES = {
  'monta-duas-vezes': [/(?:^not ok \d+ - |^✖ )monta uma vez/, '  if (_porta) return LANG;\n', ''],
  'lang-nao-atualiza': [/(?:^not ok \d+ - |^✖ )\?lang vence/, '  LANG = escolhido;\n', ''],
  'navegador-sem-fallback': [/(?:^not ok \d+ - |^✖ )\?lang vence/, "porta.idiomaDoNavegador?.() || 'pt'", "porta.idiomaDoNavegador?.() || ''"],
  'geo-manda-sempre': [/(?:^not ok \d+ - |^✖ )a geo só decide/, 'if (_explicito || !_porta?.geo) return LANG;', 'if (!_porta?.geo) return LANG;'],
};
provaMutantes(import.meta.url, Object.fromEntries(Object.entries(MUTANTES).map(([nome, [esperada]]) => [nome, esperada])));
const mutante = (process.argv.find((a) => a.startsWith('--mutante=')) || '').slice(10);
if (mutante && !MUTANTES[mutante]) { console.error(`mutante desconhecido: ${mutante}`); process.exit(2); }

let fonte = readFileSync(new URL('../public/js/i18n.js', import.meta.url), 'utf8');
if (mutante) {
  const [, de, para] = MUTANTES[mutante];
  if (fonte.split(de).length !== 2) { console.error(`mutante ${mutante} não encaixa (âncora única)`); process.exit(2); }
  fonte = fonte.replace(de, () => para);
}
const dado = (texto) => `data:text/javascript;base64,${Buffer.from(texto).toString('base64')}`;
let selo = 0;
const nova = async () => import(dado(`${fonte}\n//${selo++}`));
const pagina = (busca = '', armazenamento = null, idiomaDoNavegador = 'en-US', geo = null) => ({
  consulta: () => busca, armazenamento: () => armazenamento, idiomaDoNavegador: () => idiomaDoNavegador, geo: () => geo,
});
const storage = (valor) => ({ getItem: () => valor });

test('sem porta fica PT e a geo não é consultada', async () => {
  const I = await nova();
  assert.equal(I.LANG, 'pt');
  assert.equal(I.tr('JOGAR'), 'JOGAR');
  assert.equal(await I.resolveGeoLang(), 'pt');
});

test('?lang vence o storage, que vence o navegador; sem navegador (arnês) o provisório é PT', async () => {
  const url = await nova(); url.montarIdioma(pagina('?lang=pt', storage('en'), 'en-US')); assert.equal(url.LANG, 'pt');
  const guardado = await nova(); guardado.montarIdioma(pagina('', storage('en'), 'pt-BR')); assert.equal(guardado.LANG, 'en');
  const lixo = await nova(); lixo.montarIdioma(pagina('?lang=xx', storage('fr'), 'pt-BR')); assert.equal(lixo.LANG, 'pt');
  const navegador = await nova(); navegador.montarIdioma(pagina('', storage('fr'), 'en-US')); assert.equal(navegador.LANG, 'en');
  const arnes = await nova(); arnes.montarIdioma(pagina('', null, '')); assert.equal(arnes.LANG, 'pt');
});

test('accessor que lança (storage bloqueado, sem URL) não derruba o boot', async () => {
  const I = await nova();
  I.montarIdioma({ consulta: () => { throw new Error('sem location'); }, armazenamento: () => { throw new Error('bloqueado'); }, idiomaDoNavegador: () => 'pt-BR' });
  assert.equal(I.LANG, 'pt');
});

test('a geo só decide sem escolha explícita; null, rejeição e idioma fora do contrato ficam no provisório', async () => {
  const decide = await nova(); decide.montarIdioma(pagina('', null, 'pt-BR', Promise.resolve({ lang: 'en' }))); assert.equal(await decide.resolveGeoLang(), 'en');
  const explicita = await nova(); explicita.montarIdioma(pagina('?lang=pt', null, 'pt-BR', Promise.resolve({ lang: 'en' }))); assert.equal(await explicita.resolveGeoLang(), 'pt');
  const nula = await nova(); nula.montarIdioma(pagina('', null, 'en-US', Promise.resolve(null))); assert.equal(await nula.resolveGeoLang(), 'en');
  const semRede = await nova(); semRede.montarIdioma(pagina('', null, 'pt-BR', Promise.reject(new Error('sem rede')))); assert.equal(await semRede.resolveGeoLang(), 'pt');
  const fora = await nova(); fora.montarIdioma(pagina('', null, 'pt-BR', Promise.resolve({ lang: 'fr' }))); assert.equal(await fora.resolveGeoLang(), 'pt');
});

test('monta uma vez: a segunda chamada no mesmo módulo (site-links.js e main.js na mesma página) não troca o idioma', async () => {
  const I = await nova();
  assert.equal(I.montarIdioma(pagina('?lang=en')), 'en');
  assert.equal(I.montarIdioma(pagina('?lang=pt')), 'en');
  assert.equal(await I.resolveGeoLang(), 'en');
});

test('quem importa LANG lê a ligação viva: depois da porta vê o idioma montado, não o do import', async () => {
  const urlDoI18n = dado(`${fonte}\n//${selo++}`);
  const I = await import(urlDoI18n);
  const consumidor = await import(dado(`import { LANG, tr } from ${JSON.stringify(urlDoI18n)};\nexport const ve = () => [LANG, tr('JOGAR')];\n`));
  assert.deepEqual(consumidor.ve(), ['pt', 'JOGAR']);
  I.montarIdioma(pagina('?lang=en'));
  assert.deepEqual(consumidor.ve(), ['en', 'PLAY']);
});
