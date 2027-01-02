/* Luz do céu com oclusão e um rebote do sol, num volume 3D assado na placa ao abrir o mapa.
   Contas, custo e chaves de URL em docs/docs/render-pipeline.md. */
import * as THREE from 'three';
import { LOOK } from './look.js';
import { FICHAS } from './mapas/indice.js';
import { daRelevo, parRelevo } from './relevo.js';

const NX = 128, NZ = 128, NY = 24, COLS = 6, LINHAS = 4, DIRECOES = 40, POR_QUADRO = 4, LADO_FIXA = 2048;
const _min = new Float32Array(4), _esc = new Float32Array([1, 1, 1, 1]), _par = new Float32Array([1, 1, 0, 0]), _arma = new Float32Array([0, 0, 0, 1]), _fora = new Float32Array(12), _somb = new Float32Array(4), _cru = new Float32Array(2);
const _vols = [0, 1, 2].map(() => {
  const rt = new THREE.WebGL3DRenderTarget(NX, NZ, NY, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const t = rt.texture;
  t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.isTexture = false;   // `cloneUniforms` copiaria a textura; assim todo material aponta para esta
  return rt;
});

const PARS = /* glsl */`
#if __VERSION__ >= 300 && ( defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG ) || defined( TOON ) )
	#define LUZ_GLOBAL
	uniform highp sampler3D uLgR;
	uniform highp sampler3D uLgG;
	uniform highp sampler3D uLgB;
	uniform vec4 uLgMin;
	uniform vec4 uLgEsc;
	uniform vec4 uLgPar;
	uniform vec4 uLgFora[ 3 ];
	uniform vec4 uLgSombra;
	uniform vec4 uLgArma;
	float lgEspelho = 0.0; vec4 lgR; vec4 lgG; vec4 lgB;
	void lgLe( const in vec3 pos, const in vec3 n ) {
		vec3 q = ( ( pos + n * uLgEsc.w ).xzy - uLgMin.xyz ) * uLgEsc.xyz, borda = min( q, 1.0 - q ) * vec3( 24.0, 24.0, 12.0 );
		float dentro = clamp( min( borda.x, min( borda.y, borda.z ) ), 0.0, 1.0 );
		lgR = mix( uLgFora[ 0 ], textureLod( uLgR, q, 0.0 ), dentro ); lgG = mix( uLgFora[ 1 ], textureLod( uLgG, q, 0.0 ), dentro ); lgB = mix( uLgFora[ 2 ], textureLod( uLgB, q, 0.0 ), dentro );
	}
#endif
`;
const NO_INDIRETO = /* glsl */`
#if defined( LUZ_GLOBAL ) && defined( RE_IndirectDiffuse )
	float lgBrilho = 1.0;
	if ( uLgPar.w * uLgMin.w > 0.0 ) {
		lgLe( ( vec4( geometryPosition, 0.0 ) * viewMatrix ).xyz + cameraPosition, ( vec4( nonPerturbedNormal, 0.0 ) * viewMatrix ).xyz );
		vec4 lgN = vec4( ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz, 1.0 ), lgV = vec4( ( vec4( reflect( - geometryViewDir, geometryNormal ), 0.0 ) * viewMatrix ).xyz, 1.0 );
		irradiance = max( vec3( dot( lgR, lgN ), dot( lgG, lgN ), dot( lgB, lgN ) ), vec3( lgR.w, lgG.w, lgB.w ) * uLgPar.z );
		lgBrilho = uLgPar.y * clamp( dot( lgG, lgV ) / max( dot( uLgFora[ 1 ], lgV ), 1e-3 ), 0.0, 1.2 );
	}
#endif
`;

/* Sombra do sol com penumbra: procura quem tapa, mede a distância até ele e abre o borrão na mesma proporção. */
const PENUMBRA = /* glsl */`
#if defined( LUZ_GLOBAL ) && defined( USE_SHADOWMAP )
	float lgAbre = 0.0;
	float lgCrua( sampler2D mapa, vec2 tam, float folga, vec4 coord ) {
		vec3 q = coord.xyz / coord.w; q.z += folga;
		if ( min( q.x, q.y ) < 0.0 || max( q.x, max( q.y, q.z ) ) > 1.0 ) return 1.0;
		float giro = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy + 5.588238 * uLgSombra.z, vec2( 0.06711056, 0.00583715 ) ) ) ), soma = 0.0, n = 0.0;
		for ( int i = 0; i < 7; i++ ) {
			float r = sqrt( ( float( i ) + 0.5 ) / 7.0 ) * uLgSombra.y, a = float( i ) * 2.3999632 + giro;
			float d = unpackRGBAToDepth( textureLod( mapa, q.xy + vec2( cos( a ), sin( a ) ) * r / tam, 0.0 ) );
			if ( d < q.z - uLgSombra.w * r ) { soma += d; n += 1.0; }
		}
		if ( n < 0.5 ) return 1.0;
		float abre = clamp( ( q.z - soma / n ) * uLgSombra.x, 1.1, uLgSombra.y ), luz = 0.0; lgAbre = abre;
		for ( int i = 0; i < 14; i++ ) {
			float r = sqrt( ( float( i ) + 0.5 ) / 14.0 ) * abre, a = float( i ) * 2.3999632 + giro;
			luz += step( q.z - uLgSombra.w * r, unpackRGBAToDepth( textureLod( mapa, q.xy + vec2( cos( a ), sin( a ) ) * r / tam, 0.0 ) ) );
		}
		return luz / 14.0;
	}
	// sombra parada do cenário: quatro leituras misturadas, o mais barato que não mostra o quadrado
	float lgParada( sampler2D mapa, vec2 tam, float folga, vec4 coord ) {
		vec3 q = coord.xyz / coord.w; q.z += folga; if ( min( q.x, q.y ) < 0.0 || max( q.x, max( q.y, q.z ) ) > 1.0 ) return 1.0;
		vec2 p = q.xy * tam - 0.5, f = fract( p ), a = ( floor( p ) + 0.5 ) / tam, b = a + 1.0 / tam;
		vec4 d = vec4( unpackRGBAToDepth( textureLod( mapa, a, 0.0 ) ), unpackRGBAToDepth( textureLod( mapa, vec2( b.x, a.y ), 0.0 ) ), unpackRGBAToDepth( textureLod( mapa, vec2( a.x, b.y ), 0.0 ) ), unpackRGBAToDepth( textureLod( mapa, b, 0.0 ) ) );
		d = step( vec4( q.z ), d ); return mix( mix( d.x, d.y, f.x ), mix( d.z, d.w, f.x ), f.y );
	}
	// a placa sombreia de 2 em 2 pixels: a média entre os quatro multiplica as amostras sem ler mais nada
	float lgSombra( sampler2D mapa, vec2 tam, float folga, float raio, vec4 coord ) {
		if ( uLgSombra.x < 0.0 ) return lgParada( mapa, tam, folga, coord );
		if ( uLgSombra.x == 0.0 ) return getShadow( mapa, tam, folga, raio, coord );
		vec2 q = coord.xy / coord.w * tam; lgAbre = 0.0; float s = lgCrua( mapa, tam, folga, coord );
		// só onde a penumbra cobre mais de um pixel; numa borda fina a média viraria degrau
		float largo = max( lgAbre, max( abs( dFdx( lgAbre ) ), abs( dFdy( lgAbre ) ) ) );
		vec2 k = clamp( largo / max( vec2( length( dFdx( q ) ), length( dFdy( q ) ) ), 1e-3 ) * 0.5 - 0.6, 0.0, 1.0 ) * ( mod( floor( gl_FragCoord.xy ), 2.0 ) - 0.5 );
		s -= dFdx( s ) * k.x; return clamp( s - dFdy( s ) * k.y, 0.0, 1.0 );
	}
#endif
`;

const troca = (nome, de, para) => {
  const s = THREE.ShaderChunk[nome];
  if (!s.includes(de)) throw new Error(`luz-global: ${nome} mudou no vendor`);
  THREE.ShaderChunk[nome] = s.replace(de, para);
};
function remenda() {
  troca('lights_pars_begin', 'uniform vec3 ambientLightColor;', `uniform vec3 ambientLightColor;\n${PARS}`);
  troca('lights_pars_begin', 'light.color = directionalLight.color;', 'light.color = directionalLight.color;\n#ifdef LUZ_GLOBAL\n\t\tlight.color *= mix( 1.0, uLgPar.x, uLgMin.w * uLgPar.w );\n#endif');
  troca('lights_fragment_begin', '#if defined( RE_IndirectSpecular )\n\tvec3 radiance', `${NO_INDIRETO}#if defined( RE_IndirectSpecular )\n\tvec3 radiance`);
  THREE.ShaderChunk.lights_fragment_maps += '\n#if defined( LUZ_GLOBAL ) && defined( RE_IndirectSpecular )\n\tlgBrilho *= mix( 1.0, 0.4, uLgPar.w * uLgMin.w * smoothstep( 0.45, 0.95, material.roughness ) );\n\tradiance *= lgBrilho;\n\tclearcoatRadiance *= lgBrilho;\n\tiblIrradiance *= 1.0 - uLgMin.w * uLgPar.w;\n\tif ( uLgMin.w > 0.0 && material.roughness < 0.5 ) lgEspelho = clamp( dot( EnvironmentBRDF( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness ), vec3( 0.3333 ) ) * ( 1.0 - smoothstep( 0.16, 0.5, material.roughness ) ), 0.0, 1.0 );\n\tif ( lgEspelho < 0.02 ) lgEspelho = 0.0;\n#endif';
  THREE.ShaderChunk.shadowmap_pars_fragment += PENUMBRA;
  const sol = 'getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )';
  troca('lights_fragment_begin', `( directLight.visible && receiveShadow ) ? ${sol}`, `( directLight.visible && receiveShadow ) ? lgSombraSol( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )`);
  THREE.ShaderChunk.shadowmap_pars_fragment += '\n#ifdef LUZ_GLOBAL\n\t#define lgSombraSol lgSombra\n#else\n\t#define lgSombraSol getShadow\n#endif\n';
  troca('opaque_fragment', 'gl_FragColor = vec4(', '#if defined( LUZ_GLOBAL ) && defined( OPAQUE )\n\tif ( uLgMin.w > 0.0 ) diffuseColor.a = 1.0 - 0.5 * lgEspelho;\n#endif\n#ifdef LUZ_GLOBAL\n\toutgoingLight *= uLgArma.w;\n#elif ! defined( OPAQUE )\n\toutgoingLight *= 1.0 + uLgCru.x;\n#endif\ngl_FragColor = vec4(');
  const u = { uLgSombra: { value: _somb }, uLgArma: { value: _arma }, uLgR: { value: _vols[0].texture }, uLgG: { value: _vols[1].texture }, uLgB: { value: _vols[2].texture }, uLgMin: { value: _min }, uLgEsc: { value: _esc }, uLgPar: { value: _par }, uLgFora: { value: _fora } };
  Object.assign(THREE.UniformsLib.lights, u);
  // traçante, clarão, fumaça e anel de bandeira são cor de tela: a exposição da cena não pode apagar o que o jogador lê
  THREE.ShaderChunk.clipping_planes_pars_fragment += '\nuniform vec2 uLgCru;\n';
  for (const k of ['basic', 'sprite', 'points']) THREE.ShaderLib[k].uniforms.uLgCru = { value: _cru };
  for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].uniforms?.ambientLightColor) Object.assign(THREE.ShaderLib[k].uniforms, u);
}
remenda();

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const CELULA = /* glsl */`
	const int NX = ${NX}; const int NZ = ${NZ}; const int COLS = ${COLS}; const int LINHAS = ${LINHAS};
	uniform vec3 uMin; uniform vec3 uCel;
`;
const ACUMULA = /* glsl */`
	#include <packing>
	${CELULA}
	uniform sampler2D tSombra; uniform mat4 uMat; uniform vec3 uDir; uniform vec3 uRad;
	void main() {
		ivec2 p = ivec2( gl_FragCoord.xy );
		int cor = p.y / ( NZ * LINHAS ); p.y -= cor * NZ * LINHAS;
		ivec2 t = ivec2( p.x / NX, p.y / NZ ), c = p - t * ivec2( NX, NZ );
		vec3 w = uMin + ( vec3( c.x, t.y * COLS + t.x, c.y ) + 0.5 ) * uCel;
		float v = 0.0;
		for ( int i = 0; i < 4; i++ ) {
			vec3 o = i == 0 ? vec3( 1, 1, 1 ) : i == 1 ? vec3( -1, 1, -1 ) : i == 2 ? vec3( 1, -1, -1 ) : vec3( -1, -1, 1 );
			vec3 q = ( uMat * vec4( w + o * uCel * 0.25, 1.0 ) ).xyz;
			v += step( q.z - 0.0006, unpackRGBAToDepth( texture2D( tSombra, q.xy ) ) ) * 0.25;
		}
		float r = cor == 0 ? uRad.r : cor == 1 ? uRad.g : uRad.b;
		gl_FragColor = v * r * vec4( uDir * 0.5, 0.25 );
	}`;
