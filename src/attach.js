// Modely z více kusů: oříznutí kusu tam, kde sedá na větší, a otisk místa, kam se na něj přilepí.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { makeMesh, orient, components, keepFaces, faceData, edgeMap, unkey, key, refine, splitLong, boundaryLoops, dropCrumbs, cutByField } from './mesh.js';
import { unhalve } from './cage.js';

const sum = (A) => A.reduce((s, x) => s + x, 0);
// Vzdálenost se znaménkem: před povrchem kladná. Druhá hodnota říká, že nejbližší místo je na okraji.
function signed(m) {
  const n = m.P.length / 3, VN = new Float64Array(3 * n), { P, T } = m, rim = new Uint8Array(T.length); { const E = edgeMap(m); for (let i = 0; i < T.length; i++) { const a = T[i], b = T[i % 3 === 2 ? i - 2 : i + 1]; if (E.get(key(a, b)).length === 1) rim[i] = 1; } }
  for (let f = 0; f < T.length; f += 3) { const v = [T[f], T[f + 1], T[f + 2]], e = [0, 1, 2].map((j) => [0, 1, 2].map((d) => P[3 * v[(j + 1) % 3] + d] - P[3 * v[j] + d])), c = [e[0][1] * -e[2][2] + e[0][2] * e[2][1], e[0][2] * -e[2][0] + e[0][0] * e[2][2], e[0][0] * -e[2][1] + e[0][1] * e[2][0]], l = Math.hypot(...c) || 1; for (let j = 0; j < 3; j++) { const a = e[j], b = e[(j + 2) % 3].map((x) => -x), w = Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1)))); for (let d = 0; d < 3; d++) VN[3 * v[j] + d] += w * c[d] / l; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(T), 1)); const bvh = new MeshBVH(g, { indirect: true }), p = new THREE.Vector3(), r = {}, A = [0, 1, 2].map(() => new THREE.Vector3()), bc = new THREE.Vector3();
  return (x, y, z) => { const h = bvh.closestPointToPoint(p.set(x, y, z), r); if (!h) return [Infinity, true, [0, 0, 0]]; const f = 3 * h.faceIndex; for (let j = 0; j < 3; j++) A[j].fromArray(P, 3 * T[f + j]); THREE.Triangle.getBarycoord(h.point, ...A, bc); const w = [bc.x, bc.y, bc.z], N = [0, 1, 2].map((d) => w[0] * VN[3 * T[f] + d] + w[1] * VN[3 * T[f + 1] + d] + w[2] * VN[3 * T[f + 2] + d]), s = N[0] * (x - h.point.x) + N[1] * (y - h.point.y) + N[2] * (z - h.point.z); return [s < 0 ? -h.distance : h.distance, [0, 1, 2].some((j) => rim[f + j] && w[(j + 2) % 3] < 1e-3), N]; };
}
const split = (m) => { const { id, count } = components(m), { A } = faceData(m), a = new Float64Array(count); id.forEach((c, f) => { a[c] += A[f]; }); return Array.from(a, (x, c) => ({ a: x, m: keepFaces(m, (f) => id[f] === c) })).sort((x, y) => y.a - x.a); };
const join = (L) => { const P = [], T = [], S = new Set(), H = new Set(); for (const m of L) { const o = P.length / 3; for (const x of m.P) P.push(x); for (const v of m.T) T.push(v + o); for (const [X, Y] of [[m.S, S], [m.H, H]]) for (const k of X || []) { const [a, b] = unkey(k); Y.add(key(a + o, b + o)); } } return { P: Float64Array.from(P), T: Uint32Array.from(T), S, H }; };

// Kusy, které zvenku není vidět (výplň helmy, vnitřek zbraně), do střihu nepatří
export function visible(src) {
  const m = makeMesh(src.P, src.T), { id, count } = components(m); if (count < 2) return src; const { A, C, N } = faceData(m), L = Array.from({ length: count }, () => []), a = new Float64Array(count); id.forEach((c, f) => { L[c].push(f); a[c] += A[f]; }); const top = a.indexOf(Math.max(...a));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(m.P), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(m.T), 1)); const bvh = new MeshBVH(g, { indirect: true }), ray = new THREE.Ray(), D = []; for (let i = 0; i < 48; i++) { const z = 1 - (2 * i + 1) / 48, r = Math.sqrt(1 - z * z), w = i * 2.399963; D.push([r * Math.cos(w), r * Math.sin(w), z]); }
  const hide = new Set(); for (let c = 0; c < count; c++) { if (c === top) continue; let out = 0, all = 0; const k = Math.max(1, Math.floor(L[c].length / 40)); for (let i = 0; i < L[c].length; i += k) { const f = L[c][i]; for (const d of D) { const s = d[0] * N[3 * f] + d[1] * N[3 * f + 1] + d[2] * N[3 * f + 2]; if (Math.abs(s) < 0.15) continue; all++; const e = 0.03 * Math.sign(s); ray.origin.set(C[3 * f] + e * N[3 * f], C[3 * f + 1] + e * N[3 * f + 1], C[3 * f + 2] + e * N[3 * f + 2]); ray.direction.set(...d); if (!bvh.raycastFirst(ray, THREE.DoubleSide)) out++; } } if (out < 0.03 * all) hide.add(c); }
  if (!hide.size) return src; const r = keepFaces(m, (f) => !hide.has(id[f])); return { P: r.P, T: r.T, hidden: hide.size };
}

