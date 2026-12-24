import { lerp, clamp, range, RED, INDIGO, INK } from './util.js';

/** A canvas that fills `el` (or an existing one), sized for the screen. */
export function plate(el, own) {
  const c = own || Object.assign(document.createElement('canvas'), { ariaHidden: 'true' }); if (!own) { c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; el.append(c); }
  const x = c.getContext('2d'), P = { c, x, w: 0, h: 0, d: 1, resize() { P.d = Math.min(devicePixelRatio || 1, 1.75); P.w = el.clientWidth; P.h = el.clientHeight; c.width = Math.round(P.w * P.d); c.height = Math.round(P.h * P.d); }, clear() { x.setTransform(P.d, 0, 0, P.d, 0, 0); x.clearRect(0, 0, P.w, P.h); P.dirty = false; } };
  return P;
}

/** A petal cut in lines: base at (x, y), length h along `a` (0 = up), half width w. Lines swell in the middle like a burin stroke. `ground` fills it first, so it hides what is behind. */
export function petal(c, x, y, h, w, a, color, lines = 11, vein, ground) {
  if (h < 0.5) return; c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = c.fillStyle = color; const W = (u) => (u < 0.62 ? 0.16 + 0.84 * (u / 0.62) ** 0.9 : Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.38) ** 2.4)));
  c.lineWidth = 1.5; c.beginPath(); for (const s of [-1, 1]) for (let i = 0; i <= 26; i++) { const u = s < 0 ? i / 26 : 1 - i / 26; c[i || s > 0 ? 'lineTo' : 'moveTo'](s * W(u) * w, -u * h); } c.closePath(); if (ground) { c.fillStyle = ground; c.fill(); c.fillStyle = color; } c.stroke();
  for (let k = 1; k < lines; k++) {
    const v = (k / lines) * 2 - 1, u1 = 0.99 - 0.16 * Math.abs(v) - 0.05 * ((k * 7) % 3), hot = vein && k % 3 === 1; if (hot) c.fillStyle = vein; else c.fillStyle = color; const t = clamp((w / lines) * 0.42, 0.35, hot ? 1.5 : 2.4) * (0.7 + 0.5 * (1 - Math.abs(v)));
    c.beginPath(); for (const s of [-1, 1]) for (let i = 0; i <= 14; i++) { const m = s < 0 ? i / 14 : 1 - i / 14, u = lerp(0.02, u1, m), sw = t * Math.sin(Math.PI * clamp(0.06 + m * 0.94)) ** 0.7; c[i || s > 0 ? 'lineTo' : 'moveTo'](v * W(u) * w * 0.97 + s * sw, -u * h); } c.fill();
  }
  c.restore();
}

/** A hanging flower drawn in lines. open: 0 is a shut bud, 1 is wide open. dir: where it points, 0 is up. */
export function bloom(c, x, y, L, dir, open, t) {
  const few = L < 90, fan = lerp(0.055, 0.46, open), W = L * lerp(0.13, 0.25, open);
  for (const i of [-2, 2, -1, 1, 0]) petal(c, x, y, L * (1 - Math.abs(i) * lerp(0.05, 0.02, open)), W, dir + i * fan + Math.sin(t * 1.3 + i) * 0.012 * (1 + open), INDIGO, few ? 6 : 11, RED, INK);
  if (open > 0.3) { // the column that every hibiscus has
    const k = range(open, 0.3, 0.9), l = L * 1.12 * k, sx = Math.sin(dir), cy = -Math.cos(dir); c.strokeStyle = c.fillStyle = RED; c.lineWidth = few ? 1.5 : 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + sx * l, y + cy * l); c.stroke();
    c.beginPath(); for (let i = 0; i < 16; i++) { const u = lerp(0.52, 1, i / 15) * l, s = (i % 2 ? 1 : -1) * L * 0.045 * (1.25 - i / 22), px = x + sx * u - cy * s, py = y + cy * u + sx * s, r = few ? 1.3 : 2.8; c.moveTo(px + r, py); c.arc(px, py, r, 0, 7); } c.fill();
  }
  for (const i of [-2, 2, -1, 1, 0]) petal(c, x, y, L * 0.34, L * 0.05, dir + i * lerp(0.17, 0.5, open), RED, few ? 3 : 5, null, INK);
}

/** A single tapering stroke, the mark a burin leaves. */
export function needle(c, x, y0, y1, w) { c.moveTo(x - w, y0); c.quadraticCurveTo(x - w * 0.7, lerp(y0, y1, 0.6), x, y1); c.quadraticCurveTo(x + w * 0.7, lerp(y0, y1, 0.6), x + w, y0); }
/** Show or hide a node without touching the style every frame. */
export const show = (n, on) => { if (n._on !== on) { n._on = on; n.style.visibility = on ? '' : 'hidden'; } };
export const put = (n, css) => { if (n._t !== css) { n._t = css; n.style.transform = css; } };
export const fade = (n, o) => { const v = Math.round(o * 200) / 200; if (n._o !== v) { n._o = v; n.style.opacity = v; } };
/** Counts on a short timer once `on`, so a number never rests at a wrong value while someone reads. */
export const tally = (o, on, dt, ms = 800) => { o._k = Math.min(1, Math.max(0, (o._k ?? 0) + (on ? dt : -2 * dt) / ms)); return o._k ? 1 - (1 - o._k) ** 3 : 1; };
export const write = (n, t) => { if (n.nodeValue !== t) n.nodeValue = t; };
