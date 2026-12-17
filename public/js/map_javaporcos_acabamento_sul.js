import * as THREE from 'three';
import { montarVitrineSul } from './map_javaporcos_vitrine_sul.js';

const cor = hex => `vec3(${new THREE.Color(hex).toArray().map(n => n.toFixed(5)).join(',')})`;
const funcoes = `
float cidadeHash(vec2 q){
  vec3 p=fract(vec3(q.xyx)*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float cidadeNoise(vec2 q){
  vec2 i=floor(q), f=fract(q);
  f=f*f*(3.0-2.0*f);
  return mix(mix(cidadeHash(i),cidadeHash(i+vec2(1,0)),f.x),
             mix(cidadeHash(i+vec2(0,1)),cidadeHash(i+1.0),f.x),f.y);
}
float cidadeMarca(vec2 q, vec2 c, vec2 r){
  vec2 d=abs((q-c)/r);
  float e=max(d.x*.85+d.y*.26,d.y*.89+d.x*.14);
  return 1.0-smoothstep(.78,1.05,e+(cidadeNoise(q*8.0)-.5)*.115);
}
float cidadeEntorno(vec2 p){
  return max(1.0-smoothstep(.47,.75,length(p-vec2(3.4,18.1))),
             1.0-smoothstep(.47,.75,length(p-vec2(8.4,33.1))));
}
`;

const asfalto = `
  if (p.z>18.0 && p.z<36.01 && abs(p.x)<6.01) {
    vec2 q=p.xz;
    float limite=smoothstep(18.0,19.5,p.z);
    float remendo=max(cidadeMarca(q,vec2(-.92,24.8),vec2(.58,.78)),
      max(cidadeMarca(q,vec2(2.95,29.3),vec2(.47,.94)),cidadeMarca(q,vec2(.84,34.65),vec2(.61,.76))));
    float borda=smoothstep(5.43,5.93,abs(p.x))*smoothstep(27.5,35.8,p.z);
    float sarjeta=smoothstep(5.68,5.74,abs(p.x))*smoothstep(29.0,29.8,p.z);
    float material=clamp(remendo*.96+borda*.25+cidadeEntorno(q)*.24,0.0,.90)*limite;
    float grao=cidadeNoise(q*61.0);
    vec3 novo=mix(${cor(0x454246)},${cor(0x5e5552)},grao);
    novo=mix(novo,${cor(0x7d6854)},borda*.5);
    novo*=1.0-.17*remendo+ .08*grao;
    diffuseColor.rgb=mix(diffuseColor.rgb,novo,material)*(1.0-sarjeta*.23);
    cRug=mix(cRug,.96,material*.46);
    cRel=limite*(remendo*.004+borda*grao*.002);
  }
`;

const calcada = `
  if (p.z>29.0 && p.z<36.08 && abs(p.x)>5.89 && abs(p.x)<8.05) {
    float x=abs(p.x);
    float w=smoothstep(29.0,29.8,p.z);
    float sarjeta=(1.0-smoothstep(6.11,6.34,x))*smoothstep(32.8,35.7,p.z);
    diffuseColor.rgb*=1.0-sarjeta*.25*w;
    vec2 g=abs(vec2(x-6.105,p.z-35.49));
    float marco=1.0-smoothstep(.94,1.05,max(g.x/.145,g.y/.255));
    float grelha=1.0-smoothstep(.93,1.05,max(g.x/.117,g.y/.218));
    float fenda=(1.0-smoothstep(.20,.30,abs(fract((p.z-35.49)/.077)-.5)))
      *(1.0-smoothstep(.085,.102,g.x));
    float topo=1.0-smoothstep(.018,.035,abs(fract((p.z-35.49)/.077)-.15));
    vec3 ferro=mix(${cor(0x413b32)},${cor(0x827362)},topo*.77);
    vec3 dreno=mix(${cor(0x776b5e)},mix(ferro,${cor(0x27241f)},fenda*.91),grelha);
    diffuseColor.rgb=mix(diffuseColor.rgb,dreno,marco*.93);
    cRug=mix(cRug,.98,w*.55);
    cFosco=smoothstep(29.6,32.8,p.z);
  }
`;

