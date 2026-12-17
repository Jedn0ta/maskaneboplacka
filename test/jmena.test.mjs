// Jména dílů a tváře z pásů
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../src/mesh.js'; import { MASKS, maskMesh, maskCage } from '../src/masks.js'; import { build } from '../src/maker.js'; import { plusSpec } from '../src/plus.js'; import { zones, pieceNames } from '../src/names.js';

const sym = { axis: 0, at: 0 }, same = (p) => p;
function named(k, level = 0) { const own = typeof k === 'object', L = own ? build(k) : MASKS[k].make(), s = !own && MASKS[k].half ? null : sym, c = maskCage(maskMesh(L, level, own ? undefined : MASKS[k].c), s), r = M.pieces(c), { id: cid } = M.components(c), part = []; r.id.forEach((p, f) => { part[p] = cid[f]; }); return { c, L, part, n: part.length, ...pieceNames(c, r.id, part, zones(L, same, own ? '' : k), { sym: s, kind: MASKS[k]?.kind }) }; }

test('každý díl hotové masky má jméno a v jednom kuse se neopakuje', () => {
  for (const k in MASKS) { const { full, n, part } = named(k); assert.equal(full.length, n, k); assert.ok(full.every((t) => t && t[0] === t[0].toUpperCase()), `${k}: ${full}`); assert.equal(new Set(full.map((t, i) => part[i] + t)).size, n, `${k}: ${full}`); }
});
test('jména odpovídají místu na obličeji', () => {
  for (const [k, must] of [['face', ['Čelo uprostřed', 'Pod okem', 'Líc', 'Spodní líc', 'Bok tváře', 'Rty']], ['wolf', ['Pod okem', 'Líc', 'Bok čumáku', 'Nos']], [plusSpec(), ['Křídlo nosu', 'Dolní víčko', 'Pod okem', 'Líc', 'Spodní líc', 'Bok tváře', 'Čelist']]]) { const { full } = named(k); for (const t of must) assert.ok(full.some((x) => x.startsWith(t)), `${k.fam || k}: chybí ${t}, je ${full}`); }
  const lion = named('lion').full; assert.equal(lion.filter((t) => t.startsWith('Hříva')).length, 3); assert.ok(lion.some((t) => t.startsWith('Ucho')));
});
test('tvář zvířat je z pásů: žádný díl tváře nezabere víc než 62 cm²', () => {
  for (const k of ['fox', 'wolf', 'dog', 'cat', 'bear', 'panda', 'rabbit', 'lion', 'pig', 'horse', 'bull', 'deer', 'owl', 'eagle', 'shark']) { const { c, full } = named(k), r = M.pieces(c); r.info.forEach((p, i) => { if (/^(Pod okem|Líc|Spodní líc|Bok tváře)/.test(full[i])) assert.ok(p.area < 6200, `${k} ${full[i]} ${(p.area / 100).toFixed(0)} cm²`); }); assert.ok(['Pod okem', 'Líc'].every((t) => full.some((x) => x.startsWith(t))), `${k}: ${full}`); }
});
