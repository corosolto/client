import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { HOOK, SUITES } from './suites.mjs';
import { GATILHOS } from '../../scripts/ci/gatilho.mjs';
import { comandosDaFonte, comandosShell, scriptsInvocados } from './script-invocations.mjs';

export const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
export const REGISTRO = 'tools/eval/registry.json';
export const DOCUMENTO = 'docs/docs/reguas.md';
const CONTEXTO = 'tools/eval/registry-context.json';
const NOTAS = 'tools/eval/script-notes.json';
const CLASSES = ['portao-ci', 'regua-regra', 'captura', 'one-off', 'morto'];
const ler = (arquivo) => readFileSync(resolve(RAIZ, arquivo), 'utf8');
const json = (arquivo) => JSON.parse(ler(arquivo));
const serializar = (valor) => `${JSON.stringify(valor, null, 2)}\n`;
const mutantes = (comando) => [...comando.matchAll(/--mut[a-z]*(?:=[\w-]+)?\b|[\w/.-]+(?:-mutate|-mutant|-mutation|-proof)\.mjs\b/g)].map((m) => m[0]);

export function referencias(texto, nomes) {
  const candidatos = nomes instanceof Set ? nomes : new Set(nomes);
  return [...new Set([...texto.matchAll(/(?<![\w:./-])[A-Za-z][\w:.-]*(?![\w:./-])/g)]
    .map((m) => m[0]).filter((nome) => candidatos.has(nome)))];
}

export function classificar(nome, comando, executores, refs) {
  if (nome.startsWith('//')) return 'morto';
  if (executores.length) return 'portao-ci';
  if (nome.startsWith('capture:')) return 'captura';
  if (nome.startsWith('eval:') && mutantes(comando).length) return 'regua-regra';
  if (refs.length || /^(?:pre|post)?(?:install|prepare|publish|pack|version|test|start|stop|restart)$/.test(nome)) return 'one-off';
  return 'morto';
}

export function verificarCobertura(scripts, registro) {
  const falhas = [];
  for (const nome of Object.keys(scripts)) {
    if (!registro[nome]) falhas.push(`CM4 ${nome} sem classificação: rode node tools/gen-reguas.mjs`);
    else if (!CLASSES.includes(registro[nome].classe)) falhas.push(`CM4 ${nome} com classe inválida: rode node tools/gen-reguas.mjs`);
  }
  for (const nome of Object.keys(registro)) if (!Object.hasOwn(scripts, nome)) falhas.push(`CM4 ${nome} não existe nas fontes do catálogo`);
  return falhas;
}

function arquivos() {
  return [...new Set(execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter(Boolean))].sort();
}

export function excluido(arquivo) {
  return [REGISTRO, DOCUMENTO, CONTEXTO, NOTAS, 'package.json', 'package-lock.json'].includes(arquivo)
    || /^(?:docs\/(?:build|\.docusaurus)|public\/docs|dist|\.astro)\//.test(arquivo)
    || arquivo.startsWith('docs/handoffs/') || arquivo.startsWith('tools/eval/out/');
}

export function contextoProgress(pasta, nomes) {
  const arquivo = 'KNOWN-BUGS.md';
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: pasta, encoding: 'utf8' }).trim();
  const texto = execFileSync('git', ['show', `${commit}:${arquivo}`], { cwd: pasta, encoding: 'utf8', maxBuffer: 1 << 26 });
  const conhecidos = new Set(nomes), refs = {};
  texto.split('\n').forEach((linha, i) => { for (const nome of referencias(linha, conhecidos)) (refs[nome] ??= []).push(i + 1); });
  return { fonte: `progress/${arquivo}`, commit, sha256: createHash('sha256').update(texto).digest('hex'),
    referencias: Object.fromEntries(Object.entries(refs).sort(([a], [b]) => a.localeCompare(b))) };
}

