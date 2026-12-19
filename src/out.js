// Výstup: listy k tisku, PDF, SVG
import { text, textWidth, line, rect, circle, shift, bar, drop, arrow } from './pattern.js';
import { assembly, assemblyPrims } from './assembly.js';

export const PAPER = { A4: { w: 210, h: 297, W: 190, H: 262 }, A3: { w: 297, h: 420, W: 276, H: 385 }, Letter: { w: 215.9, h: 279.4, W: 194, H: 244 }, Arch: { w: 610, h: 1200, W: 590, H: 1160, roll: true } };
const FRONT = (p) => (PAPER[p].roll ? 'A4' : p); // úvodní strany jsou vždy na běžném papíru
const FLAP = 7;

// Jeden list: prvky v mm od levého horního rohu papíru
export function sheet(lay, draw, paper, gi, c, r) {
  let { w, h, W, H } = PAPER[paper]; const g = lay.groups[gi], roll = PAPER[paper].roll && g.cols * g.rows === 1; if (roll) { let a = 120, b = 60; for (const p of lay.place) if (p.g === gi) { const d = draw.get(p.id); a = Math.max(a, p.x + d.w + 3); b = Math.max(b, p.y + d.h + 3); } W = a; H = b; w = W + 20; h = H + 24; } // velký arch se ořízne podle dílů
  const ox = (w - W) / 2, oy = 14, no = (a, b) => g.first + b * g.cols + a + 1, n = no(c, r), right = c + 1 < g.cols, down = r + 1 < g.rows, left = c > 0, top = r > 0;
  const clip = [ox - (left ? 0 : 3), oy - (top ? 0 : 3), W + (left ? 0 : 3) + (right ? FLAP : 3), H + (top ? 0 : 3) + (down ? FLAP : 3)], body = [], head = [];
  for (const p of lay.place) { if (p.g !== gi) continue; const d = draw.get(p.id), x = p.x - c * W, y = p.y - r * H; if (x + d.w < -3 || y + d.h < -3 || x > W + FLAP || y > H + FLAP) continue; for (const q of d.prims) body.push(shift(q, ox + x, oy + y)); }
  const ln = (a, b, cut) => head.push(line([a, b], cut ? '#000' : '#aaa', cut ? 0.25 : 0.2, { dash: cut ? [2, 1.5] : [0.6, 1.4] }));
  const A = [ox, oy], B = [ox + W, oy], C = [ox + W, oy + H], D = [ox, oy + H]; if (top) ln(A, B, true); if (left) ln(A, D, true); if (right) ln(B, C, false); if (down) ln(D, C, false);
  const tick = (x, y) => head.push(line([[x - 3, y], [x + 3, y]], '#000', 0.2), line([[x, y - 3], [x, y + 3]], '#000', 0.2)); for (const f of [0.25, 0.75]) { if (left) tick(ox, oy + H * f); if (right) tick(ox + W, oy + H * f); if (top) tick(ox + W * f, oy); if (down) tick(ox + W * f, oy + H); }
  head.push(circle(ox + 4, oy - 7, 3.6, { f: '#111' }), text(String(n), ox + 4, oy - 7, 4, { f: '#fff' }));
  const say = []; if (left || top) say.push('Odstřihni ' + [left && 'levý', top && 'horní'].filter(Boolean).join(' a ') + ' okraj po čárkované čáře'); const nx = []; if (right) nx.push('vpravo list ' + no(c + 1, r)); if (down) nx.push('dole list ' + no(c, r + 1)); if (nx.length) say.push((say.length ? 'přilep ' : 'Přilep ') + nx.join(', '));
  head.push(text(say.length ? say.join(', ') + '.' : 'Samostatný list.', ox + 10, oy - 7, 3, { align: 0, f: '#333' }), text('100 %', ox + W, oy - 7, 3, { align: 1, f: '#333' })); { const x = ox + W - 62, y = oy - 5.5; head.push(line([[x, y - 1.5], [x, y + 1.5]], '#333', 0.25), line([[x + 50, y - 1.5], [x + 50, y + 1.5]], '#333', 0.25), line([[x, y], [x + 50, y]], '#333', 0.25), text('50 mm', x + 25, y - 2, 2.6, { f: '#333' })); }
  return { body, head, clip, w, h, n };
}

