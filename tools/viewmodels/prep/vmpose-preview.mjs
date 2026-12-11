#!/usr/bin/env node
// Prévia offline: node tools/viewmodels/prep/vmpose-preview.mjs --arma=m92 --glb=<arquivo> --clipe=idle --t=0 --out=x.png
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { carregar, desenhar, THREE } from './vmpose.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const opt = (n, d = '') => { const h = process.argv.find((v) => v.startsWith(`--${n}=`)); return h ? h.slice(n.length + 3) : d; };

// Chave K do pacote assado, como entryKeyFor de authoredvm.js.
export const chaveK = (arma, w) => (w.baked ? `${w.family}#${arma}` : w.family);

// Mesma câmera que o jogo adota (authoredvm.js:373-376): a 1ª PerspectiveCamera na travessia da cena
// padrão; sem ela o jogo recusa o pacote, e a régua também.
export function cameraDoPacote(pose, rotulo = 'pacote') {
  const busca = (no) => {
    const cam = no.getCamera();
    if (cam?.getType() === 'perspective') return cam;
    for (const filho of no.listChildren()) { const c = busca(filho); if (c) return c; }
    return null;
  };
  const cena = pose.root.getDefaultScene() || pose.root.listScenes()[0];
  for (const no of cena?.listChildren() || []) { const cam = busca(no); if (cam) return { fov: (cam.getYFov() * 180) / Math.PI }; }
  throw new Error(`${rotulo}: embedded VIEWMODEL camera is missing`);
}

// Chave e URL que o jogo serve para a arma na rota K (?vmgolden=0&vmfabrica=0, authoredvm.js:305-346);
// instância própria do módulo porque ele lê a query na importação.
let rotaK;
export async function fonteK(arma) {
  rotaK ||= (async () => {
    const antes = globalThis.window;
    globalThis.window = { location: { search: '?vmgolden=0&vmfabrica=0' } };
    try { return await import(`${pathToFileURL(path.join(ROOT, 'public/js/authoredvm.js')).href}?rota=k`); }
    finally { if (antes === undefined) delete globalThis.window; else globalThis.window = antes; }
  })();
  return (await rotaK).vmFonteDe(arma);
}

// `arquivo` dado: a chave do frame tem de ser a que o jogo usa para servir exatamente esse pacote.
async function conferirChave(arma, k, arquivo) {
  const { chave, url } = await fonteK(arma);
  const servido = new URL(url, 'http://x').pathname.replace(/^\/private-assets\/viewmodels\//, '').replace(/^\//, '');
  const medido = path.resolve(arquivo).split(path.sep).join('/');
  if (k !== chave || !medido.endsWith(`/${servido}`)) {
    throw new Error(`${arma}: chave do frame ${k} não é a do pacote medido (o jogo serve ${servido} pela chave ${chave || 'nenhuma'})`);
  }
}

export async function frameDa(arma, { pose, chave, arquivo } = {}) {
  const { authoredFrameFor, VM_WEAPON } = await import(pathToFileURL(path.join(ROOT, 'public/js/data/vmconfig.js')).href);
  const w = VM_WEAPON[arma];
  if (!w) throw new Error(`frameDa: arma desconhecida ${arma}`);
  if (!pose) throw new Error(`frameDa: ${arma} sem pacote medido`);
  const { fov } = cameraDoPacote(pose, arma);
  const k = chave || chaveK(arma, w);
  if (arquivo) await conferirChave(arma, k, arquivo);
  return authoredFrameFor(k.split('#')[1] || '', w.family, k, fov);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arma = opt('arma');
  const pose = await carregar(opt('glb'));
  const frame = { ...(await frameDa(arma, { pose, chave: opt('chave') })), ...JSON.parse(opt('frame', '{}')) };
  const clipes = opt('clipe', 'idle').split(',');
  const ts = opt('t', '0').split(',').map(Number);
  for (const clipe of clipes) for (const t of ts) {
    const world = pose.mundo(pose.local(clipe, t * pose.duracao(clipe)));
    const out = opt('out').replace('%', `${clipe}-${Math.round(t * 100)}`);
    let view = pose.camera(world, frame);
    let fov = pose.fovTela(frame.fov, (+opt('w', 720)) / (+opt('h', 480)));
    // --foco=<nó>: gira a câmera para o nó e fecha o fov (lupa sobre a pegada).
    if (opt('foco')) {
      const p = new THREE.Vector3().setFromMatrixPosition(world[pose.byName.get(opt('foco'))]).applyMatrix4(view);
      const look = new THREE.Matrix4().lookAt(new THREE.Vector3(), p, new THREE.Vector3(0, 1, 0)).invert();
      view = look.multiply(view);
      fov = +opt('fovfoco', '22');
    }
    const cob = await desenhar(pose.triangulos(world), view, { fov, arquivo: out, w: +opt('w', 720), h: +opt('h', 480) });
    console.log(out, `cobertura arma ${(cob.arma * 100).toFixed(1)}% braço ${(cob.braco * 100).toFixed(1)}%`);
  }
}