export function gerarRegistro() {
  const pacote = json('package.json').scripts;
  const notas = existsSync(resolve(RAIZ, NOTAS)) ? json(NOTAS) : {};
  if (Object.keys(notas).some((nome) => !nome.startsWith('//') || typeof notas[nome] !== 'string')) throw new Error(`${NOTAS}: só cabeçalhos // com texto`);
  for (const nome of Object.keys(notas)) if (Object.hasOwn(pacote, nome)) throw new Error(`${nome}: cabeçalho duplicado no package.json e no catálogo`);
  const todos = { ...pacote, ...notas }, nomes = Object.keys(pacote).filter((n) => !n.startsWith('//')).sort();
  const conhecidos = new Set(nomes);
  const refs = Object.fromEntries(nomes.map((n) => [n, new Set()]));
  const executores = Object.fromEntries(nomes.map((n) => [n, new Set()]));
  const adicionar = (mapa, nome, fonte) => mapa[nome]?.add(fonte);
  const fontes = arquivos().filter((f) => !excluido(f) && /(?:\.(?:md|mdx|mjs|cjs|js|ts|json|ya?ml|sh|py|txt|toml|astro)|^\.githooks\/[^/]+)$/.test(f));
  for (const arquivo of fontes) {
    const texto = ler(arquivo);
    texto.split('\n').forEach((linha, i) => { for (const nome of referencias(linha, conhecidos)) adicionar(refs, nome, `${arquivo}:${i + 1}`); });
    if (arquivo.startsWith('.github/workflows/')) {
      const workflow = parse(texto);
      for (const [job, corpo] of Object.entries(workflow?.jobs ?? {})) {
        const comandos = (corpo.steps ?? []).filter((step) => typeof step.run === 'string').flatMap((step) => comandosShell(step.run));
        for (const nome of scriptsInvocados(comandos, pacote)) adicionar(executores, nome, `${arquivo}#${job}`);
      }
    } else if (arquivo.startsWith('.githooks/') || arquivo.startsWith('scripts/ci/')) {
      for (const nome of scriptsInvocados(comandosDaFonte(arquivo, texto), pacote)) adicionar(executores, nome, arquivo);
      if (arquivo.startsWith('.githooks/')) for (const [, variavel, valores] of texto.matchAll(/for (\w+) in ([^;\n]+); do/g)) {
        if (texto.includes(`npm run "$${variavel}"`)) for (const nome of valores.trim().split(/\s+/)) adicionar(executores, nome, arquivo);
      }
    }
  }
  for (const [suite, passos] of Object.entries(SUITES)) for (const nome of passos) {
    if (!Object.hasOwn(pacote, nome)) throw new Error(`suite ${suite}: script ${nome} ausente`);
    adicionar(executores, nome, `tools/eval/suites.mjs#${suite}`);
  }
  for (const nome of Object.keys(HOOK)) adicionar(executores, nome, 'tools/eval/suites.mjs#HOOK');
  for (const [alvo, dados] of Object.entries(GATILHOS)) for (const nome of dados.passos) adicionar(executores, nome, `scripts/ci/gatilho.mjs#${alvo}`);
  for (const nome of Object.keys(json('tools/eval/ci-navegador.json'))) {
    if (!Object.hasOwn(pacote, nome)) throw new Error(`ci-navegador.json: script ${nome} ausente`);
    adicionar(executores, nome, 'tools/eval/ci-navegador.json');
  }
  const dependencias = [];
  for (const pai of nomes) for (const nome of scriptsInvocados(comandosShell(pacote[pai]), pacote, { diretos: false })) {
    adicionar(refs, nome, `package.json#${pai}`);
    dependencias.push([pai, nome]);
  }
  for (const nome of nomes) for (const prefixo of ['pre', 'post']) if (Object.hasOwn(pacote, `${prefixo}${nome}`)) {
    adicionar(refs, `${prefixo}${nome}`, `npm-lifecycle#${nome}`);
    dependencias.push([nome, `${prefixo}${nome}`]);
  }
  let mudou;
  do {
    mudou = false;
    for (const [pai, nome] of dependencias) if (executores[pai].size && !executores[nome].has(`package.json#${pai}`)) {
      adicionar(executores, nome, `package.json#${pai}`); mudou = true;
    }
  } while (mudou);
  const contexto = json(CONTEXTO);
  if (!/^[a-f0-9]{40}$/.test(contexto.commit) || !/^[a-f0-9]{64}$/.test(contexto.sha256) || !contexto.referencias) throw new Error(`${CONTEXTO}: procedência inválida`);
  for (const [nome, linhas] of Object.entries(contexto.referencias)) for (const linha of linhas) adicionar(refs, nome, `${contexto.fonte}:${linha}@${contexto.commit}`);
  const scripts = Object.fromEntries(Object.keys(todos).sort().map((nome) => {
    const comentario = nome.startsWith('//'), usos = [...(executores[nome] ?? [])].sort(), citacoes = [...(refs[nome] ?? [])].sort();
    const provas = comentario ? [] : [...new Set(mutantes(todos[nome]))];
    const classe = classificar(nome, todos[nome], usos, citacoes);
    const motivo = comentario ? 'Cabeçalho documental; não é comando executável.'
      : usos.length ? 'Citado por executor ou chamado por script de executor.'
        : provas.length ? 'Comando contém chamada explícita de mutação; preservar para revisão.'
          : citacoes.length ? 'Referenciado fora dos executores catalogados; preservar.'
            : classe === 'captura' ? 'Comando de captura; execução manual.'
              : classe === 'one-off' ? 'Entrada implícita do ciclo npm; preservar.'
                : 'Sem referência nas fontes examinadas; candidato a investigação, sem autorização de remoção.';
    return [nome, { classe, origem: Object.hasOwn(notas, nome) ? NOTAS : 'package.json', motivo,
      ...(comentario ? { texto: todos[nome] } : { executores: usos, referencias: citacoes, mutantes: provas }) }];
  }));
  return { formato: 1, fontes: fontes.length, contexto: { fonte: contexto.fonte, commit: contexto.commit, sha256: contexto.sha256 }, scripts };
}

