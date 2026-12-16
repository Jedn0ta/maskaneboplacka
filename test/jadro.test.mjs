import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../src/mesh.js'; import { hornAxis, hornStrips } from '../src/horn.js'; import { proposeSeams } from '../src/segment.js'; import { sampleHorn } from '../src/samples.js';

const box = () => M.makeMesh([0,0,0, 1,0,0, 1,1,0, 0,1,0, 0,0,1, 1,0,1, 1,1,1, 0,1,1].map((x) => x * 60), [0,2,1, 0,3,2, 4,5,6, 4,6,7, 0,1,5, 0,5,4, 2,3,7, 2,7,6, 1,2,6, 1,6,5, 0,4,7, 0,7,3]);
const sphere = (r = 50, n = 48) => { const P = [], T = []; for (let j = 0; j <= n / 2; j++) for (let i = 0; i < n; i++) { const a = Math.PI * j / (n / 2), b = 2 * Math.PI * i / n; P.push(r * Math.sin(a) * Math.cos(b), r * Math.cos(a), -r * Math.sin(a) * Math.sin(b)); } for (let j = 0; j < n / 2; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; T.push(a, a + n, b, b, a + n, b + n); } const w = M.weld(P, T, 1e-4); return M.orient(M.makeMesh(w.P, w.T)); };
const proj = (r) => (p) => { const l = Math.hypot(...p); return p.map((x) => x * r / l); };
const area = (m) => M.faceData(m).A.reduce((s, x) => s + x, 0);

