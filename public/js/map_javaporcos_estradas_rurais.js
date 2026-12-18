import * as THREE from 'three';
import { CIDADE } from './map_javaporcos_relevo.js';

export const ESTRADAS_RURAIS = [
  { pts: [[-36,-12],[-8,-12],[4,0],[5,25],[24,36]], largura: 7 },
  { pts: [[-36,20],[-12,20],[5,10],[36,10]], largura: 5 },
];

function mapaDeRodagem() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const escala = canvas.width / (2 * CIDADE);
  ctx.setTransform(escala,0,0,escala,canvas.width / 2,canvas.height / 2);
  ctx.lineJoin = 'round';
  const caminho = (pontos, largura, cor) => {
    ctx.beginPath();
    for (const [i,[x,z]] of pontos.entries()) {
      if (i===0) ctx.moveTo(x,z);
      else ctx.lineTo(x,z);
    }
    ctx.lineWidth = largura;
    ctx.strokeStyle = cor;
    ctx.stroke();
  };
  // A cobertura da pista termina na largura da via. O canvas antisserrilha o contorno.
  for (const {pts,largura} of ESTRADAS_RURAIS) caminho(pts,largura,'#967452');
  ctx.lineCap = 'round';
  caminho([[8.30,13.50],[8.49,18.3],[8.59,21.3]],.17,'rgba(104,80,54,.36)');
  caminho([[9.15,12.76],[15.4,12.76],[21.5,12.76]],.16,'rgba(104,80,54,.34)');
  // As marcas cruzam a junção com a mesma tangente de entrada. O par de curvas
  // liga o braço sul à saída leste sem impor uma quina ao sulco.
  for (const [espessura,cor] of [[.38,'rgba(113,81,56,.20)'],[.19,'rgba(101,76,53,.28)']]) {
    const fimSulco = ctx.createLinearGradient(0,0,0,25.4);
    fimSulco.addColorStop(0,'rgba(102,77,52,0)');
    fimSulco.addColorStop(.23,cor);
    fimSulco.addColorStop(.80,cor);
    fimSulco.addColorStop(1,'rgba(102,77,52,0)');
    for (const lado of [-1,1]) {
      const o=lado*.73;
      caminho([[4.04+o,1],[5+o,25.4]],espessura,fimSulco);
      ctx.beginPath();
      ctx.moveTo(-26,20+o);
      ctx.lineTo(-12.2,20+o);
      ctx.lineTo(2.4,11.53+o);
      ctx.quadraticCurveTo(5.0,10+o,7.8,10+o);
      ctx.lineTo(34,10+o);
      ctx.lineWidth=espessura;
      ctx.strokeStyle=cor;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4.34+o,8.5);
      ctx.bezierCurveTo(4.48+o,10.38+lado*.42,5.63,10+o,8.5,10+o);
      ctx.stroke();
    }
  }
  const mapa = new THREE.CanvasTexture(canvas);
  mapa.name = 'distrito-rodagem-ombros-e-sulcos';
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.anisotropy = 4;
  return mapa;
}

export function comporEstradasRurais(grama, terra) {
  const mapa = mapaDeRodagem();
  if (!mapa) return null;
  const material = grama.clone();
  material.name = 'distrito-terreno-estradas-unificadas';
  material.customProgramCacheKey = () => material.name;
  material.onBeforeCompile = shader => {
    shader.uniforms.distritoRodagem = { value: mapa };
    shader.uniforms.distritoGraoTerra = { value: terra.map };
    shader.uniforms.distritoRelevoTerra = { value: terra.normalMap };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 distritoXZ;')
      .replace('#include <project_vertex>', '#include <project_vertex>\ndistritoXZ=(modelMatrix*vec4(transformed,1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 distritoXZ;
        uniform sampler2D distritoRodagem;
        uniform sampler2D distritoGraoTerra;
        uniform sampler2D distritoRelevoTerra;
        #if __VERSION__ >= 300
          #define DISTRITO_TERRA(uv, dx, dy) textureGrad(distritoGraoTerra, uv, dx, dy)
        #else
          #define DISTRITO_TERRA(uv, dx, dy) texture2D(distritoGraoTerra, uv)
        #endif
        float distritoContraste(vec3 grao) {
          return clamp(.87+(dot(grao,vec3(.73,1.08,.27))-.19)*6.8,.48,1.35);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 uvRodagem=distritoXZ/${(2*CIDADE).toFixed(1)}+.5;
        vec2 uvGrao=distritoXZ*vec2(.55,-.55);
        vec2 dxGrao = dFdx(uvGrao);
        vec2 dyGrao = dFdy(uvGrao);
        float pegadaGrao=1024.0*max(length(dxGrao),length(dyGrao));
        // A amplificação do grão perde força quando a vista rasante comprime muitos texels.
        float nitidezGrao=1.0-smoothstep(5.0,28.0,pegadaGrao);
        vec4 estrada=texture2D(distritoRodagem,vec2(uvRodagem.x,1.0-uvRodagem.y));
        if (estrada.a>.005) {
          // A transição usa a pegada de texel para conservar o pedrisco em vista rasante.
          float misturaPedrisco = smoothstep(11.0,20.0,pegadaGrao);
          float contraste = .87;
          if (misturaPedrisco < 1.0) {
            vec3 grao = DISTRITO_TERRA(uvGrao,dxGrao,dyGrao).rgb;
            contraste = mix(contraste,distritoContraste(grao),nitidezGrao);
          }
          if (misturaPedrisco > 0.0) {
            const float escalaPedrisco = .40;
            vec3 pedrisco = DISTRITO_TERRA(uvGrao*escalaPedrisco,
              dxGrao*escalaPedrisco,dyGrao*escalaPedrisco).rgb;
            contraste = mix(contraste,distritoContraste(pedrisco),misturaPedrisco);
          }
          diffuseColor.rgb=mix(diffuseColor.rgb,estrada.rgb*contraste,estrada.a);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.98,estrada.a);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
          if (estrada.a>.005) {
            vec3 relevo=texture2D(distritoRelevoTerra,uvGrao).xyz*2.0-1.0;
            relevo.xy*=mix(.62,.98,nitidezGrao);
            normal=normalize(mix(normal,normalize(tbn*relevo),estrada.a));
          }
        #endif`);
  };
  return { material,mapa };
}
