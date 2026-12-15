// Automatický návrh švů: rozdělí povrch na zadaný počet co nejrovnějších dílů.
import { edgeMap, unkey, key, faceData, Heap, mergeTiny, relaxSeams, components, seamLines, pathGraph, dijkstra, pathTo, pieces, cloneMesh, dropDangling } from './mesh.js';

// Zkouší víc zárodků, dokud počet dílů nesedí co nejblíž zadání.
export function proposeSeams(m, count, project, cage = false) {
  let best = null, k = count;
  for (let i = 0; i < 5; i++) {
    const r = cluster(cloneMesh(m), k, count), n = pieces(r).info.length;
    if (!best || Math.abs(n - count) < Math.abs(best.n - count)) best = { r, n };
    if (n === count) break; k = Math.max(2, Math.round(k + (count - n) * 0.9));
  }
  m = best.r; straighten(m, count); mergeTiny(m, Math.min(0.02, 0.18 / count)); dropDangling(m); if (!cage) relaxSeams(m, 45, project); // na kostře se body samy neposouvají
  return m;
}

// Každý šev mezi dvěma uzly nahradí krátkou cestou poblíž, která se drží hran tvaru.
function straighten(m, count) {
  const bd = new Set(); for (const [k, L] of edgeMap(m)) if (L.length !== 2) { const [a, b] = unkey(k); bd.add(a); bd.add(b); }
  const A = faceData(m).A.reduce((s, x) => s + x, 0), w = Math.sqrt(A / count) * 0.16, lines = seamLines(m.S, bd), nb = pathGraph({ ...m, S: new Set() }, 0.8), plain = pathGraph({ ...m, S: new Set() }, 0);
  const used = new Set(lines.flatMap((l) => [l[0], l[l.length - 1]])), S = new Set();
  for (const l of lines) {
    const a = l[0], b = l[l.length - 1]; if (a === b) { for (let i = 1; i < l.length; i++) S.add(key(l[i - 1], l[i])); continue; }
    const { D } = dijkstra(plain, l, { limit: w * 3 });
    const g = new Map(), get = (v) => { let x = g.get(v); if (!x) { x = nb[v].map(([u, c]) => [u, used.has(u) && u !== b && u !== a ? Infinity : c * (1 + (D[u] / w) ** 2)]); g.set(v, x); } return x; };
    const r = dijkstra(new Proxy(nb, { get: (t, q) => (q === 'length' ? t.length : get(+q)) }), [a], { to: new Set([b]) });
    const path = r.end >= 0 ? pathTo(r.prev, r.end) : l; for (let i = 1; i < path.length; i++) { S.add(key(path[i - 1], path[i])); used.add(path[i]); }
  }
  m.S = S;
}

function cluster(m, count, goal) {
  const E = edgeMap(m), { N, A, C } = faceData(m), n = A.length, wall = m.S, tot = A.reduce((s, x) => s + x, 0);
  const size = Math.sqrt(tot / count), MU = 0.22, nb = Array.from({ length: n }, () => []);
  for (const [k, L] of E) { if (wall.has(k) || L.length !== 2) continue; nb[L[0]].push(L[1]); nb[L[1]].push(L[0]); }
  const comp = components(m, E, wall);
  const cost = (f, p) => {
    const a = N[3 * f] - p.n[0], b = N[3 * f + 1] - p.n[1], c = N[3 * f + 2] - p.n[2], x = C[3 * f] - p.c[0], y = C[3 * f + 1] - p.c[1], z = C[3 * f + 2] - p.c[2];
    return a * a + b * b + c * c + MU * (x * x + y * y + z * z) / (size * size);
  };
  const prox = (f) => ({ f, n: [N[3 * f], N[3 * f + 1], N[3 * f + 2]], c: [C[3 * f], C[3 * f + 1], C[3 * f + 2]] });
  // zárodky: vždy nejhůř pokryté místo; každý samostatný kus dostane aspoň jeden
  const first = new Map(); const ca = new Float64Array(comp.count);
  for (let f = 0; f < n; f++) { ca[comp.id[f]] += A[f]; const o = first.get(comp.id[f]); if (o === undefined || A[f] > A[o]) first.set(comp.id[f], f); }
  const seeds = [...first].filter(([c]) => ca[c] > tot * 0.004).map(([, f]) => prox(f));
  const worst = new Float64Array(n).fill(Infinity), upd = (p) => { for (let f = 0; f < n; f++) if (comp.id[f] === comp.id[p.f]) worst[f] = Math.min(worst[f], cost(f, p)); };
  seeds.forEach(upd);
  while (seeds.length < count) { let b = 0, w = -1; for (let f = 0; f < n; f++) if (worst[f] < Infinity && worst[f] > w) { w = worst[f]; b = f; } const p = prox(b); seeds.push(p); upd(p); }
  let lab = new Int32Array(n);
  for (let it = 0; it < 14; it++) {
    lab.fill(-1); const h = new Heap();
    seeds.forEach((p, i) => h.push(-1, p.f * 4096 + i));
    while (h.size) { const x = h.pop(), i = x % 4096, f = (x - i) / 4096; if (lab[f] >= 0) continue; lab[f] = i; for (const g of nb[f]) if (lab[g] < 0) h.push(cost(g, seeds[i]), g * 4096 + i); }
    const acc = seeds.map(() => ({ n: [0, 0, 0], c: [0, 0, 0], a: 0 }));
    for (let f = 0; f < n; f++) if (lab[f] >= 0) { const q = acc[lab[f]]; q.a += A[f]; for (let d = 0; d < 3; d++) { q.n[d] += A[f] * N[3 * f + d]; q.c[d] += A[f] * C[3 * f + d]; } }
    acc.forEach((q, i) => { if (!q.a) return; const l = Math.hypot(...q.n) || 1; seeds[i].n = q.n.map((x) => x / l); seeds[i].c = q.c.map((x) => x / q.a); });
    const best = new Float64Array(seeds.length).fill(Infinity);
    for (let f = 0; f < n; f++) if (lab[f] >= 0) { const c = cost(f, seeds[lab[f]]); if (c < best[lab[f]]) { best[lab[f]] = c; seeds[lab[f]].f = f; } }
  }
  // zarovnat hranice: ploška se přidá k sousedům, když je obklopená
  for (let it = 0; it < 8; it++) { const L = lab.slice(); for (let f = 0; f < n; f++) { const c = new Map(); for (const g of nb[f]) c.set(L[g], (c.get(L[g]) || 0) + 1); for (const [l, k] of c) if (l !== L[f] && l >= 0 && k >= 2) lab[f] = l; } }
  for (const [k, L] of E) if (L.length === 2 && lab[L[0]] !== lab[L[1]]) m.S.add(k);
  return mergeTiny(m, Math.min(0.02, 0.18 / goal));
}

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
