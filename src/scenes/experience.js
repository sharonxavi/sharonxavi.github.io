import { $$, $, clamp, range, lerp } from '../lib/util.js';
import { fit } from '../lib/type.js';
export default function experience(el, api) {
  const B = $$('.band', el).map((b) => ({ b, org: $('.band__org > span', b), info: $('.band__info', b), li: $$('li', b), role: $('.band__role', b) })), n = B.length;
  return {
    seek: (x) => { const i = B.findIndex((y) => y.b.contains(x)); return i < 0 ? undefined : (i + 0.32) / (n - 1 + 0.64); },
    resize() { const w = api.scroll.w - $('.band__org', el).offsetLeft * 2 - (api.small ? 12 : 34); for (const x of B) { const f = fit(x.org, w, innerHeight * (api.small ? 0.13 : 0.31)); x.cap = f.size * 0.7; x.org.style.width = ''; } },
    update(s) {
      const H = s.h - 58, sm = api.small, min = H * (sm ? 0.115 : 0.108), c = lerp(-0.32, n - 1 + 0.32, s.p), w = B.map((_, i) => Math.exp(-(((i - c) / 0.52) ** 2))), sum = w.reduce((a, b) => a + b, 0); let y = 0;
      B.forEach((x, i) => {
        const h = min + (H - n * min) * (w[i] / sum), a = range(w[i] / sum, 0.3, 0.78), pad = lerp(H * 0.014, H * (sm ? 0.03 : 0.045), a), th = lerp(h - pad * 2, h * (sm ? 0.3 : 0.47) - pad, a);
        x.b.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; x.b.style.height = h.toFixed(1) + 'px'; x.b.style.setProperty('--a', a.toFixed(3)); x.b.style.setProperty('--o', i < c ? '100%' : '0%');
        x.org.style.transform = `translate3d(0,${(pad + (i === 0 ? a * 0 : 0)).toFixed(1)}px,0) scale(1,${(th / x.cap).toFixed(4)})`;
        const o = range(a, 0.62, 0.98); x.info.style.opacity = o; x.info.style.pointerEvents = o < 0.02 ? 'none' : ''; x.info.style.top = (th + pad * 2.1).toFixed(1) + 'px'; const d = i - c;
        x.role.style.transform = `translate3d(${(d * 4).toFixed(2)}vw,0,0)`; x.li.forEach((l, k) => (l.style.transform = `translate3d(${(d * (7 + k * 5)).toFixed(2)}vw,0,0)`)); y += h;
      });
    },
  };
}
