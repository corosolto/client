import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const objeto = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const contagemValida = valor => Number.isInteger(valor) && valor >= 0;

export function avalia(dir) {
  const motivos = [];
  let r;
  try {
    const resultadoPath = path.join(dir, 'resultado.json');
    if (!fs.statSync(resultadoPath).isFile()) throw new Error('resultado não é arquivo');
    r = JSON.parse(fs.readFileSync(resultadoPath, 'utf8'));
    if (!r || typeof r !== 'object' || Array.isArray(r)) throw new Error('resultado não é objeto');
  }
  catch { return { captura_concluida: false, e1_diagnostico_avaliavel: false, motivos: ['resultado ausente ou inválido'] }; }
  let quadroValido = false;
  try {
    const quadro = fs.statSync(path.join(dir, 'quadro.png'));
    quadroValido = quadro.isFile() && quadro.size > 0;
  } catch {}
  const captura = r.observador?.terminou === 'captura' && objeto(r.empate) && Object.keys(r.empate).length > 0 && quadroValido;
  if (!captura) motivos.push('captura não comprovada por resultado e quadro');
  if (['falha', 'tick_falha', 'tick_sem_desfecho'].some(campo => Object.hasOwn(r, campo))) motivos.push('falha no diagnóstico ou tick');
  if (objeto(r.empate) && Object.hasOwn(r.empate, 'erros_extracao')
    && (!Array.isArray(r.empate.erros_extracao) || r.empate.erros_extracao.length)) motivos.push('falha na extração do quadro');
  const cfg = r.fria?.resumo?.cfg;
  if (Object.hasOwn(r, 'fria_erro') || cfg?.modo !== 'fria'
    || typeof cfg.nonce !== 'string' || !cfg.nonce.trim()) motivos.push('FRIA indisponível ou sem configuração fria/nonce');
  const props = r.props;
  if (!objeto(props) || Object.hasOwn(props, 'indisponivel') || props.versao !== 1
    || !contagemValida(props.custo?.polls) || !contagemValida(props.contagem?.total)
    || !Array.isArray(props.erros) || props.erros.length) motivos.push('props indisponível ou com erros');
  return { captura_concluida: captura, e1_diagnostico_avaliavel: motivos.length === 0, motivos };
}
function entradaCli() {
  try {
    return process.argv[1]
      && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (entradaCli()) {
  if (!process.argv[2]) { console.error('Uso: node aceita-evidencia.mjs <pasta-E1>'); process.exit(2); }
  const resultado = avalia(process.argv[2]);
  console.log(JSON.stringify(resultado, null, 2));
  process.exitCode = resultado.e1_diagnostico_avaliavel ? 0 : 1;
}