// A casa oeste conserva reboco azul, tijolo e barra de origem em todas as faces.
const fachada = `
  if (p.x>8.59 && p.x<11.15 && p.z>24.12 && p.z<31.11 && p.y>-.06 && p.y<6.36) {
    vec2 q=vec2(p.z+p.x*.72,p.y);
    float limite=smoothstep(24.12,24.48,p.z)*(1.0-smoothstep(30.78,31.11,p.z));
    float barra=1.0-smoothstep(1.005,1.072,p.y);
    float cal=cidadeNoise(q*6.5);
    float gota=cidadeNoise(vec2(q.x*4.1,q.y*.72));
    float respingo=(1.0-smoothstep(.15,.83,p.y))*smoothstep(.38,.84,gota);
    vec3 tinta=mix(${cor(0x778588)},${cor(0x69493b)},barra)*(.78+.22*cal+.20*gota-.31*respingo);
    float quebra=max(cidadeMarca(vec2(p.z,p.y),vec2(25.52,1.18),vec2(.28,.26)),
      max(cidadeMarca(vec2(p.z,p.y),vec2(29.47,2.23),vec2(.25,.22)),
         cidadeMarca(vec2(p.z,p.y),vec2(30.85,.49),vec2(.19,.21))));
    float fiada=floor(q.y/.093);
    vec2 tij=vec2((q.x+.115*mod(fiada,2.0))/.23,q.y/.093);
    vec2 f=fract(tij);
    float juntaT=1.0-smoothstep(.003,.011,min(min(f.x,1.0-f.x)*.23,min(f.y,1.0-f.y)*.093));
    vec3 tijolo=mix(${cor(0x6e4937)}*(.79+.41*cidadeHash(floor(tij))),${cor(0x827063)},juntaT*.85);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(tinta,tijolo,quebra),limite*.92);
    cRel=limite*(cal*.003-quebra*(.009+juntaT*.005));
    cRug=mix(cRug,.91,limite*.80);
  }
`;

const telha = `
  if (abs(p.x)>7.8 && abs(p.x)<13.0 && p.z>23.6 && p.z<31.1 && p.y>2.65) {
    float u=fract(p.z/.18);
    float v=fract(p.x/.40);
    float canal=.5+.5*cos(u*6.283185);
    float sobrepoe=smoothstep(.025,.16,v);
    diffuseColor.rgb=mix(diffuseColor.rgb,${cor(0x905837)}*(.59+.47*canal)*(.69+.31*sobrepoe),.44);
    cRel=(canal*.007+sobrepoe*.004);
  }
`;

const anel = `
  if (p.z>31.5 && p.z<40.02 && abs(p.x)<11.02) {
    float oeste=1.0-smoothstep(.42,.81,abs(p.z-(34.35+abs(p.x)*.16)));
    float leste=1.0-smoothstep(.43,.81,abs(p.z-(35.13+p.x*.195)));
    float w=smoothstep(1.85,4.0,abs(p.x))*(1.0-smoothstep(10.55,11.0,abs(p.x)));
    float faixa=(p.x<0.0?oeste:leste)*w;
    float e=cidadeNoise(p.xz*2.7);
    float gr=cidadeNoise(p.xz*36.0);
    float trilho=.5+.5*cos((p.z*2.8+abs(p.x)*.25+e*.6)*6.283185);
    vec3 destino=mix(${cor(0x8a6244)},${cor(0xa48b57)},smoothstep(-2.0,4.0,p.x))*(.64+.24*e+.23*gr);
    destino*=1.0-.065*smoothstep(.53,1.0,trilho);
    float contato=cidadeEntorno(p.xz);
    float mato=smoothstep(36.1,38.2,p.z)*(1.0-smoothstep(39.45,39.99,p.z))*smoothstep(3.2,5.5,abs(p.x));
    diffuseColor.rgb=mix(diffuseColor.rgb,destino,faixa*.79);
    diffuseColor.rgb=mix(diffuseColor.rgb,${cor(0x51543a)}*(.65+.54*e),mato*.43);
    diffuseColor.rgb*=1.0-contato*.19;
    cFosco=smoothstep(31.5,33.3,p.z)*(1.0-smoothstep(38.4,40.02,p.z))
      *smoothstep(2.4,4.0,abs(p.x))*(1.0-smoothstep(10.55,11.02,abs(p.x)));
  }
`;

