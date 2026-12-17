import test from 'node:test'; import assert from 'node:assert/strict'; import * as M from '../src/mesh.js';
// rovná deska 4 × 4 pole, vodorovný spoj uprostřed a k němu shora jeden svislý
const plate = () => { const P = [], T = []; for (let y = 0; y <= 4; y++) for (let x = 0; x <= 4; x++) P.push(10 * x, 10 * y, 0); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const a = 5 * y + x; T.push(a, a + 1, a + 6, a, a + 6, a + 5); } return M.makeMesh(P, T); };
test('spoj přicházející na průběžnou hranu dostane čárku, rohy ne', () => {
  const m = plate(); m.S = new Set([[10, 11], [11, 12], [12, 13], [13, 14], [12, 17], [17, 22]].map(([a, b]) => M.key(a, b))); const L = M.meets(m); assert.equal(L.length, 1); assert.equal(L[0][0], 12); assert.deepEqual([...L[0].slice(1)].sort((a, b) => a - b), [10, 14]);
  m.S.add(M.key(12, 7)).add(M.key(7, 2)); assert.equal(M.meets(m).length, 0, 'křížení čtyř rohů čárku nepotřebuje');
});
