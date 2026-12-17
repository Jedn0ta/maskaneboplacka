// Brnění a těla: torzo, ramena, paže, předloktí, ruka, pás, stehno, koleno, holeň. Míry v mm na postavu s hrudníkem 100 cm,
// y = 0 je spodek torza. Kreslí se pravá strana, levá je zrcadlo.
import { Half, mirrored } from './lowpoly.js'; import { muscles, pads } from './muscle.js';
const { sin, cos, PI, abs, sign, max, min, hypot } = Math, rad = PI / 180, lerp = (a, b, t) => a + (b - a) * t, hill = (x, c, w) => { const t = abs(x - c) / w; return t >= 1 ? 0 : (1 - t * t) ** 2; };

// --- torzo --------------------------------------------------------------------
// řady zdola: [písmeno, výška, půlšířka, dopředu, dozadu]; sloupce 0 střed vpředu, 4 bok, 8 páteř
const ROWS = [['a', 0, 168, 104, 108], ['b', 62, 158, 102, 98], ['c', 92, 153, 104, 92], ['d', 122, 148, 101, 88], ['e', 152, 147, 104, 86], ['f', 182, 149, 102, 87], ['g', 214, 153, 108, 92], ['h', 248, 160, 109, 100], ['i', 300, 170, 113, 112], ['j', 322, 176, 127, 117], ['k', 378, 182, 133, 122], ['l', 432, 176, 119, 119]];
const ANG = [0, 16, 35, 60, 90, 122, 146, 165, 180];
// svaly: o kolik mm která část vystoupí ven, řada → sloupce 0 až 8
const MUSCLE = { a: [-3, 4, -4, 4, 2, 3, 5, 7, -8], b: [-13, -3, -10, 7, 4, 4, 6, 9, -10], c: [-6, 18, 4, 8, 6, 5, 7, 11, -10], d: [-14, -3, -10, 8, 7, 7, 8, 12, -10], e: [-6, 20, 4, 9, 9, 10, 9, 12, -10], f: [-14, -3, -10, 9, 11, 13, 10, 12, -10], g: [-6, 20, 4, 11, 14, 16, 12, 11, -10], h: [-14, -3, -8, 10, 19, 18, 13, 10, -10], i: [-15, -2, 2, 6, 23, 21, 16, 10, -10], j: [-13, 16, 25, 18, 27, 24, 20, 12, -10], k: [-13, 19, 28, 22, 29, 25, 22, 13, -9], l: [-11, 12, 17, 11, 0, 18, 19, 11, -7] };
// spodní okraj prsních svalů není rovný: uprostřed a na bocích se zvedá
const DROP = { h: [4, 0, -2, 0, 4], i: [12, -3, -9, 1, 14], j: [14, -4, -11, 2, 18], k: [4, 0, -2, 0, 4] };
export const TORSO = {
  hero: ['Hrdinské', { m: 1, chest: 1.06, waist: 0.96 }],
  obr: ['Kulturista', { m: 1.18, chest: 1.17, waist: 1, deep: 1.12, neck: 1.1 }],
  stihle: ['Štíhlé', { m: 0.62, chest: 0.97, waist: 0.93 }],
  zena: ['Ženské', { m: 0.22, chest: 0.94, waist: 0.84, hips: 1.04, bust: 1 }],
  tluste: ['Tlusté', { m: 0, chest: 1.06, waist: 1.2, hips: 1.12, belly: 1, soft: true }],
  plat: ['Rytířský plát', { m: 0, chest: 1.04, waist: 0.95, keel: 1, plate: true }],
  pancir: ['Hranatý pancíř', { m: 0, chest: 1.06, waist: 0.96, box: 1, plate: true }],
};
export const CUT = [['', 'Celé torzo'], ['hrud', 'Hrudník'], ['predek', 'Jen předek'], ['bricho', 'Jen břicho']];
const SEAMS = {
  svaly: [[-1, 'a4 b4 c4 d4 e4 f4 g4 h4 i4 j4 k4, m1 s1, i0 i1 i2 i3 i4, a2 b2 c2 d2 e2 f2 g2 h2 i2, s1 s2 s3'], [0, 'b0 b1 b2, d0 d1 d2, f0 f1 f2, h0 h1 h2, c0 c1 c2, e0 e1 e2, g0 g1 g2, j0 j1 j2 j3 j4, a6 b6 c6 d6 e6 f6 g6 h6 i6 j6 k6 l6 m6 s2, i4 i5 i6, k3 l3 m3 s3'], [1, 'f2 f3 f4, h2 h3 h4, i6 i7 i8, k0 k1 k2 k3 k4, k4 k5 k6, d4 d5 d6'], [2, 'c2 c3 c4, i3 j3 k3, k1 l1 m1 s1, d6 d7 d8, k6 k7 k8, g4 g5 g6, a3 b3 c3']],
  hladke: [[-1, 'a4 b4 c4 d4 e4 f4 g4 h4 i4 j4 k4, s1 s2 s3, a2 b2 c2 d2 e2 f2 g2 h2 i2 j2 k2 l2 m2 s2'], [0, 'e0 e1 e2 e3 e4, a6 b6 c6 d6 e6 f6 g6 h6 i6 j6 k6 l6 m6 s2, i2 i3 i4'], [1, 'a3 b3 c3 d3 e3 f3 g3 h3 i3 j3 k3, i0 i1 i2, i4 i5 i6, e4 e5 e6'], [2, 'a1 b1 c1 d1 e1 f1 g1 h1 i1 j1 k1 l1 m1 s1, i6 i7 i8, e6 e7 e8, a5 b5 c5 d5 e5 f5 g5 h5 i5 j5 k5']],
  zena: [[-1, 'a4 b4 c4 d4 e4 f4 g4 h4 i4 j4 k4, s1 s2 s3, a2 b2 c2 d2 e2 f2 g2 h2 i2 j2 k2 l2 m2 s2'], [0, 'i0 i1 i2 i3 i4, j2 j3 j4, a6 b6 c6 d6 e6 f6 g6 h6 i6 j6 k6 l6 m6 s2'], [1, 'e0 e1 e2 e3 e4, i4 i5 i6, e4 e5 e6'], [2, 'j0 j1 j2, a3 b3 c3 d3 e3 f3 g3 h3 i3 j3, i6 i7 i8']],
  pancir: [[-1, 'a4 b4 c4 d4 e4 f4 g4 h4 i4 j4 k4, s1 s2 s3, h0 h1 h2 h3 h4, a2 b2 c2 d2 e2 f2 g2 h2'], [0, 'e0 e1 e2, h2 i2 j2 k2 l2 m2 s2, h4 h5 h6 h7 h8, a6 b6 c6 d6 e6 f6 g6 h6 i6 j6 k6 l6 m6 s2'], [1, 'b0 b1 b2, k0 k1 k2 k3 k4, e2 e3 e4, e4 e5 e6'], [2, 'i0 i1 i2 i3 i4, f0 f1 f2, k4 k5 k6, b2 b3 b4']],
  plat: [[-1, 'a4 b4 c4 d4 e4 f4 g4 h4 i4 j4 k4, s1 s2 s3, d0 d1 d2 d3 d4'], [0, 'h0 h1 h2 h3 h4, d4 d5 d6 d7 d8, a6 b6 c6 d6 e6 f6 g6 h6 i6 j6 k6 l6 m6 s2'], [1, 'd2 e2 f2 g2 h2 i2 j2 k2 l2 m2 s2, i4 i5 i6 i7 i8'], [2, 'a2 b2 c2 d2, f0 f1 f2 f3 f4, k2 k3 k4, b0 b1 b2 b3 b4']],
};
export function torso(id = 'hero', s = {}, cut = '') {
  const V = TORSO[id]?.[1] || TORSO.hero[1], S = (k) => max(-1, min(1, s[k] || 0)), sv = S('svaly'), m = sv > 0 ? V.m + sv * (V.m > 0.1 ? max(0.1, 1.3 - V.m) : 0.7) : V.m * (1 + 0.8 * sv), belly = (V.belly || 0) + (S('bricho') > 0 ? 1.1 * S('bricho') : 0.5 * S('bricho') * (V.belly || 0)), p = {}, f = [], tall = 1 + 0.16 * S('vyska');
  const chest = V.chest * (1 + 0.1 * S('hrudnik')), waist = V.waist * (1 + 0.16 * S('pas')), hips = V.hips || 1, sh = 1 + 0.12 * S('ramena');
  const band = (y) => (y < 60 ? lerp(hips, waist, y / 60) : y < 190 ? waist : y < 330 ? lerp(waist, chest, (y - 190) / 140) : chest);
  for (const [r, y, w, fr, bk] of ROWS) ANG.forEach((a, c) => {
    if (r === 'l' && c === 4) return; const k = band(y), sn = sin(a * rad), cs = cos(a * rad), e = V.soft ? 0.95 : V.box ? (y > 400 ? 0.8 : 0.66) : 0.84, W = w * k * (y > 300 ? lerp(1, sh, (y - 300) / 130) : 1), D = (cs > 0 ? fr : bk) * k * (V.deep || 1); let x = W * sn ** e, z = D * sign(cs) * abs(cs) ** e; const l = hypot(x / W / W, z / D / D) || 1, n = [x / W / W / l, z / D / D / l];
    let o = (y < 260 && c < 3 ? min(m, 1.08) : m) * MUSCLE[r][c]; o += belly * (c <= 4 ? 92 * hill(y, 118, 190) * max(0, cs) ** 0.8 + 16 * hill(y, 110, 190) : 14 * hill(y, 110, 180)); if (V.soft || belly > 0.4) o += belly * 20 * hill(y, 356, 60) * hill(a, 30, 48);
    if (V.bust) o += 39 * V.bust * hill(y, 350, 74) * hill(a, 33, 34); if (V.keel) o += c <= 3 ? 30 * hill(y, 250, 330) * (1 - a / 62) : 0; if (V.box) o += (c <= 2 ? (y > 290 ? 26 : y > 80 && y < 160 ? 12 : y >= 160 && y < 260 ? 2 : 0) : c === 3 ? (y > 400 ? 2 : y > 290 ? 14 : 0) : y > 400 ? 0 : y > 290 ? 12 : 0); x += o * n[0]; z += o * n[1]; p[r + c] = [c === 0 || c === 8 ? 0 : x, (y + (V.plate || V.soft ? 0 : min(1, m + (V.bust || 0) * 0.5) * (DROP[r]?.[c] || 0))) * tall, z];
  });
  const K = chest * sh, nk = V.neck || 1, up = (x, y, z) => [x * K, y * tall, z * (V.deep || 1)]; Object.assign(p, { m0: up(0, 452, 98 + 4 * m), m1: up(50 * nk, 474, 84 + 4 * m), m2: up(98, 484, 62 + 5 * m), m3: up(148, 474, 44 + 3 * m), s1: up(62 * nk, 506 + 5 * m, 2), s2: up(108, 506 + 8 * m, -6), s3: up(152, 490 + 6 * m, -8), m5: up(150, 478, -58), m6: up(100, 492, -82 - 5 * m), m7: up(52 * nk, 496, -94 - 4 * m), m8: [0, 488 * tall, -94] });
  const R = 'abcdefghijk'; for (let j = 0; j + 1 < R.length; j++) for (let c = 0; c < 8; c++) f.push([R[j] + c, R[j] + (c + 1), R[j + 1] + (c + 1), R[j + 1] + c]); for (const [a, b] of [['k', 'l'], ['l', 'm']]) for (const c of [0, 1, 2, 5, 6, 7]) f.push([a + c, a + (c + 1), b + (c + 1), b + c]); f.push(['m1', 'm2', 's2', 's1'], ['m2', 'm3', 's3', 's2'], ['s1', 's2', 'm6', 'm7'], ['s2', 's3', 'm5', 'm6'], ['k3', 'k4', 'l3'], ['k4', 'k5', 'l5']);
  // vnější strana: obcházení proti směru hodin při pohledu zvenku
  let h = new Half(p, f); for (const [l, q] of SEAMS[V.bust ? 'zena' : V.box ? 'pancir' : V.plate ? 'plat' : m > 0.35 && !V.soft ? 'svaly' : 'hladke']) h.seam(l, q);
  // svaly: místo pravidelné mřížky polštáře podle anatomie, s drží stejné míry a průramek
  if (m > 0.35 && !V.soft && !V.box && !V.plate && !V.bust) {
    const Y = [...ROWS.map((r) => r.slice(1)), [474, 158, 82, 104]], row = (y) => { let i = 0; while (i < Y.length - 2 && Y[i + 1][0] < y) i++; const a = Y[i], b = Y[i + 1], t = max(0, min(1, (y - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map((d) => lerp(a[d], b[d], t)); }, e = 0.84;
    const surf = (side, u, y, o) => { const [w, fr, bk] = row(y), k = band(y), W = w * k * (y > 300 ? lerp(1, sh, (y - 300) / 130) : 1), D = (side > 0 ? fr : bk) * k * (V.deep || 1), sn = min(1, u) ** (1 / e), cs = Math.sqrt(max(0, 1 - sn * sn)) ** e, x = W * min(1, u), z = side * D * cs, l = hypot(x / W / W, z / D / D) || 1, b = belly * (side > 0 ? 70 * hill(y, 118, 190) * cs : 8 * hill(y, 110, 180)); return [x + (o + b) * x / W / W / l, y * tall, z + (o + b) * z / D / D / l]; };
    const own = {}; for (const k of ['m0', 'm1', 'm2', 'm3', 's1', 's2', 's3', 'm5', 'm6', 'm7', 'm8']) own[k] = p[k]; own.k4 = Object.assign(surf(1, 1, 380, 8 * m), { q: ['f', 1, 380, 8] }); own.l3 = Object.assign(surf(1, 0.9, 432, 6 * m), { q: ['f', 0.9, 432, 6] }); own.l5 = Object.assign(surf(-1, 0.88, 432, 8 * m), { q: ['b', 0.88, 432, 8] }); for (const [k, q] of [['m5', ['b', 0.78, 478, 0]], ['m6', ['b', 0.5, 486, 0]], ['m7', ['b', 0.28, 492, 0]], ['m8', ['b', 0, 488, 0]]]) own[k].q = q;
    const G = muscles(surf, own, m, cut), g = new Half(G.p, G.f, G.e); g.grid = h; return g;
  }
  if (cut === 'hrud') h = h.only((q) => !q.some((k) => 'abcdef'.includes(k[0]))); if (cut === 'bricho') h = h.only((q) => q.every((k) => 'abcdefghi'.includes(k[0]))); if (cut === 'predek') h = h.only((q) => q.every((k) => k[0] === 's' || +k[1] <= 4)); return h;
}
// vnitřní obvod torza v řadě, mm
export const girth = (g, r) => { const h = g.grid || g; let s = 0; for (let c = 0; c < 8; c++) { const a = h.p[r + c], b = h.p[r + (c + 1)]; if (a && b) s += hypot(a[0] - b[0], a[2] - b[2]); } return 2 * s; };
const PLAIN = (() => { let s = 0, a = null; for (let i = 0; i <= 60; i++) { const t = i * 3 * rad, c = cos(t), b = [182 * sin(t) ** 0.84, (c > 0 ? 133 : 122) * sign(c) * abs(c) ** 0.84]; if (a) s += hypot(b[0] - a[0], b[1] - a[1]); a = b; } return 2 * s; })(); export { PLAIN };

// obvod uvnitř, podle kterého se určí měřítko: bez svalů a břicha, ty jdou ven od těla
export const inner = (o) => { const q = { ...TORSO.hero[1], m: 0, chest: min(1, (TORSO[o.v.torzo]?.[1].chest || 1) * (1 + 0.1 * max(-1, min(1, o.s?.torzo?.hrudnik || 0)))) }; return PLAIN * q.chest; };

// --- trubky na ruce a nohy ------------------------------------------------------
// osa od A do B, řady [podíl délky, poloměr], relief(t, úhel) v mm; úhel 0 vpředu, 90 ven od těla, 270 k tělu. Bez dna i víčka.
function tube(A, B, rows, relief, { n = 8, open = 0, lines }) {
  const u = B.map((x, d) => x - A[d]), L = hypot(...u), ax = u.map((x) => x / L), fz = [0, 0, 1], o = [ax[1] * fz[2] - ax[2] * fz[1], ax[2] * fz[0] - ax[0] * fz[2], ax[0] * fz[1] - ax[1] * fz[0]], lo = hypot(...o), out = o.map((x) => x / lo * (o[0] < 0 ? -1 : 1)), fr = [0, 1, 2].map((d) => fz[d] - ax[d] * (ax[2])), lf = hypot(...fr), F = fr.map((x) => x / lf), p = {}, f = [], S = 'abcdefghij';
  rows.forEach(([t, r], j) => { for (let i = 0; i < n; i++) { const a = 360 * i / n, q = (r + relief(t, a)), c = cos(a * rad) * q, s = sin(a * rad) * q; p[S[j] + i] = [0, 1, 2].map((d) => A[d] + u[d] * t + F[d] * c + out[d] * s); } }); for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const b = (i + 1) % n; f.push([S[j] + i, S[j + 1] + i, S[j + 1] + b, S[j] + b]); } void open;
  const h = new Half(p, f), all = (i) => rows.map((_, j) => S[j] + i).join(' '), ring = (j) => Array.from({ length: n + 1 }, (_, i) => S[j] + (i % n)).join(' '); lines(h, all, ring); return h;
}
const pair = (h, part) => { const m = h.mesh(false), r = mirrored(m); return { ...r, half: undefined, part }; };
const ellipse = (a, w, d) => { const t = a * rad; return w * d / hypot(d * sin(t), w * cos(t)); };
const seams4 = (h, all, ring) => { h.seam(-1, all(6)).seam(-1, all(2)).seam(0, all(0)).seam(0, all(4)).seam(1, ring(2)).seam(2, [all(1), all(3), all(5), all(7)].join(', ')); };
export const LIMB = {
  paze: { t: 'Paže', v: { sval: 'Svalnatá', hlad: 'Hladká', plat: 'Plátová' }, A: [252, 392, -6], B: [283, 205, -4], rows: [[0, 55], [0.25, 58], [0.5, 60], [0.78, 55], [1, 48]], bulge: (t, a) => 26 * hill(t, 0.52, 0.46) * hill(a > 180 ? a - 360 : a, 0, 75) + 20 * hill(t, 0.3, 0.45) * hill(a, 180, 70) - 8 * hill(t, 0.5, 0.6) * (hill(a, 90, 30) + hill(a, 270, 30)) },
  predlokti: { t: 'Předloktí', v: { sval: 'Svalnaté', hlad: 'Hladké', plat: 'Plátové', ostny: 'S ostny' }, A: [291, 160, 0], B: [322, -62, 12], rows: [[0, 49], [0.22, 53], [0.48, 49], [0.76, 41], [1, 36]], bulge: (t, a) => 17 * hill(t, 0.26, 0.42) * (hill(a, 60, 70) + 0.8 * hill(a, 300, 70)) - 6 * hill(t, 0.3, 0.5) * hill(a, 0, 35) },
  stehno: { t: 'Stehna', v: { sval: 'Svalnaté', hlad: 'Hladké', plat: 'Plátové' }, A: [104, -78, 0], B: [116, -385, 4], rows: [[0, 88], [0.25, 88], [0.5, 83], [0.76, 73], [1, 64]], bulge: (t, a) => 20 * hill(t, 0.5, 0.6) * (hill(a, 45, 60) + hill(a, 315, 60)) - 7 * hill(t, 0.5, 0.6) * hill(a, 0, 30) + 10 * hill(t, 0.5, 0.6) * hill(a, 180, 70) },
  holen: { t: 'Holeně', v: { sval: 'Svalnaté', hlad: 'Hladké', plat: 'Plátové' }, A: [118, -500, 2], B: [124, -835, -8], rows: [[0, 59], [0.22, 63], [0.5, 57], [0.78, 46], [1, 43]], bulge: (t, a) => 28 * hill(t, 0.28, 0.45) * hill(a, 180, 95) + 7 * hill(a, 0, 40) },
};
export function limb(k, id, s = {}) {
  const L = LIMB[k], S = (q) => max(-1, min(1, s[q] || 0)), r = 1 + 0.35 * S('obvod'), len = 1 + 0.3 * S('delka'), m = id === 'sval' ? 1 + 0.8 * S('tvar') : id === 'ostny' ? 0.5 : 0, box = id === 'plat' ? 1 + 0.6 * S('tvar') : 0, mid = L.A.map((x, d) => (x + L.B[d]) / 2), [A, B] = [L.A, L.B].map((q) => q.map((x, d) => mid[d] + (x - mid[d]) * len + (d === 0 ? (r - 1) * 40 : 0)));
  if (id === 'sval') { // osa končetiny a osy napříč, poloměr podle řad
    const u = B.map((x, d) => x - A[d]), L0 = hypot(...u), ax = u.map((x) => x / L0), o0 = [ax[1], -ax[0], 0], lo = hypot(...o0), O = o0.map((x) => x / lo * (o0[0] < 0 ? -1 : 1)), fr = [0, 1, 2].map((d) => (d === 2 ? 1 : 0) - ax[d] * ax[2]), lf = hypot(...fr), F = fr.map((x) => x / lf), rad0 = (t) => { let i = 0; while (i < L.rows.length - 2 && L.rows[i + 1][0] < t) i++; const [a, b] = [L.rows[i], L.rows[i + 1]]; return lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])) * r; };
    const G = pads(k, (a, t, h) => { const q = rad0(t) + h, c = cos(a * rad) * q, n = sin(a * rad) * q; return [0, 1, 2].map((d) => A[d] + u[d] * t + F[d] * c + O[d] * n); }, m); return [pair(new Half(G.p, G.f, G.e), k)];
  }
  const rel = (t, a) => { const c = abs(cos(2 * a * rad)), x = a > 180 ? a - 360 : a; return m * L.bulge(t, a) + box * (9 * (1 - c) + 9 * hill(x, 0, 50) + (t < 0.05 ? 10 : 0) + (t > 0.95 ? 4 : 0)); };
  const h = tube(A, B, L.rows.map(([t, q]) => [t, q * r]), rel, { lines: (g, all, ring) => { if (id === 'sval') g.seam(-1, all(6)).seam(-1, all(2)).seam(0, (k === 'stehno' ? [all(0), all(4)] : k === 'holen' ? [all(4)] : [all(1), all(7)]).join(', ')).seam(1, [all(0), all(4)].join(', ')).seam(2, [all(1), all(3), all(5), all(7), ring(2)].join(', ')); else if (id === 'plat') g.seam(-1, all(6)).seam(0, [all(1), all(7)].join(', ')).seam(1, all(0)).seam(1, ring(1)).seam(2, [all(3), all(5)].join(', ')); else seams4(g, all, ring); } });
  const out = [pair(h, k)]; if (id === 'ostny') { const u = B.map((x, d) => x - A[d]), L0 = hypot(...u), ax = u.map((x) => x / L0), ou = [ax[1], -ax[0], 0].map((x) => x * (ax[1] < 0 ? -1 : 1)); for (const [t, l] of [[0.2, 46], [0.48, 40], [0.74, 34]]) { const w = L.rows.findIndex((q) => q[0] >= t), [a, b] = [L.rows[w - 1], L.rows[w]], R = lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])) * r + rel(t, 90), at = (h, v, z) => [0, 1, 2].map((d) => A[d] + u[d] * t + ou[d] * h - ax[d] * v + (d === 2 ? z : 0)), p = { a: at(R * 0.78, 22, 11), b: at(R * 0.78, 22, -11), c: at(R * 0.78, -22, -11), d: at(R * 0.78, -22, 11), t: at(R + l, 30, 0) }; out.push(pair(new Half(p, [['a', 'd', 't'], ['d', 'c', 't'], ['c', 'b', 't'], ['b', 'a', 't']]).seam(-1, 'a t, c t').seam(0, 'b t, d t'), k)); } } return out;
}

