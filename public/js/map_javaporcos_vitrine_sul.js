import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function pintarPainel() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const fundo = ctx.createLinearGradient(0,0,0,256);
  fundo.addColorStop(0,'#1c1c15');
  fundo.addColorStop(1,'#64503a');
  ctx.fillStyle = fundo;
  ctx.fillRect(0,0,256,256);
  let seed = 0x9c32;
  const rand = () => ((seed = Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const paleta = [
    ['#b37828','#dca647','#8e5c27'], ['#687c43','#9b9b54','#5c6940'], ['#bb6833','#ba8750','#c59b48'],
  ];
  for (const [fila,y] of [74,146,224].entries()) {
    ctx.fillStyle = '#6b4c33'; ctx.fillRect(14,y,228,7);
    ctx.fillStyle = '#a77849'; ctx.fillRect(14,y,228,2);
    ctx.fillStyle = '#281e15'; ctx.fillRect(14,y+7,228,5);
    for (let i=0;i<3;i++) {
      const x = 17+i*77;
      ctx.fillStyle = fila===2 && i===2 ? '#39533a' : '#42301e';
      ctx.fillRect(x,y-26,67,24);
      const tons = paleta[(i+fila)%3];
      for (let j=0;j<21;j++) {
        const px=x+6+rand()*53, py=y-9-rand()*27, r=3+rand()*4;
        ctx.fillStyle=tons[j%tons.length];
        ctx.beginPath(); ctx.ellipse(px,py,r,r*.79,rand(),0,Math.PI*2); ctx.fill();
        ctx.fillStyle='#eed1a555';
        ctx.beginPath(); ctx.ellipse(px-r*.28,py-r*.29,r*.30,r*.13,-.37,0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle = '#805a38';
      ctx.fillRect(x,y-8,67,7);
    }
  }
  ctx.strokeStyle = '#e2d7b730';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(12,80); ctx.lineTo(99,0); ctx.moveTo(150,185); ctx.lineTo(256,72); ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function montarVitrineSul(root) {
  const x = -8.35, z = 27.45, y = 1.52;
  const partes = [];
  function peca(w,h,d,px,py,pz,hex) {
    const geo = new THREE.BoxGeometry(w,h,d).translate(px,py,pz);
    const uv = geo.attributes.uv;
    for (let i=0;i<uv.count;i++) uv.setXY(i,.012,.015);
    colorir(geo,hex);
    partes.push(geo);
  }
  const painel = new THREE.PlaneGeometry(1.49,1.39).rotateY(Math.PI/2).translate(x+.024,y-.01,z);
  colorir(painel,0xffffff);
  partes.push(painel);
  for (const s of [-1,1]) peca(.044,1.50,.057,x+.035,y,z+s*.772,0x704520);
  for (const h of [.755,2.266]) peca(.049,.058,1.60,x+.039,h,z,0x704520);
  peca(.058,.046,1.57,x+.041,.858,z,0x9a6f42);
  peca(.044,1.37,.034,x+.038,y,z,0x6f5134);
  peca(.072,.086,1.60,x+.039,2.244,z,0xd88e80);
  const geo = mergeGeometries(partes);
  partes.forEach(g=>g.dispose());
  const mat = new THREE.MeshStandardMaterial({name:'cidade-sul-vitrine-caixilho',vertexColors:true,roughness:.82});
  if (typeof document !== 'undefined') {
    mat.map = pintarPainel();
    mat.onBeforeCompile = shader => {
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #ifdef USE_MAP
        if(vMapUv.x>.02 || vMapUv.y>.02) diffuseColor *= texture2D(map,vMapUv);
        #endif`);
    };
  }
  const mesh = new THREE.Mesh(geo,mat);
  mesh.name = mat.name;
  mesh.userData.nonSolidSurface = true;
  mesh.receiveShadow = true;
  root.add(mesh);
}

function colorir(geo, hex) {
  const tons = new Float32Array(geo.attributes.position.count*3);
  const c = new THREE.Color(hex);
  for (let i=0;i<tons.length;i+=3) c.toArray(tons,i);
  geo.setAttribute('color',new THREE.BufferAttribute(tons,3));
}
