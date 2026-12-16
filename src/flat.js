// Rozložení dílů do roviny a popis švů. Vše v milimetrech, rovina je pohled na vnější stranu pěny, osa y nahoru.
import { edgeMap, unkey, key, pieces, seamLines, vertexFaces, boundaryLoops } from './mesh.js';

const acos = (x) => Math.acos(Math.max(-1, Math.min(1, x)));

// Pořadí uzlů s malou šířkou pásu a rozklad matice v obálce
function rcm(adj) {
  const n = adj.length, seen = new Uint8Array(n), out = [];
  const bfs = (s, mark) => { const q = [s], S = new Set(q); for (let i = 0; i < q.length; i++) for (const u of adj[q[i]].slice().sort((a, b) => adj[a].length - adj[b].length)) if (!S.has(u) && !seen[u]) { S.add(u); q.push(u); } if (mark) for (const v of q) seen[v] = 1; return q; };
  for (let s = 0; s < n; s++) if (!seen[s]) { let a = s; for (let i = 0; i < 4; i++) { const q = bfs(a); a = q[q.length - 1]; } out.push(...bfs(a, true)); }
  const p = new Int32Array(n); out.reverse().forEach((v, i) => { p[v] = i; }); return p;
}
class Sky {
  constructor(n, first) { this.n = n; this.f = first; this.o = new Float64Array(n + 1); for (let i = 0; i < n; i++) this.o[i + 1] = this.o[i] + i - first[i] + 1; this.a = new Float64Array(this.o[n]); }
  add(i, j, v) { if (j > i) { const t = i; i = j; j = t; } this.a[this.o[i] + j - this.f[i]] += v; }
  factor() {
    const { n, f, o, a } = this;
    for (let i = 0; i < n; i++) {
      const fi = f[i], oi = o[i] - fi;
      for (let j = fi; j <= i; j++) { const oj = o[j] - f[j]; let s = a[oi + j]; for (let k = Math.max(fi, f[j]); k < j; k++) s -= a[oi + k] * a[oj + k]; if (j < i) a[oi + j] = s / a[oj + j]; else a[oi + i] = Math.sqrt(Math.max(s, 1e-12)); }
    }
    return this;
  }
  solve(b) { const { n, f, o, a } = this, x = Float64Array.from(b); for (let i = 0; i < n; i++) { const q = o[i] - f[i]; let s = x[i]; for (let k = f[i]; k < i; k++) s -= a[q + k] * x[k]; x[i] = s / a[q + i]; } for (let i = n - 1; i >= 0; i--) { const q = o[i] - f[i], v = x[i] /= a[q + i]; for (let k = f[i]; k < i; k++) x[k] -= a[q + k] * v; } return x; }
}

