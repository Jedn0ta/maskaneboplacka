// Výpočetní jádro: síť trojúhelníků, řezy, švy, díly. Nezávisí na prohlížeči.
// Síť = { P: Float64Array xyz, T: Uint32Array abc, S: Set klíčů hran (švy), sel: Uint8Array na plošku }

const K = 67108864; // 2^26
export const key = (a, b) => (a < b ? a * K + b : b * K + a);
export const unkey = (k) => [Math.floor(k / K), k % K];

export const makeMesh = (P, T) => ({
  P: Float64Array.from(P), T: Uint32Array.from(T), S: new Set(), H: new Set(), sel: new Uint8Array(T.length / 3),
});
export const cloneMesh = (m) => ({ P: m.P.slice(), T: m.T.slice(), S: new Set(m.S), H: new Set(m.H), sel: m.sel.slice(), sharp: m.sharp, mid: m.mid });

export function edgeMap(m) {
  const E = new Map(), T = m.T;
  for (let f = 0; f < T.length / 3; f++) for (let i = 0; i < 3; i++) {
    const k = key(T[3 * f + i], T[3 * f + (i + 1) % 3]);
    const e = E.get(k);
    if (e) e.push(f); else E.set(k, [f]);
  }
  return E;
}

export function faceData(m) {
  const { P, T } = m, n = T.length / 3;
  const N = new Float64Array(3 * n), A = new Float64Array(n), C = new Float64Array(3 * n);
  for (let f = 0; f < n; f++) {
    const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z);
    A[f] = l / 2;
    if (l > 0) { N[3 * f] = x / l; N[3 * f + 1] = y / l; N[3 * f + 2] = z / l; }
    for (let d = 0; d < 3; d++) C[3 * f + d] = (P[a + d] + P[b + d] + P[c + d]) / 3;
  }
  return { N, A, C };
}

export const dist = (P, a, b) => Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]);
const ndot = (N, f, g) => N[3 * f] * N[3 * g] + N[3 * f + 1] * N[3 * g + 1] + N[3 * f + 2] * N[3 * g + 2];

export function bbox(P) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { const d = i % 3; if (P[i] < lo[d]) lo[d] = P[i]; if (P[i] > hi[d]) hi[d] = P[i]; }
  return { lo, hi, size: hi.map((v, d) => v - lo[d]), mid: hi.map((v, d) => (v + lo[d]) / 2) };
}

// --- příprava -------------------------------------------------------------

export function weld(P, T, eps) {
  const n = P.length / 3, cell = eps * 2, next = [], Q = [], map = new Uint32Array(n), H = new Map(), C1 = 2097152, C2 = C1 * 1024;
  const lo = [Infinity, Infinity, Infinity]; for (let i = 0; i < P.length; i++) if (P[i] < lo[i % 3]) lo[i % 3] = P[i];
  const code = (x, y, z) => x * C2 + y * 1024 * 1.5 + z; // kolize nevadí, body se porovnají
  for (let i = 0; i < n; i++) {
    const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2], u = (x - lo[0]) / cell, v = (y - lo[1]) / cell, w = (z - lo[2]) / cell, fu = Math.floor(u), fv = Math.floor(v), fw = Math.floor(w);
    const du = u - fu < 0.5 ? -1 : 1, dv = v - fv < 0.5 ? -1 : 1, dw = w - fw < 0.5 ? -1 : 1; let hit = -1;
    for (let c = 0; c < 8 && hit < 0; c++) for (let j = H.get(code(fu + (c & 1 ? du : 0), fv + (c & 2 ? dv : 0), fw + (c & 4 ? dw : 0))) ?? -1; j >= 0; j = next[j]) if (Math.abs(Q[3 * j] - x) < eps && Math.abs(Q[3 * j + 1] - y) < eps && Math.abs(Q[3 * j + 2] - z) < eps) { hit = j; break; }
    if (hit < 0) { hit = Q.length / 3; Q.push(x, y, z); const k = code(fu, fv, fw); next.push(H.get(k) ?? -1); H.set(k, hit); }
    map[i] = hit;
  }
  const R = [], seen = new Map();
  for (let f = 0; f < T.length; f += 3) {
    const a = map[T[f]], b = map[T[f + 1]], c = map[T[f + 2]];
    if (a === b || b === c || a === c) continue;
    const x = Math.min(a, b, c), z = Math.max(a, b, c), y = a + b + c - x - z, k = x * K + y, L = seen.get(k);
    if (L === undefined) seen.set(k, z); else if (L === z || (typeof L === 'object' && L.includes(z))) continue; else if (typeof L === 'object') L.push(z); else seen.set(k, [L, z]);
    R.push(a, b, c);
  }
  return { P: Q, T: R };
}