// Úvodní list: přehled, kontrolní čtverec, vysvětlivky
export function cover(lay, draw, pap, o) {
  const paper = FRONT(pap);
  const { w } = PAPER[paper], q = [], m = 12, T = (t, x, y, s = 3.4, a = {}) => q.push(text(t, x, y, s, { align: 0, ...a })), imgs = []; let y = 18;
  T(o.title, m, y, 8); y += 9; T(`${o.size}, pěna ${o.foam} mm, ${o.count}${o.circ ? `, na obvod hlavy ${String(o.circ).replace('.', ',')} cm` : ''}`, m, y, 3.6, { f: '#444' }); y += 8;
  const iw = (w - 2 * m - 6) / 2, ih = iw * 0.82; o.images.forEach((im, i) => imgs.push({ ...im, x: m + i * (iw + 6), y, w: iw, h: ih })); y += ih + 9;
  q.push(rect(m, y, 50, 50, { s: '#000', w: 0.3 })); T('50 mm', m + 25, y + 21, 5, { align: 0.5 }); T('Přeměř pravítkem.', m + 25, y + 29, 3, { align: 0.5 });
  const x = m + 58; let z = y + 3; for (const t of ['Tiskni ve skutečné velikosti (100 %), ne „přizpůsobit stránce“.', 'Když čtverec neměří 50 mm, nastav v tisku správné měřítko.', 'Díl polož na pěnu popisem nahoru. Popsaná strana bude vně.', o.sym ? 'Každý díl vyřízni dvakrát, podruhé s papírem otočeným popisem dolů.' : o.dup ? 'U stejných dílů je napsané, kolikrát je vyříznout. Ostatní jednou.' : 'Každý díl vyřízni jednou.', ...(o.sym && o.whole ? ['Díl s modrou čerchovanou čarou uprostřed vyřízni jen jednou, vcelku.'] : []), 'Značky na sousedních hranách se musí při lepení potkat.', 'Nejdřív si díly zkus slepit z papíru.']) { T(t, x, z, 3.5); z += 6.6; }
  if (z < y + 50) z = y + 50; y = z + 9;
  T('Co znamenají značky a jak se díly jmenují, je na listu Legenda.', m, y - 3, 3.5, { f: '#1b69c9' }); y += 6;
  // mapa listů
  if (lay.pages <= 60) { T('Listy', m, y, 5); y += 6; const left = PAPER[paper].h - y - 10, tot = lay.groups.reduce((s, g) => s + g.cols + 0.25, 0); let k = 0, per = null;
    for (let wrap = 1; wrap < 8; wrap++) { const P = [], lim = wrap === 1 ? tot : Math.max(tot / wrap + 0.8, ...lay.groups.map((g) => g.cols + 0.25)); let z2 = Infinity; for (const g of lay.groups) { if (z2 + g.cols + 0.25 > lim + 1e-6) { P.push([]); z2 = 0; } P[P.length - 1].push(g); z2 += g.cols + 0.25; } const k2 = Math.min((w - 2 * m) / (lim * lay.W), left / (P.reduce((a, R) => a + Math.max(...R.map((g) => g.rows)) + 0.12, 0) * lay.H), 0.2); if (k2 > k) { k = k2; per = P; } }
    let yy = y; for (const R of per) { let xx = m; for (const g of R) { const gi = lay.groups.indexOf(g); for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) q.push(rect(xx + c * lay.W * k, yy + r * lay.H * k, lay.W * k, lay.H * k, { s: '#888', w: 0.2 })); for (const p of lay.place) if (p.g === gi) q.push({ d: draw.get(p.id).cut.d.map((a) => a.map((v, i) => (i ? (i % 2 ? xx + (v + p.x) * k : yy + (v + p.y) * k) : v))), s: '#000', w: 0.15, f: '#e4e4e4', o: 'rez' }); for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) q.push(text(String(g.first + r * g.cols + c + 1), xx + (c + 0.5) * lay.W * k, yy + (r + 0.5) * lay.H * k, Math.min(7, lay.W * k * 0.45), { f: '#b3260f' })); xx += (g.cols + 0.25) * lay.W * k; } yy += (Math.max(...R.map((g) => g.rows)) + 0.12) * lay.H * k; } }
  return { body: q, head: [], clip: null, imgs, w: PAPER[paper].w, h: PAPER[paper].h };
}

