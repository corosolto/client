/* RS1 a RS6: skin de personagem comprada é PERSONAGEM SELECIONÁVEL no modal TODOS OS
 * PERSONAGENS (pedido do dono, 23/10/2026), e não só um card da loja.
 *
 * Roda o treta-store.js REAL num vm (sem browser, sem rede) e lê o fonte do main.js para
 * provar a fiação do modal. Posse, venda e nome vêm do catálogo do servidor; arte e
 * aprovação vêm de public/models/skins/manifest.json. Nada de número ou nome inventado.
 *
 * Mutantes (--mutante=<nome>), cada um apaga/inverte UMA linha do fonte real:
 * sem-disponivel, sem-aprovado, sem-posse, sem-desequipar, sem-redesenho, sem-nome-skin */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { TRETA_SKINS, TRETA_WEAPON_SKINS, TRETA_GLOVES, TRETA_PACKS, TRETA_EYEWEAR } from '../../public/js/treta-catalog.js';
import { tr, frase, LANG } from '../../public/js/i18n.js';
import { provaMutantes } from './lib/prova-mutantes.mjs';

provaMutantes(import.meta.url, {
  'sem-posse': /^RED {2}RS1 /,
  'sem-disponivel': /^RED {2}RS2 /,
  'sem-aprovado': /^RED {2}RS3 /,
  'sem-desequipar': /^RED {2}RS5 .*não desequipa a skin/,
  'sem-redesenho': /^RED {2}RS5 .*não redesenha o modal/,
  'sem-nome-skin': /^RED {2}RS5 .*Selecionado não mostra a skin/,
});

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=');
const MUT = arg('mutante');

const MUTANTES = {
  'sem-disponivel': ['loja', "    if(!posse || server.available!==true || (server.slot || 'character')!=='character')continue;\n", "    if(!posse || (server.slot || 'character')!=='character')continue;\n"],
  'sem-aprovado': ['loja', '    if(!arte || arte.approved!==true || arte.model!==server.model_path || arte.character!==server.character_id)continue;\n', ''],
  'sem-posse': ['loja', '    const posse=inventory.find(p=>p.skin_id===server.id);\n', '    const posse=inventory.find(p=>p.skin_id!==server.id);\n'],
  'fallback-sem-skin': ['main', '!travado && def.id === efetivo && !equipada', '!travado && def.id === efetivo && !equipada && currentChar === efetivo'],
  'base-invertida': ['main', "String(!travado && def.id === efetivo && !equipada)", "String(!(!travado && def.id === efetivo && !equipada))"],
  'fallback-travado': ['main', 'def && !personagemTravado(def) ? def', 'def && personagemTravado(def) ? def'],
  'skin-sem-fallback': ['main', 'skin.equipped && def.id === efetivo', 'skin.equipped && def.id === currentChar'],
  'base-com-skin': ['main', 'def.id === efetivo && !equipada', 'def.id === efetivo'],
  'base-travada': ['main', '!travado && def.id === efetivo && !equipada', 'def.id === efetivo && !equipada'],
  'sem-desequipar': ['main', 'if (equipadaAgora && !await host.loja.desequipar())', 'if (false && !await host.loja.desequipar())'],
  'sem-redesenho': ['main', "if(!$('hub-roster-modal')?.hidden)hubRosterRender?.();", ''],
  'sem-skin-na-frase': ['main', "selected.name, skinAtual ? skinAtual.name : '');", "selected.name);"],
  'sem-nome-skin': ['main', "selected.name, skinAtual ? skinAtual.name : ''", "selected.name, ''"],
};
if (MUT && !MUTANTES[MUT]) { console.error(`mutante desconhecido: ${MUT}`); process.exit(2); }
const muta = (alvo, fonte) => {
  if (!MUT || MUTANTES[MUT][0] !== alvo) return fonte;
  const [, velho, novo] = MUTANTES[MUT];
  const n = fonte.replace(velho, novo);
  if (n === fonte) { console.error(`MUTANTE ${MUT} NAO APLICOU`); process.exit(2); }
  return n;
};