// Každá hrana nejvýš dvě plošky a kolem každého bodu jeden vějíř. Slepené záhyby zmizí, sousedé se spárují podle směru plochy.
export function manifold(m) {
  const twin = new Map(), drop = new Set(); for (let f = 0; f < m.T.length / 3; f++) { const k = [m.T[3 * f], m.T[3 * f + 1], m.T[3 * f + 2]].sort((a, b) => a - b).join(); if (twin.has(k)) { drop.add(f); drop.add(twin.get(k)); twin.delete(k); } else twin.set(k, f); }
  if (drop.size) m = keepFaces(m, (f) => !drop.has(f)); const { P, T } = m, { N } = faceData(m), E = edgeMap(m), up = Int32Array.from({ length: T.length }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = (f, v) => { for (let j = 0; j < 3; j++) if (T[3 * f + j] === v) return 3 * f + j; }, way = (f, a, b) => T[3 * f + ((at(f, a) % 3) + 1) % 3] === b;
  for (const [k, L] of E) { const [a, b] = unkey(k), C = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const f = L[i], g = L[j]; C.push([N[3 * f] * N[3 * g] + N[3 * f + 1] * N[3 * g + 1] + N[3 * f + 2] * N[3 * g + 2] - (L.length > 2 && way(f, a, b) === way(g, a, b) ? 4 : 0), f, g]); } C.sort((x, y) => y[0] - x[0]); const done = new Set(); for (const [q, f, g] of C) { if (done.has(f) || done.has(g) || q < -2) continue; done.add(f); done.add(g); for (const v of [a, b]) up[find(at(f, v))] = find(at(g, v)); } }
  const first = new Map(), id = new Map(), Q = Array.from(P), R = new Uint32Array(T.length); for (let i = 0; i < T.length; i++) { const r = find(i), v = T[i]; let w = id.get(r); if (w === undefined) { if (first.has(v)) { w = Q.length / 3; Q.push(P[3 * v], P[3 * v + 1], P[3 * v + 2]); } else { w = v; first.set(v, r); } id.set(r, w); } R[i] = w; }
  return compact(makeMesh(Q, R));
}

// Zahodí odřezky menší než daný podíl plochy
export function dropCrumbs(m, frac = 0.003) {
  const { id, count } = components(m), { A } = faceData(m), a = new Float64Array(count); let t = 0;
  for (let f = 0; f < A.length; f++) { a[id[f]] += A[f]; t += A[f]; }
  return a.some((x) => x < t * frac) ? keepFaces(m, (f) => a[id[f]] >= t * frac) : m;
}

export function compact(m) {
  const map = new Int32Array(m.P.length / 3).fill(-1), P = [];
  const T = new Uint32Array(m.T.length);
  for (let i = 0; i < T.length; i++) {
    const v = m.T[i];
    if (map[v] < 0) { map[v] = P.length / 3; P.push(m.P[3 * v], m.P[3 * v + 1], m.P[3 * v + 2]); }
    T[i] = map[v];
  }
  const conv = (X) => { const S = new Set(); for (const k of X || []) { const [a, b] = unkey(k); if (map[a] >= 0 && map[b] >= 0) S.add(key(map[a], map[b])); } return S; };
  const r = { P: Float64Array.from(P), T, S: conv(m.S), H: conv(m.H), sel: m.sel.slice() };
  // šev, který zůstal bez plošky, nemá smysl držet
  const E = edgeMap(r);
  for (const X of [r.S, r.H]) for (const k of X) if (!E.has(k)) X.delete(k);
  r.map = map;
  return r;
}

export function keepFaces(m, keep) {
  const T = [], sel = [];
  for (let f = 0; f < m.T.length / 3; f++) if (keep(f)) { T.push(m.T[3 * f], m.T[3 * f + 1], m.T[3 * f + 2]); sel.push(m.sel[f]); }
  return compact({ P: m.P, T: Uint32Array.from(T), S: m.S, H: m.H, sel: Uint8Array.from(sel) });
}

export function components(m, E = edgeMap(m), wall = null) {
  const n = m.T.length / 3, id = new Int32Array(n).fill(-1); let c = 0; const q = [];
  for (let s = 0; s < n; s++) {
    if (id[s] >= 0) continue;
    id[s] = c; q.push(s);
    while (q.length) {
      const f = q.pop();
      for (let i = 0; i < 3; i++) {
        const k = key(m.T[3 * f + i], m.T[3 * f + (i + 1) % 3]);
        if (wall && wall.has(k)) continue;
        for (const g of E.get(k)) if (id[g] < 0) { id[g] = c; q.push(g); }
      }
    }
    c++;
  }
  return { id, count: c };
}

