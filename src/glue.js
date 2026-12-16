// Zkušební slepení: z plochých dílů spočítá, jaký tvar pěna po slepení opravdu zaujme.
// Pěna je pružná deska dané tloušťky: délky bere z plochých dílů, uvnitř dílu chce být rovná (každý ohyb stojí sílu úměrnou třetí mocnině tloušťky)
// a ve spoji chce úhel, který dají řezy. Hledá se klidový stav. Model slouží jen jako začátek, k jeho tvaru výpočet nic netáhne.
import { edgeMap, unkey } from './mesh.js';

// Soustava s řídkou symetrickou maticí: přečíslování do úzkého pásu a rozklad, který se pak používá pořád dokola
function factor(n, rows) {
  const deg = rows.map((r) => r.size), seen = new Uint8Array(n), ord = []; for (const s of [...rows.keys()].sort((a, b) => deg[a] - deg[b])) { if (seen[s]) continue; let root = s; for (let k = 0; k < 2; k++) { const vis = new Set([root]), q = [root]; for (let i = 0; i < q.length; i++) for (const u of rows[q[i]].keys()) if (!vis.has(u)) { vis.add(u); q.push(u); } root = q[q.length - 1]; } seen[root] = 1; const b0 = ord.length; ord.push(root); for (let i = b0; i < ord.length; i++) for (const u of [...rows[ord[i]].keys()].filter((x) => !seen[x]).sort((a, b) => deg[a] - deg[b])) { seen[u] = 1; ord.push(u); } }
  ord.reverse(); const pos = new Int32Array(n); ord.forEach((v, i) => { pos[v] = i; }); const lo = new Int32Array(n), at = new Int32Array(n + 1); for (let i = 0; i < n; i++) { let m = i; for (const u of rows[ord[i]].keys()) m = Math.min(m, pos[u]); lo[i] = m; at[i + 1] = at[i] + i - m + 1; }
  const L = new Float64Array(at[n]); for (let i = 0; i < n; i++) for (const [u, w] of rows[ord[i]]) if (pos[u] <= i) L[at[i] + pos[u] - lo[i]] = w;
  for (let i = 0; i < n; i++) { const a = at[i] - lo[i]; for (let j = lo[i]; j <= i; j++) { const b = at[j] - lo[j]; let s = L[a + j]; for (let k = Math.max(lo[i], lo[j]); k < j; k++) s -= L[a + k] * L[b + k]; L[a + j] = j < i ? s / L[b + j] : Math.sqrt(Math.max(s, 1e-12)); } }
  const y = new Float64Array(n); return (B, X, d) => { for (let i = 0; i < n; i++) { const a = at[i] - lo[i]; let s = B[3 * ord[i] + d]; for (let k = lo[i]; k < i; k++) s -= L[a + k] * y[k]; y[i] = s / L[a + i]; } for (let i = n - 1; i >= 0; i--) { const a = at[i] - lo[i], v = (y[i] /= L[a + i]); for (let k = lo[i]; k < i; k++) y[k] -= L[a + k] * v; } for (let i = 0; i < n; i++) X[3 * ord[i] + d] = y[i]; };
}

