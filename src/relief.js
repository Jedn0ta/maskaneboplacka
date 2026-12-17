// Reliéf tváří podle toho, jak se maska z pěny opravdu staví: tvář je z pásů, které se lomí v lícní hraně a končí na svislém bočním dílu.
// Pěna drží tvar jen ve spoji dvou dílů pod úhlem. Rovný plát přes celou tvář by se po slepení narovnal.
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), mix = (a, b, t) => a.map((x, i) => x + t * (b[i] - x));
// O kolik hrana K vystupuje nad spojnici U–G; ven je od osy hlavy. Když málo, posune se ven.
function ridge(p, k, U, G, deg, most) {
  const K = p[k], c = sub(G, U), L2 = dot(c, c) || 1, t = Math.max(0, Math.min(1, dot(sub(K, U), c) / L2)), foot = mix(U, G, t), out = [K[0], 0, K[2] + 25], cl = Math.sqrt(L2), a = dot(out, c) / L2, n = out.map((x, i) => x - a * c[i]), l = len(n) || 1, s = dot(sub(K, foot), n) / l;
  // výška trojúhelníku, který má u K vnější úhel deg
  const h = cl * Math.max(0.12, t) * Math.max(0.12, 1 - t) * Math.tan(deg * Math.PI / 180), add = Math.max(0, Math.min(most, h - s)); if (add > 0.05) p[k] = K.map((x, i) => x + add * n[i] / l); return add;
}
// Zvíře: pod okem tři pásy od čenichu šikmo dozadu. Lícní hrana (k) vystoupí, střed tváře (c) jde dolů a spodek (g) se zatáhne dovnitř.
function cheekZ(h) {
  const p = h.p, CH = ['v0 k1 g1 w0', 'k1 k2 g2 g1', 'k2 k3 g3 g2'], F = new Set(h.f.map((f) => f.join(' '))); if (!CH.every((f) => F.has(f)) || p.c1) return false;
  const closed = h.f.some((f) => f.includes('g2') && f.some((k) => k === 'x2' || k === 'x3') && f.includes('g3')) || (p.x0 && p.x3), out = (q) => { const n = [q[0], 0, q[2] + 25], l = len(n) || 1; return n.map((x) => x / l); }, tuck = closed ? 0.5 : 1;
  // lícní hrana stoupá dozadu ke spánku
  p.k2 = mix(p.k2, p.eo, 0.14); p.k3 = mix(p.k3, p.b4, 0.28); if (!closed && p.k3[2] < 12) p.k3[2] += 4;
  const C = { c1: ['k1', 'g1', 0.46], c2: ['k2', 'g2', 0.5], c3: ['k3', 'g3', 0.52] };
  // spodní okraj: vzadu výš a víc dopředu, ať maska nekončí rohem krabice
  if (!closed && Math.abs(p.g3[2]) < 12) { const d = Math.max(0, p.k3[1] - p.g3[1]); p.g3 = [p.g3[0], p.g3[1] + 0.3 * d, p.g3[2] + 16]; p.g2 = [p.g2[0], p.g2[1] + 0.1 * d, p.g2[2] + 5]; } else if (closed) for (const [k, y, z] of [['x3', 8, 12], ['g3', 2, 6]]) if (p[k] && p[k][2] < 12) p[k] = [p[k][0], p[k][1] + y, p[k][2] + z];
  for (const k in C) {
    const [K, G, t] = C[k], n = out(p[K]), dy = Math.max(6, p[K][1] - p[G][1]), lim = dot(p[K], n) - (0.12 * t + 0.5 * (1 - t)) * tuck * dy, o = dot(p[G], n) - lim; if (o > 0) p[G] = p[G].map((x, i) => x - o * n[i]);
    p[k] = mix(p[K], p[G], t).map((x, i) => x + Math.max(0, Math.min(9, 0.16 * tuck * dy)) * n[i]);
  }
  ridge(p, 'k1', mix(p.l1, p.l2, 0.3), p.c1, 30, 9); ridge(p, 'k2', p.eo, p.c2, 30, 10); ridge(p, 'k3', p.b4, p.c3, 14, 5);
  const D = new Set(CH); h.f = h.f.filter((f) => !D.has(f.join(' '))).map((f) => { const o = []; f.forEach((a, i) => { o.push(a); const b = f[(i + 1) % f.length]; if ((a === 'k3' && b === 'g3') || (a === 'g3' && b === 'k3')) o.push('c3'); }); return o; });
  h.f.push(['v0', 'k1', 'c1', 'w0'], ['k1', 'k2', 'c2', 'c1'], ['k2', 'k3', 'c3', 'c2'], ['w0', 'c1', 'g1'], ['c1', 'c2', 'g2', 'g1'], ['c2', 'c3', 'g3', 'g2']);
  // k okraji z hrany k–g patří nový bod c3 i tam, kde za ní tvář pokračuje (krk vlka, hříva)
  const at = (e, a, b) => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a), rim = h.e.filter((e) => at(e, 'k3', 'g3')); h.e = h.e.filter((e) => !at(e, 'eo', 'k2') && !at(e, 'k3', 'g3')); for (const e of rim) h.e.push(['k3', 'c3', ...e.slice(2)], ['c3', 'g3', ...e.slice(2)]);
  const on = h.f.find((f) => f.includes('c3') && f.includes('x1') && f.includes('k3') && f.includes('g3') && !p.x0); if (on) { const i = on.indexOf('c3'), r = [...on.slice(i), ...on.slice(0, i)], j = r.indexOf('x1'); h.f = h.f.filter((f) => f !== on); h.f.push(r.slice(0, j + 1), ['c3', ...r.slice(j)]); h.seam(0, 'c3 x1'); }
  h.seam(-1, 'v0 k1 k2 k3').seam(0, 'w0 c1 c2 c3').seam(2, 'eo k2 c2 g2, k1 c1 g1'); return true;
}
export function relief(h) {
  const p = h.p, has = (f) => h.f.some((x) => x.join(' ') === f), all = (s) => s.split(' ').every((k) => p[k]);
  if (p.r0 && all('k1 k2 k3 g1 g2 g3 v0 w0 l1 l2 eo b4')) cheekZ(h);
  else if (!p.r0 && !p.k5 && all('k1 k2 k3 p1 p2 p3 l1 l2 eo h3') && has('k1 k2 p2 p1')) {
    ridge(p, 'k1', mix(p.l1, p.l2, 0.3), p.p1, 26, 6); ridge(p, 'k2', p.eo, p.p2, 28, 8); if (p.h2) ridge(p, 'p2', p.k2, p.h2, 14, 5); ridge(p, 'p3', p.k3, p.h3, 8, 4);
    // okraj čelisti jde od ucha šikmo dopředu k bradě
    for (const [k, z] of [['p4', 3], ['h4', 10], ['j3', 12]]) if (p[k] && p[k][2] < z) p[k] = [p[k][0], p[k][1], p[k][2] + z];
  } return h;
}
