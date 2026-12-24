import * as THREE from 'three';
import { $, $$, clamp, damp, lerp, range, linear, back, outExpo, hex, mix3, rgb, INDIGO, RED, INK } from '../lib/util.js';
import { put, fade, show, plate, petal, bloom } from '../lib/engrave.js';
import { stems, leaf, flower, aim } from '../flower/parts.js';

const OPEN = { bloom: 1, opening: 0.45, bud: 0.04, seed: 0 };

/** A wheel of skills. When it rests on one, a twig grows under its group, with a flower or a leaf for every place the skill was used. */
export default function skills(el, api) {
  const S = api.stage, drum = $('.drum__in', el), W = $$('.drum__in span', el), G = $$('.groups li', el), list = $('.groups', el), n = W.length, step = 19, red = hex(RED), ind = hex(INDIGO), ink = hex(INK), done = hex('#9C9DEB'), M = new THREE.Matrix4(), X = new THREE.Matrix4(), grp = new THREE.Group(); let mesh, cv; S.scene.add(grp); grp.visible = false;
  const told = $$('.groups [id]', el), first = G.map((_, g) => W.findIndex((w) => +w.dataset.g === g)), counts = G.map((_, g) => W.filter((w) => +w.dataset.g === g).length);
  const B = $$('.where', el).map((b, i) => ({ b, i, g: +b.dataset.g, head: $('.where__h', b), rows: $$('li', b), idle: $('.where__idle', b), k: 0 })), twig = $('.where__twig', el), P = plate(twig); let on = B[0], act = 0, rest = 0; B.forEach((b) => show(b.b, b === on));
  /** The places a skill was used in come up one after the other. */
  const grow = (s, y) => {
    const { k, rows } = on, sm = api.small, from = sm ? -1 : 1; if (!sm) put(on.b, `translate3d(0,${y.toFixed(1)}px,0)`); const h = range(k, 0, 0.3); fade(on.head, h); put(on.head, `translate3d(${((1 - outExpo(h)) * 18 * from).toFixed(1)}px,0,0)`);
    rows.forEach((r, j) => { const e = clamp((k - 0.14 - j * 0.12) / 0.4); fade(r, range(e, 0, 0.6)); put(r, `translate3d(${((1 - outExpo(e)) * 30 * from).toFixed(1)}px,0,0)`); r.style.setProperty('--e', e.toFixed(2)); }); if (on.idle) fade(on.idle, range(k, 0.6, 1));
    if (sm) return; put(twig, `translate3d(0,${y.toFixed(1)}px,0)`); if (k < 0.02 && P.dirty === false) return; P.clear(); P.dirty = k >= 0.02; const c = P.x, end = on.mid.at(-1) * range(k, 0, 0.75), at = (v) => P.w - 15 + Math.sin(v * 0.035 + s.t * 0.8) * 2.4 - v * 0.03;
    c.strokeStyle = RED; c.lineCap = 'round'; for (let v = 0; v < end; v += 6) { c.lineWidth = lerp(3.4, 1.6, v / on.mid.at(-1)); c.beginPath(); c.moveTo(at(v), v); c.lineTo(at(Math.min(end, v + 6)), Math.min(end, v + 6)); c.stroke(); }
    on.mid.forEach((v, j) => { const o = back(clamp((k - 0.16 - j * 0.12) / 0.4)), kind = rows[j].dataset.kind, sway = Math.sin(s.t * 1.2 + j) * 0.06 + clamp(s.vel * 0.004, -0.2, 0.2); if (o < 0.03) return; kind === 'leaf' ? petal(c, at(v), v, 25 * o, 5.6 * o, -1.9 + sway, RED, 4, null, INK) : bloom(c, at(v) - 5 * o, v + 1, (kind === 'bloom' ? 19 : 22) * o, -1.95 + sway, OPEN[kind] ?? 1, s.t); });
  };
  const me = {
    resize() {
      const fs = parseFloat(getComputedStyle(W[0]).fontSize), max = api.scroll.w * (api.small ? 0.9 : 0.56); me.R = (fs * 0.86) / (2 * Math.tan((step * Math.PI) / 360));
      me.fit = W.map((w) => { w.style.setProperty('--w', 62); return Math.min(1, max / w.offsetWidth); }); me.wide = W.map((w, i) => { w.style.setProperty('--w', 125); const full = w.offsetWidth; w.style.setProperty('--w', 62); const nar = w.offsetWidth; return clamp(62 + (63 * (max / me.fit[i] - nar)) / Math.max(1, full - nar), 62, 112); });
      me.listTop = list.offsetTop - (api.small ? 0 : list.offsetHeight / 2); G.forEach((l) => { l.y = l.offsetTop + l.offsetHeight; l.gap ??= 0; }); for (const b of B) { b.h = b.b.offsetHeight + 10; b.mid = b.rows.map((r) => r.offsetTop + r.offsetHeight / 2); if (api.small) put(b.b, ''); } P.resize(); P.dirty = true;
      if (mesh) { grp.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); } const A = S.aspect, x = api.small ? A * -0.96 : A * 0.33, pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([x + Math.sin(t * 11) * 0.09, lerp(-1.35, 1.25, t), -0.5 + Math.cos(t * 11) * 0.09]); }
      cv = { pts, r0: 0.03, r1: 0.008, g0: 0, g1: 1, seg: 160 }; mesh = stems([cv], S.u, 9); grp.add(mesh);
    },
    seek: (node) => { const i = told.includes(node) ? told.indexOf(node) : B.findIndex((x) => x.b.contains(node)); return i < 0 ? undefined : (i + 0.6) / (n + 0.2); }, // the moment the wheel rests on that skill
    update(s) {
      const c = lerp(-0.6, n - 0.4, s.p), now = clamp(Math.round(c), 0, n - 1), g = +W[now].dataset.g; put(drum, `translate3d(0,0,${(-me.R).toFixed(1)}px) rotateX(${(c * step).toFixed(2)}deg)`);
      W.forEach((w, i) => {
        const d = ((((i - c + n / 2) % n) + n) % n) - n / 2, a = Math.abs(d); if (a > 4.6) { if (w._v !== 0) { w._v = 0; w.style.visibility = 'hidden'; } return; } if (w._v !== 1) { w._v = 1; w.style.visibility = 'visible'; }
        const k = Math.exp(-((d / 0.55) ** 2)); w.style.color = rgb(mix3(mix3(ind, ink, clamp((a - 0.8) / 4.2)), red, k)); w.style.setProperty('--w', lerp(62, me.wide[i], k).toFixed(1)); put(w, `rotateX(${(-(c + d) * step).toFixed(1)}deg) translateZ(${me.R.toFixed(1)}px) scale(${me.fit[i].toFixed(3)}) translate3d(${(k * 10 + s.vel * (i % 2 ? 0.22 : -0.22)).toFixed(1)}px,0,0)`);
      });
      // the evidence waits until the wheel has rested on a skill for a moment, so nothing flickers while someone scrolls past
      rest = now === act ? rest + s.dt : 0; act = now; if (on.i !== act) { on.k -= s.dt / 150; if (on.k <= 0) { on.k = 0; show(on.b, false); on = B[act]; show(on.b, true); } } else if (rest > 150 || on.b.contains(document.activeElement)) on.k = Math.min(1, on.k + s.dt / 760);
      // the groups make room for it
      let y = 0; const room = api.small ? 0 : G.reduce((a, l, i) => a + (l.gap = damp(l.gap, i === g && s.enter > 0.4 ? B[act].h : 0, 0.13, s.dt)), 0); let twigY = 0;
      G.forEach((l, i) => { const k = i === g ? 1 : 0; l.k = damp(l.k ?? 0, k, 0.16, s.dt); const q = counts[i] ? clamp((c - first[i] + 0.5) / counts[i]) : 0; l.style.setProperty('--c', rgb(mix3(mix3(ind, done, q), red, l.k))); const oy = api.small ? 0 : y - room / 2; put(l, `translate3d(${(-l.k * 18).toFixed(1)}px,${oy.toFixed(1)}px,0) scale(${(1 + l.k * 0.22).toFixed(3)})`); if (i === on.g) twigY = me.listTop + l.y + oy + 2; if (!api.small) y += l.gap; });
      if (!s.off) grow(s, twigY);
      // a climbing stem: one leaf per skill, one flower per finished group
      grp.visible = !s.off && s.exit < 0.99; if (!grp.visible) return; const oy = (-s.offset / s.h) * 2, up = 0.16 * s.enter + 0.86 * range(s.p, 0, 1.03, linear), z = api.small ? 0.66 : 1; grp.position.set(0, oy, 0); mesh.material.uniforms.uGrow.value = up;
      for (let i = 0; i < n; i++) { const t = 0.04 + (i / n) * 0.92, o = range(up, t, t + 0.05); if (o < 0.02) continue; const q = cv.curve.getPointAt(t), a = i * 2.4 + s.p * 2.2; aim([q.x, q.y + oy, q.z], [Math.cos(a), 0.55 + Math.sin(s.t * 0.8 + i) * 0.06, Math.sin(a) * 0.8 + 0.25], i, 1, M); leaf(S.lo, M, { L: 0.25 * o * z, W: 0.052 * o * z, seed: i * 0.17, heat: 0.7, p0: 0.2, p1: 1.25 }); }
      G.forEach((_, i) => { if (!counts[i]) return; const t = 0.04 + ((first[i] + counts[i] - 0.4) / n) * 0.92, o = range(up, t, t + 0.07), e = i % 2 ? 1 : -1; if (o < 0.02) return; const q = cv.curve.getPointAt(Math.min(1, t)); aim([q.x + e * 0.1 * z, q.y + oy + 0.02, q.z + 0.12], [e * 0.45 + Math.sin(s.t * 0.7 + i) * 0.06, 0.3, 1], i + s.p * 4, 1, X); flower(S.lo, S.dots, X, { L: 0.17 * o * z, open: o * 0.98, seed: i + 1, eye: 0.3, anthers: 10 }); });
    },
  };
  return me;
}