// m: jemná síť v mm, res: výsledek layFlat nad ní, joint(c, i, t) → úhel spoje ve stupních v úseku i, t 0 až 1 místo v něm, sym: souměrnost (at v mm), foam: tloušťka v mm
export function glue(m, res, joint, { sym = null, steps = 260, foam = 5, strap = false } = {}) {
  const { T } = m, n = m.P.length / 3, P0 = m.P, P = Float64Array.from(P0), E = edgeMap(m), { U, cv, pid, where } = res, bad = new Set(res.pieces.filter((p) => p.problem || p.cross).map((p) => p.id)), corner = (f, v) => { for (let j = 0; j < 3; j++) if (T[3 * f + j] === v) return cv[3 * f + j]; }, opp = (f, a, b) => { for (let j = 0; j < 3; j++) { const v = T[3 * f + j]; if (v !== a && v !== b) return v; } };
  const len3 = (a, b) => Math.hypot(P0[3 * a] - P0[3 * b], P0[3 * a + 1] - P0[3 * b + 1], P0[3 * a + 2] - P0[3 * b + 2]), rest = (f, a, b) => { if (bad.has(pid[f])) return len3(a, b); const x = corner(f, a), y = corner(f, b); return Math.hypot(U[2 * x] - U[2 * y], U[2 * x + 1] - U[2 * y + 1]); };
  const area = new Float64Array(T.length / 3), side = new Float64Array(T.length); for (let f = 0; f < area.length; f++) { const [a, b, c] = [T[3 * f], T[3 * f + 1], T[3 * f + 2]], x = side[3 * f] = rest(f, a, b), y = side[3 * f + 1] = rest(f, b, c), z = side[3 * f + 2] = rest(f, c, a), s = (x + y + z) / 2; area[f] = Math.max(0.02 * x * y, Math.sqrt(Math.max(0, s * (s - x) * (s - y) * (s - z)))); }
  const cot = (f, v, u, w) => { const a = rest(f, v, u), b = rest(f, v, w), c = rest(f, u, w); return (a * a + b * b - c * c) / (4 * area[f]); };
  // tah: pružiny po stranách trojúhelníků; ohyb: hrana se dvěma ploškami
  const Sp = []; for (let i = 0; i < T.length; i++) { const f = (i / 3) | 0, a = T[i], b = T[i % 3 === 2 ? i - 2 : i + 1], l = side[i] || 1e-3; Sp.push([a, b, l, Math.min(40, area[f] / (l * l))]); } const D = foam * foam / (12 * (1 - 0.09)), H = [];
  for (const [k, L] of E) {
    const [a, b] = unkey(k), w0 = where.get(k), w = w0?.[0].ok ? w0 : null, e = rest(L[0], a, b) || 1; let th = 0; if (w) { const [ch, i] = w, x = (ch.A[i] + ch.A[i + 1]) / 2; let s = 0; while (s < ch.seg.length - 1 && ch.seg[s].b < x) s++; const z = ch.seg[s]; th = joint(ch, s, (x - z.a) / (z.b - z.a || 1)) * Math.PI / 180; }
    const half = L.length === 1 && w && sym; if (L.length !== 2 && !half) continue; const c = opp(L[0], a, b), c1 = cot(L[0], a, b, c), c2 = cot(L[0], b, a, c); let V, A; if (half) { V = [[a, c2], [b, c1], [c, -c1 - c2]]; A = 2 * area[L[0]]; } else { const d = opp(L[1], a, b); if (c === undefined || d === undefined || c === d) continue; const c3 = cot(L[1], a, b, d), c4 = cot(L[1], b, a, d); V = [[a, c2 + c4], [b, c1 + c3], [c, -c1 - c2], [d, -c3 - c4]]; A = area[L[0]] + area[L[1]]; }
    H.push({ V, w: (half ? 2 : 1) * 3 * D / A, half, len: e, t: (half ? 1 : 2) * e * Math.sin(th / 2), f: L[0], g: L[1], cut: !!w });
  }
  const rows = Array.from({ length: n }, () => new Map()), add = (a, b, w) => rows[a].set(b, (rows[a].get(b) || 0) + w), B = new Float64Array(3 * n), on = sym ? Array.from({ length: n }, (_, v) => Math.abs(P0[3 * v + sym.axis] - sym.at) < 1e-3) : null; let tot = 0;
  for (const [a, b, , w] of Sp) { add(a, a, w); add(b, b, w); add(a, b, -w); add(b, a, -w); tot += w; } const eps = 1e-5 * tot / n; for (let v = 0; v < n; v++) add(v, v, eps);
  const rx = rows.map((r) => new Map(r)), ax = sym ? sym.axis : 0; for (const h of H) for (const [i, p] of h.V) for (const [j, q] of h.V) { const x = h.w * p * q; add(i, j, x); if (!h.half) rx[i].set(j, (rx[i].get(j) || 0) + x); }
  if (on) for (let v = 0; v < n; v++) if (on[v]) { for (const u of rx[v].keys()) if (u !== v) rx[u].delete(v); rx[v] = new Map([[v, 1]]); } else for (const u of rx[v].keys()) if (on[u]) rx[v].delete(u);
  // maska na gumě: okraj u spánků drží šířku hlavy, zbytek je volný
  const held = []; if (strap && sym) { const rim = new Set(); for (const [k, L] of E) if (L.length === 1) for (const v of unkey(k)) if (!on[v]) rim.add(v); let w = 0; for (const v of rim) w = Math.max(w, Math.abs(P0[3 * v + ax] - sym.at)); const S = [...rim].filter((v) => Math.abs(P0[3 * v + ax] - sym.at) > 0.9 * w), y = S.reduce((s, v) => s + P0[3 * v + 1], 0) / (S.length || 1); for (const v of S) if (Math.abs(P0[3 * v + 1] - y) < 0.12 * w) held.push(v); for (const v of held) rx[v].set(v, rx[v].get(v) + 0.5); }
  // menší kusy drží za okraj, kterým jsou přilepené na větší
  const stuck = seated(P0, T, E); for (const v of stuck) { rows[v].set(v, rows[v].get(v) + 0.5); rx[v].set(v, rx[v].get(v) + 0.5); }
  // znaménko lomu: na kterou stranu se spoj láme podle modelu
  const normal = (Q, f) => { const [a, b, c] = [3 * T[3 * f], 3 * T[3 * f + 1], 3 * T[3 * f + 2]], x = Q[b] - Q[a], y = Q[b + 1] - Q[a + 1], z = Q[b + 2] - Q[a + 2], u = Q[c] - Q[a], v = Q[c + 1] - Q[a + 1], w = Q[c + 2] - Q[a + 2]; return [y * w - z * v, z * u - x * w, x * v - y * u]; }, across = (Q, h) => { const N = normal(Q, h.f); let l = Math.hypot(...N) || 1; for (let d = 0; d < 3; d++) N[d] /= l; if (h.half) N[ax] = 0; else { const M = normal(Q, h.g); l = Math.hypot(...M) || 1; for (let d = 0; d < 3; d++) N[d] += M[d] / l; } l = Math.hypot(...N) || 1; return N.map((x) => x / l); }, pull = (Q, h) => { const K = [0, 0, 0]; for (const [v, c] of h.V) for (let d = 0; d < 3; d++) K[d] += c * Q[3 * v + d]; if (h.half) K[ax] = 0; return K; };
  for (const h of H) if (h.t) { const K = pull(P0, h), N = across(P0, h); h.s = K[0] * N[0] + K[1] * N[1] + K[2] * N[2] < 0 ? -h.t : h.t; }
  const yz = factor(n, rows), xx = sym ? factor(n, rx) : yz, prev = Float64Array.from(P), last = Float64Array.from(P); let moved = 1;
  for (let it = 0; it < steps && moved > 2e-3; it++) {
    // setrvačnost urychlí dojezd do klidu
    const be = it > 8 ? Math.min(0.92, it / (it + 12)) : 0; last.set(P); for (let i = 0; i < 3 * n; i++) { const x = P[i]; P[i] += be * (x - prev[i]); prev[i] = x; }
    for (let i = 0; i < 3 * n; i++) B[i] = eps * P[i]; for (const [a, b, l, w] of Sp) { const x = P[3 * a] - P[3 * b], y = P[3 * a + 1] - P[3 * b + 1], z = P[3 * a + 2] - P[3 * b + 2], k = w * l / (Math.hypot(x, y, z) || 1e-9); B[3 * a] += k * x; B[3 * a + 1] += k * y; B[3 * a + 2] += k * z; B[3 * b] -= k * x; B[3 * b + 1] -= k * y; B[3 * b + 2] -= k * z; }
    for (const h of H) if (h.s) { const N = across(P, h); for (const [v, c] of h.V) for (let d = 0; d < 3; d++) B[3 * v + d] += h.w * c * h.s * N[d]; }
    for (const v of held) B[3 * v + ax] += 0.5 * P0[3 * v + ax]; for (const v of stuck) for (let d = 0; d < 3; d++) B[3 * v + d] += 0.5 * P0[3 * v + d]; if (on) for (let v = 0; v < n; v++) if (on[v]) B[3 * v + ax] = sym.at;
    for (let d = 0; d < 3; d++) (d === ax && sym ? xx : yz)(B, P, d); moved = 0; for (let i = 0; i < 3 * n; i++) moved = Math.max(moved, Math.abs(P[i] - last[i]));
  }
  settle(P, P0, T, sym); const parts = check(P, P0, T, pid, res.pieces); let sum = 0, top = 0; const off = new Float64Array(n); for (let v = 0; v < n; v++) { const d = off[v] = Math.hypot(P[3 * v] - P0[3 * v], P[3 * v + 1] - P0[3 * v + 1], P[3 * v + 2] - P0[3 * v + 2]); sum += d; top = Math.max(top, d); }
  return { P, mean: sum / n, max: top, off, moved, parts };
}
// Body okraje menších kusů, které leží na povrchu většího kusu: tam se lepí
function seated(P, T, E) {
  const n = P.length / 3, id = roots(n, T), size = new Map(), at = (v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]]; for (let i = 0; i < T.length; i += 3) size.set(id[T[i]], (size.get(id[T[i]]) || 0) + area3(at(T[i]), at(T[i + 1]), at(T[i + 2]))); if (size.size < 2) return [];
  const rim = new Set(); for (const [k, L] of E) if (L.length === 1) for (const v of unkey(k)) rim.add(v); const out = []; for (const v of rim) { const p = at(v), me = size.get(id[v]); for (let i = 0; i < T.length; i += 3) { if (id[T[i]] === id[v] || size.get(id[T[i]]) < me) continue; const a = at(T[i]), b = at(T[i + 1]), c = at(T[i + 2]); if (Math.min(a[0], b[0], c[0]) > p[0] + 3 || Math.max(a[0], b[0], c[0]) < p[0] - 3 || Math.min(a[1], b[1], c[1]) > p[1] + 3 || Math.max(a[1], b[1], c[1]) < p[1] - 3 || Math.min(a[2], b[2], c[2]) > p[2] + 3 || Math.max(a[2], b[2], c[2]) < p[2] - 3) continue; const u = sub(b, a), w = sub(c, a), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...N) || 1, h = sub(p, a); if (Math.abs(h[0] * N[0] + h[1] * N[1] + h[2] * N[2]) / l < 2) { out.push(v); break; } } }
  return out;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], area3 = (a, b, c) => { const u = sub(b, a), w = sub(c, a); return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; };
