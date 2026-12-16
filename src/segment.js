// Souměrnost a automatický návrh spojů
import { splitPieces } from './split.js';

export function proposeSeams(m, count) { m.S = splitPieces(m, count); return m; }

// Souměrnost: najde svislou rovinu, podle které model sedí sám na sebe.
export function findSymmetry(m, project) {
  const P = m.P, n = P.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i++) { const d = i % 3; lo[d] = Math.min(lo[d], P[i]); hi[d] = Math.max(hi[d], P[i]); }
  const diag = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), step = Math.max(1, Math.floor(n / 500)); let best = null;
  for (const ax of [0, 2]) for (let o = -4; o <= 4; o++) {
    const x0 = (lo[ax] + hi[ax]) / 2 + o * diag * 0.004; let s = 0, c = 0;
    for (let v = 0; v < n; v += step) { const p = [P[3 * v], P[3 * v + 1], P[3 * v + 2]]; p[ax] = 2 * x0 - p[ax]; const q = project(p); s += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); c++; }
    if (!best || s / c < best.err) best = { axis: ax, at: x0, err: s / c };
  }
  best.rel = best.err / diag; return best;
}
