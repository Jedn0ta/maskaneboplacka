// Kostra (stovky trojúhelníků) ze zdrojového modelu a jemný povrch odvozený z kostry
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { makeMesh, compact, orient, smooth, edgeMap, unkey, key, faceData, splitEdges, dist, cutByField, keepFaces, boundaryLoops, vertexFaces, manifold, dropCrumbs, trimNeedles } from './mesh.js';

// Sjednotí zdroj: směr plošek, rozumný počet trojúhelníků
export async function cleanSource(P, T, limit = 45000) {
  await MeshoptSimplifier.ready; let m = orient(makeMesh(P, T));
  if (m.T.length / 3 > limit) { const [ix] = MeshoptSimplifier.simplify(m.T, Float32Array.from(m.P), 3, limit * 3, 1, []); m = orient(compact(makeMesh(m.P, ix))); }
  return { P: m.P, T: m.T };
}

// Jedna půlka podle roviny souměrnosti
export function halve(m, sym) {
  const f = new Float64Array(m.P.length / 3); for (let v = 0; v < f.length; v++) f[v] = m.P[3 * v + sym.axis] - sym.at;
  const r = cutByField(m, f, { mark: false }); for (let v = 0; v < r.f.length; v++) if (r.f[v] === 0) r.P[3 * v + sym.axis] = sym.at; // i body spojů, které řez nechal kousek vedle
  const h = keepFaces(r, (t) => r.f[r.T[3 * t]] + r.f[r.T[3 * t + 1]] + r.f[r.T[3 * t + 2]] > 0);
  const size = Math.sqrt(faceData(h).A.reduce((a, b) => a + b, 0)); for (const l of boundaryLoops(h)) for (const v of l.v) if (Math.abs(h.P[3 * v + sym.axis] - sym.at) < size * 0.006) h.P[3 * v + sym.axis] = sym.at;
  h.sel.fill(0); return h;
}
export const onPlane = (m, v, sym) => !!sym && Math.abs(m.P[3 * v + sym.axis] - sym.at) < 1e-6;
// Doplní druhou půlku a svaří ji uprostřed
export function unhalve(m, sym) {
  const n = m.P.length / 3, P = [...m.P], T = [...m.T], map = new Int32Array(n), bd = new Set(); for (const [k, L] of edgeMap(m)) if (L.length === 1) for (const v of unkey(k)) bd.add(v);
  for (let v = 0; v < n; v++) { if (bd.has(v) && onPlane(m, v, sym)) { map[v] = v; continue; } map[v] = P.length / 3; for (let d = 0; d < 3; d++) P.push(d === sym.axis ? 2 * sym.at - m.P[3 * v + d] : m.P[3 * v + d]); }
  for (let f = 0; f < m.T.length; f += 3) T.push(map[m.T[f]], map[m.T[f + 2]], map[m.T[f + 1]]);
  const r = makeMesh(P, T); for (const [A, B] of [[m.S, r.S], [m.H, r.H]]) for (const k of A) { const [a, b] = unkey(k); B.add(k); B.add(key(map[a], map[b])); }
  if (m.S.size) for (const [k, L] of edgeMap(m)) { const [a, b] = unkey(k); if (L.length === 1 && map[a] === a && map[b] === b) r.S.add(k); } return r;
}

// count: cílový počet trojúhelníků celé kostry
export async function makeCage(src, { count = 400, smoothing = 0, sym = null, exact = false } = {}) {
  await MeshoptSimplifier.ready; let m = orient(smooth(makeMesh(src.P, src.T), smoothing)); if (sym) { m = halve(m, sym); count = Math.round(count / 2); }
  // model z rovných ploch: sloučí se jen to, co leží v jedné rovině
  if (m.T.length / 3 > count || exact) {
    const n = m.P.length / 3, lock = new Uint8Array(n);
    if (sym) { const nb = new Map(); for (const [k, L] of edgeMap(m)) if (L.length === 1) { const [a, b] = unkey(k); (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a); } for (const [v, L] of nb) if (onPlane(m, v, sym) && L.some((u) => !onPlane(m, u, sym))) lock[v] = 1; }
    const run = (c, err = 1) => { const [ix] = MeshoptSimplifier.simplifyWithAttributes(m.T, Float32Array.from(m.P), 3, new Float32Array(n), 1, [0], lock, Math.max(4, c) * 3, err, []); return ix; };
    let ix = exact ? run(4, 0.0015) : null; if (!ix || ix.length / 3 > count * 1.25) ix = run(count); if (ix.length >= 12) m = compact(makeMesh(m.P, ix));
  }
  m = manifold(m); return orient(dropCrumbs(manifold(trimNeedles(m, 0.07, (v) => onPlane(m, v, sym))), 0.002));
}

