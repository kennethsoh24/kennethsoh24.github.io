// Ink: textures drawn in code and the brush-and-wash materials everything in the game uses.
import * as THREE from '../lib/three.js';
export const HEX = { paper: '#f7f5ee', ink: '#141416', yellow: '#efd93c', blue: '#5b82ee', red: '#c23318', grey: '#8f8f8d' };
export const C = h => new THREE.Color(h).convertLinearToSRGB();   // the materials work straight in display colours
export const T = { uTime: { value: 0 }, uBoil: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uLine: { value: 1 } };

let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
export const seedRnd = s => { sd = (s % 2147483646) + 1; }; export { rnd };
function noiseTex(n = 256) {
  const lat = f => Array.from({ length: f * f }, rnd), v = (g, f, x, y) => { x *= f; y *= f; const i = x | 0, j = y | 0, a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b), q = (p, r) => g[(p % f) + (r % f) * f]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - w) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * w; };
  const o = [4, 8, 16, 32, 64, 128].map(f => [f, lat(f)]), st = lat(128), d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = x / n, Y = y / n, s = (a, b) => { let t = 0, w = 0, k = 1; for (let i = a; i < b; i++) { t += v(o[i][1], o[i][0], X, Y) * k; w += k; k *= .55; } return t / w; };
    const i = (y * n + x) * 4, lo = s(0, 5), hi = s(2, 6), gr = v(o[5][1], 128, X, Y) * .55 + rnd() * .45; let sx = X * 6 % 1, dry = v(st, 128, X * .125, Y) * .7 + v(o[2][1], 16, X, Y) * .3;
    d[i] = Math.min(255, Math.max(0, (lo - .5) * 1.7 + .5) * 255); d[i + 1] = Math.min(255, Math.max(0, (hi - .5) * 1.7 + .5) * 255); d[i + 2] = gr * 255; d[i + 3] = dry * 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export const NOISE = noiseTex();
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
// one brush stroke through points: width swells and thins, edges break up
export function stroke(g, p, w, o = {}) {
  g.save(); g.fillStyle = g.strokeStyle = o.c || '#000'; g.lineCap = g.lineJoin = 'round'; const L = []; for (let i = 0; i < p.length - 1; i++) { const [x0, y0] = p[i], [x1, y1] = p[i + 1], n = Math.max(2, Math.hypot(x1 - x0, y1 - y0) / Math.max(1, w * .22) | 0); for (let k = 0; k < n; k++) L.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]); }
  const N = L.length, ph = rnd() * 9; L.forEach(([x, y], i) => { const t = i / N, q = (o.taper === false ? 1 : Math.min(1, .35 + t * 6) * Math.min(1, .15 + (1 - t) * 3.2)) * (.72 + .28 * Math.sin(t * 11 + ph)); g.globalAlpha = o.a ?? 1; g.beginPath(); g.ellipse(x + (rnd() - .5) * w * .12, y + (rnd() - .5) * w * .12, Math.max(.4, w * .5 * q), Math.max(.4, w * .42 * q), rnd() * 3, 0, 7); g.fill(); }); g.restore();
}
// ink drawn on armour: 1 crack · 2 plates and rivets · 3 ribs · 4 scribble · 5 lozenges (spear) · 6 face · 7 rings
function inkAtlas() {
  const S = 256, [c, g] = cv(S * 4, S * 2); g.fillStyle = '#fff'; g.fillRect(0, 0, S * 4, S * 2);
  const tile = (i, f) => { g.save(); g.beginPath(); g.rect(i % 4 * S, (i / 4 | 0) * S, S, S); g.clip(); g.translate(i % 4 * S, (i / 4 | 0) * S); f(); g.restore(); };
  tile(1, () => { for (const y of [70, 176]) { const p = []; for (let x = -10; x <= 266; x += 26) p.push([x, y + (rnd() - .5) * 46]); stroke(g, p, 6); } stroke(g, [[60, 20], [84, 66], [66, 104]], 6); stroke(g, [[190, 120], [172, 168], [204, 210]], 5); });
  tile(2, () => { stroke(g, [[-5, 128], [90, 124], [104, 150], [152, 150], [164, 126], [261, 128]], 7); for (const [x, y] of [[40, 60], [62, 66], [214, 190], [196, 60]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fillStyle = '#000'; g.fill(); } stroke(g, [[24, 180], [60, 200], [54, 236]], 6); });
  tile(3, () => { for (let k = 0; k < 6; k++) { const y = 26 + k * 40; stroke(g, [[8, y + 14], [70, y - 4], [128, y + 10], [186, y - 4], [248, y + 14]], 8); } stroke(g, [[128, -4], [126, 260]], 9, { taper: false }); });
  tile(4, () => { for (let k = -6; k < 16; k++) stroke(g, [[k * 20 + rnd() * 8, 260], [k * 20 + 90 + rnd() * 20, -6]], 4 + rnd() * 4, { a: .8 }); });
  tile(5, () => { g.fillStyle = '#000'; for (const y of [52, 128, 204]) { g.beginPath(); g.moveTo(128, y - 40); g.lineTo(168, y); g.lineTo(128, y + 40); g.lineTo(88, y); g.fill(); } });
  tile(6, () => { g.fillStyle = '#000'; for (const [x, y, a] of [[88, 120, .5], [170, 116, -.5], [104, 168, .3], [150, 172, -.4], [128, 60, 0]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillRect(-13, -4, 26, 8); g.restore(); } });
  tile(7, () => { for (const y of [40, 128, 214]) stroke(g, [[-6, y], [80, y + 5], [170, y - 4], [262, y]], 8, { taper: false }); });
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
export const ATLAS = inkAtlas();

const VERT_HEAD = `#include <common>
#include <skinning_pars_vertex>
attribute vec4 aux; attribute vec3 sn; uniform float uTime, uGrow, uPh;
varying vec4 vA; varying vec3 vP;
vec3 swayed( vec3 p ) { float w = aux.w; if ( w > 0.0 ) { float a = uTime * 1.9 + uPh - max( aux.z, 0.0 ) * 3.6; p.x += w * sin( a ); p.z += w * .7 * cos( a * .83 + 1.3 ); } return p; }`;
const SKIN = `mat4 bm = getBoneMatrix( skinIndex.x ); vec3 pp = swayed( position ); vec4 wp = bindMatrixInverse * ( bm * ( bindMatrix * vec4( pp, 1.0 ) ) ); vA = aux; vP = position; float sz = min( length( bm[0].xyz ), min( length( bm[1].xyz ), length( bm[2].xyz ) ) ) / length( modelMatrix[0].xyz ); if ( sz < .03 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }`;
const GROW = `if ( vA.z >= 0.0 && vA.z > uGrow ) discard;`;

// roles: 0 body 1 accent 2 red cloth 3 ink limbs 4 pale steel 5 eye 6 lamp
export const PAL = {
  b: ['#46464a', '#17171a', '#efd93c', '#b8941a', '#c23318', '#7c1a0a', '#232325', '#e9e6db'],
  w: ['#fbfaf5', '#b4bac4', '#5b82ee', '#2f4fae', '#c23318', '#7c1a0a', '#232325', '#fbfaf5'],
};
// which ring colour each side wears; the sketches show both pairings
export const ACC = { b: HEX.yellow, w: HEX.blue };
export function setRings(k) { const y = ['#efd93c', '#b8941a'], b = ['#5b82ee', '#2f4fae'], [p, q] = k ? [b, y] : [y, b]; [PAL.b[2], PAL.b[3]] = p; [PAL.w[2], PAL.w[3]] = q; ACC.b = p[0]; ACC.w = q[0]; }
export function bodyMat(side) {
  return new THREE.ShaderMaterial({
    uniforms: { ...T, uGrow: { value: 0 }, uPh: { value: 0 }, uPal: { value: PAL[side].map(C) }, uN: { value: NOISE }, uAt: { value: ATLAS }, uFlash: { value: 0 }, uEye: { value: 1 }, uDark: { value: side === 'b' ? 1 : 0 }, uL: { value: new THREE.Vector3(-.45, .8, .55).normalize() }, uFade: { value: 0 } },
    side: THREE.DoubleSide,
    vertexShader: VERT_HEAD + `varying vec3 vN, vV; varying vec2 vU; void main() { ${SKIN} vec3 n = mat3( bindMatrixInverse ) * ( mat3( bm ) * normal ); vN = normalize( normalMatrix * n ); vec4 mv = modelViewMatrix * vec4( wp.xyz, 1.0 ); vV = mv.xyz; vU = uv; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uPal[8], uL; uniform sampler2D uN, uAt; uniform float uGrow, uFlash, uEye, uDark, uTime, uFade; varying vec4 vA; varying vec3 vP, vN, vV; varying vec2 vU;
    void main() { ${GROW}
      vec3 N = normalize( vN ); if ( ! gl_FrontFacing ) N = -N; vec3 L = normalize( ( viewMatrix * vec4( uL, 0.0 ) ).xyz );
      vec4 n = texture2D( uN, vP.xy * .85 + vP.zz * vec2( .7, .4 ) ), n2 = texture2D( uN, vP.xy * 2.7 + vP.zx * 1.3 );
      if ( uFade > 0.0 && n.g * .8 + n2.b * .2 < uFade ) discard;
      float role = vA.x, d = dot( N, L ) * .5 + .5 + ( n.r - .5 ) * .5 + ( n2.g - .5 ) * .14;
      int b = role < .5 ? 0 : role < 1.5 ? 2 : role < 2.5 ? 4 : 6; vec3 lit = b == 0 ? uPal[0] : b == 2 ? uPal[2] : b == 4 ? uPal[4] : uPal[6], sh = b == 0 ? uPal[1] : b == 2 ? uPal[3] : b == 4 ? uPal[5] : vec3( .055 );
      if ( role > 3.5 && role < 4.5 ) { lit = uPal[7]; sh = vec3( .68, .70, .74 ); }
      // three flat washes; each one dries with a darker edge, the way watercolour does
      float a = smoothstep( .46, .49, d ), c2 = smoothstep( .27, .30, d ); vec3 col = mix( mix( sh, mix( sh, lit, .5 ), c2 ), lit, a );
      float edge = ( 1.0 - smoothstep( .0, .035, abs( d - .475 ) ) ) * .5 + ( 1.0 - smoothstep( .0, .03, abs( d - .285 ) ) ) * .35; col = mix( col, sh * .82, edge * ( b == 0 && uDark < .5 ? .55 : .5 ) );
      if ( b == 6 || ( b == 0 && uDark > .5 ) ) { col += vec3( .17 ) * smoothstep( .60, .86, n2.b * .55 + n.a * .45 + ( d - .5 ) * .5 ) * a; float rim = pow( 1.0 - abs( dot( N, normalize( vV ) ) ), 2.5 ); col += vec3( .30 ) * smoothstep( .35, .8, rim * ( .5 + n2.g ) ) * step( .3, d ); }
      else col -= ( n2.b - .5 ) * .07;
      if ( vA.y > .5 ) { vec2 t = vec2( mod( vA.y, 4.0 ), floor( vA.y / 4.0 ) ), u = fract( vU ) * .96 + .02; float k = 1.0 - texture2D( uAt, vec2( ( t.x + u.x ) / 4.0, 1.0 - ( t.y + 1.0 - u.y ) / 2.0 ), -.4 ).r; col = mix( col, uDark > .5 && b == 0 ? vec3( .03 ) : vec3( .07 ), k * .92 ); }
      if ( role > 4.5 ) { float r = length( vU - .5 ) * 2.0; if ( role < 5.5 ) col = mix( vec3( 1.0, .93, .86 ), vec3( .93, .13, .05 ), smoothstep( .1, .34, r ) ) * mix( 1.0, .35, smoothstep( .72, .95, r ) ) * ( .45 + .55 * uEye ); else col = mix( vec3( 1.0, .99, .86 ), vec3( .98, .84, .22 ), smoothstep( .2, .95, r ) ) * mix( vec3( .32, .28, .16 ), vec3( 1.0 ), uGrow ); }
      col = mix( col, vec3( 1.0 ), uFlash ); gl_FragColor = vec4( col, 1.0 ); }`,
  });
}
// the brush line round every part: a back-facing shell whose width breathes and is redrawn eight times a second
export function lineMat() {
  return new THREE.ShaderMaterial({
    uniforms: { ...T, uGrow: { value: 0 }, uPh: { value: 0 }, uFlash: { value: 0 }, uN: { value: NOISE }, uInk: { value: C(HEX.ink) }, uFade: { value: 0 }, uFat: { value: 0 } }, side: THREE.BackSide,
    vertexShader: VERT_HEAD + `uniform float uBoil, uLine, uFat; uniform vec2 uRes; void main() { ${SKIN} vec3 n = normalize( normalMatrix * ( mat3( bindMatrixInverse ) * ( mat3( bm ) * sn ) ) ); vec4 mv = modelViewMatrix * vec4( wp.xyz, 1.0 );
      float k = .5 + .5 * sin( position.x * 9.0 + position.y * 7.0 + uBoil * 2.1 ) * sin( position.z * 8.0 - position.y * 11.0 + uBoil * 1.3 ), px = -mv.z / ( projectionMatrix[1][1] * uRes.y * .5 );
      float w = max( .0125, px * 1.05 ) * smoothstep( .03, .3, sz ) * uLine * ( .5 + .95 * k ) + uFat; mv.xyz += n * w; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uGrow, uFlash, uFade; uniform vec3 uInk; uniform sampler2D uN; varying vec4 vA; varying vec3 vP; void main() { ${GROW} if ( uFade > 0.0 && texture2D( uN, vP.xy * .85 + vP.zz * vec2( .7, .4 ) ).g * .8 + texture2D( uN, vP.xy * 2.7 + vP.zx * 1.3 ).b * .2 < uFade ) discard; gl_FragColor = vec4( mix( uInk, vec3( 1.0 ), uFlash ), 1.0 ); }`,
  });
}