const FECHA = /* glsl */`
	${CELULA}
	uniform sampler2D tAtlas; uniform sampler2D tCor; uniform sampler2D tFundo;
	uniform mat4 uMat; uniform mat4 uInv; uniform vec3 uSol; uniform vec4 uCanal; uniform vec4 uFora; uniform int uCor; uniform int uCam; uniform float uRaio; uniform float uRebote; uniform float uPiso; uniform vec2 uTexel; uniform float uTela;
	vec4 cor( vec2 uv ) { vec4 c = texture2D( tCor, uv ); if ( uTela > 0.5 ) c.rgb = mix( pow( ( max( c.rgb, 0.0 ) + 0.055 ) / 1.055, vec3( 2.4 ) ), c.rgb / 12.92, step( c.rgb, vec3( 0.04045 ) ) ); return c; }
	vec4 le( ivec3 c ) {
		c = clamp( c, ivec3( 0 ), ivec3( NX - 1, ${NY - 1}, NZ - 1 ) );
		return texelFetch( tAtlas, ivec2( ( c.y % COLS ) * NX + c.x, ( uCor * LINHAS + c.y / COLS ) * NZ + c.z ), 0 );
	}
	vec3 mundo( vec2 uv ) { return ( uInv * vec4( uv, texture2D( tFundo, uv ).r, 1.0 ) ).xyz; }
	void main() {
		ivec3 c = ivec3( int( gl_FragCoord.x ), uCam, int( gl_FragCoord.y ) );
		vec4 s = le( c );
		vec4 viz = ( le( c + ivec3( 1, 0, 0 ) ) + le( c - ivec3( 1, 0, 0 ) ) + le( c + ivec3( 0, 0, 1 ) ) + le( c - ivec3( 0, 0, 1 ) ) + le( c + ivec3( 0, 1, 0 ) ) + le( c - ivec3( 0, 1, 0 ) ) ) / 6.0;
		// célula enterrada herda a de cima: sem isso o pé de toda parede escurece
		vec4 cima = le( c + ivec3( 0, 1, 0 ) ), topo = le( c + ivec3( 0, 2, 0 ) ); float corte = uFora.a * 0.04;
		s = s.a > corte ? mix( s, viz, 0.35 ) : cima.a > corte ? cima : topo.a > corte ? topo : s;
		vec3 w = uMin + ( vec3( c ) + 0.5 ) * uCel;
		vec3 q = ( uMat * vec4( w, 1.0 ) ).xyz;
		vec4 b = vec4( 0.0 ); vec4 canal = uCanal * 0.7 + vec4( 0.2126, 0.7152, 0.0722, 0.0 ) * 0.3;
		for ( int i = 0; i < 72; i++ ) {
			float r = ( float( i ) + 0.5 ) / 72.0, a = float( i ) * 2.3999632;
			vec2 uv = q.xy + r * uRaio * vec2( cos( a ), sin( a ) );
			vec3 p = mundo( uv ), dx = mundo( uv + vec2( uTexel.x, 0.0 ) ) - p, dy = mundo( uv + vec2( 0.0, uTexel.y ) ) - p;
			vec3 n = cross( dx, dy ); if ( dot( n, n ) < 1e-12 ) continue; n = normalize( n ); n *= sign( dot( n, uSol ) );
			vec3 d = p - w; float d2 = dot( d, d ); d /= sqrt( d2 );
			float peso = max( 0.0, dot( n, - d ) ) / ( max( d2, 1.4 ) * max( dot( n, uSol ), 0.25 ) );
			b += dot( cor( uv ), canal ) * peso * 2.0 * r * vec4( d * 0.5, 0.25 );
		}
		s += b * uRebote / 72.0;
		s.a += uPiso;
		gl_FragColor = s;
	}`;

