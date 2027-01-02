import { parse } from 'acorn';

export function comandosShell(texto) {
  const partes = [];
  let parte = '', aspas = '', escape = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (escape) { parte += c; escape = false; continue; }
    if (c === '\\' && aspas !== "'") { parte += c; escape = true; continue; }
    if (aspas) { parte += c; if (c === aspas) aspas = ''; continue; }
    if (c === '"' || c === "'") { aspas = c; parte += c; continue; }
    if (c === '#' && (!parte || /\s$/.test(parte))) { while (i < texto.length && texto[i] !== '\n') i++; }
    if (['\n', ';', '|'].includes(c) || (c === '&' && texto[i + 1] === '&')) {
      partes.push(parte.trim()); parte = '';
      if (c === texto[i + 1]) i++;
    } else parte += c;
  }
  partes.push(parte.trim());
  return partes.filter(Boolean).map((p) => p.replace(/^(?:(?:if|then|do|!|exec|env)\s+)*/, '')
    .replace(/^(?:[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|[^\s]+)\s+)*/, '').trim());
}

function invocacoesJs(texto) {
  const comandos = [];
  const visitar = (no) => {
    if (!no || typeof no !== 'object') return;
    if (no.type === 'CallExpression') {
      const nome = no.callee?.name ?? no.callee?.property?.name;
      if (/^(?:spawn|spawnSync|execFile|execFileSync)$/.test(nome)) {
        const [programa, args] = no.arguments;
        if (typeof programa?.value === 'string' && args?.type === 'ArrayExpression' && args.elements.every((a) => typeof a?.value === 'string')) {
          comandos.push([programa.value, ...args.elements.map((a) => a.value)].join(' '));
        }
      } else if (/^(?:exec|execSync)$/.test(nome) && typeof no.arguments[0]?.value === 'string') comandos.push(no.arguments[0].value);
    }
    for (const filho of Object.values(no)) if (Array.isArray(filho)) filho.forEach(visitar); else if (filho && typeof filho === 'object') visitar(filho);
  };
  visitar(parse(texto, { ecmaVersion: 'latest', sourceType: 'module' }));
  return comandos;
}

export function comandosDaFonte(arquivo, texto) {
  if (/\.[cm]?js$/.test(arquivo)) return invocacoesJs(texto).flatMap(comandosShell);
  if (/\.py$/.test(arquivo)) {
    return [...texto.matchAll(/subprocess\.(?:run|call|check_call|check_output|Popen)\(\s*\[([^\]]+)\]/g)]
      .flatMap(([, args]) => comandosShell([...args.matchAll(/['"]([^'"]*)['"]/g)].map((m) => m[1]).join(' ')));
  }
  return comandosShell(texto);
}

export function scriptsInvocados(comandos, scripts, { diretos: incluirDiretos = true } = {}) {
  const invocados = new Set();
  for (const comando of comandos) {
    const npm = /^npm\s+(?:(?:--?[\w-]+(?:=\S+)?)\s+)*run(?:-script)?\s+(?:(?:--?[\w-]+)\s+)*['"]?([\w:.-]+)/.exec(comando)?.[1];
    if (npm && Object.hasOwn(scripts, npm)) invocados.add(npm);
    if (/^node\s+tools\/eval\/runner\.mjs\s/.test(comando)) {
      for (const nome of comando.split(/\s+/).slice(2)) if (Object.hasOwn(scripts, nome)) invocados.add(nome);
    }
  }
  if (!incluirDiretos) return [...invocados];
  const normalizar = (c) => c.replace(/\s+(?:\d?>|&)\S.*$/, '').replace(/\s+/g, ' ').trim();
  const diretos = new Set(comandos.filter((c) => /^(?:node|python3?|bash|sh)\s/.test(c)).map(normalizar));
  for (const [nome, comando] of Object.entries(scripts)) {
    if (nome.startsWith('//')) continue;
    const partes = comandosShell(comando);
    if (partes.length && partes.every((p) => diretos.has(normalizar(p)))) invocados.add(nome);
  }
  return [...invocados];
}
