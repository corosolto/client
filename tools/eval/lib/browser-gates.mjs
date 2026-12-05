import { globSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../../../', import.meta.url));
const caminhoScript = /\b(?:tools|tests|scripts)\/[\w./*-]+\.(?:[cm]?js|ts|sh|py)\b/g;
const importLocal = /(?:\bfrom\s+|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"](\.[^'"]+\.(?:[cm]?js|ts))['"]/g;
const npmRun = /\bnpm\s+run(?:-script)?\s+(?:(?:--silent|-s)\s+)?([\w:.-]+)/g;
const segmentos = /(?:[^'";&|]+|'[^']*'|"(?:\\.|[^"])*")+/g;
const lockProprio = /^(?:(?:sh|bash)\s+)?(?:\.\/)?tools\/eval\/with-(?:prepush-browser-flock|browser-lock)\.sh(?:\s|$)/;
const usaBrowser = /\b(?:chromium|firefox|webkit|puppeteer)\s*\.\s*(?:launch(?:PersistentContext)?|connect(?:OverCDP)?)\b|\b(?:import|require)\s*\(\s*['"](?:playwright|puppeteer)['"]|\bfrom\s+['"](?:playwright|puppeteer)['"]/;
const browserLocal = /new\s+URL\(\s*['"](\.[^'"]*(?:browser|playwright)[^'"]*\.[cm]?js)['"]\s*,\s*import\.meta\.url/g;
const moduloBrowser = /['"]((?:tools|scripts)\/[\w./-]*(?:browser|playwright)[\w./-]*\.[cm]?js)['"]/g;

export function classificadorBrowser({ raizProjeto = raiz, scripts = JSON.parse(readFileSync(resolve(raizProjeto, 'package.json'), 'utf8')).scripts } = {}) {
  const fontes = new Map();

  function ler(ficheiro) {
    if (!fontes.has(ficheiro)) {
      try { fontes.set(ficheiro, readFileSync(ficheiro, 'utf8')); }
      catch (erro) {
        if (erro.code !== 'ENOENT') throw erro;
        fontes.set(ficheiro, '');
      }
    }
    return fontes.get(ficheiro);
  }

  return function precisaTrava(passo) {
    const visitados = new Set();

    function arquivo(ficheiro) {
      if (visitados.has(ficheiro)) return false;
      visitados.add(ficheiro);
      const fonte = ler(ficheiro);
      if (usaBrowser.test(fonte)) return true;
      return [...fonte.matchAll(importLocal)].some(([, ref]) => arquivo(resolve(dirname(ficheiro), ref)))
        || [...fonte.matchAll(browserLocal)].some(([, ref]) => arquivo(resolve(dirname(ficheiro), ref)))
        || [...fonte.matchAll(moduloBrowser)].some(([, ref]) => arquivo(resolve(raizProjeto, ref)));
    }

    function npm(nome) {
      if (visitados.has(nome)) return false;
      visitados.add(nome);
      const comando = scripts[nome];
      if (!comando) return false;
      return (comando.match(segmentos) || []).some(trecho => {
        const parte = trecho.trim();
        if (!parte || lockProprio.test(parte) || /^(?:for [\w]+ in [\w./* -]+|done|exit \d+)$/.test(parte)
          || /^(?:do\s+)?node(?: --input-type=module)? --check(?:\s|$)/.test(parte)) return false;
        const refs = parte.match(caminhoScript) || [];
        const filhos = [...parte.matchAll(npmRun)];
        return usaBrowser.test(parte) || /\b(?:npx\s+playwright|ego-browser)\b/.test(parte)
          || refs.some(ref => ref.includes('*')
            ? globSync(ref, { cwd: raizProjeto }).some(path => arquivo(resolve(raizProjeto, path)))
            : arquivo(resolve(raizProjeto, ref)))
          || filhos.some(([, filho]) => npm(filho))
          || (refs.length === 0 && filhos.length === 0);
      });
    }

    return npm(passo);
  };
}
