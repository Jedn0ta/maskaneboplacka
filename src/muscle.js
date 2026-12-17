// Svalnaté torzo: každý sval je vyklenutý polštář, spoje vedou ve žlábcích mezi nimi. Kreslí se pravá půlka, levá je zrcadlo.
// Bod: [strana f vpředu / b vzadu, podíl půlšířky 0 střed až 1 bok, výška, vystoupení v mm]
const { sin, cos, PI, abs, sign, max, min, hypot, asin } = Math, rad = PI / 180, lerp = (a, b, t) => a + (b - a) * t;
const N = {
  // střed vpředu: spodek, břicho, hrudní kost
  e0: 'f 0 0 0', rD: 'f 0 128 -3', rC: 'f 0 174 -4', rB: 'f 0 220 -4', rA: 'f 0 265 -4', c1: 'f 0 316 -4', c2: 'f 0 384 -5', c3: 'f 0 438 -2',
  // vnější okraj přímého břišního svalu
  e1: 'f .17 0 0', R5: 'f .37 122 -2', R4: 'f .41 168 -3', R3: 'f .41 214 -3', R2: 'f .39 259 -3', R1: 'f .35 300 -2',
  // spodek prsního svalu, podpaží, klíční kost
  p1: 'f .17 304 -1', p3: 'f .63 306 0', p4: 'f .89 336 4', q1: 'f .28 448 2', q2: 'f .58 454 3',
  // žebra a bok
  L1: 'f .93 296 6', L2: 'f .955 252 4', L3: 'f .95 206 2', L4: 'f .93 160 1', H1: 'b .98 86 2', H2: 'f .80 58 3', V: 'f .47 26 1', b35: 'f .44 0 2', b60: 'f .78 0 3', b90: 'f 1 0 2',
  // záda
  d1: 'b .74 0 3', X0: 'b .36 0 2', d3: 'b 0 0 -4', z1: 'b 0 126 -7', z2: 'b 0 258 -6', z3: 'b 0 386 -6', N1: 'b .86 146 1', X1: 'b .36 124 0', X2: 'b .27 212 0', T2: 'b .44 330 1', U1: 'b .70 352 2', U2: 'b .92 368 5', T1: 'b .56 430 4',
};
// sval: okraj, hřeben (body s výškou), podíl, kde se vyklenutí láme do boku
const M = {
  prsa: ['c1 p1 R1 p3 p4 k4 l3 q2 q1 c3 c2', [['f .24 354 22'], ['f .52 364 27'], ['f .74 386 23']], 0.5],
  bricho1: ['c1 p1 R1 R2 rA', [['f .19 284 11']], 0.55], bricho2: ['rA R2 R3 rB', [['f .13 240 11'], ['f .27 238 11']], 0.6], bricho3: ['rB R3 R4 rC', [['f .13 194 11'], ['f .28 192 11']], 0.6], bricho4: ['rC R4 R5 rD', [['f .13 148 10'], ['f .26 146 10']], 0.6], podbrisek: ['rD R5 e1 e0', [['f .16 96 9'], ['f .10 44 7']], 0.55],
  zebro1: ['R1 p3 p4 L1 R2', [['f .56 288 9'], ['f .78 304 11']], 0.55], zebro2: ['R2 L1 L2 R3', [['f .58 250 10'], ['f .80 264 11']], 0.55], zebro3: ['R3 L2 L3 R4', [['f .58 206 10'], ['f .80 220 10']], 0.55],
  sikmy: ['R4 L3 L4 H1 H2 V e1 R5', [['f .66 158 10'], ['f .70 112 13'], ['f .47 84 9']], 0.5], bok: ['e1 V H2 H1 b90 b60 b35', [['f .62 24 6'], ['f .88 38 6']], 0.5],
  siroky: ['p4 L1 L2 L3 L4 N1 X1 X2 z2 T2 U1 U2 k4', [['b .97 318 27'], ['b .80 290 27'], ['b .66 228 20'], ['b .60 176 11']], 0.5], bokvzadu: ['H1 L4 N1 X1 X0 d1 b90', [['b .80 72 9'], ['b .58 62 10']], 0.5], vzprimovac: ['d3 z1 z2 X2 X1 X0', [['b .17 46 10'], ['b .17 132 11'], ['b .12 204 7']], 0.55],
  lopatka: ['k4 U2 U1 T2 T1 l5', [['b .72 388 17'], ['b .90 396 17']], 0.5], trapez: ['z2 z3 m8 m7 m6 m5 l5 T1 T2', [['b .16 336 12'], ['b .30 402 17'], ['b .42 452 15']], 0.5],
};
// ramenní pásy nad klíční kostí a lopatkou: body z obrysu výstřihu a průramku
const YOKE = { klicek: ['c3 q1 q2 l3 m3 s3 s2 s1 m1 m0', 'm2', 5], vzadu: ['m7 s1 s2 s3 m5 m6', null, 5] };
// řez napříč svalem: [složitost, sval, odkud, kam], vede přes hřeben
const ACROSS = [[-1, 'prsa', 'c2', 'k4'], [1, 'siroky', 'L2', 'T2'], [1, 'sikmy', 'R5', 'H1'], [1, 'trapez', 'z3', 'l5'], [2, 'prsa', 'R1', 'q2'], [2, 'bok', 'e1', 'b90'], [2, 'lopatka', 'T1', 'U2'], [2, 'bokvzadu', 'N1', 'd1'], [2, 'siroky', 'k4', 'X1']];
const SEAM = [[-1, 'c1 p1 R1 p3 p4 k4, l3 q2 q1 c3, p4 L1 L2 L3 L4 H1 b90, s1 s2 s3, R1 R2 R3 R4 R5 e1, rA R2, rB R3, rC R4, rD R5, z2 T2 T1 l5, m7 m6 m5'], [0, 'R2 L1, R3 L2, R4 L3, k4 U2 U1 T2, z2 X2 X1 N1 L4, X1 X0, e1 V H2 H1']];
const PART = { hrud: ['prsa', 'klicek', 'vzadu', 'trapez', 'lopatka', 'siroky', 'zebro1', 'bricho1'], bricho: ['bricho1', 'bricho2', 'bricho3', 'bricho4', 'podbrisek', 'zebro1', 'zebro2', 'zebro3', 'sikmy', 'bok'], predek: ['prsa', 'klicek', 'bricho1', 'bricho2', 'bricho3', 'bricho4', 'podbrisek', 'zebro1', 'zebro2', 'zebro3', 'sikmy', 'bok'] };

