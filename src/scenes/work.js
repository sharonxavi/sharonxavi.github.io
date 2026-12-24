import * as THREE from 'three';
import { $$, $, clamp, damp, range, lerp, outExpo, hex, mix3, rgb, INDIGO, RED } from '../lib/util.js';
import { flower, aim } from '../flower/parts.js';
const OPEN = { bloom: 1, opening: 0.48, bud: 0.05, seed: 0 };
export default function work(el, api) {
  const T = $$('.index__title .l', el), R = $$('.index li', el).map((li) => ({ li, a: $('a', li), name: $('.index__name', li), st: $('.index__stage', li), g: $('.glyph', li), stage: li.dataset.stage })), tail = el.querySelector('.index li:last-child')?.dataset.stage === 'seed' ? 0.72 : 0, M = new THREE.Matrix4(), S = new THREE.Vector3(), ind = hex(INDIGO), red = hex(RED); let hov = -1;
  R.forEach((r, i) => { r.a.addEventListener('pointerenter', () => (hov = i)); r.a.addEventListener('pointerleave', () => (hov = -1)); r.k = 0; });
  const me = {
    resize() { const y0 = $('.index', el).offsetTop, x0 = $('.index', el).offsetLeft; for (const r of R) { r.y = y0 + r.li.offsetTop + r.li.offsetHeight / 2; r.x = x0 + r.g.offsetWidth / 2; r.h = r.li.offsetHeight; }
      for (const r of R) { const n = r.name, w = (v) => (n.style.setProperty('--w', v), n.offsetWidth), full = w(125), nar = w(62); r.max = clamp(62 + (63 * (r.a.clientWidth - r.st.offsetWidth - (n.offsetLeft - r.a.offsetLeft) - 14 - api.scroll.w * 0.016 - nar)) / Math.max(1, full - nar), 62, 125); } },
    seek: (n) => { const i = R.findIndex((r) => r.li.contains(n)); return i < 0 ? undefined : (i + 1.4) / (R.length + 1.8); },
    update(s) {
      T.forEach((l, i) => { const e = outExpo(clamp(s.enter * 1.5 - 0.5 - i * 0.05 + s.p * 2)); l.style.transform = `translate3d(0,${(1 - e) * 120}%,0)`; l.style.setProperty('--w', (62 + 63 * Math.max(0, 1 - Math.abs(s.p * 11 - i - 0.5) * 0.62)).toFixed(1)); });
      const c = lerp(-1.4, R.length + 0.4, s.p);
      // the big flower takes the stage of whichever project is being read
      if (!s.off && s.exit < 0.98) {
        let o = 0, sum = 0; R.forEach((r, i) => { const k = Math.exp(-(((i - clamp(c, 0, R.length - 1)) / 0.6) ** 2)); o += k * (OPEN[r.stage] - (r.stage === 'seed' ? 0.05 : 0)); sum += k; }); o /= sum; me.o = damp(me.o ?? o, o, 0.16, s.dt);
        const sm = api.small, [fx, fy] = api.stage.at(sm ? 0.82 : 0.708, (sm ? 0.2 : 0.62) + s.offset / s.h), g = 1 - tail * range(c, R.length - 2.6, R.length - 1.4), L = (sm ? 0.3 : 0.65) * g * range(s.enter, 0.3, 1), up = 1 - range(me.o, 0.05, 0.7);
        aim([fx, fy - up * L * 0.42, -0.2], [lerp(-0.3, 0.1, up) + Math.sin(s.p * 7) * 0.16, lerp(0.3, 1, up), lerp(1, 0.3, up)], s.p * 5, 1, M); flower(api.stage.hi, api.stage.dots, M, { L, open: me.o, seed: 3, eye: 0.25, heat: 1 });
      }
      R.forEach((r, i) => {
        const e = outExpo(clamp(s.enter * 2.2 - 1 - i * 0.045 + s.p * 6)), near = hov === i ? 1 : hov < 0 ? Math.exp(-(((i - c) / 0.85) ** 2)) : 0; r.k = damp(r.k, near, hov < 0 ? 0.5 : 0.2, s.dt);
        const col = rgb(mix3(ind, red, r.k)); r.name.style.setProperty('--w', lerp(62, r.max || 125, r.k).toFixed(1)); r.li.style.setProperty('--c', col); r.a.style.transform = `translate3d(${((1 - e) * (i % 2 ? 60 : -60) + r.k * 1.6).toFixed(2)}vw,0,0)`; r.st.style.color = r.k > 0.5 ? '' : 'var(--dim)';
        if (s.off || s.exit > 0.98 || e < 0.05) return; const bloomed = range(s.enter * 2.2 - i * 0.045 + s.p * 6, 1.1, 1.85), // open by the time the list is, so finished work never looks unfinished
           [x, y] = api.stage.at((r.x + ((1 - e) * (i % 2 ? 0.6 : -0.6) + r.k * 0.016) * s.w) / s.w, (r.y + s.offset) / s.h), sz = (r.h / s.h) * 2;
        if (r.stage === 'seed') { S.setScalar(sz * 0.16 * (1 + r.k * 0.4)); M.compose(new THREE.Vector3(x, y, 0), new THREE.Quaternion(), S); api.stage.dots.push(M, r.k > 0.4 ? 1 : 0, 0.3); return; }
        const op = OPEN[r.stage] * (0.12 + 0.88 * bloomed), up = r.stage === 'bloom' ? 0.25 : 1; aim([x, y - sz * lerp(0.42, 0.06, op), 0], [0.12, up, lerp(0.45, 1, op)], i + s.p * 4 + r.k, 1, M); flower(api.stage.lo, api.stage.dots, M, { L: sz * lerp(0.9, 0.62, op) * (1 + r.k * 0.45), open: op, seed: i, anthers: 5, eye: 0.3 });
      });
    },
  };
  return me;
}
