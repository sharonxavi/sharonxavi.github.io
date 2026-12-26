// Six small engraved drawings, one for each of the smaller projects.
import { rng, clamp, lerp, range, smooth, linear, back, TAU, INK, RED, INDIGO } from '../lib/util.js';

const PALE = '#D8D8FB', DIM = '#9C9DEB', DEEP = '#2A2B86';
const font = (px) => `600 ${px}px "Archivo Variable", sans-serif`;

// Smooth 1D noise, -1..1: the unsteady hand behind every line.
const NT = (() => { const r = rng(91), a = new Float32Array(1024); for (let i = 0; i < 1024; i++) a[i] = r() * 2 - 1; return a; })();
const nz = (x) => { const i = Math.floor(x), f = x - i, a = NT[i & 1023], b = NT[(i + 1) & 1023]; return a + (b - a) * f * f * (3 - 2 * f); };

const X = new Float32Array(1024), Y = new Float32Array(1024), NX = new Float32Array(1024), NY = new Float32Array(1024);
/** Adds a swelling line through X/Y[0..n) to the current path. w(i) is the half width at point i. */
function burin(c, n, w) {
  if (n < 2) return;
  for (let i = 0; i < n; i++) {
    const a = i ? i - 1 : 0, b = i < n - 1 ? i + 1 : i, dx = X[b] - X[a], dy = Y[b] - Y[a], l = Math.hypot(dx, dy) || 1, k = w(i);
    NX[i] = (-dy / l) * k; NY[i] = (dx / l) * k;
  }
  c.moveTo(X[0] + NX[0], Y[0] + NY[0]);
  for (let i = 1; i < n; i++) c.lineTo(X[i] + NX[i], Y[i] + NY[i]);
  for (let i = n - 1; i >= 0; i--) c.lineTo(X[i] - NX[i], Y[i] - NY[i]);
  c.closePath();
}
/** One straight cut: half widths at the start, middle and end. */
function cut(c, x0, y0, x1, y1, a, m, b) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); if (l < 0.05) return;
  const nx = -dy / l, ny = dx / l, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  c.moveTo(x0 + nx * a, y0 + ny * a); c.lineTo(mx + nx * m, my + ny * m); c.lineTo(x1 + nx * b, y1 + ny * b);
  c.lineTo(x1 - nx * b, y1 - ny * b); c.lineTo(mx - nx * m, my - ny * m); c.lineTo(x0 - nx * a, y0 - ny * a); c.closePath();
}
const dot = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
/** A red haze around the current path. A real blur would stall the page the first time it is used. */
const glow = (c) => { c.save(); c.strokeStyle = RED; c.lineJoin = 'round'; c.globalAlpha *= 0.16; for (const w of [7, 3.5]) { c.lineWidth = w; c.stroke(); } c.restore(); };
const layer = (w, h, k) => { const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(w * k)); cv.height = Math.max(1, Math.ceil(h * k)); const c = cv.getContext('2d'); c.scale(k, k); return [cv, c]; };
function word(c, str, x, y, px, col, align = 'center', halo = 0) {
  c.font = font(px); c.textAlign = align; c.textBaseline = 'middle';
  if (halo) { c.strokeStyle = INK; c.lineWidth = halo; c.lineJoin = 'round'; c.strokeText(str, x, y); }
  c.fillStyle = col; c.fillText(str, x, y);
}

/* ---------- diabetes: four ways to divide the same cloud ---------- */

const G = 56; // cells per side when a model's answer is traced
const th = (x) => 1 - 2 / (1 + Math.exp(2 * x));
let lessons;
function learn() {
  if (lessons) return lessons;
  const r = rng(12), pts = [], edge = (x) => 0.18 + 0.62 * x + 0.125 * Math.sin(x * 7.6 + 0.3);
  for (let tries = 0; pts.length < 60 && tries < 6000; tries++) {
    const x = 0.03 + r() * 0.94, y = 0.03 + r() * 0.94, d = y - edge(x);
    if (Math.abs(d) < 0.022 || pts.some((q) => Math.hypot(q.x - x, q.y - y) < 0.082)) continue;
    pts.push({ x, y, c: d > 0 ? 1 : 0 });
  }
  const N = pts.length, grid = (f) => { const g = new Uint8Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) g[j * G + i] = f((i + 0.5) / G, (j + 0.5) / G) ? 1 : 0; return g; };
  // The stepped edge between the two answers, as straight runs.
  const steps = (g) => {
    const out = [];
    for (let j = 1; j < G; j++) for (let i = 0, s = -1; i <= G; i++) { const on = i < G && g[j * G + i] !== g[(j - 1) * G + i]; if (on && s < 0) s = i; if (!on && s >= 0) { out.push([s / G, j / G, i / G, j / G]); s = -1; } }
    for (let i = 1; i < G; i++) for (let j = 0, s = -1; j <= G; j++) { const on = j < G && g[j * G + i] !== g[j * G + i - 1]; if (on && s < 0) s = j; if (!on && s >= 0) { out.push([i / G, s / G, i / G, j / G]); s = -1; } }
    return out.sort((a, b) => a[0] - b[0]);
  };
  // Small decision trees, each grown on its own draw of the records.
  const tree = (set, depth) => {
    const ones = set.reduce((a, q) => a + q.c, 0);
    if (!depth || !ones || ones === set.length || set.length < 3) return ones * 2 >= set.length ? 1 : 0;
    let best = null; const only = r() < 0.45 ? (r() < 0.5 ? 'x' : 'y') : null;
    for (const k of only ? [only] : ['x', 'y']) {
      const s = set.slice().sort((a, b) => a[k] - b[k]);
      for (let i = 1, l = 0; i < s.length; i++) {
        l += s[i - 1].c; if (s[i][k] - s[i - 1][k] < 1e-6) continue;
        const a = l / i, b = (ones - l) / (s.length - i), e = i * a * (1 - a) + (s.length - i) * b * (1 - b);
        if (!best || e < best.e) best = { e, k, v: (s[i][k] + s[i - 1][k]) / 2 };
      }
    }
    if (!best) return ones * 2 >= set.length ? 1 : 0;
    return { k: best.k, v: best.v, a: tree(set.filter((q) => q[best.k] < best.v), depth - 1), b: tree(set.filter((q) => q[best.k] >= best.v), depth - 1) };
  };
  const ask = (t, q) => { while (typeof t === 'object') t = q[t.k] < t.v ? t.a : t.b; return t; };
  const forest = Array.from({ length: 11 }, () => tree(Array.from({ length: N }, () => pts[Math.floor(r() * N)]), 4));
  const trees = forest.map((t) => steps(grid((x, y) => ask(t, { x, y }))));
  const fg = grid((x, y) => forest.reduce((a, t) => a + ask(t, { x, y }), 0) * 2 > forest.length);
  // Linear support vector machine, soft margin.
  let a = 0, b = 0, o = 0;
  for (let it = 1; it <= 2600; it++) {
    let ga = 0.0022 * a, gb = 0.0022 * b, go = 0; const lr = 9 / (1 + it * 0.006);
    for (const q of pts) { const s = q.c ? 1 : -1; if (s * (a * (q.x - 0.5) + b * (q.y - 0.5) + o) < 1) { ga -= (s * (q.x - 0.5)) / N; gb -= (s * (q.y - 0.5)) / N; go -= s / N; } }
    a -= lr * ga; b -= lr * gb; o -= lr * go * 0.3;
  }
  const line = (m) => (x) => 0.5 + (m - o - a * (x - 0.5)) / b;
  const held = pts.map((q, i) => [i, Math.abs(a * (q.x - 0.5) + b * (q.y - 0.5) + o)]).filter((e) => e[1] < 1.06).map((e) => e[0]);
  // Boosting: one small split at a time, each correcting the sum so far.
  const F = new Float32Array(N), stumps = [], rounds = [];
  for (let k = 1; k <= 64; k++) {
    let best = null;
    const res = pts.map((q, i) => q.c - 1 / (1 + Math.exp(-F[i])));
    for (const ax of ['x', 'y']) { const col = pts.map((m) => m[ax]); for (const q of pts) {
      let l = 0, ln = 0, h = 0, hn = 0;
      const v = q[ax] - 0.012; for (let i = 0; i < N; i++) if (col[i] < v) { l += res[i]; ln++; } else { h += res[i]; hn++; }
      if (ln && hn) { const gain = (l * l) / ln + (h * h) / hn; if (!best || gain > best.gain) best = { gain, ax, v: q[ax] - 0.012, l: (l / ln) * 1.6, h: (h / hn) * 1.6 }; }
    } }
    stumps.push(best); pts.forEach((m, i) => { F[i] += m[best.ax] < best.v ? best.l : best.h; });
    if ([1, 3, 6, 12, 22, 38, 64].includes(k)) { const sum = (ax) => Float32Array.from({ length: G }, (_, i) => stumps.reduce((s, m) => s + (m.ax === ax ? ((i + 0.5) / G < m.v ? m.l : m.h) : 0), 0)), sx = sum('x'), sy = sum('y'); rounds.push(grid((x, y) => sx[Math.floor(x * G)] + sy[Math.floor(y * G)] > 0)); }
  }
  // A small neural network; its boundary is kept at a few moments of training.
  const Hn = 7, W1 = Array.from({ length: Hn }, () => [(r() - 0.5) * 5, (r() - 0.5) * 5, (r() - 0.5) * 2, (r() - 0.5) * 0.8]); let o0 = 0; const nets = [], hid = new Float64Array(Hn);
  const net = (x, y) => { let s = o0; for (const n of W1) s += n[3] * th(n[0] * x + n[1] * y + n[2]); return s; };
  for (let it = 0; it <= 550; it++) {
    if ([7, 30, 85, 210, 550].includes(it)) nets.push(Array.from({ length: 41 }, (_, i) => {
      const x = i / 40 - 0.5; let py = -0.7, pv = net(x, py), hit = null;
      for (let y = -0.66; y <= 0.7; y += 0.04) { const v = net(x, y); if (pv < 0 && v >= 0) { hit = py + (0.04 * -pv) / (v - pv); break; } py = y; pv = v; }
      return 0.5 + (hit ?? (pv < 0 ? 0.6 : -0.6));
    }));
    const g = W1.map(() => [0, 0, 0, 0]); let g0 = 0;
    for (const q of pts) {
      const x = q.x - 0.5, y = q.y - 0.5; let f = o0;
      for (let i = 0; i < Hn; i++) { const n = W1[i]; hid[i] = th(n[0] * x + n[1] * y + n[2]); f += n[3] * hid[i]; }
      const e = (1 / (1 + Math.exp(-f)) - q.c) / N; g0 += e;
      for (let i = 0; i < Hn; i++) { const h = hid[i], d = e * W1[i][3] * (1 - h * h), m = g[i]; m[0] += d * x; m[1] += d * y; m[2] += d; m[3] += e * h; }
    }
    W1.forEach((n, i) => { for (let k = 0; k < 4; k++) n[k] -= 3.2 * g[i][k]; }); o0 -= 3.2 * g0;
  }
  const last = nets.at(-1), bg = rounds.at(-1), at = (g) => (x, y) => g[clamp(Math.floor(y * G), 0, G - 1) * G + clamp(Math.floor(x * G), 0, G - 1)];
  const tests = []; for (let n = 0; tests.length < 6 && n < 900; n++) { const x = 0.08 + r() * 0.84, y = 0.08 + r() * 0.84; if (!pts.some((q) => Math.hypot(q.x - x, q.y - y) < 0.075) && !tests.some((q) => Math.hypot(q.x - x, q.y - y) < 0.26)) tests.push({ x, y }); }
  return (lessons = { pts, tests, trees, held, line, nets, forestEdge: steps(fg), rounds: rounds.map(steps),
    side: [at(fg), (x, y) => y > line(0)(x), at(bg), (x, y) => { const f = clamp(x) * 40, i = Math.min(39, Math.floor(f)); return y > lerp(last[i], last[i + 1], f - i); }] });
}

