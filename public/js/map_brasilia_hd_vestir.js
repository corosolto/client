/* Veste a planta cinza com as peças prontas. Lugar vestido sai da massa cinza; colisão, rota e chão continuam na tabela. */
import * as THREE from 'three';
import { MANCHA, kitDeMateriais, montaPeca } from './map_brasilia_hd_pecas.js';
import { serraAoFundo, sombraDaMata } from './map_brasilia_hd_serra.js';
import { LOOK } from './look.js';
import { postosDasPecas, postosDasArvores, postosDasPalmeirasDoGramado, postosDoHorizonte, primeiraFila, postosDoCinturao, caixasDeSebe } from './map_brasilia_hd_postos.js';
import { pisoDePedra, areaLisa, comGramado, comMancha, comAreiaNaJunta } from './map_brasilia_hd_chao.js';
import { sebesVivas } from './map_brasilia_hd_sebe.js';
import { murosDeGranito } from './map_brasilia_hd_muros.js';
import { tapete, grama, brotos, folhasCaidas } from './map_brasilia_hd_rente.js';
import { ehBaixa } from './mapquality.js';
import { bosque } from './map_brasilia_hd_arvores.js';
import { canteirosDeGrama, ruasAteAGuia, soleirasDeEscada, meioFio, terraNaBeira, capim, gradil } from './map_brasilia_hd_bordas.js';
import { comContato, malhaDeContato, pegadasDaPraca } from './map_brasilia_hd_contato.js';
import { espelhosDagua } from './map_brasilia_hd_agua.js';
import { saloes } from './map_brasilia_hd_saloes.js';
import { salaoDeCha } from './map_brasilia_hd_cha.js';
import { usaOnibus } from './map_brasilia_hd_onibus.js';
import { pombos } from './map_brasilia_hd_pombos.js';
import { beirasDoVento, marcasDaPraca, malhaDeMarcas, forcaDaMarca, postosDosMiudos } from './map_brasilia_hd_miudos.js';
import { assaCeu } from './map_brasilia_hd_ceu_assado.js';
import { luzesDaNoite } from './map_brasilia_hd_noite.js';
import { panoDaBandeira, panosDeCaptura, chamaDaPira, texturaBandeira } from './map_brasilia_hd_vivos.js';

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
const PANO = { piso: 'chao-laje-clara', branco: 'marmore', baixo: 'marmore', escuro: 'granito', madeira: 'madeira', bronze: 'bronze-operarios' };
const METROS = { marmore: 7, granito: 3, madeira: 1.8, 'bronze-operarios': 2, 'chao-laje-clara': 4, 'chao-guia': 1 };

const PE_DAS_TORRES = { x0: -133.6, x1: -107.1, z0: -33.3, z1: 33.3 };
const LUGAR_DA_PECA = { operarios: 'candangos' };

