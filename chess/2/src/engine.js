// Chess Fantasia 2 — rules. Real chess plus one thing: ink. Every piece has one extra "Gear up" move that costs ink.
// Squares: 0 = a1 … 63 = h8. Pieces: colour<<3 | type, colour 0 = white, 1 = black. Type 7 = tower (never moves). 16 = rock.
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, T = 7, ROCK = 16;
export const LET = ' PNBRQKT', INK_MAX = 4, INK_EVERY = 4;
export const COST = [0, 1, 2, 1, 3, 2, 2, 3];
const VAL = [0, 100, 320, 335, 500, 940, 0, 450];
const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], DI = [[1, 1], [1, -1], [-1, -1], [-1, 1]], OR = [[1, 0], [0, -1], [-1, 0], [0, 1]], AL = [...DI, ...OR];
const on = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
const step = ds => Array.from({ length: 64 }, (_, s) => ds.map(([a, b]) => [(s & 7) + a, (s >> 3) + b]).filter(([f, r]) => on(f, r)).map(([f, r]) => r * 8 + f));
const ray = ds => Array.from({ length: 64 }, (_, s) => ds.map(([a, b]) => { const o = []; let f = (s & 7) + a, r = (s >> 3) + b; while (on(f, r)) { o.push(r * 8 + f); f += a; r += b; } return o; }));
const S_KN = step(KN), S_AL = step(AL), S_OR = step(OR), S_K2 = step(AL.map(([a, b]) => [a * 2, b * 2])), R_DI = ray(DI), R_OR = ray(OR), R_AL = ray(AL);
export const col = p => p >> 3 & 1, typ = p => p & 7, sq = n => (n.charCodeAt(1) - 49) * 8 + n.charCodeAt(0) - 97, nm = s => 'abcdefgh'[s & 7] + (1 + (s >> 3));
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

let seed = 0x2f6e2b1; const rnd = () => (seed ^= seed << 13, seed ^= seed >>> 17, seed ^= seed << 5, seed >>> 0);
const Z1 = Array.from({ length: 17 * 64 }, rnd), Z2 = Array.from({ length: 17 * 64 }, rnd), ZH = Array.from({ length: 64 * 10 }, rnd), ZI = Array.from({ length: 10 }, rnd), ZC = Array.from({ length: 16 }, rnd), ZE = Array.from({ length: 65 }, rnd), ZS = rnd();

