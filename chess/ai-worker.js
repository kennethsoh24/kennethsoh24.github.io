// The chess AI runs here, off the main thread, so its search never freezes the animation.
import * as E from './engine.js';
self.onmessage = e => {
  const { id, state, depth, slack, kind, moves } = e.data;
  let m = null;
  try {
    if (kind === 'score') m = E.scoreMoves(state, depth);
    else if (kind === 'pv') m = moves.map(mv => pv(state, mv));   // the advisor's routes: move → best reply → best follow-up
    else m = E.bestMove(state, depth, slack);
  } catch (err) { /* fall through with null */ }
  self.postMessage({ id, m });
};

function pv(state, mv) {
  const a = E.makeMove(state, mv), out = { reply: null, follow: null };
  if (E.status(a) !== 'play' && E.status(a) !== 'check') return out;
  const r = E.scoreMoves(a, 2)[0]; if (!r) return out;
  out.reply = r.m;
  const b = E.makeMove(a, r.m);
  if (E.status(b) === 'play' || E.status(b) === 'check') out.follow = E.bestMove(b, 2, 0);
  return out;
}
