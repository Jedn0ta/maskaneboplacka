import { sampleMask } from './samples.js';
// Základní masky. Tvar je popsaný vzdáleností od povrchu (záporná uvnitř), síť z něj udělá solid(). Rozměry v mm, x do stran, y nahoru, z dopředu.
const { abs, min, max, hypot, sqrt, exp, sin, cos } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), step = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const join = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); }, cut = (a, b, k) => -join(-a, -b, k);
const egg = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c), q = hypot(x / a / a, y / b / b, z / c / c); return q ? k * (k - 1) / q : -min(a, b, c); };
const gauss = (x, w) => exp(-((x / w) ** 2));
// kužel podél křivky z bodů [x, y, z, poloměr]; flat: zploštění do stran
const horn = (x, y, z, K, flat = 1) => { let d = 1e9; for (let i = 0; i + 1 < K.length; i++) { const A = K[i], B = K[i + 1], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], t = clamp(((x - A[0]) * u[0] + (y - A[1]) * u[1] + (z - A[2]) * u[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2)); d = min(d, hypot((x - A[0] - t * u[0]) * flat, y - A[1] - t * u[1], z - A[2] - t * u[2]) - (A[3] + t * (B[3] - A[3]))); } return d; };

// Síť z popisu tvaru (dual contouring): hrany zůstanou ostré. Počítá se pravá půlka a zrcadlí se.
export function solid(f, lo, hi, s = 3.2) {
  const X = Math.ceil(hi[0] / s) + 1, n = [2 * X + 1, ...[1, 2].map((d) => Math.ceil((hi[d] - lo[d]) / s) + 1)], o = [-X * s, lo[1], lo[2]], at = (i, j, k) => i + n[0] * (j + n[1] * k), F = new Float32Array(n[0] * n[1] * n[2]), g = (x, y, z) => f(abs(x), y, z);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = X; i < n[0]; i++) F[at(i, j, k)] = F[at(2 * X - i, j, k)] = g(o[0] + i * s, o[1] + j * s, o[2] + k * s) || 1e-6;
  const id = new Map(), P = [], T = [], e = 0.05, cell = (i, j, k) => {
    const c = at(i, j, k); let v = id.get(c); if (v !== undefined) return v; const H = []; for (let d = 0; d < 3; d++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const q = [i, j, k]; q[(d + 1) % 3] += a; q[(d + 2) % 3] += b; const r = q.slice(); r[d]++; const A = F[at(...q)], B = F[at(...r)]; if (A * B > 0) continue; let t0 = 0, t1 = 1; const p = q.map((x, m) => o[m] + x * s); for (let m = 0; m < 9; m++) { const t = (t0 + t1) / 2, w = p.slice(); w[d] += t * s; if (g(...w) * A > 0) t0 = t; else t1 = t; } p[d] += (t0 + t1) / 2 * s; const N = [0, 1, 2].map((m) => { const u = p.slice(), w = p.slice(); u[m] += e; w[m] -= e; return g(...u) - g(...w); }), l = hypot(...N) || 1; H.push([p, N.map((x) => x / l)]); }
    const m = [0, 1, 2].map((d) => H.reduce((q, h) => q + h[0][d], 0) / H.length), x = [0, 0, 0]; for (let it = 0; it < 24; it++) for (const [p, N] of H) { const r = (N[0] * (p[0] - m[0] - x[0]) + N[1] * (p[1] - m[1] - x[1]) + N[2] * (p[2] - m[2] - x[2])) * 0.7; for (let d = 0; d < 3; d++) x[d] = (x[d] + r * N[d]) * 0.995; }
    v = P.length / 3; P.push(...x.map((q, d) => m[d] + clamp(q, -s * 0.7, s * 0.7))); id.set(c, v); return v;
  };
  for (let k = 1; k + 1 < n[2]; k++) for (let j = 1; j + 1 < n[1]; j++) for (let i = 1; i + 1 < n[0]; i++) for (let d = 0; d < 3; d++) { const q = [i, j, k], r = q.slice(); r[d]++; const A = F[at(...q)], B = F[at(...r)]; if (A * B > 0) continue; const V = [[-1, -1], [0, -1], [0, 0], [-1, 0]].map(([a, b]) => { const w = q.slice(); w[(d + 1) % 3] += a; w[(d + 2) % 3] += b; return cell(...w); }); if (A > 0) V.reverse(); const D = (a, b) => hypot(...[0, 1, 2].map((m) => P[3 * a + m] - P[3 * b + m])); if (D(V[0], V[2]) <= D(V[1], V[3])) T.push(V[0], V[1], V[2], V[0], V[2], V[3]); else T.push(V[0], V[1], V[3], V[1], V[2], V[3]); }
  return { P, T };
}

const face = (x, y, z, jaw = 0.2) => egg(x / (1 - jaw * step(-y, 0, 115)), y, z, 78, 122, 90);