// Legenda: co znamenají značky a seznam všech dílů (číslo, jméno, kolikrát, na kterém listu, rozměr)
export function legend(pap, o) {
  const paper = FRONT(pap), { w, h } = PAPER[paper], m = 12, pages = []; let q = [], y = 18;
  const T = (t, x, yy, sz = 3.4, a = {}) => q.push(text(t, x, yy, sz, { align: 0, ...a })), page = () => { pages.push({ body: q, head: [], clip: null, w, h }); q = []; y = 18; };
  T('Legenda', m, y, 7); y += 12;
  T('Značky', m, y, 5); y += 9; const col = (w - 2 * m) / 2, L = (dx, dy, d, t) => { for (const p of d) q.push(shift(p, m + dx, y + dy)); T(t, m + dx + 19, y + dy, Math.min(3.1, 3.1 * (col - 21) / textWidth(t, 3.1))); };
  const band = (a, b, hatch) => (hatch ? Array.from({ length: 10 }, (_, i) => line([[i * 1.25, -2.5], [i * 1.25, -2.5 + a + (b - a) * i / 9]], '#777', 0.25)) : [line([[0, -2.5], [11.5, -2.5], [11.5, -2.5 + b], [0, -2.5 + a]], null, 0, { close: true, f: '#dfe3ea' }), line([[0, -2.5 + a], [11.5, -2.5 + b]], '#777', 0.25, { dash: [2, 1.2] })]).concat(line([[0, -2.5], [11.5, -2.5]], '#000', 0.4)), edge = line([[0, -3], [11, -3]], '#000', 0.4), dn = { p: [5.5, -3], n: [0, 1] };
  const rows = [
    [[circle(5, -1, 3.4, { f: '#111' }), text('A1', 5, -1, 3.4, { f: '#fff' }), text('Čelo', 5, 4.2, 2.4, { f: '#12233a' })], 'Číslo a jméno dílu'],
    [[line([[12, -4], [12, 4]], '#000', 0.4), drop(5.5, 0, 3.1, [1, 0]), text('A2', 5.5, 0, 3)], 'K této hraně patří díl A2'],
    [[edge, bar(dn, -0.9, 5.4, 0.95)], 'Značka přes hranu, musí navazovat na sousední'],
    [[edge, { ...bar(dn, -0.9, 5.4, 0.7), f: '#000' }], 'Černá čárka: sem přijde spoj dvou sousedů'],
    [[edge], 'Hrana bez proužku: řež kolmo'],
    [[line(Array.from({ length: 25 }, (_, i) => [i * 0.46, 2.4 + 0.6 * Math.sin(i / 6 * 2 * Math.PI)]), '#b3260f', 0.25), text('+3 mm', 5.5, -0.6, 2.6, { f: '#b3260f' })], 'Vlnka mezi značkami: tady hranu namačkej'],
    [[...band(4, 4), arrow([5.5, -0.4], [0, 1], 1.5, '#6b7280', 'ukos')], 'Šedý proužek, šipka dovnitř: nůž podřež pod díl'],
    [[...band(4, 4, true), arrow([5.5, 0.6], [0, -1], 1.5, '#6b7280', 'ukos')], 'Čárky, šipka ven: spodek nech přesahovat'],
    [band(5, 0), 'Proužek se zužuje: nůž postupně narovnávej do kolmice'],
    ...(o.sym ? [[[line([[0, -4], [12, -4]], '#000', 0.4), text('zrcadlo', 6, -0.6, 2.6)], 'Hrana na středu: lepí se ke stejné hraně zrcadlového dílu'], [[text('1× takhle,', 6, -1.5, 2.2), text('1× zrcadlově', 6, 1.5, 2.2)], 'Díl vyřízni jednou takhle a jednou s papírem otočeným'], ...(o.whole ? [[[line([[6, -4.5], [6, 4.5]], '#1b69c9', 0.35, { dash: [3, 1, 0.7, 1] }), line([[0, -4.5], [12, -4.5], [12, 4.5], [0, 4.5]], '#000', 0.35)], 'Střed souměrného dílu: vyřízni ho jednou, vcelku']] : [])] : [[[text('vyřízni 2×', 6, 0, 2.6, { f: '#1b69c9' })], 'Stejný díl vyřízni víckrát']]),
    [[line([[1, 3.5], [8, -3.5], [12, 3.5]], '#000', 0.4, { close: true }), drop(13.4, -1.2, 1.8, [-0.83, 0.55]), text('B2', 13.4, -1.2, 1.8)], 'Malý díl: čísla sousedů stojí vně, špička ukazuje na hranu'],
    [[line([[6, 3.5], [10, -1], [13, 3.5]], '#000', 0.4, { close: true }), line([[4.2, -1.6], [9.6, 1.9]], '#111', 0.3), circle(9.6, 1.9, 0.5, { f: '#111' }), circle(2.4, -2.6, 2.4, { f: '#111' }), text('C3', 2.4, -2.6, 2.2, { f: '#fff' })], 'Číslo malého dílu stojí vedle, čárka ukazuje na díl'],
    ...(o.seats ? [[[...Array.from({ length: 4 }, (_, i) => line([[i * 3, 2.5], [i * 3 + 4, -2.5]], '#aeb4bd', 0.25)), circle(6.5, 0, 2.6, { f: '#fff', s: '#555', w: 0.35 }), text('B', 6.5, 0, 3)], 'Na vyšrafované místo se přilepí slepený kus B']] : []),
  ];
  rows.forEach(([d, t], i) => L(i % 2 ? col : 0, Math.floor(i / 2) * 11, d, t)); y += Math.ceil(rows.length / 2) * 11 + 1;
  T({ 45: 'Proužek znamená nůž nakloněný o 45°.', exact: 'Číslo u šipky je náklon nože od kolmice.', smooth: 'Nejširší proužek je náklon 45°, šířka ukazuje, o kolik se posune spodní hrana pěny.' }[o.bevel] + ' Řez veď po obrysu na popsané straně.', m, y, 3.1, { f: '#444' }); y += 12;
  // seznam dílů po sloupcích
  const head = () => { T(pages.length ? 'Díly (pokračování)' : 'Díly', m, y, 5); y += 8; }, rh = 5.6, nc = 2, cw = (w - 2 * m) / nc; head();
  const cols = [['', 0], ['Jméno', 7], ['Kusů', 50], ['List', 62], ['Rozměr', 72]]; let i = 0;
  while (i < o.parts.length) {
    const per = Math.max(1, Math.floor((h - 14 - y - 6) / rh)); for (let c = 0; c < nc; c++) { const x = m + c * cw; for (const [t, dx] of cols) T(t, x + dx, y, 2.6, { f: '#666' }); }
    for (let c = 0; c < nc && i < o.parts.length; c++) { const x = m + c * cw; for (let r = 0; r < per && i < o.parts.length; r++, i++) { const p = o.parts[i], yy = y + 5.5 + r * rh; if (r % 2 === 0) q.unshift(rect(x - 1, yy - rh / 2, cw - 3, rh, { f: '#f1f4f8' })); q.push(circle(x + 2.6, yy, 2.4, { f: '#111' }), text(p.n, x + 2.6, yy, p.n.length > 2 ? 2 : 2.4, { f: '#fff' })); T(p.name || '–', x + 7, yy, 2.9, {}); const tw = textWidth(p.name || '', 2.9); if (tw > 42) q.pop(), T(p.name, x + 7, yy, 2.9 * 42 / tw); T(p.cnt, x + 50, yy, 2.9); T(p.sheet, x + 62, yy, 2.9); T(p.size, x + 72, yy, 2.9); } }
    if (i < o.parts.length) { page(); head(); }
  }
  T(o.sym ? 'Kusů je včetně zrcadlových, souměrné díly přes střed jsou jednou. Rozměr je v milimetrech, jak díl leží na listu.' : 'Rozměr je v milimetrech, jak díl leží na listu.', m, h - 12, 2.7, { f: '#555' });
  page(); return pages;
}

