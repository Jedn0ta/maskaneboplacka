// Skládačka: maska z vybraných částí obličeje. Všechny části sdílejí jednu síť s pojmenovanými body,
// takže se sousední díly vždycky potkají, ať se vybere cokoli. Rohy, uši a ozdoby se usadí na hotový povrch.
import { human, beast, nares, MASKS } from './masks.js'; import { faces, smoothed, joined } from './lowpoly.js';
const { hypot, sin, cos, PI, max, min, abs } = Math;

// --- co se dá vybrat -------------------------------------------------------
// části: písmena bodů, které k nim patří; v: [klíč masky, ze které se tvar vezme, název]; s: posuvníky [klíč, název]
const EYES = ['ei', 'u1', 'u2', 'eo', 'l1', 'l2'];
export const PARTS = {
  h: {
    celo: { t: 'Hlava', has: (k) => 'tf'.includes(k[0]), v: [['face', 'Kulatá'], ['moai', 'Vysoká'], ['alien', 'Kupole'], ['gorilla', 'Hřeben'], ['golem', 'Hranatá'], ['kraken', 'Vysoké temeno'], ['skull', 'Lebka'], ['frog', 'Placatá']], s: [['vyska', 'Výška'], ['sirka', 'Šířka'], ['oblost', 'Vyklenutí']] },
    oboci: { t: 'Obočí', has: (k) => 'bc'.includes(k[0]), v: [['face', 'Klidné'], ['comedy', 'Veselé'], ['tragedy', 'Smutné'], ['oni', 'Zamračené'], ['cert', 'Zdvižené'], ['witch', 'Ostré'], ['upir', 'Vykrojené'], ['moai', 'Rovné'], ['gorilla', 'Nadočnicové oblouky'], ['golem', 'Kamenné'], ['skull', 'Lebka'], ['alien', 'Hladké']], s: [['vyska', 'Výška'], ['vystup', 'Vystouplost'], ['mrak', 'Zamračení']] },
    oci: { t: 'Oči', has: (k) => EYES.includes(k), v: [['face', 'Mandlové'], ['cert', 'Šikmé'], ['ork', 'Úzké'], ['tragedy', 'Smutné'], ['upir', 'Pronikavé'], ['hokej', 'Kulaté'], ['skull', 'Duté'], ['alien', 'Obří'], ['gas', 'Brýle s obrubou']], s: [['velikost', 'Velikost'], ['sklon', 'Sklon'], ['roztec', 'Rozteč'], ['vyska', 'Výška']] },
    nos: { t: 'Nos', has: (k) => 'nsw'.includes(k[0]), v: [['face', 'Lidský'], ['moai', 'Dlouhý'], ['oni', 'Široký'], ['krampus', 'Špičatý'], ['monkey', 'Opičí'], ['golem', 'Hranatý'], ['alien', 'Skoro žádný'], ['witch', 'Skoba'], ['goblin', 'Skřetí'], ['doctor', 'Dlouhý zobák'], ['skull', 'Nosní díra']], s: [['delka', 'Dopředu'], ['dolu', 'Dolů'], ['sirka', 'Šířka']] },
    tvare: { t: 'Tváře', has: (k) => 'kp'.includes(k[0]), v: [['face', 'Běžné'], ['cert', 'Vystouplé'], ['skull', 'Propadlé'], ['alien', 'Úzké'], ['gorilla', 'Plné'], ['ork', 'Široké'], ['golem', 'Hranaté'], ['frog', 'Široké dolů']], s: [['plnost', 'Plnost'], ['sirka', 'Šířka obličeje']] },
    usta: { t: 'Ústa', has: (k) => 'mqd'.includes(k[0]), v: [['face', 'Zavřená'], ['monkey', 'Našpulená'], ['ork', 'Předkus'], ['comedy', 'Smích'], ['tragedy', 'Smutek'], ['cert', 'Škleb'], ['oni', 'Řev'], ['zombie', 'Dokořán'], ['krampus', 'Vyplazená'], ['skull', 'Čelist lebky'], ['frog', 'Od ucha k uchu'], ['', 'Bez úst']], s: [['sirka', 'Šířka'], ['otevrit', 'Otevření'], ['usmev', 'Úsměv'], ['vystup', 'Vystouplost']] },
    brada: { t: 'Brada', has: (k) => 'hj'.includes(k[0]), v: [['face', 'Kulatá'], ['cert', 'Špičatá'], ['witch', 'Zahnutá'], ['golem', 'Hranatá'], ['gorilla', 'Mohutná'], ['krampus', 'S bradkou'], ['alien', 'Drobná'], ['skull', 'Lebka'], ['', 'Bez brady']], s: [['delka', 'Délka'], ['sirka', 'Šířka'], ['vystup', 'Dopředu']] },
  },
  z: {
    celo: { t: 'Hlava', has: (k) => 'tf'.includes(k[0]), v: [['fox', 'Kulatá'], ['bear', 'Široká'], ['owl', 'S růžky'], ['shark', 'Protáhlá'], ['croc', 'Placatá'], ['bull', 'Býčí'], ['snake', 'Malá'], ['horse', 'Úzká']], s: [['vyska', 'Výška'], ['sirka', 'Šířka'], ['oblost', 'Vyklenutí']] },
    oboci: { t: 'Obočí', has: (k) => k[0] === 'b', v: [['fox', 'Liščí'], ['cat', 'Kočičí'], ['wolf', 'Vlčí'], ['eagle', 'Orlí'], ['owl', 'Soví'], ['dragon', 'Dračí'], ['dino', 'Ještěří'], ['croc', 'Vystouplé'], ['shark', 'Hladké']], s: [['vyska', 'Výška'], ['vystup', 'Vystouplost'], ['mrak', 'Zamračení']] },
    oci: { t: 'Oči', has: (k) => EYES.includes(k), v: [['fox', 'Šikmé'], ['cat', 'Kočičí'], ['bear', 'Malé'], ['panda', 'Kulaté'], ['owl', 'Soví'], ['bull', 'Boční'], ['dragon', 'Dračí'], ['shark', 'Žraločí']], s: [['velikost', 'Velikost'], ['sklon', 'Sklon'], ['roztec', 'Rozteč'], ['vyska', 'Výška']] },
    cenich: { t: 'Čenich', has: () => false, v: [['fox', 'Liščí'], ['wolf', 'Vlčí'], ['dog', 'Psí'], ['cat', 'Kočičí'], ['bear', 'Medvědí'], ['rabbit', 'Králičí'], ['mouse', 'Myší'], ['pig', 'Prasečí'], ['lion', 'Lev s hřívou'], ['bat', 'Netopýří'], ['bull', 'Býčí'], ['deer', 'Jelení'], ['horse', 'Koňský'], ['goat', 'Kozlí'], ['rhino', 'Nosorožčí'], ['elephant', 'Chobot'], ['eagle', 'Orlí zobák'], ['raven', 'Krkavčí zobák'], ['duck', 'Kachní zobák'], ['owl', 'Soví zobák'], ['croc', 'Krokodýlí'], ['dragon', 'Dračí'], ['dino', 'Ještěří'], ['snake', 'Kobra s kápí']], s: [['delka', 'Délka'], ['sirka', 'Šířka'], ['sklon', 'Sklon'], ['tvare', 'Tváře']] },
  },
};
// doplňky: [kusy masky, název, ke kterému bodu patří]
export const EXTRA = {
  usi: { t: 'Uši', v: { lisci: ['fox.1', 'Liščí'], kocici: ['cat.1', 'Kočičí'], vlci: ['wolf.1', 'Vlčí'], medvedi: ['bear.1', 'Kulaté'], kralici: ['rabbit.1', 'Králičí'], mysi: ['mouse.2', 'Myší'], praseci: ['pig.1', 'Prasečí'], psi: ['dog.1', 'Svislé'], netopyri: ['bat.1', 'Netopýří'], slon: ['elephant.1', 'Sloní'], opici: ['monkey.1', 'Opičí'], elfi: ['upir.2', 'Elfí'], skreti: ['goblin.1', 'Skřetí'], byci: ['bull.2', 'Býčí'] } },
  rohy: { t: 'Rohy', v: { certi: ['cert.1', 'Čertí'], kratke: ['oni.1', 'Krátké'], byci: ['bull.1', 'Býčí'], berani: ['ram.1', 'Beraní'], kozli: ['goat.1', 'Kozlí'], krampus: ['krampus.1', 'Dlouhé dozadu'], draci: ['dragon.1', 'Dračí'], parohy: ['deer.2+3+4', 'Parohy'], jeden: ['kyklop.1', 'Jeden'], jednorozec: ['unicorn.2', 'Jednorožec'], nosorozec: ['rhino.1+2', 'Nosorožčí', 'hrbet'] } },
  zuby: { t: 'Zuby', v: { upiri: ['upir.1', 'Upíří', 'm1'], kly: ['oni.2', 'Kly nahoru', 'q1'], ork: ['ork.1', 'Orčí kly', 'q1'], drobne: ['oni.3', 'Drobné', 'm1'], hadi: ['snake.1', 'Hadí', 'm1'], slon: ['elephant.2', 'Sloní kly', 'mc'], jazyk: ['krampus.2', 'Jazyk', 'q0'] } },
  ozdoby: { t: 'Ozdoby', v: { hreben: ['hokej.1', 'Hřeben'], ploutev: ['shark.1', 'Ploutev'], pera: ['raven.1+2', 'Pera'], chocholka: ['duck.1', 'Chocholka'], ostny: ['golem.1+2', 'Ostny'], draci: ['dragon.2+3', 'Dračí lícní trny'], tykadla: ['bee.1+2', 'Tykadla'], anteny: ['robot.1+2', 'Antény'], sluchatka: ['cyborg.1', 'Sluchátka'], cepice: ['jester.1+2+3+4', 'Šaškova čepice'], nos: ['clown.1', 'Klaunský nos', 'n2'], bambule: ['clown.2+3+4', 'Bambule'], bradka: ['faraon.1', 'Faraonova bradka', 'h0'], chapadla: ['kraken.1+2+3+4', 'Chapadla', 'h0'], filtry: ['gas.1+2', 'Filtry', 'h0'] } },
};
export const EXTRA_S = [['size', 'Velikost'], ['up', 'Dopředu a dozadu'], ['side', 'Do stran'], ['tilt', 'Naklopení']];
export const familyOf = (k) => { const p = MASKS[k]?.raw()[0].half?.p; return !p ? null : p.r0 && p.g1 && p.t0 && p.ei ? 'z' : p.c1 && p.t0 && p.n0 && p.ei ? 'h' : null; };

