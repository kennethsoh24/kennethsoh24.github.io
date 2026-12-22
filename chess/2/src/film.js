// How a move looks. A quiet move: open, dash, close. A capture: a short duel, a brush stroke, and a stain that stays on the board.
import * as THREE from '../lib/three.js';
import { tween, wait, ease, clock, X, Z, SC, V } from './stage.js';
import { ACC as A, C, T, rnd } from './ink.js';
import { sfx } from './audio.js';
const PI = Math.PI, ACC = s => s ? A.b : A.w, INKC = s => s ? '#17171a' : A.w === '#5b82ee' ? '#4a6fd6' : '#dcbf22', all = Promise.all.bind(Promise);
export const opt = { film: 2, reduce: false };   // 0 none, 1 captures short, 2 full
const word = (k, side) => document.dispatchEvent(new CustomEvent('word', { detail: { k, side } }));

async function dash(S, g, x, z, ms, o = {}) { // slide with a lean; knights and long ink moves arc
  const a = g.o.position.clone(), b = V(x, 0, z), h = o.h || 0, d = b.clone().sub(a), L = d.length(), n = d.clone().normalize(); let i = 0; g.dirty = true;
  await tween(ms, k => { g.o.position.lerpVectors(a, b, k); g.o.position.y = Math.sin(k * PI) * h; g.o.rotation.x = Math.sin(k * PI) * .16 * (o.lean ?? 1); g.dirty = true; if (!opt.reduce && (++i & 1) && k > .1 && k < .9 && L > .6) S.spray(g.o.position.clone().addScaledVector(n, -.2).setY(.12), 1, INKC(g.side), { v: 1.1, up: .8, r: .045, stain: rnd() < .25 }); }, o.e || ease.io); g.o.rotation.x = 0;
}
// the camera leans in on every move, less than in a duel
function lean(S, x, z, k, ms) { const h = S.fit(), q = V(x, .3, z).sub(h.l), l = h.l.clone().addScaledVector(q, k * 1.7), p = h.p.clone().addScaledVector(q, k * 1.7).lerp(l, k * .72); return S.cut({ p, l, f: h.f }, ms); }

export async function quiet(S, m, e) { // e: {rig, x, z}
  const g = S.pcs[m.f], x = X(m.t), z = Z(m.t), big = opt.film > 1 && !opt.reduce, ty = g.type; S.live(g); sfx.morph(.36); if (big) lean(S, (g.o.position.x + x) / 2, (g.o.position.z + z) / 2, .3, 420);
  if (m.g) { word('gear', g.side); sfx.gear(); S.ring(g.o.position.x, g.o.position.z, 2.6, ACC(g.side), 520); }
  const d = Math.hypot(x - g.o.position.x, z - g.o.position.z), jump = ty === 'N' || m.g && ty !== 'B';
  await all([g.morph ? 0 : 0, S.morph(g, 1, m.g ? 560 : 360), S.face(g, x, z, 240)]); sfx.dash(); S.pose(g, { hit: .35 }, 120); await dash(S, g, x, z, 190 + d * 34, { h: jump ? 1.0 : ty === 'K' ? 0 : .05 }); move(S, g, m.t); sfx.put(1); S.spray(V(x, .1, z), 7, INKC(g.side), { v: 1.5, up: 1.3, r: .05, stain: false }); S.shake(.05);
  const back = big ? S.goHome(460) : 0; await all([S.pose(g, {}, 160), S.morph(g, 0, 330), S.home(g, 260), back]);
  if (m.cs) await castle(S, m);
}
const move = (S, g, t) => { if (S.pcs[g.sq] === g) S.pcs[g.sq] = null; g.sq = t; S.pcs[t] = g; g.dirty = true; };
async function castle(S, m) { const h = m.t & 56, a = m.cs === 1 ? h + 7 : h, b = m.cs === 1 ? h + 5 : h + 3, r = S.pcs[a]; if (!r) return; S.live(r); sfx.morph(.3); await S.morph(r, 1, 300); await dash(S, r, X(b), Z(b), 260); move(S, r, b); sfx.put(1); await all([S.morph(r, 0, 300), S.home(r, 200)]); }

