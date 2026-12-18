// Faceshape: opravdový lidský obličej. Síť leží na anatomické hlavě, posuvníky a výrazy hýbou jejími body a spoje zůstávají na místě.
import { HEAD } from './plus-data.js'; import { Half, faces } from './lowpoly.js';
const { max, min } = Math;

const F = faces(`t0 t1 f1 f0, t1 t2 f2 f1, t2 t3 f3 f2, t3 f4 f3, f0 f1 b1 b0, f1 f2 b2 b1, f2 b3 b2, f2 f3 b5 b3, f3 f4 b4 b5,
  b0 b1 s0 n0, b1 a1 a0 s0, b1 b2 a2 a1, b2 b3 a3 a2, b3 a4 a3, b3 b5 x3 a4, b5 b4 x3, x3 b4 k4 k5, a4 x3 k5,
  a0 a1 u1 ei, a1 a2 u3 u1, a2 a3 u2 u3, a3 a4 eo u2, a4 a5 l1 eo, a5 a6 l3 l1, a6 a7 l2 l3, a7 a0 ei l2,
  s0 a0 w0, s0 w0 v1 s1, s1 v1 s2, n0 s0 s1 n1, n1 s1 s2 n2, n2 s2 s3 n5, s2 v1 v2 s3, s3 v2 v4 x1, n5 s3 x1 n4, a0 a7 w0, w0 a7 w1 v1, v1 w1 v2, v2 w1 w2, v2 w2 v4,
  a7 a6 p1 w1, a6 a5 p2 p1, a5 a4 k5 p2, w1 p1 r1 w2, p1 p2 r2 r1, p2 k5 p3 r2, w2 r1 e1, e1 r1 z1 e2, r1 r2 z3 z1, r2 p3 r3 z3, k5 k4 p4 p3, p3 p4 r4 r3, r3 r4 h4 z2,
  n4 x1 m1 m0, x1 v4 m2 m1, v4 w2 e1 m2, m2 e1 m3, m3 e1 e2 mc, m0 m1 g1 mm, m1 m2 g2 g1, m2 m3 g3 g2, m3 mc g3,
  q0 q1 d1 d0, q1 q2 d2 d1, q2 q3 d3 d2, q3 mc d3, d0 d1 y1 y0, d1 d2 y1, d2 y2 y1, d2 d3 y2, d3 mc e2 y2,
  y0 y1 h1 h0, y1 y2 h2 h1, e2 z1 h3 y2, y2 h3 h2, z1 z3 h5 h3, z3 r3 h5, r3 z2 h5, h0 h1 j1 j0, h1 h2 j2 j1, h2 h3 j3 j2, h3 h5 j4 j3, h5 z2 h4, h5 h4 j4`);
// Kudy vedou spoje: po záhybech obličeje. -1 vždycky, 0 středně, 1 hodně, 2 nejvíc
const SEAMS = [
  [-1, 'b0 b1 b2 b3 b5 b4, b1 s0 a0 w0 v1 v2 v4 x1 n4, n5 s3 v2, s3 x1, a0 ei, eo a4 x3, b5 x3 k5 p3 r3 h5 j4, w1 p1 p2 k5, v1 w1, w2 e1 e2 mc, v2 w2, m0 m1 m2 m3 mc, d0 d1 d2 d3 mc, mm g1 g2 g3 mc, e2 y2 h2 j2, e2 z1 z3 r3'],
  [0, 's0 s1 s2 s3, a0 a7 a6 a5 a4, s2 v1, w2 r1 r2 p3, y0 y1 y2, t2 f2 b3, t1 f1 b1'],
  [1, 'a0 a1 a2 a3 a4, h0 h1 h2 h3 h5, x3 b4, n1 s1'],
  [2, 'f0 f1 f2 f3 f4, p3 p4, r1 z1 h3, p2 r2 z3 h5, a6 p1'],
];
// Lomy mezi pásy: pěna drží tvar jen tam, kde se dva díly potkají v úhlu. Lícní kost a čelist vystoupí, mezi nimi je žlábek.
const FOLDS = { p1: 4, p2: 7.5, k5: 5, x3: 3.5, b5: 2.5, p3: 2, r3: 3, r1: -2, r2: -4, z1: 1.5, z3: 2, h3: 3, h5: 4.5, b1: 2.5, b2: 4, b3: 4.5, a1: -1, a2: -1.5, a3: -1, a5: -1, a6: -1.5, a7: -1, s1: 1, s2: 1, y1: -1, y2: -1, h1: 2, h2: 2.5, e1: 1.5, w2: -1 };

