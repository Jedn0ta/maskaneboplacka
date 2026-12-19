// Z libovolného modelu udělá kostru i s návrhem spojů. Každý kus modelu se posoudí zvlášť:
// trubky, rohy, koule a žebrovaná tělesa dostanou pravidelnou síť s pruhy, všechno ostatní se dělí po hranách tvaru.
import { makeMesh, orient, components, keepFaces, faceData, edgeMap, key, unkey, refine, boundaryLoops, pieces } from './mesh.js';
import { makeCage, derive } from './cage.js';
import { hornAxis, hornCage, frameAt } from './horn.js';
import { layFlat } from './flat.js';
import { splitPieces } from './split.js';
import { projector } from './prepare.js';

const sum = (A) => A.reduce((s, x) => s + x, 0), at = (P, v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]];
export const parts = (m) => { const { id, count } = components(m), { A } = faceData(m), L = Array.from({ length: count }, () => 0); id.forEach((c, f) => { L[c] += A[f]; }); return L.map((a, c) => ({ a, m: keepFaces(m, (f) => id[f] === c) })).sort((x, y) => y.a - x.a); };

// Malé dírky (otevřená špička rohu) zalepí, největší otvor nechá
function plug(m) {
  const L = boundaryLoops(m), size = Math.sqrt(sum(faceData(m).A)), hole = L.filter((l, i) => i && l.len < 0.4 * size); if (!hole.length) return m; const P = [...m.P], T = [...m.T], E = edgeMap(m), dir = new Set(); for (let i = 0; i < m.T.length; i++) { const a = m.T[i], b = m.T[i % 3 === 2 ? i - 2 : i + 1]; if (E.get(key(a, b)).length === 1) dir.add(a + ',' + b); }
  for (const l of hole) { const V = l.v[0] === l.v[l.v.length - 1] ? l.v.slice(0, -1) : l.v, o = P.length / 3; P.push(...[0, 1, 2].map((d) => sum(V.map((v) => m.P[3 * v + d])) / V.length)); V.forEach((a, i) => { const b = V[(i + 1) % V.length]; if (dir.has(a + ',' + b)) T.push(b, a, o); else T.push(a, b, o); }); } return makeMesh(P, T);
}

