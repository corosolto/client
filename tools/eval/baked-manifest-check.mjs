/* O caller real deve entregar seu manifest ao Studio antes de qualquer Blender.
   O recorder observa Blender e assembler; o endpoint Python usa AST + sentinela.
   Mutante sem-manifest remove só o argumento entregue pelo caller. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parse } from 'acorn';
import { weaponCFG } from '../../public/js/weapons.js';
import { VM_WEAPON } from '../../public/js/data/vmconfig.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const caller = path.join(root, 'tools/viewmodels/bake_family.mjs');
const options = process.argv.slice(2);
assert.ok(options.every(a => ['--mutante=sem-manifest', '--mutante=sem-manifest-assemble'].includes(a) || a.startsWith('--studio=')));
assert.equal(new Set(options.map(a => a.split('=')[0])).size, options.length);
const mutant = options.includes('--mutante=sem-manifest');
const studio = options.find(a => a.startsWith('--studio='))?.slice(9);
let source = fs.readFileSync(caller, 'utf8');
if (mutant) {
  const flag = '  `--manifest=${manifest}`,\n';
  assert.equal(source.split(flag).length, 2, 'mutante exige flag real única');
  source = source.replace(flag, '');
}
if (options.includes('--mutante=sem-manifest-assemble')) {
  const flag = "  '--manifest', manifest,\n";
  assert.equal(source.split(flag).length, 2, 'mutante exige segundo caller real único');
  source = source.replace(flag, '');
}
const tree = parse(source, { ecmaVersion: 'latest', sourceType: 'module' });
const boundary = tree.body.find(n => n.type === 'VariableDeclaration'
  && n.declarations.some(d => d.init?.callee?.name === 'spawnSync'));
assert.ok(boundary, 'primeiro spawn real ausente');
let prefix = source.slice(0, boundary.end);
for (const n of tree.body.filter(n => n.type === 'ImportDeclaration').reverse()) {
  prefix = prefix.slice(0, n.start) + prefix.slice(n.end);
}
prefix = prefix.replaceAll('import.meta.url', '__callerURL');
prefix = prefix.replace(/^#![^\n]*/, '');
// Só a listagem do gabarito é sintética; nenhum modelo ou manifest é aberto.
prefix = prefix.replace("await import('node:fs')", '__fs');
const rows = [];
for (const arma of ['ak', 'pistol']) {
  for (const explicit of [false, true]) {
    const manifest = explicit ? '/unused/licensed pack/paid manifest.json'
      : path.join(root, 'tools/viewmodels/paid-pack-manifest.json');
    const args = [`--arma=${arma}`, '--render-only', '--template=/unused/template dir',
      '--bst=/unused/source tools', '--template-origin=1,2,3', '--template-scale=0.5'];
    if (explicit) args.push(`--manifest=${manifest}`);
    const stopped = new Error('spawn recorder boundary');
    let captured;
    const context = {
      path, fileURLToPath, weaponCFG, VM_WEAPON, __callerURL: new URL('../../tools/viewmodels/bake_family.mjs', import.meta.url).href,
      process: { argv: ['node', caller, ...args] },
      __fs: { readdirSync(dir) { assert.equal(dir, '/unused/template dir'); return ['f_arma_template.smd', 'idle1.smd']; } },
      spawnSync(command, argv, settings) {
        captured = { command, argv: Array.from(argv), settings };
        throw stopped;
      },
    };
    try { await vm.runInNewContext(`(async () => {${prefix}\n})()`, context, { filename: caller, timeout: 1000 }); }
    catch (e) { if (e !== stopped) throw e; }
    assert.ok(captured, 'caller não atingiu spawn');
    const child = captured.argv.slice(captured.argv.indexOf('--') + 1);
    const cfg = weaponCFG(arma), config = VM_WEAPON[arma];
    const expected = [`--familia=${config.family}`, `--manifest=${manifest}`, `--arma=${arma}`,
      `--mint=${path.join(root, `public/models/weapons/${arma}.glb`)}`, `--len=${cfg.len}`,
      `--gripz=${cfg.gripZ ?? 0.6}`, `--residuo=${(config.trim?.pos || [0, 0, 0]).join(',')}`];
    if (config.parts?.mag?.box) expected.push(`--magbox=${[...config.parts.mag.box.min, ...config.parts.mag.box.max].join(',')}`);
    expected.push('--render-only', '--template=/unused/template dir/f_arma_template.smd',
      '--template-pose=/unused/template dir/idle1.smd', '--template-origin=1,2,3', '--template-scale=0.5', '--bst=/unused/source tools');
    assert.deepEqual(child, expected, `BAKED caller ${arma}/${explicit ? 'explicit' : 'default'} manifest e opções`);
    assert.deepEqual(captured.argv.slice(0, captured.argv.indexOf('--')), ['-b', '--python-exit-code', '1',
      '--python', path.join(root, '../studio/tools/blender/viewmodels/build_baked_family.py')]);
    assert.equal(captured.command, '/Applications/Blender.app/Contents/MacOS/Blender');
    assert.equal(captured.settings.encoding, 'utf8');
    rows.push({ args: child, manifest, family: config.family });
    console.log(`PASS BAKED caller ${arma}/${explicit ? 'explicit' : 'default'}`);
  }
}
// O mesmo manifest deve continuar no assembler, inclusive fora do modo render-only.
const assemblerPath = path.join(root, 'tools/viewmodels/assemble_paid_family.mjs');
const assemblerSource = fs.readFileSync(assemblerPath, 'utf8');
const assemblerTree = parse(assemblerSource, { ecmaVersion: 'latest', sourceType: 'module' });
const parserNode = assemblerTree.body.find(n => n.type === 'FunctionDeclaration' && n.id.name === 'parseArgs');
assert.ok(parserNode, 'parser real do assembler ausente');
const assemblyBoundary = tree.body.find(n => n.type === 'VariableDeclaration'
  && n.declarations.some(d => d.id.name === 'assemble' && d.init?.callee?.name === 'spawnSync'));
