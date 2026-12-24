import { $, $$, clamp, lerp, range, outExpo } from './util.js';
import { put, fade } from './engrave.js';

/** Text panels that take turns while a section is pinned. T: where each one starts in the scroll, and the end. */
export function turns(el, T) {
  const P = $$('.turn', el).map((n) => {
    const h = $(':scope > h3:not(.sr)', n); if (h) h.innerHTML = h.innerHTML.split(' ').map((w) => `<span class="lw"><span>${w}</span></span>`).join(' ');
    return { n, h, w: h ? $$('.lw > span', h) : [], k: [...n.children].filter((x) => x !== h && !x.matches('.sr, .inv__say, .suspects')) };
  });
  return {
    P,
    /** Where to scroll for something inside a panel. */
    seek(node) { const i = P.findIndex((x) => x.n.contains(node)); return i < 0 ? undefined : lerp(T[i], T[i + 1], i === P.length - 1 ? 0.72 : i ? 0.5 : 0.2); },
    /** Moves the panels, and says how far along each one is (null while it rests). lift: how far they travel, in % of the screen. */
    update(s, lift = 9) {
      return P.map((x, i) => {
        const v = clamp((s.p - T[i]) / (T[i + 1] - T[i])), on = !s.off && s.p > T[i] - 0.0005 && s.p < T[i + 1], end = i === P.length - 1 ? 0 : range(v, 0.93, 1);
        if (x.on !== on) { x.on = on; x.n.style.pointerEvents = on ? '' : 'none'; if (!on) fade(x.n, 0); } if (!on) return null;
        const a = i ? v : clamp(s.enter * 1.5 - 0.5) * 0.3 + v; fade(x.n, (i ? range(v, 0, 0.04) : 1) * (1 - end)); put(x.n, `translate3d(0,calc(var(--ty, -50%) + ${(lerp(lift, -lift, v) * 0.5).toFixed(2)}vh),0)`);
        x.w.forEach((w, j) => put(w, `translate3d(0,${((1 - outExpo(clamp((a - 0.005 - j * 0.014) / 0.15))) * 106).toFixed(1)}%,0)`));
        x.k.forEach((n, j) => { const e = range(a, 0.07 + j * 0.035, 0.2 + j * 0.035); fade(n, e); put(n, `translate3d(0,${((1 - e) * 34).toFixed(1)}px,0)`); });
        return v;
      });
    },
  };
}