// --- zdroje ------------------------------------------------------------------
const memo = new Map(), made = (k) => memo.get(k) || memo.set(k, MASKS[k].raw()).get(k), half = (k) => made(k)[0].half;
const empty = (fam) => ({ fam, v: {}, s: {}, x: {} });
// čím se ve skládačce nahradí kusy masek, které v nabídce nejsou samostatně
const LIKE = { goblin: { zuby: 'upiri' }, cert: { zuby: 'upiri' }, zombie: { zuby: 'upiri' }, bat: { zuby: 'hadi' }, wolf: { zuby: 'hadi' }, jelenlebka: { rohy: 'parohy' }, panda: { usi: 'medvedi' }, lion: { usi: 'medvedi' }, ork: { usi: 'skreti' }, krampus: { usi: 'elfi' }, goat: { usi: 'byci' }, ram: { usi: 'byci' }, deer: { usi: 'byci' }, horse: { usi: 'lisci' }, unicorn: { usi: 'lisci' }, rhino: { usi: 'lisci' }, owl: { usi: 'kocici' }, dino: { ozdoby: 'ploutev' }, cyborg: { ozdoby: 'sluchatka' } };
// Výchozí skládačka, nebo rozebraná hotová maska
export function specOf(k) {
  const fam = familyOf(k) || 'h', o = empty(fam); if (!familyOf(k)) return o; const P = PARTS[fam]; for (const r in P) o.v[r] = P[r].v.some(([q]) => q === k) ? k : '*' + k; if (fam === 'h') { const H = half(k); if (!H.p.m1) o.v.usta = ''; else if (!P.usta.v.some(([q]) => q === k)) o.v.usta = '*' + k; }
  for (const c in EXTRA) for (const id in EXTRA[c].v) { const [m] = EXTRA[c].v[id][0].split('.'); if (m === k && !o.x[c]) o.x[c] = { id, size: 0, up: 0, side: 0, tilt: 0 }; } for (const c in LIKE[k] || {}) if (!o.x[c]) o.x[c] = { id: LIKE[k][c], size: 0, up: 0, side: 0, tilt: 0 }; return o;
}
const src = (v) => (v ? v.replace('*', '') : v), val = (o, r, k) => max(-1, min(1, o.s[r]?.[k] || 0));

