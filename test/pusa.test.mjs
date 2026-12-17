// Otevřená pusa má rty, pod rtem není zářez a žádná ploška obličeje se nepřekládá sama přes sebe
import test from 'node:test'; import assert from 'node:assert/strict';
import { MASKS, human, beast } from '../src/masks.js'; import { PARTS, specOf, build } from '../src/maker.js'; import { SHAPES } from '../src/shapes.js'; import { MORE, GUIDE } from '../src/advice.js';
const REF = new Set([...human().f, ...beast().f].map((f) => f.join(' '))), sub = (a, b) => a.map((x, i) => x - b[i]);
const nor = (p, f) => { const q = f.map((k) => p[k]), u = q[3] ? sub(q[2], q[0]) : sub(q[1], q[0]), v = q[3] ? sub(q[3], q[1]) : sub(q[2], q[0]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map((x) => x / l); };
const worst = (h) => { const E = new Map(); let w = 0; for (const f of h.f) if (REF.has(f.join(' '))) f.forEach((a, i) => { const b = f[(i + 1) % f.length], k = a < b ? a + ' ' + b : b + ' ' + a; (E.get(k) || E.set(k, []).get(k)).push(f); }); for (const L of E.values()) if (L.length === 2) { const a = nor(h.p, L[0]), b = nor(h.p, L[1]); w = Math.max(w, Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI); } return w; };
const one = (r, v, fam = 'h') => { const o = specOf(fam === 'h' ? 'face' : 'fox'); o.v[r] = v; o.x = {}; return build(o)[0].half; };

test('otevřená pusa má horní i dolní ret', () => {
  const open = Object.entries(SHAPES.h.usta).filter(([, v]) => v[1].open).map(([k]) => one('usta', '+' + k)).concat(['comedy', 'tragedy', 'clown', 'zombie', 'upir', 'oni', 'goblin', 'cert', 'krampus', 'frog'].map((k) => MASKS[k].make()[0].half));
  assert.equal(open.length, 14); for (const h of open) { const p = h.p; assert.ok(p.La && p.Qa && p.Lc, 'chybí ret'); assert.ok(p.m0[1] > p.La[1] + 4 && p.Qa[1] > p.d0[1] + 4, 'ret je moc úzký'); assert.ok(p.La[1] > p.Qa[1] + 3, 'otvor zmizel'); assert.ok(p.Ra[2] > p.m0[2] && p.Sa[2] > p.d0[2], 'ret nevystupuje'); assert.ok(!h.f.some((f) => f.includes('q0'))); }
});
test('pod zavřenými rty není polička dovnitř', () => { for (const k of ['face', '+plne']) { const p = one('usta', k).p, a = Math.atan2(p.q0[2] - p.d0[2], p.q0[1] - p.d0[1]) * 180 / Math.PI; assert.ok(a < 58, `${k}: ${a.toFixed(0)}°`); } });
test('plošky obličeje se nepřekládají', () => { for (const k in MASKS) { const h = MASKS[k].make()[0].half; if (h) assert.ok(worst(h) < 130, `${k}: ${worst(h).toFixed(0)}°`); } for (const fam of ['h', 'z']) for (const r in PARTS[fam]) for (const [v] of PARTS[fam][r].v) if (v[0] === '+') { const w = worst(one(r, v, fam)); assert.ok(w < 130, `${fam} ${r} ${v}: ${w.toFixed(0)}°`); } });
test('pěnkava má co radit a odkazuje na existující kapitoly', () => { const G = new Set(GUIDE.map((g) => g[0])); for (const w of 'emp') assert.ok(MORE.filter((m) => m[4].includes(w)).length >= 5, w); assert.equal(new Set(MORE.map((m) => m[0])).size, MORE.length); for (const m of MORE) assert.ok(G.has(m[3]), m[0]); });