const celula = (texto) => String(texto).replace(/&/g, '&amp;').replace(/[<>{}|`]/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\n/g, ' ');
export function gerarDocumento(registro) {
  const entradas = Object.entries(registro.scripts), reais = entradas.filter(([n]) => !n.startsWith('//'));
  const fora = reais.filter(([n, d]) => n.startsWith('eval:') && !d.executores.length);
  const texto = ["---", 'id: reguas', 'title: Catálogo dos scripts e réguas', 'sidebar_label: Catálogo de réguas', '---', '',
    '# Catálogo dos scripts e réguas', '',
    'Gerado por `node tools/gen-reguas.mjs`. Edite as fontes, nunca esta página nem `tools/eval/registry.json`.', '',
    'A classificação lê os jobs dos workflows (sem rótulos e comentários), as listas exportadas de `suites.mjs`, o `HOOK`, `ci-navegador.json`, hooks e `scripts/ci`. Segue chamadas entre scripts e o ciclo pre/post do npm. Uma citação por executor não prova que o passo mediu, passou ou é obrigatório.', '',
    'Referências conservadoras vêm dos arquivos de texto versionados (incluindo docs, skills e testes) e dos arquivos novos não ignorados. Saídas deste catálogo, notas migradas e handoffs ficam fora da busca para não criarem uso circular. O registro inclui o snapshot de `progress/KNOWN-BUGS.md` com commit e SHA-256; ele é evidência histórica, não uma consulta ao estado atual do progress.', '',
    'Precedência: cabeçalho documental → portão → captura → eval com chamada explícita de mutação → referência/ciclo npm → sem referência. `morto` significa candidato a investigação ou cabeçalho documental. Ausência de referência não autoriza apagar; mutantes precisam ser executados e o progress atual consultado antes de E4. `one-off` agrupa entradas manuais referenciadas e não comprova que sejam descartáveis.', '',
    '{/* BEGIN:GERADO:registro_reguas */}', '',
    `Scripts no package.json: **${entradas.filter(([, d]) => d.origem === 'package.json').length}**. Comandos executáveis: **${reais.length}**. Cabeçalhos documentais: **${entradas.length - reais.length}**. Arquivos locais examinados: **${registro.fontes}**.`, '',
    '| Classe | Entradas |', '|---|---:|',
    ...CLASSES.map((classe) => `| ${classe} | ${entradas.filter(([, d]) => d.classe === classe).length} |`), '',
    '## Evals fora dos executores', '',
    `**${fora.length}** entradas. Esta lista é derivada dos executores atuais; não é lista de remoção.`, '',
    '| Script | Motivo para preservar ou investigar | Evidência |', '|---|---|---|',
    ...fora.map(([nome, d]) => `| \`${nome}\` | ${celula(d.motivo)} | ${celula(d.referencias[0] ?? d.mutantes[0] ?? 'Nenhuma referência encontrada')} |`), '',
    '## Inventário completo', '', '| Script | Classe | Executor ou referência |', '|---|---|---|',
    ...entradas.map(([nome, d]) => {
      const evidencias = [...(d.executores ?? []), ...(d.referencias ?? [])];
      const resumo = evidencias.slice(0, 2).join('; ') + (evidencias.length > 2 ? `; demais no registro (${evidencias.length} no total)` : '');
      return `| \`${nome}\` | ${d.classe} | ${celula(d.texto ?? (resumo || d.motivo))} |`;
    }), '',
    '{/* END:GERADO:registro_reguas */}', ''];
  return texto.join('\n');
}

export function verificarRegistro({ mutante, esperado: entrada } = {}) {
  const esperado = structuredClone(entrada ?? gerarRegistro()), atual = json(REGISTRO);
  if (mutante === 'script-sem-classe') esperado.scripts['zz:registry-proof'] = { classe: 'one-off', origem: 'package.json', motivo: 'Mutação', executores: [], referencias: [], mutantes: [] };
  if (mutante === 'classe-invalida') atual.scripts[Object.keys(atual.scripts)[0]].classe = 'invalida';
  if (mutante === 'registro-orfao') atual.scripts['zz:registry-orphan'] = { classe: 'one-off' };
  const falhas = verificarCobertura(esperado.scripts, atual.scripts);
  if (serializar(atual) !== serializar(esperado)) falhas.push(`CM4 ${REGISTRO} desatualizado: rode node tools/gen-reguas.mjs`);
  const documento = ler(DOCUMENTO) + (mutante === 'doc-velha' ? '\nmutação\n' : '');
  if (documento !== gerarDocumento(esperado)) falhas.push(`CM4 ${DOCUMENTO} desatualizado: rode node tools/gen-reguas.mjs`);
  return falhas;
}

export { serializar };