// List s velkými pohledy: kde na masce který díl je a jak se jmenuje
export function where(pap, o) {
  const { w, h } = PAPER[FRONT(pap)], m = 12, q = [], T = (t, x, y, s = 3.4, a = {}) => q.push(text(t, x, y, s, { align: 0, ...a })), n = o.imgs.length, gap = 5, top = 34, W = w - 2 * m, ih = Math.min((h - top - 12 - gap * (n - 1)) / n, W * o.imgs[0].ph / o.imgs[0].pw), iw = ih * o.imgs[0].pw / o.imgs[0].ph;
  T('Kde je který díl', m, 18, 7); T(o.sym ? 'Čísla jsou shora dolů a od středu ke straně. Druhá půlka je stejná, jen zrcadlově.' : 'Čísla jsou shora dolů a od středu ke straně.', m, 26, 3.4, { f: '#444' });
  return { body: q, head: [], clip: null, w, h, imgs: o.imgs.map((im, i) => ({ ...im, x: m + (W - iw) / 2, y: top + i * (ih + gap), w: iw, h: ih })) };
}

// Přehled skládání: kam který díl patří a v jakém měřítku tisknout pro jinou velikost
export function guide(res, mesh, pap, o) {
  const { w, h } = PAPER[FRONT(pap)], m = 12, q = [], T = (t, x, y, s = 3.4, a = {}) => q.push(text(t, x, y, s, { align: 0, ...a })); let y = 18;
  T('Jak k sobě díly patří', m, y, 7); y += 8; T(o.sym ? 'Bílé díly jsou popsané, šedé jsou jejich zrcadlové kopie. Šipky spojují hrany, které se lepí k sobě.' : 'Díly vedle sebe. Které hrany se lepí k sobě, říkají čísla sousedů přímo na dílech.', m, y, 3.4, { f: '#444' }); y += 8; if (o.seats) { T('Každé písmeno je samostatný kus. Slep ho zvlášť a nakonec ho přilep na vyšrafované místo se stejným písmenem.', m, y - 2, 3.2, { f: '#444' }); y += 5; }
  const room = h - y - 66, A = assemblyPrims(assembly(res, mesh, o), m, y, w - 2 * m, room); q.push(...A.out); y = Math.min(h - 62, y + A.h + 10);
  T('Postup', m, y, 5); let z = y + 8; for (const t of ['Vystřihni díly z papíru, obkresli na pěnu a přenes značky.', 'Vyřízni je ostrým nožem, úkosy podle šipek.', 'Na obě hrany nanes kontaktní lepidlo, nech zavadnout.', 'Lep od středu ven, značku na značku.', 'Hranu s +mm při lepení postupně vmačkávej.', ...(o.hood ? ['Zadní středový spoj nelep, dej na něj suchý zip.'] : []), ...(o.chest ? ['Boky a ramena spoj suchým zipem nebo přezkami, nelep je.'] : []), ...(o.mascot ? [o.neck ? 'Průzor v krku podlep černou síťkou, hlavu vystředíš pěnou.' : 'Oči zevnitř podlep černou síťkou, hlavu vypodlož pěnou.'] : []), 'Hotový kus krátce nahřej, zatáhnou se póry.', 'Spoje zatmel, pak základ a barva.', 'Lep a nahřívej ve větrané místnosti.']) { q.push(circle(m + 1, z, 0.6, { f: '#1d6fd1' })); T(t, m + 4, z, 3.2); z += 6; }
  const R = [0.8, 0.9, 1, 1.1, 1.2], n = (v) => (Math.round(v * 10) / 10).toString().replace('.', ','), x = w - m - 78; T('Jiná velikost', x, y, 5); let t = y + 8; const cols = [['Tisk', 0], [o.circ ? 'Obvod hlavy' : o.chest ? 'Hrudník' : 'Výška', 22], [o.circ || o.chest ? 'Výška' : 'Šířka', 52]]; for (const [a, b] of cols) T(a, x + b, t, 2.9, { f: '#555' });
  for (const k of R) { t += 6; if (k === 1) q.unshift(rect(x - 2, t - 3, 80, 6, { f: '#e3eefb' })); const a = o.circ || o.chest ? [(o.circ || o.chest) * k, o.dims[1] * k] : [o.dims[1] * k, o.dims[0] * k]; T(Math.round(k * 100) + ' %', x, t, 3.3); T(n(a[0]) + ' cm', x + 22, t, 3.3); T(n(a[1]) + ' cm', x + 52, t, 3.3); }
  T(`Měřítko se nastavuje v okně tisku. Pěna zůstává ${o.foam} mm.`, x, t + 7, 2.7, { f: '#555' });
  return { body: q, head: [], clip: null, w, h };
}