// X: body 3D (3n), T: trojúhelníky. Vrací { U: 2n, s: hlavní protažení na plošku, flips }
export function unfold(X, T, max = 400) {
  const n = X.length / 3, m = T.length / 3, L = [];
  // tvar každé plošky v její rovině
  const R = new Float64Array(6 * m), cot = new Float64Array(3 * m), area = new Float64Array(m);
  for (let t = 0; t < m; t++) {
    const [a, b, c] = [T[3 * t], T[3 * t + 1], T[3 * t + 2]].map((v) => [X[3 * v], X[3 * v + 1], X[3 * v + 2]]), u = b.map((x, d) => x - a[d]), v = c.map((x, d) => x - a[d]), l = Math.hypot(...u) || 1e-9, x = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / l, y = Math.max(1e-6, Math.sqrt(Math.max(0, v[0] ** 2 + v[1] ** 2 + v[2] ** 2 - x * x)));
    R.set([0, 0, l, 0, x, y], 6 * t); area[t] = l * y / 2; const A2 = 2 * area[t];
    cot[3 * t] = (l * x) / A2; cot[3 * t + 1] = (l * (l - x)) / A2; cot[3 * t + 2] = (x * (x - l) + y * y) / A2; // úhly u a, b, c
  }
  const adj = Array.from({ length: n }, () => new Set()); for (let t = 0; t < m; t++) for (let i = 0; i < 3; i++) { const a = T[3 * t + i], b = T[3 * t + (i + 1) % 3]; adj[a].add(b); adj[b].add(a); }
  const A = adj.map((s) => [...s]), p = rcm(A), first = new Int32Array(n); for (let v = 0; v < n; v++) { let f = p[v]; for (const u of A[v]) f = Math.min(f, p[u]); first[p[v]] = f; }
  // 1) úhlojevné rozvinutí (LSCM) jako začátek
  const E = new Map(); for (let t = 0; t < m; t++) for (let i = 0; i < 3; i++) E.set(T[3 * t + i] * n + T[3 * t + (i + 1) % 3], t);
  const bd = []; for (const k of E.keys()) { const a = Math.floor(k / n), b = k % n; if (!E.has(b * n + a)) bd.push([a, b]); }
  const D = (a, b) => Math.hypot(X[3 * a] - X[3 * b], X[3 * a + 1] - X[3 * b + 1], X[3 * a + 2] - X[3 * b + 2]);
  let q0 = bd[0][0], q1 = q0; for (let k = 0; k < 3; k++) { for (const [v] of bd) if (D(v, q0) > D(q1, q0)) q1 = v; const t = q0; q0 = q1; q1 = t; }
  const f2 = new Int32Array(2 * n); for (let i = 0; i < n; i++) { f2[2 * i] = 2 * first[i]; f2[2 * i + 1] = 2 * first[i]; }
  const pin = new Map([[2 * p[q0], 0], [2 * p[q0] + 1, 0], [2 * p[q1], D(q0, q1)], [2 * p[q1] + 1, 0]]), S = new Sky(2 * n, f2), rhs = new Float64Array(2 * n);
  const put = (i, j, v) => { const a = pin.has(i), b = pin.has(j); if (a && b) return; if (a) rhs[j] -= v * pin.get(i); else if (b) rhs[i] -= v * pin.get(j); else S.add(i, j, v); };
  const diag = (i, v) => { if (!pin.has(i)) S.add(i, i, v); };
  for (let t = 0; t < m; t++) for (let i = 0; i < 3; i++) { const a = p[T[3 * t + (i + 1) % 3]], b = p[T[3 * t + (i + 2) % 3]], w = cot[3 * t + i] / 2; for (const d of [0, 1]) { diag(2 * a + d, w); diag(2 * b + d, w); put(2 * a + d, 2 * b + d, -w); } }
  for (const [a, b] of bd) { put(2 * p[a], 2 * p[b] + 1, -0.5); put(2 * p[b], 2 * p[a] + 1, 0.5); }
  for (const [i, v] of pin) { S.add(i, i, 1); rhs[i] = v; } for (let i = 0; i < 2 * n; i++) S.add(i, i, 1e-9);
  let Z = S.factor().solve(rhs); const U = new Float64Array(2 * n); for (let v = 0; v < n; v++) { U[2 * v] = Z[2 * p[v]]; U[2 * v + 1] = Z[2 * p[v] + 1]; }
  let a0 = 0, a1 = 0; const sa = (t) => { const [a, b, c] = [T[3 * t], T[3 * t + 1], T[3 * t + 2]]; return ((U[2 * b] - U[2 * a]) * (U[2 * c + 1] - U[2 * a + 1]) - (U[2 * b + 1] - U[2 * a + 1]) * (U[2 * c] - U[2 * a])) / 2; };
  for (let t = 0; t < m; t++) { a0 += area[t]; a1 += sa(t); } const k = Math.sqrt(a0 / Math.max(1e-9, Math.abs(a1))); for (let i = 0; i < 2 * n; i++) U[i] *= k;
  // 2) co nejmenší změna délek (ARAP)
  const G = new Sky(n, first), W = cot.map((x) => Math.max(0.02, Math.min(8, x)) / 2);
  for (let t = 0; t < m; t++) for (let i = 0; i < 3; i++) { const a = p[T[3 * t + (i + 1) % 3]], b = p[T[3 * t + (i + 2) % 3]], w = W[3 * t + i]; G.add(a, a, w); G.add(b, b, w); G.add(a, b, -w); }
  G.add(0, 0, 1e-6 * G.a[0] + 1e-9); G.factor();
  let last = Infinity, prev = null, mom = 0;
  for (let it = 0; it < max; it++) {
    const bx = new Float64Array(n), by = new Float64Array(n); let e = 0;
    for (let t = 0; t < m; t++) {
      let c = 0, s = 0; const v = [T[3 * t], T[3 * t + 1], T[3 * t + 2]];
      for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, l = (i + 2) % 3, w = W[3 * t + i], rx = R[6 * t + 2 * l] - R[6 * t + 2 * j], ry = R[6 * t + 2 * l + 1] - R[6 * t + 2 * j + 1], ux = U[2 * v[l]] - U[2 * v[j]], uy = U[2 * v[l] + 1] - U[2 * v[j] + 1]; c += w * (rx * ux + ry * uy); s += w * (rx * uy - ry * ux); }
      const h = Math.hypot(c, s) || 1; c /= h; s /= h;
      for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, l = (i + 2) % 3, w = W[3 * t + i], rx = R[6 * t + 2 * l] - R[6 * t + 2 * j], ry = R[6 * t + 2 * l + 1] - R[6 * t + 2 * j + 1], x = c * rx - s * ry, y = s * rx + c * ry, a = p[v[j]], b = p[v[l]]; bx[a] -= w * x; bx[b] += w * x; by[a] -= w * y; by[b] += w * y; e += w * ((U[2 * v[l]] - U[2 * v[j]] - x) ** 2 + (U[2 * v[l] + 1] - U[2 * v[j] + 1] - y) ** 2); }
    }
    if (e > last * 1.0000001) mom = 0; else if (last - e < 2e-6 * e + 1e-9 * a0 && it > 8) break; else mom = Math.min(0.92, mom + 0.06);
    last = e; const x = G.solve(bx), y = G.solve(by), N = new Float64Array(2 * n); for (let v = 0; v < n; v++) { N[2 * v] = x[p[v]]; N[2 * v + 1] = y[p[v]]; }
    for (let i = 0; i < 2 * n; i++) U[i] = N[i] + (prev ? mom * (N[i] - prev[i]) : 0); prev = N;
  }
  if (prev) U.set(prev);
  // ojedinělé převrácené plošky (u špiček, kde jsou díly široké milimetr) srovná místní vyhlazení
  const ring = new Map(); for (const [a, b] of bd) { (ring.get(a) || ring.set(a, []).get(a)).push(b); (ring.get(b) || ring.set(b, []).get(b)).push(a); }
  for (let it = 0; it < 60; it++) {
    const V = new Set(); for (let t = 0; t < m; t++) if (sa(t) < area[t] * 0.02) for (let i = 0; i < 3; i++) { V.add(T[3 * t + i]); if (it > 15) for (const u of A[T[3 * t + i]]) V.add(u); }
    if (!V.size) break; for (const v of V) { const L = ring.get(v) || A[v]; let x = 0, y = 0; for (const u of L) { x += U[2 * u]; y += U[2 * u + 1]; } const k = ring.has(v) ? 0.35 : 0.7; U[2 * v] += k * (x / L.length - U[2 * v]); U[2 * v + 1] += k * (y / L.length - U[2 * v + 1]); }
  }
  const s = new Float64Array(m); let flips = 0;
  for (let t = 0; t < m; t++) { // největší změna délky v plošce
    const [a, b, c] = [T[3 * t], T[3 * t + 1], T[3 * t + 2]], l = R[6 * t + 2], x = R[6 * t + 4], y = R[6 * t + 5], ux = (U[2 * b] - U[2 * a]) / l, uy = (U[2 * b + 1] - U[2 * a + 1]) / l, vx = (U[2 * c] - U[2 * a] - x * ux) / y, vy = (U[2 * c + 1] - U[2 * a + 1] - x * uy) / y;
    const E1 = (ux + vy) / 2, F = (ux - vy) / 2, g = (uy + vx) / 2, H = (uy - vx) / 2, Q = Math.hypot(E1, H), K = Math.hypot(F, g); s[t] = Math.max(Math.abs(Q + K - 1), Math.abs(Q - K - 1)); if (Q - K < 0) flips++;
  }
  return { U, s, area, flips };
}

