// 3D pohled: pěna, švy stříbrným fixem, řezací podložka v centimetrech, hlava
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { edgeMap, unkey, seamLines, bbox, dist } from './mesh.js';

export const COL = { foam: '#42494d', silver: '#dfe5e6', mark: '#f2b81b', bad: '#ff7a4d', paper: '#e8ecea', mat: '#2c6b57' };
const TONES = [0, 0.055, -0.045, 0.1, 0.028, -0.02, 0.075];
const TINT = ['#6f8f7c', '#8a7a5c', '#5f7f93', '#94695f', '#7c7496', '#86914f', '#4f8d8a', '#a0845f'].map((c) => new THREE.Color(c));

// Kde model stojí na podložce (mm): střed nad nulou, spodek na podložce
export const stand = (b, scale, sym) => [0, 1, 2].map((d) => -(d === 1 ? b.lo[1] : sym?.axis === d ? sym.at : b.mid[d]) * scale);

export class View {
  constructor(el) {
    this.el = el;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
    r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setClearColor(COL.paper); el.prepend(r.domElement);
    const s = this.s = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(32, 1, 5, 8000); this.cam.position.set(230, 330, 900);
    s.add(new THREE.HemisphereLight('#ffffff', '#8fa39a', 1.9));
    const k = new THREE.DirectionalLight('#ffffff', 2.2); k.position.set(-300, 500, 420); s.add(k);
    this.rim = new THREE.DirectionalLight('#dfeaff', 0.9); this.rim.position.set(300, 200, -400); s.add(this.rim);
    this.ctl = new OrbitControls(this.cam, r.domElement); this.ctl.enableDamping = false; this.ctl.maxDistance = 4000; this.ctl.minDistance = 40; this.ctl.target.set(0, 130, 0); this.ctl.update();
    this.ctl.addEventListener('change', () => this.draw());
    this.g = new THREE.Group(); s.add(this.g);
    this.foam = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
    this.ghostMat = new THREE.MeshStandardMaterial({ color: '#a9b4b1', roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 3 });
    const lm = (color, w, o = {}) => new LineMaterial({ color, linewidth: w, ...o });
    this.L = { seam: this.line(lm(COL.silver, 2.6)), tick: this.line(lm(COL.silver, 2.6)), rim: this.line(lm('#f7f9f8', 1.4)), loose: this.line(lm(COL.bad, 3)), hover: this.line(lm(COL.mark, 4)), axis: this.line(lm(COL.mark, 2.5, { dashed: true, dashSize: 6, gapSize: 5, depthTest: false, transparent: true, opacity: 0.9 })) };
    this.dots = new THREE.Group(); this.g.add(this.dots);
    s.add(this.mat = this.makeMat()); document.fonts?.load('600 20px Signika').then(() => { const n = this.makeMat(); s.remove(this.mat); s.add(this.mat = n); this.draw(); }); this.head = null; this.ray = new THREE.Raycaster();
    new ResizeObserver(() => this.resize()).observe(el); this.resize();
  }
  line(mat) { const l = new LineSegments2(new LineSegmentsGeometry(), mat); l.visible = false; l.frustumCulled = false; this.g.add(l); return l; }
  setLine(n, a) { const l = this.L[n]; l.visible = a.length > 0; if (a.length) { l.geometry.dispose(); l.geometry = new LineSegmentsGeometry(); l.geometry.setPositions(a); if (n === 'axis') l.computeLineDistances(); } }
  makeMat() {
    const W = 900, H = 600, c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
    x.fillStyle = COL.mat; x.fillRect(0, 0, W, H);
    for (let i = 0; i <= 90; i++) { x.strokeStyle = i % 5 ? 'rgba(220,240,228,.13)' : 'rgba(225,243,232,.42)'; x.lineWidth = i % 5 ? 0.7 : 1; x.beginPath(); x.moveTo(i * 10, 20); x.lineTo(i * 10, H - 20); if (i <= 60) { x.moveTo(20, i * 10); x.lineTo(W - 20, i * 10); } x.stroke(); }
    x.fillStyle = COL.mat; for (const r of [[0, 0, W, 20], [0, H - 20, W, 20], [0, 0, 20, H], [W - 20, 0, 20, H]]) x.fillRect(...r);
    x.strokeStyle = 'rgba(225,243,232,.6)'; x.strokeRect(20, 20, W - 40, H - 40); x.fillStyle = 'rgba(230,246,237,.85)'; x.font = '600 10px Signika'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i <= 80; i += 10) x.fillText(i, 50 + i * 10, H - 9); for (let i = 0; i <= 50; i += 10) x.fillText(i, 10, H - 50 - i * 10);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t })); m.rotation.x = -Math.PI / 2; m.position.y = -1; return m;
  }
  resize() { const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1; this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); for (const l of Object.values(this.L)) l.material.resolution.set(w, h); this.draw(); }
  draw() { if (this.q) return; this.q = requestAnimationFrame(() => { this.q = 0; this.render(); }); }
  render() { this.r.render(this.s, this.cam); this.after?.(); }

  // m: síť, o: { scale, sym, piece: pole dílů, hi, near, tint, marks }
  show(m, o) {
    this.m = m; this.o = o; const { P, T } = m, n = T.length / 3;
    if (this.built !== m) {
      this.built = m;
      const pos = new Float32Array(9 * n), nor = new Float32Array(9 * n), fn = new Float32Array(3 * n), inc = Array.from({ length: P.length / 3 }, () => []);
      for (let f = 0; f < n; f++) {
        const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
        const x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0]; fn[3 * f] = x; fn[3 * f + 1] = y; fn[3 * f + 2] = z;
        for (let i = 0; i < 3; i++) { inc[T[3 * f + i]].push(f); for (let d = 0; d < 3; d++) pos[9 * f + 3 * i + d] = P[3 * T[3 * f + i] + d]; }
      }
      const len = (f) => Math.hypot(fn[3 * f], fn[3 * f + 1], fn[3 * f + 2]) || 1; this.vn = new Float32Array(P.length);
      for (let f = 0; f < n; f++) { const lf = len(f); for (let i = 0; i < 3; i++) { let x = 0, y = 0, z = 0; for (const g of inc[T[3 * f + i]]) { const d = (fn[3 * f] * fn[3 * g] + fn[3 * f + 1] * fn[3 * g + 1] + fn[3 * f + 2] * fn[3 * g + 2]) / lf / len(g); if (d > 0.9) { x += fn[3 * g]; y += fn[3 * g + 1]; z += fn[3 * g + 2]; } } const l = Math.hypot(x, y, z) || 1, j = 9 * f + 3 * i; nor[j] = x / l; nor[j + 1] = y / l; nor[j + 2] = z / l; const v = 3 * T[3 * f + i]; this.vn[v] += fn[3 * f]; this.vn[v + 1] += fn[3 * f + 1]; this.vn[v + 2] += fn[3 * f + 2]; } }
      for (let v = 0; v < P.length; v += 3) { const l = Math.hypot(this.vn[v], this.vn[v + 1], this.vn[v + 2]) || 1; for (let d = 0; d < 3; d++) this.vn[v + d] /= l; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(9 * n), 3));
      g.boundsTree = new MeshBVH(g, { indirect: true });
      if (this.mesh) { this.g.remove(this.mesh, this.ghost); this.mesh.geometry.dispose(); }
      this.mesh = new THREE.Mesh(g, this.foam); this.mesh.raycast = acceleratedRaycast; this.ghost = new THREE.Mesh(g, this.ghostMat); this.ghost.matrixAutoUpdate = false; this.g.add(this.mesh, this.ghost);
      this.box = bbox(P);
    }
    this.ghost.visible = !!o.sym;
    if (o.sym) { const M = new THREE.Matrix4(), s = [1, 1, 1], t = [0, 0, 0]; s[o.sym.axis] = -1; t[o.sym.axis] = 2 * o.sym.at; M.makeScale(...s).setPosition(...t); this.ghost.matrix.copy(M); this.ghost.matrixWorldNeedsUpdate = true; }
    this.g.scale.setScalar(o.scale); this.g.position.set(...stand(this.box, o.scale, o.sym));
    this.g.updateMatrixWorld(true);
    this.paint(); this.drawSeams(); this.draw();
  }
  paint() {
    const { m, o } = this; if (!m) return; const c = this.mesh.geometry.attributes.color, base = new THREE.Color(COL.foam), mark = new THREE.Color(COL.mark), nearC = new THREE.Color('#7f9a92'), t = new THREE.Color();
    for (let f = 0; f < m.T.length / 3; f++) {
      const p = o.piece ? o.piece[f] : -1;
      if (p >= 0 && o.tint) t.copy(TINT[o.order[p] % TINT.length]); else { t.copy(base); if (p >= 0) t.offsetHSL(0, 0, TONES[o.order[p] % TONES.length]); }
      if (p >= 0 && p === o.hi) t.copy(mark); else if (p >= 0 && o.near?.has(p)) t.copy(nearC);
      if (o.sel && m.sel[f]) t.copy(mark);
      for (let i = 0; i < 3; i++) c.setXYZ(3 * f + i, t.r, t.g, t.b);
    }
    c.needsUpdate = true; this.draw();
  }
  seg(out, a, b, lift = 0.35) { const { P } = this.m, l = lift / this.o.scale; for (const v of [a, b]) for (let d = 0; d < 3; d++) out.push(P[3 * v + d] + l * this.vn[3 * v + d]); }
  drawSeams() {
    const { m, o } = this, seam = [], loose = [], rim = [], tick = [];
    for (const k of m.S) for (const l of [0.35, -0.35]) this.seg(o.loose?.has(k) ? loose : seam, ...unkey(k), l);
    const bd = new Set(); for (const [k, L] of edgeMap(m)) if (L.length === 1) { const [a, b] = unkey(k); this.seg(rim, a, b); bd.add(a); bd.add(b); }
    const s = o.scale, P = m.P; this.ticks = 0;
    for (const line of seamLines(m.S, bd)) {
      if (o.loose?.size && line.every((v, i) => !i || o.loose.has(line[i - 1] < v ? line[i - 1] * 67108864 + v : v * 67108864 + line[i - 1]))) continue;
      const A = [0]; for (let i = 1; i < line.length; i++) A.push(A[i - 1] + dist(P, line[i - 1], line[i]) * s);
      const L = A[A.length - 1], n = Math.round(L / 45) - 1; let j = 0;
      for (let q = 1; q <= (L < 30 ? 0 : Math.max(1, n)); q++) {
        const x = L * q / (Math.max(1, n) + 1); while (A[j + 1] < x) j++;
        const a = line[j], b = line[j + 1], t = (x - A[j]) / (A[j + 1] - A[j] || 1), g = (Q) => [0, 1, 2].map((d) => Q[3 * a + d] + t * (Q[3 * b + d] - Q[3 * a + d])), p = g(P), N = g(this.vn), i0 = Math.max(0, j - 2), i1 = Math.min(line.length - 1, j + 3), u = [0, 1, 2].map((d) => P[3 * line[i1] + d] - P[3 * line[i0] + d]);
        const w = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]], l = Math.hypot(...w) || 1, h = 4.5 / s, e = 0.7 / s;
        for (const y of [1, -1]) for (const z of [-1, 1]) for (let d = 0; d < 3; d++) tick.push(p[d] + z * h * w[d] / l + y * e * N[d]); this.ticks++;
      }
    }
    this.setLine('seam', seam); this.setLine('loose', loose); this.setLine('rim', rim); this.setLine('tick', tick);
  }
  path(line) { const a = []; for (let i = 1; i < line.length; i++) this.seg(a, line[i - 1], line[i], 0.6); this.setLine('hover', a); this.draw(); }
  edges(ks) { const a = []; for (const k of ks) this.seg(a, ...unkey(k), 0.6); this.setLine('hover', a); this.draw(); }
  axis(C) { const a = []; if (C) for (let i = 1; i < C.length; i++) a.push(...C[i - 1], ...C[i]); this.setLine('axis', a); this.draw(); }
  points(list) { this.dots.clear(); for (const { v, color } of list) { const d = new THREE.Mesh(new THREE.SphereGeometry(3.2 / this.o.scale, 16, 12), new THREE.MeshBasicMaterial({ color })); d.position.set(this.m.P[3 * v], this.m.P[3 * v + 1], this.m.P[3 * v + 2]); this.dots.add(d); } this.draw(); }

  ndc(x, y) { const b = this.r.domElement.getBoundingClientRect(); return new THREE.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2); }
  hit(x, y) {
    if (!this.mesh) return null; this.ray.setFromCamera(this.ndc(x, y), this.cam); this.ray.firstHitOnly = true;
    const h = this.ray.intersectObject(this.mesh, false)[0]; if (!h) return null;
    const p = this.g.worldToLocal(h.point.clone()); let v = -1, d = Infinity;
    for (let i = 0; i < 3; i++) { const q = this.m.T[3 * h.faceIndex + i], e = Math.hypot(this.m.P[3 * q] - p.x, this.m.P[3 * q + 1] - p.y, this.m.P[3 * q + 2] - p.z); if (e < d) { d = e; v = q; } }
    return { f: h.faceIndex, v, p: [p.x, p.y, p.z], distance: h.distance };
  }
  // Je bod (v souřadnicích modelu) vidět?
  visible(p) {
    const w = this.g.localToWorld(new THREE.Vector3(...p)), o = this.cam.position, d = w.clone().sub(o), L = d.length(); this.ray.set(o, d.divideScalar(L)); this.ray.firstHitOnly = true;
    const h = this.ray.intersectObject(this.mesh, false)[0]; return !h || h.distance > L - 1.5;
  }
  // Vzdálenost protější stěny ve směru d (jednotky modelu)
  through(p, d) {
    const a = this.g.localToWorld(new THREE.Vector3(...p)), v = new THREE.Vector3(...d).normalize(); this.ray.set(a, v); this.ray.firstHitOnly = true;
    const h = this.ray.intersectObject(this.mesh, false)[0]; return h ? h.distance / this.o.scale : 0;
  }
  toScreen(p) { const w = this.g.localToWorld(new THREE.Vector3(...p)).project(this.cam), b = this.r.domElement; return [(w.x + 1) / 2 * b.clientWidth, (1 - w.y) / 2 * b.clientHeight, w.z]; }
  // Rovina kamerou a dvěma body na obrazovce, v souřadnicích modelu: [nx,ny,nz,d]
  planeThrough(a, b) {
    const un = (q) => { const n = this.ndc(...q); return new THREE.Vector3(n.x, n.y, 0.5).unproject(this.cam); }, o = this.cam.position.clone();
    const I = this.g.matrixWorld.clone().invert(), [A, B, O] = [un(a), un(b), o].map((v) => v.applyMatrix4(I)), n = A.sub(O).cross(B.sub(O)).normalize(); return [n.x, n.y, n.z, -n.dot(O)];
  }
  fit(dir = null) {
    if (!this.box) return; const s = this.o.scale, w = new THREE.Box3().setFromObject(this.mesh); if (this.ghost.visible) w.union(new THREE.Box3().setFromObject(this.ghost)); if (this.head?.visible) w.union(new THREE.Box3().setFromObject(this.head));
    const c = w.getCenter(new THREE.Vector3()), R = w.getSize(new THREE.Vector3()).length() / 2, a = Math.min(1, this.cam.aspect), D = R / Math.sin(this.cam.fov * Math.PI / 360) / a * 0.92;
    const d = dir ? new THREE.Vector3(...dir) : this.cam.position.clone().sub(this.ctl.target); d.normalize(); this.ctl.target.copy(c); this.cam.position.copy(c).addScaledVector(d, D); this.cam.near = D / 50; this.cam.far = D * 12; this.cam.updateProjectionMatrix(); this.ctl.update(); this.draw();
  }
  // Snímek pro úvodní list střihu, s čísly dílů
  shot(dir, w, h, tags) {
    const keep = { p: this.cam.position.clone(), t: this.ctl.target.clone(), a: this.cam.aspect, n: this.cam.near, f: this.cam.far, s: this.r.getPixelRatio() }, bg = this.r.getClearColor(new THREE.Color()).getHex(), hide = [this.mat, this.L.axis, this.head].filter((x) => x?.visible);
    hide.forEach((x) => { x.visible = false; }); this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.r.setClearColor('#ffffff'); this.cam.aspect = w / h; for (const l of Object.values(this.L)) { l.material.resolution.set(w, h); l.material.linewidth *= 2; }
    this.fit(dir); cancelAnimationFrame(this.q); this.q = 0; this.cam.updateMatrixWorld(true); this.r.render(this.s, this.cam);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(this.r.domElement, 0, 0);
    const R = Math.round(w / 46); x.font = `600 ${R}px Signika`; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const t of tags) { const q = this.g.localToWorld(new THREE.Vector3(...t.p)).project(this.cam), X = (q.x + 1) / 2 * w, Y = (1 - q.y) / 2 * h; if (!this.visible(t.p)) continue; x.beginPath(); x.arc(X, Y, R * 1.05, 0, 7); x.fillStyle = '#111'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = R / 9; x.stroke(); x.fillStyle = '#fff'; x.fillText(t.t, X, Y + R * 0.06); }
    for (const l of Object.values(this.L)) l.material.linewidth /= 2; hide.forEach((x2) => { x2.visible = true; }); this.r.setClearColor(bg); this.r.setPixelRatio(keep.s); this.cam.position.copy(keep.p); this.ctl.target.copy(keep.t); this.cam.near = keep.n; this.cam.far = keep.f; this.ctl.update(); this.resize();
    const b = atob(c.toDataURL('image/jpeg', 0.9).split(',')[1]); return { jpeg: Uint8Array.from(b, (z) => z.charCodeAt(0)), pw: w, ph: h };
  }
  setHead(h) {
    if (!h) { if (this.head) this.head.visible = false; return this.draw(); }
    if (!this.head) { this.head = new THREE.Mesh(headGeometry(), new THREE.MeshStandardMaterial({ color: '#d9c6b4', roughness: 0.9, transparent: true, opacity: 0.78 })); this.s.add(this.head); }
    this.head.visible = true; this.head.scale.setScalar(h.circ / 570); this.head.position.set(h.x, h.y, h.z).add(this.g.position); this.draw();
  }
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
