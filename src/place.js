// Ruční rozložení: poznání téhož dílu po přepočtu, poloha na listu a překryvy. Obrys je pole smyček [x, y, x, y, …] v mm.
export const turn = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, -(x * s + y * c)]; };
export function bounds(L, a) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < L.length; i += 2) { const [x, y] = turn(L[i], L[i + 1], a); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, y0, w: x1 - x0, h: y1 - y0 }; }
export const inside = (L, x, y) => { let c = false; for (let i = 0, j = L.length - 2; i < L.length; j = i, i += 2) if ((L[i + 1] > y) !== (L[j + 1] > y) && x < (L[j] - L[i]) * (y - L[i + 1]) / (L[j + 1] - L[i + 1]) + L[i]) c = !c; return c; };
const arc = (L) => { const A = [0]; for (let i = 0; i < L.length; i += 2) { const j = (i + 2) % L.length; A.push(A[i / 2] + Math.hypot(L[j] - L[i], L[j + 1] - L[i + 1])); } return A; };

const sample = (L, A, n, s) => { const R = new Float64Array(2 * n), per = A.at(-1); let j = 0, w = 0; for (let i = 0; i < n; i++) { const x = s + per * i / n; while (x - w >= per) { w += per; j = 0; } const y = x - w; while (A[j + 1] < y) j++; const t = (y - A[j]) / (A[j + 1] - A[j] || 1), k = (2 * j + 2) % L.length; R[2 * i] = L[2 * j] + t * (L[k] - L[2 * j]); R[2 * i + 1] = L[2 * j + 1] + t * (L[k + 1] - L[2 * j + 1]); } return R; };
// Nejlepší otočení a posun, který položí nový obrys B na starý A (rovina rozloženého dílu se po přepočtu může pootočit)
function align(A, B) {
  const n = 180, a = arc(A), b = arc(B), P = sample(A, a, n, 0), mean = (Q) => { let x = 0, y = 0; for (let i = 0; i < Q.length; i += 2) { x += Q[i]; y += Q[i + 1]; } return [2 * x / Q.length, 2 * y / Q.length]; }, p = mean(P); let S = 0; for (let i = 0; i < P.length; i += 2) S += (P[i] - p[0]) ** 2 + (P[i + 1] - p[1]) ** 2;
  const fit = (Q, k) => { const q = mean(Q); let c = 0, s = 0, T = 0; for (let i = 0; i < n; i++) { const j = (i + k) % n, x = Q[2 * j] - q[0], y = Q[2 * j + 1] - q[1], u = P[2 * i] - p[0], v = P[2 * i + 1] - p[1]; c += x * u + y * v; s += x * v - y * u; T += x * x + y * y; } return { e: S + T - 2 * Math.hypot(c, s), phi: Math.atan2(s, c), q }; };
  const Q = sample(B, b, n, 0); let k = 0, r = null; for (let i = 0; i < n; i++) { const f = fit(Q, i); if (!r || f.e < r.e) { r = f; k = i; } } const per = b.at(-1), at = (x) => fit(sample(B, b, n, ((x % per) + per) % per), 0); let lo = (k - 1) * per / n, hi = (k + 1) * per / n; for (let i = 0; i < 22; i++) { const x = lo + (hi - lo) / 3, y = hi - (hi - lo) / 3; if (at(x).e < at(y).e) hi = y; else lo = x; } r = at((lo + hi) / 2);
  const c = Math.cos(r.phi), s = Math.sin(r.phi); return { phi: r.phi, t: [p[0] - (r.q[0] * c - r.q[1] * s), p[1] - (r.q[0] * s + r.q[1] * c)], e: Math.sqrt(Math.max(0, r.e) / n) };
}
const moveBy = (L, { phi, t }) => { const c = Math.cos(phi), s = Math.sin(phi), R = new Float64Array(L.length); for (let i = 0; i < L.length; i += 2) { R[i] = L[i] * c - L[i + 1] * s + t[0]; R[i + 1] = L[i] * s + L[i + 1] * c + t[1]; } return R; };