const roots = (n, T) => { const id = new Int32Array(n).map((_, i) => i), top = (v) => { while (id[v] !== v) v = id[v] = id[id[v]]; return v; }; for (let i = 0; i < T.length; i += 3) { id[top(T[i])] = top(T[i + 1]); id[top(T[i + 1])] = top(T[i + 2]); } for (let v = 0; v < n; v++) id[v] = top(v); return id; };
// Kontrola ohybu po dílech: díl ze slepené masky se přiloží na stejné místo modelu a změří se, o kolik mm se tvarem liší
function check(P, Q, T, pid, pieces) {
  return pieces.map((p) => { const id = new Map(), A = [], B = [], F = []; for (let i = 0; i < T.length; i++) if (pid[(i / 3) | 0] === p.id) { const v = T[i]; if (!id.has(v)) { id.set(v, id.size); for (let d = 0; d < 3; d++) { A.push(P[3 * v + d]); B.push(Q[3 * v + d]); } } F.push(id.get(v)); } settle(A, B, F, null); let s = 0, m = 0; const n = A.length / 3; for (let v = 0; v < n; v++) { const d = Math.hypot(A[3 * v] - B[3 * v], A[3 * v + 1] - B[3 * v + 1], A[3 * v + 2] - B[3 * v + 2]); s += d; m = Math.max(m, d); } return { id: p.id, mean: n ? s / n : 0, max: m }; });
}
// Posadí výsledek na model: každý samostatný kus se jen posune a otočí, tvar se nemění. Roh se nalepí na své místo bez ohledu na to, kam by sám odjel.
function settle(P, Q, T, sym) {
  const n = P.length / 3, id = roots(n, T); const G = new Map(); for (let v = 0; v < n; v++) (G.get(id[v]) || G.set(id[v], []).get(id[v])).push(v);
  for (const V of G.values()) { const ax = sym && V.some((v) => Math.abs(Q[3 * v + sym.axis] - sym.at) < 1e-3) ? sym.axis : -1, a = [0, 0, 0], b = [0, 0, 0]; for (const v of V) for (let d = 0; d < 3; d++) { a[d] += P[3 * v + d] / V.length; b[d] += Q[3 * v + d] / V.length; } if (ax >= 0) a[ax] = b[ax] = sym.at; const M = new Float64Array(9), R = [1, 0, 0, 0, 1, 0, 0, 0, 1]; for (const v of V) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[3 * i + j] += (Q[3 * v + i] - b[i]) * (P[3 * v + j] - a[j]);
    // nejlepší otočení se složí z malých otočení kolem os
    for (let it = 0; it < 80; it++) for (let k = 0; k < 3; k++) { if (ax >= 0 && k !== ax) continue; const i = (k + 1) % 3, j = (k + 2) % 3, dot = (p, q) => M[3 * p] * R[3 * q] + M[3 * p + 1] * R[3 * q + 1] + M[3 * p + 2] * R[3 * q + 2], t = Math.atan2(dot(j, i) - dot(i, j), dot(i, i) + dot(j, j)), c = Math.cos(t), s = Math.sin(t); for (let d = 0; d < 3; d++) { const x = R[3 * i + d], y = R[3 * j + d]; R[3 * i + d] = c * x - s * y; R[3 * j + d] = s * x + c * y; } }
    for (const v of V) { const p = [0, 1, 2].map((d) => P[3 * v + d] - a[d]); for (let i = 0; i < 3; i++) P[3 * v + i] = b[i] + R[3 * i] * p[0] + R[3 * i + 1] * p[1] + R[3 * i + 2] * p[2]; } }
}
