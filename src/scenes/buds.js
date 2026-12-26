import * as THREE from 'three';
import { $, $$, clamp, lerp, range, linear } from '../lib/util.js';
import { put } from '../lib/engrave.js';
import { stems, flower, leaf, aim } from '../flower/parts.js';

export default function buds(el, api) {
  const S = api.stage, track = $('.track', el), G = new THREE.Group(), M = new THREE.Matrix4(), W = new THREE.Matrix4(); S.scene.add(G); G.visible = false;
  const K = api.mods['./mods/minis.js'], art = (n) => (K?.has(n.dataset.mini) ? K.mini(n.dataset.mini, n, api) : null); // a project without a drawing of its own gets a larger flower
  const B = $$('.bud', el).map((b, i) => ({ b, h: $('h3', b), ps: $$(':scope > :is(p, dl)', b), hang: $('.bud__hang', b), mini: art($('.bud__mini', b)), rest: { bud: 0.03, opening: 0.32, bloom: 0.72 }[b.dataset.stage] ?? 0.03, a: 0, v: 0, i })); let mesh;
  const me = {
    resize() {
      me.W = track.scrollWidth; me.px = 2 / innerHeight; const u = (x) => x * me.px; me.len = u(me.W); if (mesh) { G.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); } // the branch every bud hangs from, as long as the track
      const y = (x) => 0.795 - 0.045 * Math.sin(x * 1.3) - 0.03 * Math.sin(x * 2.9 + 1), pts = []; for (let x = -1.2; x <= me.len + 1.6; x += 0.45) pts.push([x, y(x), -0.12 + 0.08 * Math.sin(x * 1.9)]);
      const C = [{ pts, r0: 0.026, r1: 0.007, g0: 0, g1: 1, seg: 260 }]; me.y = y;
      for (const x of B) { x.x = u(x.b.offsetLeft + x.b.offsetWidth * (api.small ? 0.2 : 0.17)); x.y = y(x.x); x.w = x.b.offsetWidth; x.l = x.b.offsetLeft; x.mini?.resize?.(); }
      me.leaves = []; for (let x = 0.3, i = 0; x < me.len + 1; x += 0.34 + 0.14 * Math.sin(i * 2.3), i++) me.leaves.push([x, i % 2 ? 1 : -1, i]);
      mesh = stems(C, S.u, 9); G.add(mesh);
    },
    seek: (n) => { const b = B.find((x) => x.b.contains(n)); return b && clamp((b.l + b.w * 0.45 - api.scroll.w / 2) / (me.W - api.scroll.w)); },
    still(i) { for (const b of B) b.mini?.update(i); },
    prime(p) { for (const b of B) b.mini?.update({ p, t: 0 }); },
    update(s) {
      const p = s.p, run = me.W - s.w, x = -run * p; put(track, `translate3d(${x.toFixed(1)}px,0,0)`);
      const gx = -S.aspect + x * me.px, gy = (s.offset / s.h) * -2; G.visible = !s.off && s.exit < 0.99; if (G.visible) { G.position.set(gx, gy, 0); G.updateMatrixWorld(true); mesh.material.uniforms.uGrow.value = range(s.enter * 0.16 + p * 0.98, 0, 1.02, linear) * 1.02 + 0.02; }
      const tip = -1.2 + (me.len + 2.8) * mesh.material.uniforms.uGrow.value;
      if (G.visible) for (const [lx, up, i] of me.leaves) { const sx = lx + gx; if (sx < -S.aspect - 0.5 || sx > S.aspect + 0.5) continue; const o = range(tip, lx, lx + 0.5); if (o < 0.02) continue; aim([sx, me.y(lx) + gy, 0], [0.55 * Math.sin(i * 1.7) + s.vel * 0.012, up * 0.8, 0.45], i, 1, W); leaf(S.lo, W, { L: 0.27 * o, W: 0.056 * o, seed: i * 0.21, heat: 0.7, p0: 0.2, p1: 1.1 + 0.4 * Math.sin(i + s.t * 0.7) }); }
      me.acc = Math.min(80, (me.acc || 0) + s.dt); const swings = Math.floor(me.acc / 16.67); me.acc -= swings * 16.67;
      for (const b of B) {
        const left = b.l + x, k = clamp((s.w - left) / (s.w + b.w)), mid = 1 - clamp(Math.abs(k - 0.5) * 2.4), on = left < s.w + 40 && left + b.w > -40;
        for (let n = 0; n < swings; n++) { b.v = (b.v + (-b.a * 0.035 + s.vel * 0.0011)) * 0.93; b.a += b.v; } // a small pendulum, pushed by the scroll
        if (!on) continue; if (!s.off) b.mini?.update({ ...s, p: b.i ? k : k * s.enter }); // the first drawing plays while the section arrives
        const e = Math.sign(0.5 - k) * Math.max(0, Math.abs(0.5 - k) - 0.17) * 1.5; // the lines arrive apart, stand together while you read, then part again
        put(b.h, `translate3d(${(e * 130).toFixed(1)}px,0,0)`); b.ps.forEach((n, j) => put(n, `translate3d(${(e * (190 + j * 55)).toFixed(1)}px,0,0)`));
        if (!G.visible) continue; const o = range(tip, b.x, b.x + 0.5), L = (api.small ? 0.36 : 0.43) * o * (b.mini ? 1 : 1.45), a = b.a + Math.sin(s.t * 0.9 + b.i) * 0.05; if (o < 0.03) continue;
        const px = b.x + gx, py = b.y + gy; if (Math.abs(px) > S.aspect + 0.6) continue; const drop = 0.1, bx = px + Math.sin(a) * drop, by = py - Math.cos(a) * drop;
        for (let j = 0; j < 7; j++) { M.compose(new THREE.Vector3(lerp(px, bx, j / 6), lerp(py, by, j / 6), 0.02), new THREE.Quaternion(), new THREE.Vector3().setScalar(0.0085)); S.dots.push(M, 1, 0.3); }
        aim([bx, by, 0.02], [Math.sin(a), -Math.cos(a), 0.22], b.i * 1.3 + k * 2.6, 1, W); flower(S.hi, S.dots, W, { L, open: b.rest + (b.rest > 0.5 ? 0.26 : 0.17) * mid * mid, seed: b.i + 2, eye: 0.25, heat: 1 });
      }
    },
  };
  return me;
}
