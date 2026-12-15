// Úpravy kostry. Každá funkce vrací novou síť, původní nemění. Švy (S) a ostré hrany (H) se přenášejí.
import { cloneMesh, compact, edgeMap, unkey, key, splitEdges, cutByField, vertexFaces, keepFaces, faceData, dist, boundaryLoops, pathGraph, dijkstra, pathTo } from './mesh.js';

const vec = (m, v) => [m.P[3 * v], m.P[3 * v + 1], m.P[3 * v + 2]], sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const from = (m, P, T, S = m.S, H = m.H) => ({ P: Float64Array.from(P), T: Uint32Array.from(T), S: new Set(S), H: new Set(H), sel: new Uint8Array(T.length / 3) });
const tidy = (m) => { const E = edgeMap(m); for (const X of [m.S, m.H]) for (const k of X) if (!E.has(k)) X.delete(k); return m; };

export function splitAt(m, k, p = null) { const [a, b] = unkey(k), q = p || [0, 1, 2].map((d) => (m.P[3 * a + d] + m.P[3 * b + d]) / 2), r = splitEdges(m, new Map([[k, q]])); return { m: { P: r.P, T: r.T, S: r.S, H: r.H, sel: r.sel }, v: r.vnew.get(k) }; }
export function poke(m, f, p) { const v = m.P.length / 3, [a, b, c] = m.T.subarray(3 * f, 3 * f + 3), T = [...m.T]; T.splice(3 * f, 3, a, b, v, b, c, v, c, a, v); return { m: from(m, [...m.P, ...p], T), v }; }
// Bod na povrchu: použije blízký bod, jinak rozdělí hranu, jinak plošku
export function pointOn(m, f, p, near = 0.16) {
  const t = [...m.T.subarray(3 * f, 3 * f + 3)], D = (v) => Math.hypot(...sub(vec(m, v), p)), size = Math.max(...t.map((v, i) => dist(m.P, v, t[(i + 1) % 3]))), v0 = t.reduce((a, b) => (D(b) < D(a) ? b : a)); if (D(v0) < size * near) return { m, v: v0 };
  let best = null; for (let i = 0; i < 3; i++) { const a = vec(m, t[i]), b = vec(m, t[(i + 1) % 3]), u = sub(b, a), s = Math.max(0.04, Math.min(0.96, dot(sub(p, a), u) / dot(u, u))), q = a.map((x, d) => x + s * u[d]), e = Math.hypot(...sub(q, p)); if (!best || e < best.e) best = { e, q, k: key(t[i], t[(i + 1) % 3]) }; }
  return best.e < size * near * 0.75 ? splitAt(m, best.k, best.q) : poke(m, f, p);
}
export function flip(m, k) {
  const L = edgeMap(m).get(k); if (!L || L.length !== 2 || m.S.has(k)) return null; let [a, b] = unkey(k); const [f, g] = L, T = m.T.slice(), o = (t) => [0, 1, 2].map((i) => m.T[3 * t + i]).find((v) => v !== a && v !== b);
  if (![0, 1, 2].some((i) => T[3 * f + i] === a && T[3 * f + (i + 1) % 3] === b)) [a, b] = [b, a]; const c = o(f), d = o(g); if (c === d || edgeMap(m).has(key(c, d))) return null; T.set([c, a, d], 3 * f); T.set([c, d, b], 3 * g); const r = from(m, m.P, T); return tidy(r);
}
// Sloučí body do jednoho místa
export function merge(m, verts, p = null) {
  const V = [...verts], t = V[0], q = p || [0, 1, 2].map((d) => V.reduce((s, v) => s + m.P[3 * v + d], 0) / V.length), map = (v) => (verts.has(v) ? t : v), P = m.P.slice(), T = [], seen = new Set(); P.set(q, 3 * t);
  for (let f = 0; f < m.T.length; f += 3) { const [a, b, c] = [map(m.T[f]), map(m.T[f + 1]), map(m.T[f + 2])]; if (a === b || b === c || a === c) continue; const s = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(s)) continue; seen.add(s); T.push(a, b, c); }
  if (!T.length) return null; const mv = (X) => [...X].map((k) => unkey(k).map(map)).filter(([a, b]) => a !== b).map(([a, b]) => key(a, b)), r = compact(tidy(from(m, P, T, mv(m.S), mv(m.H)))); r.v = r.map[t]; return r;
}

