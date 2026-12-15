// Náhled listů: posun, přiblížení, výběr dílu
const svgPath = (d) => d.map((c) => c[0] + c.slice(1).map((v) => +v.toFixed(2)).join(' ')).join('');

export class Sheets {
  constructor(cv, pick) {
    this.cv = cv; this.x = cv.getContext('2d'); this.k = 1; this.ox = 0; this.oy = 0; this.P = new Map(); this.pick = pick;
    new ResizeObserver(() => { this.size(); if (!this.touched) this.fit(); else this.draw(); }).observe(cv);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0014), e.offsetX, e.offsetY); }, { passive: false });
    const pt = this.pt = new Map(); cv.addEventListener('pointerdown', (e) => { pt.set(e.pointerId, [e.offsetX, e.offsetY]); this.mv = 0; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { const a = pt.get(e.pointerId); if (!a) return; const b = [e.offsetX, e.offsetY]; if (pt.size === 1) { this.ox += b[0] - a[0]; this.oy += b[1] - a[1]; this.mv += Math.hypot(b[0] - a[0], b[1] - a[1]); this.touched = true; this.draw(); } else if (pt.size === 2) { const o = [...pt].find(([i]) => i !== e.pointerId)[1], d0 = Math.hypot(a[0] - o[0], a[1] - o[1]), d1 = Math.hypot(b[0] - o[0], b[1] - o[1]); this.mv = 99; this.ox += (b[0] - a[0]) / 2; this.oy += (b[1] - a[1]) / 2; if (d0 > 5) this.zoom(d1 / d0, (b[0] + o[0]) / 2, (b[1] + o[1]) / 2); } pt.set(e.pointerId, b); });
    const up = (e) => { if (!pt.delete(e.pointerId) || pt.size || this.mv > 6 || e.type === 'pointercancel') return; this.pick(this.hit(e.offsetX, e.offsetY)); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  size() { const r = Math.min(2, devicePixelRatio), w = this.cv.clientWidth, h = this.cv.clientHeight; this.cv.width = w * r; this.cv.height = h * r; this.r = r; this.w = w; this.h = h; }
  zoom(f, x, y) { f = Math.max(0.15 / this.k, Math.min(14 / this.k, f)); this.ox = x - (x - this.ox) * f; this.oy = y - (y - this.oy) * f; this.k *= f; this.touched = true; this.draw(); }
  clear() { this.lay = null; this.size(); this.x.setTransform(1, 0, 0, 1, 0, 0); this.x.fillStyle = '#1d60ab'; this.x.fillRect(0, 0, this.cv.width, this.cv.height); }
  set(lay, draw, keep = false) {
    const view = keep && this.lay && this.touched ? [this.k, this.ox, this.oy] : null;
    this.lay = lay; this.D = draw; this.P = new Map([...draw].map(([id, d]) => [id, { cut: new Path2D(svgPath(d.cut.d)), all: d.prims.slice(1).map((q) => [q, new Path2D(svgPath(q.d))]) }]));
    const G = 14; this.pos = []; const N = lay.groups.length; if (!N) { this.k = 1; this.W = this.H = 1; this.size(); return this.draw(); } const area = lay.groups.reduce((s, g) => s + g.cols * lay.W * g.rows * lay.H, 0), lim = Math.max(Math.sqrt(area * 1.7), ...lay.groups.map((g) => g.cols * lay.W)); let x = 0, y = 0, rh = 0, w = 0; for (let i = 0; i < N; i++) { const g = lay.groups[i], gw = g.cols * lay.W, gh = g.rows * lay.H; if (x && x + gw > lim + 1) { x = 0; y += rh + G; rh = 0; } this.pos.push([x, y]); x += gw + G; rh = Math.max(rh, gh); w = Math.max(w, x - G); } this.W = w; this.H = y + rh; this.touched = false; this.size(); if (view) { [this.k, this.ox, this.oy] = view; this.touched = true; this.draw(); } else this.fit();
  }
  fit() { if (!this.lay || !this.w) return; if (!this.lay.groups.length) return this.draw(); const K = (w) => Math.min((w - 40) / this.W, (this.h - 40) / this.H), w = this.w > 800 && this.side && K(this.w - 340) > 0.6 * K(this.w) ? this.w - 340 : this.w; this.k = K(w); this.ox = (w - this.W * this.k) / 2; this.oy = (this.h - this.H * this.k) / 2; this.draw(); }
  hit(x, y) { if (!this.lay) return -1; this.x.setTransform(1, 0, 0, 1, 0, 0); const X = (x - this.ox) / this.k, Y = (y - this.oy) / this.k; for (const p of this.lay.place) { const [a, b] = this.pos[p.g]; if (this.x.isPointInPath(this.P.get(p.id).cut, X - a - p.x, Y - b - p.y, 'evenodd')) return p.id; } return -1; }
  draw() { if (!this.q) this.q = requestAnimationFrame(() => { this.q = 0; this.render(); }); }
  render() {
    const { x, lay, r } = this; if (!lay || !this.w) return; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#1d60ab'; x.fillRect(0, 0, this.cv.width, this.cv.height);
    const base = [r * this.k, r * this.ox, r * this.oy], at = (a, b) => x.setTransform(base[0], 0, 0, base[0], base[1] + a * base[0], base[2] + b * base[0]); at(0, 0);
    // podložka po 1 a 5 cm
    const x0 = -this.ox / this.k, y0 = -this.oy / this.k, x1 = x0 + this.w / this.k, y1 = y0 + this.h / this.k; x.lineWidth = 1 / this.k; for (const [g, c] of [[10, 'rgba(255,255,255,.08)'], [50, 'rgba(255,255,255,.2)']]) { if (g * this.k < 5) continue; x.strokeStyle = c; x.beginPath(); for (let i = Math.ceil(x0 / g) * g; i < x1; i += g) { x.moveTo(i, y0); x.lineTo(i, y1); } for (let i = Math.ceil(y0 / g) * g; i < y1; i += g) { x.moveTo(x0, i); x.lineTo(x1, i); } x.stroke(); }
    lay.groups.forEach((g, i) => { const [a, b] = this.pos[i]; at(a, b); x.fillStyle = '#fff'; x.fillRect(0, 0, g.cols * lay.W, g.rows * lay.H); });
    x.lineJoin = x.lineCap = 'round';
    for (const p of lay.place) { const [a, b] = this.pos[p.g], q = this.P.get(p.id); at(a + p.x, b + p.y); const near = this.near?.has(p.id); if (p.id === this.hi || near) { x.fillStyle = p.id === this.hi ? '#ffd2b5' : '#dcebfc'; x.fill(q.cut, 'evenodd'); } x.strokeStyle = '#000'; x.lineWidth = Math.max(0.4, 0.9 / this.k); x.stroke(q.cut);
      if (this.k > 0.28) for (const [o, d] of q.all) { if (o.f) { x.fillStyle = o.f; x.fill(d); } if (o.s) { x.strokeStyle = o.s; x.lineWidth = o.w; x.setLineDash(o.dash || []); x.stroke(d); x.setLineDash([]); } } }
    lay.groups.forEach((g, i) => { const [a, b] = this.pos[i]; at(a, b); x.strokeStyle = '#d62f43'; x.lineWidth = 1.3 / this.k; x.setLineDash([6 / this.k, 5 / this.k]); x.beginPath(); for (let c = 1; c < g.cols; c++) { x.moveTo(c * lay.W, 0); x.lineTo(c * lay.W, g.rows * lay.H); } for (let c = 1; c < g.rows; c++) { x.moveTo(0, c * lay.H); x.lineTo(g.cols * lay.W, c * lay.H); } x.stroke(); x.setLineDash([]);
      const s = Math.min(9, 16 / this.k); x.font = `600 ${s}px Figtree`; x.textAlign = 'right'; x.textBaseline = 'bottom'; x.fillStyle = '#70829a'; for (let q = 0; q < g.rows; q++) for (let c = 0; c < g.cols; c++) x.fillText('list ' + (g.first + q * g.cols + c + 1), (c + 1) * lay.W - s * 0.4, (q + 1) * lay.H - s * 0.3); });
  }
}
