// Dosednutí kusů: po zaoblení povrchu se okraj menšího kusu položí přesně na větší, ať nikde nevisí ani není zapíchnutý.
import { components, keepFaces, edgeMap, unkey, key, faceData, makeMesh } from './mesh.js';
import { signed } from './attach.js'; import { relax } from './relax.js';

// Úprava jemné sítě po zaoblení: srovnat přehyby a posadit kusy na sebe. Hrany, které jsou ostré už na kostře, zůstanou.
export function finish(fine, cage, sym) {
  const m = fine.mesh, E = edgeMap(cage), { N } = faceData(cage), lim = Math.cos((cage.sharp || 75) * Math.PI / 180), hard = new Set(), P0 = m.P; for (const [k, L] of E) if (L.length === 2 && N[3 * L[0]] * N[3 * L[1]] + N[3 * L[0] + 1] * N[3 * L[1] + 1] + N[3 * L[0] + 2] * N[3 * L[1] + 2] < lim) hard.add(k);
  const r = relax(m, sym, { rounds: 40, skip: (k) => hard.has(fine.wire.get(k)) }); if (r.first) { const off = m.off?.length === P0.length ? m.off.slice() : new Float64Array(P0.length); for (let i = 0; i < off.length; i++) off[i] += r.P[i] - P0[i]; m.off = off; m.P = P0.constructor.from(r.P); }
  return settle(m, sym);
}

// m: jemná síť po zaoblení (u souměrného modelu půlka). Posun se přičte k m.off, aby se použil i při tažení.
export function settle(m, sym) {
  const n = m.P.length / 3, w = makeMesh(m.P, m.T), { id, count } = components(w); if (count < 2 || count > 60) return m; const { A } = faceData(w), a = new Float64Array(count); id.forEach((c, f) => { a[c] += A[f]; });
  const order = [...a.keys()].sort((x, y) => a[y] - a[x]), mid = (v) => sym && Math.abs(m.P[3 * v + sym.axis] - sym.at) < 1e-5 * Math.sqrt(a[order[0]]) + 1e-6, P = Float64Array.from(m.P), D = new Float64Array(3 * n), size = Math.sqrt(a[order[0]]), fields = new Map();
  const of = new Int32Array(n).fill(-1); for (let i = 0; i < m.T.length; i++) of[m.T[i]] = id[(i / 3) | 0];
  const field = (c) => { if (!fields.has(c)) { const k = keepFaces({ ...w, P }, (f) => id[f] === c); fields.set(c, signed({ P: k.P, T: k.T }, true)); } return fields.get(c); };
  for (const c of order.slice(1)) {
    const T = []; for (let i = 0; i < m.T.length; i += 3) if (id[i / 3] === c) T.push(m.T[i], m.T[i + 1], m.T[i + 2]); const E = edgeMap({ T }), V = [...new Set(T)], rim = new Set(); for (const [k, L] of E) if (L.length === 1) { const [u, v] = unkey(k); if (!(mid(u) && mid(v))) { rim.add(u); rim.add(v); } } if (!rim.size) continue;
    const nb = new Map(V.map((v) => [v, []])); let edge = 0; for (const k of E.keys()) { const [u, v] = unkey(k); nb.get(u).push(v); nb.get(v).push(u); edge += Math.hypot(P[3 * u] - P[3 * v], P[3 * u + 1] - P[3 * v + 1], P[3 * u + 2] - P[3 * v + 2]); } edge /= E.size;
    // okraj po smyčkách: na který větší kus dosedá
    const part = Math.sqrt(a[c]), loops = [], seen = new Set(); for (const s of rim) { if (seen.has(s)) continue; const L = [s]; seen.add(s); for (let i = 0; i < L.length; i++) for (const u of nb.get(L[i])) if (rim.has(u) && !seen.has(u) && E.get(key(L[i], u)).length === 1) { seen.add(u); L.push(u); } loops.push(L); }
    const hosts = order.filter((h) => a[h] > a[c]), near = (v) => { let b = null; for (const h of hosts) { const q = field(h)(P[3 * v], P[3 * v + 1], P[3 * v + 2]), d = Math.abs(q[0]); if (!b || d < b[0]) b = [d, q, h]; } return b; }, pin = new Map(), on = new Set(), lim = Math.min(0.06 * size, 0.3 * part);
    for (const L of loops) { const q = L.map((v) => [v, near(v)]), d = q.map((x) => x[1][0]).sort((x, y) => x - y); if (d[d.length >> 1] > 0.5 * lim) continue; for (const [v, [e, z, h]] of q) { if (e > lim || (z[1] && e > 0.25 * lim)) continue; on.add(h); const t = [0, 1, 2].map((k) => z[3][k] - P[3 * v + k]); if (sym && mid(v)) t[sym.axis] = 0; pin.set(v, t); } } if (!pin.size) continue;
    // posun se rozejde do okolí a do dálky vyzní
    const ring = new Map([...pin.keys()].map((v) => [v, 0])), Q = [...pin.keys()]; for (let i = 0; i < Q.length; i++) for (const u of nb.get(Q[i])) if (!ring.has(u)) { ring.set(u, ring.get(Q[i]) + 1); Q.push(u); } const big = Math.max(...[...pin.values()].map((t) => Math.hypot(...t))), R = Math.max(4, Math.ceil(3.5 * big / edge)), Y = new Map(V.map((v) => [v, pin.get(v)?.slice() || [0, 0, 0]])), free = V.filter((v) => !pin.has(v) && ring.get(v) < R && !(rim.has(v)));
    const spread = (Z, list, it) => { for (let k = 0; k < it; k++) for (const v of list) { const s = [0, 0, 0], L = nb.get(v); for (const u of L) { const z = Z.get(u); s[0] += z[0]; s[1] += z[1]; s[2] += z[2]; } const t = Z.get(v); for (let d = 0; d < 3; d++) t[d] = s[d] / L.length; if (sym && mid(v)) t[sym.axis] = 0; } }; spread(Y, free, 40);
    for (const v of V) for (let d = 0; d < 3; d++) P[3 * v + d] += Y.get(v)[d];
    // co je těsně u okraje pod povrchem, vystoupí ven
    const F = [...on].map(field); for (let it = 0; it < 6; it++) { const Z = new Map(V.map((v) => [v, [0, 0, 0]])); let bad = 0; const hit = new Set(); for (const v of V) { if (pin.has(v) || ring.get(v) > R + 3) continue; for (const f of F) { const q = f(P[3 * v], P[3 * v + 1], P[3 * v + 2]); const want = 0.12 * edge * Math.min(3, ring.get(v)); if (q[1] || q[0] >= want * 0.5 || q[0] < -lim) continue; const l = Math.hypot(...q[2]) || 1, g = want - q[0]; for (let d = 0; d < 3; d++) Z.get(v)[d] += g * q[2][d] / l; if (sym && mid(v)) Z.get(v)[sym.axis] = 0; hit.add(v); bad++; break; } } if (!bad) break; spread(Z, free.filter((v) => !hit.has(v)), 6); for (const v of V) for (let d = 0; d < 3; d++) P[3 * v + d] += Z.get(v)[d]; }
    fields.delete(c);
  }
  let any = false; for (let i = 0; i < 3 * n; i++) { D[i] = P[i] - m.P[i]; if (D[i]) any = true; } if (!any) return m; const off = m.off?.length === D.length ? m.off.slice() : new Float64Array(3 * n); for (let i = 0; i < off.length; i++) off[i] += D[i]; m.off = off; m.P = m.P.constructor.from(P); return m;
}