// Sjednotí směr plošek; uzavřené kusy otočí ven.
export function orient(m) {
  const E = edgeMap(m), n = m.T.length / 3, T = m.T, seen = new Uint8Array(n);
  for (let s = 0; s < n; s++) {
    if (seen[s]) continue;
    const q = [s], part = []; seen[s] = 1;
    while (q.length) {
      const f = q.pop(); part.push(f);
      for (let i = 0; i < 3; i++) {
        const a = T[3 * f + i], b = T[3 * f + (i + 1) % 3], L = E.get(key(a, b));
        if (L.length !== 2) continue;
        const g = L[0] === f ? L[1] : L[0];
        if (seen[g]) continue;
        seen[g] = 1;
        for (let j = 0; j < 3; j++) if (T[3 * g + j] === a && T[3 * g + (j + 1) % 3] === b) { const t = T[3 * g + 1]; T[3 * g + 1] = T[3 * g + 2]; T[3 * g + 2] = t; break; }
        q.push(g);
      }
    }
    // objem vůči středu kusu: záporný znamená, že plošky koukají dovnitř (platí i pro otevřenou masku)
    {
      const P = m.P, c = [0, 0, 0]; let v = 0;
      for (const f of part) for (let i = 0; i < 3; i++) for (let d = 0; d < 3; d++) c[d] += P[3 * T[3 * f + i] + d] / part.length / 3;
      for (const f of part) { const [x, y, z] = [0, 1, 2].map((i) => [0, 1, 2].map((d) => P[3 * T[3 * f + i] + d] - c[d])); v += x[0] * (y[1] * z[2] - y[2] * z[1]) - x[1] * (y[0] * z[2] - y[2] * z[0]) + x[2] * (y[0] * z[1] - y[1] * z[0]); }
      // skoro plochý plát nemá jasný vnitřek, ten se otočí čelem dopředu
      let area = 0, nz = 0; for (const f of part) { const [x, y, z] = [0, 1, 2].map((i) => [0, 1, 2].map((d) => P[3 * T[3 * f + i] + d])), u = y.map((q, d) => q - x[d]), w = z.map((q, d) => q - x[d]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; area += Math.hypot(...n); nz += n[2]; } if (Math.abs(v) < 0.12 * area ** 1.5 && Math.abs(nz) > 0.45 * area) v = nz;
      if (v < 0) for (const f of part) { const t = T[3 * f + 1]; T[3 * f + 1] = T[3 * f + 2]; T[3 * f + 2] = t; }
    }
  }
  return m;
}

export function smooth(m, iter) {
  if (!iter) return m;
  const n = m.P.length / 3, E = edgeMap(m), nb = Array.from({ length: n }, () => []), bd = new Uint8Array(n);
  for (const [k, L] of E) { const [a, b] = unkey(k); if (L.length === 1) { bd[a] = bd[b] = 1; } }
  for (const [k, L] of E) { const [a, b] = unkey(k); if (!bd[a] || L.length === 1) nb[a].push(b); if (!bd[b] || L.length === 1) nb[b].push(a); }
  for (let it = 0; it < iter; it++) for (const w of [0.5, -0.52]) {
    const Q = m.P.slice();
    for (let v = 0; v < n; v++) {
      const L = nb[v]; if (!L.length) continue;
      for (let d = 0; d < 3; d++) { let s = 0; for (const u of L) s += m.P[3 * u + d]; Q[3 * v + d] += w * (s / L.length - m.P[3 * v + d]); }
    }
    m.P = Q;
  }
  return m;
}

// --- dělení hran ----------------------------------------------------------

// splits: Map klíč hrany -> [x,y,z]. Vrací novou síť, parent = původní ploška, vnew = Map klíč -> nový vrchol.
export function splitEdges(m, splits) {
  const P = Array.from(m.P), T = [], sel = [], parent = [], vnew = new Map();
  const S = new Set(m.S), H = new Set(m.H);
  for (const [k, p] of splits) {
    const v = P.length / 3; P.push(p[0], p[1], p[2]); vnew.set(k, v);
    for (const X of [S, H]) if (X.has(k)) { const [a, b] = unkey(k); X.delete(k); X.add(key(a, v)); X.add(key(v, b)); }
  }
  const D = (a, b) => Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]);
  for (let f = 0; f < m.T.length / 3; f++) {
    const v = [m.T[3 * f], m.T[3 * f + 1], m.T[3 * f + 2]];
    const e = [0, 1, 2].map((i) => { const r = vnew.get(key(v[i], v[(i + 1) % 3])); return r === undefined ? -1 : r; });
    const c = e.filter((x) => x >= 0).length, out = [];
    if (!c) out.push(v);
    else if (c === 1) {
      const i = e.findIndex((x) => x >= 0), a = v[i], b = v[(i + 1) % 3], o = v[(i + 2) % 3];
      out.push([a, e[i], o], [e[i], b, o]);
    } else if (c === 2) {
      const i = e.findIndex((x) => x < 0); // nedělená hrana a-b, dělené b-o a o-a
      const a = v[i], b = v[(i + 1) % 3], o = v[(i + 2) % 3], x = e[(i + 1) % 3], y = e[(i + 2) % 3];
      out.push([x, o, y]);
      if (D(a, x) < D(b, y)) out.push([a, b, x], [a, x, y]); else out.push([a, b, y], [b, x, y]);
    } else out.push([v[0], e[0], e[2]], [e[0], v[1], e[1]], [e[2], e[1], v[2]], [e[0], e[1], e[2]]);
    for (const t of out) { T.push(t[0], t[1], t[2]); sel.push(m.sel[f]); parent.push(f); }
  }
  return { P: Float64Array.from(P), T: Uint32Array.from(T), S, H, sel: Uint8Array.from(sel), parent, vnew };
}

const strip = (m) => ({ P: m.P, T: m.T, S: m.S, H: m.H || new Set(), sel: m.sel });

export function splitLong(m, L, cap = 120000) {
  for (let it = 0; it < 14; it++) {
    const s = new Map(), P = m.P;
    for (const k of edgeMap(m).keys()) {
      const [a, b] = unkey(k);
      if (dist(P, a, b) > L * 1.35) s.set(k, [0, 1, 2].map((d) => (P[3 * a + d] + P[3 * b + d]) / 2));
    }
    if (!s.size || m.T.length / 3 + 2 * s.size > cap) break;
    m = strip(splitEdges(m, s));
  }
  return m;
}

