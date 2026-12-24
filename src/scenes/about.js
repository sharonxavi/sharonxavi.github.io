import * as THREE from 'three';
import { $$, $, clamp, range, outExpo, lerp, linear } from '../lib/util.js';
import { put, fade } from '../lib/engrave.js';
import { flower, aim } from '../flower/parts.js';
import { engraver } from '../flower/shaders.js';

export default function about(el, api) {
  const S = api.stage, w = $$('.about__text .w', el), ln = $$('.about__title .ln > span', el), f = $$('.facts > div', el), copy = $('.about__copy', el), plate = $('.about__plate', el), M = new THREE.Matrix4(); let face = null;
  if (plate && !plate.hidden) new THREE.TextureLoader().load(new URL('portrait.jpg', document.baseURI).href, (t) => {
    t.colorSpace = THREE.NoColorSpace; const a = t.image.width / t.image.height; face = new THREE.Mesh(new THREE.PlaneGeometry(a, 1), new THREE.ShaderMaterial({ ...engraver, uniforms: { ...S.u, tex: { value: t }, uGap: { value: 40 }, uReg: { value: new THREE.Vector2() }, uIn: { value: 0 }, uAsp: { value: a } }, blending: THREE.NoBlending })); face.frustumCulled = false; face.visible = false; S.scene.add(face); S.renderer.initTexture(t); S.warm(); me.a = a;
  });
  const me = { update(s) {
    ln.forEach((n, i) => put(n, `translate3d(${((1 - range(s.p, 0, 0.3)) * (i ? 14 : -6)).toFixed(2)}%,${((1 - outExpo(clamp(s.enter * 1.7 - 0.7 - i * 0.14 + s.p * 3))) * 108).toFixed(1)}%,0)`));
    const n = w.length, c = range(s.p, 0.06, 0.66, linear) * (n + 10) - 4; w.forEach((e, i) => { const k = clamp((c - i) / 6); fade(e, 0.22 + 0.78 * k); put(e, `translate3d(0,${((1 - k) * 7).toFixed(1)}px,0)`); });
    f.forEach((e, i) => { const k = range(s.p, 0.5 + i * 0.06, 0.66 + i * 0.06); fade(e, k); put(e, `translate3d(${((1 - k) * 60).toFixed(1)}px,0,0)`); });
    if (!api.small) put(copy, `translate3d(0,calc(-50% + ${((0.5 - s.p) * 9).toFixed(2)}vh),0)`);
    const on = !s.off && s.exit < 0.99; if (face) face.visible = on; if (!on || (plate && plate.hidden)) return;
    // few wide lines at first, then finer and finer until there is a face; behind it the flower opens like a halo
    const sm = api.small, oy = (-s.offset / s.h) * 2, h = (sm ? 0.96 : 1.78) * (1 + s.p * 0.05), [x] = S.at(sm ? 0.5 : 0.232, 0), base = sm ? 1 - 2 * 0.5 : -1, z = 0.12, k = 1 - z / S.D, turn = Math.sin(s.t * 0.4) * 0.03;
    if (face) { face.position.set(x * k, (base + h / 2 + oy - (1 - range(s.enter, 0, 1)) * 0.25) * k, z); face.scale.setScalar(h * k); const u = face.material.uniforms; u.uGap.value = lerp(46, sm ? 3.6 : 4.6, 1 - (1 - range(s.enter * 0.34 + s.p, 0.16, 0.86, linear)) ** 2.2) * S.dpr; const r = (1 - range(s.p, 0.05, 0.62)) ** 2; u.uReg.value.set(r * 0.34 + s.vel * 0.0009, r * -0.12); u.uIn.value = range(s.enter * 0.5 + s.p, 0.12, 0.7); }
    aim([x + (sm ? 0 : 0.02), base + h * 0.64 + oy, -0.42], [turn + 0.06, 0.1, 1], 0.4 + s.p * 1.9 + turn, 1, M); flower(S.hi, null, M, { L: (sm ? 0.44 : 0.82) * range(s.enter * 0.5 + s.p, 0.1, 0.62), open: range(s.enter * 0.4 + s.p, 0.14, 0.8), seed: 9, eye: 0.42, heat: 1, calyx: false });
  } };
  return me;
}
