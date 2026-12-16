// Režim Roh: najde osu od základny ke špičce a povede po ní švy jako pruhy.
import { edgeMap, unkey, key, faceData, dist, cutByField, dijkstra, pathGraph, pathTo, addPath, boundaryLoops, keepFaces, relaxSeams, pieces, mergeTiny, cloneMesh, makeMesh, orient } from './mesh.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const at = (P, v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]];

// Uzavřené dno: souvislá rovná plocha kolem zadané plošky
function flatPatch(m, E, N, C, f0, deg, thick) {
  const c = Math.cos(deg * Math.PI / 180), n0 = [N[3 * f0], N[3 * f0 + 1], N[3 * f0 + 2]], s = new Set([f0]), q = [f0];
  while (q.length) { const f = q.pop(); for (let i = 0; i < 3; i++) for (const g of E.get(key(m.T[3 * f + i], m.T[3 * f + (i + 1) % 3]))) if (!s.has(g) && dot(n0, [N[3 * g], N[3 * g + 1], N[3 * g + 2]]) > c && Math.abs(n0[0] * (C[3 * g] - C[3 * f0]) + n0[1] * (C[3 * g + 1] - C[3 * f0 + 1]) + n0[2] * (C[3 * g + 2] - C[3 * f0 + 2])) < thick) { s.add(g); q.push(g); } }
  return s;
}

function solveHarmonic(m, E, one, zero) {
  const n = m.P.length / 3, P = m.P, h = new Float64Array(n), fix = new Uint8Array(n);
  for (const v of one) { h[v] = 1; fix[v] = 1; } for (const v of zero) { h[v] = 0; fix[v] = 1; }
  const ks = [...E.keys()], A = new Uint32Array(ks.length), B = new Uint32Array(ks.length), W = new Float64Array(ks.length), D = new Float64Array(n);
  ks.forEach((k, i) => {
    const [a, b] = unkey(k); let w = 0;
    for (const f of E.get(k)) {
      let c = -1; for (let j = 0; j < 3; j++) { const v = m.T[3 * f + j]; if (v !== a && v !== b) c = v; }
      const u = sub(at(P, a), at(P, c)), v = sub(at(P, b), at(P, c)), s = Math.hypot(...cross(u, v)); if (s > 0) w += dot(u, v) / s / 2;
    }
    w = Math.max(w, 0.02); A[i] = a; B[i] = b; W[i] = w; D[a] += w; D[b] += w;
  });
  const mul = (x, y) => { for (let i = 0; i < n; i++) y[i] = D[i] * x[i]; for (let i = 0; i < W.length; i++) { y[A[i]] -= W[i] * x[B[i]]; y[B[i]] -= W[i] * x[A[i]]; } for (let i = 0; i < n; i++) if (fix[i]) y[i] = 0; };
  for (let i = 0; i < n; i++) if (!fix[i]) h[i] = 0.5;
  const r = new Float64Array(n), z = new Float64Array(n), p = new Float64Array(n), q = new Float64Array(n);
  mul(h, q); for (let i = 0; i < n; i++) r[i] = fix[i] ? 0 : -q[i];
  let rz = 0; for (let i = 0; i < n; i++) { z[i] = D[i] ? r[i] / D[i] : 0; p[i] = z[i]; rz += r[i] * z[i]; }
  const stop = rz * 1e-14;
  for (let it = 0; it < 3000 && rz > stop; it++) {
    mul(p, q); let pq = 0; for (let i = 0; i < n; i++) pq += p[i] * q[i]; if (!(pq > 0)) break;
    const al = rz / pq; let nz = 0;
    for (let i = 0; i < n; i++) { h[i] += al * p[i]; r[i] -= al * q[i]; z[i] = D[i] ? r[i] / D[i] : 0; nz += r[i] * z[i]; }
    const be = nz / rz; rz = nz; for (let i = 0; i < n; i++) p[i] = z[i] + be * p[i];
  }
  return h;
}

