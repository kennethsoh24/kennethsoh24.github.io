// The sketchbook: twelve pages. Black (you) moves first unless the position says otherwise.
import { typ, col, sq, ROCK, K, T } from './engine.js';
export const PAGES = [
  { t: 'P', fen: '4k3/8/1p6/4p1p1/1P2P3/6P1/8/8 b - - 0 1', ink: [0, 3], lv: 0, goal: { k: 'clear' }, par: 5, coach: [['e5', 'e4', 1]] },
  { t: 'B', fen: '2b1k3/8/8/5x2/3T4/2x5/6T1/8 b - - 0 1', ink: [0, 3], lv: 0, goal: { k: 'tower' }, par: 6 },
  { t: 'N', fen: '4k1n1/2n5/3p4/5P2/8/1P1B4/3P2N1/8 b - - 0 1', ink: [0, 4], lv: 0, goal: { k: 'clear' }, par: 10 },
  { t: 'R', fen: 'r3k2r/8/8/8/x2P1P1x/2N1P1N1/T6T/4x3 b - - 0 1', ink: [0, 4], lv: 1, goal: { k: 'tower' }, par: 7 },
  { t: 'Q', fen: '3qk3/3pp3/8/1P1x1P2/8/2B1N3/1x1P1x2/3T4 b - - 0 1', ink: [0, 4], lv: 1, goal: { k: 'clear' }, par: 14 },
  { t: 'K', fen: '4k3/8/2x2x2/3P4/8/2P1P3/8/3x4 b - - 0 1', ink: [0, 4], lv: 0, goal: { k: 'clear' }, par: 6 },
  { t: 'R', fen: 'r1b1k1n1/pp3ppp/8/8/x6x/2P1P1P1/1P1N1P1P/T2T3T b - - 0 1', ink: [1, 2], lv: 1, goal: { k: 'tower' }, par: 16 },
  { t: 'P', fen: '1n2k3/1ppppp2/8/8/8/2N2N2/PPPPPPPP/R1BQKB1R b KQ - 0 1', ink: [1, 4], lv: 2, goal: { k: 'survive', n: 12 }, par: 12 },
  { t: 'N', fen: 'r1b1kb1r/pppp1ppp/2n2n2/8/8/8/3P1P2/4N3 b kq - 0 1', ink: [2, 2], lv: 2, hp: { e1: 5 }, boss: 'e1', goal: { k: 'boss' }, par: 12 },
  { t: 'B', fen: '2b1kb2/ppp2ppp/8/8/8/8/PPP2PPP/2B1KB2 b - - 0 1', ink: [2, 3], lv: 2, goal: { k: 'mate' }, par: 40 },
  { t: 'Q', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N5/PPPP1PPP/R1BQKB1R b KQkq - 0 1', ink: [2, 4], lv: 2, hp: { d1: 3, d8: 3 }, goal: { k: 'mate' }, par: 16 },
  { t: 'K', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', ink: [2, 2], lv: 3, goal: { k: 'mate' }, par: 40 },
];
const left = (g, f) => { let n = 0; for (let i = 0; i < 64; i++) { const p = g.b[i]; if (p && p !== ROCK && f(p, i)) n++; } return n; };
// how many are left to do, for the note at the top of the page
export function todo(g, L, mine) { const k = L.goal.k; if (k === 'clear') return left(g, p => !col(p)); if (k === 'tower') return left(g, p => !col(p) && typ(p) === T); if (k === 'boss') { let h = 0; for (let i = 0; i < 64; i++) if (!col(g.b[i]) && g.b[i] && g.b[i] !== ROCK && g.hp[i]) h = Math.max(h, g.hp[i]); return h; } if (k === 'survive') return Math.max(0, L.goal.n - mine); return 1; }
// '' while the page goes on, 'win' or 'lose'
export function verdict(g, L, mine) {
  const k = L.goal.k, o = g.over(); if (o === 'mate') return g.s === 1 ? 'lose' : 'win'; if (k !== 'mate' && todo(g, L, mine) === 0 && (k !== 'survive' || g.s === 1)) return 'win';
  if (k === 'survive' && o === 'stale') return 'win'; if (k === 'mate' ? /stale|three|fifty|dead/.test(o) : o === 'stale' && g.s === 1) return 'lose'; if (!left(g, p => col(p))) return 'lose'; return '';
}
export const stars = (L, mine) => L.goal.k === 'survive' ? 3 : mine <= L.par ? 3 : mine <= L.par * 1.7 ? 2 : 1;
// what the search should want besides material (score is from the side to move)
export function goalFn(o) { const v = { tower: 260, clear: 130, boss: 160 }[o.k]; if (!v) return null; return g => { let n = 0; for (let i = 0; i < 64; i++) { const p = g.b[i]; if (!p || p === ROCK || col(p)) continue; if (o.k === 'tower' ? typ(p) === T : o.k === 'clear' ? typ(p) !== K : g.hp[i]) n += o.k === 'boss' ? g.hp[i] : 1; } return g.s ? -n * v : n * v; }; }
