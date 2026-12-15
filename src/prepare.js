// Načtení souboru a příprava pracovní sítě
import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshBVH } from 'three-mesh-bvh';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { weld, orient, makeMesh, smooth, refine, bbox, faceData, compact, cutByField, keepFaces, relaxInterior } from './mesh.js';

export async function readFile(name, buf) {
  const ext = name.toLowerCase().split('.').pop(); let root;
  if (ext === 'stl' || ext === 'obj') {
    try { root = ext === 'stl' ? new THREE.Mesh(new STLLoader().parse(buf)) : new OBJLoader().parse(new TextDecoder().decode(buf)); } catch { throw new Error(`Soubor ${ext.toUpperCase()} se nepodařilo přečíst. Zkus ho z programu uložit znovu.`); }
  }
  else if (ext === 'glb' || ext === 'gltf') {
    const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
    try { root = (await L.parseAsync(buf, '')).scene; } catch (e) {
      if (/draco/i.test(e.message)) throw new Error('Tenhle GLB je zabalený kompresí Draco, kterou neumím. Ulož ho bez komprese, nebo jako OBJ či STL.');
      if (ext === 'gltf') throw new Error('Soubor GLTF se odkazuje na další soubory. Ulož model jako GLB, ten má všechno v sobě.');
      throw new Error('Soubor GLB se nepodařilo přečíst.');
    }
  } else throw new Error('Umím soubory OBJ, STL a GLB. Jiné formáty převede třeba Blender.');
  root.updateMatrixWorld(true);
  const P = [], T = [], v = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index, b = P.length / 3, flip = o.matrixWorld.determinant() < 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); }
    const n = ix ? ix.count : p.count;
    for (let i = 0; i + 2 < n; i += 3) { const a = ix ? ix.getX(i) : i, c = ix ? ix.getX(i + 1) : i + 1, d = ix ? ix.getX(i + 2) : i + 2; T.push(b + a, b + (flip ? d : c), b + (flip ? c : d)); }
  });
  if (T.length < 12 || P.some((x) => !Number.isFinite(x))) throw new Error('V souboru není žádný použitelný 3D tvar.');
  return normalize(P, T, ext === 'stl');
}

// Střed do nuly, úhlopříčka 300 jednotek
export function normalize(P, T, zUp = false) {
  const Q = new Float64Array(P.length);
  for (let i = 0; i < P.length; i += 3) { Q[i] = P[i]; Q[i + 1] = zUp ? P[i + 2] : P[i + 1]; Q[i + 2] = zUp ? -P[i + 1] : P[i + 2]; }
  const b = bbox(Q), d = Math.hypot(...b.size), s = 300 / d;
  for (let i = 0; i < Q.length; i++) Q[i] = (Q[i] - b.mid[i % 3]) * s;
  const w = weld(Q, T, 300 * 2e-5);
  return { P: Float64Array.from(w.P), T: Uint32Array.from(w.T), unit: 1 / s, zUp };
}

export function projector(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(m.P), 3)); g.setIndex(new THREE.BufferAttribute(m.T.slice(), 1));
  const bvh = new MeshBVH(g), p = new THREE.Vector3(), r = {};
  return (q) => { p.set(q[0], q[1], q[2]); const h = bvh.closestPointToPoint(p, r); return h ? [h.point.x, h.point.y, h.point.z] : q; };
}

export const WORK = 20000;
export const edgeFor = (m, n = WORK) => Math.sqrt(2.309 * faceData(m).A.reduce((s, x) => s + x, 0) / n);

// detail 0–100: 0 = hodně hranatý tvar, 100 = co nejvěrnější
export async function prepare(raw, detail, smoothing) {
  await MeshoptSimplifier.ready;
  let m = smooth(makeMesh(raw.P, raw.T), smoothing);
  // do 60 se zjednodušuje na počet plošek (hranatý vzhled), výš podle dovolené odchylky tvaru
  const simp = (count, err) => { const [ix] = MeshoptSimplifier.simplify(m.T, Float32Array.from(m.P), 3, Math.min(m.T.length, count * 3), err, []); if (ix.length >= 12) m = compact(makeMesh(m.P, ix)); };
  const few = Math.round(120 * Math.pow(30, Math.min(detail, 60) / 60));
  if (detail < 60) { if (m.T.length / 3 > few) simp(few, 1); } else { simp(few, 0.0003 + (100 - detail) / 40 * 0.001); if (m.T.length / 3 > 45000) simp(45000, 1); }
  m = orient(m);
  const shown = m.T.length / 3, project = projector(m);
  m = refine(m, edgeFor(m), project);
  return { mesh: m, project, shape: shown };
}

// Vyřízne otvor podle funkce polohy (ukázková maska)
export function trim(m, fn) {
  const f = new Float64Array(m.P.length / 3); for (let v = 0; v < f.length; v++) f[v] = fn(m.P[3 * v], m.P[3 * v + 1], m.P[3 * v + 2]);
  const r = cutByField(m, f, { mark: false });
  return keepFaces(r, (t) => r.f[r.T[3 * t]] + r.f[r.T[3 * t + 1]] + r.f[r.T[3 * t + 2]] > 0);
}
export const retidy = (m, project) => { m = refine(m, edgeFor(m), project); relaxInterior(m, 1, project); return m; };
