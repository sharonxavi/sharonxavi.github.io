import { rng, clamp, lerp, range, TAU, hex, mix3 } from '../lib/util.js';

/* ---------- burin: ribbons whose width swells, cut along their length by a time value ---------- */

const VS = `#version 300 es
in vec2 p; in vec2 n; in float w; in vec2 b; in vec4 c;
uniform vec4 T; uniform vec2 R; uniform float P, taper, D;
out float s, hw; out vec2 bd; out vec4 col; out float y;
void main() {
  hw = abs(w) * D * clamp((P - b.x) / taper, 0., 1.);
  s = sign(w) * (hw + 1.);
  vec2 q = vec2(T.x * p.x - T.y * p.y, T.y * p.x + T.x * p.y) + T.zw;
  vec2 m = vec2(T.x * n.x - T.y * n.y, T.y * n.x + T.x * n.y) / length(T.xy);
  q = q * D + m * s; y = q.y / D; bd = b; col = c;
  gl_Position = vec4(q.x / R.x * 2. - 1., 1. - q.y / R.y * 2., 0., 1.);
}`;
const FS = `#version 300 es
precision highp float;
in float s, hw; in vec2 bd; in vec4 col; in float y;
uniform float P, scan, below, above; uniform vec4 tint; uniform float heat;
out vec4 o;
void main() {
  if (bd.x > P || bd.y < P) discard;
  float d = abs(s), a = clamp(min(d + .5, hw) - max(d - .5, -hw), 0., 1.);
  float up = smoothstep(1.5, -1.5, y - scan);
  vec3 k = mix(col.rgb, tint.rgb, tint.a * up);
  float near = heat * exp(-abs(y - scan) / 9.);
  k = mix(k, vec3(1., .3, .3), near);
  a *= col.a * mix(below, above, up) * (1. + near);
  a = min(a, 1.);
  o = vec4(k * a, a);
}`;
const PV = `#version 300 es
in vec3 p; in vec4 c; uniform vec2 R; uniform float D; out vec4 col; out float r;
void main() { r = p.z * D; col = c; gl_PointSize = 2. * r + 2.; gl_Position = vec4(p.x * D / R.x * 2. - 1., 1. - p.y * D / R.y * 2., 0., 1.); }`;
const PF = `#version 300 es
precision highp float; in vec4 col; in float r; out vec4 o;
void main() { float d = length(gl_PointCoord - .5) * (2. * r + 2.), a = clamp(r - d + .5, 0., 1.) * min(1., r * 1.6) * col.a; o = vec4(col.rgb * a, a); }`;

export const ink = (c, a = 1) => ((Math.round(clamp(a) * 255) << 24) | (Math.round(clamp(c[2]) * 255) << 16) | (Math.round(clamp(c[1]) * 255) << 8) | Math.round(clamp(c[0]) * 255)) >>> 0;

/** Growable store of ribbons. cut() ... to() to() to() ... lift() */
export class Plate {
  constructor(n = 4096) { this.size = n; this.f = new Float32Array(n * 8); this.u = new Uint32Array(this.f.buffer); this.ix = new Uint32Array(n * 3); this.v = 0; this.i = 0; this.q = []; }
  clear() { this.v = this.i = 0; this.q.length = 0; return this; }
  to(x, y, w, b, c, d = 9) { this.q.push(x, y, w, b, c, d); }
  lift() {
    const q = this.q, n = q.length / 6;
    if (n > 1) {
      while (this.v + n * 2 > this.size) this.grow();
      const f = this.f, u = this.u, ix = this.ix;
      for (let i = 0; i < n; i++) {
        const o = i * 6, a = i ? o - 6 : o, e = i < n - 1 ? o + 6 : o;
        let dx = q[e] - q[a], dy = q[e + 1] - q[a + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        for (let s = 1; s > -2; s -= 2) {
          const k = this.v * 8; f[k] = q[o]; f[k + 1] = q[o + 1]; f[k + 2] = -dy; f[k + 3] = dx; f[k + 4] = s * Math.max(q[o + 2], 1e-4); f[k + 5] = q[o + 3]; f[k + 6] = q[o + 5]; u[k + 7] = q[o + 4]; this.v++;
        }
        if (i) { const v = this.v, j = this.i; ix[j] = v - 4; ix[j + 1] = v - 3; ix[j + 2] = v - 2; ix[j + 3] = v - 3; ix[j + 4] = v - 1; ix[j + 5] = v - 2; this.i += 6; }
      }
    }
    q.length = 0;
  }
  grow() { this.size *= 2; const f = new Float32Array(this.size * 8); f.set(this.f); this.f = f; this.u = new Uint32Array(f.buffer); const ix = new Uint32Array(this.size * 3); ix.set(this.ix); this.ix = ix; }
}

/** The press: prints plates on a transparent WebGL canvas. */
export function press(el) {
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none'; el.append(cv);
  const gl = cv.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  let A, B, D = 1, scan = -1e6, heat = 0; const self = { cv, ok: !!gl, w: 0, h: 0, onlost: null };
  if (!gl) return Object.assign(self, { size() {}, clear() {}, load() {}, print() {}, dots() {}, scan() {} });
  const prog = (v, f, names) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
    names.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const init = () => { A = prog(VS, FS, ['p', 'n', 'w', 'b', 'c']); B = prog(PV, PF, ['p', 'c']); gl.enable(gl.BLEND); };
  init();
  cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
  cv.addEventListener('webglcontextrestored', () => { init(); self.onlost?.(); });
  const attr = (i, n, t, norm, stride, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, stride, off); };
  let cur = null; const use = (p) => { if (cur !== p) gl.useProgram((cur = p).p); };
  return Object.assign(self, {
    size(w, h) { D = Math.min(devicePixelRatio || 1, 1.75); self.w = w; self.h = h; cv.width = Math.round(w * D); cv.height = Math.round(h * D); },
    /** Sends a plate to the card. Pass the previous handle to refill it. */
    load(pl, g) {
      const live = !!g?.live;
      if (!g || g.gone) { g = { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer(), live: false }; }
      gl.bindVertexArray(g.vao); gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bufferData(gl.ARRAY_BUFFER, pl.f.subarray(0, pl.v * 8), live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, pl.ix.subarray(0, pl.i), live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      if (!live) { attr(0, 2, gl.FLOAT, false, 32, 0); attr(1, 2, gl.FLOAT, false, 32, 8); attr(2, 1, gl.FLOAT, false, 32, 16); attr(3, 2, gl.FLOAT, false, 32, 20); attr(4, 4, gl.UNSIGNED_BYTE, true, 32, 28); }
      g.live = true; g.n = pl.i; return g;
    },
    free(g) { if (g) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.vb); if (g.ib) gl.deleteBuffer(g.ib); } },
    clear() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); cur = null; },
    scan(y, h) { scan = y; heat = h; },
    print(g, P, { a = 1, up = a, tint = [0, 0, 0, 0], T = [1, 0, 0, 0], taper = 0.012, cut = false } = {}) {
      if (!g?.n || (a < 0.004 && up < 0.004)) return;
      use(A); const u = A.u;
      gl.blendFunc(cut ? gl.ZERO : gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform4fv(u.T, T); gl.uniform2f(u.R, cv.width, cv.height); gl.uniform1f(u.D, D); gl.uniform1f(u.P, P); gl.uniform1f(u.taper, taper);
      gl.uniform1f(u.scan, scan); gl.uniform1f(u.heat, cut ? 0 : heat); gl.uniform1f(u.below, a); gl.uniform1f(u.above, up); gl.uniform4fv(u.tint, tint);
      gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0);
    },
    /** f: x, y, radius, colour (as uint32) for each dot. */
    dots(f, n, g) {
      if (!g) { g = { vao: gl.createVertexArray(), vb: gl.createBuffer() }; gl.bindVertexArray(g.vao); gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); attr(0, 3, gl.FLOAT, false, 16, 0); attr(1, 4, gl.UNSIGNED_BYTE, true, 16, 12); }
      gl.bindVertexArray(g.vao); gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bufferData(gl.ARRAY_BUFFER, f, gl.DYNAMIC_DRAW);
      use(B); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform2f(B.u.R, cv.width, cv.height); gl.uniform1f(B.u.D, D); gl.drawArrays(gl.POINTS, 0, n); return g;
    },
  });
}

