import * as M from './mesh.js';
import { hornAxis, hornStrips } from './horn.js';
import { proposeSeams, findSymmetry } from './segment.js';
import { readFile, normalize, prepare, projector, trim, retidy } from './prepare.js';
import { sampleHorn, sampleMask, sampleBall, maskCuts } from './samples.js';
import { layFlat } from './flat.js';
import { drawPiece } from './pattern.js';
import { pack } from './pack.js';
import { PAPER, sheet, cover, pdf, svg } from './out.js';
import { Sheets } from './sheets.js';
import { View, COL, stand } from './view.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const cz = (x, d = 1) => x.toLocaleString('cs-CZ', { maximumFractionDigits: d }), num = (s) => parseFloat(String(s).replace(/\s/g, '').replace(',', '.'));
const view = new View($('#three')), stage = $('#stage');
let raw = null, name = '', step = 'model', tool = 'look', mode = 'free', live = null, hi = -1, info = null, dirty = false;
// Stav, který se vrací krokem zpět
let st = null; // { mesh, project, scale, sym, kind, circ, foam, gap, head:{y,z}, headOn, detail, smooth }
let past = [], future = [];
const snap = () => ({ ...st, head: { ...st.head }, live, mode });
const push = () => { if (st) { past.push(snap()); if (past.length > 40) past.shift(); } future = []; dirty = true; };
const restore = (s) => { const { live: l, mode: mo, ...r } = s; st = { ...r, head: { ...r.head } }; live = l; mode = mo; hi = -1; chain = []; refresh(true); };
const undo = () => { if (!past.length) return; future.push(snap()); restore(past.pop()); };
const redo = () => { if (!future.length) return; past.push(snap()); restore(future.pop()); };

let tt; const toast = (t, bad = false) => { const e = $('#toast'); e.textContent = t; e.className = bad ? 'bad' : ''; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; }, bad ? 7000 : 4200); };
const busy = async (fn) => { $('#busy').hidden = false; await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); try { return await fn(); } catch (e) { console.error(e); toast(e.message || 'Něco se nepovedlo.', true); return undefined; } finally { $('#busy').hidden = true; } };

// --- načtení --------------------------------------------------------------
async function load(r, fileName, o = {}) {
  raw = r; name = fileName;
  const detail = o.detail ?? 90, sm = o.smooth ?? 0;
  const p = await prepare(raw, detail, sm); let mesh = p.mesh;
  if (o.cuts) { for (const c of o.cuts) mesh = trim(mesh, c); mesh = retidy(mesh, p.project); raw = { ...raw, P: mesh.P.slice(), T: mesh.T.slice() }; }
  push();
  st = { mesh, project: p.project, shape: p.shape, scale: o.scale ?? 1, sym: null, kind: o.kind ?? 'mask', circ: st?.circ ?? 57, foam: st?.foam ?? 5, gap: st?.gap ?? 5, head: { x: 0, y: 0, z: 0 }, headOn: false, detail, smooth: sm, paper: st?.paper ?? 'A4', bevel: st?.bevel ?? 'exact', bend: st?.bend ?? true };
  if (!o.scale) { if (st.kind === 'prop') st.scale = guessScale(r); else fitHead(); }
  live = null; mode = o.kind === 'prop' ? 'horn' : 'free'; hi = -1; document.body.classList.remove('empty'); go('model'); view.fit([0.45, 0.28, 1]);
  const parts = M.components(mesh).count; $('#pickNote').textContent = `${name}: ${cz(raw.T.length / 3, 0)} trojúhelníků${parts > 1 ? `, ${parts} ${parts < 5 ? 'samostatné kusy' : 'samostatných kusů'}` : ''}.`;
}
// Jednotky v souboru: když vyjde rozumná velikost v mm, věříme jí
const guessScale = (r) => { const d = 300 * r.unit; return d > 40 && d < 2500 ? r.unit : 1; };
async function open(file) {
  if (dirty && past.length > 1 && !file.name.endsWith('.placka')) { /* původní práce zůstává pod tlačítkem Zpět */ }
  await busy(async () => {
    const buf = await file.arrayBuffer();
    if (file.name.endsWith('.placka')) return openProject(new TextDecoder().decode(buf), file.name);
    await load(await readFile(file.name, buf), file.name);
  });
}
async function rebuild() {
  const had = st.mesh.S.size || st.sym || st.cut; push(); st.detail = +$('#detail').value; st.smooth = +$('#smooth').value;
  const p = await busy(() => prepare(raw, st.detail, st.smooth)); if (!p) return;
  Object.assign(st, { mesh: p.mesh, project: p.project, shape: p.shape, sym: null, cut: false }); live = null; refresh();
  if (had) toast('Výběr a švy se změnou tvaru smazaly. Vrátí je tlačítko Zpět.');
}
const fmt = 'maska-nebo-placka/1';
function save() {
  if (!st) return; const { mesh: m, project, ...o } = st, k = 1e4;
  const j = JSON.stringify({ format: fmt, name, ...o, mode, P: Array.from(m.P, (x) => Math.round(x * k) / k), T: Array.from(m.T), S: [...m.S].map(M.unkey) });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([j], { type: 'application/json' })); a.download = (name.replace(/\.[^.]+$/, '') || 'projekt') + '.placka'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); dirty = false; toast('Projekt uložen.');
}
function openProject(txt) {
  let j; try { j = JSON.parse(txt); } catch { throw new Error('Soubor projektu je poškozený.'); } if (j.format !== fmt) throw new Error('Tohle není projekt z Masky nebo placky.');
  const mesh = M.makeMesh(j.P, j.T), n = j.P.length / 3; if (j.T.some((v) => !(v >= 0 && v < n))) throw new Error('Soubor projektu je poškozený.');
  for (const [a, b] of j.S) mesh.S.add(M.key(a, b)); const { P, T, S, format, name: nm, mode: mo, ...o } = j;
  push(); raw = { P: mesh.P.slice(), T: mesh.T.slice(), unit: 1 }; name = nm; st = { paper: 'A4', bevel: 'exact', bend: true, ...o, mesh, project: projector(mesh) }; if (!PAPER[st.paper]) st.paper = 'A4'; mode = mo === 'horn' ? 'horn' : 'free'; live = null; document.body.classList.remove('empty');
  $('#pickNote').textContent = `Otevřený projekt: ${name}`; go('seams'); view.fit([0.45, 0.28, 1]); dirty = false;
}

