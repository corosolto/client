#!/usr/bin/env node
/* ============================================================================
   gatilho.mjs — QUAL PR ACORDA O PORTÃO DE NAVEGADOR E O SMOKE
   ----------------------------------------------------------------------------
   FONTE ÚNICA. O job `decide` do portao-browser.yml e do smoke-web.yml chama este
   arquivo, e a régua `eval:portaogatilho` (tools/eval/portao-gatilho-check.mjs)
   mede este mesmo padrão contra o fecho de import do que os jobs rodam.

   POR QUE SAIU DO `paths:` DO WORKFLOW (14/10/2026)
   · O `paths:` listava arquivo por arquivo e envelheceu: em 48 h, 13 PRs de jogo
     passaram sem portão (#886 e #871 em net.js, #877 em netgame.js, #867 em
     community.js), porque nenhum desses nomes estava na lista.
   · Filtro de `paths:` não deixa check nenhum quando não casa (o PR fica sem rastro
     de que o portão existiu) e o GitHub IGNORA o filtro em PR com mais de 300
     arquivos, sem aviso.
   Aqui o padrão é o fecho, por diretório, e o pulo vira um job SKIPPED visível.

   REGRA DE OURO: só se PULA com afirmação explícita. A CLI imprime `rodar=false`
   apenas quando leu a lista inteira e nada casou; lista vazia, erro de leitura,
   erro de git ou de JSON imprimem `rodar=true`. Quem chama trata qualquer coisa
   diferente de `rodar=false` como rodar.

   package.json é caso à parte: quase todo PR de régua acrescenta um script, e se
   isso acordasse o portão ele rodaria em todo PR. Ele acorda quando muda um campo
   que não é `scripts` (dependência, versão, `type`...) ou quando muda um script que
   o job usa: os passos declarados abaixo, os `npm run` aninhados neles, os pre/post
   de cada um e os de ciclo de vida do `npm ci`.

   NOME COM ACENTO: o `git diff --name-only` padrão (core.quotePath=true) devolve
   `"public/img/a\303\247\303\243o.png"`, entre aspas e em octal. Nada casa com isso e o
   portão seria PULADO, falha aberta. O decide lista com `-c core.quotePath=false -z`
   (separado por NUL, nome cru) e, por defesa, esta CLI ainda desfaz a forma com aspas.

   RASCUNHO (17/11/2026): PR draft é iteração, não candidato a merge. O decide também
   emite `pronto`: `false` SÓ quando o evento é `pull_request` e o PR é draft (valor
   exato `true`). Todo job fora de `leves` exige `pronto != 'false'` e sai SKIPPED no
   draft; o `ready_for_review` (nos `types` do `on:`) roda tudo no mesmo SHA. Saída
   ausente, push, dispatch = roda. Medido em 30 d: o portão custa ~71 runner-min por
   push e o smoke pesado (chat-desktop + smoke-cf) ~28; o `smoke` básico (5,5 min p50)
   reprovou em 10 dos 16 runs vermelhos do smoke-web, por isso é `leve` e fica no draft.

   SITE (17/11/2026): o filtro "o PR toca o site?" do cf-preview mora aqui também
   (SITE abaixo). O cf-preview decide se constrói o preview e o smoke-web decide se o
   smoke-cf espera esse preview pela MESMA lista; antes eram dois filtros e o smoke-cf
   esperava 15 min por um preview que o cf-preview tinha decidido não construir.

   Uso (CI):  git -c core.quotePath=false diff --no-renames --name-only -z BASE...HEAD \
                | BASE=<sha> HEAD=<sha> node scripts/ci/gatilho.mjs <portao|smoke|site>
   ============================================================================ */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/* O que o portão de navegador carrega: o jogo servido (public/ menos o site de docs,
   que é build estático do Docusaurus), a página que o boot abre, o que o astro dev
   compila para ela, as rotas /api que o jogo chama durante o boot, os arnêses e o
   que eles leem, a camada operacional e o próprio workflow. */