// --- ostatní kusy ---------------------------------------------------------------
const patch = (N, M, at, seams) => { const p = {}, f = [], S = 'abcdefgh'; for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) p[S[j] + i] = at(j / N, i / M, j, i); for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) f.push([S[j] + i, S[j + 1] + i, S[j + 1] + (i + 1), S[j] + (i + 1)]); const h = new Half(p, f); seams(h, (i) => Array.from({ length: N + 1 }, (_, j) => S[j] + i).join(' '), (j) => Array.from({ length: M + 1 }, (_, i) => S[j] + i).join(' ')); return h; };
export const SHOULDER = { kulate: 'Kulatá', sval: 'Svalnatá', lamely: 'Z lamel', spicate: 'Špičatá', hranate: 'Hranatá' };
export function shoulder(id, s = {}) {
  const S = (q) => max(-1, min(1, s[q] || 0)), R = 92 * (1 + 0.3 * S('obvod')), C = [222, 428, -6], lift = 26 * S('tvar'), len = 1 + 0.3 * S('delka');
  // plát přes rameno: j jde od krku ven a dolů, i zepředu dozadu
  const dome = (r, a0, a1, N, M, wide, shape = () => 0, sm) => patch(N, M, (t, u, j, i) => { const a = lerp(a0, a1, t) * rad, b = lerp(wide, -wide, u) * rad, q = r + shape(t, u, j, i); return [C[0] + q * cos(a) * cos(b) ** 0.6, C[1] + q * sin(a) * cos(b) ** 0.6 + lift * t * (id === 'spicate' ? 1 : 0.3), C[2] + q * 1.06 * sin(b)]; }, sm);
  const base = (h, col, row) => h.seam(-1, row(2)).seam(0, [col(1), col(3)].join(', ')).seam(1, col(2)).seam(2, row(1));
  if (id === 'sval') { const q = 1 + 0.6 * S('tvar'), G = pads('ramena', (x, t, h) => { const a = lerp(122, -44 * len, t) * rad, b = -66 * x * rad, d = R * 0.94 + h; return [C[0] + d * cos(a) * cos(b) ** 0.6, C[1] + d * sin(a) * cos(b) ** 0.6, C[2] + d * 1.04 * sin(b)]; }, q); return [pair(new Half(G.p, G.f, G.e), 'ramena')]; }
  if (id === 'lamely') return [[R, 118, 52], [R + 9, 60, 14], [R + 18, 22, -26 * len]].map(([r, a, b]) => pair(dome(r, a, b, 2, 4, 62, () => 0, (h, col, row) => h.seam(0, col(2)).seam(1, [col(1), col(3)].join(', ')).seam(2, row(1))), 'ramena'));
  if (id === 'spicate') return [pair(dome(R, 120, -28 * len, 4, 4, 64, (t, u) => 60 * hill(t, 0.62, 0.36) * hill(u, 0.5, 0.36), (h, col, row) => h.seam(-1, col(2)).seam(0, row(2)).seam(0, [col(1), col(3)].join(', ')).seam(1, row(3)).seam(2, row(1))), 'ramena')];
  if (id === 'hranate') return [pair(dome(R * 1.04, 118, -38 * len, 4, 4, 62, (t, u, j, i) => (j === 2 && (i === 1 || i === 3) ? 24 : j === 2 ? 12 : 0) + (j === 4 ? 6 : 0), (h, col, row) => h.seam(-1, row(2)).seam(0, [col(1), col(3)].join(', ')).seam(1, row(1)).seam(2, [row(3), col(2)].join(', '))), 'ramena')];
  return [pair(dome(R, 122, -34 * len, 4, 4, 66, () => 0, base), 'ramena')];
}
export const HAND = { plat: 'Plát na hřbet', pest: 'Plát s klouby' };
export function hand(id, s = {}) { const S = (q) => max(-1, min(1, s[q] || 0)), w = 46 * (1 + 0.3 * S('obvod')), l = 92 * (1 + 0.3 * S('delka')), T = [330, -82, 14]; return [pair(patch(3, 4, (t, u, j, i) => { const a = lerp(78, -78, u) * rad; return [T[0] + 10 + (w * 0.62 + (id === 'pest' && j === 2 && i % 2 ? 12 : 0)) * cos(a) + 10 * t, T[1] - l * t, T[2] + w * (1 + 0.12 * t) * sin(a)]; }, (h, col, row) => h.seam(id === 'pest' ? -1 : 0, row(2)).seam(0, [col(1), col(3)].join(', ')).seam(1, col(2)).seam(2, row(1))), 'ruka')]; }
export const KNEE = { kulate: 'Kulatá', spicate: 'Špičatá' };
export function knee(id, s = {}) { const S = (q) => max(-1, min(1, s[q] || 0)), R = 66 * (1 + 0.3 * S('obvod')), l = 1 + 0.3 * S('delka'), C = [117, -443, 2]; return [pair(patch(4, 4, (t, u, j, i) => { const a = lerp(72, -72, u) * rad, y = lerp(62, -62, t) * l, q = R * (1 - 0.22 * (2 * t - 1) ** 2) + (id === 'spicate' ? 34 * hill(t, 0.5, 0.45) * hill(u, 0.5, 0.45) : 8 * hill(t, 0.5, 0.5)) * (1 + 0.6 * S('tvar')); return [C[0] + q * sin(a), C[1] + y, C[2] + q * cos(a)]; }, (h, col, row) => h.seam(-1, row(2)).seam(id === 'spicate' ? -1 : 1, col(2)).seam(0, [col(1), col(3)].join(', ')).seam(2, [row(1), row(3)].join(', '))), 'koleno')]; }
export const BELT = { hladky: 'Hladký', spona: 'Se sponou' };
export function belt(id, s = {}, T = null) { const S = (q) => max(-1, min(1, s[q] || 0)), hgt = 44 * (1 + 0.5 * S('delka')), k = 1 + 0.16 * S('obvod'), p = {}, f = []; ['a', 'b'].forEach((r, j) => ANG.forEach((a, c) => { const q = T?.p['a' + c] || [168 * sin(a * rad), 0, 106 * cos(a * rad)], o = id === 'spona' && c <= 1 ? 16 : 0; p[r + c] = [q[0] * k * 1.02, -14 - hgt * j, q[2] * k * 1.02 + o]; })); for (let c = 0; c < 8; c++) f.push(['b' + c, 'b' + (c + 1), 'a' + (c + 1), 'a' + c]); const h = new Half(p, f).seam(id === 'spona' ? -1 : 2, 'a1 b1').seam(-1, 'a4 b4').seam(1, 'a6 b6'); return [{ ...h.mesh(), part: 'pas' }]; }

