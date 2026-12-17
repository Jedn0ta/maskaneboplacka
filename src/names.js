// Jména dílů podle místa na masce. Předloha ví, která ploška je čelo, líc nebo křídlo nosu; díl dostane jméno podle toho, co z ní zabírá nejvíc.
// Místa jsou uložená jako body v prostoru, takže jméno drží i po posunutí bodů, jiném dělení nebo sloučení dílů.
const nums = (f, L) => f.filter((k) => L.includes(k[0]) && k.length === 2).map((k) => +k[1]), only = (f, L) => f.every((k) => L.includes(k[0])), any = (f, L) => f.some((k) => L.includes(k[0])), has = (f, ...K) => K.some((k) => f.includes(k));
const brow = (f, edge) => { const n = nums(f, 'tfb'); return Math.max(...n) <= 1 ? 'Čelo uprostřed' : has(f, ...edge) ? 'Spánek' : 'Čelo'; };
const back = (f, p) => { const c = [0, 1, 2].map((d) => f.reduce((s, k) => s + p[k][d], 0) / f.length); return c[1] > 75 ? 'Temeno' : c[2] < -55 ? 'Týl' : 'Bok hlavy'; };
const isBack = (f) => f.some((k) => /^(c[xyz]\d|e\d\d)$/.test(k));