/** Smooth curve through points, n steps each. */
export function spline(P, n, closed = false) {
  const m = P.length, o = [], at = (i) => (closed ? P[(i + m) % m] : P[clamp(i, 0, m - 1)]);
  for (let i = 0; i < (closed ? m : m - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < n; k++) { const t = k / n, u = t * t, v = u * t; o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v))); }
  }
  o.push(closed ? o[0].slice() : P[m - 1].slice()); return o;
}

/* ---------- anatomy, in units of the whole figure: x from the midline, y down from the top of the windpipe ---------- */

const red = hex('#F32E35'), hot = hex('#FF8A86'), dark = hex('#8E1A24'), ind = hex('#4E50DE'), dim = hex('#9C9DEB'), pale = hex('#D8D8FB'), deep = hex('#2A2B86');
const RIGHT = [[-.125, .148], [-.19, .15], [-.262, .22], [-.322, .345], [-.366, .5], [-.392, .67], [-.4, .82], [-.392, .915], [-.335, .872], [-.24, .815], [-.145, .795], [-.088, .79], [-.076, .7], [-.082, .58], [-.098, .47], [-.09, .36], [-.076, .24]];
const LEFT = [[.12, .143], [.185, .143], [.258, .212], [.316, .335], [.36, .49], [.386, .66], [.395, .82], [.386, .925], [.33, .888], [.255, .85], [.195, .852], [.158, .838], [.166, .775], [.19, .7], [.196, .63], [.162, .56], [.106, .5], [.092, .4], [.078, .25]];
// Where the lobes meet. Each entry is [outer end ... inner end].
const FLAT = [[-.36, .468], [-.27, .478], [-.18, .468], [-.095, .488]], SLANT = [[-.375, .535], [-.335, .6], [-.28, .685], [-.225, .76], [-.185, .803]], LSLANT = [[.33, .385], [.33, .49], [.308, .62], [.27, .74], [.226, .85]];
const yAt = (L, x) => { const f = L[0][0] < L.at(-1)[0] ? L : L.slice().reverse(); for (let i = 1; i < f.length; i++) if (x < f[i][0] || i === f.length - 1) { const t = (x - f[i - 1][0]) / (f[i][0] - f[i - 1][0]); return lerp(f[i - 1][1], f[i][1], t); } };
const xAt = (L, y) => { for (let i = 1; i < L.length; i++) if (y < L[i][1] || i === L.length - 1) return lerp(L[i - 1][0], L[i][0], (y - L[i - 1][1]) / (L[i][1] - L[i - 1][1])); };

/** Distance to the outline on a small grid, positive inside. */
function field(line) {
  const xs = line.map((p) => p[0]), x0 = Math.min(...xs) - .02, x1 = Math.max(...xs) + .02, y0 = .12, y1 = .95, nx = 42, ny = 82, g = new Float32Array(nx * ny), kx = (nx - 1) / (x1 - x0), ky = (ny - 1) / (y1 - y0), m = line.length - 1;
  const ax = line.map((p) => p[0]), ay = line.map((p) => p[1]);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i / kx, y = y0 + j / ky; let best = 9, inside = false;
    for (let k = 0; k < m; k++) {
      const a = ax[k], b = ay[k], dx = ax[k + 1] - a, dy = ay[k + 1] - b, t = clamp(((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy)), ex = x - a - dx * t, ey = y - b - dy * t, d = ex * ex + ey * ey;
      if (d < best) best = d; if ((b > y) !== (ay[k + 1] > y) && x < a + (y - b) / dy * dx) inside = !inside;
    }
    g[j * nx + i] = (inside ? 1 : -1) * Math.sqrt(best);
  }
  const at = (x, y) => { const fx = (x - x0) * kx, fy = (y - y0) * ky, i = fx | 0, j = fy | 0; if (fx < 0 || fy < 0 || i > nx - 2 || j > ny - 2) return -1; const u = fx - i, v = fy - j, k = j * nx + i; return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + nx] * (1 - u) + g[k + nx + 1] * u) * v; };
  return { at, x0, x1 };
}
const lobeR = (x, y) => (y > xSlantY(SLANT, x) ? 2 : y < yAt(FLAT, x) ? 0 : 1), xSlantY = (L, x) => yAt(L, x);
const lobeL = (x, y) => (y > .385 && x > xAt(LSLANT, y) ? 4 : 3);
const seamR = (x, y) => Math.min(Math.abs(y - yAt(FLAT, x)) + (x < -.36 || y > yAt(SLANT, x) ? 1 : 0), (y > .53 ? Math.abs(y - yAt(SLANT, x)) * .66 : 1));
const seamL = (x, y) => (y > .385 ? Math.abs(x - xAt(LSLANT, y)) * .95 : 1);