// --- velikost -------------------------------------------------------------
const size = () => { const b = M.bbox(st.mesh.P), s = b.size.slice(); if (st.sym) { const a = st.sym.axis; s[a] = 2 * Math.max(Math.abs(b.lo[a] - st.sym.at), Math.abs(b.hi[a] - st.sym.at)); } return s.map((x) => x * st.scale); };
const headDim = (c) => ({ w: 1.58 * c / 5.7, h: 2.25 * c / 5.7, l: 2 * c / 5.7 }); // cm z obvodu v cm, poměry průměrné dospělé hlavy
function fitHead() { const w = headDim(st.circ).w * 10, want = w + 2 * (st.foam + st.gap); st.scale *= want / size()[0]; st.headOn = true; placeHead(); }
// Poloha hlavy je v mm vůči modelu, takže drží i po odebrání části
function placeHead() { const b = size(), d = headDim(st.circ), o = stand(M.bbox(st.mesh.P), st.scale, st.sym), helmet = st.kind === 'helmet'; st.head = { x: -o[0], y: (helmet ? b[1] - d.h * 4.8 - st.foam - st.gap : b[1] * 0.53) - o[1], z: (helmet ? 0 : b[2] / 2 - d.l * 4.7 - st.foam - st.gap - 18) - o[2] }; }

// --- vykreslení stavu -----------------------------------------------------
function order(info) { // číslování shora dolů, zleva doprava
  const s = [...info].sort((a, b) => (Math.round((b.c[1] - a.c[1]) / 14) || a.c[0] - b.c[0])), o = []; s.forEach((p, i) => { o[p.id] = i; }); return o;
}
function refresh(sync = true) {
  if (!st) return; const seams = step === 'seams' || step === 'flat';
  if (seams && info?.mesh !== st.mesh) { info = M.pieces(st.mesh); info.mesh = st.mesh; info.order = order(info.info); }
  const o = { scale: st.scale, sym: st.sym, sel: step === 'part', tint: $('#tint').checked };
  if (seams) Object.assign(o, { piece: info.id, order: info.order, hi, near: hi >= 0 ? new Set(info.info[hi]?.nb.keys()) : null, loose: info.dangling });
  view.show(st.mesh, o); view.setHead(st.headOn && st.kind !== 'prop' && step === 'size' ? { circ: st.circ * 10, ...st.head } : null);
  view.axis(step === 'seams' && live?.type === 'horn' ? live.ax.C : null); anchors(); if (sync) ui(); panel(); labels(); hint(); if (step === 'flat') showFlat();
}
function ui() {
  $('#undo').disabled = !past.length; $('#redo').disabled = !future.length; $('#save').disabled = false;
  $('#detail').value = st.detail; $('#smooth').value = st.smooth; outs();
  const b = size(); ['dx', 'dy', 'dz'].forEach((k, i) => { if (document.activeElement !== $('#' + k)) $('#' + k).value = cz(b[i] / 10); });
  $('#circ').value = cz(st.circ); $('#gap').value = cz(st.gap); $('#headOn').checked = st.headOn; const bb = M.bbox(st.mesh.P); for (const [i, d] of [['#headY', 1], ['#headZ', 2]]) { const e = $(i), c = bb.mid[d] * st.scale; e.min = Math.round(c - 200); e.max = Math.round(c + 200); e.value = st.head[d === 1 ? 'y' : 'z']; }
  const press = (id, v) => $$(`#${id} button`).forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === String(v)));
  press('paper', st.paper); press('bevel', st.bevel); $('#bend').checked = st.bend; press('kind', st.kind); press('foam', st.foam); press('mode', mode);
  $$('.headonly').forEach((e) => { e.hidden = st.kind === 'prop'; }); $('.headpos').hidden = !st.headOn || st.kind === 'prop'; $('#headOn').parentElement.hidden = st.kind === 'prop';
  $$('[data-mode]').forEach((e) => { e.hidden = e.dataset.mode !== mode; });
  $('#half').textContent = st.sym ? 'Vrátit celý model' : 'Pracovat jen s půlkou'; const any = st.mesh.sel.some((x) => x); for (const i of ['keep', 'drop', 'unsel']) $('#' + i).disabled = !any;
  $$('[data-tool]').forEach((e) => e.setAttribute('aria-pressed', e.dataset.tool === tool)); $('#brushRow').hidden = tool !== 'brush'; $('#visRow').hidden = tool !== 'lasso';
  $('#hornGo').textContent = live?.type === 'horn' ? 'Rozdělit znovu' : 'Rozdělit na pruhy';
}
function outs() {
  $('#detailOut').textContent = st ? `${cz(st.shape, 0)} plošek` : ''; $('#smoothOut').textContent = $('#smooth').value; $('#brushOut').textContent = `${$('#brush').value} mm`; $('#countOut').textContent = $('#count').value + (st?.sym ? ' na půlku' : '');
  const n = +$('#strips').value; $('#turn').max = Math.round(360 / n) - 1; $('#stripsOut').textContent = n; $('#turnOut').textContent = $('#turn').value + '°'; $('#crossOut').textContent = $('#cross').value;
}
const label = (i) => 'A' + (info.order[i] + 1);
function panel() {
  if ((step !== 'seams' && step !== 'flat') || !info) return; const fl = step === 'flat' ? flat?.res : null; const s2 = st.scale * st.scale / 100, L = [...info.info].sort((a, b) => info.order[a.id] - info.order[b.id]);
  $('#pcount').textContent = L.length; const d = $('#pinfo'); d.replaceChildren(); const add = (t, bad) => { const p = document.createElement('p'); p.textContent = t; if (bad) p.className = 'bad'; d.append(p); };
  add(`Plocha ${cz(L.reduce((s, p) => s + p.area, 0) * s2 * (st.sym ? 2 : 1), 0)} cm²${st.sym ? ' i s druhou půlkou' : ''}, pěna ${st.foam} mm.`);
  if (info.dangling.size && step === 'flat') add('Nedokončený šev je na střihu jako zástřih.');
  if (info.dangling.size && step === 'seams') {
    add('Oranžový šev nikde nekončí. Dotáhni ho k jinému švu nebo k okraji, jinak díl nerozdělí.', true);
    const b = document.createElement('button'); b.textContent = 'Dotáhnout za mě'; b.id = 'join'; b.onclick = joinEnds; d.append(b);
  }
  if (hi >= 0 && info.info[hi]) add(`${label(hi)} sousedí s ${[...info.info[hi].nb.keys()].sort((a, b) => info.order[a] - info.order[b]).map(label).join(', ') || 'ničím'}.`);
  const ul = $('#plist'); ul.replaceChildren();
  for (const p of L) {
    const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('span'); n.textContent = label(p.id); t.textContent = `${cz(p.area * s2, p.area * s2 < 10 ? 1 : 0)} cm²`; b.append(n, t);
    const w = fl ? flatNote(fl.pieces[p.id], t) : p.chi === 2 ? 'Uzavřený dokola, přidej šev' : p.chi <= 0 ? 'Má v sobě otvor nebo obepíná trubku' : p.area * s2 < 2 ? 'Hodně malý díl' : ''; if (w) { const s = document.createElement('small'); s.textContent = w; b.append(s); }
    b.setAttribute('aria-pressed', p.id === hi); b.onclick = () => { hi = hi === p.id ? -1 : p.id; refresh(); }; li.append(b); ul.append(li);
  }
}
let lab = [];
function labels() {
  const box = $('#labels'); box.replaceChildren(); lab = []; if ((step !== 'seams' && step !== 'flat') || !info || info.info.length > 80) return;
  const { C, N } = M.faceData(st.mesh), best = info.info.map(() => [-1, Infinity]);
  for (let f = 0; f < info.id.length; f++) { const p = info.id[f], c = info.info[p].c, d = Math.hypot(C[3 * f] - c[0], C[3 * f + 1] - c[1], C[3 * f + 2] - c[2]); if (d < best[p][1]) best[p] = [f, d]; }
  info.info.forEach((p) => { const f = best[p.id][0], e = document.createElement('b'); e.textContent = label(p.id); if (p.id === hi) e.className = 'hi'; box.append(e); lab.push({ e, p: [0, 1, 2].map((d) => C[3 * f + d] + 1.2 * N[3 * f + d] / st.scale) }); });
  placeLabels();
}
function placeLabels() { for (const l of lab) { const [x, y, z] = view.toScreen(l.p), on = z < 1 && view.visible(l.p); l.e.style.display = on ? '' : 'none'; if (on) l.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } }
view.after = placeLabels;

