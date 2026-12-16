// Úkosy: pod jakým úhlem se která hrana řeže
// Úkos jedné strany ve stupních: kladný pod díl, záporný ven, 0 kolmo
export function bevel(angle, mode, main) {
  const a = Math.abs(angle), s = Math.sign(angle);
  if (mode === '45') return a < 30 ? 0 : a < 70 ? (main ? 45 * s : 0) : 45 * s;
  return a < 19 ? 0 : s * Math.min(60, Math.round(a / 2 / 5) * 5);
}

// Úkosy jedné strany spoje po úsecích mezi značkami: [začátek, konec]. Při plynulém řezu se náklon mezi značkami rovnoměrně mění.
export function cuts(c, mode, main) {
  if (mode === '45') return c.seg.map((z) => { const b = bevel(z.angle, mode, main); return [b, b]; });
  const g = (a) => { const t = Math.abs(a), s = Math.sign(a), r = (x) => Math.round(x / 5) * 5; if (t < 12) return 0; return s * (mode === 'exact' ? Math.min(60, r(t / 2)) : main ? Math.min(45, r(t)) : Math.max(0, Math.min(45, r(t - 45)))); }, B = c.at.map(g); return c.seg.map((_, i) => [B[i], B[i + 1]]);
}
// Lom, který oba řezy dohromady dají v úseku i na místě t
export const lom = (c, i, t, mode) => [true, false].reduce((s, m) => { const [a, b] = cuts(c, mode, m)[i]; return s + Math.abs(a + t * (b - a)); }, 0);
