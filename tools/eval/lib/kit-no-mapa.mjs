/* As cláusulas E1 a E8 de um mapa vestido com o kit favela, as mesmas para todo mapa: o que muda entra na ficha.
   O enunciado de cada uma está no cabeçalho de tools/eval/escadao-hd-check.mjs. */
import { readdirSync, readFileSync } from 'node:fs';
import { THREE, MAPS, bootGame, initTextures } from '../harness.mjs';

export const MUTANTES = ['ligado-sempre', 'parede-com-corpo', 'familia-perdida', 'mapa-no-kit', 'peca-baixa', 'fio-baixo', 'mato-alto', 'morro-alto', 'linha-curta', 'disco-de-volta', 'vizinho-dentro'];
/* `id` e `rotulo` do mapa; `campo`: até onde se amostra o piso, [x, z]; `dentro`: até onde o jogador anda; `minimo`: malhas por família;
   `sobrou(malha)`: devolve o nome de uma tinta de hoje que não podia ficar; `morro(fator)`: o morro refeito com os picos `fator` vezes mais altos;
   `olhos`: de onde se mede o morro; `teto`: graus que ele pode subir; `serra`: metros que a crista tem de ter na volta toda. */
export async function confereKitNoMapa({ id, rotulo, campo, dentro: [dentroX, dentroZ], minimo, sobrou: tintaDeHoje, morro, olhos, teto, serra }) {
  const mutante = (process.argv.find((a) => a.startsWith('--mutante=')) || '').split('=')[1] || '';
  if (mutante && !MUTANTES.includes(mutante)) throw new Error(`mutante desconhecido: ${mutante}`);
  const JS = new URL('../../../public/js/', import.meta.url), erros = [], cobra = (ok, frase) => { if (!ok) erros.push(frase); };
  const texturas = initTextures(), sobe = () => { const g = bootGame(id, { textures: texturas, ctf: true, seed: 8012 }); g.scene.updateMatrixWorld(true); return g; };
  const ponto = (p) => [p.x, p.y, p.z].map((v) => Math.round((v ?? 0) * 1e3) / 1e3), caixa = new THREE.Box3();
  /* A ficha do que o jogo sente: tudo que muda uma troca de tiro. */
  function ficha({ world: w }) {
    const piso = []; for (let x = -campo[0]; x <= campo[0]; x += 0.5) for (let z = -campo[1]; z <= campo[1]; z += 0.5) piso.push(+w.groundHeightAt(x, z).toFixed(4), +w.groundHeightAt(x, z, 0).toFixed(4));
    return { colisores: w.colliders.map((c) => ({ ...c })), alvos: w.occluders.map((o) => { caixa.setFromObject(o); return [...ponto(caixa.min), ...ponto(caixa.max)]; }), piso, nascimentos: w.spawns, bandeiras: w.ctfPoints, armas: (w.pickups || []).map((p) => [p.weapon || p.id || p.kind, ...ponto(p.mesh?.position || p.pos || p)]) };
  }

  /* A mesma porta do jogador: maps.js lê a busca do endereço e embrulha o construtor. */
  globalThis.location.search = '?hd=1';
  const comOpcao = await import(new URL('maps.js?hd', JS)); await comOpcao.carregaMapa(id);
  if (mutante === 'ligado-sempre') MAPS[id].build = comOpcao.MAPS[id].build;
  globalThis.location.search = '';
  const hoje = sobe(), antes = ficha(hoje);
  cobra(!hoje.world.kitHD, 'E1 o kit entrou sem `?hd=1`');
  MAPS[id].build = comOpcao.MAPS[id].build;
  const novo = sobe(), w = novo.world, kit = w.kitHD;
  cobra(kit, 'E1 `?hd=1` não vestiu o mapa');
  if (!kit) { console.error(erros.join('\n')); process.exit(1); }

  if (mutante === 'parede-com-corpo') w.colliders.push({ minX: 0, maxX: 1, minY: 0, maxY: 2, minZ: 20, maxZ: 21 });
  const depois = ficha(novo);
  for (const k of Object.keys(antes)) cobra(JSON.stringify(antes[k]) === JSON.stringify(depois[k]), `E2 ${k} mudou com o kit`);

  if (mutante === 'familia-perdida') kit.conta.bloco = 0;
  for (const [f, n] of Object.entries(minimo)) cobra((kit.conta[f] || 0) >= n, `E3 família ${f}: ${kit.conta[f] || 0} malhas, mínimo ${n}`);
  const sobrou = new Set(); w.root.traverse((o) => { const t = o.isMesh && !Array.isArray(o.material) && tintaDeHoje(o); if (t) sobrou.add(t); });
  cobra(!sobrou.size, `E3 tinta sem vestir: ${[...sobrou].join(', ')}`);

  const MAPAS = /escad[aã]o|c[oó]rrego|campinho|campomorro|quebrada|lajes?_|mirante/i, modulos = readdirSync(JS).filter((f) => /^kit_favela.*\.js$/.test(f));
  cobra(modulos.length >= 7, `E4 esperava 7 módulos do kit, achei ${modulos.length}`);
  for (const f of modulos) { const fonte = readFileSync(new URL(f, JS), 'utf8') + (mutante === 'mapa-no-kit' ? `\n// ${id}` : ''); cobra(!MAPAS.test(fonte), `E4 ${f} cita um mapa: ${fonte.match(MAPAS)?.[0]}`); }

  /* O mutante estraga a peça ou o terreno, nunca a conta: assim uma medida quebrada também aparece. */
  const move = (malha, f) => { const p = malha.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, f(p.getX(i), p.getY(i), p.getZ(i))); };
  if (mutante === 'peca-baixa') move(kit.pecas.pecas, (x, y) => y - 1.5);
  if (mutante === 'fio-baixo') move(kit.pecas.fita, (x, y) => y - 2.5);
  if (mutante === 'mato-alto') move(kit.miudo, (x, y, z) => { const g = w.groundHeightAt(x, z, y); return g + (y - g) * 3; });
  if (mutante === 'morro-alto') kit.morro = morro(kit, 2);

  /* Vértices do enfeite sobre o piso jogável, medidos do chão logo abaixo. `yRef` escolhe a laje certa. */
  const dentro = (x, z) => Math.abs(x) < dentroX && Math.abs(z) < dentroZ, v = new THREE.Vector3();
  function alturas(malha) { const p = malha.geometry.attributes.position, saida = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(malha.matrixWorld); if (dentro(v.x, v.z)) saida.push({ x: v.x, y: v.y, z: v.z, h: v.y - w.groundHeightAt(v.x, v.z, v.y) }); } return saida; }
  const parede = (q) => w.colliders.some((c) => q.x > c.minX - 0.2 && q.x < c.maxX + 0.2 && q.z > c.minZ - 0.2 && q.z < c.maxZ + 0.2 && q.y > c.minY - 0.4 && q.y < c.maxY + 0.4);
  const baixas = alturas(kit.pecas.pecas).filter((q) => q.h < 2.3 && !parede(q));
  cobra(!baixas.length, `E5 ${baixas.length} vértices de enfeite soltos abaixo de 2,3 m, ex.: ${JSON.stringify(baixas[0])}`);
  const fio = Math.min(...alturas(kit.pecas.fita).map((q) => q.h)); cobra(fio >= 2.4, `E5 fio a ${fio.toFixed(2)} m do piso`);
  const mato = Math.max(...alturas(kit.miudo).map((q) => q.h)); cobra(mato <= 0.3 && mato > 0.05, `E6 miudeza com ${mato.toFixed(2)} m`);

  const altura = kit.morro.userData.kfAltura; let pico = 0, borda = Infinity;
  for (let a = 0; a < 360; a += 3) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); let alto = -9; for (let d = 60; d <= 340; d += 4) { const y = altura(c * d, s * d); alto = Math.max(alto, y); for (const [ox, oy, oz] of olhos) pico = Math.max(pico, Math.atan2(y - oy, Math.hypot(c * d - ox, s * d - oz)) * 180 / Math.PI); } borda = Math.min(borda, alto); }
  cobra(pico <= teto, `E7 morro sobe ${pico.toFixed(1)} graus`); cobra(borda >= serra, `E7 a serra tem um vão de ${borda.toFixed(1)} m`);

  for (const p of novo.ctfPts) {
    if (mutante === 'linha-curta') move(p.ring, (x, y) => y + 0.4); if (mutante === 'disco-de-volta') p.zone.visible = true;
    const q = p.ring.geometry.attributes.position, setores = new Set(); let raio = 0, longe = 0; p.ring.updateWorldMatrix(true, false);
    for (let i = 0; i < q.count; i++) {
      v.fromBufferAttribute(q, i).applyMatrix4(p.ring.matrixWorld); const x = v.x - p.x, z = v.z - p.z; setores.add(Math.floor((Math.atan2(z, x) + Math.PI) / Math.PI * 36) % 72); raio = Math.max(raio, Math.abs(Math.hypot(x, z) - p.r));
      const pisos = [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]].map(([i, j]) => w.groundHeightAt(v.x + i, v.z + j)); longe = Math.max(longe, v.y - Math.max(...pisos), Math.min(...pisos) - v.y);
    }
    cobra(p.ring.visible && setores.size >= 72 && raio < 0.06 && longe < 0.06, `E8 linha da bandeira ${p.id}: ${setores.size} de 72 setores, raio fora ${raio.toFixed(2)} m, longe do piso ${longe.toFixed(2)} m`);
    cobra(!p.zone.visible, `E8 o disco de tinta da bandeira ${p.id} voltou`);
  }
  cobra(novo.ctfPts.length === w.ctfPoints.length, `E8 ${novo.ctfPts.length} bandeiras`);

  /* Vizinho é cenário sem corpo: dentro do limite do jogador ele seria parede que a bala atravessa. */
  if (kit.vizinhos) {
    const m = new THREE.Matrix4(), { bounds: L } = w; let n = 0, invade = 0; if (mutante === 'vizinho-dentro') kit.vizinhos.position.x += 12; kit.vizinhos.updateMatrixWorld(true);
    kit.vizinhos.traverse((o) => { for (let k = 0; k < (o.count || 0); k++) { o.getMatrixAt(k, m); caixa.copy(o.geometry.boundingBox).applyMatrix4(m.premultiply(o.matrixWorld)); n++; if (caixa.max.x > L.minX && caixa.min.x < L.maxX && caixa.max.z > L.minZ && caixa.min.z < L.maxZ) invade++; } });
    cobra(n > 40 && !invade, `E9 ${invade} de ${n} vizinhos dentro do limite do jogador`);
  }

  if (mutante) {
    if (!erros.length) { console.error(`${rotulo}: o mutante ${mutante} passou`); process.exit(1); }
    console.log(`${rotulo}: mutante ${mutante} mordido: ${erros[0]}`); process.exit(0);
  }
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  console.log(`${rotulo} PASS: ${Object.entries(kit.conta).map(([k, n]) => `${k} ${n}`).join(', ')}; ${kit.pecas.lajes} lajes, ${kit.pecas.vaos} vãos; fio a ${fio.toFixed(2)} m, miudeza ${mato.toFixed(2)} m, morro ${pico.toFixed(1)} graus, serra ${borda.toFixed(1)} m`);
  process.exit(0);
}