const AUTO = Math.cos(75 * Math.PI / 180), GLUED = Math.cos(14 * Math.PI / 180), HALF = Math.sin(7 * Math.PI / 180);
// Normály kostry po rozích plošek; přes ostré hrany se nevyhlazuje. Když má kostra c.sharp (stupně), je ostrá každá hrana od toho úhlu
// a navíc každý spoj: pěna je ostrá tam, kde se lepí, a oblá tam, kde se jen ohne nebo namačká.
export function cornerNormals(c) {
  const { P, T } = c, E = edgeMap(c), { N, A } = faceData(c), vf = vertexFaces(c), out = new Float64Array(3 * T.length), at = (f, v) => { for (let i = 0; i < 3; i++) if (T[3 * f + i] === v) return i; return 0; };
  const limit = c.sharp ? Math.cos(c.sharp * Math.PI / 180) : AUTO, hard = (k, L) => L.length !== 2 || c.H?.has(k) || N[3 * L[0]] * N[3 * L[1]] + N[3 * L[0] + 1] * N[3 * L[1] + 1] + N[3 * L[0] + 2] * N[3 * L[1] + 2] < (c.sharp && c.S.has(k) ? GLUED : limit);
  for (let v = 0; v < P.length / 3; v++) {
    const F = []; for (let i = vf.st[v]; i < vf.st[v + 1]; i++) F.push(vf.L[i]); const done = new Set();
    for (const f0 of F) { if (done.has(f0)) continue; const q = [f0], G = [f0]; done.add(f0); while (q.length) { const f = q.pop(); for (let i = 0; i < 3; i++) { const a = T[3 * f + i], b = T[3 * f + (i + 1) % 3]; if (a !== v && b !== v) continue; const k = key(a, b), L = E.get(k); if (hard(k, L)) continue; for (const g of L) if (!done.has(g)) { done.add(g); q.push(g); G.push(g); } } }
      const n = [0, 0, 0]; for (const f of G) { const i = at(f, v), a = T[3 * f + (i + 1) % 3], b = T[3 * f + (i + 2) % 3], u = [0, 1, 2].map((d) => P[3 * a + d] - P[3 * v + d]), w = [0, 1, 2].map((d) => P[3 * b + d] - P[3 * v + d]), an = Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (Math.hypot(...u) * Math.hypot(...w) || 1)))); for (let d = 0; d < 3; d++) n[d] += an * N[3 * f + d]; } { const y = c.mid; // uprostřed souměrného modelu pokračuje povrch do zrcadla: když tam není hrana, normála leží v rovině souměrnosti
        if (y && onPlane(c, v, y) && G.some((f) => Math.abs(N[3 * f + y.axis]) < HALF && [0, 1, 2].some((i) => { const a = T[3 * f + i], b = T[3 * f + (i + 1) % 3]; return (a === v || b === v) && onPlane(c, a, y) && onPlane(c, b, y); }))) n[y.axis] = 0; } const l = Math.hypot(...n) || 1; for (const f of G) { const i = at(f, v); for (let d = 0; d < 3; d++) out[3 * (3 * f + i) + d] = n[d] / l; } }
  }
  return out;
}