function diabetes(c, api) {
  const L = learn(), names = ['Forest', 'SVM', 'Boosting', 'Neural net'];
  let W, H, gap, pw, top, ph, hatch, fs, rd, spine;
  const go = [0.17, 0.22, 0.27, 0.32];
  // Every copy of a record rides the same stream and leaves it above its own panel.
  const ride = (k, u, v, f, i) => {
    const x0 = k * (pw + gap), ex = x0 + pw * (0.3 + 0.4 * u), tx = x0 + u * pw, ty = top + v * ph, run = ex + 40, drop = ty - spine + 24;
    const s = f * (run + drop);
    if (s < run) return [s - 40, spine + nz(i * 7.3 + s * 0.012) * 4.5];
    const q = clamp((s - run) / drop), e = q * q * (3 - 2 * q);
    return [lerp(ex, tx, e), lerp(spine + nz(i * 7.3 + run * 0.012) * 4.5, ty, q * q * 0.6 + q * 0.4)];
  };
  return {
    resize(w, h) {
      W = w; H = h; fs = 14; gap = w * (w < 400 ? 0.045 : 0.05); pw = (w - gap * 3) / 4; top = h * 0.17; ph = h - (w < 240 ? 8 : 36) - top; rd = clamp(pw / 52, 1.5, 2.7); spine = h * 0.075;
      const st = w < 400 ? 4.2 : 4.6;
      hatch = L.side.map((f, k) => {
        const out = [], sl = [0.8, 0.8, 0.8, 0.8][k];
        for (let o = -ph * 1.4; o < pw + ph; o += st) {
          let s = null; const wob = nz(o * 3.1) * 0.8;
          for (let y = 0; y <= ph + 2; y += 2) {
            const x = o + wob + (ph - y) * sl, on = x > 0 && x < pw && y <= ph && f(x / pw, y / ph);
            if (on && !s) s = [x, y]; if (!on && s) { const e = [x + 2 * sl, y - 2]; if (y - s[1] > 5) out.push([s[0], s[1], e[0], e[1], (s[0] / pw) * 0.75 + nz(o) * 0.05 + 0.05]); s = null; }
          }
        }
        return out;
      });
    },
    draw(p, t) {
      // The bed of the stream: long cuts running over the four panels.
      c.fillStyle = DEEP; c.beginPath();
      const bed = range(p, -0.12, 0.2) * (1 - range(p, 0.5, 0.95) * 0.75);
      for (let j = 0; j < 4; j++) { const n = 40, len = lerp(0.3, 0.97 - j * 0.035, range(p, -0.1, 0.24)); for (let i = 0; i < n; i++) { X[i] = (i / (n - 1)) * W * len; Y[i] = spine + (j - 1.5) * 3.6 + nz(i * 0.21 + j * 5 + t * 0.12) * 2; } burin(c, n, (i) => bed * (0.35 + 0.55 * Math.sin((i / (n - 1)) * Math.PI) + 0.2 * nz(i * 0.9 + j * 31))); }
      c.fill();
      for (let k = 0; k < 4; k++) {
        const x0 = k * (pw + gap), g = go[k], f = range(p, g, g + 0.33, linear), hh = range(p, g + 0.05, g + 0.5, linear), px = (u) => x0 + u * pw, py = (v) => top + v * ph;
        c.fillStyle = INDIGO; c.beginPath();
        for (const s of hatch[k]) { const q = clamp((hh * 1.25 - s[4]) / 0.25); if (q > 0) cut(c, x0 + s[0], top + s[1], x0 + lerp(s[0], s[2], q), top + lerp(s[1], s[3], q), 0.62, 0.42, 0.12); }
        c.fill();
        const run = (segs, q, w) => { for (const s of segs) { const e = clamp((q * 1.2 - s[0]) / 0.2); if (e > 0) cut(c, px(s[0]), py(s[1]), px(lerp(s[0], s[2], e)), py(lerp(s[1], s[3], e)), w, w * 1.15, w); } };
        if (k === 0) {
          for (let m = 0; m < L.trees.length; m++) { c.fillStyle = m % 3 ? DIM : INDIGO; c.globalAlpha = 0.75; c.beginPath(); run(L.trees[m], clamp((f * 1.5 - (m / L.trees.length) * 0.9) / 0.6), 0.42); c.fill(); }
          c.globalAlpha = 1; c.fillStyle = PALE; c.beginPath(); run(L.forestEdge, range(p, g + 0.24, g + 0.5, linear), 1.05); c.fill();
        } else if (k === 1) {
          c.fillStyle = PALE; c.beginPath();
          [-1, 0, 1].forEach((m) => {
            const fn = L.line(m), e = m ? range(p, g + 0.12, g + 0.36) : range(p, g, g + 0.24), n = 48; let q = 0;
            for (let i = 0; i < n * e; i++) { const u = i / (n - 1), v = fn(u); if (v < 0 || v > 1) { if (q) break; continue; } X[q] = px(u); Y[q++] = py(v); }
            if (!m) burin(c, q, (i) => 1.15 + 0.25 * nz(i * 0.4)); else for (let i = 0; i + 1 < q; i += 2) cut(c, X[i], Y[i], X[i + 1], Y[i + 1], 0.45, 0.6, 0.45);
          });
          c.fill();
          c.strokeStyle = PALE; c.lineWidth = 0.9; c.beginPath();
          L.held.forEach((i, n) => { const q = range(p, g + 0.2 + n * 0.012, g + 0.32 + n * 0.012), d = L.pts[i], r = lerp(rd * 5, rd * 2.1, q); if (q > 0) { const s = n * 1.7 + t * 0.15; c.moveTo(px(d.x) + Math.cos(s) * r, py(d.y) + Math.sin(s) * r); c.arc(px(d.x), py(d.y), r, s, s + TAU * q); } });
          c.stroke();
        } else if (k === 2) {
          const R = L.rounds, q = f * R.length * 1.25;
          for (let m = 0; m < R.length; m++) { const on = clamp(q - m); if (on <= 0) break; const age = clamp(q - m - 1.1), end = m === R.length - 1; c.fillStyle = age > 0 && !end ? DIM : PALE; c.globalAlpha = end ? 1 : lerp(1, 0.55, age); c.beginPath(); run(R[m], on, end ? 1.05 : lerp(0.8, 0.36, age)); c.fill(); }
          c.globalAlpha = 1;
        } else {
          const S = L.nets, q = clamp(f * 1.15) * (S.length - 1), a = Math.min(S.length - 2, Math.floor(q)), e = smooth(q - a), n = 41, len = Math.round(n * range(p, g - 0.05, g + 0.1));
          c.fillStyle = DIM; c.globalAlpha = 0.6; c.beginPath();
          for (let m = 0; m < a + 1 && f > 0; m++) { let z = 0; for (let i = 0; i < n; i++) if (S[m][i] > -0.02 && S[m][i] < 1.02) { X[z] = px(i / 40); Y[z++] = py(S[m][i]); } burin(c, z, () => 0.32); }
          c.fill(); c.globalAlpha = 1; c.fillStyle = PALE; c.beginPath(); let z = 0;
          for (let i = 0; i < len; i++) { const v = lerp(S[a][i], S[a + 1][i], e); if (v > -0.02 && v < 1.02) { X[z] = px(i / 40); Y[z++] = py(v); } }
          burin(c, z, (i) => 1.15 + 0.4 * Math.sin(i * 0.33)); c.fill();
        }
        if (W >= 240) word(c, names[k], k === 3 && W < 400 ? W : x0 + pw / 2, H - 19, fs, f > 0.02 ? PALE : DIM, k === 3 && W < 400 ? 'right' : 'center');
      }
      // The records themselves, four copies of each.
      const N = L.pts.length;
      c.beginPath(); const xy = [];
      for (let i = 0; i < N; i++) { const f = range(p, -0.2 + (i / N) * 0.3, 0.02 + (i / N) * 0.3, linear); if (f <= 0) continue; const d = L.pts[i]; for (let k = 0; k < 4; k++) { const a = ride(k, d.x, d.y, f, i); xy.push(a[0], a[1], d.c); dot(c, a[0], a[1], rd + 1.3); } }
      c.fillStyle = INK; c.fill();
      c.fillStyle = RED; c.beginPath(); for (let i = 0; i < xy.length; i += 3) if (!xy[i + 2]) dot(c, xy[i], xy[i + 1], rd); c.fill();
      c.strokeStyle = DIM; c.lineWidth = rd * 0.55; c.beginPath(); for (let i = 0; i < xy.length; i += 3) if (xy[i + 2]) dot(c, xy[i], xy[i + 1], rd * 0.78); c.stroke();
      // Then the same few new records are put to all four at once.
      c.lineWidth = 1.1; c.strokeStyle = PALE;
      L.tests.forEach((d, i) => {
        const f = range(p, 0.55 + i * 0.05, 0.75 + i * 0.05, linear); if (f <= 0) return;
        for (let k = 0; k < 4; k++) { const [x, y] = ride(k, d.x, d.y, f, i + 60), r = rd * 1.75; c.fillStyle = INK; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.fill(); c.stroke(); }
      });
    },
  };
}

