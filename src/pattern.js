// Kresba jednoho dílu: obrys, úkosy, značky, sousedé. Souřadnice v mm, osa y dolů.
import GLYPHS from './glyphs.json'; import { cuts } from './cuts.js';

// --- písmo jako křivky, aby vyšlo stejně v PDF, SVG i na obrazovce
export const textWidth = (t, size) => [...t].reduce((w, c) => w + (GLYPHS[c] || GLYPHS['?'])[0], 0) * size / 1000;
export function text(t, x, y, size, { align = 0.5, angle = 0, f = '#000', o = 'popisky' } = {}) {
  const k = size / 1000, d = [], ca = Math.cos(angle), sa = Math.sin(angle); let u = -textWidth(t, size) * align;
  for (const c of t) { const g = GLYPHS[c] || GLYPHS['?']; for (let i = 1; i < g.length; i++) { const q = g[i], n = [q[0]]; for (let j = 1; j < q.length; j += 2) { const a = u + q[j] * k, b = -q[j + 1] * k + size * 0.34; n.push(x + a * ca - b * sa, y + a * sa + b * ca); } d.push(n); } u += g[0] * k; }
  return { d, f, o };
}
export const line = (P, s = '#000', w = 0.3, x = {}) => ({ d: P.map((p, i) => [i ? 'L' : 'M', p[0], p[1]]).concat(x.close ? [['Z']] : []), s, w, o: 'znacky', ...x });
export const circle = (x, y, r, a) => { const k = 0.5523 * r; return { d: [['M', x + r, y], ['C', x + r, y + k, x + k, y + r, x, y + r], ['C', x - k, y + r, x - r, y + k, x - r, y], ['C', x - r, y - k, x - k, y - r, x, y - r], ['C', x + k, y - r, x + r, y - k, x + r, y], ['Z']], o: 'popisky', ...a }; };
export const rect = (x, y, w, h, a) => ({ d: [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']], o: 'znacky', ...a });
export const shift = (p, x, y) => ({ ...p, d: p.d.map((q) => q.map((v, i) => (i ? v + (i % 2 ? x : y) : v))) });

// Zaoblený proužek přes hranu: stejný je na obou dílech a při lepení musí navazovat
export function bar({ p, n }, a, b, w) { const t = [-n[1], n[0]], k = 0.5523 * w, g = (u, v) => [p[0] + n[0] * u + t[0] * v, p[1] + n[1] * u + t[1] * v]; return { d: [['M', ...g(a, w)], ['L', ...g(b - w, w)], ['C', ...g(b - w + k, w), ...g(b, k), ...g(b, 0)], ['C', ...g(b, -k), ...g(b - w + k, -w), ...g(b - w, -w)], ['L', ...g(a, -w)], ['Z']], s: '#000', w: 0.28, f: '#b4b6ba', o: 'znacky' }; }
// Kapka s číslem souseda, špička ukazuje na hranu
export const drop = (x, y, r, a) => { const A = 0.82, n = [], at = (t, q) => [x + q * (a[0] * Math.cos(t) - a[1] * Math.sin(t)), y + q * (a[1] * Math.cos(t) + a[0] * Math.sin(t))]; n.push(['M', ...at(0, r * 1.62)]); const N = 8, s = (2 * Math.PI - 2 * A) / N, h = 4 / 3 * Math.tan(s / 4); n.push(['L', ...at(A, r)]); for (let i = 0; i < N; i++) { const t0 = A + i * s, t1 = t0 + s, p = at(t0, r), q = at(t1, r), u = at(t0 + Math.PI / 2, r * h), v = at(t1 + Math.PI / 2, r * h); n.push(['C', p[0] + u[0] - x, p[1] + u[1] - y, q[0] - v[0] + x, q[1] - v[1] + y, ...q]); } n.push(['Z']); return { d: n, f: '#fff', s: '#000', w: 0.3, o: 'popisky' }; };
export const arrow = (c, n, h, f, o) => { const t = [-n[1], n[0]], g = (a, b) => [c[0] + n[0] * a * h + t[0] * b * h, c[1] + n[1] * a * h + t[1] * b * h]; return line([g(1.15, 0), g(0.1, 1.05), g(0.1, 0.52), g(-0.95, 0.52), g(-0.95, -0.52), g(0.1, -0.52), g(0.1, -1.05)], null, 0, { close: true, f, o }); };

const along = (pt, A, x) => { let j = 0; while (j < A.length - 2 && A[j + 1] < x) j++; const t = Math.max(0, Math.min(1, (x - A[j]) / (A[j + 1] - A[j] || 1))), a = pt[j], b = pt[j + 1]; return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; };

export function drawPiece(flat, p, angle, o) {
  const ca = Math.cos(angle), sa = Math.sin(angle), R = (q) => [q[0] * ca - q[1] * sa, -(q[0] * sa + q[1] * ca)], out = [];
  const W = o.whole, fl = W && ((q) => { const [a, b] = W.line, u = [b[0] - a[0], b[1] - a[1]], l = u[0] * u[0] + u[1] * u[1] || 1, t = ((q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]) / l, f = [a[0] + t * u[0], a[1] + t * u[1]]; return [2 * f[0] - q[0], 2 * f[1] - q[1]]; }), loops = (W ? [W.full, ...p.loops.slice(1).flatMap((L) => [L.map((e) => e.p), L.map((e) => fl(e.p)).reverse()])] : p.loops.map((L) => L.map((e) => e.p))).map((L) => L.map(R)), S = []; for (const L of loops) L.forEach((a, i) => S.push([a, L[(i + 1) % L.length]]));
  const dist = (x, y) => { let d = Infinity; for (const [a, b] of S) { const ux = b[0] - a[0], uy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1))); d = Math.min(d, (a[0] + t * ux - x) ** 2 + (a[1] + t * uy - y) ** 2); } return Math.sqrt(d); };
  const inside = (x, y) => { let c = false; for (const [a, b] of S) if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; return c; };
  const depth = (x, y) => (inside(x, y) ? dist(x, y) : -1), taken = [];
  const RF = W && ((x, y) => { const [a, b] = W.r, u = [b[0] - a[0], b[1] - a[1]], l = u[0] * u[0] + u[1] * u[1] || 1, t = ((x - a[0]) * u[0] + (y - a[1]) * u[1]) / l; return [2 * (a[0] + t * u[0]) - x, 2 * (a[1] + t * u[1]) - y]; }), free1 = (x, y, r) => taken.every((t) => Math.hypot(t[0] - x, t[1] - y) > t[2] + r + 0.35), free = (x, y, r) => free1(x, y, r) && (!W || (() => { const [u, v] = RF(x, y); return Math.hypot(u - x, v - y) > 2 * r + 0.7 && free1(u, v, r); })());
  // 1) číslo dílu do nejširšího místa
  const X = loops[0].map((q) => q[0]), Y = loops[0].map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), mid = [(x0 + x1) / 2, (y0 + y1) / 2]; let best = [mid[0], mid[1], -1], bs = -1;
  for (let st = Math.max(1.5, Math.hypot(x1 - x0, y1 - y0) / 45), x = x0; x <= x1; x += st) for (let y = y0; y <= y1; y += st) { const d = depth(x, y), q = Math.min(d, 16) - 0.02 * Math.hypot(x - mid[0], y - mid[1]); if (d > 0 && q > bs) { bs = q; best = [x, y, d]; } }
  const room = o.room || 0, nm = o.name(p.id); let br = Math.max(1.6, Math.min(5.8, best[2] * 0.5)), far = null, tight = br < 2.4 ? 1 : 0;
  // číslo malého dílu stojí vedle a čárkou ukazuje dovnitř
  if (br < 2.4 && room) { const r = 2.7; for (let a = 0; a < 24 && !far; a++) { const t = -Math.PI / 2 + (a % 2 ? 1 : -1) * Math.ceil(a / 2) * Math.PI / 12; for (let l = 2; l < 60; l += 0.7) { const x = best[0] + Math.cos(t) * l, y = best[1] + Math.sin(t) * l; if (inside(x, y)) continue; const e = dist(x, y); if (e > r + 0.6 && e + r <= room) { far = [x, y, r]; break; } if (e + r > room) break; } } if (far) br = far[2]; }
  // 2) strany dílu
  const tx = (...a) => ({ ...text(...a), meta: a });
  if (W) W.r = W.line.map(R);
  const groups = []; for (const L of p.loops) { let cut = L.findIndex((e, i) => { const q = L[(i + L.length - 1) % L.length], a = flat.where.get(e.k), b = flat.where.get(q.k); return (a && a[0]) !== (b && b[0]); }); if (cut < 0) cut = 0; let g = null; for (let i = 0; i < L.length; i++) { const e = L[(cut + i) % L.length], w = flat.where.get(e.k), c = w ? w[0] : null; if (!g || g.c !== c) { g = { c, loop: L, start: e.p }; groups.push(g); } } }
  const items = [];
  for (const { c } of groups) {
    if (!c || !c.ok || (W && c.mid)) continue; const sides = c.side.filter((q) => q.piece === p.id && !q.twin);
    for (const sd of sides) {
      if (sd.done === out) continue; const A = sd.A, pt = sd.pt.map(R), me = c.side.indexOf(sd), other = c.side[1 - me], dir = me ? -1 : 1; // uvnitř je vlevo od směru 0 (osa y nahoru)
      const at = (x) => { const q = along(pt, A, x), e = Math.min(2.5, A[A.length - 1] / 4), a = along(pt, A, Math.max(0, x - e)), b = along(pt, A, Math.min(A[A.length - 1], x + e)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { p: q, n: [dir * (b[1] - a[1]) / l, -dir * (b[0] - a[0]) / l] }; };
      const key = `${c.id}:${me}`; if (items.some((z) => z.key === key)) continue;
      // úkos po souvislých úsecích
      const main = c.mid ? true : o.name(p.id) === o.name(other.piece) ? (me ? c.rise < 0 : c.rise >= 0) : o.rank(p.id) < o.rank(other.piece), B = cuts(c, o.bevel, main), runs = []; B.forEach(([a, b], i) => { const r = runs[runs.length - 1], k = Math.sign(a) || Math.sign(b); if (Math.sign(a) * Math.sign(b) < 0) a = b; if (r && r.k === k) { r.e = i; r.B.push([a, b]); } else runs.push({ k, s: i, e: i, B: [[a, b]] }); });
      // proužek podél hrany: je tak široký, o kolik se posune spodní hrana pěny; kde se úhel zmenšuje, zužuje se do ztracena
      for (const r of runs) if (r.k) {
        const s0 = sd.mark[r.s], s1 = sd.mark[r.e + 1], len = s1 - s0, In = [], Out = [], deg = (x) => { let q = r.s; while (q < r.e && sd.mark[q + 1] < x) q++; const [a, b] = r.B[q - r.s], t = Math.max(0, Math.min(1, (x - sd.mark[q]) / (sd.mark[q + 1] - sd.mark[q] || 1))); return Math.abs(a + t * (b - a)); };
        for (let i = 0, n = Math.max(2, Math.ceil(len / 2.5)); i <= n; i++) { const x = s0 + len * i / n, q = at(x); let d = Math.min(6, (o.foam || 5) * Math.tan(deg(x) * Math.PI / 180)); const bad = () => { const x = q.p[0] + q.n[0] * d, y = q.p[1] + q.n[1] * d; return !inside(x, y) || dist(x, y) < d * 0.8; }; for (let k = 0; k < 9 && d > 0.3 && bad(); k++) d *= 0.7; if (d <= 0.3) d = 0; Out.push(q.p); In.push([q.p[0] + q.n[0] * d, q.p[1] + q.n[1] * d, d]); }
        if (r.k > 0) { out.push(line([...Out, ...[...In].reverse().map((q) => [q[0], q[1]])], null, 0, { close: true, f: '#dfe3ea', o: 'ukos' }), line(In.map((q) => [q[0], q[1]]), '#777', 0.25, { dash: [2.6, 1.6], o: 'ukos' })); }
        else { const n = Math.max(2, Math.round(len / 1.8)); for (let i = 0; i <= n; i++) { const q = In[Math.round(i / n * (In.length - 1))], p = Out[Math.round(i / n * (In.length - 1))]; if (q[2] > 0.3) out.push(line([p, [q[0], q[1]]], '#777', 0.25, { o: 'ukos' })); } }
        // šipky a stupně: u stálého úhlu jednou za kus, u proměnlivého na obou koncích
        const vary = Math.abs(deg(s0) - deg(s1)) > 4 || r.B.some(([a, b]) => Math.abs(a - b) > 4), n = Math.max(vary ? 2 : 1, Math.round(len / 70)); for (let i = 0; i < n; i++) { const x = s0 + len * (i + 0.5) / n, b = deg(x); if (b >= 8) items.push({ key: key + 'u' + r.s + i, at, s: x, span: len / n, r: 2.5, w: Math.min(6, (o.foam || 5) * Math.tan(b * Math.PI / 180)), kind: 'bevel', b: r.k * Math.max(5, Math.round(b / 5) * 5) }); }
      }
      // lícovací značky
      sd.mark.slice(1, -1).forEach((x) => { const q = at(x), l = depth(q.p[0] + q.n[0] * 4, q.p[1] + q.n[1] * 4) > 1.5 ? 6 : depth(q.p[0] + q.n[0] * 2.5, q.p[1] + q.n[1] * 2.5) > 1 ? 4 : 2; out.push(bar(q, -0.9, l, l > 3 ? 0.95 : 0.6)); for (const d of [0.3, 0.8]) taken.push([q.p[0] + q.n[0] * l * d, q.p[1] + q.n[1] * l * d, 0.9]); });
      // rozdíly délek: píše se na delší hranu
      c.seg.forEach((z, i) => { const d = me ? z.diff : -z.diff; if (d < 0.95) return; { const s0 = sd.mark[i] + 2.2, s1 = sd.mark[i + 1] - 2.2, l = s1 - s0, W = []; if (l > 5) { const n = Math.max(2, Math.round(l / 3.4)); for (let k = 0; k <= 6 * n; k++) { const q = at(s0 + l * k / (6 * n)), h = 1.15 + 0.6 * Math.sin(k / 6 * 2 * Math.PI); W.push([q.p[0] + q.n[0] * h, q.p[1] + q.n[1] * h]); } out.push(line(W, '#b3260f', 0.25, { o: 'znacky' })); } } items.push({ key: key + 'd' + i, at, s: (sd.mark[i] + sd.mark[i + 1]) / 2, span: sd.mark[i + 1] - sd.mark[i], r: 3.5, kind: 'ease', t: '+' + Math.round(d) + ' mm' }); });
      const len = A[A.length - 1], n = Math.max(1, Math.round(len / 220)); if (c.mid && len < 14) continue; for (let i = 0; i < n; i++) items.push({ key: i ? key + 'n' + i : key, at, s: len * (i + 0.5) / n, span: len / n, r: c.mid ? 4.6 : 3.3, kind: c.mid ? 'twin' : 'nb', t: c.mid ? 'zrcadlo' : o.name(other.piece) + (c.letter || '') });
    }
  }
  if (far) taken.push(far, [best[0], best[1], 0.9]); else if (best[2] > 0) taken.push([best[0], best[1], br]);
  // místo, kam se lepí jiný kus modelu
  for (const z of o.seats?.(p.id) || []) { const pre = z.hatch.map((q) => line(q.map(R), '#aeb4bd', 0.25, { o: 'popisky' })); out.unshift(...pre); for (const e of z.edge) out.push(line(e.map(R), '#555', 0.35, { o: 'popisky' })); const c = R(z.c), big = z.a > 250, s = big ? 5 : 3.2; let q = null; for (const [dx, dy] of [[0, 0], [0, 9], [0, -9], [12, 0], [-12, 0], [0, 17], [0, -17]]) { const x = c[0] + dx, y = c[1] + dy; if (depth(x, y) > s * 0.7 && free(x, y, s * 0.8)) { q = [x, y]; break; } } q ||= c; taken.push([...q, s]); out.push(circle(q[0], q[1], s * 0.92, { f: '#fff', s: '#555', w: 0.35 }), tx(z.t, q[0], q[1], s)); }
  const cnt = o.count?.(p.id) || 1, tw = [best[0], best[1] + br + 2.4], twice = !far && !W && o.sym && [-12, -6, 0, 6, 12].every((d) => depth(tw[0] + d, tw[1]) > 2 && free(tw[0] + d, tw[1], 1)); if (twice) for (const d of [-11, -6.5, -2, 2, 6.5, 11]) taken.push([tw[0] + d, tw[1], 1.4]);
  // jméno dílu pod číslo, když se tam vejde; dlouhé na dva řádky
  let title = null; { const N = far ? '' : o.title?.(p.id) || ''; if (N) { const cutAt = N.indexOf(' a '), rows = [[N], ...(cutAt > 0 ? [[N.slice(0, cutAt) + ' a', N.slice(cutAt + 3)]] : []), ...(cutAt > 0 ? [[N.slice(0, cutAt)]] : [])]; find: for (const R2 of rows) for (const z of R2.length > 1 ? [3.2, 2.7] : [3.4, 2.9, 2.4]) { const W = Math.max(...R2.map((t) => textWidth(t, z))) / 2 + 0.6, H = R2.length * z * 1.15, base = twice ? tw[1] + 2.6 : best[1] + br + 1; for (const [x, y] of [[best[0], base + H / 2], [best[0], best[1] - br - 1 - H / 2], [best[0] + br + W + 0.6, best[1]], [best[0] - br - W - 0.6, best[1]]]) if ([-1, -0.5, 0, 0.5, 1].every((u) => [-0.5, 0.5].every((v) => depth(x + u * W, y + v * H) > 0.8)) && Array.from({ length: Math.ceil(2 * W) + 1 }, (_, i) => Math.min(W, i - W)).every((u) => free(x + u, y, H * 0.5))) { title = [R2, x, y, z, W, H]; break find; } } } } if (title) { const [, x, y, , W, H] = title; for (let u = -W; u <= W + 0.9; u++) taken.push([x + Math.min(u, W), y, H * 0.5]); }
  let many = null; if (cnt > 1 && !o.sym) { const T = `vyřízni ${cnt}×`; for (const z of [3.4, 2.8, 2.2]) { const h = textWidth(T, z) / 2 + 0.6; for (const [dx, dy] of [[0, br + z], [0, -br - z], [br + h + 0.8, 0], [-br - h - 0.8, 0]]) { const x = best[0] + dx, y = best[1] + dy; if ([-1, -0.5, 0, 0.5, 1].every((u) => depth(x + u * h, y) > z * 0.7 && free(x + u * h, y, z * 0.4))) { many = [x, y, z, h]; break; } } if (many) break; } many ||= [best[0], best[1] + br + 2.2, 2, textWidth(T, 2) / 2]; for (const u of [-1, -0.6, -0.2, 0.2, 0.6, 1]) taken.push([many[0] + u * many[3], many[1], many[2] * 0.55]); }
  // 3) černá čárka na průběžné hraně, kam přijde spoj dvou sousedů
  for (const g of groups) { if (groups.length < 2) break; const i = g.loop.findIndex((e) => e.p === g.start), n = g.loop.length, a = R(g.loop[(i + n - 2) % n].p), b = R(g.start), c = R(g.loop[(i + 2) % n].p), u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], t = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])); if (t > 0.9) continue; const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, e = [(c[0] - a[0]) / l, (c[1] - a[1]) / l], m = inside(b[0] + e[1], b[1] - e[0]) ? [e[1], -e[0]] : [-e[1], e[0]], h = depth(b[0] + m[0] * 4, b[1] + m[1] * 4) > 1.5 ? 6 : depth(b[0] + m[0] * 2.5, b[1] + m[1] * 2.5) > 1 ? 4 : 2; out.push({ ...bar({ p: b, n: m }, -0.9, h, h > 3 ? 0.7 : 0.5), f: '#000' }); for (const d of [0.3, 0.8]) taken.push([b[0] + m[0] * h * d, b[1] + m[1] * h * d, 0.9]); }
  // 4) popisky na volná místa, důležité první
  const W9 = [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36, 0.45, -0.45], within = (it, ks) => { for (const k of ks) for (const dp of [1.4, 3, 5, 8, 12]) for (const w of W9) {
      const q = it.at(it.s + w * it.span), r = it.r * k, d = r * (it.kind === 'nb' ? 1.5 : 1) + dp, x = q.p[0] + q.n[0] * d, y = q.p[1] + q.n[1] * d;
      if (depth(x, y) > r + 0.5 && free(x, y, r)) return [x, y, r, q, k];
    } return null; };
  // malý díl: když se popisek dovnitř nevejde v čitelné velikosti, stojí vně obrysu a špičkou ukazuje na hranu (papír kolem dílu na to nechává místo)
  const outside = (it) => { if (!room) return null; const k = it.kind === 'ease' ? 0.85 : Math.max(0.7, 2.3 / it.r); for (const dp of [0.5, 1.2, 2.2]) for (const w of W9) {
      const q = it.at(it.s + w * it.span), r = it.r * k, d = r * (it.kind === 'nb' ? 1.5 : it.kind === 'ease' ? 0.9 : 1.05) + dp, x = q.p[0] - q.n[0] * d, y = q.p[1] - q.n[1] * d, e = dist(x, y);
      if (!inside(x, y) && e > r * (it.kind === 'ease' ? 0.5 : 1) + 0.3 && e + r <= room && free(x, y, it.kind === 'ease' ? r * 0.6 : r)) return [x, y, r, { p: q.p, n: q.n.map((v) => -v) }, k, true];
    } return null; };
  const put = (it) => { const big = it.kind === 'nb' || it.kind === 'twin'; return within(it, [1, 0.8]) || outside(it) || within(it, big ? [0.62, 0.48] : [0.65]); };
  const rank = { nb: 0, twin: 0, ease: 1, bevel: 2 }; items.sort((a, b) => rank[a.kind] - rank[b.kind]); let lost = 0;
  for (const it of items) {
    let z = put(it); if (!z || (!z[5] && z[4] < 0.75 && it.kind !== 'bevel')) tight++; if (!z) { if (it.kind === 'ease' || it.kind === 'bevel') { lost++; continue; } const q = it.at(it.s), r = 1.3; z = [q.p[0] - q.n[0] * 2.4, q.p[1] - q.n[1] * 2.4, r, q, 0.42]; }
    const [x, y, r, q, k] = z; taken.push([x, y, r]);
    if (it.kind === 'nb') { const ux = q.p[0] - x, uy = q.p[1] - y, l = Math.hypot(ux, uy) || 1; out.push(drop(x, y, r, [ux / l, uy / l]), tx(it.t, x, y, (it.t.length > 3 ? 2.5 : 3) * k)); }
    if (it.kind === 'twin' && z[5]) { const an = Math.atan2(q.n[0], -q.n[1]); out.push(text(it.t, x, y, 2.6 * k, { angle: Math.abs(an) > Math.PI / 2 ? an + Math.PI : an })); continue; }
    if (it.kind === 'twin') { const an = Math.atan2(q.n[0], -q.n[1]), t = [-q.n[1], q.n[0]], c = [q.p[0] + q.n[0] * 3.4 * k, q.p[1] + q.n[1] * 3.4 * k], d = Math.hypot(x - c[0], y - c[1]); if (z.length === 5 && k > 0.45 && d > 3 * k) out.push(arrow([c[0] + t[0] * 0, c[1]], q.n.map((v) => -v), 1.9 * k, '#111', 'popisky')); out.push(text(it.t, x, y, 2.9 * k, { angle: Math.abs(an) > Math.PI / 2 ? an + Math.PI : an })); }
    if (it.kind === 'ease') out.push(tx(it.t, x, y, 2.4 * k, { f: '#b3260f' }));
    if (it.kind === 'bevel') { const s = it.b > 0 ? 1 : -1, exact = o.bevel === 'exact'; out.push(arrow([x, exact ? y - 1.1 * k : y], [q.n[0] * s, q.n[1] * s], (exact ? 1.5 : 2.1) * k, '#b4b6ba', 'ukos')); if (exact) out.push(tx(Math.abs(it.b) + '°', x, y + 1.6 * k, 2 * k, { f: '#444', o: 'ukos' })); }
  }
  // souměrný díl přes střed: značky se zrcadlí na druhou půlku, střed je čerchovaná čára
  if (W) { const mir = (q) => (q.meta ? text(q.meta[0], ...RF(q.meta[1], q.meta[2]), q.meta[3], q.meta[4]) : { ...q, d: q.d.map((c) => { const n = [c[0]]; for (let i = 1; i < c.length; i += 2) n.push(...RF(c[i], c[i + 1])); return n; }) }); out.push(...out.map(mir)); const [a, b] = W.r; out.push(line([a, b], '#1b69c9', 0.35, { dash: [5, 1.4, 0.9, 1.4], o: 'znacky' })); }
  if (far) { const [x, y, r] = far, l = Math.hypot(best[0] - x, best[1] - y) || 1, u = [(best[0] - x) / l, (best[1] - y) / l]; out.push(line([[x + u[0] * r, y + u[1] * r], best], '#111', 0.3, { o: 'popisky' }), circle(best[0], best[1], 0.55, { f: '#111' }), circle(x, y, r, { f: '#111' }), text(nm, x, y, r * (nm.length > 2 ? 0.92 : 1.1), { f: '#fff' })); }
  else out.push(circle(best[0], best[1], br, { f: '#111' }), text(nm, best[0], best[1], br * (nm.length > 2 ? 0.92 : 1.1), { f: '#fff' }));
  if (title && o.seats?.(p.id)?.length) out.push(rect(title[1] - title[4], title[2] - title[5] / 2, 2 * title[4], title[5], { f: '#fff', o: 'popisky' })); if (title) title[0].forEach((t, i, L) => out.push(text(t, title[1], title[2] + (i - (L.length - 1) / 2) * title[3] * 1.15, title[3], { f: '#12233a' })));
  if (twice) out.push(text(`${cnt}× takhle, ${cnt}× zrcadlově`, ...tw, 2)); if (many) out.push(text(`vyřízni ${cnt}×`, many[0], many[1], many[2], { f: '#1b69c9' }));
  const cut = { d: loops.flatMap((L) => L.map((q, i) => [i ? 'L' : 'M', q[0], q[1]]).concat([['Z']])), s: '#000', w: 0.4, o: 'rez' };
  const prims = [cut, ...out].map((q) => shift(q, -x0, -y0));
  return { prims, cut: prims[0], x0, y0, w: x1 - x0, h: y1 - y0, lost, tight };
}
