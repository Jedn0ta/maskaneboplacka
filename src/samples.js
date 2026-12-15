// Vlastní ukázkové modely
export function sampleHorn() {
  const M = 110, R = 40, P = [], T = [], cen = (u) => { const t = u * 6.6, r = 78 - 36 * u; return [r * Math.cos(t) - 78, 80 * u ** 1.3, -r * Math.sin(t)]; };
  const sub = (a, b) => a.map((x, i) => x - b[i]), unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let n = [1, 0, 0];
  for (let i = 0; i <= M; i++) {
    const u = i / M, c = cen(u), t = unit(sub(cen(Math.min(1, u + 1e-3)), cen(Math.max(0, u - 1e-3)))); n = unit(sub(n, t.map((x) => x * dot(n, t)))); const b = cross(t, n), r = 31 * (1 - u) ** 0.8 + (i === M ? 0 : 0.6);
    for (let j = 0; j < R; j++) { const a = 2 * Math.PI * j / R; P.push(...c.map((x, d) => x + r * (Math.cos(a) * n[d] + Math.sin(a) * b[d]))); }
  }
  for (let i = 0; i < M; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R, c = a + R, d = b + R; T.push(a, b, c, b, d, c); }
  return { P, T };
}
export function sampleMask() {
  const U = 150, V = 190, P = [], T = [], g = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const a = (i / U * 2 - 1) * 1.36, y = (j / V * 2 - 1) * 112, k = Math.abs(a), yy = y / 124;
    let r = 78 * Math.sqrt(Math.max(0.05, 1 - yy * yy * (y < 0 ? 0.72 : 0.62)));
    r += 15 * g(k, y, 0.28, 30 + 22 * k, 0.5, 10) - 9 * g(k, y, 0.46, 8, 0.24, 13) + 11 * g(k, y, 0.62, -18, 0.26, 17) - 7 * g(k, y, 0.55, -55, 0.26, 18);
    r += 27 * Math.exp(-((a / (0.1 + 0.0011 * (34 - y))) ** 2)) * (y < 34 && y > -30 ? Math.sin((34 - y) / 64 * Math.PI * 0.62) ** 1.1 : y <= -30 ? 0.93 * Math.exp(-(((y + 30) / 5) ** 2)) : 0);
    r += 9 * g(k, y, 0, -62, 0.36, 8) + 13 * g(k, y, 0, -100, 0.3, 17) - 4 * g(k, y, 0, -78, 0.4, 5);
    P.push(r * Math.sin(a) * 0.98, y, r * Math.cos(a) * 0.92);
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i; T.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1); }
  return { P, T };
}
// Díry na oči a obrys masky; vrací pole záporná tam, kde se má ubrat
export const maskCuts = [
  (x, y) => { const u = (Math.abs(x) - 31) / 17, w = (y - 9 - 0.22 * (Math.abs(x) - 31)) / (8 - 2 * u); return u * u + w * w - 1; },
  (x, y, z) => 1 - (Math.abs(x) / 76) ** 2.6 - (Math.abs(y - (y > 0 ? 0 : 0)) / 109) ** 2.8,
];
export function sampleBall(r = 75, n = 96) {
  const P = [], T = []; for (let j = 0; j <= n / 2; j++) for (let i = 0; i < n; i++) { const a = Math.PI * j / (n / 2), b = 2 * Math.PI * i / n; P.push(r * Math.sin(a) * Math.cos(b), r * Math.cos(a), -r * Math.sin(a) * Math.sin(b)); }
  for (let j = 0; j < n / 2; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; T.push(a, a + n, b, b, a + n, b + n); } return { P, T };
}
