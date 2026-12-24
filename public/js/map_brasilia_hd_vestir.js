/* Veste a planta cinza com as peças prontas. Lugar vestido sai da massa cinza; colisão, rota e chão continuam na tabela. */
import * as THREE from 'three';
import { MANCHA, kitDeMateriais, montaPeca } from './map_brasilia_hd_pecas.js';
import { serraAoFundo } from './map_brasilia_hd_serra.js';
import { LOOK } from './look.js';
import { postosDasPecas, postosDasArvores, postosDasPalmeirasDoGramado, postosDoHorizonte, postosDoCinturao } from './map_brasilia_hd_postos.js';
import { pisoDePedra, areaLisa, comMancha, comPedraTorta } from './map_brasilia_hd_chao.js';
import { bosque } from './map_brasilia_hd_arvores.js';
import { canteirosDeGrama, meioFio, terraNaBeira, capim, gradil } from './map_brasilia_hd_bordas.js';
import { espelhosDagua } from './map_brasilia_hd_agua.js';
import { saloes } from './map_brasilia_hd_saloes.js';
import { placeProp } from './mapprops.js';
import { marcasDaPraca, malhaDeMarcas, forcaDaMarca, postosDosMiudos } from './map_brasilia_hd_miudos.js';
import { luzesDaNoite } from './map_brasilia_hd_noite.js';
import { panoDaBandeira, chamaDaPira, texturaBandeira } from './map_brasilia_hd_vivos.js';

/* Árvore da praça nunca vira carta: são poucas, e a carta fica bege contra o prédio branco. */
const NIVEIS = ['', '-medio', '-medio'];
/* O que sobra do retângulo `r` fora de `b`: sem o corte, a grama de 2 cm engolia o asfalto de 1,6 cm. */
const fora = (r, b) => {
  if (b.x0 >= r.x1 || b.x1 <= r.x0 || b.z0 >= r.z1 || b.z1 <= r.z0) return [r];
  const x0 = Math.max(r.x0, b.x0), x1 = Math.min(r.x1, b.x1);
  return [{ ...r, x1: x0 }, { ...r, x0: x1 }, { ...r, x0, x1, z1: b.z0 }, { ...r, x0, x1, z0: b.z1 }].filter((s) => s.x1 - s.x0 > 1e-3 && s.z1 - s.z0 > 1e-3);
};
const topo = (v, extra = 0) => ({ x0: v.x0, x1: v.x1, z0: v.z0, z1: v.z1, y: v.y1 + extra });

/* Volume reto que fica: material do kit e o lado do ladrilho em metros. */
const PANO = { piso: 'chao-laje-clara', branco: 'marmore', baixo: 'marmore', escuro: 'granito', madeira: 'madeira', sebe: 'sebe', bronze: 'bronze-operarios' };
const METROS = { marmore: 7, granito: 3, madeira: 1.8, sebe: 1.5, 'bronze-operarios': 2, 'chao-laje-clara': 4, 'chao-guia': 1 };

const PE_DAS_TORRES = { x0: -133.6, x1: -107.1, z0: -33.3, z1: 33.3 };
const LUGAR_DA_PECA = { sebe: 'sebes', operarios: 'candangos' };