function human(f) {
  if (has(f, 'La', 'Lb', 'Lc', 'Ra', 'Rb') && !has(f, 'Qa', 'Sa', 'Qb', 'Sb')) return 'Horní ret'; if (has(f, 'Qa', 'Qb', 'Sa', 'Sb')) return 'Dolní ret';
  if (only(f, 'tfb')) return brow(f, ['t3', 'f3', 'b4']); if (any(f, 'xyz')) return 'Nos';
  if (only(f, 'nsw')) return has(f, 'w2') || (has(f, 'n2') && has(f, 'n3')) ? 'Spodek nosu' : 'Hřbet nosu'; if (any(f, 'c') || has(f, 'n0') || (any(f, 'u') && !any(f, 'l'))) return 'Nadočnice'; if (has(f, 'k4', 'p4', 'h4')) return 'Bok tváře';
  if (any(f, 'l') || has(f, 's0', 's1', 'ei', 'b4', 'eo')) return 'Pod okem';
  if (any(f, 'k')) return 'Líc'; if (any(f, 'nw') && any(f, 'mh')) return 'Nad rtem'; if (has(f, 'p1') && has(f, 'm1')) return 'Nad rtem'; if (any(f, 'm') && !any(f, 'qdph')) return 'Horní ret'; if (has(f, 'mm') && any(f, 'q')) return 'Dolní ret';
  if (any(f, 'p')) return 'Spodní líc'; if (any(f, 'q') && any(f, 'd')) return 'Pod rtem'; if (any(f, 'j')) return Math.min(...nums(f, 'hj')) === 0 ? 'Spodek brady' : 'Čelist'; if (any(f, 'qdh')) return 'Brada'; return null;
}
function beast(f, p) {
  if (only(f, 'tfb')) return brow(f, ['f3', 'b4']); if (has(f, 'n0', 'n1', 'n2', 'n3', 'n4') && only(f, 'no')) return 'Nos'; if (any(f, 'yz')) return p.y10 ? 'Hříva' : 'Okraj'; if (any(f, 'x')) return any(f, 'w') && nums(f, 'x').every((n) => n <= 1) ? 'Brada' : 'Čelist';
  if (f.includes('b0') || only(f, 'ran')) return 'Hřbet nosu'; if (any(f, 'b') && !any(f, 'k')) return 'Nadočnice'; if (any(f, 'c')) return any(f, 'g') ? 'Spodní líc' : 'Líc'; if (any(f, 'l') || has(f, 'eo', 'b4')) return 'Pod okem';
  if (any(f, 'k')) return any(f, 'g') ? 'Líc' : 'Pod okem'; if (any(f, 'vwa')) return 'Bok čumáku'; if (any(f, 'g')) return 'Spodní líc'; return null;
}
function plus(f) {
  if (has(f, 'k4', 'p4', 'r4', 'h4', 'z2') || (f.includes('x3') && f.includes('b4'))) return 'Bok tváře'; if (only(f, 'tfb')) return brow(f, ['f4', 'b5', 'b4', 't3']); if (any(f, 'ul') || has(f, 'ei', 'eo')) return any(f, 'l') ? 'Dolní víčko' : 'Horní víčko'; if (any(f, 'b')) return f.includes('n0') ? 'Hřbet nosu' : 'Nadočnice';
  if (any(f, 'jy') || any(f, 'h')) { if (any(f, 'd') || (f.includes('y2') && has(f, 'mc', 'e2'))) return 'Pod rtem'; if (nums(f, 'hj').some((n) => n >= 3) || any(f, 'z')) return 'Čelist'; return 'Brada'; }
  if (any(f, 'qd')) return 'Dolní ret'; if (any(f, 'g')) return 'Horní ret'; if (any(f, 'm')) return 'Nad rtem'; if (any(f, 'z') || (f.includes('r3') && f.includes('r2')) || (f.includes('e1') && f.includes('r1'))) return 'Spodní líc'; if (any(f, 'r')) return 'Líc';
  if (f.includes('x1')) return 'Spodek nosu'; if (any(f, 'n')) return 'Hřbet nosu'; if (f.includes('s3')) return 'Křídlo nosu'; if (any(f, 's')) return 'Bok nosu'; if (f.includes('v4')) return 'Nad rtem'; if (f.includes('v2')) return 'Líc'; if (any(f, 'pakw')) return 'Pod okem'; return null;
}
// torzo a velká hlava maskota: podle výšky a strany
const span = (P, d, ok = () => true) => { let a = Infinity, b = -Infinity; for (let i = 0; i < P.length; i += 3) if (ok(P[i + 1])) { a = Math.min(a, P[i + d]); b = Math.max(b, P[i + d]); } return [a, b]; };
const torso = (P) => { const [a, b] = span(P, 1), w = span(P, 0)[1], mid = span(P, 2), z0 = (mid[0] + mid[1]) / 2; return ([x, y, z]) => { const u = (y - a) / (b - a), v = Math.abs(x) / w; return u > 0.88 ? 'Rameno' : v > 0.66 && u < 0.7 && Math.abs(z - z0) < 0.3 * (mid[1] - mid[0]) ? 'Bok' : z < z0 ? (u > 0.45 ? 'Záda' : 'Bedra') : u > 0.6 ? 'Hrudník' : v > 0.42 ? 'Bok břicha' : 'Břicho'; }; };
const skull = (P) => { const [a, b] = span(P, 1), w = span(P, 0, (y) => y > b - 0.4 * (b - a))[1], low = Math.max(a, b - 1.75 * w); return ([x, y, z]) => (y < low ? 'Krk' : z < -0.12 * w ? 'Týl' : Math.abs(x) > 0.68 * w ? 'Bok hlavy' : y > b - 0.8 * w ? 'Čelo' : 'Tvář'); };
// samostatné kusy hotových masek v pořadí, v jakém k předloze patří
const EX = { clown: 'Nos,Bambule,Bambule,Bambule', jester: 'Čepice,Čepice,Bambule,Bambule', faraon: 'Vousy', fox: 'Ucho', wolf: 'Ucho,Zub', dog: 'Ucho', cat: 'Ucho', lion: 'Ucho', bear: 'Ucho', panda: 'Ucho', rabbit: 'Ucho', mouse: 'Nos,Ucho', pig: 'Ucho', monkey: 'Ucho', bull: 'Roh,Ucho,Kroužek', ram: 'Roh', deer: 'Ucho,Paroh,Paroh,Paroh', goat: 'Roh,Ucho', horse: 'Ucho', unicorn: 'Ucho,Roh', elephant: 'Ucho,Kel', rhino: 'Roh,Roh,Ucho', owl: 'Ucho', raven: 'Pero,Pero', duck: 'Chocholka', shark: 'Ploutev', snake: 'Zub', bat: 'Ucho,Zub', bee: 'Tykadlo,Tykadlo', cert: 'Roh,Zub', oni: 'Roh,Kel,Zub', ork: 'Kel,Ucho', goblin: 'Ucho,Zub', upir: 'Zub,Ucho', dragon: 'Roh,Trn,Trn,Trn,Trn', dino: 'Hřeben', jelenlebka: 'Paroh,Paroh,Paroh', krampus: 'Roh,Jazyk,Ucho', dynohlav: 'Stopka', golem: 'Trn,Trn', kyklop: 'Roh', kraken: 'Chapadlo,Chapadlo,Chapadlo,Chapadlo', zombie: 'Zub', robot: 'Anténa,Anténa', cyborg: 'Sluchátko,Hřeben,Filtr', gas: 'Filtr,Filtr', samurajska: 'Vousy,Zub', hokej: 'Hřeben', knight: 'Hřeben', spartan: 'Chochol', viking: 'Nánosek,Roh,Hřeben', samuraj: 'Zátylek,Znak,Parohy', gladiator: 'Krempa,Hledí,Chochol', racer: 'Pruh,Spoiler', diver: 'Okénko,Ventil' };
const GROUP = { usi: 'Ucho', rohy: 'Roh', zuby: 'Zub', ozdoby: 'Ozdoba', cenich: 'Čenich', nos: 'Nos', oci: 'Oko', temeno: 'Ozdoba', srst: 'Srst', hlava: 'Hlava', torzo: 'Torzo', ramena: 'Rameno', paze: 'Paže', predlokti: 'Předloktí', ruka: 'Ruka', pas: 'Pás', stehno: 'Stehno', koleno: 'Koleno', holen: 'Holeň' };
export const extraName = (from, i, c) => EX[from]?.split(',')[i - 1] || GROUP[c] || null;

