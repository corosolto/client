/* Passes de tela do mundo: oclusão fina, sombra de contato, sol na poeira, reflexo, quadro acumulado e borrão de câmera.
   Ordem, custo e chaves de URL em docs/docs/render-pipeline.md. */
import * as THREE from 'three';
import { Pass, FullScreenQuad } from '../vendor/addons/postprocessing/Pass.js';

const FUMACAS = 8, AMOSTRAS = 8, APOIOS = 18;
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const BASE = /* glsl */`
	varying vec2 vUv;
	uniform sampler2D tFundo; uniform mat4 uProj; uniform mat4 uInvProj; uniform vec2 uPerto; uniform float uQuadro;
	float zVista( float d ) { return ( uPerto.x * uPerto.y ) / ( ( uPerto.y - uPerto.x ) * d - uPerto.y ); }
	vec3 vista( vec2 uv, float d ) { vec4 p = uInvProj * vec4( vec3( uv, d ) * 2.0 - 1.0, 1.0 ); return p.xyz / p.w; }
	float ruido( vec2 p ) { return fract( 52.9829189 * fract( dot( p + 5.588238 * uQuadro, vec2( 0.06711056, 0.00583715 ) ) ) ); }
	vec3 normalDe( vec2 uv, vec3 p, vec2 e ) {
		vec3 a = vista( uv - vec2( e.x, 0.0 ), texture2D( tFundo, uv - vec2( e.x, 0.0 ) ).x ), b = vista( uv + vec2( e.x, 0.0 ), texture2D( tFundo, uv + vec2( e.x, 0.0 ) ).x );
		vec3 c = vista( uv - vec2( 0.0, e.y ), texture2D( tFundo, uv - vec2( 0.0, e.y ) ).x ), d = vista( uv + vec2( 0.0, e.y ), texture2D( tFundo, uv + vec2( 0.0, e.y ) ).x );
		vec3 dx = abs( b.z - p.z ) < abs( p.z - a.z ) ? b - p : p - a, dy = abs( d.z - p.z ) < abs( p.z - c.z ) ? d - p : p - c;
		vec3 n = normalize( cross( dx, dy ) ); return dot( n, - p ) < 0.0 ? - n : n;
	}
`;
/* Fumaça de granada não escreve profundidade: x = quanto ela tapa deste ponto, y = a que distância começa.
   O raio dela é o que tapa a visão no jogo, 18% maior que a nuvem que se vê: usado inteiro, abre um halo em volta. */
const NUVEM = /* glsl */`uniform vec4 uFumaca[ ${FUMACAS} ]; uniform float uFumacaOp[ ${FUMACAS} ];
	vec2 nuvem( vec3 p ) {
		vec2 c = vec2( 0.0, 1e3 ); float longe = length( p ); vec3 dir = p / longe;
		for ( int i = 0; i < ${FUMACAS}; i++ ) {
			if ( uFumacaOp[ i ] <= 0.0 ) continue;
			float meio = dot( uFumaca[ i ].xyz, dir ); vec3 fora = uFumaca[ i ].xyz - dir * meio;
			float corda = sqrt( max( 0.0, uFumaca[ i ].w * uFumaca[ i ].w - dot( fora, fora ) ) ), entra = clamp( meio - corda, 0.0, longe );
			float tapa = uFumacaOp[ i ] * smoothstep( 1.2, 3.2, clamp( meio + corda, 0.0, longe ) - entra ); if ( tapa > c.x ) c = vec2( tapa, entra );
		}
		return c;
	}`;
