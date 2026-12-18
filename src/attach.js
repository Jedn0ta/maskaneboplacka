// Modely z více kusů: oříznutí kusu tam, kde sedá na větší, a otisk místa, kam se na něj přilepí.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { makeMesh, orient, components, keepFaces, splitEdges, faceData, edgeMap, unkey, key, refine, splitLong, boundaryLoops, dropCrumbs, cutByField } from './mesh.js';
import { unhalve } from './cage.js';

const sum = (A) => A.reduce((s, x) => s + x, 0);
// Vzdálenost se znaménkem: před povrchem kladná. Druhá hodnota říká, že nejbližší místo je na okraji.
export function signed(m, point = false) {
  const n = m.P.length / 3, VN = new Float64Array(3 * n), { P, T } = m, rim = new Uint8Array(T.length); { const E = edgeMap(m); for (let i = 0; i < T.length; i++) { const a = T[i], b = T[i % 3 === 2 ? i - 2 : i + 1]; if (E.get(key(a, b)).length === 1) rim[i] = 1; } }
  for (let f = 0; f < T.length; f += 3) { const v = [T[f], T[f + 1], T[f + 2]], e = [0, 1, 2].map((j) => [0, 1, 2].map((d) => P[3 * v[(j + 1) % 3] + d] - P[3 * v[j] + d])), c = [e[0][1] * -e[2][2] + e[0][2] * e[2][1], e[0][2] * -e[2][0] + e[0][0] * e[2][2], e[0][0] * -e[2][1] + e[0][1] * e[2][0]], l = Math.hypot(...c) || 1; for (let j = 0; j < 3; j++) { const a = e[j], b = e[(j + 2) % 3].map((x) => -x), w = Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1)))); for (let d = 0; d < 3; d++) VN[3 * v[j] + d] += w * c[d] / l; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(T), 1)); const bvh = new MeshBVH(g, { indirect: true }), p = new THREE.Vector3(), r = {}, A = [0, 1, 2].map(() => new THREE.Vector3()), bc = new THREE.Vector3();
  return (x, y, z) => { const h = bvh.closestPointToPoint(p.set(x, y, z), r); if (!h) return [Infinity, true, [0, 0, 0]]; const f = 3 * h.faceIndex; for (let j = 0; j < 3; j++) A[j].fromArray(P, 3 * T[f + j]); THREE.Triangle.getBarycoord(h.point, ...A, bc); const w = [bc.x, bc.y, bc.z], N = [0, 1, 2].map((d) => w[0] * VN[3 * T[f] + d] + w[1] * VN[3 * T[f + 1] + d] + w[2] * VN[3 * T[f + 2] + d]), s = N[0] * (x - h.point.x) + N[1] * (y - h.point.y) + N[2] * (z - h.point.z); return [s < 0 ? -h.distance : h.distance, [0, 1, 2].some((j) => rim[f + j] && w[(j + 2) % 3] < 1e-3), N, point ? h.point.toArray() : null]; };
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
const touch = (m, f) => { const F = []; for (let v = 0; v < m.P.length; v += 3) F.push(f(m.P[v], m.P[v + 1], m.P[v + 2])); for (const k of edgeMap(m).keys()) { const [p, q] = unkey(k); if (F[p][0] * F[q][0] < 0 && !(F[p][1] && F[q][1]) && Math.abs(F[p][0]) + Math.abs(F[q][0]) < 1.3 * Math.hypot(...[0, 1, 2].map((d) => m.P[3 * p + d] - m.P[3 * q + d]))) return true; } return false; };
// shift: kus, který by přesahoval přes vnější okraj většího, se nejdřív posune tak, aby na něm seděl celým obvodem
function inward(a, b, f, size) {
  const loops = boundaryLoops(a).sort((x, y) => y.len - x.len); if (!loops.length || boundaryLoops(b).length > 1) return b; const b0 = b; b = splitLong(b, size * 0.14); const P0 = b.P; let P = Float64Array.from(P0), best = null; const E = [...edgeMap(b).keys()].map(unkey), n = P.length / 3, rimP = loops.filter((l) => l.len > 0.45 * loops[0].len).flatMap((l) => l.v).map((v) => [a.P[3 * v], a.P[3 * v + 1], a.P[3 * v + 2]]), near = (p) => { let d = Infinity, q = null; for (const r of rimP) { const e = (r[0] - p[0]) ** 2 + (r[1] - p[1]) ** 2 + (r[2] - p[2]) ** 2; if (e < d) { d = e; q = r; } } return [Math.sqrt(d), q]; };
  const look = () => { const R = []; for (let v = 0; v < n; v++) R.push(f(P[3 * v], P[3 * v + 1], P[3 * v + 2])); let x = 0, over = 0, all = 0; const D = [0, 0, 0], N = [0, 0, 0]; let far = 0, z = 0; for (const [p, q] of E) { if (R[p][0] * R[q][0] >= 0 || Math.abs(R[p][0]) + Math.abs(R[q][0]) > size * 0.3) continue; x++; for (const v of [p, q]) { all++; z += R[v][0]; const l = Math.hypot(...R[v][2]) || 1; for (let d = 0; d < 3; d++) N[d] += R[v][2][d] / l; } const o = R[p][1] ? p : R[q][1] ? q : -1; if (o < 0) continue; const w = [P[3 * o], P[3 * o + 1], P[3 * o + 2]], [, r] = near(w), h = R[o][3]; if (Math.hypot(...h.map((y, d) => y - r[d])) > size * 0.35) continue; over++; const e = h.map((y, d) => y - w[d]); far = Math.max(far, Math.hypot(...e)); for (let d = 0; d < 3; d++) D[d] += e[d]; } return { x, over, D, far, N, z: all ? z / all : 0 }; };
  let s = look(); if (s.x < 6 || !s.over || s.over > 0.8 * s.x ) return b0; const z0 = s.z; let moved = 0; best = { over: s.over / s.x, P };
  for (let it = 0; it < 14 && s.over && moved < 0.34 * size; it++) { const l = Math.hypot(...s.N) || 1, N = s.N.map((x) => x / l), t = s.D[0] * N[0] + s.D[1] * N[1] + s.D[2] * N[2], T = s.D.map((x, d) => x - t * N[d]), m = Math.hypot(...T); if (m < 1e-9) break; const k = Math.max(0.03 * size, Math.min(0.1 * size, 0.5 * s.far)); P = P.slice(); for (let i = 0; i < P.length; i++) P[i] += T[i % 3] / m * k; moved += k; s = look(); if (s.x < 3) break; const c = z0 - s.z, l2 = Math.hypot(...s.N) || 1; for (let i = 0; i < P.length; i++) P[i] += s.N[i % 3] / l2 * c; s = look(); if (s.x < 3) break; if (s.over / s.x < best.over - 1e-9) best = { over: s.over / s.x, P }; }
  return best.P === P0 || best.over > 0.06 ? b0 : { ...b0, P: b0.P.map((x, i) => x + best.P[i % 3] - P0[i % 3]) };
}
// patka kusu, která zčásti končí nad povrchem, se protáhne ve svém směru dovnitř, ať není kus podříznutý
function deepen(b, f, size, how = 0) {
  const loops = boundaryLoops(b); if (loops.length !== 1) return b; const V = new Set(loops[0].v), at = (v) => [b.P[3 * v], b.P[3 * v + 1], b.P[3 * v + 2]], F = new Map([...V].map((v) => [v, f(...at(v))])), need = [...V].filter((v) => F.get(v)[0] > -0.03 * size); if (!need.length || need.length === V.size && how !== 2) return b;
  const a = [0, 0, 0], c = [0, 0, 0], N = [0, 0, 0]; let na = 0, nc = 0; for (const k of edgeMap(b).keys()) { const [p, q] = unkey(k); if (V.has(p) === V.has(q)) continue; const [x, y] = V.has(p) ? [p, q] : [q, p]; for (let d = 0; d < 3; d++) { a[d] += b.P[3 * x + d]; c[d] += b.P[3 * y + d]; } na++; nc++; } if (!na) return b;
  let u = a.map((x, d) => x / na - c[d] / nc); const l = Math.hypot(...u) || 1; u = u.map((x) => x / l); for (const q of F.values()) { const m = Math.hypot(...q[2]) || 1; for (let d = 0; d < 3; d++) N[d] += q[2][d] / m; } const nl = Math.hypot(...N) || 1, t = (N[0] * u[0] + N[1] * u[1] + N[2] * u[2]) / nl; if (how === 1) { u = u.map((x, d) => (t > 0 ? 0 : 0.5 * x) - N[d] / nl); const m = Math.hypot(...u); u = u.map((x) => x / m); } else if (!how && t > -0.35) return b;
  // how 2: celý kus se o kousek zapustí
  if (how > 1) { const h = [...F.values()].map((q) => q[0]).sort((x, y) => x - y), k = Math.min(0.3 * size, Math.max(0, h[Math.floor(h.length * 0.9)] + 0.05 * size)) * (how === 2 ? 1 : 0.5); return k ? { ...b, P: b.P.map((x, i) => x - N[i % 3] / nl * k) } : b; }
  const P = Float64Array.from(b.P); let any = false; for (const v of need) { const p = at(v); if (F.get(v)[0] > 0.4 * size) continue; for (let k = 1; k <= 16; k++) { const q = p.map((x, d) => x + u[d] * k * 0.035 * size); if (f(...q)[0] < -0.04 * size) { for (let d = 0; d < 3; d++) P[3 * v + d] = q[d]; any = true; break; } } } return any ? { ...b, P } : b;
}
export function seatParts(src, step = 0.07, shift = false, apart = false) {
  const L = split(orient({ ...makeMesh(src.P, src.T), S: new Set(src.S), H: new Set(src.H) })); if (L.length < 2 || L.length > 60) return { src, cut: 0 }; let cut = 0; const sat = new Set(), S = new Map(), sd = (i) => S.get(i) || S.set(i, signed(L[i].m)).get(i);
  for (let i = 1; i < L.length; i++) for (let j = 0; j < i; j++) {
    const a = L[j].m, size = Math.sqrt(L[i].a), box = [0, 1, 2].every((d) => { let x = Infinity, y = -Infinity, u = Infinity, v = -Infinity; for (let k = d; k < a.P.length; k += 3) { x = Math.min(x, a.P[k]); y = Math.max(y, a.P[k]); } for (let k = d; k < L[i].m.P.length; k += 3) { u = Math.min(u, L[i].m.P[k]); v = Math.max(v, L[i].m.P[k]); } return u < y && v > x; }); if (!box) continue;
    if (shift && !j && L[i].a < 0.5 * L[j].a) { const old = L[i].m, q = inward(a, old, signed(a, true), size); if (q !== old) { const t = [0, 1, 2].map((d) => q.P[d] - old.P[d]), fi = signed(old), kids = []; for (let k = i + 1; k < L.length; k++) if (touch(L[k].m, fi) && !touch(L[k].m, sd(0))) kids.push(k); for (const k of kids) { L[k] = { a: L[k].a, m: { ...L[k].m, P: L[k].m.P.map((x, e) => x + t[e % 3]) } }; S.delete(k); } L[i] = { a: L[i].a, m: q }; S.delete(i); } }
    // kus, který už někde sedí a s dalším se jen kříží: řez vede jen tudy, kde je patka uvnitř
    const f = sd(j), base = L[i].m; if (shift && j && sat.has(i)) { const lp = boundaryLoops(base).sort((x, y) => y.len - x.len)[0]; if (lp && lp.v.filter((v) => f(base.P[3 * v], base.P[3 * v + 1], base.P[3 * v + 2])[0] < 0).length < 0.5 * lp.v.length) continue; }
    const trim = (src) => {
      const b = step > 0.15 ? splitLong(src, size * step) : refine(src, size * step, null), n = b.P.length / 3, F = new Float64Array(n), R = new Uint8Array(n); for (let v = 0; v < n; v++) { const [d, r] = f(b.P[3 * v], b.P[3 * v + 1], b.P[3 * v + 2]); F[v] = d || 1e-9; R[v] = r ? 1 : 0; }
      let x = 0, edge = 0; for (const k of edgeMap(b).keys()) { const [p, q] = unkey(k); if (F[p] * F[q] < 0 && Math.abs(F[p]) + Math.abs(F[q]) < size * 0.2) { x++; if (R[p] || R[q]) edge++; } } if (x < (step > 0.15 ? 3 : 6) || edge > 0.4 * x) return null;
      const r = cutByField(b, F, { mark: false }), k = dropCrumbs(keepFaces(r, (t) => r.f[r.T[3 * t]] + r.f[r.T[3 * t + 1]] + r.f[r.T[3 * t + 2]] > 0), 0.03), left = sum(faceData(k).A); return left < 0.08 * L[i].a || left > 0.995 * L[i].a ? null : { m: k, a: left };
    };
    // jak moc okraj po oříznutí visí nad povrchem: devátá desetina vzdáleností po nejbližší smyčce
    const hang = (c) => { if (!c) return Infinity; let best = Infinity; for (const l of boundaryLoops(c.m)) { const D = l.v.map((v) => Math.abs(f(c.m.P[3 * v], c.m.P[3 * v + 1], c.m.P[3 * v + 2])[0])).sort((p, q) => p - q); best = Math.min(best, D[Math.floor(D.length * 0.9)]); } return best; };
    let c = trim(base); if (shift) { const h = hang(c); if (h > 0.012 * size) { let g0 = h - 0.01 * size; const n0 = c && boundaryLoops(c.m).length, a0 = c ? 0.72 * c.a : 0; let kids = null; for (const how of [0, 1, 3, 2]) { if (g0 < 0.012 * size) break; if (how > 1) { if (kids === null) { const fi = signed(base); kids = L.some((q, k) => k > i && touch(q.m, fi)); } if (kids) break; } const q = deepen(base, f, size, how); if (q === base) continue; const e = trim(q); if (!e || e.a < a0 || (n0 && boundaryLoops(e.m).length > n0)) continue; const g = hang(e); if (g < g0) { c = e; g0 = g - 0.01 * size; } } } } if (!c) continue; L[i] = c; S.delete(i); sat.add(i); cut++;
  }
  // co po usazení nikde nesedí, na masku nepatří
  if (shift && !apart) for (let i = L.length - 1; i > 0; i--) { const size = Math.sqrt(L[i].a), b = splitLong(L[i].m, size * 0.3), n = b.P.length / 3; let d = Infinity; for (let j = 0; j < L.length; j++) if (j !== i && L[j].a >= L[i].a) for (let v = 0; v < n; v++) d = Math.min(d, Math.abs(sd(j)(b.P[3 * v], b.P[3 * v + 1], b.P[3 * v + 2])[0])); if (d > 0.07 * size) { if (globalThis.DBG) console.log('pryc', i, d); L.splice(i, 1); for (let k = i; k <= L.length; k++) S.delete(k); cut++; } }
  return cut ? { src: join(L.map((x) => x.m)), cut } : { src, cut: 0 };
}

