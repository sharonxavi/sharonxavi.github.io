import * as THREE from 'three';
import { $, $$, clamp, damp, lerp, range, outCubic, outExpo, inOut, smooth } from '../lib/util.js';
import { fit } from '../lib/type.js';
import { flower, leaf, aim, stems } from '../flower/parts.js';

const V = (a) => new THREE.Vector3(...a);
// The plant, in units of half a screen height, measured from the main flower.
const CURVES = [
  { pts: [[0.3, -1.75, -0.5], [0.2, -1.1, -0.42], [0.12, -0.62, -0.34], [0.05, -0.2, -0.24], [0, 0.0, -0.05]], r0: 0.03, r1: 0.015, g0: 0, g1: 0.62, seg: 70 },
  { pts: [[0.13, -0.66, -0.35], [0.42, -0.42, -0.42], [0.68, 0.06, -0.4], [0.72, 0.5, -0.34]], r0: 0.018, r1: 0.009, g0: 0.3, g1: 0.82 },
  { pts: [[0.1, -0.5, -0.32], [-0.26, -0.36, -0.4], [-0.55, 0.12, -0.42], [-0.6, 0.55, -0.4]], r0: 0.016, r1: 0.008, g0: 0.34, g1: 0.86 },
  { pts: [[0.42, -0.42, -0.42], [0.72, -0.36, -0.3], [0.98, -0.14, -0.2]], r0: 0.012, r1: 0.006, g0: 0.5, g1: 0.9 },
  { pts: [[0.2, -1.1, -0.42], [-0.12, -0.95, -0.36], [-0.46, -0.78, -0.3], [-0.72, -0.76, -0.24]], r0: 0.014, r1: 0.005, g0: 0.2, g1: 0.74 },
];
// curve, position along it, direction, length, width, roll
const LEAVES = [
  [0, 0.5, [0.9, 0.3, 0.25], 0.62, 0.13, 1], [0, 0.32, [-0.8, 0.1, 0.3], 0.66, 0.13, 2], [0, 0.18, [0.9, -0.05, 0.3], 0.74, 0.15, 0], [0, 0.7, [-0.85, -0.2, 0.2], 0.5, 0.1, 3],
  [1, 0.42, [0.9, -0.25, 0.3], 0.52, 0.1, 1], [1, 0.72, [-0.5, 0.75, -0.1], 0.46, 0.09, 2], [1, 0.86, [0.95, 0.15, 0.1], 0.4, 0.085, 0], [2, 0.4, [-0.9, -0.35, 0.3], 0.5, 0.1, 1], [2, 0.66, [-0.9, 0.5, 0.1], 0.46, 0.09, 3], [2, 0.84, [0.75, 0.6, 0], 0.34, 0.07, 2],
  [3, 0.6, [0.3, -0.95, 0.2], 0.46, 0.09, 0], [4, 0.45, [-0.2, 0.95, 0.2], 0.44, 0.09, 1], [4, 0.72, [-0.55, -0.8, 0.3], 0.5, 0.1, 2], [4, 1, [-0.5, -0.86, 0.25], 0.5, 0.1, 0], [0, 0.06, [-0.9, 0.35, 0.2], 0.7, 0.14, 1],
];