// Vyplní mnohoúhelník z existujících bodů (ořezávání uší v průměrné rovině). Pořadí bodů určuje směr plošek.
export function fillLoop(m, L) {
  const n = [0, 0, 0], c = [0, 1, 2].map((d) => L.reduce((s, v) => s + m.P[3 * v + d], 0) / L.length); L.forEach((v, i) => { const x = cross(sub(vec(m, v), c), sub(vec(m, L[(i + 1) % L.length]), c)); for (let d = 0; d < 3; d++) n[d] += x[d]; }); const N = unit(n), ux = unit(Math.abs(N[0]) < 0.8 ? cross(N, [1, 0, 0]) : cross(N, [0, 1, 0])), uy = cross(N, ux), p = new Map(L.map((v) => { const q = sub(vec(m, v), c); return [v, [dot(q, ux), dot(q, uy)]]; }));
  const ar = (a, b, d) => { const [x, y, z] = [p.get(a), p.get(b), p.get(d)]; return (y[0] - x[0]) * (z[1] - x[1]) - (y[1] - x[1]) * (z[0] - x[0]); }, R = [...L], T = [], per = (a, b, d) => { const l = dist(m.P, a, b) + dist(m.P, b, d) + dist(m.P, d, a); return ar(a, b, d) / (l * l); };
  while (R.length > 3) { let best = -1, q = -Infinity; for (let i = 0; i < R.length; i++) { const a = R[(i + R.length - 1) % R.length], b = R[i], d = R[(i + 1) % R.length], A = ar(a, b, d); let s = per(a, b, d); if (A <= 0) s -= 10; else if (R.some((v) => v !== a && v !== b && v !== d && ar(a, b, v) > 0 && ar(b, d, v) > 0 && ar(d, a, v) > 0)) s -= 5; if (s > q) { q = s; best = i; } } T.push(R[(best + R.length - 1) % R.length], R[best], R[(best + 1) % R.length]); R.splice(best, 1); } T.push(...R); return T;
}

// Smaže body a díru po nich zacelí; šev, který bodem procházel, se napojí
export function dissolve(m, verts) {
  let r = { ...cloneMesh(m) }; const alive = [...verts]; let failed = 0;
  for (const v of alive) {
    const F = []; for (let f = 0; f < r.T.length / 3; f++) if ([0, 1, 2].some((i) => r.T[3 * f + i] === v)) F.push(f); if (!F.length) continue;
    const next = new Map(); for (const f of F) for (let i = 0; i < 3; i++) if (r.T[3 * f + i] === v) next.set(r.T[3 * f + (i + 1) % 3], r.T[3 * f + (i + 2) % 3]);
    const to = new Set(next.values()), start = [...next.keys()].find((x) => !to.has(x)) ?? next.keys().next().value, ring = [start]; let w = start; while (next.has(w) && (w = next.get(w)) !== start && ring.length <= F.length) ring.push(w); const open = !to.has(start);
    const link = (X) => [...X].filter((k) => unkey(k).includes(v)).map((k) => unkey(k).find((x) => x !== v)), sv = link(r.S), hv = link(r.H), keep = new Set(F), T = []; for (let f = 0; f < r.T.length / 3; f++) if (!keep.has(f)) T.push(r.T[3 * f], r.T[3 * f + 1], r.T[3 * f + 2]);
    let N = []; const all = sv.length === 2 ? sv : hv.length === 2 ? hv : null, i = all ? ring.indexOf(all[0]) : -1, j = all ? ring.indexOf(all[1]) : -1;
    if (all && i >= 0 && j >= 0 && !open) { const A = [], B = []; for (let q = i; ; q = (q + 1) % ring.length) { A.push(ring[q]); if (q === j) break; } for (let q = j; ; q = (q + 1) % ring.length) { B.push(ring[q]); if (q === i) break; } for (const x of [A, B]) if (x.length >= 3) N.push(...fillLoop(r, x)); }
    else if (ring.length >= 3) N = fillLoop(r, ring);
    if (ring.length < 3 && !open) { failed++; continue; } if (!T.length && !N.length) { failed++; continue; }
    const q = from(r, r.P, [...T, ...N]); for (const [L, X] of [[sv, q.S], [hv, q.H]]) { for (const k of X) if (unkey(k).includes(v)) X.delete(k); if (L.length === 2) X.add(key(L[0], L[1])); } r = tidy(q);
  }
  r = compact(r); r.failed = failed; return r;
}
export const deleteFaces = (m, F) => { const r = keepFaces(m, (f) => !F.has(f)); r.sel.fill(0); return r; };
export function subdivide(m, F) { const s = new Map(); for (const f of F) for (let i = 0; i < 3; i++) { const a = m.T[3 * f + i], b = m.T[3 * f + (i + 1) % 3]; s.set(key(a, b), [0, 1, 2].map((d) => (m.P[3 * a + d] + m.P[3 * b + d]) / 2)); } const r = splitEdges(m, s); return { m: { P: r.P, T: r.T, S: r.S, H: r.H, sel: r.sel }, faces: new Set(r.parent.map((p, i) => (F.has(p) ? i : -1)).filter((i) => i >= 0)), verts: new Set(r.vnew.values()) }; }