const COMUM = [
  /^public\/(?!docs\/)/,
  /^src\/pages\/index\.astro$/,
  /^src\/pages\/api\//,
  /^src\/(components|layouts|lib|data|styles)\//,
  /^astro\.config\.mjs$/,
  /^tsconfig\.json$/,
  /^(?:\.github\/actions\/setup-browser\/|scripts\/ci\/instala-deps-chromium\.sh$)/,
  /^scripts\/(aeo|module-cache|copy-wasm|install-git-hooks|adaptador|studio-pack-serving)\.mjs$/,
  /^package-lock\.json$/,
  /^scripts\/ci\/(gatilho|jobs-navegador)\.mjs$/,
  /^tools\/eval\/(mapa-de-dependencia|mutantes-do-diff)\.mjs$/,
  /^tools\/eval\/ci-navegador\.json$/,
];

/* As réguas que o lote-navegador.mjs roda. */
const LOTE_NAVEGADOR = Object.keys(JSON.parse(readFileSync(new URL('../../tools/eval/ci-navegador.json', import.meta.url), 'utf8'))).filter((passo) => passo !== 'eval:grafite:ar');

export const GATILHOS = {
  portao: {
    workflow: '.github/workflows/portao-browser.yml',
    padroes: [
      ...COMUM,
      /^tools\/eval\/(serve|passe-mock|passe-browser|harness|three-node|ak-manga-gpu-check|graffiti-census|graffiti-census-accept|ego-graffiti-census|graffiti-current-ci-check|brasilia-hd-placa-check|render-check|render-baixa-check|hud-celular-check|graffiti-current-accept|graffiti-current-browser-check|graffiti-curation-measure|graffiti-global-accept|graffiti-art-inventory|graffiti-audit|select-inflate|entrada-check|armas-check|fumaca-ao-check|selected-weapon-probe|boot-check|perfil-mobile-browser|bots-perf-browser|sertao-livestock-runtime-check|treta-vitrine-browser|lobby-arma-mao-check|mira-alinhada-check|gate-accept|toque-controles-check|vm-troca-sem-legado-browser|vm-autorado-vivo|viewmodel-network-fixture)\.mjs$/,
      /^tools\/eval\/privacy-(?:browser|choice|explicit-consent|mutations|workflow|storage|worker|transitions|effective|atomic|concurrency)-check\.mjs$/,
      /^tools\/eval\/lib\/(privacy-indexeddb-fixture|partida-parada)\.mjs$/,
      /^src\/pages\/privacidade\.astro$/,
      /^src\/cf\/worker\.ts$/,
      /^tools\/eval\/with-browser-lock\.sh$/,
      /^tools\/eval\/lib\/(?:serve-(?:eval|parent)|porta-interna|vm-palco|acervo-de-grafite)\.mjs$/,
      /^tools\/eval\/(graffiti_census|graffiti_audit|select_inflate|select_inflate_debt)\.json$/,
      /^tools\/eval\/assets-check\.mjs$/,
      /^tools\/eval\/map-fauna-curated(?:-(?:ci|collector|browser|capture))?\.(?:mjs|json)$/,
      /^tools\/eval\/map-fauna-response-proof\.mjs$/,
      /^mint-assets\.json$/,
      /^tools\/audio\/(politica|map-ids)\.mjs$/,
      /^scripts\/fetch-decals\.sh$/,
      /^tools\/viewmodels\/vm-assets\.manifest\.json$/,
      /^tools\/ops\//,
      /^tools\/eval\/lote-navegador\.mjs$/,
      /^tools\/eval\/(?:emotes-check|emote-partida-check|postura-check|canarinho-tail-check|qa-mobile-check|tp-anim3p-check|tp-reload-paired-check|remotos3p-(?:check|mutantes|mut-loader)|lobby-flavio-(?:browser|browser-gate|common|ego))\.mjs$/,
      /^tools\/eval\/lib\/(?:browser-routing|codigo-do-jogo|duration-shards|gpu-profile|mede-na-pagina|tremor-arma)\.mjs$/,
      /^tools\/canarinho-tail\.mjs$/,
      /^\.github\/workflows\/portao-browser\.yml$/,
    ],
    /* `npm run` que o workflow chama. A régua cobra os dois lados: passo novo sem
       entrada aqui é vermelho, e entrada aqui sem passo também (passo que sumiu). */
    passos: ['eval:serve', 'eval:map-fauna-curated:runtime', 'eval:grafite-atual', 'eval:select', 'eval:lobbyarmamao', 'eval:mira-public', 'eval:entrada', 'eval:perfilmobile:browser', 'eval:toquecontroles', 'eval:hudcelular', 'eval:brasilia_hd_placa', 'eval:render:medicao', 'eval:render:mutantes', 'eval:render:baixa:mutantes', 'eval:passe:browser:medicao', 'eval:passe:browser:mutantes', 'eval:vm-maos-mobile-desktop', 'eval:armas', 'eval:boot', 'eval:vm-troca-sem-legado', 'eval:sertao-livestock-runtime', 'eval:grafite:ar', ...LOTE_NAVEGADOR],
    /* Jobs que rodam também em PR draft. Os demais (fora o decide) esperam o `pronto`. */
    leves: [],
  },
  smoke: {
    workflow: '.github/workflows/smoke-web.yml',
    padroes: [
      ...COMUM,
      /^tests\/smoke\//,
      /^playwright(\.[\w-]+)?\.config\.mjs$/,
      /^\.github\/workflows\/smoke-web\.yml$/,
    ],
    passos: ['dev'],
    leves: ['smoke'],
  },
};

