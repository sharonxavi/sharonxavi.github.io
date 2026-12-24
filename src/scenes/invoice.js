import * as THREE from 'three';
import { $, $$, clamp, lerp, damp, range, pulse, outExpo, inOut, back, linear, rng, INK, RED } from '../lib/util.js';
import { fit } from '../lib/type.js';
import { plate, petal, put, fade, show, tally, write } from '../lib/engrave.js';
import { flower, aim } from '../flower/parts.js';
import { turns } from '../lib/turns.js';
import { invoiceCalls } from '../content.js';

const T = [0, 0.14, 0.36, 0.6, 0.8, 1.0001], PALE = '#D8D8FB', RAD = Math.PI / 180, BAD = 40, ALL = 60;

/** One practice invoice, as the agent handled it: read, checked, found out, held. Then the sixty of the final test. */
export default function invoice(el, api) {
  const S = api.stage, title = $('.inv__title', el), tl = $$('.ln > span', title), turn = turns(el, T), sheet = $('.paper', el), scan = $('.paper__scan', el), gap = $('.paper__gap', el), stamp = $('.paper__stamp', el), note = $('.inv__note', el);
  const seen = $$('.leafy', sheet), ticks = $$('.ticks .leafy', el), say = $$('.inv__say .w', el), nums = $$('.big dt span', el).map((n) => ({ t: n.firstChild, n: +n.textContent })), pile = $('.sixty', el), P = plate(pile), tags = $$('p', pile), M = new THREE.Matrix4(), R = rng(9), odd = Array.from({ length: ALL }, () => [R(), R(), R()]);
  const calls = $$('.call button', el), told = $('.call__say', el); let pick = null, k = 0;
  for (const b of calls) b.addEventListener('click', () => { pick = b.dataset.say; k = 0; for (const x of calls) x.setAttribute('aria-pressed', x === b); told.textContent = invoiceCalls[pick][2]; stamp.textContent = invoiceCalls[pick][1]; });
  let O = { x: 0, y: 0, c: 1, s: 0, z: 1 }; const spot = (x, y) => [O.x + O.z * (x * O.c - y * O.s), O.y + O.z * (x * O.s + y * O.c)]; // a place on the sheet, on the screen
  const me = {
    seek: turn.seek, door: () => me.bud,
    resize() {
      const sm = api.small, H = innerHeight, box = title.offsetWidth; title.style.setProperty('--w', '');
      const F = tl.map((n) => fit(n, box, H * (sm ? 0.115 : 0.185))); tl.forEach((n) => (n.style.width = '')); me.F = F; me.ty = title.offsetTop; me.l1 = tl[1].parentElement.offsetTop; me.bw = box;
      turn.P[0].n.style.top = sm ? '' : me.ty + title.offsetHeight + H * 0.035 + 'px';
      me.pw = sheet.offsetWidth; me.ph = sheet.offsetHeight; const rows = $('.paper__rows', sheet), who = rows.previousElementSibling, mk0 = document.querySelector('.nav__mark').getBoundingClientRect(); me.air = (who.offsetTop + who.offsetHeight + rows.offsetTop) / 2; me.nav = [mk0.left + mk0.width / 2, mk0.top + mk0.height / 2]; me.at = seen.map((n) => { let y = 0; for (let e = n; e && e !== sheet; e = e.offsetParent) y += e.offsetTop; return y / me.ph; }); me.gap = gap.offsetTop / me.ph; seen.forEach((n, i) => (n._y = me.at[i])); ticks.forEach((n) => (n._y = me.at[seen.findIndex((x) => x.dataset.k === n.dataset.k)]));
      // where each word of the hidden line stood on the sheet
      const line = document.createElement('p'); line.style.cssText = `position:absolute;visibility:hidden;left:${gap.offsetLeft}px;top:${gap.offsetTop}px;width:${gap.offsetWidth}px;font-weight:600;letter-spacing:-0.012em`; line.innerHTML = say.map((w) => `<span style="display:inline-block">${w.textContent}</span>`).join(' '); sheet.append(line);
      const from = $$('span', line).map((n) => [line.offsetLeft + n.offsetLeft, line.offsetTop + n.offsetTop, n.offsetWidth]); line.remove(); me.lineH = me.gap;
      // on a phone the sheet keeps clear of the words above it, however short the screen is
      if (sm) { const tall = (z, deg) => z * (me.ph * Math.cos(deg * RAD) + me.pw * Math.sin(deg * RAD)), n = turn.P.map((x) => x.n), t0 = title.offsetTop + title.offsetHeight + 8, b0 = n[0].offsetTop - 8, under = (i, z, deg, want) => Math.max(H * want, n[i].offsetTop + n[i].offsetHeight + 12 + tall(z, deg) / 2); me.z0 = Math.min(0.86, (b0 - t0) / tall(1, 4)); const half = tall(me.z0, 4) / 2; me.yy = [Math.min(Math.max(H * 0.555, t0 + half), b0 - half), under(1, 1, 3, 0.645), 0, under(3, 1, 5.2, 0.675)]; const b2 = note.offsetTop - 10, t2 = n[2].offsetTop + n[2].offsetHeight + 12; me.z2 = clamp((b2 - t2) / tall(1, 4), 0.94, 1.1); me.yy[2] = Math.max(Math.min(under(2, me.z2, 4, 0.7), b2 - tall(me.z2, 4) / 2), t2 + tall(me.z2, 4) / 2); }
      const t = turn.P[2].n, tr = t.style.transform; t.style.transform = 'none'; const top = t.offsetTop, left = t.parentElement.offsetLeft; say.forEach((w, i) => { w._f = from[i]; let x = 0, y = 0; for (let e = w; e && e !== t; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } w._d = [left + x, top + y, w.offsetWidth]; }); me.th = t.offsetHeight; me.sz = parseFloat(getComputedStyle(sheet).fontSize) / parseFloat(getComputedStyle(say[0]).fontSize); t.style.transform = tr;
      // sixty small sheets: four rows with a problem, two rows without
      P.resize(); const W = api.scroll.w, x0 = sm ? title.offsetLeft : W * 0.04, aw = sm ? box : W * 0.415, pitch = Math.min(aw / 10, H * (sm ? 0.041 : 0.074)), w = pitch * 0.68, h = w * 1.36, row = h + pitch * 0.3, lab = sm ? 23 : 40, tall = row * 6 + lab * 2 + pitch * 0.5, y0 = sm ? H * 0.135 : (H - tall) * 0.53; me.g = { w, h };
      me.pos = odd.map((_, i) => { const good = i >= BAD, r = Math.floor((good ? i - BAD : i) / 10), c = i % 10; return [x0 + (c + 0.5) * pitch, y0 + lab + (good ? row * 4 + lab + pitch * 0.5 : 0) + r * row + h / 2]; }); me.tag = [[x0, y0], [x0, y0 + lab + row * 4 + pitch * 0.5]];
      const d = P.d, mk = (bad) => { const c = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * d), height: Math.ceil(h * d) }), x = c.getContext('2d'); x.scale(d, d); x.fillStyle = PALE; x.fillRect(0, 0, w, h); x.fillStyle = INK; x.fillRect(w * 0.12, h * 0.1, w * 0.34, h * 0.055); x.fillRect(w * 0.62, h * 0.1, w * 0.26, h * 0.03); for (let i = 0; i < 6; i++) x.fillRect(w * 0.12, h * (0.26 + i * 0.075), w * [0.76, 0.6, 0.7, 0.52, 0.66, 0.4][i], Math.max(0.8, h * 0.018)); if (bad) for (const a of [-0.34, 0.34, 0]) petal(x, w / 2, h * 0.93, h * 0.74, w * 0.17, a * 0.75, INK, w > 26 ? 6 : 4, null, RED); return c; }; me.art = [mk(true), mk(false)];
    },
    update(s) {
      const p = s.p, sm = api.small, W = s.w, H = s.h, v = turn.update(s, sm ? 1.6 : 9), kx = range(p, T[1] - 0.055, T[1] - 0.008, inOut), ky = range(p, T[1] - 0.026, T[1] + 0.018, inOut);
      // the title fills its column, then its two lines step into one
      const head = sm ? 18 : 30, up = (sm ? 54 : 78) - me.ty, w0 = (me.bw * head) / me.F[0].size + head * 0.27;
      tl.forEach((n, i) => { put(n.parentElement, `translate3d(${(i ? lerp(0, w0, kx) : 0).toFixed(1)}px,${(lerp(0, up - (i ? me.l1 : 0), ky)).toFixed(1)}px,0) scale(${lerp(1, head / me.F[i].size, kx).toFixed(4)})`); put(n, `translate3d(0,${((1 - outExpo(clamp(s.enter * 1.6 - 0.55 - i * 0.12 + p * 8))) * 112).toFixed(1)}%,0)`); if (i) n.style.setProperty('--w', lerp(me.F[1].w, me.F[0].w, kx).toFixed(1)); });
      fade(note, range(p, T[1] - 0.01, T[1] + 0.02) * (1 - range(p, T[4] - 0.03, T[4])));
      // the sheet: comes in, comes closer for the hidden line, and goes
      const a = clamp(s.enter * 1.25 - 0.25), ea = 1 - outExpo(a), t1 = range(p, T[1] - (sm ? 0.02 : 0.04), T[1] + 0.04, inOut), t2 = range(p, T[2] - 0.02, T[2] + 0.05, inOut), t3 = range(p, T[3] - 0.035, T[3] + 0.03, inOut), t4 = range(p, T[4] - 0.04, T[4] + 0.035, (t) => t * t), near = t2 * (1 - t3), zoom = sm ? me.z2 : 1.32;
      const cx0 = W * (sm ? 0.5 : 0.245), cy0 = sm ? lerp(lerp(lerp(me.yy[0], me.yy[1], t1), me.yy[2], t2), me.yy[3], t3) : lerp(H * 0.525, H * 0.52, t1), rot = (lerp(-4.5, -1.6, t1) + near * -1.6 + t3 * -2.6 + (0.5 - p) * 5 + ea * 16 - t4 * 20) * RAD, zz = lerp(sm ? me.z0 : 1, 1, t1) * lerp(1, zoom, near);
      let hit = 0; if (v[3] !== null) hit = pulse(v[3], 0.1, 0.13, 0.13, 0.2); if (pick) hit = Math.max(hit, Math.sin(Math.PI * clamp(k * 5)) * 0.8);
      const fx = sm ? 0 : near * W * -0.016, cx = cx0 + fx + ea * W * 0.1 - t4 * W * 0.24, cy = cy0 + ea * H * 1.05 + (0.5 - p) * H * (sm ? 0.02 : 0.05) - t4 * H * 1.25 + hit * 9;
      O.c = Math.cos(rot); O.s = Math.sin(rot); O.z = zz * (1 - hit * 0.02); O.x = cx - O.z * ((O.c * me.pw) / 2 - (O.s * me.ph) / 2); O.y = cy - O.z * ((O.s * me.pw) / 2 + (O.c * me.ph) / 2);
      if (!sm && near) { const [nx, ny] = me.nav, x = ((nx - O.x) / O.z + me.air * O.s) / O.c; O.y += near * (ny + (0.47 - p) * H * 0.03 - spot(x, me.air)[1]); } // close up, my name in the menu falls into the blank band above the table
      const away = t4 >= 1 || s.off; show(sheet, !away); if (!away) put(sheet, `translate3d(${O.x.toFixed(1)}px,${O.y.toFixed(1)}px,0) rotate(${(rot / RAD).toFixed(3)}deg) scale(${O.z.toFixed(4)})`);
      // the scan: every check that passed leaves a leaf, then the bar stops under the line nobody can see
      const q = p < T[2] ? range(p, lerp(T[1], T[2], 0.1), lerp(T[1], T[2], 0.94), linear) * (me.gap - 0.02) : lerp(me.gap - 0.02, me.gap + 0.12, range(p, T[2] + 0.01, T[2] + 0.055, linear)), live = range(p, T[1] + 0.012, T[1] + 0.03) * (1 - range(p, T[2] + 0.075, T[2] + 0.1));
      fade(scan, live); if (live) put(scan, `translate3d(0,${(q * me.ph).toFixed(1)}px,0)`);
      for (const n of [...seen, ...ticks]) { const o = back(clamp((q - n._y - 0.008) / 0.05)).toFixed(3); if (n._k !== o) { n._k = o; n.style.setProperty('--k', o); } }
      // the hidden line lights up on the sheet, then its words fly across and can be read
      if (v[2] !== null) {
        const f = v[2], ty = parseFloat(turn.P[2].n._t.match(/\+ (-?[\d.]+)vh/)?.[1] ?? 0) / 100 * innerHeight - (sm ? 0 : me.th / 2), out = 1 - range(f, 0.94, 1);
        say.forEach((w, i) => {
          const on = range(f, 0.13 + i * 0.008, 0.17 + i * 0.008), e = inOut(clamp((f - 0.33 - i * 0.013) / 0.2)), [ax, ay] = spot(w._f[0], w._f[1]), [bx, by, ] = w._d, sz = me.sz * O.z, arc = Math.sin(Math.PI * e) * (i % 2 ? 40 : -56);
          fade(w, on * out); put(w, e >= 1 ? 'none' : `translate3d(${(lerp(ax - bx, 0, e)).toFixed(1)}px,${(lerp(ay - by - ty, 0, e) + arc).toFixed(1)}px,0) rotate(${((rot / RAD) * (1 - e) + Math.sin(Math.PI * e) * (i % 2 ? 9 : -9)).toFixed(2)}deg) scale(${lerp(sz, 1, e).toFixed(4)})`); const c = e < 0.12; if (w._c !== c) { w._c = c; w.classList.toggle('found', c); }
        });
      }
      // the stamp, and a bud that waits for an answer
      const f3 = v[3] ?? (p >= T[4] ? 1 : 0), st = clamp((f3 - 0.05) / 0.07); fade(stamp, clamp(st * 3)); put(stamp, `rotate(-11deg) scale(${(1 + (1 - outExpo(st)) * 1.5 + (pick ? 0.16 * Math.exp(-k * 7) * Math.cos(k * 26) : 0)).toFixed(3)})`);
      k = Math.min(1, k + s.dt / 1500); me.bud = null; const drop = pick === 'reject' ? k * k : 0;
      if (!s.off && f3 > 0.08 && !away) {
        const [bx, by] = spot(me.pw * 0.82, me.ph * 0.9), [x, y] = S.at(bx / W, (by + s.offset) / H), grow = back(clamp((f3 - 0.09) / 0.16)), L = (sm ? 0.2 : 0.36) * grow, lock = pick === 'approve' ? Math.sin(Math.PI * clamp(k * 1.7)) * 0.62 : 0, rattle = pick === 'approve' ? Math.sin(k * 90) * 0.1 * pulse(k, 0.5, 0.56, 0.7, 0.9) : 0, nod = pick === 'hold' ? Math.sin(k * 13) * 0.26 * (1 - k) : 0;
        if (drop < 0.98) { aim([x, y - drop * 2.6, 0.1], [0.12 + rattle + Math.sin(s.t * 0.8) * 0.05 - drop * 2, 1 - drop * 1.6, 0.34 + nod], f3 * 2.2 + drop * 5, 1, M); flower(S.hi, S.dots, M, { L, open: 0.05 + 0.05 * f3 + 0.02 * Math.sin(s.t * 1.4) + lock, seed: 8, eye: 0.3, heat: 0.5 }); }
      }
      // the final test: forty stopped, nineteen passed and one held that was fine
      const f4 = v[4]; if (f4 === null) { if (P.dirty) P.clear(); tags.forEach((n) => fade(n, 0)); return; }
      const c = P.x, { w, h } = me.g, sink = lerp(1.6, -1.6, f4) * (sm ? 0.3 : 1) * H * 0.01; P.clear(); P.dirty = true;
      tags.forEach((n, i) => { fade(n, range(f4, 0.06 + i * 0.12, 0.16 + i * 0.12)); put(n, `translate3d(${me.tag[i][0].toFixed(1)}px,${(me.tag[i][1] + sink).toFixed(1)}px,0)`); });
      me.pos.forEach(([x, y], i) => {
        const [a1, a2, a3] = odd[i], e = outExpo(clamp((f4 + 0.02 - i * 0.0042) / 0.2)); if (e <= 0) return; const px = lerp(x - W * 0.3 + a1 * W * 0.2, x, e), py = lerp(H * 1.15, y, e) + sink, r = lerp((a2 - 0.5) * 5, (a3 - 0.5) * 0.13, e);
        c.save(); c.translate(px, py); c.rotate(r + s.vel * 0.0006 * (a1 - 0.5)); c.drawImage(me.art[i < BAD ? 0 : 1], -w / 2, -h / 2, w, h); c.restore();
        if (i < BAD || s.exit > 0.98) return; const o = back(clamp((f4 - 0.2 - (i - BAD) * 0.012) / 0.16)), bud = i === ALL - 4; if (o < 0.02) return; const [X, Y] = S.at(px / W, (py + s.offset) / H), L = ((h * 1.02) / H) * o; if (bud) me.bud = [px, py];
        aim([X, Y - (bud ? L * 0.62 : 0), 0.04], bud ? [0.1 + Math.sin(s.t * 1.3) * 0.08, 1, 0.3] : [Math.sin(i * 1.7 + s.t * 0.6) * 0.16, 0.14, 1], i + f4 * 2.4 + s.vel * 0.01, 1, M); flower(S.lo, null, M, { L: L * (bud ? 1.15 : 1), open: bud ? 0.03 : 0.96, seed: i, eye: 0.34, calyx: bud });
      });
      nums.forEach((x, i) => write(x.t, String(Math.round(x.n * tally(x, f4 > 0.08 + i * 0.08, s.dt, 800)))));
    },
  };
  return me;
}
invoice.plain = true; // the buttons answer without 3D as well
