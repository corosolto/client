import { test } from 'node:test';
import assert from 'node:assert/strict';

const H = await import('../tools/eval/harness.mjs');
const { cenarioDaUrl, aplicarCenarioVida } = await import('../public/js/game.js');

test('scenario lookup recognizes only the named URL parameter', () => {
  assert.equal(cenarioDaUrl(''), null);
  assert.equal(cenarioDaUrl('?cenario=unknown'), null);
  assert.equal(cenarioDaUrl('?cenario=toString'), null);
  const scenario = cenarioDaUrl('?cenario=piscina-vestiario-canto');
  assert.equal(scenario.map, 'piscina_treta');
  assert.equal(scenario.character, 'esquerdomacho');
  assert.equal(scenario.team, 'E');
  const cidade = cenarioDaUrl('?cenario=cidade-lixo-avenida');
  assert.deepEqual({ ...cidade }, { map: 'invasao_javaporcos', rounds: 5, character: 'esquerdomacho', team: 'E', weapon: 'ak', x: 1.6, y: 0, z: 19.8, yaw: -0.8139618212362084, pitch: -0.45783350840494963 });
  // as linhas do Distrito e do Córrego não existem nesta variante: o link não abre cenário nenhum
  assert.equal(cenarioDaUrl('?cenario=distrito-entrada'), null);
  assert.equal(cenarioDaUrl('?cenario=corrego-margem-ponte'), null);
});

test('real round and respawn restore the scenario loadout', () => {
  const game = H.bootGame('piscina_treta', { textures: H.initTextures(), bots: 1, playerCharId: 'esquerdomacho' });
  game.cenario = cenarioDaUrl('?cenario=piscina-vestiario-canto');
  for (const reset of [() => game._startRound(), () => game._respawnPlayer()]) {
    game.player.pos.set(1, 0, 1);
    game.player.ammo.ak = { mag: 0, res: 0 };
    game.setCamView('third');
    reset();
    assert.deepEqual(game.player.pos.toArray(), [-12, 0, -21.5]);
    assert.equal(game.camView, 'first');
    assert.equal(game.player.weapon, 'ak');
    assert.deepEqual(game.player.ammo.ak, { mag: 30, res: 90 });
  }
  game.dispose();
});

test('scenario life restores point, first-person camera and full AK', () => {
  const scenario = cenarioDaUrl('?cenario=piscina-vestiario-canto');
  const player = { pos: { set(x,y,z) { Object.assign(this,{x,y,z}); } }, ammo: {} };
  const game = { player, settings: { camView: 'third' }, setCamView(view) { this.camView = view; this.settings.camView = view; } };
  aplicarCenarioVida(game, scenario);
  assert.deepEqual([player.pos.x,player.pos.y,player.pos.z,player.yaw,player.pitch], [-12,0,-21.5,Math.PI,-0.03]);
  assert.equal(game.camView, 'first');
  assert.equal(player.weapon, 'ak');
  assert.equal(player.primary, 'ak');
  assert.ok(player.ammo.ak.mag > 0 && player.ammo.ak.res > 0);
});

test('invite takes precedence over the scenario', () => {
  assert.equal(cenarioDaUrl('?sala=ABC&cenario=piscina-vestiario-canto'), null);
});

test('scenario lookup works without Object.hasOwn', async () => {
  const original = Object.hasOwn;
  try {
    Object.hasOwn = undefined;
    const module = await import('../public/js/game.js?ge007-no-hasown');
    assert.equal(module.cenarioDaUrl('?cenario=piscina-vestiario-canto').map, 'piscina_treta');
    assert.equal(module.cenarioDaUrl('?cenario=toString'), null);
  } finally { Object.hasOwn = original; }
});

test('pending splash gesture skips announcements for a scenario', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const body = source.match(/function dismissSplash\(e\) \{([\s\S]*?)\n\}\n\/\* RÉGUA:boot-splash-dismiss fim/)[1];
  let imports = 0;
  const splash = { dataset: {csEntradaPendente: '1'}, classList: { contains: () => false, add() {} }, remove() {} };
  const fn = new Function('document', 'cenario', 'onImport', `let e, _splashReady = true, _entradaEm, musicArmed, musicFade; const inspectionScreen = false, testMode = false, params = new URLSearchParams(); const loadingStage = {hide(){}}; const dockLoadingCharacter = () => {}; const window = {}; const contagem = {evento(){}}; const marcoFunil = () => {}; const _lobbyEntrou = () => {}; const focusMenu = () => {}; const startMenuMusic = () => {}; const mapasDoMenu = () => []; const setTimeout = () => 1; function dismissSplash(e) { ${body.replace("import('./mode-announcements.js')", 'onImport()')} } const entradaPendente = document.getElementById('boot-splash'); if (entradaPendente?.dataset.csEntradaPendente) { delete entradaPendente.dataset.csEntradaPendente; dismissSplash(); }`);
  fn({getElementById: () => splash}, {}, () => { imports++; return Promise.resolve({}); });
  assert.equal(imports, 0);
});