const LIFT = { e2: 1, e1: 0.75, w2: 0.3, r1: 0.65, z1: 0.85, r2: 0.3, z3: 0.4, w1: 0.2, p1: 0.2 };

// --- tvary --------------------------------------------------------------------
const N = HEAD.n.split(' '), D = {};
const delta = (k) => { if (D[k]) return D[k]; const [m, b] = HEAD.d[k], s = atob(b), o = new Float64Array(s.length); for (let i = 0; i < s.length; i++) o[i] = ((s.charCodeAt(i) << 24) >> 24) * m / 127; return (D[k] = o); };
// Výrazy: posun a síla
export const MOODS = {
  klid: ['Klid', {}],
  krik: ['Křik', { krik: 1, parl: 0.7, zuby: 0.9, bdolu: 1.2, nkrcit: 1, odolu: 0.3, nkridla: 0.6 }],
  vztek: ['Vztek', { bdolu: 1.7, nkrcit: 1.6, nkridla: 1, dolu: 0.7, zuby: 0.4, odolu: 0.3 }],
  smich: ['Úsměv', { smich: 1.2, roztah: 0.45, bnahoru: 0.3, odolu: 0.2 }],
  zuby: ['Cenění', { zuby: 1.5, parl: 1.1, krik: 0.28, roztah: 0.7, bdolu: 1.4, nkrcit: 1.6, nkridla: 1.3 }],
  smutek: ['Smutek', { bvnitrni: 1.6, dolu: 1.5, odolu: 0.6 }],
  udiv: ['Údiv', { bnahoru: 1.6, ootevrit: 1.6, krik: 0.5, spulit: 0.35 }],
};
// části: v = předvolby (posuny a síla), s = posuvníky
const V = (o) => Object.entries(o).map(([k, [t]]) => [k, t]);
const BASE = {
  hlava: { '': ['Muž', {}], zena: ['Žena', { 'hlava.zena+': 1 }], starec: ['Stařec', { 'hlava.stari+': 1.5, 'hlava.vek+': 1.5, 'tvare.plnost-': 0.7 }], hrdina: ['Hrdina', { 'hlava.hrany+': 0.9, 'brada.celist+': 0.5, 'brada.sirka+': 0.4, 'oboci.vystup+': 0.35 }], hubeny: ['Hubený', { 'hlava.plnost-': 1.3, 'tvare.dolik+': 1.6, 'tvare.kosti+': 0.7 }], kulaty: ['Kulatý', { 'hlava.plnost+': 0.9, 'hlava.hrany-': 0.4 }] },
  nos: { '': ['Běžný', {}], orli: ['Orlí', { 'nos.hrb+': 2, 'nos.delka+': 0.8, 'nos.dolu+': 0.4 }], siroky: ['Široký', { 'nos.sirka+': 1.7, 'nos.kridla+': 1, 'nos.spicka+': 1.5 }], skoba: ['Skoba', { 'nos.dolu+': 1.1, 'nos.hrb+': 1.4, 'nos.delka+': 1.3 }], maly: ['Malý', { 'nos.delka-': 0.5, 'nos.dolu-': 0.5 }], rovny: ['Rovný', { 'nos.koren+': 1.8 }], rozplacly: ['Rozpláclý', { 'nos.delka-': 0.85, 'nos.sirka+': 1.8, 'nos.kridla+': 1.4 }] },
  brada: { '': ['Běžná', {}], hranata: ['Hranatá', { 'brada.sirka+': 1, 'brada.celist+': 0.9 }], spicka: ['Špičatá', { 'brada.sirka-': 1.6, 'brada.delka+': 0.5, 'brada.vystup+': 0.4 }], dlouha: ['Dlouhá', { 'brada.delka+': 1 }], ustupuje: ['Ustupující', { 'brada.vystup-': 0.9 }], predkus: ['Předkus', { 'brada.predkus+': 1.3, 'brada.vystup+': 0.6 }], dulek: ['S důlkem', { 'brada.dulek+': 1.8, 'brada.sirka+': 0.4 }] },
};
const sl = (p, L) => L.map(([k, t]) => [k, t, p + '.' + k]);
export const PLUS = {
  vyraz: { t: 'Výraz', v: V(MOODS), s: [['sila', 'Síla výrazu'], ['pusa', 'Otevření pusy'], ['detail', 'Výraznost tvarů']] },
  hlava: { t: 'Hlava', v: V(BASE.hlava), s: sl('hlava', [['plnost', 'Plnost'], ['hrany', 'Hranatost'], ['klin', 'Širší nahoře'], ['vek', 'Stáří']]) },
  celo: { t: 'Čelo', v: [], s: sl('celo', [['vyska', 'Výška'], ['vystup', 'Vyklenutí'], ['spanky', 'Spánky']]) },
  oboci: { t: 'Obočí', v: [], s: sl('oboci', [['vystup', 'Vystouplost'], ['vyska', 'Výška'], ['sklon', 'Sklon']]) },
  oci: { t: 'Oči', v: [], s: sl('oci', [['otvor', 'Větší otvory'], ['velikost', 'Velikost'], ['sklon', 'Sklon'], ['roztec', 'Rozteč'], ['vyska', 'Výška'], ['vacky', 'Váčky']]) },
  nos: { t: 'Nos', v: V(BASE.nos), s: sl('nos', [['delka', 'Dopředu'], ['dolu', 'Dolů'], ['sirka', 'Šířka'], ['hrb', 'Hrbol'], ['kridla', 'Nosní křídla'], ['koren', 'Kořen nosu'], ['spicka', 'Šířka špičky']]) },
  tvare: { t: 'Tváře', v: [], s: sl('tvare', [['kosti', 'Lícní kosti'], ['plnost', 'Plnost'], ['dolik', 'Propadlost']]) },
  usta: { t: 'Ústa', v: [], s: sl('usta', [['rty', 'Plnost rtů'], ['sirka', 'Šířka'], ['koutky', 'Koutky'], ['vyska', 'Výška'], ['vystup', 'Vystouplost'], ['ryhy', 'Rýhy u nosu']]) },
  brada: { t: 'Brada', v: V(BASE.brada), s: sl('brada', [['delka', 'Délka'], ['sirka', 'Šířka'], ['vystup', 'Dopředu'], ['predkus', 'Předkus'], ['celist', 'Čelist'], ['dulek', 'Důlek']]) },
};
export const plusSpec = (vyraz = 'klid') => ({ fam: 'p', v: { vyraz, hlava: '', nos: '', brada: '' }, s: {}, x: {}, cover: 0, style: '' });
const GAIN = { 'celo.vyska': 0.8, 'celo.vystup': 0.7, 'brada.delka': 0.9, 'brada.vystup': 0.8, 'nos.dolu': 0.8, 'oci.velikost': 2, 'oci.sklon': 2, 'oci.vacky': 2, 'nos.hrb': 2, 'nos.kridla': 1.6, 'nos.koren': 2, 'nos.spicka': 1.8, 'usta.ryhy': 2, 'hlava.vek': 2, 'tvare.kosti': 1.4, 'brada.dulek': 1.6 };

