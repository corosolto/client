/* #1518: o plantão rodou o roteiro do staging (#1450, espera #char-preview[data-character]) contra a
   produção em 1256bdbb, que não marca esse atributo; o smoke reprovava a cada 6 h sem defeito no site. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { conferir, gitLocal, shaServido, veredito } from '../../../tests/smoke/build-servido.mjs';

const PROD_1518 = '1256bdbb45d5132cbee07b4ce9a77a22fb1d2d56';
const pagina = (sha) => `<script>(function(){const GIT_SHA = "${sha}";\nconst V = "2.1.0";\nwindow.__CS_BUILD = { sha: GIT_SHA, version: V };})();</script>`;
const git = (difere) => ({ temCommit: () => true, difere: () => difere });

test('lê o commit que a página publica', () => {
  assert.equal(shaServido(pagina(PROD_1518)), PROD_1518);
  assert.equal(shaServido(pagina('')), '');
});

test('roteiro diferente do build servido reprova antes do navegador, com o arquivo e o commit', () => {
  const v = veredito({ base: 'https://www.csbrasil.online', html: pagina(PROD_1518), git: git(['tests/smoke/web-assets.spec.js']) });
  assert.equal(v.ok, false);
  assert.match(v.motivo, /web-assets\.spec\.js/);
  assert.ok(v.motivo.includes(`git restore --source=${PROD_1518} -- tests/smoke playwright.smoke.config.mjs && git clean -f -- tests/smoke`), v.motivo);
});

test('roteiro igual, host local, build sem commit ou commit fora do clone seguem para o smoke', () => {
  const html = pagina(PROD_1518);
  assert.equal(veredito({ base: 'https://www.csbrasil.online', html, git: git([]) }).ok, true);
  assert.equal(veredito({ base: 'http://127.0.0.1:4321', html, git: git(['x']) }).ok, true);
  assert.equal(veredito({ base: 'https://x.workers.dev', html: pagina(''), git: git(['x']) }).ok, true);
  assert.equal(veredito({ base: 'https://x.workers.dev', html, git: { temCommit: () => false, difere: () => ['x'] } }).ok, true);
});

test('o config do smoke liga a conferência', () => {
  const config = readFileSync(fileURLToPath(new URL('../../../playwright.smoke.config.mjs', import.meta.url)), 'utf8');
  assert.match(config, /globalSetup: '\.\/tests\/smoke\/build-servido\.mjs'/);
});

test('caso real #1518: roteiro desta árvore contra a produção de 1256bdbb', async (t) => {
  if (!gitLocal.temCommit(PROD_1518)) return t.skip('clone raso sem o commit da produção de #1518');
  const roteiroMudou = gitLocal.difere(PROD_1518, ['tests/smoke']).length > 0;
  if (!roteiroMudou) return t.skip('roteiro desta árvore é o mesmo de 1256bdbb');
  const buscar = async () => ({ text: async () => pagina(PROD_1518) });
  await assert.rejects(conferir('https://www.csbrasil.online', { fetch: buscar }), /difere do build servido/);
});

test('o fetch do build servido tem prazo e não segura o plantão', async () => {
  let opcoes;
  const buscar = async (_url, o) => { opcoes = o; return { text: async () => pagina(PROD_1518) }; };
  await conferir('https://www.csbrasil.online', { fetch: buscar, git: git([]) });
  assert.ok(opcoes?.signal instanceof AbortSignal, 'fetch sem AbortSignal');
  assert.equal(opcoes.signal.aborted, false);
});

test('spec novo não rastreado em tests/smoke conta como diferença', (t) => {
  const novo = fileURLToPath(new URL('../../../tests/smoke/zz-nao-rastreado-1518.spec.js', import.meta.url));
  writeFileSync(novo, '');
  t.after(() => rmSync(novo, { force: true }));
  assert.ok(gitLocal.difere('HEAD', ['tests/smoke']).includes('tests/smoke/zz-nao-rastreado-1518.spec.js'));
});