// Kříží se obrys sám se sebou?
function selfCross(P) {
  const at = [0]; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length]; at.push(at[i] + Math.hypot(q[0] - P[i][0], q[1] - P[i][1])); } const all = at[P.length];
  const n = P.length, C = 12, H = new Map(), cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], seen = new Set();
    for (let x = Math.floor(Math.min(a[0], b[0]) / C); x <= Math.floor(Math.max(a[0], b[0]) / C); x++) for (let y = Math.floor(Math.min(a[1], b[1]) / C); y <= Math.floor(Math.max(a[1], b[1]) / C); y++) {
      const k = x * 100003 + y, L = H.get(k);
      if (L) for (const j of L) { if (seen.has(j)) continue; seen.add(j); const g = Math.abs(at[i] - at[j]); if (Math.min(g, all - g) < 8 || Math.min(Math.abs(i - j), n - Math.abs(i - j)) < 2) continue; const c = P[j], d = P[(j + 1) % n]; if (cr(a, b, c) * cr(a, b, d) < -1e-9 && cr(c, d, a) * cr(c, d, b) < -1e-9) return true; }
      if (L) L.push(i); else H.set(k, [i]);
    }
  }
  return false;
}

// Délky obou stran švu a místa značek na nich
function sides(c) { for (const sd of c.side) { const A = [0]; for (let i = 1; i < c.v.length; i++) A.push(A[i - 1] + Math.hypot(sd.pt[i][0] - sd.pt[i - 1][0], sd.pt[i][1] - sd.pt[i - 1][1])); sd.A = A; sd.mark = c.marks.map((x) => { let j = 0; while (j < c.A.length - 2 && c.A[j + 1] < x) j++; const t = (x - c.A[j]) / (c.A[j + 1] - c.A[j] || 1); return A[j] + t * (A[j + 1] - A[j]); }); } }
// Kam dát čárky: tam, kde začíná a končí úsek, ve kterém je jedna hrana delší než druhá. Mezi nimi je rozdíl rovnoměrný.
function places(c, step) {
  if (c.len < 0.66 * step) return []; const N = Math.max(4, Math.min(120, Math.round(c.len / 4))), [a, b] = c.side, D = [0], at = (A, x) => { let j = 0; while (j < c.A.length - 2 && c.A[j + 1] < x) j++; return A[j] + (x - c.A[j]) / (c.A[j + 1] - c.A[j] || 1) * (A[j + 1] - A[j]); }; for (let i = 1; i <= N; i++) { const x = c.len * i / N; D.push(at(b.A, x) - at(a.A, x)); }
  const u = c.len / N, few = Math.max(1, Math.ceil(Math.max(8, 0.31 * step) / u)), most = Math.max(few + 1, Math.floor(step * 1.5 / u)), best = [0], from = [0]; // nejmenší počet rovných úseků, které rozdíl délek popíšou na půl milimetru
  const miss = (i, j) => { let m = 0; for (let k = i + 1; k < j; k++) m = Math.max(m, Math.abs(D[k] - D[i] - (D[j] - D[i]) * (k - i) / (j - i))); return m; };
  for (let j = 1; j <= N; j++) { best[j] = Infinity; for (let i = Math.max(0, j - most); i < j; i++) { if (best[i] === Infinity || (j - i < few && !(i === 0 && j === N))) continue; const e = best[i] + 1 + (miss(i, j) / 0.45) ** 2 + 0.15 * Math.abs((j - i) * u / step - 1); if (e < best[j]) { best[j] = e; from[j] = i; } } }
  if (best[N] === Infinity) return null; const R = []; for (let j = from[N]; j > 0; j = from[j]) R.unshift(c.len * j / N); return R;
}
function compare({ pieces: out, chains }) { for (const p of out) p.gap = 0; for (const c of chains) if (c.ok) c.seg.forEach((z, i) => { const [A, B] = c.side.map((sd) => sd.mark[i + 1] - sd.mark[i]); z.diff = B - A; z.rel = Math.abs(z.diff) / Math.max(1, Math.min(A, B)); for (const sd of c.side) out[sd.piece].gap = Math.max(out[sd.piece].gap, Math.abs(z.diff)); }); }

