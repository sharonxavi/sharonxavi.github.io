import * as THREE from 'three';
import { $, $$, clamp, lerp, range, outExpo, rng, hash, TAU } from '../lib/util.js';
import { fit } from '../lib/type.js';
import { put, fade } from '../lib/engrave.js';
import { flower, leaf, aim, stems } from '../flower/parts.js';
import { site } from '../content.js';

/** Every name is hashed into the measurements of one flower: the same name always grows the same one. */
const genes = (name) => { const R = rng(hash(name.trim().toLowerCase() || 'you')); return { W: lerp(0.3, 0.72, R()), p1: lerp(1.02, 1.95, R()), p0: lerp(0.3, 0.75, R()), ruffle: lerp(0.3, 2.6, R()), eye: lerp(0.14, 0.52, R()), heat: lerp(0.35, 1, R()), hue: lerp(-0.5, 1, R()), anthers: Math.round(lerp(18, 80, R())), spin: R() * TAU, size: lerp(0.86, 1.1, R()), seed: Math.floor(R() * 60), lean: lerp(-0.4, 0.3, R()), column: lerp(0.7, 1.35, R()) }; };
/** The flower on show. The last page takes it over from here. */
export const grown = { g: genes('you'), open: 1 };
/** Its stem with four leaves. Call the result every frame: place, scale, time, how far it has grown, size of the leaves. */
export const stalk = (S, G, M) => {
  const cv = { pts: [[0.3, -4.6, -0.5], [0.16, -1.9, -0.4], [0.1, -1.2, -0.36], [0.05, -0.6, -0.26], [0, -0.05, -0.05]], r0: 0.028, r1: 0.014, g0: 0, g1: 1, seg: 60 }, mesh = stems([cv], S.u); G.add(mesh); G.visible = false; S.scene.add(G);
  return (x, y, k, t, up, size = 1) => {
    G.position.set(x, y, 0); G.scale.setScalar(k); G.updateMatrixWorld(true); mesh.material.uniforms.uGrow.value = 0.6 + 0.4 * range(up, 0, 0.6);
    [[0.84, 1, 0], [0.79, -1, 1], [0.73, 1, 2], [0.91, -1, 3]].forEach(([at, side, i]) => { const q = cv.curve.getPointAt(at).multiplyScalar(k), o = range(up, 0.2 + i * 0.1, 0.5 + i * 0.1) * size; if (o < 0.02) return; aim([q.x + x, q.y + y, q.z], [side * 0.9, 0.25 + Math.sin(t * 0.7 + i) * 0.06, 0.35], i, 1, M); leaf(S.lo, M, { L: 0.56 * o * k, W: 0.11 * o * k, seed: i * 0.3, heat: 0.8, p0: 0.15, p1: 1.3 }); });
  };
};

export default function name(el, api) {
  const S = api.stage, T = $$('.naming__title .ln > span', el), form = $('.grow', el), input = $('input', form), M = new THREE.Matrix4(), G = new THREE.Group(); let next = null, bloom = 1;
  input.addEventListener('input', () => { // the last page's email then starts with the name
    next = genes(input.value); const who = input.value.trim(); $('#send').href = `mailto:${site.email}${who ? `?subject=${encodeURIComponent(`Rose of ${who}`)}&body=${encodeURIComponent(`Hi ${site.first},\n\n`)}` : ''}`;
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); input.blur(); $('.nav a[href="#contact"]').click(); });
  if (!S) return null; const stem = stalk(S, G, M);
  return {
    resize() { const f = fit(T[1], $('.naming', el).offsetWidth - 8, innerHeight * (api.small ? 0.075 : 0.15)); for (const x of T) { x.style.fontSize = x.style.width = ''; x.style.removeProperty('--w'); } T[0].closest('h2').style.cssText = `font-size:${f.size}px;--w:${f.w}`; },
    seek: (n) => (n === el ? 0.5 : 0.62),
    update(s) {
      T.forEach((n, i) => put(n, `translate3d(${((1 - range(s.p, 0, 0.3)) * (i ? 4 : -4)).toFixed(2)}%,${((1 - outExpo(clamp(s.enter * 1.7 - 0.7 - i * 0.14 + s.p * 5))) * 110).toFixed(1)}%,0)`));
      const f = range(s.enter + s.p * 2, 0.8, 1.2); fade(form, f); put(form, `translate3d(0,${((1 - f) * 70 + (0.5 - s.p) * 26).toFixed(1)}px,0)`);
      G.visible = !s.off && s.exit <= 0; if (!G.visible) return; const sm = api.small; // after this the last page carries the flower on
      if (next) { bloom -= s.dt / 260; if (bloom <= 0.06) { grown.g = next; next = null; bloom = 0.06; } } else bloom = Math.min(1, bloom + s.dt / 1100); // closing, changing, opening again
      const g = grown.g, o = 1 - (1 - bloom) ** 3, up = range(s.enter * 0.35 + s.p, 0.05, 0.95), x = sm ? 0.1 * S.aspect : S.aspect * 0.34, y = (sm ? 0.12 : -0.08) - (s.offset / s.h) * 2 + (s.p - 0.5) * 0.14; grown.open = o;
      stem(x, y, sm ? 0.72 : 1, s.t, up);
      aim([x, y, 0], [g.lean + Math.sin(s.t * 0.5) * 0.05 + (0.5 - s.p) * 0.25, 0.3 - s.p * 0.16, 1], g.spin + s.p * 1.6, 1, M); flower(S.hi, S.dots, M, { ...g, spin: 0, L: (sm ? 0.34 : 0.62) * g.size * (0.55 + 0.45 * range(up, 0.2, 0.7)), open: o * range(up, 0.25, 0.9) });
    },
  };
}
name.plain = true;