/* O que o build do preview Cloudflare (cf-preview.yml, `build:cf`) empacota. Sem
   tratamento especial do package.json: qualquer mudança nele reconstrói o preview. */
export const SITE = [
  /^src\//,
  /^public\//,
  /^vercel\.json$/,
  /^wrangler\.preview\.toml$/,
  /^package\.json$/,
  /^package-lock\.json$/,
  /^astro\.config\.mjs$/,
  /^middleware\.js$/,
  /^scripts\/fetch-/,
  /^scripts\/copy-wasm\.mjs$/,
  /^scripts\/prune-dist\.mjs$/,
  /^scripts\/aeo\.mjs$/,
  /^tools\/gen-asset-rev\.mjs$/,
  /^tools\/cf\//,
  /^tools\/viewmodels\/prepare_precision_preview\.mjs$/,
  /^tools\/audio\//,
  /^tools\/strip-decal-bg\.mjs$/,
  /^CHANGELOG\.md$/,
];

/* O preview é construído? Lista vazia constrói (sem saber o que mudou). */
export function decidirSite(arquivos) {
  const lista = arquivos.map((a) => a.trim()).filter(Boolean);
  if (!lista.length) return { rodar: true, motivo: 'lista de arquivos vazia: sem saber o que mudou, preview roda' };
  const casou = lista.find((a) => SITE.some((re) => re.test(a)));
  if (casou) return { rodar: true, motivo: `${casou} toca o site: preview roda` };
  return { rodar: false, motivo: `nenhum dos ${lista.length} arquivos toca o site: preview pula` };
}

/* `npm ci` roda estes do próprio pacote; o resto entra pelo pre/post de cada passo. */
const CICLO_DE_VIDA = ['preinstall', 'install', 'postinstall', 'prepublish', 'preprepare', 'prepare', 'postprepare'];

export function casa(alvo, caminho) {
  const g = GATILHOS[alvo];
  if (!g) throw new Error(`alvo desconhecido: ${alvo}`);
  return g.padroes.some((re) => re.test(caminho));
}

/* Os scripts que o job executa de fato: passos, `npm run X` aninhados, pre/post. */
export function scriptsUsados(alvo, scripts) {
  const usados = new Set();
  const fila = [...GATILHOS[alvo].passos, ...CICLO_DE_VIDA];
  while (fila.length) {
    const nome = fila.shift();
    if (usados.has(nome)) continue;
    usados.add(nome);
    for (const gancho of [`pre${nome}`, `post${nome}`]) if (scripts?.[gancho] !== undefined) fila.push(gancho);
    for (const m of String(scripts?.[nome] ?? '').matchAll(/npm (?:run(?:-script)?|run-script)\s+(?:--?[\w-]+\s+)*([\w:.-]+)/g)) fila.push(m[1]);
  }
  return usados;
}

