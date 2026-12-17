// 3D pohled studia: pěna, kostra, švy, výběr, táhlo, podložka, hlava
import { Soft } from './soft.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { edgeMap, unkey, key, seamLines, meets, dist } from './mesh.js';

export const COL = { foam: '#454b4e', silver: '#f1f3f0', acc: '#ff7a2f', hover: '#f4c20d', bad: '#f4c20d' };
const TONES = [0, 0.05, -0.045, 0.09, 0.025, -0.02, 0.07];
export const TINT = ['#79a888', '#d3aa50', '#b7cbdd', '#c77a63', '#a08fc4', '#a3af5c', '#5fb0a8', '#c4956a', '#b97794', '#a7a096'];
const TC = TINT.map((c) => new THREE.Color(c));

export class View {
  constructor(el) {
    this.el = el; let r; try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { r = new Soft(); this.soft = true; } this.r = r; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setClearColor(0, 0); el.prepend(r.domElement); this.cv = r.domElement;
    // grafika spadla za běhu: počkat na obnovení, jinak kreslit náhradně pod původní plátno, které dál chytá myš
    if (!this.soft) { let t = 0; this.cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); clearTimeout(t); t = setTimeout(() => this.fallback(), 1200); }); this.cv.addEventListener('webglcontextrestored', () => { clearTimeout(t); this.draw(); }); }
    const s = this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 5, 8000); this.cam.position.set(230, 330, 900);
    s.add(new THREE.HemisphereLight('#ffffff', '#93a0b3', 2.1)); const k = new THREE.DirectionalLight('#fffaf0', 2.3); k.position.set(-300, 500, 420); s.add(k); const b = new THREE.DirectionalLight('#dfeaff', 1); b.position.set(300, 200, -400); s.add(b);
    this.ctl = new OrbitControls(this.cam, this.cv); this.ctl.enableDamping = false; this.ctl.maxDistance = 5000; this.ctl.minDistance = 25; this.ctl.target.set(0, 100, 0); this.ctl.update(); this.ctl.addEventListener('change', () => this.draw());
    this.g = new THREE.Group(); this.tw = new THREE.Group(); this.tw.matrixAutoUpdate = false; this.g.add(this.tw); s.add(this.g);
    this.foam = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
    const lm = (color, w, o = {}) => new LineMaterial({ color, linewidth: w, side: THREE.DoubleSide, ...o });
    this.L = {}; for (const [n, m] of Object.entries({ wire: lm('#ffffff', 1, { transparent: true, opacity: 0.3 }), hard: lm('#9fb9ff', 2), rim: lm('#ffffff', 1.6, { transparent: true, opacity: 0.75 }), seam: lm(COL.silver, 3), tick: lm(COL.silver, 3), loose: lm(COL.bad, 3), esel: lm(COL.acc, 5), psel: lm('#ffffff', 6), hover: lm(COL.hover, 5), axis: lm(COL.hover, 2, { depthTest: false }) })) this.L[n] = this.line(m);
    const disc = document.createElement('canvas'); disc.width = disc.height = 32; const x = disc.getContext('2d'); x.beginPath(); x.arc(16, 16, 13, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 4; x.strokeStyle = 'rgba(14,26,44,.95)'; x.stroke(); const tex = new THREE.CanvasTexture(disc);
    this.D = {}; for (const [n, c, size] of [['dots', '#ffffff', 7], ['dsel', COL.acc, 12], ['dhov', COL.hover, 13]]) { const m = new THREE.PointsMaterial({ color: c, size, sizeAttenuation: false, map: tex, alphaTest: 0.4, transparent: true }); this.D[n] = [this.g, this.tw].map((p) => { const o = new THREE.Points(new THREE.BufferGeometry(), m); o.frustumCulled = false; o.visible = false; o.renderOrder = 3; p.add(o); return o; }); }
    this.head = null; this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this.piv = new THREE.Object3D(); s.add(this.piv); this.tc = new TransformControls(this.cam, this.cv); this.tc.setSize(0.85); s.add(this.tc.getHelper()); this.tc.enabled = false; this.tc.addEventListener('change', () => this.draw()); this.tc.addEventListener('dragging-changed', (e) => { this.ctl.enabled = !e.value; });
    new ResizeObserver(() => this.resize()).observe(el); this.resize();
  }
  line(mat) { const L = [this.g, this.tw].map((p) => { const l = new LineSegments2(new LineSegmentsGeometry(), mat); l.visible = false; l.frustumCulled = false; p.add(l); return l; }); return L; }
  setLine(n, a) { const [l, t] = this.L[n]; l.visible = t.visible = a.length > 0; if (a.length) { l.geometry.dispose(); l.geometry = t.geometry = new LineSegmentsGeometry().setPositions(a); } }
  setDots(n, a) { for (const o of this.D[n]) { o.visible = a.length > 0; } if (a.length) { const g = this.D[n][0].geometry; g.dispose(); const q = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); for (const o of this.D[n]) o.geometry = q; } }
  resize() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setSize(w, h); this.cam.aspect = w / h; if (this.off) this.cam.setViewOffset(w, h, this.off, 0, w, h); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); for (const [l] of Object.values(this.L)) l.material.resolution.set(w, h); this.draw(); }
  fallback() { if (this.soft) return; this.soft = true; this.r = new Soft(); this.r.setPixelRatio(1); this.el.insertBefore(this.r.domElement, this.cv); this.cv.style.opacity = 0; this.resize(); this.onsoft?.(); }
  draw() { if (!this.q) this.q = requestAnimationFrame(() => { this.q = 0; this.render(); }); }
  render() { this.r.render(this.s, this.cam); this.after?.(); }

  // Nová topologie: jemná síť + kostra
  load(fine, cage) {
    this.fine = fine; this.glued = null; const { T, P } = fine.mesh, n = T.length; this.inc = Array.from({ length: P.length / 3 }, () => []); for (let i = 0; i < n; i++) this.inc[T[i]].push((i / 3) | 0);
    const g = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'color']) g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(3 * n), 3));
    if (this.mesh) { this.mesh.geometry.dispose(); this.g.remove(this.mesh); this.tw.remove(this.ghost); } this.mesh = new THREE.Mesh(g, this.foam); this.ghost = new THREE.Mesh(g, this.foam); for (const m of [this.mesh, this.ghost]) { m.raycast = acceleratedRaycast; m.frustumCulled = false; } this.g.add(this.mesh); this.tw.add(this.ghost);
    this.wireOf = new Map(); for (const [k, o] of fine.wire) (this.wireOf.get(o) || this.wireOf.set(o, []).get(o)).push(k); this.move(cage, true);
  }
  // Jen posunuté body
  move(cage, settle = false) {
    this.cage = cage; const { T } = this.fine.mesh, P = this.glued || this.fine.mesh.P, n = T.length / 3, g = this.mesh.geometry, pos = g.attributes.position.array, nor = g.attributes.normal.array, fn = new Float32Array(3 * n), ln = new Float32Array(n);
    for (let f = 0; f < n; f++) { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; fn[3 * f] = uy * vz - uz * vy; fn[3 * f + 1] = uz * vx - ux * vz; fn[3 * f + 2] = ux * vy - uy * vx; ln[f] = Math.hypot(fn[3 * f], fn[3 * f + 1], fn[3 * f + 2]) || 1; }
    this.vn = new Float32Array(P.length);
    for (let i = 0; i < 3 * n; i++) { const v = 3 * T[i], f = (i / 3) | 0, j = 3 * i; pos[j] = P[v]; pos[j + 1] = P[v + 1]; pos[j + 2] = P[v + 2]; let x = 0, y = 0, z = 0; for (const h of this.inc[T[i]]) if ((fn[3 * f] * fn[3 * h] + fn[3 * f + 1] * fn[3 * h + 1] + fn[3 * f + 2] * fn[3 * h + 2]) / ln[f] / ln[h] > 0.94) { x += fn[3 * h]; y += fn[3 * h + 1]; z += fn[3 * h + 2]; } const l = Math.hypot(x, y, z) || 1; nor[j] = x / l; nor[j + 1] = y / l; nor[j + 2] = z / l; this.vn[v] += fn[3 * f]; this.vn[v + 1] += fn[3 * f + 1]; this.vn[v + 2] += fn[3 * f + 2]; }
    for (let v = 0; v < P.length; v += 3) { const l = Math.hypot(this.vn[v], this.vn[v + 1], this.vn[v + 2]) || 1; this.vn[v] /= l; this.vn[v + 1] /= l; this.vn[v + 2] /= l; }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; if (settle) g.boundsTree = new MeshBVH(g, { indirect: true });
  }
  // o: { scale, org, sym, pc, hi, near, show: {wire,dots,tick,tint}, sel: {mode,set}, xray }
  paint(o) {
    this.o = o; const { cage } = this; this.g.scale.setScalar(o.scale); this.g.position.set(...o.org.map((x) => x * o.scale)); this.ghost.visible = !!o.sym; this.tw.visible = !!o.sym;
    if (o.sym) { const s = [1, 1, 1], t = [0, 0, 0]; s[o.sym.axis] = -1; t[o.sym.axis] = 2 * o.sym.at; this.tw.matrix.makeScale(...s).setPosition(...t); this.tw.matrixWorldNeedsUpdate = true; } this.g.updateMatrixWorld(true);
    const c = this.mesh.geometry.attributes.color, base = new THREE.Color(COL.foam), acc = new THREE.Color(COL.acc), grey = new THREE.Color(), t = new THREE.Color(), Fc = o.focus?.size ? o.focus : null, n = cage.T.length / 3, col = new Float32Array(3 * n), many = o.pc.list.length > 1;
    for (let f = 0; f < n; f++) { const p = o.pc.id[f]; if (o.show.tint && many) t.copy(TC[p % TC.length]); else { t.copy(base); if (many) t.offsetHSL(0, 0, TONES[p % TONES.length]); } // vybraný díl svítí, ostatní zblednou, sousedi o něco míň
      if (Fc?.has(p) || p === o.hi) t.copy(acc); else if (Fc) { const l = 0.3 * t.r + 0.59 * t.g + 0.11 * t.b; grey.setRGB(0.1 + 0.5 * l, 0.115 + 0.52 * l, 0.14 + 0.56 * l); t.lerp(grey, o.near?.has(p) ? 0.72 : 0.94); } if (o.sel.mode === 'f' && o.sel.set.has(f)) t.copy(acc); t.toArray(col, 3 * f); }
    const par = this.fine.par; for (let i = 0; i < par.length; i++) { const f = 3 * par[i]; for (let j = 0; j < 3; j++) c.setXYZ(3 * i + j, col[f], col[f + 1], col[f + 2]); } c.needsUpdate = true;
    for (const L of Object.values(this.D)) for (const d of L) d.material.depthTest = !o.xray; this.lines(); this.draw();
  }
  seg(out, a, b, l = 0.3) { const P = this.glued || this.fine.mesh.P, h = l / this.o.scale; for (const v of [a, b]) for (let d = 0; d < 3; d++) out.push(P[3 * v + d] + h * this.vn[3 * v + d]); }
  onMid(k) { const s = this.o.sym; return s && unkey(k).every((v) => Math.abs(this.cage.P[3 * v + s.axis] - s.at) < 1e-6 * (Math.abs(s.at) + 1e3)); }
  wires(keys, l = 0.3) { const a = []; for (const k of keys) for (const q of this.wireOf.get(k) || []) { this.seg(a, ...unkey(q), l); this.seg(a, ...unkey(q), -l); } return a; }
  // Poloha bodu kostry na povrchu (body kostry mají v jemné síti stejné číslo)
  at(v) { const P = this.glued || this.fine.mesh.P; return [P[3 * v], P[3 * v + 1], P[3 * v + 2]]; }
  dotsOf(V) { const a = [], h = 0.5 / this.o.scale; for (const v of V) { const p = this.at(v); a.push(p[0] + h * this.vn[3 * v], p[1] + h * this.vn[3 * v + 1], p[2] + h * this.vn[3 * v + 2]); } return a; }
  lines() {
    const { cage: c, o } = this, E = edgeMap(c), W = [], R = [], Hh = [], ok = [], bad = []; for (const [k, L] of E) { if (c.S.has(k)) (o.pc.loose.has(k) ? bad : ok).push(k); else if (L.length === 1) R.push(k); else if (c.H.has(k)) Hh.push(k); else W.push(k); if (c.S.has(k) && c.H.has(k)) Hh.push(k); }
    this.setLine('wire', o.show.wire ? this.wires(W, 0.2) : []); this.setLine('hard', o.show.wire ? this.wires(Hh, 0.25) : []); this.setLine('rim', this.wires(R)); this.setLine('seam', this.wires(ok, 0.35)); this.setLine('loose', this.wires(bad, 0.4)); { const K = []; if (o.focus?.size) for (const [k, L] of E) { const a = o.focus.has(o.pc.id[L[0]]), b = L.length > 1 && o.focus.has(o.pc.id[L[1]]); if (a !== b && !(L.length === 1 && this.onMid(k))) K.push(k); } this.setLine('psel', this.wires(K, 0.6)); } this.setLine('esel', o.sel.mode === 'e' ? this.wires(o.sel.set, 0.6) : []);
    const V = o.show.dots ? [...new Set(c.T)] : []; this.setDots('dots', this.dotsOf(o.sel.mode === 'v' ? V.filter((v) => !o.sel.set.has(v)) : V)); this.setDots('dsel', o.sel.mode === 'v' ? this.dotsOf(o.sel.set) : []); this.ticks();
  }
  ticks() {
    const o = this.o, out = [], m = this.fine.mesh, s = o.scale, P = this.glued || m.P; if (!o.show.tick) return this.setLine('tick', []);
    const bd = new Set(); for (const [k, L] of edgeMap(m)) if (L.length === 1) for (const v of unkey(k)) bd.add(v);
    for (const ln of seamLines(m.S, bd)) { const A = [0]; for (let i = 1; i < ln.length; i++) A.push(A[i - 1] + dist(P, ln[i - 1], ln[i]) * s); const L = A.at(-1), w0 = o.step || 45, n = L < 0.66 * w0 ? 0 : Math.max(1, Math.round(L / w0) - 1); let j = 0;
      for (let q = 1; q <= n; q++) { const x = L * q / (n + 1); while (A[j + 1] < x) j++; const a = ln[j], b = ln[j + 1], t = (x - A[j]) / (A[j + 1] - A[j] || 1), g = (Q) => [0, 1, 2].map((d) => Q[3 * a + d] + t * (Q[3 * b + d] - Q[3 * a + d])), p = g(P), N = g(this.vn), u = [0, 1, 2].map((d) => P[3 * ln[Math.min(ln.length - 1, j + 2)] + d] - P[3 * ln[Math.max(0, j - 1)] + d]), w = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]], l = Math.hypot(...w) || 1; for (const y of [1, -1]) for (const z of [-1, 1]) for (let d = 0; d < 3; d++) out.push(p[d] + z * 4 / s * w[d] / l + y * 0.6 / s * N[d]); } }
    // tam, kde na průběžnou hranu přijde spoj sousedů
    for (const [v, a, b] of meets(m, P, bd)) { const N = [0, 1, 2].map((d) => this.vn[3 * v + d]), u = [0, 1, 2].map((d) => P[3 * b + d] - P[3 * a + d]), w = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]], l = Math.hypot(...w) || 1; for (const y of [1, -1]) for (const z of [-1, 1]) for (let d = 0; d < 3; d++) out.push(P[3 * v + d] + z * 4 / s * w[d] / l + y * 0.6 / s * N[d]); }
    this.setLine('tick', out);
  }
  hover(h) { const k = h ? h.kind + h.id : ''; if (k === this.hk) return; this.hk = k; this.setLine('hover', h?.kind === 'e' ? this.wires([].concat(h.id), 0.6) : h?.kind === 'f' ? this.wires([0, 1, 2].map((i) => key(this.cage.T[3 * h.id + i], this.cage.T[3 * h.id + (i + 1) % 3])), 0.6) : h?.kind === 'path' ? this.wires(h.keys, 0.6) : []); this.setDots('dhov', h?.kind === 'v' ? this.dotsOf([h.id]) : h?.kind === 'path' ? this.dotsOf(h.ends) : []); this.draw(); }
  axis(pts) { const a = []; for (let i = 1; i < (pts?.length || 0); i++) a.push(...pts[i - 1], ...pts[i]); this.setLine('axis', a); this.L.axis[1].visible = false; this.draw(); }

  // --- míření ---------------------------------------------------------------
  ndc(x, y) { const b = this.cv.getBoundingClientRect(); return new THREE.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2); }
  aim(x, y) { this.ray.setFromCamera(this.ndc(x, y), this.cam); return this.ray.ray; }
  cast() { if (!this.mesh) return null; let b = null; for (const [m, tw] of [[this.mesh, false], [this.ghost, true]]) { if (tw && !this.o.sym) continue; const h = this.ray.intersectObject(m, false)[0]; if (h && (!b || h.distance < b.distance)) b = { ...h, tw }; } return b; }
  // Co je pod ukazatelem: ploška kostry, místo v ní a bod na povrchu
  hit(x, y) {
    this.aim(x, y); const h = this.cast(); if (!h) return null; const p = this.g.worldToLocal(h.point.clone()); if (h.tw) p.setComponent(this.o.sym.axis, 2 * this.o.sym.at - p.getComponent(this.o.sym.axis));
    const { mesh: m, par, B } = this.fine, i = 3 * h.faceIndex, V = [0, 1, 2].map((j) => new THREE.Vector3().fromArray(m.P, 3 * m.T[i + j])), w = THREE.Triangle.getBarycoord(p, ...V, new THREE.Vector3()) || new THREE.Vector3(1, 0, 0), f = par[h.faceIndex], b = [0, 1, 2].map((j) => w.x * B[3 * i + j] + w.y * B[3 * (i + 1) + j] + w.z * B[3 * (i + 2) + j]), C = this.cage;
    return { f, tw: h.tw, q: p.toArray(), p: [0, 1, 2].map((d) => b.reduce((s, x2, j) => s + x2 * C.P[3 * C.T[3 * f + j] + d], 0)), world: h.point, d: h.distance };
  }
  world(p, tw = false) { const v = new THREE.Vector3(...p); if (tw) v.setComponent(this.o.sym.axis, 2 * this.o.sym.at - v.getComponent(this.o.sym.axis)); return this.g.localToWorld(v); }
  visible(p, tw = false, slack = 2.2) { const w = this.world(p, tw), o = this.cam.position, d = w.clone().sub(o), L = d.length(); this.ray.set(o, d.divideScalar(L)); const h = this.cast(); return !h || h.distance > L - slack; }
  scr(p, tw = false) { const w = this.world(p, tw).project(this.cam), b = this.cv.getBoundingClientRect(); return [(w.x + 1) / 2 * b.width + b.left, (1 - w.y) / 2 * b.height + b.top, w.z]; }
  sides() { return this.o.sym ? [false, true] : [false]; }
  pickV(x, y, R = 14) { let b = null; const L = []; for (const v of new Set(this.cage.T)) for (const tw of this.sides()) { const [X, Y, z] = this.scr(this.at(v), tw), e = Math.hypot(X - x, Y - y); if (z < 1 && e < R) L.push([e, v, tw]); } L.sort((a, c) => a[0] - c[0]); for (const [, v, tw] of L) if (this.o.xray || this.visible(this.at(v), tw)) { b = { kind: 'v', id: v, tw }; break; } return b; }
  pickE(x, y, R = 11) { const L = []; for (const k of edgeMap(this.cage).keys()) { const [a, b] = unkey(k), A = this.at(a), B = this.at(b); for (const tw of this.sides()) { const p = this.scr(A, tw), q = this.scr(B, tw); if (p[2] > 1 || q[2] > 1) continue; const ux = q[0] - p[0], uy = q[1] - p[1], t = Math.max(0.08, Math.min(0.92, ((x - p[0]) * ux + (y - p[1]) * uy) / (ux * ux + uy * uy || 1))), e = Math.hypot(p[0] + t * ux - x, p[1] + t * uy - y); if (e < R) L.push([e, k, tw, A.map((c, d) => c + t * (B[d] - c))]); } } L.sort((a, c) => a[0] - c[0]); for (const [, k, tw, p] of L) if (this.o.xray || this.visible(p, tw, 6)) return { kind: 'e', id: k, tw, p }; return null; }
  planeThrough(a, b) { const un = (q) => { const n = this.ndc(...q); return new THREE.Vector3(n.x, n.y, 0.5).unproject(this.cam); }, I = this.g.matrixWorld.clone().invert(), [A, B, O] = [un(a), un(b), this.cam.position.clone()].map((v) => v.applyMatrix4(I)), n = A.sub(O).cross(B.sub(O)).normalize(); return [n.x, n.y, n.z, -n.dot(O)]; }
  // Posun v rovině obrazovky z bodu start (svět) na místo ukazatele, v souřadnicích kostry
  slide(start, x, y) { const n = this.cam.getWorldDirection(new THREE.Vector3()), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, start), p = this.aim(x, y).intersectPlane(pl, new THREE.Vector3()); return p ? p.sub(start).divideScalar(this.o.scale).toArray() : [0, 0, 0]; }
  // Posun po přímce: start (svět) + t·dir
  along(start, dir, x, y) { const r = this.aim(x, y), d = dir.clone().normalize(), w = start.clone().sub(r.origin), b = d.dot(r.direction), q = 1 - b * b; return q < 1e-4 ? 0 : (b * r.direction.dot(w) - d.dot(w)) / q / this.o.scale; }
  look(p) { return this.g.worldToLocal(this.cam.position.clone()).sub(new THREE.Vector3(...p)).negate().normalize().toArray(); }

  bounds() { const w = new THREE.Box3(), P = this.glued || this.fine.mesh.P, v = new THREE.Vector3(); for (let i = 0; i < P.length; i += 3) for (const tw of this.sides()) { v.set(P[i], P[i + 1], P[i + 2]); if (tw) v.setComponent(this.o.sym.axis, 2 * this.o.sym.at - v.getComponent(this.o.sym.axis)); w.expandByPoint(this.g.localToWorld(v)); } if (this.head?.visible) w.union(new THREE.Box3().setFromObject(this.head)); return w; }
  fit(dir = null, box = null, pad = 0.96) { if (!this.mesh) return; const w = box || this.bounds(), c = w.getCenter(new THREE.Vector3()), R = Math.max(12, w.getSize(new THREE.Vector3()).length() / 2), tall = Math.max(0, w.getSize(new THREE.Vector3()).y / (2 * R) - 0.75), D = R / Math.sin(this.cam.fov * Math.PI / 360) / Math.min(1, this.cam.aspect) * (pad + (box ? 0 : 0.9 * tall)), d = dir ? new THREE.Vector3(...dir) : this.cam.position.clone().sub(this.ctl.target); d.normalize(); this.ctl.target.copy(c); this.cam.position.copy(c).addScaledVector(d, D); this.cam.near = D / 60; this.cam.far = D * 14; this.cam.updateProjectionMatrix(); this.ctl.update(); this.draw(); }
  // přesahuje model přes okraj pohledu?
  spills() { const b = this.bounds(); for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(this.cam); if (Math.abs(v.x) > 1.04 || Math.abs(v.y) > 1.04) return true; } return false; }
  zoom(f) { this.cam.position.sub(this.ctl.target).multiplyScalar(1 / f).add(this.ctl.target); this.ctl.update(); this.draw(); }
  focus(pts) { const b = new THREE.Box3(); for (const p of pts) b.expandByPoint(this.world(p)); this.fit(null, b, 1.8); }
  gizmo(mode, p) { if (!mode || !p) { this.tc.detach(); this.tc.enabled = false; return this.draw(); } this.piv.position.copy(this.world(p)); this.piv.rotation.set(0, 0, 0); this.piv.scale.set(1, 1, 1); this.piv.updateMatrixWorld(); this.tc.setMode(mode); this.tc.enabled = true; this.tc.attach(this.piv); this.draw(); }

  // Snímek do tisku. Čísla dílů stojí vedle modelu a čárkou ukazují na svůj díl; wide: i se jmény, po obou stranách
  shot(dir, w, h, tags, wide = false, force = null) {
    return this.posed(dir, w, h, wide ? 0.5 : 0.7, () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(this.r.domElement, 0, 0); const R = wide ? 25 : 19, L = this.onto(tags, w, h, force), b = this.edges(w), mid = (b[0] + b[1]) / 2, cols = [[], []];
      // vlevo a vpravo podle toho, kde díl je; plnější strana předá ty nejblíž středu
      const most = Math.floor((h - 2 * R) / (2.25 * R)); for (const t of L) cols[t.X > mid + 0.02 * w ? 1 : 0].push(t); for (const a of [0, 1]) { const near = cols[a].sort((p, q) => Math.abs(p.X - mid) - Math.abs(q.X - mid)); while (near.length > most || near.length > cols[1 - a].length * 1.7 + 4) cols[1 - a].push(near.shift()); }
      x.textBaseline = 'middle'; x.lineCap = 'round'; const put = [];
      cols.forEach((C, a) => { C.sort((p, q) => p.Y - q.Y); const gap = Math.min(2.45 * R, (h - 2.6 * R) / Math.max(1, C.length - 1 || 1)), Y = C.map((t) => t.Y); for (let k = 0; k < 60; k++) for (let i = 0; i < Y.length; i++) { if (i && Y[i] - Y[i - 1] < gap) { const m = (Y[i] + Y[i - 1]) / 2; Y[i - 1] = m - gap / 2; Y[i] = m + gap / 2; } Y[i] = Math.max(1.3 * R, Math.min(h - 1.3 * R, Y[i])); } const X = a ? Math.min(w - (wide ? 420 : 1.5 * R), b[1] + 2.6 * R) : Math.max(wide ? 420 : 1.5 * R, b[0] - 2.6 * R); const r = Math.min(R, 0.47 * gap); C.forEach((t, i) => put.push({ ...t, x: X, y: Y[i], a, r })); });
      for (const t of put) { for (const [s, lw] of [['#fff', 7], ['#12233a', 2.6]]) { x.strokeStyle = s; x.lineWidth = lw * (wide ? 1 : 0.8); x.beginPath(); x.moveTo(t.x + (t.a ? -t.r : t.r), t.y); x.lineTo(t.X, t.Y); x.stroke(); } x.beginPath(); x.arc(t.X, t.Y, R * 0.24, 0, 7); x.fillStyle = '#12233a'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); }
      for (const t of put) { x.beginPath(); x.arc(t.x, t.y, t.r, 0, 7); x.fillStyle = '#12233a'; x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `600 ${t.r * (t.t.length > 2 ? 0.86 : 1.02)}px Figtree`; x.fillText(t.t, t.x, t.y + t.r * 0.06); if (wide && t.n) { x.fillStyle = '#12233a'; x.font = `500 ${t.r * 1.12}px Figtree`; x.textAlign = t.a ? 'left' : 'right'; x.fillText(t.n, t.x + (t.a ? 1.45 : -1.45) * t.r, t.y + t.r * 0.06, 375); } }
      return { jpeg: Uint8Array.from(atob(c.toDataURL('image/jpeg', 0.9).split(',')[1]), (z) => z.charCodeAt(0)), pw: w, ph: h };
    });
  }
  // které díly jsou z toho směru vidět
  sees(dir, w, h, tags) { return this.posed(dir, w, h, 0.5, () => this.onto(tags, w, h).map((t) => t.k)); }
  onto(tags, w, h, force) { return tags.filter((t) => this.visible(t.p, t.tw) || force?.has(t.k)).map((t) => { const q = this.world(t.p, t.tw).project(this.cam); return { ...t, X: (q.x + 1) / 2 * w, Y: (1 - q.y) / 2 * h }; }); }
  edges(w) { const b = this.outline(); return [(b[0] + 1) / 2 * w, (b[2] + 1) / 2 * w]; }
  // obrys modelu na obrazovce, od -1 do 1
  outline() { const b = [Infinity, Infinity, -Infinity, -Infinity], v = new THREE.Vector3(); this.g.updateWorldMatrix(true, true); this.g.traverse((m) => { const a = m.isMesh && m.visible && m.geometry.attributes.position; if (!a) return; for (let i = 0; i < a.count; i += a.count > 20000 ? 3 : 1) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).project(this.cam); b[0] = Math.min(b[0], v.x); b[1] = Math.min(b[1], v.y); b[2] = Math.max(b[2], v.x); b[3] = Math.max(b[3], v.y); } }); return Number.isFinite(b[0]) ? b : [-0.5, -0.8, 0.5, 0.8]; }
  posed(dir, w, h, part, job) {
    const keep = { p: this.cam.position.clone(), t: this.ctl.target.clone(), n: this.cam.near, f: this.cam.far, s: this.r.getPixelRatio() }, hide = [this.head, this.tc.getHelper(), ...Object.values(this.D).flat(), ...['wire', 'hard', 'esel', 'hover', 'axis'].flatMap((n) => this.L[n])].filter((x) => x?.visible); hide.forEach((x) => { x.visible = false; });
    this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.r.setClearColor('#ffffff', 1); this.cam.clearViewOffset(); this.cam.aspect = w / h; for (const [l] of Object.values(this.L)) { l.material.resolution.set(w, h); l.material.linewidth *= 2; } this.fit(dir); cancelAnimationFrame(this.q); this.q = 0; this.cam.updateMatrixWorld(true);
    { const b = this.outline(), k = Math.min(1.9 / Math.max(0.01, b[3] - b[1]), 2 * part / Math.max(0.01, b[2] - b[0])); this.cam.setViewOffset(w, h, w / 2 * (1 - 1 / k) + (b[0] + b[2]) / 4 * w, h / 2 * (1 - 1 / k) - (b[1] + b[3]) / 4 * h, w / k, h / k); } this.r.render(this.s, this.cam);
    const out = job(); this.cam.clearViewOffset();
    for (const [l] of Object.values(this.L)) l.material.linewidth /= 2; hide.forEach((z) => { z.visible = true; }); this.r.setClearColor(0, 0); this.r.setPixelRatio(keep.s); this.cam.position.copy(keep.p); this.ctl.target.copy(keep.t); this.cam.near = keep.n; this.cam.far = keep.f; this.ctl.update(); this.resize(); return out;
  }
  setHead(h) { if (!h) { if (this.head) this.head.visible = false; return; } if (!this.head) { this.head = new THREE.Mesh(headGeometry(), new THREE.MeshStandardMaterial({ color: '#e2c9b2', roughness: 0.9, transparent: true, opacity: 0.8 })); this.s.add(this.head); } this.head.visible = true; this.head.scale.setScalar(h.circ / 570); this.head.position.set(h.x, h.y, h.z).add(this.g.position); }
}

// Zjednodušená hlava pro obvod 57 cm: šířka 158, délka 200, výška 225 mm, střed mezi očima a uchem
function headGeometry() {
  const g = new THREE.SphereGeometry(1, 72, 54), p = g.attributes.position, G = (a, s) => Math.exp(-((a / s) ** 2));
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const low = Math.max(0, -y), front = Math.max(0, z);
    let X = x * 79 * (1 - 0.34 * low ** 1.4), Y = y * (y > 0 ? 108 : 117), Z = z * (z > 0 ? 94 : 106) * (z < 0 ? 1 - 0.5 * low ** 1.3 : 1 - 0.1 * low);
    if (front > 0.4) { Z += 23 * G(x, 0.17) * G(y + 0.26, 0.17) * (y < -0.2 ? 1 : 1) + 5 * G(x, 0.5) * G(y - 0.12, 0.1) - 6 * G(Math.abs(x) - 0.42, 0.17) * G(y + 0.05, 0.1) + 5 * G(x, 0.3) * G(y + 0.62, 0.09) + 8 * G(x, 0.35) * G(y + 0.86, 0.13); }
    p.setXYZ(i, X, Y, Z);
  }
  g.computeVertexNormals(); return g;
}