test('scenario exit tears down then reloads without the scenario, auto launch and screen parameters', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const quit = source.match(/function quitToMenu\(\) \{([\s\S]*?)\n\}\n\n\/\* ---------------- presença/)[1];
  assert.match(quit, /soltarPartida\(\);[\s\S]*location\.replace\(urlDeSaidaDoCenario\(location\.href\)\);/);
  assert.match(source, /game\?\.cenario\) \{ quitToMenu\(\); return; \}/);
  // reiniciar e revanche (startGame) repetem o cenário no mesmo link; só a saída para o menu o remove
  assert.match(source, /async function startGame\([^\n]*\) \{\n[^\n]*\n  if \([^\n]*game\?\.cenario\) \{ if \(online\) quitToMenu\(\); else repetirCenario\(\); return; \}/);
  const repetir = source.match(/function repetirCenario\(\) \{([\s\S]*?)\n\}\n/)[1];
  assert.match(repetir, /soltarPartida\(\);\n  location\.reload\(\);/);
  assert.doesNotMatch(repetir, /searchParams\.delete/);
  assert.match(source, /popstate', \(\) => \{ if \(cenario\) quitToMenu\(\)/);
  // home legado (?home=legacy): sem o bloco do hub, o voltar do navegador também encerra o cenário
  assert.match(source, /\n\} else \{\n[^\n]*\n  addEventListener\('popstate', \(\) => \{ if \(cenario\) quitToMenu\(\); \}\);\n\}\n/);
  assert.match(source, /async function abrirMultiplayer\(\) \{\s*if \([^\n]*game\?\.cenario\) \{ quitToMenu\(\); return; \}/);
  assert.match(source, /async function mpEntrar\([^\n]*\) \{\s*if \([^\n]*game\?\.cenario\) \{ quitToMenu\(\); return; \}/);
  // com `debug=1&auto=…` ou `tela=…` no link, sair não pode cair numa partida comum nem numa tela de inspeção
  // nem reabrir uma janela do hub, como `janela=configuracoes`
  const { estadoDaUrl } = await import('../public/js/rotas.js');
  const { urlDeSaidaDoCenario } = await import('../public/js/cenarios.js');
  const url = new URL(urlDeSaidaDoCenario('https://example.test/jogar?x=1&cenario=piscina-vestiario-canto&debug=1&auto=E,esquerdomacho&tela=pausa&janela=configuracoes&secao=loja&x=2#fim'));
  assert.equal(url.href, 'https://example.test/?x=1&debug=1&x=2#fim');
  // a tela do hub também mora no caminho: sair de `/configuracoes?cenario=…` não reabre as Configurações
  const saida = urlDeSaidaDoCenario('https://example.test/configuracoes?cenario=piscina-vestiario-canto');
  assert.equal(saida, 'https://example.test/');
  assert.deepEqual(estadoDaUrl(saida), {});
  assert.equal(estadoDaUrl('https://example.test/configuracoes')?.janela, 'configuracoes', 'o hub abre a janela pelo caminho');
  // na WebView, sair mantém `jogo=1`: sem ele a borda devolve o menu para /app
  const { desvioParaApp } = await import('../src/lib/server-traffic.mjs');
  const webview = (href) => desvioParaApp(new Request(href, { headers: { accept: 'text/html', 'user-agent': 'Mozilla/5.0 (Linux; Android 14; wv) musical_ly_2023' } }));
  const saidaWebview = urlDeSaidaDoCenario('https://www.corosolto.com.br/?cenario=piscina-vestiario-canto&jogo=1');
  assert.equal(saidaWebview, 'https://www.corosolto.com.br/?jogo=1');
  assert.equal(webview(saidaWebview), null);
  // sair da Cidade tira o cenário e mantém a origem: o menu depois da saída abre o mapa comum
  assert.equal(urlDeSaidaDoCenario('https://www.corosolto.com.br/?cenario=cidade-lixo-avenida&jogo=1&utm_source=x'), 'https://www.corosolto.com.br/?jogo=1&utm_source=x');
  assert.equal(webview('https://www.corosolto.com.br/'), 'https://www.corosolto.com.br/app');
  // entrada sem `jogo=1` que a borda deixou passar (`sala=` vazio, tela no caminho): reiniciar e sair seguem no jogo
  const { buscaLimpaDoCenario } = await import('../public/js/cenarios.js');
  for (const entrada of ['https://www.corosolto.com.br/?cenario=piscina-vestiario-canto&sala=', 'https://www.corosolto.com.br/configuracoes?cenario=piscina-vestiario-canto']) {
    const u = new URL(entrada);
    const limpo = `${u.origin}${u.pathname}${buscaLimpaDoCenario(u.search)}`;
    assert.equal(webview(`${u.origin}/${buscaLimpaDoCenario(u.search)}`), null, `reiniciar ${entrada}`);
    assert.equal(urlDeSaidaDoCenario(limpo), 'https://www.corosolto.com.br/?jogo=1', `sair ${entrada}`);
    assert.equal(webview(urlDeSaidaDoCenario(limpo)), null, `sair ${entrada}`);
  }
  const { resolveInspectionScreen } = await import('../public/js/screenquery.js');
  assert.equal(resolveInspectionScreen(url.searchParams), null);
  assert.doesNotMatch(source, /function encerrarCenario/);
});

test('scenario boot does not save rotated map', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  assert.match(source, /if \(!urlMap && !cenario\) \{ settings.map = currentMap; saveSettings\(\); \}/);
  assert.match(source, /if \(!cenario\)\n\s*if \(!location.pathname.startsWith\('\/u\/'\)\) hubNavigate/);

});

