import * as THREE from 'three';
import { TAU, rng, clamp, lerp } from '../lib/util.js';
import * as SH from './shaders.js';

const Y = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

/** Petal veins, drawn once: R sharp veins, G soft halo, B main veins only. */
export function veinTexture(size = 768) {
  const mk = () => Object.assign(document.createElement('canvas'), { width: size, height: size });
  const sharp = mk(), main = mk(), R = rng(11);
  const cs = sharp.getContext('2d'), cm = main.getContext('2d');
  for (const c of [cs, cm]) { c.fillStyle = '#000'; c.fillRect(0, 0, size, size); c.lineCap = 'round'; c.strokeStyle = '#fff'; }
  const grow = (x, y, a, len, w, depth) => {
    let px = x, py = y, bend = (R() - 0.5) * 0.02;
    const n = 16, step = len / n;
    for (let i = 0; i < n; i++) {
      a += bend + (R() - 0.5) * 0.05 + (a) * 0.012;
      const nx = px + Math.sin(a) * step, ny = py - Math.cos(a) * step, lw = lerp(w, w * 0.55, i / n);
      for (const c of depth === 0 ? [cs, cm] : [cs]) { c.lineWidth = lw; c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke(); }
      px = nx; py = ny;
      if (depth < 3 && i > 3 && R() < [0.2, 0.17, 0.1][depth]) grow(px, py, a + (R() < 0.5 ? -1 : 1) * (0.24 + R() * 0.26), len * (0.42 + R() * 0.2) * (1 - i / n * 0.5), lw * 0.62, depth + 1);
    }
    if (depth < 2) { grow(px, py, a - 0.17, len * 0.34, w * 0.5, depth + 1); grow(px, py, a + 0.19, len * 0.34, w * 0.5, depth + 1); }
  };
  const N = 11;
  for (let i = 0; i < N; i++) { const t = (i / (N - 1)) * 2 - 1; grow(size / 2 + t * size * 0.03, size * 1.01, t * 0.62, size * (0.9 - Math.abs(t) * 0.16), size * (0.0088 - Math.abs(t) * 0.002), 0); }
  const out = mk(), co = out.getContext('2d'); co.fillStyle = '#000'; co.fillRect(0, 0, size, size);
  const soften = (src, sd) => { for (const [x, y] of [[1, 0], [0, 1]]) { const t = mk(), c = t.getContext('2d'); c.globalCompositeOperation = 'lighter'; for (let i = -10; i <= 10; i++) { c.globalAlpha = 0.114 * Math.exp(-((i / 3.5) ** 2) / 2); c.drawImage(src, (x * i * sd) / 3.5, (y * i * sd) / 3.5); } src = t; } return src; }; // a blur every browser can do
  const channel = (src, color, blur) => { const t = mk(), c = t.getContext('2d'); c.drawImage(blur ? soften(src, blur) : src, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = color; c.fillRect(0, 0, size, size); co.globalCompositeOperation = 'lighter'; co.drawImage(t, 0, 0); };
  channel(sharp, '#f00', 0); channel(sharp, '#0f0', size / 110); channel(main, '#00f', 0);
  const tex = new THREE.CanvasTexture(out); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 8;
  return tex;
}

const attr = (arr, n) => { const a = new THREE.InstancedBufferAttribute(arr, n); a.setUsage(THREE.DynamicDrawUsage); return a; };

/** One draw call for every petal, sepal and leaf at a given mesh resolution. */
export class Blades {
  constructor(nu, nv, max, uniforms, tex) {
    const g = new THREE.InstancedBufferGeometry(), pos = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const t = i / nu; pos.push(0.45 * t + 0.55 * Math.sin((t * Math.PI) / 2), (j / nv) * 2 - 1, 0); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.max = max; this.n = 0; this.d = {};
    for (const k of ['m0', 'm1', 'm2', 'm3', 'iA', 'iB', 'iC']) { const a = attr(new Float32Array(max * 4), 4); g.setAttribute(k, a); this.d[k] = a; }
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...uniforms, uVein: { value: tex } }, vertexShader: SH.bladeVert, fragmentShader: SH.bladeFrag, side: THREE.DoubleSide, blending: THREE.NoBlending }));
    this.mesh.frustumCulled = false; this.geo = g;
  }
  begin() { this.n = 0; }
  push(M, a, b, c) {
    if (this.n >= this.max) return;
    const o = this.n++ * 4, e = M.elements, d = this.d;
    for (let i = 0; i < 4; i++) { d.m0.array[o + i] = e[i]; d.m1.array[o + i] = e[4 + i]; d.m2.array[o + i] = e[8 + i]; d.m3.array[o + i] = e[12 + i]; d.iA.array[o + i] = a[i]; d.iB.array[o + i] = b[i]; d.iC.array[o + i] = c[i]; }
  }
  end() { for (const k in this.d) { this.d[k].needsUpdate = true; this.d[k].clearUpdateRanges(); this.d[k].addUpdateRange(0, this.n * 4); } this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; }
}