const MEIA = /* glsl */`
	#include <packing>
	${BASE}
	uniform vec2 uTexel; uniform vec4 uAo;
	${NUVEM}
	uniform vec4 uApoio[ ${APOIOS} ]; uniform int uApoios;
	uniform sampler2D tSol; uniform mat4 uSolMat; uniform mat4 uMundo; uniform vec3 uSolDir; uniform float uTemSol; uniform vec4 uAr;
	float noSol( vec3 w, float folga ) {
		vec3 q = ( uSolMat * vec4( w, 1.0 ) ).xyz;
		if ( min( q.x, q.y ) < 0.0 || max( q.x, max( q.y, q.z ) ) > 1.0 ) return 1.0;
		return step( q.z - folga, unpackRGBAToDepth( texture2D( tSol, q.xy ) ) );
	}
	void main() {
		float d = texture2D( tFundo, vUv ).x, ceu = step( 0.99999, d );
		vec3 p = vista( vUv, d ); float dist = length( p ), giro = ruido( gl_FragCoord.xy );
		float ao = 1.0, contato = 1.0, ar = 0.0; vec2 fumo = nuvem( p );
		if ( ceu < 0.5 ) {
			vec3 n = normalDe( vUv, p, uTexel );
			float raioUv = uAo.x * uProj[ 1 ][ 1 ] * 0.5 / max( - p.z, 0.3 ), occ = 0.0;
			for ( int i = 0; i < ${AMOSTRAS}; i++ ) {
				float r = ( float( i ) + giro ) / ${AMOSTRAS.toFixed(1)}, a = ( float( i ) + giro ) * 2.3999632 + giro * 6.2831853;
				vec2 uv = vUv + vec2( cos( a ) * uProj[ 0 ][ 0 ] / uProj[ 1 ][ 1 ], sin( a ) ) * min( raioUv, 0.16 ) * r;
				vec3 v = vista( uv, texture2D( tFundo, uv ).x ) - p; float vv = dot( v, v );
				vec2 dentro = step( vec2( 0.0 ), uv ) * step( uv, vec2( 1.0 ) );
				occ += dentro.x * dentro.y * max( 0.0, dot( v, n ) - uAo.w * ( 1.0 - 0.06 * p.z ) ) * max( 0.0, 1.0 - vv / ( uAo.x * uAo.x ) ) / ( vv + 0.012 );
			}
			ao = pow( clamp( 1.0 - occ * uAo.y / ${AMOSTRAS.toFixed(1)}, 0.0, 1.0 ), uAo.z );
			float pisa = 0.0;
			for ( int i = 0; i < ${APOIOS}; i++ ) { if ( i >= uApoios ) break; vec3 v = uApoio[ i ].xyz - p; float d2 = dot( v, v ), r2 = uApoio[ i ].w; pisa += max( 0.0, dot( v, n ) ) * r2 / max( d2 * sqrt( d2 ), 1e-4 ) * step( d2, r2 * 40.0 ); }
			ao = mix( ao * ( 1.0 - min( pisa, 0.82 ) ), 1.0, fumo.x );
			if ( uTemSol > 0.5 && dot( n, uSolDir ) > 0.02 && dist < 40.0 ) {
				float passo = max( 0.34, dist * 0.025 ) / 14.0;
				vec3 o = p + n * ( 0.006 + dist * 0.0009 );
				for ( int i = 0; i < 14; i++ ) {
					vec3 s = o + uSolDir * passo * ( float( i ) + giro ); vec4 c = uProj * vec4( s, 1.0 ); vec2 uv = c.xy / c.w * 0.5 + 0.5;
					float falta = zVista( texture2D( tFundo, uv ).x ) - s.z;
					if ( falta > 0.004 + dist * 0.0006 && falta < 0.16 + passo * 2.0 ) { contato = float( i ) / 20.0; break; }
				}
				contato = mix( contato, 1.0, max( fumo.x, smoothstep( 24.0, 40.0, dist ) ) );
				if ( contato < 1.0 ) contato = max( contato, 1.0 - noSol( ( uMundo * vec4( p + n * 0.05, 1.0 ) ).xyz, 0.0006 ) );
			}
		}
		if ( uTemSol > 0.5 && uAr.x > 0.0 ) {
			float ate = min( dist, uAr.y ); vec3 dir = p / dist;
			for ( int i = 0; i < 12; i++ ) {
				float s = ate * pow( ( float( i ) + giro ) / 12.0, 1.4 ); vec3 w = ( uMundo * vec4( dir * s, 1.0 ) ).xyz;
				float seg = ate * 1.4 * pow( ( float( i ) + giro ) / 12.0, 0.4 ) / 12.0;
				ar += noSol( w, 0.0004 ) * ( 1.0 - fumo.x * step( fumo.y, s ) ) * seg * exp( - max( 0.0, w.y - uAr.z ) * 0.16 );
			}
			ar = sqrt( clamp( ar / uAr.y, 0.0, 1.0 ) );
		}
		gl_FragColor = vec4( ao, contato, ar, clamp( sqrt( - p.z / 80.0 ), 0.0, 1.0 ) );
	}`;
const BORRA = /* glsl */`
	varying vec2 vUv; uniform sampler2D tMeia; uniform vec2 uTexel;
	void main() {
		vec4 c = texture2D( tMeia, vUv ), s = vec4( 0.0 ); float k = 0.0;
		for ( int y = -2; y <= 1; y++ ) for ( int x = -2; x <= 1; x++ ) {
			vec4 v = texture2D( tMeia, vUv + ( vec2( float( x ), float( y ) ) + 0.5 ) * uTexel );
			float w = exp( - abs( v.a - c.a ) * 90.0 ); s += v * w; k += w;
		}
		gl_FragColor = vec4( k > 0.0 ? s.rgb / k : c.rgb, c.a );
	}`;