const minAngle = (P, a, b, c) => {
  const x = dist(P, b, c), y = dist(P, a, c), z = dist(P, a, b), s = (u, v, w) => Math.acos(Math.max(-1, Math.min(1, (v * v + w * w - u * u) / (2 * v * w || 1))));
  return Math.min(s(x, y, z), s(y, x, z), s(z, x, y));
};
const triN = (P, a, b, c) => {
  const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2], vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
};
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Převrátí nevhodné hrany (jen v téměř rovné ploše, nikdy šev ani okraj).
export function flipEdges(m, maxDeg = 10) {
  const E = edgeMap(m), { P, T } = m, cs = Math.cos(maxDeg * Math.PI / 180);
  const opp = (f, a, b) => { for (let i = 0; i < 3; i++) { const v = T[3 * f + i]; if (v !== a && v !== b) return v; } return -1; };
  const rep = (k, f, g) => { const L = E.get(k); const i = L.indexOf(f); if (i >= 0) L[i] = g; };
  let cnt = 0;
  for (const k of [...E.keys()]) {
    const L = E.get(k);
    if (!L || L.length !== 2 || m.S.has(k) || m.sel[L[0]] !== m.sel[L[1]]) continue;
    let [a, b] = unkey(k); const [f, g] = L;
    // ploška f má hranu a->b
    let ok = false; for (let i = 0; i < 3; i++) if (T[3 * f + i] === a && T[3 * f + (i + 1) % 3] === b) ok = true;
    if (!ok) { const t = a; a = b; b = t; }
    const c = opp(f, a, b), d = opp(g, a, b);
    if (c < 0 || d < 0 || c === d || E.has(key(c, d))) continue;
    const n0 = triN(P, a, b, c), n1 = triN(P, b, a, d);
    if (dot3(n0, n1) < cs) continue;
    const n2 = triN(P, c, a, d), n3 = triN(P, c, d, b);
    if (dot3(n2, n0) < 0.95 * cs || dot3(n3, n0) < 0.95 * cs) continue;
    if (Math.min(minAngle(P, c, a, d), minAngle(P, c, d, b)) <= Math.min(minAngle(P, a, b, c), minAngle(P, b, a, d)) * 1.05) continue;
    T.set([c, a, d], 3 * f); T.set([c, d, b], 3 * g);
    E.delete(k); E.set(key(c, d), [f, g]);
    rep(key(b, c), f, g); rep(key(a, d), g, f);
    cnt++;
  }
  return cnt;
}

// Tenké trojúhelníky nemají spolehlivý směr a po vyklenutí by dělaly záhyby: otočí se hrana, stáhne krátká hrana, nebo se okrajová tříska vynechá.
// fixed(v): bod, který se nesmí posunout (osa souměrnosti)
export function trimNeedles(m, frac = 0.07, fixed = () => false) {
  let { P, T } = m; P = Float64Array.from(P); const at = (v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]], height = (a, b, c) => { const n = cross3(sub3(at(b), at(a)), sub3(at(c), at(a))), l = Math.max(dist(P, a, b), dist(P, b, c), dist(P, c, a)); return l ? Math.hypot(...n) / l : 0; };
  for (let it = 0; it < 60; it++) {
    const q = { P, T, S: new Set(), H: new Set(), sel: new Uint8Array(T.length / 3) }; if (it < 3) flipEdges(q, 14); const E = edgeMap(q); let avg = 0; for (const k of E.keys()) avg += dist(P, ...unkey(k)) / E.size; const rim = new Set(); for (const [k, L] of E) if (L.length !== 2) for (const v of unkey(k)) rim.add(v);
    let hit = false; const order = Array.from({ length: T.length / 3 }, (_, f) => [height(T[3 * f], T[3 * f + 1], T[3 * f + 2]), f]).filter((x) => x[0] < frac * avg).sort((x, y) => x[0] - y[0]);
    for (const [, f] of order) {
      const V = [0, 1, 2].map((j) => T[3 * f + j]), es = [0, 1, 2].map((j) => [V[j], V[(j + 1) % 3], V[(j + 2) % 3]]).map(([a, b, c]) => ({ a, b, c, l: dist(P, a, b) })).sort((x, y) => x.l - y.l), s = es[0], g = es[2];
      if (s.l < 0.3 * g.l) { // jehla: krátká hrana se stáhne do jednoho bodu
        let { a, b } = s; const w = (v) => (fixed(v) ? 4 : 0) + (rim.has(v) ? 2 : 0); if (w(b) > w(a)) [a, b] = [b, a]; if (w(a) && w(a) === w(b) && E.get(key(a, b)).length === 2) continue; const R = []; for (let i = 0; i < T.length; i += 3) { const t = [T[i], T[i + 1], T[i + 2]].map((v) => (v === b ? a : v)); if (new Set(t).size === 3) R.push(...t); } const bad = [...edgeMap({ T: Uint32Array.from(R) }).values()].some((L) => L.length > 2); if (bad) continue; T = Uint32Array.from(R); hit = true; break;
      }
      const L = E.get(key(g.a, g.b)); if (L.length === 1) { if (rim.has(g.c) || (fixed(g.a) && fixed(g.b))) continue; T = Uint32Array.from(Array.from(T).filter((_, i) => ((i / 3) | 0) !== f)); hit = true; break; } // tříska na okraji
      if (L.length !== 2) continue; const h = L[0] === f ? L[1] : L[0], d = [0, 1, 2].map((j) => T[3 * h + j]).find((v) => v !== g.a && v !== g.b); if (d === undefined || E.has(key(g.c, d))) continue; if (Math.min(height(g.a, d, g.c), height(d, g.b, g.c)) <= height(g.a, g.b, g.c) * 1.3) continue; const N = T.slice(); N.set([g.a, d, g.c], 3 * f); N.set([d, g.b, g.c], 3 * h); T = N; hit = true; break;
    }
    if (!hit && it >= 3) break;
  }
  return compact(makeMesh(P, T));
}
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function vertexFaces(m) {
  const n = m.P.length / 3, st = new Uint32Array(n + 1);
  for (const v of m.T) st[v + 1]++;
  for (let i = 0; i < n; i++) st[i + 1] += st[i];
  const at = st.slice(), L = new Uint32Array(m.T.length);
  for (let i = 0; i < m.T.length; i++) L[at[m.T[i]]++] = (i / 3) | 0;
  return { st, L };
}

