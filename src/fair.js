// Hladké spoje: z lomené cesty po hranách kostry udělá plynulou křivku, ostré rohy nechá.
// Posun bodů spoje se rozloží do okolního povrchu, takže obě strany spoje zůstanou stejně dlouhé.
import { edgeMap, unkey, key } from './mesh.js';

const at = (P, v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const turn = (a, b) => { const l = Math.hypot(...a) * Math.hypot(...b); return l ? Math.acos(Math.max(-1, Math.min(1, dot(a, b) / l))) * 180 / Math.PI : 0; };

// Tahy: čáry spojů a okrajů. V uzlu tří čar pokračují spolu ty dvě, které na sebe nejlíp navazují.
export function strokes(m, sym) {
  const E = edgeMap(m), nb = new Map(), kind = new Map(), add = (a, b, t) => { for (const [x, y] of [[a, b], [b, a]]) (nb.get(x) || nb.set(x, []).get(x)).push(y); kind.set(key(a, b), t); };
  const mid = (v) => sym && Math.abs(m.P[3 * v + sym.axis] - sym.at) < 1e-5;
  for (const [k, L] of E) { const [a, b] = unkey(k); if (L.length === 1) add(a, b, mid(a) && mid(b) ? 2 : 1); else if (m.S.has(k)) add(a, b, 0); }
  // směr čáry kus od uzlu, aby nerozhodoval jeden zub
  const ahead = (v, u, len) => { let p = v, c = u, s = Math.hypot(...sub(at(m.P, u), at(m.P, v))); while (s < len) { const L = nb.get(c); if (L.length !== 2) break; const n = L[0] === p ? L[1] : L[0]; s += Math.hypot(...sub(at(m.P, n), at(m.P, c))); p = c; c = n; if (c === v) break; } const e = at(m.P, c), b = at(m.P, p), l = Math.hypot(...sub(e, b)), k = s > len && l ? Math.min(1, (s - len) / l) : 0; return sub(e.map((x, d) => x + k * (b[d] - x)), at(m.P, v)); };
  return { E, nb, kind, mid, ahead };
}

// o: { amount 0–1, cage: počet bodů kostry, edge: délka hrany kostry, sym }
export function fair(m, o) {
  m.off = null; if (!(o.amount > 0)) return m;
  const { nb, kind, mid, ahead } = strokes(m, o.sym), P = m.P, n = P.length / 3, R = o.edge * 1.3, pair = new Map(), CORNER = 56, THRU = 50;
  for (const [v, L] of nb) {
    if (L.length < 2) continue; const D = L.map((u) => ahead(v, u, R)); let best = null;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const same = kind.get(key(v, L[i])) === kind.get(key(v, L[j])) ? 0 : 25, open = (kind.get(key(v, L[i])) > 0) !== (kind.get(key(v, L[j])) > 0); if (open) continue; const t = turn(D[i].map((x) => -x), D[j]) + same; if (!best || t < best.t) best = { t, a: L[i], b: L[j] }; }
    if (best && L.length > 2 && best.t < THRU) pair.set(v, [best.a, best.b]); if (L.length === 2 && kind.get(key(v, L[0])) === kind.get(key(v, L[1]))) pair.set(v, L);
  }
  // rohy: nejprve lehce vyhladit zuby, pak měřit zlom přes delší úsek
  const walk = () => { const seen = new Set(), out = []; const go = (a, b) => { const s = [a, b]; seen.add(key(a, b)); let p = a, c = b; for (;;) { const q = pair.get(c); if (!q || (q[0] !== p && q[1] !== p)) break; const x = q[0] === p ? q[1] : q[0]; if (seen.has(key(c, x))) break; seen.add(key(c, x)); s.push(x); p = c; c = x; } return s; };
    for (const pass of [0, 1]) for (const [v, L] of nb) for (const u of L) { if (seen.has(key(v, u))) continue; const q = pair.get(v); if (!pass && q && q.includes(u)) continue; out.push(go(v, u)); } return out; };
  // Čára se převzorkuje na stejné kroky (osmina hrany kostry), takže výsledek nezávisí na tom, jak hustě je zrovna síť.
  const curve = (S) => { const closed = S[0] === S[S.length - 1] && S.length > 4, A = [0]; for (let i = 1; i < S.length; i++) A.push(A[i - 1] + Math.hypot(...sub(at(P, S[i]), at(P, S[i - 1])))); const len = A[A.length - 1], N = Math.max(closed ? 12 : 4, Math.round(len / (o.edge / 8))), X = []; let k = 0; for (let i = 0; i < (closed ? N : N + 1); i++) { const x = len * i / N; while (k < S.length - 2 && A[k + 1] < x) k++; const t = Math.max(0, Math.min(1, (x - A[k]) / (A[k + 1] - A[k] || 1))), a = at(P, S[k]), b = at(P, S[k + 1]); X.push(a.map((v, d) => v + t * (b[d] - v))); } return { S, closed, A, len, N, X }; };
  const solve = (c, wave) => { // vyhlazovací křivka: co nejmenší ohyb a přitom blízko původní čáry, konce drží
    const { closed, X: X0 } = c, N = X0.length; if (N < 4 || !(c.len > 0)) return null; const X = X0.map((x) => x.slice()), ix = (i) => (i + N) % N, lam = (wave * o.edge / (2 * Math.PI * c.len / c.N)) ** 4;
    if (!closed) { // otevřená čára: pětidiagonální soustava se vyřeší rovnou
      const n = N - 2, a = new Float64Array(n), b = new Float64Array(n), e = new Float64Array(n), R = [0, 1, 2].map(() => new Float64Array(n)); for (let i = 0; i < n; i++) { a[i] = 1 + lam * (4 + (i > 0 ? 1 : 0) + (i < n - 1 ? 1 : 0)); b[i] = i < n - 1 ? -4 * lam : 0; e[i] = i < n - 2 ? lam : 0; for (let d = 0; d < 3; d++) R[d][i] = X0[i + 1][d]; }
      for (let d = 0; d < 3; d++) { const p = X0[0][d], q = X0[N - 1][d]; R[d][0] += 2 * lam * p; if (n > 1) R[d][1] -= lam * p; R[d][n - 1] += 2 * lam * q; if (n > 1) R[d][n - 2] -= lam * q; }
      for (let i = 0; i < n; i++) { const p = a[i], l1 = i + 1 < n ? b[i] / p : 0, l2 = i + 2 < n ? e[i] / p : 0; if (i + 1 < n) { a[i + 1] -= l1 * b[i]; if (i + 2 < n) b[i + 1] -= l1 * e[i]; } if (i + 2 < n) a[i + 2] -= l2 * e[i]; for (let d = 0; d < 3; d++) { if (i + 1 < n) R[d][i + 1] -= l1 * R[d][i]; if (i + 2 < n) R[d][i + 2] -= l2 * R[d][i]; } }
      for (let i = n - 1; i >= 0; i--) for (let d = 0; d < 3; d++) { let x = R[d][i]; if (i + 1 < n) x -= b[i] * R[d][i + 1]; if (i + 2 < n) x -= e[i] * R[d][i + 2]; R[d][i] = x / a[i]; X[i + 1][d] = R[d][i]; } return X;
    }
    const app = (Y) => { const Z = Y.map((y) => y.slice()); for (let i = closed ? 0 : 1; i < (closed ? N : N - 1); i++) { const a = ix(i - 1), b = i, e = ix(i + 1); for (let d = 0; d < 3; d++) { const q = lam * (Y[a][d] - 2 * Y[b][d] + Y[e][d]); Z[a][d] += q; Z[b][d] -= 2 * q; Z[e][d] += q; } } return Z; };
    const fix = (i) => !closed && (i === 0 || i === N - 1), r = app(X).map((z, i) => z.map((x, d) => (fix(i) ? 0 : X0[i][d] - x))), p = r.map((x) => x.slice()); let rr = r.reduce((q, x) => q + dot(x, x), 0); const stop = 1e-9 * N;
    for (let it = 0; it < 600 && rr > stop; it++) { const q = app(p).map((z, i) => (fix(i) ? [0, 0, 0] : z)); let pq = 0; for (let i = 0; i < N; i++) pq += dot(p[i], q[i]); if (!(pq > 0)) break; const al = rr / pq; let nr = 0; for (let i = 0; i < N; i++) for (let d = 0; d < 3; d++) { X[i][d] += al * p[i][d]; r[i][d] -= al * q[i][d]; nr += r[i][d] ** 2; } const be = nr / rr; rr = nr; for (let i = 0; i < N; i++) for (let d = 0; d < 3; d++) p[i][d] = r[i][d] + be * p[i][d]; }
    return X;
  };
  for (const S of walk()) {
    const c = curve(S), X = solve(c, 1.9); if (!X) continue; const N = X.length, w = 9, t = X.map((_, i) => { if (!c.closed && (i < 1 || i > N - 2)) return 0; const a = c.closed ? (i - w + N) % N : Math.max(0, i - w), b = c.closed ? (i + w) % N : Math.min(N - 1, i + w); return turn(sub(X[i], X[a]), sub(X[b], X[i])); });
    for (let i = 0; i < N; i++) { if (t[i] < CORNER) continue; let top = true; for (let j = -w; j <= w; j++) { const k = c.closed ? (i + j + N) % N : i + j; if (k >= 0 && k < N && (t[k] > t[i] || (t[k] === t[i] && j < 0))) top = false; } if (!top) continue;
      let v = -1, e = Infinity; S.forEach((u, k) => { if (u >= o.cage || (!c.closed && (k === 0 || k === S.length - 1))) return; let q = Math.abs(c.A[k] - c.len * i / c.N); if (c.closed) q = Math.min(q, c.len - q); if (q < e) { e = q; v = u; } }); if (v >= 0) pair.delete(v); } // roh patří do nejbližšího bodu kostry
  }
  const D = new Float64Array(3 * n), held = new Uint8Array(n), W = walk(), later = new Map();
  for (const v of nb.keys()) held[v] = 1;
  // nejdřív tahy, které určují polohu uzlů; čáry, které do nich ústí, se posunou s nimi
  for (const S of W) { const c = curve(S), X = solve(c, 1 + 3.2 * o.amount); if (!X) continue; const N = X.length; S.forEach((v, i) => { if (!c.closed && (i === 0 || i === S.length - 1)) return; const x = c.A[i] / c.len * c.N, k = Math.min(c.N - 1, Math.floor(x)), f = x - k, p = X[k % N], q = X[(k + 1) % N], a = at(P, v); for (let d = 0; d < 3; d++) D[3 * v + d] = p[d] + f * (q[d] - p[d]) - a[d]; }); later.set(S, c); }
  for (const [S, q] of later) { if (q.closed) continue; const a = S[0], b = S[S.length - 1], N = S.length; for (let i = 1; i < N - 1; i++) { const t = q.A[i] / q.len; for (let d = 0; d < 3; d++) D[3 * S[i] + d] += (1 - t) * D[3 * a + d] + t * D[3 * b + d]; } }
  if (o.sym) for (const v of nb.keys()) if (mid(v)) D[3 * v + o.sym.axis] = 0;
  // zbytek povrchu jde plynule s nimi
  const K = [], T = m.T; { const s = new Set(); for (let i = 0; i < T.length; i++) { const a = T[i], b = T[i % 3 === 2 ? i - 2 : i + 1], k = key(a, b); if (!s.has(k)) { s.add(k); K.push(a, b); } } }
  const G = new Float64Array(n); for (let i = 0; i < K.length; i++) G[K[i]]++; let Y = D.slice(); const A = new Float64Array(3 * n);
  for (let it = 0; it < 120; it++) { A.fill(0); for (let i = 0; i < K.length; i += 2) { const a = 3 * K[i], b = 3 * K[i + 1]; for (let d = 0; d < 3; d++) { A[a + d] += Y[b + d]; A[b + d] += Y[a + d]; } } for (let v = 0; v < n; v++) if (!held[v]) for (let d = 0; d < 3; d++) Y[3 * v + d] = A[3 * v + d] / (G[v] * 1.004 || 1); }
  // kde by se plošky přetočily nebo zmáčkly, posun ubrat
  const area = (X, t) => { const a = at(X, T[t]), u = sub(at(X, T[t + 1]), a), w = sub(at(X, T[t + 2]), a); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; }, W2 = new Float64Array(n).fill(1);
  for (let it = 0; it < 8; it++) {
    const X = P.slice(); for (let v = 0; v < n; v++) for (let d = 0; d < 3; d++) X[3 * v + d] += W2[v] * Y[3 * v + d]; let bad = 0; const H = W2.slice();
    for (let t = 0; t < T.length; t += 3) { const a = area(P, t), b = area(X, t), q = dot(a, a) || 1e-18, e = Math.hypot(...b) / Math.sqrt(q); if (dot(a, b) > 0.22 * q && e < 4.5) continue; bad++; for (let j = 0; j < 3; j++) H[T[t + j]] = Math.min(H[T[t + j]], W2[T[t + j]] * 0.6); }
    if (!bad) break; for (let k = 0; k < 14; k++) { const S = new Float64Array(n); for (let i = 0; i < K.length; i += 2) { S[K[i]] += H[K[i + 1]]; S[K[i + 1]] += H[K[i]]; } for (let v = 0; v < n; v++) H[v] = Math.min(H[v], 0.35 * H[v] + 0.65 * S[v] / (G[v] || 1)); } W2.set(H);
  }
  for (let v = 0; v < n; v++) for (let d = 0; d < 3; d++) Y[3 * v + d] *= W2[v];
  m.off = Y; return again(m);
}
// Při tažení bodu se použije posun z posledního výpočtu, po puštění se spočítá znovu
export function again(m) { if (m.off?.length === m.P.length) { const Q = m.P.slice(); for (let i = 0; i < Q.length; i++) Q[i] += m.off[i]; m.P = Q; } return m; }
