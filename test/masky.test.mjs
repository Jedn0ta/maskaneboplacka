import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../src/mesh.js'; import { derive } from '../src/cage.js'; import { fair } from '../src/fair.js'; import { layFlat } from '../src/flat.js'; import { glue } from '../src/glue.js'; import { MASKS, GROUPS, maskMesh, maskCage } from '../src/masks.js'; import { PARTS, EXTRA, build, dice, specOf, familyOf } from '../src/maker.js';

const sym = { axis: 0, at: 0 }, lay = (k, level, half) => { const d = maskMesh(k, level), y = half ? null : sym, c = maskCage(d, y); c.sharp = 55; const f = derive(c, 0.72, 5000), E = [...M.edgeMap(c).keys()]; fair(f.mesh, { amount: 0.3, cage: c.P.length / 3, edge: E.reduce((s, k) => s + M.dist(c.P, ...M.unkey(k)), 0) / E.length, sym: y }); return { c, f, r: layFlat(f.mesh, { scale: 1.14, foam: 5, bend: true, sym: y }) }; };
const sound = (c) => { assert.ok([...M.edgeMap(c).values()].every((L) => L.length <= 2), 'hrana nesmí mít víc než dvě plošky'); assert.ok(c.P.every(Number.isFinite), 'konečné souřadnice'); };
// lom, který dají hrany řezané kolmo nebo pod 45°
const bend = (a) => (Math.abs(a) < 30 ? 0 : Math.abs(a) < 70 ? 45 : 90);
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

test('každá maska má název, skupinu a tvar', () => { assert.ok(Object.keys(MASKS).length >= 70); for (const k in MASKS) { assert.ok(MASKS[k].t && GROUPS[MASKS[k].g], k); assert.ok(MASKS[k].make().length, k); } });
for (const k in MASKS) test('maska ' + k, () => {
  let last = 0; for (const level of [-1, 0, 1]) { const { c, r } = lay(k, level, MASKS[k].half); sound(c); const L = r.pieces; assert.ok(L.length >= 1 && L.length <= 42, 'dílů ' + L.length); assert.ok(L.length >= last - 3, `složitost ${level}: ${L.length} po ${last}`); last = L.length; for (const p of L) { assert.ok(p.loops.length && !p.cross && !p.problem, `složitost ${level}, díl ${p.area.toFixed(0)} mm²`); assert.ok(p.stretch < (p.area < 2500 ? 0.3 : 0.14), `natažení ${p.stretch.toFixed(3)} u ${p.area.toFixed(0)} mm²`); } }
});
test('slepená maska drží tvar modelu', () => { for (const k of ['face', 'oni', 'wolf', 'knight']) { const { f, r } = lay(k, 0), m = { ...f.mesh, P: f.mesh.P.map((x) => x * 1.14) }, g = glue(m, r, (ch, i) => bend(ch.seg[i].angle), { sym }); assert.ok(g.mean < 3.2, `${k}: průměrně ${g.mean.toFixed(1)} mm`); } });

test('skládačka: každá varianta každé části jde rozložit', () => {
  for (const fam of ['h', 'z']) for (const r in PARTS[fam]) for (const [v] of PARTS[fam][r].v) { const o = specOf(fam === 'h' ? 'face' : 'fox'); o.x = {}; o.v[r] = v; const parts = build(o), { c, r: L } = lay(parts, 0); sound(c); assert.equal(M.components(c).count, 1, `${r} ${v}: jeden kus`); for (const p of L.pieces) assert.ok(p.loops.length && !p.cross && !p.problem && p.stretch < 0.16, `${fam} ${r} ${v}: ${p.stretch.toFixed(2)}`); }
});
test('skládačka: posuvníky do krajů nerozbijí tvar', () => {
  for (const fam of ['h', 'z']) for (const e of [-1, 1]) for (const r in PARTS[fam]) { const o = specOf(fam === 'h' ? 'cert' : 'wolf'); o.s[r] = Object.fromEntries(PARTS[fam][r].s.map(([k]) => [k, e])); o.x = {}; const { c, r: L } = lay(build(o), 0); sound(c); for (const p of L.pieces) assert.ok(p.loops.length && !p.problem && !p.cross, `${fam} ${r} ${e}`); }
});
test('skládačka: doplňky sedí na masce', () => {
  for (const base of ['face', 'fox', 'horse']) for (const c in EXTRA) for (const id in EXTRA[c].v) { const o = specOf(base); o.x = { [c]: { id, size: 0, up: 0, side: 0, tilt: 0 } }; const P = build(o); assert.ok(P.length > 1, `${base} ${c} ${id}`); for (const m of P) assert.ok(m.P.every(Number.isFinite)); sound(maskCage(maskMesh(P), sym)); }
});
test('skládačka: náhodné masky', () => { const r = rnd(42); for (let i = 0; i < 30; i++) { const o = dice(i % 2 ? 'h' : 'z', r), { c, r: L } = lay(build(o), 0); sound(c); assert.ok(L.pieces.filter((p) => !p.loops.length || p.cross || p.problem).length === 0, JSON.stringify(o)); } });
test('skládačka: hotové masky jdou rozebrat', () => { let n = 0; for (const k in MASKS) if (familyOf(k)) { n++; sound(maskCage(maskMesh(build(specOf(k))), sym)); } assert.ok(n > 45, 'masek do skládačky ' + n); });
