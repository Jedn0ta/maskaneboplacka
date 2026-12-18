// Ručně stavěné sítě z rovných ploch. Kreslí se pravá půlka, levá je zrcadlo. Body mají jména, plošky jsou vypsané jmény.
const { hypot, sin, cos, PI } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((x) => x / l); };
// body: 'jméno x y z, …', plošky: 'a b c d, …'
export const pts = (s) => Object.fromEntries(s.trim().split(/\s*,\s*/).map((q) => { const [n, ...v] = q.trim().split(/\s+/); return [n, v.map(Number)]; }));
export const faces = (s) => s.trim().split(/\s*,\s*/).map((q) => q.trim().split(/\s+/));
export class Half {
  constructor(p, f, e = []) { this.p = p; this.f = f; this.e = e; }
  copy() { return new Half(Object.fromEntries(Object.entries(this.p).map(([k, v]) => [k, v.slice()])), this.f.map((x) => x.slice()), this.e.slice()); }
  // spoje po jménech bodů; level: -1 vždycky, 0 od střední složitosti, 1 jen podrobně
  seam(level, s) { for (const c of faces(s)) for (let i = 1; i < c.length; i++) this.e.push([c[i - 1], c[i], level]); return this; }
  unseam(s) { for (const c of faces(s)) for (let i = 1; i < c.length; i++) this.e = this.e.filter(([a, b]) => !((a === c[i - 1] && b === c[i]) || (b === c[i - 1] && a === c[i]))); return this; }
  set(s) { Object.assign(this.p, pts(s)); return this; }
  by(s) { for (const [k, v] of Object.entries(pts(s))) { if (!this.p[k]) throw new Error('bod ' + k); this.p[k] = this.p[k].map((x, d) => x + v[d]); } return this; }
  // celé pásmo najednou: fn dostane bod a vrátí nový
  map(fn) { for (const k in this.p) { const v = this.p[k], q = fn(...v, k); this.p[k] = v[0] === 0 ? [0, q[1], q[2]] : q; } return this; }
  scale(x, y = x, z = x) { return this.map((a, b, c) => [a * x, b * y, c * z]); }
  drop(s) { const D = new Set(faces(s).map((f) => f.join(' '))); this.f = this.f.filter((f) => !D.delete(f.join(' '))); if (D.size) throw new Error('ploška ' + [...D]); return this; }
  // nechá jen plošky, které projdou
  only(fn) { this.f = this.f.filter((f) => fn(f, f.map((k) => this.p[k]))); return this; }
  // vyhodí plošky, které obsahují některý z bodů
  without(s) { const D = new Set(s.trim().split(/\s+/)); return this.only((f) => !f.some((k) => D.has(k))); }
  // vyřízne do plošky otvor: size je podíl velikosti, [u, v] posun k první hraně a ke straně; moc malý otvor se vynechá
  hole(s, size = 0.5, [u, v] = [0, 0], least = 70) {
    const F = faces(s)[0], i = this.f.findIndex((f) => f.join(' ') === F.join(' ')); if (i < 0) return this; const q = F.map((k) => this.p[k]), n = F.length, c = [0, 1, 2].map((d) => q.reduce((t, x) => t + x[d], 0) / n), cr = cross(sub(q[2], q[0]), sub(q[n - 1], q[1])); if (hypot(...cr) / 2 * size * size * 1.3 < least * 0.35 || hypot(...cr) / 2 < least) return this;
    const e1 = [0, 1, 2].map((d) => (q[0][d] + q[1][d]) / 2 - c[d]), e2 = [0, 1, 2].map((d) => (q[1][d] + q[2][d]) / 2 - c[d]), m = c.map((x, d) => x + u * e1[d] + v * e2[d]), N = F.map((k) => 'o_' + k); F.forEach((k, j) => { this.p[N[j]] = q[j].map((x, d) => m[d] + size * (x - c[d])); }); this.f.splice(i, 1, ...F.map((k, j) => [k, F[(j + 1) % n], N[(j + 1) % n], N[j]])); return this;
  }
  add(s, p) { if (p) this.set(p); this.f.push(...faces(s)); return this; }
  mesh(mirror = true) {
    const P = [], T = [], id = new Map(), get = (k, m) => { const v = this.p[k]; if (!v) throw new Error('bod ' + k); const q = m && v[0] !== 0 ? k + "'" : k; let i = id.get(q); if (i === undefined) { i = P.length / 3; id.set(q, i); P.push(m ? -v[0] : v[0], v[1], v[2]); } return i; };
    for (const m of mirror ? [0, 1] : [0]) for (const f of this.f) { const V = f.map((k) => get(k, m)), t = V.length === 4 ? quad(V.map((i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]])) : V.slice(2).map((_, i) => [0, i + 1, i + 2]); for (const [a, b, c] of t) { const q = [V[a], V[b], V[c]]; if (new Set(q).size === 3) T.push(...(m ? [q[0], q[2], q[1]] : q)); } }
    const E = [], has = new Set(); for (let i = 0; i < T.length; i++) has.add(T[i] + ',' + T[i % 3 === 2 ? i - 2 : i + 1]); for (const m of mirror ? [0, 1] : [0]) for (const [a, b, l] of this.e) { const i = id.get(m && this.p[a]?.[0] ? a + "'" : a), j = id.get(m && this.p[b]?.[0] ? b + "'" : b); if (i !== undefined && j !== undefined && (has.has(i + ',' + j) || has.has(j + ',' + i))) E.push([i, j, l]); }
    return { P, T, E, half: this, round: this.round };
  }
}
// čtyřúhelník se přelomí podle kratší úhlopříčky
const quad = (q) => (hypot(...sub(q[0], q[2])) <= hypot(...sub(q[1], q[3])) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]);
const merge = (L) => { const P = [], T = [], E = [], pin = []; for (const m of L) { const o = P.length / 3; for (const v of m.pin || []) pin.push(v + o); for (const x of m.P) P.push(x); for (const v of m.T) T.push(v + o); for (const [a, b, l] of m.E || []) E.push([a + o, b + o, l]); } return { P, T, E, pin, foot: L[0]?.foot }; };
export const mirrored = (m) => ({ ...merge([m, { P: m.P.map((x, i) => (i % 3 ? x : -x)), T: m.T.map((_, i) => m.T[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1]), E: m.E, pin: m.pin }]), two: true });
// plášť přes prstence bodů; tip: špička nahoře
// root: o kolik se patka prodlouží dovnitř hlavy, kde se pak sama uřízne na povrchu
export const rings = (R, tip = null, { root = 14, lines = null, miter = [] } = {}) => { const open = false, mid = (r) => [0, 1, 2].map((d) => r.reduce((s, p) => s + p[d], 0) / r.length); if (root) { const u = unit(sub(mid(R[0]), R[1] ? mid(R[1]) : tip)); R = [R[0].map((p) => p.map((x, d) => x + root * u[d])), ...R]; } const foot = { n: R[0].length, at: mid(R[root ? 1 : 0] || R[0]) }, P = [], T = [], n = R[0].length; for (const r of R) for (const p of r) P.push(...p); for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < (open ? n - 1 : n); i++) { const a = j * n + i, b = j * n + (i + 1) % n, V = [a, b, b + n, a + n]; for (const t of quad(V.map((v) => P.slice(3 * v, 3 * v + 3)))) T.push(...t.map((k) => V[k])); } if (tip) { const o = P.length / 3; P.push(...tip); for (let i = 0; i < (open ? n - 1 : n); i++) T.push((R.length - 1) * n + i, (R.length - 1) * n + (i + 1) % n, o); } if (!tip) for (let i = 1; i + 1 < n; i++) T.push((R.length - 1) * n, (R.length - 1) * n + i, (R.length - 1) * n + i + 1);
  // spoje po délce: lines = [[sloupec, složitost], …], bez tip i kolem víčka
  // miter: prstence, kde se trubka rozřízne napříč a slepí do úhlu (jinak by se zahnutý roh narovnal)
  const E = []; for (const j of miter) for (let i = 0; i < n; i++) E.push([(j + (root ? 1 : 0)) * n + i, (j + (root ? 1 : 0)) * n + (i + 1) % n, -1]); for (const [i, l] of lines || Array.from({ length: n }, (_, i) => [i, i % 2 ? (n > 4 ? 1 : 0) : -1])) { for (let j = 0; j + 1 < R.length; j++) E.push([j * n + i, (j + 1) * n + i, l]); if (tip) E.push([(R.length - 1) * n + i, P.length / 3 - 1, l]); } if (!tip) for (let i = 0; i < n; i++) E.push([(R.length - 1) * n + i, (R.length - 1) * n + (i + 1) % n, -1]); return { P, T, E, foot }; };
