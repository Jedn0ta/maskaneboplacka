// Výpočet střihu mimo hlavní vlákno: rozložení, listy, PDF a SVG
import { layFlat, reshape } from './flat.js';
import { glue } from './glue.js';
import { lom } from './cuts.js';
import { seatLines } from './seat.js';
import { drawPiece } from './pattern.js';
import { pack } from './pack.js';
const ROOM = 9;
// řádky legendy: číslo, jméno, kolikrát vyříznout, listy, rozměr
function partsOf(lay, draw, o, nm, ct, whole) {
  const { W, H } = lay, out = [];
  for (const p of lay.place) { const g = lay.groups[p.g], dr = draw.get(p.id); if (!g || !dr) continue; const c0 = Math.max(0, Math.floor(p.x / W)), c1 = Math.min(g.cols - 1, Math.floor((p.x + dr.w) / W)), r0 = Math.max(0, Math.floor(p.y / H)), r1 = Math.min(g.rows - 1, Math.floor((p.y + dr.h) / H)), S = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) S.push(g.first + r * g.cols + c + 1); const n = ct(p.id) * (o.sym && !whole?.has(p.id) ? 2 : 1);
    out.push({ id: p.id, n: nm(p.id), cnt: n + '×', sheet: S.length > 2 ? `${S[0]}–${S[S.length - 1]}` : S.join(', '), size: `${Math.round(dr.w)} × ${Math.round(dr.h)}` }); }
  return out;
}
// obrys rozšířený o okraj (konvexní obal s kruhy kolem bodů)
function widen(P, r) { const Q = []; for (const p of P) for (let i = 0; i < 12; i++) Q.push([p[0] + r * Math.cos(i * Math.PI / 6), p[1] + r * Math.sin(i * Math.PI / 6)]); Q.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), L = [], U = []; for (const p of Q) { while (L.length > 1 && cr(L[L.length - 2], L[L.length - 1], p) <= 0) L.pop(); L.push(p); } for (const p of [...Q].reverse()) { while (U.length > 1 && cr(U[U.length - 2], U[U.length - 1], p) <= 0) U.pop(); U.push(p); } return L.slice(0, -1).concat(U.slice(0, -1)); }
const turnBox = (P, a) => { const c = Math.cos(a), s = Math.sin(a); let x = Infinity, y = Infinity; for (const p of P) { x = Math.min(x, p[0] * c - p[1] * s); y = Math.min(y, -(p[0] * s + p[1] * c)); } return [x, y]; };
import { assign, bounds, shaped, twins } from './place.js';
import { PAPER, sheet, cover, where, legend, guide, pdf, svg } from './out.js';

