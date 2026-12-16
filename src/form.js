// Tvarování obličeje posuvníky na libovolném modelu. Posun je funkce polohy, takže stejně ohne kostru, původní model i přilepené kusy.
// Značky (oko, obočí, nos, ústa, čelist, brada) říkají, kde co na modelu je; míry jsou v mm obličeje širokého 156 mm.
import * as THREE from 'three'; import { MeshBVH } from 'three-mesh-bvh'; import { bbox, boundaryLoops, makeMesh, faceData } from './mesh.js';
const { max, min, abs, hypot, sign, sin, cos, tanh, PI } = Math;
const step = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); }, bump = (q) => (q >= 1 ? 0 : (1 - q * q) ** 2);

export const MARKS = [['brow', 'Obočí'], ['eye', 'Oko'], ['nose', 'Nos'], ['mouth', 'Koutek úst'], ['jaw', 'Čelist'], ['chin', 'Brada']];
// část obličeje: [klíč, název, [[posuvník, název], …]]
export const FORMS = [
  ['cele', 'Celek', [['sirka', 'Šířka'], ['vyska', 'Výška'], ['klin', 'Zúžit dolů'], ['hloubka', 'Do hloubky']]],
  ['celo', 'Čelo', [['vyska', 'Výška'], ['boule', 'Vyklenutí'], ['sirka', 'Šířka'], ['dozadu', 'Sklon dozadu']]],
  ['oboci', 'Obočí', [['vyska', 'Zvednout'], ['ven', 'Vystoupit'], ['mrak', 'Zamračit'], ['vnejsi', 'Vnější konec']]],
  ['oci', 'Oči', [['velikost', 'Velikost'], ['sklon', 'Sklon'], ['roztec', 'Rozteč'], ['hloubka', 'Zapadlost']]],
  ['nos', 'Nos', [['delka', 'Dopředu'], ['dolu', 'Dolů'], ['sirka', 'Šířka'], ['hrb', 'Hrbol']]],
  ['lice', 'Líce', [['kosti', 'Lícní kosti'], ['plnost', 'Plnost tváří'], ['vyska', 'Výška kostí']]],
  ['usta', 'Ústa', [['sirka', 'Šířka'], ['usmev', 'Úsměv'], ['ven', 'Vystoupit'], ['otevrit', 'Otevřít']]],
  ['celist', 'Čelist', [['delka', 'Protáhnout'], ['sirka', 'Šířka'], ['vpred', 'Předkus'], ['roh', 'Hranatost']]],
  ['brada', 'Brada', [['delka', 'Délka'], ['vpred', 'Dopředu'], ['sirka', 'Šířka'], ['dulek', 'Důlek']]],
];

