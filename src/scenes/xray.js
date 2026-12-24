import { $$, clamp, range, outExpo } from '../lib/util.js';
import { put, fade, write, tally } from '../lib/engrave.js';
export default function xray(el, api) {
  const T = $$('.xray__copy h2 .ln > span', el), P = $$('.xray__copy > p', el), N = $$('.xray__nums > div', el).map((d) => ({ d, t: d.querySelector('dt').firstChild, n: +d.querySelector('dt').dataset.n })), copy = el.querySelector('.xray__copy');
  return { update(s) {
    T.forEach((n, i) => put(n, `translate3d(${((1 - range(s.p, 0, 0.22)) * (i ? 6 : -3)).toFixed(2)}%,${((1 - outExpo(clamp(s.enter * 1.6 - 0.6 - i * 0.14 + s.p * 5))) * 110).toFixed(1)}%,0)`));
    P.forEach((n, i) => { const e = range(s.enter + s.p * 3, 0.72 + i * 0.09, 1 + i * 0.12); fade(n, e); put(n, `translate3d(${((1 - e) * -44).toFixed(1)}px,${((0.5 - s.p) * (i + 1) * (api.small ? 3 : 9)).toFixed(1)}px,0)`); });
    if (!api.small) put(copy, `translate3d(0,calc(-50% + ${((0.5 - s.p) * 8).toFixed(2)}vh),0)`);
    N.forEach((x, i) => { const e = range(s.p, 0.42 + i * 0.05, 0.6 + i * 0.05); fade(x.d, e); put(x.d, `translate3d(${((1 - e) * 80).toFixed(1)}px,${((0.72 - s.p) * (3 - i) * 14).toFixed(1)}px,0)`); write(x.t, Math.round(x.n * tally(x, e > 0.3, s.dt, 1100)).toLocaleString('en-GB')); });
  } };
}