// Posun vrcholů po povrchu. target(v) vrací cílový bod nebo null; project(p) ho vrátí na povrch.
function moveVertices(m, verts, target, project) {
  const { P, T } = m, vf = m._vf || (m._vf = vertexFaces(m));
  for (const v of verts) {
    const t = target(v); if (!t) continue;
    const nb = []; for (let i = vf.st[v]; i < vf.st[v + 1]; i++) nb.push(vf.L[i]);
    const before = nb.map((f) => triN(P, T[3 * f], T[3 * f + 1], T[3 * f + 2]));
    const old = [P[3 * v], P[3 * v + 1], P[3 * v + 2]];
    // jen v tečné rovině
    const n = [0, 0, 0]; before.forEach((q) => { for (let d = 0; d < 3; d++) n[d] += q[d]; });
    const l = Math.hypot(...n) || 1, mv = [t[0] - old[0], t[1] - old[1], t[2] - old[2]], h = (mv[0] * n[0] + mv[1] * n[1] + mv[2] * n[2]) / (l * l);
    let p = old.map((o, d) => o + mv[d] - h * n[d]);
    if (project) p = project(p);
    for (let s = 0; s < 3; s++) {
      for (let d = 0; d < 3; d++) P[3 * v + d] = p[d];
      if (nb.every((f, i) => dot3(triN(P, T[3 * f], T[3 * f + 1], T[3 * f + 2]), before[i]) > 0.6 && minAngle(P, T[3 * f], T[3 * f + 1], T[3 * f + 2]) > 0.06)) break;
      p = p.map((x, d) => (x + old[d]) / 2);
      if (s === 2) for (let d = 0; d < 3; d++) P[3 * v + d] = old[d];
    }
  }
}

export function creases(m, E, deg) {
  const { N } = faceData(m), c = Math.cos(deg * Math.PI / 180), out = new Set();
  for (const [k, L] of E) if (L.length !== 2 || ndot(N, L[0], L[1]) < c) out.add(k);
  return out;
}

export function relaxInterior(m, iter, project, only = null) {
  const E = edgeMap(m), n = m.P.length / 3, fix = new Uint8Array(n), nb = Array.from({ length: n }, () => []);
  const cr = creases(m, E, 22);
  for (const [k, L] of E) {
    const [a, b] = unkey(k); nb[a].push(b); nb[b].push(a);
    if (cr.has(k) || m.S.has(k) || (L.length === 2 && m.sel[L[0]] !== m.sel[L[1]])) fix[a] = fix[b] = 1;
  }
  const V = []; for (let v = 0; v < n; v++) if (!fix[v] && (!only || only.has(v))) V.push(v);
  for (let i = 0; i < iter; i++) moveVertices(m, V, (v) => {
    const s = [0, 0, 0]; for (const u of nb[v]) for (let d = 0; d < 3; d++) s[d] += m.P[3 * u + d];
    return s.map((x, d) => m.P[3 * v + d] + 0.6 * (x / nb[v].length - m.P[3 * v + d]));
  }, project);
  delete m._vf;
}

export function seamGraph(S) {
  const g = new Map();
  for (const k of S) { const [a, b] = unkey(k); (g.get(a) || g.set(a, []).get(a)).push(b); (g.get(b) || g.set(b, []).get(b)).push(a); }
  return g;
}

