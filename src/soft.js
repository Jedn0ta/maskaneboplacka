// Náhradní vykreslování bez grafické karty. Když prohlížeč nedá WebGL (vypnutá akcelerace, spadlý ovladač),
// kreslí se stejná scéna do obyčejného plátna s vlastní hloubkovou pamětí. Při otáčení hruběji, v klidu jemněji.
import { Matrix4, Color } from 'three';
const MOVE = 0.8e6, REST = 3.6e6, LUT = new Uint8Array(4097).map((_, i) => { const x = i / 4096; return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); }), s8 = (x) => LUT[x <= 0 ? 0 : x >= 1 ? 4096 : (x * 4096) | 0];

export class Soft {
  constructor() { this.domElement = document.createElement('canvas'); this.domElement.className = 'soft'; this.x = this.domElement.getContext('2d'); this.pr = 1; this.bg = 0; this.w = this.h = 1; this.W = this.H = 0; }
  setPixelRatio(r) { this.pr = r; } getPixelRatio() { return this.pr; }
  setClearColor(c, a = 1) { const q = new Color(c); this.bg = a && c ? (255 << 24 | s8(q.b) << 16 | s8(q.g) << 8 | s8(q.r)) >>> 0 : 0; }
  setSize(w, h, style = true) { this.w = w; this.h = h; this.exact = !style; if (style) { this.domElement.style.width = w + 'px'; this.domElement.style.height = h + 'px'; } }
  render(scene, cam) { clearTimeout(this.t); this.frame(scene, cam, this.exact ? 1 : Math.min(1, Math.sqrt(MOVE / this.w / this.h))); if (!this.exact) this.t = setTimeout(() => this.frame(scene, cam, Math.min(2, Math.sqrt(REST / this.w / this.h))), 140); }
  frame(scene, cam, k) {
    const W = Math.max(1, Math.round(this.w * k)), H = Math.max(1, Math.round(this.h * k)); if (W !== this.W || H !== this.H) { this.W = this.domElement.width = W; this.H = this.domElement.height = H; this.im = this.x.createImageData(W, H); this.px = new Uint32Array(this.im.data.buffer); this.z = new Float32Array(W * H); } this.px.fill(this.bg); this.z.fill(0);
    scene.updateMatrixWorld(); if (!cam.parent) cam.updateMatrixWorld(); const VP = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), near = cam.near, A = [[], [], [], [], []], lights = [], hemi = [];
    scene.traverseVisible((o) => { if (o.isHemisphereLight) hemi.push(o); else if (o.isDirectionalLight) { const p = o.matrixWorld.elements, l = Math.hypot(p[12], p[13], p[14]) || 1; lights.push([p[12] / l, p[13] / l, p[14] / l, o.color.r * o.intensity, o.color.g * o.intensity, o.color.b * o.intensity]); } const m = o.material; if (!m || !o.geometry || !cam.layers.test(o.layers) || m.visible === false) return; if (o.isLineSegments2) A[m.depthTest ? 1 : 4].push(o); else if (o.isMesh) A[!m.depthTest ? 4 : m.transparent ? 3 : 0].push(o); else if (o.isPoints) A[m.depthTest ? 2 : 4].push(o); });
    A[4].sort((a, b) => a.renderOrder - b.renderOrder); for (const o of A.flat()) { const M = new Matrix4().multiplyMatrices(VP, o.matrixWorld).elements; if (o.isLineSegments2) this.lines(o, M, near, k); else if (o.isPoints) this.points(o, M, near, k); else this.mesh(o, M, near, lights, hemi); }
    this.x.putImageData(this.im, 0, 0);
  }
  mesh(o, M, near, lights, hemi) {
    const g = o.geometry, P = g.attributes.position.array, N = g.attributes.normal?.array, m = o.material, C = m.vertexColors ? g.attributes.color?.array : null, I = g.index?.array, n = I ? I.length : P.length / 3, w = o.matrixWorld.elements, lit = !!m.isMeshStandardMaterial && !!N, flip = o.matrixWorld.determinant() < 0 ? -1 : 1, a = m.transparent ? m.opacity : 1, { W, H } = this, X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0], K = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], hl = hemi[0];
    if (a <= 0.01) return; for (let i = 0; i + 2 < n; i += 3) {
      let ok = true; for (let j = 0; j < 3; j++) { const v = 3 * (I ? I[i + j] : i + j), x = P[v], y = P[v + 1], z = P[v + 2], q = M[3] * x + M[7] * y + M[11] * z + M[15]; if (q < near) { ok = false; break; } X[j] = ((M[0] * x + M[4] * y + M[8] * z + M[12]) / q + 1) / 2 * W; Y[j] = (1 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / q) / 2 * H; Z[j] = 1 / q; } if (!ok) continue;
      const ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]), front = -ar * flip > 0; if (!front && m.side === 0) continue;
      for (let j = 0; j < 3; j++) { const v = 3 * (I ? I[i + j] : i + j), k = K[j]; let r = m.color.r, gr = m.color.g, b = m.color.b; if (C) { r *= C[v]; gr *= C[v + 1]; b *= C[v + 2]; }
        if (lit) { let x = w[0] * N[v] + w[4] * N[v + 1] + w[8] * N[v + 2], y = w[1] * N[v] + w[5] * N[v + 1] + w[9] * N[v + 2], z = w[2] * N[v] + w[6] * N[v + 1] + w[10] * N[v + 2]; const l = (Math.hypot(x, y, z) || 1) * (front ? 1 : -1); x /= l; y /= l; z /= l; let er = 0, eg = 0, eb = 0; if (hl) { const t = 0.5 * y + 0.5, s = hl.intensity, c = hl.color, d = hl.groundColor; er = s * (d.r + t * (c.r - d.r)); eg = s * (d.g + t * (c.g - d.g)); eb = s * (d.b + t * (c.b - d.b)); } for (const q of lights) { const d = x * q[0] + y * q[1] + z * q[2]; if (d > 0) { er += d * q[3]; eg += d * q[4]; eb += d * q[5]; } } r = (r + 0.03) * er / Math.PI; gr = (gr + 0.03) * eg / Math.PI; b = (b + 0.03) * eb / Math.PI; }
        k[0] = s8(r); k[1] = s8(gr); k[2] = s8(b); }
      this.tri(X, Y, Z, K, a, m.depthTest, m.depthTest && m.depthWrite !== false);
    }
  }
  tri(X, Y, Z, K, a, test, write) {
    const { W, H, px, z } = this, ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(ar) < 1e-6) return; const x0 = Math.max(0, Math.ceil(Math.min(X[0], X[1], X[2]) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(X[0], X[1], X[2]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(Y[0], Y[1], Y[2]) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(Y[0], Y[1], Y[2]) - 0.5)), k0 = K[0], k1 = K[1], k2 = K[2];
    const ux = (Y[1] - Y[2]) / ar, uy = (X[2] - X[1]) / ar, vx = (Y[2] - Y[0]) / ar, vy = (X[0] - X[2]) / ar;
    for (let y = y0; y <= y1; y++) { let u = ux * (x0 + 0.5 - X[1]) + uy * (y + 0.5 - Y[1]), v = vx * (x0 + 0.5 - X[2]) + vy * (y + 0.5 - Y[2]), i = y * W + x0; for (let x = x0; x <= x1; x++, i++, u += ux, v += vx) { const t = 1 - u - v; if (u < -1e-6 || v < -1e-6 || t < -1e-6) continue; const d = u * Z[0] + v * Z[1] + t * Z[2]; if (test && d < z[i]) continue; if (write) z[i] = d; const r = u * k0[0] + v * k1[0] + t * k2[0], g = u * k0[1] + v * k1[1] + t * k2[1], b = u * k0[2] + v * k1[2] + t * k2[2]; this.put(i, r, g, b, a); } } void px;
  }
  put(i, r, g, b, a) { const p = this.px; if (a >= 0.99) { p[i] = 0xff000000 | b << 16 | g << 8 | r; return; } const q = p[i], A = q >>> 24, o = a * 255 + A * (1 - a), w = A * (1 - a); if (o < 1) return; p[i] = (Math.round(o) << 24) | Math.round((b * a * 255 + (q >> 16 & 255) * w) / o) << 16 | Math.round((g * a * 255 + (q >> 8 & 255) * w) / o) << 8 | Math.round((r * a * 255 + (q & 255) * w) / o); }
  lines(o, M, near, k) {
    const D = o.geometry.attributes.instanceStart?.data?.array, m = o.material; if (!D) return; const { W, H } = this, c = [s8(m.color.r), s8(m.color.g), s8(m.color.b)], K = [c, c, c], a = m.transparent ? m.opacity : 1, hw = Math.max(0.55, m.linewidth * k / 2), pr = (j) => { const x = D[j], y = D[j + 1], z = D[j + 2], q = M[3] * x + M[7] * y + M[11] * z + M[15]; return q < near ? null : [((M[0] * x + M[4] * y + M[8] * z + M[12]) / q + 1) / 2 * W, (1 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / q) / 2 * H, 1.003 / q]; };
    for (let i = 0; i + 5 < D.length; i += 6) { const A = pr(i), B = pr(i + 3); if (!A || !B) continue; const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, e = a < 1 ? 0 : hw * 0.5, ex = dx / l * e, ey = dy / l * e, nx = -dy / l * hw, ny = dx / l * hw, q = [[A[0] - ex + nx, A[1] - ey + ny, A[2]], [A[0] - ex - nx, A[1] - ey - ny, A[2]], [B[0] + ex - nx, B[1] + ey - ny, B[2]], [B[0] + ex + nx, B[1] + ey + ny, B[2]]]; for (const [s, t, u] of [[0, 1, 2], [0, 2, 3]]) this.tri([q[s][0], q[t][0], q[u][0]], [q[s][1], q[t][1], q[u][1]], [q[s][2], q[t][2], q[u][2]], K, a, m.depthTest, false); }
  }
  points(o, M, near, k) {
    const P = o.geometry.attributes.position?.array, m = o.material; if (!P) return; const { W, H, z } = this, c = [s8(m.color.r), s8(m.color.g), s8(m.color.b)], R = Math.max(1.5, m.size * k / 2), r1 = R * 0.7;
    for (let i = 0; i < P.length; i += 3) { const q = M[3] * P[i] + M[7] * P[i + 1] + M[11] * P[i + 2] + M[15]; if (q < near) continue; const X = ((M[0] * P[i] + M[4] * P[i + 1] + M[8] * P[i + 2] + M[12]) / q + 1) / 2 * W, Y = (1 - (M[1] * P[i] + M[5] * P[i + 1] + M[9] * P[i + 2] + M[13]) / q) / 2 * H, d = 1.004 / q; for (let y = Math.max(0, Math.ceil(Y - R)); y <= Math.min(H - 1, Y + R); y++) for (let x = Math.max(0, Math.ceil(X - R)); x <= Math.min(W - 1, X + R); x++) { const e = Math.hypot(x - X, y - Y), j = y * W + x; if (e > R || (m.depthTest && d < z[j])) continue; if (e < r1) this.put(j, c[0], c[1], c[2], 1); else this.put(j, 14, 26, 44, R > 4 ? 0.8 : 0.4); } }
  }
}