/* Mapa com céu em luz de cena já traz o ambiente assado e o tom medido: `claro: 0` deixa a exposição com ele. */
const PROPRIA = { indireto: 0, sol: 1, exposicao: 1, arma: 1.5, limiar: 1, neblina: 1, luzes: 1, claro: 0, contraste: 1.05, cor: 1.12, tinta: 0, ar: 0.004 };
/* `verso` é a parte da luz ambiente que a face de costas para o rebote nunca perde.
   `molhado`: quanto do chão guarda poça. Só em mapa urbano de céu carregado; Brasília, sertão e campo são secos. */
const POR_MAPA = {
  quebrada: { molhado: 0.55 }, ferro_velho: { molhado: 0.6 }, escadao: { molhado: 0.35 }, loja_h: { molhado: 0.45 }, lajes: { molhado: 0.35 },
  piscina_treta: { piso: 1.3, exposicao: 0.5, limiar: 3.5, contraste: 1.2, mancha: 0.25 }, mansao: { fundo: 0.72 }, praca_poderes: { cinza: 0.35, cor: 1.15, piso: 0.4, exposicao: 0.66, contraste: 1.2 }, upa_24h: { piso: 0.85, luzes: 5, limiar: 1.3, contraste: 1.25, mancha: 0.15 }, penitenciaria: { exposicao: 0.95, fundo: 1.3, contraste: 1.1, neblina: 0.8, piso: 0.2, cinza: 0.5 }, operacao_flavio: { piso: 0.55, contraste: 1.2, tinta: 0.15, cor: 1.1 }, amazonia: { piso: 0.3, contraste: 1.2, exposicao: 0.72, neblina: 0.95 }, campomorro: { ar: 0.004, ceu: 2.4, piso: 0.2 },
  invasao_morro: { piso: 0.4, fundo: 1.4, rebote: 0.7, mancha: 0, verso: 0.5 },
  invasao_javaporcos: { ceu: 2.6, piso: 0.3, exposicao: 0.72, contraste: 1.22 }, distrito_rural: { ceu: 2.6, piso: 0.3, exposicao: 0.72, contraste: 1.22 }, vila_da_mata: { ceu: 2.6, piso: 0.3, exposicao: 0.72, contraste: 1.22 }, velho_oeste: { sol: 4.8, neblina: 0.8, exposicao: 0.95, piso: 0.2, contraste: 1.2 },
};
const deUrl = () => Object.fromEntries((new URLSearchParams(location.search).get('lg') || '').split(',').filter(Boolean).map((p) => { const [k, v] = p.split(':'); return [k, +v]; }));
const _v = new THREE.Vector3(), _q = new THREE.Vector3();
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/* Imagem do panorama pronta para desenhar em canvas; a procedural é gravada de baixo para cima. */
function quadroDo(im) {
  if (!im?.data) return im?.width ? im : null;
  const pinta = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; return c; }, t = pinta(), r = pinta(), x = r.getContext('2d');
  t.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(im.data.buffer), im.width, im.height), 0, 0); x.translate(0, im.height); x.scale(1, -1); x.drawImage(t, 0, 0); return r;
}

