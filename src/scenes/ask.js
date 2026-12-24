import * as THREE from 'three';
import { $, $$, clamp, lerp, range, damp, outExpo, back, linear, inOut, TAU } from '../lib/util.js';
import { put, fade } from '../lib/engrave.js';
import { flower, aim } from '../flower/parts.js';

const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** A question box over the page's own text. Every petal is one part of the page: the better it fits the question, the longer it grows, and the flower turns until the best one points at the answer. */
export default function ask(el, api) { // also runs without the flower, see `plain` below
  const S = api.stage, T = $$('.ask__title .ln > span', el), box = $('.ask', el), input = $('input', box), label = $('label', box), rule = $('.ask__rule', el), tips = $$('.ask__tip', el), topics = $$('.ask__topics button', el), low = $('.ask__low', el), own = $('.ask__own', el), M = new THREE.Matrix4(), R = new THREE.Matrix4(), RM = new THREE.Matrix4();
  const Q = $$('.ask__qa', el).map((n) => { const q = $('.ask__q', n), text = q.textContent; q.innerHTML = text.split(' ').map((w) => `<span class="word">${[...w].map((c) => `<span class="l">${esc(c)}</span>`).join('')}</span>`).join(' '); return { n, q, text, l: $$('.l', q), w: $$('.w', n), from: $('.ask__from', n), r: { hit: n.dataset.part ? { part: +n.dataset.part } : null, share: n.dataset.share.split(',').map(Number) } }; }), n = Q.length, N = tips.length;
  let lib = null, wait = null; const load = () => (wait ??= import('../lib/ask.js').then((m) => { lib = m; if (input.value) type(); }, () => { wait = null; })); // the search and its examples come only when someone is about to type
  const cur = { L: tips.map(() => 0), turn: 0, open: 0.2 }, side = () => (api.small ? Math.PI : -Math.PI / 2); let mine = null, live, last = 0;
  // the angle that brings the best petal round, always by the shorter way
  const near = (to, from) => to + Math.round((from - to) / TAU) * TAU, face = (r, from) => (r.hit ? near(side() - (r.hit.part / N) * TAU, from) : from + 0.35);
  const type = () => {
    const q = input.value.trim(); el.classList.toggle('typing', !!input.value); size(); if (q.length < 2) { mine = null; own.hidden = true; clearTimeout(live); $('.ask__say', el).textContent = ''; return; } if (!lib) return void load();
    const r = lib.ask(q), html = lib.quote(r, q); if (!mine || mine.html !== html) { own.innerHTML = html; mine = { html, r, k: 0, w: $$('.w', own), from: $('.ask__from', own), long: own.textContent.length }; own.style.setProperty('--z', mine.long > 215 ? 0.54 : mine.long > 150 ? 0.68 : mine.long > 110 ? 0.84 : 1); mine.turn = face(r, cur.turn); }
    own.hidden = false; mine.end = own.offsetTop + own.offsetHeight; clearTimeout(live); live = setTimeout(() => { $('.ask__say', el).textContent = own.textContent; }, 900);
  };
  const size = () => { rule.textContent = input.value || input.placeholder; box.style.setProperty('--q', clamp((me.room / Math.max(1, rule.offsetWidth)) * 100, 17, me.max).toFixed(1) + 'px'); };
  input.addEventListener('input', type); input.addEventListener('focus', () => { load(); el.classList.add('typing'); }); input.addEventListener('pointerenter', load, { once: true }); input.addEventListener('blur', () => { if (!input.value) el.classList.remove('typing'); });
  box.addEventListener('submit', (e) => { e.preventDefault(); if (api.small) input.blur(); });
  topics.forEach((b, i) => b.addEventListener('click', () => { input.value = ''; type(); el.classList.remove('typing'); if (!api.still) api.scroll.to(api.scroll.scenes.find((s) => s.el === el).top + api.scroll.scenes.find((s) => s.el === el).span * ((i + 0.66) / n)); }));
  const me = {
    resize() {
      me.room = $('.ask__line', el).clientWidth - 10; me.max = Math.min(innerWidth * (api.small ? 0.115 : 0.068), innerHeight * (api.small ? 0.062 : 0.118));
      if (!api.still) for (const x of Q) { x.q.style.fontSize = '100px'; const w = x.q.offsetWidth; x.q.style.fontSize = Math.min(me.max, (me.room / w) * 100).toFixed(1) + 'px'; } size();
      let a = cur.turn; me.turns = Q.map((x) => (a = face(x.r, a))); for (const x of Q) x.end = x.n.offsetTop + x.n.offsetHeight; me.floor = low.offsetTop; for (const t of tips) t._w = t.offsetWidth;
      if (mine) { mine.turn = face(mine.r, cur.turn); mine.end = own.offsetTop + own.offsetHeight; } // the visitor's own answer, when the window changes size
    },
    seek: (x) => (x === el ? 0.66 / n : topics.includes(x) ? (topics.indexOf(x) + 0.66) / n : last > 0 && last < 1 ? last : 0.66 / n),
    still() { for (const x of Q) x.n.style.opacity = 1; },
    update(s) {
      const sm = api.small, f = Math.min(n - 0.0001, s.p * n), k = Math.floor(f), v = f - k; last = s.p; if (s.off && mine) { input.value = ''; type(); if (document.activeElement === input) input.blur(); el.classList.remove('typing'); }
      T.forEach((x, i) => put(x, `translate3d(${((1 - range(s.enter * 0.7 + s.p * 3, 0.3, 1)) * (i ? 7 : -5)).toFixed(2)}%,${((1 - outExpo(clamp(s.enter * 1.7 - 0.7 - i * 0.12 + s.p * 5))) * 112).toFixed(1)}%,0)`));
      const show = range(s.enter, 0.6, 1); fade(box, show); put(box, `translate3d(${((1 - show) * -60).toFixed(1)}px,${((0.5 - s.p) * (sm ? 6 : 16)).toFixed(1)}px,0)`); fade(low, show); put(low, `translate3d(0,${((1 - show) * 40 + (0.5 - s.p) * (sm ? 4 : 12)).toFixed(1)}px,0)`);
      if (mine) mine.k = Math.min(1, mine.k + s.dt / 900); const typing = el.classList.contains('typing');
      // the questions, run by the scroll
      Q.forEach((x, i) => {
        const on = i === k && !s.off, seen = on && !typing; x.n.style.visibility = seen ? '' : 'hidden'; x.n.style.pointerEvents = seen ? '' : 'none'; if (!seen) return; const out = i === n - 1 ? 0 : range(v, 0.9, 1, (t) => t * t), c = range(v + (i ? 0 : s.enter * 0.2 - 0.2), 0, 0.26, linear) * (x.l.length + 7);
        x.l.forEach((l, j) => { const e = outExpo(clamp((c - j) / 7)), u = clamp(out * 1.8 - (j / x.l.length) * 0.8); put(l, `translate3d(0,${((1 - e) * 104 - u * 108).toFixed(1)}%,0) rotate(${((1 - e) * (j % 2 ? 9 : -9)).toFixed(1)}deg)`); });
        const w = range(v, 0.28, 0.52, linear) * (x.w.length + 5); x.w.forEach((y, j) => { const e = clamp((w - j) / 5); fade(y, e * (1 - out)); put(y, `translate3d(${((1 - outExpo(e)) * 46).toFixed(1)}px,${(lerp(8, -8, v) - out * 60).toFixed(1)}px,0)`); }); const g = range(v, 0.46, 0.6) * (1 - out); fade(x.from, g); put(x.from, `translate3d(${((1 - g) * 40).toFixed(1)}px,${lerp(12, -12, v).toFixed(1)}px,0)`);
      });
      if (mine) { const w = mine.k * (mine.w.length + 9); mine.w.forEach((y, j) => { const e = clamp((w - j) / 9); fade(y, e); put(y, `translate3d(${((1 - outExpo(e)) * 46).toFixed(1)}px,${((0.5 - s.p) * 26).toFixed(1)}px,0)`); }); fade(mine.from, range(mine.k, 0.55, 1)); }
      topics.forEach((b, i) => { const on = !mine && i === k; if (b._on !== on) { b._on = on; on ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); } b.style.setProperty('--p', mine ? 0 : i < k ? 1 : i > k ? 0 : v.toFixed(3)); });
      if (s.off || s.exit > 0.98) { tips.forEach((t) => fade(t, 0)); return; }
      // the flower
      const m = range(v, 0.16, 0.44, inOut), a = Q[Math.max(0, k - 1)].r, b = Q[k].r, first = k === 0, want = (i) => (mine ? mine.r.share[i] : lerp(first ? 0 : a.share[i], b.share[i], m)), shut = (r) => (r.hit ? 1 : 0.1), turn = mine ? mine.turn : lerp(first ? me.turns[0] - 2.2 : me.turns[k - 1], me.turns[k], m) + (v - 0.5) * 0.1, d = mine ? 0.13 : 0.3;
      cur.turn = damp(cur.turn, turn, d, s.dt); cur.open = damp(cur.open, mine ? shut(mine.r) : lerp(first ? 0.25 : shut(a), shut(b), m), d, s.dt); for (let i = 0; i < N; i++) cur.L[i] = damp(cur.L[i], want(i), d, s.dt);
      const fx = sm ? 0.5 : 0.775, fy = sm ? 0.765 : 0.585, grow = range(s.enter * 0.8 + s.p * 2, 0.35, 1); me.below = damp(me.below ?? 0, sm ? (mine ? mine.end : Q[k].end) : 0, 0.12, s.dt); const unit = (sm ? clamp(((fy * s.h - me.below - 14) / s.h) * 2, 0.26, 0.56) : 0.78) * grow, [x, y0] = S.at(fx, fy + s.offset / s.h), y = y0 + (0.5 - s.p) * 0.05, best = mine ? mine.r.hit?.part : (m > 0.5 || first ? b : a).hit?.part, sway = Math.sin(s.t * 0.5) * 0.03;
      aim([x, y, -0.06], [sway + clamp(s.vel * 0.0016, -0.12, 0.12), 0.03 + Math.cos(s.t * 0.42) * 0.02, 1], cur.turn + sway * 0.6, 1, M);
      for (let i = 0; i < N; i++) {
        const q = cur.L[i], hot = i === best ? range(q, 0.7, 1) : 0, down = sm ? Math.cos((i / N) * TAU + cur.turn) : 0, L = Math.min(unit * lerp(0.36, 1, q ** 1.35) * (0.6 + 0.4 * cur.open), down > 0.2 ? (((me.floor - 6) / s.h - fy) * 2) / down : 9), op = clamp(cur.open * (0.86 + 0.14 * q)); R.makeRotationY((i / N) * TAU); RM.multiplyMatrices(M, R);
        S.hi.push(RM, [0, op, (i * 0.217) % 1, 1], [L, L * lerp(0.3, 0.215, q), hot, 0.5 + 0.5 * hot], [1.12, 1.6 + 0.05 * Math.sin(i * 2.1), 0.8, 0.16]);
      }
      aim([x, y, 0.02], [sway, 0.03, 1], cur.turn * 1.4 + s.p * 2, 1, M); flower(S.hi, S.dots, M, { L: unit * 0.4 * (0.75 + 0.25 * cur.open), open: 0.12 + 0.86 * cur.open, seed: 3, eye: 0.34, heat: 1, anthers: 34, calyx: false });
      const cx = fx * s.w, cy = fy * s.h - (0.5 - s.p) * 0.025 * s.h; tips.forEach((t, i) => {
        const q = cur.L[i], g = (i / N) * TAU + cur.turn, r = (unit * lerp(0.36, 1, q ** 1.35) * (0.6 + 0.4 * cur.open) * s.h) / 2, is = i === best, o = (is ? 0 : range(q, 0.3, 0.42)) * range(cur.open, 0.5, 0.8) * grow; fade(t, sm ? 0 : o); if (o < 0.01 || sm) return;
        const sx = Math.sin(g), sy = Math.cos(g); put(t, `translate3d(${Math.min(s.w - t._w - 52, cx + sx * (r + 12) + ((sx - 1) / 2) * t._w).toFixed(1)}px,${(cy + sy * (r + 14)).toFixed(1)}px,0) translateY(${(-50 + sy * 50).toFixed(0)}%)`);
      });
    },
  };
  return me;
}
ask.plain = true;