/* Alfa do mundo: 1 = fosco, 0,5 a 1 = o quanto espelha, 0 = personagem. Quem escreve é o material (luz-global) e a máscara. */
const APLICA = /* glsl */`
	${BASE}
	uniform sampler2D tDiffuse; uniform sampler2D tMeia; uniform vec2 uTexel; uniform vec2 uCheio; uniform vec4 uForca; uniform vec3 uCorSol; uniform vec3 uSolDir; uniform mat4 uMundo; uniform float uEspelho; uniform vec2 uOnda;
	uniform sampler2D tCeu; uniform highp sampler3D tCeuV; uniform vec4 uCeuMin; uniform vec4 uCeuEsc; uniform vec4 uCeuFora; uniform float uCeu;
	${NUVEM}
	vec4 meia( float z ) {
		vec2 q = vUv / uTexel - 0.5, f = fract( q ); vec2 b = ( floor( q ) + 0.5 ) * uTexel; float eu = clamp( sqrt( - z / 80.0 ), 0.0, 1.0 ), k = 0.0; vec4 s = vec4( 0.0 );
		for ( int i = 0; i < 4; i++ ) {
			vec2 o = vec2( i == 1 || i == 3 ? 1.0 : 0.0, i > 1 ? 1.0 : 0.0 ); vec4 v = texture2D( tMeia, b + o * uTexel );
			float w = ( o.x > 0.5 ? f.x : 1.0 - f.x ) * ( o.y > 0.5 ? f.y : 1.0 - f.y ) + 0.01; w *= exp( - abs( v.a - eu ) * 120.0 ) + 1e-4; s += v * w; k += w;
		}
		return s / k;
	}
	// água ondula e piso fosco espalha: sem isso a quina refletida vira um corte reto no chão
	vec3 ondula( vec3 p, vec3 n, float g ) {
		vec3 e = mat3( uMundo ) * n; if ( e.y < 0.9 ) return n;
		vec2 w = ( uMundo * vec4( p, 1.0 ) ).xz, q = w + 0.35 * sin( w.yx * 2.3 );
		vec2 o = uOnda.x * ( sin( vec2( q.x * 9.0 + q.y * 5.0, q.y * 8.0 - q.x * 6.0 ) ) + 0.6 * sin( vec2( q.y * 19.0 - q.x * 7.0, q.x * 17.0 + q.y * 11.0 ) ) );
		o += uOnda.y * ( vec2( g, fract( g * 7.31 + 0.37 ) ) - 0.5 );
		return normalize( n - vec3( o.x, 0.0, o.y ) * mat3( uMundo ) );
	}
	vec4 espelha( vec3 p, vec3 n ) {
		float g = ruido( gl_FragCoord.xy ), t = 0.06 + 0.10 * g, antes = 0.0; bool frente = true; vec3 r = reflect( normalize( p ), ondula( p, n, g ) );
		for ( int i = 0; i < 26; i++ ) {
			vec3 s = p + r * t; if ( s.z > - 0.1 ) return vec4( 0.0 );
			vec4 c = uProj * vec4( s, 1.0 ); vec2 uv = c.xy / c.w * 0.5 + 0.5;
			if ( uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 ) return vec4( 0.0 );
			float d = texture2D( tFundo, uv ).x, falta = zVista( d ) - s.z;
			bool fino = falta < ( t - antes ) * 1.5 + 0.15;
			if ( falta > 0.0 && ( fino || frente ) && d < 0.99999 ) {
				float a = antes, b = t;
				for ( int j = 0; j < 5; j++ ) { float m = ( a + b ) * 0.5; vec4 cc = uProj * vec4( p + r * m, 1.0 ); uv = cc.xy / cc.w * 0.5 + 0.5; if ( zVista( texture2D( tFundo, uv ).x ) > ( p + r * m ).z ) b = m; else a = m; }
				// parede vista de lado fica funda logo no primeiro passo: vale colada no chão ou se o raio cruzou mesmo a superfície
				vec3 h = p + r * b; vec4 hc = uProj * vec4( h, 1.0 ); vec2 hu = hc.xy / hc.w * 0.5 + 0.5; frente = false;
				if ( ! fino && ( t > 0.6 || falta > 1.2 ) && zVista( texture2D( tFundo, hu ).x ) - h.z > 0.06 + b * 0.05 ) { antes = t; t *= 1.20 + 0.06 * g; t += 0.03; continue; }
				vec2 beira = smoothstep( vec2( 0.0 ), vec2( 0.09 ), uv ) * smoothstep( vec2( 0.0 ), vec2( 0.09 ), 1.0 - uv );
				return vec4( min( texture2D( tDiffuse, uv ).rgb, vec3( 8.0 ) ), beira.x * beira.y * ( 1.0 - smoothstep( 18.0, 34.0, t ) ) );
			}
			frente = falta <= 0.0; antes = t; t *= 1.20 + 0.06 * g; t += 0.03;
		}
		return vec4( 0.0 );
	}
	// o que o material já pôs de céu neste pixel: sai antes de entrar a parede, senão a poça reflete os dois
	vec3 ceuEm( vec3 p, vec3 n ) {
		vec3 w = ( uMundo * vec4( p, 1.0 ) ).xyz, g = mat3( uMundo ) * n, r = normalize( mat3( uMundo ) * reflect( normalize( p ), n ) );
		vec3 q = ( ( w + g * uCeuEsc.w ).xzy - uCeuMin.xyz ) * uCeuEsc.xyz, borda = min( q, 1.0 - q ) * vec3( 24.0, 24.0, 12.0 );
		vec4 v = mix( uCeuFora, textureLod( tCeuV, q, 0.0 ), clamp( min( borda.x, min( borda.y, borda.z ) ), 0.0, 1.0 ) ), para = vec4( r, 1.0 );
		vec2 uv = vec2( atan( r.z, r.x ) * 0.15915494 + 0.5, asin( clamp( r.y, - 1.0, 1.0 ) ) * 0.31830989 + 0.5 );
		return textureLod( tCeu, uv, 0.0 ).rgb * uCeu * clamp( dot( v, para ) / max( dot( uCeuFora, para ), 1e-3 ), 0.0, 1.2 );
	}
	void main() {
		vec4 t = texture2D( tDiffuse, vUv ); float d = texture2D( tFundo, vUv ).x; vec3 p = vista( vUv, d ), c = t.rgb; vec4 m = meia( p.z );
		float a = clamp( t.a, 0.0, 1.0 ), gente = 1.0 - step( 0.25, a );
		if ( d < 0.99999 ) {
			float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
			float ao = mix( 1.0, m.r, uForca.x * ( 1.0 - 0.45 * smoothstep( 0.3, 2.2, l ) ) );
			c *= vec3( ao ) + ( 1.0 - ao ) * ao * 0.5 * clamp( c / max( l, 1e-3 ), 0.0, 2.0 );
			c *= mix( 1.0, m.g, uForca.y * ( 1.0 - 0.6 * gente ) );
			// na beira de um personagem o alfa é mistura, não espelho
			if ( uEspelho > 0.0 && a > 0.4 && a < 0.985 && min( min( texture2D( tDiffuse, vUv + vec2( uCheio.x, 0.0 ) ).a, texture2D( tDiffuse, vUv - vec2( uCheio.x, 0.0 ) ).a ), min( texture2D( tDiffuse, vUv + vec2( 0.0, uCheio.y ) ).a, texture2D( tDiffuse, vUv - vec2( 0.0, uCheio.y ) ).a ) ) > 0.4 ) {
				vec3 n = normalDe( vUv, p, uCheio * 2.0 ); vec4 e = espelha( p, n ); float f = e.a * ( 1.0 - a ) * 2.0 * uEspelho * ( 1.0 - nuvem( p ).x );
				c = uCeu > 0.0 ? max( c - ceuEm( p, n ) * f, c * 0.12 ) + e.rgb * f : mix( c, e.rgb, f );
			}
		}
		vec3 dir = normalize( p ); float mu = dot( dir, uSolDir ), g = 0.72;
		float fase = 0.30 + 0.70 * ( 1.0 - g * g ) / pow( 1.0 + g * g - 2.0 * g * mu, 1.5 ) * 0.42;
		c += uCorSol * m.b * m.b * fase * uForca.z;
		float s = c.r + c.g + c.b; if ( ! ( s >= 0.0 && s < 60000.0 ) ) c = vec3( 0.0 );
		gl_FragColor = vec4( c, t.a );
	}`;