// Připraví osu. base/tip: vrchol nebo null (najde se samo).
export function hornAxis(mesh, { base = null, tip = null } = {}) {
  let m = cloneMesh(mesh); m.S.clear();
  let note = '';
  const bp = base === null ? null : at(m.P, base), tp = tip === null ? null : at(m.P, tip);
  const nearest = (p, list) => { let b = -1, d = Infinity; for (const v of list) { const e = Math.hypot(...sub(at(m.P, v), p)); if (e < d) { d = e; b = v; } } return [b, d]; };
  const { lo, hi } = m.P.reduce((o, x, i) => { const d = i % 3; o.lo[d] = Math.min(o.lo[d], x); o.hi[d] = Math.max(o.hi[d], x); return o; }, { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] });
  const diag = Math.hypot(...sub(hi, lo));
  let loops = boundaryLoops(m).filter((l) => l.len > diag * 0.08), loop = null;
  if (loops.length) {
    loop = loops[0];
    if (bp) { const L = loops.map((l) => nearest(bp, l.v)[1]), i = L.indexOf(Math.min(...L)); if (L[i] < diag * 0.12) loop = loops[i]; else loop = null; }
  }
  if (!loop) { // uzavřený roh: dno vynecháme
    const E = edgeMap(m), { N, A, C } = faceData(m); let best = null;
    if (bp) { let d = Infinity, f0 = 0; for (let f = 0; f < A.length; f++) { const e = Math.hypot(C[3 * f] - bp[0], C[3 * f + 1] - bp[1], C[3 * f + 2] - bp[2]); if (e < d) { d = e; f0 = f; } } best = flatPatch(m, E, N, C, f0, 28, diag * 0.04); }
    else {
      const seen = new Uint8Array(A.length); let ba = 0;
      for (let f = 0; f < A.length; f++) if (!seen[f]) { const s = flatPatch(m, E, N, C, f, 14, diag * 0.008); let a = 0; for (const g of s) { a += A[g]; if (N[3 * g] * N[3 * f] + N[3 * g + 1] * N[3 * f + 1] + N[3 * g + 2] * N[3 * f + 2] > 0.995) seen[g] = 1; } if (a > ba) { ba = a; best = s; } }
    }
    const tot = A.reduce((s, x) => s + x, 0); let cut = 0; for (const f of best) cut += A[f];
    // kulatý tvar bez dna (koule, vejce, dýně): pruhy povedou od pólu k pólu
    const rim = bp ? null : boundaryLoops(keepFaces(m, (f) => !best.has(f)))[0];
    if (!bp && (cut < tot * 0.035 || !rim || 4 * Math.PI * cut / rim.len ** 2 < 0.5)) return poles(m, diag, tp);
    if (cut > tot * 0.45) throw new Error('Základnu se nepodařilo najít. Vyber nástroj Základna a klikni na spodek rohu.');
    m = keepFaces(m, (f) => !best.has(f)); loop = boundaryLoops(m)[0]; note = 'Rovné dno jsem vynechal, u rohu zůstává otevřené.';
    if (!loop) throw new Error('Základnu se nepodařilo najít. Vyber nástroj Základna a klikni na spodek rohu.');
  }
  return trace(m, loop.v, tp, note, false);
}

function poles(m, diag, tp) {
  const nb = pathGraph(m), n = m.P.length / 3, far = (v) => { const { D } = dijkstra(nb, [v]); let b = v; for (let i = 0; i < n; i++) if (D[i] < Infinity && D[i] > D[b]) b = i; return [b, D[b], D]; };
  let top = 0, bot = 0; for (let v = 0; v < n; v++) { if (m.P[3 * v + 1] > m.P[3 * top + 1]) top = v; if (m.P[3 * v + 1] < m.P[3 * bot + 1]) bot = v; }
  const up = dijkstra(nb, [bot]).D[top], a = far(bot)[0], [b, long] = far(a);
  if (long > up * 1.12 && !tp) { bot = a; top = b; } // protáhlý tvar: po jeho délce
  const ax = trace(m, [bot], tp || at(m.P, top), '', true); ax.round = true; return ax;
}

