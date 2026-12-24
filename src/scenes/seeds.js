import { $$, clamp, range, outExpo, lerp } from '../lib/util.js';
import { put, fade } from '../lib/engrave.js';
export default function seeds(el) {
  const T = $$('.seeds__title .ln > span', el), A = $$('.seed', el).map((a) => [...a.children]);
  return { update(s) {
    T.forEach((n, i) => put(n, `translate3d(${(lerp(i ? 5 : -5, i ? -5 : 5, s.p) * (1 - range(s.p, 0.35, 0.65) * 0)).toFixed(2)}%,${((1 - outExpo(clamp(s.enter * 1.7 - 0.7 - i * 0.14 + s.p * 5))) * 110).toFixed(1)}%,0)`));
    A.forEach((k, i) => k.forEach((n, j) => { const e = range(s.p, 0.14 + i * 0.1 + j * 0.05, 0.34 + i * 0.1 + j * 0.05); fade(n, e); put(n, `translate3d(${((0.6 - s.p) * (i ? -40 : 40) * (j + 1) * 0.5).toFixed(1)}px,${((1 - e) * 46).toFixed(1)}px,0)`); }));
  } };
}