// Lebka: velké oči, lícní kosti, vpadlé spánky a tváře
const skull = (x, y, z) => {
  let d = join(egg(x, y - 28, z + 4, 80, 92, 92), egg(x, y + 62, z - 18, 43, 54, 62), 30); d = join(d, egg(x - 34, y - 30 + 0.12 * (x - 34), z - 62, 36, 13, 26), 14); d = join(d, egg(x - 50, y + 20 - 0.25 * (x - 50), z - 40, 27, 15, 34), 16); d = join(d, egg(x, y + 56, z - 58, 30, 24, 28), 14);
  d = cut(d, -egg(x - 92, y - 34, z - 34, 18, 26, 30), 12); return cut(d, -egg(x - 64, y + 60, z - 46, 20, 26, 34), 14);
};
// Liška: zašpičatělé líce a úzký čumák
const fox = (x, y, z) => {
  let d = egg(x, y - 20, z, 78, 72, 78); d = join(d, horn(x, y, z, [[40, 0, 34, 34], [84, -30, 14, 7]]), 14); d = join(d, horn(x, y, z, [[0, -2, 50, 42], [0, -18, 100, 25], [0, -24, 136, 15]]), 20); return join(d, egg(x - 31, y - 34 - 0.35 * (x - 31), z - 52, 32, 10, 16), 18);
};
// ucho jako trojboký jehlan, vpředu s hřebenem
const foxEar = (x, y, z) => { const w = y - 66, u = x - 41 - 0.16 * w, r = 25 * (1 - w / 78); return max(abs(u) * 0.86 + (z - 14) * 0.5 - 0.86 * r, abs(u) * 0.75 - (z - 14) * 0.66 - 0.8 * r, -w - 30); };
// Morový doktor: kulaté oči a dlouhý zahnutý zobák
const doctor = (x, y, z) => join(face(x, y, z, 0.24), horn(x, y, z, [[0, -6, 54, 36], [0, -16, 104, 30], [0, -36, 152, 20], [0, -68, 190, 10], [0, -94, 206, 3]], 1.25), 7);
// Robot: rovné plochy a ostré hrany
const robot = (x, y, z) => {
  const top = max(x * 0.96 + z * 0.28 - 88, z * 0.96 + x * 0.28 - 92, y * 0.85 + z * 0.52 - 106, y * 0.93 + x * 0.36 - 112), slab = max(top, 30 - y + 0.12 * x), mid = max(x * 0.96 + z * 0.28 - 80, z * 0.95 + x * 0.31 - 78, abs(y - 10) - 40), low = max(x * 0.93 + z * 0.2 - y * 0.3 - 92, z * 0.9 + x * 0.42 - y * 0.12 - 88, -y * 0.9 + x * 0.42 - 92, y + 14 + 0.18 * x); return min(slab, mid, low);
};
// Na ústa a nos: hřeben přes nos až na bradu, od něj rovné tváře
const line = (x, K) => { let i = 0; while (i < K.length - 2 && x > K[i + 1][0]) i++; return K[i][1] + (K[i + 1][1] - K[i][1]) * clamp((x - K[i][0]) / (K[i + 1][0] - K[i][0]), i ? 0 : -9, 1); };
const mouth = (x, y, z) => { const p = line(y, [[-116, 52], [-92, 82], [-36, 112], [30, 94]]), e = line(y, [[-116, 4], [-70, 16], [-8, 30], [40, 22]]); return join(face(x, y, z, 0.26), max((z + 0.42 * x - p) * 0.82, (z + 1.25 * x - p - e) * 0.6, -y - 108, y - 50), 2); };

const oval = (x, y, cx, cy, a, b, t = 0) => { const u = x - cx, w = y - cy, p = u * cos(t) + w * sin(t), q = w * cos(t) - u * sin(t); return hypot(p / a, q / b) - 1; };
// Škraboška: horní část obličeje, vnější rohy vytažené nahoru
const domino = [(x, y) => min(34 + 0.0052 * x * x - 10 * gauss(x, 16) - y, y - (-14 - 0.0012 * x * x + 24 * gauss(x, 17) * 0.9 + 0.35 * max(0, abs(x) - 34)), 74 - abs(x))];
// otvory a obrys: záporné hodnoty se uberou
export const MASKS = {
  domino: { make: sampleMask, cuts: [(x, y) => oval(abs(x), y, 32, 10, 18, 9, 0.24), ...domino] },
  skull: { count: 600, make: () => solid(skull, [0, -128, -10], [96, 132, 112]), cuts: [(x, y, z) => z - 2, (x, y, z) => max(oval(abs(x), y, 33, 3, 21, 18, 0.15), (10 - z) / 10), (x, y, z) => max((abs(x) - 5 - 9 * clamp((-12 - y) / 26)) / 10, (-38 - y) / 10, (y + 12) / 10, (50 - z) / 10), (x, y, z) => max(oval(abs(x), y, 0, -72, 30, 5), (40 - z) / 10)] },
  fox: { count: 600, make: () => solid(fox, [0, -74, -10], [100, 108, 166]), cuts: [(x, y, z) => z - 6, (x, y, z) => y + 30 + 0.16 * max(0, abs(x) - 30), (x, y, z) => max(oval(abs(x), y, 35, 20, 17, 8.5, 0.42), (20 - z) / 10)], parts: () => solid(foxEar, [0, 22, -32], [104, 160, 60], 3) },
  doctor: { count: 700, make: () => solid(doctor, [0, -128, -10], [92, 130, 216]), cuts: [(x, y, z) => z - 4, (x, y, z) => max(oval(abs(x), y, 35, 28, 18, 18), (30 - z) / 10)] },
  robot: { make: () => solid(robot, [0, -124, -10], [104, 128, 106]), cuts: [(x, y, z) => z - 2, (x, y, z) => max(abs(x) - 62, abs(y - 8 - 0.1 * abs(x)) - 10, 20 - z)] },
  mouth: { make: () => solid(mouth, [0, -128, -10], [92, 56, 120]), cuts: [(x, y, z) => z - 8, (x, y) => 12 + 16 * gauss(x, 22) - 0.1 * abs(x) - y, (x, y) => y + 98 - 0.1 * abs(x)] },
};