test('scenario boot does not persist a character choice', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  assert.match(source, /if \(\(typeof cenario === 'undefined' \|\| !cenario\) && !routeCharacterId && !rememberedDef\)/);
  assert.match(source, /if\(typeof cenario==='undefined'\|\|!cenario\)\{localStorage.setItem\('csbr-home-character',currentChar\);localStorage.setItem\('csbr-home-side',currentTeam\);\}/);
});

test('scenario roster uses match settings and pause camera uses selection', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  assert.match(source, /const _escalados = sessao \? \[\] : \(typeof cenarioLancamento !== \'undefined\' && cenarioLancamento \? settingsDaPartida : settings\).pinnedChars.filter/);
});

test('scenario opponent is independent of the roster draw', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const block = source.match(/  if \(typeof cenarioLancamento !== 'undefined' && cenarioLancamento && !sessao\) \{[\s\S]*?\n  \}/)[0];
  const choose = new Function('CHARACTERS', 'matchRoster', 'podeNoLado', `const cenarioLancamento = {}, sessao = null, charId = 'player', enemyFac = 'B'; ${block} return matchRoster.enemyDefs[0].id;`);
  const chars = [{id:'locked', passe:true}, {id:'first', team:'B'}, {id:'second', team:'B'}];
  for (const drawn of ['first', 'second']) assert.equal(choose(chars, {enemyDefs:[{id:drawn}]}, (c, side) => c.team === side), 'first');
});

test('scenario pause camera applies the selected view', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  assert.match(source, /if \(game\) game.setCamView\(cameraEl.value\)/);
});

test('scenario launch binds map, mode and scenario across awaits', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const launch = source.slice(source.indexOf('async function startGame('), source.indexOf('function quitToMenu('));
  assert.match(launch, /const mapaLancamento = currentMap, modoLancamento = matchMode, cenarioLancamento =/);
  assert.match(launch, /comMapaCarregado\(mapaLancamento/);
  assert.match(launch, /mapId: .*mapaLancamento/);
  assert.match(launch, /cenario: sessao.*cenarioLancamento/);
  assert.match(launch, /modoLancamento.*=== 'ctf'/);
});

test('launch race fixture supports the scenario hint lookup', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const fixture = await readFile(new URL('../tools/eval/launch-race-check.mjs', import.meta.url), 'utf8');
  const documentLiteral = fixture.match(/document: (\{ pointerLockElement: null[^\n]*\}),/)[1];
  const document = new Function(`return (${documentLiteral})`)();
  const hint = source.match(/  document\.getElementById\('cenario-dica'\)\?\.remove\(\);[\s\S]*?\n  \}/)[0];
  assert.doesNotThrow(() => new Function('document', 'game', hint)(document, { cenario: null }));
});

