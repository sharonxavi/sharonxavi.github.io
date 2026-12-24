import { rng, clamp, lerp, range, TAU, hex } from '../lib/util.js';
import { Plate, press, ink, spline } from './lungs.js';

const BLACK = ink(hex('#08070B')), FAINT = ink(hex('#B3161F')), MID = ink(hex('#7A0F17'));

export default function mount(el, api) {
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  const pr = press(el), G = {}; let W = 0, H = 0, K = 1, seeds = [], sprout = null, sig = '', live = new Plate(8192);

  /** Boxes of the words, in el's own space. offset* values ignore any entrance transform. */
  function words() {
    const small = W < 860, sc = el.closest('.scene'), nodes = sc ? [...sc.querySelectorAll('.seeds__title .ln > span, .seed > *')] : [];
    const at = (e) => { let x = 0, y = 0; for (let n = e; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return [x, y]; }, o = at(el);
    const B = nodes.map((e) => { const [x, y] = at(e), r = document.createRange(); r.selectNodeContents(e); const b = e.getBoundingClientRect(), t = r.getBoundingClientRect(), w = Math.min(e.offsetWidth || t.width, b.width ? Math.max(20, (t.right - b.left) * (e.offsetWidth / b.width || 1)) : 1e9); return [x - o[0], y - o[1], x - o[0] + w, y - o[1] + (e.offsetHeight || t.height)]; }).filter((b) => b[2] - b[0] > 4 && b[3] > b[1]);
    if (B.length) return B;
    const f = small ? [[.04, .12, .93, .22], [.04, .22, .78, .32], [.04, .7, .8, .82], [.04, .84, .8, .96]] : [[.03, .12, .74, .31], [.03, .31, .62, .5], [.03, .77, .36, .93], [.51, .77, .84, .93]];
    return f.map((b) => [b[0] * W, b[1] * H, b[2] * W, b[3] * H]);
  }

  function build(at) {
    const small = W < 860, r = rng(1204); K = small ? .72 : clamp(H / 900, .8, 1.3);
    // in the calm version the seeds lie in the gap between the heading and the names below it
    const n = api.still ? el.closest('.scene')?.querySelectorAll('.seeds__title .ln > span').length || 0 : 0, over = Math.max(...at.slice(0, n).map((b) => b[3])), under = Math.min(...at.slice(n).map((b) => b[1]));
    const sy = n && under > over ? lerp(over, under, .46) : H * (small ? .47 : .6);
    seeds = el.closest('.scene')?.querySelectorAll('.seed').length === 1 ? [[W * (small ? .5 : .46), sy]] : [[W * (small ? .27 : .24), sy], [W * (small ? .73 : .72), sy]];
    const pad = (small ? 9 : 15) * K, boxes = at.map(([a, b, c, d]) => [a - pad, b - pad * .6, c + pad, d + pad * .6]);
    // pebbles: only where there is no text, and not on a seed
    const peb = []; for (let i = 0; i < 700 && peb.length < (small ? 11 : 19); i++) { const x = r() * W, y = r() * H * .98, q = (6 + r() ** 2 * 17) * K; if (seeds.some((s) => Math.hypot(s[0] - x, (s[1] - y) * 1.4) < q + 62 * K) || boxes.some((b) => x > b[0] - q && x < b[2] + q && y > b[1] - q && y < b[3] + q) || peb.some((o) => Math.hypot(o[0] - x, o[1] - y) < o[2] + q + 46 * K)) continue; peb.push([x, y, q, r() * TAU, .7 + r() * .25]); }
    const sd0 = (x, y) => { let m = 1e9; for (const b of boxes) { const dx = Math.max(b[0] - x, x - b[2]), dy = Math.max(b[1] - y, y - b[3]), d = dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy); if (d < m) m = d; } for (const o of peb) { const d = Math.hypot(o[0] - x, o[1] - y) - o[2] - 4 * K; if (d < m) m = d; } return m; };
    const gs = 7, gx = Math.ceil(W / gs) + 16, gy = Math.ceil(H / gs) + 16, near = new Float32Array(gx * gy); for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) near[j * gx + i] = sd0((i - 7) * gs, (j - 7) * gs);
    const sd = (x, y) => { const u = clamp(x / gs + 7, 0, gx - 1.01), v = clamp(y / gs + 7, 0, gy - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * gx + i; return (near[k] * (1 - a) + near[k + 1] * a) * (1 - b) + (near[k + gx] * (1 - a) + near[k + gx + 1] * a) * b; };

    /* a map of distances to each exit, so the roots that get through know the way round */
    const cs = small ? 11 : 18, nx = Math.ceil(W / cs) + 4, ny = Math.ceil(H / cs) + 4, open = new Uint8Array(nx * ny), cx = (i) => (i - 1.5) * cs, cost = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const d = sd(cx(i), cx(j)); open[j * nx + i] = d > 0 ? 1 : 0; cost[j * nx + i] = d < cs * 1.6 ? 2 : 1; }
    const mapTo = (gx, gy) => {
      const D = new Float32Array(nx * ny).fill(1e9), at = (v, n) => clamp(Math.round(v / cs + 1.5), 0, n - 1); let q = [at(gy, ny) * nx + at(gx, nx)]; D[q[0]] = 0;
      while (q.length) { const nq = []; for (const c of q) { const i = c % nx, j = (c / nx) | 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const I = i + a, J = j + b; if ((!a && !b) || I < 0 || J < 0 || I >= nx || J >= ny) continue; const k = J * nx + I; if (!open[k]) continue; const d = D[c] + (a && b ? 1.414 : 1) * cost[k]; if (d < D[k] - .01) { D[k] = d; nq.push(k); } } } q = nq; }
      return (x, y) => { const i = at(x, nx), j = at(y, ny); let bx = 0, by = 0, here = Math.min(D[j * nx + i], 1e6); for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= nx || J >= ny) continue; const d = D[J * nx + I]; if (d < 1e8) { const g = here - d; if (g > 0) { bx += a * g; by += b * g; } } } const l = Math.hypot(bx, by); return l ? [bx / l, by / l] : null; };
    };

    /* growth. A root is a list of points with the moment each was reached */
    const roots = [], step = 5 * K; let kind = 0;
    const walk = (o) => { // o: x y a t speed len width goal blind
      const P = [[o.x, o.y, o.t]]; let { x, y, a, t } = o, hit = false; const w = r() * 9, f = .012 + r() * .016;
      for (let s = 0; s < o.len; s += step) {
        const d = sd(x, y); if (o.stop && o.goal && Math.hypot(o.stop[0] - x, o.stop[1] - y) < 64 * K) { o.aim = Math.atan2(o.stop[1] - y, o.stop[0] - x); o.goal = null; } let want = o.goal?.(x, y); let ta = want ? Math.atan2(want[1], want[0]) : (o.aim ?? a); const near2 = o.end && Math.hypot(o.end[0] - x, o.end[1] - y) < 80 * K; if (near2) ta = Math.atan2(o.end[1] - y, o.end[0] - x);
        if (!near2) ta += (Math.sin(s * f + w) * .55 + Math.sin(s * f * 2.7 + w * 2) * .3) * (d < 16 * K && !o.blind ? .3 : 1);
        if (!o.blind && d < 22 * K) { const e = 3, gx = sd(x + e, y) - sd(x - e, y), gy = sd(x, y + e) - sd(x, y - e), g = Math.atan2(gy, gx), side = Math.sin(ta - g) >= 0 ? 1 : -1; if (Math.cos(ta - g) < .15) ta = g + side * (d < 9 * K ? 1.1 : 1.45); }
        let da = Math.atan2(Math.sin(ta - a), Math.cos(ta - a)); a += near2 ? clamp(da, -.6, .6) : clamp(da, -.34, .34) * (o.blind ? .5 : .75);
        const X = x + Math.cos(a) * step, Y = y + Math.sin(a) * step, dn = sd(X, Y);
        if (dn < (o.blind ? -1 : 1.5) && s > step * 2) { hit = true; if (o.blind) break; a += (r() < .5 ? 1 : -1) * 1.2; if (P.stuck = (P.stuck || 0) + 1, P.stuck > 14) break; continue; }
        x = X; y = Y; t += step / o.v * (.8 + r() * .4); P.push([x, y, t]);
        if (o.end && Math.hypot(x - o.end[0], y - o.end[1]) < step * 1.6) { P.push([o.end[0], o.end[1], t + step / o.v]); break; }
        if (x < -30 || x > W + 30 || y < -30 || y > H + 30) break;
      }
      const R = { P, w: o.w, w1: o.w1 ?? .5, hit, lvl: o.lvl || 0, id: kind++ }; roots.push(R); return R;
    };
    const branchOff = (R, lvl, every, len) => { const n = R.P.length; for (let i = 5 + ((r() * every) | 0); i < n - 6; i += Math.round(every * (.6 + r() * .9))) { const [x, y, t] = R.P[i], b = R.P[i + 1], a = Math.atan2(b[1] - y, b[0] - x), sgn = r() < .5 ? -1 : 1, q = 1 - i / n; if (sd(x, y) < 6 * K) continue; const c = walk({ x, y, a: a + sgn * (.7 + r() * .5), aim: a + sgn * (.5 + r() * .7), t: t + .012 + r() * .03 + (r() < .4 ? r() * .4 : 0), v: R.v * .55, len: len * (.35 + r() * .9) * (.6 + q * .6), w: Math.max(.7, lerp(R.w, R.w1, i / n) * .5), w1: .25, lvl }); c.v = R.v * .55; if (lvl < 2) branchOff(c, lvl + 1, 9, len * .4); } };

    const M = 12, exits = small
      ? [[[-20, .4], [-20, .56], [-20, .66], [.12, 1.03], [.3, 1.03], [-20, .06], [.35, -.03]], [[1.05, .38], [1.05, .5], [1.05, .62], [1.05, .8], [.9, 1.03], [1.05, .1], [.7, -.03]]]
      : [[[-20, .52], [-20, .6], [-20, .7], [.2, 1.03], [.42, 1.03], [.47, 1.03], [-20, .74]], [[1.03, .55], [1.03, .66], [1.03, .78], [.92, 1.03], [1.03, .3], [.88, -.03], [.49, 1.03], [1.03, .1]]];
    seeds.forEach(([sx, sy2], k) => {
      const ex = (seeds.length > 1 ? exits[k] : exits[0].flatMap((e, i) => [e, exits[1][i % exits[1].length]])).map(([x, y]) => [x < -5 ? -26 : x * W, y * H]); const span = small ? W * 1.1 : W * .62;
      for (let i = 0; i < M; i++) {
        const E = ex[i % ex.length], goal = mapToOnce(E), a0 = Math.atan2(E[1] - sy2, E[0] - sx), base = lerp(-.25, Math.PI + .25, (i + .5) / M) + (r() - .5) * .2, st = i < ex.length ? Math.atan2(Math.sin(a0) * .8 + .5, Math.cos(a0) * 1.2) : base;
        let x = sx + Math.cos(st) * 17 * K, y = sy2 + 7 * K + Math.sin(st) * 9 * K, a = st, t = .095 + r() * .05 + (i / M) * .09, v = span / (.6 + r() * .2), w = (i < ex.length ? 4.6 - i * .3 : 2.1) * K * (small ? .9 : 1) * (.85 + r() * .3), tries = i < ex.length ? 1 + ((r() * 2.4) | 0) : 2; let from = null;
        // feel forwards, hit something, go back a little way and turn
        for (let q = 0; q < tries; q++) {
          const aim = q ? a : st + (r() - .5) * .5, R = walk({ x, y, a, aim, t, v, len: (small ? 190 : 330) * (.6 + r() * .7), w: q ? w * .72 : w, w1: 1.1 * K, blind: true }); R.v = v; R.dead = true; branchOff(R, 1, small ? 12 : 11, (small ? 48 : 92) * K);
          const n = R.P.length, back = Math.min(n - 2, Math.max(2, Math.round(n * (.35 + r() * .3)))), B = R.P[back], C = R.P[back + 1] || B; from = R; t = R.P[n - 1][2] + .025; x = B[0]; y = B[1];
          const g = goal(x, y), ga = g ? Math.atan2(g[1], g[0]) : a, da = Math.atan2(C[1] - B[1], C[0] - B[0]), turn = Math.sign(Math.sin(ga - da)) || 1; a = da + turn * (.6 + r() * .5); w = lerp(w, w * .5, back / n) * .95; if (t > .76) break;
        }
        if (i < ex.length && t < .8) { const R = walk({ x, y, a, t, v: v * 1.15, len: 2600, w, w1: .8 * K, goal, stop: E }); R.v = v; R.main = true; branchOff(R, 1, small ? 13 : 12, (small ? 40 : 84) * K); }
      }
    });
    function mapToOnce(E) { return mapTo(clamp(E[0], -cs, W + cs), clamp(E[1], -cs, H + cs)); }
    // the two systems meet between the seeds
    const [A, B = A] = seeds, mx = (A[0] + B[0]) / 2, my = small ? H * .56 : H * .645; 
    if (seeds.length > 1 && sd(mx, my) > 8) { const gm = mapTo(mx, my); for (const k of [0, 1]) { const s = seeds[k], d = k ? -1 : 1, L = Math.abs(mx - s[0]); for (const [q, w] of [[0, 4.2], [1, 2.2]]) { const R = walk({ x: s[0] + d * 14 * K, y: s[1] + (8 + q * 4) * K, a: d > 0 ? .5 + q * .5 : Math.PI - .5 - q * .5, t: .6 + q * .03, v: L / (.225 - q * .02), len: L * 1.7, w: w * K, w1: 2.1 * K - q, goal: gm, end: [mx + d * (q ? 24 : 46) * K, my] }); for (const p of R.P) { const z = clamp(1 - Math.abs(p[0] - mx) / (120 * K)), e = z * z * (3 - 2 * z); p[1] = lerp(p[1], my + Math.sin((p[0] - mx) / (15 * K) + k * Math.PI) * (3 + q * 3) * K, Math.min(1, e * 1.5)); } const T = R.P.at(-1)[2], t0 = R.P[0][2], T1 = .86 + q * .03; R.P.forEach((p) => { p[2] = lerp(t0, T1, (p[2] - t0) / (T - t0 || 1)); }); R.v = L / .22; R.main = true; R.join = true; branchOff(R, 1, 12, 60 * K); } } }

    /* ink it */
    const body = new Plate(40000), gleam = new Plate(20000), hair = new Plate(30000), blunt = new Plate(3000), soil = new Plate(9000); let seenEnd = 0;
    for (const R of roots) seenEnd = Math.max(seenEnd, R.P.at(-1)[2]);
    const late = (t) => (t <= .66 ? t : .66 + .32 * (1 - Math.exp(-(t - .66) / .32)));
    for (const R of roots) {
      const P = R.P, n = P.length; if (n < 4) continue; const T = P.map((p) => (R.join ? p[2] : late(p[2]))), end = T[n - 1], blind = R.dead && R.hit;
      // a root that met something lets go of its last stretch
      const keep = blind ? n - 1 - Math.min(Math.round(17 * K / step) + 2, n >> 2) : n, gone = (i) => (i <= keep || !blind ? 9 : end + .02 + (n - 1 - i) / Math.max(1, n - keep) * .05);
      const wid = (i) => { const u = i / (n - 1); return lerp(R.w, R.w1, u ** .75) * (.86 + .14 * Math.sin(i * .9 + R.id) + .08 * Math.sin(i * 2.3)) * (blind ? 1 : Math.min(1, (n - 1 - i) / 5 + .12)); };
      P.forEach((p, i) => body.to(p[0], p[1], Math.max(wid(i), .35) * (R.lvl === 2 ? .8 : 1), T[i], R.lvl === 2 ? MID : BLACK, gone(i))); body.lift();
      const N = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
      // light on the upper side of the thick ones, cut out of the black
      if (R.w > 2) {
        for (const o of [-.46, .02, .4]) { let on = 0; for (let i = 1; i < n - 2; i++) { const w = wid(i), [a, b] = N(i), s = b < 0 ? 1 : -1; if (w > (o < 0 ? 1.5 : 2.6) && Math.sin(i * (.7 + o) + R.id * 2 + o * 9) > (o < 0 ? -.75 : .15)) { gleam.to(P[i][0] + a * s * -o * w, P[i][1] + b * s * -o * w, (o < 0 ? .13 : .085) * w, T[i] + .004, BLACK, gone(i)); on = 1; } else if (on) { gleam.lift(); on = 0; } } gleam.lift(); }
        for (let i = 2; i < n - 2; i++) if (wid(i) > 2.2 * K && r() < .5) { const [a, b] = N(i), w = wid(i), c = P[i + 1]; gleam.to(P[i][0] + a * w * .8, P[i][1] + b * w * .8, .3, T[i] + .006, BLACK, gone(i)); gleam.to((P[i][0] + c[0]) / 2, (P[i][1] + c[1]) / 2, .42, T[i] + .006, BLACK, gone(i)); gleam.to(c[0] - a * w * .7, c[1] - b * w * .7, .2, T[i] + .006, BLACK, gone(i)); gleam.lift(); }
      }
      // root hairs
      if (R.lvl < 2) for (let i = 4; i < n - 2; i++) for (let k = 0; k < 2; k++) if (r() < (R.lvl ? .5 : .62)) { const [a, b] = N(i), s = k ? 1 : -1, l = (3 + r() * 9) * K, x = P[i][0], y = P[i][1], fx = P[i + 1][0] - x, fy = P[i + 1][1] - y, c = r() < .45 ? BLACK : FAINT, t = T[i] + .014, w = wid(i), x2 = x + s * a * (w + l) + fx * .7, y2 = y + s * b * (w + l) + fy * .7; if (sd(x2, y2) < 1) continue; const g = Math.min(gone(i), 9); hair.to(x + s * a * w * .8, y + s * b * w * .8, .42, t, c, g); hair.to(x + s * a * (w + l * .5) + fx * .1, y + s * b * (w + l * .5) + fy * .1, .34, t + .008, c, g); hair.to(x2, y2, .12, t + .018, c, g); hair.lift(); }
      // blunt tip and the dent it left on the obstacle
      if (blind) {
        const e = P[keep], [a, b] = N(keep), dx = b, dy = -a, t = end + .065, q = Math.max(wid(keep), 1.3) * 1.45;
        for (let k = -4; k <= 4; k++) { const u = k / 4; body.to(e[0] + dx * u * q * .95, e[1] + dy * u * q * .95, q * Math.sqrt(1.02 - u * u), t + Math.abs(u) * .004, BLACK); } body.lift();
        const z = P[n - 1], c = P[n - 2], fx = z[0] - c[0], fy = z[1] - c[1], l = Math.hypot(fx, fy) || 1, ux = fx / l, uy = fy / l; for (let m = 0; m < 3; m++) { const q2 = (4 + m * 3.6) * K; for (let k = -5; k <= 5; k++) { const th = k / 5 * (1 - m * .12); blunt.to(z[0] - ux * (6 - m * 3.2) * K + (ux * Math.cos(th) - uy * Math.sin(th)) * q2, z[1] - uy * (6 - m * 3.2) * K + (uy * Math.cos(th) + ux * Math.sin(th)) * q2, .55 * (1 - Math.abs(k) / 6), end + m * .008, m ? FAINT : BLACK); } blunt.lift(); }
      }
    }
    // pebbles: outline, contour hatching on the shaded side
    peb.forEach(([x, y, q, a, f], pi) => {
      const pt = (th, k) => { const e = q * k * (1 + .07 * Math.sin(th * 3 + a * 5) + .05 * Math.sin(th * 2 + a)), X = Math.cos(th) * e, Y = Math.sin(th) * e * f, c = Math.cos(a * .3), s = Math.sin(a * .3); return [x + X * c - Y * s, y + X * s + Y * c]; }, t = .0 + (pi % 7) * .012;
      for (let i = 0; i <= 40; i++) { const th = i / 40 * TAU + a, [X, Y] = pt(th, 1); soil.to(X, Y, (.7 + .75 * clamp(Math.sin(th) * .8 + Math.cos(th) * .4 + .2)) * Math.max(.75, K), t - .03 + i / 40 * .07, BLACK); } soil.lift();
      const rows = Math.max(3, Math.round(q / 1.7)); for (let j = 1; j < rows; j++) { const k = 1 - j / rows * .86, sp = 1.75 - 1.1 * (j / rows); for (let i = 0; i <= 16; i++) { const th = .85 + (i / 16 - .5) * 2 * sp, [X, Y] = pt(th, k); soil.to(X, Y, .85 * Math.sin(i / 16 * Math.PI) * (1 - j / rows * .5) * Math.max(.75, K), t + .02 + j / rows * .05, j > rows * .7 ? MID : BLACK); } soil.lift(); }
    });
    // specks and short burin strokes of soil, denser under the seeds
    for (let i = 0; i < (small ? 260 : 620); i++) { const s = seeds[i % seeds.length], x = i % 3 ? s[0] + (r() + r() + r() - 1.5) * W * .42 : r() * W, y = i % 3 ? s[1] + 30 * K + (r() + r() - .8) * H * .16 : r() * H; if (sd(x, y) < 3) continue; const l = (1 + r() * 5) * K, t = .0 + r() * .3, a = (r() - .5) * .7; soil.to(x - Math.cos(a) * l, y - Math.sin(a) * l, .15, t, FAINT); soil.to(x, y, .35 + r() * .6, t + .006, FAINT); soil.to(x + Math.cos(a) * l, y + Math.sin(a) * l, .15, t + .012, FAINT); soil.lift(); }
    G.body = pr.load(body, G.body); G.gleam = pr.load(gleam, G.gleam); G.hair = pr.load(hair, G.hair); G.blunt = pr.load(blunt, G.blunt); G.soil = pr.load(soil, G.soil);
    husk();
    for (const s of seeds) { let y = s[1] - 20 * K, room = 0; while (room < H * .24 && y > 0 && !boxes.some((b) => s[0] > b[0] - 34 * K && s[0] < b[2] + 34 * K && y > b[1] && y < b[3])) { y -= 3; room += 3; } s[2] = clamp(room, 46 * K, H * .2); }
  }

  /* a seed in two halves, engraved around its form; the left edge of the right half is the crack */
  const SW = 35, SH = 25, crack = (v) => (Math.sin(v * 9 + .6) * .9 + Math.sin(v * 21) * .55) * 1.9 * (1 - v * v * .6);
  function husk() {
    for (const side of [-1, 1]) {
      const pl = new Plate(4000), cut = new Plate(600), half = (v) => SW * Math.sqrt(Math.max(0, 1 - v * v)) * (1 + (side < 0 ? .06 : -.05) * v), X = (u, v) => lerp(crack(v), side * half(v), u) * K, Y = (u, v) => (v * SH + (1 - u * u) * 0 + (side < 0 ? -1.5 : 1) * u * u * (1 - v * v)) * K;
      // clear paper under the husk, so roots start from behind it
      for (let j = 0; j <= 24; j++) { const v = j / 12 - 1, a = X(0, v), b = X(1, v); cut.to((a + b) / 2, v * SH * K, 0, 0, BLACK); } cut.q.length = 0;
      for (let j = 0; j <= 26; j++) { const v = -1 + (j + .5) / 13.5; cut.to(X(0, v), Y(0, v), 1.35 * K, 0, BLACK); cut.to(X(.5, v), Y(.5, v), 1.35 * K, 0, BLACK); cut.to(X(1, v), Y(1, v), 1.35 * K, 0, BLACK); cut.lift(); }
      for (let i = 0; i <= 40; i++) { const v = i / 20 - 1; pl.to(X(1, v), Y(1, v), (1.5 + .8 * clamp(v + .3) + (side > 0 ? .5 : 0)) * K, 0, BLACK); } pl.lift();
      for (let i = 0; i <= 40; i++) { const v = i / 20 - 1; pl.to(X(0, v), Y(0, v), 1.35 * K * Math.min(1, (1 - Math.abs(v)) * 6 + .3), .075 + i / 40 * .035, BLACK); } pl.lift();
      const m = 15; for (let q = 1; q < m; q++) { const u = q / m; for (let i = 0; i <= 30; i++) { const v = (i / 15 - 1) * .97, nx = side * u, lit = clamp(.5 - nx * .42 - v * .55 + .12 * Math.sin(v * 13 + q * 2)), w = lerp(1.35, .22, lit ** .8) * K; pl.to(X(u, v), Y(u, v), w * Math.min(1, (1 - Math.abs(v)) * 5 + .15), 0, BLACK); } pl.lift(); }
      for (let q = 0; q < 16; q++) { const v = .05 + q / 16 * .85; for (let i = 0; i <= 10; i++) { const u = lerp(side > 0 ? .3 : .12, .97, i / 10); pl.to(X(u, v), Y(u, v) + Math.sin(u * 3) * 1.3 * K, .55 * K * Math.sin(i / 10 * Math.PI) ** .5, 0, BLACK); } pl.lift(); }
      // the down that hibiscus seeds wear along the back
      for (let q = 0; q < 42; q++) { const v = -.93 + q / 41 * 1.75, a = Math.atan2(v * SH, side * half(v)), l = (3.5 + 3 * Math.abs(Math.sin(q * 7.7))) * K; pl.to(X(1, v), Y(1, v), .6 * K, 0, BLACK); pl.to(X(1, v) + Math.cos(a - .3) * l * .6, Y(1, v) + Math.sin(a - .3) * l * .6, .42 * K, 0, BLACK); pl.to(X(1, v) + Math.cos(a) * l, Y(1, v) + Math.sin(a) * l, .1, 0, BLACK); pl.lift(); }
      const k = side < 0 ? 'l' : 'r'; G['seed' + k] = pr.load(pl, G['seed' + k]); G['cut' + k] = pr.load(cut, G['cut' + k]);
    }
  }

  /* sprout: a hooked stem that straightens as it climbs, with two seed leaves */
  function shoot(pl, cutp, s, p, t, k) {
    const g = clamp((p - .745 - k * .012) / .275), g2 = g * (2 - g) * .55 + g * .45; if (g <= 0) return;
    const L = s[2] * 1.02 * g2, n = 26, dir = k ? -1 : 1, hook = lerp(2.9, .75, range(g, .25, 1.05)), sw = Math.sin(t * .8 + k * 2) * .035 * g; let x = s[0], y = s[1] - 6 * K, a = -Math.PI / 2 - dir * .12; const P = [[x, y, a]];
    for (let i = 1; i <= n; i++) { const u = i / n; a = -Math.PI / 2 - dir * .16 * Math.cos(u * 3) + dir * hook * Math.max(0, (u - .52) / .48) ** 1.6 + sw * u; x += Math.cos(a) * L / n; y += Math.sin(a) * L / n; P.push([x, y, a]); }
    const wd = (u) => lerp(4.6, 2.9, u) * K * Math.min(1, .35 + g * 1.6);
    P.forEach((q, i) => cutp.to(q[0], q[1], wd(i / n) + 1.6 * K, 0, BLACK)); cutp.lift();
    for (const o of [-1, -.35, .15, .5, .78, 1]) { P.forEach((q, i) => { const w = wd(i / n), e = o * dir; pl.to(q[0] - Math.sin(q[2]) * e * w, q[1] + Math.cos(q[2]) * e * w, (o === -1 ? .7 : o > .7 ? 1.15 : .4 + o * .5) * K * (.8 + .2 * Math.sin(i * 1.3 + o * 4)), 0, BLACK); }); pl.lift(); }
    // leaves: pressed together at first, then apart
    const [hx, hy, ha] = P[n], open = range(g, .3, 1.08), len = lerp(15, 50, range(g, .05, 1.1)) * K * clamp(s[2] / (110 * K), .72, 1.1), wide = lerp(.18, .36, open);
    for (const q of [1, -1]) {
      const base = ha + q * lerp(.12, 1.25, open) + sw, curl = -q * lerp(-.2, .55, open), ax = [], m = 18; let cx = hx, cy = hy, ca = base; for (let i = 0; i <= m; i++) { ax.push([cx, cy, ca]); ca += curl / m; cx += Math.cos(ca) * len / m; cy += Math.sin(ca) * len / m; }
      const W2 = (u) => len * wide * 2.02 * Math.max(0, u) ** .62 * Math.max(0, 1 - u) ** .5 + (u < .2 ? .7 : 0), at = (u, v) => { const f = u * m, i = Math.min(m - 1, f | 0), z = f - i, A = ax[i], B = ax[i + 1], h = lerp(A[2], B[2], z), w = W2(u) * v; return [lerp(A[0], B[0], z) - Math.sin(h) * w, lerp(A[1], B[1], z) + Math.cos(h) * w]; };
      for (let i = 0; i <= 14; i++) { const e = at(i / 14, 0); cutp.to(e[0], e[1], W2(i / 14) + 1.4 * K, 0, BLACK); } cutp.lift();
      for (const v of [-1, 1]) { for (let i = 0; i <= 22; i++) { const u = 1 - (1 - i / 22) ** 1.8, e = at(u, v); pl.to(e[0], e[1], (v * q > 0 ? 1.5 : .95) * K * (.75 + .25 * Math.sin(u * 8)), 0, BLACK); } pl.lift(); }
      for (let i = 0; i <= 16; i++) { const u = i / 16 * .95, e = at(u, 0); pl.to(e[0], e[1], (1.25 - u) * K, 0, BLACK); } pl.lift();
      for (let j = 1; j < 17; j++) for (const v of [-1, 1]) { const u0 = j / 17 * .9, dark = v * q > 0; for (let i = 0; i <= 5; i++) { const z = i / 5, e = at(Math.min(.99, u0 + z * .12), v * z * .97); pl.to(e[0], e[1], (dark ? .8 : .42) * K * (1.05 - z * .7), 0, BLACK); } pl.lift(); if (dark) { for (let i = 0; i <= 3; i++) { const z = .35 + i / 3 * .62, e = at(Math.min(.99, u0 + .028 + z * .12), v * z); pl.to(e[0], e[1], .5 * K * z, 0, BLACK); } pl.lift(); } }
    }
  }

  const cutS = new Plate(1024); let cutG = null;
  function update(s) {
    if (!W) resize(); if (!pr.ok || !W) return;
    const { p } = s, t = api.still ? 0 : s.t; pr.clear();
    const lean = clamp(s.vel || 0, -160, 160) * .00012;
    pr.print(G.soil, p + .03, { taper: .01 }); pr.print(G.hair, p, { taper: .012 }); pr.print(G.body, p, { taper: .016 }); pr.print(G.gleam, p, { cut: true, taper: .012 }); pr.print(G.blunt, p, { taper: .008 });
    live.clear(); cutS.clear();
    seeds.forEach((q, k) => {
      const fall = 1 - range(p, 0, .055, (x) => 1 - (1 - x) ** 2), rock = Math.sin(p * 62) * .1 * (1 - range(p, .03, .1)), open = range(p, .075, .15) * .17 + range(p, .72, .86) * .2, dir = k ? -1 : 1;
      for (const [n, d] of [['l', -1], ['r', 1]]) {
        const a = -d * -open * .9 + rock - fall * .8 * dir + dir * .12 + lean, c = Math.cos(a), z = Math.sin(a), px = 0, py = SH * .9 * K, X = q[0] + d * open * 15 * K, Y = q[1] - fall * 42 * K, T = [c, z, X + px - (c * px - z * py), Y + py - (z * px + c * py)];
        q[n] = T;
      }
    });
    seeds.forEach((q, k) => { for (const n of ['l', 'r']) pr.print(G['cut' + n], 9, { T: q[n], cut: true }); shoot(live, cutS, q, p, t, k); });
    if (cutS.i) { cutG = pr.load(cutS, cutG); sprout = pr.load(live, sprout); pr.print(cutG, 1, { cut: true }); pr.print(sprout, 1); }
    seeds.forEach((q) => { for (const n of ['l', 'r']) { if (cutS.i) pr.print(G['cut' + n], 9, { T: q[n], cut: true }); pr.print(G['seed' + n], p + .02, { T: q[n], taper: .001 }); } });
  }
  // text can move after the first layout, so the boxes are compared too
  function resize() { const w = el.clientWidth, h = el.clientHeight; if (!w || !h || !pr.ok) return; const same = w === W && h === H; W = w; H = h; const at = words(), key = at.flat().map(Math.round).join(); if (same && key === sig) return; sig = key; if (!same) pr.size(w, h); build(at); }
  pr.onlost = () => { for (const k in G) delete G[k]; cutG = sprout = null; W = 0; sig = ''; resize(); };
  return { update, resize };
}