// Je kus pravidelné těleso kolem osy? Vrací osu a nastavení pruhů, jinak null.
export function regular(m, dbg = null) {
  m = plug(m);
  const E = edgeMap(m), { N, A } = faceData(m), V = new Set(m.T).size, F = m.T.length / 3, chi = V - E.size + F, loops = boundaryLoops(m), area = sum(A), size = Math.sqrt(area), no = (why) => { if (dbg) dbg.why = why; return null; };
  if ([...E.values()].some((L) => L.length > 2)) return no('nečistá síť'); if (!(chi === 2 || (chi === 1 && loops.length === 1))) return no('díry');
  let ax; try { ax = hornAxis(refine(m, Math.sqrt(2.309 * area / 9000), null)); } catch { return no('bez osy'); }
  const rim = ax.round ? 0 : boundaryLoops(ax.m).reduce((s, l) => Math.max(s, l.len), 0); if (!ax.round && ax.len < 1.15 * rim / Math.PI) return no('moc ploché ' + (ax.len / rim * Math.PI).toFixed(2));
  // profil průřezu: poloměr podle úhlu, zprůměrovaný přes prostřední část
  const B = 96, R = new Float64Array(B), W = new Float64Array(B), rows = new Map(), P = ax.m.P; for (let v = 0; v < P.length / 3; v++) { const f = frameAt(ax, ax.h[v]); if (f.s < 0.25 * ax.len || f.s > 0.75 * ax.len) continue; const d = at(P, v).map((x, i) => x - f.c[i]), a = Math.atan2(d[0] * f.b[0] + d[1] * f.b[1] + d[2] * f.b[2], d[0] * f.n[0] + d[1] * f.n[1] + d[2] * f.n[2]), r = Math.hypot(...d), k = Math.round(f.s / ax.len * 24); (rows.get(k) || rows.set(k, []).get(k)).push([a, r]); }
  for (const L of rows.values()) { const q = sum(L.map((x) => x[1])) / L.length; for (const [a, r] of L) { const b = Math.floor((a + Math.PI) / (2 * Math.PI) * B) % B; R[b] += r / q; W[b]++; } } for (let b = 0; b < B; b++) R[b] = W[b] ? R[b] / W[b] : 1;
  const wave = (k) => { let c = 0, s = 0; for (let b = 0; b < B; b++) { const a = -Math.PI + (b + 0.5) * 2 * Math.PI / B; c += R[b] * Math.cos(k * a); s += R[b] * Math.sin(k * a); } return [2 * Math.hypot(c, s) / B, Math.atan2(s, c)]; };
  let ribs = 0, turn = 0, top = 0; for (let k = 5; k <= 16; k++) { const [q, p] = wave(k); if (q > top) { top = q; ribs = k; turn = ((p / k) * 180 / Math.PI + 360) % (180 / k); } } if (top < 0.022 || [1, 2, 3, 4].some((k) => k > 2 && wave(k)[0] > top)) ribs = 0;
  // výrazné podélné hrany umí líp obecné dělení
  let sharp = 0; for (const [k, L] of E) if (L.length === 2) { const c = N[3 * L[0]] * N[3 * L[1]] + N[3 * L[0] + 1] * N[3 * L[1] + 1] + N[3 * L[0] + 2] * N[3 * L[1] + 2]; if (c < 0.79) { const [a, b] = unkey(k); sharp += Math.hypot(...at(m.P, a).map((x, d) => x - m.P[3 * b + d])); } }
  if (!ribs && sharp > ax.len * 0.9 && !(ax.note && sharp < ax.len * 0.9 + rim * 1.1)) return no('hrany ' + (sharp / ax.len).toFixed(1));
  // sedí pravidelná síť na původní povrch?
  const rings = Math.max(8, Math.min(22, Math.round(ax.len / size * 10))), c = hornCage(ax, { strips: ribs ? 2 * ribs : 24, turn, rings, caps: false }), pr = projector(derive(c, 0.5).mesh), D = []; for (let v = 0; v < P.length / 3; v += 3) { const q = at(P, v), n = pr(q); D.push(Math.hypot(q[0] - n[0], q[1] - n[1], q[2] - n[2]) / size); } D.sort((a, b) => a - b); const mean = sum(D) / D.length, p95 = D[Math.floor(D.length * 0.95)]; if (dbg) Object.assign(dbg, { mean, p95, ribs, top, sharp: sharp / ax.len, round: !!ax.round, slim: rim ? ax.len / rim * Math.PI : 0 });
  if (mean > 0.011 || p95 > 0.04) return no('nesedí');
  return { ax, ribs, turn: ribs ? turn : ax.round ? 0 : 45, rings: ax.round ? Math.min(14, rings) : rings };
}

// Nejmenší počet pruhů, při kterém se pěna nemusí natahovat
export function strips(r, want = 0, level = 0) {
  const caps = !!r.ax.round, make = (n, x = 0) => hornCage(r.ax, { strips: n, turn: r.turn, rings: r.rings, caps, cross: x }); if (r.ribs) return make(2 * r.ribs); if (want) return make(Math.max(3, Math.min(24, want - (caps ? 2 : 0))));
  let best = null; const step = caps ? [6, 8, 10, 12] : [4, 5, 6, 8], out = (n) => (level ? make(Math.max(3, Math.min(24, level < 0 ? n - (n > 5 ? 2 : 1) : Math.round(n * (level > 1 ? 2.4 : 1.6))))) : null); for (const n of step) { const c = make(n), q = layFlat(derive(c, 0.5).mesh, { scale: 1, foam: 0, bend: false }), s = Math.max(...q.pieces.map((p) => (p.cross || p.problem ? 9 : 0) + (p.stretch || 0))); if (!best || s < best.s - 0.004) best = { s, c, n }; if (s < 0.06) break; } return out(best.n) || best.c;
}