const hex = (c) => { const v = c.length === 4 ? [...c.slice(1)].map((x) => x + x) : c.slice(1).match(/../g); return v.map((x) => (parseInt(x, 16) / 255).toFixed(3)).join(' '); };
const zip = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

export async function pdf(sheets, title) {
  const K = 72 / 25.4, enc = new TextEncoder(), obj = [null, null, null], n = (v) => String(+v.toFixed(3)), utf16 = (s) => '<FEFF' + [...s].flatMap((c) => c.split('')).map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase() + '>';
  const add = (dict, data) => { obj.push({ dict, data }); return obj.length; }, kids = [];
  for (const s of sheets) {
    const X = (x) => n(x * K), Y = (y) => n((s.h - y) * K), o = ['1 j 1 J'], paint = (L) => { for (const p of L) { if (!p.s && !p.f) continue; if (p.s) o.push(`${hex(p.s)} RG ${n(p.w * K)} w [${(p.dash || []).map((d) => n(d * K)).join(' ')}] 0 d`); if (p.f) o.push(`${hex(p.f)} rg`); for (const c of p.d) o.push(c[0] === 'Z' ? 'h' : c.slice(1).map((v, i) => (i % 2 ? Y(v) : X(v))).join(' ') + (c[0] === 'M' ? ' m' : c[0] === 'L' ? ' l' : ' c')); o.push(p.s && p.f ? 'B' : p.s ? 'S' : 'f'); } };
    const res = []; (s.imgs || []).forEach((im, i) => { const id = add(`/Type/XObject/Subtype/Image/Width ${im.pw}/Height ${im.ph}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`, im.jpeg); res.push(`/I${i} ${id} 0 R`); o.push(`q ${n(im.w * K)} 0 0 ${n(im.h * K)} ${X(im.x)} ${Y(im.y + im.h)} cm /I${i} Do Q`); });
    if (s.clip) { const [x, y, w, h] = s.clip; o.push(`q ${X(x)} ${Y(y + h)} ${n(w * K)} ${n(h * K)} re W n`); } paint(s.body); if (s.clip) o.push('Q'); o.push('1 j 1 J'); paint(s.head);
    const c = add('/Filter/FlateDecode', await zip(enc.encode(o.join('\n')))); kids.push(add(`/Type/Page/Parent 2 0 R/MediaBox[0 0 ${n(s.w * K)} ${n(s.h * K)}]/Resources<</XObject<<${res.join('')}>>>>/Contents ${c} 0 R`));
  }
  obj[0] = { dict: '/Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>' }; obj[1] = { dict: `/Type/Pages/Count ${kids.length}/Kids[${kids.map((k) => k + ' 0 R').join(' ')}]` }; obj[2] = { dict: `/Title ${utf16(title)}/Creator ${utf16('Pěnkava')}` };
  const out = [enc.encode('%PDF-1.5\n%áé\n')], at = []; let len = out[0].length; const w = (b) => { const u = typeof b === 'string' ? enc.encode(b) : b; out.push(u); len += u.length; };
  obj.forEach((x, i) => { at.push(len); w(`${i + 1} 0 obj\n<<${x.dict}${x.data ? `/Length ${x.data.length}` : ''}>>\n`); if (x.data) { w('stream\n'); w(x.data); w('\nendstream\n'); } w('endobj\n'); });
  const x0 = len; w(`xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${at.map((a) => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${obj.length + 1}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x0}\n%%EOF`);
  return new Blob(out, { type: 'application/pdf' });
}

