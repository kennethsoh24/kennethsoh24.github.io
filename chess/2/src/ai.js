import { Game, think, search } from './engine.js';
import { goalFn } from './levels.js';
export function answer(d) { const g = new Game(d.fen, { ink: d.ink, gear: d.gear, hp: d.hp }); g.own = d.own; g.keys = d.keys; const goal = d.goal ? goalFn(d.goal) : null; const m = d.hint ? (search(g, { depth: 7, ms: 900, goal }) || {}).m : think(g, d.lv, Math.random, goal); return m ? { f: m.f, t: m.t, pr: m.pr, g: m.g } : null; }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = e => { let m = null; try { m = answer(e.data); } catch (x) { m = null; } postMessage({ id: e.data.id, m }); };
