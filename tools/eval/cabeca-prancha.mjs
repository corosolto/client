/* cabeca-prancha.mjs — a hitbox de cabeça desenhada sobre o corpo, no navegador, para olhar.
   Corpo na pose da medida (AK na mão, mirando, parado), de frente e de perfil, com o elipsoide de
   public/js/data/cabecas-hitbox.js em verde. `--antiga=<arquivo>` põe por cima, em vermelho, outra
   versão da tabela (ex.: git show HEAD~1:public/js/data/cabecas-hitbox.js > /tmp/antes.mjs).
   Quem mede e julga é headshot-hitbox-check.mjs; aqui é só a figura.

   USO
     node tools/eval/serve.mjs <PORTA> &
     BASE=http://localhost:<PORTA> node tools/eval/cabeca-prancha.mjs sertanejo,mst --dir=evidence/x [--antiga=/tmp/antes.mjs] */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const BASE = process.env.BASE;
if (!BASE) { console.error('defina BASE=http://localhost:<porta> (nunca a 8123 de outra sessão)'); process.exit(2); }
const args = process.argv.slice(2);
const opcao = (nome) => (args.find((a) => a.startsWith(`--${nome}=`)) || '').slice(nome.length + 3);
const DIR = opcao('dir') || 'evidence/headshot-hitbox';
const IDS = (args.find((a) => !a.startsWith('-')) || '').split(',').filter(Boolean);
if (!IDS.length) { console.error('diga os personagens: sertanejo,mst'); process.exit(2); }
const antiga = opcao('antiga') ? await import(pathToFileURL(path.resolve(opcao('antiga')))) : null;

const { chromium } = await import('playwright');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
await page.goto(`${BASE}/eval-character.html?debug=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
fs.mkdirSync(DIR, { recursive: true });
for (const cid of IDS) {
  const b64 = await page.evaluate(async ({ cid, velho }) => {
    const THREE = await import('three');
    const G = await import('./js/glbchars.js');
    const C = await import('./js/characters.js');
    const A = await import('./js/weapons.js');
    const H = await import('./js/data/cabecas-hitbox.js');
    const def = C.CHARACTERS.find((c) => c.id === cid);
    await G.preloadCharacterAssets([cid]);
    await A.preloadWeapons(['ak']);
    const W = 1200, Hh = 800, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    r.setSize(W, Hh, false); r.setClearColor(0x2b2f36);
    const cena = new THREE.Scene();
    cena.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2));
    const sol = new THREE.DirectionalLight(0xffffff, 1.6); sol.position.set(2, 4, 3); cena.add(sol);
    for (const [x, yaw] of [[-0.42, 0], [0.3, Math.PI / 2]]) {   // frente, perfil
      const m = G.buildCharacterModel(def, { weaponId: 'ak' });
      for (let i = 0; i < 300 && m.ctrl.porte && !m.ctrl.porte.pronto; i++) await new Promise((ok) => setTimeout(ok, 20));
      m.ctrl.aimPitch = 0; for (let i = 0; i < 40; i++) m.ctrl.update(1 / 30, 0, true, 0);
      m.group.position.x = x; m.group.rotation.y = yaw; cena.add(m.group);
      const s = Math.sin(yaw), c = Math.cos(yaw);
      for (const [p, cor] of [[velho, 0xff3344], [H.CABECAS_HITBOX[cid] || H.CABECA_PADRAO, 0x33ff77]]) {
        if (!p) continue;
        const e = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshBasicMaterial({ color: cor, wireframe: true, transparent: true, opacity: 0.6, depthTest: false }));
        e.scale.set(p.rx, p.ry, p.rz); e.rotation.y = yaw;
        e.position.set(x + c * p.l + s * p.f, p.y, -s * p.l + c * p.f); cena.add(e);
      }
    }
    const cam = new THREE.OrthographicCamera(-0.9, 0.9, 0.6, -0.6, 0.1, 50);
    cam.position.set(0, 1.45, 10); cam.lookAt(0, 1.45, 0);
    r.render(cena, cam);
    const png = cv.toDataURL('image/png').split(',')[1];
    r.dispose(); r.forceContextLoss();
    return png;
  }, { cid, velho: antiga ? antiga.CABECAS_HITBOX[cid] || antiga.CABECA_PADRAO : null });
  const f = path.join(DIR, `cabeca-${cid}.png`);
  fs.writeFileSync(f, Buffer.from(b64, 'base64'));
  console.log(`prancha: ${f}`);
}
await browser.close();