let last = null; const name = (n) => 'A' + (n + 1);
async function run(d) {
  if (d.op === 'flat') {
    const m = { P: d.P, T: d.T, S: new Set(d.S), H: new Set(), sel: new Uint8Array(d.T.length / 3) };
    const res = last?.k === d.k ? last.res : layFlat(m, { scale: d.scale, foam: d.foam, bend: d.bend, sym: d.sym, step: d.step }), num = res.pieces.map((p) => (p.f0 === undefined ? -1 : d.label[p.f0])), { W, H } = PAPER[d.paper], ok = res.pieces.filter((p) => p.loops.length);
    const base = ok.map((p) => ({ id: p.id, n: num[p.id], v: p.loops.map((L) => L.map((e) => e.sv)), nb: p.loops.map((L) => L.map((e) => (e.nb < 0 ? e.nb : num[e.nb]))), loops: p.loops.map((L) => Float64Array.from(L.flatMap((e) => e.p0 || e.p))) })), by = new Map(base.map((p) => [p.id, p])), seat = new Map(), rep = new Map(),  names = [], counts = new Map(); for (const s of d.seats || []) for (const [pid, o] of seatLines(res, d.T, s.g)) (seat.get(pid) || seat.set(pid, []).get(pid)).push({ t: s.t, ...o });
    { const same = d.once && base.length > 1 ? twins(base.filter((p) => !seat.has(p.id))) : null; for (const p of base) rep.set(p.n, same?.get(p.n) ?? p.n); } const solo = base.filter((p) => rep.get(p.n) === p.n), as = assign(solo, d.mat, d.paper, W, H), ek = JSON.stringify([...as.D]);
    { const own = [], seq = []; for (const p of [...solo].sort((a, b) => a.n - b.n)) { const q = d.parts?.[p.n] ?? 0; seq[q] = (seq[q] || 0) + 1; own[p.n] = (d.names?.[p.n] || 'A1').replace(/\d+$/, '') + seq[q]; } for (const [n, r] of rep) { names[n] = own[r]; counts.set(r, (counts.get(r) || 0) + 1); } }
    reshape(res, as.D); const nm = (i) => names[num[i]] || name(num[i]), ct = (i) => counts.get(rep.get(num[i])) || 1, only = new Set(solo.map((p) => p.id));
    for (const p of ok) for (const a of [0, 1]) { const V = p.loops[0].map((e) => e.p[a]), w = V.reduce((x, y) => Math.max(x, y), -Infinity) - V.reduce((x, y) => Math.min(x, y), Infinity); if (!(w < 4500)) throw new Error(`Díl ${nm(p.id)} je delší než 4,5 metru, na listy se nerozloží. Zmenši ho nebo vrať poslední úpravu.`); }
    // díl, který přes střed plynule pokračuje (bez lomu), se nekreslí na půlky: vyřízne se vcelku podle čerchované čáry
    const whole = new Map(); if (d.sym && !as.fixed) { const midOf = new Map(); for (const c of res.chains) if (c.mid && c.ok) { const q = c.side.find((z) => !z.twin); if (!q) continue; const m = midOf.get(q.piece); midOf.set(q.piece, m ? null : c); }
      for (const [id, c] of midOf) { if (!c || !only.has(id) || Math.max(...c.at.map(Math.abs)) > 12) continue; const L = res.pieces[id].loops[0]; if (!L) continue; const k = L.findIndex((e, i) => e.nb === -2 && L[(i + L.length - 1) % L.length].nb !== -2); if (k < 0) continue; const R2 = [...L.slice(k), ...L.slice(0, k)], j = R2.findIndex((e) => e.nb !== -2); if (j < 1 || R2.slice(j).some((e) => e.nb === -2)) continue;
        const a = R2[0].p, b = R2[j].p, u = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...u); if (l < 8) continue; const dev = Math.max(...R2.slice(0, j + 1).map((e) => Math.abs((e.p[0] - a[0]) * u[1] - (e.p[1] - a[1]) * u[0]) / l)); if (dev > Math.max(1.5, 0.012 * l)) continue;
        const Q = R2.slice(j).map((e) => e.p).concat([a]), fl = (q) => { const t = ((q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]) / (l * l), f = [a[0] + t * u[0], a[1] + t * u[1]]; return [2 * f[0] - q[0], 2 * f[1] - q[1]]; }; whole.set(id, { line: [a, b], full: [...Q, ...Q.slice(1, -1).reverse().map(fl)] }); } }
    const look = { foam: d.foam, bevel: d.bevel, name: nm, title: (i) => d.titles?.[num[i]]?.[ct(i) > 1 ? 1 : 0] || '', count: ct, seats: (i) => seat.get(i), rank: (i) => num[i], sym: !!d.sym };
    // malé díly, na které se popisky nevejdou: na papíru kolem nich zůstane místo na čísla vně obrysu
    const rest = as.fixed ? as.left : solo, roomy = new Set(rest.filter((q) => res.pieces[q.id].area < 9000 && drawPiece(res, res.pieces[q.id], 0, { ...look, whole: whole.get(q.id) && { ...whole.get(q.id) } }).tight).map((q) => q.id)), outline = (id) => whole.get(id)?.full || res.pieces[id].loops[0].map((e) => e.p);
    const lay = pack(rest.map((q) => ({ id: q.id, P: roomy.has(q.id) ? widen(outline(q.id), ROOM) : outline(q.id) })), W, H, 3, as.fixed && { ...as.fixed, place: as.fixed.place.map((q) => ({ ...q, P: res.pieces[q.id].loops[0].map((e) => e.p) })) });
    for (const q of lay.place) if (roomy.has(q.id)) { const a = turnBox(outline(q.id), q.angle), b = turnBox(widen(outline(q.id), ROOM), q.angle); q.x += a[0] - b[0]; q.y += a[1] - b[1]; }
    const old = last && last.k === d.k && last.ek === ek && last.d.bevel === d.bevel && last.d.once === d.once ? last : null, an = new Map(lay.place.map((p) => [p.id, p.angle])), draw = new Map(ok.filter((p) => only.has(p.id)).map((p) => [p.id, old && old.an.get(p.id) === an.get(p.id) ? old.draw.get(p.id) : drawPiece(res, p, an.get(p.id), { ...look, room: roomy.has(p.id) ? ROOM : 0, whole: whole.get(p.id) && { ...whole.get(p.id) } })]));
    for (const q of lay.place) { const W = whole.get(q.id), b = bounds(W ? Float64Array.from(W.full.flat()) : shaped(by.get(q.id), as.D.get(q.id)), q.angle); q.ox = q.x - b.x0; q.oy = q.y - b.y0; } // díl vcelku leží podle celého obrysu
    last = { whole: new Set(whole.keys()), nm, ct, only, part: (i) => d.parts?.[num[i]] ?? 0, k: d.k, ek, an, m: { P: d.P, T: d.T }, res, num, lay, draw, d: { ...d, P: null, T: null, S: null, label: null, seats: (d.seats || []).length } };
    const uv = new Float32Array(2 * d.T.length); for (let i = 0; i < d.T.length; i++) { uv[2 * i] = res.U[2 * res.cv[i]]; uv[2 * i + 1] = res.U[2 * res.cv[i] + 1]; }
    const out = ok.filter((p) => only.has(p.id)).map((p) => ({ n: num[p.id], loops: p.loops.map((L, l) => ({ P: Float64Array.from(L.flatMap((e) => e.p)), Q: by.get(p.id).loops[l], v: Int32Array.from(L, (e) => e.sv), nb: Int32Array.from(L, (e) => (e.nb < 0 ? e.nb : rep.get(num[e.nb]) ?? num[e.nb])), c: Uint8Array.from(L, (e, i) => ((as.ctl.get(p.id) || []).some(([x, y]) => x === l && y === i) ? 2 : e.sv < d.n0 ? 1 : 0)) })) }));
    return { lay: { ...lay, place: lay.place.map((p) => ({ ...p, id: num[p.id] })) }, draw: [...draw].map(([i, q]) => [num[i], q]), out, uv, names, rep: [...rep], counts: [...counts], lost: as.lost, hand: !!as.fixed, pieces: res.pieces.map((p) => ({ n: num[p.id], area: p.area, stretch: p.stretch || 0, gap: p.gap, flips: p.flips || 0, cross: !!p.cross, problem: p.problem })) };
  }
  // rychlý odhad slepení na hrubší síti, aby pohled nečekal na celý střih
  if (d.op === 'quick') { const m = { P: d.P, T: d.T, S: new Set(d.S), H: new Set(), sel: new Uint8Array(d.T.length / 3) }, s = d.scale, res = layFlat(m, { scale: s, foam: d.foam, bend: d.bend, sym: d.sym, step: d.step }); return { P: glue({ T: d.T, P: Float64Array.from(d.P, (x) => x * s) }, res, (c, i, t) => lom(c, i, t, d.bevel), { sym: d.sym && { axis: d.sym.axis, at: d.sym.at * s }, foam: d.foam, strap: d.strap, steps: 90 }).P.map((x) => x / s) }; }
  const { lay, draw, d: o, num, nm, ct, only, part } = last;
  if (d.op === 'glue') { const s = o.scale, q = glue({ T: last.m.T, P: Float64Array.from(last.m.P, (x) => x * s) }, last.res, (c, i, t) => lom(c, i, t, o.bevel), { sym: o.sym && { axis: o.sym.axis, at: o.sym.at * s }, foam: o.foam, strap: !!d.strap }); return { P: q.P.map((x) => x / s), mean: q.mean, max: q.max, parts: q.parts.map((p) => [num[p.id], p.mean, p.max]) }; }
  if (d.op === 'svg') return svg(lay, draw, nm);
  const sh = [cover(lay, draw, o.paper, { ...d.cover, whole: last.whole.size, sym: !!o.sym, bevel: o.bevel, seats: o.seats, dup: draw.size < last.res.pieces.filter((p) => p.loops.length).length }), ...(d.cover.where?.length ? [where(o.paper, { imgs: d.cover.where, sym: !!o.sym })] : []), ...legend(o.paper, { whole: last.whole.size, sym: !!o.sym, bevel: o.bevel, seats: o.seats, parts: partsOf(lay, draw, o, nm, ct, last.whole).map((r) => ({ ...r, name: o.titles?.[num[r.id]]?.[ct(r.id) > 1 ? 1 : 0] || '' })).sort((a, b) => num[a.id] - num[b.id]) }), guide(last.res, last.m, o.paper, { scale: o.scale, sym: o.sym, foam: o.foam, circ: d.cover.circ, chest: d.cover.chest, mascot: d.cover.mascot, neck: d.cover.neck, dims: d.cover.dims, hood: d.cover.hood, name: nm, count: ct, only: (i) => only.has(i), part, seats: o.seats, rank: (i) => num[i] })]; lay.groups.forEach((g, gi) => { for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) sh.push(sheet(lay, draw, o.paper, gi, c, r)); });
  return pdf(sh, d.cover.title);
}
self.onmessage = async (e) => { try { self.postMessage({ id: e.data.id, r: await run(e.data) }); } catch (x) { self.postMessage({ id: e.data.id, err: String(x?.message || x) }); } };