// --- obličej ------------------------------------------------------------------
const MOUTH = 'm0 m1 mc mm, mm mc q1 q0', NOSE = 'n1 s1 w1 n2, n2 w1 w2 n3', OPEN = new Set(['comedy', 'tragedy', 'clown', 'cert', 'oni', 'zombie', 'krampus', 'skull', 'frog', 'upir', 'goblin']);
const take = (h, k, has) => { const p = half(k).p; for (const q in p) if (has(q) && h.p[q]) h.p[q] = p[q].slice(); };
function face(o) {
  const h = human(), P = PARTS.h; for (const r in P) { const k = src(o.v[r]); if (k && MASKS[k]) take(h, k, P[r].has); }
  const nose = src(o.v.nos), mouth = src(o.v.usta ?? 'face'), chin = o.v.brada;
  if (mouth === '') { h.without('m0 m1 mm mc q0 q1 d0 d1').add('n3 w2 h1 h0, w2 p1 h1, p1 p2 h2, p1 h2 h1').set('n3 0 -34 90, w2 18 -32 82'); if (nose && half(nose).p.m1 === undefined) take(h, nose, (k) => k === 'n3' || k === 'w2'); } else if (OPEN.has(mouth)) h.drop(MOUTH).seam(0, 'd0 d1 mc, n2 w1');
  if (nose === 'skull') h.drop(NOSE); else if (['witch', 'goblin', 'doctor'].includes(nose)) { const N = half(nose), b = nose === 'doctor'; h.drop(NOSE).add('n1 s1 x1 x0, s1 w1 x2 x1, w1 w2 x2, w2 n3 x3 x2, ' + (b ? 'x0 x1 y1 y0, x1 x2 y2 y1, x2 x3 y3 y2, y0 y1 z, y1 y2 z, y2 y3 z' : 'x0 x1 z, x1 x2 z, x2 x3 z')); for (const k in N.p) if ('xyz'.includes(k[0])) h.p[k] = N.p[k].slice(); if (b) h.seam(-1, 's1 x1 y1 z').seam(1, 'x0 x1 x2 x3'); }
  // brada se posadí pod vybraná ústa: posune se o tolik, o kolik jsou jinde než na své předloze
  { const k = src(chin ?? 'face') || 'face', q = half(k).p, at = (p) => p.d1 || p.p1, a = at(q), b = at(h.p); if (a && b && src(mouth) !== k && !!q.d1 === !!h.p.d1) for (const n in h.p) if ('hj'.includes(n[0])) { const f = n[1] < 3 ? 1 : 0.4, v = h.p[n]; h.p[n] = [v[0], v[1] + f * (b[1] - a[1]), v[2] + f * (b[2] - a[2])]; } }
  if (chin === '') h.without('j0 j1 j2 j3'); return h;
}
const snout = (o) => { const k = src(o.v.cenich) || 'fox', h = half(k).copy(), P = PARTS.z; for (const r in P) { const q = src(o.v[r]); if (r !== 'cenich' && q && q !== k && MASKS[q]) take(h, q, P[r].has); } return h; };