export class Game {
  constructor(fen = START, o = {}) {
    this.b = new Uint8Array(64); this.hp = new Uint8Array(64); this.k = [-1, -1]; this.ink = o.ink ? [...o.ink] : [1, 1]; this.gear = o.gear !== false; this.own = [0, 0]; this.log = [];
    const [bd, s, c, e, h] = fen.split(' '); let r = 7, f = 0;
    for (const ch of bd) { if (ch === '/') { r--; f = 0; } else if (/\d/.test(ch)) f += +ch; else { const i = r * 8 + f++; if (ch === 'x') this.b[i] = ROCK; else { const t = LET.indexOf(ch.toUpperCase()), q = ch === ch.toLowerCase() ? 1 : 0; this.b[i] = q << 3 | t; if (t === K) this.k[q] = i; } } }
    this.s = s === 'b' ? 1 : 0; this.c = (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0); this.e = e && e !== '-' ? sq(e) : -1; this.h = +h || 0;
    if (o.hp) for (const n in o.hp) this.hp[sq(n)] = o.hp[n];
    this.rehash(); this.keys = [this.k1 ^ 0];
  }
  rehash() { let a = 0, b = 0; for (let i = 0; i < 64; i++) if (this.b[i]) { a ^= Z1[this.b[i] * 64 + i]; b ^= Z2[this.b[i] * 64 + i]; if (this.hp[i]) a ^= ZH[i * 10 + this.hp[i]]; } if (this.s) a ^= ZS; a ^= ZC[this.c] ^ ZE[this.e + 1]; this.k1 = a | 0; this.k2 = b | 0; }
  fen() { let o = ''; for (let r = 7; r >= 0; r--) { let n = 0; for (let f = 0; f < 8; f++) { const p = this.b[r * 8 + f]; if (!p) n++; else { if (n) o += n; n = 0; o += p === ROCK ? 'x' : col(p) ? LET[typ(p)].toLowerCase() : LET[typ(p)]; } } if (n) o += n; if (r) o += '/'; } return `${o} ${this.s ? 'b' : 'w'} ${(this.c & 1 ? 'K' : '') + (this.c & 2 ? 'Q' : '') + (this.c & 4 ? 'k' : '') + (this.c & 8 ? 'q' : '') || '-'} ${this.e < 0 ? '-' : nm(this.e)} ${this.h} 1`; }
  // is square s attacked by side c with ordinary chess moves? (ink moves never threaten a king)
  att(s, c) {
    const b = this.b, C = c << 3; for (const t of S_KN[s]) if (b[t] === (C | N)) return true; for (const t of S_AL[s]) if (b[t] === (C | K)) return true;
    const f = s & 7, r = (s >> 3) + (c ? 1 : -1); if (r >= 0 && r < 8) { if (f > 0 && b[r * 8 + f - 1] === (C | P)) return true; if (f < 7 && b[r * 8 + f + 1] === (C | P)) return true; }
    for (const l of R_DI[s]) for (const t of l) { const p = b[t]; if (p) { if (p === (C | B) || p === (C | Q)) return true; break; } }
    for (const l of R_OR[s]) for (const t of l) { const p = b[t]; if (p) { if (p === (C | R) || p === (C | Q)) return true; break; } }
    return false;
  }
  check(c = this.s) { return this.k[c] >= 0 && this.att(this.k[c], c ^ 1); }
  // m: {f,t,p,x(captured piece),xs(its square),pr,g(ink cost),stay(the attacker does not move),cs(castle)}
  pseudo(caps) {
    const m = [], b = this.b, s = this.s, ink = this.gear ? this.ink[s] : 0, en = p => p && p !== ROCK && col(p) !== s;
    const add = (f, t, g = 0, stay = false) => { const x = b[t]; if (!x && caps) return; if (x && typ(x) === K && g) return; const st = stay || (x && this.hp[t] > 1); m.push({ f, t, p: b[f], x, xs: x ? t : -1, g, stay: st, pr: 0 }); };
    for (let f = 0; f < 64; f++) {
      const p = b[f]; if (!p || p === ROCK || col(p) !== s) continue; const ty = typ(p);
      if (ty === P) {
        const d = s ? -8 : 8, r = f >> 3, last = s ? 0 : 7, put = (t, x, xs, g = 0) => { const st = x && this.hp[xs] > 1; if ((t >> 3) === last && !st) { for (const pr of caps ? [Q] : [Q, N, R, B]) m.push({ f, t, p, x, xs, g, stay: false, pr }); } else m.push({ f, t, p, x, xs, g, stay: !!st, pr: 0 }); };
        const t = f + d; if (t >= 0 && t < 64) {
          if (!b[t]) { if (!caps || (t >> 3) === last) put(t, 0, -1); if (!caps && r === (s ? 6 : 1) && !b[t + d]) m.push({ f, t: t + d, p, x: 0, xs: -1, g: 0, stay: false, pr: 0, dbl: true }); }
          for (const k of [-1, 1]) { const ff = (f & 7) + k; if (ff < 0 || ff > 7) continue; const u = t + k; if (en(b[u])) put(u, b[u], u); else if (u === this.e && !b[u]) put(u, b[u - d], u - d); }
          if (ink >= 1) { if (en(b[t]) && typ(b[t]) !== K) put(t, b[t], t, 1); else if (!b[t]) { const u = t + d; if (u >= 0 && u < 64 && en(b[u]) && typ(b[u]) !== K) put(u, b[u], u, 1); } }
        }
      } else if (ty === N) {
        for (const t of S_KN[f]) if (!b[t] || en(b[t])) add(f, t);
        if (ink >= 2) { const seen = new Set(S_KN[f]); seen.add(f); for (const v of S_KN[f]) if (!b[v]) for (const t of S_KN[v]) if (!seen.has(t) && en(b[t])) { seen.add(t); add(f, t, 2); m.length && m[m.length - 1].t === t && (m[m.length - 1].via = v); } }
      } else if (ty === K) {
        for (const t of S_AL[f]) if (!b[t] || en(b[t])) add(f, t);
        if (ink >= 2) for (const t of S_K2[f]) if (!b[t] || en(b[t])) add(f, t, 2);
        if (!caps) { const h = s ? 56 : 0, ra = s << 3 | R; if (f === h + 4 && !this.att(f, s ^ 1)) { if (this.c & (s ? 4 : 1) && b[h + 7] === ra && !b[h + 5] && !b[h + 6] && !this.att(h + 5, s ^ 1)) m.push({ f, t: h + 6, p, x: 0, xs: -1, g: 0, stay: false, pr: 0, cs: 1 }); if (this.c & (s ? 8 : 2) && b[h] === ra && !b[h + 1] && !b[h + 2] && !b[h + 3] && !this.att(h + 3, s ^ 1)) m.push({ f, t: h + 2, p, x: 0, xs: -1, g: 0, stay: false, pr: 0, cs: 2 }); } }
      } else {
        if (ty !== T) for (const l of ty === B ? R_DI[f] : ty === R ? R_OR[f] : R_AL[f]) for (const t of l) { if (!b[t]) { add(f, t); continue; } if (en(b[t])) add(f, t); break; }
        if (ty === B && ink >= 1) for (const t of S_OR[f]) if (!b[t] || en(b[t])) add(f, t, 1);
        if (ty === Q && ink >= 2) for (const t of S_KN[f]) if (!b[t] || en(b[t])) add(f, t, 2);
        if ((ty === R || ty === T) && ink >= 3) for (const l of R_OR[f]) for (const t of l) { if (!b[t]) continue; if (en(b[t]) && typ(b[t]) !== K) add(f, t, 3, true); break; }
      }
    }
    return m;
  }
  _x(i, p) { this.k1 ^= Z1[p * 64 + i]; this.k2 ^= Z2[p * 64 + i]; }
  make(m) {
    const b = this.b, s = this.s, u = { c: this.c, e: this.e, h: this.h, i0: this.ink[0], i1: this.ink[1], k1: this.k1, k2: this.k2, hf: this.hp[m.f], hx: m.xs >= 0 ? this.hp[m.xs] : 0 }; this.log.push(u);
    this.k1 ^= ZC[this.c] ^ ZE[this.e + 1] ^ ZS; this.e = -1; this.h++;
    if (m.g) this.ink[s] -= m.g;
    if (m.xs >= 0) {
      this.h = 0; if (this.gear) { this.ink[0] = Math.min(INK_MAX, this.ink[0] + 1); this.ink[1] = Math.min(INK_MAX, this.ink[1] + 1); }
      if (u.hx > 1) { this.hp[m.xs] = u.hx - 1; this.k1 ^= ZH[m.xs * 10 + u.hx] ^ ZH[m.xs * 10 + u.hx - 1]; }
      else { this._x(m.xs, m.x); if (u.hx) this.k1 ^= ZH[m.xs * 10 + u.hx]; b[m.xs] = 0; this.hp[m.xs] = 0; if (typ(m.x) === K) this.k[s ^ 1] = -1; }
    }
    if (!m.stay) {
      const q = m.pr ? s << 3 | m.pr : m.p; this._x(m.f, m.p); this._x(m.t, q); b[m.f] = 0; b[m.t] = q; if (u.hf) { this.hp[m.f] = 0; this.hp[m.t] = u.hf; this.k1 ^= ZH[m.f * 10 + u.hf] ^ ZH[m.t * 10 + u.hf]; }
      if (typ(m.p) === K) { this.k[s] = m.t; this.c &= s ? 3 : 12; } if (typ(m.p) === P) { this.h = 0; if (m.dbl) this.e = (m.f + m.t) >> 1; }
      if (m.cs) { const h = s ? 56 : 0, a = m.cs === 1 ? h + 7 : h, z = m.cs === 1 ? h + 5 : h + 3, r = b[a]; this._x(a, r); this._x(z, r); b[a] = 0; b[z] = r; }
    }
    if (this.c) { for (const q of [m.f, m.t, m.xs]) { if (q === 7) this.c &= ~1; else if (q === 0) this.c &= ~2; else if (q === 63) this.c &= ~4; else if (q === 56) this.c &= ~8; } }
    this.own[s]++; if (this.gear && this.own[s] % INK_EVERY === 0) this.ink[s] = Math.min(INK_MAX, this.ink[s] + 1);
    this.k1 ^= ZC[this.c] ^ ZE[this.e + 1]; this.s ^= 1;
  }
  undo(m) {
    const b = this.b, u = this.log.pop(), s = this.s ^= 1; this.own[s]--;
    if (!m.stay) { b[m.t] = 0; b[m.f] = m.p; this.hp[m.t] = 0; this.hp[m.f] = u.hf; if (typ(m.p) === K) this.k[s] = m.f; if (m.cs) { const h = s ? 56 : 0, a = m.cs === 1 ? h + 7 : h, z = m.cs === 1 ? h + 5 : h + 3; b[a] = b[z]; b[z] = 0; } }
    if (m.xs >= 0) { b[m.xs] = m.x; this.hp[m.xs] = u.hx; if (typ(m.x) === K) this.k[s ^ 1] = m.xs; }
    this.c = u.c; this.e = u.e; this.h = u.h; this.ink[0] = u.i0; this.ink[1] = u.i1; this.k1 = u.k1; this.k2 = u.k2;
  }
  legal() { const s = this.s, r = []; for (const m of this.pseudo(false)) { this.make(m); if (!(this.k[s] >= 0 && this.att(this.k[s], s ^ 1))) r.push(m); this.undo(m); } return r; }
  // a side with no king and no moves simply waits
  pass() { this.k1 ^= ZS ^ ZE[this.e + 1] ^ ZE[0]; this.e = -1; this.s ^= 1; this.keys.push(this.k1 ^ 0); }
  play(m) { this.make(m); this.keys.push(this.k1 ^ 0); }
  back(m) { this.undo(m); this.keys.pop(); }
  // '' while the game goes on, else 'mate' (side to move lost) or the kind of draw
  over() {
    if (!this.legal().length) return this.k[this.s] < 0 ? 'pass' : this.check() ? 'mate' : 'stale';
    if (this.h >= 100) return 'fifty'; const k = this.k1 ^ 0; if (this.keys.filter(x => x === k).length >= 3) return 'three';
    if (this.k[0] >= 0 && this.k[1] >= 0) { const l = []; for (const p of this.b) if (p && typ(p) !== K) l.push(typ(p)); if (!l.length || (l.length === 1 && (l[0] === N || l[0] === B))) return 'dead'; }
    return '';
  }
  san(m) {
    if (m.cs) return m.cs === 1 ? 'O-O' : 'O-O-O'; const t = typ(m.p); let o = t === P ? '' : LET[t];
    if (t !== P && t !== K && !m.g) { const a = this.legal().filter(x => x.p === m.p && x.t === m.t && x.f !== m.f && !x.g); if (a.length) o += a.every(x => (x.f & 7) !== (m.f & 7)) ? 'abcdefgh'[m.f & 7] : a.every(x => x.f >> 3 !== m.f >> 3) ? 1 + (m.f >> 3) : nm(m.f); }
    if (m.x) o += (t === P ? 'abcdefgh'[m.f & 7] : '') + 'x'; o += nm(m.t); if (m.pr) o += '=' + LET[m.pr];
    this.make(m); if (this.check()) o += this.legal().length ? '+' : '#'; this.undo(m); return (m.g ? '✦' : '') + o;
  }
}

