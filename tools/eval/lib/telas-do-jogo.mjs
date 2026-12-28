/* Separado da página de propósito: lotes-do-diff.mjs lê a varredura do arquivo inteiro, e aqui ela só alcança as telas. */
import { readdirSync } from 'node:fs';

export const TELAS = 'public/jogo/telas/';
export const arquivosDasTelas = () => readdirSync(new URL(`../../../${TELAS}`, import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => `${TELAS}${f}`);