export default function cover(el, api) {
  const S = api.stage, name = $('.cover__name .name', el), over = $('.name--over', el), L = $$('.cover__name .l', el), O = $$('.name--over .l', el);
  const flood = $('.cover__flood', el), ui = $$('.folio, .cover__low, .plate', el), sub = $$('.cover__sub .ln > span', el);
  for (const k of [3, 5]) O[k]?.classList.add('over'); // these letters pass in front of the flower
  const mesh = stems(CURVES, S.u), G = new THREE.Group(); G.add(mesh); S.scene.add(G); G.visible = false;
  const M = new THREE.Matrix4(), W = new THREE.Matrix4(), IN = 2900; let t0 = 0, base = { w: 62 }, box, ptr = 0, px = 0.5, wd = L.map(() => 0);
  addEventListener('pointermove', (e) => { px = e.clientX / innerWidth; ptr = 1; }, { passive: true });
  // the flower comes apart in ink once the red has filled the screen
  const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), burst = (p, s) => {
    const n = api.small ? 22 : 44; for (let k = 0; k < n; k++) {
      const h = (k * 0.618034) % 1, life = clamp((p - 0.64 - h * 0.13) / 0.24) + s.exit * 0.9, r = life ** 0.8 * (0.35 + 1.25 * ((k * 0.37) % 1)) * Math.max(1, S.aspect * 0.8), a = k * 2.39996 + life * 1.5; if (life <= 0) continue;
      P.set(Math.cos(a) * r, Math.sin(a) * r - (s.offset / s.h) * -0.9, -0.7 + h * 0.95); E.set(k + life * 5 + s.t * 0.2, k * 2 + life * 3, a); M.compose(P, Q.setFromEuler(E), ONE); const L = (api.small ? 0.2 : 0.27) * (0.6 + h * 0.8) * clamp(life * 9); S.lo.push(M, [0, 1, h, 1], [L, L * 0.5, 0, 0.6], [0.6, 1.6, 1.3, 0.2]);
    }
  };
  const me = {
    resize() { const s = api.small; L.forEach((l) => l.style.removeProperty('--w')); const m = $('.cover__name', el).offsetLeft; base = fit(name, api.scroll.w - m * 2 - (s ? 12 : 30), innerHeight * (s ? 0.3 : innerHeight < 720 ? 0.32 : 0.37)); over.style.fontSize = name.style.fontSize; over.style.setProperty('--w', base.w); box = L.map((l) => l.offsetLeft + l.offsetWidth / 2); me.nw = name.offsetWidth; me.o = (m + box[4]) / api.scroll.w * 2 - 1; },
    update(s) {
      t0 ||= performance.now(); // the opening starts with the first frame, not while things are still loading
      const i = api.still ? 1 : clamp((performance.now() - t0) / IN), p = s.p, a = range(p, 0.02, 0.56, inOut), z = Math.exp(a * 2.15), f = range(p, 0.36, 0.585), sm = api.small; me.i = i;
      // letters: rise once, widen under the pointer, then part as the camera goes through
      L.forEach((l, k) => {
        const e = outExpo(clamp(i * 2.4 - k * 0.1)), near = ptr * (1 - range(p, 0, 0.12)) * Math.exp(-(((box?.[k] || 0) / (me.nw || 1) - px) ** 2) * 16); wd[k] = damp(wd[k], near, 0.12, s.dt);
        const mean = wd.reduce((x, y) => x + y, 0) / 6, w = clamp(base.w + (wd[k] - mean) * 34, 62, 125), side = k < 3 ? -1 : 1, part = range(p, 0.06, 0.6, (t) => t * t);
        const T = `translate3d(${(side * part * s.w * (0.26 + 0.12 * Math.abs(k - 2.5))).toFixed(1)}px,${((1 - e) * 112 + (k % 2 ? -1 : 1) * range(p, 0, 0.5) * 16).toFixed(2)}%,0) scale(${(1 + part * 0.85).toFixed(3)},${(1 + part * 0.5).toFixed(3)})`;
        for (const n of [l, O[k]]) { n.style.transform = T; n.style.setProperty('--w', w.toFixed(1)); }
      });
      name.style.clipPath = over.style.clipPath = i < 0.62 ? 'inset(-4% -20% -1% -20%)' : 'none'; over.style.opacity = 1 - range(p, 0.04, 0.2); name.style.opacity = 1 - range(p, 0.55, 0.72);
      sub.forEach((n, k) => (n.style.transform = `translate3d(0,${(1 - outExpo(clamp(i * 2.6 - 0.8 - k * 0.14))) * 110}%,0)`));
      ui.forEach((n, k) => { n.style.opacity = range(i, 0.42 + k * 0.05, 0.8) * (1 - range(p, 0.03, 0.2)); n.style.transform = `translate3d(0,${-range(p, 0, 0.26, (t) => t) * (70 + k * 34)}px,0)`; n.style.visibility = p > 0.22 ? 'hidden' : ''; });
      const fl = range(p, 0.6, 0.69); flood.style.opacity = fl; me.over = p > 0.665 ? 'onRed' : null;
      S.glow = 1 - range(p, 0.36, 0.52); S.u.uFlood.value = f * 1.25; S.u.uFill.value = lerp(0.86, 1, a);
      me.gone = s.off || p > 0.7 || s.exit > 0.98; G.visible = !me.gone && p < 0.6; if (me.gone) S.u.uFlood.value = 0;
      if (!s.off && p > 0.64 && s.exit < 0.98) burst(p, s); if (me.gone) return;
      // camera: everything is scaled about the main flower while it slides to the middle of the screen
      const g = api.still ? 1 : outCubic(clamp(i * 1.12)), home = sm ? [0.12, -0.03] : [S.aspect * me.o, 0.06], sc = (sm ? 0.52 : 1) * z, cx = lerp(home[0], 0, a), cy = lerp(home[1], 0, a), sway = Math.sin(s.t * 0.5) * 0.02;
      G.position.set(cx, cy, 0); G.rotation.set(0, (px - 0.5) * 0.12 * (1 - a) + sway, 0); G.scale.setScalar(sc); G.updateMatrixWorld(true);
      mesh.material.uniforms.uGrow.value = g; const fadeB = 1 - range(p, 0.3, 0.55);
      if (G.visible) LEAVES.forEach(([c, at, dir, len, w, roll], k) => {
        const cv = CURVES[c], o = outCubic(clamp((g - lerp(cv.g0, cv.g1, at)) / 0.22)); if (o < 0.02) return;
        const q = cv.curve.getPointAt(at); aim([q.x, q.y, q.z], dir, roll, 1, M); W.multiplyMatrices(G.matrixWorld, M);
        leaf(S.lo, W, { L: len * o, W: w * o, seed: k * 0.137, heat: 0.75, p0: 0.12, p1: 0.9 + 0.5 * Math.sin(k * 2.1) + sway * 6, fade: fadeB });
      });
      const minor = (pos, dir, o) => { aim(pos, dir, o.roll || 0, 1, M); W.multiplyMatrices(G.matrixWorld, M); flower(S.lo, S.dots, W, { fade: fadeB, anthers: 14, heat: 1, ...o }); };
      if (G.visible) {
        minor([0.72, 0.5, -0.34], [0.32, 0.85, 0.5], { L: 0.38 * range(g, 0.74, 0.96), open: 0.1 + 0.42 * range(i, 0.55, 1) + a * 0.2, seed: 5 });
        minor([-0.6, 0.55, -0.4], [-0.3, 1, 0.25], { L: 0.3 * range(g, 0.78, 0.98), open: 0.05 + 0.1 * a, seed: 7 });
        minor([0.98, -0.14, -0.2], [0.75, 0.75, 0.3], { L: 0.24 * range(g, 0.82, 1), open: 0.02 + 0.12 * a, seed: 9 });
      }
      const o = api.still ? 1 : inOut(clamp(i * 1.7 - 0.62)), face = smooth(a);
      aim([cx, cy, 0], [lerp(-0.34 + (px - 0.5) * 0.3 + sway, 0, face), lerp(0.34, 0, face), 1], 0.35 + a * 0.9 + sway, 1, W);
      flower(S.hi, S.dots, W, { L: 0.66 * sc * (0.5 + 0.5 * range(g, 0.5, 0.85)), open: o * (0.96 + 0.04 * Math.sin(s.t * 0.8)), seed: 3, column: 1 - range(p, 0.5, 0.7), eye: 0.25, heat: 1, calyx: p < 0.34 });
    },
  };
  return me;
}