let falhas = 0;
const caso = (id, nome, fn) => {
  try { fn(); console.log(`PASS ${id} ${nome}`); }
  catch (e) { falhas++; console.log(`RED  ${id} ${nome}: ${String(e.message).split('\n')[0]}`); }
};

const fonteLoja = muta('loja', read('public/js/treta-store.js'));
const fonteMain = muta('main', read('public/js/main.js'));
const MANIFESTO = JSON.parse(read('public/models/skins/manifest.json')).skins;

/* O módulo da loja é de browser: só os imports saem, o corpo roda inteiro no vm. */
function carrega() {
  const corpo = fonteLoja.replace(/^import .*$/gm, '').replace(/^export /gm, '');
  const ctx = {
    TRETA_SKINS, TRETA_WEAPON_SKINS, TRETA_GLOVES, TRETA_PACKS, TRETA_EYEWEAR,
    document: { addEventListener: () => {}, getElementById: () => null },
  };
  vm.runInNewContext(`${corpo}\n;globalThis.__api={skinsDeArmario,tretaSkinsDoArmario};`, ctx);
  return ctx.__api;
}
const api = carrega();

/* Catálogo do servidor espelhando o manifesto real: o nome é do SERVIDOR de propósito,
   diferente do nome do catálogo local do cliente (treta-catalog.js). */
const servidor = (id, extra = {}) => ({
  id, name: `Skin ${id} do servidor`, character_id: MANIFESTO[id].character, price: 300,
  model_path: MANIFESTO[id].model, available: true, slot: 'character', weapon_id: null, ...extra,
});
const posse = (id, equipped = false) => ({ skin_id: id, equipped, slot: 'character', weapon_id: null });
/* O vm tem Array próprio: trazer a lista para cá antes de comparar. */
const aqui = (lista) => [...lista];
const ids = (lista) => aqui(lista).map((s) => s.id);

caso('RS1', 'skin não possuída fica de fora; a possuída entra no armário', () => {
  const catalogo = [servidor('lula-drip'), servidor('bolsonaro-drip')];
  const armario = api.skinsDeArmario([posse('lula-drip')], catalogo, MANIFESTO);
  assert.deepEqual(ids(armario), ['lula-drip']);
  assert.equal(armario[0].character, 'barbudo');
  assert.equal(armario[0].poster, MANIFESTO['lula-drip'].poster);
  assert.deepEqual(ids(api.skinsDeArmario([], catalogo, MANIFESTO)), []);
});

caso('RS2', 'skin com available:false no catálogo do servidor fica de fora', () => {
  const catalogo = [servidor('lula-drip', { available: false }), servidor('bolsonaro-drip')];
  const armario = api.skinsDeArmario([posse('lula-drip', true), posse('bolsonaro-drip')], catalogo, MANIFESTO);
  assert.deepEqual(ids(armario), ['bolsonaro-drip']);
});

caso('RS3', 'manifesto manda: approved:false ou model fora do model_path fica de fora', () => {
  assert.equal(MANIFESTO['lula-na-regua'].approved, false, 'fixture: lula-na-regua deixou de ser a skin em revisão');
  const naoAprovada = api.skinsDeArmario(
    [posse('lula-na-regua', true), posse('bolsonaro-drip')],
    [servidor('lula-na-regua'), servidor('bolsonaro-drip')], MANIFESTO);
  assert.deepEqual(ids(naoAprovada), ['bolsonaro-drip']);
  const modeloTrocado = api.skinsDeArmario(
    [posse('lula-drip', true), posse('bolsonaro-drip')],
    [servidor('lula-drip', { model_path: '/models/skins/lula-drip-000000000000.glb' }), servidor('bolsonaro-drip')], MANIFESTO);
  assert.deepEqual(ids(modeloTrocado), ['bolsonaro-drip']);
  const personagemTrocado = api.skinsDeArmario(
    [posse('lula-drip', true), posse('bolsonaro-drip')],
    [servidor('lula-drip', { character_id: 'capitao' }), servidor('bolsonaro-drip')], MANIFESTO);
  assert.deepEqual(ids(personagemTrocado), ['bolsonaro-drip']);
  const semManifesto = api.skinsDeArmario([posse('lula-drip', true)], [servidor('lula-drip')], undefined);
  assert.deepEqual(aqui(semManifesto), [], 'sem manifesto carregado nada pode entrar no armário');
});