export function vestePraca(acervo, lugares, root, { ambiente, sol, alturaEm, eletrica = false }) {
  const kit = kitDeMateriais(acervo, ambiente), por = Object.fromEntries(lugares.map((l) => [l.id, l]));
  const vestidos = new Set(), seguraTiro = [], salas = saloes(kit, eletrica), desfazer = [() => kit.desfaz(), () => salas.desfaz()], relogios = [];
  const poe = (geo, mat, nome) => { const m = new THREE.Mesh(geo, mat); m.name = nome; m.receiveShadow = true; root.add(m); desfazer.push(() => { m.removeFromParent(); geo.dispose(); }); return m; };

  const pecas = postosDasPecas(lugares), noite = eletrica ? luzesDaNoite(kit, root, { postes: pecas.luminaria, muros: por['muro-granito'].colisores, alturaEm }) : null;
  if (noite) desfazer.push(noite.desfaz);
  for (const [id, postos] of Object.entries(pecas)) {
    const cena = acervo.cenas.get(id); if (!cena) continue;
    const p = montaPeca(id, cena, kit, postos); salas.veste(id, p.grupo); noite?.acende(id, p.grupo); if (id === 'onibus') desfazer.push(usaOnibus(p.grupo, postos[0], eletrica).desfaz);
    root.add(p.grupo); seguraTiro.push(...p.seguraTiro); desfazer.push(p.desfaz); vestidos.add(LUGAR_DA_PECA[id] || id);
  }

  const naCerca = (mat) => noite?.cerca(mat) || mat, sebes = poe(sebesVivas(caixasDeSebe(lugares)), naCerca(kit.material('sebe', true)), 'hd-sebe'); sebes.castShadow = true; seguraTiro.push(sebes); vestidos.add('sebes');

  const { ficha } = kit, mancha = kit.textura(MANCHA), chaoDe = (n) => comMancha(kit.material(`chao-${n}`), mancha, ficha[`chao-${n}`].sujeira);
  const ruas = por.vias.volumes.filter((v) => v.mat === 'asfalto');
  const { pedra, junta } = pisoDePedra(por.terreno.volumes.filter((v) => v.mat === 'piso').map((v) => topo(v)), ficha['chao-pedra-portuguesa'].metros, ficha['chao-junta-cimento'].metros);
  const chao = [
    poe(pedra, comAreiaNaJunta(kit.material('chao-pedra-portuguesa'), mancha, ficha['chao-pedra-portuguesa'].sujeira), 'hd-chao-pedra'), poe(junta, chaoDe('junta-cimento'), 'hd-chao-junta'),
    poe(areaLisa([...por.terreno.volumes.filter((v) => v.mat === 'cerrado'), ...por.jardins.volumes.flatMap((v) => ruas.reduce((rs, b) => rs.flatMap((r) => fora(r, b)), [v]))].map((v) => topo(v)), ficha['chao-grama-seca'].metros), comGramado(kit.material('chao-grama-seca'), mancha, ficha['chao-grama-seca'].sujeira), 'hd-chao-grama'),
    poe(areaLisa(ruasAteAGuia(lugares).map((v) => topo(v, 0.004)), ficha['chao-asfalto'].metros), chaoDe('asfalto'), 'hd-chao-asfalto'),
  ];
  seguraTiro.push(...chao);
  for (const id of ['terreno', 'jardins']) vestidos.add(id);

  const muros = murosDeGranito(por['muro-granito'].colisores, kit); noite?.acende('muro-granito', muros.grupo);
  root.add(muros.grupo); seguraTiro.push(...muros.seguraTiro); desfazer.push(muros.desfaz); vestidos.add('muro-granito');
  if (vestidos.has('casa-cha')) {
    const cha = salaoDeCha(por['salao-cha'].volumes, por['casa-cha'].volumes.filter((v) => v.mat === 'branco' && v.y1 === 1.5).sort((a, b) => b.z0 - a.z0), kit, eletrica); salas.veste('casa-cha', cha.grupo); noite?.acende('casa-cha', cha.grupo);
    root.add(cha.grupo); seguraTiro.push(...cha.seguraTiro); desfazer.push(cha.desfaz); vestidos.add('salao-cha');
  }
  const quadro = salas.moldura(por['respawn-planalto']); root.add(quadro); desfazer.push(() => quadro.removeFromParent());

  const pecaSolta = (id, postos) => {
    const cena = acervo.cenas.get(id); if (!cena || !postos.length) return;
    const p = montaPeca(id, cena, kit, postos.map((o) => ({ ...o, y: alturaEm(o.x, o.z) })));
    p.grupo.traverse((o) => { o.userData.nonSolidSurface = true; }); root.add(p.grupo); desfazer.push(p.desfaz);
  };
  for (const [id, postos] of Object.entries(postosDosMiudos(lugares))) pecaSolta(id, postos);
  const cheios = [...lugares.flatMap((l) => l.colisores), ...['vias', 'jardins', 'espelhos-dagua'].flatMap((id) => por[id].volumes)];
  const livre = (x, z, f) => Math.abs(alturaEm(x, z)) < 0.02 && !cheios.some((c) => x > c.x0 - f && x < c.x1 + f && z > c.z0 - f && z < c.z1 + f);
  const pisavel = (x, z) => !cheios.some((c) => (c.y1 ?? 1) > 0.02 && (c.y0 ?? 0) < 0.3 && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1);
  const plantas = postosDasArvores(lugares), marcas = marcasDaPraca(lugares, livre, [...plantas['arvore-cerrado'], ...plantas['arvore-cerrado-b']]);
  if (ficha.marcas) {
    const tinta = kit.material('marcas'); Object.assign(tinta, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); forcaDaMarca(tinta);
    poe(malhaDeMarcas(marcas, ficha.marcas.recortes, (x, z) => alturaEm(x, z) + (por.jardins.volumes.some((v) => x > v.x0 && x < v.x1 && z > v.z0 && z < v.z1) ? 0.05 : 0)), tinta, 'hd-marcas').userData.nonSolidSurface = true;
  }

  const bosques = [];
  const planta = (id, niveis, postos, perto) => {
    const cenas = niveis.map((n) => acervo.cenas.get(id + n)); if (cenas.some((c) => !c)) return;
    const b = bosque(cenas, kit, postos, id, perto); if (id === 'palmeira-imperial') noite?.palmeiras(b.grupo, postos); root.add(b.grupo); bosques.push(b); desfazer.push(b.desfaz);
  };
  const mataDoFundo = postosDoHorizonte(), sombraDeMata = Object.values(mataDoFundo).flat(), fila = ehBaixa() ? {} : primeiraFila(mataDoFundo);
  for (const [id, postos] of Object.entries(plantas)) planta(id, NIVEIS, postos.concat(fila[id] || []));
  const soTronco = bosques.length === 3;
  const canteiros = canteirosDeGrama(lugares), naGrama = plantas['palmeira-imperial'].concat(plantas['arvore-cerrado'], plantas['arvore-cerrado-b']).flatMap((p) => { const v = canteiros.find((c) => p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1); return v ? [{ x: p.x, z: p.z, y: v.y1 }] : []; });
  poe(meioFio(canteiros, METROS['chao-guia'], soleirasDeEscada(lugares)), chaoDe('guia'), 'hd-meio-fio').userData.nonSolidSurface = true;
  const terra = kit.material('terra', true).clone(); desfazer.push(() => terra.dispose()); Object.assign(terra, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  poe(terraNaBeira(canteiros, naGrama, 1.2), terra, 'hd-terra').userData.nonSolidSurface = true;
  const sujo = comContato(kit.material('terra').clone(), mancha); sujo.color.setRGB(2.2, 2.05, 1.7); desfazer.push(() => sujo.dispose());
  const contato = poe(malhaDeContato(pegadasDaPraca(lugares), 1.2), sujo, 'hd-contato'); contato.userData.nonSolidSurface = true; contato.renderOrder = -1;
  const mato = capim(canteiros, naGrama, kit.material('galho-fino')); root.add(mato.grupo); desfazer.push(mato.desfaz);
  const rentes = [];
  if (!ehBaixa()) {
    const fino = kit.material('galho-fino');
    for (const [nome, { geo, plantas: mudas }] of [['grama', grama(canteiros)], ['broto', brotos(caixasDeSebe(lugares))]]) { const t = tapete(nome, geo, nome === 'broto' ? naCerca(fino) : fino, mudas); rentes.push(t); root.add(t.malha); desfazer.push(t.desfaz); }
    poe(folhasCaidas(beirasDoVento(lugares), alturaEm, (x, z) => pisavel(x, z)), fino, 'hd-folha-caida').userData.nonSolidSurface = true;
  }
  const grades = gradil(por.limites.colisores, kit.material('aluminio')); root.add(grades); vestidos.add('limites'); desfazer.push(() => { grades.removeFromParent(); grades.geometry.dispose(); grades.dispose(); });
  planta('palmeira-imperial', ['-medio', '-medio', '-medio'], postosDasPalmeirasDoGramado(), 0);
  const serra = serraAoFundo(LOOK.praca_poderes_hd); root.add(serra.grupo); desfazer.push(serra.desfaz);
  const cinturao = postosDoCinturao();
  for (const [id, postos] of Object.entries(mataDoFundo)) planta(id, ['-longe', '-longe', '-longe'], postos, 0);
  const sombras = sombraDaMata(sombraDeMata, cinturao, new THREE.Vector3(...LOOK.praca_poderes_hd.sol.pos), eletrica ? 0.4 : 0.65); root.add(sombras.malha); desfazer.push(sombras.desfaz);
  if (acervo.cenas.get('cinturao')) {
    const fita = montaPeca('cinturao', acervo.cenas.get('cinturao'), kit, cinturao);
    fita.grupo.traverse((o) => { o.castShadow = o.receiveShadow = false; }); root.add(fita.grupo); desfazer.push(fita.desfaz);
  }
  const bando = ehBaixa() || eletrica ? null : pombos(alturaEm, livre); if (bando) { root.add(bando.grupo); relogios.push(bando); desfazer.push(bando.desfaz); }
  /* O nível de detalhe segue a câmera que desenha, seja a do jogador, a do espectador ou a de foto. */
  pedra.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  /* O pé das torres vinha com água própria, sem reflexo: vira o mesmo espelho da praça. */
  const torres = root.getObjectByName('hd-peca-congresso'), pe = []; torres?.traverse((o) => { if (o.isMesh && o.material.name === 'hd-agua') { o.visible = false; pe.push(PE_DAS_TORRES); } });
  const agua = espelhosDagua([...por['espelhos-dagua'].volumes.filter((v) => v.mat === 'agua'), ...pe], { normal: kit.textura(ficha.agua.normal), sol });
  root.add(agua.grupo); relogios.push(agua); desfazer.push(agua.desfaz);
  let palco = null, ceu = null;
  chao[0].onBeforeRender = (renderer, cena, camera) => { if (camera.isPerspectiveCamera) { for (const b of [...bosques, ...rentes]) b.reparte(camera.position); serra.grupo.visible = camera.position.y < 16; ceu?.segue(camera.position); bando?.segue(camera.position); } palco ||= { renderer, cena }; };
  /* Fora do desenho do quadro: lá dentro o Three converte a foto errada. Só o mapa sai nela, senão jogador e arma ficam congelados no reflexo. */
  const fotografa = ({ renderer, cena }) => {
    const somem = cena.children.filter((o) => o !== root && !o.isLight && o.visible);
    for (const o of somem) o.visible = false;
    try { if (agua.pronta && ceu) ceu.deDentro(() => salas.fotografa(renderer, cena)); else if (agua.pronta) salas.fotografa(renderer, cena); else agua.fotografa(renderer, cena); } finally { for (const o of somem) o.visible = true; }
  };

  if (vestidos.has('mastro')) {
    const pano = panoDaBandeira({ textura: texturaBandeira(), luz: eletrica ? 0.55 : 0.16 });
    pano.malha.position.set(96, 53.2, -26.45); pano.malha.rotation.y = 0.5; root.add(pano.malha); relogios.push(pano); desfazer.push(pano.desfaz);
  }
  if (vestidos.has('pira')) { const chama = chamaDaPira(); chama.malha.position.set(80, 9.745, -3.42); root.add(chama.malha); relogios.push(chama); desfazer.push(chama.desfaz); }
  const captura = panosDeCaptura({ metal: kit.material('aluminio') }); relogios.push(captura); desfazer.push(captura.desfaz);

  /* Volume e peça dividem o mesmo plano em paredes inteiras: o volume recua no teste de profundidade e a peça ganha. */
  const recuados = new Map(), atras = (mat) => {
    if (!recuados.has(mat)) { const m = mat.clone(); m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey; Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 8 }); recuados.set(mat, m); desfazer.push(() => m.dispose()); }
    return recuados.get(mat);
  };
  return {
    vestidos, seguraTiro, captura, estatua: acervo.cenas.has('espera'), soTronco,
    materialDoVolume(nome, lugar) {
      const polido = nome === 'piso' && salas.pisoDo(lugar); if (polido) return { chave: `piso-${lugar}`, mat: polido, metros: 6 };
      if (nome === 'blindado') return salas.blindagem(lugar);
      const n = lugar === 'vias' || (lugar === 'espelhos-dagua' && nome === 'baixo') ? 'chao-guia' : PANO[nome]; const pano = n ? { chave: n, mat: n === 'chao-guia' ? chaoDe('guia') : atras(kit.material(n)), metros: METROS[n] } : null;
      return pano && noite ? noite.volume(lugar, pano) : pano;
    },
    /* Depois dos volumes: a luz assada entra em todo material já vestido. */
    assa() { if (acervo.volume) { ceu = assaCeu(root, acervo.volume); relogios.push(ceu); } },
    update(dt) { for (const r of relogios) r.update(dt); if (palco && !salas.pronta) fotografa(palco); },
    desfaz() { for (const f of desfazer.reverse()) f(); },
  };
}