test('krychle: zjemnění zachová plochu a 12 ostrých hran dá 6 dílů', () => {
  let m = M.refine(box(), 4, null); assert.ok(Math.abs(area(m) - 6 * 3600) < 1e-3);
  const E = M.edgeMap(m); for (const k of M.creases(m, E, 45)) m.S.add(k);
  const p = M.pieces(m); assert.equal(p.info.length, 6); for (const q of p.info) { assert.ok(Math.abs(q.area - 3600) < 1e-3); assert.equal(q.chi, 1); assert.equal(q.nb.size, 4); for (const l of q.nb.values()) assert.ok(Math.abs(l - 60) < 1e-6); }
});
test('krychle: automatický návrh 6 dílů najde stěny', () => {
  const m = proposeSeams(M.refine(box(), 14, null), 6), p = M.pieces(m); assert.equal(p.info.length, 6); for (const q of p.info) assert.ok(Math.abs(q.area - 3600) < 1, 'plocha ' + q.area); assert.equal(p.dangling.size, 0);
});
test('koule: řez rovinou, uzavřenost, díly', () => {
  let m = M.refine(sphere(), 5, proj(50)); assert.equal(M.pieces(m).info[0].chi, 2);
  const y = new Float64Array(m.P.length / 3).map((_, i) => m.P[3 * i + 1] - 10); m = M.cutByField(m, y); const p = M.pieces(m);
  assert.equal(p.info.length, 2); assert.equal(p.dangling.size, 0); const a = p.info.map((q) => q.area).sort((x, y) => x - y); assert.ok(Math.abs(a[0] / (2 * Math.PI * 50 * 40) - 1) < 0.02, String(a)); for (const q of p.info) assert.equal(q.chi, 1);
  for (const l of p.info[0].nb.values()) assert.ok(Math.abs(l / (2 * Math.PI * Math.sqrt(2400)) - 1) < 0.01, 'délka ' + l);
});
test('roh: n pruhů na počet a všechny jdou rozprostřít', () => {
  const s = sampleHorn(), w = M.weld(s.P, s.T, 1e-3); const m = M.refine(M.orient(M.makeMesh(w.P, w.T)), 3.5, null), t0 = performance.now(), ax = hornAxis(m);
  console.log('osa', Math.round(ax.len), 'mm, plošek', m.T.length / 3, Math.round(performance.now() - t0), 'ms');
  for (const n of [3, 4, 5, 6]) for (const c of [0, 1, 2]) for (const turn of [0, 33]) { const r = hornStrips(ax, { strips: n, turn, cross: c }, null), p = M.pieces(r); assert.equal(p.info.length, n * (c + 1), `pruhy ${n} řezy ${c} otočení ${turn}: ${p.info.map((q) => Math.round(q.area))}`); assert.equal(p.dangling.size, 0); for (const q of p.info) assert.equal(q.chi, 1); assert.ok(Math.abs(area(r) / area(ax.m) - 1) < 0.01); }
});
test('uzavřený roh: dno se najde a vynechá', () => {
  const s = sampleHorn(), c = s.P.length / 3, o = [0, 0, 0]; for (let j = 0; j < 40; j++) for (let d = 0; d < 3; d++) o[d] += s.P[3 * j + d] / 40; s.P.push(...o); for (let j = 0; j < 40; j++) s.T.push((j + 1) % 40, j, c);
  const w = M.weld(s.P, s.T, 1e-3), ax = hornAxis(M.refine(M.orient(M.makeMesh(w.P, w.T)), 3.5, null)); assert.match(ax.note, /dno/); assert.equal(M.pieces(hornStrips(ax, { strips: 4 }, null)).info.length, 4);
});
test('kreslený šev rozdělí plochu a jde smazat', () => {
  let m = M.refine(sphere(), 5, proj(50)); const nb = M.pathGraph(m), near = (p) => { let b = 0, d = 1e9; for (let v = 0; v < m.P.length / 3; v++) { const e = Math.hypot(m.P[3 * v] - p[0], m.P[3 * v + 1] - p[1], m.P[3 * v + 2] - p[2]); if (e < d) { d = e; b = v; } } return b; };
  const r = M.route(nb, [[50, 0, 0], [0, 0, 50], [-50, 0, 0], [0, 0, -50], [50, 0, 0]].map(near)); assert.equal(r[0], r[r.length - 1]); M.addPath(m, r); M.relaxSeams(m, 18, proj(50));
  const p = M.pieces(m); assert.equal(p.info.length, 2); const L = [...p.info[0].nb.values()][0]; assert.ok(L / (2 * Math.PI * 50) < 1.02, 'zubatost ' + L / (2 * Math.PI * 50));
  for (const k of M.seamChain(m, m.S.values().next().value)) m.S.delete(k); assert.equal(m.S.size, 0);
});
test('směr plošek: otočená otevřená polokoule se srovná ven', () => {
  let m = M.refine(sphere(), 6, proj(50)); const y = new Float64Array(m.P.length / 3).map((_, i) => m.P[3 * i + 2]); m = M.cutByField(m, y, { mark: false }); m = M.keepFaces(m, (t) => m.f[m.T[3 * t]] + m.f[m.T[3 * t + 1]] + m.f[m.T[3 * t + 2]] > 0);
  for (let f = 0; f < m.T.length; f += 3) { const t = m.T[f + 1]; m.T[f + 1] = m.T[f + 2]; m.T[f + 2] = t; } M.orient(m); const { N, C } = M.faceData(m); for (let f = 0; f < N.length; f += 3) assert.ok(N[f] * C[f] + N[f + 1] * C[f + 1] + N[f + 2] * C[f + 2] > 0);
});
test('svaření bodů: trojúhelníky bez společných vrcholů se spojí', () => {
  const b = box(), P = [], T = []; for (const v of b.T) { T.push(P.length / 3); P.push(b.P[3 * v] + (P.length % 7) * 1e-6, b.P[3 * v + 1], b.P[3 * v + 2]); } const w = M.weld(P, T, 1e-3); assert.equal(w.P.length / 3, 8); assert.equal(w.T.length / 3, 12);
});

test('jehly: proužek bez šířky zmizí, zbytek zůstane celý', () => {
  const m = M.orient(M.makeMesh([0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 10, 0, 5, 0.01, 0], [0, 4, 3, 4, 1, 2, 4, 2, 3, 0, 1, 4])), r = M.trimNeedles(m, 0.07, () => false);
  assert.ok(r.T.length < m.T.length); assert.ok(Math.abs(M.faceData(r).A.reduce((a, b) => a + b, 0) - 100) < 0.6); assert.ok([...M.edgeMap(r).values()].every((L) => L.length <= 2));
});