const ACUMULA = /* glsl */`
	${BASE}
	uniform sampler2D tDiffuse; uniform sampler2D tAntes; uniform mat4 uVolta; uniform vec2 uTexel; uniform vec2 uTreme; uniform float uTem; uniform vec2 uPeso;
	// pixel inválido entraria na média dos vizinhos e tomaria a tela em poucos quadros
	vec3 ida( vec3 c ) { float s = c.r + c.g + c.b; if ( ! ( s >= 0.0 && s < 60000.0 ) ) return vec3( 0.0 ); c = max( c, vec3( 0.0 ) ); return c / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); }
	vec3 vinda( vec3 c ) { return c / max( 1e-4, 1.0 - max( c.r, max( c.g, c.b ) ) ); }
	vec3 yco( vec3 c ) { return vec3( dot( c, vec3( 0.25, 0.5, 0.25 ) ), dot( c, vec3( 0.5, 0.0, -0.5 ) ), dot( c, vec3( -0.25, 0.5, -0.25 ) ) ); }
	vec3 rgb( vec3 c ) { return vec3( c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z ); }
	vec3 antes( vec2 uv ) {
		vec2 s = uv / uTexel, c = floor( s - 0.5 ) + 0.5, f = s - c, w0 = f * ( -0.5 + f * ( 1.0 - 0.5 * f ) ), w1 = 1.0 + f * f * ( -2.5 + 1.5 * f ), w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) ), w3 = f * f * ( -0.5 + 0.5 * f );
		vec2 w12 = w1 + w2, u0 = ( c - 1.0 ) * uTexel, u3 = ( c + 2.0 ) * uTexel, u12 = ( c + w2 / w12 ) * uTexel;
		vec4 r = vec4( texture2D( tAntes, vec2( u12.x, u0.y ) ).rgb, 1.0 ) * ( w12.x * w0.y ) + vec4( texture2D( tAntes, vec2( u0.x, u12.y ) ).rgb, 1.0 ) * ( w0.x * w12.y ) + vec4( texture2D( tAntes, u12 ).rgb, 1.0 ) * ( w12.x * w12.y ) + vec4( texture2D( tAntes, vec2( u3.x, u12.y ) ).rgb, 1.0 ) * ( w3.x * w12.y ) + vec4( texture2D( tAntes, vec2( u12.x, u3.y ) ).rgb, 1.0 ) * ( w12.x * w3.y );
		return max( r.rgb / r.a, vec3( 0.0 ) );
	}
	void main() {
		vec4 eu = texture2D( tDiffuse, vUv ); vec3 c = yco( ida( eu.rgb ) ), m1 = c, m2 = c * c; float perto = 1.0, gente = eu.a; vec2 onde = vUv;
		for ( int i = 0; i < 8; i++ ) {
			vec2 o = i == 0 ? vec2( -1, 0 ) : i == 1 ? vec2( 1, 0 ) : i == 2 ? vec2( 0, -1 ) : i == 3 ? vec2( 0, 1 ) : i == 4 ? vec2( -1, -1 ) : i == 5 ? vec2( 1, -1 ) : i == 6 ? vec2( -1, 1 ) : vec2( 1, 1 );
			vec4 v = texture2D( tDiffuse, vUv + o * uTexel ); vec3 y = yco( ida( v.rgb ) ); m1 += y; m2 += y * y; gente = min( gente, v.a );
			float d = texture2D( tFundo, vUv + o * uTexel ).x; if ( d < perto ) { perto = d; onde = vUv + o * uTexel; }
		}
		m1 /= 9.0; vec3 dv = sqrt( max( m2 / 9.0 - m1 * m1, vec3( 0.0 ) ) );
		float d = texture2D( tFundo, vUv ).x; if ( d < perto ) { perto = d; onde = vUv; }
		vec4 q = uVolta * vec4( vec3( onde, perto ) * 2.0 - 1.0, 1.0 ); vec2 mov = q.xy / q.w * 0.5 + 0.5 - onde, uv = vUv + mov;
		float vale = uTem * step( 0.0, uv.x ) * step( uv.x, 1.0 ) * step( 0.0, uv.y ) * step( uv.y, 1.0 ), px = length( mov / uTexel );
		vec3 h = yco( ida( antes( uv ) ) ), lar = dv * mix( 2.0, 0.9, clamp( px / 6.0, 0.0, 1.0 ) ) + 0.0006;
		vec3 k = ( h - m1 ) / lar; float ma = max( abs( k.x ), max( abs( k.y ), abs( k.z ) ) ); if ( ma > 1.0 ) h = m1 + ( h - m1 ) / ma;
		float w = vale * mix( uPeso.x, 0.80, clamp( px / 40.0, 0.0, 1.0 ) ); w = mix( uPeso.y * vale, w, step( 0.25, gente ) );
		gl_FragColor = vec4( vinda( rgb( mix( c, h, w ) ) ), eu.a );
	}`;