export class Dots {
  constructor(max, uniforms) {
    const base = new THREE.IcosahedronGeometry(1, 2), g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal); if (base.index) g.setIndex(base.index);
    this.max = max; this.n = 0; this.d = {};
    for (const k of ['m0', 'm1', 'm2', 'm3']) { const a = attr(new Float32Array(max * 4), 4); g.setAttribute(k, a); this.d[k] = a; }
    const a = attr(new Float32Array(max * 2), 2); g.setAttribute('iD', a); this.d.iD = a;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: SH.dotVert, fragmentShader: SH.dotFrag, blending: THREE.NoBlending })); this.mesh.frustumCulled = false; this.geo = g;
  }
  begin() { this.n = 0; }
  push(M, hot, glow) { if (this.n >= this.max) return; const i = this.n++, e = M.elements; for (let k = 0; k < 4; k++) { this.d.m0.array[i * 4 + k] = e[k]; this.d.m1.array[i * 4 + k] = e[4 + k]; this.d.m2.array[i * 4 + k] = e[8 + k]; this.d.m3.array[i * 4 + k] = e[12 + k]; } this.d.iD.array[i * 2] = hot; this.d.iD.array[i * 2 + 1] = glow; }
  end() { for (const k in this.d) this.d[k].needsUpdate = true; this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; }
}