// Body obličeje podle zadání
// Tvář kolem koutku a pod nosem se při úsměvu a širokém nose skládá přes sebe, pěna takový záhyb neudělá. Body v ostrém záhybu se přiblíží sousedům, zbytek zůstane.
const SOFT = new Set('w1 w2 p1 r1 r2 e1 z1 z3 v2'.split(' ')), PAIRS = (() => { const E = new Map(); F.forEach((f, i) => f.forEach((a, j) => { const b = f[(j + 1) % f.length], k = a < b ? a + ' ' + b : b + ' ' + a; (E.get(k) || E.set(k, []).get(k)).push(i); })); return [...E].filter(([k, L]) => L.length === 2 && (k.split(' ').some((v) => SOFT.has(v)) || [...F[L[0]], ...F[L[1]]].filter((v) => SOFT.has(v)).length > 1)); })(), NEAR = {}; for (const f of F) f.forEach((a, i) => { for (const b of [f[(i + 1) % f.length], f[(i + f.length - 1) % f.length]]) (NEAR[a] ||= new Set()).add(b); });
function ease(p) {
  const tri = (a, b, c) => { const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map((x) => x / l); }, nor = (f) => { const q = f.map((k) => p[k]); return f.length < 4 ? [tri(...q)] : [tri(q[0], q[1], q[2]), tri(q[0], q[2], q[3]), tri(q[0], q[1], q[3]), tri(q[1], q[2], q[3])]; };
  for (let it = 0; it < 40; it++) { const bad = new Set(), N2 = new Map(), at = (i) => N2.get(i) || N2.set(i, nor(F[i])).get(i); for (const [, [a, b]] of PAIRS) if (at(a).some((m) => at(b).some((n) => m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0.12))) for (const v of [...F[a], ...F[b]]) if (SOFT.has(v)) bad.add(v); if (!bad.size) break; const to = {}; for (const v of bad) { const L = [...NEAR[v]].map((k) => p[k]); to[v] = p[v].map((x, d) => x + 0.12 * (L.reduce((s, q) => s + q[d], 0) / L.length - x)); } Object.assign(p, to); }
  return p;
}
export function plusPoints(o) {
  const A = new Float64Array(HEAD.p), val = (r, k) => max(-1, min(1, o.s?.[r]?.[k] || 0)), add = (k, w) => { if (!w || !HEAD.d[k]) return; const d = delta(k); for (let i = 0; i < A.length; i++) A[i] += w * d[i]; };
  for (const r in BASE) for (const [k, w] of Object.entries(BASE[r][o.v?.[r] || '']?.[1] || {})) add(k, w);
  for (const r in PLUS) if (r !== 'vyraz') for (const [k] of PLUS[r].s) { const x = val(r, k), n = r + '.' + k; if (x) add(n + (x < 0 ? '-' : '+'), Math.abs(x) * (GAIN[n] || 1.2)); }
  const calm0 = A.slice(), mood = MOODS[o.v?.vyraz]?.[1] || {}, pow = 1 + 0.8 * val('vyraz', 'sila'), open = val('vyraz', 'pusa'); for (const [k, w] of Object.entries(mood)) add('x.' + k, w * (k === 'krik' ? 1 + 0.25 * val('vyraz', 'sila') : pow));
  if (open > 0) { add('x.krik', open * (mood.krik ? 0.5 : 1)); add('x.parl', 0.4 * open); } else if (open < 0 && mood.krik) add('x.krik', open * mood.krik * 0.8);
  add('usta.rty+', 0.3); add('detail', 0.25 + 0.6 * val('vyraz', 'detail'));
  const p = Object.fromEntries(N.map((n, i) => [n, [A[3 * i], A[3 * i + 1], A[3 * i + 2]]])), fold = 1 + val('vyraz', 'detail');
  // koutek zvednutý úsměvem vezme s sebou kus tváře nad sebou, jinak by se pod ní schoval
  { const c = 3 * N.indexOf('mc'), D = [0, 1, 2].map((d) => A[c + d] - calm0[c + d]), t = max(0, min(1, D[1] / 8)); if (t) for (const [k, w] of Object.entries(LIFT)) { const i = 3 * N.indexOf(k); p[k] = p[k].map((x, d) => x + t * (calm0[i + d] + w * D[d] - x)); } }
  for (const k in FOLDS) { const q = p[k], l = Math.hypot(q[0], q[2] + 15) || 1, f = FOLDS[k] * fold; q[0] += f * q[0] / l; q[2] += f * (q[2] + 15) / l; }
  // dlouhý nebo skloněný nos odsune pusu i bradu dolů
  const d = 9 - (min(p.n4[1], p.n5[1], p.x1[1]) - max(p.m0[1], p.m1[1])); if (d > 0) for (const k in p) if ('mgqdy'.includes(k[0]) || /^(h[0-35]|j|e2|z)/.test(k)) p[k][1] -= d; else if (k === 'e1') p[k][1] -= d / 2; return ease(p);
}
// Půlka obličeje jako ostatní masky: pojmenované body, plošky a spoje
export function plusHalf(o) {
  const p = plusPoints(o), E = ['ei', 'u1', 'u3', 'u2', 'eo', 'l1', 'l3', 'l2'], big = 0.35 + 0.5 * max(-0.6, min(1, o.s?.oci?.otvor || 0)), A = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'];
  // otvor pro oči je o kousek větší než oko, ať je vidět ven
  E.forEach((k, i) => { const f = big * (i === 0 || i === 4 ? 0.35 : 1); p[k] = p[k].map((x, d) => x + f * (p[A[i]][d] - x)); });
  // zavřená pusa: rty se potkají v jedné čáře
  const L = [['mm', 'q0'], ['g1', 'q1'], ['g2', 'q2'], ['g3', 'q3']], gap = max(...L.map(([a, b]) => p[a][1] - p[b][1])), shut = gap < 5, h = new Half(p, F.map((f) => f.slice()));
  if (shut) { for (const [a, b] of L) { p[a] = p[a].map((x, d) => (x + p[b][d]) / 2); delete p[b]; } const to = Object.fromEntries(L.map(([a, b]) => [b, a])); h.f = h.f.map((f) => f.map((k) => to[k] || k)); }
  // maska nemusí sahat až na temeno: čelo je o kousek nižší než na skutečné hlavě. Když na něm mají sedět rohy nebo uši, potřebuje místo
  const more = ['rohy', 'usi', 'ozdoby'].some((k) => o.x?.[k]?.id); for (const k in p) if ('tf'.includes(k[0])) { if (!more) p[k][1] = 30 + (p[k][1] - 30) * 0.94; else if (k[0] === 't') { const f = k === 't3' ? 0.5 : 1; p[k][1] += 6 * f; p[k][2] -= 26 * f; } }
  for (const k in p) if (HEAD.p[3 * N.indexOf(k)] === 0) p[k][0] = 0; else p[k][0] = max(1.5, p[k][0]);
  h.hole('s3 v2 v4 x1', 0.5, [0, 0], 20); for (const [l, s] of SEAMS) h.seam(l, s); h.round = true; h.shut = shut; h.gap = gap; return h;
}