// --- skládačka ------------------------------------------------------------------
const named = (o) => Object.entries(o).map(([k, t]) => [k, Array.isArray(t) ? t[0] : t]), LS = [['obvod', 'Obvod'], ['delka', 'Délka'], ['tvar', 'Výraznost']], no = () => false;
export const BODY = {
  torzo: { t: 'Torzo', has: no, v: [...named(TORSO), ['', 'Bez torza']], s: [['svaly', 'Svaly'], ['ramena', 'Šířka ramen'], ['hrudnik', 'Hrudník'], ['pas', 'Pas'], ['bricho', 'Břicho'], ['vyska', 'Výška']] },
  cast: { t: 'Část torza', has: no, v: CUT, s: [] },
  ramena: { t: 'Ramena', has: no, v: [['', 'Nic'], ...named(SHOULDER)], s: LS },
  paze: { t: 'Paže', has: no, v: [['', 'Nic'], ...named(LIMB.paze.v)], s: LS },
  predlokti: { t: 'Předloktí', has: no, v: [['', 'Nic'], ...named(LIMB.predlokti.v)], s: LS },
  ruka: { t: 'Ruka', has: no, v: [['', 'Nic'], ...named(HAND)], s: LS.slice(0, 2) },
  pas: { t: 'Pás', has: no, v: [['', 'Nic'], ...named(BELT)], s: [['obvod', 'Obvod'], ['delka', 'Výška']] },
  stehno: { t: 'Stehna', has: no, v: [['', 'Nic'], ...named(LIMB.stehno.v)], s: LS },
  koleno: { t: 'Kolena', has: no, v: [['', 'Nic'], ...named(KNEE)], s: LS },
  holen: { t: 'Holeně', has: no, v: [['', 'Nic'], ...named(LIMB.holen.v)], s: LS },
};
export const bodySpec = (v = {}) => ({ fam: 'b', v: { torzo: 'hero', cast: '', ramena: '', paze: '', predlokti: '', ruka: '', pas: '', stehno: '', koleno: '', holen: '', ...v }, s: {}, x: {}, cover: 0, style: '' });
// aspoň jeden kus musí zůstat
export const someBody = (o) => Object.keys(BODY).some((k) => k !== 'cast' && o.v[k]);
export function buildBody(o) {
  const v = o.v, s = o.s || {}, L = [], T = torso(v.torzo || 'hero', s.torzo, ''); if (v.torzo) { const h = torso(v.torzo, s.torzo, v.cast); L.push({ ...h.mesh(), part: 'torzo' }); }
  // ramena a paže se odsunou podle šířky torza, bez něj jsou blíž u sebe
  const G = T.grid || T, dx = v.torzo ? (G.p.k4[0] - 193) * 0.9 : -110, dy = G.p.s3[1] - 496, mv = (A, x, y) => A.map((m) => ({ ...m, P: m.P.map((q, i) => (i % 3 === 0 ? q + sign(q) * x : i % 3 === 1 ? q + y : q)) }));
  if (v.ramena) L.push(...mv(shoulder(v.ramena, s.ramena), dx, dy)); for (const k of ['paze', 'predlokti']) if (v[k]) L.push(...mv(limb(k, v[k], s[k]), dx, dy * 0.6)); if (v.ruka) L.push(...mv(hand(v.ruka, s.ruka), dx, 0)); if (v.pas) L.push(...belt(v.pas, s.pas, G)); for (const k of ['stehno', 'holen']) if (v[k]) L.push(...limb(k, v[k], s[k])); if (v.koleno) L.push(...knee(v.koleno, s.koleno));
  return L;
}
// vnitřní obvody hotových kusů v mm (model 1:1 na hrudník 100 cm), pro nápovědu u posuvníků
export function sizes(o) { const s = o.s || {}, r = {}; if (o.v.torzo) { const h = torso(o.v.torzo, s.torzo); r.torzo = [girth(h, 'k'), girth(h, 'e')]; } for (const k in LIMB) if (o.v[k]) { const q = 1 + 0.35 * max(-1, min(1, s[k]?.obvod || 0)), R = LIMB[k].rows.map((x) => 2 * PI * x[1] * q); r[k] = [max(...R), R[R.length - 1]]; } return r; }
