// Vytáhne z písma Figtree tvary znaků, které střih používá
import opentype from 'opentype.js'; import { readFileSync, writeFileSync } from 'node:fs';
const load = (s) => { const b = readFileSync(`node_modules/@fontsource/figtree/files/figtree-${s}-600-normal.woff`); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }, F = [load('latin'), load('latin-ext')];
const chars = ' !"%&\'()*+,-./0123456789:;=?ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz°×²–„“ÁČĎÉĚÍŇÓŘŠŤÚŮÝŽáčďéěíňóřšťúůýžäöüßÄÖÜłŁ_'; const out = {};
for (const c of chars) { const f = F.find((x) => x.charToGlyphIndex(c) > 0); if (!f) { console.warn('chybí', c); continue; } const g = f.charToGlyph(c), k = 1000 / f.unitsPerEm, r = (v) => Math.round(v * k); let px = 0, py = 0; const d = [];
  for (const q of g.path.commands) { if (q.type === 'Z') d.push(['Z']); else { if (q.type === 'Q') d.push(['C', px + 2 / 3 * (q.x1 - px), py + 2 / 3 * (q.y1 - py), q.x + 2 / 3 * (q.x1 - q.x), q.y + 2 / 3 * (q.y1 - q.y), q.x, q.y].map((v, i) => (i ? r(v) : v))); else if (q.type === 'C') d.push(['C', r(q.x1), r(q.y1), r(q.x2), r(q.y2), r(q.x), r(q.y)]); else d.push([q.type, r(q.x), r(q.y)]); px = q.x; py = q.y; } }
  out[c] = [r(g.advanceWidth), ...d]; }
writeFileSync('src/glyphs.json', JSON.stringify(out)); console.log(Object.keys(out).length, 'znaků', JSON.stringify(out).length);