// L: kusy předlohy (první je obličej), fit: převod do souřadnic kostry, key: klíč hotové masky. Vrátí [kus, jméno, x, y, z].
export function zones(L, fit, key = '') {
  const Z = [], put = (i, t, q) => Z.push([i, t, ...fit(q).map((x) => Math.round(x * 1000) / 1000)]);
  L.forEach((m, i) => {
    const h = m.half, p = h?.p; if (h && p.ei && p.eo) { const of = p.k5 ? plus : p.r0 ? beast : human; for (const f0 of h.f) { const f = f0.map((k) => k.replace(/^o_/, '')), t = isBack(f) ? back(f, p) : of(f, p); if (t) put(i, t, [0, 1, 2].map((d) => f0.reduce((s, k) => s + p[k][d], 0) / f.length)); } return; }
    if (m.part === 'torzo' || m.part === 'hlava') { const V = (f) => [0, 1, 2].map((d) => (m.P[3 * m.T[3 * f] + d] + m.P[3 * m.T[3 * f + 1] + d] + m.P[3 * m.T[3 * f + 2] + d]) / 3), of = m.part === 'torzo' ? torso(m.P) : skull(m.P); for (let f = 0; f < m.T.length / 3; f++) { const q = V(f); put(i, of(q), q); } return; }
    const t = m.what || extraName(key, i) || GROUP[m.part] || '', n = m.T.length / 3, st = Math.max(1, Math.floor(n / 60)); for (let f = 0; f < n; f += st) put(i, t, [0, 1, 2].map((d) => (m.P[3 * m.T[3 * f] + d] + m.P[3 * m.T[3 * f + 1] + d] + m.P[3 * m.T[3 * f + 2] + d]) / 3));
  });
  return Z;
}