const SAIDA = /* glsl */`
	${BASE}
	uniform sampler2D tDiffuse; uniform mat4 uVolta; uniform vec2 uTexel; uniform float uBorrao; uniform float uNitidez;
	void main() {
		vec4 eu = texture2D( tDiffuse, vUv ); vec3 c = max( eu.rgb, vec3( 0.0 ) );
		float d = texture2D( tFundo, vUv ).x; vec4 q = uVolta * vec4( vec3( vUv, d ) * 2.0 - 1.0, 1.0 ); vec2 mov = ( vUv - ( q.xy / q.w * 0.5 + 0.5 ) ) * uBorrao; float n = length( mov );
		if ( n > 0.022 ) mov *= 0.022 / n;
		float px = length( mov / uTexel );
		if ( px > 1.5 && eu.a > 0.25 ) {
			float g = ruido( gl_FragCoord.xy ), k = 1.0;
			for ( int i = 0; i < 7; i++ ) { vec4 v = texture2D( tDiffuse, vUv + mov * ( ( float( i ) + g ) / 7.0 - 0.5 ) ); float w = step( 0.25, v.a ); c += v.rgb * w; k += w; }
			c /= k;
		} else if ( uNitidez > 0.0 ) {
			vec3 b = max( ( texture2D( tDiffuse, vUv + vec2( uTexel.x, 0.0 ) ).rgb + texture2D( tDiffuse, vUv - vec2( uTexel.x, 0.0 ) ).rgb + texture2D( tDiffuse, vUv + vec2( 0.0, uTexel.y ) ).rgb + texture2D( tDiffuse, vUv - vec2( 0.0, uTexel.y ) ).rgb ) * 0.25, vec3( 0.0 ) );
			float lc = dot( c, vec3( 0.33 ) ), lb = dot( b, vec3( 0.33 ) ); c *= clamp( 1.0 + uNitidez * ( lc - lb ) / ( max( lc, lb ) + 0.02 ), 0.72, 1.35 );
		}
		gl_FragColor = vec4( c, eu.a );
	}`;

const mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
const _p = new THREE.Vector3(), _o = new THREE.Vector3();
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export class LuzDeTela extends Pass {
  constructor(camera, { fumacas = [], fundo, sol = () => null, cena } = {}) {
    super(); this.camera = camera; this.cena = cena; this.gente = []; this.fumacas = fumacas; this.fundo = fundo; this.sol = sol; this.needsSwap = true; this.quadro = 0;
    this.par = { ao: 1, contato: 0.85, ar: 1, espelho: 1, parado: 0 };
    const alvo = () => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.UnsignedByteType });
    this.a = alvo(); this.b = alvo();
    this.base = { tFundo: { value: null }, uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uPerto: { value: new THREE.Vector2() }, uQuadro: { value: 0 } };
    this.comum = { uTexel: { value: new THREE.Vector2() }, uSolDir: { value: new THREE.Vector3(0, 1, 0) }, uMundo: { value: new THREE.Matrix4() } };
    const fumo = { uFumaca: { value: Array.from({ length: FUMACAS }, () => new THREE.Vector4()) }, uFumacaOp: { value: new Array(FUMACAS).fill(0) } };
    this.meia = mat(MEIA, { ...this.base, ...this.comum, ...fumo, uAo: { value: new THREE.Vector4(0.7, 0.55, 1.25, 0.012) }, uApoio: { value: Array.from({ length: APOIOS }, () => new THREE.Vector4()) }, uApoios: { value: 0 }, tSol: { value: null }, uSolMat: { value: new THREE.Matrix4() }, uTemSol: { value: 0 }, uAr: { value: new THREE.Vector4(1, 60, 0, 0) } });
    this.borra = mat(BORRA, { tMeia: { value: this.a.texture }, uTexel: this.comum.uTexel });
    this.aplica = mat(APLICA, { ...this.base, ...this.comum, ...fumo, tDiffuse: { value: null }, tMeia: { value: this.b.texture }, uCheio: { value: new THREE.Vector2() }, uForca: { value: new THREE.Vector4() }, uCorSol: { value: new THREE.Vector3() }, uEspelho: { value: 0 }, uOnda: { value: new THREE.Vector2(0.012, 0.04) }, tCeu: { value: null }, tCeuV: { value: null }, uCeuMin: { value: new THREE.Vector4() }, uCeuEsc: { value: new THREE.Vector4() }, uCeuFora: { value: new THREE.Vector4() }, uCeu: { value: 0 } });
    this.fq = new FullScreenQuad(this.meia);
  }
  setSize(w, h) { const x = Math.max(2, w >> 1), y = Math.max(2, h >> 1); this.a.setSize(x, y); this.b.setSize(x, y); this.comum.uTexel.value.set(1 / x, 1 / y); this.aplica.uniforms.uCheio.value.set(1 / w, 1 / h); }
  render(renderer, escreve, le) {
    const c = this.camera, u = this.base, m = this.meia.uniforms, f = this.aplica.uniforms, s = this.sol(); this.quadro = (this.quadro + 1) % 64;
    u.tFundo.value = this.fundo(); u.uProj.value.copy(c.projectionMatrix); u.uInvProj.value.copy(c.projectionMatrixInverse); u.uPerto.value.set(c.near, c.far); u.uQuadro.value = this.par.parado ? 0 : this.quadro;
    this.comum.uMundo.value.copy(c.matrixWorld);
    const mapa = s?.luz.shadow.map; m.uTemSol.value = mapa ? 1 : 0;
    if (mapa) { m.tSol.value = mapa.texture; m.uSolMat.value.copy(s.luz.shadow.matrix); this.comum.uSolDir.value.copy(s.dir).transformDirection(c.matrixWorldInverse); f.uCorSol.value.copy(s.cor); m.uAr.value.set(this.par.ar, 60, s.chao || 0, 0); }
    for (let i = 0; i < FUMACAS; i++) { const n = this.fumacas[i]; m.uFumacaOp.value[i] = n ? n.op : 0; if (n) { _p.copy(n.center).applyMatrix4(c.matrixWorldInverse); m.uFumaca.value[i].set(_p.x, _p.y, _p.z, n.radius * 0.82); } }
    this._pisam(c, m);
    renderer.setRenderTarget(this.a); this.fq.material = this.meia; this.fq.render(renderer);
    renderer.setRenderTarget(this.b); this.fq.material = this.borra; this.fq.render(renderer);
    f.tDiffuse.value = le.texture; f.uForca.value.set(this.par.ao, this.par.contato, mapa ? this.par.ar * (s.ar ?? 0.05) : 0, 0); f.uEspelho.value = this.par.espelho;
    const q = this.ceu; f.uCeu.value = q ? q.ganho : 0; if (q) { f.tCeu.value = q.tela; f.tCeuV.value = q.volume; f.uCeuMin.value.fromArray(q.min); f.uCeuEsc.value.fromArray(q.esc); f.uCeuFora.value.fromArray(q.fora); }
    renderer.setRenderTarget(this.renderToScreen ? null : escreve); this.fq.material = this.aplica; this.fq.render(renderer);
  }
  /* Pé e quadril de quem está perto viram esferas que tapam a luz do chão: a sombra de contato existe também fora do sol. */
  _pisam(c, m) {
    if (this.cena && this.quadro % 30 === 1) { const vistos = new Set(); this.gente = []; this.cena.traverse((o) => { const b = o.isSkinnedMesh && o.skeleton?.bones; if (!b || vistos.has(b[0])) return; vistos.add(b[0]); const acha = (r) => b.find((x) => r.test(x.name)), g = { o, pes: [acha(/LeftFoot$/), acha(/RightFoot$/)], quadril: acha(/Hips$/) }; if (g.pes[0] && g.pes[1] && g.quadril) this.gente.push(g); }); }
    const olho = _o.setFromMatrixPosition(c.matrixWorld), v = this.meia.uniforms.uApoio.value; let n = 0;
    for (const g of this.gente) { let vivo = true; for (let o = g.o; o && vivo; o = o.parent) vivo = o.visible; g.d = vivo ? _p.setFromMatrixPosition(g.quadril.matrixWorld).distanceToSquared(olho) : 1e9; }
    this.gente.sort((a, b) => a.d - b.d);
    for (const g of this.gente) { if (g.d > 900 || n + 3 > APOIOS) break; for (const [b, r] of [[g.pes[0], 0.026], [g.pes[1], 0.026], [g.quadril, 0.11]]) { _p.setFromMatrixPosition(b.matrixWorld).applyMatrix4(c.matrixWorldInverse); v[n++].set(_p.x, _p.y, _p.z, r); } }
    m.uApoios.value = n;
  }
  dispose() { this.a.dispose(); this.b.dispose(); this.meia.dispose(); this.borra.dispose(); this.aplica.dispose(); this.fq.dispose(); }
}