// --- střih ----------------------------------------------------------------
let flat = null; const sheets = new Sheets($('#paperview'), (id) => { hi = id === hi ? -1 : id; refresh(); });
// Poznámka k dílu: co se při lepení musí vytáhnout nebo opravit
function flatNote(p, t) {
  if (!p) return ''; if (p.problem) return 'Uzavřený dokola, do roviny nejde. Přidej šev.'; t.textContent += p.gap >= 0.95 ? `, vmáčknout do ${cz(p.gap, 0)}\u00a0mm` : ', hrany sedí';
  if (p.flips > 3) return 'Díl se nedá narovnat, rozděl ho dalším švem.'; if (p.cross) return 'V rovině se překrývá sám přes sebe. Rozděl ho, u rohu přidej příčný řez.'; if (p.stretch > 0.09) return 'Hodně kulatý díl, pěna by se musela moc natáhnout. Přidej šev.'; if (p.gap > 5) return 'Velký rozdíl hran, lepší bude přidat šev.'; return '';
}
const pname = (i) => label(i);
async function showFlat() {
  const k = [st.scale, st.foam, st.bend].join(), k2 = [k, st.bevel, st.paper].join(); if (flat?.m === st.mesh && flat.k2 === k2) { sheets.hi = hi; sheets.near = hi >= 0 ? new Set(info.info[hi]?.nb.keys()) : null; sheets.draw(); return; }
  const mesh = st.mesh; await busy(() => {
    if (st.mesh !== mesh || step !== 'flat') return; const res = flat?.m === mesh && flat.k === k ? flat.res : layFlat(mesh, { scale: st.scale, foam: st.foam, bend: st.bend, sym: st.sym });
    const { W, H } = PAPER[st.paper], ok = res.pieces.filter((p) => p.loops.length), lay = pack(ok.map((p) => ({ id: p.id, P: p.loops[0].map((e) => e.p) })), W, H), an = new Map(lay.place.map((p) => [p.id, p.angle]));
    const draw = new Map(ok.map((p) => [p.id, drawPiece(res, p, an.get(p.id), { foam: st.foam, bevel: st.bevel, name: pname, rank: (i) => info.order[i], sym: !!st.sym })]));
    flat = { m: mesh, k, k2, res, lay, draw }; sheets.hi = hi; sheets.near = null; sheets.set(lay, draw); const n = lay.pages, big = lay.groups.filter((g) => g.cols * g.rows > 1).length;
    $('#sheetNote').textContent = `${n} ${n === 1 ? 'list' : n < 5 ? 'listy' : 'listů'} a úvodní strana s přehledem. ${big ? 'Velké díly se slepí z více listů, červená čára ukazuje kde.' : 'Každý díl se vejde na jeden list.'}`; panel();
    $('#pdf').disabled = $('#svg').disabled = !ok.length; const bad = res.pieces.length - ok.length; if (bad) toast('Uzavřené díly ve střihu chybí. Vrať se na Švy a rozděl je.', true);
  });
}
const give = (blob, ext) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (name.replace(/\.[^.]+$/, '') || 'strih').replace(/[^\p{L}\d ._-]/gu, '') + ext; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); };
async function makePdf() {
  if (!flat?.lay) return; await busy(async () => {
    const { lay, draw, res } = flat, was = hi; hi = -1; refresh(false); const tags = lab.map((l, i) => ({ p: l.p, t: l.e.textContent })), b = size(), n = draw.size, title = name.replace(/\.[^.]+$/, '');
    const images = [[0.35, 0.22, 1], [-0.95, 0.3, -0.55]].map((d) => view.shot(d, 1000, 820, tags)); hi = was; refresh(false);
    const sh = [cover(lay, draw, st.paper, { title: title[0].toUpperCase() + title.slice(1), size: b.map((x) => cz(x / 10)).join(' × ') + ' cm', foam: st.foam, count: `${n} ${n === 1 ? 'díl' : n < 5 ? 'díly' : 'dílů'}${st.sym ? ' na půlku' : ''}`, images, sym: !!st.sym })];
    lay.groups.forEach((g, gi) => { for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) sh.push(sheet(lay, draw, st.paper, gi, c, r)); }); give(await pdf(sh, title), '.pdf'); toast('PDF je hotové. Tiskni ho na 100 %.');
  });
}
const makeSvg = () => { if (flat?.lay) { give(new Blob([svg(flat.lay, flat.draw, pname)], { type: 'image/svg+xml' }), '.svg'); toast('SVG je hotové, vrstvy má zvlášť.'); } };

