/* PAPÉIS DE PAREDE do menu e da espera: um por tela, sem repetir, e a rotação anda a cada visita.
   As listas são o primeiro quadro; a fonte é public/img/walls.json (`npm run media`), que chega depois. */
import { wallpaperJavaporcos } from './javaporcos_apresentacao.js';

const $ = (id) => document.getElementById(id);
const WALLS = ['/img/wall-10.webp', '/img/wall-11.webp', '/img/wall-12.webp', '/img/wall-13.webp',
  '/img/wall-14.webp', '/img/wall-15.webp', '/img/wall-16.webp', '/img/wall-17.webp',
  '/img/wall-18.webp', '/img/wall-19.webp', '/img/wall-20.webp', '/img/wall-21.webp',
  '/img/wall-22.webp', '/img/wall-23.webp', '/img/wall-24.webp', '/img/wall-25.webp',
  '/img/wall-26.webp', '/img/wall-28.webp', '/img/wall-29.webp', '/img/wall-30.webp',
  '/img/wall-31.webp', '/img/wall-32.webp', '/img/wall-33.webp', '/img/wall-34.webp',
  '/img/wall-35.webp', '/img/wall-36.webp', '/img/wall-37.webp', '/img/wall-38.webp',
  '/img/wall-39.webp', '/img/wall-40.webp', '/img/wall-41.webp', '/img/wall-42.webp',
  '/img/wall-43.webp', '/img/wall-44.webp', '/img/wall-45.webp', '/img/wall-46.webp',
  '/img/wall-47.webp'];
let _wallVisit = 0;
try {
  _wallVisit = parseInt(localStorage.getItem('cs_wallK') || '-1', 10) + 1;
  if (!Number.isFinite(_wallVisit)) _wallVisit = 0;
  localStorage.setItem('cs_wallK', String(_wallVisit));
} catch {}
let _wallK = _wallVisit % WALLS.length;
const wallPath = (i) => WALLS[(_wallK + i) % WALLS.length];
const wallUrl = (i) => `url('${wallPath(i)}')`;
const wall3x2Url = (i) => `url('${wallPath(i).replace('/img/', '/img/walls-3x2/')}')`;
export let HOME_WALL = wallUrl(0), HOME_WALL_3X2 = wall3x2Url(0);
let SETUP_WALL = wallUrl(1), SETUP_WALL_3X2 = wall3x2Url(1), TEAM_WALL = wallUrl(2), CHAR_WALL = wallUrl(3);
// No hub o #menu-setup fica .open na home; o slot aplicado é quem diz qual arte está na tela.
let _menuWallSlot = 0;
// Splash e espera do mapa compartilham o lote loading-* do manifesto.
const LOADING_WALLS = ['/img/loading-20.webp', '/img/loading-21.webp', '/img/loading-22.webp',
  '/img/loading-23.webp', '/img/loading-24.webp', '/img/loading-25.webp', '/img/loading-26.webp',
  '/img/loading-27.webp', '/img/loading-28.webp', '/img/loading-29.webp', '/img/loading-30.webp',
  '/img/loading-31.webp', '/img/loading-32.webp', '/img/loading-33.webp', '/img/loading-34.webp',
  '/img/loading-35.webp', '/img/loading-36.webp', '/img/loading-37.webp', '/img/loading-38.webp'];
let _loadWallI = 4, _loadWallFixa = '', _loadWallModoI = 0;
const loadingWallUrl = (i) => `url('${LOADING_WALLS[i % LOADING_WALLS.length]}')`;
/* A espera mostra QUEM você vai jogar: sem isto a rotação sorteava outro personagem.
   Só os Míticos têm arte no lote; os demais seguem na rotação. */
