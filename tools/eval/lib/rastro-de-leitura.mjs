/* Pré-carregado com `--import`: anota em RASTRO_SAIDA cada caminho de RASTRO_RAIZ que o processo procura, mesmo
   quando ele engole o erro. Prefixo `d` = listou a pasta, `a` = o resto. O par em Python é rastro-py/sitecustomize.py. */
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { RASTRO_RAIZ: raiz, RASTRO_SAIDA: saida } = process.env, { appendFileSync } = fs;
const anota = (nome, alvo) => {
  if (typeof alvo === 'number') return;
  const a = path.resolve(alvo instanceof URL ? fileURLToPath(alvo) : String(alvo));
  if (a === raiz || a.startsWith(`${raiz}/`)) appendFileSync(saida, `${/dir/.test(nome) ? 'd' : 'a'} ${path.relative(raiz, a)}\n`);
};
const embrulha = (dono, nomes) => {
  for (const nome of nomes) {
    const original = dono[nome];
    dono[nome] = Object.assign(function (alvo, ...resto) { anota(nome, alvo); return original.call(this, alvo, ...resto); }, original);
  }
};
const COMUNS = ['readFile', 'stat', 'lstat', 'open', 'access', 'readdir', 'opendir', 'realpath', 'copyFile'];
embrulha(fs, [...COMUNS, ...COMUNS.map((n) => `${n}Sync`), 'existsSync', 'createReadStream']);
embrulha(fs.promises, COMUNS);
syncBuiltinESMExports();
