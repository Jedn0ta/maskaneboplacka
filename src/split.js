// Rozdělení na díly tak, jak se to dělá u pěny: díl se smí ohýbat jedním směrem, ale nemá se natahovat,
// spoje vedou po výrazných hranách tvaru a jinak jsou krátké a klidné.
import { edgeMap, unkey, faceData, dist, key, Heap } from './mesh.js';
import { unfold } from './flat.js';

const FOLD = 30, STRAIN = 0.02, TIP = 42, NARROW = 0.06; // ostrý výběžek ve stupních, úzké místo jako podíl velikosti

// Počet dílů 0 znamená přirozený počet: slučuje se, dokud to střihu pomáhá.
const ENOUGH = -0.06, LITTLE = 0.6;
// m: kostra, count: kolik dílů; vrací množinu hran (S). H: ostré hrany označené ručně
export function splitPieces(m, count, { keep = null, ref = 0, most = 40, ...w } = {}) {
  const o = { tip: 0.28, big: 0.02, round: 0.6, thin: 0.7, ...w };
  const { P, T } = m, n = T.length / 3, E = edgeMap(m), { N, A } = faceData(m), tot = A.reduce((s, x) => s + x, 0), size = Math.sqrt(tot), mean = tot / (count || 12);
  const nb = Array.from({ length: n }, () => []), fold = new Map();
  for (const [k, L] of E) { if (L.length !== 2) continue; const [a, b] = unkey(k), [f, g] = L, l = dist(P, a, b), t = Math.acos(Math.max(-1, Math.min(1, N[3 * f] * N[3 * g] + N[3 * f + 1] * N[3 * g + 1] + N[3 * f + 2] * N[3 * g + 2]))) * 180 / Math.PI; const w = l * (m.H?.has(k) || keep?.has(k) ? -6 : Math.max(-1.6, 1 - (t / FOLD) ** 2)); fold.set(k, w); nb[f].push([g, w, k]); nb[g].push([f, w, k]); }
  const ang = new Float64Array(3 * n); for (let f = 0; f < n; f++) for (let j = 0; j < 3; j++) { const [v, a, b] = [j, (j + 1) % 3, (j + 2) % 3].map((q) => 3 * T[3 * f + q]), u = [0, 1, 2].map((d) => P[a + d] - P[v + d]), w = [0, 1, 2].map((d) => P[b + d] - P[v + d]); ang[3 * f + j] = Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (Math.hypot(...u) * Math.hypot(...w) || 1)))) * 180 / Math.PI; }
  // natažení po rozvinutí; díl bez vnitřních bodů jde rozvinout vždy
  const memo = new Map(), bend = (F) => {
    const id = [...F].sort((a, b) => a - b).join(); let c = memo.get(id); if (c !== undefined) return c;
    const loc = new Map(), ids = [], t = new Uint32Array(3 * F.size), K = new Map(); let i = 0, area = 0;
    for (const f of F) { area += A[f]; for (let j = 0; j < 3; j++) { const v = T[3 * f + j], u = T[3 * f + (j + 1) % 3], k = key(v, u); K.set(k, (K.get(k) || 0) + 1); let l = loc.get(v); if (l === undefined) { l = ids.length; loc.set(v, l); ids.push(v); } t[i++] = l; } }
    const V = ids.length, rim = new Set(); let border = 0; for (const [k, q] of K) if (q === 1) { border++; for (const v of unkey(k)) rim.add(v); }
    let tips = 0, spread = 0, thin = 0; { const W = new Map(), q = [0, 0, 0]; for (const f of F) { for (let j = 0; j < 3; j++) { const v = T[3 * f + j]; if (rim.has(v)) W.set(v, (W.get(v) || 0) + ang[3 * f + j]); } for (let d = 0; d < 3; d++) q[d] += A[f] * N[3 * f + d]; } for (const w of W.values()) if (w < TIP) tips += (1 - w / TIP); for (const f of F) { let e = -1, c = 0; for (let j = 0; j < 3; j++) if (K.get(key(T[3 * f + j], T[3 * f + (j + 1) % 3])) === 1) { e = j; c++; } if (c !== 1 || !rim.has(T[3 * f + (e + 2) % 3])) continue; const l = dist(P, T[3 * f + e], T[3 * f + (e + 1) % 3]), h = 2 * A[f] / l; if (h < NARROW * size) thin += l * (1 - h / (NARROW * size)); } spread = area * (1 - (Math.hypot(...q) / area) ** 2); }
    if (V - K.size + F.size !== 1 || border !== rim.size) c = Infinity; // jen souvislý díl bez děr a bez dotyku v jednom bodě
    else if (V === rim.size) c = 0;
    else { const x = new Float64Array(3 * V); ids.forEach((v, q) => { for (let d = 0; d < 3; d++) x[3 * q + d] = P[3 * v + d] / size * 300; }); const r = unfold(x, t, 24), k2 = (size / 300) ** 2; c = 0; for (let q = 0; q < F.size; q++) c += r.area[q] * k2 * Math.min(25, (r.s[q] / STRAIN) ** 2); c = c / size + r.flips * size * 0.1; }
    c += size * (o.tip * tips + o.big * (area / mean) ** 2) + o.round * spread / size + o.thin * thin; if (memo.size > 60000) memo.clear(); memo.set(id, c); return c;
  };
  const small = (a) => 0.35 * size * Math.exp(-a / (0.22 * mean));
  const G = new Map(), of = new Int32Array(n); for (let f = 0; f < n; f++) { of[f] = f; G.set(f, { F: new Set([f]), a: A[f], d: bend(new Set([f])), nb: new Map(), v: 0 }); }
  for (let f = 0; f < n; f++) for (const [g, w] of nb[f]) if (!G.get(f).nb.has(g)) G.get(f).nb.set(g, w);
  const heap = new Heap(), pairs = [], gain = (i, j) => { const a = G.get(i), b = G.get(j), w = a.nb.get(j); if (w === undefined) return null; const u = a.F.size < b.F.size ? [b, a] : [a, b], F = new Set(u[0].F); for (const f of u[1].F) F.add(f); const d = bend(F); if (d === Infinity) return null; return { e: d - a.d - b.d - w - small(a.a) - small(b.a) + small(a.a + b.a), d, F }; };
  const push = (i, j) => { const r = gain(i, j); if (r) { pairs.push([i, j, G.get(i).v, G.get(j).v, r.d]); heap.push(r.e, pairs.length - 1); } };
  for (const [i, g] of G) for (const j of g.nb.keys()) if (i < j) push(i, j);
  // drobný kus vedle velkého snese víc natažení, jinak by se rozpadl na titěrné dílky
  let left = G.size; const enough = size * (ENOUGH + (ref ? LITTLE * Math.max(0, 1 - size / ref / 0.5) : 0));
  while (left > count && heap.size) {
    const [i, j, vi, vj, d] = pairs[heap.pop()], e = heap.last, a = G.get(i), b = G.get(j); if (!a || !b || a.v !== vi || b.v !== vj) continue; if (!count && left <= most && e > enough) break;
    for (const f of b.F) { a.F.add(f); of[f] = i; } a.a += b.a; a.d = d; a.v++; G.delete(j); left--; a.nb.delete(j);
    for (const [k, w] of b.nb) { if (k === i) continue; a.nb.set(k, (a.nb.get(k) || 0) + w); const c = G.get(k); c.nb.delete(j); c.nb.set(i, a.nb.get(k)); }
    for (const k of a.nb.keys()) push(Math.min(i, k), Math.max(i, k));
  }
  if (!count) return splitPieces(m, left, { keep, ref, most, ...w });
  // přesouvání plošek přes hranici, dokud to něčemu pomáhá
  for (let it = 0; it < (n > 700 ? 2 : 6); it++) {
    let moved = 0;
    for (let f = 0; f < n; f++) {
      const i = of[f], to = new Map(); for (const [g, w] of nb[f]) to.set(of[g], (to.get(of[g]) || 0) + w); const stay = to.get(i) || 0; to.delete(i); const a = G.get(i); if (!to.size || a.F.size < 2) continue;
      let best = null; const Fa = new Set(a.F); Fa.delete(f); const da = bend(Fa); if (da === Infinity) continue;
      for (const [j, w] of to) { const b = G.get(j), Fb = new Set(b.F); Fb.add(f); const db = bend(Fb); if (db === Infinity) continue; const e = da + db - a.d - b.d + stay - w + small(a.a - A[f]) + small(b.a + A[f]) - small(a.a) - small(b.a); if (e < -1e-6 * size && (!best || e < best.e)) best = { e, j, Fb, db }; }
      if (best) { const b = G.get(best.j); a.F = Fa; a.a -= A[f]; a.d = da; b.F = best.Fb; b.a += A[f]; b.d = best.db; of[f] = best.j; moved++; }
    }
    if (!moved) break;
  }
  const S = new Set(); for (const [k, L] of E) if (L.length === 2 && of[L[0]] !== of[L[1]]) S.add(k); return S;
}