/* ---------- twitter: a hoop that remembers ---------- */

function twitter(c) {
  const words = ['Long', 'week.', 'Good', 'coffee.', 'Better', 'now.'], T = 6;
  let W, H, cx, cy, rx, ry, step, grad, fs, lines;
  const mood = (x) => { const k = [0.45, 0.62, 0.82, 0.8, 0.56, 0.36, 0.22, 0.2], f = clamp(x) * 7, i = Math.min(6, Math.floor(f)), q = f - i; return H * lerp(k[i], k[i + 1], q * q * (3 - 2 * q)); };
  return {
    resize(w, h) {
      W = w; H = h; cx = w * 0.5; cy = h * 0.52; ry = h * 0.42; rx = ry * (w < 400 ? 0.78 : 0.88); step = ry * 0.062; fs = w < 400 ? 15 : 16; lines = w < 400 ? 12 : 21;
      grad = c.createLinearGradient(0, 0, w, 0); [[0, DEEP], [0.12, INDIGO], [0.42, INDIGO], [0.62, '#A33E8C'], [0.76, RED], [1, RED]].forEach((s) => grad.addColorStop(...s));
    },
    draw(p, t) {
      const q = lerp(0.12, 5.72, p), end = lerp(0.05, 1.04, range(p, -0.05, 1, linear));
      // Mood ribbon, turning over as it goes.
      const n = 72, tw = (u) => u * 7.4 - 0.5 + 0.18 * Math.sin(t * 0.5 + u * 5);
      c.fillStyle = grad; c.beginPath();
      for (let j = 0; j < lines; j++) {
        const o = (j / (lines - 1)) * 2 - 1, reach = end - Math.abs(nz(j * 3.7)) * 0.05; let m = 0;
        for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * reach, a = tw(u); X[m] = u * W + Math.sin(a) * o * 12; Y[m++] = mood(u) + o * H * 0.135 * Math.cos(a) + Math.sin(t * 0.6 + u * 9) * 2; }
        burin(c, m, (i) => { const u = i / (n - 1), a = tw(u * reach); return (0.42 + 0.55 * Math.max(0, Math.sin(a + o * 0.9)) + 0.12 * nz(i * 0.7 + j * 9)) * Math.min(1, (1 - u) * 9 + 0.1, u * 12 + 0.2); });
      }
      c.fill();
      const grow = clamp(q / T), tube = step * (0.6 + q), spin = q * 0.9;
      const at = (a, r) => [cx + Math.cos(a) * (rx - r * 0.86), cy + Math.sin(a) * (ry - r)];
      const hoop = (front) => {
        const a0 = front ? Math.PI / 2 : -Math.PI / 2;
        // Black body of the hoop, then cross cuts, then the wound line itself.
        c.strokeStyle = INK; c.lineWidth = tube + 5; c.beginPath(); c.ellipse(cx, cy, rx - tube * 0.43, ry - tube / 2, 0, a0, a0 + Math.PI); c.stroke();
        c.fillStyle = INDIGO; c.beginPath();
        const K = W < 400 ? 150 : 220;
        for (let i = 0; i < K; i++) { let a = (i / K) * TAU + spin; a = a % TAU; const inside = Math.cos(a) < 0; if (inside !== front) continue; const li = 0.5 + 0.5 * Math.cos(a - 3.9), b = at(a, -1), e = at(a + 0.1, tube * (0.55 + 0.45 * li) + nz(i * 1.7) * 2); cut(c, b[0], b[1], e[0], e[1], 0.2 + li * 0.75, 0.2 + li * 0.5, 0.08); }
        c.fill();
        for (let k = 0; k < T; k++) {
          const f = clamp(q - k); if (f <= 0) break; const now = q - k < 1; c.fillStyle = now ? RED : k > 3 ? PALE : DIM; c.beginPath();
          const m = 48; let z = 0, was = 0;
          for (let i = 0; i <= m; i++) { const a = a0 + (i / m) * Math.PI, turn = (((a + Math.PI * 2 + 1e-6) % TAU) / TAU); if (turn < was) { X[z] = at(0, (k + 1) * step)[0]; Y[z++] = cy; if (f >= 1) burin(c, z, wid(k)); z = 0; } was = turn; if (turn > f) { if (z > 1) burin(c, z, wid(k)); z = 0; continue; } const e = at(a, (k + turn) * step); X[z] = e[0]; Y[z++] = e[1]; }
          if (z > 1) burin(c, z, wid(k)); c.fill();
        }
      };
      const wid = (k) => (i) => (0.45 + k * 0.17) * (1 + 0.5 * Math.cos(Math.atan2(Y[i] - cy, X[i] - cx) - 3.7 + k * 0.5)) + 0.08 * nz(Y[i] * 0.2 + k * 17);
      hoop(false);
      // The thread from word to word, and the words on it.
      c.font = font(fs); const wx = words.map((w, k) => cx + (k + 0.5 - q) * Math.max(0.5, Math.min(1, 0.4 + 0.6 * Math.abs(k + 0.5 - q))) * W * 0.4 + Math.sin(t * 0.7 + k) * 1.5), hw = words.map((w) => c.measureText(w).width / 2 + 7);
      c.fillStyle = DIM; c.beginPath();
      for (let k = -1; k < T; k++) { const a = k < 0 ? wx[0] - W : wx[k] + hw[k], b = k > T - 2 ? wx[k] + W : wx[k + 1] - hw[k + 1], m = 26; if (b < 0 || a > W) continue; for (let i = 0; i < m; i++) { const u = i / (m - 1); X[i] = lerp(a, b, u); Y[i] = cy + Math.sin(u * Math.PI) * 9 + nz(u * 5 + k * 9) * 1.5; } const wd = 0.4 + 0.2 * (k + 1); burin(c, m, (i) => (k < q - 0.5 ? wd : 0.35) * (0.45 + 0.55 * Math.abs(Math.cos((i / (m - 1)) * Math.PI)))); }
      c.fill();
      words.forEach((w, k) => { const d = Math.abs(k + 0.5 - q); if (d > 1.7) return; c.globalAlpha = clamp(1.7 - d) * lerp(1, 0.75, clamp(d)); word(c, w, wx[k], cy, fs, d < 0.42 ? (k < 2 ? DIM : RED) : PALE, 'center', 5); });
      c.globalAlpha = 1;
      hoop(true);
      // The point still being wound on.
      const k = Math.min(T - 1, Math.floor(q)), f = q - k, h = at(f * TAU, (k + f) * step); for (const [r, o] of [[10, 0.1], [6.5, 0.24], [3 + grow * 1.6, 1]]) { c.globalAlpha = o; c.fillStyle = RED; c.beginPath(); dot(c, h[0], h[1], r); c.fill(); }
    },
  };
}

