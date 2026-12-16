// Panely: ukotvené vpravo nebo plovoucí nad plátnem, rozložení si pamatuje prohlížeč
import { icon } from './icons.js';
const LS = 'penkava.panely', $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], DEF = { dily: {}, vlast: {}, tvar: { col: 1 }, svy: {}, model: { col: 1 }, velikost: { col: 1 }, tisk: {} };
let state = structuredClone(DEF), onChange = () => {};
const save = () => { try { localStorage.setItem(LS, JSON.stringify(state)); } catch { /* bez úložiště se rozložení nepamatuje */ } };

export function setupPanels(changed) {
  onChange = changed; try { const s = JSON.parse(localStorage.getItem(LS)); if (s) for (const k in DEF) state[k] = { ...s[k] }; } catch { /* výchozí */ }
  for (const w of $$('.win')) {
    const h = document.createElement('div'); h.className = 'wh'; h.dataset.float = ''; h.innerHTML = `<span>${icon(w.dataset.ic)}</span><b></b><span class="cnt" hidden></span><button class="wbt" data-w="pop"></button><button class="wbt" data-w="col" title="Sbalit nebo rozbalit">${icon('min')}</button><button class="wbt" data-w="x" title="Zavřít panel">${icon('x')}</button>`; h.querySelector('b').textContent = w.dataset.title; w.prepend(h); h.querySelector('span svg').style.cssText = 'width:16px;height:16px;display:block';
    const id = w.dataset.win; h.addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (!b) return; const s = state[id]; if (b.dataset.w === 'x') s.off = 1; if (b.dataset.w === 'col') s.col = s.col ? 0 : 1; if (b.dataset.w === 'pop') { if (s.x === undefined) { const r = w.getBoundingClientRect(), c = $('#cv').getBoundingClientRect(); s.x = Math.max(8, c.width - 320); s.y = Math.max(8, Math.min(c.height - 220, r.top - c.top)); s.col = 0; } else { delete s.x; delete s.y; } } apply(); });
    h.addEventListener('dblclick', (e) => { if (e.target.closest('.wbt')) return; state[id].col = state[id].col ? 0 : 1; apply(); });
    drag(h, () => ({ el: w, start: () => { const s = state[id]; if (s.x === undefined) { const r = w.getBoundingClientRect(), c = $('#cv').getBoundingClientRect(); s.x = r.left - c.left; s.y = r.top - c.top; s.col = 0; apply(); } }, move: (x, y) => { state[id].x = x; state[id].y = y; w.style.left = x + 'px'; w.style.top = y + 'px'; }, end: (e) => { const d = $('#dock').getBoundingClientRect(); $('#dock').classList.remove('over'); if (d.width && e.clientX > d.left) { delete state[id].x; delete state[id].y; } apply(); } }));
  }
  apply();
}
const place = (w, s) => { const c = $('#cv').getBoundingClientRect(); s.x = Math.max(-200, Math.min(c.width - 60, s.x)); s.y = Math.max(0, Math.min(c.height - 40, s.y)); w.style.left = s.x + 'px'; w.style.top = s.y + 'px'; };
// Tažení za hlavičku; get() vrací prvek a obsluhu
export function drag(h, get) {
  h.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button')) return; const o = get(), r = o.el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; let on = false; const W = window;
    const mv = (q) => { if (!on) { if (Math.hypot(q.clientX - e.clientX, q.clientY - e.clientY) < 5) return; on = true; o.start?.(); } const c = $('#cv').getBoundingClientRect(); o.move(q.clientX - c.left - dx, q.clientY - c.top - dy); const d = $('#dock').getBoundingClientRect(); if (o.end) $('#dock').classList.toggle('over', d.width > 0 && q.clientX > d.left); }, up = (q) => { W.removeEventListener('pointermove', mv); W.removeEventListener('pointerup', up); W.removeEventListener('pointercancel', up); if (on) o.end?.(q); }; W.addEventListener('pointermove', mv); W.addEventListener('pointerup', up); W.addEventListener('pointercancel', up); });
}
function apply() {
  for (const w of $$('.win')) { const s = state[w.dataset.win], f = s.x !== undefined; w.hidden = !!s.off; w.classList.toggle('flt', f); w.classList.toggle('col', !!s.col); if (f) { if (w.parentElement.id !== 'cv') $('#cv').append(w); place(w, s); } else { w.style.left = w.style.top = ''; if (w.parentElement.id !== 'dock') $('#dock').append(w); } const p = w.querySelector('[data-w=pop]'); p.innerHTML = icon(f ? 'dock' : 'pop'); p.title = f ? 'Ukotvit vpravo' : 'Odepnout do okna'; }
  const D = $('#dock'); for (const id of Object.keys(DEF)) { const w = document.querySelector(`.win[data-win=${id}]`); if (w.parentElement === D) D.append(w); }
  save(); onChange();
}
export const panelOn = (id) => !state[id].off;
export function togglePanel(id, want) { const s = state[id], on = want ?? (!!s.off || !!s.col); s.off = on ? 0 : 1; if (on) s.col = 0; apply(); if (on) document.querySelector(`.win[data-win=${id}]`).scrollIntoView({ block: 'nearest' }); }
export function resetPanels() { state = structuredClone(DEF); apply(); }
export const PANELS = () => $$('.win').map((w) => [w.dataset.win, w.dataset.title, w.dataset.ic]);