const poste = `
  if (abs(abs(p.x)-7.55)<.24 && p.z>18.75 && p.z<31.25 && p.y<2.10) {
    float mancha=cidadeNoise(vec2(p.x*11.0+p.z*6.0,p.y*3.4));
    float sujo=(1.0-smoothstep(.22,1.65,p.y))*(.19+.45*mancha);
    diffuseColor.rgb=mix(diffuseColor.rgb,${cor(0x716864)}*(.72+.35*mancha),.38+sujo*.46);
    diffuseColor.rgb*=1.0-sujo*.35;
    cRug=mix(cRug,.95,sujo);
  }
`;

const cabo = `
  if (abs(abs(p.x)-7.55)<.37 && p.z>19.0 && p.z<31.0 && p.y>5.0) {
    diffuseColor.rgb=mix(diffuseColor.rgb,${cor(0x3e3a34)},.36);
    cRug=.79;
  }
`;

const lataria = `
  if (p.z>19.6 && p.z<32.3 && abs(p.x)>3.75 && abs(p.x)<6.1 && p.y<1.53) {
    float corrosao=(1.0-smoothstep(.37,.84,p.y))*smoothstep(.40,.81,cidadeNoise(vec2(p.z*12.0,p.y*13.0)));
    float polvo=cidadeNoise(p.xz*16.0)*.17;
    vec3 tinta=mix(diffuseColor.rgb,${cor(0x6d332b)},.24);
    diffuseColor.rgb=mix(tinta,${cor(0x624437)},clamp(corrosao*.88+polvo,0.0,.91));
    cRug=mix(cRug,.91,clamp(corrosao+polvo,0.0,1.0));
  }
`;

const lixoPerimetro = `
  float granulo=cidadeNoise(p.xy*15.0+p.z);
  float tampa=smoothstep(.82,.87,p.y);
  float base=smoothstep(.08,.22,p.y);
  float friso=1.0-smoothstep(.009,.032,abs(p.y-.755));
  vec3 corpo=${cor(0x465636)}*(.73+.24*base+.18*granulo);
  vec3 tampaFosca=mix(${cor(0x85975c)},${cor(0xafa69b)},friso*.60);
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(corpo,tampaFosca,tampa),.69);
  cRug=.98;
`;

const acabamentos = {asfalto, calcada, fachada, telha, anel, poste, cabo, lataria, lixoPerimetro};
const chaves = {
  asfalto:['asfalto'], calcada:['calcada'], fachada:['reboco','rebocoDesc','rebocoIgreja','rebocoLoja','bloco','barra','cimento'],
  telha:['telha'], anel:['terra','gramaCidade','pasto'], poste:['poste'],
};

export function identificarMateriaisSul(MAT) {
  // A marca é carregada pelos clones de AO, de piso e pelos lotes estáticos.
  for (const [acabamento, familias] of Object.entries(chaves)) {
    for (const nome of familias) {
      for (const mat of [MAT[nome]].flat()) mat.userData.acabamentoSul = acabamento;
    }
  }
}

function chapaDaAvenida(intensidade) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const imagem = ctx.createImageData(256, 128);
  const tom = [39, 39, 53];
  let seed = 0x71a1;
  const sorteio = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const grade = Float32Array.from({ length: 33 * 33 }, sorteio);
  const ler = (x, y) => grade[y * 33 + x];
  const misturar = (a, b, t) => a + (b - a) * t;
  const ruido = (x, y, escala) => {
    const u = x / escala, v = y / escala, i = Math.floor(u), j = Math.floor(v);
    const fx = u - i, fy = v - j;
    return misturar(misturar(ler(i, j), ler(i + 1, j), fx),
      misturar(ler(i, j + 1), ler(i + 1, j + 1), fx), fy);
  };
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
    const u = x % 128;
    const tampa = x >= 128;
    const largo = ruido(u, y, 17) - .5;
    const grao = ruido(u, y, 4) - .5;
    const desgaste = Math.max(0, ruido(u, y, 9) * .54 + largo - .32);
    const margem = Math.min(u, 127 - u);
    const moldura = Math.min(margem, y, 127 - y);
    const perfil = Math.min(1, margem / 10);
    const vinco = (centro, largura) => Math.max(0, 1 - Math.abs(y - centro) / largura);
    const frisos = tampa
      ? 20 * (vinco(24, 3) + vinco(48, 3) + vinco(72, 3) + vinco(96, 3)) * perfil
      : (29 * (vinco(19, 3) + vinco(109, 3)) - 13 * (vinco(22, 3) + vinco(112, 3))) * perfil;
    const escorrido = Math.pow(Math.max(0, ruido(u, y * .48, 5) - .51), 2) * 55;
    const relevo = frisos + 7 * Number(moldura === 4) - 5 * Number(moldura < 3);
    const claro = 29 * grao + 8 * largo + escorrido + relevo + 13 * (sorteio() - .5);
    const i = (256 * y + x) * 4;
    imagem.data[i] = tom[0] + intensidade * (claro + 13 * desgaste);
    imagem.data[i + 1] = tom[1] + intensidade * (claro + 5 * desgaste);
    imagem.data[i + 2] = tom[2] + intensidade * (claro - 2 * desgaste);
    imagem.data[i + 3] = 255;
  }
  ctx.putImageData(imagem, 0, 0);
  const mapa = new THREE.CanvasTexture(canvas);
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.name = 'cidade-lixeira-avenida:chapa-pintada';
  return mapa;
}