// Ruční posuny bodů obrysu. D: díl → [[smyčka, bod, dx, dy], …]; volá se pokaždé nad původním tvarem
export function reshape(res, D) {
  const area = (p) => Math.abs(p.loops.reduce((s, L, n) => { const a = Math.abs(L.reduce((z, e, i) => { const w = L[(i + 1) % L.length].p; return z + e.p[0] * w[1] - e.p[1] * w[0]; }, 0)) / 2; return n ? s - a : a; }, 0));
  for (const p of res.pieces) { if (!p.loops.length) continue; if (p.area0 === undefined) { for (const L of p.loops) for (const e of L) e.p0 = [...e.p]; p.area0 = p.area; p.flat0 = area(p); } for (const L of p.loops) for (const e of L) { e.p[0] = e.p0[0]; e.p[1] = e.p0[1]; } for (const [l, i, x, y] of D.get(p.id) || []) { const e = p.loops[l]?.[i]; if (e) { e.p[0] += x; e.p[1] += y; } } p.area = p.area0 + area(p) - p.flat0; p.cross = selfCross(p.loops[0].map((e) => e.p)); }
  for (const c of res.chains) if (c.ok) sides(c); compare(res); return res;
}

// o: { scale, foam, bend, sym, order, step }
export function layFlat(m, o) {
  const { P, T } = m, info = pieces(m), E = edgeMap(m), vf = vertexFaces(m), nf = T.length / 3, s = o.scale, step = o.step || 45;
  // spoj vedený po okraji nic nespojuje
  { const S = new Set(); for (const k of m.S) if (E.get(k)?.length !== 1) S.add(k); if (S.size !== m.S.size) m = { ...m, S }; }
  const wall = new Set(m.S); for (const [k, L] of E) if (L.length > 2) wall.add(k);
  // rozstřižení podle švů: každý vějíř plošek dostane vlastní vrchol
  const cv = new Int32Array(3 * nf).fill(-1), src = [];
  for (let v = 0; v < P.length / 3; v++) {
    const F = []; for (let i = vf.st[v]; i < vf.st[v + 1]; i++) F.push(vf.L[i]);
    const at = (f) => { for (let i = 0; i < 3; i++) if (T[3 * f + i] === v) return 3 * f + i; return -1; };
    for (const f0 of F) { if (cv[at(f0)] >= 0) continue; const id = src.length; src.push(v); cv[at(f0)] = id; const q = [f0]; while (q.length) { const f = q.pop(); for (let i = 0; i < 3; i++) { const a = T[3 * f + i], b = T[3 * f + (i + 1) % 3]; if (a !== v && b !== v) continue; const k = key(a, b); if (wall.has(k)) continue; for (const g of E.get(k)) { const c = at(g); if (cv[c] < 0) { cv[c] = id; q.push(g); } } } } }
  }
  // normály v rámci dílu, vyhlazené asi na 8 mm
  const N = new Float64Array(3 * src.length), nbr = Array.from({ length: src.length }, () => new Set());
  for (let f = 0; f < nf; f++) { const [a, b, c] = [0, 1, 2].map((i) => 3 * T[3 * f + i]), u = [0, 1, 2].map((d) => P[b + d] - P[a + d]), v = [0, 1, 2].map((d) => P[c + d] - P[a + d]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (let i = 0; i < 3; i++) { const k = cv[3 * f + i]; for (let d = 0; d < 3; d++) N[3 * k + d] += x[d]; nbr[k].add(cv[3 * f + (i + 1) % 3]); nbr[k].add(cv[3 * f + (i + 2) % 3]); } }
  const unit = (A) => { for (let i = 0; i < A.length; i += 3) { const l = Math.hypot(A[i], A[i + 1], A[i + 2]) || 1; A[i] /= l; A[i + 1] /= l; A[i + 2] /= l; } return A; };
  const blur = (A, k) => { for (let r = 0; r < k; r++) { const B = A.slice(); for (let v = 0; v < src.length; v++) for (const u of nbr[v]) for (let d = 0; d < 3; d++) B[3 * v + d] += A[3 * u + d]; A = unit(B); } return A; };
  const Ns = blur(unit(N), 1);
  // pro úkosy: tlustá pěna neudělá přes šířku dílu ostrý oblouk, směr u hrany se proto průměruje asi přes dvojnásobek tloušťky
  let el = 0, en = 0; for (const k of E.keys()) { const [a, b] = unkey(k); el += s * Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]); en++; }
  const Nb = blur(Ns, Math.max(2, Math.min(160, Math.ceil(2 * (2 * o.foam * en / el) ** 2))));
  // ohnutá pěna drží délku uprostřed tloušťky, ne na povrchu
  // (u ostrých špiček se posun zmenší, jinak by se plošky převrátily)
  const X = new Float64Array(3 * src.length), off = new Float64Array(src.length);
  if (o.bend) {
    for (let k = 0; k < src.length; k++) { let c = 0; for (const u of nbr[k]) { let a = 0, l = 0; for (let d = 0; d < 3; d++) { const x = (P[3 * src[k] + d] - P[3 * src[u] + d]) * s; a += x * (Ns[3 * k + d] - Ns[3 * u + d]); l += x * x; } if (l > 0) c = Math.max(c, a / l); } off[k] = Math.min(o.foam / 2, c > 0 ? 0.35 / c : Infinity); }
    for (let r = 0; r < 4; r++) { const q = off.slice(); for (let k = 0; k < q.length; k++) { let a = q[k], mn = q[k]; for (const u of nbr[k]) { a += q[u]; mn = Math.min(mn, q[u]); } off[k] = Math.min(q[k], (a / (nbr[k].size + 1) + mn) / 2); } }
  }
  for (let k = 0; k < src.length; k++) for (let d = 0; d < 3; d++) X[3 * k + d] = P[3 * src[k] + d] * s - off[k] * Ns[3 * k + d];

  const out = info.info.map((p) => ({ id: p.id, area: p.area * s * s, chi: p.chi, loops: [], problem: p.chi === 2 ? 'closed' : '' })), byP = out.map(() => []);
  for (let f = 0; f < nf; f++) byP[info.id[f]].push(f);
  const U = new Float64Array(2 * src.length), pts = new Map(), ptOf = (k) => pts.get(k) || pts.set(k, [U[2 * k], U[2 * k + 1]]).get(k), mirror = (v) => o.sym && Math.abs(P[3 * v + o.sym.axis] - o.sym.at) * s < 0.5;
  // řetězce švů se společnými značkami
  const bd = new Set(); for (const [k, L] of E) if (L.length === 1) { const [a, b] = unkey(k); bd.add(a); bd.add(b); }
  const chains = seamLines(m.S, bd).map((v, id) => { const A = [0]; for (let i = 1; i < v.length; i++) A.push(A[i - 1] + s * Math.hypot(...[0, 1, 2].map((d) => P[3 * v[i] + d] - P[3 * v[i - 1] + d]))); return { id, v, A, len: A[A.length - 1], side: [null, null] }; });
  // prostřední hrana půlky: lepí se k zrcadlovému dvojčeti
  if (o.sym) { const K = new Set(); for (const [k, L] of E) if (L.length === 1) { const [a, b] = unkey(k); if (mirror(a) && mirror(b)) K.add(k); } const stop = new Set(); for (const k of m.S) for (const v of unkey(k)) stop.add(v);
    for (const v of seamLines(K, stop)) { const A = [0]; for (let i = 1; i < v.length; i++) A.push(A[i - 1] + s * Math.hypot(...[0, 1, 2].map((d) => P[3 * v[i] + d] - P[3 * v[i - 1] + d]))); chains.push({ id: chains.length, v, A, len: A[A.length - 1], side: [null, null], mid: true }); } }
  const where = new Map(); for (const c of chains) for (let i = 1; i < c.v.length; i++) where.set(key(c.v[i - 1], c.v[i]), [c, i - 1, c.v[i - 1]]);

  for (const p of out) {
    if (p.problem) continue; const F = byP[p.id], loc = new Map(), ids = [], t = new Uint32Array(3 * F.length);
    F.forEach((f, i) => { for (let j = 0; j < 3; j++) { const k = cv[3 * f + j]; let l = loc.get(k); if (l === undefined) { l = ids.length; loc.set(k, l); ids.push(k); } t[3 * i + j] = l; } });
    const x = new Float64Array(3 * ids.length); ids.forEach((k, i) => { for (let d = 0; d < 3; d++) x[3 * i + d] = X[3 * k + d]; });
    p.f0 = F[0]; const r = unfold(x, t); ids.forEach((k, i) => { U[2 * k] = r.U[2 * i]; U[2 * k + 1] = r.U[2 * i + 1]; });
    const q = [...r.s].map((v, i) => [v, r.area[i]]).sort((a, b) => a[0] - b[0]), tot = r.area.reduce((a, b) => a + b, 0); let c = 0; p.stretch = 0; for (const [v, a] of q) { c += a; p.stretch = v; if (c > tot * 0.95) break; } p.flips = r.flips;
    // obrys: hrany bez sousední plošky uvnitř dílu
    const next = new Map(); for (const f of F) for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, a = T[3 * f + i], b = T[3 * f + j], k = key(a, b); if (!wall.has(k) && E.get(k).length > 1) continue; const g = E.get(k).filter((h) => h !== f); next.set(cv[3 * f + i], { to: cv[3 * f + j], k, f, nb: m.S.has(k) && g.length ? info.id[g[0]] : mirror(a) && mirror(b) ? -2 : -1 }); }
    while (next.size) { const s0 = next.keys().next().value, L = []; let v = s0; while (next.has(v)) { const e = next.get(v); next.delete(v); L.push({ v, sv: src[v], ...e, p: ptOf(v) }); v = e.to; } p.loops.push(L); }
    const A2 = (L) => Math.abs(L.reduce((z, e, i) => { const w = L[(i + 1) % L.length].p; return z + e.p[0] * w[1] - e.p[1] * w[0]; }, 0)); p.loops.sort((a, b) => A2(b) - A2(a));
    p.cross = selfCross(p.loops[0].map((e) => e.p));
    for (const L of p.loops) for (const e of L) { const w = where.get(e.k); if (!w) continue; const [ch, i] = w, dir = src[e.v] === ch.v[i] ? 0 : 1; const sd = ch.side[dir] || (ch.side[dir] = { piece: p.id, pt: [], n: [], mid: [] }); const a = dir ? i + 1 : i, b = dir ? i : i + 1; sd.pt[a] = e.p; sd.pt[b] = ptOf(e.to); sd.n[a] = [0, 1, 2].map((d) => Nb[3 * e.v + d]); sd.n[b] = [0, 1, 2].map((d) => Nb[3 * e.to + d]); sd.mid[Math.min(a, b)] = [0, 1, 2].map((d) => (P[3 * T[3 * e.f] + d] + P[3 * T[3 * e.f + 1] + d] + P[3 * T[3 * e.f + 2] + d]) / 3); }
  }
  // značky, délky a úhly
  for (const c of chains) {
    if (c.mid) { const i = c.side[0] ? 0 : 1, q = c.side[i], fl = (x, d) => (d === o.sym.axis ? -x : x); if (q) c.side[1 - i] = { piece: q.piece, twin: true, pt: q.pt, n: q.n.map((x) => x.map(fl)), mid: q.mid.map((x) => x.map((y, d) => (d === o.sym.axis ? 2 * o.sym.at - y : y))) }; }
    const [a, b] = c.side; if (!a || !b) continue; c.ok = true; c.rise = P[3 * c.v[c.v.length - 1] + 1] - P[3 * c.v[0] + 1];
    const n = c.len < 0.66 * step ? 0 : Math.max(1, Math.round(c.len / step) - 1), cut = [0, ...Array.from({ length: n }, (_, i) => c.len * (i + 1) / (n + 1)), c.len];
    c.marks = cut; sides(c); { const q = places(c, step); if (q) { cut.splice(0, cut.length, 0, ...q, c.len); sides(c); } }
    const ang = c.v.map((v, i) => { const d = acos(a.n[i][0] * b.n[i][0] + a.n[i][1] * b.n[i][1] + a.n[i][2] * b.n[i][2]) * 180 / Math.PI, j = Math.min(i, a.mid.length - 1), q = a.mid[j], w = c.v[j]; return (b.n[i][0] * (q[0] - P[3 * w]) + b.n[i][1] * (q[1] - P[3 * w + 1]) + b.n[i][2] * (q[2] - P[3 * w + 2]) < 0 ? 1 : -1) * d; });
    c.seg = cut.slice(1).map((x1, i) => { const x0 = cut[i]; let w = 0, z = 0; for (let j = 1; j < c.A.length; j++) { const l = Math.min(x1, c.A[j]) - Math.max(x0, c.A[j - 1]); if (l > 0) { w += l; z += l * (ang[j] + ang[j - 1]) / 2; } } return { a: x0, b: x1, angle: w ? z / w : 0, diff: 0, rel: 0 }; });
    // úhel přímo u značek, průměr z blízkého okolí: podle něj se úkos mezi značkami plynule mění
    const R = Math.max(8, 0.35 * step); c.at = cut.map((x) => { let w = 0, z = 0; for (let j = 1; j < c.A.length; j++) { const l = Math.min(x + R, c.A[j]) - Math.max(x - R, c.A[j - 1]); if (l > 0) { w += l; z += l * (ang[j] + ang[j - 1]) / 2; } } return w ? z / w : 0; });
    for (let i = 0; i < c.at.length;) { let j = i, lo = c.at[i], hi = lo, s2 = lo; while (j + 1 < c.at.length) { const a = c.at[j + 1]; if (Math.max(hi, a) - Math.min(lo, a) > 12) break; hi = Math.max(hi, a); lo = Math.min(lo, a); s2 += a; j++; } for (let k = i; k <= j; k++) c.at[k] = s2 / (j - i + 1); i = j + 1; }
  }
  // drobné kolísání úhlu podél švu by jen mátlo: skoro stejné úseky dostanou společný průměr
  for (const c of chains) if (c.ok) for (let i = 0; i < c.seg.length;) { let j = i, lo = c.seg[i].angle, hi = lo; while (j + 1 < c.seg.length) { const a = c.seg[j + 1].angle; if (Math.max(hi, a) - Math.min(lo, a) > 14) break; hi = Math.max(hi, a); lo = Math.min(lo, a); j++; } const L = c.seg.slice(i, j + 1), m2 = L.reduce((s2, z) => s2 + z.angle * (z.b - z.a), 0) / L.reduce((s2, z) => s2 + z.b - z.a, 0); for (const z of L) z.angle = m2; i = j + 1; }
  // dva díly se můžou potkat na víc místech: pak se hrany rozliší písmenem
  const pair = new Map(); for (const c of chains) if (c.ok && !c.mid) { const k = [c.side[0].piece, c.side[1].piece].sort((x, y) => x - y).join(); (pair.get(k) || pair.set(k, []).get(k)).push(c); } for (const L of pair.values()) if (L.length > 1) L.forEach((c, i) => { c.letter = String.fromCharCode(97 + i % 26); });
  const res = { pieces: out, chains, where, cv, U, pid: info.id }; compare(res); return res;
}
