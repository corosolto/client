// Extrai os blocos `run:` do cf-staging-version.yml sem dependência de YAML, para rodar o texto
// real dos passos com API e comandos falsos nos testes.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const WORKFLOW = fileURLToPath(new URL('../../../../.github/workflows/cf-staging-version.yml', import.meta.url));

export function passos(texto = readFileSync(WORKFLOW, 'utf8')) {
  const linhas = texto.split('\n');
  const inicio = linhas.findIndex((l) => /^ {4}steps:$/.test(l));
  const lista = [];
  let atual;
  for (let i = inicio + 1; i < linhas.length; i += 1) {
    const l = linhas[i];
    if (/^ {6}- /.test(l)) { atual = { linhas: [] }; lista.push(atual); }
    if (atual) atual.linhas.push(l);
  }
  return lista.map(({ linhas: ls }) => {
    const campo = (k) => ls.map((l) => new RegExp(`^ {6}(?:- | {2})${k}: (.*)$`).exec(l)).find(Boolean)?.[1];
    const i = ls.findIndex((l) => /^ {8}run: /.test(l));
    let run;
    if (i >= 0 && ls[i].trim() === 'run: |') {
      const corpo = [];
      for (const l of ls.slice(i + 1)) {
        if (l.trim() && !l.startsWith(' '.repeat(10))) break;
        corpo.push(l.slice(10));
      }
      run = `${corpo.join('\n').trimEnd()}\n`;
    } else if (i >= 0) {
      run = `${ls[i].replace(/^ {8}run: /, '')}\n`;
    }
    return { nome: campo('name'), id: campo('id'), run };
  });
}

export function passo(chave) {
  const p = passos().find((s) => s.nome === chave || s.id === chave);
  if (!p?.run) throw new Error(`passo sem run: ${chave}`);
  return p.run;
}

export function roda(script, { cwd, env }) {
  return new Promise((resolve, reject) => {
    const filho = spawn('bash', ['--noprofile', '--norc', '-e', '-c', script], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let saida = '';
    for (const s of [filho.stdout, filho.stderr]) s.on('data', (c) => { saida += c; });
    filho.on('error', reject);
    filho.on('close', (codigo) => resolve({ codigo, saida }));
  });
}
