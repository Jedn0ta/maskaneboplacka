// Modelovací štětce: posunou body kostry pod štětcem. Nic nekreslí, jen počítá nové polohy.
import { vertexNormals, smoothVerts } from './edit.js'; import { key, unkey, edgeMap } from './mesh.js';

// [klíč, název, ikona, klávesa, nápověda]
export const BRUSHES = [
  ['grab', 'Posunout', 'grab', 'T', 'Chyť povrch a táhni. Nos, bradu nebo líc přesuneš celé najednou.'],
  ['inflate', 'Vytáhnout', 'inflate', 'I', 'Táhni po modelu, povrch vystoupí. S klávesou Alt se zatlačí.'],
  ['push', 'Zatlačit', 'push', '', 'Táhni po modelu, povrch se promáčkne dovnitř.'],
  ['smooth', 'Uhladit', 'smooth', 'Q', 'Táhni po modelu, hrboly se srovnají.'],
  ['flat', 'Zploštit', 'planish', '', 'Táhni po modelu, pod štětcem vznikne rovná plocha.'],
  ['crease', 'Ostrá hrana', 'crease', '', 'Nakresli čáru, povrch se podél ní zvedne do hrany. S klávesou Alt vznikne rýha.'],
];
export const isBrush = (t) => BRUSHES.some(([k]) => k === t);
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };

// váha bodů pod štětcem: uprostřed jedna, na kraji nula
export function under(P, V, q, R) { const W = new Map(); for (const v of V) { const d = Math.hypot(P[3 * v] - q[0], P[3 * v + 1] - q[1], P[3 * v + 2] - q[2]); if (d < R) W.set(v, (1 - (d / R) ** 2) ** 2); } return W; }

// Jeden dotek. m: kostra, W: váhy, q: střed, R: poloměr, k: síla 0 až 1, unitLen: milimetr v jednotkách modelu, dir: směr tahu, neg: obráceně
export function dab(m, kind, W, { q, R, k = 0.5, mm = 1, dir = null, neg = false }) {
  if (!W.size) return m.P; if (kind === 'smooth') return smoothVerts(m, new Set(W.keys()), (v) => W.get(v) * k * 0.6).P;
  const P = m.P.slice(), N = vertexNormals(m); let n = [0, 0, 0], c = [0, 0, 0], s = 0; for (const [v, w] of W) { for (let d = 0; d < 3; d++) { n[d] += w * N[3 * v + d]; c[d] += w * m.P[3 * v + d]; } s += w; } n = unit(n); c = c.map((x) => x / s);
  if (kind === 'inflate' || kind === 'push') { const a = ((kind === 'push') !== neg ? -1 : 1) * k * 1.6 * mm; for (const [v, w] of W) for (let d = 0; d < 3; d++) P[3 * v + d] += a * w * N[3 * v + d]; }
  if (kind === 'flat') for (const [v, w] of W) { let h = 0; for (let d = 0; d < 3; d++) h += (m.P[3 * v + d] - c[d]) * n[d]; for (let d = 0; d < 3; d++) P[3 * v + d] -= h * n[d] * Math.min(1, 1.4 * w) * k * 0.5; }
  if (kind === 'crease') {
    // body se stáhnou k tahu a zvednou: čím blíž čáře, tím víc
    const u = dir && Math.hypot(...dir) > 1e-9 ? unit(dir) : null; for (const [v, w] of W) { const r = [0, 1, 2].map((d) => q[d] - m.P[3 * v + d]), h = r[0] * n[0] + r[1] * n[1] + r[2] * n[2], t = r.map((x, d) => x - h * n[d]); if (u) { const a = t[0] * u[0] + t[1] * u[1] + t[2] * u[2]; for (let d = 0; d < 3; d++) t[d] -= a * u[d]; } const e = Math.max(0, 1 - Math.hypot(...t) / (0.6 * R)); for (let d = 0; d < 3; d++) P[3 * v + d] += w * k * (0.16 * t[d] + (neg ? -1 : 1) * 1.3 * mm * e * n[d]); }
  } return P;
}

// Ruční modelování uložené v zadání masky, aby přežilo další změny: posuny bodů v mm, nakreslené spoje a místa, kam patří.
// rest(p): kde by bod byl na klidném obličeji. Když se pusa otevře a síť je jiná, najde se podle toho stejné místo.
const same = (p) => p, hash = (c) => { let h = c.P.length / 3; for (const v of c.T) h = (h * 31 + v) % 2147483647; return h; };
const places = (c, mm, mid, rest) => Array.from({ length: c.P.length / 3 }, (_, v) => rest([0, 1, 2].map((i) => c.P[3 * v + i] * mm + mid[i])));
export function handOf(base, c, { mm, mid, rest = same }) {
  const at = [], d = [], s = [...c.S].filter((k) => !base.S.has(k)).map(unkey); for (let v = 0; v < base.P.length / 3; v++) { const e = [0, 1, 2].map((i) => (c.P[3 * v + i] - base.P[3 * v + i]) * mm); if (Math.hypot(...e) < 0.03) continue; at.push(v); for (const x of e) d.push(Math.round(x * 100) / 100); }
  if (!at.length && !s.length) return null; const Q = places(base, mm, mid, rest), r = (v) => Q[v].map((x) => Math.round(x * 10) / 10); return { h: hash(base), at, d, p: at.flatMap(r), s: s.flat(), sp: s.flat().flatMap(r) };
}
export function withHand(c, hand, { mm, mid, sym, rest = same }) {
  if (!hand) return c; const n = c.P.length / 3, P = c.P.slice(), S = new Set(c.S), add = (v, e, w) => { for (let i = 0; i < 3; i++) if (!(sym && i === sym.axis && Math.abs(c.P[3 * v + i] - sym.at) < 1e-6)) P[3 * v + i] += w * e[i] / mm; };
  if (hash(c) === hand.h) { hand.at.forEach((v, j) => add(v, hand.d.slice(3 * j, 3 * j + 3), 1)); for (let i = 0; i < (hand.s?.length || 0); i += 2) S.add(key(hand.s[i], hand.s[i + 1])); return { ...c, P, S }; }
  const Q = places(c, mm, mid, rest); for (let v = 0; v < n; v++) { const p = Q[v]; let s = 0, near = 1e9; const e = [0, 0, 0]; for (let j = 0; j < hand.at.length; j++) { const r = Math.hypot(p[0] - hand.p[3 * j], p[1] - hand.p[3 * j + 1], p[2] - hand.p[3 * j + 2]); near = Math.min(near, r); if (r > 24) continue; const w = 1 / (r * r + 0.5); s += w; for (let i = 0; i < 3; i++) e[i] += w * hand.d[3 * j + i]; } if (s) add(v, e.map((x) => x / s), Math.max(0, Math.min(1, 1 - (near - 3) / 14))); }
  if (hand.s?.length) { const E = edgeMap(c), find = (j) => { let b = -1, m = 7; for (let v = 0; v < n; v++) { const r = Math.hypot(...[0, 1, 2].map((i) => Q[v][i] - hand.sp[3 * j + i])); if (r < m) { m = r; b = v; } } return b; }; for (let j = 0; j < hand.s.length; j += 2) { const a = find(j), b = find(j + 1), k = a < 0 || b < 0 || a === b ? null : key(a, b); if (k !== null && E.get(k)?.length === 2) S.add(k); } }
  return { ...c, P, S };
}