function trace(m, start, tp, note, round) {
  const nearest = (p) => { let b = -1, d = Infinity; for (let v = 0; v < m.P.length / 3; v++) { const e = Math.hypot(...sub(at(m.P, v), p)); if (e < d) { d = e; b = v; } } return b; };
  const loop = { v: start, len: start.slice(1).reduce((s, v, i) => s + dist(m.P, start[i], v), 0) };
  const nb = pathGraph(m), geo = dijkstra(nb, loop.v).D;
  let t = -1;
  if (tp) t = nearest(tp); else { let b = -1; for (let v = 0; v < geo.length; v++) if (geo[v] < Infinity && geo[v] > b) { b = geo[v]; t = v; } }
  const len = geo[t];
  if (!(len > loop.len * 0.12)) throw new Error('Tvar je na režim Roh moc plochý. Nakresli spoje ručně.');
  const tipD = dijkstra(nb, [t]).D, zero = [], one = [];
  for (let v = 0; v < geo.length; v++) if (tipD[v] <= len * 0.03 || v === t) one.push(v);
  for (const v of loop.v) zero.push(v);
  if (round) for (let v = 0; v < geo.length; v++) if (geo[v] <= len * 0.03 && geo[v] > 0) zero.push(v);
  const E = edgeMap(m), h = solveHarmonic(m, E, one, zero);
  // řezy kolem osy s rovnoměrným rozestupem
  const R = 48, bins = Array.from({ length: R }, () => []);
  for (let v = 0; v < geo.length; v++) if (geo[v] < Infinity) bins[Math.min(R - 1, Math.floor(geo[v] / len * R))].push(h[v]);
  const lev = []; for (let i = 0; i < R; i++) { const b = bins[i].sort((x, y) => x - y); if (!b.length) continue; const q = b[b.length >> 1]; if (q > 0.0005 && q < 0.9995 && (!lev.length || q > lev[lev.length - 1] + 1e-5)) lev.push(q); }
  const ring = (c) => { const s = [0, 0, 0]; let w = 0; for (let f = 0; f < m.T.length / 3; f++) { const pt = []; for (let i = 0; i < 3; i++) { const a = m.T[3 * f + i], b = m.T[3 * f + (i + 1) % 3]; if ((h[a] - c) * (h[b] - c) < 0) { const u = (c - h[a]) / (h[b] - h[a]); pt.push([0, 1, 2].map((d) => m.P[3 * a + d] + u * (m.P[3 * b + d] - m.P[3 * a + d]))); } } if (pt.length === 2) { const l = Math.hypot(...sub(pt[0], pt[1])); w += l; for (let d = 0; d < 3; d++) s[d] += l * (pt[0][d] + pt[1][d]) / 2; } } return { c: s.map((x) => x / (w || 1)), w }; };
  const rings = lev.map(ring);
  const s0 = [0, 0, 0]; let w0 = 0; for (let i = 1; i < loop.v.length; i++) { const a = at(m.P, loop.v[i - 1]), b = at(m.P, loop.v[i]), l = Math.hypot(...sub(a, b)); w0 += l; for (let d = 0; d < 3; d++) s0[d] += l * (a[d] + b[d]) / 2; }
  let C = [round ? at(m.P, start[0]) : s0.map((x) => x / w0), ...rings.map((r) => r.c), at(m.P, t)], H = [0, ...lev, 1];
  for (let k = 0; k < 3; k++) C = C.map((c, i) => (i && i < C.length - 1 ? c.map((x, d) => 0.5 * x + 0.25 * (C[i - 1][d] + C[i + 1][d])) : c));
  const Tn = C.map((_, i) => unit(sub(C[Math.min(i + 1, C.length - 1)], C[Math.max(i - 1, 0)])));
  const pick = Math.abs(Tn[0][1]) < 0.8 ? [0, 1, 0] : [0, 0, 1];
  const Nn = [unit(sub(pick, Tn[0].map((x) => x * dot(pick, Tn[0]))))];
  for (let i = 1; i < C.length; i++) { const n = Nn[i - 1]; Nn.push(unit(sub(n, Tn[i].map((x) => x * dot(n, Tn[i]))))); }
  const Bn = Tn.map((x, i) => cross(x, Nn[i]));
  const S = [0]; for (let i = 1; i < C.length; i++) S.push(S[i - 1] + Math.hypot(...sub(C[i], C[i - 1])));
  return { m, h: Array.from(h), tip: t, C, H, N: Nn, B: Bn, len: S[S.length - 1], S, note, base: loop.v[0], round };
}

export const frameAt = (ax, h) => {
  const { H } = ax; let i = 0, j = H.length - 1; h = Math.max(0, Math.min(1, h));
  while (j - i > 1) { const k = (i + j) >> 1; if (H[k] <= h) i = k; else j = k; }
  const t = (h - H[i]) / (H[j] - H[i] || 1), mix = (A) => A[i].map((x, d) => x + t * (A[j][d] - x));
  return { c: mix(ax.C), n: mix(ax.N), b: mix(ax.B), s: ax.S[i] + t * (ax.S[j] - ax.S[i]) };
};