// Kus, jehož patka po oříznutí zčásti visí ve vzduchu (chapadlo přes okraj masky, zuby za rtem), se posune k místu, kde dosedá, a usadí znovu.
// src: kusy před usazením, seat: (src) => usazené kusy. Vrátí nové kusy před usazením, nebo null.
export function slide(src, seated, only = false) {
  const all = orient({ ...makeMesh(src.P, src.T), S: new Set(src.S), H: new Set(src.H) }), L = split(all), out = split(orient(makeMesh(seated.P, seated.T))); if (L.length < 2 || out.length < 2) return only ? 0 : null;
  const host = signed(out[0].m, true), key3 = (P, v) => `${Math.round(P[3 * v] * 8)},${Math.round(P[3 * v + 1] * 8)},${Math.round(P[3 * v + 2] * 8)}`, own = L.map((x) => { const S2 = new Set(); for (let v = 0; v < x.m.P.length / 3; v++) S2.add(key3(x.m.P, v)); return S2; });
  const size = Math.sqrt(out[0].a), shift = new Map(); let hang = 0;
  for (let i = 1; i < out.length; i++) {
    const m = out[i].m, lp = boundaryLoops(m).sort((x, y) => y.len - x.len)[0]; if (!lp || out[i].a > 0.5 * out[0].a) continue; const R = lp.v.map((v) => { const p = [m.P[3 * v], m.P[3 * v + 1], m.P[3 * v + 2]], q = host(...p); return { p, d: Math.abs(q[0]), c: q[3], n: q[2] }; }), D = R.map((r) => r.d).sort((a, b) => a - b), med = D[D.length >> 1], p90 = D[Math.floor(D.length * 0.9)];
    if (med > 0.015 * size || p90 < 0.012 * size) continue; hang += p90; if (only) continue; const tol = 0.006 * size, H = R.filter((r) => r.d > tol), C = R.filter((r) => r.d <= tol); if (!H.length || C.length < 3) continue;
    const mid = (A) => [0, 1, 2].map((d) => A.reduce((s2, r) => s2 + r.p[d], 0) / A.length), n = C.reduce((s2, r) => s2.map((x, d) => x + r.n[d]), [0, 0, 0]), nl = Math.hypot(...n) || 1, a = mid(H), b = mid(C); let u = b.map((x, d) => x - a[d]); const t = (u[0] * n[0] + u[1] * n[1] + u[2] * n[2]) / nl; u = u.map((x, d) => x - t * n[d] / nl); const ul = Math.hypot(...u); if (ul < 1e-6) continue; u = u.map((x) => x / ul);
    // který kus před usazením to je
    let from = -1; for (let v = 0; v < m.P.length / 3 && from < 0; v++) { const k = key3(m.P, v); from = own.findIndex((S2, j) => j > 0 && S2.has(k)); } if (from < 1) continue; shift.set(from, { u, k: Math.min(0.12 * size, 1.1 * p90), p90 });
  }
  if (only) return hang; if (!shift.size) return null; return { L, shift, hang, build: (f) => { const M2 = L.map((x, j) => { const z = shift.get(j); if (!z) return x.m; const k = f * z.k; return { ...x.m, P: x.m.P.map((y, e) => y + z.u[e % 3] * k) }; }); return join(M2); } };
}

