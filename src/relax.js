// Rovnání přehybů: uvnitř dílu se pěna jen ohýbá, dvě sousední plošky se nesmí složit na sebe. Kde k tomu dojde, okolí se povolí.
// Okraj a spoje se hýbou jen podél své čáry, rohy a křížení spojů zůstanou.
import { edgeMap, unkey, faceData } from './mesh.js';

export function relax(m, sym, { deg = 75, rounds = 80, skip = null } = {}) {
  const E = edgeMap(m), lim = Math.cos(deg * Math.PI / 180), inner = [], nb = new Map(), line = new Map(), add = (M, a, b) => { (M.get(a) || M.set(a, []).get(a)).push(b); (M.get(b) || M.set(b, []).get(b)).push(a); };
  const mid = (v) => sym && Math.abs(m.P[3 * v + sym.axis] - sym.at) < 1e-6; for (const [k, L] of E) { const [a, b] = unkey(k); add(nb, a, b); if (L.length === 2 && !m.S.has(k) && !m.H?.has(k) && !skip?.(k)) inner.push([k, L]); else if (!(L.length === 1 && mid(a) && mid(b)) || m.S.has(k)) add(line, a, b); }
  const q = { ...m, P: Float64Array.from(m.P) }, P = q.P; let first = 0, left = 0;
  for (let it = 0; it < rounds; it++) {
    const { N } = faceData(q), V = new Set(); left = 0; for (const [, L] of inner) { const a = 3 * L[0], b = 3 * L[1]; if (N[a] * N[b] + N[a + 1] * N[b + 1] + N[a + 2] * N[b + 2] < lim) { left++; for (const f of L) for (let j = 0; j < 3; j++) V.add(q.T[3 * f + j]); } } if (!it) first = left; if (!left) break;
    if (it % 8 === 7) for (const v of [...V]) for (const u of nb.get(v)) V.add(u); // když to nestačí, povolí se širší okolí
    const R = []; for (const v of V) { const l = line.get(v); if (l && l.length !== 2) continue; const L = l || nb.get(v), s = [0, 0, 0]; for (const u of L) for (let d = 0; d < 3; d++) s[d] += P[3 * u + d] / L.length; const w = l ? 0.3 : 0.6; for (let d = 0; d < 3; d++) s[d] = P[3 * v + d] + w * (s[d] - P[3 * v + d]); if (mid(v)) s[sym.axis] = sym.at; R.push([v, s]); }
    if (!R.length) break; for (const [v, s] of R) for (let d = 0; d < 3; d++) P[3 * v + d] = s[d];
  }
  return { P, first, left };
}
