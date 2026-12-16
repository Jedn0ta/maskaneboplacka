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
// Démon: vlastní stylizovaný tvar s výraznými hranami (obočí, líce, čelist), na něm je dobře vidět dělení po hranách
export function sampleDemon() {
  const U = 170, V = 210, P = [], T = [], mix = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (a - b) / k)); return b + (a - b) * h + k * h * (1 - h); }, line = (x, K) => { let i = 0; while (i < K.length - 2 && x > K[i + 1][0]) i++; const t = Math.max(0, Math.min(1, (x - K[i][0]) / (K[i + 1][0] - K[i][0]))); return K[i][1] + t * (K[i + 1][1] - K[i][1]); };
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const a = (i / U * 2 - 1) * 1.4, y = (j / V * 2 - 1) * 116, k = Math.abs(a), x = k * 78;
    const base = 80 * Math.sqrt(Math.max(0.06, 1 - (y / 136) ** 2 * (y < 0 ? 0.95 : 0.75)));
    const brow = line(x, [[0, 20], [16, 24], [50, 46], [78, 50], [110, 46]]), over = line(x, [[0, 8], [16, 15], [46, 13], [72, 4], [110, 0]]);
    const up = y - brow; let r = base + (up >= 0 ? over * Math.max(0, 1 - up / 46) : over * Math.max(-0.75, 1 + up / 9)); // obočí: nahoře rovná plocha, dole ostrý zlom
    const chk = line(x, [[0, -22], [26, -24], [52, -6], [80, 12], [110, 20]]), hi = line(x, [[0, 0], [20, 5], [44, 17], [64, 12], [96, 0]]), c = y - chk; if (y < brow) r = mix(r, base + (c >= 0 ? hi * (1 - c / 24) : hi * (1 + c / 42)), 1.2); // líc
    const w = line(y, [[-28, 23], [-18, 20], [18, 8], [34, 6]]), h = line(y, [[-34, 0], [-26, 24], [-14, 34], [20, 13], [40, 2]]); if (y > -34 && y < 44) r = mix(r, base + h * (1 - 0.25 * Math.min(1, x / w)) - Math.max(0, x - w * 0.45) * 2.1, 1.2); // nos
    const jaw = line(x, [[0, -84], [24, -82], [56, -62], [90, -30], [110, -20]]), jut = line(x, [[0, 20], [22, 17], [52, 8], [86, 4], [110, 0]]), q = y - jaw; r = mix(r, base + (q >= 0 ? jut * (1 - q / 22) : jut * (1 + q / 60)), 1.2); // čelist
    P.push(r * Math.sin(a) * 0.97, y, r * Math.cos(a) * 0.95);
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i; T.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1); }
  return { P, T };
}
export const demonCuts = [
  (x, y) => { const u = (Math.abs(x) - 35) / 18, w = (y - 13 - 0.32 * (Math.abs(x) - 35)) / (u < 0 ? 8 + 4 * u : 8 - 5 * u); return u * u + w * w - 1; }, // oči
  (x, y) => { const u = Math.abs(x) / 36, w = (y + 55 - 0.16 * Math.abs(x)) / (9 - 4 * u); return u * u + w * w - 1; }, // ústa
  (x, y) => 1 - (Math.abs(x) / 80) ** 3 - (Math.abs(y) / 113) ** 3.4,
];
// Dýně s žebry: spoje vedou žlábky a hřbety, nahoře a dole je kolečko
export function samplePumpkin(r = 85, n = 192, ribs = 8) {
  const P = [], T = [], M = 72; for (let j = 0; j <= M; j++) for (let i = 0; i < n; i++) { const a = Math.PI * j / M, b = 2 * Math.PI * i / n, q = r * (1 - 0.25 * Math.sin(a) ** 0.7 * (1 - Math.abs(Math.sin(ribs * b / 2)) ** 0.8)), c = Math.cos(a), d = 0.08 * r * Math.exp(-((a / 0.5) ** 2)); P.push(q * Math.sin(a) * Math.cos(b), (c > 0 ? 0.88 : 0.62) * r * c - d, -q * Math.sin(a) * Math.sin(b)); }
  for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; T.push(a, a + n, b, b, a + n, b + n); } return { P, T };
}
// Rohy k démonovi jako samostatné kusy, které zasahují do čela
export function withHorns(m, mid, u) {
  const P = [...m.P], T = [...m.T], n = 28, M = 26, c = Math.cos(0.45), z = Math.sin(0.45); for (const s of [1, -1]) {
    const o = P.length / 3, put = (x, y, w) => P.push((s * (c * x + z * y + 34) - mid[0]) / u, (-z * x + c * y + 66 - mid[1]) / u, (w + 52 - mid[2]) / u), tri = (a, b, d) => (s > 0 ? T.push(o + a, o + b, o + d) : T.push(o + a, o + d, o + b));
    for (let j = 0; j < M; j++) { const t = j / M, r = 17 * (1 - t), b = t * 1.5; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; put(r * Math.cos(a), 66 * Math.sin(b) - r * Math.sin(a) * Math.sin(b), -54 * (1 - Math.cos(b)) - r * Math.sin(a) * Math.cos(b)); } } put(0, 66 * Math.sin(1.5), -54 * (1 - Math.cos(1.5))); put(0, 0, 0);
    for (let j = 0; j + 1 < M; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; tri(a, b, a + n); tri(b, b + n, a + n); } for (let i = 0; i < n; i++) { tri((M - 1) * n + i, (M - 1) * n + (i + 1) % n, M * n); tri(M * n + 1, (i + 1) % n, i); }
  } return [P, T];
}
// Helma s hřebenem, vpředu otevřená
export function sampleHelmet() {
  const U = 140, V = 80, P = [], T = []; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const a = (i / U - 0.5) * 2 * Math.PI, b = (j / V - 0.3) / 0.7 * Math.PI / 2, c = Math.max(0, Math.cos(b)), d = Math.min(Math.abs(a), Math.PI - Math.abs(a)) * 95 * c, k = 13 * Math.exp(-((d / 8) ** 2)) * Math.max(0, Math.sin(b + 0.25)); P.push((94 + k) * Math.sin(a) * c, 122 * Math.sin(b) + k * Math.sin(Math.max(0, b)), (114 + k) * Math.cos(a) * c); }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const y = j / V, x = Math.abs(i / U - 0.5); if (y < 0.36 && x < 0.13 + 0.05 * y) continue; const a = j * (U + 1) + i; T.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1); } return { P, T };
}