// Vytáhne okrajové hrany: přidá pás plošek, nové body se vrátí k posunutí
export function extrude(m, edges, by) {
  const E = edgeMap(m), P = [...m.P], T = [...m.T], map = new Map(), dup = (v) => { if (!map.has(v)) { map.set(v, P.length / 3); P.push(...vec(m, v).map((x, d) => x + (by.get?.(v)?.[d] ?? 0))); } return map.get(v); }; let n = 0;
  for (const k of edges) { const L = E.get(k); if (!L || L.length !== 1) continue; const f = L[0]; for (let i = 0; i < 3; i++) { const a = m.T[3 * f + i], b = m.T[3 * f + (i + 1) % 3]; if (key(a, b) !== k) continue; const A = dup(a), B = dup(b); T.push(b, a, A, b, A, B); n++; } }
  if (!n) return null; const r = from(m, P, T); for (const k of m.S) for (const v of unkey(k)) if (map.has(v)) r.S.add(key(v, map.get(v))); tidy(r); const edge2 = new Set([...edges].filter((k) => E.get(k)?.length === 1).map((k) => { const [a, b] = unkey(k); return key(map.get(a), map.get(b)); })); return { m: r, verts: new Set(map.values()), edges: edge2 };
}
export function fillHole(m, k) { const l = boundaryLoops(m).find((x) => x.v.some((v, i) => i && key(v, x.v[i - 1]) === k)); if (!l || l.v[0] !== l.v[l.v.length - 1]) return null; const L = l.v.slice(0, -1), f = edgeMap(m).get(key(L[0], L[1]))[0], same = [0, 1, 2].some((i) => m.T[3 * f + i] === L[0] && m.T[3 * f + (i + 1) % 3] === L[1]); return from(m, m.P, [...m.T, ...fillLoop(m, same ? L.reverse() : L)]); }
// Nová ploška ze tří nebo čtyř bodů, směr podle sousedů
export function addFace(m, V) {
  let L = [...V]; if (L.length < 3 || L.length > 12) return null; const c = [0, 1, 2].map((d) => L.reduce((s, v) => s + m.P[3 * v + d], 0) / L.length), E = edgeMap(m); if (L.length > 3) { const n = unit(L.reduce((s, v, i) => { const x = cross(sub(vec(m, v), c), sub(vec(m, L[(i + 1) % L.length]), c)); return s.map((y, d) => y + x[d]); }, [1e-9, 0, 0])), u = unit(sub(vec(m, L[0]), c)), w = cross(n, u); L.sort((a, b) => { const A = sub(vec(m, a), c), B = sub(vec(m, b), c); return Math.atan2(dot(A, w), dot(A, u)) - Math.atan2(dot(B, w), dot(B, u)); }); }
  for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], q = E.get(key(a, b)); if (!q) continue; if (q.length > 1) return null; if ([0, 1, 2].some((j) => m.T[3 * q[0] + j] === a && m.T[3 * q[0] + (j + 1) % 3] === b)) { L.reverse(); } break; }
  const T = fillLoop(m, L), E2 = new Map(); for (let i = 0; i < T.length; i += 3) for (let j = 0; j < 3; j++) { const k = key(T[i + j], T[i + (j + 1) % 3]); E2.set(k, (E2.get(k) || 0) + 1); } for (const [k, n] of E2) if (n + (E.get(k)?.length || 0) > 2) return null; return from(m, m.P, [...m.T, ...T]);
}