// Náhodný obličej: výraz, hlava, nos a brada, posuvníky jen mírně
export function plusDice(rnd = Math.random) {
  const any = (L) => L[Math.floor(rnd() * L.length)], o = plusSpec(any(Object.keys(MOODS))); for (const r of ['hlava', 'nos', 'brada']) o.v[r] = any(PLUS[r].v)[0];
  for (const r in PLUS) if (r !== 'vyraz') o.s[r] = Object.fromEntries(PLUS[r].s.map(([k]) => [k, rnd() < 0.55 ? 0 : +(rnd() * 1.1 - 0.55).toFixed(2)])); return o;
}

// Kde by bod masky byl na klidném obličeji: z posunů nejbližších pojmenovaných bodů
export function plusRest(o) {
  const p = plusHalf(o).p, L = N.flatMap((n, i) => (p[n] ? [[p[n], [0, 1, 2].map((d) => HEAD.p[3 * i + d] - p[n][d])]] : []));
  return (q) => { const s = q[0] < 0 ? -1 : 1, a = [s * q[0], q[1], q[2]], e = [0, 0, 0]; let t = 0; for (const [b, d] of L) { const r = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, w = 1 / (r + 1) ** 2; t += w; for (let i = 0; i < 3; i++) e[i] += w * d[i]; } return [s * (a[0] + e[0] / t), a[1] + e[1] / t, a[2] + e[2] / t]; };
}

