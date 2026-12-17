// Vzory střihu: kudy vedou spoje na stejném tvaru. Po tvaru jsou spoje přímo v předlohách, tady jsou ostatní.
const PLAIN = /^(?:[a-hj-np-w][0-9c]|m[cm]|e[io]|c[xyz][0-9]|e[0-9][0-9])$/;
export const STYLES = [['', 'Po tvaru', 'Dlouhé pruhy a spoje v hranách obličeje'], ['pasy', 'Pásy', 'Prstence kolem očí a úst, jako svaly'], ['lamely', 'Lamely', 'Vodorovné pláty nad sebou, jako brnění'], ['zebra', 'Žebra', 'Úzké svislé pruhy shora dolů'], ['plosky', 'Plošky', 'Rovné plošky s ostrými hranami']];
// [složitost, spoje]: -1 vždycky, 0 střední, 1 podrobná, 2 nejvíc dílů
const H = {
  '': [[2, 'c1 c2 c3, b1 b2, t1 t2, f1 b1, k1 k2 p2 p1 k1, l1 k2, p2 p3 p4, k2 k3 k4, s0 s1, p2 h2 j2, h1 j1, d1 h1, u2 c2 b2, c1 u1, n0 c1']],
  pasy: [[-1, 'b0 b1 b2 b3 b4, c1 c2 c3 b4, eo b4, n0 c1, s0 ei, s1 k1 k2 k3 b4, s0 s1 w1 w2 n3, n2 w1, h0 h1 h2 h3 h4'], [0, 'f0 f1 f2 f3, w2 p1 p2 h2, p2 p3 p4, m0 m1 mc q1 q0, d0 d1 mc, b4 k3'], [1, 'eo c3, eo k2, ei l2 k1, t1 f1, p1 mc, k3 p3 h3, h2 j2'], [2, 't2 f2 b3, f1 b1, c1 b1, c2 b2, l1 k2, u1 c1, u2 c2, k2 p2, k1 p1, h1 j1, h3 j3, mm mc']],
  lamely: [[-1, 'f0 f1 f2 f3, b0 b1 b2 b3 b4, n0 s0 ei, eo b4, n3 w2 p1 p2 p3 p4, h0 h1 h2 h3 h4'], [0, 'n1 s1 k1 k2 k3 k4, n2 w1 w2, m0 m1 mc p2, d0 d1 h2, q0 q1 mc'], [1, 'c1 c2 c3 b4, n0 c1, b4 k3 p3 h3 j3, w1 k1'], [2, 't2 f2 b3, t1 f1 b1, k2 p2, h1 j1, h2 j2, mm mc, k1 p1, f2 b2']],
  zebra: [[-1, 't1 f1 b1 c1 s0 s1 w1 w2 m1 q1 d1 h1 j1, t3 f3 b4 k3 p3 h3 j3, eo b4, ei s0'], [0, 't2 f2 b2 c2 u2, l1 k2 p2 h2 j2, b0 b1 b2 b3 b4, n2 w1'], [1, 'f2 b3 c3 eo, c1 u1, l2 k1 p1 mc d1, n3 w2'], [2, 'f0 f1 f2 f3, s1 k1 k2 k3 k4, w2 p1 p2 p3 p4, h0 h1 h2 h3 h4, m0 m1 mc q1 q0']],
};
const Z = {
  '': [[2, 'c1 c2, f0 f1 f2 f3, l1 k1 c1 g1, eo k2, v1 w1, r1 a1, u1 b2, t1 t2, f1 b2, k1 k2 k3']],
  pasy: [[-1, 'b1 b2 b3 b4, r0 b1, a0 ei, eo b4, v0 k1 k2 k3, r1 a1 v1 w1'], [0, 'f0 f1 f2 f3, n0 n1 v2 w2, l2 v0, eo k2, b0 b1 a0 v0 w0'], [1, 't2 f2 b3, r0 a0 v0, k1 c1 g1, u1 b2, n1 n3 n4'], [2, 't1 f1 b1, k2 c2 g2, l1 k1, v0 v1 v2, w3 w2 w1 w0 g1 g2 g3, a0 a1 n1']],
  lamely: [[-1, 'f0 f1 f2 f3, b0 b1 b2 b3 b4, r0 a0 ei, eo b4, v0 k1 k2 k3, a0 a1 n1 n3 n4'], [0, 'r1 a1 v1 w1, ei v0 w0, w3 w2 w1 w0 g1 g2 g3, n0 n1'], [1, 't2 f2 b3, v0 v1 v2 w2, k2 c2 g2'], [2, 't1 f1 b1, l1 k1 c1 g1, eo k2']],
  zebra: [[-1, 't1 f1 b1 a0 a1 n1 n3 n4, t2 f2 b2 u2, l1 k1 c1 g1, a0 ei, eo b4'], [0, 'f2 b3 eo k2 c2 g2, ei v0 w0, b1 b2 b3 b4'], [1, 'n0 n1, b1 u1, l2 v0, v0 v1 v2 w2, f3 b4'], [2, 'f0 f1 f2 f3, v0 k1 k2 k3, r1 a1 v1 w1, w3 w2 w1 w0 g1 g2 g3']],
};
const sub = (a, b) => a.map((x, i) => x - b[i]), unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
// h: půlka s pojmenovanými body. Spoje přidaných částí (zobák, obruba, dírky, zadní část hlavy) zůstanou.
export function restyle(h, style = '') {
  const T = h.p.r0 ? Z : h.p.k1 && h.p.c1 ? H : null; if (!T) return h; const E = new Set(), near = new Set(); for (const f of h.f) { const x = !f.every((k) => PLAIN.test(k)) || f.some((k) => /^c[xyz]|^e\d\d/.test(k)); f.forEach((a, i) => { const b = f[(i + 1) % f.length]; for (const k of [a + ' ' + b, b + ' ' + a]) { E.add(k); if (x) near.add(k); } }); }
  if (style === 'plosky') { facets(h); return h; } if (style) h.e = h.e.filter(([a, b]) => near.has(a + ' ' + b));
  for (const [l, s] of T[style] || []) for (const c of s.split(',').map((x) => x.trim().split(/\s+/))) for (let i = 1; i < c.length; i++) if (E.has(c[i - 1] + ' ' + c[i])) h.e.push([c[i - 1], c[i], l]); return h;
}
// Předloha bez pojmenovaného obličeje (přilby, robot): nejvíc dílů dá spoj i do mírnějších hran
export function finer(h) { const E = h.e.slice(), has = new Set(E.map(([a, b]) => (a < b ? a + ' ' + b : b + ' ' + a))); facets(h); h.e = [...E, ...h.e.filter(([a, b, l]) => l < 1 && !has.has(a < b ? a + ' ' + b : b + ' ' + a)).map(([a, b]) => [a, b, 2])]; h.hard = false; return h; }
// Plošky: spoj je v každé hraně, kde se tvar láme; čím podrobnější, tím menší úhel stačí
function facets(h) {
  const N = new Map(), nor = (f) => { const p = f.map((k) => h.p[k]), u = sub(p[2], p[0]), v = p[3] ? sub(p[3], p[1]) : sub(p[2], p[1]); return unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); }; for (const f of h.f) { const n = nor(f); f.forEach((a, i) => { const b = f[(i + 1) % f.length], k = a < b ? a + ' ' + b : b + ' ' + a; (N.get(k) || N.set(k, []).get(k)).push(n); }); }
  h.e = []; h.hard = true; for (const [k, L] of N) { if (L.length !== 2) continue; const a = Math.acos(Math.max(-1, Math.min(1, L[0][0] * L[1][0] + L[0][1] * L[1][1] + L[0][2] * L[1][2]))) * 180 / Math.PI, l = a > 26 ? -1 : a > 17 ? 0 : a > 9 ? 1 : 2; h.e.push([...k.split(' '), l]); }
}
