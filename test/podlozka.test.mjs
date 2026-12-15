import test from 'node:test'; import assert from 'node:assert/strict';
import { match, assign, turn, overlap, shaped } from '../src/place.js'; import { pack } from '../src/pack.js';
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
// obrys hvězdicovitého dílu, n bodů od úhlu f0
const blob = (n, f0 = 0, k = 1) => Float64Array.from(Array.from({ length: n }, (_, i) => { const a = f0 + 2 * Math.PI * i / n, r = k * (40 + 12 * Math.sin(2 * a + 1) + 7 * Math.cos(3 * a)); return [r * Math.cos(a), r * Math.sin(a)]; }).flat());
const rigid = (L, phi, x, y) => L.map((v, i) => (i % 2 ? L[i - 1] * Math.sin(phi) + v * Math.cos(phi) + y : v * Math.cos(phi) - L[i + 1] * Math.sin(phi) + x));
const world = (q, P) => { const R = new Float64Array(P.length); let x0 = Infinity, y0 = Infinity; for (let i = 0; i < P.length; i += 2) { const [x, y] = turn(P[i], P[i + 1], q.angle); R[i] = x; R[i + 1] = y; x0 = Math.min(x0, x); y0 = Math.min(y0, y); } return R.map((v, i) => v + (i % 2 ? q.y - y0 : q.x - x0)); };

test('obrys se pozná i pootočený a s jiným dělením', () => {
  const A = blob(90), B = rigid(blob(131, 1.234), 0.7, 25, -13), m = match([A], [B]); assert.ok(m, 'nepoznal'); assert.ok(Math.abs(m.phi + 0.7) < 0.01, 'úhel ' + m.phi); assert.equal(m.M[0].length, 131); assert.equal(match([A], [blob(90, 0, 1.05)]), null); assert.equal(match([A], [A, A]), null);
});
test('ruční poloha a posun bodu přežijí pootočení dílu po přepočtu', () => {
  const A = blob(90), item = { n: 0, ref: [A], g: 0, ox: 80, oy: 90, a: 0.4, D: [[0, 10, 5, 2]], ctl: [[0, 10]] }, mat = { paper: 'A4', groups: [[1, 1]], items: [item] }, B = rigid(blob(90), 1.1, 9, 4);
  const u = assign([{ id: 3, n: 0, loops: [A] }], mat, 'A4', 190, 262), v = assign([{ id: 3, n: 0, loops: [B] }], mat, 'A4', 190, 262); assert.equal(u.lost.length + v.lost.length, 0); assert.ok(u.fixed && v.fixed);
  const P = world(u.fixed.place[0], shaped({ loops: [A] }, u.D.get(3))), Q = world(v.fixed.place[0], shaped({ loops: [B] }, v.D.get(3))); for (let i = 0; i < P.length; i++) assert.ok(Math.abs(P[i] - Q[i]) < 0.3, `${i}: ${P[i]} ${Q[i]}`); assert.deepEqual(v.ctl.get(3), [[0, 10]]);
  assert.equal(assign([{ id: 3, n: 0, loops: [blob(90, 0, 1.1)] }], mat, 'A4', 190, 262).lost.length, 1); assert.equal(assign([{ id: 3, n: 0, loops: [A] }], mat, 'A3', 276, 385).fixed, null);
});
test('nové díly se vejdou kolem ručně položených', () => {
  const L = Array.from({ length: 9 }, (_, i) => blob(60, rnd(), 0.7 + 0.3 * rnd())), pt = (A) => Array.from({ length: A.length / 2 }, (_, i) => [A[2 * i], A[2 * i + 1]]), lay = pack(L.slice(1).map((P, i) => ({ id: i + 1, P: pt(P) })), 190, 262, 3, { groups: [[1, 1], [1, 1]], place: [{ id: 0, g: 0, x: 50, y: 60, angle: 0.3, P: pt(L[0]) }] });
  assert.equal(lay.place.length, 9); const W = lay.place.map((q) => [q.g, world(q, L[q.id])]); for (let i = 0; i < 9; i++) for (let j = 0; j < i; j++) assert.ok(W[i][0] !== W[j][0] || !overlap(W[i][1], W[j][1]), `${i} a ${j} se překrývají`);
});