export async function promote(S, sq, type, side) { const g = S.pcs[sq]; const x = X(sq), z = Z(sq); sfx.gear(); word('up', side); S.live(g); S.spray(V(x, .5, z), 34, INKC(side), { v: 2.4, up: 4 }); S.stain(x, z, .34, INKC(side), { n: 30 }); S.invert(60); S.drop(g); const n = S.put(sq, type, side); S.live(n); sfx.morph(.8); if (opt.film) { const hh = n.b.h[1] * n.k, w = V(x, hh * .5, z), q = (S.h > S.w ? 2.35 : 1.7) * hh; await S.cut({ p: w.clone().add(V(q * .34 * (x > 0 ? -1 : 1), hh * .12, side ? -q : q)), l: w, f: 32 }, 0); clearView(S, [n]); } n.set(0); S.ring(x, z, 3, ACC(side), 600); await S.morph(n, 1, 800); await wait(420); showAll(S); await all([S.morph(n, 0, 380), S.goHome(520)]); }

/* ---- the duel ---- */
// a camera beside the fight, always on the side with more room and never inside another piece
function side(S, a, b, o) { const m = a.clone().lerp(b, S.h > S.w && o.tk || (o.k ?? .5)), d = b.clone().sub(a).setY(0); const L = Math.max(d.length(), .8); d.normalize(); let n = V(-d.z, 0, d.x); if (n.dot(V(S.view.az ? Math.sin(S.view.az) : 0, 0, Math.cos(S.view.az))) < 0) n.negate(); if (o.flip) n.negate(); const tall = S.h > S.w, D = ((o.d || 3.4) * (tall ? 1.35 : 1) + L * (tall ? .75 : .55)) * Math.max(1, (o.h || 0) / 2.5), nn = tall && o.tn != null ? o.tn : o.n ?? 1, zz = tall && o.tz != null ? o.tz : o.z || 0, hs = Math.max(1, (o.h || 0) / 2.5); if (hs > 1) { o = { ...o, y: (o.y || 1) * hs, ly: (o.ly ?? .95) * hs * 1.02 }; } return { p: m.clone().addScaledVector(n, D * nn).addScaledVector(d, D * zz).setY(o.y || 1.0), l: m.clone().setY(o.ly ?? .95), f: o.f || 34 }; }
export function clearView(S, keep) { // bystanders between the camera and the duel fade to a thin wash
  const c = S.c.p, l = S.c.l, dx = l.x - c.x, dz = l.z - c.z, L = dx * dx + dz * dz; for (const g of S.pcs) if (g && g.type !== 'x' && !keep.includes(g)) { const px = g.o.position.x - c.x, pz = g.o.position.z - c.z, k = (px * dx + pz * dz) / L, ex = px - dx * k, ez = pz - dz * k; const hide = (k > -.2 && k < .97 && ex * ex + ez * ez < (.55 + .9 * Math.max(0, k)) ** 2) || (k >= .97 && k < 1.45 && ex * ex + ez * ez < .5) || px * px + pz * pz < 1.2; g.o.visible = !hide; g.sh.visible = !hide; } }
export const showAll = S => { for (const g of S.pcs) if (g) { g.o.visible = true; g.sh.visible = true; } };
const focus = (S, p, v) => { const q = S.screen(p.x, p.y, p.z); S.bu.uC.value.set(q[0] / S.w, 1 - q[1] / S.h); S.bu.uSpeed.value = v; };