test('scenario settings keep live preferences and isolate forced values', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const expression = source.match(/: cenarioLancamento \? (.*)\n    : ehMapaJavaporcos/)[1];
  const settings = { sens: 1, invertY: false, quality: 'low', fxFlash: 'off', camView: 'third', wpnMode: 'primary', allyBots: 2, enemyBots: 3, difficulty: 'hard', pinnedChars: ['x'] };
  const match = new Function('settings', 'ehMapaJavaporcos', 'mapaLancamento', 'equipeJavaporcos', `return ${expression}`)(settings, () => false, 'piscina_treta', null);
  settings.sens = 2; settings.invertY = true;
  assert.equal(match.sens, 2); assert.equal(match.invertY, true);
  match.sens = 1.5; assert.equal(settings.sens, 1.5);
  for (const [key, value] of Object.entries({quality:'med', fxFlash:'normal', camView:'first', wpnMode:'all', allyBots:0, enemyBots:1, difficulty:'easy'})) {
    settings[key] = 'changed'; assert.equal(match[key], value);
  }
  // Game writes a forced key (camera toggle): it stays in the match and never reaches saved settings.
  settings.camView = 'third'; match.camView = 'shoulder';
  assert.equal(match.camView, 'shoulder'); assert.equal(settings.camView, 'third');
  match.pinnedChars.push('y'); assert.deepEqual(settings.pinnedChars, ['x']);
});

test('a horde scenario plays the default rules and defenders, whatever was saved', async () => {
  const { readFile } = await import('node:fs/promises');
  const { regrasDaInvasao } = await import('../public/js/javaporcos_partida.js');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const expression = source.match(/: cenarioLancamento \? (.*)\n    : ehMapaJavaporcos/)[1];
  const { ehMapaJavaporcos } = await import('../public/js/maps.js');
  const { equipeJavaporcos } = await import('../public/js/javaporcos_equipe.js');
  const settings = { javaporcos: { times: 3, defensores: 5, fim: 'tempo', minutos: 9, wipe: 'partida', criterio: 'abates' }, allyBots: 7, enemyBots: 4, pinnedChars: [] };
  const match = new Function('settings', 'ehMapaJavaporcos', 'mapaLancamento', 'equipeJavaporcos', `return ${expression}`)(settings, ehMapaJavaporcos, 'vila_da_mata', equipeJavaporcos);
  assert.deepEqual(regrasDaInvasao(match.javaporcos), regrasDaInvasao({}));
  // defensores padrão da horda solo, não o adversário único dos outros mapas
  assert.equal(match.allyBots, 3); assert.equal(match.enemyBots, 0); assert.equal(match.javaporcos.defensores, 4);
  assert.equal(regrasDaInvasao(match.javaporcos).times, 2);
  assert.equal(regrasDaInvasao(match.javaporcos).ondas, 8);
});

test('scenario launch uses captured effective mode in roster and counter', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const launch = source.slice(source.indexOf('async function _startGame('), source.indexOf('function quitToMenu('));
  assert.match(launch, /const modoEfetivoLancamento = MAPS\[mapaLancamento\]\?\.objectiveMode \? 'rounds' : modoLancamento/);
  assert.match(launch, /ctf: modoEfetivoLancamento === 'ctf'/);
  assert.match(launch, /mode: \(typeof modoEfetivoLancamento !== 'undefined' \? modoEfetivoLancamento : modoEfetivoAtual\(\)\)/);
});

