// Přehled skládání: díly obou půlek rozložené tak, jak leží na masce, a šipky mezi hranami, které se lepí k sobě.
import { line, circle, text } from './pattern.js';

const GAP = 7;
const box = (P) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of P) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } return b; };
const near = (P, Q, r) => { const a = box(P), b = box(Q); if (a[0] > b[2] + r || b[0] > a[2] + r || a[1] > b[3] + r || b[1] > a[3] + r) return null; // jak hluboko se dva obrysy přiblížily víc než o r; vrací směr, kterým má jít první
  let best = null; const inside = (p, A) => { let c = false; for (let i = 0, j = A.length - 1; i < A.length; j = i++) if ((A[i][1] > p[1]) !== (A[j][1] > p[1]) && p[0] < (A[j][0] - A[i][0]) * (p[1] - A[i][1]) / (A[j][1] - A[i][1]) + A[i][0]) c = !c; return c; };
  const go = (A, B, s) => { for (const p of A) { if (p[0] < (s > 0 ? b : a)[0] - r || p[0] > (s > 0 ? b : a)[2] + r || p[1] < (s > 0 ? b : a)[1] - r || p[1] > (s > 0 ? b : a)[3] + r) continue; let d = Infinity, q = null; for (let i = 0; i < B.length; i++) { const a = B[i], b = B[(i + 1) % B.length], ux = b[0] - a[0], uy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ux + (p[1] - a[1]) * uy) / (ux * ux + uy * uy || 1))), x = a[0] + t * ux, y = a[1] + t * uy, e = Math.hypot(x - p[0], y - p[1]); if (e < d) { d = e; q = [x, y]; } } const ins = inside(p, B), depth = ins ? r + d : r - d; if (depth > 0 && (!best || depth > best.depth)) { const l = d || 1, k = (ins ? 1 : -1) * s / l; best = { depth, x: (q[0] - p[0]) * k, y: (q[1] - p[1]) * k }; } } };
  go(P, Q, 1); go(Q, P, -1); return best;
};
const thin = (P, n = 42) => (P.length <= n ? P : Array.from({ length: n }, (_, i) => P[Math.floor(i * P.length / n)]));

