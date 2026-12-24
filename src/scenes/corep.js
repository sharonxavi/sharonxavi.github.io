import * as THREE from 'three';
import { $, $$, clamp, lerp, damp, range, pulse, outExpo, inOut, back, linear, TAU, RED, INDIGO } from '../lib/util.js';
import { fit } from '../lib/type.js';
import { plate, petal, needle, show, put, fade, tally, write } from '../lib/engrave.js';
import { flower, aim } from '../flower/parts.js';
import data from '../data/corep-search.json';

const T = [0.072, 0.275, 0.47, 0.705, 0.855, 1.0001]; // sentence, search, checks, sheet, results
const RANK = data.rows.map((r) => data.fused.indexOf(r)), FUSED = data.fused.map((r) => { const i = data.rows.indexOf(r); return (data.keyword[i] + data.meaning[i]) / 2; });

const see = (n, on) => { if (!on) fade(n, 0); else if (!n._o) fade(n, 1); }; // by opacity only, so screen readers can always read the text

export default function corep(el, api) {
  const S = api.stage, head = $('.corep__head', el), title = $('.corep__title', el), tl = $$('.ln > span', title), lead = $('.corep__lead', el), stage = $('.corep__stage', el), P = plate($('.corep__bars', el).parentElement, $('.corep__bars', el)), M = new THREE.Matrix4();
  const steps = $$('.step', el).map((n) => { const h = $('h3', n); h.innerHTML = h.textContent.split(' ').map((w) => `<span class="lw"><span>${w}</span></span>`).join(' '); return { n, w: $$('.lw > span', h), t: $('p', n) }; });
  const say = $('.say', el); for (const n of [...say.childNodes]) if (n.nodeType === 3) { const f = document.createElement('span'); f.innerHTML = n.nodeValue.split(/(\s+)/).map((x) => (x.trim() ? `<span class="w">${x}</span>` : x)).join(''); n.replaceWith(...f.childNodes); }
  const units = $$('.w, mark', say), hits = $('.hits', el), win = $('.hits__win', el), ha = $('.hits__a', el), hb = $('.hits__b', el), checks = $$('.checks li', el), checkBox = $('.checks', el), ok = $('[data-v=ok]', el), no = $('[data-v=no]', el), items = $$('.verdict__item span', el);
  const sheet = $('.sheet', el), rows = $$('tbody tr', sheet).map((tr) => { const td = $('[data-n]', tr); return { tr, n: td && +td.dataset.n, t: td && td.firstChild }; }), marks = $('.marks', el), M3 = $$('.marks > div', el).map((d) => ({ d, dt: $('dt', d), dd: $('dd', d), t: $('dt', d).firstChild, n: parseInt($('dt', d).textContent, 10) })), links = $('.corep__links', el), door = $('.corep__door', el); let shake = 0, near = false;
  for (const n of [door, $('[href^="#case-"]:not([tabindex])', links)]) if (n) for (const [e, v] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]]) n.addEventListener(e, () => (near = v)); // the bud trembles when you reach for its story
  const me = {
    resize() {
      const m = head.offsetLeft, f = fit(tl[1], head.offsetWidth * 0.98, innerHeight * (api.small ? 0.12 : 0.27)); for (const x of tl) { x.style.fontSize = x.style.width = ''; x.style.removeProperty('--w'); } title.style.fontSize = f.size + 'px'; title.style.setProperty('--w', f.w);
      me.size = f.size; me.hy = head.offsetTop; P.resize(); me.sx = stage.offsetLeft; me.sw = stage.offsetWidth; me.sy = stage.offsetTop; me.sh = stage.offsetHeight; me.m = m;
      me.rows = rows.map((r) => sheet.offsetTop - sheet.offsetHeight / 2 + r.tr.offsetTop + r.tr.offsetHeight / 2 + me.sy); me.marks = M3.map((r) => ({ y: me.sy + marks.offsetTop + r.d.offsetTop + r.dt.offsetHeight, w: r.dt.offsetWidth }));
      const sm = api.small; me.cx = me.sx + me.sw / 2; me.cy = sm ? me.sy + me.sh * 0.43 : innerHeight * 0.475; me.L = sm ? 0.235 : 0.47; const rx = sm ? me.sw * 0.4 : innerHeight * 0.355, ry = sm ? innerHeight * 0.178 : innerHeight * 0.3;
      checks.forEach((c, j) => { const a = (j / 5) * TAU; c.style.left = me.cx - me.sx + Math.sin(a) * rx + 'px'; c.style.top = me.cy - me.sy - Math.cos(a) * ry + 'px'; });
    },
    seek: (n) => { if (links.contains(n)) return 0.975; const i = steps.findIndex((x) => x.n === n); return i < 0 ? undefined : lerp(T[i], T[i + 1], i === 4 ? 0.8 : 0.45); },
    door: () => me.bud,
    bars(q, s) {
      const c = P.x, H = s.h, w = me.sw, x0 = me.sx, n = 108, pitch = w / n, sm = api.small, mid = sm ? me.sy + me.sh * 0.46 : H * 0.5, amp = sm ? H * 0.2 : H * 0.36, fuse = range(q, 0.45, 0.64, inOut), w1 = range(q, 0.7, 0.88, inOut), out = range(q, 0.95, 1.02, inOut), gap = lerp(H * 0.012, 0, fuse), scan = range(q, 0.27, 0.47, linear) * 1.1 - 0.05, red = RED;
      P.clear(); P.dirty = true; const top = [];
      for (const pass of [0, 1]) {
        c.fillStyle = pass ? '#8b8dff' : INDIGO; c.beginPath();
        for (let i = 0; i < n; i++) {
          const u = i / n, a = data.keyword[i] * back(clamp((q - 0.01 - u * 0.14) / 0.11)), b = data.meaning[i] * back(clamp((q - 0.14 - u * 0.14) / 0.11)), r = RANK[i], bx = x0 + (i + 0.5) * pitch, lit = Math.exp(-(((u - scan) * 22) ** 2)) > 0.3;
          if (r >= 0 && u < scan) { if (!pass) top.push({ r, a, b, bx }); continue; } if (lit !== !!pass) continue;
          const k = 1 - 0.94 * fuse, g = 1 + 0.02 * Math.sin(s.t * 2 + i), wd = Math.min(pitch * 0.44, 5) * (0.35 + 0.65 * Math.max(a, b)) * (1 - out);
          needle(c, bx, mid - gap, mid - gap - amp * (0.012 + 0.988 * a) * k * g, wd); needle(c, bx, mid + gap, mid + gap + amp * (0.012 + 0.988 * b) * k * g, wd);
        }
        c.fill();
      }
      top.sort((a, b) => b.r - a.r); c.textAlign = 'center'; c.font = `600 ${sm ? 12 : 16}px "Archivo Variable"`;
      for (const { r, a, b, bx } of top) {
        const slot = x0 + (r + 0.5) * (w / 8), first = r === 0, x = lerp(lerp(bx, slot, fuse), first ? (sm ? x0 + w * 0.5 : x0 + w * 0.27) : slot + w * 0.4 * w1, first ? w1 : w1 * w1), away = first ? 1 : 1 - w1, X = first ? lerp(x, me.cx, out) : x, f = FUSED[r];
        const up = lerp(amp * a, amp * f, fuse) * away, dn = lerp(amp * b, amp * f, fuse) * away, wd = lerp(Math.min(pitch * 0.44, 5), (w / 8) * 0.34, fuse) * lerp(1, first ? (sm ? 2.6 : 2.4) : 0.4, w1), big = first ? 1 + 0.08 * w1 : 1; if (away < 0.01) continue;
        const L = (h) => h * big * (1 - out * 0.96), ww = wd * (1 - out * 0.9);
        if (fuse < 0.06) { c.fillStyle = red; c.beginPath(); needle(c, X, mid - gap, mid - gap - up, wd); needle(c, X, mid + gap, mid + gap + dn, wd); c.fill(); }
        else { petal(c, X, mid - gap, L(up), ww, 0, red, first ? 13 : 9, first && w1 > 0.4 ? '#ff8d86' : null); petal(c, X, mid + gap, L(dn), ww, Math.PI, red, first ? 13 : 9, first && w1 > 0.4 ? '#ff8d86' : null); c.fillStyle = `rgba(216,216,251,${fuse * (first ? 1 - w1 : (1 - w1) ** 3)})`; if (fuse > 0.5) c.fillText(data.fused[r], X, mid + gap + dn + (sm ? 16 : 26)); }
      }
      if (scan > -0.02 && scan < 1.02) { c.fillStyle = red; c.beginPath(); c.fillRect(x0 + scan * w - 1, mid - amp * 1.06, 2, amp * 2.12); }
      me.mid = mid; me.amp = amp;
    },
    update(s) {
      const p = s.p, sm = api.small, q = T.slice(0, 5).map((a, i) => clamp((p - a) / (T[i + 1] - a))), on = q.map((_, i) => !s.off && p > T[i] - 0.001 && p < T[i + 1]);
      // heading: fills the screen, then becomes the running head
      const k = range(p, 0.022, 0.088, inOut), sc = lerp(1, (sm ? 17 : 29) / me.size, k); put(title, `translate3d(0,${lerp(0, (sm ? 54 : 78) - me.hy, k).toFixed(1)}px,0) scale(${sc.toFixed(4)})`);
      tl.forEach((n, i) => put(n, `translate3d(${((1 - range(s.enter, 0.2, 1)) * (i ? 9 : -9)).toFixed(2)}%,${((1 - outExpo(clamp(s.enter * 1.6 - 0.55 - i * 0.12 + p * 8))) * 112).toFixed(1)}%,0)`));
      fade(lead, range(s.enter, 0.72, 1) * (1 - range(p, 0.012, 0.055))); put(lead, `translate3d(0,${(-range(p, 0, 0.07, linear) * 130).toFixed(1)}px,0)`); show(lead, p < 0.06);
      steps.forEach((x, i) => {
        see(x.n, on[i]); if (!on[i]) return; const v = q[i], end = i === 4 ? 0 : range(v, 0.955, 1); fade(x.n, range(v, 0, 0.05) * (1 - end)); put(x.n, `translate3d(0,calc(${sm ? '0%' : '-50%'} + ${(lerp(sm ? 1.2 : 11, sm ? -1.2 : -11, v)).toFixed(2)}vh),0)`);
        x.w.forEach((w, j) => put(w, `translate3d(0,${((1 - outExpo(clamp((v + 0.01 - j * 0.014) / 0.13))) * 105).toFixed(1)}%,0)`)); fade(x.t, range(v, 0.07, 0.2));
      });
      // 1 the sentence
      see(say, on[0]); if (on[0]) {
        const v = q[0], c = range(v, -0.12, 0.54, linear) * (units.length + 6), pick = range(v, 0.6, 0.76), out = range(v, 0.93, 1.02, (t) => t * t);
        put(say, `translate3d(0,calc(-50% + ${(lerp(7, -7, v) - out * 46).toFixed(2)}vh),0)`);
        units.forEach((u, i) => { const o = clamp((c - i) / 5), mk = u.tagName === 'MARK'; fade(u, mk ? 0.16 + 0.84 * o : (0.16 + 0.84 * o) * (1 - 0.86 * pick)); const lift = mk ? Math.sin(Math.PI * clamp((c - i) / 9)) * 0.32 + pick * 0.1 : (1 - o) * -0.12; put(u, `translate3d(0,${(-lift).toFixed(3)}em,0) scale(${mk ? (1 + pick * 0.34).toFixed(3) : 1}) rotate(${mk ? (pick * (i % 2 ? 3 : -3)).toFixed(2) : 0}deg)`); });
      }
      // 2 the search
      const seek = on[1]; show(hits, seek); if (seek) {
        const v = q[1], f = 1 - range(v, 0.42, 0.52), w1 = range(v, 0.74, 0.88) * (1 - range(v, 0.93, 1)); me.bars(v, s);
        put(ha, `translate3d(${((1 - range(v, 0, 0.1)) * -40).toFixed(1)}px,${(me.mid - me.sy - me.amp - 34).toFixed(1)}px,0)`); put(hb, `translate3d(${((1 - range(v, 0.12, 0.24)) * -40).toFixed(1)}px,${(me.mid - me.sy + me.amp + 8).toFixed(1)}px,0)`); fade(ha, range(v, 0, 0.1) * f); fade(hb, range(v, 0.12, 0.24) * f); fade(win, w1); put(win, `translate3d(${((1 - range(v, 0.74, 0.92)) * 30).toFixed(1)}%,${(lerp(5, -5, range(v, 0.74, 1, linear))).toFixed(2)}vh,0)`);
      } else if (P.dirty) P.clear();
      // 3 five checks, five petals
      const test = on[2]; see(checkBox, test); show(ok.parentElement, test); show(items[0].parentElement, test); if (test) {
        const v = q[2], shut = range(v, 0.55, 0.63, inOut), second = v > 0.59, open = [0, 0, 0, 0, 0];
        checks.forEach((n, j) => {
          const a = back(clamp((v - 0.05 - j * 0.082) / 0.11)) * (1 - shut), b = j < 4 ? back(clamp((v - 0.66 - j * 0.04) / 0.08)) : pulse(v, 0.82, 0.85, 0.855, 0.885) * 0.22, o = second ? b : a, bad = second && j === 4 && v > 0.86; open[(5 - j) % 5] = 0.05 + 0.95 * o;
          fade(n, (0.34 + 0.66 * clamp(bad ? 1 : o * 1.6)) * range(v, -0.01, 0.04) * (1 - range(v, 0.97, 1))); const c = bad ? RED : o > 0.5 ? '#fff' : ''; if (n._c !== c) { n._c = c; n.style.setProperty('--c', c || 'var(--dim)'); } const a5 = (j / 5) * TAU; put(n, `translate3d(${(Math.sin(a5) * (o * 14 - 10 + Math.sin(s.t + j) * 2)).toFixed(1)}px,${(-Math.cos(a5) * (o * 14 - 10)).toFixed(1)}px,0) scale(${(bad ? 1.12 : 1).toFixed(2)})`);
        });
        const [x, y] = S.at(me.cx / s.w, me.cy / s.h), L = me.L * (0.42 + 0.58 * range(v, -0.02, 0.06)) * (1 - 0.6 * range(v, 0.96, 1)), turn = Math.sin(v * 9) * 0.05; aim([x, y - range(v, 0.94, 1) * 0.3, 0], [Math.sin(s.t * 0.6) * 0.05 + turn, 0.06 + Math.cos(s.t * 0.5) * 0.04, 1], Math.PI + turn, 1, M); flower(S.hi, S.dots, M, { L, open, seed: 3, eye: 0.27, heat: 1 });
        fade(ok, pulse(v, 0.45, 0.49, 0.56, 0.61)); put(ok, `translate3d(0,${((1 - back(clamp((v - 0.45) / 0.07))) * 60).toFixed(1)}%,0)`); fade(no, pulse(v, 0.86, 0.9, 0.97, 1)); put(no, `translate3d(0,${((1 - back(clamp((v - 0.86) / 0.07))) * 60).toFixed(1)}%,0)`);
        items.forEach((n, i) => { fade(n, i ? pulse(v, 0.61, 0.66, 0.96, 1) : pulse(v, 0, 0.05, 0.55, 0.6)); put(n, `translate3d(${(i ? (1 - range(v, 0.61, 0.68)) * 90 : range(v, 0.55, 0.6) * -90).toFixed(1)}px,0,0)`); });
      }
      // 4 the sheet prints
      const print = on[3]; see(sheet, print); if (print) {
        const v = q[3], out = range(v, 0.965, 1); put(sheet, `translate3d(0,calc(-50% + ${lerp(5, -5, v).toFixed(2)}vh),0)`); fade(sheet, range(v, -0.01, 0.02) * (1 - out));
        rows.forEach((r, i) => {
          const a = -0.05 + i * 0.075, e = outExpo(clamp((v - a) / 0.2)); fade(r.tr, clamp(e * 1.4)); put(r.tr, `translate3d(${((1 - e) * (i % 2 ? 22 : 34)).toFixed(2)}vw,0,0)`); if (r.t) write(r.t, Math.round(r.n * tally(r, v > a + 0.05, s.dt, 600)).toLocaleString('en-GB'));
          if (i === 4 || e < 0.03 || sm) return; const [x, y] = S.at((me.sx - s.w * 0.022 + (1 - e) * 0.3 * s.w) / s.w, (me.rows[i] + (lerp(5, -5, v) * s.h) / 100) / s.h), o = 0.95 * back(clamp((v - a - 0.06) / 0.14)); aim([x, y, 0.02], [-0.1, 0.12, 1], i + v * 3, 1, M); flower(S.lo, null, M, { L: 0.056 * (1 - out), open: o, seed: i, eye: 0.34 });
        });
      }
      // 5 the results: 16 open flowers and one bud, then ten buds that were right to stay shut
      const res = on[4]; see(marks, res); if (!res) { fade(links, 0); links.style.pointerEvents = 'none'; me.bud = null; if (door) show(door, false); } else { links.style.pointerEvents = '';
        const v = q[4]; shake = damp(shake, near ? 1 : 0, 0.14, s.dt);
        M3.forEach((r, i) => { const a = -0.05 + i * 0.08, e = outExpo(clamp((v - a) / 0.26)); fade(r.d, clamp(e * 1.3)); put(r.dt, `translate3d(${((1 - e) * 36 + lerp(1.4, -1.4, v) * (i - 1) * (1 - e)).toFixed(2)}vw,0,0)`); write(r.t, String(Math.round(r.n * tally(r, v > a + 0.03, s.dt, 700)))); put(r.dd, `translate3d(${((1 - range(v, a + 0.06, a + 0.3)) * 120).toFixed(1)}px,0,0)`); });
        fade(links, range(v, 0.36, 0.54)); put(links, `translate3d(0,${((1 - range(v, 0.36, 0.62)) * 44).toFixed(1)}px,0)`);
        if (s.exit < 0.98) for (const [row, n] of [[0, 17], [2, 10]]) for (let i = 0; i < n; i++) {
          const g = me.marks[row], e = back(clamp((v - 0.04 - row * 0.06 - i * 0.018) / 0.14)); if (e < 0.02) continue; const bud = row === 2 || i === 16, wide = me.sw * (sm ? 0.98 : 0.99), px = me.sx + ((i + 0.5) / 17) * wide, [x, y] = S.at(px / s.w, (g.y + s.offset + (sm ? 9 : s.h * 0.034)) / s.h), one = row === 0 && i === 16, z = (sm ? 0.026 : 0.047) * e * (one ? 1 + 0.45 * shake : 1); if (one && door) { me.bud = [px, (0.5 - y / 2) * s.h - (sm ? 6 : 12)]; show(door, e > 0.9); put(door, `translate3d(${(me.bud[0] - me.sx).toFixed(1)}px,${(me.bud[1] - me.sy).toFixed(1)}px,0)`); }
          aim([x, y - (bud ? z * 0.6 : 0), 0.03], bud ? [Math.sin(i * 3 + s.t) * 0.12 + (one ? Math.sin(s.t * 42) * 0.2 * shake : 0), 1, 0.25] : [Math.sin(i * 1.7 + s.t * 0.7) * 0.2, 0.16, 1], i + v * 2.4 + s.vel * 0.01, 1, M); flower(S.lo, null, M, { L: z * (bud ? 1.25 : 1), open: bud ? 0.03 : 0.95, seed: i, eye: 0.34, calyx: bud });
        }
      }
    },
  };
  return me;
}