// Část menšího kusu, která je schovaná ve větším, se uřízne přesně podle jeho povrchu.
// step: jak jemně se kus před řezem rozdělí (podíl velikosti)
export function seatParts(src, step = 0.07) {
  const L = split(orient({ ...makeMesh(src.P, src.T), S: new Set(src.S), H: new Set(src.H) })); if (L.length < 2 || L.length > 60) return { src, cut: 0 }; let cut = 0; const S = new Map(), sd = (i) => S.get(i) || S.set(i, signed(L[i].m)).get(i);
  for (let i = 1; i < L.length; i++) for (let j = 0; j < i; j++) {
    const a = L[j].m, size = Math.sqrt(L[i].a), box = [0, 1, 2].every((d) => { let x = Infinity, y = -Infinity, u = Infinity, v = -Infinity; for (let k = d; k < a.P.length; k += 3) { x = Math.min(x, a.P[k]); y = Math.max(y, a.P[k]); } for (let k = d; k < L[i].m.P.length; k += 3) { u = Math.min(u, L[i].m.P[k]); v = Math.max(v, L[i].m.P[k]); } return u < y && v > x; }); if (!box) continue;
    const f = sd(j), b = step > 0.15 ? splitLong(L[i].m, size * step) : refine(L[i].m, size * step, null), n = b.P.length / 3, F = new Float64Array(n), R = new Uint8Array(n); for (let v = 0; v < n; v++) { const [d, r] = f(b.P[3 * v], b.P[3 * v + 1], b.P[3 * v + 2]); F[v] = d || 1e-9; R[v] = r ? 1 : 0; }
    let x = 0, edge = 0; for (const k of edgeMap(b).keys()) { const [p, q] = unkey(k); if (F[p] * F[q] < 0 && Math.abs(F[p]) + Math.abs(F[q]) < size * 0.2) { x++; if (R[p] || R[q]) edge++; } } if (x < (step > 0.15 ? 3 : 6) || edge > 0.4 * x) continue;
    const r = cutByField(b, F, { mark: false }), k = dropCrumbs(keepFaces(r, (t) => r.f[r.T[3 * t]] + r.f[r.T[3 * t + 1]] + r.f[r.T[3 * t + 2]] > 0), 0.03), left = sum(faceData(k).A); if (left < 0.08 * L[i].a || left > 0.995 * L[i].a) continue; L[i] = { a: left, m: k }; S.delete(i); cut++;
  }
  return cut ? { src: join(L.map((x) => x.m)), cut } : { src, cut: 0 };
}

// Otisky: pro každý kus, který okrajem dosedá na jiný, vrátí pole vzdáleností na bodech sítě (uvnitř otisku záporné).
export function seats(m, sym, tol) {
  const n = m.P.length / 3, w = sym ? unhalve({ ...m, S: new Set(), H: new Set() }, sym) : makeMesh(m.P, m.T), { id, count } = components(w), { A } = faceData(w), a = new Float64Array(count), own = components(makeMesh(m.P, m.T)).id; if (count < 2) return []; id.forEach((c, f) => { a[c] += A[f]; });
  const of = new Int32Array(w.P.length / 3).fill(-1); for (let i = 0; i < w.T.length; i++) of[w.T[i]] = id[(i / 3) | 0]; const sub = new Map(), part = (c) => { if (!sub.has(c)) { const k = keepFaces(w, (f) => id[f] === c); sub.set(c, { m: k, d: signed(k) }); } return sub.get(c); }, out = [], seen = new Set();
  for (let f = 0; f < own.length; f++) { const b = id[f]; if (seen.has(b)) continue; seen.add(b); const { m: mb } = part(b), loops = boundaryLoops(mb); if (!loops.length) continue;
    for (let c = 0; c < count; c++) { if (c === b || a[c] <= a[b]) continue; const { d } = part(c), hit = loops.map((l) => { const q = l.v.map((v) => d(mb.P[3 * v], mb.P[3 * v + 1], mb.P[3 * v + 2])); return q.filter((x) => Math.abs(x[0]) < tol && !x[1]).length > 0.6 * q.length ? { l, q } : null; }).filter(Boolean); if (!hit.length) continue;
      // uzavřít kus pod povrchem: okraj se protáhne dovnitř a zaslepí
      const P = [...mb.P], T = [...mb.T], E = edgeMap(mb), dir = new Set(); for (let i = 0; i < mb.T.length; i++) { const x = mb.T[i], y = mb.T[i % 3 === 2 ? i - 2 : i + 1]; if (E.get(key(x, y)).length === 1) dir.add(x + ',' + y); } const deep = 4 * tol;
      for (const { l, q } of hit) { const L = l.v[0] === l.v[l.v.length - 1] ? l.v.slice(0, -1) : l.v, k = L.length, g = [0, 0, 0]; let N = [0, 0, 0]; q.forEach((x) => { const u = Math.hypot(...x[2]) || 1; for (let e = 0; e < 3; e++) N[e] += x[2][e] / u; }); const u = Math.hypot(...N) || 1; N = N.map((x) => x / u); const o = P.length / 3; for (const v of L) for (let e = 0; e < 3; e++) { const x = mb.P[3 * v + e] - N[e] * deep; P.push(x); g[e] += x / k; } P.push(...g); for (let i = 0; i < k; i++) { const x = L[i], y = L[(i + 1) % k], X = o + i, Y = o + (i + 1) % k, z = o + k; if (dir.has(x + ',' + y)) T.push(y, x, X, y, X, Y, Y, X, z); else T.push(x, y, Y, x, Y, X, X, Y, z); } }
      const e = signed(makeMesh(P, T)), G = new Float32Array(n).fill(1e3); let any = false; for (let v = 0; v < n; v++) if (of[v] === c) { G[v] = e(m.P[3 * v], m.P[3 * v + 1], m.P[3 * v + 2])[0]; if (G[v] < 0) any = true; } if (any) out.push({ face: f, on: own.findIndex((_, t) => id[t] === c), g: G }); break; } }
  return out;
}