// Rozbor modelu se pamatuje, posuvníky pak reagují hned
const memo = new WeakMap(), analyse = (src) => { let r = memo.get(src); if (!r) { const L = parts(orient(makeMesh(src.P, src.T))), tot = sum(L.map((p) => p.a)); r = L.map((p, i) => { let g; return { a: p.a, m: p.m, get reg() { if (g === undefined) g = i < 10 && p.a > 0.004 * tot ? regular(p.m) : null; return g; } }; }); memo.set(src, r); } return r; };
const glue = (L) => { const P = [], T = []; for (const m of L) { const o = P.length / 3; for (const x of m.P) P.push(x); for (const v of m.T) T.push(v + o); } return makeMesh(P, T); };

// n: celkem dílů (0 = samo). Vrací kostru bez spojů z volného dělení, souměrnost a uložené pruhy pravidelných kusů.
export async function autoCage(src, { count = 400, smoothing = 0, sym = null, n = 0, level = 0, exact = false } = {}) {
  const L = exact ? analyse(src).map((p) => ({ a: p.a, m: p.m, reg: null })) : analyse(src), tot = sum(L.map((p) => p.a)); if (L.length === 1 && L[0].reg) { const c = strips(L[0].reg, n, level); return { cage: c, sym: null, reg: [{ v0: 0, v1: c.P.length / 3, S: [...c.S].map(unkey) }] }; }
  const reg = [], gen = []; for (const p of L) { if (!sym) { (p.reg ? reg : gen).push(p); continue; } let lo = Infinity, hi = -Infinity; for (let k = sym.axis; k < p.m.P.length; k += 3) { lo = Math.min(lo, p.m.P[k] - sym.at); hi = Math.max(hi, p.m.P[k] - sym.at); } const e = 0.01 * Math.sqrt(p.a); if (lo < -e && hi > e) gen.push(p); else if (lo + hi > 0) (p.reg ? reg : gen).push(p); }
  const out = []; if (gen.length) { const g = glue(gen.map((p) => p.m)), full = sum(gen.map((p) => p.a)); out.push(await makeCage({ P: g.P, T: g.T }, { count: Math.max(60, Math.round(count * Math.min(1, full / tot + 0.05))), smoothing, sym, exact })); out[0].S.clear(); }
  const want = n ? (p) => Math.max(4, Math.round(n * p.a / tot * (sym ? 2 : 1))) : () => 0, list = []; let o = out.length ? out[0].P.length / 3 : 0; for (const p of reg) { const c = strips(p.reg, want(p), level); list.push({ v0: o, v1: o + c.P.length / 3, S: [...c.S].map(unkey).map(([x, y]) => [x + o, y + o]) }); o += c.P.length / 3; c.S.clear(); out.push(c); }
  return { cage: glue(out), sym, reg: list };
}

// Titěrný díl se přidá k sousedovi, pokud dohromady zůstanou jedním kusem bez děr
export function tidy(m, S, frac = 0.006) {
  const E = edgeMap(m); for (let it = 0; it < 30; it++) { const { id, info } = pieces({ ...m, S }), tot = sum(info.map((p) => p.area)); let hit = false;
    for (const p of [...info].sort((a, b) => a.area - b.area)) { if (p.area > tot * frac) break; for (const [q] of [...p.nb].sort((a, b) => b[1] - a[1])) { const R = new Set(S); for (const k of S) { const L = E.get(k); if (L?.length === 2 && ((id[L[0]] === p.id && id[L[1]] === q) || (id[L[0]] === q && id[L[1]] === p.id))) R.delete(k); } const g = keepFaces({ ...m, S: new Set() }, (f) => id[f] === p.id || id[f] === q), B = boundaryLoops(g), V = B.length === 1 ? (B[0].v[0] === B[0].v[B[0].v.length - 1] ? B[0].v.slice(1) : B[0].v) : []; if (B.length !== 1 || new Set(V).size !== V.length) continue; S = R; hit = true; break; } if (hit) break; } if (!hit) break; }
  return S;
}

