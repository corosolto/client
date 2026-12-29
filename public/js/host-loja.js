/* LOJA E PASSE DO SITE: o que o jogador tem equipado e quais personagens o passe já destravou. */
import {
  initTretaStore, equippedTretaSkin, equippedTretaEyewear, equippedTretaGlove, equippedTretaWeaponSkin, equippedTretaPack,
  tretaSkinPresentation, tretaWeaponPresentation, tretaVitrine, tretaSkinsDoArmario, equiparTretaSkin, desequiparTretaSkin, tretaEquipmentReady,
} from './treta-store.js';
import { carregarPasse, trocarContaPasse, acompanharPartidaPasse, personagemTravado, nivelDoPersonagem, PASSE_EVENTO } from './passe.js';
import { passeDebugAtivo } from './passe-debug.js';

/* QA local (passe-debug.js): só loopback + ?debug=1&passeDev=1 joga com o elenco do passe sem resgate. */
const passeDev = passeDebugAtivo();

/* A vitrine SKINS NOVAS só baixa quando a loja responde com skin à venda. */
function abrirVitrine() {
  if (!tretaVitrine()?.length) return;
  document.removeEventListener('cs-treta-state', abrirVitrine);
  void import('./treta-vitrine.js').then((m) => m.iniciarVitrine()).catch(() => {});
}

export const loja = {
  iniciar({ semConvite, aoEquipar, aoMudar }) {
    const pronta = Promise.resolve(initTretaStore({ skipPrompt: semConvite, onEquipped: aoEquipar }));
    document.addEventListener('cs-treta-inventory-change', aoMudar);
    document.addEventListener('cs-treta-state', abrirVitrine);
    return pronta;
  },
  pronta: tretaEquipmentReady,
  skin: equippedTretaSkin,
  pintura: equippedTretaWeaponSkin,
  luva: equippedTretaGlove,
  oculos: equippedTretaEyewear,
  pacote: equippedTretaPack,
  apresentaSkin: tretaSkinPresentation,
  apresentaPintura: tretaWeaponPresentation,
  armario: tretaSkinsDoArmario,
  equipar: equiparTretaSkin,
  desequipar: desequiparTretaSkin,
};

export const passe = {
  /* O GET com conta também registra o login do dia. Conta trocada esquece o status anterior; fim de partida
     liquida de novo depois que o resultado foi enviado. */
  iniciar({ semConsulta, aoMudar }) {
    if (!semConsulta) {
      void carregarPasse();
      document.addEventListener('cs-account-change', (e) => { void trocarContaPasse(e.detail?.authenticated ? e.detail.profile?.id : null); });
      document.addEventListener('cs-match-end', () => { acompanharPartidaPasse(); });
    }
    document.addEventListener(PASSE_EVENTO, aoMudar);
  },
  travado: (personagem) => !passeDev && personagemTravado(personagem),
  nivel: nivelDoPersonagem,
};