/* ---------- osteo: the lattice inside a thigh bone ---------- */

const BONE = [[-70, 52], [60, 66], [150, 76], [235, 87], [292, 92], [326, 88], [352, 92], [386, 98], [412, 88], [426, 66], [438, 38], [466, 17], [503, 13], [537, 31], [552, 65], [545, 101], [518, 124], [490, 132], [472, 144], [468, 162], [474, 184], [460, 207], [430, 217], [395, 211], [350, 197], [290, 183], [210, 168], [130, 155], [50, 145], [-70, 131]];
const SORE = [432, 122], REACH = 58;
function osteo(c) {
  let W, H, k, ox, still, live, dpr = 1;
  const outer = [], inner = [];
  const n = BONE.length;
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < 12; s++) {
    const [a, b, d, e] = [BONE[Math.max(0, i - 1)], BONE[i], BONE[i + 1], BONE[Math.min(n - 1, i + 2)]], u = s / 12;
    outer.push([0, 1].map((m) => 0.5 * (2 * b[m] + (d[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * u * u + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * u * u * u)));
  }
  const nor = outer.map((q, i) => { const a = outer[Math.max(0, i - 1)], b = outer[Math.min(outer.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const thick = outer.map((q, i) => { const x = q[0]; return (x < 300 ? 17 : lerp(17, 4.5, smooth(clamp((x - 300) / 130)))) + (i > 60 && i < 100 ? 4 * Math.max(0, 1 - Math.abs(x - 390) / 60) : 0) + nz(i * 0.23) * 0.9; });
  outer.forEach((q, i) => inner.push([q[0] + nor[i][0] * thick[i], q[1] + nor[i][1] * thick[i]]));
  const inside = (x, y) => { let on = false; for (let i = 0, j = inner.length - 1; i < inner.length; j = i++) { const a = inner[i], b = inner[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) on = !on; } return on; };
  // Lines of load: pressure from the hip runs down through the neck, tension arches over it.
  const guide = [], curve = (a, b, d) => { for (let i = 0; i <= 44; i++) { const u = i / 44, v = 1 - u; guide.push([v * v * a[0] + 2 * v * u * b[0] + u * u * d[0], v * v * a[1] + 2 * v * u * b[1] + u * u * d[1], 2 * v * (b[0] - a[0]) + 2 * u * (d[0] - b[0]), 2 * v * (b[1] - a[1]) + 2 * u * (d[1] - b[1])]); } };
  for (let i = 0; i < 8; i++) curve([322 + i * 11, 104 + i * 0.6], [430 + i * 3, 112 - i * 5], [550 - Math.abs(i - 3) * 2, 104 - i * 11]);
  for (let i = 0; i < 8; i++) curve([292 + i * 17, 178 + i * 4], [462 + i * 3, 176 - i * 4 + (i > 4 ? 6 : 0)], [452 + i * 12, 22 + Math.abs(i - 4) * 2]);
  return {
    resize(w, h, d) {
      W = w; H = h; dpr = d; k = h / 227; ox = w - 559 * k;
      const cv = layer(w, h, d); still = cv[0]; const s = cv[1]; s.translate(ox, 0); s.scale(k, k); live = [];
      const r = rng(5), a = w < 400 ? 6.3 : 5.1, pts = new Map(), key = (i, j) => i * 1000 + j;
      const node = (i, j) => {
        const id = key(i, j); if (pts.has(id)) return pts.get(id);
        // Vertices of a honeycomb, shaken a little and drawn towards the lines of load.
        const col = Math.floor(i / 2), x = 270 + col * a * 3 + (i & 1 ? a : 0) + (j & 1 ? a * 1.5 : 0), y = 6 + j * a * 0.866; let q = [x + (r() - 0.5) * a * 1.05, y + (r() - 0.5) * a * 1.05], b = null, bd = 1e9;
        for (const g of guide) { const e = (g[0] - q[0]) ** 2 + (g[1] - q[1]) ** 2; if (e < bd) { bd = e; b = g; } }
        bd = Math.sqrt(bd); const pull = 0.75 * Math.exp(-((bd / 5) ** 2)); q = [lerp(q[0], b[0], pull), lerp(q[1], b[1], pull)];
        const o = { x: q[0], y: q[1], g: b, d: bd, in: inside(q[0], q[1]) }; pts.set(id, o); return o;
      };
      const thin = new Path2D(), bold = new Path2D(), cols = Math.ceil(290 / (a * 3)), rows = Math.ceil(216 / (a * 0.866));
      const edge = (A, B) => {
        if (!A.in || !B.in) return; const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
        if (r() < clamp((348 - mx) / 85) * 0.97) return;
        const l = Math.hypot(B.x - A.x, B.y - A.y) || 1, al = Math.abs(((B.x - A.x) * A.g[2] + (B.y - A.y) * A.g[3]) / l / Math.hypot(A.g[2], A.g[3])), wd = 0.3 + 1.05 * al ** 3 * Math.exp(-((A.d / 7) ** 2)) + r() * 0.12, dist = Math.hypot((mx - SORE[0]) * 0.95, my - SORE[1]) / REACH;
        const e = [A.x, A.y, B.x, B.y, wd, dist, r()];
        if (dist < 1.02) live.push(e); else cut(wd > 0.72 ? bold : thin, e[0], e[1], e[2], e[3], wd * 1.35, wd * 0.8, wd * 1.35);
      };
      for (let i = 0; i < cols * 2; i++) for (let j = 0; j < rows; j++) {
        const A = node(i, j);
        if (!(i & 1)) edge(A, node(i + 1, j)); // flat side
        if (i & 1) { edge(A, node(j & 1 ? i + 1 : i - 1, j + 1)); } else { edge(A, node(j & 1 ? i + 1 : i - 1, j + 1)); }
      }
      s.fillStyle = INDIGO; s.fill(thin); s.fillStyle = DIM; s.fill(bold);
      // Marrow cavity: a few long quiet cuts.
      s.fillStyle = INDIGO; s.beginPath();
      for (let j = 0; j < 9; j++) { let m = 0; const x1 = 250 + nz(j * 4.4) * 60; for (let i = 0; i < 50; i++) { const x = -60 + ((x1 + 60) * i) / 49, v = (j + 1) / 10; X[m] = x; Y[m++] = lerp(77 + x * 0.115, 126 + x * 0.125, v) + nz(i * 0.3 + j * 7) * 1.4; } burin(s, m, (i) => 0.42 * Math.max(0, 0.4 + nz(i * 0.24 + j * 13)) * Math.min(1, (49 - i) / 14)); }
      s.fill();
      // Cortical shell: many cuts laid along the edge.
      for (let j = 0; j < 9; j++) { s.fillStyle = j < 2 ? PALE : j < 6 ? DIM : INDIGO; s.beginPath(); outer.forEach((q, i) => { const u = (j / 8) ** 0.9; X[i] = q[0] + nor[i][0] * thick[i] * u; Y[i] = q[1] + nor[i][1] * thick[i] * u; }); burin(s, outer.length, (i) => Math.max(0.12, (j ? 0.5 : 0.95) + 0.28 * nz(i * 0.33 + j * 21) + 0.2 * nor[i][1])); s.fill(); }
      s.fillStyle = DIM; s.beginPath(); outer.forEach((q, i) => { for (let m = 0; m < 2; m++) { const u = r() * 0.75, x = q[0] + nz(i + m * 77) * 4; if (thick[i] > 7) cut(s, x + nor[i][0] * thick[i] * u, q[1] + nor[i][1] * thick[i] * u, x + 2 + nor[i][0] * thick[i] * (u + 0.25), q[1] + nor[i][1] * thick[i] * (u + 0.25), 0.4, 0.3, 0.05); } }); s.fill();
      // Growth line across the head.
      s.fillStyle = PALE; s.beginPath(); for (let i = 0; i < 30; i++) { const u = i / 29; X[i] = lerp(446, 520, u) + Math.sin(u * Math.PI) * 13 - 2; Y[i] = lerp(40, 116, u) + nz(i * 0.7) * 1.6 - Math.sin(u * Math.PI) * 11; } burin(s, 30, (i) => 0.75 + 0.4 * nz(i * 0.8)); s.fill();
    },
    draw(p, t) {
      // The bone arrives in upright strips, shaft first.
      const reveal = lerp(0.5, 1.3, range(p, -0.02, 0.25, linear)), S = 40, sw = W / S;
      if (reveal >= 1.27) c.drawImage(still, 0, 0, still.width / dpr, still.height / dpr); else
      for (let i = 0; i < S; i++) { const al = clamp((reveal - i / S) / 0.26); if (al <= 0) break; c.globalAlpha = al; c.drawImage(still, i * sw * dpr, 0, sw * dpr, still.height, i * sw, 0, sw, H); }
      const x2 = (SORE[0] * k + ox) / W; c.save(); c.translate(ox, 0); c.scale(k, k); c.globalAlpha = clamp((reveal - x2) / 0.26);
      const loss = range(p, 0.12, 1, linear), A = [];
      c.fillStyle = DIM; c.beginPath();
      for (const e of live) {
        // Each strut has its own strength; the middle of the patch gives way first.
        const h = clamp(loss * 2.3 * (1.12 - e[5]) - e[6] * 0.75, 0, 1.6);
        if (h < 0.02) { cut(c, e[0], e[1], e[2], e[3], e[4] * 1.35, e[4] * 0.8, e[4] * 1.35); continue; }
        if (h < 0.55) { const w = e[4] * (1 - h * 1.4); A.push(e, w, h); continue; }
        const g = clamp((h - 0.55) / 0.95) * 0.19, w = e[4] * 0.75, sag = g * 2.5, mx = lerp(e[0], e[2], 0.5 - g), my = lerp(e[1], e[3], 0.5 - g) + sag, nx = lerp(e[0], e[2], 0.5 + g), ny = lerp(e[1], e[3], 0.5 + g) + sag;
        { cut(c, e[0], e[1], mx, my, w, w * 0.6, 0.06); cut(c, nx, ny, e[2], e[3], 0.06, w * 0.6, w); }
      }
      c.fill(); c.fillStyle = INDIGO; c.beginPath(); for (let i = 0; i < A.length; i += 3) { const e = A[i], w = Math.max(0.2, A[i + 1]); cut(c, e[0], e[1], e[2], e[3], w * 1.3, w * 0.55, w * 1.3); } c.fill();
      // Attention: red contours that close in on the place.
      c.globalAlpha = 1; c.fillStyle = RED; c.beginPath();
      const M = 7;
      for (let j = 0; j < M; j++) {
        const f = range(p, 0.1 + j * 0.095, 0.36 + j * 0.105); if (f <= 0) continue;
        const R = lerp(112, [66, 58, 53, 46, 41, 35, 31][j], f), m = 90, len = clamp(f * 1.5) * m, s0 = j * 9 + 20;
        let z = 0; for (let i = 0; i <= len; i++) { const a = ((i + s0) / m) * TAU, ca = Math.cos(a), sa = Math.sin(a), wob = 1 + 0.3 * nz(ca * 1.7 + 20 + j * 0.17) + 0.24 * nz(sa * 1.9 + 50.3 + j * 0.2) + 0.012 * Math.sin(t * 0.9 + a * 3 + j); X[z] = SORE[0] + ca * R * 1.1 * wob; Y[z++] = SORE[1] + sa * R * 0.86 * wob; }
        burin(c, z, (i) => f * (0.55 + j * 0.05 + 0.35 * Math.sin(((i + s0) / m) * TAU + 0.8)));
      }
      glow(c); c.fill(); c.restore();
    },
  };
}

/* ---------- finbert: headlines that pull on a line ---------- */

function finbert(c) {
  const text = ['Profits rise', 'Outlook cut', 'Rates on hold'], tilt = [-0.12, 0.14, 0], lift = [-0.05, 0.075, 0];
  const at = [0.02, 0.17, 0.32], tip = [0.13, 0.28, 0.43];
  let W, H, sx, sy, sw, sh, fs, n, path, cuts;
  return {
    resize(w, h) {
      const s = w < 400, z = w < 240; W = w; H = h; fs = z ? 11.5 : s ? 14 : 16; sw = z ? [74, 74, 84] : s ? [94, 94, 106] : [150, 150, 164]; sh = z ? 22 : s ? 27 : 40;
      sx = s ? (z ? [0.235, 0.5, 0.74] : [0.18, 0.5, 0.8]).map((v) => v * w) : [0.15, 0.46, 0.79].map((v) => v * w); sy = s ? [0.2, 0.37, 0.17].map((v) => v * h) : [0.22, 0.27, 0.2].map((v) => v * h);
      n = Math.round(w / (s ? 3 : 3.2));
      // Where the line ends up: up at the first headline, down at the second, then nowhere in particular.
      const key = [0, 0.02, -0.12, -0.2, -0.13, 0.05, 0.17, 0.1, 0.13, 0.03, 0.08, -0.03, 0.05, -0.01, 0.04]; path = [];
      for (let i = 0; i <= n; i++) { const u = (i / n) * 14, a = Math.min(13, Math.floor(u)); path.push(h * (lerp(key[a], key[a + 1], smooth(u - a)) + 0.028 * nz(i * 0.42 + 3) + 0.018 * nz(i * 0.95 + 70))); }
      cuts = text.map((_, k) => { const r = rng(40 + k), o = [], a = sw[k] / 2, b = sh / 2; for (let i = 0; i <= 9; i++) o.push([lerp(-a, a, i / 9), -b + (r() - 0.5) * 2.6]); for (let i = 1; i < 4; i++) o.push([a + (r() - 0.5) * 5, lerp(-b, b, i / 4)]); for (let i = 9; i >= 0; i--) o.push([lerp(-a, a, i / 9) + (r() - 0.5) * 2, b + (r() - 0.5) * 2.6]); for (let i = 3; i > 0; i--) o.push([-a + (r() - 0.5) * 5, lerp(-b, b, i / 4)]); return o; });
    },
    draw(p, t) {
      const s = W < 400, base = H * (s ? 0.72 : 0.66), tp = tip.map((a) => range(p, a, a + 0.16, back)), head = 0.16 + 0.73 * (1 - (1 - p) ** 1.55), m = Math.floor(head * n), z = [0.31, 0.63];
      const on = (u) => { const a = range(u, z[0] - 0.09, z[0] + 0.09), b = range(u, z[1] - 0.09, z[1] + 0.09); return lerp(lerp(tp[0], tp[1], a), Math.max(tp[2], range(p, 0.45, 0.6)), b); };
      const yy = (i) => base + path[i] * on(i / n) + Math.sin(t * 0.7 + i * 0.05) * 0.8;
      const ys = []; for (let i = 0; i <= m; i++) ys.push(yy(i));
      const hx = head * W, hy = yy(m);
      // Shade under the line, cut like the flank of a hill.
      for (let l = 0; l < 2; l++) {
        c.fillStyle = l ? INDIGO : DEEP; c.beginPath();
        for (let i = l; i <= m; i++) { const x = (i / n) * W, y = ys[i], sl = (ys[Math.min(m, i + 2)] - ys[Math.max(0, i - 2)]) / 10, room = H - 4 - y, len = room * (l ? clamp(0.34 + sl * 0.5 + 0.22 * nz(i * 0.37), 0.08, 0.95) : 0.8 + 0.2 * nz(i * 0.9 + 9)) * clamp((m - i) / 14 + 0.12); cut(c, x + l * 1.5, y + 2, x + l * 1.5 - len * 0.14, y + 2 + len, 0.7 + clamp(sl, -0.35, 0.5), 0.5, 0.08); }
        c.fill();
      }
      // Two echo lines and the line itself.
      for (let l = 2; l >= 0; l--) { c.fillStyle = l ? DIM : RED; c.beginPath(); let q = 0; for (let i = 0; i <= m - l * 3; i++) { X[q] = (i / n) * W; Y[q++] = ys[i] + l * 3.4; } burin(c, q, (i) => (l ? 0.35 : 1.25 + 0.55 * nz(i * 0.16)) * Math.min(1, (q - i) / 6 + 0.35)); if (!l) glow(c); c.fill(); }
      // Open end: loose dashes that do not agree.
      const loose = range(p, 0.5, 0.95); c.fillStyle = DIM; c.beginPath();
      for (let j = -2; j <= 2; j++) for (let i = 0; i < 7; i++) { const a = i / 7, b = a + 0.075; if (a > loose) break; const L = W - hx - (s ? 16 : 24), f = (u) => [hx + 5 + u * L, hy + j * H * 0.075 * u * u * 1.6 + nz(j * 9 + u * 5) * 3 * u], [A, B] = [f(a), f(b)]; cut(c, A[0], A[1], B[0], B[1], 0.55, 0.6, 0.2); }
      c.fill();
      c.fillStyle = RED; c.beginPath(); dot(c, hx, hy, 2.8); c.fill();
      const ask = range(p, 0.58, 0.74); if (ask > 0) { c.globalAlpha = ask; word(c, '?', W - 7, hy + 1 + Math.sin(t * 1.1) * 1.5, 16, PALE); c.globalAlpha = 1; }
      // Paper headlines on their strings.
      for (let k = 0; k < 3; k++) {
        const f = range(p, at[k] - 0.1, at[k] + 0.12), a = tp[k], x = lerp(W + sw[k], sx[k], f), y = sy[k] + lift[k] * H * a + Math.sin(t * 0.8 + k * 2) * 1.2, rot = tilt[k] * a + (1 - f) * 0.12 + Math.sin(t * 0.6 + k) * 0.008, cs = Math.cos(rot), sn = Math.sin(rot);
        if (f <= 0) continue;
        c.fillStyle = DIM; c.beginPath();
        for (const e of [-0.36, 0.36]) { const px = x + e * sw[k] * cs - (sh / 2 - 3) * sn, py = y + e * sw[k] * sn + (sh / 2 - 3) * cs, lx = clamp(x + e * sw[k] * 0.62, 2, W), i = Math.round((lx / W) * n); if (i <= m) cut(c, px, py, lx, ys[i], 0.5, 0.35, 0.6); }
        c.fill();
        c.save(); c.translate(x, y); c.rotate(rot);
        c.fillStyle = INK; c.beginPath(); cuts[k].forEach((q, i) => (i ? c.lineTo(q[0] * 1.02, q[1] * 1.12) : c.moveTo(q[0] * 1.02, q[1] * 1.12))); c.fill();
        c.fillStyle = PALE; c.beginPath(); cuts[k].forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.fill();
        // Small print above and below the headline, and a shaded lower edge.
        c.fillStyle = INDIGO; c.beginPath();
        const hw = sw[k] / 2;
        for (let i = 0; i < hw * 0.92; i++) { const X0 = -hw + 5 + i * 2.1; if (X0 > hw - 5) break; if (nz(i * 0.55 + k * 40) > -0.45) cut(c, X0, -sh / 2 + (s ? 3 : 4.5), X0 + 0.5, -sh / 2 + (s ? 5 : 8) + nz(i * 3.3) * 0.7, 0.45, 0.45, 0.3); if (!s && nz(i * 0.5 + k * 40 + 200) > -0.45) cut(c, X0, sh / 2 - 8, X0 + 0.5, sh / 2 - 4.5 + nz(i * 2.7) * 0.7, 0.45, 0.45, 0.3); }
        c.fill(); word(c, text[k], 0, s ? 2 : 0.5, fs, INK); c.restore();
      }
    },
  };
}

/* ---------- fakenews: a lens over two columns ---------- */

function fakenews(c) {
  let W, H, R, left, lk, words, spot, small;
  const Z = 1.32;
  // A made-up alphabet, cut small: strokes in units of half the letter height.
  const GL = [[[0, -1, 0, 1]], [[-0.6, 1, -0.6, -1], [-0.6, -0.5, 0, -1, 0.6, -0.5, 0.6, 1]], [[0, -1, 0.65, 0, 0, 1, -0.65, 0, 0, -1]], [[0.6, -0.8, -0.4, -0.9, 0.5, 0.6, -0.6, 0.9]], [[0, -2.1, 0, 1]],
    [[0.6, 0, -0.6, 0.1, 0, 1, 0.6, 0, 0, -1, -0.6, -0.7]], [[0.1, 0, -0.6, -0.9, -0.6, 0.9, 0.1, 0], [0.6, -2.1, 0.6, 1]], [[-0.6, -2, -0.6, 2], [-0.6, -0.4, 0.3, -1, 0.6, 0.1, -0.5, 0.9]], [[-0.6, -1, -0.6, 0.6, 0, 1, 0.6, 0.6], [0.6, -1, 0.6, 1]], [[0, -1.8, 0, 0.7, 0.5, 1], [-0.5, 0, 0.5, 0]]];
  // One word; bend curls its baseline and turns its letters.
  const ink = (g, w, x, y, bend, wob) => {
    const n = w.gl.length, h = 2.35 * w.k, sg = w.s > 0.5 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5, ox = x + u * w.w, oy = y + bend * (Math.sin(u * 5.2 + w.s * 6 + wob) * 4 * w.k + u * w.w * 0.2 * sg), r = bend * (0.9 * Math.cos(u * 5.2 + w.s * 6 + wob) + 0.2 * sg), cs = Math.cos(r) * h, sn = Math.sin(r) * h;
      for (const q of GL[w.gl[i]]) for (let j = 0; j < q.length; j += 2) { const X0 = ox + q[j] * cs - q[j + 1] * sn, Y0 = oy + q[j] * sn + q[j + 1] * cs; j ? g.lineTo(X0, Y0) : g.moveTo(X0, Y0); }
    }
  };
  return {
    resize(w, h, d) {
      W = w; H = h; small = w < 400; R = h * (small ? 0.33 : 0.36); words = [[], []]; const r = rng(77), cw = w * 0.47, lh = small ? 9.6 : 12.4, k0 = small ? 0.78 : 1;
      for (let col = 0; col < 2; col++) {
        let y = h * 0.09, row = 0;
        while (y < h - 5) {
          const big = row < 2, k = k0 * (big ? 2.05 : 1), gap = (big ? 7 : 4.6) * k0, end = row === 1 ? cw * 0.72 : row > 3 && !(col && row > 5 && row < 13) && r() < 0.13 ? cw * (0.4 + r() * 0.3) : cw, list = []; let x = 0;
          while (x < end - 6 * k) { let ww = (9 + r() * 26) * k; if (end - x - ww < 13 * k) ww = end - x; const n = Math.max(1, Math.round(ww / (4.7 * k))); list.push({ w: ww, x: x + ww / 2, y, k, s: r(), row, gl: Array.from({ length: n }, () => Math.floor(r() * 10)) }); x += ww + gap; }
          for (const q of list) q.x += col * (w - cw); list.forEach((q, i) => { q.to = (list[i ^ 1] || q).x; }); words[col].push(...list); y += big ? lh * 1.5 : lh; row++;
        }
      }
      const rows = words[1].at(-1).row; spot = { x: w - cw * 0.78, y: words[1].find((q) => q.row === Math.round(rows * 0.6)).y, rx: cw * 0.2, ry: lh * 1.75 };
      for (const q of words[1]) q.mark = Math.hypot((q.x - spot.x) / (spot.rx * 0.98), (q.y - spot.y) / (spot.ry * 0.85)) < 1;
      lk = d * Z; const L = layer(w * 0.485, h, lk); left = L[0]; const g = L[1]; g.lineCap = 'round';
      for (const big of [0, 1]) { g.strokeStyle = big ? PALE : DIM; g.lineWidth = big ? 1.7 * k0 : small ? 0.8 : 0.95; g.beginPath(); for (const q of words[0]) if (q.k > 1.2 === !!big) ink(g, q, q.x, q.y, 0, 0); g.stroke(); }
      const now = left; if (window.createImageBitmap) createImageBitmap(now).then((b) => { if (left === now) left = b; }, () => {}); // set the type while the page loads, not when it scrolls in
    },
    draw(p, t) {
      const lx = W * lerp(0.05, small ? 1.02 : 0.955, p), ly = H * 0.52 + Math.sin(p * 9) * H * 0.07 + Math.sin(t * 0.7) * 1.5, k0 = small ? 0.78 : 1;
      const state = (q) => { const u = (lx - q.x) / R, v = (ly - q.y) / R, under = smooth(clamp((0.96 - Math.hypot(u, v)) * 2.6)), past = smooth(clamp((u + 0.5) / 0.9)); return [Math.max(under, q.mark ? past * 0.85 : 0), q.mark ? Math.max(past, under) : under]; };
      const right = (near) => {
        const set = [[], [], []];
        for (const q of words[1]) { if (near && Math.hypot(q.x - lx, q.y - ly) > R + 34) continue; const [b, red] = state(q), f = b * (q.mark ? 1 : 0.8); set[red > 0.35 ? 2 : q.k > 1.2 ? 1 : 0].push(q, f); }
        set.forEach((s, i) => { for (const big of [0, 1]) { c.strokeStyle = i > 1 ? RED : big ? PALE : DIM; c.lineWidth = (big ? 1.7 * k0 : small ? 0.8 : 0.95) * (i > 1 ? 1.35 : 1); c.beginPath(); for (let j = 0; j < s.length; j += 2) { const q = s[j], f = s[j + 1]; if (q.k > 1.2 === !!big) ink(c, q, lerp(q.x, q.to, smooth(f)), q.y + Math.sin(f * Math.PI) * (q.x < q.to ? -7 : 7) * k0, f, t * 0.8 * f); } c.stroke(); } });
      };
      c.lineCap = 'round';
      // Both columns set themselves line by line at the start.
      const set = range(p, -0.25, 0.16, linear), wipe = () => { c.save(); c.beginPath(); c.rect(-20, -20, W + 40, 20 + H * set * 1.02); c.clip(); };
      wipe(); c.drawImage(left, 0, 0, left.width / lk, left.height / lk); right(false); c.restore();
      // Under the lens.
      c.save(); c.beginPath(); c.arc(lx, ly, R, 0, TAU); c.fillStyle = INK; c.fill(); c.clip(); c.translate(lx, ly); c.scale(Z, Z); c.translate(-lx, -ly);
      if (lx - R < W * 0.485) c.drawImage(left, 0, 0, left.width / lk, left.height / lk); right(true); c.restore();
      // The mark it leaves.
      const m = range(p, 0.66, 1, linear); if (m > 0) { const n = 100, z = Math.floor(n * m) + 1; for (let i = 0; i < z; i++) { const a = -2.3 + (i / n) * TAU * 1.42, g = 1.1 + (i / n) * 0.16 + nz(i * 0.09 + 5) * 0.07; X[i] = spot.x + Math.cos(a) * spot.rx * g * 1.05; Y[i] = spot.y + Math.sin(a) * spot.ry * g * 1.12; } c.save(); c.beginPath(); c.rect(-20, -20, W + 40, H + 40); c.arc(lx, ly, R, 0, TAU, true); c.clip(); c.fillStyle = RED; c.beginPath(); burin(c, z, (i) => (0.95 + 0.6 * nz(i * 0.12 + 40)) * Math.min(1, i / 8 + 0.2, (z - i) / 8 + 0.2)); glow(c); c.fill(); c.restore(); }
      // Rim: two rings and turned cuts between them, heavier away from the light.
      const rim = small ? 6 : 8.5, turn = p * 2.6 + t * 0.03, K = small ? 110 : 170;
      c.strokeStyle = INK; c.lineWidth = rim + 3; c.beginPath(); c.arc(lx, ly, R + rim / 2, 0, TAU); c.stroke();
      c.fillStyle = DIM; c.beginPath(); for (let i = 0; i < K; i++) { const a = (i / K) * TAU + turn, li = 0.5 + 0.5 * Math.cos(a - 0.8), a2 = a + 0.045; cut(c, lx + Math.cos(a) * (R + 1), ly + Math.sin(a) * (R + 1), lx + Math.cos(a2) * (R + rim * (0.45 + 0.5 * li)), ly + Math.sin(a2) * (R + rim * (0.45 + 0.5 * li)), 0.35 + li * 0.95, 0.3 + li * 0.7, 0.1); } c.fill();
      c.fillStyle = PALE; c.beginPath();
      for (const [q, b] of [[R, 0.75], [R + rim, 1.05]]) { for (let i = 0; i <= 90; i++) { const a = (i / 90) * TAU; X[i] = lx + Math.cos(a) * q; Y[i] = ly + Math.sin(a) * q; } burin(c, 91, (i) => b * (1 + 0.55 * Math.cos((i / 90) * TAU - 0.8))); }
      // Light on the glass.
      for (let j = 0; j < 3; j++) { for (let i = 0; i < 22; i++) { const a = 3.55 + j * 0.05 + (i / 21) * (0.95 - j * 0.24); X[i] = lx + Math.cos(a) * (R - 6 - j * 3.6); Y[i] = ly + Math.sin(a) * (R - 6 - j * 3.6); } burin(c, 22, (i) => 0.75 * Math.sin((i / 21) * Math.PI)); }
      c.fill();
    },
  };
}

/* ---------- hotel: six reviews find their place ---------- */

// The six test reviews of the demo: lane (0 urgent, 1 high, 2 normal), place in the lane, stars given.
const REVIEWS = [[2, 0, 5], [1, 0, 2], [0, 0, 4], [1, 1, 1], [2, 1, 3], [2, 2, 4]], LANES = [['Urgent', '4 hours'], ['High', '24 hours'], ['Normal', '72 hours']];
function hotel(c) {
  let W, H, cw, ch, x0, step, fs, small;
  const laneY = (k) => H * (0.17 + k * 0.33);
  const slip = (x, y, a, stars, hot, i) => {
    const l = -cw / 2, t = -ch / 2, col = hot > 0.5 ? RED : PALE; c.save(); c.translate(x, y); c.rotate(a);
    c.beginPath(); c.rect(l, t, cw, ch); c.fillStyle = INK; c.fill(); if (hot > 0.5) glow(c);
    c.fillStyle = col; c.beginPath(); const b = small ? 0.6 : 0.85;
    cut(c, l, t, -l, t, b, b * 1.5, b); cut(c, l, -t, -l, -t, b, b * 1.9, b); cut(c, l, t, l, -t, b, b * 1.4, b); cut(c, -l, t, -l, -t, b, b * 1.9, b);
    const m = cw * 0.11, r = Math.min(cw * 0.043, ch * 0.075); for (let k = 0; k < stars; k++) dot(c, l + m + r + k * r * 3.3, t + ch * 0.24, r); c.fill();
    c.strokeStyle = hot > 0.5 ? RED : DIM; c.lineWidth = 0.9; c.beginPath(); for (let k = stars; k < 5; k++) { const x1 = l + m + r + k * r * 3.3; c.moveTo(x1 + r * 0.85, t + ch * 0.24); c.arc(x1, t + ch * 0.24, r * 0.85, 0, TAU); } c.stroke();
    c.fillStyle = hot > 0.5 ? RED : DIM; c.beginPath(); for (let k = 0; k < 3; k++) { const y1 = t + ch * (0.49 + k * 0.17), n = 14, e = (cw - m * 2) * (k === 2 ? 0.45 + 0.3 * ((i * 0.37) % 1) : 1); for (let j = 0; j < n; j++) { X[j] = l + m + (j / (n - 1)) * e; Y[j] = y1 + nz(j * 1.3 + k * 9 + i * 31) * (small ? 0.7 : 1.2); } burin(c, n, (j) => (small ? 0.45 : 0.7) * Math.sin(Math.PI * clamp(0.08 + (j / n) * 0.9))); } c.fill(); c.restore();
  };
  return {
    resize(w, h) { W = w; H = h; small = w < 400; fs = small ? 12 : 17; x0 = small ? 62 : Math.max(96, w * 0.19); step = (w - x0) / 3; cw = step * 0.82; ch = h * 0.245; },
    draw(p, t) {
      LANES.forEach(([name, time], k) => {
        const y = laneY(k), on = range(p, 0.06 + k * 0.04, 0.24 + k * 0.04), col = k ? PALE : RED, n = 40, by = y + ch / 2 + H * 0.028; if (on < 0.01) return;
        c.globalAlpha = on; word(c, name, 0, y - fs * 0.6, fs, col, 'left'); word(c, time, 0, y + fs * 0.75, fs * (small ? 0.92 : 0.82), k ? DIM : RED, 'left');
        c.fillStyle = k ? DIM : RED; c.beginPath(); for (let i = 0; i < n; i++) { X[i] = (i / (n - 1)) * W * on; Y[i] = by + nz(i * 0.5 + k * 50) * 1.1; } burin(c, n, (i) => 0.75 * Math.sin(Math.PI * clamp(0.05 + (i / n) * 0.95))); c.fill(); c.globalAlpha = 1;
      });
      const px = W - cw * 0.62, py = H * 0.5;
      [5, 4, 3, 2, 1, 0].forEach((i) => { // the pile at the right, first review on top
        const [lane, at, stars] = REVIEWS[i], q = range(p, 0.14 + i * 0.04, 0.29 + i * 0.04), up = Math.sin(q * Math.PI), rest = 1 - q;
        slip(lerp(px - i * 2, x0 + step * at + cw / 2, q), lerp(py + i * 2.5, laneY(lane), q) - up * H * 0.05, (i % 2 ? 1 : -1) * (0.05 + i * 0.022) * rest + up * 0.16 + Math.sin(t * 0.8 + i * 1.9) * 0.012, stars, lane ? 0 : q, i);
      });
    },
  };
}

const KINDS = { hotel, diabetes, twitter, osteo, finbert, fakenews };
/** Is there a drawing for this project? */
export const has = (kind) => kind in KINDS;

export function mini(kind, el, api = {}) {
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'display:block;width:100%;height:100%'; el.append(cv);
  const c = cv.getContext('2d'), art = (KINDS[kind] || diabetes)(c, api); let W = 0, H = 0, d = 1;
  function resize() {
    const w = el.clientWidth, h = el.clientHeight, k = Math.min(devicePixelRatio || 1, 1.75); if (!w || !h || (w === W && h === H && k === d)) return;
    W = w; H = h; d = k; cv.width = Math.round(w * d); cv.height = Math.round(h * d); art.resize(w, h, d);
  }
  resize();
  return {
    resize,
    update(s) {
      if (!W) { resize(); if (!W) return; }
      c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.globalAlpha = 1;
      art.draw(clamp(s.p), api.still ? 0 : s.t || 0);
    },
  };
}