// Rovný řez povrchem z bodu a do bodu b podél směru pohledu
export function knife(m, a, b, dir, project = null) {
  const A = vec(m, a), B = vec(m, b), n = unit(cross(sub(B, A), dir)), o = dot(n, A), u = sub(B, A), L2 = dot(u, u), F = new Float64Array(m.P.length / 3); for (let v = 0; v < F.length; v++) F[v] = dot(n, vec(m, v)) - o; F[a] = F[b] = 0;
  if (edgeMap(m).has(key(a, b))) return { m: cloneMesh(m), path: [a, b] };
  // plošky, kterými řez prochází, od bodu a k bodu b
  const T = m.T, E = edgeMap(m), vf = vertexFaces(m), P = (x, y) => { const t = F[x] / (F[x] - F[y]); return vec(m, x).map((q, d) => q + t * (m.P[3 * y + d] - q)); }; let best = null;
  for (let i = vf.st[a]; i < vf.st[a + 1]; i++) {
    let f = vf.L[i]; const j = [0, 1, 2].find((q) => T[3 * f + q] === a); let x = T[3 * f + (j + 1) % 3], y = T[3 * f + (j + 2) % 3]; if (F[x] * F[y] >= 0) continue; const path = new Set([f]); let len = 0, last = A, ok = false;
    for (let g = 0; g < 400; g++) { const p = P(x, y); len += Math.hypot(...sub(p, last)); last = p; const N = E.get(key(x, y)).filter((q) => q !== f); if (N.length !== 1) break; f = N[0]; path.add(f); const z = [0, 1, 2].map((q) => T[3 * f + q]).find((q) => q !== x && q !== y); if (z === b) { ok = true; len += Math.hypot(...sub(B, last)); break; } if (Math.abs(F[z]) < 1e-9) break; if (F[z] * F[x] < 0) y = z; else x = z; }
    if (ok && (!best || len < best.len)) best = { path, len };
  }
  if (!best || best.len > 4 * Math.sqrt(L2)) return null;
  const r = cutByField(m, F, { mark: false, mask: (f) => best.path.has(f), still: true, SN: 0.09 }), nb = pathGraph(r).map((L, v) => L.map(([w, c]) => [w, r.line.has(key(v, w)) ? c * 0.02 : c * 50])), q = dijkstra(nb, [a], { to: new Set([b]) }); if (q.end < 0) return null; const R = { P: r.P, T: r.T, S: r.S, H: r.H, sel: new Uint8Array(r.T.length / 3) };
  return { m: R, path: pathTo(q.prev, b) };
}
// Rovinný řez celým modelem
export function slice(m, [x, y, z, d]) { const F = new Float64Array(m.P.length / 3); for (let v = 0; v < F.length; v++) F[v] = x * m.P[3 * v] + y * m.P[3 * v + 1] + z * m.P[3 * v + 2] + d; if (F.every((q) => q >= 0) || F.every((q) => q <= 0)) return null; const r = cutByField(m, F, { mark: false, still: true, SN: 0.05 }), side = new Set(); for (let t = 0; t < r.T.length / 3; t++) if (r.f[r.T[3 * t]] + r.f[r.T[3 * t + 1]] + r.f[r.T[3 * t + 2]] > 0) side.add(t); return { m: { P: r.P, T: r.T, S: r.S, H: r.H, sel: new Uint8Array(r.T.length / 3) }, side, line: r.line }; }

