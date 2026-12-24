export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Ease towards a target at the same pace on every screen, whatever its refresh rate. */
export const damp = (a, b, k, dt) => a + (b - a) * (1 - (1 - k) ** (Math.min(dt, 64) / 16.67));
export const smooth = (t) => t * t * (3 - 2 * t);
export const linear = (t) => t;
export const outCubic = (t) => 1 - (1 - t) ** 3;
export const outExpo = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
export const inCubic = (t) => t * t * t;
export const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const back = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
/** Eased 0..1 progress of p between a and b. */
export const range = (p, a, b, e = smooth) => e(clamp((p - a) / (b - a)));
/** Rises over a..b, holds, falls over c..d. */
export const pulse = (p, a, b, c, d, e = smooth) => range(p, a, b, e) * (1 - range(p, c, d, e));
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const rgb = (c, a = 1) => `rgba(${c.map((x) => Math.round(clamp(x) * 255)).join(',')},${a})`;
/** Small seeded generator, so every drawing is the same on every visit. */
export const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const hash = (str) => {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
};
export const INK = '#08070B', RED = '#F32E35', INDIGO = '#4E50DE';
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