const TOUCH = matchMedia('(pointer:coarse)').matches;
const HINT = { look: () => (step === 'seams' ? 'Klikni na díl a uvidíš jeho sousedy.' : ''), brush: () => (TOUCH ? 'Táhni po modelu. Vedle modelu otáčíš.' : 'Táhni po modelu. S klávesou Alt označení mažeš.'), lasso: () => (TOUCH ? 'Obkresli část modelu.' : 'Obkresli část modelu. S klávesou Alt označení mažeš.'), slice: () => 'Táhni rovnou čáru přes model. Menší část se označí.', lump: () => 'Klikni na samostatný kus modelu.', draw: () => (chain.length ? (TOUCH ? 'Ťukni na další bod, nebo dokonči šev dvojím ťuknutím.' : 'Klikni na další bod, nebo dokonči šev klávesou Enter či dvojklikem.') : 'Klikej body švu, nebo ho nakresli tažením. Konec se přichytí k okraji a k jinému švu.'), erase: () => 'Klikni na šev, který chceš smazat.', base: () => 'Klikni na okraj nebo dno, kde roh začíná.', tip: () => 'Klikni na špičku rohu.' };
function hint() { $('#hint').textContent = st ? HINT[tool]() : ''; }

function go(s) { if (!st && s !== 'model') { toast('Nejdřív vyber 3D model nebo ukázku.'); return; } const prev = step; step = s; $('#toast').hidden = true; document.body.dataset.step = s; $$('#steps button').forEach((b) => (b.dataset.go === s ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))); setTool('look'); $('#left').scrollTop = 0; $('main').scrollTop = 0; refresh(); if (s === 'flat') { view.resize(); view.fit(); } else if (prev === 'flat') { view.resize(); view.fit(); } }
function setTool(t) { endChain(false); tool = t; $('#stage').dataset.cursor = t === 'look' ? '' : 'cross'; view.ctl.mouseButtons = t === 'look' ? { LEFT: 0, MIDDLE: 1, RIGHT: 2 } : { LEFT: 0, MIDDLE: 2, RIGHT: 0 }; if (st) { ui(); hint(); } }