/* Quadro acumulado: treme a câmera menos de um pixel, busca o quadro anterior pela profundidade e mistura. */
export class QuadroAcumulado extends Pass {
  constructor(camera, { fundo } = {}) {
    super(); this.camera = camera; this.fundo = fundo; this.needsSwap = false; this.i = 0; this.tem = false; this.par = { peso: 0.92, gente: 0.45, borrao: 0.45, nitidez: 0.35 };
    const alvo = () => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType });
    this.h = [alvo(), alvo()]; this.vp = new THREE.Matrix4(); this.vpAntes = new THREE.Matrix4(); this.volta = new THREE.Matrix4(); this.limpa = new THREE.Matrix4(); this.onde = new THREE.Vector3(1e9, 0, 0);
    this.base = { tFundo: { value: null }, uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uPerto: { value: new THREE.Vector2() }, uQuadro: { value: 0 }, uVolta: { value: this.volta }, uTexel: { value: new THREE.Vector2() } };
    this.acumula = mat(ACUMULA, { ...this.base, tDiffuse: { value: null }, tAntes: { value: null }, uTreme: { value: new THREE.Vector2() }, uTem: { value: 0 }, uPeso: { value: new THREE.Vector2() } });
    this.saida = mat(SAIDA, { ...this.base, tDiffuse: { value: null }, uBorrao: { value: 0 }, uNitidez: { value: 0 } });
    this.fq = new FullScreenQuad(this.acumula);
  }
  setSize(w, h) { this.w = w; this.alt = h; for (const x of this.h) x.setSize(w, h); this.base.uTexel.value.set(1 / w, 1 / h); this.tem = false; }
  treme(camera) {
    this.camera = camera; this.i = (this.i + 1) % 16; this.limpa.copy(camera.projectionMatrix);
    const e = camera.projectionMatrix.elements; e[8] += (halton(this.i + 1, 2) - 0.5) * 2 / this.w; e[9] += (halton(this.i + 1, 3) - 0.5) * 2 / this.alt;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); this.tremida = true;
  }
  firma() { if (!this.tremida) return; this.tremida = false; this.camera.projectionMatrix.copy(this.limpa); this.camera.projectionMatrixInverse.copy(this.limpa).invert(); }
  render(renderer, escreve, le) {
    const c = this.camera, a = this.acumula.uniforms, s = this.saida.uniforms, agora = performance.now(), dt = Math.min(100, agora - (this.t || agora)) || 16; this.t = agora;
    this.vp.multiplyMatrices(this.limpa, c.matrixWorldInverse);
    // renascer ou trocar de câmera corta a cena: nada do quadro anterior serve
    _p.setFromMatrixPosition(c.matrixWorld); if (_p.distanceToSquared(this.onde) > 6) this.tem = false; this.onde.copy(_p);
    // do pixel deste quadro (sem o tremor) para o mundo, e dele para a tela do quadro anterior
    this.volta.copy(this.vp).invert().premultiply(this.vpAntes); if (!this.tem) this.volta.identity();
    this.base.tFundo.value = this.fundo(); this.base.uPerto.value.set(c.near, c.far); this.base.uQuadro.value = this.i;
    a.tDiffuse.value = le.texture; a.tAntes.value = this.h[1].texture; a.uTem.value = this.tem ? 1 : 0; a.uPeso.value.set(this.par.peso, this.par.gente);
    renderer.setRenderTarget(this.h[0]); this.fq.material = this.acumula; this.fq.render(renderer);
    s.tDiffuse.value = this.h[0].texture; s.uBorrao.value = this.tem && this.borra !== false ? this.par.borrao * Math.min(2, 16.7 / dt) : 0; s.uNitidez.value = this.par.nitidez;
    // gravar no alvo cuja profundidade está sendo lida apaga o quadro: sai pelo outro
    this.needsSwap = le.depthTexture === this.base.tFundo.value;
    renderer.setRenderTarget(this.renderToScreen ? null : this.needsSwap ? escreve : le); this.fq.material = this.saida; this.fq.render(renderer);
    this.h.reverse(); this.vpAntes.copy(this.vp); this.tem = true; this.firma();
  }
  dispose() { for (const x of this.h) x.dispose(); this.acumula.dispose(); this.saida.dispose(); this.fq.dispose(); }
}

