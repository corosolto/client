/*
 * Pilha d04-alimento-estrada: a escala vem do colisor original, 0,25 m.
 * O juízo de 13/12/2026, dados/pilha.json (gauntlet-javaporco-cd-r3),
 * mediu 0,242 m em quatro volumes apoiados e reprovou a leitura em seis lâminas.
 */
export function medirPilha(game, THREE, visivel) {
  const pai = game.world.foodMesh('alimento-rural-7');
  const inteiro = pai?.getObjectByName('inteiro');
  if (!inteiro) throw Error('Pilha da estrada ausente.');
  inteiro.updateWorldMatrix(true, true);
  const solidos = [];
  inteiro.traverse(o => {
    if (!o.isMesh || !visivel(o)) return;
    const g = o.geometry, p = g.attributes.position;
    const pai = Array.from({length:p.count}, (_, i) => i);
    const raiz = i => {
      while (i !== pai[i]) {
        pai[i] = pai[pai[i]];
        i = pai[i];
      }
      return i;
    };
    const unir = (a,b) => { pai[raiz(a)] = raiz(b); };
    const iguais = new Map(), pos = new THREE.Vector3();
    for (let i=0; i<p.count; i++) {
      pos.fromBufferAttribute(p,i);
      const chave = pos.toArray().map(n => Math.round(n * 1e5)).join(',');
      if (iguais.has(chave)) unir(i, iguais.get(chave));
      else iguais.set(chave,i);
    }
    const indice = i => g.index ? g.index.getX(i) : i;
    const n = g.index?.count ?? p.count;
    for (let i=0; i<n; i+=3) {
      unir(indice(i), indice(i+1));
      unir(indice(i), indice(i+2));
    }
    const caixas = new Map();
    for (let i=0; i<p.count; i++) {
      const identificador = raiz(i);
      if (!caixas.has(identificador)) caixas.set(identificador,new THREE.Box3());
      caixas.get(identificador).expandByPoint(pos.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld));
    }
    solidos.push(...caixas.values());
  });
  const piso = pai.getWorldPosition(new THREE.Vector3()).y;
  const volumes = solidos.map(b => ({
    base: b.min.y - piso, topo: b.max.y - piso,
    altura: b.max.y - b.min.y, largura: Math.max(b.max.x - b.min.x, b.max.z - b.min.z),
  }));
  if (!volumes.length) throw Error('Pilha sem malhas visíveis.');
  return {
    volumes, altura: Math.max(...volumes.map(b => b.topo)) - Math.max(0, Math.min(...volumes.map(b => b.base))),
    apoiados: volumes.filter(b => b.base <= .025).length,
  };
}

export function aferirPilha(medida) {
  return medida.volumes.length === 4 && medida.apoiados >= 2 &&
    medida.altura >= .22 && medida.altura <= .26;
}

export function montaLaminasAntigas(grupo, THREE, material) {
  return Array.from({length:6}, (_, i) => {
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(.8,.25,.45), material);
    caixa.position.set((i % 2)*.12,.13+i*.25,0);
    caixa.rotation.y = i*.18;
    grupo.add(caixa);
    return caixa;
  });
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  const { bootGame, initTextures, THREE } = await import('./harness.mjs');
  const { isVisibleShotObject } = await import('../../public/js/shot_surfaces.js');
  const g = bootGame('distrito_rural', { textures: initTextures(), seed:77, bots:0 });
  if (process.argv.includes('--mutante=laminas')) {
    const grupo = g.world.foodMesh('alimento-rural-7').getObjectByName('inteiro');
    const sacos = grupo.getObjectByName('distrito-sacos-de-racao');
    if (!sacos) throw Error('Mutação não aplicada à malha da pilha.');
    grupo.remove(sacos);
    montaLaminasAntigas(grupo, THREE, new THREE.MeshBasicMaterial());
  }
  const medidas = medirPilha(g, THREE, isVisibleShotObject);
  const passou = aferirPilha(medidas);
  console.log(JSON.stringify({ ...medidas, passou }));
  if (!passou) process.exitCode = 1;
}