// --- úpravy sítě ----------------------------------------------------------
const edit = (fn) => { push(); const m = M.cloneMesh(st.mesh); st.mesh = fn(m) || m; live = null; hi = -1; refresh(); };
function keepSel(want) {
  const m = st.mesh, n = m.sel.reduce((s, x) => s + x, 0); if (n === (want ? 0 : m.sel.length)) return toast('Tím by z modelu nic nezbylo.', true);
  return busy(() => edit((q) => { let r = M.keepFaces(q, (f) => !!q.sel[f] === want); r.sel.fill(0); st.cut = true; r = M.dropCrumbs(r); smoothRim(r); r = retidy(r, st.project); r.sel.fill(0); return r; }));
}
// Okraj po štětci a laso je zubatý; vyhladit, ale nechat původní okraje modelu
function smoothRim(m) { const keep = new Set(m.S); const E = M.edgeMap(m), g = new Map(); for (const [k, L] of E) if (L.length === 1) { const [a, b] = M.unkey(k); (g.get(a) || g.set(a, []).get(a)).push(b); (g.get(b) || g.set(b, []).get(b)).push(a); } for (let i = 0; i < 12; i++) { const Q = m.P.slice(); for (const [v, L] of g) if (L.length === 2) { const p = [0, 1, 2].map((d) => 0.5 * m.P[3 * v + d] + 0.25 * (m.P[3 * L[0] + d] + m.P[3 * L[1] + d])), q = st.project(p); for (let d = 0; d < 3; d++) Q[3 * v + d] = q[d]; } m.P = Q; } m.S = keep; }
function half() {
  if (st.sym) { // dozrcadlit a svařit
    return busy(() => edit((m) => {
      const { axis, at } = st.sym, n = m.P.length / 3, P = [...m.P], T = [...m.T], map = new Int32Array(n), bd = new Set(M.boundaryLoops(m).flatMap((l) => l.v));
      for (let v = 0; v < n; v++) { if (bd.has(v) && Math.abs(m.P[3 * v + axis] - at) < 0.05) { map[v] = v; continue; } map[v] = P.length / 3; for (let d = 0; d < 3; d++) P.push(d === axis ? 2 * at - m.P[3 * v + d] : m.P[3 * v + d]); }
      for (let f = 0; f < m.T.length; f += 3) T.push(map[m.T[f]], map[m.T[f + 2]], map[m.T[f + 1]]);
      const r = M.makeMesh(P, T); for (const k of m.S) { const [a, b] = M.unkey(k); r.S.add(k); r.S.add(M.key(map[a], map[b])); }
      if (m.S.size) for (const [k, L] of M.edgeMap(m)) { const [a, b] = M.unkey(k); if (L.length === 1 && map[a] === a && map[b] === b) r.S.add(k); } st.sym = null; return r;
    }));
  }
  return busy(() => {
    const s = findSymmetry(st.mesh, st.project); if (s.rel > 0.012) throw new Error('Model souměrný není, půlky se liší. Otoč ho čelem dopředu a zkus to znovu.');
    edit((m) => { const f = new Float64Array(m.P.length / 3); for (let v = 0; v < f.length; v++) f[v] = m.P[3 * v + s.axis] - s.at; const r = M.cutByField(m, f, { mark: false }), h = M.keepFaces(r, (t) => r.f[r.T[3 * t]] + r.f[r.T[3 * t + 1]] + r.f[r.T[3 * t + 2]] > 0);
      for (const l of M.boundaryLoops(h)) for (const v of l.v) if (Math.abs(h.P[3 * v + s.axis] - s.at) < 0.6) h.P[3 * v + s.axis] = s.at; h.sel.fill(0); st.sym = { axis: s.axis, at: s.at }; return h; });
    toast(`Půlky se liší v průměru o ${cz(s.err * st.scale)} mm. Pracuješ s jednou, druhá je světlá.`);
  });
}
// K vnitřní stěně patří i úzký lem po obvodu: tloušťku stěny změří paprsky, lem se přibere až k ostré hraně
function rimToo(m, sel, { N, C, nb }) {
  const t = []; for (let f = 0; f < sel.length; f += Math.max(1, Math.floor(sel.length / 900))) if (sel[f]) { const n = [N[3 * f], N[3 * f + 1], N[3 * f + 2]], d = view.through([0, 1, 2].map((i) => C[3 * f + i] - 0.02 * n[i]), n.map((x) => -x)); if (d) t.push(d); }
  if (t.length < 5) return; const w = t.sort((a, b) => a - b)[t.length >> 1] * 1.5, q = []; if (w > 30) return;
  for (let f = 0; f < sel.length; f++) if (sel[f] && nb[f].some((g) => !sel[g])) q.push([f, f, false]);
  const dot = (f, g) => N[3 * f] * N[3 * g] + N[3 * f + 1] * N[3 * g + 1] + N[3 * f + 2] * N[3 * g + 2];
  while (q.length) { const [f, s, inRim] = q.pop(); for (const g of nb[f]) { if (sel[g] || Math.hypot(C[3 * g] - C[3 * s], C[3 * g + 1] - C[3 * s + 1], C[3 * g + 2] - C[3 * s + 2]) > w || (inRim && dot(f, g) < 0.75)) continue; sel[g] = 1; q.push([g, s, true]); } }
}
function markInner() {
  busy(() => {
    const m = st.mesh, { N, C, A } = M.faceData(m), b = M.bbox(m.P), c = b.mid.slice(); if (st.kind === 'mask') c[2] = b.lo[2] - b.size[2] * 0.1; if (st.sym) c[st.sym.axis] = st.sym.at;
    const n = A.length, s = new Float64Array(n), E = M.edgeMap(m), nb = Array.from({ length: n }, () => []); for (const L of E.values()) if (L.length === 2) { nb[L[0]].push(L[1]); nb[L[1]].push(L[0]); }
    for (let f = 0; f < n; f++) { const d = [0, 1, 2].map((i) => C[3 * f + i] - c[i]), l = Math.hypot(...d) || 1; s[f] = (N[3 * f] * d[0] + N[3 * f + 1] * d[1] + N[3 * f + 2] * d[2]) / l; }
    for (let i = 0; i < 25; i++) { const q = s.slice(); for (let f = 0; f < n; f++) { let x = q[f], w = 1; for (const g of nb[f]) { const k = Math.max(0, N[3 * f] * N[3 * g] + N[3 * f + 1] * N[3 * g + 1] + N[3 * f + 2] * N[3 * g + 2]) ** 4; x += k * q[g]; w += k; } s[f] = x / w; } }
    const sel = s.map((x) => (x < -0.05 ? 1 : 0)); rimToo(m, sel, { N, C, E, nb }); const got = sel.reduce((a, x, f) => a + x * A[f], 0) / A.reduce((a, x) => a + x, 0); if (got < 0.06) return toast('Vnitřní stěnu jsem nenašel, model má nejspíš jen jeden povrch.');
    edit((q) => { q.sel = Uint8Array.from(sel); }); toast('Zkontroluj označení zezadu, oprav ho štětcem a pak ho odeber.');
  });
}

// --- roh a návrh ----------------------------------------------------------
let picks = { base: null, tip: null };
async function doHorn(fresh = true) {
  await busy(() => {
    if (fresh || live?.type !== 'horn') { const from = live?.type === 'horn' ? live.from : st.mesh, find = (p) => p && nearestV(from, p); push(); try { live = { type: 'horn', from, ax: hornAxis(from, { base: find(picks.base) ?? null, tip: find(picks.tip) ?? null }) }; } catch (e) { past.pop(); throw e; } if (live.ax.note) toast(live.ax.note); }
    const r = hornStrips(live.ax, { strips: +$('#strips').value, turn: +$('#turn').value, cross: +$('#cross').value, caps: $('#caps').checked }, st.project); r.sel.fill(0); st.mesh = r; hi = -1; refresh();
  });
}
const nearestV = (m, p) => { let b = 0, d = Infinity; for (let v = 0; v < m.P.length / 3; v++) { const e = (m.P[3 * v] - p[0]) ** 2 + (m.P[3 * v + 1] - p[1]) ** 2 + (m.P[3 * v + 2] - p[2]) ** 2; if (e < d) { d = e; b = v; } } return b; };
const doAuto = () => busy(() => { let from; if (live?.type === 'auto') from = live.from; else { push(); from = M.cloneMesh(st.mesh); from.S.clear(); live = { type: 'auto', from }; } st.mesh = proposeSeams(M.cloneMesh(from), +$('#count').value, st.project); hi = -1; refresh(); });