export const STYLE = {
  P: { w: { rx: .1, rz: 1.25, r: 1.0, a0: -.6, a1: .9 }, gap: .95, sty: 'thrust' }, N: { w: { rx: 0, rz: 1.35, r: 1.3, a0: -.9, a1: .9, w: .7 }, gap: .9, sty: 'charge' }, B: { w: { rz: .5, r: 1.35, a0: -1.7, a1: 1.3, w: .55 }, gap: 1.0, sty: 'thrust' },
  R: { sty: 'beam', gap: 0 }, Q: { w: { rz: -1.4, r: 1.5, a0: -1.9, a1: 1.1, w: .8 }, gap: 1.25, sty: 'crush' }, K: { w: { rz: -.25, r: 1.6, a0: -2.2, a1: 1.7, w: 1.0 }, gap: 1.15, sty: 'reap' },
};
export async function capture(S, m, o = {}) { // o.kill: the victim is destroyed; o.stay: the attacker shoots or strikes and stays
  const g = S.pcs[m.f], v = S.pcs[m.xs], ty = g.type, st = STYLE[ty] || STYLE.R, full = opt.film > 1, A0 = g.o.position.clone(), Vp = v.o.position.clone(), d = Vp.clone().sub(A0).setY(0), L = d.length() || 1; d.divideScalar(L); const gh = g.b.h[1] * g.k, vh = (v.b ? v.b.h[1] : 1) * v.k, kill = o.kill !== false, ac = ACC(g.side), ik = INKC(v.side), mid = Vp.clone().setY(.75 * v.k / SC);
  [g, v].forEach(q => S.live(q)); S.mark([]);
  if (opt.film) {
    S.film = true; const far = L > 4 && ty !== 'R'; const c0 = side(S, far ? Vp.clone().addScaledVector(d, -3) : A0, Vp, { d: 3.0, z: -.34, y: .75, ly: 1.05, f: 34, h: Math.max(gh, vh) });
    await S.cut(full ? side(S, A0, A0.clone().addScaledVector(d, .8), { d: 3.2, z: .42, y: .62, ly: 1.05, f: 33, h: gh }) : c0, 0); clearView(S, [g, v]); if (full) S.drift(d.clone().multiplyScalar(.35).setY(.1), 700);
    if (m.g) { word('gear', g.side); sfx.gear(); S.ring(A0.x, A0.z, 3, ac, 600); } else if (full) word('tf', g.side); sfx.morph(full ? .74 : .4); const vm = kill || true; S.face(v, A0.x, A0.z, 200); S.face(g, Vp.x, Vp.z, 200); if (vm && v.type) S.morph(v, 1, full ? 900 : 420); await S.morph(g, 1, full ? 740 : 400); if (full) { S.spray(A0.clone().setY(.1), 14, INKC(g.side), { v: 2, up: 1, stain: false }); S.shake(.08); await wait(110); }
    const at = side(S, far ? Vp.clone().addScaledVector(d, -2.4) : A0, Vp, { d: 2.9, z: -.12, tn: .74, tz: -.7, y: 1.25, ly: .95, f: 38, tk: .86, k: .62, h: Math.max(vh, gh * .9) }); await S.cut(at, 0); clearView(S, [g, v]); S.drift(d.clone().multiplyScalar(-.25), 900); if (far) g.o.position.copy(Vp).addScaledVector(d, -3.6);
  } else { await all([S.morph(g, 1, 300), S.face(g, Vp.x, Vp.z, 160)]); }
  // wind up and strike
  const hitAt = async () => { sfx.hit(1); S.shake(.32); S.bu.uSpeed.value = 0; if (!opt.reduce) await S.invert(75); S.spray(mid, kill ? 60 : 26, ik, { v: 4.6, up: 4.4, dir: d, r: .085 }); S.spray(mid, 12, ACC(v.side), { v: 3.6, up: 4, dir: d, r: .06 }); if (kill) { S.stain(Vp.x + d.x * .3, Vp.z + d.z * .3, .42, ik, { dir: Math.atan2(d.z, d.x), n: 46 }); S.stain(Vp.x + (rnd() - .5) * .6, Vp.z + (rnd() - .5) * .6, .15, ACC(v.side), { n: 16 }); sfx.splat(); } };
  let dead = null; const die = () => { if (!kill) { v.m.uniforms.uFlash.value = 1; tween(260, k => { v.m.uniforms.uFlash.value = 1 - k; }); tween(300, k => { v.o.position.copy(Vp).addScaledVector(d, Math.sin(k * PI) * .22); v.dirty = true; }); return; } S.pcs[m.xs] === v && (S.pcs[m.xs] = null); dead = S.shatter(v, d, 1.1); };
  if (st.sty === 'beam') {
    await S.pose(g, { wind: 1 }, 220); sfx.beam(); const mz = A0.clone().setY(.86).addScaledVector(d, .75), len = Math.max(.3, Vp.distanceTo(mz.clone().setY(0)) - .1), bm = beam(S, mz, d, len + .5, ac); await wait(250); S.pose(g, { hit: 1 }, 70); bm.fire(); focus(S, mid, .8); await wait(60); die(); await hitAt(); await wait(240); bm.end();
  } else {
    await S.pose(g, { wind: 1 }, opt.film ? 200 : 110); if (st.sty === 'crush') { sfx.charge(.35); tween(320, k => { v.o.position.y = k * .55; v.dirty = true; }); S.ring(Vp.x, Vp.z, 2.4, ac, 420); await wait(300); } if (opt.film) focus(S, mid, .75); sfx.dash(); const to = Vp.clone().addScaledVector(d, -st.gap * Math.min(1, v.k / SC)), hop = ty === 'N' ? .9 : m.g ? .5 : 0;
    S.pose(g, { wind: .5, hit: .3 }, 90); await dash(S, g, to.x, to.z, Math.min(240, 90 + g.o.position.distanceTo(to) * 55), { h: hop, lean: 1.4, e: ease.i }); sfx.swish(1, .2); S.pose(g, { hit: 1 }, 80, ease.o); S.sweep(to.clone().setY(1.0), { ...st.w, ry: Math.atan2(d.x, d.z), c: '#101012', c2: ac, ms: 380 }); await wait(45); die(); await hitAt();
  }
  if (opt.film && full && kill) { const hs = Math.max(1, gh / 2.5), hero = { p: Vp.clone().addScaledVector(d, 3.4 * hs * (S.h > S.w ? 1.45 : 1)).add(V(-d.z * 1.5, 1.35 * hs, d.x * 1.5)), l: Vp.clone().addScaledVector(d, -.6).setY(1.05 * hs), f: 34 }; clock.speed = opt.reduce ? 1 : .55; await S.cut(hero, 0); clearView(S, [g]); S.drift(d.clone().multiplyScalar(.4), 600); await wait(210); clock.speed = 1; await wait(330); } else await wait(140);
  clock.speed = 1; S.bu.uSpeed.value = 0;
  if (o.stay || m.stay) { if (g.o.position.distanceTo(A0) > .1) await dash(S, g, A0.x, A0.z, 260, { h: .5 }); if (!kill) all([S.morph(v, 0, 360), S.home(v, 200)]); }
  else { await dash(S, g, X(m.t), Z(m.t), 170); move(S, g, m.t); sfx.put(1.1); }
  showAll(S); await all([S.pose(g, {}, 200), S.morph(g, 0, 380), S.home(g, 260), S.goHome(opt.film ? 520 : 0)]); S.film = false; return dead;
}
function beam(S, p, d, L, c) {
  const mk = (r, col, o) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .8, L, 12, 14, true).rotateX(PI / 2).translate(0, 0, L / 2), new THREE.ShaderMaterial({ side: 2, transparent: true, depthWrite: false, uniforms: { ...T, k: { value: 0 }, c: { value: C(col) }, L: { value: L } }, vertexShader: 'uniform float uTime, k; varying float q; void main(){ vec3 a = position; float n = sin( a.z * 7. - uTime * 40. ) * .16 + sin( a.z * 13. + uTime * 31. ) * .10; a.xy *= k * ( 1. + n ); q = a.z; gl_Position = projectionMatrix * modelViewMatrix * vec4( a, 1. ); }', fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4( c, 1. ); }' })); m.position.copy(p); m.rotation.y = Math.atan2(d.x, d.z); m.rotation.x = 0; m.renderOrder = o; S.sc.add(m); return m; };
  const l = [mk(.30, '#101012', 4), mk(.23, c, 5), mk(.12, '#fffdf0', 6)]; return { fire() { S.spray(p, 16, '#101012', { v: 3, up: 1.5, dir: d, stain: false }); tween(80, k => l.forEach(m => { m.material.uniforms.k.value = k; })); }, end() { tween(200, k => l.forEach(m => { m.material.uniforms.k.value = 1 - k; })).then(() => l.forEach(m => { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); })); } };
}
export async function show(S, g) { const d = V(Math.sin(g.o.rotation.y), 0, Math.cos(g.o.rotation.y)), b = beam(S, V(0, 1.06, 0).addScaledVector(d, .95), d, 6, ACC(g.side)); b.fire(); S.shake(.12); await wait(380); b.end(); }