/* O olho se acostuma: mede a claridade média do quadro na própria placa e puxa a exposição devagar. */
export class Olho extends Pass {
  constructor({ alvo = 0.2 } = {}) {
    super(); this.needsSwap = false; this.par = { alvo, forca: 0.75, min: 0.8, max: 2.4, segundos: 0.9 };
    this.h = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    this.m = mat(/* glsl */`
	uniform sampler2D tDiffuse; uniform sampler2D tAntes; uniform vec4 uPar; uniform float uMistura; uniform float uTela;
	vec3 le( vec2 uv ) { vec3 c = texture2D( tDiffuse, uv ).rgb; return uTela > 0.5 ? mix( pow( ( max( c, 0.0 ) + 0.055 ) / 1.055, vec3( 2.4 ) ), c / 12.92, step( c, vec3( 0.04045 ) ) ) : c; }
	void main() {
		float s = 0.0, k = 0.0;
		for ( int y = 0; y < 9; y++ ) for ( int x = 0; x < 12; x++ ) {
			vec2 uv = vec2( ( float( x ) + 0.5 ) / 12.0, ( float( y ) + 0.5 ) / 9.0 ), c = uv - 0.5; float w = exp( - dot( c, c ) * 5.0 ) * ( uv.y > 0.62 ? 0.35 : 1.0 );
			s += w * log2( clamp( dot( le( uv ), vec3( 0.2126, 0.7152, 0.0722 ) ), 0.004, 6.0 ) ); k += w;
		}
		float alvo = clamp( pow( uPar.x / exp2( s / k ), uPar.y ), uPar.z, uPar.w ), antes = texture2D( tAntes, vec2( 0.5 ) ).r;
		gl_FragColor = vec4( mix( antes, alvo, uMistura ), 0.0, 0.0, 1.0 );
	}`, { tDiffuse: { value: null }, tAntes: { value: null }, uPar: { value: new THREE.Vector4() }, uMistura: { value: 1 }, uTela: { value: 0 } });
    this.fq = new FullScreenQuad(this.m); this.tem = false;
  }
  setSize() {}
  get textura() { return this.h[1].texture; }
  render(renderer, escreve, le) {
    const u = this.m.uniforms, p = this.par, agora = performance.now(), dt = Math.min(0.2, (agora - (this.t || agora)) / 1000); this.t = agora;
    u.tDiffuse.value = le.texture; u.tAntes.value = this.h[1].texture; u.uPar.value.set(p.alvo, p.forca, p.min, p.max); u.uMistura.value = this.tem ? 1 - Math.exp(-dt / p.segundos) : 1; this.tem = true;
    renderer.setRenderTarget(this.h[0]); this.fq.render(renderer); this.h.reverse();
  }
  /* Sem passe de tela o olho não acompanha o jogador: mede uma vez, de vários pontos do mapa, e devolve a média. */
  mede(renderer, vistas, foto, desenha) {
    if (!vistas.length) return 1;
    const alvo = renderer.getRenderTarget(), um = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), px = new Uint8Array(4);
    this.m.uniforms.uTela.value = +(foto.isXRRenderTarget === true); const m = mat('uniform sampler2D t; void main() { gl_FragColor = vec4( texture2D( t, vec2( 0.5 ) ).r / 2.55, 0.0, 0.0, 1.0 ); }', { t: { value: null } }), fq = new FullScreenQuad(m); let soma = 0;
    for (const v of vistas) {
      renderer.setRenderTarget(foto); renderer.clear(); desenha(v); this.tem = false; this.render(renderer, null, foto);
      m.uniforms.t.value = this.textura; renderer.setRenderTarget(um); fq.render(renderer); renderer.readRenderTargetPixels(um, 0, 0, 1, 1, px); soma += Math.log(Math.max(1, px[0]) / 100);
    }
    renderer.setRenderTarget(alvo); um.dispose(); m.dispose(); fq.dispose(); return Math.exp(soma / vistas.length);
  }
  dispose() { for (const x of this.h) x.dispose(); this.m.dispose(); this.fq.dispose(); }
}
