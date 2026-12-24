import * as THREE from 'three';
import { rng, clamp, lerp, damp } from '../lib/util.js';
const E = new THREE.Euler(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const wrap = (x, a) => ((((x + a) % (2 * a)) + 2 * a) % (2 * a)) - a;

/** Loose petals that fall through every section. Scrolling carries them at different speeds, so depth is always moving. */
export class Drift {
  constructor(n) { const R = rng(42); this.n = n; this.amt = 0; this.it = Array.from({ length: n }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (0.35 + R() * 0.75), y: R() * 2 - 1, z: lerp(-3.4, 0.25, R() ** 1.4), r: [R() * 6, R() * 6, R() * 6], s: 0.5 + R(), L: 0.15 + R() * 0.17, seed: R() })); }
  /** quiet: [left, right, top] of the small text, 0 to 1 of the screen. Petals fade there. */
  draw(stage, scroll, t, target, dt = 16.67, quiet = null, floor = 0.24) {
    this.amt = damp(this.amt, target, 0.06, dt); this.q = damp(this.q ?? 0, quiet ? 1 : 0, 0.08, dt); if (quiet) this.r = [quiet[0], quiet[1], quiet[2] ?? -0.3].map((v, i) => damp(this.r?.[i] ?? v, v, 0.1, dt)); const k = scroll.y / scroll.vh;
    for (let i = 0; i < this.n; i++) {
      const o = this.it[i], f = clamp(this.amt * this.n - i); if (f < 0.01) continue;
      const near = (o.z + 3.4) / 3.65, par = 0.3 + near * 1.15, reach = (1 - o.z / stage.D) * 1.25;
      P.set(o.x * stage.aspect * reach + Math.sin(t * 0.3 * o.s + i) * 0.08, wrap(o.y * reach + k * 2 * par - t * 0.045 * o.s, reach + 0.3), o.z);
      E.set(o.r[0] + t * 0.22 * o.s + k * 1.5 * o.s, o.r[1] + k * 0.9 + t * 0.1, o.r[2] + Math.sin(t * 0.4 + i) * 0.4 + k * 0.6 * (i % 2 ? 1 : -1));
      M.compose(P, Q.setFromEuler(E), S); const w = 1 - o.z / stage.D, sx = (P.x / w / stage.aspect) * 0.5 + 0.5, sy = 0.5 - (P.y / w) * 0.5, [a, b, c] = this.r || [2, 3, 0], hush = this.q * clamp((sx - a + 0.07) / 0.07) * clamp((b + 0.07 - sx) / 0.07) * clamp((sy - c + 0.08) / 0.08); stage.lo.push(M, [0, 1, o.seed, 1 - (1 - floor) * hush], [o.L * f, o.L * 0.5 * f, 0, 0.8], [0.7, 1.5, 1.2, 0.2]);
    }
  }
}