caso('RS4', 'equipped vem do inventário e o nome vem do catálogo do SERVIDOR', () => {
  const catalogo = [servidor('lula-drip', { name: 'Barbudo do Servidor' }), servidor('bolsonaro-drip', { name: 'Capitão do Servidor' })];
  const ligado = api.skinsDeArmario([posse('lula-drip', true), posse('bolsonaro-drip', true)], catalogo, MANIFESTO);
  const desligado = api.skinsDeArmario([posse('lula-drip', false), posse('bolsonaro-drip', false)], catalogo, MANIFESTO);
  assert.deepEqual(aqui(ligado).map((s) => s.equipped), [true, true]);
  assert.deepEqual(aqui(desligado).map((s) => s.equipped), [false, false]);
  assert.deepEqual(aqui(ligado).map((s) => s.name), ['Barbudo do Servidor', 'Capitão do Servidor']);
  const localDoCliente = TRETA_SKINS.find((s) => s.id === 'lula-drip').name;
  assert.equal(aqui(ligado).some((s) => s.name === localDoCliente), false, `nome saiu do catálogo local (${localDoCliente})`);
});

function renderRoster(fonte, currentChar, equipada) {
  const nodes = new Map();
  const element = () => ({ children: [], attrs: {}, dataset: {}, style: { setProperty() {} }, classList: { add() {} },
    append(...items) { this.children.push(...items); }, appendChild(item) { this.children.push(item); },
    replaceChildren() { this.children = []; }, setAttribute(k, v) { this.attrs[k] = v; }, focus() {} });
  const $ = (id) => { if (!nodes.has(id)) nodes.set(id, element()); return nodes.get(id); };
  const chars = [{ id: 'livre', team: 'E', name: 'Livre' }, { id: 'travado', team: 'E', name: 'Travado' }];
  const contexto = { document: { createElement: element }, $, CHARACTERS: chars, currentChar, currentTeam: 'E',
    hubRosterLado: 'E', hubRosterCat: null, hubRosterRender: null, settings: { pinnedChars: [], allyBots: 0, enemyBots: 0 },
    personagemTravado: (def) => def.id === 'travado', nivelDoPersonagem: () => 1, podeNoLado: () => true,
    ladoValido: () => 'E', ladosDe: () => ['E'], host: { loja: { armario: () => equipada ? [{ character: 'livre', equipped: true, name: 'Skin', poster: '' }] : [] } },
    factionDefinition: () => ({ crest: '' }), urlDoBrasao: () => '', tr: (x) => x, frase: () => '', FACTION_NAME: { E: 'E', B: 'B' },
    PALETA: { E: { base: '' }, B: { base: '' } }, ICONE_CADEADO_PASSE: '',
  };
  const livre = fonte.slice(fonte.indexOf('const personagemLivre = '), fonte.indexOf('\n', fonte.indexOf('  : CHARACTERS.find(', fonte.indexOf('const personagemLivre = '))));
  const roster = fonte.slice(fonte.indexOf('function openHubRoster('), fonte.indexOf('\nlet currentEnemyFaction', fonte.indexOf('function openHubRoster(')));
  vm.runInNewContext(`${livre}\n${roster}\nopenHubRoster(false);`, contexto);
  return $('hub-roster-grid').children.map((cell) => ({ classe: cell.className, nome: cell.children[0].children[1].textContent, pressed: cell.children[0].attrs['aria-pressed'] }));
}