test('scenario round count lives in the scenario entry', async () => {
  assert.equal(cenarioDaUrl('?cenario=piscina-vestiario-canto').rounds, 5);
  // a tabela é a fonte: todo cenário traz um teto válido, então o padrão do roundsDoCenario nunca entra
  const { IDS_DE_CENARIO } = await import('../public/js/cenarios.js');
  const { roundsDoCenario, sanitizeRounds } = await import('../public/js/game.js');
  const { MAPS, resolveMapId } = await import('../public/js/maps.js');
  for (const id of IDS_DE_CENARIO) {
    const c = cenarioDaUrl(`?cenario=${id}`);
    assert.equal(sanitizeRounds(c.rounds), c.rounds, `${id}: teto inválido na tabela`);
    assert.equal(roundsDoCenario(c), c.rounds, id);
    // o Game compara com o id resolvido: apelido (fy_*) na tabela nunca casaria
    assert.equal(resolveMapId(c.map), c.map, `${id}: mapa fora do id canônico`);
    assert.ok(MAPS[c.map], `${id}: mapa inexistente`);
  }
  const { readFile } = await import('node:fs/promises');
  const game = await readFile(new URL('../public/js/game.js', import.meta.url), 'utf8');
  const main = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  // o teto do cenário passa pelo sanitizeRounds, como qualquer partida, e não é reescrito depois
  assert.match(game, /if \(cenarioDaPartida\) roundsMax = roundsDoCenario\(cenarioDaPartida\);\n\s*const requestedRounds = sanitizeRounds\(roundsMax\);/);
  assert.doesNotMatch(game, /this\._roundsMax = this\.cenario\.rounds/);
  // CTF, arena e mapa diferente do que o cenário nomeia não recebem o cenário, nem passado direto ao construtor
  assert.match(game, /const cenarioDaPartida = !this\.online && !this\.ctf && !this\.arena && this\._mapId === cenario\?\.map \? cenario : null;/);
  assert.doesNotMatch(game, /this\._mapId === 'piscina_treta' \? cenario/);
  // a arma do adversário é a do cenário, não sorteada: Antes e Depois mostram a mesma cena
  assert.match(main, /: cenarioLancamento \? Array\.from\(\{ length: tamanhoArmas \* 2 \}, \(\) => cenarioLancamento\.weapon\)\n\s*: pickMatchWeapons\(/);
  // o card VS mostra o mesmo teto que o Game usa
  assert.match(main, /cenarioLancamento \? roundsDoCenario\(cenarioLancamento\) : matchRounds\(\)/);
});

test('the pause camera selector shows the camera the scenario uses', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  // salvo em terceira pessoa, o cenário começa em primeira: o seletor precisa mostrar primeira
  assert.match(source, /game\.onCamViewChange = \(mode\) => \{ \$\('set-camera'\)\.value = mode; if \(!cenarioLancamento\) \{ settings\.camView = mode; saveSettings\(\); \} \};/);
  assert.match(source, /if \(cenarioLancamento\) \$\('set-camera'\)\.value = game\.camView;/);
});

test('the VS card and the game read the same round count for the scenario', async () => {
  const { roundsDoCenario } = await import('../public/js/game.js');
  assert.equal(roundsDoCenario({ rounds: 5 }), 5);
  assert.equal(roundsDoCenario({ rounds: 16 }), 5);
  assert.equal(roundsDoCenario({ rounds: 0 }), 5);
});

test('ctf=1 on the link does not turn the scenario into Capture the Flag', async () => {
  const { spawnSync } = await import('node:child_process');
  const codigo = `
    const { bootGame, initTextures } = await import('./tools/eval/harness.mjs');
    const { cenarioDaUrl } = await import('./public/js/game.js');
    const c = cenarioDaUrl('?cenario=piscina-vestiario-canto');
    const r = [];
    for (const com of [false, true]) {
      const g = bootGame(c.map, { textures: initTextures(), bots: 0, cenario: com ? c : null });
      r.push({ com, ctf: g.ctf, cenario: !!g.cenario, rounds: g.roundsMax });
      g.world.ambience?.dispose();
    }
    console.log('RESULTADO ' + JSON.stringify(r));`;
  const res = spawnSync(process.execPath, ['--input-type=module', '-e', codigo], { cwd: new URL('..', import.meta.url), encoding: 'utf8', env: { ...process.env, SIM_QS: 'ctf=1' } });
  assert.equal(res.status, 0, res.stderr.slice(-1500));
  const [sem, com] = JSON.parse(res.stdout.match(/RESULTADO (.*)/)[1]);
  // sem cenário o `?ctf=1` segue valendo; com o cenário a partida fica em rounds, com a cena fixa
  assert.deepEqual(sem, { com: false, ctf: true, cenario: false, rounds: sem.rounds });
  assert.deepEqual(com, { com: true, ctf: false, cenario: true, rounds: 5 });
});

test('diff on the link does not change the scenario difficulty', async () => {
  const { spawnSync } = await import('node:child_process');
  const codigo = `
    const { bootGame, initTextures } = await import('./tools/eval/harness.mjs');
    const { cenarioDaUrl } = await import('./public/js/game.js');
    const c = cenarioDaUrl('?cenario=piscina-vestiario-canto');
    const r = [];
    for (const com of [false, true]) {
      const g = bootGame(c.map, { textures: initTextures(), bots: 0, cenario: com ? c : null, settings: { difficulty: 'easy' } });
      r.push({ com, mul: g._diffMul, dano: g._botDmgPlayer });
      g.world.ambience?.dispose();
    }
    console.log('RESULTADO ' + JSON.stringify(r));`;
  const rodar = (qs) => {
    const res = spawnSync(process.execPath, ['--input-type=module', '-e', codigo], { cwd: new URL('..', import.meta.url), encoding: 'utf8', env: { ...process.env, SIM_QS: qs } });
    assert.equal(res.status, 0, res.stderr.slice(-1500));
    return JSON.parse(res.stdout.match(/RESULTADO (.*)/)[1]);
  };
  const [semLimpo, comLimpo] = rodar('');
  const [semHard, comHard] = rodar('diff=hard');
  // sem cenário o `?diff=hard` segue valendo; com o cenário fica a dificuldade fácil dos settings dele
  assert.equal(semLimpo.mul, 0.5);
  assert.equal(semHard.mul, 1);
  assert.deepEqual(comHard, comLimpo);
  assert.equal(comHard.mul, 0.5);
});

