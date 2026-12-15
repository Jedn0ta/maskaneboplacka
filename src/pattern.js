// Kresba jednoho dílu: obrys, úkosy, značky, sousedé. Souřadnice v mm, osa y dolů.
import GLYPHS from './glyphs.json';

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

// Úkos jedné strany ve stupních: kladný pod díl, záporný ven, 0 kolmo
export function bevel(angle, mode, main) {
  const a = Math.abs(angle), s = Math.sign(angle);
  if (mode === '45') return a < 30 ? 0 : a < 70 ? (main ? 45 * s : 0) : 45 * s;
  return a < 19 ? 0 : s * Math.min(60, Math.round(a / 2 / 5) * 5);
}

const along = (pt, A, x) => { let j = 0; while (j < A.length - 2 && A[j + 1] < x) j++; const t = Math.max(0, Math.min(1, (x - A[j]) / (A[j + 1] - A[j] || 1))), a = pt[j], b = pt[j + 1]; return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; };

export function drawPiece(flat, p, angle, o) {
  const ca = Math.cos(angle), sa = Math.sin(angle), R = (q) => [q[0] * ca - q[1] * sa, -(q[0] * sa + q[1] * ca)], out = [];
  const loops = p.loops.map((L) => L.map((e) => R(e.p))), S = []; for (const L of loops) L.forEach((a, i) => S.push([a, L[(i + 1) % L.length]]));
  const dist = (x, y) => { let d = Infinity; for (const [a, b] of S) { const ux = b[0] - a[0], uy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1))); d = Math.min(d, (a[0] + t * ux - x) ** 2 + (a[1] + t * uy - y) ** 2); } return Math.sqrt(d); };
  const inside = (x, y) => { let c = false; for (const [a, b] of S) if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; return c; };
  const depth = (x, y) => (inside(x, y) ? dist(x, y) : -1), taken = [];
  const free = (x, y, r) => taken.every((t) => Math.hypot(t[0] - x, t[1] - y) > t[2] + r + 0.35);
  // 1) číslo dílu do nejširšího místa
  const X = loops[0].map((q) => q[0]), Y = loops[0].map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), mid = [(x0 + x1) / 2, (y0 + y1) / 2]; let best = [mid[0], mid[1], -1], bs = -1;
  for (let st = Math.max(1.5, Math.hypot(x1 - x0, y1 - y0) / 45), x = x0; x <= x1; x += st) for (let y = y0; y <= y1; y += st) { const d = depth(x, y), q = Math.min(d, 16) - 0.02 * Math.hypot(x - mid[0], y - mid[1]); if (d > 0 && q > bs) { bs = q; best = [x, y, d]; } }
  const br = Math.max(1.6, Math.min(5.2, best[2] * 0.5)), nm = o.name(p.id);
  // 2) strany dílu
  const groups = []; for (const L of p.loops) { let cut = L.findIndex((e, i) => { const q = L[(i + L.length - 1) % L.length], a = flat.where.get(e.k), b = flat.where.get(q.k); return (a && a[0]) !== (b && b[0]); }); if (cut < 0) cut = 0; let g = null; for (let i = 0; i < L.length; i++) { const e = L[(cut + i) % L.length], w = flat.where.get(e.k), c = w ? w[0] : null; if (!g || g.c !== c) { g = { c, loop: L, start: e.p }; groups.push(g); } } }
  const items = [];
  for (const { c } of groups) {
    if (!c || !c.ok) continue; const sides = c.side.filter((q) => q.piece === p.id && !q.twin);
    for (const sd of sides) {
      if (sd.done === out) continue; const A = sd.A, pt = sd.pt.map(R), me = c.side.indexOf(sd), other = c.side[1 - me], dir = me ? -1 : 1; // uvnitř je vlevo od směru 0 (osa y nahoru)
      const at = (x) => { const q = along(pt, A, x), e = Math.min(2.5, A[A.length - 1] / 4), a = along(pt, A, Math.max(0, x - e)), b = along(pt, A, Math.min(A[A.length - 1], x + e)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { p: q, n: [dir * (b[1] - a[1]) / l, -dir * (b[0] - a[0]) / l] }; };
      const key = `${c.id}:${me}`; if (items.some((z) => z.key === key)) continue;
      // úkos po souvislých úsecích
      const main = c.mid ? true : o.rank(p.id) < o.rank(other.piece) || (other.piece === p.id && !me), B = c.seg.map((z) => bevel(z.angle, o.bevel, main)), runs = []; B.forEach((b, i) => { const r = runs[runs.length - 1]; if (r && r.b === b) r.e = i; else runs.push({ b, s: i, e: i }); });
      for (const r of runs) if (r.b) {
        const s0 = sd.mark[r.s], s1 = sd.mark[r.e + 1], len = s1 - s0, off = r.b > 0 ? Math.max(1.3, Math.min(6, o.foam * Math.tan(r.b * Math.PI / 180))) : 1.6, Q = [];
        for (let i = 0, n = Math.max(2, Math.ceil(len / 3)); i <= n; i++) { const q = at(s0 + len * i / n); let d = off; for (let k = 0; k < 4 && dist(q.p[0] + q.n[0] * d, q.p[1] + q.n[1] * d) < d * 0.8; k++) d *= 0.7; Q.push([q.p[0] + q.n[0] * d, q.p[1] + q.n[1] * d]); }
        out.push(line(Q, '#777', 0.25, { dash: r.b > 0 ? [2.6, 1.6] : [0.5, 1.2], o: 'ukos' }));
        const n = Math.max(1, Math.round(len / 130)); for (let i = 0; i < n; i++) items.push({ key: key + 'u' + r.s + i, at, s: s0 + len * (i + 0.5) / n, span: len / n, r: 2.5, kind: 'bevel', b: r.b });
      }
      // lícovací značky
      sd.mark.slice(1, -1).forEach((x) => { const q = at(x), l = Math.max(1.2, Math.min(5, depth(q.p[0] + q.n[0] * 2.5, q.p[1] + q.n[1] * 2.5) > 1 ? 5 : 2)); out.push(line([q.p, [q.p[0] + q.n[0] * l, q.p[1] + q.n[1] * l]], '#000', 0.9)); for (const d of [0.3, 0.8]) taken.push([q.p[0] + q.n[0] * l * d, q.p[1] + q.n[1] * l * d, 0.9]); });
      // rozdíly délek: píše se na delší hranu
      c.seg.forEach((z, i) => { const d = me ? z.diff : -z.diff; if (d >= 0.95) items.push({ key: key + 'd' + i, at, s: (sd.mark[i] + sd.mark[i + 1]) / 2, span: sd.mark[i + 1] - sd.mark[i], r: 3.5, kind: 'ease', t: '+' + Math.round(d) + ' mm' }); });
      const len = A[A.length - 1], n = Math.max(1, Math.round(len / 220)); if (c.mid && len < 14) continue; for (let i = 0; i < n; i++) items.push({ key: i ? key + 'n' + i : key, at, s: len * (i + 0.5) / n, span: len / n, r: c.mid ? 4.4 : 3.1, kind: c.mid ? 'twin' : 'nb', t: c.mid ? 'zrcadlo' : o.name(other.piece) + (c.letter || '') });
    }
  }
  if (best[2] > 0) taken.push([best[0], best[1], br]);
  const tw = [best[0], best[1] + br + 2.2], twice = o.sym && [-12, -6, 0, 6, 12].every((d) => depth(tw[0] + d, tw[1]) > 2 && free(tw[0] + d, tw[1], 1)); if (twice) for (const d of [-11, -6.5, -2, 2, 6.5, 11]) taken.push([tw[0] + d, tw[1], 1.4]);
  // 3) popisky na volná místa, důležité první
  const put = (it) => {
    for (const k of it.kind === 'nb' || it.kind === 'twin' ? [1, 0.8, 0.62, 0.48] : [1, 0.8, 0.65]) for (const dp of [1.4, 3, 5, 8, 12]) for (const w of [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36, 0.45, -0.45]) {
      const q = it.at(it.s + w * it.span), r = it.r * k, d = r * (it.kind === 'nb' ? 1.5 : 1) + dp, x = q.p[0] + q.n[0] * d, y = q.p[1] + q.n[1] * d;
      if (depth(x, y) > r + 0.5 && free(x, y, r)) return [x, y, r, q, k];
    } return null;
  };
  const rank = { nb: 0, twin: 0, ease: 1, bevel: 2 }; items.sort((a, b) => rank[a.kind] - rank[b.kind]); let lost = 0;
  for (const it of items) {
    let z = put(it); if (!z) { if (it.kind === 'ease' || it.kind === 'bevel') { lost++; continue; } const q = it.at(it.s), r = 1.3; z = [q.p[0] - q.n[0] * 2.4, q.p[1] - q.n[1] * 2.4, r, q, 0.42]; }
    const [x, y, r, q, k] = z; taken.push([x, y, r]);
    if (it.kind === 'nb') { const ux = q.p[0] - x, uy = q.p[1] - y, l = Math.hypot(ux, uy) || 1, a = [ux / l, uy / l]; out.push({ d: [['M', x + a[0] * r * 1.45, y + a[1] * r * 1.45], ['L', x - a[1] * r * 0.72 + a[0] * r * 0.69, y + a[0] * r * 0.72 + a[1] * r * 0.69], ['L', x + a[1] * r * 0.72 + a[0] * r * 0.69, y - a[0] * r * 0.72 + a[1] * r * 0.69], ['Z']], f: '#000', o: 'popisky' }, circle(x, y, r, { f: '#fff', s: '#000', w: 0.25 }), text(it.t, x, y, (it.t.length > 3 ? 2.5 : 3) * k)); }
    if (it.kind === 'twin') { const an = Math.atan2(q.n[0], -q.n[1]); out.push(text(it.t, x, y, 2.9 * k, { angle: Math.abs(an) > Math.PI / 2 ? an + Math.PI : an })); }
    if (it.kind === 'ease') out.push(text(it.t, x, y, 2.4 * k, { f: '#b3260f' }));
    if (it.kind === 'bevel') { const s = it.b > 0 ? 1 : -1, n = [q.n[0] * s, q.n[1] * s], t = [-n[1], n[0]], h = 1.15 * k, c = [x - 0, y - 1.15 * k], g = (a, b) => [c[0] + n[0] * a * h + t[0] * b * h, c[1] + n[1] * a * h + t[1] * b * h]; out.push(line([g(1.2, 0), g(0, 1), g(0, 0.45), g(-1.1, 0.45), g(-1.1, -0.45), g(0, -0.45), g(0, -1)], null, 0, { close: true, f: '#777', o: 'ukos' }), text(Math.abs(it.b) + '°', x, y + 1.35 * k, 2 * k, { f: '#444', o: 'ukos' })); }
  }
  // 4) klínky, kde se na rovné hraně střídají sousedé
  for (const g of groups) { const i = g.loop.findIndex((e) => e.p === g.start), n = g.loop.length, a = R(g.loop[(i + n - 2) % n].p), b = R(g.start), c = R(g.loop[(i + 2) % n].p), u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], t = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])); if (groups.length < 2 || t > 0.65) continue; const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, e = [(c[0] - a[0]) / l, (c[1] - a[1]) / l], m = [e[1], -e[0]], k = inside(b[0] + m[0], b[1] + m[1]) ? 1 : -1; out.push({ d: [['M', b[0] - e[0] * 0.8, b[1] - e[1] * 0.8], ['L', b[0] + e[0] * 0.8, b[1] + e[1] * 0.8], ['L', b[0] + k * m[0] * 4, b[1] + k * m[1] * 4], ['Z']], f: '#000', o: 'znacky' }); }
  out.push(circle(best[0], best[1], br, { f: '#111' }), text(nm, best[0], best[1], br * (nm.length > 2 ? 0.92 : 1.1), { f: '#fff' }));
  if (twice) out.push(text('1× takhle, 1× zrcadlově', ...tw, 2));
  const cut = { d: loops.flatMap((L) => L.map((q, i) => [i ? 'L' : 'M', q[0], q[1]]).concat([['Z']])), s: '#000', w: 0.4, o: 'rez' };
  const prims = [cut, ...out].map((q) => shift(q, -x0, -y0));
  return { prims, cut: prims[0], x0, y0, w: x1 - x0, h: y1 - y0, lost };
}