export function hornStrips(ax, { strips = 4, turn = 0, cross: nc = 0, caps = false }, project) {
  let m = cloneMesh(ax.m); const h = ax.h.slice();
  const angle = () => { const a = new Float64Array(m.P.length / 3); for (let v = 0; v < a.length; v++) { const f = frameAt(ax, h[v]), d = sub(at(m.P, v), f.c); a[v] = Math.atan2(dot(d, f.b), dot(d, f.n)); } return a; };
  for (let k = 0; k < strips; k++) {
    const p = turn * Math.PI / 180 + 2 * Math.PI * k / strips, a = angle(), F = a.map((x) => Math.sin(x - p)), G = a.map((x) => Math.cos(x - p)), T = m.T;
    m = cutByField(m, F, { mark: false, mask: (f) => G[T[3 * f]] > 0.25 && G[T[3 * f + 1]] > 0.25 && G[T[3 * f + 2]] > 0.25, attrs: [h] });
    // šev = jedna souvislá cesta od okraje ke špičce; po vyříznuté čáře jde skoro zadarmo
    const nb = pathGraph(m).map((L, v) => L.map(([u, w]) => [u, m.line.has(key(u, v)) ? w * 0.02 : w]));
    const b = angle(), rim = ax.round ? [ax.base] : boundaryLoops(m).flatMap((l) => l.v).filter((v) => h[v] < 1e-9), off = (v) => 1 - Math.cos(b[v] - p);
    const start = rim.reduce((x, v) => (off(v) < off(x) ? v : x), rim[0]), r = dijkstra(nb, [start], { to: new Set([ax.tip]) });
    if (r.end >= 0) addPath(m, pathTo(r.prev, r.end));
  }
  for (let k = 1; k <= nc; k++) {
    const s = ax.len * k / (nc + 1) * (nc === 1 ? 1.05 : 1); let i = 0; while (ax.S[i + 1] < s) i++;
    const c = ax.H[i] + (s - ax.S[i]) / (ax.S[i + 1] - ax.S[i]) * (ax.H[i + 1] - ax.H[i]);
    m = cutByField(m, h.map((x) => x - c), { attrs: [h] });
  }
  if (caps && ax.round) for (const s of [ax.len * 0.06, ax.len * 0.94]) { // kolečka na pólech
    let i = 0; while (ax.S[i + 1] < s) i++; const c = ax.H[i] + (s - ax.S[i]) / (ax.S[i + 1] - ax.S[i]) * (ax.H[i + 1] - ax.H[i]);
    m = cutByField(m, h.map((x) => x - c), { attrs: [h] }); const low = s < ax.len / 2;
    for (const k of [...m.S]) if (!m.line.has(k)) { const [a, b] = unkey(k), x = (h[a] + h[b]) / 2; if (low ? x < c : x > c) m.S.delete(k); }
  }
  m = { P: m.P, T: m.T, S: m.S, H: m.H, sel: m.sel };
  mergeTiny(m, 0.004);
  for (const k of pieces(m).dangling) m.S.delete(k);
  relaxSeams(m, 6, project);
  return m;
}