export function smoothVerts(m, V, w = 0.5, hold = () => false) { const r = cloneMesh(m), nb = new Map([...V].map((v) => [v, new Set()])), bd = new Map(); for (const [k, L] of edgeMap(m)) { const [a, b] = unkey(k); nb.get(a)?.add(b); nb.get(b)?.add(a); if (L.length === 1) { (bd.get(a) || bd.set(a, []).get(a)).push(b); (bd.get(b) || bd.set(b, []).get(b)).push(a); } } for (const [v, N] of nb) { if (hold(v)) continue; const L = bd.get(v) || [...N], s = typeof w === 'function' ? w(v) : w; if (L.length) for (let d = 0; d < 3; d++) r.P[3 * v + d] += s * (L.reduce((q, u) => q + m.P[3 * u + d], 0) / L.length - m.P[3 * v + d]); } return r; }
export function vertexNormals(m) { const { N, A } = faceData(m), R = new Float64Array(m.P.length); for (let i = 0; i < m.T.length; i++) { const f = (i / 3) | 0; for (let d = 0; d < 3; d++) R[3 * m.T[i] + d] += A[f] * N[3 * f + d]; } for (let v = 0; v < R.length; v += 3) { const l = Math.hypot(R[v], R[v + 1], R[v + 2]) || 1; for (let d = 0; d < 3; d++) R[v + d] /= l; } return R; }
// Z vybraných plošek udělá samostatný díl: šev kolem, uvnitř žádný
export function makePiece(m, F) { const r = cloneMesh(m); for (const [k, L] of edgeMap(m)) { const n = L.filter((f) => F.has(f)).length; if (!n) continue; if (n === L.length) r.S.delete(k); else r.S.add(k); } return r; }
export const loose = (m) => { const used = new Set(m.T); return Array.from({ length: m.P.length / 3 }, (_, v) => v).filter((v) => !used.has(v)); };

// Srovná klikaté švy: body švu se posunou po povrchu mezi své sousedy, uzly, okraje a ostré hrany zůstanou
export function straighten(m, project = null, iter = 8, only = null) {
  const r = cloneMesh(m), E = edgeMap(m), g = new Map(), bd = new Set(), vf = vertexFaces(m), T = m.T; for (const [k, L] of E) if (L.length !== 2) for (const v of unkey(k)) bd.add(v); for (const k of m.H) for (const v of unkey(k)) bd.add(v);
  for (const k of m.S) { const [a, b] = unkey(k); (g.get(a) || g.set(a, []).get(a)).push(b); (g.get(b) || g.set(b, []).get(b)).push(a); } const N = (v) => { const out = []; for (let i = vf.st[v]; i < vf.st[v + 1]; i++) { const f = vf.L[i], [a, b, c] = [0, 1, 2].map((j) => vec(r, T[3 * f + j])); out.push(cross(sub(b, a), sub(c, a))); } return out; };
  // šev po výrazném zlomu tvaru drží, posun ostatních je omezený na třetinu okolních hran
  const { N: FN } = faceData(m), bend = (k) => { const L = E.get(k); return L.length === 2 ? Math.acos(Math.max(-1, Math.min(1, dot([FN[3 * L[0]], FN[3 * L[0] + 1], FN[3 * L[0] + 2]], [FN[3 * L[1]], FN[3 * L[1] + 1], FN[3 * L[1] + 2]])))) * 180 / Math.PI : 180; }, ease = new Map(), room = new Map(); for (const [v, L] of g) if (L.length === 2) { ease.set(v, Math.max(0, Math.min(1, 1.5 - Math.max(...L.map((u) => bend(key(u, v)))) / 24))); let s = 0, n = 0; for (let i = vf.st[v]; i < vf.st[v + 1]; i++) for (let j = 0; j < 3; j++) { const u = T[3 * vf.L[i] + j]; if (u !== v) { s += dist(m.P, u, v); n++; } } room.set(v, s / n / 3); }
  const V = [...g].filter(([v, L]) => L.length === 2 && ease.get(v) > 0 && !bd.has(v) && (!only || only.has(v))).map(([v]) => v), ref = new Map(V.map((v) => [v, N(v).map(unit)]));
  for (let i = 0; i < iter; i++) for (const v of V) { const [a, b] = g.get(v), old = vec(r, v); const q0 = ease.get(v) * 0.55; let p = old.map((x, d) => (1 - q0) * x + q0 / 2 * (r.P[3 * a + d] + r.P[3 * b + d])); if (project) p = project(p); { const o = vec(m, v), l = Math.hypot(...sub(p, o)), R = room.get(v); if (l > R) p = o.map((x, d) => x + (p[d] - x) * R / l); } const before = N(v).map((n) => Math.hypot(...n)); let w = 1; for (let q = 0; q < 4; q++, w /= 2) { r.P.set(old.map((x, d) => x + w * (p[d] - x)), 3 * v); const n = N(v); if (n.every((x, j) => dot(unit(x), ref.get(v)[j]) > 0.45 && Math.hypot(...x) > 0.25 * before[j])) break; if (q === 3) r.P.set(old, 3 * v); } }
  return r;
}