test('economia=0 on the link does not turn the scenario shop off', async () => {
  const { spawnSync } = await import('node:child_process');
  const { readFile } = await import('node:fs/promises');
  const main = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /: economiaLigada\(\{ busca: cenarioLancamento \? '' : location\.search, wpnMode: selecaoArmas\.wpnMode/);
  const codigo = `
    const { bootGame, initTextures } = await import('./tools/eval/harness.mjs');
    const { cenarioDaUrl } = await import('./public/js/game.js');
    const c = cenarioDaUrl('?cenario=piscina-vestiario-canto');
    const r = [];
    for (const com of [false, true]) {
      const g = bootGame(c.map, { textures: initTextures(), bots: 0, cenario: com ? c : null, economia: true });
      r.push({ com, loja: g._ecoLigada });
      g.world.ambience?.dispose();
    }
    console.log('RESULTADO ' + JSON.stringify(r));`;
  const res = spawnSync(process.execPath, ['--input-type=module', '-e', codigo], { cwd: new URL('..', import.meta.url), encoding: 'utf8', env: { ...process.env, SIM_QS: 'economia=0' } });
  assert.equal(res.status, 0, res.stderr.slice(-1500));
  const [sem, com] = JSON.parse(res.stdout.match(/RESULTADO (.*)/)[1]);
  // sem cenário o `?economia=0` segue desligando a loja; com o cenário ela fica ligada
  assert.deepEqual(sem, { com: false, loja: false });
  assert.deepEqual(com, { com: true, loja: true });
});

test('tuning parameters on the scenario link do not reach the game', async () => {
  const { spawnSync } = await import('node:child_process');
  const { readFile } = await import('node:fs/promises');
  const main = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  // a limpeza só vale se roda antes de qualquer módulo do jogo ler a URL
  assert.match(main.split('\n').find((linha) => linha.startsWith('import ')), /^import '\.\/cenario-link\.js';$/);
  const codigo = `
    const { bootGame, initTextures } = await import('./tools/eval/harness.mjs');
    const { cenarioDaUrl } = await import('./public/js/game.js');
    const c = cenarioDaUrl(location.search);
    const g = bootGame('piscina_treta', { textures: initTextures(), bots: 0, cenario: c, settings: { difficulty: 'normal' } });
    console.log('RESULTADO ' + JSON.stringify({ busca: location.search, cenario: !!c, dano: g._botDmgPlayer }));
    g.world.ambience?.dispose();`;
  const rodar = (qs) => {
    const res = spawnSync(process.execPath, ['--input-type=module', '-e', codigo], { cwd: new URL('..', import.meta.url), encoding: 'utf8', env: { ...process.env, SIM_QS: qs } });
    assert.equal(res.status, 0, res.stderr.slice(-1500));
    return JSON.parse(res.stdout.match(/RESULTADO (.*)/)[1]);
  };
  const limpo = rodar('');
  const ajustado = rodar('botfair=0&pace=1');
  // sem cenário os parâmetros de ajuste seguem valendo (o arnês zera o alvo de abates, então o `pace` só aparece na busca)
  assert.equal(ajustado.dano, 0.85);
  assert.notEqual(limpo.dano, 0.85);
  assert.equal(ajustado.busca, 'botfair=0&pace=1');
  const cena = rodar('cenario=piscina-vestiario-canto');
  const cenaAjustada = rodar('botfair=0&cenario=piscina-vestiario-canto&pace=1');
  assert.equal(cena.cenario, true);
  assert.equal(cena.busca, '?cenario=piscina-vestiario-canto&jogo=1');
  assert.deepEqual(cenaAjustada, cena);
  // nenhuma linha traz bandeira de cena: a do link não passa para a busca limpa
  assert.equal(rodar('cenaTravessia=0&cenario=cidade-lixo-avenida&pace=1').busca, '?cenario=cidade-lixo-avenida&jogo=1');
  assert.equal(rodar('cenario=piscina-vestiario-canto&cenaTravessia=1').busca, '?cenario=piscina-vestiario-canto&jogo=1');
  // `jogo=1` entra sempre no link limpo, que o reiniciar recarrega: abrir o cenário é escolher jogar
  assert.deepEqual(rodar('botfair=0&cenario=piscina-vestiario-canto&jogo=1'), { ...cena, busca: '?cenario=piscina-vestiario-canto&jogo=1' });
  // convite manda: com `sala` não há cenário nem limpeza
  assert.equal(rodar('sala=ABC&cenario=piscina-vestiario-canto&pace=1').busca, 'sala=ABC&cenario=piscina-vestiario-canto&pace=1');
});

test('the page cleans the scenario link before any other script reads the URL', async () => {
  const { readFile } = await import('node:fs/promises');
  const vm = await import('node:vm');
  const astro = await readFile(new URL('../src/pages/index.astro', import.meta.url), 'utf8');
  const { buscaLimpaDoCenario, IDS_DE_CENARIO, CENAS_DE_CENARIO, PARAMETROS_DE_ORIGEM } = await import('../public/js/cenarios.js');
  // apibase (`api`), contagem (`debug`), o tema (`ui`) e o i18n (`lang`) leem a busca ao carregar: o primeiro script da página limpa antes
  const head = astro.slice(astro.indexOf('<head>'));
  const primeiro = head.match(/<script\b[^>]*>([\s\S]*?)<\/script>/);
  assert.match(primeiro[0], /^<script is:inline define:vars=\{\{ IDS_DE_CENARIO, CENAS_DE_CENARIO, PARAMETROS_DE_ORIGEM \}\}>/);
  assert.match(astro, /^import \{ IDS_DE_CENARIO, CENAS_DE_CENARIO, PARAMETROS_DE_ORIGEM \} from '\.\.\/\.\.\/public\/js\/cenarios\.js';$/m);
  const rodar = (search) => {
    const loc = { pathname: '/jogar', search, hash: '#x' };
    const history = { state: { s: 1 }, replaceState(estado, _t, url) { assert.deepEqual(estado, { s: 1 }); const u = new URL(url, 'https://example.test'); loc.pathname = u.pathname; loc.search = u.search; loc.hash = u.hash; } };
    vm.runInNewContext(primeiro[1], { location: loc, history, URLSearchParams, IDS_DE_CENARIO, CENAS_DE_CENARIO, PARAMETROS_DE_ORIGEM });
    return loc;
  };
  const casos = ['', '?api=/review-api&debug=1', '?cenario=piscina-vestiario-canto',
    '?api=/review-api&cenario=piscina-vestiario-canto&debug=1&ui=legacy&lang=en&botfair=0',
    '?jogo=1&lang=en&cenario=piscina-vestiario-canto', '?cenario=nao-existe&api=/x', '?sala=ABC&cenario=piscina-vestiario-canto&api=/x',
    '?cenario=piscina-vestiario-canto&cenario=outro&oficina=1',
    '?utm_source=ge007&cenario=piscina-vestiario-canto&utm_medium=share&utm_campaign=piscina&treta=x&gclid=1&botfair=0',
    '?cenario=cidade-lixo-avenida', '?cenaTravessia=0&cenario=cidade-lixo-avenida&utm_source=x', '?cenario=piscina-vestiario-canto&cenaTravessia=1',
    '?cenario=distrito-entrada', '?cenario=corrego-margem-ponte'];
  for (const busca of casos) {
    const loc = rodar(busca);
    assert.equal(loc.search, buscaLimpaDoCenario(busca) ?? busca, busca);
    assert.equal(loc.hash, '#x');
    assert.equal(loc.pathname, '/jogar');
  }
  assert.equal(rodar('?api=/review-api&cenario=piscina-vestiario-canto&debug=1&ui=legacy&lang=en').search, '?cenario=piscina-vestiario-canto&jogo=1');
  // a origem da campanha chega à contagem de jogadores únicos; o convite `treta` (aviso na tela) sai
  const { atribuirVisita } = await import('../public/js/player-unique.js');
  const campanha = rodar('?utm_source=ge007-review&utm_medium=share&utm_campaign=piscina&treta=abc&botfair=0&cenario=piscina-vestiario-canto');
  assert.equal(campanha.search, '?cenario=piscina-vestiario-canto&jogo=1&utm_source=ge007-review&utm_medium=share&utm_campaign=piscina');
  assert.deepEqual(atribuirVisita({ search: campanha.search }), { source: 'ge007-review', medium: 'share', campaign: 'piscina' });
  assert.deepEqual([...IDS_DE_CENARIO], ['piscina-vestiario-canto', 'cidade-lixo-avenida']);
  // a bandeira da cena vem da linha: sem linha com bandeira, um cenário não a herda do link
  assert.equal(rodar('?cenaTravessia=0&cenario=cidade-lixo-avenida&utm_source=x').search, '?cenario=cidade-lixo-avenida&jogo=1&utm_source=x');
  assert.equal(rodar('?cenario=piscina-vestiario-canto&cenaTravessia=1').search, '?cenario=piscina-vestiario-canto&jogo=1');
  assert.deepEqual(JSON.parse(JSON.stringify(CENAS_DE_CENARIO)), {});
});

test('the app landing keeps the scenario the game will read', async () => {
  const { spawnSync } = await import('node:child_process');
  const { cenarioDaUrl } = await import('../public/js/cenarios.js');
  // processo limpo: sem o `document` do arnês, a landing não se liga sozinha ao ser importada
  const codigo = `
    globalThis.location = { origin: 'https://www.corosolto.com.br', search: '?cenario=piscina-vestiario-canto&cenario=outro&jogo=0' };
    Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (Macintosh)' }, configurable: true });
    const { ligar } = await import('./public/js/landing-app.js');
    const no = () => ({ href: '', hidden: false, addEventListener() {} });
    const nos = { 'app-abrir': no(), 'app-dica': no(), 'app-aqui': no() };
    ligar({ documento: { getElementById: (id) => nos[id], querySelectorAll: () => [] } });
    console.log('RESULTADO ' + nos['app-aqui'].href);`;
  const res = spawnSync(process.execPath, ['--input-type=module', '-e', codigo], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr.slice(-1500));
  const href = res.stdout.match(/RESULTADO (.*)/)[1];
  // `/app?cenario=a&cenario=b` abre o mesmo cenário que `/?cenario=a&cenario=b`: o primeiro valor
  assert.equal(href, '/?cenario=piscina-vestiario-canto&cenario=outro&jogo=1');
  assert.equal(cenarioDaUrl(new URL(href, 'https://x.test').search)?.map, 'piscina_treta');
});

test('the scenario hint replaces the legacy shortcut bar, which announces M', async () => {
  const { readFile } = await import('node:fs/promises');
  const main = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  const astro = await readFile(new URL('../src/pages/index.astro', import.meta.url), 'utf8');
  assert.match(astro, /<div id="hud-shortcuts">[^\n]*M TROCAR DE TIME/);
  assert.match(main, /document\.getElementById\('cenario-dica'\)\?\.remove\(\);\n(?:[^\n]*\n){2}  const atalhos = document\.getElementById\('hud-shortcuts'\);\n  if \(atalhos\) atalhos\.style\.display = game\.cenario \? 'none' : '';\n  if \(game\.cenario\) \{/);
});

test('the scenario does not switch sides', async () => {
  const { readFile } = await import('node:fs/promises');
  const game = await readFile(new URL('../public/js/game.js', import.meta.url), 'utf8');
  assert.match(game, /if \(e\.code === 'KeyM' && !this\.cenario\) \{ if \(this\.onRequestSwitch\) this\.onRequestSwitch\(\); else this\._switchTeam\(\); \}/);
  assert.match(game, /  _switchTeam\(charId\) \{\n    if \(this\.cenario \|\| !this\.player\.alive/);
});

test('switching team inside the scenario keeps the saved home character', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/js/main.js', import.meta.url), 'utf8');
  assert.match(source, /if \(HUB_ENABLED && !game\.cenario\) localStorage\.setItem\('csbr-home-character', currentChar\);/);
  assert.doesNotMatch(source, /if \(HUB_ENABLED\) localStorage\.setItem\('csbr-home-character', currentChar\);/);
});

test('scenario point is free on the Piscina, and a wall there fails the check', async () => {
  const { spawnSync } = await import('node:child_process');
  const roda = (...args) => spawnSync(process.execPath, ['tools/eval/ge-007-cenario-spawn-check.mjs', ...args], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  const r = roda('--self-test');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const caso of ['nominal', 'parede-no-ponto', 'paredes-opostas', 'parede-contra-limite', 'canto-diagonal']) assert.match(r.stdout, new RegExp(`"caso":"${caso}","status":"PASS"`));
  assert.match(r.stdout, /GE-007 SPAWN SELF-TEST PASS/);
});
