import * as THREE from 'three';
import { $$, clamp, range, lerp } from '../lib/util.js';
import { fit } from '../lib/type.js';
import { put, fade } from '../lib/engrave.js';
import { flower, aim } from '../flower/parts.js';

export default function statement(el, api) {
  const sets = $$('.mani', el).map((m) => $$('.mani__row', m).map((r) => ({ r, c: $$('.mani__copy', r) }))), notes = $$('.mani__notes li', el), W = new THREE.Matrix4(); let rows = sets[0];
  return {
    resize() {
      rows = sets[api.small ? 1 : 0]; const w = api.scroll.w - (api.small ? 34 : 84), cap = innerHeight * (api.small ? 0.17 : 0.24);
      // as large as the words can go with the menu above and the note below
      const F = rows.map(({ c }) => fit(c[1], w, cap)), room = innerHeight * 0.97 - (api.small ? 168 : 122) - innerHeight * (api.small ? 0.016 : 0.024) * (rows.length - 1), k = Math.min(1, room / F.reduce((a, f) => a + f.size * 0.74, 0));
      rows.forEach(({ c }, i) => { for (const x of c) { x.style.fontSize = F[i].size * k + 'px'; x.style.setProperty('--w', F[i].w); x.style.width = ''; } });
    },
    update(s) {
      const q = s.p * 2 - 1, off = Math.sign(q) * Math.abs(q) ** 2.1, side = clamp(Math.abs(q) * 2.4 - 0.25);
      rows.forEach(({ r, c }, i) => {
        const d = i % 2 ? 1 : -1; r.style.transform = `translate3d(${(d * off * s.w * (0.92 + i * 0.12)).toFixed(1)}px,0,0) skewX(${clamp(s.vel * d * -0.16, -9, 9).toFixed(2)}deg) scaleY(${(1 - 0.1 * Math.abs(off)).toFixed(3)})`;
        c[0].style.opacity = c[2].style.opacity = side * 0.96; const k = lerp(1, 0.965, Math.sin(s.p * Math.PI)); c[1].style.transform = `scaleX(${k})`;
      });
      notes.forEach((n, i) => { const a = range(s.p, 0.24 + i * 0.05, 0.36 + i * 0.05), b = range(s.p, 0.68 + i * 0.03, 0.78 + i * 0.03), d = i % 2 ? -1 : 1; fade(n, a * (1 - b)); put(n, `translate3d(${(d * ((1 - a) * -90 + b * 90) + (0.5 - s.p) * 46).toFixed(1)}px,0,0)`); });
      if (s.off || s.exit > 0.9) return; // an ink flower turns behind the words and closes as they leave
      const o = range(s.p, 0.02, 0.4) * (1 - 0.75 * range(s.p, 0.55, 1)), [x, y] = api.stage.at(api.small ? 0.62 : 0.74, 0.5);
      aim([x - s.p * 0.5, y + s.offset / s.h * 2 + (0.5 - s.p) * 0.3, -0.6], [-0.5 + s.p * 0.8, 0.5, 1], s.p * 3.4, 1, W); flower(api.stage.hi, api.stage.dots, W, { L: (api.small ? 0.62 : 1.08) * range(s.p, 0, 0.3), open: o, seed: 4, heat: 0.3, fade: 1 });
    },
  };
}