// Model z více kusů: hlavní kus rozložený, menší kusy v řadách pod ním
export function assembly(res, m, o) {
  const P = [...new Set(res.pieces.filter((p) => p.loops.length).map((p) => o.part?.(p.id) ?? 0))].sort((a, b) => a - b), A = { out: [], arr: [], tags: [] }; let y = 0;
  for (const k of P) { const q = one(res, m, { ...o, row: k !== P[0] || !o.sym, in: (i) => (o.part?.(i) ?? 0) === k }); if (!q.out.length) continue; let lo = Infinity, hi = -Infinity; for (const p of q.out) for (const c of p.d) if (c.length > 1) { lo = Math.min(lo, c[2]); hi = Math.max(hi, c[2]); } const d = k === P[0] ? 0 : y - lo, mv = (c) => (c.length > 1 ? [c[0], c[1], c[2] + d] : c); for (const p of q.out) A.out.push({ ...p, d: p.d.map(mv) }); for (const a of q.arr) A.arr.push(a.map(([u, v]) => [u, v + d])); for (const t of q.tags) A.tags.push({ ...t, y: t.y + d }); y = hi + d + 14; }
  return A;
}
// Díly jednoho kusu v mm ve skutečné velikosti, osa y dolů
function one(res, m, o) {
  const s = o.scale, ok = res.pieces.filter((p) => p.loops.length && o.in(p.id) && ((o.sym && !o.row) || !o.only || o.only(p.id))), { P, T } = m, ax = o.sym ? o.sym.axis : 0, dz = ax === 0 ? 2 : 0, at = o.sym ? o.sym.at : 0, sg = ax === 0 ? 1 : -1; let z0 = Infinity; for (let v = 0; v < P.length; v += 3) z0 = Math.min(z0, sg * P[v + dz]);
  const K = new Map(); for (const p of ok) K.set(p.id, { p, n: 0, u: 0, v: 0, x: 0, y: 0, A: 0, B: 0, L: [] });
  const id = new Map(); for (let c = 0; c < T.length; c++) if (!id.has(res.cv[c])) id.set(res.cv[c], [T[c], res.pid[(c / 3) | 0]]);
  for (const [k, [v, pid]] of id) { const g = K.get(pid); if (!g) continue; const x = (P[3 * v + ax] - at) * s, z = (sg * P[3 * v + dz] - z0) * s + 30, u = Math.atan2(x, z) * 105, y = P[3 * v + 1] * s; g.L.push([res.U[2 * k], res.U[2 * k + 1], u, y]); g.n++; g.x += res.U[2 * k]; g.y += res.U[2 * k + 1]; g.u += u; g.v += y; }
  const G = []; let mv = 0; for (const g of K.values()) { for (const q of 'xyuv') g[q] /= g.n; for (const [x, y, u, v] of g.L) { g.A += (x - g.x) * (u - g.u) + (y - g.y) * (v - g.v); g.B += (x - g.x) * (v - g.v) - (y - g.y) * (u - g.u); } g.a = Math.atan2(g.B, g.A); mv += g.v / K.size; G.push(g); }
  const place = (g, q) => { const c = Math.cos(g.a), z = Math.sin(g.a), x = q[0] - g.x, y = q[1] - g.y; return [c * x - z * y + g.cx, -(z * x + c * y) + g.cy]; };
  const half = o.sym && !o.row; if (half) for (const g of G) { g.cx = g.u * 1.3 + GAP; g.cy = -(g.v - mv) * 1.3; }
  else { let x = o.sym ? GAP : 0; G.sort((a, b) => o.rank(a.p.id) - o.rank(b.p.id)); for (const g of G) { let L = null; for (let i = 0; i < 36; i++) { g.a = i * Math.PI / 36; g.cx = g.cy = 0; const Q = g.p.loops[0].map((e) => place(g, e.p)), X = Q.map((q) => q[0]), w = Math.max(...X) - Math.min(...X); if (!L || w < L.w) L = { w, a: g.a, x: Math.min(...X) }; } g.a = L.a; g.cx = x - L.x; g.cy = 0; x += L.w + GAP * 1.6; } }
  for (const g of G) g.O = thin(g.p.loops[0].map((e) => place(g, e.p)));
  if (half) for (let it = 0; it < 260; it++) { // rozestrčit, aby se nic nepřekrývalo
    let w = 0; const mv2 = (g, x, y) => { g.cx += x; g.cy += y; for (const q of g.O) { q[0] += x; q[1] += y; } };
    for (let i = 0; i < G.length; i++) { const a = G[i], lo = Math.min(...a.O.map((q) => q[0])); if (lo < GAP) { mv2(a, GAP - lo, 0); w = 1; } for (let j = i + 1; j < G.length; j++) { const b = G[j]; if (Math.hypot(a.cx - b.cx, a.cy - b.cy) > 400) continue; const h = near(a.O, b.O, GAP); if (!h) continue; w = 1; const f = Math.min(6, h.depth) * 0.55; let dx = a.cx - b.cx, dy = a.cy - b.cy; const l = Math.hypot(dx, dy) || 1, t = Math.hypot(h.x, h.y) || 1; dx = 0.5 * dx / l + 0.5 * h.x / t; dy = 0.5 * dy / l + 0.5 * h.y / t; mv2(a, dx * f, dy * f); mv2(b, -dx * f, -dy * f); } } if (!w) break;
  }
  const out = [], poly = (g, k) => g.p.loops.flatMap((L) => L.map((e, i) => { const q = place(g, e.p); return [i ? 'L' : 'M', k * q[0], q[1]]; }).concat([['Z']]));
  if (o.sym) for (const g of G) out.push({ d: poly(g, -1), f: '#e3e6ea', s: '#9aa3ae', w: 0.4, o: 'rez', fixed: true }); for (const g of G) out.push({ d: poly(g, 1), f: '#fff', s: '#111', w: 0.6, o: 'rez', fixed: true });
  // šipky: jedna na dvojici dílů, u nejdelší společné hrany
  const by = new Map(), gs = new Map(G.map((g) => [g.p.id, g])), mid = (g, sd) => { const i = sd.pt.length >> 1; return place(g, sd.pt[i]); }, arr = [];
  if (half) { for (const c of res.chains) if (c.ok) { const [a, b] = c.side, k = c.mid ? 'm' + a.piece : [a.piece, b.piece].sort((x, y) => x - y).join(); if (!gs.has(a.piece) || (!c.mid && (a.piece === b.piece || !gs.has(b.piece)))) continue; if (!by.has(k) || by.get(k).len < c.len) by.set(k, c); }
    for (const c of by.values()) { if (c.len < 14) continue; const [a, b] = c.side; if (c.mid) { const q = mid(gs.get(a.piece), a); arr.push([[-q[0], q[1]], q]); } else { const p = mid(gs.get(a.piece), a), q = mid(gs.get(b.piece), b); arr.push([p, q]); arr.push([[-p[0], p[1]], [-q[0], q[1]]]); } } }
  return { out, arr, tags: G.map((g) => { let b = null; const Q = g.p.loops[0].map((e) => place(g, e.p)), X = Q.map((q) => q[0]), Y = Q.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); const dist = (x, y) => { let d = Infinity, c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const a = Q[j], e = Q[i]; if ((a[1] > y) !== (e[1] > y) && x < (e[0] - a[0]) * (y - a[1]) / (e[1] - a[1]) + a[0]) c = !c; const ux = e[0] - a[0], uy = e[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1))); d = Math.min(d, Math.hypot(a[0] + t * ux - x, a[1] + t * uy - y)); } return c ? d : -1; }; for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) { const x = x0 + (x1 - x0) * i / 16, y = y0 + (y1 - y0) * j / 16, d = dist(x, y), q = Math.min(d, 26) - 0.03 * Math.hypot(x - (x0 + x1) / 2, y - (y0 + y1) / 2); if (!b || q > b.q) b = { x, y, d, q }; } return { x: b.x, y: b.y, r: b.d, t: o.name(g.p.id), c: o.sym ? 1 : o.count?.(g.p.id) || 1 }; }) };
}