// --- kreslení švů ---------------------------------------------------------
let chain = [], graph = null, stroke = null, hoverQ = 0, snapSet = null;
const prepGraph = () => { if (graph?.m !== st.mesh || graph.follow !== $('#follow').checked) { graph = { m: st.mesh, follow: $('#follow').checked, nb: M.pathGraph(st.mesh, $('#follow').checked ? 1 : 0), plain: M.pathGraph(st.mesh, 0) }; snapSet = new Set(M.seamGraph(st.mesh.S).keys()); for (const [k, L] of M.edgeMap(st.mesh)) if (L.length === 1) { const [a, b] = M.unkey(k); snapSet.add(a); snapSet.add(b); } } return graph; };
function snapV(h, ex = -1) { // k okraji, švu nebo začátku
  prepGraph(); const P = st.mesh.P, R = 6.5 / st.scale; let b = h.v, d = R; const near = (v) => Math.hypot(P[3 * v] - h.p[0], P[3 * v + 1] - h.p[1], P[3 * v + 2] - h.p[2]);
  if (chain.length > 2 && near(chain[0]) < R * 1.3) return chain[0]; for (const v of snapSet) { if (v === ex) continue; const e = near(v); if (e < d) { d = e; b = v; } } return b;
}
// Když konec švu chybí k okraji nebo jinému švu jen kousek, dotáhne ho
function reach(v, mm) { const g = prepGraph(); if (snapSet.has(v)) return v; const r = M.dijkstra(g.plain, [v], { to: snapSet, limit: mm / st.scale }); return r.end >= 0 ? r.end : v; }
function addSeam(pts, nb, off = false) {
  if (pts[0] !== pts[pts.length - 1]) pts = [reach(pts[0], 16), ...pts, reach(pts[pts.length - 1], off ? 45 : 16)];
  const r = M.route(nb, pts); if (r.length < 2) return; const before = st.mesh;
  edit((m) => { M.addPath(m, r); M.relaxSeams(m, 15, st.project, new Set(r)); }); if (st.mesh === before) return;
}
// Všechny volné konce dovede k nejbližšímu okraji nebo jinému švu
function joinEnds() {
  edit((m) => {
    for (let i = 0; i < 60; i++) {
      const bd = new Set(M.boundaryLoops(m).flatMap((l) => l.v)), g = M.seamGraph(m.S), end = [...g].find(([v, L]) => L.length === 1 && !bd.has(v)); if (!end) break;
      const own = new Set(), v = end[0]; let p = -1, c = v; for (;;) { own.add(c); const n = g.get(c).filter((x) => x !== p); if (c !== v && (g.get(c).length !== 2 || bd.has(c))) break; p = c; c = n[0]; }
      const to = new Set([...bd, ...g.keys()].filter((x) => !own.has(x))), nb = M.pathGraph(m), block = new Set(own); block.delete(v); nb.forEach((L, k) => { if (own.has(k)) nb[k] = L.filter(([u]) => !block.has(u)); });
      const r = M.dijkstra(nb, [v], { to }); if (r.end < 0) { m.S.delete(M.key(v, g.get(v)[0])); continue; } const path = M.pathTo(r.prev, r.end); M.addPath(m, path); M.relaxSeams(m, 12, st.project, new Set([...path, ...own]));
    }
  });
}
function endChain(commit) { if (chain.length > 1 && commit && st) { const c = chain; chain = []; addSeam(c, prepGraph().nb); } else chain = []; view.path([]); if (st) { anchors(); hint(); } }
function anchors() { if (!st || !view.m) return; const L = chain.map((v) => ({ v, color: COL.mark })); view.points(L); }