// Kostra rohu nebo koule: pravidelná síť prstenců kolem osy, švy vedou po sloupcích.
export function hornCage(ax, { strips = 4, turn = 0, cross: nc = 0, caps = false, rings = 14, per = 0 } = {}) {
  const { m, h } = ax, around = strips * (per || Math.max(1, Math.round(12 / strips))), step = around / strips, L = ax.len;
  const hAt = (s) => { let i = 0; while (i < ax.S.length - 2 && ax.S[i + 1] < s) i++; return ax.H[i] + (s - ax.S[i]) / (ax.S[i + 1] - ax.S[i] || 1) * (ax.H[i + 1] - ax.H[i]); };
  // úrovně: rovnoměrně, místa řezů a koleček se trefí přesně
  const need = []; for (let k = 1; k <= nc; k++) need.push(L * k / (nc + 1) * (nc === 1 ? 1.05 : 1)); const cap = ax.round && caps ? [L * 0.06, L * 0.94] : []; need.push(...cap);
  const lev = []; for (let i = ax.round ? 1 : 0; i < rings; i++) lev.push(L * i / rings); if (!ax.round) lev[0] = 0;
  for (const s of need) { let b = 0; for (let i = 0; i < lev.length; i++) if (Math.abs(lev[i] - s) < Math.abs(lev[b] - s)) b = i; if (Math.abs(lev[b] - s) < L / rings * 0.75 && b) lev[b] = s; else lev.push(s); } lev.sort((a, b) => a - b);
  const loop = ax.round ? [] : boundaryLoops(m).filter((l) => h[l.v[0]] < 1e-9)[0].v;
  const P = [], ringIdx = [], ang = (p, f) => { const d = sub(p, f.c); return Math.atan2(dot(d, f.b), dot(d, f.n)); };
  for (const s of lev) {
    const c = hAt(s), f = frameAt(ax, c), seg = [];
    if (s === 0) for (let i = 1; i < loop.length; i++) seg.push([at(m.P, loop[i - 1]), at(m.P, loop[i])]);
    else for (let t = 0; t < m.T.length / 3; t++) { const q = []; for (let i = 0; i < 3; i++) { const a = m.T[3 * t + i], b = m.T[3 * t + (i + 1) % 3]; if ((h[a] - c) * (h[b] - c) < 0) { const u = (c - h[a]) / (h[b] - h[a]); q.push([0, 1, 2].map((d) => m.P[3 * a + d] + u * (m.P[3 * b + d] - m.P[3 * a + d]))); } } if (q.length === 2) seg.push(q); }
    const A = seg.map(([a, b]) => [ang(a, f), ang(b, f)]), row = [];
    for (let j = 0; j < around; j++) {
      const p = turn * Math.PI / 180 + 2 * Math.PI * j / around; let best = null, br = -1, near = null, nd = 9;
      seg.forEach(([a, b], i) => { const x = Math.atan2(Math.sin(A[i][0] - p), Math.cos(A[i][0] - p)), y = Math.atan2(Math.sin(A[i][1] - p), Math.cos(A[i][1] - p)); if (Math.abs(x) < nd) { nd = Math.abs(x); near = a; } if (x * y <= 0 && Math.abs(x - y) < Math.PI) { const u = x === y ? 0 : x / (x - y), q = a.map((v, d) => v + u * (b[d] - v)), r = Math.hypot(...sub(q, f.c)); if (r > br) { br = r; best = q; } } });
      row.push(P.length / 3); P.push(...(best || near));
    }
    ringIdx.push(row);
  }
  const tip = P.length / 3; P.push(...at(m.P, ax.tip)); let bot = -1; if (ax.round) { bot = P.length / 3; P.push(...at(m.P, ax.base)); }
  const T = [], S = [], N = ringIdx.length, D = (a, b) => Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]);
  for (let i = 0; i + 1 < N; i++) for (let j = 0; j < around; j++) { const a = ringIdx[i][j], b = ringIdx[i][(j + 1) % around], c = ringIdx[i + 1][j], d = ringIdx[i + 1][(j + 1) % around]; if (D(a, d) < D(b, c)) T.push(a, b, d, a, d, c); else T.push(a, b, c, b, d, c); }
  for (let j = 0; j < around; j++) { T.push(ringIdx[N - 1][j], ringIdx[N - 1][(j + 1) % around], tip); if (bot >= 0) T.push(bot, ringIdx[0][(j + 1) % around], ringIdx[0][j]); }
  const lo = cap.length ? lev.indexOf(cap[0]) : -1, hi = cap.length ? lev.indexOf(cap[1]) : N; const ring = (i) => { for (let j = 0; j < around; j++) S.push(key(ringIdx[i][j], ringIdx[i][(j + 1) % around])); };
  for (let j = 0; j < around; j += step) { for (let i = Math.max(0, lo); i + 1 < N && i < hi; i++) S.push(key(ringIdx[i][j], ringIdx[i + 1][j])); if (hi >= N) S.push(key(ringIdx[N - 1][j], tip)); if (bot >= 0 && lo < 0) S.push(key(ringIdx[0][j], bot)); }
  for (const s of need) ring(lev.indexOf(s)); const r = orient(makeMesh(P, T)); for (const k of S) r.S.add(k); return r;
}