// Zmenší přehled do rámečku na stránce
export function assemblyPrims(A, x, y, w, h) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of A.out) for (const q of p.d) if (q.length > 1) { a = Math.min(a, q[1]); c = Math.max(c, q[1]); b = Math.min(b, q[2]); d = Math.max(d, q[2]); }
  const k = Math.min(w / (c - a), h / (d - b), 1), X = (v) => x + (w - (c - a) * k) / 2 + (v - a) * k, Y = (v) => y + (v - b) * k, out = A.out.map((p) => ({ ...p, w: p.w * 0.55, d: p.d.map((q) => (q.length > 1 ? [q[0], X(q[1]), Y(q[2])] : q)) }));
  const head = (p, u, z) => line([p, [p[0] - u[0] * z - u[1] * z * 0.5, p[1] - u[1] * z + u[0] * z * 0.5], [p[0] - u[0] * z + u[1] * z * 0.5, p[1] - u[1] * z - u[0] * z * 0.5]], null, 0, { close: true, f: '#1d6fd1', o: 'popisky' });
  for (const [p0, q0] of A.arr) { const p = [X(p0[0]), Y(p0[1])], q = [X(q0[0]), Y(q0[1])], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1.2) continue; const u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], z = Math.min(1.5, l * 0.38); if (l < 16) { out.push(line([[p[0] + u[0] * z * 0.8, p[1] + u[1] * z * 0.8], [q[0] - u[0] * z * 0.8, q[1] - u[1] * z * 0.8]], '#1d6fd1', 0.35, { o: 'popisky' }), head(q, u, z), head(p, [-u[0], -u[1]], z)); } else { const n = [-u[1] * l * 0.14, u[0] * l * 0.14], c1 = [p[0] + u[0] * l * 0.25 + n[0], p[1] + u[1] * l * 0.25 + n[1]], c2 = [q[0] - u[0] * l * 0.25 + n[0], q[1] - u[1] * l * 0.25 + n[1]], un = (f, t) => { const e = Math.hypot(t[0] - f[0], t[1] - f[1]) || 1; return [(t[0] - f[0]) / e, (t[1] - f[1]) / e]; }; out.push({ d: [['M', ...p], ['C', ...c1, ...c2, ...q]], s: '#1d6fd1', w: 0.3, dash: [1.4, 1], o: 'popisky' }, head(q, un(c2, q), 1.5), head(p, un(c1, p), 1.5)); } }
  for (const t of A.tags) { const r = Math.max(1.5, Math.min(3.4, t.r * k * 0.75)); out.push(circle(X(t.x), Y(t.y), r, { f: '#111' }), text(t.t, X(t.x), Y(t.y), r * (t.t.length > 2 ? 0.92 : 1.1), { f: '#fff' })); if (t.c > 1) out.push(text(t.c + '×', X(t.x), Y(t.y) + r + 2.6, 3.4)); }
  return { out, h: (d - b) * k };
}