export const svgPath = (d) => d.map((c) => c[0] + c.slice(1).map((v) => +v.toFixed(3)).join(' ')).join('');
// Celý střih vcelku, vrstvy zvlášť pro řezání, úkosy, značky a popisky
export function svg(lay, draw, name) {
  const gap = 12, pos = []; let y = 0, w = 0; lay.groups.forEach((g) => { pos.push(y); y += g.rows * lay.H + gap; w = Math.max(w, g.cols * lay.W); });
  const L = { rez: [], ukos: [], znacky: [], popisky: [] }; for (const p of lay.place) { const by = {}; for (const q of draw.get(p.id).prims) (by[q.o] ||= []).push(`<path d="${svgPath(shift(q, p.x, p.y + pos[p.g]).d)}" fill="${q.f || 'none'}"${q.f ? ' fill-rule="nonzero"' : ''}${q.s ? ` stroke="${q.o === 'rez' ? '#ff0000' : q.s}" stroke-width="${q.o === 'rez' ? 0.1 : q.w}"${q.dash ? ` stroke-dasharray="${q.dash.join(' ')}"` : ''}` : ''}/>`); for (const k in by) L[k].push(`<g id="${k}-${name(p.id)}">${by[k].join('')}</g>`); }
  const H = y - gap; return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${w}mm" height="${H}mm" viewBox="0 0 ${w} ${H}" stroke-linejoin="round" stroke-linecap="round">\n${Object.entries(L).map(([k, v]) => `<g id="${k}" inkscape:groupmode="layer" inkscape:label="${k}">${v.join('\n')}</g>`).join('\n')}\n</svg>\n`;
}
