/* A ponte do `three` fica dentro do repositório: cinco réguas rodam numa cópia limpa, e a
   pasta acima, que tem um `three` estranho e quebrado, sai igual e sem ter sido lida. */
import { spawn } from 'node:child_process';
import { constants, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const PONTE = "await import('./three-node.mjs')";
const ANTIGA = `await (async () => {
  const fs = await import('node:fs'), { fileURLToPath: arquivo } = await import('node:url');
  const pasta = arquivo(new URL('../../../node_modules/three/', import.meta.url)), vendor = arquivo(new URL('../../public/vendor/', import.meta.url));
  if (!fs.existsSync(pasta + 'index.js')) {
    fs.mkdirSync(pasta, { recursive: true });
    fs.writeFileSync(pasta + 'package.json', JSON.stringify({ name: 'three', type: 'module', main: 'index.js', exports: { '.': './index.js', './addons/*': './addons/*' } }));
    fs.symlinkSync(vendor + 'three.module.js', pasta + 'index.js');
    fs.symlinkSync(vendor + 'addons', pasta + 'addons', 'dir');
  }
  return { THREE: await import('three') };
})()`;
const MUTANTES = { 'ponte antiga': ['escreveu na pasta acima', ANTIGA], 'three solto': ['leu o three da pasta acima', "{ THREE: await import('three') }"] };
const CURTA = { SIM_SEEDS: '1' };
const REGUAS = {
  'botdiag.mjs': { args: ['tools/eval/botdiag.mjs', '0.1', 'praca_poderes'], env: CURTA },
  'botsim.mjs': { args: ['tools/eval/botsim.mjs', '0.1', 'praca_poderes'], env: CURTA },
  'char-probe.mjs': { args: ['tools/eval/char-probe.mjs', '--json', '--sem-c4'] },
  'harness-stub.mjs': { args: ['--input-type=module', '-e', "await (await import('./tools/eval/harness-stub.mjs')).initHarness();"] },
  // Sem o botdiag.mjs na cópia o bloco BOT8 pula: sobra só o preparo antes do paralelo.
  'invariants.mjs': { args: ['tools/eval/invariants.mjs'], env: { INVARIANTES_FAMILIA: 'bots-diagnostico' }, sem: 'botdiag.mjs' },
};

const inventario = (dir) => readdirSync(dir, { recursive: true }).sort().map((nome) => {
  const alvo = path.join(dir, nome), stat = lstatSync(alvo);
  return stat.isFile() ? `${nome} ${readFileSync(alvo, 'utf8')}` : nome;
});
const roda = (repo, { args, env }, plantou) => new Promise((resolve) => {
  const filho = spawn(process.execPath, args, { cwd: repo, env: { ...process.env, ...env }, timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'] });
  let saida = '';
  filho.stdout.on('data', (d) => { saida += d; });
  filho.stderr.on('data', (d) => { saida += d; });
  const vigia = plantou && setInterval(() => { if (existsSync(plantou)) filho.kill(); }, 50);
  filho.on('close', (codigo) => { clearInterval(vigia); resolve({ codigo, saida }); });
});

async function mede(repo, nome, texto, mutante) {
  const acima = path.join(path.dirname(repo), 'node_modules');
  for (const pasta of [acima, path.join(repo, 'node_modules')]) rmSync(pasta, { recursive: true, force: true });
  mkdirSync(path.join(acima, 'three'), { recursive: true });
  writeFileSync(path.join(acima, 'three/package.json'), JSON.stringify({ name: 'three', type: 'module', main: 'fora.js', exports: { '.': './fora.js', './addons/*': './fora.js' } }));
  writeFileSync(path.join(acima, 'three/fora.js'), "throw new Error('THREE-DE-FORA');\n");
  writeFileSync(path.join(repo, 'tools/eval', nome), texto);
  const antes = inventario(acima);
  const { codigo, saida } = await roda(repo, REGUAS[nome], mutante && path.join(acima, 'three/addons'));
  const erros = [];
  if (JSON.stringify(readdirSync(path.dirname(repo)).sort()) !== '["node_modules","repo"]' || JSON.stringify(inventario(acima)) !== JSON.stringify(antes)) erros.push('escreveu na pasta acima');
  if (saida.includes('THREE-DE-FORA')) erros.push('leu o three da pasta acima');
  if (!existsSync(path.join(repo, 'node_modules/three/index.js'))) erros.push('não criou a ponte dentro do repositório');
  if (codigo !== 0) erros.push(`saiu ${codigo}: ${saida.slice(-600)}`);
  return erros;
}

async function prova(nome) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'cs-three-dentro-')));
  try {
    const repo = path.join(dir, 'repo'), clone = { recursive: true, mode: constants.COPYFILE_FICLONE };
    for (const pasta of ['public/js', 'public/vendor']) cpSync(path.join(RAIZ, pasta), path.join(repo, pasta), clone);
    cpSync(path.join(RAIZ, 'tools/eval'), path.join(repo, 'tools/eval'), { ...clone, filter: (de) => lstatSync(de).isDirectory() || /\.mjs$|\/KNOWN-RED\.json$/.test(de) });
    if (REGUAS[nome].sem) rmSync(path.join(repo, 'tools/eval', REGUAS[nome].sem));
    const fonte = readFileSync(path.join(RAIZ, 'tools/eval', nome), 'utf8');
    if (fonte.split(PONTE).length !== 2) return [`${nome}: não usa a ponte comum uma única vez`];
    const erros = (await mede(repo, nome, fonte)).map((erro) => `${nome}: ${erro}`);
    for (const [mutante, [quer, codigo]] of Object.entries(MUTANTES)) {
      const achou = await mede(repo, nome, fonte.replace(PONTE, () => codigo), true);
      if (!achou.includes(quer)) erros.push(`${nome}: MUTANTE ${mutante} devia dar "${quer}" e deu "${achou.join(' · ') || 'verde'}"`);
    }
    return erros;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const erros = (await Promise.all(Object.keys(REGUAS).map(prova))).flat();
if (erros.length) { console.error(`three-dentro: FALHA\n  ${erros.join('\n  ')}`); process.exit(1); }
console.log(`three-dentro: PASSA (${Object.keys(REGUAS).length} réguas, pasta acima intacta; ${Object.keys(REGUAS).length * Object.keys(MUTANTES).length} mutantes reprovados)`);