// surf(strana, podíl, výška, vystoupení) vrátí bod; own: pevné body (výstřih, průramek); m: síla svalů
export function muscles(surf, own, m, cut = '') {
  const num = (s) => { const [q, u, y, h] = s.split(' '); return [q, +u, +y, +h]; }, p = {}, par = {}, f = [], e = [], mids = new Map(), at = (q) => surf(q[0] === 'f' ? 1 : -1, q[1], q[2], q[3] * m), ring = {}, keep = cut ? new Set(PART[cut]) : null;
  for (const k in N) { par[k] = num(N[k]); p[k] = at(par[k]); } for (const k in own) { p[k] = own[k].slice(); if (own[k].q) par[k] = own[k].q; }
  // dlouhá hrana dostane mezibody, ať se může ohnout
  const mid = (a, b) => { const k = a < b ? a + '|' + b : b + '|' + a; if (!mids.has(k)) { const [x, y] = k.split('|'), l = hypot(...p[x].map((v, d) => v - p[y][d])), n = l > 105 ? 3 : l > 34 ? 2 : 1, L = []; for (let i = 1; i < n; i++) { const t = i / n, id = k + '|' + i; if (par[x] && par[y]) { const [o, u] = un(lerp(ax(par[x]), ax(par[y]), t)); par[id] = [o, u, lerp(par[x][2], par[y][2], t), lerp(par[x][3], par[y][3], t)]; p[id] = own[x] && own[y] ? lerp3(p[x], p[y], t) : at(par[id]); } else p[id] = lerp3(p[x], p[y], t); L.push(id); } mids.set(k, L); } const L = mids.get(k); return a < b ? L : [...L].reverse(); }, dense = (B) => B.flatMap((b, i) => [b, ...mid(b, B[(i + 1) % B.length])]);
  // společná osa pro míchání: zepředu přes bok dozadu
  function ax(q) { return q[0] === 'f' ? asin(min(1, q[1])) / PI * 2 : 2 - asin(min(1, q[1])) / PI * 2; } function un(a) { return a <= 1 ? ['f', sin(a * PI / 2)] : ['b', sin((2 - a) * PI / 2)]; }
  for (const k in M) {
    if (keep && !keep.has(k)) continue; const [bs, sp, t] = M[k], B = dense(bs.split(' ')), S = sp.map(([s]) => num(s)), sa = S.map(ax); S.forEach((q, i) => { p[k + '.s' + i] = at(q); });
    const near = B.map((b) => { const q = par[b]; let best = 0, d = 1e9; S.forEach((s, i) => { const x = hypot((ax(q) - sa[i]) * 250, q[2] - s[2]); if (x < d) { d = x; best = i; } }); return best; });
    // dva prstence: vyklenutí stoupá u kraje strmě a nahoře je ploché, jako polštář
    B.forEach((b, i) => { const q = par[b], s = S[near[i]]; for (const [R, v] of [['q', t * 0.5], ['r', t + (1 - t) * 0.35]]) { const [o, u] = un(lerp(ax(q), sa[near[i]], v)); p[k + '.' + R + i] = at([o, u, lerp(q[2], s[2], v), lerp(q[3], s[3], Math.sqrt(1 - (1 - v) ** 2))]); } });
    ring[k] = { B, near };
    B.forEach((b, i) => { const j = (i + 1) % B.length, r = k + '.r' + i, r2 = k + '.r' + j, o = k + '.q' + i, o2 = k + '.q' + j, s = (x) => k + '.s' + x; f.push([b, B[j], o2, o], [o, o2, r2, r]); const x = near[i], y = near[j]; f.push([r, r2, s(y)]); const st = sign(y - x); for (let z = y; z !== x; z -= st) f.push([r, s(z), s(z - st)]); });
  }
  for (const k in YOKE) { if (keep && !keep.has(k)) continue; const [bs, mi, h] = YOKE[k], B = dense(bs.split(' ')), c = mi ? p[mi].slice() : [0, 1, 2].map((d) => B.reduce((s, b) => s + p[b][d], 0) / B.length); c[1] += h; p[k + '.s0'] = c; B.forEach((b, i) => { p[k + '.r' + i] = lerp3(p[b], c, 0.5); p[k + '.r' + i][1] += h * 0.6; }); B.forEach((b, i) => { const j = (i + 1) % B.length; f.push([b, B[j], k + '.r' + j, k + '.r' + i], [k + '.r' + i, k + '.r' + j, k + '.s0']); }); }
  const line = (l, L) => { for (let i = 1; i < L.length; i++) e.push([L[i - 1], L[i], l]); }; for (const [l, q] of SEAM) for (const c of q.split(', ')) { const L = c.split(' '); for (let i = 1; i < L.length; i++) if (p[L[i]] && p[L[i - 1]]) line(l, [L[i - 1], ...(mids.has(L[i - 1] < L[i] ? L[i - 1] + '|' + L[i] : L[i] + '|' + L[i - 1]) ? mid(L[i - 1], L[i]) : []), L[i]]); }
  for (const [l, k, a, b] of ACROSS) if (ring[k]) { const { B, near } = ring[k], i = B.indexOf(a), j = B.indexOf(b), x = near[i], y = near[j], S = []; for (let z = x; ; z += sign(y - x)) { S.push(k + '.s' + z); if (z === y) break; } line(l, [a, k + '.q' + i, k + '.r' + i, ...S, k + '.r' + j, k + '.q' + j, b]); }
  const used = new Set(f.flat()); for (const k in p) if (!used.has(k)) delete p[k]; for (const k in p) if (['c1', 'c2', 'c3', 'e0', 'rA', 'rB', 'rC', 'rD', 'm0', 'm8', 'z1', 'z2', 'z3', 'd3'].includes(k)) p[k][0] = 0;
  for (const k of mids.values()) for (const id of k) if (p[id] && id.split('|').slice(0, 2).every((q) => p[q]?.[0] === 0)) p[id][0] = 0;
  const E = new Set(f.flatMap((x) => x.flatMap((a, i) => [a + ' ' + x[(i + 1) % x.length], x[(i + 1) % x.length] + ' ' + a]))); return { p, f, e: e.filter(([a, b]) => E.has(a + ' ' + b)) };
}
const lerp3 = (a, b, t) => a.map((x, d) => x + t * (b[d] - x)); void cos; void rad;