// --- posuvníky ------------------------------------------------------------------
const smooth = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); };
function shape(h, o) {
  const p = h.p, S = (r, k) => val(o, r, k), move = (has, f) => { for (const k in p) if (has(k)) { const q = f(...p[k], k); p[k] = [p[k][0] === 0 ? 0 : max(1.5, q[0]), q[1], q[2]]; } }, H = o.fam === 'h';
  move((k) => 'tf'.includes(k[0]), (x, y, z, k) => [x * (1 + 0.14 * S('celo', 'sirka') * (k === 'f3' || k === 't3' ? 0.6 : 1)), y + 30 * S('celo', 'vyska') * smooth((y - 30) / 90), z + S('celo', 'oblost') * (k[0] === 'f' ? 13 : 7)]);
  { const v = S('oboci', 'vyska'), z0 = S('oboci', 'vystup'), m = S('oboci', 'mrak'); move((k) => k[0] === 'b' || (H && k[0] === 'c'), (x, y, z, k) => { const a = k[0] === 'b' ? 1 : 0.5, i = 1 - min(1, x / 85); return [x, y + a * (8 * v + 12 * m * (min(x, 70) / 70 - 0.45)), z + a * 13 * z0 * i]; }); }
  { const E = EYES.map((k) => p[k]).filter(Boolean); if (E.length === 6) { const c = [0, 1].map((d) => E.reduce((s, q) => s + q[d], 0) / 6), k = 1 + 0.3 * S('oci', 'velikost'), a = 15 * PI / 180 * S('oci', 'sklon'); move((n) => EYES.includes(n), (x, y, z) => { const u = (x - c[0]) * k, v = (y - c[1]) * k, X = c[0] + u * cos(a) - v * sin(a) + 5 * S('oci', 'roztec'); return [X, c[1] + u * sin(a) + v * cos(a) + 6 * S('oci', 'vyska'), z - (X - x) * 0.45]; }); } }
  if (H) {
    const d = S('nos', 'delka'), dn = S('nos', 'dolu'), w = S('nos', 'sirka'), Wz = { n1: 0.45, n2: 1, n3: 0.2, s1: 0.1, w1: 0.2, w2: 0.1 }, Wy = { n1: 0.3, n2: 1, n3: 0.5, w1: 0.7, w2: 0.5 }; move((k) => 'nswxyz'.includes(k[0]), (x, y, z, k) => { const b = 'xyz'.includes(k[0]); return [x * (1 + w * (b ? 0.35 : 'sw'.includes(k[0]) && k !== 's0' ? 0.3 : 0)), y - dn * 9 * (b ? 1 : Wy[k] || 0), z + d * (b ? 0.28 * (z - 78) : 15 * (Wz[k] || 0))]; });
    move((k) => 'kp'.includes(k[0]) && k[1] !== '4', (x, y, z) => [x + 5 * S('tvare', 'plnost'), y, z + 11 * S('tvare', 'plnost')]);
    const ow = S('usta', 'sirka'), op = S('usta', 'otevrit'), sm = S('usta', 'usmev'), ov = S('usta', 'vystup'); move((k) => 'mqd'.includes(k[0]), (x, y, z, k) => [x * (1 + 0.24 * ow), y + op * (k === 'mc' || k === 'mm' ? -2 : k[0] === 'm' ? 3 : -7) + sm * (k === 'mc' ? 13 : k[1] === '1' ? 2 : -2), z + 12 * ov - (k === 'mc' ? 6 * ow : 0)]);
    move((k) => 'hj'.includes(k[0]), (x, y, z, k) => [x * (1 + 0.22 * S('brada', 'sirka') * (k === 'h4' ? 0.4 : 1)), y - S('brada', 'delka') * (k[0] === 'h' ? 5 : 24) - max(0, op) * 7, z + 15 * S('brada', 'vystup') * (1 - min(1, x / 90))]);
    const W = S('tvare', 'sirka'); move(() => true, (x, y, z) => [x * (1 + 0.13 * W * smooth(x / 70)), y, z]);
  } else {
    const tip = Object.entries(p).filter(([k]) => 'rnv'.includes(k[0])).map(([, q]) => q).reduce((a, b) => (b[2] - b[1] * 0.6 > a[2] - a[1] * 0.6 ? b : a)), A = [0, 8, 84], L = hypot(tip[1] - A[1], tip[2] - A[2]) || 1, u = [(tip[1] - A[1]) / L, (tip[2] - A[2]) / L], on = (y, z) => smooth(((y - A[1]) * u[0] + (z - A[2]) * u[1]) / L), d = S('cenich', 'delka'), w = S('cenich', 'sirka'), a = -16 * PI / 180 * S('cenich', 'sklon'), g = S('cenich', 'tvare');
    move((k) => !'tfbuelkg'.includes(k[0]), (x, y, z) => { const t = on(y, z), Y = y + d * 0.32 * L * t * u[0] - A[1], Z = z + d * 0.32 * L * t * u[1] - A[2], r = a * t; return [x * (1 + 0.3 * w * t), A[1] + Y * cos(r) - Z * sin(r), A[2] + Y * sin(r) + Z * cos(r)]; }); move((k) => 'kg'.includes(k[0]), (x, y, z, k) => [x + 7 * g * (k[1] === '1' ? 0.5 : 1), y, z + 5 * g]);
  } return h;
}
// Když se části nepotkají hezky a ploška se překlopí, její body si sednou blíž sousedům
function settle(h, fam) {
  const ref = fam === 'h' ? human() : beast(), R = new Set(ref.f.map((f) => f.join(' '))), nor = (p, f) => { const [a, b, c] = [p[f[0]], p[f[1]], p[f[2]]], d = f[3] ? p[f[3]] : c, u = [0, 1, 2].map((i) => c[i] - a[i]), v = [0, 1, 2].map((i) => d[i] - b[i]), q = f[3] ? [u, v] : [[0, 1, 2].map((i) => b[i] - a[i]), u], n = [q[0][1] * q[1][2] - q[0][2] * q[1][1], q[0][2] * q[1][0] - q[0][0] * q[1][2], q[0][0] * q[1][1] - q[0][1] * q[1][0]], l = hypot(...n) || 1; return n.map((x) => x / l); };
  const nb = {}; for (const f of h.f) f.forEach((k, i) => { for (const j of [f[(i + 1) % f.length], f[(i + f.length - 1) % f.length]]) (nb[k] ||= new Set()).add(j); }); let left = 0;
  for (let it = 0; it < 24; it++) { const bad = new Set(); left = 0; for (const f of h.f) { if (!R.has(f.join(' '))) continue; const a = nor(h.p, f), b = nor(ref.p, f); if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < 0.12) { f.forEach((k) => bad.add(k)); left++; } } if (!bad.size) break; const next = {}; for (const k of bad) { const L = [...nb[k]].map((q) => h.p[q]), m = [0, 1, 2].map((d) => L.reduce((s, q) => s + q[d], 0) / L.length), v = h.p[k]; next[k] = v.map((x, d) => (d === 0 && x === 0 ? 0 : x + 0.25 * (m[d] - x) + (ref.p[k] ? 0.1 * (ref.p[k][d] - x) : 0))); } Object.assign(h.p, next); } h.left = left; return h;
}

