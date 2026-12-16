import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../src/mesh.js'; import { cleanSource, derive } from '../src/cage.js'; import { autoCage, propose } from '../src/auto.js'; import { seatParts } from '../src/attach.js'; import { normalize, trim, projector } from '../src/prepare.js'; import { findSymmetry } from '../src/segment.js'; import { layFlat } from '../src/flat.js'; import { MASKS } from '../src/masks.js';

for (const [k, { make, cuts, parts, count }] of Object.entries(MASKS)) test('základní maska ' + k, async () => {
  const s = make(), n = normalize(s.P, s.T), c = M.bbox(s.P).mid, u = n.unit; assert.ok([...M.edgeMap(M.makeMesh(n.P, n.T)).values()].every((L) => L.length <= 2), 'čistá síť');
  let m = M.orient(M.makeMesh(n.P, n.T)); for (const f of cuts) m = trim(m, (x, y, z) => f(x * u + c[0], y * u + c[1], z * u + c[2])); let P = [...m.P], T = [...m.T]; if (parts) { const e = parts(), o = P.length / 3; P.push(...e.P.map((x, i) => (x - c[i % 3]) / u)); T.push(...e.T.map((v) => v + o)); }
  let src = await cleanSource(P, T); src = seatParts(src).src; const full = M.makeMesh(src.P, src.T), y = findSymmetry(full, projector(full)); assert.ok(y.rel < 0.012, 'souměrná'); assert.equal(y.axis, 0);
  const a = await autoCage(src, { count: count || 500, sym: { axis: y.axis, at: y.at } }), g = a.cage; g.S = propose(g, 0, a.reg); const r = layFlat(derive(g, 0.5).mesh, { scale: 1, foam: 5, bend: true, sym: a.sym }), L = r.pieces; assert.ok(L.length >= 2 && L.length <= 18, 'dílů ' + L.length); for (const p of L) { assert.ok(p.loops.length && !p.cross && !p.problem); assert.ok(p.stretch < 0.1, 'natažení ' + p.stretch); }
});
