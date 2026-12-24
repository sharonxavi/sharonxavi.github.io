import * as THREE from 'three';
import { $, $$, clamp, lerp, range, back, inOut, linear } from '../lib/util.js';
import { fit } from '../lib/type.js';
import { put, fade } from '../lib/engrave.js';
import { flower, aim } from '../flower/parts.js';
import { site } from '../content.js';
import { grown, stalk } from './name.js';

/** The last page: how to reach me. The flower from the page before comes along, and its stem stands in the gap between the words. */
export default function contact(el, api) {
  const S = api.stage, box = $('.write', el), title = $('.write__title', el), rows = $$('.write__ln', title), L = $$('.l', title), rise = [$('.write__at', el), $('.write__mail', el), ...$$('.write__links li', el), $('.write__low', el)], copy = $('.copy button', el), said = $('.copy .sr', el), M = new THREE.Matrix4(), G = new THREE.Group(); let nod = false, shut = 0, wait;
  copy.addEventListener('click', async () => {
    let ok = true; try { await navigator.clipboard.writeText(site.email); } catch { ok = false; getSelection().selectAllChildren($('#mail', el)); } // where copying is not allowed, the address is selected instead
    nod = ok; copy.lastElementChild.textContent = ok ? 'Copied' : 'Selected'; said.textContent = ok ? 'Email address copied' : 'Email address selected, ready to copy'; copy.classList.add('done'); clearTimeout(wait); wait = setTimeout(() => { copy.classList.remove('done'); said.textContent = ''; }, 2400);
  });
  if (!S) return null; const stem = stalk(S, G, M);
  const me = {
    resize() {
      if (api.still) return; for (const n of [title, ...rows]) n.removeAttribute('style'); for (const l of L) l.style.removeProperty('--w');
      me.sets = (api.small ? rows : [title]).map((n) => ({ w: fit(n, box.clientWidth - 4, innerHeight * (api.small ? 0.092 : 0.15), 70).w, l: $$('.l', n) })); for (const n of [title, ...rows]) n.style.width = '';
      me.gap = api.small ? 0.5 : (rows[0].getBoundingClientRect().right + rows[1].getBoundingClientRect().left) / 2 / innerWidth;
    },
    seek: () => 0.55,
    update(s) {
      const sm = api.small, q = s.enter * 0.5 + s.p, run = lerp(-2, L.length + 1.5, range(s.p, 0.2, 1, linear)); let i = 0; // the letters grow from the ground, then a swell runs through them
      for (const { w, l } of me.sets) { const wave = l.map((_, j) => Math.exp(-(((i + j - run) / 1.15) ** 2))), mean = wave.reduce((a, b) => a + b, 0) / l.length; l.forEach((x, j) => { put(x, `scaleY(${Math.max(0.001, back(clamp((q - 0.2 - (i + j) * 0.022) / 0.2)) * (1 + 0.15 * wave[j] + 0.012 * Math.sin(s.t * 1.1 + j * 0.8))).toFixed(3)})`); x.style.setProperty('--w', clamp(w + (wave[j] - mean) * 26, 62, 125).toFixed(1)); }); i += l.length; }
      rise.forEach((x, j) => { const k = range(q, 0.44 + j * 0.03, 0.66 + j * 0.03); fade(x, k); put(x, `translate3d(0,${((1 - k) * 40 + (0.55 - s.p) * (sm ? 6 : 14)).toFixed(1)}px,0)`); });
      G.visible = !s.off; if (s.off) return; // the flower glides over from its place on the page before and grows
      if (nod) { shut = Math.min(1, shut + s.dt / 380); nod = shut < 0.62; } else shut = Math.max(0, shut - s.dt / 1100); grown.open = Math.min(1, grown.open + s.dt / 1100); // a nod: half shut and open again
      const g = grown.g, e = inOut(clamp(s.enter)), k = lerp(sm ? 0.72 : 1, sm ? 0.8 : 1.15, e), to = S.at(me.gap, sm ? 0.26 : 0.35), x = lerp(sm ? 0.1 * S.aspect : S.aspect * 0.34, to[0] - 0.045 * k, e), y = lerp(sm ? 0.19 : -0.01, to[1] + (s.p - 0.5) * 0.06, e);
      stem(x, y, k, s.t, 1, lerp(1, 0.75, e));
      aim([x, y, 0], [lerp(g.lean - 0.125, -0.05, e) + Math.sin(s.t * 0.5) * 0.05, 0.14, 1], g.spin + 1.6 + e * 1.1 + s.p * 1.4, 1, M);
      flower(S.hi, S.dots, M, { ...g, spin: 0, heat: lerp(g.heat, Math.min(g.heat, 0.55), e), L: lerp((sm ? 0.34 : 0.62) * g.size, (sm ? 0.5 : 0.94) * lerp(1, g.size, 0.4), e), open: grown.open * (1 - 0.9 * shut) });
    },
  };
  return me;
}
contact.plain = true;
