import * as THREE from 'three';
import { $, $$, clamp, lerp, damp, range, pulse, outExpo, inOut, back, linear, INK, RED } from '../lib/util.js';
import { fit } from '../lib/type.js';
import { plate, petal, needle, put, fade } from '../lib/engrave.js';
import { flower, aim } from '../flower/parts.js';
import { turns } from '../lib/turns.js';
import { detectiveResults } from '../content.js';
import data from '../data/detective-case.json';

const T = [0, 0.115, 0.31, 0.6, 0.79, 1.0001], PALE = '#D8D8FB'; // the agent, the question, the suspects, the cause, the test
const V = data.days.map((d) => d[1]), N = V.length, MAX = Math.max(...V), idx = (day) => data.days.findIndex((d) => d[0] === day), TUE = [...data.before, data.day].map(idx), DAY = idx(data.day), name = (i, o) => new Date(data.days[i][0]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC', ...o });
const SCORE = detectiveResults.map((r) => r[0]), GOES = [0, 0, 2, 2, 1]; // which result each of the five Tuesdays turns into

/** A stalk cut in lines. Its top is flat, so its height can be read. cut: how far it has split into `n` pieces. */
function stalk(c, x, y, h, w, sway, ink, line, n = 0, cut = 0) {
  if (h < 1 || w < 0.4) return; const X = (u, v) => x + v * w * 0.5 * (1.06 - 0.12 * u) + sway * u * u; c.fillStyle = ink; c.beginPath(); for (let i = 0; i <= 6; i++) c[i ? 'lineTo' : 'moveTo'](X(i / 6, -1), y - (h * i) / 6); for (let i = 6; i >= 0; i--) c.lineTo(X(i / 6, 1), y - (h * i) / 6); c.closePath(); c.fill();
  if (w > 7) { const k = w > 40 ? 5 : w > 20 ? 3 : 1; c.fillStyle = line; c.beginPath(); for (let i = 0; i < k; i++) { const v = (i + 1) / (k + 1) * 2 - 1; needle(c, X(0.4, v), y - h * 0.02, y - h * (0.93 - 0.16 * ((i * 7) % 3)), clamp(w * 0.028, 0.5, 1.5)); } c.fill(); }
  if (cut > 0.01) { c.fillStyle = RED; for (let i = 1; i < n; i++) c.fillRect(x - w, y - (h * i) / n - 1.5 * cut, w * 2, 3 * cut); }
}

/** One practice case of the data detective: 33 days of real sales, one missing order, and the results of the final test. */
export default function detective(el, api) {
  const S = api.stage, title = $('.det__title', el), big = $('[aria-hidden]', title), L = $$('.l', big), turn = turns(el, T), sus = $$('.suspects li', el).map((li) => ({ li, b: $('b', li), t: $('b span', li), i: $('b i', li), why: $(':scope > span', li) })), nums = $$('.det__nums > div', el), lab = Object.fromEntries($$('.det__labels p', el).map((n) => [n.dataset.l, n])), P = plate($('.det__field', el).parentElement, $('.det__field', el)), M = new THREE.Matrix4();
  let hov = -1, tip = -1, mouse = null, shake = 0; const say = (i) => { if (i < 0 || i === tip) return; tip = i; lab.tip.innerHTML = `${name(i, { weekday: 'long' })}<b>£${V[i].toLocaleString('en-GB')}</b>`; };
  for (const e of ['pointermove', 'pointerdown']) el.addEventListener(e, (ev) => (mouse = [ev.clientX, ev.clientY])); el.addEventListener('pointerleave', () => (mouse = null));
  const X = new Float32Array(N), Y = new Float32Array(N);
  const me = {
    seek: turn.seek, door: () => me.bud,
    resize() {
      const sm = api.small, W = api.scroll.w, H = innerHeight, m = title.offsetLeft, wide = W - m * 2 - (sm ? 10 : Math.min(40, W * 0.024)); me.m = m;
      L.forEach((l) => l.style.removeProperty('--w')); me.F = fit(big, wide, H * (sm ? 0.11 : 0.215)); big.style.width = ''; me.ty = title.offsetTop; P.resize();
      me.pitch = wide / N; me.full = V.map((_, i) => m + (i + 0.5) * me.pitch); me.tx = (sm ? [0.085, 0.228, 0.371, 0.514, 0.868] : [0.554, 0.614, 0.674, 0.734, 0.88]).map((f) => f * W); me.rx = (sm ? [0.17, 0.49, 0.81] : [0.56, 0.715, 0.87]).map((f) => f * W);
      me.base = H * (sm ? 0.945 : 0.915); me.base4 = H * (sm ? 0.8 : 0.725); me.A = (H * (sm ? 0.25 : 0.3)) / MAX; me.B = (H * (sm ? 0.42 : 0.5)) / MAX; me.C = (H * (sm ? 0.33 : 0.52)) / 86718; me.U = (H * (sm ? 0.26 : 0.48)) / 48;
      nums.forEach((n, i) => { n.style.left = me.rx[i] + 'px'; n.style.top = me.base4 + H * (sm ? 0.012 : 0.026) + 'px'; });
    },
    /** The five Tuesdays and the missing order, for the calm version. On a phone the words are enough. */
    still() {
      if (api.small) return; P.clear(); const c = P.x, W = P.w, H = innerHeight, at = (n) => n.getBoundingClientRect().top - P.c.getBoundingClientRect().top, base = at(turn.P[1].n) + clamp(H * 0.68, 440, 640), lvl = clamp(H * 0.42, 280, 400) / data.usual, w = W * 0.031, x = (j) => W * (0.615 + j * 0.073), y0 = base - data.usual * lvl;
      c.fillStyle = INK; c.fillRect(x(0) - w * 1.6, y0 - 1.5, x(4) - x(0) + w * 3, 3);
      TUE.forEach((d, j) => {
        const h = V[d] * lvl, r = W * 0.024, last = j === 4, top = base - h - (last ? data.missing * lvl : 0); stalk(c, x(j), base, h, w, 0, INK, RED); if (last) stalk(c, x(j), base - h, data.missing * lvl, w, 0, PALE, INK);
        for (let i = 0; i < 5; i++) petal(c, x(j), top, r * (last ? 1.35 : 1), r * (last ? 0.62 : 0.46), (i / 5) * Math.PI * 2 + j, INK, 6, null, RED);
        c.fillStyle = INK; c.font = '600 15px "Archivo Variable"'; c.textAlign = 'center'; c.fillText(name(d), x(j), base + 26);
      });
      const say = (t, b, X, Y, al) => { c.textAlign = al; c.fillStyle = INK; c.font = '600 17px "Archivo Variable"'; c.fillText(t, X, Y); c.font = '800 22px "Archivo Variable"'; c.fillText(b, X, Y + 24); }, gbp = (n) => '£' + Math.round(n).toLocaleString('en-GB');
      say('Customer 15838', gbp(data.missing), x(4) + w * 1.1, base + 62, 'right'); say('A usual Tuesday', gbp(data.usual), x(0) - w * 1.6, base + 62, 'left');
    },
    update(s) {
      const p = s.p, sm = api.small, W = s.w, H = s.h, v = turn.update(s, sm ? 1.6 : 9), c = P.x;
      // the title spans the screen, then becomes the running head
      const kk = range(p, T[1] - 0.04, T[1] + 0.012, inOut), head = sm ? 18 : 30; put(big, `translate3d(0,${lerp(0, (sm ? 54 : 78) - me.ty, kk).toFixed(1)}px,0) scale(${lerp(1, head / me.F.size, kk).toFixed(4)})`);
      L.forEach((l, i) => { const e = outExpo(clamp(s.enter * 1.7 - 0.62 - i * 0.03 + p * 6)); put(l, `translate3d(0,${((1 - e) * 60).toFixed(1)}%,0) scaleY(${(0.02 + 0.98 * e).toFixed(3)})`); });
      if (s.off || s.exit > 0.995) { if (P.dirty) P.clear(); for (const k in lab) fade(lab[k], 0); return; }
      const f1 = v[1] ?? (p < T[1] ? 0 : 1), f3 = v[3] ?? (p < T[3] ? 0 : 1), f4 = v[4] ?? 0, a = range(p, T[1] - 0.04, T[1] + 0.045, inOut), hl = range(f1, 0.24, 0.42), e4 = range(p, T[4] - 0.035, T[4] + 0.05, inOut), base = lerp(me.base, me.base4, e4), run = lerp(me.pitch * 0.35, -me.pitch * 0.35, clamp(p / T[2]));
      const land = range(f3, 0.1, 0.4, (t) => 1 - (1 - t) ** 3), thud = pulse(f3, 0.36, 0.385, 0.39, 0.5) * Math.sin(f3 * 260); shake = damp(shake, 0, 0.12, s.dt);
      let struck = 0; if (v[2] !== null) for (const j of [0, 1, 2, 3]) struck += pulse(v[2], ST[j], ST[j] + 0.012, ST[j] + 0.014, ST[j] + 0.05);
      P.clear(); P.dirty = true; let near = -1, best = me.pitch * 0.9;
      const lvl = (lerp(lerp(me.A, me.B, a), me.C, range(p, T[2] - 0.03, T[2] + 0.06, inOut))), yU = me.base - data.usual * lvl;
      for (let i = 0; i < N; i++) {
        const j = TUE.indexOf(i), t = j >= 0, b = range(p, T[2] - 0.035 + (t ? j * 0.006 : 0), T[2] + 0.045 + (t ? j * 0.006 : 0), inOut), g = back(clamp((s.enter * 1.3 - 0.42 - i * 0.012 + p * 5) / 0.42)), r = GOES[j];
        let x = me.full[i] + run, h = V[i] * lerp(lerp(me.A, me.B, a), me.C, b) * g, w = me.pitch * (t ? lerp(0.32, 0.44, hl) : lerp(0.32, 0.12, hl)), l = lerp(0.052, t ? 0.07 : 0.03, hl);
        if (t) { x = lerp(lerp(x, me.tx[j], b), me.rx[r], e4); w = lerp(lerp(w, W * (sm ? 0.055 : 0.031), b), W * (sm ? 0.1 : 0.052), e4); h = lerp(h, SCORE[r] * me.U, e4); l = lerp(lerp(l, 0.074, b), 0.13, e4); } else { h *= 1 - b; l *= 1 - b; }
        if (sm) l *= t && b > 0 ? lerp(1, 0.72, b) : 0.62; const day = i === DAY, wob = (day ? struck * Math.sin(p * 900) * 5 + thud * 5 : 0) + Math.sin(s.t * 0.9 + i * 1.3) * w * 0.06 + s.vel * 0.05; X[i] = x; Y[i] = base - h; if (h < 2) continue;
        stalk(c, x, base, h, w, wob, INK, RED, SCORE[r], e4 > 0.4 ? range(e4, 0.4, 1) : 0);
        if (e4 < 0.6 && b < 0.6 && !sm) { const u = 0.3 + 0.3 * ((i * 5) % 4) / 3, sd = i % 2 ? 1 : -1, q = me.pitch * 0.62 * (t ? 1 : 1 - 0.5 * hl) * (1 - b) * clamp(g); petal(c, x + sd * w * 0.4, base - h * u, q, q * 0.23, sd * (0.95 + 0.1 * Math.sin(s.t + i)), INK, 3, null, RED); }
        const [fx, fy] = S.at((x + wob) / W, (base - h + s.offset) / H);
        if (!day && l > 0.004 && !(t && j < 4 && j % 2 && e4 > 0.98)) { const pop = i === hov ? 1.5 : 1; aim([fx, fy + l * 0.42, 0.02], [Math.sin(i * 1.7 + s.t * 0.7) * 0.2, 0.2, 1], i + p * 9, 1, M); flower(S.lo, null, M, { L: l * pop * clamp(g), open: 0.94, seed: i, eye: 0.34, calyx: false }); }
      }
      // the level of a usual Tuesday, and what is missing under it
      const x = X[DAY], w = lerp(me.pitch * 0.44, W * (sm ? 0.055 : 0.031), range(p, T[2] - 0.01, T[2] + 0.07, inOut)), yD = Y[DAY], u = range(f1, 0.42, 0.62, inOut) * (1 - e4), gapOn = range(f1, 0.66, 0.78) * (1 - e4), x0 = lerp(me.full[TUE[0]] - me.pitch * 1.2, me.tx[0] - W * (sm ? 0.07 : 0.072), range(p, T[2] - 0.03, T[2] + 0.05, inOut)), x1 = x + w * 1.1;
      if (u > 0.001) { c.fillStyle = INK; c.fillRect(x0, yU - 1.5, (x1 - x0) * u, 3); }
      if (gapOn > 0 && land < 1) { c.fillStyle = INK; for (let y = yD - 5; y > yU + 3; y -= sm ? 4 : 6) c.fillRect(x - (w / 2) * gapOn, y, w * gapOn, 1.4); }
      if (f3 > 0.08 && e4 < 1) { // the missing order comes back and fits
        const h = data.missing * lvl, k = 1 - land, px = x + k * W * 0.2, py = yD - k * H * 0.34 + k * k * H * 0.1; c.save(); c.translate(px, py - h / 2); c.rotate(k * 1.5); c.globalAlpha = 1 - e4; stalk(c, 0, h / 2, h, w, 0, PALE, INK); c.restore();
      }
      c.fillStyle = INK; c.font = `600 ${sm ? 12 : 15}px "Archivo Variable"`; c.textAlign = 'center'; c.globalAlpha = range(f1, 0.24, 0.42) * (1 - range(e4, 0, 0.4)); if (c.globalAlpha > 0.01) for (const i of TUE) c.fillText(name(i), X[i], base + (sm ? 17 : 26)); c.globalAlpha = 1;
      // the flower of that Tuesday stays shut until the order is back
      const open = range(f3, 0.42, 0.78), l = lerp(lerp(lerp(0.075, 0.12, range(p, T[2] - 0.03, T[2] + 0.05)), sm ? 0.2 : 0.32, open), sm ? 0.12 : 0.21, e4) * clamp(s.enter * 2 - 1 + p * 9), top = yD - (land >= 1 ? data.missing * lvl * (1 - e4) : 0), lift = lerp(0.1, lerp(0.86, 0.5, e4), open) * l * H * 0.5, sad = 1 - open, [fx, fy] = S.at(x / W, (top - lift + s.offset) / H);
      if (open > 0.02) { c.strokeStyle = INK; c.lineWidth = sm ? 3 : 6; c.beginPath(); c.moveTo(x, top + 1); c.lineTo(x, top - lift); c.stroke(); } me.bud = [x, top - lift];
      aim([fx, fy, 0.05], [sad * 0.75 + Math.sin(s.t * 0.7) * 0.08 + struck * 0.3, lerp(0.16, 0.5, sad) + thud * 0.1, lerp(1, 0.35, sad)], p * 14, 1, M); flower(S.hi, open > 0.3 ? S.dots : null, M, { L: l, open: 0.05 + 0.95 * open, seed: 5, eye: 0.28, heat: 0.5 });
      // labels
      const kT = range(p, T[2] - 0.02, T[2] + 0.05), my = (yD + yU) / 2; fade(lab.usual, (u >= 1 ? 1 : range(u, 0.5, 1)) * Math.max(1 - range(p, T[2] - 0.042, T[2] - 0.024), range(p, T[2] + 0.03, T[2] + 0.05))) /* out of sight while it changes sides */; put(lab.usual, sm ? `translate3d(${me.m}px,calc(${(yU - lerp(26, 7, kT)).toFixed(1)}px - 100%),0)` : `translate3d(${lerp(me.full[TUE[0]] + me.pitch * 0.9, x0, kT).toFixed(1)}px,calc(${yU.toFixed(1)}px + ${lerp(10, -10, kT).toFixed(1)}px - ${(kT * 100).toFixed(1)}%),0)`);
      const who = range(f3, 0.4, 0.5); fade(lab.gap, gapOn * (sm ? kT : 1) * (1 - range(f3, 0.04, 0.12))); fade(lab.who, who * (1 - range(e4, 0, 0.4))); for (const n of [lab.gap, lab.who]) put(n, `translate3d(calc(${(x - w / 2 - (sm ? 7 : 14)).toFixed(1)}px - 100%),calc(${n === lab.who ? yD.toFixed(1) + 'px - 100%' : my.toFixed(1) + 'px - 50%'}),0)`);
      // a finger or the mouse reads any day
      if (mouse && e4 < 0.02 && (v[2] === null || mouse[0] > W * 0.48) && mouse[1] > H * 0.4) for (let i = 0; i < N; i++) { const d = Math.abs(mouse[0] - X[i]); if (Y[i] < base - 3 && d < best) { best = d; near = i; } } hov = near; say(near); fade(lab.tip, near < 0 ? 0 : 1); if (near >= 0) put(lab.tip, `translate3d(calc(${clamp(X[near], 60, W - 90).toFixed(1)}px - 50%),calc(${(Y[near] - (near === DAY ? l * H * 0.5 : 26)).toFixed(1)}px - 100%),0)`);
      me.list(v[2]); nums.forEach((n, i) => { const e = range(f4, 0.1 + i * 0.09, 0.24 + i * 0.09); fade(n, e); put(n, `translate3d(-50%,${((1 - e) * 40).toFixed(1)}px,0)`); });
    },
    /** Five suspects. Three are struck off, the fourth is the agent's first answer and gets refused, the fifth stays. */
    list(q) {
      if (q === null) return;
      sus.forEach((x, j) => {
        const e = outExpo(clamp((q + 0.02 - j * 0.028) / 0.13)), hit = j < 4 ? range(q, ST[j], ST[j] + 0.05, inOut) : 0, on = j < 4 ? hit : range(q, 0.84, 0.9), pick = j === 3 ? pulse(q, 0.6, 0.625, ST[3] + 0.01, ST[3] + 0.04) : j === 4 ? range(q, 0.84, 0.87) : 0;
        fade(x.li, clamp(e * 1.5)); put(x.li, `translate3d(${((1 - e) * -70 + pick * 10).toFixed(1)}px,0,0)`); fade(x.t, 1 - 0.5 * hit); put(x.i, `scaleX(${hit.toFixed(3)})`); fade(x.why, on); put(x.why, `translate3d(${((1 - on) * 26).toFixed(1)}px,0,0)`); const c = pick > 0.5; if (x.c !== c) { x.c = c; x.li.classList.toggle('pick', c); }
      });
    },
  };
  return me;
}
const ST = [0.25, 0.37, 0.49, 0.72]; // when each suspect is struck off
detective.plain = true;