/** The airway tree. Each branch serves one patch of lung: it runs towards the middle of the patch, then splits the patch in two. */
function grow(R, L) {
  const r = rng(7), X = [], Y = [], up = [], D = .0085, add = (x, y, p) => (X.push(x), Y.push(y), up.push(p), X.length - 1);
  const lay = (from, pts) => { const c = spline([[X[from], Y[from]], ...pts], 14); let last = from; for (const q of c) if (Math.hypot(q[0] - X[last], q[1] - Y[last]) >= D) last = add(q[0], q[1], last); return last; };
  const branch = (from, pts, f) => {
    const x0 = X[from], y0 = Y[from], u = up[from]; let dx = x0 - X[u], dy = y0 - Y[u]; const l0 = Math.hypot(dx, dy) || 1; dx /= l0; dy /= l0;
    let cx = 0, cy = 0; for (const q of pts) { cx += q[0]; cy += q[1]; } cx /= pts.length; cy /= pts.length;
    const one = pts.length === 1, gx = cx - x0, gy = cy - y0, far = Math.hypot(gx, gy), len = one ? far : Math.max(far * (.4 + r() * .14), .012), tx = gx / (far || 1), ty = gy / (far || 1), ex = x0 + tx * len, ey = y0 + ty * len, bend = len * .45, wob = (r() - .5) * len * .22;
    const hx = x0 + dx * bend - ty * wob, hy = y0 + dy * bend + tx * wob, n = Math.max(1, Math.round(len / D)); let at = from;
    for (let i = 1; i <= n; i++) {
      const t = i / n, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; let x = a * x0 + b * hx + c * ex, y = a * y0 + b * hy + c * ey;
      for (let k = 0; k < 4 && f.at(x, y) < .007; k++) { const e = .006, sx = f.at(x + e, y) - f.at(x - e, y), sy = f.at(x, y + e) - f.at(x, y - e), l = Math.hypot(sx, sy) || 1; x += sx / l * .005; y += sy / l * .005; }
      at = add(x, y, at);
    }
    if (one) return;
    const px = X[at], py = Y[at]; let ax = cx - px, ay = cy - py; const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al; const sh = (r() - .5) * .3, c = Math.cos(sh), s = Math.sin(sh), vx = ax * c - ay * s, vy = ax * s + ay * c;
    const a = [], b = []; for (const q of pts) ((q[0] - px) * vy - (q[1] - py) * vx > 0 ? a : b).push(q);
    if (!a.length || !b.length) { const g = a.length ? a : b; g.sort((m, n) => m[0] * vy - m[1] * vx - n[0] * vy + n[1] * vx); a.length = 0; a.push(...g.splice(0, g.length >> 1)); if (g !== b) { b.length = 0; b.push(...g); } }
    if (a.length) branch(at, a, f); if (b.length) branch(at, b, f);
  };
  add(0, 0, -1);
  const car = lay(0, [[.002, .1], [-.002, .2], [0, .325]]), rm = lay(car, [[-.034, .362], [-.088, .392]]), lm = lay(car, [[.04, .368], [.108, .418]]), ri = lay(rm, [[-.115, .44], [-.13, .495]]), li = lay(lm, [[.145, .448]]);
  const root = [lay(rm, [[-.125, .374], [-.152, .34]]), lay(ri, [[-.146, .545], [-.158, .585]]), lay(ri, [[-.175, .54], [-.235, .605]]), lay(lm, [[.15, .395], [.18, .345]]), lay(li, [[.215, .478], [.285, .53], [.322, .6]]), lay(li, [[.195, .495], [.226, .55]])];
  const patch = root.map(() => []), S = .0172;
  for (const [f, lb, sm] of [[R, lobeR, seamR], [L, lobeL, seamL]]) for (let y = .15; y < .93; y += S * .9) for (let x = f.x0; x < f.x1; x += S) { const a = x + (r() - .5) * S * .95, b = y + (r() - .5) * S * .95; if (f.at(a, b) > .011 && sm(a, b) > .008) { const l = lb(a, b); patch[l === 3 && b > .46 ? 5 : l].push([a, b]); } }
  patch.forEach((q, i) => q.length && branch(root[i], q, i === 0 || i === 1 || i === 2 ? R : L));
  const n = X.length, kids = Array.from({ length: n }, () => []); for (let i = 1; i < n; i++) kids[up[i]].push(i);
  for (let s = 0; s < 3; s++) for (let i = 1; i < n; i++) if (kids[i].length === 1) { const a = up[i], b = kids[i][0]; X[i] = X[i] * .5 + (X[a] + X[b]) * .25; Y[i] = Y[i] * .5 + (Y[a] + Y[b]) * .25; }
  const load = new Float32Array(n), dist = new Float32Array(n);
  for (let i = n - 1; i > 0; i--) { if (!kids[i].length) load[i] = 1; load[up[i]] += load[i]; }
  let far = 0; for (let i = 1; i < n; i++) { dist[i] = dist[up[i]] + Math.hypot(X[i] - X[up[i]], Y[i] - Y[up[i]]); far = Math.max(far, dist[i]); }
  return { X, Y, up, kids, load, dist, far, n };
}

