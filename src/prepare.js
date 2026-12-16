// Načtení souboru a příprava pracovní sítě
import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshBVH } from 'three-mesh-bvh';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { weld, makeMesh, bbox, faceData, cutByField, keepFaces, edgeMap, unkey, dropCrumbs } from './mesh.js';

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
  return { ...normalize(P, T, ext === 'stl'), meters: ext === 'glb' || ext === 'gltf' };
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

// Vyřízne otvor podle funkce polohy (ukázková maska)
export function trim(m, fn) {
  const f = new Float64Array(m.P.length / 3); for (let v = 0; v < f.length; v++) f[v] = fn(m.P[3 * v], m.P[3 * v + 1], m.P[3 * v + 2]);
  const r = cutByField(m, f, { mark: false });
  return keepFaces(r, (t) => r.f[r.T[3 * t]] + r.f[r.T[3 * t + 1]] + r.f[r.T[3 * t + 2]] > 0);
}

// Nejbližší ploška sítě pro řadu bodů
export function nearestFace(m) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(m.P), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(m.T), 1)); const bvh = new MeshBVH(g, { indirect: true }), p = new THREE.Vector3(), r = {}; return (x, y, z) => bvh.closestPointToPoint(p.set(x, y, z), r)?.faceIndex ?? -1;
}

// Modely na 3D tisk mají stěnu zvenku i zevnitř. Najde vnitřní stěnu i s úzkým lemem, vrací plošky k odebrání.
export function innerWall(src, mask) {
  const m = makeMesh(src.P, src.T), { N, C, A } = faceData(m), n = A.length, b = bbox(m.P), c = b.mid.slice(); if (mask) c[2] = b.lo[2] - b.size[2] * 0.1; const s = new Float64Array(n), nb = Array.from({ length: n }, () => []), dot = (f, g) => N[3 * f] * N[3 * g] + N[3 * f + 1] * N[3 * g + 1] + N[3 * f + 2] * N[3 * g + 2];
  for (const L of edgeMap(m).values()) if (L.length === 2) { nb[L[0]].push(L[1]); nb[L[1]].push(L[0]); }
  for (let f = 0; f < n; f++) { const d = [0, 1, 2].map((i) => C[3 * f + i] - c[i]), l = Math.hypot(...d) || 1; s[f] = (N[3 * f] * d[0] + N[3 * f + 1] * d[1] + N[3 * f + 2] * d[2]) / l; }
  for (let i = 0; i < 25; i++) { const q = s.slice(); for (let f = 0; f < n; f++) { let x = q[f], w = 1; for (const g of nb[f]) { const k = Math.max(0, dot(f, g)) ** 4; x += k * q[g]; w += k; } s[f] = x / w; } }
  const sel = Uint8Array.from(s, (x) => (x < -0.05 ? 1 : 0)), got = sel.reduce((a, x, f) => a + x * A[f], 0) / A.reduce((a, x) => a + x, 0); if (got < 0.06) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(m.P), 3)); g.setIndex(new THREE.BufferAttribute(m.T.slice(), 1)); const bvh = new MeshBVH(g), ray = new THREE.Ray(), t = [];
  for (let f = 0; f < n; f += Math.max(1, Math.floor(n / 900))) if (sel[f]) { const d = [0, 1, 2].map((i) => -N[3 * f + i]); ray.origin.set(...[0, 1, 2].map((i) => C[3 * f + i] + 0.02 * d[i])); ray.direction.set(...d); const h = bvh.raycastFirst(ray, THREE.DoubleSide); if (h) t.push(h.distance); }
  if (t.length > 4) { const w = t.sort((a, b2) => a - b2)[t.length >> 1] * 1.5, q = []; if (w < 30) { for (let f = 0; f < n; f++) if (sel[f] && nb[f].some((x) => !sel[x])) q.push([f, f, false]); while (q.length) { const [f, s0, rim] = q.pop(); for (const x of nb[f]) { if (sel[x] || Math.hypot(C[3 * x] - C[3 * s0], C[3 * x + 1] - C[3 * s0 + 1], C[3 * x + 2] - C[3 * s0 + 2]) > w || (rim && dot(f, x) < 0.75)) continue; sel[x] = 1; q.push([x, s0, true]); } } } }
  return sel;
}

// Model pro 3D tisk má dvě stěny. Když vnitřní kopíruje vnější v malé vzdálenosti, nechá jen vnější.
export function outerOnly(src, dbg = null) {
  const m = makeMesh(src.P, src.T), { A, C, N } = faceData(m), tot = A.reduce((s, x) => s + x, 0), size = Math.sqrt(tot / 2), E = edgeMap(m);
  // Vnitřní stěna je dutá, vnější vypouklá. U tenkého plného tvaru (roh, ucho) jsou vypouklé obě strany, tam se nic nebere.
  const hollow = (s) => { const H = [0, 0]; for (const [k, L] of E) { if (L.length !== 2 || s[L[0]] !== s[L[1]]) continue; const [f, g] = L, [a, b] = unkey(k), d = Math.max(-1, Math.min(1, N[3 * f] * N[3 * g] + N[3 * f + 1] * N[3 * g + 1] + N[3 * f + 2] * N[3 * g + 2])), x = [0, 1, 2].reduce((q, i) => q + N[3 * f + i] * (C[3 * g + i] - C[3 * f + i]), 0); if (d > 0.5) H[s[f] ? 1 : 0] += Math.acos(d) * Math.hypot(m.P[3 * a] - m.P[3 * b], m.P[3 * a + 1] - m.P[3 * b + 1], m.P[3 * a + 2] - m.P[3 * b + 2]) * (x > 0 ? -1 : 1); } if (dbg) (dbg.h ||= []).push([+(H[1] / H[0]).toFixed(2), +H[0].toFixed(0)]); return H[0] > 0.5 * size && H[1] < -0.35 * H[0]; };
  for (const front of [true, false]) {
    const s = innerWall(src, front); if (!s) continue; const part = s.reduce((a, x, f) => a + x * A[f], 0) / tot; if (part < 0.25 || part > 0.58 || !hollow(s)) continue;
    const r = dropCrumbs(keepFaces(m, (f) => !s[f]), 0.01), pr = projector(r), D = []; for (let f = 0, k = Math.max(1, Math.floor(A.length / 2500)); f < A.length; f += k) if (s[f]) { const q = [C[3 * f], C[3 * f + 1], C[3 * f + 2]], p = pr(q); D.push(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / size); } D.sort((a, b) => a - b);
    if (D.length > 10 && D[D.length >> 1] < 0.07 && D[Math.floor(D.length * 0.9)] < 0.16) return { P: r.P, T: r.T };
  } return null;
}
