import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { subirServe } from './serve-eval.mjs';
import { collectMatch } from './char-gauntlet-3p-match.mjs';
import { setupScene } from './char-gauntlet-3p-scene.mjs';

const list = (value) => value.split(',');
const identifier = /^[a-z0-9][a-z0-9_-]*$/;
const knownStates = ['idle', 'walk', 'run', 'strafe', 'back', 'crouch'];
const pilotIds = ['lobisomem', 'canarinho', 'dollynho', 'mandrake'];
const canonicalCount = 93;
const defaultSweepWeapons = 'pistol,knife,ak';
const defaultKits = 'off,on';

function coverageFor(identity, measured, fullSweep) {
  const official = identity.source === 'inventory+audit'
    && identity.universe.length === canonicalCount && measured === canonicalCount
    && identity.stage === 'sweep' && fullSweep && !identity.mutant && identity.actor === 'rig'
    && identity.weapons.join(',') === defaultSweepWeapons && identity.kits.join(',') === defaultKits
    && identity.states.join(',') === knownStates.join(',')
    && Object.values(identity.inputFindings).every(ids => !ids.length);
  return { measured, expected: identity.universe.length, official };
}

function uniqueIds(entries, source) {
  const ids = new Set();
  for (const id of entries) {
    if (typeof id !== 'string' || !identifier.test(id)) throw Error(source + ': ID inválido ' + JSON.stringify(id));
    if (ids.has(id)) throw Error(source + ': ID duplicado ' + id);
    ids.add(id);
  }
  if (!ids.size) throw Error(source + ': lista vazia');
  return ids;
}

function rejectDuplicateKeys(raw, path) {
  const keys = [];
  for (const [token] of raw.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}\[\]]/gs)) {
    if (token === '{' || token === '[') keys.push(new Set());
    else if (token === '}' || token === ']') keys.pop();
    else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0, -1));
      if (keys.at(-1).has(key)) throw Error(path + ': chave duplicada ' + key);
      keys.at(-1).add(key);
    }
  }
}

function readIds(path) {
  const raw = readFileSync(path, 'utf8');
  const data = JSON.parse(raw);
  rejectDuplicateKeys(raw, path);
  const rows = Array.isArray(data) ? data : data.ids ?? data.avatars ?? data.characters ?? data.byCharacter ?? data.results ?? data;
  if (!rows || typeof rows !== 'object') throw Error(path + ': coleção de IDs ausente');
  if (Array.isArray(rows)) return uniqueIds(rows.map(row => typeof row === 'string' ? row : row?.id ?? row?.characterId ?? row?.character_id), path);
  for (const [id, row] of Object.entries(rows)) {
    const embedded = row?.id ?? row?.characterId ?? row?.character_id;
    if (embedded !== undefined && embedded !== id) throw Error(path + ': chave diverge do ID ' + id);
  }
  return uniqueIds(Object.keys(rows), path);
}

