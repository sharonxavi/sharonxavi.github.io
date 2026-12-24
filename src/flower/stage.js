import * as THREE from 'three';
import { hex, INK, RED, INDIGO, clamp } from '../lib/util.js';
import { Blades, Dots, veinTexture } from './parts.js';
import * as SH from './shaders.js';

const ink = hex(INK), red = hex(RED), indigo = hex(INDIGO);
/** Colour sets the plant can be printed in. */
export const THEMES = {
  night: { line: indigo, lit: [0.44, 0.45, 1.0], hot: [1.0, 0.15, 0.2], fill: ink },
  onRed: { line: [0.05, 0.03, 0.045], lit: [0.02, 0.015, 0.03], hot: [0.02, 0.01, 0.02], fill: red },
  onIndigo: { line: [0.05, 0.045, 0.1], lit: [0.03, 0.027, 0.06], hot: red, fill: indigo },
};

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance', premultipliedAlpha: true }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0); r.autoClear = false;
    this.small = Math.min(innerWidth, innerHeight) < 620;
    this.u = {
      uTime: { value: 0 }, uSp: { value: 6 }, uFill: { value: 1 }, uFlood: { value: 0 }, uSignal: { value: 1 }, uWind: { value: 0 },
      uEdge: { value: new THREE.Vector3(1e6, 0, 1) }, uSize: { value: new THREE.Vector2(1, 1) },
      ...Object.fromEntries(['cLineA', 'cLitA', 'cHotA', 'cFillA', 'cLineB', 'cLitB', 'cHotB', 'cFillB'].map((k) => [k, { value: new THREE.Vector3() }])), uL: { value: new THREE.Vector3(-0.45, 0.62, 0.65).normalize() },
    };
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.05, 60); this.D = 1 / Math.tan((14 * Math.PI) / 180); this.camera.position.set(0, 0, this.D);
    const tex = veinTexture(this.small ? 512 : 768), s = this.small;
    this.hi = new Blades(s ? 52 : 84, s ? 30 : 48, 48, this.u, tex);   // the main flower
    this.lo = new Blades(s ? 26 : 38, s ? 14 : 20, 260, { ...this.u, uFlood: { value: 0 } }, tex);  // everything else
    this.dots = new Dots(320, this.u);
    this.scene.add(this.hi.mesh, this.lo.mesh, this.dots.mesh);
    // post
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
    this.quad.frustumCulled = false; this.ps = new THREE.Scene(); this.ps.add(this.quad); this.pc = new THREE.Camera();
    const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: SH.fsVert, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.mBright = mat(SH.brightFrag, { tex: { value: null }, px: { value: new THREE.Vector2() } });
    this.mBlur = mat(SH.blurFrag, { tex: { value: null }, dir: { value: new THREE.Vector2() } });
    this.mComp = mat(SH.compFrag, { tex: { value: null }, b1: { value: null }, b2: { value: null }, uGlow: { value: new THREE.Vector2(1, 1) }, uEdge: this.u.uEdge, uAlpha: { value: 1 } });
    const o = { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { samples: this.small ? 2 : 4, type: THREE.UnsignedByteType });
    this.t = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    this.quality = 1; this.glow = 1; this.alpha = 1; this.frames = []; this.resize(); this.theme('night');
  }
  /** Print in set a above the edge and set b below it. edge and dome are CSS pixels from the top. */
  theme(a, b = a, edge = 1e5, dome = 0) {
    const u = this.u, d = this.dpr || 1;
    for (const [s, T] of [['A', THEMES[a]], ['B', THEMES[b]]]) for (const [n, key] of [['cLine', 'line'], ['cLit', 'lit'], ['cHot', 'hot'], ['cFill', 'fill']]) u[n + s].value.set(...T[key]);
    u.uEdge.value.set(edge * d, dome * d, this.H || 1); this.glowAB = [a === 'night' ? 1 : 0, b === 'night' ? 1 : 0];
  }
  resize() {
    const w = (this.w = this.canvas.clientWidth || innerWidth), h = (this.h = this.canvas.clientHeight || innerHeight);
    const cap = Math.sqrt((this.small ? 1.7e6 : 3.1e6) / (w * h));
    this.dpr = clamp(Math.min(devicePixelRatio || 1, 2, cap) * this.quality, 0.55, 2);
    const W = Math.max(2, Math.round(w * this.dpr)), H = Math.max(2, Math.round(h * this.dpr));
    this.H = H; this.u.uSize.value.set(W, H); this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false);
    this.rt.setSize(W, H); [4, 4, 10, 10].forEach((d, i) => this.t[i].setSize(Math.max(2, W / d) | 0, Math.max(2, H / d) | 0));
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.aspect = w / h;
    this.u.uSp.value = clamp((this.small ? 4.6 : 5.4) * this.dpr, 3.4, 9);
  }
  /** World x,y on the z=0 plane for a point on screen (fractions of width and height). */
  at(fx, fy) { return [(fx * 2 - 1) * this.aspect, 1 - fy * 2]; }
  begin() { this.hi.begin(); this.lo.begin(); this.dots.begin(); }
  /** Prepare every drawing program before it is needed, so the first look at a section does not stall. */
  warm() { const r = this.renderer; r.setRenderTarget(this.rt); r.compile(this.scene, this.camera); r.setRenderTarget(null); }
  render(time, wind) {
    const r = this.renderer, u = this.u; u.uTime.value = time; u.uWind.value = wind;
    this.hi.end(); this.lo.end(); this.dots.end();
    if (this.alpha < 0.004) { if (!this.blank) { r.setRenderTarget(null); r.clear(); this.blank = true; } return; }
    this.blank = false;
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.camera);
    const pass = (m, target) => { this.quad.material = m; r.setRenderTarget(target); r.render(this.ps, this.pc); };
    const [a, b, c, d] = this.t;
    if (this.glow > 0.01) {
      this.mBright.uniforms.tex.value = this.rt.texture; this.mBright.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height); pass(this.mBright, a);
      const blur = (src, dst, x, y) => { this.mBlur.uniforms.tex.value = src.texture; this.mBlur.uniforms.dir.value.set(x / dst.width, y / dst.height); pass(this.mBlur, dst); };
      blur(a, b, 1, 0); blur(b, a, 0, 1); blur(a, d, 1, 0); blur(d, c, 0, 1); blur(c, d, 1.6, 0); blur(d, c, 0, 1.6);
    }
    const q = this.mComp.uniforms; q.tex.value = this.rt.texture; q.b1.value = a.texture; q.b2.value = c.texture; q.uGlow.value.set(this.glow * this.glowAB[0], this.glow * this.glowAB[1]); q.uAlpha.value = this.alpha; pass(this.mComp, null);
  }
  /** Drop resolution when frames run long, raise it again when there is room. */
  /** Keep the motion smooth: draw a little coarser when frames run late, and sharper again when there is room. */
  tune(dt) {
    if (dt > 200) return; this.frames.push(dt); if (this.frames.length < 50) return;
    const m = this.frames.sort((x, y) => x - y)[30], T = (this.pace ??= { base: 34, wait: 2, up: 0, low: 0, from: 0 }); this.frames = [];
    T.base = clamp(Math.min(T.base, m), 6, 34); if (T.wait) { T.wait--; return; } if (T.up) T.up--; if (T.low) T.low--; let q = this.quality;
    if (T.from) { if (m > T.from * 0.92) { q /= 0.86; T.low = 40; } T.from = 0; } // coarser did not help, so the drawing is not what is slow (a battery saver, for example)
    else if (m > 21 && !T.low && q > 0.51) { T.from = m; T.up = 14; q *= 0.86; }
    else if (m < T.base * 1.12 && m < 19 && !T.up) q *= 1.06;
    q = clamp(q, this.small ? 0.64 : 0.5, 1); if (Math.abs(q - this.quality) > 0.005) { this.quality = q; this.resize(); }
  }
}