// Je to pořád tentýž obrys? M: pro každý bod nového obrysu místo na starém [index, podíl k dalšímu]; phi a t: jak nový položit na starý. Jinak null.
export function match(old, now, tol = 0.6) {
  if (old.length !== now.length) return null; const same = now.every((B, l) => B.length === old[l].length && B.every((v, i) => Math.abs(v - old[l][i]) < 0.15)); if (same) return { M: now.map((B) => Array.from({ length: B.length / 2 }, (_, i) => [i, 0])), phi: 0, t: [0, 0] };
  const pr = (L) => arc(L).at(-1); if (now.some((B, l) => Math.abs(pr(old[l]) - pr(B)) > Math.max(1, 0.006 * pr(old[l])))) return null; const w = align(old[0], now[0]); if (w.e > tol) return null; const out = [];
  for (let l = 0; l < now.length; l++) {
    const A = old[l], B = moveBy(now[l], w), a = arc(A), b = arc(B), pa = a.at(-1), pb = b.at(-1), n = A.length / 2;
    // začátek smyčky se může posunout
    let s = 0, e = Infinity; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ux = A[2 * j] - A[2 * i], uy = A[2 * j + 1] - A[2 * i + 1], t = Math.max(0, Math.min(1, ((B[0] - A[2 * i]) * ux + (B[1] - A[2 * i + 1]) * uy) / (ux * ux + uy * uy || 1))), d = Math.hypot(A[2 * i] + t * ux - B[0], A[2 * i + 1] + t * uy - B[1]); if (d < e) { e = d; s = a[i] + t * (a[i + 1] - a[i]); } }
    const M = []; for (let i = 0; i < B.length / 2; i++) { const x = (s + b[i] * pa / pb) % pa; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= x) lo = m; else hi = m; } const t = (x - a[lo]) / (a[lo + 1] - a[lo] || 1), j = (lo + 1) % n; if (Math.hypot(A[2 * lo] + t * (A[2 * j] - A[2 * lo]) - B[2 * i], A[2 * lo + 1] + t * (A[2 * j + 1] - A[2 * lo + 1]) - B[2 * i + 1]) > 2.5 * tol) return null; M.push([lo, t]); }
    out.push(M);
  }
  return { M: out, phi: w.phi, t: w.t };
}

// Překrývají se dva obrysy?
export function overlap(P, Q) {
  const bb = (L) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < L.length; i += 2) { a = Math.min(a, L[i]); c = Math.max(c, L[i]); b = Math.min(b, L[i + 1]); d = Math.max(d, L[i + 1]); } return [a, b, c, d]; }, A = bb(P), B = bb(Q); if (A[0] > B[2] || B[0] > A[2] || A[1] > B[3] || B[1] > A[3]) return false;
  if (inside(P, Q[0], Q[1]) || inside(Q, P[0], P[1])) return true; const cr = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  for (let i = 0; i < P.length; i += 2) { const j = (i + 2) % P.length, ax = P[i], ay = P[i + 1], bx = P[j], by = P[j + 1]; if (Math.max(ax, bx) < B[0] || Math.min(ax, bx) > B[2] || Math.max(ay, by) < B[1] || Math.min(ay, by) > B[3]) continue; for (let k = 0; k < Q.length; k += 2) { const m = (k + 2) % Q.length, cx = Q[k], cy = Q[k + 1], dx = Q[m], dy = Q[m + 1]; if (cr(ax, ay, bx, by, cx, cy) * cr(ax, ay, bx, by, dx, dy) < 0 && cr(cx, cy, dx, dy, ax, ay) * cr(cx, cy, dx, dy, bx, by) < 0) return true; } } return false;
}

// Stejné díly (žebra dýně, pruhy koule): vrátí pro každý číslo prvního z nich.
// Stejný tvar nestačí, na stejných místech musí mít i stejné sousedy (nb: číslo souseda u každého bodu obrysu).
export function twins(pieces, tol = 0.7) {
  const L = [...pieces].sort((a, b) => a.n - b.n), memo = new Map(), fit = (q, p) => { const k = q.n + '|' + p.n; if (!memo.has(k)) memo.set(k, q.loops.length === p.loops.length ? match(q.loops, p.loops, tol) : null); return memo.get(k); };
  let rep = new Map(); { const first = []; for (const p of L) { const h = first.find((q) => fit(q, p)); rep.set(p.n, h ? h.n : p.n); if (!h) first.push(p); } }
  if (L.some((p) => p.nb)) for (let it = 0; it < 6; it++) {
    const cls = (x) => (x < 0 ? x : rep.get(x)), like = (q, p) => { const m = fit(q, p); if (!m) return false; let bad = 0, all = 0; m.M.forEach((M, l) => M.forEach(([i, t], a) => { const k = q.nb[l].length; all++; if (cls(p.nb[l][a]) !== cls(q.nb[l][(i + (t > 0.5 ? 1 : 0)) % k]) && cls(p.nb[l][a]) !== cls(q.nb[l][i])) bad++; })); return bad < 0.07 * all; };
    const next = new Map(), first = []; for (const p of L) { const h = first.find((q) => rep.get(q.n) === rep.get(p.n) && like(q, p)); next.set(p.n, h ? h.n : p.n); if (!h) first.push(p); } const same = L.every((p) => next.get(p.n) === rep.get(p.n)); rep = next; if (same) break;
  }
  return rep;
}

