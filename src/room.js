// Pracovní prostor Maska+: obličej se tvaruje přímo na modelu. Vlevo nástroje, dole výrazy, vpravo jen to, co je zrovna vybrané.
import { PLUS, MOODS, plusDice } from './plus.js'; import { EXTRA, EXTRA_S, build } from './maker.js'; import { picture, COVERS } from './making.js'; import { icon } from './icons.js';

const fresh = { id: '', size: 0, up: 0, side: 0, tilt: 0 }, LEVELS = [['-1', 'Málo'], ['0', 'Středně'], ['1', 'Hodně'], ['2', 'Nejvíc']];
const ZOOM = { nos: [-50, -22, 66], brada: [-34, -92, 86] }, YAW = { nos: -0.9, brada: -0.7 }, HAS = { nos: (k) => 'nsvx'.includes(k[0]) && k !== 'x3', brada: (k) => 'hjy'.includes(k[0]) };
const out = (x) => (x ? (x > 0 ? '+' : '−') + Math.abs(Math.round(100 * x)) : '0');

// o: { root, brush: { kinds, get, set }, level(), say, apply(spec, how), done(ok) }
export function room(o) {
  let spec = null, at = typeof innerWidth === 'number' && innerWidth <= 820 ? 'vyraz' : 'nos', job = 0; const cache = new Map(), $ = (q) => o.root.querySelector(q), TOOLS = [['part', 'Tahat', 'hand2', '', 'Chyť nos, bradu, obočí nebo tvář a táhni. Obličej jde za tebou.'], ...o.brush.kinds];
  o.root.innerHTML = `<header class="rmh"><b>Maska<i>+</i></b><span class="rmhint"></span><button class="rmb" data-rm="dice">${icon('dice')}<span>Náhodný obličej</span></button><button class="rmb" data-act="undo" title="Vrátit (Ctrl+Z)">${icon('undo')}<span>Vrátit</span></button><button class="rmb" data-act="redo" title="Znovu (Ctrl+Y)">${icon('redo')}<span>Znovu</span></button><button class="rmb ok" data-rm="ok">Hotovo</button></header>
<nav class="rmt" aria-label="Nástroje">${TOOLS.map(([k, t, i]) => `<button data-tool="${k}">${icon(i)}<span>${t}</span></button>`).join('')}</nav><div class="rmo"></div>
<div class="rme"><div class="rmf" role="group" aria-label="Výraz">${Object.entries(MOODS).map(([k, [t]]) => `<button data-mood="${k}"><canvas width="150" height="150"></canvas><small>${t}</small></button>`).join('')}</div><div class="rms" data-part="vyraz"></div></div>
<aside class="rmp"><div class="rmc"></div><div class="rmd"></div></aside>`;
  const slider = (k, t, v, part) => `<label class="sl">${t}<output>${out(v)}</output><input type="range" data-k="${k}" data-p="${part}" min="-100" max="100" step="5" value="${Math.round(100 * (v || 0))}"></label>`;
  const tools = () => { const g = o.brush.get(), K = TOOLS.find(([k]) => k === g.tool) || TOOLS[0]; for (const b of o.root.querySelectorAll('.rmt button')) b.setAttribute('aria-pressed', String(b.dataset.tool === g.tool)); $('.rmhint').textContent = K[4]; const R = (k, t, v, a, b, u) => `<label>${t}<input type="range" data-bv="${k}" min="${a}" max="${b}" value="${v}"><output>${v}${u}</output></label>`;
    $('.rmo').hidden = g.tool === 'part'; $('.rmo').innerHTML = g.tool === 'part' ? '' : R('brush', 'Velikost', g.brush, 8, 120, ' mm') + (g.tool === 'grab' ? '' : R('power', 'Síla', g.power, 5, 100, ' %')) + (g.tool === 'crease' ? `<label><input type="checkbox" data-bs ${g.seam ? 'checked' : ''}>Udělat v hraně spoj</label>` : '') + (spec?.hand ? '<button data-rm="nohand">Zrušit štětce</button>' : ''); };
  const CH = [['vyraz', 'Výraz', 'only-m'], ...Object.keys(PLUS).filter((k) => k !== 'vyraz').map((k) => [k, PLUS[k].t, '']), ['-'], ...Object.keys(EXTRA).map((k) => [k, EXTRA[k].t, 'x']), ['-'], ['cover', 'Zakrytí', 'x'], ['dily', 'Počet dílů', 'x']];
  const chips = () => { $('.rmc').innerHTML = CH.map(([k, t, c]) => (k === '-' ? '<hr>' : `<button data-at="${k}" class="${c}${EXTRA[k] && spec.x[k]?.id ? ' has' : ''}" aria-pressed="${k === at}">${t}</button>`)).join(''); const e = $('.rmc [aria-pressed=true]'); if (e) e.parentNode.scrollLeft = e.offsetLeft - e.parentNode.clientWidth / 2 + e.offsetWidth / 2; };
  const tiles = (L, now) => `<div class="rmg">${L.map(([v, t]) => `<button data-v="${v}" aria-pressed="${v === now}"><canvas width="200" height="200"></canvas><small>${t}</small></button>`).join('')}</div>`;
  const panel = () => {
    const P = PLUS[at], X = EXTRA[at], x = spec.x[at]; let h = '';
    if (at === 'dily') h = `<h3>Počet dílů</h3><div class="seg full">${LEVELS.map(([v, t]) => `<button data-lev="${v}" aria-pressed="${+v === o.level()}">${t}</button>`).join('')}</div><p class="note">Spoje vedou záhyby obličeje: obočím, nosem, kolem rtů a po líci. Při změně výrazu zůstanou na místě.</p>`;
    else if (at === 'cover') h = `<h3>Kam maska sahá</h3>${tiles(COVERS, String(spec.cover || 0))}${spec.cover === 2 ? '<p class="note">Zadní středový spoj nelep, dej na něj suchý zip. Jinak se do masky hlava neprotáhne.</p>' : ''}`;
    else if (X) h = `<h3>${X.t}</h3>${x?.id ? `<div class="rmsl">${EXTRA_S.filter(([k]) => k !== 'side' || !['jeden', 'jednorozec'].includes(x.id)).map(([k, t]) => slider(k, t, x[k], at)).join('')}</div>` : ''}${tiles([['', 'Nic'], ...Object.entries(X.v).map(([id, v]) => [id, v[1]])], x?.id || '')}`;
    else h = `<h3>${P.t}</h3>${at === 'vyraz' ? '' : `<div class="rmsl">${P.s.map(([k, t]) => slider(k, t, spec.s[at]?.[k], at)).join('')}</div><button class="b2" data-rm="zero">Vrátit na střed</button>`}${P.v.length && at !== 'vyraz' ? tiles(P.v, spec.v[at] || '') : ''}`;
    $('.rmd').innerHTML = h; $('.rmd').scrollTop = 0; if (at === 'vyraz') $('.rmd').append(Object.assign(document.createElement('div'), { className: 'rmm' })); faces();
  };
  const moods = () => { for (const b of o.root.querySelectorAll('[data-mood]')) b.setAttribute('aria-pressed', String(b.dataset.mood === spec.v.vyraz)); $('.rms').innerHTML = PLUS.vyraz.s.map(([k, t]) => slider(k, t, spec.s.vyraz?.[k], 'vyraz')).join(''); const m = $('.rmm'); if (m) m.innerHTML = `<div class="rmg">${Object.entries(MOODS).map(([k, [t]]) => `<button data-mood="${k}" aria-pressed="${k === spec.v.vyraz}"><canvas width="150" height="150"></canvas><small>${t}</small></button>`).join('')}</div><div class="rmsl">${$('.rms').innerHTML}</div>`; };
  // náhledy po jednom, ať okno reaguje hned
  const bare = () => ({ ...spec, hand: null, cover: 0, x: {} });
  const faces = () => { const my = ++job; moods(); const L = []; for (const b of o.root.querySelectorAll('[data-mood]')) L.push([b, { ...bare(), v: { ...spec.v, vyraz: b.dataset.mood } }, { yaw: -0.5 }]); for (const b of o.root.querySelectorAll('.rmd .rmg [data-v]')) { const v = b.dataset.v; L.push(at === 'cover' ? [b, { ...bare(), cover: +v }, { yaw: -1.25, focus: [-18, 8, 142] }] : EXTRA[at] ? [b, { ...bare(), x: v ? { [at]: { ...fresh, ...(spec.x[at]?.id === v ? spec.x[at] : {}), id: v } } : {} }, { hot: true }] : [b, { ...bare(), v: { ...spec.v, [at]: v } }, { yaw: YAW[at] ?? -0.5, focus: ZOOM[at], has: HAS[at] }]); }
    let i = 0; const one = () => { if (my !== job || o.root.hidden) return; const t = performance.now(); while (i < L.length && performance.now() - t < 20) { const [b, q, how] = L[i++], cv = b.querySelector('canvas'); if (!cv.offsetParent) continue; const key = cv.width + at + (how.hot ? 1 : 0) + JSON.stringify(q); let c = cache.get(key); if (!c) { c = document.createElement('canvas'); c.width = c.height = cv.width; try { picture(c, build(q), how); } catch { /* bez náhledu */ } if (cache.size > 200) cache.clear(); cache.set(key, c); } const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(c, 0, 0); } if (i < L.length) setTimeout(one, 0); }; setTimeout(one, 30); };
  const all = () => { chips(); tools(); panel(); }, change = (s, how) => { spec = s; return o.apply(s, how); };
  // čísla u posuvníků při tahu za obličej
  const follow = () => { for (const i of o.root.querySelectorAll('input[data-k]')) { const v = (EXTRA[i.dataset.p] ? spec.x[i.dataset.p] : spec.s[i.dataset.p])?.[i.dataset.k] || 0; i.value = Math.round(100 * v); i.parentNode.querySelector('output').textContent = out(v); } };
  o.root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.dataset.act) return; e.stopPropagation(); const d = b.dataset;
    if (d.tool) { o.brush.set({ tool: d.tool }); return tools(); } if (d.at) { at = d.at; chips(); return panel(); } if (d.mood) { change({ ...spec, v: { ...spec.v, vyraz: d.mood } }, { push: true }); return panel(); } if (d.lev) { change({ ...spec }, { push: true, level: +d.lev }); return panel(); }
    if (d.v !== undefined) { const top = $('.rmd').scrollTop; if (at === 'cover') change({ ...spec, cover: +d.v }, { push: true, look: true, back: +d.v > 0 }); else if (EXTRA[at]) { const x = { ...spec.x }; if (d.v) x[at] = { ...fresh, ...(x[at] || {}), id: d.v }; else delete x[at]; change({ ...spec, x }, { push: true }); } else change({ ...spec, v: { ...spec.v, [at]: d.v } }, { push: true }); chips(); panel(); $('.rmd').scrollTop = top; return; }
    if (d.rm === 'ok') api.close(true); if (d.rm === 'zero') { change({ ...spec, s: { ...spec.s, [at]: {} } }, { push: true }); panel(); } if (d.rm === 'nohand') { change({ ...spec, hand: null }, { push: true }); tools(); } if (d.rm === 'dice') { change({ ...plusDice(), x: spec.x, cover: spec.cover || 0 }, { push: true, look: true, back: spec.cover > 0 }); all(); }
  });
  const slide = (i, drag) => { const { k, p } = i.dataset, v = i.value / 100; change(EXTRA[p] ? { ...spec, x: { ...spec.x, [p]: { ...spec.x[p], [k]: v } } } : { ...spec, s: { ...spec.s, [p]: { ...spec.s[p], [k]: v } } }, { drag }); };
  o.root.addEventListener('input', (e) => { const i = e.target; if ('bs' in i.dataset) return o.brush.set({ seam: i.checked }); if (i.dataset.bv) { o.brush.set({ [i.dataset.bv]: +i.value }); i.parentNode.querySelector('output').textContent = i.value + (i.dataset.bv === 'power' ? ' %' : ' mm'); return; } if (i.dataset.k) { i.parentNode.querySelector('output').textContent = out(i.value / 100); slide(i, true); } });
  o.root.addEventListener('change', (e) => { const i = e.target; if (i.dataset.k) { slide(i, false); faces(); } });
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => { const h = $('.rme').offsetHeight; document.documentElement.style.setProperty('--rme', h + 'px'); }).observe($('.rme'));
  const api = {
    get open() { return !o.root.hidden; }, get spec() { return spec; }, show(s) { spec = s; o.root.hidden = false; document.body.classList.add('making', 'plusing'); o.brush.set({ tool: 'part' }); all(); },
    sync(s) { spec = s; all(); }, keep(s) { spec = s; tools(); }, close(ok) { if (o.root.hidden) return; job++; o.root.hidden = true; document.body.classList.remove('making', 'plusing'); o.done(ok); },
    // tah za obličej: vybraná část se ukáže vpravo a posuvníky jdou s ním
    pick(part) { if (at !== part) { at = part; chips(); panel(); } }, pull(s, drag) { change(s, { drag }); follow(); if (!drag) faces(); },
  };
  return api;
}
