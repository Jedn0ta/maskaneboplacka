// Zkušební slepení: z plochých dílů spočítá, jak bude pěna po slepení opravdu vypadat.
// Uvnitř dílu se pěna jen ohýbá (délky drží), ve spoji je úhel daný řezy a delší hrana se namačká na kratší, takže vznikne boule.
import { edgeMap, unkey } from './mesh.js';

// m: jemná síť v mm, res: výsledek layFlat nad ní, joint(c, i) → úhel spoje ve stupních v úseku i, sym: souměrnost (at v mm)
export function glue(m, res, joint, { sym = null, steps = 180 } = {}) {
  const { T } = m, n = m.P.length / 3, P = Float64Array.from(m.P), P0 = m.P, E = edgeMap(m), { U, cv, pid, where } = res, D = [], W = [], opp = (f, a, b) => { for (let j = 0; j < 3; j++) { const v = T[3 * f + j]; if (v !== a && v !== b) return v; } }, corner = (f, v) => { for (let j = 0; j < 3; j++) if (T[3 * f + j] === v) return cv[3 * f + j]; };
  const flat = (f, a, b) => { const x = corner(f, a), y = corner(f, b); return Math.hypot(U[2 * x] - U[2 * y], U[2 * x + 1] - U[2 * y + 1]); }, seam = new Uint8Array(n), bad = new Set(res.pieces.filter((p) => p.problem || p.cross).map((p) => p.id)), len = (Q, a, b) => Math.hypot(Q[3 * a] - Q[3 * b], Q[3 * a + 1] - Q[3 * b + 1], Q[3 * a + 2] - Q[3 * b + 2]);
  const nb = Array.from({ length: n }, () => []), line = Array.from({ length: n }, () => []);
  for (const [k, L] of E) {
    const [a, b] = unkey(k), w0 = where.get(k), w = w0?.[0].ok ? w0 : null, cut = !!w0 || L.length !== 2; for (const f of L) D.push([a, b, bad.has(pid[f]) ? len(P0, a, b) : flat(f, a, b), L.length === 2 && !cut ? 0.5 : 0.45]); nb[a].push(b); nb[b].push(a); if (cut) { seam[a] = seam[b] = 1; line[a].push(b); line[b].push(a); }
    if (L.length === 1 && w && sym) { const c = opp(L[0], a, b), e = len(P0, a, b) || 1, la = flat(L[0], a, c), lb = flat(L[0], b, c), t = (la * la - lb * lb + e * e) / (2 * e), h = Math.sqrt(Math.max(0, la * la - t * t)), [ch, i] = w, x = (ch.A[i] + ch.A[i + 1]) / 2; let s = 0; while (s < ch.seg.length - 1 && ch.seg[s].b < x) s++; W.push([c, h * Math.cos(joint(ch, s) * Math.PI / 360) * (P0[3 * c + sym.axis] < sym.at ? -1 : 1)]); }
    if (L.length !== 2) continue; const c = opp(L[0], a, b), d = opp(L[1], a, b); if (c === undefined || d === undefined || c === d) continue;
    // vzdálenost protějších bodů odpovídá úhlu mezi ploškami
    const e = len(P0, a, b) || 1, part = (v, f) => { const la = bad.has(pid[f]) ? len(P0, a, v) : flat(f, a, v), lb = bad.has(pid[f]) ? len(P0, b, v) : flat(f, b, v), t = (la * la - lb * lb + e * e) / (2 * e); return [t, Math.sqrt(Math.max(0, la * la - t * t))]; }, [t1, h1] = part(c, L[0]), [t2, h2] = part(d, L[1]);
    if (w) { const [ch, i] = w, x = (ch.A[i] + ch.A[i + 1]) / 2; let s = 0; while (s < ch.seg.length - 1 && ch.seg[s].b < x) s++; const g = joint(ch, s) * Math.PI / 180; D.push([c, d, Math.sqrt(Math.max(0, h1 * h1 + h2 * h2 + 2 * h1 * h2 * Math.cos(g) + (t1 - t2) ** 2)), 0.3]); }
  }
  const on = sym ? Array.from({ length: n }, (_, v) => Math.abs(P0[3 * v + sym.axis] - sym.at) < 1e-3) : null, S = new Float64Array(3 * n);
  // na ose souměrnosti drží úhel zrcadlo: ostrý střed zůstane, jinak se povrch srovná kolmo
  for (let it = 0; it < steps; it++) {
    for (let q = 0; q < D.length; q++) { const [a, b, l, w] = D[it % 2 ? D.length - 1 - q : q], x = P[3 * a] - P[3 * b], y = P[3 * a + 1] - P[3 * b + 1], z = P[3 * a + 2] - P[3 * b + 2], r = Math.hypot(x, y, z) || 1e-9, k = w * (r - l) / r; P[3 * a] -= k * x; P[3 * a + 1] -= k * y; P[3 * a + 2] -= k * z; P[3 * b] += k * x; P[3 * b + 1] += k * y; P[3 * b + 2] += k * z; }
    for (const [c, h] of W) P[3 * c + sym.axis] += 0.3 * (sym.at + h - P[3 * c + sym.axis]);
    // ohyb: tuhost pěny vyhladí drobné lomy uvnitř dílu, spoj se vyhladí jen podél sebe
    const soft = it < steps * 0.85 ? 0.32 : 0.12; S.set(P); for (let v = 0; v < n; v++) { const N = seam[v] ? line[v] : nb[v], w = seam[v] ? (N.length === 2 ? 0.1 : 0) : soft; if (!w || !N.length) continue; for (let d = 0; d < 3; d++) { let s = 0; for (const u of N) s += S[3 * u + d]; P[3 * v + d] += w * (s / N.length - S[3 * v + d]); } }
    for (let v = 0; v < n; v++) { for (let d = 0; d < 3; d++) P[3 * v + d] += 0.004 * (P0[3 * v + d] - P[3 * v + d]); if (on?.[v]) P[3 * v + sym.axis] = sym.at; }
  }
  let sum = 0, top = 0; for (let v = 0; v < n; v++) { const d = Math.hypot(P[3 * v] - P0[3 * v], P[3 * v + 1] - P0[3 * v + 1], P[3 * v + 2] - P0[3 * v + 2]); sum += d; top = Math.max(top, d); } return { P, mean: sum / n, max: top };
}
