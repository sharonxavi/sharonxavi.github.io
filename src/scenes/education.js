import { $, $$, clamp, range, outExpo } from '../lib/util.js';
import { put, fade } from '../lib/engrave.js';
export default function education(el, api) {
  const T = $$('.edu h2 .ln > span', el), P = $$('.edu > p:not(.edu__grade)', el), g = $('.edu__grade', el), H = $('.certs h3', el), C = $$('.certs li', el);
  return { update(s) {
    T.forEach((n, i) => put(n, `translate3d(${((1 - range(s.p, 0, 0.3)) * (i ? 5 : -3)).toFixed(2)}%,${((1 - outExpo(clamp(s.enter * 1.7 - 0.7 - i * 0.14 + s.p * 5))) * 110).toFixed(1)}%,0)`));
    P.forEach((n, i) => { const e = range(s.p, 0.03 + i * 0.05, 0.18 + i * 0.05); fade(n, e); put(n, `translate3d(${((1 - e) * -50).toFixed(1)}px,${((0.4 - s.p) * 26).toFixed(1)}px,0)`); });
    const e = range(s.p, 0.16, 0.3); fade(g, e); put(g, `translate3d(0,${((1 - e) * 60 + (0.5 - s.p) * 30).toFixed(1)}px,0)`);
    const h = range(s.p, 0.5, 0.6); fade(H, h); put(H, `translate3d(${((1 - h) * 60).toFixed(1)}px,0,0)`); C.forEach((n, i) => { const k = range(s.p, 0.54 + i * 0.055, 0.68 + i * 0.055); fade(n, k); put(n, `translate3d(${((1 - k) * 90).toFixed(1)}px,${((1 - s.p) * 16).toFixed(1)}px,0)`); });
  } };
}