// Jemná síť: dělí kostru, pamatuje si ploškového rodiče, polohu v něm a hrany kostry
export function derive(cage, round = 0.7, target = 8000) {
  const wire = new Map(), E = edgeMap(cage); for (const k of E.keys()) wire.set(k, k);
  const L = Math.sqrt(2.309 * faceData(cage).A.reduce((a, b) => a + b, 0) / target); let m = { P: cage.P, T: cage.T, S: new Set(), H: new Set(), sel: new Uint8Array(cage.T.length / 3) }, par = Int32Array.from({ length: cage.T.length / 3 }, (_, i) => i);
  for (let it = 0; it < 9; it++) {
    const s = new Map(), P = m.P; for (const k of edgeMap(m).keys()) { const [a, b] = unkey(k); if (dist(P, a, b) > L * 1.3) s.set(k, [0, 1, 2].map((d) => (P[3 * a + d] + P[3 * b + d]) / 2)); }
    if (!s.size || m.T.length / 3 + 2 * s.size > 60000) break; const r = splitEdges(m, s); for (const [k, v] of r.vnew) { const o = wire.get(k); if (o !== undefined) { const [a, b] = unkey(k); wire.delete(k); wire.set(key(a, v), o); wire.set(key(v, b), o); } }
    par = Int32Array.from(r.parent, (f) => par[f]); m = { P: r.P, T: r.T, S: r.S, H: r.H, sel: r.sel };
  }
  // poloha rohů v rodičovské plošce (barycentricky)
  const n = m.T.length, B = new Float32Array(3 * n), P = m.P, C = cage.P;
  for (let i = 0; i < n; i++) { const f = par[(i / 3) | 0], v = m.T[i], [a, b, c] = [0, 1, 2].map((j) => cage.T[3 * f + j]), u = [0, 1, 2].map((d) => C[3 * b + d] - C[3 * a + d]), w = [0, 1, 2].map((d) => C[3 * c + d] - C[3 * a + d]), p = [0, 1, 2].map((d) => P[3 * v + d] - C[3 * a + d]), D = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2], uu = D(u, u), uw = D(u, w), ww = D(w, w), pu = D(p, u), pw = D(p, w), q = uu * ww - uw * uw || 1e-12, y = (ww * pu - uw * pw) / q, z = (uu * pw - uw * pu) / q; B[3 * i] = 1 - y - z; B[3 * i + 1] = y; B[3 * i + 2] = z; }
  const fine = { mesh: m, par, B, wire }; seamsOf(fine, cage); place(fine, cage, round); return fine;
}
// Přenese švy z kostry
export function seamsOf(fine, cage) { fine.mesh.S = new Set(); for (const [k, o] of fine.wire) if (cage.S.has(o)) fine.mesh.S.add(k); }
// Přepočítá polohy jemné sítě po posunu bodů (zaoblení podle Boubekeura a Alexy, „Phong tessellation“)
export function place(fine, cage, round) {
  const { mesh: m, par, B } = fine, n = m.T.length, Q = new Float64Array(m.P.length), W = new Float64Array(m.P.length / 3), CN = round > 0 ? cornerNormals(cage) : null, C = cage.P, T = cage.T, a = Math.min(1, round), mid = cage.mid, flat = mid ? new Uint8Array(W.length) : null;
  for (let i = 0; i < n; i++) {
    const f = par[(i / 3) | 0], v = m.T[i]; let x = 0, y = 0, z = 0; const b = [B[3 * i], B[3 * i + 1], B[3 * i + 2]]; for (let j = 0; j < 3; j++) { const q = 3 * T[3 * f + j]; x += b[j] * C[q]; y += b[j] * C[q + 1]; z += b[j] * C[q + 2]; }
    if (mid && Math.abs((mid.axis === 0 ? x : mid.axis === 1 ? y : z) - mid.at) < 1e-6) flat[v] = 1;
    if (a) { let X = 0, Y = 0, Z = 0; for (let j = 0; j < 3; j++) { const q = 3 * T[3 * f + j], k = 3 * (3 * f + j), d = (x - C[q]) * CN[k] + (y - C[q + 1]) * CN[k + 1] + (z - C[q + 2]) * CN[k + 2]; X += b[j] * (x - d * CN[k]); Y += b[j] * (y - d * CN[k + 1]); Z += b[j] * (z - d * CN[k + 2]); } x += a * (X - x); y += a * (Y - y); z += a * (Z - z); }
    Q[3 * v] += x; Q[3 * v + 1] += y; Q[3 * v + 2] += z; W[v]++;
  }
  for (let v = 0; v < W.length; v++) if (W[v]) { Q[3 * v] /= W[v]; Q[3 * v + 1] /= W[v]; Q[3 * v + 2] /= W[v]; if (flat?.[v]) Q[3 * v + mid.axis] = mid.at; } m.P = Q; return fine;
}
// Nové body vzniklé řezem nebo dělením leží v rovině plošky; posadí je na zaoblený povrch
export function lift(old, m, n0, round) {
  if (!(round > 0)) return m; const CN = cornerNormals(old), P = Float64Array.from(m.P), n = old.T.length / 3;
  for (let v = n0; v < P.length / 3; v++) {
    const q = [P[3 * v], P[3 * v + 1], P[3 * v + 2]]; let best = null;
    for (let f = 0; f < n; f++) { const [A, B, C] = [0, 1, 2].map((j) => { const k = 3 * old.T[3 * f + j]; return [old.P[k], old.P[k + 1], old.P[k + 2]]; }), u = B.map((x, d) => x - A[d]), w = C.map((x, d) => x - A[d]), p = q.map((x, d) => x - A[d]), D = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2], uu = D(u, u), uw = D(u, w), ww = D(w, w), pu = D(p, u), pw = D(p, w), den = uu * ww - uw * uw || 1e-12; let y = (ww * pu - uw * pw) / den, z = (uu * pw - uw * pu) / den; y = Math.max(0, Math.min(1, y)); z = Math.max(0, Math.min(1 - y, z)); const e = Math.hypot(...p.map((x, d) => x - y * u[d] - z * w[d])); if (!best || e < best.e - 1e-9) best = { e, f, b: [1 - y - z, y, z] }; }
    const s = [0, 0, 0]; for (let j = 0; j < 3; j++) { const k = 3 * old.T[3 * best.f + j], c = 3 * (3 * best.f + j), d = (q[0] - old.P[k]) * CN[c] + (q[1] - old.P[k + 1]) * CN[c + 1] + (q[2] - old.P[k + 2]) * CN[c + 2]; for (let i = 0; i < 3; i++) s[i] += best.b[j] * (q[i] - d * CN[c + i]); } for (let i = 0; i < 3; i++) P[3 * v + i] = q[i] + round * (s[i] - q[i]); if (old.mid && Math.abs(q[old.mid.axis] - old.mid.at) < 1e-6) P[3 * v + old.mid.axis] = old.mid.at;
  }
  return { ...m, P };
}
