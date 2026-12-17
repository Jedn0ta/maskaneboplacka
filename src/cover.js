// Zakrytí hlavy: obličejová maska dostane temeno, nebo celou zadní část hlavy. Navazuje na okraj masky, takže sedí k jakémukoli obličeji.
import { HUMAN_RIM, BEAST_RIM, PLUS_RIM } from './rims.js'; import { Half } from './lowpoly.js'; import { human, beast } from './masks.js';
const { max, min, hypot, sin, cos, PI } = Math;

// Pruhy přes temeno dozadu, pro základní obličej: [od středu ke straně][místo od čela k zátylku]
const LINES = [
  [[0, 119, 24], [0, 124, -14], [0, 113, -56], [0, 82, -90], [0, 34, -106], [0, -18, -104], [0, -66, -94]],
  [[33, 112, 20], [36, 118, -16], [38, 106, -56], [38, 76, -87], [37, 30, -102], [36, -20, -100], [34, -66, -90]],
  [[59, 92, 9], [65, 95, -20], [68, 84, -54], [67, 57, -78], [65, 20, -90], [63, -22, -88], [60, -66, -80]],
];
const BASE = { top: [0, 119, 24], wide: 79 };
const along = (L, u) => { const x = max(0, min(1, u)) * (L.length - 1), i = min(L.length - 2, Math.floor(x)), t = x - i, p = (k) => L[max(0, min(L.length - 1, k))], [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)]; return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); };