// --- tah přímo za obličej -------------------------------------------------------
const PART_OF = (n) => (/^[tf]/.test(n) ? 'celo' : /^b/.test(n) ? 'oboci' : /^(a\d|ei|eo|u\d|l\d)$/.test(n) ? 'oci' : /^([nsv]\d|w0|x1)$/.test(n) ? 'nos' : /^([kpr]\d|w\d|x3)$/.test(n) ? 'tvare' : /^(m\w|g\d|q\d|d\d|e\d)$/.test(n) ? 'usta' : 'brada');
// co se pod ukazatelem chytlo: bod [x, y, z] v mm na masce podle zadání → { part, name }; mimo obličej null
export function grabPart(o, q) { const p = plusHalf(o).p, a = [Math.abs(q[0]), q[1], q[2]]; let b = null; for (const n of N) { if (!p[n]) continue; const r = Math.hypot(p[n][0] - a[0], p[n][1] - a[1], p[n][2] - a[2]); if (!b || r < b.r) b = { r, name: n }; } if (b.r > 32) return null; const part = PART_OF(b.name); return { part, name: part === 'celo' ? { f0: 't0', f1: 't1', f2: 't2', f3: 't3', f4: 't3' }[b.name] || b.name : b.name }; }
// posune posuvníky části tak, aby chycený bod šel za ukazatelem: nejmenší změna, která posun D (mm) vystihne
export function pullPart(o, { part, name }, D) {
  const K = PLUS[part].s.map(([k]) => k).filter((k) => k !== 'otvor' && k !== 'vacky'), cur = { ...(o.s?.[part] || {}) }, at = (s) => plusPoints({ ...o, s: { ...o.s, [part]: s } })[name], goal = at(cur).map((x, i) => x + D[i]);
  for (let it = 0; it < 3; it++) {
    const now = at(cur), R = goal.map((x, i) => x - now[i]); if (Math.hypot(...R) < 0.2) break;
    // každý posuvník jako směr, kterým bodem pohne; řeší se s malou cenou za změnu
    const J = K.map((k) => { const v = cur[k] || 0, t = (s) => { const x = Math.max(-1, Math.min(1, v + s)); return [x - v, at({ ...cur, [k]: x })]; }, f = [0.25, -0.25].map(t).map(([d, q]) => (Math.abs(d) < 1e-6 ? null : q.map((y, i) => (y - now[i]) / d))), g = f.filter(Boolean); const best = g.length === 2 ? (g[0].reduce((s, y, i) => s + y * R[i], 0) >= 0 ? g[0] : g[1]) : g[0] || [0, 0, 0]; return best; });
    const A = [0, 1, 2].map((i) => [0, 1, 2].map((j) => J.reduce((s, q) => s + q[i] * q[j], 0) + (i === j ? 2 : 0))), y = solve3(A, R); K.forEach((k, i) => { cur[k] = Math.max(-1, Math.min(1, (cur[k] || 0) + J[i][0] * y[0] + J[i][1] * y[1] + J[i][2] * y[2])); });
  }
  for (const k in cur) cur[k] = Math.abs(cur[k]) < 0.02 ? 0 : Math.round(cur[k] * 100) / 100; return { ...o, s: { ...o.s, [part]: cur } };
}
function solve3(A, b) { const d = (a) => a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]), D = d(A) || 1e-9; return [0, 1, 2].map((c) => d(A.map((r, i) => r.map((x, j) => (j === c ? b[i] : x)))) / D); }
