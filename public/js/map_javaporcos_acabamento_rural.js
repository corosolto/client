import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hasProp, placeProp } from './mapprops.js';
import { materiaisDaSacaria } from './map_javaporcos_sacaria_rural.js';

export const PNEUS_RACAO = 'pilha_pneus';
const rgb = hex => `vec3(${new THREE.Color(hex).toArray().map(n => n.toFixed(5)).join(',')})`;

const funcoes = `
float ruralHash(vec2 q) {
  vec3 p=fract(vec3(q.xyx)*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float ruralNoise(vec2 q) {
  vec2 i=floor(q), f=fract(q);
  f=f*f*(3.0-2.0*f);
  return mix(mix(ruralHash(i),ruralHash(i+vec2(1,0)),f.x),
             mix(ruralHash(i+vec2(0,1)),ruralHash(i+vec2(1,1)),f.x),f.y);
}
float faixaRural(float x,float a,float b,float borda) {
  return smoothstep(a,a+borda,x)*(1.0-smoothstep(b-borda,b,x));
}
`;

const paredeRacao = `
  vec2 q=vec2(p.x+p.z*.91,p.y);
  float grao=ruralNoise(q*34.0), manchas=ruralNoise(q*vec2(3.25,.78));
  float poeira=1.0-smoothstep(.20,1.02,p.y);
  float perto=1.0-smoothstep(1.0,2.6,abs(p.x+13.0));
  float perda=smoothstep(.58,.78,manchas)*poeira*(.48+.52*perto);
  vec3 cal=diffuseColor.rgb*(.93+.11*grao+.09*manchas-.13*perda);
  float frente=1.0-smoothstep(.09,.27,abs(p.z-7.81));
  float jambas=faixaRural(abs(p.x+13.0),1.348,1.49,.018)*faixaRural(p.y,.31,2.54,.06);
  float lintel=faixaRural(p.y,2.40,2.53,.022)*(1.0-smoothstep(1.43,1.51,abs(p.x+13.0)));
  float madeira=frente*max(jambas,lintel);
  vec3 batente=${rgb(0x684a2c)}*(.70+.38*ruralNoise(q*vec2(52.0,4.2))+.28*perda);
  diffuseColor.rgb=mix(cal,batente,madeira*.93);
  relevo=.0018*grao-.003*perda+.006*madeira;
`;

const paredeMercearia = `
  vec2 q=vec2(p.x+p.z*.93,p.y);
  float limite=faixaRural(p.z,4.92,5.70,.27);
  float barra=1.0-smoothstep(.68,.82,p.y+(ruralNoise(q*5.7)-.5)*.10);
  float umido=(1.0-smoothstep(.17,.61,p.y))*ruralNoise(q*vec2(3.2,1.5));
  float junta=1.0-smoothstep(.003,.018,abs(fract(q.y/.24)-.5)*.24);
  float grao=ruralNoise(q*49.0);
  vec3 cal=mix(${rgb(0xbca18c)},${rgb(0x8c4d39)},barra)*(.82+.25*grao-.29*umido-.13*junta);
  diffuseColor.rgb=mix(diffuseColor.rgb,cal,limite*.91);
  relevo=limite*(-.007*junta+.004*grao);
`;

// O nicho só abre quando o modelo foi carregado. O proxy da prateleira continua
// sustentando colisão e oclusão, e o fundo permanece atrás dos pneus.
const nichoDosPneus = `
  if (abs(p.x+16.30)<.40 && p.y>.33 && p.y<1.13 && p.z>13.96 && p.z<14.400) discard;
  float junta=1.0-smoothstep(.010,.027,abs(fract((p.y+.04)/.48)-.5));
  diffuseColor.rgb*=1.0-junta*.22;
`;

const cerca = `
  vec2 q=vec2(p.x+p.z*.64,p.y);
  float topo=smoothstep(.58,1.32,p.y);
  float pe=1.0-smoothstep(.08,.31,p.y);
  float veios=ruralNoise(q*vec2(26.0,3.2));
  float emenda=1.0-smoothstep(.019,.046,abs(fract((p.x-13.0)/2.0)-.5)*2.0);
  float prego=emenda*(1.0-smoothstep(.017,.039,abs(p.y-.72)));
  vec3 madeira=mix(${rgb(0x6a4e32)},${rgb(0xa18a58)},topo)*(.72+.42*veios-.25*pe);
  diffuseColor.rgb=mix(diffuseColor.rgb, mix(madeira,${rgb(0x53463a)},prego*.83),.9);
  relevo=.007*veios+.008*prego;
`;