// roh: lomená čára [x, y, z, poloměr], poslední bod je špička; n stěn, flat zploštění, turn pootočení hran
// silně zahnutý roh se napříč rozřízne v nejostřejším ohybu, jinak by pruh po vnější straně musel natáhnout pěnu
const bends = (K) => { const d = (j) => unit(sub(K[j + 1], K[j])), A = []; for (let j = 1; j + 1 < K.length; j++) { const u = d(j - 1), v = d(j); A.push([Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))), j]); } const all = A.reduce((s, a) => s + a[0], 0), out = []; if (all < 0.9 || K.length < 4) return out; const k = Math.min(all > 2.6 ? 2 : 1, A.length); for (const [, j] of A.filter((a) => a[1] > 0 && a[1] < K.length - 2).sort((a, b) => b[0] - a[0]).slice(0, k)) out.push(j); return out.sort((a, b) => a - b); };
export const horn = (K, { n = 5, turn = 0, flat = 1, up = [0, 0, 1], lines = null, miter = bends(K) } = {}) => {
  const R = []; let h = up; for (let j = 0; j + 1 < K.length; j++) { const a = K[Math.max(0, j - 1)], b = K[j + 1], u = unit(sub(b, a)), d = h[0] * u[0] + h[1] * u[1] + h[2] * u[2]; h = unit(h.map((x, i) => x - d * u[i])); const v = cross(u, h); R.push(Array.from({ length: n }, (_, i) => { const t = turn * PI / 180 + 2 * PI * i / n; return [0, 1, 2].map((k) => K[j][k] + K[j][3] * (cos(t) * h[k] + flat * sin(t) * v[k])); })); } return rings(R, K[K.length - 1].slice(0, 3), { lines, miter });
};
// ucho: prstence [vnitřní kraj, prohnutý střed, vnější kraj, hřbet] a špička
export const ear = (R, tip, miter = []) => rings(R.map((s) => Object.values(pts(s))), tip, { miter, lines: [[0, -1], [1, 0], [2, -1], [3, 1]] });
// bambule z pěny: pruh stočený dokola a dvě rovná víčka (jedno dopředu), koule by se z rovné pěny složit nedala
export const bead = (c, r, n = 12, m = 3) => { const R = []; for (let j = 1; j < m; j++) { const a = PI * j / m; R.push(Array.from({ length: n }, (_, i) => { const b = 2 * PI * i / n; return [c[0] + r * sin(a) * cos(b), c[1] - r * sin(a) * sin(b), c[2] - r * cos(a)]; })); } const P = R.flat(2), T = [], o = P.length / 3; P.push(c[0], c[1], R[0][0][2], c[0], c[1], R[m - 2][0][2]); for (let j = 0; j + 2 < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; T.push(a, b + n, b, a, a + n, b + n); } for (let i = 0; i < n; i++) { T.push(i, (i + 1) % n, o); T.push((m - 2) * n + (i + 1) % n, (m - 2) * n + i, o + 1); }
  const E = []; for (let j = 0; j + 1 < m; j++) { for (let i = 0; i < n; i++) E.push([j * n + i, j * n + (i + 1) % n, -1]); if (j + 2 < m) E.push([j * n, (j + 1) * n, -1]); } return { P, T, E, foot: { n, at: [c[0], c[1], c[2]] } }; };