/* Panorama do céu em luz linear, 64x32. O disco do sol fica de fora: quem o desenha é a luz direcional. */
function leCeu(scene) {
  const im = scene.background?.isTexture && quadroDo(scene.background.image); if (!im) return null;
  const W = 64, H = 32, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  try {
    cx.drawImage(im, 0, 0, W, H);
    const d = cx.getImageData(0, 0, W, H).data, out = new Float32Array(W * H * 3);
    for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) { const c = d[i * 4 + k] / 255; out[i * 3 + k] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
    return (dir) => {
      const u = Math.atan2(dir.z, dir.x) / (2 * Math.PI) + 0.5, v = Math.asin(Math.max(-1, Math.min(1, dir.y))) / Math.PI + 0.5;
      const x = Math.min(W - 1, Math.floor(u * W)), y = Math.min(H - 1, Math.floor((1 - v) * H)), o = (y * W + x) * 3;
      return [out[o], out[o + 1], out[o + 2]];
    };
  } catch { return null; }
}

/* O panorama do mapa vira o que brilha nas superfícies: um mapa de reflexo com a rugosidade nos níveis.
   `cinza` tira a cor do céu na mesma medida da luz que vem dele: azul de desenho vira asfalto azul. */
function reflexoDoCeu(renderer, scene, cinza) {
  const b = scene.background, q = b?.isTexture && !scene.environment && b.mapping === THREE.EquirectangularReflectionMapping && quadroDo(b.image); if (!q) return null;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const cx = cv.getContext('2d'); cx.drawImage(q, 0, 0, 1024, 512);
  cx.globalCompositeOperation = 'saturation'; cx.globalAlpha = cinza; cx.fillStyle = '#808080'; cx.fillRect(0, 0, 1024, 512);
  const t = new THREE.CanvasTexture(cv); t.mapping = b.mapping; t.colorSpace = b.colorSpace;
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(t); pm.dispose(); t.dispose(); scene.environment = rt.texture;
  const p = document.createElement('canvas'); p.width = 128; p.height = 64; p.getContext('2d').drawImage(cv, 0, 0, 128, 64);
  rt.tela = new THREE.CanvasTexture(p); rt.tela.colorSpace = b.colorSpace; rt.tela.wrapS = THREE.RepeatWrapping; rt.tela.generateMipmaps = false; rt.tela.minFilter = THREE.LinearFilter; return rt;
}