// --- ukazatel -------------------------------------------------------------
let act = null; const touches = new Set();
const local = (e) => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
stage.addEventListener('pointerdown', (e) => {
  if (e.target !== view.r.domElement || !st) return; if (e.pointerType === 'touch') { touches.add(e.pointerId); if (touches.size > 1) { if (act) cancelAct(); return; } }
  if (e.button !== 0) return; const h = view.hit(e.clientX, e.clientY), over = tool === 'lasso' || tool === 'slice';
  act = { x: e.clientX, y: e.clientY, id: e.pointerId, h, alt: e.altKey, moved: false, draw: tool !== 'look' && (h || over) };
  if (!act.draw) return; e.stopPropagation(); view.ctl.enabled = false; try { stage.setPointerCapture(e.pointerId); } catch { /* nevadí */ }
  if (tool === 'brush') { push(); st.mesh = { ...M.cloneMesh(st.mesh), _nb: null }; live = null; dab(h, e.altKey); }
  if (over) act.pts = [local(e)]; if (tool === 'draw') act.pts = [snapV(h)];
}, true);
function cancelAct() { if (tool === 'brush' && act.draw) undo(), future.pop(); act = null; ink([]); view.path([]); view.ctl.enabled = true; }
stage.addEventListener('pointermove', (e) => {
  if (!st) return; if (!act) { if (e.pointerType === 'mouse' && !e.buttons) hover(e); return; } if (e.pointerId !== act.id) return; if (Math.hypot(e.clientX - act.x, e.clientY - act.y) > 5) act.moved = true; if (!act.draw) return;
  if (tool === 'brush') { const h = view.hit(e.clientX, e.clientY); if (h) dab(h, act.alt); }
  if (tool === 'lasso') { act.pts.push(local(e)); ink(act.pts); } if (tool === 'slice') { act.pts[1] = local(e); ink(act.pts, true); }
  if (tool === 'draw' && act.moved) { const h = view.hit(e.clientX, e.clientY); if (h && h.v !== act.pts[act.pts.length - 1]) { const P = st.mesh.P, l = act.pts[act.pts.length - 1]; if (M.dist(P, h.v, l) * st.scale > 7) { act.pts.push(h.v); act.path = M.route(prepGraph().plain, act.pts); view.path(act.path); } } }
});
const up = (e) => {
  touches.delete(e.pointerId); if (!act || e.pointerId !== act.id) return; const a = act; act = null; view.ctl.enabled = true; if (!st) return;
  if (!a.draw) { if (!a.moved && a.h && tool === 'look' && (step === 'seams' || step === 'flat')) { const p = info.id[a.h.f]; hi = hi === p ? -1 : p; refresh(); } return; }
  if (e.type === 'pointercancel') { ink([]); return; }
  if (tool === 'brush') ui(); if (tool === 'lasso') { ink([]); if (a.pts.length > 4) lasso(a.pts, a.alt); } if (tool === 'slice') { ink([]); if (a.moved && a.pts[1]) slice(a.pts); }
  if (tool === 'lump') { const { id } = M.components(st.mesh), c = id[a.h.f]; edit((m) => { for (let f = 0; f < id.length; f++) if (id[f] === c) m.sel[f] = a.alt ? 0 : 1; }); }
  if (tool === 'draw') {
    if (a.moved && a.pts.length > 1) { const h = view.hit(e.clientX, e.clientY); if (h) { const z = snapV(h, a.pts[0]), P = st.mesh.P; if (z !== a.pts[a.pts.length - 1]) a.pts.push(M.dist(P, z, a.pts[0]) * st.scale < 9 && a.pts.length > 6 ? a.pts[0] : z); } chain = []; view.path([]); addSeam(a.pts, prepGraph().plain, !h); } else {
      const v = a.pts[0], last = chain[chain.length - 1]; if (v === last) return; chain.push(v); if (chain.length > 2 && v === chain[0]) return endChain(true); anchors(); hint(); // konec na okraji nebo švu šev uzavře
      if (chain.length > 1 && snapSet.has(v)) endChain(true); else preview(v);
    }
  }
  if (tool === 'erase') { const k = nearSeam(a.h); if (k === null) return toast('Tady žádný šev není.'); edit((m) => { for (const x of M.seamChain(m, k)) m.S.delete(x); }); }
  if (tool === 'base' || tool === 'tip') { picks[tool] = a.h.p; const was = tool; doHorn(true).then(() => { if (live) setTool('look'); else picks[was] = null; }); }
};
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('dblclick', () => { if (tool === 'draw') endChain(true); });
const preview = (v) => { const g = prepGraph(); if (chain.length) view.path(M.route(g.nb, v === undefined ? chain : [...chain, v])); };
function hover(e) {
  if (tool !== 'draw' && tool !== 'erase') return; const x = e.clientX, y = e.clientY; if (hoverQ) return; hoverQ = requestAnimationFrame(() => { hoverQ = 0; if (!st) return; const h = view.hit(x, y); if (tool === 'draw') { if (chain.length) preview(h ? snapV(h, chain[chain.length - 1]) : undefined); } else if (tool === 'erase') { const k = h && nearSeam(h); view.edges(k ? M.seamChain(st.mesh, k) : []); } });
}
function nearSeam(h) { const P = st.mesh.P; let b = null, d = 8 / st.scale; for (const k of st.mesh.S) { const [a, c] = M.unkey(k), e = Math.hypot(...[0, 1, 2].map((i) => (P[3 * a + i] + P[3 * c + i]) / 2 - h.p[i])); if (e < d) { d = e; b = k; } } return b; }
function ink(p, line = false) { $('#lassoP').setAttribute('points', line ? '' : p.map((q) => q.join()).join(' ')); const l = $('#sliceL'), on = line && p[1]; l.style.display = on ? '' : 'none'; if (on) { const [[a, b], [c, d]] = p; l.setAttribute('x1', a); l.setAttribute('y1', b); l.setAttribute('x2', c); l.setAttribute('y2', d); } }
let FD = null; const faces = () => { if (FD?.m !== view.built) { FD = { m: view.built, ...M.faceData(st.mesh) }; const E = M.edgeMap(st.mesh); FD.nb = Array.from({ length: FD.A.length }, () => []); for (const L of E.values()) for (const f of L) for (const g of L) if (f !== g) FD.nb[f].push(g); } return FD; };
function dab(h, off) {
  const R = +$('#brush').value / st.scale / 1, { C, nb } = view.built === st.mesh ? faces() : (view.built = st.mesh, FD = null, faces()), q = [h.f], seen = new Set(q), m = st.mesh;
  while (q.length) { const f = q.pop(); m.sel[f] = off ? 0 : 1; for (const g of nb[f]) if (!seen.has(g) && Math.hypot(C[3 * g] - h.p[0], C[3 * g + 1] - h.p[1], C[3 * g + 2] - h.p[2]) < R) { seen.add(g); q.push(g); } }
  view.m = m; view.paint();
}
function lasso(p, off) {
  const inside = (x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const { C } = M.faceData(st.mesh), vis = $('#onlyVis').checked; edit((m) => { for (let f = 0; f < m.sel.length; f++) { const c = [C[3 * f], C[3 * f + 1], C[3 * f + 2]], [x, y, z] = view.toScreen(c); if (z < 1 && inside(x, y) && (!vis || view.visible(c))) m.sel[f] = off ? 0 : 1; } });
}
function slice([a, b]) {
  const r = stage.getBoundingClientRect(), g = (q) => [q[0] + r.left, q[1] + r.top], [x, y, z, d] = view.planeThrough(g(a), g(b)), m = st.mesh, f = new Float64Array(m.P.length / 3); for (let v = 0; v < f.length; v++) f[v] = x * m.P[3 * v] + y * m.P[3 * v + 1] + z * m.P[3 * v + 2] + d;
  if (f.every((q) => q >= 0) || f.every((q) => q <= 0)) return toast('Řez model minul.'); edit((q) => { const c = M.cutByField(q, f, { mark: false }), { A } = M.faceData(c), s = [0, 0], side = new Uint8Array(A.length); for (let t = 0; t < A.length; t++) { side[t] = c.f[c.T[3 * t]] + c.f[c.T[3 * t + 1]] + c.f[c.T[3 * t + 2]] > 0 ? 1 : 0; s[side[t]] += A[t]; } const w = s[1] < s[0] ? 1 : 0; return { P: c.P, T: c.T, S: c.S, sel: side.map((q2) => (q2 === w ? 1 : 0)) }; });
}

// --- ovládání -------------------------------------------------------------
const on = (id, ev, fn) => $(id).addEventListener(ev, fn);
$$('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
$$('[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
$$('[data-view]').forEach((b) => b.addEventListener('click', () => view.fit(b.dataset.view.split(',').map(Number))));
$$('[data-sample]').forEach((b) => b.addEventListener('click', () => busy(() => { picks = { base: null, tip: null }; if (b.dataset.sample === 'ball') { const s = sampleBall(), q = normalize(s.P, s.T); $('#strips').value = 8; $('#turn').value = 0; return load(q, 'koule', { kind: 'prop', scale: Math.sqrt(3) / 3 /* průměr 10 cm */ }); } if (b.dataset.sample === 'horn') { const s = sampleHorn(); return load(normalize(s.P, s.T), 'roh', { kind: 'prop' }); } const s = sampleMask(), n = normalize(s.P, s.T), c = M.bbox(s.P), k = n.unit; return load(n, 'maska', { cuts: maskCuts.map((f) => (x, y, z) => f(x * k + c.mid[0], y * k + c.mid[1], z * k + c.mid[2])) }); })));
on('#pick', 'click', () => $('#file').click()); on('#open', 'click', () => $('#file').click()); on('#file', 'change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) { picks = { base: null, tip: null }; open(f); } });
on('#save', 'click', save); on('#undo', 'click', undo); on('#redo', 'click', redo); on('#about', 'click', () => $('#dlg').showModal());
on('#detail', 'change', rebuild); on('#smooth', 'change', rebuild); on('#smooth', 'input', outs); on('#brush', 'input', outs);
$$('[data-rot]').forEach((b) => b.addEventListener('click', () => { const a = +b.dataset.rot, i = (a + 1) % 3, j = (a + 2) % 3; if (st.sym) return toast('Nejdřív vrať celý model v kroku Část.', true); const turn = (P) => { const Q = P.slice(); for (let v = 0; v < P.length; v += 3) { Q[v + i] = -P[v + j]; Q[v + j] = P[v + i]; } return Q; }; edit((m) => { m.P = turn(m.P); }); raw = { ...raw, P: turn(raw.P) }; st.project = projector(st.mesh); if (st.kind !== 'prop') fitHead(); refresh(); view.fit(); }));
$$('#kind button').forEach((b) => b.addEventListener('click', () => { push(); st.kind = b.dataset.v; if (st.kind === 'prop') st.headOn = false; else { st.headOn = true; placeHead(); } refresh(); view.fit(); }));
$$('#foam button').forEach((b) => b.addEventListener('click', () => { push(); st.foam = +b.dataset.v; refresh(); }));
$$('#mode button').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.v; setTool('look'); refresh(); }));
const field = (id, lo, hi2, fn) => on(id, 'change', (e) => { const v = num(e.target.value); e.target.blur(); if (!(v >= lo && v <= hi2)) { toast(`Zadej číslo od ${cz(lo)} do ${cz(hi2)}.`, true); return ui(); } push(); fn(v); refresh(); });
field('#circ', 40, 75, (v) => { st.circ = v; placeHead(); }); field('#gap', 0, 60, (v) => { st.gap = v; }); ['#dx', '#dy', '#dz'].forEach((k, i) => field(k, 1, 300, (v) => { const was = size()[i], r = v * 10 / was; st.scale *= r; for (const d of 'xyz') st.head[d] *= r; view.show(st.mesh, { ...view.o, scale: st.scale }); view.fit(); }));
on('#fitHead', 'click', () => { push(); fitHead(); refresh(); view.fit(); }); on('#headOn', 'change', (e) => { st.headOn = e.target.checked; refresh(); }); on('#headY', 'input', (e) => { st.head.y = +e.target.value; refresh(false); }); on('#headZ', 'input', (e) => { st.head.z = +e.target.value; refresh(false); });
on('#invert', 'click', () => edit((m) => { m.sel = m.sel.map((x) => 1 - x); })); on('#unsel', 'click', () => edit((m) => { m.sel.fill(0); })); on('#keep', 'click', () => keepSel(true)); on('#drop', 'click', () => keepSel(false)); on('#inner', 'click', markInner); on('#half', 'click', half);
on('#count', 'input', outs); on('#count', 'change', () => { if (live?.type === 'auto') doAuto(); }); on('#propose', 'click', doAuto); on('#hornGo', 'click', () => doHorn(true)); for (const i of ['#strips', '#turn', '#cross']) { on(i, 'input', outs); on(i, 'change', () => { outs(); if (live?.type === 'horn') doHorn(false); }); }
on('#caps', 'change', () => { if (live?.type === 'horn') doHorn(false); });
on('#pdf', 'click', makePdf); on('#svg', 'click', makeSvg); on('#bend', 'change', (e) => { push(); st.bend = e.target.checked; refresh(); }); for (const i of ['paper', 'bevel']) $$(`#${i} button`).forEach((b) => b.addEventListener('click', () => { push(); st[i] = b.dataset.v; refresh(); }));
on('#clear', 'click', () => { if (st.mesh.S.size) edit((m) => { m.S.clear(); }); }); on('#tint', 'change', () => refresh(false)); on('#follow', 'change', () => preview());
addEventListener('keydown', (e) => {
  if ($('#dlg').open) return; const k = e.key.toLowerCase(), typing = e.target.matches?.('input:not([type=range]):not([type=checkbox])');
  if (e.ctrlKey || e.metaKey) { if (typing && k !== 's') return; if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); } else if (k === 's') { e.preventDefault(); save(); } return; }
  if (tool === 'draw' && chain.length && k === 'enter') { e.preventDefault(); endChain(true); } if (k === 'escape') { if (chain.length) endChain(false); else if (st && tool !== 'look') setTool('look'); }
});
let dragN = 0; addEventListener('dragenter', (e) => { e.preventDefault(); dragN++; document.body.classList.add('drop'); }); addEventListener('dragleave', () => { if (--dragN <= 0) { dragN = 0; document.body.classList.remove('drop'); } }); addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); dragN = 0; document.body.classList.remove('drop'); const f = e.dataTransfer.files[0]; if (f) { picks = { base: null, tip: null }; open(f); } });
addEventListener('beforeunload', (e) => { if (dirty && st) e.preventDefault(); });
$('#ver').textContent = __VER__; outs();
if (__TEST__) window.__app = { get flat() { return flat; }, sheets, get st() { return st; }, get info() { return info; }, view, M, go, setTool };