// m: značky { eye: [x, y, z], … } v souřadnicích sítě, mid: poloha osy souměrnosti, v: { část: { posuvník: -1 až 1 } }
export function faceField(m, mid, v) {
  const k = max(1e-6, (m.nose[1] - m.chin[1]) / 95), S = (a, b) => v[a]?.[b] || 0, K = {}; for (const n in m) K[n] = [abs(m[n][0] - mid) / k, m[n][1] / k, m[n][2] / k]; const { brow: B, eye: E, nose: N, mouth: M, jaw: J, chin: C } = K, front = max(B[2], E[2], C[2] - 10, M[2] - 20);
  const lowY = (y) => step((M[1] + 10 - y) / max(8, M[1] - C[1] - 8));
  return (px, py, pz) => {
    const sd = px < mid ? -1 : 1, x = abs(px - mid) / k, y = py / k, z = pz / k, q = (cx, cy, rx, ry) => bump(hypot((x - cx) / rx, (y - cy) / ry)), near = step((z - front + 150) / 90); let dx = 0, dy = 0, dz = 0, w, t;
    // celek
    dx += 0.22 * x * S('cele', 'sirka'); dy += 0.2 * (y - E[1]) * S('cele', 'vyska'); dx -= 0.3 * x * S('cele', 'klin') * max(-1, min(1, (E[1] - y) / 110)); dz += 0.25 * (z - E[2] + 40) * S('cele', 'hloubka');
    // čelo
    t = step((y - B[1] - 4) / 62); dy += 34 * S('celo', 'vyska') * t; dx += 0.22 * x * S('celo', 'sirka') * t; dz -= 46 * S('celo', 'dozadu') * t * near; dz += 20 * S('celo', 'boule') * q(0, B[1] + 42, 84, 48) * near;
    // obočí: pás přes celou šířku
    t = y > B[1] ? (y - B[1]) / 30 : (B[1] - y) / max(10, B[1] - E[1] + 4); w = bump(t) * near; { const u = min(1, x / 72); dy += w * (15 * S('oboci', 'vyska') + 17 * S('oboci', 'mrak') * (u - 0.42) + 18 * S('oboci', 'vnejsi') * step((x - 30) / 40)); dz += w * (17 * S('oboci', 'ven') * (1 - 0.35 * u)); dx += w * 7 * S('oboci', 'ven') * u; }
    // oči
    w = q(E[0], E[1], 40, 34); if (w) { const ux = x - E[0], uy = y - E[1], s = 0.42 * S('oci', 'velikost'), a = 20 * PI / 180 * S('oci', 'sklon'), c = cos(a), n = sin(a); dx += w * (ux * (1 + s) * c - uy * (1 + s) * n - ux + 8 * S('oci', 'roztec')); dy += w * (ux * (1 + s) * n + uy * (1 + s) * c - uy); dz -= w * 13 * S('oci', 'hloubka'); }
    // nos: špička nejvíc, kořen se nehne
    w = q(0, N[1], 28, 32) * near; dz += 26 * S('nos', 'delka') * w; w = q(0, N[1] - 2, 30, 36) * near; dy -= 20 * S('nos', 'dolu') * w; w = q(0, N[1] - 2, 38, 36) * near; dx += 0.55 * x * S('nos', 'sirka') * w; w = q(0, N[1] + 0.55 * (E[1] - N[1]) + 6, 17, 22) * near; dz += 13 * S('nos', 'hrb') * w; dy += 3 * S('nos', 'hrb') * w;
    // líce
    w = q(E[0] + 20, E[1] - 20, 42, 28) * near; dx += 13 * S('lice', 'kosti') * w; dz += 11 * S('lice', 'kosti') * w; dy += 12 * S('lice', 'vyska') * w; w = q(M[0] + 22, M[1] + 12, 42, 38) * near; dx += 12 * S('lice', 'plnost') * w; dz += 12 * S('lice', 'plnost') * w;
    // ústa
    w = q(0, M[1], M[0] + 26, 27) * near; dx += 0.4 * x * S('usta', 'sirka') * w; dy += 22 * S('usta', 'usmev') * w * (min(1.2, (x / max(8, M[0])) ** 2) - 0.3); dz += 16 * S('usta', 'ven') * w; dy += 11 * S('usta', 'otevrit') * w * tanh((y - M[1]) / 5);
    // čelist: všechno pod ústy
    t = lowY(y); w = t * near; dy -= 40 * S('celist', 'delka') * w; dz += 26 * S('celist', 'vpred') * w * step((z - J[2] + 60) / 60); dx += 0.32 * x * S('celist', 'sirka') * step((N[1] - y) / max(10, N[1] - J[1])) * near; w = q(J[0], J[1], 40, 38) * near; dx += 13 * S('celist', 'roh') * w; dy -= 8 * S('celist', 'roh') * w;
    // brada
    w = q(0, C[1] + 4, 42, 36) * near; dy -= 34 * S('brada', 'delka') * w; dz += 24 * S('brada', 'vpred') * w; dx += 0.7 * x * S('brada', 'sirka') * w; dz -= 9 * S('brada', 'dulek') * q(0, C[1] + 8, 11, 18) * near; dx *= step(x / 6);
    return [sd * dx * k, dy * k, dz * k];
  };
}
export const warp = (P, f, W = null) => { const Q = Float64Array.from(P); for (let i = 0; i < P.length; i += 3) { const w = W ? W[i / 3] : 1; if (!w) continue; const d = f(P[i], P[i + 1], P[i + 2], i / 3); for (let a = 0; a < 3; a++) Q[i + a] += w * d[a]; } return Q; };