/* ---------------- search ---------------- */
const mir = s => s ^ 56, PST = {
  1: [0, 0, 0, 0, 0, 0, 0, 0, 5, 8, 4, -14, -14, 8, 8, 5, 4, -2, -4, 4, 4, -8, -2, 4, 0, 0, 6, 24, 24, 2, 0, 0, 6, 6, 12, 28, 28, 12, 6, 6, 14, 18, 26, 34, 34, 26, 18, 14, 60, 60, 60, 60, 60, 60, 60, 60, 0, 0, 0, 0, 0, 0, 0, 0],
  2: [-50, -32, -28, -28, -28, -28, -32, -50, -36, -18, 0, 4, 4, 0, -18, -36, -28, 4, 12, 14, 14, 12, 4, -28, -26, 2, 16, 22, 22, 16, 2, -26, -26, 4, 16, 24, 24, 16, 4, -26, -28, 2, 14, 18, 18, 14, 2, -28, -38, -18, 0, 2, 2, 0, -18, -38, -50, -36, -28, -28, -28, -28, -36, -50],
  3: [-18, -10, -12, -10, -10, -12, -10, -18, -8, 8, 2, 2, 2, 2, 8, -8, -8, 10, 10, 8, 8, 10, 10, -8, -8, 2, 12, 14, 14, 12, 2, -8, -8, 6, 8, 14, 14, 8, 6, -8, -8, 2, 8, 10, 10, 8, 2, -8, -10, 2, 0, 0, 0, 0, 2, -10, -18, -10, -10, -10, -10, -10, -10, -18],
  4: [-2, 0, 4, 8, 8, 4, 0, -2, -6, 0, 0, 2, 2, 0, 0, -6, -6, 0, 0, 0, 0, 0, 0, -6, -6, 0, 0, 0, 0, 0, 0, -6, -6, 0, 0, 0, 0, 0, 0, -6, -4, 0, 2, 2, 2, 2, 0, -4, 8, 14, 14, 14, 14, 14, 14, 8, 4, 4, 4, 6, 6, 4, 4, 4],
  5: [-16, -10, -8, -2, -2, -8, -10, -16, -8, 0, 4, 2, 2, 2, 0, -8, -8, 4, 4, 4, 4, 4, 0, -8, -2, 0, 4, 6, 6, 4, 0, -2, -4, 0, 4, 6, 6, 4, 0, -4, -8, 0, 4, 4, 4, 4, 0, -8, -8, 0, 0, 0, 0, 0, 0, -8, -16, -8, -8, -4, -4, -8, -8, -16],
  6: [20, 34, 12, -4, 0, 8, 34, 20, 16, 14, -6, -12, -12, -6, 14, 16, -12, -20, -22, -24, -24, -22, -20, -12, -22, -30, -32, -40, -40, -32, -30, -22, -30, -40, -42, -50, -50, -42, -40, -30, -32, -42, -42, -52, -52, -42, -42, -32, -34, -44, -44, -52, -52, -44, -44, -34, -36, -46, -46, -54, -54, -46, -46, -36],
}, KE = [-46, -30, -26, -24, -24, -26, -30, -46, -28, -14, 0, 0, 0, 0, -14, -28, -24, -8, 18, 26, 26, 18, -8, -24, -22, -6, 26, 34, 34, 26, -6, -22, -22, -4, 28, 36, 36, 28, -4, -22, -22, -2, 22, 28, 28, 22, -2, -22, -26, -14, -6, 0, 0, -6, -14, -26, -44, -34, -26, -20, -20, -26, -34, -44];
function evalu(g) {
  let v = 0, ph = 0; const b = g.b, pf = [new Int8Array(10), new Int8Array(10)]; let ks = [-1, -1];
  for (let i = 0; i < 64; i++) { const p = b[i]; if (!p || p === ROCK) continue; const t = typ(p), c = col(p); if (t === P) pf[c][(i & 7) + 1]++; if (t !== P && t !== K) ph += t === Q ? 4 : t === R ? 2 : 1; }
  const mg = Math.min(1, ph / 22);
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || p === ROCK) continue; const t = typ(p), c = col(p), q = c ? mir(i) : i; let x = VAL[t] * (g.hp[i] ? .6 + .4 * g.hp[i] : 1);
    if (t === K) { x += PST[6][q] * mg + KE[q] * (1 - mg); ks[c] = i; const f = (i & 7) + 1; if (mg > .4) for (const d of [-1, 0, 1]) if (f + d > 0 && f + d < 9 && !pf[c][f + d]) x -= 14 * mg; } else if (t < T) x += PST[t][q];
    if (t === P) { const f = (i & 7) + 1, r = q >> 3; if (pf[c][f] > 1) x -= 9; if (!pf[c][f - 1] && !pf[c][f + 1]) x -= 11; let pass = true; for (let rr = r + 1; rr < 7 && pass; rr++) for (const d of [-1, 0, 1]) { const ff = f - 1 + d; if (ff < 0 || ff > 7) continue; const s = rr * 8 + ff, z = b[c ? mir(s) : s]; if (typ(z) === P && z !== ROCK && col(z) !== c) pass = false; } if (pass) x += [0, 6, 10, 20, 36, 62, 100, 0][r] * (1.4 - mg * .5); }
    else if (t === B || t === R || t === Q) { let n = 0; for (const l of t === B ? R_DI[i] : t === R ? R_OR[i] : R_AL[i]) for (const s of l) { n++; if (b[s]) break; } x += n * (t === Q ? 1 : t === R ? 2 : 3.2); if (t === R && !pf[c][(i & 7) + 1]) x += pf[c ^ 1][(i & 7) + 1] ? 10 : 20; }
    v += c ? -x : x;
  }
  if (g.gear) v += (g.ink[0] - g.ink[1]) * 16;
  // with a big lead, walk the losing king to the edge
  if (mg < .35 && ks[0] >= 0 && ks[1] >= 0 && Math.abs(v) > 250) { const w = v > 0 ? 0 : 1, l = ks[w ^ 1], f = l & 7, r = l >> 3, e = Math.max(3 - Math.min(f, 7 - f), 0) + Math.max(3 - Math.min(r, 7 - r), 0), d = Math.max(Math.abs(f - (ks[w] & 7)), Math.abs(r - (ks[w] >> 3))); v += (w ? -1 : 1) * (e * 10 + (7 - d) * 6); }
  return (g.s ? -v : v) + 8;
}
const TTN = 1 << 18, TK = new Int32Array(TTN), TM = new Int32Array(TTN), TV = new Int16Array(TTN), TD = new Int8Array(TTN), TF = new Uint8Array(TTN), INF = 30000, MATE = 29000;
const enc = m => m.f | m.t << 6 | m.pr << 12 | (m.g ? 1 : 0) << 15 | 1 << 16;
export function search(g, o = {}) {
  const t0 = Date.now(), lim = o.ms || 800, maxD = o.depth || 6, goal = o.goal || null; let nodes = 0, stop = false; const kill = [], hist = new Int32Array(17 * 64); TK.fill(0); TM.fill(0);
  const ikey = () => g.k2 ^ (g.gear ? ZI[g.ink[0]] ^ (ZI[g.ink[1]] >>> 3) : 0), ev = () => evalu(g) + (goal ? goal(g) : 0);
  const order = (ms, tt, ply) => { for (const m of ms) { const e = enc(m); m.o = e === tt ? 1e9 : m.x ? 1e6 + VAL[typ(m.x)] * 10 - VAL[typ(m.p)] - m.g * 200 : m.pr ? 9e5 : kill[ply] === e ? 8e5 : hist[m.p * 64 + m.t] - m.g * 50; } return ms.sort((a, b) => b.o - a.o); };
  const qs = (a, b, ply) => { if ((++nodes & 1023) === 0 && Date.now() - t0 > lim) stop = true; if (stop) return 0; const st = ev(); if (st >= b) return b; if (st > a) a = st; if (ply > 24) return a; const s = g.s; for (const m of order(g.pseudo(true), 0, ply)) { if (m.x && st + VAL[typ(m.x)] + 180 < a && !m.pr) continue; if (m.x && typ(m.x) === K) return MATE - ply; g.make(m); if (g.k[s] >= 0 && g.att(g.k[s], s ^ 1)) { g.undo(m); continue; } const v = -qs(-b, -a, ply + 1); g.undo(m); if (stop) return 0; if (v >= b) return b; if (v > a) a = v; } return a; };
  const ab = (d, a, b, ply, nul) => {
    if (stop) return 0; const s = g.s, chk = g.check(); if (chk) d++; if (d <= 0) return qs(a, b, ply); if ((++nodes & 1023) === 0 && Date.now() - t0 > lim) { stop = true; return 0; }
    if (!goal) { if (g.h >= 100) return 0; if (ply && g.keys.includes(g.k1 ^ 0)) return 0; }
    const ix = (g.k1 ^ g.k2) & TTN - 1, kk = ikey() ^ g.k1; let tt = 0; if (TK[ix] === kk) { tt = TM[ix]; if (ply && TD[ix] >= d) { let v = TV[ix]; if (v > MATE - 200) v -= ply; else if (v < -MATE + 200) v += ply; if (TF[ix] === 0 || (TF[ix] === 1 && v >= b) || (TF[ix] === 2 && v <= a)) return v; } }
    let best = -INF, bm = 0, n = 0, a0 = a;
    for (const m of order(g.pseudo(false), tt, ply)) {
      g.make(m); if (g.k[s] >= 0 && g.att(g.k[s], s ^ 1)) { g.undo(m); continue; } n++; let v;
      if (n === 1) v = -ab(d - 1, -b, -a, ply + 1); else { const red = n > 5 && d > 2 && !m.x && !chk && !m.pr ? 1 + (n > 14 ? 1 : 0) : 0; v = -ab(d - 1 - red, -a - 1, -a, ply + 1); if (v > a && (red || v < b)) v = -ab(d - 1, -b, -a, ply + 1); }
      g.undo(m); if (stop) return 0; if (v > best) { best = v; bm = enc(m); if (v > a) a = v; if (a >= b) { if (!m.x) { kill[ply] = enc(m); hist[m.p * 64 + m.t] += d * d; } break; } }
    }
    if (!n) return g.k[s] < 0 ? ev() : chk ? -MATE + ply : 0; let sv = best; if (sv > MATE - 200) sv += ply; else if (sv < -MATE + 200) sv -= ply; TK[ix] = kk; TM[ix] = bm; TV[ix] = sv; TD[ix] = d; TF[ix] = best >= b ? 1 : best > a0 ? 0 : 2; return best;
  };
  let root = g.legal(), out = null; if (!root.length) return null; const scored = root.map(m => ({ m, v: -INF }));
  for (let d = 1; d <= maxD; d++) {
    let a = -INF; const cur = [];
    for (const r of scored) { g.make(r.m); let v = d === 1 || o.wide ? -ab(d - 1, -INF, INF, 1) : -ab(d - 1, -INF, -a + (o.margin || 0), 1); g.undo(r.m); if (stop) break; cur.push({ m: r.m, v }); if (v > a) a = v; }
    if (stop && cur.length < scored.length) { if (cur.length && out && cur[0].v > -INF) { const c = [...cur].sort((x, y) => y.v - x.v)[0]; if (c.v > out.v && c.m !== out.m) out = { m: c.m, v: c.v, d }; } break; }
    scored.splice(0, scored.length, ...cur.sort((x, y) => y.v - x.v)); out = { m: scored[0].m, v: scored[0].v, d }; if (Math.abs(out.v) > MATE - 100 || Date.now() - t0 > lim * .6) break;
  }
  out ||= { m: scored[0].m, v: 0, d: 0 }; out.n = nodes; out.list = scored.slice(0, 6).map(r => ({ m: r.m, v: r.v })); return out;
}
// five opponents: how deep, how long, and how often they look away
export const LEVELS = [{ depth: 1, ms: 200, slip: .5, spread: 160 }, { depth: 2, ms: 300, slip: .25, spread: 90 }, { depth: 3, ms: 500, slip: .1, spread: 40 }, { depth: 5, ms: 900, slip: 0, spread: 12 }, { depth: 9, ms: 1800, slip: 0, spread: 0 }];
export function think(g, lv, rand = Math.random, goal) {
  const L = LEVELS[lv]; const r = search(g, { depth: L.depth, ms: L.ms, wide: L.depth <= 3 && L.spread > 0, goal }); if (!r) return null;
  if (L.slip && rand() < L.slip) { const l = g.legal(); const ok = r.list.filter(x => x.v > r.v - 260 && x.v > -500); return (ok.length > 1 ? ok[1 + (rand() * (ok.length - 1) | 0)].m : l[rand() * l.length | 0]); }
  if (L.spread) { const top = Math.max(...r.list.map(x => x.v)), ok = r.list.filter(x => x.v >= top - L.spread); return (ok[rand() * ok.length | 0] || r).m; } return r.m;
}