/** Merge several curves into one growable tube mesh. curves: [{pts, r0, r1, g0, g1}] */
export function stems(curves, uniforms, radial = 10) {
  const C = [], N = [], S = [], G = [], I = [];
  curves.forEach((cv, ci) => {
    const curve = new THREE.CatmullRomCurve3(cv.pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'); cv.curve = curve;
    const seg = cv.seg || 48, fr = curve.computeFrenetFrames(seg, false), base = C.length / 3;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, p = curve.getPointAt(t), r = lerp(cv.r0, cv.r1, t ** 0.8) * (1 + 0.1 * Math.sin(t * 40 + ci));
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * TAU; _v.copy(fr.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
        C.push(p.x, p.y, p.z); N.push(_v.x, _v.y, _v.z); S.push(t, a, r, ci * 1.7); G.push(cv.g0 ?? 0, cv.g1 ?? 1);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) { const a = base + i * (radial + 1) + j, b = a + radial + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  });
  const g = new THREE.BufferGeometry(); const f = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', f(C, 3)); g.setAttribute('aC', f(C, 3)); g.setAttribute('aN', f(N, 3)); g.setAttribute('aS', f(S, 4)); g.setAttribute('aG', f(G, 2)); g.setIndex(I);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...uniforms, uGrow: { value: 1 }, uThick: { value: 1 } }, vertexShader: SH.stemVert, fragmentShader: SH.stemFrag, blending: THREE.NoBlending }));
  mesh.frustumCulled = false; mesh.curves = curves; return mesh;
}

/** Writes one flower into the batches. M places its base; +Y is the way it faces. */
export function flower(B, D, M, o) {
  const L = o.L ?? 1, W = o.W ?? 0.52, fade = o.fade ?? 1, seed = o.seed ?? 0; if (fade < 0.004) return;
  for (let i = 0; i < 5; i++) {
    const op = clamp(Array.isArray(o.open) ? o.open[i] : o.open ?? 1, 0, 1.15);
    _r.makeRotationY((i / 5) * TAU + (o.spin ?? 0)); _m.multiplyMatrices(M, _r);
    const s = (seed * 0.37 + i * 0.217) % 1, len = L * (1 + 0.05 * Math.sin(i * 2.4 + seed));
    B.push(_m, [0, op, s, fade], [len, W * L, o.hue ?? 0, o.heat ?? 0.9], [o.p0 ?? 0.5, (o.p1 ?? 1.66) + 0.09 * Math.sin(i * 1.9 + seed), o.ruffle ?? 1, o.eye ?? 0.25]);
  }
  if (o.calyx !== false) for (let i = 0; i < 5; i++) {
    const op = Array.isArray(o.open) ? o.open[i] : o.open ?? 1;
    _r.makeRotationY(((i + 0.5) / 5) * TAU + (o.spin ?? 0)); _m.multiplyMatrices(M, _r);
    B.push(_m, [2, 1, i * 0.2, fade], [L * 0.4, L * 0.13, 0.1, 0.4], [lerp(0.75, 1.25, op), lerp(-0.42, 1.0, op), 0, 0]);
  }
  const mean = Array.isArray(o.open) ? o.open.reduce((a, b) => a + b, 0) / 5 : o.open ?? 1, col = (o.column ?? 1) * clamp((mean - 0.25) / 0.5);
  if (D && col > 0.01) {
    const R = rng(77 + seed * 13), n = o.anthers ?? 46, H = L * 0.56 * col;
    for (let i = 0; i < 14; i++) { const t = i / 13; _m.compose(_v.set(0, H * t, 0), _q.identity(), _s.setScalar(L * lerp(0.036, 0.018, t))); D.push(_m.premultiply(M), 1, 0.4); }
    for (let i = 0; i < n; i++) {
      const t = 0.28 + 0.66 * (i / n) + R() * 0.03, a = i * 2.39996, rad = L * (0.05 + 0.075 * Math.sin(Math.PI * clamp((t - 0.2) / 0.85))) * (0.75 + R() * 0.5);
      _m.compose(_v.set(Math.cos(a) * rad, H * t + rad * 0.25, Math.sin(a) * rad), _q.identity(), _s.setScalar(L * (0.0125 + R() * 0.007) * col)); D.push(_m.premultiply(M), 0.35 + R() * 0.65, 0.8);
    }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; _m.compose(_v.set(Math.cos(a) * L * 0.045, H * 1.1, Math.sin(a) * L * 0.045), _q.identity(), _s.setScalar(L * 0.018 * col)); D.push(_m.premultiply(M), 1, 1); }
  }
}

/** One leaf at the end of a direction. */
export function leaf(B, M, o) { B.push(M, [1, 1, o.seed ?? 0, o.fade ?? 1], [o.L, o.W, o.hue ?? 0, o.heat ?? 0.5], [o.p0 ?? 0.35, o.p1 ?? 1.5, 0, 0]); }

/** Matrix that puts the base at pos and turns +Y towards dir, rolled by roll. */
export function aim(pos, dir, roll = 0, scale = 1, out = new THREE.Matrix4()) {
  _q.setFromUnitVectors(Y, _v.set(...dir).normalize()); const q2 = new THREE.Quaternion().setFromAxisAngle(Y, roll);
  return out.compose(new THREE.Vector3(...pos), _q.clone().multiply(q2), new THREE.Vector3(scale, scale, scale));
}