// otočné těleso po řadách: řada = [výška, poloměr do stran, dopředu, dozadu, posun z]; body se jmenují písmenem řady a číslem sloupce od čela dozadu
export const bowl = (rows, angles = [0, 22, 45, 68, 90, 120, 150, 180]) => { const p = {}, f = [], L = 'abcdefghijklmn'; rows.forEach(([y, x, front, back = front, z = 0], j) => angles.forEach((a, i) => { const s = sin(a * PI / 180), c = cos(a * PI / 180); p[L[j] + i] = x < 1 ? [0, y, z] : [i === 0 || i === angles.length - 1 ? 0 : x * s, y, z + (c > 0 ? front : back) * c]; })); for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < angles.length; i++) f.push(rows[j][1] < 1 ? [L[j] + '0', L[j + 1] + (i + 1), L[j + 1] + i] : [L[j] + i, L[j] + (i + 1), L[j + 1] + (i + 1), L[j + 1] + i]); if (rows[0][1] < 1) for (let i = 1; i < angles.length; i++) delete p['a' + i]; return new Half(p, f); };
export const joined = merge;
// Z hrubé kostry udělá hladký povrch: plochy se vyklenou do oblouku, hrany ostřejší než deg zůstanou ostré (Loopovo dělení s ostrými hranami).
// E: spoje [a, b, složitost]. Když je tvar má, je ostrý jen v nich (a v hranách nad deg), jinak se ohýbá. Vrátí hustý povrch a kostru po prvním dělení.
// spoj s menším úhlem není hrana: dva kolmo říznuté díly na sebe plynule navážou (klíny na čele)
const FLOW = Math.cos(17 * Math.PI / 180);
export function smoothed({ P, T, E: lines = [], pin: fast = [], round = false }, { deg = 50, levels = 3, level = 0 } = {}) {
  const key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a), at = (v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]]; P = [...P]; T = [...T]; let seams = new Set(lines.filter((l) => l[2] <= level).map(([a, b]) => key(a, b))), cage = null; const designed = seams.size > 0;
  const nor = (f) => unit(cross(sub(at(T[3 * f + 1]), at(T[3 * f])), sub(at(T[3 * f + 2]), at(T[3 * f])))); let E = new Map(), sharp = new Set(), pin = new Set(fast); const edgeV = new Map(); const edges = () => { E = new Map(); for (let i = 0; i < T.length; i++) { const k = key(T[i], T[i % 3 === 2 ? i - 2 : i + 1]), L = E.get(k); if (L) L.push((i / 3) | 0); else E.set(k, [(i / 3) | 0]); } };
  const same = (f, g, k) => { const a = Math.floor(k / 1e6), b = k % 1e6, w = (h) => { for (let j = 0; j < 3; j++) if (T[3 * h + j] === a) return T[3 * h + (j + 1) % 3] === b; }; return w(f) !== w(g) ? 1 : -1; };
  edges(); const lim = cos((designed ? Math.max(deg, 78) : deg) * PI / 180); for (const [k, L] of E) if (L.length !== 2) sharp.add(k); else { const a = nor(L[0]), b = nor(L[1]); if (same(L[0], L[1], k) * (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) < (seams.has(k) ? FLOW : lim)) sharp.add(k); }
  // špičky a rohy okraje se nehýbou
  { const ang = new Map(), S = new Map(); for (let i = 0; i < T.length; i++) { const f = i - i % 3, v = T[i], a = unit(sub(at(T[f + (i + 1) % 3]), at(v))), b = unit(sub(at(T[f + (i + 2) % 3]), at(v))); ang.set(v, (ang.get(v) || 0) + Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])))); } for (const k of sharp) for (const [v, w] of [[Math.floor(k / 1e6), k % 1e6], [k % 1e6, Math.floor(k / 1e6)]]) (S.get(v) || S.set(v, []).get(v)).push(w);
    const rim = new Set(); for (const [k, L] of E) if (L.length !== 2) { rim.add(Math.floor(k / 1e6)); rim.add(k % 1e6); } for (const [v, a] of ang) { const N = S.get(v) || []; if (!rim.has(v) && a < 3.6) pin.add(v); else if (N.length > 2) { const B = round && rim.has(v) ? N.filter((w) => E.get(key(v, w))?.length !== 2) : []; if (B.length === 2) { const x = unit(sub(at(B[0]), at(v))), y = unit(sub(at(B[1]), at(v))); if (x[0] * y[0] + x[1] * y[1] + x[2] * y[2] < -0.5) { edgeV.set(v, B); continue; } } pin.add(v); } else if (N.length === 2) { const x = unit(sub(at(N[0]), at(v))), y = unit(sub(at(N[1]), at(v))); if (x[0] * y[0] + x[1] * y[1] + x[2] * y[2] > -0.62) pin.add(v); } } }
  for (let it = 0; it < levels; it++) {
    edges(); const n = P.length / 3, Q = P.slice(), mid = new Map(), nb = Array.from({ length: n }, () => new Set()), cr = Array.from({ length: n }, () => []); for (const k of E.keys()) { const a = Math.floor(k / 1e6), b = k % 1e6; nb[a].add(b); nb[b].add(a); if (sharp.has(k)) { cr[a].push(b); cr[b].push(a); } }
    for (const [k, L] of E) { const a = Math.floor(k / 1e6), b = k % 1e6, A = at(a), B = at(b); let p = A.map((x, d) => (x + B[d]) / 2); if (!sharp.has(k)) { const o = L.map((f) => at([0, 1, 2].map((j) => T[3 * f + j]).find((v) => v !== a && v !== b))); p = A.map((x, d) => 0.375 * (x + B[d]) + 0.125 * (o[0][d] + o[1][d])); } mid.set(k, Q.length / 3); Q.push(...p); }
    for (let v = 0; v < n; v++) { if (pin.has(v)) continue; const A = at(v); let p; if (edgeV.has(v)) { const B = cr[v].filter((w) => E.get(key(v, w))?.length !== 2); if (B.length !== 2) continue; const x = at(B[0]), y = at(B[1]); p = A.map((q, d) => 0.75 * q + 0.125 * (x[d] + y[d])); } else if (cr[v].length === 2) { const x = at(cr[v][0]), y = at(cr[v][1]); p = A.map((q, d) => 0.75 * q + 0.125 * (x[d] + y[d])); } else if (cr[v].length > 2) continue; else { const N = [...nb[v]], m = N.length; if (m < 3) continue; const w = m === 3 ? 3 / 16 : 3 / (8 * m); p = A.map((q, d) => (1 - m * w) * q + w * N.reduce((s, u) => s + P[3 * u + d], 0)); } for (let d = 0; d < 3; d++) Q[3 * v + d] = p[d]; }
    const R = [], next = new Set(); for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [T[i], T[i + 1], T[i + 2]], x = mid.get(key(a, b)), y = mid.get(key(b, c)), z = mid.get(key(c, a)); R.push(a, x, z, x, b, y, z, y, c, x, y, z); } for (const k of sharp) { const m = mid.get(k); next.add(key(Math.floor(k / 1e6), m)); next.add(key(m, k % 1e6)); } const more = new Set(); for (const k of seams) { const m = mid.get(k); if (m === undefined) continue; more.add(key(Math.floor(k / 1e6), m)); more.add(key(m, k % 1e6)); } P = Q; T = R; sharp = next; seams = more; if (!it) cage = { n: Q.length, T: R, S: [...seams], H: [...sharp] };
  }
  const un = (k) => [Math.floor(k / 1e6), k % 1e6]; return { P, T, cage: { P: P.slice(0, cage.n), T: cage.T, S: cage.S.map(un), H: cage.H.map(un) } };
}
