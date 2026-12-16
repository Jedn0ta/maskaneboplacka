import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../src/mesh.js'; import { layFlat } from '../src/flat.js'; import { hornAxis, hornStrips } from '../src/horn.js'; import { sampleHorn, sampleBall } from '../src/samples.js';
const box = (a) => M.makeMesh([0,0,0, 1,0,0, 1,1,0, 0,1,0, 0,0,1, 1,0,1, 1,1,1, 0,1,1].map((x) => x * a), [0,2,1, 0,3,2, 4,5,6, 4,6,7, 0,1,5, 0,5,4, 2,3,7, 2,7,6, 1,2,6, 1,6,5, 0,4,7, 0,7,3]);
const proj = (r) => (p) => { const l = Math.hypot(...p); return p.map((x) => x * r / l); };
const ball = (r) => { const s = sampleBall(r), w = M.weld(s.P, s.T, 1e-4); return M.refine(M.orient(M.makeMesh(w.P, w.T)), 3.2, proj(r)); };
const perim = (p) => p.loops[0].reduce((s, e, i, L) => { const q = L[(i + 1) % L.length].p; return s + Math.hypot(q[0] - e.p[0], q[1] - e.p[1]); }, 0);

test('krychle: čtverce 60 mm, všechny úkosy 90°, hrany stejně dlouhé', () => {
  const m = M.refine(box(60), 5, null), E = M.edgeMap(m); for (const k of M.creases(m, E, 45)) m.S.add(k);
  for (const bend of [false, true]) { const f = layFlat(m, { scale: 1, foam: 5, bend }); assert.equal(f.pieces.length, 6); for (const p of f.pieces) { assert.ok(Math.abs(perim(p) - 240) < 0.4, 'obvod ' + perim(p)); assert.ok(p.stretch < 0.01); assert.equal(p.flips, 0); } assert.equal(f.chains.length, 12); for (const c of f.chains) for (const z of c.seg) { assert.ok(Math.abs(z.angle - 90) < 3, 'úhel ' + z.angle); assert.ok(Math.abs(z.diff) < 0.15); } }
});
test('vnitřní kout má záporný úhel', () => { // schod ze dvou stěn
  const m = M.refine(M.makeMesh([0,0,60, 0,0,0, 60,0,0, 60,0,60, 0,60,0, 60,60,0], [0,3,2, 0,2,1, 1,2,5, 1,5,4]), 5, null); const E = M.edgeMap(m); for (const k of M.creases(m, E, 45)) if (E.get(k).length === 2) m.S.add(k);
  const f = layFlat(m, { scale: 1, foam: 5, bend: false }); assert.equal(f.chains.length, 1); for (const z of f.chains[0].seg) assert.ok(Math.abs(z.angle + 90) < 3, 'úhel ' + z.angle);
});
test('válec: rozvinutá délka odpovídá středu pěny', () => {
  const r = 50, n = 120, h = 80, P = [], T = []; for (let j = 0; j <= 20; j++) for (let i = 0; i < n; i++) P.push(r * Math.cos(2 * Math.PI * i / n), h * j / 20, -r * Math.sin(2 * Math.PI * i / n)); for (let j = 0; j < 20; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; T.push(a, b, a + n, b, b + n, a + n); }
  const m = M.makeMesh(P, T); for (let j = 0; j < 20; j++) m.S.add(M.key(j * n, j * n + n));
  for (const [bend, R] of [[false, 50], [true, 47.5]]) { const p = layFlat(m, { scale: 1, foam: 5, bend }).pieces[0]; assert.equal(p.chi, 1); const want = 2 * (2 * n * R * Math.sin(Math.PI / n) + h); assert.ok(Math.abs(perim(p) - want) < 0.6, `${perim(p)} má být ${want}`); assert.ok(p.stretch < 0.005, 'protažení ' + p.stretch); }
});
test('koule: pruhy od pólu k pólu i s kolečky', () => {
  const ax = hornAxis(ball(75)); assert.ok(ax.round);
  for (const strips of [6, 8, 12]) for (const caps of [false, true]) { const m = hornStrips(ax, { strips, caps }, proj(75)), p = M.pieces(m); assert.equal(p.info.length, strips + (caps ? 2 : 0), `${strips} ${caps}: ${p.info.map((q) => Math.round(q.area))}`); const f = layFlat(m, { scale: 1, foam: 5, bend: true }); console.log('koule', strips, caps, 'protažení %', (100 * Math.max(...f.pieces.map((q) => q.stretch))).toFixed(1), 'rozdíl mm', Math.max(...f.pieces.map((q) => q.gap)).toFixed(2)); for (const q of f.pieces) { assert.equal(q.flips, 0); assert.ok(!q.cross); } }
});
test('stočený roh: díly se rozloží bez převrácení', () => {
  const s = sampleHorn(), w = M.weld(s.P, s.T, 1e-3), ax = hornAxis(M.refine(M.orient(M.makeMesh(w.P, w.T)), 3.2, null));
  for (const strips of [4, 5]) { const t = performance.now(), f = layFlat(hornStrips(ax, { strips, turn: 45 }, null), { scale: 1.3, foam: 5, bend: true }), d = f.chains.flatMap((c) => c.seg.map((z) => Math.abs(z.diff))).sort((a, b) => a - b); console.log('roh', strips, 'rozdíl medián', d[d.length >> 1].toFixed(1), 'max', d[d.length - 1].toFixed(1), 'protažení %', f.pieces.map((p) => (100 * p.stretch).toFixed(1)).join(' '), 'překryv', f.pieces.filter((p) => p.cross).length, Math.round(performance.now() - t), 'ms'); for (const p of f.pieces) assert.equal(p.flips, 0); assert.ok(d[d.length - 1] < 8); }
});
test('úkos se podél spoje plynule mění, značek je podle volby víc', async () => {
  const { cuts, lom } = await import('../src/cuts.js'), P = [], T = [], n = 30; for (let i = 0; i <= n; i++) { const a = (80 - 80 * i / n) * Math.PI / 180, x = i * 6; P.push(x, 0, 0, x, 50 * Math.cos(a / 2), -50 * Math.sin(a / 2), x, -50 * Math.cos(a / 2), -50 * Math.sin(a / 2)); } for (let i = 0; i < n; i++) { const a = 3 * i, b = a + 3; T.push(a, b, a + 1, b, b + 1, a + 1, a, a + 2, b, b, a + 2, b + 2); }
  const m = M.orient(M.makeMesh(P, T)); for (let i = 0; i < n; i++) m.S.add(M.key(3 * i, 3 * i + 3)); const f = layFlat(m, { scale: 1, foam: 1, bend: false, step: 35 }), c = f.chains[0], A = cuts(c, 'smooth', true), B = cuts(c, 'smooth', false), abs = A.map((x) => x.map(Math.abs)); if (abs[0][0] < abs[abs.length - 1][1]) abs.reverse().forEach((x) => x.reverse());
  assert.equal(abs[0][0], 45); assert.equal(abs[abs.length - 1][1], 0, 'na konci kolmo'); assert.ok(abs.some(([a, b]) => a !== b), 'mezi značkami se mění'); for (let i = 1; i < abs.length; i++) assert.equal(abs[i][0], abs[i - 1][1], 'navazuje'); assert.ok(B.every((x) => x.every((y) => Math.abs(y) <= 45))); assert.ok(lom(c, 0, 0.5, 'smooth') !== undefined); for (const [a, b] of cuts(c, '45', true)) assert.equal(a, b);
  const many = layFlat(m, { scale: 1, foam: 1, bend: false, step: 20 }).chains[0].seg.length, few = layFlat(m, { scale: 1, foam: 1, bend: false, step: 60 }).chains[0].seg.length; assert.ok(many > c.seg.length && c.seg.length > few, `${few} ${c.seg.length} ${many}`);
});
test('spoj vedený po okraji se nepočítá', () => { const m = M.makeMesh([0, 0, 0, 50, 0, 0, 50, 50, 0, 0, 50, 0], [0, 1, 2, 0, 2, 3]); m.S.add(M.key(0, 1)); m.S.add(M.key(1, 2)); assert.equal(layFlat(m, { scale: 1, foam: 5, bend: false }).chains.length, 0); });