function materialRural(base, nome, corpo) {
  const mat = base.clone();
  mat.name = nome;
  mat.userData.acabamentoDistrito = true;
  mat.customProgramCacheKey = () => nome;
  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 ruralWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nruralWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 ruralWorld;\n'+funcoes)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec3 p=ruralWorld;
        float relevo=0.0, rugosidade=roughnessFactor;
        ${corpo}
        roughnessFactor=rugosidade;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 ruralA=dFdx(-vViewPosition), ruralB=dFdy(-vViewPosition);
        vec3 ruralU=cross(ruralB,normal), ruralV=cross(normal,ruralA);
        float ruralDet=dot(ruralA,ruralU);
        float ruralX=dFdx(relevo), ruralY=dFdy(relevo);
        if (abs(ruralDet)>1e-7 && (abs(ruralX)+abs(ruralY))>1e-8)
          normal=normalize(abs(ruralDet)*normal-sign(ruralDet)*(ruralX*ruralU+ruralY*ruralV));`);
  };
  return mat;
}

export function materiaisDoDistrito(MAT) {
  const nicho = hasProp(PNEUS_RACAO) ? nichoDosPneus : '';
  return {
    racao: materialRural(MAT.rebocoLoja, 'distrito-cal-do-paiol', paredeRacao),
    mercearia: materialRural(MAT.rebocoLoja, 'distrito-barra-da-mercearia', paredeMercearia),
    chapa: MAT.fibrocimento,
    prateleira: nicho ? materialRural(MAT.madeira, 'distrito-prateleira-nicho-aberto', nicho) : MAT.madeira,
    sacaria: materiaisDaSacaria(),
    cerca: materialRural(MAT.madeira, 'distrito-madeira-do-curral', cerca),
  };
}

export function pneusNoPaiol(root) {
  const pneus = placeProp(PNEUS_RACAO,{x:-16.30,y:.33,z:13.88,targetH:.80,ry:.36});
  if (!pneus) return;
  pneus.name = 'distrito-pilha-pneus-do-paiol';
  pneus.traverse(m => {
    if (!m.isMesh) return;
    m.castShadow = false;
    m.material = m.material.clone();
    m.material.name = 'distrito-borracha-em-po';
    m.material.color.lerp(new THREE.Color(0x948573),.16);
    m.material.roughness = .95;
    m.userData.nonSolidSurface = true;
  });
  root.add(pneus);
}

export function capimDosOmbros(root, campo, base) {
  const cartoes = [0,Math.PI/3,2*Math.PI/3].map(angulo=>
    new THREE.PlaneGeometry(1,1).translate(0,.5,0).rotateY(angulo));
  const geo=mergeGeometries(cartoes);
  for (const parte of cartoes) parte.dispose();
  if (!geo) return;
  const normal=geo.attributes.normal;
  for (let i=0;i<normal.count;i++) normal.setXYZ(i,0,1,0);
  const pontos = [
    [.10,16.43], [.34,16.56], [-.02,16.79], [.28,16.93],
    [.67,18.05], [.55,18.32], [.42,18.48],
    [8.82,14.51], [9.06,14.56], [8.93,14.79], [9.42,15.33],
    [10.33,13.07], [10.12,12.99], [10.62,13.21],
    [16.10,13.03], [16.39,13.16], [16.55,13.34],
    [12.78,19.55], [13.04,19.71], [13.18,19.92], [15.39,19.63],
    [8.68,19.04], [8.87,19.21], [9.31,18.86],
  ];
  pontos.push(
    [.50,22.0,.62],[.95,22.3,.46],[.55,23.0,.78],[-.20,24.09,.49],
    [8.98,22.45,.64],[9.36,22.67,.51],[9.38,23.41,.84],[10.27,23.49,.62],
    [24.84,6.51,.63],[25.31,6.86,.50],[28.51,6.35,.76],[28.88,6.81,.59],
    [29.81,13.75,.71],[30.06,14.18,.54],[31.91,13.43,.68],[32.35,13.77,.57],
    [1.32,34.19,1.05],[1.84,34.58,.82],[2.30,34.62,.68],
    [8.52,35.04,.81],[8.95,35.38,1.12],[9.69,35.48,.76],
    [-2.57,34.72,.66],[-2.08,34.75,.91],[-1.60,35.10,.70],
  );
  const mat=base.clone();
  mat.name='distrito-capim-de-rodagem';
  mat.onBeforeCompile=base.onBeforeCompile;
  mat.customProgramCacheKey=base.customProgramCacheKey;
  const lote=new THREE.InstancedMesh(geo,mat,pontos.length);
  lote.name='distrito-capim-baixo-dos-ombros';
  lote.receiveShadow=true;
  lote.userData.nonSolidSurface=true;
  const pose=new THREE.Object3D();
  const tons=[0xbea36c,0xa79750,0x93965e].map(c=>new THREE.Color(c).multiplyScalar(1.45));
  pontos.forEach(([x,z,h],i)=>{
    const porta = i>=17&&i<=20;
    const largura=(h ? .56 : .31)+.09*(i%4);
    pose.position.set(x,campo.amostra(x,z)-.012,z);
    pose.scale.set(largura,h ?? ((porta?.28:.12)+.025*(i%4)),largura);
    pose.rotation.y=i*2.399963;
    pose.updateMatrix();
    lote.setMatrixAt(i,pose.matrix);
    lote.setColorAt(i,tons[i%tons.length]);
  });
  lote.computeBoundingSphere();
  root.add(lote);
}