// Základní tvary pro prázdný projekt, rozměry v milimetrech
export function sampleBox(a = 120, b = 80, c = 60) { const P = [], T = [], q = (v) => { const o = P.length / 3; P.push(...v.flat()); T.push(o, o + 1, o + 2, o, o + 2, o + 3); }, x = a / 2, y = b / 2, z = c / 2, V = (i, j, k) => [i * x, j * y, k * z]; q([V(-1, -1, 1), V(1, -1, 1), V(1, 1, 1), V(-1, 1, 1)]); q([V(1, -1, -1), V(-1, -1, -1), V(-1, 1, -1), V(1, 1, -1)]); q([V(1, -1, 1), V(1, -1, -1), V(1, 1, -1), V(1, 1, 1)]); q([V(-1, -1, -1), V(-1, -1, 1), V(-1, 1, 1), V(-1, 1, -1)]); q([V(-1, 1, 1), V(1, 1, 1), V(1, 1, -1), V(-1, 1, -1)]); q([V(-1, -1, -1), V(1, -1, -1), V(1, -1, 1), V(-1, -1, 1)]); return { P, T }; }
export function sampleTube(r = 45, h = 130, n = 64, k = 20) { const P = [], T = []; for (let j = 0; j <= k; j++) for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; P.push(r * Math.cos(a), h * (j / k - 0.5), -r * Math.sin(a)); } for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; T.push(a, b, a + n, b, b + n, a + n); } return { P, T }; }
export function samplePlate(w = 150, h = 190, n = 40) { const P = [], T = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = 2 * i / n - 1, v = 2 * j / n - 1, k = 1 - 0.28 * Math.max(0, -v) ** 1.6; P.push(w / 2 * u * k, h / 2 * v, 46 * (1 - (u * k) ** 2) - 10 * v * v); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; T.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } return { P, T }; }
