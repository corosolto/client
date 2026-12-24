import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { registroTexHD } = await import(process.env.HD_REGISTRO_MODULE || '../../public/js/hd_kit.js');

function bancada(url512 = 'menor') {
  const pedidos = [], fila = [];
  const t = { image: null, anisotropy: 8, disposes: 0, dispose() { this.disposes++; } };
  const reg = registroTexHD({ carrega(url) { return new Promise((resolve, reject) => pedidos.push({ url, resolve, reject })); }, plano: () => 'plano', agenda: (f) => fila.push(f) });
  const it = reg.registra(t, { url: 'original', url512, relevo: true });
  return { pedidos, fila, t, reg, it };
}
const tick = () => Promise.resolve();
const flush = (b) => { while (b.fila.length) b.fila.shift()(); };

{
  const b = bancada();
  b.reg.nivel(2); b.reg.nivel(3); b.reg.nivel(3);
  assert.deepEqual(b.pedidos.map(p => p.url), ['original', 'menor', 'original']);
  let assentado = false; b.reg.assenta().then(() => { assentado = true; });
  b.pedidos[0].reject(new Error('obsoleto')); await tick();
  assert.equal(b.it.alvo, 'original', 'falha obsoleta não deve apagar o alvo vigente');
  b.pedidos[2].resolve('novo'); await tick();
  assert.equal(b.t.image, null, 'aplicação continua agendada');
  flush(b); assert.equal(b.t.image, 'novo', 'resposta vigente deve ser aplicada');
  assert.equal(assentado, false);
  b.pedidos[1].resolve('menor obsoleto'); await tick(); flush(b); await tick();
  assert.equal(b.t.image, 'novo'); assert.equal(assentado, true);
}
{
  const b = bancada(); b.reg.nivel(2); b.reg.nivel(3);
  b.pedidos[2].resolve('novo'); await tick(); flush(b);
  b.pedidos[0].resolve('velho'); await tick(); flush(b);
  assert.equal(b.t.image, 'novo', 'sucesso obsoleto não deve substituir sucesso vigente');
  b.pedidos[1].resolve('menor'); await tick(); flush(b); await b.reg.assenta();
}
{
  const b = bancada(); b.pedidos[0].resolve('base'); await tick(); flush(b);
  b.reg.nivel(2); b.pedidos[1].reject(new Error('falha vigente')); await tick();
  assert.equal(b.it.alvo, 'original'); assert.equal(b.t.image, 'base');
  b.reg.nivel(2); assert.equal(b.pedidos.length, 3, 'falha vigente permite nova tentativa');
  b.reg.solta(); b.pedidos[2].resolve('tarde'); await tick(); flush(b); await b.reg.assenta();
  assert.equal(b.t.image, 'base'); assert.deepEqual(b.reg.vivas(), []);
}
{
  const b = bancada(); b.pedidos[0].resolve('base'); await tick(); flush(b);
  b.reg.nivel(1); assert.equal(b.t.image, 'base'); flush(b);
  assert.equal(b.t.image, 'plano'); assert.equal(b.t.disposes, 1); assert.equal(b.t.anisotropy, 2);
}
{
  const b = bancada(null); b.pedidos[0].resolve('base'); await tick(); flush(b);
  b.reg.nivel(2); flush(b);
  assert.equal(b.t.anisotropy, 2);
  b.reg.nivel(3); flush(b);
  assert.equal(b.t.anisotropy, 8);
  b.reg.nivel(2); b.reg.nivel(3); flush(b);
  assert.equal(b.t.anisotropy, 8, 'ajuste agendado não deve sobrescrever a última intenção');
  assert.equal(b.pedidos.length, 1);
}
{
  const b = bancada(null); b.reg.nivel(2);
  b.pedidos[0].resolve('base'); await tick(); flush(b);
  assert.equal(b.t.anisotropy, 2, 'imagem pendente deve receber a anisotropia vigente');
  assert.equal(b.pedidos.length, 1);
}
console.log('HD registro: corridas, descarte, fallback, anisotropia e assentamento OK');

if (!process.env.HD_REGISTRO_MODULE) {
  const dir = await mkdtemp(join(tmpdir(), 'hd-registro-mutante-'));
  try {
    const source = await readFile(new URL('../../public/js/hd_kit.js', import.meta.url), 'utf8');
    const mutantes = [
      {
        trocas: [
          ['it.pedido !== pedido || !itens.has(it)', 'it.alvo !== v || !itens.has(it)'],
          ['it.pedido === pedido', 'it.alvo === v'],
        ],
        falha: /AssertionError[^\n]*: falha obsoleta não deve apagar o alvo vigente/,
      },
      {
        trocas: [[' || an !== anisotropia(it)', '']],
        falha: /AssertionError[^\n]*: ajuste agendado não deve sobrescrever a última intenção/,
      },
      {
        trocas: [['it.t.anisotropy = anisotropia(it)', 'it.t.anisotropy = an']],
        falha: /AssertionError[^\n]*: imagem pendente deve receber a anisotropia vigente/,
      },
    ];
    const qualidade = new URL('../../public/js/qualidade-adaptativa.js', import.meta.url).href;
    const module = join(dir, 'hd_kit.mjs');
    for (const { trocas, falha } of mutantes) {
      let mutant = source.replace("'./qualidade-adaptativa.js'", `'${qualidade}'`);
      for (const [anchor, replacement] of trocas) {
        assert.equal(mutant.split(anchor).length, 2, `alvo ausente ou ambíguo: ${anchor}`);
        mutant = mutant.replace(anchor, replacement);
      }
      await writeFile(module, mutant);
      const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
        encoding: 'utf8', env: { ...process.env, HD_REGISTRO_MODULE: pathToFileURL(module).href },
      });
      assert.equal(run.status, 1, `mutante deve falhar em ${falha}`);
      assert.match(run.stderr, falha, 'mutante falhou fora da verificação esperada');
    }
    console.log('HD registro: mutantes de pedido e anisotropia detectados');
  } finally { await rm(dir, { recursive: true, force: true }); }
}