// --- svaly na trubce a na plátu ---------------------------------------------------
// N: bod = úhel (nebo podíl šířky), podíl délky, vystoupení; S: sval = okraj, hřeben, podíl; E: [složitost, spoje], X: [složitost, sval, od hrany, k hraně] je řez napříč
const PAD = {
  paze: { N: 'a0 14 0 0, a1 92 0 5, a2 168 0 0, a3 298 0 -1, tip 92 .47 -1, z0 4 1 1, z1 74 1 -1, z2 182 1 0, z3 296 1 -1', S: { delt: ['a0 a1 a2 tip', '90 .12 15, 91 .26 13', 0.5], biceps: ['a0 tip z1 z0 z3 a3', '6 .32 14, 4 .58 17, 3 .80 9', 0.5], tricA: ['tip a2 z2 z1', '136 .36 15, 138 .60 13, 132 .84 4', 0.5], tricB: ['a2 a3 z3 z2', '226 .30 16, 224 .56 12, 230 .84 4', 0.5] }, E: [[-1, 'a2 z2, a3 z3, tip z1, a0 tip a2']], X: [[1, 'biceps', 'tip-z1', 'a3-z3'], [2, 'tricA', 'a2-z2', 'tip-z1'], [2, 'tricB', 'a2-z2', 'a3-z3']] },
  predlokti: { N: 'f0 -12 0 0, f1 98 0 0, f2 192 0 0, g0 6 1 0, g1 88 1 0, g2 198 1 0', S: { vne: ['f0 f1 g1 g0', '46 .20 16, 42 .44 12, 44 .78 4', 0.5], zadni: ['f1 f2 g2 g1', '144 .22 14, 138 .46 9, 132 .80 3', 0.5], vnitrni: ['f2 f0 g0 g2', '272 .20 17, 274 .46 12, 276 .80 3', 0.5] }, E: [[-1, 'f0 g0, f2 g2, f1 g1']], X: [[1, 'vnitrni', 'f2-g2', 'f0-g0'], [2, 'vne', 'f0-g0', 'f1-g1'], [2, 'zadni', 'f1-g1', 'f2-g2']] },
  stehno: { N: 't0 -30 0 0, t1 30 0 0, o 120 0 0, h 182 0 -1, t3 244 0 0, w -25 .40 -2, k0 -20 .80 0, k1 20 .80 0, b0 -14 1 2, b1 34 1 1, b2 120 1 0, hb 182 1 -2, v 244 1 0, u 286 1 1', S: { primy: ['t0 t1 k1 k0 w', '2 .24 17, 1 .50 19, 0 .68 13', 0.5], vnejsi: ['t1 o b2 b1 k1', '74 .26 17, 68 .52 19, 60 .76 12', 0.5], slza: ['w k0 k1 b1 b0 u', '-44 .68 17, -30 .84 16, 4 .92 5', 0.5], vnitrni: ['t3 t0 w u v', '286 .22 12, 278 .48 10, 266 .78 5', 0.5], zadA: ['o h hb b2', '150 .30 13, 150 .58 12, 146 .84 4', 0.5], zadB: ['h t3 v hb', '212 .30 13, 212 .58 11, 216 .84 4', 0.5] }, E: [[-1, 'h hb, t1 k1 b1, t0 w u'], [0, 'o b2, w k0 k1, t3 v']], X: [[1, 'vnejsi', 't1-k1', 'o-b2'], [1, 'vnitrni', 't3-v', 'w-u'], [2, 'zadA', 'o-b2', 'h-hb'], [2, 'zadB', 'h-hb', 't3-v'], [2, 'primy', 't1-k1', 'w-w']] },
  holen: { N: 's0 -20 0 0, s1 24 0 0, p 112 0 0, c 180 0 -1, q 242 0 0, e0 -22 1 1, e1 22 1 1, p1 108 1 0, q1 248 1 0, p2 110 .52 -1, c1 180 .56 -3, q2 246 .60 -1', S: { holenni: ['s0 s1 e1 e0', '2 .24 7, 1 .62 4', 0.5], vnejsi: ['s1 p p2 p1 e1', '68 .24 11, 64 .52 8, 62 .80 3', 0.5], lytkoA: ['p c c1 p2', '146 .20 25, 148 .38 22', 0.5], lytkoB: ['c q q2 c1', '212 .22 27, 214 .42 22', 0.5], dolni: ['p2 c1 q2 q1 p1', '180 .74 10, 180 .90 7', 0.5], vnitrni: ['q s0 e0 q1 q2', '290 .24 14, 292 .52 9, 294 .80 3', 0.5] }, E: [[-1, 's0 e0, p p2 p1, c c1, p2 c1 q2'], [0, 's1 e1, q q2 q1']], X: [[1, 'vnejsi', 's1-e1', 'p2-p2'], [1, 'vnitrni', 's0-e0', 'q2-q2'], [2, 'lytkoA', 'p-p2', 'c-c1'], [2, 'lytkoB', 'c-c1', 'q-q2'], [2, 'holenni', 's1-e1', 's0-e0']] },
  ramena: { flat: true, N: 'n0 -1 0 0, n1 -.34 0 0, n2 .34 0 0, n3 1 0 0, m0 -1 1 0, m1 -.26 1 -1, m2 .26 1 -1, m3 1 1 0', S: { predni: ['n0 n1 m1 m0', '-.66 .30 9, -.62 .62 9', 0.5], stred: ['n1 n2 m2 m1', '0 .28 12, 0 .64 11', 0.5], zadni: ['n2 n3 m3 m2', '.66 .30 9, .62 .62 9', 0.5] }, E: [[-1, 'n1 m1, n2 m2']], X: [[1, 'stred', 'n1-m1', 'n2-m2'], [2, 'predni', 'n0-m0', 'n1-m1'], [2, 'zadni', 'n3-m3', 'n2-m2']] },
};
// at(úhel, podíl délky, vystoupení) → bod
export function pads(id, at, m = 1) {
  const D = PAD[id], num = (s) => s.trim().split(' ').map(Number), par = {}, p = {}, f = [], e = [], mids = new Map(), wrap = D.flat ? 0 : 360, near1 = (a, b) => (wrap ? a + wrap * Math.round((b - a) / wrap) : a), w = D.flat ? 90 : 1; for (const s of D.N.split(', ')) { const [k, ...q] = s.split(' '); par[k] = q.map(Number); } const pos = (q) => at(q[0], q[1], q[2] * m); for (const k in par) p[k] = pos(par[k]);
  const mix = (x, y, t, u = t) => { const b = near1(y[0], x[0]); return [lerp(x[0], b, t), lerp(x[1], y[1], t), lerp(x[2], y[2], u)]; }, mid = (a, b) => { const k = a < b ? a + '|' + b : b + '|' + a; if (!mids.has(k)) { const [x, y] = k.split('|'), dx = abs(near1(par[y][0], par[x][0]) - par[x][0]) * w / 34, dy = abs(par[y][1] - par[x][1]) * 5, n = max(1, Math.round(hypot(dx, dy))), L = []; for (let i = 1; i < n; i++) { const id2 = k + '|' + i; par[id2] = mix(par[x], par[y], i / n); p[id2] = pos(par[id2]); L.push(id2); } mids.set(k, L); } const L = mids.get(k); return a < b ? L : [...L].reverse(); };
  for (const k in D.S) {
    const [bs, sp, t] = D.S[k], c = bs.split(' '), B = c.flatMap((b, i) => [b, ...mid(b, c[(i + 1) % c.length])]), S = sp.split(', ').map(num), n = S.length; S.forEach((q, i) => { p[k + '.s' + i] = pos(q); }); const near = B.map((b) => { let best = 0, d = 1e9; S.forEach((s, i) => { const x = hypot((near1(par[b][0], s[0]) - s[0]) * w / 34, (par[b][1] - s[1]) * 5); if (x < d) { d = x; best = i; } }); return best; }); void n;
    for (const [l, K, x, y] of D.X || []) if (K === k) { const at2 = (z) => { const [a, b] = z.split('-'); if (a === b) return B.indexOf(a); const L = mid(a, b); return B.indexOf(L.length ? L[L.length >> 1] : a); }, i = at2(x), j = at2(y), T = []; for (let z = near[i]; ; z += sign(near[j] - near[i])) { T.push(k + '.s' + z); if (z === near[j]) break; } const R = [B[i], k + '.q' + i, k + '.r' + i, ...T, k + '.r' + j, k + '.q' + j, B[j]]; for (let q = 1; q < R.length; q++) e.push([R[q - 1], R[q], l]); }
    B.forEach((b, i) => { const s = S[near[i]]; for (const [R, v] of [['q', t * 0.5], ['r', t + (1 - t) * 0.35]]) p[k + '.' + R + i] = pos(mix(s, par[b], 1 - v, 1 - Math.sqrt(1 - (1 - v) ** 2))); });
    B.forEach((b, i) => { const j = (i + 1) % B.length, g = (R, x) => k + '.' + R + x; f.push([b, B[j], g('q', j), g('q', i)], [g('q', i), g('q', j), g('r', j), g('r', i)], [g('r', i), g('r', j), g('s', near[j])]); const st = sign(near[j] - near[i]); for (let z = near[j]; z !== near[i]; z -= st) f.push([g('r', i), g('s', z), g('s', z - st)]); });
  }
  for (const [l, q] of D.E) for (const c of q.split(', ')) { const L = c.split(' '); for (let i = 1; i < L.length; i++) { const R = [L[i - 1], ...mid(L[i - 1], L[i]), L[i]]; for (let j = 1; j < R.length; j++) e.push([R[j - 1], R[j], l]); } }
  const E = new Set(f.flatMap((x) => x.flatMap((a, i) => [a + ' ' + x[(i + 1) % x.length], x[(i + 1) % x.length] + ' ' + a]))), used = new Set(f.flat()); for (const k in p) if (!used.has(k)) delete p[k]; const lost = e.filter(([a, b]) => !E.has(a + ' ' + b)); if (lost.length) throw new Error('spoj mimo okraj svalu ' + lost[0]); return { p, f, e };
}