// c: kostra { P, T }, id: díl každé plošky, part: kus každého dílu, sym: souměrnost, kind: helma nebo maska
export function pieceNames({ P, T }, id, part, Z, { sym = null, kind = 'mask' } = {}) {
  const n = part.length, sum = Array.from({ length: n }, () => new Map()), N = Array.from({ length: n }, () => [0, 0, 0]), C = Array.from({ length: n }, () => [0, 0, 0, 0]), own = new Map(), F = []; if (!Z?.length) return { full: [], plain: [] };
  for (let f = 0; f < id.length; f++) {
    const [a, b, c] = [0, 1, 2].map((i) => [0, 1, 2].map((d) => P[3 * T[3 * f + i] + d])), u = b.map((x, d) => x - a[d]), v = c.map((x, d) => x - a[d]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], A = Math.hypot(...m) / 2, g = [0, 1, 2].map((d) => (a[d] + b[d] + c[d]) / 3), q = id[f];
    for (const d of [0, 1, 2]) { N[q][d] += m[d] / 2; C[q][d] += A * g[d]; } C[q][3] += A; let best = null, e = Infinity; for (const z of Z) { const l = (z[2] - g[0]) ** 2 + (z[3] - g[1]) ** 2 + (z[4] - g[2]) ** 2; if (l < e) { e = l; best = z; } } const w = own.get(part[q]) || own.set(part[q], new Map()).get(part[q]); w.set(best[0], (w.get(best[0]) || 0) + A); F.push([q, A, g]);
  }
  const top = (m) => [...m].sort((a, b) => b[1] - a[1]), mine = new Map([...own].map(([k, m]) => [k, Z.filter((z) => z[0] === top(m)[0][0])]));
  for (const [q, A, g] of F) { let best = null, e = Infinity; for (const z of mine.get(part[q])) { const l = (z[2] - g[0]) ** 2 + (z[3] - g[1]) ** 2 + (z[4] - g[2]) ** 2; if (l < e) { e = l; best = z; } } sum[q].set(best[1], (sum[q].get(best[1]) || 0) + A); }
  const side = (q) => { const l = Math.hypot(...N[q]) || 1, [x, y, z] = N[q].map((v) => v / l), o = sym || C[q][0] >= 0 ? 1 : -1; if (l < 0.25 * C[q][3]) return ''; return Math.abs(y) > 0.75 ? (y > 0 ? 'nahoře' : 'zespodu') : z > 0.62 ? 'vpředu' : z < -0.62 ? 'vzadu' : x * o > 0 ? 'zvenku' : 'zevnitř'; };
  const out = sum.map((m, q) => { const L = top(m); if (!L.length) return ''; const [t, a] = L[0]; if (!t) { const s = side(q); return { nahoře: 'Vršek', zespodu: 'Spodek', vpředu: 'Předek', vzadu: 'Zadek', zvenku: 'Bok', zevnitř: 'Vnitřek' }[s] || (kind === 'helmet' ? 'Helma' : 'Díl'); } return t.endsWith(' ret') && L[1]?.[0].endsWith(' ret') && L[1][1] > 0.3 * (a + L[1][1]) ? 'Rty' : [t, L[1]?.[0]].includes('Bok břicha') && [t, L[1]?.[0]].some((x) => x === 'Bok' || x === 'Břicho') ? 'Bok břicha' : L[1] && L[1][1] > 0.3 * (a + L[1][1]) && L[1][0] ? `${t} a ${L[1][0][0].toLowerCase()}${L[1][0].slice(1)}` : t; });
  const plain = out.slice();
  // samostatný kus z více dílů: ucho vpředu, ucho vzadu; pak teprve stejná jména na obličeji: výš, níž
  const groups = () => { const G = new Map(); out.forEach((t, q) => { if (!t) return; const k = part[q] + '|' + t; (G.get(k) || G.set(k, []).get(k)).push(q); }); return [...G.values()].filter((g) => g.length > 1); }, main = part.length ? Math.min(...part) : 0;
  for (const g of groups()) if (part[g[0]] !== main) { const S = g.map(side); if (new Set(S).size > 1) g.forEach((q, i) => { if (S[i]) out[q] += ' ' + S[i]; }); }
  for (const g of groups()) { const at = (q, d) => C[q][d] / C[q][3], sp = (d, f = (x) => x) => { const V = g.map((q) => f(at(q, d))); return Math.max(...V) - Math.min(...V); }; if (g.length === 2) { const ax = sym ? (x) => x : Math.abs, [a, b] = g; if (sp(1) >= sp(0, ax)) { const [u, v] = at(a, 1) > at(b, 1) ? [a, b] : [b, a]; out[u] += ' nahoře'; out[v] += ' dole'; } else { const [u, v] = ax(at(a, 0)) < ax(at(b, 0)) ? [a, b] : [b, a]; if (!sym && Math.abs(at(a, 0) + at(b, 0)) < 0.2 * sp(0)) { out[at(a, 0) > 0 ? a : b] += ' vlevo'; out[at(a, 0) > 0 ? b : a] += ' vpravo'; } else { out[u] += ' u středu'; out[v] += ' u kraje'; } } } else [...g].sort((a, b) => a - b).forEach((q, i) => { out[q] += ' ' + (i + 1); }); }
  return { full: out, plain };
}
