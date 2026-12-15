import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../src/mesh.js'; import * as E from '../src/edit.js'; import { makeCage, cleanSource, derive, place, unhalve, halve, onPlane } from '../src/cage.js'; import { hornAxis, hornCage } from '../src/horn.js'; import { proposeSeams } from '../src/segment.js'; import { layFlat } from '../src/flat.js'; import { sampleHorn, sampleBall, sampleMask } from '../src/samples.js';
const weld = (s) => { const w = M.weld(s.P, s.T, 1e-3); return M.orient(M.makeMesh(w.P, w.T)); };
const ok = (m, t = '') => { for (const [k, L] of M.edgeMap(m)) assert.ok(L.length <= 2, t + ' hrana se třemi ploškami'); for (const X of [m.S, m.H]) for (const k of X) assert.ok(M.edgeMap(m).has(k), t + ' šev bez hrany'); assert.equal(E.loose(m).length, 0, t + ' volný bod'); const A = M.edgeMap(m); for (let f = 0; f < m.T.length / 3; f++) for (let i = 0; i < 3; i++) { const a = m.T[3 * f + i], b = m.T[3 * f + (i + 1) % 3]; const g = A.get(M.key(a, b)).find((x) => x !== f); if (g !== undefined) assert.ok([0, 1, 2].some((j) => m.T[3 * g + j] === b && m.T[3 * g + (j + 1) % 3] === a), t + ' obrácená ploška'); } };
const chi = (m) => m.P.length / 3 - M.edgeMap(m).size + m.T.length / 3, vol = (m) => { let v = 0; for (let f = 0; f < m.T.length; f += 3) { const [a, b, c] = [0, 1, 2].map((i) => [0, 1, 2].map((d) => m.P[3 * m.T[f + i] + d])); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return v; };
const ico = () => weld(sampleBall(50, 12));

test('maska: kostra o stovkách trojúhelníků, půlka drží rovinu', async () => {
  const s = weld(sampleMask()), src = await cleanSource(s.P, s.T), sym = { axis: 0, at: 0 };
  for (const count of [200, 400, 800]) { const c = await makeCage(src, { count, sym }); ok(c, 'půlka'); const n = c.T.length / 3; assert.ok(n > count * 0.4 && n < count * 0.6, 'plošek ' + n); const u = unhalve(c, sym); ok(u, 'celek'); assert.equal(chi(u), 1, 'celá maska má zůstat jeden kus bez děr'); assert.equal(M.boundaryLoops(u).length, 1); }
});
test('jemný povrch: bez zaoblení přesně kostra, koule se zaoblením blíž kouli', () => {
  const c = ico(), f = derive(c, 0), A = (m) => M.faceData(m).A.reduce((a, b) => a + b, 0); assert.ok(Math.abs(A(f.mesh) / A(c) - 1) < 1e-6); ok(f.mesh, 'jemná'); const err = (m) => { let e = 0; for (let v = 0; v < m.P.length; v += 3) e += Math.abs(Math.hypot(m.P[v], m.P[v + 1], m.P[v + 2]) - 50); return e / (m.P.length / 3); }; const e0 = err(f.mesh); place(f, c, 0.5); const e1 = err(f.mesh); console.log('koule z', c.T.length / 3, 'plošek, odchylka mm', e0.toFixed(2), '->', e1.toFixed(2)); assert.ok(e1 < e0 * 0.15);
  for (let v = 0; v < c.P.length; v++) assert.ok(Math.abs(f.mesh.P[v] - c.P[v]) < 1e-5, 'povrch má procházet body');
});
test('roh a koule jako pravidelná kostra se správnými díly', () => {
  const ax = hornAxis(M.refine(weld(sampleHorn()), 3.2, null));
  for (const strips of [3, 4, 5, 6]) for (const cross of [0, 1, 2]) { const c = hornCage(ax, { strips, cross, turn: 20 }), p = M.pieces(c); ok(c, 'roh'); assert.equal(p.info.length, strips * (cross + 1)); assert.ok(p.info.every((q) => q.chi === 1)); assert.ok(c.T.length / 3 < 500); }
  const b = hornAxis(M.refine(weld(sampleBall(75)), 4, null)); for (const strips of [6, 8, 12]) for (const caps of [false, true]) { const c = hornCage(b, { strips, caps }), p = M.pieces(c); ok(c, 'koule'); assert.equal(p.info.length, strips + (caps ? 2 : 0)); assert.ok(p.info.every((q) => q.chi === 1)); assert.ok(vol(c) > 0); }
  const c = hornCage(ax, { strips: 4, turn: 45 }), f = layFlat(derive(c, 0.5).mesh, { scale: 1.3, foam: 5, bend: true }); const d = f.chains.flatMap((x) => x.seg.map((z) => Math.abs(z.diff))); console.log('roh z kostry', c.T.length / 3, 'plošek, rozdíl max', Math.max(...d).toFixed(1), 'protažení %', f.pieces.map((p) => (100 * p.stretch).toFixed(1)).join(' ')); assert.ok(f.pieces.every((p) => !p.flips && !p.problem)); assert.ok(Math.max(...d) < 7);
});
test('návrh švů na kostře nehne body', async () => {
  const s = weld(sampleMask()), c = await makeCage(s, { count: 500, sym: { axis: 0, at: 0 } }), P = c.P.slice(); for (const n of [6, 10, 14]) { const r = proposeSeams(M.cloneMesh(c), n, null, true), p = M.pieces(r); assert.deepEqual([...r.P], [...P]); console.log('návrh', n, '->', p.info.length); assert.ok(Math.abs(p.info.length - n) <= 2); assert.ok(p.info.every((q) => q.chi === 1)); }
});
test('přidání, smazání a sloučení bodů', () => {
  let m = ico(); const V = m.P.length / 3, v0 = vol(m); let r = E.poke(m, 5, [0, 1, 2].map((d) => (m.P[3 * m.T[15] + d] + m.P[3 * m.T[16] + d] + m.P[3 * m.T[17] + d]) / 3)); ok(r.m, 'ploška'); assert.equal(chi(r.m), 2); let d = E.dissolve(r.m, new Set([r.v])); ok(d, 'zpět'); assert.equal(d.P.length / 3, V); assert.ok(Math.abs(vol(d) - v0) < 1e-6);
  const k = M.edgeMap(m).keys().next().value; m.S.add(k); r = E.splitAt(m, k); ok(r.m); assert.equal(r.m.S.size, 2); d = E.dissolve(r.m, new Set([r.v])); ok(d); assert.equal(d.S.size, 1, 'šev se po smazání bodu má napojit'); assert.ok(Math.abs(vol(d) - v0) < 1e-6);
  const [a, b] = M.unkey(k), g = E.merge(m, new Set([a, b])); ok(g, 'sloučení'); assert.equal(g.P.length / 3, V - 1); assert.equal(chi(g), 2);
  for (let v = 0; v < V; v++) { const q = E.dissolve(ico(), new Set([v])); ok(q, 'bod ' + v); assert.equal(chi(q), 2); }
});
test('otočení hrany, dělení, díra a její zacelení', () => {
  const m = ico(); let n = 0; for (const k of M.edgeMap(m).keys()) { const r = E.flip(m, k); if (r) { ok(r, 'otočení'); n++; } } assert.ok(n > 50); const s = E.subdivide(m, new Set([0, 1, 2])); ok(s.m, 'dělení'); assert.equal(chi(s.m), 2); assert.equal(s.faces.size, 12);
  const h = E.deleteFaces(m, new Set([10, 11])); ok(h); assert.equal(chi(h), 1); const l = M.boundaryLoops(h)[0], f = E.fillHole(h, M.key(l.v[0], l.v[1])); ok(f, 'zacelení'); assert.equal(chi(f), 2);
});
test('vytažení okraje a nová ploška', () => {
  const m = E.deleteFaces(ico(), new Set([40])); const l = M.boundaryLoops(m)[0], K = new Set(l.v.slice(1).map((v, i) => M.key(v, l.v[i]))), r = E.extrude(m, K, new Map(l.v.map((v) => [v, [0, 5, 0]]))); ok(r.m, 'vytažení'); assert.equal(r.m.T.length / 3, m.T.length / 3 + 6); assert.equal(chi(r.m), 1); const a = E.addFace(m, l.v.slice(0, 3)); ok(a, 'ploška'); assert.equal(chi(a), 2); assert.equal(E.addFace(a, l.v.slice(0, 3)), null);
});
test('nůž a rovný řez', () => {
  const m = ico(), top = [0, 1, 2, 3, 4, 5, 6, 7].length; let n = 0; const V = m.P.length / 3; for (let a = 0; a < V; a += 3) for (let b = 1; b < V; b += 7) { if (a === b) continue; const c = [0, 1, 2].map((d) => -(m.P[3 * a + d] + m.P[3 * b + d])); const r = E.knife(m, a, b, c); if (!r) continue; n++; ok(r.m, 'nůž'); assert.equal(chi(r.m), 2); assert.equal(r.path[0], a); assert.equal(r.path.at(-1), b); for (let i = 1; i < r.path.length; i++) assert.ok(M.edgeMap(r.m).has(M.key(r.path[i - 1], r.path[i]))); assert.ok(Math.abs(vol(r.m) / vol(m) - 1) < 0.03); } assert.ok(n > 60, 'řezů ' + n + top * 0);
  const s = E.slice(m, [0, 1, 0, -10]); ok(s.m, 'řez'); const h = E.deleteFaces(s.m, s.side); ok(h); assert.equal(M.boundaryLoops(h).length, 1); for (const v of M.boundaryLoops(h)[0].v) assert.ok(Math.abs(h.P[3 * v + 1] - 10) < 3);
});
test('díl z výběru plošek', () => { const m = ico(), r = E.makePiece(m, new Set([0, 1, 2, 3])); ok(r); assert.ok(M.pieces(r).info.length >= 2); });
test('srovnání švů: kratší švy, body zůstanou na povrchu, nic se nepřevrátí', async () => {
  const w = weld(sampleMask()), c = await makeCage(w, { count: 420, sym: { axis: 0, at: 0 } }), m = proposeSeams(M.cloneMesh(c), 12, null, true), len = (x) => [...x.S].reduce((s, k) => s + M.dist(x.P, ...M.unkey(k)), 0), { projector } = await import('../src/prepare.js'), r = E.straighten(m, projector(w)); ok(r, 'srovnané'); console.log('délka švů', len(m).toFixed(0), '->', len(r).toFixed(0)); assert.ok(len(r) < len(m) * 0.97); for (let v = 0; v < m.P.length / 3; v++) if (onPlane(m, v, { axis: 0, at: 0 })) assert.equal(r.P[3 * v], 0); const a = M.faceData(m).N, b = M.faceData(r).N; for (let i = 0; i < a.length; i += 3) assert.ok(a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] > 0.2);
});
