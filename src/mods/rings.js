import { TAU, rng, clamp, lerp, range, outCubic, RED, INDIGO } from '../lib/util.js';
import { plate } from '../lib/engrave.js';
import { education } from '../content.js';

/** A dark patch with soft left and top edges, laid behind the certificates. Drawn once, because blurring it live is slow. */
let soft; const veil = () => {
  if (soft) return soft; const n = 96, c = (soft = Object.assign(document.createElement('canvas'), { width: n, height: n })).getContext('2d'), d = c.createImageData(n, n), e = (x) => { const t = clamp(x / 0.3); return t * t * (3 - 2 * t); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.data[(y * n + x) * 4 + 3] = 255 * e(x / n) * e(y / n); c.putImageData(d, 0, 0); return soft;
};
/** Growth rings, one band per year of the degree, grown from the middle outwards as you scroll. */
export default function mount(el, api) {
  const P = plate(el), R = rng(31), A = 150, W = 15, years = Array.from({ length: education.years[1] - education.years[0] }, (_, i) => education.years[0] + i), names = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];
  const ph = Array.from({ length: 7 }, () => R() * TAU), wob = (a, r) => 1 + 0.034 * Math.sin(a * 2 + ph[0]) + 0.022 * Math.sin(a * 3 + ph[1] + r * 1.4) + 0.011 * Math.sin(a * 7 + ph[2] + r * 5) + 0.005 * Math.sin(a * 17 + ph[3] + r * 19) - 0.05 * Math.exp(-((((a - 2.1 + TAU) % TAU) / 0.2) ** 2)) * r;
  const lines = []; years.forEach((y, i) => { for (let j = 0; j < W; j++) { const u = (j / W) ** 0.82; lines.push({ r: (i + 0.14 + u * 0.82) / years.length, w: lerp(0.8, 3, u ** 2) * (0.8 + R() * 0.4), gap: R() * TAU, len: R() < 0.3 ? 0.15 + R() * 0.7 : 0, i }); } lines.push({ r: (i + 1) / years.length, w: 4.5, gap: i * 1.3, red: true, i }); });
  return {
    resize() { P.resize(); const c = el.closest('.scene')?.querySelector('.certs'); this.box = c ? [c.offsetLeft - 26, c.offsetTop - 22] : null; },
    update(s) {
      const c = P.x, sm = api.small, w = P.w, h = P.h, low = h < 720, // a phone with its address bar showing
         cx = sm ? w * 0.8 : w * 0.79, cy = sm ? h * (low ? 0.64 : 0.58) : h * 0.47, max = sm ? Math.min(w * 0.43, h * (low ? 0.2 : 0.24)) : Math.min(h * 0.5, w * 0.29), grow = range(s.enter * 0.16 + s.p, 0.03, 0.98, (t) => t) * 1.06, rot = -0.6 + s.p * 0.9 + Math.sin(s.t * 0.12) * 0.03 + s.vel * 0.0006; P.clear();
      c.save(); c.translate(cx, cy); c.rotate(rot); c.lineCap = 'round'; const pts = Math.round(A * (sm ? 0.7 : 1));
      for (const L of lines) {
        const e = clamp((grow - L.r * 0.96) / 0.055); if (e <= 0) continue; const rr = L.r * max * (0.93 + 0.07 * outCubic(e)); c.strokeStyle = L.red ? '#F32E35' : L.w > 1.3 ? '#7274ff' : INDIGO; c.lineWidth = L.w * (0.35 + 0.65 * e) * (sm ? 0.8 : 1);
        const a0 = L.gap, span = TAU * outCubic(e) - (L.red ? 0 : L.len); if (span <= 0) continue; const n = Math.max(6, Math.round((pts * span) / TAU * (0.35 + L.r))); c.beginPath(); for (let k = 0; k <= n; k++) { const a = a0 + (k / n) * span, r = rr * wob(a, L.r); c[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.stroke();
      }
      // rays and one crack, the way old wood splits
      c.strokeStyle = '#2f3196'; c.lineWidth = 1; c.beginPath(); for (let k = 0; k < 84; k++) { const a = (k / 84) * TAU + Math.sin(k * 7) * 0.03, r0 = (0.1 + 0.55 * ((k * 0.618) % 1)) * max, r1 = Math.min(r0 + (0.1 + 0.2 * ((k * 0.37) % 1)) * max, grow * max * 0.97); if (r1 > r0) { c.moveTo(Math.cos(a) * r0 * wob(a, 0.5), Math.sin(a) * r0 * wob(a, 0.5)); c.lineTo(Math.cos(a) * r1 * wob(a, 0.5), Math.sin(a) * r1 * wob(a, 0.5)); } } c.stroke();
      // the year, set along its own ring
      c.textAlign = 'center'; c.textBaseline = 'middle'; years.forEach((y, i) => {
        const e = range(grow, (i + 0.62) / years.length, (i + 0.98) / years.length); if (e < 0.02) return; const size = (sm ? 12 : 17) + i * (sm ? 0.6 : 1.4), rad = ((i + 0.56) / years.length) * max, t = `${names[i]} year  ${y} to ${y + 1}`; c.font = `700 ${size}px "Archivo Variable"`; const adv = [...t].map((ch) => c.measureText(ch).width + size * 0.05), tot = adv.reduce((a, b) => a + b, 0) / rad; let a = -Math.PI / 2 - tot / 2 + (i % 2 ? 1 : -1) * (0.5 - s.p) * 1.5 - rot;
        const sp = tot + 0.12; c.save(); c.globalAlpha = e; c.strokeStyle = '#08070B'; c.lineWidth = size * 1.5; c.lineCap = 'butt'; c.beginPath(); for (let k = 0; k <= 16; k++) { const b = a - 0.06 + (k / 16) * sp, r = rad * wob(b, (i + 0.56) / 4); c[k ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); } c.stroke(); c.fillStyle = '#d8d8fb'; [...t].forEach((ch, k) => { const m = a + adv[k] / rad / 2, r = rad * wob(m, (i + 0.56) / 4); c.save(); c.translate(Math.cos(m) * r, Math.sin(m) * r); c.rotate(m + Math.PI / 2); c.fillText(ch, 0, 0); c.restore(); a += adv[k] / rad; }); c.restore();
      });
      c.restore(); const k = this.box ? range(s.p, 0.42, 0.62) : 0; if (k > 0) { const [bx, by] = this.box; c.save(); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = k * 0.9; c.drawImage(veil(), bx - 120, by - 110, w - bx + 130, h - by + 120); c.restore(); }
    },
  };
}