// Odhad, kde jsou na modelu oči, nos a brada. Model má být otočený čelem dopředu (+Z). P, T: celý model, i s druhou půlkou
export function guessFace(P, T, mid = null) {
  const b = bbox(P), m = mid ?? b.mid[0], H = b.size[1], W = b.size[0], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(T), 1)); const bvh = new MeshBVH(g, { indirect: true }), ray = new THREE.Ray(), far = b.hi[2] + H;
  const at = (x, y) => { ray.origin.set(x, y, far); ray.direction.set(0, 0, -1); const h = bvh.raycastFirst(ray, THREE.DoubleSide); return h ? h.point.z : null; }, put = (x, y) => { for (const r of [0, 0.02, -0.02, 0.05, -0.05, 0.09]) for (const s of [0, 1, -1]) { const z = at(x + s * r * W, y + r * H); if (z !== null) return [x, y, z]; } return [x, y, b.mid[2]]; };
  // profil uprostřed: nos je nejvíc vpředu ve střední části, brada dole, kde profil končí
  const L = []; for (let i = 0; i <= 80; i++) { const y = b.lo[1] + H * i / 80; let z = null; for (const u of [0.004, 0.02, 0.05]) z ??= at(m + u * W, y); if (z !== null) L.push([y, z]); } if (L.length < 8) return null; const y0 = L[0][0], y1 = L[L.length - 1][0], h = y1 - y0, tilt = (L[L.length - 1][1] - L[0][1]) / h; let nose = null; for (const [y, z] of L) { const t = (y - y0) / h; if (t < 0.28 || t > 0.72) continue; const s = z - 0.25 * tilt * (y - y0) - 0.12 * h * abs(t - 0.46); if (!nose || s > nose[2]) nose = [y, z, s]; } nose ||= L[L.length >> 1];
  const D = max(0.12 * h, 0.94 * (nose[0] - y0)), u = D / 95; let eye = [m + min(35 * u, 0.24 * W), min(nose[0] + 25 * u, y1 - 0.2 * h)];
  // skutečné otvory pro oči mají přednost před odhadem
  { let best = null; for (const l of boundaryLoops(makeMesh(P, T))) { const V = l.v, c = [0, 0, 0]; let w = 0; for (const v of V) for (let d = 0; d < 3; d++) c[d] += P[3 * v + d] / V.length; for (const v of V) w = max(w, abs(P[3 * v] - c[0])); const off = abs(c[0] - m); if (off < 0.06 * W || off > 0.42 * W || w > 0.2 * W || w < 0.02 * W || c[1] < nose[0] - 0.1 * h || c[2] < b.mid[2] - 0.2 * b.size[2]) continue; if (!best || w > best[2]) best = [m + off, c[1], w]; } if (best) eye = best; }
  const e = eye[1], n = nose[0], bot = y0 + 0.03 * h, r = { eye: put(eye[0], e), brow: put(eye[0] + 0.04 * W, min(y1, e + max(0.07 * h, 0.9 * (e - n)))), nose: [m, n, nose[1]], mouth: put(m + 0.17 * W, n - 0.4 * (n - bot)), chin: put(m, bot), jaw: put(m + 0.38 * W, n - 0.66 * (n - bot)) }; r.chin[0] = m; return r;
}