// Vyhladí zubaté švy: vrcholy švu klouzou po povrchu, uzly a okraje zůstanou.
export function relaxSeams(m, iter, project, only = null, hold = 35) {
  const E = edgeMap(m), g = seamGraph(m.S), bd = new Set(), cr = creases(m, E, hold), onCrease = new Map();
  for (const [k, L] of E) if (L.length !== 2) { const [a, b] = unkey(k); bd.add(a); bd.add(b); }
  for (const k of cr) { const [a, b] = unkey(k); for (const v of [a, b]) onCrease.set(v, (onCrease.get(v) || 0) + 1); }
  const V = [], near = new Set();
  for (const [v, L] of g) {
    if (only && !only.has(v)) continue;
    if (L.length !== 2 || bd.has(v)) continue;
    // vrchol na ostré hraně se smí posouvat jen podél ní
    const along = cr.has(key(v, L[0])) && cr.has(key(v, L[1]));
    if (onCrease.has(v) && !along) continue;
    V.push(v);
  }
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < Math.ceil(iter / 3); i++) moveVertices(m, V, (v) => {
      const [a, b] = g.get(v);
      return [0, 1, 2].map((d) => 0.4 * m.P[3 * v + d] + 0.3 * (m.P[3 * a + d] + m.P[3 * b + d]));
    }, project);
    if (!near.size) { const s = new Set(V); for (let f = 0; f < m.T.length / 3; f++) { const t = [0, 1, 2].map((i) => m.T[3 * f + i]); if (t.some((v) => s.has(v))) t.forEach((v) => near.add(v)); } }
    relaxInterior(m, 2, project, near);
  }
  delete m._vf;
}

export function refine(m, L, project) {
  m = splitLong(m, L);
  for (let i = 0; i < 3; i++) { flipEdges(m); relaxInterior(m, 2, project); }
  flipEdges(m);
  return m;
}

// --- řez podle pole -------------------------------------------------------

// Vloží do sítě čáru, kde je pole nulové. field(v) na vrchol, attrs = pole hodnot, které se mají dopočítat pro nové vrcholy.
// mask(f): jen v těchto ploškách; mark: označit čáru jako šev.
export function cutByField(m, F, { mask = null, mark = true, attrs = [], still = false, SN = 0.14 } = {}) {
  const E = edgeMap(m), f = Float64Array.from(F), P = m.P, zero = new Set();
  const ok = (L) => !mask || L.some((x) => mask(x));
  const held = new Set();
  for (const [k, L] of E) if (L.length !== 2 || m.S.has(k)) { const [a, b] = unkey(k); held.add(a); held.add(b); }
  const snap = new Map();
  for (const [k, L] of E) {
    if (!ok(L)) continue;
    const [a, b] = unkey(k), x = f[a], y = f[b];
    if (x === 0) zero.add(a); if (y === 0) zero.add(b);
    if (x * y >= 0) continue;
    const t = x / (x - y);
    const put = (v, w, s) => { const o = snap.get(v); if (!o || s < o.s) snap.set(v, { w, s }); };
    if (t < SN) put(a, b, t); else if (t > 1 - SN) put(b, a, 1 - t);
  }
  const Q = m.P.slice();
  for (const [v, { w, s }] of snap) {
    zero.add(v); f[v] = 0;
    if (!still && !held.has(v)) { for (let d = 0; d < 3; d++) Q[3 * v + d] = P[3 * v + d] + s * (P[3 * w + d] - P[3 * v + d]); for (const A of attrs) A[v] += s * (A[w] - A[v]); }
  }
  m = { P: Q, T: m.T, S: m.S, H: m.H, sel: m.sel };
  const splits = new Map(), par = [];
  for (const [k, L] of E) {
    if (!ok(L)) continue;
    const [a, b] = unkey(k), x = f[a], y = f[b];
    if (x * y >= 0) continue;
    const t = x / (x - y);
    splits.set(k, [0, 1, 2].map((d) => Q[3 * a + d] + t * (Q[3 * b + d] - Q[3 * a + d]))); par.push([a, b, t]);
  }
  const old = m.P.length / 3, r = splitEdges(m, splits);
  for (const A of attrs) par.forEach(([a, b, t]) => A.push(A[a] + t * (A[b] - A[a])));
  const on = new Set(zero); for (const v of r.vnew.values()) on.add(v);
  const line = new Set();
  for (let t = 0; t < r.T.length / 3; t++) {
    if (mask && !mask(r.parent[t])) continue;
    const v = [0, 1, 2].map((i) => r.T[3 * t + i]); if (v.every((x) => on.has(x))) continue;
    for (let i = 0; i < 3; i++) { const a = v[i], b = v[(i + 1) % 3]; if (on.has(a) && on.has(b)) line.add(key(a, b)); }
  }
  const out = strip(r);
  if (mark) for (const k of line) out.S.add(k);
  out.line = line; out.parent = r.parent;
  out.f = new Float64Array(out.P.length / 3); out.f.set(f); // nové vrcholy = 0
  out.oldCount = old;
  return out;
}

// --- cesty ----------------------------------------------------------------

class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(k, v) { let i = this.k.length; this.k.push(k); this.v.push(v); while (i) { const p = (i - 1) >> 1; if (this.k[p] <= k) break; this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p; } this.k[i] = k; this.v[i] = v; }
  pop() {
    const r = this.v[0]; this.last = this.k[0]; const k = this.k.pop(), v = this.v.pop(), n = this.k.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && this.k[c + 1] < this.k[c]) c++; if (this.k[c] >= k) break; this.k[i] = this.k[c]; this.v[i] = this.v[c]; i = c; } this.k[i] = k; this.v[i] = v; }
    return r;
  }
}
export { Heap };