/* package.json acorda o alvo? Lança em JSON inválido: quem chama trata como rodar. */
export function pacoteRelevante(alvo, antesTxt, depoisTxt) {
  const antes = JSON.parse(antesTxt);
  const depois = JSON.parse(depoisTxt);
  const chaves = new Set([...Object.keys(antes), ...Object.keys(depois)]);
  for (const k of chaves) {
    if (k === 'scripts') continue;
    if (JSON.stringify(antes[k]) !== JSON.stringify(depois[k])) return `package.json: campo \`${k}\` mudou`;
  }
  const usados = new Set([...scriptsUsados(alvo, antes.scripts), ...scriptsUsados(alvo, depois.scripts)]);
  for (const s of usados) {
    if ((antes.scripts || {})[s] !== (depois.scripts || {})[s]) return `package.json: script \`${s}\`, usado pelo job, mudou`;
  }
  return '';
}

/* Nome na forma C do git (`"a\303\247.png"`) volta a ser o nome cru, em UTF-8. */
export function desaspa(nome) {
  if (!/^".*"$/.test(nome)) return nome;
  const bytes = [];
  const corpo = nome.slice(1, -1);
  const SIMPLES = { n: 10, t: 9, r: 13, a: 7, b: 8, f: 12, v: 11, '"': 34, '\\': 92 };
  for (let i = 0; i < corpo.length; i++) {
    const c = corpo[i];
    if (c !== '\\') { bytes.push(...Buffer.from(c, 'utf8')); continue; }
    const oct = /^[0-7]{3}/.exec(corpo.slice(i + 1));
    if (oct) { bytes.push(parseInt(oct[0], 8)); i += 3; continue; }
    const s = SIMPLES[corpo[i + 1]];
    if (s === undefined) throw new Error(`escape desconhecido em ${nome}`);
    bytes.push(s); i += 1;
  }
  return Buffer.from(bytes).toString('utf8');
}

/* Lista do stdin: separada por NUL (`-z`) ou por linha, com a forma entre aspas desfeita. */
export function lerLista(texto) {
  return texto.split(/[\0\n]/).map((a) => a.replace(/\r$/, '')).filter((a) => a.trim()).map(desaspa);
}

/* Decide a partir da lista de arquivos. `lerPacote(ref)` devolve o texto do
   package.json naquela revisão. Devolve { rodar, motivo }. */
export function decidir(alvo, arquivos, lerPacote) {
  const lista = arquivos.map((a) => a.trim()).filter(Boolean);
  if (!lista.length) return { rodar: true, motivo: 'lista de arquivos vazia: sem saber o que mudou, roda' };
  const casou = lista.find((a) => casa(alvo, a));
  if (casou) return { rodar: true, motivo: `${casou} casa com o gatilho de ${alvo}` };
  if (lista.includes('package.json')) {
    const motivo = pacoteRelevante(alvo, lerPacote('BASE'), lerPacote('HEAD'));
    if (motivo) return { rodar: true, motivo };
  }
  return { rodar: false, motivo: `nenhum dos ${lista.length} arquivos toca o que ${alvo} mede` };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const alvo = process.argv[2];
  let veredito;
  try {
    if (alvo !== 'site' && !GATILHOS[alvo]) throw new Error(`alvo desconhecido: ${alvo || '(nenhum)'}`);
    const arquivos = lerLista(readFileSync(0, 'utf8'));
    const lerPacote = (lado) => {
      const sha = process.env[lado];
      if (!sha) throw new Error(`${lado} ausente para comparar o package.json`);
      return execFileSync('git', ['show', `${sha}:package.json`], { encoding: 'utf8' });
    };
    veredito = alvo === 'site' ? decidirSite(arquivos) : decidir(alvo, arquivos, lerPacote);
  } catch (e) {
    veredito = { rodar: true, motivo: `erro ao decidir (${e.message}): roda` };
  }
  console.error(`gatilho ${alvo}: ${veredito.motivo}`);
  console.log(`rodar=${veredito.rodar}`);
}