/** Families of touching cells in a round, honeycombed field. */
function families(count, r) {
  const cells = [], key = new Map(), k = Math.ceil(Math.sqrt(count));
  for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const x = i + (j & 1) / 2, y = j * .866; cells.push({ x, y, i, j, d: Math.hypot(x, y) }); }
  cells.sort((a, b) => a.d - b.d); cells.length = count; for (const c of cells) key.set(c.i + ',' + c.j, c);
  const out = [], near = (c) => { const o = c.j & 1; return [[1, 0], [-1, 0], [o, 1], [o - 1, 1], [o, -1], [o - 1, -1]].map(([a, b]) => key.get(c.i + a + ',' + (c.j + b))).filter((q) => q && !q.used); };
  for (const c of cells) if (!c.used) { const want = 1 + Math.floor(r() ** 1.15 * 8), fam = [c]; c.used = 1; let q = c; while (fam.length < want) { const o = near(q); if (!o.length) break; q = o[(r() * o.length) | 0]; q.used = 1; fam.push(q); } out.push(fam); }
  return out;
}

export default function mount(el, api) {
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  const pr = press(el), tags = ['Train', 'Validate', 'Test', 'A drawing, not a result'].map((s) => { const e = document.createElement('span'); e.textContent = s; e.setAttribute('aria-hidden', 'true'); e.style.cssText = 'position:absolute;left:0;top:0;font:600 15px "Archivo Variable",sans-serif;color:#9C9DEB;opacity:0;pointer-events:none;white-space:nowrap'; el.append(e); return e; });
  const G = {}, copy = el.closest('section')?.querySelector('.xray__copy'), nums = el.closest('section')?.querySelector('.xray__nums'); let W = 0, H = 0, room = 0, V = 1, U = 1, ox = 0, oy = 0, dots = [], fams = [], buf, bufU, dotG = null, hair = null; const threads = new Plate(4096);
  const outR = spline(RIGHT, 9, true), outL = spline(LEFT, 9, true); let anat = null, todo = [];

  function build() {
    const small = W < 860, r = rng(41);
    V = small ? Math.min(H, (room - 6) / .451) : H; // on a phone the drawing fits above the text
    if (small) { U = Math.min(V * .388, W * .83); ox = W * .37; oy = V * .092; } else { U = Math.min(H * .81, W * .53); ox = W * .634; oy = Math.max(H * .075, (H * .96 - U) / 2); }
    const px = (x) => ox + x * U, py = (y) => oy + y * U, fine = small ? .62 : clamp(U / 740, .7, 1.25);
    anat ??= (() => { const R = field(outR), L = field(outL); return { R, L, tree: grow(R, L) }; })();
    const { R, L, tree } = anat, { X, Y, up, kids, load, dist, far, n } = tree, tb = (d) => -.006 + .306 * (d / far) ** 1.2;

    /* bed of hatching: lines that wrap each lobe, thick in the light */
    const hatch = new Plate(40000), step = small ? .0098 : .0061;
    for (const [f, side, lb, sm] of [[R, -1, lobeR, seamR], [L, 1, lobeL, seamL]]) {
      const light = (x, y) => { const e = .012, nx = (f.at(x - e, y) - f.at(x + e, y)) / (2 * e), ny = (f.at(x, y - e) - f.at(x, y + e)) / (2 * e), d = clamp(f.at(x, y) / .1), rim = 1 - d; return clamp(.36 + .5 * rim * (-nx * .62 - ny * .7) + .2 * d); };
      for (let pass = 0; pass < 2; pass++) for (let li = 0, c = -.1; c < 1.15; c += pass ? step * 1.5 : step, li++) {
        let on = false, gap = 0; const jit = (r() - .5) * step * .35, wob = r() * 9;
        for (let k = 0; k <= 72; k++) {
          const u = k / 72; let x, y;
          if (!pass) { x = lerp(f.x0, f.x1, u); const q = Math.abs(x) - .2, up0 = c + 2.1 * q * q + .16 * q, lo = c + .55 * q + .9 * q * q; const l0 = lb(x, c); y = (l0 === 0 || l0 === 3 ? up0 : lo) + jit + Math.sin(x * 34 + wob) * .0011; }
          else { const v = u; y = lerp(.14, .94, v); x = side * (lerp(.02, .43, (c + .1) / 1.25) * (.55 + .5 * Math.sin(Math.min(1, v * 1.15) * 1.5)) + .02) + jit; }
          const d = f.at(x, y), s = d > 0 ? sm(x, y) : 0; let ok = d > .005 && s > .004;
          let lt = ok ? light(x, y) : 0;
          if (ok) { lt *= .5 + .5 * clamp(s / .035); if (pass) { ok = lt < .31 && f.at(x, y) > .012; lt = .34; } else if (lt < .17) ok = false; }
          if (gap > 0) { gap--; ok = false; } else if (ok && r() < .006) gap = 1;
          if (ok) { const far1 = Math.hypot(Math.abs(x) - .1, y - .42), w = (pass ? .26 : .2 + lt * 1.05) * fine * (.85 + r() * .3); hatch.to(px(x), py(y), on ? w : .05, clamp(.05 + far1 * .42 + r() * .012, 0, .325), ink(mix3(deep, lt > .55 ? dim : ind, clamp(lt * 1.5 - .12)), pass ? .5 : .5 + lt * .5)); on = true; }
          else if (on) { hatch.lift(); on = false; }
        }
        hatch.lift();
      }
    }
    G.hatch = pr.load(hatch, G.hatch);

    /* outlines and fissures */
    const edge = new Plate(6000), stroke = (P, w, t0, t1, col, a, sh = 1) => { P.forEach((p, i) => { const u = i / (P.length - 1); edge.to(px(p[0]), py(p[1]), w * fine * (.3 + .7 * Math.abs(Math.sin(u * 7.3 + w * 3)) ** 1.5 + .12 * Math.sin(u * 61)) * (sh ? Math.min(1, u * 14, (1 - u) * 14) + .08 : 1), lerp(t0, t1, u), ink(col, a)); }); edge.lift(); };
    for (const [o, f] of [[outR, R], [outL, L]]) {
      const k = 8, m = o.length - 1, a = Array.from({ length: 78 }, (_, i) => o[(k + i) % m]), b = Array.from({ length: m - 77 + 1 }, (_, i) => o[(k - i + m) % m]);
      stroke(a, 1.5, .035, .27, dim, 1); stroke(b, 1.25, .035, .3, dim, .95);
      for (const g of [.0065, .0115]) stroke(a.slice(6, -3).map((p, i, z) => { const q = z[Math.min(i + 1, z.length - 1)], e = z[Math.max(i - 1, 0)], l = Math.hypot(q[0] - e[0], q[1] - e[1]) || 1; let x = -(q[1] - e[1]) / l * g, y = (q[0] - e[0]) / l * g; if (f.at(p[0] + x, p[1] + y) < 0) { x = -x; y = -y; } return [p[0] + x, p[1] + y]; }), g < .01 ? .5 : .32, .06, .3, ind, .9);
    }
    for (const [s, t] of [[FLAT, .15], [SLANT, .17], [LSLANT, .15]]) { const c = spline(s, 10).reverse(); stroke(c, 1.15, t, .3, dim, 1); stroke(c.map((p) => [p[0] - .0035, p[1] + .005]), .45, t + .02, .31, ind, .9); }
    G.edge = pr.load(edge, G.edge);

    /* bronchi: solid when fine, a hatched cylinder when thick */
    const halo = new Plate(16000), tree2 = new Plate(40000), total = load[0], rad = (i) => Math.max(.0205 * (load[i] / total) ** .5, .00072) * U * (small ? 1.12 : 1);
    const tone = (i) => { const d = dist[i], t = clamp((d - .4) / .3); return t < .5 ? mix3(red, mix3(red, ind, .55), t * 2) : mix3(mix3(red, ind, .55), mix3(ind, dim, .35), t * 2 - 1); };
    const tips = [], heads = [[1, 0]]; const ring = [];
    while (heads.length) {
      const [s, from] = heads.pop(), ch = [from]; let i = s;
      for (;;) { ch.push(i); const k = kids[i]; if (!k.length) break; let m = k[0]; for (const q of k) if (load[q] > load[m]) m = q; for (const q of k) if (q !== m) heads.push([q, i]); i = m; }
      const rs = ch.map((q, j) => (j ? rad(q) : from ? Math.min(rad(ch[1]) * 1.25, rad(from)) : rad(1))), R0 = rs[1], m = R0 > 1.7 ? Math.min(8, Math.round(R0 / 1.45)) : 0, N = ch.map((q, j) => { const a = ch[Math.max(0, j - 1)], b = ch[Math.min(ch.length - 1, j + 1)], dx = X[b] - X[a], dy = Y[b] - Y[a], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
      if (R0 > .9) { ch.forEach((q, j) => halo.to(px(X[q]), py(Y[q]), rs[j] + (rs[j] > 3 ? 1.6 : 1) * fine, tb(dist[q]), 0xffffffff)); halo.lift(); }
      for (let o = -m; o <= m; o++) {
        const f = m ? o / m : 0; let lit = 1; if (m) { const v = f * Math.sign(N[ch.length >> 1][0] || 1); lit = .16 + .95 * Math.exp(-((v - .38) ** 2) * 3.4); if (Math.abs(o) === m) lit = .6; }
        ch.forEach((q, j) => { const w = m ? rs[j] / (2 * m + 1) * 1.3 * lit * (.85 + .3 * Math.sin(j * 1.7 + o * 2.3) ** 2) : rs[j], nx = N[j][0] * f * rs[j], ny = N[j][1] * f * rs[j]; const c = tone(q); tree2.to(px(X[q]) + nx, py(Y[q]) + ny, Math.max(w, .3), tb(dist[q]), ink(m && lit > .75 && rs[j] > 2 ? mix3(c, dist[q] < .5 ? hot : dim, .35) : c)); });
        tree2.lift();
      }
      let run = 0; ch.forEach((q, j) => { if (!j || rs[j] < 3.4) return; run -= Math.hypot(X[q] - X[ch[j - 1]], Y[q] - Y[ch[j - 1]]) * U; if (run < 0) { run = Math.max(rs[j] * .82, 4.2); ring.push([px(X[q]), py(Y[q]), N[j][0], N[j][1], rs[j], tb(dist[q]), dist[q], tone(q)]); } });
      const e = ch.at(-1), q = ch.at(-2), a0 = Math.atan2(Y[e] - Y[q], X[e] - X[q]), f = X[e] < 0 ? R : L, c = ink(mix3(ind, dim, .5));
      const twig = (bx, by, ang, b) => { const l = .011 + r() * .009, bend = (r() - .5) * 1.2, x1 = bx + Math.cos(ang) * l * .5, y1 = by + Math.sin(ang) * l * .5, x2 = x1 + Math.cos(ang + bend) * l * .5, y2 = y1 + Math.sin(ang + bend) * l * .5; if (f.at(x2, y2) < .004) return; tree2.to(px(bx), py(by), .5 * fine, b, c); tree2.to(px(x1), py(y1), .42 * fine, b + .008, c); tree2.to(px(x2), py(y2), .3 * fine, b + .016, c); tree2.lift(); tips.push([x2, y2, b + .016]); };
      const b0 = tb(dist[e]); twig(X[e], Y[e], a0 + .55 + r() * .3, b0); twig(X[e], Y[e], a0 - .55 - r() * .3, b0); if (r() < .6) twig(X[e], Y[e], a0 + (r() - .5) * .4, b0);
      for (let j = 3; j < ch.length - 2; j += 3) if (rs[j] < 2 && r() < .55) twig(X[ch[j]], Y[ch[j]], Math.atan2(Y[ch[j + 1]] - Y[ch[j]], X[ch[j + 1]] - X[ch[j]]) + (r() < .5 ? -1 : 1) * (.8 + r() * .5), tb(dist[ch[j]]) + .012);
    }
    // cartilage rings
    const rings = new Plate(6000), rh = new Plate(2000);
    for (const [x, y, nx, ny, w, b, d, tc] of ring) {
      const tx = ny, ty = -nx, s = d < .33 ? 1.13 : 1.05, th = Math.min(w * .27, 3.6);
      for (let pass = 0; pass < 2; pass++) for (let l = pass ? -1 : 0; l <= (pass ? 1 : 0); l++) {
        for (let k = 0; k <= 10; k++) { const u = k / 5 - 1, bow = (1 - u * u) * w * .3, off = l * th * .62 * Math.sqrt(1 - u * u * .7) + bow, lit = .35 + .65 * clamp(.7 + u * .5 * Math.sign(nx || 1)); (pass ? rings : rh).to(x + nx * u * w * s + tx * -off, y + ny * u * w * s + ty * -off, pass ? (l ? .62 : .85) * fine * lit * (1.1 - u * u * .4) : th * Math.sqrt(1.12 - u * u), b + .006, ink(l < 1 ? mix3(tc, d < .5 ? hot : dim, lit * .6) : mix3(tc, d < .5 ? dark : deep, .35))); }
        (pass ? rings : rh).lift();
      }
    }
    // the cut mouth of the windpipe
    const r0 = rad(1); for (const [k, w] of [[1.13, 1.1], [.8, .5]]) { for (let i = 0; i <= 30; i++) { const a = i / 30 * TAU; rings.to(px(0) + Math.cos(a) * r0 * k, py(0) + Math.sin(a) * r0 * .3 * k, w * fine * (.7 + .3 * Math.sin(a)), i / 30 * .012, ink(hot)); } rings.lift(); }
    G.halo = pr.load(halo, G.halo); G.tree = pr.load(tree2, G.tree); G.rh = pr.load(rh, G.rh); G.rings = pr.load(rings, G.rings);

    // the later scenes are cut one per frame
    fams = []; todo = [() => bones(px, py, fine, rng(5)), () => { scanline(); heatmap(px, py, fine, rng(6)); }, () => fieldsOf(tips, small, rng(41))];
  }

  /* the plate the scan leaves behind: everything in fine pale lines */
  function bones(px, py, fine, r) {
    const pl = new Plate(24000);
    const line = (P, w, a, c = pale) => { P.forEach((p, i) => { const u = i / (P.length - 1); pl.to(px(p[0]), py(p[1]), w * fine * (.7 + .3 * Math.sin(u * 9 + w * 20)) * Math.min(1, .15 + u * 12, .15 + (1 - u) * 12), 0, ink(c, a * (p[2] ?? 1))); }); pl.lift(); };
    const band = (P, th, a) => { const C = spline(P, 14), N = C.map((p, i) => { const q = C[Math.min(i + 1, C.length - 1)], e = C[Math.max(0, i - 1)], l = Math.hypot(q[0] - e[0], q[1] - e[1]) || 1; return [-(q[1] - e[1]) / l, (q[0] - e[0]) / l]; }), at = (o, k = 1) => C.map((p, i) => [p[0] + N[i][0] * o * th * k, p[1] + N[i][1] * o * th * k]);
      line(at(1), .85, a); line(at(-1), .7, a); for (const o of [.62, .24, -.2, -.6]) line(at(o).slice(2, -2), .3, a * .62, dim);
      for (let i = 2; i < C.length - 2; i++) for (let k = 0; k < 2; k++) { const o = -.95 + r() * .5, s = .5 + r() * .7; line([[C[i][0] + N[i][0] * th * o, C[i][1] + N[i][1] * th * o], [C[i][0] + N[i][0] * th * (o + s) + (C[i + 1][0] - C[i][0]) * .7, C[i][1] + N[i][1] * th * (o + s) + (C[i + 1][1] - C[i][1]) * .7]], .3, a * .6, dim); } };
    const wall = (y) => .2 + .235 * Math.sin(clamp((y - .1) / .72) * 1.5708) ** .8;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const y = .115 + i * .073, X1 = wall(y + .1) + .004, dr = .05 + i * .008, th = .0088 + Math.min(i, 5) * .0004;
        band([[s * .034, y], [s * .1, y - .018 + i * .001], [s * X1 * .66, y + .004], [s * X1 * .93, y + dr * .9], [s * X1, y + dr * 1.75]], th, .95);
        if (i < 7) { const C = spline([[s * X1, y + dr * 1.75], [s * X1 * .9, y + dr * 2.7], [s * X1 * .68, y + dr * 3.15], [s * (.13 + i * .008), y + dr * 2.9]], 12); for (const o of [-1, 1]) line(C.map((p, k) => [p[0], p[1] + o * th * .85, 1 - k / C.length * .85]), .5, .5, dim); for (let k = 1; k < C.length - 6; k++) line([[C[k][0], C[k][1] - th * .7], [C[k][0] - s * .006, C[k][1] + th * .6]], .25, .4, dim); }
      }
      band([[s * .028, .152], [s * .085, .128], [s * .17, .118], [s * .26, .082], [s * .345, .066]], .0115, 1);
      line(spline([[s * .3, .115], [s * .345, .2], [s * .385, .3], [s * .43, .38], [s * .462, .3], [s * .44, .19], [s * .4, .1], [s * .345, .066]], 8), .6, .5, dim);
      line(spline([[s * .06, s < 0 ? .775 : .82], [s * .16, s < 0 ? .775 : .8], [s * .27, s < 0 ? .8 : .83], [s * .37, .88], [s * .425, .955]], 9), 1, .9);
    }
    for (let i = 0; i < 17; i++) {
      const y = .035 + i * .0575, h = .021, w = .025 + i * .0006, B = [[-w, y - h], [0, y - h * .86], [w, y - h], [w * .84, y], [w, y + h], [0, y + h * .86], [-w, y + h], [-w * .84, y]];
      line(spline(B, 5, true), .7, .85); for (const s of [-1, 1]) line(Array.from({ length: 11 }, (_, k) => [s * w * .58 + Math.cos(k / 10 * TAU) * .0052, y - .002 + Math.sin(k / 10 * TAU) * .008]), .5, .8);
      line([[0, y - .006], [.0024, y + .012], [0, y + .021], [-.0024, y + .012], [0, y - .006]], .5, .8); for (let k = 0; k < 7; k++) { const v = y - h * .72 + k * h * .24; line([[-w * .8, v], [-w * .4, v + .0014], [w * .1 - r() * .012, v]], .28, .55, dim); }
    }
    const O = spline([[.03, .385], [.062, .4], [.07, .45], [.1, .5], [.15, .575], [.192, .67], [.206, .76], [.18, .812], [.09, .822], [-.02, .806], [-.068, .77], [-.078, .69], [-.064, .59], [-.046, .5], [-.036, .42]], 7, true); line(O, 1.15, 1);
    for (let y = .4; y < .82; y += .0072) { const xs = []; for (let i = 1; i < O.length; i++) { const a = O[i - 1], b = O[i]; if ((a[1] > y) !== (b[1] > y)) xs.push(lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1]))); } if (xs.length < 2) continue; const a = Math.min(...xs) + .003, b = Math.max(...xs) - .003, P = []; for (let k = 0; k <= 14; k++) { const u = k / 14; P.push([lerp(a, b, u), y + Math.sin(u * Math.PI) * .009, .3 + .7 * u * u]); } line(P, .42, .7, dim); }
    G.bones = pr.load(pl, G.bones);
  }

  function scanline() {
    const pl = new Plate(400), l = U * .47; for (const [w, a, k] of [[13, .055, 1], [5, .13, 1], [1.25, 1, 1.02]]) { for (let i = 0; i <= 24; i++) { const u = i / 12 - 1; pl.to(ox + u * l * k, 0, w * (1 - u ** 8), 0, ink(w < 2 ? hex('#FF5A58') : red, a * (1 - u ** 6))); } pl.lift(); } G.scan = pr.load(pl, G.scan);
  }

  const HX = .287, HY = .7;
  function heatmap(px, py, fine, r) {
    const pl = new Plate(4000), cut = new Plate(3000), n = 7;
    for (let k = 0; k < n; k++) {
      const R0 = .0095 + k * .0142, t0 = .822 + k * .0215, a0 = 1 + k * 1.9, m = 40 + k * 14, cx = HX + (n - k) * .0022, cy = HY - (n - k) * .0042, at = (a, g = 0) => { const q = R0 * (1 + (.1 + k * .012) * Math.sin(a * 2 + .7) + .07 * Math.sin(a * 3 + 1.9 + k * .12) + .02 * Math.sin(a * 7 + k)) + g; const c = Math.cos(a) * .8, s = Math.sin(a) * 1.24; let z = q; while (z > .004 && anat.L.at(cx + c * z, cy + s * z) < .007 + (n - k) * .0055) z -= .002; return [px(cx + c * z), py(cy + s * z)]; };
      for (let i = 0; i <= m; i++) { const u = i / m, a = a0 + u * TAU, [x, y] = at(a), b = t0 + u * .062; cut.to(x, y, 3.4 * fine, b, 0xffffffff); pl.to(x, y, (1.75 - k * .13) * fine * (.55 + .45 * Math.sin(a * 1 + 2.4)) + .25, b, ink(mix3(hot, red, clamp(k / 2.4)))); }
      cut.lift(); pl.lift();
      for (let i = 0; i < m * 1.5; i++) { const u = (i + r() * .5) / (m * 1.5), a = a0 + u * TAU, sh = Math.sin(a + 5.4); if (sh < -.1) continue; const [x, y] = at(a, -.0012), [x2, y2] = at(a + .03, -.0035 - .0062 * sh * (.6 + r() * .4)), b = t0 + u * .062 + .01; pl.to(x, y, .55 * fine, b, ink(red, .9)); pl.to(x2, y2, .12, b + .008, ink(red, .8)); pl.lift(); }
    }
    G.heat = pr.load(pl, G.heat); G.heatCut = pr.load(cut, G.heatCut);
  }

  function fieldsOf(tips, small, r) {
    const N = 900, sizes = [720, 90, 90], // the real split: 80, 10 and 10%
      s = small ? 5.7 * Math.min(1, V / 800) : clamp(Math.min(H * .0145, W * .0091), 7, 17);
    const C = small ? [[W * .235, V * .245], [W * .6, V * .16], [W * .6, V * .268]] : [[W * .562, H * .43], [W * .885, H * .235], [W * .885, H * .475]];
    const cols = [[ind, dim, dim], [pale, pale, dim], [red, red, hot]];
    // neighbours on the lungs become one family
    const rowOf = (q) => Math.floor((q[1] - .13) / .026) + (q[0] > 0 ? 100 : 0), T = []; for (let i = 0; i < N; i++) { const q = tips[(i * tips.length / N) | 0]; T.push(q); }
    T.sort((a, b) => { const d = rowOf(a) - rowOf(b); return d || (rowOf(a) & 1 ? b[0] - a[0] : a[0] - b[0]); });
    let list = []; sizes.forEach((c, f) => families(c, r).forEach((cells) => list.push({ cells, f }))); for (let i = list.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0;[list[i], list[j]] = [list[j], list[i]]; }
    dots = []; fams = []; let at = 0;
    list.forEach((q, i) => {
      const at0 = at, col = cols[q.f][(r() * 3) | 0], y = T[at][1], fam = { i0: at0, n: q.cells.length, f: q.f, t0: .5 + .145 * clamp((y - .13) / .8 * .75 + r() * .25), len: .115 + r() * .055, bow: (r() - .5) * U * .34, ph: r() * TAU, col };
      q.cells.forEach((c) => { const t = T[at++]; dots.push(ox + t[0] * U, oy + t[1] * U, C[q.f][0] + c.x * s, C[q.f][1] + c.y * s, t[2]); }); fams.push(fam);
    });
    buf = new Float32Array(N * 4); bufU = new Uint32Array(buf.buffer); fieldsOf.s = s;
    tags.forEach((e, i) => { if (i === 3) { // under the lung, or on a phone beside it
      e.style.fontSize = small ? '12px' : '14px'; e.style.whiteSpace = small ? 'pre' : 'nowrap'; e.textContent = small ? 'A drawing,\nnot a result' : 'A drawing, not a result'; const w = e.offsetWidth, x = ox + U * .395 + 10, y = oy + U * HY - 14; if (!nums) return;
      e.style.transform = small ? `translate(${x}px,${x + w > nums.offsetLeft - 4 ? Math.max(y, nums.offsetTop + nums.offsetHeight + 6) : y}px)` : `translate(${Math.min(ox + U * HX - w / 2, nums.offsetLeft - 14 - w)}px,${oy + U * .955}px)`; return; } const rr = s * Math.sqrt(sizes[i] * .2757); e._x = C[i][0] - rr; e._y = C[i][1] - rr - (small ? 12 : 4); if (i) e._y -= small ? 6 : 10; e.style.transform = `translate(${e._x}px,${e._y}px)`; });
  }

  const pos = new Float32Array(1800), sway = [1, 0, 0, 0];
  function update(s) {
    if (!W) resize(); if (!pr.ok || !W) return;
    const { p } = s; do todo.shift()?.(); while (todo.length && (p > .22 || api.still));
    const t = api.still ? 0 : s.t, k = 1 + .0045 * Math.sin(t * .9), a = .0022 * Math.sin(t * .47) + clamp(s.vel || 0, -160, 160) * .00003, hx = ox, hy = oy + U * .35;
    sway[0] = k * Math.cos(a); sway[1] = k * Math.sin(a); sway[2] = hx - (sway[0] * hx - sway[1] * hy); sway[3] = hy - (sway[1] * hx + sway[0] * hy);
    const back = p > .8, gp = back ? range(p, .81, .93, (x) => x) * .345 : p, f = back ? .5 : 1 - range(p, .53, .72), sy = back ? -1e6 : lerp(oy - U * .03, oy + U * 1.0, range(p, .28, .55, (x) => x)), on = !back && p > .278;
    pr.clear(); pr.scan(on ? sy : -1e6, on ? .85 * (1 - range(p, .54, .565)) : 0);
    const T = sway, D4 = [...deep, .92];
    pr.print(G.hatch, gp, { T, a: back ? .3 : 1, up: .16 * f });
    pr.print(G.halo, gp, { T, cut: true, a: 1, up: .9 }); pr.print(G.tree, gp, { T, a: back ? .42 : 1, up: .95 * f, tint: D4, taper: .02 });
    pr.print(G.rh, gp, { T, cut: true, a: 1, up: 1 }); pr.print(G.rings, gp, { T, a: back ? .45 : 1, up: .9 * f, tint: D4 });
    pr.print(G.edge, gp, { T, a: back ? .55 : 1, up: .55 * f });
    if (on) { pr.print(G.bones, 1, { T, a: 0, up: f }); pr.print(G.scan, 1, { T: [1, 0, 0, sy], a: range(p, .278, .295) * (1 - range(p, .54, .565)) }); }

    if (p > .82) { pr.scan(-1e6, 0); pr.print(G.heatCut, p, { T, cut: true, a: .85 }); }

    // dots: still tips at first, then travelling in families
    if (p > .24 && fams.length) {
      threads.clear(); const rs = fieldsOf.s * .25, r0 = api.small ? .55 : .95; let any = 0;
      for (const m of fams) {
        const e = range(p, m.t0, m.t0 + m.len), arc = Math.sin(e * Math.PI), go = clamp(e * 7), c = ink(mix3(on && m.i0 % 3 ? dim : pale, m.col, go), lerp(.75, 1, go));
        for (let i = 0; i < m.n; i++) {
          const j = m.i0 + i, d = j * 5, sx = dots[d], syy = dots[d + 1], x0 = sway[0] * sx - sway[1] * syy + sway[2], y0 = sway[1] * sx + sway[0] * syy + sway[3], dx = dots[d + 2] - x0, dy = dots[d + 3] - y0, l = Math.hypot(dx, dy) || 1, b = arc * (m.bow + Math.sin(e * 9 + i * .9 + m.ph) * 7);
          const x = x0 + dx * e - dy / l * b, y = y0 + dy * e + dx / l * b + (e > .99 ? Math.sin(t * 1.3 + m.ph + dots[d + 2] * .02) * .5 : 0), q = j * 4;
          buf[q] = x; buf[q + 1] = y; buf[q + 2] = lerp(r0 * clamp((p - dots[d + 4]) / .02), rs * (.86 + .28 * ((j * 37 % 11) / 10)), go); bufU[q + 3] = c; pos[j * 2] = x; pos[j * 2 + 1] = y;
        }
        if (m.n > 1 && go > 0) { any = 1; const w = api.small ? .5 : .8, cc = ink(m.col, .85 * go); for (let i = 0; i < m.n; i++) { const j = (m.i0 + i) * 2; threads.to(pos[j], pos[j + 1], w, 0, cc); } threads.lift(); }
      }
      pr.scan(-1e6, 0); if (any) { hair = pr.load(threads, hair); pr.print(hair, 1); } dotG = pr.dots(buf, 900, dotG);
    }
    if (p > .82) pr.print(G.heat, p, { T, taper: .008 });
    tags.forEach((e, i) => { const o = i === 3 ? range(p, .86, .93) : range(p, .64 + i * .03, .72 + i * .03); if (e._o !== o) { e._o = o; e.style.opacity = o; } });
  }
  function resize() {
    const w = el.clientWidth, h = el.clientHeight, t = w < 860 ? copy?.offsetTop || h : 0; if (!w || !h || (w === W && h === H && t === room)) return;
    W = w; H = h; room = t; pr.size(w, h); if (!pr.ok) return; build();
  }
  pr.onlost = () => { for (const k in G) delete G[k]; dotG = hair = null; W = 0; resize(); };
  return { update, resize };
}
