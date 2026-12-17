// Svalnatá těla: každý sval je vyklenutý a mezi svaly je žlábek se spojem
import test from 'node:test'; import assert from 'node:assert/strict';
import { torso, limb, shoulder, LIMB } from '../src/body.js'; import { pads } from '../src/muscle.js';
const r = (p) => Math.hypot(p[0], p[2]);
test('břicho má dva sloupce cihliček se žlábky', () => { const { p, e } = torso('hero'); for (const [a, b, m] of [['rA', 'rB', 'bricho2'], ['rB', 'rC', 'bricho3'], ['rC', 'rD', 'bricho4']]) { const top = p[m + '.s0'][2]; assert.ok(top > p[a][2] + 7 && top > p[b][2] + 7, m); } const has = (a, b) => e.some(([x, y, l]) => l <= 0 && ((x === a && y.startsWith(a)) || x === a || y === a) && b); for (const k of ['rA', 'rB', 'rC', 'rD']) assert.ok(has(k, 1), k); });
test('prsní sval vystupuje nad hrudní kost i žebra', () => { for (const id of ['hero', 'obr', 'stihle']) { const { p } = torso(id); assert.ok(p['prsa.s1'][2] > p.p3[2] + 12, id); assert.ok(r(p['siroky.s0']) > r(p.L4) + 15, id + ' záda'); } });
test('svaly na rukách a nohách drží na trubce, spoje vedou po okrajích', () => { for (const k in LIMB) { const [m] = limb(k, 'sval'); assert.ok(m.P.every(Number.isFinite) && m.T.length > 300, k); } assert.ok(shoulder('sval')[0].E.length); for (const id of ['paze', 'predlokti', 'stehno', 'holen', 'ramena']) pads(id, (a, t, h) => [(60 + h) * Math.sin(a), -300 * t, (60 + h) * Math.cos(a)]); });