// Zkouška nanečisto: díl, který by se musel hodně natahovat nebo by se přeložil přes sebe, se ještě rozpůlí
function ease(c, S, skip, lim = 0.085, sym = null, force = []) {
  // rozpůlení, které by jen ukrojilo drobek, se zkusí na víc kusů a drobky se vrátí; jinak díl zůstane celý
  for (let it = 0; it < 3; it++) {
    const m = { ...c, S, mid: sym }, { id, info } = pieces(m), tot = sum(info.map((p) => p.area)), d = derive(m, m.sharp ? 0.72 : 0.5, 4500), r = layFlat(d.mesh, { scale: 1, foam: 0, bend: false, sym }), bad = new Set(); for (const p of r.pieces) { if (p.f0 === undefined) continue; const q = id[d.par[p.f0]]; if (!skip(d.par[p.f0]) && info[q].area > 0.008 * tot && (p.cross || p.problem || p.stretch > lim)) bad.add(q); }
    if (!it) for (const f of force) bad.add(id[f]); if (!bad.size) break; let more = false; for (const q of bad) { const g = keepFaces({ ...c, S: new Set() }, (f) => id[f] === q), back = []; if (g.T.length < 12) continue; g.map.forEach((x, v) => { if (x >= 0) back[x] = v; }); let cut = null; for (const n of [2, 3, 4]) { const t = tidy(g, new Set(splitPieces(g, n)), 0.02); if (pieces({ ...g, S: t }).info.length > 1) { cut = t; break; } } if (!cut) continue; for (const k of cut) { const [x, y] = unkey(k); S.add(key(back[x], back[y])); more = true; } } if (!more) break;
  } return S;
}

// Hotová maska: díl, který by lezl sám přes sebe, se ještě rozpůlí. faces: po jedné plošce z dílů, o kterých se to už ví
export const mend = (c, sym, faces) => ease(c, new Set(c.S), () => false, 0.2, sym, faces);

// Spoje pro celou kostru. Pravidelné kusy si nechají své pruhy, dokud se jejich síť nezměnila.
// level: -1 jednoduše, 0 podle tvaru, 1 podrobně, 2 nejvíc dílů; n: přesný počet dílů, má přednost
export function propose(c, n, reg = [], level = 0) {
  const E = edgeMap(c), { id, count } = components(c, E), { A } = faceData(c), a = new Float64Array(count), S = new Set(), range = Array.from({ length: count }, () => [Infinity, -1]); id.forEach((q, f) => { a[q] += A[f]; });
  for (let i = 0; i < c.T.length; i++) { const q = range[id[(i / 3) | 0]]; q[0] = Math.min(q[0], c.T[i]); q[1] = Math.max(q[1], c.T[i]); }
  const own = range.map(([x, y]) => reg.find((r) => x >= r.v0 && y < r.v1 && r.S.every(([p, q]) => E.has(key(p, q))))), free = []; own.forEach((r, i) => { if (r) for (const [p, q] of r.S) S.add(key(p, q)); else free.push(i); });
  const left = n ? n - (pieces({ ...c, S }).info.length - free.length) : 0, all = sum(free.map((i) => a[i])) || 1;
  const big = Math.max(...a), whole = sum(a), trim = tidy; for (const i of free) { const m = keepFaces({ ...c, S: new Set() }, (f) => id[f] === i), back = []; m.map.forEach((x, v) => { if (x >= 0) back[x] = v; }); const o = { ref: Math.sqrt(big), most: Math.min(level > 1 ? 70 : 40, Math.max(2, Math.round(a[i] / whole / (level > 1 ? 0.007 : 0.012)))) }; let K = splitPieces(m, n ? Math.max(1, Math.round(left * a[i] / all)) : 0, o); if (!n && level) { const k = pieces({ ...m, S: K }).info.length, w = level < 0 ? Math.max(1, Math.round(k * 0.55)) : Math.round(k * (level > 1 ? 2.8 : 1.7) + 0.5); if (w !== k) K = splitPieces(m, w, o); } for (const k of trim(m, K)) { const [x, y] = unkey(k); S.add(key(back[x], back[y])); } }
  if (free.length) { const set = new Set(free); return tidy({ ...c, S: new Set() }, ease(c, S, (f) => !set.has(id[f]), n || level < 0 ? 0.2 : level > 0 ? 0.06 : 0.085), 0.0025); }
  return S;
}