export function vestePraca(acervo, lugares, root, { ambiente, sol, alturaEm, eletrica = false }) {
  const kit = kitDeMateriais(acervo, ambiente), por = Object.fromEntries(lugares.map((l) => [l.id, l]));
  const vestidos = new Set(), seguraTiro = [], salas = saloes(kit, eletrica), desfazer = [() => kit.desfaz(), () => salas.desfaz()], relogios = [];
  const poe = (geo, mat, nome) => { const m = new THREE.Mesh(geo, mat); m.name = nome; m.receiveShadow = true; root.add(m); desfazer.push(() => { m.removeFromParent(); geo.dispose(); }); return m; };

  const pecas = postosDasPecas(lugares), noite = eletrica ? luzesDaNoite(kit, root, { postes: pecas.luminaria, muros: por['muro-granito'].colisores, alturaEm }) : null;
  if (noite) desfazer.push(noite.desfaz);
  for (const [id, postos] of Object.entries(pecas)) {
    const cena = acervo.cenas.get(id); if (!cena) continue;
    const p = montaPeca(id, cena, kit, postos); salas.veste(id, p.grupo); noite?.acende(id, p.grupo);
    root.add(p.grupo); seguraTiro.push(...p.seguraTiro); desfazer.push(p.desfaz); vestidos.add(LUGAR_DA_PECA[id] || id);
  }

  const { ficha } = kit, mancha = kit.textura(MANCHA), chaoDe = (n) => comMancha(kit.material(`chao-${n}`), mancha, ficha[`chao-${n}`].sujeira);
  const ruas = por.vias.volumes.filter((v) => v.mat === 'asfalto');
  const { pedra, junta } = pisoDePedra(por.terreno.volumes.filter((v) => v.mat === 'piso').map((v) => topo(v)), ficha['chao-pedra-portuguesa'].metros, ficha['chao-junta-cimento'].metros);
  const chao = [
    poe(pedra, comPedraTorta(kit.material('chao-pedra-portuguesa'), mancha, ficha['chao-pedra-portuguesa'].sujeira), 'hd-chao-pedra'), poe(junta, chaoDe('junta-cimento'), 'hd-chao-junta'),
    poe(areaLisa([...por.terreno.volumes.filter((v) => v.mat === 'cerrado'), ...por.jardins.volumes.flatMap((v) => ruas.reduce((rs, b) => rs.flatMap((r) => fora(r, b)), [v]))].map((v) => topo(v)), ficha['chao-grama-seca'].metros), chaoDe('grama-seca'), 'hd-chao-grama'),
    poe(areaLisa(ruas.map((v) => topo(v, 0.004)), ficha['chao-asfalto'].metros), chaoDe('asfalto'), 'hd-chao-asfalto'),
  ];
  seguraTiro.push(...chao);
  for (const id of ['terreno', 'jardins']) vestidos.add(id);

  /* Entre um módulo de muro e outro sobra uma fresta de menos de um pixel, e o chão claro de trás aparecia nela. O módulo tem 50 cm, seja qual for a espessura da tabela. */
  const muros = por['muro-granito'].colisores, miolo = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), kit.material('granito'), muros.length), molde = new THREE.Object3D();
  muros.forEach((c, k) => { molde.position.set((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2); molde.rotation.y = c.giro?.ang || 0; const l = c.x1 - c.x0, f = c.z1 - c.z0; molde.scale.set(l < f ? 0.4 : l - 0.1, c.y1 - c.y0 - 0.08, l < f ? f - 0.1 : 0.4); molde.updateMatrix(); miolo.setMatrixAt(k, molde.matrix); });
  miolo.name = 'hd-muro-miolo'; miolo.userData.nonSolidSurface = true; miolo.computeBoundingSphere(); root.add(miolo); desfazer.push(() => { miolo.removeFromParent(); miolo.geometry.dispose(); miolo.dispose(); });

  const pecaSolta = (id, postos) => {
    const cena = acervo.cenas.get(id); if (!cena || !postos.length) return;
    const p = montaPeca(id, cena, kit, postos.map((o) => ({ ...o, y: alturaEm(o.x, o.z) })));
    p.grupo.traverse((o) => { o.userData.nonSolidSurface = true; }); root.add(p.grupo); desfazer.push(p.desfaz);
  };
  for (const [id, postos] of Object.entries(postosDosMiudos(lugares))) pecaSolta(id, postos);
  const cheios = [...lugares.flatMap((l) => l.colisores), ...['vias', 'jardins', 'espelhos-dagua'].flatMap((id) => por[id].volumes)];
  const livre = (x, z, f) => Math.abs(alturaEm(x, z)) < 0.02 && !cheios.some((c) => x > c.x0 - f && x < c.x1 + f && z > c.z0 - f && z < c.z1 + f);
  const plantas = postosDasArvores(lugares), marcas = marcasDaPraca(lugares, livre, [...plantas['arvore-cerrado'], ...plantas['arvore-cerrado-b']]);
  if (ficha.marcas) {
    const tinta = kit.material('marcas'); Object.assign(tinta, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); forcaDaMarca(tinta);
    poe(malhaDeMarcas(marcas, ficha.marcas.recortes, (x, z) => alturaEm(x, z) + (por.jardins.volumes.some((v) => x > v.x0 && x < v.x1 && z > v.z0 && z < v.z1) ? 0.05 : 0)), tinta, 'hd-marcas').userData.nonSolidSurface = true;
  }

  const bosques = [];
  const planta = (id, niveis, postos, perto) => {
    const cenas = niveis.map((n) => acervo.cenas.get(id + n)); if (cenas.some((c) => !c)) return;
    const b = bosque(cenas, kit, postos, id, perto); root.add(b.grupo); bosques.push(b); desfazer.push(b.desfaz);
  };
  for (const [id, postos] of Object.entries(plantas)) planta(id, NIVEIS, postos);
  const soTronco = bosques.length === 3;
  const canteiros = canteirosDeGrama(lugares), naGrama = plantas['palmeira-imperial'].concat(plantas['arvore-cerrado'], plantas['arvore-cerrado-b']).flatMap((p) => { const v = canteiros.find((c) => p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1); return v ? [{ x: p.x, z: p.z, y: v.y1 }] : []; });
  poe(meioFio(canteiros, METROS['chao-guia']), chaoDe('guia'), 'hd-meio-fio').userData.nonSolidSurface = true;
  const terra = kit.material('terra', true).clone(); desfazer.push(() => terra.dispose()); Object.assign(terra, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  poe(terraNaBeira(canteiros, naGrama, 1.2), terra, 'hd-terra').userData.nonSolidSurface = true;
  const mato = capim(canteiros, naGrama, kit.material('folhagem')); root.add(mato.grupo); desfazer.push(mato.desfaz);
  const grades = gradil(por.limites.colisores, kit.material('aluminio')); root.add(grades); vestidos.add('limites'); desfazer.push(() => { grades.removeFromParent(); grades.geometry.dispose(); grades.dispose(); });
  planta('palmeira-imperial', ['-medio', '-medio', '-medio'], postosDasPalmeirasDoGramado(), 0);
  const serra = serraAoFundo(LOOK.praca_poderes_hd); root.add(serra.grupo); desfazer.push(serra.desfaz);
  for (const [id, postos] of Object.entries(postosDoHorizonte())) planta(id, ['-medio', '-medio', '-longe'], postos, 0);
  if (acervo.cenas.get('cinturao')) {
    const fita = montaPeca('cinturao', acervo.cenas.get('cinturao'), kit, postosDoCinturao());
    fita.grupo.traverse((o) => { o.castShadow = o.receiveShadow = false; }); root.add(fita.grupo); desfazer.push(fita.desfaz);
  }
  /* O nível de detalhe segue a câmera que desenha, seja a do jogador, a do espectador ou a de foto. */
  pedra.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  /* O pé das torres vinha com água própria, sem reflexo: vira o mesmo espelho da praça. */
  const torres = root.getObjectByName('hd-peca-congresso'), pe = []; torres?.traverse((o) => { if (o.isMesh && o.material.name === 'hd-agua') { o.visible = false; pe.push(PE_DAS_TORRES); } });
  const agua = espelhosDagua([...por['espelhos-dagua'].volumes.filter((v) => v.mat === 'agua'), ...pe], { normal: kit.textura(ficha.agua.normal), sol });
  root.add(agua.grupo); relogios.push(agua); desfazer.push(agua.desfaz);
  let palco = null;
  chao[0].onBeforeRender = (renderer, cena, camera) => { if (camera.isPerspectiveCamera) { for (const b of bosques) b.reparte(camera.position); serra.grupo.visible = camera.position.y < 16; } palco ||= { renderer, cena }; };
  /* Fora do desenho do quadro: lá dentro o Three converte a foto errada. Só o mapa sai nela, senão jogador e arma ficam congelados no reflexo. */
  const fotografa = ({ renderer, cena }) => {
    const somem = cena.children.filter((o) => o !== root && !o.isLight && o.visible);
    for (const o of somem) o.visible = false;
    try { if (agua.pronta) salas.fotografa(renderer, cena); else agua.fotografa(renderer, cena); } finally { for (const o of somem) o.visible = true; }
  };

  if (vestidos.has('mastro')) {
    const pano = panoDaBandeira({ textura: texturaBandeira(), luz: eletrica ? 0.55 : 0.16 });
    pano.malha.position.set(96, 53.2, -26.45); pano.malha.rotation.y = 0.5; root.add(pano.malha); relogios.push(pano); desfazer.push(pano.desfaz);
  }
  if (vestidos.has('pira')) { const chama = chamaDaPira(); chama.malha.position.set(80, 9.745, -3.42); root.add(chama.malha); relogios.push(chama); desfazer.push(chama.desfaz); }

  const [ex, , ez] = por.justica.origem, estatua = placeProp('justica', { x: ex, y: 0.8, z: ez, targetH: 3.63, ry: Math.PI });
  /* O modelo é do mapa antigo, de luz mais forte: aqui a pedra saía cor de barro (90,82,74 contra 132,123,110 do conceito). */
  if (estatua) { root.add(estatua); estatua.traverse((o) => { if (!o.isMesh) return; o.material = o.material.clone(); o.material.color.multiplyScalar(1.9); seguraTiro.push(o); }); noite?.acende('justica', estatua); desfazer.push(() => estatua.removeFromParent()); }

  /* Volume e peça dividem o mesmo plano em paredes inteiras: o volume recua no teste de profundidade e a peça ganha. */
  const recuados = new Map(), atras = (mat) => {
    if (!recuados.has(mat)) { const m = mat.clone(); m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey; Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 8 }); recuados.set(mat, m); desfazer.push(() => m.dispose()); }
    return recuados.get(mat);
  };
  return {
    vestidos, seguraTiro, estatua, soTronco,
    materialDoVolume(nome, lugar) {
      const polido = nome === 'piso' && salas.pisoDo(lugar); if (polido) return { chave: `piso-${lugar}`, mat: polido, metros: 6 };
      if (nome === 'blindado') return salas.blindagem(lugar);
      const n = lugar === 'vias' || (lugar === 'espelhos-dagua' && nome === 'baixo') ? 'chao-guia' : PANO[nome]; const pano = n ? { chave: n, mat: n === 'chao-guia' ? chaoDe('guia') : atras(kit.material(n)), metros: METROS[n] } : null;
      return pano && noite ? noite.volume(lugar, pano) : pano;
    },
    update(dt) { for (const r of relogios) r.update(dt); if (palco && !salas.pronta) fotografa(palco); },
    desfaz() { for (const f of desfazer.reverse()) f(); },
  };
}