// Kolik bodů menších kusů vězí v jiném menším kusu (ne v tom, na kterém sedí)
export function clash(m) {
  const L = split(orient(makeMesh(m.P, m.T))).slice(1), box = (x) => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < x.P.length; i++) { b[i % 3] = Math.min(b[i % 3], x.P[i]); b[3 + (i % 3)] = Math.max(b[3 + (i % 3)], x.P[i]); } return b; }, B = L.map((x) => box(x.m)); let n = 0;
  for (let i = 0; i < L.length; i++) for (let j = 0; j < L.length; j++) { if (i === j || ![0, 1, 2].every((d) => B[i][d] < B[j][d + 3] && B[j][d] < B[i][d + 3])) continue; const f = signed(L[j].m), P = L[i].m.P, size = Math.sqrt(L[j].a); for (let v = 0; v < P.length; v += 3) { const [d, rim] = f(P[v], P[v + 1], P[v + 2]); if (!rim && d < 0 && -d < 0.3 * size) n++; } }
  return n;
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
      const e = signed(makeMesh(P, T)), G = new Float32Array(n).fill(1e3); let any = false; // dál od okraje, kterým kus dosedá, otisk být nemůže
      const O = hit.map(({ l }) => { const c1 = [0, 1, 2].map((d) => l.v.reduce((s, v) => s + mb.P[3 * v + d], 0) / l.v.length); return [c1, Math.max(...l.v.map((v) => Math.hypot(...c1.map((x, d) => mb.P[3 * v + d] - x)))) * 1.15 + tol]; }), close = (v) => O.some(([c1, r]) => Math.hypot(...c1.map((x, d) => m.P[3 * v + d] - x)) < r);
      for (let v = 0; v < n; v++) if (of[v] === c && close(v)) { G[v] = e(m.P[3 * v], m.P[3 * v + 1], m.P[3 * v + 2])[0]; if (G[v] < 0) any = true; } if (any) out.push({ face: f, on: own.findIndex((_, t) => id[t] === c), g: G }); break; } }
  return out;
}

