import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three'; import { Soft } from '../src/soft.js';
test('náhradní vykreslení bez WebGL: bližší plocha zakryje vzdálenější, odvrácená strana i zrcadlo se kreslí', () => {
  globalThis.document = { createElement: () => ({ style: {}, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }), putImageData() {} }) }) };
  const r = new Soft(), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, 5, 8000); c.position.set(0, 0, 400); c.lookAt(0, 0, 0); r.setSize(60, 60, false);
  const plate = (color, z, size, mirror) => { const g = new THREE.PlaneGeometry(size, size), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })); m.position.z = z; if (mirror) m.scale.x = -1; s.add(m); };
  plate('#ff0000', 0, 160); plate('#00ff00', 40, 60, true); plate('#0000ff', -50, 400); r.render(s, c); const at = (x, y) => { const p = r.px[y * 60 + x]; return [p & 255, p >> 8 & 255, p >> 16 & 255]; };
  assert.deepEqual(at(30, 30), [0, 255, 0]); assert.deepEqual(at(14, 30), [255, 0, 0]); assert.deepEqual(at(2, 2), [0, 0, 255]);
});