// --- doplňky ------------------------------------------------------------------
const EYE = [0, 6, -14]; // střed hlavy, ze kterého se povrch hledá
// kde paprsek ze středu hlavy protne povrch; nejvzdálenější zásah
function ray(m, d) { let best = null; const { P, T } = m; for (let i = 0; i < T.length; i += 3) { const a = 3 * T[i], b = 3 * T[i + 1], c = 3 * T[i + 2], e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], D = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (abs(D) < 1e-9) continue; const s = [EYE[0] - P[a], EYE[1] - P[a + 1], EYE[2] - P[a + 2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / D; if (u < -1e-6 || u > 1 + 1e-6) continue; const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / D; if (v < -1e-6 || u + v > 1 + 1e-6) continue; const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / D; if (t > 1 && (best === null || t > best)) best = t; } return best; }
const dirOf = (p) => { const d = p.map((x, i) => x - EYE[i]), l = hypot(...d) || 1; return [d.map((x) => x / l), l]; }, turn = (v, ax, a) => { const c = cos(a), s = sin(a), [x, y, z] = v; return ax === 0 ? [x, y * c - z * s, y * s + z * c] : ax === 1 ? [x * c + z * s, y, -x * s + z * c] : [x * c - y * s, x * s + y * c, z]; };
const skin = (h) => smoothed(h.mesh(), { levels: 1, level: 0 });
const skins = new Map(), home = (k) => skins.get(k) || skins.set(k, skin(half(k))).get(k);
// bod na obličeji podle jména; zvíře má místo úst spodek čenichu
const SAME = { hrbet: ['n1', 'r1'], m1: ['m1', 'w2'], q1: ['q1', 'w2'], q0: ['q0', 'w3'], mc: ['mc', 'w1'], n2: ['n2', 'n0'], h0: ['h0', 'w3'] }, spot = (p, n) => p[SAME[n][p.r0 ? 1 : 0]] || (p.w2 && p.h1 ? { m1: [14, (p.n3[1] + p.h0[1]) / 2 + 2, (p.n3[2] + p.h0[2]) / 2], mc: p.p1 }[n === 'mc' ? 'mc' : 'm1'] : null) || p.h0 || [0, -60, 90];
const AROUND = [0, 5, 10, 16, 23, 31, 40].flatMap((a) => [0, 6, -6, 13, 22].map((b) => [a, b])).concat([[-6, 0], [-12, 0]], [6, 12, 18, 25, 33].flatMap((c) => [[0, 0, c], [0, 8, c], [0, -8, c], [12, 0, c]])).sort((a, b) => hypot(...a) - hypot(...b));
function extra(h, body, c, x) {
  const V = EXTRA[c].v[x.id]; if (!V) return []; const [from, , at] = V, [k, ix] = from.split('.'), L = ix.split('+').map((i) => made(k)[+i]), foot = L[0].foot, size = 1 + 0.45 * max(-1, min(1, x.size || 0)), up = max(-1, min(1, x.up || 0)), side = max(-1, min(1, x.side || 0)), tilt = max(-1, min(1, x.tilt || 0)) * 35 * PI / 180, pair = !!L[0].two, A = foot.at.slice(); let to, D = [0, 0, 0];
  if (at) { const a = spot(half(k).p, at), b = spot(h.p, at); to = A.map((q, d) => q + b[d] - a[d] + (d === 0 ? (pair ? 12 * side : 0) : 0)); to[2] += 10 * up; if (!pair) to[0] = A[0]; }
  else {
    const [d0] = dirOf(A), hh = ray(home(k), d0); let d = turn(d0, 0, up * 26 * PI / 180); if (pair) d = turn(d, 2, -side * 24 * PI / 180);
    // patka musí celá ležet na masce, jinak se kus posune na nejbližší místo, kde leží
    const off = hh === null ? 0 : dirOf(A)[1] - hh, fits = (d) => { const t = ray(body, d); if (t === null) return 0; to = EYE.map((e, i) => e + d[i] * (t + off)); for (let i = 0; i < foot.n; i++) { const [dv, lv] = dirOf(put([0, 1, 2].map((q) => L[0].P[3 * i + q]))), tv = ray(body, dv); if (tv === null || tv < lv - 1) return 1; } return 2; };
    let best = null; for (const [a, b, c = 0] of pair ? AROUND : AROUND.filter((q) => !q[1] && !q[2])) { const v = turn(turn(turn(d, 0, a * PI / 180), 2, b * PI / 180), 1, -c * PI / 180), f = fits(v); if (f && (!best || f > best.f)) best = { f, to }; if (f === 2) break; } if (!best) return []; to = best.to;
  }
  function put(v) { let q = v.map((y, d) => (y - A[d]) * size); q = turn(q, 0, up * 12 * PI / 180 * (at ? 0 : 1)); q = pair ? turn(q, 2, -tilt) : turn(q, 0, tilt); return q.map((y, d) => y + to[d]); }
  return L.map((m) => { const P = m.P.slice(), n = P.length / 3, two = !!m.two; for (let i = 0; i < n; i++) { const s = two && i >= n / 2 ? -1 : 1, v = put([s * P[3 * i], P[3 * i + 1], P[3 * i + 2]]); P[3 * i] = s * v[0]; P[3 * i + 1] = v[1]; P[3 * i + 2] = v[2]; } return { ...m, P, half: undefined }; });
}

// Ze zadání udělá kusy jako hotová maska: obličej a k němu usazené doplňky
export function build(o) {
  const h = settle(shape(o.fam === 'z' ? snout(o) : face(o), o), o.fam), out = []; if (src(o.v.oci) === 'gas') ring(h); const bare = h.copy(); if (!['skull', 'alien'].includes(src(o.v.nos)) && !['pig', 'elephant', 'shark', 'jelenlebka', 'vranilebka'].includes(src(o.v.cenich))) nares(h); out.push(h.mesh()); const X = Object.entries(o.x || {}).filter(([, x]) => x?.id); if (X.length) { const body = skin(bare); for (const [c, x] of X) out.push(...extra(bare, body, c, x)); } return out;
}
// obruba brýlí kolem očí
function ring(h) { const c = [0, 1, 2].map((d) => EYES.reduce((s, k) => s + h.p[k][d], 0) / 6); for (const k of EYES) h.p['g' + k] = h.p[k].map((x, d) => (d === 2 ? c[2] + (x - c[2]) * 0.55 + 14 : c[d] + (x - c[d]) * 0.93)); EYES.forEach((k, i) => h.f.push([k, EYES[(i + 1) % 6], 'g' + EYES[(i + 1) % 6], 'g' + k])); h.seam(-1, 'ei u1 u2 eo l1 l2 ei, ei gei').seam(0, 'eo geo'); }

// Náhodná maska: části z různých předloh, posuvníky jen mírně
export function dice(fam, rnd = Math.random) {
  fam ||= rnd() < 0.5 ? 'h' : 'z'; const o = empty(fam), pick = (L) => L[Math.floor(rnd() * L.length)], P = PARTS[fam]; for (const r in P) { o.v[r] = pick(P[r].v)[0]; o.s[r] = Object.fromEntries(P[r].s.map(([k]) => [k, rnd() < 0.5 ? 0 : +(rnd() * 1.2 - 0.6).toFixed(2)])); }
  for (const [c, chance] of [['usi', fam === 'z' ? 0.85 : 0.35], ['rohy', 0.45], ['zuby', 0.4], ['ozdoby', 0.3]]) if (rnd() < chance && !(c === 'zuby' && ['eagle', 'raven', 'duck', 'owl', 'elephant'].includes(o.v.cenich))) o.x[c] = { id: pick(Object.keys(EXTRA[c].v)), size: +(rnd() * 0.8 - 0.4).toFixed(2), up: 0, side: 0, tilt: +(rnd() * 0.6 - 0.3).toFixed(2) }; return o;
}