/* Lâmpada, letreiro e tela são fonte de luz: com a cena exposta pelo sol, brilho 1 vira cinza. */
const _hsl = {}, _cx = new THREE.Box3(), _tam = new THREE.Vector3();
function acende(scene, ganho) {
  if (ganho === 1) return 0; const vistos = new Set();
  scene.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
    if (!m || vistos.has(m)) continue;
    const e = m.emissive && m.emissiveMap !== m.map ? Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * (m.userData.lgBrilho ?? m.emissiveIntensity) : 0;
    if (e > 0.45) { vistos.add(m); m.userData.lgBrilho ??= m.emissiveIntensity; m.emissiveIntensity = m.userData.lgBrilho * ganho; continue; }
    if (!m.isMeshBasicMaterial || m.map || m.transparent || m.fog === false || m.side === THREE.BackSide) continue;
    m.color.getHSL(_hsl); if (_hsl.l < 0.45 || (_hsl.l < 0.9 && _hsl.s < 0.6) || _cx.setFromObject(o).getSize(_tam).length() > 14) continue;
    vistos.add(m); m.userData.lgCor ??= m.color.clone(); m.color.copy(m.userData.lgCor).multiplyScalar(ganho);
  } });
  return vistos.size;
}

/* Sem pós a tela é o único alvo do jogo: com esta marca o three desenha aqui com os mesmos programas dela, em vez de
   compilar cada material outra vez. Quem lê desfaz a curva sRGB. */
export function comoTela(rt, renderer) { rt.isXRRenderTarget = true; rt.texture.colorSpace = renderer.outputColorSpace; rt.texture.internalFormat = 'RGBA16F'; return rt; }

