#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RAIZ, REGISTRO, DOCUMENTO, contextoProgress, gerarDocumento, gerarRegistro, serializar, verificarRegistro } from './eval/script-registry.mjs';

const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--check' && !arg.startsWith('--progress=')) || (args.includes('--check') && args.length !== 1)) {
  console.error('uso: node tools/gen-reguas.mjs [--check | --progress=<checkout de progress>]');
  process.exit(2);
}
if (args.includes('--check')) {
  const falhas = verificarRegistro();
  for (const falha of falhas) console.error(falha);
  process.exit(falhas.length ? 1 : 0);
}
const progress = args.find((arg) => arg.startsWith('--progress='))?.slice(11);
if (progress) {
  const nomes = Object.keys(JSON.parse(readFileSync(resolve(RAIZ, 'package.json'), 'utf8')).scripts).filter((n) => !n.startsWith('//'));
  writeFileSync(resolve(RAIZ, 'tools/eval/registry-context.json'), serializar(contextoProgress(progress, nomes)));
}
const registro = gerarRegistro();
writeFileSync(resolve(RAIZ, REGISTRO), serializar(registro));
writeFileSync(resolve(RAIZ, DOCUMENTO), gerarDocumento(registro));
console.log(`Catálogo gerado: ${REGISTRO}, ${DOCUMENTO}`);