// Přiřadí uložené položky dílům a spočítá jejich posuny bodů a polohy.
// Stejná čísla vrcholů v (posunutý, ale jinak nezměněný model) znamenají tentýž díl, i když se tvar o něco změnil.
// pieces: [{ id, n, loops, v }], mat: { paper, groups, items: [{ n, v, ref, g, ox, oy, a, D, ctl }] }
export function assign(pieces, mat, paper, W, H) {
  const D = new Map(), ctl = new Map(), place = [], took = new Set(), same = new Set(), left = []; const items = mat?.items || [], lay = mat && mat.paper === paper && items.some((t) => t.g !== undefined) ? mat.groups.map((g) => [...g]) : null;
  const put = (p, t, w) => { if (!lay || t.g === undefined || !lay[t.g]) return false; const L = shaped(p, D.get(p.id)), a = t.a + w.phi, [dx, dy] = turn(...w.t, t.a), b = bounds(L, a), g = lay[t.g]; if (b.w > g[0] * W + 0.5 || b.h > g[1] * H + 0.5) return false; const x = Math.max(0, Math.min(g[0] * W - b.w, t.ox + b.x0 + dx)), y = Math.max(0, Math.min(g[1] * H - b.h, t.oy + b.y0 + dy)); place.push({ id: p.id, g: t.g, x, y, angle: a, P: L, b }); return true; };
  for (const p of pieces) { let hit = null; for (const t of [...items].sort((a, b) => (b.n === p.n) - (a.n === p.n))) { if (took.has(t)) continue; const eq = t.v && p.v && t.v.length === p.v.length && t.v.every((V, l) => V.length === p.v[l].length && V.every((x, i) => x === p.v[l][i])), m = eq ? { M: p.loops.map((L) => Array.from({ length: L.length / 2 }, (_, i) => [i, 0])), ...align(t.ref[0], p.loops[0]) } : match(t.ref, p.loops); if (m) { hit = [t, m]; break; } } if (!hit) { left.push(p); continue; }
    const [t, w] = hit, m = w.M, c = Math.cos(w.phi), s = Math.sin(w.phi); took.add(t); same.add(t); if (t.D?.length) { const V = t.ref.map((L) => new Float64Array(L.length)); for (const [l, i, x, y] of t.D) { V[l][2 * i] = x; V[l][2 * i + 1] = y; } const L = []; m.forEach((M, l) => { const v = V[l], n = v.length / 2; M.forEach(([i, f], q) => { const j = (i + 1) % n, x = v[2 * i] + f * (v[2 * j] - v[2 * i]), y = v[2 * i + 1] + f * (v[2 * j + 1] - v[2 * i + 1]); if (x || y) L.push([l, q, x * c + y * s, y * c - x * s]); }); }); D.set(p.id, L); }
    if (t.ctl?.length) ctl.set(p.id, t.ctl.map(([l, i]) => { let b = 0, e = Infinity; m[l].forEach(([x, f], q) => { const d = Math.abs(x + f - i); if (d < e) { e = d; b = q; } }); return [l, b]; })); if (!put(p, t, w)) left.push(p); }
  // změněný díl zůstane na svém místě, pokud se tam pořád vejde
  const world = (q) => { const o = q.P, r = new Float64Array(o.length); for (let i = 0; i < o.length; i += 2) { const [x, y] = turn(o[i], o[i + 1], q.angle); r[i] = x - q.b.x0 + q.x; r[i + 1] = y - q.b.y0 + q.y; } return r; };
  for (const p of [...left]) { const t = items.find((x) => !took.has(x) && x.n === p.n); if (!t || t.g === undefined) continue; const k = place.length; if (!put(p, t, align(t.ref[0], p.loops[0]))) continue; const me = world(place[k]); if (place.slice(0, k).some((q) => q.g === t.g && overlap(world(q), me))) place.pop(); else { took.add(t); left.splice(left.indexOf(p), 1); } }
  const lost = items.filter((t) => t.D?.length && !same.has(t)).map((t) => t.n);
  return { D, ctl, left, fixed: lay && place.length ? { groups: lay, place } : null, lost };
}
export function shaped(p, D) { const L = Float64Array.from(p.loops[0]); for (const [l, i, x, y] of D || []) if (!l) { L[2 * i] += x; L[2 * i + 1] += y; } return L; }