caso('RS5', 'fiação do modal: armário no openHubRoster, equipar na célula de skin, desequipar no personagem base', () => {
  const fonteLojaDoSite = read('public/js/host-loja.js');
  for (const ligacao of ['armario: tretaSkinsDoArmario,', 'equipar: equiparTretaSkin,', 'desequipar: desequiparTretaSkin,']) {
    assert.ok(fonteLojaDoSite.includes(ligacao), `host-loja.js não liga ${ligacao}`);
  }
  const inicio = fonteMain.indexOf('function openHubRoster(');
  const fim = fonteMain.indexOf('\nlet currentEnemyFaction', inicio);
  assert.ok(inicio >= 0 && fim > inicio, 'openHubRoster não encontrado no main.js');
  const roster = fonteMain.slice(inicio, fim);
  assert.ok(/const armario = host\.loja\.armario\(\);/.test(roster), 'openHubRoster não lê o armário');
  assert.ok(/hub-roster-cell hub-roster-cell--skin/.test(roster), 'não há célula de skin na grade');
  assert.ok(/skinButton\.onclick = async \(\) => \{[\s\S]{0,200}?host\.loja\.equipar\(skin\.id\)/.test(roster), 'clique da skin não equipa a skin');
  assert.ok(/if \(equipadaAgora && !await host\.loja\.desequipar\(\)\) throw new Error/.test(roster), 'clique do personagem base não desequipa a skin equipada');
  const base = renderRoster(fonteMain, 'livre', false);
  assert.equal(base.find((c) => c.nome === 'Livre').pressed, 'true', 'card base livre não está selecionado');
  assert.equal(base.find((c) => c.nome === 'Travado').pressed, 'false', 'card travado selecionado');
  const fallbackSemSkin = renderRoster(fonteMain, 'travado', false);
  assert.equal(fallbackSemSkin.filter((c) => c.pressed === 'true').length, 1, 'fallback sem skin precisa de um card selecionado');
  assert.equal(fallbackSemSkin.find((c) => c.nome === 'Livre').pressed, 'true', 'card base do fallback sem skin não está selecionado');
  const fallback = renderRoster(fonteMain, 'travado', true);
  assert.equal(fallback.filter((c) => c.pressed === 'true').length, 1, 'fallback com skin precisa de um card selecionado');
  assert.equal(fallback.find((c) => c.nome === 'Skin').pressed, 'true', 'skin equipada do fallback não está selecionada');
  assert.ok(/const efetivo = personagemLivre\(CHARACTERS\.find\(\(c\) => c\.id === currentChar\) \|\| CHARACTERS\[0\], currentTeam\)\?\.id;/.test(roster), 'personagem efetivo não vem do fallback livre');
  assert.ok(/button\.setAttribute\('aria-pressed', String\(!travado && def\.id === efetivo && !equipada\)/.test(roster), 'personagem base aceso com skin equipada ou travado');
  assert.ok(/skinButton\.setAttribute\('aria-pressed', String\(skin\.equipped && def\.id === efetivo\)/.test(roster), 'célula de skin não reflete o equipado');
  const expressao = roster.match(/\$\('hub-roster-selected'\)\.textContent = (frase\('selecionado'[^;]*);/)?.[1];
  assert.ok(expressao, 'a linha Selecionado não usa frase(selecionado, …)');
  const textoSelecionado = (skinAtual) => vm.runInNewContext(expressao, {
    frase, tr, FACTION_NAME: { E: 'TIME E', B: 'TIME B' }, ladoValido: () => 'E', currentTeam: 'E',
    selected: { name: 'Barbudo' }, skinAtual: skinAtual ? { name: 'Barbudo Cyborg' } : null,
  });
  const selecionado = LANG === 'en' ? 'Selected: TEAM E' : 'Selecionado: TIME E';
  assert.equal(textoSelecionado(true), selecionado + ' · Barbudo · Barbudo Cyborg', 'a linha Selecionado não mostra a skin');
  assert.equal(textoSelecionado(false), selecionado + ' · Barbudo', 'personagem base não pode citar skin');
  const selectedLine=roster.split('\n').find(line=>line.includes("$('hub-roster-selected').textContent = frase('selecionado'"));
  assert.ok(selectedLine,'linha de seleção traduzida ausente');
  for(const lang of ['pt','en'])for(const skinAtual of [null,{name:'Skin do servidor'}]){
    const output={textContent:''};
    const ctx=vm.createContext({URLSearchParams,
      $:()=>output,selected:{name:'Personagem'},skinAtual,currentTeam:'E',
      FACTION_NAME:{E:'TIME E'},ladoValido:()=> 'E'});
    vm.runInContext(read('public/js/i18n.js').replace(/^export /gm,''),ctx);
    // a página injeta a plataforma (ADR 0009): a régua monta o idioma como o site-links.js monta
    vm.runInContext(`montarIdioma({ consulta: () => ${JSON.stringify('?lang='+lang)} })`,ctx);
    vm.runInContext(selectedLine,ctx);
    assert.equal(output.textContent,`${lang==='pt'?'Selecionado':'Selected'}: ${lang==='pt'?'TIME E':'TEAM E'} · Personagem${skinAtual?' · Skin do servidor':''}`,'a seleção traduzida não preserva o personagem e a skin equipada');
  }
  assert.ok(/hubRosterRender = render;/.test(roster), 'openHubRoster não publica o render do modal');
  const start=fonteMain.indexOf('function refreshMenuEquipment()');
  const end=fonteMain.indexOf('let hubMapReturnQuick',start);
  assert.ok(start>=0 && end>start,'handler de equipamento ausente');
  const registration=fonteLojaDoSite.split('\n').find(line=>line.trimStart().startsWith("document.addEventListener('cs-treta-inventory-change',"));
  assert.ok(/host\.loja\.iniciar\(\{[\s\S]*?aoMudar: refreshMenuEquipment,\n  \}\);/.test(fonteMain),'a loja não recebe o redesenho do menu');
  assert.ok(registration,'evento de equipamento sem inscrição');
  const modal={hidden:false},events=new EventTarget();let renders=0;
  vm.runInNewContext(fonteMain.slice(start,end)+'\nconst aoMudar=refreshMenuEquipment;\n'+registration,{
    document:events,$:id=>id==='hub-roster-modal'?modal:null,selChar:null,
    syncHomeCharacter:()=>{},hubRosterRender:()=>{renders++;},
  });
  events.dispatchEvent(new Event('cs-treta-inventory-change'));
  assert.equal(renders,1,'o armário que chega depois do boot não redesenha o modal aberto');
  modal.hidden=true;events.dispatchEvent(new Event('cs-treta-inventory-change'));
  assert.equal(renders,1,'modal fechado não deve ser redesenhado');
});

caso('RS6', 'sem conta e sem inventário o armário é vazio: o modal fica igual ao de hoje', () => {
  const catalogo = [servidor('lula-drip'), servidor('bolsonaro-drip')];
  for (const inventario of [null, undefined, []]) {
    assert.deepEqual(aqui(api.skinsDeArmario(inventario, catalogo, MANIFESTO)), [], `inventário ${JSON.stringify(inventario)}`);
  }
  assert.deepEqual(aqui(api.skinsDeArmario([posse('lula-drip')], null, MANIFESTO)), []);
  assert.deepEqual(aqui(api.tretaSkinsDoArmario()), [], 'acessor sem estado carregado');
});

if (!MUT) {
  const falhasEsperadas = {
    'base-com-skin': 'fallback com skin precisa de um card selecionado',
    'base-travada': 'personagem base aceso com skin equipada ou travado',
    'base-invertida': 'card base livre não está selecionado',
    'fallback-travado': 'fallback sem skin precisa de um card selecionado',
    'skin-sem-fallback': 'fallback com skin precisa de um card selecionado',
    'fallback-sem-skin': 'fallback sem skin precisa de um card selecionado',
  };
  for (const [nome, mensagem] of Object.entries(falhasEsperadas)) {
    const resultado = spawnSync(process.execPath, [fileURLToPath(import.meta.url), `--mutante=${nome}`], { encoding: 'utf8' });
    const falhaCausal = resultado.stdout.split('\n').some((linha) => linha.startsWith('RED  RS5 ') && linha.endsWith(`: ${mensagem}`));
    if (resultado.status !== 1 || !falhaCausal) {
      falhas++;
      console.log(`RED  mutante ${nome} não reprovou RS5`);
    } else console.log(`MORDE ${nome}: RS5 reprovou`);
  }
}

console.log(falhas ? `\n${falhas} RED${MUT ? ` [mutante ${MUT}]` : ''}` : `\nroster-skins: tudo verde${MUT ? ` [mutante ${MUT} NÃO pegou]` : ''}`);
process.exit(falhas ? 1 : 0);
