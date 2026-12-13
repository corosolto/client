import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tons = [0xd4b68a,0xb98b62,0xbbac82,0xdbbc8f,0xb19672,0xd1ad7f].map(c=>new THREE.Color(c));
const faixa = [0x52654e,0x806244,0x6d7847].map(c=>new THREE.Color(c));
const col = new THREE.Color();

function sacoDeRacao(w,h,d,i,perfil=.49) {
  const geo = new THREE.SphereGeometry(1,12,8);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const cores = new Float32Array(pos.count*3);
  for (let k=0;k<pos.count;k++) {
    const x=pos.getX(k), y=pos.getY(k), z=pos.getZ(k);
    // Pontas encolhidas, corpo cheio e costura curta no terço externo.
    const denso = 1-.11*Math.pow(Math.abs(x),3);
    const cheio = 1 + .044*Math.sin(z*12+x*9+i) + .032*Math.cos(x*16-y*8);
    const quadrar = v => Math.sign(v)*Math.pow(Math.abs(v),perfil);
    pos.setXYZ(k,quadrar(x)*w*.493,Math.max(-.999,Math.min(.999,quadrar(y)*cheio*denso))*h*.5,
      quadrar(z)*d*.48*cheio*denso);
    const selagem = Math.abs(x)>.85, rotulo = x>-.34 && x<.07 && y>-.72;
    const trama = .90+.13*Math.cos(uv.getX(k)*204+x*3)*Math.cos(uv.getY(k)*138+z*2);
    col.copy(tons[i%tons.length]);
    if (rotulo) col.lerp(faixa[i%faixa.length],.68);
    if (selagem) col.lerp(faixa[i%faixa.length],.43);
    col.multiplyScalar(trama).toArray(cores,k*3);
  }
  geo.setAttribute('color',new THREE.BufferAttribute(cores,3));
  geo.computeVertexNormals();
  return geo;
}

function panoDeRacao() {
  if(typeof document==='undefined') return null;
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=256;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  ctx.fillStyle='#efe5cc';
  ctx.fillRect(0,0,512,256);
  for(let x=0;x<512;x+=5){
    ctx.fillStyle=x%15===0?'rgba(122,99,68,.10)':'rgba(255,251,224,.13)';
    ctx.fillRect(x,0,1,256);
  }
  for(const x of [126,382]){
    ctx.fillStyle='#aaa486';
    ctx.fillRect(x-53,104,106,38);
    ctx.strokeStyle='#696e49';
    ctx.lineWidth=2;
    ctx.strokeRect(x-53,104,106,38);
    ctx.fillStyle='#5b613d';
    ctx.font='bold 22px sans-serif';
    ctx.textAlign='center';
    ctx.fillText('RAÇÃO',x,130);
  }
  ctx.strokeStyle='#9a886a';
  ctx.setLineDash([5,3]);
  ctx.beginPath();
  ctx.moveTo(0,176); ctx.lineTo(512,176);
  ctx.stroke();
  const pano=new THREE.CanvasTexture(canvas);
  pano.colorSpace=THREE.SRGBColorSpace;
  pano.name='distrito-estampa-de-juta';
  // A sacaria é vista de raspão. Quatro é o piso de TEXEL4 também em baixa.
  pano.anisotropy=4;
  return pano;
}

export function materiaisDaSacaria() {
  const pano=panoDeRacao();
  const tecido=new THREE.MeshStandardMaterial({map:pano,vertexColors:true,roughness:1});
  tecido.name='distrito-juta-e-faixa-pintada';
  const proxy=new THREE.MeshBasicMaterial({visible:false});
  proxy.name='distrito-proxy-oclusao-da-sacaria';
  return {tecido,proxy,pano};
}

// A pilha inteira compartilha as dimensões das quatro caixas de raio e dos quatro sacos.
const pilhaEstrada = [
  {w:.70,h:.85,d:.38,x:-.08,y:.44,z:-.19,ry:.24},
  {w:.65,h:.88,d:.37,x:.01,y:.45,z:.19,ry:-.23},
  {w:.57,h:.69,d:.33,x:-.17,y:1.12,z:.01,ry:.77},
  {w:.54,h:.66,d:.34,x:.17,y:1.10,z:.08,ry:-.68},
];

export function vestirSacaria(grupo, materiais) {
  const sacos = grupo.children.filter(o=>o.isMesh && o.geometry.type==='BoxGeometry');
  const naEstrada = grupo.name==='inteiro' && grupo.parent?.userData.foodId==='alimento-rural-7';
  const partes = naEstrada
    ? pilhaEstrada.map(({w,h,d,x,y,z,ry},i)=>sacoDeRacao(w,h,d,i,.72).rotateY(ry).translate(x,y,z))
    : sacos.map((o,i)=>{
      const {width,height,depth}=o.geometry.parameters;
      o.updateMatrix();
      return sacoDeRacao(width,height,depth,i).applyMatrix4(o.matrix).translate(0,-i*.005,0);
    });
  const geo = mergeGeometries(partes);
  partes.forEach(g=>g.dispose());
  if (!geo) return sacos;
  const caixas = naEstrada ? pilhaEstrada.map(({w,h,d,x,y,z,ry}) => {
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), materiais.proxy);
    caixa.position.set(x,y,z);
    caixa.rotation.y = ry;
    grupo.add(caixa);
    return caixa;
  }) : sacos;
  if (naEstrada) {
    grupo.remove(...sacos);
    for (const {geometry} of sacos) geometry.dispose();
  } else {
    for (const caixa of caixas) {
      caixa.material = materiais.proxy;
      caixa.castShadow = false;
    }
  }
  const figura=new THREE.Mesh(geo,materiais.tecido);
  figura.name='distrito-sacos-de-racao';
  figura.castShadow=true;
  figura.receiveShadow=true;
  figura.userData.nonSolidSurface=true;
  grupo.add(figura);
  return caixas;
}