export function pathGraph(m, follow = 0) {
  const n = m.P.length / 3, E = edgeMap(m), { N } = faceData(m), nb = Array.from({ length: n }, () => []);
  for (const [k, L] of E) {
    const [a, b] = unkey(k); let c = 0;
    if (L.length === 2) c = Math.min(1, Math.acos(Math.max(-1, Math.min(1, ndot(N, L[0], L[1])))) / 0.6);
    const len = dist(m.P, a, b), w = len * (m.S.has(k) ? 0.75 : 1) / (1 + 4 * follow * c);
    nb[a].push([b, w, len]); nb[b].push([a, w, len]);
  }
  return nb;
}

// Nejkratší vzdálenosti od množiny; skončí u cíle nebo na limitu.
export function dijkstra(nb, src, { to = null, limit = Infinity } = {}) {
  const D = new Float64Array(nb.length).fill(Infinity), prev = new Int32Array(nb.length).fill(-1), h = new Heap();
  for (const s of src) { D[s] = 0; h.push(0, s); }
  let end = -1;
  while (h.size) {
    const v = h.pop(), d = h.last; if (d > D[v]) continue; if (d > limit) break;
    if (to && (to.has ? to.has(v) : to === v)) { end = v; break; }
    for (const [u, w] of nb[v]) if (d + w < D[u]) { D[u] = d + w; prev[u] = v; h.push(d + w, u); }
  }
  return { D, prev, end };
}
export function pathTo(prev, v) { const p = [v]; while (prev[v] >= 0) p.push(v = prev[v]); return p.reverse(); }

// Posloupnost vrcholů -> cesta po hranách bez smyček
export function route(nb, pts) {
  let out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i] === out[out.length - 1]) continue;
    const r = dijkstra(nb, [out[out.length - 1]], { to: new Set([pts[i]]) });
    if (r.end < 0) continue;
    out.push(...pathTo(r.prev, r.end).slice(1));
  }
  const at = new Map(), res = [], closed = out.length > 3 && out[0] === out[out.length - 1];
  if (closed) out.pop();
  for (const v of out) { if (at.has(v)) { const i = at.get(v); while (res.length > i + 1) at.delete(res.pop()); } else { at.set(v, res.length); res.push(v); } }
  if (closed && res.length > 2) res.push(res[0]);
  return res;
}
export function addPath(m, path) { for (let i = 1; i < path.length; i++) m.S.add(key(path[i - 1], path[i])); }

// Úsek švu mezi uzly, ke kterému patří hrana k
export function seamChain(m, k) {
  const g = seamGraph(m.S), E = edgeMap(m), bd = new Set();
  for (const [e, L] of E) if (L.length !== 2) { const [a, b] = unkey(e); bd.add(a); bd.add(b); }
  const out = new Set([k]), [a, b] = unkey(k);
  for (let [p, v] of [[a, b], [b, a]]) for (;;) {
    const L = g.get(v); if (!L || L.length !== 2 || bd.has(v)) break;
    const u = L[0] === p ? L[1] : L[0], e = key(u, v); if (out.has(e)) break;
    out.add(e); p = v; v = u;
  }
  return out;
}

// Švy jako lomené čáry (pro kreslení a značky)
export function seamLines(S, stop = new Set()) {
  const g = seamGraph(S), done = new Set(), out = [];
  const walk = (a, b) => { const p = [a, b]; done.add(key(a, b)); let u = a, v = b; for (;;) { const L = g.get(v); if (L.length !== 2 || stop.has(v)) break; const w = L[0] === u ? L[1] : L[0]; if (done.has(key(v, w))) break; done.add(key(v, w)); p.push(w); u = v; v = w; } return p; };
  for (const [v, L] of g) if (L.length !== 2 || stop.has(v)) for (const u of L) if (!done.has(key(v, u))) out.push(walk(v, u));
  for (const [v, L] of g) for (const u of L) if (!done.has(key(v, u))) out.push(walk(v, u));
  return out;
}

// Místa, kde k průběžné hraně dílu přijde spoj dvou jeho sousedů: [bod, předchozí a další bod průběžné hrany].
// Roh dílu je značka sám o sobě, na rovné hraně ale bez čárky není poznat, kam spoj patří.
export function meets(m, P = m.P, stop = new Set(), turn = 0.9) {
  const g = seamGraph(m.S), at = new Map(), out = []; for (const [v, L] of g) if (L.length > 2 && !stop.has(v)) at.set(v, []); if (!at.size) return out;
  for (let i = 0; i < m.T.length; i += 3) for (let j = 0; j < 3; j++) at.get(m.T[i + j])?.push([m.T[i + (j + 1) % 3], m.T[i + (j + 2) % 3]]);
  const far = (v, a) => { let u = v, q = a; const l = dist(P, v, a); for (let i = 0, s = l; i < 2 && s < 2.5 * l; i++) { const L = g.get(q); if (!L || L.length !== 2) break; const n = L[0] === u ? L[1] : L[0]; u = q; q = n; s += dist(P, u, q); } return q; };
  for (const [v, F] of at) { const next = new Map(F), wall = new Set(g.get(v)); for (const a of wall) { let b = a, n = 0, k = 0; do { const c = next.get(b); if (c === undefined) break; let x = 0, y = 0, z = 0; for (let d = 0; d < 3; d++) { const p = P[3 * b + d] - P[3 * v + d], q = P[3 * c + d] - P[3 * v + d]; x += p * q; y += p * p; z += q * q; } n += Math.acos(Math.max(-1, Math.min(1, x / Math.sqrt(y * z || 1)))); b = c; } while (!wall.has(b) && ++k < 60); if (wall.has(b) && b !== a && n > Math.PI - turn) out.push([v, far(v, a), far(v, b)]); } }
  return out;
}