assert.ok(assemblyBoundary, 'segundo spawn real ausente');
let assemblyPrefix = source.slice(0, assemblyBoundary.end);
for (const n of tree.body.filter(n => n.type === 'ImportDeclaration').reverse()) {
  assemblyPrefix = assemblyPrefix.slice(0, n.start) + assemblyPrefix.slice(n.end);
}
assemblyPrefix = assemblyPrefix.replaceAll('import.meta.url', '__callerURL').replace(/^#![^\n]*/, '');
assemblyPrefix = assemblyPrefix.replace("await import('node:fs')", '__fs');
for (const arma of ['ak', 'pistol']) {
  for (const explicit of [false, true]) {
    const manifest = explicit ? '/unused/licensed pack/paid manifest.json'
      : path.join(root, 'tools/viewmodels/paid-pack-manifest.json');
    const args = [`--arma=${arma}`];
    if (explicit) args.push(`--manifest=${manifest}`);
    const calls = [];
    const stopped = new Error('assembler recorder boundary');
    const context = {
      path, fileURLToPath, weaponCFG, VM_WEAPON,
      __callerURL: new URL('../../tools/viewmodels/bake_family.mjs', import.meta.url).href,
      process: { argv: ['node', caller, ...args], stdout: { write() {} }, stderr: { write() {} },
        exit(code) { throw new Error(`unexpected caller exit ${code}`); } },
      spawnSync(command, argv, settings) {
        calls.push({ command, argv: Array.from(argv), settings });
        if (calls.length === 2) throw stopped;
        return { status: 0, stdout: '', stderr: '' };
      },
    };
    try { await vm.runInNewContext(`(async () => {${assemblyPrefix}\n})()`, context, { filename: caller, timeout: 1000 }); }
    catch (e) { if (e !== stopped) throw e; }
    assert.equal(calls.length, 2, 'BAKED bake e assembly reais atingidos');
    assert.ok(calls[0].argv.includes(`--manifest=${manifest}`));
    assert.equal(calls[1].command, 'node');
    assert.equal(calls[1].argv[0], assemblerPath);
    assert.equal(calls[1].settings.encoding, 'utf8');
    const parsed = vm.runInNewContext(`(${assemblerSource.slice(parserNode.start, parserNode.end)})(argv)`, {
      argv: calls[1].argv.slice(1), DEFAULT_MANIFEST: path.join(root, 'tools/viewmodels/paid-pack-manifest.json'),
      DEFAULT_EXTRACTED: '/unused/extracted',
    }, { timeout: 1000 });
    assert.equal(parsed.manifest, manifest, `BAKED assembler ${arma}/${explicit ? 'explicit' : 'default'} manifest`);
    assert.equal(parsed.family, VM_WEAPON[arma].family);
    assert.ok(parsed.input.endsWith(`/${arma}-baked.glb`));
    assert.ok(parsed.output.endsWith(`/${arma}-baked-runtime.glb`));
    console.log(`PASS BAKED assembler ${arma}/${explicit ? 'explicit' : 'default'}`);
  }
}
if (studio) {
  const result = spawnSync('python3', [path.join(root, 'tools/eval/baked-manifest-endpoint.py'),
    path.resolve(studio, 'tools/blender/viewmodels/build_baked_family.py')], {
    input: JSON.stringify(rows), encoding: 'utf8', timeout: 10000,
  });
  process.stdout.write(result.stdout || '');
  process.stderr.write(result.stderr || '');
  assert.ifError(result.error);
  assert.equal(result.status, 0, 'BAKED cross-endpoint');
}
