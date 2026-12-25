/* Relevo, mancha e brilho irregular em toda superfície do mapa, medidos no mundo e não na UV.
   Quem entra e com que força: docs/docs/render-pipeline.md. */
import * as THREE from 'three';

const N = 512, _rv = new Float32Array([0.5, 0.20, 0.30, 0.007]), _rv2 = new Float32Array([1.0, 0.0, 0.0, 0.0]);
const tex = new THREE.DataTexture(new Uint8Array(4), 1, 1); tex.isTexture = false;

/* Ruído que emenda nas bordas: r,g = inclinação, b = altura, a = mancha lisa. */
function desenha() {
  let s = 1234567; const sorte = () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
  const camada = (n) => {
    const g = new Float32Array(n * n).map(sorte), out = new Float32Array(N * N), k = n / N;
    for (let y = 0; y < N; y++) { const fy = y * k, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = y0 * n, b = ((y0 + 1) % n) * n;
      for (let x = 0; x < N; x++) { const fx = x * k, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % n; const p = g[a + x0] + (g[a + x1] - g[a + x0]) * sx, q = g[b + x0] + (g[b + x1] - g[b + x0]) * sx; out[y * N + x] = p + (q - p) * sy; } }
    return out;
  };
  const oit = [8, 16, 32, 64, 128, 256].map(camada), h = new Float32Array(N * N), m = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    let v = 0, p = 0.5; for (const o of oit) { v += (o[i] - 0.5) * p; p *= 0.62; }
    const buraco = Math.max(0, oit[3][i] * 0.55 + oit[4][i] * 0.45 - 0.70) * 2.6; h[i] = v - buraco; m[i] = (oit[0][i] * 0.5 + oit[1][i] * 0.3 + oit[2][i] * 0.2);
  }
  const d = new Uint8Array(N * N * 4), c = (v) => Math.max(0, Math.min(255, v * 255 | 0));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    d[i * 4] = c(0.5 + dx * 1.6); d[i * 4 + 1] = c(0.5 + dy * 1.6); d[i * 4 + 2] = c(0.5 + h[i] * 0.62); d[i * 4 + 3] = c((m[i] - 0.5) * 2.2 + 0.5);
  }
  tex.image = { data: d, width: N, height: N }; tex.format = THREE.RGBAFormat; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true;
}

const PARS = /* glsl */`
#if defined( RELEVO ) && __VERSION__ >= 300
	#define TEM_RELEVO
	#ifdef PECA
		#define RV_FORCA 0.4
	#else
		#define RV_FORCA 1.0
	#endif
	uniform sampler2D uRelevo; uniform vec4 uRv; uniform vec4 uRv2;
	float rvAgua = 0.0; vec4 rvMiudo = vec4( 0.5 ); vec4 rvLargo = vec4( 0.5 ); vec3 rvEixo; vec3 rvPos; float rvPerto = 0.0;
	void rvLe( const in vec3 vista ) {
		rvPos = ( vec4( - vista, 0.0 ) * viewMatrix ).xyz + cameraPosition;
		vec3 g = abs( cross( dFdx( rvPos ), dFdy( rvPos ) ) ); rvEixo = g.y > max( g.x, g.z ) * 0.9 ? vec3( 0, 1, 0 ) : g.x > g.z ? vec3( 1, 0, 0 ) : vec3( 0, 0, 1 );
		vec2 uv = rvEixo.y > 0.5 ? rvPos.xz : rvEixo.x > 0.5 ? rvPos.zy : rvPos.xy;
		rvPerto = 1.0 - smoothstep( 6.0, 26.0, length( vista ) );
		rvMiudo = mix( texture2D( uRelevo, uv * 1.15 ), texture2D( uRelevo, uv.yx * 0.31 ), 0.38 ); rvLargo = texture2D( uRelevo, uv * 0.043 + 0.37 );
		#ifdef CHAO
			if ( uRv2.y > 0.0 && rvEixo.y > 0.5 ) { float f = texture2D( uRelevo, uv * 0.019 + 0.11 ).a * 0.62 + rvLargo.a * 0.38 + ( rvMiudo.b - 0.5 ) * 0.12; rvAgua = smoothstep( 0.80 - 0.42 * uRv2.y, 0.86 - 0.42 * uRv2.y, f ); rvLargo.a = mix( rvLargo.a, 1.0, uRv2.y * smoothstep( 0.62 - 0.42 * uRv2.y, 0.86 - 0.42 * uRv2.y, f ) ); }
		#endif
	}
	vec3 rvDobra( const in vec3 p, const in vec3 n, const in vec2 dH, const in float face ) {
		vec3 sx = dFdx( p ), sy = dFdy( p ), r1 = cross( sy, n ), r2 = cross( n, sx ); float det = dot( sx, r1 ) * face;
		return abs( det ) < 1e-12 ? n : normalize( abs( det ) * n - sign( det ) * ( dH.x * r1 + dH.y * r2 ) );
	}
#endif
`;
const troca = (nome, de, para) => { const s = THREE.ShaderChunk[nome]; if (!s.includes(de)) throw new Error(`relevo: ${nome} mudou no vendor`); THREE.ShaderChunk[nome] = s.replace(de, para); };
function remenda() {
  THREE.ShaderChunk.map_pars_fragment = PARS + THREE.ShaderChunk.map_pars_fragment;
  THREE.ShaderChunk.color_fragment += /* glsl */`
#ifdef TEM_RELEVO
	rvLe( vViewPosition );
	float rvSuja = uRv.x * ( rvEixo.y > 0.5 ? 1.0 : 0.6 ) * RV_FORCA;
	diffuseColor.rgb *= clamp( 1.0 + rvSuja * ( rvLargo.a - 0.5 ) * 0.8 + rvSuja * ( rvLargo.b - 0.5 ) + uRv.y * RV_FORCA * ( rvMiudo.b - 0.5 ) * 2.0 * ( 0.35 + 0.65 * rvPerto ), 0.45, 1.5 ) * mix( 1.0, 0.42, rvAgua );
#endif`;
  THREE.ShaderChunk.roughnessmap_fragment += /* glsl */`
#ifdef TEM_RELEVO
	roughnessFactor = clamp( roughnessFactor - uRv.z * RV_FORCA * ( rvLargo.a - 0.42 ) * smoothstep( 0.25, 0.6, roughnessFactor ) + ( 0.5 - rvMiudo.b ) * 0.18 * RV_FORCA, 0.06, 1.0 );
	roughnessFactor = mix( roughnessFactor, 0.05, rvAgua );
#endif`;
  THREE.ShaderChunk.normal_fragment_maps += /* glsl */`
#if defined( TEM_RELEVO ) && ! defined( PECA )
	{
		vec3 rvLisa = normal; vec2 rvS = ( rvMiudo.rg - 0.5 ) * uRv2.x * ( 0.25 + 0.75 * rvPerto );
		vec3 rvW = rvEixo.y > 0.5 ? vec3( rvS.x, 0.0, rvS.y ) : rvEixo.x > 0.5 ? vec3( 0.0, rvS.y, rvS.x ) : vec3( rvS, 0.0 );
		#if defined( USE_MAP ) && ! defined( USE_NORMALMAP ) && ! defined( USE_BUMPMAP )
			vec3 rvL = vec3( 0.2126, 0.7152, 0.0722 ); float rvH = dot( texture2D( map, vMapUv ).rgb, rvL );
			vec2 rvD = vec2( dot( texture2D( map, vMapUv + dFdx( vMapUv ) ).rgb, rvL ) - rvH, dot( texture2D( map, vMapUv + dFdy( vMapUv ) ).rgb, rvL ) - rvH );
			// textura esticada na tela vira rampa, e rampa vira barro: o relevo dela some junto
			vec2 rvPx = fwidth( vMapUv * vec2( textureSize( map, 0 ) ) );
			normal = rvDobra( - vViewPosition, normal, clamp( rvD, -0.4, 0.4 ) * uRv.w * 2.0 * smoothstep( 0.12, 0.7, max( rvPx.x, rvPx.y ) ), faceDirection );
		#endif
		normal = normalize( normal - ( viewMatrix * vec4( rvW, 0.0 ) ).xyz ); normal = normalize( mix( normal, rvLisa, rvAgua * 0.97 ) );
	}
#endif`;
  const u = { uRelevo: { value: tex }, uRv: { value: _rv }, uRv2: { value: _rv2 } };
  for (const k of ['standard', 'physical', 'lambert', 'phong']) Object.assign(THREE.ShaderLib[k].uniforms, u);
}
remenda();

