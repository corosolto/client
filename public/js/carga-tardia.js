import { CATALOGO_COMPRA } from './compra-catalogo.js';
import { authoredBootFamilies, preloadAuthoredFamilies, vmFonteDe } from './authoredvm.js';
import { preloadWeapons, WEAPON_IDS } from './weapons.js';

/* Depois do `live`: baixa a primeira pessoa das armas que o jogador ainda pode empunhar, sem segurar a
   abertura. Contrato: tests/carga-tardia.test.mjs. */
// Pacotes abertos na memória; os demais ficam só no cache do navegador e abrem quando vão à mão.
export const ABERTOS = 8;

export function filaDeArmas(game) {
  const { player: p, _compra: loja } = game;
  const porDistancia = (lista) => lista
    .map(({ weapon, x, z }) => [(x - p.pos.x) ** 2 + (z - p.pos.z) ** 2, weapon])
    .sort((a, b) => a[0] - b[0]).map(([, weapon]) => weapon);
  const chao = porDistancia([...(game.world?.pickups || []), ...(game.drops || [])]);
  const bots = porDistancia((game.bots || []).map((b) => ({ weapon: b.weapon, x: b.pos.x, z: b.pos.z })));
  const vitrine = loja ? CATALOGO_COMPRA : [];
  const cabeNoBolso = vitrine.filter((item) => item.preco <= (loja?.carteira?.saldo || 0));
  return [...new Set([p.weapon, p.primary, p.secondary, ...cabeNoBolso.map((i) => i.id), ...chao, ...bots, ...vitrine.map((i) => i.id)])]
    .filter((id) => id && id !== 'knife' && game._pickupAllowed(id));
}

/* Durante a contagem: a malha de mundo do que dá para empunhar no primeiro segundo. Sem ela a troca
   mostra a caixa preta enquanto o pacote com mãos não chega. Com loja, só o que o saldo já paga. */
export function malhasDaContagem(game) {
  const saldo = game._compra?.carteira?.saldo;
  return saldo === undefined ? filaDeArmas(game) : CATALOGO_COMPRA.filter((item) => item.preco <= saldo).map((item) => item.id);
}

// Uma por vez: as 27 juntas dividiam a rede com a arma que o jogador acabou de pegar.
export async function carregarMalhas(game, { ids = [...filaDeArmas(game), ...WEAPON_IDS], vale = () => !game._disposed, malha = (id) => preloadWeapons([id]) } = {}) {
  for (const id of new Set(ids)) {
    await maoLivre(game, vale);
    if (!vale()) return;
    await malha(id);
  }
}

// Teto: pacote que falhou não pode prender a fila até o fim da partida.
export const PACIENCIA_MS = 8000;
const maoEspera = (game) => {
  const id = game.player.weapon;
  return Boolean(id && id !== 'knife' && game.vm?.authored && !game.vm.authored.active(id));
};
const pausa = (ms) => new Promise((segue) => setTimeout(segue, ms));
async function maoLivre(game, vale, paciencia = PACIENCIA_MS) {
  for (let ms = 0; ms < paciencia && vale() && maoEspera(game); ms += 50) await pausa(50);
}

/* Traz o pacote para o cache do navegador; larga a rede no meio quando o jogador troca para uma arma
   que ainda não chegou. Devolve false se foi interrompida. */
async function guardarPacote(game, id, vale) {
  const corte = new AbortController();
  const outraEspera = () => maoEspera(game) && game.player.weapon !== id;
  const jaEsperava = outraEspera();
  const vigia = setInterval(() => { if (!vale() || (!jaEsperava && outraEspera())) corte.abort(); }, 50);
  try {
    const resposta = await fetch(vmFonteDe(id, game.playerWeaponSkins).url, { priority: 'low', signal: corte.signal });
    await resposta.arrayBuffer();
    return true;
  } catch (erro) {
    if (corte.signal.aborted) return false;
    throw erro;
  } finally { clearInterval(vigia); }
}

const folga = () => new Promise((segue) => (typeof requestIdleCallback === 'function'
  ? requestIdleCallback(() => segue(), { timeout: 1000 }) : setTimeout(segue, 60)));

/* A fila é refeita a cada arma: quem andou, comprou ou viu um bot cair muda o que vem primeiro. */
export async function carregarArmasDepois(game, {
  vale = () => !game._disposed,
  abrir = (id) => preloadAuthoredFamilies(authoredBootFamilies([id], game.playerWeaponSkins).filter((k) => k !== 'grenade')),
  guardar = (id) => guardarPacote(game, id, vale),
  espera = folga,
  abertos = ABERTOS,
  paciencia = PACIENCIA_MS,
} = {}) {
  const vistas = new Set();
  let abertas = 0;
  for (;;) {
    await maoLivre(game, vale, paciencia);
    if (!vale()) break;
    const id = filaDeArmas(game).find((arma) => !vistas.has(arma));
    if (!id) break;
    vistas.add(id);
    try {
      if (await guardar(id) === false) vistas.delete(id);
      else if (vale() && abertas < abertos) { abertas += 1; await espera(); await abrir(id); }
    } catch (erro) { console.warn('[carga-tardia]', id, erro?.message || erro); }
  }
  return [...vistas];
}