// --- díly -----------------------------------------------------------------

export function pieces(m) {
  const E = edgeMap(m), wall = new Set(m.S);
  for (const [k, L] of E) if (L.length > 2) wall.add(k);
  const { id, count } = components(m, E, wall), { A, C } = faceData(m), n = m.T.length / 3;
  const info = Array.from({ length: count }, (_, i) => ({ id: i, area: 0, c: [0, 0, 0], nb: new Map(), faces: 0, open: 0, E2: 0, V2: 0 }));
  for (let f = 0; f < n; f++) { const p = info[id[f]]; p.area += A[f]; p.faces++; for (let d = 0; d < 3; d++) p.c[d] += A[f] * C[3 * f + d]; }
  for (const p of info) p.c = p.c.map((x) => x / (p.area || 1));
  const dangling = new Set();
  for (const [k, L] of E) {
    const [a, b] = unkey(k), l = dist(m.P, a, b), w = wall.has(k);
    if (L.length === 1) info[id[L[0]]].open += l;
    if (!w || L.length < 2) continue;
    const s = new Set(L.map((f) => id[f]));
    if (s.size < 2) continue;
    for (const x of s) for (const y of s) if (x !== y) info[x].nb.set(y, (info[x].nb.get(y) || 0) + l);
  }
  // volné konce: odloupávat od vrcholů, kde šev nikam nepokračuje
  const g = new Map(), bd = new Set(); for (const [k, L] of E) if (L.length !== 2) { const [a, b] = unkey(k); bd.add(a); bd.add(b); }
  for (const k of m.S) { const [a, b] = unkey(k); (g.get(a) || g.set(a, new Set()).get(a)).add(b); (g.get(b) || g.set(b, new Set()).get(b)).add(a); }
  const ends = [...g].filter(([v, x]) => x.size === 1 && !bd.has(v)).map(([v]) => v);
  while (ends.length) { const v = ends.pop(), x = g.get(v); if (x.size !== 1 || bd.has(v)) continue; const u = [...x][0]; x.delete(u); g.get(u).delete(v); dangling.add(key(u, v)); if (g.get(u).size === 1) ends.push(u); }
  // nedokončený šev díl nerozděluje, takže se do tvaru dílu nepočítá
  for (const k of dangling) wall.delete(k);
  for (const [k, L] of E) if (wall.has(k) || L.length === 1) for (const f of L) info[id[f]].E2++; else info[id[L[0]]].E2++;
  // vějíře plošek kolem vrcholů (vrcholy po rozstřižení podle švů)
  const vf = vertexFaces(m);
  for (let v = 0; v < m.P.length / 3; v++) {
    const F = []; for (let i = vf.st[v]; i < vf.st[v + 1]; i++) F.push(vf.L[i]);
    const root = new Map(F.map((f) => [f, f])), find = (f) => { while (root.get(f) !== f) f = root.get(f); return f; };
    for (const f of F) for (let i = 0; i < 3; i++) {
      const a = m.T[3 * f + i], b = m.T[3 * f + (i + 1) % 3]; if (a !== v && b !== v) continue;
      const k = key(a, b); if (wall.has(k)) continue;
      for (const g of E.get(k)) if (g !== f) { const x = find(f), y = find(g); if (x !== y) root.set(x, y); }
    }
    for (const f of F) if (find(f) === f) info[id[f]].V2++;
  }
  for (const p of info) p.chi = p.V2 - p.E2 + p.faces; // 1 = kus, který jde rozprostřít; 2 = uzavřený; 0 a míň = trubka nebo otvor
  return { id, info, dangling };
}

// Spojí drobné kousky s největším sousedem.
export function mergeTiny(m, minFrac) {
  for (let it = 0; it < 12; it++) {
    const { id, info } = pieces(m), tot = info.reduce((s, p) => s + p.area, 0), to = new Map();
    for (const p of [...info].sort((a, b) => a.area - b.area)) {
      if (p.area >= tot * minFrac || !p.nb.size || [...to.values()].includes(p.id)) continue;
      to.set(p.id, [...p.nb].sort((a, b) => b[1] - a[1])[0][0]);
    }
    if (!to.size) break;
    const E = edgeMap(m);
    for (const k of m.S) { const L = E.get(k); if (L && L.length === 2) { const a = id[L[0]], b = id[L[1]]; if (to.get(a) === b || to.get(b) === a) m.S.delete(k); } }
  }
  return m;
}
export function dropDangling(m) { for (const k of pieces(m).dangling) m.S.delete(k); return m; }
export function boundaryLoops(m) {
  const B = new Set(); for (const [k, L] of edgeMap(m)) if (L.length === 1) B.add(k);
  return seamLines(B).map((p) => ({ v: p, len: p.slice(1).reduce((s, v, i) => s + dist(m.P, p[i], v), 0) })).sort((a, b) => b.len - a.len);
}