// Úpravy vybrané části nebo celého objektu
export const PART = [['velikost', 'Velikost'], ['nafouknout', 'Nafouknout'], ['x', 'Do šířky'], ['y', 'Do výšky'], ['z', 'Do hloubky'], ['nahore', 'Zúžit nahoře'], ['dole', 'Zúžit dole'], ['ohnout', 'Ohnout dopředu'], ['bok', 'Ohnout do strany'], ['krut', 'Zkroutit']];
// V: vybrané body, N: normály (funkce bodu), mid: osa souměrnosti nebo null (pak se výběr drží svého středu)
export function partField(P, V, v, { mid = null, N = null } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of V) for (let d = 0; d < 3; d++) { lo[d] = min(lo[d], P[3 * i + d]); hi[d] = max(hi[d], P[3 * i + d]); } const c = [0, 1, 2].map((d) => (lo[d] + hi[d]) / 2), s = [0, 1, 2].map((d) => max(1e-6, hi[d] - lo[d])); if (mid !== null && abs(lo[0] - mid) < 1e-3 * hypot(...s)) c[0] = mid; const R = hypot(...s) / 2, g = (k) => v[k] || 0, e = (x, a) => Math.exp(a * x);
  return (px, py, pz, i) => {
    const t = max(0, min(1, (py - lo[1]) / s[1])), all = e(g('velikost'), 0.8) * 1; let x = (px - c[0]) * all * e(g('x'), 0.75), y = (py - c[1]) * all * e(g('y'), 0.75), z = (pz - c[2]) * all * e(g('z'), 0.75); const up = 1 - 0.8 * max(-1, g('nahore')) * t * (g('nahore') < 0 ? 0.8 : 1), dn = 1 - 0.8 * g('dole') * (1 - t); x *= up * dn; z *= up * dn;
    if (g('krut')) { const a = g('krut') * PI * 0.6 * (t - 0.5), C = cos(a), S = sin(a); [x, z] = [x * C + z * S, -x * S + z * C]; } const h = y + s[1] / 2; z += g('ohnout') * 0.9 * h * h / s[1]; x += g('bok') * 0.9 * h * h / s[1];
    const n = N && g('nafouknout') ? N(i) : null, q = 0.28 * R * g('nafouknout'); return [c[0] + x - px + (n ? n[0] * q : 0), c[1] + y - py + (n ? n[1] * q : 0), c[2] + z - pz + (n ? n[2] * q : 0)];
  };
}