function atomicJson(path, data) {
  const tmp = path + '.' + process.pid + '.tmp';
  writeFileSync(tmp, JSON.stringify(data, null, 2));
  renameSync(tmp, path);
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

export async function run3p(args) {
  const { values: opt } = parseArgs({ args, options: {
    label: { type: 'string', default: 'baseline-3p' }, ids: { type: 'string' },
    weapons: { type: 'string' }, states: { type: 'string' }, kits: { type: 'string' },
    stage: { type: 'string', default: 'pilot' }, shard: { type: 'string', default: '1/1' },
    'avatar-inventory': { type: 'string' }, 'audit-by-character': { type: 'string' },
    resume: { type: 'boolean' }, 'sem-servidor': { type: 'boolean' },
    'allow-software': { type: 'boolean' }, 'probe-renderer': { type: 'boolean' }, mutant: { type: 'string' },
    triage: { type: 'string' }, 'expect-sha': { type: 'string' },
    merge: { type: 'string' }, actor: { type: 'string', default: 'rig' },
  } });
  if (!identifier.test(opt.label)) throw Error('label inválido');
  if (opt.merge) return mergeShards(list(opt.merge), opt.label);
  if (!['rig', 'remote', 'match'].includes(opt.actor)) throw Error('actor inválido');
  if (!['pilot', 'sweep', 'visual'].includes(opt.stage)) throw Error('stage inválido');
  if (opt.mutant && !['frozen', 'drop-kit', 'old-stance'].includes(opt.mutant)) throw Error('mutante inválido');
  const [shard, shards] = opt.shard.split('/').map(Number);
  if (!/^\d+\/\d+$/.test(opt.shard) || !Number.isSafeInteger(shards) || shard < 1 || shard > shards) throw Error('shard inválido');
  const states = [...uniqueIds(list(opt.states ?? (opt.actor === 'match' ? 'idle' : knownStates.join(','))), 'states')];
  if (states.some(state => !knownStates.includes(state))) throw Error('estado desconhecido');
  const kits = [...uniqueIds(list(opt.kits ?? defaultKits), 'kits')];
  if (kits.some(kit => !['off', 'on'].includes(kit))) throw Error('kit desconhecido');
  const weapons = [...uniqueIds(list(opt.weapons ?? (opt.stage === 'sweep' ? defaultSweepWeapons : 'pistol,revolver38,deagle,knife,ak')), 'weapons')];
  const manual = opt.ids && uniqueIds(list(opt.ids), 'ids');
  const inventory = opt['avatar-inventory'] && readIds(opt['avatar-inventory']);
  const audit = opt['audit-by-character'] && readIds(opt['audit-by-character']);
  const visual = opt.stage !== 'sweep';
  if (opt.actor === 'match' && (!visual || states.some(state => state !== 'idle'))) {
    throw Error('actor=match requer modo visual e estado idle');
  }
  if (opt.mutant && ((opt.mutant === 'old-stance') !== (opt.actor === 'match'))) {
    throw Error('old-stance executa em partida; frozen e drop-kit executam na cena controlada');
  }
  const base = process.env.BASE ?? `http://127.0.0.1:${process.env.PORTA || '9123'}`;
  const external = !!opt['sem-servidor'];
  if (!external && process.env.BASE) throw Error('BASE exige --sem-servidor');
  const checkedOut = git('rev-parse', 'HEAD');
  if (!external && git('status', '--porcelain', '--', 'public', 'src')) throw Error('runtime local modificado; faça commit para identificar o build');
  const fingerprint = createHash('sha256');
  for (const file of ['../char-gauntlet.mjs', './char-gauntlet-3p.mjs', './char-gauntlet-3p-scene.mjs', './char-gauntlet-3p-match.mjs']) {
    fingerprint.update(readFileSync(new URL(file, import.meta.url)));
  }
  const harness = fingerprint.digest('hex');
  let server, browser;
  try {
    if (!external) server = await subirServe(process.env.PORTA || '9123', {
      url: base + '/eval-character.html', env: { ...process.env, CS_BUILD_SHA: checkedOut },
    });
    const { chromium } = await import('playwright');
    const checkGpu = visual || opt['probe-renderer'];
    const executablePath = process.env.CHROME_BIN || (checkGpu && !opt['allow-software'] && existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
    const browserArgs = opt['allow-software']
      ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
      : ['--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan'];
    browser = await chromium.launch({ executablePath, args: checkGpu ? browserArgs : [] });
    const page = await browser.newPage();
    const documentUrl = new URL('/', base).href;
    const response = await page.request.get(documentUrl, { timeout: 120000 });
    if (!response.ok()) throw Error('build indisponível: HTTP ' + response.status());
    const html = await response.text();
    const importMap = html.match(/<script\b[^>]*type=["']importmap["'][^>]*>[\s\S]*?<\/script>/i)?.[0];
    const build = html.match(/<script\b[^>]*>(?:(?!<\/script>)[\s\S])*?window\.__CS_BUILD\s*=(?:(?!<\/script>)[\s\S])*?<\/script>/i)?.[0];
    if (!importMap || !build) throw Error('build sem import map ou declaração __CS_BUILD');
    await page.route(documentUrl, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' + importMap + build }));
    await page.goto(documentUrl, { waitUntil: 'domcontentloaded' });
    const sha = await page.evaluate(() => window.__CS_BUILD?.sha);
    if (!/^[a-f0-9]{40}$/.test(sha) || (!external && sha !== checkedOut) || (opt['expect-sha'] && sha !== opt['expect-sha'])) {
      throw Error('SHA do build ausente ou divergente: ' + sha);
    }
    const meta = await page.evaluate(setupScene, { visual, requireGpu: checkGpu && !opt['allow-software'], remote: opt.actor === 'remote', probeRenderer: opt['probe-renderer'] });
    if (weapons.some(weapon => !meta.weapons.includes(weapon))) throw Error('arma desconhecida em ' + weapons.join(','));
    const roster = uniqueIds(meta.roster.map(row => row.id), 'roster do build');
    const universe = [...(inventory || roster)].sort();
    if (shards > universe.length) throw Error('há mais shards que IDs');
    const withoutDeclaredModel = new Set(meta.roster.filter(row => !row.declaredModel).map(row => row.id));
    const inputFindings = {
      inventoryMissingFromBuild: universe.filter(id => !roster.has(id)),
      buildMissingFromInventory: inventory ? [...roster].filter(id => !inventory.has(id)) : [],
      auditMissing: audit ? universe.filter(id => !audit.has(id)) : [],
      auditExtra: audit ? [...audit].filter(id => !universe.includes(id)) : [],
      missingModelDeclaration: universe.filter(id => withoutDeclaredModel.has(id)),
    };
    const selected = new Map();
    if (opt.stage === 'sweep') for (const id of universe) selected.set(id, 'varredura');
    else for (const id of pilotIds) if (universe.includes(id)) selected.set(id, 'relato ou controle piloto');
    if (opt.triage) {
      if (opt.stage !== 'visual') throw Error('--triage exige --stage=visual');
      for (const path of list(opt.triage)) {
        const triage = JSON.parse(readFileSync(path, 'utf8'));
        if (triage.identity?.sha !== sha || triage.identity?.stage !== 'sweep') throw Error('triagem incompatível: ' + path);
        for (const row of triage.ranking.filter(row => row.severity > 0).slice(0, 4)) selected.set(row.id, row.reason);
        for (const [field, reason] of [['maxLeftGrip', 'maior distância de apoio'], ['maxTorsoOutsideVestDepth', 'maior fração do torso fora da profundidade do colete'], ['maxWeaponKitAabb', 'maior sobreposição AABB arma/kit']]) {
          const candidate = triage.ranking.filter(row => Number.isFinite(row[field])).sort((a, b) => b[field] - a[field])[0];
          if (candidate && !selected.has(candidate.id)) selected.set(candidate.id, reason);
        }
        const strata = new Set();
        for (const row of triage.ranking.filter(row => row.rig)) {
          const key = JSON.stringify(row.rig);
          if (!strata.has(key)) {
            strata.add(key);
            if (!selected.has(row.id)) selected.set(row.id, 'representante de rig ' + key);
          }
        }
        const control = triage.ranking.find(row => row.severity === 0 && row.rig && !selected.has(row.id));
        if (control) selected.set(control.id, 'controle sem alerta objetivo');
      }
    }
    if (manual) {
      selected.clear();
      for (const id of manual) {
        if (!universe.includes(id)) throw Error('ID solicitado fora do roster: ' + id);
        selected.set(id, 'seleção explícita');
      }
    }
    const assigned = new Set(universe.filter((_, i) => i % shards === shard - 1));
    const identity = { sha, harness, harnessHead: checkedOut, base, stage: opt.stage, actor: opt.actor, renderer: meta.renderer, proof: visual ? (opt['allow-software'] ? 'software-diagnostic' : 'hardware') : 'cpu-no-render', shard, shards, states, weapons,
      kits, mutant: opt.mutant ?? null, universe, selected: [...selected], inputFindings, manual: !!manual,
      source: inventory && audit ? 'inventory+audit' : inventory ? 'inventory' : 'build-roster' };
    const out = resolve('artifacts/gauntlet', opt.label, sha, `shard-${shard}-of-${shards}`);
    mkdirSync(out, { recursive: true });
    const matrix = resolve(out, 'matrix.json');
    const previous = opt.resume && existsSync(matrix) ? JSON.parse(readFileSync(matrix, 'utf8')) : null;
    if (previous && JSON.stringify(identity) !== JSON.stringify(previous.identity)) throw Error('checkpoint incompatível com a execução solicitada');
    if (!opt.resume && existsSync(matrix)) throw Error('matriz existente; use --resume ou outro label');
    const cells = previous?.cells ?? [];
    const keyOf = ({ id, weapon, state, kit }) => [id, weapon, state, kit].join('__');
    const done = new Set(cells.filter(cell => ['measured', 'flagged'].includes(cell.status)
      && Object.values(cell.evidence ?? {}).every(file => existsSync(resolve(out, file)))).map(keyOf));
    const persist = () => {
      const grouped = Map.groupBy(cells, cell => cell.id);
      const ranking = universe.map(id => rankCharacter(id, grouped.get(id) ?? [], selected, assigned));
      ranking.sort((a, b) => b.severity - a.severity || (b.maxRightGrip ?? -1) - (a.maxRightGrip ?? -1) || a.id.localeCompare(b.id));
      const required = weapons.length * states.length * kits.length;
      const measured = ranking.filter(row => row.executed === required).length;
      const coverage = coverageFor(identity, measured, !manual && shards === 1);
      atomicJson(matrix, { version: 1, identity, at: new Date().toISOString(), coverage, ranking, cells });
    };
    persist();
    for (const id of selected.keys()) {
      if (!assigned.has(id)) continue;
      for (const weapon of weapons) for (const state of states) for (const kit of kits) {
        const input = { id, weapon, state, kit };
        const key = keyOf(input);
        if (done.has(key)) continue;
        const prior = cells.findIndex(cell => keyOf(cell) === key);
        if (prior >= 0) cells.splice(prior, 1);
        let cell;
        try {
          const fixtureInput = { ...input, kit: kit === 'on', mutant: opt.mutant };
          const result = opt.actor === 'match'
            ? await collectMatch(browser, base, fixtureInput, sha, meta.renderer)
            : await page.evaluate(input => window.charGauntlet3p(input), fixtureInput);
          const { metrics, failures, review, sentinel, rig, stills, frames, asset, assetError, camera, map, armor, helmet } = result;
          if (assetError) {
            cell = { ...input, status: 'error', reason: assetError.message, asset, assetError };
            cells.push(cell);
            console.error(key, assetError.code, assetError.message);
            continue;
          }
          const evidence = {};
          for (const [view, data] of Object.entries(stills)) {
            evidence[view] = key + '__' + view + '.png';
            writeFileSync(resolve(out, evidence[view]), Buffer.from(data, 'base64'));
          }
          if (frames.length) {
            const clip = key + '.webm';
            execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '15', '-f', 'image2pipe',
              '-vcodec', 'png', '-i', 'pipe:0', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', resolve(out, clip)],
            { input: Buffer.concat(frames.map(data => Buffer.from(data, 'base64'))) });
            evidence.motion = clip;
          }
          cell = { ...input, status: failures.length ? 'flagged' : 'measured', failures, review, sentinel, rig, asset, camera, metrics, evidence, map, armor, helmet };
        } catch (error) {
          cell = { ...input, status: 'error', reason: String(error.message).slice(0, 500) };
          console.error(key, cell.reason);
        }
        cells.push(cell);
      }
      persist();
      console.log(id, cells.filter(cell => cell.id === id).length, 'cells');
    }
    console.log(matrix);
    if (cells.some(cell => cell.status === 'error')) return 1;
    return cells.some(cell => cell.status === 'flagged') || Object.values(inputFindings).some(ids => ids.length) ? 2 : 0;
  } finally {
    await browser?.close();
    server?.kill();
  }
}

function rankCharacter(id, cells, selected, assigned) {
  const counts = { error: 0, flagged: 0, measured: 0 };
  for (const cell of cells) counts[cell.status]++;
  const signals = [...new Set(cells.flatMap(cell => [...(cell.failures ?? []), ...(cell.review ?? [])]))];
  const frames = cells.flatMap(cell => cell.metrics ?? []);
  const max = values => {
    const finite = values.filter(Number.isFinite);
    return finite.length ? Math.max(...finite) : null;
  };
  return {
    id, severity: counts.error ? 3 : counts.flagged ? 2 : signals.length ? 1 : 0,
    reason: counts.error ? 'células com erro' : signals.join(', ') || selected.get(id) || 'fora da amostra',
    inclusion: selected.get(id) ?? null,
    status: !selected.has(id) ? 'not-selected' : !assigned.has(id) ? 'other-shard' : !cells.length ? 'not-run' : 'attempted',
    executed: counts.flagged + counts.measured, counts, signals,
    maxRightGrip: max(frames.map(frame => frame.rightGrip)),
    maxLeftGrip: max(frames.map(frame => frame.leftGrip)),
    maxWeaponKitAabb: max(frames.flatMap(frame => frame.kitWeaponAabbOverlap)),
    maxTorsoOutsideVestDepth: max(cells.map(cell => cell.sentinel?.vest?.outsideDepthFraction)),
    rig: (cells.find(cell => cell.rig?.independentSupport !== null && cell.rig)
      ?? cells.find(cell => cell.rig))?.rig ?? null,
  };
}

function mergeShards(paths, label) {
  const runs = paths.map(path => JSON.parse(readFileSync(path, 'utf8')));
  const { shard: _, ...common } = runs[0].identity;
  const seen = new Set();
  for (const run of runs) {
    const { shard, ...identity } = run.identity;
    if (run.version !== 1 || JSON.stringify(identity) !== JSON.stringify(common)
      || seen.has(shard) || shard < 1 || shard > common.shards) throw Error('shards incompatíveis ou duplicados');
    seen.add(shard);
  }
  if (seen.size !== common.shards) throw Error('faltam shards');
  const ranking = runs.flatMap(run => run.ranking.filter(row => row.status !== 'other-shard' && row.status !== 'not-selected'));
  ranking.sort((a, b) => b.severity - a.severity || (b.maxRightGrip ?? -1) - (a.maxRightGrip ?? -1) || a.id.localeCompare(b.id));
  ranking.push(...runs[0].ranking.filter(row => row.status === 'not-selected'));
  const measured = runs.reduce((total, run) => total + run.coverage.measured, 0);
  const output = resolve('artifacts/gauntlet', label, common.sha);
  mkdirSync(output, { recursive: true });
  const matrix = resolve(output, 'index.json');
  atomicJson(matrix, { version: 1, identity: common, at: new Date().toISOString(),
    coverage: coverageFor(common, measured, !common.manual), ranking, matrices: paths.map(path => resolve(path)) });
  console.log(matrix);
  if (ranking.some(row => row.counts.error || row.status === 'not-run')) return 1;
  return ranking.some(row => row.counts.flagged) || Object.values(common.inputFindings).some(ids => ids.length) ? 2 : 0;
}