function aplicarChapa(node, mapa, tombada) {
  const uv = node.geometry.attributes.uv;
  const normal = node.geometry.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const tampa = (tombada ? normal.getX(i) : normal.getY(i)) > .5;
    const lateral = tombada && Math.abs(normal.getX(i)) < .5;
    const u = lateral ? uv.getY(i) : uv.getX(i);
    const v = lateral ? uv.getX(i) : uv.getY(i);
    uv.setXY(i, (u * 122 + (tampa ? 131 : 3)) / 256, v);
  }
  node.material.map = mapa;
  node.material.normalMap = null;
  node.material.roughnessMap = null;
}

export function diferenciarAlvoSul(grupo, avenida, recipiente) {
  if (!avenida) {
    grupo.traverse(node => {
      if (!node.isMesh || node.material !== recipiente) return;
      node.material = node.material.clone();
      node.material.userData.acabamentoSul = 'lixoPerimetro';
    });
    return [];
  }
  const chapas = [];
  for (const [estado, intensidade] of [['inteiro', 1], ['revirado', .69]]) {
    const alvo = grupo.getObjectByName(estado);
    if (!alvo) {
      console.warn(`[javaporcos] Chapa da avenida: grupo ${grupo.name || '(sem nome)'} sem estado ${estado}.`);
      continue;
    }
    const mapa = chapaDaAvenida(intensidade);
    if (!mapa) continue;
    alvo.traverse(node => {
      if (!node.isMesh || node.material !== recipiente) return;
      node.material = node.material.clone();
      aplicarChapa(node, mapa, estado === 'revirado');
    });
    chapas.push(mapa);
  }
  return chapas;
}

const materiaisAcabados = new WeakSet();