const LOADING_WALL_BY_CHAR = Object.freeze({
  lobisomem: 20, mariabonita: 21, lampiao: 22, bandeirante: 23, boto: 24,
  zumbi: 25, saci: 26, curupira: 27, caipora: 28,
});
const loadingWallDoPersonagem = (charId) => LOADING_WALL_BY_CHAR[charId] ? `/img/loading-${LOADING_WALL_BY_CHAR[charId]}.webp` : '';
function applySplashWallpaper() {
  const splash = $('boot-splash');
  if (splash) splash.style.setProperty('--loading-wall', loadingWallUrl(_wallK));
}
function refreshWallpapers() {
  HOME_WALL = wallUrl(0); SETUP_WALL = wallUrl(1); TEAM_WALL = wallUrl(2); CHAR_WALL = wallUrl(3);
  HOME_WALL_3X2 = wall3x2Url(0); SETUP_WALL_3X2 = wall3x2Url(1);
  if (_menuWallSlot) applySetupWall(); else applyHomeWall();
  $('team-select')?.style.setProperty('--wall', TEAM_WALL);
  $('char-select')?.style.setProperty('--wall', CHAR_WALL);
}
export function applyHomeWall() {
  _menuWallSlot = 0;
  const w = document.querySelector('#main-menu .cs-wallpaper');
  if (w) { w.style.setProperty('--menu-wall', HOME_WALL); w.style.setProperty('--menu-wall-3x2', HOME_WALL_3X2); }
}
export function applySetupWall() {
  _menuWallSlot = 1;
  const w = document.querySelector('#main-menu .cs-wallpaper');
  if (w) { w.style.setProperty('--menu-wall', SETUP_WALL); w.style.setProperty('--menu-wall-3x2', SETUP_WALL_3X2); }
}
/* Arte da espera: a do mapa, depois a do personagem; sem as duas, a rotação anda um passo. */
export function vesteEspera(caixa, paredeDoMapa, personagem) {
  _loadWallModoI = 0;
  _loadWallFixa = paredeDoMapa || loadingWallDoPersonagem(personagem) || '';
  try { caixa.style.setProperty('--loading-wall', _loadWallFixa ? `url('${_loadWallFixa}')` : loadingWallUrl(_loadWallI++)); } catch {}
}
export function ligaPapeisDeParede(pagina) {
  const { VERSION, MOBILE_AUTO, pronta, startVisibleRotation } = pagina;
  const sorteados = pronta.then(() => {
    applySplashWallpaper();
    return fetch(`/img/walls.json?v=${VERSION}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((manifest) => {
        if (!manifest) return;
        if (Array.isArray(manifest.walls) && manifest.walls.length) WALLS.splice(0, WALLS.length, ...manifest.walls);
        if (Array.isArray(manifest.loading) && manifest.loading.length) LOADING_WALLS.splice(0, LOADING_WALLS.length, ...manifest.loading);
        _wallK = _wallVisit % WALLS.length;
        refreshWallpapers();
        applySplashWallpaper();
      });
  }).catch(() => {});
  void pronta.then(() => {
    applyHomeWall();
    const team = $('team-select'); if (team) team.style.setProperty('--wall', TEAM_WALL);
    const character = $('char-select'); if (character) character.style.setProperty('--wall', CHAR_WALL);
  });
  void pronta.then(() => {
    startVisibleRotation(async () => {
      const next = (_wallK + 1) % WALLS.length;
      const offset = !$('char-select').classList.contains('hidden') ? 3
        : !$('team-select').classList.contains('hidden') ? 2
        : _menuWallSlot;
      const preload = new Image();
      const selected = WALLS[(next + offset) % WALLS.length];
      preload.src = offset < 2 && matchMedia('(min-aspect-ratio:37/25) and (max-aspect-ratio:38/25)').matches
        ? selected.replace('/img/', '/img/walls-3x2/') : selected;
      await preload.decode();
      _wallK = next;
      try { localStorage.setItem('cs_wallK', String(_wallK)); } catch {}
      refreshWallpapers();
    /* Rotação de wallpaper fora do char-select (dono, 31/10): fundo girando sob o preview lê como flicker. */
    }, () => !MOBILE_AUTO && ['main-menu', 'team-select'].some(id => !$(id)?.classList.contains('hidden')));
    startVisibleRotation(async () => {
      const next = (_loadWallI + 1) % LOADING_WALLS.length;
      const preload = new Image();
      const horde = $('load-overlay')?.dataset.mode === 'horde';
      preload.src = horde ? wallpaperJavaporcos(_loadWallModoI + 1) : LOADING_WALLS[next];
      await preload.decode();
      _loadWallI = next;
      $('boot-splash')?.style.setProperty('--loading-wall', loadingWallUrl(_loadWallI));
      if (horde) {
        _loadWallFixa = wallpaperJavaporcos(++_loadWallModoI);
        $('load-overlay')?.style.setProperty('--loading-wall', `url('${_loadWallFixa}')`);
      } else if (!_loadWallFixa) $('load-overlay')?.style.setProperty('--loading-wall', loadingWallUrl(_loadWallI));
    }, () => !MOBILE_AUTO && ['boot-splash', 'load-overlay'].some(id => {
      const element = $(id);
      return element && !element.classList.contains('gone') && !element.classList.contains('hidden');
    }));
  });
  return sorteados;   // a lista chegou, ou não vem: quem espera segue
}
