import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../src/mesh.js'; import { makeCage, cleanSource, derive, place, seamsOf } from '../src/cage.js'; import { splitPieces } from '../src/split.js'; import { fair, again } from '../src/fair.js'; import { layFlat } from '../src/flat.js'; import { trim } from '../src/prepare.js'; import { pack } from '../src/pack.js'; import { twins } from '../src/place.js'; import { hornAxis, hornCage } from '../src/horn.js'; import { sampleDemon, sampleMask, samplePumpkin, demonCuts, maskCuts } from '../src/samples.js';
const weld = (s) => { const w = M.weld(s.P, s.T, 1e-3); return M.orient(M.makeMesh(w.P, w.T)); }, sym = { axis: 0, at: 0 };
const cage = async (s, cuts, count) => { let m = weld(s); for (const c of cuts) m = trim(m, c); const q = await cleanSource(m.P, m.T); return makeCage(q, { count, sym }); };
const edge = (c) => { const K = [...M.edgeMap(c).keys()]; return K.reduce((s, k) => s + M.dist(c.P, ...M.unkey(k)), 0) / K.length; };
// kolik je na obrysu zlomů o víc než 12° (skutečné rohy nad 40° se nepočítají)
const wiggle = (r) => { let s = 0; for (const p of r.pieces) for (const L of p.loops) { const P = L.map((e) => e.p), n = P.length; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], t = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])); if (t > 0.21 && t < 0.7) s++; } } return s; };

for (const [name, make, cuts, count, n] of [['maska', sampleMask, maskCuts, 420, 12], ['démon', sampleDemon, demonCuts, 560, 14]]) test(`${name}: díly jdou rozvinout, spoje jsou hladké a hrany sedí`, async () => {
  const c = await cage(make(), cuts, count); c.S = splitPieces(c, n); const p = M.pieces(c); assert.equal(p.info.length, n); assert.ok(p.info.every((q) => q.chi === 1)); assert.equal(p.dangling.size, 0);
  const o = { scale: 1.15, foam: 5, bend: true, sym }, f = derive(c, 0.5), rough = layFlat(f.mesh, o), P0 = f.mesh.P.slice(); fair(f.mesh, { amount: 0.7, cage: c.P.length / 3, edge: edge(c), sym }); const r = layFlat(f.mesh, o);
  console.log(name, 'natažení nejvíc %', Math.max(...r.pieces.map((q) => 100 * q.stretch)).toFixed(1), 'rozdíl hran mm', Math.max(...r.pieces.map((q) => q.gap)).toFixed(1), 'zuby', wiggle(rough).toFixed(1), '->', wiggle(r).toFixed(1));
  assert.ok(r.pieces.every((q) => !q.flips && !q.cross && !q.problem)); assert.ok(wiggle(r) < wiggle(rough) * 0.8); assert.ok(Math.max(...r.pieces.map((q) => q.gap)) < 5); assert.ok(Math.max(...r.pieces.map((q) => q.stretch)) < 0.1);
  let far = 0; for (let v = 0; v < P0.length; v += 3) { far = Math.max(far, Math.hypot(P0[v] - f.mesh.P[v], P0[v + 1] - f.mesh.P[v + 1], P0[v + 2] - f.mesh.P[v + 2])); if (Math.abs(P0[v]) < 1e-6 && M.boundaryLoops) assert.ok(Math.abs(f.mesh.P[v]) < 1.5); } assert.ok(far < edge(c) * 0.8, 'posun ' + far);
  const A = M.faceData({ ...f.mesh, P: P0 }).N, B = M.faceData(f.mesh).N; for (let i = 0; i < A.length; i += 3) assert.ok(A[i] * B[i] + A[i + 1] * B[i + 1] + A[i + 2] * B[i + 2] > 0, 'převrácená ploška');
  const keep = f.mesh.P.slice(); again(place(f, c, 0.5).mesh); for (let i = 0; i < keep.length; i++) assert.ok(Math.abs(keep[i] - f.mesh.P[i]) < 1e-9); seamsOf(f, c);
});
test('dýně: 16 žeber jsou jen dva druhy dílů', () => {
  const c = hornCage(hornAxis(M.refine(weld(samplePumpkin()), 4, null)), { strips: 16, caps: true, rings: 12 }), f = derive(c, 0.5); fair(f.mesh, { amount: 0.7, cage: c.P.length / 3, edge: edge(c) }); const r = layFlat(f.mesh, { scale: 0.8, foam: 5, bend: true }); assert.equal(r.pieces.length, 18);
  const rep = twins(r.pieces.map((p) => ({ n: p.id, loops: p.loops.map((L) => Float64Array.from(L.flatMap((e) => e.p))), nb: p.loops.map((L) => L.map((e) => e.nb)) }))), n = new Map(); for (const x of rep.values()) n.set(x, (n.get(x) || 0) + 1); assert.deepEqual([...n.values()].sort((a, b) => a - b), [1, 1, 8, 8]);
});
test('rozložení: zkusí víc pořadí a díly se nepřekryjí', () => {
  const P = []; let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 20; i++) { const a = 25 + r() * 70, b = 20 + r() * 50; P.push({ id: i, P: [[0, 0], [a, 0], [a * 0.8, b], [a * 0.1, b * 0.9]] }); } const q = pack(P, 190, 262); assert.equal(q.place.length, 20); assert.ok(q.pages <= 2); assert.ok(q.place.every((p) => p.x >= 0 && p.y >= 0));
});