export class LuzGlobal {
  constructor(renderer, scene, mundo, mapa, leve = false) {
    this.mapa = mapa; this.direcoes = leve ? 24 : DIRECOES;
    this.renderer = renderer; this.scene = scene; this.mundo = mundo; this.passo = 0; this.pronto = false; this.forca = 0;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.palco = new THREE.Scene(); this.palco.add(this.quad); this.cam = new THREE.OrthographicCamera();
    this._limites(); this._direcoes(); this.apoio = []; scene.traverse((o) => { if (o.isDirectionalLight && o !== mundo.sun && !o.castShadow) this.apoio.push(o); }); this.reflexo = reflexoDoCeu(renderer, scene, this.par.cinza); this.relevos = deUrl().relevo === 0 || !this.par.indireto ? 0 : daRelevo(scene, mundo); this.acesas = this.par.indireto ? acende(scene, this.par.luzes) : 0;
    this.luz = new THREE.DirectionalLight(); this.luz.shadow.mapSize.setScalar(leve ? 512 : 1024); this.luz.shadow.bias = 0;
    this.atlas = new THREE.WebGLRenderTarget(NX * COLS, NZ * LINHAS * 3, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const cel = { uMin: { value: this.min }, uCel: { value: this.cel } };
    this.acumula = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: ACUMULA, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { ...cel, tSombra: { value: null }, uMat: { value: new THREE.Matrix4() }, uDir: { value: new THREE.Vector3() }, uRad: { value: new THREE.Vector3() } } });
    this.fecha = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FECHA, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: { ...cel, tAtlas: { value: this.atlas.texture }, tCor: { value: null }, tFundo: { value: null }, uMat: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uSol: { value: this.sol }, uCanal: { value: new THREE.Vector4() }, uFora: { value: new THREE.Vector4() }, uCor: { value: 0 }, uCam: { value: 0 }, uRaio: { value: 0 }, uRebote: { value: 0 }, uPiso: { value: 0 }, uTela: { value: 0 }, uTexel: { value: new THREE.Vector2() } } });
  }

  _limites() {
    const cs = this.mundo.colliders || [], b = this.mundo.bounds;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y0 = 0, y1 = 6;
    for (const c of cs) { if (!(c.maxY - c.minY < 200)) continue; x0 = Math.min(x0, c.minX); x1 = Math.max(x1, c.maxX); z0 = Math.min(z0, c.minZ); z1 = Math.max(z1, c.maxZ); y0 = Math.min(y0, Math.max(c.minY, -12)); y1 = Math.max(y1, c.maxY); }
    if (b) { x0 = b.minX; x1 = b.maxX; z0 = b.minZ; z1 = b.maxZ; }
    if (!(x1 > x0)) { x0 = z0 = -60; x1 = z1 = 60; }
    const m = 8; y1 = Math.min(y1, y0 + 26);
    this.min = new THREE.Vector3(x0 - m, y0 - 1.2, z0 - m); const max = new THREE.Vector3(x1 + m, y1 + 2, z1 + m);
    this.cel = max.clone().sub(this.min).divide(_q.set(NX, NY, NZ));
    this.centro = this.min.clone().add(max).multiplyScalar(0.5); this.raio = max.distanceTo(this.min) / 2;
  }

  _direcoes() {
    const { sun, hemi } = this.mundo, P = this.par = { sol: 4.2, ceu: 1.9, indireto: 1, rebote: 0.9, piso: 0.17, exposicao: 0.62, limiar: 2.2, penumbra: 0.012, ar: 0.02, brilho: 1, neblina: 0.5, fundo: 1, nevoa: 1, claro: 0.52, molhado: 0, mancha: 0.5, luzes: 2.2, cinza: 0.2, verso: 0, contraste: 1.28, cor: 1.22, tinta: 0.45, ...(LOOK[this.mapa]?.assado ? PROPRIA : null), ...(POR_MAPA[this.mapa] ?? FICHAS[this.mapa]?.luz), ...this.mundo.ajusteLuz, ...this.ajuste, ...deUrl() }; P.arma ??= 1.43 / P.exposicao; parRelevo.molhado(P.molhado); parRelevo.mancha(P.mancha);
    this.sol = _v.copy(sun.position).sub(sun.target.position).normalize().clone();
    const cor = hemi ? hemi.color.toArray() : [0.8, 0.9, 1], chao = hemi ? hemi.groundColor.toArray() : [0.4, 0.36, 0.3], i = hemi ? hemi.intensity : 1;
    const le = leCeu(this.scene); this.temCeu = !!le;
    this.dirs = []; let soma = [0, 0, 0];
    const n = this.direcoes;
    for (let k = 0; k < n; k++) {
      const y = 0.09 + 0.91 * (k + 0.5) / n, r = Math.sqrt(1 - y * y), a = k * 2.3999632, dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      const c = le ? le(dir) : cor, dw = 2 * Math.PI * 0.91 / n;
      this.dirs.push({ dir, rad: c.map((v) => v * dw) }); soma = soma.map((s, j) => s + c[j] * dw * y);
    }
    // a claridade total continua a que o mapa pediu; o panorama decide a cor e de onde ela vem
    const forca = P.forcaCeu, g = (forca || lum(cor) * i / Math.max(1e-4, lum(soma))) * P.ceu; this.g = g; const fora = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    const tinta = soma.map((s, j) => 0.5 + 0.5 * (cor[j] / lum(cor)) / Math.max(1e-3, s / lum(soma))).map((v) => (forca ? 1 : v));
    for (const d of this.dirs) { d.rad = d.rad.map((v, j) => v * g * tinta[j]); const l = lum(d.rad); d.rad = d.rad.map((v) => v + (l - v) * P.cinza); d.rad.forEach((v, j) => { fora[j][0] += v * d.dir.x * 0.5; fora[j][1] += v * d.dir.y * 0.5; fora[j][2] += v * d.dir.z * 0.5; fora[j][3] += v * 0.25; }); }
    const claro = forca ? lum(soma) * g : lum(cor) * i; this.chao = chao.map((v) => v / lum(chao) * claro * (forca ? 0.3 : lum(chao) / lum(cor) * 0.5));
    this.fora = fora.map((f, j) => [f[0], f[1] - this.chao[j] / 2, f[2], f[3] + this.chao[j] / 2 + P.piso * claro]);
    this.foraCeu = fora; this.piso = P.piso * claro;
  }

  _miraLuz(dir) {
    const l = this.luz, R = this.raio, c = l.shadow.camera;
    l.position.copy(this.centro).addScaledVector(dir, R + 20); l.target.position.copy(this.centro); l.updateMatrixWorld(); l.target.updateMatrixWorld();
    c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 2 * R + 40; c.updateProjectionMatrix();
  }

  _semGente(fn) {
    const mudos = []; this.scene.traverse((o) => { if (o.visible && (o.isSkinnedMesh || o.isPoints || o.isSprite)) { mudos.push(o); o.visible = false; } });
    try { return fn(); } finally { for (const o of mudos) o.visible = true; }
  }

  _sombra(dir, camera) {
    this._miraLuz(dir); const sm = this.renderer.shadowMap, a = sm.autoUpdate, n = sm.needsUpdate, e = sm.enabled;
    sm.enabled = true; sm.autoUpdate = true; this._semGente(() => sm.render([this.luz], this.scene, camera)); sm.autoUpdate = a; sm.needsUpdate = n; sm.enabled = e;
  }

  _tela(mat, alvo, camada) { const r = this.renderer; this.quad.material = mat; r.setRenderTarget(alvo, camada); this.cru(this.palco, this.cam); }

  // um punhado de passos por quadro; devolve true quando terminou
  avanca(cru, camera, tudo = false) {
    if (this.pronto) return true;
    if (!this.par.indireto) { this.ms = 0; this.pronto = true; return true; }
    this.cru = cru; const r = this.renderer, alvo = r.getRenderTarget(), auto = r.autoClear, cor = r.getClearColor(new THREE.Color()), alfa = r.getClearAlpha(); r.autoClear = false;
    const fim = this.passo + (tudo ? 1e9 : POR_QUADRO);
    for (; this.passo < fim && !this.pronto; this.passo++) {
      const k = this.passo;
      if (k === 0) { this.t0 = performance.now(); this.scene.updateMatrixWorld(); r.setRenderTarget(this.atlas); r.setClearColor(0, 0); r.clear(); }
      if (k < this.direcoes) {
        const d = this.dirs[k], u = this.acumula.uniforms; u.uDir.value.copy(d.dir); u.uRad.value.fromArray(d.rad);
        // o mapa de sombra do three só desenha com um quadro aberto: entra pelo gancho do quad
        this.quad.onBeforeRender = () => { this._sombra(d.dir, camera); u.tSombra.value = this.luz.shadow.map.texture; u.uMat.value.copy(this.luz.shadow.matrix); };
        this._tela(this.acumula, this.atlas); this.quad.onBeforeRender = () => {};
      } else if (k === this.direcoes) this._fotoDoSol(cru);
      else {
        const c = k - this.direcoes - 1, u = this.fecha.uniforms;
        for (let cam = 0; cam < NY; cam++) { u.uCam.value = cam; u.uCor.value = c; u.uCanal.value.set(+(c === 0), +(c === 1), +(c === 2), 0); u.uFora.value.fromArray(this.foraCeu[c]); this._tela(this.fecha, _vols[c], cam); }
        if (c === 1) this._resume();
        if (c === 2) { this.pronto = true; this.ms = performance.now() - this.t0; this._limpa(); }
      }
    }
    r.setRenderTarget(alvo); r.autoClear = auto; r.setClearColor(cor, alfa);
    return this.pronto;
  }

  /* Claridade do volume em grade grossa na CPU: é o que escurece a arma na mão quando o jogador entra na sombra. */
  _resume() {
    const [W, H] = [32, 32], n = 8, r = this.renderer, rt = new THREE.WebGLRenderTarget(W * n, H, { depthBuffer: false });
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }', depthTest: false, depthWrite: false, uniforms: { v: { value: _vols[1].texture }, e: { value: 1 / Math.max(1e-4, this.fora[1][3]) } },
      fragmentShader: `uniform highp sampler3D v; uniform float e; out vec4 cor; void main() { vec2 p = gl_FragCoord.xy; float k = floor( p.x / ${W}.0 ); cor = vec4( vec3( textureLod( v, vec3( ( p.x - k * ${W}.0 ) / ${W}.0, p.y / ${H}.0, ( k + 0.5 ) / ${n}.0 ), 0.0 ).a * e * 0.5 ), 1.0 ); }` });
    this._tela(m, rt); this.grade = new Uint8Array(W * n * H * 4); r.readRenderTargetPixels(rt, 0, 0, W * n, H, this.grade); rt.dispose(); m.dispose();
  }

  claridadeEm(p) {
    if (!this.grade) return 1; const t = this.cel, x = Math.floor((p.x - this.min.x) / (t.x * NX) * 32), z = Math.floor((p.z - this.min.z) / (t.z * NZ) * 32), y = Math.max(0, Math.min(7, Math.floor((p.y - this.min.y) / (t.y * NY) * 8)));
    return x < 0 || z < 0 || x > 31 || z > 31 ? 1 : this.grade[(z * 256 + y * 32 + x) * 4] / 127.5;
  }

  /* A cena vista do sol já traz cor vezes luz de cada superfície que ele alcança: é o que o rebote devolve. */
  _fotoDoSol(cru) {
    const r = this.renderer, s = this.scene, N = 768; this._miraLuz(this.sol); const c = this.luz.shadow.camera; this.luz.shadow.updateMatrices(this.luz);
    const rt = this.foto = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, samples: this.amostras || 0, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rt.depthTexture = new THREE.DepthTexture(N, N); rt.depthTexture.type = THREE.UnsignedIntType; rt.depthTexture.format = THREE.DepthFormat; if (this.fotografa) comoTela(rt, r);
    const fundo = s.background, dens = s.fog?.density, a = r.autoClear; s.background = null; if (s.fog && dens) s.fog.density = 0;
    r.setRenderTarget(rt); r.setClearColor(0, 0); r.autoClear = true; this._semGente(() => (this.fotografa || cru)(s, c)); r.autoClear = a; s.background = fundo; if (s.fog && dens) s.fog.density = dens;
    const u = this.fecha.uniforms, alcance = 20; u.tCor.value = rt.texture; u.tFundo.value = rt.depthTexture; u.uMat.value.copy(this.luz.shadow.matrix); u.uInv.value.copy(this.luz.shadow.matrix).invert();
    u.uTexel.value.set(1 / N, 1 / N); u.uRaio.value = alcance / (2 * this.raio); u.uRebote.value = Math.PI * alcance * alcance * this.par.rebote * this.par.sol * 0.85; u.uPiso.value = this.piso; u.uTela.value = +!!this.fotografa;
  }

  /* Sem pós não há sombra a cada quadro: a do cenário é desenhada uma vez, do tamanho do mapa, e vale a partida toda. */
  sombraDoMapa(cru, camera) {
    const l = this.mundo.sun; this.cru = cru; if (this.fixa || !l) { this.fixa = true; return; }
    const sm = this.renderer.shadowMap, a = [sm.enabled, sm.autoUpdate, sm.needsUpdate], alvo = this.renderer.getRenderTarget(), auto = this.renderer.autoClear, c = l.shadow.camera, R = this.raio;
    l.castShadow = l.userData.sombraFixa = true; l.shadow.map?.dispose(); l.shadow.map = null; l.shadow.mapSize.set(LADO_FIXA, LADO_FIXA); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.06;
    l.target.position.copy(this.centro); l.position.copy(this.centro).addScaledVector(this.sol, R + 20); l.target.updateMatrixWorld(); l.updateMatrixWorld();
    c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 2 * R + 40; c.updateProjectionMatrix(); this.scene.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), mat = new THREE.MeshBasicMaterial();
    this.quad.onBeforeRender = () => { sm.enabled = sm.autoUpdate = true; this._semGente(() => sm.render([l], this.scene, camera)); };
    this.renderer.autoClear = false; this._tela(mat, rt); this.quad.onBeforeRender = () => {}; mat.dispose(); rt.dispose();
    this.renderer.setRenderTarget(alvo); this.renderer.autoClear = auto; [sm.enabled, sm.autoUpdate, sm.needsUpdate] = a; this.fixa = true;
  }
  sombraFixa(ligada) { if (ligada) this.mundo.sun.castShadow = true; _somb[0] = ligada ? -1 : 0; }

  // o céu que os materiais refletem, para o reflexo de tela trocar pelo que está de fato na frente
  get ceuDeTela() { return this.reflexo && this.par.indireto ? { tela: this.reflexo.tela, volume: _vols[1].texture, min: _min, esc: _esc, fora: this.fora[1], ganho: _par[1] } : null; }

  dispose() { this.reflexo?.tela.dispose(); this.reflexo?.dispose(); if (!this.pronto) this._limpa(); this.pronto = false; }

  _limpa() { this.luz.shadow.map?.dispose(); this.luz.shadow.map = null; this.foto?.depthTexture.dispose(); this.foto?.dispose(); this.atlas.dispose(); this.acumula.dispose(); this.fecha.dispose(); this.quad.geometry.dispose(); }

  liga() {
    if (!this.pronto) { _min[3] = 0; return; }
    const s = this.scene, P = this.par;
    if (!this.forca) { this.antes = { i: s.backgroundIntensity, cor: s.fog?.color.clone(), d: s.fog?.density }; }
    // o céu aparece com a mesma luz que ele joga na cena; a névoa é o horizonte dele
    const k = P.indireto ? this.g * P.fundo : 1; s.backgroundIntensity = P.indireto ? k : this.antes.i;
    if (s.fog) { s.fog.color.copy(this.antes.cor).multiplyScalar(P.indireto ? P.nevoa * k / this.antes.i : 1); if (this.antes.d) s.fog.density = this.antes.d * P.neblina; }
    // a luz de apoio imitava o céu e o rebote que agora vêm do volume
    if (P.indireto) for (const l of this.apoio) { l.userData.lgI = l.intensity; l.intensity = 0; }
    this.forca = 1; const m = this.min, t = this.cel;
    _min[0] = m.x; _min[1] = m.z; _min[2] = m.y; _min[3] = this.forca;
    _esc[0] = 1 / (t.x * NX); _esc[1] = 1 / (t.z * NZ); _esc[2] = 1 / (t.y * NY); _esc[3] = 0.7 * Math.max(t.x, t.z, t.y);
    _cru[0] = 1 / P.exposicao - 1; _par[0] = this.par.sol; _par[1] = this.par.brilho * this.g; _par[2] = this.par.verso; _par[3] = this.par.indireto; _fora.set(this.fora.flat());
  }
  desliga() { if (_min[3] && this.par.indireto) for (const l of this.apoio) l.intensity = l.userData.lgI; _min[3] = 0; _cru[0] = 0; }
  naMao(camera, dt = 0.03) {
    if (!this.pronto || !camera) { _arma[3] = 1; _cru[0] = 0; return; }
    _cru[0] = 1 / this.par.exposicao - 1;
    const alvo = this.par.indireto ? Math.max(0.22, Math.min(1.25, this.claridadeEm(camera.getWorldPosition(_v)) ** 0.7)) : 1;
    this.mao = this.mao === undefined ? alvo : this.mao + (alvo - this.mao) * Math.min(1, dt * 5); _arma[3] = this.mao * this.par.arma;
  }
  relevo(p) { for (const k in p) parRelevo[k]?.(p[k]); }

  refaz(par) { this.ajuste = { ...this.ajuste, ...par }; this._direcoes(); this.passo = 0; this.pronto = false; }

  sombra(luz, quadro, acumula = true) {
    if (!acumula) { _somb[0] = 0; return; }
    const c = luz.shadow.camera, metro = (c.right - c.left) / luz.shadow.mapSize.width, fundo = c.far - c.near;
    _somb[0] = this.par.penumbra * fundo / metro; _somb[1] = Math.min(9, 0.42 / metro); _somb[2] = quadro % 16; _somb[3] = 0.55 * metro / fundo;
  }
}
