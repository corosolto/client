/*
 * Sonda de raycast do mundo de Distrito Rural. As origens e os alvos ficam no
 * mapa virtual, em torno das malhas de ração. Mede contato com a superfície
 * visível e a primeira interseção da lista que o jogo usa em _consultarTiro.
 */
export function sondarSacaria(game, THREE, visivel, mutante = false) {
  const { world } = game;
  if (game._mapId !== 'distrito_rural') throw Error('A sonda exige Distrito Rural.');
  world.root.updateMatrixWorld(true);
  const censo = { total: world.occluders.length, visiveis: world.occluders.filter(visivel).length };
  const raios = [];
  const caixasSemTextura = [];
  const ray = new THREE.Raycaster();
  for (const id of ['alimento-rural-7', 'saque-racao']) {
    const alvo = world.foodMesh?.(id);
    if (!alvo) throw Error(`Alvo ausente: ${id}`);
    alvo.traverse(o => {
      if (o.isMesh && o.geometry.type === 'BoxGeometry' && !o.material.map) {
        const { width, height, depth } = o.geometry.parameters;
        const { x, y, z } = o.getWorldScale(new THREE.Vector3());
        caixasSemTextura.push({ id, estado: o.parent.name, visivel: visivel(o),
          area: 2 * (width*x*height*y + width*x*depth*z + height*y*depth*z) });
      }
    });
    const inteiro = alvo.getObjectByName('inteiro');
    const forma = [];
    inteiro?.traverse(o => { if (o.isMesh && visivel(o)) forma.push(o); });
    if (!forma.length) throw Error(`Alvo sem superfície visível: ${id}`);
    const caixa = new THREE.Box3();
    for (const o of forma) caixa.expandByObject(o, true);
    const centro = caixa.getCenter(new THREE.Vector3());
    const tamanho = caixa.getSize(new THREE.Vector3());
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      for (const u of [-.3, 0, .3]) for (const altura of [.25, .5, .75]) {
        const amostra = centro.clone().add(new THREE.Vector3(u*tamanho.x*dz,
          (altura - .5)*tamanho.y, -u*tamanho.z*dx));
        const origem = amostra.clone().add(new THREE.Vector3(2*dx, 1, 2*dz));
        const direcao = amostra.clone().sub(origem).normalize();
        ray.set(origem, direcao);
        ray.far = 4;
        const vis = ray.intersectObjects(forma, false)[0];
        if (!vis) continue;
        game.ray.set(origem, direcao);
        game.ray.far = ray.far;
        const lista = mutante ? world.occluders.filter(o => o.userData.foodId !== id && !forma.includes(o))
          : world.occluders;
        const impactos = game.ray.intersectObjects(lista, false);
        const classificar = impacto => {
          const eAlvo = impacto?.object.userData.foodId === id || forma.includes(impacto?.object);
          const bloqueadoAntes = impacto && !eAlvo && impacto.distance < vis.distance - .001;
          return eAlvo ? 'alvo' : bloqueadoAntes ? 'anteparo' : 'atravessa';
        };
        const impacto = impactos[0];
        const registrado = impactos.find(hit => visivel(hit.object));
        raios.push({ id, lado: [dx, dz], u, altura,
          resultado: classificar(impacto), somenteVisivel: classificar(registrado),
          visual: +vis.distance.toFixed(5),
          real: impacto ? +impacto.distance.toFixed(5) : null,
          materialVisivel: impacto ? visivel(impacto.object) : null,
          superficie: impacto ? (impacto.object.userData.foodId || impacto.object.name || impacto.object.type) : null });
      }
    }
  }
  const resumir = chave => {
    const resumo = {};
    for (const amostra of raios) {
      const linha = resumo[amostra.id] ??= { alvo: 0, anteparo: 0, atravessa: 0 };
      linha[amostra[chave]]++;
    }
    return resumo;
  };
  const resumo = resumir('resultado');
  if (Object.keys(resumo).length !== 2) throw Error('A sonda perdeu um dos alvos.');
  return { censo, resumo, seFiltrasse: resumir('somenteVisivel'), caixasSemTextura, raios };
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  const { bootGame, initTextures, THREE } = await import('./harness.mjs');
  const { isVisibleShotObject } = await import('../../public/js/shot_surfaces.js');
  const game = bootGame('distrito_rural', { textures: initTextures(), seed: 77, bots: 0 });
  if (process.argv.includes('--mutante=proxy-antigo')) {
    const { montaLaminasAntigas } = await import('./distrito-pilha-check.mjs');
    const id = 'alimento-rural-7';
    const grupo = game.world.foodMesh(id)?.getObjectByName('inteiro');
    const atuais = game.world.occluders.filter(o => o.userData.foodId === id);
    const figura = grupo?.getObjectByName('distrito-sacos-de-racao');
    if (atuais.length !== 1 || atuais[0] !== figura) throw Error('O oclusor da pilha visível não foi encontrado.');
    const anteriores = montaLaminasAntigas(grupo, THREE, new THREE.MeshBasicMaterial({visible:false}));
    for (const proxy of anteriores) proxy.userData.foodId = id;
    game.world.occluders = game.world.occluders.filter(o => !atuais.includes(o)).concat(anteriores);
  }
  const dados = sondarSacaria(game, THREE, isVisibleShotObject, process.argv.includes('--mutante=sem-sacaria'));
  const divergiram = dados.raios.filter(r => r.resultado !== 'alvo' || !r.materialVisivel ||
    Math.abs(r.real - r.visual) > .001);
  console.log(JSON.stringify({ ...dados, divergiram: divergiram.length }, null, 2));
  process.exitCode = divergiram.length ? 1 : 0;
}