// --- maska z plného objektu ---------------------------------------------------
export const EYES = [['mandle', 'Mandle'], ['kolo', 'Kulaté'], ['hrana', 'Hranaté'], ['skvira', 'Škvíry'], ['', 'Žádné']];
export const MASK0 = { hloubka: 0, naklon: 0, spodek: 0, vrch: 0, oci: 'mandle', vel: 0, rozt: 0, vys: 0, skl: 0, usta: false, uv: 0, us: 0 };
// Obrys očí a úst v pohledu zepředu, v podílech šířky objektu; používá se na řez i na náhled
export function openings(box, mid, p) {
  const W = box.size[0], H = box.size[1], cy = box.lo[1] + H * (0.56 + 0.16 * p.vys), cx = W * (0.205 + 0.07 * p.rozt), out = [], N = 28, s = 1 + 0.55 * p.vel, a0 = (6 + 22 * p.skl) * PI / 180, shape = { mandle: (t) => [0.125 * cos(t), 0.062 * sign(sin(t)) * abs(sin(t)) ** 1.25 + 0.012 * cos(t)], kolo: (t) => [0.098 * cos(t), 0.098 * sin(t)], hrana: (t) => { const c = cos(t), n = sin(t), k = 1 / max(abs(c), abs(n)); return [0.12 * c * k, 0.062 * n * k]; }, skvira: (t) => [0.135 * cos(t), 0.026 * sin(t)] }[p.oci];
  if (shape) for (const sd of [1, -1]) out.push(Array.from({ length: N }, (_, i) => { const [x, y] = shape(2 * PI * (i + 0.5) / N), X = x * cos(a0) - y * sin(a0), Y = x * sin(a0) + y * cos(a0); return [mid + sd * (cx + s * W * X), cy + s * W * Y]; }));
  if (p.usta) { const uy = box.lo[1] + H * (0.27 + 0.14 * p.uv), us = 1 + 0.6 * p.us; out.push(Array.from({ length: N }, (_, i) => { const t = 2 * PI * (i + 0.5) / N; return [mid + 0.19 * W * us * cos(t), uy + 0.055 * W * us * sin(t) + 0.02 * W * cos(t) ** 2]; })); } return out;
}
const inPoly = (Q, x, y) => { let c = false, d = Infinity; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const a = Q[i], b = Q[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; const ux = b[0] - a[0], uy = b[1] - a[1], t = max(0, min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1))); d = min(d, hypot(a[0] + t * ux - x, a[1] + t * uy - y)); } return c ? -d : d; };
// Řezy pro trim(): funkce polohy, záporná část se ubere. Zadek, spodek, vršek a otvory.
export function maskCutsOf(box, mid, p) {
  const { lo, size: s } = box, zc = lo[2] + s[2] * (0.46 - 0.34 * p.hloubka), tl = 0.5 * p.naklon, ym = lo[1] + s[1] / 2, L = [(x, y, z) => z - zc - tl * (y - ym)];
  if (p.spodek > 0) L.push((x, y) => y - lo[1] - 0.45 * s[1] * p.spodek); if (p.vrch > 0) L.push((x, y) => lo[1] + s[1] * (1 - 0.45 * p.vrch) - y); for (const Q of openings(box, mid, p)) L.push((x, y) => inPoly(Q, x, y)); return L;
}
// Objekt je plný (uzavřený), takže z něj masku teprve vyříznout
export const solid = (P, T) => { const m = makeMesh(P, T), b = bbox(P), L = boundaryLoops(m); void faceData; return !L.some((l) => l.len > 0.9 * b.size[0]); };
// Hloubka povrchu při pohledu zepředu
export function frontOf(P, T) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(T), 1)); const bvh = new MeshBVH(g, { indirect: true }), ray = new THREE.Ray(), far = bbox(P).hi[2] + 100; return (x, y) => { ray.origin.set(x, y, far); ray.direction.set(0, 0, -1); return bvh.raycastFirst(ray, THREE.DoubleSide)?.point.z ?? null; }; }
// Posun kostry přenesený na hustý model: každý bod se sveze s nejbližším místem kostry
export function carry(cage, P1, src, sym) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(cage.P), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(cage.T), 1)); const bvh = new MeshBVH(g, { indirect: true }), p = new THREE.Vector3(), r = {}, A = [0, 1, 2].map(() => new THREE.Vector3()), bc = new THREE.Vector3(), Q = Float64Array.from(src);
  for (let i = 0; i < src.length; i += 3) { p.set(src[i], src[i + 1], src[i + 2]); const f = sym && src[i + sym.axis] < sym.at ? -1 : 1; if (f < 0) p.setComponent(sym.axis, 2 * sym.at - src[i + sym.axis]); const h = bvh.closestPointToPoint(p, r); if (!h) continue; const t = 3 * h.faceIndex; for (let j = 0; j < 3; j++) A[j].fromArray(cage.P, 3 * cage.T[t + j]); THREE.Triangle.getBarycoord(h.point, ...A, bc); const w = [bc.x, bc.y, bc.z]; for (let d = 0; d < 3; d++) { let m = 0; for (let j = 0; j < 3; j++) { const v = 3 * cage.T[t + j] + d; m += w[j] * (P1[v] - cage.P[v]); } Q[i + d] += sym && d === sym.axis ? f * m : m; } } return Q;
}
