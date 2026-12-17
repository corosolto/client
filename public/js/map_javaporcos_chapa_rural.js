import * as THREE from 'three';

export function coberturaDoPaiol(largura, fundo, altura, material, madeira) {
  const a = Math.max(largura, fundo) * .76 * Math.SQRT1_2;
  const vertices = [], uv = [], indices = [];
  const face = (pontos, forro = false) => {
    const inicio = vertices.length / 3;
    for (const [x,y,z] of pontos) {
      vertices.push(x,y,z);
      uv.push(...(forro ? [x/1.2,z/1.2] : [(x+a)/(2*a),(z+a+y)/(2*a)]));
    }
    indices.push(inicio,inicio+1,inicio+2);
    if (pontos.length === 4) indices.push(inicio,inicio+2,inicio+3);
  };
  face([[-a,0,-a],[-a,0,a],[0,altura,a],[0,altura,-a]]);
  face([[0,altura,-a],[0,altura,a],[a,0,a],[a,0,-a]]);
  face([[-a,0,-a],[0,altura,-a],[a,0,-a]]);
  face([[-a,0,a],[a,0,a],[0,altura,a]]);
  const inicioForro = indices.length;
  face([[-a,0,-a],[a,0,-a],[a,0,a],[-a,0,a]],true);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.addGroup(0,inicioForro,0);
  geo.addGroup(inicioForro,indices.length-inicioForro,1);
  const mesh = new THREE.Mesh(geo,[material,madeira]);
  mesh.name = 'distrito-chapa-duas-aguas';
  return mesh;
}
