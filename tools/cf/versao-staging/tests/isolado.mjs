// Ambiente dos testes do cliente-isolado.sh: comandos falsos (sudo, getent, id, pgrep) no PATH,
// porque o teste roda sem root. O sudo falso imita a resposta do kernel a outro UID; a separação
// real só acontece no runner, onde o próprio cliente-isolado.sh a confere antes de cada comando.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FALSOS = fileURLToPath(new URL('./falsos', import.meta.url));
export const ISOLADO = fileURLToPath(new URL('../cliente-isolado.sh', import.meta.url));

export function ambienteIsolado(t, { nega = true } = {}) {
  const raiz = mkdtempSync(path.join(os.tmpdir(), 'cliente-isolado-'));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  const privado = path.join(raiz, 'proxy');
  mkdirSync(privado, { mode: 0o700 });
  mkdirSync(path.join(raiz, 'home'));
  return {
    raiz,
    privado,
    env: {
      PATH: `${FALSOS}:${process.env.PATH}`,
      FALSO_RAIZ: raiz,
      FALSO_PRIVADO: privado,
      FALSO_NEGA: nega === true ? '1' : nega || '0',
      PROXY_PRIVADO: privado,
    },
  };
}