// h: půlka obličeje s pojmenovanými body, how: 1 temeno, 2 celá hlava
export function cover(h, how) {
  if (!how) return h; const p = h.p, R = p.k5 ? PLUS_RIM : p.r0 ? BEAST_RIM : HUMAN_RIM, top = R.top, side = R.side.filter((k) => p[k]); if (!top.every((k) => p[k]) || side.length < 2) return h;
  // Hlava sahá asi 110 mm nad oči. Zvířata mají čelo nízké, s temenem by se do masky nevešla, tak se čelo zvedne.
  const eyes = ['ei', 'u1', 'u2', 'eo', 'l1', 'l2'].filter((k) => p[k]), ey = eyes.reduce((s, k) => s + p[k][1], 0) / eyes.length, lift = max(0, min(45, ey + 110 - p[top[0]][1])); if (lift > 1) for (const k in p) { const f = k[0] === 't' ? (k === 't3' ? 0.5 : 1) : k[0] === 'f' && k !== 'f3' ? 0.4 : 0; if (f) p[k] = [p[k][0], p[k][1] + f * lift, p[k][2]]; } h.lift = lift;
  // okraj pokračuje i po přidaných ploškách (spodní čelist, tvářové cípy): jde se po hranách, které patří jen jedné plošce
  const last = side[side.length - 1], w = max(...side.map((k) => p[k][0])) / BASE.wide, mv = top.map((k, i) => [0, 1, 2].map((d) => p[k][d] - LINES[i][0][d])), low = p[last][1];
  // pruhy se posunou tak, aby vyšly z okraje masky, a dozadu se vrátí k tvaru hlavy
  const L = LINES.map((Q, i) => Q.map((q, j) => { const t = j / 6, f = (1 - t) ** 1.5, e = j < 3 ? 1 : (6 - j) / 4; return [(i ? q[0] * (1 + (w - 1) * min(1, 2 * t)) : 0) + f * mv[i][0] * (i ? 1 : 0), q[1] + (mv[i][1] < 0 ? e * mv[i][1] : mv[i][1] * max(f, e * 0.55)), q[2] + f * mv[i][2]]; }));
  const yAt = (u) => along(L[2], u)[1], find = (y, from) => { let u = from; while (u < 1 && yAt(u) > y) u += 0.005; return u; };
  const rows = how === 1 ? side.filter((k) => p[k][1] > low + 0.38 * (p[top[2]][1] - low)) : side; if (how === 1 && rows.length < 2) rows.push(side[rows.length]); const U = []; let u = 0.06; for (const k of rows) { const y = p[k][1], rise = 26 * max(0, min(1, (y + 40) / 100)); u = find(y + rise, u + 0.09); U.push(min(1, u)); } const n = rows.length;
  const name = (i, j) => (j === 0 ? top[i] : `c${'xyz'[i]}${j}`), g = (j, i) => `e${j}${i}`;
  for (let j = 1; j <= n; j++) { for (let i = 0; i < 3; i++) { const q = along(L[i], U[j - 1]); if (j === n && how === 2) q[1] += (low + 6 - along(L[2], U[j - 1])[1]); p[name(i, j)] = i ? q : [0, q[1], q[2]]; } const a = p[rows[j - 1]], b = p[name(2, j)]; for (const [i, t] of [[1, 34], [2, 64]]) { const c = cos(t * PI / 180), s = sin(t * PI / 180); p[g(j, i)] = [b[0] + (a[0] - b[0]) * c + 5 * w * sin(t * PI / 90), a[1] + (b[1] - a[1]) * (1 - c), a[2] + (b[2] - a[2]) * s]; } }
  // daleko první řada: temeno dostane ještě jednu, jinak by ho rovná plocha srazila a hlava by se nevešla
  const far = U[0] > 0.26, half = 0.5 * U[0]; if (far) for (let i = 0; i < 3; i++) { const q = along(L[i], half); p['c' + 'xyz'[i] + 9] = i ? q : [0, q[1], q[2]]; }
  const F = []; for (let j = 0; j < n; j++) for (let i = 0; i < 2; i++) if (!j && far) { const a = 'c' + 'xyz'[i] + 9, b = 'c' + 'xyz'[i + 1] + 9; F.push([name(i, 0), a, b, name(i + 1, 0)], [a, name(i, 1), name(i + 1, 1), b]); } else F.push([name(i, j), name(i, j + 1), name(i + 1, j + 1), name(i + 1, j)]);
  // bok: od kraje obličeje k pruhu přes temeno
  if (far) F.push([top[2], 'cz9', name(2, 1), g(1, 2)], [top[2], g(1, 2), g(1, 1)], [top[2], g(1, 1), rows[0]]); else F.push([top[2], name(2, 1), g(1, 2), g(1, 1)], [top[2], g(1, 1), rows[0]]); for (let j = 1; j < n; j++) F.push([name(2, j), name(2, j + 1), g(j + 1, 2), g(j, 2)], [g(j, 2), g(j + 1, 2), g(j + 1, 1), g(j, 1)], [g(j, 1), g(j + 1, 1), rows[j], rows[j - 1]]);
  apart(h, F); h.f.push(...F); const line = (i, a = 0) => Array.from({ length: n + 1 - a }, (_, j) => name(i, j + a) + (far && j + a === 0 ? ' c' + 'xyz'[i] + 9 : '')).join(' ');
  h.seam(-1, [...top, ...rows].join(' ')).seam(-1, line(2)).seam(0, line(1)); if (n > 3) { const m = Math.round(n / 2); h.seam(0, [rows[m - 1], g(m, 1), g(m, 2), name(2, m)].join(' ')).seam(1, [0, 1, 2].map((i) => name(i, m)).reverse().join(' ')); } { const r = [...top, ...rows], edge = new Set(); for (let i = 1; i < r.length; i++) { edge.add(r[i - 1] + ' ' + r[i]); edge.add(r[i] + ' ' + r[i - 1]); } h.back = { n, rows, edge }; } return h;
}
// Hříva, kápě nebo rouška už z okraje vyrůstá: s temenem by se na jedné hraně potkaly tři pláty. Oddělí se jako samostatný kus, který se na hranu přilepí.
let refs = null; function apart(h, F) {
  refs ||= [human(), beast()].map((r) => new Set(r.f.map((f) => f.join(' ')))); const R = refs[h.p.r0 ? 1 : 0], base = (f) => R.has(f.join(' ')) || (f.some((k) => /^c[123]$/.test(k)) && f.every((k) => 'kcgvw'.includes(k[0]))), // pásy tváře patří k obličeji
    id = (a, b) => (a < b ? a + ' ' + b : b + ' ' + a), edges = (f) => f.map((a, i) => id(a, f[(i + 1) % f.length])), E = new Map(); for (const f of h.f) for (const e of edges(f)) (E.get(e) || E.set(e, []).get(e)).push(f);
  const out = new Set(), Q = []; for (const f of F) for (const e of edges(f)) { const L = E.get(e) || []; if (L.length > 1) for (const q of L) if (!base(q) && !out.has(q)) { out.add(q); Q.push(q); } } while (Q.length) for (const e of edges(Q.pop())) for (const q of E.get(e)) if (!base(q) && !out.has(q)) { out.add(q); Q.push(q); }
  h.flange = null; if (!out.size || out.size > h.f.length / 2) return; const p = {}; for (const f of out) for (const k of f) p[k] = h.p[k].slice(); h.f = h.f.filter((f) => !out.has(f)); h.flange = new Half(p, [...out], h.e.slice());
}
