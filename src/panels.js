// Panely: vpravo záložky, vidět je vždy jedna; panel jde odepnout do okna nad plátnem. Rozložení si pamatuje prohlížeč.
import { icon } from './icons.js';
const LS = 'penkava.panely2', $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const TABS = [['dily', 'Díly', 'list', ['dily', 'vlast']], ['svy', 'Rozdělení', 'seam', ['svy']], ['tvar', 'Tvar', 'shape', ['tvar', 'model']], ['velikost', 'Velikost', 'head', ['velikost']], ['tisk', 'Tisk', 'print', ['tisk']]];
const IDS = TABS.flatMap((t) => t[3]), tabOf = (id) => TABS.find((t) => t[3].includes(id))[0], fresh = () => ({ tab: 'dily', w: 0, p: { model: { col: innerHeight < 900 ? 1 : 0 } } }), win = (id) => $(`.win[data-win=${id}]`);
let state = fresh(), onChange = () => {};
const st = (id) => state.p[id] ||= {}, flt = (id) => st(id).x !== undefined, save = () => { try { localStorage.setItem(LS, JSON.stringify(state)); } catch { /* bez úložiště se rozložení nepamatuje */ } };

export function setupPanels(changed) {
  onChange = changed; try { const s = JSON.parse(localStorage.getItem(LS)); if (s?.p && TABS.some((t) => t[0] === s.tab)) state = { ...fresh(), ...s }; } catch { /* výchozí */ }
  const D = $('#dock'); D.insertAdjacentHTML('afterbegin', `<i class="dkr" title="Tažením změníš šířku"></i><nav class="dkt" role="tablist" aria-label="Panely">${TABS.map(([id, t, ic]) => `<button role="tab" data-tab="${id}" aria-controls="dkb"><span>${icon(ic)}</span>${t}</button>`).join('')}</nav><div class="dkb" id="dkb" role="tabpanel"></div>`);
  D.querySelector('.dkt').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) openTab(b.dataset.tab); });
  D.querySelector('.dkt').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const i = TABS.findIndex((t) => t[0] === state.tab); openTab(TABS[(i + d + TABS.length) % TABS.length][0]); D.querySelector(`[data-tab=${state.tab}]`).focus(); });
  const r = D.querySelector('.dkr'); r.addEventListener('pointerdown', (e) => { e.preventDefault(); r.setPointerCapture(e.pointerId); const mv = (q) => { state.w = Math.max(300, Math.min(Math.min(620, innerWidth * 0.42), innerWidth - q.clientX)); width(); }, up = () => { r.removeEventListener('pointermove', mv); save(); }; r.addEventListener('pointermove', mv); r.addEventListener('pointerup', up, { once: true }); r.addEventListener('pointercancel', up, { once: true }); }); r.addEventListener('dblclick', () => { state.w = 0; width(); save(); });
  for (const w of $$('.win')) {
    const id = w.dataset.win, h = document.createElement('div'); h.className = 'wh'; h.dataset.float = ''; h.innerHTML = `<span>${icon(w.dataset.ic)}</span><b></b><span class="cnt" hidden></span><button class="wbt" data-w="col" title="Sbalit nebo rozbalit">${icon('min')}</button><button class="wbt" data-w="pop"></button>`; h.querySelector('b').textContent = w.dataset.title; w.prepend(h); h.querySelector('span svg').style.cssText = 'width:16px;height:16px;display:block';
    const pop = () => { const r = w.getBoundingClientRect(), c = $('#cv').getBoundingClientRect(), s = st(id); const n = IDS.filter((q) => q !== id && flt(q)).length; s.x = Math.max(8, c.width - 342 - 34 * n); s.y = Math.max(8, Math.min(c.height - 260, r.top - c.top)) + 46 * n; s.col = 0; }, back = () => { delete st(id).x; delete st(id).y; state.tab = tabOf(id); };
    h.addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (!b) return; if (b.dataset.w === 'col') st(id).col = st(id).col ? 0 : 1; else if (flt(id)) back(); else pop(); apply(); });
    h.addEventListener('dblclick', (e) => { if (e.target.closest('.wbt')) return; st(id).col = st(id).col ? 0 : 1; apply(); });
    drag(h, () => ({ el: w, start: () => { if (!flt(id)) { const r = w.getBoundingClientRect(), c = $('#cv').getBoundingClientRect(); Object.assign(st(id), { x: r.left - c.left, y: r.top - c.top, col: 0 }); apply(); } }, move: (x, y) => { Object.assign(st(id), { x, y }); w.style.left = x + 'px'; w.style.top = y + 'px'; }, end: (e) => { const d = $('#dock').getBoundingClientRect(); $('#dock').classList.remove('over'); if (d.width && e.clientX > d.left) back(); apply(); } }));
  }
  let t = 0; addEventListener('resize', () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => { width(); for (const id of IDS) if (flt(id)) place(win(id), { ...st(id) }); }); }); apply();
}
const width = () => { const w = state.w && Math.max(300, Math.min(state.w, innerWidth * 0.42)); if (w && innerWidth > 820) document.documentElement.style.setProperty('--right', Math.round(w) + 'px'); else document.documentElement.style.removeProperty('--right'); };
// Okno zůstane celé na plátně
const place = (w, s) => { const c = $('#cv').getBoundingClientRect(); w.style.maxHeight = ''; s.x = Math.max(6, Math.min(c.width - w.offsetWidth - 6, s.x)); s.y = Math.max(6, Math.min(c.height - Math.min(w.offsetHeight, c.height - 12) - 6, s.y)); w.style.left = s.x + 'px'; w.style.top = s.y + 'px'; w.style.maxHeight = c.height - s.y - 6 + 'px'; };
// Tažení za hlavičku; get() vrací prvek a obsluhu
export function drag(h, get) {
  h.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button')) return; const o = get(), r = o.el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; let on = false; const W = window;
    const mv = (q) => { if (!on) { if (Math.hypot(q.clientX - e.clientX, q.clientY - e.clientY) < 5) return; on = true; o.start?.(); } const c = $('#cv').getBoundingClientRect(); o.move(q.clientX - c.left - dx, q.clientY - c.top - dy); const d = $('#dock').getBoundingClientRect(); if (o.end) $('#dock').classList.toggle('over', d.width > 0 && q.clientX > d.left); }, up = (q) => { W.removeEventListener('pointermove', mv); W.removeEventListener('pointerup', up); W.removeEventListener('pointercancel', up); if (on) o.end?.(q); }; W.addEventListener('pointermove', mv); W.addEventListener('pointerup', up); W.addEventListener('pointercancel', up); });
}
function apply() {
  width(); const body = $('#dkb'), was = body.dataset.tab; for (const [id, , , L] of TABS) { const b = $(`#dock [data-tab=${id}]`), on = id === state.tab, all = L.every(flt); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; b.classList.toggle('out', all); }
  for (const id of IDS) { const w = win(id), f = flt(id), s = st(id); w.classList.toggle('flt', f); w.classList.toggle('col', !!s.col); w.hidden = !f && tabOf(id) !== state.tab; if (f) { if (w.parentElement.id !== 'cv') $('#cv').append(w); place(w, s); } else { w.style.left = w.style.top = w.style.maxHeight = ''; if (w.parentElement !== body) body.append(w); } const p = w.querySelector('[data-w=pop]'); p.innerHTML = icon(f ? 'dock' : 'pop'); p.title = f ? 'Vrátit doprava' : 'Odepnout do okna'; }
  for (const id of IDS) { const w = win(id); if (w.parentElement === body) body.append(w); }
  let e = body.querySelector('.dke'); const none = TABS.find((t) => t[0] === state.tab)[3].every(flt); if (none && !e) { body.insertAdjacentHTML('beforeend', '<p class="dke note">Panel je odepnutý v okně nad modelem.</p>'); } else if (!none) e?.remove();
  body.dataset.tab = state.tab; if (was !== state.tab) body.scrollTop = 0; save(); onChange();
}
export function openTab(id) { state.tab = id; apply(); }
export const panelOn = (id) => flt(id) || tabOf(id) === state.tab;
export const tabNow = () => state.tab;
export function togglePanel(id) { st(id).col = 0; if (!flt(id)) state.tab = tabOf(id); apply(); if (!flt(id)) win(id).scrollIntoView({ block: 'nearest' }); }
export function resetPanels() { state = fresh(); apply(); }
export const PANELS = () => IDS.map((id) => { const w = win(id); return [id, w.dataset.title, w.dataset.ic]; });
