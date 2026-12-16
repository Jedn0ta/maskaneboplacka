// Rozvržení dílů na listy. Co se vejde na jeden list, se nikdy nedělí; větší díl dostane víc listů k slepení.
const CELL = 2;
const rot = (P, a) => { const c = Math.cos(a), s = Math.sin(a); return P.map((p) => [p[0] * c - p[1] * s, -(p[0] * s + p[1] * c)]); };
const box = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of P) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c - a, d - b]; };

function raster(P) {
  const [x0, y0, w, h] = box(P), W = Math.ceil(w / CELL) + 2, H = Math.ceil(h / CELL) + 2, G = new Uint8Array(W * H), set = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H) G[y * W + x] = 1; };
  for (let j = 0; j < H; j++) { const y = y0 + (j - 0.5) * CELL, X = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if ((a[1] > y) !== (b[1] > y)) X.push((b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]); }); X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) for (let x = Math.floor((X[i] - x0) / CELL) + 1; x <= Math.floor((X[i + 1] - x0) / CELL) + 1; x++) set(x, j); }
  P.forEach((a, i) => { const b = P[(i + 1) % P.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) + 1; for (let k = 0; k <= n; k++) { const x = Math.floor((a[0] + (b[0] - a[0]) * k / n - x0) / CELL) + 1, y = Math.floor((a[1] + (b[1] - a[1]) * k / n - y0) / CELL) + 1; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) set(x + u, y + v); } });
  const L = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (G[j * W + i]) L.push([i, j]); L.sort((a, b) => (Math.abs(b[0] - W / 2) + Math.abs(b[1] - H / 2)) - (Math.abs(a[0] - W / 2) + Math.abs(a[1] - H / 2)));
  return { W, H, L, w, h };
}

// polys: [{ id, P: obrys v rovině (y nahoru) }], W×H: využitelná plocha listu v mm
// fixed: { groups: [[sloupce, řady]], place: [{ id, g, x, y, angle, P }] } jsou ručně položené díly, ostatní se vejdou kolem nich
// Bez ručního rozložení zkusí víc pořadí a nechá to, které spotřebuje nejmíň papíru
export function pack(polys, W, H, pad = 3, fixed = null) {
  let best = packOnce(polys, W, H, pad, fixed); if (fixed || polys.length < 3 || best.pages < 2) return best;
  const size = (P) => { const b = box(P); return Math.max(b[2], b[3]); }, all = polys.reduce((s, q) => s + area(q.P), 0), least = Math.max(1, Math.ceil(all / (W * H * 0.8))), used = (r) => { const L = r.groups.length - 1; return r.pages * 1e4 + r.place.reduce((m, p) => (p.g === L ? Math.max(m, p.y) : m), 0); };
  const long = [...polys].sort((a, b) => size(b.P) - size(a.P)); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, n = polys.length > 24 ? 6 : 14;
  for (let i = 0; i < n && best.pages > least; i++) { const o = i === 0 ? long : [...polys].map((q) => [q, area(q.P) * (0.45 + 1.1 * rnd())]).sort((a, b) => b[1] - a[1]).map((q) => q[0]), r = packOnce(o, W, H, pad, null, true); if (used(r) < used(best)) best = r; }
  return best;
}
const area = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - p[1] * q[0]; }, 0)) / 2;
function packOnce(polys, W, H, pad, fixed, keep = false) {
  const groups = [], place = [], cw = Math.floor(W / CELL), ch = Math.floor(H / CELL);
  const tile = (g, c, r) => g.grid[r * g.cols + c], list = keep ? [...polys] : [...polys].sort((a, b) => area(b.P) - area(a.P)), small = [];
  const newGroup = (cols, rows) => { const g = { cols, rows, grid: Array.from({ length: cols * rows }, () => new Uint8Array(cw * ch)) }; groups.push(g); return g; };
  const mark = (g, k, x, y) => { for (const [i, j] of k.L) { const X = Math.floor(x / CELL) + i - 1, Y = Math.floor(y / CELL) + j - 1, c = Math.floor(X / cw), r = Math.floor(Y / ch); if (c >= 0 && r >= 0 && c < g.cols && r < g.rows) tile(g, c, r)[(Y - r * ch) * cw + X - c * cw] = 1; } };
  if (fixed) { for (const [c, r] of fixed.groups) newGroup(c, r); for (const q of fixed.place) { mark(groups[q.g], raster(rot(q.P, q.angle)), q.x, q.y); place.push({ id: q.id, angle: q.angle, g: q.g, x: q.x, y: q.y }); } }
  for (const q of list) {
    let best = null; for (let i = 0; i < 36; i++) { const a = i * Math.PI / 36, [, , w, h] = box(rot(q.P, a)), c = Math.max(1, Math.ceil((w + 2 * pad) / W)), r = Math.max(1, Math.ceil((h + 2 * pad) / H)), s = c * r * 1e6 + w * h; if (!best || s < best.s) best = { a, w, h, c, r, s }; }
    if (best.c * best.r === 1) { small.push({ ...q, a: best.a }); continue; }
    const g = newGroup(best.c, best.r), x = (best.c * W - best.w) / 2, y = (best.r * H - best.h) / 2, k = raster(rot(q.P, best.a)); place.push({ id: q.id, angle: best.a, g: groups.length - 1, x, y });
    mark(g, k, x, y);
  }
  for (const q of small) {
    const R = (keep ? [0, 1, 2, 3, 0.5, 1.5, 2.5, 3.5] : [0, 1, 2, 3]).map((i) => ({ a: q.a + i * Math.PI / 2 })).map((z) => ({ ...z, k: raster(rot(q.P, z.a)) })).filter((z) => z.k.W <= cw && z.k.H <= ch); let hit = null;
    const tryPage = (gi, c, r) => { const G = tile(groups[gi], c, r); let b = null; for (const z of R) { scan: for (let y = 0; y + z.k.H <= ch; y++) for (let x = 0; x + z.k.W <= cw; x++) { if (b && (y + z.k.H) * 1000 + x >= b.s) break scan; let ok = true; for (const [i, j] of z.k.L) if (G[(y + j) * cw + x + i]) { ok = false; break; } if (ok) { b = { z, x, y, s: (y + z.k.H) * 1000 + x, gi, c, r }; break scan; } } } return b; };
    for (let gi = 0; gi < groups.length && !hit; gi++) for (let r = 0; r < groups[gi].rows && !hit; r++) for (let c = 0; c < groups[gi].cols && !hit; c++) hit = tryPage(gi, c, r);
    if (!hit) { newGroup(1, 1); hit = tryPage(groups.length - 1, 0, 0); }
    const G = tile(groups[hit.gi], hit.c, hit.r); for (const [i, j] of hit.z.k.L) G[(hit.y + j) * cw + hit.x + i] = 1;
    place.push({ id: q.id, angle: hit.z.a, g: hit.gi, x: hit.c * W + (hit.x + 1) * CELL, y: hit.r * H + (hit.y + 1) * CELL });
  }
  const used = groups.filter((g, i) => place.some((p) => p.g === i)), no = new Map(used.map((g, i) => [groups.indexOf(g), i])); for (const p of place) p.g = no.get(p.g);
  let n = 0; for (const g of used) { g.first = n; n += g.cols * g.rows; delete g.grid; }
  return { groups: used, place, pages: n, W, H };
}