function acabamento(mat, chave) {
  // Os lotes de sucata podem usar o mesmo material no menu e em partidas posteriores.
  if (materiaisAcabados.has(mat)) return;
  materiaisAcabados.add(mat);
  const antes = mat.onBeforeCompile, programa = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => `${programa}:cidade-sul-${chave}`;
  mat.onBeforeCompile = function (shader, renderer) {
    antes.call(this,shader,renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 cidadeWorld;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 cidadeP=vec4(transformed,1.0);
        #ifdef USE_INSTANCING
          cidadeP=instanceMatrix*cidadeP;
        #endif
        cidadeWorld=(modelMatrix*cidadeP).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>',`#include <common>\nvarying vec3 cidadeWorld;\n${funcoes}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=cidadeWorld;
        float cRel=0.0, cRug=-1.0, cFosco=0.0;
        ${acabamentos[chave]}`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        if (cRug>=0.0) roughnessFactor=mix(roughnessFactor,cRug,.63);
        roughnessFactor=mix(roughnessFactor,1.0,cFosco);`)
      .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
        material.specularColor *= 1.0-cFosco*.96;
        material.specularF90 *= 1.0-cFosco*.96;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(mix(normal,nonPerturbedNormal,cFosco*.75));
        vec3 ca=dFdx(-vViewPosition), cb=dFdy(-vViewPosition);
        vec3 cr=cross(cb,normal), cs=cross(normal,ca);
        float cd=dot(ca,cr);
        float relevoX=dFdx(cRel), relevoY=dFdy(cRel);
        if (abs(cd)>.0000001 && (abs(relevoX)+abs(relevoY))>.00000001)
          normal=normalize(abs(cd)*normal-sign(cd)*(relevoX*cr+relevoY*cs));`);
  };
}

export function acabamentoCidadeSul(kit, campo) {
  const {root, MAT} = kit;
  const materiais = new Set();
  root.traverse(node => {
    for (const mat of [node.material].flat()) if (mat?.userData.acabamentoSul) materiais.add(mat);
  });
  for (const mat of materiais) acabamento(mat,mat.userData.acabamentoSul);
  montarVitrineSul(root);
  vegetacaoBaixa(root,campo,MAT.mato);
}

const verdeCapim = new THREE.Color(1.03,1.10,.83);
const palhaCapim = new THREE.Color(1.12,1.03,.82);

export function remodelarCapimCidadeSul(x,z,alto,tom) {
  if (z<36 || z>40 || Math.abs(x)>11) return alto;
  const eixo = 1-THREE.MathUtils.smoothstep(Math.abs(x-1.25),1.25,2.4);
  const faixa = THREE.MathUtils.smoothstep(z,36,36.8)*(1-THREE.MathUtils.smoothstep(z,39.6,40))
    *(1-THREE.MathUtils.smoothstep(Math.abs(x),10.4,11));
  const ilha = .5+.5*Math.sin(x*2.06+z*1.14)*Math.sin(z*1.28-x*.72);
  tom.lerp(x<-.5?verdeCapim:palhaCapim,faixa*.34);
  return alto*(1+faixa*(.28*ilha-.12*eixo));
}

function vegetacaoBaixa(root, campo, doador) {
  const pontos = [
    [-10.2,37.18,.27],[-10.6,37.42,.34],[-9.94,37.7,.22],[-10.32,38.07,.38],
    [-6.9,38.61,.19],[-6.56,38.75,.28],[-6.87,39.05,.22],
    [-3.34,39.12,.28],[-3.70,39.37,.35],[-3.26,39.58,.22],
    [3.36,38.75,.17],[3.57,39.02,.29],[3.84,39.45,.25],
    [7.03,38.28,.30],[7.38,38.34,.40],[7.62,38.56,.31],[7.94,38.85,.24],
    [9.58,37.96,.21],[9.90,38.24,.31],[10.23,38.64,.24],
  ];
  const geo=new THREE.BufferGeometry(), positions=[], uv=[], indices=[];
  for (let i=0;i<3;i++) {
    const a=i*Math.PI/3, x=Math.cos(a)*.5, z=Math.sin(a)*.5;
    positions.push(-x,0,-z,x,0,z,-x,1,-z,x,1,z);
    uv.push(0,0,1,0,0,1,1,1);
    const j=i*4;
    indices.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  geo.setIndex(indices);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(Array.from({length:12},()=>[0,1,0]).flat(),3));
  const mat=doador.clone();
  mat.name='cidade-sul-mato-rente';
  mat.onBeforeCompile=doador.onBeforeCompile;
  mat.customProgramCacheKey=doador.customProgramCacheKey;
  const lote=new THREE.InstancedMesh(geo,mat,pontos.length);
  const pos=new THREE.Vector3(), q=new THREE.Quaternion(), escala=new THREE.Vector3(), m=new THREE.Matrix4();
  const eixo=new THREE.Vector3(0,1,0);
  const tons=[0x9ca672,0xa5ad78,0xb7a66f,0x939d68].map(c=>new THREE.Color(c).multiplyScalar(1.7));
  pontos.forEach(([x,z,h],i)=>{
    pos.set(x,campo.amostra(x,z)-.009,z);
    q.setFromAxisAngle(eixo,i*2.39996);
    escala.set(.44+(i%3)*.10,h*1.42,.44+(i%3)*.10);
    lote.setMatrixAt(i,m.compose(pos,q,escala));
    lote.setColorAt(i,tons[i%tons.length]);
  });
  lote.name=mat.name;
  lote.userData.nonSolidSurface=true;
  lote.receiveShadow=true;
  lote.computeBoundingSphere();
  root.add(lote);
}