const fora = (o) => o.isSkinnedMesh || o.isBone || o.isPoints || o.isSprite || o.userData.semRelevo;
const serve = (m) => (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial) && !m.transparent && !m.alphaTest && !m.userData.semRelevo && !(m.emissiveIntensity > 0 && m.emissive?.getHex() > 0);
/* Modelo pronto, metal e coisa lisa já têm o próprio desenho: recebem só sujeira leve, sem buraco. */
const modelada = (m) => m.metalness > 0.4 || m.roughness < 0.35 || (m.map && m.map.flipY === false && !m.map.isDataTexture);
/* Marca os materiais parados do mapa. Peça que anda ou que a mão pega fica fora: o desenho escorregaria nela. */
export function daRelevo(scene, mundo) {
  if (!tex.image?.width || tex.image.width === 1) desenha();
  const soltos = new Set(); for (const p of mundo.pickups || []) p.mesh?.traverse((o) => soltos.add(o));
  const cx = new THREE.Box3(), tam = new THREE.Vector3(), maior = new Map();
  const mede = (o) => { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); cx.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).getSize(tam); const l = [tam.x, tam.y, tam.z].sort((a, b) => b - a); return { chao: tam.x * tam.z > 80 && Math.min(tam.x, tam.z) > 5, vao: o.isInstancedMesh ? l[0] : l[1] }; };
  const anda = (o) => { if (fora(o) || soltos.has(o)) return; if (o.isGroup || o.isObject3D) { let gente = false; if (o !== scene) o.children.forEach((c) => { if (c.isBone) gente = true; }); if (gente) return; }
    if (o.isMesh) { let t; for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && serve(m)) { t ||= mede(o); const v = maior.get(m); maior.set(m, v ? { chao: v.chao || t.chao, vao: Math.max(v.vao, t.vao) } : t); } }
    for (const c of o.children) anda(c); };
  scene.updateMatrixWorld(); anda(scene);
  for (const [m, t] of maior) { m.defines = { ...m.defines, RELEVO: '' }; if (t.chao) m.defines.CHAO = ''; if (t.vao < 2.4 || modelada(m)) m.defines.PECA = ''; m.needsUpdate = true; }
  return maior.size;
}
export const parRelevo = { mancha: (v) => { _rv[0] = v; }, grao: (v) => { _rv[1] = v; }, liso: (v) => { _rv[2] = v; }, fundo: (v) => { _rv[3] = v; }, onda: (v) => { _rv2[0] = v; }, molhado: (v) => { _rv2[1] = v; } };
