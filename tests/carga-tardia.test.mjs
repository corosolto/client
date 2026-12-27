import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../tools/eval/three-node.mjs';

const arquivo = new URL('../public/js/carga-tardia.js', import.meta.url);
const main = fs.readFileSync(new URL('../public/js/main.js', import.meta.url), 'utf8');
const original = fs.readFileSync(arquivo, 'utf8');
const { filaDeArmas, malhasDaContagem, carregarMalhas, carregarArmasDepois, ABERTOS } = await import(arquivo.href);

const jogo = ({ loja = null, permitida = () => true, ...extra } = {}) => ({
  player: { pos: { x: 0, z: 0 }, weapon: 'pistol', primary: null, secondary: 'pistol' },
  world: { pickups: [{ weapon: 'awp', x: 30, z: 0 }, { weapon: 'mp5', x: 2, z: 0 }] },
  drops: [{ weapon: 'g3', x: 10, z: 0 }],
  bots: [{ weapon: 'ak', pos: { x: 5, z: 0 } }],
  _compra: loja, _pickupAllowed: permitida, ...extra,
});

const importaMutante = (url, fonte, de, para) => {
  assert.equal(fonte.split(de).length - 1, 1, `a mutação não achou o trecho: ${de}`);
  const corpo = fonte.replace(de, para).replace(/(from\s*['"]|import\s*\(\s*['"])(\.[^'"]+)(['"])/g, (_, a, caminho, z) => a + new URL(caminho, url).href + z);
  return import(`data:text/javascript;base64,${Buffer.from(corpo).toString('base64')}`);
};
const mutante = (de, para) => importaMutante(arquivo, original, de, para);

const ordemCerta = (fila) => assert.deepEqual(fila(jogo()).slice(0, 5), ['pistol', 'mp5', 'g3', 'awp', 'ak']);

test('o que o jogador carrega vem primeiro, depois o chão pela distância e os bots', async () => {
  ordemCerta(filaDeArmas);
  const invertida = await mutante('a[0] - b[0]', 'b[0] - a[0]');
  assert.throws(() => ordemCerta(invertida.filaDeArmas));
});

test('com loja, o que o saldo paga passa na frente do chão e a vitrine inteira entra', () => {
  const fila = filaDeArmas(jogo({ loja: { carteira: { saldo: 700 } } }));
  assert.ok(fila.indexOf('deagle') < fila.indexOf('mp5'));
  assert.ok(fila.indexOf('lmg') > fila.indexOf('ak'));
  assert.equal(new Set(fila).size, fila.length);
});

test('arma proibida no modo e faca ficam fora', () => {
  assert.deepEqual(filaDeArmas(jogo({ permitida: (id) => id === 'awp' })), ['awp']);
  assert.ok(!filaDeArmas(jogo({ bots: [{ weapon: 'knife', pos: { x: 1, z: 1 } }] })).includes('knife'));
});

async function rodada({ carregarArmasDepois: carrega }, game, ganchos = {}) {
  let agora = 0; let pico = 0;
  const abertas = []; const guardadas = [];
  const lento = (lista) => async (id) => {
    agora += 1; pico = Math.max(pico, agora); lista.push(id);
    await new Promise((segue) => setTimeout(segue, 1));
    agora -= 1; if (lista === guardadas) ganchos.chegou?.(id);
  };
  const vistas = await carrega(game, { vale: () => true, espera: async () => {}, abrir: lento(abertas), guardar: lento(guardadas), ...ganchos });
  return { pico, abertas, guardadas, vistas };
}
const contida = async (modulo) => {
  const r = await rodada(modulo, jogo({ loja: { carteira: { saldo: 16000 } } }));
  assert.equal(r.pico, 1);
  assert.equal(r.abertas.length, ABERTOS);
  assert.ok(r.guardadas.length > ABERTOS);
  assert.equal(new Set(r.vistas).size, r.vistas.length);
};

test('uma por vez, sem abrir pacote além do limite de memória; no toque nenhum abre', async () => {
  await contida({ carregarArmasDepois });
  await assert.rejects(contida(await mutante('await abrir(id)', 'void abrir(id)')));
  await assert.rejects(contida(await mutante('abertas < abertos', 'abertas < 99')));
  assert.equal((await rodada({ carregarArmasDepois }, jogo(), { abertos: 0 })).abertas.length, 0);
});

const comMao = () => { const game = jogo(); game.prontas = new Set(['pistol']); game.vm = { authored: { active: (id) => game.prontas.has(id) } }; return game; };
const cedeARede = async ({ carregarArmasDepois: carrega }) => {
  const game = comMao(); const pedidas = [];
  const fila = rodada({ carregarArmasDepois: carrega }, game, {
    chegou: (id) => { pedidas.push(id); if (id === 'mp5') game.player.weapon = 'awp'; },
  });
  await new Promise((segue) => setTimeout(segue, 180));
  assert.deepEqual(pedidas, ['pistol', 'mp5'], 'a fila parou enquanto a arma da mão não chega');
  game.prontas.add('awp');
  await fila;
  assert.ok(pedidas.includes('g3'));
};
test('a arma que foi à mão e não chegou fica com a rede só para ela', async () => {
  await cedeARede({ carregarArmasDepois });
  await assert.rejects(cedeARede(await mutante('    await maoLivre(game, vale, paciencia);', '')));
  const game = comMao(); game.player.weapon = 'awp';
  const r = await rodada({ carregarArmasDepois }, game, { paciencia: 100 });
  assert.ok(r.vistas.includes('g3'), 'pacote que nunca chega não prende a fila');
});

const largaNoMeio = async ({ carregarArmasDepois: carrega }) => {
  const game = comMao(); const pedidos = []; const cortados = []; const antes = globalThis.fetch;
  globalThis.fetch = (url, { signal }) => {
    const id = /([a-z0-9]+)-(?:fabrica|hires)\.glb/.exec(url)?.[1] || url; pedidos.push(id);
    if (id !== 'mp5' || cortados.length) return Promise.resolve({ arrayBuffer: async () => new ArrayBuffer(0) });
    game.player.weapon = 'awp';
    return new Promise((ok, erro) => {
      signal.addEventListener('abort', () => { cortados.push(id); game.prontas.add('awp'); erro(new Error('cortado')); });
      setTimeout(() => ok({ arrayBuffer: async () => new ArrayBuffer(0) }), 400);
    });
  };
  try { await carrega(game, { vale: () => true, espera: async () => {}, abrir: async () => {}, paciencia: 100 }); } finally { globalThis.fetch = antes; }
  assert.deepEqual(cortados, ['mp5']);
  assert.equal(pedidos.filter((id) => id === 'mp5').length, 2, 'o cortado volta para a fila');
};
test('troca no meio do download larga a rede e o pacote cortado volta à fila', async () => {
  await largaNoMeio({ carregarArmasDepois });
  await assert.rejects(largaNoMeio(await mutante('(!jaEsperava && outraEspera())', 'false')));
  await assert.rejects(largaNoMeio(await mutante('vistas.delete(id);', '{ /* perdeu */ }')));
});

test('a arma que cai ao lado do jogador fura a fila', async () => {
  const game = jogo();
  let caiu = false;
  const r = await rodada({ carregarArmasDepois }, game, {
    chegou: () => { if (!caiu) { caiu = true; game.drops.push({ weapon: 'p90', x: 0.5, z: 0 }); } },
  });
  assert.ok(r.vistas.indexOf('p90') < r.vistas.indexOf('awp'));
});

const contagem = ({ malhasDaContagem: malhas }) => {
  assert.deepEqual(malhas(jogo({ loja: { carteira: { saldo: 800 } } })).sort(), ['deagle', 'revolver38'], 'com loja: o que o saldo já paga');
  assert.deepEqual(malhas(jogo()), filaDeArmas(jogo()), 'sem loja: tudo o que está no chão');
};
test('na contagem desce a malha do que dá para empunhar no primeiro segundo', async () => {
  contagem({ malhasDaContagem });
  assert.throws(() => contagem({ malhasDaContagem: () => [] }));
  await assert.rejects(async () => contagem(await mutante('item.preco <= saldo)', 'item.preco <= 0)')));
});

const umaPorVez = async ({ carregarMalhas: carrega }) => {
  let agora = 0; let pico = 0; const pedidas = [];
  await carrega(jogo(), { vale: () => true, malha: async (id) => { agora += 1; pico = Math.max(pico, agora); pedidas.push(id); await new Promise((segue) => setTimeout(segue, 1)); agora -= 1; } });
  assert.equal(pico, 1);
  assert.deepEqual(pedidas.slice(0, 5), filaDeArmas(jogo()));
  assert.equal(new Set(pedidas).size, pedidas.length);
};
test('as malhas do chão descem uma por vez, sem dividir a rede com a arma da mão', async () => {
  await umaPorVez({ carregarMalhas });
  await assert.rejects(umaPorVez(await mutante('    await malha(id);', '    void malha(id);')));
});

test('partida trocada para a fila; erro de rede não para', async () => {
  let vale = true;
  const parada = await rodada({ carregarArmasDepois }, jogo(), { vale: () => vale, chegou: () => { vale = false; } });
  assert.equal(parada.vistas.length, 1);
  const vistas = await carregarArmasDepois(jogo(), { vale: () => true, espera: async () => {}, guardar: async () => { throw new Error('rede'); } });
  assert.deepEqual(vistas, filaDeArmas(jogo()));
});

test('a abertura espera só a mão e o coldre, e a fila só parte depois do live', () => {
  const contrato = (fonte) => {
    assert.match(fonte, /const _vmBootWeapons = \[\.\.\.new Set\(\[_vmStartWeapon, economia \? null : 'pistol'\]\)\]/);
    assert.match(fonte, /authoredBootFamilies\(_vmBootWeapons, playerWeaponSkins\)\.filter\(\(chave\) => chave !== 'grenade'\)/);
    const espera = fonte.indexOf("if (meuJogo.state !== 'live' && ++tentativas <= 240) return;");
    assert.ok(espera > 0 && espera < fonte.indexOf('primeUtility()') && espera < fonte.indexOf('m.carregarArmasDepois(meuJogo'));
    assert.ok(fonte.indexOf('m.malhasDaContagem(meuJogo)') < espera);
  };
  contrato(main);
  assert.throws(() => contrato(main.replace("[_vmStartWeapon, economia ? null : 'pistol']", '_armasDaPartida')));
});

test('AUD1J: a carga tardia pede o mesmo pacote que o jogo desenha, com e sem pintura', async () => {
  const vmFonte = fs.readFileSync(new URL('../public/js/authoredvm.js', import.meta.url), 'utf8');
  const { WEAPON_IDS } = await import('../public/js/weapons.js');
  const confere = async (fonte, vm) => {
    assert.match(fonte, /_keyFor\(id\) \{ return skinnedEntryKey\(id, this\.profile\.weaponSkins\); \}/);
    let pintadas = 0;
    for (const id of WEAPON_IDS.filter((arma) => arma !== 'knife')) for (const skins of [null, { [id]: 'qualquer' }]) {
      const [chave] = vm.authoredBootFamilies([id], skins).filter((k) => k !== 'grenade');
      const alvo = vm.vmFonteDe(id, skins);
      assert.equal(alvo.chave, chave, id);
      assert.ok(alvo.url, `${id} sem endereço`);
      if (skins && chave !== vm.vmFonteDe(id).chave) pintadas += 1;
    }
    assert.ok(pintadas > 0, 'nenhuma arma pintada troca de pacote: a conferência não mede nada');
  };
  await confere(vmFonte, await import('../public/js/authoredvm.js'));
  const trocado = await importaMutante(new URL('../public/js/authoredvm.js', import.meta.url), vmFonte,
    'const chave = skinnedEntryKey(weapon, weaponSkins);', 'const chave = entryKeyFor(weapon);');
  await assert.rejects(confere(vmFonte, trocado));
});