// --- přidání a sloučení objektů --------------------------------------------------
export const joinMeshes = (L) => { const r = join(L); return { ...makeMesh(r.P, r.T), S: r.S, H: r.H }; };
// Otvory, které leží uvnitř druhého tělesa, se před sloučením zaslepí
function capInside(m, d) {
  const P = [...m.P], T = [...m.T], E = edgeMap(m), dir = new Set(); for (let i = 0; i < m.T.length; i++) { const a = m.T[i], b = m.T[i % 3 === 2 ? i - 2 : i + 1]; if (E.get(key(a, b)).length === 1) dir.add(a + ',' + b); } let n = 0;
  for (const l of boundaryLoops(m)) { const V = l.v[0] === l.v[l.v.length - 1] ? l.v.slice(0, -1) : l.v; if (V.filter((v) => d(m.P[3 * v], m.P[3 * v + 1], m.P[3 * v + 2])[0] < 0).length < 0.7 * V.length) continue; const o = P.length / 3; P.push(...[0, 1, 2].map((k) => sum(V.map((v) => m.P[3 * v + k])) / V.length)); V.forEach((a, i) => { const b = V[(i + 1) % V.length]; if (dir.has(a + ',' + b)) T.push(b, a, o); else T.push(a, b, o); }); n++; } return n ? makeMesh(P, T) : m;
}
const ring = (l) => (l.v[0] === l.v[l.v.length - 1] ? l.v.slice(0, -1) : l.v);
// Síť se zjemní jen kolem místa, kudy povede řez; jinde zůstane, jak je
function around(m, d, L) {
  for (let it = 0; it < 7; it++) { const F = new Map(), f = (v) => { let x = F.get(v); if (x === undefined) F.set(v, x = Math.abs(d(m.P[3 * v], m.P[3 * v + 1], m.P[3 * v + 2])[0])); return x; }, s = new Map(); for (const k of edgeMap(m).keys()) { const [a, b] = unkey(k), q = [0, 1, 2].map((i) => (m.P[3 * a + i] + m.P[3 * b + i]) / 2), l = Math.hypot(...[0, 1, 2].map((i) => m.P[3 * a + i] - m.P[3 * b + i])); if (l > L && Math.abs(d(...q)[0]) < 0.5 * l + 0.4 * L && Math.min(f(a), f(b)) < l + L) s.set(k, q); } if (!s.size || m.T.length > 60000) break; m = splitEdges(m, s); } return m;
}
// Stáhne krátké hrany, které zbyly po řezu; spoje a tvar zůstanou
function shorts(m, L) {
  let { T, S, H } = m; const { P } = m, len = (a, b) => Math.hypot(...[0, 1, 2].map((d) => P[3 * a + d] - P[3 * b + d])); for (let it = 0; it < 12; it++) {
    const E = edgeMap({ T }), nb = new Map(), tied = new Set(), rim = new Set(), to = new Map(), busy = new Set(); for (const [k, F] of E) { const [a, b] = unkey(k); for (const [x, y] of [[a, b], [b, a]]) (nb.get(x) || nb.set(x, new Set()).get(x)).add(y); if (S.has(k) || H.has(k)) { tied.add(a); tied.add(b); } if (F.length === 1) { rim.add(a); rim.add(b); } }
    for (const [k, F] of [...E].filter(([k]) => len(...unkey(k)) < L).sort((x, y) => len(...unkey(x[0])) - len(...unkey(y[0])))) { let [a, b] = unkey(k); if (rim.has(b) || (tied.has(b) && !tied.has(a))) [a, b] = [b, a]; if (rim.has(b) || (tied.has(b) && !S.has(k))) continue; if ([a, b, ...nb.get(a), ...nb.get(b)].some((v) => busy.has(v)) || [...nb.get(a)].filter((v) => nb.get(b).has(v)).length !== F.length) continue; to.set(b, a); for (const v of [a, b, ...nb.get(a), ...nb.get(b)]) busy.add(v); }
    if (!to.size) break; const id = (v) => to.get(v) ?? v, R = []; for (let i = 0; i < T.length; i += 3) { const q = [id(T[i]), id(T[i + 1]), id(T[i + 2])]; if (q[0] !== q[1] && q[1] !== q[2] && q[0] !== q[2]) R.push(...q); } const mv = (Q) => new Set([...Q].map((k) => { const [u, v] = unkey(k).map(id); return u === v ? -1 : key(u, v); }).filter((k) => k >= 0)); T = Uint32Array.from(R); S = mv(S); H = mv(H);
  } return dropCrumbs({ ...makeMesh(P, T), S, H }, 0);
}
// Sloučí dva povrchy do jednoho: z obou zůstane to, co je vně toho druhého, a řezy se spojí. Vrací síť se spojem v místě napojení, null, když se neprotínají, nebo 'okraj', když řez vede přes okraj.
export function unite(A, B, step = 0.1) {
  const a0 = orient({ ...makeMesh(A.P, A.T), S: new Set(A.S), H: new Set(A.H) }), b0 = orient({ ...makeMesh(B.P, B.T), S: new Set(B.S), H: new Set(B.H) }), dA = signed(a0), dB = signed(capInside(b0, dA)), size = Math.sqrt(sum(faceData(b0).A));
  const cut = (m, d) => { const r0 = around(m, d, size * step), n = r0.P.length / 3, F = new Float64Array(n); for (let v = 0; v < n; v++) F[v] = d(r0.P[3 * v], r0.P[3 * v + 1], r0.P[3 * v + 2])[0] || 1e-9; const E = edgeMap(r0); let x = 0, rim = 0; for (const [k, L] of E) { const [p, q] = unkey(k); if (F[p] * F[q] < 0 && Math.abs(F[p]) + Math.abs(F[q]) < size * 0.5) { x++; if (L.length === 1) rim++; } } if (x < 3) return null; if (rim) return 'okraj'; const r = cutByField(r0, F, { mark: false }); return keepFaces(r, (t) => r.f[r.T[3 * t]] + r.f[r.T[3 * t + 1]] + r.f[r.T[3 * t + 2]] > 0); };
  const a = cut(a0, dB), b = cut(b0, dA); if (a === 'okraj' || b === 'okraj') return 'okraj'; if (!a || !b) return null; const n = a.P.length / 3, m = join([a, b]), P = m.P, T = [...m.T], S = new Set(m.S), H = new Set(m.H), gap = (u, v) => Math.hypot(P[3 * u] - P[3 * v], P[3 * u + 1] - P[3 * v + 1], P[3 * u + 2] - P[3 * v + 2]);
  // napojí se okraje, které řezem vznikly: leží na povrchu druhého tělesa
  const la = boundaryLoops(a).map(ring).filter((V) => V.length > 2 && V.filter((v) => Math.abs(dB(a.P[3 * v], a.P[3 * v + 1], a.P[3 * v + 2])[0]) < size * 0.03).length > 0.7 * V.length), lb = boundaryLoops(b).map(ring).filter((V) => V.length > 2 && V.filter((v) => Math.abs(dA(b.P[3 * v], b.P[3 * v + 1], b.P[3 * v + 2])[0]) < size * 0.03).length > 0.7 * V.length).map((V) => V.map((v) => v + n)); if (!la.length || !lb.length) return null;
  const mid = (V) => [0, 1, 2].map((d) => sum(V.map((v) => P[3 * v + d])) / V.length), used = new Set(); let done = 0;
  for (const X of la) { const c = mid(X); let best = null; lb.forEach((Y, i) => { if (used.has(i)) return; const q = mid(Y), d = Math.hypot(...q.map((x, j) => x - c[j])); if (!best || d < best.d) best = { d, i }; }); if (!best) continue; used.add(best.i); let Y = lb[best.i], j0 = 0; for (let j = 1; j < Y.length; j++) if (gap(X[0], Y[j]) < gap(X[0], Y[j0])) j0 = j; Y = [...Y.slice(j0), ...Y.slice(0, j0)];
    // stejný směr obcházení
    const go = (Z) => { const q = Math.max(1, Math.round(X.length / 8)), r = Math.max(1, Math.round(Z.length / 8)); return gap(X[q % X.length], Z[r % Z.length]); }, R = [Y[0], ...Y.slice(1).reverse()]; if (go(R) < go(Y)) Y = R;
    let i = 0, j = 0; while (i < X.length || j < Y.length) { const x = X[i % X.length], y = Y[j % Y.length], x1 = X[(i + 1) % X.length], y1 = Y[(j + 1) % Y.length], nx = i < X.length && (j >= Y.length || gap(x1, y) <= gap(x, y1)); if (nx) { T.push(x, x1, y); i++; } else { T.push(x, y1, y); j++; } } X.forEach((v, q) => { const k = key(v, X[(q + 1) % X.length]); S.add(k); }); done++; } if (!done) return null;
  // trojúhelníky v napojení jsou jen proužek: body druhého okraje se svaří na první. Když by tím vznikla nečistá síť, proužek zůstane.
  const All = la.flat(), out = (near) => {
    const to = new Map(); for (const i of used) for (const v of lb[i]) { let b1 = null; for (const u of All) { const d = gap(u, v); if (!b1 || d < b1[0]) b1 = [d, u]; } if (b1[0] < near) to.set(v, b1[1]); } const id = (v) => to.get(v) ?? v, T2 = [], seen = new Set(); for (let t = 0; t < T.length; t += 3) { const q = [id(T[t]), id(T[t + 1]), id(T[t + 2])]; if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2]) continue; const k = [...q].sort((u, v) => u - v).join(); if (seen.has(k)) continue; seen.add(k); T2.push(...q); }
    const mv = (Q) => new Set([...Q].map((k) => { const [u, v] = unkey(k).map(id); return u === v ? -1 : key(u, v); }).filter((k) => k >= 0)), r = { ...makeMesh(P, T2), S: mv(S), H: mv(H) }, E = edgeMap(r); for (const Q of [r.S, r.H]) for (const k of Q) if (E.get(k)?.length !== 2) Q.delete(k); if ([...E.values()].some((L) => L.length > 2)) return null;
    const o = orient(r), full = dropCrumbs({ ...o, S: r.S, H: r.H, sel: new Uint8Array(o.T.length / 3) }, 0.0004), slim = shorts(full, size * step * 0.3); return [...edgeMap(slim).values()].some((L) => L.length > 2) ? full : slim;
  }; return out(size * step * 0.45) || out(size * step * 0.15) || out(0);
}
